# Notifications

- `notify-core.js`: what may be said and when, without a screen. At most two a day, two hours apart, none in quiet hours, none while paused, none without real work behind it. After some days away: day 3, 7, 14 and 28, then silence.
- `alerts.js`: settings, the one question on Home after real study, and sign-up of the device.
- `profile.js`: the bell. Today, Yesterday, Earlier.
- `sw.js`: shows a message and opens the page it is about. An ended live challenge says so and opens Arena.
- `backend/supabase/migrations/0004_push.sql`, `backend/push/`: messages while the app is closed, for signed-in students who said yes.

Home asks one kind of question a day in total (`mayAsk`): account, pictures, reminders or installation.

On an iPhone messages work only in the installed app. A guest is reminded only while the app is open somewhere, and the settings say so.

The sender is a dry run unless it is started with `live`. A phone that no longer exists is forgotten after the push service says so. No message has ever been sent to a real phone.

Tests: `backend/test/push.test.mjs` (including the published example of the encryption standard), `tests/alerts.py`.
