#!/bin/zsh
# Apple Vision OCR queue for the Arabic books (resumable). Each worker takes the next PDF in ocr/queue.txt that has no
# ocr/<id>/pages.json and no lock folder ocr/<id>.lock, and runs islam.museum's ocr_book.py on it (Arabic by default).
# Start N workers:  for i in 1 2; do nohup scripts/ocr_queue.sh $i >/dev/null 2>&1 & done
cd /Volumes/LaCie/morocco-museum-raw
OCR=/Users/ahmedabdelaal/islam-museum/scripts/harvest/library/ocr_book.py
while read -r pdf; do
  [ -z "$pdf" ] && continue
  id=$(basename "$(dirname "$pdf")")__$(basename "$pdf" .pdf)
  [ -f "ocr/$id/pages.json" ] && continue
  mkdir "ocr/$id.lock" 2>/dev/null || continue
  echo "$(date -u +%FT%TZ) start $id" >> logs/ocr-worker-$1.log
  uv run --quiet --with pymupdf --with ocrmac python "$OCR" "$pdf" --out "ocr/$id" --no-png >> logs/ocr-worker-$1.log 2>&1
  echo "$(date -u +%FT%TZ) end $id $?" >> logs/ocr-worker-$1.log
  rmdir "ocr/$id.lock"
  find ocr -name '._*' -delete 2>/dev/null
done < ocr/queue.txt
