# Study by topic, review and progress

Everything here is stored on the student's device. No account, server or upload exists yet.

## Where things are

| Route | Shows |
|---|---|
| `#/study` | Courses of the chosen class |
| `#/<course path>/study` | Topics of a course, by system |
| `#/<course path>/study/<topic id>` | One topic: Breakdown links, past questions, Originals, review. Old topic ids open the merged topic |
| `#/progress` | My Progress for the chosen class |

`data/study.json` lists the topics that have a published Breakdown. Its topic ids are the same in both apps. A topic not listed shows no reading link. There is no standalone summary to link yet.

## Stored records

| Key | Content |
|---|---|
| `dq.rec.<courseKey>` | `{ questionId: { n, c, ok, at, due, r, m, ev } }`: times marked, times right, right last time (0 or 1), time of last answer, day the review is due, reviews passed, times it was mastered, the last four sessions that counted |
| `dq.days` | `{ dayNumber: questions marked }`, in the device's own time zone |

All existing keys keep their meaning. An answer counts once per session, however many times the session is handed in. A session saved by an older version has no `logged`, so its answers are counted once when it finishes. One record per question id serves every way of reaching it: topic, paper, quick practice, saved questions or review.

## Review Mistakes

`GAPS`, `REVIEW_MAX`, `QUICK_N` and `DAY_GOAL` sit on one line of `app.js`.

- A miss is due the next day. Passed in a scheduled review it comes back after 3 days, then 7, then 14; the fourth pass takes it out of the list and is added to `m`. Missed on day 0 and passed on time, that is days 1, 4, 11 and 25.
- Only a session started by Review Mistakes (`sched`) on or after the due day moves a question on. Retrying at once, practising early, opening an explanation and skipping do not. A late review counts from the day it was done.
- Any miss, anywhere, starts it again. Days change at midnight on the phone.
- A session holds at most 20, oldest first, and then offers the next. "Practise all mistakes" is ordinary practice.
- A study day needs five answers. A topic is listed to work on after five answers with under 60% right.

## Q Bank

The tab opens on the course used last. `bankBody` draws the same list for the tab and for the shared address `#/<course>/past`. `tree` draws every folding list of topics (Q Bank, My Courses, Study): systems and subgroups have headings, only topics have numbers, and a number belongs to the topic, whatever is hidden. Subgroups come from `groups` in `data/study.json`.

**Crossing out options.** The button beside a choice, or Shift and its letter, crosses it out. An attempt keeps `el: { questionId: [option keys] }`, by the option itself and not its place, so mixing the choices changes nothing; it is saved, resumed and kept in `dq.att.<id>`. Marking, records, XP and time never read it. Before marking nothing hints whether a crossed-out choice is right. The review shows what was crossed out, says when it was the right answer, and can list only those questions. Retry Mistakes and every new attempt start clean. It works in practice, simulations, weekly quizzes, Understanding Checks and the Sign Language questions with one answer; flashcard checks and older Steeplechase follow-ups do not have it.

Papers: `editor/papers.py` decides which questions belong to one paper and writes `data/papers.json` with ids only. Students see Paper 01, Paper 02. The years and exam names stay in the Python file. A set that is a compilation, or whose origin is not recorded, is not a paper; its questions are under By Topic.

| Key | Holds |
|---|---|
| `dq.setup` | Preferences shared by Settings, the setup sheet and a session: `shuffle, markOn, shuffleOpts, hideOpts, advance, xpo, dmc`. Count, filter and timer start fresh each time |
| `dq.qbank.<class>`, `dq.csem.<course>` | Course, collection and view used last; semester used last, shared by My Courses and Q Bank |
| `dq.save.<course>~<id>` | One unfinished session. `keep: true` was saved by the student, `false` is only there in case of an interruption, absent is a save from an older version |
| `dq.left` | Ids of sessions the student left without saving. They are never offered again |
| `dq.att.<id>` | One finished session: questions, order of choices, answers, result. Written once. The newest 200 are kept |
| `dq.hist.<course>` | The list of finished sessions, newest 400 with their scores. Entries from older versions have no `id` and open as a score only |
| `dq.saved`, `dq.folders` | Bookmarks by question id; folders that point at them. Removing a question from a folder keeps the bookmark. Flags of an older saved session become bookmarks when it is resumed |
| `dq.quick` | The last 120 questions Quick Practice served per course and collection |
| `dq.reports` | Reports and their state: `waiting`, `failed`, `sent` |
| `dq.dmc` | The last 60 lines Agent DMC used, so they are not repeated |

- Accuracy is right answers over questions attempted. A simulation and an Understanding Check are scored on marks, with nothing for a blank.
- Two results are compared only for the same questions, chosen and marked the same way, with nothing left blank in either.
- Choices keep the bank's order unless the student turns on Shuffle options. `lockedOrder` keeps questions whose choices refer to each other ("A and B", "None of these") in their order even then. Weekly quizzes always mix choices, as before.
- `holdQuiz` lets `nav.js` ask before Back leaves a session.
- `bank.js`, loaded when first needed, draws Search, Saved Questions, Practice History and one question on its own.

