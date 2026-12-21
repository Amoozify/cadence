import { StrikeZoneCharacterId } from './strikeZoneConfig';

class StrikeZoneAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public unlock(): void {
    if (!this.enabled || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 0.8);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    q: number,
    volume: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, startTime);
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

  public playShoot(characterId: StrikeZoneCharacterId, volumeScale = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = Math.max(0.03, Math.min(1, volumeScale));

    if (characterId === 'titan') {
      // Heavy tactical 12-gauge shotgun boom + pump echo
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.2);
      g.gain.setValueAtTime(0.24 * v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
      this.playFilteredNoise(ctx, now, 0.24, 820, 'lowpass', 0.6, 0.28 * v);
      this.playFilteredNoise(ctx, now, 0.04, 2800, 'highpass', 0.8, 0.14 * v);
      this.playFilteredNoise(ctx, now + 0.14, 0.22, 620, 'lowpass', 0.7, 0.09 * v);
      return;
    }

    if (characterId === 'valkyrie') {
      // Supersonic marksman rifle crack + tail reflection
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(840, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.24);
      g.gain.setValueAtTime(0.2 * v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
      this.playFilteredNoise(ctx, now, 0.18, 2200, 'bandpass', 0.7, 0.22 * v);
      this.playFilteredNoise(ctx, now, 0.045, 3600, 'highpass', 0.8, 0.15 * v);
      this.playFilteredNoise(ctx, now + 0.16, 0.28, 780, 'lowpass', 0.6, 0.08 * v);
      return;
    }

    if (characterId === 'phantom') {
      // Punchy suppressed-style tactical SMG snap + brass clink
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.06);
      g.gain.setValueAtTime(0.09 * v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
      this.playFilteredNoise(ctx, now, 0.065, 1950, 'bandpass', 0.9, 0.13 * v);
      this.playFilteredNoise(ctx, now, 0.025, 3800, 'highpass', 1.2, 0.07 * v);
      return;
    }

    // Vanguard heavy assault carbine (layered thump + crack + chamber echo)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.095);
    g.gain.setValueAtTime(0.14 * v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.115);
    this.playFilteredNoise(ctx, now, 0.095, 1450, 'bandpass', 0.75, 0.16 * v);
    this.playFilteredNoise(ctx, now, 0.03, 3200, 'highpass', 0.9, 0.09 * v);
    this.playFilteredNoise(ctx, now + 0.11, 0.16, 700, 'lowpass', 0.7, 0.045 * v);
  }

  public playHitMarker(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playFilteredNoise(ctx, now, 0.04, 1100, 'bandpass', 1.2, 0.1);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1680, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.045);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playKill(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 880, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playReload(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14, 0.28].forEach((offset, i) => {
      this.playFilteredNoise(ctx, now + offset, 0.032, 2200 + i * 350, 'highpass', 1.5, 0.07);
    });
  }

  public playDash(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playFilteredNoise(ctx, ctx.currentTime, 0.16, 980, 'bandpass', 0.85, 0.15);
  }

  public playPickup(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playSelect(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}

export const strikeZoneAudio = new StrikeZoneAudioEngine();
