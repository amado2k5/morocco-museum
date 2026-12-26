// The sentences of islam.museum, in the records that this museum keeps, that the check `voice` would refuse if they were its own.
//   node tools/dev/im-voice.ts        (npm run voice:im)
// A report for the founder: it always ends well and changes nothing. The importer prints the same (tools/ingest/islam-museum.ts).
import { voiceReport } from '../ingest/lib/im-voice.ts';
import { allRecords } from '../ingest/lib/jsonl.ts';

console.log(voiceReport([...allRecords()]).join('\n'));
