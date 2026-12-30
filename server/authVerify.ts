import crypto from 'crypto';

const DEFAULT_SUPABASE_URL = 'https://xbspfygsljovbiwbabac.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

const MAX_CACHE_ENTRIES = 500;
const MAX_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes max

const jwtVerifyCache = new Map<string, { userId: string; expiresAt: number }>();

export type AuthVerifyResult =
  | { ok: true; userId: string; source: 'local-jwt' | 'cache' | 'remote' }
  | { ok: false; status: 401 | 503; error: string };

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const padded = segment
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(segment.length / 4) * 4, '=');
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readJwtExpMs(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const payload = decodeBase64UrlJson(parts[1]);
  return typeof payload?.exp === 'number' && Number.isFinite(payload.exp)
    ? payload.exp * 1000
    : null;
}

/**
 * Verifies an HS256 JWT locally using SUPABASE_JWT_SECRET (zero Supabase HTTP egress).
 */
function verifyHs256JwtLocally(token: string, secret: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  const header = decodeBase64UrlJson(headerB64);
  if (!header || header.alg !== 'HS256') return null;

  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(signingInput, 'utf8')
    .digest();

  let providedSig: Buffer;
  try {
    const padded = signatureB64
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(signatureB64.length / 4) * 4, '=');
    providedSig = Buffer.from(padded, 'base64');
  } catch {
    return null;
  }

  if (
    providedSig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(providedSig, expectedSig)
  ) {
    return null;
  }

  const payload = decodeBase64UrlJson(payloadB64);
  if (!payload) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 30) return null;
  if (typeof payload.sub !== 'string' || !payload.sub.trim()) return null;

  return payload.sub.trim();
}

export async function verifyBearerToken(
  authHeader: string | undefined
): Promise<AuthVerifyResult> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length < 20) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }

  // Fast path: zero Supabase API calls when SUPABASE_JWT_SECRET is configured
  const jwtSecret = process.env.SUPABASE_JWT_SECRET?.trim() || '';
  if (jwtSecret) {
    const userId = verifyHs256JwtLocally(token, jwtSecret);
    if (!userId) {
      return { ok: false, status: 401, error: 'Invalid or expired session token.' };
    }
    return { ok: true, userId, source: 'local-jwt' };
  }

  const cacheKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = jwtVerifyCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, userId: cached.userId, source: 'cache' };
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
    if (res.status === 429 || res.status >= 500) {
      return {
        ok: false,
        status: 503,
        error:
          'Auth provider is temporarily rate-limited. Set SUPABASE_JWT_SECRET on the server to verify sessions locally with zero Supabase Auth calls.',
      };
    }
    if (!res.ok) {
      return { ok: false, status: 401, error: 'Authentication required.' };
    }
    const data = (await res.json()) as { id?: unknown };
    if (typeof data.id !== 'string' || !data.id.trim()) {
      return { ok: false, status: 401, error: 'Authentication required.' };
    }
    const userId = data.id.trim();
    const expMs = readJwtExpMs(token);
    const cacheUntil = Math.min(
      Date.now() + MAX_CACHE_TTL_MS,
      expMs ? Math.max(Date.now() + 30_000, expMs - 10_000) : Date.now() + MAX_CACHE_TTL_MS
    );
    if (jwtVerifyCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = jwtVerifyCache.keys().next().value;
      if (typeof oldest === 'string') jwtVerifyCache.delete(oldest);
    }
    jwtVerifyCache.set(cacheKey, { userId, expiresAt: cacheUntil });
    return { ok: true, userId, source: 'remote' };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Unable to reach auth provider right now.',
    };
  }
}
