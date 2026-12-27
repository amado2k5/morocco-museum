"""Takes the places of Pleiades that lie in the frame of the museum's maps out of the file of the whole ancient world, into the work folder.
tools/ingest/ancient.ts makes the records from them (work order 07).

  python3 -I tools/ingest/ancient_export.py

What is read (read-only, from $MUSEUM_RAW/places/pleiades/):
  - pleiades-places-latest.csv.gz    the point, how exact it is, the periods
  - pleiades-places-latest.json.gz   the names, the types, the connections, and the text on the modern location ("details")

What is written: $MUSEUM_WORK/ancient/pleiades.json. Nothing is judged here; each place keeps the words of Pleiades.
The file of all places is larger than one string of Node may be, so Python reads it.
"""
import csv, gzip, hashlib, html, json, os, re, sys

RAW, WORK = os.environ.get('MUSEUM_RAW', ''), os.environ.get('MUSEUM_WORK', '')
WEST, EAST, SOUTH, NORTH = -17.6, -0.6, 20.4, 36.6
FOLDER = 'places/pleiades/'
TABLE, TEXTS = FOLDER + 'pleiades-places-latest.csv.gz', FOLDER + 'pleiades-places-latest.json.gz'


def plain(text):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', text or ''))).replace('\u2060', '').strip()


def main():
    if not os.path.isdir(RAW) or not WORK:
        sys.exit('set MUSEUM_RAW and MUSEUM_WORK')
    csv.field_size_limit(10 ** 9)
    with open(os.path.join(RAW, TABLE), 'rb') as f:
        table = f.read()
    with open(os.path.join(RAW, TEXTS), 'rb') as f:
        texts = f.read()
    rows = {}
    for r in csv.DictReader(gzip.decompress(table).decode('utf8').splitlines()):
        if r['reprLat'] and SOUTH <= float(r['reprLat']) <= NORTH and WEST <= float(r['reprLong']) <= EAST:
            rows[r['id']] = r
    places = []
    for p in json.loads(gzip.decompress(texts))['@graph']:
        r = rows.pop(p['id'], None)
        if r is None:
            continue
        places.append({
            'id': p['id'], 'title': plain(p['title']), 'types': p['placeTypes'], 'description': plain(p['description']), 'details': plain(p.get('details')),
            'geo': [float(r['reprLat']), float(r['reprLong'])], 'precision': r['locationPrecision'],
            'periods': [x for x in r['timePeriodsKeys'].split(',') if x],
            'names': [{'romanized': plain(n['romanized']), 'attested': plain(n['attested']), 'lang': n['language'], 'type': n['nameType']} for n in p['names']],
            'at': [x['connectsTo'].rsplit('/', 1)[-1] for x in p['connections'] if x.get('connectionType') == 'at'],
        })
    if rows:
        sys.exit(f'the table has places that the file of texts does not have: {sorted(rows)[:10]}')
    places.sort(key=lambda p: int(p['id']))
    out = os.path.join(WORK, 'ancient')
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'pleiades.json'), 'w', encoding='utf8') as f:
        json.dump({'files': [{'path': n, 'sha256': hashlib.sha256(b).hexdigest()} for n, b in ((TABLE, table), (TEXTS, texts))], 'places': places}, f, ensure_ascii=False, indent=1)
    print(f'{len(places)} places of Pleiades in the frame')


if __name__ == '__main__':
    main()
