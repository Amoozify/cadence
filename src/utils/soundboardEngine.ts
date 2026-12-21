import {
  Mp3RemixSpec,
  SOUNDBOARD_MAP,
  SoundPadRecipe,
  SoundboardPad,
} from './soundboardCatalog';

class SoundboardAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private localMonitorGain: GainNode | null = null;
  private broadcastDest: MediaStreamAudioDestinationNode | null = null;
  private broadcastGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private reversedBufferCache = new Map<string, AudioBuffer>();
  private loadingUrls = new Map<string, Promise<AudioBuffer | null>>();
  private activeStoppers = new Set<() => void>();
  private activeSoundCount = 0;
  private broadcastActiveListeners = new Set<(active: boolean) => void>();
  private noiseBuffer: AudioBuffer | null = null;
  private volumePct = 80;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
      this.masterGain = null;
      this.limiter = null;
      this.localMonitorGain = null;
      this.broadcastDest = null;
      this.broadcastGain = null;
      this.reverbNode = null;
      this.noiseBuffer = null;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private notifyBroadcastActive(active: boolean): void {
    this.broadcastActiveListeners.forEach((cb) => {
      try {
        cb(active);
      } catch {
        // Ignore listener errors
      }
    });
  }

  public onBroadcastActiveChange(cb: (active: boolean) => void): () => void {
    this.broadcastActiveListeners.add(cb);
    return () => {
      this.broadcastActiveListeners.delete(cb);
    };
  }

  public isPlaying(): boolean {
    return this.activeSoundCount > 0;
  }

  private markSoundStarted(): () => void {
    this.activeSoundCount += 1;
    if (this.activeSoundCount === 1) {
      this.notifyBroadcastActive(true);
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeSoundCount = Math.max(0, this.activeSoundCount - 1);
      if (this.activeSoundCount === 0) {
        this.notifyBroadcastActive(false);
      }
    };
  }

  public getBroadcastStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    this.getBus(ctx, this.volumePct);
    if (!this.broadcastDest && typeof ctx.createMediaStreamDestination === 'function') {
      try {
        this.broadcastDest = ctx.createMediaStreamDestination();
        this.broadcastGain = ctx.createGain();
        this.broadcastGain.gain.setValueAtTime(0.92, ctx.currentTime);
        if (this.limiter) {
          this.limiter.connect(this.broadcastGain);
          this.broadcastGain.connect(this.broadcastDest);
        }
      } catch {
        this.broadcastDest = null;
        this.broadcastGain = null;
      }
    }
    return this.broadcastDest?.stream ?? null;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    try {
      const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore unlock errors
    }
  }

  private async fetchAndDecode(url: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached) return cached;
    const existing = this.loadingUrls.get(url);
    if (existing) return existing;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('Audio fetch failed');
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.bufferCache.set(url, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        this.loadingUrls.delete(url);
      });

    this.loadingUrls.set(url, promise);
    return promise;
  }

  public preloadMp3Urls(urls: string[]): void {
    urls.forEach((url) => {
      if (url && !this.bufferCache.has(url)) {
        void this.fetchAndDecode(url);
      }
    });
  }

  private getBus(ctx: AudioContext, localVolPct: number): AudioNode {
    if (!this.masterGain || !this.limiter || !this.localMonitorGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.94, ctx.currentTime);
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.setValueAtTime(-3, ctx.currentTime);
      this.limiter.knee.setValueAtTime(8, ctx.currentTime);
      this.limiter.ratio.setValueAtTime(16, ctx.currentTime);
      this.limiter.attack.setValueAtTime(0.002, ctx.currentTime);
      this.limiter.release.setValueAtTime(0.12, ctx.currentTime);
      this.localMonitorGain = ctx.createGain();
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.localMonitorGain);
      this.localMonitorGain.connect(ctx.destination);
      if (this.broadcastGain) {
        try {
          this.limiter.connect(this.broadcastGain);
        } catch {
          // Already connected or disconnected
        }
      }
    }
    const clamped = Math.max(0, Math.min(100, localVolPct));
    this.localMonitorGain.gain.setValueAtTime(clamped / 100, ctx.currentTime);
    return this.masterGain;
  }

  private getReverbNode(ctx: AudioContext): ConvolverNode {
    if (this.reverbNode && this.reverbNode.context === ctx) {
      return this.reverbNode;
    }
    const length = Math.floor(ctx.sampleRate * 1.45);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.7);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    this.reverbNode = convolver;
    return convolver;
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

  private getReversedBuffer(ctx: AudioContext, url: string, source: AudioBuffer): AudioBuffer {
    const cached = this.reversedBufferCache.get(url);
    if (cached && cached.sampleRate === source.sampleRate) return cached;
    const rev = ctx.createBuffer(
      source.numberOfChannels,
      source.length,
      source.sampleRate
    );
    for (let ch = 0; ch < source.numberOfChannels; ch++) {
      const srcData = source.getChannelData(ch);
      const dstData = rev.getChannelData(ch);
      for (let i = 0, j = srcData.length - 1; i < srcData.length; i++, j--) {
        dstData[i] = srcData[j];
      }
    }
    this.reversedBufferCache.set(url, rev);
    return rev;
  }

  private createSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
    const k = Math.max(1, amount * 55);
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
    if (this.ctx && this.localMonitorGain) {
      this.localMonitorGain.gain.setTargetAtTime(
        this.volumePct / 100,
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
    if (volumePct <= 0 && !this.broadcastDest) return;
    this.unlock();

    if (pad.mp3Url) {
      void this.playMp3(pad.mp3Url, volumePct);
      return;
    }
    if (pad.mp3Remix) {
      void this.playMp3Remix(pad.mp3Remix, volumePct);
      return;
    }
    if (pad.recipe) {
      void this.playRecipe(pad.recipe, volumePct);
    }
  }

  private async playMp3(url: string, volumePct: number): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Proceed
      }
    }

    let buffer = this.bufferCache.get(url) ?? null;
    if (!buffer && ctx) {
      buffer = await this.fetchAndDecode(url);
    }

    if (ctx && buffer && ctx.state === 'running') {
      try {
        const bus = this.getBus(ctx, volumePct);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.95, ctx.currentTime);
        src.connect(gain);
        gain.connect(bus);

        const releaseSound = this.markSoundStarted();
        const stopFn = () => {
          releaseSound();
          try {
            src.stop();
          } catch {
            // Already stopped
          }
          try {
            src.disconnect();
            gain.disconnect();
          } catch {
            // Ignore
          }
          this.activeStoppers.delete(stopFn);
        };
        this.activeStoppers.add(stopFn);
        src.onended = stopFn;
        src.start(ctx.currentTime);
        return;
      } catch {
        // Fall through
      }
    }

    this.playHtmlAudioFallback(url, volumePct);
  }

  private async playMp3Remix(spec: Mp3RemixSpec, volumePct: number): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) {
      this.playHtmlAudioFallback(spec.sourceUrl, volumePct, spec.playbackRate);
      return;
    }
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Proceed
      }
    }

    const rawBuf = await this.fetchAndDecode(spec.sourceUrl);
    if (!rawBuf) {
      this.playHtmlAudioFallback(spec.sourceUrl, volumePct, spec.playbackRate);
      return;
    }

    const buf = spec.reverse
      ? this.getReversedBuffer(ctx, spec.sourceUrl, rawBuf)
      : rawBuf;
    const bus = this.getBus(ctx, volumePct);
    const t0 = ctx.currentTime + 0.012;

    const fxIn = ctx.createGain();
    fxIn.gain.setValueAtTime(spec.bassBoost ? 1.15 : 0.96, t0);

    let chainEnd: AudioNode = fxIn;
    if (spec.bassBoost) {
      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.setValueAtTime(160, t0);
      lowShelf.gain.setValueAtTime(14, t0);

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.createSaturationCurve(0.58);
      shaper.oversample = '2x';

      chainEnd.connect(lowShelf);
      lowShelf.connect(shaper);
      chainEnd = shaper;
    }

    chainEnd.connect(bus);

    const revMix = spec.reverbMix ?? 0.2;
    if (revMix > 0.05) {
      try {
        const reverb = this.getReverbNode(ctx);
        const wet = ctx.createGain();
        wet.gain.setValueAtTime(Math.min(0.9, revMix * 0.7), t0);
        chainEnd.connect(reverb);
        reverb.connect(wet);
        wet.connect(bus);
      } catch {
        // Ignore convolver errors
      }
    }

    const count = Math.max(1, spec.stutterCount ?? 1);
    const gap = Math.max(0.14, spec.stutterGapSec ?? 0.24);
    const safeOffset = Math.max(
      0,
      Math.min(spec.startSec ?? 0, Math.max(0, buf.duration - 0.35))
    );
    const clipDur = Math.max(
      0.18,
      Math.min(spec.clipDurationSec ?? buf.duration - safeOffset, buf.duration - safeOffset)
    );
    const rate = Math.max(0.45, Math.min(2.2, spec.playbackRate));

    const stopSources: AudioBufferSourceNode[] = [];
    for (let i = 0; i < count; i++) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(rate, t0 + i * gap);
      src.connect(fxIn);
      src.start(t0 + i * gap, safeOffset, clipDur);
      stopSources.push(src);
    }

    const totalWallSec = (count - 1) * gap + clipDur / rate + (revMix > 0.2 ? 1.1 : 0.25);
    const releaseSound = this.markSoundStarted();
    const stopFn = () => {
      releaseSound();
      stopSources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // Already stopped
        }
      });
      try {
        fxIn.disconnect();
      } catch {
        // Ignore
      }
      this.activeStoppers.delete(stopFn);
    };
    this.activeStoppers.add(stopFn);
    window.setTimeout(stopFn, Math.round(totalWallSec * 1000));
  }

  private playHtmlAudioFallback(
    url: string,
    volumePct: number,
    playbackRate = 1
  ): void {
    try {
      const audio = new Audio(url);
      audio.preload = 'auto';
      audio.playbackRate = Math.max(0.5, Math.min(2.0, playbackRate));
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

  private connectWithFx(
    ctx: AudioContext,
    source: AudioNode,
    bus: AudioNode,
    echoMs: number,
    reverbMix: number,
    crunch: number
  ): void {
    let tail: AudioNode = source;
    if (crunch > 0.2) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.createSaturationCurve(crunch);
      shaper.oversample = '2x';
      tail.connect(shaper);
      tail = shaper;
    }

    tail.connect(bus);

    if (reverbMix > 0.08) {
      try {
        const reverb = this.getReverbNode(ctx);
        const wet = ctx.createGain();
        wet.gain.setValueAtTime(Math.min(0.85, reverbMix * 0.65), ctx.currentTime);
        tail.connect(reverb);
        reverb.connect(wet);
        wet.connect(bus);
      } catch {
        // Ignore convolver errors
      }
    }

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

  private async playRecipe(r: SoundPadRecipe, volumePct: number): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Proceed
      }
    }

    const bus = this.getBus(ctx, volumePct);
    const t0 = ctx.currentTime + 0.012;
    const dur = Math.max(0.18, Math.min(2.3, r.durationSec));
    const end = t0 + dur;

    const voiceOut = ctx.createGain();
    voiceOut.gain.setValueAtTime(0.82, t0);
    this.connectWithFx(
      ctx,
      voiceOut,
      bus,
      r.echoMs,
      r.reverbMix ?? 0.3,
      r.crunch
    );

    const stopList: AudioScheduledSourceNode[] = [];
    const registerCleanup = () => {
      const releaseSound = this.markSoundStarted();
      const stopFn = () => {
        releaseSound();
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
      window.setTimeout(
        stopFn,
        Math.round((dur + r.echoMs / 1000 + (r.reverbMix > 0.3 ? 1.2 : 0.45)) * 1000)
      );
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
      filterEndHz?: number;
      filterQ?: number;
      lfoHz?: number;
      lfoDepth?: number;
    }) => {
      try {
        const safeLen = Math.max(0.03, opts.len);
        const safeF0 = Math.max(24, Math.min(18000, opts.f0));
        const safeF1 = Math.max(24, Math.min(18000, opts.f1));
        const safeGain = Math.max(0.002, opts.gain);

        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = opts.type;
        osc.frequency.setValueAtTime(safeF0, opts.start);
        if (Math.abs(safeF1 - safeF0) > 0.5) {
          osc.frequency.exponentialRampToValueAtTime(
            safeF1,
            opts.start + safeLen
          );
        }

        if (opts.lfoHz && opts.lfoDepth) {
          const lfo = ctx.createOscillator();
          const lfoG = ctx.createGain();
          lfo.frequency.setValueAtTime(Math.max(0.5, opts.lfoHz), opts.start);
          lfoG.gain.setValueAtTime(opts.lfoDepth, opts.start);
          lfo.connect(lfoG);
          lfoG.connect(osc.frequency);
          lfo.start(opts.start);
          lfo.stop(opts.start + safeLen + 0.04);
          stopList.push(lfo);
        }

        const att = Math.max(0.002, Math.min(opts.attack ?? 0.01, safeLen * 0.28));
        g.gain.setValueAtTime(0.0001, opts.start);
        g.gain.linearRampToValueAtTime(safeGain, opts.start + att);
        g.gain.exponentialRampToValueAtTime(0.0001, opts.start + safeLen);

        if (opts.filterHz) {
          const flt = ctx.createBiquadFilter();
          flt.type = opts.filterType ?? 'lowpass';
          flt.frequency.setValueAtTime(
            Math.max(40, Math.min(18000, opts.filterHz)),
            opts.start
          );
          if (opts.filterEndHz) {
            flt.frequency.exponentialRampToValueAtTime(
              Math.max(40, Math.min(18000, opts.filterEndHz)),
              opts.start + safeLen
            );
          }
          if (opts.filterQ) flt.Q.setValueAtTime(opts.filterQ, opts.start);
          osc.connect(flt);
          flt.connect(g);
        } else {
          osc.connect(g);
        }
        g.connect(voiceOut);
        osc.start(opts.start);
        osc.stop(opts.start + safeLen + 0.04);
        stopList.push(osc);
      } catch {
        // Ignore individual tone edge cases
      }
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
      try {
        const safeLen = Math.max(0.03, opts.len);
        const safeGain = Math.max(0.002, opts.gain);
        const safeF0 = Math.max(40, Math.min(18000, opts.f0));

        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = opts.filterType;
        flt.frequency.setValueAtTime(safeF0, opts.start);
        if (opts.f1) {
          flt.frequency.exponentialRampToValueAtTime(
            Math.max(40, Math.min(18000, opts.f1)),
            opts.start + safeLen
          );
        }
        if (opts.q) flt.Q.setValueAtTime(opts.q, opts.start);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, opts.start);
        g.gain.linearRampToValueAtTime(
          safeGain,
          opts.start + Math.max(0.002, Math.min(0.014, safeLen * 0.25))
        );
        g.gain.exponentialRampToValueAtTime(0.0001, opts.start + safeLen);
        src.connect(flt);
        flt.connect(g);
        g.connect(voiceOut);
        src.start(opts.start);
        src.stop(opts.start + safeLen + 0.04);
        stopList.push(src);
      } catch {
        // Ignore noise edge cases
      }
    };

    switch (r.archetype) {
      case 'metal_pipe': {
        // Iconic clanging steel pipe inharmonic cluster + noise impact
        const partials = [1, 1.43, 1.98, 2.71, 3.74, 4.86];
        addNoise({ start: t0, len: 0.07, gain: 0.9, filterType: 'bandpass', f0: 2600, q: 1.5 });
        partials.forEach((ratio, idx) => {
          addTone({
            start: t0,
            len: dur * (1 - idx * 0.06),
            f0: r.baseHz * ratio,
            f1: r.baseHz * ratio * 0.985,
            type: idx % 2 === 0 ? 'triangle' : 'sine',
            gain: 0.42 / (idx * 0.55 + 1),
            attack: 0.002,
          });
        });
        break;
      }

      case 'taco_bell': {
        const ratios = [1, 2, 2.98, 4.18, 5.42];
        ratios.forEach((ratio, idx) => {
          addTone({
            start: t0,
            len: dur,
            f0: r.baseHz * ratio,
            f1: r.baseHz * ratio * 0.996,
            type: idx === 0 ? 'triangle' : 'sine',
            gain: 0.48 / (idx * 0.7 + 1),
            attack: 0.003,
          });
        });
        addNoise({ start: t0, len: 0.04, gain: 0.45, filterType: 'highpass', f0: 2200 });
        break;
      }

      case 'dun_dun': {
        [0, 0.34].forEach((off, i) => {
          const hitLen = i === 0 ? 0.28 : Math.max(0.7, dur - 0.34);
          addTone({ start: t0 + off, len: hitLen, f0: r.baseHz, f1: r.baseHz * 0.85, type: 'sawtooth', gain: 0.5, filterType: 'lowpass', filterHz: 900, filterEndHz: 240, attack: 0.004 });
          addTone({ start: t0 + off, len: hitLen, f0: r.baseHz * 1.5, f1: r.baseHz * 1.48, type: 'triangle', gain: 0.36, attack: 0.004 });
          addTone({ start: t0 + off, len: hitLen * 0.65, f0: r.baseHz * 0.5, f1: 36, type: 'sine', gain: 0.7, attack: 0.003 });
          addNoise({ start: t0 + off, len: 0.09, gain: 0.65, filterType: 'bandpass', f0: 1400, q: 1.2 });
        });
        break;
      }

      case 'dramatic_chipmunk': {
        const hits = [
          [0, 0.24, r.baseHz],
          [0.32, 0.24, r.baseHz * 1.06],
          [0.64, Math.max(0.7, dur - 0.64), r.baseHz * 1.498],
        ] as const;
        hits.forEach(([off, len, hz]) => {
          addTone({ start: t0 + off, len, f0: hz, f1: hz * 0.99, type: 'sawtooth', gain: 0.42, filterType: 'lowpass', filterHz: 1850 });
          addTone({ start: t0 + off, len, f0: hz * 1.5, f1: hz * 1.49, type: 'sawtooth', gain: 0.3, filterType: 'lowpass', filterHz: 1900 });
          addTone({ start: t0 + off, len, f0: hz * 0.5, f1: hz * 0.5, type: 'triangle', gain: 0.4 });
        });
        break;
      }

      case 'fbi_knock': {
        // 3 wooden door knocks + smash + wee-woo siren
        [0, 0.19, 0.38].forEach((off) => {
          addTone({ start: t0 + off, len: 0.09, f0: 195, f1: 72, type: 'triangle', gain: 0.75, attack: 0.002 });
          addNoise({ start: t0 + off, len: 0.05, gain: 0.55, filterType: 'bandpass', f0: 950, q: 1.8 });
        });
        // Door crash + siren
        addNoise({ start: t0 + 0.62, len: 0.45, gain: 0.85, filterType: 'lowpass', f0: 2600, f1: 260 });
        addTone({ start: t0 + 0.62, len: 0.35, f0: 130, f1: 36, type: 'sine', gain: 0.8, attack: 0.002 });
        addTone({ start: t0 + 0.72, len: Math.max(0.55, dur - 0.72), f0: 760, f1: 760, type: 'sawtooth', gain: 0.32, filterType: 'bandpass', filterHz: 1450, lfoHz: 3.4, lfoDepth: 230 });
        break;
      }

      case 'bruh_thud': {
        // Formant male "BRUH" + sub thud
        addTone({ start: t0, len: 0.48, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.55, filterType: 'bandpass', filterHz: 620, filterEndHz: 460, filterQ: 4.2, lfoHz: 14, lfoDepth: 6 });
        addTone({ start: t0, len: 0.48, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.4, filterType: 'bandpass', filterHz: 1180, filterEndHz: 980, filterQ: 4.0 });
        addTone({ start: t0, len: dur, f0: 130, f1: 32, type: 'sine', gain: 0.75, attack: 0.003 });
        break;
      }

      case 'huh_vocal': {
        // High-pitched rising nasal "HUH?!"
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.52, filterType: 'bandpass', filterHz: 750, filterEndHz: 1480, filterQ: 4.5, attack: 0.01 });
        addTone({ start: t0, len: dur, f0: r.baseHz * 1.005, f1: r.endHz * 1.005, type: 'triangle', gain: 0.32, filterType: 'bandpass', filterHz: 1850, filterEndHz: 2300, filterQ: 3.5 });
        break;
      }

      case 'boowomp': {
        // Expressive rubbery downward muted wah
        addTone({
          start: t0,
          len: dur,
          f0: r.baseHz,
          f1: r.endHz,
          type: 'sawtooth',
          gain: 0.58,
          filterType: 'bandpass',
          filterHz: 880,
          filterEndHz: 260,
          filterQ: 3.6,
          lfoHz: 8,
          lfoDepth: 12,
        });
        addTone({ start: t0, len: dur, f0: r.baseHz * 0.5, f1: r.endHz * 0.5, type: 'triangle', gain: 0.34 });
        break;
      }

      case 'win_error': {
        // Crisp iconic Eb major chime
        [
          [0, 0.2, 622.25],
          [0.01, 0.2, 466.16],
          [0.14, Math.max(0.45, dur - 0.14), 622.25],
          [0.14, Math.max(0.45, dur - 0.14), 932.33],
        ].forEach(([off, len, hz]) => {
          addTone({ start: t0 + off, len, f0: hz, f1: hz, type: 'triangle', gain: 0.34, attack: 0.004 });
        });
        break;
      }

      case 'discord_ping': {
        // Realistic woodblock/marimba notification double-pop!
        addTone({ start: t0, len: 0.09, f0: 1046.5, f1: 1046.5, type: 'sine', gain: 0.55, attack: 0.002 });
        addTone({ start: t0, len: 0.05, f0: 2093, f1: 2093, type: 'triangle', gain: 0.2, attack: 0.002 });
        addTone({ start: t0 + 0.095, len: 0.2, f0: 1318.5, f1: 1318.5, type: 'sine', gain: 0.58, attack: 0.002 });
        addTone({ start: t0 + 0.095, len: 0.09, f0: 2637, f1: 2637, type: 'triangle', gain: 0.22, attack: 0.002 });
        break;
      }

      case 'rizz_chord': {
        // Warm neo-soul Fmaj9 electric piano chord
        [174.61, 261.63, 329.63, 392.0, 440.0].forEach((hz) => {
          addTone({
            start: t0,
            len: dur,
            f0: hz,
            f1: hz * 0.998,
            type: 'sine',
            gain: 0.24,
            attack: 0.025,
            lfoHz: 4.2,
            lfoDepth: 2.5,
          });
          addTone({ start: t0, len: 0.25, f0: hz * 2, f1: hz * 2, type: 'triangle', gain: 0.08, attack: 0.006 });
        });
        break;
      }

      case 'coffin_riff': {
        const notes = [440, 440, 587.33, 523.25, 493.88, 440, 493.88, 523.25];
        const step = dur / notes.length;
        notes.forEach((hz, i) => {
          addTone({ start: t0 + i * step, len: step * 0.85, f0: hz, f1: hz, type: 'sawtooth', gain: 0.34, filterType: 'lowpass', filterHz: 2600 });
          if (i % 2 === 0) {
            addTone({ start: t0 + i * step, len: 0.12, f0: 120, f1: 42, type: 'sine', gain: 0.65, attack: 0.002 });
          }
        });
        break;
      }

      case 'phonk_riff':
      case 'sigma_drop': {
        const seq = [1, 1, 1.189, 1, 1.335, 1.189, 0.89, 1];
        const step = dur / seq.length;
        seq.forEach((ratio, i) => {
          const hz = Math.max(380, r.baseHz) * ratio;
          addTone({ start: t0 + i * step, len: step * 0.72, f0: hz, f1: hz, type: 'square', gain: 0.3, attack: 0.002 });
          addTone({ start: t0 + i * step, len: step * 0.72, f0: hz * 1.48, f1: hz * 1.48, type: 'square', gain: 0.22, attack: 0.002 });
          if (i === 0 || i === 4) {
            addTone({ start: t0 + i * step, len: 0.32, f0: 130, f1: 34, type: 'sine', gain: 0.85, attack: 0.002 });
          }
        });
        break;
      }

      case 'seinfeld_slap': {
        const notes = [110, 146.83, 164.81, 130.81, 146.83, 164.81, 196];
        const step = dur / notes.length;
        notes.forEach((hz, i) => {
          addTone({ start: t0 + i * step, len: step * 0.75, f0: hz, f1: hz * 0.99, type: 'sawtooth', gain: 0.45, filterType: 'bandpass', filterHz: 850, filterEndHz: 320, filterQ: 2.5, attack: 0.002 });
          addNoise({ start: t0 + i * step, len: 0.03, gain: 0.3, filterType: 'highpass', f0: 2500 });
        });
        break;
      }

      case 'cartoon_slip': {
        addTone({ start: t0, len: 0.16, f0: 360, f1: 1450, type: 'sine', gain: 0.45 });
        addTone({ start: t0 + 0.17, len: 0.52, f0: 1420, f1: 190, type: 'sine', gain: 0.55 });
        addTone({ start: t0 + 0.72, len: 0.16, f0: 260, f1: 58, type: 'triangle', gain: 0.8, attack: 0.002 });
        addNoise({ start: t0 + 0.72, len: Math.max(0.3, dur - 0.72), gain: 0.72, filterType: 'highpass', f0: 1800 });
        break;
      }

      case 'goofy_yell': {
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'sawtooth', gain: 0.46, filterType: 'bandpass', filterHz: 1100, filterEndHz: 520, filterQ: 3.2, lfoHz: 17, lfoDepth: 75 });
        break;
      }

      case 'cartoon_run': {
        const steps = 11;
        const step = (dur * 0.72) / steps;
        for (let i = 0; i < steps; i++) {
          const hz = 240 + (i % 3) * 85 + i * 24;
          addTone({ start: t0 + i * step, len: step * 0.8, f0: hz, f1: hz * 0.65, type: 'sine', gain: 0.55, attack: 0.002 });
        }
        addTone({ start: t0 + dur * 0.74, len: dur * 0.26, f0: 520, f1: 2400, type: 'sine', gain: 0.5 });
        break;
      }

      case 'nani_zap': {
        addTone({ start: t0, len: 0.28, f0: 2200, f1: 880, type: 'sawtooth', gain: 0.48, filterType: 'bandpass', filterHz: 2400, filterQ: 3 });
        addTone({ start: t0 + 0.16, len: Math.max(0.35, dur - 0.16), f0: 145, f1: 30, type: 'sine', gain: 0.88, attack: 0.002 });
        addNoise({ start: t0, len: 0.18, gain: 0.55, filterType: 'highpass', f0: 3200 });
        break;
      }

      case 'crowd_ohhh': {
        [185, 233, 277, 349].forEach((hz) => {
          addTone({ start: t0, len: dur, f0: hz * 0.86, f1: hz * 1.12, type: 'sawtooth', gain: 0.22, filterType: 'bandpass', filterHz: 620, filterEndHz: 1120, filterQ: 2.5, lfoHz: 6, lfoDepth: 12 });
        });
        addNoise({ start: t0, len: dur, gain: 0.52, filterType: 'bandpass', f0: 900, f1: 1800, q: 1.0 });
        break;
      }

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
        addTone({ start: t0 + 0.03, len: Math.max(0.12, dur - 0.03), f0: r.baseHz * 0.94, f1: r.endHz * 0.92, type: 'sawtooth', gain: 0.32, filterType: 'bandpass', filterHz: 640, filterQ: 3.0, lfoHz: 7.5, lfoDepth: 14 });
        addNoise({ start: t0, len: dur, gain: 0.16, filterType: 'bandpass', f0: 700, q: 1.8 });
        break;
      }

      case 'vine_boom':
      case 'sub_drop': {
        addTone({ start: t0, len: dur, f0: Math.max(95, r.baseHz), f1: 28, type: 'sine', gain: 0.92, attack: 0.003 });
        addTone({ start: t0, len: dur * 0.72, f0: Math.max(125, r.baseHz * 1.45), f1: 42, type: 'triangle', gain: 0.52, attack: 0.003 });
        addNoise({ start: t0, len: 0.16, gain: 0.5, filterType: 'lowpass', f0: 680, f1: 110 });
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
            filterEndHz: idx === 3 ? 420 : 1100,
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
          len: dur * 0.62,
          f0: r.baseHz,
          f1: r.endHz,
          type: 'sawtooth',
          gain: 0.65,
          filterType: 'lowpass',
          filterHz: 420,
          lfoHz: r.modHz,
          lfoDepth: r.modDepth,
        });
        addNoise({ start: t0, len: dur * 0.55, gain: 0.42, filterType: 'bandpass', f0: 260, q: 2.2 });
        break;
      }

      case 'record_scratch': {
        addTone({ start: t0, len: dur * 0.45, f0: r.baseHz * 1.4, f1: r.baseHz * 0.35, type: 'sawtooth', gain: 0.45, lfoHz: 42, lfoDepth: 190 });
        addTone({ start: t0 + dur * 0.45, len: dur * 0.55, f0: r.baseHz * 0.4, f1: r.baseHz * 1.6, type: 'sawtooth', gain: 0.4, lfoHz: 36, lfoDepth: 210 });
        addNoise({ start: t0, len: dur, gain: 0.32, filterType: 'bandpass', f0: 1900, q: 2 });
        break;
      }

      case 'bonk':
      case 'slap': {
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'triangle', gain: 0.72, attack: 0.002 });
        addTone({ start: t0, len: dur * 0.45, f0: r.baseHz * 1.85, f1: r.endHz * 1.3, type: 'sine', gain: 0.34, attack: 0.002 });
        addNoise({ start: t0, len: Math.min(0.11, dur), gain: 0.62, filterType: 'bandpass', f0: 1700, q: 1.4 });
        break;
      }

      case 'boing': {
        addTone({ start: t0, len: dur, f0: r.baseHz, f1: r.endHz, type: 'sine', gain: 0.62, lfoHz: r.modHz, lfoDepth: r.modDepth });
        addTone({ start: t0, len: dur * 0.85, f0: r.baseHz * 2, f1: r.endHz * 2, type: 'triangle', gain: 0.25, lfoHz: r.modHz, lfoDepth: r.modDepth * 1.4 });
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
        addNoise({ start: t0 + dur * 0.32, len: dur * 0.45, gain: 0.78, filterType: 'bandpass', f0: 2600, f1: 900, q: 1.5 });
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
          gain: 0.8,
          filterType: r.archetype === 'explosion' ? 'lowpass' : 'highpass',
          f0: r.archetype === 'explosion' ? 1400 : 1800,
          f1: r.archetype === 'explosion' ? 140 : 4200,
        });
        addTone({ start: t0, len: dur * 0.7, f0: r.baseHz, f1: 30, type: 'sine', gain: 0.7 });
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
