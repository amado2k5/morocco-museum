# How an account is written

Written on 26 December 2026, in phase A. This is the method of every text that the museum writes about history:
the account of a record, a chapter, a land, a door, a story. The editorial frames
([frames.md](frames.md)) say how a difficult matter is told; this document says how any text is made, cited and
checked. A writer follows it and decides nothing about the method. The model example is
`content/en/state/marinid-sultanate.md`.

## 1. The order of the work

A text is written from the pages of sources, never from what the writer remembers. The steps, in this order:

1. **Read the record** that the text is about, and the records that it links to: the dates, the names and the
   links that the page will show beside the text. The text never contradicts them without saying so
   (frame 1, "The sources differ").
2. **Find the pages.** `python3 -I tools/cite/find.py "<words>" --book <slug>` searches the full text of the
   library; without `--book` it searches every book. Search in the language of the book (French words in a
   French book), with the spellings of `tools/cite/variants.json` in mind. Take the sources in the order of
   frames.md, section 2, for the kind of matter.
3. **Read each page before you cite it**: `python3 -I tools/cite/page.py <slug> v.<n> p.<n> --around 1`. Read
   the whole page and the pages beside it. Write down what the passage says that is hard (a killing, a sale of
   people, a sack, a forced conversion): the text must not be silent about it (step 8).
4. **Write the sentence from the page**, as a fact with its source or as a report (frames.md, section 1). One
   sentence, or a run of sentences that stand on the same page, then the marker.
5. **Put the marker** at the end: `{cite:<slug> v.<n> p.<n> "word|word|word"}`. The page number is the number of
   the index (the scan leaf, counted from 1), as `find.py` and `page.py` print it; it is never the number printed
   on the paper. The hint is two or three words or numbers copied from the passage itself, in the spelling of
   the page (decision D65). A fact that comes from a record of Wikidata and stands on no page is cited
   `{cite:wikidata <Q-id>}`, with the id copied from the record's `ext.wikidata`; an object, `{cite:<holder
   source> <object number>}`.
6. **Dates.** The text of a scan misreads digits. A date stands in a sentence only when a second witness on the
   same page agrees with it: the other calendar, the weekday, or the order of the events (lesson
   `a-date-in-ocr-text-needs-a-second-witness`). A date that the source gives in the Hijri calendar is written
   as the source's own edition converts it; where the edition gives no conversion, write the Hijri year and
   let the page compute the other calendar ("in 668 of the Hijra"). Never convert a day by hand.
7. **Check the citations**:
   `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work python3 -I tools/cite/verify.py --verbose content/en/<class>/<slug>.md`.
   Every marker must be `verified` (or `unverifiable-by-index` for Wikidata and objects). A marker that fails is
   repaired by reading the page again: move the marker to the right page, or change the sentence to what the
   page says, or take the sentence out. A hint is never widened until it passes, and a sentence is never kept
   without its page.
8. **Read for what is left out**: `python3 -I tools/cite/hard-facts.py --deep content/en/<class>/<slug>.md`, and
   read its list against your notes of step 3. Where the cited passage tells of killing, slavery, plunder or
   persecution and the text is silent, add the sentence, plainly, with its citation.
9. **Run the voice checks**: `npm run check` (the checks `voice`, `care`, `perspectives`, `cites`, `safety`,
   `ledes`, `scripts`). No word of the lists of `schema/voice.json` in the museum's own voice.
10. **The second reader.** A fresh helper, who has not seen the writer's notes, gets the text and the commands
    of steps 3 and 8, reads every cited page of a text about a sensitive subject (all of them) or of one text
    in five of the others, and reports: a sentence that says more than its page; a hard fact that the page tells
    and the text does not; a position in the museum's own voice. The writer repairs, and the pull request says
    what the reader found.

## 2. The voice

- A warm, plain docent: short sentences, the active voice, the past tense for the past, one idea a sentence.
  A reader of twelve can follow; a scholar finds nothing false.
- **No verdict and no praise** (frames.md, section 1). No "golden age", "decline", "great", "famous",
  "important" without a source that says who called it so.
- **Names**: the label of the record at the first mention, as a link (`[Abu Inan Faris](/person/abu-inan-faris/)`);
  after that the short form. A name in Arabic, Tifinagh or Hebrew script is not typed into prose: it comes from
  the record's `names`, and the page shows it. No honorific is typed after any name; the generator adds the
  sign where the rules of the museum ask for one.
- **The text of the Qur'an is never typed, quoted or paraphrased as a quotation.** A text that needs a verse
  names the sura and the verse; the page shows the frozen text.
- **Quotations.** At most one quotation in a text, under 15 words, in quotation marks, from a source that the
  museum may copy (`licence` of the source record: `pd`, `cc0`, `cc-by`, `cc-by-sa`, `gov`, `official`), with
  its citation. A source of the class `stated-pd` or `cite-only` is told in the writer's own words only.
  The one exception is a view of a perspectives card: it may quote one phrase under 15 words from the
  holder's own official document (frame 2), which is a source of the class `official-cite`.
- **Time words.** No "today", "now", "recently", "still", "modern-day" (frame 7). Write "As of <day>, …" with a
  source of that day, or give the year.
- **Places in Western Sahara, Ceuta and Melilla**: the standing note of the page says what must be said. The
  text names the place by its label and does not say whose it is (frame 3).
- **Living people** (frame 7): only what an official text or a published academic source states; no private
  life; no person who is not a public figure.
- **The hard block** (frame 6): a text does not name, cite or describe any organisation of the block list or
  its media. If the subject cannot be told without one, stop and ask.

## 3. The shape of each kind of text

A text has no first-level heading; the title of the page is the heading. A long text uses `##` for its parts.
The numbers are floors for the check `coverage`; a text is as long as its sources carry, and no longer.

