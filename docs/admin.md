# Admin Portal

`admin.html`, `admin.js`, `admin.css`, `csv.js`; rules in `backend/supabase/migrations/0003_staff.sql`. The page holds no rights of its own: every function checks the role and the course of the person asking, and writes an audit line. Without a service address the page only says that it is not connected.

## Roles

founder, admin, lead (Academic Lead), creator, reviewer, moderator, analyst. Each is given for everything (`*`), a class (`hb2`) or a course (`hb2/physiology`). Nobody approves their own work, whatever roles they hold. Founders can withdraw an item at once.

## From report to corrected phone

1. A student reports an item. The report carries the item, the version, the page and the app version, and no name (`dq_report`). "Incorrect answer" and "Incorrect information" are urgent.
2. A creator opens the item from the report, changes it, and sends it to review. The student's own app is beside the editor as a preview.
3. Someone else approves or returns it. A founder, admin or lead publishes it.
4. Phones ask for changes when they open, return or reconnect (`dq_feed`, `pub.js`). Withdrawals are applied first. The correction is kept on the phone and works without a connection.
5. The student sees the state and the reply under Help and support, Question reports.

A changed key never changes a mark that was given. It makes an impact entry that says how many attempts and students it touches, and a person decides.

## Limits

- A new Breakdown, specimen or sign is not made here: only questions and cards. A Breakdown correction replaces exact words.
- Returning a question to its original wording leaves it out of Arena until the bank is loaded again.
- A reviewed card deck does not exist yet, so card correction has only been tested with cards made in the portal.
- Reports sent before an account service exists go to the older `/api/report` inbox.

Tests: `backend/test/staff.test.mjs`, `tests/admin.py`, `tests/release.py`.
