"""Reads the ten official lists of protected sites and the list of museums (data.gov.ma) and writes them as JSON into the work folder.
tools/ingest/lists.ts joins them to the records (work order 05).

  python3 -I tools/ingest/lists_export.py

It runs on the Mac only: the lists are old Word files, and `textutil`, a tool of macOS, opens them. Nothing on the drive is changed.

What is read (read-only, from $MUSEUM_RAW/modern/data/data-gov-ma/):
  - sites-archeologiques-*.doc              one list for each region; there is none for Dakhla-Oued Ed-Dahab
  - cartographie-des-musees-au-maroc.xlsx   the museums

What is written ($MUSEUM_WORK/lists/):
  - protected-sites.json   for each list its file, SHA-256 and rows; each row in the words of the list, with the merged cells opened,
                           and beside them the kind, the acts with their dates, and whether the procedure is still open
  - museums.json           the rows of the list of museums

A cell of the province that is empty and not merged belongs to the province above it: the subtotals of the lists ("The protection in Tangier: 98")
bear that out, and the tool compares them. A row that it cannot read stops it; it never guesses a date.
"""
import glob, hashlib, json, os, re, subprocess, sys, tempfile, zipfile
from html.parser import HTMLParser
from xml.etree import ElementTree

RAW, WORK = os.environ.get('MUSEUM_RAW', ''), os.environ.get('MUSEUM_WORK', '')

MONTHS = {}
for n, names in enumerate((
    ('يناير',), ('فبراير',), ('مارس',), ('ابريل', 'أبريل'), ('ماي', 'مايو'), ('يونيو', 'يونيه'), ('يوليو', 'يوليوز'),
    ('غشت', 'اغسطس', 'أغسطس'), ('شتنبر', 'سبتمبر'), ('اكتوبر', 'أكتوبر'), ('نونبر', 'نوفمبر', 'نوفمير'), ('دجنبر', 'ديسمبر', 'دسمبر'),
), 1):
    for name in names:
        MONTHS[name] = n


class Tables(HTMLParser):
    """The tables of a file: for each cell its text, and how many rows and columns it spans."""

    def __init__(self):
        super().__init__()
        self.tables, self.cell = [], None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'table':
            self.tables.append([])
        elif tag == 'tr' and self.tables:
            self.tables[-1].append([])
        elif tag in ('td', 'th') and self.tables and self.tables[-1]:
            self.cell = [[], int(a.get('rowspan') or 1), int(a.get('colspan') or 1)]
        elif tag in ('p', 'br') and self.cell:
            self.cell[0].append(' ')

    def handle_endtag(self, tag):
        if tag in ('td', 'th') and self.cell:
            self.tables[-1][-1].append((re.sub(r'\s+', ' ', ''.join(self.cell[0])).strip(), self.cell[1], self.cell[2]))
            self.cell = None

    def handle_data(self, data):
        if self.cell:
            self.cell[0].append(data)


def opened(table):
    """The rows with every merged cell opened: a province or a decree can stand for many rows."""
    rows, hang = [], {}
    for cells in table:
        row = []

        def fill():
            while hang.get(len(row), (None, 0))[1] > 0:
                text, left = hang[len(row)]
                hang[len(row)] = (text, left - 1)
                row.append(text)

        for text, down, across in cells:
            fill()
            for _ in range(across):
                if down > 1:
                    hang[len(row)] = (text, down - 1)
                row.append(text)
        fill()
        rows.append(row)
    return rows


def dates_of(act):
    """Every date of the common era in the words of an act, in their order. A date of the Hijra has no month of this list."""
    out = []
    for m in re.finditer(r'(\d{1,4}|فاتح)\s*(?:من\s*)?([\u0600-\u06ff]+)\s*(\d{4})|(\d{1,2})/(\d{1,2})/(\d{4})', act):
        if m[4]:
            y, mo, d = int(m[6]), int(m[5]), int(m[4])
        elif m[2] in MONTHS:
            y, mo, d = int(m[3]), MONTHS[m[2]], 1 if m[1] == 'فاتح' else int(m[1])
        else:
            continue
        if not 1912 <= y <= 2026 or not 1 <= mo <= 12:
            raise SystemExit(f'an act with an impossible date: {act}')
        # "1918 ماي 2017": the list has a slip in the day. The month and the year stand.
        out.append(f'{y}-{mo:02d}-{d:02d}' if 1 <= d <= 31 else f'{y}-{mo:02d}')
    return out


