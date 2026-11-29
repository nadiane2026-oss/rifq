-- RIFQ · Migration 2 · Domain logic: scheduling engine, tracking, groups, social, account
-- Every public function is SECURITY DEFINER and re-checks authorization explicitly.
-- Errors are raised as short keys (e.g. 'not_allowed') that the app translates.

-- ───────────────────────── Utilities ─────────────────────────
create function private.uid() returns uuid
language plpgsql stable set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'not_authenticated'; end if;
  return u;
end $$;

create function private.today_for(p_user uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce((select timezone from public.profiles where id = p_user), 'UTC'))::date;
$$;

create function private.rate_limit(p_bucket text, p_max int, p_window interval) returns void
language plpgsql security definer set search_path = '' as $$
declare
  secs double precision := extract(epoch from p_window);
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / secs) * secs);
  c int;
begin
  insert into private.rate_limits(bucket, window_start, count) values (p_bucket, w, 1)
  on conflict (bucket, window_start) do update set count = private.rate_limits.count + 1
  returning count into c;
  if c > p_max then raise exception 'rate_limited'; end if;
end $$;

create function private.gen_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 symbols, no 0/O/1/I
  b bytea := extensions.gen_random_bytes(8);
  s text := '';
begin
  for i in 0..7 loop s := s || substr(alphabet, (get_byte(b, i) % 32) + 1, 1); end loop;
  return s;
end $$;

create function private.has_role(p_ws uuid, p_user uuid, p_roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members
                 where workspace_id = p_ws and user_id = p_user and role = any (p_roles));
$$;

create function private.audit(p_actor uuid, p_ws uuid, p_action text, p_target uuid, p_meta jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs(actor_id, workspace_id, action, target_id, metadata)
  values (p_actor, p_ws, p_action, p_target, coalesce(p_meta, '{}'));
$$;

-- ───────────────────────── Profile validation & signup ─────────────────────────
create function private.profiles_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone';
  end if;
  new.display_name := btrim(new.display_name);
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_before_write before insert or update on public.profiles
  for each row execute function private.profiles_before_write();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}');
  tz text := coalesce(meta->>'timezone', 'Africa/Algiers');
  loc text := coalesce(meta->>'locale', 'ar');
  nm text := left(btrim(coalesce(nullif(meta->>'display_name', ''), split_part(new.email, '@', 1), 'RIFQ')), 60);
  ws uuid;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = tz) then tz := 'UTC'; end if;
  if loc not in ('ar','en','fr') then loc := 'ar'; end if;
  if nm = '' then nm := 'RIFQ'; end if;
  insert into public.profiles(id, display_name, locale, timezone, adult_attested_at)
  values (new.id, nm, loc, tz, case when (meta->>'adult') = 'true' then now() end);
  insert into public.workspaces(type, name, owner_id) values ('personal', 'Personal', new.id)
  returning id into ws;
  insert into public.workspace_members(workspace_id, user_id, role) values (ws, new.id, 'owner');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────── Scheduling engine ─────────────────────────
create function private.pause_override(a public.activity_assignments, d date)
returns public.occurrence_override language sql immutable set search_path = '' as $$
  select case when a.paused_from is not null and d >= a.paused_from
                   and (a.paused_until is null or d <= a.paused_until)
              then 'paused'::public.occurrence_override end;
$$;

create function private.put_occurrence(a public.activity_assignments, act public.activities,
                                       ps date, pe date, tc smallint)
returns void language sql security definer set search_path = '' as $$
  insert into public.occurrences(assignment_id, activity_id, user_id, period_start, period_end,
                                 target, target_count, override)
  values (a.id, act.id, a.user_id, ps, pe, act.target, tc, private.pause_override(a, ps))
  on conflict (assignment_id, period_start) do nothing;
$$;

