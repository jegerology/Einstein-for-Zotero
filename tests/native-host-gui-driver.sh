#!/usr/bin/env bash
# Runs only inside the ephemeral offline CI Xvfb display.
set -euo pipefail
root="$1"
zotero="$2"
"$zotero" -no-remote -profile "$root/profile" -datadir "$root/data" -purgecaches -ZoteroDebugText > "$root/zotero.log" 2>&1 &
hostpid=$!
cleanup(){ kill "$hostpid" 2>/dev/null || true; wait "$hostpid" 2>/dev/null || true; }
trap cleanup EXIT
find_window(){
  local pattern="$1" w
  for _ in $(seq 1 40); do
    w="$(xdotool search --onlyvisible --name "$pattern" 2>/dev/null | head -n1 || true)"
    if test -n "$w"; then printf '%s\n' "$w"; return 0; fi
    if ! kill -0 "$hostpid" 2>/dev/null; then return 1; fi
    sleep 1
  done
  return 1
}
main="$(find_window 'Zotero$')"
echo "EFZ_GUI main window found"
sleep 4
xdotool windowfocus --sync "$main"
# Menu entries are Tools > Developer > Run JavaScript (English isolated locale).
xdotool key --clearmodifiers alt+t
sleep 1
xdotool key --clearmodifiers Home Down Down Down Right
sleep 1
xdotool key --clearmodifiers Home Down Return
console="$(find_window '^Run JavaScript$')" || {
  echo "EFZ_GUI menu navigation failed; visible window titles:"
  xdotool search --onlyvisible --name '.*' getwindowname %@ 2>/dev/null | head -30 || true
  exit 1
}
echo "EFZ_GUI Run JavaScript window found"
sleep 2
xdotool windowfocus --sync "$console"
# Clipboard paste prevents dropped characters and Ace auto-indent during typing.
# Probe the exact developer-console execution path before submitting the lifecycle script.
paste_code(){
  xdotool windowfocus --sync "$console"
  xdotool key --clearmodifiers ctrl+a
  xclip -selection clipboard -i "$1"
  xdotool key --clearmodifiers ctrl+v
  sleep 1
  xdotool key --clearmodifiers ctrl+r
}
printf '%s' 'void IOUtils.writeUTF8(PathUtils.join(PathUtils.profileDir,"efz-gui-probe"),"ok")' > "$root/harness/probe.txt"
paste_code "$root/harness/probe.txt"
for _ in $(seq 1 8); do
  if test -f "$root/profile/efz-gui-probe"; then break; fi
  sleep 1
done
if ! test -f "$root/profile/efz-gui-probe"; then
  echo "EFZ_GUI execution probe failed"
  exit 1
fi
test "$(cat "$root/profile/efz-gui-probe")" = ok
echo "EFZ_GUI execution probe passed"
paste_code "$root/harness/code.txt"
echo "EFZ_GUI fixed acceptance script submitted"
for _ in $(seq 1 55); do
  if test -f "$root/profile/efz-native-result.json"; then
    echo "EFZ_GUI native result marker present"
    wait "$hostpid" || true
    exit 0
  fi
  if ! kill -0 "$hostpid" 2>/dev/null; then break; fi
  sleep 1
done
echo "EFZ_GUI native result marker absent"
grep -Ei 'EFZ_SMOKE|einstein-for-zotero@|bootstrap method|Error running bootstrap|error.*addon' "$root/zotero.log" | tail -n60 || true
tail -n20 "$root/zotero.log"
exit 1
