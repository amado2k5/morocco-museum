# Work order 18 · The cards of the register of contested matters

State: written on 26 December 2026; the builder's decisions of that day are in the rules, and `OPEN-4.md` holds only what waits for the founder. A
question that this order does not answer is one line in `docs/work-orders/QUESTIONS.md` (the first line makes the file; section
10).

## 1. Goal

Every matter of the register in `docs/editorial/frames.md`, section 5, has its perspectives card, or its page says in words that the
library holds no statement of a party, and the wanted documents are named and asked for. Nobody's position is guessed.

## 2. Before you start

- Merged: work order 16. On `main` since 26 December: the card and its check (pull request 13), and the card of the Idrisids (21).
- On `main` since 26 December 2026: the line `care:`, for a page with a care notice; the order of a holder "As reported by …" (rule 10).
- Read, whole: `frames.md`, frame 2 and the sections 4 to 7; `17-perspectives.md` in `docs/engineering/`; `site/lib/views.ts`;
  `writing.md`; work order 16, rules 1 to 13, which bind here.
- Read as models: `content/en/story/western-sahara-perspectives.md` with its `.views.json` (order `parties`);
  `content/en/state/idrisid-dynasty.views.json` (order `faith`); the note at the end of `content/en/event/rif-war.md` (a card that
  waits).
- Lessons: `a-fresh-review-finds-what-green-checks-pass.md`, `the-newest-document-on-the-shelf-is-not-the-newest-document.md`.

## 3. Inputs

The register has 18 rows. Two cards exist: Western Sahara and the Idrisids. The other 16 are the work, in this order. The column "Leads"
names sources of the library found by a search of their labels on 26 December 2026. A lead is not a finding: no page was opened.
"No text" means a record without pages in the index, which cannot be cited yet.

| No. | Matter, and where the card stands | Order | Holders, and what the sources of each are | Leads |
|---|---|---|---|---|
| 1 | Ceuta, Melilla and the smaller Spanish places; `story/ceuta-and-melilla-perspectives` | parties | Morocco and Spain: living states, own documents only. Record: the United Nations | none for the positions; older histories of Ceuta by Mascarenhas and Márquez de Prado are no position of today |
| 2 | The border in the east and the war of 1963; `event/sand-war` | parties | Algeria and Morocco: living states, own documents only. Record: the Organisation of African Unity | the treaty of Lalla Marnia of 1845 (order 08) for the account; none for the positions |
| 3 | The scripture and the creed of the Barghawata; `state/barghawata` | faith | the Sunni writers; academic study | al-Bakri, Ibn Khaldun, Ibn Abi Zar |
| 4 | Ibn Tumart as the Mahdi; `person/ibn-tumart` | faith | the Sunni scholars; the Almohad writers; academic study | Ibn Tumart's own book in the edition of Luciani with Goldziher's introduction; al-Baydhaq; al-Marrakushi; Le Tourneau (no text) |
| 5 | The Qarawiyyin; `monument/al-qarawiyyin-mosque` | parties | the tradition of Fez; academic study; the bodies that make the claim today: living, own documents only | Ibn Abi Zar; al-Jaznai (no text) |
| 6 | The expedition of 1591; `event/moroccan-expedition-to-songhay` | parties | the Moroccan chroniclers; the chroniclers of Timbuktu; academic study | al-Ifrani, al-Nasiri; no chronicle of Timbuktu was found |
| 7 | The army of enslaved men of Moulay Ismail; `group/abid-al-bukhari` | parties | the sultan's jurists; the scholars who refused; academic study | al-Nasiri; Busnot and Mouette as foreign witnesses |
| 8 | "The land of the government and the land of dissidence"; `topic/makhzen` | parties | the colonial scholars; its critics; Moroccan historians | Montagne; *Archives marocaines*; Laroui; Burke (no text) |
| 9 | The treaty of Fes; `event/treaty-of-fes` | parties | the French government of the time; the Moroccan nationalists; academic study | the treaty of 1912 and the manifesto of 1944 (order 08); the Residency's book on 1912 to 1922; al-Fasi (no text) |
| 10 | The dahir of 16 May 1930; `event/dahir-of-16-may-1930` | parties | the Residency; the nationalists of 1930; the Amazigh movement of later years: living, own documents only; academic study | al-Fasi (no text); no file of the dahir stands in `modern/law/treaties/` or among the 14 documents of the shelf |
| 11 | Poison gas in the Rif War; `event/rif-war` | parties | the Spanish state and the associations of the Rif: living, own documents only; academic study | the note in the file names what is wanted; Hart and Woolman (no text) |
| 12 | The sultan and the anti-Jewish laws of 1940 to 1942; `person/mohammed-v-of-morocco` | parties | the memory of Moroccan Jews: a living community, own texts only; the documents of the time; academic study | none found |
| 13 | Why the Jews of Morocco left; `story/the-leaving-of-the-moroccan-jews` | parties | the Zionist account; the Moroccan nationalist account; academic study | none found |
| 14 | The Rif in 1958 and 1959; `event/rif-uprising-1958` | parties | the state of the time; the memory of the Rif: living, own texts only; the Equity and Reconciliation Commission: its own report; academic study | none found |
| 15 | The years of lead; `story/the-years-of-lead` | parties | the Equity and Reconciliation Commission: its own report; the associations of victims: living, own texts only; academic study | none found |
| 16 | The script for Tamazight; `topic/tifinagh` | parties | the advocates of the three scripts, as the Royal Institute recorded them in 2003 | the Institute's text was not found; the account has a note |

