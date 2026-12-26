#!/bin/sh
# The UN Digital Library's file links redirect through /nanna/; plain curl follows them where urllib does not.
# robots.txt asks for a 5-second crawl delay, which is kept.
# It works in the folder of the harvest, $MUSEUM_RAW, and stops when that is not set.
[ -n "$MUSEUM_RAW" ] || { echo "un_docs.sh: set MUSEUM_RAW to the folder of the harvest." >&2; exit 1; }
here=$(cd "$(dirname "$0")" && pwd) || exit 1
cd "$MUSEUM_RAW" || exit 1
python3 -c "
import json
for s,i,u,p,l in json.load(open('scripts/countries/'+__import__('os').environ.get('UN_LIST','egypt-r3-files.json'))):
    if 'digitallibrary.un.org' in u: print(u, p)
" | while read url path; do
  [ -s "$path" ] && { echo "kept $path"; continue; }
  mkdir -p "$(dirname "$path")"
  # Ask the guard before every hop (the links redirect); curl itself follows no redirect.
  hops=0
  while :; do
    answer=$(python3 -I "$here/common.py" --may-fetch "$url") || { echo "SKIP $url $answer"; url=""; break; }
    next=$(curl -s -m 120 -r 0-0 -A "islam.museum research" -o /dev/null -w '%{redirect_url}' "$url")
    sleep 5
    [ -n "$next" ] || break
    url="$next"; hops=$((hops+1))
    [ "$hops" -lt 10 ] || { echo "SKIP $url too many redirects"; url=""; break; }
  done
  [ -n "$url" ] || continue
  if curl -sfL --max-redirs 0 -m 120 -A "islam.museum research" -o "$path" "$url" && head -c 4 "$path" | grep -q "%PDF"; then echo "saved $path"; else rm -f "$path"; echo "ERROR $path"; fi
  sleep 5
done
