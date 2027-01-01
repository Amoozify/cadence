import { supabaseAuth } from './supabase';
import {
  isSupabaseRealtimeFallbackEnabled,
  resolveVoiceSignalingEndpointOrder,
  type RealtimeTransport,
} from './realtimeConfig';

export type PeerConnectionMode = 'connecting' | 'p2p' | 'relay';

export interface StreamQualityStats {
  width: number;
  height: number;
  fps: number;
}

export type VoiceTurnStatus = 'idle' | 'loading' | 'ready' | 'unconfigured' | 'error';
export type VoiceSignalingStatus = 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface VoicePeerDiagnostic {
  uid: string;
  mode: PeerConnectionMode;
  pcState: string;
  iceState: string;
  sigState: string;
  candidateType: string;
  localCands: string;
  remoteCands: number;
  rxBytes: number;
  txBytes: number;
  wsRx: number;
  sdpRx: number;
  sdpTx: number;
  sdpErr: string | null;
  rttMs: number | null;
}

export interface VoiceDiagnosticSnapshot {
  transport: RealtimeTransport;
  signaling: VoiceSignalingStatus;
  signalingError: string | null;
  turn: VoiceTurnStatus;
  turnDetail: string;
  audioCtx: AudioContextState | 'none';
  micAttached: boolean;
  micEnabled: boolean;
  wsTx: number;
  peerCount: number;
  discoveredPeers: number;
  peers: VoicePeerDiagnostic[];
}

export type VoiceSignalPayload =
  | { kind: 'hello'; fromUid: string }
  | { kind: 'bye'; fromUid: string }
  | { kind: 'screen-stop'; fromUid: string }
  | { kind: 'request-screen'; fromUid: string; toUid: string }
  | { kind: 'screen-watching'; fromUid: string; toUid: string; watching: boolean }
  | { kind: 'screen-viewers'; fromUid: string; viewerUids: string[] }
  | { kind: 'screen-ack-p2p'; fromUid: string; toUid: string }
  | { kind: 'screen-frame-ack'; fromUid: string; toUid: string; seq: number }
  | {
      kind: 'screen-frame';
      fromUid: string;
      seq?: number;
      w: number;
      h: number;
      data: string;
    }
  | {
      kind: 'audio-pcm';
      fromUid: string;
      sr: number;
      seq?: number;
      data: string;
    }
  | {
      kind: 'relay-needed';
      fromUid: string;
      toUid: string;
      needed: boolean;
    }
  | {
      kind: 'soundboard-play';
      fromUid: string;
      fromName: string;
      padId: string;
      padName: string;
      padEmoji: string;
      sentAtMs: number;
    }
  | {
      kind: 'sdp';
      fromUid: string;
      toUid: string;
      description: RTCSessionDescriptionInit;
    }
  | {
      kind: 'ice';
      fromUid: string;
      toUid: string;
      candidate: RTCIceCandidateInit;
    };

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
];

const ICE_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedTurnIceServers: RTCIceServer[] | null = null;
let cachedTurnExpiresAt = 0;
let turnFetchInFlight: Promise<RTCIceServer[]> | null = null;
let cachedTurnStatus: VoiceTurnStatus = 'idle';
let cachedTurnDetail = '';

function formatRtcError(err: unknown): string {
  const raw = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  return raw
    .replace(/Failed to execute '[^']+' on 'RTCPeerConnection':\s*/i, '')
    .trim()
    .slice(0, 160);
}

function hasTurnUrls(servers: RTCIceServer[]): boolean {
  return servers.some((s) => {
    const urls = Array.isArray(s.urls) ? s.urls : [s.urls];
    return urls.some(
      (u) =>
        typeof u === 'string' &&
        (u.startsWith('turn:') || u.startsWith('turns:'))
    );
  });
}

async function fetchDynamicIceServers(): Promise<RTCIceServer[]> {
  if (cachedTurnIceServers && cachedTurnExpiresAt > Date.now()) {
    return cachedTurnIceServers;
  }
  if (turnFetchInFlight) {
    return turnFetchInFlight;
  }
  cachedTurnStatus = 'loading';
  cachedTurnDetail = '';
  turnFetchInFlight = (async () => {
    try {
      const session = await supabaseAuth.ensureFreshSession().catch(() => null);
      const token = session?.access_token;
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/turn/credentials', {
        method: 'GET',
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errBody = (await res.json()) as { error?: string; message?: string };
          const msg = errBody?.error || errBody?.message;
          if (typeof msg === 'string' && msg.trim()) {
            detail = `HTTP ${res.status}: ${msg.trim().slice(0, 80)}`;
          }
        } catch {
          // Ignore non-JSON error body
        }
        cachedTurnStatus = 'error';
        cachedTurnDetail = detail;
        console.warn(`[Voice] TURN credentials request failed (${detail}) — falling back to STUN only.`);
        return ICE_SERVERS;
      }
      const data = (await res.json()) as {
        iceServers?: RTCIceServer[];
        configured?: boolean;
        provider?: string;
      };
      const turnServers = Array.isArray(data?.iceServers)
        ? data.iceServers
        : [];
      if (turnServers.length === 0) {
        cachedTurnStatus = data?.configured === false ? 'unconfigured' : 'error';
        cachedTurnDetail =
          data?.configured === false
            ? 'Not configured (STUN only)'
            : 'Empty ICE list';
        console.warn(
          data?.configured === false
            ? '[Voice] Cloudflare TURN is not configured on /api/turn/credentials (using STUN only). Set CLOUDFLARE_TURN_KEY_ID and CLOUDFLARE_TURN_API_TOKEN in Vercel so users behind NAT/VPN use smooth UDP Opus instead of TCP WebSocket relay.'
            : '[Voice] /api/turn/credentials returned 0 TURN servers — falling back to STUN only.'
        );
        cachedTurnIceServers = ICE_SERVERS;
        cachedTurnExpiresAt = Date.now() + 2 * 60 * 1000;
        return ICE_SERVERS;
      }
      const merged: RTCIceServer[] = [...turnServers, ...ICE_SERVERS];
      cachedTurnIceServers = merged;
      cachedTurnExpiresAt = Date.now() + ICE_CACHE_TTL_MS;
      cachedTurnStatus = hasTurnUrls(merged) ? 'ready' : 'unconfigured';
      cachedTurnDetail = hasTurnUrls(merged)
        ? `${turnServers.length} TURN server${turnServers.length === 1 ? '' : 's'}`
        : 'STUN only';
      return merged;
    } catch (err) {
      const msg =
        err instanceof Error ? `${err.name}: ${err.message}` : 'Network error';
      cachedTurnStatus = 'error';
      cachedTurnDetail = msg.slice(0, 80);
      console.warn(`[Voice] TURN credentials fetch error (${cachedTurnDetail}) — falling back to STUN only.`);
      return ICE_SERVERS;
    } finally {
      turnFetchInFlight = null;
    }
  })();
  return turnFetchInFlight;
}

const RELAY_TARGET_SAMPLE_RATE = 16000;
const RELAY_FRAME_SAMPLES = 960; // 60ms @ 16kHz (fewer TCP frames, lower framing overhead & smoother relay)
const RELAY_MAX_WS_BUFFERED_BYTES = 192_000; // Tolerate bursty TCP jitter without dropping active speech

const RELAY_CAPTURE_WORKLET_CODE = `
class CadenceRelayCaptureProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const opts = (options && options.processorOptions) || {};
    this.targetRate = opts.targetRate || 16000;
    this.frameSize = opts.frameSize || 960;
    this.ratio = sampleRate / this.targetRate;
    // Anti-alias low-pass just below Nyquist (targetRate / 2)
    const cutoffHz = Math.min(7200, this.targetRate * 0.45);
    this.lpAlpha = Math.min(1, (2 * Math.PI * cutoffHz) / Math.max(8000, sampleRate));
    this.lpState = 0;
    this.srcCursor = 0;
    this.prevSrc = 0;
    this.hasPrevSrc = false;
    this.frame = new Float32Array(this.frameSize);
    this.framePos = 0;
    this.prevFrame = new Float32Array(this.frameSize);
    this.hasPrevFrame = false;
    this.hangover = 0;
    this.maxHangover = 10; // 10 * 60ms = 600ms hangover
  }

  emitFrame(buf, fadeIn, fadeOut) {
    const out = new Float32Array(buf.length);
    out.set(buf);
    const fadeLen = Math.min(out.length, Math.floor(this.targetRate * 0.012));
    if (fadeIn && fadeLen > 0) {
      for (let i = 0; i < fadeLen; i++) {
        out[i] *= i / fadeLen;
      }
    }
    if (fadeOut && fadeLen > 0) {
      const start = out.length - fadeLen;
      for (let i = 0; i < fadeLen; i++) {
        out[start + i] *= 1 - i / fadeLen;
      }
    }
    this.port.postMessage(out.buffer, [out.buffer]);
  }

  processFrame() {
    let energy = 0;
    for (let i = 0; i < this.frameSize; i++) {
      const s = this.frame[i];
      energy += s * s;
    }
    const rms = Math.sqrt(energy / this.frameSize);
    const isOpen = this.hangover > 0 ? rms >= 0.0004 : rms >= 0.0008;

    if (this.hangover === 0) {
      if (isOpen) {
        if (this.hasPrevFrame) {
          this.emitFrame(this.prevFrame, true, false);
        }
        this.emitFrame(this.frame, !this.hasPrevFrame, false);
        this.hangover = this.maxHangover;
        this.hasPrevFrame = false;
      } else {
        this.prevFrame.set(this.frame);
        this.hasPrevFrame = true;
      }
    } else {
      if (isOpen) {
        this.hangover = this.maxHangover;
        this.emitFrame(this.frame, false, false);
      } else {
        this.hangover -= 1;
        this.emitFrame(this.frame, false, this.hangover === 0);
      }
    }
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const ch0 = input[0];
    const ch1 = input.length > 1 ? input[1] : null;
    if (!ch0 || ch0.length === 0) return true;

    const len = ch0.length;
    for (let i = 0; i < len; i++) {
      const raw = ch1 ? 0.5 * (ch0[i] + ch1[i]) : ch0[i];
      this.lpState += this.lpAlpha * (raw - this.lpState);
      const filtered = this.lpState;
      if (!this.hasPrevSrc) {
        this.prevSrc = filtered;
        this.hasPrevSrc = true;
      }

      while (this.srcCursor < 1) {
        const interp = this.prevSrc + (filtered - this.prevSrc) * this.srcCursor;
        this.frame[this.framePos++] = interp;
        if (this.framePos >= this.frameSize) {
          this.processFrame();
          this.framePos = 0;
        }
        this.srcCursor += this.ratio;
      }
      this.srcCursor -= 1;
      this.prevSrc = filtered;
    }
    return true;
  }
}
registerProcessor('cadence-relay-capture', CadenceRelayCaptureProcessor);
`;

const RELAY_PLAYBACK_WORKLET_CODE = `
class CadenceRelayPlaybackProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.cap = Math.max(16000, Math.ceil(sampleRate * 1.1));
    this.ring = new Float32Array(this.cap);
    this.writePtr = 0;
    this.readPtr = 0;
    this.available = 0;
    this.playing = false;
    this.lastSample = 0;
    this.fadeInRemaining = 0;
    this.fadeInTotal = Math.max(1, Math.round(sampleRate * 0.008));
    this.primeTarget = Math.round(sampleRate * 0.120); // 120ms jitter cushion for smooth TCP relay playback
    this.softMax = Math.round(sampleRate * 0.240);     // 240ms gentle catch-up threshold
    this.hardMax = Math.round(sampleRate * 0.450);     // 450ms hard catch-up cap
    this.keepOnTrim = Math.round(sampleRate * 0.140);  // 140ms kept after trim
    this.frac = 0;

    this.port.onmessage = (evt) => {
      const msg = evt.data;
      if (!msg) return;
      if (msg.type === 'flush') {
        this.writePtr = 0;
        this.readPtr = 0;
        this.available = 0;
        this.playing = false;
        this.lastSample = 0;
        this.frac = 0;
        return;
      }
      if (msg.type === 'push' && msg.samples) {
        const samples = new Float32Array(msg.samples);
        const n = samples.length;
        if (n === 0) return;
        if (this.available + n > this.cap) {
          const drop = this.available + n - this.cap;
          this.readPtr = (this.readPtr + drop) % this.cap;
          this.available -= drop;
          this.frac = 0;
        }
        for (let i = 0; i < n; i++) {
          this.ring[this.writePtr] = samples[i];
          this.writePtr = (this.writePtr + 1) % this.cap;
        }
        this.available += n;
      }
    };
  }

  process(_inputs, outputs) {
    const out = outputs[0] && outputs[0][0];
    if (!out) return true;
    const len = out.length;

    if (!this.playing) {
      if (this.available >= this.primeTarget) {
        this.playing = true;
        this.fadeInRemaining = this.fadeInTotal;
        this.frac = 0;
      } else {
        for (let i = 0; i < len; i++) {
          this.lastSample *= 0.90;
          out[i] = Math.abs(this.lastSample) > 1e-5 ? this.lastSample : 0;
        }
        return true;
      }
    }

    if (this.available > this.hardMax) {
      const drop = this.available - this.keepOnTrim;
      this.readPtr = (this.readPtr + drop) % this.cap;
      this.available -= drop;
      this.frac = 0;
      this.fadeInRemaining = this.fadeInTotal;
    }

    const step = this.available > this.softMax ? 1.04 : 1.0;

    for (let i = 0; i < len; i++) {
      if (this.available <= 1) {
        this.playing = false;
        this.frac = 0;
        this.lastSample *= 0.90;
        out[i] = Math.abs(this.lastSample) > 1e-5 ? this.lastSample : 0;
        continue;
      }

      let sample;
      if (step === 1.0 && this.frac === 0) {
        sample = this.ring[this.readPtr];
        this.readPtr = (this.readPtr + 1) % this.cap;
        this.available -= 1;
      } else {
        const s0 = this.ring[this.readPtr];
        const nextPtr = (this.readPtr + 1) % this.cap;
        const s1 = this.ring[nextPtr];
        sample = s0 + (s1 - s0) * this.frac;
        this.frac += step;
        const adv = Math.floor(this.frac);
        if (adv > 0) {
          const actualAdv = Math.min(adv, this.available);
          this.readPtr = (this.readPtr + actualAdv) % this.cap;
          this.available -= actualAdv;
          this.frac -= adv;
        }
      }

      if (this.fadeInRemaining > 0) {
        const t = 1 - this.fadeInRemaining / this.fadeInTotal;
        sample = this.lastSample + (sample - this.lastSample) * t;
        this.fadeInRemaining -= 1;
      }
      this.lastSample = sample;
      out[i] = sample;
    }
    return true;
  }
}
registerProcessor('cadence-relay-playback', CadenceRelayPlaybackProcessor);
`;

function tuneOpusSdp(sdp: string): string {
  if (!sdp || !sdp.includes('opus/48000')) return sdp;
  const lines = sdp.split('\r\n');
  let opusPt: string | null = null;
  for (const line of lines) {
    const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
    if (match) {
      opusPt = match[1];
      break;
    }
  }
  if (!opusPt) return sdp;

  const fmtpPrefix = `a=fmtp:${opusPt} `;
  let foundFmtp = false;
  const updated = lines.map((line) => {
    if (!line.startsWith(fmtpPrefix)) return line;
    foundFmtp = true;
    const params = line.slice(fmtpPrefix.length);
    const kv = new Map<string, string>();
    params.split(';').forEach((part) => {
      const trimmed = part.trim();
      if (!trimmed) return;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        kv.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
      }
    });
    kv.set('stereo', '0');
    kv.set('sprop-stereo', '0');
    kv.set('minptime', '10');
    kv.set('useinbandfec', '1');
    kv.set('usedtx', '0');
    kv.set('maxaveragebitrate', '48000');
    const serialized = Array.from(kv.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join(';');
    return `${fmtpPrefix}${serialized}`;
  });

  if (!foundFmtp) {
    const rtpmapIdx = updated.findIndex((l) =>
      l.startsWith(`a=rtpmap:${opusPt} `)
    );
    if (rtpmapIdx >= 0) {
      updated.splice(
        rtpmapIdx + 1,
        0,
        `${fmtpPrefix}minptime=10;stereo=0;sprop-stereo=0;useinbandfec=1;usedtx=0;maxaveragebitrate=48000`
      );
    }
  }
  return tuneVideoSdp(updated.join('\r\n'));
}

function tuneVideoSdp(sdp: string): string {
  if (!sdp || !sdp.includes('m=video ')) return sdp;
  const sections = sdp.split(/(?=m=)/);
  const tunedSections = sections.map((section) => {
    if (!section.startsWith('m=video ')) return section;
    const lines = section.split('\r\n');
    const hasTrailingEmpty = lines[lines.length - 1] === '';
    if (hasTrailingEmpty) lines.pop();

    // Balance crisp screen-share detail with fast low-latency startup and smooth motion
    const hasBand = lines.some((l) => l.startsWith('b=AS:') || l.startsWith('b=TIAS:'));
    if (!hasBand) {
      const cIdx = lines.findIndex((l) => l.startsWith('c='));
      if (cIdx >= 0) {
        lines.splice(cIdx + 1, 0, 'b=AS:6000');
      }
    }

    const videoPts = new Set<string>();
    for (const line of lines) {
      const m = line.match(/^a=rtpmap:(\d+)\s+(VP9|VP8|H264|AV1)\//i);
      if (m) videoPts.add(m[1]);
    }

    const bitrateHint =
      'x-google-min-bitrate=1800;x-google-start-bitrate=3500;x-google-max-bitrate=6500';
    const seenFmtpPts = new Set<string>();
    const updatedLines = lines.map((line) => {
      const fmtp = line.match(/^a=fmtp:(\d+)\s+(.*)$/);
      if (!fmtp || !videoPts.has(fmtp[1])) return line;
      const pt = fmtp[1];
      seenFmtpPts.add(pt);
      const rest = fmtp[2].trim();
      if (rest.includes('x-google-start-bitrate=')) return line;
      return `a=fmtp:${pt} ${rest ? `${rest};` : ''}${bitrateHint}`;
    });

    for (const pt of videoPts) {
      if (seenFmtpPts.has(pt)) continue;
      const rtpIdx = updatedLines.findIndex((l) => l.startsWith(`a=rtpmap:${pt} `));
      if (rtpIdx >= 0) {
        updatedLines.splice(rtpIdx + 1, 0, `a=fmtp:${pt} ${bitrateHint}`);
      }
    }

    if (hasTrailingEmpty) updatedLines.push('');
    return updatedLines.join('\r\n');
  });
  return tunedSections.join('');
}

interface PeerEntry {
  uid: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  needsNegotiation: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  localCandidates: RTCIceCandidateInit[];
  audioTransceiver: RTCRtpTransceiver | null;
  videoSender: RTCRtpSender | null;
  screenAudioSender: RTCRtpSender | null;
  audioEl: HTMLAudioElement | null;
  screenAudioEl: HTMLAudioElement | null;
  audioStream: MediaStream | null;
  screenAudioStream: MediaStream | null;
  videoStream: MediaStream | null;
  hasLiveP2pVideo: boolean;
  relayVideoRequested: boolean;
  relayCanvas: HTMLCanvasElement | null;
  relayCtx: CanvasRenderingContext2D | null;
  relayVideoStream: MediaStream | null;
  relayFrameImg: HTMLImageElement | null;
  relayFrameDecoding: boolean;
  relayFrameCount: number;
  relayPendingFrame: { w: number; h: number; dataUrl: string } | null;
  analyserTimer: number | null;
  analyserSource: MediaStreamAudioSourceNode | null;
  p2pSpeaking: boolean;
  p2pConnected: boolean;
  p2pMediaStalled: boolean;
  peerRequestedRelay: boolean;
  p2pConnectedAt: number;
  lastAudioBytesReceived: number;
  lastAudioStatsAt: number;
  audioStallStrikes: number;
  p2pHealthCheckInFlight: boolean;
  p2pHealthTimer: number | null;
  loggedOntrackAudio: boolean;
  loggedPlayBlocked: boolean;
  relayFallbackActive: boolean;
  relayTimer: number | null;
  disconnectTimer: number | null;
  lastRelaySeq: number;
  lastRelayNackAt: number;
  relayNextPlayTime: number;
  relaySpeakTimeout: number | null;
  relayWorkletNode: AudioWorkletNode | null;
  relayGainNode: GainNode | null;
}

export interface RemoteSoundboardPlayPayload {
  fromUid: string;
  fromName: string;
  padId: string;
  padName: string;
  padEmoji: string;
  sentAtMs: number;
}

export interface VoiceWebRtcOptions {
  roomId: string;
  selfUid: string;
  onRemoteVideoStream: (peerUid: string, stream: MediaStream) => void;
  onRemoteVideoRemoved: (peerUid: string) => void;
  onRemoteRelayFrame?: (peerUid: string, dataUrl: string) => void;
  onRemoteRelayFrameCleared?: (peerUid: string) => void;
  onRemoteSpeakingChange: (peerUid: string, speaking: boolean) => void;
  onPlaybackBlockedChange?: (blocked: boolean) => void;
  onPeerModeChange?: (peerUid: string, mode: PeerConnectionMode) => void;
  onStreamViewersChange?: (sharerUid: string, viewerUids: string[]) => void;
  onRemoteSoundboardPlay?: (payload: RemoteSoundboardPlayPayload) => void;
  onRoomPeersChange?: (peerUids: string[]) => void;
  onDiagnosticsChange?: (snapshot: VoiceDiagnosticSnapshot) => void;
}

function getAudioHostElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let host = document.getElementById('cadence-webrtc-audio-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'cadence-webrtc-audio-host';
    host.setAttribute('aria-hidden', 'true');
    host.style.position = 'fixed';
    host.style.width = '0';
    host.style.height = '0';
    host.style.overflow = 'hidden';
    host.style.pointerEvents = 'none';
    document.body.appendChild(host);
  }
  return host;
}

function getScreenCaptureHostElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let host = document.getElementById('cadence-webrtc-screen-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'cadence-webrtc-screen-host';
    host.setAttribute('aria-hidden', 'true');
    host.style.position = 'fixed';
    host.style.left = '0';
    host.style.top = '0';
    host.style.width = '2px';
    host.style.height = '2px';
    host.style.opacity = '0.005';
    host.style.overflow = 'hidden';
    host.style.pointerEvents = 'none';
    host.style.zIndex = '-1';
    document.body.appendChild(host);
  }
  return host;
}

// 8-bit G.711 mu-law encode/decode for compact low-latency WebSocket audio relay
function encodeMuLawSample(sample: number): number {
  const BIAS = 0x84;
  const CLIP = 32635;
  let pcm = Math.max(-1, Math.min(1, sample)) * 32767;
  let sign = 0;
  if (pcm < 0) {
    sign = 0x80;
    pcm = -pcm;
  }
  if (pcm > CLIP) pcm = CLIP;
  pcm += BIAS;

  let exponent = 7;
  for (let expMask = 0x4000; (pcm & expMask) === 0 && exponent > 0; exponent--) {
    expMask >>= 1;
  }
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return (~(sign | (exponent << 4) | mantissa)) & 0xff;
}

const MU_LAW_DECODE_TABLE = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const val = (~i) & 0xff;
  const sign = val & 0x80;
  const exponent = (val >> 4) & 0x07;
  const mantissa = val & 0x0f;
  let sample = ((mantissa << 3) + 0x84) << exponent;
  sample -= 0x84;
  MU_LAW_DECODE_TABLE[i] = (sign !== 0 ? -sample : sample) / 32768;
}

function decodeMuLawSample(uVal: number): number {
  return MU_LAW_DECODE_TABLE[uVal & 0xff];
}

