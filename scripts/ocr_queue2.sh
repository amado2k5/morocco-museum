#!/bin/zsh
# Apple Vision OCR worker, pass after pass (two workers at most: decision 18). Each pass rebuilds ocr/queue2.tsv with
# scripts/ocr_queue_build.py and takes the next line nobody holds (lock folder ocr/<id>.lock). "force" lines keep the old
# text-layer output as pages-layer.json / book-layer.txt and OCR every page again (--force-ocr), then write vision.done.
# Stops after a pass that finds nothing to do. Start:  for i in 1 2; do nohup scripts/ocr_queue2.sh $i >/dev/null 2>&1 & done
cd /Volumes/LaCie/morocco-museum-raw
OCR=/Users/ahmedabdelaal/islam-museum/scripts/harvest/library/ocr_book.py
while true; do
  [ "$1" = 1 ] && python3 scripts/ocr_queue_build.py >> logs/ocr-worker-$1.log 2>&1 || sleep 20
  did=0
  while IFS=$'\t' read -r kind pdf; do
    [ -z "$pdf" ] && continue
    id=$(basename "$(dirname "$pdf")")__$(basename "$pdf" .pdf)
    if [ "$kind" = force ]; then [ -f "ocr/$id/vision.done" ] && continue; else [ -f "ocr/$id/pages.json" ] && continue; fi
    mkdir "ocr/$id.lock" 2>/dev/null || continue
    did=1
    echo "$(date -u +%FT%TZ) start $kind $id" >> logs/ocr-worker-$1.log
    if [ "$kind" = force ]; then
      [ -f "ocr/$id/pages.json" ] && mv "ocr/$id/pages.json" "ocr/$id/pages-layer.json"
      [ -f "ocr/$id/book.txt" ] && mv "ocr/$id/book.txt" "ocr/$id/book-layer.txt"
      uv run --quiet --with pymupdf --with ocrmac python "$OCR" "$pdf" --out "ocr/$id" --no-png --force-ocr >> logs/ocr-worker-$1.log 2>&1 \
        && [ -f "ocr/$id/pages.json" ] && touch "ocr/$id/vision.done"
    else
      uv run --quiet --with pymupdf --with ocrmac python "$OCR" "$pdf" --out "ocr/$id" --no-png >> logs/ocr-worker-$1.log 2>&1
    fi
    echo "$(date -u +%FT%TZ) end $id $?" >> logs/ocr-worker-$1.log
    rmdir "ocr/$id.lock"
  done < ocr/queue2.tsv
  find ocr -maxdepth 2 -name '._*' -delete 2>/dev/null
  [ $did = 0 ] && { echo "$(date -u +%FT%TZ) nothing left; worker $1 stops" >> logs/ocr-worker-$1.log; break; }
done
