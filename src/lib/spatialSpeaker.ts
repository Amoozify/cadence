export interface SpatialListenerPose {
  x: number;
  y: number;
  z: number;
  fwdX: number;
  fwdY: number;
  fwdZ: number;
  upX: number;
  upY: number;
  upZ: number;
  isOutdoors: boolean;
}

export interface SpatialSpeakerTrack {
  id: string;
  title: string;
  artist: string;
  streamUrl: string;
  artworkUrl?: string;
  isLive?: boolean;
}

/**
 * True 3D Spatial Audio Engine for the Server Villa twin speakers.
 * Routes audio through Web Audio API:
 *   MediaElement -> LowPassFilter (outdoor wall muffling)
 *                -> HRTF PannerNode (distance attenuation + stereo head tracking)
 *                -> Dry Gain + ConvolverNode grand-hall reverb Wet Gain
 *                -> Master Gain -> AnalyserNode (drives 3D bass pulse on the speakers)
 *
 * Gracefully falls back to non-CORS HTMLAudioElement with manual distance attenuation
 * if a third-party radio stream blocks Web Audio CORS headers.
 */
export class VillaSpatialSpeaker {
  private audioEl: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private pannerNode: PannerNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  private masterVolume = 0.7;
  private isMuted = false;
  private spatialEnabled = true;
  private corsFallbackMode = false;
  private currentTrack: SpatialSpeakerTrack | null = null;
  private lastPose: SpatialListenerPose = {
    x: 0,
    y: 1.5,
    z: 4.5,
    fwdX: 0,
    fwdY: 0,
    fwdZ: -1,
    upX: 0,
    upY: 1,
    upZ: 0,
    isOutdoors: false,
  };
  private fakePulsePhase = 0;
  private playToken = 0;

  private onStateChange?: (state: { isPlaying: boolean; error: string | null }) => void;

  // Acoustic center between the twin studio speakers on the cinema stage
  private readonly speakerPos = { x: 0, y: 1.65, z: -12.45 };

  constructor(onStateChange?: (state: { isPlaying: boolean; error: string | null }) => void) {
    this.onStateChange = onStateChange;
  }

  private ensureAudioElement(useCors: boolean): HTMLAudioElement {
    if (this.audioEl && ((useCors && this.audioEl.crossOrigin === 'anonymous') || (!useCors && !this.audioEl.crossOrigin))) {
      return this.audioEl;
    }
    this.teardownElement();
    const el = new Audio();
    el.preload = 'auto';
    el.loop = true;
    if (useCors) {
      el.crossOrigin = 'anonymous';
    }
    el.addEventListener('play', () => {
      if (this.audioEl !== el || !this.currentTrack) return;
      this.onStateChange?.({ isPlaying: true, error: null });
    });
    el.addEventListener('pause', () => {
      if (this.audioEl !== el) return;
      this.onStateChange?.({ isPlaying: false, error: null });
    });
    this.audioEl = el;
    return el;
  }

