/**
 * Lightweight Web Audio synthesizer for Villa ambient soundscapes and fun SFX.
 * Zero external files required — works offline, zero CORS issues.
 */
export type AmbientSoundId = 'rain' | 'fireplace' | 'waves' | 'crickets';

export class VillaAmbienceEngine {
  private ctx: AudioContext | null = null;
  private active = new Map<AmbientSoundId, { gain: GainNode; stop: () => void }>();

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 3, brown = false): AudioBuffer {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      } else {
        data[i] = white * 0.5;
      }
    }
    return buf;
  }

  public setAmbient(id: AmbientSoundId, enabled: boolean, volume = 0.35): void {
    const existing = this.active.get(id);
    if (!enabled) {
      if (existing) {
        existing.stop();
        this.active.delete(id);
      }
      return;
    }
    if (existing) {
      const ctx = this.ctx;
      if (ctx) existing.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.15);
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(ctx.destination);

    if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 3, false);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      this.active.set(id, { gain, stop: () => { try { src.stop(); } catch { /* ignore */ } gain.disconnect(); } });
    } else if (id === 'fireplace') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 4, true);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      const crackleTimer = window.setInterval(() => {
        if (Math.random() > 0.55) return;
        const osc = ctx.createOscillator();
        const cg = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 900 + Math.random() * 1400;
        cg.gain.value = 0.04;
        osc.connect(cg);
        cg.connect(gain);
        osc.start();
        cg.gain.exponentialRampToValueAtTime(0.0005, ctx.currentTime + 0.035);
        osc.stop(ctx.currentTime + 0.04);
      }, 280);
      this.active.set(id, {
        gain,
        stop: () => {
          window.clearInterval(crackleTimer);
          try { src.stop(); } catch { /* ignore */ }
          gain.disconnect();
        },
      });
    } else if (id === 'waves') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 5, true);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 380;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      src.connect(filter);
      filter.connect(gain);
      src.start();
      lfo.start();
      this.active.set(id, {
        gain,
        stop: () => {
          try { src.stop(); lfo.stop(); } catch { /* ignore */ }
          gain.disconnect();
        },
      });
    } else {
      // crickets
      const timer = window.setInterval(() => {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const cg = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 4150 + Math.random() * 250;
        cg.gain.value = 0.0001;
        cg.gain.linearRampToValueAtTime(0.035, now + 0.02);
        cg.gain.linearRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(cg);
        cg.connect(gain);
        osc.start(now);
        osc.stop(now + 0.1);
      }, 650);
      this.active.set(id, {
        gain,
        stop: () => {
          window.clearInterval(timer);
          gain.disconnect();
        },
      });
    }
  }

  public playSfx(kind: 'doorbell' | 'cheers' | 'confetti' | 'firework' | 'coin' | 'splash' | 'camera' | 'boing'): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (freq: number, start: number, dur: number, vol = 0.14, type: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.linearRampToValueAtTime(vol, now + start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    switch (kind) {
      case 'doorbell':
        tone(659.25, 0, 0.35, 0.1);
        tone(523.25, 0.22, 0.55, 0.1);
        break;
      case 'cheers':
        tone(1760, 0, 0.22, 0.1, 'triangle');
        tone(2217, 0.04, 0.26, 0.08, 'sine');
        break;
      case 'confetti':
        tone(520, 0, 0.1, 0.12, 'triangle');
        tone(780, 0.05, 0.12, 0.1, 'triangle');
        tone(1040, 0.1, 0.2, 0.09, 'sine');
        break;
      case 'firework':
        tone(240, 0, 0.25, 0.12, 'sawtooth');
        tone(110, 0.28, 0.5, 0.16, 'triangle');
        break;
      case 'coin':
        tone(988, 0, 0.1, 0.1, 'square');
        tone(1319, 0.08, 0.22, 0.1, 'square');
        break;
      case 'splash':
        tone(180, 0, 0.18, 0.1, 'triangle');
        tone(340, 0.06, 0.15, 0.07, 'sine');
        break;
      case 'camera':
        tone(1200, 0, 0.04, 0.12, 'square');
        tone(600, 0.04, 0.06, 0.08, 'triangle');
        break;
      case 'boing': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      }
    }
  }

  public dispose(): void {
    this.active.forEach((v) => v.stop());
    this.active.clear();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
