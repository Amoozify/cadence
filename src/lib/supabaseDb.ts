import {
  ChannelMessage,
  DirectMessage,
  DiscordServer,
  FriendRelation,
  HubRole,
  MemberPresence,
  MessageReaction,
  PresenceStatus,
  PurchaseInvoice,
  RoleAssignmentHistoryEntry,
  ServerAuditLogEntry,
  ServerCategory,
  ServerCustomRole,
  ServerRole,
  TextChannel,
  UserProfile,
  UserQuestState,
  UserVcoinGift,
  VoiceChannel,
  VoskPlusTier,
} from '../types/voice';
import { sanitizeOverwrites } from './rolesEngine';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  DEFAULT_COMMUNITY_SERVER,
  VOSKCHAT_SERVER_LOGO,
  isChillingChannel,
} from '../utils/onboardingValidation';
import {
  extractMentionedHandles,
  hasEveryoneMention,
  sanitizeChannelPermissionRoles,
} from '../utils/channelPermissions';
import { summarizeMessageForSearch } from '../utils/chatPayloads';
import {
  normalizeDecorationId,
  sanitizeOwnedDecorations,
} from '../utils/avatarDecorations';
import {
  sanitizeActivePets,
  sanitizeOwnedPets,
} from '../utils/screenBuddies';
import { sanitizeVoskPlusSubscription } from '../utils/voskPlus';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

export class MissingSchemaError extends Error {
  constructor(message = 'Supabase tables have not been created yet.') {
    super(message);
    this.name = 'MissingSchemaError';
  }
}

export class TransientNetworkError extends Error {
  constructor(message = 'Temporary network or database connection issue.') {
    super(message);
    this.name = 'TransientNetworkError';
  }
}

export function isTransientNetworkError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof TransientNetworkError) return true;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /failed to fetch|networkerror|load failed|aborted|timed out|timeout|gateway timeout|service unavailable|bad gateway|supabase rest error \((500|502|503|504|52\d)\)/i.test(
    msg
  );
}

function isMissingColumnError(err: unknown): boolean {
  if (!err || isTransientNetworkError(err)) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return /column .* does not exist|could not find the .* column|42703|pgrst204/i.test(
    msg
  );
}

/**
 * Hard-blocks oversized inline base64 data: URLs from being stored inside Supabase Postgres
 * (prevents massive repeated egress across every online user).
 */
function sanitizeStoredMediaUrl(raw: string | undefined | null, fallback = ''): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return fallback;
  if (val.startsWith('data:') && val.length > 4096) {
    return fallback;
  }
  return val;
}

const SERVER_MSG_SELECT =
  'id,server_id,channel_id,author_id,author_name,author_username,author_avatar,content,timestamp_label,reactions,created_at_ms,created_at';
const DM_MSG_SELECT =
  'id,dm_key,from_uid,to_uid,author_name,author_avatar,content,timestamp_label,created_at_ms,created_at';

export interface ChannelMessageStub {
  id: string;
  serverId: string;
  channelId: string;
  authorId: string;
  authorName?: string;
  hasEveryone?: boolean;
  mentionedHandles?: string[];
  snippet?: string;
  createdAtMs: number;
}

let serverClockOffsetMs = 0;
let serverClockCalibrated = false;

export function getServerNowMs(): number {
  return Date.now() + serverClockOffsetMs;
}

function calibrateServerClock(serverTimeMs: number, rttMs = 0): void {
  if (!Number.isFinite(serverTimeMs) || serverTimeMs <= 0) return;
  const approxServerNow = serverTimeMs + Math.round(rttMs / 2);
  const nextOffset = approxServerNow - Date.now();
  if (!serverClockCalibrated || Math.abs(nextOffset - serverClockOffsetMs) > 1500) {
    serverClockOffsetMs = nextOffset;
    serverClockCalibrated = true;
  }
}

async function safeFetch(url: string, init: RequestInit, timeoutMs = 8000): Promise<Response> {
  const fn =
    typeof window !== 'undefined' && typeof window.fetch === 'function'
      ? window.fetch.bind(window)
      : fetch;
  if (typeof AbortController === 'undefined' || init.signal) {
    return fn(url, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildHeaders(
  accessToken: string | undefined,
  extra: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...extra,
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
}

async function restRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    prefer?: string;
  } = {},
  hasRetried = false
): Promise<T> {
  const session = await supabaseAuth.ensureFreshSession().catch(() => null);
  const headers = buildHeaders(
    session?.access_token,
    options.prefer ? { Prefer: options.prefer } : {}
  );
  const reqStartedAt = Date.now();
  let res: Response;
  try {
    res = await safeFetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    const msg =
      err instanceof DOMException && err.name === 'AbortError'
        ? 'Request timed out'
        : err instanceof Error
          ? err.message
          : 'Failed to fetch';
    throw new TransientNetworkError(msg);
  }

  const headerDate = res.headers?.get?.('date');
  if (headerDate) {
    const parsedHeaderMs = Date.parse(headerDate);
    if (Number.isFinite(parsedHeaderMs) && parsedHeaderMs > 0) {
      calibrateServerClock(parsedHeaderMs, Date.now() - reqStartedAt);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  if (res.status >= 500) {
    throw new TransientNetworkError(`Supabase REST error (${res.status})`);
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const errObj =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    const code = typeof errObj.code === 'string' ? errObj.code : '';
    const msg =
      typeof errObj.message === 'string'
        ? errObj.message
        : `Supabase REST error (${res.status})`;

    const isJwtExpired =
      res.status === 401 ||
      code === 'PGRST301' ||
      msg.toLowerCase().includes('jwt expired');

    if (isJwtExpired && !hasRetried) {
      const refreshed = await supabaseAuth.refreshSession(true).catch(() => null);
      if (refreshed?.access_token) {
        return restRequest<T>(path, options, true);
      }
    }

    if (
      code === 'PGRST205' ||
      code === '42P01' ||
      msg.includes('Could not find the table')
    ) {
      throw new MissingSchemaError(msg);
    }
    throw new Error(msg);
  }

  return parsed as T;
}

function mapUserRow(raw: Record<string, unknown>, fallbackEmail: string): UserProfile | null {
  const displayName = typeof raw.display_name === 'string' ? raw.display_name.trim() : '';
  const username = typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : '';
  const avatar = typeof raw.avatar === 'string' ? raw.avatar.trim() : '';
  const status: PresenceStatus =
    raw.status === 'online' ||
    raw.status === 'idle' ||
    raw.status === 'dnd' ||
    raw.status === 'offline'
      ? raw.status
      : 'online';

  if (
    raw.onboarding_completed !== true ||
    displayName.length < ACCOUNT_LIMITS.DISPLAY_NAME_MIN ||
    username.length < ACCOUNT_LIMITS.USERNAME_MIN ||
    !ACCOUNT_LIMITS.USERNAME_PATTERN.test(username) ||
    !avatar
  ) {
    return null;
  }

  const hubRole: HubRole | undefined =
    raw.hub_role === 'owner' || raw.hub_role === 'manager' || raw.hub_role === 'member'
      ? raw.hub_role
      : undefined;

  return {
    uid: String(raw.uid ?? ''),
    email:
      typeof raw.email === 'string' && raw.email.trim().length >= 3
        ? raw.email.trim()
        : fallbackEmail,
    displayName,
    username,
    avatar,
    status,
    customStatus: typeof raw.custom_status === 'string' ? raw.custom_status : '',
    hubRole,
    banner: typeof raw.banner === 'string' ? raw.banner : '',
    aboutMe: typeof raw.about_me === 'string' ? raw.about_me : '',
    accentColor: typeof raw.accent_color === 'string' ? raw.accent_color : '#4B55F6',
    profileEffect: typeof raw.profile_effect === 'string' ? raw.profile_effect : 'sparkle',
    avatarDecoration:
      typeof raw.profile_effect === 'string'
        ? normalizeDecorationId(raw.profile_effect)
        : null,
    theme: typeof raw.theme === 'string' ? raw.theme : 'periwinkle',
    soundEnabled: typeof raw.sound_enabled === 'boolean' ? raw.sound_enabled : true,
    developerMode: typeof raw.developer_mode === 'boolean' ? raw.developer_mode : false,
    onboardingCompleted: true,
    createdAt:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at.trim()
        : undefined,
  };
}

function mapMemberRow(raw: Record<string, unknown>): MemberPresence {
  return {
    uid: String(raw.uid ?? ''),
    displayName: String(raw.display_name ?? 'Member'),
    username: String(raw.username ?? 'member'),
    avatar: String(raw.avatar ?? CARTOON_AVATAR_PRESETS[0].image),
    banner: typeof raw.banner === 'string' ? raw.banner : '',
    status: (raw.status ?? 'online') as PresenceStatus,
    customStatus: String(raw.custom_status ?? ''),
    isDirectoryListed: Boolean(raw.is_directory_listed ?? true),
    activeVoiceServerId: String(raw.active_voice_server_id ?? ''),
    activeVoiceChannelId: String(raw.active_voice_channel_id ?? ''),
    isMuted: Boolean(raw.is_muted),
    isDeafened: Boolean(raw.is_deafened),
    isSharingScreen: Boolean(raw.is_sharing_screen),
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : undefined,
  };
}

const SERVER_META_CHANNEL_ID = '__vosk_server_meta__';
const DECORATION_META_CHANNEL_ID = '__vosk_deco_meta__';
const PULSE_DROP_AUTHOR_NAME = '__sys_pulse_drop__';
const READ_CURSOR_DM_KEY = '__vosk_read_cursors__';
const DM_REACTION_DM_KEY = '__vosk_dm_rx__';

function getPulseDropRowId(dropId: string): string {
  return `__pdrop__${dropId}`;
}

function getReadCursorRowId(uid: string): string {
  return `__read_cursors__${uid}`;
}

function getQuestRowId(uid: string): string {
  return `__quests__${uid}`;
}

function getGiftRowId(toUid: string, giftId: string): string {
  return `__gift__${toUid}__${giftId}`;
}

function getGiftClaimRowId(toUid: string, giftId: string): string {
  return `__gift_claim__${toUid}__${giftId}`;
}

export function sanitizeClaimedGiftIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const id = typeof item === 'string' ? item.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out.slice(-200);
}

function getDmReactionRowId(dmKey: string, messageId: string, uid: string): string {
  return `__dm_rx__${dmKey}::${messageId}::${uid}`;
}

function getBannerRowId(uid: string): string {
  return `__banner__${uid}`;
}

function getVoskPlusRowId(uid: string): string {
  return `__voskplus__${uid}`;
}

function getProfileThemeRowId(uid: string): string {
  return `__profile_theme__${uid}`;
}

function getAboutMeRowId(uid: string): string {
  return `__about_me__${uid}`;
}

function getJoinedAtRowId(uid: string): string {
  return `__joined_at__${uid}`;
}

const JOINED_AT_DIR_ROW_ID = '__joined_dir__';

export function sanitizePurchaseInvoices(raw: unknown): PurchaseInvoice[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PurchaseInvoice[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<PurchaseInvoice>;
    const invoiceId =
      typeof item.invoiceId === 'string' ? item.invoiceId.trim() : '';
    const itemId = typeof item.itemId === 'string' ? item.itemId.trim() : '';
    const itemName =
      typeof item.itemName === 'string' ? item.itemName.trim() : '';
    if (!invoiceId || !itemId || !itemName || seen.has(invoiceId)) continue;
    seen.add(invoiceId);
    out.push({
      invoiceId,
      itemId,
      itemName,
      itemCategory:
        typeof item.itemCategory === 'string' && item.itemCategory.trim()
          ? item.itemCategory.trim()
          : 'Avatar Decoration',
      price: Math.max(0, Math.floor(Number(item.price ?? 0)) || 0),
      currency: 'Vcoin',
      purchasedAtMs: Math.max(
        0,
        Math.floor(Number(item.purchasedAtMs ?? 0)) || 0
      ),
      accentColor:
        typeof item.accentColor === 'string' && item.accentColor.trim()
          ? item.accentColor.trim()
          : undefined,
    });
  }
  out.sort((a, b) => b.purchasedAtMs - a.purchasedAtMs);
  return out.slice(0, 200);
}

export function mergePurchaseInvoices(
  a?: PurchaseInvoice[],
  b?: PurchaseInvoice[]
): PurchaseInvoice[] {
  return sanitizePurchaseInvoices([...(a ?? []), ...(b ?? [])]);
}

export const DEFAULT_USER_QUEST_STATE: UserQuestState = {
  vcoinBalance: 0,
  lastDailyClaimAtMs: 0,
  dailyStreak: 0,
  voiceSecondsProgress: 0,
  voiceQuestsClaimedCount: 0,
  streamSecondsProgress: 0,
  streamQuestsClaimedCount: 0,
  textMessagesProgress: 0,
  textQuestTier: 0,
  ownedDecorations: [],
  equippedDecorationId: null,
  ownedPets: [],
  activePetIds: [],
  purchaseInvoices: [],
  claimedGiftIds: [],
  voskPlus: null,
};

export function sanitizeCursorMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([key, val]) => {
    const num = Number(val);
    if (key && Number.isFinite(num) && num > 0) {
      out[key] = num;
    }
  });
  return out;
}

