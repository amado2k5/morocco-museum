Summary: a position that one source gives can be hundreds of kilometres wrong and still pass every check (inside the frame, on no other record); compare it with a second source that is tied to the same official code, and take the point that the official unit names when the two disagree.

The stored Wikidata gives a point for 1,497 of the 1,503 communes. Set 4 compared each with the seat of the
boundary relation in OpenStreetMap that carries the commune's code of the census (`ref:MA:HCP`). The median distance
was 0 km and nine in ten lay within 3.5 km. But 65 points lay more than 10 km away, 34 more than 25 km, and one 529
km: Oulad Khallouf, a commune of Kelaat Sraghna, stood near Oujda, on the point of another place of the same name.
Sidi Taibi stood 287 km from itself. The check `positions` (T9) saw none of them: each point lay inside the frame,
and no other record of the museum stood on it.

A check can only see a fault that it has a second fact for. The second fact here was the code: the census gives the
code to the commune, OpenStreetMap ties the code to a boundary and a seat, so the seat is the commune's seat and not
a place that only has its name.

How to apply:
- For every class with positions, look for a second source that shares an identifier with the first (a code, a
  catalogue number), and compare all pairs, not a sample: 65 of 1,503 is 4 per cent, and a sample of twenty would
  probably have shown none.
- Write down the distance rule (`SEAT_NEAR_KM` in `tools/ingest/lib/census.ts`) and count how many records each
  side of it took; print the count on every run.
- The same holds for the villages, the monuments and the sites that come later: a point that only a name joined to
  its record is not yet a position.
- An entity can have several points: take the one nearest to the seat, not the first. That alone made the 65 far points
  40. And ask whose seat the kept point is nearest to: 19 points within the 10 km were nearer to the seat of another
  commune (Ksar El Majaz stood 0.2 km from the seat of Ksar Es-Seghir). The fresh review of Set 4 found both.
- The source of a position is named on the record (`x.gs`), so a visitor sees whose point it is.
