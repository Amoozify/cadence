import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';

interface ClientMeta {
  socketId: string;
  topics: Set<string>;
  presenceKeyByTopic: Map<string, string>;
  presenceRefByTopic: Map<string, string>;
  presenceMetaByTopic: Map<string, Record<string, unknown>>;
  selfBroadcastTopics: Set<string>;
}

interface IncomingFrame {
  topic?: string;
  event?: string;
  ref?: string;
  payload?: Record<string, unknown>;
}

const MAX_PAYLOAD_BYTES = 256 * 1024; // 256 KB guard

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Built-in Express WebSocket Realtime Hub (/api/realtime).
 * Used automatically when VITE_REALTIME_WS_URL is not pointed at a Cloudflare Worker,
 * keeping realtime traffic completely off Supabase Realtime with zero extra setup.
 */
export function attachRealtimeWebSocketHub(httpServer: HttpServer): void {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  const clients = new Map<WebSocket, ClientMeta>();
  const topicSockets = new Map<string, Set<WebSocket>>();

  const getOrCreateTopicSet = (topic: string): Set<WebSocket> => {
    let set = topicSockets.get(topic);
    if (!set) {
      set = new Set<WebSocket>();
      topicSockets.set(topic, set);
    }
    return set;
  };

  const safeSend = (ws: WebSocket, payload: unknown): void => {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore closed socket send failures
    }
  };

  const broadcastToTopic = (
    topic: string,
    payload: unknown,
    excludeSocket?: WebSocket
  ): void => {
    const members = topicSockets.get(topic);
    if (!members || members.size === 0) return;
    const encoded = JSON.stringify(payload);
    members.forEach((sock) => {
      if (excludeSocket && sock === excludeSocket) return;
      if (sock.readyState !== WebSocket.OPEN) return;
      try {
        sock.send(encoded);
      } catch {
        // Ignore send errors
      }
    });
  };

  const buildPresenceState = (
    topic: string
  ): Record<string, { metas: Record<string, unknown>[] }> => {
    const state: Record<string, { metas: Record<string, unknown>[] }> = {};
    const members = topicSockets.get(topic);
    if (!members) return state;
    members.forEach((sock) => {
      const meta = clients.get(sock);
      if (!meta) return;
      const key = meta.presenceKeyByTopic.get(topic);
      const entry = meta.presenceMetaByTopic.get(topic);
      if (!key || !entry) return;
      if (!state[key]) {
        state[key] = { metas: [] };
      }
      state[key].metas.push(entry);
    });
    return state;
  };

  const untrackPresence = (ws: WebSocket, topic: string): void => {
    const meta = clients.get(ws);
    if (!meta) return;
    const key = meta.presenceKeyByTopic.get(topic);
    const entry = meta.presenceMetaByTopic.get(topic);
    if (!key || !entry) return;

    meta.presenceMetaByTopic.delete(topic);
    meta.presenceRefByTopic.delete(topic);

    broadcastToTopic(topic, {
      topic,
      event: 'presence_diff',
      payload: {
        joins: {},
        leaves: { [key]: { metas: [entry] } },
      },
    });
  };

  const cleanupSocket = (ws: WebSocket): void => {
    const meta = clients.get(ws);
    if (!meta) return;
    Array.from(meta.topics).forEach((topic) => {
      untrackPresence(ws, topic);
      const set = topicSockets.get(topic);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          topicSockets.delete(topic);
        }
      }
    });
    clients.delete(ws);
  };

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (reqUrl.pathname !== '/api/realtime') {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = {
      socketId: makeId(),
      topics: new Set<string>(),
      presenceKeyByTopic: new Map<string, string>(),
      presenceRefByTopic: new Map<string, string>(),
      presenceMetaByTopic: new Map<string, Record<string, unknown>>(),
      selfBroadcastTopics: new Set<string>(),
    };
    clients.set(ws, meta);

    ws.on('message', (raw) => {
      let frame: IncomingFrame;
      try {
        frame = JSON.parse(String(raw)) as IncomingFrame;
      } catch {
        return;
      }

      const topic = typeof frame.topic === 'string' ? frame.topic : '';
      const event = typeof frame.event === 'string' ? frame.event : '';
      const ref = typeof frame.ref === 'string' ? frame.ref : undefined;
      const payload =
        frame.payload && typeof frame.payload === 'object' ? frame.payload : {};

      if (event === 'heartbeat' || topic === 'phoenix') {
        safeSend(ws, {
          topic: 'phoenix',
          event: 'phx_reply',
          payload: { status: 'ok', response: {} },
          ref,
        });
        return;
      }

      if (!topic) return;

      if (event === 'access_token') {
        safeSend(ws, {
          topic,
          event: 'phx_reply',
          payload: { status: 'ok', response: {} },
          ref,
        });
        return;
      }

      if (event === 'phx_join') {
        meta.topics.add(topic);
        getOrCreateTopicSet(topic).add(ws);

        const config = (payload.config ?? {}) as {
          broadcast?: { self?: boolean };
          presence?: { enabled?: boolean; key?: string };
        };
        if (config.broadcast?.self) {
          meta.selfBroadcastTopics.add(topic);
        } else {
          meta.selfBroadcastTopics.delete(topic);
        }
        if (config.presence?.key) {
          meta.presenceKeyByTopic.set(
            topic,
            String(config.presence.key).slice(0, 128)
          );
        }

        safeSend(ws, {
          topic,
          event: 'phx_reply',
          payload: { status: 'ok', response: {} },
          ref,
        });

        if (config.presence?.enabled !== false) {
          safeSend(ws, {
            topic,
            event: 'presence_state',
            payload: buildPresenceState(topic),
          });
        }
        return;
      }

      if (event === 'phx_leave') {
        untrackPresence(ws, topic);
        meta.topics.delete(topic);
        meta.presenceKeyByTopic.delete(topic);
        meta.selfBroadcastTopics.delete(topic);
        const set = topicSockets.get(topic);
        if (set) {
          set.delete(ws);
          if (set.size === 0) topicSockets.delete(topic);
        }
        safeSend(ws, {
          topic,
          event: 'phx_reply',
          payload: { status: 'ok', response: {} },
          ref,
        });
        return;
      }

      if (event === 'broadcast') {
        const excludeSelf = !meta.selfBroadcastTopics.has(topic);
        broadcastToTopic(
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
          untrackPresence(ws, topic);
          return;
        }
        if (pEvent === 'track') {
          const metaRaw =
            payload.payload && typeof payload.payload === 'object'
              ? (payload.payload as Record<string, unknown>)
              : {};
          const key =
            meta.presenceKeyByTopic.get(topic) ||
            (typeof metaRaw.uid === 'string' ? metaRaw.uid : meta.socketId);
          const prevRef = meta.presenceRefByTopic.get(topic);
          const nextRef = makeId();
          const nextMeta: Record<string, unknown> = {
            ...metaRaw,
            phx_ref: nextRef,
            ...(prevRef ? { phx_ref_prev: prevRef } : {}),
          };

          meta.presenceKeyByTopic.set(topic, key);
          meta.presenceRefByTopic.set(topic, nextRef);
          meta.presenceMetaByTopic.set(topic, nextMeta);

          broadcastToTopic(topic, {
            topic,
            event: 'presence_diff',
            payload: {
              joins: { [key]: { metas: [nextMeta] } },
              leaves: {},
            },
          });
        }
      }
    });

    ws.on('close', () => cleanupSocket(ws));
    ws.on('error', () => cleanupSocket(ws));
  });
}
