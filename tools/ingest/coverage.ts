// Writes derived/coverage.json: what the museum holds, by class and by chapter (tools/ingest/lib/coverage.ts). Run it
// after an ingest, and after an account or a picture is added: the check `coverage` compares the file with the records.
//
//   node tools/ingest/coverage.ts
import { writeFileSync } from 'node:fs';
import { COVERAGE_FILE, coverageText, measureData } from './lib/coverage.ts';

const c = measureData();
writeFileSync(COVERAGE_FILE, coverageText(c));
for (const [cls, n] of Object.entries(c.classes)) console.log(`${cls.padEnd(9)} records ${n.records}, pages ${n.pages}, rows ${n.below}, accounts ${n.accounts}, texts of islam.museum ${n.im}, with a picture ${n.pictures}`);
