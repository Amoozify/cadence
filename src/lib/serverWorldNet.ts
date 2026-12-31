import { resolveRealtimeEndpointOrder } from './realtimeConfig';
import type {
  ServerWorldDesign,
  WorldGuestbookNote,
  WorldPartyEvent,
  WorldRemotePeerState,
  WorldSpeakerState,
  WorldWeather,
} from './serverWorldRoom';

export interface ServerWorldPeerMeta {
  uid: string;
  displayName: string;
  outfitColor?: string;
  hairColor?: string;
}

export interface ServerWorldChatPacket {
  id: string;
  uid: string;
  name: string;
  text: string;
  ts: number;
}

export interface ServerWorldTvFramePacket {
  uid: string;
  streamId: string;
  imageDataUrl: string;
  audioPcmB64?: string;
  audioSampleRate?: number;
  currentTimeSec?: number;
  durationSec?: number;
  seq: number;
}

export interface ServerWorldNetCallbacks {
  onStatusChange?: (status: 'connecting' | 'connected' | 'offline') => void;
  onPeerState?: (uid: string, state: WorldRemotePeerState) => void;
  onPeerLeave?: (uid: string) => void;
  onDesignUpdate?: (
    design: ServerWorldDesign,
    senderUid: string,
    updatedAt: number,
    senderNowMs: number
  ) => void;
  onTvFrame?: (packet: ServerWorldTvFramePacket) => void;
  onSpeakerUpdate?: (speaker: WorldSpeakerState, senderUid: string) => void;
  onPartyEvent?: (event: WorldPartyEvent, senderUid: string) => void;
  onWeatherUpdate?: (weather: WorldWeather, senderUid: string) => void;
  onGuestbookNote?: (note: WorldGuestbookNote, senderUid: string) => void;
  onChatMessage?: (msg: ServerWorldChatPacket) => void;
  onRequestState?: (requesterUid: string) => void;
}

function sanitizeServerTopicId(serverId: string): string {
  const cleaned = serverId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  return cleaned || 'default';
}

/**
 * Real-time multiplayer client for the Server 3D Villa.
 * Uses Voskchat's proven Phoenix Presence + Broadcast WebSocket hub
 * (same transport as VoskWorldNetClient & MediaPartyNetClient) so users on
 * different browsers, devices, and networks see each other walk, sit, chat,
 * and watch the same full movie together in real time.
 * Also mirrors over BroadcastChannel for instant zero-latency same-browser tabs.
 */
export class ServerWorldNetClient {
  private readonly topic: string;
  private readonly bcName: string;
  private readonly selfMeta: ServerWorldPeerMeta;
  private readonly callbacks: ServerWorldNetCallbacks;
  private readonly sessionId: string;

  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private closedByUser = false;
  private refCounter = 1;
  private peerSeqCounter = 0;
  private endpointIdx = 0;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private lastHelloSentAt = 0;
  private readonly activePresenceUids = new Set<string>();
  private readonly pendingLeaveTimers = new Map<string, number>();
  private readonly peerOrderByUid = new Map<
    string,
    { sessionId: string; seq: number; updatedAtMs: number }
  >();

