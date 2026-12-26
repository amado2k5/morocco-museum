Summary: a scholar's book title can hold words that the content-safety list blocks; the ingest leaves the record out and reports it, and only the founder adds a phrase to the list's "looks alike" part.

On 26 December 2026 the check `safety` stopped the library: the title of an academic book of the year 2000 about a
medieval state uses, in their plain historical sense, two words that the list reads as the name of a listed
group. The list came from islam.museum word for word, and it has a part for phrases that look alike, with four
such book titles. Adding a fifth would have made the check pass in one line. That line is a change to the
founder's hard block, so it is not the builder's to write.

Later that day the check began to read every tracked text file, and three harvest lists hold the title. It is now a row of
`REVIEWED`: the exact string of the lists, free only where its line holds nothing more, why, who read it and the day. The founder decided on the row that day.

How to apply:
- An ingest tool tests every finished record against the list (`findBlocked`) and writes no record that matches.
  It names the scan in its report, which is not in git. `heldForSafety` in `tools/ingest/lib/library.ts` is the
  example; the Wikidata ingest has had the same rule from the start.
- The question goes to the founder once, in `plan.md` section 5, with the item's identifier and without the
  words that match (the check reads the documents too).
- The museum must be complete without the record. Do not cite it, and do not describe it on a page.