function resampleLinear(
  input: Float32Array,
  inputRate: number,
  targetRate: number
): Float32Array {
  if (inputRate === targetRate || input.length === 0) return input;
  const ratio = inputRate / targetRate;
  const outputLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outputLen);
  for (let i = 0; i < outputLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export class VoiceWebRtcManager {
  private readonly roomId: string;
  private readonly topic: string;
  private readonly selfUid: string;
  private readonly onRemoteVideoStream: (
    peerUid: string,
    stream: MediaStream
  ) => void;
  private readonly onRemoteVideoRemoved: (peerUid: string) => void;
  private readonly onRemoteRelayFrame?: (
    peerUid: string,
    dataUrl: string
  ) => void;
  private readonly onRemoteRelayFrameCleared?: (peerUid: string) => void;
  private readonly onRemoteSpeakingChange: (
    peerUid: string,
    speaking: boolean
  ) => void;
  private readonly onPlaybackBlockedChange?: (blocked: boolean) => void;
  private readonly onPeerModeChange?: (
    peerUid: string,
    mode: PeerConnectionMode
  ) => void;
  private readonly onStreamViewersChange?: (
    sharerUid: string,
    viewerUids: string[]
  ) => void;
  private readonly onRemoteSoundboardPlay?: (
    payload: RemoteSoundboardPlayPayload
  ) => void;
  private readonly onRoomPeersChange?: (peerUids: string[]) => void;
  private readonly onDiagnosticsChange?: (snapshot: VoiceDiagnosticSnapshot) => void;
  private discoveredRoomPeers = new Map<string, number>();

  private ws: WebSocket | null = null;
  private joined = false;
  private destroyed = false;
  private refCounter = 1;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private helloTimer: number | null = null;
  private lastHelloSentAt = 0;
  private lastHelloReplyAt = 0;
  private pendingBroadcasts: VoiceSignalPayload[] = [];

  private peers = new Map<string, PeerEntry>();
  private peerAudioPrefs = new Map<string, { muted: boolean; volume: number }>();
  private localAudioStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;
  private isDeafened = false;
  private isSelfMuted = false;

  // Fallback WebSocket relay capture & playback nodes
  private relayCaptureCtx: AudioContext | null = null;
  private relayCaptureSource: MediaStreamAudioSourceNode | null = null;
  private relayScreenAudioSource: MediaStreamAudioSourceNode | null = null;
  private relayCaptureWorklet: AudioWorkletNode | null = null;
  private relayCaptureProcessor: ScriptProcessorNode | null = null;
  private relayCaptureSink: GainNode | null = null;
  private relayCaptureStarting = false;
  private relayCaptureMicTrackId: string | null = null;
  private relayCaptureScreenTrackId: string | null = null;
  private relaySampleQueue: number[] = [];
  private relayPrevFrame: Float32Array | null = null;
  private relayHangoverFrames = 0;
  private relayLpState = 0;
  private relayAudioSeq = 0;
  private relayPlaybackCtx: AudioContext | null = null;
  private relayPlaybackWorkletState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private relayCaptureWorkletLoadedCtx: AudioContext | null = null;
  private p2pAnalyserCtx: AudioContext | null = null;
  private hasLoggedWsOpen = false;
  private hasLoggedCaptureSuspended = false;

  // Fallback WebSocket screen-share frame capture
  private screenRelayTimer: number | null = null;
  private screenRelayVideo: HTMLVideoElement | null = null;
  private screenRelayCanvas: HTMLCanvasElement | null = null;
  private screenRelayCtx: CanvasRenderingContext2D | null = null;
  private screenRelayLastSentAt = 0;
  private screenRelaySeq = 0;
  private screenRelayInFlight = new Map<number, number>();
  private screenRelayEncoding = false;
  private relayGraceTimers = new Map<string, number>();
  private screenRelayRttMs = 0;
  private screenRelayLastMotionAt = 0;
  private screenRelayStillRefined = false;
  private screenDiffCanvas: HTMLCanvasElement | null = null;
  private screenDiffCtx: CanvasRenderingContext2D | null = null;
  private screenPrevLuma: Uint8Array | null = null;
  private screenRelayCapture: { grabFrame: () => Promise<ImageBitmap> } | null = null;
  private screenRelayCaptureTrackId: string | null = null;
  private supportsWebpEncode: boolean | null = null;
  private relayFrameListeners = new Map<string, Set<(dataUrl: string) => void>>();
  private lastRelayFrameByPeer = new Map<string, string>();
  private relayFrameAnnouncedPeers = new Set<string>();
  private relayStatsListeners = new Map<
    string,
    Set<(stats: StreamQualityStats) => void>
  >();
  private remoteRelayStats = new Map<
    string,
    { w: number; h: number; fps: number; lastEmitAt: number; frameTimes: number[] }
  >();
  private localStreamViewers = new Set<string>();
  private remoteStreamViewers = new Map<string, string[]>();
  private iceServers: RTCIceServer[] = cachedTurnIceServers ?? ICE_SERVERS;
  private hasTurnServer = hasTurnUrls(this.iceServers);
  private signalingStatus: VoiceSignalingStatus = 'connecting';
  private signalingError: string | null = null;
  private diagnosticsTimer: number | null = null;
  private diagnosticsPollInFlight = false;
  private peerDiagnosticsMap = new Map<
    string,
    { rxBytes: number; txBytes: number; candidateType: string; rttMs: number | null }
  >();
  private relayRxCountMap = new Map<string, number>();
  private remoteCandCountMap = new Map<string, number>();
  private sdpRxCountMap = new Map<string, number>();
  private sdpTxCountMap = new Map<string, number>();
  private lastSdpErrMap = new Map<string, string>();
  private lastHelloResendAtMap = new Map<string, number>();
  private lastPeerResetAtMap = new Map<string, number>();
  private relayTxCount = 0;

  constructor(options: VoiceWebRtcOptions) {
    this.roomId = options.roomId;
    this.topic = `realtime:${options.roomId}`;
    this.selfUid = options.selfUid;
    this.onRemoteVideoStream = options.onRemoteVideoStream;
    this.onRemoteVideoRemoved = options.onRemoteVideoRemoved;
    this.onRemoteRelayFrame = options.onRemoteRelayFrame;
    this.onRemoteRelayFrameCleared = options.onRemoteRelayFrameCleared;
    this.onRemoteSpeakingChange = options.onRemoteSpeakingChange;
    this.onPlaybackBlockedChange = options.onPlaybackBlockedChange;
    this.onPeerModeChange = options.onPeerModeChange;
    this.onStreamViewersChange = options.onStreamViewersChange;
    this.onRemoteSoundboardPlay = options.onRemoteSoundboardPlay;
    this.onRoomPeersChange = options.onRoomPeersChange;
    this.onDiagnosticsChange = options.onDiagnosticsChange;

    this.connectSocket();
    void this.refreshIceServers();
    this.emitDiagnostics();
    this.diagnosticsTimer = window.setInterval(() => {
      void this.pollAndEmitDiagnostics();
    }, 2000);
  }

  private async refreshIceServers(): Promise<void> {
    const servers = await fetchDynamicIceServers();
    if (this.destroyed) return;
    const upgradedToTurn = !this.hasTurnServer && hasTurnUrls(servers);
    this.iceServers = servers;
    this.hasTurnServer = hasTurnUrls(servers);
    this.emitDiagnostics();
    if (!upgradedToTurn) return;
    console.info('[Voice] TURN servers loaded — upgrading ICE configuration for peers.');

    this.peers.forEach((entry) => {
      if (entry.pc.signalingState === 'closed' || (entry.p2pConnected && !entry.p2pMediaStalled)) {
        return;
      }
      try {
        entry.pc.setConfiguration({
          iceServers: this.iceServers,
          iceCandidatePoolSize: 6,
          bundlePolicy: 'max-bundle',
          rtcpMuxPolicy: 'require',
        });
        entry.pc.restartIce();
        if (!entry.makingOffer && entry.pc.signalingState === 'stable') {
          void this.negotiatePeer(entry);
        } else if (this.selfUid > entry.uid) {
          entry.needsNegotiation = true;
        }
      } catch {
        // Ignore browsers that restrict setConfiguration
      }
    });
  }

  private nextRef(): string {
    this.refCounter += 1;
    return String(this.refCounter);
  }

  private authJoinFailed = false;
  private reconnectAttempts = 0;
  private transport: RealtimeTransport = 'app-ws';
  private transportIndex = 0;
  private useSupabaseFallback = false;
  private nonSupabaseFailures = 0;

  private connectSocket(): void {
    if (this.destroyed || typeof WebSocket === 'undefined') return;
    this.clearSocketTimers();

    const roomKey = `voice:${this.topic.replace(/[^a-zA-Z0-9:_-]/g, '_')}`;
    const endpoints = resolveVoiceSignalingEndpointOrder(roomKey);
    const safeIdx = this.useSupabaseFallback
      ? endpoints.length - 1
      : this.transportIndex % Math.max(1, endpoints.length);
    const endpoint = endpoints[safeIdx] ?? endpoints[0];
    this.transport = endpoint.transport;
    this.signalingStatus = this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting';
    this.emitDiagnostics();
    const ws = new WebSocket(endpoint.url);
    this.ws = ws;
    this.joined = false;

    ws.onopen = async () => {
      if (this.destroyed || this.ws !== ws) return;
      const session =
        this.transport === 'supabase' && !this.authJoinFailed
          ? await supabaseAuth.ensureFreshSession().catch(() => null)
          : null;
      if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }

      ws.send(
        JSON.stringify({
          topic: this.topic,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { enabled: false, key: this.selfUid },
            },
            ...(this.transport === 'supabase' && session?.access_token
              ? { access_token: session.access_token }
              : {}),
          },
          ref: this.nextRef(),
        })
      );

      this.heartbeatTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(
              JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                payload: {},
                ref: this.nextRef(),
              })
            );
          } catch {
            try {
              ws.close();
            } catch {
              // Ignore close error
            }
          }
        }
      }, 25000);
    };

    ws.onmessage = (evt) => {
      if (this.destroyed || this.ws !== ws) return;
      try {
        const msg = JSON.parse(String(evt.data)) as {
          topic?: string;
          event?: string;
          payload?: Record<string, unknown>;
        };
        if (
          msg.topic === this.topic &&
          (msg.event === 'phx_close' ||
            msg.event === 'phx_error' ||
            (msg.event === 'system' && msg.payload?.status === 'error'))
        ) {
          this.joined = false;
          this.signalingStatus = 'error';
          this.signalingError = msg.event || 'channel_error';
          console.warn(
            `[Voice] Signaling channel ${msg.event} via ${this.transport}`,
            msg.payload ?? ''
          );
          this.emitDiagnostics();
          if (this.helloTimer !== null) {
            window.clearInterval(this.helloTimer);
            this.helloTimer = null;
          }
          try {
            ws.close();
          } catch {
            // onclose will schedule reconnect
          }
          return;
        }
        if (msg.topic === this.topic && msg.event === 'phx_reply') {
          if (msg.payload?.status === 'ok') {
            this.authJoinFailed = false;
            this.nonSupabaseFailures = 0;
            this.reconnectAttempts = 0;
            this.joined = true;
            this.signalingStatus = 'connected';
            this.signalingError = null;
            this.emitDiagnostics();
            if (!this.hasLoggedWsOpen) {
              this.hasLoggedWsOpen = true;
              console.info(
                `[Voice] Signaling joined room via ${this.transport} (${this.roomId})`
              );
            }
            this.flushPendingBroadcasts();
            this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
            this.lastHelloSentAt = Date.now();
            this.refreshRelayCaptureState();
            this.refreshScreenRelayState();

            if (this.helloTimer === null) {
              this.helloTimer = window.setInterval(() => {
                if (this.destroyed || !this.joined) return;
                const now = Date.now();
                let needsFastRetry = this.peers.size === 0;
                if (!needsFastRetry) {
                  for (const entry of this.peers.values()) {
                    if (!entry.p2pConnected && !entry.relayFallbackActive) {
                      needsFastRetry = true;
                      break;
                    }
                  }
                }
                const intervalMs = needsFastRetry
                  ? 3000
                  : this.transport === 'supabase'
                  ? 30000
                  : 12000;
                if (now - this.lastHelloSentAt >= intervalMs) {
                  this.lastHelloSentAt = now;
                  this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
                }
              }, 3000);
            }
          } else if (!this.joined && msg.payload?.status === 'error') {
            const resp = msg.payload?.response;
            const errMsg =
              typeof resp === 'string'
                ? resp
                : resp && typeof resp === 'object' && 'reason' in resp
                ? String((resp as { reason?: unknown }).reason)
                : 'join_rejected';
            this.signalingStatus = 'error';
            this.signalingError = errMsg.slice(0, 80);
            console.warn(
              `[Voice] Signaling join rejected via ${this.transport}: ${this.signalingError}`
            );
            this.emitDiagnostics();
            this.authJoinFailed = true;
            void supabaseAuth.refreshSession(true).finally(() => {
              if (!this.destroyed && this.ws === ws) {
                try {
                  ws.close();
                } catch {
                  // Ignore close error
                }
              }
            });
          }
          return;
        }

        if (msg.topic === this.topic && msg.event === 'broadcast') {
          const inner = msg.payload?.payload as VoiceSignalPayload | undefined;
          if (inner && inner.fromUid && inner.fromUid !== this.selfUid) {
            void this.handleIncomingSignal(inner);
          }
        }
      } catch {
        // Ignore malformed websocket frame
      }
    };

    ws.onclose = (evt) => {
      const wasJoined = this.joined;
      if (this.ws === ws) {
        this.ws = null;
        this.joined = false;
      }
      this.clearSocketTimers();
      if (!this.destroyed) {
        const closeDetail = `code=${evt.code}${evt.reason ? ` (${evt.reason})` : ''}`;
        if (!wasJoined || (evt.code !== 1000 && evt.code !== 1001)) {
          this.signalingError = closeDetail.slice(0, 80);
          console.warn(
            `[Voice] Signaling closed via ${this.transport} (joined=${wasJoined}, ${closeDetail})`
          );
        }
        this.signalingStatus = 'reconnecting';
        this.emitDiagnostics();

        const roomKey = `voice:${this.topic.replace(/[^a-zA-Z0-9:_-]/g, '_')}`;
        const endpoints = resolveVoiceSignalingEndpointOrder(roomKey);
        const nonSupabaseCount = endpoints.filter(
          (e) => e.transport !== 'supabase'
        ).length;
        if (!wasJoined && this.transport !== 'supabase' && !this.useSupabaseFallback) {
          this.nonSupabaseFailures += 1;
          if (nonSupabaseCount > 1) {
            this.transportIndex = (this.transportIndex + 1) % nonSupabaseCount;
          }
        }
        const shouldSwitchToFallback =
          isSupabaseRealtimeFallbackEnabled() &&
          !this.joined &&
          this.transport !== 'supabase' &&
          !this.useSupabaseFallback &&
          this.nonSupabaseFailures >= Math.max(2, nonSupabaseCount);
        if (shouldSwitchToFallback) {
          this.useSupabaseFallback = true;
          this.reconnectAttempts = 0;
        }
        const delay =
          this.useSupabaseFallback && shouldSwitchToFallback
            ? 250
            : nonSupabaseCount > 1 && this.nonSupabaseFailures < nonSupabaseCount
            ? 300
            : Math.min(8000, 600 * 2 ** Math.min(3, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = window.setTimeout(() => {
          this.connectSocket();
        }, delay);
      }
    };

    ws.onerror = () => {
      if (!this.destroyed) {
        this.signalingError = 'ws_error';
        console.warn(`[Voice] Signaling WebSocket error via ${this.transport}`);
        this.emitDiagnostics();
      }
    };
  }

  private clearSocketTimers(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.helloTimer !== null) {
      window.clearInterval(this.helloTimer);
      this.helloTimer = null;
    }
  }

  private flushPendingBroadcasts(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.joined) {
      return;
    }
    const queue = this.pendingBroadcasts.splice(0, this.pendingBroadcasts.length);
    queue.forEach((item) => this.sendSignal(item));
  }

  private sendSignal(payload: VoiceSignalPayload): void {
    if (this.destroyed) return;
    // Never relay raw audio/video frames or relay-needed over Supabase Realtime (keeps egress near zero).
    if (
      this.transport === 'supabase' &&
      (payload.kind === 'audio-pcm' ||
        payload.kind === 'screen-frame' ||
        payload.kind === 'relay-needed')
    ) {
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.joined) {
      if (
        payload.kind !== 'hello' &&
        payload.kind !== 'audio-pcm' &&
        payload.kind !== 'screen-frame'
      ) {
        this.pendingBroadcasts.push(payload);
      }
      return;
    }
    try {
      if (payload.kind === 'sdp' && payload.toUid) {
        this.sdpTxCountMap.set(
          payload.toUid,
          (this.sdpTxCountMap.get(payload.toUid) ?? 0) + 1
        );
      }
      this.ws.send(
        JSON.stringify({
          topic: this.topic,
          event: 'broadcast',
          payload: {
            type: 'broadcast',
            event: 'signal',
            payload,
          },
          ref: this.nextRef(),
        })
      );
    } catch {
      // Ignore transient WebSocket send error; reconnect handles recovery
    }
  }

  public sendSoundboardPlay(payload: Omit<RemoteSoundboardPlayPayload, 'fromUid'>): void {
    this.sendSignal({
      kind: 'soundboard-play',
      fromUid: this.selfUid,
      fromName: payload.fromName,
      padId: payload.padId,
      padName: payload.padName,
      padEmoji: payload.padEmoji,
      sentAtMs: payload.sentAtMs,
    });
  }

  private notifyRelayNeeded(entry: PeerEntry, needed: boolean): void {
    this.sendSignal({
      kind: 'relay-needed',
      fromUid: this.selfUid,
      toUid: entry.uid,
      needed,
    });
  }

  public syncPeers(activePeerUids: string[]): void {
    const allowed = new Set(
      activePeerUids.filter((uid) => uid && uid !== this.selfUid)
    );

    for (const [uid] of this.peers) {
      if (!allowed.has(uid)) {
        this.closePeer(uid);
      }
    }

    allowed.forEach((uid) => {
      if (!this.peers.has(uid)) {
        this.ensurePeer(uid, this.selfUid > uid);
      }
    });

    this.refreshRelayCaptureState();
    this.refreshScreenRelayState();
    this.emitDiagnostics();
  }

  public setLocalAudioStream(stream: MediaStream | null): void {
    const prevTrackId = this.localAudioStream?.getAudioTracks()[0]?.id ?? null;
    this.localAudioStream = stream;
    const track = stream?.getAudioTracks()[0] ?? null;
    const nextTrackId = track?.id ?? null;
    if (track) {
      track.enabled = !this.isSelfMuted && !this.isDeafened;
      if ('contentHint' in track) {
        try {
          track.contentHint = 'speech';
        } catch {
          // Ignore unsupported contentHint
        }
      }
    }

    this.peers.forEach((entry) => {
      const transceiver = this.findAudioTransceiver(entry);
      if (transceiver) {
        const prevDir = transceiver.direction;
        transceiver.direction = 'sendrecv';
        void transceiver.sender
          .replaceTrack(track)
          .then(() => this.applyAudioSenderQoS(transceiver.sender))
          .catch(() => undefined);
        if (
          track &&
          (prevDir !== 'sendrecv' ||
            (transceiver.currentDirection !== 'sendrecv' &&
              transceiver.currentDirection !== 'sendonly')) &&
          entry.pc.signalingState === 'stable' &&
          !entry.makingOffer &&
          (this.selfUid > entry.uid || entry.pc.remoteDescription !== null)
        ) {
          void this.negotiatePeer(entry);
        }
      } else if (
        track &&
        stream &&
        (this.selfUid > entry.uid || entry.pc.remoteDescription !== null)
      ) {
        const added = entry.pc.addTrack(track, stream);
        this.applyAudioSenderQoS(added);
        entry.audioTransceiver =
          entry.pc.getTransceivers().find((t) => t.sender === added) ?? null;
      }
    });

    if (prevTrackId !== nextTrackId) {
      this.stopRelayCapture();
    }
    this.refreshRelayCaptureState();
    this.emitDiagnostics();
  }

  private applyAudioSenderQoS(sender: RTCRtpSender | null | undefined): void {
    if (!sender || typeof sender.getParameters !== 'function') return;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      const enc = params.encodings[0] as RTCRtpEncodingParameters & {
        priority?: 'very-low' | 'low' | 'medium' | 'high';
        networkPriority?: 'very-low' | 'low' | 'medium' | 'high';
      };
      enc.maxBitrate = 48_000;
      enc.priority = 'high';
      enc.networkPriority = 'high';
      void sender.setParameters(params).catch(() => undefined);
    } catch {
      // Ignore unsupported RTP sender parameters
    }
  }

  private applyAudioReceiverLowLatency(receiver: RTCRtpReceiver | null | undefined): void {
    if (!receiver) return;
    const rx = receiver as RTCRtpReceiver & {
      playoutDelayHint?: number;
      jitterBufferTarget?: number;
    };
    try {
      if ('playoutDelayHint' in rx) {
        rx.playoutDelayHint = 0.08;
      }
    } catch {
      // Ignore unsupported playoutDelayHint
    }
    try {
      if ('jitterBufferTarget' in rx) {
        rx.jitterBufferTarget = 80;
      }
    } catch {
      // Ignore unsupported jitterBufferTarget
    }
  }

  private preferVideoCodecs(
    transceiver: RTCRtpTransceiver | null | undefined
  ): void {
    if (
      !transceiver ||
      typeof transceiver.setCodecPreferences !== 'function' ||
      typeof RTCRtpSender === 'undefined' ||
      typeof RTCRtpSender.getCapabilities !== 'function'
    ) {
      return;
    }
    try {
      const caps = RTCRtpSender.getCapabilities('video');
      if (!caps || !caps.codecs || caps.codecs.length === 0) return;
      const rank = (mime: string, sdpFmtp = ''): number => {
        const lower = mime.toLowerCase();
        const fmtp = sdpFmtp.toLowerCase();
        if (lower === 'video/h264') {
          // Prefer hardware-accelerated H.264 High (6400) / Main (4d00) for lowest latency + crisp text
          if (fmtp.includes('6400') || fmtp.includes('4d00')) return 0;
          return 4;
        }
        if (lower === 'video/vp8') return 1;
        if (lower === 'video/vp9') {
          return fmtp.includes('profile-id=0') || !fmtp ? 2 : 3;
        }
        if (lower === 'video/av1') return 5;
        if (lower === 'video/rtx' || lower === 'video/red' || lower === 'video/ulpfec') {
          return 6;
        }
        return 7;
      };
      const sorted = [...caps.codecs].sort(
        (a, b) => rank(a.mimeType, a.sdpFmtpLine) - rank(b.mimeType, b.sdpFmtpLine)
      );
      transceiver.setCodecPreferences(sorted);
    } catch {
      // Ignore unsupported setCodecPreferences
    }
  }

  private applyVideoSenderQoS(
    pc: RTCPeerConnection,
    sender: RTCRtpSender | null | undefined
  ): void {
    if (!sender) return;
    const transceiver = pc
      .getTransceivers()
      .find((t) => t.sender === sender);
    this.preferVideoCodecs(transceiver);

    if (typeof sender.getParameters !== 'function') return;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      const enc = params.encodings[0] as RTCRtpEncodingParameters & {
        priority?: 'very-low' | 'low' | 'medium' | 'high';
        networkPriority?: 'very-low' | 'low' | 'medium' | 'high';
      };
      const settings = sender.track?.getSettings?.();
      const targetFps =
        typeof settings?.frameRate === 'number' && settings.frameRate > 35
          ? 60
          : 30;
      enc.maxBitrate = 6_500_000;
      enc.maxFramerate = targetFps;
      enc.scaleResolutionDownBy = 1.0;
      // Keep voice prioritized over video so streaming never causes voice lag
      enc.priority = 'medium';
      enc.networkPriority = 'medium';
      if ('degradationPreference' in params) {
        // Keep stable 30 FPS instead of dropping down to 6 FPS under load
        params.degradationPreference = 'maintain-framerate';
      }
      void sender.setParameters(params).catch(() => undefined);
    } catch {
      // Ignore unsupported video sender parameters
    }
  }

  private applyScreenAudioSenderQoS(
    sender: RTCRtpSender | null | undefined
  ): void {
    if (!sender || typeof sender.getParameters !== 'function') return;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      const enc = params.encodings[0] as RTCRtpEncodingParameters & {
        priority?: 'very-low' | 'low' | 'medium' | 'high';
        networkPriority?: 'very-low' | 'low' | 'medium' | 'high';
      };
      enc.maxBitrate = 96_000;
      enc.priority = 'medium';
      enc.networkPriority = 'medium';
      void sender.setParameters(params).catch(() => undefined);
    } catch {
      // Ignore unsupported screen audio sender parameters
    }
  }

  private applyVideoReceiverLowLatency(
    receiver: RTCRtpReceiver | null | undefined
  ): void {
    if (!receiver) return;
    const rx = receiver as RTCRtpReceiver & {
      playoutDelayHint?: number;
      jitterBufferTarget?: number;
    };
    try {
      if ('playoutDelayHint' in rx) {
        rx.playoutDelayHint = 0.04;
      }
    } catch {
      // Ignore unsupported playoutDelayHint
    }
    try {
      if ('jitterBufferTarget' in rx) {
        rx.jitterBufferTarget = 40;
      }
    } catch {
      // Ignore unsupported jitterBufferTarget
    }
  }

  public setLocalScreenStream(stream: MediaStream | null): void {
    const prevScreenAudioTrackId =
      this.localScreenStream?.getAudioTracks()[0]?.id ?? null;
    this.localScreenStream = stream;
    const track = stream?.getVideoTracks()[0] ?? null;
    const screenAudioTrack = stream?.getAudioTracks()[0] ?? null;
    const nextScreenAudioTrackId = screenAudioTrack?.id ?? null;

    if (track && 'contentHint' in track) {
      try {
        // 'motion' prevents Chromium from throttling screen-share FPS down to 5-15 FPS
        track.contentHint = 'motion';
      } catch {
        // Ignore unsupported contentHint
      }
    }
    if (screenAudioTrack && 'contentHint' in screenAudioTrack) {
      try {
        screenAudioTrack.contentHint = 'music';
      } catch {
        // Ignore unsupported contentHint
      }
    }

    this.peers.forEach((entry) => {
      if (entry.pc.signalingState === 'closed') return;
      let shouldNegotiate = false;
      if (track && stream) {
        if (entry.videoSender) {
          void entry.videoSender
            .replaceTrack(track)
            .then(() => this.applyVideoSenderQoS(entry.pc, entry.videoSender))
            .catch(() => undefined);
          const transceiver = entry.pc
            .getTransceivers()
            .find((t) => t.sender === entry.videoSender);
          if (transceiver && transceiver.direction === 'inactive') {
            transceiver.direction = 'sendonly';
            shouldNegotiate = true;
          }
          if (entry.pc.signalingState !== 'stable') {
            entry.needsNegotiation = true;
          } else if (entry.needsNegotiation || shouldNegotiate) {
            entry.needsNegotiation = true;
          }
        } else {
          entry.videoSender = entry.pc.addTrack(track, stream);
          this.applyVideoSenderQoS(entry.pc, entry.videoSender);
          shouldNegotiate = true;
          entry.needsNegotiation = true;
        }
      } else if (entry.videoSender) {
        try {
          entry.pc.removeTrack(entry.videoSender);
        } catch {
          // Ignore removeTrack error
        }
        entry.videoSender = null;
        shouldNegotiate = true;
        entry.needsNegotiation = true;
      }

      if (screenAudioTrack && stream) {
        if (entry.screenAudioSender) {
          void entry.screenAudioSender
            .replaceTrack(screenAudioTrack)
            .then(() => this.applyScreenAudioSenderQoS(entry.screenAudioSender))
            .catch(() => undefined);
          const transceiver = entry.pc
            .getTransceivers()
            .find((t) => t.sender === entry.screenAudioSender);
          if (transceiver && transceiver.direction === 'inactive') {
            transceiver.direction = 'sendonly';
            shouldNegotiate = true;
          }
          if (entry.pc.signalingState !== 'stable') {
            entry.needsNegotiation = true;
          }
        } else {
          entry.screenAudioSender = entry.pc.addTrack(screenAudioTrack, stream);
          this.applyScreenAudioSenderQoS(entry.screenAudioSender);
          shouldNegotiate = true;
          entry.needsNegotiation = true;
        }
      } else if (entry.screenAudioSender) {
        try {
          entry.pc.removeTrack(entry.screenAudioSender);
        } catch {
          // Ignore removeTrack error
        }
        entry.screenAudioSender = null;
        shouldNegotiate = true;
        entry.needsNegotiation = true;
      }

      if (
        (shouldNegotiate || entry.needsNegotiation) &&
        entry.pc.signalingState === 'stable' &&
        !entry.makingOffer
      ) {
        void this.negotiatePeer(entry);
      }
    });

    if (!track) {
      if (this.localStreamViewers.size > 0) {
        this.localStreamViewers.clear();
        this.emitAndBroadcastLocalViewers();
      } else {
        this.onStreamViewersChange?.(this.selfUid, []);
      }
      this.sendSignal({ kind: 'screen-stop', fromUid: this.selfUid });
    }
    if (prevScreenAudioTrackId !== nextScreenAudioTrackId) {
      this.stopRelayCapture();
      this.refreshRelayCaptureState();
    }
    this.refreshScreenRelayState();
  }

  private emitAndBroadcastLocalViewers(): void {
    const viewerUids = Array.from(this.localStreamViewers);
    this.onStreamViewersChange?.(this.selfUid, viewerUids);
    this.sendSignal({
      kind: 'screen-viewers',
      fromUid: this.selfUid,
      viewerUids,
    });
  }

  public setWatchingStream(sharerUid: string, watching: boolean): void {
    if (this.destroyed || !sharerUid || sharerUid === this.selfUid) return;
    this.sendSignal({
      kind: 'screen-watching',
      fromUid: this.selfUid,
      toUid: sharerUid,
      watching,
    });
  }

  public subscribeRelayStats(
    peerUid: string,
    cb: (stats: StreamQualityStats) => void
  ): () => void {
    let listeners = this.relayStatsListeners.get(peerUid);
    if (!listeners) {
      listeners = new Set();
      this.relayStatsListeners.set(peerUid, listeners);
    }
    listeners.add(cb);
    const existing = this.remoteRelayStats.get(peerUid);
    if (existing && existing.h > 0) {
      try {
        cb({ width: existing.w, height: existing.h, fps: existing.fps });
      } catch {
        // Ignore listener error
      }
    }
    return () => {
      const current = this.relayStatsListeners.get(peerUid);
      if (!current) return;
      current.delete(cb);
      if (current.size === 0) {
        this.relayStatsListeners.delete(peerUid);
      }
    };
  }

  public requestScreenShare(peerUid: string): void {
    if (this.destroyed || !peerUid || peerUid === this.selfUid) return;
    this.sendSignal({
      kind: 'request-screen',
      fromUid: this.selfUid,
      toUid: peerUid,
    });
  }

  public confirmP2pVideoLive(peerUid: string): void {
    if (this.destroyed || !peerUid || peerUid === this.selfUid) return;
    const entry = this.peers.get(peerUid);
    if (!entry) return;
    const hadRelay =
      Boolean(entry.relayVideoStream) ||
      this.lastRelayFrameByPeer.has(peerUid) ||
      this.relayFrameAnnouncedPeers.has(peerUid);
    if (entry.hasLiveP2pVideo && !hadRelay) return;
    entry.hasLiveP2pVideo = true;
    if (hadRelay) {
      this.clearPeerRelayVideo(entry);
    }
    this.sendSignal({
      kind: 'screen-ack-p2p',
      fromUid: this.selfUid,
      toUid: peerUid,
    });
  }

  public async getVideoInboundStats(
    peerUid: string
  ): Promise<StreamQualityStats | null> {
    if (this.destroyed || !peerUid) return null;
    const entry = this.peers.get(peerUid);
    if (!entry || entry.pc.connectionState !== 'connected') return null;
    try {
      const stats = await entry.pc.getStats();
      let best: StreamQualityStats | null = null;
      stats.forEach((report) => {
        if (report.type !== 'inbound-rtp') return;
        const r = report as unknown as {
          kind?: string;
          mediaType?: string;
          frameWidth?: number;
          frameHeight?: number;
          framesPerSecond?: number;
        };
        if (r.kind !== 'video' && r.mediaType !== 'video') return;
        const width = typeof r.frameWidth === 'number' ? r.frameWidth : 0;
        const height = typeof r.frameHeight === 'number' ? r.frameHeight : 0;
        const fps =
          typeof r.framesPerSecond === 'number' && Number.isFinite(r.framesPerSecond)
            ? Math.round(r.framesPerSecond)
            : 0;
        if (height > 0 || fps > 0) {
          best = { width, height, fps };
        }
      });
      return best;
    } catch {
      return null;
    }
  }

  public setSelfMuted(muted: boolean): void {
    this.isSelfMuted = muted;
    this.localAudioStream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted && !this.isDeafened;
    });
    if (!muted && !this.isDeafened) {
      this.resumeAudioPlayback();
    }
  }

  public setDeafened(deafened: boolean): void {
    this.isDeafened = deafened;
    this.localAudioStream?.getAudioTracks().forEach((track) => {
      track.enabled = !deafened && !this.isSelfMuted;
    });
    this.peers.forEach((entry) => {
      this.applyPeerAudioSettings(entry);
      if (deafened && entry.p2pSpeaking) {
        entry.p2pSpeaking = false;
        this.onRemoteSpeakingChange(entry.uid, false);
      }
    });
    if (!deafened) {
      this.resumeAudioPlayback();
    }
  }

  public setPeerAudioPref(
    peerUid: string,
    pref: { muted?: boolean; volume?: number }
  ): void {
    const existing = this.peerAudioPrefs.get(peerUid) ?? {
      muted: false,
      volume: 100,
    };
    const next = {
      muted: pref.muted ?? existing.muted,
      volume:
        typeof pref.volume === 'number' && Number.isFinite(pref.volume)
          ? Math.max(0, Math.min(200, pref.volume))
          : existing.volume,
    };
    this.peerAudioPrefs.set(peerUid, next);
    const entry = this.peers.get(peerUid);
    if (entry) {
      this.applyPeerAudioSettings(entry);
    }
  }

  public setAllPeerAudioPrefs(
    prefs: Record<string, { muted?: boolean; volume?: number }>
  ): void {
    this.peerAudioPrefs.clear();
    Object.entries(prefs).forEach(([uid, pref]) => {
      this.peerAudioPrefs.set(uid, {
        muted: Boolean(pref.muted),
        volume:
          typeof pref.volume === 'number' && Number.isFinite(pref.volume)
            ? Math.max(0, Math.min(200, pref.volume))
            : 100,
      });
    });
    this.peers.forEach((entry) => {
      this.applyPeerAudioSettings(entry);
    });
  }

  private getPeerPref(peerUid: string): { muted: boolean; volume: number } {
    return (
      this.peerAudioPrefs.get(peerUid) ?? {
        muted: false,
        volume: 100,
      }
    );
  }

  private applyPeerAudioSettings(entry: PeerEntry): void {
    const pref = this.getPeerPref(entry.uid);
    const effectiveMuted = this.isDeafened || pref.muted || pref.volume <= 0;
    if (entry.audioEl) {
      entry.audioEl.muted = effectiveMuted;
      entry.audioEl.volume = Math.min(1, Math.max(0, pref.volume / 100));
    }
    if (entry.screenAudioEl) {
      entry.screenAudioEl.muted = effectiveMuted;
      entry.screenAudioEl.volume = Math.min(1, Math.max(0, pref.volume / 100));
    }
    if (entry.relayGainNode) {
      entry.relayGainNode.gain.value = effectiveMuted
        ? 0
        : Math.max(0, Math.min(2, pref.volume / 100));
    }
    if (effectiveMuted && entry.relayWorkletNode) {
      try {
        entry.relayWorkletNode.port.postMessage({ type: 'flush' });
      } catch {
        // Ignore worklet port errors
      }
    }
  }

  public resumeAudioPlayback(): void {
    let anyBlocked = false;
    this.peers.forEach((entry) => {
      if (entry.audioEl) {
        this.applyPeerAudioSettings(entry);
        if (entry.audioEl.paused) {
          void entry.audioEl
            .play()
            .then(() => {
              if (!this.relayPlaybackCtx || this.relayPlaybackCtx.state === 'running') {
                this.onPlaybackBlockedChange?.(false);
              }
            })
            .catch(() => {
              anyBlocked = true;
              this.onPlaybackBlockedChange?.(true);
            });
        }
      }
      if (entry.screenAudioEl) {
        this.applyPeerAudioSettings(entry);
        if (entry.screenAudioEl.paused) {
          void entry.screenAudioEl.play().catch(() => undefined);
        }
      }
    });

    if (this.p2pAnalyserCtx && this.p2pAnalyserCtx.state === 'suspended') {
      void this.p2pAnalyserCtx.resume().catch(() => undefined);
    }

    if (this.relayCaptureCtx && this.relayCaptureCtx.state === 'suspended') {
      void this.relayCaptureCtx
        .resume()
        .then(() => {
          this.hasLoggedCaptureSuspended = false;
        })
        .catch(() => undefined);
    }

    try {
      const ctx = this.relayPlaybackCtx
        ? this.relayPlaybackCtx
        : (this.anyPeerNeedsRelay() || this.peers.size > 0) && this.transport !== 'supabase'
        ? this.ensureRelayPlaybackContext()
        : null;
      if (ctx && ctx.state === 'suspended') {
        anyBlocked = true;
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') {
              this.onPlaybackBlockedChange?.(false);
            }
          })
          .catch(() => {
            this.onPlaybackBlockedChange?.(true);
          });
      }
    } catch {
      // Ignore AudioContext init errors
    }

    if (!anyBlocked) {
      this.onPlaybackBlockedChange?.(false);
    }
    this.emitDiagnostics();
  }

  public prewarmAudio(): void {
    try {
      const ctx = this.ensureRelayPlaybackContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') {
              this.onPlaybackBlockedChange?.(false);
            }
          })
          .catch(() => undefined);
      }
    } catch {
      // Ignore AudioContext init errors
    }
    this.resumeAudioPlayback();
  }

  private anyPeerNeedsRelay(): boolean {
    if (this.transport === 'supabase') return false;
    for (const entry of this.peers.values()) {
      if (
        entry.peerRequestedRelay ||
        ((!entry.p2pConnected || entry.p2pMediaStalled) && entry.relayFallbackActive)
      ) {
        return true;
      }
    }
    return false;
  }

  private anyPeerNeedsScreenRelay(): boolean {
    if (this.transport === 'supabase') return false;
    for (const entry of this.peers.values()) {
      if (
        entry.relayVideoRequested ||
        ((!entry.p2pConnected || entry.p2pMediaStalled) && entry.relayFallbackActive)
      ) {
        return true;
      }
    }
    return false;
  }

  private refreshScreenRelayState(): void {
    const track = this.localScreenStream?.getVideoTracks()[0];
    const shouldCapture =
      !this.destroyed &&
      Boolean(track && track.readyState === 'live') &&
      this.anyPeerNeedsScreenRelay();

    if (!shouldCapture || !this.localScreenStream) {
      this.stopScreenRelayCapture();
      return;
    }

    if (!this.screenRelayVideo && typeof document !== 'undefined') {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.style.width = '2px';
      video.style.height = '2px';
      video.style.display = 'block';
      const host = getScreenCaptureHostElement();
      host?.appendChild(video);
      video.onloadeddata = () => {
        void this.captureAndSendScreenFrame(true);
      };
      video.srcObject = this.localScreenStream;
      void video.play().catch(() => undefined);
      this.screenRelayVideo = video;
    } else if (
      this.screenRelayVideo &&
      this.screenRelayVideo.srcObject !== this.localScreenStream
    ) {
      this.screenRelayVideo.srcObject = this.localScreenStream;
      void this.screenRelayVideo.play().catch(() => undefined);
    }

    if (this.screenRelayTimer === null) {
      this.screenRelayStillRefined = false;
      this.screenPrevLuma = null;
      this.screenRelayInFlight.clear();
      void this.captureAndSendScreenFrame(true);
      this.screenRelayTimer = window.setInterval(() => {
        void this.captureAndSendScreenFrame(false);
      }, 33);
    }
  }

  private checkWebpEncodeSupport(canvas: HTMLCanvasElement): boolean {
    if (this.supportsWebpEncode !== null) return this.supportsWebpEncode;
    try {
      const probe = canvas.toDataURL('image/webp', 0.5);
      this.supportsWebpEncode = probe.startsWith('data:image/webp');
    } catch {
      this.supportsWebpEncode = false;
    }
    return this.supportsWebpEncode;
  }

  public subscribeRelayFrame(
    peerUid: string,
    cb: (dataUrl: string) => void
  ): () => void {
    let listeners = this.relayFrameListeners.get(peerUid);
    if (!listeners) {
      listeners = new Set();
      this.relayFrameListeners.set(peerUid, listeners);
    }
    listeners.add(cb);
    const latest = this.lastRelayFrameByPeer.get(peerUid);
    if (latest) {
      try {
        cb(latest);
      } catch {
        // Ignore listener errors
      }
    }
    return () => {
      const current = this.relayFrameListeners.get(peerUid);
      if (!current) return;
      current.delete(cb);
      if (current.size === 0) {
        this.relayFrameListeners.delete(peerUid);
      }
    };
  }

  private async captureAndSendScreenFrame(force: boolean): Promise<void> {
    if (
      this.destroyed ||
      !this.joined ||
      this.transport === 'supabase' ||
      !this.localScreenStream ||
      !this.anyPeerNeedsScreenRelay() ||
      (this.screenRelayEncoding && !force)
    ) {
      return;
    }

    const now = Date.now();
    // Prune timed-out ACKs so dropped packets never stall the pipeline
    this.screenRelayInFlight.forEach((sentAt, seq) => {
      if (now - sentAt > 650) {
        this.screenRelayInFlight.delete(seq);
      }
    });
    // Small sliding window (up to 3 frames) unlocks ~20-30 FPS even on 120-180ms RTT links without bufferbloat
    const maxInFlight = 3;
    if (!force && this.screenRelayInFlight.size >= maxInFlight) {
      return;
    }

    const buffered = this.ws ? this.ws.bufferedAmount : 0;
    const prioritizeVoice = this.anyPeerNeedsRelay();
    // Allow smooth pipelining of 2-3 game frames without starving voice
    if (buffered > (prioritizeVoice ? 190_000 : 290_000)) {
      return;
    }

    const baseMinInterval = prioritizeVoice ? 46 : 40;
    const rttPaced =
      this.screenRelayRttMs > 260
        ? Math.min(120, Math.round(this.screenRelayRttMs / maxInFlight))
        : baseMinInterval;
    const minInterval = Math.max(baseMinInterval, rttPaced);
    if (!force && now - this.screenRelayLastSentAt < minInterval) {
      return;
    }
    if (typeof document === 'undefined') return;

    this.screenRelayEncoding = true;

    const track = this.localScreenStream.getVideoTracks()[0];
    if (!track || track.readyState !== 'live') {
      this.screenRelayEncoding = false;
      return;
    }

    if (!this.screenRelayCanvas) {
      this.screenRelayCanvas = document.createElement('canvas');
      this.screenRelayCtx = this.screenRelayCanvas.getContext('2d', {
        alpha: false,
      });
    }
    const canvas = this.screenRelayCanvas;
    const ctx = this.screenRelayCtx;
    if (!canvas || !ctx) {
      this.screenRelayEncoding = false;
      return;
    }

    let frameSource: CanvasImageSource | null = null;
    let srcW = 0;
    let srcH = 0;
    let grabbedBitmap: ImageBitmap | null = null;

    // Prefer live <video> element draw first (zero IPC/ImageBitmap allocation overhead per frame)
    const video = this.screenRelayVideo;
    if (
      video &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      frameSource = video;
      srcW = video.videoWidth;
      srcH = video.videoHeight;
    } else {
      // Fallback to a cached ImageCapture instance if the hidden video isn't producing frames yet
      const ImageCaptureCtor = (
        window as unknown as {
          ImageCapture?: new (t: MediaStreamTrack) => {
            grabFrame: () => Promise<ImageBitmap>;
          };
        }
      ).ImageCapture;
      if (typeof ImageCaptureCtor === 'function') {
        try {
          if (
            !this.screenRelayCapture ||
            this.screenRelayCaptureTrackId !== track.id
          ) {
            this.screenRelayCapture = new ImageCaptureCtor(track);
            this.screenRelayCaptureTrackId = track.id;
          }
          grabbedBitmap = await this.screenRelayCapture.grabFrame();
          if (grabbedBitmap && grabbedBitmap.width > 0 && grabbedBitmap.height > 0) {
            frameSource = grabbedBitmap;
            srcW = grabbedBitmap.width;
            srcH = grabbedBitmap.height;
          }
        } catch {
          grabbedBitmap = null;
          this.screenRelayCapture = null;
          this.screenRelayCaptureTrackId = null;
        }
      }
    }

    if (!frameSource) {
      this.screenRelayEncoding = false;
      return;
    }

    // Sample a tiny 96x54 luma grid to detect static screens vs cursor/subtle vs full motion
    const DIFF_W = 96;
    const DIFF_H = 54;
    const DIFF_PIXELS = DIFF_W * DIFF_H;
    let changedRatio = 1;
    let isStatic = false;
    let nextLuma: Uint8Array | null = null;
    try {
      if (!this.screenDiffCanvas) {
        this.screenDiffCanvas = document.createElement('canvas');
        this.screenDiffCanvas.width = DIFF_W;
        this.screenDiffCanvas.height = DIFF_H;
        this.screenDiffCtx = this.screenDiffCanvas.getContext('2d', {
          alpha: false,
          willReadFrequently: true,
        });
      }
      const dCtx = this.screenDiffCtx;
      if (dCtx) {
        dCtx.imageSmoothingEnabled = true;
        dCtx.imageSmoothingQuality = 'low';
        dCtx.drawImage(frameSource, 0, 0, DIFF_W, DIFF_H);
        const rgba = dCtx.getImageData(0, 0, DIFF_W, DIFF_H).data;
        nextLuma = new Uint8Array(DIFF_PIXELS);
        let changedCount = 0;
        let maxDiff = 0;
        const prev = this.screenPrevLuma;
        for (let i = 0; i < DIFF_PIXELS; i++) {
          const p = i * 4;
          const l = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
          nextLuma[i] = l;
          if (prev) {
            const d = Math.abs(l - prev[i]);
            if (d > maxDiff) maxDiff = d;
            if (d > 5) changedCount++;
          }
        }
        if (!force && prev) {
          changedRatio = changedCount / DIFF_PIXELS;
          isStatic = changedCount === 0 && maxDiff < 5;
        }
      }
    } catch {
      nextLuma = null;
      isStatic = false;
      changedRatio = 1;
    }

    const sendStillRefine =
      isStatic &&
      !this.screenRelayStillRefined &&
      now - this.screenRelayLastMotionAt >= 320;

    if (!force && isStatic && !sendStillRefine) {
      if (grabbedBitmap && typeof grabbedBitmap.close === 'function') {
        try {
          grabbedBitmap.close();
        } catch {
          // Ignore bitmap close error
        }
      }
      this.screenRelayEncoding = false;
      return;
    }

    const mime = this.checkWebpEncodeSupport(canvas)
      ? 'image/webp'
      : 'image/jpeg';

    const encodeAt = (
      maxWidth: number,
      quality: number,
      highQuality = false
    ): { w: number; h: number; data: string } | null => {
      const scale = Math.min(1, maxWidth / srcW);
      const w = Math.max(160, Math.round(srcW * scale));
      const h = Math.max(90, Math.round(srcH * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = highQuality ? 'high' : 'medium';
      ctx.drawImage(frameSource!, 0, 0, w, h);
      const data = canvas.toDataURL(mime, quality);
      return { w, h, data };
    };

    try {
      const isSharpFrame = force || sendStillRefine;
      const isBigMotion = !isSharpFrame && (changedRatio >= 0.025 || buffered > 64_000);
      let encoded: { w: number; h: number; data: string } | null;
      let hardLimit: number;

      if (isSharpFrame) {
        // Gear 2: Crisp still/keyframe in a single pass with one fallback if oversized
        encoded = prioritizeVoice
          ? encodeAt(1280, mime === 'image/webp' ? 0.78 : 0.72, true)
          : encodeAt(1600, mime === 'image/webp' ? 0.8 : 0.74, true);
        hardLimit = prioritizeVoice ? 260_000 : 320_000;
        if (encoded && encoded.data.length > hardLimit) {
          encoded = encodeAt(1152, 0.66, false);
        }
      } else if (isBigMotion) {
        // Gear 1: Single-pass nimble WebP frame for smooth 3D game motion (no triple-encode stutter!)
        encoded = prioritizeVoice
          ? encodeAt(960, mime === 'image/webp' ? 0.54 : 0.5, false)
          : encodeAt(1152, mime === 'image/webp' ? 0.58 : 0.52, false);
        hardLimit = 185_000;
        if (encoded && encoded.data.length > hardLimit) {
          encoded = encodeAt(854, 0.48, false);
        }
      } else {
        // Subtle motion: mouse move, cursor blink, typing
        encoded = prioritizeVoice
          ? encodeAt(1080, mime === 'image/webp' ? 0.64 : 0.58, false)
          : encodeAt(1280, mime === 'image/webp' ? 0.68 : 0.62, false);
        hardLimit = 210_000;
        if (encoded && encoded.data.length > hardLimit) {
          encoded = encodeAt(960, 0.54, false);
        }
      }

      if (!encoded || encoded.data.length > hardLimit) {
        return;
      }

      const seq = ++this.screenRelaySeq;
      const sentAt = Date.now();
      this.screenRelayLastSentAt = sentAt;
      this.screenRelayInFlight.set(seq, sentAt);
      if (nextLuma) {
        this.screenPrevLuma = nextLuma;
      }
      if (sendStillRefine || force) {
        this.screenRelayStillRefined = sendStillRefine;
        if (force) {
          this.screenRelayLastMotionAt = sentAt;
        }
      } else {
        this.screenRelayLastMotionAt = sentAt;
        this.screenRelayStillRefined = false;
      }

      this.sendSignal({
        kind: 'screen-frame',
        fromUid: this.selfUid,
        seq,
        w: encoded.w,
        h: encoded.h,
        data: encoded.data,
      });
    } catch {
      // Ignore canvas readback/encode errors
    } finally {
      this.screenRelayEncoding = false;
      if (grabbedBitmap && typeof grabbedBitmap.close === 'function') {
        try {
          grabbedBitmap.close();
        } catch {
          // Ignore bitmap close error
        }
      }
    }
  }

  private stopScreenRelayCapture(): void {
    if (this.screenRelayTimer !== null) {
      window.clearInterval(this.screenRelayTimer);
      this.screenRelayTimer = null;
    }
    if (this.screenRelayVideo) {
      this.screenRelayVideo.onloadeddata = null;
      this.screenRelayVideo.srcObject = null;
      this.screenRelayVideo.remove();
      this.screenRelayVideo = null;
    }
    this.screenRelayCanvas = null;
    this.screenRelayCtx = null;
    this.screenDiffCanvas = null;
    this.screenDiffCtx = null;
    this.screenPrevLuma = null;
    this.screenRelayInFlight.clear();
    this.screenRelayEncoding = false;
    this.screenRelayRttMs = 0;
    this.screenRelayLastMotionAt = 0;
    this.screenRelayStillRefined = false;
    this.screenRelayCapture = null;
    this.screenRelayCaptureTrackId = null;
  }

  private clearPeerRelayVideo(entry: PeerEntry): void {
    const hadRelay =
      Boolean(entry.relayVideoStream) ||
      Boolean(entry.relayCanvas) ||
      this.lastRelayFrameByPeer.has(entry.uid) ||
      this.relayFrameAnnouncedPeers.has(entry.uid);
    if (entry.relayVideoStream) {
      entry.relayVideoStream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop error
        }
      });
      entry.relayVideoStream = null;
    }
    if (entry.relayCanvas) {
      entry.relayCanvas.remove();
      entry.relayCanvas = null;
    }
    entry.relayCtx = null;
    entry.relayFrameImg = null;
    entry.relayFrameDecoding = false;
    entry.relayFrameCount = 0;
    entry.relayPendingFrame = null;
    this.lastRelayFrameByPeer.delete(entry.uid);
    this.relayFrameAnnouncedPeers.delete(entry.uid);
    this.remoteRelayStats.delete(entry.uid);
    if (hadRelay) {
      this.onRemoteRelayFrameCleared?.(entry.uid);
    }
  }

  private renderRelayScreenFrame(
    entry: PeerEntry,
    w: number,
    h: number,
    dataUrl: string,
    seq?: number
  ): void {
    if (this.destroyed || (entry.p2pConnected && entry.hasLiveP2pVideo)) {
      return;
    }
    if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
      return;
    }

    this.lastRelayFrameByPeer.set(entry.uid, dataUrl);

    // Track real received relay resolution & rolling FPS (throttled emits to keep overhead near zero)
    const now = Date.now();
    let stat = this.remoteRelayStats.get(entry.uid);
    if (!stat) {
      stat = { w, h, fps: 0, lastEmitAt: 0, frameTimes: [] };
      this.remoteRelayStats.set(entry.uid, stat);
    }
    stat.w = w;
    stat.h = h;
    const prevTime =
      stat.frameTimes.length > 0
        ? stat.frameTimes[stat.frameTimes.length - 1]
        : 0;
    // Ignore long idle gaps (> 600ms) when computing active FPS so static screens retain last crisp rate
    if (prevTime > 0 && now - prevTime > 650) {
      stat.frameTimes = [now];
    } else {
      stat.frameTimes.push(now);
      const cutoff = now - 1800;
      while (stat.frameTimes.length > 0 && stat.frameTimes[0] < cutoff) {
        stat.frameTimes.shift();
      }
      if (stat.frameTimes.length >= 2) {
        const spanSec = Math.max(0.18, (now - stat.frameTimes[0]) / 1000);
        stat.fps = Math.max(
          1,
          Math.min(60, Math.round((stat.frameTimes.length - 1) / spanSec))
        );
      } else if (stat.fps === 0) {
        stat.fps = 1;
      }
    }
    if (now - stat.lastEmitAt >= 400) {
      stat.lastEmitAt = now;
      const statListeners = this.relayStatsListeners.get(entry.uid);
      if (statListeners && statListeners.size > 0) {
        const snapshot: StreamQualityStats = {
          width: stat.w,
          height: stat.h,
          fps: stat.fps,
        };
        statListeners.forEach((cb) => {
          try {
            cb(snapshot);
          } catch {
            // Ignore listener error
          }
        });
      }
    }

    // Push directly to subscribed <img> DOM nodes (zero full-app React re-renders per frame)
    const listeners = this.relayFrameListeners.get(entry.uid);
    if (listeners && listeners.size > 0) {
      listeners.forEach((cb) => {
        try {
          cb(dataUrl);
        } catch {
          // Ignore listener error
        }
      });
    }

    // Only notify React state once per peer stream so App mounts the card without re-rendering per frame
    if (!this.relayFrameAnnouncedPeers.has(entry.uid)) {
      this.relayFrameAnnouncedPeers.add(entry.uid);
      this.onRemoteRelayFrame?.(entry.uid, dataUrl);
    }

    if (typeof seq === 'number') {
      this.sendSignal({
        kind: 'screen-frame-ack',
        fromUid: this.selfUid,
        toUid: entry.uid,
        seq,
      });
    }
  }

  private ensureRelayPlaybackContext(): AudioContext | null {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.relayPlaybackCtx) {
      this.relayPlaybackCtx = new AudioCtx({ latencyHint: 'interactive' });
      this.relayPlaybackWorkletState = 'idle';
    }
    const ctx = this.relayPlaybackCtx;

    if (
      this.relayPlaybackWorkletState === 'idle' &&
      ctx.audioWorklet &&
      typeof ctx.audioWorklet.addModule === 'function'
    ) {
      this.relayPlaybackWorkletState = 'loading';
      try {
        const blob = new Blob([RELAY_PLAYBACK_WORKLET_CODE], {
          type: 'application/javascript',
        });
        const url = URL.createObjectURL(blob);
        void ctx.audioWorklet
          .addModule(url)
          .then(() => {
            if (this.destroyed || this.relayPlaybackCtx !== ctx) return;
            this.relayPlaybackWorkletState = 'ready';
          })
          .catch(() => {
            if (this.relayPlaybackCtx === ctx) {
              this.relayPlaybackWorkletState = 'failed';
            }
          })
          .finally(() => {
            URL.revokeObjectURL(url);
          });
      } catch {
        this.relayPlaybackWorkletState = 'failed';
      }
    }

    return ctx;
  }

  private sendRelayAudioFrame(samples: Float32Array): void {
    if (this.destroyed || !this.joined || this.isDeafened) return;
    const mTrack = this.localAudioStream?.getAudioTracks()[0];
    const sTrack = this.localScreenStream?.getAudioTracks()[0];
    const micActive = Boolean(!this.isSelfMuted && mTrack && mTrack.enabled);
    const screenAudioActive = Boolean(
      sTrack && sTrack.readyState === 'live' && sTrack.enabled
    );
    if ((!micActive && !screenAudioActive) || !this.anyPeerNeedsRelay()) {
      return;
    }
    if (this.relayCaptureCtx && this.relayCaptureCtx.state === 'suspended') {
      void this.relayCaptureCtx.resume().catch(() => undefined);
    }
    // Drop stale audio instead of flooding TCP send buffer during lag spikes
    if (this.ws && this.ws.bufferedAmount > RELAY_MAX_WS_BUFFERED_BYTES) {
      return;
    }

    const encoded = new Uint8Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      encoded[i] = encodeMuLawSample(samples[i]);
    }
    this.relayAudioSeq += 1;
    this.relayTxCount += 1;
    this.sendSignal({
      kind: 'audio-pcm',
      fromUid: this.selfUid,
      sr: RELAY_TARGET_SAMPLE_RATE,
      seq: this.relayAudioSeq,
      data: uint8ToBase64(encoded),
    });
  }

  private refreshRelayCaptureState(): void {
    const micTrack = this.localAudioStream?.getAudioTracks()[0] ?? null;
    const screenAudioTrack =
      this.localScreenStream?.getAudioTracks()[0] ?? null;
    const micTrackLive = Boolean(micTrack && micTrack.readyState !== 'ended');
    const screenTrackLive = Boolean(
      screenAudioTrack && screenAudioTrack.readyState !== 'ended'
    );
    const hasAudioTrack = micTrackLive || screenTrackLive;
    const shouldCapture = !this.destroyed && hasAudioTrack && this.anyPeerNeedsRelay();

    if (!shouldCapture) {
      this.stopRelayCapture();
      return;
    }

    const nextMicId = micTrackLive ? micTrack?.id ?? null : null;
    const nextScreenId = screenTrackLive ? screenAudioTrack?.id ?? null : null;
    if (
      (this.relayCaptureWorklet || this.relayCaptureProcessor) &&
      (this.relayCaptureMicTrackId !== nextMicId ||
        this.relayCaptureScreenTrackId !== nextScreenId)
    ) {
      this.stopRelayCapture();
    }

    if (
      this.relayCaptureWorklet ||
      this.relayCaptureProcessor ||
      this.relayCaptureStarting
    ) {
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    this.relayCaptureStarting = true;
    void (async () => {
      try {
        // Reuse the user-gesture-unlocked playback AudioContext so relay capture never stays stuck suspended
        const sharedCtx = this.ensureRelayPlaybackContext();
        const ctx = sharedCtx ?? new AudioCtx({ latencyHint: 'interactive' });
        const ownsCtx = ctx !== this.relayPlaybackCtx;
        if (ctx.state === 'suspended') {
          if (!this.hasLoggedCaptureSuspended) {
            this.hasLoggedCaptureSuspended = true;
            console.warn(
              '[Voice] Relay capture AudioContext is suspended until user interaction.'
            );
          }
          void ctx
            .resume()
            .then(() => {
              if (ctx.state === 'running') {
                this.hasLoggedCaptureSuspended = false;
              }
            })
            .catch(() => undefined);
        }

        const freshMicTrack = this.localAudioStream?.getAudioTracks()[0] ?? null;
        const freshScreenAudioTrack =
          this.localScreenStream?.getAudioTracks()[0] ?? null;
        if (
          this.destroyed ||
          !this.anyPeerNeedsRelay() ||
          (!freshMicTrack && !freshScreenAudioTrack)
        ) {
          if (ownsCtx) {
            void ctx.close().catch(() => undefined);
          }
          return;
        }

        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        let source: MediaStreamAudioSourceNode | null = null;
        if (freshMicTrack) {
          source = ctx.createMediaStreamSource(new MediaStream([freshMicTrack]));
        }

        let screenSource: MediaStreamAudioSourceNode | null = null;
        if (freshScreenAudioTrack) {
          screenSource = ctx.createMediaStreamSource(
            new MediaStream([freshScreenAudioTrack])
          );
        }

        if (!source && !screenSource) {
          if (ownsCtx) {
            void ctx.close().catch(() => undefined);
          }
          return;
        }

        // Prefer off-main-thread AudioWorklet capture so UI updates never stutter microphone audio
        if (
          ctx.audioWorklet &&
          typeof ctx.audioWorklet.addModule === 'function' &&
          typeof AudioWorkletNode !== 'undefined'
        ) {
          let blobUrl = '';
          try {
            if (this.relayCaptureWorkletLoadedCtx !== ctx) {
              const blob = new Blob([RELAY_CAPTURE_WORKLET_CODE], {
                type: 'application/javascript',
              });
              blobUrl = URL.createObjectURL(blob);
              await ctx.audioWorklet.addModule(blobUrl);
              URL.revokeObjectURL(blobUrl);
              blobUrl = '';
              this.relayCaptureWorkletLoadedCtx = ctx;
            }

            if (this.destroyed || !this.anyPeerNeedsRelay()) {
              if (ownsCtx) {
                void ctx.close().catch(() => undefined);
              }
              return;
            }

            const workletNode = new AudioWorkletNode(
              ctx,
              'cadence-relay-capture',
              {
                numberOfInputs: 1,
                numberOfOutputs: 1,
                outputChannelCount: [1],
                processorOptions: {
                  targetRate: RELAY_TARGET_SAMPLE_RATE,
                  frameSize: RELAY_FRAME_SAMPLES,
                },
              }
            );
            workletNode.port.onmessage = (evt) => {
              if (this.destroyed || !evt.data) return;
              const samples = new Float32Array(evt.data as ArrayBuffer);
              this.sendRelayAudioFrame(samples);
            };
            source?.connect(workletNode);
            screenSource?.connect(workletNode);
            workletNode.connect(silentGain);
            silentGain.connect(ctx.destination);

            this.relayCaptureCtx = ctx;
            this.relayCaptureSource = source;
            this.relayScreenAudioSource = screenSource;
            this.relayCaptureWorklet = workletNode;
            this.relayCaptureSink = silentGain;
            this.relayCaptureMicTrackId = freshMicTrack?.id ?? null;
            this.relayCaptureScreenTrackId = freshScreenAudioTrack?.id ?? null;
            return;
          } catch {
            if (blobUrl) URL.revokeObjectURL(blobUrl);
            // Fall through to ScriptProcessorNode fallback
          }
        }

        const processor = ctx.createScriptProcessor(1024, 1, 1);
        this.relaySampleQueue = [];
        this.relayPrevFrame = null;
        this.relayHangoverFrames = 0;
        this.relayLpState = 0;
        const cutoffHz = Math.min(7200, RELAY_TARGET_SAMPLE_RATE * 0.45);
        const lpAlpha = Math.min(
          1,
          (2 * Math.PI * cutoffHz) / Math.max(8000, ctx.sampleRate)
        );

        processor.onaudioprocess = (evt) => {
          if (this.destroyed || !this.joined || this.isDeafened) return;
          const mTrack = this.localAudioStream?.getAudioTracks()[0];
          const sTrack = this.localScreenStream?.getAudioTracks()[0];
          const micActive = Boolean(!this.isSelfMuted && mTrack && mTrack.enabled);
          const screenAudioActive = Boolean(
            sTrack && sTrack.readyState === 'live' && sTrack.enabled
          );
          if ((!micActive && !screenAudioActive) || !this.anyPeerNeedsRelay()) {
            return;
          }

          const rawInput = evt.inputBuffer.getChannelData(0);
          const filtered = new Float32Array(rawInput.length);
          let lp = this.relayLpState;
          for (let i = 0; i < rawInput.length; i++) {
            lp += lpAlpha * (rawInput[i] - lp);
            filtered[i] = lp;
          }
          this.relayLpState = lp;

          const downsampled = resampleLinear(
            filtered,
            ctx.sampleRate,
            RELAY_TARGET_SAMPLE_RATE
          );
          for (let i = 0; i < downsampled.length; i++) {
            this.relaySampleQueue.push(downsampled[i]);
          }

          while (this.relaySampleQueue.length >= RELAY_FRAME_SAMPLES) {
            const frame = new Float32Array(
              this.relaySampleQueue.splice(0, RELAY_FRAME_SAMPLES)
            );
            let energy = 0;
            for (let i = 0; i < frame.length; i++) {
              energy += frame[i] * frame[i];
            }
            const rms = Math.sqrt(energy / frame.length);
            const isOpen =
              this.relayHangoverFrames > 0 ? rms >= 0.0004 : rms >= 0.0008;

            if (this.relayHangoverFrames === 0) {
              if (isOpen) {
                if (this.relayPrevFrame) {
                  this.sendRelayAudioFrame(this.relayPrevFrame);
                  this.relayPrevFrame = null;
                }
                this.sendRelayAudioFrame(frame);
                this.relayHangoverFrames = 10;
              } else {
                this.relayPrevFrame = frame;
              }
            } else if (isOpen) {
              this.relayHangoverFrames = 10;
              this.sendRelayAudioFrame(frame);
            } else {
              this.relayHangoverFrames -= 1;
              if (this.relayHangoverFrames === 0) {
                const fadeLen = Math.min(
                  frame.length,
                  Math.floor(RELAY_TARGET_SAMPLE_RATE * 0.012)
                );
                const start = frame.length - fadeLen;
                for (let i = 0; i < fadeLen; i++) {
                  frame[start + i] *= 1 - i / fadeLen;
                }
              }
              this.sendRelayAudioFrame(frame);
            }
          }
        };

        source?.connect(processor);
        screenSource?.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(ctx.destination);

        this.relayCaptureCtx = ctx;
        this.relayCaptureSource = source;
        this.relayScreenAudioSource = screenSource;
        this.relayCaptureProcessor = processor;
        this.relayCaptureSink = silentGain;
        this.relayCaptureMicTrackId = freshMicTrack?.id ?? null;
        this.relayCaptureScreenTrackId = freshScreenAudioTrack?.id ?? null;
      } catch {
        this.stopRelayCapture();
      } finally {
        this.relayCaptureStarting = false;
      }
    })();
  }

  private stopRelayCapture(): void {
    this.relayCaptureStarting = false;
    this.relayCaptureMicTrackId = null;
    this.relayCaptureScreenTrackId = null;
    this.relaySampleQueue = [];
    this.relayPrevFrame = null;
    this.relayHangoverFrames = 0;
    this.relayLpState = 0;
    if (this.relayCaptureWorklet) {
      try {
        this.relayCaptureWorklet.port.onmessage = null;
        this.relayCaptureWorklet.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.relayCaptureWorklet = null;
    }
    if (this.relayCaptureProcessor) {
      try {
        this.relayCaptureProcessor.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.relayCaptureProcessor.onaudioprocess = null;
      this.relayCaptureProcessor = null;
    }
    if (this.relayCaptureSource) {
      try {
        this.relayCaptureSource.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.relayCaptureSource = null;
    }
    if (this.relayScreenAudioSource) {
      try {
        this.relayScreenAudioSource.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.relayScreenAudioSource = null;
    }
    if (this.relayCaptureSink) {
      try {
        this.relayCaptureSink.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.relayCaptureSink = null;
    }
    if (this.relayCaptureCtx) {
      if (this.relayCaptureCtx !== this.relayPlaybackCtx) {
        void this.relayCaptureCtx.close().catch(() => undefined);
      }
      this.relayCaptureCtx = null;
    }
  }

  private playRelayAudioChunk(
    entry: PeerEntry,
    sr: number,
    b64: string,
    seq?: number
  ): void {
    const pref = this.getPeerPref(entry.uid);
    if (
      this.destroyed ||
      this.isDeafened ||
      pref.muted ||
      pref.volume <= 0 ||
      (entry.p2pConnected && !entry.p2pMediaStalled)
    ) {
      return;
    }

    // Drop duplicate / out-of-order stale frames, but immediately accept sender restarts/reconnects
    if (typeof seq === 'number' && Number.isFinite(seq)) {
      const isSenderRestart =
        entry.lastRelaySeq > 0 && (seq <= 3 || seq < entry.lastRelaySeq - 5);
      if (
        !isSenderRestart &&
        entry.lastRelaySeq > 0 &&
        seq <= entry.lastRelaySeq
      ) {
        return;
      }
      entry.lastRelaySeq = seq;
    }

    try {
      const ctx = this.ensureRelayPlaybackContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') {
              this.onPlaybackBlockedChange?.(false);
            }
          })
          .catch(() => this.onPlaybackBlockedChange?.(true));
        if (ctx.state === 'suspended') {
          this.onPlaybackBlockedChange?.(true);
          // Do not queue frames onto a frozen suspended clock (prevents burst distortion/cutoff on resume)
          return;
        }
      }

      const bytes = base64ToUint8(b64);
      if (bytes.length === 0) return;

      const srcRate = sr || RELAY_TARGET_SAMPLE_RATE;
      const decoded = new Float32Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) {
        decoded[i] = decodeMuLawSample(bytes[i]);
      }

      if (
        this.relayPlaybackWorkletState === 'ready' &&
        typeof AudioWorkletNode !== 'undefined'
      ) {
        if (!entry.relayWorkletNode || !entry.relayGainNode) {
          if (entry.relayGainNode) {
            try {
              entry.relayGainNode.disconnect();
            } catch {
              // Ignore disconnect error
            }
          }
          const workletNode = new AudioWorkletNode(
            ctx,
            'cadence-relay-playback',
            {
              numberOfInputs: 0,
              numberOfOutputs: 1,
              outputChannelCount: [1],
            }
          );
          const gainNode = ctx.createGain();
          gainNode.gain.value = Math.max(0, Math.min(2, pref.volume / 100));
          workletNode.connect(gainNode);
          gainNode.connect(ctx.destination);
          entry.relayWorkletNode = workletNode;
          entry.relayGainNode = gainNode;
        } else {
          entry.relayGainNode.gain.value = Math.max(
            0,
            Math.min(2, pref.volume / 100)
          );
        }

        const resampled = resampleLinear(decoded, srcRate, ctx.sampleRate);
        const transferable =
          resampled.buffer.byteLength === resampled.byteLength
            ? resampled
            : resampled.slice();
        entry.relayWorkletNode.port.postMessage(
          { type: 'push', samples: transferable.buffer },
          [transferable.buffer]
        );
      } else {
        // Reuse one GainNode per peer while worklet warms up or if AudioWorklet is unavailable
        if (!entry.relayGainNode) {
          const gainNode = ctx.createGain();
          gainNode.gain.value = Math.max(0, Math.min(2, pref.volume / 100));
          gainNode.connect(ctx.destination);
          entry.relayGainNode = gainNode;
        } else {
          entry.relayGainNode.gain.value = Math.max(0, Math.min(2, pref.volume / 100));
        }

        const now = ctx.currentTime;
        const gapReset =
          entry.relayNextPlayTime < now || entry.relayNextPlayTime > now + 0.42;
        if (gapReset) {
          entry.relayNextPlayTime = now + 0.11;
          const fadeSamples = Math.min(decoded.length, Math.round(srcRate * 0.005));
          for (let i = 0; i < fadeSamples; i++) {
            decoded[i] *= i / fadeSamples;
          }
        }
        const buffer = ctx.createBuffer(1, decoded.length, srcRate);
        buffer.getChannelData(0).set(decoded);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(entry.relayGainNode);
        source.onended = () => {
          try {
            source.disconnect();
          } catch {
            // Ignore disconnect error
          }
        };
        source.start(entry.relayNextPlayTime);
        entry.relayNextPlayTime += buffer.duration;
      }

      this.onRemoteSpeakingChange(entry.uid, true);
      if (entry.relaySpeakTimeout !== null) {
        window.clearTimeout(entry.relaySpeakTimeout);
      }
      entry.relaySpeakTimeout = window.setTimeout(() => {
        if (!entry.p2pConnected) {
          this.onRemoteSpeakingChange(entry.uid, false);
        }
      }, 320);
    } catch {
      // Ignore malformed audio frame
    }
  }

  private findAudioTransceiver(entry: PeerEntry): RTCRtpTransceiver | null {
    if (entry.audioTransceiver) return entry.audioTransceiver;
    const found =
      entry.pc
        .getTransceivers()
        .find(
          (t) =>
            t.sender.track?.kind === 'audio' ||
            t.receiver.track?.kind === 'audio'
        ) ?? null;
    if (found) {
      entry.audioTransceiver = found;
    }
    return found;
  }

  private async negotiatePeer(entry: PeerEntry): Promise<void> {
    const pc = entry.pc;
    if (this.destroyed || !this.peers.has(entry.uid)) return;
    if (pc.signalingState !== 'stable' || entry.makingOffer) {
      entry.needsNegotiation = true;
      return;
    }
    try {
      entry.needsNegotiation = false;
      entry.makingOffer = true;
      const offer = await pc.createOffer();
      if (this.destroyed || pc.signalingState !== 'stable') {
        entry.needsNegotiation = true;
        return;
      }
      const tunedSdp = offer.sdp ? tuneOpusSdp(offer.sdp) : undefined;
      try {
        await pc.setLocalDescription(
          tunedSdp ? { type: offer.type, sdp: tunedSdp } : offer
        );
      } catch {
        await pc.setLocalDescription(offer);
      }
      if (pc.localDescription) {
        this.sendSignal({
          kind: 'sdp',
          fromUid: this.selfUid,
          toUid: entry.uid,
          description: pc.localDescription.toJSON(),
        });
      }
    } catch (err) {
      const msg = formatRtcError(err);
      this.lastSdpErrMap.set(entry.uid, `offer:${msg}`);
      console.warn(`[Voice] negotiatePeer failed for ${entry.uid.slice(0, 8)}:`, msg);
      if (err instanceof Error && err.name === 'OperationError') {
        this.resetBrokenPeer(entry.uid, 'offer_op_error');
      }
    } finally {
      entry.makingOffer = false;
      if (entry.needsNegotiation && pc.signalingState === 'stable' && this.peers.get(entry.uid) === entry) {
        void this.negotiatePeer(entry);
      }
    }
  }

  private resetBrokenPeer(peerUid: string, reason: string): boolean {
    if (this.destroyed) return false;
    const now = Date.now();
    const last = this.lastPeerResetAtMap.get(peerUid) ?? 0;
    if (now - last < 15000) return false;
    this.lastPeerResetAtMap.set(peerUid, now);
    console.warn(`[Voice] Resetting RTCPeerConnection for ${peerUid.slice(0, 8)} (${reason})`);
    this.closePeer(peerUid);
    this.ensurePeer(peerUid, this.selfUid > peerUid);
    if (this.selfUid < peerUid) {
      this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
    }
    return true;
  }

  private ensurePeer(peerUid: string, initiateOffer: boolean): PeerEntry {
    const existing = this.peers.get(peerUid);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: this.iceServers,
      iceCandidatePoolSize: this.hasTurnServer ? 6 : 4,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    const entry: PeerEntry = {
      uid: peerUid,
      pc,
      makingOffer: false,
      ignoreOffer: false,
      needsNegotiation: false,
      pendingCandidates: [],
      localCandidates: [],
      audioTransceiver: null,
      videoSender: null,
      screenAudioSender: null,
      audioEl: null,
      screenAudioEl: null,
      audioStream: null,
      screenAudioStream: null,
      videoStream: null,
      hasLiveP2pVideo: false,
      relayVideoRequested: false,
      relayCanvas: null,
      relayCtx: null,
      relayVideoStream: null,
      relayFrameImg: null,
      relayFrameDecoding: false,
      relayFrameCount: 0,
      relayPendingFrame: null,
      analyserTimer: null,
      analyserSource: null,
      p2pSpeaking: false,
      p2pConnected: false,
      p2pMediaStalled: false,
      peerRequestedRelay: false,
      p2pConnectedAt: 0,
      lastAudioBytesReceived: 0,
      lastAudioStatsAt: 0,
      audioStallStrikes: 0,
      p2pHealthCheckInFlight: false,
      p2pHealthTimer: null,
      loggedOntrackAudio: false,
      loggedPlayBlocked: false,
      relayFallbackActive: false,
      relayTimer: null,
      disconnectTimer: null,
      lastRelaySeq: 0,
      lastRelayNackAt: 0,
      relayNextPlayTime: 0,
      relaySpeakTimeout: null,
      relayWorkletNode: null,
      relayGainNode: null,
    };
    this.peers.set(peerUid, entry);
    this.onPeerModeChange?.(peerUid, 'connecting');

    // If direct WebRTC P2P / TURN cannot traverse NAT/ISP without VPN in time, enable bidirectional WebSocket audio & screen relay
    const fallbackDelayMs = this.hasTurnServer ? 6000 : 3500;
    const scheduleRelayFallback = (delayMs: number) => {
      entry.relayTimer = window.setTimeout(() => {
        if (this.destroyed || !this.peers.has(peerUid) || (entry.p2pConnected && !entry.p2pMediaStalled)) {
          return;
        }
        // Wait for signaling socket join before declaring P2P unreachable
        if (!this.joined) {
          scheduleRelayFallback(1500);
          return;
        }
        if (this.transport !== 'supabase') {
          if (!entry.relayFallbackActive) {
            console.info(
              `[Voice] Peer ${peerUid.slice(0, 8)} switched to WebSocket relay (P2P still ${pc.connectionState || pc.iceConnectionState})`
            );
          }
          entry.relayFallbackActive = true;
          this.notifyRelayNeeded(entry, true);
          this.onPeerModeChange?.(peerUid, 'relay');
          this.refreshRelayCaptureState();
          this.refreshScreenRelayState();
        }
        // If peer stays stuck in connecting/checking (e.g. initial STUN-only or stale mobile NAT), retry ICE once with latest ICE servers
        entry.relayTimer = window.setTimeout(() => {
          entry.relayTimer = null;
          if (
            this.destroyed ||
            !this.peers.has(peerUid) ||
            (entry.p2pConnected && !entry.p2pMediaStalled) ||
            pc.connectionState === 'connected'
          ) {
            return;
          }
          try {
            pc.setConfiguration({
              iceServers: this.iceServers,
              iceCandidatePoolSize: this.hasTurnServer ? 6 : 4,
              bundlePolicy: 'max-bundle',
              rtcpMuxPolicy: 'require',
            });
          } catch {
            // Ignore browsers that restrict setConfiguration
          }
          try {
            pc.restartIce();
            if (this.selfUid > peerUid) {
              if (!entry.makingOffer && pc.signalingState === 'stable') {
                void this.negotiatePeer(entry);
              } else if (!pc.remoteDescription && pc.localDescription) {
                this.sendSignal({
                  kind: 'sdp',
                  fromUid: this.selfUid,
                  toUid: peerUid,
                  description: pc.localDescription.toJSON(),
                });
              } else {
                entry.needsNegotiation = true;
              }
            } else if (!pc.remoteDescription) {
              this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
            }
          } catch (err) {
            const msg =
              err instanceof Error ? `${err.name}: ${err.message}` : String(err);
            this.lastSdpErrMap.set(peerUid, `retry:${msg}`.slice(0, 90));
            console.warn(`[Voice] ICE retry failed for ${peerUid.slice(0, 8)}:`, msg);
          }
        }, 5000);
      }, delayMs);
    };
    scheduleRelayFallback(fallbackDelayMs);

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        const candJson = evt.candidate.toJSON();
        entry.localCandidates.push(candJson);
        this.sendSignal({
          kind: 'ice',
          fromUid: this.selfUid,
          toUid: peerUid,
          candidate: candJson,
        });
      }
    };

    pc.onsignalingstatechange = () => {
      if (pc.signalingState === 'stable') {
        entry.ignoreOffer = false;
        if (entry.needsNegotiation && !entry.makingOffer) {
          void this.negotiatePeer(entry);
        }
      }
    };

    pc.onnegotiationneeded = () => {
      if (this.selfUid > peerUid || pc.remoteDescription !== null) {
        void this.negotiatePeer(entry);
      }
    };

    pc.ontrack = (evt) => {
      if (this.destroyed) return;
      const track = evt.track;

      if (track.kind === 'audio') {
        this.applyAudioReceiverLowLatency(evt.receiver);
        if (!entry.loggedOntrackAudio) {
          entry.loggedOntrackAudio = true;
          console.info(
            `[Voice] Received remote P2P audio track from ${peerUid.slice(0, 8)} (muted=${track.muted}, state=${track.readyState})`
          );
        }
        const existingPrimaryId = entry.audioStream?.getAudioTracks()[0]?.id;
        if (!entry.audioStream || existingPrimaryId === track.id) {
          const audioStream = new MediaStream([track]);
          entry.audioStream = audioStream;
          this.attachRemoteAudio(entry, audioStream);
          track.onended = () => {
            this.onRemoteSpeakingChange(peerUid, false);
          };
        } else {
          const screenAudioStream = new MediaStream([track]);
          entry.screenAudioStream = screenAudioStream;
          this.attachRemoteScreenAudio(entry, screenAudioStream);
          track.onended = () => {
            entry.screenAudioStream = null;
            if (entry.screenAudioEl) {
              entry.screenAudioEl.srcObject = null;
            }
          };
        }
      } else if (track.kind === 'video') {
        this.applyVideoReceiverLowLatency(evt.receiver);
        const videoStream = new MediaStream([track]);
        entry.videoStream = videoStream;
        entry.hasLiveP2pVideo = !track.muted && track.readyState === 'live';
        if (entry.hasLiveP2pVideo) {
          this.clearPeerRelayVideo(entry);
          this.sendSignal({
            kind: 'screen-ack-p2p',
            fromUid: this.selfUid,
            toUid: peerUid,
          });
        }
        if (entry.hasLiveP2pVideo || !entry.relayVideoStream) {
          this.onRemoteVideoStream(peerUid, videoStream);
        }
        let muteDebounceTimer: number | null = null;
        track.onunmute = () => {
          if (muteDebounceTimer !== null) {
            window.clearTimeout(muteDebounceTimer);
            muteDebounceTimer = null;
          }
          if (this.destroyed || !this.peers.has(peerUid)) return;
          const hadRelay =
            Boolean(entry.relayVideoStream) ||
            this.lastRelayFrameByPeer.has(peerUid) ||
            this.relayFrameAnnouncedPeers.has(peerUid);
          const wasLive = entry.hasLiveP2pVideo;
          entry.hasLiveP2pVideo = true;
          if (hadRelay) {
            this.clearPeerRelayVideo(entry);
          }
          if (!wasLive || hadRelay) {
            this.sendSignal({
              kind: 'screen-ack-p2p',
              fromUid: this.selfUid,
              toUid: peerUid,
            });
          }
          // Never swap MediaStream reference for the exact same live track (prevents black flash!)
          const existingTrackId = entry.videoStream?.getVideoTracks()[0]?.id;
          if (existingTrackId !== track.id) {
            const freshStream = new MediaStream([track]);
            entry.videoStream = freshStream;
            this.onRemoteVideoStream(peerUid, freshStream);
          }
        };
        track.onmute = () => {
          if (muteDebounceTimer !== null) {
            window.clearTimeout(muteDebounceTimer);
          }
          // Ignore brief packet-jitter mutes so high-ping links don't flip-flop black between P2P and relay
          muteDebounceTimer = window.setTimeout(() => {
            muteDebounceTimer = null;
            if (!this.destroyed && track.muted) {
              entry.hasLiveP2pVideo = false;
            }
          }, 1800);
        };
        track.onended = () => {
          if (muteDebounceTimer !== null) {
            window.clearTimeout(muteDebounceTimer);
            muteDebounceTimer = null;
          }
          entry.videoStream = null;
          entry.hasLiveP2pVideo = false;
          if (!entry.relayVideoStream) {
            this.onRemoteVideoRemoved(peerUid);
          }
        };
      }
    };

    const syncConnectionStatus = () => {
      // Prefer full DTLS+ICE connectionState when available so stuck DTLS handshakes don't block relay
      const hasConnState = typeof pc.connectionState === 'string';
      const connected = hasConnState
        ? pc.connectionState === 'connected'
        : pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed';

      if (connected) {
        if (entry.disconnectTimer !== null) {
          window.clearTimeout(entry.disconnectTimer);
          entry.disconnectTimer = null;
        }
        if (entry.relayTimer !== null) {
          window.clearTimeout(entry.relayTimer);
          entry.relayTimer = null;
        }
        if (!entry.p2pConnected) {
          entry.p2pConnected = true;
          entry.p2pMediaStalled = false;
          entry.p2pConnectedAt = Date.now();
          entry.lastAudioBytesReceived = 0;
          entry.lastAudioStatsAt = 0;
          entry.audioStallStrikes = 0;
          entry.relayFallbackActive = false;
          entry.lastRelaySeq = 0;
          console.info(`[Voice] Peer ${peerUid.slice(0, 8)} connected via P2P/TURN`);
          this.notifyRelayNeeded(entry, false);
          if (entry.relayWorkletNode) {
            try {
              entry.relayWorkletNode.port.postMessage({ type: 'flush' });
            } catch {
              // Ignore flush errors
            }
          }
          if (entry.audioEl && entry.audioEl.paused) {
            void entry.audioEl.play().catch(() => {
              this.onPlaybackBlockedChange?.(true);
            });
          }
          if (entry.p2pHealthTimer === null) {
            entry.p2pHealthTimer = window.setInterval(() => {
              if (!this.destroyed && this.peers.has(peerUid) && entry.p2pConnected) {
                this.checkPeerP2pHealthOnRelayAudio(entry, false);
              }
            }, 2500);
          }
          this.onPeerModeChange?.(peerUid, entry.peerRequestedRelay ? 'relay' : 'p2p');
          if (entry.videoSender) {
            this.applyVideoSenderQoS(pc, entry.videoSender);
          }
          if (entry.screenAudioSender) {
            this.applyScreenAudioSenderQoS(entry.screenAudioSender);
          }
          this.refreshRelayCaptureState();
          this.refreshScreenRelayState();
        }
      } else if (
        pc.connectionState === 'failed' ||
        pc.iceConnectionState === 'failed'
      ) {
        if (entry.disconnectTimer !== null) {
          window.clearTimeout(entry.disconnectTimer);
          entry.disconnectTimer = null;
        }
        if (entry.p2pHealthTimer !== null) {
          window.clearInterval(entry.p2pHealthTimer);
          entry.p2pHealthTimer = null;
        }
        entry.p2pConnected = false;
        entry.p2pMediaStalled = false;
        if (this.transport !== 'supabase') {
          entry.relayFallbackActive = true;
          console.warn(
            `[Voice] Peer ${peerUid.slice(0, 8)} P2P failed — falling back to bidirectional WebSocket relay`
          );
          this.notifyRelayNeeded(entry, true);
          this.onPeerModeChange?.(peerUid, 'relay');
          this.refreshRelayCaptureState();
          this.refreshScreenRelayState();
        } else {
          console.warn(
            `[Voice] Peer ${peerUid.slice(0, 8)} WebRTC P2P/TURN failed — retrying ICE (Supabase signaling-only mode)`
          );
          this.onPeerModeChange?.(peerUid, 'connecting');
        }
        if (pc.connectionState === 'failed') {
          try {
            pc.restartIce();
            if (this.selfUid > peerUid && pc.signalingState === 'stable') {
              void this.negotiatePeer(entry);
            }
          } catch {
            // Ignore restartIce errors
          }
        }
      } else if (
        pc.connectionState === 'disconnected' ||
        pc.iceConnectionState === 'disconnected'
      ) {
        // Grace period so brief P2P hiccups don't flap straight into slow TCP relay
        if (entry.disconnectTimer === null) {
          entry.disconnectTimer = window.setTimeout(() => {
            entry.disconnectTimer = null;
            const stillConnected = hasConnState
              ? pc.connectionState === 'connected'
              : pc.iceConnectionState === 'connected' ||
                pc.iceConnectionState === 'completed';
            if (this.destroyed || !this.peers.has(peerUid) || stillConnected) {
              return;
            }
            if (entry.p2pHealthTimer !== null) {
              window.clearInterval(entry.p2pHealthTimer);
              entry.p2pHealthTimer = null;
            }
            entry.p2pConnected = false;
            entry.p2pMediaStalled = false;
            if (this.transport !== 'supabase') {
              entry.relayFallbackActive = true;
              console.warn(
                `[Voice] Peer ${peerUid.slice(0, 8)} P2P disconnected — falling back to bidirectional WebSocket relay`
              );
              this.notifyRelayNeeded(entry, true);
              this.onPeerModeChange?.(peerUid, 'relay');
              this.refreshRelayCaptureState();
              this.refreshScreenRelayState();
            } else {
              this.onPeerModeChange?.(peerUid, 'connecting');
            }
          }, 1800);
        }
      }
    };

    pc.onconnectionstatechange = syncConnectionStatus;
    pc.oniceconnectionstatechange = syncConnectionStatus;

    // Only the deterministic initiator creates the initial audio transceiver & offer.
    if (initiateOffer) {
      const audioTrack = this.localAudioStream?.getAudioTracks()[0] ?? null;
      const transceiver = pc.addTransceiver(audioTrack ?? 'audio', {
        direction: 'sendrecv',
        ...(this.localAudioStream ? { streams: [this.localAudioStream] } : {}),
      });
      entry.audioTransceiver = transceiver;

      const videoTrack = this.localScreenStream?.getVideoTracks()[0];
      if (videoTrack && this.localScreenStream) {
        entry.videoSender = pc.addTrack(videoTrack, this.localScreenStream);
        this.applyVideoSenderQoS(pc, entry.videoSender);
      }
      const screenAudioTrack = this.localScreenStream?.getAudioTracks()[0];
      if (screenAudioTrack && this.localScreenStream) {
        entry.screenAudioSender = pc.addTrack(
          screenAudioTrack,
          this.localScreenStream
        );
        this.applyScreenAudioSenderQoS(entry.screenAudioSender);
      }
    }

    return entry;
  }

  private attachRemoteScreenAudio(entry: PeerEntry, stream: MediaStream): void {
    let audio = entry.screenAudioEl;
    if (!audio) {
      audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      const host = getAudioHostElement();
      host?.appendChild(audio);
      entry.screenAudioEl = audio;
    }
    this.applyPeerAudioSettings(entry);
    audio.srcObject = stream;
    void audio.play().catch(() => {
      this.onPlaybackBlockedChange?.(true);
    });
  }

  private attachRemoteAudio(entry: PeerEntry, stream: MediaStream): void {
    if (entry.analyserTimer !== null) {
      window.clearInterval(entry.analyserTimer);
      entry.analyserTimer = null;
    }
    if (entry.analyserSource) {
      try {
        entry.analyserSource.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      entry.analyserSource = null;
    }

    let audio = entry.audioEl;
    if (!audio) {
      audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      const host = getAudioHostElement();
      host?.appendChild(audio);
      entry.audioEl = audio;
    }

    this.applyPeerAudioSettings(entry);
    audio.srcObject = stream;
    const tryPlayRemote = () => {
      if (this.destroyed || !entry.audioEl) return;
      void entry.audioEl
        .play()
        .then(() => {
          entry.loggedPlayBlocked = false;
          if (!this.relayPlaybackCtx || this.relayPlaybackCtx.state === 'running') {
            this.onPlaybackBlockedChange?.(false);
          }
        })
        .catch((err) => {
          if (!entry.loggedPlayBlocked) {
            entry.loggedPlayBlocked = true;
            console.warn(
              `[Voice] Audio playback blocked by browser for peer ${entry.uid.slice(0, 8)}:`,
              err?.name || err
            );
          }
          this.onPlaybackBlockedChange?.(true);
        });
    };
    tryPlayRemote();
    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.onunmute = () => {
        tryPlayRemote();
      };
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        if (!this.p2pAnalyserCtx) {
          this.p2pAnalyserCtx = new AudioCtx({ latencyHint: 'interactive' });
        }
        const ctx = this.p2pAnalyserCtx;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => undefined);
        }
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        entry.analyserSource = src;
        const buf = new Uint8Array(analyser.fftSize);
        let lastSpokeAt = 0;

        entry.analyserTimer = window.setInterval(() => {
          if (
            this.isDeafened ||
            !entry.p2pConnected ||
            (typeof document !== 'undefined' && document.hidden)
          ) {
            if (entry.p2pSpeaking) {
              entry.p2pSpeaking = false;
              this.onRemoteSpeakingChange(entry.uid, false);
            }
            return;
          }
          // Lightweight time-domain RMS (no FFT) to avoid audio/main-thread jank
          analyser.getByteTimeDomainData(buf);
          let sumSq = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          const now = Date.now();
          if (rms > 0.022) {
            lastSpokeAt = now;
          }
          const speaking = rms > 0.022 || now - lastSpokeAt < 260;
          if (speaking !== entry.p2pSpeaking) {
            entry.p2pSpeaking = speaking;
            this.onRemoteSpeakingChange(entry.uid, speaking);
          }
        }, 120);
      }
    } catch {
      // AudioContext unavailable
    }
  }

  private checkPeerP2pHealthOnRelayAudio(entry: PeerEntry, fromRelayPacket = true): void {
    const now = Date.now();
    if (
      this.destroyed ||
      !entry.p2pConnected ||
      entry.p2pHealthCheckInFlight ||
      now - entry.p2pConnectedAt < 2500 ||
      now - entry.lastAudioStatsAt < 1000
    ) {
      return;
    }
    entry.p2pHealthCheckInFlight = true;
    entry.lastAudioStatsAt = now;
    void entry.pc
      .getStats()
      .then((stats) => {
        if (this.destroyed || !this.peers.has(entry.uid) || !entry.p2pConnected) {
          return;
        }
        let totalAudioBytes = 0;
        let hasAudioInbound = false;
        stats.forEach((report) => {
          if (report.type !== 'inbound-rtp') return;
          const r = report as { kind?: string; mediaType?: string; bytesReceived?: number };
          if (r.kind === 'audio' || r.mediaType === 'audio') {
            hasAudioInbound = true;
            if (typeof r.bytesReceived === 'number') {
              totalAudioBytes += r.bytesReceived;
            }
          }
        });
        const prevBytes = entry.lastAudioBytesReceived;
        entry.lastAudioBytesReceived = totalAudioBytes;

        if (totalAudioBytes > prevBytes && totalAudioBytes > 0) {
          entry.audioStallStrikes = 0;
          if (entry.p2pMediaStalled || entry.relayFallbackActive) {
            entry.p2pMediaStalled = false;
            entry.relayFallbackActive = false;
            if (entry.relayWorkletNode) {
              try {
                entry.relayWorkletNode.port.postMessage({ type: 'flush' });
              } catch {
                // Ignore flush errors
              }
            }
            console.info(
              `[Voice] Peer ${entry.uid.slice(0, 8)} P2P audio active (${totalAudioBytes} bytes)`
            );
            this.notifyRelayNeeded(entry, false);
            this.onPeerModeChange?.(entry.uid, entry.peerRequestedRelay ? 'relay' : 'p2p');
            this.refreshRelayCaptureState();
            this.refreshScreenRelayState();
          } else if (fromRelayPacket && now - entry.lastRelayNackAt > 2000) {
            entry.lastRelayNackAt = now;
            this.notifyRelayNeeded(entry, false);
          }
        } else if (fromRelayPacket) {
          // Require 3 consecutive stalled checks while peer is actively relaying voice before leaving P2P
          entry.audioStallStrikes += 1;
          if (!entry.p2pMediaStalled && entry.audioStallStrikes >= 3) {
            entry.p2pMediaStalled = true;
            entry.relayFallbackActive = true;
            console.warn(
              `[Voice] Peer ${entry.uid.slice(0, 8)} P2P connected with no new audio bytes across ${entry.audioStallStrikes} checks — enabling bidirectional relay fallback`
            );
            this.notifyRelayNeeded(entry, true);
            this.onPeerModeChange?.(entry.uid, 'relay');
            this.refreshRelayCaptureState();
            this.refreshScreenRelayState();
          }
        } else if (
          hasAudioInbound &&
          totalAudioBytes === 0 &&
          now - entry.p2pConnectedAt > 6000
        ) {
          // Periodic watchdog: recover even if peer has not requested relay yet when P2P delivers literally 0 bytes (usedtx=0 keeps Opus flowing in silence)
          entry.audioStallStrikes += 1;
          if (!entry.p2pMediaStalled && entry.audioStallStrikes >= 3) {
            entry.p2pMediaStalled = true;
            if (this.transport !== 'supabase') {
              entry.relayFallbackActive = true;
              console.warn(
                `[Voice] Peer ${entry.uid.slice(0, 8)} P2P watchdog detected 0 inbound audio bytes — requesting bidirectional relay`
              );
              this.notifyRelayNeeded(entry, true);
              this.onPeerModeChange?.(entry.uid, 'relay');
              this.refreshRelayCaptureState();
              this.refreshScreenRelayState();
            } else {
              console.warn(
                `[Voice] Peer ${entry.uid.slice(0, 8)} P2P watchdog detected 0 inbound audio bytes — restarting ICE`
              );
              this.onPeerModeChange?.(entry.uid, 'connecting');
            }
            try {
              entry.pc.restartIce();
              if (this.selfUid > entry.uid && entry.pc.signalingState === 'stable') {
                void this.negotiatePeer(entry);
              }
            } catch {
              // Ignore restartIce errors
            }
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        entry.p2pHealthCheckInFlight = false;
      });
  }

  private emitRoomPeers(): void {
    if (!this.onRoomPeersChange || this.destroyed) return;
    this.onRoomPeersChange(Array.from(this.discoveredRoomPeers.keys()));
  }

  private markRoomPeerAlive(peerUid: string): void {
    if (!peerUid || peerUid === this.selfUid) return;
    const existed = this.discoveredRoomPeers.has(peerUid);
    this.discoveredRoomPeers.set(peerUid, Date.now());
    if (!existed) {
      this.emitRoomPeers();
    }
  }

  private removeRoomPeer(peerUid: string): void {
    if (this.discoveredRoomPeers.delete(peerUid)) {
      this.emitRoomPeers();
    }
  }

  private async handleIncomingSignal(signal: VoiceSignalPayload): Promise<void> {
    if (this.destroyed) return;

    if (
      signal.fromUid &&
      signal.fromUid !== this.selfUid &&
      signal.kind !== 'bye'
    ) {
      this.markRoomPeerAlive(signal.fromUid);
    }

    if (signal.kind === 'soundboard-play') {
      this.onRemoteSoundboardPlay?.({
        fromUid: signal.fromUid,
        fromName: signal.fromName,
        padId: signal.padId,
        padName: signal.padName,
        padEmoji: signal.padEmoji,
        sentAtMs: signal.sentAtMs,
      });
      return;
    }

    if (signal.kind === 'relay-needed') {
      if (signal.toUid !== this.selfUid) return;
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      const changed = entry.peerRequestedRelay !== signal.needed;
      entry.peerRequestedRelay = signal.needed;
      if (signal.needed) {
        entry.relayFallbackActive = true;
        this.onPeerModeChange?.(signal.fromUid, 'relay');
      } else if (changed && entry.p2pConnected && !entry.p2pMediaStalled) {
        entry.relayFallbackActive = false;
        this.onPeerModeChange?.(signal.fromUid, 'p2p');
      }
      if (changed) {
        this.refreshRelayCaptureState();
        this.refreshScreenRelayState();
      }
      return;
    }

    if (signal.kind === 'audio-pcm') {
      this.relayRxCountMap.set(
        signal.fromUid,
        (this.relayRxCountMap.get(signal.fromUid) ?? 0) + 1
      );
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      if (entry.p2pConnected) {
        const now = Date.now();
        if (
          !entry.p2pMediaStalled &&
          entry.lastAudioBytesReceived > 0 &&
          now - entry.lastRelayNackAt > 2000
        ) {
          entry.lastRelayNackAt = now;
          this.notifyRelayNeeded(entry, false);
        }
        this.checkPeerP2pHealthOnRelayAudio(entry, true);
      }
      if (!entry.p2pConnected || entry.p2pMediaStalled) {
        if (!entry.relayFallbackActive) {
          entry.relayFallbackActive = true;
          this.notifyRelayNeeded(entry, true);
          this.onPeerModeChange?.(signal.fromUid, 'relay');
          this.refreshRelayCaptureState();
          this.refreshScreenRelayState();
        }
        this.playRelayAudioChunk(entry, signal.sr, signal.data, signal.seq);
      }
      return;
    }

    if (signal.kind === 'screen-frame') {
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      this.renderRelayScreenFrame(entry, signal.w, signal.h, signal.data, signal.seq);
      return;
    }

    if (signal.kind === 'screen-frame-ack') {
      if (signal.toUid !== this.selfUid) return;
      const ackSentAt = this.screenRelayInFlight.get(signal.seq);
      if (typeof ackSentAt === 'number') {
        const rtt = Math.max(1, Date.now() - ackSentAt);
        this.screenRelayRttMs =
          this.screenRelayRttMs === 0
            ? rtt
            : this.screenRelayRttMs * 0.6 + rtt * 0.4;
      }
      // Cumulative ACK: clear this seq and any older in-flight frames
      let cleared = false;
      this.screenRelayInFlight.forEach((_ts, seq) => {
        if (seq <= signal.seq) {
          this.screenRelayInFlight.delete(seq);
          cleared = true;
        }
      });
      if (cleared && this.screenRelayTimer !== null) {
        void this.captureAndSendScreenFrame(false);
      }
      return;
    }

    if (signal.kind === 'hello') {
      const shouldInitiate = this.selfUid > signal.fromUid;
      const existing = this.peers.get(signal.fromUid);
      if (!existing) {
        this.ensurePeer(signal.fromUid, shouldInitiate);
      } else if (
        shouldInitiate &&
        !existing.pc.remoteDescription &&
        !existing.makingOffer
      ) {
        // Re-send existing offer (even if signalingState is 'have-local-offer') in case peer joined WebSocket after we sent it!
        if (existing.pc.localDescription) {
          const now = Date.now();
          const lastResend = this.lastHelloResendAtMap.get(signal.fromUid) ?? 0;
          if (now - lastResend >= 6000) {
            this.lastHelloResendAtMap.set(signal.fromUid, now);
            this.sendSignal({
              kind: 'sdp',
              fromUid: this.selfUid,
              toUid: signal.fromUid,
              description: existing.pc.localDescription.toJSON(),
            });
            // Cap re-sent candidates and prefer relay/srflx over duplicate host candidates
            const prioritized = [...existing.localCandidates]
              .sort((a, b) => {
                const score = (c: RTCIceCandidateInit) => {
                  const s = c.candidate || '';
                  if (s.includes(' typ relay')) return 3;
                  if (s.includes(' typ srflx')) return 2;
                  return 1;
                };
                return score(b) - score(a);
              })
              .slice(0, 16);
            prioritized.forEach((cand) => {
              this.sendSignal({
                kind: 'ice',
                fromUid: this.selfUid,
                toUid: signal.fromUid,
                candidate: cand,
              });
            });
          }
        } else if (existing.pc.signalingState === 'stable') {
          void (async () => {
            try {
              existing.makingOffer = true;
              const offer = await existing.pc.createOffer();
              const tunedSdp = offer.sdp ? tuneOpusSdp(offer.sdp) : undefined;
              try {
                await existing.pc.setLocalDescription(
                  tunedSdp ? { type: offer.type, sdp: tunedSdp } : offer
                );
              } catch {
                await existing.pc.setLocalDescription(offer);
              }
              if (existing.pc.localDescription) {
                this.lastHelloResendAtMap.set(signal.fromUid, Date.now());
                this.sendSignal({
                  kind: 'sdp',
                  fromUid: this.selfUid,
                  toUid: signal.fromUid,
                  description: existing.pc.localDescription.toJSON(),
                });
              }
            } catch (err) {
              const msg = formatRtcError(err);
              this.lastSdpErrMap.set(signal.fromUid, `helloOffer:${msg}`);
              console.warn(`[Voice] hello offer failed for ${signal.fromUid.slice(0, 8)}:`, msg);
              if (err instanceof Error && err.name === 'OperationError') {
                this.resetBrokenPeer(signal.fromUid, 'hello_offer_op_error');
              }
            } finally {
              existing.makingOffer = false;
            }
          })();
        }
      }

      // Immediately announce ourselves back so initiator connects without waiting
      if (!shouldInitiate && Date.now() - this.lastHelloReplyAt > 1200) {
        this.lastHelloReplyAt = Date.now();
        this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
      }
      if (this.localScreenStream?.getVideoTracks()[0]?.readyState === 'live') {
        this.sendSignal({
          kind: 'screen-viewers',
          fromUid: this.selfUid,
          viewerUids: Array.from(this.localStreamViewers),
        });
      }
      return;
    }

    if (signal.kind === 'bye') {
      this.removeRoomPeer(signal.fromUid);
      this.closePeer(signal.fromUid);
      return;
    }

    if (signal.kind === 'screen-stop') {
      const peer = this.peers.get(signal.fromUid);
      if (peer) {
        peer.videoStream = null;
        peer.hasLiveP2pVideo = false;
        this.clearPeerRelayVideo(peer);
      }
      this.remoteStreamViewers.delete(signal.fromUid);
      this.onStreamViewersChange?.(signal.fromUid, []);
      this.onRemoteVideoRemoved(signal.fromUid);
      return;
    }

    if (signal.kind === 'screen-watching') {
      if (signal.toUid !== this.selfUid) return;
      if (!this.localScreenStream?.getVideoTracks()[0]) return;
      const had = this.localStreamViewers.has(signal.fromUid);
      if (signal.watching && !had) {
        this.localStreamViewers.add(signal.fromUid);
        this.emitAndBroadcastLocalViewers();
      } else if (!signal.watching && had) {
        this.localStreamViewers.delete(signal.fromUid);
        this.emitAndBroadcastLocalViewers();
      }
      return;
    }

    if (signal.kind === 'screen-viewers') {
      if (signal.fromUid === this.selfUid) return;
      const clean = Array.isArray(signal.viewerUids)
        ? Array.from(
            new Set(
              signal.viewerUids.filter(
                (uid): uid is string =>
                  typeof uid === 'string' && uid.length > 0 && uid !== signal.fromUid
              )
            )
          )
        : [];
      this.remoteStreamViewers.set(signal.fromUid, clean);
      this.onStreamViewersChange?.(signal.fromUid, clean);
      return;
    }

    if (signal.kind === 'screen-ack-p2p') {
      if (signal.toUid !== this.selfUid) return;
      const pendingGrace = this.relayGraceTimers.get(signal.fromUid);
      if (pendingGrace !== undefined) {
        window.clearTimeout(pendingGrace);
        this.relayGraceTimers.delete(signal.fromUid);
      }
      const entry = this.peers.get(signal.fromUid);
      if (entry && entry.relayVideoRequested) {
        entry.relayVideoRequested = false;
        this.refreshScreenRelayState();
      }
      return;
    }

    if (signal.kind === 'request-screen') {
      if (signal.toUid !== this.selfUid) return;
      const videoTrack = this.localScreenStream?.getVideoTracks()[0];
      if (!videoTrack || !this.localScreenStream) return;
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      if (!this.localStreamViewers.has(signal.fromUid)) {
        this.localStreamViewers.add(signal.fromUid);
        this.emitAndBroadcastLocalViewers();
      }
      const existingGrace = this.relayGraceTimers.get(signal.fromUid);
      if (existingGrace !== undefined) {
        window.clearTimeout(existingGrace);
        this.relayGraceTimers.delete(signal.fromUid);
      }
      // If peer already has a healthy P2P/TURN connection, give P2P video 900ms before starting relay
      // so P2P/TURN users get pure 1080p 30fps without relay competing for upload bandwidth.
      const shouldDeferRelay = entry.p2pConnected && !entry.p2pMediaStalled;
      if (shouldDeferRelay && !entry.relayVideoRequested) {
        const timerId = window.setTimeout(() => {
          this.relayGraceTimers.delete(signal.fromUid);
          if (this.destroyed || !this.localScreenStream) return;
          const liveEntry = this.peers.get(signal.fromUid);
          if (!liveEntry || liveEntry.relayVideoRequested) return;
          liveEntry.relayVideoRequested = true;
          this.screenRelayStillRefined = false;
          this.screenPrevLuma = null;
          this.screenRelayInFlight.clear();
          this.refreshScreenRelayState();
          void this.captureAndSendScreenFrame(true);
        }, 900);
        this.relayGraceTimers.set(signal.fromUid, timerId);
      } else {
        entry.relayVideoRequested = true;
      }
      const screenAudioTrack =
        this.localScreenStream.getAudioTracks()[0] ?? null;
      if (screenAudioTrack) {
        if (entry.screenAudioSender) {
          if (entry.screenAudioSender.track !== screenAudioTrack) {
            await entry.screenAudioSender
              .replaceTrack(screenAudioTrack)
              .catch(() => undefined);
          }
        } else {
          entry.screenAudioSender = entry.pc.addTrack(
            screenAudioTrack,
            this.localScreenStream
          );
        }
        this.applyScreenAudioSenderQoS(entry.screenAudioSender);
      }
      if (entry.videoSender) {
        if (entry.videoSender.track !== videoTrack) {
          await entry.videoSender.replaceTrack(videoTrack).catch(() => undefined);
          this.applyVideoSenderQoS(entry.pc, entry.videoSender);
          await this.negotiatePeer(entry);
        } else if (entry.pc.signalingState === 'stable' && !entry.makingOffer) {
          this.applyVideoSenderQoS(entry.pc, entry.videoSender);
          await this.negotiatePeer(entry);
        }
      } else {
        entry.videoSender = entry.pc.addTrack(
          videoTrack,
          this.localScreenStream
        );
        this.applyVideoSenderQoS(entry.pc, entry.videoSender);
        await this.negotiatePeer(entry);
      }
      if (entry.relayVideoRequested) {
        this.screenRelayStillRefined = false;
        this.screenPrevLuma = null;
        this.screenRelayInFlight.clear();
        this.refreshScreenRelayState();
        void this.captureAndSendScreenFrame(true);
      }
      return;
    }

    if (signal.toUid !== this.selfUid) return;

    const entry = this.ensurePeer(signal.fromUid, false);
    const pc = entry.pc;
    const polite = this.selfUid < signal.fromUid;

    if (signal.kind === 'sdp') {
      this.sdpRxCountMap.set(
        signal.fromUid,
        (this.sdpRxCountMap.get(signal.fromUid) ?? 0) + 1
      );
      try {
        const desc = signal.description;
        // Ignore stale/duplicate answers once we're no longer waiting for one
        if (desc.type === 'answer' && pc.signalingState !== 'have-local-offer') {
          return;
        }
        const offerCollision =
          desc.type === 'offer' &&
          (entry.makingOffer || pc.signalingState !== 'stable');
        if (!polite && offerCollision) {
          entry.ignoreOffer = true;
          return;
        }
        entry.ignoreOffer = false;

        if (offerCollision && polite) {
          await pc
            .setLocalDescription({ type: 'rollback' })
            .catch(() => undefined);
        }

        await pc.setRemoteDescription(desc);

        while (entry.pendingCandidates.length > 0) {
          const cand = entry.pendingCandidates.shift();
          if (cand) {
            await pc.addIceCandidate(cand).catch(() => undefined);
          }
        }

        if (desc.type === 'offer') {
          const audioTransceiver = this.findAudioTransceiver(entry);
          const audioTrack = this.localAudioStream?.getAudioTracks()[0] ?? null;
          if (audioTransceiver) {
            audioTransceiver.direction = 'sendrecv';
            if (audioTrack) {
              await audioTransceiver.sender
                .replaceTrack(audioTrack)
                .then(() => this.applyAudioSenderQoS(audioTransceiver.sender))
                .catch(() => undefined);
            }
          } else if (audioTrack && this.localAudioStream) {
            const added = pc.addTrack(audioTrack, this.localAudioStream);
            this.applyAudioSenderQoS(added);
            entry.audioTransceiver =
              pc.getTransceivers().find((t) => t.sender === added) ?? null;
          }

          const answer = await pc.createAnswer();
          const tunedAnswerSdp = answer.sdp ? tuneOpusSdp(answer.sdp) : undefined;
          try {
            await pc.setLocalDescription(
              tunedAnswerSdp
                ? { type: answer.type, sdp: tunedAnswerSdp }
                : answer
            );
          } catch {
            await pc.setLocalDescription(answer);
          }
          if (pc.localDescription) {
            this.sendSignal({
              kind: 'sdp',
              fromUid: this.selfUid,
              toUid: signal.fromUid,
              description: pc.localDescription.toJSON(),
            });
          }

          // Now signalingState is 'stable': attach active screen share and send renegotiation offer if needed
          const videoTrack = this.localScreenStream?.getVideoTracks()[0];
          const screenAudioTrack =
            this.localScreenStream?.getAudioTracks()[0] ?? null;
          if (videoTrack && this.localScreenStream) {
            let needsRenegotiate = false;
            const existingVideoTransceiver = entry.videoSender
              ? pc
                  .getTransceivers()
                  .find((t) => t.sender === entry.videoSender)
              : undefined;
            if (entry.videoSender && existingVideoTransceiver) {
              await entry.videoSender
                .replaceTrack(videoTrack)
                .catch(() => undefined);
              if (
                existingVideoTransceiver.mid === null ||
                (existingVideoTransceiver.currentDirection !== 'sendonly' &&
                  existingVideoTransceiver.currentDirection !== 'sendrecv')
              ) {
                if (existingVideoTransceiver.direction === 'inactive') {
                  existingVideoTransceiver.direction = 'sendonly';
                }
                needsRenegotiate = true;
              }
            } else {
              entry.videoSender = pc.addTrack(videoTrack, this.localScreenStream);
              this.applyVideoSenderQoS(pc, entry.videoSender);
              needsRenegotiate = true;
            }
            if (screenAudioTrack) {
              const existingScreenAudioTransceiver = entry.screenAudioSender
                ? pc
                    .getTransceivers()
                    .find((t) => t.sender === entry.screenAudioSender)
                : undefined;
              if (entry.screenAudioSender && existingScreenAudioTransceiver) {
                await entry.screenAudioSender
                  .replaceTrack(screenAudioTrack)
                  .catch(() => undefined);
                this.applyScreenAudioSenderQoS(entry.screenAudioSender);
                if (
                  existingScreenAudioTransceiver.mid === null ||
                  (existingScreenAudioTransceiver.currentDirection !==
                    'sendonly' &&
                    existingScreenAudioTransceiver.currentDirection !==
                      'sendrecv')
                ) {
                  if (
                    existingScreenAudioTransceiver.direction === 'inactive'
                  ) {
                    existingScreenAudioTransceiver.direction = 'sendonly';
                  }
                  needsRenegotiate = true;
                }
              } else {
                entry.screenAudioSender = pc.addTrack(
                  screenAudioTrack,
                  this.localScreenStream
                );
                this.applyScreenAudioSenderQoS(entry.screenAudioSender);
                needsRenegotiate = true;
              }
            }
            if (needsRenegotiate) {
              await this.negotiatePeer(entry);
            }
          }
        } else if (entry.needsNegotiation && pc.signalingState === 'stable') {
          void this.negotiatePeer(entry);
        }
        this.lastSdpErrMap.delete(signal.fromUid);
      } catch (err) {
        const msg = formatRtcError(err);
        this.lastSdpErrMap.set(signal.fromUid, `sdp:${msg}`);
        console.warn(`[Voice] SDP error with ${signal.fromUid.slice(0, 8)}:`, msg);
        if (err instanceof Error && err.name === 'OperationError') {
          this.resetBrokenPeer(signal.fromUid, 'remote_sdp_op_error');
        }
        this.emitDiagnostics();
      }
      return;
    }

    if (signal.kind === 'ice') {
      if (entry.ignoreOffer) return;
      this.remoteCandCountMap.set(
        signal.fromUid,
        (this.remoteCandCountMap.get(signal.fromUid) ?? 0) + 1
      );
      if (pc.remoteDescription) {
        await pc.addIceCandidate(signal.candidate).catch(() => undefined);
      } else {
        entry.pendingCandidates.push(signal.candidate);
      }
    }
  }

  private closePeer(peerUid: string): void {
    const entry = this.peers.get(peerUid);
    if (!entry) return;
    this.peers.delete(peerUid);
    this.peerDiagnosticsMap.delete(peerUid);
    this.relayRxCountMap.delete(peerUid);
    this.remoteCandCountMap.delete(peerUid);
    this.sdpRxCountMap.delete(peerUid);
    this.sdpTxCountMap.delete(peerUid);
    this.lastSdpErrMap.delete(peerUid);
    this.lastHelloResendAtMap.delete(peerUid);

    if (entry.relayTimer !== null) {
      window.clearTimeout(entry.relayTimer);
    }
    if (entry.disconnectTimer !== null) {
      window.clearTimeout(entry.disconnectTimer);
    }
    if (entry.p2pHealthTimer !== null) {
      window.clearInterval(entry.p2pHealthTimer);
    }
    if (entry.relaySpeakTimeout !== null) {
      window.clearTimeout(entry.relaySpeakTimeout);
    }
    if (entry.analyserTimer !== null) {
      window.clearInterval(entry.analyserTimer);
    }
    if (entry.analyserSource) {
      try {
        entry.analyserSource.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    if (entry.relayWorkletNode) {
      try {
        entry.relayWorkletNode.port.postMessage({ type: 'flush' });
        entry.relayWorkletNode.disconnect();
      } catch {
        // Ignore worklet cleanup error
      }
      entry.relayWorkletNode = null;
    }
    if (entry.relayGainNode) {
      try {
        entry.relayGainNode.disconnect();
      } catch {
        // Ignore gain cleanup error
      }
      entry.relayGainNode = null;
    }
    if (entry.audioEl) {
      entry.audioEl.srcObject = null;
      entry.audioEl.remove();
    }
    if (entry.screenAudioEl) {
      entry.screenAudioEl.srcObject = null;
      entry.screenAudioEl.remove();
    }
    this.clearPeerRelayVideo(entry);
    try {
      entry.pc.close();
    } catch {
      // Ignore close error
    }
    const pendingGrace = this.relayGraceTimers.get(peerUid);
    if (pendingGrace !== undefined) {
      window.clearTimeout(pendingGrace);
      this.relayGraceTimers.delete(peerUid);
    }
    if (this.localStreamViewers.delete(peerUid)) {
      this.emitAndBroadcastLocalViewers();
    }
    if (this.remoteStreamViewers.delete(peerUid)) {
      this.onStreamViewersChange?.(peerUid, []);
    }
    this.onRemoteSpeakingChange(peerUid, false);
    this.onRemoteVideoRemoved(peerUid);
    this.refreshRelayCaptureState();
    this.refreshScreenRelayState();
  }

  public async getActiveVoiceRttMs(): Promise<number | null> {
    if (this.destroyed || this.peers.size === 0) return null;
    const directRtts: number[] = [];
    const relayRtts: number[] = [];
    await Promise.all(
      Array.from(this.peers.values()).map(async (entry) => {
        try {
          if (entry.pc.connectionState !== 'connected') return;
          const stats = await entry.pc.getStats();
          const localTypes = new Map<string, string>();
          stats.forEach((report) => {
            if (report.type === 'local-candidate') {
              const lc = report as { id: string; candidateType?: string };
              if (lc.id && lc.candidateType) localTypes.set(lc.id, lc.candidateType);
            }
          });
          let nominatedDirect: number | null = null;
          let nominatedRelay: number | null = null;
          let fallbackRtt: number | null = null;
          stats.forEach((report) => {
            if (report.type !== 'candidate-pair') return;
            const pair = report as {
              state?: string;
              nominated?: boolean;
              localCandidateId?: string;
              currentRoundTripTime?: number;
            };
            const rttSec = pair.currentRoundTripTime;
            if (typeof rttSec !== 'number' || !Number.isFinite(rttSec) || rttSec <= 0) {
              return;
            }
            const ms = rttSec * 1000;
            const candType = pair.localCandidateId
              ? localTypes.get(pair.localCandidateId)
              : undefined;
            const isRelay = candType === 'relay';
            if (pair.state === 'succeeded' && pair.nominated) {
              if (isRelay) nominatedRelay = ms;
              else nominatedDirect = ms;
            } else if (pair.state === 'succeeded' && fallbackRtt === null) {
              fallbackRtt = ms;
            }
          });
          if (nominatedDirect !== null) {
            directRtts.push(nominatedDirect);
          } else if (nominatedRelay !== null) {
            relayRtts.push(nominatedRelay);
          } else if (fallbackRtt !== null) {
            relayRtts.push(fallbackRtt);
          }
        } catch {
          // Ignore closed or unsupported peer stats
        }
      })
    );
    const pool = directRtts.length > 0 ? directRtts : relayRtts;
    if (pool.length === 0) return null;
    pool.sort((a, b) => a - b);
    const mid = Math.floor(pool.length / 2);
    const median =
      pool.length % 2 === 1 ? pool[mid] : (pool[mid - 1] + pool[mid]) / 2;
    return Math.max(1, Math.round(median));
  }

  public getDiagnosticsSnapshot(): VoiceDiagnosticSnapshot {
    const micTrack = this.localAudioStream?.getAudioTracks()[0] ?? null;
    const peers: VoicePeerDiagnostic[] = Array.from(this.peers.values())
      .map((entry) => {
        const stats = this.peerDiagnosticsMap.get(entry.uid);
        const mode: PeerConnectionMode =
          entry.relayFallbackActive || entry.peerRequestedRelay
            ? 'relay'
            : entry.p2pConnected
            ? 'p2p'
            : 'connecting';
        let hostC = 0;
        let srflxC = 0;
        let relayC = 0;
        for (const c of entry.localCandidates) {
          const candStr = c.candidate || '';
          if (candStr.includes(' typ relay')) relayC += 1;
          else if (candStr.includes(' typ srflx')) srflxC += 1;
          else if (candStr.includes(' typ host')) hostC += 1;
        }
        return {
          uid: entry.uid,
          mode,
          pcState: entry.pc.connectionState || 'new',
          iceState: entry.pc.iceConnectionState || 'new',
          sigState: entry.pc.signalingState || 'stable',
          candidateType: stats?.candidateType ?? '-',
          localCands: `h${hostC}/s${srflxC}/r${relayC}`,
          remoteCands: this.remoteCandCountMap.get(entry.uid) ?? 0,
          rxBytes: stats?.rxBytes ?? 0,
          txBytes: stats?.txBytes ?? 0,
          wsRx: this.relayRxCountMap.get(entry.uid) ?? 0,
          sdpRx: this.sdpRxCountMap.get(entry.uid) ?? 0,
          sdpTx: this.sdpTxCountMap.get(entry.uid) ?? 0,
          sdpErr: this.lastSdpErrMap.get(entry.uid) ?? null,
          rttMs: stats?.rttMs ?? null,
        };
      })
      .sort((a, b) => a.uid.localeCompare(b.uid));

    return {
      transport: this.transport,
      signaling: this.signalingStatus,
      signalingError: this.signalingError,
      turn: cachedTurnStatus,
      turnDetail: cachedTurnDetail,
      audioCtx: this.relayPlaybackCtx ? this.relayPlaybackCtx.state : 'none',
      micAttached: Boolean(micTrack && micTrack.readyState === 'live'),
      micEnabled: Boolean(micTrack && micTrack.enabled && !this.isSelfMuted && !this.isDeafened),
      wsTx: this.relayTxCount,
      peerCount: this.peers.size,
      discoveredPeers: this.discoveredRoomPeers.size,
      peers,
    };
  }

  private emitDiagnostics(): void {
    if (!this.onDiagnosticsChange || this.destroyed) return;
    this.onDiagnosticsChange(this.getDiagnosticsSnapshot());
  }

  private async pollAndEmitDiagnostics(): Promise<void> {
    if (this.destroyed || this.diagnosticsPollInFlight) return;
    this.diagnosticsPollInFlight = true;
    try {
      await Promise.all(
        Array.from(this.peers.values()).map(async (entry) => {
          if (entry.pc.signalingState === 'closed') return;
          try {
            const stats = await entry.pc.getStats();
            let rxBytes = 0;
            let txBytes = 0;
            let rttMs: number | null = null;
            let nominatedLocalCandId: string | null = null;
            let fallbackLocalCandId: string | null = null;
            const localCandTypes = new Map<string, string>();

            stats.forEach((report) => {
              if (report.type === 'inbound-rtp') {
                const r = report as { kind?: string; mediaType?: string; bytesReceived?: number };
                if (
                  (r.kind === 'audio' || r.mediaType === 'audio') &&
                  typeof r.bytesReceived === 'number'
                ) {
                  rxBytes += r.bytesReceived;
                }
              } else if (report.type === 'outbound-rtp') {
                const r = report as { kind?: string; mediaType?: string; bytesSent?: number };
                if (
                  (r.kind === 'audio' || r.mediaType === 'audio') &&
                  typeof r.bytesSent === 'number'
                ) {
                  txBytes += r.bytesSent;
                }
              } else if (report.type === 'local-candidate') {
                const c = report as { id?: string; candidateType?: string };
                if (c.id && c.candidateType) {
                  localCandTypes.set(c.id, c.candidateType);
                }
              } else if (report.type === 'candidate-pair') {
                const p = report as {
                  state?: string;
                  nominated?: boolean;
                  localCandidateId?: string;
                  currentRoundTripTime?: number;
                };
                if (p.state === 'succeeded') {
                  if (p.nominated) {
                    nominatedLocalCandId = p.localCandidateId ?? null;
                    if (
                      typeof p.currentRoundTripTime === 'number' &&
                      Number.isFinite(p.currentRoundTripTime) &&
                      p.currentRoundTripTime > 0
                    ) {
                      rttMs = Math.max(1, Math.round(p.currentRoundTripTime * 1000));
                    }
                  } else if (!fallbackLocalCandId && p.localCandidateId) {
                    fallbackLocalCandId = p.localCandidateId;
                    if (
                      rttMs === null &&
                      typeof p.currentRoundTripTime === 'number' &&
                      Number.isFinite(p.currentRoundTripTime) &&
                      p.currentRoundTripTime > 0
                    ) {
                      rttMs = Math.max(1, Math.round(p.currentRoundTripTime * 1000));
                    }
                  }
                }
              }
            });

            const candId = nominatedLocalCandId ?? fallbackLocalCandId;
            const candidateType = (candId && localCandTypes.get(candId)) || '-';
            this.peerDiagnosticsMap.set(entry.uid, {
              rxBytes,
              txBytes,
              candidateType,
              rttMs,
            });
          } catch {
            // Ignore closed or unsupported stats
          }
        })
      );
      this.emitDiagnostics();
    } finally {
      this.diagnosticsPollInFlight = false;
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.sendSignal({ kind: 'bye', fromUid: this.selfUid });
    this.destroyed = true;
    if (this.diagnosticsTimer !== null) {
      window.clearInterval(this.diagnosticsTimer);
      this.diagnosticsTimer = null;
    }
    this.clearSocketTimers();
    this.stopRelayCapture();
    this.stopScreenRelayCapture();
    this.relayGraceTimers.forEach((id) => window.clearTimeout(id));
    this.relayGraceTimers.clear();
    this.relayFrameListeners.clear();
    this.lastRelayFrameByPeer.clear();
    this.relayFrameAnnouncedPeers.clear();
    this.relayStatsListeners.clear();
    this.remoteRelayStats.clear();
    this.localStreamViewers.clear();
    this.remoteStreamViewers.clear();
    this.discoveredRoomPeers.clear();
    this.peerDiagnosticsMap.clear();
    this.relayRxCountMap.clear();
    this.remoteCandCountMap.clear();
    this.sdpRxCountMap.clear();
    this.sdpTxCountMap.clear();
    this.lastSdpErrMap.clear();
    this.lastHelloResendAtMap.clear();
    this.lastPeerResetAtMap.clear();
    this.onPlaybackBlockedChange?.(false);

    for (const uid of Array.from(this.peers.keys())) {
      this.closePeer(uid);
    }
    if (this.p2pAnalyserCtx) {
      void this.p2pAnalyserCtx.close().catch(() => undefined);
      this.p2pAnalyserCtx = null;
    }
    this.relayCaptureWorkletLoadedCtx = null;
    if (this.relayPlaybackCtx) {
      void this.relayPlaybackCtx.close().catch(() => undefined);
      this.relayPlaybackCtx = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
  }
}
