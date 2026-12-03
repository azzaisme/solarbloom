#!/usr/bin/env bash
# #918: paints the farm soil ground styles with klad (strokes and fills from klad_soil_textures.py) and
# checks each look for seams. Writes assets/raw/textures/ground/<style>/<look>.png with its .klad bundle beside it.
# Styles with clear relief also get a 128 px greyscale height map per look, <look>-height.png (+ .klad), painted
# with the same marks (klad_soil_textures.py --height), and <look>-normal.png made from it (klad_height_to_normal.py).
# Usage: bash assets/tools/klad_soil_textures.sh [style ...]   (all of them by default)
#        HEIGHT_ONLY=1 bash assets/tools/klad_soil_textures.sh [style ...]   (the height maps alone)
# Heavy (klad renders): run it through ~/.solarbloom/heavy.sh. KLAD picks the binary.
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
LOOKS="${LOOKS:-0 1 2 3 4}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/ground"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
styles="${*:-$(python "$here/klad_soil_textures.py" --list)}"
fail=0
relief=" $(python "$here/klad_soil_textures.py" --height-list) "
for style in $styles; do
  mkdir -p "$root/$style"
  if [[ "$relief" == *" $style "* ]]; then
    hbg="$(python "$here/klad_soil_textures.py" --height-background "$style")"
    for look in $LOOKS; do
      b="$root/$style/$look-height.klad"
      rm -rf "$b"
      "$KLAD" new "$b" --width 768 --height 768 --background "$hbg" >/dev/null
      python "$here/klad_soil_textures.py" --height "$style" "$look" > "$tmp/ops.jsonl"
      "$KLAD" apply "$b" --file "$tmp/ops.jsonl" >/dev/null
      # painted at the colour's size, rendered at half: 128 px (#922's plan)
      "$KLAD" render "$b" --region 256,256,256,256 --scale 0.5 -o "$root/$style/$look-height.png" >/dev/null
      "$KLAD" render "$b" --region 384,384,256,256 --scale 0.5 -o "$tmp/half.png" >/dev/null
      rm -rf "$b/.cache"
      python "$here/klad_tile_check.py" "$root/$style/$look-height.png" "$tmp/half.png" "$tmp/repeat-h-$style-$look.png" || fail=1
      # the look's normal map, 128 px, made from its height map by #916's one fixed filter
      python "$here/klad_height_to_normal.py" "$root/$style/$look-height.png" "$root/$style/$look-normal.png" 128
    done
  fi
  [ -n "${HEIGHT_ONLY:-}" ] && continue
  bg="$(python "$here/klad_soil_textures.py" --background "$style")"
  for look in $LOOKS; do
    b="$root/$style/$look.klad"
    rm -rf "$b"
    # three tiles wide, no --wrap: the painter wraps each mark itself (see its stroke())
    "$KLAD" new "$b" --width 768 --height 768 --background "$bg" >/dev/null
    python "$here/klad_soil_textures.py" "$style" "$look" > "$tmp/ops.jsonl"
    "$KLAD" apply "$b" --file "$tmp/ops.jsonl" >/dev/null
    "$KLAD" render "$b" --region 256,256,256,256 -o "$root/$style/$look.png" >/dev/null
    "$KLAD" render "$b" --region 384,384,256,256 -o "$tmp/half.png" >/dev/null
    rm -rf "$b/.cache"
    python "$here/klad_tile_check.py" "$root/$style/$look.png" "$tmp/half.png" "$tmp/repeat-$style-$look.png" || fail=1
  done
done
exit $fail
