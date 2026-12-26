Summary: a table in a public repository that says why an entity is left out says it of that entity in public; keep the list outside git, and let one door apply it.

The museum leaves out the people who are tied to a listed organisation. Until 26 December 2026 a table in `schema/` held five of their Wikidata
ids beside the words "hard block", without a name, and that looked safe. An id is a name: anybody can look it up. A sister museum tried hashes
of the ids; a colleague read them back within minutes, because all ids of Wikidata can be tried.

How to apply:
- The list lives outside every repository, and the tools read it into memory. No id of it is written, printed, or put into an error, a test or a commit message.
- A tool that needs the list stops without it. A check that can only run where the list is says so.
- Filter at the door where the data is read, not in each step after it. `readCopy` does it for the copy of islam.museum; a test fails when a tool
  opens another door.
- The words of an empty result ("left out: 3") are a number and never a row.
