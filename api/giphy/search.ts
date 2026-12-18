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

export async function GET(request: Request): Promise<Response> {
  const apiKey = process.env.GIPHY_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { error: 'GIPHY API key is not configured on the server.' },
      { status: 503 }
    );
  }

  try {
    const reqUrl = new URL(request.url);
    const q = (reqUrl.searchParams.get('q') ?? '').trim();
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
        error: err instanceof Error ? err.message : 'Failed to search GIFs',
      },
      { status: 502 }
    );
  }
}
