-- Cadence Discord App — Supabase PostgreSQL Schema & Row Level Security
-- Run this entire script once in your Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.users (
  uid text primary key,
  email text not null default '',
  display_name text not null,
  username text not null,
  avatar text not null,
  status text not null default 'online',
  custom_status text not null default '',
  banner text not null default '',
  about_me text not null default '',
  accent_color text not null default '#4B55F6',
  profile_effect text not null default 'sparkle',
  theme text not null default 'periwinkle',
  sound_enabled boolean not null default true,
  developer_mode boolean not null default false,
  onboarding_completed boolean not null default true,
  hub_role text not null default 'member',
  read_cursors jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users add column if not exists hub_role text not null default 'member';
alter table public.users add column if not exists read_cursors jsonb not null default '{}'::jsonb;

create or replace function public.is_hub_privileged()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'forverlaster@gmail.com'
    or exists (
      select 1 from public.users u
      where u.uid = auth.uid()::text
        and u.hub_role in ('owner', 'manager')
    )
    or exists (
      select 1
      from public.servers s,
      jsonb_array_elements(coalesce(s.text_channels, '[]'::jsonb)) as elem
      where s.id = 'cadence-community'
        and elem ->> 'id' = '__vosk_server_meta__'
        and (elem -> 'hubRoles' ->> (auth.uid()::text)) in ('owner', 'manager')
    );
$$;

grant execute on function public.is_hub_privileged() to authenticated;

create table if not exists public.members (
  uid text primary key,
  display_name text not null,
  username text not null,
  avatar text not null,
  banner text not null default '',
  status text not null default 'online',
  custom_status text not null default '',
  is_directory_listed boolean not null default true,
  active_voice_server_id text not null default '',
  active_voice_channel_id text not null default '',
  is_muted boolean not null default false,
  is_deafened boolean not null default false,
  is_sharing_screen boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.members add column if not exists banner text not null default '';

create table if not exists public.servers (
  id text primary key,
  owner_id text not null,
  name text not null,
  short_code text not null,
  is_public boolean not null default false,
  invite_code text not null,
  member_ids jsonb not null default '[]'::jsonb,
  text_channels jsonb not null default '[]'::jsonb,
  voice_channels jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.server_invites (
  invite_code text primary key,
  server_id text not null,
  server_name text not null,
  short_code text not null,
  owner_id text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.server_messages (
  id text primary key,
  server_id text not null,
  channel_id text not null,
  author_id text not null,
  author_name text not null,
  author_username text not null,
  author_avatar text not null,
  content text not null,
  timestamp_label text not null,
  reactions jsonb not null default '[]'::jsonb,
  created_at_ms bigint not null,
  created_at timestamptz not null default now()
);

create table if not exists public.friend_relations (
  id text primary key,
  from_uid text not null,
  to_uid text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dm_messages (
  id text primary key,
  dm_key text not null,
  from_uid text not null,
  to_uid text not null,
  author_name text not null,
  author_avatar text not null,
  content text not null,
  timestamp_label text not null,
  created_at_ms bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_server_messages_server_time
  on public.server_messages (server_id, created_at_ms desc);

create index if not exists idx_server_messages_time
  on public.server_messages (created_at_ms desc);

create index if not exists idx_dm_messages_time
  on public.dm_messages (created_at_ms desc);

create index if not exists idx_dm_messages_users
  on public.dm_messages (from_uid, to_uid, created_at_ms desc);

create index if not exists idx_dm_messages_key_time
  on public.dm_messages (dm_key, created_at_ms desc);

-- Enable Row Level Security on all tables
alter table public.users enable row level security;
alter table public.members enable row level security;
alter table public.servers enable row level security;
alter table public.server_invites enable row level security;
alter table public.server_messages enable row level security;
alter table public.friend_relations enable row level security;
alter table public.dm_messages enable row level security;

-- Users: owner read/write + Hub Owner & Manager admin visibility
drop policy if exists "users_owner_select" on public.users;
create policy "users_owner_select" on public.users
  for select to authenticated using (
    auth.uid()::text = uid
    or public.is_hub_privileged()
  );

drop policy if exists "users_owner_insert" on public.users;
create policy "users_owner_insert" on public.users
  for insert to authenticated with check (auth.uid()::text = uid);

drop policy if exists "users_owner_update" on public.users;
create policy "users_owner_update" on public.users
  for update to authenticated using (
    auth.uid()::text = uid
    or public.is_hub_privileged()
  ) with check (
    auth.uid()::text = uid
    or public.is_hub_privileged()
  );

-- Members: authenticated users can read directory, owners can upsert/update self
drop policy if exists "members_auth_select" on public.members;
create policy "members_auth_select" on public.members
  for select to authenticated using (is_directory_listed = true or auth.uid()::text = uid);

drop policy if exists "members_owner_insert" on public.members;
create policy "members_owner_insert" on public.members
  for insert to authenticated with check (auth.uid()::text = uid);

drop policy if exists "members_owner_update" on public.members;
create policy "members_owner_update" on public.members
  for update to authenticated using (auth.uid()::text = uid) with check (auth.uid()::text = uid);

-- Servers: public servers, owned servers, joined servers, or servers with an active invite
drop policy if exists "servers_member_select" on public.servers;
create policy "servers_member_select" on public.servers
  for select to authenticated using (
    is_public = true
    or owner_id = auth.uid()::text
    or member_ids ? auth.uid()::text
    or exists (select 1 from public.server_invites si where si.server_id = id)
  );

drop policy if exists "servers_owner_insert" on public.servers;
create policy "servers_owner_insert" on public.servers
  for insert to authenticated with check (owner_id = auth.uid()::text);

drop policy if exists "servers_member_update" on public.servers;
create policy "servers_member_update" on public.servers
  for update to authenticated using (
    owner_id = auth.uid()::text
    or public.is_hub_privileged()
    or exists (select 1 from public.server_invites si where si.server_id = id)
  );

drop policy if exists "servers_owner_delete" on public.servers;
create policy "servers_owner_delete" on public.servers
  for delete to authenticated using (
    owner_id = auth.uid()::text
    or public.is_hub_privileged()
  );

-- Server invites: authenticated read, owner create/delete
drop policy if exists "invites_auth_select" on public.server_invites;
create policy "invites_auth_select" on public.server_invites
  for select to authenticated using (true);

drop policy if exists "invites_owner_insert" on public.server_invites;
create policy "invites_owner_insert" on public.server_invites
  for insert to authenticated with check (owner_id = auth.uid()::text);

drop policy if exists "invites_owner_delete" on public.server_invites;
create policy "invites_owner_delete" on public.server_invites
  for delete to authenticated using (owner_id = auth.uid()::text);

-- Server messages: accessible to members of that server
drop policy if exists "server_messages_member_select" on public.server_messages;
create policy "server_messages_member_select" on public.server_messages
  for select to authenticated using (
    exists (
      select 1 from public.servers s
      where s.id = server_id
        and (s.is_public = true or s.owner_id = auth.uid()::text or s.member_ids ? auth.uid()::text)
    )
  );

drop policy if exists "server_messages_member_insert" on public.server_messages;
create policy "server_messages_member_insert" on public.server_messages
  for insert to authenticated with check (author_id = auth.uid()::text);

drop policy if exists "server_messages_member_update" on public.server_messages;
create policy "server_messages_member_update" on public.server_messages
  for update to authenticated using (
    exists (
      select 1 from public.servers s
      where s.id = server_id
        and (s.is_public = true or s.owner_id = auth.uid()::text or s.member_ids ? auth.uid()::text)
    )
  );

drop policy if exists "server_messages_author_delete" on public.server_messages;
create policy "server_messages_author_delete" on public.server_messages
  for delete to authenticated using (
    author_id = auth.uid()::text
    or public.is_hub_privileged()
  );

-- Friend relations: participants only
drop policy if exists "friends_participant_select" on public.friend_relations;
create policy "friends_participant_select" on public.friend_relations
  for select to authenticated using (from_uid = auth.uid()::text or to_uid = auth.uid()::text);

drop policy if exists "friends_sender_insert" on public.friend_relations;
create policy "friends_sender_insert" on public.friend_relations
  for insert to authenticated with check (from_uid = auth.uid()::text);

drop policy if exists "friends_participant_update" on public.friend_relations;
create policy "friends_participant_update" on public.friend_relations
  for update to authenticated using (from_uid = auth.uid()::text or to_uid = auth.uid()::text);

drop policy if exists "friends_participant_delete" on public.friend_relations;
create policy "friends_participant_delete" on public.friend_relations
  for delete to authenticated using (from_uid = auth.uid()::text or to_uid = auth.uid()::text);

-- Direct messages: sender or recipient only
drop policy if exists "dm_participant_select" on public.dm_messages;
create policy "dm_participant_select" on public.dm_messages
  for select to authenticated using (from_uid = auth.uid()::text or to_uid = auth.uid()::text);

drop policy if exists "dm_sender_insert" on public.dm_messages;
create policy "dm_sender_insert" on public.dm_messages
  for insert to authenticated with check (from_uid = auth.uid()::text);

drop policy if exists "dm_sender_update" on public.dm_messages;
create policy "dm_sender_update" on public.dm_messages
  for update to authenticated using (from_uid = auth.uid()::text) with check (from_uid = auth.uid()::text);

drop policy if exists "dm_sender_delete" on public.dm_messages;
create policy "dm_sender_delete" on public.dm_messages
  for delete to authenticated using (
    from_uid = auth.uid()::text
    or (to_uid = auth.uid()::text and author_name = '__sys_vcoin_gift__')
  );

-- Storage bucket for chat photos, videos, GIFs, audio, and file attachments
insert into storage.buckets (id, name, public, file_size_limit)
values ('cadence-uploads', 'cadence-uploads', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists "cadence_uploads_public_read" on storage.objects;
create policy "cadence_uploads_public_read" on storage.objects
  for select using (bucket_id = 'cadence-uploads');

drop policy if exists "cadence_uploads_auth_insert" on storage.objects;
create policy "cadence_uploads_auth_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'cadence-uploads');

drop policy if exists "cadence_uploads_owner_delete" on storage.objects;
create policy "cadence_uploads_owner_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'cadence-uploads' and owner::text = auth.uid()::text);

-- Atomic RPC so any authenticated user with a valid invite code can join a private server
create or replace function public.join_server_by_invite(p_invite_code text)
returns setof public.servers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
  v_code text := lower(trim(coalesce(p_invite_code, '')));
  v_server_id text;
begin
  if v_uid is null or v_uid = '' or v_code = '' then
    return;
  end if;

  select si.server_id
    into v_server_id
  from public.server_invites si
  where lower(si.invite_code) = v_code
  limit 1;

  if v_server_id is null then
    select s.id
      into v_server_id
    from public.servers s
    where lower(s.invite_code) = v_code
    limit 1;
  end if;

  if v_server_id is null then
    return;
  end if;

  update public.servers s
  set
    member_ids = case
      when coalesce(s.member_ids, '[]'::jsonb) ? v_uid then s.member_ids
      else coalesce(s.member_ids, '[]'::jsonb) || to_jsonb(v_uid)
    end,
    updated_at = now()
  where s.id = v_server_id;

  return query
  select s.*
  from public.servers s
  where s.id = v_server_id
  limit 1;
end;
$$;

grant execute on function public.join_server_by_invite(text) to authenticated;

-- Atomic RPC so any non-owner member can cleanly leave a server
create or replace function public.leave_server(p_server_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
begin
  if v_uid is null or v_uid = '' or p_server_id is null or p_server_id = '' then
    return;
  end if;

  update public.servers s
  set
    member_ids = coalesce(
      (
        select jsonb_agg(elem)
        from jsonb_array_elements_text(coalesce(s.member_ids, '[]'::jsonb)) as elem
        where elem <> v_uid
      ),
      '[]'::jsonb
    ),
    updated_at = now()
  where s.id = p_server_id
    and s.owner_id <> v_uid;
end;
$$;

grant execute on function public.leave_server(text) to authenticated;

-- Atomic RPC so a server owner, Hub Owner, or Hub Manager can delete a server and its invites/messages
create or replace function public.delete_server(p_server_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
begin
  if v_uid is null or v_uid = '' or p_server_id is null or p_server_id = '' or p_server_id = 'cadence-community' then
    return;
  end if;

  if exists (
    select 1 from public.servers s
    where s.id = p_server_id
      and (s.owner_id = v_uid or public.is_hub_privileged())
  ) then
    delete from public.server_messages where server_id = p_server_id;
    delete from public.server_invites where server_id = p_server_id;
    delete from public.servers where id = p_server_id;
  end if;
end;
$$;

grant execute on function public.delete_server(text) to authenticated;

-- Atomic RPC so a Hub Owner or Hub Manager can assign Owner / Manager / Member roles
create or replace function public.set_hub_role(p_target_uid text, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := lower(trim(coalesce(p_role, 'member')));
  v_target_email text := '';
begin
  if not public.is_hub_privileged() then
    return;
  end if;
  if p_target_uid is null or p_target_uid = '' then
    return;
  end if;
  if v_role not in ('owner', 'manager', 'member') then
    v_role := 'member';
  end if;

  select lower(coalesce(email, '')) into v_target_email
  from public.users
  where uid = p_target_uid
  limit 1;

  if v_target_email = 'forverlaster@gmail.com' then
    v_role := 'owner';
  end if;

  update public.users
  set hub_role = v_role, updated_at = now()
  where uid = p_target_uid;
end;
$$;

grant execute on function public.set_hub_role(text, text) to authenticated;

-- Egress reduction: disable REPLICA IDENTITY FULL and remove tables from
-- Supabase Realtime publication. Live presence, chat signals, and WebRTC signaling
-- now run over Cloudflare Durable Objects (VITE_REALTIME_WS_URL) or /api/realtime.
-- Run this block once in the Supabase SQL Editor to stop N x N WAL egress.
alter table public.members replica identity default;
alter table public.servers replica identity default;
alter table public.server_messages replica identity default;
alter table public.dm_messages replica identity default;
alter table public.friend_relations replica identity default;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime drop table public.members;
    exception when undefined_object then null;
    end;
    begin
      alter publication supabase_realtime drop table public.servers;
    exception when undefined_object then null;
    end;
    begin
      alter publication supabase_realtime drop table public.server_messages;
    exception when undefined_object then null;
    end;
    begin
      alter publication supabase_realtime drop table public.dm_messages;
    exception when undefined_object then null;
    end;
    begin
      alter publication supabase_realtime drop table public.friend_relations;
    exception when undefined_object then null;
    end;
  end if;
end
$$;

