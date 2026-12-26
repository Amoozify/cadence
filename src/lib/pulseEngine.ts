import { DiscordServer, MemberPresence } from '../types/voice';
import { MusicTrack, fetchRandomMusicTracks } from './musicDeckEngine';
import { musicTasteEngine } from './musicTasteEngine';

export type PulseDropKind = 'sound' | 'clip' | 'server' | 'user_drop';
export type PulseFilterTab = 'for_you' | 'sound' | 'clip' | 'server' | 'saved' | 'drops';

export interface PulseComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  authorVoskPlusTier?: 'basic' | 'plus' | null;
  text: string;
  gifUrl?: string;
  parentId?: string | null;
  replyToAuthorName?: string;
  replyToUid?: string;
  likedByUids?: string[];
  createdAtMs: number;
}

export interface PulseDrop {
  id: string;
  kind: PulseDropKind;
  creatorHandle: string;
  creatorName: string;
  creatorAvatar?: string;
  creatorAccent: string;
  locationOrTag: string;
  caption: string;
  hashtags: string[];
  mediaUrl: string;
  mediaKind: 'image' | 'video' | 'audio_stage' | 'server_stage';
  posterUrl?: string;
  audioUrl?: string;
  durationSec?: number;
  baseLikes: number;
  baseComments: number;
  baseReposts: number;
  baseShares: number;
  createdAtMs: number;
  /** Linked music track when kind === 'sound' */
  musicTrack?: MusicTrack;
  /** Linked server id when kind === 'server' */
  serverId?: string;
  serverCode?: string;
  serverOnlineCount?: number;
  serverVoiceCount?: number;
  serverMemberAvatars?: string[];
  serverMemberCount?: number;
  serverIsMember?: boolean;
  isUserCreated?: boolean;
  ownerUid?: string;
}

export interface PulseFollowerRecord {
  uid: string;
  handle: string;
  displayName: string;
  avatar?: string;
  accent?: string;
  followedAtMs: number;
}

export interface PulseFollowedProfile {
  handle: string;
  displayName: string;
  avatar?: string;
  accent?: string;
  memberUid?: string;
  kind?: PulseDropKind;
  serverId?: string;
  followedAtMs: number;
}

export interface PulseStoryReply {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAtMs: number;
}

export interface PulseStory {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorName: string;
  authorAvatar?: string;
  mediaUrl?: string;
  mediaKind: 'image' | 'video' | 'text';
  caption?: string;
  backgroundGradient?: string;
  createdAtMs: number;
  expiresAtMs: number;
  replies?: PulseStoryReply[];
}

export type PulseAudience = 'everyone' | 'followers' | 'none';

export interface PulseAccountSettings {
  isPrivate: boolean;
  commentPermission: PulseAudience;
  storyReplyPermission: PulseAudience;
  allowReposts: boolean;
  showActivityStatus: boolean;
  hideLikeCounts: boolean;
  autoPlayWithSound: boolean;
}

export const DEFAULT_PULSE_SETTINGS: PulseAccountSettings = {
  isPrivate: false,
  commentPermission: 'everyone',
  storyReplyPermission: 'everyone',
  allowReposts: true,
  showActivityStatus: true,
  hideLikeCounts: false,
  autoPlayWithSound: true,
};

export interface PulseFollowRequest {
  uid: string;
  handle: string;
  displayName: string;
  avatar?: string;
  accent?: string;
  requestedAtMs: number;
}

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

interface StoredPulseState {
  likedIds: string[];
  repostedIds: string[];
  savedIds: string[];
  followedHandles: string[];
  followersByHandle: Record<string, PulseFollowerRecord[]>;
  followedProfilesByHandle: Record<string, PulseFollowedProfile>;
  profileBiosByHandle: Record<string, string>;
  settingsByHandle: Record<string, PulseAccountSettings>;
  followRequestsByTargetHandle: Record<string, PulseFollowRequest[]>;
  outgoingFollowRequests: string[];
  repostedDropsCache: Record<string, PulseDrop>;
  commentsByDropId: Record<string, PulseComment[]>;
  userDrops: PulseDrop[];
  stories: PulseStory[];
  viewedStoryIds: string[];
  likedStoryIds: string[];
  shareCounts: Record<string, number>;
  verifiedHandles: string[];
  suspendedHandles: string[];
  blockedHandles: string[];
  isMuted: boolean;
}

const STORAGE_KEY = 'voskchat_pulse_state_v1';
const MAX_CACHED_REPOSTS = 60;

const ACCENT_PALETTE = [
  '#4B55F6',
  '#FF6B9E',
  '#48E58B',
  '#FF9F68',
  '#FDE047',
  '#38BDF8',
  '#C084FC',
];

function pickAccent(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ACCENT_PALETTE[Math.abs(hash) % ACCENT_PALETTE.length];
}

function stableHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function slugHandle(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 22);
  return clean || 'creator';
}

export const ROOT_OWNER_HANDLES = new Set([
  'forverlaster',
  'foreverlaster',
  'forverlaster_gmail_com',
]);

export function isRootOwnerPulseIdentity(params: {
  handle?: string | null;
  email?: string | null;
  isOwner?: boolean;
  hubRole?: string | null;
}): boolean {
  const email = (params.email || '').trim().toLowerCase();
  if (email === 'forverlaster@gmail.com') return true;
  if (params.isOwner || params.hubRole === 'owner') return true;
  const h = slugHandle((params.handle || '').replace(/^@/, ''));
  if (ROOT_OWNER_HANDLES.has(h)) return true;
  return false;
}

function zeroFakeCounts(drop: PulseDrop): PulseDrop {
  return {
    ...drop,
    baseLikes: 0,
    baseComments: 0,
    baseReposts: 0,
    baseShares: 0,
  };
}

