#!/usr/bin/env bash
# #861/#858/#856: repaints the house's tiles (wood, weave, coir; cloth and tiles for the kitchen; linen for the curtains) from paint.py with klad, cuts each out as <name>.png and checks its seams.
# (The floors, the plaster and grime, the brick and the hearth: assets/tools/klad_house_inside.sh.)
# Usage: bash assets/raw/textures/house/paint.sh [wood|weave|coir|cloth|tiles|linen ...]   (all of them by default)
# Run it through the heavy-job lock. KLAD picks the binary (default: the Windows release build).
set -euo pipefail
KLAD="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
cd "$(dirname "$0")"
check="../../../tools/klad_tile_check.py"
mkdir -p review
declare -A BG=([wood]='#efe4d2' [weave]='#ece2d1' [coir]='#dccaa9' [cloth]='#f4efe6' [tiles]='#b3a893' [linen]='#ebe4d8')
fail=0
for n in "${@:-wood weave coir cloth tiles linen}"; do
  for name in $n; do
    rm -rf "./${name:?}.klad"
    # two tiles wide at twice the size, no --wrap: paint.py draws the tile in the middle and wraps it itself (see its
    # stroke()); rendered at half size, 256 px
    "$KLAD" new "$name.klad" --width 1024 --height 1024 --background "${BG[$name]}" >/dev/null
    python paint.py "$name" | "$KLAD" apply "$name.klad" >/dev/null
    "$KLAD" render "$name.klad" --region 256,256,512,512 --scale 0.5 -o "$name.png" >/dev/null
    # half a tile over, for the seam check (its middle is where the tile's corners meet)
    "$KLAD" render "$name.klad" --region 512,512,512,512 --scale 0.5 -o "review/$name-half.png" >/dev/null
    rm -rf "./${name:?}.klad/.cache"
    python "$check" "$name.png" "review/$name-half.png" "review/$name-repeat.png" || fail=1
    [ -n "${KEEP_HALF:-}" ] || rm -f "review/$name-half.png"
    echo "painted $name.png"
  done
done
exit $fail
