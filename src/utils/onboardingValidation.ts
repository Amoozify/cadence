import {
  AvatarPreset,
  DiscordServer,
  MemberPresence,
  PresenceStatus,
  UserProfile,
} from '../types/voice';

export const ACCOUNT_LIMITS = {
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 32,
  USERNAME_MIN: 3,
  USERNAME_MAX: 20,
  USERNAME_PATTERN: /^[a-z0-9_]+$/,
  CUSTOM_STATUS_MAX: 80,
  MESSAGE_MAX: 2000,
  SERVER_NAME_MIN: 2,
  SERVER_NAME_MAX: 40,
  CHANNEL_NAME_MIN: 2,
  CHANNEL_NAME_MAX: 32,
} as const;

export const CARTOON_AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'toon-1',
    label: 'Cobalt Cap',
    image: '/src/assets/images/toon_alex_chen_1797443901201.jpg',
  },
  {
    id: 'toon-2',
    label: 'Warm Beanie',
    image: '/src/assets/images/toon_elena_vance_1797443901684.jpg',
  },
  {
    id: 'toon-3',
    label: 'Denim Vibes',
    image: '/src/assets/images/toon_marcus_reed_1797443902280.jpg',
  },
  {
    id: 'toon-4',
    label: 'Sunny Hoodie',
    image: '/src/assets/images/toon_sora_takahashi_1797443902721.jpg',
  },
  {
    id: 'toon-5',
    label: 'Flannel Glasses',
    image: '/src/assets/images/toon_liam_kerr_1797443904567.jpg',
  },
];

export const VOSKCHAT_SERVER_LOGO =
  '/assets/aistudio/Gemini_Generated_Image_42b3883742c37a97_00a1bc96.png';

export const LOFI_CHILL_BOT_UID = 'bot-lofi-247';
export const HIPHOP_BOT_UID = 'bot-hiphop-247';
export const ROCK_BOT_UID = 'bot-rock-247';
export const POP_BOT_UID = 'bot-pop-247';
export const METAL_BOT_UID = 'bot-metal-247';

export type MusicChannelKind = 'lofi' | 'hiphop' | 'rock' | 'pop' | 'metal';

export function isHipHopChannel(
  channel?: { id?: string; name?: string } | null
): boolean {
  if (!channel) return false;
  const id = String(channel.id ?? '');
  return id === 'vc-hiphop' || id.startsWith('vc-hiphop-');
}

export function isRockChannel(
  channel?: { id?: string; name?: string } | null
): boolean {
  if (!channel) return false;
  const id = String(channel.id ?? '');
  return id === 'vc-rock' || id.startsWith('vc-rock-');
}

export function isPopChannel(
  channel?: { id?: string; name?: string } | null
): boolean {
  if (!channel) return false;
  const id = String(channel.id ?? '');
  return id === 'vc-pop' || id.startsWith('vc-pop-');
}

export function isMetalChannel(
  channel?: { id?: string; name?: string } | null
): boolean {
  if (!channel) return false;
  const id = String(channel.id ?? '');
  return id === 'vc-metal' || id.startsWith('vc-metal-');
}

export function getMusicChannelKind(
  channel?: { id?: string; kind?: 'voice' | 'chilling' } | null
): MusicChannelKind | null {
  if (!channel) return null;
  if (isHipHopChannel(channel)) return 'hiphop';
  if (isRockChannel(channel)) return 'rock';
  if (isPopChannel(channel)) return 'pop';
  if (isMetalChannel(channel)) return 'metal';
  if (isChillingChannel(channel)) return 'lofi';
  return null;
}

export function isChillingChannel(
  channel?: { id?: string; kind?: 'voice' | 'chilling' } | null
): boolean {
  if (!channel) return false;
  if (channel.kind === 'chilling') return true;
  const id = String(channel.id ?? '');
  return (
    id === 'vc-chilling' ||
    id.startsWith('vc-chilling-') ||
    id === 'vc-hiphop' ||
    id.startsWith('vc-hiphop-') ||
    id === 'vc-rock' ||
    id.startsWith('vc-rock-') ||
    id === 'vc-pop' ||
    id.startsWith('vc-pop-') ||
    id === 'vc-metal' ||
    id.startsWith('vc-metal-')
  );
}

export function createLofiBotPresence(
  serverId: string,
  channelId: string
): MemberPresence {
  return {
    uid: LOFI_CHILL_BOT_UID,
    displayName: 'Vosk Lofi Bot',
    username: 'lofi_247',
    avatar: VOSKCHAT_SERVER_LOGO,
    status: 'online',
    customStatus: 'LO-FI · Chill and calm · radiox.pro',
    isDirectoryListed: false,
    activeVoiceServerId: serverId,
    activeVoiceChannelId: channelId,
    isMuted: false,
    isDeafened: false,
    isSharingScreen: false,
    isBot: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  };
}