function readInitialState(): StoredPulseState {
  const empty: StoredPulseState = {
    likedIds: [],
    repostedIds: [],
    savedIds: [],
    followedHandles: [],
    followersByHandle: {},
    followedProfilesByHandle: {},
    profileBiosByHandle: {},
    settingsByHandle: {},
    followRequestsByTargetHandle: {},
    outgoingFollowRequests: [],
    repostedDropsCache: {},
    commentsByDropId: {},
    userDrops: [],
    stories: [],
    viewedStoryIds: [],
    likedStoryIds: [],
    shareCounts: {},
    verifiedHandles: ['forverlaster', 'foreverlaster'],
    suspendedHandles: [],
    blockedHandles: [],
    isMuted: false,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<StoredPulseState>;
    const rawUserDrops = Array.isArray(parsed.userDrops) ? parsed.userDrops : [];
    const rawRepostCache =
      parsed.repostedDropsCache && typeof parsed.repostedDropsCache === 'object'
        ? parsed.repostedDropsCache
        : {};
    const sanitizedCache: Record<string, PulseDrop> = {};
    Object.entries(rawRepostCache).forEach(([id, drop]) => {
      if (drop && typeof drop === 'object' && typeof drop.id === 'string') {
        sanitizedCache[id] = zeroFakeCounts(drop);
      }
    });
    const rawVerified = Array.isArray(parsed.verifiedHandles)
      ? parsed.verifiedHandles.map((h) => slugHandle(String(h).replace(/^@/, '')))
      : [];
    const verifiedSet = new Set<string>(['forverlaster', 'foreverlaster', ...rawVerified]);
    const rawSuspended = Array.isArray(parsed.suspendedHandles)
      ? parsed.suspendedHandles
          .map((h) => slugHandle(String(h).replace(/^@/, '')))
          .filter((h) => !ROOT_OWNER_HANDLES.has(h))
      : [];

    return {
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds.map(String) : [],
      repostedIds: Array.isArray(parsed.repostedIds) ? parsed.repostedIds.map(String) : [],
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds.map(String) : [],
      followedHandles: Array.isArray(parsed.followedHandles)
        ? parsed.followedHandles.map((h) => String(h).toLowerCase())
        : [],
      followersByHandle:
        parsed.followersByHandle && typeof parsed.followersByHandle === 'object'
          ? parsed.followersByHandle
          : {},
      followedProfilesByHandle:
        parsed.followedProfilesByHandle && typeof parsed.followedProfilesByHandle === 'object'
          ? parsed.followedProfilesByHandle
          : {},
      profileBiosByHandle:
        parsed.profileBiosByHandle && typeof parsed.profileBiosByHandle === 'object'
          ? parsed.profileBiosByHandle
          : {},
      settingsByHandle:
        parsed.settingsByHandle && typeof parsed.settingsByHandle === 'object'
          ? parsed.settingsByHandle
          : {},
      followRequestsByTargetHandle:
        parsed.followRequestsByTargetHandle &&
        typeof parsed.followRequestsByTargetHandle === 'object'
          ? parsed.followRequestsByTargetHandle
          : {},
      outgoingFollowRequests: Array.isArray(parsed.outgoingFollowRequests)
        ? parsed.outgoingFollowRequests.map((h) => String(h).toLowerCase())
        : [],
      repostedDropsCache: sanitizedCache,
      commentsByDropId:
        parsed.commentsByDropId && typeof parsed.commentsByDropId === 'object'
          ? parsed.commentsByDropId
          : {},
      userDrops: rawUserDrops.map(zeroFakeCounts),
      stories: Array.isArray(parsed.stories)
        ? parsed.stories.filter(
            (s): s is PulseStory =>
              Boolean(s) &&
              typeof s.id === 'string' &&
              typeof s.authorHandle === 'string' &&
              Number(s.expiresAtMs) > Date.now()
          )
        : [],
      viewedStoryIds: Array.isArray(parsed.viewedStoryIds)
        ? parsed.viewedStoryIds.map(String)
        : [],
      likedStoryIds: Array.isArray(parsed.likedStoryIds)
        ? parsed.likedStoryIds.map(String)
        : [],
      shareCounts:
        parsed.shareCounts && typeof parsed.shareCounts === 'object'
          ? parsed.shareCounts
          : {},
      verifiedHandles: Array.from(verifiedSet),
      suspendedHandles: Array.from(new Set(rawSuspended)),
      blockedHandles: Array.isArray(parsed.blockedHandles)
        ? Array.from(
            new Set(
              parsed.blockedHandles.map((h) =>
                slugHandle(String(h).replace(/^@/, ''))
              )
            )
          )
        : [],
      isMuted: typeof parsed.isMuted === 'boolean' ? parsed.isMuted : false,
    };
  } catch {
    return empty;
  }
}

function persistState(state: StoredPulseState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(value));
}

export function formatRelativeTime(tsMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
  if (diffSec < 45) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return `${Math.floor(diffSec / 86400)}d`;
}

export function playUploadSuccessChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, start: number, duration: number, peak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    };

    playNote(587.33, now, 0.16, 0.075);
    playNote(880, now + 0.09, 0.24, 0.085);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 550);
  } catch {
    // Ignore audio errors cleanly
  }
}

