#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
raw=/tmp/valley-frames
ffmpeg -v error -y -framerate 12 -i "$raw/f%03d.jpg" -frames:v 264 -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart traversal.mp4
montage "$raw"/{0,1,2}-{3,33,75}.jpg -tile 3x3 -geometry 720x405+4+4 -background '#102927' -quality 93 storyboard.jpg
montage "$raw"/{0,1,2}-75.jpg -tile 1x3 -geometry 800x450+0+3 -background '#102927' -quality 93 channel.jpg