export function createHipHopBotPresence(
  serverId: string,
  channelId: string
): MemberPresence {
  return {
    uid: HIPHOP_BOT_UID,
    displayName: 'Vosk Hip-Hop Bot',
    username: 'hiphop_247',
    avatar: VOSKCHAT_SERVER_LOGO,
    status: 'online',
    customStatus: 'HIPHOP · English · radiox.pro',
    isDirectoryListed: false,
    activeVoiceServerId: serverId,
    activeVoiceChannelId: channelId,
    isMuted: false,
    isDeafened: false,
    isSharingScreen: false,
    isBot: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  };
}

export function createRockBotPresence(
  serverId: string,
  channelId: string
): MemberPresence {
  return {
    uid: ROCK_BOT_UID,
    displayName: 'Vosk Alternative Bot',
    username: 'rock_247',
    avatar: VOSKCHAT_SERVER_LOGO,
    status: 'online',
    customStatus: 'ALTERNATIVE · radiox.pro',
    isDirectoryListed: false,
    activeVoiceServerId: serverId,
    activeVoiceChannelId: channelId,
    isMuted: false,
    isDeafened: false,
    isSharingScreen: false,
    isBot: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  };
}

export function createPopBotPresence(
  serverId: string,
  channelId: string
): MemberPresence {
  return {
    uid: POP_BOT_UID,
    displayName: 'Vosk Pop Bot',
    username: 'pop_247',
    avatar: VOSKCHAT_SERVER_LOGO,
    status: 'online',
    customStatus: 'POP · English · radiox.pro',
    isDirectoryListed: false,
    activeVoiceServerId: serverId,
    activeVoiceChannelId: channelId,
    isMuted: false,
    isDeafened: false,
    isSharingScreen: false,
    isBot: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  };
}

export function createMetalBotPresence(
  serverId: string,
  channelId: string
): MemberPresence {
  return {
    uid: METAL_BOT_UID,
    displayName: 'Vosk Metal Bot',
    username: 'metal_247',
    avatar: VOSKCHAT_SERVER_LOGO,
    status: 'online',
    customStatus: 'METAL · Strong and heavy · radiox.pro',
    isDirectoryListed: false,
    activeVoiceServerId: serverId,
    activeVoiceChannelId: channelId,
    isMuted: false,
    isDeafened: false,
    isSharingScreen: false,
    isBot: true,
    createdAt: '2025-01-01T00:00:00.000Z',
  };
}

export function createMusicBotPresence(
  serverId: string,
  channel: { id: string; kind?: 'voice' | 'chilling' }
): MemberPresence {
  const kind = getMusicChannelKind(channel);
  if (kind === 'hiphop') return createHipHopBotPresence(serverId, channel.id);
  if (kind === 'rock') return createRockBotPresence(serverId, channel.id);
  if (kind === 'pop') return createPopBotPresence(serverId, channel.id);
  if (kind === 'metal') return createMetalBotPresence(serverId, channel.id);
  return createLofiBotPresence(serverId, channel.id);
}

export const DEFAULT_COMMUNITY_SERVER: DiscordServer = {
  id: 'cadence-community',
  ownerId: 'system',
  name: 'Voskchat Lounge',
  shortCode: 'VL',
  iconUrl: VOSKCHAT_SERVER_LOGO,
  isPublic: true,
  inviteCode: 'voskchat-lounge',
  memberIds: [],
  textChannels: [
    { id: 'general', name: 'general', topic: 'Main server hangout and chat' },
    { id: 'off-topic', name: 'off-topic', topic: 'Anything and everything' },
    { id: 'memes-media', name: 'memes-media', topic: 'Share funny moments and clips' },
  ],
  voiceChannels: [
    { id: 'vc-general', name: 'General', kind: 'voice' },
    { id: 'vc-gaming', name: 'Gaming', kind: 'voice' },
    { id: 'vc-chill', name: 'Chill Lounge', kind: 'voice' },
    { id: 'vc-chilling', name: 'Lo-Fi 24/7', kind: 'chilling' },
    { id: 'vc-hiphop', name: 'Hip-Hop 24/7', kind: 'chilling' },
    { id: 'vc-pop', name: 'Pop 24/7', kind: 'chilling' },
    { id: 'vc-metal', name: 'Metal 24/7', kind: 'chilling' },
  ],
};

