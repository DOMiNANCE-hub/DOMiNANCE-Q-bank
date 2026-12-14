# Independent review, 13 Dec 2026 (branch `review/claude-independent-qa`)

Reviewer: Claude (AI). This is a careful reading against standard texts, not a medical sign-off. Every hold and faculty-check item below still needs a faculty decision.

START-HERE.md and its ZIP were not supplied. The review followed the DOMiNANCE-Claude handoff note and the repository itself.

## Files

- `docs/steeplechase-review.csv`: one row per station decision (released, partly released, held).
- `docs/review/regular-bank-findings.csv`: every regular-bank finding with evidence, action and status.

## Steeplechase

| Item | Result |
| --- | --- |
| Stations held before this review | 21 (+ MM-14 found during review) |
| Released in full | 7 (MP-01 with pin fix, MP-03, MP-17, GO-M05, GO-M07, GP-OL08, GP-OL12) |
| Partly released | 3 (MC-01, MC-04, MC-05). Unverified pins are held by part in `sc.js` `partHolds`. |
| Still held | 12: MC-02, MC-03, MC-06, MC-14, MM-07, MM-14, MM-16, GP-OL24, PQ-OBENG-P7, PQ-GYASI-P14, PQ-GYASI-P27, PQ-BINDER-07 |
| Pin corrections | MP-01 p2 (was on the AIIS, now on the ASIS) |
| Follow-up text (gross, theory, micro) | All read; no errors found |
| 7 Dec report-review edits | Audited; GP-OL01 confirmed; MM-14 held |

Why the 12 are still held: the photos are too blurred, dark or glared, or a pin label cannot be confirmed without the labelled original or the model maker's key. Reasons per station are in the CSV.

## Regular question bank

| File | Items | Read | Corrected | Held | Faculty notes |
| --- | --- | --- | --- | --- | --- |
| anatomy/gross-past | 627 | all | 1 note | 8 (gpq-23, 74, 147, 156 kept; ms15-39, ms15-56, osa-98, gpq-169 new) | 3 |
| anatomy/gross-curated | 977 | all | 13 | 0 | 2 |
| anatomy/micro-past | 233 | all | 0 | 1 (sa-j-39) | 1 |
| anatomy/micro-histology-mcqs | 245 | all | 0 | 0 | 0 |
| anatomy/micro-curated | 316 | all | 2 | 0 | 1 |
| anatomy/embryo-past | 307 | all | 0 | 0 | 1 |
| anatomy/embryo-curated | 364 | all | 6 | 0 | 2 |
| biochem/sem1-past | 285 | targeted (disputed items) | 4 wording restorations | 3 (bio-025, 057, 908) | 0 |
| HB1 past-questions | 193 | targeted | 1 wording restoration | 0 | 0 |
| biochem curated, sem2, physiology | about 3,400 | automated checks only | 0 | 0 | 0 |

Automated checks over every live file: key in options, true/false keys complete, no duplicate options, notes do not contradict keys. All pass.

### Not yet read item by item

Nothing left: biochemistry and physiology were read on 13 Dec 2026 (sections below). Topic files hold topic lists, not questions.

## Tests run

`node tests/steeplechase-regression.cjs` (23 pass), `node tests/mcq-grading.cjs` (5 pass), `python tests/bank_audit.py` (pass), `python tests/browser.py` (pass at 360 px and 1280 px, Chrome), `git diff --check` (clean).

Device limits: headless Chrome only; no real iPhone or Android device, no slow-network throttling beyond the suite's offline cold start.

## Steeplechase sweep (13 Dec 2026)

A second pass over every Steeplechase collection after PR 6 merged. Ledger rows are in `docs/steeplechase-review.csv` with reviewer "Claude sweep 13 Dec 2026". This is a visual and consistency review, not faculty sign-off.

- **Mastery (52 live stations):** every pin rendered and checked. Fixed MM-04 (view is from behind; duodenum pin moved off the pancreatic head) and MM-05 (common iliac pin moved below the bifurcation). Part held: MC-07 p5, MM-09 p3, MM-13 p1 and m3.
- **Gross past (75):** keys consistent with the photos except GP-G08 a, where the S tag sits at the prostate below the bladder. Part held, key not rewritten (past question).
- **Gross originals (41):** GO-M10 put on faculty hold because its printed numbers cannot be read. GO-M09 numbers are faint but readable. GO-O05 and GO-H01 share a photo but ask different things, so both stay.
- **Histology (past and originals):** every image reviewed against its questions on contact sheets; no wrong identification found. DOM-ORIG-17D-214 shows printed labels, but asks for supporting features only, so it stays.
- **Redundancy:** hidden PQ-GYASI-11-P80, PQ-GYASI-5, PQ-GYASI-P1, PQ-BINDER-01 and PQ-BINDER-07 (same photo and questions as another station). Dropped repeated questions from DOM-ORIG-PRACTICAL1-D5C, DOM-ORIG-18D-224 and DOM-ORIG-17B-140. Other shared photos ask different questions and stay.
- Saved progress is kept: hidden stations and dropped questions are skipped, not reset. Service worker cache bumped to dq-v158.

