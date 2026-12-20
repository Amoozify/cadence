export type MovieMediaType = 'movie' | 'series';

export interface MovieSummary {
  id: string;
  type: MovieMediaType;
  title: string;
  year: string;
  description: string;
  genres: string[];
  imdbRating: number | null;
  voteCount: number;
  runtime: string;
  posterUrl: string;
  posterSmallUrl: string;
  backdropUrl: string;
  logoUrl: string;
  cast: string[];
  director: string[];
  country: string;
  released: string;
  badge: 'NEW MOVIE' | 'NEW SERIES' | 'MOST LIKED' | null;
  trailerIds: string[];
}

export interface MovieTrailer {
  id: string;
  title: string;
  type: string;
}

export interface MovieCastMember {
  name: string;
  character: string;
  profileUrl: string;
}

export interface MovieEpisode {
  id: string;
  season: number;
  episode: number;
  title: string;
  overview: string;
  released: string;
  runtime: string;
  stillUrl: string;
}

export interface MovieStreamingProvider {
  name: string;
  types: string[];
  logoUrl: string;
  webUrl: string;
}

export interface MovieDetail {
  id: string;
  type: MovieMediaType;
  title: string;
  tagline: string;
  year: string;
  released: string;
  runtime: string;
  description: string;
  genres: string[];
  cast: string[];
  castMembers: MovieCastMember[];
  director: string[];
  writer: string[];
  country: string;
  imdbRating: number | null;
  voteCount: number;
  posterUrl: string;
  backdropUrl: string;
  trailers: MovieTrailer[];
  streaming: {
    country: string;
    justWatchUrl: string | null;
    providers: MovieStreamingProvider[];
  } | null;
  facts: {
    budget: string | null;
    boxOffice: string | null;
    certification: string | null;
    status: string | null;
    website: string | null;
  } | null;
  seasons: number[];
  episodes: MovieEpisode[];
  similar: MovieSummary[];
}

export interface MovieCatalogPayload {
  items: MovieSummary[];
  type: MovieMediaType;
  genre: string;
  query: string;
  skip: number;
  nextSkip: number;
  hasMore: boolean;
  source: 'tmdb';
}

export class TmdbConfigError extends Error {
  readonly statusCode = 503;
  readonly code = 'TMDB_NOT_CONFIGURED';
  constructor() {
    super(
      'TMDB API is not configured. Add TMDB_READ_TOKEN or TMDB_API_KEY in Secrets / Environment Variables.'
    );
    this.name = 'TmdbConfigError';
  }
}

export const TMDB_ID_RE = /^tmdb:(movie|series):(\d{1,12})$/i;

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMG_W342 = 'https://image.tmdb.org/t/p/w342';
const TMDB_IMG_W500 = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMG_W1280 = 'https://image.tmdb.org/t/p/w1280';
const TMDB_IMG_W185 = 'https://image.tmdb.org/t/p/w185';
const TMDB_IMG_W92 = 'https://image.tmdb.org/t/p/w92';

const TMDB_MOVIE_GENRE_IDS: Record<string, number> = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Fantasy: 14,
  Horror: 27,
  Mystery: 9648,
  Romance: 10749,
  'Sci-Fi': 878,
  Thriller: 53,
};

const TMDB_TV_GENRE_IDS: Record<string, number> = {
  Action: 10759,
  Adventure: 10759,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Fantasy: 10765,
  Horror: 9648,
  Mystery: 9648,
  Romance: 10749,
  'Sci-Fi': 10765,
  Thriller: 80,
};

const TMDB_MOVIE_GENRE_NAMES: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

const TMDB_TV_GENRE_NAMES: Record<number, string> = {
  10759: 'Action & Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  10762: 'Kids',
  9648: 'Mystery',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
  37: 'Western',
};

function getTmdbCredentials(): { bearer: string; apiKey: string } {
  const bearer = (process.env.TMDB_READ_TOKEN || '').trim();
  const apiKey = (process.env.TMDB_API_KEY || '').trim();
  return { bearer, apiKey };
}

function normalizeType(value: string | undefined): MovieMediaType {
  const v = (value ?? '').trim().toLowerCase();
  if (v === 'series' || v === 'tv' || v === 'show' || v === 'shows') {
    return 'series';
  }
  return 'movie';
}

function safeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return null;
  }
  return null;
}

function formatMoney(raw: unknown): string | null {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(num);
}

