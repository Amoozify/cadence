// Real-time Web Audio API Voice Changer DSP Engine
import { VoiceChangerPresetId } from './hangoutFeaturesStore';

export interface VoiceChangerMeta {
  id: VoiceChangerPresetId;
  label: string;
  emoji: string;
  tagline: string;
  accent: string;
}

export const VOICE_CHANGER_PRESETS: VoiceChangerMeta[] = [
  { id: 'normal', label: 'Natural', emoji: '🎙️', tagline: 'Clean original mic audio', accent: '#94A3B8' },
  { id: 'radio', label: 'Radio', emoji: '📻', tagline: 'Crisp walkie-talkie bandpass + crunch', accent: '#F59E0B' },
  { id: 'deep', label: 'Deep', emoji: '🦁', tagline: 'Warm bass trailer-voice low-end', accent: '#6366F1' },
  { id: 'chipmunk', label: 'Chipmunk', emoji: '🐿️', tagline: 'Bright squeaky high-formant sparkle', accent: '#EC4899' },
  { id: 'robot', label: 'Robot', emoji: '🤖', tagline: 'Ring-modulated metallic sci-fi synth', accent: '#22D3EE' },
  { id: 'underwater', label: 'Underwater', emoji: '🫧', tagline: 'Muffled sweeping submarine filter', accent: '#3B82F6' },
  { id: 'cave_echo', label: 'Cave Echo', emoji: '🦇', tagline: 'Cavernous multi-tap stereo echo', accent: '#A855F7' },
];

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(1, amount);
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export interface VoiceChangerSession {
  setEffect: (preset: VoiceChangerPresetId, intensity: number) => void;
  getLevel: () => number;
  stop: () => void;
}

export async function startVoiceChangerPreview(
  initialPreset: VoiceChangerPresetId,
  initialIntensity: number
): Promise<VoiceChangerSession> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  const dataArray = new Uint8Array(analyser.frequencyBinCount);

  const outputGain = ctx.createGain();
  outputGain.gain.value = 0.85;
  outputGain.connect(analyser);
  analyser.connect(ctx.destination);

  let activeNodes: AudioNode[] = [];
  let activeOscillators: OscillatorNode[] = [];

  const disconnectFx = () => {
    source.disconnect();
    activeOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore stopped oscillator
      }
    });
    activeOscillators = [];
    activeNodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    });
    activeNodes = [];
  };

  const applyEffect = (preset: VoiceChangerPresetId, intensityPct: number) => {
    disconnectFx();
    const k = Math.max(0.1, Math.min(1, intensityPct / 100));

    if (preset === 'normal') {
      source.connect(outputGain);
      return;
    }

    if (preset === 'radio') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 1.4 + k * 2.2;

      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(12 + k * 55);
      shaper.oversample = '2x';

      const boost = ctx.createGain();
      boost.gain.value = 1.15;

      source.connect(bp);
      bp.connect(shaper);
      shaper.connect(boost);
      boost.connect(outputGain);
      activeNodes = [bp, shaper, boost];
      return;
    }

    if (preset === 'deep') {
      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 210;
      lowShelf.gain.value = 8 + k * 12;

      const lowPass = ctx.createBiquadFilter();
      lowPass.type = 'lowpass';
      lowPass.frequency.value = 1800 - k * 700;

      const midCut = ctx.createBiquadFilter();
      midCut.type = 'peaking';
      midCut.frequency.value = 900;
      midCut.gain.value = -4 * k;

      source.connect(lowShelf);
      lowShelf.connect(midCut);
      midCut.connect(lowPass);
      lowPass.connect(outputGain);
      activeNodes = [lowShelf, midCut, lowPass];
      return;
    }

    if (preset === 'chipmunk') {
      const highPass = ctx.createBiquadFilter();
      highPass.type = 'highpass';
      highPass.frequency.value = 380 + k * 340;

      const highShelf = ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 1900;
      highShelf.gain.value = 7 + k * 10;

      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.value = 2800 + k * 900;
      peak.Q.value = 2.1;
      peak.gain.value = 8 * k;

      source.connect(highPass);
      highPass.connect(highShelf);
      highShelf.connect(peak);
      peak.connect(outputGain);
      activeNodes = [highPass, highShelf, peak];
      return;
    }

    if (preset === 'robot') {
      const modGain = ctx.createGain();
      modGain.gain.value = 0.2;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 45 + k * 60;

      const oscDepth = ctx.createGain();
      oscDepth.gain.value = 0.75 * k;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 1.1;

      osc.connect(oscDepth);
      oscDepth.connect(modGain.gain);
      osc.start();

      source.connect(bp);
      bp.connect(modGain);
      modGain.connect(outputGain);
      activeOscillators = [osc];
      activeNodes = [bp, modGain, oscDepth];
      return;
    }

    if (preset === 'underwater') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540 - k * 180;
      lp.Q.value = 3 + k * 5;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 1.4 + k * 2.1;

      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 180 * k;

      lfo.connect(lfoDepth);
      lfoDepth.connect(lp.frequency);
      lfo.start();

      source.connect(lp);
      lp.connect(outputGain);
      activeOscillators = [lfo];
      activeNodes = [lp, lfoDepth];
      return;
    }

    if (preset === 'cave_echo') {
      const dry = ctx.createGain();
      dry.gain.value = 0.85;
      const wet = ctx.createGain();
      wet.gain.value = 0.35 + k * 0.45;

      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.24 + k * 0.16;

      const feedback = ctx.createGain();
      feedback.gain.value = Math.min(0.68, 0.32 + k * 0.34);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;

      source.connect(dry);
      dry.connect(outputGain);

      source.connect(delay);
      delay.connect(lp);
      lp.connect(feedback);
      feedback.connect(delay);
      lp.connect(wet);
      wet.connect(outputGain);
      activeNodes = [dry, wet, delay, feedback, lp];
    }
  };

  applyEffect(initialPreset, initialIntensity);

  return {
    setEffect: (preset, intensity) => applyEffect(preset, intensity),
    getLevel: () => {
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
      return Math.min(100, Math.round((sum / dataArray.length) * 1.4));
    },
    stop: () => {
      disconnectFx();
      outputGain.disconnect();
      analyser.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close().catch(() => undefined);
    },
  };
}
