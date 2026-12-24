#!/usr/bin/env bash
# Adds the game in this folder to Steam as a non-Steam game.
# On a Steam Deck, extract the whole archive somewhere it can stay, switch to
# Desktop Mode, then run in Konsole:   bash add-to-steam.sh
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
game="$here/Solarbloom.x86_64"
for part in "$game" "$here/Solarbloom.pck" "$here/libisland.so"; do
  [[ -f "$part" ]] || { echo "Missing $part. Extract the whole archive and keep the files together." >&2; exit 1; }
done
chmod +x "$game"
entry="$HOME/.local/share/applications/solarbloom.desktop"
mkdir -p "$(dirname "$entry")"
cat > "$entry" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Solarbloom
Comment=Bring a dead park and city back to life
Exec="$game"
Path=$here
Terminal=false
Categories=Game;
DESKTOP
chmod +x "$entry"
if command -v steamos-add-to-steam >/dev/null 2>&1; then
  steamos-add-to-steam "$entry"
  echo 'Added to Steam. Find Solarbloom under Library > Non-Steam.'
else
  echo 'Solarbloom is in your applications menu.'
  echo 'To add it to Steam: Games > Add a Non-Steam Game to My Library > Solarbloom.'
fi
