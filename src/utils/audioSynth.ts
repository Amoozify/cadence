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

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.85;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-12, ctx.currentTime);
  compressor.knee.setValueAtTime(12, ctx.currentTime);
  compressor.ratio.setValueAtTime(3.5, ctx.currentTime);
  compressor.attack.setValueAtTime(0.004, ctx.currentTime);
  compressor.release.setValueAtTime(0.14, ctx.currentTime);

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-1, ctx.currentTime);
  limiter.knee.setValueAtTime(0, ctx.currentTime);
  limiter.ratio.setValueAtTime(20, ctx.currentTime);
  limiter.attack.setValueAtTime(0.001, ctx.currentTime);
  limiter.release.setValueAtTime(0.08, ctx.currentTime);

  masterGain.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(ctx.destination);
  sharedMasterBus = masterGain;
  return masterGain;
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
    attack?: number;
    filterHz?: number;
  }
): void {
  const start = ctx.currentTime + options.startOffset;
  const end = start + options.duration;
  const attack = Math.min(options.attack ?? 0.008, options.duration * 0.35);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type;
  osc.frequency.setValueAtTime(options.freqStart, start);
  if (options.freqEnd && options.freqEnd !== options.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(options.freqEnd, end);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(options.peakGain, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  if (options.filterHz) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(options.filterHz, start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(getMasterBus(ctx));
  osc.start(start);
  osc.stop(end + 0.03);
}

/**
 * 1. Local user joins a voice channel: warm ascending perfect-fifth synth chime.
 */
export function playVoiceJoinCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.14,
      freqStart: 392.0, // G4
      peakGain: 0.32,
      type: 'triangle',
      filterHz: 1800,
    });
    scheduleTone(ctx, {
      startOffset: 0.075,
      duration: 0.24,
      freqStart: 587.33, // D5
      peakGain: 0.38,
      type: 'triangle',
      filterHz: 2400,
    });
    scheduleTone(ctx, {
      startOffset: 0.08,
      duration: 0.22,
      freqStart: 783.99, // G5
      peakGain: 0.16,
      type: 'sine',
    });
  });
}

/**
 * 2. Local user leaves voice: soft descending two-step tone.
 */
export function playVoiceLeaveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.14,
      freqStart: 493.88, // B4
      freqEnd: 415.3,
      peakGain: 0.3,
      type: 'triangle',
      filterHz: 1400,
    });
    scheduleTone(ctx, {
      startOffset: 0.09,
      duration: 0.26,
      freqStart: 329.63, // E4
      freqEnd: 246.94, // B3
      peakGain: 0.32,
      type: 'sine',
    });
  });
}

/**
 * 3. Another member joins your voice room: crisp rising wooden marimba pop.
 */
export function playPeerJoinCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.085,
      freqStart: 520,
      freqEnd: 740,
      peakGain: 0.28,
      type: 'sine',
      attack: 0.004,
    });
    scheduleTone(ctx, {
      startOffset: 0.055,
      duration: 0.12,
      freqStart: 780,
      freqEnd: 960,
      peakGain: 0.22,
      type: 'sine',
      attack: 0.004,
    });
  });
}

/**
 * 4. Another member leaves your voice room: short falling bubble blip.
 */
export function playPeerLeaveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.09,
      freqStart: 620,
      freqEnd: 430,
      peakGain: 0.26,
      type: 'sine',
      attack: 0.004,
    });
    scheduleTone(ctx, {
      startOffset: 0.06,
      duration: 0.14,
      freqStart: 420,
      freqEnd: 290,
      peakGain: 0.22,
      type: 'sine',
      attack: 0.004,
    });
  });
}

/**
 * 4b. Voice move (owner drags/moves a user to another voice channel):
 * distinctive cartoon magnetic whoosh-zip followed by a crisp landing pop chime.
 */
export function playVoiceMoveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    // Magnetic warp-whoosh rising then snapping in
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.11,
      freqStart: 220,
      freqEnd: 680,
      peakGain: 0.24,
      type: 'triangle',
      attack: 0.006,
      filterHz: 2200,
    });
    scheduleTone(ctx, {
      startOffset: 0.07,
      duration: 0.09,
      freqStart: 760,
      freqEnd: 460,
      peakGain: 0.18,
      type: 'sine',
      attack: 0.004,
    });
    // Crisp bouncy portal-landing double chime (D5 -> A5 -> D6 sparkle)
    scheduleTone(ctx, {
      startOffset: 0.12,
      duration: 0.14,
      freqStart: 587.33, // D5
      peakGain: 0.26,
      type: 'triangle',
      attack: 0.003,
      filterHz: 2800,
    });
    scheduleTone(ctx, {
      startOffset: 0.185,
      duration: 0.2,
      freqStart: 880.0, // A5
      peakGain: 0.28,
      type: 'triangle',
      attack: 0.003,
      filterHz: 3200,
    });
    scheduleTone(ctx, {
      startOffset: 0.195,
      duration: 0.26,
      freqStart: 1174.66, // D6 shimmer
      peakGain: 0.16,
      type: 'sine',
      attack: 0.004,
    });
  });
}

