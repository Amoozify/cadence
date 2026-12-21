import { resolveRealtimeEndpointOrder } from './realtimeConfig';
import {
  DustdownCharacterId,
  DustdownKillFeedEntry,
  DustdownLobbyMember,
  DustdownMatchSummary,
} from './dustdownConfig';

export interface DustdownPlayerStatePacket {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  characterId: DustdownCharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  alive: boolean;
  walking: boolean;
  ts: number;
}

export interface DustdownWeaponFirePacket {
  id: string;
  shooterUid: string;
  characterId: DustdownCharacterId;
  ox: number;
  oy: number;
  oz: number;
  tx: number;
  ty: number;
  tz: number;
  ts: number;
}

export interface DustdownPlayerHitPacket {
  id: string;
  attackerUid: string;
  victimUid: string;
  damage: number;
  isHeadshot: boolean;
  ts: number;
}

export interface DustdownNetCallbacks {
  onStatusChange?: (status: 'connecting' | 'connected' | 'offline') => void;
  onPresenceChange?: (members: DustdownLobbyMember[]) => void;
  onMatchStart?: (payload: {
    botsEnabled: boolean;
    startedAt: number;
    hostUid: string;
  }) => void;
  onBotsToggle?: (botsEnabled: boolean) => void;
  onPlayerState?: (packet: DustdownPlayerStatePacket) => void;
  onWeaponFire?: (packet: DustdownWeaponFirePacket) => void;
  onPlayerHit?: (packet: DustdownPlayerHitPacket) => void;
  onKillFeed?: (entry: DustdownKillFeedEntry) => void;
  onMatchEnd?: (summary: DustdownMatchSummary) => void;
}

export class DustdownNetClient {
  private topic: string;
  private selfMeta: DustdownLobbyMember;
  private callbacks: DustdownNetCallbacks;

  private ws: WebSocket | null = null;
  private closedByUser = false;
  private refCounter = 1;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private endpointIdx = 0;
  private presenceByKey = new Map<string, DustdownLobbyMember>();

  constructor(
    roomCode: string,
    selfMeta: DustdownLobbyMember,
    callbacks: DustdownNetCallbacks
  ) {
    this.topic = `dustdown:${roomCode.toUpperCase()}`;
    this.selfMeta = selfMeta;
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.closedByUser) return;
    this.clearTimers();
    this.callbacks.onStatusChange?.('connecting');

    const endpoints = resolveRealtimeEndpointOrder(this.topic);
    const chosen = endpoints[this.endpointIdx % endpoints.length];
    if (!chosen) {
      this.callbacks.onStatusChange?.('offline');
      return;
    }

    try {
      const ws = new WebSocket(chosen.url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.closedByUser || this.ws !== ws) {
          ws.close();
          return;
        }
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
        this.trackSelf(this.selfMeta);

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
        this.handleRawMessage(String(ev.data || ''));
      };

      ws.onerror = () => {
        // Reconnect handled in onclose
      };

