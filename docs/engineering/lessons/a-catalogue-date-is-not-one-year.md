Summary: a catalogue date can be a range, a choice of two years, a guess or an open end; a reader that keeps the first year turns a doubt into a fact, and a rule that rests on the year (public domain by 1930) then rests on nothing.

On 26 December 2026 two reviews read the records of the library ingest. The reader of catalogue dates took one
year from each statement. "1348-1352 [1930-1933 or 1934]" became 1930: the Hijri range hid the Gregorian one, and
the last year was lost. "[between 1917 and 1930]", "[1909 or 1910]" and "[1930]-" became exact years. A year with
a question mark was "about", and still counted as a known year for decision D54. So 28 books had the class `pd`,
which allows a copy, on a year that the catalogue does not state as their last year of print. Three tests held
these faults: each expected the wrong value, because it was written from what the code gave.

How to apply:
- Before you write a reader for a field, list every shape of the field in the real material (digits as N, with
  counts) and read each shape. The 562 date statements of this library have 85 shapes.
- Keep the doubt in the record: the precision of the date, a note, and the same words in the sentence ("printed
  between 1917 and 1930"). Never store one year where the material gives two.
- A rule that compares a year with a limit takes the latest possible year. An open end, a question mark and a
  Hijri year alone are "not known".
- Write the expected value of a test from the material and the rule, not from the output of the code. Then hold
  the rule on the records themselves: "no `pd` book of Arabic Collections Online has a last year after 1930".
