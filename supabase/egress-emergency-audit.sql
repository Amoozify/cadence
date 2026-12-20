-- =========================================================================
-- Voskchat Emergency Supabase Egress Audit & Cleanup Script
-- Run this in Supabase Dashboard -> SQL Editor to see EXACTLY what is
-- still generating egress (table sizes, legacy base64 rows, Realtime WAL).
-- =========================================================================

-- 1) Check table sizes & row counts
select
  relname as table_name,
  n_live_tup as approx_rows,
  pg_size_pretty(pg_total_relation_size(relid)) as total_size
from pg_stat_user_tables
where schemaname = 'public'
order by pg_total_relation_size(relid) desc;

-- 2) Check if ANY tables are still attached to supabase_realtime publication
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime';

-- 3) Check REPLICA IDENTITY mode (should be 'd' = DEFAULT, NOT 'f' = FULL)
select c.relname as table_name, c.relreplident
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('members', 'servers', 'server_messages', 'dm_messages', 'friend_relations');

-- 4) Find legacy inline base64 data: blobs eating egress on every read!
select 'server_messages.content' as field, count(*) as rows, pg_size_pretty(coalesce(sum(octet_length(content)),0)) as bytes
from public.server_messages where content like '%data:%' and octet_length(content) > 4096
union all
select 'server_messages.author_avatar', count(*), pg_size_pretty(coalesce(sum(octet_length(author_avatar)),0))
from public.server_messages where author_avatar like 'data:%' and octet_length(author_avatar) > 4096
union all
select 'dm_messages.content', count(*), pg_size_pretty(coalesce(sum(octet_length(content)),0))
from public.dm_messages where content like '%data:%' and octet_length(content) > 4096
union all
select 'dm_messages.author_avatar', count(*), pg_size_pretty(coalesce(sum(octet_length(author_avatar)),0))
from public.dm_messages where author_avatar like 'data:%' and octet_length(author_avatar) > 4096
union all
select 'users.avatar', count(*), pg_size_pretty(coalesce(sum(octet_length(avatar)),0))
from public.users where avatar like 'data:%' and octet_length(avatar) > 4096
union all
select 'users.banner', count(*), pg_size_pretty(coalesce(sum(octet_length(banner)),0))
from public.users where banner like 'data:%' and octet_length(banner) > 4096
union all
select 'members.avatar', count(*), pg_size_pretty(coalesce(sum(octet_length(avatar)),0))
from public.members where avatar like 'data:%' and octet_length(avatar) > 4096
union all
select 'servers.text_channels', count(*), pg_size_pretty(coalesce(sum(octet_length(text_channels::text)),0))
from public.servers where text_channels::text like '%data:%' and octet_length(text_channels::text) > 4096;

-- =========================================================================
-- 5) SAFE IMMEDIATE CLEANUP (uncomment and run AFTER inspecting #1-#4):
-- =========================================================================
/*
-- Disable Realtime WAL broadcasting completely
alter table if exists public.members replica identity default;
alter table if exists public.servers replica identity default;
alter table if exists public.server_messages replica identity default;
alter table if exists public.dm_messages replica identity default;
alter table if exists public.friend_relations replica identity default;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime drop table public.members; exception when others then null; end;
    begin alter publication supabase_realtime drop table public.servers; exception when others then null; end;
    begin alter publication supabase_realtime drop table public.server_messages; exception when others then null; end;
    begin alter publication supabase_realtime drop table public.dm_messages; exception when others then null; end;
    begin alter publication supabase_realtime drop table public.friend_relations; exception when others then null; end;
  end if;
end $$;

-- Delete huge legacy base64 banner rows stored inside server_messages
delete from public.server_messages
where channel_id = '__vosk_deco_meta__'
  and author_name = '__sys_banner__'
  and content like 'data:%';

-- Clear huge legacy base64 banners on users/members
update public.users set banner = '' where banner like 'data:%' and octet_length(banner) > 4096;
update public.members set banner = '' where banner like 'data:%' and octet_length(banner) > 4096;

-- Clear duplicated huge base64 avatars copied onto every message row
update public.server_messages set author_avatar = '' where author_avatar like 'data:%' and octet_length(author_avatar) > 4096;
update public.dm_messages set author_avatar = '' where author_avatar like 'data:%' and octet_length(author_avatar) > 4096;
*/
