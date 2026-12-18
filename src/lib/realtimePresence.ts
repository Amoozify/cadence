import {
  ChannelMessage,
  DirectMessage,
  HubRole,
  PresenceStatus,
  UserVcoinGift,
} from '../types/voice';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

export interface LiveSummonedBotState {
  serverId: string;
  channelId: string;
  botKind: 'lofi' | 'hiphop' | 'rock' | 'pop' | 'metal';
}

export interface LivePresenceState {
  uid: string;
  activeVoiceServerId: string;
  activeVoiceChannelId: string;
  isMuted: boolean;
  isDeafened: boolean;
  isSharingScreen: boolean;
  status: PresenceStatus;
  isOwner?: boolean;
  hubRole?: HubRole;
  avatarDecoration?: string | null;
  summonedBot?: LiveSummonedBotState | null;
}

interface RawPresenceMeta extends Partial<LivePresenceState> {
  phx_ref?: string;
  seq?: number;
  sessionId?: string;
  updatedAt?: number;
}

interface RawPresenceBucket {
  metas?: RawPresenceMeta[];
}

export type ChatRealtimeSignal =
  | {
      kind: 'channel_message';
      message: ChannelMessage;
    }
  | {
      kind: 'channel_message_edit';
      serverId: string;
      channelId: string;
      messageId: string;
      content: string;
    }
  | {
      kind: 'dm_message';
      dm: DirectMessage;
    }
  | {
      kind: 'dm_message_edit';
      dmKey: string;
      fromUid: string;
      toUid: string;
      messageId: string;
      content: string;
    }
  | {
      kind: 'vcoin_gift';
      gift: UserVcoinGift;
    }
  | {
      kind: 'voice_bot_summon';
      serverId: string;
      channelId: string;
      botKind: 'lofi' | 'hiphop' | 'rock' | 'pop' | 'metal' | null;
      summonedByName: string;
    }
  | {
      kind: 'avatar_decoration_update';
      uid: string;
      decorationId: string | null;
    }
  | {
      kind: 'voice_moderation';
      serverId: string;
      targetUid: string;
      action: 'voice_state' | 'disconnect' | 'timeout' | 'kick' | 'ban';
      muted?: boolean;
      deafened?: boolean;
      timeoutUntil?: number;
    };

type PresenceBroadcastPayload =
  | {
      kind: 'presence_hello';
      fromUid: string;
      sessionId: string;
    }
  | {
      kind: 'presence_sync';
      fromUid: string;
      sessionId: string;
      seq: number;
      updatedAt: number;
      state: LivePresenceState;
    }
  | {
      kind: 'presence_leave';
      fromUid: string;
      sessionId: string;
    }
  | {
      kind: 'chat_signal';
      fromUid: string;
      signal: ChatRealtimeSignal;
    };

function getRealtimeWsUrl(): string {
  const base = SUPABASE_URL.replace(/^https:\/\//i, 'wss://').replace(
    /^http:\/\//i,
    'ws://'
  );
  return `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(
    SUPABASE_ANON_KEY
  )}&vsn=1.0.0`;
}