## Biochemistry past questions: full key read (13 Dec 2026)

Every answer key in `data/biochem/sem1-past.json` (285) and `data/biochem/sem2-past.json` (105) was read against standard texts (Harper, Lippincott, Lehninger, Abbas). Wording and keys of past questions are not changed. Seven items are held from new quizzes and listed in `regular-bank-findings.csv` for a lecturer decision:

- bio-215: statement III is false (UMP synthase has two activities), so the keyed E looks wrong.
- bio-259: the reason is a true statement (redundancy), so B rather than the keyed C.
- bio-029: two options are untrue.
- bio-913 vs bio-053, bio-440 vs bio-354, bio-365 vs bio-428: pairs of keys in the bank that contradict each other.

PR 1 (April 2021 PASCO restoration) was compared question by question with main: all 385 questions it touches already have the same stem, options and key on main (added on 2 Dec), so it is superseded.

## Physiology past questions: full key read (13 Dec 2026)

Every answer key in the seven physiology past files was read against Guyton and Hall and Ganong: `cns-past` (43), `endocrine-past` (53), `repro-past` (22), `gi-past` (130), `renal-past` (108), `resp-past` (108) and `senses-past` (61). Wording and keys of past questions are not changed. Two items are held from new quizzes and listed in `regular-bank-findings.csv` for a lecturer decision:

- phy-renal-344: its key says haemoglobin buffers more than bicarbonate, which contradicts phy-renal-411 (bicarbonate is the most significant blood buffer).
- phy-senses-496: single-best, but both aqueous humour (keyed) and vitreous humour are intraocular fluid.