let lastChatCueAtMs = 0;

/**
 * 5. Incoming server channel message: gentle single water-drop bubble pop.
 */
export function playChatMessageCue(
  mutedOrDisabled: boolean,
  subtle = false
): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastChatCueAtMs < 350) return;
  lastChatCueAtMs = now;

  const scale = subtle ? 0.55 : 0.9;
  const base = currentAudioTheme === 'light' ? 540 : 480;

  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.09,
      freqStart: base,
      freqEnd: base * 1.48,
      peakGain: 0.24 * scale,
      type: 'sine',
      attack: 0.005,
    });
  });
}

let lastDmCueAtMs = 0;

/**
 * 6. Incoming Direct Message (DM): warm soft kalimba double-tap.
 */
export function playDirectMessageCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastDmCueAtMs < 240) return;
  lastDmCueAtMs = now;

  const base = currentAudioTheme === 'light' ? 659.25 : 587.33; // E5 / D5

  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.16,
      freqStart: base,
      peakGain: 0.28,
      type: 'sine',
      attack: 0.005,
    });
    scheduleTone(ctx, {
      startOffset: 0.075,
      duration: 0.24,
      freqStart: base * 1.25, // major third up
      peakGain: 0.3,
      type: 'sine',
      attack: 0.005,
    });
  });
}

/**
 * 7. @everyone or @username mention: sharp bright attention double-bell ping.
 */
export function playEveryoneMentionCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const base = currentAudioTheme === 'light' ? 987.77 : 880.0; // B5 / A5

  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.12,
      freqStart: base,
      peakGain: 0.26,
      type: 'triangle',
      attack: 0.003,
      filterHz: 3200,
    });
    scheduleTone(ctx, {
      startOffset: 0.085,
      duration: 0.24,
      freqStart: base * 1.334, // fourth up
      peakGain: 0.3,
      type: 'triangle',
      attack: 0.003,
      filterHz: 3600,
    });
  });
}

/**
 * 8. Quest reward claimed: celebratory ascending arcade coin fanfare (only on Claim click).
 */
export function playQuestClaimCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    // Classic bright coin pickup + sparkle arpeggio (C5 - E5 - G5 - C6)
    const notes = [
      { t: 0, f: 523.25, d: 0.11, g: 0.24, type: 'square' as OscillatorType, hz: 1900 },
      { t: 0.065, f: 659.25, d: 0.11, g: 0.26, type: 'square' as OscillatorType, hz: 2200 },
      { t: 0.13, f: 783.99, d: 0.14, g: 0.28, type: 'triangle' as OscillatorType, hz: 2800 },
      { t: 0.2, f: 1046.5, d: 0.34, g: 0.34, type: 'triangle' as OscillatorType, hz: 3800 },
      { t: 0.21, f: 1567.98, d: 0.28, g: 0.14, type: 'sine' as OscillatorType },
    ];
    for (const n of notes) {
      scheduleTone(ctx, {
        startOffset: n.t,
        duration: n.d,
        freqStart: n.f,
        peakGain: n.g,
        type: n.type,
        attack: 0.004,
        filterHz: n.hz,
      });
    }
  });
}

/**
 * 9. Gift received notification: magical high celesta twinkle box arpeggio.
 */
export function playGiftReceiveCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    const notes = [
      { t: 0, f: 1046.5, d: 0.22, g: 0.22 }, // C6
      { t: 0.06, f: 1318.51, d: 0.22, g: 0.22 }, // E6
      { t: 0.12, f: 1567.98, d: 0.24, g: 0.24 }, // G6
      { t: 0.18, f: 1975.53, d: 0.32, g: 0.2 }, // B6
      { t: 0.25, f: 2093.0, d: 0.42, g: 0.22 }, // C7 sparkle
    ];
    for (const n of notes) {
      scheduleTone(ctx, {
        startOffset: n.t,
        duration: n.d,
        freqStart: n.f,
        peakGain: n.g,
        type: 'sine',
        attack: 0.008,
      });
    }
  });
}

/**
 * 10. Gift box opened / claimed: lush joyful treasure chord swell.
 */
