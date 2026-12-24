# The server

Plain Supabase: Auth, Postgres and the REST address in front of it. No other server, no Realtime, no paid part. All tables are in the schema `dq`, which is not exposed; the app reaches them only through functions `public.dq_*` that check who asks.

## On one machine
```
export AUTH_BIN=<folder of supabase/auth> REST_BIN=<postgrest>
backend/dev/stack.sh                       # Postgres, Auth, PostgREST and a mailbox on 127.0.0.1:54331
python3 backend/bank.py > /tmp/bank.sql && psql -h 127.0.0.1 -p 54330 -U postgres -d postgres -f /tmp/bank.sql
node --test backend/test/*.test.mjs        # rules and permissions
python3 tests/online.py                    # the app itself
backend/dev/stop.sh
```

## Setting up a hosted project (needs PJ)
1. Create a project. Run the files in `supabase/migrations` in order.
2. Auth: allow the site's address and `/**` below it as redirect addresses, require confirmed email, set the shortest password to 8, switch on "secure password change". Set a mail service under SMTP: the built-in one writes only to the project's own team.
3. Optional Google sign-in: a Google OAuth client with the callback address Supabase shows. Then set `google: true`.
4. Load the questions with `bank.py`. Load a private, approved pool with `--private` to open ranked play.
5. Put the address and the publishable key in `pilot.js`.
6. The first founder is made in the database, once: `insert into dq.staff (who, role, course) select id, 'founder', '*' from auth.users where email = '...'`. Everyone else is invited in the Admin Portal (`docs/admin.md`).
7. Messages to closed phones (optional): make a VAPID key pair, put the public half in `pilot.js` (`vapid`), and run `node backend/push/sender.mjs` every 30 minutes on a trusted machine. Without `live` it only prints what it would send (`docs/notifications.md`).

Names of settings, values never in this repository: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_URL` (migrations only), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SENDER`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Only the message sender also needs `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC`, `VAPID_PRIVATE` and `VAPID_CONTACT`; keep them on the machine that runs it. Nothing else uses the service-role key.

## Going back
Empty `api` in `pilot.js`: the app is a guest app again and signed-in study stays on the phone. Database: `supabase/rollback/` undoes the migrations, newest first. It deletes the tables, so export first.

## Costs
Free plan, read on 23 December 2026: 500 MB database, 5 GB traffic a month, 50,000 active users, two projects, paused after a week without use, no backups, one day of logs. One student needs about 0.2 MB for a ten-question match, so 5 GB is about 25,000 of them a month. The paid plan starts at 25 dollars a month, is never paused and keeps daily backups for seven days. Take the paid plan, or arrange exports, before real students depend on it.
