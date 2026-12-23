# Q-Bank review · December 2026

## Review status

This is a draft for engineering and faculty review. It builds on PR #4 at `734a357`, with `main` at `43f0d1f`. Review the incremental diff against #4. For release, exclude unresolved items from fresh pools while retaining historical records.

The static site uses hash routes and local storage in `app.js`. The on-demand `sc.js` module handles practical stations, progress and station reports. `sw.js` controls the offline shell and cached responses. The Vercel handlers in `api/` handle reports. Source definitions in `editor/` feed JSON under `data/steeplechase/`. Some rebuilds need external source photographs and masks. We edited the corresponding sources and generated records together without rebuilding unrelated assets.

| Collection | Stations | Parts | Previously hidden stations |
|---|---:|---:|---:|
| Past microscopy | 232 | 553 | 36 |
| Original microscopy | 182 | 629 | 3 |
| Gross past | 75 | 268 | 0 |
| Gross Originals | 41 | 159 | 0 |
| Label every part | 59 | 579 | 0 |
| Theory | 113 | 453 | 0 |
| Total | 702 | 2,641 | 39 |

The six collections have 663 visible stations and 2,548 visible parts. The microscopy Originals also contain 179 linked MCQs. All 678 referenced image files decoded successfully. The visual screen used contact sheets for 448 primary images and larger views for selected pins. The coordinate audit found 474 distinct photo and tip combinations. Repeated pins on follow-ups are counted once in this figure. Coordinate checks test bounds and consistency. Printed leader lines, subtle tissue identities, clinical details and all distractors still require individual verification. No blanket clinical sign-off is implied.

## Changes since PR #4

PR #4 added conservative near-match marking, GP-OL08 and GP-OL12 alias corrections, persistent static pointers, result and retry fixes, setup guards and a bounded visited-image cache. Its 11 regression checks are retained. The static pointer check uses a synthetic fixture. Photos with labels baked into their pixels require a separate visual check.

### Content

33 question records changed across three JSON files. This includes 13 revised acceptance lists, 16 question-level pin edits, 9 explanation edits and 3 stem edits. Some records have several edits. Station IDs, question IDs and canonical answer fields are unchanged.

| Station | Issue and correction |
|---|---|
| MP-17 | The knee and ankle ends were reversed. The irregular head and adjacent neck are on the image right. The elongated lateral malleolus is on the left. Changed three tips across six questions, the view cue and two explanations. Confirm against the original bone photograph before release. |
| MP-01, MP-03 | Shifted the crest and mandibular angle tips inward from the silhouette on identification and follow-up questions. Clarified the crest versus fossa. Distinguished the approximate L4 or L4/L5 intercristal landmark from the common adult L3/L4 and L4/L5 puncture spaces. |
| GO-M05 a, d, f | Moved tips away from the coronary vessel, edge of the pulmonary trunk and atrial appendage onto clearer chamber or vessel surfaces. |
| GO-M07 a, c, d | Separated the valve leaflets and chordae on the opened heart model. Updated station and part pins together in both heart models. |
| MC-05, MC-06 | Removed an inconsistent inferior-view assertion from transverse sections. Retained anterior at the top and the displayed left side. |
| MP-06 p7, MP-07 p1 and p1a | Added medial versus lateral epicondyle and head versus greater trochanter landmarks. Reworded the femoral head supply question to avoid implying dominance of the ligament artery in children. |
| GP-G03 b | Asked specifically for a tendon and required the long head of biceps. |
| GP-OL02 d, OL23 c, OL38 d, OL47 b | Removed partial credit from aliases omitting the reason, sensory function, embryonic remnant or cartilage. Clarified sinus stretch receptors versus carotid body chemoreceptors. |
| GP-OL09 c, OL45 d | Distinguished fluid from the cavity and puborectalis from the whole levator ani group. |
| GP-OL24 b and c | Specified the usual right-sided costocervical trunk origin, contrasted the left and clarified scalene relations. |
| GO-O20 a, H01 c2, M01 d, M03 e, M04 d, M07 a | Required the requested surface, muscle, supplied unit, level or cusp count in addition to the structure. |

The pin sources are `editor/sc-mastery.py` and `editor/tools/model-pins.py`. Gross explanations and aliases are in `editor/sc-gross.py`, `editor/sc-outline.py` and `editor/sc-gross-orig.py`. No specimen pixels were altered.

### Marking and progress

- Normalising library keys collapsed 13 distinct pairs and could load another option set for 14 parts. Exact lookup now distinguishes e.g. Radius and Radius (lower end). Truncated singulars such as “humeru” no longer earn credit from indiscriminate plural stripping. Students can still manually accept valid equivalents.
- Typed drafts and linked slide choices now save before navigation. A replacement prompt protects an unfinished session. Missing station references show a recovery message. Storage failures trigger a warning.
- Exam clocks use saved deadlines. Reloading or leaving cannot reset the timer. Missed stations advance on return. Answers remain hidden until review. The default is a practice setting. No official KNUST timing is asserted.
- MCQ history now uses question scores. Repeated correct ratings in one run cannot advance the review interval twice. A missed station returns in one day. Later correct reviews use 4, 10 and 25 days. A subsequent correct review retires the station.
- Report submission requires an affirmative JSON response. The existing report handler uses public Vercel Blob objects. Treat free-text notes as potentially public and review storage access before collecting sensitive reports. Tests intercept submissions locally.

### Study tools and connectivity

