import type { MusicMixCard, MusicTrack } from './musicDeckEngine';

const TASTE_KEY = 'voskchat_music_taste_v1';
const HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;

interface TasteArtistEntry {
  name: string;
  key: string;
  score: number;
  lastAtMs: number;
  plays: number;
  likes: number;
  shares: number;
  coverUrl: string;
  accent?: string;
  tracks: MusicTrack[];
}

interface TasteGenreEntry {
  genre: string;
  key: string;
  score: number;
  lastAtMs: number;
  plays: number;
  likes: number;
}

interface TasteState {
  artists: Record<string, TasteArtistEntry>;
  genres: Record<string, TasteGenreEntry>;
  followedKeys: string[];
  recentSearches: Array<{ term: string; atMs: number }>;
  recentTracks: MusicTrack[];
  skippedTrackIds: string[];
  totalSignals: number;
  totalCompleted: number;
  totalSkips: number;
}

export interface RankedArtistTaste {
  name: string;
  key: string;
  score: number;
  plays: number;
  likes: number;
  shares: number;
  followed: boolean;
  coverUrl: string;
  accent?: string;
  tracks: MusicTrack[];
}

export interface RankedGenreTaste {
  genre: string;
  key: string;
  score: number;
  sharePct: number;
  plays: number;
  likes: number;
}

export interface MusicTasteProfile {
  hasTasteData: boolean;
  hasFavoriteArtists: boolean;
  totalSignals: number;
  totalCompleted: number;
  topArtists: RankedArtistTaste[];
  topGenres: RankedGenreTaste[];
  followedKeys: Set<string>;
  recentSearches: string[];
  recentTracks: MusicTrack[];
  skippedTrackIds: string[];
}

const ACCENT_PALETTE = [
  '#22D3EE',
  '#FDE047',
  '#FF6B9E',
  '#48E58B',
  '#C084FC',
  '#FF9F68',
  '#38BDF8',
  '#FB7185',
];

function emptyState(): TasteState {
  return {
    artists: {},
    genres: {},
    followedKeys: [],
    recentSearches: [],
    recentTracks: [],
    skippedTrackIds: [],
    totalSignals: 0,
    totalCompleted: 0,
    totalSkips: 0,
  };
}

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function decayedScore(score: number, lastAtMs: number, nowMs: number): number {
  if (score <= 0) return 0;
  const age = Math.max(0, nowMs - (lastAtMs || nowMs));
  return score * Math.pow(0.5, age / HALF_LIFE_MS);
}

function hashAccent(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) {
    h = (h * 31 + key.charCodeAt(i)) | 0;
  }
  return ACCENT_PALETTE[Math.abs(h) % ACCENT_PALETTE.length];
}

function storageKeyForScope(scope: string): string {
  const clean = scope.trim();
  return clean ? `${TASTE_KEY}:${clean}` : TASTE_KEY;
}

function loadState(scope = ''): TasteState {
  if (typeof window === 'undefined') return emptyState();
  try {
    const raw = window.localStorage.getItem(storageKeyForScope(scope));
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<TasteState>;
    return {
      artists: parsed.artists && typeof parsed.artists === 'object' ? parsed.artists : {},
      genres: parsed.genres && typeof parsed.genres === 'object' ? parsed.genres : {},
      followedKeys: Array.isArray(parsed.followedKeys) ? parsed.followedKeys : [],
      recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
      recentTracks: Array.isArray(parsed.recentTracks) ? parsed.recentTracks : [],
      skippedTrackIds: Array.isArray(parsed.skippedTrackIds)
        ? parsed.skippedTrackIds.filter((id): id is string => typeof id === 'string')
        : [],
      totalSignals: Number(parsed.totalSignals) || 0,
      totalCompleted: Number(parsed.totalCompleted) || 0,
      totalSkips: Number(parsed.totalSkips) || 0,
    };
  } catch {
    return emptyState();
  }
}

