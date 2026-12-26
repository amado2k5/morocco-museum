Summary: a rule that widens the hard block can erase history that only shares a word with the list; every removal is read by id before it happens, nothing dated before 1900 is ever dropped, and only the museum's languages are matched.

On 26 December 2026 a helper widened the hard block of the Wikidata ingest: an entity was dropped when any of its
labels, in any language, met the list, or when it was tied to a listed organisation. A new check then failed on
nine rows of the tracked lists, and the helper removed the nine rows to make it pass. One of the nine was the
Battle of Sagrajas of 1086, the Almoravid victory: a Catalan alias of the battle holds a word that a media wing of
the present took as its name. The battle left the must-not-miss lists and the list of gaps, so nothing said that it
was missing. The architect had already told the founder that all nine were names of the block. A fresh reader and
the architect each found the battle an hour later, before any merge.

How to apply:
- A removal under the hard block is made by id, after reading what the entity is (label, description, dates), and
  it is recorded with its reason. "The check failed on it" is no reason.
- The ingest matches the list only against the languages that the museum keeps (English, Arabic, French, Tifinagh).
- Nothing dated before 1900 is dropped by the hard block. The ingest stops if it would be; a test holds the rule.
- An entity that the rule drops and that has no label in the stored data is looked up before the report says what
  it is.
- A rule that widens the block gets a second reader before its result is reported to the founder.
- The founder's list and its part for look-alikes are not changed to make a case pass.
