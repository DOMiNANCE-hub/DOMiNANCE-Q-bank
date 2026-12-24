-- Undoes 0004_push.sql. Deletes phone addresses, outlooks and the record of reminders. Study, accounts and the bell stay. Stop the sender first.
begin;
drop function if exists public.dq_push, public.dq_sender;
drop table if exists dq.rang, dq.told, dq.look, dq.push cascade;
commit;
