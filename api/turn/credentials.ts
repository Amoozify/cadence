import crypto from 'crypto';

const DEFAULT_SUPABASE_URL = 'https://xbspfygsljovbiwbabac.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

const TURN_TTL_SECONDS = 43200; // 12 hours
const JWT_CACHE_TTL_MS = 3 * 60 * 1000;
const jwtVerifyCache = new Map<string, { userId: string; expiresAt: number }>();

async function verifySupabaseBearerToken(
  authHeader: string | null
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
    if (jwtVerifyCache.size >= 500) {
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

async function handleRequest(request: Request): Promise<Response> {
  const keyId = process.env.CLOUDFLARE_TURN_KEY_ID?.trim() || '';
  const apiToken = process.env.CLOUDFLARE_TURN_API_TOKEN?.trim() || '';

  if (!keyId || !apiToken || !/^[a-zA-Z0-9_-]{8,128}$/.test(keyId)) {
    return Response.json(
      { iceServers: [], configured: false, provider: 'stun-only' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const authUser = await verifySupabaseBearerToken(
    request.headers.get('authorization')
  );
  if (!authUser) {
    return Response.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const safeIdentifier =
    authUser.userId.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64) || 'user';
  const endpoint = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(
    keyId
  )}/credentials/generate-ice-servers`;

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ttl: TURN_TTL_SECONDS,
        customIdentifier: safeIdentifier,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return Response.json(
        {
          error: `Cloudflare TURN API error (${upstream.status})`,
          iceServers: [],
          configured: true,
          provider: 'stun-only',
        },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const data = (await upstream.json()) as { iceServers?: unknown };
    const list = Array.isArray(data?.iceServers)
      ? data.iceServers
      : data?.iceServers
      ? [data.iceServers]
      : [];

    return Response.json(
      {
        iceServers: list,
        configured: list.length > 0,
        provider: list.length > 0 ? 'cloudflare-turn' : 'stun-only',
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate TURN credentials.',
        iceServers: [],
        configured: true,
        provider: 'stun-only',
      },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleRequest(request);
}
