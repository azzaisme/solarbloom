#!/usr/bin/env bash
# #917: paints the sand and gravel ground styles with klad (strokes and fills from klad_sand_textures.py) and
# checks each look for seams. Writes assets/raw/textures/ground/<style>/<look>.png with its .klad bundle beside it,
# and for the styles with clear relief <look>-height.png (128 px, the same marks in grey: high stones, low gaps) with
# <look>-normal.png made from it by klad_height_to_normal.py.
# Usage: bash assets/tools/klad_sand_textures.sh [style ...]   (all of them by default)
# Heavy (klad renders): run it through ~/.solarbloom/heavy.sh. KLAD picks the binary.
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
LOOKS="${LOOKS:-0 1 2 3 4}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/ground"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
styles="${*:-$(python "$here/klad_sand_textures.py" --list)}"
heights="$(python "$here/klad_sand_textures.py" --height-styles)"
fail=0
for style in $styles; do
  mkdir -p "$root/$style"
  bg="$(python "$here/klad_sand_textures.py" --background "$style")"
  for look in $LOOKS; do
    b="$root/$style/$look.klad"
    rm -rf "$b"
    # three tiles wide, no --wrap: the painter wraps each mark itself (see its stroke())
    "$KLAD" new "$b" --width 768 --height 768 --background "$bg" >/dev/null
    python "$here/klad_sand_textures.py" "$style" "$look" > "$tmp/ops.jsonl"
    "$KLAD" apply "$b" --file "$tmp/ops.jsonl" >/dev/null
    "$KLAD" render "$b" --region 256,256,256,256 -o "$root/$style/$look.png" >/dev/null
    "$KLAD" render "$b" --region 384,384,256,256 -o "$tmp/half.png" >/dev/null
    rm -rf "$b/.cache"
    python "$here/klad_tile_check.py" "$root/$style/$look.png" "$tmp/half.png" "$tmp/repeat-$style-$look.png" || fail=1
    # the styles with clear relief also get a height map of the same marks, at half size, for a gentle normal map
    case " $heights " in *" $style "*)
      hb="$root/$style/$look-height.klad"
      rm -rf "$hb"
      "$KLAD" new "$hb" --width 768 --height 768 --background "$(python "$here/klad_sand_textures.py" --height-background)" >/dev/null
      python "$here/klad_sand_textures.py" --height "$style" "$look" > "$tmp/ops.jsonl"
      "$KLAD" apply "$hb" --file "$tmp/ops.jsonl" >/dev/null
      "$KLAD" render "$hb" --region 256,256,256,256 --scale 0.5 -o "$root/$style/$look-height.png" >/dev/null
      "$KLAD" render "$hb" --region 384,384,256,256 --scale 0.5 -o "$tmp/half.png" >/dev/null
      rm -rf "$hb/.cache"
      python "$here/klad_tile_check.py" "$root/$style/$look-height.png" "$tmp/half.png" "$tmp/repeat-$style-$look-h.png" || fail=1
      # and the normal map the game reads, measured from it by the shared script (128 px for sand, #922's plan)
      python "$here/klad_height_to_normal.py" "$root/$style/$look-height.png" "$root/$style/$look-normal.png" 128 >/dev/null
    ;; esac
  done
done
exit $fail
