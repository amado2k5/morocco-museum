Summary: a check that admits a new kind of value (a calendar, a class, a precision) admits it for every tool that reads the field; before the check opens, find every reader of the field and prove what each does with the new kind, or keep the check closed.

On 26 December 2026 the check on a date's calendar was built. The architecture document named three calendars,
Gregorian, Julian and Hijri, and no record held a Hijri date. The architect ruled that the check should allow all
three, and a small printer for a Hijri date was added, with tests. Everything was green. A fresh reviewer then
followed the year of a date through the code: the graph wrote it without its calendar, the page of connections
would have printed a Hijri year as a year of the common era, the list of recordings sorted it among Gregorian
years, and a chapter was found by comparing it with Gregorian years. The printer was right and four other readers
were wrong. The same day a party dated to "the 1950s" passed a rule on the year 1956, because the rule read the
year and not its precision: the same fault in another field.

The ruling was reversed. Version 1 stores Gregorian and Julian dates only; the Hijri wording of a source stays in
the date's note, which the page prints. Storing a Hijri date as such is a design change that names every reader.

How to apply:
- Before a check admits a new kind of value, search for every place that reads the field (`grep` the field's name
  in `tools/`, `site/` and `workers/`) and write a test for each with a value of the new kind.
- A value that no record holds today is not safe because it is absent: the check is the only door, so the door
  stays shut until the readers are proved.
- A rule that compares a date reads its precision and decides by the latest year the date can mean, or the
  earliest, whichever the rule protects.
- When a document and the code disagree about what is allowed, the narrower one stands until the wider is built.
