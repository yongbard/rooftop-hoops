#!/usr/bin/env bash
# 남녀 몸 만들기: bash src/tools/body.sh
R="$(cygpath -m "$(cd "$(dirname "$0")/../.." && pwd)")"
BASE="$R/../party_rpg_261116/data/quaternius/base/Universal Base Characters[Standard]"
for s in Male Female; do /c/Users/USER/blender/blender-5.3.1-windows-x64/blender.exe -b --factory-startup -P "$R/src/tools/body.py" -- "$BASE" $s "$R/data/gen/$s.glb" 2>&1 </dev/null | grep -E "뼈|조각|Error|error|line" & done; wait
