#!/bin/sh
# One command rebuilds the intro video from script.txt, a voice and a portrait:
#   sh render.sh [voice] [portrait]        e.g. sh render.sh bf_emma portrait.jpg
# Output: out/intro/coach-intro.mp4, coach-intro.vtt and poster.jpg. About 20 minutes on an M1 Pro.
# SIZE=512 is sharper but needs far more memory than a 16 GB Mac has free.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
voice="${1:-bf_emma}"
portrait="${2:-$here/portrait.jpg}"
case "$portrait" in /*) ;; *) portrait="$PWD/$portrait" ;; esac
[ -f "$portrait" ] || { echo "No portrait at $portrait"; exit 1; }
T="${APEX_TOOLS:-$(cd "$here/../../.." && pwd)/apex-coach-tools}"
ff="$T/venv-face/bin/ffmpeg"
[ -x "$ff" ] || { echo "Run setup-face.sh first."; exit 1; }

sh "$here/voices.sh" "$voice"

work="$here/out/work"
out="$here/out/intro"
mkdir -p "$work" "$out"
( cd "$T/SadTalker" && PATH="$T/venv-face/bin:$PATH" PYTORCH_ENABLE_MPS_FALLBACK=1 "$T/venv-face/bin/python" inference.py \
    --driven_audio "$here/out/voice-$voice.wav" --source_image "$portrait" \
    --preprocess full --still --size "${SIZE:-256}" --batch_size 1 \
    --result_dir "$work" --result_name raw.mp4 )

# The face box can reach into the top-left corner, so the still picture's corner goes back on top:
# it keeps the logo and tagline crisp.
"$ff" -v error -y -i "$work/raw.mp4" -i "$portrait" -i "$here/out/voice-$voice.wav" -filter_complex \
  "[1:v][0:v]scale2ref[still][video];[still]crop=iw*0.36:ih*0.2:0:0[corner];[video][corner]overlay=0:0,scale=720:-2,format=yuv420p[v]" \
  -map "[v]" -map 2:a -c:v libx264 -crf 23 -preset slow -c:a aac -b:a 96k -shortest -movflags +faststart "$out/coach-intro.mp4"
cp "$here/out/voice-$voice.vtt" "$out/coach-intro.vtt"
"$ff" -v error -y -i "$portrait" -vf scale=720:-2 -q:v 3 "$out/poster.jpg"
# What the app uses.
cp "$out/coach-intro.mp4" "$out/poster.jpg" "$here/../public/coach/"
"$ff" -v error -y -i "$here/out/voice-$voice.wav" -c:a aac -b:a 64k -movflags +faststart "$here/../public/coach/intro.m4a"
cp "$here/out/voice-$voice.vtt" "$here/../public/coach/intro.vtt"
echo "Done: $out/coach-intro.mp4"
