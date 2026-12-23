import { evaluateMemberPermissions } from '../lib/rolesEngine';
import {
  ChannelPermissionRole,
  DiscordServer,
  PermissionOverwrite,
  TextChannel,
  VoiceChannel,
} from '../types/voice';
import { parseRichMessage } from './chatPayloads';
import {
  DEFAULT_COMMUNITY_SERVER,
  isChillingChannel,
} from './onboardingValidation';

export const ALL_CHANNEL_PERMISSION_ROLES: ChannelPermissionRole[] = [
  'owner',
  'admin',
  'moderator',
  'vip',
  'member',
];

export const CHANNEL_PERMISSION_ROLE_LABELS: Record<
  ChannelPermissionRole,
  string
> = {
  owner: 'Owner',
  admin: 'Admin',
  moderator: 'Moderator',
  vip: 'VIP',
  member: 'Member',
};

export function sanitizeChannelPermissionRoles(
  raw: unknown
): ChannelPermissionRole[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const valid = new Set<ChannelPermissionRole>(ALL_CHANNEL_PERMISSION_ROLES);
  const filtered = Array.from(
    new Set(
      raw.filter(
        (r): r is ChannelPermissionRole =>
          typeof r === 'string' && valid.has(r as ChannelPermissionRole)
      )
    )
  );
  if (filtered.length === 0 || filtered.length >= ALL_CHANNEL_PERMISSION_ROLES.length) {
    return undefined;
  }
  if (!filtered.includes('owner')) {
    filtered.unshift('owner');
  }
  return filtered;
}

export function getUserChannelPermissionRole(
  srv: DiscordServer | null | undefined,
  uid: string,
  isHubPrivileged = false
): ChannelPermissionRole {
  if (isHubPrivileged || (srv && srv.ownerId === uid)) {
    return 'owner';
  }
  const role = srv?.memberRoles?.[uid];
  if (
    role === 'admin' ||
    role === 'moderator' ||
    role === 'vip' ||
    role === 'member'
  ) {
    return role;
  }
  return 'member';
}

export function isChannelRoleRestricted(
  allowedRoles?: ChannelPermissionRole[]
): boolean {
  return (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    allowedRoles.length < ALL_CHANNEL_PERMISSION_ROLES.length
  );
}

export function isChannelPermissionRestricted(
  channel:
    | {
        allowedWriteRoles?: ChannelPermissionRole[];
        allowedSpeakRoles?: ChannelPermissionRole[];
        permissionOverwrites?: PermissionOverwrite[];
      }
    | null
    | undefined
): boolean {
  if (!channel) return false;
  if (Array.isArray(channel.permissionOverwrites) && channel.permissionOverwrites.length > 0) {
    return true;
  }
  return (
    isChannelRoleRestricted(channel.allowedWriteRoles) ||
    isChannelRoleRestricted(channel.allowedSpeakRoles)
  );
}

export function canUserWriteInChannel(
  srv: DiscordServer | null | undefined,
  channel:
    | Pick<TextChannel, 'allowedWriteRoles'>
    | (Pick<TextChannel, 'allowedWriteRoles' | 'permissionOverwrites' | 'categoryId' | 'syncWithCategory'> & {
        id?: string;
        name?: string;
        topic?: string;
      })
    | null
    | undefined,
  uid: string,
  isHubPrivileged = false
): boolean {
  if (!channel) return true;
  if (isHubPrivileged || (srv && srv.ownerId === uid)) {
    return true;
  }
  const hasGranular =
    Boolean(srv?.roles?.length) ||
    Boolean((channel as TextChannel).permissionOverwrites?.length) ||
    Boolean(
      (channel as TextChannel).categoryId &&
        srv?.categories?.some(
          (c) =>
            c.id === (channel as TextChannel).categoryId &&
            Boolean(c.permissionOverwrites?.length)
        )
    );
  if (srv && hasGranular) {
    const ev = evaluateMemberPermissions(srv, uid, {
      channel: channel as TextChannel,
      channelKind: 'text',
      isHubPrivileged,
    });
    return Boolean(ev.effective.send_messages);
  }
  if (!isChannelRoleRestricted(channel.allowedWriteRoles)) {
    return true;
  }
  const effectiveRole = getUserChannelPermissionRole(srv, uid, isHubPrivileged);
  return channel.allowedWriteRoles!.includes(effectiveRole);
}

