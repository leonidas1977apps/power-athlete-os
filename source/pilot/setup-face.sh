#!/bin/sh
# One-off setup of the face animation tools. Everything lands in apex-coach-tools, outside the
# repository; nothing is installed system-wide. Needs bin/uv there already.
set -eu
T="${APEX_TOOLS:-$(cd "$(dirname "$0")/../../.." && pwd)/apex-coach-tools}"
export UV_CACHE_DIR="$T/cache" UV_PYTHON_INSTALL_DIR="$T/python" BASICSR_EXT=False
S="$T/SadTalker"
venv="$T/venv-face"
py="$venv/bin/python"

# The revision this pilot was built with.
[ -d "$S" ] || git clone -q https://github.com/OpenTalker/SadTalker.git "$S"
git -C "$S" checkout -q ede53c597821f74383b1e5d4d217b1a18d36197d

# BasicSR from PyPI no longer imports, so SadTalker's own setup builds this verified archive instead.
zip="$T/dl/basicsr.zip"
[ -f "$zip" ] || curl -fsSL --retry 3 "https://codeload.github.com/XPixelGroup/BasicSR/zip/8d56e3a045f9fb3e1d8872f92ee4a4f07f886b0a" -o "$zip"
echo "06fb24dd8d4debc9cf9d502a9eb81164018911c8d82b30662e179583761613f0  $zip" | shasum -a 256 -c -

[ -x "$py" ] || "$T/bin/uv" venv -q --python 3.11 "$venv"
"$T/bin/uv" pip install -q -p "$py" setuptools==80.10.2 wheel==0.48.0 cython==3.3.2
"$T/bin/uv" build -q --wheel --no-build-isolation -p "$py" "$zip" -o "$T/dl/wheels"
"$T/bin/uv" pip install -q -p "$py" "$T"/dl/wheels/basicsr-*.whl -r "$S/requirements-py311.txt"

# SadTalker calls "ffmpeg" by name: point that at the copy that came with imageio-ffmpeg.
ln -sf "$("$py" -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')" "$venv/bin/ffmpeg"

# Model files. The GFPGAN face enhancer is deliberately left out (non-commercial parts).
get() { [ -f "$2" ] || { curl -fsSL --retry 3 "$1" -o "$2.part" && mv "$2.part" "$2"; }; }
mkdir -p "$S/checkpoints" "$S/gfpgan/weights"
st=https://github.com/OpenTalker/SadTalker/releases/download/v0.0.2-rc
for f in mapping_00109-model.pth.tar mapping_00229-model.pth.tar SadTalker_V0.0.2_256.safetensors SadTalker_V0.0.2_512.safetensors; do
  get "$st/$f" "$S/checkpoints/$f"
done
fx=https://github.com/xinntao/facexlib/releases/download
get "$fx/v0.1.0/alignment_WFLW_4HG.pth" "$S/gfpgan/weights/alignment_WFLW_4HG.pth"
get "$fx/v0.1.0/detection_Resnet50_Final.pth" "$S/gfpgan/weights/detection_Resnet50_Final.pth"
get "$fx/v0.2.2/parsing_parsenet.pth" "$S/gfpgan/weights/parsing_parsenet.pth"
echo "Face tools ready in $T"
