# Private practice sync · isolated prototype

This folder is independent of the static Q Bank. Nothing imports it on page load. Running these tests creates no account, deployment, paid resource or network request to a backend. The proposed provider is Supabase. No hosted service is configured here.

## Check locally

Use Node 24 from this directory.

```sh
npm ci --ignore-scripts
npm test
```

The tests run the SQL in PostgreSQL via PGlite, with mock database roles and identity claims, the Supabase JS v2 client with simulated HTTP, and a test IndexedDB implementation. They cover account isolation, guest consent, old saves, sign-out, interrupted requests, stale edits and separate session slots. This is independent of the app UI and does not prove hosted Auth, email delivery, PostgREST, multi-tab timing, capacity, offline startup or iPhone compatibility.

## Integration contract

1. Keep guest study available. Use a dedicated client with only the project's publishable key. Never expose privileged keys or insert account data into the service worker cache. Configure an email code template and an external mail service in a separate test project before a student pilot. Leave dq_private outside exposed schemas. Run progress.sql once in an empty test project with the standard auth roles. Recheck row isolation using two real test accounts.
2. Initialise `const api = accounts(client, await openOutbox())`. Use `api.requestCode(email)` then `const student = await api.verifyCode(email, code)`. After reload use `api.bind()` only with a verified session. Reset the display and discard old handlers on account changes. Use `api.signOut()` for local sign-out and `api.dispose()` at teardown.
3. A slot is the suffix after dq.save. Examples include hb2/physiology, hb2/biochemistry.sem1, hb1.sem1/medical-genetics~gen-quiz-1, hb1.sem1/medical-genetics~exam and hb2/physiology~review.grp-cv-cycle. Keep the base course history separate from named slots. A snapshot contains one active attempt or null and up to 30 history entries. Named slots have empty history. To clear an attempt save a new revision with a null attempt. Never drop the revision. Check IDs and options against the installed bank before resuming, render imported strings as text and retain the local copy on error.
4. Confirm that the guest data belongs to this student. Offer `student.importGuest(slot, localStorage, true)` only for explicitly chosen slots. Never scan or upload arbitrary storage. The source is unchanged, and repeats with identical data do not add history. Before shared-device rollout implement a local, account-scoped import receipt and a clear choice about removing an imported guest copy. Do not expose private snapshots through unscoped guest keys.
5. Call `student.read(slot)` to get the revision and snapshot. Save locally first. Call `student.stage(slot, snapshot, revision)` and keep the returned pending ID. Update a pending edit only by passing its exact ID as the fourth argument. Serialise saves per slot. Call `student.flush(slot)` when online and after reconnect. Keep the outbox after a network failure. A refresh outcome means another caller changed the queue. Reload before editing again. IndexedDB here is an account-scoped retry queue, not a permanent offline database. It is visible to anyone with browser storage access. Warn about pending edits before sign-out.
6. A conflict returns the remote revision and local pending snapshot. Show both attempts, dates and scores. Let the student explicitly pick `student.keepCloud(slot, pending.id, revision)` or `student.keepLocal(slot, pending.id, revision)`. Both apply to the whole slot. Do not resolve automatically by comparing device clocks. Preserve both copies for inspection if the catalogue changed. Quota errors must keep the existing local save and show an unsynced state.

## Progress beyond practice

Proposed event fields for review before UI integration are eventId, attemptId, courseKey, slot, questionId, result and answeredAt. Generate a UUID for a new attempt once, store it on the attempt and generate one event ID per newly marked question. Persist that same event ID on retries. Legacy attempts fall back to their start timestamp within their account and slot. Retain logged markers to prevent double credit. The event store should enforce unique account/event and account/attempt/question keys. It must take the account from the authenticated session.

The current dq.rec, dq.days, dq.miss, deck, card scheduling and Steeplechase records stay on the device. Old aggregate counters require an explicit one-time import with a durable device/import identifier. Never reconstruct individual marks from those counters. Flashcard content and retrieval events need separate permissions. Device progress, self-ratings and personal quiz snapshots cannot award Arena points. Ranked play requires independent server-side checks.

Before enabling sync, test recovery from a dropped connection during a timed quiz, storage limits, sign-out on a shared phone, stale tabs, deletion, a service worker upgrade and an older offline client. Verify actual project limits and backup restoration. To disable a pilot, stop loading the integration, retain guest access and keep unsent edits available. Do not drop tables as a rollback.
