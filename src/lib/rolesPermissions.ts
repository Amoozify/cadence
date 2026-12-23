export type PermissionCategoryId =
  | 'general'
  | 'membership'
  | 'text'
  | 'voice'
  | 'forum'
  | 'admin';

export type PermissionState = 'allow' | 'deny' | 'inherit';

export type PermissionKey =
  // General Server Permissions
  | 'administrator'
  | 'manage_server'
  | 'manage_roles'
  | 'manage_channels'
  | 'manage_expressions'
  | 'view_audit_log'
  | 'manage_webhooks'
  | 'manage_server_settings'
  | 'create_invitations'
  | 'change_nickname'
  | 'manage_nicknames'
  | 'manage_events'
  | 'manage_scheduled_events'
  // Membership Permissions
  | 'create_invite'
  | 'kick_members'
  | 'ban_members'
  | 'timeout_members'
  | 'manage_members'
  | 'assign_roles'
  | 'remove_roles'
  | 'view_member_list'
  | 'view_member_profiles'
  // Text Channel Permissions
  | 'view_channels'
  | 'send_messages'
  | 'send_messages_in_threads'
  | 'create_public_threads'
  | 'create_private_threads'
  | 'manage_threads'
  | 'embed_links'
  | 'attach_files'
  | 'add_reactions'
  | 'use_external_emojis'
  | 'use_external_stickers'
  | 'mention_everyone'
  | 'mention_here'
  | 'mention_all_roles'
  | 'manage_messages'
  | 'pin_messages'
  | 'read_message_history'
  | 'send_tts_messages'
  | 'use_application_commands'
  | 'send_voice_messages'
  // Voice Channel Permissions
  | 'connect'
  | 'speak'
  | 'stream_video'
  | 'use_voice_activity'
  | 'priority_speaker'
  | 'mute_members'
  | 'deafen_members'
  | 'move_members'
  | 'set_voice_channel_status'
  | 'use_soundboard'
  | 'use_external_sounds'
  // Forum and Thread Permissions
  | 'create_posts'
  | 'reply_to_posts'
  | 'manage_posts'
  | 'manage_tags'
  | 'create_threads'
  | 'archive_threads'
  | 'lock_threads'
  | 'delete_posts'
  // Administrative Permissions (unique keys; shared admin keys also appear under admin tab)
  | 'manage_permissions'
  | 'manage_integrations'
  | 'manage_bots';

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  category: PermissionCategoryId;
  /** Additional categories where this permission should also be surfaced in the UI. */
  alsoInCategories?: PermissionCategoryId[];
  /** Marks high-risk privileges that trigger extra escalation checks & warnings. */
  isPrivileged?: boolean;
  /** Scope hint for channel override editors. */
  channelScope?: 'server' | 'text' | 'voice' | 'all';
}

export interface PermissionCategoryMeta {
  id: PermissionCategoryId;
  label: string;
  description: string;
}

