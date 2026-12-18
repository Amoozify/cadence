export type AudioThemeMode = 'light' | 'dark';

let sharedCtx: AudioContext | null = null;
let currentAudioTheme: AudioThemeMode = 'dark';
let gestureUnlockAttached = false;

export function setAudioThemeMode(mode: AudioThemeMode): void {
  currentAudioTheme = mode;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

function ensureGestureUnlock(): void {
  if (typeof window === 'undefined' || gestureUnlockAttached) return;
  gestureUnlockAttached = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    if (!ctx || ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    }
  };

  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
}

ensureGestureUnlock();

function withAudioContext(run: (ctx: AudioContext) => void): void {
  ensureGestureUnlock();
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') {
          run(ctx);
        }
      })
      .catch(() => undefined);
    return;
  }

  run(ctx);
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    startOffset: number;
    duration: number;
    freqStart: number;
    freqEnd?: number;
    peakGain: number;
    type: OscillatorType;
  }
): void {
  const start = ctx.currentTime + options.startOffset;
  const end = start + options.duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type;
  osc.frequency.setValueAtTime(options.freqStart, start);
  if (options.freqEnd && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(options.freqEnd, end);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(options.peakGain, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

/**
 * Bright ascending chime played when the local user joins a voice channel or call.
 */
export function playVoiceJoinCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.14,
      freqStart: 523.25,
      peakGain: 0.2,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.075,
      duration: 0.22,
      freqStart: 783.99,
      peakGain: 0.22,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.085,
      duration: 0.2,
      freqStart: 1046.5,
      peakGain: 0.08,
      type: 'sine',
    });
  });
}

/**
 * Distinct descending chime played when the local user disconnects from voice.
 */
export function playVoiceLeaveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.13,
      freqStart: 659.25,
      freqEnd: 523.25,
      peakGain: 0.19,
      type: 'sine',
    });
    scheduleTone(ctx, {
      startOffset: 0.09,
      duration: 0.24,
      freqStart: 392.0,
      freqEnd: 246.94,
      peakGain: 0.21,
      type: 'triangle',
    });
  });
}

/**
 * Gentle rising pop when another member joins your active voice channel.
 */
export function playPeerJoinCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.11,
      freqStart: 587.33,
      peakGain: 0.12,
      type: 'sine',
    });
    scheduleTone(ctx, {
      startOffset: 0.06,
      duration: 0.16,
      freqStart: 880.0,
      peakGain: 0.13,
      type: 'sine',
    });
  });
}

/**
 * Gentle falling pop when another member disconnects from your active voice channel.
 */
export function playPeerLeaveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.11,
      freqStart: 587.33,
      peakGain: 0.11,
      type: 'sine',
    });
    scheduleTone(ctx, {
      startOffset: 0.065,
      duration: 0.17,
      freqStart: 392.0,
      freqEnd: 329.63,
      peakGain: 0.12,
      type: 'sine',
    });
  });
}

let lastChatCueAtMs = 0;

/**
 * Theme-matched Voskchat bubble pop played when a chat message arrives.
 * Light theme uses a bright daylight pop; dark theme uses a cozy midnight-indigo shimmer.
 */
export function playChatMessageCue(
  mutedOrDisabled: boolean,
  subtle = false
): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastChatCueAtMs < 450) return;
  lastChatCueAtMs = now;

  const scale = subtle ? 0.58 : 1;
  const isLight = currentAudioTheme === 'light';

  withAudioContext((ctx) => {
    if (isLight) {
      // Bright lavender daylight bubble-pop: G5 -> B5 -> D6 shimmer
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.085,
        freqStart: 783.99,
        freqEnd: 987.77,
        peakGain: 0.11 * scale,
        type: 'sine',
      });
      scheduleTone(ctx, {
        startOffset: 0.045,
        duration: 0.12,
        freqStart: 1174.66,
        peakGain: 0.085 * scale,
        type: 'triangle',
      });
    } else {
      // Dark midnight-indigo studio pop: E5 -> G#5 -> B5 soft crystal tail
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.095,
        freqStart: 659.25,
        freqEnd: 830.61,
        peakGain: 0.115 * scale,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.05,
        duration: 0.14,
        freqStart: 987.77,
        peakGain: 0.085 * scale,
        type: 'sine',
      });
    }
  });
}

let lastDmCueAtMs = 0;

/**
 * Theme-matched Voskchat two-tone notification chime played when someone sends a DM.
 */
export function playDirectMessageCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastDmCueAtMs < 240) return;
  lastDmCueAtMs = now;

  const isLight = currentAudioTheme === 'light';

  withAudioContext((ctx) => {
    if (isLight) {
      // Light theme: crisp uplifting G5 -> D6 + bright harmonic sparkle
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.1,
        freqStart: 783.99, // G5
        peakGain: 0.16,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.065,
        duration: 0.18,
        freqStart: 1174.66, // D6
        peakGain: 0.17,
        type: 'sine',
      });
      scheduleTone(ctx, {
        startOffset: 0.075,
        duration: 0.15,
        freqStart: 1567.98, // G6 soft shimmer
        peakGain: 0.05,
        type: 'sine',
      });
    } else {
      // Dark theme: glossy midnight-indigo E5 -> B5 + warm E6 bell overtone
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.11,
        freqStart: 659.25, // E5
        peakGain: 0.16,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.07,
        duration: 0.21,
        freqStart: 987.77, // B5
        peakGain: 0.17,
        type: 'sine',
      });
      scheduleTone(ctx, {
        startOffset: 0.08,
        duration: 0.17,
        freqStart: 1318.51, // E6 velvet shimmer
        peakGain: 0.05,
        type: 'sine',
      });
    }
  });
}

/**
 * Crisp three-note attention ping played when @everyone or your @username is mentioned.
 */
export function playEveryoneMentionCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const isLight = currentAudioTheme === 'light';

  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.1,
      freqStart: isLight ? 880.0 : 783.99,
      peakGain: 0.15,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.065,
      duration: 0.11,
      freqStart: isLight ? 1174.66 : 1046.5,
      peakGain: 0.16,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.13,
      duration: 0.22,
      freqStart: isLight ? 1479.98 : 1318.51,
      peakGain: 0.17,
      type: 'sine',
    });
  });
}