export interface OnboardingDraft {
  displayName: string;
  username: string;
  avatar: string;
  status: PresenceStatus;
  customStatus: string;
  banner?: string;
  aboutMe?: string;
  accentColor?: string;
  profileEffect?: string;
  profileTheme?: string | null;
  theme?: string;
  soundEnabled?: boolean;
  developerMode?: boolean;
}

export interface OnboardingValidationErrors {
  displayName?: string;
  username?: string;
  avatar?: string;
}

export function sanitizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, ACCOUNT_LIMITS.USERNAME_MAX);
}

export function suggestUsernameFromName(name: string, email?: string | null): string {
  const base =
    name.trim().length >= 3
      ? name.trim()
      : (email ?? 'member').split('@')[0];
  const cleaned = sanitizeUsername(base).replace(/^_+|_+$/g, '');
  if (cleaned.length >= ACCOUNT_LIMITS.USERNAME_MIN) {
    return cleaned.slice(0, ACCOUNT_LIMITS.USERNAME_MAX);
  }
  return `${cleaned || 'user'}_dc`.slice(0, ACCOUNT_LIMITS.USERNAME_MAX);
}

export function validateProfileDraft(
  draft: Pick<OnboardingDraft, 'displayName' | 'username' | 'avatar'>
): OnboardingValidationErrors {
  const errors: OnboardingValidationErrors = {};
  const trimmedName = draft.displayName.trim();
  const normalizedUsername = draft.username.trim().toLowerCase().replace(/^@+/, '');

  if (
    trimmedName.length < ACCOUNT_LIMITS.DISPLAY_NAME_MIN ||
    trimmedName.length > ACCOUNT_LIMITS.DISPLAY_NAME_MAX
  ) {
    errors.displayName = `Display name must be ${ACCOUNT_LIMITS.DISPLAY_NAME_MIN}–${ACCOUNT_LIMITS.DISPLAY_NAME_MAX} characters.`;
  }

  if (
    normalizedUsername.length < ACCOUNT_LIMITS.USERNAME_MIN ||
    normalizedUsername.length > ACCOUNT_LIMITS.USERNAME_MAX ||
    !ACCOUNT_LIMITS.USERNAME_PATTERN.test(normalizedUsername)
  ) {
    errors.username = `Username must be ${ACCOUNT_LIMITS.USERNAME_MIN}–${ACCOUNT_LIMITS.USERNAME_MAX} lowercase letters, numbers, or underscores.`;
  }

  if (!draft.avatar.trim()) {
    errors.avatar = 'Choose a cartoon avatar to continue.';
  }

  return errors;
}

export function buildUserProfilePayload(
  uid: string,
  email: string,
  draft: OnboardingDraft
): UserProfile {
  return {
    uid: uid.slice(0, 128),
    email: (email || 'member@cadence.chat').slice(0, 200),
    displayName: draft.displayName.trim().slice(0, ACCOUNT_LIMITS.DISPLAY_NAME_MAX),
    username: draft.username
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .slice(0, ACCOUNT_LIMITS.USERNAME_MAX),
    avatar: draft.avatar.trim().slice(0, 5500000),
    status: draft.status,
    customStatus: draft.customStatus.trim().slice(0, ACCOUNT_LIMITS.CUSTOM_STATUS_MAX),
    onboardingCompleted: true,
    banner: draft.banner?.trim().slice(0, 5500000),
    aboutMe: draft.aboutMe?.trim().slice(0, 200),
    accentColor: draft.accentColor || '#4B55F6',
    profileEffect: draft.profileEffect || 'none',
    profileTheme: draft.profileTheme ?? null,
    theme: draft.theme || 'periwinkle',
    soundEnabled: draft.soundEnabled ?? true,
    developerMode: draft.developerMode ?? false,
  };
}

export function makeDmKey(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function filterMembersList(
  members: MemberPresence[],
  queryText: string
): MemberPresence[] {
  const q = queryText.trim().toLowerCase();
  if (!q) return members;
  return members.filter(
    (m) =>
      m.displayName.toLowerCase().includes(q) ||
      m.username.toLowerCase().includes(q) ||
      m.customStatus.toLowerCase().includes(q)
  );
}

export function toggleMessageReaction(
  reactions: Array<{ emoji: string; userIds: string[] }>,
  emoji: string,
  userId: string
): Array<{ emoji: string; userIds: string[] }> {
  const existing = reactions.find((r) => r.emoji === emoji);
  if (!existing) {
    if (reactions.length >= 15) return reactions;
    return [...reactions, { emoji, userIds: [userId] }];
  }
  const hasReacted = existing.userIds.includes(userId);
  const nextUsers = hasReacted
    ? existing.userIds.filter((id) => id !== userId)
    : [...existing.userIds, userId];

  if (nextUsers.length === 0) {
    return reactions.filter((r) => r.emoji !== emoji);
  }
  return reactions.map((r) =>
    r.emoji === emoji ? { ...r, userIds: nextUsers } : r
  );
}

export function generateInviteCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function extractInviteCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('?invite=')) {
      const url = new URL(
        trimmed.startsWith('http') ? trimmed : `https://cadence.app/${trimmed.replace(/^\/+/, '')}`
      );
      const param = url.searchParams.get('invite');
      if (param) return param.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase().slice(0, 24);
      const seg = url.pathname.split('/').filter(Boolean).pop() ?? '';
      return seg.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase().slice(0, 24);
    }
  } catch {
    // Fall back to direct sanitization
  }
  return trimmed
    .split('/')
    .filter(Boolean)
    .pop()!
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toLowerCase()
    .slice(0, 24);
}

