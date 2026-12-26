/** The rows of a comma-separated text, each by the names of the first line. A field in quotes may hold commas, line ends and doubled quotes. */
export function csvRows(text: string): Record<string, string>[] {
  const lines: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const t = text.replace(/^\ufeff/, '');
  const endField = () => { row.push(field); field = ''; };
  const endRow = () => { endField(); if (row.length > 1 || row[0]) lines.push(row); row = []; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (t[i + 1] === '"') { field += c; i++; } else quoted = false;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') endField();
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; endRow(); }
    else field += c;
  }
  if (quoted) throw new Error('the text ends inside a quoted field: the file is cut');
  if (field || row.length) endRow();
  const head = lines.shift() ?? [];
  return lines.map((l, n) => {
    if (l.length !== head.length) throw new Error(`row ${n + 2} has ${l.length} fields; the first line has ${head.length}`);
    return Object.fromEntries(head.map((k, i) => [k, l[i]!]));
  });
}