export const PERMISSION_CATEGORIES: PermissionCategoryMeta[] = [
  {
    id: 'general',
    label: 'General Server Permissions',
    description: 'Core server configuration, roles, channels, events, and invites.',
  },
  {
    id: 'membership',
    label: 'Membership Permissions',
    description: 'Inviting, moderating, viewing, and managing server members.',
  },
  {
    id: 'text',
    label: 'Text Channel Permissions',
    description: 'Messaging, media, threads, reactions, mentions, and message moderation.',
  },
  {
    id: 'voice',
    label: 'Voice Channel Permissions',
    description: 'Joining voice rooms, speaking, streaming, soundboard, and voice moderation.',
  },
  {
    id: 'forum',
    label: 'Forum & Thread Permissions',
    description: 'Creating, replying to, tagging, locking, and moderating posts and threads.',
  },
  {
    id: 'admin',
    label: 'Administrative Permissions',
    description: 'Elevated governance, permissions engine, bots, webhooks, and audit logs.',
  },
];

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // General Server Permissions
  {
    key: 'administrator',
    label: 'Administrator',
    description: 'Grants all normal server permissions and bypasses channel overwrites.',
    category: 'general',
    alsoInCategories: ['admin'],
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'manage_server',
    label: 'Manage Server',
    description: 'Edit server name, icon, description, slowmode, and discovery settings.',
    category: 'general',
    alsoInCategories: ['admin'],
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'manage_roles',
    label: 'Manage Roles',
    description: 'Create, edit, reorder, and delete roles ranked below your highest role.',
    category: 'general',
    alsoInCategories: ['admin'],
    isPrivileged: true,
    channelScope: 'all',
  },
  {
    key: 'manage_channels',
    label: 'Manage Channels',
    description: 'Create, edit, reorder, delete channels, categories, and channel overwrites.',
    category: 'general',
    alsoInCategories: ['admin'],
    isPrivileged: true,
    channelScope: 'all',
  },
  {
    key: 'manage_expressions',
    label: 'Manage Expressions',
    description: 'Create, rename, and remove custom emojis, stickers, and sounds.',
    category: 'general',
    channelScope: 'server',
  },
  {
    key: 'view_audit_log',
    label: 'View Audit Log',
    description: 'Inspect server administrative, role, permission, and moderation history.',
    category: 'general',
    alsoInCategories: ['admin'],
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'manage_webhooks',
    label: 'Manage Webhooks',
    description: 'Create, edit, and delete server or channel webhooks.',
    category: 'general',
    alsoInCategories: ['admin'],
    isPrivileged: true,
    channelScope: 'all',
  },
  {
    key: 'manage_server_settings',
    label: 'Manage Server Settings',
    description: 'Adjust general workspace preferences, welcome notes, and safety options.',
    category: 'general',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'create_invitations',
    label: 'Create Invitations',
    description: 'Generate and share server invitation links and codes.',
    category: 'general',
    channelScope: 'all',
  },
  {
    key: 'change_nickname',
    label: 'Change Nickname',
    description: 'Allow members to change their own display nickname inside this server.',
    category: 'general',
    channelScope: 'server',
  },
  {
    key: 'manage_nicknames',
    label: 'Manage Nicknames',
    description: 'Edit nicknames of members positioned below your highest role.',
    category: 'general',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'manage_events',
    label: 'Manage Events',
    description: 'Create, modify, and cancel server community events.',
    category: 'general',
    channelScope: 'server',
  },
  {
    key: 'manage_scheduled_events',
    label: 'Manage Scheduled Events',
    description: 'Schedule, reschedule, and publish recurring server events.',
    category: 'general',
    channelScope: 'server',
  },

  // Membership Permissions
  {
    key: 'create_invite',
    label: 'Create Invite',
    description: 'Create instant invites for channels and onboarding.',
    category: 'membership',
    channelScope: 'all',
  },
  {
    key: 'kick_members',
    label: 'Kick Members',
    description: 'Remove members ranked below your highest role from the server.',
    category: 'membership',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'ban_members',
    label: 'Ban Members',
    description: 'Permanently ban or unban members ranked below your highest role.',
    category: 'membership',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'timeout_members',
    label: 'Timeout Members',
    description: 'Temporarily silence members in text and voice channels.',
    category: 'membership',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'manage_members',
    label: 'Manage Members',
    description: 'Oversee server membership directory and bulk member actions.',
    category: 'membership',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'assign_roles',
    label: 'Assign Roles',
    description: 'Assign assignable roles positioned below your highest role.',
    category: 'membership',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'remove_roles',
    label: 'Remove Roles',
    description: 'Remove roles positioned below your highest role from members.',
    category: 'membership',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'view_member_list',
    label: 'View Member List',
    description: 'See online, hoisted, and offline members in the member sidebar.',
    category: 'membership',
    channelScope: 'server',
  },
  {
    key: 'view_member_profiles',
    label: 'View Member Profiles',
    description: 'Open member cards, role badges, and server profile details.',
    category: 'membership',
    channelScope: 'server',
  },

  // Text Channel Permissions
  {
    key: 'view_channels',
    label: 'View Channels',
    description: 'View text, voice, and forum channels in the sidebar.',
    category: 'text',
    channelScope: 'all',
  },
  {
    key: 'send_messages',
    label: 'Send Messages',
    description: 'Post messages inside text channels.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'send_messages_in_threads',
    label: 'Send Messages in Threads',
    description: 'Reply inside active public and private threads.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'create_public_threads',
    label: 'Create Public Threads',
    description: 'Start threads visible to everyone who can view the channel.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'create_private_threads',
    label: 'Create Private Threads',
    description: 'Start invite-only threads inside a text channel.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'manage_threads',
    label: 'Manage Threads',
    description: 'Rename, archive, lock, delete, and manage slowmode on threads.',
    category: 'text',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'embed_links',
    label: 'Embed Links',
    description: 'Display rich link preview cards for URLs posted in chat.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'attach_files',
    label: 'Attach Files',
    description: 'Upload images, videos, audio, and documents to messages.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'add_reactions',
    label: 'Add Reactions',
    description: 'Add new emoji reactions to existing messages.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'use_external_emojis',
    label: 'Use External Emojis',
    description: 'Use custom emojis from other servers and community packs.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'use_external_stickers',
    label: 'Use External Stickers',
    description: 'Send stickers from other servers and global collections.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'mention_everyone',
    label: 'Mention @everyone',
    description: 'Notify every member of the server or channel with @everyone.',
    category: 'text',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'mention_here',
    label: 'Mention @here',
    description: 'Notify currently online members with @here.',
    category: 'text',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'mention_all_roles',
    label: 'Mention All Roles',
    description: 'Mention any role even if it is not marked as mentionable.',
    category: 'text',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'manage_messages',
    label: 'Manage Messages',
    description: 'Delete or moderate messages sent by other members.',
    category: 'text',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'pin_messages',
    label: 'Pin Messages',
    description: 'Pin and unpin important messages in a channel.',
    category: 'text',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'read_message_history',
    label: 'Read Message History',
    description: 'Scroll back and read earlier messages sent before joining.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'send_tts_messages',
    label: 'Send Text-to-Speech Messages',
    description: 'Send messages read aloud via text-to-speech.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'use_application_commands',
    label: 'Use Application Commands',
    description: 'Invoke slash commands and interactive bot commands.',
    category: 'text',
    channelScope: 'text',
  },
  {
    key: 'send_voice_messages',
    label: 'Send Voice Messages',
    description: 'Record and send voice note messages in text channels.',
    category: 'text',
    channelScope: 'text',
  },

  // Voice Channel Permissions
  {
    key: 'connect',
    label: 'Connect',
    description: 'Join voice channels and listen to active rooms.',
    category: 'voice',
    channelScope: 'voice',
  },
  {
    key: 'speak',
    label: 'Speak',
    description: 'Transmit microphone audio inside voice channels.',
    category: 'voice',
    channelScope: 'voice',
  },
  {
    key: 'stream_video',
    label: 'Stream / Video',
    description: 'Share screen, video camera, or live game streams.',
    category: 'voice',
    channelScope: 'voice',
  },
  {
    key: 'use_voice_activity',
    label: 'Use Voice Activity',
    description: 'Speak using automatic voice detection instead of push-to-talk.',
    category: 'voice',
    channelScope: 'voice',
  },
  {
    key: 'priority_speaker',
    label: 'Priority Speaker',
    description: 'Lower other speakers volume automatically when talking.',
    category: 'voice',
    isPrivileged: true,
    channelScope: 'voice',
  },
  {
    key: 'mute_members',
    label: 'Mute Members',
    description: 'Server-mute members inside voice channels.',
    category: 'voice',
    isPrivileged: true,
    channelScope: 'voice',
  },
  {
    key: 'deafen_members',
    label: 'Deafen Members',
    description: 'Server-deafen members inside voice channels.',
    category: 'voice',
    isPrivileged: true,
    channelScope: 'voice',
  },
  {
    key: 'move_members',
    label: 'Move Members',
    description: 'Move connected members between voice channels.',
    category: 'voice',
    isPrivileged: true,
    channelScope: 'voice',
  },
  {
    key: 'set_voice_channel_status',
    label: 'Set Voice Channel Status',
    description: 'Update the active topic status banner on voice channels.',
    category: 'voice',
    channelScope: 'voice',
  },
  {
    key: 'use_soundboard',
    label: 'Use Soundboard',
    description: 'Trigger server soundboard clips during voice sessions.',
    category: 'voice',
    channelScope: 'voice',
  },
  {
    key: 'use_external_sounds',
    label: 'Use External Sounds',
    description: 'Play sounds imported from outside this server.',
    category: 'voice',
    channelScope: 'voice',
  },

  // Forum and Thread Permissions
  {
    key: 'create_posts',
    label: 'Create Posts',
    description: 'Publish new posts in forum and discussion channels.',
    category: 'forum',
    channelScope: 'text',
  },
  {
    key: 'reply_to_posts',
    label: 'Reply to Posts',
    description: 'Comment and reply within forum posts.',
    category: 'forum',
    channelScope: 'text',
  },
  {
    key: 'manage_posts',
    label: 'Manage Posts',
    description: 'Edit, pin, feature, and organize forum posts.',
    category: 'forum',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'manage_tags',
    label: 'Manage Tags',
    description: 'Create, rename, color, and delete forum tags.',
    category: 'forum',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'create_threads',
    label: 'Create Threads',
    description: 'Open new discussion threads from posts or messages.',
    category: 'forum',
    channelScope: 'text',
  },
  {
    key: 'archive_threads',
    label: 'Archive Threads',
    description: 'Close or unarchive discussion threads.',
    category: 'forum',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'lock_threads',
    label: 'Lock Threads',
    description: 'Lock threads to prevent additional replies.',
    category: 'forum',
    isPrivileged: true,
    channelScope: 'text',
  },
  {
    key: 'delete_posts',
    label: 'Delete Posts',
    description: 'Permanently delete forum posts and thread replies.',
    category: 'forum',
    isPrivileged: true,
    channelScope: 'text',
  },

  // Administrative Permissions (unique keys)
  {
    key: 'manage_permissions',
    label: 'Manage Permissions',
    description: 'Configure granular role permissions and channel/category overwrites.',
    category: 'admin',
    isPrivileged: true,
    channelScope: 'all',
  },
  {
    key: 'manage_integrations',
    label: 'Manage Integrations',
    description: 'Connect and administer third-party apps and server integrations.',
    category: 'admin',
    isPrivileged: true,
    channelScope: 'server',
  },
  {
    key: 'manage_bots',
    label: 'Manage Bots',
    description: 'Add, configure, authorize, and remove server automation bots.',
    category: 'admin',
    isPrivileged: true,
    channelScope: 'server',
  },
];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_DEFINITIONS.map(
  (def) => def.key
);

