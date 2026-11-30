#!/usr/bin/env bash
# Paints the house's inside with klad (epic #843): the three floors (five looks each), the walls' plaster and grime,
# the Home's brick and hearth stone. See klad_house_inside.py.
#   bash assets/tools/klad_house_inside.sh                  everything
#   bash assets/tools/klad_house_inside.sh plaster brick    some of them
# Run it through the heavy-job lock: bash ~/.solarbloom/heavy.sh "house inside textures" bash assets/tools/klad_house_inside.sh
# Needs klad (https://github.com/klad-app/klad), or KLAD=/path/to/klad.exe (default: the Windows release build).
#
# Writes, under assets/raw/textures/house/:
#   floor/<floor>/<look>.klad and <look>.png (512 px, 2 m), floor/<floor>/height.klad, height.png and normal.png;
#   <name>.klad and <name>.png (256 px) for plaster, grime, brick and hearth, with <name>-height.klad, <name>-height.png
#   and <name>-normal.png for those with relief;
#   review/<name>-repeat.png (3 x 3, not committed).
# Every tile is rendered again half a tile over and checked for seams (klad_tile_check.py); a seam, or a check that
# could not see the marks (exit 2), fails the run.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/house"
review="$root/review"
mkdir -p "$review"
klad="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
names=("$@")
[ ${#names[@]} -gt 0 ] || mapfile -t names < <(python "$here/klad_house_inside.py" --list | cut -d' ' -f1 | tr -d '\r')
fail=0

# paint <name> <look|--height> <bundle> <png> <px>: the ops into a new bundle twice the tile, the tile cut from its
# middle, the half-over render checked against it
paint() {
  local name=$1 look=$2 b=$3 png=$4 px=$5
  local tag
  tag="$(basename "$(dirname "$png")")-$(basename "$png" .png)"
  rm -rf "$b"
  "$klad" new "$b" --width $((px * 2)) --height $((px * 2)) >/dev/null
  python "$here/klad_house_inside.py" "$name" "$look" > "$review/$tag.ops.jsonl"
  "$klad" apply "$b" --file "$review/$tag.ops.jsonl" >/dev/null
  rm -f "$review/$tag.ops.jsonl"
  "$klad" render "$b" --region $((px / 2)),$((px / 2)),$px,$px --scale 1 -o "$png" >/dev/null
  "$klad" render "$b" --region $px,$px,$px,$px --scale 1 -o "$review/$tag-half.png" >/dev/null
  rm -rf "$b/.cache"
  python "$here/klad_tile_check.py" "$png" "$review/$tag-half.png" "$review/$tag-repeat.png" || fail=1
  [ -n "${KEEP_HALF:-}" ] || rm -f "$review/$tag-half.png"
}

for n in "${names[@]}"; do
  read -r _ px looks relief < <(python "$here/klad_house_inside.py" --list | tr -d '\r' | grep "^$n ")
  if [[ $n == floor-* ]]; then
    dest="$root/floor/$n"
    mkdir -p "$dest"
    for ((k = 0; k < looks; k++)); do paint "$n" "$k" "$dest/$k.klad" "$dest/$k.png" "$px"; done
    paint "$n" --height "$dest/height.klad" "$dest/height.png" "$px"
    python "$here/klad_height_to_normal.py" "$dest/height.png" "$dest/normal.png" 256
  else
    paint "$n" 0 "$root/$n.klad" "$root/$n.png" "$px"
    if [ "$relief" = relief ]; then
      paint "$n" --height "$root/$n-height.klad" "$root/$n-height.png" "$px"
      python "$here/klad_height_to_normal.py" "$root/$n-height.png" "$root/$n-normal.png" "$px"
    fi
  fi
done
exit $fail
