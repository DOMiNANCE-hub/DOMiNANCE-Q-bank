# Anatomy practicals

`practical.js` (pages and runs), `stage.js` (the photo viewer), `mark.js` (marking). Route: `#/hb2/anatomy/sc`, then `#/practical/run`, `/results/<id>`, `/review/<id>`.

- **Data:** `data/practicals/gross.json` and `micro.json` (stations with a photo), `*-written.json` (stations described in words, opened by "Stations without a photo"). Built by `editor/practicals.py`. Stations waiting for academic review are listed in a private file, passed as `DQ_REVIEW_HOLD=<file>`; never commit that list. The script refuses to run without it. After building, run `editor/packs.py`.
- **Modes:** Practice moves freely. Active Recall reveals and rates; ratings never become marks. In Exam Simulation the station is worked out from the clock (`slot`), so a locked phone or a reload can neither repeat nor miss a bell, and there is one submission.
- **Marking:** extra spaces and capital letters are ignored, then the answer must be one of the approved answers of that item. No half marks: a missing side or a missing "muscle" is wrong and is explained after marking. Descriptive answers are compared and self-rated.
- **Photos:** pins are drawn in the same layer as the photo, so zoom and rotation cannot separate them. Alt text says only that it is a specimen photo and which pins it has.
- **Old links and sessions:** every earlier `/sc/...` link opens the new page on the matching choice. An unfinished session from the old version still opens in `sc.js`; stations withdrawn since then are left out of it. Progress is carried over once from `dq.sc.*`, which is not changed.
- **Storage:** `dq.pr.setup`, `run`, `rec`, `hist`, `att.<id>`, `saved`, `carried`.
