# What is open in the work orders 16 to 19

Written on 26 December 2026 by the drafter, for the builder of phase A. Each point can be answered in one line ("16-1: a"). The numbers
were read from the files on that day. A point whose answer is "as it leans" needs no more words. The orders say what the worker does
until the answer. What phase A would build stands in `_phase-a-builds-3.md`, rows 10 to 19.

## 16 · Accounts, round 1

- **16-1 · The row for a text below its floor.** The brief says "the form of order 23's row", and that form has `chapter`, for a
  chapter with too few records.
  - a. The same form with `text` (the id) in place of `chapter`, and no fixed line on the page. b. A list of its own in `gaps.json`.
  - Leans to a (row 10).
- **16-2 · The line `care:` in an account.** `writing.md` asks for it and two examples have it, but the build refuses it in an account
  ("the front part has an unknown line"; read in `site/lib/prose.ts`, not run). The flag on the record comes from one list that
  only the Wikidata tool reads, so a chapter, a land, a door or a record of islam.museum cannot get the notice.
  - a. The front line gives the notice, and the check `care` accepts it for a record without the flag. b. A list of flags by record id
    in `schema/`, read by every tool; the front line goes.
  - Leans to a (row 11): the writer knows what the text tells. Until then no text with a notice on these classes is written.
- **16-3 · Where the packets live.** They quote books that the museum may only read, so they cannot stand in the public repository. The
  scratch folder is cleared by a restart.
  - a. `$MUSEUM_WORK/packets/<class>/<slug>.md`. b. The scratch folder, and lost afterwards.
  - Leans to a.
- **16-4 · A record of islam.museum with a copied text.** An account of this museum takes the place of the copy on the page
  (`site/templates/record.ts`, `account()`). On `main` 87 records have a copied text, the longest of 125 words, below every floor.
  - a. This museum writes its own for every record of the lists. b. The copy stands, and counts as the account. c. Both stand, one
    under the other.
  - Leans to a: T4 asks for an account, and the record itself stays untouched.
- **16-5 · The second reader in round 1.** `writing.md` wants one text in five read, where nothing is sensitive.
  - a. Every text of order 16 is read. b. One in five, as in order 17.
  - Leans to a: these are 43 texts and the states that all other pages link to, and the small pull requests were made for a reader.
- **16-6 · Rulers of importance 3.** T4 says "every ruler of a Moroccan state has an account"; the brief says importance 1 and 2.
  - a. The others come in order 17, with the people, as batches of their own. b. T4 is changed to importance 1 and 2.
  - Leans to a. No order holds them until the answer.

## 17 · Accounts, round 2

- **17-1 · Towns.** No order has the accounts of the places that are no unit. Nine have importance 1 (Fez, Marrakech and seven more) and
  60 have importance 2; T4 wants all of the first and 80% of the second. `writing.md` has no floor for a town.
  - a. Order 17 writes them, importance 1 directly after the units, with the floor of a province (250 words, 5 citations). b. The nine
    get the floor of a land (500 and 10). c. They belong to order 16.
  - Leans to a; b is better for the visitor of Fez.
- **17-2 · The count of the census in the text.** It may not be typed, and an account has no token.
  - a. A token of the build (row 19). b. The text gives no number, and "At a glance" shows it.
  - Leans to a. Until then the units wait and the other classes go first.
- **17-3 · Routes and objects of importance 1 and 2.** The brief does not name them; T4 covers them, and order 14 leaves the slave trade
  on a road to order 17.
  - a. They come last in order 17. b. Order 23 fills them.
  - Leans to a.
- **17-4 · Three chapters that wait.** The two of deep time and "Morocco today" wait for documents. May order 17 start without them?
  - a. Yes, when each has its line in `QUESTIONS.md`. b. No.
  - Leans to a.

## 18 · The cards

- **18-1 · The ids of the register.** `person/mohammed-v` is `person/mohammed-v-of-morocco` on `main`; the mosque is
  `monument/al-qarawiyyin-mosque` on `phase-a-classes`. a. `frames.md` takes the ids of the records. b. The records are renamed.
  - Leans to a (row 16).
- **18-2 · Most cards may wait.** By a search of labels, 11 of the 16 rows lack a source for one view or more (all but 3, 4, 7, 8 and 9
  of the table in order 18). Does the museum launch with waiting cards?
  - a. The founder decides, with the list of the waiting cards by name. Until that word each note stays a point of the launch check, and
    the launch waits (order 25, rule 5). b. The launch waits for all, without a question. c. A note on a waiting card is no point.
  - Leans to a; c would weaken the check.
- **18-3 · A card with fewer views.** Where one of three holders has no source, may the card stand with two?
  - a. No, it waits. b. Yes, with a sentence in the account on the missing voice.
  - Leans to a: two of three positions look like the whole.
- **18-4 · The two parties' order and "As reported by".** In a card of the order `parties` such a holder stands under A, first of all.
  - a. As it is. b. The check sorts by the name after "As reported by".
  - Leans to b, because the place says something to a reader; until then a.
- **18-5 · Al-Nasiri as a Sunni writer or a chronicler of the state.** He is a lead in the numbers 6 and 7 of order 18.
  - a. The packet says for each sentence whom he reports, and that decides the view. b. The builder names the view.
  - Leans to a.

## 19 · Stories, walks, the pages for a class

- **19-1 · The length of a part.** `writing.md` and the brief say 80 to 160 words; `PART_WORDS` in `site/lib/story.ts` is 120, "one screen,
  also on a television".
  - a. The constant becomes 160, after a look at 1280 × 720. b. The documents say 80 to 120.
  - Leans to b: the reason of the code is measured on a screen, and a floor of 800 words is reached with eight parts.
- **19-2 · The twenty stories.** No document lists them. The concept names subjects: trade, water, crafts, music, food, law, science.
  - a. One exhibit for each of the 14 lands, five long views (water, trade, crafts, law, science), and the story on Western Sahara: 20. b.
    The builder names other subjects.
  - Leans to a, because a worker chooses no content and the whole country is told. Cost: no story on a person or on one object.
- **19-3 · Which listing pages get an introduction, and where the text stands.**
  - a. The 7 halls and the list of each class with records; the texts in `content/en/list/<name>.md` (row 15). b. Only the classes. c.
    Also the lists by kind, by land and by chapter.
  - Leans to a.
- **19-4 · "Walk the land".** The concept promises about 25 stops from the Strait to the Sahara. The rule allows a walk only along a
  road, a wall or a river that a record holds, and no record holds such a line.
  - a. The walk joins route records of order 14 that share a stop, and is left out when they do not reach. b. An exception for this
    one walk: one stop in each land, from north to south, called a journey through the lands and not a road. c. It is dropped.
  - Leans to b: the page says itself that it is no road. Until the answer it is not written.
- **19-5 · The stop of a walk.** The concept has three sentences and one question; the brief's 80 to 160 words are for the part of a
  story. a. A walk follows the concept, without the floor of 800 words. b. The floor binds walks too.
  - Leans to a (order 19, rule 11).
