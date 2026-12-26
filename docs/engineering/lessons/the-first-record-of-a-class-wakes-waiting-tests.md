Summary: a test that waits for the records of a class wakes with the first record of that class, also when the record comes from another source than the test thinks of; run the whole suite after the first record of every class, and let a test about one source wait for that source.

On 26 December 2026 the first pictures of the museum were ten photographs of five coins. The single tests of the
set passed. The whole suite then showed five failures that no changed file explained. Each was a test of the engine
that had waited for "a picture": two of them read the word lists and the captions of Wikimedia Commons, which the
museum did not have yet; three held a number or a list of a full museum (a film and a sound in the media index, 250
English titles, a chosen lead picture). The same day the proof of the path (`npm run prove`) showed a fault of the
same family that no test had: the smoke test of a deploy looks up the word "Atlas" in the texts, and no text of
the museum had it yet, so a deploy would have failed after it had published.

How to apply:
- After the first record of a class arrives, run the whole suite, not only the tests of the files that changed.
- A test that reads what one source gives waits for that source: `waitForSource('media', 'commons')` in
  `tests/lib/records.ts`, not `waitFor('media')`.
- Sort a woken test as D47 says: the rule for each record stays in the test; how much there must be goes to the
  launch check, with a number of this museum. Never delete the question.
- A fixed example of a tool (a word, a record, a page that a smoke test asks for) is a promise about the content.
  Give each such example a point of the launch check, so that the museum cannot be deployed before it is true.
