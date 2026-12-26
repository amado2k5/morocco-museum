// Where things are. The harvested material is read-only on the LaCie; work files live in the APFS build image.
import { join, resolve } from 'node:path';

/** The repository root. */
export const ROOT = resolve(import.meta.dirname, '..', '..', '..');
/** The records in git. */
export const DATA = join(ROOT, 'data');
/** The harvested material (read-only). */
export const RAW = process.env.MUSEUM_RAW ?? '/Volumes/LaCie/morocco-museum-raw';
/** Intermediate files that are not in git. */
export const WORK = process.env.MUSEUM_WORK ?? '/Volumes/morocco-build/work';
