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

const MAX_PAYLOAD_BYTES = 768 * 1024; // 768 KB guard (fits crisp 1080p WebP screen frames)
const MAX_PENDING_CLIENT_FRAMES = 64;
const MAX_FORWARD_BUFFERED_BYTES = 512 * 1024;
const UPSTREAM_CONNECT_TIMEOUT_MS = 8000;
const KEEPALIVE_INTERVAL_MS = 20000;

const DEFAULT_UPSTREAM_REALTIME_WS_URL =
  'wss://voskchat-realtime.forverlaster.workers.dev/ws';

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getUpstreamRealtimeUrl(roomParam: string): string | null {
  const disableBridge =
    String(process.env.REALTIME_DISABLE_BRIDGE || '').toLowerCase() === 'true';
  if (disableBridge) return null;

  const base =
    process.env.REALTIME_UPSTREAM_WS_URL?.trim() ||
    DEFAULT_UPSTREAM_REALTIME_WS_URL;
  try {
    const parsed = new URL(base);
    if (parsed.protocol !== 'wss:' && parsed.protocol !== 'ws:') {
      return null;
    }
    const safeRoom =
      roomParam.replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 120) || 'global';
    parsed.searchParams.set('room', safeRoom);
    return parsed.toString();
  } catch {
    return null;
  }
}

function isMediaRelayFrame(raw: string): boolean {
  return (
    raw.includes('"kind":"audio-pcm"') ||
    raw.includes('"kind":"screen-frame"') ||
    raw.includes('"kind": "audio-pcm"') ||
    raw.includes('"kind": "screen-frame"')
  );
}

/**
 * Built-in Express WebSocket Realtime Hub (/api/realtime).
 *
 * Bridges same-origin clients transparently into the shared Cloudflare Workers +
 * Durable Objects room so users behind restrictive ISPs (without VPN, where
 * *.workers.dev may be blocked or throttled) share the exact same live rooms as
 * users connected directly to the Worker. If the upstream bridge is unreachable
 * or disabled, it automatically falls back to the local in-memory room hub.
 */
