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
| `dq.rec.<courseKey>` | `{ questionId: { n, c, ok, at, due, r } }`: times marked, times right, right last time (0 or 1), time of last answer, day the review is due, reviews passed |
| `dq.days` | `{ dayNumber: questions marked }`, in the device's own time zone |
| `dq.save.<courseKey>~review[.<topic>]` | A review session. It does not replace the ordinary saved quiz |

All existing keys keep their meaning. A saved attempt gains `logged`, the question ids already counted. An answer counts once per attempt, at marking or at the finish. A session saved by an older version has no `logged`, so its answers are counted once when it finishes.

## Rules to confirm

These are working defaults and sit in one line of `app.js` (`GAPS`, `REVIEW_MAX`, `DAY_GOAL`).

- Only missed questions are reviewed. They come back after 1 day, then 3, then 7. Three passes on their due days clear them. A miss starts again.
- Answering again before the due day changes nothing in the schedule.
- A review holds at most 20 questions, oldest first.
- A study day needs five answers.
- "Right last time" uses the latest answer to each question. A topic is listed to work on after five answers with under 60% right.
- This is personal revision. It gives no points and does not claim mastery.

## Open before accounts

- `dq.rec` holds totals, not a list of events. Importing it to an account should happen once per device, with a unique import id. A shared event format (attempt id, event id, question id, result, time) must be agreed before any upload code is written.
- Older mixed Biochemistry sessions store records under `hb2/biochemistry`. They are kept but not shown, because that key has no semester.
- Offline: `data/study.json` must join the service worker's list at release. Breakdowns open on their own site.

## Tabs, Back and swiping

`nav.js` gives each tab its own stack of pages, with scroll place, open sections, filters and searches, in `sessionStorage` `dq.nav`. Nothing in it is a student record. The browser gets one history entry per step inside a tab and none for a change of tab, so Back always means one step back in this tab; from a tab's main page it goes to Home, and from Home it leaves the app. Tapping the lit tab returns to its main page, then to the top.

- Call `DQ.nav.go(address)` or use an ordinary `#/` link. Never set `location.hash` or call `history.pushState` elsewhere.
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
- Rewards: a finished attempt fires `dq:event` on `window` and stays in `dq.events` with its own id. No points are given anywhere. A rewards system should credit each id once.
- `tools.js` (terms, highlights, notes, cards from text) belongs to the Breakdowns repository. Copy it here unchanged.
- In a session every section id starts with the chapter, so no id appears twice. Highlights are saved per chapter and show in both views.
- A page opened from a chapter is marked `ext` in `nav.js`; Back from it, on screen or on the phone, returns to that chapter.

## Offline after an update

The new version saves the app itself at once and the question files a few seconds later. The fullest earlier copy is kept until all of them are saved and answers only when the network cannot. Specimen photos and topics saved for offline use belong to one version and are fetched again after an update.

## Tests

`tests/learn.py` covers checks, summaries, Rapid Revision and the way to and from the reader.


`tests/navigation.py` covers tabs, Back and swiping, `tests/study.py` Study and the topic panel, and `tests/upgrade.py [commit]` a student moving from the live version or from any commit.

`node tests/progress.test.cjs` and `python3 tests/study.py`.

## Flashcards

`cards.js`, loaded the first time Flashcards opens or a question is saved as a card. Tests: `node tests/cards.test.cjs`, `python3 tests/cards.py`.

| Key | Holds |
|---|---|
| `dq.cards` | Decks and card content. A saved question keeps its choices and its question id |
| `dq.cardrec` | Per card: step, due day, last day scheduled, last five marks, days a check was passed |
| `dq.carddays` | Cards reviewed per day |

Content and progress are separate so a deck can later be shared without anyone's progress.

Smart Review
- Gaps are 1, 3, 7, 16 and 35 days. Nailed it moves a card one step on, Almost keeps its gap, Missed it returns to the start and is due tomorrow. A missed card is also shown once more in the same session.
- Only the first mark each day moves a card.
- Saved questions are answered with their choices. A card whose back is five words or fewer is checked by typing once it has been reviewed well before. Longer answers are marked by the student.

Status
- New: never reviewed. Getting There: reviewed.
- Locked In: a check DOMiNANCE marked was passed on three separate days. Tapping Nailed it never locks a card, so a card with a long written answer stays at Getting There.
- Tricky Ones: missed in two of the last three reviews. This also clears the passed checks.

Free Practice changes no dates or statuses. The gaps, the typed check rule and the Tricky Ones rule are defaults that the owner has not confirmed. A study day is five questions or five flashcards. Only single-answer text questions can be saved as cards; pictures, maths, typed answers and statement sets cannot. Sharing decks needs a server and is not built.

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