export function playGiftClaimCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    // Low warm lid-pop
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.14,
      freqStart: 220,
      freqEnd: 460,
      peakGain: 0.28,
      type: 'triangle',
      attack: 0.005,
      filterHz: 1400,
    });
    // Warm Fmaj9 celebratory bloom
    const chord = [
      { t: 0.05, f: 349.23, d: 0.45, g: 0.18 }, // F4
      { t: 0.09, f: 440.0, d: 0.44, g: 0.18 }, // A4
      { t: 0.13, f: 523.25, d: 0.46, g: 0.2 }, // C5
      { t: 0.17, f: 659.25, d: 0.48, g: 0.2 }, // E5
      { t: 0.22, f: 783.99, d: 0.55, g: 0.18 }, // G5
      { t: 0.26, f: 1318.51, d: 0.45, g: 0.12 }, // E6 shimmer
    ];
    for (const n of chord) {
      scheduleTone(ctx, {
        startOffset: n.t,
        duration: n.d,
        freqStart: n.f,
        peakGain: n.g,
        type: 'sine',
        attack: 0.012,
      });
    }
  });
}

/**
 * 11. Gift sent confirmation: light upward whoosh + crisp high chime.
 */
export function playGiftSendCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.13,
      freqStart: 340,
      freqEnd: 920,
      peakGain: 0.16,
      type: 'sine',
      attack: 0.01,
    });
    scheduleTone(ctx, {
      startOffset: 0.09,
      duration: 0.26,
      freqStart: 880.0,
      peakGain: 0.22,
      type: 'triangle',
      filterHz: 2800,
    });
    scheduleTone(ctx, {
      startOffset: 0.14,
      duration: 0.3,
      freqStart: 1318.51,
      peakGain: 0.18,
      type: 'sine',
    });
  });
}

/**
 * 12. Shop purchase / Vosk+ activation: crisp modern register double-chime.
 */
export function playShopPurchaseCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    // Tight mechanical click-chink
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.09,
      freqStart: 1244.51, // D#6
      peakGain: 0.2,
      type: 'triangle',
      attack: 0.002,
      filterHz: 4000,
    });
    // Crisp high confirmation bell
    scheduleTone(ctx, {
      startOffset: 0.07,
      duration: 0.38,
      freqStart: 1864.66, // A#6
      peakGain: 0.24,
      type: 'sine',
      attack: 0.004,
    });
    scheduleTone(ctx, {
      startOffset: 0.075,
      duration: 0.34,
      freqStart: 932.33, // A#5 body
      peakGain: 0.16,
      type: 'triangle',
      filterHz: 2400,
    });
  });
}

/**
 * 13. Admin Vcoin grant: deep futuristic power-up chord.
 */
export function playAdminGrantCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.28,
      freqStart: 196.0, // G3
      freqEnd: 293.66, // D4
      peakGain: 0.24,
      type: 'sawtooth',
      attack: 0.015,
      filterHz: 900,
    });
    scheduleTone(ctx, {
      startOffset: 0.08,
      duration: 0.36,
      freqStart: 587.33, // D5
      peakGain: 0.2,
      type: 'triangle',
      filterHz: 2200,
    });
    scheduleTone(ctx, {
      startOffset: 0.14,
      duration: 0.4,
      freqStart: 880.0, // A5
      peakGain: 0.18,
      type: 'sine',
    });
  });
}

/**
 * 14. Classic warm dual-tone incoming DM call ringtone burst (triggered on interval while ringing).
 */
export function playIncomingCallRing(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    const notes = [
      { startOffset: 0, duration: 0.16, freqStart: 783.99, peakGain: 0.28 },
      { startOffset: 0.01, duration: 0.16, freqStart: 987.77, peakGain: 0.22 },
      { startOffset: 0.2, duration: 0.2, freqStart: 1046.5, peakGain: 0.3 },
      { startOffset: 0.21, duration: 0.2, freqStart: 1318.51, peakGain: 0.22 },
      { startOffset: 0.46, duration: 0.2, freqStart: 987.77, peakGain: 0.26 },
      { startOffset: 0.47, duration: 0.2, freqStart: 1174.66, peakGain: 0.18 },
    ];
    for (const n of notes) {
      scheduleTone(ctx, { ...n, type: 'triangle', filterHz: 2600 });
    }
  });
}

/**
 * 15. Gentle soft ringback pulse heard by the caller while waiting for the peer to answer.
 */
export function playOutgoingRingbackCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.24,
      freqStart: 440,
      peakGain: 0.16,
      type: 'sine',
      attack: 0.015,
    });
    scheduleTone(ctx, {
      startOffset: 0.01,
      duration: 0.24,
      freqStart: 554.37,
      peakGain: 0.12,
      type: 'sine',
      attack: 0.015,
    });
  });
}
