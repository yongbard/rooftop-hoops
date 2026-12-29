#!/usr/bin/env bash
# 얼굴과 머리카락 만들기 (data/vroid 필요): bash src/tools/heads.sh
R="$(cygpath -m "$(cd "$(dirname "$0")/../.." && pwd)")"
/c/Users/USER/anaconda3/python.exe -X utf8 "$R/src/tools/faces.py" "$R/data/vroid/tex" "$R/src/public" &
/c/Users/USER/blender/blender-5.3.1-windows-x64/blender.exe -b --factory-startup -P "$R/src/tools/heads.py" -- "$R/data/vroid" "$R/src/public/heads.bin" 2>&1 </dev/null | grep -E "크기|Error|line" & wait
