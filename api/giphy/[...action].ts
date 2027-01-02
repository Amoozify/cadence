interface GiphyImageVariant {
  url?: string;
  webp?: string;
  width?: string;
  height?: string;
}

interface GiphyApiRecord {
  id: string;
  title?: string;
  images?: {
    fixed_width?: GiphyImageVariant;
    fixed_width_downsampled?: GiphyImageVariant;
    original?: GiphyImageVariant;
  };
}

interface GiphyGifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
}

const ALLOWED_GIPHY_HOSTS = [
  'giphy.com',
  '.giphy.com',
  'giphy.io',
  '.giphy.io',
  'tenor.com',
  '.tenor.com',
  'emoji.gg',
  '.emoji.gg',
  '7tv.app',
  '.7tv.app',
  'frankerfacez.com',
  '.frankerfacez.com',
];

function isAllowedGiphyMediaUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = ALLOWED_GIPHY_HOSTS.some((suffix) =>
      suffix.startsWith('.') ? host.endsWith(suffix) : host === suffix
    );
    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

function mapGiphyItems(records: GiphyApiRecord[] | undefined): GiphyGifItem[] {
  if (!Array.isArray(records)) return [];
  const items: GiphyGifItem[] = [];
  for (const rec of records) {
    const fixedWidth = rec.images?.fixed_width;
    const downsampled = rec.images?.fixed_width_downsampled;
    const original = rec.images?.original;
    const url = fixedWidth?.url || original?.url || '';
    const previewUrl =
      downsampled?.webp ||
      downsampled?.url ||
      fixedWidth?.webp ||
      fixedWidth?.url ||
      original?.url ||
      '';
    if (!url || !previewUrl) continue;
    const width = Number(fixedWidth?.width || downsampled?.width || 200) || 200;
    const height = Number(fixedWidth?.height || downsampled?.height || 150) || 150;
    items.push({
      id: rec.id,
      title: (rec.title || 'GIF').trim() || 'GIF',
      url,
      previewUrl,
      width,
      height,
    });
  }
  return items;
}

async function handleMedia(reqUrl: URL): Promise<Response> {
  try {
    const targetRaw = reqUrl.searchParams.get('url') ?? '';
    const targetUrl = isAllowedGiphyMediaUrl(targetRaw);
    if (!targetUrl) {
      return Response.json(
        { error: 'Invalid or unsupported media URL.' },
        { status: 400 }
      );
    }

    const upstream = await fetch(targetUrl.toString(), {
      headers: {
        Accept: 'image/gif,image/webp,image/png,image/*;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });

    if (!upstream.ok || !upstream.body) {
      return Response.json(
        { error: `Failed to fetch media (${upstream.status})` },
        { status: upstream.status || 502 }
      );
    }

    const contentType = upstream.headers.get('content-type') || 'image/gif';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return Response.json(
        { error: 'Upstream response is not an image.' },
        { status: 415 }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error ? err.message : 'Unable to proxy GIF media.',
      },
      { status: 502 }
    );
  }
}

async function handleSearchOrTrending(
  reqUrl: URL,
  forceTrending: boolean
): Promise<Response> {
  const apiKey = process.env.GIPHY_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { error: 'GIPHY API key is not configured on the server.' },
      { status: 503 }
    );
  }

  try {
    const q = forceTrending ? '' : (reqUrl.searchParams.get('q') ?? '').trim();
    const limitNum = Math.min(
      36,
      Math.max(
        1,
        Number.parseInt(reqUrl.searchParams.get('limit') ?? '24', 10) || 24
      )
    );
    const offsetNum = Math.max(
      0,
      Number.parseInt(reqUrl.searchParams.get('offset') ?? '0', 10) || 0
    );

    const endpoint = q ? 'search' : 'trending';
    const giphyUrl = new URL(`https://api.giphy.com/v1/gifs/${endpoint}`);
    giphyUrl.searchParams.set('api_key', apiKey);
    giphyUrl.searchParams.set('rating', 'pg-13');
    giphyUrl.searchParams.set('bundle', 'messaging_non_clips');
    giphyUrl.searchParams.set('limit', String(limitNum));
    giphyUrl.searchParams.set('offset', String(offsetNum));
    if (q) {
      giphyUrl.searchParams.set('q', q);
      giphyUrl.searchParams.set('lang', 'en');
    }

    const upstream = await fetch(giphyUrl.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      return Response.json(
        { error: `GIPHY upstream error (${upstream.status})` },
        { status: upstream.status }
      );
    }

    const payload = (await upstream.json()) as {
      data?: GiphyApiRecord[];
      pagination?: { total_count?: number };
    };

    return Response.json({
      items: mapGiphyItems(payload.data),
      totalCount: Number(payload.pagination?.total_count ?? 0),
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : forceTrending
            ? 'Failed to load trending GIFs'
            : 'Failed to search GIFs',
      },
      { status: 502 }
    );
  }
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const idx = reqUrl.pathname.indexOf('/api/giphy/');
  const action =
    idx >= 0
      ? reqUrl.pathname
          .slice(idx + '/api/giphy/'.length)
          .replace(/\/+$/, '')
          .toLowerCase()
      : '';

  if (action === 'media') {
    return handleMedia(reqUrl);
  }
  if (action === 'search') {
    return handleSearchOrTrending(reqUrl, false);
  }
  if (action === 'trending') {
    return handleSearchOrTrending(reqUrl, true);
  }

  return Response.json({ error: 'Unknown GIPHY endpoint.' }, { status: 404 });
}