-- Generates occurrences for one assignment up to p_through (inclusive).
-- Idempotent: re-running never duplicates (UNIQUE + ON CONFLICT DO NOTHING).
-- Floating time zone: periods are local dates in the MEMBER's time zone.
create function private.materialize(p_assignment uuid, p_through date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.activity_assignments; act public.activities;
  tz text; wstart int; k text;
  from_d date; to_d date; d date; wk date; m date; dom int; last_dom int;
begin
  select * into a from public.activity_assignments where id = p_assignment for update;
  if not found then return; end if;
  select * into act from public.activities where id = a.activity_id;
  if act.status = 'archived' then return; end if;
  select timezone, week_start into tz, wstart from public.profiles where id = a.user_id;

  from_d := act.start_date;
  if a.user_id <> act.owner_id then  -- later joiners start on the day they joined
    from_d := greatest(from_d, (a.joined_at at time zone tz)::date);
  end if;
  if a.materialized_through is not null then from_d := greatest(from_d, a.materialized_through + 1); end if;
  from_d := greatest(from_d, p_through - 400);
  to_d := least(p_through, coalesce(act.end_date, p_through));
  if from_d > to_d then return; end if;

  k := act.rule->>'kind';
  if k = 'once' then
    if act.start_date between from_d and to_d then
      perform private.put_occurrence(a, act, act.start_date, act.start_date, null);
    end if;
  elsif k = 'times_per_week' then
    wk := from_d - ((extract(dow from from_d)::int - wstart + 7) % 7);
    while wk <= to_d loop
      perform private.put_occurrence(a, act, wk, wk + 6, (act.rule->>'count')::smallint);
      wk := wk + 7;
    end loop;
  elsif k = 'monthly' then
    m := date_trunc('month', from_d)::date;
    dom := (act.rule->>'day')::int;
    while m <= to_d loop
      last_dom := extract(day from (m + interval '1 month' - interval '1 day'))::int;
      d := m + (least(dom, last_dom) - 1);
      if d between from_d and to_d then perform private.put_occurrence(a, act, d, d, null); end if;
      m := (m + interval '1 month')::date;
    end loop;
  else
    d := from_d;
    while d <= to_d loop
      if k = 'daily'
         or (k = 'weekdays' and (act.rule->'days') @> to_jsonb(extract(dow from d)::int))
         or (k = 'every_n_days' and (d - act.start_date) % (act.rule->>'n')::int = 0) then
        perform private.put_occurrence(a, act, d, d, null);
      end if;
      d := d + 1;
    end loop;
  end if;

  update public.activity_assignments set materialized_through = to_d where id = a.id;
end $$;

-- Rebuilds the future (from each member's today) after a schedule change.
-- Past periods and anything already completed are never touched.
create function private.rebuild_future(p_activity uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; t date;
begin
  for r in select id, user_id from public.activity_assignments where activity_id = p_activity loop
    t := private.today_for(r.user_id);
    delete from public.occurrences o
     where o.assignment_id = r.id and o.period_start >= t
       and not exists (select 1 from public.completions c where c.occurrence_id = o.id);
    update public.activity_assignments set materialized_through = t - 1 where id = r.id;
    perform private.materialize(r.id, t + 14);
  end loop;
end $$;

create function public.ensure_my_occurrences() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); t date := private.today_for(u); r record;
begin
  for r in select aa.id from public.activity_assignments aa
           join public.activities ac on ac.id = aa.activity_id
           where aa.user_id = u and ac.status = 'active'
             and (aa.materialized_through is null or aa.materialized_through < t + 14) loop
    perform private.materialize(r.id, t + 14);
  end loop;
end $$;

-- ───────────────────────── Activities ─────────────────────────
create function public.create_activity(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.uid(); ws public.workspaces; new_id uuid; r record; all_members boolean;
begin
  select * into ws from public.workspaces where id = (p->>'workspace_id')::uuid and archived_at is null;
  if not found or not private.has_role(ws.id, u, array['owner','admin','member']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  perform private.rate_limit('activity:' || u, 100, interval '1 day');
  all_members := ws.type <> 'personal' and coalesce((p->>'for_all_members')::boolean, false);

  insert into public.activities(workspace_id, owner_id, template_key, category, name, description, icon, type,
                                target, unit, target_time, checklist, rule, start_date, end_date, for_all_members)
  values (ws.id, u, nullif(p->>'template_key', ''), coalesce(p->>'category', 'custom'),
          btrim(p->>'name'), nullif(btrim(coalesce(p->>'description', '')), ''),
          coalesce(nullif(p->>'icon', ''), '✨'), (p->>'type')::public.activity_type,
          nullif(p->>'target', '')::numeric, nullif(btrim(coalesce(p->>'unit', '')), ''),
          nullif(p->>'target_time', '')::time, coalesce(p->'checklist', '[]'::jsonb), p->'rule',
          coalesce(nullif(p->>'start_date', '')::date, private.today_for(u)),
          nullif(p->>'end_date', '')::date, all_members)
  returning id into new_id;

  insert into public.activity_assignments(activity_id, user_id, share_level)
  values (new_id, u, coalesce(nullif(p->>'share_level', ''), 'status_only')::public.share_level);
  if all_members then
    insert into public.activity_assignments(activity_id, user_id)
    select new_id, m.user_id from public.workspace_members m
     where m.workspace_id = ws.id and m.user_id <> u
    on conflict do nothing;
  end if;
  for r in select id, user_id from public.activity_assignments where activity_id = new_id loop
    perform private.materialize(r.id, private.today_for(r.user_id) + 14);
  end loop;
  if ws.type <> 'personal' then
    insert into public.feed_items(workspace_id, actor_id, kind, activity_id)
    values (ws.id, u, 'activity_created', new_id);
  end if;
  return new_id;
end $$;

create function public.update_activity(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); old public.activities; nw public.activities;
begin
  select * into old from public.activities where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if not (old.owner_id = u or private.has_role(old.workspace_id, u, array['owner','admin']::public.member_role[])) then
    raise exception 'not_allowed';
  end if;
  update public.activities set
    name        = coalesce(nullif(btrim(p->>'name'), ''), name),
    description = case when p ? 'description' then nullif(btrim(coalesce(p->>'description', '')), '') else description end,
    icon        = coalesce(nullif(p->>'icon', ''), icon),
    category    = coalesce(nullif(p->>'category', ''), category),
    target      = case when p ? 'target' then nullif(p->>'target', '')::numeric else target end,
    unit        = case when p ? 'unit' then nullif(btrim(coalesce(p->>'unit', '')), '') else unit end,
    target_time = case when p ? 'target_time' then nullif(p->>'target_time', '')::time else target_time end,
    checklist   = coalesce(p->'checklist', checklist),
    rule        = coalesce(p->'rule', rule),
    end_date    = case when p ? 'end_date' then nullif(p->>'end_date', '')::date else end_date end,
    updated_at  = now()
  where id = p_id returning * into nw;
  if nw.rule is distinct from old.rule or nw.target is distinct from old.target
     or nw.end_date is distinct from old.end_date then
    perform private.rebuild_future(p_id);
  end if;
end $$;

create function public.set_activity_archived(p_id uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); act public.activities;
begin
  select * into act from public.activities where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if not (act.owner_id = u or private.has_role(act.workspace_id, u, array['owner','admin']::public.member_role[])) then
    raise exception 'not_allowed';
  end if;
  update public.activities set status = case when p_archived then 'archived' else 'active' end::public.activity_status,
         updated_at = now() where id = p_id;
  if p_archived then
    delete from public.occurrences o where o.activity_id = p_id
       and o.period_start > private.today_for(o.user_id)
       and not exists (select 1 from public.completions c where c.occurrence_id = o.id);
  else
    perform private.rebuild_future(p_id);
  end if;
end $$;

create function public.delete_activity(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); act public.activities;
begin
  select * into act from public.activities where id = p_id;
  if not found then raise exception 'not_found'; end if;
  if not (act.owner_id = u or private.has_role(act.workspace_id, u, array['owner','admin']::public.member_role[])) then
    raise exception 'not_allowed';
  end if;
  perform private.audit(u, act.workspace_id, 'activity.delete', p_id, jsonb_build_object('name', act.name));
  delete from public.activities where id = p_id;
end $$;

create function public.join_activity(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); act public.activities; aid uuid;
begin
  select * into act from public.activities where id = p_id and status = 'active';
  if not found or not private.has_role(act.workspace_id, u, array['owner','admin','member']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  insert into public.activity_assignments(activity_id, user_id) values (p_id, u)
  on conflict (activity_id, user_id) do nothing returning id into aid;
  if aid is not null then perform private.materialize(aid, private.today_for(u) + 14); end if;
end $$;

create function public.leave_activity(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  delete from public.activity_assignments where activity_id = p_id and user_id = u;
end $$;

create function public.set_share_level(p_activity uuid, p_level public.share_level) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.activity_assignments set share_level = p_level
   where activity_id = p_activity and user_id = private.uid();
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.pause_activity(p_activity uuid, p_from date, p_until date) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); a public.activity_assignments;
begin
  if p_from is null or (p_until is not null and p_until < p_from) then raise exception 'invalid_input'; end if;
  update public.activity_assignments set paused_from = p_from, paused_until = p_until
   where activity_id = p_activity and user_id = u returning * into a;
  if not found then raise exception 'not_found'; end if;
  update public.occurrences o set override = 'paused'
   where o.assignment_id = a.id and o.period_start >= p_from
     and (p_until is null or o.period_start <= p_until) and o.override is null
     and not exists (select 1 from public.completions c where c.occurrence_id = o.id);
end $$;

create function public.resume_activity(p_activity uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); t date := private.today_for(u); a public.activity_assignments;
begin
  select * into a from public.activity_assignments where activity_id = p_activity and user_id = u for update;
  if not found then raise exception 'not_found'; end if;
  if a.paused_from is not null and a.paused_from < t then
    update public.activity_assignments set paused_until = t - 1 where id = a.id;
  else
    update public.activity_assignments set paused_from = null, paused_until = null where id = a.id;
  end if;
  update public.occurrences set override = null
   where assignment_id = a.id and override = 'paused' and period_start >= t;
end $$;

-- ───────────────────────── Tracking ─────────────────────────
-- The ONLY way a completion is created. The user must act; nothing is auto-completed.
-- Binary/time_target: p_done. Measured types: p_value (absolute) or p_delta.
-- Checklist: p_checked (array of item indexes). Weekly quota: value = times done.
create function public.log_completion(p_occurrence uuid, p_done boolean default null,
    p_value numeric default null, p_delta numeric default null,
    p_checked jsonb default null, p_note text default null)
returns public.completions
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.uid(); o public.occurrences; act public.activities; ws public.workspaces;
  cur public.completions; res public.completions; t date;
  v numeric; tgt numeric; st public.completion_status; chk jsonb; n int;
begin
  select * into o from public.occurrences where id = p_occurrence for update;
  if not found or o.user_id <> u then raise exception 'not_allowed'; end if;
  select * into act from public.activities where id = o.activity_id;
  select * into ws from public.workspaces where id = act.workspace_id;
  t := private.today_for(u);
  if o.period_start > t then raise exception 'future_occurrence'; end if;
  if ws.type <> 'personal' and t - o.period_end > ws.correction_window_days then
    raise exception 'outside_window';
  end if;
  perform private.rate_limit('log:' || u, 600, interval '10 minutes');
  select * into cur from public.completions where occurrence_id = o.id;

  chk := coalesce(cur.checked, '[]'::jsonb);
  if o.target_count is not null then              -- "N times per week"
    tgt := o.target_count;
    v := coalesce(p_value, coalesce(cur.value, 0) + coalesce(p_delta, case when p_done then 1 else 0 end));
  elsif act.type in ('binary', 'time_target') then
    tgt := 1;
    v := case when coalesce(p_done, cur.id is null) then 1 else 0 end;
  elsif act.type = 'checklist' then
    chk := coalesce(p_checked, chk);
    if jsonb_typeof(chk) <> 'array' then raise exception 'invalid_input'; end if;
    n := jsonb_array_length(act.checklist);
    select coalesce(jsonb_agg(distinct x order by x), '[]'::jsonb) into chk
      from (select (e::text)::int x from jsonb_array_elements(chk) e
            where e::text ~ '^[0-9]{1,2}$' and (e::text)::int < n) s;
    tgt := n; v := jsonb_array_length(chk);
  else
    tgt := o.target;
    v := coalesce(p_value, coalesce(cur.value, 0) + coalesce(p_delta, 0));
  end if;
  v := greatest(0, v);

  if v = 0 and (p_note is null or p_note = '') then
    delete from public.completions where occurrence_id = o.id;
    return null;
  end if;
  st := case when v >= tgt then 'done' else 'partial' end;

  insert into public.completions(occurrence_id, activity_id, user_id, status, value, checked, note)
  values (o.id, o.activity_id, u, st, v, chk, nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (occurrence_id) do update set
    status = excluded.status, value = excluded.value, checked = excluded.checked,
    note = case when p_note is null then public.completions.note else excluded.note end,
    updated_at = now()
  returning * into res;
  if o.override is not null and o.override <> 'paused' then
    update public.occurrences set override = null where id = o.id;
  end if;
  return res;
end $$;

create function public.set_override(p_occurrence uuid, p_override public.occurrence_override) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); o public.occurrences; ws public.workspaces; t date;
begin
  select * into o from public.occurrences where id = p_occurrence for update;
  if not found or o.user_id <> u then raise exception 'not_allowed'; end if;
  if p_override = 'paused' then raise exception 'invalid_input'; end if;
  select w.* into ws from public.workspaces w join public.activities a on a.workspace_id = w.id where a.id = o.activity_id;
  t := private.today_for(u);
  if ws.type <> 'personal' and t - o.period_end > ws.correction_window_days then raise exception 'outside_window'; end if;
  if exists (select 1 from public.completions where occurrence_id = o.id) then raise exception 'already_completed'; end if;
  update public.occurrences set override = p_override where id = o.id;
end $$;

-- Audit trail + group feed, maintained in the same transaction.
create function private.completions_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ws public.workspaces;
begin
  if tg_op = 'DELETE' then
    insert into public.completion_events(occurrence_id, user_id, actor_id, action, before)
    values (old.occurrence_id, old.user_id, auth.uid(), 'delete', to_jsonb(old));
    delete from public.feed_items where occurrence_id = old.occurrence_id;
    return old;
  end if;
  insert into public.completion_events(occurrence_id, user_id, actor_id, action, before, after)
  values (new.occurrence_id, new.user_id, auth.uid(), case when tg_op = 'INSERT' then 'create' else 'update' end,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  select w.* into ws from public.workspaces w join public.activities a on a.workspace_id = w.id
   where a.id = new.activity_id;
  if ws.type <> 'personal' then
    if new.status = 'done' then
      insert into public.feed_items(workspace_id, actor_id, kind, activity_id, occurrence_id)
      values (ws.id, new.user_id, 'completion', new.activity_id, new.occurrence_id)
      on conflict (occurrence_id) do nothing;
    else
      delete from public.feed_items where occurrence_id = new.occurrence_id;
    end if;
  end if;
  return new;
end $$;
create trigger completions_after after insert or update or delete on public.completions
  for each row execute function private.completions_after();

-- ───────────────────────── Groups & invitations ─────────────────────────
create function private.new_invitation(p_ws uuid, p_by uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  loop
    c := private.gen_code();
    begin
      insert into public.invitations(workspace_id, code, created_by) values (p_ws, c, p_by);
      return c;
    exception when unique_violation then -- retry
    end;
  end loop;
end $$;

create function public.create_group(p_name text, p_description text default null, p_emoji text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); ws uuid;
begin
  perform private.rate_limit('group:' || u, 10, interval '1 day');
  insert into public.workspaces(type, name, description, emoji, owner_id)
  values ('group', btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), nullif(p_emoji, ''), u)
  returning id into ws;
  insert into public.workspace_members(workspace_id, user_id, role) values (ws, u, 'owner');
  perform private.new_invitation(ws, u);
  perform private.audit(u, ws, 'workspace.create', ws);
  return ws;
end $$;

create function public.update_group(p_ws uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin']::public.member_role[]) then raise exception 'not_allowed'; end if;
  update public.workspaces set
    name = coalesce(nullif(btrim(p->>'name'), ''), name),
    description = case when p ? 'description' then nullif(btrim(coalesce(p->>'description', '')), '') else description end,
    emoji = case when p ? 'emoji' then nullif(p->>'emoji', '') else emoji end,
    correction_window_days = coalesce((p->>'correction_window_days')::smallint, correction_window_days)
  where id = p_ws and type <> 'personal';
end $$;

create function public.create_invitation(p_ws uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin']::public.member_role[]) then raise exception 'not_allowed'; end if;
  if exists (select 1 from public.workspaces where id = p_ws and type = 'personal') then raise exception 'not_allowed'; end if;
  perform private.rate_limit('invite:' || u, 30, interval '1 day');
  return private.new_invitation(p_ws, u);
end $$;

create function public.revoke_invitation(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); w uuid;
begin
  select workspace_id into w from public.invitations where id = p_id;
  if w is null or not private.has_role(w, u, array['owner','admin']::public.member_role[]) then raise exception 'not_allowed'; end if;
  update public.invitations set revoked_at = now() where id = p_id and revoked_at is null;
end $$;

create function private.valid_invitation(p_code text) returns public.invitations
language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations where code = upper(btrim(p_code));
  if not found or i.revoked_at is not null or i.expires_at < now()
     or (i.max_uses is not null and i.use_count >= i.max_uses) then
    raise exception 'invalid_invitation';
  end if;
  return i;
end $$;

create function public.preview_invitation(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); i public.invitations; w public.workspaces;
begin
  perform private.rate_limit('invite_try:' || u, 20, interval '10 minutes');
  i := private.valid_invitation(p_code);
  select * into w from public.workspaces where id = i.workspace_id and archived_at is null;
  if not found then raise exception 'invalid_invitation'; end if;
  return jsonb_build_object('workspace_id', w.id, 'name', w.name, 'emoji', w.emoji,
    'description', w.description,
    'member_count', (select count(*) from public.workspace_members where workspace_id = w.id),
    'already_member', private.has_role(w.id, u, array['owner','admin','member']::public.member_role[]));
end $$;

create function public.accept_invitation(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); i public.invitations; w public.workspaces; r record; aid uuid;
begin
  perform private.rate_limit('invite_try:' || u, 20, interval '10 minutes');
  select * into i from public.invitations where code = upper(btrim(p_code)) for update;
  i := private.valid_invitation(p_code);
  select * into w from public.workspaces where id = i.workspace_id and archived_at is null;
  if not found then raise exception 'invalid_invitation'; end if;
  if private.has_role(w.id, u, array['owner','admin','member']::public.member_role[]) then return w.id; end if;
  if (select count(*) from public.workspace_members where workspace_id = w.id) >= w.max_members then
    raise exception 'group_full';
  end if;
  insert into public.workspace_members(workspace_id, user_id, role) values (w.id, u, 'member');
  update public.invitations set use_count = use_count + 1 where id = i.id;
  for r in select id from public.activities where workspace_id = w.id and for_all_members and status = 'active' loop
    insert into public.activity_assignments(activity_id, user_id) values (r.id, u)
    on conflict do nothing returning id into aid;
    if aid is not null then perform private.materialize(aid, private.today_for(u) + 14); end if;
  end loop;
  insert into public.feed_items(workspace_id, actor_id, kind) values (w.id, u, 'joined');
  insert into public.notifications(user_id, kind, actor_id, workspace_id)
  select m.user_id, 'member_joined', u, w.id from public.workspace_members m
   where m.workspace_id = w.id and m.role in ('owner','admin') and m.user_id <> u;
  perform private.audit(u, w.id, 'member.join', u, jsonb_build_object('invitation', i.id));
  return w.id;
end $$;

-- Removes a member from a group. If the owner leaves, ownership passes on.
create function private.detach_member(p_ws uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare w public.workspaces; heir uuid;
begin
  select * into w from public.workspaces where id = p_ws;
  if w.type = 'personal' then raise exception 'not_allowed'; end if;
  if w.owner_id = p_user then
    select user_id into heir from public.workspace_members
     where workspace_id = p_ws and user_id <> p_user
     order by (role = 'admin') desc, joined_at limit 1;
    if heir is null then
      delete from public.workspaces where id = p_ws;
      return;
    end if;
    update public.workspaces set owner_id = heir where id = p_ws;
    update public.workspace_members set role = 'owner' where workspace_id = p_ws and user_id = heir;
  end if;
  update public.activities set owner_id = (select owner_id from public.workspaces where id = p_ws)
   where workspace_id = p_ws and owner_id = p_user;
  delete from public.activity_assignments aa using public.activities a
   where aa.activity_id = a.id and a.workspace_id = p_ws and aa.user_id = p_user;
  delete from public.feed_items where workspace_id = p_ws and actor_id = p_user;
  delete from public.workspace_members where workspace_id = p_ws and user_id = p_user;
end $$;

create function public.leave_group(p_ws uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then raise exception 'not_allowed'; end if;
  perform private.detach_member(p_ws, u);
  perform private.audit(u, p_ws, 'member.leave', u);
end $$;

create function public.remove_member(p_ws uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); target_role public.member_role;
begin
  select role into target_role from public.workspace_members where workspace_id = p_ws and user_id = p_user;
  if target_role is null or p_user = u then raise exception 'not_allowed'; end if;
  if not (private.has_role(p_ws, u, array['owner']::public.member_role[])
          or (private.has_role(p_ws, u, array['admin']::public.member_role[]) and target_role = 'member')) then
    raise exception 'not_allowed';
  end if;
  perform private.detach_member(p_ws, p_user);
  perform private.audit(u, p_ws, 'member.remove', p_user);
end $$;

create function public.set_member_role(p_ws uuid, p_user uuid, p_role public.member_role) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  if p_role = 'owner' or p_user = u or not private.has_role(p_ws, u, array['owner']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  update public.workspace_members set role = p_role where workspace_id = p_ws and user_id = p_user;
  if not found then raise exception 'not_found'; end if;
  perform private.audit(u, p_ws, 'member.role', p_user, jsonb_build_object('role', p_role));
end $$;

-- ───────────────────────── Group reads (share-level aware) ─────────────────────────
create function public.group_progress(p_activity uuid, p_from date, p_to date)
returns table (user_id uuid, display_name text, avatar_emoji text, is_me boolean,
               period_start date, period_end date, status text, value numeric, target numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := private.uid(); act public.activities;
begin
  select * into act from public.activities where id = p_activity;
  if not found or not private.has_role(act.workspace_id, u, array['owner','admin','member']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  if p_to < p_from or p_to - p_from > 62 then raise exception 'invalid_input'; end if;
  return query
    select aa.user_id, p.display_name, p.avatar_emoji, aa.user_id = u,
           o.period_start, o.period_end,
           case when c.status is not null then c.status::text
                when o.override is not null then 'off' end,
           case when aa.user_id = u or aa.share_level = 'full' then c.value end,
           case when aa.user_id = u or aa.share_level = 'full' then coalesce(o.target, o.target_count::numeric) end
      from public.activity_assignments aa
      join public.profiles p on p.id = aa.user_id
      left join public.occurrences o on o.assignment_id = aa.id
           and o.period_end >= p_from and o.period_start <= p_to
      left join public.completions c on c.occurrence_id = o.id
     where aa.activity_id = p_activity
     order by p.display_name, o.period_start;
end $$;

create function public.group_today(p_ws uuid)
returns table (activity_id uuid, participants int, done_now int, i_participate boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then raise exception 'not_allowed'; end if;
  return query
    select a.id,
           (select count(*)::int from public.activity_assignments aa where aa.activity_id = a.id),
           (select count(*)::int from public.activity_assignments aa
              join public.occurrences o on o.assignment_id = aa.id
              join public.completions c on c.occurrence_id = o.id and c.status = 'done'
             where aa.activity_id = a.id
               and private.today_for(aa.user_id) between o.period_start and o.period_end),
           exists (select 1 from public.activity_assignments aa where aa.activity_id = a.id and aa.user_id = u)
      from public.activities a
     where a.workspace_id = p_ws and a.status = 'active';
end $$;

create function public.group_feed(p_ws uuid, p_before timestamptz default null, p_limit int default 30)
returns table (id uuid, kind text, created_at timestamptz, actor_id uuid, actor_name text, actor_emoji text,
               activity_name text, activity_icon text, reactions jsonb, mine text[])
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then raise exception 'not_allowed'; end if;
  return query
    select f.id, f.kind, f.created_at, f.actor_id, p.display_name, p.avatar_emoji, a.name, a.icon,
           coalesce((select jsonb_object_agg(k, n) from (select r.kind k, count(*) n from public.reactions r
                      where r.feed_item_id = f.id group by r.kind) s), '{}'::jsonb),
           coalesce((select array_agg(r.kind) from public.reactions r where r.feed_item_id = f.id and r.user_id = u), '{}')
      from public.feed_items f
      left join public.profiles p on p.id = f.actor_id
      left join public.activities a on a.id = f.activity_id
     where f.workspace_id = p_ws and (p_before is null or f.created_at < p_before)
     order by f.created_at desc
     limit least(greatest(coalesce(p_limit, 30), 1), 100);
end $$;

create function public.toggle_reaction(p_item uuid, p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); f public.feed_items;
begin
  select * into f from public.feed_items where id = p_item;
  if not found or not private.has_role(f.workspace_id, u, array['owner','admin','member']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  perform private.rate_limit('react:' || u, 120, interval '10 minutes');
  delete from public.reactions where feed_item_id = p_item and user_id = u and kind = p_kind;
  if found then return false; end if;
  insert into public.reactions(feed_item_id, user_id, kind) values (p_item, u, p_kind);
  if f.actor_id is not null and f.actor_id <> u then
    insert into public.notifications(user_id, kind, actor_id, workspace_id, data, dedupe_key)
    values (f.actor_id, 'reaction', u, f.workspace_id,
            jsonb_build_object('kind', p_kind, 'feed_item_id', p_item),
            'reaction:' || p_item || ':' || u || ':' || p_kind)
    on conflict (dedupe_key) do nothing;
  end if;
  return true;
end $$;

create function public.mark_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = private.uid() and read_at is null;
$$;

-- ───────────────────────── Data rights ─────────────────────────
create function public.export_my_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid();
begin
  perform private.rate_limit('export:' || u, 5, interval '1 day');
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where id = u),
    'email', (select email from auth.users where id = u),
    'memberships', (select coalesce(jsonb_agg(jsonb_build_object('workspace', w.name, 'type', w.type,
                      'role', m.role, 'joined_at', m.joined_at)), '[]')
                    from public.workspace_members m join public.workspaces w on w.id = m.workspace_id where m.user_id = u),
    'activities', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.activities a
                    where a.id in (select activity_id from public.activity_assignments where user_id = u)),
    'occurrences', (select coalesce(jsonb_agg(jsonb_build_object('activity_id', o.activity_id,
                      'period_start', o.period_start, 'period_end', o.period_end, 'override', o.override,
                      'status', c.status, 'value', c.value, 'note', c.note, 'logged_at', c.logged_at)
                      order by o.period_start), '[]')
                    from public.occurrences o left join public.completions c on c.occurrence_id = o.id
                    where o.user_id = u));
end $$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); r record;
begin
  for r in select workspace_id from public.workspace_members m join public.workspaces w on w.id = m.workspace_id
            where m.user_id = u and w.type <> 'personal' loop
    perform private.detach_member(r.workspace_id, u);
  end loop;
  perform private.audit(null, null, 'account.delete', null, jsonb_build_object('hash', md5(u::text)));
  delete from auth.users where id = u;
end $$;

-- ───────────────────────── Function grants ─────────────────────────
grant usage on schema private to supabase_auth_admin;
revoke execute on all functions in schema private from public;
grant execute on function private.is_member(uuid), private.is_admin(uuid),
  private.shares_workspace(uuid), private.can_see_activity(uuid),
  private.can_see_feed_item(uuid), private.valid_rule(jsonb), private.valid_checklist(jsonb),
  private.uid(), private.today_for(uuid)
  to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.ensure_my_occurrences(), public.create_activity(jsonb), public.update_activity(uuid, jsonb),
  public.set_activity_archived(uuid, boolean), public.delete_activity(uuid),
  public.join_activity(uuid), public.leave_activity(uuid), public.set_share_level(uuid, public.share_level),
  public.pause_activity(uuid, date, date), public.resume_activity(uuid),
  public.log_completion(uuid, boolean, numeric, numeric, jsonb, text),
  public.set_override(uuid, public.occurrence_override),
  public.create_group(text, text, text), public.update_group(uuid, jsonb),
  public.create_invitation(uuid), public.revoke_invitation(uuid),
  public.preview_invitation(text), public.accept_invitation(text),
  public.leave_group(uuid), public.remove_member(uuid, uuid), public.set_member_role(uuid, uuid, public.member_role),
  public.group_progress(uuid, date, date), public.group_today(uuid), public.group_feed(uuid, timestamptz, int),
  public.toggle_reaction(uuid, text), public.mark_notifications_read(),
  public.export_my_data(), public.delete_my_account()
  to authenticated;
grant execute on function private.handle_new_user() to supabase_auth_admin;