export function isUserInServer(server: DiscordServer, uid: string): boolean {
  return (
    server.isPublic ||
    server.ownerId === uid ||
    server.memberIds.includes(uid)
  );
}

export function filterServerMembers(
  members: MemberPresence[],
  server: DiscordServer | null
): MemberPresence[] {
  if (!server) return members;
  if (server.isPublic) return members;
  return members.filter(
    (m) => m.uid === server.ownerId || server.memberIds.includes(m.uid)
  );
}

export function computeMutualServers(
  servers: DiscordServer[],
  selfUid: string,
  targetUid: string
): DiscordServer[] {
  return servers.filter(
    (s) => isUserInServer(s, selfUid) && isUserInServer(s, targetUid)
  );
}

export interface ParsedMessageReply {
  authorName: string;
  messageId?: string;
  snippet: string;
}

const REPLY_PREFIX_REGEX =
  /^\[\[reply:@([^|\]]+?)(?:\|id=([^|\]]+))?\|([^\]]*)\]\]\n([\s\S]*)$/;

export function parseReplyMessage(rawContent: string): {
  replyTo: ParsedMessageReply | null;
  body: string;
} {
  const match = rawContent.match(REPLY_PREFIX_REGEX);
  if (!match) {
    return { replyTo: null, body: rawContent };
  }
  const messageId = match[2]?.trim();
  return {
    replyTo: {
      authorName: match[1].trim(),
      ...(messageId ? { messageId } : {}),
      snippet: match[3].trim(),
    },
    body: match[4],
  };
}

export function encodeReplyMessage(
  replyTo: { id?: string; authorName: string; content: string } | null,
  body: string
): string {
  const cleanBody = body.trim();
  if (!cleanBody) return '';
  if (!replyTo) return cleanBody.slice(0, ACCOUNT_LIMITS.MESSAGE_MAX);

  const parsedTarget = parseReplyMessage(replyTo.content);
  const cleanAuthor =
    replyTo.authorName.replace(/[|\]]/g, '').trim().slice(0, 32) || 'Member';
  const cleanId = replyTo.id
    ? replyTo.id.replace(/[|\]]/g, '').trim().slice(0, 80)
    : '';
  const cleanSnippet = parsedTarget.body
    .replace(/\s+/g, ' ')
    .replace(/[|\]]/g, '')
    .trim()
    .slice(0, 72);
  return `[[reply:@${cleanAuthor}${cleanId ? `|id=${cleanId}` : ''}|${cleanSnippet}]]\n${cleanBody}`.slice(
    0,
    ACCOUNT_LIMITS.MESSAGE_MAX
  );
}

export function shouldGroupWithPrevious(
  previous: { authorUid: string } | undefined,
  current: { authorUid: string; content: string }
): boolean {
  if (!previous) return false;
  if (previous.authorUid !== current.authorUid) return false;
  return parseReplyMessage(current.content).replyTo === null;
}

export function resolvePendingTimestampMs(
  docId: string,
  rawCreatedAt: unknown,
  fallbackNowMs: number = Date.now()
): number {
  if (
    rawCreatedAt &&
    typeof rawCreatedAt === 'object' &&
    'toMillis' in rawCreatedAt &&
    typeof (rawCreatedAt as { toMillis?: () => number }).toMillis === 'function'
  ) {
    return (rawCreatedAt as { toMillis: () => number }).toMillis();
  }
  const match = docId.match(/-(\d{12,15})$/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return fallbackNowMs;
}

export function extractInviteCodesFromText(text: string): string[] {
  const regex = /(?:https?:\/\/[^\s]+)?\/?\?invite=([a-zA-Z0-9_-]{4,24})/g;
  const codes = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match[1]) codes.add(match[1].toLowerCase());
  }
  return Array.from(codes);
}

