// check:hygiene. Nothing that must stay out of git is in git: no harvested originals, no macOS side files,
// no file too large to review, no file name that breaks on another file system.
import { isLink, read, size, trackedFiles, type Check, type Problem } from './lib.ts';

// Originals (books, scans, archives, raw media) never enter git. Media reach the site through R2.
const FORBIDDEN_EXT = new Set([
  'pdf', 'djvu', 'epub', 'mobi', 'tif', 'tiff', 'jp2', 'psd', 'zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar',
  'mp3', 'mp4', 'mov', 'wav', 'flac', 'ogg', 'sqlite', 'db', 'pmtiles', 'mbtiles', 'glb', 'obj', 'stl',
]);
// Raster images are allowed only in these folders (small interface images and test fixtures).
const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif']);
const IMAGE_OK = ['site/static/', 'tests/fixtures/', 'docs/making-of/'];
const MAX_BYTES = 9 * 1024 * 1024;
// Named exemptions from the size limit, each with its reason and its own ceiling.
// The harvest manifest is the groundwork's one growing file (one line per harvested file). GitHub refuses files
// above 100 MB, so a manifest must be split before it reaches 90 MB.
const SIZE_EXEMPT: Record<string, number> = {
  'manifests/harvest_manifest.jsonl': 90 * 1024 * 1024,
  // The same manifest with the licence class of each file, as the groundwork froze it.
  'manifests/harvest_manifest.classified.jsonl': 90 * 1024 * 1024,
  // The manifest of the Wikimedia sidecar files, one line per harvested file.
  'manifests/harvest_manifest-commons-sidecars.jsonl': 90 * 1024 * 1024,
};
// Text in the form of a source (a web page, a transcription, the words of a page) is in git only by name, with its reason.
// The words of a source stay on the harvest drive and in the work folder (decisions D70 and D75).
const TEXT_EXT = new Set(['txt', 'html', 'htm', 'xml', 'wikitext']);
export const TEXT_OK: Record<string, string> = {
  'docs/making-of/live-board/index.html': 'a page of this project: the board of the build',
  'index/must-not-miss/wikipedia-ruler-lists/en-List-of-rulers-of-Morocco.wikitext': 'the list of rulers that the ground work took from Wikipedia (CC BY-SA), to hold the museum against; no page of a source',
  'index/must-not-miss/wikipedia-ruler-lists/ar-قائمة-حكام-المغرب.wikitext': 'the same list of the Wikipedia in Arabic (CC BY-SA)',
  'index/must-not-miss/wikipedia-ruler-lists/fr-Liste-des-dirigeants-ayant-régné-sur-le-Maroc.wikitext': 'the same list of the Wikipedia in French (CC BY-SA)',
  'scripts/countries/morocco-commons-files.txt': 'a harvest list of the ground work: names of files, written by hand',
  'scripts/countries/morocco-huggingface.txt': 'a harvest list of the ground work: names of datasets, written by hand',
  'scripts/countries/morocco-mendeley.txt': 'a harvest list of the ground work: names of datasets, written by hand',
  'scripts/countries/morocco-zenodo.txt': 'a harvest list of the ground work: names of datasets, written by hand',
  'scripts/countries/morocco-wikisource.txt': 'a harvest list of the ground work: names of Wikisource pages, written by hand',
  'site/fonts/text/OFL-NotoNaskhArabic.txt': 'the licence of a typeface, which must go with it',
  'site/fonts/text/OFL-NotoSansTifinagh.txt': 'the licence of a typeface, which must go with it',
  'site/fonts/text/OFL-NotoSerifHebrew.txt': 'the licence of a typeface, which must go with it',
  'site/fonts/text/OFL-SourceSans3.txt': 'the licence of a typeface, which must go with it',
  'site/fonts/text/OFL-SourceSerif4.txt': 'the licence of a typeface, which must go with it',
  'site/vendor/pmtiles.LICENSE.txt': 'the licence of a script that the atlas runs, which must go with it',
  'tests/fixtures/story/trial-walk.txt': 'a text of the museum, written for a test',
};
/** The folders that hold what the museum made: a page text of a source has no place in them, whatever its name. */
const MADE = /^(?:data|derived|content)\//;
/** The names of page texts: pages/0001.txt beside a document, and the folders of the shelf and of the OCR. */
const PAGE_NAME = /(?:^|\/)pages?\/[^/]*\d{3,}\.[a-z0-9]+$|(?:^|\/)(?:documents-pages|ocr)\/|(?:^|\/)\d{4}\.txt$/;