export function sanitizePulseDrop(raw: unknown): PulseDrop | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id.trim() : '';
  const mediaUrl = typeof r.mediaUrl === 'string' ? r.mediaUrl.trim() : '';
  if (!id || !mediaUrl) return null;
  const mediaKind =
    r.mediaKind === 'video' ||
    r.mediaKind === 'image' ||
    r.mediaKind === 'audio_stage' ||
    r.mediaKind === 'server_stage'
      ? r.mediaKind
      : 'image';
  const kind: PulseDropKind =
    r.kind === 'sound' ||
    r.kind === 'clip' ||
    r.kind === 'server' ||
    r.kind === 'user_drop'
      ? r.kind
      : 'user_drop';
  const creatorHandle =
    typeof r.creatorHandle === 'string' && r.creatorHandle.trim()
      ? slugHandle(r.creatorHandle)
      : 'creator';
  const hashtags = Array.isArray(r.hashtags)
    ? r.hashtags.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
    : ['#VoskPulse'];
  const createdAtMs = Number(r.createdAtMs);
  return {
    id,
    kind,
    creatorHandle,
    creatorName:
      typeof r.creatorName === 'string' && r.creatorName.trim()
        ? r.creatorName.trim()
        : creatorHandle,
    creatorAvatar:
      typeof r.creatorAvatar === 'string' && r.creatorAvatar.trim()
        ? r.creatorAvatar.trim()
        : undefined,
    creatorAccent:
      typeof r.creatorAccent === 'string' && r.creatorAccent.trim()
        ? r.creatorAccent.trim()
        : '#48E58B',
    locationOrTag:
      typeof r.locationOrTag === 'string' && r.locationOrTag.trim()
        ? r.locationOrTag.trim()
        : 'Voskchat Drop',
    caption: typeof r.caption === 'string' ? r.caption : '',
    hashtags: hashtags.length > 0 ? hashtags : ['#VoskPulse'],
    mediaUrl,
    mediaKind,
    posterUrl:
      typeof r.posterUrl === 'string' && r.posterUrl.trim()
        ? r.posterUrl.trim()
        : undefined,
    audioUrl:
      typeof r.audioUrl === 'string' && r.audioUrl.trim()
        ? r.audioUrl.trim()
        : undefined,
    durationSec:
      Number.isFinite(Number(r.durationSec)) && Number(r.durationSec) > 0
        ? Number(r.durationSec)
        : undefined,
    baseLikes: 0,
    baseComments: 0,
    baseReposts: 0,
    baseShares: 0,
    createdAtMs: Number.isFinite(createdAtMs) && createdAtMs > 0 ? createdAtMs : Date.now(),
    isUserCreated: true,
    ownerUid: typeof r.ownerUid === 'string' ? r.ownerUid : undefined,
  };
}

