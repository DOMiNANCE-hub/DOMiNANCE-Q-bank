# HB2 Anatomy Steeplechase: first semester

Status: working prototype on branch `steeplechase-hb2-s1`, December 2026. Not merged or deployed.

## What students see

`HB2 → Anatomy → Steeplechase` opens one screen:

1. A switch at the top: **Gross anatomy** or **Microanatomy**. The choice is remembered.
2. Four ways to practise:
   - **Identify**: name the pinned structures (gross) or the organ or tissue on the slide (micro). Answer by typing, choices or self-check.
   - **Identify + questions**: name the structure, then answer short follow-up questions about it, one at a time.
   - **Exam simulation**: timed, shuffled stations, forward only. The next station comes up by itself. Answers and marks appear at the end. The time per station is selectable (1, 1½, 2 or 3 minutes; default 2). No official KNUST timing is assumed.
   - **Targeted revision**: stations missed last time, reviews due today (the existing spaced-repetition list), and every station that pins a structure the student keeps naming wrongly.
3. Each mode opens a single setup page: tick topics (or leave **All topics**), choose which stations (all, not done, missed), how to answer and how many. A sticky **Start** button is always in reach.

A student can start practising in two taps from the Steeplechase screen: a mode, then **Start**.

The station screen, zoom, pins, marking, flagging, reporting, results and review are the existing, tested Steeplechase engine. Nothing in it was rewritten.

The temporary mid-semester mock is no longer shown to students. The year card on the HB2 page and the Steeplechase row on the Anatomy page now lead to the new screen. The mock's route (`#/hb2/anatomy/sc/mock`), data and saved progress are untouched. Every earlier collection (past sets, Originals, theory, image MCQs, label every part) stays under **All collections** at the foot of the screen.

## Content

Built by `python3 editor/sc-hb2.py` into `data/steeplechase/hb2g.json` and `hb2m.json`. Run it after any change to the sources. The source collections are never edited by the build.

| | Stations | Identification parts | Follow-up parts | Past stations | Distinct structures |
|---|---:|---:|---:|---:|---:|
| Gross | 323 | 763 | 640 | 92 | 542 |
| Micro | 200 (197 live) | 154 | 607 | 82 | 58 |

Per-topic numbers: [pool-summary.md](pool-summary.md).

**Gross** identification stations come from `editor/sc-mock.py`, run over the whole first-semester pool (`SC_MOCK_SCOPE=hb2`). Every pin, side rule, "muscle" half mark, accepted name and option list checked for the mock is reused. The mock build itself is unchanged: `mock.json` rebuilds byte for byte. The HB2 scope adds 49 stations the mock left out: the abdomen, oral cavity and tongue, breast and pelvis, and past stations whose identification is worded as "Name the space…" (10 parts, listed in `HB2_ID` and checked one by one).

Follow-ups come from the same source station, attached to the structure they ask about. When the source had none, one follow-up comes from a new library, `editor/hb2_followups.py`. It holds 118 entries on innervation, blood supply, drainage, vertebral levels, contents, branches, openings and short clinical points. Each entry cites Moore 9e, Snell 10e or Drake 4e (all on the SMS 251 reading list) for internal checking. Only facts that hold whatever side or specimen is shown were written. When a photo has several pins, a follow-up names the pin or label ("Blue pin: …"), never the structure, so it cannot give the identification away.

**Micro** stations come from the past sets and Originals in the nine first-semester systems: heart and vessels, lymphoid organs, respiratory, oral cavity and salivary glands, GI tract, liver, gallbladder and pancreas, urinary, male and female reproductive. Basic tissues, skin, endocrine and special senses are left out because they belong to other semesters (SMS 251/252 curriculum). Where a past station never asks for the organ outright but its verified name is a single organ, an identification part is added first. All 50 such parts are on the review list for confirmation. Choices for micro identification are the organ, its classic look-alikes from other systems (oesophagus and vagina, ureter and ductus deferens, gallbladder and seminal vesicle, parotid and pancreas, thymus and lymph node), then organs of the same system.

Every question has `role` (`id` or `fu`). Every identification part has `sid`, a stable structure id. Every station keeps `from` and `ref` (source collection, station and parts). Station ids are the source ids prefixed `HG-` or `HM-`, so saved progress survives rebuilds.

## Audit

