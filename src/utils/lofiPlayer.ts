export interface LofiStation {
  id: string;
  name: string;
  subtitle: string;
  sourceType: 'audio';
  streamUrl: string;
  fallbackStreamUrl?: string;
  bitrateLabel?: string;
  category?: string;
  externalUrl?: string;
}

export interface LofiPlayerState {
  isPlaying: boolean;
  isBlocked: boolean;
  isConnecting: boolean;
  isMuted: boolean;
  trackTitle: string;
  station: LofiStation;
  stations: LofiStation[];
  volume: number;
}

const LIVE_LOFI_STREAM_URL = 'https://stream.radiox.pro/listen/lofi/radio.mp3';
const LIVE_HIPHOP_STREAM_URL = 'https://stream.radiox.pro/listen/hiphop/radio.mp3';
const LIVE_POP_STREAM_URL = 'https://stream.radiox.pro/listen/pop/radio.mp3';
const LIVE_METAL_STREAM_URL = 'https://stream.radiox.pro/listen/metal/radio.mp3';
const LIVE_ALTERNATIVE_STREAM_URL =
  'https://stream.radiox.pro/listen/alternative/radio.mp3';

export const VOSK_LOFI_BOT_STATION: LofiStation = {
  id: 'radiox-lofi',
  name: 'LO-FI',
  subtitle: 'Chill and calm · radiox.pro',
  sourceType: 'audio',
  streamUrl: LIVE_LOFI_STREAM_URL,
  bitrateLabel: '64 KBPS',
  category: 'Chilling',
  externalUrl: 'https://radiox.pro/stations',
};

export const VOSK_HIPHOP_BOT_STATION: LofiStation = {
  id: 'radiox-hiphop',
  name: 'HIPHOP',
  subtitle: 'English · radiox.pro',
  sourceType: 'audio',
  streamUrl: LIVE_HIPHOP_STREAM_URL,
  bitrateLabel: '128 KBPS',
  category: 'English',
  externalUrl: 'https://radiox.pro/stations',
};

export const VOSK_POP_BOT_STATION: LofiStation = {
  id: 'radiox-pop',
  name: 'POP',
  subtitle: 'English · radiox.pro',
  sourceType: 'audio',
  streamUrl: LIVE_POP_STREAM_URL,
  bitrateLabel: '128 KBPS',
  category: 'English',
  externalUrl: 'https://radiox.pro/stations',
};

export const VOSK_METAL_BOT_STATION: LofiStation = {
  id: 'radiox-metal',
  name: 'METAL',
  subtitle: 'Strong and heavy · radiox.pro',
  sourceType: 'audio',
  streamUrl: LIVE_METAL_STREAM_URL,
  bitrateLabel: '128 KBPS',
  category: 'Hype',
  externalUrl: 'https://radiox.pro/stations',
};

export const VOSK_ROCK_BOT_STATION: LofiStation = {
  id: 'radiox-alternative',
  name: 'ALTERNATIVE',
  subtitle: 'English · radiox.pro',
  sourceType: 'audio',
  streamUrl: LIVE_ALTERNATIVE_STREAM_URL,
  bitrateLabel: '128 KBPS',
  category: 'English',
  externalUrl: 'https://radiox.pro/stations',
};

export const MUSIC_STATION_BY_KIND: Record<
  'lofi' | 'hiphop' | 'rock' | 'pop' | 'metal',
  LofiStation
> = {
  lofi: VOSK_LOFI_BOT_STATION,
  hiphop: VOSK_HIPHOP_BOT_STATION,
  rock: VOSK_ROCK_BOT_STATION,
  pop: VOSK_POP_BOT_STATION,
  metal: VOSK_METAL_BOT_STATION,
};

export const LOFI_STATIONS: LofiStation[] = [
  VOSK_LOFI_BOT_STATION,
  VOSK_HIPHOP_BOT_STATION,
  VOSK_POP_BOT_STATION,
  VOSK_METAL_BOT_STATION,
];

function createRadioXStation(
  shortcode: string,
  name: string,
  category: string,
  description?: string
): LofiStation {
  const detail = description?.trim() || category;
  return {
    id: `radiox-${shortcode}`,
    name,
    subtitle: `${detail} · radiox.pro`,
    sourceType: 'audio',
    streamUrl: `https://stream.radiox.pro/listen/${shortcode}/radio.mp3`,
    bitrateLabel: '64 KBPS',
    category,
    externalUrl: 'https://radiox.pro/stations',
  };
}

