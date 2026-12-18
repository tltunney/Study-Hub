#!/bin/bash
# One-time setup: TTS engine + voices (~350 MB). Safe to re-run.
set -e
M=${TTS_DIR:-$HOME/tts}; mkdir -p "$M"
pip install --break-system-packages -q kokoro-onnx soundfile numpy pillow >/dev/null
[ -s "$M/kokoro-v1.0.onnx" ] || curl -sSL -o "$M/kokoro-v1.0.onnx" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
[ -s "$M/voices-v1.0.bin" ] || curl -sSL -o "$M/voices-v1.0.bin" https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
which ffmpeg >/dev/null || (apt-get install -y -qq ffmpeg >/dev/null)
echo "TTS ready in $M"
