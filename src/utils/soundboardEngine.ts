import {
  SOUNDBOARD_MAP,
  SoundPadRecipe,
  SoundboardPad,
} from './soundboardCatalog';

class SoundboardAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private activeStoppers = new Set<() => void>();
  private noiseBuffer: AudioBuffer | null = null;
  private volumePct = 80;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = null;
      this.limiter = null;
      this.noiseBuffer = null;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private getBus(ctx: AudioContext, localVolPct: number): AudioNode {
    if (!this.masterGain || !this.limiter) {
      this.masterGain = ctx.createGain();
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.setValueAtTime(-3, ctx.currentTime);
      this.limiter.knee.setValueAtTime(8, ctx.currentTime);
      this.limiter.ratio.setValueAtTime(16, ctx.currentTime);
      this.limiter.attack.setValueAtTime(0.002, ctx.currentTime);
      this.limiter.release.setValueAtTime(0.12, ctx.currentTime);
      this.masterGain.connect(this.limiter);
      this.limiter.connect(ctx.destination);
    }
    const clamped = Math.max(0, Math.min(100, localVolPct));
    this.masterGain.gain.setTargetAtTime(
      (clamped / 100) * 0.9,
      ctx.currentTime,
      0.015
    );
    return this.masterGain;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private createSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
    const k = Math.max(1, amount * 45);
    const samples = 256;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  public setVolume(volumePct: number): void {
    this.volumePct = Math.max(0, Math.min(100, Math.round(volumePct)));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        (this.volumePct / 100) * 0.9,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  public stopAll(): void {
    const stoppers = Array.from(this.activeStoppers);
    this.activeStoppers.clear();
    stoppers.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    });
  }

  public playPadById(padId: string, volumePct?: number): void {
    const pad = SOUNDBOARD_MAP.get(padId);
    if (!pad) return;
    this.playPad(pad, volumePct);
  }

  public playPad(pad: SoundboardPad, volumePct = this.volumePct): void {
    if (volumePct <= 0) return;
    if (pad.mp3Url) {
      void this.playMp3(pad.mp3Url, volumePct);
      return;
    }
    if (pad.recipe) {
      this.playRecipe(pad.recipe, volumePct);
    }
  }

  private async playMp3(url: string, volumePct: number): Promise<void> {
    const ctx = this.getContext();
    if (!ctx) {
      this.playHtmlAudioFallback(url, volumePct);
      return;
    }

    try {
      let decoded = this.bufferCache.get(url);
      if (!decoded) {
        const res = await fetch(url);
        if (!res.ok) throw new Error('Audio fetch failed');
        const arr = await res.arrayBuffer();
        decoded = await ctx.decodeAudioData(arr);
        this.bufferCache.set(url, decoded);
      }

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }

      const bus = this.getBus(ctx, volumePct);
      const src = ctx.createBufferSource();
      src.buffer = decoded;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.95, ctx.currentTime);
      src.connect(gain);
      gain.connect(bus);

      const stopFn = () => {
        try {
          src.stop();
        } catch {
          // Already stopped
        }
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
        this.activeStoppers.delete(stopFn);
      };
      this.activeStoppers.add(stopFn);
      src.onended = stopFn;
      src.start(ctx.currentTime);
    } catch {
      this.playHtmlAudioFallback(url, volumePct);
    }
  }

  private playHtmlAudioFallback(url: string, volumePct: number): void {
    try {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volumePct / 100));
      const stopFn = () => {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Ignore stop errors
        }
        this.activeStoppers.delete(stopFn);
      };
      this.activeStoppers.add(stopFn);
      audio.onended = stopFn;
      void audio.play().catch(stopFn);
    } catch {
      // Ignore fallback audio errors
    }
  }

  private connectWithOptionalEcho(
    ctx: AudioContext,
    source: AudioNode,
    bus: AudioNode,
    echoMs: number,
    crunch: number
  ): void {
    let tail: AudioNode = source;
    if (crunch > 0.18) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.createSaturationCurve(crunch);
      shaper.oversample = '2x';
      tail.connect(shaper);
      tail = shaper;
    }

    tail.connect(bus);

    if (echoMs > 20) {
      const delay = ctx.createDelay(0.5);
      delay.delayTime.setValueAtTime(echoMs / 1000, ctx.currentTime);
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.32, ctx.currentTime);
      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.42, ctx.currentTime);
      tail.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(bus);
    }
  }

  private playRecipe(r: SoundPadRecipe, volumePct: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const bus = this.getBus(ctx, volumePct);
    const t0 = ctx.currentTime;
    const dur = Math.max(0.18, Math.min(2.2, r.durationSec));
    const end = t0 + dur;

    const voiceOut = ctx.createGain();
    voiceOut.gain.setValueAtTime(0.72, t0);
    this.connectWithOptionalEcho(ctx, voiceOut, bus, r.echoMs, r.crunch);

    const stopList: AudioScheduledSourceNode[] = [];
    const registerCleanup = () => {
      const stopFn = () => {
        stopList.forEach((node) => {
          try {
            node.stop();
          } catch {
            // Already stopped
          }
        });
        try {
          voiceOut.disconnect();
        } catch {
          // Ignore
        }
        this.activeStoppers.delete(stopFn);
      };
      this.activeStoppers.add(stopFn);
      window.setTimeout(stopFn, Math.round((dur + r.echoMs / 1000 + 0.35) * 1000));
    };

    const addTone = (opts: {
      start: number;
      len: number;
      f0: number;
      f1: number;
      type: OscillatorType;
      gain: number;
      attack?: number;
      filterType?: BiquadFilterType;
      filterHz?: number;
      filterQ?: number;
      lfoHz?: number;
      lfoDepth?: number;
    }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = opts.type;
      osc.frequency.setValueAtTime(Math.max(24, opts.f0), opts.start);
      if (opts.f1 !== opts.f0) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(24, opts.f1),
          opts.start + opts.len
        );
      }

      if (opts.lfoHz && opts.lfoDepth) {
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.frequency.setValueAtTime(opts.lfoHz, opts.start);
        lfoG.gain.setValueAtTime(opts.lfoDepth, opts.start);
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);
        lfo.start(opts.start);
        lfo.stop(opts.start + opts.len + 0.04);
        stopList.push(lfo);
      }

      const att = Math.min(opts.attack ?? 0.012, opts.len * 0.3);
      g.gain.setValueAtTime(0.0001, opts.start);
      g.gain.linearRampToValueAtTime(opts.gain, opts.start + att);
      g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.len);

      if (opts.filterHz) {
        const flt = ctx.createBiquadFilter();
        flt.type = opts.filterType ?? 'lowpass';
        flt.frequency.setValueAtTime(opts.filterHz, opts.start);
        if (opts.filterQ) flt.Q.setValueAtTime(opts.filterQ, opts.start);
        osc.connect(flt);
        flt.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(voiceOut);
      osc.start(opts.start);
      osc.stop(opts.start + opts.len + 0.04);
      stopList.push(osc);
    };

    const addNoise = (opts: {
      start: number;
      len: number;
      gain: number;
      filterType: BiquadFilterType;
      f0: number;
      f1?: number;
      q?: number;
    }) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = opts.filterType;
      flt.frequency.setValueAtTime(opts.f0, opts.start);
      if (opts.f1) {
        flt.frequency.exponentialRampToValueAtTime(opts.f1, opts.start + opts.len);
      }
      if (opts.q) flt.Q.setValueAtTime(opts.q, opts.start);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, opts.start);
      g.gain.linearRampToValueAtTime(opts.gain, opts.start + Math.min(0.015, opts.len * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.len);
      src.connect(flt);
      flt.connect(g);
      g.connect(voiceOut);
      src.start(opts.start);
      src.stop(opts.start + opts.len + 0.04);
      stopList.push(src);
    };

    switch (r.archetype) {
      case 'mlg_triple': {
        const bursts = [
          [0, 0.16],
          [0.2, 0.16],
          [0.42, Math.max(0.55, dur - 0.42)],
        ] as const;
        for (const [offset, len] of bursts) {
          addTone({ start: t0 + offset, len, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.42, filterType: 'bandpass', filterHz: r.baseHz * 2.4, filterQ: 1.4 });
          addTone({ start: t0 + offset, len, f0: r.baseHz * 1.014, f1: r.endHz * 1.014, type: 'sawtooth', gain: 0.36, filterType: 'bandpass', filterHz: r.baseHz * 2.8, filterQ: 1.2 });
          addTone({ start: t0 + offset, len, f0: r.baseHz * 0.5, f1: r.endHz * 0.5, type: 'square', gain: 0.22 });
        }
        break;
      }

      case 'airhorn':
      case 'train_horn':
      case 'foghorn': {
        const mult2 = r.archetype === 'train_horn' ? 1.26 : r.harmonicSpread;
        const mult3 = r.archetype === 'train_horn' ? 1.5 : 0.5;
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.42, filterType: 'lowpass', filterHz: 2600 });
        addTone({ start: t0, len: dur, f0: r.baseHz * mult2, f1: r.endHz * mult2, type: 'sawtooth', gain: 0.36, filterType: 'lowpass', filterHz: 2400 });
        addTone({ start: t0, len: dur, f0: r.baseHz * mult3, f1: r.endHz * mult3, type: 'triangle', gain: 0.32 });
        if (r.noiseMix > 0.05) {
          addNoise({ start: t0, len: dur, gain: r.noiseMix * 0.2, filterType: 'bandpass', f0: r.baseHz * 2 });
        }
        break;
      }

      case 'honk':
      case 'rubber_chicken':
      case 'quack': {
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: 'sawtooth',
          gain: 0.5,
          filterType: 'bandpass',
          filterHz: r.baseHz * 2.6,
          filterQ: 3.2,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth,
        });
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz * 1.49,
          f1: r.endHz * 1.42,
          type: 'square',
          gain: 0.22,
          filterType: 'lowpass',
          filterHz: 1800,
        });
        break;
      }

      case 'vocal_boo': {
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.36, filterType: 'bandpass', filterHz: 460, filterQ: 3.5, lfoHz: 6, lfoDepth: 12 });
        addTone({ start: t0 + 0.03, len: dur - 0.03, f0: r.baseHz * 0.94, f1: r.endHz * 0.92, type: 'sawtooth', gain: 0.32, filterType: 'bandpass', filterHz: 640, filterQ: 3.0, lfoHz: 7.5, lfoDepth: 14 });
        addNoise({ start: t0, len: dur, gain: 0.16, filterType: 'bandpass', f0: 700, q: 1.8 });
        break;
      }

      case 'vine_boom':
      case 'sub_drop': {
        addTone({ start: t0, len: dur, f0: Math.max(95, r.baseHz), f1: 28, type: 'sine', gain: 0.85, attack: 0.004 });
        addTone({ start: t0, len: dur * 0.72, f0: Math.max(120, r.baseHz * 1.4), f1: 42, type: 'triangle', gain: 0.45, attack: 0.004 });
        addNoise({ start: t0, len: 0.16, gain: 0.45, filterType: 'lowpass', f0: 620, f1: 110 });
        break;
      }

      case 'sad_trombone': {
        const notes = [
          [0, 0.34, r.baseHz, r.baseHz * 0.98],
          [0.37, 0.34, r.baseHz * 0.944, r.baseHz * 0.925],
          [0.74, 0.34, r.baseHz * 0.891, r.baseHz * 0.875],
          [1.11, Math.max(0.55, dur - 1.11), r.baseHz * 0.841, r.baseHz * 0.73],
        ] as const;
        notes.forEach(([off, len, f0, f1], idx) => {
          addTone({
            start: t0 + off,
            len,
            f0,
            f1,
            type: 'sawtooth',
            gain: 0.45,
            filterType: 'lowpass',
            filterHz: 1350,
            lfoHz: idx === 3 ? 6.5 : 4,
            lfoDepth: idx === 3 ? 16 : 6,
          });
        });
        break;
      }

      case 'rimshot': {
        addTone({ start: t0, len: 0.11, f0: 190, f1: 72, type: 'triangle', gain: 0.65, attack: 0.002 });
        addNoise({ start: t0 + 0.14, len: 0.12, gain: 0.52, filterType: 'highpass', f0: 1400 });
        addTone({ start: t0 + 0.14, len: 0.09, f0: 230, f1: 135, type: 'sine', gain: 0.45, attack: 0.002 });
        addNoise({ start: t0 + 0.3, len: Math.max(0.45, dur - 0.3), gain: 0.48, filterType: 'highpass', f0: 4200 });
        break;
      }

      case 'fart_reverb': {
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: 'sawtooth',
          gain: 0.55,
          filterType: 'lowpass',
          filterHz: 390,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth,
        });
        addNoise({ start: t0, len: dur * 0.9, gain: 0.36, filterType: 'bandpass', f0: 260, q: 2.2 });
        break;
      }

      case 'record_scratch': {
        addTone({
          start: t0,
          len: dur * 0.45,
          f0: r.baseHz * 1.4,
          f1: r.baseHz * 0.35,
          type: 'sawtooth',
          gain: 0.45,
          lfoHz: 42,
          lfoDepth: 190,
        });
        addTone({
          start: t0 + dur * 0.45,
          len: dur * 0.55,
          f0: r.baseHz * 0.4,
          f1: r.baseHz * 1.6,
          type: 'sawtooth',
          gain: 0.4,
          lfoHz: 36,
          lfoDepth: 210,
        });
        addNoise({ start: t0, len: dur, gain: 0.32, filterType: 'bandpass', f0: 1900, q: 2 });
        break;
      }

      case 'bonk':
      case 'slap': {
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'triangle', gain: 0.68, attack: 0.002 });
        addTone({ start: t0, len: dur * 0.45, f0: r.baseHz * 1.85, f1: r.endHz * 1.3, type: 'sine', gain: 0.34, attack: 0.002 });
        addNoise({ start: t0, len: Math.min(0.11, dur), gain: 0.55, filterType: 'bandpass', f0: 1700, q: 1.4 });
        break;
      }

      case 'boing': {
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: 'sine',
          gain: 0.62,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth,
        });
        addTone({
          start: t0,
          len: dur * 0.85,
          f0: r.baseHz * 2,
          f1: r.endHz * 2,
          type: 'triangle',
          gain: 0.25,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth * 1.4,
        });
        break;
      }

      case 'slide_up':
      case 'slide_down':
      case 'laser':
      case 'bubble_pop': {
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: r.archetype === 'laser' ? 'sawtooth' : 'sine',
          gain: 0.56,
          lfoHz: r.archetype === 'laser' ? 0 : r.modHz,
          lfoDepth: r.archetype === 'laser' ? 0 : r.modDepth,
        });
        break;
      }

      case 'whip': {
        addTone({ start: t0, len: dur * 0.45, f0: 420, f1: 1850, type: 'sine', gain: 0.34 });
        addNoise({ start: t0 + dur * 0.32, len: dur * 0.45, gain: 0.72, filterType: 'bandpass', f0: 2600, f1: 900, q: 1.5 });
        break;
      }

      case 'cash_register': {
        addNoise({ start: t0, len: 0.08, gain: 0.36, filterType: 'highpass', f0: 2200 });
        addTone({ start: t0 + 0.09, len: 0.22, f0: r.baseHz, f1: r.baseHz, type: 'sine', gain: 0.5, attack: 0.003 });
        addTone({ start: t0 + 0.17, len: Math.max(0.45, dur - 0.17), f0: r.endHz, f1: r.endHz, type: 'sine', gain: 0.55, attack: 0.003 });
        addTone({ start: t0 + 0.17, len: Math.max(0.4, dur - 0.17), f0: r.endHz * 2, f1: r.endHz * 2, type: 'triangle', gain: 0.22, attack: 0.003 });
        break;
      }

      case 'coin': {
        addTone({ start: t0, len: 0.1, f0: r.baseHz, f1: r.baseHz, type: 'square', gain: 0.35, attack: 0.003 });
        addTone({ start: t0 + 0.09, len: Math.max(0.24, dur - 0.09), f0: r.endHz, f1: r.endHz, type: 'square', gain: 0.38, attack: 0.003 });
        break;
      }

      case 'powerup':
      case 'fanfare': {
        const steps = [1, 1.25, 1.5, 2, 2.5];
        const stepLen = dur / steps.length;
        steps.forEach((ratio, idx) => {
          addTone({
            start: t0 + idx * stepLen * 0.88,
            len: stepLen * 1.15,
            f0: r.baseHz * ratio * 0.5,
            f1: r.baseHz * ratio * 0.5,
            type: r.archetype === 'powerup' ? 'square' : 'sawtooth',
            gain: 0.34,
            filterType: 'lowpass',
            filterHz: 2800,
          });
        });
        break;
      }

      case 'gameover': {
        const steps = [1, 0.89, 0.79, 0.66];
        const stepLen = dur / steps.length;
        steps.forEach((ratio, idx) => {
          addTone({
            start: t0 + idx * stepLen,
            len: stepLen * 0.95,
            f0: r.baseHz * ratio,
            f1: r.baseHz * ratio * (idx === 3 ? 0.82 : 0.97),
            type: 'triangle',
            gain: 0.45,
          });
        });
        break;
      }

      case 'siren': {
        addTone({
          start: t0,
          len: dur,
          f0: (r.baseHz + r.endHz) * 0.5,
          f1: (r.baseHz + r.endHz) * 0.5,
          type: 'sawtooth',
          gain: 0.38,
          filterType: 'bandpass',
          filterHz: 1400,
          lfoHz: Math.max(1.8, r.modHz),
          lfoDepth: Math.max(160, r.modDepth),
        });
        break;
      }

      case 'meow': {
        addTone({ start: t0, len: dur * 0.35, f0: r.baseHz * 0.82, f1: r.baseHz * 1.28, type: 'triangle', gain: 0.48 });
        addTone({ start: t0 + dur * 0.35, len: dur * 0.65, f0: r.baseHz * 1.28, f1: r.endHz * 0.72, type: 'triangle', gain: 0.45, lfoHz: 7, lfoDepth: 16 });
        break;
      }

      case 'bark': {
        addTone({ start: t0, len: dur * 0.55, f0: r.baseHz * 1.4, f1: r.endHz, type: 'sawtooth', gain: 0.48, filterType: 'lowpass', filterHz: 950 });
        addNoise({ start: t0, len: dur * 0.45, gain: 0.32, filterType: 'bandpass', f0: 650, q: 2 });
        break;
      }

      case 'goat':
      case 'rooster':
      case 'frog':
      case 'moo': {
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: 'sawtooth',
          gain: 0.45,
          filterType: 'bandpass',
          filterHz: Math.max(240, r.baseHz * 1.8),
          filterQ: 2.8,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth,
        });
        if (r.subMix > 0.25) {
          addTone({ start: t0, len: dur, f0: r.baseHz * 0.5, f1: r.endHz * 0.5, type: 'sine', gain: 0.3 });
        }
        break;
      }

      case 'explosion':
      case 'glass_shatter': {
        addNoise({
          start: t0,
          len: dur,
          gain: 0.75,
          filterType: r.archetype === 'explosion' ? 'lowpass' : 'highpass',
          f0: r.archetype === 'explosion' ? 1400 : 1800,
          f1: r.archetype === 'explosion' ? 140 : 4200,
        });
        addTone({ start: t0, len: dur * 0.7, f0: r.baseHz, f1: 30, type: 'sine', gain: 0.65 });
        break;
      }

      case 'applause': {
        for (let i = 0; i < 10; i++) {
          const off = (i / 10) * (dur * 0.72) + Math.random() * 0.04;
          addNoise({
            start: t0 + off,
            len: 0.14 + Math.random() * 0.18,
            gain: 0.38,
            filterType: 'bandpass',
            f0: 1100 + (i % 4) * 320,
            q: 1.1,
          });
        }
        break;
      }

      case 'crickets': {
        const pulses = 6;
        for (let i = 0; i < pulses; i++) {
          const pStart = t0 + i * (dur / pulses);
          addTone({
            start: pStart,
            len: 0.075,
            f0: Math.max(2600, r.baseHz),
            f1: Math.max(2600, r.baseHz),
            type: 'sine',
            gain: 0.28,
            lfoHz: 36,
            lfoDepth: 220,
          });
        }
        break;
      }

      case 'cowbell':
      case 'gong':
      case 'bell': {
        const ratios = r.archetype === 'cowbell' ? [1, 1.48] : [1, 1.5, 2.02, 2.98];
        ratios.forEach((ratio, i) => {
          addTone({
            start: t0 + (r.archetype === 'bell' && i === 1 ? 0.22 : 0),
            len: dur,
            f0: r.baseHz * ratio,
            f1: r.endHz * ratio,
            type: r.archetype === 'cowbell' ? 'square' : 'sine',
            gain: 0.42 / (i + 1),
            attack: 0.003,
          });
        });
        break;
      }

      case 'buzzer': {
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.45 });
        addTone({ start: t0, len: dur, f0: r.baseHz * 1.07, f1: r.endHz * 1.07, type: 'square', gain: 0.35 });
        break;
      }

      case 'glitch':
      case 'ufo':
      default: {
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: r.archetype === 'glitch' ? 'square' : 'sine',
          gain: 0.44,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth,
        });
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz * r.harmonicSpread,
          f1: r.endHz * r.harmonicSpread,
          type: 'triangle',
          gain: 0.28,
        });
        if (r.noiseMix > 0.15) {
          addNoise({ start: t0, len: dur * 0.65, gain: r.noiseMix * 0.25, filterType: 'bandpass', f0: 1400 });
        }
        break;
      }
    }

    if (end > t0) {
      registerCleanup();
    }
  }
}

export const soundboardEngine = new SoundboardAudioEngine();