| Kind | Words | Citations | Parts |
|---|---|---|---|
| Chapter (`period`) | 1,000 or more | 25 or more, from 4 sources or more | An opening of three sentences (what changed, where power sat, what the visitor can see of it); then `##` parts in the order of time; the last part "What remains" names monuments, objects and places of the museum by link |
| Land | 500 or more | 10 or more | The ground and the water; who lived there by chapter (one paragraph for each chapter that has records of this land); what to see |
| Region, province or prefecture | 250 or more | 5 or more | The seat and the ground; three to five turns of its history, each with a place of the unit; the count of the census |
| Door | 600 or more | 12 or more | What the thing is and how to know one; how it came to be, by chapter; three examples of the museum by link; the words for it (only from a source) |
| State or dynasty | 600 or more | 15 or more | Where it rose; its seats; its reach at the widest; how it ended; what it built |
| Town of importance 1 | 500 or more | 10 or more, from 3 sources or more | What, when and where in the first sentence; what the sources tell; why a visitor meets it here |
| Town of importance 2 | 250 or more | 5 or more | The same parts as a town of importance 1 |
| Ruler | 200 or more | 4 or more | How the rule began; what the sources tell of it, good and bad; how it ended |
| Person (not a ruler), monument, event, work, group, topic, object | 150 or more | 3 or more | What, when and where in the first sentence; what the sources tell; why a visitor meets it here (the tie to Morocco in words) |
| Story | 800 or more | 15 or more | `##` parts of 80 to 120 words, each with one picture or map (frame 5 for what is never shown) |

**The first sentence** of a text does not repeat the line "In one line" of the page and does not begin with the
name of the record followed by "was" or "is". It begins where a docent would: with a place, a year or a thing.

**Links.** Every record of the museum that the text names is linked at its first mention. A text links to
nothing outside the museum; an outside address belongs to a source record.

## 4. The front part and the files

```
---
by: <the name of the model that wrote the text>
written: <the day, as 2026-12-26>
---
```

- The file is `content/en/<class>/<slug>.md`; the checker writes `<slug>.cites.json` beside it; both are
  committed. A text about a subject with a care notice adds `care: <kinds>` to the front part (frame 4).
- A later change by another model adds a line `revised: <model>, <day>`.
- One text for one record. A text is never copied to a second record, and a paragraph is never used twice.

## 5. What a writer does not do

- Does not write from memory, from an encyclopedia, or from a web page that is not a source record.
- Does not cite a page that they have not read in this session.
- Does not fetch a page of the web without `python3 -I scripts/common.py --may-fetch <address>` saying yes.
- Does not round, average or pick between two sources that differ (frame 1).
- Does not write a card of perspectives unless the work order names the matter (frame 2, the register).
- Does not change a record to fit the text. A record that the page of a source proves wrong is reported in
  the pull request, with the page, and repaired by a line in `schema/record-fixes.json` with the reason.

## 6. What comes back to the builder

Stop, and ask, when: the sources of the first rank for the subject are not in the library; two sources of the
first rank contradict each other on a matter where the standing of a state, a faith or a people depends on the
answer, and the register of frames.md has no card for it; the subject touches the hard block; a text cannot
reach its floor from the pages in the library (say how many words the pages carry, and stop there: a short true
text is right, and a floor is never reached by filling).
