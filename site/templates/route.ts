// The page of a road: its stops in order, with the distance between them as the crow flies and a map that joins them with
// straight lines; and, for a net of roads, its stretches as rows, with their lines as the source draws them. A line of a
// road is never a border, and a stop abroad without a record stays in words.
import type { End, Stop } from '../../tools/ingest/lib/types.ts';
import { h, num, type Raw } from '../lib/html.ts';
import { km } from '../lib/neighbours.ts';
import type { Notes } from '../lib/prose.ts';
import type { R, Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { marksMap, netMap } from './locator.ts';
import { countHead, link } from './parts.ts';
import { kmWords } from './place-parts.ts';

type Point = [number, number];
function recordOf(store: Store, r: R, id: string | undefined): R | undefined {
  const x = id ? store.byId.get(id) : undefined;
  if (id && !x) throw new Error(`${r.id}: there is no record ${id}, which the road names`);
  return x;
}
/** Where a stop is: its own position, or that of its record. */
function pointOf(store: Store, r: R, s: Stop): Point | undefined {
  const x = recordOf(store, r, s.id);
  return s.geo ?? (x?.geo && !x.flags?.includes('doubtful-position') ? (x.geo as Point) : undefined);
}

function stopsPart(store: Store, r: R, stops: Stop[], notes: Notes): Raw {
  const at = stops.map((s) => pointOf(store, r, s));
  const legs = at.slice(1).map((b, i) => (at[i] && b ? km(at[i]!, b) : undefined));
  const whole = legs.every((x) => x !== undefined);
  // A stop without a position breaks the line: no straight way passes over it.
  const lines: Point[][] = [[]];
  for (const p of at) if (p) lines.at(-1)!.push(p); else lines.push([]);
  const map = marksMap(at.flatMap((p, i) => (p ? [{ n: i + 1, at: p }] : [])), t(whole ? 'road.map' : 'road.map.gap'), lines);
  return h`<section class="road" aria-labelledby="h-stops">${countHead(2, t('road.stops'), stops.length, 'h-stops')}<p class="tally-note">${t('road.stops.note')}${whole && legs.length > 1 ? ` ${t('road.total', kmWords(legs.reduce<number>((n, x) => n + x!, 0)))}` : ''}</p>
<div class="road-cols"><ol class="road-stops">${stops.map((s, i) => {
    const x = recordOf(store, r, s.id);
    if (!x && !s.t) throw new Error(`${r.id}: stop ${i + 1} has no record and no name`);
    return h`<li>${x ? link(x) : s.t}${s.s !== undefined && r.src[s.s] ? notes.mark(r.src[s.s]!) : ''}${legs[i] !== undefined ? h`<span class="leg">${t('road.leg', kmWords(legs[i]!))}</span>` : ''}</li>`;
  })}</ol>${map}</div></section>`;
}

function stretchesPart(store: Store, r: R, notes: Notes): Raw {
  const rows = r.stretches!;
  const end = (e: End) => { const x = recordOf(store, r, e.id); return x ? (x.label === e.t ? link(x) : h`${link(x)} (${e.t})`) : h`${e.t}`; };
  const length = (list: number[] | undefined) => (list ?? []).map((x) => t('km', num(Math.round(x * 10) / 10))).join(' + ');
  // The map names the ends that have a record, in the words of the source. Many stretches lie close together, so a number for each would hide them.
  const ends = new Map(rows.flatMap((x) => [x.from, x.to]).flatMap((e) => { const g = pointOf(store, r, e); return e.id && g ? [[e.id, { at: g, name: e.t }] as const] : []; }));
  const map = netMap([...ends.values()], t('road.stretches.map'), rows.flatMap((x) => x.line ?? []));
  return h`<section class="road" aria-labelledby="h-stretches">${countHead(2, t('road.stretches'), rows.length, 'h-stretches')}<p class="tally-note">${t('road.stretches.note')}</p>${r.src.some((s) => s.id === 'source/itiner-e') ? h`<p class="tally-note">${t('road.length.note')}</p><p class="tally-note">${t('road.cert.note')}</p>` : ''}
${map}<div class="table-wrap" tabindex="0" role="region" aria-label="${t('road.stretches')}"><table class="rows"><thead><tr><th scope="col">${t('road.number')}</th><th scope="col">${t('road.from')}</th><th scope="col">${t('road.to')}</th><th scope="col">${t('road.length')}</th><th scope="col">${t('road.cert')}</th></tr></thead><tbody>${rows.map((x, i) =>
    h`<tr><td>${i + 1}</td><td>${end(x.from)}</td><td>${end(x.to)}</td><td>${length(x.km)}${x.short ? h`<br><span class="meta">${t('road.short', x.short.join(` ${t('and')} `))}</span>` : ''}</td><td>${x.cert ?? ''}${r.src[x.s ?? -1] ? notes.mark(r.src[x.s!]!) : ''}</td></tr>`)}</tbody></table></div></section>`;
}

export function roadSection(store: Store, r: R, notes: Notes): Raw | '' {
  if (r.cls !== 'route' || (!r.stops?.length && !r.stretches?.length)) return '';
  return h`${r.stops?.length ? stopsPart(store, r, r.stops, notes) : ''}${r.stretches?.length ? stretchesPart(store, r, notes) : ''}`;
}
