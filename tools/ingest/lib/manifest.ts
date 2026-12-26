// The harvest manifest: one line for every harvested file, with its licence string and its source address.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { closedSite } from './closed.ts';
import { readJsonl } from './jsonl.ts';
import { RAW } from './paths.ts';

export type ManifestLine = {
  source: string; source_id?: string; local_path: string; source_url?: string; license?: string;
  timestamp_utc?: string; sha256?: string; kind?: string; credit?: string; title?: string;
};

/**
 * How many lines of the manifest the readers below left out because their file came from a closed host
 * (schema/closed-sites.json), by host. A tool prints it in its report.
 */
export const leftOutClosed = new Map<string, number>();

/** True when the file of a line may be used: it did not come from a host whose robots.txt says no. */
export function openLine(line: Pick<ManifestLine, 'source_url'>): boolean {
  const row = line.source_url ? closedSite(line.source_url) : undefined;
  if (row) leftOutClosed.set(row[0]!, (leftOutClosed.get(row[0]!) ?? 0) + 1);
  return !row;
}

/**
 * Manifest lines by local path, for the paths that start with one of the given prefixes. A line of a closed host
 * is not returned: for the ingest its file does not exist.
 */
export function manifestFor(prefixes: string[], file: string = join(RAW, 'manifests', 'harvest_manifest.jsonl')): Map<string, ManifestLine> {
  const out = new Map<string, ManifestLine>();
  if (!existsSync(file)) return out;
  for (const line of readJsonl<ManifestLine>(file)) {
    if (line?.local_path && prefixes.some((p) => line.local_path.startsWith(p)) && openLine(line)) out.set(line.local_path, line);
  }
  return out;
}

/** The local paths of the files that came from a closed host. The list of pictures for the media tools leaves them out. */
export function closedPaths(file: string = join(RAW, 'manifests', 'harvest_manifest.jsonl')): Set<string> {
  const out = new Set<string>();
  if (!existsSync(file)) return out;
  for (const line of readJsonl<ManifestLine>(file)) if (line?.local_path && line.source_url && closedSite(line.source_url)) out.add(line.local_path);
  return out;
}

/** The month of the harvest ("2026-12") from the earliest line, for the `at` of a source reference. */
export function harvestMonth(lines: Iterable<ManifestLine>): string | undefined {
  let min: string | undefined;
  for (const l of lines) if (l.timestamp_utc && (!min || l.timestamp_utc < min)) min = l.timestamp_utc;
  return min?.slice(0, 7);
}
