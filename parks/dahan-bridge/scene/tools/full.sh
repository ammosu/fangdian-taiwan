#!/bin/bash
# Full chain: build, position maps, bake, borders + denoise, footage correction, pack, page, corrected blend.
# SPP=96 SIZE=4096 SKIP="pos bake"   (needs local frames, cameras and class masks in .work)
cd "$(dirname "$0")/.."; R="$(pwd -W 2>/dev/null || pwd)"; B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"; f='Error|error|line |objects|baked|triangles|noise|turned'
date; if [[ "$SKIP" != *bake* ]]; then
"$B" -b --factory-startup --python-exit-code 3 --python blender/build.py 2>&1 | grep -E "$f"
[[ "$SKIP" == *pos* ]] || "$B" --factory-startup -b out/dahan_bridge.blend --python-exit-code 3 --python blender/render.py -- --views all --out "$R/.work/pos" --scale 50 --pos 2>&1 | grep -E "Error|line " | grep -v CUEW
"$B" --factory-startup -b out/dahan_bridge.blend --python-exit-code 3 --python blender/bake.py -- --spp ${SPP:-96} --size ${SIZE:-4096} 2>&1 | grep -E "$f" | grep -v CUEW
python tools/lm_borders.py; "$B" --factory-startup -b --python-exit-code 3 --python tools/denoise_lm.py 2>&1 | grep "noise "; python tools/lm_borders.py --seams; fi
date; python tools/refine.py | grep -E "seen|median|Error|balance|haze"; python tools/pack.py | tail -1; node tools/build.mjs | tail -1
"$B" --factory-startup -b .work/bake/joined.blend --python-exit-code 3 --python tools/photo_blend.py 2>&1 | grep -E "Error|line |saved"
date
