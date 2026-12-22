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
