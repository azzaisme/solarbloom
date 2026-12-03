#!/usr/bin/env bash
# #923: paints the further paving styles with klad (strokes and fills from klad_paving_textures.py) and checks every
# tiled sheet for seams (looks at 512 px, the style's height map at 256). Writes assets/raw/textures/ground/<style>/<sheet>.png with its .klad bundle beside it.
# Usage: bash assets/tools/klad_paving_textures.sh [style ...]   (all of them by default)
# Heavy (klad renders): run it through ~/.solarbloom/heavy.sh. KLAD picks the binary.
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/ground"
tmp="${KEEP:-$(mktemp -d)}"
mkdir -p "$tmp"
[ -n "${KEEP:-}" ] || trap 'rm -rf "$tmp"' EXIT
py="$here/klad_paving_textures.py"
styles="${*:-$(python "$py" --list)}"
fail=0
for style in $styles; do
  mkdir -p "$root/$style"
  for entry in $(python "$py" --sheets "$style"); do
    sheet="${entry%%:*}"; kind="${entry##*:}"
    b="$root/$style/$sheet.klad"
    rm -rf "$b"
    # three tiles wide, no --wrap: the painter wraps each mark itself (see its stroke())
    n="$(python "$py" --size "$sheet")"  # 512 for a look, 256 for a height map
    "$KLAD" new "$b" --width $((n * 3)) --height $((n * 3)) --background "$(python "$py" --background "$style" "$sheet")" >/dev/null
    python "$py" "$style" "$sheet" > "$tmp/ops.jsonl"
    "$KLAD" apply "$b" --file "$tmp/ops.jsonl" >/dev/null
    "$KLAD" render "$b" --region $n,$n,$n,$n -o "$root/$style/$sheet.png" >/dev/null
    if [ "$kind" = tile ]; then
      "$KLAD" render "$b" --region $((n * 3 / 2)),$((n * 3 / 2)),$n,$n -o "$tmp/half.png" >/dev/null
      python "$here/klad_tile_check.py" "$root/$style/$sheet.png" "$tmp/half.png" "$tmp/repeat-$style-$sheet.png" || { echo "  ^ $style/$sheet"; fail=1; }
    else
      echo "$style/$sheet drawn once (a patch's centre, not tiled)"
    fi
    rm -rf "$b/.cache"
  done
done
exit $fail