By that search, eleven of the 16 rows lack a source for one view or more. They are the cards that may wait:

- 1, Ceuta, Melilla and the smaller Spanish places;
- 2, the border in the east and the war of 1963;
- 5, the Qarawiyyin;
- 6, the expedition of 1591;
- 10, the dahir of 16 May 1930;
- 11, poison gas in the Rif War;
- 12, the sultan and the anti-Jewish laws of 1940 to 1942;
- 13, why the Jews of Morocco left;
- 14, the Rif in 1958 and 1959;
- 15, the years of lead;
- 16, the script for Tamazight.

**Whether the museum launches with waiting cards is the founder's decision,** taken with the list of the waiting cards by name.
Until that word each launch note of a waiting card is a point of the launch check.

## 4. Output

- `content/en/<class>/<slug>.views.json` with `<slug>.views.cites.json`, for each card that can be written.
- For the three stories: `content/en/story/<slug>.md` of the kind `perspectives`, with an opening and no `##` parts.
- The account of the page, where the record has none yet: `content/en/<class>/<slug>.md` (rule 5).
- For each card that waits: the sentence in the account, the launch note, and one request to the ground work (rule 7).

The model of a view without an author of its own tradition, from `idrisid-dynasty.views.json`, shortened at the dots:

```json
{"label": "The Zaydi and Shia reading", "holder": "As reported by Abdallah Laroui", "kind": "tradition", "stated": "1977", "says": "No Zaydi or Shia author speaks for this reading in the museum's library; it is told here through a historian. Laroui holds that … {cite:abdallah-laroui-the-history-of-the-maghrib p.117 \"rlnsth|propagiinda\"}"}
```

The record of islam.museum on Ibn Zuhr waits for a card of this order (`schema/im-out.json`, `person/ibn-zuhr`). When the card stands, take that row out; until then the record of Wikidata stands.

## 5. Rules

1. **One card, one pull request,** in the order of section 3. A story of the register holds its cards in one pull request. A card that
   waits is a pull request too: the account's sentence, the note and the request.
2. **Read the row of the register back first.** Its document numbers and dates were written from memory. Each is compared with a page.
   What is wrong goes into the pull request, for the builder. You do not edit `frames.md`.
3. **The list of the views.** Before a word is written, the packet lists for each view: the holder; whether the holder is living (a
   state, a movement, an association or a community of today) or of the past; the holder's own document that is wanted; whether it is
   on a shelf with a page that can be cited; its class of licence.
4. **When a card is written.** Only when every view has its source.
   - *A living holder:* the holder's own document. A summary of the position by another party, a newspaper, an encyclopedia or a study
     is never enough. The reports of the United Nations count where they quote the party's own words, as the cards on Western
     Sahara do and say.
   - *A tradition or a school of the past:* its own writer. Where the library has none, a named study may tell the view: `holder` says
     "As reported by …", and the first sentence says that no author of that tradition speaks in the library.
   - *Academic study:* a named scholar and the year. Two scholars who disagree are both in the view.
   A card never stands with fewer views than the register names. A view that has no source makes the card wait.
