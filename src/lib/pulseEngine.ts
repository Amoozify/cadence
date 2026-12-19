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
  text: string;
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

interface StoredPulseState {
  likedIds: string[];
  repostedIds: string[];
  savedIds: string[];
  followedHandles: string[];
  commentsByDropId: Record<string, PulseComment[]>;
  userDrops: PulseDrop[];
  shareCounts: Record<string, number>;
  isMuted: boolean;
}

const STORAGE_KEY = 'voskchat_pulse_state_v1';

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

function slugHandle(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 22);
  return clean || 'creator';
}

function readInitialState(): StoredPulseState {
  const empty: StoredPulseState = {
    likedIds: [],
    repostedIds: [],
    savedIds: [],
    followedHandles: [],
    commentsByDropId: {},
    userDrops: [],
    shareCounts: {},
    isMuted: false,
  };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<StoredPulseState>;
    return {
      likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds.map(String) : [],
      repostedIds: Array.isArray(parsed.repostedIds) ? parsed.repostedIds.map(String) : [],
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds.map(String) : [],
      followedHandles: Array.isArray(parsed.followedHandles)
        ? parsed.followedHandles.map(String)
        : [],
      commentsByDropId:
        parsed.commentsByDropId && typeof parsed.commentsByDropId === 'object'
          ? parsed.commentsByDropId
          : {},
      userDrops: Array.isArray(parsed.userDrops) ? parsed.userDrops : [],
      shareCounts:
        parsed.shareCounts && typeof parsed.shareCounts === 'object'
          ? parsed.shareCounts
          : {},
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

class PulseStore {
  private state: StoredPulseState = readInitialState();
  private listeners = new Set<() => void>();

  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    persistState(this.state);
    this.listeners.forEach((cb) => cb());
  }

  getSnapshot(): StoredPulseState {
    return this.state;
  }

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

  toggleRepost(dropId: string): boolean {
    const exists = this.state.repostedIds.includes(dropId);
    const repostedIds = exists
      ? this.state.repostedIds.filter((x) => x !== dropId)
      : [dropId, ...this.state.repostedIds];
    this.state = { ...this.state, repostedIds };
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

  toggleFollow(handle: string, artistNameForMusic?: string): boolean {
    const norm = handle.toLowerCase();
    const exists = this.state.followedHandles.includes(norm);
    const followedHandles = exists
      ? this.state.followedHandles.filter((x) => x !== norm)
      : [norm, ...this.state.followedHandles];
    this.state = { ...this.state, followedHandles };
    if (artistNameForMusic) {
      musicTasteEngine.toggleFollowArtist({ name: artistNameForMusic });
    }
    this.emit();
    return !exists;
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
        [dropId]: existing.filter((c) => c.id !== commentId),
      },
    };
    this.emit();
  }

  publishUserDrop(drop: PulseDrop): void {
    this.state = {
      ...this.state,
      userDrops: [drop, ...this.state.userDrops],
    };
    this.emit();
  }

  deleteUserDrop(dropId: string): void {
    this.state = {
      ...this.state,
      userDrops: this.state.userDrops.filter((d) => d.id !== dropId),
      savedIds: this.state.savedIds.filter((id) => id !== dropId),
      likedIds: this.state.likedIds.filter((id) => id !== dropId),
      repostedIds: this.state.repostedIds.filter((id) => id !== dropId),
    };
    this.emit();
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
    baseLikes: Math.max(42, track.plays ? Math.min(98000, Math.round(track.plays / 18)) : 240 + (h % 6400)),
    baseComments: 12 + (h % 240),
    baseReposts: 8 + (h % 180),
    baseShares: 15 + (h % 410),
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
          baseLikes: 180 + (h % 14200),
          baseComments: 18 + (h % 310),
          baseReposts: 14 + (h % 260),
          baseShares: 22 + (h % 890),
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
      baseLikes: Math.max(48, srv.memberIds.length * 14 + (h % 180)),
      baseComments: 4 + (h % 40),
      baseReposts: 3 + (h % 25),
      baseShares: 6 + (h % 55),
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
