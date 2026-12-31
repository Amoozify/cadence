import {
  ChannelMessage,
  DirectMessage,
  HubRole,
  LiveGameActivity,
  LiveListeningActivity,
  MessageReaction,
  PresenceStatus,
  UserVcoinGift,
  VoskPlusTier,
} from '../types/voice';
import { supabaseAuth } from './supabase';
import {
  isSupabasePostgresChangesEnabled,
  isSupabaseRealtimeFallbackEnabled,
  resolveRealtimeEndpointOrder,
  type RealtimeTransport,
} from './realtimeConfig';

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
  aboutMe?: string;
  avatarDecoration?: string | null;
  profileTheme?: string | null;
  voskPlusTier?: VoskPlusTier | null;
  listeningActivity?: LiveListeningActivity | null;
  gameActivity?: LiveGameActivity | null;
  summonedBot?: LiveSummonedBotState | null;
  updatedAt?: number;
  receivedAt?: number;
}

interface RawPresenceMeta extends Partial<LivePresenceState> {
  phx_ref?: string;
  phx_ref_prev?: string;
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
      profileTheme?: string | null;
      status: PresenceStatus;
      customStatus: string;
      aboutMe?: string;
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
      kind: 'vosk_plus_update';
      uid: string;
      tier: VoskPlusTier | null;
      expiresAtMs: number;
    }
  | {
      kind: 'voice_moderation';
      serverId: string;
      targetUid: string;
      action:
        | 'voice_state'
        | 'soundboard_state'
        | 'disconnect'
        | 'move'
        | 'timeout'
        | 'kick'
        | 'ban';
      muted?: boolean;
      deafened?: boolean;
      soundboardMuted?: boolean;
      timeoutUntil?: number;
      targetChannelId?: string;
      actorName?: string;
    }
  | {
      kind: 'voice_soundboard_play';
      serverId: string;
      channelId: string;
      fromUid: string;
      fromName: string;
      padId: string;
      padName: string;
      padEmoji: string;
      sentAtMs: number;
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
    }
  | {
      kind: 'typing_indicator';
      scope: 'channel' | 'dm';
      serverId?: string;
      channelId?: string;
      toUid?: string;
      fromUid: string;
      fromName: string;
      typing: boolean;
    }
  | {
      kind: 'read_cursor_update';
      uid: string;
      channels: Record<string, number>;
      dms: Record<string, number>;
    }
  | {
      kind: 'pulse_drop_upsert';
      drop: Record<string, unknown>;
    }
  | {
      kind: 'pulse_drop_delete';
      dropId: string;
    }
  | {
      kind: 'pulse_moderation_update';
      verifiedHandles: string[];
      suspendedHandles: string[];
      clearedHandle?: string;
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
  private transport: RealtimeTransport = 'app-ws';
  private transportIndex = 0;
  private useSupabaseFallback = false;
  private nonSupabaseFailures = 0;
  private hasLoggedWsWarning = false;
  private reconnectAttempts = 0;
  private presenceRejoinAttempts = 0;
  private lastTrackSentAt = 0;
  private lastServerMessageAt = 0;
  private lastHeartbeatCheckAt = 0;
  private lastWakeUpRefreshAt = 0;
  private lastWakeHelloAt = 0;
  private refCounter = 1;
  private localSeq = 0;
  private heartbeatTimer: number | null = null;
  private heartbeatAckTimer: number | null = null;
  private wakeProbeTimer: number | null = null;
  private keepaliveSyncTimer: number | null = null;
  private joinResyncTimer: number | null = null;
  private syncFallbackTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private presenceRejoinTimer: number | null = null;
  private dbRejoinTimer: number | null = null;
  private trackTrailingTimer: number | null = null;
  private syncResendTimer: number | null = null;
  private syncResendLateTimer: number | null = null;
  private postStateReconcileTimer: number | null = null;
  private disconnectCleanupTimer: number | null = null;
  private pendingLeaveCleanupTimers = new Map<string, number>();
  private lifecycleBound = false;
  private pendingChatSignals: ChatRealtimeSignal[] = [];

  private currentTrack: LivePresenceState;
  private metasByUid = new Map<string, Map<string, LivePresenceState>>();
  private broadcastBySession = new Map<
    string,
    {
      uid: string;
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

  private triggerWakeUpRefresh(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastWakeUpRefreshAt < 5000) {
      return;
    }
    this.lastWakeUpRefreshAt = now;
    this.onWakeUp?.();
  }

  private handleWakeUp = () => {
    if (this.destroyed) return;
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    ) {
      return;
    }
    this.triggerWakeUpRefresh(false);
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      this.connect();
      return;
    }
    const now = Date.now();
    if (now - this.lastServerMessageAt > 8000) {
      try {
        ws.send(
          JSON.stringify({
            topic: 'phoenix',
            event: 'heartbeat',
            payload: {},
            ref: this.nextRef(),
          })
        );
        if (this.wakeProbeTimer !== null) {
          window.clearTimeout(this.wakeProbeTimer);
        }
        this.wakeProbeTimer = window.setTimeout(() => {
          this.wakeProbeTimer = null;
          if (this.destroyed || this.ws !== ws) return;
          if (Date.now() - this.lastServerMessageAt > 8000) {
            try {
              ws.close();
            } catch {
              // Ignore close error
            }
          }
        }, 2500);
      } catch {
        this.connect();
        return;
      }
    }
    if (this.joined) {
      if (now - this.lastWakeHelloAt >= 4000) {
        this.lastWakeHelloAt = now;
        this.sendKeepalivePresence();
        this.sendBroadcast({
          kind: 'presence_hello',
          fromUid: this.selfUid,
          sessionId: this.sessionId,
        });
      }
    } else if (this.presenceRejoinTimer === null && this.joinRef === null) {
      this.schedulePresenceTopicRejoin(ws, 150);
    }
    if (!this.dbJoined && this.dbJoinRef === null && this.dbRejoinTimer === null) {
      this.scheduleDbTopicRejoin(ws, 250);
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
      this.transport !== 'supabase' ||
      !isSupabasePostgresChangesEnabled() ||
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
      this.transport !== 'supabase' ||
      !accessToken ||
      this.destroyed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN
    ) {
      return;
    }
    const tokenChanged = accessToken !== this.lastSentAccessToken;
    this.lastSentAccessToken = accessToken;
    if (tokenChanged && this.joined && !this.authJoinFailed) {
      this.ws.send(
        JSON.stringify({
          topic: this.topic,
          event: 'access_token',
          payload: { access_token: accessToken },
          ref: this.nextRef(),
        })
      );
    }
    if (!isSupabasePostgresChangesEnabled()) {
      return;
    }
    if (!this.dbJoined && this.dbJoinRef === null) {
      this.sendDbJoinFrame(this.ws, accessToken);
    } else if (tokenChanged && this.dbJoined) {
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

  private schedulePresenceTopicRejoin(ws: WebSocket, minDelayMs = 400): void {
    if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
      return;
    }
    this.joined = false;
    this.joinRef = null;
    if (this.joinResyncTimer !== null) {
      window.clearTimeout(this.joinResyncTimer);
      this.joinResyncTimer = null;
    }
    if (this.syncFallbackTimer !== null) {
      window.clearTimeout(this.syncFallbackTimer);
      this.syncFallbackTimer = null;
    }
    if (this.trackTrailingTimer !== null) {
      window.clearTimeout(this.trackTrailingTimer);
      this.trackTrailingTimer = null;
    }
    if (this.presenceRejoinTimer !== null) {
      return;
    }
    const delay = Math.min(
      8000,
      Math.max(minDelayMs, 500 * 2 ** Math.min(4, this.presenceRejoinAttempts))
    );
    this.presenceRejoinAttempts += 1;
    this.presenceRejoinTimer = window.setTimeout(() => {
      this.presenceRejoinTimer = null;
      if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }
      const cached = supabaseAuth.getSession();
      const cachedExp =
        typeof cached?.expires_at === 'number'
          ? cached.expires_at
          : decodeTokenExp(cached?.access_token);
      const hasValidCachedToken =
        Boolean(cached?.access_token) &&
        (!cachedExp || cachedExp > Math.floor(Date.now() / 1000) + 15);
      this.sendJoinFrame(
        ws,
        hasValidCachedToken ? cached?.access_token : undefined,
        false
      );
    }, delay);
  }

  private scheduleDbTopicRejoin(ws: WebSocket, delayMs = 2000): void {
    if (
      this.transport !== 'supabase' ||
      !isSupabasePostgresChangesEnabled() ||
      this.destroyed ||
      this.ws !== ws ||
      ws.readyState !== WebSocket.OPEN ||
      (!this.onMemberDbChange && !this.onDbTableChange)
    ) {
      return;
    }
    this.dbJoined = false;
    this.dbJoinRef = null;
    if (this.dbRejoinTimer !== null) {
      return;
    }
    this.dbRejoinTimer = window.setTimeout(() => {
      this.dbRejoinTimer = null;
      if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }
      void supabaseAuth.ensureFreshSession().then((fresh) => {
        if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
          return;
        }
        this.sendDbJoinFrame(ws, fresh?.access_token);
      });
    }, delayMs);
  }

  private sendJoinFrame(
    ws: WebSocket,
    accessToken?: string,
    joinDb = true
  ): void {
    if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
      return;
    }
    const ref = this.nextRef();
    this.joinRef = ref;
    this.joined = false;
    const presenceToken =
      this.transport === 'supabase' && !this.authJoinFailed
        ? accessToken
        : undefined;
    if (presenceToken) {
      this.lastSentAccessToken = presenceToken;
    }

    ws.send(
      JSON.stringify({
        topic: this.topic,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { enabled: true, key: this.selfUid },
          },
          ...(presenceToken ? { access_token: presenceToken } : {}),
        },
        ref,
      })
    );

    if (
      joinDb &&
      this.transport === 'supabase' &&
      isSupabasePostgresChangesEnabled() &&
      accessToken &&
      !this.dbJoined &&
      this.dbJoinRef === null
    ) {
      this.sendDbJoinFrame(ws, accessToken);
    }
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

    const endpoints = resolveRealtimeEndpointOrder('global');
    const safeIdx = this.useSupabaseFallback
      ? endpoints.length - 1
      : this.transportIndex % Math.max(1, endpoints.length);
    const endpoint = endpoints[safeIdx] ?? endpoints[0];
    this.transport = endpoint.transport;
    const ws = new WebSocket(endpoint.url);
    this.ws = ws;
    this.joined = false;
    this.dbJoined = false;
    this.joinRef = null;
    this.dbJoinRef = null;

    ws.onopen = () => {
      if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }
      const now = Date.now();
      this.lastServerMessageAt = now;
      this.lastHeartbeatCheckAt = now;

      if (this.transport !== 'supabase') {
        this.sendJoinFrame(ws, undefined, false);
      } else if (this.authJoinFailed) {
        // Previous join rejected the JWT; join presence anonymously so live voice/online sync never stalls
        this.sendJoinFrame(ws, undefined);
      } else {
        const cached = supabaseAuth.getSession();
        const cachedExp =
          typeof cached?.expires_at === 'number'
            ? cached.expires_at
            : decodeTokenExp(cached?.access_token);
        const nowSec = Math.floor(now / 1000);
        const hasValidCachedToken =
          Boolean(cached?.access_token) && (!cachedExp || cachedExp > nowSec + 30);

        if (hasValidCachedToken && cached?.access_token) {
          // Join immediately without async round-trip delay
          this.sendJoinFrame(ws, cached.access_token);
          void supabaseAuth.ensureFreshSession();
        } else {
          // Join global presence immediately without waiting on HTTP token refresh,
          // then refresh token in parallel for postgres_changes & access_token update.
          this.sendJoinFrame(ws, undefined);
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
            if (isFreshValid && freshSession?.access_token) {
              this.pushUpdatedAccessToken(freshSession.access_token);
            } else if (!this.dbJoined && this.dbJoinRef === null) {
              this.sendDbJoinFrame(ws, undefined);
            }
          });
        }
      }

      this.heartbeatTimer = window.setInterval(() => {
        if (this.destroyed || this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
          return;
        }
        const tickNow = Date.now();
        const tickDelta = tickNow - this.lastHeartbeatCheckAt;
        this.lastHeartbeatCheckAt = tickNow;
        // Only pre-close if timers were running normally (not throttled in a background tab)
        if (tickDelta <= 36000 && tickNow - this.lastServerMessageAt > 58000) {
          try {
            ws.close();
          } catch {
            // Ignore dead socket close
          }
          return;
        }
        const hbSentAt = tickNow;
        try {
          ws.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: this.nextRef(),
            })
          );
          if (this.heartbeatAckTimer !== null) {
            window.clearTimeout(this.heartbeatAckTimer);
          }
          this.heartbeatAckTimer = window.setTimeout(() => {
            this.heartbeatAckTimer = null;
            if (this.destroyed || this.ws !== ws) return;
            if (this.lastServerMessageAt < hbSentAt) {
              try {
                ws.close();
              } catch {
                // Force reconnect on half-open silent socket
              }
            }
          }, 8000);
        } catch {
          try {
            ws.close();
          } catch {
            // Ignore close error
          }
        }
      }, 25000);

      this.keepaliveSyncTimer = window.setInterval(() => {
        if (
          this.destroyed ||
          this.ws !== ws ||
          ws.readyState !== WebSocket.OPEN ||
          !this.joined
        ) {
          return;
        }
        if (this.transport === 'supabase') {
          void supabaseAuth.ensureFreshSession().then((fresh) => {
            this.pushUpdatedAccessToken(fresh?.access_token);
          });
        }
        this.sendKeepalivePresence();
        this.pruneStaleBroadcasts();
      }, 30000);
    };

    ws.onmessage = (evt) => {
      if (this.destroyed || this.ws !== ws) return;
      this.lastServerMessageAt = Date.now();
      if (this.heartbeatAckTimer !== null) {
        window.clearTimeout(this.heartbeatAckTimer);
        this.heartbeatAckTimer = null;
      }
      if (this.wakeProbeTimer !== null) {
        window.clearTimeout(this.wakeProbeTimer);
        this.wakeProbeTimer = null;
      }
      try {
        const msg = JSON.parse(String(evt.data)) as {
          topic?: string;
          event?: string;
          ref?: string;
          payload?: Record<string, unknown>;
        };

        // Handle postgres_changes push for instant DB backup sync across all core tables
        if (msg.topic === this.dbTopic) {
          if (
            msg.event === 'phx_close' ||
            msg.event === 'phx_error' ||
            (msg.event === 'system' && msg.payload?.status === 'error')
          ) {
            this.scheduleDbTopicRejoin(ws, 1800);
            return;
          }
          if (msg.event === 'phx_reply' && msg.ref === this.dbJoinRef) {
            if (msg.payload?.status === 'ok') {
              this.dbJoined = true;
              this.triggerWakeUpRefresh(false);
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

        if (
          msg.event === 'phx_close' ||
          msg.event === 'phx_error' ||
          (msg.event === 'system' && msg.payload?.status === 'error')
        ) {
          const errMsg =
            typeof msg.payload?.message === 'string'
              ? msg.payload.message.toLowerCase()
              : '';
          const minDelay = errMsg.includes('rate limit') ? 1600 : 450;
          this.schedulePresenceTopicRejoin(ws, minDelay);
          return;
        }

        if (msg.event === 'phx_reply' && msg.ref === this.joinRef) {
          if (msg.payload?.status === 'ok') {
            this.authJoinFailed = false;
            this.nonSupabaseFailures = 0;
            this.reconnectAttempts = 0;
            this.presenceRejoinAttempts = 0;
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
              this.triggerWakeUpRefresh(false);

              if (this.joinResyncTimer !== null) {
                window.clearTimeout(this.joinResyncTimer);
              }
              this.joinResyncTimer = window.setTimeout(() => {
                this.joinResyncTimer = null;
                if (this.destroyed || !this.joined) return;
                this.sendBroadcast({
                  kind: 'presence_sync',
                  fromUid: this.selfUid,
                  sessionId: this.sessionId,
                  seq: this.localSeq,
                  updatedAt: this.currentTrack.updatedAt ?? Date.now(),
                  state: this.currentTrack,
                });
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
              }, 450);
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
            this.broadcastBySession.forEach((entry, sKey) => {
              if (entry.uid === this.selfUid) return;
              if (!this.metasByUid.has(entry.uid) && now - entry.lastSeenAt > 8000) {
                this.broadcastBySession.delete(sKey);
                pruned = true;
              }
            });
            if (pruned) {
              this.emitSnapshot();
            }
          }, 2500);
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
        const wasJoined = this.joined;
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
              this.broadcastBySession.forEach((entry, sKey) => {
                if (entry.uid !== this.selfUid) {
                  this.broadcastBySession.delete(sKey);
                  changed = true;
                }
              });
              if (changed) {
                this.emitSnapshot();
              }
            }, 20000);
          }
          const endpoints = resolveRealtimeEndpointOrder('global');
          const nonSupabaseCount = endpoints.filter(
            (e) => e.transport !== 'supabase'
          ).length;
          if (!wasJoined && this.transport !== 'supabase' && !this.useSupabaseFallback) {
            this.nonSupabaseFailures += 1;
            if (nonSupabaseCount > 1) {
              this.transportIndex = (this.transportIndex + 1) % nonSupabaseCount;
            }
            if (this.nonSupabaseFailures === 2 && !this.hasLoggedWsWarning) {
              this.hasLoggedWsWarning = true;
              console.warn(
                `[Realtime] Failed to connect via "${this.transport}" WebSocket — cycling fallback transports.`
              );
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
              : Math.min(8000, 350 * 2 ** Math.min(4, this.reconnectAttempts));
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
        this.scheduleTrack(false);
      }
      return;
    }

    if (inner.kind === 'presence_sync' && inner.state) {
      const incomingSessionId =
        typeof inner.sessionId === 'string' && inner.sessionId
          ? inner.sessionId
          : 'default';
      const sKey = `${inner.fromUid}::${incomingSessionId}`;
      const existing = this.broadcastBySession.get(sKey);
      const incomingSeq = Number(inner.seq ?? 0);
      const incomingUpdatedAt = Number(
        inner.updatedAt ?? inner.state.updatedAt ?? 0
      );
      const existingUpdatedAt = existing?.state.updatedAt ?? 0;

      const shouldAccept =
        !existing ||
        incomingUpdatedAt > existingUpdatedAt ||
        (incomingUpdatedAt === existingUpdatedAt && incomingSeq > existing.seq);

      if (shouldAccept) {
        const normalized = this.normalizeMeta(inner.fromUid, {
          ...inner.state,
          updatedAt: incomingUpdatedAt || Date.now(),
        });
        normalized.receivedAt = Date.now();
        this.broadcastBySession.set(sKey, {
          uid: inner.fromUid,
          sessionId: incomingSessionId,
          seq: incomingSeq,
          lastSeenAt: Date.now(),
          state: normalized,
        });
        // Keep matching session (or single-tab) metasByUid entries fresh so mute/unmute/deafen/leave
        // never get shadowed by older zombie phx_ref entries from the same session
        const refMap = this.metasByUid.get(inner.fromUid);
        if (refMap) {
          let replaced = false;
          refMap.forEach((val, key) => {
            const valSid = (val as LivePresenceState & { sessionId?: string }).sessionId;
            if (
              valSid &&
              valSid === incomingSessionId &&
              (normalized.updatedAt ?? 0) >= (val.updatedAt ?? 0)
            ) {
              refMap.set(key, {
                ...normalized,
                ...(incomingSessionId !== 'default' ? { sessionId: incomingSessionId } : {}),
              } as LivePresenceState);
              replaced = true;
            }
          });
          if (!replaced && refMap.size === 1) {
            const [onlyKey, onlyVal] = refMap.entries().next().value as [
              string,
              LivePresenceState
            ];
            if ((normalized.updatedAt ?? 0) >= (onlyVal.updatedAt ?? 0)) {
              refMap.set(onlyKey, {
                ...normalized,
                ...(incomingSessionId !== 'default' ? { sessionId: incomingSessionId } : {}),
              } as LivePresenceState);
            }
          }
        }
        this.hasSynced = true;
        this.emitSnapshot();
      }
      return;
    }

    if (inner.kind === 'presence_leave') {
      const incomingSessionId =
        typeof inner.sessionId === 'string' ? inner.sessionId : '';
      if (incomingSessionId) {
        this.broadcastBySession.delete(`${inner.fromUid}::${incomingSessionId}`);
        const remainingForUid = Array.from(this.broadcastBySession.values()).some(
          (e) => e.uid === inner.fromUid
        );
        if (!remainingForUid) {
          this.metasByUid.delete(inner.fromUid);
        }
      } else {
        this.broadcastBySession.forEach((entry, sKey) => {
          if (entry.uid === inner.fromUid) {
            this.broadcastBySession.delete(sKey);
          }
        });
        this.metasByUid.delete(inner.fromUid);
      }
      this.hasSynced = true;
      this.emitSnapshot();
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
    if (this.heartbeatAckTimer !== null) {
      window.clearTimeout(this.heartbeatAckTimer);
      this.heartbeatAckTimer = null;
    }
    if (this.wakeProbeTimer !== null) {
      window.clearTimeout(this.wakeProbeTimer);
      this.wakeProbeTimer = null;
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
    if (this.presenceRejoinTimer !== null) {
      window.clearTimeout(this.presenceRejoinTimer);
      this.presenceRejoinTimer = null;
    }
    if (this.dbRejoinTimer !== null) {
      window.clearTimeout(this.dbRejoinTimer);
      this.dbRejoinTimer = null;
    }
    if (this.trackTrailingTimer !== null) {
      window.clearTimeout(this.trackTrailingTimer);
      this.trackTrailingTimer = null;
    }
    if (this.syncResendTimer !== null) {
      window.clearTimeout(this.syncResendTimer);
      this.syncResendTimer = null;
    }
    if (this.syncResendLateTimer !== null) {
      window.clearTimeout(this.syncResendLateTimer);
      this.syncResendLateTimer = null;
    }
    if (this.postStateReconcileTimer !== null) {
      window.clearTimeout(this.postStateReconcileTimer);
      this.postStateReconcileTimer = null;
    }
    this.pendingLeaveCleanupTimers.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    this.pendingLeaveCleanupTimers.clear();
  }

  private pruneStaleBroadcasts(): void {
    const now = Date.now();
    let changed = false;
    this.broadcastBySession.forEach((entry, sKey) => {
      if (entry.uid === this.selfUid) return;
      if (!this.metasByUid.has(entry.uid)) {
        // User has no active Phoenix Presence session; prune any leftover broadcast promptly
        if (now - entry.lastSeenAt > 12000) {
          this.broadcastBySession.delete(sKey);
          changed = true;
        }
        return;
      }
      if (now - entry.lastSeenAt < 45000) return;
      // Background browser tabs throttle timers to ~60s; allow 95s before pruning active sessions
      if (now - entry.lastSeenAt > 95000) {
        this.broadcastBySession.delete(sKey);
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
    try {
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
    } catch {
      // Ignore transient WebSocket send error
    }
  }

  private sendTrackNow(): void {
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
    try {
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
    } catch {
      // Ignore transient WebSocket send error
    }
  }

  private scheduleTrack(immediateIfAllowed = true): void {
    if (
      this.destroyed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN ||
      !this.joined
    ) {
      return;
    }
    const TRACK_MIN_INTERVAL_MS = 150;
    const elapsed = Date.now() - this.lastTrackSentAt;
    if (immediateIfAllowed && elapsed >= TRACK_MIN_INTERVAL_MS) {
      if (this.trackTrailingTimer !== null) {
        window.clearTimeout(this.trackTrailingTimer);
        this.trackTrailingTimer = null;
      }
      this.sendTrackNow();
      return;
    }
    if (this.trackTrailingTimer === null) {
      const waitMs = Math.max(80, TRACK_MIN_INTERVAL_MS - elapsed);
      this.trackTrailingTimer = window.setTimeout(() => {
        this.trackTrailingTimer = null;
        if (
          !this.destroyed &&
          this.ws &&
          this.ws.readyState === WebSocket.OPEN &&
          this.joined
        ) {
          this.sendTrackNow();
        }
      }, waitMs);
    }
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
      this.scheduleTrack(true);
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
    this.scheduleTrack(true);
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

    const voskPlusTier: VoskPlusTier | null =
      raw.voskPlusTier === 'basic' || raw.voskPlusTier === 'plus'
        ? raw.voskPlusTier
        : null;

    const rawUpdated = Number(raw.updatedAt);

    let normalizedListening: LiveListeningActivity | null = null;
    if (
      raw.listeningActivity &&
      typeof raw.listeningActivity === 'object' &&
      typeof raw.listeningActivity.title === 'string' &&
      raw.listeningActivity.title.trim()
    ) {
      const la = raw.listeningActivity;
      const art =
        typeof la.artworkUrl === 'string' &&
        la.artworkUrl.trim() &&
        !/^data:/i.test(la.artworkUrl.trim())
          ? la.artworkUrl.trim().slice(0, 600)
          : undefined;
      normalizedListening = {
        trackId:
          typeof la.trackId === 'string' && la.trackId.trim()
            ? la.trackId.trim().slice(0, 120)
            : la.title.trim().slice(0, 120),
        title: la.title.trim().slice(0, 120),
        artist:
          typeof la.artist === 'string' ? la.artist.trim().slice(0, 100) : '',
        artworkUrl: art,
        isPlaying: Boolean(la.isPlaying),
        isLive: Boolean(la.isLive),
        durationSec:
          Number.isFinite(Number(la.durationSec)) && Number(la.durationSec) > 0
            ? Number(la.durationSec)
            : 0,
        positionSec:
          Number.isFinite(Number(la.positionSec)) && Number(la.positionSec) >= 0
            ? Number(la.positionSec)
            : 0,
        syncedAtMs:
          Number.isFinite(Number(la.syncedAtMs)) && Number(la.syncedAtMs) > 0
            ? Number(la.syncedAtMs)
            : Date.now(),
      };
    }

    let normalizedGame: LiveGameActivity | null = null;
    if (
      raw.gameActivity &&
      typeof raw.gameActivity === 'object' &&
      typeof raw.gameActivity.name === 'string' &&
      raw.gameActivity.name.trim()
    ) {
      const ga = raw.gameActivity;
      normalizedGame = {
        name: ga.name.trim().slice(0, 64),
        exeName:
          typeof ga.exeName === 'string' && ga.exeName.trim()
            ? ga.exeName.trim().slice(0, 80)
            : undefined,
        coverUrl:
          typeof ga.coverUrl === 'string' && /^https:\/\//i.test(ga.coverUrl.trim())
            ? ga.coverUrl.trim().slice(0, 500)
            : undefined,
        startedAtMs:
          Number.isFinite(Number(ga.startedAtMs)) && Number(ga.startedAtMs) > 0
            ? Number(ga.startedAtMs)
            : Date.now(),
        platform:
          typeof ga.platform === 'string' && ga.platform.trim()
            ? ga.platform.trim().slice(0, 20)
            : undefined,
        source: ga.source === 'manual' ? 'manual' : 'desktop',
      };
    }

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
      aboutMe:
        typeof raw.aboutMe === 'string'
          ? raw.aboutMe.trim().slice(0, 220)
          : undefined,
      avatarDecoration:
        typeof raw.avatarDecoration === 'string' && raw.avatarDecoration.trim()
          ? raw.avatarDecoration.trim()
          : null,
      profileTheme:
        typeof raw.profileTheme === 'string' && raw.profileTheme.trim()
          ? raw.profileTheme.trim()
          : null,
      voskPlusTier,
      listeningActivity: normalizedListening,
      gameActivity: normalizedGame,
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
      const pendingLeaveTimer = this.pendingLeaveCleanupTimers.get(uid);
      if (pendingLeaveTimer !== undefined) {
        window.clearTimeout(pendingLeaveTimer);
        this.pendingLeaveCleanupTimers.delete(uid);
      }
      const refMap = new Map<string, LivePresenceState>();
      const bestKeyBySessionId = new Map<string, { refKey: string; updatedAt: number; seq: number }>();

      metas.forEach((m, idx) => {
        const refKey = m.phx_ref ?? `meta-${idx}`;
        const normalized = this.normalizeMeta(uid, m);
        const sId =
          typeof m.sessionId === 'string' && m.sessionId
            ? m.sessionId
            : `meta-${refKey}`;
        const tagged = {
          ...normalized,
          sessionId: sId,
        } as LivePresenceState;
        const sKey = `${uid}::${sId}`;
        const existingBroadcast = this.broadcastBySession.get(sKey);
        const metaUpdatedAt = normalized.updatedAt ?? 0;
        const broadcastUpdatedAt = existingBroadcast?.state.updatedAt ?? 0;
        const incomingSeq = Number(m.seq ?? 0);
        const isNewer =
          !existingBroadcast ||
          metaUpdatedAt > broadcastUpdatedAt ||
          (metaUpdatedAt === broadcastUpdatedAt &&
            incomingSeq > existingBroadcast.seq);
        const chosen = isNewer
          ? tagged
          : ({ ...existingBroadcast!.state, sessionId: sId } as LivePresenceState);
        const chosenUpdatedAt = chosen.updatedAt ?? 0;
        const chosenSeq = isNewer ? incomingSeq : existingBroadcast!.seq;
        if (isNewer) {
          this.broadcastBySession.set(sKey, {
            uid,
            sessionId: sId,
            seq: incomingSeq,
            lastSeenAt: now,
            state: tagged,
          });
        }
        // Deduplicate stale zombie phx_ref metas from the exact same sessionId
        const prevForSid = bestKeyBySessionId.get(sId);
        if (
          !prevForSid ||
          chosenUpdatedAt > prevForSid.updatedAt ||
          (chosenUpdatedAt === prevForSid.updatedAt && chosenSeq >= prevForSid.seq)
        ) {
          if (prevForSid) {
            refMap.delete(prevForSid.refKey);
          }
          bestKeyBySessionId.set(sId, {
            refKey,
            updatedAt: chosenUpdatedAt,
            seq: chosenSeq,
          });
          refMap.set(refKey, chosen);
        }
      });
      this.metasByUid.set(uid, refMap);
    });

    // Prune stale broadcast entries whose uid is no longer in presence_state
    this.broadcastBySession.forEach((entry, sKey) => {
      if (entry.uid === this.selfUid) return;
      if (!this.metasByUid.has(entry.uid) && now - entry.lastSeenAt > 8000) {
        this.broadcastBySession.delete(sKey);
      }
    });
  }

  private applyPresenceDiff(
    joins: Record<string, RawPresenceBucket>,
    leaves: Record<string, RawPresenceBucket>
  ): void {
    const now = Date.now();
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
        }
      }
      (bucket.metas ?? []).forEach((m) => {
        if (m.phx_ref) {
          this.broadcastBySession.delete(`${uid}::meta-${m.phx_ref}`);
        }
      });

      if (!joins[uid]?.metas?.length) {
        const hasRemainingMeta = Boolean(refMap && refMap.size > 0);
        if (!hasRemainingMeta) {
          const leaveAt = now;
          this.broadcastBySession.forEach((entry, sKey) => {
            if (entry.uid === uid && now - entry.lastSeenAt > 3000) {
              this.broadcastBySession.delete(sKey);
            }
          });
          const prevTimer = this.pendingLeaveCleanupTimers.get(uid);
          if (prevTimer !== undefined) {
            window.clearTimeout(prevTimer);
          }
          const timerId = window.setTimeout(() => {
            this.pendingLeaveCleanupTimers.delete(uid);
            if (this.destroyed || this.metasByUid.has(uid)) return;
            const checkNow = Date.now();
            let removed = false;
            this.broadcastBySession.forEach((entry, sKey) => {
              if (
                entry.uid === uid &&
                entry.lastSeenAt <= leaveAt &&
                checkNow - entry.lastSeenAt > 2000
              ) {
                this.broadcastBySession.delete(sKey);
                removed = true;
              }
            });
            if (removed) {
              this.emitSnapshot();
            }
          }, 2200);
          this.pendingLeaveCleanupTimers.set(uid, timerId);
        }
      }
    });

    Object.entries(joins).forEach(([uid, bucket]) => {
      const metas = bucket.metas ?? [];
      if (metas.length === 0) return;
      const pendingLeaveTimer = this.pendingLeaveCleanupTimers.get(uid);
      if (pendingLeaveTimer !== undefined) {
        window.clearTimeout(pendingLeaveTimer);
        this.pendingLeaveCleanupTimers.delete(uid);
      }
      let refMap = this.metasByUid.get(uid);
      if (!refMap) {
        refMap = new Map<string, LivePresenceState>();
        this.metasByUid.set(uid, refMap);
      }
      metas.forEach((m, idx) => {
        if (typeof m.phx_ref_prev === 'string' && m.phx_ref_prev) {
          refMap!.delete(m.phx_ref_prev);
          this.broadcastBySession.delete(`${uid}::meta-${m.phx_ref_prev}`);
        }
        const refKey = m.phx_ref ?? `join-${Date.now()}-${idx}`;
        const normalized = this.normalizeMeta(uid, m);

        const incomingSeq = Number(m.seq ?? 0);
        const incomingUpdatedAt = normalized.updatedAt ?? 0;
        const incomingSessionId =
          typeof m.sessionId === 'string' && m.sessionId
            ? m.sessionId
            : `meta-${refKey}`;
        const tagged = {
          ...normalized,
          sessionId: incomingSessionId,
        } as LivePresenceState;
        const sKey = `${uid}::${incomingSessionId}`;
        const existingBroadcast = this.broadcastBySession.get(sKey);
        const existingUpdatedAt = existingBroadcast?.state.updatedAt ?? 0;

        // Replace any stale meta entries from the exact same sessionId
        refMap!.forEach((val, oldKey) => {
          if (oldKey === refKey) return;
          const oldSid = (val as LivePresenceState & { sessionId?: string }).sessionId;
          if (oldSid && oldSid === incomingSessionId && incomingUpdatedAt >= (val.updatedAt ?? 0)) {
            refMap!.delete(oldKey);
          }
        });

        const isNewer =
          !existingBroadcast ||
          incomingUpdatedAt > existingUpdatedAt ||
          (incomingUpdatedAt === existingUpdatedAt &&
            incomingSeq > existingBroadcast.seq);
        if (isNewer) {
          refMap!.set(refKey, tagged);
          this.broadcastBySession.set(sKey, {
            uid,
            sessionId: incomingSessionId,
            seq: incomingSeq,
            lastSeenAt: Date.now(),
            state: tagged,
          });
        } else if (existingBroadcast) {
          refMap!.set(refKey, {
            ...existingBroadcast.state,
            sessionId: incomingSessionId,
          } as LivePresenceState);
        }
      });
    });
  }

  private pickBestPresenceState(
    candidates: LivePresenceState[]
  ): LivePresenceState | null {
    if (candidates.length === 0) return null;

    // First collapse to the single freshest state per sessionId so older zombie metas
    // from the same tab can never override a leave-voice or channel-switch update.
    const latestBySession = new Map<string, LivePresenceState>();
    candidates.forEach((cand, idx) => {
      const sid =
        (cand as LivePresenceState & { sessionId?: string }).sessionId ||
        `anon-${idx}`;
      const prev = latestBySession.get(sid);
      if (!prev || (cand.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
        latestBySession.set(sid, cand);
      }
    });

    const perSession = Array.from(latestBySession.values());
    let newestOverall = perSession[0];
    for (const val of perSession) {
      if ((val.updatedAt ?? 0) >= (newestOverall.updatedAt ?? 0)) {
        newestOverall = val;
      }
    }
    const newestUpdatedAt = newestOverall.updatedAt ?? 0;

    // Only prioritize a voice session over a non-voice session when the voice session is
    // still fresh (within 90s of the user's newest update), preventing ancient ghost sessions
    // from locking a user in a voice channel after they disconnected.
    const freshVoiceCandidates = perSession.filter(
      (s) =>
        Boolean(s.activeVoiceServerId && s.activeVoiceChannelId) &&
        newestUpdatedAt - (s.updatedAt ?? 0) < 90_000
    );
    const pool = freshVoiceCandidates.length > 0 ? freshVoiceCandidates : perSession;
    let best = pool[pool.length - 1];
    for (const val of pool) {
      if ((val.updatedAt ?? 0) >= (best.updatedAt ?? 0)) {
        best = val;
      }
    }
    return best;
  }

  private emitSnapshot(): void {
    const candidatesByUid = new Map<string, LivePresenceState[]>();

    this.metasByUid.forEach((refMap, uid) => {
      const list = candidatesByUid.get(uid) ?? [];
      refMap.forEach((val) => list.push(val));
      candidatesByUid.set(uid, list);
    });

    this.broadcastBySession.forEach((entry) => {
      const list = candidatesByUid.get(entry.uid) ?? [];
      list.push(entry.state);
      candidatesByUid.set(entry.uid, list);
    });

    const snapshot: Record<string, LivePresenceState> = {};
    candidatesByUid.forEach((candidates, uid) => {
      const best = this.pickBestPresenceState(candidates);
      if (best) {
        snapshot[uid] = best;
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
    if (this.syncResendLateTimer !== null) {
      window.clearTimeout(this.syncResendLateTimer);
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
    }, 110);
    this.syncResendLateTimer = window.setTimeout(() => {
      this.syncResendLateTimer = null;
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
    }, 340);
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
      if (!this.destroyed && signal.kind !== 'typing_indicator') {
        this.pendingChatSignals.push(signal);
        if (this.pendingChatSignals.length > 50) {
          this.pendingChatSignals.shift();
        }
      }
      return;
    }
    try {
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
    } catch {
      if (!this.destroyed && signal.kind !== 'typing_indicator') {
        this.pendingChatSignals.push(signal);
        if (this.pendingChatSignals.length > 50) {
          this.pendingChatSignals.shift();
        }
      }
    }
  }

  public clearSummonedBotInCache(serverId: string, channelId: string): void {
    let changed = false;
    this.metasByUid.forEach((refMap) => {
      refMap.forEach((state, key) => {
        if (
          state.summonedBot &&
          state.summonedBot.serverId === serverId &&
          state.summonedBot.channelId === channelId
        ) {
          changed = true;
          refMap.set(key, { ...state, summonedBot: null });
        }
      });
    });
    this.broadcastBySession.forEach((entry, key) => {
      if (
        entry.state.summonedBot &&
        entry.state.summonedBot.serverId === serverId &&
        entry.state.summonedBot.channelId === channelId
      ) {
        changed = true;
        this.broadcastBySession.set(key, {
          ...entry,
          state: { ...entry.state, summonedBot: null },
        });
      }
    });
    if (
      this.currentTrack.summonedBot &&
      this.currentTrack.summonedBot.serverId === serverId &&
      this.currentTrack.summonedBot.channelId === channelId
    ) {
      this.currentTrack = { ...this.currentTrack, summonedBot: null };
    }
    if (changed) {
      this.emitSnapshot();
    }
  }

  public isConnected(): boolean {
    return (
      !this.destroyed &&
      this.joined &&
      this.ws !== null &&
      this.ws.readyState === WebSocket.OPEN
    );
  }

  public getTransport(): RealtimeTransport {
    return this.transport;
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
