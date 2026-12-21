#!/usr/bin/env bash
# Paints the tram sign keepsake's face with klad (MAST RO: the W fell off) and bakes it into the model's texture.
# See klad_tram_sign.py.
#   bash assets/tools/klad_tram_sign.sh
# Run it through the heavy-job lock: bash ~/.solarbloom/heavy.sh "tram sign" bash assets/tools/klad_tram_sign.sh
# Needs klad (https://github.com/klad-app/klad), or KLAD=/path/to/klad.exe (default: the Windows release build),
# python with Pillow and numpy, and Blender 5.0 for the preview (BLENDER=/path/to/blender.exe; NO_PREVIEW=1 skips it).
#
# Writes:
#   assets/raw/textures/keepsakes/tram-sign-face.klad and .png   the painted face, 1024 px
#   assets/raw/models/final/keepsake-tram-sign.glb and .lod1.glb the same meshes, the face baked into their texture
#   assets/raw/models/final/keepsake-tram-sign.png               the preview
#   .klad-review/tram-sign-front.png and -back.png               both faces as the model shows them (not committed)
# The bake reads the texture that is in the GLB, and only repaints the enamel inside the rim, so running it again
# paints over its own work and changes nothing else.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$here/../raw/textures/keepsakes"
models="$here/../raw/models/final"
review="$here/../../.klad-review"
mkdir -p "$root" "$review"
klad="${KLAD:-/c/Users/AaronAnnuscheit/tools/klad/target/windows/release/klad.exe}"
blender="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.0/blender.exe}"
b="$root/tram-sign-face.klad"

# id_of <name>: the id klad gave the layer with that name
id_of() { "$klad" ls "$b" | tr -d '\r' | awk -v n="$1" '$3 == n { print $1 }'; }

rm -rf "$b"
"$klad" new "$b" --width 1024 --height 1024 --background '#efe6d0' >/dev/null
"$klad" set "$b" l1 name=enamel >/dev/null
"$klad" add "$b" layer vector name=ghost >/dev/null
"$klad" add "$b" layer vector name=letters >/dev/null
"$klad" add "$b" layer paint name=wear >/dev/null
python "$here/klad_tram_sign.py" ops "$(id_of enamel)" "$(id_of ghost)" "$(id_of letters)" "$(id_of wear)" > "$review/tram-sign.ops.jsonl"
"$klad" apply "$b" --file "$review/tram-sign.ops.jsonl" >/dev/null
rm -f "$review/tram-sign.ops.jsonl"
"$klad" render "$b" --scale 1 -o "$root/tram-sign-face.png" >/dev/null
rm -rf "$b/.cache"

python "$here/klad_tram_sign.py" bake "$root/tram-sign-face.png"
python "$here/klad_tram_sign.py" view "$review/tram-sign-front.png"
python "$here/klad_tram_sign.py" view "$review/tram-sign-back.png" "$models/keepsake-tram-sign.glb" -1
if [ -z "${NO_PREVIEW:-}" ]; then
  timeout 180 "$blender" -b -P "$here/model_preview.py" -- "$models/keepsake-tram-sign.glb" | grep PREVIEW
fi
