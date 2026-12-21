/**
 * Voskchat Realtime Hub — Cloudflare Workers + Durable Objects
 *
 * Moves ALL realtime traffic (global presence, chat signals, typing indicators,
 * read cursors, voice WebRTC SDP/ICE signaling, and optional fallback relay)
 * completely OFF Supabase Realtime so Supabase egress drops near zero.
 *
 * Speaks the exact Phoenix-compatible JSON frame format used by
 * src/lib/realtimePresence.ts and src/lib/voiceWebRtc.ts.
 */

export interface Env {
  REALTIME_HUB: DurableObjectNamespace;
  ALLOWED_ORIGINS?: string;
}

interface ClientAttachment {
  socketId: string;
  topics: string[];
  presenceKeyByTopic: Record<string, string>;
  presenceRefByTopic: Record<string, string>;
  presenceMetaByTopic: Record<string, Record<string, unknown>>;
  lastJoinSelfFlag: Record<string, boolean>;
}

interface IncomingFrame {
  topic?: string;
  event?: string;
  ref?: string;
  payload?: Record<string, unknown>;
}

function makeRefId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isOriginAllowed(origin: string | null, allowedEnv?: string): boolean {
  if (!allowedEnv || !allowedEnv.trim() || allowedEnv.trim() === '*') return true;
  if (!origin) return true;
  const list = allowedEnv
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(origin.toLowerCase());
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'voskchat-realtime-cf' });
    }

    const origin = request.headers.get('origin');
    if (!isOriginAllowed(origin, env.ALLOWED_ORIGINS)) {
      return new Response('Origin not allowed', { status: 403 });
    }

    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    // Shard voice rooms into their own DO instance; keep global presence in "global"
    const roomParam = url.searchParams.get('room') || 'global';
    const roomName = roomParam.replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120) || 'global';
    const id = env.REALTIME_HUB.idFromName(roomName);
    const stub = env.REALTIME_HUB.get(id);
    return stub.fetch(request);
  },
};

export class RealtimeHubDO {
  private readonly state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const attachment: ClientAttachment = {
      socketId: makeRefId(),
      topics: [],
      presenceKeyByTopic: {},
      presenceRefByTopic: {},
      presenceMetaByTopic: {},
      lastJoinSelfFlag: {},
    };

