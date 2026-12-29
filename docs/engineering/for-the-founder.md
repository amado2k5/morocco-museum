# For the founder: everything that waits for you, in one list

Kept by the builder; asked once, with the runbook, at the checkpoint of phase A and again before the launch. Nothing
here blocks phase B from starting, except where a line says so. Each line says what is asked, why, and what happens
until it is answered.

## A. Source decisions

The founder authorised public source research in the Morocco session. The museum records the source, date, conditions of use and checksum of each document. Access to the remaining restricted collections depends on the holdings and permissions of each institution.

1. The shelf now holds Security Council resolutions 2654, 2703, 2756 and 2797 and the reports S/2025/612 and S/2026/781. Check the latest resolution against the Council’s list before publication. The standing note uses 2797, and the 10260th meeting on 30 October 2026 identifies the two draft texts. Both the meeting record and the video trigger the standing check. The [Council’s October report, page 2](https://main.un.org/securitycouncil/sites/default/files/2026/un-security-council-in-review-monthly-newsletter-october-2026.pdf#page=2) records the Russian Federation’s veto of S/2026/868 and insufficient votes for S/2026/870. Neither draft was adopted. Confirm this outcome and the latest resolution before publication.
2. The legal opinion S/2002/161 and the letters S/2007/206 and S/2007/210 are on the shelf. The remaining requests include the original texts of the General Assembly resolutions 2072 (XX), 2229 (XXI), 3458 A and B (XXX) and 34/37, Security Council resolution 690 (1991), and the full advisory opinion of 16 October 1975. Use the original documents for any further claims.
16. The requests on Ceuta and Melilla include a Moroccan gazette issue and a letter of 2022. The account needs the parties’ own documents for the card.

24. Accounts and keys at collections that refused the ground work. Paris Musées, NYPL, Te Papa, Albert-Kahn, ETH e-pics, the
    National Library of Israel and DVIDS need an account or an API key. The Library of Congress, Yale, Museums Victoria, Finna
    and Open Siddur sit behind bot checks, which are not bypassed. Do you open accounts, or ask the institutions? None is
    needed to start; until you decide, nothing is fetched from them.
## B. Pictures

4. **A reader of Arabic for the pictures.** The museum never transcribes writing from a picture itself. Writing on a
   building or a coin is shown and described only as "Arabic writing"; an object whose holder says what its writing is, is
   shown with the holder's reading. What stays hidden is a leaf or an object where the writing is the whole subject and
   the holder does not say what it is: four objects of the Metropolitan Museum so far (their numbers are in
   `docs/engineering/picture-review.md`), and more will come in phase B. Name a person who reads them, or say that they
   stay hidden. Two Qur'an manuscripts of the Met are shown as objects, as the holder shows them, and no word of their
   text is typed: say if you want such pages held back.
5. Pictures that their source marks only "No restrictions": used or not.
6. Before the first upload: the list "Files to delete" of the picture review (work order 12).

<!-- new list: keeps the number -->

27. For the next media run: one picture of the Metropolitan Museum (object 141591, a collar with worn coins) was hidden and is now shown. It
    stands in a new pack on the build disk (`pack-0004.tar`, its card in `share-0004.tar`; on `main` since pull request 26). Nothing was
    uploaded. The next start of the media workflow brings it.

## C. Rules and names

7. The content-safety list: the name of the group that is missing from this museum's copy, and any movement whose
   legal status has changed since islam.museum's list was written.
8. Confirm which addresses receive corrections, takedowns, citation questions and press enquiries. Confirm that the parent museum’s [privacy statement](https://islam.museum/en/privacy/) and [disclaimer](https://islam.museum/en/disclaimer/) cover the Morocco museum. The privacy page also needs the zone’s count of visits and its cookie settings.
9. The account of Idris I now gives both dates and the sources for the dispute over his death. The parent record gives Meknes. Send the evidence to the parent builders for their decision.
10. Whether the repository's old copies of the ground work's folders (`scripts/`, `manifests/`, `catalogue/`,
    `sources-raw/`) stay in the repository. They are not edited and never imported from.
11. One book of the Internet Archive that is only lent (`berbersislamicst0000scha`): not read, not cited.

<!-- new list: keeps the number -->

17. `LICENSE.md` was extended on 26 December 2026 to the museum's own folders, following the data page: the code (`tools/`, `site/`,
    `workers/`, `tests/`) is under the MIT licence, the museum's own work on the records is CC0 1.0, and the texts are CC BY-SA 4.0. Do
    you want other terms? Until you say so, these hold.
18. Launch with waiting cards, or wait? Eight of the sixteen cards on main await at least one source. The Qarawiyyin card was merged in PR #122. The waiting matters are the border war of 1963, the dahir of 16 May 1930, poison gas in the Rif War, the anti-Jewish laws of 1940–42, the departure of Moroccan Jews, the Rif uprising of 1958–59, the years of lead and the choice of script for Tamazight. Until your word each launch note of a waiting card is a point of the launch check.
22. The texts of islam.museum, read by this museum's check of voice. `npm run voice:im` prints what the check would have said about the texts
    that this museum copies from there. The latest audit covers 330 records. You read the report and decide what islam.museum changes. This museum
    changes none of those texts, and nothing waits for the answer (work order 02).
25. The films of the making of this museum. Three questions (`docs/making-of/recording-plan.md`, section 5): On what day are they
    recorded? Where are they published: the film channels of islam.museum, the About page of this museum, or both? May OBS
    be installed now, so that a test recording can be made? Installing it and granting its permissions is yours. Until you answer,
    nothing is recorded; the launch does not wait for it.
28. Settled on 26 December 2026, by your own words in the chat:
    - The list of the safety check stays in the public repository.
    - The public history is rewritten to remove the museum's own rows, two script lists and one sentence of a survey. State: not yet run;
      the architect runs it before the checkpoint.
    - One title of a scholarly book in the library list is allowed as an exact exception: the look-alike title,
      `scripts/countries/morocco-books.json`, line 1774.

## D. Hosting (the runbook has the exact fields; nothing here is started by an agent)

12. The workflows need the nine secrets named in the runbook and the museum’s AuraDB instance. I recommend a GitHub environment with the founder as required reviewer for the write jobs.
13. The founder controls publication of the media release and the starts of the media, graph and site workflows. Use the UAT sequence and its checks before production.
14. Choose how to keep AuraDB awake and when to sync. AuraDB Free pauses after 72 hours without activity and deletes an instance after 30 days paused. Until the first load, use the connection check to track the instance. I recommend leaving sync manual through the first production verification.
15. The Morocco banner, menu link and footer link merged in [islam.museum PR 12014](https://github.com/amado2k5/islam-museum/pull/12014). Check the live links after the parent site’s production release. The shared navigation changes carry an estimate of about 164,000 R2 writes. The parent cleanup script includes the protected morocco/ prefix.

19. May the museum launch before the harvest is FINAL, with what is there on that day? Until you say so, the launch waits
    for FINAL, and no agent asks for a deploy (work order 25).
21. Settled: which host first? The test host (work order 25, rule 6). Production refuses an unfinished museum by its launch
    check. The unfinished museum is on its own host already, as a preview; since 28 December 2026 it is open to crawlers by your direction, before the launch check passes (decision D78).
23. The script `/.webmcp/bridge.js`, which the zone of islam.museum adds to pages at the edge. Those pages lose their ETag. Turn it off
    for this host, or say that it may stay. **This gates the launch** (work order 25, rule 5): the launch waits until you have
    done one of the two.
29. Compare the live preview with the latest merged build before deciding whether to refresh it. A preview deploy requires your approval.

## E. Remaining questions from the work orders

The [numbered questions](../work-orders/QUESTIONS.md) preserve the original sources and the proposed answers. Question 38 needs a decision on the crossings before new routes are added. Question 43 concerns corrections for the builders of islam.museum. The picture questions include how to treat the photographs, the fragments and the holder’s captions. The picture review needs a decision before the first upload.

30. The search page now has 54 guides, 64 familiar names, eight starting records for Connections, seven pairs and 15 typed queries. The list of starting people is empty. The separate trial has 40 people with accounts and Arabic names. Its wall test counted one portrait, Juba II. The wall needs 20 portraits. Question 52 records the choices.

31. Seventeen scans still need a reading of the title page. The library needs access to the pages of these editions. The shelf catalogue alone cannot supply the readings. I recommend obtaining the relevant leaves from the holding libraries. The missing readings remain in the launch check.

32. Of 3,460 people with no death date, 3,309 still lack an official text or academic study. Question 22 gives the choices. I recommend retaining the pages in the preview and keeping the launch check open until each has a source.

On 28 December the launch check on main counted 24 open points. Thirteen concern statements in the text, one the list of starting people, six the subject lists, one the unread title pages, two the Council meeting and one the sources for people with no death date.

## F. For your information (no answer needed)

- The Egypt museum's check after a deploy compares only `assets/`; this museum's compares every stylesheet and script.
- `morocco/` is on the protected list of `scripts/r2-cleanup.mjs` on islam.museum's main (read on 26 December 2026).
- The atlas uses eight rivers from the stored OpenStreetMap Overpass answer. The locator and still map use Natural Earth.
- The local browser checks required downloads of Firefox 162.0.1, WebKit 27.2 and FFmpeg through Playwright. The iPhone 17 Pro simulator ran Safari on iOS 26.0. The launch accessibility statement needs the results for the final build.
- The author correction of 2018 to Hublin and others 2017 is unread: no table or figure of that paper is quoted until it
  is read.
- The harvest manifest labels the height tiles of the Copernicus DEM `cc-by`; the licence PDF says otherwise. The museum
  uses its own class `copernicus-dem`; the ground work is told.
- The first preview deploy is live (26 December 2026, `20261226T170957Z-4416d80`).
- A look-alike of islam.museum's list lets one name of the present through: a phrase that the list clears for early
  history when the words "in the" follow it also begins the name of an armed group of today in the Sahara. This
  museum leaves that entity out by its id (by the rule for ties and the private list; no public file marks the id); the list itself is yours.
- The scholarly book of 2000 on the Marinids whose title meets the list (lesson
  `a-title-can-match-the-safety-list.md`) still stands by its title in the harvest manifest and the book list of the
  ground work, on no page. It is a look-alike.
