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

## Tests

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
| `dq.colour` | `amethyst`, `eden`, `aurelia` or `blossom`. Absent means Classic |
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

`vercel.json` serves the Breakdowns project at `/breakdowns/`, so both share one address and the same `dq.theme`, `dq.colour`, `dq.text` and `dq.motion` settings. A topic opens `/breakdowns/?back=<this page>#/...` in the same window and the reader's back arrow returns to `back`. The service worker leaves `/breakdowns/` alone. Release the matching Breakdowns version first: until then this address shows its earlier design.
