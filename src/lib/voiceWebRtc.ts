import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

export type VoiceSignalPayload =
  | { kind: 'hello'; fromUid: string }
  | { kind: 'bye'; fromUid: string }
  | { kind: 'screen-stop'; fromUid: string }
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

interface PeerEntry {
  uid: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  audioTransceiver: RTCRtpTransceiver | null;
  videoSender: RTCRtpSender | null;
  audioEl: HTMLAudioElement | null;
  audioStream: MediaStream | null;
  videoStream: MediaStream | null;
  analyserTimer: number | null;
  audioCtx: AudioContext | null;
}

export interface VoiceWebRtcOptions {
  roomId: string;
  selfUid: string;
  onRemoteVideoStream: (peerUid: string, stream: MediaStream) => void;
  onRemoteVideoRemoved: (peerUid: string) => void;
  onRemoteSpeakingChange: (peerUid: string, speaking: boolean) => void;
  onPlaybackBlockedChange?: (blocked: boolean) => void;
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

export class VoiceWebRtcManager {
  private readonly roomId: string;
  private readonly topic: string;
  private readonly selfUid: string;
  private readonly onRemoteVideoStream: (
    peerUid: string,
    stream: MediaStream
  ) => void;
  private readonly onRemoteVideoRemoved: (peerUid: string) => void;
  private readonly onRemoteSpeakingChange: (
    peerUid: string,
    speaking: boolean
  ) => void;
  private readonly onPlaybackBlockedChange?: (blocked: boolean) => void;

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
  private localAudioStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;
  private isDeafened = false;

  constructor(options: VoiceWebRtcOptions) {
    this.roomId = options.roomId;
    this.topic = `realtime:${options.roomId}`;
    this.selfUid = options.selfUid;
    this.onRemoteVideoStream = options.onRemoteVideoStream;
    this.onRemoteVideoRemoved = options.onRemoteVideoRemoved;
    this.onRemoteSpeakingChange = options.onRemoteSpeakingChange;
    this.onPlaybackBlockedChange = options.onPlaybackBlockedChange;

    this.connectSocket();
  }

  private nextRef(): string {
    this.refCounter += 1;
    return String(this.refCounter);
  }