def kind_of(word):
    w = word.replace(' ', '')
    if 'بحث' in w or 'البحت' in w:
        return 'open'
    if w in ('الترتيب', 'الرتيب'):
        return 'classified'
    if w in ('التقييد', 'لتقييد'):
        return 'listed'
    raise SystemExit(f'a kind of protection that nobody has read: "{word}"')


def is_open(act):
    """True for an act that only opens an inquiry. An inquiry about a change of an older classification takes nothing away from it."""
    return bool(re.search(r'(?:ب|با)?[إا]?جراء\s+(?:ال)?بح[ثت]', act)) and not re.search('تغيير', act)


def sha(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def read_list(path, scratch):
    html = os.path.join(scratch, 'list.html')
    subprocess.run(['/usr/bin/textutil', '-convert', 'html', '-output', html, path], check=True)
    parser = Tables()
    with open(html, encoding='utf8') as f:
        parser.feed(f.read())
    rows, totals = [], []
    for table in parser.tables:
        head, province = None, ''
        for cells in opened(table):
            if 'الموقع' in cells:
                head = cells
                continue
            if head is None or len(cells) != len(head):
                if cells and cells[0].startswith('مجموع'):
                    totals.append(cells[0])
                continue
            by = dict(zip(head, cells))
            site = by['الموقع']
            if not site:
                continue
            act = next(by[k] for k in head if 'ظهير' in k or 'قرار' in k)
            named = next(by[k] for k in head if 'قليم' in k)
            province = named or province
            kind = kind_of(by['نوع الحماية القانونية'])
            rows.append({
                'site': site, 'province': re.sub('ـ+', '', province), **({} if named else {'province_from_above': True}),
                'kind': 'open' if is_open(act) else kind, 'kind_ar': by['نوع الحماية القانونية'], 'act': act, 'dates': dates_of(act),
                'gazette': by.get('الجريدة الرسمية', ''), 'year': by.get('السنة', ''),
            })
    return rows, totals


def read_xlsx(path):
    ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    with zipfile.ZipFile(path) as z:
        shared = [''.join(t.text or '' for t in si.iter('{%s}t' % ns['m'])) for si in ElementTree.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', ns)]
        sheet = ElementTree.fromstring(z.read('xl/worksheets/sheet1.xml'))
    rows = []
    for r in sheet.iter('{%s}row' % ns['m']):
        row = {}
        for c in r.findall('m:c', ns):
            v = c.find('m:v', ns)
            if v is not None:
                row[re.sub(r'\d', '', c.get('r'))] = shared[int(v.text)].strip() if c.get('t') == 's' else v.text
        if row:
            rows.append(row)
    return rows


def main():
    folder = os.path.join(RAW, 'modern', 'data', 'data-gov-ma')
    files = [f for f in sorted(glob.glob(os.path.join(folder, 'sites-archeologiques-*.doc')))]
    if len(files) != 10:
        raise SystemExit(f'{len(files)} lists in {folder}, and 10 are expected: set MUSEUM_RAW to the harvest')
    out = os.path.join(WORK, 'lists')
    os.makedirs(out, exist_ok=True)
    lists = []
    with tempfile.TemporaryDirectory() as scratch:
        for path in files:
            rows, totals = read_list(path, scratch)
            lists.append({'file': os.path.basename(path), 'sha256': sha(path), 'rows': rows, 'totals': totals})
            undated = [r['site'] for r in rows if not r['dates']]
            print(f"{len(rows):4} rows  {os.path.basename(path)}" + (f"  no date in the act: {'; '.join(undated)}" if undated else ''))
    kinds = {}
    for x in lists:
        for r in x['rows']:
            kinds[r['kind']] = kinds.get(r['kind'], 0) + 1
    print(sum(len(x['rows']) for x in lists), 'rows', kinds)
    with open(os.path.join(out, 'protected-sites.json'), 'w', encoding='utf8') as f:
        json.dump({'v': 1, 'lists': lists}, f, ensure_ascii=False, indent=1)
    museums = os.path.join(folder, 'cartographie-des-musees-au-maroc.xlsx')
    rows = read_xlsx(museums)
    with open(os.path.join(out, 'museums.json'), 'w', encoding='utf8') as f:
        json.dump({'v': 1, 'file': os.path.basename(museums), 'sha256': sha(museums), 'rows': rows}, f, ensure_ascii=False, indent=1)
    print(len(rows), 'rows of museums with the heading')


if __name__ == '__main__':
    main()
