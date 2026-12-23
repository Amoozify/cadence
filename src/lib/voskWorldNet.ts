import { resolveRealtimeEndpointOrder } from './realtimeConfig';

export type WorldEmoteId = 'wave' | 'cheer' | 'dance' | 'spark';

export type WorldOutfitId =
  | 'scout'
  | 'knight'
  | 'mage'
  | 'ranger'
  | 'alchemist'
  | 'bard';

export interface WorldOutfitOption {
  id: WorldOutfitId;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  capeHex: string;
  hatStyle: 'hood' | 'helm' | 'wizard' | 'cap' | 'goggles' | 'feather';
}

export const WORLD_OUTFITS: WorldOutfitOption[] = [
  {
    id: 'scout',
    label: 'Scout',
    primaryHex: '#3B82F6',
    secondaryHex: '#FDE047',
    capeHex: '#1D4ED8',
    hatStyle: 'cap',
  },
  {
    id: 'knight',
    label: 'Knight',
    primaryHex: '#EF4444',
    secondaryHex: '#E2E8F0',
    capeHex: '#991B1B',
    hatStyle: 'helm',
  },
  {
    id: 'mage',
    label: 'Mage',
    primaryHex: '#8B5CF6',
    secondaryHex: '#38BDF8',
    capeHex: '#5B21B6',
    hatStyle: 'wizard',
  },
  {
    id: 'ranger',
    label: 'Ranger',
    primaryHex: '#22C55E',
    secondaryHex: '#D97706',
    capeHex: '#15803D',
    hatStyle: 'hood',
  },
  {
    id: 'alchemist',
    label: 'Amber',
    primaryHex: '#F59E0B',
    secondaryHex: '#22D3EE',
    capeHex: '#B45309',
    hatStyle: 'goggles',
  },
  {
    id: 'bard',
    label: 'Bard',
    primaryHex: '#EC4899',
    secondaryHex: '#FDE047',
    capeHex: '#BE185D',
    hatStyle: 'feather',
  },
];

export function getWorldOutfit(id?: string): WorldOutfitOption {
  return (
    WORLD_OUTFITS.find((o) => o.id === id) ?? WORLD_OUTFITS[0]
  );
}

export interface WorldLobbyMember {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  avatarDecoration?: string;
  accentColor?: string;
  outfitId?: WorldOutfitId;
  joinedAt: number;
  inWorld: boolean;
  isReady: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
}

export interface WorldLobbySettings {
  isPrivate: boolean;
  maxPlayers: number;
  lobbyTitle: string;
}

export interface WorldPlayerStatePacket {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  accentColor: string;
  outfitId?: WorldOutfitId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  sprinting: boolean;
  airborne: boolean;
  speaking: boolean;
  isMuted: boolean;
  emote: WorldEmoteId | null;
  emoteTs: number;
  ts: number;
}

export interface WorldChatPacket {
  id: string;
  uid: string;
  displayName: string;
  avatar: string;
  text: string;
  ts: number;
}

export interface VoskWorldNetCallbacks {
  onStatusChange?: (status: 'connecting' | 'connected' | 'offline') => void;
  onPresenceChange?: (members: WorldLobbyMember[]) => void;
  onPlayerState?: (packet: WorldPlayerStatePacket) => void;
  onChatMessage?: (packet: WorldChatPacket) => void;
  onLobbySettings?: (settings: WorldLobbySettings) => void;
  onStartWorld?: (payload: { hostUid: string; startedAt: number; mode?: string }) => void;
  onReturnToLobby?: (payload: { hostUid: string }) => void;
  onModeSelect?: (payload: { mode: string; hostUid: string; startedAt: number }) => void;
  onModePropose?: (payload: { proposalId: string; mode: string; proposerUid: string; proposerName: string; createdAt: number }) => void;
  onModeReady?: (payload: { proposalId: string; uid: string; ready: boolean }) => void;
  onModeCancel?: (payload: { proposalId: string; uid: string }) => void;
  onKicked?: (targetUid: string) => void;
}

export interface ModeProposal {
  id: string;
  mode: string;
  proposerUid: string;
  proposerName: string;
  readyUids: string[];
  createdAt: number;
}

export interface ModeProposalStatus {
  totalCount: number;
  readyCount: number;
  allReady: boolean;
  selfReady: boolean;
  missingNames: string[];
}

export function getModeProposalStatus(
  proposal: ModeProposal,
  members: WorldLobbyMember[],
  selfUid: string
): ModeProposalStatus {
  const readySet = new Set(proposal.readyUids);
  const uniqueMembers = sortPartyMembers(members);
  const totalCount = uniqueMembers.length;
  const readyMembers = uniqueMembers.filter((m) => readySet.has(m.uid));
  const missingNames = uniqueMembers
    .filter((m) => !readySet.has(m.uid))
    .map((m) => m.displayName);
  return {
    totalCount,
    readyCount: readyMembers.length,
    allReady: totalCount > 0 && readyMembers.length === totalCount,
    selfReady: readySet.has(selfUid),
    missingNames,
  };
}

