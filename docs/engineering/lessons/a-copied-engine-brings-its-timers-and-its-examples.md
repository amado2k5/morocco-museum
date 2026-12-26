Summary: code copied from a sister project carries values that no residue of words shows: a timer that starts a workflow by itself, a start list of the other project's records, a number sized for the other project. Look for each kind by name before the first commit.

On 26 December 2026 the engine of the sister museum was in the fork and its tests passed. A helper that wrote the
hosting documents from the code then listed what the tests could not see:

- `neo4j-sync.yml` had `schedule:` every Monday. On `main` it would have started a sync workflow that only the
  founder may start, and it would have ended red every week, because the least number of nodes (15,000) was the
  sister museum's.
- The Connections explorer offered "Try: Hatshepsut" and twelve records to start with. The page hid them only
  because the records did not exist; with one name in common they would have appeared.
- Comments cited decisions by number (D356, H8). The numbers exist in this museum's file too, with other meanings.
- The loose search key was tuned for another romanisation; its comment promised results for names of the other
  country.

The repair is decisions D37 and D38: no timer until the founder's first load, start lists as data, and two new rules
in the check `residue` (names of the other history, decision numbers that this file does not have).

How to apply:
- After a copy, list every `schedule:`, `cron`, and `on:` of the workflows and every `crons =` of the Workers, and
  decide each one. A workflow on `main` with a timer runs without anybody.
- List every number that sizes something (a floor, a limit, a budget, a counter id) and ask whose measurement it is.
- Search the code for proper names, not only for the model's words. An example in a comment is harmless; the same
  name in a list or a string reaches a visitor.
- Give a second reader the code without the story, and ask for a document. What it cannot explain is residue.
