#!/usr/bin/env bash
# Build bp-shots against an already built editor test tree.
#   cmake -S <editor> -B <editor>/build-tests -DEDITOR_BUILD_TESTS=ON
#   cmake --build <editor>/build-tests -j2 --target gl_tests
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
editor="${EDITOR_DIR:-$here/../../../raylib2DEditor}"
build="$editor/build-tests"
out="${1:?usage: build.sh <output binary>}"
out="$(realpath -m "$out")"
inc=$(grep CXX_INCLUDES "$build/CMakeFiles/gl_tests.dir/flags.make" | cut -d= -f2)
objs=$(grep -o '[^ ]*\.o ' "$build/CMakeFiles/gl_tests.dir/link.txt" | grep -v 'gl_tests.cpp.o' | grep -v 'SceneCodegen.cpp.o')
raylib=$(grep -o '[^ ]*libraylib[^ ]*' "$build/CMakeFiles/gl_tests.dir/link.txt" | head -1)
obj="$out.o"
c++ -std=c++20 -O1 -I"$editor/src" -I"$build/gen" $inc -c "$here/bp-shots.cpp" -o "$obj"
(cd "$build" && c++ -O1 "$obj" $objs -o "$out" -Wl,-rpath,"$(dirname "$raylib")" "$raylib" -lm)
rm "$obj"
