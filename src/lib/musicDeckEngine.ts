import {
  EXTRA_RADIOX_STATIONS,
  LOFI_STATIONS,
  VOSK_ROCK_BOT_STATION,
  LofiStation,
} from '../utils/lofiPlayer';
import { musicTasteEngine } from './musicTasteEngine';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  artworkUrl: string;
  streamUrl: string;
  source: 'audius' | 'itunes' | 'radio';
  isPreview?: boolean;
  isLive?: boolean;
  plays?: number;
  album?: string;
  externalUrl?: string;
}

export interface MusicPlaylist {
  id: string;
  name: string;
  accent: string;
  tracks: MusicTrack[];
  createdAtMs: number;
}

export type RepeatMode = 'off' | 'all' | 'one';

export interface MusicDeckSnapshot {
  currentTrack: MusicTrack | null;
  queue: MusicTrack[];
  queueIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  likedTracks: MusicTrack[];
  playlists: MusicPlaylist[];
}

const LIKED_KEY = 'voskchat_music_liked_v1';
const PLAYLISTS_KEY = 'voskchat_music_playlists_v1';
const VOLUME_KEY = 'voskchat_music_volume_v2';

export const PLAYLIST_ACCENTS = [
  '#4B55F6',
  '#48E58B',
  '#FF6B9E',
  '#FF9F68',
  '#FDE047',
  '#38BDF8',
  '#C084FC',
];

function stationToTrack(station: LofiStation, genre: string): MusicTrack {
  return {
    id: `radio_${station.id}`,
    title: `${station.name} Radio`,
    artist: station.subtitle,
    genre,
    durationSec: 0,
    artworkUrl: '',
    streamUrl: station.streamUrl,
    source: 'radio',
    isLive: true,
    isPreview: false,
    externalUrl: station.externalUrl,
  };
}

function buildRadioDeckTracks(): MusicTrack[] {
  const seen = new Set<string>();
  const combined: LofiStation[] = [
    ...LOFI_STATIONS,
    VOSK_ROCK_BOT_STATION,
    ...EXTRA_RADIOX_STATIONS,
  ];
  const out: MusicTrack[] = [];
  for (const s of combined) {
    const key = s.streamUrl.toLowerCase();
    if (seen.has(s.id) || seen.has(key)) continue;
    seen.add(s.id);
    seen.add(key);
    out.push(stationToTrack(s, s.category || s.name));
  }
  return out;
}

export const RADIO_DECK_TRACKS: MusicTrack[] = buildRadioDeckTracks();

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

class MusicDeckEngine {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<(snap: MusicDeckSnapshot) => void>();

