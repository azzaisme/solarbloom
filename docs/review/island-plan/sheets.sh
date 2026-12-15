#!/usr/bin/env bash
# Contact sheets from the raw Blender output, in a fixed reading order.
set -eu
cd "$(dirname "$0")"
for view in island landing fountain valley summit; do
    montage -background '#102d37' -fill '#faf5dc' -font DejaVu-Sans-Bold -pointsize 24 \
        -label "01    Current island    /    4.8" "frames/existing-$view.png" \
        -label "02    Low    /    4.8" "frames/low-$view.png" \
        -label "03    Middle    /    9.6" "frames/middle-$view.png" \
        -label "04    High    /    19.2" "frames/high-$view.png" \
        -tile 2x2 -geometry 960x540+8+10 -quality 91 "$view.jpg"
done