export function canUserSpeakInVoiceChannel(
  srv: DiscordServer | null | undefined,
  channel:
    | (Pick<VoiceChannel, 'id' | 'kind' | 'allowedSpeakRoles'> &
        Partial<Pick<VoiceChannel, 'permissionOverwrites' | 'categoryId' | 'syncWithCategory' | 'name'>>)
    | null
    | undefined,
  uid: string,
  isHubPrivileged = false
): boolean {
  if (
    srv?.id === DEFAULT_COMMUNITY_SERVER.id &&
    channel &&
    isChillingChannel(channel)
  ) {
    return false;
  }
  if (!channel) return true;
  if (isHubPrivileged || (srv && srv.ownerId === uid)) {
    return true;
  }
  const hasGranular =
    Boolean(srv?.roles?.length) ||
    Boolean(channel.permissionOverwrites?.length) ||
    Boolean(
      channel.categoryId &&
        srv?.categories?.some(
          (c) =>
            c.id === channel.categoryId &&
            Boolean(c.permissionOverwrites?.length)
        )
    );
  if (srv && hasGranular) {
    const ev = evaluateMemberPermissions(srv, uid, {
      channel: channel as VoiceChannel,
      channelKind: 'voice',
      isHubPrivileged,
    });
    return Boolean(ev.effective.speak);
  }
  if (!isChannelRoleRestricted(channel.allowedSpeakRoles)) {
    return true;
  }
  const effectiveRole = getUserChannelPermissionRole(srv, uid, isHubPrivileged);
  return channel.allowedSpeakRoles!.includes(effectiveRole);
}

export function formatAllowedRolesSummary(
  allowedRoles?: ChannelPermissionRole[]
): string {
  if (!isChannelRoleRestricted(allowedRoles)) {
    return 'Everyone';
  }
  const ordered = ALL_CHANNEL_PERMISSION_ROLES.filter((r) =>
    allowedRoles!.includes(r)
  );
  if (ordered.length === 1 && ordered[0] === 'owner') {
    return 'Owner only';
  }
  const labels = ordered.map((r) => CHANNEL_PERMISSION_ROLE_LABELS[r]);
  if (labels.length === 2) {
    return `${labels[0]} & ${labels[1]}`;
  }
  if (labels.length > 2) {
    return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
  }
  return labels[0] ?? 'Staff';
}

const EVERYONE_MENTION_RE =
  /(^|[\s\u200c])@everyone(?=$|[\s.,!?:;'"()\[\]{}،؛])/i;

export function hasEveryoneMention(rawContent: string): boolean {
  if (!rawContent) return false;
  const parsed = parseRichMessage(rawContent);
  const textToCheck = parsed.body || rawContent;
  return EVERYONE_MENTION_RE.test(textToCheck);
}

export function hasUserMention(
  rawContent: string,
  username?: string
): boolean {
  if (!rawContent) return false;
  if (hasEveryoneMention(rawContent)) return true;
  if (!username) return false;
  const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `(^|[\\s\\u200c])@${escaped}(?=$|[\\s.,!?:;'"()\\[\\]{}،؛])`,
    'i'
  );
  const parsed = parseRichMessage(rawContent);
  return re.test(parsed.body || rawContent);
}

const ANY_HANDLE_MENTION_RE =
  /(?:^|[\s\u200c])@([a-z0-9_]+)(?=$|[\s.,!?:;'"()\[\]{}،؛])/gi;

export function extractMentionedHandles(rawContent: string): string[] {
  if (!rawContent) return [];
  const parsed = parseRichMessage(rawContent);
  const textToCheck = parsed.body || rawContent;
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  ANY_HANDLE_MENTION_RE.lastIndex = 0;
  while ((match = ANY_HANDLE_MENTION_RE.exec(textToCheck)) !== null) {
    if (match[1]) {
      found.add(match[1].toLowerCase());
    }
  }
  return Array.from(found);
}