5. **The page around the card.** The account tells what all parties agree on, with sources, and no more. Where the record has no account
   yet, you write it here by order 16, rules 1 to 13, with the floor of its class, and order 17 leaves it out. The accounts of
   `event/rif-war`, `topic/tifinagh` and `state/idrisid-dynasty` exist.
6. **The record itself.** A record that is missing comes from the tools of the orders 03 to 06, never by hand. When it is not there, the
   matter waits with a line in `QUESTIONS.md`, and you go on with the next row.
7. **A card that waits.** Three things, and no more:
   - the account says in one sentence that the library holds no statement of that party (it names the party);
   - a note `<!-- verify-at-launch: … -->` in the file names each wanted document, by its holder and its subject, and by a number or a
     day only when a page that you read gives it;
   - one message to the ground work names them all: `python3 -I /Volumes/LaCie/country-museums/messages/mail.py send morocco
     ground-work "<subject>" < <file>`. One request for one card, once. The answer comes by the mailbox; look with `inbox morocco`
     before each card.
   Files that a host closes to robots are saved by the founder by hand; you never fetch them.
8. **The words of a card.** `matter` is a question in neutral words, without a term of a view. `says` is one paragraph of reported speech:
   "X holds that …", "X points to …". It has at least one citation and at most one quoted phrase of fewer than 15 words. A phrase may
   be quoted from the holder's own official document (`official-cite`) or from a class that `writing.md` names. A `read-only` source
   is never quoted. `terms` are the holder's own words, from the cited page, and stand nowhere else on the page.
9. **Equal room.** The longest `says` has at most 1.5 times the words of the shortest. The check `perspectives` counts. The shorter view
   is made fuller from its pages, or the longer one shorter. No view is filled with a sentence of the museum.
10. **The order of the views.** `parties`: by the alphabet of the holders, "The" not counted. A holder "As reported by …" is sorted
    by the name after those words, and the check does so. `faith`: Sunni sources, academic study, other traditions. No program
    judges that order: the reader does.
11. **`record`** holds only what an international body or a court voted or ruled, by whom and when, from its own document.
12. **The museum adds nothing** after the card and gives no verdict before it. No sentence says that a view is old, weak, common or
    refuted. "The card says that no text of the Barghawata themselves is known" (the register) stands in the account, with the source
    that says so.
13. **Painful matters** (the numbers 6, 7, 11, 13, 14 and 15): the care notice, by frame 4. Slavery, torture and killing are told as what
    was done, and never as a position. That it happened stands in the account; only what parties dispute stands in the card.
14. **Living people.** No card names a private person. The associations are named by the name that they use in their own document.
15. **Western Sahara.** The cards exist, and you write no new one. When order 09 has put the later resolutions on the shelf, one pull
    request brings the record of these cards up to date and cites them. A resolution that is not on the shelf is not told from a
    second source, and the launch note stays for it. The line `revised:` is added.
16. **No card outside the register.** A new matter that parties dispute is a line in the pull request, with the reason, for the founder.
    The text of the page leaves the matter out until the answer.
17. **The fresh reader** (order 16, rule 6) reads every cited page of a card and its account and answers the three questions of that
    rule, and a fourth: **would a holder recognise its own position in the words of its view?** The reader also names what a party
    would call essential and does not find. The repaired card goes back to the same reader.
18. **A chronicler who reports others** (al-Nasiri in the numbers 6 and 7): the packet says for each sentence whom the chronicler
    reports, and that decides the view in which the sentence stands.
19. **The leaving of the Jews, the years of lead, the mellah and the Sahara** go to the builder when the reader still finds the text
    one-sided, also when every check passes (`frames.md`, section 7).

## 6. Steps

Every command starts with `cd /private/tmp/claude-501/s/353991817364/scratchpad/int-wo-18 &&`. Two environments are used, each set in
the same command as the tool:

