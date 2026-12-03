#!/usr/bin/env bash
# #920: repaints the edging's faces (clay for brick, stone) from paint.py with klad, cuts each out as <name>.png,
# and checks it repeats with no seam (a half-tile-over render against the tile, assets/tools/klad_tile_check.py).
# Usage: bash assets/raw/textures/edging/paint.sh [clay|stone ...]   (both by default)
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
cd "$(dirname "$0")"
declare -A BG=([clay]='#e9ddd2' [stone]='#e4dfd6')
for name in ${@:-clay stone}; do
  rm -rf "./${name:?}.klad"
  "$KLAD" new "$name.klad" --width 768 --height 768 --background "${BG[$name]}" >/dev/null
  python paint.py "$name" | "$KLAD" apply "$name.klad" >/dev/null
  "$KLAD" render "$name.klad" --region 256,256,256,256 -o "$name.png" >/dev/null
  "$KLAD" render "$name.klad" --region 384,384,256,256 -o "/tmp/$name-half.png" >/dev/null
  rm -rf "./${name:?}.klad/.cache"
  python ../../../tools/klad_tile_check.py "$name.png" "/tmp/$name-half.png" "/tmp/$name-repeat.png"
done
