import { DustdownCharacterSpec } from './dustdownConfig';

class DustdownAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windNode: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stopWind();
  }

  public startWind(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.windNode) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.Q.setValueAtTime(1.8, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.022, ctx.currentTime);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.windNode = src;
    this.windGain = gain;
  }

  public stopWind(): void {
    if (this.windNode) {
      try {
        this.windNode.stop();
        this.windNode.disconnect();
      } catch {
        // ignore
      }
      this.windNode = null;
    }
    if (this.windGain) {
      try {
        this.windGain.disconnect();
      } catch {
        // ignore
      }
      this.windGain = null;
    }
  }

  private scheduleNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    volume: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.001, volume), startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public playShot(kind: DustdownCharacterSpec['weaponKind'], volume = 0.28): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Supersonic powder crack transient
    this.scheduleNoiseBurst(
      ctx,
      now,
      kind === 'shotgun' ? 0.38 : kind === 'rifle' ? 0.28 : 0.22,
      'bandpass',
      kind === 'shotgun' ? 580 : kind === 'rifle' ? 1850 : 1280,
      kind === 'shotgun' ? 0.45 : 0.75,
      volume * (kind === 'shotgun' ? 1.25 : 0.98)
    );

    // 2. High crisp metallic hammer snap
    this.scheduleNoiseBurst(ctx, now, 0.045, 'highpass', 3200, 0.7, volume * 0.42);

    // 3. Sub-bass chest thump recoil body
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const oscGain = ctx.createGain();
    osc.frequency.setValueAtTime(kind === 'shotgun' ? 155 : kind === 'rifle' ? 210 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (kind === 'shotgun' ? 0.22 : 0.14));
    oscGain.gain.setValueAtTime(volume * (kind === 'shotgun' ? 1.05 : 0.8), now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'shotgun' ? 0.24 : 0.16));
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // 4. Cinematic Western canyon slap-back echoes
    this.scheduleNoiseBurst(
      ctx,
      now + 0.19,
      0.34,
      'lowpass',
      kind === 'shotgun' ? 680 : 920,
      0.6,
      volume * 0.22
    );
    this.scheduleNoiseBurst(
      ctx,
      now + 0.42,
      0.42,
      'lowpass',
      540,
      0.6,
      volume * 0.11
    );

    // 5. Delayed subtle brass shell casing clink
    if (kind !== 'shotgun') {
      const clinkTime = now + 0.28 + Math.random() * 0.12;
      const clink = ctx.createOscillator();
      const cg = ctx.createGain();
      clink.type = 'sine';
      clink.frequency.setValueAtTime(4200 + Math.random() * 900, clinkTime);
      clink.frequency.exponentialRampToValueAtTime(3100, clinkTime + 0.04);
      cg.gain.setValueAtTime(volume * 0.08, clinkTime);
      cg.gain.exponentialRampToValueAtTime(0.001, clinkTime + 0.045);
      clink.connect(cg);
      cg.connect(ctx.destination);
      clink.start(clinkTime);
      clink.stop(clinkTime + 0.05);
    }
  }

  public playWoodImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleNoiseBurst(ctx, now, 0.075, 'bandpass', 780, 1.4, 0.12);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playFootstep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Gravelly dirt boot crunch
    this.scheduleNoiseBurst(
      ctx,
      now,
      0.065,
      'bandpass',
      420 + Math.random() * 140,
      1.1,
      0.055
    );
  }

  public playAdsClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleNoiseBurst(ctx, now, 0.032, 'highpass', 1800, 1.5, 0.045);
  }

  public playHit(isHeadshot = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp meaty impact + headshot metallic ping
    this.scheduleNoiseBurst(ctx, now, 0.055, 'lowpass', 650, 1, 0.14);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isHeadshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isHeadshot ? 1480 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2120 : 280, now + 0.09);
    gain.gain.setValueAtTime(isHeadshot ? 0.18 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playKill(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Resonant high-noon town bell chord
    [440, 659.25, 880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.03;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09 / (idx * 0.35 + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Tactile revolver chamber open + brass clicks + latch snap
    [0, 0.16, 0.34, 0.52].forEach((offset, i) => {
      const t = now + offset;
      this.scheduleNoiseBurst(ctx, t, 0.03, 'highpass', 2200 + i * 260, 1.8, 0.07);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(760 + i * 190, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.045);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  public playSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(329.63, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }
}

export const dustdownAudio = new DustdownAudioEngine();
