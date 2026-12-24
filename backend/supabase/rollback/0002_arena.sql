-- Undoes 0002_arena.sql. Deletes every match, set, rating and season. Accounts and study stay.
begin;
drop function if exists dq.ms, dq.named, dq.ranked_open, dq.deal, dq.season, dq.first_division, dq.settle, dq.void, dq.begin_match, dq.tick, dq.view, dq.line, public.dq_arena, dq.board, public.dq_board, public.dq_quick, dq.conf, public.dq_match, public.dq_sets, public.dq_event, public.dq_bell cascade;
drop table if exists dq.flags, dq.standings, dq.seasons, dq.ratings, dq.queue, dq.says, dq.answers, dq.players, dq.items, dq.matches, dq.fixtures, dq.set_items, dq.sets, dq.bank cascade;
commit;