export function mergeCursorMaps(
  a: Record<string, number>,
  b: Record<string, number>
): Record<string, number> {
  const merged: Record<string, number> = { ...a };
  Object.entries(b).forEach(([k, v]) => {
    if (!k || !Number.isFinite(v) || v <= 0) return;
    merged[k] = Math.max(merged[k] ?? 0, v);
  });
  return merged;
}

interface PackedServerMeta {
  id: string;
  name: string;
  topic: string;
  iconUrl?: string;
  categories?: ServerCategory[];
  sectionOrder?: string[];
  bannedIds?: string[];
  timeouts?: Record<string, number>;
  voiceModerations?: Record<
    string,
    { muted?: boolean; deafened?: boolean; soundboardMuted?: boolean }
  >;
  memberRoles?: Record<string, ServerRole>;
  hubRoles?: Record<string, HubRole>;
  pulseVerifiedHandles?: string[];
  pulseSuspendedHandles?: string[];
  slowmodeSeconds?: number;
  welcomeMessage?: string;
  roles?: ServerCustomRole[];
  userRoleIds?: Record<string, string[]>;
  roleAssignmentHistory?: RoleAssignmentHistoryEntry[];
  auditLogs?: ServerAuditLogEntry[];
  rolesVersion?: number;
  nicknames?: Record<string, string>;
}

function packTextChannelsWithMeta(srv: DiscordServer): Array<TextChannel | PackedServerMeta> {
  const cleanChannels = srv.textChannels
    .filter((tc) => tc.id !== SERVER_META_CHANNEL_ID)
    .slice(0, 25);

  const hasMeta =
    Boolean(srv.iconUrl) ||
    Boolean(srv.categories?.length) ||
    Boolean(srv.sectionOrder?.length) ||
    Boolean(srv.bannedIds?.length) ||
    Boolean(srv.timeouts && Object.keys(srv.timeouts).length > 0) ||
    Boolean(srv.voiceModerations && Object.keys(srv.voiceModerations).length > 0) ||
    Boolean(srv.memberRoles && Object.keys(srv.memberRoles).length > 0) ||
    Boolean(srv.hubRoles && Object.keys(srv.hubRoles).length > 0) ||
    Boolean(srv.pulseVerifiedHandles && srv.pulseVerifiedHandles.length > 0) ||
    Boolean(srv.pulseSuspendedHandles && srv.pulseSuspendedHandles.length > 0) ||
    Boolean(srv.slowmodeSeconds && srv.slowmodeSeconds > 0) ||
    Boolean(srv.welcomeMessage?.trim()) ||
    Boolean(srv.roles && srv.roles.length > 0) ||
    Boolean(srv.userRoleIds && Object.keys(srv.userRoleIds).length > 0) ||
    Boolean(srv.roleAssignmentHistory && srv.roleAssignmentHistory.length > 0) ||
    Boolean(srv.auditLogs && srv.auditLogs.length > 0) ||
    Boolean(srv.rolesVersion && srv.rolesVersion > 1) ||
    Boolean(srv.nicknames && Object.keys(srv.nicknames).length > 0);

  if (!hasMeta) return cleanChannels;

  const meta: PackedServerMeta = {
    id: SERVER_META_CHANNEL_ID,
    name: '__meta__',
    topic: '',
    iconUrl: srv.iconUrl || undefined,
    categories: srv.categories?.slice(0, 15),
    sectionOrder: srv.sectionOrder?.slice(0, 25),
    bannedIds: srv.bannedIds?.slice(0, 200),
    timeouts: srv.timeouts,
    voiceModerations:
      srv.voiceModerations && Object.keys(srv.voiceModerations).length > 0
        ? srv.voiceModerations
        : undefined,
    memberRoles: srv.memberRoles,
    hubRoles:
      srv.hubRoles && Object.keys(srv.hubRoles).length > 0
        ? srv.hubRoles
        : undefined,
    pulseVerifiedHandles:
      srv.pulseVerifiedHandles && srv.pulseVerifiedHandles.length > 0
        ? Array.from(new Set(srv.pulseVerifiedHandles)).slice(0, 500)
        : undefined,
    pulseSuspendedHandles:
      srv.pulseSuspendedHandles && srv.pulseSuspendedHandles.length > 0
        ? Array.from(new Set(srv.pulseSuspendedHandles)).slice(0, 500)
        : undefined,
    slowmodeSeconds: srv.slowmodeSeconds || undefined,
    welcomeMessage: srv.welcomeMessage?.trim() || undefined,
    roles: srv.roles && srv.roles.length > 0 ? srv.roles.slice(0, 250) : undefined,
    userRoleIds:
      srv.userRoleIds && Object.keys(srv.userRoleIds).length > 0
        ? srv.userRoleIds
        : undefined,
    roleAssignmentHistory:
      srv.roleAssignmentHistory && srv.roleAssignmentHistory.length > 0
        ? srv.roleAssignmentHistory.slice(0, 200)
        : undefined,
    auditLogs:
      srv.auditLogs && srv.auditLogs.length > 0
        ? srv.auditLogs.slice(0, 200)
        : undefined,
    rolesVersion: srv.rolesVersion || undefined,
    nicknames:
      srv.nicknames && Object.keys(srv.nicknames).length > 0
        ? srv.nicknames
        : undefined,
  };

  return [...cleanChannels, meta];
}

