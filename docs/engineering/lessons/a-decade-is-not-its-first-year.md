Summary: a date that a source knows to the decade or the century is a range; stored as its first year it reads as a fact ("c. 1380") and puts a death before a rule. Keep the precision, read the bounds and second values the source gives, and write the range in words.

Wikidata writes "the 1380s" as the year 1380 with a precision of ten years. The tool of Set 3 kept the year and
marked it "about". The page of a Marinid sultan then said "died c. 1380", and the same page said that he ruled
from 1386 to 1387. Every check was green: the year was a year, the mark was a mark. A fresh reviewer read the
page and saw it at once.

The source had more to give. Beside the coarse value stood a second, exact one (1387), and on other dates the
qualifiers "earliest date" and "latest date". The tool now reads them: one exact year inside the range is the
date; two bounds make "about" with a note; one bound stays in the note; with nothing more the date stays a decade
and the page writes "the 1380s" (`dateOf` in `tools/ingest/lib/rule.ts`, `coarse` in `site/lib/dates.ts`).

How to apply:
- Never turn a range into a point in the ingest. Keep the precision in the record, and let the page write it.
- Before a tool takes "the best value" of a source, print the other values and the qualifiers of ten records.
- A check of order (birth before rule before death) must read a coarse date as its whole range, and a second
  value in the note as a possible value (`ruleOutsideLife` in `tools/check/lives.ts`).
- The same holds for a place: a wide unit is not its point.
