// Draws the preview card of the pages that have no picture of their own: the star, the name of the museum in its
// three scripts, the tile map of the lands and the address. It also makes the two small icons from the star. It needs
// a running preview of a build, because the tile map, the names and the typefaces come from there.
//
//   node tools/dev/share-card.ts [http://localhost:4321]     writes site/static/share.jpg, and the two small icons
//
// The card is in git: nothing in the build can draw it without a browser. Run it again when the star, the tile map or
// the colours of the quarters change.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { ROOT } from '../ingest/lib/paths.ts';

const base = process.argv[2] ?? 'http://localhost:4321';
const site = JSON.parse(readFileSync(join(ROOT, 'site', 'config', 'site.json'), 'utf8')) as { host: string };
const STYLE = `
html,body{margin:0;padding:0;border:0}
#c{position:fixed;inset:0;width:1200px;height:630px;overflow:hidden;background:var(--bg);color:var(--text);z-index:9;border-top:10px solid var(--heading);box-sizing:border-box}
#t{position:absolute;left:76px;top:92px;width:640px}
#t .star{width:84px;height:84px;display:block;margin:0 0 30px -6px}
#t .star rect{fill:none;stroke:var(--heading);stroke-width:1.4}
#t h1{font:600 104px/1 "Source Serif 4";letter-spacing:.14em;text-transform:uppercase;color:var(--heading);margin:0;max-width:none}
#t .sub{font:italic 400 44px/1.2 "Source Serif 4";margin:14px 0 0;max-width:none}
#t .scripts{margin:34px 0 0;font-size:50px;line-height:1.2;color:var(--heading);max-width:none}
#t .scripts .lg{font:400 22px/1 "Source Sans 3";color:var(--text-muted);margin-left:14px}
#a{position:absolute;left:78px;bottom:44px;font:600 27px/1 "Source Sans 3";letter-spacing:.04em;color:var(--text-muted)}
#m{position:absolute;right:70px;top:86px;width:400px}
#m svg{display:block;width:100%;height:auto}
`;

/** An .ico file that holds one PNG of 48 × 48 pixels: a header of 6 bytes, one entry of 16, the picture. */
function ico(png: Buffer): Buffer {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(1, 2); // an icon
  head.writeUInt16LE(1, 4); // one picture
  head.writeUInt8(48, 6); head.writeUInt8(48, 7);
  head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); // one plane, 32 bits for a pixel
  head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}

const browser = await chromium.launch();
try {
  // The Content-Security-Policy of the museum allows no styles inside a page, and this page is made of them.
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true, colorScheme: 'dark' });
  await page.goto(`${base}/`);
  // The card is made of the parts of the home page: no name is typed here.
  await page.evaluate(`(() => {
    const pick = (q) => document.querySelector(q);
    const name = pick('.h-name').textContent, sub = pick('.h-sub').textContent;
    const scripts = pick('.home-scripts') ? pick('.home-scripts').innerHTML : '';
    const map = pick('.lands-panel svg').outerHTML;
    const star = '<svg class="star" viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14"/><rect x="5" y="5" width="14" height="14" transform="rotate(45 12 12)"/></svg>';
    const style = document.createElement('style');
    style.textContent = ${JSON.stringify(STYLE)};
    document.head.append(style);
    document.documentElement.dataset.theme = 'dark';
    const c = document.createElement('div');
    c.id = 'c';
    c.innerHTML = '<div id="t">' + star + '<h1></h1><p class="sub"></p><p class="scripts">' + scripts + '</p></div><div id="m">' + map + '</div><div id="a"></div>';
    c.querySelector('h1').textContent = name;
    c.querySelector('.sub').textContent = sub;
    c.querySelector('#a').textContent = ${JSON.stringify(site.host)};
    document.body.append(c);
  })()`);
  // `load` answers with the faces that it found, so an empty answer means a typeface that is not the museum's.
  const fonts = await page.evaluate(`(async () => {
    const out = [];
    for (const f of ['600 104px "Source Serif 4"', 'italic 400 44px "Source Serif 4"', '600 27px "Source Sans 3"']) if (!(await document.fonts.load(f)).length) out.push(f);
    await document.fonts.ready;
    return out;
  })()`) as string[];
  if (fonts.length) throw new Error(`The typefaces ${fonts.join(' and ')} did not load from ${base}.`);
  const jpg = await sharp(await page.screenshot({ type: 'png' })).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  writeFileSync(join(ROOT, 'site', 'static', 'share.jpg'), jpg);
  console.log(`site/static/share.jpg: ${jpg.length} bytes`);
  // The sign of the museum for programs that read no SVG: the home screen of a phone, and /favicon.ico.
  const sign = join(ROOT, 'site', 'static', 'favicon.svg');
  const png = (size: number) => sharp(sign, { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(join(ROOT, 'site', 'static', 'apple-touch-icon.png'), await png(180));
  writeFileSync(join(ROOT, 'site', 'static', 'favicon.ico'), ico(await png(48)));
} finally {
  await browser.close();
}