  private currentTrack: MusicTrack | null = null;
  private queue: MusicTrack[] = [];
  private queueIndex = -1;
  private isPlaying = false;
  private isLoading = false;
  private error: string | null = null;
  private currentTime = 0;
  private duration = 0;
  private volume = 1;
  private isMuted = false;
  private shuffle = false;
  private repeat: RepeatMode = 'off';
  private likedTracks: MusicTrack[] = [];
  private playlists: MusicPlaylist[] = [];
  private engagedBonusTrackId: string | null = null;
  private completedBonusTrackId: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const rawVol = window.localStorage.getItem(VOLUME_KEY);
      if (rawVol !== null && rawVol.trim() !== '') {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol > 0 && savedVol <= 1) {
          this.volume = savedVol;
        }
      }
      const likes = loadJson<MusicTrack[]>(LIKED_KEY, []);
      this.likedTracks = Array.isArray(likes) ? likes.slice(0, 300) : [];
      const lists = loadJson<MusicPlaylist[]>(PLAYLISTS_KEY, []);
      this.playlists = Array.isArray(lists) ? lists.slice(0, 40) : [];
    }
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  getSnapshot(): MusicDeckSnapshot {
    return {
      currentTrack: this.currentTrack,
      queue: this.queue,
      queueIndex: this.queueIndex,
      isPlaying: this.isPlaying,
      isLoading: this.isLoading,
      error: this.error,
      currentTime: this.currentTime,
      duration: this.duration,
      volume: this.volume,
      isMuted: this.isMuted,
      shuffle: this.shuffle,
      repeat: this.repeat,
      likedTracks: this.likedTracks,
      playlists: this.playlists,
    };
  }

  subscribe(cb: (snap: MusicDeckSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (this.audio) return this.audio;

    const el = new Audio();
    el.preload = 'auto';
    el.volume = this.volume;
    el.muted = this.isMuted;

    el.addEventListener('playing', () => {
      this.isPlaying = true;
      this.isLoading = false;
      this.error = null;
      this.syncMediaSession();
      this.emit();
    });

    el.addEventListener('pause', () => {
      this.isPlaying = false;
      this.isLoading = false;
      this.emit();
    });

    el.addEventListener('waiting', () => {
      this.isLoading = true;
      this.emit();
    });

    el.addEventListener('canplay', () => {
      this.isLoading = false;
      this.emit();
    });

    el.addEventListener('timeupdate', () => {
      this.currentTime = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.duration = el.duration;
      }
      if (this.currentTrack && !this.currentTrack.isLive) {
        if (
          this.currentTime >= 20 &&
          this.engagedBonusTrackId !== this.currentTrack.id
        ) {
          this.engagedBonusTrackId = this.currentTrack.id;
          musicTasteEngine.recordListenBonus(this.currentTrack, 'engaged');
        }
        const dur = this.duration || this.currentTrack.durationSec || 0;
        if (
          dur > 0 &&
          (this.currentTime / dur >= 0.65 || this.currentTime >= 90) &&
          this.completedBonusTrackId !== this.currentTrack.id
        ) {
          this.completedBonusTrackId = this.currentTrack.id;
          musicTasteEngine.recordListenBonus(this.currentTrack, 'completed');
        }
      }
      this.emit();
    });

    el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.duration = el.duration;
      } else if (this.currentTrack && this.currentTrack.durationSec > 0) {
        this.duration = this.currentTrack.durationSec;
      }
      this.emit();
    });

    el.addEventListener('ended', () => {
      this.handleTrackEnded();
    });

    el.addEventListener('error', () => {
      this.isPlaying = false;
      this.isLoading = false;
      this.error = 'Could not stream this track. Try skipping to the next one.';
      this.emit();
    });

    this.audio = el;
    return el;
  }

  private syncMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!this.currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: this.currentTrack.title,
        artist: this.currentTrack.artist,
        album: this.currentTrack.album || 'Voskchat Music Player',
        artwork: this.currentTrack.artworkUrl
          ? [{ src: this.currentTrack.artworkUrl, sizes: '480x480', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', () => this.togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
    } catch {
      // Ignore unsupported MediaSession actions
    }
  }

  private handleTrackEnded() {
    if (this.currentTrack?.isLive) return;
    if (this.repeat === 'one' && this.audio) {
      this.audio.currentTime = 0;
      void this.audio.play().catch(() => {});
      return;
    }
    this.next(true);
  }

  private loadAndPlay(track: MusicTrack) {
    if (
      this.currentTrack &&
      !this.currentTrack.isLive &&
      this.currentTrack.id !== track.id &&
      this.currentTime > 0 &&
      this.currentTime < 10
    ) {
      musicTasteEngine.recordSkip(this.currentTrack);
    }
    const el = this.ensureAudio();
    this.currentTrack = track;
    this.currentTime = 0;
    this.engagedBonusTrackId = null;
    this.completedBonusTrackId = null;
    this.duration = track.isLive ? 0 : track.durationSec || 0;
    this.error = null;
    this.isLoading = true;
    this.isPlaying = false;
    musicTasteEngine.recordPlayStart(track);
    this.emit();

    if (!el) return;
    el.src = track.streamUrl;
    el.volume = this.volume;
    el.muted = this.isMuted;
    el.currentTime = 0;
    el.play()
      .then(() => {
        this.isPlaying = true;
        this.isLoading = false;
        this.error = null;
        this.syncMediaSession();
        this.emit();
      })
      .catch(() => {
        this.isPlaying = false;
        this.isLoading = false;
        this.error = 'Playback blocked by browser. Press Play again.';
        this.emit();
      });
  }

  playTrack(track: MusicTrack, contextList?: MusicTrack[]) {
    if (contextList && contextList.length > 0) {
      this.queue = [...contextList];
      const idx = this.queue.findIndex((t) => t.id === track.id);
      this.queueIndex = idx >= 0 ? idx : 0;
      if (idx < 0) {
        this.queue.unshift(track);
      }
    } else if (this.currentTrack?.id === track.id) {
      this.togglePlay();
      return;
    } else {
      const existingIdx = this.queue.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        this.queueIndex = existingIdx;
      } else {
        this.queue = [...this.queue, track];
        this.queueIndex = this.queue.length - 1;
      }
    }
    this.loadAndPlay(track);
  }

  addToQueue(track: MusicTrack) {
    if (this.queue.some((t) => t.id === track.id)) return;
    this.queue = [...this.queue, track];
    if (!this.currentTrack) {
      this.queueIndex = 0;
      this.currentTrack = track;
    }
    this.emit();
  }

  removeFromQueue(trackId: string) {
    const idx = this.queue.findIndex((t) => t.id === trackId);
    if (idx < 0) return;
    const nextQueue = this.queue.filter((t) => t.id !== trackId);
    this.queue = nextQueue;
    if (idx < this.queueIndex) {
      this.queueIndex -= 1;
    } else if (idx === this.queueIndex) {
      this.queueIndex = Math.min(idx, nextQueue.length - 1);
    }
    this.emit();
  }

  clearQueue() {
    if (this.currentTrack) {
      this.queue = [this.currentTrack];
      this.queueIndex = 0;
    } else {
      this.queue = [];
      this.queueIndex = -1;
    }
    this.emit();
  }

  togglePlay() {
    if (!this.currentTrack) {
      if (this.queue.length > 0) {
        this.queueIndex = 0;
        this.loadAndPlay(this.queue[0]);
      }
      return;
    }
    const el = this.ensureAudio();
    if (!el) return;
    if (!el.src) {
      this.loadAndPlay(this.currentTrack);
      return;
    }
    if (el.paused) {
      this.isLoading = true;
      this.error = null;
      this.emit();
      el.play().catch(() => {
        this.isLoading = false;
        this.isPlaying = false;
        this.error = 'Playback could not start. Press Play to retry.';
        this.emit();
      });
    } else {
      el.pause();
    }
  }

  pause() {
    this.audio?.pause();
  }

  stop() {
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.removeAttribute('src');
        this.audio.load();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.isPlaying = false;
    this.isLoading = false;
    this.currentTime = 0;
    this.error = null;
    this.emit();
  }

  next(fromEnded = false) {
    if (this.queue.length === 0) return;
    if (this.shuffle && this.queue.length > 1) {
      let nextIdx = this.queueIndex;
      for (let attempt = 0; attempt < 6 && nextIdx === this.queueIndex; attempt += 1) {
        nextIdx = Math.floor(Math.random() * this.queue.length);
      }
      this.queueIndex = nextIdx;
      this.loadAndPlay(this.queue[this.queueIndex]);
      return;
    }
    const nextIdx = this.queueIndex + 1;
    if (nextIdx < this.queue.length) {
      this.queueIndex = nextIdx;
      this.loadAndPlay(this.queue[this.queueIndex]);
      return;
    }
    if (this.repeat === 'all' || !fromEnded) {
      this.queueIndex = 0;
      this.loadAndPlay(this.queue[0]);
      return;
    }
    this.isPlaying = false;
    this.currentTime = 0;
    this.emit();
  }

  prev() {
    if (this.queue.length === 0) return;
    if (this.currentTime > 4 && this.audio && !this.currentTrack?.isLive) {
      this.audio.currentTime = 0;
      this.currentTime = 0;
      this.emit();
      return;
    }
    const prevIdx =
      this.queueIndex <= 0 ? this.queue.length - 1 : this.queueIndex - 1;
    this.queueIndex = prevIdx;
    this.loadAndPlay(this.queue[this.queueIndex]);
  }

  seek(seconds: number) {
    if (!this.audio || !this.currentTrack || this.currentTrack.isLive) return;
    const maxDur = Number.isFinite(this.duration) && this.duration > 0 ? this.duration : 0;
    if (maxDur <= 0) return;
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    try {
      this.audio.currentTime = clamped;
      this.currentTime = clamped;
      this.emit();
    } catch {
      // Ignore seek error before metadata loads
    }
  }

  setVolume(vol: number) {
    const clamped = Math.max(0, Math.min(1, vol));
    this.volume = clamped;
    if (clamped > 0 && this.isMuted) {
      this.isMuted = false;
    }
    if (this.audio) {
      this.audio.volume = clamped;
      this.audio.muted = this.isMuted;
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOLUME_KEY, String(clamped));
      } catch {
        // Ignore storage error
      }
    }
    this.emit();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.audio) {
      this.audio.muted = this.isMuted;
    }
    this.emit();
  }

  toggleShuffle() {
    this.shuffle = !this.shuffle;
    this.emit();
  }

  cycleRepeat() {
    this.repeat =
      this.repeat === 'off' ? 'all' : this.repeat === 'all' ? 'one' : 'off';
    this.emit();
  }

  setRepeat(mode: RepeatMode) {
    this.repeat = mode;
    this.emit();
  }

  toggleLike(track: MusicTrack) {
    const exists = this.likedTracks.some((t) => t.id === track.id);
    this.likedTracks = exists
      ? this.likedTracks.filter((t) => t.id !== track.id)
      : [track, ...this.likedTracks].slice(0, 300);
    saveJson(LIKED_KEY, this.likedTracks);
    musicTasteEngine.recordLike(track, !exists);
    this.emit();
  }

  createPlaylist(name: string, accent?: string): MusicPlaylist | null {
    const trimmed = name.trim().slice(0, 42);
    if (!trimmed) return null;
    const next: MusicPlaylist = {
      id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      accent:
        accent ||
        PLAYLIST_ACCENTS[this.playlists.length % PLAYLIST_ACCENTS.length],
      tracks: [],
      createdAtMs: Date.now(),
    };
    this.playlists = [next, ...this.playlists].slice(0, 40);
    saveJson(PLAYLISTS_KEY, this.playlists);
    this.emit();
    return next;
  }

  deletePlaylist(playlistId: string) {
    this.playlists = this.playlists.filter((p) => p.id !== playlistId);
    saveJson(PLAYLISTS_KEY, this.playlists);
    this.emit();
  }

  toggleTrackInPlaylist(playlistId: string, track: MusicTrack) {
    let added = false;
    this.playlists = this.playlists.map((p) => {
      if (p.id !== playlistId) return p;
      const exists = p.tracks.some((t) => t.id === track.id);
      if (!exists) added = true;
      return {
        ...p,
        tracks: exists
          ? p.tracks.filter((t) => t.id !== track.id)
          : [...p.tracks, track],
      };
    });
    if (added) {
      musicTasteEngine.recordPlaylistAdd(track);
    }
    saveJson(PLAYLISTS_KEY, this.playlists);
    this.emit();
  }
}

