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

export interface MusicMixCardPayload {
  id: string;
  title: string;
  number?: string;
  subtitle: string;
  accent: string;
  coverUrl: string;
  query: string;
  kind: 'daily' | 'mix' | 'artist';
  tracks: MusicTrackPayload[];
}

export interface MusicHomePayload {
  dailyMixes: MusicMixCardPayload[];
  topMixes: MusicMixCardPayload[];
  favoriteArtists: MusicMixCardPayload[];
  trendingTracks: MusicTrackPayload[];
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
const CACHE_TTL_MS = 5 * 60 * 1000;
const HOME_CACHE_TTL_MS = 10 * 60 * 1000;
const responseCache = new Map<string, { at: number; tracks: MusicTrackPayload[] }>();
let homeCache: { at: number; data: MusicHomePayload } | null = null;

function mapAudiusTrack(raw: AudiusTrackRaw): MusicTrackPayload | null {
  if (!raw.id || !raw.title || raw.is_stream_gated) return null;
  const dur = Math.round(Number(raw.duration) || 0);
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
    durationSec: Math.max(0, dur),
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
    ? raw.artworkUrl100.replace(/100x100bb/i, '600x600bb')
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

function dedupeTracks(list: MusicTrackPayload[]): MusicTrackPayload[] {
  const seen = new Set<string>();
  const out: MusicTrackPayload[] = [];
  for (const t of list) {
    const key = `${t.title.toLowerCase()}::${t.artist.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

const DAILY_MIX_SEEDS = [
  {
    id: 'daily_01',
    title: 'Daily Mix',
    number: '01',
    subtitle: 'Cannons, Clairo, Men I Trust and more',
    accent: '#22D3EE',
    query: 'Cannons Clairo Men I Trust',
    terms: ['Cannons', 'Clairo', 'Men I Trust'],
  },
  {
    id: 'daily_02',
    title: 'Daily Mix',
    number: '02',
    subtitle: 'Behzad Leito, Gdaal, Mehrad Hidden and more',
    accent: '#FDE047',
    query: 'Behzad Leito Gdaal Mehrad Hidden',
    terms: ['Behzad Leito', 'Mehrad Hidden', 'Shayea'],
  },
  {
    id: 'daily_03',
    title: 'Daily Mix',
    number: '03',
    subtitle: 'The Weeknd, Frank Ocean, SZA and more',
    accent: '#FF6B6B',
    query: 'The Weeknd Frank Ocean SZA',
    terms: ['The Weeknd', 'SZA', 'Frank Ocean'],
  },
  {
    id: 'daily_04',
    title: 'Daily Mix',
    number: '04',
    subtitle: 'Dua Lipa, Rihanna, Katy Perry and more',
    accent: '#FF6B9E',
    query: 'Dua Lipa Rihanna Katy Perry',
    terms: ['Dua Lipa', 'Rihanna', 'Bruno Mars'],
  },
  {
    id: 'daily_05',
    title: 'Daily Mix',
    number: '05',
    subtitle: 'Daft Punk, Dabeull, Kavinsky and more',
    accent: '#48E58B',
    query: 'Daft Punk Dabeull Kavinsky',
    terms: ['Daft Punk', 'Dabeull', 'Kavinsky'],
  },
  {
    id: 'daily_06',
    title: 'Daily Mix',
    number: '06',
    subtitle: 'Full-length trending underground tracks',
    accent: '#C084FC',
    query: 'electronic',
    terms: [] as string[],
    isAudiusFull: true,
  },
];

const TOP_MIX_SEEDS = [
  {
    id: 'mix_indie_pop',
    title: 'Indie Pop Mix',
    subtitle: 'Clairo, TOPS, Ruby Haunt and more',
    accent: '#F472B6',
    query: 'Clairo indie pop',
  },
  {
    id: 'mix_persian_pop',
    title: 'Persian Chill Mix',
    subtitle: 'Shadmehr Aghili, Sirvan, Sami Beigi',
    accent: '#FDE047',
    query: 'Shadmehr Aghili',
  },
  {
    id: 'mix_synthwave',
    title: 'Synthwave Mix',
    subtitle: 'Chromatics, Kavinsky, Dabeull',
    accent: '#38BDF8',
    query: 'Chromatics synthwave',
  },
  {
    id: 'mix_hiphop',
    title: 'Hip-Hop Mix',
    subtitle: 'Travis Scott, Kendrick Lamar, Drake',
    accent: '#FB923C',
    query: 'Travis Scott Kendrick Lamar',
  },
  {
    id: 'mix_dream_rock',
    title: 'Alternative Mix',
    subtitle: 'Tame Impala, Arctic Monkeys, Cigarettes After Sex',
    accent: '#A78BFA',
    query: 'Tame Impala Arctic Monkeys',
  },
  {
    id: 'mix_late_night',
    title: 'Late Night Vibes',
    subtitle: 'Billie Eilish, Lana Del Rey, Chase Atlantic',
    accent: '#48E58B',
    query: 'Lana Del Rey Billie Eilish',
  },
];

const FAVORITE_ARTIST_SEEDS = [
  { id: 'art_weeknd', name: 'The Weeknd', query: 'The Weeknd', accent: '#EF4444' },
  { id: 'art_daftpunk', name: 'Daft Punk', query: 'Daft Punk', accent: '#F59E0B' },
  { id: 'art_cannons', name: 'Cannons', query: 'Cannons band', accent: '#FF6B6B' },
  { id: 'art_clairo', name: 'Clairo', query: 'Clairo', accent: '#EC4899' },
  { id: 'art_leito', name: 'Behzad Leito', query: 'Behzad Leito', accent: '#FDE047' },
  { id: 'art_shadmehr', name: 'Shadmehr', query: 'Shadmehr Aghili', accent: '#38BDF8' },
  { id: 'art_tame', name: 'Tame Impala', query: 'Tame Impala', accent: '#C084FC' },
  { id: 'art_dua', name: 'Dua Lipa', query: 'Dua Lipa', accent: '#48E58B' },
];

export async function resolveMusicHome(): Promise<MusicHomePayload> {
  if (homeCache && Date.now() - homeCache.at < HOME_CACHE_TTL_MS) {
    return homeCache.data;
  }

  const trendingPromise = fetchAudiusTrending('All', 20)
    .then((list) =>
      list.filter((t) => t.artworkUrl && (t.durationSec === 0 || t.durationSec < 900))
    )
    .catch(() => [] as MusicTrackPayload[]);

  const dailyPromises = DAILY_MIX_SEEDS.map(async (seed) => {
    if (seed.isAudiusFull) {
      const tracks = await trendingPromise;
      return {
        id: seed.id,
        title: seed.title,
        number: seed.number,
        subtitle: seed.subtitle,
        accent: seed.accent,
        coverUrl: tracks[0]?.artworkUrl ?? '',
        query: seed.query,
        kind: 'daily' as const,
        tracks: tracks.slice(0, 14),
      };
    }
    const batches = await Promise.all(
      seed.terms.map((term) => fetchItunesSearch(term, 5).catch(() => []))
    );
    const merged = dedupeTracks(batches.flat()).slice(0, 14);
    const cover = merged.find((t) => t.artworkUrl)?.artworkUrl ?? '';
    return {
      id: seed.id,
      title: seed.title,
      number: seed.number,
      subtitle: seed.subtitle,
      accent: seed.accent,
      coverUrl: cover,
      query: seed.query,
      kind: 'daily' as const,
      tracks: merged,
    };
  });

  const topMixPromises = TOP_MIX_SEEDS.map(async (seed) => {
    const raw = await fetchItunesSearch(seed.query, 12).catch(() => []);
    const tracks = dedupeTracks(raw);
    return {
      id: seed.id,
      title: seed.title,
      subtitle: seed.subtitle,
      accent: seed.accent,
      coverUrl: tracks.find((t) => t.artworkUrl)?.artworkUrl ?? '',
      query: seed.query,
      kind: 'mix' as const,
      tracks,
    };
  });

  const artistPromises = FAVORITE_ARTIST_SEEDS.map(async (seed) => {
    const raw = await fetchItunesSearch(seed.query, 10).catch(() => []);
    const tracks = dedupeTracks(raw);
    return {
      id: seed.id,
      title: seed.name,
      subtitle: 'Artist',
      accent: seed.accent,
      coverUrl: tracks.find((t) => t.artworkUrl)?.artworkUrl ?? '',
      query: seed.query,
      kind: 'artist' as const,
      tracks,
    };
  });

  const [trendingTracks, dailyMixes, topMixes, favoriteArtists] =
    await Promise.all([
      trendingPromise,
      Promise.all(dailyPromises),
      Promise.all(topMixPromises),
      Promise.all(artistPromises),
    ]);

  const data: MusicHomePayload = {
    dailyMixes: dailyMixes.filter((m) => m.tracks.length > 0),
    topMixes: topMixes.filter((m) => m.tracks.length > 0),
    favoriteArtists: favoriteArtists.filter((a) => a.tracks.length > 0),
    trendingTracks: trendingTracks.slice(0, 16),
  };

  if (
    data.dailyMixes.length > 0 ||
    data.topMixes.length > 0 ||
    data.trendingTracks.length > 0
  ) {
    homeCache = { at: Date.now(), data };
  }

  return data;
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
    const [itunes, audius] = await Promise.all([
      fetchItunesSearch(q, Math.ceil(limit * 0.65)).catch(() => []),
      fetchAudiusSearch(q, Math.ceil(limit * 0.5)).catch(() => []),
    ]);
    tracks = dedupeTracks([...itunes, ...audius]).slice(0, limit);
  } else {
    const rawTrending = await fetchAudiusTrending(genre, limit).catch(() => []);
    tracks = rawTrending.filter(
      (t) => t.artworkUrl && (t.durationSec === 0 || t.durationSec < 900)
    );
    if (tracks.length < 8) {
      const fallbackQuery =
        genre && genre.toLowerCase() !== 'all' ? `${genre}` : 'top hits';
      const itunesFallback = await fetchItunesSearch(fallbackQuery, limit).catch(
        () => []
      );
      tracks = dedupeTracks([...tracks, ...itunesFallback]).slice(0, limit);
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
    if (mode === 'home') {
      const home = await resolveMusicHome();
      return new Response(JSON.stringify(home), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      });
    }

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
