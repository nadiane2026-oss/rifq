-- RIFQ · Migration 4 · Move a personal activity into a group (keeps its history)
-- Only the activity's owner can do it, and only into a group they belong to.
-- Every group member gets their own record from today on (for_all_members).

create function public.share_activity_to_group(p_activity uuid, p_ws uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.uid(); act public.activities; w public.workspaces; r record; aid uuid;
begin
  select * into act from public.activities where id = p_activity for update;
  if not found or act.owner_id <> u then raise exception 'not_allowed'; end if;
  if (select type from public.workspaces where id = act.workspace_id) <> 'personal' then raise exception 'not_allowed'; end if;
  select * into w from public.workspaces where id = p_ws and archived_at is null;
  if not found or w.type = 'personal' or not private.has_role(p_ws, u, array['owner','admin','member']::public.member_role[]) then
    raise exception 'not_allowed';
  end if;
  update public.activities set workspace_id = p_ws, for_all_members = true, updated_at = now() where id = p_activity;
  for r in select m.user_id from public.workspace_members m where m.workspace_id = p_ws and m.user_id <> u loop
    insert into public.activity_assignments(activity_id, user_id) values (p_activity, r.user_id)
    on conflict do nothing returning id into aid;
    if aid is not null then perform private.materialize(aid, private.today_for(r.user_id) + 14); end if;
  end loop;
  insert into public.feed_items(workspace_id, actor_id, kind, activity_id) values (p_ws, u, 'activity_created', p_activity);
  perform private.audit(u, p_ws, 'activity.share_to_group', p_activity);
end $$;

revoke execute on function public.share_activity_to_group(uuid, uuid) from public, anon;
grant execute on function public.share_activity_to_group(uuid, uuid) to authenticated;
