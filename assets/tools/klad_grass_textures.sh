#!/usr/bin/env bash
# #919: paints the grass styles with klad (strokes and fills from klad_grass_textures.py) and
# checks each look for seams. Writes assets/raw/textures/ground/<style>/<look>.png with its .klad bundle beside it.
# Usage: bash assets/tools/klad_grass_textures.sh [style ...]   (all of them by default)
# Heavy (klad renders): run it through ~/.solarbloom/heavy.sh. KLAD picks the binary.
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
LOOKS="${LOOKS:-0 1 2 3 4}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/ground"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
styles="${*:-$(python "$here/klad_grass_textures.py" --list)}"
fail=0
for style in $styles; do
  mkdir -p "$root/$style"
  for look in $LOOKS; do
    bg="$(python "$here/klad_grass_textures.py" --background "$style" "$look")"
    b="$root/$style/$look.klad"
    rm -rf "$b"
    # three tiles wide, no --wrap: the painter wraps each mark itself (see its stroke())
    "$KLAD" new "$b" --width 768 --height 768 --background "$bg" >/dev/null
    python "$here/klad_grass_textures.py" "$style" "$look" > "$tmp/ops.jsonl"
    "$KLAD" apply "$b" --file "$tmp/ops.jsonl" >/dev/null
    "$KLAD" render "$b" --region 256,256,256,256 -o "$root/$style/$look.png" >/dev/null
    "$KLAD" render "$b" --region 384,384,256,256 -o "$tmp/half.png" >/dev/null
    rm -rf "$b/.cache"
    python "$here/klad_tile_check.py" "$root/$style/$look.png" "$tmp/half.png" "$tmp/repeat-$style-$look.png" || fail=1
  done
  # the looks' average colour (mean.json): the game divides it out, so laid grass keeps the lawn's tone
  python "$here/klad_grass_mean.py" "$root/$style"
  # relief: a height map with the same marks, seam-checked, then the normal map (128 px) through the shared filter
  if grep -qw "$style" <(python "$here/klad_grass_textures.py" --relief | tr -d '\r'); then
    b="$root/$style/height.klad"
    rm -rf "$b"
    "$KLAD" new "$b" --width 768 --height 768 --background '#808080' >/dev/null
    python "$here/klad_grass_textures.py" "$style" --height > "$tmp/ops.jsonl"
    "$KLAD" apply "$b" --file "$tmp/ops.jsonl" >/dev/null
    "$KLAD" render "$b" --region 256,256,256,256 -o "$root/$style/height.png" >/dev/null
    "$KLAD" render "$b" --region 384,384,256,256 -o "$tmp/half.png" >/dev/null
    rm -rf "$b/.cache"
    python "$here/klad_tile_check.py" "$root/$style/height.png" "$tmp/half.png" "$tmp/repeat-$style-height.png" || fail=1
    python "$here/klad_height_to_normal.py" "$root/$style/height.png" "$root/$style/normal.png" 128
  fi
done
exit $fail
