import { resolveRealtimeEndpointOrder } from './realtimeConfig';
import type { MusicTrack } from './musicDeckEngine';
import type { MovieSummary } from './moviesEngine';

export type MediaPartyKind = 'music' | 'movie';

export interface MediaPartyMember {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  joinedAt: number;
}

export interface MusicPartyState {
  track: MusicTrack | null;
  isPlaying: boolean;
  positionSec: number;
  updatedAt: number;
  updatedByUid: string;
  updatedByName: string;
  lastActionText?: string;
}

export interface MoviePartyState {
  movie: MovieSummary | null;
  mode: 'trailer' | 'movie';
  season: number;
  episode: number;
  isPlaying: boolean;
  positionSec: number;
  updatedAt: number;
  updatedByUid: string;
  updatedByName: string;
  lastActionText?: string;
}

export interface MediaPartyChatMsg {
  id: string;
  uid: string;
  displayName: string;
  avatar: string;
  text: string;
  ts: number;
}

export interface MediaPartyReaction {
  id: string;
  uid: string;
  displayName: string;
  emoji: string;
  ts: number;
}

export interface MediaPartyCallbacks<TState> {
  onStatusChange?: (status: 'connecting' | 'connected' | 'offline') => void;
  onPresenceChange?: (members: MediaPartyMember[]) => void;
  onStateSync?: (state: TState) => void;
  onRequestState?: (requesterUid: string) => void;
  onChatMessage?: (msg: MediaPartyChatMsg) => void;
  onReaction?: (reaction: MediaPartyReaction) => void;
}

