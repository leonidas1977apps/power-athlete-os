#!/bin/sh
# Rebuilds the voice samples. Tools and model weights live outside the repository.
T="${APEX_TOOLS:-$(cd "$(dirname "$0")/../../.." && pwd)/apex-coach-tools}"
HF_HOME="$T/models" HF_HUB_DISABLE_TELEMETRY=1 exec "$T/venv-voice/bin/python" "$(dirname "$0")/voice.py" "$@"
