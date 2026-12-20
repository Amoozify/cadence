import crypto from 'crypto';
import type { Express, Request, Response } from 'express';

const DEFAULT_SUPABASE_URL = 'https://xbspfygsljovbiwbabac.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

const TURN_TTL_SECONDS = 43200; // 12 hours
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 500;
const JWT_CACHE_TTL_MS = 3 * 60 * 1000;

interface TurnIceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

interface CacheEntry {
  iceServers: TurnIceServer[];
  expiresAt: number;
}

const credentialCache = new Map<string, CacheEntry>();
const jwtVerifyCache = new Map<string, { userId: string; expiresAt: number }>();
let cloudflareCookie = '';

async function verifySupabaseBearerToken(
  authHeader: string | undefined
): Promise<{ userId: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 20) {
    return null;
  }

  const cacheKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = jwtVerifyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { userId: cached.userId };
  }

  const supabaseUrl = (
    process.env.SUPABASE_URL?.trim() || DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, '');
  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY?.trim() || DEFAULT_SUPABASE_ANON_KEY;

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: unknown };
    if (typeof data.id !== 'string' || !data.id.trim()) {
      return null;
    }
    const userId = data.id.trim();
    if (jwtVerifyCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = jwtVerifyCache.keys().next().value;
      if (typeof oldest === 'string') jwtVerifyCache.delete(oldest);
    }
    jwtVerifyCache.set(cacheKey, {
      userId,
      expiresAt: Date.now() + JWT_CACHE_TTL_MS,
    });
    return { userId };
  } catch {
    return null;
  }
}

function getCloudflareTurnConfig(): {
  keyId: string;
  apiToken: string;
} | null {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim() || '';
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim() || '';
  if (!keyId || !apiToken) return null;
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(keyId)) return null;
  return { keyId, apiToken };
}

function normalizeIceServers(raw: unknown): TurnIceServer[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const valid: TurnIceServer[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const urls =
      typeof rec.urls === 'string'
        ? rec.urls
        : Array.isArray(rec.urls)
        ? rec.urls.filter((u): u is string => typeof u === 'string' && u.length > 0)
        : [];
    if ((typeof urls === 'string' && !urls) || (Array.isArray(urls) && urls.length === 0)) {
      continue;
    }
    const server: TurnIceServer = { urls };
    if (typeof rec.username === 'string' && rec.username) {
      server.username = rec.username;
    }
    if (typeof rec.credential === 'string' && rec.credential) {
      server.credential = rec.credential;
    }
    valid.push(server);
  }
  return valid;
}

export async function generateCloudflareTurnCredentials(
  userId: string
): Promise<{
  iceServers: TurnIceServer[];
  configured: boolean;
  provider: 'cloudflare-turn' | 'stun-only';
}> {
  const config = getCloudflareTurnConfig();
  if (!config) {
    return { iceServers: [], configured: false, provider: 'stun-only' };
  }

  const safeIdentifier = userId.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64) || 'user';
  const cached = credentialCache.get(safeIdentifier);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      iceServers: cached.iceServers,
      configured: true,
      provider: 'cloudflare-turn',
    };
  }

  const endpoint = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(
    config.keyId
  )}/credentials/generate-ice-servers`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiToken}`,
    'Content-Type': 'application/json',
  };
  if (cloudflareCookie) {
    headers.Cookie = cloudflareCookie;
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ttl: TURN_TTL_SECONDS,
      customIdentifier: safeIdentifier,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!upstream.ok) {
    throw new Error(`Cloudflare TURN API error (${upstream.status})`);
  }

  const setCookie = upstream.headers.get('set-cookie');
  if (setCookie) {
    const firstPair = setCookie.split(';')[0]?.trim();
    if (firstPair) cloudflareCookie = firstPair;
  }

  const data = (await upstream.json()) as { iceServers?: unknown };
  const iceServers = normalizeIceServers(data?.iceServers);
  if (iceServers.length === 0) {
    throw new Error('Cloudflare TURN API returned no ICE servers.');
  }

  if (credentialCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = credentialCache.keys().next().value;
    if (typeof firstKey === 'string') {
      credentialCache.delete(firstKey);
    }
  }
  credentialCache.set(safeIdentifier, {
    iceServers,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return {
    iceServers,
    configured: true,
    provider: 'cloudflare-turn',
  };
}

export function registerTurnRoutes(app: Express): void {
  const handleTurnRequest = async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const config = getCloudflareTurnConfig();
    if (!config) {
      res.status(200).json({
        iceServers: [],
        configured: false,
        provider: 'stun-only',
      });
      return;
    }

    const authUser = await verifySupabaseBearerToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const result = await generateCloudflareTurnCredentials(authUser.userId);
      res.status(200).json(result);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate TURN credentials.',
        iceServers: [],
        configured: true,
        provider: 'stun-only',
      });
    }
  };

  app.get('/api/turn/credentials', handleTurnRequest);
  app.post('/api/turn/credentials', handleTurnRequest);
}
