#!/usr/bin/env bash
# Build both portable archives with the standard (non-Mono) editor on Linux.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out=${1:?Pass an output directory outside the Godot project}
mkdir -p "$out"
out=$(cd "$out" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$root"
case "$(godot --version)" in
  4.7.2.stable.*) ;;
  *) echo 'Use Godot 4.7.2 stable and its matching export templates.' >&2; exit 1 ;;
esac

# Godot can return success after a GDScript parse error. Check the output too.
run() {
  if ! "$@" >"$work/log" 2>&1 || grep -Ea 'SCRIPT ERROR|ERROR:' "$work/log"; then
    tail -80 "$work/log" >&2
    exit 1
  fi
  tail -3 "$work/log"
}
check_game() {
  run "$@" --headless --quit-after 240 -- --test
  grep -Eq '[1-9][0-9]* checks passed\. 0 failed\.' "$work/log"
}

run godot --headless --import
check_game godot
run godot --headless -s res://test/access.gd

for target in Linux Windows; do
  preset=Linux
  file=Solarbloom.x86_64
  if [[ "$target" == Windows ]]; then
    preset='Windows Desktop'
    file=Solarbloom.exe
  fi
  folder="$work/$target/Solarbloom"
  mkdir -p "$folder"
  run godot --headless --export-release "$preset" "$folder/$file"
  test -s "$folder/$file" && test -s "$folder/Solarbloom.pck" || exit 1
  cp README.md "$folder/README.md"
  cp -R licenses "$folder/"
  cp ui/fonts/OFL-*.txt "$folder/licenses/"
  (
    cd "$folder"
    if [[ "$target" == Linux ]]; then
      chmod +x "$file"
      check_game "./$file"
    else
      file "$file" | grep 'PE32+.*x86-64'
      check_game godot --main-pack "$folder/Solarbloom.pck"
    fi
    cd ..
    archive="Solarbloom-$target-x86_64.zip"
    zip -q -r "$work/$archive" Solarbloom
    unzip -tq "$work/$archive"
    mv "$work/$archive" "$out/$archive"
  )
done
(cd "$out" && sha256sum Solarbloom-{Windows,Linux}-x86_64.zip)