export interface PartyStartState {
  orderedMembers: WorldLobbyMember[];
  hostUid: string;
  isHost: boolean;
  readyCount: number;
  totalCount: number;
  allReady: boolean;
  canStart: boolean;
}

export function sortPartyMembers(members: WorldLobbyMember[]): WorldLobbyMember[] {
  const byUid = new Map<string, WorldLobbyMember>();
  for (const m of members) {
    if (!m || !m.uid) continue;
    const prev = byUid.get(m.uid);
    if (!prev) {
      byUid.set(m.uid, m);
    } else {
      const earliestJoinedAt = Math.min(prev.joinedAt, m.joinedAt);
      const latestState = m.joinedAt >= prev.joinedAt ? m : prev;
      byUid.set(m.uid, { ...latestState, joinedAt: earliestJoinedAt });
    }
  }
  return Array.from(byUid.values()).sort(
    (a, b) => a.joinedAt - b.joinedAt || a.uid.localeCompare(b.uid)
  );
}

export function getPartyStartState(
  members: WorldLobbyMember[],
  selfUid: string
): PartyStartState {
  const orderedMembers = sortPartyMembers(members);
  const hostUid = orderedMembers[0]?.uid ?? selfUid;
  const isHost = hostUid === selfUid;
  const totalCount = orderedMembers.length;
  const readyCount = orderedMembers.filter((m) => m.isReady).length;
  const allReady = totalCount > 0 && readyCount === totalCount;
  const canStart = isHost && allReady;
  return {
    orderedMembers,
    hostUid,
    isHost,
    readyCount,
    totalCount,
    allReady,
    canStart,
  };
}

export function generateWorldRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i += 1) {
    part += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `VSK-${part.slice(0, 3)}${part.slice(3)}`;
}

export function sanitizeWorldRoomCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  return cleaned || 'VSK-PLAZA1';
}

export function buildWorldInviteUrl(roomCode: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.set('world', sanitizeWorldRoomCode(roomCode));
  return url.toString();
}

