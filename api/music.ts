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

export interface MusicDailyPayload {
  cycleId: number;
  cycleHours: number;
  generatedAtMs: number;
  refreshesAtMs: number;
  mixes: MusicMixCardPayload[];
  tracks: MusicTrackPayload[];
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

interface AudiusUserRaw {
  id?: string;
  name?: string;
  handle?: string;
  profile_picture?: {
    '150x150'?: string;
    '480x480'?: string;
    '1000x1000'?: string;
  } | null;
}

const AUDIUS_APP_NAME = 'voskchat';
const CACHE_TTL_MS = 5 * 60 * 1000;
const HOME_CACHE_TTL_MS = 10 * 60 * 1000;
const DAILY_CYCLE_HOURS = 48;
const DAILY_CYCLE_MS = DAILY_CYCLE_HOURS * 60 * 60 * 1000;
const DAILY_CACHE_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const responseCache = new Map<string, { at: number; tracks: MusicTrackPayload[] }>();
let homeCache: { at: number; data: MusicHomePayload } | null = null;
let dailyCache: { at: number; cycleId: number; data: MusicDailyPayload } | null = null;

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

async function fetchJsonWithRetry<T>(url: string, retries = 1): Promise<T | null> {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const resp = await fetch(url, {
        headers: getAudiusHeaders(),
        signal: AbortSignal.timeout(7000),
      });
      if (resp.ok) {
        return (await resp.json()) as T;
      }
      if (resp.status === 429 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      return null;
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      return null;
    }
  }
  return null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const run = async () => {
    while (nextIdx < items.length) {
      const cur = nextIdx;
      nextIdx += 1;
      results[cur] = await worker(items[cur], cur);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run())
  );
  return results;
}

async function fetchAudiusTrending(
  genre: string,
  limit: number,
  time: 'week' | 'month' | 'allTime' = 'allTime'
): Promise<MusicTrackPayload[]> {
  const url = new URL('https://api.audius.co/v1/tracks/trending');
  appendAudiusAuthParams(url);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('time', time);
  if (genre && genre.toLowerCase() !== 'all') {
    url.searchParams.set('genre', genre);
  }
  const data = await fetchJsonWithRetry<{ data?: AudiusTrackRaw[] }>(
    url.toString()
  );
  if (!data || !Array.isArray(data.data)) return [];
  return data.data
    .map(mapAudiusTrack)
    .filter((t): t is MusicTrackPayload => t !== null);
}

async function fetchAudiusUnderground(limit: number): Promise<MusicTrackPayload[]> {
  const url = new URL('https://api.audius.co/v1/tracks/trending/underground');
  appendAudiusAuthParams(url);
  url.searchParams.set('limit', String(limit));
  const data = await fetchJsonWithRetry<{ data?: AudiusTrackRaw[] }>(
    url.toString()
  );
  if (!data || !Array.isArray(data.data)) return [];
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
  const data = await fetchJsonWithRetry<{ data?: AudiusTrackRaw[] }>(
    url.toString()
  );
  if (!data || !Array.isArray(data.data)) return [];
  return data.data
    .map(mapAudiusTrack)
    .filter((t): t is MusicTrackPayload => t !== null);
}

async function fetchAudiusUser(userId: string): Promise<AudiusUserRaw | null> {
  const url = new URL(`https://api.audius.co/v1/users/${encodeURIComponent(userId)}`);
  appendAudiusAuthParams(url);
  const data = await fetchJsonWithRetry<{ data?: AudiusUserRaw }>(url.toString());
  return data?.data ?? null;
}

