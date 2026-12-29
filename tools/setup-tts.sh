#!/usr/bin/env bash
# Cài giọng đọc tiếng Việt chạy trên máy (Piper, giọng vais1000, CC BY 4.0).
set -euo pipefail
cd "$(dirname "$0")/tts"
[ -d venv ] || python3 -m venv venv
venv/bin/pip install -q piper-tts==1.9.3
mkdir -p voice
base=https://huggingface.co/rhasspy/piper-voices/resolve/main/vi/vi_VN/vais1000/medium
for f in vi_VN-vais1000-medium.onnx vi_VN-vais1000-medium.onnx.json MODEL_CARD; do
  [ -s "voice/$f" ] || curl -fL -o "voice/$f" "$base/$f"
done
echo "Xong. Chạy lại: node server.js"