  private buildRoomImpulse(ctx: AudioContext, durationSec = 2.0, decay = 2.4): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Subtle early reflections boost for realistic villa hall acoustics
        const early = i < sampleRate * 0.045 ? 1.3 : 1.0;
        data[i] = (Math.random() * 2 - 1) * env * early * 0.6;
      }
    }
    return impulse;
  }

  private ensureAudioGraph(el: HTMLAudioElement): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    if (this.sourceNode) return;

    const ctx = this.ctx;
    const source = ctx.createMediaElementSource(el);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 18000;
    filter.Q.value = 0.65;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 5.2;
    panner.maxDistance = 48;
    panner.rolloffFactor = 1.15;
    panner.coneInnerAngle = 150;
    panner.coneOuterAngle = 250;
    panner.coneOuterGain = 0.55;
    panner.positionX.value = this.speakerPos.x;
    panner.positionY.value = this.speakerPos.y;
    panner.positionZ.value = this.speakerPos.z;
    panner.orientationX.value = 0;
    panner.orientationY.value = 0;
    panner.orientationZ.value = 1;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.buildRoomImpulse(ctx, 2.0, 2.6);

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.88;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.24;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.isMuted ? 0 : this.masterVolume;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;

    source.connect(filter);
    filter.connect(panner);
    panner.connect(dryGain);
    panner.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(masterGain);
    wetGain.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.sourceNode = source;
    this.filterNode = filter;
    this.pannerNode = panner;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.masterGain = masterGain;
    this.analyser = analyser;
    this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    this.applySpatialMode();
    this.updateListener(this.lastPose);
  }

  private teardownElement(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
      } catch {
        // ignore
      }
      this.audioEl = null;
    }
  }

  private applySpatialMode(): void {
    if (!this.ctx || !this.pannerNode || !this.dryGain || !this.wetGain || !this.filterNode) {
      return;
    }
    const now = this.ctx.currentTime;
    if (this.spatialEnabled) {
      this.pannerNode.rolloffFactor = 1.15;
      this.pannerNode.refDistance = 5.2;
      this.wetGain.gain.setTargetAtTime(this.lastPose.isOutdoors ? 0.08 : 0.25, now, 0.15);
      this.dryGain.gain.setTargetAtTime(0.88, now, 0.15);
      this.filterNode.frequency.setTargetAtTime(this.lastPose.isOutdoors ? 1450 : 18000, now, 0.18);
    } else {
      this.pannerNode.rolloffFactor = 0;
      this.wetGain.gain.setTargetAtTime(0, now, 0.1);
      this.dryGain.gain.setTargetAtTime(1.0, now, 0.1);
      this.filterNode.frequency.setTargetAtTime(20000, now, 0.1);
    }
  }

  public async playTrack(track: SpatialSpeakerTrack, startOffsetSec = 0): Promise<boolean> {
    const token = ++this.playToken;
    this.currentTrack = track;
    this.corsFallbackMode = false;

    const isBlob = track.streamUrl.startsWith('blob:');
    try {
      const el = this.ensureAudioElement(!isBlob);
      this.ensureAudioGraph(el);
      el.loop = !track.isLive;
      el.src = track.streamUrl;
      if (startOffsetSec > 2 && !track.isLive) {
        try {
          el.currentTime = startOffsetSec;
        } catch {
          // ignore before metadata
        }
      }
      await el.play();
      if (token !== this.playToken) {
        el.pause();
        return false;
      }
      this.setVolume(this.masterVolume);
      this.onStateChange?.({ isPlaying: true, error: null });
      return true;
    } catch {
      if (token !== this.playToken) {
        return false;
      }
      // Fallback without crossOrigin so third-party non-CORS radio streams still play smoothly
      try {
        this.corsFallbackMode = true;
        const el = this.ensureAudioElement(false);
        el.loop = !track.isLive;
        el.src = track.streamUrl;
        await el.play();
        if (token !== this.playToken) {
          el.pause();
          return false;
        }
        this.applyFallbackVolume();
        this.onStateChange?.({ isPlaying: true, error: null });
        return true;
      } catch {
        if (token === this.playToken) {
          this.onStateChange?.({
            isPlaying: false,
            error: 'Could not play this audio stream. Try another track or live station.',
          });
        }
        return false;
      }
    }
  }

  public togglePlayPause(): boolean {
    const el = this.audioEl;
    if (!el || !this.currentTrack) return false;
    if (el.paused) {
      const token = ++this.playToken;
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      void el
        .play()
        .then(() => {
          if (token !== this.playToken) el.pause();
        })
        .catch(() => undefined);
      return true;
    }
    this.pause();
    return false;
  }

  public pause(): void {
    this.playToken++;
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    this.onStateChange?.({ isPlaying: false, error: null });
  }

  public stop(): void {
    this.playToken++;
    this.currentTrack = null;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
    this.onStateChange?.({ isPlaying: false, error: null });
  }

  public setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.04
      );
    } else {
      this.applyFallbackVolume();
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.setVolume(this.masterVolume);
  }

  public setSpatialEnabled(enabled: boolean): void {
    this.spatialEnabled = enabled;
    this.applySpatialMode();
    if (this.corsFallbackMode) {
      this.applyFallbackVolume();
    }
  }

  public isPlaying(): boolean {
    return Boolean(this.audioEl && !this.audioEl.paused);
  }

  public getCurrentTime(): number {
    return this.audioEl?.currentTime || 0;
  }

  public getDistanceToSpeakers(): number {
    const dx = this.lastPose.x - this.speakerPos.x;
    const dy = this.lastPose.y - this.speakerPos.y;
    const dz = this.lastPose.z - this.speakerPos.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private applyFallbackVolume(): void {
    const el = this.audioEl;
    if (!el) return;
    if (this.isMuted) {
      el.volume = 0;
      return;
    }
    if (!this.spatialEnabled) {
      el.volume = this.masterVolume;
      return;
    }
    const dist = this.getDistanceToSpeakers();
    const att = 5.5 / Math.max(5.5, dist);
    const outdoorFactor = this.lastPose.isOutdoors ? 0.45 : 1.0;
    el.volume = Math.max(0.04, Math.min(1, this.masterVolume * att * outdoorFactor));
  }

  public updateListener(pose: SpatialListenerPose): void {
    this.lastPose = pose;
    if (this.corsFallbackMode) {
      this.applyFallbackVolume();
      return;
    }
    const ctx = this.ctx;
    if (!ctx || !this.filterNode || !this.wetGain || !this.pannerNode) return;

    const now = ctx.currentTime;
    const listener = ctx.listener;
    if (this.spatialEnabled) {
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(pose.x, now, 0.05);
        listener.positionY.setTargetAtTime(pose.y, now, 0.05);
        listener.positionZ.setTargetAtTime(pose.z, now, 0.05);
        listener.forwardX.setTargetAtTime(pose.fwdX, now, 0.05);
        listener.forwardY.setTargetAtTime(pose.fwdY, now, 0.05);
        listener.forwardZ.setTargetAtTime(pose.fwdZ, now, 0.05);
        listener.upX.setTargetAtTime(pose.upX, now, 0.05);
        listener.upY.setTargetAtTime(pose.upY, now, 0.05);
        listener.upZ.setTargetAtTime(pose.upZ, now, 0.05);
      } else {
        listener.setPosition(pose.x, pose.y, pose.z);
        listener.setOrientation(
          pose.fwdX,
          pose.fwdY,
          pose.fwdZ,
          pose.upX,
          pose.upY,
          pose.upZ
        );
      }
      // Subtle low-pass muffling when walking outside to pool/yard
      const targetFreq = pose.isOutdoors ? 1450 : 18000;
      this.filterNode.frequency.setTargetAtTime(targetFreq, now, 0.16);
      this.wetGain.gain.setTargetAtTime(pose.isOutdoors ? 0.08 : 0.25, now, 0.16);
    } else {
      if (listener.positionX) {
        listener.positionX.setTargetAtTime(0, now, 0.05);
        listener.positionY.setTargetAtTime(1.65, now, 0.05);
        listener.positionZ.setTargetAtTime(-11.4, now, 0.05);
        listener.forwardX.setTargetAtTime(0, now, 0.05);
        listener.forwardY.setTargetAtTime(0, now, 0.05);
        listener.forwardZ.setTargetAtTime(-1, now, 0.05);
      }
      this.filterNode.frequency.setTargetAtTime(20000, now, 0.1);
      this.wetGain.gain.setTargetAtTime(0, now, 0.1);
    }
  }

  /**
   * Returns normalized 0..1 bass/beat energy for driving 3D speaker cone vibration.
   */
  public getEnergyLevel(dt = 0.016): number {
    if (!this.isPlaying()) return 0;
    if (this.analyser && this.freqBins && !this.corsFallbackMode) {
      this.analyser.getByteFrequencyData(this.freqBins);
      let sum = 0;
      const bins = Math.min(12, this.freqBins.length);
      for (let i = 0; i < bins; i++) sum += this.freqBins[i];
      return Math.min(1, (sum / (bins * 255)) * 1.45);
    }
    // Gentle rhythmic pulse fallback for non-CORS streams
    this.fakePulsePhase += dt * 7.2;
    return 0.35 + Math.abs(Math.sin(this.fakePulsePhase)) * 0.45;
  }

  public dispose(): void {
    this.teardownElement();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.filterNode = null;
    this.pannerNode = null;
    this.dryGain = null;
    this.wetGain = null;
    this.masterGain = null;
    this.analyser = null;
    this.freqBins = null;
  }
}