class PulseStore {
  private state: StoredPulseState = readInitialState();
  private listeners = new Set<() => void>();
  private hasRemoteDropsLoaded = false;
  private deletedDropIds = new Set<string>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY) {
          this.state = readInitialState();
          this.listeners.forEach((cb) => cb());
        }
      });
    }
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  private emit(): void {
    persistState(this.state);
    this.listeners.forEach((cb) => cb());
  }

  getSnapshot = (): StoredPulseState => {
    return this.state;
  };

  isLiked(id: string): boolean {
    return this.state.likedIds.includes(id);
  }

  isReposted(id: string): boolean {
    return this.state.repostedIds.includes(id);
  }

  isSaved(id: string): boolean {
    return this.state.savedIds.includes(id);
  }

  isFollowed(handle: string): boolean {
    return this.state.followedHandles.includes(handle.toLowerCase());
  }

  getFollowers(handle: string): PulseFollowerRecord[] {
    return this.state.followersByHandle[handle.toLowerCase()] ?? [];
  }

  getFollowedProfiles(): PulseFollowedProfile[] {
    return this.state.followedHandles.map((norm) => {
      const saved = this.state.followedProfilesByHandle[norm];
      if (saved) return saved;
      return {
        handle: norm,
        displayName: norm,
        accent: pickAccent(norm),
        followedAtMs: Date.now(),
      };
    });
  }

  getProfileBio(handle: string): string {
    return this.state.profileBiosByHandle[handle.toLowerCase()] ?? '';
  }

  setProfileBio(handle: string, bio: string): void {
    const norm = handle.toLowerCase();
    const trimmed = bio.trim().slice(0, 180);
    this.state = {
      ...this.state,
      profileBiosByHandle: {
        ...this.state.profileBiosByHandle,
        [norm]: trimmed,
      },
    };
    this.emit();
  }

  getComments(dropId: string): PulseComment[] {
    return this.state.commentsByDropId[dropId] ?? [];
  }

  getShareBoost(dropId: string): number {
    return this.state.shareCounts[dropId] ?? 0;
  }

  toggleLike(drop: PulseDrop, forceLike?: boolean): boolean {
    const exists = this.state.likedIds.includes(drop.id);
    const shouldLike = forceLike !== undefined ? forceLike : !exists;
    if (shouldLike === exists) return shouldLike;

    const likedIds = shouldLike
      ? [drop.id, ...this.state.likedIds]
      : this.state.likedIds.filter((x) => x !== drop.id);
    this.state = { ...this.state, likedIds };
    if (drop.musicTrack) {
      musicTasteEngine.recordLike(drop.musicTrack, shouldLike);
    }
    this.emit();
    return shouldLike;
  }

  toggleRepost(dropId: string, dropSnapshot?: PulseDrop): boolean {
    const exists = this.state.repostedIds.includes(dropId);
    const repostedIds = exists
      ? this.state.repostedIds.filter((x) => x !== dropId)
      : [dropId, ...this.state.repostedIds];

    const nextCache = { ...this.state.repostedDropsCache };
    if (exists) {
      delete nextCache[dropId];
    } else if (dropSnapshot && !dropSnapshot.mediaUrl.startsWith('data:')) {
      nextCache[dropId] = zeroFakeCounts(dropSnapshot);
      const keys = Object.keys(nextCache);
      if (keys.length > MAX_CACHED_REPOSTS) {
        const keep = new Set(repostedIds.slice(0, MAX_CACHED_REPOSTS));
        keys.forEach((k) => {
          if (!keep.has(k)) delete nextCache[k];
        });
      }
    }

    this.state = { ...this.state, repostedIds, repostedDropsCache: nextCache };
    this.emit();
    return !exists;
  }

  toggleSave(dropId: string): boolean {
    const exists = this.state.savedIds.includes(dropId);
    const savedIds = exists
      ? this.state.savedIds.filter((x) => x !== dropId)
      : [dropId, ...this.state.savedIds];
    this.state = { ...this.state, savedIds };
    this.emit();
    return !exists;
  }

  toggleFollow(
    handle: string,
    options?: {
      artistNameForMusic?: string;
      actor?: {
        uid: string;
        handle: string;
        displayName: string;
        avatar?: string;
        accent?: string;
      };
      targetProfile?: Omit<PulseFollowedProfile, 'followedAtMs'>;
    }
  ): boolean {
    const norm = handle.toLowerCase();
    const slugKey = slugHandle(norm.replace(/^@/, ''));
    const isAlreadyFollowing = this.state.followedHandles.includes(norm);
    const isAlreadyRequested = (this.state.outgoingFollowRequests ?? []).includes(slugKey);
    const targetPrivate = this.isPrivate(slugKey);

    // For private accounts when not already following, toggle a follow request instead
    if (!isAlreadyFollowing && targetPrivate) {
      const nextOutgoing = new Set(this.state.outgoingFollowRequests ?? []);
      const nextReqMap = { ...(this.state.followRequestsByTargetHandle ?? {}) };
      const existingReqs = nextReqMap[slugKey] ?? [];
      if (isAlreadyRequested) {
        nextOutgoing.delete(slugKey);
        if (options?.actor) {
          const actorNorm = slugHandle(options.actor.handle);
          nextReqMap[slugKey] = existingReqs.filter(
            (r) => r.uid !== options.actor!.uid && slugHandle(r.handle) !== actorNorm
          );
        }
      } else {
        nextOutgoing.add(slugKey);
        if (options?.actor) {
          const actor = options.actor;
          const actorNorm = slugHandle(actor.handle);
          if (!existingReqs.some((r) => r.uid === actor.uid || slugHandle(r.handle) === actorNorm)) {
            nextReqMap[slugKey] = [
              {
                uid: actor.uid,
                handle: actorNorm,
                displayName: actor.displayName,
                avatar: actor.avatar,
                accent: actor.accent ?? pickAccent(actorNorm),
                requestedAtMs: Date.now(),
              },
              ...existingReqs,
            ];
          }
        }
      }
      this.state = {
        ...this.state,
        outgoingFollowRequests: Array.from(nextOutgoing),
        followRequestsByTargetHandle: nextReqMap,
      };
      this.emit();
      return false;
    }

    const exists = isAlreadyFollowing;
    const followedHandles = exists
      ? this.state.followedHandles.filter((x) => x !== norm)
      : [norm, ...this.state.followedHandles];

    const nextFollowersByHandle = { ...this.state.followersByHandle };
    if (options?.actor) {
      const actor = options.actor;
      const actorNorm = actor.handle.toLowerCase();
      const existingList = nextFollowersByHandle[norm] ?? [];
      if (exists) {
        nextFollowersByHandle[norm] = existingList.filter(
          (f) => f.uid !== actor.uid && f.handle.toLowerCase() !== actorNorm
        );
      } else {
        const already = existingList.some(
          (f) => f.uid === actor.uid || f.handle.toLowerCase() === actorNorm
        );
        if (!already) {
          nextFollowersByHandle[norm] = [
            {
              uid: actor.uid,
              handle: actorNorm,
              displayName: actor.displayName,
              avatar: actor.avatar,
              accent: actor.accent ?? pickAccent(actorNorm),
              followedAtMs: Date.now(),
            },
            ...existingList,
          ];
        }
      }
    }

    const nextFollowedProfiles = { ...this.state.followedProfilesByHandle };
    if (exists) {
      delete nextFollowedProfiles[norm];
    } else if (options?.targetProfile) {
      nextFollowedProfiles[norm] = {
        ...options.targetProfile,
        handle: norm,
        followedAtMs: Date.now(),
      };
    }

    // Clear any stale outgoing request once followed/unfollowed
    const nextOutgoing = (this.state.outgoingFollowRequests ?? []).filter((h) => h !== slugKey);

    this.state = {
      ...this.state,
      followedHandles,
      followersByHandle: nextFollowersByHandle,
      followedProfilesByHandle: nextFollowedProfiles,
      outgoingFollowRequests: nextOutgoing,
    };
    if (options?.artistNameForMusic) {
      musicTasteEngine.toggleFollowArtist({ name: options.artistNameForMusic });
    }
    this.emit();
    return !exists;
  }

  getSettings(handle: string): PulseAccountSettings {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    const stored = (this.state.settingsByHandle ?? {})[key];
    return { ...DEFAULT_PULSE_SETTINGS, ...(stored ?? {}) };
  }

  updateSettings(
    handle: string,
    patch: Partial<PulseAccountSettings>
  ): PulseAccountSettings {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    const next: PulseAccountSettings = {
      ...this.getSettings(key),
      ...patch,
    };
    this.state = {
      ...this.state,
      settingsByHandle: {
        ...(this.state.settingsByHandle ?? {}),
        [key]: next,
      },
      isMuted:
        typeof patch.autoPlayWithSound === 'boolean'
          ? !patch.autoPlayWithSound
          : this.state.isMuted,
    };
    this.emit();
    return next;
  }

  isPrivate(handle: string): boolean {
    return this.getSettings(handle).isPrivate;
  }

  hasPendingFollowRequest(targetHandle: string): boolean {
    const key = slugHandle((targetHandle || '').replace(/^@/, ''));
    return (this.state.outgoingFollowRequests ?? []).includes(key);
  }

  getFollowStatus(targetHandle: string): 'following' | 'requested' | 'none' {
    if (this.isFollowed(targetHandle)) return 'following';
    if (this.hasPendingFollowRequest(targetHandle)) return 'requested';
    return 'none';
  }

  getIncomingFollowRequests(targetHandle: string): PulseFollowRequest[] {
    const key = slugHandle((targetHandle || '').replace(/^@/, ''));
    return (this.state.followRequestsByTargetHandle ?? {})[key] ?? [];
  }

  acceptFollowRequest(targetHandle: string, requesterHandle: string): void {
    const tKey = slugHandle((targetHandle || '').replace(/^@/, ''));
    const rKey = slugHandle((requesterHandle || '').replace(/^@/, ''));
    const currentReqs = (this.state.followRequestsByTargetHandle ?? {})[tKey] ?? [];
    const req = currentReqs.find((r) => slugHandle(r.handle) === rKey);
    if (!req) return;

    const nextReqMap = {
      ...(this.state.followRequestsByTargetHandle ?? {}),
      [tKey]: currentReqs.filter((r) => slugHandle(r.handle) !== rKey),
    };

    const existingFollowers = this.state.followersByHandle[tKey] ?? [];
    const alreadyFollower = existingFollowers.some(
      (f) => f.uid === req.uid || slugHandle(f.handle) === rKey
    );
    const nextFollowersByHandle = {
      ...this.state.followersByHandle,
      [tKey]: alreadyFollower
        ? existingFollowers
        : [
            {
              uid: req.uid,
              handle: rKey,
              displayName: req.displayName,
              avatar: req.avatar,
              accent: req.accent ?? pickAccent(rKey),
              followedAtMs: Date.now(),
            },
            ...existingFollowers,
          ],
    };

    this.state = {
      ...this.state,
      followRequestsByTargetHandle: nextReqMap,
      followersByHandle: nextFollowersByHandle,
    };
    this.emit();
  }

  declineFollowRequest(targetHandle: string, requesterHandle: string): void {
    const tKey = slugHandle((targetHandle || '').replace(/^@/, ''));
    const rKey = slugHandle((requesterHandle || '').replace(/^@/, ''));
    const currentReqs = (this.state.followRequestsByTargetHandle ?? {})[tKey] ?? [];
    this.state = {
      ...this.state,
      followRequestsByTargetHandle: {
        ...(this.state.followRequestsByTargetHandle ?? {}),
        [tKey]: currentReqs.filter((r) => slugHandle(r.handle) !== rKey),
      },
    };
    this.emit();
  }

  canViewAccount(targetHandle: string, selfHandle: string): boolean {
    const tKey = slugHandle((targetHandle || '').replace(/^@/, ''));
    const sKey = slugHandle((selfHandle || '').replace(/^@/, ''));
    if (tKey === sKey) return true;
    if (!this.isPrivate(tKey)) return true;
    return this.isFollowed(tKey) || this.isFollowed(targetHandle);
  }

  recordShare(drop: PulseDrop): void {
    const nextCount = (this.state.shareCounts[drop.id] ?? 0) + 1;
    this.state = {
      ...this.state,
      shareCounts: { ...this.state.shareCounts, [drop.id]: nextCount },
    };
    if (drop.musicTrack) {
      musicTasteEngine.recordShare(drop.musicTrack);
    }
    this.emit();
  }

  setMuted(muted: boolean): void {
    if (this.state.isMuted === muted) return;
    this.state = { ...this.state, isMuted: muted };
    this.emit();
  }

  addComment(dropId: string, comment: Omit<PulseComment, 'id' | 'createdAtMs'>): PulseComment {
    const created: PulseComment = {
      ...comment,
      id: `pc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAtMs: Date.now(),
    };
    const existing = this.state.commentsByDropId[dropId] ?? [];
    this.state = {
      ...this.state,
      commentsByDropId: {
        ...this.state.commentsByDropId,
        [dropId]: [created, ...existing],
      },
    };
    this.emit();
    return created;
  }

  deleteComment(dropId: string, commentId: string): void {
    const existing = this.state.commentsByDropId[dropId] ?? [];
    this.state = {
      ...this.state,
      commentsByDropId: {
        ...this.state.commentsByDropId,
        [dropId]: existing.filter(
          (c) => c.id !== commentId && c.parentId !== commentId
        ),
      },
    };
    this.emit();
  }

  toggleCommentLike(dropId: string, commentId: string, uid: string): void {
    if (!uid) return;
    const existing = this.state.commentsByDropId[dropId] ?? [];
    const next = existing.map((c) => {
      if (c.id !== commentId) return c;
      const likes = new Set(c.likedByUids ?? []);
      if (likes.has(uid)) {
        likes.delete(uid);
      } else {
        likes.add(uid);
      }
      return { ...c, likedByUids: Array.from(likes) };
    });
    this.state = {
      ...this.state,
      commentsByDropId: {
        ...this.state.commentsByDropId,
        [dropId]: next,
      },
    };
    this.emit();
  }

  isVerified(
    handle: string,
    extra?: { email?: string | null; isOwner?: boolean; hubRole?: string | null }
  ): boolean {
    if (
      isRootOwnerPulseIdentity({
        handle,
        email: extra?.email,
        isOwner: extra?.isOwner,
        hubRole: extra?.hubRole,
      })
    ) {
      return true;
    }
    const key = slugHandle((handle || '').replace(/^@/, ''));
    return this.state.verifiedHandles.includes(key);
  }

  setVerified(handle: string, verified: boolean): void {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    if (!key) return;
    if (ROOT_OWNER_HANDLES.has(key) && !verified) return;
    const next = new Set(this.state.verifiedHandles);
    if (verified) {
      next.add(key);
    } else {
      next.delete(key);
    }
    this.state = {
      ...this.state,
      verifiedHandles: Array.from(next),
    };
    this.emit();
  }

  isSuspended(handle: string): boolean {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    if (ROOT_OWNER_HANDLES.has(key)) return false;
    return this.state.suspendedHandles.includes(key);
  }

  setSuspended(handle: string, suspended: boolean): void {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    if (!key) return;
    if (ROOT_OWNER_HANDLES.has(key)) return;
    const next = new Set(this.state.suspendedHandles);
    if (suspended) {
      next.add(key);
    } else {
      next.delete(key);
    }
    this.state = {
      ...this.state,
      suspendedHandles: Array.from(next),
    };
    this.emit();
  }

  syncModerationState(payload: {
    verifiedHandles?: string[];
    suspendedHandles?: string[];
  }): void {
    const nextVerified = Array.isArray(payload.verifiedHandles)
      ? Array.from(
          new Set(
            payload.verifiedHandles
              .map((h) => slugHandle((h || '').replace(/^@/, '')))
              .filter(Boolean)
          )
        )
      : this.state.verifiedHandles;
    const nextSuspended = Array.isArray(payload.suspendedHandles)
      ? Array.from(
          new Set(
            payload.suspendedHandles
              .map((h) => slugHandle((h || '').replace(/^@/, '')))
              .filter((h) => h && !ROOT_OWNER_HANDLES.has(h))
          )
        )
      : this.state.suspendedHandles;
    const vSame =
      nextVerified.length === this.state.verifiedHandles.length &&
      nextVerified.every((h) => this.state.verifiedHandles.includes(h));
    const sSame =
      nextSuspended.length === this.state.suspendedHandles.length &&
      nextSuspended.every((h) => this.state.suspendedHandles.includes(h));
    if (vSame && sSame) return;
    this.state = {
      ...this.state,
      verifiedHandles: nextVerified,
      suspendedHandles: nextSuspended,
    };
    this.emit();
  }

  isBlocked(handle: string): boolean {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    return this.state.blockedHandles.includes(key);
  }

  getBlockedHandles(): string[] {
    return this.state.blockedHandles;
  }

  toggleBlock(handle: string): boolean {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    if (!key) return false;
    const nextBlocked = new Set(this.state.blockedHandles);
    let nowBlocked = false;
    if (nextBlocked.has(key)) {
      nextBlocked.delete(key);
      nowBlocked = false;
    } else {
      nextBlocked.add(key);
      nowBlocked = true;
    }
    let nextFollowed = this.state.followedHandles;
    let nextFollowedProfiles = this.state.followedProfilesByHandle;
    if (nowBlocked) {
      nextFollowed = this.state.followedHandles.filter((h) => h !== key);
      if (this.state.followedProfilesByHandle[key]) {
        nextFollowedProfiles = { ...this.state.followedProfilesByHandle };
        delete nextFollowedProfiles[key];
      }
    }
    this.state = {
      ...this.state,
      blockedHandles: Array.from(nextBlocked),
      followedHandles: nextFollowed,
      followedProfilesByHandle: nextFollowedProfiles,
    };
    this.emit();
    return nowBlocked;
  }

  deleteAllDropsByHandle(handle: string): number {
    const key = slugHandle((handle || '').replace(/^@/, ''));
    const before = this.state.userDrops.length;
    const removedIds = new Set(
      this.state.userDrops
        .filter((d) => slugHandle(d.creatorHandle) === key)
        .map((d) => d.id)
    );
    if (removedIds.size === 0) return 0;
    const nextCache = { ...this.state.repostedDropsCache };
    removedIds.forEach((id) => delete nextCache[id]);
    this.state = {
      ...this.state,
      userDrops: this.state.userDrops.filter((d) => !removedIds.has(d.id)),
      savedIds: this.state.savedIds.filter((id) => !removedIds.has(id)),
      likedIds: this.state.likedIds.filter((id) => !removedIds.has(id)),
      repostedIds: this.state.repostedIds.filter((id) => !removedIds.has(id)),
      repostedDropsCache: nextCache,
    };
    this.emit();
    return before - this.state.userDrops.length;
  }

  publishUserDrop(drop: PulseDrop): void {
    const clean = zeroFakeCounts(drop);
    this.deletedDropIds.delete(clean.id);
    const others = this.state.userDrops.filter((d) => d.id !== clean.id);
    const nextDrops = [clean, ...others].sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
    this.state = {
      ...this.state,
      userDrops: nextDrops,
    };
    this.emit();
  }

  upsertUserDrop(raw: PulseDrop | Record<string, unknown>): void {
    const clean = sanitizePulseDrop(raw);
    if (!clean || this.deletedDropIds.has(clean.id)) return;
    const others = this.state.userDrops.filter((d) => d.id !== clean.id);
    const nextDrops = [clean, ...others].sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
    this.state = {
      ...this.state,
      userDrops: nextDrops,
    };
    this.emit();
  }

  setRemoteUserDrops(remoteRaw: Array<PulseDrop | Record<string, unknown>>): void {
    const cleanRemote: PulseDrop[] = [];
    const seen = new Set<string>();
    for (const item of remoteRaw) {
      const parsed = sanitizePulseDrop(item);
      if (!parsed || seen.has(parsed.id) || this.deletedDropIds.has(parsed.id)) {
        continue;
      }
      seen.add(parsed.id);
      cleanRemote.push(parsed);
    }

    // Keep local drops that haven't appeared on the server yet only if they were
    // created very recently or belong to a pre-sync local cache before first load
    const now = Date.now();
    const keepLocal = this.state.userDrops.filter((d) => {
      if (seen.has(d.id) || this.deletedDropIds.has(d.id)) return false;
      if (!this.hasRemoteDropsLoaded) {
        return true;
      }
      return now - (d.createdAtMs || 0) < 30_000;
    });

    this.hasRemoteDropsLoaded = true;
    const merged = [...cleanRemote, ...keepLocal].sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );

    const prevSig = this.state.userDrops
      .map((d) => `${d.id}:${d.caption}:${d.mediaUrl}`)
      .join('|');
    const nextSig = merged
      .map((d) => `${d.id}:${d.caption}:${d.mediaUrl}`)
      .join('|');
    if (prevSig === nextSig) return;

    this.state = {
      ...this.state,
      userDrops: merged,
    };
    this.emit();
  }

  deleteUserDrop(dropId: string): void {
    this.deletedDropIds.add(dropId);
    const nextCache = { ...this.state.repostedDropsCache };
    delete nextCache[dropId];
    this.state = {
      ...this.state,
      userDrops: this.state.userDrops.filter((d) => d.id !== dropId),
      savedIds: this.state.savedIds.filter((id) => id !== dropId),
      likedIds: this.state.likedIds.filter((id) => id !== dropId),
      repostedIds: this.state.repostedIds.filter((id) => id !== dropId),
      repostedDropsCache: nextCache,
    };
    this.emit();
  }

  getActiveStories(): PulseStory[] {
    const now = Date.now();
    return (this.state.stories ?? []).filter((s) => s.expiresAtMs > now);
  }

  isStoryViewed(storyId: string): boolean {
    return (this.state.viewedStoryIds ?? []).includes(storyId);
  }

  isStoryLiked(storyId: string): boolean {
    return (this.state.likedStoryIds ?? []).includes(storyId);
  }

  publishStory(
    input: Omit<PulseStory, 'id' | 'createdAtMs' | 'expiresAtMs'>
  ): PulseStory {
    const now = Date.now();
    const created: PulseStory = {
      ...input,
      id: `pstory_${now}_${Math.random().toString(36).slice(2, 7)}`,
      authorHandle: slugHandle(input.authorHandle),
      createdAtMs: now,
      expiresAtMs: now + STORY_TTL_MS,
    };
    const active = this.getActiveStories();
    this.state = {
      ...this.state,
      stories: [created, ...active],
    };
    this.emit();
    return created;
  }

  deleteStory(storyId: string): void {
    this.state = {
      ...this.state,
      stories: (this.state.stories ?? []).filter((s) => s.id !== storyId),
      viewedStoryIds: (this.state.viewedStoryIds ?? []).filter((id) => id !== storyId),
      likedStoryIds: (this.state.likedStoryIds ?? []).filter((id) => id !== storyId),
    };
    this.emit();
  }

  markStoryViewed(storyId: string): void {
    const current = this.state.viewedStoryIds ?? [];
    if (current.includes(storyId)) return;
    this.state = {
      ...this.state,
      viewedStoryIds: [...current, storyId],
    };
    this.emit();
  }

  toggleStoryLike(storyId: string): boolean {
    const current = this.state.likedStoryIds ?? [];
    const exists = current.includes(storyId);
    this.state = {
      ...this.state,
      likedStoryIds: exists
        ? current.filter((id) => id !== storyId)
        : [...current, storyId],
    };
    this.emit();
    return !exists;
  }

  addStoryReply(
    storyId: string,
    reply: Omit<PulseStoryReply, 'id' | 'createdAtMs'>
  ): PulseStoryReply | null {
    const cleanText = reply.text.trim();
    if (!cleanText) return null;
    const created: PulseStoryReply = {
      ...reply,
      text: cleanText,
      id: `srep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAtMs: Date.now(),
    };
    const nextStories = (this.state.stories ?? []).map((st) => {
      if (st.id !== storyId) return st;
      return {
        ...st,
        replies: [...(st.replies ?? []), created],
      };
    });
    this.state = {
      ...this.state,
      stories: nextStories,
    };
    this.emit();
    return created;
  }
}

