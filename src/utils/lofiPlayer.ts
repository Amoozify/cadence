export interface LofiStation {
  id: string;
  name: string;
  subtitle: string;
  sourceType: 'audio';
  streamUrl: string;
  fallbackStreamUrl?: string;
  bitrateLabel?: string;
  externalUrl?: string;
}

export interface LofiPlayerState {
  isPlaying: boolean;
  isBlocked: boolean;
  isConnecting: boolean;
  trackTitle: string;
  station: LofiStation;
  stations: LofiStation[];
  volume: number;
}

const FALLBACK_RADIO_STREAM_URL = 'https://stream.zeno.fm/0r0xa792kwzuv';

const LOFI_GENRE_DEFS: Array<{ id: string; name: string; subtitle: string }> = [
  { id: 'lofi-hip-hop', name: 'Lofi Hip Hop', subtitle: 'Classic 24/7 Chill Beats' },
  { id: 'chillhop', name: 'Chillhop', subtitle: 'Warm Groove & Jazzy Drums' },
  { id: 'jazzhop', name: 'Jazzhop', subtitle: 'Smooth Brass & Dusty Vinyl' },
  { id: 'bossa-lofi', name: 'Bossa Lofi', subtitle: 'Acoustic Bossa Nova Chill' },
  { id: 'study-beats', name: 'Study Beats', subtitle: 'Steady Rhythm for Studying' },
  { id: 'reading-lofi', name: 'Reading Lofi', subtitle: 'Quiet & Gentle Ambience' },
  { id: 'sleep-lofi', name: 'Sleep Lofi', subtitle: 'Soft Slow-Tempo Night Beats' },
  { id: 'relax-lofi', name: 'Relax Lofi', subtitle: 'Unwind & Decompress Radio' },
  { id: 'piano-lofi', name: 'Piano Lofi', subtitle: 'Mellow Felt Piano & Vinyl' },
  { id: 'rainy-lofi', name: 'Rainy Lofi', subtitle: 'Raindrops & Cozy Chords' },
  { id: 'night-lofi', name: 'Night Lofi', subtitle: 'Late Night City Drive Vibes' },
  { id: 'cozy-lofi', name: 'Cozy Lofi', subtitle: 'Warm Fireplace Chillhop' },
  { id: 'sad-lofi', name: 'Sad Lofi', subtitle: 'Melancholic & Emotional Beats' },
  { id: 'morning-lofi', name: 'Morning Lofi', subtitle: 'Fresh Sunrise Acoustic Beats' },
  { id: 'meditation-lofi', name: 'Meditation Lofi', subtitle: 'Mindful Ambient Soundscapes' },
  { id: 'focus-lofi', name: 'Focus Lofi', subtitle: 'Deep Work Instrumental Flow' },
  { id: 'anime-lofi', name: 'Anime Lofi', subtitle: 'Nostalgic Anime Chill Edits' },
  { id: 'japanese-lofi', name: 'Japanese Lofi', subtitle: 'Tokyo Night & Shamisen Chill' },
  { id: 'oldschool-lofi', name: 'Oldschool Lofi', subtitle: '90s Boom Bap Cassette Vibes' },
  { id: 'vaporwave-lofi', name: 'Vaporwave Lofi', subtitle: 'Dreamy Retro Tape Echoes' },
  { id: 'coffee-lofi', name: 'Coffee Lofi', subtitle: 'Cafe Espresso & Rainy Glass' },
  { id: 'work-lofi', name: 'Work Lofi', subtitle: 'Productive Background Mix' },
  { id: 'dream-lofi', name: 'Dream Lofi', subtitle: 'Ethereal Floating Synths' },
  { id: 'gaming-lofi', name: 'Gaming Lofi', subtitle: 'Retro Console Chill Mix' },
  { id: 'synthwave', name: 'Synthwave', subtitle: 'Outrun Neon & Analog Bass' },
  { id: 'winter-lofi', name: 'Winter Lofi', subtitle: 'Snowy Cabin Chill Beats' },
  { id: 'newyear-lofi', name: 'New Year Lofi', subtitle: 'Midnight Celebration Chill' },
  { id: 'christmas-lofi', name: 'Christmas Lofi', subtitle: 'Festive Fireplace Lofi Mix' },
];

export const LOFI_STATIONS: LofiStation[] = LOFI_GENRE_DEFS.map((g) => ({
  id: g.id,
  name: g.name,
  subtitle: g.subtitle,
  sourceType: 'audio',
  streamUrl: `https://lofiradio24.com/static/audio/${g.id}.mp3`,
  fallbackStreamUrl: FALLBACK_RADIO_STREAM_URL,
  bitrateLabel: '24/7 RADIO',
  externalUrl: `https://lofiradio24.com/radio/${g.id}`,
}));

