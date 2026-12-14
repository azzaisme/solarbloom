#!/usr/bin/env bash
# #982 (scene 38): repaints the ivy that climbs the park's old lamp posts (ivy.png) from paint.py with klad.
# First two ivy leaves (black on white: the white veins come out clear), which become the `ivy` brush's pictures, then
# the vines on a 512 x 1024 canvas that wraps left to right, rendered at half size with a clear background.
# Usage: bash assets/raw/textures/story/ivy/paint.sh   (through the heavy-job lock). KLAD picks the binary.
set -euo pipefail
KLAD="${KLAD:-klad}"
cd "$(dirname "$0")"
mkdir -p review
for k in a b; do
  rm -rf "leaf-$k.klad"
  "$KLAD" new "leaf-$k.klad" --width 128 --height 128 --background '#ffffff' >/dev/null
  "$KLAD" add "leaf-$k.klad" layer vector name=leaf >/dev/null
  python paint.py leaf "$k" | "$KLAD" apply "leaf-$k.klad" >/dev/null
  "$KLAD" render "leaf-$k.klad" -o "review/leaf-$k.png" >/dev/null
  rm -rf "./leaf-$k.klad/.cache"
done
rm -rf ivy.klad
"$KLAD" new ivy.klad --width 512 --height 1024 --layers 3 --wrap >/dev/null
"$KLAD" brushes ivy.klad --picture ivy-leaf review/leaf-a.png >/dev/null
"$KLAD" brushes ivy.klad --picture ivy-leaf-b review/leaf-b.png >/dev/null
cat > review/ivy-brush.json <<'JSON'
{"format":"klad-brush/1","name":"Ivy","tip":{"image":{"image":"ivy-leaf","more":["ivy-leaf-b","ivy-leaf"]}},"spacing":0.9,"angle":"follow",
 "dynamics":{"size":{"pressure":{"min":0.6}}},"jitter":{"size":0.3,"angle":0.9,"scatter":0.7},
 "color":{"hue":5.0,"saturation":0.08,"value":0.1,"pressure":{"min":0.0}}}
JSON
"$KLAD" brushes ivy.klad --set ivy review/ivy-brush.json >/dev/null
python paint.py ivy | "$KLAD" apply ivy.klad >/dev/null
"$KLAD" render ivy.klad --scale 0.5 -o ivy.png >/dev/null
"$KLAD" render ivy.klad --repeat 2 --scale 0.25 -o review/ivy-repeat.png >/dev/null || true
rm -rf ./ivy.klad/.cache
echo "painted ivy.png"
