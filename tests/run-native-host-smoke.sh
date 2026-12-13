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
mkdir "$root/profile/extensions"
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --max-time 90 --max-filesize 250000000 \
  'https://download.zotero.org/client/release/10.0.10/Zotero-10.0.10_linux-x86_64.tar.xz' \
  -o "$root/zotero.tar.xz"
printf '%s  %s\n' 'c3b3aeb642d026d079f6294e56943ebe74546082f3700ce1d354255b31de7020a2aa9ee6aca3fccb23b41cdbb82a330859ba9b9bb7181b9a7eaa2f17868fdef2' "$root/zotero.tar.xz" | sha512sum -c -
tar -xJf "$root/zotero.tar.xz" -C "$root/unpack" --no-same-owner --no-same-permissions
zotero="$(find "$root/unpack" -maxdepth 3 -type f -name zotero -print -quit)"
test -n "$zotero" && test -x "$zotero"
python3 build_dev_xpi.py --target 10 --output "$root/profile/efz-dev-10.xpi"
cp tests/native-host-smoke-bootstrap.js "$root/harness/bootstrap.js"
cat > "$root/harness/manifest.json" <<'EOF'
{"manifest_version":2,"name":"Einstein Native Smoke Harness (CI Only)","version":"0.0.1","applications":{"zotero":{"id":"efz-native-smoke@local.invalid","strict_min_version":"10.0.10","strict_max_version":"10.0.*"}}}
EOF
# Place a packed test harness in the dedicated profile, not a source-link proxy.
python3 - "$root/harness" "$root/profile/extensions/efz-native-smoke@local.invalid.xpi" <<'PY'
import sys, zipfile
from pathlib import Path
root=Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],"x",zipfile.ZIP_STORED) as z:
    for name in ("manifest.json","bootstrap.js"):
        z.write(root/name,name)
PY
# Native enterprise install path, isolated extracted application only.
# No signature/compatibility checks are disabled; no forced install or permanent policy.
mkdir -p "$(dirname "$zotero")/distribution"
python3 - "$(dirname "$zotero")/distribution/policies.json" "$root/profile/extensions/efz-native-smoke@local.invalid.xpi" <<'PY'
import json,sys
from pathlib import Path
dest=Path(sys.argv[1])
if dest.exists():
    raise SystemExit("Unexpected pre-existing policy; refuse to replace")
dest.write_text(json.dumps({"policies":{"Extensions":{"Install":[Path(sys.argv[2]).as_uri()]}}}))
PY
cat > "$root/profile/prefs.js" <<'EOF'
user_pref("extensions.autoDisableScopes", 0);
user_pref("extensions.autoDisableScope", 0);
user_pref("extensions.logging.enabled", true);
user_pref("extensions.zotero.firstRun.skipFirefoxProfileAccessCheck", true);
user_pref("extensions.zotero.firstRunGuidance", false);
user_pref("extensions.zotero.automaticScraperUpdates", false);
user_pref("extensions.startupScanScopes", 15);
user_pref("extensions.enabledScopes", 15);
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
sudo -n unshare --net -- bash -c '
  set -euo pipefail
  ip link set lo up
  exec setpriv --reuid="$1" --regid="$2" --clear-groups -- \
    env -i PATH=/usr/bin:/bin HOME="$3/home" LANG=C.UTF-8 \
      XDG_CONFIG_HOME="$3/home/config" XDG_CACHE_HOME="$3/home/cache" \
      xvfb-run -a timeout --kill-after=5s 110s "$4" -no-remote -profile "$3/profile" -datadir "$3/data" -purgecaches -ZoteroDebugText
' smoke "$uid" "$gid" "$root" "$zotero" > "$root/host.log" 2>&1 &
pid=$!
# A successful process launch alone is not a pass. Require a marker from inside Zotero.
for _ in $(seq 1 100); do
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
  grep -Ei 'polic|extension.*(error|warn)|XPIInstall|EFZ_SMOKE|efz-native-smoke@|einstein-for-zotero@|bootstrap method|Invalid manifest|Error running bootstrap|Error loading|addons.xpi' "$root/host.log" | tail -n 80 || true
  tail -n 25 "$root/host.log"
  echo 'No native marker; smoke test did not pass.'
  exit 1
fi
python3 - "$root/profile/efz-native-result.json" <<'PY'
import json,sys
with open(sys.argv[1],encoding='utf-8') as f: result=json.load(f)
print(json.dumps(result,ensure_ascii=False))
assert result["state"]=="passed", "native lifecycle test failed"
assert len(result["steps"])==7, "incomplete native checks"
PY
