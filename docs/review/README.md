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

Biochemistry (sem1 curated, sem2 past and curated, topic sets) and physiology (all systems). Next unreviewed row: first item of `data/biochem/sem1-curated.json`, then `data/biochem/sem2-past.json`, then `data/physiology/*` in file order.

## Tests run

`node tests/steeplechase-regression.cjs` (22 pass), `node tests/mcq-grading.cjs` (5 pass), `python tests/bank_audit.py` (pass), `python tests/browser.py` (pass at 360 px and 1280 px, Chrome), `git diff --check` (clean).

Device limits: headless Chrome only; no real iPhone or Android device, no slow-network throttling beyond the suite's offline cold start.