export const pulseStore = new PulseStore();

const SOUND_CAPTIONS = [
  'Turn your headphones up for this full-length Audius drop',
  'Found this gem on Voskchat Pulse — wait for the switch up',
  'Late night groove straight from the underground feed',
  'Full track streaming right here. Tap the disc to queue it',
  'Fresh vibe for your next voice lounge session',
];

function mapTrackToPulseDrop(track: MusicTrack): PulseDrop {
  const h = stableHash(track.id);
  const genreTag = slugHandle(track.genre || 'music');
  const caption = SOUND_CAPTIONS[h % SOUND_CAPTIONS.length];
  return {
    id: `pulse_sound_${track.id}`,
    kind: 'sound',
    creatorHandle: slugHandle(track.artist),
    creatorName: track.artist,
    creatorAccent: pickAccent(track.artist),
    locationOrTag: track.genre || 'Full Track',
    caption: `${track.title} — ${caption}`,
    hashtags: ['#VoskPulse', `#${genreTag}`, '#FullTrack', '#Audius'],
    mediaUrl: track.artworkUrl,
    posterUrl: track.artworkUrl,
    audioUrl: track.streamUrl,
    mediaKind: 'audio_stage',
    durationSec: track.durationSec || 180,
    baseLikes: 0,
    baseComments: 0,
    baseReposts: 0,
    baseShares: 0,
    createdAtMs: Date.now() - (h % 72) * 3600_000,
    musicTrack: track,
  };
}