function saveState(state: TasteState, scope = '') {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKeyForScope(scope), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

class MusicTasteEngine {
  private scope = '';
  private state: TasteState = loadState('');
  private listeners = new Set<(profile: MusicTasteProfile) => void>();

  setScope(scope: string) {
    const nextScope = scope.trim();
    if (nextScope === this.scope) return;
    this.scope = nextScope;
    this.state = loadState(this.scope);
    const profile = this.getProfile();
    this.listeners.forEach((cb) => cb(profile));
  }

  private emit() {
    saveState(this.state, this.scope);
    const profile = this.getProfile();
    this.listeners.forEach((cb) => cb(profile));
  }

  subscribe(cb: (profile: MusicTasteProfile) => void): () => void {
    this.listeners.add(cb);
    cb(this.getProfile());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private ensureArtist(track: MusicTrack, nowMs: number): TasteArtistEntry | null {
    const name = track.artist?.trim();
    if (!name || track.isLive) return null;
    const key = normalizeKey(name);
    if (!key) return null;
    const existing = this.state.artists[key];
    if (existing) {
      existing.score = decayedScore(existing.score, existing.lastAtMs, nowMs);
      existing.lastAtMs = nowMs;
      if (track.artworkUrl && !existing.coverUrl) {
        existing.coverUrl = track.artworkUrl;
      }
      if (!existing.tracks.some((t) => t.id === track.id)) {
        existing.tracks = [track, ...existing.tracks].slice(0, 14);
      }
      return existing;
    }
    const created: TasteArtistEntry = {
      name,
      key,
      score: 0,
      lastAtMs: nowMs,
      plays: 0,
      likes: 0,
      shares: 0,
      coverUrl: track.artworkUrl || '',
      accent: hashAccent(key),
      tracks: [track],
    };
    this.state.artists[key] = created;
    return created;
  }

  private ensureGenre(rawGenre: string, nowMs: number): TasteGenreEntry | null {
    const genre = rawGenre?.trim();
    if (!genre || genre.toLowerCase() === 'all' || genre.toLowerCase() === 'radio') {
      return null;
    }
    const key = normalizeKey(genre);
    if (!key) return null;
    const existing = this.state.genres[key];
    if (existing) {
      existing.score = decayedScore(existing.score, existing.lastAtMs, nowMs);
      existing.lastAtMs = nowMs;
      return existing;
    }
    const created: TasteGenreEntry = {
      genre,
      key,
      score: 0,
      lastAtMs: nowMs,
      plays: 0,
      likes: 0,
    };
    this.state.genres[key] = created;
    return created;
  }

  private rememberRecentTrack(track: MusicTrack) {
    if (track.isLive) return;
    this.state.recentTracks = [
      track,
      ...this.state.recentTracks.filter((t) => t.id !== track.id),
    ].slice(0, 30);
  }

  private trimTables() {
    const artistKeys = Object.keys(this.state.artists);
    if (artistKeys.length > 80) {
      const nowMs = Date.now();
      const followed = new Set(this.state.followedKeys);
      const sorted = artistKeys.sort((a, b) => {
        const af = followed.has(a) ? 1 : 0;
        const bf = followed.has(b) ? 1 : 0;
        if (af !== bf) return bf - af;
        const ea = this.state.artists[a];
        const eb = this.state.artists[b];
        return (
          decayedScore(eb.score, eb.lastAtMs, nowMs) -
          decayedScore(ea.score, ea.lastAtMs, nowMs)
        );
      });
      for (const drop of sorted.slice(80)) {
        delete this.state.artists[drop];
      }
    }
  }

  recordPlayStart(track: MusicTrack) {
    if (track.isLive) return;
    const nowMs = Date.now();
    const artist = this.ensureArtist(track, nowMs);
    const genre = this.ensureGenre(track.genre, nowMs);
    if (artist) {
      artist.score += 1.2;
      artist.plays += 1;
    }
    if (genre) {
      genre.score += 0.8;
      genre.plays += 1;
    }
    this.rememberRecentTrack(track);
    this.state.totalSignals += 1;
    this.trimTables();
    this.emit();
  }

  recordListenBonus(track: MusicTrack, level: 'engaged' | 'completed') {
    if (track.isLive) return;
    const nowMs = Date.now();
    const artist = this.ensureArtist(track, nowMs);
    const genre = this.ensureGenre(track.genre, nowMs);
    const aDelta = level === 'completed' ? 4 : 2;
    const gDelta = level === 'completed' ? 3 : 1.5;
    if (artist) artist.score += aDelta;
    if (genre) genre.score += gDelta;
    if (level === 'completed') {
      this.state.totalCompleted += 1;
      this.state.skippedTrackIds = this.state.skippedTrackIds.filter(
        (id) => id !== track.id
      );
    }
    this.state.totalSignals += 1;
    this.emit();
  }

  recordSkip(track: MusicTrack) {
    if (track.isLive) return;
    const nowMs = Date.now();
    const artist = this.ensureArtist(track, nowMs);
    const genre = this.ensureGenre(track.genre, nowMs);
    if (artist) artist.score = Math.max(0, artist.score - 0.8);
    if (genre) genre.score = Math.max(0, genre.score - 0.5);
    this.state.skippedTrackIds = [
      track.id,
      ...this.state.skippedTrackIds.filter((id) => id !== track.id),
    ].slice(0, 60);
    this.state.totalSkips += 1;
    this.emit();
  }

  recordLike(track: MusicTrack, liked: boolean) {
    if (track.isLive) return;
    const nowMs = Date.now();
    const artist = this.ensureArtist(track, nowMs);
    const genre = this.ensureGenre(track.genre, nowMs);
    if (artist) {
      artist.score = Math.max(0, artist.score + (liked ? 6 : -3));
      artist.likes = Math.max(0, artist.likes + (liked ? 1 : -1));
    }
    if (genre) {
      genre.score = Math.max(0, genre.score + (liked ? 4 : -2));
      genre.likes = Math.max(0, genre.likes + (liked ? 1 : -1));
    }
    if (liked) {
      this.state.skippedTrackIds = this.state.skippedTrackIds.filter(
        (id) => id !== track.id
      );
      this.rememberRecentTrack(track);
      this.state.totalSignals += 2;
    }
    this.trimTables();
    this.emit();
  }

  recordPlaylistAdd(track: MusicTrack) {
    if (track.isLive) return;
    const nowMs = Date.now();
    const artist = this.ensureArtist(track, nowMs);
    const genre = this.ensureGenre(track.genre, nowMs);
    if (artist) artist.score += 4;
    if (genre) genre.score += 2.5;
    this.rememberRecentTrack(track);
    this.state.totalSignals += 1;
    this.emit();
  }

  recordShare(track: MusicTrack) {
    if (track.isLive) return;
    const nowMs = Date.now();
    const artist = this.ensureArtist(track, nowMs);
    const genre = this.ensureGenre(track.genre, nowMs);
    if (artist) {
      artist.score += 5;
      artist.shares += 1;
    }
    if (genre) genre.score += 3.5;
    this.rememberRecentTrack(track);
    this.state.totalSignals += 2;
    this.emit();
  }

  recordSearch(term: string) {
    const clean = term.trim().slice(0, 48);
    if (clean.length < 2) return;
    const nowMs = Date.now();
    this.state.recentSearches = [
      { term: clean, atMs: nowMs },
      ...this.state.recentSearches.filter(
        (s) => s.term.toLowerCase() !== clean.toLowerCase()
      ),
    ].slice(0, 12);
    this.state.totalSignals += 1;
    this.emit();
  }

  toggleFollowArtist(artist: {
    name: string;
    coverUrl?: string;
    accent?: string;
    tracks?: MusicTrack[];
  }): boolean {
    const name = artist.name.trim();
    const key = normalizeKey(name);
    if (!key) return false;
    const idx = this.state.followedKeys.indexOf(key);
    let followed: boolean;
    if (idx >= 0) {
      this.state.followedKeys = this.state.followedKeys.filter((k) => k !== key);
      followed = false;
    } else {
      this.state.followedKeys = [key, ...this.state.followedKeys].slice(0, 40);
      followed = true;
      const nowMs = Date.now();
      const existing = this.state.artists[key];
      if (!existing) {
        this.state.artists[key] = {
          name,
          key,
          score: 10,
          lastAtMs: nowMs,
          plays: 0,
          likes: 0,
          shares: 0,
          coverUrl: artist.coverUrl || '',
          accent: artist.accent || hashAccent(key),
          tracks: (artist.tracks || []).slice(0, 14),
        };
      } else {
        existing.score = decayedScore(existing.score, existing.lastAtMs, nowMs) + 6;
        existing.lastAtMs = nowMs;
        if (artist.coverUrl && !existing.coverUrl) existing.coverUrl = artist.coverUrl;
        if (artist.tracks?.length && existing.tracks.length < artist.tracks.length) {
          existing.tracks = artist.tracks.slice(0, 14);
        }
      }
      this.state.totalSignals += 2;
    }
    this.emit();
    return followed;
  }

  resetTaste() {
    this.state = emptyState();
    this.emit();
  }

  getProfile(): MusicTasteProfile {
    const nowMs = Date.now();
    const followedSet = new Set(this.state.followedKeys);

    const topArtists: RankedArtistTaste[] = Object.values(this.state.artists)
      .map((entry) => {
        const isFollowed = followedSet.has(entry.key);
        const effScore =
          decayedScore(entry.score, entry.lastAtMs, nowMs) + (isFollowed ? 18 : 0);
        return {
          name: entry.name,
          key: entry.key,
          score: effScore,
          plays: entry.plays,
          likes: entry.likes,
          shares: entry.shares,
          followed: isFollowed,
          coverUrl: entry.coverUrl,
          accent: entry.accent || hashAccent(entry.key),
          tracks: entry.tracks,
        };
      })
      .filter((a) => a.score >= 1 || a.followed)
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);

    const rawGenres = Object.values(this.state.genres)
      .map((g) => ({
        genre: g.genre,
        key: g.key,
        score: decayedScore(g.score, g.lastAtMs, nowMs),
        plays: g.plays,
        likes: g.likes,
      }))
      .filter((g) => g.score > 0.3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const totalGenreScore = rawGenres.reduce((sum, g) => sum + g.score, 0) || 1;
    const topGenres: RankedGenreTaste[] = rawGenres.map((g) => ({
      ...g,
      sharePct: Math.max(1, Math.round((g.score / totalGenreScore) * 100)),
    }));

    const hasFavoriteArtists = topArtists.length > 0;
    const hasTasteData =
      this.state.totalSignals >= 2 ||
      hasFavoriteArtists ||
      topGenres.length > 0;

    return {
      hasTasteData,
      hasFavoriteArtists,
      totalSignals: this.state.totalSignals,
      totalCompleted: this.state.totalCompleted,
      topArtists,
      topGenres,
      followedKeys: followedSet,
      recentSearches: this.state.recentSearches.map((s) => s.term),
      recentTracks: this.state.recentTracks,
      skippedTrackIds: [...this.state.skippedTrackIds],
    };
  }
}

export const musicTasteEngine = new MusicTasteEngine();

function matchScoreForMix(mix: MusicMixCard, profile: MusicTasteProfile): number {
  let score = 0;
  const hay = `${mix.title} ${mix.subtitle} ${mix.query}`.toLowerCase();
  for (const g of profile.topGenres) {
    if (hay.includes(g.key) || mix.tracks.some((t) => normalizeKey(t.genre) === g.key)) {
      score += g.score * 1.4;
    }
  }
  for (const a of profile.topArtists) {
    if (
      hay.includes(a.key) ||
      mix.tracks.some((t) => normalizeKey(t.artist) === a.key)
    ) {
      score += a.score * 1.8;
    }
  }
  for (const term of profile.recentSearches) {
    const q = term.toLowerCase();
    if (q.length >= 2 && hay.includes(q)) {
      score += 3;
    }
  }
  return score;
}

export interface PersonalizeMixOptions {
  userSeed?: string;
  refreshNonce?: number;
  likedTracks?: MusicTrack[];
  now?: Date;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getTimeBucket(now: Date): { key: string; label: string } {
  const h = now.getHours();
  if (h >= 5 && h < 12) return { key: 'morning', label: 'Morning Boost' };
  if (h >= 12 && h < 17) return { key: 'midday', label: 'Midday Flow' };
  if (h >= 17 && h < 22) return { key: 'evening', label: 'Evening Vibe' };
  return { key: 'night', label: 'Late Night Chill' };
}

function summarizeArtists(tracks: MusicTrack[], fallbackLabel: string): string {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const t of tracks) {
    const a = t.artist?.trim();
    if (!a) continue;
    const k = normalizeKey(a);
    if (seen.has(k)) continue;
    seen.add(k);
    names.push(a);
    if (names.length >= 3) break;
  }
  if (names.length === 0) return fallbackLabel;
  if (names.length === 1) return `${names[0]} & ${fallbackLabel}`;
  return `${names.join(', ')} & more`;
}

function pickUniqueCover(
  tracks: MusicTrack[],
  usedCovers: Set<string>,
  fallbackCover = ''
): string {
  for (const t of tracks) {
    if (t.artworkUrl && !usedCovers.has(t.artworkUrl)) {
      usedCovers.add(t.artworkUrl);
      return t.artworkUrl;
    }
  }
  const firstArt = tracks.find((t) => t.artworkUrl)?.artworkUrl || fallbackCover;
  if (firstArt) usedCovers.add(firstArt);
  return firstArt;
}

function dedupeTracks(list: MusicTrack[], excludedIds: Set<string>): MusicTrack[] {
  const out: MusicTrack[] = [];
  const seen = new Set<string>();
  for (const t of list) {
    if (!t || !t.id || t.isLive || seen.has(t.id) || excludedIds.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

export function buildPersonalizedShelves(
  baseDaily: MusicMixCard[],
  baseTopMixes: MusicMixCard[],
  baseArtists: MusicMixCard[],
  allPoolTracks: MusicTrack[],
  profile: MusicTasteProfile,
  options: PersonalizeMixOptions = {}
): {
  dailyMixes: MusicMixCard[];
  topMixes: MusicMixCard[];
  favoriteArtists: MusicMixCard[];
} {
  const now = options.now ?? new Date();
  const dateKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
  const timeBucket = getTimeBucket(now);
  const userSeed = (options.userSeed || 'guest').trim().toLowerCase();
  const refreshNonce = Number(options.refreshNonce) || 0;
  const masterSeed = hashString(
    `${userSeed}::${dateKey}::${timeBucket.key}::${refreshNonce}`
  );
  const rng = mulberry32(masterSeed);

  const skippedSet = new Set(profile.skippedTrackIds ?? []);
  const likedTracks = options.likedTracks ?? [];

  // Combine full catalog pool cleanly (excluding skipped tracks unless pool collapses)
  const rawCombinedPool: MusicTrack[] = [
    ...likedTracks,
    ...profile.recentTracks,
    ...allPoolTracks,
    ...baseDaily.flatMap((m) => m.tracks),
    ...baseTopMixes.flatMap((m) => m.tracks),
    ...baseArtists.flatMap((m) => m.tracks),
  ];
  let cleanPool = dedupeTracks(rawCombinedPool, skippedSet);
  if (cleanPool.length < 8) {
    cleanPool = dedupeTracks(rawCombinedPool, new Set());
  }

  // Group tracks by normalized genre for dynamic mix crafting
  const genreBuckets = new Map<string, { label: string; tracks: MusicTrack[] }>();
  for (const t of cleanPool) {
    const label = t.genre?.trim();
    if (!label || label.toLowerCase() === 'all' || label.toLowerCase() === 'radio') {
      continue;
    }
    const key = normalizeKey(label);
    const existing = genreBuckets.get(key);
    if (existing) {
      existing.tracks.push(t);
    } else {
      genreBuckets.set(key, { label, tracks: [t] });
    }
  }

  const usedCovers = new Set<string>();
  const leadTrackIds = new Set<string>();
  const dynamicDaily: MusicMixCard[] = [];

  const pushDailyCard = (
    id: string,
    title: string,
    subtitle: string,
    query: string,
    candidateTracks: MusicTrack[],
    accent: string,
    fallbackCover = ''
  ) => {
    const nonSkipped = dedupeTracks(candidateTracks, skippedSet);
    const source = nonSkipped.length >= 2 ? nonSkipped : dedupeTracks(candidateTracks, new Set());
    if (source.length === 0) return;

    // Prefer tracks that aren't already leading another Daily Mix so cards look distinct
    const freshFirst = source.filter((t) => !leadTrackIds.has(t.id));
    const ordered = [...freshFirst, ...source.filter((t) => leadTrackIds.has(t.id))].slice(0, 14);
    if (ordered[0]) leadTrackIds.add(ordered[0].id);

    const coverUrl = pickUniqueCover(ordered, usedCovers, fallbackCover);
    dynamicDaily.push({
      id,
      number: String(dynamicDaily.length + 1).padStart(2, '0'),
      title,
      subtitle,
      accent,
      coverUrl,
      query,
      kind: 'daily',
      tracks: ordered,
    });
  };

  // 1A. Personalized Taste Mixes when user has listening / like / follow / search signals
  if (profile.hasTasteData) {
    // Card: Time-of-day personal blend (liked + recent + taste-matched pool)
    const anchorSeeds = seededShuffle(
      dedupeTracks([...likedTracks, ...profile.recentTracks], skippedSet),
      mulberry32(hashString(`${masterSeed}:repeat`))
    );
    if (anchorSeeds.length >= 2) {
      const topGenreKey = profile.topGenres[0]?.key;
      const relatedPool = topGenreKey
        ? seededShuffle(
            genreBuckets.get(topGenreKey)?.tracks ?? [],
            mulberry32(hashString(`${masterSeed}:repeat_rel`))
          )
        : seededShuffle(cleanPool, mulberry32(hashString(`${masterSeed}:repeat_any`)));
      const blend = dedupeTracks([...anchorSeeds.slice(0, 6), ...relatedPool], skippedSet);
      pushDailyCard(
        `daily_personal_vibe_${refreshNonce}`,
        timeBucket.label,
        summarizeArtists(blend, profile.topGenres[0]?.genre || 'Your Vibe'),
        profile.topGenres[0]?.genre || 'For You',
        blend,
        ACCENT_PALETTE[masterSeed % ACCENT_PALETTE.length]
      );
    }

    // Card: Top Artist Radio(s)
    const rotatedArtists = seededShuffle(
      profile.topArtists.slice(0, 4),
      mulberry32(hashString(`${masterSeed}:artists`))
    );
    if (rotatedArtists.length > 0) {
      const lead = rotatedArtists[0];
      const artistPool = cleanPool.filter((t) =>
        rotatedArtists.some((a) => normalizeKey(t.artist) === a.key)
      );
      const secondaryGenre = lead.tracks[0]?.genre
        ? genreBuckets.get(normalizeKey(lead.tracks[0].genre))?.tracks ?? []
        : [];
      const mixTracks = [
        ...seededShuffle(
          dedupeTracks([...lead.tracks, ...artistPool], skippedSet),
          mulberry32(hashString(`${masterSeed}:art_mix`))
        ),
        ...seededShuffle(secondaryGenre, mulberry32(hashString(`${masterSeed}:art_rel`))),
      ];
      pushDailyCard(
        `daily_artist_${lead.key.replace(/[^a-z0-9]+/g, '_')}_${refreshNonce}`,
        `${lead.name} Radio`,
        `${lead.name} & similar sounds`,
        lead.name,
        mixTracks,
        lead.accent || ACCENT_PALETTE[(masterSeed + 1) % ACCENT_PALETTE.length],
        lead.coverUrl
      );
    }

    // Card: Top Genre Mixes (up to 2)
    const rotatedGenres = seededShuffle(
      profile.topGenres.slice(0, 4),
      mulberry32(hashString(`${masterSeed}:genres`))
    );
    for (const g of rotatedGenres.slice(0, 2)) {
      if (dynamicDaily.length >= 4) break;
      const gTracks = seededShuffle(
        genreBuckets.get(g.key)?.tracks ?? [],
        mulberry32(hashString(`${masterSeed}:g_${g.key}`))
      );
      if (gTracks.length < 2) continue;
      pushDailyCard(
        `daily_genre_${g.key.replace(/[^a-z0-9]+/g, '_')}_${refreshNonce}`,
        `${g.genre} Mix`,
        `${g.genre} · ${g.sharePct}% of your vibe`,
        g.genre,
        gTracks,
        hashAccent(`${g.key}:${refreshNonce}`)
      );
    }

    // Card: Discovery Radar (fresh genres/tracks user hasn't overplayed)
    const topGenreSet = new Set(profile.topGenres.slice(0, 2).map((g) => g.key));
    const recentIdSet = new Set(profile.recentTracks.slice(0, 12).map((t) => t.id));
    const freshPool = cleanPool.filter(
      (t) => !topGenreSet.has(normalizeKey(t.genre)) && !recentIdSet.has(t.id)
    );
    if (freshPool.length >= 3 && dynamicDaily.length < 6) {
      const discovery = seededShuffle(
        freshPool,
        mulberry32(hashString(`${masterSeed}:discover`))
      );
      pushDailyCard(
        `daily_discovery_${refreshNonce}`,
        'Fresh Radar',
        summarizeArtists(discovery, 'New Discovery'),
        'Discovery',
        discovery,
        ACCENT_PALETTE[(masterSeed + 3) % ACCENT_PALETTE.length]
      );
    }
  }

  // 1B. Seeded Genre & Artist Mixes (ensures EVERY user gets unique mixes even with 0 plays!)
  const shuffledBaseDaily = seededShuffle(
    baseDaily,
    mulberry32(hashString(`${masterSeed}:base_daily`))
  ).sort((a, b) => {
    if (!profile.hasTasteData) return 0;
    return matchScoreForMix(b, profile) - matchScoreForMix(a, profile);
  });

  const shuffledGenres = seededShuffle(
    Array.from(genreBuckets.entries()).filter(([, b]) => b.tracks.length >= 2),
    mulberry32(hashString(`${masterSeed}:all_genres`))
  );

  // Fill up to 6 Daily Mixes with dynamically shuffled genre clusters first (varied per user!)
  for (let i = 0; i < shuffledGenres.length && dynamicDaily.length < 6; i += 1) {
    const [gKey, bucket] = shuffledGenres[i];
    if (dynamicDaily.some((m) => normalizeKey(m.query) === gKey)) continue;
    const shuffledTracks = seededShuffle(
      bucket.tracks,
      mulberry32(hashString(`${masterSeed}:cluster_${gKey}`))
    );
    const labelPrefix =
      dynamicDaily.length === 0 ? `${timeBucket.label} · ` : '';
    pushDailyCard(
      `daily_seed_${gKey.replace(/[^a-z0-9]+/g, '_')}_${refreshNonce}`,
      `${labelPrefix}${bucket.label}`,
      summarizeArtists(shuffledTracks, bucket.label),
      bucket.label,
      shuffledTracks,
      ACCENT_PALETTE[(masterSeed + dynamicDaily.length) % ACCENT_PALETTE.length]
    );
  }

  // Backfill any remaining slots from shuffled baseDaily with shuffled tracks & unique covers
  for (let i = 0; i < shuffledBaseDaily.length && dynamicDaily.length < 6; i += 1) {
    const mix = shuffledBaseDaily[i];
    if (dynamicDaily.some((m) => m.id === mix.id)) continue;
    const mixTracks = seededShuffle(
      mix.tracks,
      mulberry32(hashString(`${masterSeed}:bd_${mix.id}`))
    );
    pushDailyCard(
      mix.id,
      mix.title,
      summarizeArtists(mixTracks, mix.query || mix.subtitle),
      mix.query,
      mixTracks,
      mix.accent || ACCENT_PALETTE[(masterSeed + i) % ACCENT_PALETTE.length],
      mix.coverUrl
    );
  }

  // 2. Build personalized Top Mixes (and seeded shuffle for new users)
  const customMixes: MusicMixCard[] = [];
  const usedTrackIds = new Set<string>();

  const recentAndLiked = dedupeTracks([...likedTracks, ...profile.recentTracks], skippedSet);
  if (recentAndLiked.length >= 2) {
    const rec = recentAndLiked.slice(0, 14);
    customMixes.push({
      id: 'personal_recent',
      title: 'Jump Back In',
      subtitle: `Your ${rec.length} most recently loved & played songs`,
      accent: '#48E58B',
      coverUrl: rec.find((t) => t.artworkUrl)?.artworkUrl || '',
      query: 'recent',
      kind: 'mix',
      tracks: rec,
    });
  }

  for (const g of profile.topGenres.slice(0, 2)) {
    const matching = seededShuffle(
      cleanPool.filter((t) => normalizeKey(t.genre) === g.key && !usedTrackIds.has(t.id)),
      mulberry32(hashString(`${masterSeed}:topmix_${g.key}`))
    );
    const artistTracks = profile.recentTracks.filter(
      (t) => normalizeKey(t.genre) === g.key && !skippedSet.has(t.id)
    );
    const combined: MusicTrack[] = [];
    const seen = new Set<string>();
    for (const t of [...artistTracks, ...matching]) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      usedTrackIds.add(t.id);
      combined.push(t);
      if (combined.length >= 14) break;
    }
    if (combined.length >= 2) {
      customMixes.push({
        id: `personal_genre_${g.key.replace(/[^a-z0-9]+/g, '_')}`,
        title: `Your ${g.genre} Mix`,
        subtitle: `${g.sharePct}% of your listening taste${g.likes > 0 ? ` · ${g.likes} likes` : ''}`,
        accent: hashAccent(g.key),
        coverUrl: combined.find((t) => t.artworkUrl)?.artworkUrl || '',
        query: g.genre,
        kind: 'mix',
        tracks: combined,
      });
    }
  }

  const rankedBaseMixes = seededShuffle(
    baseTopMixes,
    mulberry32(hashString(`${masterSeed}:base_topmixes`))
  )
    .map((mix, idx) => ({
      mix: {
        ...mix,
        tracks: seededShuffle(
          dedupeTracks(mix.tracks, skippedSet).length >= 2
            ? dedupeTracks(mix.tracks, skippedSet)
            : mix.tracks,
          mulberry32(hashString(`${masterSeed}:tm_${mix.id}`))
        ),
      },
      idx,
      score: profile.hasTasteData ? matchScoreForMix(mix, profile) : 0,
    }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((entry) => entry.mix);

  const seenMixIds = new Set(customMixes.map((m) => m.id));
  const mergedTopMixes = [
    ...customMixes,
    ...rankedBaseMixes.filter((m) => !seenMixIds.has(m.id)),
  ].slice(0, 8);

  // 3. Build REAL Favorite Artists strictly from user's taste (or seeded shuffle for new users)
  const baseArtistByKey = new Map<string, MusicMixCard>();
  for (const a of baseArtists) {
    baseArtistByKey.set(normalizeKey(a.title), a);
  }

  const personalArtistCards: MusicMixCard[] = profile.topArtists
    .slice(0, 8)
    .map((a) => {
      const official = baseArtistByKey.get(a.key);
      const mergedTracks = [...a.tracks];
      if (official) {
        for (const t of official.tracks) {
          if (!mergedTracks.some((x) => x.id === t.id)) {
            mergedTracks.push(t);
          }
        }
      }
      const bits: string[] = [];
      if (a.followed) bits.push('Following');
      if (a.likes > 0) bits.push(`${a.likes} liked`);
      else if (a.plays > 0) bits.push(`${a.plays} plays`);
      if (a.shares > 0) bits.push(`${a.shares} shared`);
      return {
        id: official?.id || `fav_art_${a.key.replace(/[^a-z0-9]+/g, '_')}`,
        title: official?.title || a.name,
        subtitle: bits.join(' · ') || 'Artist',
        accent: official?.accent || a.accent || '#48E58B',
        coverUrl:
          official?.coverUrl ||
          a.coverUrl ||
          mergedTracks.find((t) => t.artworkUrl)?.artworkUrl ||
          '',
        query: a.name,
        kind: 'artist' as const,
        tracks:
          mergedTracks.length > 0 ? mergedTracks.slice(0, 14) : official?.tracks || [],
      };
    })
    .filter((card) => card.tracks.length > 0);

  const fallbackArtists = seededShuffle(baseArtists, rng);

  return {
    dailyMixes: dynamicDaily.length > 0 ? dynamicDaily : shuffledBaseDaily,
    topMixes: mergedTopMixes,
    favoriteArtists:
      personalArtistCards.length > 0 ? personalArtistCards : fallbackArtists,
  };
}
