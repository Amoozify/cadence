export type AudioThemeMode = 'light' | 'dark';

let sharedCtx: AudioContext | null = null;
let sharedMasterBus: GainNode | null = null;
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
    sharedMasterBus = null;
  }
  return sharedCtx;
}

function getMasterBus(ctx: AudioContext): AudioNode {
  if (sharedMasterBus) return sharedMasterBus;

  const boostGain = ctx.createGain();
  boostGain.gain.value = 2.8;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-10, ctx.currentTime);
  compressor.knee.setValueAtTime(6, ctx.currentTime);
  compressor.ratio.setValueAtTime(6, ctx.currentTime);
  compressor.attack.setValueAtTime(0.002, ctx.currentTime);
  compressor.release.setValueAtTime(0.12, ctx.currentTime);

  const makeupGain = ctx.createGain();
  makeupGain.gain.value = 2.6;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-0.5, ctx.currentTime);
  limiter.knee.setValueAtTime(0, ctx.currentTime);
  limiter.ratio.setValueAtTime(20, ctx.currentTime);
  limiter.attack.setValueAtTime(0.001, ctx.currentTime);
  limiter.release.setValueAtTime(0.08, ctx.currentTime);

  boostGain.connect(compressor);
  compressor.connect(makeupGain);
  makeupGain.connect(limiter);
  limiter.connect(ctx.destination);
  sharedMasterBus = boostGain;
  return boostGain;
}

function ensureGestureUnlock(): void {
  if (typeof window === 'undefined' || gestureUnlockAttached) return;
  gestureUnlockAttached = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') {
            window.removeEventListener('pointerdown', unlock, true);
            window.removeEventListener('touchstart', unlock, true);
            window.removeEventListener('click', unlock, true);
            window.removeEventListener('keydown', unlock, true);
          }
        })
        .catch(() => undefined);
    } else if (ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
      window.removeEventListener('click', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    }
  };

  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('touchstart', unlock, true);
  window.addEventListener('click', unlock, true);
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
  const sustainPoint = start + Math.min(options.duration * 0.45, 0.09);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type;
  osc.frequency.setValueAtTime(options.freqStart, start);
  if (options.freqEnd && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(options.freqEnd, end);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(options.peakGain, start + 0.008);
  gain.gain.linearRampToValueAtTime(options.peakGain * 0.9, sustainPoint);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(getMasterBus(ctx));
  osc.start(start);
  osc.stop(end + 0.025);
}

/**
 * Bright, loud ascending chime played when the local user joins a voice channel or call.
 */
export function playVoiceJoinCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.2,
      freqStart: 523.25,
      peakGain: 0.92,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.08,
      duration: 0.28,
      freqStart: 783.99,
      peakGain: 0.98,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.085,
      duration: 0.26,
      freqStart: 1046.5,
      peakGain: 0.65,
      type: 'triangle',
    });
  });
}

/**
 * Distinct, loud descending chime played when the local user disconnects from voice.
 */
export function playVoiceLeaveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.19,
      freqStart: 659.25,
      freqEnd: 523.25,
      peakGain: 0.92,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.095,
      duration: 0.3,
      freqStart: 392.0,
      freqEnd: 246.94,
      peakGain: 0.96,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.1,
      duration: 0.24,
      freqStart: 783.99,
      freqEnd: 493.88,
      peakGain: 0.5,
      type: 'sine',
    });
  });
}

/**
 * Loud rising pop when another member joins your active voice channel.
 */
export function playPeerJoinCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.17,
      freqStart: 587.33,
      peakGain: 0.88,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.065,
      duration: 0.24,
      freqStart: 880.0,
      peakGain: 0.94,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.07,
      duration: 0.22,
      freqStart: 1174.66,
      peakGain: 0.52,
      type: 'sine',
    });
  });
}

/**
 * Loud falling pop when another member disconnects from your active voice channel.
 */
export function playPeerLeaveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.17,
      freqStart: 587.33,
      peakGain: 0.86,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.07,
      duration: 0.24,
      freqStart: 392.0,
      freqEnd: 329.63,
      peakGain: 0.92,
      type: 'triangle',
    });
  });
}

let lastChatCueAtMs = 0;

/**
 * Loud, punchy Voskchat bubble pop played when a chat message arrives.
 */
