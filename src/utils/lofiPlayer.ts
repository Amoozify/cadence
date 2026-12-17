export interface LofiStation {
  id: string;
  name: string;
  subtitle: string;
  sourceType: 'youtube';
  streamUrl: string;
  bitrateLabel?: string;
  externalUrl?: string;
}

export interface LofiPlayerState {
  isPlaying: boolean;
  isBlocked: boolean;
  isConnecting: boolean;
  trackTitle: string;
  station: LofiStation;
  volume: number;
}

export const DEFAULT_LOFI_YOUTUBE_ID = 'VAlMDl00mYY';
export const DEFAULT_LOFI_YOUTUBE_URL =
  'https://www.youtube.com/watch?v=VAlMDl00mYY';

export const VOSK_LOFI_BOT_STATION: LofiStation = {
  id: `yt-${DEFAULT_LOFI_YOUTUBE_ID}`,
  name: 'Vosk Lofi Bot',
  subtitle: 'Sleep Lofi Radio · 24/7 Live Stream',
  sourceType: 'youtube',
  streamUrl: DEFAULT_LOFI_YOUTUBE_ID,
  bitrateLabel: '24/7 BOT',
  externalUrl: DEFAULT_LOFI_YOUTUBE_URL,
};

const LOFI_VOLUME_STORAGE_KEY = 'voskchat_lofi_volume';

class LofiMusicEngine {
  private iframeEl: HTMLIFrameElement | null = null;
  private active = false;
  private blocked = false;
  private connecting = false;
  private playingConfirmed = false;
  private muted = false;
  private volume = 0.6;
  private trackTitle = VOSK_LOFI_BOT_STATION.subtitle;

  private blockedCheckTimer: number | null = null;
  private listeners = new Set<(state: LofiPlayerState) => void>();
  private messageListenerBound = false;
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
      trackTitle: this.trackTitle,
      station: VOSK_LOFI_BOT_STATION,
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

  private postYouTubeRaw(payload: Record<string, unknown>) {
    try {
      this.iframeEl?.contentWindow?.postMessage(JSON.stringify(payload), '*');
    } catch {
      // Ignore postMessage failures before iframe init
    }
  }

  private postYouTubeCommand(func: string, args: unknown[] = []) {
    this.postYouTubeRaw({
      event: 'command',
      func,
      args,
    });
  }

  private applyYouTubeAudioSettings() {
    const pct = Math.round(this.volume * 100);
    this.postYouTubeCommand('setVolume', [pct]);
    this.postYouTubeCommand(this.muted ? 'mute' : 'unMute');
  }