- **INGEST**: `MUSEUM_RAW=/Volumes/LaCie/morocco-museum-raw MUSEUM_WORK=/Volumes/morocco-build/work`
- **BUILD**: `MUSEUM_RAW=/nonexistent MUSEUM_WORK=/nonexistent`

1. Read `/Volumes/LaCie/country-museums/HARVEST-STATUS.md`. Run `zsh /Volumes/LaCie/country-museums/harvest-status.sh morocco`.
   Stop nothing that it shows. Read the mailbox: `python3 -I /Volumes/LaCie/country-museums/messages/mail.py inbox morocco`.
2. Make the branch and the worktree, from the working clone: `git fetch origin && git worktree add -b wo-18-<slug> ../int-wo-18
   origin/main && cp -Rc node_modules ../int-wo-18/node_modules`. Each card is a new branch from `origin/main` in the same worktree.
3. Read `sysctl vm.swapusage`, `memory_pressure` and `sysctl kern.num_files kern.maxfiles` before each heavy step. Wait when free
   swap is under 1 GB.
4. For all 16 rows at once: the list of rule 3, as one table. It goes into the first pull request. The requests of rule 7 go out in the
   same hour, one for each card that needs one, so that the answers can come while you write.
5. For each card: the packet (order 16, rules 2 and 3), with a part of its own for each view.
6. The account or the opening first, then the card. You write both yourself.
7. INGEST `python3 -I tools/cite/verify.py --verbose <file>` for the `.md` and for the `.views.json`. Every marker is `verified`.
8. INGEST `python3 -I tools/cite/hard-facts.py --deep <file>`, once for the `.md` and once for the `.views.json`. Read its list against the cited
   pages of each view.
9. BUILD `node tools/check/run.ts perspectives voice care cites safety`. Repair the text, never the list of words.
10. The reader (rule 17). Repair, and send it back.
11. Look at the card in the local server at 390 and at 1440 pixels, with scripts off, and in the show for a story.
12. When an answer of the ground work comes, order 00 brings the document to its shelf. Then the waiting card is written in its turn, and
    its note goes.
13. Land it:

- Compare with the published version: `git fetch origin main`, then `node tools/ingest/former.ts --dry-run` (the addresses that
  are lost and their heirs), then `git diff -U0 origin/main -- data | grep '^[-+]{'` (every line that is new, changed or gone).
  Read the full list of changed records, not a sample. Run `former.ts` without `--dry-run` only when each heir is right.
- With BUILD, in this order: `npm run typecheck`, `npm run build`, `npm run check`, `npm test`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 npm
  run check:browser`. Then `npm run check:launch`; copy its points into the pull request.
- Commit in small steps, push, open the pull request, read CI.

## 7. Checks

- `perspectives`, `voice`, `care`, `cites`, `safety`, `territory`, `lives`, `links`, `quran`, `honorifics`; `coverage` when it exists.
- No new test: this order changes no code.
- Numbers to reach: 16 rows, each a merged card or a waiting page with its sentence, its note and its request; 0 records with the flag
  `contested` without a card or a link to a story that has one; 0 markers that are not verified.

## 8. Read what you made

- Read each card three times, each time as one of its holders: is this my strongest case, in words I would sign?
- Cover the labels and read the views: does the tone tell which one the writer likes?
- Read every page that links to the matter, and look for a sentence that tells the position in the museum's own voice.
- Look for: "claims" for one party and "states" for another; a number in one view that the other has too; a view that answers the
  other, while the other does not answer it; a legal word without the scholar who used it.

## 9. Done when

Each pull request shows: the row of the register beside what the pages say; the table of the views with their documents; the words of each
view and the quotient of the longest and the shortest; the last line of `verify.py`; the four answers of the reader and what was
changed; or, for a waiting card, the sentence, the note and the number of the message. Checks and tests as printed. Both CI jobs pass.
The last one lists all 18 rows with their state.

## 10. Stop and ask

- A holder's own document says something else than the register expects.
- A position can be told only with a source of an organisation of the content-safety list. Then the card waits, and the source is not
  named.
- Two bodies claim to speak for one holder.
- The reader's fourth answer is no after the second reading.
- A party's document on the shelf is older than another one that the ground work found and could not fetch.
