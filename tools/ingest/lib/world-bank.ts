// The five figures of the World Bank on the chapter of today (work order 06, rule 16).
import { inflateRawSync } from 'node:zlib';
import type { Fact, Src } from './types.ts';

export const WORLD_BANK = 'source/world-bank-wdi-morocco';
/** The series, the words of the page, and how a value is written. */
export const SERIES: [code: string, words: string, write: (n: number) => string][] = [
  ['SP.POP.TOTL', 'people', (n) => Math.round(n).toLocaleString('en-US')],
  ['SP.URB.TOTL.IN.ZS', 'people in towns', (n) => `${n.toFixed(1)}%`],
  ['SP.DYN.LE00.IN', 'life expectancy at birth', (n) => `${n.toFixed(1)} years`],
  ['SE.ADT.LITR.ZS', 'adults who can read and write', (n) => `${n.toFixed(1)}%`],
  ['NY.GDP.PCAP.KD', 'income per person', (n) => `${Math.round(n).toLocaleString('en-US')} constant dollars of 2015`],
];

/** One file of a zip archive, by the start of its name. */
export function fromZip(zip: Buffer, start: string): string {
  const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (end < 0) throw new Error('the file is no zip archive');
  let at = zip.readUInt32LE(end + 16);
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20);
    const [n, x, c] = [zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32)];
    const name = zip.toString('utf8', at + 46, at + 46 + n), local = zip.readUInt32LE(at + 42);
    if (name.startsWith(start)) {
      const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(from, from + size);
      return (method === 0 ? data : inflateRawSync(data)).toString('utf8');
    }
    at += 46 + n + x + c;
  }
  throw new Error(`the archive has no file ${start}…`);
}

const cells = (line: string): string[] => [...line.matchAll(/"((?:[^"]|"")*)"|([^,]+)/g)].map((m) => (m[1] ?? m[2] ?? '').replaceAll('""', '"'));

/** The first and the newest year with a value, for each series. A series that is missing or empty stops the tool. */
export function figuresOf(csv: string): { code: string; words: string; first: [string, string]; newest: [string, string] }[] {
  const rows = csv.split(/\r?\n/);
  const head = rows.findIndex((l) => l.startsWith('"Country Name"'));
  if (head < 0) throw new Error('the table of the World Bank has no head row');
  const years = cells(rows[head]!);
  const byCode = new Map(rows.slice(head + 1).filter(Boolean).map((l) => cells(l)).map((c) => [c[3], c]));
  return SERIES.map(([code, words, write]) => {
    const row = byCode.get(code);
    const got = (row ?? []).flatMap((v, i) => (/^\d{4}$/.test(years[i] ?? '') && v.trim() !== '' ? [[years[i]!, write(Number(v))] as [string, string]] : []));
    if (!got.length) throw new Error(`the table of the World Bank has no value for the series ${code}`);
    return { code, words, first: got[0]!, newest: got.at(-1)! };
  });
}

/** The figures as facts of a record. Each series is a source of its own row, so that the page names its code. */
export function worldBankFacts(csv: string, at: number): { facts: Fact[]; src: Src[] } {
  const all = figuresOf(csv);
  return {
    facts: all.map((f, i) => ({ k: f.words, v: `${f.first[1]} in ${f.first[0]}; ${f.newest[1]} in ${f.newest[0]}`, s: at + i })),
    src: all.map((f) => ({ id: WORLD_BANK, loc: f.code })),
  };
}
