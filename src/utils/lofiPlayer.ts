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
  isMuted: boolean;
  trackTitle: string;
  station: LofiStation;
  stations: LofiStation[];
  volume: number;
}

const LIVE_RADIO_STREAM_URL = 'https://stream.zeno.fm/0r0xa792kwzuv';
const LIVE_HIPHOP_STREAM_URL = 'https://bigrradio.cdnstream1.com/5105_128';
const LIVE_HIPHOP_FALLBACK_URL = 'https://zenoplay.zenomedia.com/s/FFPn0l';
const LIVE_ROCK_STREAM_URL = 'https://listen.181fm.com/181-hardrock_128k.mp3';
const LIVE_ROCK_FALLBACK_URL = 'https://ice6.somafm.com/seventies-320-mp3';
const LIVE_POP_STREAM_URL = 'https://listen.181fm.com/181-themix_128k.mp3';
const LIVE_POP_FALLBACK_URL = 'https://ice6.somafm.com/poptron-128-mp3';
const LIVE_METAL_STREAM_URL = 'https://bigrradio.cdnstream1.com/5146_128';
const LIVE_METAL_FALLBACK_URL = 'https://ais-edge81-bigr-dal03.cdnstream.com/5257_128';

export const VOSK_LOFI_BOT_STATION: LofiStation = {
  id: 'live-lofi-radio',
  name: 'Play live radio',
  subtitle: 'lofiradio24.com · 24/7 Live Stream',
  sourceType: 'audio',
  streamUrl: LIVE_RADIO_STREAM_URL,
  bitrateLabel: '24/7 LIVE',
  externalUrl: 'https://lofiradio24.com/',
};

export const VOSK_HIPHOP_BOT_STATION: LofiStation = {
  id: 'live-hiphop-2000fm',
  name: '2000 FM - RnB & Hip-Hop',
  subtitle: 'United States of America · worldradio24.com',
  sourceType: 'audio',
  streamUrl: LIVE_HIPHOP_STREAM_URL,
  fallbackStreamUrl: LIVE_HIPHOP_FALLBACK_URL,
  bitrateLabel: '128 KBPS',
  externalUrl: 'https://worldradio24.com/united-states/',
};

export const VOSK_ROCK_BOT_STATION: LofiStation = {
  id: 'live-rock-181fm',
  name: '181.FM - The Rock! (HardRock)',
  subtitle: 'United States of America · worldradio24.com',
  sourceType: 'audio',
  streamUrl: LIVE_ROCK_STREAM_URL,
  fallbackStreamUrl: LIVE_ROCK_FALLBACK_URL,
  bitrateLabel: '128 KBPS',
  externalUrl: 'https://worldradio24.com/united-states/',
};

export const VOSK_POP_BOT_STATION: LofiStation = {
  id: 'live-pop-181fm',
  name: '181.FM - The Mix (Pop Hits)',
  subtitle: 'United States of America · worldradio24.com',
  sourceType: 'audio',
  streamUrl: LIVE_POP_STREAM_URL,
  fallbackStreamUrl: LIVE_POP_FALLBACK_URL,
  bitrateLabel: '128 KBPS',
  externalUrl: 'https://worldradio24.com/united-states/',
};

export const VOSK_METAL_BOT_STATION: LofiStation = {
  id: 'live-metal-bestnetradio',
  name: '80s Metal FM - BESTNETRADiO',
  subtitle: 'United States of America · worldradio24.com',
  sourceType: 'audio',
  streamUrl: LIVE_METAL_STREAM_URL,
  fallbackStreamUrl: LIVE_METAL_FALLBACK_URL,
  bitrateLabel: '128 KBPS',
  externalUrl: 'https://worldradio24.com/united-states/',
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
  VOSK_ROCK_BOT_STATION,
  VOSK_POP_BOT_STATION,
  VOSK_METAL_BOT_STATION,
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
