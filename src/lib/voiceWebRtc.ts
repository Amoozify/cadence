import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

export type PeerConnectionMode = 'connecting' | 'p2p' | 'relay';

export type VoiceSignalPayload =
  | { kind: 'hello'; fromUid: string }
  | { kind: 'bye'; fromUid: string }
  | { kind: 'screen-stop'; fromUid: string }
  | { kind: 'request-screen'; fromUid: string; toUid: string }
  | {
      kind: 'screen-frame';
      fromUid: string;
      w: number;
      h: number;
      data: string;
    }
  | {
      kind: 'audio-pcm';
      fromUid: string;
      sr: number;
      data: string;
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
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const RELAY_TARGET_SAMPLE_RATE = 16000;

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
  analyserTimer: number | null;
  audioCtx: AudioContext | null;
  p2pConnected: boolean;
  relayFallbackActive: boolean;
  relayTimer: number | null;
  relayNextPlayTime: number;
  relaySpeakTimeout: number | null;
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
}

function getRealtimeWsUrl(): string {
  const base = SUPABASE_URL.replace(/^https:\/\//i, 'wss://').replace(
    /^http:\/\//i,
    'ws://'
  );
  return `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(
    SUPABASE_ANON_KEY
  )}&vsn=1.0.0`;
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

function decodeMuLawSample(uVal: number): number {
  const val = (~uVal) & 0xff;
  const sign = val & 0x80;
  const exponent = (val >> 4) & 0x07;
  const mantissa = val & 0x0f;
  let sample = ((mantissa << 3) + 0x84) << exponent;
  sample -= 0x84;
  return (sign !== 0 ? -sample : sample) / 32768;
}

function downsampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === RELAY_TARGET_SAMPLE_RATE) return input;
  const ratio = inputRate / RELAY_TARGET_SAMPLE_RATE;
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

  private ws: WebSocket | null = null;
  private joined = false;
  private destroyed = false;
  private refCounter = 1;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private helloTimer: number | null = null;
  private lastHelloReplyAt = 0;
  private pendingBroadcasts: VoiceSignalPayload[] = [];

  private peers = new Map<string, PeerEntry>();
  private peerAudioPrefs = new Map<string, { muted: boolean; volume: number }>();
  private localAudioStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;
  private isDeafened = false;

  // Fallback WebSocket relay capture & playback nodes
  private relayCaptureCtx: AudioContext | null = null;
  private relayCaptureSource: MediaStreamAudioSourceNode | null = null;
  private relayScreenAudioSource: MediaStreamAudioSourceNode | null = null;
  private relayCaptureProcessor: ScriptProcessorNode | null = null;
  private relayCaptureSink: GainNode | null = null;
  private relaySampleQueue: number[] = [];
  private relayPlaybackCtx: AudioContext | null = null;

  // Fallback WebSocket screen-share frame capture
  private screenRelayTimer: number | null = null;
  private screenRelayVideo: HTMLVideoElement | null = null;
  private screenRelayCanvas: HTMLCanvasElement | null = null;
  private screenRelayCtx: CanvasRenderingContext2D | null = null;
  private screenRelayLastSentAt = 0;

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

    this.connectSocket();
  }

  private nextRef(): string {
    this.refCounter += 1;
    return String(this.refCounter);
  }

  private authJoinFailed = false;
  private reconnectAttempts = 0;

  private connectSocket(): void {
    if (this.destroyed || typeof WebSocket === 'undefined') return;
    this.clearSocketTimers();

    const ws = new WebSocket(getRealtimeWsUrl());
    this.ws = ws;
    this.joined = false;

    ws.onopen = async () => {
      if (this.destroyed || this.ws !== ws) return;
      const session = this.authJoinFailed
        ? null
        : await supabaseAuth.ensureFreshSession().catch(() => null);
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
            ...(session?.access_token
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
            this.reconnectAttempts = 0;
            this.joined = true;
            this.flushPendingBroadcasts();
            this.sendSignal({ kind: 'hello', fromUid: this.selfUid });

            if (this.helloTimer === null) {
              this.helloTimer = window.setInterval(() => {
                if (!this.destroyed && this.joined) {
                  this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
                }
              }, 4000);
            }
          } else if (!this.joined && msg.payload?.status === 'error') {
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

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        this.joined = false;
      }
      this.clearSocketTimers();
      if (!this.destroyed) {
        const delay = Math.min(8000, 600 * 2 ** Math.min(3, this.reconnectAttempts));
        this.reconnectAttempts += 1;
        this.reconnectTimer = window.setTimeout(() => {
          this.connectSocket();
        }, delay);
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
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
  }

  public setLocalAudioStream(stream: MediaStream | null): void {
    this.localAudioStream = stream;
    const track = stream?.getAudioTracks()[0] ?? null;

    this.peers.forEach((entry) => {
      const transceiver = this.findAudioTransceiver(entry);
      if (transceiver) {
        transceiver.direction = 'sendrecv';
        void transceiver.sender.replaceTrack(track).catch(() => undefined);
      } else if (
        track &&
        stream &&
        (this.selfUid > entry.uid || entry.pc.remoteDescription !== null)
      ) {
        const added = entry.pc.addTrack(track, stream);
        entry.audioTransceiver =
          entry.pc.getTransceivers().find((t) => t.sender === added) ?? null;
      }
    });

    this.refreshRelayCaptureState();
  }

  public setLocalScreenStream(stream: MediaStream | null): void {
    const prevScreenAudioTrackId =
      this.localScreenStream?.getAudioTracks()[0]?.id ?? null;
    this.localScreenStream = stream;
    const track = stream?.getVideoTracks()[0] ?? null;
    const screenAudioTrack = stream?.getAudioTracks()[0] ?? null;
    const nextScreenAudioTrackId = screenAudioTrack?.id ?? null;

    this.peers.forEach((entry) => {
      if (entry.pc.signalingState === 'closed') return;
      if (track && stream) {
        if (entry.videoSender) {
          void entry.videoSender.replaceTrack(track).catch(() => undefined);
          const transceiver = entry.pc
            .getTransceivers()
            .find((t) => t.sender === entry.videoSender);
          if (transceiver && transceiver.direction === 'inactive') {
            transceiver.direction = 'sendonly';
            entry.needsNegotiation = true;
          }
          if (entry.pc.signalingState !== 'stable') {
            entry.needsNegotiation = true;
          } else if (entry.needsNegotiation && !entry.makingOffer) {
            void this.negotiatePeer(entry);
          }
        } else {
          entry.videoSender = entry.pc.addTrack(track, stream);
          if (entry.pc.signalingState !== 'stable') {
            entry.needsNegotiation = true;
          }
        }
      } else if (entry.videoSender) {
        try {
          entry.pc.removeTrack(entry.videoSender);
        } catch {
          // Ignore removeTrack error
        }
        entry.videoSender = null;
        if (entry.pc.signalingState !== 'stable') {
          entry.needsNegotiation = true;
        }
      }

      if (screenAudioTrack && stream) {
        if (entry.screenAudioSender) {
          void entry.screenAudioSender
            .replaceTrack(screenAudioTrack)
            .catch(() => undefined);
          const transceiver = entry.pc
            .getTransceivers()
            .find((t) => t.sender === entry.screenAudioSender);
          if (transceiver && transceiver.direction === 'inactive') {
            transceiver.direction = 'sendonly';
            entry.needsNegotiation = true;
          }
          if (entry.pc.signalingState !== 'stable') {
            entry.needsNegotiation = true;
          }
        } else {
          entry.screenAudioSender = entry.pc.addTrack(screenAudioTrack, stream);
          if (entry.pc.signalingState !== 'stable') {
            entry.needsNegotiation = true;
          }
        }
      } else if (entry.screenAudioSender) {
        try {
          entry.pc.removeTrack(entry.screenAudioSender);
        } catch {
          // Ignore removeTrack error
        }
        entry.screenAudioSender = null;
        if (entry.pc.signalingState !== 'stable') {
          entry.needsNegotiation = true;
        }
      }
    });

    if (!track) {
      this.sendSignal({ kind: 'screen-stop', fromUid: this.selfUid });
    }
    if (prevScreenAudioTrackId !== nextScreenAudioTrackId) {
      this.stopRelayCapture();
      this.refreshRelayCaptureState();
    }
    this.refreshScreenRelayState();
  }

  public requestScreenShare(peerUid: string): void {
    if (this.destroyed || !peerUid || peerUid === this.selfUid) return;
    this.sendSignal({
      kind: 'request-screen',
      fromUid: this.selfUid,
      toUid: peerUid,
    });
  }

  public setDeafened(deafened: boolean): void {
    this.isDeafened = deafened;
    this.peers.forEach((entry) => {
      this.applyPeerAudioSettings(entry);
    });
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
    if (entry.audioEl) {
      entry.audioEl.muted =
        this.isDeafened || pref.muted || pref.volume <= 0;
      entry.audioEl.volume = Math.min(1, Math.max(0, pref.volume / 100));
    }
    if (entry.screenAudioEl) {
      entry.screenAudioEl.muted =
        this.isDeafened || pref.muted || pref.volume <= 0;
      entry.screenAudioEl.volume = Math.min(1, Math.max(0, pref.volume / 100));
    }
  }

  public resumeAudioPlayback(): void {
    let anyBlocked = false;
    this.peers.forEach((entry) => {
      if (entry.audioEl) {
        this.applyPeerAudioSettings(entry);
        if (entry.audioEl.paused) {
          void entry.audioEl.play().catch(() => {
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
      if (entry.audioCtx && entry.audioCtx.state === 'suspended') {
        void entry.audioCtx.resume().catch(() => undefined);
      }
    });

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx && !this.relayPlaybackCtx) {
        this.relayPlaybackCtx = new AudioCtx();
      }
      if (this.relayPlaybackCtx && this.relayPlaybackCtx.state === 'suspended') {
        void this.relayPlaybackCtx.resume().catch(() => undefined);
      }
    } catch {
      // Ignore AudioContext init errors
    }

    if (!anyBlocked) {
      this.onPlaybackBlockedChange?.(false);
    }
  }

  private anyPeerNeedsRelay(): boolean {
    for (const entry of this.peers.values()) {
      if (!entry.p2pConnected && entry.relayFallbackActive) {
        return true;
      }
    }
    return false;
  }

  private anyPeerNeedsScreenRelay(): boolean {
    for (const entry of this.peers.values()) {
      if (
        !entry.p2pConnected &&
        (entry.relayFallbackActive || entry.relayVideoRequested)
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
      void this.captureAndSendScreenFrame(true);
      this.screenRelayTimer = window.setInterval(() => {
        void this.captureAndSendScreenFrame(false);
      }, 260);
    }
  }

  private async captureAndSendScreenFrame(force: boolean): Promise<void> {
    if (
      this.destroyed ||
      !this.joined ||
      !this.localScreenStream ||
      !this.anyPeerNeedsScreenRelay()
    ) {
      return;
    }
    const now = Date.now();
    if (!force && now - this.screenRelayLastSentAt < 220) {
      return;
    }
    if (typeof document === 'undefined') return;

    const track = this.localScreenStream.getVideoTracks()[0];
    if (!track || track.readyState !== 'live') return;

    if (!this.screenRelayCanvas) {
      this.screenRelayCanvas = document.createElement('canvas');
      this.screenRelayCtx = this.screenRelayCanvas.getContext('2d');
    }
    const canvas = this.screenRelayCanvas;
    const ctx = this.screenRelayCtx;
    if (!canvas || !ctx) return;

    let frameSource: CanvasImageSource | null = null;
    let srcW = 0;
    let srcH = 0;
    let grabbedBitmap: ImageBitmap | null = null;

    // Prefer ImageCapture.grabFrame() because it reads directly from the capture track without DOM compositing quirks
    const ImageCaptureCtor = (
      window as unknown as {
        ImageCapture?: new (t: MediaStreamTrack) => {
          grabFrame: () => Promise<ImageBitmap>;
        };
      }
    ).ImageCapture;
    if (typeof ImageCaptureCtor === 'function') {
      try {
        const cap = new ImageCaptureCtor(track);
        grabbedBitmap = await cap.grabFrame();
        if (grabbedBitmap && grabbedBitmap.width > 0 && grabbedBitmap.height > 0) {
          frameSource = grabbedBitmap;
          srcW = grabbedBitmap.width;
          srcH = grabbedBitmap.height;
        }
      } catch {
        grabbedBitmap = null;
      }
    }

    if (!frameSource) {
      const video = this.screenRelayVideo;
      if (
        !video ||
        video.readyState < 2 ||
        video.videoWidth <= 0 ||
        video.videoHeight <= 0
      ) {
        return;
      }
      frameSource = video;
      srcW = video.videoWidth;
      srcH = video.videoHeight;
    }

    const encodeAt = (
      maxWidth: number,
      quality: number
    ): { w: number; h: number; data: string } | null => {
      const scale = Math.min(1, maxWidth / srcW);
      const w = Math.max(160, Math.round(srcW * scale));
      const h = Math.max(90, Math.round(srcH * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.drawImage(frameSource!, 0, 0, w, h);
      const data = canvas.toDataURL('image/jpeg', quality);
      return { w, h, data };
    };

    try {
      let encoded = encodeAt(720, 0.56);
      if (encoded && encoded.data.length > 68_000) {
        encoded = encodeAt(640, 0.4);
      }
      if (encoded && encoded.data.length > 88_000) {
        encoded = encodeAt(480, 0.34);
      }
      if (encoded && encoded.data.length > 96_000) {
        encoded = encodeAt(360, 0.28);
      }
      if (!encoded || encoded.data.length > 120_000) {
        return;
      }
      this.screenRelayLastSentAt = Date.now();
      this.sendSignal({
        kind: 'screen-frame',
        fromUid: this.selfUid,
        w: encoded.w,
        h: encoded.h,
        data: encoded.data,
      });
    } catch {
      // Ignore canvas readback/encode errors
    } finally {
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
  }

  private clearPeerRelayVideo(entry: PeerEntry): void {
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
    this.onRemoteRelayFrameCleared?.(entry.uid);
  }

  private renderRelayScreenFrame(
    entry: PeerEntry,
    w: number,
    h: number,
    dataUrl: string
  ): void {
    if (this.destroyed || (entry.p2pConnected && entry.hasLiveP2pVideo)) {
      return;
    }
    if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
      return;
    }

    this.onRemoteRelayFrame?.(entry.uid, dataUrl);

    if (!entry.relayCanvas) {
      entry.relayCanvas = document.createElement('canvas');
      entry.relayCanvas.width = Math.max(160, Math.min(1280, w || 720));
      entry.relayCanvas.height = Math.max(90, Math.min(720, h || 405));
      entry.relayCtx = entry.relayCanvas.getContext('2d');
      const host = getScreenCaptureHostElement();
      host?.appendChild(entry.relayCanvas);
    }

    if (!entry.relayFrameImg) {
      entry.relayFrameImg = new Image();
    }
    const img = entry.relayFrameImg;
    img.onload = () => {
      if (
        this.destroyed ||
        !this.peers.has(entry.uid) ||
        !entry.relayCanvas ||
        !entry.relayCtx ||
        (entry.p2pConnected && entry.hasLiveP2pVideo)
      ) {
        return;
      }
      const targetW = img.naturalWidth || w || 720;
      const targetH = img.naturalHeight || h || 405;
      if (entry.relayCanvas.width !== targetW || entry.relayCanvas.height !== targetH) {
        entry.relayCanvas.width = targetW;
        entry.relayCanvas.height = targetH;
      }
      entry.relayCtx.drawImage(img, 0, 0, targetW, targetH);

      if (
        !entry.relayVideoStream &&
        typeof entry.relayCanvas.captureStream === 'function'
      ) {
        const relayStream = entry.relayCanvas.captureStream(10);
        entry.relayVideoStream = relayStream;
        this.onRemoteVideoStream(entry.uid, relayStream);
      }
    };
    img.src = dataUrl;
  }

  private refreshRelayCaptureState(): void {
    const micTrack = this.localAudioStream?.getAudioTracks()[0] ?? null;
    const screenAudioTrack =
      this.localScreenStream?.getAudioTracks()[0] ?? null;
    const hasAudioTrack = Boolean(micTrack || screenAudioTrack);
    const shouldCapture = !this.destroyed && hasAudioTrack && this.anyPeerNeedsRelay();

    if (!shouldCapture) {
      this.stopRelayCapture();
      return;
    }

    if (this.relayCaptureProcessor) {
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      const processor = ctx.createScriptProcessor(2048, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      let source: MediaStreamAudioSourceNode | null = null;
      if (micTrack && this.localAudioStream) {
        source = ctx.createMediaStreamSource(
          new MediaStream([micTrack])
        );
        source.connect(processor);
      }

      let screenSource: MediaStreamAudioSourceNode | null = null;
      if (screenAudioTrack) {
        screenSource = ctx.createMediaStreamSource(
          new MediaStream([screenAudioTrack])
        );
        screenSource.connect(processor);
      }

      if (!source && !screenSource) {
        void ctx.close().catch(() => undefined);
        return;
      }

      this.relaySampleQueue = [];
      processor.onaudioprocess = (evt) => {
        if (this.destroyed || !this.joined || this.isDeafened) return;
        const mTrack = this.localAudioStream?.getAudioTracks()[0];
        const sTrack = this.localScreenStream?.getAudioTracks()[0];
        const micActive = Boolean(mTrack && mTrack.enabled);
        const screenAudioActive = Boolean(
          sTrack && sTrack.readyState === 'live' && sTrack.enabled
        );
        if ((!micActive && !screenAudioActive) || !this.anyPeerNeedsRelay()) {
          return;
        }

        const input = evt.inputBuffer.getChannelData(0);
        const downsampled = downsampleTo16k(input, ctx.sampleRate);
        for (let i = 0; i < downsampled.length; i++) {
          this.relaySampleQueue.push(downsampled[i]);
        }

        const CHUNK_SIZE = 2048; // ~128ms @ 16kHz
        while (this.relaySampleQueue.length >= CHUNK_SIZE) {
          const slice = this.relaySampleQueue.splice(0, CHUNK_SIZE);
          let energy = 0;
          for (let i = 0; i < slice.length; i++) {
            energy += slice[i] * slice[i];
          }
          const rms = Math.sqrt(energy / slice.length);
          if (rms < 0.006) {
            continue; // Voice Activity Detection gate: skip pure silence
          }

          const encoded = new Uint8Array(slice.length);
          for (let i = 0; i < slice.length; i++) {
            encoded[i] = encodeMuLawSample(slice[i]);
          }
          this.sendSignal({
            kind: 'audio-pcm',
            fromUid: this.selfUid,
            sr: RELAY_TARGET_SAMPLE_RATE,
            data: uint8ToBase64(encoded),
          });
        }
      };

      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.relayCaptureCtx = ctx;
      this.relayCaptureSource = source;
      this.relayScreenAudioSource = screenSource;
      this.relayCaptureProcessor = processor;
      this.relayCaptureSink = silentGain;
    } catch {
      this.stopRelayCapture();
    }
  }

  private stopRelayCapture(): void {
    this.relaySampleQueue = [];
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
      void this.relayCaptureCtx.close().catch(() => undefined);
      this.relayCaptureCtx = null;
    }
  }

  private playRelayAudioChunk(entry: PeerEntry, sr: number, b64: string): void {
    const pref = this.getPeerPref(entry.uid);
    if (
      this.destroyed ||
      this.isDeafened ||
      pref.muted ||
      pref.volume <= 0 ||
      entry.p2pConnected
    ) {
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.relayPlaybackCtx) {
        this.relayPlaybackCtx = new AudioCtx();
      }
      const ctx = this.relayPlaybackCtx;
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => this.onPlaybackBlockedChange?.(false))
          .catch(() => this.onPlaybackBlockedChange?.(true));
        if (ctx.state === 'suspended') {
          this.onPlaybackBlockedChange?.(true);
        }
      }

      const bytes = base64ToUint8(b64);
      if (bytes.length === 0) return;

      const buffer = ctx.createBuffer(1, bytes.length, sr || RELAY_TARGET_SAMPLE_RATE);
      const ch = buffer.getChannelData(0);
      for (let i = 0; i < bytes.length; i++) {
        ch[i] = decodeMuLawSample(bytes[i]);
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gainNode = ctx.createGain();
      gainNode.gain.value = Math.max(0, Math.min(2, pref.volume / 100));
      source.connect(gainNode);
      gainNode.connect(ctx.destination);

      const now = ctx.currentTime;
      if (entry.relayNextPlayTime < now || entry.relayNextPlayTime > now + 0.6) {
        entry.relayNextPlayTime = now + 0.04;
      }
      source.start(entry.relayNextPlayTime);
      entry.relayNextPlayTime += buffer.duration;

      this.onRemoteSpeakingChange(entry.uid, true);
      if (entry.relaySpeakTimeout !== null) {
        window.clearTimeout(entry.relaySpeakTimeout);
      }
      entry.relaySpeakTimeout = window.setTimeout(() => {
        if (!entry.p2pConnected) {
          this.onRemoteSpeakingChange(entry.uid, false);
        }
      }, 280);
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
      await pc.setLocalDescription(offer);
      if (pc.localDescription) {
        this.sendSignal({
          kind: 'sdp',
          fromUid: this.selfUid,
          toUid: entry.uid,
          description: pc.localDescription.toJSON(),
        });
      }
    } catch {
      // Ignore transient negotiation race; handled by polite peer
    } finally {
      entry.makingOffer = false;
      if (entry.needsNegotiation && pc.signalingState === 'stable') {
        void this.negotiatePeer(entry);
      }
    }
  }

  private ensurePeer(peerUid: string, initiateOffer: boolean): PeerEntry {
    const existing = this.peers.get(peerUid);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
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
      analyserTimer: null,
      audioCtx: null,
      p2pConnected: false,
      relayFallbackActive: false,
      relayTimer: null,
      relayNextPlayTime: 0,
      relaySpeakTimeout: null,
    };
    this.peers.set(peerUid, entry);
    this.onPeerModeChange?.(peerUid, 'connecting');

    // If direct WebRTC P2P cannot traverse NAT/VPN within 3.5s, enable WebSocket audio & screen relay
    entry.relayTimer = window.setTimeout(() => {
      if (!this.destroyed && this.peers.has(peerUid) && !entry.p2pConnected) {
        entry.relayFallbackActive = true;
        this.onPeerModeChange?.(peerUid, 'relay');
        this.refreshRelayCaptureState();
        this.refreshScreenRelayState();
      }
    }, 3500);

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
      if (
        pc.signalingState === 'stable' &&
        entry.needsNegotiation &&
        !entry.makingOffer
      ) {
        void this.negotiatePeer(entry);
      }
    };

    pc.onnegotiationneeded = () => {
      void this.negotiatePeer(entry);
    };

    pc.ontrack = (evt) => {
      if (this.destroyed) return;
      const track = evt.track;

      if (track.kind === 'audio') {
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
        const videoStream = new MediaStream([track]);
        entry.videoStream = videoStream;
        entry.hasLiveP2pVideo = !track.muted && track.readyState === 'live';
        if (entry.hasLiveP2pVideo || !entry.relayVideoStream) {
          this.onRemoteVideoStream(peerUid, videoStream);
        }
        track.onunmute = () => {
          if (this.destroyed || !this.peers.has(peerUid)) return;
          entry.hasLiveP2pVideo = true;
          this.clearPeerRelayVideo(entry);
          const freshStream = new MediaStream([track]);
          entry.videoStream = freshStream;
          this.onRemoteVideoStream(peerUid, freshStream);
        };
        track.onmute = () => {
          entry.hasLiveP2pVideo = false;
        };
        track.onended = () => {
          entry.videoStream = null;
          entry.hasLiveP2pVideo = false;
          if (!entry.relayVideoStream) {
            this.onRemoteVideoRemoved(peerUid);
          }
        };
      }
    };

    const syncConnectionStatus = () => {
      const connected =
        pc.connectionState === 'connected' ||
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed';

      if (connected && !entry.p2pConnected) {
        entry.p2pConnected = true;
        entry.relayFallbackActive = false;
        this.onPeerModeChange?.(peerUid, 'p2p');
        this.refreshRelayCaptureState();
        this.refreshScreenRelayState();
      } else if (
        pc.connectionState === 'failed' ||
        pc.iceConnectionState === 'failed' ||
        pc.connectionState === 'disconnected'
      ) {
        entry.p2pConnected = false;
        entry.relayFallbackActive = true;
        this.onPeerModeChange?.(peerUid, 'relay');
        this.refreshRelayCaptureState();
        this.refreshScreenRelayState();
        if (pc.connectionState === 'failed') {
          try {
            pc.restartIce();
          } catch {
            // Ignore restartIce errors
          }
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
      }
      const screenAudioTrack = this.localScreenStream?.getAudioTracks()[0];
      if (screenAudioTrack && this.localScreenStream) {
        entry.screenAudioSender = pc.addTrack(
          screenAudioTrack,
          this.localScreenStream
        );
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
    if (entry.audioCtx) {
      void entry.audioCtx.close().catch(() => undefined);
      entry.audioCtx = null;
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
    void audio
      .play()
      .then(() => {
        this.onPlaybackBlockedChange?.(false);
      })
      .catch(() => {
        this.onPlaybackBlockedChange?.(true);
      });

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => undefined);
        }
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        entry.audioCtx = ctx;

        entry.analyserTimer = window.setInterval(() => {
          if (this.isDeafened || !entry.p2pConnected) {
            return;
          }
          analyser.getByteFrequencyData(buf);
          const avg = buf.reduce((sum, v) => sum + v, 0) / buf.length;
          this.onRemoteSpeakingChange(entry.uid, avg > 8);
        }, 120);
      }
    } catch {
      // AudioContext unavailable
    }
  }

  private async handleIncomingSignal(signal: VoiceSignalPayload): Promise<void> {
    if (this.destroyed) return;

    if (signal.kind === 'audio-pcm') {
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      if (!entry.p2pConnected) {
        if (!entry.relayFallbackActive) {
          entry.relayFallbackActive = true;
          this.onPeerModeChange?.(signal.fromUid, 'relay');
          this.refreshRelayCaptureState();
          this.refreshScreenRelayState();
        }
        this.playRelayAudioChunk(entry, signal.sr, signal.data);
      }
      return;
    }

    if (signal.kind === 'screen-frame') {
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      this.renderRelayScreenFrame(entry, signal.w, signal.h, signal.data);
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
          this.sendSignal({
            kind: 'sdp',
            fromUid: this.selfUid,
            toUid: signal.fromUid,
            description: existing.pc.localDescription.toJSON(),
          });
          existing.localCandidates.forEach((cand) => {
            this.sendSignal({
              kind: 'ice',
              fromUid: this.selfUid,
              toUid: signal.fromUid,
              candidate: cand,
            });
          });
        } else if (existing.pc.signalingState === 'stable') {
          void (async () => {
            try {
              existing.makingOffer = true;
              const offer = await existing.pc.createOffer();
              await existing.pc.setLocalDescription(offer);
              if (existing.pc.localDescription) {
                this.sendSignal({
                  kind: 'sdp',
                  fromUid: this.selfUid,
                  toUid: signal.fromUid,
                  description: existing.pc.localDescription.toJSON(),
                });
              }
            } catch {
              // Ignore transient negotiation race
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
      return;
    }

    if (signal.kind === 'bye') {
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
      this.onRemoteVideoRemoved(signal.fromUid);
      return;
    }

    if (signal.kind === 'request-screen') {
      if (signal.toUid !== this.selfUid) return;
      const videoTrack = this.localScreenStream?.getVideoTracks()[0];
      if (!videoTrack || !this.localScreenStream) return;
      const entry = this.ensurePeer(signal.fromUid, this.selfUid > signal.fromUid);
      if (!entry.p2pConnected) {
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
      }
      if (entry.videoSender) {
        if (entry.videoSender.track !== videoTrack) {
          await entry.videoSender.replaceTrack(videoTrack).catch(() => undefined);
          await this.negotiatePeer(entry);
        } else if (entry.pc.signalingState === 'stable' && !entry.makingOffer) {
          await this.negotiatePeer(entry);
        }
      } else {
        entry.videoSender = entry.pc.addTrack(
          videoTrack,
          this.localScreenStream
        );
        await this.negotiatePeer(entry);
      }
      this.refreshScreenRelayState();
      void this.captureAndSendScreenFrame(true);
      return;
    }

    if (signal.toUid !== this.selfUid) return;

    const entry = this.ensurePeer(signal.fromUid, false);
    const pc = entry.pc;
    const polite = this.selfUid < signal.fromUid;

    if (signal.kind === 'sdp') {
      try {
        const desc = signal.description;
        const offerCollision =
          desc.type === 'offer' &&
          (entry.makingOffer || pc.signalingState !== 'stable');
        entry.ignoreOffer = !polite && offerCollision;
        if (entry.ignoreOffer) return;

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
                .catch(() => undefined);
            }
          } else if (audioTrack && this.localAudioStream) {
            const added = pc.addTrack(audioTrack, this.localAudioStream);
            entry.audioTransceiver =
              pc.getTransceivers().find((t) => t.sender === added) ?? null;
          }

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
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
      } catch {
        // Ignore transient SDP negotiation error
      }
      return;
    }

    if (signal.kind === 'ice') {
      if (entry.ignoreOffer) return;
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

    if (entry.relayTimer !== null) {
      window.clearTimeout(entry.relayTimer);
    }
    if (entry.relaySpeakTimeout !== null) {
      window.clearTimeout(entry.relaySpeakTimeout);
    }
    if (entry.analyserTimer !== null) {
      window.clearInterval(entry.analyserTimer);
    }
    if (entry.audioCtx) {
      void entry.audioCtx.close().catch(() => undefined);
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
    this.onRemoteSpeakingChange(peerUid, false);
    this.onRemoteVideoRemoved(peerUid);
    this.refreshRelayCaptureState();
    this.refreshScreenRelayState();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.sendSignal({ kind: 'bye', fromUid: this.selfUid });
    this.destroyed = true;
    this.clearSocketTimers();
    this.stopRelayCapture();
    this.stopScreenRelayCapture();
    this.onPlaybackBlockedChange?.(false);

    for (const uid of Array.from(this.peers.keys())) {
      this.closePeer(uid);
    }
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
