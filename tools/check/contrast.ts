// Contrast of the colour tokens (WCAG 2.2, 1.4.3 and 1.4.11), in both themes, read from site/styles/tokens.css.
// Text on its background needs 4.5:1, and so does the colour of a quarter, which colours words. Borders of controls
// and the focus ring need 3:1.
// Both themes are plain sets of colours, so that the theme switch works in a browser without light-dark(). The check
// reads the set of Limewash and the two sets of Night (by the device, by the switch), refuses two sets of Night that
// differ, and refuses light-dark() in every style sheet of the site.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, type Check, type Problem } from './lib.ts';

type Rgb = [number, number, number];

export function hex(s: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(s.trim());
  if (!m) throw new Error(`not a six-digit colour: ${s}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** OKLCH to linear sRGB, clipped to the sRGB range. */
export function oklch(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin: Rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return lin.map((x) => Math.min(1, Math.max(0, x))) as Rgb;
}

const lum = (lin: Rgb) => 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
export function ratio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}
const lumHex = (s: string) => lum(hex(s).map(toLinear) as Rgb);

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/** The colours of one rule: each `--name: #rrggbb`. A token with another kind of value is not a colour of the set. */
function colours(body: string | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of (body ?? '').matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*(?:;|$)/gi)) out.set(m[1], m[2].toLowerCase());
  return out;
}
/**
 * The three sets of colours of the token file: Limewash in the first rule `:root`; Night for the visitor who has
 * chosen nothing, inside the media rule `prefers-color-scheme: dark`; Night for the visitor who chose it with the
 * switch, under `[data-theme="dark"]`. A set that the file does not hold is undefined.
 */