export function playChatMessageCue(
  mutedOrDisabled: boolean,
  subtle = false
): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastChatCueAtMs < 320) return;
  lastChatCueAtMs = now;

  const scale = subtle ? 0.95 : 1;
  const isLight = currentAudioTheme === 'light';

  withAudioContext((ctx) => {
    if (isLight) {
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.18,
        freqStart: 783.99,
        freqEnd: 987.77,
        peakGain: 0.94 * scale,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.065,
        duration: 0.25,
        freqStart: 1174.66,
        peakGain: 0.96 * scale,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.07,
        duration: 0.22,
        freqStart: 1567.98,
        peakGain: 0.56 * scale,
        type: 'sine',
      });
    } else {
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.18,
        freqStart: 659.25,
        freqEnd: 830.61,
        peakGain: 0.94 * scale,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.065,
        duration: 0.26,
        freqStart: 987.77,
        peakGain: 0.96 * scale,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.075,
        duration: 0.22,
        freqStart: 1318.51,
        peakGain: 0.56 * scale,
        type: 'sine',
      });
    }
  });
}

let lastDmCueAtMs = 0;

/**
 * Loud, unmistakable two-tone notification chime played when a DM arrives.
 */
export function playDirectMessageCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastDmCueAtMs < 220) return;
  lastDmCueAtMs = now;

  const isLight = currentAudioTheme === 'light';

  withAudioContext((ctx) => {
    if (isLight) {
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.19,
        freqStart: 783.99, // G5
        peakGain: 0.95,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.08,
        duration: 0.32,
        freqStart: 1174.66, // D6
        peakGain: 1.0,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.09,
        duration: 0.28,
        freqStart: 1567.98, // G6 shimmer
        peakGain: 0.62,
        type: 'sine',
      });
    } else {
      scheduleTone(ctx, {
        startOffset: 0,
        duration: 0.19,
        freqStart: 659.25, // E5
        peakGain: 0.95,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.085,
        duration: 0.33,
        freqStart: 987.77, // B5
        peakGain: 1.0,
        type: 'triangle',
      });
      scheduleTone(ctx, {
        startOffset: 0.095,
        duration: 0.28,
        freqStart: 1318.51, // E6 shimmer
        peakGain: 0.62,
        type: 'sine',
      });
    }
  });
}

/**
 * High-visibility three-note attention ping played for @everyone or @username mentions.
 */
export function playEveryoneMentionCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const isLight = currentAudioTheme === 'light';

  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.17,
      freqStart: isLight ? 880.0 : 783.99,
      peakGain: 0.94,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.075,
      duration: 0.19,
      freqStart: isLight ? 1174.66 : 1046.5,
      peakGain: 0.96,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.15,
      duration: 0.34,
      freqStart: isLight ? 1479.98 : 1318.51,
      peakGain: 1.0,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.16,
      duration: 0.3,
      freqStart: isLight ? 1975.53 : 1567.98,
      peakGain: 0.62,
      type: 'sine',
    });
  });
}

/**
 * Classic warm dual-tone incoming DM call ringtone burst (triggered on interval while ringing).
 */
export function playIncomingCallRing(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    const notes = [
      { startOffset: 0, duration: 0.18, freqStart: 783.99, peakGain: 0.85 },
      { startOffset: 0.01, duration: 0.18, freqStart: 987.77, peakGain: 0.68 },
      { startOffset: 0.22, duration: 0.22, freqStart: 1046.5, peakGain: 0.9 },
      { startOffset: 0.23, duration: 0.22, freqStart: 1318.51, peakGain: 0.68 },
      { startOffset: 0.5, duration: 0.22, freqStart: 987.77, peakGain: 0.82 },
      { startOffset: 0.51, duration: 0.22, freqStart: 1174.66, peakGain: 0.6 },
    ];
    for (const n of notes) {
      scheduleTone(ctx, { ...n, type: 'triangle' });
    }
  });
}

/**
 * Gentle soft ringback pulse heard by the caller while waiting for the peer to answer.
 */
export function playOutgoingRingbackCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.26,
      freqStart: 440,
      peakGain: 0.34,
      type: 'sine',
    });
    scheduleTone(ctx, {
      startOffset: 0.02,
      duration: 0.26,
      freqStart: 554.37,
      peakGain: 0.26,
      type: 'sine',
    });
  });
}
