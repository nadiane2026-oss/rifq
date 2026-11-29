-- RIFQ · Migration 3 · Friendly weekly ranking for groups
-- Religion and character categories are NEVER ranked (product rule, PRD §2.4).
-- Groups can turn ranking off. Only "done / due" counts are shared, never amounts or notes.

alter table public.workspaces add column rankings_enabled boolean not null default true;

create or replace function public.update_group(p_ws uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin']::public.member_role[]) then raise exception 'not_allowed'; end if;
  update public.workspaces set
    name = coalesce(nullif(btrim(p->>'name'), ''), name),
    description = case when p ? 'description' then nullif(btrim(coalesce(p->>'description', '')), '') else description end,
    emoji = case when p ? 'emoji' then nullif(p->>'emoji', '') else emoji end,
    correction_window_days = coalesce((p->>'correction_window_days')::smallint, correction_window_days),
    rankings_enabled = coalesce((p->>'rankings_enabled')::boolean, rankings_enabled)
  where id = p_ws and type <> 'personal';
end $$;

-- Per member: due periods vs. done periods in [p_from, p_to] for rankable activities.
-- Rest / excused / paused periods are excluded from "due" (no penalty).
-- A period still open today counts only once it is done.
create function public.group_leaderboard(p_ws uuid, p_from date, p_to date)
returns table (user_id uuid, display_name text, avatar_emoji text, is_me boolean, done int, due int)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then raise exception 'not_allowed'; end if;
  if not (select rankings_enabled from public.workspaces where id = p_ws) then raise exception 'not_allowed'; end if;
  if p_to < p_from or p_to - p_from > 31 then raise exception 'invalid_input'; end if;
  return query
    with occ as (
      select o.user_id, o.id, o.period_end, o.override, c.status
        from public.occurrences o
        join public.activities a on a.id = o.activity_id
        left join public.completions c on c.occurrence_id = o.id
       where a.workspace_id = p_ws and a.status = 'active'
         and a.category not in ('religion', 'character')
         and o.period_start between p_from and p_to
         and o.period_start <= private.today_for(o.user_id)
    )
    select m.user_id, p.display_name, p.avatar_emoji, m.user_id = u,
           count(*) filter (where occ.status = 'done')::int,
           count(*) filter (where occ.id is not null and occ.override is null
                              and (occ.status = 'done' or occ.period_end < private.today_for(m.user_id)))::int
      from public.workspace_members m
      join public.profiles p on p.id = m.user_id
      left join occ on occ.user_id = m.user_id
     where m.workspace_id = p_ws
     group by m.user_id, p.display_name, p.avatar_emoji;
end $$;

revoke execute on function public.group_leaderboard(uuid, date, date) from public, anon;
grant execute on function public.group_leaderboard(uuid, date, date) to authenticated;
