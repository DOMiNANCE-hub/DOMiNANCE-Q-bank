# GSL I (DRS 159): integration plan

Status: a working prototype on branch `gsl-drs159`. It opens at `#/gsl` and is not linked from any menu yet. Nothing is merged or deployed.

## What the branch adds

| File | New or changed | Notes |
|---|---|---|
| `gsl.js`, `gsl.css` | New | Loaded only when a `#/gsl` page opens, the same way as `sc.js` (Steeplechase). All CSS classes start with `g-`. Uses the shared `window.DQ` helpers and existing classes (`.btn`, `.row`, `.chip`, `.seg`, `.sheet`, `.zoom`). |
| `data/gsl/drs159-signs.json` | New, generated | Built by `tools/gsl/build_drs159.py` from the handover, `drs159-overrides.json` and `drs159-descriptions.tsv`. Do not edit by hand. |
| `data/gsl/gsl1-curated.json`, `gsl1-topics.json` | New | The 122 theory questions in the existing DOMiNANCE schema (IDs unchanged), with the corrections listed in the audit |
| `data/gsl/drs159-sentences.json` | New | 14 gloss-reading drills |
| `img/gsl/159/*.webp` | New | 435 pictures, 3.3 MB |
| `tools/gsl/*` | New | Build script, overrides, proofread descriptions |
| `tests/gsl_browser.py` | New | 46 checks at 360 px and 320 px: marking rules, resume, mock, offline-safe loading, no text under 12 px |
| `app.js` | **Shared, +19 lines** | `#/gsl` route, lazy loader, click, keyboard and render hooks, the "busy" check so an update never reloads during a GSL session. This mirrors the existing `sc` wiring line for line. |
| `sw.js` | **Shared, +15 lines** | Cache-first for `/img/gsl/` in its own cache, `dq-gsl-img-v1`, which survives releases. `CACHE` bumped to `dq-v187`. |

Navigation, sign-in, accounts, global styles and the catalog are **not changed**.

## To make it live (needs the owner's approval)

1. HB1 is `status: "soon"` in `data/catalog.json`, so all HB1 pages redirect home. Either make HB1 live, or decide how GSL should be reached before HB1 opens.
2. Set course `gsl-1` to live and point it at `#/gsl`. The course row in `app.js` (around line 403) builds its link from the course id. One option is an `"href": "#/gsl"` field in the catalog, used when present. This is a 1-line change to shared code, so it is left for the owner.
3. If another release has bumped `CACHE` in `sw.js` first, keep the higher number plus one when merging.
4. Run `tests/browser.py`, `tests/gsl_browser.py`, `tests/mcq-grading.cjs`, `tests/steeplechase-regression.cjs` and `tests/bank_audit.py`. All pass on this branch.

## Progress data and future account sync

All GSL progress is in three localStorage keys, kept apart from other courses:

| Key | Contents |
|---|---|
| `dq.gsl.v1` | `{ v:1, upd, s:{ <sign concept id>: {seen, ok, bad, streak, due, last, lastWrong?, lastAns?} }, t:{ <question id>: same }, marks:{ <picture id>: time saved }, hist:[last 20 sessions] }` |
| `dq.gsl.run` | The open session (items, answers, results, timer), so it can be resumed |
| `dq.gsl.setup`, `dq.gsl.setup.exam`, `dq.gsl.last`, `dq.gsl.offline` | Remembered choices, last results, offline flag |

All IDs are stable. Sign concept IDs come from the handover's picture IDs (for example `gsl-p024-tomorrow`), and question IDs are unchanged. Every record has timestamps. To sync with accounts later, the account system needs one interface:

```
DQGSL.exportProgress() -> dq.gsl.v1 object
DQGSL.importProgress(remote)   // merge per record: keep the higher seen; later "last" wins for streak and due
```

Both functions are in `gsl.js` and covered by `tests/gsl_browser.py`. Nothing calls them yet: the account system belongs to the main app, which decides when to upload and download.

## Offline behaviour

* The GSL code and data are cached on first visit by the existing service worker rule (saved copy first).
* Pictures are cached as they are viewed. "Save all pictures for offline" fetches all 435 once (3.3 MB).
* No new external services or libraries. The only external links are the lecturer's public video page, which opens in a new tab.

## Next steps once the sources arrive

* Concept of deafness questions (needs the slides and book p.7).
* Apply the lecturer's answer rulings in `tools/gsl/drs159-overrides.json`, then rebuild.
* DRS 160 and DRS 259: the same build script works with their page ranges once their handouts are confirmed.
