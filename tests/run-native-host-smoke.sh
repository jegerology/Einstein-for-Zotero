#!/usr/bin/env bash
set -euo pipefail
umask 077
# Dedicated ephemeral Linux CI runner only; never run against an existing profile.
test "${GITHUB_ACTIONS:-}" = true
test "${RUNNER_OS:-}" = Linux
test "${GITHUB_REPOSITORY:-}" = jegerology/Einstein-for-Zotero
root="$(mktemp -d "$RUNNER_TEMP/efz-native.XXXXXXXX")"
trap 'rm -rf -- "$root"' EXIT
mkdir "$root/home" "$root/profile" "$root/data" "$root/harness" "$root/unpack"
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --max-time 90 --max-filesize 250000000 \
  'https://download.zotero.org/client/release/10.0.10/Zotero-10.0.10_linux-x86_64.tar.xz' \
  -o "$root/zotero.tar.xz"
printf '%s  %s\n' 'c3b3aeb642d026d079f6294e56943ebe74546082f3700ce1d354255b31de7020a2aa9ee6aca3fccb23b41cdbb82a330859ba9b9bb7181b9a7eaa2f17868fdef2' "$root/zotero.tar.xz" | sha512sum -c -
tar -xJf "$root/zotero.tar.xz" -C "$root/unpack" --no-same-owner --no-same-permissions
zotero="$(find "$root/unpack" -maxdepth 3 -type f -name zotero -print -quit)"
test -n "$zotero" && test -x "$zotero"
python3 - "$(dirname "$zotero")" <<'PY'
# Inspect only the fixed official archive's manifest validation evidence.
import sys,zipfile
from pathlib import Path
for archive in Path(sys.argv[1]).glob("**/omni.ja"):
    try:
        with zipfile.ZipFile(archive) as z:
            for name in z.namelist():
                if name.endswith("/Extension.sys.mjs") or name=="Extension.sys.mjs":
                    lines=z.read(name).decode("utf-8").splitlines()
                    for i,line in enumerate(lines):
                        if "applications.zotero." in line and ("provided" in line or "manifest" in line):
                            print("Native manifest validation:",line.strip()[:300])
    except zipfile.BadZipFile:
        pass
PY
python3 -m unittest -v test_build_dev_xpi
python3 build_dev_xpi.py --target 10 --output "$root/profile/efz-dev-10.xpi"
python3 tests/make-synthetic-pdf.py "$root/profile/efz-synthetic.pdf"
# Use the normal in-app developer console, not preinstalled test add-ons.
# The exact fixed script is typed into the GUI; no remote debugger or extension policy.
cp tests/native-host-smoke-bootstrap.js "$root/harness/bootstrap.js"
python3 - "$root/harness/bootstrap.js" "$root/harness/code.txt" <<'PY'
import sys
from pathlib import Path
source=Path(sys.argv[1]).read_text(encoding="utf-8")
start=source.index("async function runSmoke(){")
code=source[start:].strip()
# The harness body contains no // comments or template literals.
assert "//" not in code.replace("resource://", "") and "`" not in code
Path(sys.argv[2]).write_text("void ("+" ".join(line.strip() for line in code.splitlines())+")();",encoding="utf-8")
PY
cat > "$root/profile/prefs.js" <<'EOF'
user_pref("extensions.logging.enabled", true);
user_pref("extensions.zotero.firstRun.skipFirefoxProfileAccessCheck", true);
user_pref("extensions.zotero.firstRunGuidance", false);
user_pref("extensions.zotero.automaticScraperUpdates", false);
user_pref("extensions.update.enabled", false);
user_pref("app.update.enabled", false);
user_pref("app.update.auto", false);
user_pref("extensions.zotero.sync.autoSync", false);
user_pref("extensions.zotero.firstRun2", false);
user_pref("extensions.zotero.reportTranslationFailure", false);
EOF
# Prohibit egress from test host. If isolated namespace cannot be created, fail, not fall back.
# Run as the unprivileged runner inside the namespace. No network, accounts or real library.
uid="$(id -u)"
gid="$(id -g)"
# xdotool is an ephemeral test dependency only.
if ! command -v xdotool >/dev/null || ! command -v xclip >/dev/null; then sudo -n apt-get update -qq; sudo -n apt-get install -y --no-install-recommends xdotool xclip; fi
cp tests/native-host-gui-driver.sh "$root/harness/driver.sh"
sudo -n unshare --net -- bash -c '
  set -euo pipefail
  ip link set lo up
  exec setpriv --reuid="$1" --regid="$2" --clear-groups -- \
    env -i PATH=/usr/bin:/bin HOME="$3/home" LANG=C.UTF-8 \
      XDG_CONFIG_HOME="$3/home/config" XDG_CACHE_HOME="$3/home/cache" \
      xvfb-run -a -s "-screen 0 1280x900x24" timeout --kill-after=5s 130s bash "$3/harness/driver.sh" "$3" "$4"
' smoke "$uid" "$gid" "$root" "$zotero" > "$root/host.log" 2>&1 &
pid=$!
# A successful process launch alone is not a pass. Require a marker from inside Zotero.
for _ in $(seq 1 125); do
  if test -f "$root/profile/efz-native-result.json"; then break; fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
# Wait for bounded timeout before cleanup to avoid removing a live profile.
wait "$pid" || true
if ! test -f "$root/profile/efz-native-result.json"; then
  echo 'Harness stage:'
  if test -f "$root/profile/efz-native-result.json.stage"; then cat "$root/profile/efz-native-result.json.stage"; fi
  echo 'Profile location and addon diagnostics:'
  find "$root/profile" -maxdepth 2 -name "extensions*" -o -name "prefs.js" | sort
  echo 'Synthetic profile add-on inventory:'
  python3 - "$root/profile/extensions.json" <<'PY'
import json,sys
from pathlib import Path
p=Path(sys.argv[1])
if p.is_file():
    for a in json.loads(p.read_text()).get("addons",[]):
        if a.get("id") in ("efz-native-smoke@local.invalid","einstein-for-zotero@local.invalid"):
            print(json.dumps({k:a.get(k) for k in ("id","version","active","userDisabled","appDisabled","softDisabled","visible")}))
else:
    print("No extensions.json")
PY
  grep -Ei 'EFZ_GUI|polic|extension.*(error|warn)|XPIInstall|EFZ_SMOKE|efz-native-smoke@|einstein-for-zotero@|bootstrap method|Invalid manifest|Error running bootstrap|Error loading|addons.xpi' "$root/host.log" | tail -n 80 || true
  tail -n 25 "$root/host.log"
  echo 'No native marker; smoke test did not pass.'
  exit 1
fi
python3 - "$root/profile/efz-native-result.json" <<'PY'
import json,sys
with open(sys.argv[1],encoding='utf-8') as f: result=json.load(f)
print(json.dumps(result,ensure_ascii=False))
assert result["state"]=="passed", "native lifecycle test failed"
assert len(result["steps"])==29, "incomplete native checks"
PY