- Faculty holds and part holds in `sc.js` apply to the new pools. Held stations and pins never appear.
- All 523 stations: image present, pins inside the photo, every part has an answer key, no part asks for more points than its key lists. Typed identifications accept their own answer and every accepted name (`tests/hb2-steeplechase.cjs`).
- **Review list**: [review-list.csv](review-list.csv), 469 rows, sorted by severity, with empty decision and reviewer columns.
  - 50 *check*: micro identifications taken from the station name. Confirm the organ.
  - 1 *medium*: PQ-GYASI-47 (jejunum) was filed under liver. It is moved to the GI topic here; the source is unchanged.
  - 271 *low*: gross identification parts with no explanation. Most are lab-set pins. The answer still shows, but there is no "why". This is the biggest content gap in feedback quality.
  - 49 *low*: micro stations with no single organ to identify (comparisons, labelled parts). They appear in Identify + questions and the exam only.
  - 16 *low*: micro answers outside the organ list (papillae, portal lobule…). These are typed only, with no choices.
  - 79 *info*: text-only past items, mostly the "Define…" set, left out because there is no slide to identify. They stay in All collections.
- Existing records still waiting for faculty (the 21 checks and 39 hidden stations in `docs/steeplechase-review.csv`) are unchanged and still held.

## Syllabus coverage

[coverage-matrix.csv](coverage-matrix.csv) maps every Gross Anatomy II and Microscopic Anatomy II item of SMS 251 to the stations that cover it.

- **Gaps in gross (no material)**: female internal genitalia, gross lymph nodes, and the clinical items (apex beat, heart sounds, valve surface markings), which can only be follow-ups. Kidneys and ureters, testis and spermatic cord, thoracic duct and mammary gland are thin (1 or 2 stations).
- **Gaps in micro**: heart (cardiac muscle and conducting tissue), lymphatic vessels, nasal and olfactory mucosa, mammary gland. Thin: veins, capillaries, lymph node, spleen, thymus, larynx, trachea, uterus, vagina, placenta.
- The past micro sets come almost entirely from the GI tract and reproductive systems. Heart and vessels, lymphoid organs and respiratory have **no** past stations, only Originals.

## Past questions

[past-analysis.md](past-analysis.md) gives the findings and how they shaped the content. The numbers are in [past-analysis-data.md](past-analysis-data.md).

## Technical notes and integration

- New code is one block in `sc.js` (`vHb2Home`, `vHb2Mode`, `hb2Start`, revision lists) plus small hooks: load, routes, progress after a run, and structure scores after a typed or chosen answer. CSS is appended at the end of `styles.css` (`.hb2*`). `app.js` changes only the HB2 year card and the Steeplechase row text.
- Shared code left alone: authentication, global navigation, the design system and the service-worker strategy. The worker only gets the two new data files and the usual cache bump (`dq-v187`). If another branch also bumps the cache, take the higher number.
- **Progress keys for future student accounts**: `dq.sc.hb2p` holds `{ "<coll>|<station id>": { r: got|miss|seen, at } }`. `dq.sc.hb2s` holds `{ "<g|m>:<sid>": { name, div, att, right, streak, at } }`. Spaced repetition keeps using `dq.sc.deck`. To sync them to an account, upload these three keys as they are. They use only stable ids.
- Tests: `node --test tests/hb2-steeplechase.cjs` (new), `node tests/steeplechase-regression.cjs`, `node tests/mcq-grading.cjs`, `python3 tests/bank_audit.py`, `python3 tests/browser.py`. `browser.py` gains an HB2 section at 360 px and 1280 px. It checks the division switch, choices, follow-ups shown one at a time, the exam clock and forward-only flow, revision, and that pins sit on the same point of the photo on the page and in Zoom. Two older steps that walked through the retired mock card now open the mock by its address.

## Decisions to confirm

1. **Bones stay in the first-semester gross pool** as "Bones (osteology review)", because the mid-semester mock examined them. Drop the topic if the end-of-semester steeplechase will not.
2. **Default exam timing is 2 minutes per station**, matching the mock's typed timing. Students can pick 1, 1½ or 3.
3. **Micro identifications taken from station names** (50) are live now and on the review list. They can be held until confirmed instead.
4. **Library follow-ups** (118 entries, 314 placements) are standard textbook facts. A faculty read-through of `editor/hb2_followups.py` is still recommended before release.

## Resources needed

- **Lecture slides and practical guides for Gross Anatomy II and Microscopic Anatomy II.** Only the curriculum was available in this project, so follow-ups were checked against the reading-list textbooks, not the lecturers' slides.
- **End-of-semester past steeplechase papers**, especially gross ones and micro for heart and vessels, lymphoid and respiratory, which have no past stations.
- **Photos** for the gaps above: female pelvis, kidney and ureter, testis and spermatic cord, mammary gland, gross lymph nodes; micrographs of cardiac muscle and Purkinje fibres, veins, lymphatic vessels, olfactory mucosa, mammary gland and placenta.
- **A faculty or senior-student reviewer** for the review list (the 50 checks first) and for explanations on the lab-set pins.
