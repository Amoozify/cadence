import {
  ChannelMessage,
  DirectMessage,
  HubRole,
  PresenceStatus,
  UserVcoinGift,
} from '../types/voice';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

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
}

interface RawPresenceMeta extends Partial<LivePresenceState> {
  phx_ref?: string;
  seq?: number;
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
      botKind: 'lofi' | 'hiphop' | 'rock' | 'pop' | null;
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
      action: 'voice_state' | 'timeout' | 'kick' | 'ban';
      muted?: boolean;
      deafened?: boolean;
      timeoutUntil?: number;
    };

type PresenceBroadcastPayload =
  | {
      kind: 'presence_hello';
      fromUid: string;
    }
  | {
      kind: 'presence_sync';
      fromUid: string;
      seq: number;
      state: LivePresenceState;
    }
  | {
      kind: 'presence_leave';
      fromUid: string;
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
  private reconnectTimer: number | null = null;
  private syncResendTimer: number | null = null;

  private currentTrack: LivePresenceState;
  private metasByUid = new Map<string, Map<string, LivePresenceState>>();
  private broadcastByUid = new Map<
    string,
    { seq: number; state: LivePresenceState }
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
    this.connect();
  }

  private nextRef(): string {
    this.refCounter += 1;
    return String(this.refCounter);
  }

  private connect(): void {
    if (this.destroyed || typeof WebSocket === 'undefined') return;
    this.clearTimers();

    const ws = new WebSocket(getRealtimeWsUrl());
    this.ws = ws;
    this.joined = false;
    this.joinRef = null;

    ws.onopen = async () => {
      if (this.destroyed || this.ws !== ws) return;
      const session = await supabaseAuth.ensureFreshSession();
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
            ...(session?.access_token
              ? { access_token: session.access_token }
              : {}),
          },
          ref,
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
      }, 20000);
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

        if (
          msg.event === 'phx_reply' &&
          msg.payload?.status === 'ok' &&
          (!this.joined || msg.ref === this.joinRef)
        ) {
          if (!this.joined) {
            this.joined = true;
            this.sendTrackAndBroadcast();
            this.sendBroadcast({
              kind: 'presence_hello',
              fromUid: this.selfUid,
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
              seq: this.localSeq,
              state: this.currentTrack,
            });
            return;
          }

          if (inner.kind === 'presence_sync' && inner.state) {
            const existing = this.broadcastByUid.get(inner.fromUid);
            const incomingSeq = Number(inner.seq ?? 0);
            if (!existing || incomingSeq >= existing.seq) {
              this.broadcastByUid.set(inner.fromUid, {
                seq: incomingSeq,
                state: this.normalizeMeta(inner.fromUid, inner.state),
              });
              this.hasSynced = true;
              this.emitSnapshot();
            }
            return;
          }

          if (inner.kind === 'presence_leave') {
            this.broadcastByUid.delete(inner.fromUid);
            this.metasByUid.delete(inner.fromUid);
            this.hasSynced = true;
            this.emitSnapshot();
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
      if (this.ws === ws) {
        this.ws = null;
        this.joined = false;
        this.joinRef = null;
      }
      this.clearTimers();
      if (!this.destroyed) {
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 900);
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
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.syncResendTimer !== null) {
      window.clearTimeout(this.syncResendTimer);
      this.syncResendTimer = null;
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
      seq: this.localSeq,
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
      raw.hubRole === 'owner' || raw.hubRole === 'manager' || raw.hubRole === 'member'
        ? raw.hubRole
        : raw.isOwner
          ? 'owner'
          : undefined;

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
          // Only clear broadcast entry when user has no live join in the same diff frame
          if (!joins[uid]?.metas?.length) {
            this.broadcastByUid.delete(uid);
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
        const existingBroadcast = this.broadcastByUid.get(uid);
        if (existingBroadcast && incomingSeq >= existingBroadcast.seq) {
          this.broadcastByUid.set(uid, {
            seq: incomingSeq,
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
    // Redundant fast re-broadcast 120ms later in case socket join just completed
    this.syncResendTimer = window.setTimeout(() => {
      this.syncResendTimer = null;
      if (!this.destroyed && this.joined) {
        this.sendBroadcast({
          kind: 'presence_sync',
          fromUid: this.selfUid,
          seq: this.localSeq,
          state: this.currentTrack,
        });
      }
    }, 120);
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