  private handleYouTubeMessage = (event: MessageEvent) => {
    if (!this.active) return;
    if (
      typeof event.origin !== 'string' ||
      (!event.origin.includes('youtube.com') &&
        !event.origin.includes('youtube-nocookie.com'))
    ) {
      return;
    }

    let data: unknown = event.data;
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return;
      }
    }
    if (!data || typeof data !== 'object') return;

    const msg = data as {
      event?: string;
      info?: {
        playerState?: number;
        videoData?: { title?: string };
      };
    };

    const title = msg.info?.videoData?.title?.trim();
    if (title && title !== this.trackTitle) {
      this.trackTitle = title;
    }

    if (
      msg.event === 'initialDelivery' ||
      msg.event === 'infoDelivery' ||
      msg.event === 'onStateChange'
    ) {
      const stateCode = msg.info?.playerState;
      if (stateCode === 1) {
        // Playing
        this.clearBlockedCheckTimer();
        this.unbindGestureUnlock();
        this.playingConfirmed = true;
        this.connecting = false;
        this.blocked = false;
        this.applyYouTubeAudioSettings();
        this.emit();
      } else if (stateCode === 3) {
        // Buffering
        this.connecting = true;
        this.blocked = false;
        this.emit();
      } else if (stateCode === 2 || stateCode === 5 || stateCode === -1) {
        // Paused / Cued / Unstarted
        if (this.playingConfirmed && stateCode === 2) {
          this.postYouTubeCommand('playVideo');
        }
      }
    }
  };

  private bindMessageListener() {
    if (typeof window === 'undefined' || this.messageListenerBound) return;
    window.addEventListener('message', this.handleYouTubeMessage);
    this.messageListenerBound = true;
  }

  private unbindMessageListener() {
    if (typeof window === 'undefined' || !this.messageListenerBound) return;
    window.removeEventListener('message', this.handleYouTubeMessage);
    this.messageListenerBound = false;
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

  private clearBlockedCheckTimer() {
    if (this.blockedCheckTimer !== null) {
      window.clearTimeout(this.blockedCheckTimer);
      this.blockedCheckTimer = null;
    }
  }

  private buildEmbedUrl(): string {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    const params = new URLSearchParams({
      autoplay: '1',
      mute: this.muted ? '1' : '0',
      controls: '0',
      disablekb: '1',
      fs: '0',
      modestbranding: '1',
      rel: '0',
      playsinline: '1',
      enablejsapi: '1',
    });
    if (origin) {
      params.set('origin', origin);
    }
    return `https://www.youtube.com/embed/${DEFAULT_LOFI_YOUTUBE_ID}?${params.toString()}`;
  }

  private mountHiddenIframe() {
    if (typeof document === 'undefined') return;
    this.destroyIframe();

    const iframe = document.createElement('iframe');
    iframe.src = this.buildEmbedUrl();
    iframe.title = 'Vosk Lofi Bot Audio';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.tabIndex = -1;
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0px';
    iframe.style.width = '320px';
    iframe.style.height = '180px';
    iframe.style.opacity = '0.001';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';

    iframe.onload = () => {
      if (!this.active) return;
      this.postYouTubeRaw({
        event: 'listening',
        id: 'vosk-lofi-bot',
        channel: 'widget',
      });
      this.postYouTubeCommand('playVideo');
      this.applyYouTubeAudioSettings();

      this.clearBlockedCheckTimer();
      this.blockedCheckTimer = window.setTimeout(() => {
        if (this.active && !this.playingConfirmed) {
          // Retry command once before marking blocked
          this.postYouTubeCommand('playVideo');
          this.applyYouTubeAudioSettings();
          this.blocked = true;
          this.connecting = false;
          this.bindGestureUnlock();
          this.emit();
        }
      }, 1800);
    };

    document.body.appendChild(iframe);
    this.iframeEl = iframe;
  }

  private destroyIframe() {
    this.clearBlockedCheckTimer();
    if (this.iframeEl) {
      try {
        this.iframeEl.src = 'about:blank';
        this.iframeEl.remove();
      } catch {
        // Ignore DOM removal errors
      }
      this.iframeEl = null;
    }
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.blocked = false;
    this.connecting = true;
    this.playingConfirmed = false;
    this.trackTitle = VOSK_LOFI_BOT_STATION.subtitle;

    this.bindMessageListener();
    this.mountHiddenIframe();
    this.emit();
  }

  resume() {
    if (!this.active) return;
    this.connecting = true;
    this.blocked = false;
    if (!this.iframeEl) {
      this.mountHiddenIframe();
      this.emit();
      return;
    }
    this.postYouTubeRaw({
      event: 'listening',
      id: 'vosk-lofi-bot',
      channel: 'widget',
    });
    this.postYouTubeCommand('playVideo');
    this.applyYouTubeAudioSettings();
    this.clearBlockedCheckTimer();
    this.blockedCheckTimer = window.setTimeout(() => {
      if (this.active && !this.playingConfirmed) {
        this.blocked = true;
        this.connecting = false;
        this.emit();
      }
    }, 1200);
    this.emit();
  }

  stop() {
    this.active = false;
    this.blocked = false;
    this.connecting = false;
    this.playingConfirmed = false;
    this.trackTitle = VOSK_LOFI_BOT_STATION.subtitle;
    this.unbindGestureUnlock();
    this.unbindMessageListener();
    this.destroyIframe();
    this.emit();
  }

  setMuted(nextMuted: boolean) {
    this.muted = nextMuted;
    if (this.active) {
      this.postYouTubeCommand(nextMuted ? 'mute' : 'unMute');
      if (!nextMuted) {
        this.postYouTubeCommand('setVolume', [Math.round(this.volume * 100)]);
      }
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
      this.postYouTubeCommand('setVolume', [Math.round(clamped * 100)]);
    }
    this.emit();
  }
}

export const lofiPlayer = new LofiMusicEngine();
