#!/usr/bin/env bash
# Lay out a release from the two tested archives. It publishes nothing itself.
# release.sh <folder with the zips> <version> <commit> <new output folder>
set -euo pipefail
builds=${1:?Pass the folder with the archives}
version=${2:?Pass a version}
commit=${3:?Pass the commit}
out=${4:?Pass an output folder}
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Not a version: $version" >&2; exit 1; }
[[ ! -e "$out" ]] || { echo "$out already exists" >&2; exit 1; }
mkdir -p "$out/github" "$out/itch"

need() { [[ -s "$1" ]] || { echo "Missing $1" >&2; exit 1; }; }
for target in Windows Linux; do
  need "$builds/Solarbloom-$target-x86_64.zip"
  cp "$builds/Solarbloom-$target-x86_64.zip" "$out/github/Solarbloom-$version-$target.zip"
  # itch.io gets the open folder, so its app downloads only what changed.
  mkdir "$out/itch/$target"
  unzip -q "$builds/Solarbloom-$target-x86_64.zip" -d "$out/itch/$target"
  play="$out/itch/$target/Solarbloom"
  need "$play/Solarbloom.pck"
  need "$play/licenses/Godot.txt"
  need "$play/licenses/Recordings.txt"
  if [[ "$target" == Windows ]]; then
    need "$play/Solarbloom.exe"; need "$play/island.dll"; run=Solarbloom.exe
  else
    need "$play/Solarbloom.x86_64"; need "$play/libisland.so"; need "$play/add-to-steam.sh"; run=Solarbloom.x86_64
    unzip -Z "$builds/Solarbloom-Linux-x86_64.zip" Solarbloom/Solarbloom.x86_64 | grep -q '^-rwx' || { echo 'The Linux game lost its execute permission' >&2; exit 1; }
  fi
  # Tells the itch.io app which file starts the game.
  printf '[[actions]]\nname = "play"\npath = "Solarbloom/%s"\n' "$run" > "$out/itch/$target/.itch.toml"
done
(cd "$out/github" && sha256sum ./*.zip | sed 's# \./# #' > SHA256SUMS.txt)

cat > "$out/notes.md" <<NOTES
Needs a 64-bit PC and a graphics card with Vulkan.

- **Windows:** download \`Solarbloom-$version-Windows.zip\`, extract the whole folder and open \`Solarbloom.exe\`. Windows may warn you because the game isn't signed. Choose **More info**, then **Run anyway**.
- **Linux:** download \`Solarbloom-$version-Linux.zip\`, extract the whole folder and run \`Solarbloom.x86_64\`.
- **Steam Deck:** extract the Linux version in Desktop Mode, then run \`bash add-to-steam.sh\` in its folder.

This is the new version of Solarbloom, rebuilt from the ground up. Gardens from version 0.1 don't carry over, and copies of 0.1 won't update to it. It doesn't run on a Mac or in a browser.

Built from commit $commit.
NOTES
echo "Solarbloom $version is laid out in $out"
