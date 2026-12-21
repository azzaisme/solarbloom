#!/usr/bin/env bash
# Builds the intro's painted story panels (#979) with klad, from klad_intro_panels.py.
#   bash assets/tools/klad_intro_panels.sh [panel numbers...]      (default: 1 2 3 4)
# Run it through the heavy-job lock:
#   bash ~/.solarbloom/heavy.sh "story-panels: build" bash assets/tools/klad_intro_panels.sh
# Each panel: a fresh .klad bundle (vector masses + painted detail), brushwork laid over it with
# `klad paintover`, then crisp accents and glows on top. Writes assets/raw/story/panels/panel-N.klad
# (the source), a full-size PNG export next to it (not shipped) and the shipped panel-N.webp.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
out="$root/assets/raw/story/panels"
mkdir -p "$out"
py="${PYTHON:-python}"
panels=("$@")
[ ${#panels[@]} -gt 0 ] || panels=(1 2 3 4)

# Brushwork per panel: sizes (big to small) and threshold.
sizes_for() {
  case "$1" in
    1) echo "40,20,10,5" ;;
    2) echo "40,20,10,5" ;;
    3) echo "36,18,9,5" ;;
    4) echo "40,20,10,5" ;;
  esac
}
background_for() {
  case "$1" in
    1) echo "#20264a" ;;
    2) echo "#b7a68f" ;;
    3) echo "#121626" ;;
    4) echo "#e8d2bc" ;;
  esac
}

for n in "${panels[@]}"; do
  bundle="$out/panel-$n.klad"
  rm -rf "$bundle"
  klad new "$bundle" --width 1920 --height 1200 --background "$(background_for "$n")" >/dev/null
  (cd "$here" && "$py" klad_intro_panels.py "$n" base) | klad apply "$bundle" >/dev/null
  klad add "$bundle" layer paint name=brushwork id=brushwork >/dev/null
  klad paintover "$bundle" brushwork --sizes "$(sizes_for "$n")" --threshold 4 --vary 0.018 --focus focus --seed "$n" >/dev/null
  # Mid-layer detail (pipes, Bloombot, props) gets its own finer brushwork inside the panel's "zone" shape.
  (cd "$here" && "$py" klad_intro_panels.py "$n" mid) | klad apply "$bundle" >/dev/null
  klad add "$bundle" layer paint name=detailwork id=detailwork >/dev/null
  klad paintover "$bundle" detailwork --in zone --sizes 12,6,3 --threshold 3 --vary 0.012 --length 1,6 --seed "$n" >/dev/null
  (cd "$here" && "$py" klad_intro_panels.py "$n" accents) | klad apply "$bundle" >/dev/null
  klad export "$bundle" --background -o "$out/panel-$n.png" | tail -1
  "$py" "$here/klad_intro_webp.py" "$out/panel-$n.png" "$out/panel-$n.webp"
done
