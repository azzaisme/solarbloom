#!/usr/bin/env bash
# #856 (epic #843): paints the pictures on the house's walls from paint.py with klad, and cuts each out as <name>.png:
# the framed picture's three paintings, the empty photo frame's picture of the house, and the pennant's felt.
# Usage: bash assets/raw/textures/walls/paint.sh [painting-hills painting-flowers painting-sea painting-house pennant]
# (all of them by default). KLAD picks the binary (default: the Windows release build).
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
cd "$(dirname "$0")"
declare -A BG=([painting-hills]='#cfe3ee' [painting-flowers]='#ecd6b0' [painting-sea]='#d6e6ef' [painting-house]='#c8e2f2' [pennant]='#b8403a')
for name in ${@:-painting-hills painting-flowers painting-sea painting-house pennant}; do
  rm -rf "./${name:?}.klad"
  # a 32 px margin round the 256 x 192 picture (paint.py draws it there), rendered without the margin
  "$KLAD" new "$name.klad" --width 320 --height 256 --background "${BG[$name]}" >/dev/null
  python paint.py "$name" | "$KLAD" apply "$name.klad" >/dev/null
  "$KLAD" render "$name.klad" --region 32,32,256,192 -o "$name.png" >/dev/null
  rm -rf "./${name:?}.klad/.cache"
  echo "painted $name.png"
done
