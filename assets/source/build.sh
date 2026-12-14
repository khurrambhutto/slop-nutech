#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
mkdir -p assets/build public/art/campus
"${CXX:-c++}" -std=c++17 -O3 -Wall -Wextra -pedantic assets/source/campus.cpp -o assets/build/geometry
assets/build/geometry assets/build
if [ -n "${BLENDER_PYTHON:-}" ]; then
    "$BLENDER_PYTHON" assets/source/build.py
else
    uv run --no-project --python 3.11 --with bpy==4.3.0 --with numpy==1.26.4 assets/source/build.py
fi
node assets/source/pack.mjs
node assets/source/audience.mjs
node assets/source/materials.mjs
