#!/usr/bin/env bash
# Build on Linux. The cross compiler is needed only to package Windows.
set -euo pipefail
cd "$(dirname "$0")/.."
project=$PWD
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
godot --headless --dump-gdextension-interface
curl --fail --silent --show-error --location --retry 3 \
  https://github.com/quickjs-ng/quickjs/releases/download/v0.18.0/quickjs-amalgam.zip -o source.zip
echo '6c05066a6b62b483e2ba0f83d7a16688c6958182b214bfd693529434cef84a9e  source.zip' | sha256sum -c -
unzip -q source.zip
# The amalgamation excludes quickjs-libc by default. No file/process/OS bindings.
options=(-std=gnu11 -O2 -DNDEBUG -D_GNU_SOURCE -I. -shared -s "$project/native/island.c" quickjs-amalgam.c -lm)
gcc -fPIC -fvisibility=hidden "${options[@]}" -o libisland.so
mv libisland.so "$project/native/"
if [[ ${1:-} == --windows ]]; then
  x86_64-w64-mingw32-gcc -static "${options[@]}" -o island.dll
  mv island.dll "$project/native/"
fi