function mapServerRow(raw: Record<string, unknown>): DiscordServer {
  const id = String(raw.id ?? '');
  let name = String(raw.name ?? 'Server');
  let shortCode = String(raw.short_code ?? 'SV');
  if (id === DEFAULT_COMMUNITY_SERVER.id && (name === 'Cadence Lounge' || !raw.name)) {
    name = DEFAULT_COMMUNITY_SERVER.name;
    shortCode = DEFAULT_COMMUNITY_SERVER.shortCode;
  }

  const rawTextArr = Array.isArray(raw.text_channels)
    ? (raw.text_channels as Array<Record<string, unknown>>)
    : [];
  const metaRaw = rawTextArr.find(
    (item) => String(item?.id ?? '') === SERVER_META_CHANNEL_ID
  );
  const textChannels: TextChannel[] = rawTextArr
    .filter((item) => String(item?.id ?? '') !== SERVER_META_CHANNEL_ID)
    .map((item) => ({
      id: String(item.id ?? ''),
      name: String(item.name ?? 'general'),
      topic: String(item.topic ?? ''),
      categoryId:
        typeof item.categoryId === 'string' && item.categoryId
          ? item.categoryId
          : undefined,
      allowedWriteRoles: sanitizeChannelPermissionRoles(item.allowedWriteRoles),
      permissionOverwrites: sanitizeOverwrites(item.permissionOverwrites).length > 0
        ? sanitizeOverwrites(item.permissionOverwrites)
        : undefined,
      syncWithCategory:
        typeof item.syncWithCategory === 'boolean' ? item.syncWithCategory : undefined,
    }));

  const isDefaultCommunity = id === DEFAULT_COMMUNITY_SERVER.id;
  const DEFAULT_MUSIC_CHANNEL_DEFS: Array<{ id: string; name: string }> = [
    { id: 'vc-chilling', name: 'Lo-Fi 24/7' },
    { id: 'vc-hiphop', name: 'Hip-Hop 24/7' },
    { id: 'vc-pop', name: 'Pop 24/7' },
    { id: 'vc-metal', name: 'Metal 24/7' },
  ];
  const defaultMusicNameById = new Map(
    DEFAULT_MUSIC_CHANNEL_DEFS.map((d) => [d.id, d.name])
  );
  const rawVoice: VoiceChannel[] = Array.isArray(raw.voice_channels)
    ? (raw.voice_channels as VoiceChannel[])
        .filter((vc) => {
          if (!isDefaultCommunity) return !isChillingChannel(vc);
          return vc.id !== 'vc-rock';
        })
        .map((vc) => {
          const ows = sanitizeOverwrites(vc.permissionOverwrites);
          return {
            ...vc,
            name:
              isDefaultCommunity && defaultMusicNameById.has(vc.id)
                ? defaultMusicNameById.get(vc.id)!
                : vc.name,
            kind: isChillingChannel(vc) ? ('chilling' as const) : ('voice' as const),
            allowedSpeakRoles: sanitizeChannelPermissionRoles(vc.allowedSpeakRoles),
            permissionOverwrites: ows.length > 0 ? ows : undefined,
            syncWithCategory:
              typeof vc.syncWithCategory === 'boolean' ? vc.syncWithCategory : undefined,
          };
        })
    : [];

  if (isDefaultCommunity) {
    DEFAULT_MUSIC_CHANNEL_DEFS.forEach((def) => {
      if (!rawVoice.some((vc) => vc.id === def.id)) {
        rawVoice.push({
          id: def.id,
          name: def.name,
          kind: 'chilling',
        });
      }
    });
    const musicOrder = new Map(
      DEFAULT_MUSIC_CHANNEL_DEFS.map((d, index) => [d.id, index])
    );
    rawVoice.sort((a, b) => {
      const aChill = a.kind === 'chilling';
      const bChill = b.kind === 'chilling';
      if (aChill !== bChill) return aChill ? 1 : -1;
      if (aChill && bChill) {
        return (musicOrder.get(a.id) ?? 99) - (musicOrder.get(b.id) ?? 99);
      }
      return 0;
    });
  }

  const metaIconUrl =
    typeof metaRaw?.iconUrl === 'string' && metaRaw.iconUrl.trim()
      ? metaRaw.iconUrl.trim()
      : undefined;

  const iconUrl =
    metaIconUrl ||
    (typeof raw.icon_url === 'string' && raw.icon_url.trim()
      ? raw.icon_url
      : id === DEFAULT_COMMUNITY_SERVER.id
      ? VOSKCHAT_SERVER_LOGO
      : undefined);

  const categories = Array.isArray(metaRaw?.categories)
    ? (metaRaw.categories as ServerCategory[])
    : undefined;
  const sectionOrder = Array.isArray(metaRaw?.sectionOrder)
    ? (metaRaw.sectionOrder as unknown[]).map((x) => String(x)).filter(Boolean)
    : undefined;
  const bannedIds = Array.isArray(metaRaw?.bannedIds)
    ? (metaRaw.bannedIds as unknown[]).map((x) => String(x))
    : undefined;
  const timeouts =
    metaRaw?.timeouts && typeof metaRaw.timeouts === 'object'
      ? (metaRaw.timeouts as Record<string, number>)
      : undefined;
  let voiceModerations:
    | Record<
        string,
        { muted?: boolean; deafened?: boolean; soundboardMuted?: boolean }
      >
    | undefined;
  if (
    metaRaw?.voiceModerations &&
    typeof metaRaw.voiceModerations === 'object'
  ) {
    const parsed: Record<
      string,
      { muted?: boolean; deafened?: boolean; soundboardMuted?: boolean }
    > = {};
    Object.entries(
      metaRaw.voiceModerations as Record<string, unknown>
    ).forEach(([k, v]) => {
      if (v && typeof v === 'object') {
        const rec = v as {
          muted?: unknown;
          deafened?: unknown;
          soundboardMuted?: unknown;
        };
        const muted = Boolean(rec.muted);
        const deafened = Boolean(rec.deafened);
        const soundboardMuted = Boolean(rec.soundboardMuted);
        if (muted || deafened || soundboardMuted) {
          parsed[k] = { muted, deafened, soundboardMuted };
        }
      }
    });
    if (Object.keys(parsed).length > 0) {
      voiceModerations = parsed;
    }
  }
  const memberRoles =
    metaRaw?.memberRoles && typeof metaRaw.memberRoles === 'object'
      ? (metaRaw.memberRoles as Record<string, ServerRole>)
      : undefined;
  let hubRoles: Record<string, HubRole> | undefined;
  if (metaRaw?.hubRoles && typeof metaRaw.hubRoles === 'object') {
    const parsed: Record<string, HubRole> = {};
    Object.entries(metaRaw.hubRoles as Record<string, unknown>).forEach(([k, v]) => {
      if (v === 'owner' || v === 'manager') {
        parsed[k] = v;
      }
    });
    if (Object.keys(parsed).length > 0) {
      hubRoles = parsed;
    }
  }
  const pulseVerifiedHandles = Array.isArray(metaRaw?.pulseVerifiedHandles)
    ? (metaRaw.pulseVerifiedHandles as unknown[])
        .map((x) => String(x).trim().toLowerCase())
        .filter(Boolean)
    : undefined;
  const pulseSuspendedHandles = Array.isArray(metaRaw?.pulseSuspendedHandles)
    ? (metaRaw.pulseSuspendedHandles as unknown[])
        .map((x) => String(x).trim().toLowerCase())
        .filter(Boolean)
    : undefined;
  const slowmodeSeconds =
    typeof metaRaw?.slowmodeSeconds === 'number'
      ? metaRaw.slowmodeSeconds
      : undefined;
  const welcomeMessage =
    typeof metaRaw?.welcomeMessage === 'string'
      ? metaRaw.welcomeMessage
      : undefined;

  const roles = Array.isArray(metaRaw?.roles)
    ? (metaRaw.roles as ServerCustomRole[])
    : undefined;
  const userRoleIds =
    metaRaw?.userRoleIds && typeof metaRaw.userRoleIds === 'object'
      ? (metaRaw.userRoleIds as Record<string, string[]>)
      : undefined;
  const roleAssignmentHistory = Array.isArray(metaRaw?.roleAssignmentHistory)
    ? (metaRaw.roleAssignmentHistory as RoleAssignmentHistoryEntry[])
    : undefined;
  const auditLogs = Array.isArray(metaRaw?.auditLogs)
    ? (metaRaw.auditLogs as ServerAuditLogEntry[])
    : undefined;
  const rolesVersion =
    typeof metaRaw?.rolesVersion === 'number' && Number.isFinite(metaRaw.rolesVersion)
      ? metaRaw.rolesVersion
      : undefined;
  const nicknames =
    metaRaw?.nicknames && typeof metaRaw.nicknames === 'object'
      ? (metaRaw.nicknames as Record<string, string>)
      : undefined;

  return {
    id,
    ownerId: String(raw.owner_id ?? ''),
    name,
    shortCode,
    iconUrl,
    isPublic: Boolean(raw.is_public),
    inviteCode: String(raw.invite_code ?? 'voskchat-lounge'),
    memberIds: Array.isArray(raw.member_ids)
      ? raw.member_ids.map((i) => String(i))
      : [],
    textChannels,
    voiceChannels: rawVoice,
    categories,
    sectionOrder,
    bannedIds,
    timeouts,
    voiceModerations,
    memberRoles,
    hubRoles,
    pulseVerifiedHandles,
    pulseSuspendedHandles,
    slowmodeSeconds,
    welcomeMessage,
    roles,
    userRoleIds,
    roleAssignmentHistory,
    auditLogs,
    rolesVersion,
    nicknames,
  };
}

function resolveAuthoritativeMs(raw: Record<string, unknown>): number {
  const serverCreatedMs =
    typeof raw.created_at === 'string' ? Date.parse(raw.created_at) : NaN;
  const rawClientMs = Number(raw.created_at_ms);
  if (Number.isFinite(serverCreatedMs) && serverCreatedMs > 0) {
    // Trust Postgres server timestamp whenever client clock differs by > 2.5s
    if (Number.isFinite(rawClientMs) && Math.abs(rawClientMs - serverCreatedMs) <= 2500) {
      return rawClientMs;
    }
    return serverCreatedMs;
  }
  return Number.isFinite(rawClientMs) && rawClientMs > 0 ? rawClientMs : getServerNowMs();
}

export function mapChannelMessageRow(raw: Record<string, unknown>): ChannelMessage {
  return {
    id: String(raw.id ?? ''),
    serverId: String(raw.server_id ?? ''),
    channelId: String(raw.channel_id ?? ''),
    authorId: String(raw.author_id ?? ''),
    authorName: String(raw.author_name ?? 'Member'),
    authorUsername: String(raw.author_username ?? 'member'),
    authorAvatar: String(raw.author_avatar ?? CARTOON_AVATAR_PRESETS[0].image),
    content: String(raw.content ?? ''),
    timestampLabel: String(raw.timestamp_label ?? ''),
    reactions: Array.isArray(raw.reactions)
      ? (raw.reactions as MessageReaction[])
      : [],
    createdAtMs: resolveAuthoritativeMs(raw),
  };
}

function mapFriendRelationRow(raw: Record<string, unknown>): FriendRelation {
  return {
    id: String(raw.id ?? ''),
    fromUid: String(raw.from_uid ?? ''),
    toUid: String(raw.to_uid ?? ''),
    status: (raw.status ?? 'pending') as FriendRelation['status'],
  };
}

export function mapDmMessageRow(raw: Record<string, unknown>): DirectMessage {
  return {
    id: String(raw.id ?? ''),
    dmKey: String(raw.dm_key ?? ''),
    fromUid: String(raw.from_uid ?? ''),
    toUid: String(raw.to_uid ?? ''),
    authorName: String(raw.author_name ?? 'Member'),
    authorAvatar: String(raw.author_avatar ?? CARTOON_AVATAR_PRESETS[0].image),
    content: String(raw.content ?? ''),
    timestampLabel: String(raw.timestamp_label ?? ''),
    createdAtMs: resolveAuthoritativeMs(raw),
  };
}