  private connectSocket(): void {
    if (this.destroyed || typeof WebSocket === 'undefined') return;
    this.clearSocketTimers();

    const ws = new WebSocket(getRealtimeWsUrl());
    this.ws = ws;
    this.joined = false;

    ws.onopen = () => {
      if (this.destroyed || this.ws !== ws) return;
      const session = supabaseAuth.getSession();
      ws.send(
        JSON.stringify({
          topic: this.topic,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { key: this.selfUid },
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
          ws.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: this.nextRef(),
            })
          );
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
          msg.event === 'phx_reply' &&
          msg.payload?.status === 'ok'
        ) {
          this.joined = true;
          this.flushPendingBroadcasts();
          this.sendSignal({ kind: 'hello', fromUid: this.selfUid });

          if (this.helloTimer === null) {
            this.helloTimer = window.setInterval(() => {
              if (!this.destroyed && this.joined) {
                this.sendSignal({ kind: 'hello', fromUid: this.selfUid });
              }
            }, 5000);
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
        this.reconnectTimer = window.setTimeout(() => {
          this.connectSocket();
        }, 1500);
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
      if (payload.kind !== 'hello') {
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
  }

  public setLocalScreenStream(stream: MediaStream | null): void {
    this.localScreenStream = stream;
    const track = stream?.getVideoTracks()[0] ?? null;

    this.peers.forEach((entry) => {
      if (track && stream) {
        if (entry.videoSender) {
          void entry.videoSender.replaceTrack(track).catch(() => undefined);
        } else {
          entry.videoSender = entry.pc.addTrack(track, stream);
        }
      } else if (entry.videoSender) {
        try {
          entry.pc.removeTrack(entry.videoSender);
        } catch {
          // Ignore removeTrack error
        }
        entry.videoSender = null;
      }
    });

    if (!track) {
      this.sendSignal({ kind: 'screen-stop', fromUid: this.selfUid });
    }
  }

  public setDeafened(deafened: boolean): void {
    this.isDeafened = deafened;
    this.peers.forEach((entry) => {
      if (entry.audioEl) {
        entry.audioEl.muted = deafened;
      }
    });
  }

  public resumeAudioPlayback(): void {
    let anyBlocked = false;
    this.peers.forEach((entry) => {
      if (entry.audioEl) {
        entry.audioEl.muted = this.isDeafened;
        if (entry.audioEl.paused) {
          void entry.audioEl.play().catch(() => {
            anyBlocked = true;
            this.onPlaybackBlockedChange?.(true);
          });
        }
      }
      if (entry.audioCtx && entry.audioCtx.state === 'suspended') {
        void entry.audioCtx.resume().catch(() => undefined);
      }
    });
    if (!anyBlocked) {
      this.onPlaybackBlockedChange?.(false);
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

  private ensurePeer(peerUid: string, initiateOffer: boolean): PeerEntry {
    const existing = this.peers.get(peerUid);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const entry: PeerEntry = {
      uid: peerUid,
      pc,
      makingOffer: false,
      ignoreOffer: false,
      pendingCandidates: [],
      audioTransceiver: null,
      videoSender: null,
      audioEl: null,
      audioStream: null,
      videoStream: null,
      analyserTimer: null,
      audioCtx: null,
    };
    this.peers.set(peerUid, entry);

    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        this.sendSignal({
          kind: 'ice',
          fromUid: this.selfUid,
          toUid: peerUid,
          candidate: evt.candidate.toJSON(),
        });
      }
    };

    pc.onnegotiationneeded = async () => {
      if (this.destroyed || !this.peers.has(peerUid)) return;
      try {
        entry.makingOffer = true;
        const offer = await pc.createOffer();
        if (this.destroyed || pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        if (pc.localDescription) {
          this.sendSignal({
            kind: 'sdp',
            fromUid: this.selfUid,
            toUid: peerUid,
            description: pc.localDescription.toJSON(),
          });
        }
      } catch {
        // Ignore transient negotiation race; handled by polite peer
      } finally {
        entry.makingOffer = false;
      }
    };

    pc.ontrack = (evt) => {
      if (this.destroyed) return;
      const track = evt.track;

      if (track.kind === 'audio') {
        const audioStream = new MediaStream([track]);
        entry.audioStream = audioStream;
        this.attachRemoteAudio(entry, audioStream);
        track.onended = () => {
          this.onRemoteSpeakingChange(peerUid, false);
        };
      } else if (track.kind === 'video') {
        const videoStream = new MediaStream([track]);
        entry.videoStream = videoStream;
        this.onRemoteVideoStream(peerUid, videoStream);
        track.onended = () => {
          entry.videoStream = null;
          this.onRemoteVideoRemoved(peerUid);
        };
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        try {
          pc.restartIce();
        } catch {
          // Ignore restartIce errors
        }
      }
    };

    // Only the deterministic initiator creates the initial audio transceiver & offer.
    // The responder receives it via setRemoteDescription(offer) and attaches its
    // local audio track to that exact transceiver before creating the answer.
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
    }

    return entry;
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

    audio.muted = this.isDeafened;
    audio.volume = 1;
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
          if (this.isDeafened) {
            this.onRemoteSpeakingChange(entry.uid, false);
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

    if (signal.kind === 'hello') {
      const shouldInitiate = this.selfUid > signal.fromUid;
      const existing = this.peers.get(signal.fromUid);
      if (!existing) {
        this.ensurePeer(signal.fromUid, shouldInitiate);
      } else if (
        shouldInitiate &&
        existing.pc.signalingState === 'stable' &&
        !existing.pc.remoteDescription &&
        !existing.makingOffer
      ) {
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

      // Immediately announce ourselves back so initiator connects without waiting 5s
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
      }
      this.onRemoteVideoRemoved(signal.fromUid);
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

          const videoTrack = this.localScreenStream?.getVideoTracks()[0];
          if (videoTrack && this.localScreenStream && !entry.videoSender) {
            entry.videoSender = pc.addTrack(videoTrack, this.localScreenStream);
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
    try {
      entry.pc.close();
    } catch {
      // Ignore close error
    }
    this.onRemoteSpeakingChange(peerUid, false);
    this.onRemoteVideoRemoved(peerUid);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.sendSignal({ kind: 'bye', fromUid: this.selfUid });
    this.destroyed = true;
    this.clearSocketTimers();
    this.onPlaybackBlockedChange?.(false);

    for (const uid of Array.from(this.peers.keys())) {
      this.closePeer(uid);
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
