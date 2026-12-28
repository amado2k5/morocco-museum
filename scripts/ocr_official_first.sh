#!/bin/zsh
# Puts the official scans of ocr/official-scans.txt before the books. It takes the place of worker 2, so there are never more
# than two OCR workers: it stops the shell of worker 2, lets the book that is being read finish, reads the scans, and starts
# worker 2 again. Use: scripts/ocr_official_first.sh <pid of worker 2>, or, when that shell has already been stopped,
# scripts/ocr_official_first.sh book <pid of the reader that is still at work>
cd /Volumes/LaCie/morocco-museum-raw
OCR=/Volumes/LaCie/country-museums/tools/ocr_book.py
export OCR_LATIN="fr-FR,en-US"
L=logs/ocr-worker-2.log
if [ "$1" = book ]; then child=$2; else
  ps -o command= -p $1 | grep -q "ocr_queue2.sh 2" || { echo "pid $1 is not worker 2"; exit 1; }
  child=$(pgrep -P $1 | head -1)
fi
line=$(grep " start " $L | tail -1); kind=$(echo $line | awk '{print $3}'); id=$(echo $line | awk '{print $4}')
[ "$1" = book ] || kill $1
while [ -n "$child" ] && kill -0 $child 2>/dev/null; do sleep 5; done
[ "$kind" = force ] && [ -f "ocr/$id/pages.json" ] && touch "ocr/$id/vision.done"
[ -n "$id" ] && [ -d "ocr/$id.lock" ] && rmdir "ocr/$id.lock"
echo "$(date -u +%FT%TZ) end $id (worker 2 gives way to the official scans)" >> $L
while IFS=$'\t' read -r pages chars pdf; do
  id=$(basename "$(dirname "$pdf")")__$(basename "$pdf" .pdf)
  [ -f "ocr/$id/pages.json" ] && continue
  echo "$(date -u +%FT%TZ) start official $id" >> $L
  uv run --quiet --with pymupdf --with ocrmac python "$OCR" "$pdf" --out "ocr/$id" --no-png --force-ocr < /dev/null >> $L 2>&1
  echo "$(date -u +%FT%TZ) end $id $?" >> $L
done < ocr/official-scans.txt
nohup scripts/ocr_queue2.sh 2 >/dev/null 2>&1 &
echo "official scans done; worker 2 started again"