interface GiphyTrendItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
}

const CLIP_TOPICS = ['gaming aesthetic', 'neon city night', 'anime vibe', 'skateboarding', 'music studio', 'synthwave', 'cat funny', 'cyberpunk'];

async function fetchTrendingClipDrops(offset: number, limit = 8): Promise<PulseDrop[]> {
  try {
    const useSearch = offset > 0;
    const topic = CLIP_TOPICS[(Math.floor(offset / 8) + Math.floor(Math.random() * CLIP_TOPICS.length)) % CLIP_TOPICS.length];
    const url = useSearch
      ? `/api/giphy/search?q=${encodeURIComponent(topic)}&limit=${limit}&offset=${offset}`
      : `/api/giphy/trending?limit=${limit}&offset=${offset}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: GiphyTrendItem[] };
    const items = Array.isArray(data.items) ? data.items : [];
    return items
      .filter((item) => Boolean(item?.url))
      .map((item) => {
        const h = stableHash(item.id);
        const cleanTitle = (item.title || 'Trending Motion Clip')
          .replace(/\bGIF\b/gi, '')
          .replace(/\s+/g, ' ')
          .trim() || 'Vosk Pulse Motion Clip';
        const creator = `pulse_${(h % 899) + 100}`;
        return {
          id: `pulse_clip_${item.id}`,
          kind: 'clip' as const,
          creatorHandle: creator,
          creatorName: cleanTitle.split(' ').slice(0, 2).join(' ') || 'Creator',
          creatorAccent: pickAccent(item.id),
          locationOrTag: useSearch ? topic : 'Trending Clip',
          caption: cleanTitle,
          hashtags: ['#PulseClip', '#Trending', ...(useSearch ? [`#${slugHandle(topic)}`] : ['#ForYou'])],
          mediaUrl: item.url,
          posterUrl: item.previewUrl || item.url,
          mediaKind: 'image' as const,
          baseLikes: 0,
          baseComments: 0,
          baseReposts: 0,
          baseShares: 0,
          createdAtMs: Date.now() - (h % 48) * 3600_000,
        };
      });
  } catch {
    return [];
  }
}