    this.state.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    return new Response(null, { status: 101, webSocket: client });
  }

  private getAttachment(ws: WebSocket): ClientAttachment {
    const existing = ws.deserializeAttachment() as ClientAttachment | null;
    if (existing && typeof existing.socketId === 'string') {
      return existing;
    }
    return {
      socketId: makeRefId(),
      topics: [],
      presenceKeyByTopic: {},
      presenceRefByTopic: {},
      presenceMetaByTopic: {},
      lastJoinSelfFlag: {},
    };
  }

  private saveAttachment(ws: WebSocket, att: ClientAttachment): void {
    try {
      ws.serializeAttachment(att);
    } catch {
      // Ignore attachment serialization error
    }
  }

  private safeSend(ws: WebSocket, data: unknown): void {
    try {
      ws.send(JSON.stringify(data));
    } catch {
      // Socket likely closed
    }
  }

  private buildPresenceState(
    topic: string
  ): Record<string, { metas: Record<string, unknown>[] }> {
    const state: Record<string, { metas: Record<string, unknown>[] }> = {};
    const bestByKeySession = new Map<string, Record<string, unknown>>();
    for (const sock of this.state.getWebSockets()) {
      const att = this.getAttachment(sock);
      const key = att.presenceKeyByTopic[topic];
      const meta = att.presenceMetaByTopic[topic];
      if (!key || !meta) continue;
      const sid = typeof meta.sessionId === 'string' && meta.sessionId ? meta.sessionId : att.socketId;
      const dedupKey = `${key}::${sid}`;
      const existing = bestByKeySession.get(dedupKey);
      const nextUpd = Number(meta.updatedAt ?? 0);
      const prevUpd = Number(existing?.updatedAt ?? 0);
      const nextSeq = Number(meta.seq ?? 0);
      const prevSeq = Number(existing?.seq ?? 0);
      if (!existing || nextUpd > prevUpd || (nextUpd === prevUpd && nextSeq >= prevSeq)) {
        bestByKeySession.set(dedupKey, meta);
      }
    }
    bestByKeySession.forEach((meta, dedupKey) => {
      const key = dedupKey.slice(0, dedupKey.indexOf('::'));
      if (!state[key]) {
        state[key] = { metas: [] };
      }
      state[key].metas.push(meta);
    });
    return state;
  }

  private broadcastToTopic(
    topic: string,
    payload: unknown,
    excludeSocket?: WebSocket
  ): void {
    const encoded = JSON.stringify(payload);
    for (const sock of this.state.getWebSockets()) {
      if (excludeSocket && sock === excludeSocket) continue;
      const att = this.getAttachment(sock);
      if (!att.topics.includes(topic)) continue;
      try {
        sock.send(encoded);
      } catch {
        // Ignore broken sockets; webSocketClose cleans them up
      }
    }
  }

  private untrackPresence(ws: WebSocket, att: ClientAttachment, topic: string): void {
    const key = att.presenceKeyByTopic[topic];
    const meta = att.presenceMetaByTopic[topic];
    if (!key || !meta) return;

    delete att.presenceMetaByTopic[topic];
    delete att.presenceRefByTopic[topic];

    this.broadcastToTopic(
      topic,
      {
        topic,
        event: 'presence_diff',
        payload: {
          joins: {},
          leaves: { [key]: { metas: [meta] } },
        },
      },
      undefined
    );
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;
    let frame: IncomingFrame;
    try {
      frame = JSON.parse(message) as IncomingFrame;
    } catch {
      return;
    }

    const topic = typeof frame.topic === 'string' ? frame.topic : '';
    const event = typeof frame.event === 'string' ? frame.event : '';
    const ref = typeof frame.ref === 'string' ? frame.ref : undefined;
    const payload = frame.payload && typeof frame.payload === 'object' ? frame.payload : {};

    if (event === 'heartbeat' || topic === 'phoenix') {
      this.safeSend(ws, {
        topic: 'phoenix',
        event: 'phx_reply',
        payload: { status: 'ok', response: {} },
        ref,
      });
      return;
    }

    if (!topic) return;
    const att = this.getAttachment(ws);

    if (event === 'access_token') {
      this.safeSend(ws, {
        topic,
        event: 'phx_reply',
        payload: { status: 'ok', response: {} },
        ref,
      });
      return;
    }

    if (event === 'phx_join') {
      if (!att.topics.includes(topic)) {
        att.topics.push(topic);
      }
      const config = (payload.config ?? {}) as {
        broadcast?: { self?: boolean };
        presence?: { enabled?: boolean; key?: string };
      };
      att.lastJoinSelfFlag[topic] = Boolean(config.broadcast?.self);
      if (config.presence?.key) {
        att.presenceKeyByTopic[topic] = String(config.presence.key).slice(0, 128);
      }
      this.saveAttachment(ws, att);

      this.safeSend(ws, {
        topic,
        event: 'phx_reply',
        payload: { status: 'ok', response: {} },
        ref,
      });

      if (config.presence?.enabled !== false) {
        this.safeSend(ws, {
          topic,
          event: 'presence_state',
          payload: this.buildPresenceState(topic),
        });
      }
      return;
    }

    if (event === 'phx_leave') {
      this.untrackPresence(ws, att, topic);
      att.topics = att.topics.filter((t) => t !== topic);
      delete att.presenceKeyByTopic[topic];
      delete att.lastJoinSelfFlag[topic];
      this.saveAttachment(ws, att);
      this.safeSend(ws, {
        topic,
        event: 'phx_reply',
        payload: { status: 'ok', response: {} },
        ref,
      });
      return;
    }

    if (event === 'broadcast') {
      const excludeSelf = !att.lastJoinSelfFlag[topic];
      this.broadcastToTopic(
        topic,
        {
          topic,
          event: 'broadcast',
          payload,
        },
        excludeSelf ? ws : undefined
      );
      return;
    }

    if (event === 'presence') {
      const pEvent = typeof payload.event === 'string' ? payload.event : '';
      if (pEvent === 'untrack') {
        this.untrackPresence(ws, att, topic);
        this.saveAttachment(ws, att);
        return;
      }

      if (pEvent === 'track') {
        const metaRaw =
          payload.payload && typeof payload.payload === 'object'
            ? (payload.payload as Record<string, unknown>)
            : {};
        const key =
          att.presenceKeyByTopic[topic] ||
          (typeof metaRaw.uid === 'string' ? metaRaw.uid : att.socketId);
        const prevRef = att.presenceRefByTopic[topic];
        const nextRef = makeRefId();
        const nextMeta: Record<string, unknown> = {
          ...metaRaw,
          phx_ref: nextRef,
          ...(prevRef ? { phx_ref_prev: prevRef } : {}),
        };

        const sessionId =
          typeof metaRaw.sessionId === 'string' && metaRaw.sessionId
            ? metaRaw.sessionId
            : '';

        // Evict stale duplicate sockets belonging to the exact same presence key + sessionId
        if (sessionId) {
          for (const other of this.state.getWebSockets()) {
            if (other === ws) continue;
            const otherAtt = this.getAttachment(other);
            const otherKey = otherAtt.presenceKeyByTopic[topic];
            const otherMeta = otherAtt.presenceMetaByTopic[topic];
            if (otherKey === key && otherMeta && otherMeta.sessionId === sessionId) {
              delete otherAtt.presenceMetaByTopic[topic];
              delete otherAtt.presenceRefByTopic[topic];
              this.saveAttachment(other, otherAtt);
              try {
                other.close(1000, 'Replaced by newer session socket');
              } catch {
                // Ignore already-closed zombie socket
              }
            }
          }
        }

        att.presenceKeyByTopic[topic] = key;
        att.presenceRefByTopic[topic] = nextRef;
        att.presenceMetaByTopic[topic] = nextMeta;
        this.saveAttachment(ws, att);

        this.broadcastToTopic(topic, {
          topic,
          event: 'presence_diff',
          payload: {
            joins: { [key]: { metas: [nextMeta] } },
            leaves: {},
          },
        });
      }
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const att = this.getAttachment(ws);
    for (const topic of [...att.topics]) {
      this.untrackPresence(ws, att, topic);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const att = this.getAttachment(ws);
    for (const topic of [...att.topics]) {
      this.untrackPresence(ws, att, topic);
    }
  }
}