      ws.onclose = () => {
        this.clearTimers();
        if (this.closedByUser) return;
        this.callbacks.onStatusChange?.('connecting');
        this.endpointIdx = (this.endpointIdx + 1) % Math.max(1, endpoints.length);
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 2000);
      };
    } catch {
      this.callbacks.onStatusChange?.('offline');
    }
  }

  public disconnect(): void {
    this.closedByUser = true;
    this.clearTimers();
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
        // ignore close error
      }
      this.ws = null;
    }
  }

  public trackSelf(meta: DustdownLobbyMember): void {
    this.selfMeta = meta;
    this.presenceByKey.set(meta.uid, meta);
    this.emitPresence();
    this.sendFrame({
      topic: this.topic,
      event: 'presence',
      payload: {
        event: 'track',
        payload: { ...meta },
      },
    });
  }

  public sendBroadcast(event: string, payload: Record<string, unknown>): void {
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

  private clearTimers(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private sendFrame(frame: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(frame));
    } catch {
      // ignore closed socket
    }
  }

  private emitPresence(): void {
    const list = Array.from(this.presenceByKey.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt || a.uid.localeCompare(b.uid)
    );
    this.callbacks.onPresenceChange?.(list);
  }

  private upsertPresenceMap(
    record: Record<string, { metas?: Record<string, unknown>[] }> | undefined
  ): void {
    if (!record || typeof record !== 'object') return;
    for (const [key, entry] of Object.entries(record)) {
      const latest = entry?.metas?.[entry.metas.length - 1];
      if (!latest || typeof latest !== 'object') continue;
      const uid = typeof latest.uid === 'string' ? latest.uid : key;
      if (!uid) continue;
      this.presenceByKey.set(uid, {
        uid,
        displayName:
          typeof latest.displayName === 'string' ? latest.displayName : 'Outlaw',
        username:
          typeof latest.username === 'string' ? latest.username : 'outlaw',
        avatar: typeof latest.avatar === 'string' ? latest.avatar : '',
        avatarDecoration:
          typeof latest.avatarDecoration === 'string'
            ? latest.avatarDecoration
            : undefined,
        characterId:
          latest.characterId === 'marshal' ||
          latest.characterId === 'rattler' ||
          latest.characterId === 'mesakid'
            ? latest.characterId
            : 'lobo',
        ready: Boolean(latest.ready),
        joinedAt:
          typeof latest.joinedAt === 'number' ? latest.joinedAt : Date.now(),
      });
    }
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

    if (frame.event === 'presence_state') {
      const next = new Map<string, DustdownLobbyMember>();
      next.set(this.selfMeta.uid, this.selfMeta);
      this.presenceByKey = next;
      this.upsertPresenceMap(
        frame.payload as Record<string, { metas?: Record<string, unknown>[] }>
      );
      this.emitPresence();
      return;
    }

    if (frame.event === 'presence_diff') {
      const joins = frame.payload?.joins as
        | Record<string, { metas?: Record<string, unknown>[] }>
        | undefined;
      const leaves = frame.payload?.leaves as
        | Record<string, { metas?: Record<string, unknown>[] }>
        | undefined;
      this.upsertPresenceMap(joins);
      if (leaves && typeof leaves === 'object') {
        for (const key of Object.keys(leaves)) {
          if (key !== this.selfMeta.uid && !joins?.[key]) {
            this.presenceByKey.delete(key);
          }
        }
      }
      this.emitPresence();
      return;
    }

    if (frame.event === 'broadcast') {
      const evName =
        typeof frame.payload?.event === 'string' ? frame.payload.event : '';
      const data =
        frame.payload?.payload && typeof frame.payload.payload === 'object'
          ? (frame.payload.payload as Record<string, unknown>)
          : {};

      switch (evName) {
        case 'match:start':
          this.callbacks.onMatchStart?.({
            botsEnabled: Boolean(data.botsEnabled),
            startedAt:
              typeof data.startedAt === 'number' ? data.startedAt : Date.now(),
            hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
          });
          break;
        case 'lobby:bots':
          this.callbacks.onBotsToggle?.(Boolean(data.botsEnabled));
          break;
        case 'player:state':
          if (typeof data.uid === 'string' && data.uid !== this.selfMeta.uid) {
            this.callbacks.onPlayerState?.(
              data as unknown as DustdownPlayerStatePacket
            );
          }
          break;
        case 'weapon:fire':
          if (
            typeof data.shooterUid === 'string' &&
            data.shooterUid !== this.selfMeta.uid
          ) {
            this.callbacks.onWeaponFire?.(
              data as unknown as DustdownWeaponFirePacket
            );
          }
          break;
        case 'player:hit':
          this.callbacks.onPlayerHit?.(
            data as unknown as DustdownPlayerHitPacket
          );
          break;
        case 'match:kill':
          if (typeof data.id === 'string') {
            this.callbacks.onKillFeed?.(
              data as unknown as DustdownKillFeedEntry
            );
          }
          break;
        case 'match:end':
          if (Array.isArray(data.standings)) {
            this.callbacks.onMatchEnd?.(
              data as unknown as DustdownMatchSummary
            );
          }
          break;
        default:
          break;
      }
    }
  }
}