- Open Steeplechase → Image MCQs → Revision tools. Choose the specimen and regions first. The compact mobile grid brings the start action closer to the top. Recall first hides options until explicitly opened. Locate uses lettered markers at existing coordinates. Compare uses existing multi-pin sets. Incorrect selections can show the alternative structure's distinguishing feature when a matching explanation exists.
- The 5, 10, 15 and 30 minute sessions count attempted questions only. No submissions means no score. Full-length sessions retain skipped-question penalties. Partial drills do not confer whole-image mastery.
- `dq.sc.structures.v1` records attempts and streaks by lowercased structure name for individually identified mastery parts and their follow-ups. Weak review uses the selected regions and specimen type. Two successive correct responses remove a weak entry from that queue. Grouped answers are not split into inferred individual grades. The existing v2 session and station deck remain in place.
- Zoom opens around current tips, restores the previous scale for the same photo and preserves the viewport for the same pin group. Fit restores the full frame.
- Use Save topic offline on a photo topic setup screen or in Image MCQ revision tools. The worker saves standard images separately from the 240-image visited cache. Downloads require an active worker on production or localhost. Storage eviction and a new app cache version can remove saved copies. Refresh downloads after updates. Protected previews are excluded. Background course downloads respect data-saver and 2G signals.
- An incomplete shell installation now fails instead of activating a worker with missing core files. Cached icons work offline. A failed options-library load can be retried.

## Review queue

[Open the faculty review CSV](steeplechase-review.csv). Start with the 21 faculty checks. Inspect original-resolution images, follow the tip rather than the coloured head, and record a decision and reviewer. Keep the 39 existing hidden records on hold. The 34 reference-pool rows comprise 23 adjudications and 11 unresolved identifications. These groups refer to different entities and can overlap. Direct visible Original image keys did not match pending register entries. Composite provenance and independently photographed exam slides need manual checks.

## Verification

Run from the repository root with Node, Python, Pillow, Playwright and Chromium available.

```sh
node tests/steeplechase-regression.cjs
python tests/bank_audit.py
python tests/practicals.py
```

- 19 Node tests passed. The catalog check validated option references in 37 files containing 6,210 single-best and 554 true-false records. These are file counts before course visibility filtering.
- Local Chromium passed at 360 × 812 with touch and 3× pixel density and at 1280 × 812. Coverage includes desktop and mobile layouts, keyboard input, zoom restoration, drills, timed scoring, retry, flag persistence, legacy v2, interrupted exams, review spacing, report error and recovery, theory, linked slide answers, offline launch and reload, plus Check, tap and end-of-quiz marking. The mobile worker upgrade test activated a new cache version during an active station and verified saved keys after reload.
- Production access from this environment returned proxy HTTP 403. No live reports were submitted. Physical low-end Android, iOS, real storage pressure, installed PWA updates on a device and production report delivery remain release checks. The browser suite exercises representative sessions. Full item-by-item medical verification and external source regeneration are outstanding.

## MCQ and true/false follow-up

Run `node tests/mcq-grading.cjs` from the repository root. Across 37 catalog files the test exercises 6,210 single-best-answer and 554 true/false questions. It makes 161,185 grading checks using cyclic rotations where shuffling is allowed and both verdicts for each true/false statement. It also checks 917 image MCQ records across ten seeded shuffles each, including overlapping collections, and the feedback for every possible selection on 179 linked slide MCQs. These tests establish consistency with stored answers. Medical accuracy requires a separate review of each stem, image and choice, which remains incomplete.

- `ana-ms15-25` B was marked false even though the displayed statement and note both identified the superior rectal vessels. The anal columns contain arterial branches and venous tributaries of these vessels. Corrected the mark to true, updated the note, explanation and editor record, and tested both verdicts.
- `GO-M05` e and f accepted MCQ distractors as typed answers. The auricle is an appendage of the atrium. Require the left auricle for the flap and right atrium for the chamber. The new test checks every eligible image distractor against the typed marker.
- `MP-01` p7a now specifies the anterior part of the sacroiliac joint. `MP-10` p2a asks about the arrangement of spinous processes. `MP-18` p1a identifies the lateral femoral trochlear ridge as the restraint. Updated both source and generated records.
- Shuffled feedback could preserve original verdict letters for groups or keyed statements. Translate those letters together and test that ordinary prose stays intact.
- Reconciled explanations for `ana-ms15-1` B (retromolar communication) and `ana-gpq-150` C (usual cystic duct insertion). No key changes on these items.

### Faculty review of retained keys

| Item | Issue to resolve |
|---|---|
| ana-gpq-23 B | Decide whether the variable lower limit of the nasopharynx should be tested as C1 or described by the soft palate. |
| ana-gpq-74 C | Decide whether to replace absolute inability with impaired IP extension. Position of the MCP joints affects the deficit. |
| ana-gpq-156 D | Check the intended scope of the posterior relations of the whole pancreas versus the head. The current false key for contact with both renal veins remains disputed. |
| ana-gpq-147 C | Confirm the convention for counting liver surfaces. The two main surfaces and traditional five descriptive surfaces use different classifications. |

## Release safeguards

The 21 faculty-check station IDs in the CSV are excluded from fresh station pools and the review deck. The four questions in the table above are excluded from new course selections and regular retries. The original records remain accessible to previously saved attempts, which may still contain disputed items. The 39 previously hidden stations remain hidden. Remove entries from the corresponding facultyHolds set in sc.js or app.js only after adjudication, and update the CSV and regression coverage together.
