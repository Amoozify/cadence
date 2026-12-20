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

/**
 * Resolves the active realtime WebSocket endpoint in priority order:
 * 1. Dedicated Cloudflare Workers + Durable Objects relay (`VITE_REALTIME_WS_URL` or default deployed hub)
 * 2. Built-in Express WebSocket hub (`/api/realtime`) when running full-stack Node
 * 3. Supabase Realtime (fallback only, with postgres_changes & media relay disabled)
 */
export function resolveRealtimeEndpoint(
  room = 'global',
  preferFallback = false
): RealtimeEndpoint {
  const disableDefaultCf =
    typeof import.meta !== 'undefined' &&
    String(import.meta.env?.VITE_DISABLE_DEFAULT_CLOUDFLARE_REALTIME || '').toLowerCase() ===
      'true';
  const envCfUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_REALTIME_WS_URL
      ? String(import.meta.env.VITE_REALTIME_WS_URL).trim()
      : '';
  const cfUrl = envCfUrl || (disableDefaultCf ? '' : DEFAULT_CLOUDFLARE_REALTIME_WS_URL);

  if (cfUrl && !preferFallback) {
    try {
      const parsed = new URL(cfUrl);
      if (parsed.protocol === 'wss:' || parsed.protocol === 'ws:') {
        if (!parsed.searchParams.has('room')) {
          parsed.searchParams.set('room', room);
        }
        return { url: parsed.toString(), transport: 'cloudflare' };
      }
    } catch {
      // Fall through if env URL is malformed
    }
  }

  // In full-stack Express mode (dev/prod), connect to /api/realtime to avoid Supabase Realtime egress
  const disableAppWs =
    typeof import.meta !== 'undefined' &&
    String(import.meta.env?.VITE_DISABLE_APP_REALTIME || '').toLowerCase() === 'true';

  if (!preferFallback && !disableAppWs && typeof window !== 'undefined' && window.location?.host) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return {
      url: `${proto}//${window.location.host}/api/realtime?room=${encodeURIComponent(room)}`,
      transport: 'app-ws',
    };
  }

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
 * Dedicated flag controlling whether Realtime clients may fall back to Supabase Realtime
 * if Cloudflare Workers (`VITE_REALTIME_WS_URL`) and `/api/realtime` are unavailable.
 * Disabled by default to guarantee ZERO unexpected Supabase Realtime egress.
 */
export function isSupabaseRealtimeFallbackEnabled(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    String(import.meta.env?.VITE_ENABLE_SUPABASE_REALTIME_FALLBACK || '').toLowerCase() ===
      'true'
  );
}

/**
 * Supabase `postgres_changes` subscribes to REPLICA IDENTITY FULL WAL events and multiplies
 * egress across every online client. Off by default; enable only if explicitly needed.
 */
export function isSupabasePostgresChangesEnabled(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    String(import.meta.env?.VITE_ENABLE_SUPABASE_POSTGRES_CHANGES || '').toLowerCase() ===
      'true'
  );
}