  constructor(
    serverId: string,
    selfMeta: ServerWorldPeerMeta,
    callbacks: ServerWorldNetCallbacks
  ) {
    const safeId = sanitizeServerTopicId(serverId);
    this.topic = `srvworld:${safeId}`;
    this.bcName = `vosk_world_${serverId}`;
    this.selfMeta = selfMeta;
    this.callbacks = callbacks;
    this.sessionId = `sw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  public connect(): void {
    if (this.closedByUser) return;
    this.openBroadcastChannel();
    this.openSocket();
  }

  public disconnect(): void {
    this.closedByUser = true;
    this.clearTimers();
    this.sendBroadcast('world:leave', {
      uid: this.selfMeta.uid,
      sessionId: this.sessionId,
    });
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // ignore close failure
      }
      this.bc = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.sendFrame({
            topic: this.topic,
            event: 'presence',
            payload: { event: 'untrack' },
          });
          this.sendFrame({
            topic: this.topic,
            event: 'phx_leave',
            ref: String(this.refCounter++),
            payload: {},
          });
        }
        this.ws.close();
      } catch {
        // ignore close failure
      }
      this.ws = null;
    }
  }

  public sendPeerState(state: Omit<WorldRemotePeerState, 'updatedAtMs'>): void {
    const seq = ++this.peerSeqCounter;
    this.sendBroadcast('world:peer', {
      uid: this.selfMeta.uid,
      sessionId: this.sessionId,
      seq,
      state: {
        ...state,
        sessionId: this.sessionId,
        seq,
      },
    });
  }

  public sendDesign(design: ServerWorldDesign, updatedAt: number = Date.now()): void {
    this.sendBroadcast('world:design', {
      uid: this.selfMeta.uid,
      design,
      updatedAt,
      senderNowMs: Date.now(),
    });
  }

  public sendTvFrame(packet: Omit<ServerWorldTvFramePacket, 'uid'>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.bufferedAmount > 160 * 1024) {
      return;
    }
    this.sendBroadcast('world:tvframe', {
      ...packet,
      uid: this.selfMeta.uid,
    });
  }

  public sendSpeaker(speaker: WorldSpeakerState): void {
    this.sendBroadcast('world:speaker', {
      uid: this.selfMeta.uid,
      speaker: {
        ...speaker,
        senderNowMs: Date.now(),
      },
    });
  }

  public sendPartyEvent(event: WorldPartyEvent): void {
    this.sendBroadcast('world:party', {
      uid: this.selfMeta.uid,
      event,
    });
  }

  public sendWeather(weather: WorldWeather): void {
    this.sendBroadcast('world:weather', {
      uid: this.selfMeta.uid,
      weather,
    });
  }

  public sendGuestbookNote(note: WorldGuestbookNote): void {
    this.sendBroadcast('world:guestbook', {
      uid: this.selfMeta.uid,
      note,
    });
  }

  public sendChat(msg: ServerWorldChatPacket): void {
    this.sendBroadcast('world:chat', {
      ...msg,
    });
  }

  public requestSync(): void {
    const now = Date.now();
    if (now - this.lastHelloSentAt < 600) return;
    this.lastHelloSentAt = now;
    this.sendBroadcast('world:hello', {
      uid: this.selfMeta.uid,
      displayName: this.selfMeta.displayName,
    });
  }

  public isPeerPresent(uid: string): boolean {
    return this.activePresenceUids.has(uid);
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private openBroadcastChannel(): void {
    if (this.bc || typeof BroadcastChannel === 'undefined') return;
    try {
      const bc = new BroadcastChannel(this.bcName);
      bc.onmessage = (ev) => {
        const msg = ev.data as { event?: string; payload?: Record<string, unknown> } | null;
        if (!msg || typeof msg.event !== 'string' || !msg.payload) return;
        this.handleEvent(msg.event, msg.payload);
      };
      this.bc = bc;
    } catch {
      this.bc = null;
    }
  }

  private openSocket(): void {
    if (this.closedByUser) return;
    this.clearTimers();
    this.callbacks.onStatusChange?.('connecting');

    const endpoints = resolveRealtimeEndpointOrder(this.topic);
    const chosen = endpoints[this.endpointIdx % Math.max(1, endpoints.length)];
    if (!chosen) {
      this.callbacks.onStatusChange?.('offline');
      return;
    }

    try {
      const ws = new WebSocket(chosen.url);
      this.ws = ws;
      let wasOpened = false;

      ws.onopen = () => {
        if (this.closedByUser || this.ws !== ws) {
          ws.close();
          return;
        }
        wasOpened = true;
        this.callbacks.onStatusChange?.('connected');
        this.sendFrame({
          topic: this.topic,
          event: 'phx_join',
          ref: String(this.refCounter++),
          payload: {
            config: {
              broadcast: { self: false },
              presence: { enabled: true, key: this.selfMeta.uid },
            },
          },
        });
        this.sendFrame({
          topic: this.topic,
          event: 'presence',
          payload: {
            event: 'track',
            payload: {
              uid: this.selfMeta.uid,
              displayName: this.selfMeta.displayName,
              sessionId: this.sessionId,
              joinedAt: Date.now(),
            },
          },
        });
        this.requestSync();

        this.heartbeatTimer = window.setInterval(() => {
          this.sendFrame({
            topic: 'phoenix',
            event: 'heartbeat',
            ref: String(this.refCounter++),
            payload: {},
          });
        }, 18000);
      };

      ws.onmessage = (ev) => {
        if (this.ws !== ws) return;
        this.handleRawMessage(String(ev.data || ''));
      };

      ws.onerror = () => {
        // handled in onclose
      };

      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.clearTimers();
        if (this.closedByUser) return;
        this.callbacks.onStatusChange?.('connecting');
        this.endpointIdx = (this.endpointIdx + 1) % Math.max(1, endpoints.length);
        const delay = !wasOpened && endpoints.length > 1 ? 300 : 1800;
        this.reconnectTimer = window.setTimeout(() => {
          this.openSocket();
        }, delay);
      };
    } catch {
      this.callbacks.onStatusChange?.('offline');
    }
  }

  private clearTimers(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingLeaveTimers.forEach((timerId) => window.clearTimeout(timerId));
    this.pendingLeaveTimers.clear();
  }

  private cancelPendingLeave(uid: string): void {
    const existing = this.pendingLeaveTimers.get(uid);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      this.pendingLeaveTimers.delete(uid);
    }
  }

  private schedulePresenceLeave(uid: string): void {
    if (this.pendingLeaveTimers.has(uid)) return;
    const timerId = window.setTimeout(() => {
      this.pendingLeaveTimers.delete(uid);
      if (this.closedByUser || this.activePresenceUids.has(uid)) return;
      this.peerOrderByUid.delete(uid);
      this.callbacks.onPeerLeave?.(uid);
    }, 5000);
    this.pendingLeaveTimers.set(uid, timerId);
  }

  private sendFrame(frame: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(frame));
    } catch {
      // ignore transient write errors
    }
  }

  private sendBroadcast(event: string, payload: Record<string, unknown>): void {
    if (this.bc) {
      try {
        this.bc.postMessage({ event, payload });
      } catch {
        // ignore closed channel errors
      }
    }
    this.sendFrame({
      topic: this.topic,
      event: 'broadcast',
      payload: {
        type: 'broadcast',
        event,
        payload,
      },
    });
  }

  private handleRawMessage(raw: string): void {
    let frame: {
      topic?: string;
      event?: string;
      payload?: Record<string, unknown>;
    };
    try {
      frame = JSON.parse(raw);
    } catch {
      return;
    }
    if (frame.topic !== this.topic) return;

    if (frame.event === 'presence_state' && frame.payload) {
      this.activePresenceUids.clear();
      for (const key of Object.keys(frame.payload)) {
        if (key && key !== this.selfMeta.uid) {
          this.activePresenceUids.add(key);
          this.cancelPendingLeave(key);
        }
      }
      this.requestSync();
      return;
    }

    if (frame.event === 'presence_diff' && frame.payload) {
      const joins = frame.payload.joins as Record<string, unknown> | undefined;
      const leaves = frame.payload.leaves as Record<string, unknown> | undefined;
      if (joins && typeof joins === 'object') {
        let hasRemoteJoin = false;
        for (const key of Object.keys(joins)) {
          if (key && key !== this.selfMeta.uid) {
            this.activePresenceUids.add(key);
            this.cancelPendingLeave(key);
            hasRemoteJoin = true;
          }
        }
        if (hasRemoteJoin) {
          this.callbacks.onRequestState?.('presence_join');
        }
      }
      if (leaves && typeof leaves === 'object') {
        for (const key of Object.keys(leaves)) {
          if (key !== this.selfMeta.uid && !joins?.[key]) {
            this.activePresenceUids.delete(key);
            this.schedulePresenceLeave(key);
          }
        }
      }
      return;
    }

    if (frame.event === 'broadcast' && frame.payload) {
      const evName = typeof frame.payload.event === 'string' ? frame.payload.event : '';
      const data =
        frame.payload.payload && typeof frame.payload.payload === 'object'
          ? (frame.payload.payload as Record<string, unknown>)
          : {};
      if (evName) this.handleEvent(evName, data);
    }
  }

  private handleEvent(event: string, data: Record<string, unknown>): void {
    const uid = typeof data.uid === 'string' ? data.uid : '';
    if (event === 'world:peer') {
      if (!uid || uid === this.selfMeta.uid) return;
      const state = data.state as Omit<WorldRemotePeerState, 'updatedAtMs'> | undefined;
      if (!state || typeof state.x !== 'number' || typeof state.z !== 'number') return;

      const now = Date.now();
      const incomingSession =
        typeof data.sessionId === 'string'
          ? data.sessionId
          : typeof state.sessionId === 'string'
          ? state.sessionId
          : '';
      const incomingSeq =
        typeof data.seq === 'number'
          ? data.seq
          : typeof state.seq === 'number'
          ? state.seq
          : 0;

      const prevOrder = this.peerOrderByUid.get(uid);
      if (prevOrder && incomingSession) {
        if (prevOrder.sessionId === incomingSession) {
          // Drop stale or re-ordered packets from the exact same peer session
          if (incomingSeq > 0 && incomingSeq <= prevOrder.seq) {
            return;
          }
        } else if (now - prevOrder.updatedAtMs < 3500) {
          // Another background tab/stale socket with same uid is firing while primary session is live
          return;
        }
      }
      if (incomingSession) {
        this.peerOrderByUid.set(uid, {
          sessionId: incomingSession,
          seq: incomingSeq,
          updatedAtMs: now,
        });
      }

      this.cancelPendingLeave(uid);
      this.callbacks.onPeerState?.(uid, {
        ...state,
        uid,
        displayName: state.displayName || 'Friend',
        updatedAtMs: now,
      });
      return;
    }
    if (event === 'world:leave') {
      if (uid && uid !== this.selfMeta.uid) {
        const leaveSession = typeof data.sessionId === 'string' ? data.sessionId : '';
        const prevOrder = this.peerOrderByUid.get(uid);
        if (leaveSession && prevOrder && prevOrder.sessionId !== leaveSession) {
          // Ignore leave from an old replaced tab/socket
          return;
        }
        this.activePresenceUids.delete(uid);
        this.cancelPendingLeave(uid);
        this.peerOrderByUid.delete(uid);
        this.callbacks.onPeerLeave?.(uid);
      }
      return;
    }
    if (event === 'world:hello') {
      if (uid && uid !== this.selfMeta.uid) {
        this.callbacks.onRequestState?.(uid);
      }
      return;
    }
    if (event === 'world:design') {
      if (!uid || uid === this.selfMeta.uid) return;
      const design = data.design as ServerWorldDesign | undefined;
      if (!design) return;
      const updatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : Date.now();
      const senderNowMs = typeof data.senderNowMs === 'number' ? data.senderNowMs : updatedAt;
      this.callbacks.onDesignUpdate?.(design, uid, updatedAt, senderNowMs);
      return;
    }
    if (event === 'world:tvframe') {
      if (!uid || uid === this.selfMeta.uid) return;
      const imageDataUrl = typeof data.imageDataUrl === 'string' ? data.imageDataUrl : '';
      const streamId = typeof data.streamId === 'string' ? data.streamId : '';
      if (!imageDataUrl || !streamId) return;
      this.callbacks.onTvFrame?.({
        uid,
        streamId,
        imageDataUrl,
        audioPcmB64: typeof data.audioPcmB64 === 'string' ? data.audioPcmB64 : undefined,
        audioSampleRate: typeof data.audioSampleRate === 'number' ? data.audioSampleRate : undefined,
        currentTimeSec: typeof data.currentTimeSec === 'number' ? data.currentTimeSec : undefined,
        durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
        seq: typeof data.seq === 'number' ? data.seq : 0,
      });
      return;
    }
    if (event === 'world:speaker') {
      if (!uid || uid === this.selfMeta.uid) return;
      const speaker = data.speaker as WorldSpeakerState | undefined;
      if (!speaker || typeof speaker.isPlaying !== 'boolean') return;
      this.callbacks.onSpeakerUpdate?.(speaker, uid);
      return;
    }
    if (event === 'world:party') {
      if (!uid || uid === this.selfMeta.uid) return;
      const ev = data.event as WorldPartyEvent | undefined;
      if (!ev?.kind) return;
      this.callbacks.onPartyEvent?.(ev, uid);
      return;
    }
    if (event === 'world:weather') {
      if (!uid || uid === this.selfMeta.uid) return;
      const w = data.weather as WorldWeather | undefined;
      if (!w) return;
      this.callbacks.onWeatherUpdate?.(w, uid);
      return;
    }
    if (event === 'world:guestbook') {
      if (!uid || uid === this.selfMeta.uid) return;
      const note = data.note as WorldGuestbookNote | undefined;
      if (!note?.text) return;
      this.callbacks.onGuestbookNote?.(note, uid);
      return;
    }
    if (event === 'world:chat') {
      if (uid === this.selfMeta.uid) return;
      const id = typeof data.id === 'string' ? data.id : `${Date.now()}-${Math.random()}`;
      const name = typeof data.name === 'string' ? data.name : 'Friend';
      const text = typeof data.text === 'string' ? data.text : '';
      const ts = typeof data.ts === 'number' ? data.ts : Date.now();
      if (!text) return;
      this.callbacks.onChatMessage?.({ id, uid, name, text, ts });
    }
  }
}

export interface ServerWorldOccupant {
  uid: string;
  displayName: string;
}

interface SharedWorldPresenceEntry {
  occupants: ServerWorldOccupant[];
  listeners: Set<(occupants: ServerWorldOccupant[]) => void>;
  cleanup: () => void;
}

const sharedWorldPresencePool = new Map<string, SharedWorldPresenceEntry>();
const lastKnownWorldOccupants = new Map<string, ServerWorldOccupant[]>();

export function getCachedServerWorldOccupants(
  serverId: string
): ServerWorldOccupant[] {
  return lastKnownWorldOccupants.get(serverId) ?? [];
}

/**
 * Passive, read-only presence subscriber for a server's 3D World room.
 * Joins the room's realtime topic WITHOUT tracking self, so the sidebar button
 * and server rail tooltip share one socket and display real-time avatars instantly.
 */
export function subscribeServerWorldPresence(
  serverId: string,
  onChange: (occupants: ServerWorldOccupant[]) => void
): () => void {
  const existing = sharedWorldPresencePool.get(serverId);
  if (existing) {
    existing.listeners.add(onChange);
    onChange(existing.occupants);
    return () => {
      existing.listeners.delete(onChange);
      if (existing.listeners.size === 0) {
        sharedWorldPresencePool.delete(serverId);
        existing.cleanup();
      }
    };
  }

  const cached = lastKnownWorldOccupants.get(serverId) ?? [];
  const entry: SharedWorldPresenceEntry = {
    occupants: cached,
    listeners: new Set([onChange]),
    cleanup: () => undefined,
  };
  sharedWorldPresencePool.set(serverId, entry);
  if (cached.length > 0) {
    onChange(cached);
  }

  const stopRaw = createRawServerWorldPresenceSubscription(serverId, (next) => {
    entry.occupants = next;
    lastKnownWorldOccupants.set(serverId, next);
    for (const listener of entry.listeners) {
      listener(next);
    }
  });
  entry.cleanup = stopRaw;

  return () => {
    entry.listeners.delete(onChange);
    if (entry.listeners.size === 0) {
      sharedWorldPresencePool.delete(serverId);
      entry.cleanup();
    }
  };
}

function createRawServerWorldPresenceSubscription(
  serverId: string,
  onChange: (occupants: ServerWorldOccupant[]) => void
): () => void {
  const safeId = sanitizeServerTopicId(serverId);
  const topic = `srvworld:${safeId}`;
  const bcName = `vosk_world_${serverId}`;
  const occupants = new Map<string, ServerWorldOccupant>();
  const bcTimestamps = new Map<string, number>();

  let closed = false;
  let ws: WebSocket | null = null;
  let bc: BroadcastChannel | null = null;
  let endpointIdx = 0;
  let refCounter = 1;
  let heartbeatTimer: number | null = null;
  let reconnectTimer: number | null = null;

  const emit = () => {
    if (closed) return;
    onChange(Array.from(occupants.values()));
  };

  const clearTimers = () => {
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const applyPresenceEntry = (uid: string, rawEntry: unknown) => {
    if (!uid) return;
    let displayName = 'Friend';
    if (rawEntry && typeof rawEntry === 'object') {
      const metas = (rawEntry as { metas?: Array<{ displayName?: string }> }).metas;
      if (Array.isArray(metas) && metas[0]?.displayName) {
        displayName = String(metas[0].displayName);
      } else if (typeof (rawEntry as { displayName?: string }).displayName === 'string') {
        displayName = String((rawEntry as { displayName?: string }).displayName);
      }
    }
    occupants.set(uid, { uid, displayName });
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(bcName);
      bc.onmessage = (ev) => {
        if (closed) return;
        const msg = ev.data as { event?: string; payload?: Record<string, unknown> } | null;
        if (!msg?.event || !msg.payload) return;
        const uid = typeof msg.payload.uid === 'string' ? msg.payload.uid : '';
        if (!uid) return;
        if (msg.event === 'world:peer') {
          const state = msg.payload.state as { displayName?: string } | undefined;
          occupants.set(uid, { uid, displayName: state?.displayName || 'Friend' });
          bcTimestamps.set(uid, Date.now());
          emit();
        } else if (msg.event === 'world:leave') {
          bcTimestamps.delete(uid);
          if (occupants.delete(uid)) emit();
        }
      };
    } catch {
      bc = null;
    }
  }

  const openSocket = () => {
    if (closed) return;
    clearTimers();
    const endpoints = resolveRealtimeEndpointOrder(topic);
    const chosen = endpoints[endpointIdx % Math.max(1, endpoints.length)];
    if (!chosen) return;

    try {
      const sock = new WebSocket(chosen.url);
      ws = sock;
      let wasOpened = false;

      sock.onopen = () => {
        if (closed || ws !== sock) {
          sock.close();
          return;
        }
        wasOpened = true;
        try {
          sock.send(
            JSON.stringify({
              topic,
              event: 'phx_join',
              ref: String(refCounter++),
              payload: {
                config: {
                  broadcast: { self: false },
                  presence: { enabled: true },
                },
              },
            })
          );
        } catch {
          // ignore
        }
        heartbeatTimer = window.setInterval(() => {
          if (sock.readyState !== WebSocket.OPEN) return;
          try {
            sock.send(
              JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                ref: String(refCounter++),
                payload: {},
              })
            );
          } catch {
            // ignore
          }
        }, 20000);
      };

      sock.onmessage = (ev) => {
        if (closed || ws !== sock) return;
        let frame: { topic?: string; event?: string; payload?: Record<string, unknown> };
        try {
          frame = JSON.parse(String(ev.data || ''));
        } catch {
          return;
        }
        if (frame.topic !== topic) return;

        if (frame.event === 'presence_state' && frame.payload) {
          occupants.clear();
          for (const [uid, entry] of Object.entries(frame.payload)) {
            applyPresenceEntry(uid, entry);
          }
          emit();
          return;
        }

        if (frame.event === 'presence_diff' && frame.payload) {
          const joins = frame.payload.joins as Record<string, unknown> | undefined;
          const leaves = frame.payload.leaves as Record<string, unknown> | undefined;
          let changed = false;
          if (joins && typeof joins === 'object') {
            for (const [uid, entry] of Object.entries(joins)) {
              applyPresenceEntry(uid, entry);
              changed = true;
            }
          }
          if (leaves && typeof leaves === 'object') {
            for (const uid of Object.keys(leaves)) {
              if (!joins?.[uid] && !bcTimestamps.has(uid) && occupants.delete(uid)) {
                changed = true;
              }
            }
          }
          if (changed) emit();
        }
      };

      sock.onerror = () => {
        // handled in onclose
      };

      sock.onclose = () => {
        if (ws !== sock) return;
        ws = null;
        clearTimers();
        if (closed) return;
        endpointIdx = (endpointIdx + 1) % Math.max(1, endpoints.length);
        const delay = !wasOpened && endpoints.length > 1 ? 350 : 2500;
        reconnectTimer = window.setTimeout(openSocket, delay);
      };
    } catch {
      // ignore socket creation errors
    }
  };

  openSocket();

  return () => {
    closed = true;
    clearTimers();
    if (bc) {
      try {
        bc.close();
      } catch {
        // ignore
      }
      bc = null;
    }
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
  };
}