Looked at and left as they are: phy-renal-402 (the isotonic-loss reasoning in the note is defensible) and phy-senses-507 (mitral cells as the bulb's integrating output neurons is standard teaching).

## Physiology curated questions: full key read (13 Dec 2026)

All 870 curated physiology items (cns, cvs, endocrine, gi, renal, repro, resp, senses) were read against Guyton and Hall, Ganong and Kandel. Curated items may be corrected. Five were fixed; no answer letter moved, so saved attempts grade the same:

- dq-phys-resp-045: CO2 diffuses about 20 times faster than O2, not 20% faster.
- dq-phys-cvs-040: heart block gives cannon 'a' waves; the stem asked for 'giant' a waves, which mitral stenosis with pulmonary hypertension can also give.
- dq-phys-renal-068: 'normal PaCO2' holds only before respiratory compensation; the stem cited DKA, where PaCO2 is low.
- dq-phys-gi-003: submucosal plexus is sparse, not wholly absent, in stomach and oesophagus.
- dq-phys-cns-071: the cortical input to the striatum is glutamate, not acetylcholine (an error in older Guyton editions). The keyed option now reads 'glutamate'.

Noted, not changed: past item phy-senses-530 keys the old 'tongue map' (sweet at the tip), while curated dq-phys-senses-073 says the map is false. The past wording stays; the curated item reflects current evidence.

## Biochemistry curated questions: full key read (13 Dec 2026)

All curated biochemistry items served to students were read: `sem1-curated` (831), `coag-mixed` (5), `sem2-curated` (511) and the nine small semester 2 files (355). The legacy `biochem-curated.json` (only used to show pre-semester attempts) was read too; 810 of its IDs are shared with the semester files. Two fixes, no answer letter moved:

- dq-bio-nuc-077: the keyed text said 'Three multifunctional proteins'; DHODH is monofunctional. Now 'Three proteins, two of them multifunctional'.
- dq-bio-coll-033/034: 'Dermatoparaxis' corrected to 'dermatosparaxis'.

Lecture-specific facts (percentages, years, Ghana EPI 1978) were checked for plausibility only; they follow the KNUST slides.

The whole regular bank (anatomy, biochemistry, physiology; past and curated) has now been read once. Remaining items for faculty are the 'Faculty decision' rows in `regular-bank-findings.csv`.

## HB2 identification mock (temporary, Dec 2026)

`data/steeplechase/mock.json` is built by `editor/sc-mock.py` from gross.json (tagged "Past station"), grossorig.json and mastery.json (tagged "DOMiNANCE Original").
- Only identification questions are kept (identify / name the pinned, labelled, painted or outlined structure). Supply, function, attachment and clinical follow-ups are dropped.
- Systems: every bone photo, respiratory (Virtual Gross 7, Session 10, airway/nasal/larynx models), heart and vessels (Virtual Gross 1–4, heart models), and the neck (MC-01, MC-04 infrahyoid). Digestive stations (Sessions 15–16) are out.
- Each photo is split into stations of at most three structures. Label-every-part pins are recoloured red, blue and green so all three show at once.
- Faculty holds and part holds in sc.js are respected, so no held pin appears. No new pins were placed: MC-04 still offers only sternohyoid and the inferior belly of omohyoid from the infrahyoid group (p4–p6 remain on hold).
- Timing: 2 min a station when typing; 50 s a station for flashcard; MCQ runs on one clock of 50 s × stations.
- Mock stations stay out of the spaced review list. To retire the mock, delete mock.json, its sw.js entry and the gross-tab row.

### Lab photo stations (LAB-xx, 13 Dec 2026)

Lab photos from the owner's Drive folder, cropped to the model (hands and background removed). Every name was confirmed by the project owner on the lab pin review page; Claude did not settle any identification alone.
- Confirmed and used: skull front (frontal bone, glabella, right orbit), head and neck sagittal (frontal sinus, middle and inferior conchae, sphenoid sinus, hard palate, torus tubarius), thoracic cage (jugular notch, sternal angle, left 8th costal cartilage, numbers 10–12 = manubrium, body of sternum, xiphoid; 13 = left 3rd costal cartilage, counted from the 1st and agreed by the owner), heart valves (aortic valve, conus artery), heart front (anterior interventricular artery), lungs model (tracheal cartilage, right pulmonary vein), torso (right pectoralis major, central tendon, left serratus anterior), chest wall (left pectoralis minor, left innermost intercostal, left transversus thoracis), bronchial tree (annular ligament, posterior membranous wall, left segmental bronchus), torso neck (inferior thyroid vein, left common carotid, bronchus intermedius), torso right lung (right IJV, right pulmonary ligament, azygos vein).
- Half marks, at the owner's call: "trachea" for the tracheal cartilage pin, "trachealis" for the membranous wall pin (muscle is painted red on these models; the pin is on the cream wall), "left costal margin" for the 8th costal cartilage pin.
- Paired chest-wall muscles and the costal margin take the side rule (full marks with the side, half without). Bronchus intermedius is right-only, so no side is asked.
- Held, not used: skull second set (pins not clear enough), green pin on the lungs model, the photo of the heart with only the right coronary pin (same conus pin as the valves photo), the lab number 14.

### Head and neck sagittal model (LAB-HN01–14, 14 Dec 2026)

The project owner placed or checked every pin on the head and neck pin page. The model now has 41 structures in 14 stations of three pins (red, blue, green), and replaces LAB-03 and LAB-04. Each station takes one pin from the nasal cavity or nasopharynx, one from the oral cavity and one from the larynx, so the pins do not crowd. The space between the lingual tonsil and the epiglottis is keyed as the vallecula: the foramen caecum lies further forward, at the apex of the sulcus terminalis.
- Same-meaning names get the same marks across the mock: upper/superior and lower/inferior lobe, and a muscle named with or without "muscle".
- A pin can now carry `a`, the direction of its head in degrees, set by the reviewer on the pin page. The point stays on the structure.

### Other lab models and the "New ones" folder (LAB-HT, LG, TO, CW, BA, BP, AL, LP, LO, HF, HL, SK; 14 Dec 2026)

The project owner placed or checked all 200 pins on the lab pin pages: names, sides and pin directions. They are stored in `editor/lab-pins.json` and built into 70 stations of up to three pins, with no name repeated inside a station.

| Model | Stations | Pins |
|---|---|---|
| Heart cut in two halves (HT) | 12 | 36 |
| Lungs and mediastinum (LG) | 13 | 39 |
| Torso, chest and root of neck (TO) | 10 | 28 |
| Chest and abdominal wall from inside (CW) | 7 | 20 |
| Bronchial tree, front (BA) / back (BP) | 4 / 2 | 12 / 4 |
| Lung lobule (AL) | 4 | 10 |
| Larynx, back (LP) / side and back (LO) | 4 / 6 | 12 / 16 |
| Head and neck, front (HF) / right side (HL) | 4 / 3 | 11 / 9 |
| Skull, front (SK) | 1 | 3 |

- Dropped at the owner's call (14 Dec 2026): interlobular septum and interalveolar septum on the lobule model. The two pins sat almost on the same spot, and they are different structures (the interlobular septum is connective tissue between lobules; the interalveolar septum is the wall between neighbouring alveoli).
- Paired structures follow the mock rule: with the side, full marks; without it, half. Lobes and fissures named with a side get half for the side-less name too. Heart chambers and the left apicoposterior segmental bronchus are not treated as laterality.
- Kept at the owner's call although flagged: left recurrent laryngeal nerve on the bronchial tree from behind.
- Other accepted names include moderator band, conus arteriosus, pectinate muscles, intermediate bronchus, Stensen's/Stenson's duct (half mark: parotid duct), cornu for horn and lobar for lobe bronchus. Trachealis earns half for the posterior membranous wall, as on LAB-13.
- "pectinate" alone and "central tendon of the diaphragm muscle" are no longer accepted anywhere.

### "Muscle" is required (14 Dec 2026)

The project owner's lecturer requires the word "muscle" when a muscle is named. This replaces the earlier rule that made it optional. Muscle keys in the mock now end in "muscle", for example "Right sternocleidomastoid muscle". The changes:
- A muscle named without the word gets half a mark, the same as a missing side. The feedback says that the word "muscle" is missing.
- Latin forms such as "scalenus anterior" and "arytenoideus" follow the same rule.
- MCQ options show "muscle" on muscle names and their misspellings, so the word does not give the answer away.
- The diaphragm, fissures and parts of bones are not treated as muscles.