export const supabaseDb = {
  async getUserProfile(uid: string, fallbackEmail: string): Promise<UserProfile | null> {
    let rows: Record<string, unknown>[];
    try {
      rows = await restRequest<Record<string, unknown>[]>(
        `users?uid=eq.${encodeURIComponent(
          uid
        )}&select=uid,email,display_name,username,avatar,status,custom_status,hub_role,about_me,accent_color,profile_effect,theme,sound_enabled,developer_mode,onboarding_completed,created_at&limit=1`
      );
    } catch (err) {
      if (!isMissingColumnError(err)) throw err;
      rows = await restRequest<Record<string, unknown>[]>(
        `users?uid=eq.${encodeURIComponent(uid)}&select=*&limit=1`
      );
    }
    if (!rows.length) return null;
    return mapUserRow(rows[0], fallbackEmail);
  },

  async getUserBanner(uid: string): Promise<string> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `users?uid=eq.${encodeURIComponent(uid)}&select=banner&limit=1`
    ).catch(() => [] as Record<string, unknown>[]);
    if (!rows.length) return '';
    return typeof rows[0].banner === 'string' ? rows[0].banner : '';
  },

  async upsertUserProfile(profile: UserProfile): Promise<void> {
    await restRequest<unknown>('users?on_conflict=uid', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        uid: profile.uid,
        email: profile.email,
        display_name: profile.displayName,
        username: profile.username,
        avatar: sanitizeStoredMediaUrl(profile.avatar),
        status: profile.status,
        custom_status: profile.customStatus,
        banner: sanitizeStoredMediaUrl(profile.banner),
        about_me: profile.aboutMe ?? '',
        accent_color: profile.accentColor ?? '#4B55F6',
        profile_effect: profile.profileEffect ?? 'sparkle',
        theme: profile.theme ?? 'periwinkle',
        sound_enabled: profile.soundEnabled ?? true,
        developer_mode: profile.developerMode ?? false,
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async updateUserFields(
    uid: string,
    patch: Partial<{
      status: PresenceStatus;
      customStatus: string;
      theme: string;
      avatarDecoration: string | null;
    }>
  ): Promise<void> {
    const body: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.customStatus !== undefined) body.custom_status = patch.customStatus;
    if (patch.theme !== undefined) body.theme = patch.theme;
    if (patch.avatarDecoration !== undefined) {
      const cleanDeco = normalizeDecorationId(patch.avatarDecoration);
      body.profile_effect = cleanDeco ? `deco:${cleanDeco}` : 'none';
    }

    await restRequest<unknown>(`users?uid=eq.${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body,
    });
  },

  async upsertMember(member: MemberPresence): Promise<void> {
    const baseBody = {
      uid: member.uid,
      display_name: member.displayName,
      username: member.username,
      avatar: sanitizeStoredMediaUrl(member.avatar),
      status: member.status,
      custom_status: member.customStatus,
      is_directory_listed: member.isDirectoryListed,
      active_voice_server_id: member.activeVoiceServerId,
      active_voice_channel_id: member.activeVoiceChannelId,
      is_muted: member.isMuted,
      is_deafened: member.isDeafened,
      is_sharing_screen: member.isSharingScreen,
      updated_at: new Date().toISOString(),
    };
    try {
      await restRequest<unknown>('members?on_conflict=uid', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          ...baseBody,
          banner: sanitizeStoredMediaUrl(member.banner),
        },
      });
    } catch (err) {
      if (!isMissingColumnError(err)) throw err;
      await restRequest<unknown>('members?on_conflict=uid', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: baseBody,
      });
    }
  },

  async updateMemberPresence(
    uid: string,
    patch: Partial<MemberPresence>
  ): Promise<void> {
    const body: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.displayName !== undefined) body.display_name = patch.displayName;
    if (patch.username !== undefined) body.username = patch.username;
    if (patch.avatar !== undefined) body.avatar = sanitizeStoredMediaUrl(patch.avatar);
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.customStatus !== undefined) body.custom_status = patch.customStatus;
    if (patch.activeVoiceServerId !== undefined)
      body.active_voice_server_id = patch.activeVoiceServerId;
    if (patch.activeVoiceChannelId !== undefined)
      body.active_voice_channel_id = patch.activeVoiceChannelId;
    if (patch.isMuted !== undefined) body.is_muted = patch.isMuted;
    if (patch.isDeafened !== undefined) body.is_deafened = patch.isDeafened;
    if (patch.isSharingScreen !== undefined)
      body.is_sharing_screen = patch.isSharingScreen;

    await restRequest<unknown>(`members?uid=eq.${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body,
    });
  },

  async listMembers(): Promise<MemberPresence[]> {
    let rows: Record<string, unknown>[];
    try {
      rows = await restRequest<Record<string, unknown>[]>(
        'members?is_directory_listed=eq.true&select=uid,display_name,username,avatar,status,custom_status,is_directory_listed,active_voice_server_id,active_voice_channel_id,is_muted,is_deafened,is_sharing_screen,updated_at&order=uid.asc&limit=250'
      );
    } catch (err) {
      if (!isMissingColumnError(err)) throw err;
      rows = await restRequest<Record<string, unknown>[]>(
        'members?is_directory_listed=eq.true&select=*&order=uid.asc&limit=250'
      );
    }
    return rows.map(mapMemberRow);
  },

  async listMemberPresenceStates(): Promise<
    Array<{
      uid: string;
      status: PresenceStatus;
      activeVoiceServerId: string;
      activeVoiceChannelId: string;
      isMuted: boolean;
      isDeafened: boolean;
      isSharingScreen: boolean;
      updatedAt?: string;
    }>
  > {
    const rows = await restRequest<Record<string, unknown>[]>(
      'members?is_directory_listed=eq.true&select=uid,status,active_voice_server_id,active_voice_channel_id,is_muted,is_deafened,is_sharing_screen,updated_at&limit=250'
    );
    return rows.map((raw) => ({
      uid: String(raw.uid ?? ''),
      status: (raw.status === 'online' ||
      raw.status === 'idle' ||
      raw.status === 'dnd' ||
      raw.status === 'offline'
        ? raw.status
        : 'online') as PresenceStatus,
      activeVoiceServerId: String(raw.active_voice_server_id ?? ''),
      activeVoiceChannelId: String(raw.active_voice_channel_id ?? ''),
      isMuted: Boolean(raw.is_muted),
      isDeafened: Boolean(raw.is_deafened),
      isSharingScreen: Boolean(raw.is_sharing_screen),
      updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : undefined,
    }));
  },

  async listAllUsersForAdmin(): Promise<
    Array<{
      uid: string;
      email: string;
      displayName: string;
      username: string;
      avatar: string;
      status: PresenceStatus;
      customStatus: string;
      theme: string;
      hubRole?: HubRole;
      createdAt: string;
      updatedAt: string;
    }>
  > {
    let rows: Record<string, unknown>[] = [];
    try {
      rows = await restRequest<Record<string, unknown>[]>(
        'users?select=uid,email,display_name,username,avatar,status,custom_status,theme,hub_role,created_at,updated_at&order=created_at.desc&limit=500'
      );
    } catch {
      rows = await restRequest<Record<string, unknown>[]>(
        'users?select=uid,email,display_name,username,avatar,status,custom_status,theme,created_at,updated_at&order=created_at.desc&limit=500'
      );
    }
    return rows.map((raw) => ({
      uid: String(raw.uid ?? ''),
      email: String(raw.email ?? ''),
      displayName: String(raw.display_name ?? 'Member'),
      username: String(raw.username ?? 'member'),
      avatar: String(raw.avatar ?? CARTOON_AVATAR_PRESETS[0].image),
      status: (raw.status === 'online' ||
      raw.status === 'idle' ||
      raw.status === 'dnd' ||
      raw.status === 'offline'
        ? raw.status
        : 'offline') as PresenceStatus,
      customStatus: String(raw.custom_status ?? ''),
      theme: String(raw.theme ?? 'periwinkle'),
      hubRole:
        raw.hub_role === 'owner' || raw.hub_role === 'manager' || raw.hub_role === 'member'
          ? (raw.hub_role as HubRole)
          : undefined,
      createdAt: String(raw.created_at ?? ''),
      updatedAt: String(raw.updated_at ?? ''),
    }));
  },

  async setHubRole(
    targetUid: string,
    role: HubRole,
    communityServer: DiscordServer
  ): Promise<Record<string, HubRole>> {
    const baseRoles: Record<string, HubRole> = {
      ...(communityServer.hubRoles ?? {}),
    };
    if (role === 'owner' || role === 'manager') {
      baseRoles[targetUid] = role;
    } else {
      delete baseRoles[targetUid];
    }

    let persisted = false;
    let lastError: unknown = null;

    // Best-effort RPC if installed in SQL
    try {
      await restRequest<unknown>('rpc/set_hub_role', {
        method: 'POST',
        body: { p_target_uid: targetUid, p_role: role },
      });
      persisted = true;
    } catch (err) {
      lastError = err;
    }

    // Best-effort column update on users table if column exists
    try {
      const updatedUsers = await restRequest<Record<string, unknown>[]>(
        `users?uid=eq.${encodeURIComponent(targetUid)}`,
        {
          method: 'PATCH',
          prefer: 'return=representation',
          body: {
            hub_role: role,
            updated_at: new Date().toISOString(),
          },
        }
      );
      if (Array.isArray(updatedUsers) && updatedUsers.length > 0) {
        persisted = true;
      }
    } catch (err) {
      if (!lastError) lastError = err;
    }

    // Persist in universal public community server metadata so every user sees the role & badge immediately
    let latestRows: Record<string, unknown>[] = [];
    try {
      latestRows = await restRequest<Record<string, unknown>[]>(
        `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}&select=*&limit=1`
      );
    } catch (err) {
      if (!lastError) lastError = err;
    }

    const latestCommunity =
      latestRows.length > 0 ? mapServerRow(latestRows[0]) : communityServer;
    const nextRoles: Record<string, HubRole> = {
      ...(latestCommunity.hubRoles ?? {}),
      ...baseRoles,
    };
    if (role === 'member') {
      delete nextRoles[targetUid];
    } else {
      nextRoles[targetUid] = role;
    }

    const updatedCommunity: DiscordServer = {
      ...latestCommunity,
      hubRoles: nextRoles,
    };

    if (latestRows.length > 0) {
      try {
        await restRequest<unknown>(
          `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}`,
          {
            method: 'PATCH',
            prefer: 'return=minimal',
            body: {
              text_channels: packTextChannelsWithMeta(updatedCommunity),
              updated_at: new Date().toISOString(),
            },
          }
        );
        persisted = true;
      } catch (err) {
        lastError = err;
      }
    } else if (!persisted) {
      throw lastError instanceof Error
        ? lastError
        : new Error('Community server record not found in Supabase.');
    }

    if (!persisted) {
      throw lastError instanceof Error
        ? lastError
        : new Error('Could not persist role change in Supabase (permission denied).');
    }

    return nextRoles;
  },

  async setPulseModeration(
    communityServer: DiscordServer,
    verifiedHandles: string[],
    suspendedHandles: string[]
  ): Promise<DiscordServer> {
    const latestRows = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}&select=*&limit=1`
    );
    const base =
      latestRows.length > 0 ? mapServerRow(latestRows[0]) : communityServer;
    const updated: DiscordServer = {
      ...base,
      pulseVerifiedHandles: Array.from(
        new Set(verifiedHandles.map((h) => h.trim().toLowerCase()).filter(Boolean))
      ),
      pulseSuspendedHandles: Array.from(
        new Set(suspendedHandles.map((h) => h.trim().toLowerCase()).filter(Boolean))
      ),
    };
    if (latestRows.length === 0) {
      throw new Error('Community server record not found in Supabase.');
    }
    await restRequest<unknown>(
      `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}`,
      {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: {
          text_channels: packTextChannelsWithMeta(updated),
          updated_at: new Date().toISOString(),
        },
      }
    );
    return updated;
  },

  async ensureDefaultCommunityServer(uid: string): Promise<void> {
    const existing = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}&select=id,name&limit=1`
    );
    if (existing.length > 0) {
      if (existing[0].name === 'Cadence Lounge') {
        await restRequest<unknown>(
          `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}`,
          {
            method: 'PATCH',
            prefer: 'return=minimal',
            body: {
              name: DEFAULT_COMMUNITY_SERVER.name,
              short_code: DEFAULT_COMMUNITY_SERVER.shortCode,
              updated_at: new Date().toISOString(),
            },
          }
        ).catch(() => undefined);
      }
      return;
    }

    await restRequest<unknown>('servers?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=ignore-duplicates,return=minimal',
      body: {
        id: DEFAULT_COMMUNITY_SERVER.id,
        owner_id: uid,
        name: DEFAULT_COMMUNITY_SERVER.name,
        short_code: DEFAULT_COMMUNITY_SERVER.shortCode,
        is_public: true,
        invite_code: DEFAULT_COMMUNITY_SERVER.inviteCode,
        member_ids: [uid],
        text_channels: DEFAULT_COMMUNITY_SERVER.textChannels,
        voice_channels: DEFAULT_COMMUNITY_SERVER.voiceChannels,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async listVisibleServers(): Promise<DiscordServer[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      'servers?select=id,owner_id,name,short_code,is_public,invite_code,member_ids,text_channels,voice_channels,updated_at&limit=50'
    );
    return rows.map(mapServerRow);
  },

  async createServer(srv: DiscordServer): Promise<void> {
    await restRequest<unknown>('servers', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        id: srv.id,
        owner_id: srv.ownerId,
        name: srv.name,
        short_code: srv.shortCode,
        is_public: srv.isPublic,
        invite_code: srv.inviteCode.toLowerCase(),
        member_ids: srv.memberIds,
        text_channels: packTextChannelsWithMeta(srv),
        voice_channels: srv.voiceChannels,
        updated_at: new Date().toISOString(),
      },
    });

    await restRequest<unknown>('server_invites?on_conflict=invite_code', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        invite_code: srv.inviteCode.toLowerCase(),
        server_id: srv.id,
        server_name: srv.name,
        short_code: srv.shortCode,
        owner_id: srv.ownerId,
      },
    });
  },

  async updateServerChannels(
    serverId: string,
    textChannels: TextChannel[],
    voiceChannels: VoiceChannel[],
    existingServer?: DiscordServer
  ): Promise<void> {
    const packedText = existingServer
      ? packTextChannelsWithMeta({ ...existingServer, textChannels })
      : textChannels.slice(0, 25);
    await restRequest<unknown>(`servers?id=eq.${encodeURIComponent(serverId)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        text_channels: packedText,
        voice_channels: voiceChannels.slice(0, 25),
        updated_at: new Date().toISOString(),
      },
    });
  },

  async updateServerConfig(
    srv: DiscordServer,
    previousInviteCode?: string
  ): Promise<void> {
    const nextCode = srv.inviteCode.trim().toLowerCase();
    await restRequest<unknown>(`servers?id=eq.${encodeURIComponent(srv.id)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        name: srv.name,
        short_code: srv.shortCode,
        is_public: srv.isPublic,
        invite_code: nextCode,
        member_ids: srv.memberIds,
        text_channels: packTextChannelsWithMeta(srv),
        voice_channels: srv.voiceChannels.slice(0, 25),
        updated_at: new Date().toISOString(),
      },
    });

    if (previousInviteCode && previousInviteCode.toLowerCase() !== nextCode) {
      await restRequest<unknown>(
        `server_invites?server_id=eq.${encodeURIComponent(
          srv.id
        )}&invite_code=eq.${encodeURIComponent(previousInviteCode.toLowerCase())}`,
        { method: 'DELETE', prefer: 'return=minimal' }
      ).catch(() => undefined);
    }

    await restRequest<unknown>('server_invites?on_conflict=invite_code', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        invite_code: nextCode,
        server_id: srv.id,
        server_name: srv.name,
        short_code: srv.shortCode,
        owner_id: srv.ownerId,
      },
    });
  },

  async deleteServer(serverId: string): Promise<void> {
    if (!serverId || serverId === DEFAULT_COMMUNITY_SERVER.id) return;

    await restRequest<unknown>(
      `server_messages?server_id=eq.${encodeURIComponent(serverId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    ).catch(() => undefined);

    await restRequest<unknown>(
      `server_invites?server_id=eq.${encodeURIComponent(serverId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    ).catch(() => undefined);

    let lastDeleteErr: unknown = null;
    try {
      const deleted = await restRequest<Record<string, unknown>[]>(
        `servers?id=eq.${encodeURIComponent(serverId)}`,
        { method: 'DELETE', prefer: 'return=representation' }
      );
      if (Array.isArray(deleted) && deleted.length > 0) {
        return;
      }
    } catch (err) {
      lastDeleteErr = err;
    }

    // Fallback to SECURITY DEFINER RPC if RLS prevented direct REST delete
    try {
      await restRequest<unknown>('rpc/delete_server', {
        method: 'POST',
        body: { p_server_id: serverId },
      });
    } catch (err) {
      if (!lastDeleteErr) lastDeleteErr = err;
    }

    const remaining = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(serverId)}&select=id&limit=1`
    ).catch(() => [] as Record<string, unknown>[]);

    if (remaining.length > 0) {
      const detail =
        lastDeleteErr instanceof Error ? ` (${lastDeleteErr.message})` : '';
      throw new Error(
        `Could not delete this server in Supabase${detail}.`
      );
    }
  },

  async leaveServer(serverId: string, uid: string): Promise<void> {
    if (!serverId || !uid || serverId === DEFAULT_COMMUNITY_SERVER.id) return;

    try {
      await restRequest<unknown>('rpc/leave_server', {
        method: 'POST',
        body: { p_server_id: serverId },
      });
      return;
    } catch (rpcErr) {
      if (rpcErr instanceof MissingSchemaError) {
        throw rpcErr;
      }
      // Fall back to direct REST PATCH if RPC hasn't been installed yet
    }

    const rows = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(serverId)}&select=id,owner_id,member_ids,text_channels&limit=1`
    );
    if (!rows.length) return;
    const raw = rows[0];
    if (String(raw.owner_id ?? '') === uid) return;

    const currentIds = Array.isArray(raw.member_ids)
      ? raw.member_ids.map((i) => String(i))
      : [];
    const nextIds = currentIds.filter((id) => id !== uid);

    const rawTextArr = Array.isArray(raw.text_channels)
      ? (raw.text_channels as Array<Record<string, unknown>>)
      : [];
    const metaIdx = rawTextArr.findIndex(
      (item) => String(item?.id ?? '') === SERVER_META_CHANNEL_ID
    );

    const body: Record<string, unknown> = {
      member_ids: nextIds,
      updated_at: new Date().toISOString(),
    };

    if (metaIdx >= 0) {
      const nextTextArr = rawTextArr.map((item, idx) => {
        if (idx !== metaIdx) return item;
        const copy = { ...item };
        if (copy.memberRoles && typeof copy.memberRoles === 'object') {
          const roles = { ...(copy.memberRoles as Record<string, unknown>) };
          delete roles[uid];
          copy.memberRoles = roles;
        }
        return copy;
      });
      body.text_channels = nextTextArr;
    }

    await restRequest<unknown>(`servers?id=eq.${encodeURIComponent(serverId)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body,
    });
  },

  async ensureServerInvite(srv: DiscordServer): Promise<void> {
    if (!srv.id || !srv.inviteCode) return;
    await restRequest<unknown>('server_invites?on_conflict=invite_code', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        invite_code: srv.inviteCode.toLowerCase(),
        server_id: srv.id,
        server_name: srv.name,
        short_code: srv.shortCode,
        owner_id: srv.ownerId,
      },
    });
  },

  async lookupServerByInvite(code: string): Promise<DiscordServer | null> {
    const normalizedCode = code.trim().toLowerCase();
    if (!normalizedCode) return null;
    try {
      const invRows = await restRequest<Record<string, unknown>[]>(
        `server_invites?invite_code=ilike.${encodeURIComponent(normalizedCode)}&select=server_id&limit=1`
      );
      let serverId = invRows.length > 0 ? String(invRows[0].server_id ?? '') : '';
      if (!serverId) {
        const directSrvRows = await restRequest<Record<string, unknown>[]>(
          `servers?invite_code=ilike.${encodeURIComponent(normalizedCode)}&select=*&limit=1`
        );
        if (directSrvRows.length > 0) {
          return mapServerRow(directSrvRows[0]);
        }
        return null;
      }
      const srvRows = await restRequest<Record<string, unknown>[]>(
        `servers?id=eq.${encodeURIComponent(serverId)}&select=*&limit=1`
      );
      return srvRows.length > 0 ? mapServerRow(srvRows[0]) : null;
    } catch {
      return null;
    }
  },

  async joinServerByInvite(code: string, uid: string): Promise<DiscordServer | null> {
    const normalizedCode = code.trim().toLowerCase();
    if (!normalizedCode) return null;

    // Preferred path: atomic SECURITY DEFINER RPC handles private server lookup & membership update cleanly
    try {
      const rpcRows = await restRequest<Record<string, unknown>[]>(
        'rpc/join_server_by_invite',
        {
          method: 'POST',
          body: { p_invite_code: normalizedCode },
        }
      );
      if (Array.isArray(rpcRows) && rpcRows.length > 0) {
        const srv = mapServerRow(rpcRows[0]);
        if (srv.bannedIds?.includes(uid)) {
          if (srv.memberIds.includes(uid)) {
            const cleaned = srv.memberIds.filter((id) => id !== uid);
            void restRequest<unknown>(`servers?id=eq.${encodeURIComponent(srv.id)}`, {
              method: 'PATCH',
              prefer: 'return=minimal',
              body: { member_ids: cleaned, updated_at: new Date().toISOString() },
            }).catch(() => undefined);
          }
          throw new Error('SERVER_BANNED: You are banned from this server.');
        }
        return srv;
      }
      // RPC exists and returned empty -> invite truly doesn't exist
      return null;
    } catch (rpcErr) {
      if (
        rpcErr instanceof MissingSchemaError ||
        (rpcErr instanceof Error && rpcErr.message.startsWith('SERVER_BANNED:'))
      ) {
        throw rpcErr;
      }
      // Fall back to direct REST lookup if the RPC function hasn't been installed in Supabase yet
    }

    const invRows = await restRequest<Record<string, unknown>[]>(
      `server_invites?invite_code=ilike.${encodeURIComponent(normalizedCode)}&select=*&limit=1`
    );

    let serverId = invRows.length > 0 ? String(invRows[0].server_id ?? '') : '';

    if (!serverId) {
      const directSrvRows = await restRequest<Record<string, unknown>[]>(
        `servers?invite_code=ilike.${encodeURIComponent(normalizedCode)}&select=*&limit=1`
      );
      if (!directSrvRows.length) return null;
      serverId = String(directSrvRows[0].id ?? '');
    }

    if (!serverId) return null;

    const srvRows = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(serverId)}&select=*&limit=1`
    );
    if (!srvRows.length) {
      throw new Error(
        'INVITE_RLS_BLOCKED: Invite exists, but Supabase RLS blocked reading private server details. Run updated supabase/schema.sql in Supabase SQL Editor.'
      );
    }

    const srv = mapServerRow(srvRows[0]);
    if (srv.bannedIds?.includes(uid)) {
      throw new Error('SERVER_BANNED: You are banned from this server.');
    }
    if (!srv.memberIds.includes(uid)) {
      const nextMembers = [...srv.memberIds, uid];
      await restRequest<unknown>(`servers?id=eq.${encodeURIComponent(serverId)}`, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: {
          member_ids: nextMembers,
          updated_at: new Date().toISOString(),
        },
      });
      srv.memberIds = nextMembers;
    }

    return srv;
  },

  async listServerMessages(serverId: string): Promise<ChannelMessage[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        serverId
      )}&channel_id=neq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&select=${SERVER_MSG_SELECT}&order=created_at.desc&limit=60`
    );
    return rows
      .filter((r) => String(r.channel_id ?? '') !== DECORATION_META_CHANNEL_ID)
      .map(mapChannelMessageRow)
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
  },

  async listServerMessagesSince(
    serverId: string,
    afterCreatedAtMs: number
  ): Promise<ChannelMessage[]> {
    const safeAfterMs = Math.max(0, Math.floor(afterCreatedAtMs));
    const safeSinceIso = new Date(safeAfterMs + 1).toISOString();
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        serverId
      )}&channel_id=neq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&or=(created_at.gt.${encodeURIComponent(
        safeSinceIso
      )},created_at_ms.gt.${safeAfterMs})&select=${SERVER_MSG_SELECT}&order=created_at.asc&limit=60`
    );
    return rows
      .filter((r) => String(r.channel_id ?? '') !== DECORATION_META_CHANNEL_ID)
      .map(mapChannelMessageRow)
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
  },

  async listServerMessageMeta(
    serverId: string
  ): Promise<Array<{ id: string; reactions: MessageReaction[] }>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        serverId
      )}&channel_id=neq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&select=id,reactions&order=created_at.desc&limit=80`
    );
    return rows.map((r) => ({
      id: String(r.id ?? ''),
      reactions: Array.isArray(r.reactions)
        ? (r.reactions as MessageReaction[])
        : [],
    }));
  },

  async listVisibleChannelMessageStubs(): Promise<ChannelMessageStub[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?channel_id=neq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&select=id,server_id,channel_id,author_id,author_name,content,created_at_ms&order=created_at_ms.desc&limit=40`
    );
    return rows
      .filter((r) => String(r.channel_id ?? '') !== DECORATION_META_CHANNEL_ID)
      .map((r) => {
        const rawContent = String(r.content ?? '');
        return {
          id: String(r.id ?? ''),
          serverId: String(r.server_id ?? ''),
          channelId: String(r.channel_id ?? ''),
          authorId: String(r.author_id ?? ''),
          authorName: typeof r.author_name === 'string' ? r.author_name : undefined,
          hasEveryone: hasEveryoneMention(rawContent),
          mentionedHandles: extractMentionedHandles(rawContent),
          snippet: summarizeMessageForSearch(rawContent).slice(0, 120),
          createdAtMs: Number(r.created_at_ms ?? 0),
        };
      });
  },

  async listVisibleChannelMessageStubsSince(
    afterCreatedAtMs: number
  ): Promise<ChannelMessageStub[]> {
    const safeAfterMs = Math.max(0, Math.floor(afterCreatedAtMs));
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?channel_id=neq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&created_at_ms=gt.${safeAfterMs}&select=id,server_id,channel_id,author_id,author_name,content,created_at_ms&order=created_at_ms.desc&limit=30`
    );
    return rows
      .filter((r) => String(r.channel_id ?? '') !== DECORATION_META_CHANNEL_ID)
      .map((r) => {
        const rawContent = String(r.content ?? '');
        return {
          id: String(r.id ?? ''),
          serverId: String(r.server_id ?? ''),
          channelId: String(r.channel_id ?? ''),
          authorId: String(r.author_id ?? ''),
          authorName: typeof r.author_name === 'string' ? r.author_name : undefined,
          hasEveryone: hasEveryoneMention(rawContent),
          mentionedHandles: extractMentionedHandles(rawContent),
          snippet: summarizeMessageForSearch(rawContent).slice(0, 120),
          createdAtMs: Number(r.created_at_ms ?? 0),
        };
      });
  },

  async sendServerMessage(
    msg: ChannelMessage
  ): Promise<{ createdAtMs: number } | undefined> {
    const reqStarted = Date.now();
    const rows = await restRequest<Array<{ id?: string; created_at?: string }>>(
      'server_messages?select=id,created_at',
      {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          id: msg.id,
          server_id: msg.serverId,
          channel_id: msg.channelId,
          author_id: msg.authorId,
          author_name: msg.authorName,
          author_username: msg.authorUsername,
          author_avatar: sanitizeStoredMediaUrl(msg.authorAvatar),
          content: msg.content,
          timestamp_label: msg.timestampLabel,
          reactions: msg.reactions,
          created_at_ms: msg.createdAtMs,
        },
      }
    );
    const createdIso = Array.isArray(rows) ? rows[0]?.created_at : undefined;
    const serverMs = typeof createdIso === 'string' ? Date.parse(createdIso) : NaN;
    if (Number.isFinite(serverMs) && serverMs > 0) {
      calibrateServerClock(serverMs, Date.now() - reqStarted);
      return { createdAtMs: serverMs };
    }
    return undefined;
  },

  async deleteServerMessage(messageId: string): Promise<void> {
    await restRequest<unknown>(
      `server_messages?id=eq.${encodeURIComponent(messageId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    );
  },

  async updateServerMessageContent(
    messageId: string,
    content: string
  ): Promise<void> {
    await restRequest<unknown>(
      `server_messages?id=eq.${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { content },
      }
    );
  },

  async updateMessageReactions(
    messageId: string,
    reactions: MessageReaction[]
  ): Promise<void> {
    await restRequest<unknown>(
      `server_messages?id=eq.${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { reactions },
      }
    );
  },

  async listFriendRelations(uid: string): Promise<FriendRelation[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `friend_relations?or=(from_uid.eq.${encodeURIComponent(uid)},to_uid.eq.${encodeURIComponent(uid)})&select=*&limit=100`
    );
    return rows.map(mapFriendRelationRow);
  },

  async createFriendRequest(id: string, fromUid: string, toUid: string): Promise<void> {
    await restRequest<unknown>('friend_relations?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id,
        from_uid: fromUid,
        to_uid: toUid,
        status: 'pending',
        updated_at: new Date().toISOString(),
      },
    });
  },

  async acceptFriendRequest(id: string): Promise<void> {
    await restRequest<unknown>(`friend_relations?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        status: 'accepted',
        updated_at: new Date().toISOString(),
      },
    });
  },

  async removeFriendRelation(id: string): Promise<void> {
    await restRequest<unknown>(`friend_relations?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      prefer: 'return=minimal',
    });
  },

  async blockUser(id: string, fromUid: string, toUid: string): Promise<void> {
    await restRequest<unknown>('friend_relations?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id,
        from_uid: fromUid,
        to_uid: toUid,
        status: 'blocked',
        updated_at: new Date().toISOString(),
      },
    });
  },

  async listDmMessages(uid: string): Promise<DirectMessage[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(
        uid
      )},to_uid.eq.${encodeURIComponent(
        uid
      )})&dm_key=not.in.(${encodeURIComponent(
        READ_CURSOR_DM_KEY
      )},${encodeURIComponent(
        DM_REACTION_DM_KEY
      )})&select=${DM_MSG_SELECT}&order=created_at.desc&limit=60`
    );
    return rows
      .filter(
        (r) =>
          String(r.dm_key ?? '') !== READ_CURSOR_DM_KEY &&
          String(r.dm_key ?? '') !== DM_REACTION_DM_KEY &&
          !String(r.id ?? '').startsWith('__read_cursors__') &&
          !String(r.id ?? '').startsWith('__quests__') &&
          !String(r.id ?? '').startsWith('__gift__') &&
          !String(r.id ?? '').startsWith('__dm_rx__')
      )
      .map(mapDmMessageRow)
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
  },

  async listDmMessagesSince(
    uid: string,
    afterCreatedAtMs: number
  ): Promise<DirectMessage[]> {
    const safeAfterMs = Math.max(0, Math.floor(afterCreatedAtMs));
    const safeSinceIso = new Date(safeAfterMs + 1).toISOString();
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(
        uid
      )},to_uid.eq.${encodeURIComponent(
        uid
      )})&dm_key=not.in.(${encodeURIComponent(
        READ_CURSOR_DM_KEY
      )},${encodeURIComponent(
        DM_REACTION_DM_KEY
      )})&or=(created_at.gt.${encodeURIComponent(
        safeSinceIso
      )},created_at_ms.gt.${safeAfterMs})&select=${DM_MSG_SELECT}&order=created_at.asc&limit=60`
    );
    return rows
      .filter(
        (r) =>
          String(r.dm_key ?? '') !== READ_CURSOR_DM_KEY &&
          String(r.dm_key ?? '') !== DM_REACTION_DM_KEY &&
          !String(r.id ?? '').startsWith('__read_cursors__') &&
          !String(r.id ?? '').startsWith('__quests__') &&
          !String(r.id ?? '').startsWith('__gift__') &&
          !String(r.id ?? '').startsWith('__dm_rx__')
      )
      .map(mapDmMessageRow)
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
  },

  async listDmMessagesForKey(dmKey: string, limit = 50): Promise<DirectMessage[]> {
    if (!dmKey) return [];
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?dm_key=eq.${encodeURIComponent(
        dmKey
      )}&select=${DM_MSG_SELECT}&order=created_at.desc&limit=${Math.max(10, Math.min(100, limit))}`
    );
    return rows
      .filter(
        (r) =>
          String(r.dm_key ?? '') !== READ_CURSOR_DM_KEY &&
          String(r.dm_key ?? '') !== DM_REACTION_DM_KEY &&
          !String(r.id ?? '').startsWith('__')
      )
      .map(mapDmMessageRow)
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
  },

  async listDmMessagesForKeySince(
    dmKey: string,
    afterCreatedAtMs: number,
    limit = 40
  ): Promise<DirectMessage[]> {
    if (!dmKey) return [];
    const safeLimit = Math.max(10, Math.min(100, limit));
    const safeAfterMs = Math.max(0, Math.floor(afterCreatedAtMs));
    const sinceIso = new Date(safeAfterMs + 1).toISOString();
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?dm_key=eq.${encodeURIComponent(
        dmKey
      )}&or=(created_at.gt.${encodeURIComponent(
        sinceIso
      )},created_at_ms.gt.${safeAfterMs})&select=${DM_MSG_SELECT}&order=created_at.asc&limit=${safeLimit}`
    );
    return rows
      .filter(
        (r) =>
          String(r.dm_key ?? '') !== READ_CURSOR_DM_KEY &&
          String(r.dm_key ?? '') !== DM_REACTION_DM_KEY &&
          !String(r.id ?? '').startsWith('__')
      )
      .map(mapDmMessageRow)
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
  },

  async listDmMessageIds(uid: string): Promise<string[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(
        uid
      )},to_uid.eq.${encodeURIComponent(
        uid
      )})&dm_key=not.in.(${encodeURIComponent(
        READ_CURSOR_DM_KEY
      )},${encodeURIComponent(
        DM_REACTION_DM_KEY
      )})&select=id&order=created_at.desc&limit=120`
    );
    return rows
      .map((r) => String(r.id ?? ''))
      .filter(
        (id) =>
          Boolean(id) &&
          !id.startsWith('__read_cursors__') &&
          !id.startsWith('__quests__') &&
          !id.startsWith('__gift__') &&
          !id.startsWith('__dm_rx__')
      );
  },

  async listDmReactions(
    uid: string
  ): Promise<Record<string, MessageReaction[]>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(
        uid
      )},to_uid.eq.${encodeURIComponent(
        uid
      )})&dm_key=eq.${encodeURIComponent(
        DM_REACTION_DM_KEY
      )}&select=id,from_uid,content&limit=500`
    ).catch(() => [] as Record<string, unknown>[]);

    const byMessage = new Map<string, Map<string, Set<string>>>();
    for (const row of rows) {
      const reactorUid = String(row.from_uid ?? '');
      if (!reactorUid || typeof row.content !== 'string') continue;
      try {
        const parsed = JSON.parse(row.content) as {
          messageId?: unknown;
          emojis?: unknown;
        };
        const messageId =
          typeof parsed.messageId === 'string' ? parsed.messageId : '';
        if (!messageId || !Array.isArray(parsed.emojis)) continue;
        let emojiMap = byMessage.get(messageId);
        if (!emojiMap) {
          emojiMap = new Map<string, Set<string>>();
          byMessage.set(messageId, emojiMap);
        }
        for (const item of parsed.emojis) {
          if (typeof item !== 'string' || !item) continue;
          let users = emojiMap.get(item);
          if (!users) {
            users = new Set<string>();
            emojiMap.set(item, users);
          }
          users.add(reactorUid);
        }
      } catch {
        // Ignore malformed DM reaction row
      }
    }

    const result: Record<string, MessageReaction[]> = {};
    byMessage.forEach((emojiMap, messageId) => {
      const arr: MessageReaction[] = [];
      emojiMap.forEach((users, emoji) => {
        if (users.size > 0) {
          arr.push({ emoji, userIds: Array.from(users) });
        }
      });
      if (arr.length > 0) {
        result[messageId] = arr;
      }
    });
    return result;
  },

  async saveDmUserReactions(
    dmKey: string,
    messageId: string,
    fromUid: string,
    toUid: string,
    emojis: string[]
  ): Promise<void> {
    const rowId = getDmReactionRowId(dmKey, messageId, fromUid);
    if (emojis.length === 0) {
      await restRequest<unknown>(
        `dm_messages?id=eq.${encodeURIComponent(rowId)}`,
        { method: 'DELETE', prefer: 'return=minimal' }
      ).catch(() => undefined);
      return;
    }

    await restRequest<unknown>('dm_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        dm_key: DM_REACTION_DM_KEY,
        from_uid: fromUid,
        to_uid: toUid,
        author_name: '__dm_rx__',
        author_avatar: '',
        content: JSON.stringify({ messageId, emojis }),
        timestamp_label: '',
        created_at_ms: 0,
      },
    });
  },

  async getReadCursors(uid: string): Promise<{
    channels: Record<string, number>;
    dms: Record<string, number>;
  }> {
    let channels: Record<string, number> = {};
    let dms: Record<string, number> = {};

    const [dmSyncRows] = await Promise.all([
      restRequest<Record<string, unknown>[]>(
        `dm_messages?id=eq.${encodeURIComponent(
          getReadCursorRowId(uid)
        )}&select=content&limit=1`
      ),
    ]);

    if (dmSyncRows.length > 0 && typeof dmSyncRows[0].content === 'string') {
      try {
        const parsed = JSON.parse(dmSyncRows[0].content) as {
          channels?: unknown;
          dms?: unknown;
        };
        channels = mergeCursorMaps(channels, sanitizeCursorMap(parsed.channels));
        dms = mergeCursorMaps(dms, sanitizeCursorMap(parsed.dms));
      } catch {
        // Ignore malformed cursor payload
      }
    }

    return { channels, dms };
  },

  async saveReadCursors(
    uid: string,
    channels: Record<string, number>,
    dms: Record<string, number>
  ): Promise<void> {
    const cleanChannels = sanitizeCursorMap(channels);
    const cleanDms = sanitizeCursorMap(dms);
    const payload = { channels: cleanChannels, dms: cleanDms };

    const rowId = getReadCursorRowId(uid);

    await restRequest<unknown>('dm_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        dm_key: READ_CURSOR_DM_KEY,
        from_uid: uid,
        to_uid: uid,
        author_name: '__sys__',
        author_avatar: '',
        content: JSON.stringify(payload),
        timestamp_label: '',
        created_at_ms: 0,
      },
    });
  },

  async sendDmMessage(
    msg: DirectMessage
  ): Promise<{ createdAtMs: number } | undefined> {
    const reqStarted = Date.now();
    const rows = await restRequest<Array<{ id?: string; created_at?: string }>>(
      'dm_messages?select=id,created_at',
      {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          id: msg.id,
          dm_key: msg.dmKey,
          from_uid: msg.fromUid,
          to_uid: msg.toUid,
          author_name: msg.authorName,
          author_avatar: sanitizeStoredMediaUrl(msg.authorAvatar),
          content: msg.content,
          timestamp_label: msg.timestampLabel,
          created_at_ms: msg.createdAtMs,
        },
      }
    );
    const createdIso = Array.isArray(rows) ? rows[0]?.created_at : undefined;
    const serverMs = typeof createdIso === 'string' ? Date.parse(createdIso) : NaN;
    if (Number.isFinite(serverMs) && serverMs > 0) {
      calibrateServerClock(serverMs, Date.now() - reqStarted);
      return { createdAtMs: serverMs };
    }
    return undefined;
  },

  async deleteDmMessage(messageId: string): Promise<void> {
    await restRequest<unknown>(
      `dm_messages?id=eq.${encodeURIComponent(messageId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    );
  },

  async updateDmMessageContent(
    messageId: string,
    content: string
  ): Promise<void> {
    await restRequest<unknown>(
      `dm_messages?id=eq.${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { content },
      }
    );
  },

  async getUserQuestState(uid: string): Promise<UserQuestState> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?id=eq.${encodeURIComponent(
        getQuestRowId(uid)
      )}&select=content&limit=1`
    );

    if (rows.length > 0 && typeof rows[0].content === 'string') {
      try {
        const parsed = JSON.parse(rows[0].content) as Partial<UserQuestState>;
        return {
          vcoinBalance: Math.max(0, Math.floor(Number(parsed.vcoinBalance ?? 0)) || 0),
          lastDailyClaimAtMs: Math.max(
            0,
            Math.floor(Number(parsed.lastDailyClaimAtMs ?? 0)) || 0
          ),
          dailyStreak: Math.max(0, Math.floor(Number(parsed.dailyStreak ?? 0)) || 0),
          voiceSecondsProgress: Math.max(
            0,
            Math.floor(Number(parsed.voiceSecondsProgress ?? 0)) || 0
          ),
          voiceQuestsClaimedCount: Math.max(
            0,
            Math.floor(Number(parsed.voiceQuestsClaimedCount ?? 0)) || 0
          ),
          streamSecondsProgress: Math.max(
            0,
            Math.floor(Number(parsed.streamSecondsProgress ?? 0)) || 0
          ),
          streamQuestsClaimedCount: Math.max(
            0,
            Math.floor(Number(parsed.streamQuestsClaimedCount ?? 0)) || 0
          ),
          textMessagesProgress: Math.max(
            0,
            Math.floor(Number(parsed.textMessagesProgress ?? 0)) || 0
          ),
          textQuestTier: Math.max(
            0,
            Math.floor(Number(parsed.textQuestTier ?? 0)) || 0
          ),
          ownedDecorations: sanitizeOwnedDecorations(parsed.ownedDecorations),
          equippedDecorationId: normalizeDecorationId(parsed.equippedDecorationId),
          ownedPets: sanitizeOwnedPets(parsed.ownedPets),
          activePetIds: sanitizeActivePets(
            parsed.activePetIds,
            sanitizeOwnedPets(parsed.ownedPets)
          ),
          purchaseInvoices: sanitizePurchaseInvoices(parsed.purchaseInvoices),
          claimedGiftIds: sanitizeClaimedGiftIds(parsed.claimedGiftIds),
          voskPlus: sanitizeVoskPlusSubscription(parsed.voskPlus),
        };
      } catch {
        // Ignore malformed quest payload
      }
    }
    return { ...DEFAULT_USER_QUEST_STATE };
  },

  async saveUserQuestState(uid: string, state: UserQuestState): Promise<void> {
    const owned = sanitizeOwnedDecorations(state.ownedDecorations);
    const equipped = normalizeDecorationId(state.equippedDecorationId);
    const ownedPets = sanitizeOwnedPets(state.ownedPets);
    const activePetIds = sanitizeActivePets(state.activePetIds, ownedPets);
    const invoices = sanitizePurchaseInvoices(state.purchaseInvoices);
    const claimedGiftIds = sanitizeClaimedGiftIds(state.claimedGiftIds);
    const voskPlus = sanitizeVoskPlusSubscription(state.voskPlus);
    const clean: UserQuestState = {
      vcoinBalance: Math.max(0, Math.floor(Number(state.vcoinBalance) || 0)),
      lastDailyClaimAtMs: Math.max(
        0,
        Math.floor(Number(state.lastDailyClaimAtMs) || 0)
      ),
      dailyStreak: Math.max(0, Math.floor(Number(state.dailyStreak) || 0)),
      voiceSecondsProgress: Math.max(
        0,
        Math.floor(Number(state.voiceSecondsProgress) || 0)
      ),
      voiceQuestsClaimedCount: Math.max(
        0,
        Math.floor(Number(state.voiceQuestsClaimedCount) || 0)
      ),
      streamSecondsProgress: Math.max(
        0,
        Math.floor(Number(state.streamSecondsProgress ?? 0) || 0)
      ),
      streamQuestsClaimedCount: Math.max(
        0,
        Math.floor(Number(state.streamQuestsClaimedCount ?? 0) || 0)
      ),
      textMessagesProgress: Math.max(
        0,
        Math.floor(Number(state.textMessagesProgress ?? 0) || 0)
      ),
      textQuestTier: Math.max(
        0,
        Math.floor(Number(state.textQuestTier ?? 0) || 0)
      ),
      ownedDecorations: owned,
      equippedDecorationId: equipped,
      ownedPets,
      activePetIds,
      purchaseInvoices: invoices,
      claimedGiftIds,
      voskPlus,
    };

    const rowId = getQuestRowId(uid);

    await restRequest<unknown>('dm_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        dm_key: READ_CURSOR_DM_KEY,
        from_uid: uid,
        to_uid: uid,
        author_name: '__sys_quests__',
        author_avatar: '',
        content: JSON.stringify(clean),
        timestamp_label: '',
        created_at_ms: 0,
      },
    });
  },

  async saveUserAvatarDecoration(
    uid: string,
    decorationId: string | null
  ): Promise<void> {
    const clean = normalizeDecorationId(decorationId);
    const rowId = `__deco__${uid}`;

    await this.updateUserFields(uid, { avatarDecoration: clean }).catch(
      () => undefined
    );

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: uid,
        author_name: '__sys_deco__',
        author_username: 'sys',
        author_avatar: '',
        content: clean ?? '',
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async listUserAvatarDecorations(): Promise<Record<string, string>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=eq.__sys_deco__&select=author_id,content&limit=500`
    );

    const map: Record<string, string> = {};
    for (const row of rows) {
      const uid = String(row.author_id ?? '');
      const clean = normalizeDecorationId(
        typeof row.content === 'string' ? row.content : ''
      );
      if (uid && clean) {
        map[uid] = clean;
      }
    }
    return map;
  },

  async saveUserVoskPlusBadge(
    uid: string,
    tier: VoskPlusTier | null,
    expiresAtMs: number
  ): Promise<void> {
    if (!uid) return;
    const rowId = getVoskPlusRowId(uid);
    const validExpiry = Math.max(0, Math.floor(Number(expiresAtMs) || 0));
    const isActive =
      (tier === 'basic' || tier === 'plus') && validExpiry > Date.now();
    const content = isActive
      ? JSON.stringify({ tier, expiresAtMs: validExpiry })
      : '';

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: uid,
        author_name: '__sys_voskplus__',
        author_username: 'sys',
        author_avatar: '',
        content,
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async listUserVoskPlusBadges(): Promise<
    Record<string, { tier: VoskPlusTier; expiresAtMs: number }>
  > {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=eq.__sys_voskplus__&select=author_id,content&limit=500`
    );

    const nowMs = Date.now();
    const map: Record<string, { tier: VoskPlusTier; expiresAtMs: number }> = {};
    for (const row of rows) {
      const uid = String(row.author_id ?? '');
      if (!uid || typeof row.content !== 'string') continue;
      const raw = row.content.trim();
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as {
          tier?: unknown;
          expiresAtMs?: unknown;
        };
        const tier =
          parsed.tier === 'basic' || parsed.tier === 'plus'
            ? parsed.tier
            : null;
        const expiresAtMs = Math.max(
          0,
          Math.floor(Number(parsed.expiresAtMs ?? 0)) || 0
        );
        if (tier && expiresAtMs > nowMs) {
          map[uid] = { tier, expiresAtMs };
        }
      } catch {
        // Ignore malformed voskplus metadata row
      }
    }
    return map;
  },

  async saveUserProfileBanner(uid: string, banner: string): Promise<void> {
    const clean = sanitizeStoredMediaUrl(banner);
    if (!clean && banner.trim().startsWith('data:')) {
      return;
    }
    const rowId = getBannerRowId(uid);

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: uid,
        author_name: '__sys_banner__',
        author_username: 'sys',
        author_avatar: '',
        content: clean,
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async listUserBanners(): Promise<Record<string, string>> {
    // Only return https:// R2/CDN banners — strictly exclude legacy inline base64 data: blobs!
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=eq.__sys_banner__&content=like.https%3A%2F%2F*&select=author_id,content&limit=500`
    );

    const map: Record<string, string> = {};
    for (const row of rows) {
      const uid = String(row.author_id ?? '');
      const clean =
        typeof row.content === 'string' ? row.content.trim() : '';
      if (uid && clean) {
        map[uid] = clean;
      }
    }
    return map;
  },

  async saveUserProfileTheme(
    uid: string,
    profileTheme: string | null
  ): Promise<void> {
    const clean = typeof profileTheme === 'string' ? profileTheme.trim() : '';
    const rowId = getProfileThemeRowId(uid);

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: uid,
        author_name: '__sys_profile_theme__',
        author_username: 'sys',
        author_avatar: '',
        content: clean,
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async listUserProfileThemes(): Promise<Record<string, string>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=eq.__sys_profile_theme__&select=author_id,content&limit=500`
    );

    const map: Record<string, string> = {};
    for (const row of rows) {
      const uid = String(row.author_id ?? '');
      const clean =
        typeof row.content === 'string' ? row.content.trim() : '';
      if (uid && clean) {
        map[uid] = clean;
      }
    }
    return map;
  },

  async saveUserAboutMe(uid: string, aboutMe: string): Promise<void> {
    const clean = typeof aboutMe === 'string' ? aboutMe.trim().slice(0, 220) : '';
    const rowId = getAboutMeRowId(uid);

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: uid,
        author_name: '__sys_about_me__',
        author_username: 'sys',
        author_avatar: '',
        content: clean,
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async listUserAboutMe(): Promise<Record<string, string>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=eq.__sys_about_me__&select=author_id,content&limit=500`
    );

    const map: Record<string, string> = {};
    for (const row of rows) {
      const uid = String(row.author_id ?? '');
      const clean =
        typeof row.content === 'string' ? row.content.trim().slice(0, 220) : '';
      if (uid && clean) {
        map[uid] = clean;
      }
    }
    return map;
  },

  async saveUserJoinedAt(uid: string, createdAt: string): Promise<void> {
    const clean = createdAt.trim();
    if (!uid || !clean || Number.isNaN(Date.parse(clean))) return;
    const rowId = getJoinedAtRowId(uid);

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: uid,
        author_name: '__sys_joined_at__',
        author_username: 'sys',
        author_avatar: '',
        content: clean,
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async saveJoinedAtDirectorySnapshot(
    actorUid: string,
    map: Record<string, string>
  ): Promise<void> {
    if (!actorUid) return;
    const cleanMap: Record<string, string> = {};
    for (const [uid, iso] of Object.entries(map)) {
      const clean = typeof iso === 'string' ? iso.trim() : '';
      if (uid && clean && !Number.isNaN(Date.parse(clean))) {
        cleanMap[uid] = clean;
      }
    }
    if (Object.keys(cleanMap).length === 0) return;

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: JOINED_AT_DIR_ROW_ID,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: actorUid,
        author_name: '__sys_joined_dir__',
        author_username: 'sys',
        author_avatar: '',
        content: JSON.stringify(cleanMap),
        timestamp_label: '',
        reactions: [],
        created_at_ms: 0,
      },
    });
  },

  async listUserJoinedAt(): Promise<Record<string, string>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=in.(__sys_joined_dir__,__sys_joined_at__)&select=author_id,author_name,content&limit=500`
    );

    const map: Record<string, string> = {};
    for (const row of rows) {
      if (row.author_name !== '__sys_joined_dir__' || typeof row.content !== 'string') {
        continue;
      }
      try {
        const parsed = JSON.parse(row.content) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          for (const [uid, iso] of Object.entries(parsed)) {
            const clean = typeof iso === 'string' ? iso.trim() : '';
            if (uid && clean && !Number.isNaN(Date.parse(clean))) {
              map[uid] = clean;
            }
          }
        }
      } catch {
        // Ignore malformed joined directory snapshot
      }
    }
    for (const row of rows) {
      if (row.author_name !== '__sys_joined_at__') continue;
      const uid = String(row.author_id ?? '');
      const clean = typeof row.content === 'string' ? row.content.trim() : '';
      if (uid && clean && !Number.isNaN(Date.parse(clean))) {
        map[uid] = clean;
      }
    }
    return map;
  },

  async sendVcoinGift(gift: UserVcoinGift): Promise<void> {
    const cleanAmount = Math.max(1, Math.floor(Number(gift.amount) || 0));
    const cleanGift: UserVcoinGift = {
      ...gift,
      amount: cleanAmount,
      note: gift.note?.trim() || undefined,
    };
    const rowId = getGiftRowId(cleanGift.toUid, cleanGift.id);
    await restRequest<unknown>('dm_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        dm_key: READ_CURSOR_DM_KEY,
        from_uid: cleanGift.fromUid,
        to_uid: cleanGift.toUid,
        author_name: '__sys_vcoin_gift__',
        author_avatar: cleanGift.fromAvatar ?? '',
        content: JSON.stringify(cleanGift),
        timestamp_label: '',
        created_at_ms: cleanGift.createdAtMs,
      },
    });
  },

  async listPendingVcoinGifts(uid: string): Promise<UserVcoinGift[]> {
    const [rows, claimRows] = await Promise.all([
      restRequest<Record<string, unknown>[]>(
        `dm_messages?to_uid=eq.${encodeURIComponent(
          uid
        )}&author_name=eq.__sys_vcoin_gift__&order=created_at_ms.asc&limit=50`
      ).catch(() => [] as Record<string, unknown>[]),
      restRequest<Record<string, unknown>[]>(
        `dm_messages?to_uid=eq.${encodeURIComponent(
          uid
        )}&author_name=eq.__sys_vcoin_gift_claim__&select=content&limit=250`
      ).catch(() => [] as Record<string, unknown>[]),
    ]);

    const claimedIds = new Set<string>();
    for (const row of claimRows) {
      if (typeof row.content !== 'string') continue;
      const raw = row.content.trim();
      if (!raw) continue;
      if (raw.startsWith('{')) {
        try {
          const parsed = JSON.parse(raw) as { giftId?: unknown };
          if (typeof parsed.giftId === 'string' && parsed.giftId.trim()) {
            claimedIds.add(parsed.giftId.trim());
          }
        } catch {
          // Ignore malformed claim record
        }
      } else {
        claimedIds.add(raw);
      }
    }

    const out: UserVcoinGift[] = [];
    for (const row of rows) {
      if (typeof row.content !== 'string') continue;
      try {
        const parsed = JSON.parse(row.content) as Partial<UserVcoinGift>;
        const amount = Math.floor(Number(parsed.amount ?? 0));
        const giftId = typeof parsed.id === 'string' ? parsed.id.trim() : '';
        if (
          giftId &&
          !claimedIds.has(giftId) &&
          parsed.toUid === uid &&
          Number.isFinite(amount) &&
          amount > 0 &&
          !parsed.openedAtMs
        ) {
          out.push({
            id: giftId,
            toUid: String(parsed.toUid),
            fromUid: String(parsed.fromUid || ''),
            fromName: String(parsed.fromName || 'Admin'),
            fromAvatar:
              typeof parsed.fromAvatar === 'string'
                ? parsed.fromAvatar
                : undefined,
            amount,
            giftKind:
              parsed.giftKind === 'decoration'
                ? 'decoration'
                : parsed.giftKind === 'voskplus'
                ? 'voskplus'
                : 'vcoin',
            decorationId:
              typeof parsed.decorationId === 'string'
                ? parsed.decorationId
                : undefined,
            decorationName:
              typeof parsed.decorationName === 'string'
                ? parsed.decorationName
                : undefined,
            decorationCategory:
              typeof parsed.decorationCategory === 'string'
                ? parsed.decorationCategory
                : undefined,
            decorationAccentColor:
              typeof parsed.decorationAccentColor === 'string'
                ? parsed.decorationAccentColor
                : undefined,
            voskPlusTier:
              parsed.voskPlusTier === 'basic' || parsed.voskPlusTier === 'plus'
                ? parsed.voskPlusTier
                : undefined,
            voskPlusBilling:
              parsed.voskPlusBilling === 'yearly' ||
              parsed.voskPlusBilling === 'monthly'
                ? parsed.voskPlusBilling
                : undefined,
            note: typeof parsed.note === 'string' ? parsed.note : undefined,
            createdAtMs: Number(parsed.createdAtMs || Date.now()),
          });
        }
      } catch {
        // Ignore malformed gift row
      }
    }
    return out;
  },

  async claimVcoinGift(toUid: string, giftId: string): Promise<void> {
    const cleanGiftId = giftId.trim();
    if (!toUid || !cleanGiftId) return;

    const claimRowId = getGiftClaimRowId(toUid, cleanGiftId);
    const giftRowId = getGiftRowId(toUid, cleanGiftId);

    // Record a recipient-owned claim receipt so RLS always persists the claim across sessions/devices
    await restRequest<unknown>('dm_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: claimRowId,
        dm_key: READ_CURSOR_DM_KEY,
        from_uid: toUid,
        to_uid: toUid,
        author_name: '__sys_vcoin_gift_claim__',
        author_avatar: '',
        content: cleanGiftId,
        timestamp_label: '',
        created_at_ms: Date.now(),
      },
    });

    await restRequest<unknown>(
      `dm_messages?id=eq.${encodeURIComponent(giftRowId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    ).catch(() => undefined);
  },

  async savePulseDrop<
    T extends {
      id: string;
      ownerUid: string;
      createdAtMs: number;
      mediaUrl: string;
    },
  >(drop: T): Promise<void> {
    if (!drop?.id || !drop.ownerUid) {
      throw new Error('Missing Pulse drop id or owner.');
    }
    const rowId = getPulseDropRowId(drop.id);
    const createdMs =
      Number.isFinite(Number(drop.createdAtMs)) && Number(drop.createdAtMs) > 0
        ? Math.floor(Number(drop.createdAtMs))
        : getServerNowMs();

    await restRequest<unknown>('server_messages?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id: rowId,
        server_id: DEFAULT_COMMUNITY_SERVER.id,
        channel_id: DECORATION_META_CHANNEL_ID,
        author_id: drop.ownerUid,
        author_name: PULSE_DROP_AUTHOR_NAME,
        author_username: 'sys',
        author_avatar: '',
        content: JSON.stringify(drop),
        timestamp_label: '',
        reactions: [],
        created_at_ms: createdMs,
      },
    });
  },

  async listPulseDrops(): Promise<Record<string, unknown>[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        DEFAULT_COMMUNITY_SERVER.id
      )}&channel_id=eq.${encodeURIComponent(
        DECORATION_META_CHANNEL_ID
      )}&author_name=eq.${encodeURIComponent(
        PULSE_DROP_AUTHOR_NAME
      )}&select=id,author_id,content,created_at_ms&order=created_at_ms.desc&limit=120`
    );

    const out: Record<string, unknown>[] = [];
    for (const row of rows) {
      if (typeof row.content !== 'string' || !row.content.trim()) continue;
      try {
        const parsed = JSON.parse(row.content) as Record<string, unknown>;
        if (
          parsed &&
          typeof parsed === 'object' &&
          typeof parsed.id === 'string' &&
          typeof parsed.mediaUrl === 'string' &&
          parsed.mediaUrl.trim()
        ) {
          out.push({
            ...parsed,
            ownerUid:
              typeof parsed.ownerUid === 'string' && parsed.ownerUid
                ? parsed.ownerUid
                : String(row.author_id ?? ''),
            createdAtMs: Number(parsed.createdAtMs ?? row.created_at_ms ?? 0),
          });
        }
      } catch {
        // Ignore malformed Pulse drop row
      }
    }
    return out;
  },

  async deletePulseDrop(dropId: string): Promise<void> {
    if (!dropId) return;
    const rowId = getPulseDropRowId(dropId);
    await restRequest<unknown>(
      `server_messages?id=eq.${encodeURIComponent(rowId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    );
  },
};
