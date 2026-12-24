# Accounts, guests and sync

Files: `pilot.js` (storage of each owner), `acct-core.js` (sign-in and sync, no screens), `account.js` (screens), `backend/supabase/migrations/0001_accounts.sql` (tables, rules, functions). Tests: `backend/test/accounts.test.mjs`, `tests/online.py`.

## Switching it on
`window.DQCONF` in `pilot.js` is empty, so the app has no accounts and no Arena and works as a guest app. Fill `api` and `key` (the project address and its publishable key, both public by design) to switch accounts on. Each part has its own switch: `google email arena ranked seasons custom events share`. A part that is off is not shown.

## Storage
Everything the app or the reader saves goes under `p1.<owner>|name`. The owner is `guest` or the account id. Records from before the pilot (`dq.*`, `dom-*`) are neither read, changed nor deleted. Pictures and saved decks have one database for each owner. `pilot.js` must load before any other script, also in the reader.

## Guests
Guests study everything, without limit. After the first finished session they are asked once whether to save it with an account. A new account takes the guest's study with it. Signing in to an existing account asks first whose study it is. The guest's copy is removed only after the server has confirmed every piece.

## Sync
Study is a list of events, each with its own id. The server keeps one row for each account and id, so a repeat after a lost answer changes nothing, and XP is counted from the events on every device. Goals, cards and settings are documents with a revision number. When two devices changed the same one, the newer is used and the student is shown both. A deleted item leaves a marker, so an old device cannot bring it back. Every request says which account it belongs to; the server refuses it if the session is another one.

## Sessions
Passwords, links, sessions and recovery are handled by Supabase Auth. A new password ends the other sessions. Signing out sends what is waiting, then removes the account's study from the phone; what could not be sent stays there, hidden, until the same account signs in.

## What is kept, and for how long
| What | Why | Until |
|---|---|---|
| Email address, password hash or Google id | Sign-in | The account is deleted |
| Display name, username, class, optional photo without its metadata | Profile and Arena | Changed or deleted by the student |
| Study events, cards, goals, settings | Sync | The account is deleted |
| Matches | Results of everyone who played | The student's part goes with the account. Others see "Deleted player" |
| Reports about a student | Safety | Kept without the reporter if that account is deleted |
| Attempt counters | Limits against abuse | One day |

Index number, phone number and institutional address are never asked for. "Download my data" gives everything as one file. Deleting asks for the password or a fresh sign-in, and the word DELETE; it removes the rows at once. Backups made by the host, if a paid plan is chosen, keep them for up to seven days more.

## The semester question
`data/academic.json` holds confirmed dates: `{ id, kind: "semester" | "year", title, semester, years, starts }`. It is empty until the dates are confirmed, and then the app asks once at each start date.
