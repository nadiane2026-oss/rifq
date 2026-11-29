-- RIFQ · Migration 1 · Core schema, RLS helpers, policies, grants
-- All writes go through audited SECURITY DEFINER RPCs (migration 2).
-- Clients may only SELECT, and RLS decides what they see.

create schema if not exists private;

-- ───────────────────────── Enums ─────────────────────────
create type public.workspace_type    as enum ('personal','group','family','team');
create type public.member_role       as enum ('owner','admin','member');
create type public.activity_type     as enum ('binary','quantity','duration','counter','time_target','checklist');
create type public.activity_status   as enum ('active','archived');
create type public.completion_status as enum ('done','partial');
create type public.occurrence_override as enum ('excused','rest','paused');
create type public.share_level       as enum ('status_only','full');

-- ───────────────────────── Validation helpers ─────────────────────────
create function private.valid_rule(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text;
begin
  if r is null or jsonb_typeof(r) <> 'object' then return false; end if;
  k := r->>'kind';
  if k in ('daily','once') then return true; end if;
  if k = 'weekdays' then
    return jsonb_typeof(r->'days') = 'array'
       and jsonb_array_length(r->'days') between 1 and 7
       and not exists (select 1 from jsonb_array_elements(r->'days') e where e::text !~ '^[0-6]$');
  end if;
  if k = 'times_per_week' then return coalesce(r->>'count','') ~ '^[1-7]$'; end if;
  if k = 'every_n_days' then
    return coalesce(r->>'n','') ~ '^[0-9]{1,3}$' and (r->>'n')::int between 2 and 365;
  end if;
  if k = 'monthly' then
    return coalesce(r->>'day','') ~ '^[0-9]{1,2}$' and (r->>'day')::int between 1 and 31;
  end if;
  return false;
end $$;

create function private.valid_checklist(c jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  return jsonb_typeof(c) = 'array'
     and jsonb_array_length(c) <= 20
     and not exists (
       select 1 from jsonb_array_elements(c) e
       where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 80);
end $$;

-- ───────────────────────── Identity ─────────────────────────
create table public.profiles (
  id                uuid primary key references auth.users on delete cascade,
  display_name      text not null check (char_length(display_name) between 1 and 60),
  avatar_emoji      text check (char_length(avatar_emoji) <= 16),
  locale            text not null default 'ar' check (locale in ('ar','en','fr')),
  timezone          text not null default 'Africa/Algiers',
  week_start        smallint not null default 6 check (week_start between 0 and 6),
  numeral_system    text not null default 'latn' check (numeral_system in ('latn','arab')),
  religious_content boolean not null default false,
  onboarded         boolean not null default false,
  adult_attested_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ───────────────────────── Workspaces ─────────────────────────
create table public.workspaces (
  id                     uuid primary key default gen_random_uuid(),
  type                   public.workspace_type not null,
  name                   text not null check (char_length(name) between 1 and 80),
  description            text check (char_length(description) <= 500),
  emoji                  text check (char_length(emoji) <= 16),
  owner_id               uuid not null references public.profiles on delete cascade,
  correction_window_days smallint not null default 7 check (correction_window_days between 0 and 365),
  max_members            int not null default 50 check (max_members between 1 and 1000),
  created_at             timestamptz not null default now(),
  archived_at            timestamptz
);
create unique index workspaces_one_personal on public.workspaces(owner_id) where type = 'personal';

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id      uuid not null references public.profiles on delete cascade,
  role         public.member_role not null default 'member',
  joined_at    timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members(user_id);

create table public.invitations (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  code         text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_by   uuid not null references public.profiles on delete cascade,
  max_uses     int check (max_uses > 0),
  use_count    int not null default 0,
  expires_at   timestamptz not null default now() + interval '14 days',
  revoked_at   timestamptz,
  created_at   timestamptz not null default now()
);
create index invitations_ws_idx on public.invitations(workspace_id);

-- ───────────────────────── Activity engine ─────────────────────────
create table public.activities (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces on delete cascade,
  owner_id        uuid not null references public.profiles on delete cascade,
  template_key    text check (char_length(template_key) <= 60),
  category        text not null check (category in ('religion','health','nutrition','reading','learning',
                     'productivity','family','character','social','sleep','goals','custom')),
  name            text not null check (char_length(name) between 1 and 80),
  description     text check (char_length(description) <= 1000),
  icon            text not null default '✨' check (char_length(icon) <= 16),
  type            public.activity_type not null,
  target          numeric check (target is null or (target > 0 and target <= 1000000)),
  unit            text check (char_length(unit) <= 20),
  target_time     time,
  checklist       jsonb not null default '[]' check (private.valid_checklist(checklist)),
  rule            jsonb not null check (private.valid_rule(rule)),
  start_date      date not null,
  end_date        date check (end_date is null or end_date >= start_date),
  status          public.activity_status not null default 'active',
  for_all_members boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint target_required check (type not in ('quantity','duration','counter') or target is not null),
  constraint time_required   check (type <> 'time_target' or target_time is not null),
  constraint checklist_required check (type <> 'checklist' or jsonb_array_length(checklist) >= 1),
  constraint weekly_quota_binary check (rule->>'kind' <> 'times_per_week' or type = 'binary')
);
create index activities_ws_idx on public.activities(workspace_id, status);

create table public.activity_assignments (
  id                   uuid primary key default gen_random_uuid(),
  activity_id          uuid not null references public.activities on delete cascade,
  user_id              uuid not null references public.profiles on delete cascade,
  share_level          public.share_level not null default 'status_only',
  paused_from          date,
  paused_until         date check (paused_until is null or paused_from is not null and paused_until >= paused_from),
  materialized_through date,
  joined_at            timestamptz not null default now(),
  unique (activity_id, user_id)
);
create index assignments_user_idx on public.activity_assignments(user_id);

-- One row per member per scheduled period. UNIQUE guarantees no duplicates.
create table public.occurrences (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.activity_assignments on delete cascade,
  activity_id   uuid not null references public.activities on delete cascade,
  user_id       uuid not null references public.profiles on delete cascade,
  period_start  date not null,
  period_end    date not null,
  target        numeric,
  target_count  smallint,
  override      public.occurrence_override,
  created_at    timestamptz not null default now(),
  check (period_end >= period_start),
  unique (assignment_id, period_start)
);
create index occurrences_user_idx on public.occurrences(user_id, period_start);
create index occurrences_activity_idx on public.occurrences(activity_id, period_start);

-- At most one completion per occurrence. "Missed" is never stored.
create table public.completions (
  id            uuid primary key default gen_random_uuid(),
  occurrence_id uuid not null unique references public.occurrences on delete cascade,
  activity_id   uuid not null references public.activities on delete cascade,
  user_id       uuid not null references public.profiles on delete cascade,
  status        public.completion_status not null,
  value         numeric check (value is null or value >= 0),
  checked       jsonb not null default '[]',
  note          text check (char_length(note) <= 1000),
  logged_at     timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index completions_user_idx on public.completions(user_id, logged_at);

-- Immutable audit trail of every completion change.
create table public.completion_events (
  id            bigint generated always as identity primary key,
  occurrence_id uuid not null,
  user_id       uuid not null,
  actor_id      uuid,
  action        text not null check (action in ('create','update','delete')),
  before        jsonb,
  after         jsonb,
  created_at    timestamptz not null default now()
);
create index completion_events_user_idx on public.completion_events(user_id, created_at);

-- ───────────────────────── Social ─────────────────────────
create table public.feed_items (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces on delete cascade,
  actor_id      uuid references public.profiles on delete cascade,
  kind          text not null check (kind in ('completion','joined','activity_created')),
  activity_id   uuid references public.activities on delete cascade,
  occurrence_id uuid unique references public.occurrences on delete cascade,
  created_at    timestamptz not null default now()
);
create index feed_ws_idx on public.feed_items(workspace_id, created_at desc);

create table public.reactions (
  feed_item_id uuid not null references public.feed_items on delete cascade,
  user_id      uuid not null references public.profiles on delete cascade,
  kind         text not null check (kind in ('encourage','heart','dua','applause')),
  created_at   timestamptz not null default now(),
  primary key (feed_item_id, user_id, kind)
);

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles on delete cascade,
  kind         text not null check (kind in ('member_joined','reaction')),
  actor_id     uuid references public.profiles on delete set null,
  workspace_id uuid references public.workspaces on delete cascade,
  data         jsonb not null default '{}',
  dedupe_key   text unique,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.audit_logs (
  id           bigint generated always as identity primary key,
  actor_id     uuid,
  workspace_id uuid,
  action       text not null,
  target_id    uuid,
  metadata     jsonb not null default '{}',
  created_at   timestamptz not null default now()
);

create table private.rate_limits (
  bucket       text not null,
  window_start timestamptz not null,
  count        int not null,
  primary key (bucket, window_start)
);

-- ───────────────────────── RLS helper functions ─────────────────────────
create function private.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m
                 where m.workspace_id = ws and m.user_id = (select auth.uid()));
$$;

create function private.is_admin(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m
                 where m.workspace_id = ws and m.user_id = (select auth.uid())
                   and m.role in ('owner','admin'));
$$;

create function private.shares_workspace(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members a
                 join public.workspace_members b on a.workspace_id = b.workspace_id
                 where a.user_id = (select auth.uid()) and b.user_id = other);
$$;

create function private.can_see_activity(act uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.activities a
                 join public.workspace_members m on m.workspace_id = a.workspace_id
                 where a.id = act and m.user_id = (select auth.uid()));
$$;

create function private.can_see_feed_item(item uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.feed_items f
                 join public.workspace_members m on m.workspace_id = f.workspace_id
                 where f.id = item and m.user_id = (select auth.uid()));
$$;

-- ───────────────────────── Row Level Security ─────────────────────────
alter table public.profiles             enable row level security;
alter table public.workspaces           enable row level security;
alter table public.workspace_members    enable row level security;
alter table public.invitations          enable row level security;
alter table public.activities           enable row level security;
alter table public.activity_assignments enable row level security;
alter table public.occurrences          enable row level security;
alter table public.completions          enable row level security;
alter table public.completion_events    enable row level security;
alter table public.feed_items           enable row level security;
alter table public.reactions            enable row level security;
alter table public.notifications        enable row level security;
alter table public.audit_logs           enable row level security;
alter table private.rate_limits         enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_workspace(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy workspaces_select on public.workspaces for select to authenticated
  using (private.is_member(id));
create policy members_select on public.workspace_members for select to authenticated
  using (private.is_member(workspace_id));
create policy invitations_select on public.invitations for select to authenticated
  using (private.is_admin(workspace_id));
create policy activities_select on public.activities for select to authenticated
  using (private.is_member(workspace_id));
create policy assignments_select on public.activity_assignments for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_activity(activity_id));
-- Another member's occurrences and completions are visible ONLY through
-- share-level-aware RPCs, never by direct table access.
create policy occurrences_select on public.occurrences for select to authenticated
  using (user_id = (select auth.uid()));
create policy completions_select on public.completions for select to authenticated
  using (user_id = (select auth.uid()));
create policy completion_events_select on public.completion_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy feed_select on public.feed_items for select to authenticated
  using (private.is_member(workspace_id));
create policy reactions_select on public.reactions for select to authenticated
  using (private.can_see_feed_item(feed_item_id));
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
-- audit_logs: no policy, so no client access.

-- ───────────────────────── Grants ─────────────────────────
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
revoke select on public.audit_logs from authenticated;
grant update (display_name, avatar_emoji, locale, timezone, week_start, numeral_system,
              religious_content, onboarded, adult_attested_at)
  on public.profiles to authenticated;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.is_member(uuid), private.is_admin(uuid),
  private.shares_workspace(uuid), private.can_see_activity(uuid),
  private.can_see_feed_item(uuid), private.valid_rule(jsonb), private.valid_checklist(jsonb)
  to authenticated;