export function attachRealtimeWebSocketHub(httpServer: HttpServer): void {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  const clients = new Map<WebSocket, ClientMeta>();
  const topicSockets = new Map<string, Set<WebSocket>>();
  const aliveSockets = new WeakSet<WebSocket>();

  const keepaliveTimer = setInterval(() => {
    wss.clients.forEach((sock) => {
      if (sock.readyState !== WebSocket.OPEN) return;
      if (!aliveSockets.has(sock)) {
        try {
          sock.terminate();
        } catch {
          // Ignore terminate failure
        }
        return;
      }
      aliveSockets.delete(sock);
      try {
        sock.ping();
      } catch {
        // Ignore ping failure
      }
    });
  }, KEEPALIVE_INTERVAL_MS);
  keepaliveTimer.unref?.();

  httpServer.on('close', () => {
    clearInterval(keepaliveTimer);
  });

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
    const dropOnCongestion = isMediaRelayFrame(encoded);
    members.forEach((sock) => {
      if (excludeSocket && sock === excludeSocket) return;
      if (sock.readyState !== WebSocket.OPEN) return;
      if (dropOnCongestion && sock.bufferedAmount > MAX_FORWARD_BUFFERED_BYTES) {
        return;
      }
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

  const handleLocalFrame = (ws: WebSocket, rawText: string): void => {
    const meta = clients.get(ws);
    if (!meta) return;

    let frame: IncomingFrame;
    try {
      frame = JSON.parse(rawText) as IncomingFrame;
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
  };

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(
        req.url || '/',
        `http://${req.headers.host || 'localhost'}`
      );
      if (reqUrl.pathname !== '/api/realtime') {
        return;
      }
      const roomParam = reqUrl.searchParams.get('room') || 'global';
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, roomParam);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, _req: unknown, roomParam = 'global') => {
    aliveSockets.add(ws);
    ws.on('pong', () => {
      aliveSockets.add(ws);
    });

    const meta: ClientMeta = {
      socketId: makeId(),
      topics: new Set<string>(),
      presenceKeyByTopic: new Map<string, string>(),
      presenceRefByTopic: new Map<string, string>(),
      presenceMetaByTopic: new Map<string, Record<string, unknown>>(),
      selfBroadcastTopics: new Set<string>(),
    };
    clients.set(ws, meta);

    const upstreamUrl = getUpstreamRealtimeUrl(
      typeof roomParam === 'string' ? roomParam : 'global'
    );

    let mode: 'connecting' | 'bridged' | 'local' = upstreamUrl
      ? 'connecting'
      : 'local';
    let upstream: WebSocket | null = null;
    let upstreamTimer: NodeJS.Timeout | null = null;
    let upstreamPingTimer: NodeJS.Timeout | null = null;
    const pendingClientFrames: string[] = [];

    let upstreamRetryTimer: NodeJS.Timeout | null = null;
    const clearBridgeTimers = () => {
      if (upstreamTimer) {
        clearTimeout(upstreamTimer);
        upstreamTimer = null;
      }
      if (upstreamPingTimer) {
        clearInterval(upstreamPingTimer);
        upstreamPingTimer = null;
      }
      if (upstreamRetryTimer) {
        clearInterval(upstreamRetryTimer);
        upstreamRetryTimer = null;
      }
    };

    const startUpstreamRecoveryProbe = () => {
      if (!upstreamUrl || upstreamRetryTimer) return;
      upstreamRetryTimer = setInterval(() => {
        if (mode !== 'local' || ws.readyState !== WebSocket.OPEN) {
          if (upstreamRetryTimer) {
            clearInterval(upstreamRetryTimer);
            upstreamRetryTimer = null;
          }
          return;
        }
        const probe = new WebSocket(upstreamUrl, {
          handshakeTimeout: 3500,
        });
        probe.once('open', () => {
          try {
            probe.close();
          } catch {
            // Ignore close error
          }
          if (mode === 'local' && ws.readyState === WebSocket.OPEN) {
            try {
              ws.close(1012, 'Upstream realtime recovered');
            } catch {
              // Ignore close error
            }
          }
        });
        probe.once('error', () => {
          try {
            probe.terminate();
          } catch {
            // Ignore terminate error
          }
        });
      }, 10000);
      upstreamRetryTimer.unref?.();
    };

    const switchToLocalFallback = () => {
      if (mode === 'local' || ws.readyState !== WebSocket.OPEN) return;
      clearBridgeTimers();
      mode = 'local';
      if (upstream) {
        try {
          upstream.close();
        } catch {
          // Ignore close error
        }
        upstream = null;
      }
      while (pendingClientFrames.length > 0) {
        const frame = pendingClientFrames.shift();
        if (frame) handleLocalFrame(ws, frame);
      }
      startUpstreamRecoveryProbe();
    };

    if (upstreamUrl) {
      try {
        upstream = new WebSocket(upstreamUrl, {
          maxPayload: MAX_PAYLOAD_BYTES,
          handshakeTimeout: UPSTREAM_CONNECT_TIMEOUT_MS,
        });

        upstreamTimer = setTimeout(() => {
          if (mode === 'connecting') {
            switchToLocalFallback();
          }
        }, UPSTREAM_CONNECT_TIMEOUT_MS);

        upstream.on('open', () => {
          if (mode !== 'connecting' || ws.readyState !== WebSocket.OPEN) {
            try {
              upstream?.close();
            } catch {
              // Ignore close error
            }
            return;
          }
          clearBridgeTimers();
          mode = 'bridged';

          while (pendingClientFrames.length > 0) {
            const frame = pendingClientFrames.shift();
            if (frame && upstream?.readyState === WebSocket.OPEN) {
              try {
                upstream.send(frame);
              } catch {
                break;
              }
            }
          }

          upstreamPingTimer = setInterval(() => {
            if (upstream?.readyState === WebSocket.OPEN) {
              try {
                upstream.ping();
              } catch {
                // Ignore ping failure
              }
            }
          }, KEEPALIVE_INTERVAL_MS);
          upstreamPingTimer.unref?.();
        });

        upstream.on('message', (data) => {
          if (mode !== 'bridged' || ws.readyState !== WebSocket.OPEN) return;
          const text = String(data);
          if (
            isMediaRelayFrame(text) &&
            ws.bufferedAmount > MAX_FORWARD_BUFFERED_BYTES
          ) {
            return;
          }
          try {
            ws.send(text);
          } catch {
            // Ignore send error
          }
        });

        upstream.on('error', () => {
          if (mode === 'connecting') {
            switchToLocalFallback();
          }
        });

        upstream.on('close', () => {
          clearBridgeTimers();
          if (mode === 'connecting') {
            switchToLocalFallback();
          } else if (mode === 'bridged' && ws.readyState === WebSocket.OPEN) {
            // Close client so it reconnects cleanly and re-syncs room state
            try {
              ws.close(1012, 'Upstream realtime reconnecting');
            } catch {
              // Ignore close error
            }
          }
        });
      } catch {
        switchToLocalFallback();
      }
    }

    ws.on('message', (raw) => {
      aliveSockets.add(ws);
      const text = String(raw);
      if (mode === 'bridged') {
        if (upstream && upstream.readyState === WebSocket.OPEN) {
          if (
            isMediaRelayFrame(text) &&
            upstream.bufferedAmount > MAX_FORWARD_BUFFERED_BYTES
          ) {
            return;
          }
          try {
            upstream.send(text);
          } catch {
            // Ignore send error
          }
        }
        return;
      }

      if (mode === 'connecting') {
        if (pendingClientFrames.length < MAX_PENDING_CLIENT_FRAMES) {
          pendingClientFrames.push(text);
        }
        return;
      }

      handleLocalFrame(ws, text);
    });

    const handleClientClose = () => {
      clearBridgeTimers();
      if (upstream) {
        try {
          upstream.close();
        } catch {
          // Ignore close error
        }
        upstream = null;
      }
      cleanupSocket(ws);
    };

    ws.on('close', handleClientClose);
    ws.on('error', handleClientClose);
  });
}
