let sharedCtx: AudioContext | null = null;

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

function withAudioContext(run: (ctx: AudioContext) => void): void {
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
  gain.gain.linearRampToValueAtTime(options.peakGain, start + 0.014);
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
    // Rising C5 -> G5 + subtle C6 harmonic shimmer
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
    // Falling E5 -> B3 power-down cue (unmistakably distinct from join)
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
 * Soft studio bubble-pop played when a new message arrives in chat.
 */
export function playChatMessageCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  const now = Date.now();
  if (now - lastChatCueAtMs < 900) return;
  lastChatCueAtMs = now;

  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.08,
      freqStart: 698.46, // F5
      freqEnd: 880.0, // A5
      peakGain: 0.08,
      type: 'sine',
    });
    scheduleTone(ctx, {
      startOffset: 0.045,
      duration: 0.11,
      freqStart: 1046.5, // C6
      peakGain: 0.06,
      type: 'triangle',
    });
  });
}

/**
 * Warm two-tone bell chime played when someone sends you a direct message.
 */
export function playDirectMessageCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.11,
      freqStart: 659.25, // E5
      peakGain: 0.13,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.07,
      duration: 0.17,
      freqStart: 987.77, // B5
      peakGain: 0.14,
      type: 'sine',
    });
  });
}

/**
 * Crisp three-note attention ping played when @everyone or your @username is mentioned.
 */
export function playEveryoneMentionCue(mutedOrDisabled: boolean): void {
  if (mutedOrDisabled) return;
  withAudioContext((ctx) => {
    scheduleTone(ctx, {
      startOffset: 0,
      duration: 0.1,
      freqStart: 783.99, // G5
      peakGain: 0.15,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.065,
      duration: 0.11,
      freqStart: 1046.5, // C6
      peakGain: 0.16,
      type: 'triangle',
    });
    scheduleTone(ctx, {
      startOffset: 0.13,
      duration: 0.22,
      freqStart: 1318.51, // E6
      peakGain: 0.17,
      type: 'sine',
    });
  });
}

