# 14 · The calendar

The pages of the centuries, the years and the days, the rulers in order, and "Surprise me". This document says what the code does
today. Every line of these pages comes from a record.

## 1. The files

| File | Role |
|---|---|
| [`site/lib/calendar.ts`](../../site/lib/calendar.ts) | the rules, as functions that read records and return lists |
| [`site/templates/calendar.ts`](../../site/templates/calendar.ts) | the pages |
| [`site/lib/dates.ts`](../../site/lib/dates.ts) | dates in words, the name of a century, the Hijri years |
| [`site/lib/succession.ts`](../../site/lib/succession.ts) | the ruler before and the ruler after |
| `schema/periods.json`, `schema/rulers.json` | the chapters; the offices and words of rule |
| [`tools/dev/rulers.ts`](../../tools/dev/rulers.ts) | prints what the page of the rulers shows; it makes the table of section 6 |

## 2. The addresses

`/century/15/` and `/century/15-bce/`; `/year/1952/` and `/year/664-bce/`; `/day/07-23/`; `/time/centuries/`, `/time/today/`,
`/time/rulers/`. An address never changes. There is no year 0 and no century 0: the years before the common era are negative numbers in
the data. The 15th century is 1401 to 1500.

## 3. Which record stands where

- Seven classes are in the calendar: event, person, state, monument, work, object, group.
- A **year page** takes a date that the source gives to the year, the month or the day. A **century page** also takes "about", a
  decade and a century. A date to the millennium names no century. A **day page** takes only a date to the day.
- For an object and a work the two dates are one statement, "made between". The record stands on a year page only when both are the
  same year, and on century pages only when the span is 100 years or less (`SPAN_MAX`).
- For every other class the two dates are two moments. A person stands in the century of birth and in the century of death. An event,
  a state, a monument or a group stands in every century between its two dates.
- A date in the future is a fault of the source. The record gets no page for it, and the build prints its name.
- A group of a page shows 24 records on a century page, 48 on a year page and 300 on a day page. The whole list has an address of its
  own.

## 4. Two calendars

- A Julian date keeps its own day, with the words "Julian calendar" beside it. It is not converted.
- A year page shows the Hijri years that fall in the year, marked "computed".
- A year of a source that is a Hijri year is found by its month, or by the life of the person (`tests/hijri-text.test.ts`).

## 5. The days

- There are 366 day pages in a ring, 29 February among them.
- A day without a record keeps its page, which names the nearest days that have one. No sitemap names it. It is the one exception of
  that check, and no page gets `noindex` (decision D77, item 11).
- The home page shows at most four records of the day (`dayBest`).

**1 January.** In the stored Wikidata this day most often stands for a year without a day. A birth, a death before 1950 or a work on 1 January
is written as its year, with the note "the source gives 1 January" (`tools/ingest/lib/new-years-day.ts`). An event keeps the day. A record of
islam.museum is not changed.

## 6. The rulers

- A person ruled by an office of `schema/rulers.json`, by the relation "ruler of", or by a word of rule beside a ruling house. An
  office that names no country counts only with a state of the country.
- A rule stands under each chapter in which it has a year. A chapter holds its first year and not its last; where chapters overlap, the
  shorter one takes the year.
- Years that no rule covers are shown as a gap. A chapter without a record of a ruler says so.
- The words keep what the source says: "about", an open side, a date that is no year. An open rule goes on to this year only for a
  person who can be alive.
- The page and the steps "Earlier" and "Later" on the page of a ruler keep one order.

The numbers of 26 December 2026, from `node tools/dev/rulers.ts`: 37 rows for 35 people; 36 with years, 1 without; 6 gap rows. Run the
tool for the numbers of your day.

## 7. The chapter of a record

A year falls in one chapter of `schema/periods.json`; in a year in which one chapter follows another, the day decides. A person who held
an office stands in the chapter of the office; for a person without an office it is the chapter of ten years before the death (decision
D72, item 8).

## 8. Surprise me

The list has the records with a picture and something to read. Each chapter gives eight at most, and so does each land for its places,
so that no age and no land fills the list (`surpriseList`). The order is fixed. Every story with a picture is in it.

## 9. Tests

`tests/calendar.test.ts`, `chapter-of-a-day.test.ts`, `chronology.test.ts`, `hijri-text.test.ts`, `turns-and-sitemaps.test.ts`. The
check `sitemaps` holds the rule of the empty day, and the check `deterministic` holds that a build takes its year from the commit and not
from the clock.