Reports go to `/api/report`, which needs Vercel Blob (`BLOB_READ_WRITE_TOKEN`) and says `stored: true` only after the file is written. The app calls a report delivered on that answer alone; otherwise it stays on the device and is sent again with the same id, which the service stores once. `/api/reports` and `reports.html` are the administrators' side and need `ADMIN_KEY`.

Agent DMC: lines are in `data/comments.json`. `offDuty` holds the sharper lines; `_only` lists baseline lines that are now used in Off Duty alone. Pictures: see [companions.md](companions.md).

## Open before accounts

- The list of events to upload is described in [record.md](record.md). An import must happen once per device, with a unique import id.
- Older mixed Biochemistry sessions store records under `hb2/biochemistry`. They are kept but not shown, because that key has no semester.
- Offline: `data/study.json` must join the service worker's list at release. Breakdowns open on their own site.

## Tabs, Back and swiping

`nav.js` gives each tab its own stack of pages, with scroll place, open sections, filters and searches, in `sessionStorage` `dq.nav`. Nothing in it is a student record. The browser gets one history entry per step inside a tab and none for a change of tab, so Back always means one step back in this tab; from a tab's main page it goes to Home, and from Home it leaves the app. Tapping the lit tab returns to its main page, then to the top.

- Call `DQ.nav.go(address)` or use an ordinary `#/` link. Never set `location.hash` or call `history.pushState` elsewhere.
- Home opens other tabs' pages as a **visit** (`visit` in `nav.js`, `owner` in `app.js` says whose page it is): the owning tab lights up at the exact page, the panel it came from closes, and the tab's own screens are put aside in `visits`. Back at the first page of a visit returns to Home where it was left; reaching Home any other way ends every visit; tapping the lit tab ends its own. A visit never changes the Q Bank's saved course, collection or semester. Links from outside are never visits. `tests/home-routes.py` covers every route.
- Sheets and side panels are entries too (`over: true`), so Back closes them first. Keep small choices a page should remember in `nav.ui()`.
- An address from outside gets the page under it (`arrive`). A panel address opens its course below the panel.
- Swiping starts from a touch, not within 24 px of the edge (the phone's own Back gesture), and not on inputs, wide tables, open sheets or images. Add `data-noswipe` to anything new that uses a sideways finger.
- Pages of another class or semester show a notice and open nothing. This is a view of the app, not protection: question files are public.

## Home and Study

`forYou` in `app.js` picks the first card: the newest unfinished activity (quiz, Steeplechase or chapter), then mistakes due, then a course to start. The bell lists real cards and questions due today, nothing else. When Arena exists, `window.DQArena = { home(), challenge(courseKey, topicId) }` fills its Home card and adds "Challenge a friend" to the topic panel; until then the card says "Opening later" and the panel leaves the row out.

`study.js` lists what the reader has. `data/reading.json` (chapter titles, sections with word counts) and `data/glossary.json` (the reader's own definitions) are built from the Breakdowns repository by `python3 editor/reading.py <path to it>`; run it again when chapters change. Every chapter with a saved place short of its end is offered under Continue; the reader is opened without a section so it returns to the exact paragraph. "About N min left" is the words after the saved section at 200 a minute.

| Key | Holds |
|---|---|
| `dq.name` | First name for the greeting, optional, this device only |
| `dq.bell` | Day and count last seen, for the dot on the bell |
| `dq.marks` | Bookmarked chapters: `{ c: course key, s: chapter id, at }` |
| `dq.terms` | Ids of the last 12 glossary terms opened |
| `dq.study.<class>` | Course last chosen in Study |

## Understanding Checks, summaries and Rapid Revision

`learn.js` holds the three pages, loaded the first time one opens. The marking is the ordinary quiz (`#/<course>/check/<chapter>` starts an attempt in the slot `<course>~check.<chapter>`), so explanations, resume and records are the same code.

Content is written by hand and built by `python3 editor/learn.py <breakdowns checkout> [ref]`:
- `editor/summaries/<chapter>.md`. Each heading names the chapter sections it came from, `{from=4,5}`. The build stops if a section, glossary term or title does not exist in the chapter.
- `editor/checks.txt` picks published chapter questions and gives each an objective and a section. `editor/checks.lock.json` pins each question id to its stem, so an id never moves to another question.
- `data/learn.json` says what exists, with sizes. The reader fetches it too. A chapter that is not in it has no button anywhere.
- Run it again when a chapter changes, then `editor/reading.py`. `tests/learn.py` checks every link target.

Times: 200 words a minute for summaries. Checks add 15 seconds a question for thinking. A selection adds the unrounded times first and rounds once.

| Key | Holds |
|---|---|
| `dq.learn` | `{ "<course>/<chapter>": { done, passed, got, total, later } }`. `done` is the first completion, `passed` the first pass, `got` of `total` the latest attempt |
| `dq.events` | `[{ id, type: 'check.completed', v: 1, course, topic, got, total, passed, at }]`, one per finished attempt, only ever added to |
| `dq.sums` | Place in each summary: `{ s: section, off: share of it, at, end }` |
| `dq.revise.<class>` | The Rapid Revision session: `{ ids, at: { c, s, off }, started, seen, end }` |
| `dq.cardinbox` | Cards made in the reader. The app moves them into decks, then empties it |
| `dom-places`, `dom-last`, `dom-later`, `dom-marks`, `dom-completed` | Written by the reader: places, last chapter, checks put off, highlights and notes, chapters read. The app adds to `dom-later` and `dom-marks` only |

- Reading, doing a check, passing a check, question results and flashcard mastery are five separate records. None sets another.
- A pass is `got * 5 >= total * 4`, never a rounded percentage.
- Rewards: see [rewards.md](rewards.md). A finished attempt still fires `dq:event` on `window` and stays in `dq.events` with its own id.
- `tools.js` (terms, highlights, notes, cards from text) belongs to the Breakdowns repository. Copy it here unchanged.
- In a session every section id starts with the chapter, so no id appears twice. Highlights are saved per chapter and show in both views.
- A page opened from a chapter is marked `ext` in `nav.js`; Back from it, on screen or on the phone, returns to that chapter.

## Offline after an update

The new version saves the app itself at once and the question files a few seconds later. The fullest earlier copy is kept until all of them are saved and answers only when the network cannot. Specimen photos and topics saved for offline use belong to one version and are fetched again after an update.

## Tests

`tests/learn.py` covers checks, summaries, Rapid Revision and the way to and from the reader.


`tests/navigation.py` covers tabs, Back and swiping, `tests/study.py` Study and the topic panel, and `tests/upgrade.py [commit]` a student moving from the live version or from any commit.

`python3 tests/qbank.py [widths] [names]` covers the Q Bank from choosing to history. `node tests/progress.test.cjs` checks the review plan with a clock of its own, `node tests/reports.test.cjs` the report service with stand-in storage.

## Flashcards

See [flashcards.md](flashcards.md): pages, saved records, schedule, checks, deck files, sharing, Agent NOVA and reminders.

## Appearance and opening screen

| Key | Holds |
|---|---|
| `dq.theme` | `light` or `dark`. Absent means follow the device |
| `dq.colour` | `amethyst`, `eden`, `aurelia` or `blossom`. Absent means Classic. The student sees Violet, Emerald, Amber and Rose; the stored words stay as they were |
| `dq.text` | `large` or `larger` question text |
| `dq.motion` | `reduce` |

The themes are CSS variables at the end of `styles.css`, one light and one dark set each. The shades are proposals. `python3 tests/look.py` checks that text stays readable in every theme and mode. "Restore default look and sound" clears these keys and nothing else.

The opening screen (`#splash` in `index.html`) shows once per visit, lets taps through and leaves as soon as the first page is drawn. The app icon is the temporary DMC mark; replace the three files in `icons/` when the final logo is ready.

## Header, icons and the way back

- `topbar()` shows the DOMiNANCE wordmark on Home only. `tabHead(title)` is the title row of the other main tabs. Pages inside a tab start with `crumbs()`.
- A course opens on its topics (`topicList`), under a banner and a switch to its two question collections (`courseHead`). The earlier address `.../study` still opens the same page. A topic holds its Breakdown, questions, saved flashcards and review.
- `art.js` draws the pictures for courses and tabs. The pages work without it. A new live course needs an icon in the catalogue and a picture under the same name in `COURSE`.
- `dq.last.<year>` holds the last topic opened, `{ ck, t, title }`; Study offers to reopen it.
- `seal(icon)`, `sysIcon` and `courseSeal` draw every course, system and region icon from the `I` set. Steeplechase data still names regions with an emoji; `EMOICO` maps each one to an icon, so a new emoji needs a line there.
- `noteWayIn()` remembers which main screen opened a page, for the back arrow and the lit tab. `sessionStorage` `dq.tab` keeps the tab through a reload. An attempt stores `from`, the page to return to when a quiz is left.
- `python3 tests/navigation.py` checks the header, back arrows, lit tab, tab bar and that course rows never overlap.

## Breakdowns inside the app

Review previews come from `preview/breakdowns-in-app`, a throwaway branch that also holds a built copy of the reader. It is never merged. Pushing `feature/student-practice` makes no deployment (`git.deploymentEnabled` in `vercel.json`), which saves storage.

`vercel.json` serves the Breakdowns project at `/breakdowns/`, so both share one address and the same `dq.theme`, `dq.colour`, `dq.text` and `dq.motion` settings. A topic opens `/breakdowns/?back=<this page>#/...` in the same window and the reader's back arrow returns to `back`. The service worker leaves `/breakdowns/` alone. Release the matching Breakdowns version first: until then this address shows its earlier design.

## Questions held back

`facultyHolds` in `app.js` lists past questions whose answer waits for an academic check. A held question is left out of every pool, paper, count, search, review date, mistake list, mastery share and saved set, out of a session saved before the hold, and a card made from it earns no credit. Its text stays in the data and in `byId`, so old results still open, and no stored record is changed. Lifting a hold is taking the id off the list. `tests/qbank.py held` and `tests/bank_audit.py` check it.
