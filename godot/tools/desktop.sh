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
check_suite() {
  local log="$work/$1.log" home="$work/home/$1"
  mkdir -p "$home"
  if ! XDG_DATA_HOME="$home" godot --headless -s "res://test/$1.gd" >"$log" 2>&1 || grep -qEa 'SCRIPT ERROR|ERROR:' "$log"; then
    echo "FAILED $1"
    grep -Ea 'SCRIPT ERROR|ERROR:' "$log" || true
    tail -80 "$log"
    return 1
  fi
  echo "$1: $(tail -3 "$log")"
}
# Shaders are prepared here, so a player's first launch does not have to. Godot
# only does that with a real graphics driver, never with --headless. On a build
# machine that is a software one behind a pretend screen.
export_game() {
  local screen=()
  if [[ -z ${DISPLAY:-} ]]; then screen=(xvfb-run -a -s '-screen 0 1280x720x24'); fi
  # Godot skips what an earlier export went through, even one for another
  # system, and would leave its shaders out of this one.
  rm -rf .godot/exported
  run "${screen[@]}" godot --rendering-driver vulkan --audio-driver Dummy --export-release "$1" "$2"
  python3 tools/pack.py "$(dirname "$2")/Solarbloom.pck" --shaders
}
export work
export -f check_suite
check_game() {
  run "$@" --headless --quit-after 240 -- --test
  grep -Eq '[1-9][0-9]* checks passed\. 0 failed\.' "$work/log"
}

check_island() {
  run "$@" --headless --quit-after 240 -- --island-test
  grep -q 'Island ready at .*pile:sw-s1' "$work/log"
}
test -s native/libisland.so && test -s native/island.dll
test -s sim/atlas.json && test -s sim/island.txt
run godot --headless --editor --import
check_island godot
check_game godot
run godot --headless -s res://test/access.gd
if [[ -n ${GARDEN_CASES:-} ]]; then
  suites=(porch voyage sim jetty controls options pollen presents parts nursery chart workshop mains generators table buddy courier harvest allotment home almanac winter camera sightlines story keepers wildlife cats discovery habitat repairs landmarks routes gates river nature neighbours tidepool tower eaves ending tending letters earned care boardwalk borough lookouts avenues conservatory reclamation reshape)
  # Every suite opens the whole game, so three run at a time. Each has its own
  # user folder, so none can read another's saves. All of them run, and any
  # failure fails the build.
  printf '%s\n' "${suites[@]}" | xargs -P 3 -I{} bash -c 'check_suite {}'
fi

for target in Linux Windows; do
  preset=Linux
  file=Solarbloom.x86_64
  if [[ "$target" == Windows ]]; then
    preset='Windows Desktop'
    file=Solarbloom.exe
  fi
  folder="$work/$target/Solarbloom"
  mkdir -p "$folder"
  export_game "$preset" "$folder/$file"
  test -s "$folder/$file" && test -s "$folder/Solarbloom.pck" || exit 1
  cp README.md "$folder/README.md"
  mkdir -p "$folder/docs"
  cp docs/MECHANICS.md docs/PARK-STUDY.md "$folder/docs/"
  cp -R licenses "$folder/"
  cp ui/fonts/OFL-*.txt "$folder/licenses/"
  (
    cd "$folder"
    if [[ "$target" == Linux ]]; then
      test -s libisland.so
      chmod +x "$file"
      cp "$root/tools/add-to-steam.sh" .
      check_island "./$file"
      check_game "./$file"
    else
      file "$file" | grep 'PE32+.*x86-64'
      test -s island.dll
      file island.dll | grep 'PE32+.*x86-64'
    fi
    cd ..
    archive="Solarbloom-$target-x86_64.zip"
    zip -q -r "$work/$archive" Solarbloom
    unzip -tq "$work/$archive"
    mv "$work/$archive" "$out/$archive"
    rm -rf "$folder"
  )
done
(cd "$out" && sha256sum Solarbloom-{Windows,Linux}-x86_64.zip)