export const PERMISSION_BY_KEY: Record<PermissionKey, PermissionDefinition> =
  Object.fromEntries(
    PERMISSION_DEFINITIONS.map((def) => [def.key, def])
  ) as Record<PermissionKey, PermissionDefinition>;

export const PRIVILEGED_PERMISSION_KEYS: Set<PermissionKey> = new Set(
  PERMISSION_DEFINITIONS.filter((def) => def.isPrivileged).map((def) => def.key)
);

export function getPermissionsForCategory(
  category: PermissionCategoryId
): PermissionDefinition[] {
  return PERMISSION_DEFINITIONS.filter(
    (def) =>
      def.category === category ||
      (def.alsoInCategories?.includes(category) ?? false)
  );
}

export function isValidPermissionKey(key: string): key is PermissionKey {
  return key in PERMISSION_BY_KEY;
}

export const DEFAULT_EVERYONE_PERMISSIONS: PermissionKey[] = [
  'view_channels',
  'view_member_list',
  'view_member_profiles',
  'create_invite',
  'create_invitations',
  'change_nickname',
  'send_messages',
  'send_messages_in_threads',
  'create_public_threads',
  'embed_links',
  'attach_files',
  'add_reactions',
  'use_external_emojis',
  'use_external_stickers',
  'read_message_history',
  'use_application_commands',
  'send_voice_messages',
  'connect',
  'speak',
  'stream_video',
  'use_voice_activity',
  'use_soundboard',
  'create_posts',
  'reply_to_posts',
  'create_threads',
];

