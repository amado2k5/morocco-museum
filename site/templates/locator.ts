// The locator map on the page of a record: the land, the high ground, the rivers and the mark of the record. It is
// an SVG that names one shared drawing, so it needs no script and takes few bytes. The words under it say the same
// as the picture. The drawing has no boundary line (site/lib/locator.ts).
import { h, join as joinParts, raw, type Raw } from '../lib/html.ts';
import { MAP_FILE, MAP_GROUP, MAP_H, MAP_W, type PlaceMap } from '../lib/locator.ts';
import { t } from '../lib/strings.ts';
import { atlasAt } from './atlas.ts';

/** Where one spot is, without a full stop: "In Fez Prefecture". */
export function whereWords(m: PlaceMap['spots'][number]): string {
  const { spot, found, cert } = m;
  // A unit of the administrative division is named as that on a page that carries the standing note.
  const unit = spot.unit ? (spot.division ? t('pm.unit.division', spot.unit.label) : spot.unit.label) : '';
  if (found) {
    const name = cert ? `${found.label} (${t('rec.cert', cert)})` : found.label;
    return unit ? t('pm.foundIn', name, unit) : t('pm.found', name);
  }
  if (spot.mark === 'about') return unit ? t('pm.aboutIn', unit) : t('pm.about');
  return unit ? t('pm.in', unit) : t('pm.point');
}

/** All the words of the map: the places, then what the marks mean where a mark is not a plain dot. */
export function mapWords(map: PlaceMap): string {
  const list = map.spots.map(whereWords);
  const notes = new Set(map.spots.flatMap((m) => m.spot.notes).map((n) => t(`pm.note.${n}`)));
  // "near" is a word about the place, not a doubt.
  if (map.spots.some((m) => m.cert && m.cert !== 'near')) notes.add(t('pm.note.cert'));
  const first = list.length > 1 ? `${t('pm.several', list.length)} ${list.join('. ')}` : list[0]!;
  return [`${first}.`, ...notes].join(' ');
}

/** The links to larger maps: the museum's own atlas, and a map of another maker, whose words say so. */
export function mapLinks(lat: number, lon: number): Raw {
  return joinParts([
    h`<a href="${atlasAt(lat, lon)}">${t('atlas.open')}</a>`,
    h`<a class="ext" href="https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${lon}#map=12/${lat}/${lon}" rel="external">${t('pm.openMap')}</a>`,
  ], raw(' · '));
}

/** The figure of a record's map. */
export function placeMap(map: PlaceMap): Raw {
  const words = mapWords(map);
  const marks = map.spots.map(({ spot }) => {
    const [x, y] = spot.at;
    return spot.mark === 'dot' ? h`<circle class="pm-dot" cx="${x}" cy="${y}" r="12"/>` : h`<circle class="pm-ring" cx="${x}" cy="${y}" r="22"/>`;
  });
  return h`<figure class="pm"><svg viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${t('pm.alt', words)}"><use href="${MAP_FILE}#${MAP_GROUP}"/>${marks}</svg>
<figcaption><p>${words}</p><p>${mapLinks(map.lat, map.lon)}</p><p class="credit"><a href="/about/licences/#a-maps">${t('pm.credit')}</a></p></figcaption></figure>`;
}