export class RealtimePresenceClient {
  private readonly topic = 'realtime:cadence_global_presence';
  private readonly selfUid: string;
  private readonly sessionId = `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  private readonly onSnapshot: (
    snapshot: Record<string, LivePresenceState>,
    synced: boolean
  ) => void;
  private readonly onChatSignal?: (signal: ChatRealtimeSignal) => void;

  private ws: WebSocket | null = null;
  private joinRef: string | null = null;
  private joined = false;
  private hasSynced = false;
  private destroyed = false;
  private refCounter = 1;
  private localSeq = 0;
  private heartbeatTimer: number | null = null;
  private keepaliveSyncTimer: number | null = null;
  private joinResyncTimer: number | null = null;
  private syncFallbackTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private syncResendTimer: number | null = null;
  private lifecycleBound = false;

  private currentTrack: LivePresenceState;
  private metasByUid = new Map<string, Map<string, LivePresenceState>>();
  private broadcastByUid = new Map<
    string,
    {
      sessionId: string;
      seq: number;
      lastSeenAt: number;
      state: LivePresenceState;
    }
  >();

  constructor(options: {
    selfUid: string;
    initialState: LivePresenceState;
    onSnapshot: (
      snapshot: Record<string, LivePresenceState>,
      synced: boolean
    ) => void;
    onChatSignal?: (signal: ChatRealtimeSignal) => void;
  }) {
    this.selfUid = options.selfUid;
    this.currentTrack = options.initialState;
    this.onSnapshot = options.onSnapshot;
    this.onChatSignal = options.onChatSignal;
    this.bindLifecycleListeners();
    this.connect();
  }

  private nextRef(): string {
    this.refCounter += 1;
    return String(this.refCounter);
  }

  private handleWakeUp = () => {
    if (this.destroyed) return;
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.connect();
      return;
    }
    if (this.joined) {
      this.sendTrackAndBroadcast();
      this.sendBroadcast({
        kind: 'presence_hello',
        fromUid: this.selfUid,
        sessionId: this.sessionId,
      });
    }
  };

  private bindLifecycleListeners(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    window.addEventListener('focus', this.handleWakeUp);
    window.addEventListener('online', this.handleWakeUp);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleWakeUp);
    }
  }

  private unbindLifecycleListeners(): void {
    if (!this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = false;
    window.removeEventListener('focus', this.handleWakeUp);
    window.removeEventListener('online', this.handleWakeUp);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleWakeUp);
    }
  }

  private sendJoinFrame(ws: WebSocket, accessToken?: string): void {
    if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
      return;
    }
    const ref = this.nextRef();
    this.joinRef = ref;

    ws.send(
      JSON.stringify({
        topic: this.topic,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: this.selfUid },
          },
          ...(accessToken ? { access_token: accessToken } : {}),
        },
        ref,
      })
    );
  }

  private connect(): void {
    if (this.destroyed || typeof WebSocket === 'undefined') return;
    this.clearTimers();
    if (this.ws) {
      const oldWs = this.ws;
      this.ws = null;
      try {
        oldWs.close();
      } catch {
        // Ignore stale close error
      }
    }

    const ws = new WebSocket(getRealtimeWsUrl());
    this.ws = ws;
    this.joined = false;
    this.joinRef = null;

    ws.onopen = () => {
      if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }

      // Ensure access token is fresh before joining Phoenix presence/broadcast
      void supabaseAuth.ensureFreshSession().then((freshSession) => {
        if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
          return;
        }
        const token = freshSession?.access_token ?? supabaseAuth.getSession()?.access_token;
        this.sendJoinFrame(ws, token);
      });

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
      }, 20000);

      this.keepaliveSyncTimer = window.setInterval(() => {
        if (
          this.destroyed ||
          this.ws !== ws ||
          ws.readyState !== WebSocket.OPEN ||
          !this.joined
        ) {
          return;
        }
        void supabaseAuth.ensureFreshSession();
        this.sendTrackAndBroadcast();
        this.pruneStaleBroadcasts();
      }, 10000);
    };

    ws.onmessage = (evt) => {
      if (this.destroyed || this.ws !== ws) return;
      try {
        const msg = JSON.parse(String(evt.data)) as {
          topic?: string;
          event?: string;
          ref?: string;
          payload?: Record<string, unknown>;
        };
        if (msg.topic !== this.topic) return;

        if (msg.event === 'phx_reply' && msg.ref === this.joinRef) {
          if (msg.payload?.status === 'ok') {
            if (!this.joined) {
              this.joined = true;
              this.sendTrackAndBroadcast();
              this.sendBroadcast({
                kind: 'presence_hello',
                fromUid: this.selfUid,
                sessionId: this.sessionId,
              });

              if (this.joinResyncTimer !== null) {
                window.clearTimeout(this.joinResyncTimer);
              }
              this.joinResyncTimer = window.setTimeout(() => {
                this.joinResyncTimer = null;
                if (this.destroyed || !this.joined) return;
                this.sendTrackAndBroadcast();
                this.sendBroadcast({
                  kind: 'presence_hello',
                  fromUid: this.selfUid,
                  sessionId: this.sessionId,
                });
              }, 200);

              if (this.syncFallbackTimer !== null) {
                window.clearTimeout(this.syncFallbackTimer);
              }
              this.syncFallbackTimer = window.setTimeout(() => {
                this.syncFallbackTimer = null;
                if (this.destroyed || !this.joined || this.hasSynced) return;
                this.hasSynced = true;
                this.emitSnapshot();
              }, 350);
            }
          } else {
            // Token may be expired; refresh and force rapid reconnect
            void supabaseAuth.ensureFreshSession().finally(() => {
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

        if (msg.event === 'broadcast' && msg.payload) {
          const inner = (msg.payload.payload ??
            msg.payload) as PresenceBroadcastPayload;
          if (!inner || !inner.fromUid || inner.fromUid === this.selfUid) {
            return;
          }

          if (inner.kind === 'presence_hello') {
            this.sendBroadcast({
              kind: 'presence_sync',
              fromUid: this.selfUid,
              sessionId: this.sessionId,
              seq: this.localSeq,
              updatedAt: Date.now(),
              state: this.currentTrack,
            });
            this.sendTrack();
            return;
          }

          if (inner.kind === 'presence_sync' && inner.state) {
            const existing = this.broadcastByUid.get(inner.fromUid);
            const incomingSeq = Number(inner.seq ?? 0);
            const incomingSessionId =
              typeof inner.sessionId === 'string' ? inner.sessionId : '';
            const shouldAccept =
              !existing ||
              (incomingSessionId !== '' &&
                existing.sessionId !== incomingSessionId) ||
              incomingSeq >= existing.seq;

            if (shouldAccept) {
              this.broadcastByUid.set(inner.fromUid, {
                sessionId: incomingSessionId || existing?.sessionId || '',
                seq: incomingSeq,
                lastSeenAt: Date.now(),
                state: this.normalizeMeta(inner.fromUid, inner.state),
              });
              this.hasSynced = true;
              this.emitSnapshot();
            }
            return;
          }

          if (inner.kind === 'presence_leave') {
            const existing = this.broadcastByUid.get(inner.fromUid);
            const incomingSessionId =
              typeof inner.sessionId === 'string' ? inner.sessionId : '';
            if (
              !existing ||
              !incomingSessionId ||
              !existing.sessionId ||
              existing.sessionId === incomingSessionId
            ) {
              this.broadcastByUid.delete(inner.fromUid);
              this.metasByUid.delete(inner.fromUid);
              this.hasSynced = true;
              this.emitSnapshot();
            }
            return;
          }

          if (inner.kind === 'chat_signal' && inner.signal) {
            this.onChatSignal?.(inner.signal);
            return;
          }
        }

        if (msg.event === 'presence_state' && msg.payload) {
          this.applyPresenceState(
            msg.payload as Record<string, RawPresenceBucket>
          );
          this.hasSynced = true;
          this.emitSnapshot();
          return;
        }

        if (msg.event === 'presence_diff' && msg.payload) {
          const joins = (msg.payload.joins ?? {}) as Record<
            string,
            RawPresenceBucket
          >;
          const leaves = (msg.payload.leaves ?? {}) as Record<
            string,
            RawPresenceBucket
          >;
          this.applyPresenceDiff(joins, leaves);
          this.hasSynced = true;
          this.emitSnapshot();
        }
      } catch {
        // Ignore malformed presence frame
      }
    };

    ws.onclose = () => {
      const wasActive = this.ws === ws;
      if (wasActive) {
        this.ws = null;
        this.joined = false;
        this.joinRef = null;
        this.clearTimers();
        if (!this.destroyed) {
          this.reconnectTimer = window.setTimeout(() => {
            this.connect();
          }, 250);
        }
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  private clearTimers(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.keepaliveSyncTimer !== null) {
      window.clearInterval(this.keepaliveSyncTimer);
      this.keepaliveSyncTimer = null;
    }
    if (this.joinResyncTimer !== null) {
      window.clearTimeout(this.joinResyncTimer);
      this.joinResyncTimer = null;
    }
    if (this.syncFallbackTimer !== null) {
      window.clearTimeout(this.syncFallbackTimer);
      this.syncFallbackTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.syncResendTimer !== null) {
      window.clearTimeout(this.syncResendTimer);
      this.syncResendTimer = null;
    }
  }

  private pruneStaleBroadcasts(): void {
    const now = Date.now();
    let changed = false;
    this.broadcastByUid.forEach((entry, uid) => {
      if (uid === this.selfUid) return;
      if (this.metasByUid.has(uid)) return;
      // Background browser tabs throttle timers to ~60s; allow 95s before pruning
      if (now - entry.lastSeenAt > 95000) {
        this.broadcastByUid.delete(uid);
        changed = true;
      }
    });
    if (changed) {
      this.emitSnapshot();
    }
  }

  private sendBroadcast(payload: PresenceBroadcastPayload): void {
    if (
      this.destroyed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN ||
      !this.joined
    ) {
      return;
    }
    this.ws.send(
      JSON.stringify({
        topic: this.topic,
        event: 'broadcast',
        payload: {
          type: 'broadcast',
          event: 'presence_signal',
          payload,
        },
        ref: this.nextRef(),
      })
    );
  }

  private sendTrack(): void {
    if (
      this.destroyed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN ||
      !this.joined
    ) {
      return;
    }
    this.ws.send(
      JSON.stringify({
        topic: this.topic,
        event: 'presence',
        payload: {
          type: 'presence',
          event: 'track',
          payload: {
            ...this.currentTrack,
            seq: this.localSeq,
            sessionId: this.sessionId,
            updatedAt: Date.now(),
          },
        },
        ref: this.nextRef(),
      })
    );
  }

  private sendTrackAndBroadcast(): void {
    this.localSeq += 1;
    this.sendBroadcast({
      kind: 'presence_sync',
      fromUid: this.selfUid,
      sessionId: this.sessionId,
      seq: this.localSeq,
      updatedAt: Date.now(),
      state: this.currentTrack,
    });
    this.sendTrack();
  }

  private normalizeMeta(uid: string, raw: RawPresenceMeta): LivePresenceState {
    const status: PresenceStatus =
      raw.status === 'online' ||
      raw.status === 'idle' ||
      raw.status === 'dnd' ||
      raw.status === 'offline'
        ? raw.status
        : 'online';

    const hubRole: HubRole | undefined =
      raw.hubRole === 'owner' ||
      raw.hubRole === 'manager' ||
      raw.hubRole === 'member'
        ? raw.hubRole
        : raw.isOwner
        ? 'owner'
        : undefined;

    const rawBot = raw.summonedBot;
    const validBotKind =
      rawBot &&
      typeof rawBot === 'object' &&
      (rawBot.botKind === 'lofi' ||
        rawBot.botKind === 'hiphop' ||
        rawBot.botKind === 'rock' ||
        rawBot.botKind === 'pop' ||
        rawBot.botKind === 'metal') &&
      typeof rawBot.serverId === 'string' &&
      typeof rawBot.channelId === 'string' &&
      rawBot.serverId &&
      rawBot.channelId
        ? {
            serverId: rawBot.serverId,
            channelId: rawBot.channelId,
            botKind: rawBot.botKind,
          }
        : null;

    return {
      uid: raw.uid || uid,
      activeVoiceServerId: raw.activeVoiceServerId ?? '',
      activeVoiceChannelId: raw.activeVoiceChannelId ?? '',
      isMuted: Boolean(raw.isMuted),
      isDeafened: Boolean(raw.isDeafened),
      isSharingScreen: Boolean(raw.isSharingScreen),
      status,
      isOwner: Boolean(raw.isOwner) || hubRole === 'owner',
      hubRole,
      avatarDecoration:
        typeof raw.avatarDecoration === 'string' && raw.avatarDecoration.trim()
          ? raw.avatarDecoration.trim()
          : null,
      summonedBot: validBotKind,
    };
  }

  private applyPresenceState(state: Record<string, RawPresenceBucket>): void {
    this.metasByUid.clear();
    Object.entries(state).forEach(([uid, bucket]) => {
      const metas = bucket.metas ?? [];
      if (metas.length === 0) return;
      const refMap = new Map<string, LivePresenceState>();
      metas.forEach((m, idx) => {
        const refKey = m.phx_ref ?? `meta-${idx}`;
        refMap.set(refKey, this.normalizeMeta(uid, m));
      });
      this.metasByUid.set(uid, refMap);
    });
  }

  private applyPresenceDiff(
    joins: Record<string, RawPresenceBucket>,
    leaves: Record<string, RawPresenceBucket>
  ): void {
    Object.entries(leaves).forEach(([uid, bucket]) => {
      const refMap = this.metasByUid.get(uid);
      if (refMap) {
        (bucket.metas ?? []).forEach((m) => {
          if (m.phx_ref) {
            refMap.delete(m.phx_ref);
          }
        });
        if (refMap.size === 0) {
          this.metasByUid.delete(uid);
          if (!joins[uid]?.metas?.length) {
            const existingBroadcast = this.broadcastByUid.get(uid);
            const leavingSessionIds = (bucket.metas ?? [])
              .map((m) => (typeof m.sessionId === 'string' ? m.sessionId : ''))
              .filter(Boolean);
            const matchesLeavingSession =
              existingBroadcast?.sessionId &&
              leavingSessionIds.includes(existingBroadcast.sessionId);
            const isBroadcastOld =
              existingBroadcast &&
              Date.now() - existingBroadcast.lastSeenAt > 15000;
            if (matchesLeavingSession || isBroadcastOld) {
              this.broadcastByUid.delete(uid);
            }
          }
        }
      }
    });

    Object.entries(joins).forEach(([uid, bucket]) => {
      const metas = bucket.metas ?? [];
      if (metas.length === 0) return;
      let refMap = this.metasByUid.get(uid);
      if (!refMap) {
        refMap = new Map<string, LivePresenceState>();
        this.metasByUid.set(uid, refMap);
      }
      metas.forEach((m, idx) => {
        const refKey = m.phx_ref ?? `join-${Date.now()}-${idx}`;
        const normalized = this.normalizeMeta(uid, m);
        refMap!.set(refKey, normalized);

        const incomingSeq = Number(m.seq ?? 0);
        const incomingSessionId =
          typeof m.sessionId === 'string' ? m.sessionId : '';
        const existingBroadcast = this.broadcastByUid.get(uid);
        if (
          !existingBroadcast ||
          (incomingSessionId !== '' &&
            existingBroadcast.sessionId !== incomingSessionId) ||
          incomingSeq >= existingBroadcast.seq
        ) {
          this.broadcastByUid.set(uid, {
            sessionId: incomingSessionId || existingBroadcast?.sessionId || '',
            seq: incomingSeq,
            lastSeenAt: Date.now(),
            state: normalized,
          });
        }
      });
    });
  }

  private emitSnapshot(): void {
    const snapshot: Record<string, LivePresenceState> = {};

    this.metasByUid.forEach((refMap, uid) => {
      const values = Array.from(refMap.values());
      if (values.length === 0) return;
      snapshot[uid] = values[values.length - 1];
    });

    this.broadcastByUid.forEach((entry, uid) => {
      snapshot[uid] = entry.state;
    });

    this.onSnapshot(snapshot, this.hasSynced);
  }

  public updateTrack(next: LivePresenceState): void {
    this.currentTrack = next;
    this.sendTrackAndBroadcast();

    if (this.syncResendTimer !== null) {
      window.clearTimeout(this.syncResendTimer);
    }
    this.syncResendTimer = window.setTimeout(() => {
      this.syncResendTimer = null;
      if (!this.destroyed && this.joined) {
        this.sendBroadcast({
          kind: 'presence_sync',
          fromUid: this.selfUid,
          sessionId: this.sessionId,
          seq: this.localSeq,
          updatedAt: Date.now(),
          state: this.currentTrack,
        });
      }
    }, 100);
  }

  public sendChatSignal(signal: ChatRealtimeSignal): void {
    this.sendBroadcast({
      kind: 'chat_signal',
      fromUid: this.selfUid,
      signal,
    });
  }

  public destroy(): void {
    if (this.destroyed) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.joined) {
      try {
        this.sendBroadcast({
          kind: 'presence_leave',
          fromUid: this.selfUid,
          sessionId: this.sessionId,
        });
        this.ws.send(
          JSON.stringify({
            topic: this.topic,
            event: 'presence',
            payload: { type: 'presence', event: 'untrack' },
            ref: this.nextRef(),
          })
        );
      } catch {
        // Ignore untrack error on close
      }
    }
    this.destroyed = true;
    this.unbindLifecycleListeners();
    this.clearTimers();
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
