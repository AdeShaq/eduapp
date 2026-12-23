#!/usr/bin/env bash
# Makes everything again: logo files, mockups, the guidelines pages and the PDF. Needs Node 22, Chrome and ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"
node export.mjs
tmp=$(mktemp -d); mkdir -p mockups pages
node render.mjs still mockups.html --at 0,1,2,3,4,5,6 --size 1920x1080 --out "$tmp/m"
i=0; for n in sign hall-screen notice-board phone desk-sign stickers mug-and-book; do mv "$tmp/m/t$i.00.png" "mockups/$n.png"; i=$((i + 1)); done
node render.mjs still guidelines.html --at "$(seq -s, 0 19)" --size 1920x1080 --out "$tmp/p"
for i in $(seq 0 19); do mv "$tmp/p/t$i.00.png" "pages/$(printf %02d $((i + 1))).png"; done
node pdf.mjs "pages/*.png" --out attenda-guidelines.pdf
