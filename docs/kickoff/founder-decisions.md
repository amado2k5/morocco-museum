# Founder decisions for morocco.islam.museum

Settled before the build starts, so the build does not wait on them. Each line gives the decision, the date and who
recorded it. If the build meets a question that is not here, it decides, records the decision and its reasons in its
engineering docs, and keeps it reversible.

## Decided by the founder on 25 December 2026 (in chat with Claude Code)

1. **Western Sahara: labelled perspectives.** Tell its history in full. Show Morocco's position, the Polisario
   Front's position and the United Nations' record as labelled, dated and sourced perspectives, with no verdict from
   the museum. Maps start from terrain and settlements; any boundary line carries its source and its date.
   Background: `docs/kickoff/concepts-chatgpt/concepts.md`, hard question 6 (the UN list of non-self-governing
   territories since 1963; Morocco's autonomy proposal of 2007; the Polisario's proposal of 2007; Security Council
   resolution 2797 of 2025), and the UN documents under `modern/`.
2. **Language: English only in version 1,** as for Egypt. The whole site is in English: pages, interface, labels,
   alt text and legal pages. Arabic and Tifinagh appear inside the English where they belong: the Arabic and Amazigh
   forms of a name, a place or a term, with a transliteration. Keep the code able to take more languages later, but
   build none now. This is an exception to islam.museum's seven-language rule and binds this museum only (the
   islam.museum pull request of the last step still carries its labels in all seven languages, because there that
   repository's rules apply).
3. **Graph database: a new Neo4j AuraDB Free instance in a new Aura account.** Done on 25 December 2026: Aura account
   morocco@islam.museum (the founder entered the verification code; Claude Code filled the rest at the founder's
   request), instance `morocco-islam-museum`, id `e2acaa1c`, Free tier. The founder set the four `NEO4J_*` secrets the same
   evening, and `neo4j-check.yml` passed (run 51857726074: connected, 0 nodes).
   The five Cloudflare and IndexNow secrets were set the same evening, and `cloudflare-check.yml` passed (run
   51858203809): the API token is active and sees Workers, Pages and the R2 buckets; the R2 keys (an account token
   limited to `islam-museum-search` and `islam-museum-uat`, Object Read & Write) list both buckets. All nine secrets
   are in place before Fable starts. The credentials file is on the founder's Mac
   (`~/Downloads/Neo4j-e2acaa1c-Created-2026-12-25.txt`), never in git. Originally planned as: created by the founder (Aura allows
   one free instance per account, and Egypt's instance is at 85% of its relationship limit). The founder sets the
   password and adds the secrets `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_DATABASE` to
   `amado2k5/morocco-museum`. Until they are there, build everything else and design every page to work without the
   service. The free tier allows 200,000 nodes and 400,000 relationships, and Aura pauses a free instance after a
   few days without queries and deletes it after 30: plan what to load, and keep it awake (Egypt's
   `neo4j-awake.yml` and its daily Worker query, decision D284).
4. **No screen recording.** The run is not filmed with OBS. The build journal (`docs/making-of/build-journal.md`)
   and the live board (`making-of/live/status.js`, shown by `docs/making-of/live-board/index.html`) are still kept,
   as the written record of how the museum was made.
5. **A door from islam.museum.** When the museum is live, add a Morocco banner on islam.museum's landing page right
   after the Egypt banner, and a Morocco link beside Egypt in the header and the footer, the way the Egypt door was
   added (islam.museum pull request 11990, commit `a45d0b6e01b`).
6. **The subdomain is made by the deploy workflow,** the same way egypt.islam.museum was: no DNS record by hand; the
   first production deploy (`wrangler deploy` of the site Worker with a Custom Domain on the islam.museum zone)
   creates the record and the certificate. The founder starts every deploy.

## Carried over from the Egypt decisions of 23 and 24 December 2026

- R2: a new top folder (`morocco/`) in islam.museum's existing buckets, served by this museum's own Worker.
- The founder starts every deploy, by hand, from the Actions tab.
- The design, the concept and the map are the builder's to decide.
- islam.museum's hard block on terrorist organisations applies unchanged.
- Editorial frame: academic consensus for non-Islamic history; islam.museum's frame for the Islamic era; contested
  topics as labelled perspectives with sources and no verdict.
- No figurative depictions of prophets or Companions, historical art included.
- Human remains behind a notice and a blurred preview that the visitor chooses to open.
- AI illustrations are allowed, labelled as the model's imagining; never a portrait of a real person.
- Its own schema, reusing islam.museum's classes and predicates where they fit.
- No originals in git: books, PDFs, OCR text, scans and dumps stay on the LaCie.
- Crawlers: allow everything (search engines and AI crawlers), sitemaps, `llms.txt`.

## Still open (the builder asks once, in plain words, when the answer is needed)

- **The WebMCP script** that Cloudflare's islam.museum zone puts on every page (Egypt open point 2): keep or remove.
- **islam.museum's R2 clean-up script** does not protect `egypt/` (Egypt open point 3), and it will not protect
  `morocco/` either until it is fixed in islam.museum.
- **Pictures marked "no known copyright restrictions"** without a licence (Egypt open point 1, D145): may they be
  shown?
- **Accounts and keys at collections that refused the groundwork** (none is needed to start): Paris Musées, NYPL,
  Te Papa, Albert-Kahn, ETH e-pics, the National Library of Israel and DVIDS need an account or an API key; the Library
  of Congress, Yale, Museums Victoria, Finna and Open Siddur sit behind bot checks, which are not bypassed. The founder
  decides whether to open accounts or ask the institutions. Reports: `sources-raw/open-museums-harvest-report.md`,
  `sources-raw/unowned-sources-report.md`.
- **Mia (Minneapolis) images**: 129 public-domain images were not saved (the image servers did not answer), and Mia's
  own pages disagree about commercial use. Settle the terms before showing any.