/**
 * Why a file is the text of a page of a source, or undefined. The form: the name of a page file, the form feed that
 * pdftotext writes between pages, or a line of JSON with the number of a page and its text, as the indexes hold them.
 */
export function pageText(file: string, content: () => string): string | undefined {
  if (!MADE.test(file)) return undefined;
  if (PAGE_NAME.test(file)) return 'has the name of a page text of a source';
  if (!/\.(?:jsonl?|md|txt|csv|tsv)$/.test(file)) return undefined;
  const text = content();
  if (text.includes('\f')) return 'holds the page breaks of a text that was taken from a PDF';
  if (/"page"\s*:\s*\d+[^{}]*"text"\s*:\s*"[^"]{200,}|"text"\s*:\s*"[^"]{200,}"[^{}]*"page"\s*:\s*\d+/.test(text)) return 'holds pages of a source with their text';
  return undefined;
}

/** Why a file with the ending of a text or a web page may not be in git, or undefined. */
export function textFile(file: string): string | undefined {
  const ext = /\.([^./]+)$/.exec(file)?.[1]?.toLowerCase() ?? '';
  if (!TEXT_EXT.has(ext) || Object.hasOwn(TEXT_OK, file.normalize('NFC'))) return undefined;
  return `is a .${ext} file; the words of a source stay out of git. A file of the museum's own needs its name and its reason in TEXT_OK (tools/check/hygiene.ts)`;
}

// Names that Windows reserves, with or without an extension.
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

export const hygiene: Check = {
  name: 'hygiene',
  about: 'no originals, no page text of a source, no side files, no oversized files, portable file names',
  run() {
    const problems: Problem[] = [];
    const seen = new Map<string, string>();
    for (const file of trackedFiles()) {
      let bytes: number;
      try { bytes = size(file); } catch (e) {
        // A link that leads nowhere is a fault; a file that is deleted and not yet committed is on its way out.
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        if (isLink(file)) problems.push({ file, message: 'is a link that leads nowhere' });
        continue;
      }
      const parts = file.split('/');
      const base = parts[parts.length - 1];
      const ext = base.includes('.') ? base.split('.').pop()!.toLowerCase() : '';
      if (base.startsWith('._') || base === '.DS_Store') {
        problems.push({ file, message: 'is a macOS side file; it must not be committed' });
      }
      if (FORBIDDEN_EXT.has(ext)) {
        problems.push({ file, message: `is a .${ext} file; originals and archives stay out of git` });
      }
      if (IMAGE_EXT.has(ext) && !IMAGE_OK.some((p) => file.startsWith(p))) {
        problems.push({ file, message: 'is a raster image outside the folders that allow one; media go to R2' });
      }
      for (const why of [textFile(file), pageText(file, () => read(file).toString('utf8'))]) if (why) problems.push({ file, message: why });
      const limit = SIZE_EXEMPT[file] ?? MAX_BYTES;
      if (bytes > limit) {
        const mb = (n: number) => (n / 1048576).toFixed(1);
        problems.push({ file, message: `is ${mb(bytes)} MB; the limit for this file is ${mb(limit)} MB` });
      }
      for (const part of parts) {
        if (RESERVED.test(part)) problems.push({ file, message: `has the reserved name "${part}"` });
        if (/[<>:"\\|?*]/.test(part) || /[. ]$/.test(part)) {
          problems.push({ file, message: `has a name that is not legal on every file system: "${part}"` });
        }
      }
      const lower = file.toLowerCase();
      const twin = seen.get(lower);
      if (twin && twin !== file) problems.push({ file, message: `differs only by letter case from ${twin}` });
      seen.set(lower, file);
    }
    return problems;
  },
};