export function pickWorldAvatarColor(seed: string): string {
  const palette = [
    '#3B82F6',
    '#EF4444',
    '#8B5CF6',
    '#22C55E',
    '#F59E0B',
    '#EC4899',
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return palette[Math.abs(hash) % palette.length];
}

export function pickWorldOutfitId(seed: string): WorldOutfitId {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return WORLD_OUTFITS[Math.abs(hash) % WORLD_OUTFITS.length].id;
}

export class VoskWorldNetClient {
  private topic: string;
  private selfMeta: WorldLobbyMember;
  private callbacks: VoskWorldNetCallbacks;

  private ws: WebSocket | null = null;
  private closedByUser = false;
  private refCounter = 1;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private endpointIdx = 0;
  private presenceByKey = new Map<string, WorldLobbyMember>();

  constructor(
    roomCode: string,
    selfMeta: WorldLobbyMember,
    callbacks: VoskWorldNetCallbacks
  ) {
    this.topic = `voskworld:${sanitizeWorldRoomCode(roomCode)}`;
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
        // ignore close failure
      }
      this.ws = null;
    }
  }

  public trackSelf(meta: WorldLobbyMember): void {
    const existing = this.presenceByKey.get(meta.uid);
    const stableJoinedAt =
      existing && typeof existing.joinedAt === 'number'
        ? Math.min(existing.joinedAt, meta.joinedAt)
        : this.selfMeta.joinedAt || meta.joinedAt;
    const stableMeta: WorldLobbyMember = {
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

  public sendPlayerState(packet: WorldPlayerStatePacket): void {
    this.sendBroadcast('player:state', packet as unknown as Record<string, unknown>);
  }

  public sendChat(packet: WorldChatPacket): void {
    this.sendBroadcast('world:chat', packet as unknown as Record<string, unknown>);
  }

  public sendLobbySettings(settings: WorldLobbySettings): void {
    this.sendBroadcast('lobby:settings', settings as unknown as Record<string, unknown>);
  }

  public sendStartWorld(mode?: string): void {
    this.sendBroadcast('lobby:start', {
      hostUid: this.selfMeta.uid,
      startedAt: Date.now(),
      ...(mode ? { mode } : {}),
    });
  }

  public sendReturnToLobby(): void {
    this.sendBroadcast('lobby:return', {
      hostUid: this.selfMeta.uid,
      returnedAt: Date.now(),
    });
  }

  public sendModeSelect(mode: string): void {
    this.sendBroadcast('world:mode', {
      mode,
      hostUid: this.selfMeta.uid,
      startedAt: Date.now(),
    });
  }

  public sendModePropose(proposalId: string, mode: string): void {
    this.sendBroadcast('mode:propose', {
      proposalId,
      mode,
      proposerUid: this.selfMeta.uid,
      proposerName: this.selfMeta.displayName,
      createdAt: Date.now(),
    });
  }

  public sendModeReady(proposalId: string, ready: boolean): void {
    this.sendBroadcast('mode:ready', {
      proposalId,
      uid: this.selfMeta.uid,
      ready,
    });
  }

  public sendModeCancel(proposalId: string): void {
    this.sendBroadcast('mode:cancel', {
      proposalId,
      uid: this.selfMeta.uid,
    });
  }

  public sendKickMember(targetUid: string): void {
    this.sendBroadcast('lobby:kick', { targetUid });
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
    const list = sortPartyMembers(Array.from(this.presenceByKey.values()));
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
          typeof latest.displayName === 'string' ? latest.displayName : 'Explorer',
        username:
          typeof latest.username === 'string' ? latest.username : 'explorer',
        avatar: typeof latest.avatar === 'string' ? latest.avatar : '',
        avatarDecoration:
          typeof latest.avatarDecoration === 'string'
            ? latest.avatarDecoration
            : undefined,
        accentColor:
          typeof latest.accentColor === 'string'
            ? latest.accentColor
            : pickWorldAvatarColor(uid),
        outfitId:
          typeof latest.outfitId === 'string'
            ? getWorldOutfit(latest.outfitId).id
            : pickWorldOutfitId(uid),
        joinedAt,
        inWorld: Boolean(latest.inWorld),
        isReady: Boolean(latest.isReady),
        isMuted: Boolean(latest.isMuted),
        isSpeaking: Boolean(latest.isSpeaking),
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
      const next = new Map<string, WorldLobbyMember>();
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
        case 'player:state':
          if (typeof data.uid === 'string' && data.uid !== this.selfMeta.uid) {
            this.callbacks.onPlayerState?.(
              data as unknown as WorldPlayerStatePacket
            );
          }
          break;
        case 'world:chat':
          if (typeof data.id === 'string' && typeof data.text === 'string') {
            this.callbacks.onChatMessage?.(data as unknown as WorldChatPacket);
          }
          break;
        case 'lobby:settings':
          this.callbacks.onLobbySettings?.({
            isPrivate: Boolean(data.isPrivate),
            maxPlayers:
              typeof data.maxPlayers === 'number'
                ? Math.max(2, Math.min(12, data.maxPlayers))
                : 8,
            lobbyTitle:
              typeof data.lobbyTitle === 'string' && data.lobbyTitle.trim()
                ? data.lobbyTitle.trim().slice(0, 32)
                : 'Vosk Valley',
          });
          break;
        case 'lobby:start':
          this.callbacks.onStartWorld?.({
            hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
            startedAt:
              typeof data.startedAt === 'number' ? data.startedAt : Date.now(),
            mode: typeof data.mode === 'string' ? data.mode : undefined,
          });
          break;
        case 'lobby:return':
          this.callbacks.onReturnToLobby?.({
            hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
          });
          break;
        case 'world:mode':
          if (typeof data.mode === 'string') {
            this.callbacks.onModeSelect?.({
              mode: data.mode,
              hostUid: typeof data.hostUid === 'string' ? data.hostUid : '',
              startedAt:
                typeof data.startedAt === 'number' ? data.startedAt : Date.now(),
            });
          }
          break;
        case 'mode:propose':
          if (typeof data.proposalId === 'string' && typeof data.mode === 'string') {
            this.callbacks.onModePropose?.({
              proposalId: data.proposalId,
              mode: data.mode,
              proposerUid: typeof data.proposerUid === 'string' ? data.proposerUid : '',
              proposerName: typeof data.proposerName === 'string' ? data.proposerName : 'Player',
              createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
            });
          }
          break;
        case 'mode:ready':
          if (typeof data.proposalId === 'string' && typeof data.uid === 'string') {
            this.callbacks.onModeReady?.({
              proposalId: data.proposalId,
              uid: data.uid,
              ready: Boolean(data.ready),
            });
          }
          break;
        case 'mode:cancel':
          if (typeof data.proposalId === 'string') {
            this.callbacks.onModeCancel?.({
              proposalId: data.proposalId,
              uid: typeof data.uid === 'string' ? data.uid : '',
            });
          }
          break;
        case 'lobby:kick':
          if (typeof data.targetUid === 'string') {
            this.callbacks.onKicked?.(data.targetUid);
          }
          break;
        default:
          break;
      }
    }
  }
}
