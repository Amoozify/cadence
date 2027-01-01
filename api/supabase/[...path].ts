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

async function handleSupabaseProxy(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const idx = reqUrl.pathname.indexOf('/api/supabase');
  const subpath =
    idx >= 0 ? reqUrl.pathname.slice(idx + '/api/supabase'.length) : '/';

  if (
    !subpath ||
    subpath.includes('..') ||
    subpath.includes('\\') ||
    !ALLOWED_PATH_PREFIXES.some((prefix) => subpath.startsWith(prefix))
  ) {
    return Response.json(
      { error: 'Unsupported Supabase proxy path.' },
      { status: 400 }
    );
  }

  const upstreamBase = (
    process.env.SUPABASE_URL?.trim() || DEFAULT_SUPABASE_URL
  ).replace(/\/+$/, '');
  const targetUrl = `${upstreamBase}${subpath}${reqUrl.search}`;

  const headers = new Headers();
  for (const key of FORWARDED_REQUEST_HEADERS) {
    const val = request.headers.get(key);
    if (val) headers.set(key, val);
  }
  if (!headers.has('apikey')) {
    headers.set(
      'apikey',
      process.env.SUPABASE_ANON_KEY?.trim() || DEFAULT_SUPABASE_ANON_KEY
    );
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });

    const outHeaders = new Headers();
    for (const key of FORWARDED_RESPONSE_HEADERS) {
      const val = upstream.headers.get(key);
      if (val) outHeaders.set(key, val);
    }

    if (
      request.method === 'HEAD' ||
      upstream.status === 204 ||
      upstream.status === 304
    ) {
      return new Response(null, {
        status: upstream.status,
        headers: outHeaders,
      });
    }

    const buf = await upstream.arrayBuffer();
    return new Response(buf, {
      status: upstream.status,
      headers: outHeaders,
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to reach Supabase upstream.',
      },
      { status: 502 }
    );
  }
}

export async function GET(request: Request): Promise<Response> {
  return handleSupabaseProxy(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleSupabaseProxy(request);
}

export async function PUT(request: Request): Promise<Response> {
  return handleSupabaseProxy(request);
}

export async function PATCH(request: Request): Promise<Response> {
  return handleSupabaseProxy(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return handleSupabaseProxy(request);
}

export async function HEAD(request: Request): Promise<Response> {
  return handleSupabaseProxy(request);
}
