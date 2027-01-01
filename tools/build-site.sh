#!/usr/bin/env bash
# Gom bản để đưa lên mạng vào thư mục dist/ (không gồm video và giọng đọc trên máy).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir -p dist
cp -r index.html hoc.html tv.html play.html sitemap.xml robots.txt CNAME manifest.webmanifest sw.js README.md DANH-MUC.md css js img engine dist/
mkdir dist/data && cp data/bai-*.txt data/tim.txt data/co-pho.txt dist/data/ && cp -r data/sach dist/data/   # không chép data/rieng
cat > dist/_headers <<'H'
/play.html
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
/engine/*
  Cross-Origin-Embedder-Policy: require-corp
H
touch dist/.nojekyll
du -sh dist
