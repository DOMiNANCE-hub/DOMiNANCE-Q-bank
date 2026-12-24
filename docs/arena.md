# Arena

Files: `arena.js`, `arena.css`, `qr.js` (screens), `backend/supabase/migrations/0002_arena.sql` (everything that decides). Tests: `backend/test/arena.test.mjs`, `backend/test/load.mjs`, `tests/online.py`.

## Who decides
The server keeps the time, the questions, the first answer and the points. A phone asks `dq_match('state')` every one to two seconds and draws the reply. It gets one question at a time and no key before the question closes. Nobody runs a clock on the server: whoever asks first after a deadline moves the match on, under a lock, so a match advances and settles once. There are no computer opponents. If nobody is found in 20 seconds the student is told so.

## Rules (table `dq.settings`, no release needed to change them)
Right +100, speed up to +20 (`floor(20 × time left / time given)`), wrong 0 or −25 in ranked matches and where the host chose it, skip and no answer 0. Recall 15 s, conceptual 25 s, clinical 40 s, calculation 60 s. Away for 15 seconds in a duel loses it; if nobody heard from the server for 60 seconds the match is void and no rating changes. Study XP: 2 for a match of five or more official questions in which at least half were answered, at most 10 in one Accra day. Rating: Elo from 1000, K 32, scale 400, five placements, at most three rated matches a day between the same two students. Seasons: 28 days; the best and lowest fifth move one league if at least ten students played five ranked matches.

## Ranked play and the public question bank
All questions of the app can be downloaded by anyone, with answers. Matches made from them are casual. Ranked play uses only questions marked `open = false`: approved, and never in the app or this repository. It switches itself off for a class with fewer than 20 of them. Today there are none, so ranked play is off.

## A student's own questions
Written in the app or imported from a CSV file (`data/questions-template.csv`). Everything is treated as text. Exports put a quote before anything a spreadsheet would run. Sets are private, are played only with the owner, and never change a rating, XP or honours. Sending a set for review needs consent. Approval gives the Contributor honour and does not copy the questions anywhere.

## Load
`node backend/test/load.mjs 100` plays a full room with real accounts. On the 4-core test machine a full room of 100 made 65 requests a second without one failure: half answered within 6 ms, 95 % within 18 ms, and each student received 99 KB for five questions. Real distances and a small hosted database will be slower, so measure again there before an event.

## Not built, and not shown
Teams, projector, spectators, matches across classes, AI import, passkeys.
