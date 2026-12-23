-- =============================================================================
-- Cadence / Voskchat — Discord-Like Roles & Permissions Normalized Schema
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- Optimistic concurrency column on existing servers table
alter table public.servers add column if not exists roles_version integer not null default 1;

-- 1. Granular Permissions Catalog
create table if not exists public.permissions (
  key text primary key,
  category text not null check (category in ('general', 'membership', 'text', 'voice', 'forum', 'admin')),
  label text not null,
  description text not null default '',
  is_privileged boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Server Roles
create table if not exists public.roles (
  id text primary key,
  server_id text not null references public.servers(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#4B55F6' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text,
  position integer not null default 1 check (position >= 0),
  is_hoisted boolean not null default false,
  is_mentionable boolean not null default false,
  is_assignable boolean not null default true,
  is_default boolean not null default false,
  is_everyone boolean not null default false,
  is_system boolean not null default false,
  version integer not null default 1,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (server_id, id)
);

create index if not exists idx_roles_server_pos
  on public.roles (server_id, position desc);

create unique index if not exists idx_roles_one_everyone_per_server
  on public.roles (server_id)
  where is_everyone = true;

-- 3. Role -> Permission Grants
create table if not exists public.role_permissions (
  role_id text not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  granted boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (role_id, permission_key)
);

create index if not exists idx_role_permissions_key
  on public.role_permissions (permission_key);

-- 4. Server Members Directory
create table if not exists public.server_members (
  server_id text not null references public.servers(id) on delete cascade,
  user_id text not null,
  nickname text check (nickname is null or char_length(nickname) <= 40),
  joined_at timestamptz not null default now(),
  timed_out_until timestamptz,
  primary key (server_id, user_id)
);

create index if not exists idx_server_members_user
  on public.server_members (user_id);

-- 5. User -> Multiple Roles Junction
create table if not exists public.user_roles (
  server_id text not null references public.servers(id) on delete cascade,
  user_id text not null,
  role_id text not null references public.roles(id) on delete cascade,
  assigned_by text,
  assigned_at timestamptz not null default now(),
  primary key (server_id, user_id, role_id)
);

create index if not exists idx_user_roles_role
  on public.user_roles (server_id, role_id);

create index if not exists idx_user_roles_user
  on public.user_roles (server_id, user_id);

-- 6. Category Permission Overwrites (role or user, tri-state allow/deny)
create table if not exists public.category_permission_overwrites (
  id text primary key,
  server_id text not null references public.servers(id) on delete cascade,
  category_id text not null,
  target_type text not null check (target_type in ('role', 'user')),
  target_id text not null,
  permission_key text not null references public.permissions(key) on delete cascade,
  state text not null check (state in ('allow', 'deny')),
  updated_at timestamptz not null default now(),
  unique (server_id, category_id, target_type, target_id, permission_key)
);

create index if not exists idx_cat_overwrites_lookup
  on public.category_permission_overwrites (server_id, category_id);

-- 7. Channel Role Permission Overwrites
create table if not exists public.channel_permission_overwrites (
  id text primary key,
  server_id text not null references public.servers(id) on delete cascade,
  channel_id text not null,
  role_id text not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  state text not null check (state in ('allow', 'deny')),
  updated_at timestamptz not null default now(),
  unique (server_id, channel_id, role_id, permission_key)
);

create index if not exists idx_ch_overwrites_lookup
  on public.channel_permission_overwrites (server_id, channel_id);

-- 8. Channel User-Specific Permission Overwrites (highest overwrite precedence)
create table if not exists public.user_permission_overwrites (
  id text primary key,
  server_id text not null references public.servers(id) on delete cascade,
  channel_id text not null,
  user_id text not null,
  permission_key text not null references public.permissions(key) on delete cascade,
  state text not null check (state in ('allow', 'deny')),
  updated_at timestamptz not null default now(),
  unique (server_id, channel_id, user_id, permission_key)
);

create index if not exists idx_user_overwrites_lookup
  on public.user_permission_overwrites (server_id, channel_id, user_id);

-- 9. Immutable Audit Logs
create table if not exists public.audit_logs (
  id text primary key,
  server_id text not null references public.servers(id) on delete cascade,
  actor_id text not null,
  actor_name text,
  target_id text,
  target_name text,
  action text not null,
  previous_values jsonb,
  new_values jsonb,
  reason text,
  created_at_ms bigint not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_server_time
  on public.audit_logs (server_id, created_at_ms desc);

create index if not exists idx_audit_logs_actor
  on public.audit_logs (server_id, actor_id, created_at_ms desc);

-- =============================================================================
-- Enable Row Level Security
-- =============================================================================
alter table public.permissions enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.server_members enable row level security;
alter table public.user_roles enable row level security;
alter table public.category_permission_overwrites enable row level security;
alter table public.channel_permission_overwrites enable row level security;
alter table public.user_permission_overwrites enable row level security;
alter table public.audit_logs enable row level security;

-- Helper: check if current authenticated user has a specific server permission
create or replace function public.has_server_permission(p_server_id text, p_perm text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
begin
  if v_uid is null or v_uid = '' then
    return false;
  end if;

  -- Hub privileged or server owner has full access
  if public.is_hub_privileged() then
    return true;
  end if;

  if exists (
    select 1 from public.servers s
    where s.id = p_server_id and s.owner_id = v_uid
  ) then
    return true;
  end if;

  -- Check administrator or exact permission across @everyone + assigned roles
  return exists (
    select 1
    from public.roles r
    join public.role_permissions rp on rp.role_id = r.id and rp.granted = true
    where r.server_id = p_server_id
      and rp.permission_key in ('administrator', p_perm)
      and (
        r.is_everyone = true
        or exists (
          select 1 from public.user_roles ur
          where ur.server_id = p_server_id
            and ur.user_id = v_uid
            and ur.role_id = r.id
        )
      )
  );
end;
$$;

grant execute on function public.has_server_permission(text, text) to authenticated;

-- RLS Policies
drop policy if exists "permissions_read_all" on public.permissions;
create policy "permissions_read_all" on public.permissions
  for select to authenticated using (true);

drop policy if exists "roles_member_read" on public.roles;
create policy "roles_member_read" on public.roles
  for select to authenticated using (
    exists (
      select 1 from public.servers s
      where s.id = server_id
        and (s.is_public = true or s.owner_id = auth.uid()::text or s.member_ids ? auth.uid()::text)
    )
  );

drop policy if exists "roles_admin_write" on public.roles;
create policy "roles_admin_write" on public.roles
  for all to authenticated
  using (public.has_server_permission(server_id, 'manage_roles'))
  with check (public.has_server_permission(server_id, 'manage_roles'));

drop policy if exists "role_perms_read" on public.role_permissions;
create policy "role_perms_read" on public.role_permissions
  for select to authenticated using (
    exists (
      select 1 from public.roles r
      join public.servers s on s.id = r.server_id
      where r.id = role_id
        and (s.is_public = true or s.owner_id = auth.uid()::text or s.member_ids ? auth.uid()::text)
    )
  );

drop policy if exists "role_perms_write" on public.role_permissions;
create policy "role_perms_write" on public.role_permissions
  for all to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = role_id
        and public.has_server_permission(r.server_id, 'manage_roles')
    )
  )
  with check (
    exists (
      select 1 from public.roles r
      where r.id = role_id
        and public.has_server_permission(r.server_id, 'manage_roles')
    )
  );

drop policy if exists "server_members_read" on public.server_members;
create policy "server_members_read" on public.server_members
  for select to authenticated using (
    exists (
      select 1 from public.servers s
      where s.id = server_id
        and (s.is_public = true or s.owner_id = auth.uid()::text or s.member_ids ? auth.uid()::text)
    )
  );

drop policy if exists "user_roles_read" on public.user_roles;
create policy "user_roles_read" on public.user_roles
  for select to authenticated using (
    exists (
      select 1 from public.servers s
      where s.id = server_id
        and (s.is_public = true or s.owner_id = auth.uid()::text or s.member_ids ? auth.uid()::text)
    )
  );

drop policy if exists "user_roles_write" on public.user_roles;
create policy "user_roles_write" on public.user_roles
  for all to authenticated
  using (
    public.has_server_permission(server_id, 'manage_roles')
    or public.has_server_permission(server_id, 'assign_roles')
    or public.has_server_permission(server_id, 'remove_roles')
  )
  with check (
    public.has_server_permission(server_id, 'manage_roles')
    or public.has_server_permission(server_id, 'assign_roles')
    or public.has_server_permission(server_id, 'remove_roles')
  );

drop policy if exists "cat_ow_read" on public.category_permission_overwrites;
create policy "cat_ow_read" on public.category_permission_overwrites
  for select to authenticated using (true);

drop policy if exists "cat_ow_write" on public.category_permission_overwrites;
create policy "cat_ow_write" on public.category_permission_overwrites
  for all to authenticated
  using (public.has_server_permission(server_id, 'manage_channels'))
  with check (public.has_server_permission(server_id, 'manage_channels'));

drop policy if exists "ch_ow_read" on public.channel_permission_overwrites;
create policy "ch_ow_read" on public.channel_permission_overwrites
  for select to authenticated using (true);

drop policy if exists "ch_ow_write" on public.channel_permission_overwrites;
create policy "ch_ow_write" on public.channel_permission_overwrites
  for all to authenticated
  using (public.has_server_permission(server_id, 'manage_channels'))
  with check (public.has_server_permission(server_id, 'manage_channels'));

drop policy if exists "user_ow_read" on public.user_permission_overwrites;
create policy "user_ow_read" on public.user_permission_overwrites
  for select to authenticated using (true);

drop policy if exists "user_ow_write" on public.user_permission_overwrites;
create policy "user_ow_write" on public.user_permission_overwrites
  for all to authenticated
  using (public.has_server_permission(server_id, 'manage_channels'))
  with check (public.has_server_permission(server_id, 'manage_channels'));

-- Audit Logs: strictly readable only by View Audit Log / Administrator / Server Owner
drop policy if exists "audit_logs_read" on public.audit_logs;
create policy "audit_logs_read" on public.audit_logs
  for select to authenticated using (
    public.has_server_permission(server_id, 'view_audit_log')
  );

drop policy if exists "audit_logs_insert" on public.audit_logs;
create policy "audit_logs_insert" on public.audit_logs
  for insert to authenticated with check (
    actor_id = auth.uid()::text
  );

-- Atomic RPC for optimistic-locked role version bump + audit logging
create or replace function public.insert_role_audit_log(
  p_id text,
  p_server_id text,
  p_actor_name text,
  p_target_id text,
  p_target_name text,
  p_action text,
  p_previous_values jsonb,
  p_new_values jsonb,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := auth.uid()::text;
begin
  if v_uid is null or v_uid = '' then
    raise exception 'Unauthorized';
  end if;
  insert into public.audit_logs (
    id, server_id, actor_id, actor_name, target_id, target_name,
    action, previous_values, new_values, reason, created_at_ms
  ) values (
    p_id, p_server_id, v_uid, p_actor_name, p_target_id, p_target_name,
    p_action, p_previous_values, p_new_values, p_reason, (extract(epoch from now()) * 1000)::bigint
  );
end;
$$;

grant execute on function public.insert_role_audit_log(text, text, text, text, text, text, jsonb, jsonb, text) to authenticated;

-- Seed granular permissions catalog
insert into public.permissions (key, category, label, description, is_privileged) values
  ('administrator', 'general', 'Administrator', 'Grants all normal server permissions and bypasses channel overwrites.', true),
  ('manage_server', 'general', 'Manage Server', 'Edit server settings and branding.', true),
  ('manage_roles', 'general', 'Manage Roles', 'Create, edit, reorder, and delete roles below highest role.', true),
  ('manage_channels', 'general', 'Manage Channels', 'Create, edit, delete channels and overwrites.', true),
  ('manage_expressions', 'general', 'Manage Expressions', 'Manage custom emojis, stickers, and sounds.', false),
  ('view_audit_log', 'general', 'View Audit Log', 'Inspect server administrative audit history.', true),
  ('manage_webhooks', 'general', 'Manage Webhooks', 'Create, edit, and delete webhooks.', true),
  ('manage_server_settings', 'general', 'Manage Server Settings', 'Adjust server preferences and safety.', true),
  ('create_invitations', 'general', 'Create Invitations', 'Generate invite links.', false),
  ('change_nickname', 'general', 'Change Nickname', 'Change own nickname.', false),
  ('manage_nicknames', 'general', 'Manage Nicknames', 'Manage other members nicknames.', true),
  ('manage_events', 'general', 'Manage Events', 'Manage community events.', false),
  ('manage_scheduled_events', 'general', 'Manage Scheduled Events', 'Manage scheduled events.', false),
  ('create_invite', 'membership', 'Create Invite', 'Create instant channel invites.', false),
  ('kick_members', 'membership', 'Kick Members', 'Kick members below highest role.', true),
  ('ban_members', 'membership', 'Ban Members', 'Ban or unban members below highest role.', true),
  ('timeout_members', 'membership', 'Timeout Members', 'Temporarily silence members.', true),
  ('manage_members', 'membership', 'Manage Members', 'Oversee server members.', true),
  ('assign_roles', 'membership', 'Assign Roles', 'Assign roles below highest role.', true),
  ('remove_roles', 'membership', 'Remove Roles', 'Remove roles below highest role.', true),
  ('view_member_list', 'membership', 'View Member List', 'View server member sidebar.', false),
  ('view_member_profiles', 'membership', 'View Member Profiles', 'View member profiles and badges.', false),
  ('view_channels', 'text', 'View Channels', 'View channels.', false),
  ('send_messages', 'text', 'Send Messages', 'Send messages in text channels.', false),
  ('send_messages_in_threads', 'text', 'Send Messages in Threads', 'Send messages in threads.', false),
  ('create_public_threads', 'text', 'Create Public Threads', 'Create public threads.', false),
  ('create_private_threads', 'text', 'Create Private Threads', 'Create private threads.', false),
  ('manage_threads', 'text', 'Manage Threads', 'Manage threads.', true),
  ('embed_links', 'text', 'Embed Links', 'Embed link previews.', false),
  ('attach_files', 'text', 'Attach Files', 'Attach files and media.', false),
  ('add_reactions', 'text', 'Add Reactions', 'Add reactions to messages.', false),
  ('use_external_emojis', 'text', 'Use External Emojis', 'Use external emojis.', false),
  ('use_external_stickers', 'text', 'Use External Stickers', 'Use external stickers.', false),
  ('mention_everyone', 'text', 'Mention @everyone', 'Mention @everyone.', true),
  ('mention_here', 'text', 'Mention @here', 'Mention @here.', true),
  ('mention_all_roles', 'text', 'Mention All Roles', 'Mention non-mentionable roles.', true),
  ('manage_messages', 'text', 'Manage Messages', 'Delete or moderate others messages.', true),
  ('pin_messages', 'text', 'Pin Messages', 'Pin or unpin messages.', true),
  ('read_message_history', 'text', 'Read Message History', 'Read past channel messages.', false),
  ('send_tts_messages', 'text', 'Send Text-to-Speech Messages', 'Send TTS messages.', false),
  ('use_application_commands', 'text', 'Use Application Commands', 'Use slash/bot commands.', false),
  ('send_voice_messages', 'text', 'Send Voice Messages', 'Send voice messages.', false),
  ('connect', 'voice', 'Connect', 'Join voice channels.', false),
  ('speak', 'voice', 'Speak', 'Speak in voice channels.', false),
  ('stream_video', 'voice', 'Stream / Video', 'Share screen or video.', false),
  ('use_voice_activity', 'voice', 'Use Voice Activity', 'Use voice activity detection.', false),
  ('priority_speaker', 'voice', 'Priority Speaker', 'Priority speaker in voice.', true),
  ('mute_members', 'voice', 'Mute Members', 'Server-mute members.', true),
  ('deafen_members', 'voice', 'Deafen Members', 'Server-deafen members.', true),
  ('move_members', 'voice', 'Move Members', 'Move members between voice channels.', true),
  ('set_voice_channel_status', 'voice', 'Set Voice Channel Status', 'Set voice channel status.', false),
  ('use_soundboard', 'voice', 'Use Soundboard', 'Use server soundboard.', false),
  ('use_external_sounds', 'voice', 'Use External Sounds', 'Use external soundboard clips.', false),
  ('create_posts', 'forum', 'Create Posts', 'Create forum posts.', false),
  ('reply_to_posts', 'forum', 'Reply to Posts', 'Reply to forum posts.', false),
  ('manage_posts', 'forum', 'Manage Posts', 'Manage forum posts.', true),
  ('manage_tags', 'forum', 'Manage Tags', 'Manage forum tags.', true),
  ('create_threads', 'forum', 'Create Threads', 'Create threads from posts.', false),
  ('archive_threads', 'forum', 'Archive Threads', 'Archive or unarchive threads.', true),
  ('lock_threads', 'forum', 'Lock Threads', 'Lock or unlock threads.', true),
  ('delete_posts', 'forum', 'Delete Posts', 'Delete forum posts.', true),
  ('manage_permissions', 'admin', 'Manage Permissions', 'Manage permissions and overwrites.', true),
  ('manage_integrations', 'admin', 'Manage Integrations', 'Manage server integrations.', true),
  ('manage_bots', 'admin', 'Manage Bots', 'Manage server bots.', true)
on conflict (key) do update set
  category = excluded.category,
  label = excluded.label,
  description = excluded.description,
  is_privileged = excluded.is_privileged;
