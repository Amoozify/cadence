import crypto from 'crypto';
import type { Express, Request, Response } from 'express';

const DEFAULT_SUPABASE_URL = 'https://xbspfygsljovbiwbabac.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

const MAX_CHAT_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_PROFILE_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
const PRESIGN_EXPIRES_SECONDS = 300; // 5 minutes

type UploadCategory = 'chat' | 'avatar' | 'banner' | 'pulse' | 'story' | 'server';
const ALLOWED_CATEGORIES = new Set<UploadCategory>([
  'chat',
  'avatar',
  'banner',
  'pulse',
  'story',
  'server',
]);

const JWT_CACHE_TTL_MS = 3 * 60 * 1000;
const jwtVerifyCache = new Map<string, { userId: string; expiresAt: number }>();

const UNSAFE_INLINE_MIMES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'text/javascript',
  'application/javascript',
  'application/x-javascript',
]);

interface R2Config {
  host: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string;
}

function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || '';
  const rawPublicUrl = process.env.R2_PUBLIC_URL?.trim() || '';
  const rawEndpoint = process.env.R2_ENDPOINT?.trim() || '';

  if (
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !rawPublicUrl ||
    (!accountId && !rawEndpoint)
  ) {
    return null;
  }

  let host = '';
  if (rawEndpoint) {
    try {
      const ep = new URL(rawEndpoint);
      if (ep.protocol !== 'https:') return null;
      host = ep.host;
    } catch {
      return null;
    }
  } else {
    if (!/^[a-f0-9]{16,64}$/i.test(accountId)) return null;
    host = `${accountId}.r2.cloudflarestorage.com`;
  }

  let publicBaseUrl = '';
  try {
    const pub = new URL(rawPublicUrl);
    if (pub.protocol !== 'https:') return null;
    publicBaseUrl = pub.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }

  if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucketName)) {
    return null;
  }

  return {
    host,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicBaseUrl,
  };
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

export function createR2PresignedPutUrl(params: {
  host: string;
  bucketName: string;
  objectKey: string;
  accessKeyId: string;
  secretAccessKey: string;
  contentType: string;
  expiresSeconds?: number;
  now?: Date;
}): string {
  const expires = Math.max(
    60,
    Math.min(3600, params.expiresSeconds ?? PRESIGN_EXPIRES_SECONDS)
  );
  const { amzDate, dateStamp } = formatAmzDate(params.now ?? new Date());
  const region = 'auto';
  const service = 's3';
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const encodedKey = params.objectKey
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
  const canonicalUri = `/${encodeRfc3986(params.bucketName)}/${encodedKey}`;

  const queryEntries: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${params.accessKeyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', 'content-type;host'],
  ];
  queryEntries.sort(([a], [b]) => a.localeCompare(b));
  const canonicalQueryString = queryEntries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&');

  const canonicalHeaders = `content-type:${params.contentType}\nhost:${params.host}\n`;
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    'content-type;host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign, 'utf8')
    .digest('hex');

  return `https://${params.host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}

function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() || 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  const trimmed = cleaned.replace(/^\.+/, '').slice(-80);
  return trimmed || 'file';
}

function sanitizeContentType(
  rawType: unknown,
  category: UploadCategory
): string | null {
  const raw =
    typeof rawType === 'string'
      ? rawType.split(';')[0].trim().toLowerCase()
      : '';
  const validMimePattern = /^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/;

  if (category === 'avatar' || category === 'banner' || category === 'server') {
    if (!validMimePattern.test(raw) || !raw.startsWith('image/')) {
      return null;
    }
    if (UNSAFE_INLINE_MIMES.has(raw)) {
      return null;
    }
    return raw;
  }

  if (category === 'pulse' || category === 'story') {
    if (
      !validMimePattern.test(raw) ||
      (!raw.startsWith('image/') && !raw.startsWith('video/')) ||
      UNSAFE_INLINE_MIMES.has(raw)
    ) {
      return null;
    }
    return raw;
  }

  if (!raw || !validMimePattern.test(raw) || UNSAFE_INLINE_MIMES.has(raw)) {
    return 'application/octet-stream';
  }
  return raw;
}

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

export function registerR2Routes(app: Express): void {
  app.post('/api/r2/presign', async (req: Request, res: Response) => {
    const config = getR2Config();
    if (!config) {
      res.status(503).json({
        error: 'Cloudflare R2 storage is not configured on the server.',
      });
      return;
    }

    const authUser = await verifySupabaseBearerToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = (req.body ?? {}) as {
      filename?: unknown;
      contentType?: unknown;
      size?: unknown;
      category?: unknown;
    };

    const rawCategory =
      typeof body.category === 'string' ? body.category.trim() : 'chat';
    if (!ALLOWED_CATEGORIES.has(rawCategory as UploadCategory)) {
      res.status(400).json({ error: 'Invalid upload category.' });
      return;
    }
    const category = rawCategory as UploadCategory;

    const size = Number(body.size);
    const maxBytes =
      category === 'chat' || category === 'pulse' || category === 'story'
        ? MAX_CHAT_UPLOAD_BYTES
        : MAX_PROFILE_UPLOAD_BYTES;
    if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
      res.status(400).json({
        error: `File size must be between 1 byte and ${Math.round(
          maxBytes / 1024 / 1024
        )} MB.`,
      });
      return;
    }

    const contentType = sanitizeContentType(body.contentType, category);
    if (!contentType) {
      res.status(400).json({
        error:
          category === 'pulse' || category === 'story'
            ? 'Unsupported media type. Use an image, GIF, or video.'
            : 'Unsupported image content type for profile or server media.',
      });
      return;
    }

    const rawFilename =
      typeof body.filename === 'string' ? body.filename : 'file';
    const safeName = sanitizeFilename(rawFilename);
    const safeUid = authUser.userId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const nonce = crypto.randomBytes(6).toString('hex');
    const objectKey = `${category}/${safeUid}/${Date.now()}_${nonce}_${safeName}`;

    const uploadUrl = createR2PresignedPutUrl({
      host: config.host,
      bucketName: config.bucketName,
      objectKey,
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      contentType,
      expiresSeconds: PRESIGN_EXPIRES_SECONDS,
    });

    const encodedPublicPath = objectKey
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const publicUrl = `${config.publicBaseUrl}/${encodedPublicPath}`;

    res.json({
      uploadUrl,
      publicUrl,
      objectKey,
      contentType,
      expiresIn: PRESIGN_EXPIRES_SECONDS,
    });
  });
}
