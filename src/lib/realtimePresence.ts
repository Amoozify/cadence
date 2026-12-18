import {
  ChannelMessage,
  DirectMessage,
  HubRole,
  MessageReaction,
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
  updatedAt?: number;
  receivedAt?: number;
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
      kind: 'channel_message_delete';
      serverId: string;
      messageId: string;
    }
  | {
      kind: 'channel_message_reaction';
      serverId: string;
      messageId: string;
      reactions: MessageReaction[];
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
      kind: 'dm_message_delete';
      dmKey: string;
      fromUid: string;
      toUid: string;
      messageId: string;
    }
  | {
      kind: 'dm_message_reaction';
      dmKey: string;
      fromUid: string;
      toUid: string;
      messageId: string;
      actorUid: string;
      emojis: string[];
    }
  | {
      kind: 'profile_update';
      uid: string;
      displayName: string;
      username: string;
      avatar: string;
      banner: string;
      status: PresenceStatus;
      customStatus: string;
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
    }
  | {
      kind: 'friend_relation_update';
      relationId: string;
      fromUid: string;
      toUid: string;
      status: 'pending' | 'accepted' | 'blocked' | 'removed';
    }
  | {
      kind: 'server_update';
      serverId: string;
      action: 'upsert' | 'join' | 'leave' | 'hub_roles';
      server?: unknown;
      actorUid?: string;
    }
  | {
      kind: 'server_delete';
      serverId: string;
    }
  | {
      kind: 'dm_call_signal';
      callId: string;
      dmKey?: string;
      action: 'ring' | 'accept' | 'decline' | 'cancel' | 'end' | 'busy';
      fromUid: string;
      toUid: string;
      fromName?: string;
      fromUsername?: string;
      fromAvatar?: string;
      fromDecoration?: string | null;
      video: boolean;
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
      sessionId?: string;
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

function decodeTokenExp(token?: string): number | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '==='.slice((b64.length + 3) % 4);
    const parsed = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof parsed.exp === 'number' ? parsed.exp : null;
  } catch {
    return null;
  }
}

