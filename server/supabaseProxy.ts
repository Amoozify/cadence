import type { NextFunction, Request, Response } from 'express';

const DEFAULT_SUPABASE_URL = 'https://xbspfygsljovbiwbabac.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';

const ALLOWED_PATH_PREFIXES = ['/auth/v1/', '/rest/v1/', '/storage/v1/'];

const FORWARDED_REQUEST_HEADERS = [
  'apikey',
  'authorization',
  'content-type',
  'prefer',
  'accept',
  'range',
  'x-client-info',
  'accept-profile',
  'content-profile',
  'if-match',
  'if-none-match',
];

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-range',
  'content-disposition',
  'cache-control',
  'date',
  'etag',
  'x-total-count',
  'preference-applied',
  'location',
];

export function isAllowedSupabaseProxyPath(subpath: string): boolean {
  if (!subpath || subpath.includes('..') || subpath.includes('\\')) {
    return false;
  }
  return ALLOWED_PATH_PREFIXES.some((prefix) => subpath.startsWith(prefix));
}

function getUpstreamSupabaseOrigin(): string {
  return (process.env.SUPABASE_URL?.trim() || DEFAULT_SUPABASE_URL).replace(
    /\/+$/,
    ''
  );
}

function getFallbackAnonKey(): string {
  return process.env.SUPABASE_ANON_KEY?.trim() || DEFAULT_SUPABASE_ANON_KEY;
}

async function readRawRequestBody(req: Request): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return undefined;
  }
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body, 'utf8');
  }
  if (req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
    return Buffer.from(JSON.stringify(req.body), 'utf8');
  }

  return await new Promise<Buffer | undefined>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer | string) => {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    });
    req.on('end', () => {
      resolve(chunks.length > 0 ? Buffer.concat(chunks) : undefined);
    });
    req.on('error', reject);
  });
}

export async function supabaseProxyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const originalUrl = req.originalUrl || req.url || '';
  const mountIdx = originalUrl.indexOf('/api/supabase');
  const subpathAndQuery =
    mountIdx >= 0
      ? originalUrl.slice(mountIdx + '/api/supabase'.length)
      : req.url || '/';

  const qIdx = subpathAndQuery.indexOf('?');
  const pathOnly = qIdx >= 0 ? subpathAndQuery.slice(0, qIdx) : subpathAndQuery;

  if (!isAllowedSupabaseProxyPath(pathOnly)) {
    if (pathOnly === '' || pathOnly === '/') {
      res.status(400).json({ error: 'Missing Supabase API path.' });
      return;
    }
    next();
    return;
  }

  const upstreamUrl = `${getUpstreamSupabaseOrigin()}${subpathAndQuery}`;

  try {
    const headers: Record<string, string> = {};
    for (const key of FORWARDED_REQUEST_HEADERS) {
      const val = req.headers[key];
      if (typeof val === 'string' && val.length > 0) {
        headers[key] = val;
      } else if (Array.isArray(val) && val.length > 0) {
        headers[key] = val.join(', ');
      }
    }
    if (!headers.apikey) {
      headers.apikey = getFallbackAnonKey();
    }

    const body = await readRawRequestBody(req);
    const upstream = await fetch(upstreamUrl, {
      method: req.method,
      headers,
      body: body ? new Uint8Array(body) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });

    res.status(upstream.status);
    for (const headerName of FORWARDED_RESPONSE_HEADERS) {
      const val = upstream.headers.get(headerName);
      if (val) {
        res.setHeader(headerName, val);
      }
    }

    if (req.method === 'HEAD' || upstream.status === 204 || upstream.status === 304) {
      res.end();
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    const isTimeout =
      err instanceof DOMException && err.name === 'TimeoutError';
    res.status(isTimeout ? 504 : 502).json({
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach Supabase upstream.',
    });
  }
}
