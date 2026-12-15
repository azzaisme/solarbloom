#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
mkdir -p tiled
for view in landing fountain valley summit island; do
    montage -background '#102d37' -fill '#faf5dc' -font DejaVu-Sans-Bold -pointsize 23 \
        -label "High    /    continuous" "frames/high-$view.png" \
        -label "High    /    terraced" "frames/tiles-$view.png" \
        -tile 2x1 -geometry 960x540+5+9 -quality 93 "tiled/$view.jpg"
done
for view in ascent river court; do
    convert "frames/tiles-$view.png" -quality 94 "tiled/$view.jpg"
done