export const EXTRA_RADIOX_STATIONS: LofiStation[] = [
  createRadioXStation('classic', 'CLASSIC', 'Persian', 'Old and classic'),
  createRadioXStation('khaaz', 'KHAAZ', 'Persian', 'Nostalgia'),
  createRadioXStation('phonk', 'PHONK', 'Hype', 'Hype and energy'),
  createRadioXStation('sad', 'SAD', 'English', 'When you are sad'),
  createRadioXStation('vigen', 'VIGEN', 'Persian', 'NEW SONGS!'),
  createRadioXStation('ghomayshi', 'GHOMAYSHI', 'Persian', 'NEW!'),
  createRadioXStation('jazz', 'JAZZ', 'English'),
  createRadioXStation('popfa', 'POP FA', 'Persian'),
  createRadioXStation('80s', 'THE 80S', 'English'),
  createRadioXStation('dariush', 'DARIUSH', 'Persian'),
  createRadioXStation('ebi', 'EBI', 'Persian'),
  createRadioXStation('hayedeh', 'HAYEDEH', 'Persian'),
  createRadioXStation('moein', 'MOEIN', 'Persian'),
  createRadioXStation('kbn', 'KBN PICK', 'Our Choice'),
  createRadioXStation('driving', 'DRIVING', 'English'),
  createRadioXStation('night', 'NIGHT TIME', 'English'),
  createRadioXStation('rain', 'RAIN', 'Chilling'),
  createRadioXStation('country', 'COUNTRY', 'English'),
  createRadioXStation('club', 'CLUB', 'English'),
  createRadioXStation('dep', 'DEP', 'Persian'),
  createRadioXStation('dreamcore', 'DREAMCORE', 'Chilling'),
  createRadioXStation('games', 'GAMES', 'Other'),
  createRadioXStation('rapfa', 'RAP FA', 'Persian'),
  createRadioXStation('nil', 'NIL PICK', 'Our Choice'),
  createRadioXStation('popular', 'POPULAR', 'English'),
  createRadioXStation('popularfa', 'POPULAR FA', 'Our Choice'),
  createRadioXStation('zero', 'ZERO PICK', 'Our Choice'),
  createRadioXStation('remixfa', 'REMIX FA [DEMO]', 'Hype'),
  createRadioXStation('anime', 'ANIME', 'Other'),
  createRadioXStation('russian', 'RUSSIAN', 'Other'),
  createRadioXStation('shooti', 'SHOOTI', 'Other'),
  createRadioXStation('sofre_khone', 'SOFRE KHONE', 'Persian'),
  createRadioXStation('souls', 'SOULS', 'Chilling'),
  createRadioXStation('christmas', 'CHRISTMAS', 'English'),
];

const LOFI_VOLUME_STORAGE_KEY = 'voskchat_lofi_volume';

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
      isMuted: this.muted,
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
    audio.preload = 'none';
    try {
      audio.setAttribute('referrerpolicy', 'no-referrer');
    } catch {
      // Ignore unsupported attribute
    }

    audio.addEventListener('playing', () => {
      if (!this.active) return;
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
        this.playingConfirmed = true;
        this.connecting = false;
        this.blocked = false;
        this.emit();
      }
    });

    audio.addEventListener('error', () => {
      if (!this.active) return;
      this.connecting = false;
      this.playingConfirmed = false;
      this.blocked = true;
      this.bindGestureUnlock();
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
      this.playingConfirmed = true;
      this.connecting = false;
      this.blocked = false;
      this.unbindGestureUnlock();
      this.emit();
    } catch {
      if (!this.active) return;
      this.playingConfirmed = false;
      this.connecting = false;
      this.blocked = true;
      this.bindGestureUnlock();
      this.emit();
    }
  }

  private fallbackTried = false;

  private loadStationStream(station: LofiStation, useFallback = false) {
    const audio = this.ensureAudioElement();
    if (!audio) return;
    this.playingConfirmed = false;
    this.connecting = true;
    this.blocked = false;
    this.fallbackTried = useFallback;
    this.trackTitle = `${station.name} · ${station.subtitle}`;

    const targetUrl =
      useFallback && station.fallbackStreamUrl
        ? station.fallbackStreamUrl
        : station.streamUrl;

    if (audio.src !== targetUrl) {
      audio.src = targetUrl;
    }
    this.emit();
    void this.attemptPlay();
  }

  private destroyAudioElement() {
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
    const found =
      LOFI_STATIONS.find((s) => s.id === stationId) ?? VOSK_LOFI_BOT_STATION;
    const changed = this.station.id !== found.id;
    this.station = found;
    this.trackTitle = `${found.name} · ${found.subtitle}`;
    if (this.active && changed) {
      this.loadStationStream(found);
    } else {
      this.emit();
    }
  }

  stepStation(delta: 1 | -1) {
    const idx = LOFI_STATIONS.findIndex((s) => s.id === this.station.id);
    const nextIdx =
      (Math.max(0, idx) + delta + LOFI_STATIONS.length) % LOFI_STATIONS.length;
    this.selectStation(LOFI_STATIONS[nextIdx].id);
  }

  start(stationId?: string) {
    const target = stationId
      ? LOFI_STATIONS.find((s) => s.id === stationId) ?? VOSK_LOFI_BOT_STATION
      : this.station;
    const changed = this.station.id !== target.id;
    this.station = target;
    this.trackTitle = `${target.name} · ${target.subtitle}`;

    if (this.active && !changed) return;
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
    if (!this.fallbackTried && this.station.fallbackStreamUrl && audio.error) {
      this.loadStationStream(this.station, true);
      return;
    }
    this.connecting = true;
    this.blocked = false;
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
