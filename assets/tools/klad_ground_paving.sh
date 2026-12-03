#!/usr/bin/env bash
# Paints the paving styles for the ground you lay (#916) with klad: three looks per style, one seamless 512 px tile each.
#   bash assets/tools/klad_ground_paving.sh                    every style
#   bash assets/tools/klad_ground_paving.sh cobbles slate      some styles
# Run it through the heavy-job lock: bash ~/.solarbloom/heavy.sh "916: paving textures" bash assets/tools/klad_ground_paving.sh
# Needs klad (https://github.com/klad-app/klad), or KLAD=/path/to/klad.exe (default: the Windows release build).
# Writes assets/raw/textures/ground/<id>/<look>.klad (the drawing, to repaint by hand in the klad editor), <look>.png
# (what the game loads), joints.json (points along the joints, for the game's moss and flowers) and
# .klad-review/ground/<id>-<look>-repeat.png (3x3, not committed; REVIEW_DIR moves it), then checks the seams (klad_tile_check.py); a seam fails the run.
#
# The tile is painted in the middle of a 1024 px canvas, not with `klad new --wrap`: --wrap wraps a stroke's path but
# not the overhang of its dabs, so marks along an edge left seams. klad_ground_paving.py paints every mark that
# reaches past an edge again a tile over, and this renders only the middle 512 px.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/ground"
# outside the game's texture folder, which the game bundles whole
review="${REVIEW_DIR:-$here/../../.klad-review/ground}"
mkdir -p "$review"
klad="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
names=("$@")
[ ${#names[@]} -gt 0 ] || mapfile -t names < <(python "$here/klad_ground_paving.py" --list | tr -d '\r')
fail=0
for s in "${names[@]}"; do
  dest="$root/$s"
  mkdir -p "$dest"
  python "$here/klad_ground_paving.py" "$s" --joints > "$dest/joints.json"
  for n in 0 1 2; do
    b="$dest/$n.klad"
    rm -rf "$b"
    "$klad" new "$b" --width 1024 --height 1024 >/dev/null
    python "$here/klad_ground_paving.py" "$s" "$n" > "$review/$s-$n.ops.jsonl"
    "$klad" apply "$b" --file "$review/$s-$n.ops.jsonl" >/dev/null
    rm -f "$review/$s-$n.ops.jsonl"
    "$klad" render "$b" --region 256,256,512,512 --scale 1 -o "$dest/$n.png" >/dev/null
    "$klad" render "$b" --region 512,512,512,512 --scale 1 -o "$review/$s-$n-half.png" >/dev/null
    rm -rf "$b/.cache"
    python "$here/klad_tile_check.py" "$dest/$n.png" "$review/$s-$n-half.png" "$review/$s-$n-repeat.png" || fail=1
    [ -n "${KEEP_HALF:-}" ] || rm -f "$review/$s-$n-half.png"
  done
  # relief: a height map painted with the same outlines (height.klad / height.png), seam-checked, then one normal
  # map from it for every look (normal.png, 256 px) through the shared filter, klad_height_to_normal.py
  if grep -qx "$s" <(python "$here/klad_ground_paving.py" --relief | tr -d '\r'); then
    b="$dest/height.klad"
    rm -rf "$b"
    "$klad" new "$b" --width 1024 --height 1024 >/dev/null
    python "$here/klad_ground_paving.py" "$s" --height > "$review/$s-height.ops.jsonl"
    "$klad" apply "$b" --file "$review/$s-height.ops.jsonl" >/dev/null
    rm -f "$review/$s-height.ops.jsonl"
    "$klad" render "$b" --region 256,256,512,512 --scale 1 -o "$dest/height.png" >/dev/null
    "$klad" render "$b" --region 512,512,512,512 --scale 1 -o "$review/$s-height-half.png" >/dev/null
    rm -rf "$b/.cache"
    python "$here/klad_tile_check.py" "$dest/height.png" "$review/$s-height-half.png" "$review/$s-height-repeat.png" || fail=1
    [ -n "${KEEP_HALF:-}" ] || rm -f "$review/$s-height-half.png"
    python "$here/klad_height_to_normal.py" "$dest/height.png" "$dest/normal.png" 256
  fi
done
exit $fail
