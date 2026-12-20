#!/bin/sh
# Run from the game root with Python 3, numpy, scipy and the base Git objects available.
set -eu
export OPENBLAS_NUM_THREADS=1
for family in mammals waterbirds perching small insects fish finish spots; do
    set --
    if [ "$family" = small ]; then set -- --source 68eb7f65; fi
    python3 "assets/tools/wildlife/$family.py" "$@"
done
