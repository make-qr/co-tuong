#!/usr/bin/env bash
# Biên dịch lại Pikafish cho trình duyệt (cần git + docker). Dùng: bash engine/build.sh [thư-mục-tạm]
# Dựa trên https://github.com/brianhliou/pikafish-wasm (GPL-3.0).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=${1:-$(mktemp -d)}
commit=24d602e583645eec55e82eba0966fbc07856962f
if [ ! -d "$work/pf" ]; then
  git clone --filter=blob:none https://github.com/official-pikafish/Pikafish.git "$work/pf"
  git -C "$work/pf" checkout -q "$commit"
  git -C "$work/pf" apply "$here/source.patch"
fi
docker run --rm -u "$(id -u):$(id -g)" -e EM_CACHE=/tmp/emcache -v "$work/pf:/src" -w /src emscripten/emsdk:3.1.74 bash -c '
set -e
mkdir -p dist
mapfile -t src < <(find src -name "*.cpp" -not -path "*/universal/*" | sort)
em++ "${src[@]}" -Isrc -std=c++17 -O3 -funroll-loops -DNDEBUG -DIS_64BIT -DNO_PREFETCH -DUSE_POPCNT \
  -DUSE_SSE2 -msse2 -DUSE_SSSE3 -mssse3 -DUSE_SSE41 -msse4.1 -DUSE_SLOPPY_ATOMICS -msimd128 -pthread -fno-exceptions \
  -sWASM=1 -sMODULARIZE=1 -sEXPORT_NAME=Pikafish -sENVIRONMENT=web,worker \
  -sEXPORTED_FUNCTIONS=_pikafish_initialize,_pikafish_command,_main,_malloc,_free -sEXPORTED_RUNTIME_METHODS=cwrap,FS \
  -sINITIAL_MEMORY=256MB -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=1GB -sSTACK_SIZE=3MB \
  -sPTHREAD_POOL_SIZE=8 -sPTHREAD_POOL_SIZE_STRICT=0 -sNO_EXIT_RUNTIME=1 -sINVOKE_RUN=0 -o dist/pikafish.js'
cp "$work/pf/dist/pikafish.js" "$work/pf/dist/pikafish.wasm" "$here/"
