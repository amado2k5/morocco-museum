// Writes the built files and remembers the hash and size of each, for the manifest.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { recordCounts } from './claims.ts';

export class Out {
  readonly dir: string;
  readonly files = new Map<string, { h: string; n: number }>();
  /** The addresses of the pages that no sitemap names: a day of the calendar without a record. */
  readonly unlisted = new Set<string>();
  /** The counts that each page states of its own lists, by the file of the page (site/lib/claims.ts, `here`). */
  readonly counted = new Map<string, string[]>();
  private made = new Set<string>();
  /**
   * The addresses that have no page (site/lib/floor.ts). A text or a list of `schema/` may link to one of these records: the
   * page prints the words without the link, because the record is only a row.
   */
  moved: ReadonlySet<string> = new Set();

  /** `keep` leaves the folder as it is (used to write the styles and scripts again on top of a finished build). */
  constructor(dir: string, keep = false) {
    this.dir = dir;
    // The folder itself stays (it can be a link to a faster disk); a new build empties it.
    mkdirSync(dir, { recursive: true });
    if (!keep) for (const f of readdirSync(dir)) rmSync(join(dir, f), { recursive: true, force: true });
  }

  /** Writes one file. `path` is relative to the output folder and uses forward slashes. */
  write(path: string, body: string | Buffer): void {
    if (this.files.has(path)) throw new Error(`Two pages want the same file: ${path}`);
    if (typeof body === 'string' && path.endsWith('.html')) {
      const page = recordCounts(body);
      body = page.html;
      if (page.counted.length) this.counted.set(path, page.counted);
    }
    const buf = typeof body === 'string' ? Buffer.from(body, 'utf8') : body;
    const full = join(this.dir, path);
    const d = dirname(full);
    if (!this.made.has(d)) { mkdirSync(d, { recursive: true }); this.made.add(d); }
    writeFileSync(full, buf);
    this.files.set(path, { h: createHash('sha256').update(buf).digest('hex'), n: buf.length });
  }

  /** Writes the page at an address that ends with a slash: `/person/x/` → `person/x/index.html`. */
  page(url: string, html: string): void {
    if (!url.startsWith('/') || !url.endsWith('/')) throw new Error(`A page address must start and end with "/": ${url}`);
    const body = this.moved.size ? html.replace(/<a\b[^>]*?\shref="(\/[a-z]+\/[^"#?/]+\/)(?:[#?][^"]*)?"[^>]*>([\s\S]*?)<\/a>/g, (all, to: string, words: string) => (this.moved.has(to) ? `<span class="nopage">${words}</span>` : all)) : html;
    this.write(`${url.slice(1)}index.html`, body);
  }

  has(path: string): boolean {
    return this.files.has(path);
  }
}
