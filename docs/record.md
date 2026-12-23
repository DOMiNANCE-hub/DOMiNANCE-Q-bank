# The study record

`pg-core.js` (`window.DQP`) keeps one list of what a student really did. Mastery, statistics, XP, streaks, achievements, goals and Rewind are worked out from that list in time order. An event that arrives twice changes nothing, and a late one corrects what was decided without it. `progress.js`, `recap.js`, `rewards.js` and `profile.js` only show it.

| Key | What it holds |
|---|---|
| `dq.ev.<YYYY-MM>` | The events of one month, packed as rows of numbers with one shared list of words |
| `dq.pg` | Version, the day this record began, and what was moved from older records |
| `dq.pgbase` | The state up to a date, once old months have been folded into it to save space |
| `dq.goals`, `dq.mission` | Daily targets and days; the one mission taken on |
| `dq.rewind`, `dq.rewindset` | Finished recaps, which were opened; how often, look and what the picture shows |
| `dq.lvl` | The last level and achievements the student was told about |
| `dq.me`, `dq.photo` | Profile fields and a 256 px picture without camera data |
| `dq.notes`, `dq.noteset` | What was read or dismissed in the bell; groups turned off |

The kinds of event and their fields are listed at the top of `pg-core.js`.

- **Older progress stays where it was.** `dq.rec.*`, `dq.days`, `dq.att.*`, `dq.cardrec` and `dq.learn` are still written and read. At the first opening `begin()` copies them into the list once, marked `OLD`: they count for mastery, coverage and study days, never for XP. Going back to an earlier version of the app therefore loses nothing it knew.
- **One write.** `record(list, changes)` commits the events and the older records together through the journal of `fc-core.js`. If the phone stops half way, the same save is finished at the next start. If there is room only for the older records, they are saved and the events are tried again.
- **Mastery.** Unseen, Struggling, Learning, Mastered. Three right answers in a row on three different days master a question. A miss takes Mastered back to Learning and anything else to Struggling. After 21 days a mastered question may be offered again, but it stays mastered.
- **Smart Practice** aims for 40% struggling, 30% learning, 20% unseen and 10% mastered questions that are due again, and fills a shortage from the others without repeats.
- A recap is made once and kept. It waits when a subject the student used could not be loaded.

Tests: `node tests/record.test.cjs` (rules, moving old progress, interruption, time zones), `python3 tests/record.py [widths] [parts]` (the pages).