export function buildServerPulseDrops(
  servers: DiscordServer[],
  members: MemberPresence[],
  selfUid: string
): PulseDrop[] {
  return servers.slice(0, 8).map((srv) => {
    const h = stableHash(srv.id);
    const onlineMembers = members.filter(
      (m) =>
        !m.isBot &&
        m.status !== 'offline' &&
        (srv.id === 'srv-voskchat-community' ||
          srv.memberIds.includes(m.uid) ||
          srv.ownerId === m.uid)
    );
    const voiceCount = members.filter(
      (m) => m.activeVoiceServerId === srv.id && m.activeVoiceChannelId !== ''
    ).length;
    const avatars = onlineMembers.slice(0, 4).map((m) => m.avatar).filter(Boolean);
    const isMember =
      srv.ownerId === selfUid ||
      srv.memberIds.includes(selfUid) ||
      srv.id === 'srv-voskchat-community';

    return {
      id: `pulse_srv_${srv.id}`,
      kind: 'server',
      creatorHandle: slugHandle(srv.name),
      creatorName: srv.name,
      creatorAvatar: srv.iconUrl,
      creatorAccent: pickAccent(srv.id),
      locationOrTag: voiceCount > 0 ? `${voiceCount} live in voice` : `${srv.textChannels.length + srv.voiceChannels.length} channels`,
      caption:
        srv.welcomeMessage?.trim() ||
        `Jump into ${srv.name} — hang out in voice lounges, share tracks, and meet active members right now.`,
      hashtags: ['#Community', '#VoiceLounge', '#VoskServer'],
      mediaUrl: srv.iconUrl || '',
      mediaKind: 'server_stage',
      baseLikes: 0,
      baseComments: 0,
      baseReposts: 0,
      baseShares: 0,
      createdAtMs: Date.now() - (h % 16) * 3600_000,
      serverId: srv.id,
      serverCode: srv.shortCode,
      serverOnlineCount: onlineMembers.length,
      serverVoiceCount: voiceCount,
      serverMemberAvatars: avatars,
      serverMemberCount: Math.max(srv.memberIds.length, onlineMembers.length),
      serverIsMember: isMember,
    };
  });
}

