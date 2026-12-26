// A Leaflet layer for the land under the atlas: PMTiles archives with WebP tiles of 512 pixels
// (tools/maps/build_basemap.py). Two things differ from the raster layer that the PMTiles library brings:
// 1. An archive may hold its near zooms for a part of the ground only. Where a tile is absent, and nearer than the
//    last zoom of the archive, the layer draws the part of the nearest wider tile that covers the same ground. So
//    the visitor sees less detail there, and never a hole.
// 2. On a dense screen a tile stands on 256 CSS pixels (sharp). On other screens it stands on 512 CSS pixels, one
//    map zoom higher, which needs a quarter of the requests.
// The caller gives Leaflet and the PMTiles library, so the file depends on nothing.

export const TILE_PIXELS = 512;
const MIME = { 2: 'image/png', 3: 'image/jpeg', 4: 'image/webp', 5: 'image/avif' };

/** Which tile covers the ground of tile z/x/y `up` levels wider, and which square of it to draw. */
export function ancestor(z, x, y, up) {
  const n = 2 ** up;
  const size = TILE_PIXELS / n;
  return { z: z - up, x: Math.floor(x / n), y: Math.floor(y / n), left: (((x % n) + n) % n) * size, top: (((y % n) + n) % n) * size, size };
}

/** How many levels wider to try for a zoom, the nearest first, in an archive with the zooms min to max. */
export function stepsToTry(z, min, max) {
  const out = [];
  for (let up = Math.max(0, z - max); z - up >= min; up++) out.push(up);
  return out;
}

/** Reads the header of an archive and gives its layer. It throws when the archive cannot be read. */
export async function basemapLayer(L, pmtiles, url, sharp = window.devicePixelRatio > 1.5) {
  const archive = new pmtiles.PMTiles(url);
  const { minZoom, maxZoom, tileType } = await archive.getHeader();
  const offset = sharp ? 0 : -1; // zoom of the archive = zoom of the map + offset

  async function find(z, x, y, signal) {
    for (const up of stepsToTry(z, minZoom, maxZoom)) {
      const part = ancestor(z, x, y, up);
      const found = await archive.getZxy(part.z, part.x, part.y, signal);
      if (found) return { data: found.data, part };
    }
    return null;
  }

  const Layer = L.GridLayer.extend({
    createTile(coords, done) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = TILE_PIXELS;
      canvas.setAttribute('aria-hidden', 'true'); // a tile is a picture without a meaning of its own
      const stop = new AbortController();
      canvas.cancelLoad = () => stop.abort();
      find(coords.z + offset, coords.x, coords.y, stop.signal).then(async (found) => {
        if (found) {
          const picture = await createImageBitmap(new Blob([found.data], { type: MIME[tileType] ?? 'image/webp' }));
          const context = canvas.getContext('2d');
          context.imageSmoothingQuality = 'high';
          const { left, top, size } = found.part;
          context.drawImage(picture, left, top, size, size, 0, 0, TILE_PIXELS, TILE_PIXELS);
          picture.close?.();
        }
        done(undefined, canvas);
      }).catch((error) => { if (error.name !== 'AbortError') done(error, canvas); });
      return canvas;
    },
  });
  const layer = new Layer({ tileSize: sharp ? TILE_PIXELS / 2 : TILE_PIXELS, minNativeZoom: minZoom - offset, minZoom: 0, maxZoom: 24 });
  layer.on('tileunload', (event) => event.tile.cancelLoad?.());
  return { layer, minZoom, maxZoom };
}
