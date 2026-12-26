Summary: when a link and the page it leads to are made in two places, both must ask the same question; a small museum shows the difference that a large one hides.

On 26 December 2026 the first five objects of the museum were all coins. The hall of the collection listed the
kinds of its objects and linked "coin" to `/collection/all/kind/coin/`. The build makes the pages of the kinds only
when a class has more than one kind, so the link led nowhere. The check `links` found it on the first build. The
sister museum never saw the fault: its classes have always had many kinds. The same difference stood in four
halls.

How to apply:
- When a template writes a link to a family of pages, read the condition under which the build makes that family
  and use the same condition, or better, one function for both.
- Build with very little data on purpose (one record of a class, one kind, one page of a list). A thin slice is a
  test that a full museum cannot be.
- The floors that the engine's tests brought with them had the same cause: a number that was true of a full
  museum and false of a small one. They are in the launch check now (D47).
