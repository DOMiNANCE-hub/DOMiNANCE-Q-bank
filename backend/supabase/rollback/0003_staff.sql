-- Undoes 0003_staff.sql. Deletes staff roles, reports, drafts, published corrections, announcements, switches and the audit record.
-- Phones keep the corrections they already have until they next reach a service. Accounts, study and the Arena stay. Export the tables first.
begin;
drop trigger if exists role_follows on dq.staff;
update dq.people set role = 'student' where role <> 'student';
drop function if exists public.dq_staff, public.dq_feed, public.dq_report, public.dq_report_state, dq.role_follows, dq.can, dq.some, dq.log, dq.nm, dq.bad_body, dq.caller, dq.put_out, dq.version_card cascade;
drop table if exists dq.impacts, dq.notes, dq.versions, dq.content, dq.feedback, dq.news, dq.switches, dq.audit, dq.staff cascade;
drop sequence if exists dq.pub_seq;
commit;
