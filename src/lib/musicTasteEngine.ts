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

function loadState(): TasteState {
  if (typeof window === 'undefined') return emptyState();
  try {
    const raw = window.localStorage.getItem(TASTE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<TasteState>;
    return {
      artists: parsed.artists && typeof parsed.artists === 'object' ? parsed.artists : {},
      genres: parsed.genres && typeof parsed.genres === 'object' ? parsed.genres : {},
      followedKeys: Array.isArray(parsed.followedKeys) ? parsed.followedKeys : [],
      recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
      recentTracks: Array.isArray(parsed.recentTracks) ? parsed.recentTracks : [],
      totalSignals: Number(parsed.totalSignals) || 0,
      totalCompleted: Number(parsed.totalCompleted) || 0,
      totalSkips: Number(parsed.totalSkips) || 0,
    };
  } catch {
    return emptyState();
  }
}

function saveState(state: TasteState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TASTE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

class MusicTasteEngine {
  private state: TasteState = loadState();
  private listeners = new Set<(profile: MusicTasteProfile) => void>();

  private emit() {
    saveState(this.state);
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
    if (level === 'completed') this.state.totalCompleted += 1;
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

export function buildPersonalizedShelves(
  baseDaily: MusicMixCard[],
  baseTopMixes: MusicMixCard[],
  baseArtists: MusicMixCard[],
  allPoolTracks: MusicTrack[],
  profile: MusicTasteProfile
): {
  dailyMixes: MusicMixCard[];
  topMixes: MusicMixCard[];
  favoriteArtists: MusicMixCard[];
} {
  if (!profile.hasTasteData) {
    return {
      dailyMixes: baseDaily,
      topMixes: baseTopMixes,
      favoriteArtists: baseArtists,
    };
  }

  // 1. Personalize & rank Daily Mixes by user taste score
  const rankedDaily = [...baseDaily]
    .map((mix, idx) => ({
      mix,
      idx,
      score: matchScoreForMix(mix, profile),
    }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((entry, newIdx) => {
      const topMatch = profile.topGenres.find(
        (g) =>
          entry.mix.query.toLowerCase().includes(g.key) ||
          entry.mix.tracks.some((t) => normalizeKey(t.genre) === g.key)
      );
      return {
        ...entry.mix,
        number: String(newIdx + 1).padStart(2, '0'),
        subtitle:
          entry.score > 2 && topMatch
            ? `${topMatch.genre} · ${topMatch.sharePct}% of your vibe`
            : entry.mix.subtitle,
      };
    });

  // 2. Build personalized Top Mixes from user's top genres & artists + matched catalog mixes
  const customMixes: MusicMixCard[] = [];
  const usedTrackIds = new Set<string>();

  if (profile.recentTracks.length >= 2) {
    const rec = profile.recentTracks.slice(0, 14);
    customMixes.push({
      id: 'personal_recent',
      title: 'Jump Back In',
      subtitle: `Your ${rec.length} most recently played full songs`,
      accent: '#48E58B',
      coverUrl: rec.find((t) => t.artworkUrl)?.artworkUrl || '',
      query: 'recent',
      kind: 'mix',
      tracks: rec,
    });
  }

  for (const g of profile.topGenres.slice(0, 2)) {
    const matching = allPoolTracks.filter(
      (t) => normalizeKey(t.genre) === g.key && !usedTrackIds.has(t.id)
    );
    const artistTracks = profile.recentTracks.filter(
      (t) => normalizeKey(t.genre) === g.key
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

  const rankedBaseMixes = [...baseTopMixes]
    .map((mix, idx) => ({
      mix,
      idx,
      score: matchScoreForMix(mix, profile),
    }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((entry) => entry.mix);

  const seenMixIds = new Set(customMixes.map((m) => m.id));
  const mergedTopMixes = [
    ...customMixes,
    ...rankedBaseMixes.filter((m) => !seenMixIds.has(m.id)),
  ].slice(0, 8);

  // 3. Build REAL Favorite Artists strictly from user's taste (followed / liked / shared / played)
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
        coverUrl: official?.coverUrl || a.coverUrl || mergedTracks.find((t) => t.artworkUrl)?.artworkUrl || '',
        query: a.name,
        kind: 'artist' as const,
        tracks: mergedTracks.length > 0 ? mergedTracks.slice(0, 14) : official?.tracks || [],
      };
    })
    .filter((card) => card.tracks.length > 0);

  return {
    dailyMixes: rankedDaily,
    topMixes: mergedTopMixes,
    favoriteArtists: personalArtistCards.length > 0 ? personalArtistCards : baseArtists,
  };
}