async function fetchAudiusUserTracks(
  userId: string,
  limit: number
): Promise<MusicTrackPayload[]> {
  const url = new URL(
    `https://api.audius.co/v1/users/${encodeURIComponent(userId)}/tracks`
  );
  appendAudiusAuthParams(url);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('sort_method', 'popular');
  const data = await fetchJsonWithRetry<{ data?: AudiusTrackRaw[] }>(
    url.toString()
  );
  if (!data || !Array.isArray(data.data)) return [];
  return data.data
    .map(mapAudiusTrack)
    .filter((t): t is MusicTrackPayload => t !== null);
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s ^ (s >>> 15), 0x85ebca6b) + 0xc2b2ae35) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isCleanFullTrack(t: MusicTrackPayload): boolean {
  return (
    t.source === 'audius' &&
    Boolean(t.artworkUrl) &&
    !t.isPreview &&
    t.durationSec >= 60 &&
    t.durationSec <= 600
  );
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

const HOME_DAILY_MIX_SEEDS = [
  {
    id: 'daily_01',
    title: 'Daily Mix',
    number: '01',
    subtitle: 'Alina Baraz, Masego & smooth R&B cuts',
    accent: '#22D3EE',
    genre: 'R&B/Soul',
    query: 'R&B/Soul',
  },
  {
    id: 'daily_02',
    title: 'Daily Mix',
    number: '02',
    subtitle: 'RUSS, Soulja Boy, Connor Price & Hip-Hop',
    accent: '#FDE047',
    genre: 'Hip-Hop/Rap',
    query: 'Hip-Hop/Rap',
  },
  {
    id: 'daily_03',
    title: 'Daily Mix',
    number: '03',
    subtitle: 'Skrillex, Zedd, Steve Aoki & Electronic',
    accent: '#FF6B6B',
    genre: 'Electronic',
    query: 'Electronic',
  },
  {
    id: 'daily_04',
    title: 'Daily Mix',
    number: '04',
    subtitle: 'Miquela, LOLO ZOUAÏ, oshi & Pop hits',
    accent: '#FF6B9E',
    genre: 'Pop',
    query: 'Pop',
  },
  {
    id: 'daily_05',
    title: 'Daily Mix',
    number: '05',
    subtitle: 'Disclosure, camoufly, DIRTY AUDIO & House',
    accent: '#48E58B',
    genre: 'House',
    query: 'House',
  },
  {
    id: 'daily_06',
    title: 'Daily Mix',
    number: '06',
    subtitle: 'Powfu, Chillhop & late-night Lo-Fi',
    accent: '#C084FC',
    genre: 'Lo-Fi',
    query: 'Lo-Fi',
  },
];

const HOME_TOP_MIX_SEEDS = [
  {
    id: 'mix_persian',
    title: 'Persian Wave Mix',
    subtitle: 'Full-length Persian beats & electronic waves',
    accent: '#FDE047',
    mode: 'search' as const,
    query: 'Persian',
  },
  {
    id: 'mix_synthwave',
    title: 'Synthwave Mix',
    subtitle: 'Neon synthwave, retrowave & night drives',
    accent: '#F472B6',
    mode: 'search' as const,
    query: 'Synthwave',
  },
  {
    id: 'mix_trap',
    title: 'Trap & Bass Mix',
    subtitle: 'DIRTY AUDIO, Mr. Carmack, TYNAN & more',
    accent: '#FB923C',
    mode: 'trending' as const,
    query: 'Trap',
  },
  {
    id: 'mix_house',
    title: 'House Party Mix',
    subtitle: 'Disclosure, Five Foot Short & club edits',
    accent: '#38BDF8',
    mode: 'trending' as const,
    query: 'House',
  },
  {
    id: 'mix_rock',
    title: 'Rock & Alt Mix',
    subtitle: 'All Time Low, Cheat Codes & alt anthems',
    accent: '#A78BFA',
    mode: 'trending' as const,
    query: 'Rock',
  },
  {
    id: 'mix_chillhop',
    title: 'Chillhop Mix',
    subtitle: 'Relaxed full-length beats & study loops',
    accent: '#48E58B',
    mode: 'search' as const,
    query: 'Chillhop',
  },
];

const VERIFIED_AUDIUS_ARTISTS = [
  { id: 'E2O1R', name: 'Disclosure', accent: '#38BDF8', fallbackGenre: 'House' },
  { id: 'ebaKk', name: 'Masego', accent: '#F59E0B', fallbackGenre: 'R&B/Soul' },
  { id: 'LKdlD', name: 'deadmau5', accent: '#EF4444', fallbackGenre: 'Electronic' },
  { id: 'DXQ6R', name: 'Alina Baraz', accent: '#EC4899', fallbackGenre: 'R&B/Soul' },
  { id: 'eAZl3', name: 'Skrillex', accent: '#C084FC', fallbackGenre: 'Electronic' },
  { id: 'XlJby', name: 'Zedd', accent: '#22D3EE', fallbackGenre: 'Electronic' },
  { id: 'DXQ27', name: 'RUSS', accent: '#FDE047', fallbackGenre: 'Hip-Hop/Rap' },
  { id: '2dQvZ', name: 'Steve Aoki', accent: '#48E58B', fallbackGenre: 'Electronic' },
];

export async function resolveMusicHome(): Promise<MusicHomePayload> {
  if (homeCache && Date.now() - homeCache.at < HOME_CACHE_TTL_MS) {
    return homeCache.data;
  }

  const trendingTracks = await fetchAudiusTrending('All', 24, 'allTime')
    .then((list) => list.filter(isCleanFullTrack))
    .catch(() => [] as MusicTrackPayload[]);

  const dailyMixes = await mapWithConcurrency(
    HOME_DAILY_MIX_SEEDS,
    3,
    async (seed) => {
      const [topAll, freshMonth] = await Promise.all([
        fetchAudiusTrending(seed.genre, 12, 'allTime').catch(() => []),
        fetchAudiusTrending(seed.genre, 8, 'month').catch(() => []),
      ]);
      const tracks = dedupeTracks(
        [...topAll, ...freshMonth].filter(isCleanFullTrack)
      ).slice(0, 14);
      return {
        id: seed.id,
        title: seed.title,
        number: seed.number,
        subtitle: seed.subtitle,
        accent: seed.accent,
        coverUrl: tracks.find((t) => t.artworkUrl)?.artworkUrl ?? '',
        query: seed.query,
        kind: 'daily' as const,
        tracks,
      };
    }
  );

  const topMixes = await mapWithConcurrency(
    HOME_TOP_MIX_SEEDS,
    3,
    async (seed) => {
      const raw =
        seed.mode === 'search'
          ? await fetchAudiusSearch(seed.query, 20).catch(() => [])
          : await fetchAudiusTrending(seed.query, 20, 'allTime').catch(() => []);
      const tracks = dedupeTracks(raw.filter(isCleanFullTrack)).slice(0, 14);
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
    }
  );

  const favoriteArtists = await mapWithConcurrency(
    VERIFIED_AUDIUS_ARTISTS,
    3,
    async (artist) => {
      const [profile, ownTracks] = await Promise.all([
        fetchAudiusUser(artist.id).catch(() => null),
        fetchAudiusUserTracks(artist.id, 12).catch(() => []),
      ]);
      const cleanOwn = ownTracks.filter(isCleanFullTrack);
      let tracks = cleanOwn;
      if (tracks.length < 4) {
        const similar = await fetchAudiusTrending(
          artist.fallbackGenre,
          10,
          'allTime'
        ).catch(() => []);
        tracks = dedupeTracks([
          ...cleanOwn,
          ...similar.filter(isCleanFullTrack),
        ]).slice(0, 10);
      }
      const avatar =
        profile?.profile_picture?.['480x480'] ||
        profile?.profile_picture?.['1000x1000'] ||
        profile?.profile_picture?.['150x150'] ||
        tracks.find((t) => t.artworkUrl)?.artworkUrl ||
        '';
      return {
        id: `art_${artist.id}`,
        title: profile?.name?.trim() || artist.name,
        subtitle: 'Artist · Full Tracks',
        accent: artist.accent,
        coverUrl: avatar,
        query: artist.name,
        kind: 'artist' as const,
        tracks,
      };
    }
  );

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

const DAILY_FULL_SEEDS = [
  {
    id: 'full_daily_01',
    title: 'Daily Pop',
    number: '01',
    subtitle: 'Full-length pop & vocal cuts · refreshes every 48h',
    accent: '#FF6B9E',
    genre: 'Pop',
    isUnderground: false,
  },
  {
    id: 'full_daily_02',
    title: 'Daily Hip-Hop',
    number: '02',
    subtitle: 'Full-length rap, trap & melodic beats',
    accent: '#FDE047',
    genre: 'Hip-Hop/Rap',
    isUnderground: false,
  },
  {
    id: 'full_daily_03',
    title: 'Daily R&B',
    number: '03',
    subtitle: 'Smooth full-length soul & late-night grooves',
    accent: '#38BDF8',
    genre: 'R&B/Soul',
    isUnderground: false,
  },
  {
    id: 'full_daily_04',
    title: 'Daily Electronic',
    number: '04',
    subtitle: 'Fresh full-length house, synth & future beats',
    accent: '#48E58B',
    genre: 'Electronic',
    isUnderground: false,
  },
  {
    id: 'full_daily_05',
    title: 'Daily Lo-Fi',
    number: '05',
    subtitle: 'Chillhop & study sessions, full songs only',
    accent: '#FF9F68',
    genre: 'Lo-Fi',
    isUnderground: false,
  },
  {
    id: 'full_daily_06',
    title: 'Underground',
    number: '06',
    subtitle: 'Hand-picked rising full-length tracks',
    accent: '#C084FC',
    genre: 'Underground',
    isUnderground: true,
  },
];

export async function resolveMusicDaily(): Promise<MusicDailyPayload> {
  const now = Date.now();
  const cycleId = Math.floor(now / DAILY_CYCLE_MS);
  const refreshesAtMs = (cycleId + 1) * DAILY_CYCLE_MS;

  if (
    dailyCache &&
    dailyCache.cycleId === cycleId &&
    now - dailyCache.at < DAILY_CACHE_MAX_AGE_MS
  ) {
    return dailyCache.data;
  }

  const timeWindow: 'week' | 'month' = cycleId % 2 === 0 ? 'week' : 'month';

  const mixPromises = DAILY_FULL_SEEDS.map(async (seed, idx) => {
    const raw = seed.isUnderground
      ? await fetchAudiusUnderground(28).catch(() => [])
      : await fetchAudiusTrending(seed.genre, 28, timeWindow).catch(() => []);
    let clean = dedupeTracks(raw.filter(isCleanFullTrack));
    if (clean.length < 8 && !seed.isUnderground) {
      const extra = await fetchAudiusTrending(seed.genre, 24, 'allTime').catch(
        () => []
      );
      clean = dedupeTracks([...clean, ...extra.filter(isCleanFullTrack)]);
    }
    const rotated = seededShuffle(clean, cycleId * 31 + idx * 17).slice(0, 12);
    return {
      id: seed.id,
      title: seed.title,
      number: seed.number,
      subtitle: seed.subtitle,
      accent: seed.accent,
      coverUrl: rotated.find((t) => t.artworkUrl)?.artworkUrl ?? '',
      query: seed.genre,
      kind: 'daily' as const,
      tracks: rotated,
    };
  });

  const rawMixes = await Promise.all(mixPromises);
  const mixes = rawMixes.filter((m) => m.tracks.length > 0);
  const interleaved: MusicTrackPayload[] = [];
  for (let i = 0; i < 6; i += 1) {
    for (const mix of mixes) {
      if (mix.tracks[i]) interleaved.push(mix.tracks[i]);
    }
  }
  const tracks = seededShuffle(
    dedupeTracks(interleaved),
    cycleId * 97 + 13
  ).slice(0, 24);

  const data: MusicDailyPayload = {
    cycleId,
    cycleHours: DAILY_CYCLE_HOURS,
    generatedAtMs: now,
    refreshesAtMs,
    mixes,
    tracks,
  };

  if (mixes.length > 0 || tracks.length > 0) {
    dailyCache = { at: now, cycleId, data };
  }

  return data;
}

export async function resolveMusicRequest(params: {
  mode: string;
  genre: string;
  q: string;
  limit: number;
  fullOnly?: boolean;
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
    const audius = await fetchAudiusSearch(q, Math.min(40, limit + 12)).catch(
      () => []
    );
    tracks = dedupeTracks(
      audius.filter((t) => t.artworkUrl && t.durationSec >= 45 && t.durationSec < 900)
    ).slice(0, limit);
    if (tracks.length < 4) {
      tracks = dedupeTracks(
        audius.filter((t) => t.durationSec === 0 || t.durationSec < 900)
      ).slice(0, limit);
    }
  } else {
    const [allTime, month] = await Promise.all([
      fetchAudiusTrending(genre, limit, 'allTime').catch(() => []),
      fetchAudiusTrending(genre, Math.ceil(limit * 0.6), 'month').catch(() => []),
    ]);
    tracks = dedupeTracks(
      [...allTime, ...month].filter(isCleanFullTrack)
    ).slice(0, limit);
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

const RANDOM_GENRES = [
  'Electronic',
  'Hip-Hop/Rap',
  'Pop',
  'R&B/Soul',
  'House',
  'Trap',
  'Lo-Fi',
  'Rock',
  'Indie',
  'Synthwave',
  'Ambient',
  'Jazz',
];

export async function resolveMusicRandom(params: {
  excludeIds: string[];
  limit: number;
  seed: number;
}): Promise<MusicTrackPayload[]> {
  const limit = Math.min(30, Math.max(8, params.limit || 16));
  const exclude = new Set(params.excludeIds);
  const shuffledGenres = seededShuffle(RANDOM_GENRES, params.seed);
  const picks = shuffledGenres.slice(0, 4);
  const windows: Array<'week' | 'month' | 'allTime'> = ['week', 'month', 'allTime'];
  const batches = await mapWithConcurrency(picks, 2, async (genre, idx) => {
    const win = windows[(params.seed + idx) % windows.length];
    const isSynth = genre === 'Synthwave' || genre === 'Indie';
    const raw = isSynth
      ? await fetchAudiusSearch(genre, 18).catch(() => [])
      : await fetchAudiusTrending(genre, 20, win).catch(() => []);
    return raw.filter(isCleanFullTrack);
  });
  const underground = await fetchAudiusUnderground(16).catch(() => []);
  const combined = dedupeTracks(
    [...batches.flat(), ...underground.filter(isCleanFullTrack)]
  ).filter((t) => !exclude.has(t.id));
  return seededShuffle(combined, params.seed + 7919).slice(0, limit);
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
    if (mode === 'daily') {
      const daily = await resolveMusicDaily();
      return new Response(JSON.stringify(daily), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800',
        },
      });
    }
    if (mode === 'random') {
      const limit = Number.parseInt(reqUrl.searchParams.get('limit') ?? '16', 10) || 16;
      const seed = Number.parseInt(reqUrl.searchParams.get('seed') ?? String(Date.now()), 10) || Date.now();
      const excludeRaw = reqUrl.searchParams.get('exclude') ?? '';
      const excludeIds = excludeRaw.split(',').map((s) => s.trim()).filter(Boolean);
      const tracks = await resolveMusicRandom({ excludeIds, limit, seed });
      return new Response(JSON.stringify({ tracks }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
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
