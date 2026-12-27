// Where the harvested pictures are, and the permanent name ("base") of each one.
// The base carries the source and the source's own id (`met/546454`), so a derivative's address never changes.
// This list is made from the live lines of the harvest manifests only (decision D75): it opens no folder of the drive
// and does not read `data/`, so the probe and the ingest tools agree on every base.
import { liveLines } from '../../ingest/lib/manifest.ts';

export type Original = { base: string; path: string; source: string };

/** Formats that the derive tool reads. Video, PDF, DjVu, sound and SVG files of the Commons sets are left out. */
export const RASTER = /\.(jpe?g|png|tiff?|gif|webp)$/i;

/** The files and the folders that stand straight in a folder, by the paths of the live lines. */
function lister(paths: Iterable<string>): (dir: string) => string[] {
  const inside = new Map<string, Set<string>>();
  for (const path of paths) {
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const dir = parts.slice(0, i).join('/');
      if (!inside.has(dir)) inside.set(dir, new Set());
      inside.get(dir)!.add(parts[i]!);
    }
  }
  return (dir) => [...(inside.get(dir) ?? [])].sort();
}

/** The museums of the later objects, and the folders of their pictures. */
export const LATER: [string, string][] = [
  ['met', 'met-open-access/images-later'], ['cleveland', 'cleveland-open-access/images-later'], ['aic', 'museums/aic/images'],
];

/** The base of the picture of a later object: `later/met-447000`. */
export function laterBase(museum: string, sid: string | number): string {
  return `later/${museum}-${sid}`;
}

/** The base of a picture of the National Gallery of Art: the number of the work, and the first eight signs of the name that the gallery gives the picture. A work can have several. */
export const ngaBase = (objectid: string, uuid: string): string => `nga/${objectid}-${uuid.slice(0, 8).toLowerCase()}`;
/** The base of a side of a coin of Berlin: `vs` is the front, `rs` the back, as in the names of its files. */
export const berlinBase = (id: string | number, side: 'vs' | 'rs'): string => `berlin/${id}-${side}`;

/** The base of the scan of an old map: `maps/icgc-africa-472`, `maps/pcl-morocco-1830`. A map in several sheets shows its first; of the Army Map Service, the index. */
const PCL_MAPS = 'maps/pcl/';
export function mapBase(path: string): string | undefined {
  const icgc = /^maps\/icgc\/(africa-\d+)\/01-[^/]+\.jpg$/.exec(path);
  if (icgc) return `maps/icgc-${icgc[1]}`;
  if (path === `${PCL_MAPS}ams/morocco_200k/index_map.jpg`) return 'maps/pcl-ams';
  const pcl = /^maps\/pcl\/historical\/([a-z0-9_]+)\.jpg$/.exec(path);
  return pcl ? `maps/pcl-${pcl[1]!.replaceAll('_', '-')}` : undefined;
}
/** The base of a picture of the European Space Agency: the number of its page, `esa/192076`. */
export const esaBase = (path: string): string | undefined => { const m = /^images\/esa\/(\d+)-[^/]+\.(?:jpg|tiff?)$/.exec(path); return m ? `esa/${m[1]}` : undefined; };

// Not on the list, because the host of their pictures says no in its robots.txt (schema/closed-sites.json; decision
// D63): the American Numismatic Society (numismatics.org), the Smithsonian (ids.si.edu) and the Wellcome Collection
// (wellcomecollection.org). The harvest still holds such files; a line that names a closed host is never live.
export const SOURCES = ['met', 'cleveland', 'walters', 'nga', 'berlin', 'commons', 'later', 'maps', 'esa'] as const;
export type SourceName = (typeof SOURCES)[number];

/** Every harvested picture of the named sources (all when none is named) that has a live line, in a stable order. */
export function* originals(sources: readonly string[] = SOURCES, live: Iterable<string> = liveLines().keys()): Generator<Original> {
  const paths = [...live];
  const list = lister(paths);
  const simple: [string, string][] = [
    ['met', 'met-open-access/images'], ['cleveland', 'cleveland-open-access/images'],
    ['walters', 'museums/walters/images'],
  ];
  for (const [source, dir] of simple) {
    if (!sources.includes(source)) continue;
    for (const f of list(dir)) {
      if (!RASTER.test(f)) continue;
      const stem = f.slice(0, f.lastIndexOf('.'));
      if (!/^[A-Za-z0-9-]+$/.test(stem)) continue;
      yield { base: `${source}/${stem.toLowerCase()}`, path: `${dir}/${f}`, source };
    }
  }
  // One folder for each work or coin.
  if (sources.includes('nga')) {
    for (const id of list('images/nga')) for (const f of list(`images/nga/${id}`)) if (/^[0-9a-f-]{36}\.jpg$/.test(f)) yield { base: ngaBase(id, f), path: `images/nga/${id}/${f}`, source: 'nga' };
  }
  if (sources.includes('berlin')) {
    const root = 'images/berlin-muenzkabinett';
    for (const id of list(root)) for (const f of list(`${root}/${id}`)) {
      const side = /_(vs|rs)\.jpg$/.exec(f)?.[1] as 'vs' | 'rs' | undefined;
      if (side) yield { base: berlinBase(id, side), path: `${root}/${id}/${f}`, source: 'berlin' };
    }
  }
  // The later objects (from late Roman times to the 20th century) were harvested after the first packs were made.
  // Their pictures have bases of their own, so that they travel in packs of their own (`pack-family.ts`).
  if (sources.includes('later')) {
    for (const [museum, dir] of LATER) {
      for (const f of list(dir)) if (/^\d+\.jpg$/.test(f)) yield { base: laterBase(museum, f.slice(0, -4)), path: `${dir}/${f}`, source: 'later' };
    }
  }
  for (const [source, baseOf] of [['maps', mapBase], ['esa', esaBase]] as const) {
    if (sources.includes(source)) for (const path of [...paths].sort()) { const base = baseOf(path); if (base) yield { base, path, source }; }
  }
  if (sources.includes('commons')) {
    const root = 'images/commons';
    const seen = new Set<string>();
    for (const set of list(root)) {
      for (const f of list(`${root}/${set}`)) {
        const m = /^(\d+)\.([A-Za-z0-9]+)$/.exec(f);
        if (!m || !RASTER.test(f)) continue;
        // A file can be in two sets (two categories). The first set in the alphabet keeps it.
        if (seen.has(m[1])) continue;
        seen.add(m[1]);
        yield { base: `commons/${m[1]}`, path: `${root}/${set}/${f}`, source: 'commons' };
      }
    }
  }
}
