import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRightLeft, Phone, PhoneOff, Video } from 'lucide-react';
import {
  SUPABASE_ANON_KEY,
  buildSupabaseApiUrl,
  supabase,
  supabaseAuth,
} from './lib/supabase';
import {
  ChannelMessageStub,
  DEFAULT_USER_QUEST_STATE,
  MissingSchemaError,
  getServerNowMs,
  isTransientNetworkError,
  mapChannelMessageRow,
  mapDmMessageRow,
  mergeCursorMaps,
  mergePurchaseInvoices,
  sanitizePurchaseInvoices,
  supabaseDb,
} from './lib/supabaseDb';
import {
  ChatRealtimeSignal,
  LivePresenceState,
  RealtimePresenceClient,
} from './lib/realtimePresence';
import {
  VoiceDiagnosticSnapshot,
  VoiceWebRtcManager,
} from './lib/voiceWebRtc';
import {
  AppView,
  CenterDestination,
  ChannelMessage,
  ChannelPermissionRole,
  DirectMessage,
  DiscordServer,
  FriendRelation,
  HubRole,
  LiveGameActivity,
  LiveListeningActivity,
  MemberPresence,
  MessageReaction,
  PresenceStatus,
  PurchaseInvoice,
  UserProfile,
  UserQuestState,
  UserVcoinGift,
  VoskPlusBilling,
  VoskPlusSubscription,
  VoskPlusTier,
} from './types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  DEFAULT_COMMUNITY_SERVER,
  MusicChannelKind,
  OnboardingDraft,
  buildUserProfilePayload,
  createHipHopBotPresence,
  createLofiBotPresence,
  createMetalBotPresence,
  createMusicBotPresence,
  createPopBotPresence,
  createRockBotPresence,
  extractInviteCode,
  filterServerMembers,
  generateInviteCode,
  getMusicChannelKind,
  isChillingChannel,
  makeDmKey,
  suggestUsernameFromName,
  toggleMessageReaction,
} from './utils/onboardingValidation';
import {
  MovieSharePayload,
  encodeRichMessage,
  summarizeMessageForSearch,
} from './utils/chatPayloads';
import {
  canUserSpeakInVoiceChannel,
  canUserWriteInChannel,
  formatAllowedRolesSummary,
  hasEveryoneMention,
  hasUserMention,
  isChannelRoleRestricted,
  sanitizeChannelPermissionRoles,
} from './utils/channelPermissions';
import {
  applyDefaultRolesToMember,
  canActorAssignSpecificRole,
  canActorManageAnyRole,
  ensureServerRoles,
  getMemberRoles,
  hasPermission,
} from './lib/rolesEngine';
import { executeRoleOperation } from './lib/rolesApi';
import {
  playAdminGrantCue,
  playChatMessageCue,
  playDirectMessageCue,
  playEveryoneMentionCue,
  playGiftClaimCue,
  playGiftReceiveCue,
  playGiftSendCue,
  playIncomingCallRing,
  playOutgoingRingbackCue,
  playPeerJoinCue,
  playPeerLeaveCue,
  playQuestClaimCue,
  playShopPurchaseCue,
  playVoiceJoinCue,
  playVoiceLeaveCue,
  playVoiceMoveCue,
  setAudioThemeMode,
} from './utils/audioSynth';
import {
  AvatarDecorationItem,
  normalizeDecorationId,
  sanitizeOwnedDecorations,
} from './utils/avatarDecorations';
import {
  MAX_ACTIVE_SCREEN_BUDDIES,
  ScreenBuddyItem,
  sanitizeActivePets,
  sanitizeOwnedPets,
} from './utils/screenBuddies';
import {
  LofiPlayerState,
  MUSIC_STATION_BY_KIND,
  lofiPlayer,
} from './utils/lofiPlayer';
import {
  DEFAULT_VOICE_KEYBIND_SETTINGS,
  VoiceKeybindSettings,
  isTypingTarget,
  loadVoiceKeybindSettings,
  saveVoiceKeybindSettings,
} from './utils/voiceKeybinds';
import { SoundboardPad, getSoundboardPadById } from './utils/soundboardCatalog';
import { soundboardEngine } from './utils/soundboardEngine';
import { createSimulatedScreenStream } from './utils/screenStreamFallback';
import {
  ThemeMode,
  applyThemeMode,
  getInitialThemeMode,
  modeToProfileTheme,
  profileThemeToMode,
} from './utils/theme';
import {
  isHubPrivilegedRole,
  isOwnerEmail,
  resolveHubRole,
} from './utils/adminPermissions';
import { AppLoadingSplash } from './components/AppLoadingSplash';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { OnboardingFlow } from './components/OnboardingFlow';
import { ServerRail, UnreadDmNotification } from './components/ServerRail';
import {
  DEFAULT_SERVER_PREFERENCE,
  ServerContextMenu,
  ServerPreference,
  isServerMuted,
  loadServerPreferences,
  saveServerPreferences,
} from './components/ServerContextMenu';
import { ChannelSidebar } from './components/ChannelSidebar';
import { FriendsView } from './components/FriendsView';
import {
  DAILY_CLAIM_COOLDOWN_MS,
  DAILY_CLAIM_REWARD_VCOIN,
  QuestsView,
  STREAM_QUEST_GOAL_SECONDS,
  STREAM_QUEST_REWARD_VCOIN,
  VOICE_HOUR_GOAL_SECONDS,
  VOICE_HOUR_REWARD_VCOIN,
  getTextQuestGoalAndReward,
} from './components/QuestsView';
import { VoiceRoomView } from './components/VoiceRoomView';
import { ChatPanel, DisplayMessage } from './components/ChatPanel';
import { DecoratedAvatar } from './components/AvatarDecorationFrame';
import {
  IncomingMessageToastItem,
  IncomingMessageToastStack,
} from './components/IncomingMessageToastStack';
import { RightPanel } from './components/RightPanel';
import { MemberProfileCard } from './components/MemberProfileCard';
import {
  AdminDashboardView,
  AdminUserRecord,
} from './components/AdminDashboardView';
import {
  AddFriendModal,
  CreateChannelModal,
  CreateServerModal,
  QuickSearchModal,
  ScreenSharePickerModal,
  ServerInviteModal,
  UserSettingsModal,
} from './components/Modals';
import { ServerSettingsModal } from './components/ServerSettingsModal';
import { EditChannelModal } from './components/EditChannelModal';
import { DownloadDesktopModal } from './components/DownloadDesktopModal';
import {
  DesktopDisplaySource,
  DesktopScreenPickerModal,
} from './components/DesktopScreenPickerModal';
import { fetchGameCover } from './components/GameActivityCard';
import { VcoinGiftModal } from './components/VcoinGiftModal';
import { SendVcoinGiftModal } from './components/SendVcoinGiftModal';
import { ShopView } from './components/ShopView';
import { ScreenBuddiesOverlay } from './components/ScreenBuddiesOverlay';
import { VoskPlusView } from './components/VoskPlusView';
import { MusicPlayerView } from './components/MusicPlayerView';
import { MoviesView } from './components/MoviesView';
import { GamesView } from './components/GamesView';
import { FloatingMusicWidget } from './components/FloatingMusicWidget';
import {
  FloatingStreamItem,
  FloatingStreamPip,
} from './components/FloatingStreamPip';
import { StreamQualityStats } from './lib/voiceWebRtc';
import { ExplorePulseView } from './components/ExplorePulseView';
import {
  AppNotificationItem,
  NotificationDrawer,
  NotificationsProvider,
} from './components/NotificationCenter';
import { pulseStore, slugHandle } from './lib/pulseEngine';
import { musicDeckEngine } from './lib/musicDeckEngine';
import { musicTasteEngine } from './lib/musicTasteEngine';
import { AppWorldThemeOverlay } from './components/AppWorldThemeOverlay';
import { MemberContextMenu } from './components/MemberContextMenu';
import { ServerWorldModal } from './components/ServerWorldModal';
import {
  AppWorldThemeId,
  VOSK_PLUS_PLANS,
  VoskPlusThemePreset,
  applyAppWorldTheme,
  getActiveVoskPlusTier,
  getSavedAppWorldTheme,
  getVcoinWithMultiplier,
  getVoskPlusDurationMs,
  getVoskPlusPrice,
  getVoskPlusUpgradePrice,
  isFreeAppWorldThemeId,
  isValidAppWorldThemeId,
  mergeVoskPlusSubscriptions,
  sanitizeVoskPlusSubscription,
} from './utils/voskPlus';
import {
  buildAppPageTitle,
  buildAppPath,
  parseAppRoute,
} from './utils/appRouter';

const PENDING_INVITE_STORAGE_KEY = 'cadence_pending_invite';

function getInitialRoute() {
  if (typeof window === 'undefined') {
    return parseAppRoute('/', '');
  }
  return parseAppRoute(window.location.pathname, window.location.search);
}

function getInitialPendingInvite(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const fromUrl = extractInviteCode(params.get('invite') ?? '');
  if (fromUrl) {
    try {
      window.localStorage.setItem(PENDING_INVITE_STORAGE_KEY, fromUrl);
    } catch {
      // Ignore storage failures
    }
    return fromUrl;
  }
  try {
    const stored = window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY);
    return stored ? extractInviteCode(stored) || null : null;
  } catch {
    return null;
  }
}

function formatNowLabel(): string {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, '0')}:${now
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
}

interface ReadCursorStore {
  uid: string;
  channels: Record<string, number>;
  dms: Record<string, number>;
}

function loadReadCursors(uid: string): ReadCursorStore {
  const empty: ReadCursorStore = { uid, channels: {}, dms: {} };
  if (typeof window === 'undefined' || !uid) return empty;
  try {
    const raw = window.localStorage.getItem(`cadence_read_cursors_${uid}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<ReadCursorStore>;
    return {
      uid,
      channels:
        parsed.channels && typeof parsed.channels === 'object'
          ? parsed.channels
          : {},
      dms: parsed.dms && typeof parsed.dms === 'object' ? parsed.dms : {},
    };
  } catch {
    return empty;
  }
}

function loadLeftServerIds(uid: string): string[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`cadence_left_servers_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x)).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function saveLeftServerIds(uid: string, ids: string[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `cadence_left_servers_${uid}`,
      JSON.stringify(ids)
    );
  } catch {
    // Ignore storage errors
  }
}

function loadQuestState(uid: string): UserQuestState {
  if (typeof window === 'undefined' || !uid) {
    return { ...DEFAULT_USER_QUEST_STATE };
  }
  try {
    const raw = window.localStorage.getItem(`voskchat_quests_${uid}`);
    if (!raw) return { ...DEFAULT_USER_QUEST_STATE };
    const parsed = JSON.parse(raw) as Partial<UserQuestState>;
    const ownedPets = sanitizeOwnedPets(parsed.ownedPets);
    return {
      vcoinBalance: Math.max(0, Math.floor(Number(parsed.vcoinBalance ?? 0)) || 0),
      lastDailyClaimAtMs: Math.max(
        0,
        Math.floor(Number(parsed.lastDailyClaimAtMs ?? 0)) || 0
      ),
      dailyStreak: Math.max(0, Math.floor(Number(parsed.dailyStreak ?? 0)) || 0),
      voiceSecondsProgress: Math.min(
        VOICE_HOUR_GOAL_SECONDS,
        Math.max(0, Math.floor(Number(parsed.voiceSecondsProgress ?? 0)) || 0)
      ),
      voiceQuestsClaimedCount: Math.max(
        0,
        Math.floor(Number(parsed.voiceQuestsClaimedCount ?? 0)) || 0
      ),
      streamSecondsProgress: Math.min(
        STREAM_QUEST_GOAL_SECONDS,
        Math.max(0, Math.floor(Number(parsed.streamSecondsProgress ?? 0)) || 0)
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
      ownedPets,
      activePetIds: sanitizeActivePets(parsed.activePetIds, ownedPets),
      purchaseInvoices: sanitizePurchaseInvoices(parsed.purchaseInvoices),
      claimedGiftIds: Array.isArray(parsed.claimedGiftIds)
        ? parsed.claimedGiftIds
            .map((x) => (typeof x === 'string' ? x.trim() : ''))
            .filter(Boolean)
            .slice(-200)
        : [],
      voskPlus: sanitizeVoskPlusSubscription(parsed.voskPlus),
    };
  } catch {
    return { ...DEFAULT_USER_QUEST_STATE };
  }
}

function saveQuestStateLocal(uid: string, state: UserQuestState): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(`voskchat_quests_${uid}`, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

function loadClaimedGiftIds(uid: string): string[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`voskchat_claimed_gifts_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x)).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function saveClaimedGiftIds(uid: string, ids: string[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `voskchat_claimed_gifts_${uid}`,
      JSON.stringify(ids.slice(-200))
    );
  } catch {
    // Ignore storage errors
  }
}

function buildSummonedBotPresence(
  kind: MusicChannelKind,
  serverId: string,
  channelId: string
): MemberPresence {
  if (kind === 'hiphop') return createHipHopBotPresence(serverId, channelId);
  if (kind === 'rock') return createRockBotPresence(serverId, channelId);
  if (kind === 'pop') return createPopBotPresence(serverId, channelId);
  if (kind === 'metal') return createMetalBotPresence(serverId, channelId);
  return createLofiBotPresence(serverId, channelId);
}

interface MentionToastItem {
  id: string;
  serverId: string;
  channelId: string;
  serverName: string;
  channelName: string;
  authorName: string;
  preview: string;
  isEveryone: boolean;
  createdAtMs: number;
}

function filterServersForUser(
  rawServers: DiscordServer[],
  uid: string,
  ownerFlag: boolean,
  leftIds: Set<string>
): DiscordServer[] {
  const byId = new Map<string, DiscordServer>();
  byId.set(DEFAULT_COMMUNITY_SERVER.id, DEFAULT_COMMUNITY_SERVER);
  rawServers.forEach((s) => byId.set(s.id, s));

  return Array.from(byId.values())
    .filter((s) => {
      if (s.id === DEFAULT_COMMUNITY_SERVER.id) return true;
      if (s.ownerId === uid) return true;
      if (!ownerFlag && s.bannedIds?.includes(uid)) return false;
      if (leftIds.has(s.id)) return false;
      return s.memberIds.includes(uid) || s.isPublic;
    })
    .sort((a, b) => {
      if (a.id === DEFAULT_COMMUNITY_SERVER.id) return -1;
      if (b.id === DEFAULT_COMMUNITY_SERVER.id) return 1;
      return a.name.localeCompare(b.name);
    });
}

const PROFILE_CACHE_PREFIX = 'voskchat_profile_cache_v1_';
const WORKSPACE_CACHE_PREFIX = 'voskchat_workspace_cache_v1_';

function trimOversizedInlineMedia(val: string | undefined, maxLen = 64_000): string {
  if (!val) return '';
  if (val.startsWith('data:') && val.length > maxLen) return '';
  return val;
}

function loadCachedUserProfile(uid: string): UserProfile | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (
      parsed &&
      parsed.uid === uid &&
      parsed.onboardingCompleted === true &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.username === 'string' &&
      typeof parsed.avatar === 'string'
    ) {
      return parsed as UserProfile;
    }
  } catch {
    // Ignore corrupted profile cache
  }
  return null;
}

function saveCachedUserProfile(uid: string, profile: UserProfile | null): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const key = `${PROFILE_CACHE_PREFIX}${uid}`;
    if (!profile) {
      window.localStorage.removeItem(key);
      return;
    }
    const compact: UserProfile = {
      ...profile,
      avatar: trimOversizedInlineMedia(profile.avatar, 96_000) || profile.avatar,
      banner: trimOversizedInlineMedia(profile.banner, 48_000),
    };
    window.localStorage.setItem(key, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors
  }
}

interface WorkspaceSnapshotCache {
  servers?: DiscordServer[];
  members?: MemberPresence[];
  friendRelations?: FriendRelation[];
  memberDecorationsMap?: Record<string, string>;
  memberVoskPlusMap?: Record<string, { tier: VoskPlusTier; expiresAtMs: number }>;
  memberProfileThemeMap?: Record<string, string>;
  memberAboutMeMap?: Record<string, string>;
  memberJoinedAtMap?: Record<string, string>;
}

function stripEphemeralMemberPresence(m: MemberPresence): MemberPresence {
  return {
    ...m,
    status: 'offline',
    activeVoiceServerId: '',
    activeVoiceChannelId: '',
    isMuted: false,
    isDeafened: false,
    isSharingScreen: false,
  };
}

function loadCachedWorkspaceSnapshot(uid: string): WorkspaceSnapshotCache | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${WORKSPACE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceSnapshotCache;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      ...parsed,
      members: Array.isArray(parsed.members)
        ? parsed.members.map(stripEphemeralMemberPresence)
        : undefined,
    };
  } catch {
    return null;
  }
}

function saveCachedWorkspaceSnapshot(
  uid: string,
  snapshot: WorkspaceSnapshotCache
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const compactMembers = (snapshot.members ?? []).slice(0, 120).map((m) =>
      stripEphemeralMemberPresence({
        ...m,
        avatar: trimOversizedInlineMedia(m.avatar, 48_000) || CARTOON_AVATAR_PRESETS[0].image,
        banner: '',
      })
    );
    const compactServers = (snapshot.servers ?? []).slice(0, 30).map((s) => ({
      ...s,
      iconUrl: trimOversizedInlineMedia(s.iconUrl, 48_000) || undefined,
    }));
    window.localStorage.setItem(
      `${WORKSPACE_CACHE_PREFIX}${uid}`,
      JSON.stringify({
        servers: compactServers,
        members: compactMembers,
        friendRelations: (snapshot.friendRelations ?? []).slice(0, 100),
        memberDecorationsMap: snapshot.memberDecorationsMap ?? {},
        memberVoskPlusMap: snapshot.memberVoskPlusMap ?? {},
        memberProfileThemeMap: snapshot.memberProfileThemeMap ?? {},
        memberAboutMeMap: snapshot.memberAboutMeMap ?? {},
        memberJoinedAtMap: snapshot.memberJoinedAtMap ?? {},
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

const DM_CACHE_PREFIX = 'voskchat_dm_cache_v1_';
const SRV_MSGS_CACHE_PREFIX = 'voskchat_srv_msgs_cache_v1_';

function loadCachedDmMessages(uid: string): DirectMessage[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${DM_CACHE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DirectMessage[]) : [];
  } catch {
    return [];
  }
}

function saveCachedDmMessages(uid: string, list: DirectMessage[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const compact = list.slice(-80).map((m) => ({
      ...m,
      authorAvatar:
        trimOversizedInlineMedia(m.authorAvatar, 24_000) ||
        CARTOON_AVATAR_PRESETS[0].image,
      content: m.content.length > 16_000 ? '' : m.content,
    }));
    window.localStorage.setItem(`${DM_CACHE_PREFIX}${uid}`, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors
  }
}

function sortDmsChronologically(list: DirectMessage[]): DirectMessage[] {
  return [...list].sort(
    (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id)
  );
}

function sortChannelMsgsChronologically(
  list: ChannelMessage[]
): ChannelMessage[] {
  return [...list].sort(
    (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id)
  );
}

function compareMembersStable(a: MemberPresence, b: MemberPresence): number {
  const aBot = a.isBot ? 0 : 1;
  const bBot = b.isBot ? 0 : 1;
  if (aBot !== bBot) return aBot - bBot;
  const aName = (a.displayName || a.username || a.uid).trim().toLowerCase();
  const bName = (b.displayName || b.username || b.uid).trim().toLowerCase();
  const nameCmp = aName.localeCompare(bName, 'en', { sensitivity: 'base' });
  if (nameCmp !== 0) return nameCmp;
  return a.uid.localeCompare(b.uid);
}

function loadCachedServerMessages(serverId: string): ChannelMessage[] {
  if (typeof window === 'undefined' || !serverId) return [];
  try {
    const raw = window.localStorage.getItem(`${SRV_MSGS_CACHE_PREFIX}${serverId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChannelMessage[]) : [];
  } catch {
    return [];
  }
}

function saveCachedServerMessages(serverId: string, list: ChannelMessage[]): void {
  if (typeof window === 'undefined' || !serverId) return;
  try {
    const compact = list.slice(-60).map((m) => ({
      ...m,
      authorAvatar:
        trimOversizedInlineMedia(m.authorAvatar, 24_000) ||
        CARTOON_AVATAR_PRESETS[0].image,
      content: m.content.length > 16_000 ? '' : m.content,
    }));
    window.localStorage.setItem(
      `${SRV_MSGS_CACHE_PREFIX}${serverId}`,
      JSON.stringify(compact)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function readInitialAuthUserSync() {
  if (typeof window === 'undefined') return null;
  const session = supabaseAuth.getSession();
  if (!session?.user?.id) return null;
  return {
    uid: session.user.id,
    email: session.user.email ?? '',
    createdAt: session.user.created_at,
    displayName:
      session.user.user_metadata?.full_name ??
      session.user.email?.split('@')[0] ??
      'User',
  };
}

export default function App() {
  const initialAuthRef = useRef(readInitialAuthUserSync());
  const initialProfileRef = useRef(
    initialAuthRef.current ? loadCachedUserProfile(initialAuthRef.current.uid) : null
  );
  const initialWorkspaceRef = useRef(
    initialAuthRef.current ? loadCachedWorkspaceSnapshot(initialAuthRef.current.uid) : null
  );

  const initialRouteRef = useRef(getInitialRoute());
  const isApplyingPopstateRef = useRef(false);
  const didSyncInitialUrlRef = useRef(false);

  const [view, setView] = useState<AppView>(() => initialRouteRef.current.view);
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialThemeMode);
  const [showAppSplash, setShowAppSplash] = useState<boolean>(() =>
    Boolean(typeof window !== 'undefined' && (window as any).voskDesktop?.isDesktop)
  );
  const [desktopMainWindowRevealed, setDesktopMainWindowRevealed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const bridge = (window as {
      voskDesktop?: { isDesktop?: boolean; isSplashRevealed?: () => Promise<boolean> };
    }).voskDesktop;
    if (!bridge?.isDesktop || typeof bridge.isSplashRevealed !== 'function') {
      return true;
    }
    return false;
  });
  const [authReady, setAuthReady] = useState(() => Boolean(initialAuthRef.current));
  const [authUser, setAuthUser] = useState<{
    uid: string;
    email: string;
    displayName?: string;
    createdAt?: string;
  } | null>(() => initialAuthRef.current);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(
    () => initialProfileRef.current
  );
  const [isCheckingProfile, setIsCheckingProfile] = useState<boolean>(
    () => Boolean(initialAuthRef.current && !initialProfileRef.current)
  );
  const [profileLookupState, setProfileLookupState] = useState<
    'idle' | 'checking' | 'onboarded' | 'needs_onboarding' | 'network_error'
  >(() =>
    initialProfileRef.current
      ? 'onboarded'
      : initialAuthRef.current
        ? 'checking'
        : 'idle'
  );
  const [isSavingOnboarding, setIsSavingOnboarding] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);

  // Supabase-synced state (pre-hydrated from local cache for 0ms startup)
  const [servers, setServers] = useState<DiscordServer[]>(() => {
    const cached = initialWorkspaceRef.current?.servers;
    return cached && cached.length > 0 ? cached : [DEFAULT_COMMUNITY_SERVER];
  });
  const [syncedServerIds, setSyncedServerIds] = useState<string[]>(() => {
    const cached = initialWorkspaceRef.current?.servers;
    return cached && cached.length > 0
      ? cached.map((s) => s.id)
      : [DEFAULT_COMMUNITY_SERVER.id];
  });
  const [members, setMembers] = useState<MemberPresence[]>(
    () => initialWorkspaceRef.current?.members ?? []
  );
  const [livePresenceMap, setLivePresenceMap] = useState<
    Record<string, LivePresenceState>
  >({});
  const [voiceRoomLivePeers, setVoiceRoomLivePeers] = useState<string[]>([]);
  const [memberDecorationsMap, setMemberDecorationsMap] = useState<
    Record<string, string>
  >(() => initialWorkspaceRef.current?.memberDecorationsMap ?? {});
  const [memberVoskPlusMap, setMemberVoskPlusMap] = useState<
    Record<string, { tier: VoskPlusTier; expiresAtMs: number }>
  >(() => initialWorkspaceRef.current?.memberVoskPlusMap ?? {});
  const [memberProfileThemeMap, setMemberProfileThemeMap] = useState<
    Record<string, string>
  >(() => initialWorkspaceRef.current?.memberProfileThemeMap ?? {});
  const [memberAboutMeMap, setMemberAboutMeMap] = useState<
    Record<string, string>
  >(() => initialWorkspaceRef.current?.memberAboutMeMap ?? {});
  const [memberBannersMap, setMemberBannersMap] = useState<
    Record<string, string>
  >({});
  const [memberJoinedAtMap, setMemberJoinedAtMap] = useState<
    Record<string, string>
  >(() => initialWorkspaceRef.current?.memberJoinedAtMap ?? {});
  const [globalSyncUid, setGlobalSyncUid] = useState<string | null>(null);
  const [membersDbSyncedUid, setMembersDbSyncedUid] = useState<string | null>(null);
  const [presenceSynced, setPresenceSynced] = useState(false);
  const [initialAppGatePassed, setInitialAppGatePassed] = useState(false);
  const [channelMessages, setChannelMessages] = useState<ChannelMessage[]>([]);
  const [loadingServerMsgsId, setLoadingServerMsgsId] = useState<string | null>(null);
  const [switchingServerId, setSwitchingServerId] = useState<string | null>(null);
  const serverSwitchTimerRef = useRef<number | null>(null);
  const [channelMessageStubs, setChannelMessageStubs] = useState<
    ChannelMessageStub[]
  >([]);
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>(() =>
    initialAuthRef.current ? loadCachedDmMessages(initialAuthRef.current.uid) : []
  );
  const [friendRelations, setFriendRelations] = useState<FriendRelation[]>(
    () => initialWorkspaceRef.current?.friendRelations ?? []
  );
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [adminServers, setAdminServers] = useState<DiscordServer[]>(() => {
    const cached = initialWorkspaceRef.current?.servers;
    return cached && cached.length > 0 ? cached : [DEFAULT_COMMUNITY_SERVER];
  });
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminLastSyncedAt, setAdminLastSyncedAt] = useState<number>(() =>
    Date.now()
  );

  // Navigation & Voice State
  const [navMode, setNavMode] = useState<'home' | 'server'>(
    () => initialRouteRef.current.navMode
  );
  const [focusedPulseId, setFocusedPulseId] = useState<string | null>(null);
  const [focusedMovie, setFocusedMovie] = useState<MovieSharePayload | null>(null);
  const [activeServerId, setActiveServerId] = useState<string>(
    () => initialRouteRef.current.serverId || DEFAULT_COMMUNITY_SERVER.id
  );
  const [destination, setDestination] = useState<CenterDestination>(
    () => initialRouteRef.current.destination
  );
  const [activeVoice, setActiveVoice] = useState<{
    serverId: string;
    channelId: string;
  } | null>(null);
  const [voiceSessionSeq, setVoiceSessionSeq] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [selfSpeaking, setSelfSpeaking] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micRetryTick, setMicRetryTick] = useState(0);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [voiceDiagnostics, setVoiceDiagnostics] =
    useState<VoiceDiagnosticSnapshot | null>(null);
  const [remoteSpeakingMap, setRemoteSpeakingMap] = useState<
    Record<string, boolean>
  >({});
  const [remoteScreenStreams, setRemoteScreenStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [remoteRelayFrames, setRemoteRelayFrames] = useState<
    Record<string, string>
  >({});
  const [streamViewersBySharerUid, setStreamViewersBySharerUid] = useState<
    Record<string, string[]>
  >({});
  const [isStreamPipDismissed, setIsStreamPipDismissed] = useState(false);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const [isVoiceChatOpen, setIsVoiceChatOpen] = useState(false);
  const [isVoiceMembersOpen, setIsVoiceMembersOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isMusicDeckPlaying, setIsMusicDeckPlaying] = useState(false);
  const [isFloatingMusicEnabled, setIsFloatingMusicEnabled] = useState<boolean>(
    () => {
      if (typeof window === 'undefined') return true;
      try {
        return (
          window.localStorage.getItem('voskchat_floating_music_enabled_v1') !==
          '0'
        );
      } catch {
        return true;
      }
    }
  );
  const prevMusicPlayingRef = useRef(false);
  const prevMusicTrackIdRef = useRef<string | null>(null);
  const [selfListeningActivity, setSelfListeningActivity] =
    useState<LiveListeningActivity | null>(null);
  const [selfGameActivity, setSelfGameActivity] =
    useState<LiveGameActivity | null>(null);

  useEffect(() => {
    if (desktopMainWindowRevealed) return;
    const bridge = (
      window as unknown as {
        voskDesktop?: {
          isDesktop?: boolean;
          isSplashRevealed?: () => Promise<boolean>;
          onMainWindowRevealed?: (cb: () => void) => () => void;
        };
      }
    ).voskDesktop;
    if (!bridge?.isDesktop || typeof bridge.isSplashRevealed !== 'function') {
      setDesktopMainWindowRevealed(true);
      return;
    }

    let cancelled = false;
    const reveal = () => {
      if (!cancelled) setDesktopMainWindowRevealed(true);
    };

    void bridge
      .isSplashRevealed()
      .then((alreadyRevealed) => {
        if (alreadyRevealed) reveal();
      })
      .catch(() => {
        reveal();
      });

    const unsubscribe =
      typeof bridge.onMainWindowRevealed === 'function'
        ? bridge.onMainWindowRevealed(reveal)
        : undefined;

    const fallbackTimer = window.setTimeout(reveal, 14000);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      unsubscribe?.();
    };
  }, [desktopMainWindowRevealed]);

  useEffect(() => {
    const bridge = (
      window as unknown as {
        voskDesktop?: {
          getGameActivity?: () => Promise<LiveGameActivity | null>;
          onGameActivity?: (cb: (activity: LiveGameActivity | null) => void) => () => void;
        };
      }
    ).voskDesktop;
    if (!bridge) return;

    let cancelled = false;
    if (typeof bridge.getGameActivity === 'function') {
      void bridge
        .getGameActivity()
        .then((initial) => {
          if (!cancelled) {
            setSelfGameActivity(initial ?? null);
          }
        })
        .catch(() => undefined);
    }

    const unsubscribe =
      typeof bridge.onGameActivity === 'function'
        ? bridge.onGameActivity((activity) => {
            if (!cancelled) {
              setSelfGameActivity(activity ?? null);
            }
          })
        : undefined;

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const [notificationMutePrefs, setNotificationMutePrefs] = useState<{
    globalMutedForever: boolean;
    globalMutedUntilMs: number;
    mutedThreads: string[];
  }>(() => {
    try {
      const raw = window.localStorage.getItem('voskchat_notification_mute_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as {
          globalMutedForever?: boolean;
          globalMutedUntilMs?: number;
          mutedThreads?: string[];
        };
        return {
          globalMutedForever: Boolean(parsed?.globalMutedForever),
          globalMutedUntilMs: Number(parsed?.globalMutedUntilMs) || 0,
          mutedThreads: Array.isArray(parsed?.mutedThreads)
            ? parsed.mutedThreads.filter((x): x is string => typeof x === 'string')
            : [],
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { globalMutedForever: false, globalMutedUntilMs: 0, mutedThreads: [] };
  });

  const persistNotificationMutePrefs = useCallback(
    (
      updater: (prev: {
        globalMutedForever: boolean;
        globalMutedUntilMs: number;
        mutedThreads: string[];
      }) => {
        globalMutedForever: boolean;
        globalMutedUntilMs: number;
        mutedThreads: string[];
      }
    ) => {
      setNotificationMutePrefs((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(
            'voskchat_notification_mute_v1',
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const isNotificationsGloballySilenced =
    notificationMutePrefs.globalMutedForever ||
    notificationMutePrefs.globalMutedUntilMs > Date.now();

  const isThreadOrGlobalMuted = useCallback(
    (
      kind: 'dm' | 'channel' | 'game',
      authorUid: string,
      serverId?: string | null,
      channelId?: string | null
    ) => {
      if (
        notificationMutePrefs.globalMutedForever ||
        notificationMutePrefs.globalMutedUntilMs > Date.now()
      ) {
        return true;
      }
      if (kind === 'game') {
        return (
          notificationMutePrefs.mutedThreads.includes(`game:${authorUid}`) ||
          notificationMutePrefs.mutedThreads.includes(`dm:${authorUid}`)
        );
      }
      const key =
        kind === 'dm'
          ? `dm:${authorUid}`
          : serverId && channelId
            ? `ch:${serverId}:${channelId}`
            : '';
      return Boolean(key && notificationMutePrefs.mutedThreads.includes(key));
    },
    [notificationMutePrefs]
  );

  const applyNotificationMute = useCallback(
    (payload: {
      scope?: 'thread' | '1h' | 'forever';
      kind?: 'dm' | 'channel' | 'game';
      authorUid?: string;
      serverId?: string | null;
      channelId?: string | null;
    }) => {
      const scope = payload.scope ?? 'thread';
      if (scope === '1h') {
        persistNotificationMutePrefs((prev) => ({
          ...prev,
          globalMutedUntilMs: Date.now() + 60 * 60 * 1000,
        }));
      } else if (scope === 'forever') {
        persistNotificationMutePrefs((prev) => ({
          ...prev,
          globalMutedForever: true,
        }));
      } else {
        const key =
          payload.kind === 'game' && payload.authorUid
            ? `game:${payload.authorUid}`
            : payload.kind === 'dm' && payload.authorUid
              ? `dm:${payload.authorUid}`
              : payload.serverId && payload.channelId
                ? `ch:${payload.serverId}:${payload.channelId}`
                : '';
        if (key) {
          persistNotificationMutePrefs((prev) => ({
            ...prev,
            mutedThreads: prev.mutedThreads.includes(key)
              ? prev.mutedThreads
              : [...prev.mutedThreads, key],
          }));
        }
      }
    },
    [persistNotificationMutePrefs]
  );

  const notificationReplyHandlerRef = useRef<
    (payload: {
      kind?: 'dm' | 'channel';
      authorUid?: string;
      serverId?: string | null;
      channelId?: string | null;
      text?: string;
    }) => void
  >(() => undefined);

  useEffect(() => {
    const bridge = (
      window as unknown as {
        voskDesktop?: {
          onNotificationClick?: (
            cb: (payload: {
              kind?: 'dm' | 'channel' | 'game';
              authorUid?: string;
              serverId?: string | null;
              channelId?: string | null;
            }) => void
          ) => () => void;
          onNotificationReply?: (
            cb: (payload: {
              kind?: 'dm' | 'channel';
              authorUid?: string;
              serverId?: string | null;
              channelId?: string | null;
              text?: string;
            }) => void
          ) => () => void;
          onNotificationMute?: (
            cb: (payload: {
              scope?: 'thread' | '1h' | 'forever';
              kind?: 'dm' | 'channel' | 'game';
              authorUid?: string;
              serverId?: string | null;
              channelId?: string | null;
            }) => void
          ) => () => void;
        };
      }
    ).voskDesktop;
    if (!bridge) return;

    const unsubClick =
      typeof bridge.onNotificationClick === 'function'
        ? bridge.onNotificationClick((payload) => {
            if (!payload) return;
            if ((payload.kind === 'dm' || payload.kind === 'game') && payload.authorUid) {
              setNavMode('home');
              setDestination({ kind: 'dm', peerUid: payload.authorUid });
            } else if (payload.serverId && payload.channelId) {
              triggerServerSwitch(payload.serverId, payload.channelId);
            }
          })
        : undefined;

    const unsubReply =
      typeof bridge.onNotificationReply === 'function'
        ? bridge.onNotificationReply((payload) => {
            if (!payload) return;
            notificationReplyHandlerRef.current(payload);
          })
        : undefined;

    const unsubMute =
      typeof bridge.onNotificationMute === 'function'
        ? bridge.onNotificationMute((payload) => {
            if (!payload) return;
            applyNotificationMute(payload);
          })
        : undefined;

    return () => {
      unsubClick?.();
      unsubReply?.();
      unsubMute?.();
    };
  }, [applyNotificationMute]);

  const setFloatingMusicEnabled = useCallback((next: boolean) => {
    setIsFloatingMusicEnabled(next);
    try {
      window.localStorage.setItem(
        'voskchat_floating_music_enabled_v1',
        next ? '1' : '0'
      );
    } catch {
      // Ignore storage write errors
    }
  }, []);

  useEffect(() => {
    return musicDeckEngine.subscribe((snap) => {
      const nextTrackId = snap.currentTrack?.id ?? null;
      const resumedPlayback = !prevMusicPlayingRef.current && snap.isPlaying;
      const switchedTrack =
        nextTrackId !== null &&
        prevMusicTrackIdRef.current !== null &&
        nextTrackId !== prevMusicTrackIdRef.current;
      prevMusicPlayingRef.current = snap.isPlaying;
      prevMusicTrackIdRef.current = nextTrackId;

      if (resumedPlayback || switchedTrack) {
        setFloatingMusicEnabled(true);
      }

      setIsMusicDeckPlaying((prev) =>
        prev === snap.isPlaying ? prev : snap.isPlaying
      );
      if (!snap.isPlaying || !snap.currentTrack) {
        setSelfListeningActivity((prev) => (prev === null ? prev : null));
        return;
      }
      const track = snap.currentTrack;
      const now = Date.now();
      const rawArt = track.artworkUrl?.trim() || '';
      const safeArt = rawArt && !/^data:/i.test(rawArt) ? rawArt : undefined;
      const durationSec =
        snap.duration > 0 ? snap.duration : track.durationSec || 0;
      const positionSec = Math.max(0, snap.currentTime || 0);
      setSelfListeningActivity((prev) => {
        if (
          prev &&
          prev.trackId === track.id &&
          prev.isPlaying === snap.isPlaying &&
          Boolean(prev.isLive) === Boolean(track.isLive) &&
          Math.abs((prev.durationSec || 0) - durationSec) < 2
        ) {
          if (track.isLive) return prev;
          const expectedPos =
            (prev.positionSec || 0) + (now - prev.syncedAtMs) / 1000;
          // Only re-broadcast if user scrubbed/seeked by > 4 seconds
          if (Math.abs(positionSec - expectedPos) < 4) {
            return prev;
          }
        }
        return {
          trackId: track.id,
          title: track.title,
          artist: track.artist,
          artworkUrl: safeArt,
          isPlaying: true,
          isLive: Boolean(track.isLive),
          durationSec,
          positionSec,
          syncedAtMs: now,
        };
      });
    });
  }, []);

  // Modals & Popovers
  const [channelModalTarget, setChannelModalTarget] = useState<{
    kind: 'text' | 'voice' | 'choose';
    categoryId?: string;
  } | null>(null);
  const [isCreateServerOpen, setIsCreateServerOpen] = useState(false);
  const [isDownloadDesktopOpen, setIsDownloadDesktopOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isServerSettingsOpen, setIsServerSettingsOpen] = useState(false);
  const [serverSettingsInitialTab, setServerSettingsInitialTab] = useState<
    'overview' | 'channels'
  >('overview');
  const [editingChannelTarget, setEditingChannelTarget] = useState<{
    serverId: string;
    channelId: string;
    kind: 'text' | 'voice';
  } | null>(null);
  const [isScreenSharePickerModalOpen, setIsScreenSharePickerModalOpen] = useState(false);
  const [isDesktopScreenPickerOpen, setIsDesktopScreenPickerOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<
    'profile' | 'voice' | 'keybinds' | 'notifications' | 'privacy' | 'invoices'
  >('profile');
  const [chatSlowmodeNotice, setChatSlowmodeNotice] = useState<string | null>(null);
  const [isPttActive, setIsPttActive] = useState(false);
  const [inspectedMemberUid, setInspectedMemberUid] = useState<string | null>(
    null
  );
  const [inspectedMemberAnchor, setInspectedMemberAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const capturePointer = (e: PointerEvent) => {
      lastPointerPosRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerdown', capturePointer, true);
    return () => window.removeEventListener('pointerdown', capturePointer, true);
  }, []);
  const openMemberProfile = useCallback((uid: string) => {
    setInspectedMemberAnchor(lastPointerPosRef.current);
    setInspectedMemberUid(uid);
  }, []);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(
    getInitialPendingInvite
  );
  const [activeDmCall, setActiveDmCall] = useState<{
    callId: string;
    peerUid: string;
    video: boolean;
    muted: boolean;
    status: 'ringing' | 'connected';
    direction: 'outgoing' | 'incoming';
  } | null>(null);
  const [incomingDmCall, setIncomingDmCall] = useState<{
    callId: string;
    fromUid: string;
    fromName: string;
    fromUsername: string;
    fromAvatar: string;
    fromDecoration?: string | null;
    video: boolean;
    receivedAtMs: number;
  } | null>(null);
  const [dmCallStream, setDmCallStream] = useState<MediaStream | null>(null);
  const [dmRemoteVideoStream, setDmRemoteVideoStream] =
    useState<MediaStream | null>(null);

  const viewRef = useRef<AppView>(view);
  viewRef.current = view;
  const userProfileRef = useRef<UserProfile | null>(userProfile);
  userProfileRef.current = userProfile;
  const activeDmCallRef = useRef(activeDmCall);
  activeDmCallRef.current = activeDmCall;
  const incomingDmCallRef = useRef(incomingDmCall);
  incomingDmCallRef.current = incomingDmCall;
  const dmCallStreamRef = useRef<MediaStream | null>(dmCallStream);
  dmCallStreamRef.current = dmCallStream;
  const pendingLocalDmIdsRef = useRef<Set<string>>(new Set());
  const pendingLocalChannelMsgIdsRef = useRef<Set<string>>(new Set());
  const lastTrackedEffectKeyRef = useRef<string>('');
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);
  const voiceRtcRef = useRef<VoiceWebRtcManager | null>(null);
  const dmRtcRef = useRef<VoiceWebRtcManager | null>(null);
  const presenceRef = useRef<RealtimePresenceClient | null>(null);
  const pttReleaseTimerRef = useRef<number | null>(null);
  const isMutedOrDeafenedRef = useRef(false);
  const wasAutoMutedByChillingRef = useRef(false);
  const lastChannelMsgSentRef = useRef<Record<string, number>>({});
  const serverMutationEpochRef = useRef(0);
  const [mentionToast, setMentionToast] = useState<MentionToastItem | null>(null);
  const [incomingMessageToasts, setIncomingMessageToasts] = useState<
    IncomingMessageToastItem[]
  >([]);
  const toastExitTimersRef = useRef<Record<string, number>>({});

  const dismissIncomingMessageToast = useCallback((id: string) => {
    setIncomingMessageToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, exiting: true } : item))
    );
    if (toastExitTimersRef.current[id]) return;
    toastExitTimersRef.current[id] = window.setTimeout(() => {
      delete toastExitTimersRef.current[id];
      setIncomingMessageToasts((prev) => prev.filter((item) => item.id !== id));
    }, 250);
  }, []);

  const enqueueIncomingMessageToast = useCallback(
    (payload: Omit<IncomingMessageToastItem, 'exiting'>) => {
      setIncomingMessageToasts((prev) => {
        if (prev.some((item) => item.id === payload.id && !item.exiting)) {
          return prev;
        }
        const active = prev.filter((item) => item.id !== payload.id);
        const next = [...active, { ...payload, exiting: false }];
        if (next.length <= 5) return next;
        const overflow = next.length - 5;
        return next.slice(overflow);
      });
    },
    []
  );

  useEffect(
    () => () => {
      Object.values(toastExitTimersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      toastExitTimersRef.current = {};
    },
    []
  );
  const [appNoticeToast, setAppNoticeToast] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [voiceDisconnectToast, setVoiceDisconnectToast] = useState<{
    id: string;
    message: string;
    tone?: 'danger' | 'move';
  } | null>(null);
  const handleIncomingChatSignalRef = useRef<(signal: ChatRealtimeSignal) => void>(
    () => undefined
  );
  const knownStubIdsRef = useRef<Set<string>>(new Set());
  const knownDmIdsRef = useRef<Set<string>>(new Set());
  const prevRemoteGameMapRef = useRef<Map<string, string>>(new Map());
  const gameNotifInitializedRef = useRef(false);
  const gameNotifCooldownRef = useRef<Map<string, number>>(new Map());
  const initialGlobalSyncedRef = useRef(false);
  const activeMsgServerIdRef = useRef<string>(DEFAULT_COMMUNITY_SERVER.id);
  const refreshGlobalFnRef = useRef<((full?: boolean) => void) | null>(null);
  const refreshMessagesFnRef = useRef<((forceMeta?: boolean) => void) | null>(null);
  const refreshGiftsFnRef = useRef<(() => void) | null>(null);
  const forceServersRefreshRef = useRef<boolean>(false);
  const forceMembersRefreshRef = useRef<boolean>(false);
  const forceFriendsRefreshRef = useRef<boolean>(false);
  const checkedUnknownUidsRef = useRef<Map<string, number>>(new Map());
  const dbMemberChangeAtRef = useRef<Record<string, number>>({});
  const liveLeftAtRef = useRef<Record<string, number>>({});
  const prevLiveUidsRef = useRef<Set<string>>(new Set());
  const lastDbHeartbeatAtRef = useRef<number>(0);
  const lastDbHeartbeatSigRef = useRef<string>('');
  const lastWakeUpSyncAtRef = useRef<number>(0);
  const pushDbHeartbeatRef = useRef<(() => void) | null>(null);
  const tabInstanceIdRef = useRef<string>(
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  );
  const membersRef = useRef<MemberPresence[]>(members);
  membersRef.current = members;
  const dbSyncDebounceTimersRef = useRef<{
    global?: number;
    msgs?: number;
    gifts?: number;
  }>({});

  const [questState, setQuestState] = useState<UserQuestState>(() =>
    loadQuestState('local_preview')
  );
  const questStateRef = useRef<UserQuestState>(questState);
  questStateRef.current = questState;
  const [questHydratedUid, setQuestHydratedUid] = useState<string | null>(null);
  const lastRemoteQuestSnapshotRef = useRef<string>('');
  const lastSyncedPublicVoskPlusKeyRef = useRef<string>('');
  const [pendingGifts, setPendingGifts] = useState<UserVcoinGift[]>([]);
  const claimedGiftIdsRef = useRef<Set<string>>(new Set());
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const autoOpenedGiftBatchRef = useRef(false);
  const [dmGiftPeerUid, setDmGiftPeerUid] = useState<string | null>(null);
  const [summonedBotByVoiceKey, setSummonedBotByVoiceKey] = useState<
    Record<string, MusicChannelKind>
  >({});
  const [botDismissedAtByKey, setBotDismissedAtByKey] = useState<
    Record<string, number>
  >({});
  const [typingByKey, setTypingByKey] = useState<
    Record<
      string,
      Record<string, { uid: string; displayName: string; expiresAt: number }>
    >
  >({});
  const typingUidsMap = useMemo<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    const now = Date.now();
    for (const bucket of Object.values(typingByKey)) {
      for (const entry of Object.values(bucket)) {
        if (entry && entry.expiresAt > now && entry.uid) {
          out[entry.uid] = true;
        }
      }
    }
    return out;
  }, [typingByKey]);
  const [activeWorldServer, setActiveWorldServer] =
    useState<DiscordServer | null>(null);
  const [worldViewMode, setWorldViewMode] = useState<
    'embedded' | 'fullscreen' | 'pip'
  >('embedded');
  const worldOpenNavKeyRef = useRef<string | null>(null);
  const currentNavKey =
    destination.kind === 'dm'
      ? `${navMode}:dm:${destination.peerUid}`
      : destination.kind === 'text' || destination.kind === 'voice'
        ? `${navMode}:${destination.kind}:${destination.serverId}:${destination.channelId}`
        : `${navMode}:${destination.kind}`;

  useEffect(() => {
    if (!activeWorldServer) {
      worldOpenNavKeyRef.current = null;
      return;
    }
    if (
      (worldViewMode === 'embedded' || worldViewMode === 'fullscreen') &&
      worldOpenNavKeyRef.current !== null &&
      currentNavKey !== worldOpenNavKeyRef.current
    ) {
      setWorldViewMode('pip');
    }
  }, [activeWorldServer, worldViewMode, currentNavKey]);

  const handleOpenServerWorld = useCallback(
    (srv: DiscordServer) => {
      worldOpenNavKeyRef.current = currentNavKey;
      setActiveWorldServer((prev) => (prev?.id === srv.id ? prev : srv));
      setWorldViewMode('embedded');
      setIsMobileSidebarOpen(false);
    },
    [currentNavKey]
  );

  const handleWorldViewModeChange = useCallback(
    (nextMode: 'embedded' | 'fullscreen' | 'pip') => {
      if (nextMode === 'embedded' || nextMode === 'fullscreen') {
        worldOpenNavKeyRef.current = currentNavKey;
      }
      setWorldViewMode(nextMode);
    },
    [currentNavKey]
  );
  const lastTypingSentRef = useRef<
    Record<string, { typing: boolean; sentAt: number }>
  >({});
  const effectiveSummonedBotByVoiceKey = useMemo(() => {
    const merged: Record<string, MusicChannelKind> = {
      ...summonedBotByVoiceKey,
    };
    Object.values(livePresenceMap).forEach((live) => {
      const bot = live.summonedBot;
      if (
        bot &&
        live.activeVoiceServerId === bot.serverId &&
        live.activeVoiceChannelId === bot.channelId
      ) {
        const key = `${bot.serverId}::${bot.channelId}`;
        const dismissedAt = botDismissedAtByKey[key] ?? 0;
        const receivedAt = live.receivedAt ?? 0;
        if (dismissedAt > 0 && receivedAt <= dismissedAt + 5_000) {
          return;
        }
        merged[key] = bot.botKind;
      }
    });
    return merged;
  }, [summonedBotByVoiceKey, botDismissedAtByKey, livePresenceMap]);
  const [peerAudioPrefs, setPeerAudioPrefs] = useState<
    Record<string, { muted: boolean; volume: number }>
  >({});
  const [disabledStreamUids, setDisabledStreamUids] = useState<
    Record<string, boolean>
  >({});
  const [soundboardVolume, setSoundboardVolume] = useState<number>(80);
  const [soundboardMutedAll, setSoundboardMutedAll] = useState<boolean>(false);
  const [soundboardMutedUids, setSoundboardMutedUids] = useState<
    Record<string, boolean>
  >({});
  const [soundboardActiveByUid, setSoundboardActiveByUid] = useState<
    Record<string, { padName: string; padEmoji: string }>
  >({});
  const soundboardActiveTimersRef = useRef<Record<string, number>>({});
  const recentSoundboardKeysRef = useRef<Map<string, number>>(new Map());
  const handleRemoteSoundboardPlayRef = useRef<
    | ((payload: {
        serverId: string;
        channelId: string;
        fromUid: string;
        padId: string;
        padName: string;
        padEmoji: string;
        sentAtMs: number;
      }) => void)
    | null
  >(null);
  const [memberMenuState, setMemberMenuState] = useState<{
    member: MemberPresence;
    x: number;
    y: number;
  } | null>(null);
  const [serverMenuState, setServerMenuState] = useState<{
    server: DiscordServer;
    x: number;
    y: number;
  } | null>(null);
  const [serverPreferences, setServerPreferences] = useState<
    Record<string, ServerPreference>
  >(() => loadServerPreferences());

  const mutedServerIds = useMemo(() => {
    const map: Record<string, boolean> = {};
    const now = Date.now();
    for (const [id, pref] of Object.entries(serverPreferences)) {
      if (isServerMuted(pref, now)) map[id] = true;
    }
    return map;
  }, [serverPreferences]);

  const [lofiState, setLofiState] = useState<LofiPlayerState>(() =>
    lofiPlayer.getState()
  );

  useEffect(() => lofiPlayer.subscribe(setLofiState), []);

  const activeVoiceMusicKind = useMemo(() => {
    if (!activeVoice) return null;
    if (activeVoice.serverId !== DEFAULT_COMMUNITY_SERVER.id) return null;
    const srv = servers.find((s) => s.id === activeVoice.serverId);
    const vc = srv?.voiceChannels.find((v) => v.id === activeVoice.channelId);
    return getMusicChannelKind(vc ?? { id: activeVoice.channelId });
  }, [activeVoice, servers]);

  const activeVoiceSummonedBot = useMemo(() => {
    if (!activeVoice || activeVoiceMusicKind) return null;
    return (
      effectiveSummonedBotByVoiceKey[
        `${activeVoice.serverId}::${activeVoice.channelId}`
      ] ?? null
    );
  }, [activeVoice, activeVoiceMusicKind, effectiveSummonedBotByVoiceKey]);

  const effectiveVoiceBotKind = activeVoiceMusicKind ?? activeVoiceSummonedBot;
  const isActiveVoiceChilling = Boolean(activeVoiceMusicKind);

  useEffect(() => {
    if (!effectiveVoiceBotKind) {
      lofiPlayer.stop();
      return;
    }
    lofiPlayer.start(MUSIC_STATION_BY_KIND[effectiveVoiceBotKind].id);
  }, [effectiveVoiceBotKind]);

  useEffect(() => {
    lofiPlayer.setMuted(isDeafened);
    if (isDeafened) {
      soundboardEngine.stopAll();
    }
  }, [isDeafened]);

  useEffect(() => {
    soundboardEngine.setVolume(soundboardVolume);
  }, [soundboardVolume]);

  useEffect(() => {
    const communitySrv =
      servers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      adminServers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id);
    if (!communitySrv) return;
    if (
      Array.isArray(communitySrv.pulseVerifiedHandles) ||
      Array.isArray(communitySrv.pulseSuspendedHandles)
    ) {
      pulseStore.syncModerationState({
        verifiedHandles: communitySrv.pulseVerifiedHandles,
        suspendedHandles: communitySrv.pulseSuspendedHandles,
      });
    }
  }, [servers, adminServers]);

  useEffect(() => () => lofiPlayer.stop(), []);

  useEffect(() => {
    applyThemeMode(themeMode);
    setAudioThemeMode(themeMode);
  }, [themeMode]);

  useEffect(() => {
    if (!authReady || servers.length === 0) return;
    const serverIdSet = new Set(servers.map((s) => s.id));
    if (activeVoice && !serverIdSet.has(activeVoice.serverId)) {
      screenStream?.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      setIsSharingScreen(false);
      setActiveVoice(null);
      lofiPlayer.stop();
    }
    if (
      (destination.kind === 'text' || destination.kind === 'voice') &&
      !serverIdSet.has(destination.serverId)
    ) {
      setNavMode('home');
      setDestination({ kind: 'friends' });
    }
  }, [authReady, servers, activeVoice, destination, screenStream]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsRightPanelOpen(e.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const syncMemberPresence = async (
    uid: string,
    patch: Partial<MemberPresence>
  ) => {
    if (!userProfileRef.current?.onboardingCompleted) return;
    try {
      await supabaseDb.updateMemberPresence(uid, patch);
    } catch (error) {
      if (error instanceof MissingSchemaError) {
        setSchemaMissing(true);
        return;
      }
      if (!isTransientNetworkError(error)) {
        console.error('Failed to sync presence:', error);
      }
    }
  };

  // Auth Gate with Supabase
  useEffect(() => {
    let profileRetryTimer: number | null = null;
    const clearProfileRetry = () => {
      if (profileRetryTimer !== null) {
        window.clearTimeout(profileRetryTimer);
        profileRetryTimer = null;
      }
    };

    const handleSessionUser = async (
      sessionUser: {
        id: string;
        email: string;
        created_at?: string;
        user_metadata?: { full_name?: string };
      } | null,
      attempt = 0
    ) => {
      clearProfileRetry();
      setAuthReady(true);

      if (!sessionUser) {
        setAuthUser(null);
        setUserProfile(null);
        setIsCheckingProfile(false);
        setProfileLookupState('idle');
        setMembersDbSyncedUid(null);
        setInitialAppGatePassed(false);
        setSyncedServerIds([DEFAULT_COMMUNITY_SERVER.id]);
        setMembers([]);
        setChannelMessages([]);
        setChannelMessageStubs([]);
        setDmMessages([]);
        setFriendRelations([]);
        setAdminUsers([]);
        setDestination((prev) =>
          prev.kind === 'admin' ? { kind: 'friends' } : prev
        );
        if (
          (viewRef.current === 'app' || viewRef.current === 'onboarding') &&
          !new URLSearchParams(window.location.search).has('autostart')
        ) {
          setView('auth');
        }
        return;
      }

      const adapted = {
        uid: sessionUser.id,
        email: sessionUser.email ?? '',
        createdAt: sessionUser.created_at,
        displayName:
          sessionUser.user_metadata?.full_name ??
          sessionUser.email?.split('@')[0] ??
          'User',
      };
      const cachedProfile = loadCachedUserProfile(adapted.uid);
      const cachedWorkspace = loadCachedWorkspaceSnapshot(adapted.uid);
      const cachedDms = loadCachedDmMessages(adapted.uid);
      setAuthUser(adapted);
      if (adapted.createdAt) {
        setMemberJoinedAtMap((prev) =>
          prev[adapted.uid] === adapted.createdAt
            ? prev
            : { ...prev, [adapted.uid]: adapted.createdAt! }
        );
      }
      if (cachedProfile) {
        setUserProfile((prev) => (prev?.uid === adapted.uid ? prev : cachedProfile));
        setIsCheckingProfile(false);
        setProfileLookupState('onboarded');
        if (viewRef.current === 'auth' || viewRef.current === 'onboarding') {
          setShowAppSplash(true);
        }
      } else if (attempt === 0) {
        setIsCheckingProfile(true);
        setProfileLookupState('checking');
      }
      if (cachedDms.length > 0) {
        setDmMessages((prev) => (prev.length === 0 ? cachedDms : prev));
      }
      if (cachedWorkspace) {
        if (cachedWorkspace.servers?.length) {
          setServers((prev) =>
            prev.length <= 1 ? cachedWorkspace.servers! : prev
          );
          setSyncedServerIds((prev) =>
            prev.length <= 1 ? cachedWorkspace.servers!.map((s) => s.id) : prev
          );
        }
        if (cachedWorkspace.members?.length) {
          setMembers((prev) => (prev.length === 0 ? cachedWorkspace.members! : prev));
        }
        if (cachedWorkspace.friendRelations?.length) {
          setFriendRelations((prev) =>
            prev.length === 0 ? cachedWorkspace.friendRelations! : prev
          );
        }
        if (cachedWorkspace.memberDecorationsMap) {
          setMemberDecorationsMap((prev) =>
            Object.keys(prev).length === 0
              ? cachedWorkspace.memberDecorationsMap!
              : prev
          );
        }
        if (cachedWorkspace.memberVoskPlusMap) {
          setMemberVoskPlusMap((prev) =>
            Object.keys(prev).length === 0
              ? cachedWorkspace.memberVoskPlusMap!
              : prev
          );
        }
        if (cachedWorkspace.memberProfileThemeMap) {
          setMemberProfileThemeMap((prev) =>
            Object.keys(prev).length === 0
              ? cachedWorkspace.memberProfileThemeMap!
              : prev
          );
        }
        if (cachedWorkspace.memberAboutMeMap) {
          setMemberAboutMeMap((prev) =>
            Object.keys(prev).length === 0
              ? cachedWorkspace.memberAboutMeMap!
              : prev
          );
        }
        if (cachedWorkspace.memberJoinedAtMap) {
          setMemberJoinedAtMap((prev) =>
            Object.keys(prev).length === 0
              ? cachedWorkspace.memberJoinedAtMap!
              : { ...cachedWorkspace.memberJoinedAtMap!, ...prev }
          );
        }
      }

      try {
        const profile = await supabaseDb.getUserProfile(
          adapted.uid,
          adapted.email || 'member@cadence.chat'
        );
        setSchemaMissing(false);
        setIsCheckingProfile(false);
        if (profile) {
          const joinedAt =
            profile.createdAt ||
            sessionUser.created_at ||
            cachedProfile?.createdAt;
          const mergedProfile: UserProfile = {
            ...profile,
            createdAt: joinedAt,
            banner:
              profile.banner ||
              (userProfileRef.current?.uid === adapted.uid
                ? userProfileRef.current.banner ?? ''
                : cachedProfile?.banner ?? ''),
          };
          setUserProfile(mergedProfile);
          setProfileLookupState('onboarded');
          saveCachedUserProfile(adapted.uid, mergedProfile);
          if (joinedAt) {
            setMemberJoinedAtMap((prev) =>
              prev[adapted.uid] === joinedAt
                ? prev
                : { ...prev, [adapted.uid]: joinedAt }
            );
            void supabaseDb
              .saveUserJoinedAt(adapted.uid, joinedAt)
              .catch(() => undefined);
          }
          if (mergedProfile.aboutMe?.trim()) {
            const cleanBio = mergedProfile.aboutMe.trim().slice(0, 220);
            setMemberAboutMeMap((prev) =>
              prev[adapted.uid] === cleanBio
                ? prev
                : { ...prev, [adapted.uid]: cleanBio }
            );
            void supabaseDb
              .saveUserAboutMe(adapted.uid, cleanBio)
              .catch(() => undefined);
          }
          if (mergedProfile.theme) {
            setThemeMode(profileThemeToMode(mergedProfile.theme));
          }
          if (viewRef.current === 'auth' || viewRef.current === 'onboarding') {
            setShowAppSplash(true);
          }
          // Load banner in background without rewriting it back into server_messages on every boot
          void supabaseDb.getUserBanner(adapted.uid).then((bannerUrl) => {
            if (!bannerUrl || bannerUrl.startsWith('data:')) return;
            setUserProfile((prev) => {
              if (!prev || prev.uid !== adapted.uid) return prev;
              const next = { ...prev, banner: bannerUrl };
              saveCachedUserProfile(adapted.uid, next);
              return next;
            });
          });
          let otherTabHoldsVoice = false;
          try {
            const rawLock = window.localStorage.getItem(
              `voskchat_active_voice_tab_${adapted.uid}`
            );
            if (rawLock) {
              const parsed = JSON.parse(rawLock) as { tabId?: string; at?: number };
              otherTabHoldsVoice =
                typeof parsed.tabId === 'string' &&
                parsed.tabId !== tabInstanceIdRef.current &&
                typeof parsed.at === 'number' &&
                Date.now() - parsed.at < 90_000;
            }
          } catch {
            // Ignore storage access errors
          }

          if (otherTabHoldsVoice && !activeVoice?.serverId) {
            void supabaseDb
              .updateMemberPresence(adapted.uid, {
                displayName: mergedProfile.displayName,
                username: mergedProfile.username,
                avatar: mergedProfile.avatar,
                banner: mergedProfile.banner ?? '',
                status: mergedProfile.status,
                customStatus: mergedProfile.customStatus,
              })
              .catch(() => undefined);
          } else {
            void supabaseDb
              .upsertMember({
                uid: adapted.uid,
                displayName: mergedProfile.displayName,
                username: mergedProfile.username,
                avatar: mergedProfile.avatar,
                banner: mergedProfile.banner ?? '',
                status: mergedProfile.status,
                customStatus: mergedProfile.customStatus,
                isDirectoryListed: true,
                activeVoiceServerId: activeVoice?.serverId ?? '',
                activeVoiceChannelId: activeVoice?.channelId ?? '',
                isMuted,
                isDeafened,
                isSharingScreen,
              })
              .catch(() => undefined);
          }
        } else {
          saveCachedUserProfile(adapted.uid, null);
          setUserProfile(null);
          setProfileLookupState('needs_onboarding');
          if (
            viewRef.current !== 'landing' &&
            !new URLSearchParams(window.location.search).has('autostart')
          ) {
            setView('onboarding');
          }
        }
      } catch (error) {
        setIsCheckingProfile(false);
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          setUserProfile(null);
          setProfileLookupState('needs_onboarding');
          if (
            viewRef.current !== 'landing' &&
            !new URLSearchParams(window.location.search).has('autostart')
          ) {
            setView('onboarding');
          }
          return;
        }
        if (isTransientNetworkError(error)) {
          const hasLocal = Boolean(cachedProfile || userProfileRef.current?.uid === adapted.uid);
          setProfileLookupState(hasLocal ? 'onboarded' : 'network_error');
          const delayMs = Math.min(25_000, 4_000 * 2 ** Math.min(3, attempt));
          profileRetryTimer = window.setTimeout(() => {
            void handleSessionUser(sessionUser, attempt + 1);
          }, delayMs);
          return;
        }
        console.error('Failed to load Supabase user profile:', error);
      }
    };

    void supabase.auth.getSession().then(({ data: { session } }) => {
      void handleSessionUser(session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      void handleSessionUser(session?.user ?? null);
    });

    return () => {
      clearProfileRetry();
      subscription.unsubscribe();
    };
  }, []);

  // Upgrade server channel deep links to voice destination when channelId is a voice channel
  useEffect(() => {
    if (destination.kind !== 'text') return;
    const srv = servers.find((s) => s.id === destination.serverId);
    if (!srv) return;
    const isTextChannel = srv.textChannels.some(
      (c) => c.id === destination.channelId
    );
    if (isTextChannel) return;
    const isVoiceChannel = srv.voiceChannels.some(
      (c) => c.id === destination.channelId
    );
    if (isVoiceChannel) {
      setDestination({
        kind: 'voice',
        serverId: destination.serverId,
        channelId: destination.channelId,
      });
    }
  }, [destination, servers]);

  // Sync Discord-style URL path and document title with current view/destination
  useEffect(() => {
    if (typeof window === 'undefined') return;
    document.title = buildAppPageTitle(view, destination, servers, members);

    // Avoid overwriting URL before initial OAuth hash tokens are hydrated
    if (
      window.location.hash &&
      window.location.hash.includes('access_token=')
    ) {
      return;
    }

    const nextPath = buildAppPath(view, destination);
    if (isApplyingPopstateRef.current) {
      isApplyingPopstateRef.current = false;
      didSyncInitialUrlRef.current = true;
      return;
    }

    if (window.location.pathname !== nextPath) {
      const nextUrl = `${nextPath}${window.location.search}${window.location.hash}`;
      if (!didSyncInitialUrlRef.current) {
        window.history.replaceState({ voskRoute: true }, '', nextUrl);
      } else {
        window.history.pushState({ voskRoute: true }, '', nextUrl);
      }
    }
    didSyncInitialUrlRef.current = true;
  }, [view, destination, servers, members]);

  // Support browser Back / Forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const parsed = parseAppRoute(
        window.location.pathname,
        window.location.search
      );
      isApplyingPopstateRef.current = true;
      setView(parsed.view);
      setNavMode(parsed.navMode);
      if (parsed.serverId) {
        setActiveServerId(parsed.serverId);
      }
      setDestination(parsed.destination);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Ensure default shared community server exists once authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    void supabaseDb
      .ensureDefaultCommunityServer(authUser.uid)
      .then(() => {
        setSyncedServerIds((prev) =>
          prev.includes(DEFAULT_COMMUNITY_SERVER.id)
            ? prev
            : [...prev, DEFAULT_COMMUNITY_SERVER.id]
        );
      })
      .catch((error) => {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          return;
        }
        if (!isTransientNetworkError(error)) {
          console.error('Failed to ensure community server:', error);
        }
      });
  }, [authReady, authUser]);

  // Progressive, non-blocking sync for servers, members, friend relations, and DMs
  const dmMessagesRef = useRef<DirectMessage[]>([]);
  dmMessagesRef.current = dmMessages;
  const dmHydratedUidRef = useRef<string | null>(null);
  const dmServerMaxMsRef = useRef<number>(0);
  const forceMetaRefreshRef = useRef<boolean>(false);

  useEffect(() => {
    if (!authReady || !authUser) {
      dmHydratedUidRef.current = null;
      dmServerMaxMsRef.current = 0;
      setGlobalSyncUid(null);
      setMembersDbSyncedUid(null);
      setMemberDecorationsMap({});
      return;
    }
    const uid = authUser.uid;
    let cancelled = false;
    let inFlight = false;
    let queued = false;
    let initialStubsDone = false;
    let stubMaxMs = 0;
    let lastHeavyMetaAt = 0;
    let lastDmRxAt = 0;
    let lastDmIdsAt = 0;
    let lastServersSyncAt = 0;
    let lastMembersSyncAt = 0;
    let lastLightPresenceSyncAt = 0;
    let lastFriendsSyncAt = 0;
    let transientFailureStreak = 0;
    let pollTimer: number | null = null;
    let cachedDmRxMap: Record<string, MessageReaction[]> = {};
    let latestServersSnapshot: DiscordServer[] = [];
    let latestMembersSnapshot: MemberPresence[] = [];
    let latestFriendsSnapshot: FriendRelation[] = [];
    let latestDecosSnapshot: Record<string, string> = {};
    let latestVoskPlusSnapshot: Record<
      string,
      { tier: VoskPlusTier; expiresAtMs: number }
    > = {};
    let latestProfileThemesSnapshot: Record<string, string> = {};
    let latestAboutMeSnapshot: Record<string, string> = {};
    let latestJoinedAtSnapshot: Record<string, string> = {};

    const persistSnapshot = () => {
      if (!latestServersSnapshot.length && !latestMembersSnapshot.length) return;
      saveCachedWorkspaceSnapshot(uid, {
        servers: latestServersSnapshot,
        members: latestMembersSnapshot,
        friendRelations: latestFriendsSnapshot,
        memberDecorationsMap: latestDecosSnapshot,
        memberVoskPlusMap: latestVoskPlusSnapshot,
        memberProfileThemeMap: latestProfileThemesSnapshot,
        memberAboutMeMap: latestAboutMeSnapshot,
        memberJoinedAtMap: latestJoinedAtSnapshot,
      });
    };

    const scheduleNext = () => {
      if (cancelled) return;
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
        pollTimer = null;
      }
      const wsConnected = Boolean(presenceRef.current?.isConnected());
      const delayMs =
        transientFailureStreak > 0
          ? Math.min(60_000, 5_000 * 2 ** Math.min(3, transientFailureStreak - 1))
          : wsConnected
          ? 180_000
          : 60_000;
      pollTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (document.visibilityState === 'visible') {
          void refreshGlobal();
        } else {
          scheduleNext();
        }
      }, delayMs);
    };

    const refreshGlobal = async (full = false) => {
      if (cancelled) return;
      if (inFlight) {
        queued = true;
        return;
      }
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
        pollTimer = null;
      }
      inFlight = true;
      const startEpoch = serverMutationEpochRef.current;
      const nowMs = Date.now();
      const wsConnected = Boolean(presenceRef.current?.isConnected());
      const shouldFetchServers =
        full ||
        lastServersSyncAt === 0 ||
        forceServersRefreshRef.current ||
        nowMs - lastServersSyncAt > 300_000;
      if (shouldFetchServers) {
        forceServersRefreshRef.current = false;
      }
      const shouldFetchMembersFull =
        full ||
        lastMembersSyncAt === 0 ||
        forceMembersRefreshRef.current ||
        nowMs - lastMembersSyncAt > 900_000;
      if (shouldFetchMembersFull) {
        forceMembersRefreshRef.current = false;
      }
      const shouldFetchLightPresence =
        !shouldFetchMembersFull &&
        !wsConnected &&
        (lastLightPresenceSyncAt === 0 ||
          nowMs - lastLightPresenceSyncAt > 50_000);
      const shouldFetchFriends =
        full ||
        lastFriendsSyncAt === 0 ||
        forceFriendsRefreshRef.current ||
        nowMs - lastFriendsSyncAt > 300_000;
      if (shouldFetchFriends) {
        forceFriendsRefreshRef.current = false;
      }
      const shouldFetchHeavyMeta =
        lastHeavyMetaAt === 0 ||
        forceMetaRefreshRef.current ||
        nowMs - lastHeavyMetaAt > 1_800_000;
      if (shouldFetchHeavyMeta) {
        forceMetaRefreshRef.current = false;
      }
      const shouldFetchDmRx =
        lastDmRxAt === 0 || nowMs - lastDmRxAt > 300_000;
      const shouldFetchDmIds =
        lastDmIdsAt === 0 || full || nowMs - lastDmIdsAt > 300_000;
      const needsInitialDms =
        dmHydratedUidRef.current !== uid || dmServerMaxMsRef.current === 0;

      let hadTransientError = false;
      let hadSuccess = false;
      const handleSyncError = (label: string, error: unknown) => {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          return;
        }
        if (isTransientNetworkError(error)) {
          hadTransientError = true;
          return;
        }
        console.error(label, error);
      };

      // Phase A: Core workspace data (scoped so Realtime updates don't re-download everything)
      const coreTasks: Array<Promise<unknown>> = [];

      if (shouldFetchServers) {
        coreTasks.push(
          supabaseDb
            .listVisibleServers()
            .then((srvList) => {
              if (cancelled) return;
              lastServersSyncAt = Date.now();
              hadSuccess = true;
              setSchemaMissing(false);
              const railFlag = isHubPrivilegedRole(
                resolveHubRole({
                  email: authUser.email,
                  explicitRole: srvList.find(
                    (s) => s.id === DEFAULT_COMMUNITY_SERVER.id
                  )?.hubRoles?.[uid],
                })
              );
              const leftIds = new Set(loadLeftServerIds(uid));
              const mergedServers = filterServersForUser(
                srvList,
                uid,
                railFlag,
                leftIds
              );
              latestServersSnapshot = mergedServers;
              if (serverMutationEpochRef.current === startEpoch) {
                setServers(mergedServers);
                setSyncedServerIds(mergedServers.map((s) => s.id));
              }
            })
            .catch((error) => handleSyncError('Servers sync error:', error))
        );
      }

      if (shouldFetchMembersFull) {
        coreTasks.push(
          supabaseDb
            .listMembers()
            .then((memberList) => {
              if (cancelled) return;
              lastMembersSyncAt = Date.now();
              lastLightPresenceSyncAt = lastMembersSyncAt;
              hadSuccess = true;
              latestMembersSnapshot = memberList;
              setMembers(memberList);
              setMembersDbSyncedUid(uid);
            })
            .catch((error) => handleSyncError('Members sync error:', error))
        );
      } else if (shouldFetchLightPresence) {
        coreTasks.push(
          supabaseDb
            .listMemberPresenceStates()
            .then(async (states) => {
              if (cancelled) return;
              lastLightPresenceSyncAt = Date.now();
              hadSuccess = true;
              const existingUids = new Set(membersRef.current.map((m) => m.uid));
              const hasNewMember = states.some(
                (s) => s.uid && !existingUids.has(s.uid)
              );
              if (hasNewMember) {
                const fullList = await supabaseDb.listMembers();
                if (cancelled) return;
                lastMembersSyncAt = Date.now();
                latestMembersSnapshot = fullList;
                setMembers(fullList);
                setMembersDbSyncedUid(uid);
                return;
              }
              const byUid = new Map(states.map((s) => [s.uid, s]));
              setMembers((prev) =>
                prev.map((m) => {
                  const st = byUid.get(m.uid);
                  if (!st) return m;
                  return {
                    ...m,
                    status: st.status,
                    activeVoiceServerId: st.activeVoiceServerId,
                    activeVoiceChannelId: st.activeVoiceChannelId,
                    isMuted: st.isMuted,
                    isDeafened: st.isDeafened,
                    isSharingScreen: st.isSharingScreen,
                    updatedAt: st.updatedAt ?? m.updatedAt,
                  };
                })
              );
              setMembersDbSyncedUid(uid);
            })
            .catch((error) =>
              handleSyncError('Member presence sync error:', error)
            )
        );
      }

      if (shouldFetchFriends) {
        coreTasks.push(
          supabaseDb
            .listFriendRelations(uid)
            .then((relList) => {
              if (cancelled) return;
              lastFriendsSyncAt = Date.now();
              hadSuccess = true;
              latestFriendsSnapshot = relList;
              setFriendRelations(relList);
            })
            .catch((error) =>
              handleSyncError('Friend relations sync error:', error)
            )
        );
      }

      coreTasks.push(
        (async () => {
          try {
            let dmRxLoaded = false;
            let dmRxMap = cachedDmRxMap;
            if (shouldFetchDmRx) {
              const fetchedRx = await supabaseDb
                .listDmReactions(uid)
                .catch(() => null);
              if (fetchedRx) {
                dmRxMap = fetchedRx;
                cachedDmRxMap = fetchedRx;
                lastDmRxAt = Date.now();
                dmRxLoaded = true;
              }
            }

            if (needsInitialDms) {
              const fullDms = await supabaseDb.listDmMessages(uid);
              if (cancelled) return;
              lastDmIdsAt = Date.now();
              hadSuccess = true;
              const byId = new Map<string, DirectMessage>();
              // Keep any in-flight optimistic DMs or recently arrived local/WS DMs
              dmMessagesRef.current.forEach((m) => {
                if (
                  pendingLocalDmIdsRef.current.has(m.id) ||
                  getServerNowMs() - m.createdAtMs < 15_000
                ) {
                  byId.set(m.id, m);
                }
              });
              fullDms.forEach((m) => {
                byId.set(m.id, {
                  ...m,
                  reactions: dmRxMap[m.id] ?? [],
                });
              });
              const nextDms = sortDmsChronologically(Array.from(byId.values()));
              dmServerMaxMsRef.current = nextDms.reduce(
                (max, m) => (m.createdAtMs > max ? m.createdAtMs : max),
                0
              );
              dmHydratedUidRef.current = uid;
              saveCachedDmMessages(uid, nextDms);
              setDmMessages(nextDms);
            } else {
              const [addedDms, liveIds] = await Promise.all([
                supabaseDb.listDmMessagesSince(
                  uid,
                  Math.max(0, dmServerMaxMsRef.current)
                ),
                shouldFetchDmIds
                  ? supabaseDb.listDmMessageIds(uid)
                  : Promise.resolve<string[] | null>(null),
              ]);
              if (cancelled) return;
              if (liveIds !== null) {
                lastDmIdsAt = Date.now();
              }
              hadSuccess = true;
              const liveSet = liveIds !== null ? new Set(liveIds) : null;
              const curMs = getServerNowMs();
              const byId = new Map<string, DirectMessage>();
              const currentList = dmMessagesRef.current;
              const newestWindowStart = Math.max(0, currentList.length - 100);
              currentList.forEach((m, idx) => {
                const isOutsideTop250Window =
                  liveIds !== null && liveIds.length >= 120 && idx < newestWindowStart;
                if (
                  liveSet === null ||
                  liveSet.has(m.id) ||
                  pendingLocalDmIdsRef.current.has(m.id) ||
                  isOutsideTop250Window ||
                  curMs - m.createdAtMs < 45_000
                ) {
                  byId.set(m.id, {
                    ...m,
                    reactions: dmRxLoaded
                      ? (dmRxMap[m.id] ?? [])
                      : (m.reactions ?? []),
                  });
                }
              });
              addedDms.forEach((m) => {
                const existing = byId.get(m.id);
                byId.set(m.id, {
                  ...m,
                  reactions: dmRxLoaded
                    ? (dmRxMap[m.id] ?? [])
                    : (existing?.reactions ?? []),
                });
                if (m.createdAtMs > dmServerMaxMsRef.current) {
                  dmServerMaxMsRef.current = m.createdAtMs;
                }
              });
              const nextDms = sortDmsChronologically(Array.from(byId.values()));
              saveCachedDmMessages(uid, nextDms);
              setDmMessages(nextDms);
            }
          } catch (error) {
            handleSyncError('DM sync error:', error);
          }
        })()
      );

      try {
        await Promise.allSettled(coreTasks);

        // Phase B: Non-blocking stubs & heavy cosmetic metadata (skip when DB is experiencing transient errors)
        if (!cancelled && !hadTransientError) {
          const secondaryTasks: Array<Promise<unknown>> = [
            supabaseDb
              .getReadCursors(uid)
              .then((remote) => {
                if (cancelled) return;
                lastRemoteCursorSnapshotRef.current = JSON.stringify(remote);
                setReadCursors((prev) => {
                  if (prev.uid !== uid) return prev;
                  const mergedChannels = mergeCursorMaps(
                    prev.channels,
                    remote.channels
                  );
                  const mergedDms = mergeCursorMaps(prev.dms, remote.dms);
                  if (
                    JSON.stringify(mergedChannels) ===
                      JSON.stringify(prev.channels) &&
                    JSON.stringify(mergedDms) === JSON.stringify(prev.dms)
                  ) {
                    return prev;
                  }
                  const nextState = {
                    uid,
                    channels: mergedChannels,
                    dms: mergedDms,
                  };
                  lastBroadcastCursorSnapshotRef.current = JSON.stringify({
                    channels: mergedChannels,
                    dms: mergedDms,
                  });
                  return nextState;
                });
              })
              .catch(() => undefined),
            (async () => {
              try {
                if (!initialStubsDone || stubMaxMs === 0) {
                  const stubs = await supabaseDb.listVisibleChannelMessageStubs();
                  if (cancelled) return;
                  initialStubsDone = true;
                  stubMaxMs = stubs.reduce(
                    (max, s) => (s.createdAtMs > max ? s.createdAtMs : max),
                    0
                  );
                  setChannelMessageStubs(stubs);
                } else {
                  const addedStubs =
                    await supabaseDb.listVisibleChannelMessageStubsSince(
                      Math.max(0, stubMaxMs)
                    );
                  if (cancelled || addedStubs.length === 0) return;
                  setChannelMessageStubs((prev) => {
                    const byId = new Map(prev.map((s) => [s.id, s]));
                    addedStubs.forEach((s) => {
                      byId.set(s.id, s);
                      if (s.createdAtMs > stubMaxMs) {
                        stubMaxMs = s.createdAtMs;
                      }
                    });
                    return Array.from(byId.values())
                      .sort((a, b) => b.createdAtMs - a.createdAtMs)
                      .slice(0, 150);
                  });
                }
              } catch (error) {
                if (error instanceof MissingSchemaError) setSchemaMissing(true);
              }
            })(),
          ];

          if (shouldFetchHeavyMeta) {
            lastHeavyMetaAt = nowMs;
            secondaryTasks.push(
              supabaseDb
                .listUserAvatarDecorations()
                .then((decoMap) => {
                  if (cancelled) return;
                  latestDecosSnapshot = decoMap;
                  setMemberDecorationsMap(decoMap);
                })
                .catch(() => undefined),
              supabaseDb
                .listUserVoskPlusBadges()
                .then((voskMap) => {
                  if (cancelled) return;
                  latestVoskPlusSnapshot = voskMap;
                  setMemberVoskPlusMap(voskMap);
                })
                .catch(() => undefined),
              supabaseDb
                .listUserProfileThemes()
                .then((themeMap) => {
                  if (cancelled) return;
                  latestProfileThemesSnapshot = themeMap;
                  setMemberProfileThemeMap(themeMap);
                })
                .catch(() => undefined),
              supabaseDb
                .listUserAboutMe()
                .then((aboutMap) => {
                  if (cancelled) return;
                  latestAboutMeSnapshot = aboutMap;
                  setMemberAboutMeMap(aboutMap);
                })
                .catch(() => undefined),
              supabaseDb
                .listUserBanners()
                .then((bannerMap) => {
                  if (cancelled) return;
                  setMemberBannersMap(bannerMap);
                })
                .catch(() => undefined),
              supabaseDb
                .listUserJoinedAt()
                .then((joinedMap) => {
                  if (cancelled) return;
                  latestJoinedAtSnapshot = joinedMap;
                  setMemberJoinedAtMap((prev) => ({ ...prev, ...joinedMap }));
                })
                .catch(() => undefined),
              supabaseDb
                .listPulseDrops()
                .then((drops) => {
                  if (cancelled) return;
                  pulseStore.setRemoteUserDrops(drops);
                })
                .catch(() => undefined)
            );
          }

          await Promise.allSettled(secondaryTasks);
        }

        if (!cancelled) {
          if (hadSuccess) {
            transientFailureStreak = 0;
            setGlobalSyncUid(uid);
            persistSnapshot();
          } else if (hadTransientError) {
            transientFailureStreak += 1;
          }
        }
      } finally {
        inFlight = false;
        if (queued && !cancelled) {
          queued = false;
          void refreshGlobal();
        } else {
          scheduleNext();
        }
      }
    };

    refreshGlobalFnRef.current = (full = false) => {
      transientFailureStreak = 0;
      if (full) {
        forceServersRefreshRef.current = true;
        forceMembersRefreshRef.current = true;
        forceFriendsRefreshRef.current = true;
      }
      void refreshGlobal(full);
    };
    void refreshGlobal(true);

    return () => {
      cancelled = true;
      refreshGlobalFnRef.current = null;
      if (pollTimer !== null) {
        window.clearTimeout(pollTimer);
      }
    };
  }, [authReady, authUser]);

  // Dedicated fast sync for whichever 1-on-1 DM conversation is currently open
  useEffect(() => {
    if (!authReady || !authUser || destination.kind !== 'dm' || !destination.peerUid) {
      return;
    }
    const uid = authUser.uid;
    const dmKey = makeDmKey(uid, destination.peerUid);
    let cancelled = false;
    let inFlight = false;
    let hydratedKey = false;
    let keyMaxCreatedAtMs = 0;
    let dmTimer: number | null = null;

    const scheduleNextDmSync = () => {
      if (cancelled) return;
      if (dmTimer !== null) {
        window.clearTimeout(dmTimer);
      }
      const delayMs = presenceRef.current?.isConnected() ? 60_000 : 25_000;
      dmTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (document.visibilityState === 'visible') {
          void syncActiveDm();
        } else {
          scheduleNextDmSync();
        }
      }, delayMs);
    };

    const syncActiveDm = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const useIncremental = hydratedKey && keyMaxCreatedAtMs > 0;
        const fetched = useIncremental
          ? await supabaseDb.listDmMessagesForKeySince(dmKey, keyMaxCreatedAtMs, 40)
          : await supabaseDb.listDmMessagesForKey(dmKey, 50);
        if (cancelled) return;
        const curMs = getServerNowMs();
        const prevReactions = new Map<string, MessageReaction[]>();
        const existingForKey: DirectMessage[] = [];
        dmMessagesRef.current.forEach((m) => {
          if (m.dmKey !== dmKey) return;
          if (m.reactions?.length) {
            prevReactions.set(m.id, m.reactions);
          }
          if (m.createdAtMs > keyMaxCreatedAtMs) {
            keyMaxCreatedAtMs = m.createdAtMs;
          }
          if (
            useIncremental ||
            pendingLocalDmIdsRef.current.has(m.id) ||
            curMs - m.createdAtMs < 20_000
          ) {
            existingForKey.push(m);
          }
        });

        const byIdForKey = new Map<string, DirectMessage>();
        existingForKey.forEach((m) => byIdForKey.set(m.id, m));
        let changed = !useIncremental || fetched.length > 0;
        fetched.forEach((m) => {
          const prevMsg = byIdForKey.get(m.id);
          const mergedMsg: DirectMessage = {
            ...m,
            reactions: m.reactions?.length
              ? m.reactions
              : prevReactions.get(m.id) ?? [],
          };
          if (
            !prevMsg ||
            prevMsg.content !== mergedMsg.content ||
            prevMsg.createdAtMs !== mergedMsg.createdAtMs
          ) {
            changed = true;
          }
          byIdForKey.set(m.id, mergedMsg);
          if (m.createdAtMs > keyMaxCreatedAtMs) {
            keyMaxCreatedAtMs = m.createdAtMs;
          }
          if (m.createdAtMs > dmServerMaxMsRef.current) {
            dmServerMaxMsRef.current = m.createdAtMs;
          }
        });
        hydratedKey = true;

        if (changed) {
          setDmMessages((prev) => {
            const others = prev.filter((m) => m.dmKey !== dmKey);
            const merged = sortDmsChronologically([
              ...others,
              ...Array.from(byIdForKey.values()),
            ]);
            saveCachedDmMessages(uid, merged);
            return merged;
          });
        }
      } catch {
        // Handled by global refresh backoff
      } finally {
        inFlight = false;
        scheduleNextDmSync();
      }
    };

    void syncActiveDm();

    return () => {
      cancelled = true;
      if (dmTimer !== null) {
        window.clearTimeout(dmTimer);
      }
    };
  }, [authReady, authUser?.uid, destination.kind, destination.kind === 'dm' ? destination.peerUid : '']);

  // Real-time Global Voice & Online Presence (instant join, disconnect, and tab-close cleanup)
  useEffect(() => {
    if (!authReady || !authUser) {
      presenceRef.current?.destroy();
      presenceRef.current = null;
      setLivePresenceMap({});
      setPresenceSynced(false);
      return;
    }

    const uid = authUser.uid;
    const communitySrv =
      servers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      adminServers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id);
    const initialRole = resolveHubRole({
      email: authUser.email,
      explicitRole: communitySrv?.hubRoles?.[uid] ?? userProfile?.hubRole,
    });
    const client = new RealtimePresenceClient({
      selfUid: uid,
      initialState: {
        uid,
        activeVoiceServerId: activeVoice?.serverId ?? '',
        activeVoiceChannelId: activeVoice?.channelId ?? '',
        isMuted,
        isDeafened,
        isSharingScreen,
        status: userProfile?.status ?? 'online',
        isOwner: initialRole === 'owner',
        hubRole: initialRole,
        voskPlusTier: getActiveVoskPlusTier(questStateRef.current.voskPlus),
        avatarDecoration: normalizeDecorationId(
          questStateRef.current.equippedDecorationId ??
            userProfile?.avatarDecoration
        ),
        summonedBot:
          activeVoice && activeVoiceSummonedBot
            ? {
                serverId: activeVoice.serverId,
                channelId: activeVoice.channelId,
                botKind: activeVoiceSummonedBot,
              }
            : null,
      },
      onSnapshot: (snapshot, synced) => {
        const nextUids = new Set(Object.keys(snapshot));
        const now = Date.now();
        nextUids.forEach((id) => {
          delete liveLeftAtRef.current[id];
        });
        prevLiveUidsRef.current.forEach((id) => {
          if (!nextUids.has(id)) {
            liveLeftAtRef.current[id] = now;
          }
        });
        prevLiveUidsRef.current = nextUids;
        setLivePresenceMap(snapshot);
        setPresenceSynced(synced);
      },
      onChatSignal: (signal) => {
        handleIncomingChatSignalRef.current(signal);
      },
      onMemberDbChange: (raw, eventType) => {
        const rowUid = typeof raw.uid === 'string' ? raw.uid : '';
        if (!rowUid || rowUid === uid) return;
        if (eventType === 'DELETE') {
          delete dbMemberChangeAtRef.current[rowUid];
          setMembers((prev) => prev.filter((m) => m.uid !== rowUid));
          return;
        }
        dbMemberChangeAtRef.current[rowUid] = Date.now();
        const rawStatus = raw.status;
        const parsedStatus: PresenceStatus =
          rawStatus === 'online' ||
          rawStatus === 'idle' ||
          rawStatus === 'dnd' ||
          rawStatus === 'offline'
            ? rawStatus
            : 'online';

        setMembers((prev) => {
          const idx = prev.findIndex((m) => m.uid === rowUid);
          if (idx === -1) {
            if (raw.is_directory_listed === false) return prev;
            const inserted: MemberPresence = {
              uid: rowUid,
              displayName: String(raw.display_name ?? 'Member'),
              username: String(raw.username ?? 'member'),
              avatar: String(raw.avatar ?? CARTOON_AVATAR_PRESETS[0].image),
              banner: typeof raw.banner === 'string' ? raw.banner : '',
              status: parsedStatus,
              customStatus: String(raw.custom_status ?? ''),
              isDirectoryListed: Boolean(raw.is_directory_listed ?? true),
              activeVoiceServerId: String(raw.active_voice_server_id ?? ''),
              activeVoiceChannelId: String(raw.active_voice_channel_id ?? ''),
              isMuted: Boolean(raw.is_muted),
              isDeafened: Boolean(raw.is_deafened),
              isSharingScreen: Boolean(raw.is_sharing_screen),
              updatedAt:
                typeof raw.updated_at === 'string'
                  ? raw.updated_at
                  : new Date().toISOString(),
            };
            return [...prev, inserted];
          }
          const next = [...prev];
          const cur = next[idx];
          next[idx] = {
            ...cur,
            displayName:
              typeof raw.display_name === 'string'
                ? raw.display_name
                : cur.displayName,
            username:
              typeof raw.username === 'string' ? raw.username : cur.username,
            avatar: typeof raw.avatar === 'string' ? raw.avatar : cur.avatar,
            banner: typeof raw.banner === 'string' ? raw.banner : cur.banner,
            status: raw.status !== undefined ? parsedStatus : cur.status,
            customStatus:
              typeof raw.custom_status === 'string'
                ? raw.custom_status
                : cur.customStatus,
            activeVoiceServerId:
              raw.active_voice_server_id !== undefined
                ? String(raw.active_voice_server_id ?? '')
                : cur.activeVoiceServerId,
            activeVoiceChannelId:
              raw.active_voice_channel_id !== undefined
                ? String(raw.active_voice_channel_id ?? '')
                : cur.activeVoiceChannelId,
            isMuted:
              raw.is_muted !== undefined ? Boolean(raw.is_muted) : cur.isMuted,
            isDeafened:
              raw.is_deafened !== undefined
                ? Boolean(raw.is_deafened)
                : cur.isDeafened,
            isSharingScreen:
              raw.is_sharing_screen !== undefined
                ? Boolean(raw.is_sharing_screen)
                : cur.isSharingScreen,
            updatedAt:
              typeof raw.updated_at === 'string'
                ? raw.updated_at
                : new Date().toISOString(),
          };
          return next;
        });
      },
      onDbTableChange: (table, eventType, row) => {
        const schedule = (
          key: 'global' | 'msgs' | 'gifts',
          delayMs: number,
          fn: () => void
        ) => {
          const prevTimer = dbSyncDebounceTimersRef.current[key];
          if (prevTimer !== undefined) {
            window.clearTimeout(prevTimer);
          }
          dbSyncDebounceTimersRef.current[key] = window.setTimeout(() => {
            delete dbSyncDebounceTimersRef.current[key];
            fn();
          }, delayMs);
        };

        if (table === 'server_messages') {
          const chId = typeof row.channel_id === 'string' ? row.channel_id : '';
          if (chId === '__vosk_deco_meta__') {
            if (row.author_name === '__sys_pulse_drop__') {
              const rowId = typeof row.id === 'string' ? row.id : '';
              if (eventType === 'DELETE') {
                if (rowId.startsWith('__pdrop__')) {
                  pulseStore.deleteUserDrop(rowId.slice('__pdrop__'.length));
                }
              } else if (typeof row.content === 'string' && row.content.trim()) {
                try {
                  const parsed = JSON.parse(row.content) as Record<string, unknown>;
                  pulseStore.upsertUserDrop(parsed);
                } catch {
                  // Ignore malformed drop payload
                }
              }
              return;
            }
            forceMetaRefreshRef.current = true;
            schedule('global', 250, () => refreshGlobalFnRef.current?.(false));
            return;
          }
          const srvId = typeof row.server_id === 'string' ? row.server_id : '';
          const rowId = typeof row.id === 'string' ? row.id : '';
          if (srvId && srvId === activeMsgServerIdRef.current && rowId) {
            if (eventType === 'DELETE') {
              setChannelMessages((prev) => {
                const next = prev.filter((m) => m.id !== rowId);
                saveCachedServerMessages(srvId, next);
                return next;
              });
              setChannelMessageStubs((prev) =>
                prev.filter((s) => s.id !== rowId)
              );
              return;
            }
            const mapped = mapChannelMessageRow(row);
            setChannelMessages((prev) => {
              const exists = prev.some((m) => m.id === mapped.id);
              const updated = exists
                ? prev.map((m) => (m.id === mapped.id ? mapped : m))
                : [...prev, mapped];
              const sorted = sortChannelMsgsChronologically(updated);
              saveCachedServerMessages(srvId, sorted);
              return sorted;
            });
            if (mapped.createdAtMs > channelServerMaxMsRef.current) {
              channelServerMaxMsRef.current = mapped.createdAtMs;
            }
          } else {
            const authorId = typeof row.author_id === 'string' ? row.author_id : '';
            if (!authorId || authorId !== uid) {
              schedule('global', 600, () => refreshGlobalFnRef.current?.(false));
            }
          }
          return;
        }

        if (table === 'dm_messages') {
          const toUid = typeof row.to_uid === 'string' ? row.to_uid : '';
          const fromUid = typeof row.from_uid === 'string' ? row.from_uid : '';
          const dmKey = typeof row.dm_key === 'string' ? row.dm_key : '';
          const rowId = typeof row.id === 'string' ? row.id : '';
          if (toUid === uid || fromUid === uid) {
            if (row.author_name === '__sys_vcoin_gift__') {
              schedule('gifts', 150, () => refreshGiftsFnRef.current?.());
              return;
            }
            if (dmKey === '__vosk_dm_rx__') {
              schedule('global', 250, () => refreshGlobalFnRef.current?.(false));
              return;
            }
            if (dmKey === '__vosk_read_cursors__') {
              if (
                fromUid === uid &&
                eventType !== 'DELETE' &&
                typeof row.content === 'string'
              ) {
                try {
                  const parsed = JSON.parse(row.content) as {
                    channels?: Record<string, number>;
                    dms?: Record<string, number>;
                  };
                  const remoteChannels =
                    parsed.channels && typeof parsed.channels === 'object'
                      ? parsed.channels
                      : {};
                  const remoteDms =
                    parsed.dms && typeof parsed.dms === 'object'
                      ? parsed.dms
                      : {};
                  setReadCursors((prev) => {
                    if (prev.uid !== uid) return prev;
                    const mergedChannels = mergeCursorMaps(
                      prev.channels,
                      remoteChannels
                    );
                    const mergedDms = mergeCursorMaps(prev.dms, remoteDms);
                    if (
                      JSON.stringify(mergedChannels) ===
                        JSON.stringify(prev.channels) &&
                      JSON.stringify(mergedDms) === JSON.stringify(prev.dms)
                    ) {
                      return prev;
                    }
                    const serialized = JSON.stringify({
                      channels: mergedChannels,
                      dms: mergedDms,
                    });
                    lastRemoteCursorSnapshotRef.current = serialized;
                    lastBroadcastCursorSnapshotRef.current = serialized;
                    return {
                      uid,
                      channels: mergedChannels,
                      dms: mergedDms,
                    };
                  });
                } catch {
                  // Ignore malformed read cursor payload
                }
              }
              return;
            }
            if (rowId.startsWith('__')) {
              return;
            }
            if (eventType === 'DELETE' && rowId) {
              setDmMessages((prev) => {
                const next = prev.filter((m) => m.id !== rowId);
                saveCachedDmMessages(uid, next);
                return next;
              });
              return;
            }
            if (rowId) {
              const mapped = mapDmMessageRow(row);
              setDmMessages((prev) => {
                const existing = prev.find((m) => m.id === mapped.id);
                const nextItem: DirectMessage = {
                  ...mapped,
                  reactions: existing?.reactions ?? [],
                };
                const updated = existing
                  ? prev.map((m) => (m.id === mapped.id ? nextItem : m))
                  : [...prev, nextItem];
                const sorted = sortDmsChronologically(updated);
                saveCachedDmMessages(uid, sorted);
                return sorted;
              });
              if (mapped.createdAtMs > dmServerMaxMsRef.current) {
                dmServerMaxMsRef.current = mapped.createdAtMs;
              }
            }
          }
          return;
        }

        if (table === 'friend_relations') {
          const rowId = typeof row.id === 'string' ? row.id : '';
          const toUid = typeof row.to_uid === 'string' ? row.to_uid : '';
          const fromUid = typeof row.from_uid === 'string' ? row.from_uid : '';
          const relStatus =
            row.status === 'pending' ||
            row.status === 'accepted' ||
            row.status === 'blocked'
              ? row.status
              : null;
          if (rowId && (toUid === uid || fromUid === uid)) {
            if (eventType === 'DELETE') {
              setFriendRelations((prev) => prev.filter((r) => r.id !== rowId));
            } else if (relStatus && fromUid && toUid) {
              const nextRel: FriendRelation = {
                id: rowId,
                fromUid,
                toUid,
                status: relStatus,
              };
              setFriendRelations((prev) => {
                const exists = prev.some((r) => r.id === rowId);
                return exists
                  ? prev.map((r) => (r.id === rowId ? nextRel : r))
                  : [...prev, nextRel];
              });
            }
          }
          if (toUid === uid || fromUid === uid || (!toUid && !fromUid)) {
            forceFriendsRefreshRef.current = true;
            schedule('global', 50, () => refreshGlobalFnRef.current?.(false));
          }
          return;
        }

        if (table === 'servers') {
          const rowId = typeof row.id === 'string' ? row.id : '';
          if (eventType === 'DELETE' && rowId) {
            setServers((prev) => prev.filter((s) => s.id !== rowId));
          }
          forceServersRefreshRef.current = true;
          schedule('global', 50, () => refreshGlobalFnRef.current?.(false));
        }
      },
      onWakeUp: () => {
        const now = Date.now();
        if (now - lastWakeUpSyncAtRef.current < 45_000) return;
        lastWakeUpSyncAtRef.current = now;
        refreshGlobalFnRef.current?.(false);
        refreshMessagesFnRef.current?.(false);
        if (now - lastDbHeartbeatAtRef.current > 120_000) {
          pushDbHeartbeatRef.current?.();
        }
      },
    });
    presenceRef.current = client;

    const handleUnload = () => {
      client.destroy();
      let otherTabHoldsVoice = false;
      const lockKey = `voskchat_active_voice_tab_${uid}`;
      try {
        const rawLock = window.localStorage.getItem(lockKey);
        if (rawLock) {
          const parsed = JSON.parse(rawLock) as { tabId?: string; at?: number };
          if (parsed.tabId === tabInstanceIdRef.current) {
            window.localStorage.removeItem(lockKey);
          } else if (
            typeof parsed.tabId === 'string' &&
            typeof parsed.at === 'number' &&
            Date.now() - parsed.at < 90_000
          ) {
            otherTabHoldsVoice = true;
          }
        }
      } catch {
        // Ignore storage errors
      }
      if (otherTabHoldsVoice) return;

      const session = supabaseAuth.getSession();
      if (session?.access_token) {
        try {
          void fetch(
            buildSupabaseApiUrl(
              `rest/v1/members?uid=eq.${encodeURIComponent(uid)}`
            ),
            {
              method: 'PATCH',
              keepalive: true,
              headers: {
                apikey: SUPABASE_ANON_KEY,
                Authorization: `Bearer ${session.access_token}`,
                'Content-Type': 'application/json',
                Prefer: 'return=minimal',
              },
              body: JSON.stringify({
                active_voice_server_id: '',
                active_voice_channel_id: '',
                is_sharing_screen: false,
                status: 'offline',
                updated_at: new Date().toISOString(),
              }),
            }
          );
        } catch {
          // Ignore unload fetch failures
        }
      }
    };

    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      (['global', 'msgs', 'gifts'] as const).forEach((k) => {
        const t = dbSyncDebounceTimersRef.current[k];
        if (t !== undefined) {
          window.clearTimeout(t);
          delete dbSyncDebounceTimersRef.current[k];
        }
      });
      client.destroy();
      if (presenceRef.current === client) {
        presenceRef.current = null;
      }
      lastTrackedEffectKeyRef.current = '';
      liveLeftAtRef.current = {};
      prevLiveUidsRef.current = new Set();
      setLivePresenceMap({});
      setPresenceSynced(false);
    };
  }, [authReady, authUser?.uid]);

  // Push self voice/mute/status/role changes immediately over Realtime Presence (deduped so 2.5s server polls don't churn phx_ref)
  useEffect(() => {
    if (!authUser || !presenceRef.current) return;
    const communitySrv =
      servers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      adminServers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id);
    const currentRole = resolveHubRole({
      email: authUser.email,
      explicitRole:
        communitySrv?.hubRoles?.[authUser.uid] ?? userProfile?.hubRole,
    });
    const nextPayload: LivePresenceState = {
      uid: authUser.uid,
      activeVoiceServerId: activeVoice?.serverId ?? '',
      activeVoiceChannelId: activeVoice?.channelId ?? '',
      isMuted,
      isDeafened,
      isSharingScreen,
      status: userProfile?.status ?? 'online',
      isOwner: currentRole === 'owner',
      hubRole: currentRole,
      voskPlusTier: getActiveVoskPlusTier(questState.voskPlus),
      aboutMe: userProfile?.aboutMe?.trim() || '',
      profileTheme: userProfile?.profileTheme ?? null,
      avatarDecoration: normalizeDecorationId(
        questState.equippedDecorationId ?? userProfile?.avatarDecoration
      ),
      listeningActivity: selfListeningActivity,
      gameActivity: selfGameActivity,
      summonedBot:
        activeVoice && activeVoiceSummonedBot
          ? {
              serverId: activeVoice.serverId,
              channelId: activeVoice.channelId,
              botKind: activeVoiceSummonedBot,
            }
          : null,
    };
    const nextKey = JSON.stringify(nextPayload);
    if (lastTrackedEffectKeyRef.current === nextKey) return;
    lastTrackedEffectKeyRef.current = nextKey;
    presenceRef.current.updateTrack(nextPayload);
  }, [
    authUser?.uid,
    authUser?.email,
    activeVoice?.serverId,
    activeVoice?.channelId,
    activeVoiceSummonedBot,
    isMuted,
    isDeafened,
    isSharingScreen,
    userProfile?.status,
    userProfile?.hubRole,
    userProfile?.aboutMe,
    userProfile?.profileTheme,
    userProfile?.avatarDecoration,
    questState.equippedDecorationId,
    questState.voskPlus,
    selfListeningActivity,
    selfGameActivity,
    servers,
    adminServers,
  ]);

  // Periodic Postgres heartbeat & cross-tab voice lock so a second idle tab never wipes an active voice tab's state
  useEffect(() => {
    if (!authReady || !authUser || !userProfile?.onboardingCompleted) return;
    const uid = authUser.uid;
    const lockKey = `voskchat_active_voice_tab_${uid}`;
    const myTabId = tabInstanceIdRef.current;

    const updateVoiceTabLock = () => {
      try {
        if (activeVoice?.serverId && activeVoice?.channelId) {
          window.localStorage.setItem(
            lockKey,
            JSON.stringify({ tabId: myTabId, at: Date.now() })
          );
        } else {
          const raw = window.localStorage.getItem(lockKey);
          if (raw) {
            const parsed = JSON.parse(raw) as { tabId?: string };
            if (parsed.tabId === myTabId) {
              window.localStorage.removeItem(lockKey);
            }
          }
        }
      } catch {
        // Ignore storage quota/access errors
      }
    };

    const isOtherTabHoldingVoice = (): boolean => {
      if (activeVoice?.serverId && activeVoice?.channelId) return false;
      try {
        const raw = window.localStorage.getItem(lockKey);
        if (!raw) return false;
        const parsed = JSON.parse(raw) as { tabId?: string; at?: number };
        return (
          typeof parsed.tabId === 'string' &&
          parsed.tabId !== myTabId &&
          typeof parsed.at === 'number' &&
          Date.now() - parsed.at < 90_000
        );
      } catch {
        return false;
      }
    };

    updateVoiceTabLock();

    const pushDbHeartbeat = (forceWrite = false) => {
      updateVoiceTabLock();
      if (document.visibilityState !== 'visible' && !activeVoice) return;
      if (isOtherTabHoldingVoice()) return;
      const sig = `${userProfile.status}|${activeVoice?.serverId ?? ''}|${
        activeVoice?.channelId ?? ''
      }|${isMuted ? 1 : 0}|${isDeafened ? 1 : 0}|${isSharingScreen ? 1 : 0}`;
      // Skip redundant DB PATCH heartbeats when live WS presence is healthy and state is unchanged
      if (
        !forceWrite &&
        presenceRef.current?.isConnected() &&
        sig === lastDbHeartbeatSigRef.current &&
        Date.now() - lastDbHeartbeatAtRef.current < 300_000
      ) {
        return;
      }
      void supabaseAuth.ensureFreshSession();
      lastDbHeartbeatAtRef.current = Date.now();
      lastDbHeartbeatSigRef.current = sig;
      void supabaseDb
        .updateMemberPresence(uid, {
          status: userProfile.status,
          activeVoiceServerId: activeVoice?.serverId ?? '',
          activeVoiceChannelId: activeVoice?.channelId ?? '',
          isMuted,
          isDeafened,
          isSharingScreen,
        })
        .catch(() => undefined);
    };
    pushDbHeartbeatRef.current = () => pushDbHeartbeat(false);
    const lockKeepAliveTimer = window.setInterval(updateVoiceTabLock, 15_000);
    const timer = window.setInterval(() => pushDbHeartbeat(false), 30_000);
    return () => {
      pushDbHeartbeatRef.current = null;
      window.clearInterval(lockKeepAliveTimer);
      window.clearInterval(timer);
    };
  }, [
    authReady,
    authUser?.uid,
    userProfile?.onboardingCompleted,
    userProfile?.status,
    activeVoice?.serverId,
    activeVoice?.channelId,
    isMuted,
    isDeafened,
    isSharingScreen,
  ]);

  // Refresh directory when a new UID appears in live presence (with 10s retry cooldown)
  useEffect(() => {
    if (!authReady || !authUser || !presenceSynced) return;
    const knownUids = new Set(members.map((m) => m.uid));
    knownUids.forEach((uid) => checkedUnknownUidsRef.current.delete(uid));

    const now = Date.now();
    const unknownUids = Object.keys(livePresenceMap).filter((uid) => {
      if (knownUids.has(uid)) return false;
      const lastAttemptAt = checkedUnknownUidsRef.current.get(uid) ?? 0;
      return now - lastAttemptAt > 10_000;
    });
    if (unknownUids.length === 0) return;

    unknownUids.forEach((uid) => checkedUnknownUidsRef.current.set(uid, now));
    void supabaseDb
      .listMembers()
      .then((list) => setMembers(list))
      .catch(() => undefined);
  }, [authReady, authUser, presenceSynced, livePresenceMap, members]);

  // Poll messages in currently active server
  const activeMsgServerId =
    destination.kind === 'text' || destination.kind === 'voice'
      ? destination.serverId
      : activeServerId;
  activeMsgServerIdRef.current = activeMsgServerId;

  const channelMessagesRef = useRef<ChannelMessage[]>([]);
  channelMessagesRef.current = channelMessages;
  const hydratedServerIdRef = useRef<string | null>(null);
  const channelServerMaxMsRef = useRef<number>(0);

  useEffect(() => {
    if (
      !authReady ||
      !authUser ||
      !activeMsgServerId ||
      !syncedServerIds.includes(activeMsgServerId)
    ) {
      return;
    }

    // Instantly hydrate cached messages for this server while network sync completes
    // Always replace stale messages from a previously selected server so we never flash wrong messages
    if (hydratedServerIdRef.current !== activeMsgServerId) {
      const cachedMsgs = loadCachedServerMessages(activeMsgServerId);
      setChannelMessages(cachedMsgs);
    }

    let cancelled = false;
    let msgInFlight = false;
    let msgQueued = false;
    let msgTransientFailures = 0;
    let lastServerMetaAt = 0;
    let msgTimer: number | null = null;

    const scheduleNextMsgs = () => {
      if (cancelled) return;
      if (msgTimer !== null) {
        window.clearTimeout(msgTimer);
        msgTimer = null;
      }
      const delayMs =
        msgTransientFailures > 0
          ? Math.min(60_000, 4_500 * 2 ** Math.min(3, msgTransientFailures - 1))
          : presenceRef.current?.isConnected()
          ? 180_000
          : 60_000;
      msgTimer = window.setTimeout(() => {
        if (cancelled) return;
        if (document.visibilityState === 'visible') {
          void refreshMessages();
        } else {
          scheduleNextMsgs();
        }
      }, delayMs);
    };

    const refreshMessages = async (forceMeta = false) => {
      if (cancelled) return;
      if (msgInFlight) {
        msgQueued = true;
        return;
      }
      if (msgTimer !== null) {
        window.clearTimeout(msgTimer);
        msgTimer = null;
      }
      msgInFlight = true;
      try {
        const isNewServer = hydratedServerIdRef.current !== activeMsgServerId;
        if (isNewServer) {
          channelServerMaxMsRef.current = 0;
          lastServerMetaAt = 0;
          setLoadingServerMsgsId(activeMsgServerId);
        }

        const currentForServer = channelMessagesRef.current.filter(
          (m) => m.serverId === activeMsgServerId
        );

        if (isNewServer || channelServerMaxMsRef.current === 0) {
          try {
            const list = sortChannelMsgsChronologically(
              await supabaseDb.listServerMessages(activeMsgServerId)
            );
            if (cancelled) return;
            const byId = new Map<string, ChannelMessage>();
            const curMs = getServerNowMs();
            channelMessagesRef.current
              .filter((m) => m.serverId === activeMsgServerId)
              .forEach((m) => {
                if (
                  pendingLocalChannelMsgIdsRef.current.has(m.id) ||
                  curMs - m.createdAtMs < 15_000
                ) {
                  byId.set(m.id, m);
                }
              });
            list.forEach((m) => byId.set(m.id, m));
            const merged = sortChannelMsgsChronologically(Array.from(byId.values()));
            hydratedServerIdRef.current = activeMsgServerId;
            lastServerMetaAt = Date.now();
            channelServerMaxMsRef.current = merged.reduce(
              (max, m) => (m.createdAtMs > max ? m.createdAtMs : max),
              0
            );
            msgTransientFailures = 0;
            saveCachedServerMessages(activeMsgServerId, merged);
            setChannelMessages(merged);
            return;
          } finally {
            if (!cancelled) {
              setLoadingServerMsgsId((cur) =>
                cur === activeMsgServerId ? null : cur
              );
            }
          }
        }

        const nowLocal = Date.now();
        const shouldFetchMeta =
          forceMeta ||
          lastServerMetaAt === 0 ||
          nowLocal - lastServerMetaAt > 300_000;
        const [added, meta] = await Promise.all([
          supabaseDb.listServerMessagesSince(
            activeMsgServerId,
            Math.max(0, channelServerMaxMsRef.current)
          ),
          shouldFetchMeta
            ? supabaseDb.listServerMessageMeta(activeMsgServerId)
            : Promise.resolve<Array<{ id: string; reactions: MessageReaction[] }> | null>(null),
        ]);
        if (cancelled) return;

        if (meta !== null) {
          lastServerMetaAt = Date.now();
        }
        const metaMap =
          meta !== null
            ? new Map(meta.map((item) => [item.id, item.reactions]))
            : null;
        const nowMs = getServerNowMs();
        const byId = new Map<string, ChannelMessage>();
        currentForServer.forEach((m) => {
          if (metaMap !== null) {
            const liveReactions = metaMap.get(m.id);
            if (liveReactions !== undefined) {
              byId.set(m.id, { ...m, reactions: liveReactions });
            } else if (
              pendingLocalChannelMsgIdsRef.current.has(m.id) ||
              nowMs - m.createdAtMs < 20_000
            ) {
              byId.set(m.id, m);
            }
          } else {
            byId.set(m.id, m);
          }
        });
        added.forEach((m) => {
          byId.set(m.id, m);
          if (m.createdAtMs > channelServerMaxMsRef.current) {
            channelServerMaxMsRef.current = m.createdAtMs;
          }
        });

        const merged = sortChannelMsgsChronologically(Array.from(byId.values()));
        msgTransientFailures = 0;
        saveCachedServerMessages(activeMsgServerId, merged);
        setChannelMessages(merged);
      } catch (error) {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          return;
        }
        if (isTransientNetworkError(error)) {
          msgTransientFailures += 1;
          return;
        }
        console.error('Failed to load server messages:', error);
      } finally {
        msgInFlight = false;
        if (msgQueued && !cancelled) {
          msgQueued = false;
          void refreshMessages();
        } else {
          scheduleNextMsgs();
        }
      }
    };

    refreshMessagesFnRef.current = (forceMeta = false) => {
      msgTransientFailures = 0;
      void refreshMessages(forceMeta);
    };
    void refreshMessages(true);

    return () => {
      cancelled = true;
      refreshMessagesFnRef.current = null;
      if (msgTimer !== null) {
        window.clearTimeout(msgTimer);
      }
    };
  }, [authReady, authUser, activeMsgServerId, syncedServerIds.join(',')]);

  // Real microphone capture + level listener while connected in voice
  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    const cleanup = () => {
      voiceRtcRef.current?.setLocalAudioStream(null);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      if (micRafRef.current !== null) {
        window.clearInterval(micRafRef.current);
        micRafRef.current = null;
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
        audioCtx = null;
      }
      setSelfSpeaking(false);
      setMicError(null);
    };

    if (!activeVoice) {
      cleanup();
      return cleanup;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Your browser does not support microphone capture.');
      return cleanup;
    }

    let cancelled = false;
    void navigator.mediaDevices
      .getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        setMicError(null);
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !isMutedOrDeafenedRef.current;
          if ('contentHint' in track) {
            try {
              track.contentHint = 'speech';
            } catch {
              // Ignore unsupported contentHint
            }
          }
        });
        micStreamRef.current = stream;
        voiceRtcRef.current?.setLocalAudioStream(stream);

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioCtx = new AudioCtx({ latencyHint: 'interactive' });
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => undefined);
        }
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        let lastSpokeAt = 0;
        let currentSpeaking = false;

        const tick = () => {
          if (
            isMutedOrDeafenedRef.current ||
            (typeof document !== 'undefined' && document.hidden)
          ) {
            if (currentSpeaking) {
              currentSpeaking = false;
              setSelfSpeaking(false);
            }
            return;
          }
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          const now = Date.now();
          if (rms > 0.025) {
            lastSpokeAt = now;
          }
          const nextSpeaking = rms > 0.025 || now - lastSpokeAt < 260;
          if (nextSpeaking !== currentSpeaking) {
            currentSpeaking = nextSpeaking;
            setSelfSpeaking(nextSpeaking);
          }
        };

        micRafRef.current = window.setInterval(tick, 110);
      })
      .catch(() => {
        if (!cancelled) {
          setMicError(
            'Microphone access blocked or unavailable. Allow mic access so others can hear you.'
          );
        }
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [activeVoice?.serverId, activeVoice?.channelId, micRetryTick]);

  const selfUid = authUser?.uid ?? 'local_preview';

  const hubRolesMap = useMemo(() => {
    const map: Record<string, HubRole> = {};
    const communityFromAdmin = adminServers.find(
      (s) => s.id === DEFAULT_COMMUNITY_SERVER.id
    );
    const communityFromList = servers.find(
      (s) => s.id === DEFAULT_COMMUNITY_SERVER.id
    );
    if (communityFromList?.hubRoles) {
      Object.entries(communityFromList.hubRoles).forEach(([uid, role]) => {
        if (role === 'owner' || role === 'manager') {
          map[uid] = role;
        }
      });
    }
    if (communityFromAdmin?.hubRoles) {
      Object.entries(communityFromAdmin.hubRoles).forEach(([uid, role]) => {
        if (role === 'owner' || role === 'manager') {
          map[uid] = role;
        }
      });
    }
    adminUsers.forEach((u) => {
      if (isOwnerEmail(u.email)) {
        map[u.uid] = 'owner';
      } else if (!map[u.uid] && (u.hubRole === 'owner' || u.hubRole === 'manager')) {
        map[u.uid] = u.hubRole;
      }
    });
    if (authUser && isOwnerEmail(authUser.email)) {
      map[authUser.uid] = 'owner';
    }
    return map;
  }, [servers, adminServers, adminUsers, authUser]);

  const selfHubRole: HubRole = resolveHubRole({
    email: authUser?.email,
    explicitRole: hubRolesMap[selfUid] ?? userProfile?.hubRole,
  });
  const isSelfOwner = selfHubRole === 'owner';
  const isSelfPrivileged = isHubPrivilegedRole(selfHubRole);

  const refreshAdminData = async (full = true) => {
    if (!authUser || !isSelfPrivileged) return;
    const startEpoch = serverMutationEpochRef.current;
    setIsLoadingAdminData(true);
    setAdminError(null);
    try {
      if (!full) {
        try {
          const usersRows = await supabaseDb.listAllUsersForAdmin();
          if (usersRows.length > 0) {
            setAdminUsers(usersRows);
          }
        } catch (err) {
          if (err instanceof MissingSchemaError) {
            setSchemaMissing(true);
          } else if (!isTransientNetworkError(err)) {
            setAdminError(
              err instanceof Error
                ? err.message
                : 'Failed to load full admin user roster from Supabase.'
            );
          }
        }
        return;
      }

      const [usersRes, srvRes, memberRes, stubsRes] = await Promise.allSettled([
        supabaseDb.listAllUsersForAdmin(),
        supabaseDb.listVisibleServers(),
        supabaseDb.listMembers(),
        supabaseDb.listVisibleChannelMessageStubs(),
      ]);

      if (usersRes.status === 'fulfilled') {
        setAdminUsers(usersRes.value);
        const dirMap: Record<string, string> = {};
        usersRes.value.forEach((u) => {
          if (u.uid && u.createdAt) {
            dirMap[u.uid] = u.createdAt;
          }
        });
        if (Object.keys(dirMap).length > 0) {
          setMemberJoinedAtMap((prev) => ({ ...prev, ...dirMap }));
          void supabaseDb
            .saveJoinedAtDirectorySnapshot(authUser.uid, dirMap)
            .catch(() => undefined);
        }
      }
      if (
        srvRes.status === 'fulfilled' &&
        srvRes.value.length > 0 &&
        serverMutationEpochRef.current === startEpoch
      ) {
        const srvList = srvRes.value;
        const byId = new Map<string, DiscordServer>();
        byId.set(DEFAULT_COMMUNITY_SERVER.id, DEFAULT_COMMUNITY_SERVER);
        srvList.forEach((s) => byId.set(s.id, s));
        setAdminServers(
          Array.from(byId.values()).sort((a, b) => {
            if (a.id === DEFAULT_COMMUNITY_SERVER.id) return -1;
            if (b.id === DEFAULT_COMMUNITY_SERVER.id) return 1;
            return a.name.localeCompare(b.name);
          })
        );
        const leftIds = new Set(loadLeftServerIds(authUser.uid));
        const railServers = filterServersForUser(
          srvList,
          authUser.uid,
          true,
          leftIds
        );
        setServers(railServers);
        setSyncedServerIds(railServers.map((s) => s.id));
      }
      if (memberRes.status === 'fulfilled') {
        setMembers(memberRes.value);
      }
      if (stubsRes.status === 'fulfilled') {
        setChannelMessageStubs(stubsRes.value);
      }
      if (
        usersRes.status === 'fulfilled' ||
        srvRes.status === 'fulfilled' ||
        memberRes.status === 'fulfilled' ||
        stubsRes.status === 'fulfilled'
      ) {
        setAdminLastSyncedAt(Date.now());
      }

      const rejected = [usersRes, srvRes, memberRes, stubsRes].find(
        (r): r is PromiseRejectedResult => r.status === 'rejected'
      );
      if (rejected) {
        if (rejected.reason instanceof MissingSchemaError) {
          setSchemaMissing(true);
        } else if (!isTransientNetworkError(rejected.reason)) {
          console.error('Failed to refresh admin data:', rejected.reason);
          setAdminError(
            rejected.reason instanceof Error
              ? rejected.reason.message
              : 'Failed to sync some admin data from Supabase.'
          );
        }
      }
    } catch (error) {
      if (error instanceof MissingSchemaError) {
        setSchemaMissing(true);
      } else if (!isTransientNetworkError(error)) {
        console.error('Failed to refresh admin data:', error);
        setAdminError(
          error instanceof Error
            ? error.message
            : 'Failed to refresh admin data.'
        );
      }
    } finally {
      setIsLoadingAdminData(false);
    }
  };

  useEffect(() => {
    if (!authReady || !authUser || !isSelfPrivileged) {
      setAdminUsers([]);
      return;
    }
    void refreshAdminData(destination.kind === 'admin');
  }, [authReady, authUser?.uid, isSelfPrivileged, destination.kind === 'admin']);

  const handleSetHubRole = async (targetUid: string, nextRole: HubRole) => {
    const targetAdmin = adminUsers.find((u) => u.uid === targetUid);
    const targetMember = members.find((m) => m.uid === targetUid);
    const targetEmail =
      targetAdmin?.email ||
      targetMember?.email ||
      (targetUid === selfUid ? authUser?.email : '');
    if (isOwnerEmail(targetEmail) && nextRole !== 'owner') {
      throw new Error('The primary root owner account cannot be demoted.');
    }
    const communitySrv =
      adminServers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      servers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      DEFAULT_COMMUNITY_SERVER;

    const updatedRoles = await supabaseDb.setHubRole(
      targetUid,
      nextRole,
      communitySrv
    );

    const applyCommunityRoles = (list: DiscordServer[]) =>
      list.map((s) =>
        s.id === DEFAULT_COMMUNITY_SERVER.id
          ? { ...s, hubRoles: updatedRoles }
          : s
      );

    setServers(applyCommunityRoles);
    setAdminServers(applyCommunityRoles);
    setAdminUsers((prev) =>
      prev.map((u) => (u.uid === targetUid ? { ...u, hubRole: nextRole } : u))
    );
    setMembers((prev) =>
      prev.map((m) =>
        m.uid === targetUid
          ? { ...m, hubRole: nextRole, isOwner: nextRole === 'owner' }
          : m
      )
    );
    if (targetUid === selfUid) {
      setUserProfile((prev) =>
        prev ? { ...prev, hubRole: nextRole } : prev
      );
    }
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId: DEFAULT_COMMUNITY_SERVER.id,
      action: 'hub_roles',
      server: { ...communitySrv, hubRoles: updatedRoles },
    });
  };

  const handlePulseModerationSync = async (
    verifiedHandles: string[],
    suspendedHandles: string[]
  ) => {
    const communitySrv =
      adminServers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      servers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ??
      DEFAULT_COMMUNITY_SERVER;
    const updatedSrv = await supabaseDb.setPulseModeration(
      communitySrv,
      verifiedHandles,
      suspendedHandles
    );
    const applySrv = (list: DiscordServer[]) =>
      list.map((s) => (s.id === DEFAULT_COMMUNITY_SERVER.id ? updatedSrv : s));
    setServers(applySrv);
    setAdminServers(applySrv);
    presenceRef.current?.sendChatSignal({
      kind: 'pulse_moderation_update',
      verifiedHandles: updatedSrv.pulseVerifiedHandles ?? [],
      suspendedHandles: updatedSrv.pulseSuspendedHandles ?? [],
    });
  };

  const handlePulseClearHandleDrops = (handle: string, dropIds: string[]) => {
    dropIds.forEach((dropId) => {
      presenceRef.current?.sendChatSignal({
        kind: 'pulse_drop_delete',
        dropId,
      });
    });
    const latest = pulseStore.getSnapshot();
    presenceRef.current?.sendChatSignal({
      kind: 'pulse_moderation_update',
      verifiedHandles: latest.verifiedHandles,
      suspendedHandles: latest.suspendedHandles,
      clearedHandle: handle,
    });
  };

  const [voiceSettings, setVoiceSettings] = useState<VoiceKeybindSettings>(
    () => loadVoiceKeybindSettings('local_preview')
  );

  useEffect(() => {
    setVoiceSettings(loadVoiceKeybindSettings(selfUid));
  }, [selfUid]);

  const handleSaveVoiceSettings = (next: VoiceKeybindSettings) => {
    setVoiceSettings(next);
    saveVoiceKeybindSettings(selfUid, next);
  };

  const activeVoiceServerVoiceMod = useMemo(() => {
    if (!activeVoice) return undefined;
    const srv = servers.find((s) => s.id === activeVoice.serverId);
    return srv?.voiceModerations?.[selfUid];
  }, [activeVoice, servers, selfUid]);

  const isServerVoiceMuted = Boolean(activeVoiceServerVoiceMod?.muted);
  const isServerVoiceDeafened = Boolean(activeVoiceServerVoiceMod?.deafened);
  const isServerSoundboardMuted = Boolean(
    activeVoiceServerVoiceMod?.soundboardMuted
  );

  const activeVoiceSpeakRestrictedReason = useMemo(() => {
    if (!activeVoice) return null;
    if (isServerVoiceDeafened) {
      return 'Server muted & deafened by a moderator.';
    }
    if (isServerVoiceMuted) {
      return 'Server voice muted by a moderator.';
    }
    const srv = servers.find((s) => s.id === activeVoice.serverId);
    const vc = srv?.voiceChannels.find((v) => v.id === activeVoice.channelId);
    if (!srv || !vc) return null;
    if (isActiveVoiceChilling) return null;
    if (canUserSpeakInVoiceChannel(srv, vc, selfUid, isSelfPrivileged)) {
      return null;
    }
    return `Listen only · Only ${formatAllowedRolesSummary(
      vc.allowedSpeakRoles
    )} can speak here.`;
  }, [
    activeVoice,
    servers,
    isActiveVoiceChilling,
    selfUid,
    isSelfPrivileged,
    isServerVoiceMuted,
    isServerVoiceDeafened,
  ]);

  const activeVoiceSoundboardRestrictedReason = useMemo(() => {
    if (!activeVoice) return null;
    if (isServerSoundboardMuted) {
      return 'Your soundboard is muted by a moderator.';
    }
    if (isServerVoiceDeafened || isServerVoiceMuted) {
      return activeVoiceSpeakRestrictedReason;
    }
    return activeVoiceSpeakRestrictedReason;
  }, [
    activeVoice,
    isServerSoundboardMuted,
    isServerVoiceDeafened,
    isServerVoiceMuted,
    activeVoiceSpeakRestrictedReason,
  ]);

  useEffect(() => {
    if (!activeVoice) return;
    if (isServerVoiceDeafened && (!isDeafened || !isMuted)) {
      setIsDeafened(true);
      setIsMuted(true);
      if (authUser) {
        void syncMemberPresence(authUser.uid, {
          isMuted: true,
          isDeafened: true,
        });
      }
      return;
    }
    if ((isServerVoiceMuted || activeVoiceSpeakRestrictedReason) && !isMuted) {
      setIsMuted(true);
      if (authUser) {
        void syncMemberPresence(authUser.uid, { isMuted: true });
      }
    }
  }, [
    activeVoice,
    activeVoiceSpeakRestrictedReason,
    isServerVoiceMuted,
    isServerVoiceDeafened,
    isMuted,
    isDeafened,
    authUser,
  ]);

  const effectiveIsDeafened = isDeafened || isServerVoiceDeafened;

  isMutedOrDeafenedRef.current =
    isMuted ||
    effectiveIsDeafened ||
    Boolean(activeVoiceSpeakRestrictedReason) ||
    (voiceSettings.inputMode === 'push_to_talk' && !isPttActive);

  // Toggle mic track enabled immediately on Mute/Deafen/Push-to-Talk without dropping WebRTC
  useEffect(() => {
    const enabled =
      !isMuted &&
      !effectiveIsDeafened &&
      !activeVoiceSpeakRestrictedReason &&
      (voiceSettings.inputMode === 'voice_activity' || isPttActive);
    micStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
    if (!enabled) {
      setSelfSpeaking(false);
    }
    voiceRtcRef.current?.setDeafened(effectiveIsDeafened);
    voiceRtcRef.current?.setSelfMuted(!enabled);
    voiceRtcRef.current?.resumeAudioPlayback();
  }, [
    isMuted,
    effectiveIsDeafened,
    activeVoiceSpeakRestrictedReason,
    voiceSettings.inputMode,
    isPttActive,
  ]);

  const [readCursors, setReadCursors] = useState<ReadCursorStore>(() =>
    loadReadCursors('local_preview')
  );
  const readCursorsRef = useRef<ReadCursorStore>(readCursors);
  readCursorsRef.current = readCursors;
  const [readCursorsHydratedUid, setReadCursorsHydratedUid] = useState<
    string | null
  >(null);
  const lastRemoteCursorSnapshotRef = useRef<string>('');
  const lastBroadcastCursorSnapshotRef = useRef<string>('');

  useEffect(() => {
    const local = loadReadCursors(selfUid);
    setReadCursors(local);
    lastBroadcastCursorSnapshotRef.current = JSON.stringify({
      channels: local.channels,
      dms: local.dms,
    });

    if (!authReady || !authUser) {
      setReadCursorsHydratedUid(null);
      lastRemoteCursorSnapshotRef.current = '';
      return;
    }

    const uid = authUser.uid;
    let cancelled = false;
    let retryTimer: number | null = null;

    const loadCursors = (attempt = 0) => {
      void supabaseDb
        .getReadCursors(uid)
        .then((remote) => {
          if (cancelled) return;
          lastRemoteCursorSnapshotRef.current = JSON.stringify(remote);
          setReadCursors((prev) => {
            const base = prev.uid === uid ? prev : loadReadCursors(uid);
            const mergedChannels = mergeCursorMaps(base.channels, remote.channels);
            const mergedDms = mergeCursorMaps(base.dms, remote.dms);
            lastBroadcastCursorSnapshotRef.current = JSON.stringify({
              channels: mergedChannels,
              dms: mergedDms,
            });
            return {
              uid,
              channels: mergedChannels,
              dms: mergedDms,
            };
          });
          setReadCursorsHydratedUid(uid);
        })
        .catch((err) => {
          if (cancelled) return;
          if (isTransientNetworkError(err)) {
            const delayMs = Math.min(25_000, 4_000 * 2 ** Math.min(3, attempt));
            retryTimer = window.setTimeout(() => loadCursors(attempt + 1), delayMs);
          }
        });
    };

    loadCursors(0);

    const storageKey = `cadence_read_cursors_${uid}`;
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== storageKey || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as {
          channels?: Record<string, number>;
          dms?: Record<string, number>;
        };
        const nextChannels =
          parsed.channels && typeof parsed.channels === 'object'
            ? parsed.channels
            : {};
        const nextDms =
          parsed.dms && typeof parsed.dms === 'object' ? parsed.dms : {};
        setReadCursors((prev) => {
          if (prev.uid !== uid) return prev;
          const mergedChannels = mergeCursorMaps(prev.channels, nextChannels);
          const mergedDms = mergeCursorMaps(prev.dms, nextDms);
          if (
            JSON.stringify(mergedChannels) === JSON.stringify(prev.channels) &&
            JSON.stringify(mergedDms) === JSON.stringify(prev.dms)
          ) {
            return prev;
          }
          const serialized = JSON.stringify({
            channels: mergedChannels,
            dms: mergedDms,
          });
          lastBroadcastCursorSnapshotRef.current = serialized;
          lastRemoteCursorSnapshotRef.current = serialized;
          return {
            uid,
            channels: mergedChannels,
            dms: mergedDms,
          };
        });
      } catch {
        // Ignore malformed storage payload
      }
    };

    const handleFocusRefreshCursors = () => {
      if (!document.hidden) {
        loadCursors(0);
      }
    };

    window.addEventListener('storage', handleStorageSync);
    window.addEventListener('focus', handleFocusRefreshCursors);

    return () => {
      cancelled = true;
      window.removeEventListener('storage', handleStorageSync);
      window.removeEventListener('focus', handleFocusRefreshCursors);
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [authReady, authUser?.uid, selfUid]);

  useEffect(() => {
    if (typeof window === 'undefined' || readCursors.uid !== selfUid) return;
    const serialized = JSON.stringify({
      channels: readCursors.channels,
      dms: readCursors.dms,
    });
    try {
      window.localStorage.setItem(`cadence_read_cursors_${selfUid}`, serialized);
    } catch {
      // Ignore storage quota errors
    }

    if (!authUser || readCursorsHydratedUid !== authUser.uid) return;

    if (serialized !== lastBroadcastCursorSnapshotRef.current) {
      lastBroadcastCursorSnapshotRef.current = serialized;
      presenceRef.current?.sendChatSignal({
        kind: 'read_cursor_update',
        uid: authUser.uid,
        channels: readCursors.channels,
        dms: readCursors.dms,
      });
    }

    if (serialized === lastRemoteCursorSnapshotRef.current) return;

    const timer = window.setTimeout(() => {
      lastRemoteCursorSnapshotRef.current = serialized;
      void supabaseDb
        .saveReadCursors(
          authUser.uid,
          readCursors.channels,
          readCursors.dms
        )
        .catch(() => undefined);
    }, 600);

    return () => {
      window.clearTimeout(timer);
    };
  }, [readCursors, selfUid, authUser, readCursorsHydratedUid]);

  // WebRTC Peer Mesh for live voice audio & screen share across users
  useEffect(() => {
    if (!activeVoice || !authUser) {
      voiceRtcRef.current?.destroy();
      voiceRtcRef.current = null;
      setRemoteSpeakingMap({});
      setRemoteScreenStreams({});
      setRemoteRelayFrames({});
      setVoiceRoomLivePeers([]);
      setAudioPlaybackBlocked(false);
      setVoiceDiagnostics(null);
      return;
    }

    const manager = new VoiceWebRtcManager({
      roomId: `cadence_voice_${activeVoice.serverId}_${activeVoice.channelId}`,
      selfUid: authUser.uid,
      onRemoteVideoStream: (peerUid, stream) => {
        setRemoteScreenStreams((prev) => ({ ...prev, [peerUid]: stream }));
      },
      onRemoteVideoRemoved: (peerUid) => {
        setRemoteScreenStreams((prev) => {
          if (!(peerUid in prev)) return prev;
          const next = { ...prev };
          delete next[peerUid];
          return next;
        });
        setRemoteRelayFrames((prev) => {
          if (!(peerUid in prev)) return prev;
          const next = { ...prev };
          delete next[peerUid];
          return next;
        });
      },
      onRemoteRelayFrame: (peerUid, dataUrl) => {
        setRemoteRelayFrames((prev) => {
          if (prev[peerUid] === dataUrl) return prev;
          return { ...prev, [peerUid]: dataUrl };
        });
      },
      onRemoteRelayFrameCleared: (peerUid) => {
        setRemoteRelayFrames((prev) => {
          if (!(peerUid in prev)) return prev;
          const next = { ...prev };
          delete next[peerUid];
          return next;
        });
      },
      onRemoteSpeakingChange: (peerUid, speaking) => {
        setRemoteSpeakingMap((prev) => {
          if (Boolean(prev[peerUid]) === speaking) return prev;
          return { ...prev, [peerUid]: speaking };
        });
      },
      onPlaybackBlockedChange: (blocked) => {
        setAudioPlaybackBlocked(blocked);
      },
      onStreamViewersChange: (sharerUid, viewerUids) => {
        setStreamViewersBySharerUid((prev) => {
          const cur = prev[sharerUid] ?? [];
          if (
            cur.length === viewerUids.length &&
            cur.every((id, i) => id === viewerUids[i])
          ) {
            return prev;
          }
          if (viewerUids.length === 0) {
            if (!(sharerUid in prev)) return prev;
            const next = { ...prev };
            delete next[sharerUid];
            return next;
          }
          return { ...prev, [sharerUid]: viewerUids };
        });
      },
      onRemoteSoundboardPlay: (payload) => {
        handleRemoteSoundboardPlayRef.current?.({
          serverId: activeVoice.serverId,
          channelId: activeVoice.channelId,
          fromUid: payload.fromUid,
          padId: payload.padId,
          padName: payload.padName,
          padEmoji: payload.padEmoji,
          sentAtMs: payload.sentAtMs,
        });
      },
      onRoomPeersChange: (peerUids) => {
        setVoiceRoomLivePeers((prev) => {
          if (
            prev.length === peerUids.length &&
            prev.every((id, i) => id === peerUids[i])
          ) {
            return prev;
          }
          return peerUids;
        });
      },
      onDiagnosticsChange: (snapshot) => {
        setVoiceDiagnostics(snapshot);
      },
    });

    voiceRtcRef.current = manager;
    manager.setDeafened(effectiveIsDeafened);
    manager.setSelfMuted(isMutedOrDeafenedRef.current);
    manager.setAllPeerAudioPrefs(peerAudioPrefs);
    manager.prewarmAudio();
    soundboardEngine.unlock();
    if (micStreamRef.current) {
      manager.setLocalAudioStream(micStreamRef.current);
    }
    if (screenStream) {
      manager.setLocalScreenStream(screenStream);
    }

    const unlockPlayback = () => {
      manager.resumeAudioPlayback();
      soundboardEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockPlayback, { passive: true });
    window.addEventListener('touchstart', unlockPlayback, { passive: true });
    window.addEventListener('click', unlockPlayback, { passive: true });
    window.addEventListener('keydown', unlockPlayback, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockPlayback);
      window.removeEventListener('touchstart', unlockPlayback);
      window.removeEventListener('click', unlockPlayback);
      window.removeEventListener('keydown', unlockPlayback);
      manager.destroy();
      if (voiceRtcRef.current === manager) {
        voiceRtcRef.current = null;
      }
      setRemoteSpeakingMap({});
      setRemoteScreenStreams({});
      setRemoteRelayFrames({});
      setStreamViewersBySharerUid({});
      setVoiceRoomLivePeers([]);
      setIsStreamPipDismissed(false);
      setAudioPlaybackBlocked(false);
      setVoiceDiagnostics(null);
    };
  }, [activeVoice?.serverId, activeVoice?.channelId, authUser?.uid]);

  const subscribeRelayFrame = useCallback(
    (peerUid: string, cb: (dataUrl: string) => void) =>
      voiceRtcRef.current?.subscribeRelayFrame(peerUid, cb) ?? (() => undefined),
    []
  );

  const subscribeRelayStats = useCallback(
    (peerUid: string, cb: (stats: StreamQualityStats) => void) =>
      voiceRtcRef.current?.subscribeRelayStats(peerUid, cb) ?? (() => undefined),
    []
  );

  const getVideoStats = useCallback(
    (peerUid: string) =>
      voiceRtcRef.current?.getVideoInboundStats(peerUid) ??
      Promise.resolve(null),
    []
  );

  const handleP2pVideoLive = useCallback((peerUid: string) => {
    voiceRtcRef.current?.confirmP2pVideoLive(peerUid);
  }, []);

  // Restore floating stream PiP automatically when user returns to the voice room
  useEffect(() => {
    if (
      activeVoice &&
      destination.kind === 'voice' &&
      destination.serverId === activeVoice.serverId &&
      destination.channelId === activeVoice.channelId &&
      isStreamPipDismissed
    ) {
      setIsStreamPipDismissed(false);
    }
  }, [activeVoice, destination, isStreamPipDismissed]);

  const adminUserByUid = useMemo(
    () => new Map(adminUsers.map((u) => [u.uid, u])),
    [adminUsers]
  );

  const effectiveMembers: MemberPresence[] = useMemo(() => {
    const knownUids = new Set<string>();
    const nowMs = Date.now();
    const resolveRemoteVoskPlusTier = (
      uid: string,
      liveTier?: VoskPlusTier | null
    ): VoskPlusTier | null => {
      if (liveTier === 'basic' || liveTier === 'plus') return liveTier;
      const publicEntry = memberVoskPlusMap[uid];
      if (publicEntry && publicEntry.expiresAtMs > nowMs) {
        return publicEntry.tier;
      }
      return null;
    };
    const mapped = members.map((m) => {
      knownUids.add(m.uid);
      const adminRec = adminUserByUid.get(m.uid);
      const live = livePresenceMap[m.uid];
      const memberRole = resolveHubRole({
        email: m.uid === selfUid ? authUser?.email : adminRec?.email,
        explicitRole:
          hubRolesMap[m.uid] ??
          live?.hubRole ??
          adminRec?.hubRole ??
          m.hubRole ??
          (m.uid === selfUid ? userProfile?.hubRole : undefined),
        isOwnerFlag: Boolean(live?.isOwner),
      });
      const ownerAccount = memberRole === 'owner';

      const resolvedCreatedAt =
        adminRec?.createdAt ??
        memberJoinedAtMap[m.uid] ??
        (m.uid === selfUid
          ? userProfile?.createdAt ?? authUser?.createdAt
          : undefined) ??
        m.createdAt;

      if (m.uid === selfUid) {
        return {
          ...m,
          banner:
            userProfile?.banner ??
            memberBannersMap[m.uid] ??
            m.banner ??
            '',
          aboutMe:
            userProfile?.aboutMe ??
            memberAboutMeMap[m.uid] ??
            m.aboutMe ??
            '',
          profileTheme:
            userProfile?.profileTheme ??
            memberProfileThemeMap[m.uid] ??
            m.profileTheme ??
            null,
          avatarDecoration: normalizeDecorationId(
            questState.equippedDecorationId ??
              userProfile?.avatarDecoration ??
              memberDecorationsMap[m.uid] ??
              m.avatarDecoration
          ),
          status: userProfile?.status ?? m.status,
          customStatus: userProfile?.customStatus ?? m.customStatus,
          listeningActivity: selfListeningActivity,
          gameActivity: selfGameActivity,
          activeVoiceServerId: activeVoice?.serverId ?? '',
          activeVoiceChannelId: activeVoice?.channelId ?? '',
          isMuted,
          isDeafened,
          isSharingScreen,
          isOwner: ownerAccount,
          hubRole: memberRole,
          voskPlusTier: getActiveVoskPlusTier(questState.voskPlus),
          email: authUser?.email,
          createdAt: resolvedCreatedAt,
        };
      }
      const resolvedDecoration = normalizeDecorationId(
        live?.avatarDecoration ??
          memberDecorationsMap[m.uid] ??
          m.avatarDecoration
      );
      const resolvedBanner = memberBannersMap[m.uid] ?? m.banner ?? '';
      const resolvedAboutMe =
        live?.aboutMe !== undefined
          ? live.aboutMe
          : memberAboutMeMap[m.uid] ?? m.aboutMe ?? '';
      const resolvedProfileTheme =
        live?.profileTheme ??
        memberProfileThemeMap[m.uid] ??
        m.profileTheme ??
        null;
      const updatedMs = m.updatedAt ? Date.parse(m.updatedAt) : NaN;
      const dbChangedAt = dbMemberChangeAtRef.current[m.uid] ?? 0;
      const leftAt = liveLeftAtRef.current[m.uid] ?? 0;
      const isDbSynced = membersDbSyncedUid === selfUid || dbChangedAt > 0;
      const isDbFresh =
        isDbSynced &&
        Number.isFinite(updatedMs) &&
        getServerNowMs() - updatedMs < 95_000 &&
        m.status !== 'offline';
      const leftAfterLatestDb =
        leftAt > 0 &&
        dbChangedAt <= leftAt + 500 &&
        (!Number.isFinite(updatedMs) || updatedMs <= leftAt + 2_000);
      const liveReceivedAt = live?.receivedAt ?? 0;
      // Fall back to live DB change if peer unloaded cleanly or live WS hasn't refreshed recently
      const useDbChangeOverLive =
        Boolean(live) &&
        dbChangedAt > 0 &&
        dbChangedAt > liveReceivedAt + 1_500 &&
        (m.status === 'offline' ||
          (Date.now() - liveReceivedAt > 12_000 && isDbFresh));

      if (!live || useDbChangeOverLive) {
        if (isDbFresh && (useDbChangeOverLive || !presenceSynced || !leftAfterLatestDb)) {
          const dbVoiceSrv = m.activeVoiceServerId
            ? servers.find((s) => s.id === m.activeVoiceServerId)
            : undefined;
          const dbSrvVoiceMod = dbVoiceSrv?.voiceModerations?.[m.uid];
          return {
            ...m,
            banner: resolvedBanner,
            aboutMe: resolvedAboutMe,
            profileTheme: resolvedProfileTheme,
            avatarDecoration: resolvedDecoration,
            listeningActivity: null,
            gameActivity: null,
            isMuted:
              m.isMuted ||
              Boolean(dbSrvVoiceMod?.muted) ||
              Boolean(dbSrvVoiceMod?.deafened),
            isDeafened: m.isDeafened || Boolean(dbSrvVoiceMod?.deafened),
            isOwner: ownerAccount,
            hubRole: memberRole,
            voskPlusTier: resolveRemoteVoskPlusTier(m.uid, live?.voskPlusTier),
            email: adminRec?.email,
            createdAt: resolvedCreatedAt,
          };
        }
        // User has no active WebSocket session and no fresher Postgres heartbeat -> offline & not in voice (zero ghosting)
        return {
          ...m,
          banner: resolvedBanner,
          aboutMe: resolvedAboutMe,
          profileTheme: resolvedProfileTheme,
          avatarDecoration: resolvedDecoration,
          listeningActivity: null,
          gameActivity: null,
          status: 'offline' as PresenceStatus,
          activeVoiceServerId: '',
          activeVoiceChannelId: '',
          isMuted: false,
          isDeafened: false,
          isSharingScreen: false,
          isOwner: ownerAccount,
          hubRole: memberRole,
          voskPlusTier: resolveRemoteVoskPlusTier(m.uid, null),
          email: adminRec?.email,
          createdAt: resolvedCreatedAt,
        };
      }
      const resolvedVoiceServerId = live.activeVoiceServerId;
      const resolvedVoiceChannelId = live.activeVoiceChannelId;
      const voiceSrv = resolvedVoiceServerId
        ? servers.find((s) => s.id === resolvedVoiceServerId)
        : undefined;
      const srvVoiceMod = voiceSrv?.voiceModerations?.[m.uid];
      return {
        ...m,
        banner: resolvedBanner,
        aboutMe: resolvedAboutMe,
        profileTheme: resolvedProfileTheme,
        avatarDecoration: resolvedDecoration,
        listeningActivity: live.listeningActivity ?? null,
        gameActivity: live.gameActivity ?? null,
        status: live.status,
        activeVoiceServerId: resolvedVoiceServerId,
        activeVoiceChannelId: resolvedVoiceChannelId,
        isMuted:
          live.isMuted ||
          Boolean(srvVoiceMod?.muted) ||
          Boolean(srvVoiceMod?.deafened),
        isDeafened: live.isDeafened || Boolean(srvVoiceMod?.deafened),
        isSharingScreen: live.isSharingScreen,
        isOwner: ownerAccount,
        hubRole: memberRole,
        voskPlusTier: resolveRemoteVoskPlusTier(m.uid, live.voskPlusTier),
        email: adminRec?.email,
        createdAt: resolvedCreatedAt,
      };
    });

    // Include live presence peers even before directory listMembers() catches up
    Object.values(livePresenceMap).forEach((live) => {
      if (!live?.uid || live.uid === selfUid || knownUids.has(live.uid)) {
        return;
      }
      const adminRec = adminUserByUid.get(live.uid);
      const memberRole = resolveHubRole({
        email: adminRec?.email,
        explicitRole:
          hubRolesMap[live.uid] ?? live.hubRole ?? adminRec?.hubRole,
        isOwnerFlag: Boolean(live.isOwner),
      });
      const voiceSrv = live.activeVoiceServerId
        ? servers.find((s) => s.id === live.activeVoiceServerId)
        : undefined;
      const srvVoiceMod = voiceSrv?.voiceModerations?.[live.uid];
      mapped.push({
        uid: live.uid,
        displayName: adminRec?.displayName ?? 'Member',
        username: adminRec?.username ?? 'member',
        avatar: adminRec?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
        banner: memberBannersMap[live.uid] ?? '',
        aboutMe:
          live.aboutMe !== undefined
            ? live.aboutMe
            : memberAboutMeMap[live.uid] ?? '',
        profileTheme:
          live.profileTheme ?? memberProfileThemeMap[live.uid] ?? null,
        avatarDecoration: normalizeDecorationId(
          live.avatarDecoration ?? memberDecorationsMap[live.uid]
        ),
        status: live.status,
        customStatus: adminRec?.customStatus ?? '',
        listeningActivity: live.listeningActivity ?? null,
        gameActivity: live.gameActivity ?? null,
        isDirectoryListed: true,
        activeVoiceServerId: live.activeVoiceServerId,
        activeVoiceChannelId: live.activeVoiceChannelId,
        isMuted:
          live.isMuted ||
          Boolean(srvVoiceMod?.muted) ||
          Boolean(srvVoiceMod?.deafened),
        isDeafened: live.isDeafened || Boolean(srvVoiceMod?.deafened),
        isSharingScreen: live.isSharingScreen,
        isOwner: memberRole === 'owner',
        hubRole: memberRole,
        voskPlusTier: resolveRemoteVoskPlusTier(live.uid, live.voskPlusTier),
        email: adminRec?.email,
        createdAt: adminRec?.createdAt ?? memberJoinedAtMap[live.uid],
      });
    });

    // Ensure peers discovered directly inside the active WebRTC voice room always appear
    // in the voice channel roster even if global presence lagged or missed a diff.
    if (activeVoice && voiceRoomLivePeers.length > 0) {
      const roomPeerSet = new Set(voiceRoomLivePeers);
      const presentInMapped = new Set<string>();
      for (let i = 0; i < mapped.length; i += 1) {
        const member = mapped[i];
        presentInMapped.add(member.uid);
        if (member.uid === selfUid || !roomPeerSet.has(member.uid)) continue;
        if (
          member.activeVoiceServerId !== activeVoice.serverId ||
          member.activeVoiceChannelId !== activeVoice.channelId ||
          member.status === 'offline'
        ) {
          mapped[i] = {
            ...member,
            status: member.status === 'offline' ? 'online' : member.status,
            activeVoiceServerId: activeVoice.serverId,
            activeVoiceChannelId: activeVoice.channelId,
          };
        }
      }
      roomPeerSet.forEach((peerUid) => {
        if (!peerUid || peerUid === selfUid || presentInMapped.has(peerUid)) return;
        const adminRec = adminUserByUid.get(peerUid);
        const memberRole = resolveHubRole({
          email: adminRec?.email,
          explicitRole: hubRolesMap[peerUid] ?? adminRec?.hubRole,
        });
        mapped.push({
          uid: peerUid,
          displayName: adminRec?.displayName ?? 'Member',
          username: adminRec?.username ?? 'member',
          avatar: adminRec?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
          banner: memberBannersMap[peerUid] ?? '',
          aboutMe: memberAboutMeMap[peerUid] ?? '',
          profileTheme: memberProfileThemeMap[peerUid] ?? null,
          avatarDecoration: normalizeDecorationId(memberDecorationsMap[peerUid]),
          status: 'online',
          customStatus: adminRec?.customStatus ?? '',
          listeningActivity: null,
          gameActivity: null,
          isDirectoryListed: true,
          activeVoiceServerId: activeVoice.serverId,
          activeVoiceChannelId: activeVoice.channelId,
          isMuted: false,
          isDeafened: false,
          isSharingScreen: false,
          isOwner: memberRole === 'owner',
          hubRole: memberRole,
          voskPlusTier: resolveRemoteVoskPlusTier(peerUid, null),
          email: adminRec?.email,
          createdAt: adminRec?.createdAt ?? memberJoinedAtMap[peerUid],
        });
      });
    }

    return mapped.sort(compareMembersStable);
  }, [
    members,
    servers,
    adminUserByUid,
    hubRolesMap,
    livePresenceMap,
    memberDecorationsMap,
    memberVoskPlusMap,
    memberProfileThemeMap,
    memberAboutMeMap,
    memberBannersMap,
    memberJoinedAtMap,
    presenceSynced,
    membersDbSyncedUid,
    selfUid,
    authUser?.email,
    authUser?.createdAt,
    userProfile?.banner,
    userProfile?.aboutMe,
    userProfile?.profileTheme,
    userProfile?.avatarDecoration,
    userProfile?.status,
    userProfile?.customStatus,
    userProfile?.hubRole,
    userProfile?.createdAt,
    questState.equippedDecorationId,
    questState.voskPlus,
    voiceRoomLivePeers,
    activeVoice?.serverId,
    activeVoice?.channelId,
    selfListeningActivity,
    selfGameActivity,
    activeVoice,
    isMuted,
    isDeafened,
    isSharingScreen,
  ]);

  // Persist & sync per-user local volume/mute and disabled streams
  useEffect(() => {
    try {
      const rawAudio = window.localStorage.getItem(
        `voskchat_peer_audio_${selfUid}`
      );
      const parsedAudio = rawAudio ? JSON.parse(rawAudio) : {};
      setPeerAudioPrefs(
        parsedAudio && typeof parsedAudio === 'object' ? parsedAudio : {}
      );
    } catch {
      setPeerAudioPrefs({});
    }
    try {
      const rawStreams = window.localStorage.getItem(
        `voskchat_disabled_streams_${selfUid}`
      );
      const parsedStreams = rawStreams ? JSON.parse(rawStreams) : {};
      setDisabledStreamUids(
        parsedStreams && typeof parsedStreams === 'object' ? parsedStreams : {}
      );
    } catch {
      setDisabledStreamUids({});
    }
    try {
      const rawSbVol = window.localStorage.getItem(
        `cadence_sb_volume_${selfUid}`
      );
      if (rawSbVol !== null) {
        const parsedVol = Number(rawSbVol);
        if (Number.isFinite(parsedVol)) {
          setSoundboardVolume(Math.max(0, Math.min(100, Math.round(parsedVol))));
        }
      }
      const rawSbMuteAll = window.localStorage.getItem(
        `cadence_sb_muted_all_${selfUid}`
      );
      setSoundboardMutedAll(rawSbMuteAll === 'true');
      const rawSbMutedUids = window.localStorage.getItem(
        `cadence_sb_muted_uids_${selfUid}`
      );
      const parsedSbUids = rawSbMutedUids ? JSON.parse(rawSbMutedUids) : {};
      setSoundboardMutedUids(
        parsedSbUids && typeof parsedSbUids === 'object' ? parsedSbUids : {}
      );
    } catch {
      setSoundboardMutedUids({});
    }
  }, [selfUid]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `cadence_sb_volume_${selfUid}`,
        String(soundboardVolume)
      );
      window.localStorage.setItem(
        `cadence_sb_muted_all_${selfUid}`,
        soundboardMutedAll ? 'true' : 'false'
      );
      window.localStorage.setItem(
        `cadence_sb_muted_uids_${selfUid}`,
        JSON.stringify(soundboardMutedUids)
      );
    } catch {
      // Ignore storage errors
    }
  }, [soundboardVolume, soundboardMutedAll, soundboardMutedUids, selfUid]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `voskchat_peer_audio_${selfUid}`,
        JSON.stringify(peerAudioPrefs)
      );
    } catch {
      // Ignore storage errors
    }
    voiceRtcRef.current?.setAllPeerAudioPrefs(peerAudioPrefs);
  }, [peerAudioPrefs, selfUid]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `voskchat_disabled_streams_${selfUid}`,
        JSON.stringify(disabledStreamUids)
      );
    } catch {
      // Ignore storage errors
    }
  }, [disabledStreamUids, selfUid]);

  // Keep WebRTC peer list synced immediately with live effective members
  useEffect(() => {
    if (!activeVoice || !voiceRtcRef.current) return;
    const peerUids = effectiveMembers
      .filter(
        (m) =>
          m.uid !== selfUid &&
          m.activeVoiceServerId === activeVoice.serverId &&
          m.activeVoiceChannelId === activeVoice.channelId
      )
      .map((m) => m.uid);
    voiceRtcRef.current.syncPeers(peerUids);
  }, [effectiveMembers, activeVoice, selfUid]);

  // Play crisp audio cues when another user joins or disconnects from your active voice channel
  const prevVoiceRoomKeyRef = useRef<string | null>(null);
  const prevVoicePeerSetRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const roomKey = activeVoice
      ? `${activeVoice.serverId}::${activeVoice.channelId}`
      : null;

    if (!roomKey || !presenceSynced) {
      prevVoiceRoomKeyRef.current = roomKey;
      prevVoicePeerSetRef.current = new Set();
      return;
    }

    const currentPeers = new Set(
      effectiveMembers
        .filter(
          (m) =>
            m.uid !== selfUid &&
            m.activeVoiceServerId === activeVoice?.serverId &&
            m.activeVoiceChannelId === activeVoice?.channelId
        )
        .map((m) => m.uid)
    );

    if (prevVoiceRoomKeyRef.current !== roomKey) {
      prevVoiceRoomKeyRef.current = roomKey;
      prevVoicePeerSetRef.current = currentPeers;
      return;
    }

    const prevPeers = prevVoicePeerSetRef.current;
    let someoneJoined = false;
    let someoneLeft = false;

    currentPeers.forEach((uid) => {
      if (!prevPeers.has(uid)) someoneJoined = true;
    });
    prevPeers.forEach((uid) => {
      if (!currentPeers.has(uid)) someoneLeft = true;
    });

    prevVoicePeerSetRef.current = currentPeers;

    const audioMuted = isDeafened || userProfile?.soundEnabled === false;
    if (someoneJoined) {
      playPeerJoinCue(audioMuted);
    } else if (someoneLeft) {
      playPeerLeaveCue(audioMuted);
    }
  }, [
    activeVoice?.serverId,
    activeVoice?.channelId,
    effectiveMembers,
    presenceSynced,
    selfUid,
    isDeafened,
    userProfile?.soundEnabled,
  ]);

  // Forward screen-share MediaStream updates to active WebRTC peers
  useEffect(() => {
    voiceRtcRef.current?.setLocalScreenStream(screenStream);
  }, [screenStream]);

  // If a peer is already screen-sharing when we join (or stream hasn't arrived yet), request their stream
  useEffect(() => {
    if (!activeVoice || !voiceRtcRef.current) return;
    const missingStreamPeerUids = effectiveMembers
      .filter(
        (m) =>
          m.uid !== selfUid &&
          m.activeVoiceServerId === activeVoice.serverId &&
          m.activeVoiceChannelId === activeVoice.channelId &&
          m.isSharingScreen &&
          !disabledStreamUids[m.uid] &&
          !remoteScreenStreams[m.uid] &&
          !remoteRelayFrames[m.uid]
      )
      .map((m) => m.uid);

    if (missingStreamPeerUids.length === 0) return;

    const requestMissing = () => {
      missingStreamPeerUids.forEach((uid) => {
        voiceRtcRef.current?.requestScreenShare(uid);
      });
    };

    const timer1 = window.setTimeout(requestMissing, 600);
    const timer2 = window.setTimeout(requestMissing, 2200);
    const retryInterval = window.setInterval(requestMissing, 4500);

    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.clearInterval(retryInterval);
    };
  }, [activeVoice, effectiveMembers, disabledStreamUids, remoteScreenStreams, remoteRelayFrames, selfUid]);

  // Keep streamers informed whether we are actively watching their stream (including via floating PiP)
  useEffect(() => {
    if (!activeVoice || !voiceRtcRef.current) return;
    const shareUids = new Set([
      ...Object.keys(remoteScreenStreams),
      ...Object.keys(remoteRelayFrames),
    ]);
    shareUids.forEach((uid) => {
      const watching = !disabledStreamUids[uid] && !isActiveVoiceChilling;
      voiceRtcRef.current?.setWatchingStream(uid, watching);
    });
  }, [
    activeVoice,
    remoteScreenStreams,
    remoteRelayFrames,
    disabledStreamUids,
    isActiveVoiceChilling,
  ]);

  // WebRTC Peer connection for 1-on-1 DM calls (starts once call is accepted / connected)
  useEffect(() => {
    if (!activeDmCall || activeDmCall.status !== 'connected' || !authUser) {
      dmRtcRef.current?.destroy();
      dmRtcRef.current = null;
      setDmRemoteVideoStream(null);
      return;
    }

    const dmRoom = `cadence_dm_${makeDmKey(authUser.uid, activeDmCall.peerUid)}`;
    const manager = new VoiceWebRtcManager({
      roomId: dmRoom,
      selfUid: authUser.uid,
      onRemoteVideoStream: (_peerUid, stream) => {
        setDmRemoteVideoStream(stream);
      },
      onRemoteVideoRemoved: () => {
        setDmRemoteVideoStream(null);
      },
      onRemoteSpeakingChange: () => undefined,
    });

    dmRtcRef.current = manager;
    manager.syncPeers([activeDmCall.peerUid]);
    if (dmCallStreamRef.current) {
      manager.setLocalAudioStream(dmCallStreamRef.current);
      if (activeDmCall.video) {
        manager.setLocalScreenStream(dmCallStreamRef.current);
      }
    }

    return () => {
      manager.destroy();
      if (dmRtcRef.current === manager) {
        dmRtcRef.current = null;
      }
      setDmRemoteVideoStream(null);
    };
  }, [activeDmCall?.peerUid, activeDmCall?.status, authUser?.uid]);

  useEffect(() => {
    if (!dmRtcRef.current || !activeDmCall || activeDmCall.status !== 'connected') {
      return;
    }
    dmRtcRef.current.setLocalAudioStream(dmCallStream);
    dmRtcRef.current.setLocalScreenStream(activeDmCall.video ? dmCallStream : null);
  }, [dmCallStream, activeDmCall?.video, activeDmCall?.status]);

  // Outgoing DM call ringback tone, periodic re-ring broadcast, & 35s no-answer timeout
  useEffect(() => {
    if (
      !activeDmCall ||
      activeDmCall.status !== 'ringing' ||
      activeDmCall.direction !== 'outgoing'
    ) {
      return;
    }
    const callSnapshot = activeDmCall;
    const mutedSound = userProfile?.soundEnabled === false;
    const sendRing = () => {
      presenceRef.current?.sendChatSignal({
        kind: 'dm_call_signal',
        callId: callSnapshot.callId,
        dmKey: makeDmKey(selfUid, callSnapshot.peerUid),
        fromUid: selfUid,
        toUid: callSnapshot.peerUid,
        action: 'ring',
        video: callSnapshot.video,
        fromName: userProfile?.displayName ?? authUser?.displayName ?? 'Member',
        fromUsername: userProfile?.username ?? 'member',
        fromAvatar: userProfile?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
        fromDecoration: normalizeDecorationId(
          questStateRef.current.equippedDecorationId ??
            userProfile?.avatarDecoration
        ),
      });
    };

    playOutgoingRingbackCue(mutedSound);
    const ringTimer = window.setInterval(() => {
      playOutgoingRingbackCue(mutedSound);
      sendRing();
    }, 2600);

    const timeoutTimer = window.setTimeout(() => {
      const cur = activeDmCallRef.current;
      if (!cur || cur.callId !== callSnapshot.callId || cur.status !== 'ringing') {
        return;
      }
      presenceRef.current?.sendChatSignal({
        kind: 'dm_call_signal',
        callId: cur.callId,
        dmKey: makeDmKey(selfUid, cur.peerUid),
        fromUid: selfUid,
        toUid: cur.peerUid,
        action: 'cancel',
        video: cur.video,
      });
      dmCallStreamRef.current?.getTracks().forEach((t) => t.stop());
      setDmCallStream(null);
      setActiveDmCall(null);
      playVoiceLeaveCue(mutedSound);
      setVoiceDisconnectToast({
        id: `${Date.now()}`,
        message: 'No answer from user',
      });
    }, 35_000);

    return () => {
      window.clearInterval(ringTimer);
      window.clearTimeout(timeoutTimer);
    };
  }, [
    activeDmCall?.callId,
    activeDmCall?.status,
    activeDmCall?.direction,
    selfUid,
    userProfile?.soundEnabled,
  ]);

  // Incoming DM call ringtone, tab title alert, & missed-call watchdog
  useEffect(() => {
    if (!incomingDmCall) return;
    const callSnapshot = incomingDmCall;
    const mutedSound = isDeafened || userProfile?.soundEnabled === false;
    const prevTitle = document.title;
    let titleToggle = false;

    playIncomingCallRing(mutedSound);
    document.title = `📞 ${callSnapshot.fromName} is calling...`;

    const ringInterval = window.setInterval(() => {
      playIncomingCallRing(mutedSound);
    }, 2200);

    const titleInterval = window.setInterval(() => {
      titleToggle = !titleToggle;
      document.title = titleToggle
        ? `📞 ${callSnapshot.fromName} is calling...`
        : prevTitle;
    }, 1000);

    const watchdogInterval = window.setInterval(() => {
      const latest = incomingDmCallRef.current;
      if (!latest) return;
      if (Date.now() - latest.receivedAtMs > 8500) {
        setIncomingDmCall(null);
      }
    }, 1500);

    return () => {
      window.clearInterval(ringInterval);
      window.clearInterval(titleInterval);
      window.clearInterval(watchdogInterval);
      document.title = prevTitle;
    };
  }, [incomingDmCall?.callId, isDeafened, userProfile?.soundEnabled]);
  const selfMember: MemberPresence = useMemo(() => {
    const found = effectiveMembers.find((m) => m.uid === selfUid);
    if (found) return found;
    return {
      uid: selfUid,
      displayName: userProfile?.displayName ?? authUser?.displayName ?? 'You',
      username:
        userProfile?.username ??
        suggestUsernameFromName(
          authUser?.displayName ?? 'you',
          authUser?.email
        ),
      avatar: userProfile?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
      banner: userProfile?.banner,
      aboutMe: userProfile?.aboutMe ?? '',
      profileTheme: userProfile?.profileTheme ?? null,
      avatarDecoration: normalizeDecorationId(
        questState.equippedDecorationId ?? userProfile?.avatarDecoration
      ),
      status: userProfile?.status ?? 'online',
      customStatus: userProfile?.customStatus ?? '',
      listeningActivity: selfListeningActivity,
      gameActivity: selfGameActivity,
      isDirectoryListed: true,
      activeVoiceServerId: activeVoice?.serverId ?? '',
      activeVoiceChannelId: activeVoice?.channelId ?? '',
      isMuted,
      isDeafened,
      isSharingScreen,
      isOwner: isSelfOwner,
      hubRole: selfHubRole,
      voskPlusTier: getActiveVoskPlusTier(questState.voskPlus),
      email: authUser?.email,
      createdAt:
        adminUserByUid.get(selfUid)?.createdAt ??
        memberJoinedAtMap[selfUid] ??
        userProfile?.createdAt ??
        authUser?.createdAt,
    };
  }, [
    effectiveMembers,
    selfUid,
    isSelfOwner,
    selfHubRole,
    userProfile,
    selfListeningActivity,
    selfGameActivity,
    questState.equippedDecorationId,
    questState.voskPlus,
    authUser,
    activeVoice,
    isMuted,
    isDeafened,
    isSharingScreen,
    adminUserByUid,
    memberJoinedAtMap,
  ]);

  const allMembersWithSelf = useMemo(() => {
    if (effectiveMembers.some((m) => m.uid === selfUid)) {
      return effectiveMembers;
    }
    return [selfMember, ...effectiveMembers].sort(compareMembersStable);
  }, [effectiveMembers, selfMember, selfUid]);

  const memberHubRoleMap = useMemo(() => {
    const map = new Map<string, HubRole>();
    Object.entries(hubRolesMap).forEach(([uid, role]) => {
      if (role === 'owner' || role === 'manager') {
        map.set(uid, role);
      }
    });
    allMembersWithSelf.forEach((m) => {
      if (m.hubRole === 'owner' || m.hubRole === 'manager') {
        map.set(m.uid, m.hubRole);
      } else if (m.isOwner && !map.has(m.uid)) {
        map.set(m.uid, 'owner');
      }
    });
    return map;
  }, [allMembersWithSelf, hubRolesMap]);

  useEffect(() => {
    if (!isInviteModalOpen || !authUser) return;
    const srv = servers.find((s) => s.id === activeServerId) ?? servers[0] ?? null;
    if (!srv) return;
    if (srv.ownerId !== selfUid && !isSelfPrivileged) return;
    void supabaseDb.ensureServerInvite(srv).catch((err) => {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
    });
  }, [isInviteModalOpen, authUser, servers, activeServerId, selfUid, isSelfPrivileged]);

  const dmPeers = useMemo(() => {
    const peerIds = new Set<string>();
    const lastMessageAtByPeer = new Map<string, number>();

    dmMessages.forEach((m) => {
      const peerUid = m.fromUid === selfUid ? m.toUid : m.fromUid;
      peerIds.add(peerUid);
      const prevLatest = lastMessageAtByPeer.get(peerUid) ?? 0;
      if (m.createdAtMs > prevLatest) {
        lastMessageAtByPeer.set(peerUid, m.createdAtMs);
      }
    });
    friendRelations
      .filter((r) => r.status === 'accepted')
      .forEach((r) => {
        peerIds.add(r.fromUid === selfUid ? r.toUid : r.fromUid);
      });

    return allMembersWithSelf
      .filter((m) => m.uid !== selfUid && peerIds.has(m.uid))
      .sort((a, b) => {
        const aTime = lastMessageAtByPeer.get(a.uid) ?? 0;
        const bTime = lastMessageAtByPeer.get(b.uid) ?? 0;
        if (bTime !== aTime) {
          return bTime - aTime;
        }
        const aOnline = a.status !== 'offline' ? 1 : 0;
        const bOnline = b.status !== 'offline' ? 1 : 0;
        if (bOnline !== aOnline) {
          return bOnline - aOnline;
        }
        return a.displayName.localeCompare(b.displayName);
      });
  }, [dmMessages, friendRelations, allMembersWithSelf, selfUid]);

  // Mark currently viewed channel or DM as read
  const isChatViewVisible = view === 'app' && !showAppSplash;

  useEffect(() => {
    if (!isChatViewVisible) return;

    if (
      destination.kind === 'text' ||
      (destination.kind === 'voice' && isVoiceChatOpen)
    ) {
      const chKey = `${destination.serverId}::${destination.channelId}`;
      let latestMs = 0;
      channelMessages.forEach((m) => {
        if (
          m.serverId === destination.serverId &&
          m.channelId === destination.channelId &&
          m.createdAtMs > latestMs
        ) {
          latestMs = m.createdAtMs;
        }
      });
      channelMessageStubs.forEach((s) => {
        if (
          s.serverId === destination.serverId &&
          s.channelId === destination.channelId &&
          s.createdAtMs > latestMs
        ) {
          latestMs = s.createdAtMs;
        }
      });
      if (latestMs === 0) latestMs = Date.now();
      setReadCursors((prev) => {
        if (prev.uid !== selfUid) return prev;
        if ((prev.channels[chKey] ?? 0) >= latestMs) return prev;
        return {
          ...prev,
          channels: { ...prev.channels, [chKey]: latestMs },
        };
      });
    } else if (destination.kind === 'dm') {
      const peerUid = destination.peerUid;
      const key = makeDmKey(selfUid, peerUid);
      let latestMs = 0;
      dmMessages.forEach((m) => {
        if (m.dmKey === key && m.createdAtMs > latestMs) {
          latestMs = m.createdAtMs;
        }
      });
      if (latestMs === 0) latestMs = Date.now();
      setReadCursors((prev) => {
        if (prev.uid !== selfUid) return prev;
        if ((prev.dms[peerUid] ?? 0) >= latestMs) return prev;
        return {
          ...prev,
          dms: { ...prev.dms, [peerUid]: latestMs },
        };
      });
    }
  }, [
    isChatViewVisible,
    destination,
    isVoiceChatOpen,
    channelMessages,
    channelMessageStubs,
    dmMessages,
    selfUid,
  ]);

  // Hydrate & Persist User Quests / Vcoin balance
  useEffect(() => {
    const local = loadQuestState(selfUid);
    setQuestState(local);

    if (!authReady || !authUser) {
      setQuestHydratedUid(null);
      lastRemoteQuestSnapshotRef.current = '';
      return;
    }

    const uid = authUser.uid;
    let cancelled = false;
    let retryTimer: number | null = null;

    const loadQuests = (attempt = 0) => {
      void supabaseDb
        .getUserQuestState(uid)
        .then((remote) => {
          if (cancelled) return;
          lastRemoteQuestSnapshotRef.current = JSON.stringify(remote);
          setQuestState((prev) => {
            const base =
              prev.vcoinBalance > 0 ||
              prev.lastDailyClaimAtMs > 0 ||
              (prev.ownedDecorations?.length ?? 0) > 0 ||
              (prev.ownedPets?.length ?? 0) > 0 ||
              (prev.purchaseInvoices?.length ?? 0) > 0 ||
              Boolean(prev.voskPlus)
                ? prev
                : loadQuestState(uid);
            const mergedOwned = sanitizeOwnedDecorations([
              ...(base.ownedDecorations ?? []),
              ...(remote.ownedDecorations ?? []),
            ]);
            const mergedEquipped = normalizeDecorationId(
              remote.equippedDecorationId ?? base.equippedDecorationId
            );
            const remoteOwnedPets = sanitizeOwnedPets(remote.ownedPets);
            const baseOwnedPets = sanitizeOwnedPets(base.ownedPets);
            const mergedOwnedPets = sanitizeOwnedPets([
              ...baseOwnedPets,
              ...remoteOwnedPets,
            ]);
            const remoteOwnedSet = new Set(remoteOwnedPets);
            const localOnlyActivePets = (base.activePetIds ?? []).filter(
              (id) => !remoteOwnedSet.has(id)
            );
            const mergedActivePets = sanitizeActivePets(
              [
                ...(remoteOwnedPets.length > 0
                  ? remote.activePetIds ?? []
                  : base.activePetIds ?? []),
                ...localOnlyActivePets,
              ],
              mergedOwnedPets
            );
            const mergedClaimedGifts = Array.from(
              new Set([
                ...(base.claimedGiftIds ?? []),
                ...(remote.claimedGiftIds ?? []),
                ...loadClaimedGiftIds(uid),
              ])
            ).slice(-200);
            mergedClaimedGifts.forEach((id) => claimedGiftIdsRef.current.add(id));
            saveClaimedGiftIds(uid, Array.from(claimedGiftIdsRef.current));
            const baseVoiceCount = base.voiceQuestsClaimedCount;
            const remoteVoiceCount = remote.voiceQuestsClaimedCount;
            const mergedVoiceCount = Math.max(baseVoiceCount, remoteVoiceCount);
            const mergedVoiceSeconds = Math.min(
              VOICE_HOUR_GOAL_SECONDS,
              baseVoiceCount > remoteVoiceCount
                ? base.voiceSecondsProgress
                : remoteVoiceCount > baseVoiceCount
                ? remote.voiceSecondsProgress
                : Math.max(base.voiceSecondsProgress, remote.voiceSecondsProgress)
            );

            const baseStreamCount = Math.max(0, Math.floor(base.streamQuestsClaimedCount ?? 0) || 0);
            const remoteStreamCount = Math.max(0, Math.floor(remote.streamQuestsClaimedCount ?? 0) || 0);
            const mergedStreamCount = Math.max(baseStreamCount, remoteStreamCount);
            const mergedStreamSeconds = Math.min(
              STREAM_QUEST_GOAL_SECONDS,
              baseStreamCount > remoteStreamCount
                ? Math.max(0, base.streamSecondsProgress ?? 0)
                : remoteStreamCount > baseStreamCount
                ? Math.max(0, remote.streamSecondsProgress ?? 0)
                : Math.max(
                    base.streamSecondsProgress ?? 0,
                    remote.streamSecondsProgress ?? 0
                  )
            );

            const baseTextTier = Math.max(0, Math.floor(base.textQuestTier ?? 0) || 0);
            const remoteTextTier = Math.max(0, Math.floor(remote.textQuestTier ?? 0) || 0);
            const mergedTextTier = Math.max(baseTextTier, remoteTextTier);
            const mergedTextGoal = getTextQuestGoalAndReward(mergedTextTier).goal;
            const mergedTextMessages = Math.min(
              mergedTextGoal,
              baseTextTier > remoteTextTier
                ? Math.max(0, base.textMessagesProgress ?? 0)
                : remoteTextTier > baseTextTier
                ? Math.max(0, remote.textMessagesProgress ?? 0)
                : Math.max(
                    base.textMessagesProgress ?? 0,
                    remote.textMessagesProgress ?? 0
                  )
            );

            const merged: UserQuestState = {
              vcoinBalance: Math.max(base.vcoinBalance, remote.vcoinBalance),
              lastDailyClaimAtMs: Math.max(
                base.lastDailyClaimAtMs,
                remote.lastDailyClaimAtMs
              ),
              dailyStreak: Math.max(base.dailyStreak, remote.dailyStreak),
              voiceSecondsProgress: mergedVoiceSeconds,
              voiceQuestsClaimedCount: mergedVoiceCount,
              streamSecondsProgress: mergedStreamSeconds,
              streamQuestsClaimedCount: mergedStreamCount,
              textMessagesProgress: mergedTextMessages,
              textQuestTier: mergedTextTier,
              ownedDecorations: mergedOwned,
              equippedDecorationId:
                mergedEquipped && mergedOwned.includes(mergedEquipped)
                  ? mergedEquipped
                  : null,
              ownedPets: mergedOwnedPets,
              activePetIds: mergedActivePets,
              purchaseInvoices: mergePurchaseInvoices(
                base.purchaseInvoices,
                remote.purchaseInvoices
              ),
              claimedGiftIds: mergedClaimedGifts,
              voskPlus: mergeVoskPlusSubscriptions(
                base.voskPlus,
                remote.voskPlus
              ),
            };
            saveQuestStateLocal(uid, merged);
            setPendingGifts((current) =>
              current.filter((g) => !claimedGiftIdsRef.current.has(g.id))
            );
            return merged;
          });
          setQuestHydratedUid(uid);
        })
        .catch((err) => {
          if (cancelled) return;
          if (isTransientNetworkError(err)) {
            const delayMs = Math.min(25_000, 4_000 * 2 ** Math.min(3, attempt));
            retryTimer = window.setTimeout(() => loadQuests(attempt + 1), delayMs);
          }
        });
    };

    loadQuests(0);

    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [authReady, authUser?.uid, selfUid]);

  useEffect(() => {
    saveQuestStateLocal(selfUid, questState);
    if (!authUser || questHydratedUid !== authUser.uid) return;
    const serialized = JSON.stringify(questState);
    if (serialized === lastRemoteQuestSnapshotRef.current) return;

    // Throttle background progress writes (e.g. text/voice quest counters) to save DB churn;
    // immediate actions (claims, purchases, gifts) call saveUserQuestState directly.
    const timer = window.setTimeout(() => {
      lastRemoteQuestSnapshotRef.current = serialized;
      void supabaseDb.saveUserQuestState(authUser.uid, questState).catch(() => undefined);
    }, 15_000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [questState, selfUid, authUser, questHydratedUid]);

  // Track 1-second progress for Voice Lounge Hangout & Streaming quests (strictly capped until claimed)
  useEffect(() => {
    if (!activeVoice) return;
    const timer = window.setInterval(() => {
      setQuestState((prev) => {
        const curVoice = Math.max(0, prev.voiceSecondsProgress);
        const curStream = Math.max(0, prev.streamSecondsProgress ?? 0);
        const nextVoice =
          curVoice < VOICE_HOUR_GOAL_SECONDS
            ? Math.min(VOICE_HOUR_GOAL_SECONDS, curVoice + 1)
            : curVoice;
        const nextStream =
          isSharingScreen && curStream < STREAM_QUEST_GOAL_SECONDS
            ? Math.min(STREAM_QUEST_GOAL_SECONDS, curStream + 1)
            : curStream;
        if (nextVoice === curVoice && nextStream === curStream) return prev;
        return {
          ...prev,
          voiceSecondsProgress: nextVoice,
          streamSecondsProgress: nextStream,
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeVoice?.serverId, activeVoice?.channelId, isSharingScreen]);

  const activeVoskPlusTier = useMemo(
    () => getActiveVoskPlusTier(questState.voskPlus),
    [questState.voskPlus]
  );

  // Ensure the user's active Vosk+ badge is published publicly (covers existing subscribers & claimed gifts)
  useEffect(() => {
    if (!authReady || !authUser || questHydratedUid !== authUser.uid) return;
    const uid = authUser.uid;
    const sub = sanitizeVoskPlusSubscription(questState.voskPlus);
    const activeTier = getActiveVoskPlusTier(sub);
    const activeExpiresAtMs = activeTier && sub ? sub.expiresAtMs : 0;

    if (activeTier && activeExpiresAtMs > Date.now()) {
      const syncKey = `${uid}:${activeTier}:${activeExpiresAtMs}`;
      if (lastSyncedPublicVoskPlusKeyRef.current === syncKey) return;
      lastSyncedPublicVoskPlusKeyRef.current = syncKey;
      setMemberVoskPlusMap((prev) => {
        const cur = prev[uid];
        if (cur && cur.tier === activeTier && cur.expiresAtMs === activeExpiresAtMs) {
          return prev;
        }
        return {
          ...prev,
          [uid]: { tier: activeTier, expiresAtMs: activeExpiresAtMs },
        };
      });
      void supabaseDb
        .saveUserVoskPlusBadge(uid, activeTier, activeExpiresAtMs)
        .catch(() => undefined);
      presenceRef.current?.sendChatSignal({
        kind: 'vosk_plus_update',
        uid,
        tier: activeTier,
        expiresAtMs: activeExpiresAtMs,
      });
      return;
    }

    if (memberVoskPlusMap[uid]) {
      const clearKey = `${uid}:none:0`;
      if (lastSyncedPublicVoskPlusKeyRef.current === clearKey) return;
      lastSyncedPublicVoskPlusKeyRef.current = clearKey;
      setMemberVoskPlusMap((prev) => {
        if (!prev[uid]) return prev;
        const next = { ...prev };
        delete next[uid];
        return next;
      });
      void supabaseDb.saveUserVoskPlusBadge(uid, null, 0).catch(() => undefined);
      presenceRef.current?.sendChatSignal({
        kind: 'vosk_plus_update',
        uid,
        tier: null,
        expiresAtMs: 0,
      });
    }
  }, [authReady, authUser?.uid, questHydratedUid, questState.voskPlus, memberVoskPlusMap]);

  const [savedWorldThemeId, setSavedWorldThemeId] = useState<AppWorldThemeId>(() =>
    getSavedAppWorldTheme()
  );

  const activeWorldThemeId: AppWorldThemeId = useMemo(() => {
    if (isFreeAppWorldThemeId(savedWorldThemeId)) {
      return savedWorldThemeId;
    }
    if (!activeVoskPlusTier) return 'default';
    if (isValidAppWorldThemeId(questState.voskPlus?.themeAccent)) {
      return questState.voskPlus.themeAccent;
    }
    return isValidAppWorldThemeId(savedWorldThemeId) ? savedWorldThemeId : 'default';
  }, [activeVoskPlusTier, questState.voskPlus?.themeAccent, savedWorldThemeId]);

  useEffect(() => {
    applyAppWorldTheme(activeWorldThemeId, Boolean(activeVoskPlusTier));
  }, [activeWorldThemeId, activeVoskPlusTier]);

  const questsClaimableCount = useMemo(() => {
    const dailyReady =
      questState.lastDailyClaimAtMs <= 0 ||
      Date.now() - questState.lastDailyClaimAtMs >= DAILY_CLAIM_COOLDOWN_MS;
    const voiceReady =
      questState.voiceSecondsProgress >= VOICE_HOUR_GOAL_SECONDS;
    const streamReady =
      (questState.streamSecondsProgress ?? 0) >= STREAM_QUEST_GOAL_SECONDS;
    const { goal: textGoal } = getTextQuestGoalAndReward(
      questState.textQuestTier ?? 0
    );
    const textReady = (questState.textMessagesProgress ?? 0) >= textGoal;
    return (
      (dailyReady ? 1 : 0) +
      (voiceReady ? 1 : 0) +
      (streamReady ? 1 : 0) +
      (textReady ? 1 : 0)
    );
  }, [
    questState.lastDailyClaimAtMs,
    questState.voiceSecondsProgress,
    questState.streamSecondsProgress,
    questState.textMessagesProgress,
    questState.textQuestTier,
  ]);

  const incrementTextQuestProgress = useCallback(() => {
    setQuestState((prev) => {
      const { goal } = getTextQuestGoalAndReward(prev.textQuestTier ?? 0);
      const cur = Math.max(0, Math.floor(prev.textMessagesProgress ?? 0) || 0);
      if (cur >= goal) return prev;
      return {
        ...prev,
        textMessagesProgress: Math.min(goal, cur + 1),
      };
    });
  }, []);

  const handleClaimDailyQuest = () => {
    const now = Date.now();
    const cur = questStateRef.current;
    const ready =
      cur.lastDailyClaimAtMs <= 0 ||
      now - cur.lastDailyClaimAtMs >= DAILY_CLAIM_COOLDOWN_MS;
    if (!ready) return;

    const withinStreakWindow =
      cur.lastDailyClaimAtMs > 0 &&
      now - cur.lastDailyClaimAtMs <= DAILY_CLAIM_COOLDOWN_MS * 2;
    const rewardAmount = getVcoinWithMultiplier(
      DAILY_CLAIM_REWARD_VCOIN,
      getActiveVoskPlusTier(cur.voskPlus)
    );
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: cur.vcoinBalance + rewardAmount,
      lastDailyClaimAtMs: now,
      dailyStreak: withinStreakWindow ? cur.dailyStreak + 1 : 1,
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined);
    }
    playQuestClaimCue(isDeafened || userProfile?.soundEnabled === false);
  };

  const handleClaimVoiceHourQuest = () => {
    const cur = questStateRef.current;
    if (cur.voiceSecondsProgress < VOICE_HOUR_GOAL_SECONDS) return;
    const rewardAmount = getVcoinWithMultiplier(
      VOICE_HOUR_REWARD_VCOIN,
      getActiveVoskPlusTier(cur.voskPlus)
    );
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: cur.vcoinBalance + rewardAmount,
      voiceSecondsProgress: 0,
      voiceQuestsClaimedCount: cur.voiceQuestsClaimedCount + 1,
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined);
    }
    playQuestClaimCue(isDeafened || userProfile?.soundEnabled === false);
  };

  const handleClaimStreamQuest = () => {
    const cur = questStateRef.current;
    if ((cur.streamSecondsProgress ?? 0) < STREAM_QUEST_GOAL_SECONDS) return;
    const rewardAmount = getVcoinWithMultiplier(
      STREAM_QUEST_REWARD_VCOIN,
      getActiveVoskPlusTier(cur.voskPlus)
    );
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: cur.vcoinBalance + rewardAmount,
      streamSecondsProgress: 0,
      streamQuestsClaimedCount:
        Math.max(0, Math.floor(cur.streamQuestsClaimedCount ?? 0) || 0) + 1,
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined);
    }
    playQuestClaimCue(isDeafened || userProfile?.soundEnabled === false);
  };

  const handleClaimTextQuest = () => {
    const cur = questStateRef.current;
    const curTier = Math.max(0, Math.floor(cur.textQuestTier ?? 0) || 0);
    const { goal, reward } = getTextQuestGoalAndReward(curTier);
    if ((cur.textMessagesProgress ?? 0) < goal) return;
    const rewardAmount = getVcoinWithMultiplier(
      reward,
      getActiveVoskPlusTier(cur.voskPlus)
    );
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: cur.vcoinBalance + rewardAmount,
      textMessagesProgress: 0,
      textQuestTier: curTier + 1,
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined);
    }
    playQuestClaimCue(isDeafened || userProfile?.soundEnabled === false);
  };

  // Poll pending Vcoin gifts from Supabase
  useEffect(() => {
    const seededIds = new Set([
      ...loadClaimedGiftIds(selfUid),
      ...(questStateRef.current.claimedGiftIds ?? []),
    ]);
    claimedGiftIdsRef.current = seededIds;
    if (!authReady || !authUser) {
      setPendingGifts([]);
      setIsGiftModalOpen(false);
      autoOpenedGiftBatchRef.current = false;
      return;
    }

    const uid = authUser.uid;
    let cancelled = false;

    const refreshPendingGifts = () => {
      void supabaseDb
        .listPendingVcoinGifts(uid)
        .then((gifts) => {
          if (cancelled) return;
          const knownClaimed = new Set([
            ...Array.from(claimedGiftIdsRef.current),
            ...(questStateRef.current.claimedGiftIds ?? []),
          ]);
          const unclaimed: UserVcoinGift[] = [];
          gifts.forEach((g) => {
            if (knownClaimed.has(g.id)) {
              // Backfill durable Supabase claim receipt if only cached locally/in quest state
              void supabaseDb.claimVcoinGift(uid, g.id).catch(() => undefined);
            } else {
              unclaimed.push(g);
            }
          });
          setPendingGifts(unclaimed);
          if (unclaimed.length > 0 && !autoOpenedGiftBatchRef.current) {
            autoOpenedGiftBatchRef.current = true;
            setIsGiftModalOpen(true);
            playGiftReceiveCue(
              isDeafened || userProfile?.soundEnabled === false
            );
          }
        })
        .catch(() => undefined);
    };

    refreshGiftsFnRef.current = refreshPendingGifts;
    refreshPendingGifts();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshPendingGifts();
      }
    }, 300_000);

    return () => {
      cancelled = true;
      refreshGiftsFnRef.current = null;
      window.clearInterval(timer);
    };
  }, [authReady, authUser?.uid, selfUid]);

  const handleClaimVcoinGift = async (gift: UserVcoinGift) => {
    if (claimedGiftIdsRef.current.has(gift.id)) return;
    claimedGiftIdsRef.current.add(gift.id);
    const nextClaimedIds = Array.from(claimedGiftIdsRef.current).slice(-200);
    saveClaimedGiftIds(selfUid, nextClaimedIds);
    setPendingGifts((prev) => prev.filter((g) => g.id !== gift.id));

    const cur = questStateRef.current;
    const mergedClaimedIds = Array.from(
      new Set([...(cur.claimedGiftIds ?? []), ...nextClaimedIds, gift.id])
    ).slice(-200);
    const decoId =
      gift.giftKind === 'decoration'
        ? normalizeDecorationId(gift.decorationId)
        : null;

    if (decoId) {
      const owned = sanitizeOwnedDecorations(cur.ownedDecorations);
      const alreadyOwned = owned.includes(decoId);
      const nextOwned = alreadyOwned ? owned : [...owned, decoId];
      const nextState: UserQuestState = {
        ...cur,
        vcoinBalance: alreadyOwned
          ? cur.vcoinBalance + Math.max(0, Math.floor(gift.amount))
          : cur.vcoinBalance,
        ownedDecorations: nextOwned,
        equippedDecorationId: decoId,
        claimedGiftIds: mergedClaimedIds,
      };

      setQuestState(nextState);
      saveQuestStateLocal(selfUid, nextState);
      setUserProfile((prev) =>
        prev ? { ...prev, avatarDecoration: decoId } : prev
      );
      setMemberDecorationsMap((prev) => ({ ...prev, [selfUid]: decoId }));

      if (authUser) {
        lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
        await Promise.all([
          supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined),
          supabaseDb
            .saveUserAvatarDecoration(authUser.uid, decoId)
            .catch(() => undefined),
          supabaseDb.claimVcoinGift(authUser.uid, gift.id).catch(() => undefined),
        ]);
      }

      presenceRef.current?.sendChatSignal({
        kind: 'avatar_decoration_update',
        uid: selfUid,
        decorationId: decoId,
      });
      playGiftClaimCue(isDeafened || userProfile?.soundEnabled === false);
      return;
    }

    if (gift.giftKind === 'voskplus') {
      const giftedTier: VoskPlusTier =
        gift.voskPlusTier === 'basic' ? 'basic' : 'plus';
      const giftedBilling: VoskPlusBilling =
        gift.voskPlusBilling === 'yearly' ? 'yearly' : 'monthly';
      const nowMs = Date.now();
      const durationMs = getVoskPlusDurationMs(giftedBilling);
      const existing = sanitizeVoskPlusSubscription(cur.voskPlus);
      const isExistingActive = Boolean(existing && existing.expiresAtMs > nowMs);
      const baseExpiryMs = isExistingActive && existing ? existing.expiresAtMs : nowMs;
      const nextTier: VoskPlusTier =
        isExistingActive && existing?.tier === 'plus' ? 'plus' : giftedTier;
      const nextSubscription: VoskPlusSubscription = {
        tier: nextTier,
        billing: giftedBilling,
        startedAtMs:
          isExistingActive && existing ? existing.startedAtMs : nowMs,
        expiresAtMs: baseExpiryMs + durationMs,
        ...(existing?.themeAccent ? { themeAccent: existing.themeAccent } : {}),
      };
      const nextState: UserQuestState = {
        ...cur,
        voskPlus: nextSubscription,
        claimedGiftIds: mergedClaimedIds,
      };
      setQuestState(nextState);
      saveQuestStateLocal(selfUid, nextState);
      setMemberVoskPlusMap((prev) => ({
        ...prev,
        [selfUid]: {
          tier: nextSubscription.tier,
          expiresAtMs: nextSubscription.expiresAtMs,
        },
      }));
      pushSelfLiveTrack({ voskPlusTier: nextSubscription.tier });
      if (authUser) {
        lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
        lastSyncedPublicVoskPlusKeyRef.current = `${authUser.uid}:${nextSubscription.tier}:${nextSubscription.expiresAtMs}`;
        await Promise.all([
          supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined),
          supabaseDb.claimVcoinGift(authUser.uid, gift.id).catch(() => undefined),
          supabaseDb
            .saveUserVoskPlusBadge(
              authUser.uid,
              nextSubscription.tier,
              nextSubscription.expiresAtMs
            )
            .catch(() => undefined),
        ]);
      }
      presenceRef.current?.sendChatSignal({
        kind: 'vosk_plus_update',
        uid: selfUid,
        tier: nextSubscription.tier,
        expiresAtMs: nextSubscription.expiresAtMs,
      });
      playGiftClaimCue(isDeafened || userProfile?.soundEnabled === false);
      return;
    }

    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: cur.vcoinBalance + Math.max(0, Math.floor(gift.amount)),
      claimedGiftIds: mergedClaimedIds,
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      await Promise.all([
        supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined),
        supabaseDb.claimVcoinGift(authUser.uid, gift.id).catch(() => undefined),
      ]);
    }
    playGiftClaimCue(isDeafened || userProfile?.soundEnabled === false);
  };

  const handleSendVcoinGift = async (
    targetUid: string,
    amount: number,
    note?: string
  ) => {
    const cleanAmount = Math.max(1, Math.floor(amount));
    const gift: UserVcoinGift = {
      id: `gift-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromUid: selfUid,
      fromName: selfMember.displayName,
      fromAvatar: selfMember.avatar,
      toUid: targetUid,
      amount: cleanAmount,
      note: note?.trim() || undefined,
      createdAtMs: Date.now(),
    };

    if (authUser) {
      await supabaseDb.sendVcoinGift(gift);
    }

    presenceRef.current?.sendChatSignal({
      kind: 'vcoin_gift',
      gift,
    });

    if (targetUid === selfUid && !claimedGiftIdsRef.current.has(gift.id)) {
      setPendingGifts((prev) =>
        prev.some((x) => x.id === gift.id) ? prev : [...prev, gift]
      );
      setIsGiftModalOpen(true);
    }
  };

  const handleSendDmVcoinGift = async (
    recipient: MemberPresence,
    amount: number,
    note?: string
  ) => {
    const cleanAmount = Math.max(1, Math.floor(amount));
    const cur = questStateRef.current;
    if (cleanAmount > cur.vcoinBalance) {
      throw new Error(
        `You only have ${cur.vcoinBalance.toLocaleString()} Vcoin available.`
      );
    }

    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: Math.max(0, cur.vcoinBalance - cleanAmount),
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined);
    }

    const gift: UserVcoinGift = {
      id: `gift-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromUid: selfUid,
      fromName: selfMember.displayName,
      fromAvatar: selfMember.avatar,
      toUid: recipient.uid,
      amount: cleanAmount,
      note: note?.trim() || undefined,
      createdAtMs: Date.now(),
    };

    if (authUser) {
      await supabaseDb.sendVcoinGift(gift);
    }

    presenceRef.current?.sendChatSignal({
      kind: 'vcoin_gift',
      gift,
    });

    if (recipient.uid === selfUid && !claimedGiftIdsRef.current.has(gift.id)) {
      setPendingGifts((prev) =>
        prev.some((x) => x.id === gift.id) ? prev : [...prev, gift]
      );
      setIsGiftModalOpen(true);
    }

    const receiptPayload = encodeRichMessage({
      replyTo: null,
      giftReceipt: {
        id: gift.id,
        amount: cleanAmount,
        toName: recipient.displayName,
        note: gift.note,
      },
      body: '',
    });
    handleSendDm(recipient.uid, receiptPayload);
    playGiftSendCue(isDeafened || userProfile?.soundEnabled === false);
  };

  const handleGiftDecoration = async (
    item: AvatarDecorationItem,
    recipient: MemberPresence,
    note?: string
  ): Promise<PurchaseInvoice | null> => {
    const cur = questStateRef.current;
    if (cur.vcoinBalance < item.price) {
      throw new Error(
        `You need ${(item.price - cur.vcoinBalance).toLocaleString()} more Vcoin to gift ${item.name}.`
      );
    }

    const nowMs = Date.now();
    const invoice: PurchaseInvoice = {
      invoiceId: `INV-GFT-${nowMs.toString(36).toUpperCase().slice(-4)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      itemId: item.id,
      itemName: `${item.name} (Gift for ${recipient.displayName})`,
      itemCategory: item.category,
      price: item.price,
      currency: 'Vcoin',
      purchasedAtMs: nowMs,
      accentColor: item.accentColor,
    };

    const nextInvoices = sanitizePurchaseInvoices([
      invoice,
      ...(cur.purchaseInvoices ?? []),
    ]);
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: Math.max(0, cur.vcoinBalance - item.price),
      purchaseInvoices: nextInvoices,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb
        .saveUserQuestState(authUser.uid, nextState)
        .catch(() => undefined);
    }

    const gift: UserVcoinGift = {
      id: `gift-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      fromUid: selfUid,
      fromName: selfMember.displayName,
      fromAvatar: selfMember.avatar,
      toUid: recipient.uid,
      amount: item.price,
      giftKind: 'decoration',
      decorationId: item.id,
      decorationName: item.name,
      decorationCategory: item.category,
      decorationAccentColor: item.accentColor,
      note: note?.trim() || undefined,
      createdAtMs: nowMs,
    };

    if (authUser) {
      await supabaseDb.sendVcoinGift(gift);
    }

    presenceRef.current?.sendChatSignal({
      kind: 'vcoin_gift',
      gift,
    });

    if (recipient.uid === selfUid && !claimedGiftIdsRef.current.has(gift.id)) {
      setPendingGifts((prev) =>
        prev.some((x) => x.id === gift.id) ? prev : [...prev, gift]
      );
      setIsGiftModalOpen(true);
    }

    const receiptPayload = encodeRichMessage({
      replyTo: null,
      giftReceipt: {
        id: gift.id,
        amount: item.price,
        toName: recipient.displayName,
        giftKind: 'decoration',
        decorationId: item.id,
        decorationName: item.name,
        note: gift.note,
      },
      body: '',
    });
    handleSendDm(recipient.uid, receiptPayload);
    playGiftSendCue(isDeafened || userProfile?.soundEnabled === false);
    return invoice;
  };

  const handleBuyDecoration = async (
    item: AvatarDecorationItem
  ): Promise<PurchaseInvoice | null> => {
    const cur = questStateRef.current;
    const owned = sanitizeOwnedDecorations(cur.ownedDecorations);
    if (owned.includes(item.id)) return null;
    if (cur.vcoinBalance < item.price) {
      throw new Error(
        `You need ${(item.price - cur.vcoinBalance).toLocaleString()} more Vcoin to unlock ${item.name}.`
      );
    }

    const nowMs = Date.now();
    const invoice: PurchaseInvoice = {
      invoiceId: `INV-VSK-${nowMs.toString(36).toUpperCase().slice(-4)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      itemId: item.id,
      itemName: item.name,
      itemCategory: item.category,
      price: item.price,
      currency: 'Vcoin',
      purchasedAtMs: nowMs,
      accentColor: item.accentColor,
    };

    const nextOwned = [...owned, item.id];
    const nextInvoices = sanitizePurchaseInvoices([
      invoice,
      ...(cur.purchaseInvoices ?? []),
    ]);
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: Math.max(0, cur.vcoinBalance - item.price),
      ownedDecorations: nextOwned,
      equippedDecorationId: item.id,
      purchaseInvoices: nextInvoices,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    setUserProfile((prev) =>
      prev ? { ...prev, avatarDecoration: item.id } : prev
    );
    setMemberDecorationsMap((prev) => ({ ...prev, [selfUid]: item.id }));

    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      await Promise.all([
        supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined),
        supabaseDb
          .saveUserAvatarDecoration(authUser.uid, item.id)
          .catch(() => undefined),
      ]);
    }

    presenceRef.current?.sendChatSignal({
      kind: 'avatar_decoration_update',
      uid: selfUid,
      decorationId: item.id,
    });
    playShopPurchaseCue(isDeafened || userProfile?.soundEnabled === false);
    return invoice;
  };

  const handleSubscribeVoskPlus = async (
    tier: VoskPlusTier,
    billing: VoskPlusBilling
  ): Promise<PurchaseInvoice | null> => {
    const cur = questStateRef.current;
    const plan = VOSK_PLUS_PLANS[tier];
    const nowMs = Date.now();
    const upgradeInfo = getVoskPlusUpgradePrice(cur.voskPlus, tier, billing, nowMs);
    if (upgradeInfo.isAlreadyCovered) {
      const currentTier = getActiveVoskPlusTier(cur.voskPlus, nowMs);
      throw new Error(
        `You already have an active ${
          currentTier === 'plus' ? 'Vosk+' : 'Vosk+ Core'
        } membership.`
      );
    }

    const price = upgradeInfo.price;
    if (cur.vcoinBalance < price) {
      throw new Error(
        `You need ${(price - cur.vcoinBalance).toLocaleString()} more Vcoin for ${plan.name}.`
      );
    }

    const durationMs = getVoskPlusDurationMs(billing);
    const existing = sanitizeVoskPlusSubscription(cur.voskPlus);
    const isExistingActive = Boolean(existing && existing.expiresAtMs > nowMs);
    const nextExpiryMs =
      upgradeInfo.isUpgrade && isExistingActive && existing
        ? Math.max(existing.expiresAtMs, nowMs + durationMs)
        : nowMs + durationMs;

    const nextSubscription: VoskPlusSubscription = {
      tier,
      billing,
      startedAtMs: isExistingActive && existing ? existing.startedAtMs : nowMs,
      expiresAtMs: nextExpiryMs,
      ...(existing?.themeAccent ? { themeAccent: existing.themeAccent } : {}),
    };

    const billingLabel = billing === 'yearly' ? 'Yearly' : 'Monthly';
    const invoice: PurchaseInvoice = {
      invoiceId: `INV-VPL-${nowMs.toString(36).toUpperCase().slice(-4)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      itemId: `voskplus_${tier}_${billing}`,
      itemName: upgradeInfo.isUpgrade
        ? `${plan.name} Upgrade (${billingLabel})`
        : `${plan.name} (${billingLabel})`,
      itemCategory: 'Membership',
      price,
      currency: 'Vcoin',
      purchasedAtMs: nowMs,
      accentColor: plan.accentColor,
    };

    const nextInvoices = sanitizePurchaseInvoices([
      invoice,
      ...(cur.purchaseInvoices ?? []),
    ]);
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: Math.max(0, cur.vcoinBalance - price),
      voskPlus: nextSubscription,
      purchaseInvoices: nextInvoices,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    setMemberVoskPlusMap((prev) => ({
      ...prev,
      [selfUid]: {
        tier: nextSubscription.tier,
        expiresAtMs: nextSubscription.expiresAtMs,
      },
    }));
    pushSelfLiveTrack({ voskPlusTier: nextSubscription.tier });
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      lastSyncedPublicVoskPlusKeyRef.current = `${authUser.uid}:${nextSubscription.tier}:${nextSubscription.expiresAtMs}`;
      await Promise.all([
        supabaseDb
          .saveUserQuestState(authUser.uid, nextState)
          .catch(() => undefined),
        supabaseDb
          .saveUserVoskPlusBadge(
            authUser.uid,
            nextSubscription.tier,
            nextSubscription.expiresAtMs
          )
          .catch(() => undefined),
      ]);
    }
    presenceRef.current?.sendChatSignal({
      kind: 'vosk_plus_update',
      uid: selfUid,
      tier: nextSubscription.tier,
      expiresAtMs: nextSubscription.expiresAtMs,
    });

    playShopPurchaseCue(isDeafened || userProfile?.soundEnabled === false);
    return invoice;
  };

  const handleGiftVoskPlus = async (
    tier: VoskPlusTier,
    billing: VoskPlusBilling,
    recipient: MemberPresence,
    note?: string
  ): Promise<PurchaseInvoice | null> => {
    const cur = questStateRef.current;
    const plan = VOSK_PLUS_PLANS[tier];
    const price = getVoskPlusPrice(tier, billing);
    if (cur.vcoinBalance < price) {
      throw new Error(
        `You need ${(price - cur.vcoinBalance).toLocaleString()} more Vcoin to gift ${plan.name}.`
      );
    }

    const nowMs = Date.now();
    const billingLabel = billing === 'yearly' ? 'Yearly' : 'Monthly';
    const invoice: PurchaseInvoice = {
      invoiceId: `INV-VPG-${nowMs.toString(36).toUpperCase().slice(-4)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      itemId: `voskplus_gift_${tier}_${billing}`,
      itemName: `${plan.name} ${billingLabel} (Gift for ${recipient.displayName})`,
      itemCategory: 'Membership Gift',
      price,
      currency: 'Vcoin',
      purchasedAtMs: nowMs,
      accentColor: plan.accentColor,
    };

    const nextInvoices = sanitizePurchaseInvoices([
      invoice,
      ...(cur.purchaseInvoices ?? []),
    ]);
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: Math.max(0, cur.vcoinBalance - price),
      purchaseInvoices: nextInvoices,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      void supabaseDb
        .saveUserQuestState(authUser.uid, nextState)
        .catch(() => undefined);
    }

    const gift: UserVcoinGift = {
      id: `gift-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      fromUid: selfUid,
      fromName: selfMember.displayName,
      fromAvatar: selfMember.avatar,
      toUid: recipient.uid,
      amount: price,
      giftKind: 'voskplus',
      voskPlusTier: tier,
      voskPlusBilling: billing,
      note: note?.trim() || undefined,
      createdAtMs: nowMs,
    };

    if (authUser) {
      await supabaseDb.sendVcoinGift(gift);
    }

    presenceRef.current?.sendChatSignal({
      kind: 'vcoin_gift',
      gift,
    });

    if (recipient.uid === selfUid && !claimedGiftIdsRef.current.has(gift.id)) {
      setPendingGifts((prev) =>
        prev.some((x) => x.id === gift.id) ? prev : [...prev, gift]
      );
      setIsGiftModalOpen(true);
    }

    const receiptPayload = encodeRichMessage({
      replyTo: null,
      giftReceipt: {
        id: gift.id,
        amount: price,
        toName: recipient.displayName,
        giftKind: 'voskplus',
        voskPlusTier: tier,
        voskPlusBilling: billing,
        note: gift.note,
      },
      body: '',
    });
    handleSendDm(recipient.uid, receiptPayload);
    playGiftSendCue(isDeafened || userProfile?.soundEnabled === false);
    return invoice;
  };

  const handleApplyVoskTheme = (
    preset: VoskPlusThemePreset,
    preserveMode: boolean = false
  ) => {
    const cur = questStateRef.current;
    const activeTier = getActiveVoskPlusTier(cur.voskPlus);
    if (preset.requiresVoskPlus && !activeTier) {
      return;
    }

    const appliedThemeId = applyAppWorldTheme(preset.id, Boolean(activeTier));
    setSavedWorldThemeId(appliedThemeId);
    if (!preserveMode) {
      const nextProfileTheme = modeToProfileTheme(preset.mode);
      setThemeMode(preset.mode);
      setUserProfile((prev) =>
        prev ? { ...prev, theme: nextProfileTheme } : prev
      );
      if (authUser && userProfile) {
        void supabaseDb
          .updateUserFields(authUser.uid, { theme: nextProfileTheme })
          .catch(() => undefined);
      }
    }
    if (cur.voskPlus) {
      const nextState: UserQuestState = {
        ...cur,
        voskPlus: {
          ...cur.voskPlus,
          themeAccent: appliedThemeId,
        },
      };
      setQuestState(nextState);
      saveQuestStateLocal(selfUid, nextState);
      if (authUser) {
        lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
        void supabaseDb
          .saveUserQuestState(authUser.uid, nextState)
          .catch(() => undefined);
      }
    }
  };

  const handleEquipDecoration = async (decorationId: string | null) => {
    const cur = questStateRef.current;
    const owned = sanitizeOwnedDecorations(cur.ownedDecorations);
    const normalized = normalizeDecorationId(decorationId);
    if (normalized && !owned.includes(normalized)) return;

    const nextState: UserQuestState = {
      ...cur,
      ownedDecorations: owned,
      equippedDecorationId: normalized,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    setUserProfile((prev) =>
      prev ? { ...prev, avatarDecoration: normalized } : prev
    );
    setMemberDecorationsMap((prev) => {
      const next = { ...prev };
      if (normalized) {
        next[selfUid] = normalized;
      } else {
        delete next[selfUid];
      }
      return next;
    });

    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      await Promise.all([
        supabaseDb.saveUserQuestState(authUser.uid, nextState).catch(() => undefined),
        supabaseDb
          .saveUserAvatarDecoration(authUser.uid, normalized)
          .catch(() => undefined),
      ]);
    }

    pushSelfLiveTrack({ avatarDecoration: normalized });
    presenceRef.current?.sendChatSignal({
      kind: 'avatar_decoration_update',
      uid: selfUid,
      decorationId: normalized,
    });
  };

  const handleBuyScreenBuddy = async (
    buddy: ScreenBuddyItem
  ): Promise<PurchaseInvoice | null> => {
    const cur = questStateRef.current;
    const ownedPets = sanitizeOwnedPets(cur.ownedPets);
    if (ownedPets.includes(buddy.id)) return null;
    if (cur.vcoinBalance < buddy.price) {
      throw new Error(
        `You need ${(buddy.price - cur.vcoinBalance).toLocaleString()} more Vcoin to unlock ${buddy.name}.`
      );
    }

    const nowMs = Date.now();
    const invoice: PurchaseInvoice = {
      invoiceId: `INV-PET-${nowMs.toString(36).toUpperCase().slice(-4)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      itemId: buddy.id,
      itemName: `${buddy.name} (Screen Buddy)`,
      itemCategory: buddy.category,
      price: buddy.price,
      currency: 'Vcoin',
      purchasedAtMs: nowMs,
      accentColor: buddy.accentColor,
    };

    const nextOwnedPets = sanitizeOwnedPets([...ownedPets, buddy.id]);
    const currentActiveAfterOwn = sanitizeActivePets(
      cur.activePetIds,
      nextOwnedPets
    );
    const nextActivePets =
      currentActiveAfterOwn.length < MAX_ACTIVE_SCREEN_BUDDIES
        ? sanitizeActivePets([buddy.id, ...currentActiveAfterOwn], nextOwnedPets)
        : currentActiveAfterOwn;
    const nextInvoices = sanitizePurchaseInvoices([
      invoice,
      ...(cur.purchaseInvoices ?? []),
    ]);
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: Math.max(0, cur.vcoinBalance - buddy.price),
      ownedPets: nextOwnedPets,
      activePetIds: nextActivePets,
      purchaseInvoices: nextInvoices,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      await supabaseDb
        .saveUserQuestState(authUser.uid, nextState)
        .catch(() => undefined);
    }
    playShopPurchaseCue(isDeafened || userProfile?.soundEnabled === false);
    return invoice;
  };

  const handleToggleScreenBuddy = async (buddyId: string) => {
    const cur = questStateRef.current;
    const ownedPets = sanitizeOwnedPets(cur.ownedPets);
    if (!ownedPets.includes(buddyId)) return;
    const currentActive = sanitizeActivePets(cur.activePetIds, ownedPets);
    const isActive = currentActive.includes(buddyId);
    if (!isActive && currentActive.length >= MAX_ACTIVE_SCREEN_BUDDIES) {
      return;
    }
    const nextActive = isActive
      ? currentActive.filter((id) => id !== buddyId)
      : sanitizeActivePets([buddyId, ...currentActive], ownedPets);

    const nextState: UserQuestState = {
      ...cur,
      ownedPets,
      activePetIds: nextActive,
    };

    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      await supabaseDb
        .saveUserQuestState(authUser.uid, nextState)
        .catch(() => undefined);
    }
  };

  const handleRootOwnerAddVcoin = async (amount: number) => {
    if (!isOwnerEmail(authUser?.email)) return;
    const cleanAmount = Math.max(1, Math.floor(amount));
    const cur = questStateRef.current;
    const nextState: UserQuestState = {
      ...cur,
      vcoinBalance: cur.vcoinBalance + cleanAmount,
    };
    setQuestState(nextState);
    saveQuestStateLocal(selfUid, nextState);
    if (authUser) {
      lastRemoteQuestSnapshotRef.current = JSON.stringify(nextState);
      await supabaseDb
        .saveUserQuestState(authUser.uid, nextState)
        .catch(() => undefined);
    }
    playAdminGrantCue(isDeafened || userProfile?.soundEnabled === false);
  };

  const handleSetSummonedVoiceBot = (
    serverId: string,
    channelId: string,
    botKind: MusicChannelKind | null
  ) => {
    const voiceKey = `${serverId}::${channelId}`;
    if (botKind) {
      setBotDismissedAtByKey((prev) => {
        if (!(voiceKey in prev)) return prev;
        const next = { ...prev };
        delete next[voiceKey];
        return next;
      });
    } else {
      setBotDismissedAtByKey((prev) => ({
        ...prev,
        [voiceKey]: Date.now(),
      }));
    }
    setSummonedBotByVoiceKey((prev) => {
      const next = { ...prev };
      if (botKind) {
        next[voiceKey] = botKind;
      } else {
        delete next[voiceKey];
      }
      return next;
    });
    if (!botKind) {
      presenceRef.current?.clearSummonedBotInCache(serverId, channelId);
      setLivePresenceMap((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [uid, entry] of Object.entries(prev)) {
          if (
            entry.summonedBot &&
            entry.summonedBot.serverId === serverId &&
            entry.summonedBot.channelId === channelId
          ) {
            changed = true;
            next[uid] = { ...entry, summonedBot: null };
          } else {
            next[uid] = entry;
          }
        }
        return changed ? next : prev;
      });
    }

    if (
      activeVoice &&
      activeVoice.serverId === serverId &&
      activeVoice.channelId === channelId
    ) {
      if (botKind) {
        lofiPlayer.start(MUSIC_STATION_BY_KIND[botKind].id);
        lofiPlayer.setMuted(isDeafened);
      } else {
        lofiPlayer.stop();
      }
      if (authUser) {
        const nextPayload: LivePresenceState = {
          uid: authUser.uid,
          activeVoiceServerId: activeVoice.serverId,
          activeVoiceChannelId: activeVoice.channelId,
          isMuted,
          isDeafened,
          isSharingScreen,
          status: userProfile?.status ?? 'online',
          isOwner: isSelfOwner,
          hubRole: selfHubRole,
          voskPlusTier: getActiveVoskPlusTier(questStateRef.current.voskPlus),
          avatarDecoration: normalizeDecorationId(
            questState.equippedDecorationId ?? userProfile?.avatarDecoration
          ),
          summonedBot: botKind
            ? {
                serverId: activeVoice.serverId,
                channelId: activeVoice.channelId,
                botKind,
              }
            : null,
        };
        lastTrackedEffectKeyRef.current = JSON.stringify(nextPayload);
        presenceRef.current?.updateTrack(nextPayload);
      }
    }

    presenceRef.current?.sendChatSignal({
      kind: 'voice_bot_summon',
      serverId,
      channelId,
      botKind,
      summonedByName: selfMember.displayName,
    });
  };

  const handleExecuteSlashBotCommand = (
    _serverId: string,
    action: 'play' | 'join' | 'leave',
    botKind?: MusicChannelKind,
    query?: string
  ): string | null => {
    if (!activeVoice) {
      return `Join a voice channel first, then run /${action}.`;
    }
    const targetSrv = servers.find((s) => s.id === activeVoice.serverId);
    const targetVc = targetSrv?.voiceChannels.find(
      (v) => v.id === activeVoice.channelId
    );
    const isPermanentMusicRoom =
      activeVoice.serverId === DEFAULT_COMMUNITY_SERVER.id &&
      isChillingChannel(targetVc ?? { id: activeVoice.channelId });

    if (isPermanentMusicRoom) {
      return action === 'leave'
        ? 'Permanent 24/7 bots stay in dedicated Music channels.'
        : 'You are already in a 24/7 Music channel! Join a regular voice room like General to summon bots.';
    }

    if (action === 'play' || action === 'join') {
      const q = (query ?? '').trim().toLowerCase();
      let matchedKind: MusicChannelKind | undefined;
      if (q.includes('hip') || q.includes('rap') || q.includes('rnb') || q.includes('2000')) {
        matchedKind = 'hiphop';
      } else if (q.includes('rock') || q.includes('hard')) {
        matchedKind = 'rock';
      } else if (q.includes('pop') || q.includes('mix')) {
        matchedKind = 'pop';
      } else if (q.includes('metal') || q.includes('80s')) {
        matchedKind = 'metal';
      } else if (q.includes('lofi') || q.includes('chill')) {
        matchedKind = 'lofi';
      }

      const chosenKind: MusicChannelKind =
        matchedKind ?? botKind ?? activeVoiceSummonedBot ?? 'lofi';
      handleSetSummonedVoiceBot(
        activeVoice.serverId,
        activeVoice.channelId,
        chosenKind
      );
      if (action === 'play') {
        lofiPlayer.start(MUSIC_STATION_BY_KIND[chosenKind].id);
        lofiPlayer.setMuted(isDeafened);
      }
      return null;
    }

    handleSetSummonedVoiceBot(activeVoice.serverId, activeVoice.channelId, null);
    return null;
  };

  useEffect(() => {
    if (Object.keys(typingByKey).length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypingByKey((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [scopeKey, users] of Object.entries(prev)) {
          const filtered: typeof users = {};
          let keptCount = 0;
          for (const [uid, entry] of Object.entries(users)) {
            if (entry.expiresAt > now) {
              filtered[uid] = entry;
              keptCount += 1;
            } else {
              changed = true;
            }
          }
          if (keptCount > 0) {
            next[scopeKey] = filtered;
          } else if (Object.keys(users).length > 0) {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [Object.keys(typingByKey).length > 0]);

  const sendTypingIndicator = (
    params: {
      scope: 'channel' | 'dm';
      serverId?: string;
      channelId?: string;
      toUid?: string;
    },
    isTyping: boolean
  ) => {
    if (!authUser || !presenceRef.current) return;
    if (params.scope === 'dm' && params.toUid && blockedUidSet.has(params.toUid)) {
      return;
    }
    const key =
      params.scope === 'dm'
        ? `dm:${makeDmKey(selfUid, params.toUid ?? '')}`
        : `ch:${params.serverId ?? ''}::${params.channelId ?? ''}`;
    const now = Date.now();
    const prev = lastTypingSentRef.current[key];
    if (isTyping) {
      if (prev && prev.typing && now - prev.sentAt < 2200) {
        return;
      }
    } else if (!prev || !prev.typing) {
      return;
    }
    lastTypingSentRef.current[key] = { typing: isTyping, sentAt: now };
    presenceRef.current.sendChatSignal({
      kind: 'typing_indicator',
      scope: params.scope,
      serverId: params.serverId,
      channelId: params.channelId,
      toUid: params.toUid,
      fromUid: selfUid,
      fromName: selfMember.displayName,
      typing: isTyping,
    });
  };

  // Realtime chat signal receiver for instant messages & notifications
  handleIncomingChatSignalRef.current = (signal: ChatRealtimeSignal) => {
    if (signal.kind === 'channel_message') {
      const m = signal.message;
      const typingScopeKey = `ch:${m.serverId}::${m.channelId}`;
      setTypingByKey((prev) => {
        const curScope = prev[typingScopeKey];
        if (!curScope || !(m.authorId in curScope)) return prev;
        const nextScope = { ...curScope };
        delete nextScope[m.authorId];
        const next = { ...prev };
        if (Object.keys(nextScope).length === 0) {
          delete next[typingScopeKey];
        } else {
          next[typingScopeKey] = nextScope;
        }
        return next;
      });
      if (m.serverId === activeMsgServerId) {
        setChannelMessages((prev) => {
          if (prev.some((x) => x.id === m.id)) return prev;
          const next = sortChannelMsgsChronologically([...prev, m]);
          saveCachedServerMessages(m.serverId, next);
          return next;
        });
      }
      if (m.authorId === selfUid) return;
      setChannelMessageStubs((prev) => {
        if (prev.some((s) => s.id === m.id)) return prev;
        const stub: ChannelMessageStub = {
          id: m.id,
          serverId: m.serverId,
          channelId: m.channelId,
          authorId: m.authorId,
          authorName: m.authorName,
          hasEveryone: hasEveryoneMention(m.content),
          mentionedHandles: hasUserMention(m.content, selfMember.username)
            ? [selfMember.username.toLowerCase()]
            : [],
          snippet: summarizeMessageForSearch(m.content).slice(0, 120),
          createdAtMs: m.createdAtMs,
        };
        return [stub, ...prev];
      });
    } else if (signal.kind === 'channel_message_edit') {
      setChannelMessages((prev) => {
        const next = prev.map((m) =>
          m.id === signal.messageId ? { ...m, content: signal.content } : m
        );
        saveCachedServerMessages(signal.serverId, next);
        return next;
      });
    } else if (signal.kind === 'channel_message_delete') {
      setChannelMessages((prev) => {
        const next = prev.filter((m) => m.id !== signal.messageId);
        saveCachedServerMessages(signal.serverId, next);
        return next;
      });
      setChannelMessageStubs((prev) =>
        prev.filter((s) => s.id !== signal.messageId)
      );
    } else if (signal.kind === 'channel_message_reaction') {
      setChannelMessages((prev) => {
        const next = prev.map((m) =>
          m.id === signal.messageId
            ? { ...m, reactions: signal.reactions }
            : m
        );
        saveCachedServerMessages(signal.serverId, next);
        return next;
      });
    } else if (signal.kind === 'dm_message') {
      const dm = signal.dm;
      if (dm.toUid !== selfUid && dm.fromUid !== selfUid) return;
      const typingScopeKey = `dm:${dm.dmKey}`;
      setTypingByKey((prev) => {
        const curScope = prev[typingScopeKey];
        if (!curScope || !(dm.fromUid in curScope)) return prev;
        const nextScope = { ...curScope };
        delete nextScope[dm.fromUid];
        const next = { ...prev };
        if (Object.keys(nextScope).length === 0) {
          delete next[typingScopeKey];
        } else {
          next[typingScopeKey] = nextScope;
        }
        return next;
      });
      setDmMessages((prev) => {
        if (prev.some((x) => x.id === dm.id)) return prev;
        const next = sortDmsChronologically([...prev, dm]);
        saveCachedDmMessages(selfUid, next);
        return next;
      });
    } else if (signal.kind === 'dm_message_edit') {
      setDmMessages((prev) => {
        const next = prev.map((m) =>
          m.id === signal.messageId ? { ...m, content: signal.content } : m
        );
        saveCachedDmMessages(selfUid, next);
        return next;
      });
    } else if (signal.kind === 'dm_message_delete') {
      setDmMessages((prev) => {
        const next = prev.filter((m) => m.id !== signal.messageId);
        saveCachedDmMessages(selfUid, next);
        return next;
      });
    } else if (signal.kind === 'dm_call_signal') {
      if (signal.toUid !== selfUid && signal.fromUid !== selfUid) return;

      // Multi-tab sync when self acts on a call in another browser tab
      if (signal.fromUid === selfUid) {
        if (
          signal.action === 'accept' &&
          incomingDmCallRef.current?.callId === signal.callId
        ) {
          setIncomingDmCall(null);
        } else if (
          (signal.action === 'cancel' ||
            signal.action === 'decline' ||
            signal.action === 'end') &&
          activeDmCallRef.current?.callId === signal.callId
        ) {
          dmCallStreamRef.current?.getTracks().forEach((t) => t.stop());
          setDmCallStream(null);
          setActiveDmCall(null);
        }
        return;
      }

      const peerName =
        allMembersWithSelf.find((m) => m.uid === signal.fromUid)?.displayName ??
        signal.fromName ??
        'Member';

      if (signal.action === 'ring') {
        if (blockedUidSet.has(signal.fromUid)) {
          presenceRef.current?.sendChatSignal({
            kind: 'dm_call_signal',
            callId: signal.callId,
            dmKey: signal.dmKey,
            fromUid: selfUid,
            toUid: signal.fromUid,
            action: 'decline',
            video: signal.video,
          });
          return;
        }
        const curCall = activeDmCallRef.current;
        if (curCall) {
          if (curCall.peerUid !== signal.fromUid) {
            presenceRef.current?.sendChatSignal({
              kind: 'dm_call_signal',
              callId: signal.callId,
              dmKey: signal.dmKey,
              fromUid: selfUid,
              toUid: signal.fromUid,
              action: 'busy',
              video: signal.video,
            });
            return;
          }
          // Already connected or glare: auto-connect outgoing call
          if (curCall.status === 'ringing' && curCall.direction === 'outgoing') {
            setActiveDmCall((prev) =>
              prev ? { ...prev, status: 'connected' } : prev
            );
            playVoiceJoinCue(userProfile?.soundEnabled === false);
          }
          return;
        }
        setIncomingDmCall({
          callId: signal.callId,
          fromUid: signal.fromUid,
          fromName: peerName,
          fromUsername:
            allMembersWithSelf.find((m) => m.uid === signal.fromUid)?.username ??
            signal.fromUsername ??
            'member',
          fromAvatar:
            allMembersWithSelf.find((m) => m.uid === signal.fromUid)?.avatar ??
            signal.fromAvatar ??
            CARTOON_AVATAR_PRESETS[0].image,
          fromDecoration:
            allMembersWithSelf.find((m) => m.uid === signal.fromUid)
              ?.avatarDecoration ??
            signal.fromDecoration ??
            null,
          video: signal.video,
          receivedAtMs: Date.now(),
        });
      } else if (signal.action === 'accept') {
        const curCall = activeDmCallRef.current;
        if (
          curCall &&
          curCall.peerUid === signal.fromUid &&
          curCall.callId === signal.callId
        ) {
          setActiveDmCall((prev) =>
            prev && prev.callId === signal.callId
              ? { ...prev, status: 'connected' }
              : prev
          );
          playVoiceJoinCue(userProfile?.soundEnabled === false);
        }
      } else if (
        signal.action === 'decline' ||
        signal.action === 'busy' ||
        signal.action === 'cancel' ||
        signal.action === 'end'
      ) {
        if (
          incomingDmCallRef.current &&
          incomingDmCallRef.current.fromUid === signal.fromUid &&
          (!signal.callId || incomingDmCallRef.current.callId === signal.callId)
        ) {
          setIncomingDmCall(null);
        }
        const curCall = activeDmCallRef.current;
        if (
          curCall &&
          curCall.peerUid === signal.fromUid &&
          (!signal.callId || curCall.callId === signal.callId)
        ) {
          dmCallStreamRef.current?.getTracks().forEach((t) => t.stop());
          setDmCallStream(null);
          setActiveDmCall(null);
          playVoiceLeaveCue(userProfile?.soundEnabled === false);
          const toastMessage =
            signal.action === 'decline'
              ? `${peerName} declined your call`
              : signal.action === 'busy'
              ? `${peerName} is busy in another call`
              : signal.action === 'cancel'
              ? `${peerName} cancelled the call`
              : `${peerName} ended the call`;
          setVoiceDisconnectToast({
            id: `${Date.now()}`,
            message: toastMessage,
          });
        }
      }
    } else if (signal.kind === 'dm_message_reaction') {
      if (signal.toUid !== selfUid && signal.fromUid !== selfUid) return;
      const emojiSet = new Set(signal.emojis);
      setDmMessages((prev) =>
        prev.map((m) => {
          if (m.id !== signal.messageId) return m;
          const existing = m.reactions ?? [];
          const nextMap = new Map<string, Set<string>>();
          existing.forEach((rx) => {
            const filtered = rx.userIds.filter((u) => u !== signal.actorUid);
            if (filtered.length > 0) {
              nextMap.set(rx.emoji, new Set(filtered));
            }
          });
          emojiSet.forEach((emoji) => {
            let set = nextMap.get(emoji);
            if (!set) {
              set = new Set<string>();
              nextMap.set(emoji, set);
            }
            set.add(signal.actorUid);
          });
          const nextReactions = Array.from(nextMap.entries()).map(
            ([emoji, users]) => ({
              emoji,
              userIds: Array.from(users),
            })
          );
          return { ...m, reactions: nextReactions };
        })
      );
    } else if (signal.kind === 'profile_update') {
      setMemberBannersMap((prev) => {
        const next = { ...prev };
        if (signal.banner) {
          next[signal.uid] = signal.banner;
        } else {
          delete next[signal.uid];
        }
        return next;
      });
      if (signal.profileTheme !== undefined) {
        setMemberProfileThemeMap((prev) => {
          const next = { ...prev };
          if (signal.profileTheme) {
            next[signal.uid] = signal.profileTheme;
          } else {
            delete next[signal.uid];
          }
          return next;
        });
      }
      if (signal.aboutMe !== undefined) {
        setMemberAboutMeMap((prev) => {
          const next = { ...prev };
          const clean = signal.aboutMe?.trim() ?? '';
          if (clean) {
            next[signal.uid] = clean;
          } else {
            delete next[signal.uid];
          }
          return next;
        });
      }
      setMembers((prev) => {
        const exists = prev.some((m) => m.uid === signal.uid);
        if (!exists) {
          return [
            ...prev,
            {
              uid: signal.uid,
              displayName: signal.displayName,
              username: signal.username,
              avatar: signal.avatar || CARTOON_AVATAR_PRESETS[0].image,
              banner: signal.banner ?? '',
              aboutMe: signal.aboutMe ?? '',
              profileTheme: signal.profileTheme ?? null,
              status: signal.status,
              customStatus: signal.customStatus ?? '',
              isDirectoryListed: true,
              activeVoiceServerId: '',
              activeVoiceChannelId: '',
              isMuted: false,
              isDeafened: false,
              isSharingScreen: false,
            },
          ];
        }
        return prev.map((m) =>
          m.uid === signal.uid
            ? {
                ...m,
                displayName: signal.displayName,
                username: signal.username,
                avatar: signal.avatar,
                banner: signal.banner,
                aboutMe:
                  signal.aboutMe !== undefined ? signal.aboutMe : m.aboutMe,
                profileTheme:
                  signal.profileTheme !== undefined
                    ? signal.profileTheme
                    : m.profileTheme,
                status: signal.status,
                customStatus: signal.customStatus,
              }
            : m
        );
      });
    } else if (signal.kind === 'vcoin_gift') {
      const incoming = signal.gift;
      if (
        incoming.toUid !== selfUid ||
        claimedGiftIdsRef.current.has(incoming.id)
      ) {
        return;
      }
      setPendingGifts((prev) =>
        prev.some((x) => x.id === incoming.id) ? prev : [...prev, incoming]
      );
      setIsGiftModalOpen(true);
      playGiftReceiveCue(isDeafened || userProfile?.soundEnabled === false);
    } else if (signal.kind === 'typing_indicator') {
      if (!signal.fromUid || signal.fromUid === selfUid) return;
      if (signal.scope === 'dm') {
        if (signal.toUid !== selfUid || blockedUidSet.has(signal.fromUid)) {
          return;
        }
      } else if (!signal.serverId || !signal.channelId) {
        return;
      }
      const typingScopeKey =
        signal.scope === 'dm'
          ? `dm:${makeDmKey(selfUid, signal.fromUid)}`
          : `ch:${signal.serverId}::${signal.channelId}`;
      const displayName =
        allMembersWithSelf.find((m) => m.uid === signal.fromUid)?.displayName ||
        signal.fromName ||
        'Someone';
      setTypingByKey((prev) => {
        const curScope = prev[typingScopeKey] ?? {};
        if (!signal.typing) {
          if (!(signal.fromUid in curScope)) return prev;
          const nextScope = { ...curScope };
          delete nextScope[signal.fromUid];
          const next = { ...prev };
          if (Object.keys(nextScope).length === 0) {
            delete next[typingScopeKey];
          } else {
            next[typingScopeKey] = nextScope;
          }
          return next;
        }
        return {
          ...prev,
          [typingScopeKey]: {
            ...curScope,
            [signal.fromUid]: {
              uid: signal.fromUid,
              displayName,
              expiresAt: Date.now() + 4500,
            },
          },
        };
      });
    } else if (signal.kind === 'read_cursor_update') {
      if (!signal.uid || signal.uid !== selfUid) return;
      setReadCursors((prev) => {
        if (prev.uid !== selfUid) return prev;
        const mergedChannels = mergeCursorMaps(
          prev.channels,
          signal.channels ?? {}
        );
        const mergedDms = mergeCursorMaps(prev.dms, signal.dms ?? {});
        if (
          JSON.stringify(mergedChannels) === JSON.stringify(prev.channels) &&
          JSON.stringify(mergedDms) === JSON.stringify(prev.dms)
        ) {
          return prev;
        }
        const serialized = JSON.stringify({
          channels: mergedChannels,
          dms: mergedDms,
        });
        lastBroadcastCursorSnapshotRef.current = serialized;
        lastRemoteCursorSnapshotRef.current = serialized;
        return {
          uid: selfUid,
          channels: mergedChannels,
          dms: mergedDms,
        };
      });
    } else if (signal.kind === 'voice_bot_summon') {
      const key = `${signal.serverId}::${signal.channelId}`;
      if (signal.botKind) {
        setBotDismissedAtByKey((prev) => {
          if (!(key in prev)) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      } else {
        setBotDismissedAtByKey((prev) => ({
          ...prev,
          [key]: Date.now(),
        }));
      }
      setSummonedBotByVoiceKey((prev) => {
        const next = { ...prev };
        if (signal.botKind) {
          next[key] = signal.botKind;
        } else {
          delete next[key];
        }
        return next;
      });
      if (!signal.botKind) {
        presenceRef.current?.clearSummonedBotInCache(
          signal.serverId,
          signal.channelId
        );
        setLivePresenceMap((prev) => {
          let changed = false;
          const next: typeof prev = {};
          for (const [uid, entry] of Object.entries(prev)) {
            if (
              entry.summonedBot &&
              entry.summonedBot.serverId === signal.serverId &&
              entry.summonedBot.channelId === signal.channelId
            ) {
              changed = true;
              next[uid] = { ...entry, summonedBot: null };
            } else {
              next[uid] = entry;
            }
          }
          return changed ? next : prev;
        });
        if (
          activeVoice &&
          activeVoice.serverId === signal.serverId &&
          activeVoice.channelId === signal.channelId
        ) {
          lofiPlayer.stop();
          pushSelfLiveTrack({ summonedBot: null });
        }
      }
    } else if (signal.kind === 'avatar_decoration_update') {
      setMemberDecorationsMap((prev) => {
        const next = { ...prev };
        if (signal.decorationId) {
          next[signal.uid] = signal.decorationId;
        } else {
          delete next[signal.uid];
        }
        return next;
      });
    } else if (signal.kind === 'pulse_drop_upsert') {
      pulseStore.upsertUserDrop(signal.drop);
    } else if (signal.kind === 'pulse_drop_delete') {
      pulseStore.deleteUserDrop(signal.dropId);
    } else if (signal.kind === 'pulse_moderation_update') {
      pulseStore.syncModerationState({
        verifiedHandles: signal.verifiedHandles,
        suspendedHandles: signal.suspendedHandles,
      });
      if (signal.clearedHandle) {
        pulseStore.deleteAllDropsByHandle(signal.clearedHandle);
      }
      const applyPulseMeta = (list: DiscordServer[]) =>
        list.map((s) =>
          s.id === DEFAULT_COMMUNITY_SERVER.id
            ? {
                ...s,
                pulseVerifiedHandles: signal.verifiedHandles,
                pulseSuspendedHandles: signal.suspendedHandles,
              }
            : s
        );
      setServers(applyPulseMeta);
      setAdminServers(applyPulseMeta);
    } else if (signal.kind === 'vosk_plus_update') {
      setMemberVoskPlusMap((prev) => {
        const next = { ...prev };
        if (
          (signal.tier === 'basic' || signal.tier === 'plus') &&
          signal.expiresAtMs > Date.now()
        ) {
          next[signal.uid] = {
            tier: signal.tier,
            expiresAtMs: signal.expiresAtMs,
          };
        } else {
          delete next[signal.uid];
        }
        return next;
      });
    } else if (signal.kind === 'voice_soundboard_play') {
      handleRemoteSoundboardPlayRef.current?.({
        serverId: signal.serverId,
        channelId: signal.channelId,
        fromUid: signal.fromUid,
        padId: signal.padId,
        padName: signal.padName,
        padEmoji: signal.padEmoji,
        sentAtMs: signal.sentAtMs,
      });
    } else if (signal.kind === 'voice_moderation') {
      if (signal.action === 'disconnect') {
        setLivePresenceMap((prev) => {
          const existing = prev[signal.targetUid];
          if (!existing || existing.activeVoiceServerId !== signal.serverId) {
            return prev;
          }
          return {
            ...prev,
            [signal.targetUid]: {
              ...existing,
              activeVoiceServerId: '',
              activeVoiceChannelId: '',
              isSharingScreen: false,
            },
          };
        });
        setMembers((prev) =>
          prev.map((m) =>
            m.uid === signal.targetUid &&
            m.activeVoiceServerId === signal.serverId
              ? {
                  ...m,
                  activeVoiceServerId: '',
                  activeVoiceChannelId: '',
                  isSharingScreen: false,
                }
              : m
          )
        );
        if (
          signal.targetUid === selfUid &&
          activeVoice?.serverId === signal.serverId
        ) {
          handleDisconnectVoice();
          setVoiceDisconnectToast({
            id: `${Date.now()}`,
            message: 'You were disconnected from voice by a moderator',
            tone: 'danger',
          });
        }
        return;
      }

      if (signal.action === 'move' && signal.targetChannelId) {
        const targetChannelId = signal.targetChannelId;
        const targetSrv = servers.find((s) => s.id === signal.serverId);
        const targetVc = targetSrv?.voiceChannels.find(
          (v) => v.id === targetChannelId
        );
        const movingIntoMusic =
          signal.serverId === DEFAULT_COMMUNITY_SERVER.id &&
          Boolean(getMusicChannelKind(targetVc ?? { id: targetChannelId }));

        const prevTargetChannelId =
          livePresenceMap[signal.targetUid]?.activeVoiceChannelId ||
          members.find((m) => m.uid === signal.targetUid)?.activeVoiceChannelId ||
          '';

        setLivePresenceMap((prev) => {
          const existing = prev[signal.targetUid];
          if (!existing) return prev;
          return {
            ...prev,
            [signal.targetUid]: {
              ...existing,
              activeVoiceServerId: signal.serverId,
              activeVoiceChannelId: targetChannelId,
              isSharingScreen: movingIntoMusic
                ? false
                : existing.isSharingScreen,
            },
          };
        });
        setMembers((prev) =>
          prev.map((m) =>
            m.uid === signal.targetUid
              ? {
                  ...m,
                  activeVoiceServerId: signal.serverId,
                  activeVoiceChannelId: targetChannelId,
                  isSharingScreen: movingIntoMusic ? false : m.isSharingScreen,
                }
              : m
          )
        );

        const isSelfTarget = signal.targetUid === selfUid;
        const isViewerInvolved =
          activeVoice?.serverId === signal.serverId &&
          (activeVoice.channelId === targetChannelId ||
            (Boolean(prevTargetChannelId) &&
              activeVoice.channelId === prevTargetChannelId));

        if (isSelfTarget) {
          handleJoinVoice(signal.serverId, targetChannelId, {
            skipJoinCue: true,
          });
          playVoiceMoveCue(userProfile?.soundEnabled === false);
          const channelLabel = targetVc?.name ?? 'another voice channel';
          const byLabel = signal.actorName ? ` by ${signal.actorName}` : '';
          setVoiceDisconnectToast({
            id: `${Date.now()}`,
            message: `Moved to ${channelLabel}${byLabel}`,
            tone: 'move',
          });
        } else if (isViewerInvolved) {
          playVoiceMoveCue(userProfile?.soundEnabled === false);
        }
        return;
      }

      const applyModToList = (list: DiscordServer[]) =>
        list.map((s) => {
          if (s.id !== signal.serverId) return s;
          if (signal.action === 'voice_state') {
            const nextVoiceMods = { ...(s.voiceModerations ?? {}) };
            const prevMod = nextVoiceMods[signal.targetUid] ?? {};
            const keepSb = Boolean(prevMod.soundboardMuted);
            if (!signal.muted && !signal.deafened && !keepSb) {
              delete nextVoiceMods[signal.targetUid];
            } else {
              nextVoiceMods[signal.targetUid] = {
                muted: Boolean(signal.muted),
                deafened: Boolean(signal.deafened),
                soundboardMuted: keepSb,
              };
            }
            return { ...s, voiceModerations: nextVoiceMods };
          }
          if (signal.action === 'soundboard_state') {
            const nextVoiceMods = { ...(s.voiceModerations ?? {}) };
            const prevMod = nextVoiceMods[signal.targetUid] ?? {};
            const sbMuted = Boolean(signal.soundboardMuted);
            if (!prevMod.muted && !prevMod.deafened && !sbMuted) {
              delete nextVoiceMods[signal.targetUid];
            } else {
              nextVoiceMods[signal.targetUid] = {
                muted: Boolean(prevMod.muted),
                deafened: Boolean(prevMod.deafened),
                soundboardMuted: sbMuted,
              };
            }
            return { ...s, voiceModerations: nextVoiceMods };
          }
          if (signal.action === 'timeout') {
            const nextTimeouts = { ...(s.timeouts ?? {}) };
            if ((signal.timeoutUntil ?? 0) > Date.now()) {
              nextTimeouts[signal.targetUid] = signal.timeoutUntil!;
            } else {
              delete nextTimeouts[signal.targetUid];
            }
            return { ...s, timeouts: nextTimeouts };
          }
          if (signal.action === 'kick') {
            const nextRoles = { ...(s.memberRoles ?? {}) };
            delete nextRoles[signal.targetUid];
            const nextVoiceMods = { ...(s.voiceModerations ?? {}) };
            delete nextVoiceMods[signal.targetUid];
            return {
              ...s,
              memberIds: s.memberIds.filter((id) => id !== signal.targetUid),
              memberRoles: nextRoles,
              voiceModerations: nextVoiceMods,
            };
          }
          const nextBanned = Array.from(
            new Set([...(s.bannedIds ?? []), signal.targetUid])
          );
          const nextRoles = { ...(s.memberRoles ?? {}) };
          delete nextRoles[signal.targetUid];
          const nextTimeouts = { ...(s.timeouts ?? {}) };
          delete nextTimeouts[signal.targetUid];
          const nextVoiceMods = { ...(s.voiceModerations ?? {}) };
          delete nextVoiceMods[signal.targetUid];
          return {
            ...s,
            bannedIds: nextBanned,
            memberIds: s.memberIds.filter((id) => id !== signal.targetUid),
            memberRoles: nextRoles,
            timeouts: nextTimeouts,
            voiceModerations: nextVoiceMods,
          };
        });

      setServers(applyModToList);
      setAdminServers(applyModToList);

      if (signal.targetUid === selfUid) {
        if (
          signal.action === 'voice_state' &&
          activeVoice?.serverId === signal.serverId
        ) {
          setIsMuted(Boolean(signal.muted) || Boolean(signal.deafened));
          setIsDeafened(Boolean(signal.deafened));
        } else if (
          signal.action === 'timeout' &&
          (signal.timeoutUntil ?? 0) > Date.now() &&
          activeVoice?.serverId === signal.serverId
        ) {
          handleDisconnectVoice();
          setVoiceDisconnectToast({
            id: `${Date.now()}`,
            message: 'You were timed out by a moderator',
          });
        } else if (signal.action === 'kick') {
          if (activeVoice?.serverId === signal.serverId) {
            handleDisconnectVoice();
          }
          if (signal.serverId !== DEFAULT_COMMUNITY_SERVER.id) {
            setServers((prev) => prev.filter((s) => s.id !== signal.serverId));
            if (activeServerId === signal.serverId) {
              setNavMode('home');
              setDestination({ kind: 'friends' });
            }
          }
          setVoiceDisconnectToast({
            id: `${Date.now()}`,
            message: 'You were kicked from the server by a moderator',
          });
        } else if (signal.action === 'ban') {
          if (activeVoice?.serverId === signal.serverId) {
            handleDisconnectVoice();
          }
          if (signal.serverId !== DEFAULT_COMMUNITY_SERVER.id) {
            setServers((prev) => prev.filter((s) => s.id !== signal.serverId));
            if (activeServerId === signal.serverId) {
              setNavMode('home');
              setDestination({ kind: 'friends' });
            }
          }
          setVoiceDisconnectToast({
            id: `${Date.now()}`,
            message: 'You were banned from the server by a moderator',
          });
        }
      }
    } else if (signal.kind === 'friend_relation_update') {
      if (signal.fromUid !== selfUid && signal.toUid !== selfUid) return;
      if (signal.status === 'removed') {
        setFriendRelations((prev) =>
          prev.filter((r) => r.id !== signal.relationId)
        );
      } else {
        const nextStatus: FriendRelation['status'] = signal.status;
        setFriendRelations((prev) => {
          const nextRel: FriendRelation = {
            id: signal.relationId,
            fromUid: signal.fromUid,
            toUid: signal.toUid,
            status: nextStatus,
          };
          return prev.some((r) => r.id === signal.relationId)
            ? prev.map((r) => (r.id === signal.relationId ? nextRel : r))
            : [...prev, nextRel];
        });
      }
      refreshGlobalFnRef.current?.();
    } else if (signal.kind === 'server_update') {
      const incomingRaw = signal.server as DiscordServer | undefined;
      if (signal.action === 'hub_roles' && incomingRaw?.hubRoles) {
        const nextHubRoles = incomingRaw.hubRoles;
        const applyHubRoles = (list: DiscordServer[]) =>
          list.map((s) =>
            s.id === DEFAULT_COMMUNITY_SERVER.id
              ? { ...s, hubRoles: nextHubRoles }
              : s
          );
        setServers(applyHubRoles);
        setAdminServers(applyHubRoles);
        refreshGlobalFnRef.current?.();
        return;
      }

      if (signal.action === 'leave' && signal.actorUid) {
        const actor = signal.actorUid;
        const removeActor = (list: DiscordServer[]) =>
          list.map((s) => {
            if (s.id !== signal.serverId) return s;
            const nextRoles = { ...(s.memberRoles ?? {}) };
            delete nextRoles[actor];
            const nextVoiceMods = { ...(s.voiceModerations ?? {}) };
            delete nextVoiceMods[actor];
            return {
              ...s,
              memberIds: s.memberIds.filter((id) => id !== actor),
              memberRoles: nextRoles,
              voiceModerations: nextVoiceMods,
            };
          });
        setServers(removeActor);
        setAdminServers(removeActor);
        return;
      }

      if (incomingRaw && typeof incomingRaw === 'object' && incomingRaw.id) {
        const leftIds = new Set(loadLeftServerIds(selfUid));
        const isVisible =
          incomingRaw.id === DEFAULT_COMMUNITY_SERVER.id ||
          incomingRaw.ownerId === selfUid ||
          (isSelfPrivileged && !leftIds.has(incomingRaw.id)) ||
          (!incomingRaw.bannedIds?.includes(selfUid) &&
            !leftIds.has(incomingRaw.id) &&
            (incomingRaw.memberIds.includes(selfUid) || incomingRaw.isPublic));

        if (isSelfPrivileged) {
          setAdminServers((prev) => {
            const exists = prev.some((s) => s.id === incomingRaw.id);
            const next = exists
              ? prev.map((s) => (s.id === incomingRaw.id ? incomingRaw : s))
              : [...prev, incomingRaw];
            return next.sort((a, b) => {
              if (a.id === DEFAULT_COMMUNITY_SERVER.id) return -1;
              if (b.id === DEFAULT_COMMUNITY_SERVER.id) return 1;
              return a.name.localeCompare(b.name);
            });
          });
        }

        if (isVisible) {
          setServers((prev) => {
            const exists = prev.some((s) => s.id === incomingRaw.id);
            const next = exists
              ? prev.map((s) => (s.id === incomingRaw.id ? incomingRaw : s))
              : [...prev, incomingRaw];
            return next.sort((a, b) => {
              if (a.id === DEFAULT_COMMUNITY_SERVER.id) return -1;
              if (b.id === DEFAULT_COMMUNITY_SERVER.id) return 1;
              return a.name.localeCompare(b.name);
            });
          });
          setSyncedServerIds((prev) =>
            prev.includes(incomingRaw.id) ? prev : [...prev, incomingRaw.id]
          );
          if (
            activeVoice?.serverId === incomingRaw.id &&
            !incomingRaw.voiceChannels.some(
              (vc) => vc.id === activeVoice.channelId
            )
          ) {
            handleDisconnectVoice();
          }
          if (
            destination.kind === 'text' &&
            destination.serverId === incomingRaw.id &&
            !incomingRaw.textChannels.some(
              (tc) => tc.id === destination.channelId
            )
          ) {
            if (incomingRaw.textChannels[0]) {
              setDestination({
                kind: 'text',
                serverId: incomingRaw.id,
                channelId: incomingRaw.textChannels[0].id,
              });
            }
          } else if (
            destination.kind === 'voice' &&
            destination.serverId === incomingRaw.id &&
            !incomingRaw.voiceChannels.some(
              (vc) => vc.id === destination.channelId
            )
          ) {
            if (incomingRaw.textChannels[0]) {
              setDestination({
                kind: 'text',
                serverId: incomingRaw.id,
                channelId: incomingRaw.textChannels[0].id,
              });
            }
          }
        } else {
          if (activeVoice?.serverId === incomingRaw.id) {
            handleDisconnectVoice({ skipNavigate: true });
          }
          setServers((prev) => prev.filter((s) => s.id !== incomingRaw.id));
          setSyncedServerIds((prev) =>
            prev.filter((id) => id !== incomingRaw.id)
          );
        }
        if (signal.action === 'join') {
          refreshGlobalFnRef.current?.();
        }
      } else {
        refreshGlobalFnRef.current?.();
      }
    } else if (signal.kind === 'server_delete') {
      if (signal.serverId === DEFAULT_COMMUNITY_SERVER.id) return;
      if (activeVoice?.serverId === signal.serverId) {
        handleDisconnectVoice({ skipNavigate: true });
      }
      setServers((prev) => prev.filter((s) => s.id !== signal.serverId));
      setAdminServers((prev) => prev.filter((s) => s.id !== signal.serverId));
      setSyncedServerIds((prev) => prev.filter((id) => id !== signal.serverId));
      if (
        activeServerId === signal.serverId ||
        ((destination.kind === 'text' || destination.kind === 'voice') &&
          destination.serverId === signal.serverId)
      ) {
        setNavMode('home');
        setActiveServerId(DEFAULT_COMMUNITY_SERVER.id);
        setDestination({ kind: 'friends' });
      }
    }
  };

  const blockedUidSet = useMemo(() => {
    const set = new Set<string>();
    friendRelations.forEach((r) => {
      if (r.status === 'blocked' && r.fromUid === selfUid) {
        set.add(r.toUid);
      }
    });
    return set;
  }, [friendRelations, selfUid]);

  // Notification chimes, @everyone/@username banners, and tab title flash
  useEffect(() => {
    if (!authReady || !authUser) {
      knownStubIdsRef.current.clear();
      knownDmIdsRef.current.clear();
      initialGlobalSyncedRef.current = false;
      return;
    }

    if (!initialGlobalSyncedRef.current) {
      if (globalSyncUid !== authUser.uid) return;
      channelMessageStubs.forEach((s) => knownStubIdsRef.current.add(s.id));
      dmMessages.forEach((d) => knownDmIdsRef.current.add(d.id));
      initialGlobalSyncedRef.current = true;
      return;
    }

    const audioMuted = isDeafened || userProfile?.soundEnabled === false;
    const selfHandle = selfMember.username.trim().toLowerCase();

    const newDmItems: DirectMessage[] = [];
    dmMessages.forEach((dm) => {
      if (knownDmIdsRef.current.has(dm.id)) return;
      knownDmIdsRef.current.add(dm.id);
      if (
        dm.fromUid !== selfUid &&
        dm.toUid === selfUid &&
        !blockedUidSet.has(dm.fromUid)
      ) {
        newDmItems.push(dm);
      }
    });

    const resolveAvatarForNotification = (rawAvatar: string): string => {
      const trimmed = (rawAvatar || '').trim();
      if (!trimmed) {
        return typeof window !== 'undefined'
          ? new URL(CARTOON_AVATAR_PRESETS[0].image, window.location.origin).toString()
          : CARTOON_AVATAR_PRESETS[0].image;
      }
      if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('data:image/')
      ) {
        return trimmed;
      }
      if (trimmed.startsWith('/') && typeof window !== 'undefined') {
        try {
          return new URL(trimmed, window.location.origin).toString();
        } catch {
          return trimmed;
        }
      }
      return trimmed;
    };

    const isWindowFocused =
      typeof document !== 'undefined' && !document.hidden && document.hasFocus();
    const notifyIncoming = (payload: {
      id: string;
      kind: 'dm' | 'channel';
      authorUid: string;
      authorName: string;
      authorAvatar: string;
      authorDecoration?: string | null;
      authorStatus?: PresenceStatus;
      contextLabel: string;
      preview: string;
      serverId?: string;
      channelId?: string;
      createdAtMs: number;
    }) => {
      if (
        isThreadOrGlobalMuted(
          payload.kind,
          payload.authorUid,
          payload.serverId,
          payload.channelId
        )
      ) {
        return;
      }

      const resolvedPayload = {
        ...payload,
        authorAvatar: resolveAvatarForNotification(payload.authorAvatar),
      };

      const desktopBridge = (
        window as unknown as {
          voskDesktop?: {
            isDesktop?: boolean;
            showNotification?: (p: typeof resolvedPayload) => Promise<boolean>;
          };
        }
      ).voskDesktop;

      if (
        desktopBridge?.isDesktop &&
        typeof desktopBridge.showNotification === 'function' &&
        !isWindowFocused
      ) {
        void desktopBridge.showNotification(resolvedPayload).catch(() => undefined);
      } else {
        enqueueIncomingMessageToast(resolvedPayload);
      }
    };

    if (newDmItems.length > 0) {
      const unmutedDms = newDmItems.filter(
        (dm) => !isThreadOrGlobalMuted('dm', dm.fromUid)
      );
      if (unmutedDms.length > 0) {
        playDirectMessageCue(audioMuted);
      }
      unmutedDms.forEach((dm) => {
        const isViewingSameDm =
          isChatViewVisible &&
          isWindowFocused &&
          destination.kind === 'dm' &&
          destination.peerUid === dm.fromUid;
        if (!isViewingSameDm) {
          const sender = allMembersWithSelf.find((m) => m.uid === dm.fromUid);
          notifyIncoming({
            id: dm.id,
            kind: 'dm',
            authorUid: dm.fromUid,
            authorName: sender?.displayName || dm.authorName || 'Direct Message',
            authorAvatar:
              sender?.avatar || dm.authorAvatar || CARTOON_AVATAR_PRESETS[0].image,
            authorDecoration: sender?.avatarDecoration ?? null,
            authorStatus: sender?.status ?? 'online',
            contextLabel: 'Direct Message',
            preview: summarizeMessageForSearch(dm.content) || 'Sent a message',
            createdAtMs: Date.now(),
          });
        }
      });
    }

    const newMentionStubs: ChannelMessageStub[] = [];
    const newBackgroundStubs: ChannelMessageStub[] = [];
    let newActiveChatStub: ChannelMessageStub | null = null;

    const activeTextKey =
      isChatViewVisible &&
      (destination.kind === 'text' ||
        (destination.kind === 'voice' && isVoiceChatOpen))
        ? `${destination.serverId}::${destination.channelId}`
        : null;

    channelMessageStubs.forEach((stub) => {
      if (knownStubIdsRef.current.has(stub.id)) return;
      knownStubIdsRef.current.add(stub.id);
      if (stub.authorId === selfUid) return;

      const mentionedSelf =
        Boolean(stub.hasEveryone) ||
        (Boolean(selfHandle) &&
          Boolean(stub.mentionedHandles?.includes(selfHandle)));

      if (mentionedSelf) {
        newMentionStubs.push(stub);
      } else {
        const chKey = `${stub.serverId}::${stub.channelId}`;
        if (chKey !== activeTextKey || !isWindowFocused) {
          newBackgroundStubs.push(stub);
        } else {
          newActiveChatStub = stub;
        }
      }
    });

    if (newMentionStubs.length > 0) {
      const unmutedMentions = newMentionStubs.filter(
        (m) => !isThreadOrGlobalMuted('channel', m.authorId, m.serverId, m.channelId)
      );
      const latestMention = newMentionStubs[newMentionStubs.length - 1];
      const latestSrv = servers.find((s) => s.id === latestMention.serverId);
      const latestTc =
        latestSrv?.textChannels.find((t) => t.id === latestMention.channelId) ??
        latestSrv?.voiceChannels.find((v) => v.id === latestMention.channelId);

      if (unmutedMentions.length > 0) {
        playEveryoneMentionCue(audioMuted);
      }
      if (isWindowFocused && unmutedMentions.length > 0) {
        setMentionToast({
          id: latestMention.id,
          serverId: latestMention.serverId,
          channelId: latestMention.channelId,
          serverName: latestSrv?.name ?? 'Server',
          channelName: latestTc?.name ?? 'channel',
          authorName: latestMention.authorName ?? 'Someone',
          preview: latestMention.snippet ?? '@mention',
          isEveryone: Boolean(latestMention.hasEveryone),
          createdAtMs: Date.now(),
        });
      }

      unmutedMentions.forEach((mStub) => {
        const srv = servers.find((s) => s.id === mStub.serverId);
        const tc =
          srv?.textChannels.find((t) => t.id === mStub.channelId) ??
          srv?.voiceChannels.find((v) => v.id === mStub.channelId);
        const isViewingMentionCh =
          isChatViewVisible &&
          isWindowFocused &&
          destination.kind === 'text' &&
          destination.serverId === mStub.serverId &&
          destination.channelId === mStub.channelId;
        if (!isViewingMentionCh) {
          const sender = allMembersWithSelf.find((m) => m.uid === mStub.authorId);
          notifyIncoming({
            id: mStub.id,
            kind: 'channel',
            authorUid: mStub.authorId,
            authorName: sender?.displayName || mStub.authorName || 'Someone',
            authorAvatar: sender?.avatar || CARTOON_AVATAR_PRESETS[0].image,
            authorDecoration: sender?.avatarDecoration ?? null,
            authorStatus: sender?.status ?? 'online',
            contextLabel: `#${tc?.name ?? 'general'} · ${srv?.name ?? 'Server'}`,
            preview: mStub.snippet || 'Sent a message',
            serverId: mStub.serverId,
            channelId: mStub.channelId,
            createdAtMs: Date.now(),
          });
        }
      });

      if (document.hidden && unmutedMentions.length > 0) {
        document.title = latestMention.hasEveryone
          ? `(@everyone) ${latestSrv?.name ?? 'Voskchat'}`
          : `(@${selfMember.username}) ${latestSrv?.name ?? 'Voskchat'}`;
      }
    } else if (newBackgroundStubs.length > 0) {
      const unmutedBackground = newBackgroundStubs.filter(
        (b) => !isThreadOrGlobalMuted('channel', b.authorId, b.serverId, b.channelId)
      );
      if (unmutedBackground.length > 0) {
        playChatMessageCue(audioMuted, false);
      }
      unmutedBackground.forEach((bStub) => {
        const srv = servers.find((s) => s.id === bStub.serverId);
        const tc =
          srv?.textChannels.find((t) => t.id === bStub.channelId) ??
          srv?.voiceChannels.find((v) => v.id === bStub.channelId);
        const sender = allMembersWithSelf.find((m) => m.uid === bStub.authorId);
        if (srv && !blockedUidSet.has(bStub.authorId)) {
          notifyIncoming({
            id: bStub.id,
            kind: 'channel',
            authorUid: bStub.authorId,
            authorName: sender?.displayName || bStub.authorName || 'Member',
            authorAvatar: sender?.avatar || CARTOON_AVATAR_PRESETS[0].image,
            authorDecoration: sender?.avatarDecoration ?? null,
            authorStatus: sender?.status ?? 'online',
            contextLabel: `#${tc?.name ?? 'general'} · ${srv.name}`,
            preview: bStub.snippet || 'Sent a message',
            serverId: bStub.serverId,
            channelId: bStub.channelId,
            createdAtMs: Date.now(),
          });
        }
      });
    } else if (newActiveChatStub) {
      if (
        !isThreadOrGlobalMuted(
          'channel',
          newActiveChatStub.authorId,
          newActiveChatStub.serverId,
          newActiveChatStub.channelId
        )
      ) {
        playChatMessageCue(audioMuted, true);
      }
    }
  }, [
    authReady,
    authUser,
    globalSyncUid,
    channelMessageStubs,
    dmMessages,
    selfUid,
    selfMember.username,
    isDeafened,
    userProfile?.soundEnabled,
    isChatViewVisible,
    destination,
    isVoiceChatOpen,
    servers,
    allMembersWithSelf,
    blockedUidSet,
    enqueueIncomingMessageToast,
    isThreadOrGlobalMuted,
  ]);

  // Steam-style game launch notifications when a remote PC user starts playing a game
  useEffect(() => {
    if (!authReady || !authUser || !presenceSynced) {
      return;
    }

    const prevMap = prevRemoteGameMapRef.current;

    if (!gameNotifInitializedRef.current) {
      Object.values(livePresenceMap).forEach((live) => {
        if (!live?.uid || live.uid === selfUid) return;
        const gName = live.gameActivity?.name?.trim();
        if (gName) {
          prevMap.set(live.uid, gName.toLowerCase());
        }
      });
      gameNotifInitializedRef.current = true;
      return;
    }

    const nowMs = Date.now();
    const audioMuted = isDeafened || userProfile?.soundEnabled === false;
    const isWindowFocused =
      typeof document !== 'undefined' && !document.hidden && document.hasFocus();

    const toAbsoluteUrl = (raw?: string | null): string => {
      const trimmed = (raw || '').trim();
      if (!trimmed) return '';
      if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('data:image/')
      ) {
        return trimmed;
      }
      if (trimmed.startsWith('/') && typeof window !== 'undefined') {
        try {
          return new URL(trimmed, window.location.origin).toString();
        } catch {
          return trimmed;
        }
      }
      return trimmed;
    };

    const newlyLaunched: Array<{
      uid: string;
      gameName: string;
      presetCoverUrl?: string;
      startedAtMs: number;
      status: PresenceStatus;
    }> = [];

    const activeUids = new Set<string>();
    Object.values(livePresenceMap).forEach((live) => {
      if (!live?.uid || live.uid === selfUid) return;
      activeUids.add(live.uid);
      const gName = live.gameActivity?.name?.trim();
      if (!gName) {
        prevMap.delete(live.uid);
        return;
      }
      const normGame = gName.toLowerCase();
      const prevGame = prevMap.get(live.uid);
      prevMap.set(live.uid, normGame);

      if (prevGame === normGame) return;
      if (blockedUidSet.has(live.uid)) return;

      const startedAtMs = Number(live.gameActivity?.startedAtMs) || nowMs;
      // Avoid stale "started playing" alerts when a peer comes online mid-session
      if (nowMs - startedAtMs > 120_000) return;

      const cooldownKey = `${live.uid}::${normGame}`;
      const lastSentAt = gameNotifCooldownRef.current.get(cooldownKey) ?? 0;
      if (nowMs - lastSentAt < 5 * 60 * 1000) return;
      if (isThreadOrGlobalMuted('game', live.uid)) return;

      gameNotifCooldownRef.current.set(cooldownKey, nowMs);
      newlyLaunched.push({
        uid: live.uid,
        gameName: gName,
        presetCoverUrl: live.gameActivity?.coverUrl,
        startedAtMs,
        status: live.status ?? 'online',
      });
    });

    for (const trackedUid of Array.from(prevMap.keys())) {
      if (!activeUids.has(trackedUid)) {
        prevMap.delete(trackedUid);
      }
    }

    if (newlyLaunched.length === 0) return;

    newlyLaunched.forEach((evt) => {
      const player = membersRef.current.find((m) => m.uid === evt.uid);
      const authorName = player?.displayName || 'Player';
      const authorAvatar = toAbsoluteUrl(
        player?.avatar || CARTOON_AVATAR_PRESETS[0].image
      );

      const dispatchGameToast = (resolvedCoverUrl: string | null) => {
        playChatMessageCue(audioMuted, false);
        const payload: Omit<IncomingMessageToastItem, 'exiting'> = {
          id: `game-${evt.uid}-${evt.startedAtMs}-${evt.gameName.toLowerCase().replace(/\s+/g, '-')}`,
          kind: 'game',
          authorUid: evt.uid,
          authorName,
          authorAvatar,
          authorDecoration: player?.avatarDecoration ?? null,
          authorStatus: player?.status ?? evt.status,
          contextLabel: 'Playing',
          preview: `Started playing ${evt.gameName}`,
          gameName: evt.gameName,
          gameCoverUrl: resolvedCoverUrl ? toAbsoluteUrl(resolvedCoverUrl) : null,
          createdAtMs: Date.now(),
        };

        const desktopBridge = (
          window as unknown as {
            voskDesktop?: {
              isDesktop?: boolean;
              showNotification?: (p: typeof payload) => Promise<boolean>;
            };
          }
        ).voskDesktop;

        if (
          desktopBridge?.isDesktop &&
          typeof desktopBridge.showNotification === 'function' &&
          !isWindowFocused
        ) {
          void desktopBridge.showNotification(payload).catch(() => undefined);
        } else {
          enqueueIncomingMessageToast(payload);
        }
      };

      if (evt.presetCoverUrl) {
        dispatchGameToast(evt.presetCoverUrl);
        return;
      }

      void fetchGameCover(evt.gameName)
        .then((entry) => {
          const bestCover = entry.coverUrl || entry.fallbackUrl || entry.proxyUrl || null;
          dispatchGameToast(bestCover);
        })
        .catch(() => {
          dispatchGameToast(null);
        });
    });
  }, [
    authReady,
    authUser,
    presenceSynced,
    livePresenceMap,
    selfUid,
    blockedUidSet,
    isDeafened,
    userProfile?.soundEnabled,
    isThreadOrGlobalMuted,
    enqueueIncomingMessageToast,
  ]);

  useEffect(() => {
    if (!mentionToast) return;
    const timer = window.setTimeout(() => {
      setMentionToast((cur) => (cur?.id === mentionToast.id ? null : cur));
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [mentionToast]);

  useEffect(() => {
    if (!appNoticeToast) return;
    const timer = window.setTimeout(() => {
      setAppNoticeToast((cur) => (cur?.id === appNoticeToast.id ? null : cur));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [appNoticeToast]);

  useEffect(() => {
    if (!voiceDisconnectToast) return;
    const timer = window.setTimeout(() => {
      setVoiceDisconnectToast((cur) =>
        cur?.id === voiceDisconnectToast.id ? null : cur
      );
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [voiceDisconnectToast]);

  useEffect(() => {
    const restoreTitle = () => {
      if (!document.hidden && document.title !== 'Voskchat') {
        document.title = 'Voskchat';
      }
    };
    window.addEventListener('focus', restoreTitle);
    document.addEventListener('visibilitychange', restoreTitle);
    return () => {
      window.removeEventListener('focus', restoreTitle);
      document.removeEventListener('visibilitychange', restoreTitle);
    };
  }, []);

  const { unreadByChannel, mentionUnreadByChannel } = useMemo(() => {
    const counts: Record<string, number> = {};
    const mentions: Record<string, number> = {};
    if (authUser && readCursorsHydratedUid !== selfUid) {
      return { unreadByChannel: counts, mentionUnreadByChannel: mentions };
    }
    const selfHandle = selfMember.username.trim().toLowerCase();
    const combinedById = new Map<
      string,
      ChannelMessageStub & { rawContent?: string }
    >();
    channelMessageStubs.forEach((stub) => combinedById.set(stub.id, stub));
    channelMessages.forEach((msg) =>
      combinedById.set(msg.id, {
        id: msg.id,
        serverId: msg.serverId,
        channelId: msg.channelId,
        authorId: msg.authorId,
        authorName: msg.authorName,
        hasEveryone: hasEveryoneMention(msg.content),
        rawContent: msg.content,
        createdAtMs: msg.createdAtMs,
      })
    );

    const activeTextKey =
      isChatViewVisible &&
      (destination.kind === 'text' ||
        (destination.kind === 'voice' && isVoiceChatOpen))
        ? `${destination.serverId}::${destination.channelId}`
        : null;

    const cursors = readCursors.uid === selfUid ? readCursors.channels : {};

    combinedById.forEach((stub) => {
      if (!stub.serverId || !stub.channelId || stub.authorId === selfUid) return;
      const chKey = `${stub.serverId}::${stub.channelId}`;
      if (chKey === activeTextKey) return;
      const readAt = cursors[chKey] ?? 0;
      if (stub.createdAtMs > readAt) {
        counts[chKey] = (counts[chKey] ?? 0) + 1;
        const isMention =
          Boolean(stub.hasEveryone) ||
          (Boolean(selfHandle) &&
            Boolean(stub.mentionedHandles?.includes(selfHandle))) ||
          (Boolean(stub.rawContent) &&
            hasUserMention(stub.rawContent!, selfMember.username));
        if (isMention) {
          mentions[chKey] = (mentions[chKey] ?? 0) + 1;
        }
      }
    });

    return { unreadByChannel: counts, mentionUnreadByChannel: mentions };
  }, [
    channelMessageStubs,
    channelMessages,
    readCursors,
    readCursorsHydratedUid,
    authUser,
    selfUid,
    selfMember.username,
    isChatViewVisible,
    destination,
    isVoiceChatOpen,
  ]);

  const { unreadByServer, mentionUnreadByServer } = useMemo(() => {
    const totals: Record<string, number> = {};
    const mentionTotals: Record<string, number> = {};
    const visibleChannelSet = new Set<string>();
    servers.forEach((srv) => {
      srv.textChannels.forEach((tc) => {
        visibleChannelSet.add(`${srv.id}::${tc.id}`);
      });
    });

    Object.entries(unreadByChannel).forEach(([chKey, count]) => {
      if (!visibleChannelSet.has(chKey) || count <= 0) return;
      const sepIndex = chKey.indexOf('::');
      if (sepIndex <= 0) return;
      const srvId = chKey.slice(0, sepIndex);
      totals[srvId] = (totals[srvId] ?? 0) + count;
    });

    Object.entries(mentionUnreadByChannel).forEach(([chKey, count]) => {
      if (!visibleChannelSet.has(chKey) || count <= 0) return;
      const sepIndex = chKey.indexOf('::');
      if (sepIndex <= 0) return;
      const srvId = chKey.slice(0, sepIndex);
      mentionTotals[srvId] = (mentionTotals[srvId] ?? 0) + count;
    });

    return { unreadByServer: totals, mentionUnreadByServer: mentionTotals };
  }, [servers, unreadByChannel, mentionUnreadByChannel]);

  const { unreadByDm, unreadDmNotifications } = useMemo(() => {
    const counts: Record<string, number> = {};
    if (authUser && readCursorsHydratedUid !== selfUid) {
      return { unreadByDm: counts, unreadDmNotifications: [] };
    }
    const latestByPeer = new Map<
      string,
      { latestMs: number; latestMsg: DirectMessage }
    >();
    const activeDmUid =
      isChatViewVisible && destination.kind === 'dm' ? destination.peerUid : null;
    const cursors = readCursors.uid === selfUid ? readCursors.dms : {};

    dmMessages.forEach((m) => {
      if (m.fromUid === selfUid || m.toUid !== selfUid) return;
      if (blockedUidSet.has(m.fromUid)) return;
      if (m.fromUid === activeDmUid) return;
      const readAt = cursors[m.fromUid] ?? 0;
      if (m.createdAtMs > readAt) {
        counts[m.fromUid] = (counts[m.fromUid] ?? 0) + 1;
        const existing = latestByPeer.get(m.fromUid);
        if (!existing || m.createdAtMs > existing.latestMs) {
          latestByPeer.set(m.fromUid, {
            latestMs: m.createdAtMs,
            latestMsg: m,
          });
        }
      }
    });

    const notifications: UnreadDmNotification[] = Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([peerUid, count]) => {
        const meta = latestByPeer.get(peerUid);
        const found = allMembersWithSelf.find((m) => m.uid === peerUid);
        const peer: MemberPresence = found ?? {
          uid: peerUid,
          displayName: meta?.latestMsg.authorName || 'Member',
          username: 'member',
          avatar:
            meta?.latestMsg.authorAvatar || CARTOON_AVATAR_PRESETS[0].image,
          status: 'online',
          customStatus: '',
          isDirectoryListed: true,
          activeVoiceServerId: '',
          activeVoiceChannelId: '',
          isMuted: false,
          isDeafened: false,
          isSharingScreen: false,
        };
        return {
          peer,
          count,
          latestMs: meta?.latestMs ?? 0,
        };
      })
      .sort((a, b) => b.latestMs - a.latestMs)
      .map(({ peer, count }) => ({ peer, count }));

    return { unreadByDm: counts, unreadDmNotifications: notifications };
  }, [
    dmMessages,
    readCursors,
    readCursorsHydratedUid,
    authUser,
    selfUid,
    isChatViewVisible,
    destination,
    allMembersWithSelf,
  ]);

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('voskchat_read_notifs_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });
  const [pulseNotifTick, setPulseNotifTick] = useState(0);

  useEffect(() => pulseStore.subscribe(() => setPulseNotifTick((t) => t + 1)), []);

  const persistReadNotifIds = useCallback((next: string[]) => {
    const trimmed = next.slice(-200);
    setReadNotifIds(trimmed);
    try {
      window.localStorage.setItem('voskchat_read_notifs_v1', JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const notificationItems = useMemo<AppNotificationItem[]>(() => {
    const list: AppNotificationItem[] = [];
    const readSet = new Set(readNotifIds);
    const selfHandle = slugHandle(selfMember.username || selfMember.displayName);

    // 1. Unread Direct Messages
    unreadDmNotifications.forEach(({ peer, count }) => {
      const latest = dmMessages
        .filter((m) => m.fromUid === peer.uid && m.toUid === selfUid)
        .sort((a, b) => b.createdAtMs - a.createdAtMs)[0];
      const id = `dm_${peer.uid}_${latest?.createdAtMs ?? count}`;
      list.push({
        id,
        category: 'dm',
        title: `${peer.displayName}${count > 1 ? ` (${count})` : ''}`,
        body: latest ? summarizeMessageForSearch(latest.content) || 'Sent a message' : 'Sent you a direct message',
        avatar: peer.avatar,
        accent: '#4B55F6',
        createdAtMs: latest?.createdAtMs ?? Date.now(),
        unread: !readSet.has(id),
        actionLabel: 'Open DM',
        onAction: () => {
          setNavMode('home');
          setDestination({ kind: 'dm', peerUid: peer.uid });
        },
      });
    });

    // 2. Incoming Gifts (Vcoin, Decorations, Vosk+)
    pendingGifts.forEach((gift) => {
      const id = `gift_${gift.id}`;
      const giftLabel =
        gift.giftKind === 'decoration'
          ? `Sent "${gift.decorationName || 'Avatar Decoration'}"`
          : gift.giftKind === 'voskplus'
            ? `Gifted Vosk+ ${gift.voskPlusTier === 'plus' ? 'Plus' : 'Basic'}`
            : `Sent you ${gift.amount} Vcoin`;
      list.push({
        id,
        category: 'gift',
        title: `Gift from ${gift.fromName}`,
        body: gift.note ? `${giftLabel} — "${gift.note}"` : giftLabel,
        avatar: gift.fromAvatar,
        accent: '#FDE047',
        createdAtMs: gift.createdAtMs,
        unread: !readSet.has(id),
        actionLabel: 'Claim Gift',
        onAction: () => setIsGiftModalOpen(true),
      });
    });

    // 3. Pending Incoming Friend Requests
    friendRelations
      .filter((r) => r.status === 'pending' && r.toUid === selfUid)
      .forEach((rel) => {
        const sender = allMembersWithSelf.find((m) => m.uid === rel.fromUid);
        const id = `friend_req_${rel.id}`;
        list.push({
          id,
          category: 'friend',
          title: sender?.displayName || 'Friend Request',
          body: sender
            ? `@${sender.username} wants to be friends on Voskchat`
            : 'Sent you a friend request',
          avatar: sender?.avatar,
          accent: '#FF6B9E',
          createdAtMs: Date.now() - 1000,
          unread: !readSet.has(id),
          actionLabel: 'Accept',
          onAction: () => {
            handleAcceptFriend(rel.id);
          },
          secondaryActionLabel: 'View Friends',
          onSecondaryAction: () => {
            setIsNotifOpen(false);
            setNavMode('home');
            setDestination({ kind: 'friends' });
          },
        });
      });

    // 4. Server @mentions
    Object.entries(mentionUnreadByChannel).forEach(([chKey, count]) => {
      if (!count || count <= 0) return;
      const [srvId, chId] = chKey.split(':');
      const srv = servers.find((s) => s.id === srvId);
      const ch = srv?.textChannels.find((c) => c.id === chId);
      if (!srv || !ch) return;
      const id = `mention_${chKey}_${count}`;
      list.push({
        id,
        category: 'mention',
        title: `Mentioned in #${ch.name}`,
        body: `${count} unread mention${count > 1 ? 's' : ''} in ${srv.name}`,
        avatar: srv.iconUrl,
        accent: '#FB923C',
        createdAtMs: Date.now() - 2000,
        unread: !readSet.has(id),
        actionLabel: 'Go to Channel',
        onAction: () => {
          setNavMode('server');
          setActiveServerId(srv.id);
          setDestination({ kind: 'text', serverId: srv.id, channelId: ch.id });
        },
      });
    });

    // 5. Real Pulse Followers
    const followers = pulseStore.getFollowers(selfHandle);
    followers.forEach((f) => {
      const id = `pulse_follow_${f.uid}_${f.followedAtMs}`;
      list.push({
        id,
        category: 'follow',
        title: `${f.displayName} followed you`,
        body: `@${f.handle} started following your Pulse profile`,
        avatar: f.avatar,
        accent: '#48E58B',
        createdAtMs: f.followedAtMs,
        unread: !readSet.has(id),
        actionLabel: 'Open Pulse',
        onAction: () => {
          setFocusedPulseId(null);
          setNavMode('home');
          setDestination({ kind: 'explore' });
        },
      });
    });

    // 6. Real Pulse Comments by other users on your drops
    const pulseSnap = pulseStore.getSnapshot();
    const myDropIds = new Set(
      pulseSnap.userDrops
        .filter((d) => d.ownerUid === selfUid || d.creatorHandle.toLowerCase() === selfHandle)
        .map((d) => d.id)
    );
    Object.entries(pulseSnap.commentsByDropId).forEach(([dropId, comments]) => {
      if (!myDropIds.has(dropId)) return;
      comments
        .filter((c) => c.authorUid !== selfUid)
        .slice(0, 5)
        .forEach((c) => {
          const id = `pulse_comment_${c.id}`;
          list.push({
            id,
            category: 'pulse',
            title: `${c.authorName} commented`,
            body: c.text,
            avatar: c.authorAvatar,
            accent: '#38BDF8',
            createdAtMs: c.createdAtMs,
            unread: !readSet.has(id),
            actionLabel: 'View Drop',
            onAction: () => {
              setFocusedPulseId(dropId);
              setNavMode('home');
              setDestination({ kind: 'explore' });
            },
          });
        });
    });

    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [
    readNotifIds,
    unreadDmNotifications,
    dmMessages,
    selfUid,
    pendingGifts,
    friendRelations,
    allMembersWithSelf,
    mentionUnreadByChannel,
    servers,
    selfMember.username,
    selfMember.displayName,
    pulseNotifTick,
  ]);

  const notificationsContextValue = useMemo(
    () => ({
      items: notificationItems,
      unreadCount: notificationItems.filter((i) => i.unread).length,
      isOpen: isNotifOpen,
      toggleOpen: () => setIsNotifOpen((v) => !v),
      setOpen: setIsNotifOpen,
      markRead: (id: string) => {
        if (!readNotifIds.includes(id)) {
          persistReadNotifIds([...readNotifIds, id]);
        }
      },
      markAllRead: () => {
        const merged = new Set([...readNotifIds, ...notificationItems.map((i) => i.id)]);
        persistReadNotifIds(Array.from(merged));
      },
      isSilenced: isNotificationsGloballySilenced,
      mutedThreadCount: notificationMutePrefs.mutedThreads.length,
      onToggleSilence: () => {
        persistNotificationMutePrefs((prev) => ({
          ...prev,
          globalMutedForever: !(
            prev.globalMutedForever || prev.globalMutedUntilMs > Date.now()
          ),
          globalMutedUntilMs: 0,
        }));
      },
      onClearAllMutes: () => {
        persistNotificationMutePrefs(() => ({
          globalMutedForever: false,
          globalMutedUntilMs: 0,
          mutedThreads: [],
        }));
      },
    }),
    [
      notificationItems,
      isNotifOpen,
      readNotifIds,
      persistReadNotifIds,
      isNotificationsGloballySilenced,
      notificationMutePrefs.mutedThreads.length,
      persistNotificationMutePrefs,
    ]
  );

  const handleSaveProfile = async (draft: OnboardingDraft) => {
    setOnboardingError(null);
    setIsSavingOnboarding(true);
    try {
      const uid = authUser?.uid ?? 'local_preview';
      const email = authUser?.email ?? 'member@cadence.chat';
      const resolvedJoinedAt =
        userProfile?.createdAt ??
        authUser?.createdAt ??
        memberJoinedAtMap[uid] ??
        new Date().toISOString();
      const payload: UserProfile = {
        ...buildUserProfilePayload(uid, email, draft),
        createdAt: resolvedJoinedAt,
        avatarDecoration:
          userProfile?.avatarDecoration ??
          questStateRef.current.equippedDecorationId ??
          null,
      };

      if (authUser) {
        try {
          await supabaseDb.upsertUserProfile(payload);
          await Promise.all([
            supabaseDb.upsertMember({
              uid,
              displayName: payload.displayName,
              username: payload.username,
              avatar: payload.avatar,
              banner: payload.banner ?? '',
              status: payload.status,
              customStatus: payload.customStatus,
              isDirectoryListed: true,
              activeVoiceServerId: activeVoice?.serverId ?? '',
              activeVoiceChannelId: activeVoice?.channelId ?? '',
              isMuted,
              isDeafened,
              isSharingScreen,
            }),
            supabaseDb
              .saveUserProfileBanner(uid, payload.banner ?? '')
              .catch(() => undefined),
            supabaseDb
              .saveUserProfileTheme(uid, payload.profileTheme ?? null)
              .catch(() => undefined),
            supabaseDb
              .saveUserAboutMe(uid, payload.aboutMe ?? '')
              .catch(() => undefined),
            supabaseDb
              .saveUserJoinedAt(uid, resolvedJoinedAt)
              .catch(() => undefined),
          ]);
          setSchemaMissing(false);
        } catch (err) {
          if (err instanceof MissingSchemaError) {
            setSchemaMissing(true);
          } else {
            throw err;
          }
        }
      }

      setMemberJoinedAtMap((prev) =>
        prev[uid] === resolvedJoinedAt ? prev : { ...prev, [uid]: resolvedJoinedAt }
      );
      setUserProfile(payload);
      saveCachedUserProfile(uid, payload);
      setIsCheckingProfile(false);
      setProfileLookupState('onboarded');
      setThemeMode(profileThemeToMode(payload.theme));
      setMemberBannersMap((prev) => {
        const next = { ...prev };
        if (payload.banner) {
          next[uid] = payload.banner;
        } else {
          delete next[uid];
        }
        return next;
      });
      setMemberProfileThemeMap((prev) => {
        const next = { ...prev };
        if (payload.profileTheme) {
          next[uid] = payload.profileTheme;
        } else {
          delete next[uid];
        }
        return next;
      });
      setMemberAboutMeMap((prev) => {
        const next = { ...prev };
        const cleanBio = payload.aboutMe?.trim() ?? '';
        if (cleanBio) {
          next[uid] = cleanBio;
        } else {
          delete next[uid];
        }
        return next;
      });
      setMembers((prev) =>
        prev.map((m) =>
          m.uid === uid
            ? {
                ...m,
                displayName: payload.displayName,
                username: payload.username,
                avatar: payload.avatar,
                banner: payload.banner ?? '',
                aboutMe: payload.aboutMe ?? '',
                profileTheme: payload.profileTheme ?? null,
                status: payload.status,
                customStatus: payload.customStatus,
              }
            : m
        )
      );
      presenceRef.current?.sendChatSignal({
        kind: 'profile_update',
        uid,
        displayName: payload.displayName,
        username: payload.username,
        avatar: payload.avatar,
        banner: payload.banner ?? '',
        aboutMe: payload.aboutMe ?? '',
        profileTheme: payload.profileTheme ?? null,
        status: payload.status,
        customStatus: payload.customStatus,
      });
      if (viewRef.current !== 'app') {
        setShowAppSplash(true);
      }
    } catch (error) {
      setOnboardingError(
        error instanceof Error ? error.message : 'Unable to save profile.'
      );
    } finally {
      setIsSavingOnboarding(false);
    }
  };

  const canUserManageServer = (
    srv: DiscordServer | null | undefined
  ): boolean => {
    if (!srv) return false;
    if (isSelfPrivileged) return true;
    // Public Voskchat Lounge is restricted to Hub Owners & Managers
    if (srv.id === DEFAULT_COMMUNITY_SERVER.id) return false;
    if (srv.ownerId === selfUid) return true;
    const role = srv.memberRoles?.[selfUid];
    if (role === 'admin' || role === 'moderator') return true;
    if (canActorManageAnyRole(srv, selfUid, false)) return true;
    return (
      hasPermission(srv, selfUid, 'manage_server') ||
      hasPermission(srv, selfUid, 'manage_channels') ||
      hasPermission(srv, selfUid, 'manage_members')
    );
  };

  const getSelfTimeoutMessage = (
    srv: DiscordServer | null | undefined
  ): string | null => {
    if (!srv || canUserManageServer(srv)) return null;
    const until = srv.timeouts?.[selfUid] ?? 0;
    if (until <= Date.now()) return null;
    const mins = Math.max(1, Math.ceil((until - Date.now()) / 60000));
    return `You are timed out in this server (${mins}m remaining).`;
  };

  const getChannelWriteBlockedReason = (
    srv: DiscordServer | null | undefined,
    channel:
      | {
          id?: string;
          categoryId?: string;
          allowedWriteRoles?: ChannelPermissionRole[];
          permissionOverwrites?: DiscordServer['textChannels'][number]['permissionOverwrites'];
        }
      | null
      | undefined
  ): string | null => {
    if (!srv || !channel) return null;
    if (canUserWriteInChannel(srv, channel, selfUid, isSelfPrivileged)) {
      return null;
    }
    if (isChannelRoleRestricted(channel.allowedWriteRoles)) {
      return `Only ${formatAllowedRolesSummary(
        channel.allowedWriteRoles
      )} can send messages in this channel.`;
    }
    return 'You do not have permission to send messages in this channel.';
  };

  const getVoiceSpeakBlockedReason = (
    srv: DiscordServer | null | undefined,
    channel:
      | {
          id: string;
          kind?: 'voice' | 'chilling';
          categoryId?: string;
          allowedSpeakRoles?: ChannelPermissionRole[];
          permissionOverwrites?: DiscordServer['voiceChannels'][number]['permissionOverwrites'];
        }
      | null
      | undefined
  ): string | null => {
    if (!srv || !channel) return null;
    if (srv.id === DEFAULT_COMMUNITY_SERVER.id && isChillingChannel(channel)) {
      return null;
    }
    if (canUserSpeakInVoiceChannel(srv, channel, selfUid, isSelfPrivileged)) {
      return null;
    }
    if (isChannelRoleRestricted(channel.allowedSpeakRoles)) {
      return `Listen only · Only ${formatAllowedRolesSummary(
        channel.allowedSpeakRoles
      )} can speak here.`;
    }
    return 'Listen only · You do not have permission to speak in this channel.';
  };

  const pushSelfLiveTrack = (overrides: Partial<LivePresenceState>) => {
    if (!authUser || !presenceRef.current) return;
    const nextServerId =
      overrides.activeVoiceServerId ?? activeVoice?.serverId ?? '';
    const nextChannelId =
      overrides.activeVoiceChannelId ?? activeVoice?.channelId ?? '';
    let nextBot = overrides.summonedBot;
    if (nextBot === undefined) {
      if (nextServerId && nextChannelId) {
        const srv = servers.find((s) => s.id === nextServerId);
        const vc = srv?.voiceChannels.find((v) => v.id === nextChannelId);
        const isMusic =
          nextServerId === DEFAULT_COMMUNITY_SERVER.id &&
          Boolean(getMusicChannelKind(vc ?? { id: nextChannelId }));
        const botKind = !isMusic
          ? effectiveSummonedBotByVoiceKey[`${nextServerId}::${nextChannelId}`] ??
            null
          : null;
        nextBot = botKind
          ? { serverId: nextServerId, channelId: nextChannelId, botKind }
          : null;
      } else {
        nextBot = null;
      }
    }
    const payload: LivePresenceState = {
      uid: authUser.uid,
      activeVoiceServerId: nextServerId,
      activeVoiceChannelId: nextChannelId,
      isMuted: overrides.isMuted ?? isMuted,
      isDeafened: overrides.isDeafened ?? isDeafened,
      isSharingScreen: overrides.isSharingScreen ?? isSharingScreen,
      status: overrides.status ?? userProfile?.status ?? 'online',
      isOwner: isSelfOwner,
      hubRole: selfHubRole,
      voskPlusTier:
        overrides.voskPlusTier !== undefined
          ? overrides.voskPlusTier
          : getActiveVoskPlusTier(questStateRef.current.voskPlus),
      aboutMe:
        overrides.aboutMe !== undefined
          ? overrides.aboutMe
          : userProfile?.aboutMe?.trim() || '',
      profileTheme:
        overrides.profileTheme !== undefined
          ? overrides.profileTheme
          : userProfile?.profileTheme ?? null,
      avatarDecoration:
        overrides.avatarDecoration !== undefined
          ? overrides.avatarDecoration
          : normalizeDecorationId(
              questState.equippedDecorationId ?? userProfile?.avatarDecoration
            ),
      listeningActivity:
        overrides.listeningActivity !== undefined
          ? overrides.listeningActivity
          : selfListeningActivity,
      gameActivity:
        overrides.gameActivity !== undefined
          ? overrides.gameActivity
          : selfGameActivity,
      summonedBot: nextBot,
    };
    lastTrackedEffectKeyRef.current = JSON.stringify(payload);
    presenceRef.current.updateTrack(payload);
  };

  const handleJoinVoice = (
    serverId: string,
    channelId: string,
    options?: { skipJoinCue?: boolean }
  ) => {
    const isJoiningNewChannel =
      activeVoice?.serverId !== serverId || activeVoice?.channelId !== channelId;
    const targetSrv = servers.find((s) => s.id === serverId);
    const timeoutErr = getSelfTimeoutMessage(targetSrv);
    if (timeoutErr) {
      setChatSlowmodeNotice(timeoutErr);
      return;
    }
    const targetVc = targetSrv?.voiceChannels.find((v) => v.id === channelId);
    const enteringMusicKind =
      serverId === DEFAULT_COMMUNITY_SERVER.id
        ? getMusicChannelKind(targetVc ?? { id: channelId })
        : null;
    const enteringChilling = Boolean(enteringMusicKind);
    const canSpeakHere = canUserSpeakInVoiceChannel(
      targetSrv,
      targetVc ?? { id: channelId },
      selfUid,
      isSelfPrivileged
    );

    let nextSharingScreen = isSharingScreen;
    if (enteringChilling && (isSharingScreen || screenStream)) {
      screenStream?.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      setIsSharingScreen(false);
      nextSharingScreen = false;
    }

    let nextMuted = isMuted;
    if (enteringChilling || !canSpeakHere) {
      if (!isMuted) {
        wasAutoMutedByChillingRef.current = true;
      }
      nextMuted = true;
      setIsMuted(true);
      if (enteringMusicKind) {
        lofiPlayer.start(MUSIC_STATION_BY_KIND[enteringMusicKind].id);
        lofiPlayer.setMuted(isDeafened);
      }
    } else if (wasAutoMutedByChillingRef.current) {
      wasAutoMutedByChillingRef.current = false;
      nextMuted = isDeafened;
      setIsMuted(nextMuted);
    }

    setNavMode('server');
    setActiveServerId(serverId);
    setIsVoiceMembersOpen(false);
    setDestination({ kind: 'voice', serverId, channelId });
    if (isJoiningNewChannel) {
      setVoiceSessionSeq((n) => n + 1);
    }
    setActiveVoice({ serverId, channelId });
    setIsMobileSidebarOpen(false);
    voiceRtcRef.current?.resumeAudioPlayback();
    soundboardEngine.unlock();

    if (isJoiningNewChannel && !options?.skipJoinCue) {
      playVoiceJoinCue(userProfile?.soundEnabled === false);
    }

    if (authUser) {
      const existingRoomBot = !enteringChilling
        ? effectiveSummonedBotByVoiceKey[`${serverId}::${channelId}`] ?? null
        : null;
      const selfStatus = userProfile?.status ?? 'online';
      pushSelfLiveTrack({
        activeVoiceServerId: serverId,
        activeVoiceChannelId: channelId,
        isMuted: nextMuted,
        isDeafened,
        isSharingScreen: nextSharingScreen,
        status: selfStatus,
        summonedBot: existingRoomBot
          ? { serverId, channelId, botKind: existingRoomBot }
          : null,
      });
      void syncMemberPresence(authUser.uid, {
        status: selfStatus,
        activeVoiceServerId: serverId,
        activeVoiceChannelId: channelId,
        isMuted: nextMuted,
        isDeafened,
        isSharingScreen: nextSharingScreen,
      });
    }
  };

  const handleDisconnectVoice = (options?: { skipNavigate?: boolean }) => {
    const wasInVoiceOrView =
      Boolean(activeVoice) || destination.kind === 'voice';
    screenStream?.getTracks().forEach((t) => t.stop());
    setScreenStream(null);
    setIsSharingScreen(false);
    setActiveVoice(null);
    setIsVoiceChatOpen(false);
    lofiPlayer.stop();
    soundboardEngine.stopAll();
    playVoiceLeaveCue(userProfile?.soundEnabled === false);

    if (!options?.skipNavigate && destination.kind === 'voice') {
      const currentSrv = servers.find((s) => s.id === destination.serverId);
      if (currentSrv?.textChannels[0]) {
        setNavMode('server');
        setActiveServerId(currentSrv.id);
        setDestination({
          kind: 'text',
          serverId: currentSrv.id,
          channelId: currentSrv.textChannels[0].id,
        });
      } else {
        setNavMode('home');
        setDestination({ kind: 'friends' });
      }
    }

    if (!options?.skipNavigate && wasInVoiceOrView) {
      setVoiceDisconnectToast({
        id: `${Date.now()}`,
        message: 'You have disconnected from the voice',
      });
    }

    let nextMuted = isMuted;
    if (wasAutoMutedByChillingRef.current) {
      wasAutoMutedByChillingRef.current = false;
      nextMuted = isDeafened;
      setIsMuted(nextMuted);
    }

    if (authUser) {
      const selfStatus = userProfile?.status ?? 'online';
      pushSelfLiveTrack({
        activeVoiceServerId: '',
        activeVoiceChannelId: '',
        isMuted: nextMuted,
        isDeafened,
        isSharingScreen: false,
        status: selfStatus,
        summonedBot: null,
      });
      void syncMemberPresence(authUser.uid, {
        status: selfStatus,
        activeVoiceServerId: '',
        activeVoiceChannelId: '',
        isMuted: nextMuted,
        isSharingScreen: false,
      });
    }
  };

  const handleToggleMute = () => {
    if (
      isActiveVoiceChilling ||
      activeVoiceSpeakRestrictedReason ||
      isServerVoiceMuted ||
      isServerVoiceDeafened
    ) {
      setIsMuted(true);
      if (isServerVoiceDeafened) {
        setIsDeafened(true);
      }
      return;
    }
    wasAutoMutedByChillingRef.current = false;
    const next = !isMuted;
    const nextMicEnabled =
      !next &&
      !effectiveIsDeafened &&
      (voiceSettings.inputMode === 'voice_activity' || isPttActive);
    micStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = nextMicEnabled;
    });
    voiceRtcRef.current?.setSelfMuted(!nextMicEnabled);
    if (!nextMicEnabled) {
      setSelfSpeaking(false);
    }
    setIsMuted(next);
    if (authUser) {
      pushSelfLiveTrack({ isMuted: next });
      void syncMemberPresence(authUser.uid, { isMuted: next });
    }
  };

  const handleToggleDeafen = () => {
    if (isServerVoiceDeafened) {
      setIsDeafened(true);
      setIsMuted(true);
      return;
    }
    const nextDeafen = !isDeafened;
    const nextMute =
      isActiveVoiceChilling ||
      activeVoiceSpeakRestrictedReason ||
      isServerVoiceMuted
        ? true
        : nextDeafen
        ? true
        : isMuted;
    const nextMicEnabled =
      !nextMute &&
      !nextDeafen &&
      !isServerVoiceDeafened &&
      (voiceSettings.inputMode === 'voice_activity' || isPttActive);
    micStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = nextMicEnabled;
    });
    voiceRtcRef.current?.setDeafened(nextDeafen || isServerVoiceDeafened);
    voiceRtcRef.current?.setSelfMuted(!nextMicEnabled);
    if (!nextMicEnabled) {
      setSelfSpeaking(false);
    }
    setIsDeafened(nextDeafen);
    setIsMuted(nextMute);
    if (authUser) {
      pushSelfLiveTrack({ isMuted: nextMute, isDeafened: nextDeafen });
      void syncMemberPresence(authUser.uid, {
        isDeafened: nextDeafen,
        isMuted: nextMute,
      });
    }
  };

  const toggleMuteActionRef = useRef(handleToggleMute);
  toggleMuteActionRef.current = handleToggleMute;
  const toggleDeafenActionRef = useRef(handleToggleDeafen);
  toggleDeafenActionRef.current = handleToggleDeafen;

  // Global Voice Keybinds: Push to Talk (hold), Toggle Mute, Toggle Deafen
  useEffect(() => {
    if (!activeVoice || isSettingsOpen) {
      if (pttReleaseTimerRef.current) {
        window.clearTimeout(pttReleaseTimerRef.current);
        pttReleaseTimerRef.current = null;
      }
      setIsPttActive(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (
        !e.repeat &&
        voiceSettings.toggleMuteKeyCode &&
        e.code === voiceSettings.toggleMuteKeyCode
      ) {
        e.preventDefault();
        toggleMuteActionRef.current();
        return;
      }

      if (
        !e.repeat &&
        voiceSettings.toggleDeafenKeyCode &&
        e.code === voiceSettings.toggleDeafenKeyCode
      ) {
        e.preventDefault();
        toggleDeafenActionRef.current();
        return;
      }

      if (
        voiceSettings.inputMode === 'push_to_talk' &&
        voiceSettings.pttKeyCode &&
        e.code === voiceSettings.pttKeyCode
      ) {
        if (pttReleaseTimerRef.current) {
          window.clearTimeout(pttReleaseTimerRef.current);
          pttReleaseTimerRef.current = null;
        }
        setIsPttActive(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        voiceSettings.inputMode !== 'push_to_talk' ||
        !voiceSettings.pttKeyCode ||
        e.code !== voiceSettings.pttKeyCode
      ) {
        return;
      }
      const delay = Math.max(0, voiceSettings.pttReleaseDelayMs);
      if (pttReleaseTimerRef.current) {
        window.clearTimeout(pttReleaseTimerRef.current);
      }
      if (delay === 0) {
        setIsPttActive(false);
      } else {
        pttReleaseTimerRef.current = window.setTimeout(() => {
          pttReleaseTimerRef.current = null;
          setIsPttActive(false);
        }, delay);
      }
    };

    const onBlur = () => {
      if (pttReleaseTimerRef.current) {
        window.clearTimeout(pttReleaseTimerRef.current);
        pttReleaseTimerRef.current = null;
      }
      setIsPttActive(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      if (pttReleaseTimerRef.current) {
        window.clearTimeout(pttReleaseTimerRef.current);
        pttReleaseTimerRef.current = null;
      }
    };
  }, [activeVoice, isSettingsOpen, voiceSettings]);

  const attachAndStartScreenStream = (stream: MediaStream) => {
    const vTrack = stream.getVideoTracks()[0];
    if (vTrack && 'contentHint' in vTrack) {
      try {
        // 'motion' keeps stable 30 FPS instead of Chromium throttling to ~6-15 FPS
        vTrack.contentHint = 'motion';
      } catch {
        // Ignore unsupported contentHint
      }
    }
    const aTrack = stream.getAudioTracks()[0];
    if (aTrack && 'contentHint' in aTrack) {
      try {
        aTrack.contentHint = 'music';
      } catch {
        // Ignore unsupported contentHint
      }
    }

    vTrack?.addEventListener('ended', () => {
      setScreenStream(null);
      setIsSharingScreen(false);
      if (authUser) {
        pushSelfLiveTrack({ isSharingScreen: false });
        void syncMemberPresence(authUser.uid, { isSharingScreen: false });
      }
    });

    setScreenStream(stream);
    setIsSharingScreen(true);
    if (authUser) {
      pushSelfLiveTrack({ isSharingScreen: true });
      void syncMemberPresence(authUser.uid, { isSharingScreen: true });
    }
  };

  const handleSelectDesktopScreenSource = async (
    source: DesktopDisplaySource,
    withAudio: boolean
  ) => {
    setIsDesktopScreenPickerOpen(false);
    const desktopBridge = (
      window as unknown as {
        voskDesktop?: {
          selectDisplaySource?: (p: { sourceId: string; withAudio: boolean }) => Promise<unknown>;
          clearDisplaySource?: () => Promise<unknown>;
        };
      }
    ).voskDesktop;

    if (!desktopBridge?.selectDisplaySource || !navigator.mediaDevices?.getDisplayMedia) {
      return;
    }

    try {
      await desktopBridge.selectDisplaySource({
        sourceId: source.id,
        withAudio,
      });

      const audioConstraints = withAudio
        ? {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          }
        : false;

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            frameRate: { ideal: 30, min: 30, max: 60 },
            width: { ideal: 1920, max: 2560 },
            height: { ideal: 1080, max: 1440 },
          },
          audio: audioConstraints,
        });
      } catch {
        try {
          await desktopBridge.selectDisplaySource({
            sourceId: source.id,
            withAudio,
          });
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: withAudio,
          });
        } catch {
          await desktopBridge.selectDisplaySource({
            sourceId: source.id,
            withAudio: false,
          });
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false,
          });
        }
      }

      attachAndStartScreenStream(stream);
    } catch {
      void desktopBridge.clearDisplaySource?.();
    }
  };

  const handleToggleScreenShare = async () => {
    if (!isSharingScreen && isActiveVoiceChilling) {
      return;
    }
    if (isSharingScreen) {
      screenStream?.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      setIsSharingScreen(false);
      if (authUser) {
        pushSelfLiveTrack({ isSharingScreen: false });
        void syncMemberPresence(authUser.uid, { isSharingScreen: false });
      }
      return;
    }

    // On desktop Electron app, open our Discord-style window/screen picker first
    // so users choose exactly which application or display to share instead of auto-streaming the full screen.
    const desktopBridge = (
      window as unknown as {
        voskDesktop?: {
          isDesktop?: boolean;
          getDisplaySources?: () => Promise<DesktopDisplaySource[]>;
        };
      }
    ).voskDesktop;
    if (
      desktopBridge?.isDesktop &&
      typeof desktopBridge.getDisplaySources === 'function'
    ) {
      setIsDesktopScreenPickerOpen(true);
      return;
    }

    if (navigator.mediaDevices?.getDisplayMedia) {
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: {
              frameRate: { ideal: 30, min: 30, max: 60 },
              width: { ideal: 1920, max: 2560 },
              height: { ideal: 1080, max: 1440 },
            },
            audio: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getDisplayMedia({
              video: {
                frameRate: { ideal: 30, max: 60 },
                width: { ideal: 1920, max: 2560 },
                height: { ideal: 1080, max: 1440 },
              },
              audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              },
            });
          } catch {
            try {
              stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: true,
              });
            } catch {
              stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: false,
              });
            }
          }
        }

        attachAndStartScreenStream(stream);
        return;
      } catch (err: unknown) {
        const error = err as Error | undefined;
        const name = String(error?.name || '');
        const msg = String(error?.message || '').toLowerCase();

        // If user explicitly pressed Cancel on native picker, exit cleanly
        if (
          (name === 'NotAllowedError' || name === 'AbortError') &&
          !msg.includes('permissions policy') &&
          !msg.includes('disallowed')
        ) {
          return;
        }
      }
    }

    // Open ScreenSharePickerModal so user can choose to open in full tab to pick their screen or preview simulated stream
    setIsScreenSharePickerModalOpen(true);
  };

  const handleStartFallbackScreenShare = () => {
    const stream = createSimulatedScreenStream({
      title: activeVoice ? 'Voice Channel Screen' : 'Desktop Share',
      authorName: selfMember.displayName,
    });

    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      setScreenStream(null);
      setIsSharingScreen(false);
      if (authUser) {
        pushSelfLiveTrack({ isSharingScreen: false });
        void syncMemberPresence(authUser.uid, { isSharingScreen: false });
      }
    });

    setScreenStream(stream);
    setIsSharingScreen(true);
    if (authUser) {
      pushSelfLiveTrack({ isSharingScreen: true });
      void syncMemberPresence(authUser.uid, { isSharingScreen: true });
    }
  };

  const handleCreateServer = (name: string) => {
    const clean = name.trim().slice(0, ACCOUNT_LIMITS.SERVER_NAME_MAX);
    const words = clean.split(/\s+/).filter(Boolean);
    const shortCode =
      words.length >= 2
        ? `${words[0][0]}${words[1][0]}`.toUpperCase()
        : clean.slice(0, 2).toUpperCase();
    const id = `srv-${Date.now()}`;
    const inviteCode = generateInviteCode().toLowerCase();
    const newSrv: DiscordServer = {
      id,
      ownerId: selfUid,
      name: clean,
      shortCode,
      isPublic: false,
      inviteCode,
      memberIds: [selfUid],
      textChannels: [
        { id: `tc-${Date.now()}`, name: 'general', topic: `${clean} general chat` },
      ],
      voiceChannels: [
        { id: `vc-${Date.now()}`, name: 'General', kind: 'voice' },
      ],
    };

    setServers((prev) => [...prev, newSrv]);
    setSyncedServerIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId: id,
      action: 'upsert',
      server: newSrv,
    });

    if (authUser) {
      void supabaseDb.createServer(newSrv).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to create server:', err);
      });
    }

    setNavMode('server');
    setActiveServerId(id);
    setDestination({
      kind: 'text',
      serverId: id,
      channelId: newSrv.textChannels[0].id,
    });
  };

  const handleJoinServerByInvite = async (
    rawInput: string
  ): Promise<string | null> => {
    const code = extractInviteCode(rawInput);
    if (!code) {
      return 'Please enter a valid invite link or code.';
    }

    const existing = servers.find(
      (s) => s.inviteCode.toLowerCase() === code.toLowerCase()
    );
    if (existing?.bannedIds?.includes(selfUid) && !isSelfPrivileged && existing.ownerId !== selfUid) {
      return 'You are banned from this server.';
    }
    if (existing && existing.memberIds.includes(selfUid)) {
      setNavMode('server');
      setActiveServerId(existing.id);
      if (existing.textChannels[0]) {
        setDestination({
          kind: 'text',
          serverId: existing.id,
          channelId: existing.textChannels[0].id,
        });
      }
      return null;
    }

    if (!authUser) {
      if (existing) {
        setNavMode('server');
        setActiveServerId(existing.id);
        if (existing.textChannels[0]) {
          setDestination({
            kind: 'text',
            serverId: existing.id,
            channelId: existing.textChannels[0].id,
          });
        }
        return null;
      }
      return 'Sign in to join private servers via invite links.';
    }

    try {
      const joinedSrvRaw = await supabaseDb.joinServerByInvite(code, authUser.uid);
      if (!joinedSrvRaw) {
        return 'Invite code not found or expired.';
      }
      const joinedSrv = applyDefaultRolesToMember(joinedSrvRaw, authUser.uid);
      const nextLeft = loadLeftServerIds(selfUid).filter(
        (id) => id !== joinedSrv.id
      );
      saveLeftServerIds(selfUid, nextLeft);
      setServers((prev) =>
        prev.some((s) => s.id === joinedSrv.id)
          ? prev.map((s) => (s.id === joinedSrv.id ? joinedSrv : s))
          : [...prev, joinedSrv]
      );
      setSyncedServerIds((prev) =>
        prev.includes(joinedSrv.id) ? prev : [...prev, joinedSrv.id]
      );
      presenceRef.current?.sendChatSignal({
        kind: 'server_update',
        serverId: joinedSrv.id,
        action: 'join',
        server: joinedSrv,
        actorUid: authUser.uid,
      });
      void supabaseDb
        .listMembers()
        .then((nextMembers) => {
          if (nextMembers.length) setMembers(nextMembers);
        })
        .catch(() => undefined);
      setNavMode('server');
      setActiveServerId(joinedSrv.id);
      if (joinedSrv.textChannels[0]) {
        setDestination({
          kind: 'text',
          serverId: joinedSrv.id,
          channelId: joinedSrv.textChannels[0].id,
        });
      }
      return null;
    } catch (err) {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      if (err instanceof Error && err.message.startsWith('SERVER_BANNED:')) {
        return 'You are banned from this server.';
      }
      if (
        err instanceof Error &&
        err.message.startsWith('INVITE_RLS_BLOCKED:')
      ) {
        return 'Invite was found, but private server permissions in Supabase blocked joining. Run the updated supabase/schema.sql in Supabase SQL Editor.';
      }
      return 'Unable to join server with this invite right now.';
    }
  };

  // Auto-join pending ?invite=<code> once signed in and onboarded
  useEffect(() => {
    if (!authReady || !authUser || !userProfile?.onboardingCompleted) return;
    if (!pendingInviteCode) return;

    const code = pendingInviteCode;
    setPendingInviteCode(null);
    try {
      window.localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
      const url = new URL(window.location.href);
      if (url.searchParams.has('invite')) {
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore URL/storage errors
    }

    setView('app');
    void handleJoinServerByInvite(code);
  }, [authReady, authUser, userProfile?.onboardingCompleted, pendingInviteCode]);

  const handleServerRolesSynced = (nextSrv: DiscordServer) => {
    setServers((prev) =>
      prev.map((s) => (s.id === nextSrv.id ? nextSrv : s))
    );
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId: nextSrv.id,
      action: 'upsert',
      server: nextSrv,
      actorUid: selfUid,
    });
  };

  const handleSaveServerConfig = async (
    nextSrv: DiscordServer,
    previousInviteCode: string
  ) => {
    const existing = servers.find((s) => s.id === nextSrv.id);
    if (existing && !canUserManageServer(existing)) {
      throw new Error('Only the owner can edit this server.');
    }

    setServers((prev) =>
      prev.map((s) => (s.id === nextSrv.id ? nextSrv : s))
    );

    if (destination.kind === 'text' && destination.serverId === nextSrv.id) {
      if (!nextSrv.textChannels.some((tc) => tc.id === destination.channelId)) {
        if (nextSrv.textChannels[0]) {
          setDestination({
            kind: 'text',
            serverId: nextSrv.id,
            channelId: nextSrv.textChannels[0].id,
          });
        }
      }
    } else if (
      destination.kind === 'voice' &&
      destination.serverId === nextSrv.id
    ) {
      if (!nextSrv.voiceChannels.some((vc) => vc.id === destination.channelId)) {
        if (nextSrv.textChannels[0]) {
          setDestination({
            kind: 'text',
            serverId: nextSrv.id,
            channelId: nextSrv.textChannels[0].id,
          });
        }
      }
    }

    if (
      activeVoice &&
      activeVoice.serverId === nextSrv.id &&
      !nextSrv.voiceChannels.some((vc) => vc.id === activeVoice.channelId)
    ) {
      handleDisconnectVoice();
    }

    if (authUser) {
      await supabaseDb.updateServerConfig(nextSrv, previousInviteCode);
    }
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId: nextSrv.id,
      action: 'upsert',
      server: nextSrv,
    });
  };

  const handleDeleteServer = async (serverId: string) => {
    if (serverId === DEFAULT_COMMUNITY_SERVER.id) return;
    serverMutationEpochRef.current += 1;
    const prevServers = servers;
    const prevAdminServers = adminServers;
    if (activeVoice?.serverId === serverId) {
      handleDisconnectVoice({ skipNavigate: true });
    }
    setServers((prev) => prev.filter((s) => s.id !== serverId));
    setAdminServers((prev) => prev.filter((s) => s.id !== serverId));
    setSyncedServerIds((prev) => prev.filter((id) => id !== serverId));
    setNavMode('home');
    setActiveServerId(DEFAULT_COMMUNITY_SERVER.id);
    setDestination({ kind: 'friends' });
    if (authUser) {
      try {
        await supabaseDb.deleteServer(serverId);
      } catch (err) {
        if (err instanceof MissingSchemaError) {
          setSchemaMissing(true);
        } else {
          setServers(prevServers);
          setAdminServers(prevAdminServers);
          throw err;
        }
      }
    }
    presenceRef.current?.sendChatSignal({
      kind: 'server_delete',
      serverId,
    });
  };

  const handleLeaveServer = async (serverId: string) => {
    if (serverId === DEFAULT_COMMUNITY_SERVER.id) return;
    const srv = servers.find((s) => s.id === serverId);
    if (!srv || srv.ownerId === selfUid) return;
    serverMutationEpochRef.current += 1;
    if (activeVoice?.serverId === serverId) {
      handleDisconnectVoice({ skipNavigate: true });
    }
    const existingLeft = loadLeftServerIds(selfUid);
    if (!existingLeft.includes(serverId)) {
      saveLeftServerIds(selfUid, [...existingLeft, serverId]);
    }
    setServers((prev) => prev.filter((s) => s.id !== serverId));
    setSyncedServerIds((prev) => prev.filter((id) => id !== serverId));
    setNavMode('home');
    setActiveServerId(DEFAULT_COMMUNITY_SERVER.id);
    setDestination({ kind: 'friends' });
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId,
      action: 'leave',
      actorUid: selfUid,
    });
    if (authUser) {
      await supabaseDb.leaveServer(serverId, authUser.uid).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to leave server:', err);
      });
    }
  };

  const handleCreateChannel = (
    name: string,
    topic: string,
    kind: 'text' | 'voice',
    allowedRoles?: ChannelPermissionRole[]
  ) => {
    const srv = servers.find((s) => s.id === activeServerId);
    if (!srv || !canUserManageServer(srv)) return;

    const categoryId = channelModalTarget?.categoryId;
    const cleanName = name.trim().slice(0, ACCOUNT_LIMITS.CHANNEL_NAME_MAX);
    const id = `${kind === 'voice' ? 'vc' : 'tc'}-${Date.now()}`;
    const cleanRoles = sanitizeChannelPermissionRoles(allowedRoles);

    const nextText =
      kind === 'text'
        ? [
            ...srv.textChannels,
            {
              id,
              name: cleanName.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'channel',
              topic,
              ...(categoryId ? { categoryId } : {}),
              ...(cleanRoles ? { allowedWriteRoles: cleanRoles } : {}),
            },
          ]
        : srv.textChannels;

    const nextVoice =
      kind === 'voice'
        ? [
            ...srv.voiceChannels,
            {
              id,
              name: cleanName,
              kind: 'voice' as const,
              ...(categoryId ? { categoryId } : {}),
              ...(cleanRoles ? { allowedSpeakRoles: cleanRoles } : {}),
            },
          ]
        : srv.voiceChannels;

    serverMutationEpochRef.current += 1;
    const updatedSrv: DiscordServer = {
      ...srv,
      textChannels: nextText,
      voiceChannels: nextVoice,
    };
    setServers((prev) =>
      prev.map((s) => (s.id === srv.id ? updatedSrv : s))
    );
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId: srv.id,
      action: 'upsert',
      server: updatedSrv,
    });

    if (authUser) {
      void supabaseDb
        .updateServerChannels(srv.id, nextText, nextVoice, srv)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to update server channels:', err);
        });
    }

    if (kind === 'text') {
      setDestination({ kind: 'text', serverId: srv.id, channelId: id });
    }
  };

  const handleUpdateServerLayout = (nextSrv: DiscordServer) => {
    if (!canUserManageServer(nextSrv)) return;
    serverMutationEpochRef.current += 1;
    setServers((prev) =>
      prev.map((s) => (s.id === nextSrv.id ? nextSrv : s))
    );
    presenceRef.current?.sendChatSignal({
      kind: 'server_update',
      serverId: nextSrv.id,
      action: 'upsert',
      server: nextSrv,
    });
    if (authUser) {
      void supabaseDb
        .updateServerChannels(
          nextSrv.id,
          nextSrv.textChannels,
          nextSrv.voiceChannels,
          nextSrv
        )
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to persist server layout:', err);
        });
    }
  };

  const triggerServerSwitch = (srvId: string, channelId?: string) => {
    if (serverSwitchTimerRef.current !== null) {
      window.clearTimeout(serverSwitchTimerRef.current);
      serverSwitchTimerRef.current = null;
    }
    if (srvId !== activeServerId || navMode !== 'server') {
      setSwitchingServerId(srvId);
      serverSwitchTimerRef.current = window.setTimeout(() => {
        setSwitchingServerId((cur) => (cur === srvId ? null : cur));
        serverSwitchTimerRef.current = null;
      }, 280);
    }
    setNavMode('server');
    setActiveServerId(srvId);
    const target = servers.find((s) => s.id === srvId);
    const nextChannelId = channelId ?? target?.textChannels[0]?.id;
    if (nextChannelId) {
      setDestination({
        kind: 'text',
        serverId: srvId,
        channelId: nextChannelId,
      });
    }
  };

  const handleMarkServerAsRead = (serverId: string) => {
    const srv = servers.find((s) => s.id === serverId);
    if (!srv) return;
    const nowMs = getServerNowMs();
    setReadCursors((prev) => {
      const nextChannels = { ...(prev.uid === selfUid ? prev.channels : {}) };
      srv.textChannels.forEach((tc) => {
        nextChannels[`${serverId}::${tc.id}`] = nowMs;
      });
      srv.voiceChannels.forEach((vc) => {
        nextChannels[`${serverId}::${vc.id}`] = nowMs;
      });
      return { uid: selfUid, channels: nextChannels, dms: prev.uid === selfUid ? prev.dms : {} };
    });
    setAppNoticeToast({
      id: `read-${Date.now()}`,
      message: `Marked all channels in ${srv.name} as read.`,
    });
  };

  const handleCopyServerLink = async (srv: DiscordServer) => {
    const url = `${window.location.origin}/invite/${srv.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setAppNoticeToast({
        id: `copy-${Date.now()}`,
        message: `Invite link for ${srv.name} copied!`,
      });
    } catch {
      setAppNoticeToast({
        id: `copy-${Date.now()}`,
        message: `Invite link: ${url}`,
      });
    }
  };

  const handleReportServer = (srv: DiscordServer) => {
    setAppNoticeToast({
      id: `report-${Date.now()}`,
      message: `Report submitted for "${srv.name}". Our safety team will review it.`,
    });
  };

  const handleSendServerMessage = (
    serverId: string,
    channelId: string,
    content: string
  ) => {
    const srv = servers.find((s) => s.id === serverId);
    const timeoutErr = getSelfTimeoutMessage(srv);
    if (timeoutErr) {
      setChatSlowmodeNotice(timeoutErr);
      return;
    }

    const targetTc = srv?.textChannels.find((t) => t.id === channelId);
    const writeBlockedErr = getChannelWriteBlockedReason(srv, targetTc);
    if (writeBlockedErr) {
      setChatSlowmodeNotice(writeBlockedErr);
      return;
    }

    const slowSec = srv?.slowmodeSeconds ?? 0;
    if (slowSec > 0 && !canUserManageServer(srv)) {
      const rateKey = `${serverId}::${channelId}`;
      const lastSent = lastChannelMsgSentRef.current[rateKey] ?? 0;
      const elapsedSec = (Date.now() - lastSent) / 1000;
      if (elapsedSec < slowSec) {
        const waitSec = Math.max(1, Math.ceil(slowSec - elapsedSec));
        setChatSlowmodeNotice(
          `Slowmode is active (${slowSec}s). Wait ${waitSec}s before sending another message.`
        );
        return;
      }
      lastChannelMsgSentRef.current[rateKey] = Date.now();
    }
    setChatSlowmodeNotice(null);

    const nowMs = getServerNowMs();
    const id = `msg-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const timestampLabel = formatNowLabel();
    const clean = content.trim();
    if (!clean) return;

    const msg: ChannelMessage = {
      id,
      serverId,
      channelId,
      authorId: selfUid,
      authorName: selfMember.displayName,
      authorUsername: selfMember.username,
      authorAvatar: selfMember.avatar,
      content: clean,
      timestampLabel,
      reactions: [],
      createdAtMs: nowMs,
    };

    pendingLocalChannelMsgIdsRef.current.add(id);
    incrementTextQuestProgress();
    setChannelMessages((prev) => {
      const next = sortChannelMsgsChronologically([...prev, msg]);
      saveCachedServerMessages(serverId, next);
      return next;
    });
    sendTypingIndicator({ scope: 'channel', serverId, channelId }, false);
    presenceRef.current?.sendChatSignal({
      kind: 'channel_message',
      message: msg,
    });

    if (authUser) {
      void (async () => {
        try {
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
              const saved = await supabaseDb.sendServerMessage(msg);
              if (saved && saved.createdAtMs > channelServerMaxMsRef.current) {
                channelServerMaxMsRef.current = saved.createdAtMs;
              }
              return;
            } catch (err) {
              lastErr = err;
              if (err instanceof MissingSchemaError) {
                setSchemaMissing(true);
                return;
              }
              if (!isTransientNetworkError(err) || attempt === 2) break;
              await new Promise((r) => window.setTimeout(r, 1200 * (attempt + 1)));
            }
          }
          if (lastErr) console.error('Failed to send message:', lastErr);
        } finally {
          pendingLocalChannelMsgIdsRef.current.delete(id);
        }
      })();
    } else {
      pendingLocalChannelMsgIdsRef.current.delete(id);
    }
  };

  const handleEditServerMessage = (
    serverId: string,
    messageId: string,
    nextContent: string
  ) => {
    const clean = nextContent.trim();
    if (!clean) return;
    const target = channelMessages.find((m) => m.id === messageId);
    const channelId =
      target?.channelId ??
      (destination.kind === 'text' || destination.kind === 'voice'
        ? destination.channelId
        : '');
    setChannelMessages((prev) => {
      const next = prev.map((m) =>
        m.id === messageId ? { ...m, content: clean } : m
      );
      saveCachedServerMessages(serverId, next);
      return next;
    });
    presenceRef.current?.sendChatSignal({
      kind: 'channel_message_edit',
      serverId,
      channelId,
      messageId,
      content: clean,
    });
    if (authUser) {
      void supabaseDb
        .updateServerMessageContent(messageId, clean)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to edit message:', err);
        });
    }
  };

  const handleDeleteServerMessage = (serverId: string, messageId: string) => {
    setChannelMessages((prev) => {
      const next = prev.filter((m) => m.id !== messageId);
      saveCachedServerMessages(serverId, next);
      return next;
    });
    setChannelMessageStubs((prev) => prev.filter((s) => s.id !== messageId));
    presenceRef.current?.sendChatSignal({
      kind: 'channel_message_delete',
      serverId,
      messageId,
    });
    if (authUser) {
      void supabaseDb.deleteServerMessage(messageId).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to delete message:', err);
      });
    }
  };

  const handleToggleChannelReaction = (
    serverId: string,
    messageId: string,
    emoji: string
  ) => {
    const target = channelMessages.find((m) => m.id === messageId);
    if (!target) return;
    const nextReactions = toggleMessageReaction(target.reactions, emoji, selfUid);

    setChannelMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, reactions: nextReactions } : m
      )
    );
    presenceRef.current?.sendChatSignal({
      kind: 'channel_message_reaction',
      serverId,
      messageId,
      reactions: nextReactions,
    });

    if (authUser) {
      void supabaseDb
        .updateMessageReactions(messageId, nextReactions)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to toggle reaction:', err);
        });
    }
  };

  const handleSendFriendRequest = async (targetUid: string) => {
    if (!authUser) return;
    const id = makeDmKey(authUser.uid, targetUid);
    setFriendRelations((prev) =>
      prev.some((r) => r.id === id)
        ? prev
        : [...prev, { id, fromUid: authUser.uid, toUid: targetUid, status: 'pending' }]
    );
    presenceRef.current?.sendChatSignal({
      kind: 'friend_relation_update',
      relationId: id,
      fromUid: authUser.uid,
      toUid: targetUid,
      status: 'pending',
    });
    try {
      await supabaseDb.createFriendRequest(id, authUser.uid, targetUid);
    } catch (err) {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      else console.error('Failed to send friend request:', err);
    }
  };

  const handleAcceptFriend = (relationId: string) => {
    if (!authUser) return;
    const targetRel = friendRelations.find((r) => r.id === relationId);
    setFriendRelations((prev) =>
      prev.map((r) => (r.id === relationId ? { ...r, status: 'accepted' } : r))
    );
    if (targetRel) {
      presenceRef.current?.sendChatSignal({
        kind: 'friend_relation_update',
        relationId,
        fromUid: targetRel.fromUid,
        toUid: targetRel.toUid,
        status: 'accepted',
      });
    }
    void supabaseDb.acceptFriendRequest(relationId).catch((err) => {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      else console.error('Failed to accept friend:', err);
    });
  };

  const handleRemoveRelation = (relationId: string) => {
    if (!authUser) return;
    const targetRel = friendRelations.find((r) => r.id === relationId);
    setFriendRelations((prev) => prev.filter((r) => r.id !== relationId));
    if (targetRel) {
      presenceRef.current?.sendChatSignal({
        kind: 'friend_relation_update',
        relationId,
        fromUid: targetRel.fromUid,
        toUid: targetRel.toUid,
        status: 'removed',
      });
    }
    void supabaseDb.removeFriendRelation(relationId).catch((err) => {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      else console.error('Failed to remove friend relation:', err);
    });
  };

  const handleToggleBlockUser = (
    target: MemberPresence,
    currentlyBlocked: boolean
  ) => {
    if (!authUser || target.uid === selfUid) return;
    const existing = friendRelations.find(
      (r) =>
        (r.fromUid === selfUid && r.toUid === target.uid) ||
        (r.toUid === selfUid && r.fromUid === target.uid)
    );
    if (currentlyBlocked) {
      if (existing) {
        handleRemoveRelation(existing.id);
      }
      return;
    }

    const relId = existing?.id ?? makeDmKey(authUser.uid, target.uid);
    setFriendRelations((prev) => {
      const filtered = prev.filter((r) => r.id !== relId);
      return [
        ...filtered,
        { id: relId, fromUid: authUser.uid, toUid: target.uid, status: 'blocked' },
      ];
    });
    presenceRef.current?.sendChatSignal({
      kind: 'friend_relation_update',
      relationId: relId,
      fromUid: authUser.uid,
      toUid: target.uid,
      status: 'blocked',
    });
    void supabaseDb
      .blockUser(relId, authUser.uid, target.uid)
      .catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to block user:', err);
      });
  };

  const handleOpenMemberContextMenu = (
    member: MemberPresence,
    event: React.MouseEvent
  ) => {
    setServerMenuState(null);
    setMemberMenuState({
      member,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const handleOpenServerContextMenu = (
    server: DiscordServer,
    event: React.MouseEvent
  ) => {
    setMemberMenuState(null);
    setServerMenuState({
      server,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const handleUpdateServerPreference = (
    serverId: string,
    patch: Partial<ServerPreference>
  ) => {
    setServerPreferences((prev) => {
      const current = prev[serverId] ?? DEFAULT_SERVER_PREFERENCE;
      const next = {
        ...prev,
        [serverId]: { ...current, ...patch },
      };
      saveServerPreferences(next);
      return next;
    });
    const srv = servers.find((s) => s.id === serverId);
    if (patch.mutedUntilMs !== undefined) {
      setAppNoticeToast({
        id: `srv-mute-${Date.now()}`,
        message:
          patch.mutedUntilMs === null
            ? `Unmuted ${srv?.name ?? 'server'}.`
            : `Muted ${srv?.name ?? 'server'}.`,
      });
    } else if (patch.notificationLevel !== undefined) {
      const label =
        patch.notificationLevel === 'all'
          ? 'All Messages'
          : patch.notificationLevel === 'mentions'
          ? 'Only @mentions'
          : 'Nothing';
      setAppNoticeToast({
        id: `srv-notif-${Date.now()}`,
        message: `${srv?.name ?? 'Server'} notifications: ${label}.`,
      });
    } else if (patch.hideMutedChannels !== undefined) {
      setAppNoticeToast({
        id: `srv-hide-${Date.now()}`,
        message: patch.hideMutedChannels
          ? `Muted channels hidden in ${srv?.name ?? 'server'}.`
          : `Showing all channels in ${srv?.name ?? 'server'}.`,
      });
    }
  };

  const handleCopyServerId = async (srv: DiscordServer) => {
    try {
      await navigator.clipboard.writeText(srv.id);
      setAppNoticeToast({
        id: `copy-id-${Date.now()}`,
        message: `Server ID copied!`,
      });
    } catch {
      setAppNoticeToast({
        id: `copy-id-${Date.now()}`,
        message: `Server ID: ${srv.id}`,
      });
    }
  };

  const handleChangePeerLocalVolume = (peerUid: string, volume: number) => {
    const clamped = Math.max(0, Math.min(200, Math.round(volume)));
    setPeerAudioPrefs((prev) => ({
      ...prev,
      [peerUid]: {
        muted: clamped === 0 ? true : false,
        volume: clamped,
      },
    }));
  };

  const handleTogglePeerLocalMute = (peerUid: string) => {
    setPeerAudioPrefs((prev) => {
      const current = prev[peerUid] ?? { muted: false, volume: 100 };
      const nextMuted = !current.muted;
      return {
        ...prev,
        [peerUid]: {
          muted: nextMuted,
          volume:
            !nextMuted && current.volume === 0 ? 100 : current.volume,
        },
      };
    });
  };

  const handleSetStreamDisabled = (peerUid: string, disabled: boolean) => {
    setDisabledStreamUids((prev) => {
      const next = { ...prev };
      if (disabled) {
        next[peerUid] = true;
      } else {
        delete next[peerUid];
      }
      return next;
    });
    if (!disabled && activeVoice) {
      voiceRtcRef.current?.setWatchingStream(peerUid, true);
      voiceRtcRef.current?.requestScreenShare(peerUid);
    } else if (disabled && activeVoice) {
      voiceRtcRef.current?.setWatchingStream(peerUid, false);
    }
  };

  const handleToggleDisableStream = (peerUid: string) => {
    const nextDisabled = !Boolean(disabledStreamUids[peerUid]);
    handleSetStreamDisabled(peerUid, nextDisabled);
  };

  const triggerSoundboardTileBadge = (
    uid: string,
    padName: string,
    padEmoji: string,
    durationMs = 2400
  ) => {
    const existingTimer = soundboardActiveTimersRef.current[uid];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }
    const clampedMs = Math.max(1200, Math.min(8000, Math.round(durationMs)));
    setSoundboardActiveByUid((prev) => ({
      ...prev,
      [uid]: { padName, padEmoji },
    }));
    soundboardActiveTimersRef.current[uid] = window.setTimeout(() => {
      setSoundboardActiveByUid((prev) => {
        if (!(uid in prev)) return prev;
        const next = { ...prev };
        delete next[uid];
        return next;
      });
      delete soundboardActiveTimersRef.current[uid];
    }, clampedMs);
  };

  handleRemoteSoundboardPlayRef.current = (payload) => {
    if (
      !activeVoice ||
      activeVoice.serverId !== payload.serverId ||
      activeVoice.channelId !== payload.channelId ||
      payload.fromUid === selfUid
    ) {
      return;
    }
    const now = Date.now();
    const dedupKey = `${payload.fromUid}:${payload.padId}:${payload.sentAtMs}`;
    const lastSeen = recentSoundboardKeysRef.current.get(dedupKey);
    if (lastSeen && now - lastSeen < 5000) {
      return;
    }
    recentSoundboardKeysRef.current.set(dedupKey, now);
    if (recentSoundboardKeysRef.current.size > 120) {
      recentSoundboardKeysRef.current.forEach((ts, key) => {
        if (now - ts > 10000) {
          recentSoundboardKeysRef.current.delete(key);
        }
      });
    }

    const srv = servers.find((s) => s.id === payload.serverId);
    const senderServerMod = srv?.voiceModerations?.[payload.fromUid];
    if (
      senderServerMod?.soundboardMuted ||
      senderServerMod?.muted ||
      senderServerMod?.deafened
    ) {
      return;
    }
    const padDurationMs = getSoundboardPadById(payload.padId)?.durationMs;
    if (
      isDeafened ||
      soundboardMutedAll ||
      soundboardMutedUids[payload.fromUid] ||
      blockedUidSet.has(payload.fromUid)
    ) {
      triggerSoundboardTileBadge(
        payload.fromUid,
        payload.padName,
        payload.padEmoji,
        padDurationMs
      );
      return;
    }
    soundboardEngine.playPadById(payload.padId, soundboardVolume);
    triggerSoundboardTileBadge(
      payload.fromUid,
      payload.padName,
      payload.padEmoji,
      padDurationMs
    );
  };

  const handlePlaySoundboardPad = (pad: SoundboardPad) => {
    const localVol = soundboardVolume > 0 ? soundboardVolume : 80;
    if (!activeVoice) {
      soundboardEngine.playPad(pad, localVol);
      return;
    }
    if (activeVoiceSoundboardRestrictedReason) {
      setVoiceDisconnectToast({
        id: `${Date.now()}`,
        message: activeVoiceSoundboardRestrictedReason,
        tone: 'danger',
      });
      return;
    }
    const sentAtMs = Date.now();
    soundboardEngine.playPad(pad, soundboardVolume);
    triggerSoundboardTileBadge(selfUid, pad.name, pad.emoji, pad.durationMs);
    voiceRtcRef.current?.sendSoundboardPlay({
      fromName: selfMember.displayName,
      padId: pad.id,
      padName: pad.name,
      padEmoji: pad.emoji,
      sentAtMs,
    });
    presenceRef.current?.sendChatSignal({
      kind: 'voice_soundboard_play',
      serverId: activeVoice.serverId,
      channelId: activeVoice.channelId,
      fromUid: selfUid,
      fromName: selfMember.displayName,
      padId: pad.id,
      padName: pad.name,
      padEmoji: pad.emoji,
      sentAtMs,
    });
  };

  const handleToggleSoundboardMuteAll = () => {
    setSoundboardMutedAll((prev) => {
      const next = !prev;
      if (next) {
        soundboardEngine.stopAll();
      }
      return next;
    });
  };

  const handleToggleLocalSoundboardMute = (peerUid: string) => {
    setSoundboardMutedUids((prev) => {
      const next = { ...prev };
      if (next[peerUid]) {
        delete next[peerUid];
      } else {
        next[peerUid] = true;
      }
      return next;
    });
  };

  const handleToggleServerSoundboardMute = (target: MemberPresence) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerVoiceModTarget(srv, target)) return;
    const prevMod = srv.voiceModerations?.[target.uid] ?? {};
    const nextSbMuted = !Boolean(prevMod.soundboardMuted);
    const nextVoiceMods = { ...(srv.voiceModerations ?? {}) };
    if (!prevMod.muted && !prevMod.deafened && !nextSbMuted) {
      delete nextVoiceMods[target.uid];
    } else {
      nextVoiceMods[target.uid] = {
        muted: Boolean(prevMod.muted),
        deafened: Boolean(prevMod.deafened),
        soundboardMuted: nextSbMuted,
      };
    }
    const nextSrv: DiscordServer = {
      ...srv,
      voiceModerations: nextVoiceMods,
    };
    persistServerModerationUpdate(nextSrv);
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'soundboard_state',
      soundboardMuted: nextSbMuted,
    });
  };

  const persistServerModerationUpdate = (nextSrv: DiscordServer) => {
    serverMutationEpochRef.current += 1;
    setServers((prev) =>
      prev.map((s) => (s.id === nextSrv.id ? nextSrv : s))
    );
    setAdminServers((prev) =>
      prev.map((s) => (s.id === nextSrv.id ? nextSrv : s))
    );
    if (authUser) {
      void supabaseDb.updateServerConfig(nextSrv).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.warn('Moderation state saved live; server persistence skipped:', err);
      });
    }
  };

  const moderationContextServer = useMemo(() => {
    if (navMode === 'server' && activeServerId) {
      const found = servers.find((s) => s.id === activeServerId);
      if (found) return found;
    }
    if (activeVoice) {
      const found = servers.find((s) => s.id === activeVoice.serverId);
      if (found) return found;
    }
    return servers.find((s) => s.id === DEFAULT_COMMUNITY_SERVER.id) ?? null;
  }, [navMode, activeServerId, activeVoice, servers]);

  const canCallerModerateTarget = (
    srv: DiscordServer | null | undefined,
    target: MemberPresence
  ): boolean => {
    if (!srv || !canUserManageServer(srv)) return false;
    if (target.uid === selfUid || target.isBot) return false;
    if (isOwnerEmail(target.email) && !isOwnerEmail(authUser?.email)) {
      return false;
    }
    if (target.hubRole === 'owner' && !isOwnerEmail(authUser?.email)) {
      return false;
    }
    return true;
  };

  const canCallerVoiceModTarget = (
    srv: DiscordServer | null | undefined,
    target: MemberPresence
  ): boolean => {
    if (!srv || !canUserManageServer(srv) || target.isBot) return false;
    if (target.uid === selfUid) return true;
    return canCallerModerateTarget(srv, target);
  };

  const handleToggleServerVoiceMute = (target: MemberPresence) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerVoiceModTarget(srv, target)) return;
    const prevMod = srv.voiceModerations?.[target.uid] ?? {};
    const nextMuted = !Boolean(prevMod.muted);
    const nextVoiceMods = { ...(srv.voiceModerations ?? {}) };
    if (!nextMuted && !prevMod.soundboardMuted) {
      delete nextVoiceMods[target.uid];
    } else {
      nextVoiceMods[target.uid] = {
        muted: nextMuted,
        deafened: nextMuted ? Boolean(prevMod.deafened) : false,
        ...(prevMod.soundboardMuted ? { soundboardMuted: true } : {}),
      };
    }
    const nextSrv: DiscordServer = {
      ...srv,
      voiceModerations: nextVoiceMods,
    };
    persistServerModerationUpdate(nextSrv);
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'voice_state',
      muted: nextMuted,
      deafened: nextMuted ? Boolean(prevMod.deafened) : false,
    });
  };

  const handleToggleServerVoiceMuteDeafen = (target: MemberPresence) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerVoiceModTarget(srv, target)) return;
    const prevMod = srv.voiceModerations?.[target.uid] ?? {};
    const currentlyBoth = Boolean(prevMod.muted) && Boolean(prevMod.deafened);
    const nextVoiceMods = { ...(srv.voiceModerations ?? {}) };
    if (currentlyBoth && !prevMod.soundboardMuted) {
      delete nextVoiceMods[target.uid];
    } else {
      nextVoiceMods[target.uid] = {
        muted: !currentlyBoth,
        deafened: !currentlyBoth,
        ...(prevMod.soundboardMuted ? { soundboardMuted: true } : {}),
      };
    }
    const nextSrv: DiscordServer = {
      ...srv,
      voiceModerations: nextVoiceMods,
    };
    persistServerModerationUpdate(nextSrv);
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'voice_state',
      muted: !currentlyBoth,
      deafened: !currentlyBoth,
    });
  };

  const handleTimeoutMember = (
    target: MemberPresence,
    minutes: number | null
  ) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerModerateTarget(srv, target)) return;
    const nextTimeouts = { ...(srv.timeouts ?? {}) };
    const timeoutUntil =
      minutes === null ? 0 : Date.now() + minutes * 60_000;
    if (minutes === null) {
      delete nextTimeouts[target.uid];
    } else {
      nextTimeouts[target.uid] = timeoutUntil;
    }
    const nextSrv: DiscordServer = { ...srv, timeouts: nextTimeouts };
    persistServerModerationUpdate(nextSrv);
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'timeout',
      timeoutUntil,
    });
  };

  const handleKickMember = (target: MemberPresence) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerModerateTarget(srv, target)) return;
    const nextRoles = { ...(srv.memberRoles ?? {}) };
    delete nextRoles[target.uid];
    const nextVoiceMods = { ...(srv.voiceModerations ?? {}) };
    delete nextVoiceMods[target.uid];
    const nextSrv: DiscordServer = {
      ...srv,
      memberIds: srv.memberIds.filter((id) => id !== target.uid),
      memberRoles: nextRoles,
      voiceModerations: nextVoiceMods,
    };
    persistServerModerationUpdate(nextSrv);
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'kick',
    });
  };

  const handleBanMember = (target: MemberPresence) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerModerateTarget(srv, target)) return;
    const nextRoles = { ...(srv.memberRoles ?? {}) };
    delete nextRoles[target.uid];
    const nextTimeouts = { ...(srv.timeouts ?? {}) };
    delete nextTimeouts[target.uid];
    const nextVoiceMods = { ...(srv.voiceModerations ?? {}) };
    delete nextVoiceMods[target.uid];
    const nextSrv: DiscordServer = {
      ...srv,
      bannedIds: Array.from(new Set([...(srv.bannedIds ?? []), target.uid])),
      memberIds: srv.memberIds.filter((id) => id !== target.uid),
      memberRoles: nextRoles,
      timeouts: nextTimeouts,
      voiceModerations: nextVoiceMods,
    };
    persistServerModerationUpdate(nextSrv);
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'ban',
    });
  };

  const handleToggleContextMenuMemberRole = async (
    target: MemberPresence,
    roleId: string,
    currentlyAssigned: boolean
  ) => {
    const srv = moderationContextServer;
    if (!srv || target.isBot) return;
    const { roles } = ensureServerRoles(srv);
    const role = roles.find((r) => r.id === roleId && !r.isEveryone);
    if (!role) return;
    const res = await executeRoleOperation({
      server: srv,
      actor: {
        uid: selfUid,
        name: selfMember.displayName,
        isHubPrivileged: isSelfPrivileged,
      },
      operation: {
        type: currentlyAssigned ? 'remove_role' : 'assign_role',
        expectedVersion: srv.rolesVersion ?? 1,
        userId: target.uid,
        roleId: role.id,
        targetName: target.displayName,
      },
      onSaveFallback: handleSaveServerConfig,
    });
    if (!res.ok || !res.server) {
      setAppNoticeToast({
        id: `role-err-${Date.now()}`,
        message: res.error || 'Could not update member role.',
      });
      return;
    }
    handleServerRolesSynced(res.server);
    setAppNoticeToast({
      id: `role-ok-${Date.now()}`,
      message: currentlyAssigned
        ? `Removed ${role.name} from ${target.displayName}.`
        : `Assigned ${role.name} to ${target.displayName}.`,
    });
  };

  const handleDisconnectVoiceMember = (target: MemberPresence) => {
    const srv = moderationContextServer;
    if (!srv || !canCallerModerateTarget(srv, target)) return;
    setLivePresenceMap((prev) => {
      const existing = prev[target.uid];
      if (!existing) return prev;
      return {
        ...prev,
        [target.uid]: {
          ...existing,
          activeVoiceServerId: '',
          activeVoiceChannelId: '',
          isSharingScreen: false,
        },
      };
    });
    setMembers((prev) =>
      prev.map((m) =>
        m.uid === target.uid
          ? {
              ...m,
              activeVoiceServerId: '',
              activeVoiceChannelId: '',
              isSharingScreen: false,
            }
          : m
      )
    );
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId: srv.id,
      targetUid: target.uid,
      action: 'disconnect',
    });
  };

  const canMoveVoiceMembersInServer = (
    srv: DiscordServer | null | undefined
  ): boolean => {
    if (!srv) return false;
    return isSelfOwner || srv.ownerId === selfUid;
  };

  const canCallerMoveTarget = (
    srv: DiscordServer | null | undefined,
    target: MemberPresence
  ): boolean => {
    if (!srv || !canMoveVoiceMembersInServer(srv)) return false;
    if (target.isBot) return false;
    if (
      target.uid !== selfUid &&
      (isOwnerEmail(target.email) || target.hubRole === 'owner') &&
      !isOwnerEmail(authUser?.email)
    ) {
      return false;
    }
    return Boolean(
      target.activeVoiceServerId === srv.id && target.activeVoiceChannelId
    );
  };

  const handleMoveVoiceMember = (
    target: MemberPresence,
    serverId: string,
    targetChannelId: string
  ) => {
    const srv = servers.find((s) => s.id === serverId);
    if (!srv || !canMoveVoiceMembersInServer(srv)) return;
    if (target.isBot) return;
    if (
      target.uid !== selfUid &&
      (isOwnerEmail(target.email) || target.hubRole === 'owner') &&
      !isOwnerEmail(authUser?.email)
    ) {
      return;
    }
    const targetVc = srv.voiceChannels.find((v) => v.id === targetChannelId);
    if (!targetVc) return;
    const currentChannelId =
      target.uid === selfUid
        ? activeVoice?.serverId === serverId
          ? activeVoice.channelId
          : ''
        : livePresenceMap[target.uid]?.activeVoiceChannelId ||
          target.activeVoiceChannelId ||
          '';
    if (currentChannelId === targetChannelId) return;

    const movingIntoMusic =
      serverId === DEFAULT_COMMUNITY_SERVER.id &&
      Boolean(getMusicChannelKind(targetVc));

    playVoiceMoveCue(userProfile?.soundEnabled === false);

    if (target.uid === selfUid) {
      handleJoinVoice(serverId, targetChannelId, { skipJoinCue: true });
      setVoiceDisconnectToast({
        id: `${Date.now()}`,
        message: `Moved to ${targetVc.name}`,
        tone: 'move',
      });
      return;
    }

    setLivePresenceMap((prev) => {
      const existing = prev[target.uid];
      if (!existing) return prev;
      return {
        ...prev,
        [target.uid]: {
          ...existing,
          activeVoiceServerId: serverId,
          activeVoiceChannelId: targetChannelId,
          isSharingScreen: movingIntoMusic ? false : existing.isSharingScreen,
        },
      };
    });
    setMembers((prev) =>
      prev.map((m) =>
        m.uid === target.uid
          ? {
              ...m,
              activeVoiceServerId: serverId,
              activeVoiceChannelId: targetChannelId,
              isSharingScreen: movingIntoMusic ? false : m.isSharingScreen,
            }
          : m
      )
    );
    presenceRef.current?.sendChatSignal({
      kind: 'voice_moderation',
      serverId,
      targetUid: target.uid,
      action: 'move',
      targetChannelId,
      actorName: selfMember.displayName,
    });
    setVoiceDisconnectToast({
      id: `${Date.now()}`,
      message: `Moved ${target.displayName} to ${targetVc.name}`,
      tone: 'move',
    });
  };

  const handleSendDm = (peerUid: string, content: string) => {
    const nowMs = getServerNowMs();
    const id = `dm-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const dmKey = makeDmKey(selfUid, peerUid);
    const timestampLabel = formatNowLabel();
    const clean = content.trim();
    if (!clean) return;

    const dm: DirectMessage = {
      id,
      dmKey,
      fromUid: selfUid,
      toUid: peerUid,
      authorName: selfMember.displayName,
      authorAvatar: selfMember.avatar,
      content: clean,
      timestampLabel,
      createdAtMs: nowMs,
    };

    pendingLocalDmIdsRef.current.add(id);
    incrementTextQuestProgress();
    setDmMessages((prev) => {
      const next = sortDmsChronologically([...prev, dm]);
      saveCachedDmMessages(selfUid, next);
      return next;
    });
    sendTypingIndicator({ scope: 'dm', toUid: peerUid }, false);
    presenceRef.current?.sendChatSignal({
      kind: 'dm_message',
      dm,
    });

    if (authUser) {
      void (async () => {
        try {
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
              const saved = await supabaseDb.sendDmMessage(dm);
              if (saved && saved.createdAtMs > dmServerMaxMsRef.current) {
                dmServerMaxMsRef.current = saved.createdAtMs;
              }
              return;
            } catch (err) {
              lastErr = err;
              if (err instanceof MissingSchemaError) {
                setSchemaMissing(true);
                return;
              }
              if (!isTransientNetworkError(err) || attempt === 2) break;
              await new Promise((r) => window.setTimeout(r, 1200 * (attempt + 1)));
            }
          }
          if (lastErr) console.error('Failed to send DM:', lastErr);
        } finally {
          pendingLocalDmIdsRef.current.delete(id);
        }
      })();
    } else {
      pendingLocalDmIdsRef.current.delete(id);
    }
  };

  notificationReplyHandlerRef.current = (payload) => {
    const clean = (payload.text || '').trim();
    if (!clean) return;
    if (payload.kind === 'dm' && payload.authorUid) {
      handleSendDm(payload.authorUid, clean);
    } else if (payload.serverId && payload.channelId) {
      handleSendServerMessage(payload.serverId, payload.channelId, clean);
    }
  };

  const handleEditDmMessage = (messageId: string, nextContent: string) => {
    const clean = nextContent.trim();
    if (!clean) return;
    const target = dmMessages.find((m) => m.id === messageId);
    const peerUid = target
      ? target.fromUid === selfUid
        ? target.toUid
        : target.fromUid
      : destination.kind === 'dm'
      ? destination.peerUid
      : '';
    const dmKey = target?.dmKey ?? (peerUid ? makeDmKey(selfUid, peerUid) : '');
    setDmMessages((prev) => {
      const next = prev.map((m) =>
        m.id === messageId ? { ...m, content: clean } : m
      );
      saveCachedDmMessages(selfUid, next);
      return next;
    });
    presenceRef.current?.sendChatSignal({
      kind: 'dm_message_edit',
      dmKey,
      fromUid: selfUid,
      toUid: peerUid,
      messageId,
      content: clean,
    });
    if (authUser) {
      void supabaseDb
        .updateDmMessageContent(messageId, clean)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to edit DM:', err);
        });
    }
  };

  const handleDeleteDmMessage = (messageId: string) => {
    const target = dmMessages.find((m) => m.id === messageId);
    const peerUid = target
      ? target.fromUid === selfUid
        ? target.toUid
        : target.fromUid
      : destination.kind === 'dm'
      ? destination.peerUid
      : '';
    const dmKey = target?.dmKey ?? (peerUid ? makeDmKey(selfUid, peerUid) : '');
    setDmMessages((prev) => {
      const next = prev.filter((m) => m.id !== messageId);
      saveCachedDmMessages(selfUid, next);
      return next;
    });
    if (peerUid && dmKey) {
      presenceRef.current?.sendChatSignal({
        kind: 'dm_message_delete',
        dmKey,
        fromUid: selfUid,
        toUid: peerUid,
        messageId,
      });
    }
    if (authUser) {
      void supabaseDb.deleteDmMessage(messageId).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to delete DM:', err);
      });
    }
  };

  const handleToggleDmReaction = (
    peerUid: string,
    messageId: string,
    emoji: string
  ) => {
    const target = dmMessages.find((m) => m.id === messageId);
    if (!target) return;
    const dmKey = target.dmKey || makeDmKey(selfUid, peerUid);
    const nextReactions = toggleMessageReaction(
      target.reactions ?? [],
      emoji,
      selfUid
    );
    const myEmojis = nextReactions
      .filter((r) => r.userIds.includes(selfUid))
      .map((r) => r.emoji);

    setDmMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, reactions: nextReactions } : m
      )
    );
    presenceRef.current?.sendChatSignal({
      kind: 'dm_message_reaction',
      dmKey,
      fromUid: selfUid,
      toUid: peerUid,
      messageId,
      actorUid: selfUid,
      emojis: myEmojis,
    });

    if (authUser) {
      void supabaseDb
        .saveDmUserReactions(dmKey, messageId, selfUid, peerUid, myEmojis)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to toggle DM reaction:', err);
        });
    }
  };

  const handleEndDmCall = () => {
    const cur = activeDmCallRef.current;
    dmCallStreamRef.current?.getTracks().forEach((t) => t.stop());
    setDmCallStream(null);
    setActiveDmCall(null);
    playVoiceLeaveCue(userProfile?.soundEnabled === false);
    if (cur) {
      presenceRef.current?.sendChatSignal({
        kind: 'dm_call_signal',
        callId: cur.callId,
        dmKey: makeDmKey(selfUid, cur.peerUid),
        fromUid: selfUid,
        toUid: cur.peerUid,
        action: cur.status === 'ringing' ? 'cancel' : 'end',
        video: cur.video,
      });
    }
  };

  const handleStartDmCall = async (peerUid: string, withVideo: boolean) => {
    const prevCall = activeDmCallRef.current;
    if (
      prevCall &&
      prevCall.peerUid === peerUid &&
      prevCall.video === withVideo
    ) {
      handleEndDmCall();
      return;
    }

    if (prevCall) {
      presenceRef.current?.sendChatSignal({
        kind: 'dm_call_signal',
        callId: prevCall.callId,
        dmKey: makeDmKey(selfUid, prevCall.peerUid),
        fromUid: selfUid,
        toUid: prevCall.peerUid,
        action: prevCall.status === 'ringing' ? 'cancel' : 'end',
        video: prevCall.video,
      });
    }

    if (activeVoice) {
      handleDisconnectVoice({ skipNavigate: true });
    }

    dmCallStreamRef.current?.getTracks().forEach((t) => t.stop());
    setDmCallStream(null);
    setIncomingDmCall(null);

    const callId = `call-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setActiveDmCall({
      callId,
      peerUid,
      video: withVideo,
      muted: false,
      status: 'ringing',
      direction: 'outgoing',
    });

    presenceRef.current?.sendChatSignal({
      kind: 'dm_call_signal',
      callId,
      dmKey: makeDmKey(selfUid, peerUid),
      fromUid: selfUid,
      toUid: peerUid,
      action: 'ring',
      video: withVideo,
      fromName: selfMember.displayName,
      fromUsername: selfMember.username,
      fromAvatar: selfMember.avatar,
      fromDecoration: selfMember.avatarDecoration ?? null,
    });

    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: withVideo,
      });
      if (activeDmCallRef.current?.callId !== callId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !activeDmCallRef.current?.muted;
      });
      setDmCallStream(stream);
    } catch {
      // Mic/camera permission unavailable or headless browser
    }
  };

  const handleAcceptIncomingDmCall = async () => {
    const call = incomingDmCallRef.current;
    if (!call) return;
    setIncomingDmCall(null);

    const prevCall = activeDmCallRef.current;
    if (prevCall) {
      presenceRef.current?.sendChatSignal({
        kind: 'dm_call_signal',
        callId: prevCall.callId,
        dmKey: makeDmKey(selfUid, prevCall.peerUid),
        fromUid: selfUid,
        toUid: prevCall.peerUid,
        action: prevCall.status === 'ringing' ? 'cancel' : 'end',
        video: prevCall.video,
      });
    }

    if (activeVoice) {
      handleDisconnectVoice({ skipNavigate: true });
    }

    dmCallStreamRef.current?.getTracks().forEach((t) => t.stop());
    setDmCallStream(null);

    // Navigate directly into the DM conversation with the caller
    setView('app');
    setNavMode('home');
    setDestination({ kind: 'dm', peerUid: call.fromUid });
    setIsMobileSidebarOpen(false);

    setActiveDmCall({
      callId: call.callId,
      peerUid: call.fromUid,
      video: call.video,
      muted: false,
      status: 'connected',
      direction: 'incoming',
    });

    presenceRef.current?.sendChatSignal({
      kind: 'dm_call_signal',
      callId: call.callId,
      dmKey: makeDmKey(selfUid, call.fromUid),
      fromUid: selfUid,
      toUid: call.fromUid,
      action: 'accept',
      video: call.video,
    });
    playVoiceJoinCue(userProfile?.soundEnabled === false);

    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.video,
      });
      if (activeDmCallRef.current?.callId !== call.callId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !activeDmCallRef.current?.muted;
      });
      setDmCallStream(stream);
    } catch {
      // Mic/camera permission unavailable or headless browser
    }
  };

  const handleDeclineIncomingDmCall = () => {
    const call = incomingDmCallRef.current;
    if (!call) return;
    setIncomingDmCall(null);
    presenceRef.current?.sendChatSignal({
      kind: 'dm_call_signal',
      callId: call.callId,
      dmKey: makeDmKey(selfUid, call.fromUid),
      fromUid: selfUid,
      toUid: call.fromUid,
      action: 'decline',
      video: call.video,
    });
  };

  const handleToggleDmCallMute = () => {
    setActiveDmCall((prev) => {
      if (!prev) return null;
      const nextMuted = !prev.muted;
      dmCallStream?.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
      return { ...prev, muted: nextMuted };
    });
  };

  const handleChangeStatus = (nextStatus: PresenceStatus) => {
    setUserProfile((prev) =>
      prev
        ? { ...prev, status: nextStatus }
        : {
            uid: selfUid,
            email: authUser?.email ?? 'member@cadence.chat',
            displayName: selfMember.displayName,
            username: selfMember.username,
            avatar: selfMember.avatar,
            status: nextStatus,
            customStatus: selfMember.customStatus,
            onboardingCompleted: true,
          }
    );
    setMembers((prev) =>
      prev.map((m) => (m.uid === selfUid ? { ...m, status: nextStatus } : m))
    );
    pushSelfLiveTrack({ status: nextStatus });
    presenceRef.current?.sendChatSignal({
      kind: 'profile_update',
      uid: selfUid,
      displayName: selfMember.displayName,
      username: selfMember.username,
      avatar: selfMember.avatar,
      banner: selfMember.banner ?? '',
      status: nextStatus,
      customStatus: selfMember.customStatus,
    });

    if (authUser) {
      if (userProfile) {
        void supabaseDb
          .updateUserFields(authUser.uid, { status: nextStatus })
          .catch((err) => {
            if (err instanceof MissingSchemaError) setSchemaMissing(true);
            else console.error('Failed to update status:', err);
          });
      }
      void syncMemberPresence(authUser.uid, { status: nextStatus });
    }
  };

  const handleChangeCustomStatus = (nextCustomStatus: string) => {
    const clean = nextCustomStatus
      .trim()
      .slice(0, ACCOUNT_LIMITS.CUSTOM_STATUS_MAX);
    setUserProfile((prev) =>
      prev
        ? { ...prev, customStatus: clean }
        : {
            uid: selfUid,
            email: authUser?.email ?? 'member@cadence.chat',
            displayName: selfMember.displayName,
            username: selfMember.username,
            avatar: selfMember.avatar,
            status: selfMember.status,
            customStatus: clean,
            onboardingCompleted: true,
          }
    );
    setMembers((prev) =>
      prev.map((m) => (m.uid === selfUid ? { ...m, customStatus: clean } : m))
    );
    presenceRef.current?.sendChatSignal({
      kind: 'profile_update',
      uid: selfUid,
      displayName: selfMember.displayName,
      username: selfMember.username,
      avatar: selfMember.avatar,
      banner: selfMember.banner ?? '',
      status: selfMember.status,
      customStatus: clean,
    });

    if (authUser) {
      if (userProfile) {
        void supabaseDb
          .updateUserFields(authUser.uid, { customStatus: clean })
          .catch((err) => {
            if (err instanceof MissingSchemaError) setSchemaMissing(true);
            else console.error('Failed to update custom status:', err);
          });
      }
      void syncMemberPresence(authUser.uid, { customStatus: clean });
    }
  };

  const handleSignOut = async () => {
    if (activeDmCallRef.current) {
      handleEndDmCall();
    }
    setIncomingDmCall(null);
    const signingOutUid = authUser?.uid;
    if (authUser) {
      const cleanupOps: Array<Promise<unknown>> = [
        syncMemberPresence(authUser.uid, {
          status: 'offline',
          activeVoiceServerId: '',
          activeVoiceChannelId: '',
          isSharingScreen: false,
        }),
      ];
      const latestCursors = readCursorsRef.current;
      if (latestCursors.uid === authUser.uid) {
        cleanupOps.push(
          supabaseDb
            .saveReadCursors(
              authUser.uid,
              latestCursors.channels,
              latestCursors.dms
            )
            .catch(() => undefined)
        );
      }
      await Promise.race([
        Promise.allSettled(cleanupOps),
        new Promise((resolve) => window.setTimeout(resolve, 500)),
      ]);
    }
    if (signingOutUid) {
      saveCachedUserProfile(signingOutUid, null);
      try {
        window.localStorage.removeItem(`${WORKSPACE_CACHE_PREFIX}${signingOutUid}`);
        window.localStorage.removeItem(`${DM_CACHE_PREFIX}${signingOutUid}`);
      } catch {
        // Ignore storage errors
      }
    }
    await supabase.auth.signOut();
    setProfileLookupState('idle');
    setPendingGifts([]);
    setIsGiftModalOpen(false);
    autoOpenedGiftBatchRef.current = false;
    setDmMessages([]);
    setChannelMessages([]);
    setChannelMessageStubs([]);
    setDestination({ kind: 'friends' });
    setNavMode('home');
    setView('landing');
  };

  const handleToggleTheme = () => {
    const nextMode: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    const nextProfileTheme = modeToProfileTheme(nextMode);
    setThemeMode(nextMode);
    setUserProfile((prev) => (prev ? { ...prev, theme: nextProfileTheme } : prev));
    if (authUser && userProfile) {
      void supabaseDb
        .updateUserFields(authUser.uid, { theme: nextProfileTheme })
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else if (!isTransientNetworkError(err)) {
            console.error('Failed to update theme preference:', err);
          }
        });
    }
  };

  const initialDraft: OnboardingDraft = useMemo(() => {
    const defaultName =
      authUser?.displayName?.trim().slice(0, ACCOUNT_LIMITS.DISPLAY_NAME_MAX) ||
      'New Member';
    return {
      displayName: userProfile?.displayName ?? defaultName,
      username:
        userProfile?.username ??
        suggestUsernameFromName(defaultName, authUser?.email),
      avatar: userProfile?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
      status: userProfile?.status ?? 'online',
      customStatus: userProfile?.customStatus ?? '',
      theme: userProfile?.theme ?? modeToProfileTheme(themeMode),
    };
  }, [userProfile, authUser, themeMode]);

  const isWorkspaceLiveSynced =
    !authUser ||
    (presenceSynced &&
      globalSyncUid === authUser.uid &&
      membersDbSyncedUid === authUser.uid);

  if (showAppSplash) {
    return (
      <AppLoadingSplash
        active={desktopMainWindowRevealed}
        readyToComplete={!authUser ? !isCheckingProfile : isWorkspaceLiveSynced}
        maxWaitMs={4500}
        onComplete={() => {
          setInitialAppGatePassed(true);
          if (authUser && userProfile?.onboardingCompleted) {
            setView('app');
          }
          setShowAppSplash(false);
        }}
      />
    );
  }

  if (
    view === 'app' &&
    authUser &&
    userProfile?.onboardingCompleted &&
    !initialAppGatePassed &&
    !isWorkspaceLiveSynced
  ) {
    return (
      <AppLoadingSplash
        durationMs={150}
        maxWaitMs={3500}
        readyToComplete={isWorkspaceLiveSynced}
        onComplete={() => {
          setInitialAppGatePassed(true);
        }}
      />
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(authUser)}
        hasCompletedOnboarding={Boolean(userProfile?.onboardingCompleted)}
        isResolvingProfile={isCheckingProfile}
        needsOnboarding={profileLookupState === 'needs_onboarding'}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        onPrimaryAction={() => {
          if (!authUser) {
            setView('auth');
          } else if (profileLookupState === 'needs_onboarding') {
            setView('onboarding');
          } else {
            refreshGlobalFnRef.current?.(true);
            refreshMessagesFnRef.current?.(true);
            setShowAppSplash(true);
          }
        }}
        onSignInAction={() => setView('auth')}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        onBackToLanding={() => setView('landing')}
      />
    );
  }

  if (view === 'onboarding') {
    return (
      <OnboardingFlow
        initialDraft={initialDraft}
        email={authUser?.email ?? 'account@cadence.chat'}
        selfUid={authUser?.uid}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        isSubmitting={isSavingOnboarding}
        submitError={
          schemaMissing
            ? 'Supabase tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor first.'
            : onboardingError
        }
        onComplete={handleSaveProfile}
        onSignOut={authUser ? () => void handleSignOut() : undefined}
      />
    );
  }

  const activeServer =
    servers.find((s) => s.id === activeServerId) ?? servers[0] ?? null;

  const activeVoiceServer = activeVoice
    ? servers.find((s) => s.id === activeVoice.serverId)
    : null;
  const activeVoiceChannel = activeVoiceServer?.voiceChannels.find(
    (v) => v.id === activeVoice?.channelId
  );

  const existingPeerUids = new Set(
    friendRelations.map((r) => (r.fromUid === selfUid ? r.toUid : r.fromUid))
  );

  const acceptedFriends = friendRelations
    .filter((r) => r.status === 'accepted')
    .map((r) => (r.fromUid === selfUid ? r.toUid : r.fromUid));
  const friendMembers = allMembersWithSelf.filter((m) =>
    acceptedFriends.includes(m.uid)
  );
  const communityMusicBots = [
    createLofiBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-chilling'),
    createHipHopBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-hiphop'),
    createPopBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-pop'),
    createMetalBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-metal'),
  ];
  const inspectedMember = inspectedMemberUid
    ? allMembersWithSelf.find((m) => m.uid === inspectedMemberUid) ??
      communityMusicBots.find((b) => b.uid === inspectedMemberUid) ??
      null
    : null;
  const serverMembers =
    navMode === 'home'
      ? allMembersWithSelf
      : filterServerMembers(allMembersWithSelf, activeServer);

  const activeDmPeer: MemberPresence | null =
    destination.kind === 'dm'
      ? allMembersWithSelf.find((m) => m.uid === destination.peerUid) ?? null
      : null;

  const renderCenter = () => {
    if (destination.kind === 'admin') {
      return (
        <AdminDashboardView
          isOwner={isSelfPrivileged}
          selfHubRole={selfHubRole}
          hubRolesMap={hubRolesMap}
          selfUid={selfUid}
          selfEmail={authUser?.email}
          members={allMembersWithSelf}
          adminUsers={adminUsers}
          servers={adminServers.length > 0 ? adminServers : servers}
          channelMessageStubs={channelMessageStubs}
          channelMessages={channelMessages}
          isLoadingAdminData={isLoadingAdminData}
          adminError={adminError}
          lastRefreshedAt={adminLastSyncedAt}
          onRefresh={() => void refreshAdminData()}
          onInspectMember={(member) => openMemberProfile(member.uid)}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onSelectServer={(srvId) => {
            const target =
              servers.find((s) => s.id === srvId) ??
              adminServers.find((s) => s.id === srvId);
            if (target && !servers.some((s) => s.id === srvId)) {
              const nextLeft = loadLeftServerIds(selfUid).filter(
                (id) => id !== srvId
              );
              saveLeftServerIds(selfUid, nextLeft);
              setServers((prev) => [...prev, target]);
              setSyncedServerIds((prev) =>
                prev.includes(srvId) ? prev : [...prev, srvId]
              );
            }
            setNavMode('server');
            setActiveServerId(srvId);
            if (target?.textChannels[0]) {
              setDestination({
                kind: 'text',
                serverId: srvId,
                channelId: target.textChannels[0].id,
              });
            }
          }}
          onSetHubRole={handleSetHubRole}
          onSendVcoinGift={handleSendVcoinGift}
          selfVcoinBalance={questState.vcoinBalance}
          onRootOwnerAddVcoin={
            isOwnerEmail(authUser?.email) ? handleRootOwnerAddVcoin : undefined
          }
          onCreateServer={() => setIsCreateServerOpen(true)}
          onDeleteServer={handleDeleteServer}
          onPulseModerationSync={handlePulseModerationSync}
          onPulseClearHandleDrops={handlePulseClearHandleDrops}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onClose={() => {
            const fallbackSrv =
              (activeServerId &&
                servers.find((s) => s.id === activeServerId)) ||
              servers[0] ||
              null;
            if (fallbackSrv && fallbackSrv.textChannels[0]) {
              setNavMode('server');
              setActiveServerId(fallbackSrv.id);
              setDestination({
                kind: 'text',
                serverId: fallbackSrv.id,
                channelId: fallbackSrv.textChannels[0].id,
              });
            } else {
              setNavMode('home');
              setDestination({ kind: 'friends' });
            }
          }}
        />
      );
    }

    if (destination.kind === 'quests') {
      return (
        <QuestsView
          questState={questState}
          activeVoskPlusTier={activeVoskPlusTier}
          pendingGifts={pendingGifts}
          isInVoiceChannel={Boolean(activeVoice)}
          isStreamingInVoice={Boolean(activeVoice && isSharingScreen)}
          activeVoiceChannelName={activeVoiceChannel?.name ?? null}
          onClaimDaily={handleClaimDailyQuest}
          onClaimVoiceHour={handleClaimVoiceHourQuest}
          onClaimStream={handleClaimStreamQuest}
          onClaimText={handleClaimTextQuest}
          onClaimGift={(gift) => void handleClaimVcoinGift(gift)}
          onOpenShop={() => {
            setNavMode('home');
            setDestination({ kind: 'shop' });
          }}
          onOpenVoskPlus={() => {
            setNavMode('home');
            setDestination({ kind: 'voskplus' });
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        />
      );
    }

    if (destination.kind === 'shop') {
      const friendSet = new Set(acceptedFriends);
      const giftRecipients = allMembersWithSelf
        .filter((m) => !m.isBot && m.uid !== selfUid)
        .sort((a, b) => {
          const af = friendSet.has(a.uid) ? 0 : 1;
          const bf = friendSet.has(b.uid) ? 0 : 1;
          if (af !== bf) return af - bf;
          return a.displayName.localeCompare(b.displayName);
        });
      return (
        <ShopView
          selfMember={selfMember}
          questState={questState}
          activeVoskPlusTier={activeVoskPlusTier}
          giftRecipients={giftRecipients}
          onBuyDecoration={handleBuyDecoration}
          onGiftDecoration={handleGiftDecoration}
          onEquipDecoration={handleEquipDecoration}
          onBuyBuddy={handleBuyScreenBuddy}
          onToggleBuddy={handleToggleScreenBuddy}
          onOpenPurchaseInvoices={() => {
            setSettingsInitialTab('invoices');
            setIsSettingsOpen(true);
          }}
          onOpenVoskPlus={() => {
            setNavMode('home');
            setDestination({ kind: 'voskplus' });
          }}
          onOpenQuests={() => {
            setNavMode('home');
            setDestination({ kind: 'quests' });
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        />
      );
    }

    if (destination.kind === 'voskplus') {
      const friendSet = new Set(acceptedFriends);
      const giftRecipients = allMembersWithSelf
        .filter((m) => !m.isBot && m.uid !== selfUid)
        .sort((a, b) => {
          const af = friendSet.has(a.uid) ? 0 : 1;
          const bf = friendSet.has(b.uid) ? 0 : 1;
          if (af !== bf) return af - bf;
          return a.displayName.localeCompare(b.displayName);
        });
      return (
        <VoskPlusView
          selfMember={selfMember}
          questState={questState}
          giftRecipients={giftRecipients}
          themeMode={themeMode}
          onSubscribeVoskPlus={handleSubscribeVoskPlus}
          onGiftVoskPlus={handleGiftVoskPlus}
          onApplyThemePreset={handleApplyVoskTheme}
          onOpenShop={() => {
            setNavMode('home');
            setDestination({ kind: 'shop' });
          }}
          onOpenProfile={() => {
            setSettingsInitialTab('profile');
            setIsSettingsOpen(true);
          }}
          onOpenQuests={() => {
            setNavMode('home');
            setDestination({ kind: 'quests' });
          }}
          onOpenPurchaseInvoices={() => {
            setSettingsInitialTab('invoices');
            setIsSettingsOpen(true);
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        />
      );
    }

    if (destination.kind === 'music') {
      return (
        <MusicPlayerView
          userDisplayName={selfMember.displayName}
          members={allMembersWithSelf}
          friendPeerUids={acceptedFriends}
          selfUid={selfUid}
          isMiniPlayerEnabled={isFloatingMusicEnabled}
          onToggleMiniPlayer={() =>
            setFloatingMusicEnabled(!isFloatingMusicEnabled)
          }
          onShareTrackToDm={(peerUid, track, note) => {
            musicTasteEngine.recordShare(track);
            const payload = encodeRichMessage({
              replyTo: null,
              musicShare: {
                id: track.id,
                title: track.title,
                artist: track.artist,
                genre: track.genre,
                durationSec: track.durationSec,
                artworkUrl: track.artworkUrl,
                streamUrl: track.streamUrl,
                source: track.source,
                ...(track.isPreview ? { isPreview: true } : {}),
                ...(track.isLive ? { isLive: true } : {}),
                ...(note?.trim() ? { note: note.trim() } : {}),
              },
              body: '',
            });
            handleSendDm(peerUid, payload);
          }}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        />
      );
    }

    if (destination.kind === 'movies') {
      return (
        <MoviesView
          selfMember={selfMember}
          members={allMembersWithSelf}
          friendPeerUids={acceptedFriends}
          focusedMovie={focusedMovie}
          onClearFocusedMovie={() => setFocusedMovie(null)}
          onShareMovieToDm={(peerUid, movie, note) => {
            const payload = encodeRichMessage({
              replyTo: null,
              movieShare: {
                id: movie.id,
                type: movie.type,
                title: movie.title,
                year: movie.year || undefined,
                genres: movie.genres.slice(0, 4),
                imdbRating: movie.imdbRating,
                runtime: movie.runtime || undefined,
                posterUrl: movie.posterUrl,
                backdropUrl: movie.backdropUrl || undefined,
                description: movie.description ? movie.description.slice(0, 240) : undefined,
                badge: movie.badge,
                ...(note?.trim() ? { note: note.trim() } : {}),
              },
              body: '',
            });
            handleSendDm(peerUid, payload);
          }}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onOpenProfileSettings={() => {
            setSettingsInitialTab('profile');
            setIsSettingsOpen(true);
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />
      );
    }

    if (destination.kind === 'games') {
      return (
        <GamesView
          selfMember={selfMember}
          members={allMembersWithSelf}
          friendPeerUids={acceptedFriends}
          onInviteFriendToGame={(peerUid, game, roomCode?: string) => {
            const payload = encodeRichMessage({
              replyTo: null,
              body: roomCode
                ? `🎯 Squad Invite! Join my **${game.title}** (${game.modeTag}) lobby in Voskchat Arcade! Room Code: **${roomCode}**`
                : `🎯 Challenge! Come play **${game.title}** (${game.modeTag}) with me in Voskchat Arcade!`,
            });
            handleSendDm(peerUid, payload);
          }}
          onOpenProfileSettings={() => {
            setSettingsInitialTab('profile');
            setIsSettingsOpen(true);
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />
      );
    }

    if (destination.kind === 'explore') {
      return (
        <ExplorePulseView
          servers={servers}
          members={allMembersWithSelf}
          friendPeerUids={acceptedFriends}
          selfMember={selfMember}
          unreadDmNotifications={unreadDmNotifications}
          recentDmPeers={dmPeers}
          focusedDropId={focusedPulseId}
          onClearFocusedDrop={() => setFocusedPulseId(null)}
          onShareReelToDm={(peerUid, reel) => {
            const payload = encodeRichMessage({
              replyTo: null,
              reelShare: reel,
              body: '',
            });
            handleSendDm(peerUid, payload);
          }}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onOpenMusicTrack={(track) => {
            musicDeckEngine.playTrack(track);
            setNavMode('home');
            setDestination({ kind: 'music' });
          }}
          onOpenServer={(srvId) => {
            setNavMode('server');
            setActiveServerId(srvId);
            const target = servers.find((s) => s.id === srvId);
            if (target?.textChannels[0]) {
              setDestination({
                kind: 'text',
                serverId: srvId,
                channelId: target.textChannels[0].id,
              });
            }
          }}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onPulseDropPublished={(drop) => {
            if (!drop.mediaUrl.startsWith('data:')) {
              presenceRef.current?.sendChatSignal({
                kind: 'pulse_drop_upsert',
                drop: drop as unknown as Record<string, unknown>,
              });
            }
          }}
          onPulseDropDeleted={(dropId) => {
            presenceRef.current?.sendChatSignal({
              kind: 'pulse_drop_delete',
              dropId,
            });
          }}
        />
      );
    }

    if (destination.kind === 'friends') {
      return (
        <FriendsView
          selfUid={selfUid}
          members={allMembersWithSelf}
          relations={friendRelations}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onInspectMember={(member) => openMemberProfile(member.uid)}
          onAcceptFriend={handleAcceptFriend}
          onRemoveRelation={handleRemoveRelation}
          onOpenAddFriend={() => setIsAddFriendOpen(true)}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
          onContextMenuMember={handleOpenMemberContextMenu}
        />
      );
    }

    if (destination.kind === 'dm') {
      const peer = activeDmPeer;
      const key = makeDmKey(selfUid, destination.peerUid);
      const msgs: DisplayMessage[] = sortDmsChronologically(
        dmMessages.filter((m) => m.dmKey === key)
      ).map((m) => {
        const role = memberHubRoleMap.get(m.fromUid);
        return {
          id: m.id,
          authorUid: m.fromUid,
          authorName: m.authorName,
          authorAvatar: m.authorAvatar,
          authorIsOwner: role === 'owner',
          authorHubRole: role,
          content: m.content,
          timestampLabel: m.timestampLabel,
          reactions: m.reactions ?? [],
        };
      });

      const callForThisPeer =
        activeDmCall && activeDmCall.peerUid === destination.peerUid
          ? {
              video: activeDmCall.video,
              muted: activeDmCall.muted,
              status: activeDmCall.status,
            }
          : null;

      return (
        <ChatPanel
          mode="dm"
          title={peer?.username ?? 'direct-message'}
          subtitle={peer?.displayName}
          conversationKey={key}
          peer={peer}
          messages={msgs}
          selfUid={selfUid}
          selfUsername={selfMember.username}
          allMembers={allMembersWithSelf}
          onSendMessage={(content) => handleSendDm(destination.peerUid, content)}
          onEditMessage={handleEditDmMessage}
          onDeleteMessage={handleDeleteDmMessage}
          onToggleReaction={(msgId, emoji) =>
            handleToggleDmReaction(destination.peerUid, msgId, emoji)
          }
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
          onInspectAuthor={(uid) => openMemberProfile(uid)}
          activeDmCall={callForThisPeer}
          dmVideoStream={
            dmRemoteVideoStream ?? (callForThisPeer?.video ? dmCallStream : null)
          }
          onStartDmCall={(withVideo) =>
            void handleStartDmCall(destination.peerUid, withVideo)
          }
          onToggleDmCallMute={handleToggleDmCallMute}
          onEndDmCall={handleEndDmCall}
          onJoinInvite={handleJoinServerByInvite}
          servers={servers}
          onOpenSendGift={
            peer ? () => setDmGiftPeerUid(destination.peerUid) : undefined
          }
          selfVcoinBalance={questState.vcoinBalance}
          disableInputReason={
            blockedUidSet.has(destination.peerUid)
              ? 'You blocked this user. Unblock from Friends or right-click menu to message.'
              : null
          }
          onContextMenuMember={handleOpenMemberContextMenu}
          typingUsers={Object.values(typingByKey[`dm:${key}`] ?? {})}
          onTypingChange={(isTyping) =>
            sendTypingIndicator(
              { scope: 'dm', toUid: destination.peerUid },
              isTyping
            )
          }
          onOpenMusicPlayer={() => {
            setNavMode('home');
            setDestination({ kind: 'music' });
          }}
          onOpenExplore={(reelId) => {
            setFocusedPulseId(reelId ?? null);
            setNavMode('home');
            setDestination({ kind: 'explore' });
          }}
          onOpenMovie={(movie) => {
            setFocusedMovie(movie);
            setNavMode('home');
            setDestination({ kind: 'movies' });
          }}
        />
      );
    }

    if (destination.kind === 'voice') {
      const srv = servers.find((s) => s.id === destination.serverId);
      const vc = srv?.voiceChannels.find((v) => v.id === destination.channelId);
      const roomMusicKind =
        destination.serverId === DEFAULT_COMMUNITY_SERVER.id
          ? getMusicChannelKind(vc ?? { id: destination.channelId })
          : null;
      const isRoomChilling = Boolean(roomMusicKind);
      const roomVoiceKey = `${destination.serverId}::${destination.channelId}`;
      const roomSummonedKind = !isRoomChilling
        ? effectiveSummonedBotByVoiceKey[roomVoiceKey] ?? null
        : null;
      const roomSummonedBot = roomSummonedKind
        ? {
            kind: roomSummonedKind,
            member: buildSummonedBotPresence(
              roomSummonedKind,
              destination.serverId,
              destination.channelId
            ),
          }
        : null;
      const roomSpeakBlockedReason = getVoiceSpeakBlockedReason(
        srv,
        vc ?? { id: destination.channelId }
      );
      const humanConnected = allMembersWithSelf.filter(
        (m) =>
          m.activeVoiceServerId === destination.serverId &&
          m.activeVoiceChannelId === destination.channelId
      );
      const connected = isRoomChilling
        ? [
            createMusicBotPresence(
              destination.serverId,
              vc ?? { id: destination.channelId }
            ),
            ...humanConnected,
          ]
        : roomSummonedBot
        ? [roomSummonedBot.member, ...humanConnected]
        : humanConnected;
      const remoteShareUids = Array.from(
        new Set([
          ...Object.keys(remoteScreenStreams),
          ...Object.keys(remoteRelayFrames),
        ])
      );
      const resolveViewerMembers = (sharerUid: string): MemberPresence[] => {
        const uids = streamViewersBySharerUid[sharerUid] ?? [];
        return uids
          .map((vid) => allMembersWithSelf.find((m) => m.uid === vid))
          .filter((m): m is MemberPresence => Boolean(m));
      };
      const remoteScreenShares = remoteShareUids.map((uid) => ({
        uid,
        displayName:
          allMembersWithSelf.find((m) => m.uid === uid)?.displayName ?? 'Member',
        stream: remoteScreenStreams[uid] ?? null,
        relayFrameUrl: remoteRelayFrames[uid] ?? null,
        viewers: resolveViewerMembers(uid),
      }));
      const voiceChatMsgs: DisplayMessage[] = channelMessages
        .filter((m) => m.channelId === destination.channelId)
        .map((m) => {
          const role = memberHubRoleMap.get(m.authorId);
          return {
            id: m.id,
            authorUid: m.authorId,
            authorName: m.authorName,
            authorUsername: m.authorUsername,
            authorAvatar: m.authorAvatar,
            authorIsOwner: role === 'owner',
            authorHubRole: role,
            content: m.content,
            timestampLabel: m.timestampLabel,
            reactions: m.reactions,
          };
        });
      const srvMentionCandidates = filterServerMembers(
        allMembersWithSelf,
        srv ?? null
      );

      return (
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <VoiceRoomView
            serverName={srv?.name ?? 'Server'}
            channelName={vc?.name ?? 'Voice'}
            connectedMembers={connected}
            selfUid={selfUid}
            selfSpeaking={selfSpeaking}
            speakingUids={remoteSpeakingMap}
            isMuted={isMuted}
            isDeafened={isDeafened}
            isSharingScreen={isSharingScreen}
            screenStream={screenStream}
            remoteScreenShares={remoteScreenShares}
            onRequestWatchStream={(peerUid) =>
              voiceRtcRef.current?.requestScreenShare(peerUid)
            }
            subscribeRelayFrame={subscribeRelayFrame}
            subscribeRelayStats={subscribeRelayStats}
            getVideoStats={getVideoStats}
            onP2pVideoLive={handleP2pVideoLive}
            selfStreamViewers={
              streamViewersBySharerUid[selfUid]
                ?.map((vid) => allMembersWithSelf.find((m) => m.uid === vid))
                .filter((m): m is MemberPresence => Boolean(m)) ?? []
            }
            micError={micError}
            onRetryMic={() => setMicRetryTick((n) => n + 1)}
            audioPlaybackBlocked={audioPlaybackBlocked}
            onEnableAudio={() => voiceRtcRef.current?.resumeAudioPlayback()}
            voiceDiagnostics={voiceDiagnostics}
            onToggleMute={handleToggleMute}
            onToggleDeafen={handleToggleDeafen}
            onToggleScreenShare={() => void handleToggleScreenShare()}
            onDisconnect={() => handleDisconnectVoice()}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            isChatOpen={isVoiceChatOpen}
            onToggleChat={() => setIsVoiceChatOpen((v) => !v)}
            isMembersOpen={isVoiceMembersOpen}
            onToggleMembers={() => setIsVoiceMembersOpen((v) => !v)}
            onInspectMember={(member) => openMemberProfile(member.uid)}
            inputMode={voiceSettings.inputMode}
            pttKeyLabel={voiceSettings.pttKeyLabel || DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyLabel}
            isPttActive={isPttActive}
            onOpenKeybindSettings={() => {
              setSettingsInitialTab('keybinds');
              setIsSettingsOpen(true);
            }}
            isChillingChannel={isRoomChilling}
            musicKind={roomMusicKind}
            speakRestrictedReason={
              activeVoice?.serverId === destination.serverId &&
              (isServerVoiceDeafened || isServerVoiceMuted)
                ? activeVoiceSpeakRestrictedReason
                : roomSpeakBlockedReason
            }
            lofiState={lofiState}
            onResumeLofi={() => lofiPlayer.resume()}
            onChangeLofiVolume={(vol) => lofiPlayer.setVolume(vol)}
            onSelectLofiStation={(stationId) => lofiPlayer.selectStation(stationId)}
            onStepLofiStation={(delta) => lofiPlayer.stepStation(delta)}
            summonedBot={roomSummonedBot}
            onDismissSummonedBot={
              roomSummonedBot
                ? () =>
                    handleSetSummonedVoiceBot(
                      destination.serverId,
                      destination.channelId,
                      null
                    )
                : undefined
            }
            onContextMenuMember={handleOpenMemberContextMenu}
            disabledStreamUids={disabledStreamUids}
            onSetStreamDisabled={handleSetStreamDisabled}
            onPlaySoundboardPad={handlePlaySoundboardPad}
            onStopSoundboard={() => soundboardEngine.stopAll()}
            soundboardVolume={soundboardVolume}
            onChangeSoundboardVolume={setSoundboardVolume}
            soundboardMutedAll={soundboardMutedAll}
            onToggleSoundboardMuteAll={handleToggleSoundboardMuteAll}
            soundboardRestrictedReason={
              activeVoice?.serverId === destination.serverId
                ? activeVoiceSoundboardRestrictedReason
                : roomSpeakBlockedReason
            }
            soundboardActiveByUid={soundboardActiveByUid}
            soundboardMutedUids={soundboardMutedUids}
            serverSoundboardMutedUids={Object.fromEntries(
              Object.entries(srv?.voiceModerations ?? {})
                .filter(([, mod]) => Boolean(mod?.soundboardMuted))
                .map(([uid]) => [uid, true])
            )}
          />
          {isVoiceChatOpen && (
            <div className="hidden h-full w-80 shrink-0 border-l-2 border-[#11131C] dark:border-[#323958] md:flex md:flex-col">
              <ChatPanel
                mode="channel"
                title={vc?.name ?? 'voice-chat'}
                conversationKey={`${destination.serverId}_${destination.channelId}`}
                messages={voiceChatMsgs}
                selfUid={selfUid}
                selfUsername={selfMember.username}
                mentionCandidates={srvMentionCandidates}
                allMembers={allMembersWithSelf}
                canModerate={canUserManageServer(srv)}
                disableInputReason={getSelfTimeoutMessage(srv)}
                slowmodeNotice={chatSlowmodeNotice}
                onDismissSlowmodeNotice={() => setChatSlowmodeNotice(null)}
                onSendMessage={(content) =>
                  handleSendServerMessage(
                    destination.serverId,
                    destination.channelId,
                    content
                  )
                }
                onEditMessage={(msgId, nextContent) =>
                  handleEditServerMessage(
                    destination.serverId,
                    msgId,
                    nextContent
                  )
                }
                onDeleteMessage={(msgId) =>
                  handleDeleteServerMessage(destination.serverId, msgId)
                }
                onToggleReaction={(msgId, emoji) =>
                  handleToggleChannelReaction(
                    destination.serverId,
                    msgId,
                    emoji
                  )
                }
                onInspectAuthor={(uid) => openMemberProfile(uid)}
                onJoinInvite={handleJoinServerByInvite}
                servers={servers}
                isInVoiceChannel={Boolean(activeVoice)}
                activeVoiceChannelName={activeVoiceChannel?.name ?? null}
                activeVoiceSummonedBot={activeVoiceSummonedBot}
                onExecuteSlashBotCommand={(action, botKind, query) =>
                  handleExecuteSlashBotCommand(
                    destination.serverId,
                    action,
                    botKind,
                    query
                  )
                }
                onContextMenuMember={handleOpenMemberContextMenu}
                typingUsers={Object.values(
                  typingByKey[
                    `ch:${destination.serverId}::${destination.channelId}`
                  ] ?? {}
                )}
                onTypingChange={(isTyping) =>
                  sendTypingIndicator(
                    {
                      scope: 'channel',
                      serverId: destination.serverId,
                      channelId: destination.channelId,
                    },
                    isTyping
                  )
                }
                onOpenMovie={(movie) => {
                  setFocusedMovie(movie);
                  setNavMode('home');
                  setDestination({ kind: 'movies' });
                }}
              />
            </div>
          )}
        </div>
      );
    }

    const srv = servers.find((s) => s.id === destination.serverId);
    const tc = srv?.textChannels.find((t) => t.id === destination.channelId);
    const srvMentionCandidates = filterServerMembers(
      allMembersWithSelf,
      srv ?? null
    );
    const msgs: DisplayMessage[] = channelMessages
      .filter((m) => m.channelId === destination.channelId)
      .map((m) => {
        const role = memberHubRoleMap.get(m.authorId);
        return {
          id: m.id,
          authorUid: m.authorId,
          authorName: m.authorName,
          authorUsername: m.authorUsername,
          authorAvatar: m.authorAvatar,
          authorIsOwner: role === 'owner',
          authorHubRole: role,
          content: m.content,
          timestampLabel: m.timestampLabel,
          reactions: m.reactions,
        };
      });

    const isServerChatLoading =
      switchingServerId === destination.serverId ||
      loadingServerMsgsId === destination.serverId ||
      (Boolean(authUser) &&
        hydratedServerIdRef.current !== destination.serverId &&
        msgs.length === 0);

    return (
      <ChatPanel
        mode="channel"
        title={tc?.name ?? 'general'}
        subtitle={tc?.topic}
        conversationKey={`${destination.serverId}_${destination.channelId}`}
        messages={msgs}
        isLoadingMessages={isServerChatLoading}
        selfUid={selfUid}
        selfUsername={selfMember.username}
        activeServer={srv}
        mentionCandidates={srvMentionCandidates}
        allMembers={allMembersWithSelf}
        canModerate={canUserManageServer(srv)}
        disableInputReason={
          getSelfTimeoutMessage(srv) || getChannelWriteBlockedReason(srv, tc)
        }
        slowmodeNotice={chatSlowmodeNotice}
        onDismissSlowmodeNotice={() => setChatSlowmodeNotice(null)}
        onSendMessage={(content) =>
          handleSendServerMessage(
            destination.serverId,
            destination.channelId,
            content
          )
        }
        onEditMessage={(msgId, nextContent) =>
          handleEditServerMessage(destination.serverId, msgId, nextContent)
        }
        onDeleteMessage={(msgId) =>
          handleDeleteServerMessage(destination.serverId, msgId)
        }
        onToggleReaction={(msgId, emoji) =>
          handleToggleChannelReaction(destination.serverId, msgId, emoji)
        }
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        isRightPanelOpen={isRightPanelOpen}
        onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        onInspectAuthor={(uid) => openMemberProfile(uid)}
        onJoinInvite={handleJoinServerByInvite}
        onOpenInvite={() => setIsInviteModalOpen(true)}
        onOpenServerSettings={() => setIsServerSettingsOpen(true)}
        onOpenCreateChannel={() =>
          setChannelModalTarget({ kind: 'voice' })
        }
        onOpenVoskPlus={() => {
          setNavMode('home');
          setDestination({ kind: 'voskplus' });
        }}
        servers={servers}
        isInVoiceChannel={Boolean(activeVoice)}
        activeVoiceChannelName={activeVoiceChannel?.name ?? null}
        activeVoiceSummonedBot={activeVoiceSummonedBot}
        onExecuteSlashBotCommand={(action, botKind, query) =>
          handleExecuteSlashBotCommand(
            destination.serverId,
            action,
            botKind,
            query
          )
        }
        onContextMenuMember={handleOpenMemberContextMenu}
        typingUsers={Object.values(
          typingByKey[
            `ch:${destination.serverId}::${destination.channelId}`
          ] ?? {}
        )}
        onTypingChange={(isTyping) =>
          sendTypingIndicator(
            {
              scope: 'channel',
              serverId: destination.serverId,
              channelId: destination.channelId,
            },
            isTyping
          )
        }
        onOpenExplore={(reelId) => {
          setFocusedPulseId(reelId ?? null);
          setNavMode('home');
          setDestination({ kind: 'explore' });
        }}
        onOpenMovie={(movie) => {
          setFocusedMovie(movie);
          setNavMode('home');
          setDestination({ kind: 'movies' });
        }}
      />
    );
  };

  const rightPanelMembers =
    navMode === 'server' && activeServer?.id === DEFAULT_COMMUNITY_SERVER.id
      ? [
          ...serverMembers,
          createLofiBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-chilling'),
          createHipHopBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-hiphop'),
          createPopBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-pop'),
          createMetalBotPresence(DEFAULT_COMMUNITY_SERVER.id, 'vc-metal'),
        ]
      : serverMembers;

  return (
    <NotificationsProvider value={notificationsContextValue}>
    <div className="fixed inset-x-0 bottom-0 top-[calc(var(--vosk-titlebar-h,0px)+var(--vosk-update-h,0px))] flex h-[calc(100dvh-var(--vosk-titlebar-h,0px)-var(--vosk-update-h,0px))] w-full overflow-hidden overscroll-none bg-[#DCE0FF] text-[#11131C] dark:bg-[#0F111A] dark:text-[#F1F4FF]">
      <AppWorldThemeOverlay themeId={activeWorldThemeId} />
      {/* Desktop Left Rail + Sidebar (stays visible on medium/narrow desktop like Discord) */}
      <div className="hidden h-full md:flex">
        <ServerRail
          servers={servers}
          members={allMembersWithSelf}
          activeServerId={activeServer?.id ?? null}
          activeVoiceServerId={activeVoice?.serverId ?? null}
          isHomeActive={
            navMode === 'home' &&
            destination.kind !== 'explore' &&
            destination.kind !== 'music' &&
            destination.kind !== 'movies' &&
            destination.kind !== 'games'
          }
          isExploreActive={destination.kind === 'explore'}
          isMusicActive={destination.kind === 'music'}
          isMusicPlaying={isMusicDeckPlaying}
          isMoviesActive={destination.kind === 'movies'}
          isGamesActive={destination.kind === 'games'}
          unreadByServer={unreadByServer}
          mentionUnreadByServer={mentionUnreadByServer}
          unreadDmNotifications={unreadDmNotifications}
          onSelectHome={() => {
            setNavMode('home');
            setDestination({ kind: 'friends' });
          }}
          onSelectExplore={() => {
            setFocusedPulseId(null);
            setNavMode('home');
            setDestination({ kind: 'explore' });
          }}
          onSelectMusic={() => {
            setNavMode('home');
            setDestination({ kind: 'music' });
          }}
          onSelectMovies={() => {
            setNavMode('home');
            setDestination({ kind: 'movies' });
          }}
          onSelectGames={() => {
            setNavMode('home');
            setDestination({ kind: 'games' });
          }}
          onSelectDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onSelectServer={(srvId) => triggerServerSwitch(srvId)}
          onOpenCreateServer={() => setIsCreateServerOpen(true)}
          onOpenDownloadDesktop={() => setIsDownloadDesktopOpen(true)}
          onContextMenuServer={handleOpenServerContextMenu}
          mutedServerIds={mutedServerIds}
        />
        {destination.kind !== 'explore' &&
          destination.kind !== 'movies' &&
          destination.kind !== 'games' && (
        <div className="relative z-20 flex h-full">
        <ChannelSidebar
          mode={navMode}
          server={activeServer}
          isLoading={
            navMode === 'server' &&
            Boolean(activeServer) &&
            (switchingServerId === activeServer?.id ||
              loadingServerMsgsId === activeServer?.id)
          }
          destination={destination}
          members={allMembersWithSelf}
          dmPeers={dmPeers}
          selfMember={selfMember}
          unreadByChannel={unreadByChannel}
          mentionUnreadByChannel={mentionUnreadByChannel}
          unreadByDm={unreadByDm}
          activeVoiceServerName={activeVoiceServer?.name ?? null}
          activeVoiceChannelName={activeVoiceChannel?.name ?? null}
          activeVoiceKey={
            activeVoice
              ? `${activeVoice.serverId}::${activeVoice.channelId}::${voiceSessionSeq}`
              : null
          }
          onSelectFriends={() => {
            setNavMode('home');
            setDestination({ kind: 'friends' });
          }}
          onSelectQuests={() => {
            setNavMode('home');
            setDestination({ kind: 'quests' });
          }}
          onSelectShop={() => {
            setNavMode('home');
            setDestination({ kind: 'shop' });
          }}
          onSelectVoskPlus={() => {
            setNavMode('home');
            setDestination({ kind: 'voskplus' });
          }}
          onSelectMusic={() => {
            setNavMode('home');
            setDestination({ kind: 'music' });
          }}
          isMusicPlaying={isMusicDeckPlaying}
          activeVoskPlusTier={getActiveVoskPlusTier(questState.voskPlus)}
          ownedDecorationsCount={questState.ownedDecorations?.length ?? 0}
          questsClaimableCount={questsClaimableCount}
          vcoinBalance={questState.vcoinBalance}
          pendingGiftCount={pendingGifts.length}
          pendingFriendRequestCount={
            friendRelations.filter(
              (r) => r.status === 'pending' && r.toUid === selfUid
            ).length
          }
          onOpenGifts={() => setIsGiftModalOpen(true)}
          summonedBotByVoiceKey={effectiveSummonedBotByVoiceKey}
          onSelectDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onSelectTextChannel={(srvId, chId) => {
            setNavMode('server');
            setDestination({ kind: 'text', serverId: srvId, channelId: chId });
          }}
          onJoinVoiceChannel={handleJoinVoice}
          canMoveVoiceMembers={canMoveVoiceMembersInServer(activeServer)}
          onMoveVoiceMember={handleMoveVoiceMember}
          onCreateChannel={(kind, categoryId) =>
            setChannelModalTarget({ kind, categoryId })
          }
          canManageServer={canUserManageServer(activeServer)}
          onToggleMute={handleToggleMute}
          onToggleDeafen={handleToggleDeafen}
          onDisconnectVoice={() => handleDisconnectVoice()}
          getVoiceRttMs={() =>
            voiceRtcRef.current?.getActiveVoiceRttMs() ?? Promise.resolve(null)
          }
          onOpenQuickSearch={() => setIsQuickSearchOpen(true)}
          onOpenSettings={() => {
            setSettingsInitialTab('profile');
            setIsSettingsOpen(true);
          }}
          onOpenSettingsTab={(tab) => {
            setSettingsInitialTab(tab);
            setIsSettingsOpen(true);
          }}
          onOpenLanding={() => setView('landing')}
          onChangeStatus={handleChangeStatus}
          onChangeCustomStatus={handleChangeCustomStatus}
          onOpenInvite={() => setIsInviteModalOpen(true)}
          onOpenServerSettings={() => {
            setServerSettingsInitialTab('overview');
            setIsServerSettingsOpen(true);
          }}
          onCreateCategory={() => {
            setServerSettingsInitialTab('channels');
            setIsServerSettingsOpen(true);
          }}
          onMarkServerAsRead={handleMarkServerAsRead}
          onCopyServerLink={(srv) => void handleCopyServerLink(srv)}
          onLeaveServer={handleLeaveServer}
          onReportServer={handleReportServer}
          onEditChannel={(serverId, channelId, kind) =>
            setEditingChannelTarget({ serverId, channelId, kind })
          }
          onUpdateServerLayout={handleUpdateServerLayout}
          onSignOut={() => void handleSignOut()}
          isOwner={isSelfPrivileged}
          onOpenAdminPanel={() => {
            setNavMode('home');
            setDestination({ kind: 'admin' });
          }}
          isInChillingChannel={isActiveVoiceChilling}
          themeMode={themeMode}
          onToggleTheme={handleToggleTheme}
          onInspectMember={(member) => openMemberProfile(member.uid)}
          onContextMenuMember={handleOpenMemberContextMenu}
          typingUids={typingUidsMap}
          activeWorldServerId={activeWorldServer?.id ?? null}
          onOpenServerWorld={handleOpenServerWorld}
          selfSpeaking={selfSpeaking}
          speakingUids={remoteSpeakingMap}
          soundboardActiveByUid={soundboardActiveByUid}
        />
        </div>
        )}
      </div>

      {/* Mobile Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative z-10 flex h-full">
            <ServerRail
              servers={servers}
              members={allMembersWithSelf}
              activeServerId={activeServer?.id ?? null}
              activeVoiceServerId={activeVoice?.serverId ?? null}
              isHomeActive={
                navMode === 'home' &&
                destination.kind !== 'explore' &&
                destination.kind !== 'music' &&
                destination.kind !== 'movies' &&
                destination.kind !== 'games'
              }
              isExploreActive={destination.kind === 'explore'}
              isMusicActive={destination.kind === 'music'}
              isMusicPlaying={isMusicDeckPlaying}
              isMoviesActive={destination.kind === 'movies'}
              isGamesActive={destination.kind === 'games'}
              unreadByServer={unreadByServer}
              mentionUnreadByServer={mentionUnreadByServer}
              unreadDmNotifications={unreadDmNotifications}
              onSelectHome={() => {
                setNavMode('home');
                setDestination({ kind: 'friends' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectExplore={() => {
                setFocusedPulseId(null);
                setNavMode('home');
                setDestination({ kind: 'explore' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectMusic={() => {
                setNavMode('home');
                setDestination({ kind: 'music' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectMovies={() => {
                setNavMode('home');
                setDestination({ kind: 'movies' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectGames={() => {
                setNavMode('home');
                setDestination({ kind: 'games' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectDm={(peerUid) => {
                setNavMode('home');
                setDestination({ kind: 'dm', peerUid });
                setIsMobileSidebarOpen(false);
              }}
              onSelectServer={(srvId) => {
                triggerServerSwitch(srvId);
                setIsMobileSidebarOpen(false);
              }}
              onOpenCreateServer={() => {
                setIsMobileSidebarOpen(false);
                setIsCreateServerOpen(true);
              }}
              onOpenDownloadDesktop={() => {
                setIsMobileSidebarOpen(false);
                setIsDownloadDesktopOpen(true);
              }}
              onContextMenuServer={handleOpenServerContextMenu}
              mutedServerIds={mutedServerIds}
            />
            <ChannelSidebar
              mode={navMode}
              server={activeServer}
              isLoading={
                navMode === 'server' &&
                Boolean(activeServer) &&
                (switchingServerId === activeServer?.id ||
                  loadingServerMsgsId === activeServer?.id)
              }
              destination={destination}
              members={allMembersWithSelf}
              dmPeers={dmPeers}
              selfMember={selfMember}
              unreadByChannel={unreadByChannel}
              mentionUnreadByChannel={mentionUnreadByChannel}
              unreadByDm={unreadByDm}
              activeVoiceServerName={activeVoiceServer?.name ?? null}
              activeVoiceChannelName={activeVoiceChannel?.name ?? null}
              activeVoiceKey={
                activeVoice
                  ? `${activeVoice.serverId}::${activeVoice.channelId}::${voiceSessionSeq}`
                  : null
              }
              onSelectFriends={() => {
                setNavMode('home');
                setDestination({ kind: 'friends' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectQuests={() => {
                setNavMode('home');
                setDestination({ kind: 'quests' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectShop={() => {
                setNavMode('home');
                setDestination({ kind: 'shop' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectVoskPlus={() => {
                setNavMode('home');
                setDestination({ kind: 'voskplus' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectMusic={() => {
                setNavMode('home');
                setDestination({ kind: 'music' });
                setIsMobileSidebarOpen(false);
              }}
              isMusicPlaying={isMusicDeckPlaying}
              activeVoskPlusTier={getActiveVoskPlusTier(questState.voskPlus)}
              ownedDecorationsCount={questState.ownedDecorations?.length ?? 0}
              questsClaimableCount={questsClaimableCount}
              vcoinBalance={questState.vcoinBalance}
              pendingGiftCount={pendingGifts.length}
              pendingFriendRequestCount={
                friendRelations.filter(
                  (r) => r.status === 'pending' && r.toUid === selfUid
                ).length
              }
              onOpenGifts={() => {
                setIsMobileSidebarOpen(false);
                setIsGiftModalOpen(true);
              }}
              summonedBotByVoiceKey={effectiveSummonedBotByVoiceKey}
              onSelectDm={(peerUid) => {
                setNavMode('home');
                setDestination({ kind: 'dm', peerUid });
                setIsMobileSidebarOpen(false);
              }}
              onSelectTextChannel={(srvId, chId) => {
                setNavMode('server');
                setDestination({ kind: 'text', serverId: srvId, channelId: chId });
                setIsMobileSidebarOpen(false);
              }}
              onJoinVoiceChannel={handleJoinVoice}
              canMoveVoiceMembers={canMoveVoiceMembersInServer(activeServer)}
              onMoveVoiceMember={handleMoveVoiceMember}
              onCreateChannel={(kind, categoryId) => {
                setIsMobileSidebarOpen(false);
                setChannelModalTarget({ kind, categoryId });
              }}
              canManageServer={canUserManageServer(activeServer)}
              onToggleMute={handleToggleMute}
              onToggleDeafen={handleToggleDeafen}
              onDisconnectVoice={() => handleDisconnectVoice()}
              getVoiceRttMs={() =>
                voiceRtcRef.current?.getActiveVoiceRttMs() ?? Promise.resolve(null)
              }
              onOpenQuickSearch={() => {
                setIsMobileSidebarOpen(false);
                setIsQuickSearchOpen(true);
              }}
              onOpenSettings={() => {
                setIsMobileSidebarOpen(false);
                setSettingsInitialTab('profile');
                setIsSettingsOpen(true);
              }}
              onOpenSettingsTab={(tab) => {
                setIsMobileSidebarOpen(false);
                setSettingsInitialTab(tab);
                setIsSettingsOpen(true);
              }}
              onOpenLanding={() => {
                setIsMobileSidebarOpen(false);
                setView('landing');
              }}
              onChangeStatus={handleChangeStatus}
              onChangeCustomStatus={handleChangeCustomStatus}
              onOpenInvite={() => {
                setIsMobileSidebarOpen(false);
                setIsInviteModalOpen(true);
              }}
              onOpenServerSettings={() => {
                setIsMobileSidebarOpen(false);
                setServerSettingsInitialTab('overview');
                setIsServerSettingsOpen(true);
              }}
              onCreateCategory={() => {
                setIsMobileSidebarOpen(false);
                setServerSettingsInitialTab('channels');
                setIsServerSettingsOpen(true);
              }}
              onMarkServerAsRead={(srvId) => {
                handleMarkServerAsRead(srvId);
                setIsMobileSidebarOpen(false);
              }}
              onCopyServerLink={(srv) => void handleCopyServerLink(srv)}
              onLeaveServer={handleLeaveServer}
              onReportServer={(srv) => {
                handleReportServer(srv);
                setIsMobileSidebarOpen(false);
              }}
              onEditChannel={(serverId, channelId, kind) => {
                setIsMobileSidebarOpen(false);
                setEditingChannelTarget({ serverId, channelId, kind });
              }}
              onUpdateServerLayout={handleUpdateServerLayout}
              onSignOut={() => {
                setIsMobileSidebarOpen(false);
                void handleSignOut();
              }}
              isOwner={isSelfPrivileged}
              onOpenAdminPanel={() => {
                setIsMobileSidebarOpen(false);
                setNavMode('home');
                setDestination({ kind: 'admin' });
              }}
              isInChillingChannel={isActiveVoiceChilling}
              themeMode={themeMode}
              onToggleTheme={handleToggleTheme}
              onInspectMember={(member) => {
                setIsMobileSidebarOpen(false);
                openMemberProfile(member.uid);
              }}
              onContextMenuMember={(member, e) => {
                setIsMobileSidebarOpen(false);
                handleOpenMemberContextMenu(member, e);
              }}
              typingUids={typingUidsMap}
              activeWorldServerId={activeWorldServer?.id ?? null}
              onOpenServerWorld={handleOpenServerWorld}
              selfSpeaking={selfSpeaking}
              speakingUids={remoteSpeakingMap}
              soundboardActiveByUid={soundboardActiveByUid}
            />
          </div>
        </div>
      )}

      {/* Center Content */}
      <main className="relative flex min-w-0 flex-1 overflow-hidden bg-[#E2E6FF] dark:bg-[#1D2235]">
        <div
          key={
            destination.kind === 'dm'
              ? `dm:${destination.peerUid}`
              : destination.kind === 'text'
                ? `text:${destination.serverId}:${destination.channelId}`
                : destination.kind === 'voice'
                  ? `voice:${destination.serverId}:${destination.channelId}`
                  : destination.kind
          }
          className={`${
            destination.kind === 'text' || destination.kind === 'dm'
              ? ''
              : 'vosk-view-enter '
          }flex min-w-0 flex-1 overflow-hidden`}
        >
          {renderCenter()}
        </div>

        {activeWorldServer && (
          <ServerWorldModal
            key={activeWorldServer.id}
            server={activeWorldServer}
            selfMember={selfMember}
            isMuted={selfMember.isMuted}
            isDeafened={selfMember.isDeafened}
            onToggleMute={handleToggleMute}
            onToggleDeafen={handleToggleDeafen}
            selfSpeaking={selfSpeaking}
            viewMode={worldViewMode}
            onChangeViewMode={handleWorldViewModeChange}
            onClose={() => setActiveWorldServer(null)}
          />
        )}

        {incomingDmCall && (
          <div
            role="dialog"
            aria-label={`Incoming call from ${incomingDmCall.fromName}`}
            className="fixed top-4 right-4 z-[70] flex w-80 max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border-2 border-[#11131C] bg-[#F7F9FC] p-3.5 text-[#11131C] shadow-[5px_5px_0px_#11131C] dark:border-[#48E58B] dark:bg-[#191D2F] dark:text-[#F4F6FD] dark:shadow-[5px_5px_0px_#06070C]"
          >
            <div className="relative shrink-0">
              <DecoratedAvatar
                src={incomingDmCall.fromAvatar}
                alt={incomingDmCall.fromName}
                sizeClass="h-12 w-12"
                decorationId={incomingDmCall.fromDecoration}
                imgClassName="border-2 border-[#11131C] bg-white dark:border-[#323958]"
              />
              <span className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 animate-ping rounded-full bg-[#48E58B]/75" />
              <span className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#11131C] bg-[#48E58B]" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 font-mono text-[10px] font-extrabold tracking-wider text-[#15803D] uppercase dark:text-[#48E58B]">
                {incomingDmCall.video ? (
                  <>
                    <Video className="h-3 w-3" /> Incoming Video Call
                  </>
                ) : (
                  <>
                    <Phone className="h-3 w-3" /> Incoming Voice Call
                  </>
                )}
              </p>
              <p className="truncate text-sm font-extrabold">
                {incomingDmCall.fromName}
              </p>
              <p className="truncate text-[11px] font-semibold text-[#5A627A] dark:text-[#8E96B2]">
                @{incomingDmCall.fromUsername}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleDeclineIncomingDmCall}
                title="Decline call"
                aria-label="Decline call"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#F43F5E] text-white shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <PhoneOff className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleAcceptIncomingDmCall()}
                title="Answer call"
                aria-label="Answer call"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Phone className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {voiceDisconnectToast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed top-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 shadow-[4px_4px_0px_#11131C] dark:shadow-[4px_4px_0px_#06070C] ${
              voiceDisconnectToast.tone === 'move'
                ? 'border-[#11131C] bg-[#DCFCE7] text-[#14532D] dark:border-[#48E58B] dark:bg-[#132E22] dark:text-[#DCFCE7]'
                : 'border-[#11131C] bg-[#FFE4E8] text-[#9F1239] dark:border-[#FB7185] dark:bg-[#2F131D] dark:text-[#FFE4E8]'
            }`}
          >
            {voiceDisconnectToast.tone === 'move' ? (
              <ArrowRightLeft className="h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#48E58B]" />
            ) : (
              <PhoneOff className="h-4 w-4 shrink-0 text-[#E11D48] dark:text-[#FB7185]" />
            )}
            <span className="text-xs font-extrabold whitespace-nowrap">
              {voiceDisconnectToast.message}
            </span>
            <button
              type="button"
              onClick={() => setVoiceDisconnectToast(null)}
              aria-label="Dismiss voice notice"
              className="rounded-md px-1.5 py-0.5 text-xs font-extrabold hover:bg-black/10 dark:hover:bg-white/10"
            >
              ×
            </button>
          </div>
        )}

        <IncomingMessageToastStack
          items={incomingMessageToasts}
          hasMentionToast={Boolean(mentionToast)}
          onOpen={(target) => {
            dismissIncomingMessageToast(target.id);
            if (target.kind === 'dm' || target.kind === 'game') {
              setNavMode('home');
              setDestination({ kind: 'dm', peerUid: target.authorUid });
            } else if (target.serverId && target.channelId) {
              triggerServerSwitch(target.serverId, target.channelId);
            }
          }}
          onDismiss={dismissIncomingMessageToast}
          onQuickReply={(target, text) => {
            if (target.kind === 'game') return;
            notificationReplyHandlerRef.current({
              kind: target.kind,
              authorUid: target.authorUid,
              serverId: target.serverId,
              channelId: target.channelId,
              text,
            });
          }}
          onMute={(target, scope) => {
            applyNotificationMute({
              scope,
              kind: target.kind,
              authorUid: target.authorUid,
              serverId: target.serverId,
              channelId: target.channelId,
            });
          }}
        />

        {appNoticeToast && (
          <div
            role="status"
            aria-live="polite"
            className="vosk-view-enter fixed top-12 left-1/2 z-[75] flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/15 bg-[#141620]/95 px-4 py-2 text-xs font-semibold text-white shadow-[0_14px_34px_rgba(0,0,0,0.5)] backdrop-blur-md"
          >
            <span>{appNoticeToast.message}</span>
            <button
              type="button"
              onClick={() => setAppNoticeToast(null)}
              aria-label="Dismiss notice"
              className="rounded px-1 text-[#8E98C2] hover:text-white"
            >
              ×
            </button>
          </div>
        )}

        {mentionToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed right-4 bottom-4 z-50 flex max-w-xs items-center gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF9C3] px-3.5 py-2.5 text-[#11131C] shadow-[4px_4px_0px_#11131C] dark:border-[#FDE047] dark:bg-[#2B2410] dark:text-[#FEF9C3] dark:shadow-[4px_4px_0px_#06070C]"
          >
            <button
              type="button"
              onClick={() => {
                triggerServerSwitch(mentionToast.serverId, mentionToast.channelId);
                setMentionToast(null);
              }}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate font-mono text-[10px] font-extrabold uppercase text-[#A16207] dark:text-[#FDE047]">
                {mentionToast.isEveryone
                  ? `@everyone in #${mentionToast.channelName}`
                  : `@${selfMember.username} in #${mentionToast.channelName}`}
              </p>
              <p className="truncate text-xs font-extrabold">
                {mentionToast.authorName}: {mentionToast.preview}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setMentionToast(null)}
              aria-label="Dismiss notification"
              className="rounded-md px-1.5 py-0.5 text-xs font-extrabold hover:bg-black/10 dark:hover:bg-white/10"
            >
              ×
            </button>
          </div>
        )}
      </main>

      {/* Right Active Now (Friends only) / DM Profile / Server Members Sidebar */}
      {!(activeWorldServer && worldViewMode === 'embedded') &&
        (destination.kind === 'voice' ? isVoiceMembersOpen : isRightPanelOpen) &&
        destination.kind !== 'admin' &&
        destination.kind !== 'voskplus' &&
        destination.kind !== 'music' &&
        destination.kind !== 'movies' &&
        destination.kind !== 'games' &&
        destination.kind !== 'explore' &&
        (navMode === 'server' ||
          destination.kind === 'friends' ||
          destination.kind === 'dm') && (
        <div
          key={
            navMode === 'server'
              ? `rp-srv:${activeServer?.id ?? 'none'}`
              : `rp-${destination.kind}:${destination.kind === 'dm' ? destination.peerUid : ''}`
          }
          className="vosk-sidebar-swap fixed inset-y-0 right-0 z-30 flex lg:static lg:z-auto"
        >
          <RightPanel
            mode={
              navMode === 'home'
                ? destination.kind === 'dm'
                  ? 'dm'
                  : 'friends'
                : 'server'
            }
            isLoading={
              navMode === 'server' &&
              Boolean(activeServer) &&
              (switchingServerId === activeServer?.id ||
                loadingServerMsgsId === activeServer?.id)
            }
            members={rightPanelMembers}
            servers={servers}
            activeServer={navMode === 'server' ? activeServer : null}
            selfUid={selfUid}
            dmPeer={activeDmPeer}
            relations={friendRelations}
            onSendFriendRequest={handleSendFriendRequest}
            onAcceptFriend={handleAcceptFriend}
            onRemoveRelation={handleRemoveRelation}
            onSelectServer={(srvId) => triggerServerSwitch(srvId)}
            onOpenServerWorld={handleOpenServerWorld}
            onOpenMusic={() => {
              setNavMode('home');
              setDestination({ kind: 'music' });
            }}
            onJoinVoice={handleJoinVoice}
            onInspectMember={(member) => openMemberProfile(member.uid)}
            onContextMenuMember={handleOpenMemberContextMenu}
            onCloseMobile={() => setIsRightPanelOpen(false)}
            typingUids={typingUidsMap}
          />
        </div>
      )}

      {/* Modals & Profile Popovers */}
      {channelModalTarget && activeServer && canUserManageServer(activeServer) && (
        <CreateChannelModal
          kind={channelModalTarget.kind}
          serverName={activeServer.name}
          categoryName={
            channelModalTarget.categoryId
              ? activeServer.categories?.find(
                  (c) => c.id === channelModalTarget.categoryId
                )?.name
              : undefined
          }
          onClose={() => setChannelModalTarget(null)}
          onCreate={handleCreateChannel}
        />
      )}

      {isCreateServerOpen && (
        <CreateServerModal
          onClose={() => setIsCreateServerOpen(false)}
          onCreate={handleCreateServer}
          onJoinByInvite={handleJoinServerByInvite}
        />
      )}

      {isInviteModalOpen && activeServer && (
        <ServerInviteModal
          server={activeServer}
          friends={friendMembers}
          onSendDmInvite={(peerUid, inviteUrl) =>
            handleSendDm(
              peerUid,
              `Join my Voskchat server "${activeServer.name}": ${inviteUrl}`
            )
          }
          onClose={() => setIsInviteModalOpen(false)}
        />
      )}

      {inspectedMember && (
        <MemberProfileCard
          member={inspectedMember}
          anchor={inspectedMemberAnchor}
          banner={
            inspectedMember.uid === selfUid
              ? userProfile?.banner || inspectedMember.banner
              : inspectedMember.banner
          }
          selfUid={selfUid}
          members={allMembersWithSelf}
          servers={servers}
          activeServer={navMode === 'server' ? activeServer : null}
          relations={friendRelations}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptFriend={handleAcceptFriend}
          onRemoveRelation={handleRemoveRelation}
          onSendQuickDm={(peerUid, content) => {
            handleSendDm(peerUid, content);
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onGiftMember={(peerUid) => {
            setInspectedMemberUid(null);
            setInspectedMemberAnchor(null);
            setDmGiftPeerUid(peerUid);
          }}
          onSelectServer={(serverId) => {
            setNavMode('server');
            setActiveServerId(serverId);
          }}
          onInspectMember={(peerUid) => {
            setInspectedMemberUid(peerUid);
            setInspectedMemberAnchor(null);
          }}
          onOpenMusic={() => {
            setNavMode('home');
            setDestination({ kind: 'music' });
          }}
          onJoinVoice={(serverId, channelId) => {
            setNavMode('server');
            setActiveServerId(serverId);
            handleJoinVoice(serverId, channelId);
          }}
          onOpenEditProfile={() => {
            setSettingsInitialTab('profile');
            setIsSettingsOpen(true);
          }}
          onClose={() => {
            setInspectedMemberUid(null);
            setInspectedMemberAnchor(null);
          }}
        />
      )}

      {isAddFriendOpen && (
        <AddFriendModal
          selfUid={selfUid}
          members={allMembersWithSelf}
          existingPeerUids={existingPeerUids}
          onSendRequest={handleSendFriendRequest}
          onClose={() => setIsAddFriendOpen(false)}
        />
      )}

      {isQuickSearchOpen && (
        <QuickSearchModal
          servers={servers}
          members={allMembersWithSelf}
          selfUid={selfUid}
          onClose={() => setIsQuickSearchOpen(false)}
          onJumpChannel={(srvId, chId, kind) => {
            setNavMode('server');
            setActiveServerId(srvId);
            if (kind === 'voice') {
              handleJoinVoice(srvId, chId);
            } else {
              setDestination({ kind: 'text', serverId: srvId, channelId: chId });
            }
          }}
          onJumpDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
        />
      )}

      {isSettingsOpen && (
        <UserSettingsModal
          profile={
            userProfile ?? {
              uid: selfUid,
              email: authUser?.email ?? 'member@cadence.chat',
              displayName: selfMember.displayName,
              username: selfMember.username,
              avatar: selfMember.avatar,
              status: selfMember.status,
              customStatus: selfMember.customStatus,
              theme: modeToProfileTheme(themeMode),
              onboardingCompleted: true,
            }
          }
          voiceSettings={voiceSettings}
          purchaseInvoices={questState.purchaseInvoices ?? []}
          vcoinBalance={questState.vcoinBalance}
          onOpenShop={() => {
            setIsSettingsOpen(false);
            setNavMode('home');
            setDestination({ kind: 'shop' });
          }}
          initialTab={settingsInitialTab}
          onPreviewTheme={(mode) => setThemeMode(mode)}
          activeWorldTheme={activeWorldThemeId}
          hasVoskPlus={Boolean(activeVoskPlusTier)}
          onApplyWorldTheme={(preset) => handleApplyVoskTheme(preset, true)}
          onOpenVoskPlus={() => {
            setIsSettingsOpen(false);
            setNavMode('home');
            setDestination({ kind: 'voskplus' });
          }}
          onSave={handleSaveProfile}
          onSaveVoiceSettings={handleSaveVoiceSettings}
          onSignOut={() => {
            setIsSettingsOpen(false);
            void handleSignOut();
          }}
          onClose={() => {
            setIsSettingsOpen(false);
            if (userProfile?.theme) {
              setThemeMode(profileThemeToMode(userProfile.theme));
            }
          }}
        />
      )}

      {isScreenSharePickerModalOpen && (
        <ScreenSharePickerModal
          onClose={() => setIsScreenSharePickerModalOpen(false)}
          onStartFallback={handleStartFallbackScreenShare}
        />
      )}

      {isDesktopScreenPickerOpen && (
        <DesktopScreenPickerModal
          onClose={() => setIsDesktopScreenPickerOpen(false)}
          onSelect={(source, withAudio) => {
            void handleSelectDesktopScreenSource(source, withAudio);
          }}
        />
      )}

      {isServerSettingsOpen &&
        activeServer &&
        (canUserManageServer(activeServer) ||
          activeServer.id !== DEFAULT_COMMUNITY_SERVER.id) && (
          <ServerSettingsModal
            server={activeServer}
            members={allMembersWithSelf}
            selfUid={selfUid}
            selfName={selfMember.displayName}
            isHubPrivileged={isSelfPrivileged}
            canManage={canUserManageServer(activeServer)}
            isOwnerOrHubOwner={Boolean(
              isSelfPrivileged ||
                (activeServer.id !== DEFAULT_COMMUNITY_SERVER.id &&
                  activeServer.ownerId === selfUid)
            )}
            initialTab={serverSettingsInitialTab}
            onSaveConfig={handleSaveServerConfig}
            onServerSynced={handleServerRolesSynced}
            onDeleteServer={handleDeleteServer}
            onLeaveServer={handleLeaveServer}
            onClose={() => {
              setIsServerSettingsOpen(false);
              setServerSettingsInitialTab('overview');
            }}
          />
        )}

      {editingChannelTarget &&
        (() => {
          const targetSrv = servers.find(
            (s) => s.id === editingChannelTarget.serverId
          );
          if (!targetSrv || !canUserManageServer(targetSrv)) return null;
          return (
            <EditChannelModal
              server={targetSrv}
              channelId={editingChannelTarget.channelId}
              kind={editingChannelTarget.kind}
              members={allMembersWithSelf}
              selfUid={selfUid}
              selfName={selfMember.displayName}
              isHubPrivileged={isSelfPrivileged}
              onSaveServer={handleSaveServerConfig}
              onServerSynced={handleServerRolesSynced}
              onClose={() => setEditingChannelTarget(null)}
            />
          );
        })()}

      {isGiftModalOpen && (
        <VcoinGiftModal
          gifts={pendingGifts}
          vcoinBalance={questState.vcoinBalance}
          recipientAvatar={selfMember.avatar}
          onClaimGift={handleClaimVcoinGift}
          onClose={() => setIsGiftModalOpen(false)}
        />
      )}

      {dmGiftPeerUid &&
        (() => {
          const recipient = allMembersWithSelf.find(
            (m) => m.uid === dmGiftPeerUid
          );
          if (!recipient) return null;
          return (
            <SendVcoinGiftModal
              recipient={recipient}
              senderName={selfMember.displayName}
              senderAvatar={selfMember.avatar}
              selfVcoinBalance={questState.vcoinBalance}
              onSendGift={(amount, note) =>
                handleSendDmVcoinGift(recipient, amount, note)
              }
              onClose={() => setDmGiftPeerUid(null)}
            />
          );
        })()}

      {memberMenuState &&
        (() => {
          const liveMember =
            allMembersWithSelf.find(
              (m) => m.uid === memberMenuState.member.uid
            ) ?? memberMenuState.member;
          const rel = friendRelations.find(
            (r) =>
              (r.fromUid === selfUid && r.toUid === liveMember.uid) ||
              (r.toUid === selfUid && r.fromUid === liveMember.uid)
          );
          const audioPref = peerAudioPrefs[liveMember.uid] ?? {
            muted: false,
            volume: 100,
          };
          const isBotTarget = Boolean(liveMember.isBot);
          const botVolumePct = Math.round((lofiState?.volume ?? 0.6) * 100);
          const botMuted = Boolean(lofiState?.isMuted);
          const canMod = canCallerModerateTarget(
            moderationContextServer,
            liveMember
          );
          const srvVoiceMod =
            moderationContextServer?.voiceModerations?.[liveMember.uid];
          const timeoutUntilMs =
            moderationContextServer?.timeouts?.[liveMember.uid] ?? 0;
          const roleSrv =
            moderationContextServer &&
            !liveMember.isBot &&
            (navMode === 'server' || Boolean(activeVoice))
              ? moderationContextServer
              : null;
          const contextAssignableRoles = roleSrv
            ? (() => {
                const { roles } = ensureServerRoles(roleSrv);
                const customRoles = roles.filter((r) => !r.isEveryone);
                const assignedIds = new Set(
                  getMemberRoles(roleSrv, liveMember.uid).map((r) => r.id)
                );
                const entries = customRoles.map((r) => {
                  const assigned = assignedIds.has(r.id);
                  const canToggle = canActorAssignSpecificRole(
                    roleSrv,
                    selfUid,
                    r,
                    assigned ? 'remove' : 'assign',
                    isSelfPrivileged
                  );
                  return {
                    id: r.id,
                    name: r.name,
                    color: r.color,
                    icon: r.icon,
                    assigned,
                    canToggle,
                  };
                });
                return entries.some((e) => e.canToggle) ? entries : [];
              })()
            : [];

          return (
            <MemberContextMenu
              member={liveMember}
              x={memberMenuState.x}
              y={memberMenuState.y}
              isSelf={liveMember.uid === selfUid}
              relation={rel ?? null}
              isBlocked={blockedUidSet.has(liveMember.uid)}
              localVolume={isBotTarget ? botVolumePct : audioPref.volume}
              localMuted={isBotTarget ? botMuted : audioPref.muted}
              localSoundboardMuted={Boolean(soundboardMutedUids[liveMember.uid])}
              streamDisabled={Boolean(disabledStreamUids[liveMember.uid])}
              canModerateTarget={canMod}
              canSelfServerVoiceMod={Boolean(
                moderationContextServer &&
                  canUserManageServer(moderationContextServer) &&
                  !liveMember.isBot
              )}
              serverName={moderationContextServer?.name ?? null}
              serverVoiceMuted={Boolean(srvVoiceMod?.muted)}
              serverVoiceDeafened={Boolean(srvVoiceMod?.deafened)}
              serverSoundboardMuted={Boolean(srvVoiceMod?.soundboardMuted)}
              timeoutUntilMs={timeoutUntilMs}
              onClose={() => setMemberMenuState(null)}
              onInspectProfile={(m) => openMemberProfile(m.uid)}
              onOpenDm={(m) => {
                setNavMode('home');
                setDestination({ kind: 'dm', peerUid: m.uid });
              }}
              onStartCall={(m) => {
                setNavMode('home');
                setDestination({ kind: 'dm', peerUid: m.uid });
                void handleStartDmCall(m.uid, false);
              }}
              onSendFriendRequest={handleSendFriendRequest}
              onAcceptFriend={handleAcceptFriend}
              onRemoveRelation={handleRemoveRelation}
              onChangeLocalVolume={
                isBotTarget
                  ? (_uid, vol) => {
                      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
                      lofiPlayer.setVolume(clamped / 100);
                      lofiPlayer.setMuted(clamped === 0);
                    }
                  : handleChangePeerLocalVolume
              }
              onToggleLocalMute={
                isBotTarget
                  ? () => {
                      const nextMuted = !Boolean(lofiState?.isMuted);
                      lofiPlayer.setMuted(nextMuted);
                      if (!nextMuted && (lofiState?.volume ?? 0) === 0) {
                        lofiPlayer.setVolume(0.6);
                      }
                    }
                  : handleTogglePeerLocalMute
              }
              onToggleLocalSoundboardMute={handleToggleLocalSoundboardMute}
              onToggleDisableStream={handleToggleDisableStream}
              onToggleBlock={handleToggleBlockUser}
              onToggleServerVoiceMute={handleToggleServerVoiceMute}
              onToggleServerVoiceMuteDeafen={handleToggleServerVoiceMuteDeafen}
              onToggleServerSoundboardMute={handleToggleServerSoundboardMute}
              onDisconnectMember={handleDisconnectVoiceMember}
              canMoveTarget={canCallerMoveTarget(
                moderationContextServer,
                liveMember
              )}
              voiceChannels={
                moderationContextServer?.voiceChannels.map((vc) => ({
                  id: vc.id,
                  name: vc.name,
                })) ?? []
              }
              onMoveMemberToChannel={(m, targetChannelId) => {
                if (!moderationContextServer) return;
                handleMoveVoiceMember(
                  m,
                  moderationContextServer.id,
                  targetChannelId
                );
              }}
              onTimeoutMember={handleTimeoutMember}
              onKickMember={handleKickMember}
              onBanMember={handleBanMember}
              assignableRoles={contextAssignableRoles}
              onToggleMemberRole={handleToggleContextMenuMemberRole}
            />
          );
        })()}

      {serverMenuState &&
        (() => {
          const liveServer =
            servers.find((s) => s.id === serverMenuState.server.id) ??
            serverMenuState.server;
          const ensureSelected = (srv: DiscordServer) => {
            if (activeServer?.id !== srv.id || navMode !== 'server') {
              triggerServerSwitch(srv.id);
            }
          };
          return (
            <ServerContextMenu
              server={liveServer}
              x={serverMenuState.x}
              y={serverMenuState.y}
              unreadCount={unreadByServer[liveServer.id] ?? 0}
              canManage={canUserManageServer(liveServer)}
              isOwner={
                isSelfPrivileged || liveServer.ownerId === selfUid
              }
              preference={
                serverPreferences[liveServer.id] ?? DEFAULT_SERVER_PREFERENCE
              }
              onClose={() => setServerMenuState(null)}
              onMarkAsRead={handleMarkServerAsRead}
              onInvite={(srv) => {
                ensureSelected(srv);
                setIsMobileSidebarOpen(false);
                setIsInviteModalOpen(true);
              }}
              onUpdatePreference={handleUpdateServerPreference}
              onOpenServerSettings={(srv) => {
                ensureSelected(srv);
                setIsMobileSidebarOpen(false);
                setServerSettingsInitialTab('overview');
                setIsServerSettingsOpen(true);
              }}
              onOpenPrivacySettings={() => {
                setIsMobileSidebarOpen(false);
                setSettingsInitialTab('privacy');
                setIsSettingsOpen(true);
              }}
              onOpenEditServerProfile={() => {
                setIsMobileSidebarOpen(false);
                setSettingsInitialTab('profile');
                setIsSettingsOpen(true);
              }}
              onCreateChannel={(srv) => {
                ensureSelected(srv);
                setIsMobileSidebarOpen(false);
                setChannelModalTarget({ kind: 'choose' });
              }}
              onCreateCategory={(srv) => {
                ensureSelected(srv);
                setIsMobileSidebarOpen(false);
                setServerSettingsInitialTab('channels');
                setIsServerSettingsOpen(true);
              }}
              onCopyInviteLink={(srv) => void handleCopyServerLink(srv)}
              onCopyServerId={(srv) => void handleCopyServerId(srv)}
              onLeaveServer={handleLeaveServer}
            />
          );
        })()}
      <FloatingMusicWidget
        visible={destination.kind !== 'music' && isFloatingMusicEnabled}
        onOpenPlayer={() => {
          setNavMode('home');
          setDestination({ kind: 'music' });
        }}
        onDismiss={() => setFloatingMusicEnabled(false)}
      />
      {(() => {
        if (!activeVoice || isActiveVoiceChilling || isStreamPipDismissed) {
          return null;
        }
        const isViewingActiveVoice =
          destination.kind === 'voice' &&
          destination.serverId === activeVoice.serverId &&
          destination.channelId === activeVoice.channelId;
        if (isViewingActiveVoice) return null;

        const resolveViewers = (sharerUid: string): MemberPresence[] =>
          (streamViewersBySharerUid[sharerUid] ?? [])
            .map((vid) => allMembersWithSelf.find((m) => m.uid === vid))
            .filter((m): m is MemberPresence => Boolean(m));

        const pipStreams: FloatingStreamItem[] = [];
        if (isSharingScreen && screenStream) {
          pipStreams.push({
            uid: selfUid,
            title: 'Your Screen',
            isSelf: true,
            stream: screenStream,
            relayFrameUrl: null,
            viewers: resolveViewers(selfUid),
          });
        }
        const remoteUids = Array.from(
          new Set([
            ...Object.keys(remoteScreenStreams),
            ...Object.keys(remoteRelayFrames),
          ])
        );
        remoteUids.forEach((uid) => {
          if (disabledStreamUids[uid]) return;
          const member = allMembersWithSelf.find((m) => m.uid === uid);
          pipStreams.push({
            uid,
            title: `${member?.displayName ?? 'Member'}'s Screen`,
            isSelf: false,
            stream: remoteScreenStreams[uid] ?? null,
            relayFrameUrl: remoteRelayFrames[uid] ?? null,
            viewers: resolveViewers(uid),
          });
        });

        if (pipStreams.length === 0) return null;

        return (
          <FloatingStreamPip
            visible
            streams={pipStreams}
            subscribeRelayFrame={subscribeRelayFrame}
            subscribeRelayStats={subscribeRelayStats}
            getVideoStats={getVideoStats}
            onP2pVideoLive={handleP2pVideoLive}
            onReturnToVoice={() => {
              setNavMode('server');
              setActiveServerId(activeVoice.serverId);
              setIsVoiceMembersOpen(false);
              setDestination({
                kind: 'voice',
                serverId: activeVoice.serverId,
                channelId: activeVoice.channelId,
              });
            }}
            onDismiss={() => setIsStreamPipDismissed(true)}
            onInspectMember={(member) => openMemberProfile(member.uid)}
          />
        );
      })()}
      <ScreenBuddiesOverlay
        activeBuddyIds={questState.activePetIds ?? []}
        onDeactivateBuddy={(id) => void handleToggleScreenBuddy(id)}
      />
      <DownloadDesktopModal
        open={isDownloadDesktopOpen}
        onClose={() => setIsDownloadDesktopOpen(false)}
      />
      <NotificationDrawer />
    </div>
    </NotificationsProvider>
  );
}
