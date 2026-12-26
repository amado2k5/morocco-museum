Summary: a browser check sees only the pages on its list; add the page of every state (an empty answer, an empty hall, a refused question), not only the page of every template.

On 26 December 2026 the browser check of the fork got a search that finds nothing in its list. It measured a layout
shift of 0.15 (the limit is 0.1): the foot of the page jumped when the room kept for the answer was given back. The
same code is live in the sister museum, whose list holds only searches that find something. The repair is decision
D28.

How to apply:
- For every page that a script fills, list three addresses: an answer, an empty answer, and the service away.
- When a set adds a page family, it adds its pages to `samplePages()` in `tools/check/browser.ts` in the same commit.
- A check that passes says "no fault on these pages". Write the list where the reader of the result can see it.
