-- RIFQ · Migration 5 · Group room: live progress + chat
-- Messages are visible only to group members (RLS) and are delivered live via Supabase Realtime.
-- Writes go through RPCs (rate-limited). Authors and group admins can delete a message.

create table public.messages (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  author_id    uuid not null references public.profiles on delete cascade,
  body         text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at   timestamptz not null default now()
);
create index messages_ws_idx on public.messages(workspace_id, created_at desc);

alter table public.messages enable row level security;
create policy messages_select on public.messages for select to authenticated
  using (private.is_member(workspace_id));
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

create function public.send_message(p_ws uuid, p_body text) returns public.messages
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); m public.messages; w public.workspaces;
begin
  select * into w from public.workspaces where id = p_ws and archived_at is null;
  if not found or w.type = 'personal' or not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  perform private.rate_limit('msg:' || u, 30, interval '1 minute');
  insert into public.messages(workspace_id, author_id, body) values (p_ws, u, btrim(p_body)) returning * into m;
  return m;
end $$;

create function public.delete_message(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); m public.messages;
begin
  select * into m from public.messages where id = p_id;
  if not found then raise exception 'not_found'; end if;
  if not (m.author_id = u or private.has_role(m.workspace_id, u, array['owner','admin']::public.member_role[])) then
    raise exception 'not_allowed';
  end if;
  delete from public.messages where id = p_id;
  if m.author_id <> u then perform private.audit(u, m.workspace_id, 'message.delete', p_id); end if;
end $$;

-- Today's progress of every member on the group's activities (each in their own time zone).
-- Only done / due counts are returned, never amounts or notes.
create function public.group_room_today(p_ws uuid)
returns table (user_id uuid, display_name text, avatar_emoji text, is_me boolean, done int, due int)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := private.uid();
begin
  if not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then raise exception 'not_allowed'; end if;
  return query
    select m.user_id, p.display_name, p.avatar_emoji, m.user_id = u,
           count(c.id) filter (where c.status = 'done')::int,
           count(o.id) filter (where o.override is null or c.status = 'done')::int
      from public.workspace_members m
      join public.profiles p on p.id = m.user_id
      left join public.occurrences o on o.user_id = m.user_id
           and private.today_for(m.user_id) between o.period_start and o.period_end
           and o.activity_id in (select a.id from public.activities a where a.workspace_id = p_ws and a.status = 'active')
      left join public.completions c on c.occurrence_id = o.id
     where m.workspace_id = p_ws
     group by m.user_id, p.display_name, p.avatar_emoji, m.joined_at
     order by m.joined_at;
end $$;

revoke execute on function public.send_message(uuid, text), public.delete_message(uuid), public.group_room_today(uuid) from public, anon;
grant execute on function public.send_message(uuid, text), public.delete_message(uuid), public.group_room_today(uuid) to authenticated;

-- Live delivery (Realtime respects the SELECT policies above).
alter publication supabase_realtime add table public.messages, public.feed_items;
