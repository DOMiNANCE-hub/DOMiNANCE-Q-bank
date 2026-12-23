# DOMiNANCE Q Bank

A static, mobile-first question bank for KNUST medical students (HB1, HB2 and HB3), with past questions and DOMiNANCE Originals (our own questions) sorted by topic.

## Student flow

`Home → Course (HB1 and HB2 Biochemistry: semester first) → Past questions or DOMiNANCE Originals → Topics (pick one or more) → Setup sheet → Practice → Results → Review`

- **First visit** asks for the class. Only live years open; others show "Soon". The class is remembered, and a shared course link also sets it.
- **Home** shows the latest unfinished session (or a suggested first topic), the class's courses, Anatomy practicals where they are live, and recent scores. It never shows sample names, streaks or points. `#/hb2` opens Home for HB2.
- **Tabs:** Home, Study, Q Bank, Flashcards, Arena. Tabs that are not built yet say so. The bar is hidden while topics are picked and during setup, practice, results and practicals.
- **Both collections are by topic only.** Collections are never mixed in one quiz.
- **Setup** is a sheet over the topic list (`…/setup`, or `…/<system>/setup`): available total, question count and Start practice. More options holds timer, marking (Mark on tap or Check answer), shuffle, Hide options initially and Agent DMC. All are remembered.
- **Hide options initially** applies to single-answer questions: recall, tap Show options, then answer.
- **Quiz:** options are shuffled each attempt (statements too for true/false), except questions whose options refer to each other ("all of the above", combinations) or whose explanations need fixed letters (`lockOrder: true` in the data). Explanation letters are remapped to the shuffled order automatically. Navigator, flags, swipe left/right, and A–E/arrow/Enter keys on laptops.
- **Timer:** warning at 1 minute left. In Submit at the end it auto-submits at zero; in Mark as you go it shows "Time's up" and lets the student continue.
- **Exit** opens a dialog with "Save my progress" (ticked by default). Each course keeps one saved quiz, shown as a Resume card on Home, the year page and the course page.
- **Results:** score, correct/wrong/unanswered marks, time, longest streak, a by-topic breakdown, Review mistakes, Review all answers (filter All/Wrong/Flagged), Retry wrong ones, and Go to Setup / Topics / Home. Recent scores appear on the course page.

## DMC XPO (DOMiNANCE EXPERIENCE)

Optional, on by default, toggled on the setup screen:

- Green pulse on a right answer; card shake (and a short vibration on Android) on a wrong one.
- "🔥 N in a row" streak badge from 3 correct in a row.
- Gold flash and mini confetti for a correct **hard** question; a gentle tease for a wrong **easy** one.
- Floating comments (English and pidgin) for streaks, hard/easy reactions, wrong runs, halfway and the last question, at most about one every three questions, never repeated within a quiz.
- Confetti on results at 80% and above (bigger at 100%).
- Effects respect the device's reduce-motion setting.

Comment lines live in `data/comments.json`, grouped by moment. Edit or add lines there without touching code.

## Data layout

- `data/catalog.json` — years → (semesters for HB1) → courses → systems, with each system's topic file and question files. Set a course's `status` to `live` to show it.
- `data/topics.json` — the 27 CVS topics, their order, and a `short` name shown above each question.
- `data/past-questions.json` — 196 past questions (3 sets).
- `data/mock-01-60q.json`, `mock-02-60q.json`, `mock-03-60q.json` — 180 curated questions used as the **DOMiNANCE Originals** topic pool (no longer offered as full papers).
- `data/comments.json` — DMC XPO comment lines.
- `editor/question-notes.json` — **editor-only**, not loaded by the app: revision notes, the original full explanations, old review flags and source numbering.

Each question carries only what students need: stem, options, answer, `why` (the key point), `notes` (one reason per wrong option, or per statement for true/false), `topicId`, `subtopic`, `difficulty` (hidden, drives reactions only) and `lockOrder` where options must not be shuffled.

### How explanations show

- Single best answer: **Answer: X**, then **Your pick** (the reason their wrong choice is wrong, only when they picked wrong), then **Why X**, then a folded **Why not the others** list.
- True/false: each statement shows its answer and one-line reason right under it; a short **Key point** appears below when the question has one.

## Browser storage keys

`dq.year`, `dq.theme` (`light` or `dark`; absent means follow the device), `dq.setup`, `dq.save.<course>` (saved quiz), `dq.hist.<course>` (recent scores). Everything stays on the student's device.

## Running and deployment

Static HTML/CSS/JS with no build step. Serve the repository root over HTTP (e.g. `python -m http.server 8000`); opening `index.html` directly won't work because data is loaded with `fetch()`. On Vercel use the **Other** preset, the repository root as output directory, and no build command.

More notes: [practicals](docs/practicals.md), [Sign Language](docs/gsl.md), [companions](docs/companions.md), [offline packs](docs/offline.md).
