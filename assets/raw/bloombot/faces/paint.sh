#!/usr/bin/env bash
# Bloombot's visor faces: paints faces.klad from paint.py with klad and exports ../bloombot-faces.png (the game's
# face sheet, BloombotVisuals FACES). Usage: bash assets/raw/bloombot/faces/paint.sh
set -euo pipefail
KLAD="${KLAD:-klad}"
cd "$(dirname "$0")"
rm -rf ./faces.klad
"$KLAD" new faces.klad --width 1792 --height 176 --background '#0e1118' >/dev/null
python paint.py | "$KLAD" apply faces.klad >/dev/null
"$KLAD" export faces.klad --background -o ../bloombot-faces.png >/dev/null
rm -rf ./faces.klad/.cache
echo "painted bloombot-faces.png"
