-- RIFQ · Database test suite (run in the SQL editor or with psql against a NON-production DB).
-- Each block creates throw-away users, runs assertions, and ends by raising
-- 'ALL_TESTS_PASSED: …', which also rolls everything back. Any other error = failure.
-- Last run: 2026-11-29 against project zslmmdiogkydfuttrfpb → both blocks passed.

-- ── Block 1: signup, materialization, completions, audit, groups, isolation ──
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  pws uuid; gws uuid; code text; act_p uuid; act_g uuid; act_w uuid; occ uuid; occ_a_g uuid; occ_b uuid;
  n int; res public.completions; log text := '';
begin
  insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@test.dev','{"display_name":"Amina","timezone":"Africa/Algiers","locale":"ar"}', now(), now()),
         (b, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','b@test.dev','{"display_name":"Lucas","timezone":"Asia/Tokyo","locale":"fr"}', now(), now()),
         (c, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','c@test.dev','{"display_name":"Outsider","timezone":"Bad/Zone"}', now(), now());
  select count(*) into n from public.profiles where id in (a,b,c);
  if n <> 3 then raise exception 'T1 profiles %', n; end if;
  if (select timezone from public.profiles where id = c) <> 'UTC' then raise exception 'T1 tz fallback'; end if;
  select id into pws from public.workspaces where owner_id = a and type = 'personal';
  log := log || 'T1 signup ok; ';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);

  act_p := public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Water','type','quantity','target',2000,'unit','ml','category','nutrition','rule','{"kind":"daily"}'::jsonb));
  select count(*) into n from public.occurrences where activity_id = act_p;
  if n <> 15 then raise exception 'T2 expected 15 occurrences, got %', n; end if;
  perform public.ensure_my_occurrences(); perform public.ensure_my_occurrences();
  select count(*) into n from public.occurrences where activity_id = act_p;
  if n <> 15 then raise exception 'T2 duplicates after re-run: %', n; end if;
  log := log || 'T2 materialize idempotent; ';

  select id into occ from public.occurrences where activity_id = act_p and period_start = private.today_for(a);
  res := public.log_completion(occ, p_delta => 500);
  if res.status <> 'partial' or res.value <> 500 then raise exception 'T3 partial'; end if;
  res := public.log_completion(occ, p_delta => 1500);
  if res.status <> 'done' then raise exception 'T3 done'; end if;
  select count(*) into n from public.completion_events where occurrence_id = occ;
  if n <> 2 then raise exception 'T3 audit events %', n; end if;
  begin
    perform public.log_completion((select id from public.occurrences where activity_id = act_p and period_start = private.today_for(a) + 1), p_delta => 10);
    raise exception 'T3 future allowed!';
  exception when others then if sqlerrm <> 'future_occurrence' then raise; end if; end;
  log := log || 'T3 completion+audit+future-block; ';

  act_w := public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Gym','type','binary','category','health','rule','{"kind":"times_per_week","count":3}'::jsonb));
  select count(*) into n from public.occurrences where activity_id = act_w and target_count = 3;
  if n not between 2 and 4 then raise exception 'T4 weekly periods %', n; end if;
  begin
    perform public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Bad','type','binary','rule','{"kind":"weekdays","days":[9]}'::jsonb));
    raise exception 'T4 bad rule accepted';
  exception when check_violation then null; end;
  log := log || 'T4 weekly quota + rule validation; ';

  gws := public.create_group('Quran circle', 'daily', '📖');
  select i.code into code from public.invitations i where workspace_id = gws;
  act_g := public.create_activity(jsonb_build_object('workspace_id', gws, 'name','Read 2 pages','type','binary','category','religion','rule','{"kind":"daily"}'::jsonb,'for_all_members',true));

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  if (public.preview_invitation(lower(code))->>'member_count')::int <> 1 then raise exception 'T5 preview'; end if;
  if public.accept_invitation(code) <> gws then raise exception 'T5 accept'; end if;
  select count(*) into n from public.occurrences where activity_id = act_g and user_id = b;
  if n < 14 then raise exception 'T5 joiner occurrences %', n; end if;
  select id into occ_b from public.occurrences where activity_id = act_g and user_id = b and period_start = private.today_for(b);
  res := public.log_completion(occ_b, p_done => true);
  if res.status <> 'done' then raise exception 'T5 B done'; end if;
  select count(*) into n from public.occurrences where activity_id = act_g and user_id = a;
  if n <> 0 then raise exception 'T6 B can read A occurrences directly (%)', n; end if;
  select count(*) into n from public.completions where user_id <> b;
  if n <> 0 then raise exception 'T6 B sees others completions'; end if;
  select count(*) into n from public.activities where id = act_p;
  if n <> 0 then raise exception 'T6 B sees A personal activity'; end if;
  log := log || 'T5 invite+join+per-member records; T6 isolation; ';

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  select id into occ_a_g from public.occurrences where activity_id = act_g and user_id = a and period_start = private.today_for(a);
  if exists (select 1 from public.completions where occurrence_id = occ_a_g) then raise exception 'T7 leaked completion'; end if;
  select count(*) into n from public.group_progress(act_g, private.today_for(a) - 1, private.today_for(a) + 1) where status = 'done';
  if n <> 1 then raise exception 'T7 group_progress done count %', n; end if;
  select count(*) into n from public.group_feed(gws) where kind = 'completion';
  if n <> 1 then raise exception 'T7 feed %', n; end if;
  log := log || 'T7 independent member records + feed; ';

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role','authenticated')::text, true);
  select count(*) into n from public.activities; if n <> 0 then raise exception 'T8 outsider sees activities %', n; end if;
  select count(*) into n from public.workspace_members where workspace_id = gws; if n <> 0 then raise exception 'T8 outsider sees members'; end if;
  select count(*) into n from public.profiles where id in (a,b); if n <> 0 then raise exception 'T8 outsider sees profiles'; end if;
  begin perform public.group_progress(act_g, current_date, current_date); raise exception 'T8 group_progress leak';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin perform public.log_completion(occ_a_g, p_done => true); raise exception 'T8 outsider logged';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;
  begin insert into public.completions(occurrence_id, activity_id, user_id, status) values (occ_a_g, act_g, c, 'done'); raise exception 'T8 direct insert allowed';
  exception when insufficient_privilege then null; end;
  update public.profiles set display_name = 'hacked' where id = a;
  if found then raise exception 'T8 updated other profile'; end if;
  log := log || 'T8 outsider fully blocked; ';

  raise exception 'ALL_TESTS_PASSED: %', log;
end $$;

-- ── Block 2: checklist, schedules, pause/resume, rest, history safety, account deletion ──
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  pws uuid; gws uuid; code text; act uuid; occ uuid; n int; res public.completions; log text := '';
begin
  insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','a2@test.dev','{"display_name":"Owner","timezone":"Europe/Paris"}', now(), now()),
         (b, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','b2@test.dev','{"display_name":"Heir","timezone":"Africa/Casablanca"}', now(), now());
  select id into pws from public.workspaces where owner_id = a and type = 'personal';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);

  act := public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Morning','type','checklist','checklist','["Wake","Stretch","Plan"]'::jsonb,'rule','{"kind":"weekdays","days":[0,1,2,3,4,5,6]}'::jsonb));
  select id into occ from public.occurrences where activity_id = act and period_start = private.today_for(a);
  res := public.log_completion(occ, p_checked => '[0,2,2,7]'::jsonb);
  if res.status <> 'partial' or res.checked <> '[0,2]'::jsonb then raise exception 'C1 checklist partial %', res.checked; end if;
  res := public.log_completion(occ, p_checked => '[0,1,2]'::jsonb);
  if res.status <> 'done' then raise exception 'C1 checklist done'; end if;
  log := log || 'checklist; ';

  act := public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Call parents','type','binary','rule','{"kind":"every_n_days","n":3}'::jsonb));
  select count(*) into n from public.occurrences where activity_id = act; if n <> 5 then raise exception 'every3 %', n; end if;
  act := public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Review','type','binary','rule','{"kind":"monthly","day":31}'::jsonb, 'start_date', '2026-11-01'));
  select count(*) into n from public.occurrences where activity_id = act and period_start in ('2026-11-30','2026-12-31');
  if n < 1 then raise exception 'monthly %', n; end if;
  log := log || 'every_n_days + monthly(31→last day); ';

  act := public.create_activity(jsonb_build_object('workspace_id', pws, 'name','Run','type','binary','rule','{"kind":"daily"}'::jsonb));
  select id into occ from public.occurrences where activity_id = act and period_start = private.today_for(a);
  res := public.log_completion(occ); if res.status <> 'done' then raise exception 'toggle on'; end if;
  res := public.log_completion(occ); if res is not null and res.id is not null then raise exception 'toggle off'; end if;
  perform public.pause_activity(act, private.today_for(a) + 2, private.today_for(a) + 5);
  select count(*) into n from public.occurrences where activity_id = act and override = 'paused'; if n <> 4 then raise exception 'pause %', n; end if;
  perform public.resume_activity(act);
  select count(*) into n from public.occurrences where activity_id = act and override = 'paused'; if n <> 0 then raise exception 'resume %', n; end if;
  perform public.set_override(occ, 'rest');
  log := log || 'toggle + pause/resume + rest; ';

  res := public.log_completion(occ);
  perform public.update_activity(act, '{"rule":{"kind":"weekdays","days":[1]}}'::jsonb);
  if not exists (select 1 from public.completions where occurrence_id = occ) then raise exception 'history lost'; end if;
  log := log || 'schedule change keeps history; ';

  gws := public.create_group('Team', null, null);
  select i.code into code from public.invitations i where workspace_id = gws;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  perform public.accept_invitation(code);
  perform public.accept_invitation(code);
  select count(*) into n from public.workspace_members where workspace_id = gws; if n <> 2 then raise exception 'members %', n; end if;
  begin perform public.remove_member(gws, a); raise exception 'member removed owner';
  exception when others then if sqlerrm <> 'not_allowed' then raise; end if; end;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  perform public.delete_my_account();
  execute 'reset role';
  if exists (select 1 from auth.users where id = a) then raise exception 'account not deleted'; end if;
  if (select owner_id from public.workspaces where id = gws) <> b then raise exception 'ownership not transferred'; end if;
  log := log || 'account deletion + ownership transfer; ';
  raise exception 'ALL_TESTS_PASSED: %', log;
end $$;