export function generateMediaRoomCode(kind: MediaPartyKind): string {
  const prefix = kind === 'music' ? 'MUS' : 'MOV';
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i += 1) {
    part += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${prefix}-${part}`;
}

export function sanitizeMediaRoomCode(raw: string, kind: MediaPartyKind): string {
  const fallback = kind === 'music' ? 'MUS-ROOM01' : 'MOV-ROOM01';
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 14);
  return cleaned || fallback;
}

export function buildMediaInviteUrl(kind: MediaPartyKind, roomCode: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  const param = kind === 'music' ? 'music_party' : 'watch_party';
  url.searchParams.set(param, sanitizeMediaRoomCode(roomCode, kind));
  return url.toString();
}

export function getInviteCodeFromUrl(kind: MediaPartyKind): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const param = kind === 'music' ? 'music_party' : 'watch_party';
    const raw = params.get(param);
    if (!raw || !raw.trim()) return null;
    return sanitizeMediaRoomCode(raw, kind);
  } catch {
    return null;
  }
}

export function clearInviteCodeFromUrl(kind: MediaPartyKind): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const param = kind === 'music' ? 'music_party' : 'watch_party';
    if (!url.searchParams.has(param)) return;
    url.searchParams.delete(param);
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore history API errors
  }
}

/** Projects the live playback position based on elapsed time since last sync packet. */
export function computeSyncedPosition(
  positionSec: number,
  isPlaying: boolean,
  updatedAt: number,
  nowMs: number = Date.now(),
  durationSec?: number
): number {
  const safeBase = Number.isFinite(positionSec) && positionSec > 0 ? positionSec : 0;
  const elapsed =
    isPlaying && Number.isFinite(updatedAt) && nowMs > updatedAt
      ? Math.max(0, (nowMs - updatedAt) / 1000)
      : 0;
  const next = safeBase + elapsed;
  if (typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0) {
    return Math.min(next, durationSec);
  }
  return next;
}

/** Deduplicates presence records by uid, keeping earliest join timestamp for stable host order. */
export function sortMediaPartyMembers(members: MediaPartyMember[]): MediaPartyMember[] {
  const byUid = new Map<string, MediaPartyMember>();
  for (const m of members) {
    if (!m || !m.uid) continue;
    const prev = byUid.get(m.uid);
    if (!prev) {
      byUid.set(m.uid, m);
    } else {
      const earliestJoinedAt = Math.min(prev.joinedAt, m.joinedAt);
      const latest = m.joinedAt >= prev.joinedAt ? m : prev;
      byUid.set(m.uid, { ...latest, joinedAt: earliestJoinedAt });
    }
  }
  return Array.from(byUid.values()).sort(
    (a, b) => a.joinedAt - b.joinedAt || a.uid.localeCompare(b.uid)
  );
}

/**
 * Shared real-time WebSocket room client using the app's existing Phoenix
 * Presence + Broadcast transport (same proven engine as VoskWorldNetClient).
 * Supports democratic playback control where any listener/viewer can play,
 * pause, seek, or switch media in real time.
 */
export class MediaPartyNetClient<TState extends { updatedAt: number }> {
  public readonly kind: MediaPartyKind;
  public readonly roomCode: string;
  private topic: string;
  private selfMeta: MediaPartyMember;
  private callbacks: MediaPartyCallbacks<TState>;

  private ws: WebSocket | null = null;
  private closedByUser = false;
  private refCounter = 1;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private endpointIdx = 0;
  private presenceByKey = new Map<string, MediaPartyMember>();

  constructor(
    kind: MediaPartyKind,
    roomCode: string,
    selfMeta: MediaPartyMember,
    callbacks: MediaPartyCallbacks<TState>
  ) {
    this.kind = kind;
    this.roomCode = sanitizeMediaRoomCode(roomCode, kind);
    this.topic = `${kind === 'music' ? 'musicparty' : 'watchparty'}:${this.roomCode}`;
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
        // Request current playback state from anyone already in the room
        this.sendRequestState();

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
        // Reconnection handled inside onclose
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
        // ignore close failure
      }
      this.ws = null;
    }
  }

  public trackSelf(meta: MediaPartyMember): void {
    const existing = this.presenceByKey.get(meta.uid);
    const stableJoinedAt =
      existing && typeof existing.joinedAt === 'number'
        ? Math.min(existing.joinedAt, meta.joinedAt)
        : this.selfMeta.joinedAt || meta.joinedAt;
    const stableMeta: MediaPartyMember = {
      ...meta,
      joinedAt: stableJoinedAt,
    };
    this.selfMeta = stableMeta;
    this.presenceByKey.set(stableMeta.uid, stableMeta);
    this.emitPresence();
    this.sendFrame({
      topic: this.topic,
      event: 'presence',
      payload: {
        event: 'track',
        payload: { ...stableMeta },
      },
    });
  }

  public sendState(state: TState): void {
    this.sendBroadcast('party:state', state as unknown as Record<string, unknown>);
  }

  public sendRequestState(): void {
    this.sendBroadcast('party:request_state', { requesterUid: this.selfMeta.uid });
  }

  public sendChat(msg: MediaPartyChatMsg): void {
    this.sendBroadcast('party:chat', msg as unknown as Record<string, unknown>);
  }

  public sendReaction(reaction: MediaPartyReaction): void {
    this.sendBroadcast('party:reaction', reaction as unknown as Record<string, unknown>);
  }

  private sendBroadcast(event: string, payload: Record<string, unknown>): void {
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
      // ignore send failure
    }
  }

  private emitPresence(): void {
    const list = sortMediaPartyMembers(Array.from(this.presenceByKey.values()));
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
      const prev = this.presenceByKey.get(uid);
      const incomingJoinedAt =
        typeof latest.joinedAt === 'number' && Number.isFinite(latest.joinedAt)
          ? latest.joinedAt
          : Date.now();
      const joinedAt =
        prev && typeof prev.joinedAt === 'number'
          ? Math.min(prev.joinedAt, incomingJoinedAt)
          : incomingJoinedAt;
      this.presenceByKey.set(uid, {
        uid,
        displayName:
          typeof latest.displayName === 'string' ? latest.displayName : 'Listener',
        username:
          typeof latest.username === 'string' ? latest.username : 'listener',
        avatar: typeof latest.avatar === 'string' ? latest.avatar : '',
        joinedAt,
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
      const next = new Map<string, MediaPartyMember>();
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
        case 'party:state':
          if (typeof data.updatedAt === 'number') {
            this.callbacks.onStateSync?.(data as unknown as TState);
          }
          break;
        case 'party:request_state':
          if (
            typeof data.requesterUid === 'string' &&
            data.requesterUid !== this.selfMeta.uid
          ) {
            this.callbacks.onRequestState?.(data.requesterUid);
          }
          break;
        case 'party:chat':
          if (typeof data.id === 'string' && typeof data.text === 'string') {
            this.callbacks.onChatMessage?.(data as unknown as MediaPartyChatMsg);
          }
          break;
        case 'party:reaction':
          if (typeof data.id === 'string' && typeof data.emoji === 'string') {
            this.callbacks.onReaction?.(data as unknown as MediaPartyReaction);
          }
          break;
        default:
          break;
      }
    }
  }
}