export class RealtimePresenceClient {
  private readonly topic = 'realtime:cadence_global_presence';
  private readonly dbTopic = 'realtime:cadence_members_postgres';
  private readonly selfUid: string;
  private readonly sessionId = `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  private readonly onSnapshot: (
    snapshot: Record<string, LivePresenceState>,
    synced: boolean
  ) => void;
  private readonly onChatSignal?: (signal: ChatRealtimeSignal) => void;
  private readonly onMemberDbChange?: (
    row: Record<string, unknown>,
    eventType: 'INSERT' | 'UPDATE' | 'DELETE'
  ) => void;
  private readonly onDbTableChange?: (
    table: string,
    eventType: 'INSERT' | 'UPDATE' | 'DELETE',
    row: Record<string, unknown>
  ) => void;
  private readonly onWakeUp?: () => void;

  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private joinRef: string | null = null;
  private dbJoinRef: string | null = null;
  private joined = false;
  private dbJoined = false;
  private hasSynced = false;
  private destroyed = false;
  private authJoinFailed = false;
  private lastSentAccessToken: string | null = null;
  private reconnectAttempts = 0;
  private lastTrackSentAt = 0;
  private refCounter = 1;
  private localSeq = 0;
  private heartbeatTimer: number | null = null;
  private keepaliveSyncTimer: number | null = null;
  private joinResyncTimer: number | null = null;
  private syncFallbackTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private dbRejoinTimer: number | null = null;
  private syncResendTimer: number | null = null;
  private postStateReconcileTimer: number | null = null;
  private disconnectCleanupTimer: number | null = null;
  private lifecycleBound = false;
  private pendingChatSignals: ChatRealtimeSignal[] = [];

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
    onMemberDbChange?: (
      row: Record<string, unknown>,
      eventType: 'INSERT' | 'UPDATE' | 'DELETE'
    ) => void;
    onDbTableChange?: (
      table: string,
      eventType: 'INSERT' | 'UPDATE' | 'DELETE',
      row: Record<string, unknown>
    ) => void;
    onWakeUp?: () => void;
  }) {
    this.selfUid = options.selfUid;
    this.currentTrack = {
      ...options.initialState,
      updatedAt: options.initialState.updatedAt ?? Date.now(),
    };
    this.onSnapshot = options.onSnapshot;
    this.onChatSignal = options.onChatSignal;
    this.onMemberDbChange = options.onMemberDbChange;
    this.onDbTableChange = options.onDbTableChange;
    this.onWakeUp = options.onWakeUp;
    this.bindBroadcastChannel();
    this.bindLifecycleListeners();
    this.connect();
  }

  private nextRef(): string {
    this.refCounter += 1;
    return String(this.refCounter);
  }

  private bindBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      const bc = new BroadcastChannel('voskchat_presence_v1');
      bc.onmessage = (evt: MessageEvent) => {
        if (this.destroyed || !evt.data) return;
        this.handleIncomingBroadcast(evt.data as PresenceBroadcastPayload);
      };
      this.bc = bc;
    } catch {
      this.bc = null;
    }
  }

  private postToBroadcastChannel(payload: PresenceBroadcastPayload): void {
    if (!this.bc || this.destroyed) return;
    try {
      this.bc.postMessage(payload);
    } catch {
      // Ignore closed channel errors
    }
  }

  private handleWakeUp = () => {
    if (this.destroyed) return;
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return;
    }
    this.onWakeUp?.();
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

  private sendDbJoinFrame(ws: WebSocket, accessToken?: string): void {
    if (
      this.destroyed ||
      this.ws !== ws ||
      ws.readyState !== WebSocket.OPEN ||
      (!this.onMemberDbChange && !this.onDbTableChange)
    ) {
      return;
    }
    const dbRef = this.nextRef();
    this.dbJoinRef = dbRef;
    this.dbJoined = false;
    ws.send(
      JSON.stringify({
        topic: this.dbTopic,
        event: 'phx_join',
        payload: {
          config: {
            postgres_changes: [
              { event: '*', schema: 'public', table: 'members' },
              { event: '*', schema: 'public', table: 'server_messages' },
              { event: '*', schema: 'public', table: 'dm_messages' },
              { event: '*', schema: 'public', table: 'friend_relations' },
              { event: '*', schema: 'public', table: 'servers' },
            ],
          },
          ...(accessToken ? { access_token: accessToken } : {}),
        },
        ref: dbRef,
      })
    );
  }

  private pushUpdatedAccessToken(accessToken?: string): void {
    if (
      !accessToken ||
      accessToken === this.lastSentAccessToken ||
      this.destroyed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN
    ) {
      return;
    }
    this.lastSentAccessToken = accessToken;
    if (this.joined && !this.authJoinFailed) {
      this.ws.send(
        JSON.stringify({
          topic: this.topic,
          event: 'access_token',
          payload: { access_token: accessToken },
          ref: this.nextRef(),
        })
      );
    }
    if (this.dbJoined) {
      this.ws.send(
        JSON.stringify({
          topic: this.dbTopic,
          event: 'access_token',
          payload: { access_token: accessToken },
          ref: this.nextRef(),
        })
      );
    }
  }

  private sendJoinFrame(ws: WebSocket, accessToken?: string): void {
    if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
      return;
    }
    const ref = this.nextRef();
    this.joinRef = ref;
    const presenceToken = this.authJoinFailed ? undefined : accessToken;
    if (accessToken) {
      this.lastSentAccessToken = accessToken;
    }

    ws.send(
      JSON.stringify({
        topic: this.topic,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: this.selfUid },
          },
          ...(presenceToken ? { access_token: presenceToken } : {}),
        },
        ref,
      })
    );

    this.sendDbJoinFrame(ws, accessToken);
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
    this.dbJoined = false;
    this.joinRef = null;
    this.dbJoinRef = null;

    ws.onopen = () => {
      if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }

      if (this.authJoinFailed) {
        // Previous join rejected the JWT; join presence anonymously so live voice/online sync never stalls
        this.sendJoinFrame(ws, undefined);
      } else {
        const cached = supabaseAuth.getSession();
        const cachedExp =
          typeof cached?.expires_at === 'number'
            ? cached.expires_at
            : decodeTokenExp(cached?.access_token);
        const nowSec = Math.floor(Date.now() / 1000);
        const hasValidCachedToken =
          Boolean(cached?.access_token) && (!cachedExp || cachedExp > nowSec + 30);

        if (hasValidCachedToken && cached?.access_token) {
          // Join immediately without async round-trip delay
          this.sendJoinFrame(ws, cached.access_token);
          void supabaseAuth.ensureFreshSession();
        } else {
          void supabaseAuth.ensureFreshSession().then((freshSession) => {
            if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
              return;
            }
            const freshExp =
              typeof freshSession?.expires_at === 'number'
                ? freshSession.expires_at
                : decodeTokenExp(freshSession?.access_token);
            const isFreshValid =
              Boolean(freshSession?.access_token) &&
              (!freshExp || freshExp > Math.floor(Date.now() / 1000) + 5);
            this.sendJoinFrame(
              ws,
              isFreshValid ? freshSession?.access_token : undefined
            );
          });
        }
      }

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
        void supabaseAuth.ensureFreshSession().then((fresh) => {
          this.pushUpdatedAccessToken(fresh?.access_token);
        });
        this.sendKeepalivePresence();
        this.pruneStaleBroadcasts();
      }, 12000);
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

        // Handle postgres_changes push for instant DB backup sync across all core tables
        if (msg.topic === this.dbTopic) {
          if (msg.event === 'phx_reply' && msg.ref === this.dbJoinRef) {
            if (msg.payload?.status === 'ok') {
              this.dbJoined = true;
            } else {
              this.dbJoined = false;
              if (this.dbRejoinTimer !== null) {
                window.clearTimeout(this.dbRejoinTimer);
              }
              this.dbRejoinTimer = window.setTimeout(() => {
                this.dbRejoinTimer = null;
                if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
                  return;
                }
                void supabaseAuth.refreshSession(true).then((fresh) => {
                  if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
                    return;
                  }
                  this.sendDbJoinFrame(ws, fresh?.access_token);
                });
              }, 3000);
            }
            return;
          }
          if (msg.event === 'postgres_changes' && msg.payload) {
            const data = (msg.payload.data ?? msg.payload) as {
              type?: string;
              table?: string;
              record?: Record<string, unknown>;
              old_record?: Record<string, unknown>;
            };
            const evType =
              data.type === 'INSERT' ||
              data.type === 'UPDATE' ||
              data.type === 'DELETE'
                ? data.type
                : null;
            const tableName = typeof data.table === 'string' ? data.table : '';
            const row =
              evType === 'DELETE' ? data.old_record : data.record;
            if (evType && row && typeof row === 'object') {
              if (!tableName || tableName === 'members') {
                this.onMemberDbChange?.(row, evType);
              }
              if (tableName) {
                this.onDbTableChange?.(tableName, evType, row);
              }
            }
          }
          return;
        }

        if (msg.topic !== this.topic) return;

        if (msg.event === 'phx_reply' && msg.ref === this.joinRef) {
          if (msg.payload?.status === 'ok') {
            this.authJoinFailed = false;
            this.reconnectAttempts = 0;
            if (this.disconnectCleanupTimer !== null) {
              window.clearTimeout(this.disconnectCleanupTimer);
              this.disconnectCleanupTimer = null;
            }
            if (!this.joined) {
              this.joined = true;
              this.sendTrackAndBroadcast();
              this.sendBroadcast({
                kind: 'presence_hello',
                fromUid: this.selfUid,
                sessionId: this.sessionId,
              });
              if (this.pendingChatSignals.length > 0) {
                const queued = this.pendingChatSignals.splice(0);
                queued.forEach((sig) => {
                  this.sendBroadcast({
                    kind: 'chat_signal',
                    fromUid: this.selfUid,
                    sessionId: this.sessionId,
                    signal: sig,
                  });
                });
              }
              this.onWakeUp?.();

              if (this.joinResyncTimer !== null) {
                window.clearTimeout(this.joinResyncTimer);
              }
              this.joinResyncTimer = window.setTimeout(() => {
                this.joinResyncTimer = null;
                if (this.destroyed || !this.joined) return;
                this.sendKeepalivePresence();
                this.sendBroadcast({
                  kind: 'presence_hello',
                  fromUid: this.selfUid,
                  sessionId: this.sessionId,
                });
              }, 220);

              if (this.syncFallbackTimer !== null) {
                window.clearTimeout(this.syncFallbackTimer);
              }
              this.syncFallbackTimer = window.setTimeout(() => {
                this.syncFallbackTimer = null;
                if (this.destroyed || !this.joined || this.hasSynced) return;
                this.hasSynced = true;
                this.emitSnapshot();
              }, 2200);
            }
          } else {
            // Token may be expired or invalid; force-refresh and fall back cleanly on next join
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

        if (msg.event === 'broadcast' && msg.payload) {
          const inner = (msg.payload.payload ??
            msg.payload) as PresenceBroadcastPayload;
          this.handleIncomingBroadcast(inner);
          return;
        }

        if (msg.event === 'presence_state' && msg.payload) {
          this.applyPresenceState(
            msg.payload as Record<string, RawPresenceBucket>
          );
          this.hasSynced = true;
          this.emitSnapshot();
          if (this.postStateReconcileTimer !== null) {
            window.clearTimeout(this.postStateReconcileTimer);
          }
          this.postStateReconcileTimer = window.setTimeout(() => {
            this.postStateReconcileTimer = null;
            if (this.destroyed || !this.joined) return;
            const now = Date.now();
            let pruned = false;
            this.broadcastByUid.forEach((entry, uid) => {
              if (uid === this.selfUid) return;
              if (!this.metasByUid.has(uid) && now - entry.lastSeenAt > 1600) {
                this.broadcastByUid.delete(uid);
                pruned = true;
              }
            });
            if (pruned) {
              this.emitSnapshot();
            }
          }, 1800);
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
        this.dbJoinRef = null;
        this.clearTimers();
        if (!this.destroyed) {
          if (this.disconnectCleanupTimer === null) {
            this.disconnectCleanupTimer = window.setTimeout(() => {
              this.disconnectCleanupTimer = null;
              if (this.destroyed || this.joined) return;
              let changed = false;
              this.metasByUid.forEach((_val, uid) => {
                if (uid !== this.selfUid) {
                  this.metasByUid.delete(uid);
                  changed = true;
                }
              });
              this.broadcastByUid.forEach((_val, uid) => {
                if (uid !== this.selfUid) {
                  this.broadcastByUid.delete(uid);
                  changed = true;
                }
              });
              if (changed) {
                this.emitSnapshot();
              }
            }, 20000);
          }
          const delay = Math.min(8000, 350 * 2 ** Math.min(4, this.reconnectAttempts));
          this.reconnectAttempts += 1;
          this.reconnectTimer = window.setTimeout(() => {
            this.connect();
          }, delay);
        }
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  private handleIncomingBroadcast(inner: PresenceBroadcastPayload): void {
    if (!inner || !inner.fromUid) return;
    // Allow BroadcastChannel / multi-tab messages from another session of selfUid; ignore echoes from this exact session
    if (inner.fromUid === this.selfUid) {
      if (inner.kind === 'chat_signal') {
        if (!inner.sessionId || inner.sessionId === this.sessionId) {
          return;
        }
      } else if ('sessionId' in inner && inner.sessionId === this.sessionId) {
        return;
      }
    }

    if (inner.kind === 'presence_hello') {
      if (inner.fromUid !== this.selfUid) {
        this.sendBroadcast({
          kind: 'presence_sync',
          fromUid: this.selfUid,
          sessionId: this.sessionId,
          seq: this.localSeq,
          updatedAt: this.currentTrack.updatedAt ?? Date.now(),
          state: this.currentTrack,
        });
        this.sendTrack();
      }
      return;
    }

    if (inner.kind === 'presence_sync' && inner.state) {
      const existing = this.broadcastByUid.get(inner.fromUid);
      const incomingSeq = Number(inner.seq ?? 0);
      const incomingUpdatedAt = Number(
        inner.updatedAt ?? inner.state.updatedAt ?? 0
      );
      const incomingSessionId =
        typeof inner.sessionId === 'string' ? inner.sessionId : '';
      const existingUpdatedAt = existing?.state.updatedAt ?? 0;

      const shouldAccept =
        !existing ||
        incomingUpdatedAt > existingUpdatedAt ||
        (incomingSessionId !== '' &&
          existing.sessionId !== incomingSessionId &&
          incomingUpdatedAt >= existingUpdatedAt - 500) ||
        (incomingSessionId === existing.sessionId &&
          incomingSeq >= existing.seq);

      if (shouldAccept) {
        const normalized = this.normalizeMeta(inner.fromUid, {
          ...inner.state,
          updatedAt: incomingUpdatedAt || Date.now(),
        });
        normalized.receivedAt = Date.now();
        this.broadcastByUid.set(inner.fromUid, {
          sessionId: incomingSessionId || existing?.sessionId || '',
          seq: incomingSeq,
          lastSeenAt: Date.now(),
          state: normalized,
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
    }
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
    if (this.dbRejoinTimer !== null) {
      window.clearTimeout(this.dbRejoinTimer);
      this.dbRejoinTimer = null;
    }
    if (this.syncResendTimer !== null) {
      window.clearTimeout(this.syncResendTimer);
      this.syncResendTimer = null;
    }
    if (this.postStateReconcileTimer !== null) {
      window.clearTimeout(this.postStateReconcileTimer);
      this.postStateReconcileTimer = null;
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
    this.postToBroadcastChannel(payload);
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
    const stamp = this.currentTrack.updatedAt ?? Date.now();
    this.lastTrackSentAt = Date.now();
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
            updatedAt: stamp,
          },
        },
        ref: this.nextRef(),
      })
    );
  }

  private sendKeepalivePresence(): void {
    this.localSeq += 1;
    const stamp = this.currentTrack.updatedAt ?? Date.now();
    this.sendBroadcast({
      kind: 'presence_sync',
      fromUid: this.selfUid,
      sessionId: this.sessionId,
      seq: this.localSeq,
      updatedAt: stamp,
      state: this.currentTrack,
    });
    if (Date.now() - this.lastTrackSentAt > 25000) {
      this.sendTrack();
    }
  }

  private sendTrackAndBroadcast(): void {
    this.localSeq += 1;
    const stamp = Math.max(Date.now(), this.currentTrack.updatedAt ?? 0);
    this.currentTrack = {
      ...this.currentTrack,
      updatedAt: stamp,
    };
    this.sendBroadcast({
      kind: 'presence_sync',
      fromUid: this.selfUid,
      sessionId: this.sessionId,
      seq: this.localSeq,
      updatedAt: stamp,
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

    const rawUpdated = Number(raw.updatedAt);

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
      updatedAt:
        Number.isFinite(rawUpdated) && rawUpdated > 0 ? rawUpdated : Date.now(),
      receivedAt: Date.now(),
    };
  }

  private applyPresenceState(state: Record<string, RawPresenceBucket>): void {
    this.metasByUid.clear();
    const now = Date.now();
    Object.entries(state).forEach(([uid, bucket]) => {
      const metas = bucket.metas ?? [];
      if (metas.length === 0) return;
      const refMap = new Map<string, LivePresenceState>();
      let newestMeta: LivePresenceState | null = null;
      let newestSessionId = '';
      let newestSeq = 0;

      metas.forEach((m, idx) => {
        const refKey = m.phx_ref ?? `meta-${idx}`;
        const normalized = this.normalizeMeta(uid, m);
        refMap.set(refKey, normalized);
        if (
          !newestMeta ||
          (normalized.updatedAt ?? 0) >= (newestMeta.updatedAt ?? 0)
        ) {
          newestMeta = normalized;
          newestSessionId = typeof m.sessionId === 'string' ? m.sessionId : '';
          newestSeq = Number(m.seq ?? 0);
        }
      });
      this.metasByUid.set(uid, refMap);

      // Reconcile broadcast cache with authoritative presence_state
      if (newestMeta) {
        const existingBroadcast = this.broadcastByUid.get(uid);
        const metaUpdatedAt = (newestMeta as LivePresenceState).updatedAt ?? 0;
        const broadcastUpdatedAt = existingBroadcast?.state.updatedAt ?? 0;
        if (!existingBroadcast || metaUpdatedAt >= broadcastUpdatedAt) {
          this.broadcastByUid.set(uid, {
            sessionId: newestSessionId || existingBroadcast?.sessionId || '',
            seq: newestSeq,
            lastSeenAt: now,
            state: newestMeta,
          });
        }
      }
    });

    // Prune stale broadcast entries that are no longer in presence_state
    this.broadcastByUid.forEach((entry, uid) => {
      if (uid === this.selfUid) return;
      if (!this.metasByUid.has(uid) && now - entry.lastSeenAt > 2000) {
        this.broadcastByUid.delete(uid);
      }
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
              Boolean(existingBroadcast?.sessionId) &&
              leavingSessionIds.includes(existingBroadcast!.sessionId);
            const isBroadcastOld =
              Boolean(existingBroadcast) &&
              Date.now() - existingBroadcast!.lastSeenAt > 1200;
            if (
              !existingBroadcast ||
              matchesLeavingSession ||
              leavingSessionIds.length === 0 ||
              isBroadcastOld
            ) {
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
        const incomingUpdatedAt = normalized.updatedAt ?? 0;
        const incomingSessionId =
          typeof m.sessionId === 'string' ? m.sessionId : '';
        const existingBroadcast = this.broadcastByUid.get(uid);
        const existingUpdatedAt = existingBroadcast?.state.updatedAt ?? 0;

        if (
          !existingBroadcast ||
          incomingUpdatedAt > existingUpdatedAt ||
          (incomingSessionId !== '' &&
            existingBroadcast.sessionId !== incomingSessionId &&
            incomingUpdatedAt >= existingUpdatedAt - 500) ||
          (incomingSessionId === existingBroadcast.sessionId &&
            incomingSeq >= existingBroadcast.seq)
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
      let newest = values[values.length - 1];
      for (const val of values) {
        if ((val.updatedAt ?? 0) >= (newest.updatedAt ?? 0)) {
          newest = val;
        }
      }
      snapshot[uid] = newest;
    });

    this.broadcastByUid.forEach((entry, uid) => {
      const metaEntry = snapshot[uid];
      if (!metaEntry) {
        snapshot[uid] = entry.state;
        return;
      }
      if ((entry.state.updatedAt ?? 0) >= (metaEntry.updatedAt ?? 0)) {
        snapshot[uid] = entry.state;
      }
    });

    this.onSnapshot(snapshot, this.hasSynced);
  }

  public updateTrack(next: LivePresenceState): void {
    const prevUpdatedAt = this.currentTrack.updatedAt ?? 0;
    const now = Date.now();
    this.currentTrack = {
      ...next,
      updatedAt: now > prevUpdatedAt ? now : prevUpdatedAt + 1,
    };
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
          updatedAt: this.currentTrack.updatedAt ?? Date.now(),
          state: this.currentTrack,
        });
      }
    }, 90);
  }

  public sendChatSignal(signal: ChatRealtimeSignal): void {
    const payload: PresenceBroadcastPayload = {
      kind: 'chat_signal',
      fromUid: this.selfUid,
      sessionId: this.sessionId,
      signal,
    };
    this.postToBroadcastChannel(payload);
    if (
      this.destroyed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN ||
      !this.joined
    ) {
      if (!this.destroyed) {
        this.pendingChatSignals.push(signal);
        if (this.pendingChatSignals.length > 50) {
          this.pendingChatSignals.shift();
        }
      }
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
    if (this.disconnectCleanupTimer !== null) {
      window.clearTimeout(this.disconnectCleanupTimer);
      this.disconnectCleanupTimer = null;
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // Ignore close error
      }
      this.bc = null;
    }
    if (this.ws) {
      const wsToClose = this.ws;
      this.ws = null;
      window.setTimeout(() => {
        try {
          wsToClose.close();
        } catch {
          // Ignore close error
        }
      }, 45);
    }
  }
}