function themeSets(css: string): { light?: Map<string, string>; device?: Map<string, string>; choice?: Map<string, string> } {
  const plain = withoutComments(css);
  const light = /(?:^|\})\s*:root\s*\{([^}]*)\}/.exec(plain)?.[1];
  const device = /@media[^{]*\(prefers-color-scheme:\s*dark\)[^{]*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/.exec(plain)?.[1];
  const choice = /:root\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(plain)?.[1];
  return { light: light === undefined ? undefined : colours(light), device: device === undefined ? undefined : colours(device), choice: choice === undefined ? undefined : colours(choice) };
}

/** Reads the colour of each token in both themes: `{ bg: { light: '#f7f3ea', dark: '#0f1420' } }`. Night is the set of the switch. */
export function readTokens(css: string): Record<string, { light: string; dark: string }> {
  const { light, choice } = themeSets(css);
  const out: Record<string, { light: string; dark: string }> = {};
  for (const [name, value] of light ?? []) { const dark = choice?.get(name); if (dark) out[name] = { light: value, dark }; }
  return out;
}

/**
 * What is wrong with the form of the two themes: a set that is missing, a colour that one theme has and the other
 * has not, two sets of Night that differ, and a colour that needs light-dark(). With one of these faults a visitor
 * would get a page of two themes at once, or a theme switch that changes its label and nothing else.
 */
export function themeProblems(css: string): string[] {
  const p: string[] = [];
  const { light, device, choice } = themeSets(css);
  if (/light-dark\(/i.test(withoutComments(css))) p.push('a value is written with light-dark(): a browser without that function loses the value, in both themes');
  if (!light) p.push('no first rule `:root { … }` with the colours of Limewash');
  if (!device) p.push('no rule `:root:not([data-theme="light"])` inside `@media … (prefers-color-scheme: dark)` with the colours of Night for the visitor who has chosen nothing');
  if (!choice) p.push('no rule `:root[data-theme="dark"]` with the colours of Night for the visitor who chose it');
  if (!light || !device || !choice) return p;
  for (const name of light.keys()) if (!choice.has(name)) p.push(`--${name} has a colour in Limewash and none in Night`);
  for (const name of choice.keys()) if (!light.has(name)) p.push(`--${name} has a colour in Night and none in Limewash`);
  for (const name of new Set([...device.keys(), ...choice.keys()])) {
    if (device.get(name) !== choice.get(name)) p.push(`--${name} is ${device.get(name) ?? 'missing'} in Night by the device and ${choice.get(name) ?? 'missing'} in Night by the switch; the two sets must be the same`);
  }
  return p;
}

const BACKGROUNDS = ['bg', 'bg-raised', 'bg-sunken'];
const TEXT = ['text', 'text-muted', 'heading', 'link', 'link-hover', 'ok', 'warn'];
const GRAPHIC = ['line-strong', 'focus'];
/** Pairs that the design promises above 7:1 on the page background. */
const STRONG = ['text', 'heading'];
/** The names of the two themes, as the interface gives them (site/strings/en.json). */
const THEME_NAMES = { light: 'Limewash', dark: 'Night' } as const;

/** The colours of the quarters: one token `--q-<id>` for each quarter of schema/lands.json. They colour words too. */
export function quarterTokens(): string[] {
  const lands = JSON.parse(readFileSync(join(ROOT, 'schema', 'lands.json'), 'utf8')) as { quarters: { id: string }[] };
  return lands.quarters.map((q) => `q-${q.id}`);
}

export const contrastCheck: Check = {
  name: 'contrast',
  about: 'every colour pair of both themes meets WCAG 2.2 AA, the colours of the quarters included, and both themes are plain sets that need no light-dark()',
  run: () => {
    const file = 'site/styles/tokens.css';
    const css = readFileSync(join(ROOT, file), 'utf8');
    const tokens = readTokens(css);
    const problems: Problem[] = themeProblems(css).map((message) => ({ file, message }));
    // No other style sheet may bring the function back: its rule would be lost where the tokens are not.
    const styles = join(ROOT, 'site', 'styles');
    for (const f of readdirSync(styles).filter((x) => x.endsWith('.css') && x !== 'tokens.css').sort()) {
      if (/light-dark\(/i.test(withoutComments(readFileSync(join(styles, f), 'utf8')))) problems.push({ file: `site/styles/${f}`, message: 'a value is written with light-dark(): a browser without that function loses the value; use the tokens of site/styles/tokens.css' });
    }
    const missing = new Set<string>();
    const need = (name: string) => {
      if (!tokens[name] && !missing.has(name)) { missing.add(name); problems.push({ file, message: `the token --${name} is missing, or is not a six-digit colour in both themes` }); }
      return tokens[name];
    };
    const quarters = quarterTokens();
    // A quarter that has no rule `[data-q="<id>"]` would take the colour of the headings without a word of warning.
    for (const q of quarters) {
      if (!css.includes(`[data-q="${q.slice(2)}"] { --land: var(--${q}); }`)) problems.push({ file, message: `the quarter ${q.slice(2)} has no rule [data-q="${q.slice(2)}"] that sets --land` });
    }
    for (const theme of ['light', 'dark'] as const) {
      const themeName = THEME_NAMES[theme];
      for (const bgName of BACKGROUNDS) {
        const bg = need(bgName);
        if (!bg) continue;
        const bgL = lumHex(bg[theme]);
        const test = (name: string, min: number) => {
          const t = need(name);
          if (!t) return;
          const r = ratio(lumHex(t[theme]), bgL);
          if (r < min) problems.push({ file, message: `${themeName}: --${name} on --${bgName} is ${r.toFixed(2)}:1; it needs ${min}:1` });
        };
        for (const name of TEXT) test(name, 4.5);
        // The colour of a quarter fills a tile and also colours the name of the quarter: it needs the ratio of text.
        for (const name of quarters) test(name, 4.5);
        for (const name of GRAPHIC) test(name, 3);
        if (bgName === 'bg') for (const name of STRONG) test(name, 7);
      }
    }
    return problems;
  },
};