function formatRuntime(minutesRaw: unknown): string {
  const mins = typeof minutesRaw === 'number' ? minutesRaw : Number(minutesRaw);
  if (!Number.isFinite(mins) || mins <= 0) return '';
  const rounded = Math.round(mins);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h <= 0) return `${rounded} min`;
  return m > 0 ? `${h}h ${m}m (${rounded} min)` : `${h}h`;
}

function computeBadge(
  type: MovieMediaType,
  year: string,
  rating: number | null,
  voteCount: number
): MovieSummary['badge'] {
  const yearNum = Number.parseInt(year, 10);
  const currentYear = new Date().getFullYear();
  if (Number.isFinite(yearNum) && yearNum >= currentYear - 1) {
    return type === 'series' ? 'NEW SERIES' : 'NEW MOVIE';
  }
  if (rating !== null && rating >= 7.8 && voteCount >= 500) {
    return 'MOST LIKED';
  }
  return null;
}

async function fetchTmdbJson(
  path: string,
  params: Record<string, string> = {},
  timeoutMs = 10000
): Promise<Record<string, unknown>> {
  const { bearer, apiKey } = getTmdbCredentials();
  if (!bearer && !apiKey) {
    throw new TmdbConfigError();
  }

  const url = new URL(`${TMDB_BASE_URL}${path}`);
  if (!bearer && apiKey) {
    url.searchParams.set('api_key', apiKey);
  }
  url.searchParams.set('language', 'en-US');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }

  const res = await fetch(url.toString(), {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (res.status === 401) {
    const err = new Error(
      'TMDB API credentials were rejected (401). Please verify TMDB_READ_TOKEN or TMDB_API_KEY in Secrets.'
    );
    (err as Error & { statusCode?: number }).statusCode = 401;
    throw err;
  }

  if (!res.ok) {
    const err = new Error(`TMDB API error (${res.status}).`);
    (err as Error & { statusCode?: number }).statusCode = res.status;
    throw err;
  }

  return (await res.json()) as Record<string, unknown>;
}

function mapTmdbItem(
  raw: Record<string, unknown>,
  fallbackType: MovieMediaType
): MovieSummary | null {
  const rawId = raw.id;
  if (typeof rawId !== 'number' && typeof rawId !== 'string') return null;
  const numericId = String(rawId).trim();
  if (!/^\d{1,12}$/.test(numericId)) return null;

  const mediaType: MovieMediaType =
    raw.media_type === 'tv'
      ? 'series'
      : raw.media_type === 'movie'
        ? 'movie'
        : fallbackType;

  const title =
    (typeof raw.title === 'string' && raw.title.trim()) ||
    (typeof raw.name === 'string' && raw.name.trim()) ||
    '';
  if (!title) return null;

  const released =
    (typeof raw.release_date === 'string' && raw.release_date.trim()) ||
    (typeof raw.first_air_date === 'string' && raw.first_air_date.trim()) ||
    '';
  const year = released.match(/^(19|20)\d{2}/)?.[0] ?? '';

  const voteAvg = typeof raw.vote_average === 'number' ? raw.vote_average : NaN;
  const rating =
    Number.isFinite(voteAvg) && voteAvg > 0
      ? Number(voteAvg.toFixed(1))
      : null;
  const voteCount =
    typeof raw.vote_count === 'number' && Number.isFinite(raw.vote_count)
      ? Math.max(0, Math.round(raw.vote_count))
      : 0;

  const posterPath =
    typeof raw.poster_path === 'string' && raw.poster_path.startsWith('/')
      ? raw.poster_path
      : '';
  const backdropPath =
    typeof raw.backdrop_path === 'string' && raw.backdrop_path.startsWith('/')
      ? raw.backdrop_path
      : '';

  if (!posterPath && !backdropPath) return null;

  const genreMap =
    mediaType === 'series' ? TMDB_TV_GENRE_NAMES : TMDB_MOVIE_GENRE_NAMES;
  const genres: string[] = [];
  if (Array.isArray(raw.genre_ids)) {
    for (const gid of raw.genre_ids) {
      if (typeof gid === 'number' && genreMap[gid]) {
        genres.push(genreMap[gid]);
      }
    }
  } else if (Array.isArray(raw.genres)) {
    for (const g of raw.genres) {
      if (g && typeof g === 'object' && typeof (g as { name?: unknown }).name === 'string') {
        genres.push(((g as { name: string }).name).trim());
      }
    }
  }

  return {
    id: `tmdb:${mediaType}:${numericId}`,
    type: mediaType,
    title,
    year,
    description: typeof raw.overview === 'string' ? raw.overview.trim() : '',
    genres: genres.slice(0, 4),
    imdbRating: rating,
    voteCount,
    runtime: '',
    posterUrl: posterPath
      ? `${TMDB_IMG_W500}${posterPath}`
      : `${TMDB_IMG_W1280}${backdropPath}`,
    posterSmallUrl: posterPath
      ? `${TMDB_IMG_W342}${posterPath}`
      : `${TMDB_IMG_W500}${backdropPath}`,
    backdropUrl: backdropPath
      ? `${TMDB_IMG_W1280}${backdropPath}`
      : `${TMDB_IMG_W500}${posterPath}`,
    logoUrl: '',
    cast: [],
    director: [],
    country: '',
    released,
    badge: computeBadge(mediaType, year, rating, voteCount),
    trailerIds: [],
  };
}

export async function resolveMoviesCatalog(params: {
  type?: string;
  genre?: string;
  q?: string;
  skip?: number;
}): Promise<MovieCatalogPayload> {
  const type = normalizeType(params.type);
  const genre = (params.genre ?? 'All').trim() || 'All';
  const query = (params.q ?? '').trim();
  const skip = Math.max(0, Number.isFinite(params.skip) ? Number(params.skip) : 0);
  const page = Math.max(1, Math.min(500, Math.floor(skip / 20) + 1));

  const tmdbKind = type === 'series' ? 'tv' : 'movie';
  let payload: Record<string, unknown>;

  if (query) {
    payload = await fetchTmdbJson(`/search/${tmdbKind}`, {
      query,
      page: String(page),
      include_adult: 'false',
    });
  } else if (genre !== 'All') {
    const genreIdMap =
      type === 'series' ? TMDB_TV_GENRE_IDS : TMDB_MOVIE_GENRE_IDS;
    const genreId = genreIdMap[genre];
    const queryParams: Record<string, string> = {
      page: String(page),
      include_adult: 'false',
      sort_by: 'popularity.desc',
      'vote_count.gte': type === 'series' ? '40' : '80',
    };
    if (genreId) {
      queryParams.with_genres = String(genreId);
    }
    payload = await fetchTmdbJson(`/discover/${tmdbKind}`, queryParams);
  } else {
    payload = await fetchTmdbJson(`/trending/${tmdbKind}/week`, {
      page: String(page),
    });
  }

  const results = Array.isArray(payload.results) ? payload.results : [];
  const items: MovieSummary[] = [];
  const seen = new Set<string>();
  for (const row of results) {
    if (!row || typeof row !== 'object') continue;
    const mapped = mapTmdbItem(row as Record<string, unknown>, type);
    if (!mapped || seen.has(mapped.id)) continue;
    seen.add(mapped.id);
    items.push(mapped);
  }

  const totalPages =
    typeof payload.total_pages === 'number' ? payload.total_pages : page;
  const hasMore = page < totalPages && page < 500 && items.length > 0;

  return {
    items,
    type,
    genre,
    query,
    skip,
    nextSkip: skip + 20,
    hasMore,
    source: 'tmdb',
  };
}

function extractCertification(
  mediaType: MovieMediaType,
  raw: Record<string, unknown>
): string | null {
  if (mediaType === 'movie') {
    const rd = raw.release_dates as { results?: Array<Record<string, unknown>> } | undefined;
    const list = Array.isArray(rd?.results) ? rd.results : [];
    const pick =
      list.find((r) => r.iso_3166_1 === 'US') ??
      list.find((r) => r.iso_3166_1 === 'GB') ??
      list[0];
    const entries = Array.isArray(pick?.release_dates)
      ? (pick.release_dates as Array<Record<string, unknown>>)
      : [];
    const cert = entries.find(
      (e) => typeof e.certification === 'string' && e.certification.trim().length > 0
    );
    const val = cert && typeof cert.certification === 'string' ? cert.certification.trim() : '';
    return val && val.length <= 16 ? val : null;
  }

  const cr = raw.content_ratings as { results?: Array<Record<string, unknown>> } | undefined;
  const list = Array.isArray(cr?.results) ? cr.results : [];
  const pick =
    list.find((r) => r.iso_3166_1 === 'US') ??
    list.find((r) => r.iso_3166_1 === 'GB') ??
    list[0];
  const val = pick && typeof pick.rating === 'string' ? pick.rating.trim() : '';
  return val && val.length <= 16 ? val : null;
}

function mapEpisode(
  ep: Record<string, unknown>,
  seasonNumber: number
): MovieEpisode | null {
  const epNum = typeof ep.episode_number === 'number' ? ep.episode_number : 0;
  if (epNum <= 0) return null;
  const stillPath =
    typeof ep.still_path === 'string' && ep.still_path.startsWith('/')
      ? ep.still_path
      : '';
  return {
    id: `${seasonNumber}-${epNum}-${String(ep.id ?? '')}`,
    season: seasonNumber,
    episode: epNum,
    title:
      typeof ep.name === 'string' && ep.name.trim()
        ? ep.name.trim()
        : `Episode ${epNum}`,
    overview: typeof ep.overview === 'string' ? ep.overview.trim() : '',
    released: typeof ep.air_date === 'string' ? ep.air_date.trim() : '',
    runtime: formatRuntime(ep.runtime),
    stillUrl: stillPath ? `${TMDB_IMG_W500}${stillPath}` : '',
  };
}

export async function resolveSeasonEpisodes(params: {
  id: string;
  season: number;
}): Promise<MovieEpisode[]> {
  const match = params.id.trim().match(TMDB_ID_RE);
  if (!match || match[1].toLowerCase() !== 'series') return [];
  const tmdbId = match[2];
  const seasonNum = Math.max(0, Math.min(200, Math.floor(params.season)));

  const raw = await fetchTmdbJson(`/tv/${tmdbId}/season/${seasonNum}`);
  const episodesRaw = Array.isArray(raw.episodes) ? raw.episodes : [];
  const out: MovieEpisode[] = [];
  for (const item of episodesRaw) {
    if (!item || typeof item !== 'object') continue;
    const mapped = mapEpisode(item as Record<string, unknown>, seasonNum);
    if (mapped) out.push(mapped);
  }
  return out;
}

export async function resolveMovieDetail(params: {
  type?: string;
  id: string;
}): Promise<MovieDetail | null> {
  const match = params.id.trim().match(TMDB_ID_RE);
  if (!match) return null;

  const mediaType: MovieMediaType =
    match[1].toLowerCase() === 'series' ? 'series' : 'movie';
  const tmdbId = match[2];
  const tmdbKind = mediaType === 'series' ? 'tv' : 'movie';

  const appendExtra =
    mediaType === 'series'
      ? 'videos,credits,similar,watch/providers,content_ratings'
      : 'videos,credits,similar,watch/providers,release_dates';

  const raw = await fetchTmdbJson(
    `/${tmdbKind}/${tmdbId}`,
    { append_to_response: appendExtra },
    11000
  );

  const summary = mapTmdbItem(raw, mediaType);
  if (!summary) return null;

  const genres: string[] = [];
  if (Array.isArray(raw.genres)) {
    for (const g of raw.genres) {
      if (g && typeof g === 'object' && typeof (g as { name?: unknown }).name === 'string') {
        genres.push(((g as { name: string }).name).trim());
      }
    }
  }

  // Videos (official YouTube trailers, teasers, featurettes)
  const videosObj = raw.videos as { results?: Array<Record<string, unknown>> } | undefined;
  const videoList = Array.isArray(videosObj?.results) ? videosObj.results : [];
  const trailers: MovieTrailer[] = [];
  const seenVid = new Set<string>();
  const rankVideo = (v: Record<string, unknown>): number => {
    const t = String(v.type ?? '').toLowerCase();
    const official = Boolean(v.official);
    if (t === 'trailer' && official) return 0;
    if (t === 'trailer') return 1;
    if (t === 'teaser' && official) return 2;
    if (t === 'teaser') return 3;
    return 4;
  };
  const sortedVideos = [...videoList].sort((a, b) => rankVideo(a) - rankVideo(b));
  for (const v of sortedVideos) {
    if (
      String(v.site ?? '').toLowerCase() !== 'youtube' ||
      typeof v.key !== 'string' ||
      !v.key.trim()
    ) {
      continue;
    }
    const key = v.key.trim();
    if (seenVid.has(key)) continue;
    seenVid.add(key);
    trailers.push({
      id: key,
      title:
        typeof v.name === 'string' && v.name.trim()
          ? v.name.trim()
          : `${summary.title} Trailer`,
      type: typeof v.type === 'string' ? v.type : 'Trailer',
    });
    if (trailers.length >= 6) break;
  }

  // Cast & crew
  const credits = raw.credits as
    | { cast?: Array<Record<string, unknown>>; crew?: Array<Record<string, unknown>> }
    | undefined;
  const castMembers: MovieCastMember[] = [];
  if (Array.isArray(credits?.cast)) {
    for (const c of credits.cast.slice(0, 12)) {
      if (!c || typeof c.name !== 'string' || !c.name.trim()) continue;
      const profilePath =
        typeof c.profile_path === 'string' && c.profile_path.startsWith('/')
          ? `${TMDB_IMG_W185}${c.profile_path}`
          : '';
      castMembers.push({
        name: c.name.trim(),
        character: typeof c.character === 'string' ? c.character.trim() : '',
        profileUrl: profilePath,
      });
    }
  }
  const cast = castMembers.map((c) => c.name);

  const director: string[] = [];
  const writer: string[] = [];
  if (Array.isArray(raw.created_by)) {
    for (const creator of raw.created_by) {
      if (
        creator &&
        typeof creator === 'object' &&
        typeof (creator as { name?: unknown }).name === 'string'
      ) {
        const name = ((creator as { name: string }).name).trim();
        if (name && !director.includes(name)) director.push(name);
      }
    }
  }
  if (Array.isArray(credits?.crew)) {
    for (const cr of credits.crew) {
      if (!cr || typeof cr.name !== 'string' || !cr.name.trim()) continue;
      const job = typeof cr.job === 'string' ? cr.job : '';
      if (job === 'Director' && !director.includes(cr.name.trim())) {
        director.push(cr.name.trim());
      }
      if (
        (job === 'Writer' || job === 'Screenplay' || job === 'Story') &&
        !writer.includes(cr.name.trim())
      ) {
        writer.push(cr.name.trim());
      }
    }
  }

  // Runtime
  let runtime = '';
  if (typeof raw.runtime === 'number' && raw.runtime > 0) {
    runtime = formatRuntime(raw.runtime);
  } else if (
    Array.isArray(raw.episode_run_time) &&
    typeof raw.episode_run_time[0] === 'number' &&
    raw.episode_run_time[0] > 0
  ) {
    runtime = `${formatRuntime(raw.episode_run_time[0])} / ep`;
  }

  // Countries
  const countries = Array.isArray(raw.production_countries)
    ? (raw.production_countries as Array<{ name?: string }>)
        .map((c) => (typeof c.name === 'string' ? c.name.trim() : ''))
        .filter(Boolean)
        .slice(0, 3)
        .join(', ')
    : '';

  // Watch providers (US -> GB -> first available)
  const wpObj = raw['watch/providers'] as
    | { results?: Record<string, Record<string, unknown>> }
    | undefined;
  const wpResults = wpObj?.results ?? {};
  const countryCode = wpResults.US
    ? 'US'
    : wpResults.GB
      ? 'GB'
      : wpResults.CA
        ? 'CA'
        : Object.keys(wpResults)[0] || '';
  const wpCountry = countryCode ? wpResults[countryCode] : undefined;
  const justWatchUrl = wpCountry ? safeUrl(wpCountry.link) : null;
  const providers: MovieStreamingProvider[] = [];
  const seenProviders = new Set<string>();
  for (const [bucket, label] of [
    ['flatrate', 'Stream'],
    ['free', 'Free'],
    ['ads', 'Ads'],
    ['rent', 'Rent'],
    ['buy', 'Buy'],
  ] as const) {
    const arr = wpCountry?.[bucket];
    if (!Array.isArray(arr)) continue;
    for (const p of arr as Array<Record<string, unknown>>) {
      const name = typeof p.provider_name === 'string' ? p.provider_name.trim() : '';
      if (!name) continue;
      if (seenProviders.has(name)) {
        const existing = providers.find((item) => item.name === name);
        if (existing && !existing.types.includes(label)) {
          existing.types.push(label);
        }
        continue;
      }
      seenProviders.add(name);
      const logoPath =
        typeof p.logo_path === 'string' && p.logo_path.startsWith('/')
          ? `${TMDB_IMG_W92}${p.logo_path}`
          : '';
      providers.push({
        name,
        types: [label],
        logoUrl: logoPath,
        webUrl: justWatchUrl || `https://www.themoviedb.org/${tmdbKind}/${tmdbId}/watch`,
      });
    }
  }

  // Similar titles
  const similarObj = raw.similar as { results?: Array<Record<string, unknown>> } | undefined;
  const similar: MovieSummary[] = [];
  if (Array.isArray(similarObj?.results)) {
    for (const sim of similarObj.results.slice(0, 12)) {
      if (!sim || typeof sim !== 'object') continue;
      const mapped = mapTmdbItem(sim, mediaType);
      if (mapped) similar.push(mapped);
    }
  }

  // Seasons + first season episodes for TV series
  const seasons: number[] = [];
  if (mediaType === 'series' && Array.isArray(raw.seasons)) {
    for (const s of raw.seasons as Array<Record<string, unknown>>) {
      const sNum = typeof s.season_number === 'number' ? s.season_number : -1;
      if (sNum > 0) seasons.push(sNum);
    }
    seasons.sort((a, b) => a - b);
  }

  let episodes: MovieEpisode[] = [];
  if (mediaType === 'series' && seasons.length > 0) {
    try {
      episodes = await resolveSeasonEpisodes({
        id: summary.id,
        season: seasons[0],
      });
    } catch {
      episodes = [];
    }
  }

  const budget = formatMoney(raw.budget);
  const boxOffice = formatMoney(raw.revenue);
  const certification = extractCertification(mediaType, raw);
  const status = typeof raw.status === 'string' && raw.status.trim() ? raw.status.trim() : null;
  const website = safeUrl(raw.homepage);

  return {
    id: summary.id,
    type: mediaType,
    title: summary.title,
    tagline: typeof raw.tagline === 'string' ? raw.tagline.trim() : '',
    year: summary.year,
    released: summary.released,
    runtime,
    description: summary.description,
    genres: genres.length > 0 ? genres : summary.genres,
    cast,
    castMembers,
    director: director.slice(0, 4),
    writer: writer.slice(0, 4),
    country: countries,
    imdbRating: summary.imdbRating,
    voteCount: summary.voteCount,
    posterUrl: summary.posterUrl,
    backdropUrl: summary.backdropUrl,
    trailers,
    streaming:
      providers.length > 0 || justWatchUrl
        ? {
            country: countryCode || 'US',
            justWatchUrl,
            providers: providers.slice(0, 12),
          }
        : null,
    facts:
      budget || boxOffice || certification || status || website
        ? { budget, boxOffice, certification, status, website }
        : null,
    seasons,
    episodes,
    similar,
  };
}

export async function GET(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    const mode = url.searchParams.get('mode') ?? 'catalog';

    if (mode === 'season') {
      const id = (url.searchParams.get('id') ?? '').trim();
      const season = Number.parseInt(url.searchParams.get('season') ?? '1', 10) || 1;
      if (!TMDB_ID_RE.test(id)) {
        return Response.json({ error: 'Invalid TMDB series id.' }, { status: 400 });
      }
      const episodes = await resolveSeasonEpisodes({ id, season });
      return Response.json(
        { episodes },
        { headers: { 'Cache-Control': 'public, max-age=900' } }
      );
    }

    if (mode === 'detail') {
      const id = (url.searchParams.get('id') ?? '').trim();
      const type = url.searchParams.get('type') ?? 'movie';
      if (!TMDB_ID_RE.test(id)) {
        return Response.json({ error: 'Invalid TMDB title id.' }, { status: 400 });
      }
      const detail = await resolveMovieDetail({ type, id });
      if (!detail) {
        return Response.json({ error: 'Title not found.' }, { status: 404 });
      }
      return Response.json(
        { detail },
        { headers: { 'Cache-Control': 'public, max-age=900' } }
      );
    }

    const type = url.searchParams.get('type') ?? 'movie';
    const genre = url.searchParams.get('genre') ?? 'All';
    const q = url.searchParams.get('q') ?? '';
    const skip = Number.parseInt(url.searchParams.get('skip') ?? '0', 10) || 0;
    const data = await resolveMoviesCatalog({ type, genre, q, skip });
    return Response.json(data, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch (err) {
    const status = (err as Error & { statusCode?: number }).statusCode || 502;
    const code = (err as Error & { code?: string }).code;
    return Response.json(
      {
        error: err instanceof Error ? err.message : 'TMDB lookup failed.',
        code,
        items: [],
      },
      { status }
    );
  }
}