export const VOSK_LOFI_BOT_STATION: LofiStation = LOFI_STATIONS[0];

const LOFI_VOLUME_STORAGE_KEY = 'voskchat_lofi_volume';
const LOFI_STATION_STORAGE_KEY = 'voskchat_lofi_station_id';

class LofiMusicEngine {
  private audioEl: HTMLAudioElement | null = null;
  private active = false;
  private blocked = false;
  private connecting = false;
  private playingConfirmed = false;
  private muted = false;
  private volume = 0.6;
  private station: LofiStation = VOSK_LOFI_BOT_STATION;
  private trackTitle = `${VOSK_LOFI_BOT_STATION.name} · ${VOSK_LOFI_BOT_STATION.subtitle}`;
  private usedFallbackForCurrentTrack = false;
  private stallWatchdogTimer: number | null = null;

  private listeners = new Set<(state: LofiPlayerState) => void>();
  private gestureUnlockBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedVol = window.localStorage.getItem(LOFI_VOLUME_STORAGE_KEY);
        if (savedVol !== null) {
          const parsed = Number(savedVol);
          if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
            this.volume = parsed;
          }
        }
        const savedStationId = window.localStorage.getItem(
          LOFI_STATION_STORAGE_KEY
        );
        if (savedStationId) {
          const found = LOFI_STATIONS.find((s) => s.id === savedStationId);
          if (found) {
            this.station = found;
            this.trackTitle = `${found.name} · ${found.subtitle}`;
          }
        }
      } catch {
        // Ignore storage read issues
      }
    }
  }

  private emit() {
    const state = this.getState();
    this.listeners.forEach((cb) => cb(state));
  }

  getState(): LofiPlayerState {
    return {
      isPlaying: this.active && this.playingConfirmed && !this.blocked && !this.muted,
      isBlocked: this.active && this.blocked,
      isConnecting: this.active && this.connecting,
      trackTitle: this.trackTitle,
      station: this.station,
      stations: LOFI_STATIONS,
      volume: this.volume,
    };
  }

  subscribe(cb: (state: LofiPlayerState) => void): () => void {
    this.listeners.add(cb);
    cb(this.getState());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private clearStallWatchdog() {
    if (this.stallWatchdogTimer !== null) {
      window.clearTimeout(this.stallWatchdogTimer);
      this.stallWatchdogTimer = null;
    }
  }

  private armStallWatchdog() {
    if (typeof window === 'undefined') return;
    this.clearStallWatchdog();
    this.stallWatchdogTimer = window.setTimeout(() => {
      if (!this.active || this.playingConfirmed || this.blocked) return;
      this.switchToFallbackStream();
    }, 5500);
  }

  private switchToFallbackStream() {
    if (!this.active) return;
    const audio = this.audioEl;
    if (
      !audio ||
      this.usedFallbackForCurrentTrack ||
      !this.station.fallbackStreamUrl ||
      audio.src === this.station.fallbackStreamUrl
    ) {
      return;
    }
    this.usedFallbackForCurrentTrack = true;
    this.clearStallWatchdog();
    audio.src = this.station.fallbackStreamUrl;
    audio.load();
    void this.attemptPlay();
  }

  private handleGestureUnlock = () => {
    if (!this.active) return;
    this.resume();
  };

  private bindGestureUnlock() {
    if (typeof window === 'undefined' || this.gestureUnlockBound) return;
    window.addEventListener('pointerdown', this.handleGestureUnlock, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', this.handleGestureUnlock, {
      capture: true,
      passive: true,
    });
    this.gestureUnlockBound = true;
  }

  private unbindGestureUnlock() {
    if (typeof window === 'undefined' || !this.gestureUnlockBound) return;
    window.removeEventListener('pointerdown', this.handleGestureUnlock, {
      capture: true,
    });
    window.removeEventListener('keydown', this.handleGestureUnlock, {
      capture: true,
    });
    this.gestureUnlockBound = false;
  }

  private applyAudioSettings() {
    if (!this.audioEl) return;
    this.audioEl.volume = this.volume;
    this.audioEl.muted = this.muted;
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (this.audioEl) return this.audioEl;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    try {
      audio.setAttribute('referrerpolicy', 'no-referrer');
    } catch {
      // Ignore unsupported attribute
    }

    audio.addEventListener('playing', () => {
      if (!this.active) return;
      this.clearStallWatchdog();
      this.playingConfirmed = true;
      this.connecting = false;
      this.blocked = false;
      this.unbindGestureUnlock();
      this.emit();
    });

    audio.addEventListener('waiting', () => {
      if (!this.active) return;
      this.connecting = true;
      this.emit();
    });

    audio.addEventListener('canplay', () => {
      if (!this.active) return;
      if (!audio.paused) {
        this.clearStallWatchdog();
        this.playingConfirmed = true;
        this.connecting = false;
        this.blocked = false;
        this.emit();
      }
    });

    audio.addEventListener('error', () => {
      if (!this.active) return;
      if (
        !this.usedFallbackForCurrentTrack &&
        this.station.fallbackStreamUrl &&
        audio.src !== this.station.fallbackStreamUrl
      ) {
        this.switchToFallbackStream();
        return;
      }
      this.clearStallWatchdog();
      this.connecting = false;
      this.playingConfirmed = false;
      this.blocked = true;
      this.emit();
    });

    this.audioEl = audio;
    return audio;
  }

  private async attemptPlay() {
    const audio = this.audioEl;
    if (!audio || !this.active) return;
    this.applyAudioSettings();
    try {
      await audio.play();
      if (!this.active) return;
      this.clearStallWatchdog();
      this.playingConfirmed = true;
      this.connecting = false;
      this.blocked = false;
      this.unbindGestureUnlock();
      this.emit();
    } catch (err) {
      if (!this.active) return;
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError') {
        this.clearStallWatchdog();
        this.playingConfirmed = false;
        this.connecting = false;
        this.blocked = true;
        this.bindGestureUnlock();
        this.emit();
        return;
      }
      if (!this.usedFallbackForCurrentTrack && this.station.fallbackStreamUrl) {
        this.switchToFallbackStream();
        return;
      }
      this.clearStallWatchdog();
      this.playingConfirmed = false;
      this.connecting = false;
      this.blocked = true;
      this.bindGestureUnlock();
      this.emit();
    }
  }

  private loadStationStream(station: LofiStation) {
    const audio = this.ensureAudioElement();
    if (!audio) return;
    this.usedFallbackForCurrentTrack = false;
    this.playingConfirmed = false;
    this.connecting = true;
    this.blocked = false;
    this.trackTitle = `${station.name} · ${station.subtitle}`;

    if (audio.src !== station.streamUrl) {
      audio.src = station.streamUrl;
      audio.load();
    }
    this.armStallWatchdog();
    this.emit();
    void this.attemptPlay();
  }

  private destroyAudioElement() {
    this.clearStallWatchdog();
    if (!this.audioEl) return;
    try {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    } catch {
      // Ignore cleanup errors
    }
    this.audioEl = null;
  }

  selectStation(stationId: string) {
    const found = LOFI_STATIONS.find((s) => s.id === stationId);
    if (!found) return;
    this.station = found;
    this.trackTitle = `${found.name} · ${found.subtitle}`;
    try {
      window.localStorage.setItem(LOFI_STATION_STORAGE_KEY, found.id);
    } catch {
      // Ignore storage errors
    }
    if (this.active) {
      this.loadStationStream(found);
    } else {
      this.emit();
    }
  }

  stepStation(delta: 1 | -1) {
    const idx = LOFI_STATIONS.findIndex((s) => s.id === this.station.id);
    const currentIdx = idx >= 0 ? idx : 0;
    const nextIdx =
      (currentIdx + delta + LOFI_STATIONS.length) % LOFI_STATIONS.length;
    this.selectStation(LOFI_STATIONS[nextIdx].id);
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.loadStationStream(this.station);
  }

  resume() {
    if (!this.active) return;
    const audio = this.ensureAudioElement();
    if (!audio || !audio.src) {
      this.loadStationStream(this.station);
      return;
    }
    this.connecting = true;
    this.blocked = false;
    this.armStallWatchdog();
    this.emit();
    void this.attemptPlay();
  }

  stop() {
    this.active = false;
    this.blocked = false;
    this.connecting = false;
    this.playingConfirmed = false;
    this.trackTitle = `${this.station.name} · ${this.station.subtitle}`;
    this.unbindGestureUnlock();
    this.destroyAudioElement();
    this.emit();
  }

  setMuted(nextMuted: boolean) {
    this.muted = nextMuted;
    if (this.active) {
      this.applyAudioSettings();
    }
    this.emit();
  }

  setVolume(nextVol: number) {
    const clamped = Math.max(0, Math.min(1, nextVol));
    this.volume = clamped;
    try {
      window.localStorage.setItem(LOFI_VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
    if (this.active) {
      this.applyAudioSettings();
    }
    this.emit();
  }
}

export const lofiPlayer = new LofiMusicEngine();
