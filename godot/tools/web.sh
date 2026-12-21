#!/usr/bin/env bash
# A fresh project copy keeps browser import settings and native libraries
# out of each other's builds. Supply an empty directory outside the project.
set -euo pipefail
out=${1:?Provide an empty output directory outside the project}
mkdir -p "$out"
out=$(cd "$out" && pwd)
cd "$(dirname "$0")/.."
case "$out/" in "$PWD/"*) echo 'Choose a directory outside godot/' >&2; exit 1;; esac
if [[ -n $(ls -A "$out") ]]; then echo 'Web output directory must be empty.' >&2; exit 1; fi
if [[ ! -s sim/atlas.json || ! -s sim/island.txt ]]; then echo 'Run node godot/tools/prepare.mjs first'; exit 1; fi
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/site"
tar --exclude='./.godot' --exclude='./native' --exclude='./test' --exclude='./tools' --exclude='./sim/island.txt' --exclude='*.ts' -cf - . | tar -xf - -C "$tmp/site"
run() {
  if ! godot --headless --path "$tmp/site" "$@" >"$tmp/log" 2>&1 || grep -E 'SCRIPT ERROR|ERROR:' "$tmp/log"; then
    tail -30 "$tmp/log" >&2
    exit 1
  fi
}
# glTF import extracts the embedded JPEGs. Compress their colour maps
# for transfer while retaining lossless masks, normals and lettering.
run --editor --import
find "$tmp/site/art" -iname '*.jpg.import' ! -iname '*normal*' -exec sed -i \
  -e 's/^compress\/mode=0$/compress\/mode=1/' \
  -e 's/^compress\/lossy_quality=.*/compress\/lossy_quality=0.88/' \
  -e 's/^process\/size_limit=0$/process\/size_limit=1024/' {} +
run --editor --import
run --export-release Web "$out/index.html"
grep -q 'simulation.js' "$out/index.html"
for file in index.wasm index.pck index.js; do test -s "$out/$file"; done
# Keep the bundle scoped to this page. No dynamic evaluation of save data.
{
  echo '(() => { const globalThis = {};'
  cat sim/island.txt
  echo
  cat tools/browser.js
  echo '})();'
} >"$out/simulation.js"
node --check "$out/simulation.js"
du -h "$out"