export const DEFAULT_VIP_PERMISSIONS: PermissionKey[] = [
  ...DEFAULT_EVERYONE_PERMISSIONS,
  'create_private_threads',
  'priority_speaker',
  'use_external_sounds',
  'set_voice_channel_status',
  'mention_here',
];

export const DEFAULT_MODERATOR_PERMISSIONS: PermissionKey[] = [
  ...DEFAULT_VIP_PERMISSIONS,
  'kick_members',
  'ban_members',
  'timeout_members',
  'manage_members',
  'manage_nicknames',
  'manage_messages',
  'pin_messages',
  'manage_threads',
  'manage_posts',
  'manage_tags',
  'archive_threads',
  'lock_threads',
  'delete_posts',
  'mute_members',
  'deafen_members',
  'move_members',
  'mention_everyone',
  'mention_all_roles',
  'manage_events',
  'manage_scheduled_events',
  'view_audit_log',
  'assign_roles',
  'remove_roles',
];

export const DEFAULT_ADMIN_PERMISSIONS: PermissionKey[] = [
  ...ALL_PERMISSION_KEYS,
];

export const ROLE_COLOR_PRESETS: string[] = [
  '#4B55F6',
  '#F43F5E',
  '#10B981',
  '#F59E0B',
  '#FDE047',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#3B82F6',
  '#EF4444',
  '#84CC16',
  '#14B8A6',
  '#F97316',
  '#6366F1',
  '#94A3B8',
];

export const ROLE_ICON_PRESETS: string[] = [
  '🛡️',
  '👑',
  '⚡',
  '🔥',
  '💎',
  '⭐',
  '🎧',
  '🎮',
  '🚀',
  '🧠',
  '🎨',
  '🛠️',
  '🤖',
  '🎵',
  '🏆',
  '✨',
  '🔒',
  '📢',
  '🌟',
  '🦊',
];
