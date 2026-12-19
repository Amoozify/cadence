export interface MusicTrackPayload {
  id: string;
  title: string;
  artist: string;
  genre: string;
  durationSec: number;
  artworkUrl: string;
  streamUrl: string;
  source: 'audius' | 'itunes' | 'radio';
  isPreview?: boolean;
  isLive?: boolean;
  plays?: number;
  album?: string;
  externalUrl?: string;
}

interface AudiusTrackRaw {
  id?: string;
  title?: string;
  genre?: string;
  duration?: number;
  play_count?: number;
  permalink?: string;
  is_stream_gated?: boolean;
  artwork?: {
    '150x150'?: string;
    '480x480'?: string;
    '1000x1000'?: string;
  } | null;
  user?: {
    name?: string;
    handle?: string;
  } | null;
}

interface ItunesTrackRaw {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
}

const AUDIUS_APP_NAME = 'voskchat';
const CACHE_TTL_MS = 4 * 60 * 1000;
const responseCache = new Map<string, { at: number; tracks: MusicTrackPayload[] }>();

function mapAudiusTrack(raw: AudiusTrackRaw): MusicTrackPayload | null {
  if (!raw.id || !raw.title || raw.is_stream_gated) return null;
  const artwork =
    raw.artwork?.['480x480'] ||
    raw.artwork?.['1000x1000'] ||
    raw.artwork?.['150x150'] ||
    '';
  return {
    id: `audius_${raw.id}`,
    title: raw.title.trim(),
    artist: raw.user?.name?.trim() || raw.user?.handle?.trim() || 'Independent Artist',
    genre: raw.genre?.trim() || 'Electronic',
    durationSec: Math.max(0, Math.round(Number(raw.duration) || 0)),
    artworkUrl: artwork,
    streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(raw.id)}/stream?app_name=${AUDIUS_APP_NAME}`,
    source: 'audius',
    isPreview: false,
    isLive: false,
    plays: Number(raw.play_count) || 0,
    externalUrl: raw.permalink
      ? `https://audius.co${raw.permalink}`
      : undefined,
  };
}

function mapItunesTrack(raw: ItunesTrackRaw): MusicTrackPayload | null {
  if (!raw.trackId || !raw.trackName || !raw.previewUrl) return null;
  const hiResArt = raw.artworkUrl100
    ? raw.artworkUrl100.replace(/100x100bb/i, '500x500bb')
    : '';
  return {
    id: `itunes_${raw.trackId}`,
    title: raw.trackName.trim(),
    artist: raw.artistName?.trim() || 'Artist',
    genre: raw.primaryGenreName?.trim() || 'Pop',
    durationSec: 30,
    artworkUrl: hiResArt,
    streamUrl: raw.previewUrl,
    source: 'itunes',
    isPreview: true,
    isLive: false,
    album: raw.collectionName?.trim(),
    externalUrl: raw.trackViewUrl,
  };
}

function getAudiusHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const bearer = process.env.AUDIUS_BEARER_TOKEN?.trim();
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }
  return headers;
}

function appendAudiusAuthParams(url: URL) {
  url.searchParams.set('app_name', AUDIUS_APP_NAME);
  const apiKey = process.env.AUDIUS_API_KEY?.trim();
  if (apiKey) {
    url.searchParams.set('api_key', apiKey);
  }
}

async function fetchAudiusTrending(
  genre: string,
  limit: number
): Promise<MusicTrackPayload[]> {
  const url = new URL('https://api.audius.co/v1/tracks/trending');
  appendAudiusAuthParams(url);
  url.searchParams.set('limit', String(limit));
  if (genre && genre.toLowerCase() !== 'all') {
    url.searchParams.set('genre', genre);
  }
  const resp = await fetch(url.toString(), {
    headers: getAudiusHeaders(),
    signal: AbortSignal.timeout(7000),
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { data?: AudiusTrackRaw[] };
  if (!Array.isArray(data.data)) return [];
  return data.data
    .map(mapAudiusTrack)
    .filter((t): t is MusicTrackPayload => t !== null);
}

async function fetchAudiusSearch(
  query: string,
  limit: number
): Promise<MusicTrackPayload[]> {
  const url = new URL('https://api.audius.co/v1/tracks/search');
  appendAudiusAuthParams(url);
  url.searchParams.set('query', query);
  url.searchParams.set('limit', String(limit));
  const resp = await fetch(url.toString(), {
    headers: getAudiusHeaders(),
    signal: AbortSignal.timeout(7000),
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { data?: AudiusTrackRaw[] };
  if (!Array.isArray(data.data)) return [];
  return data.data
    .map(mapAudiusTrack)
    .filter((t): t is MusicTrackPayload => t !== null);
}

async function fetchItunesSearch(
  query: string,
  limit: number
): Promise<MusicTrackPayload[]> {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', query);
  url.searchParams.set('entity', 'song');
  url.searchParams.set('limit', String(limit));
  const resp = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(7000),
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as { results?: ItunesTrackRaw[] };
  if (!Array.isArray(data.results)) return [];
  return data.results
    .map(mapItunesTrack)
    .filter((t): t is MusicTrackPayload => t !== null);
}

export async function resolveMusicRequest(params: {
  mode: string;
  genre: string;
  q: string;
  limit: number;
}): Promise<MusicTrackPayload[]> {
  const mode = params.mode === 'search' ? 'search' : 'trending';
  const genre = params.genre.trim();
  const q = params.q.trim().slice(0, 80);
  const limit = Math.min(40, Math.max(4, params.limit || 24));
  const cacheKey = `${mode}|${genre.toLowerCase()}|${q.toLowerCase()}|${limit}`;

  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.tracks;
  }

  let tracks: MusicTrackPayload[] = [];
  if (mode === 'search' && q) {
    const [audius, itunes] = await Promise.all([
      fetchAudiusSearch(q, Math.ceil(limit * 0.6)).catch(() => []),
      fetchItunesSearch(q, Math.ceil(limit * 0.5)).catch(() => []),
    ]);
    tracks = [...audius, ...itunes].slice(0, limit);
  } else {
    tracks = await fetchAudiusTrending(genre, limit).catch(() => []);
    if (tracks.length === 0) {
      const fallbackQuery =
        genre && genre.toLowerCase() !== 'all' ? `${genre} music` : 'electronic chill';
      tracks = await fetchItunesSearch(fallbackQuery, limit).catch(() => []);
    }
  }

  if (tracks.length > 0) {
    responseCache.set(cacheKey, { at: Date.now(), tracks });
    if (responseCache.size > 48) {
      const firstKey = responseCache.keys().next().value;
      if (firstKey) responseCache.delete(firstKey);
    }
  }

  return tracks;
}

export async function GET(req: Request): Promise<Response> {
  try {
    const reqUrl = new URL(req.url);
    const mode = reqUrl.searchParams.get('mode') ?? 'trending';
    const genre = reqUrl.searchParams.get('genre') ?? 'All';
    const q = reqUrl.searchParams.get('q') ?? '';
    const limit = Number.parseInt(reqUrl.searchParams.get('limit') ?? '24', 10) || 24;

    const tracks = await resolveMusicRequest({ mode, genre, q, limit });
    return new Response(JSON.stringify({ tracks }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Music lookup failed.',
        tracks: [],
      }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