export async function fetchPulseBatch(options: {
  excludeIds: string[];
  excludeMusicIds: string[];
  clipOffset: number;
  seed: number;
  servers: DiscordServer[];
  members: MemberPresence[];
  selfUid: string;
  includeServers?: boolean;
}): Promise<PulseDrop[]> {
  const [tracks, clips] = await Promise.all([
    fetchRandomMusicTracks({
      excludeIds: options.excludeMusicIds,
      limit: 10,
      seed: options.seed,
    }).catch(() => [] as MusicTrack[]),
    fetchTrendingClipDrops(options.clipOffset, 8),
  ]);

  const soundDrops = tracks.map(mapTrackToPulseDrop);
  const serverDrops = options.includeServers
    ? buildServerPulseDrops(options.servers, options.members, options.selfUid)
    : [];

  // Re-rank sound drops lightly by the user's real music taste profile
  const profile = musicTasteEngine.getProfile();
  const genreScoreMap = new Map(
    profile.topGenres.map((g) => [g.genre.toLowerCase(), g.score])
  );
  const artistScoreMap = new Map(
    profile.topArtists.map((a) => [a.name.toLowerCase(), a.score])
  );
  soundDrops.sort((a, b) => {
    const aGenre = a.musicTrack?.genre
      ? (genreScoreMap.get(a.musicTrack.genre.toLowerCase()) ?? 0)
      : 0;
    const bGenre = b.musicTrack?.genre
      ? (genreScoreMap.get(b.musicTrack.genre.toLowerCase()) ?? 0)
      : 0;
    const aArtist = a.musicTrack?.artist
      ? (artistScoreMap.get(a.musicTrack.artist.toLowerCase()) ?? 0)
      : 0;
    const bArtist = b.musicTrack?.artist
      ? (artistScoreMap.get(b.musicTrack.artist.toLowerCase()) ?? 0)
      : 0;
    return bGenre + bArtist - (aGenre + aArtist);
  });

  // Interleave Sound Drops, Motion Clips, and Community Server Spotlights smoothly
  const mixed: PulseDrop[] = [];
  const seen = new Set(options.excludeIds);
  const maxLen = Math.max(soundDrops.length, clips.length);

  let srvIdx = 0;
  for (let i = 0; i < maxLen; i += 1) {
    if (soundDrops[i] && !seen.has(soundDrops[i].id)) {
      seen.add(soundDrops[i].id);
      mixed.push(soundDrops[i]);
    }
    if (clips[i] && !seen.has(clips[i].id)) {
      seen.add(clips[i].id);
      mixed.push(clips[i]);
    }
    if (i > 0 && i % 3 === 1 && serverDrops[srvIdx] && !seen.has(serverDrops[srvIdx].id)) {
      seen.add(serverDrops[srvIdx].id);
      mixed.push(serverDrops[srvIdx]);
      srvIdx += 1;
    }
  }

  // Append any remaining server drops if the feed is still short
  while (srvIdx < serverDrops.length && mixed.length < 18) {
    const cand = serverDrops[srvIdx++];
    if (!seen.has(cand.id)) {
      seen.add(cand.id);
      mixed.push(cand);
    }
  }

  return mixed;
}
