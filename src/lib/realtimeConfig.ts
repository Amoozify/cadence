import { SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase';

export type RealtimeTransport = 'cloudflare' | 'app-ws' | 'supabase';

export interface RealtimeEndpoint {
  url: string;
  transport: RealtimeTransport;
}

/**
 * Default shared Cloudflare Workers + Durable Objects realtime hub.
 * Override anytime via VITE_REALTIME_WS_URL.
 */
const DEFAULT_CLOUDFLARE_REALTIME_WS_URL =
  'wss://voskchat-realtime.forverlaster.workers.dev/ws';

function buildCloudflareEndpoint(
  cfUrl: string,
  room: string
): RealtimeEndpoint | null {
  try {
    const parsed = new URL(cfUrl);
    if (parsed.protocol === 'wss:' || parsed.protocol === 'ws:') {
      if (!parsed.searchParams.has('room')) {
        parsed.searchParams.set('room', room);
      }
      return { url: parsed.toString(), transport: 'cloudflare' };
    }
  } catch {
    // Ignore malformed URL
  }
  return null;
}

function buildAppWsEndpoint(room: string): RealtimeEndpoint | null {
  if (typeof window === 'undefined' || !window.location?.host) {
    return null;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return {
    url: `${proto}//${window.location.host}/api/realtime?room=${encodeURIComponent(room)}`,
    transport: 'app-ws',
  };
}

function buildSupabaseEndpoint(): RealtimeEndpoint {
  const base = SUPABASE_URL.replace(/^https:\/\//i, 'wss://').replace(
    /^http:\/\//i,
    'ws://'
  );
  return {
    url: `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(
      SUPABASE_ANON_KEY
    )}&vsn=1.0.0`,
    transport: 'supabase',
  };
}

/**
 * Returns the ordered list of realtime WebSocket transports to try:
 * 1. Explicit `VITE_REALTIME_WS_URL` (if set) -> `app-ws` same-origin bridge
 * 2. Otherwise: `app-ws` same-origin bridge FIRST (works WITHOUT VPN even when
 *    ISPs block `*.workers.dev`; the server bridges straight into the shared
 *    Cloudflare Durable Object room) -> direct `cloudflare` Worker fallback
 * 3. Optional Supabase Realtime (only when explicitly enabled)
 */
export function resolveRealtimeEndpointOrder(
  room = 'global'
): RealtimeEndpoint[] {
  const disableDefaultCf =
    typeof import.meta !== 'undefined' &&
    String(
      import.meta.env?.VITE_DISABLE_DEFAULT_CLOUDFLARE_REALTIME || ''
    ).toLowerCase() === 'true';
  const envCfUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_REALTIME_WS_URL
      ? String(import.meta.env.VITE_REALTIME_WS_URL).trim()
      : '';
  const disableAppWs =
    typeof import.meta !== 'undefined' &&
    String(import.meta.env?.VITE_DISABLE_APP_REALTIME || '').toLowerCase() ===
      'true';

  const cfUrl =
    envCfUrl || (disableDefaultCf ? '' : DEFAULT_CLOUDFLARE_REALTIME_WS_URL);
  const cfEndpoint = cfUrl ? buildCloudflareEndpoint(cfUrl, room) : null;
  const appWsEndpoint = !disableAppWs ? buildAppWsEndpoint(room) : null;

  const order: RealtimeEndpoint[] = [];
  if (envCfUrl) {
    if (cfEndpoint) order.push(cfEndpoint);
    if (appWsEndpoint) order.push(appWsEndpoint);
  } else {
    if (appWsEndpoint) order.push(appWsEndpoint);
    if (cfEndpoint) order.push(cfEndpoint);
  }

  if (order.length === 0 || isSupabaseRealtimeFallbackEnabled()) {
    order.push(buildSupabaseEndpoint());
  }
  return order;
}

/**
 * Dedicated endpoint resolver for Voice WebRTC signaling (`hello`, `sdp`, `ice`, `bye`).
 * Defaults to Supabase Realtime signaling-only (raw `audio-pcm` and `screen-frame`
 * relay are strictly blocked on Supabase in VoiceWebRtcManager, so egress stays near zero
 * while ALL users — including ISPs that drop `*.workers.dev` with code 1006 — share the
 * exact same signaling room). Set `VITE_VOICE_USE_CLOUDFLARE_SIGNALING=true` to use the
 * Cloudflare Worker signaling order instead.
 */
export function resolveVoiceSignalingEndpointOrder(
  room = 'voice'
): RealtimeEndpoint[] {
  const useCloudflare =
    typeof import.meta !== 'undefined' &&
    String(
      import.meta.env?.VITE_VOICE_USE_CLOUDFLARE_SIGNALING || ''
    ).toLowerCase() === 'true';
  if (useCloudflare) {
    return resolveRealtimeEndpointOrder(room);
  }
  return [buildSupabaseEndpoint()];
}

/**
 * Resolves the active realtime WebSocket endpoint in priority order.
 */
export function resolveRealtimeEndpoint(
  room = 'global',
  preferFallback = false
): RealtimeEndpoint {
  const order = resolveRealtimeEndpointOrder(room);
  if (preferFallback && order.length > 1) {
    return order[order.length - 1];
  }
  return order[0] ?? buildSupabaseEndpoint();
}

/**
 * Dedicated flag controlling whether Realtime clients may fall back to Supabase Realtime
 * if Cloudflare Workers (`VITE_REALTIME_WS_URL`) and `/api/realtime` are unavailable.
 * Disabled by default to guarantee ZERO unexpected Supabase Realtime egress.
 */
export function isSupabaseRealtimeFallbackEnabled(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    String(
      import.meta.env?.VITE_ENABLE_SUPABASE_REALTIME_FALLBACK || ''
    ).toLowerCase() === 'true'
  );
}

/**
 * Supabase `postgres_changes` subscribes to REPLICA IDENTITY FULL WAL events and multiplies
 * egress across every online client. Off by default; enable only if explicitly needed.
 */
export function isSupabasePostgresChangesEnabled(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    String(
      import.meta.env?.VITE_ENABLE_SUPABASE_POSTGRES_CHANGES || ''
    ).toLowerCase() === 'true'
  );
}
