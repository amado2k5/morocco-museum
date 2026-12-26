Summary: when an official list exists that is complete and adds up (the census: 12 regions, 75 provinces and prefectures, 1,503 communes, every sum exact), make it the spine and join the knowledge base to it with two witnesses; do not build the list from the types of a knowledge base.

Rule set 1 of the places read the units from the types of Wikidata. For the communes that gave three types with
849, 216 and 1,281 entities (1,499 entities in all) for 1,503 communes: two entities for some communes, none for
one, a village with the name of its commune, a commune with no unit above. Any count that came out was "about right", and no check
could say which commune was missing.

The census of 2024 lists every unit with a code, a French and an Arabic name and a count, and its sums are exact.
With the list as the spine each of those faults became visible and countable: 1,487 communes joined by name and
count, 11 by name, 3 by count, 1 by its code, 1 with no entity (and the record exists all the same, from the list).

Three more things the same work showed:
- *The types of a source are not the museum's kinds.* The source called a commune of 1,019 people a city. The
  census says which commune is urban; the museum's own line (50,000) says which urban commune it calls a city (D58).
- *A French name beside an Arabic name is not always its reading.* "Casablanca" stood as the Latin form of
  الدار البيضاء until a rule compared the consonants (D59).
- *A note says what the source says and no more.* The list marks four counts with a star and the words "collected
  from the local administration". A first draft of the note added a reason ("because people there move with the
  seasons") that no source gives. It was taken out before the first commit. A reason is a fact, and a fact needs a
  source.

How to apply:
- Before an ingest of a class, ask: is there an official or scholarly list of this class that is complete (the
  rulers of a dynasty in a printed list, the sites of the World Heritage list, the mints of a corpus)? Make it the
  spine, and let the check add it up.
- A join needs two witnesses that do not depend on each other. Print how many records each kind of join made.
- Read the samples of every kind after each change of a rule, and read the odd ones first (the largest, the
  smallest, the one with no entity, the one that the fallback caught).