export const musicDeckEngine = new MusicDeckEngine();

export async function fetchMusicCatalog(opts: {
  mode: 'trending' | 'search';
  genre?: string;
  query?: string;
  limit?: number;
  fullOnly?: boolean;
}): Promise<MusicTrack[]> {
  const params = new URLSearchParams();
  params.set('mode', opts.mode);
  if (opts.genre) params.set('genre', opts.genre);
  if (opts.query) params.set('q', opts.query);
  if (opts.fullOnly) params.set('full', '1');
  params.set('limit', String(opts.limit ?? 24));

  try {
    const resp = await fetch(`/api/music?${params.toString()}`);
    if (resp.ok) {
      const payload = (await resp.json()) as { tracks?: MusicTrack[] };
      if (Array.isArray(payload.tracks) && payload.tracks.length > 0) {
        return payload.tracks;
      }
    }
  } catch {
    // Fall back to direct CORS Audius request below
  }

  // Direct browser fallback to Audius public CORS API
  const url =
    opts.mode === 'search' && opts.query?.trim()
      ? `https://api.audius.co/v1/tracks/search?app_name=voskchat&query=${encodeURIComponent(
          opts.query.trim()
        )}&limit=${opts.limit ?? 24}`
      : `https://api.audius.co/v1/tracks/trending?app_name=voskchat&limit=${
          opts.limit ?? 24
        }${
          opts.genre && opts.genre.toLowerCase() !== 'all'
            ? `&genre=${encodeURIComponent(opts.genre)}`
            : ''
        }`;

  const direct = await fetch(url);
  if (!direct.ok) return [];
  const json = (await direct.json()) as {
    data?: Array<{
      id?: string;
      title?: string;
      genre?: string;
      duration?: number;
      play_count?: number;
      is_stream_gated?: boolean;
      artwork?: { '480x480'?: string; '150x150'?: string };
      user?: { name?: string; handle?: string };
    }>;
  };
  if (!Array.isArray(json.data)) return [];
  return json.data
    .filter((r) => r.id && r.title && !r.is_stream_gated)
    .map((r) => ({
      id: `audius_${r.id}`,
      title: String(r.title).trim(),
      artist: r.user?.name?.trim() || r.user?.handle?.trim() || 'Artist',
      genre: r.genre?.trim() || 'Music',
      durationSec: Math.max(0, Math.round(Number(r.duration) || 0)),
      artworkUrl: r.artwork?.['480x480'] || r.artwork?.['150x150'] || '',
      streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(
        String(r.id)
      )}/stream?app_name=voskchat`,
      source: 'audius' as const,
      isPreview: false,
      isLive: false,
      plays: Number(r.play_count) || 0,
    }));
}

export interface MusicMixCard {
  id: string;
  title: string;
  number?: string;
  subtitle: string;
  accent: string;
  coverUrl: string;
  query: string;
  kind: 'daily' | 'mix' | 'artist';
  tracks: MusicTrack[];
}

export interface MusicHomeData {
  dailyMixes: MusicMixCard[];
  topMixes: MusicMixCard[];
  favoriteArtists: MusicMixCard[];
  trendingTracks: MusicTrack[];
}

export async function fetchMusicHome(): Promise<MusicHomeData | null> {
  try {
    const resp = await fetch('/api/music?mode=home');
    if (resp.ok) {
      const payload = (await resp.json()) as MusicHomeData;
      if (
        payload &&
        Array.isArray(payload.dailyMixes) &&
        Array.isArray(payload.topMixes) &&
        Array.isArray(payload.favoriteArtists)
      ) {
        return payload;
      }
    }
  } catch {
    // Return null so caller falls back gracefully
  }
  return null;
}

export interface MusicDailyData {
  cycleId: number;
  cycleHours: number;
  generatedAtMs: number;
  refreshesAtMs: number;
  mixes: MusicMixCard[];
  tracks: MusicTrack[];
}

export async function fetchMusicDaily(): Promise<MusicDailyData | null> {
  try {
    const resp = await fetch('/api/music?mode=daily');
    if (resp.ok) {
      const payload = (await resp.json()) as MusicDailyData;
      if (
        payload &&
        Array.isArray(payload.mixes) &&
        Array.isArray(payload.tracks)
      ) {
        return payload;
      }
    }
  } catch {
    // Return null so caller falls back gracefully
  }
  return null;
}

export function formatCountdownTo(targetMs: number, nowMs: number = Date.now()): string {
  const diff = Math.max(0, targetMs - nowMs);
  const totalMins = Math.floor(diff / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return `${days}d ${remH}h ${mins}m`;
  }
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

export async function fetchRandomMusicTracks(opts?: {
  excludeIds?: string[];
  limit?: number;
  seed?: number;
}): Promise<MusicTrack[]> {
  const params = new URLSearchParams();
  params.set('mode', 'random');
  params.set('limit', String(opts?.limit ?? 16));
  params.set('seed', String(opts?.seed ?? Date.now()));
  if (opts?.excludeIds?.length) {
    params.set('exclude', opts.excludeIds.slice(-80).join(','));
  }
  try {
    const resp = await fetch(`/api/music?${params.toString()}`);
    if (resp.ok) {
      const payload = (await resp.json()) as { tracks?: MusicTrack[] };
      if (Array.isArray(payload.tracks)) {
        return payload.tracks;
      }
    }
  } catch {
    // Graceful fallback
  }
  return [];
}

export function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
