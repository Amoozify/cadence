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
  provider?: 'dailymotion';
}

export interface MovieProductionCompany {
  name: string;
  logoUrl: string;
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
  runtimeMinutes: number | null;
  language: string;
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
  logoUrl: string;
  trailers: MovieTrailer[];
  productionCompanies: MovieProductionCompany[];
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
const TMDB_IMG_ORIGINAL = 'https://image.tmdb.org/t/p/original';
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
      ? 'credits,similar,watch/providers,content_ratings,images'
      : 'credits,similar,watch/providers,release_dates,images';

  const raw = await fetchTmdbJson(
    `/${tmdbKind}/${tmdbId}`,
    {
      append_to_response: appendExtra,
      include_image_language: 'en,null',
    },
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

  // Transparent title logo from TMDB images
  let logoUrl = '';
  const imagesObj = raw.images as { logos?: Array<Record<string, unknown>> } | undefined;
  const logosList = Array.isArray(imagesObj?.logos) ? imagesObj.logos : [];
  const validLogos = logosList.filter(
    (l) => typeof l?.file_path === 'string' && l.file_path.startsWith('/')
  );
  if (validLogos.length > 0) {
    validLogos.sort((a, b) => {
      const aEn = a.iso_639_1 === 'en' ? 1 : 0;
      const bEn = b.iso_639_1 === 'en' ? 1 : 0;
      if (aEn !== bEn) return bEn - aEn;
      const aSvg = String(a.file_path).endsWith('.svg') ? 1 : 0;
      const bSvg = String(b.file_path).endsWith('.svg') ? 1 : 0;
      if (aSvg !== bSvg) return aSvg - bSvg; // prefer crisp PNG over SVG
      return Number(b.vote_average || 0) - Number(a.vote_average || 0);
    });
    logoUrl = `${TMDB_IMG_W500}${String(validLogos[0].file_path)}`;
  }

  // Non-YouTube trailers via Dailymotion API
  const trailers = await resolveNonYoutubeTrailers(summary.title, summary.year, mediaType);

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
  let runtimeMinutes: number | null = null;
  if (typeof raw.runtime === 'number' && raw.runtime > 0) {
    runtimeMinutes = Math.round(raw.runtime);
    runtime = formatRuntime(raw.runtime);
  } else if (
    Array.isArray(raw.episode_run_time) &&
    typeof raw.episode_run_time[0] === 'number' &&
    raw.episode_run_time[0] > 0
  ) {
    runtimeMinutes = Math.round(raw.episode_run_time[0]);
    runtime = `${formatRuntime(raw.episode_run_time[0])} / ep`;
  }

  // Spoken / Original Language
  let language = '';
  if (Array.isArray(raw.spoken_languages) && raw.spoken_languages.length > 0) {
    const firstLang = raw.spoken_languages[0] as { english_name?: unknown; name?: unknown };
    if (typeof firstLang?.english_name === 'string' && firstLang.english_name.trim()) {
      language = firstLang.english_name.trim();
    } else if (typeof firstLang?.name === 'string' && firstLang.name.trim()) {
      language = firstLang.name.trim();
    }
  }
  if (!language && typeof raw.original_language === 'string' && raw.original_language.trim()) {
    try {
      const dn = new Intl.DisplayNames(['en'], { type: 'language' });
      language = dn.of(raw.original_language.trim()) || raw.original_language.toUpperCase();
    } catch {
      language = raw.original_language.toUpperCase();
    }
  }

  // Production companies / studio logos
  const productionCompanies: MovieProductionCompany[] = [];
  if (Array.isArray(raw.production_companies)) {
    for (const pc of raw.production_companies.slice(0, 6)) {
      if (!pc || typeof pc !== 'object') continue;
      const name = typeof (pc as { name?: unknown }).name === 'string'
        ? ((pc as { name: string }).name).trim()
        : '';
      const logoPath = typeof (pc as { logo_path?: unknown }).logo_path === 'string'
        ? (pc as { logo_path: string }).logo_path
        : '';
      if (!name) continue;
      productionCompanies.push({
        name,
        logoUrl: logoPath.startsWith('/') ? `${TMDB_IMG_W185}${logoPath}` : '',
      });
    }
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
    runtimeMinutes,
    language,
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
    backdropUrl:
      typeof raw.backdrop_path === 'string' && raw.backdrop_path
        ? `${TMDB_IMG_ORIGINAL}${raw.backdrop_path}`
        : summary.backdropUrl,
    logoUrl,
    trailers,
    productionCompanies,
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

export const DAILYMOTION_ID_RE = /^[a-zA-Z0-9]{4,20}$/;

function isAllowedHlsProxyUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'dailymotion.com' ||
      host.endsWith('.dailymotion.com') ||
      host === 'dmcdn.net' ||
      host.endsWith('.dmcdn.net')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function rewriteHlsManifest(manifest: string, baseUrl: string): string {
  const toProxy = (rawRef: string): string => {
    try {
      const abs = new URL(rawRef.trim(), baseUrl).toString();
      if (!isAllowedHlsProxyUrl(abs)) return rawRef;
      return `/api/movies?mode=hls_proxy&url=${encodeURIComponent(abs)}`;
    } catch {
      return rawRef;
    }
  };

  return manifest
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_m, uri: string) => `URI="${toProxy(uri)}"`);
      }
      return toProxy(trimmed);
    })
    .join('\n');
}

export async function resolveNonYoutubeTrailers(
  title: string,
  year: string,
  mediaType: MovieMediaType
): Promise<MovieTrailer[]> {
  const cleanTitle = title.replace(/[:\-–]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanTitle) return [];

  const titleTokens = cleanTitle
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const queries = [
    `${cleanTitle} ${year ? `${year} ` : ''}official trailer`,
    `${cleanTitle} trailer`,
  ];

  const badWords =
    /\b(reaction|review|explained|ending|breakdown|recap|parody|ost|soundtrack|interview|podcast|gameplay|full movie)\b/i;

  const candidates: Array<{ score: number; trailer: MovieTrailer }> = [];
  const seenIds = new Set<string>();

  for (const q of queries) {
    try {
      const url = new URL('https://api.dailymotion.com/videos');
      url.searchParams.set('search', q);
      url.searchParams.set('limit', '10');
      url.searchParams.set('fields', 'id,title,duration');
      url.searchParams.set('flags', 'no_live');

      const res = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5500),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        list?: Array<{ id?: string; title?: string; duration?: number }>;
      };
      for (const item of json.list ?? []) {
        const vid = typeof item.id === 'string' ? item.id.trim() : '';
        const vTitle = typeof item.title === 'string' ? item.title.trim() : '';
        const duration = Number(item.duration) || 0;
        if (!vid || !DAILYMOTION_ID_RE.test(vid) || seenIds.has(vid) || !vTitle) {
          continue;
        }
        if (duration > 0 && (duration < 18 || duration > 320)) continue;
        if (badWords.test(vTitle)) continue;

        const lower = vTitle.toLowerCase();
        const matchedTokens = titleTokens.filter((t) => lower.includes(t)).length;
        if (titleTokens.length > 0 && matchedTokens === 0) continue;

        let score = matchedTokens * 10;
        if (lower.includes('official trailer')) score += 25;
        else if (lower.includes('trailer')) score += 16;
        else if (lower.includes('teaser')) score += 10;
        if (year && lower.includes(year)) score += 8;
        if (mediaType === 'series' && /\b(season|series|tv)\b/i.test(lower)) score += 4;
        if (duration >= 45 && duration <= 210) score += 6;

        seenIds.add(vid);
        candidates.push({
          score,
          trailer: {
            id: vid,
            title: vTitle,
            type: lower.includes('teaser') ? 'Teaser' : 'Trailer',
            provider: 'dailymotion',
          },
        });
      }
      if (candidates.length >= 3) break;
    } catch {
      // Non-fatal fallback
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 4).map((c) => c.trailer);
}

export async function resolveTrailerHls(vid: string): Promise<{
  contentType: string;
  body: string;
} | null> {
  if (!DAILYMOTION_ID_RE.test(vid)) return null;
  const metaRes = await fetch(
    `https://www.dailymotion.com/player/metadata/video/${encodeURIComponent(vid)}`,
    {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: 'https://www.dailymotion.com/',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    }
  );
  if (!metaRes.ok) return null;
  const meta = (await metaRes.json()) as {
    qualities?: Record<string, Array<{ type?: string; url?: string }>>;
  };
  const autoList = meta.qualities?.auto ?? [];
  const masterUrl =
    autoList.find((q) => typeof q?.url === 'string' && q.url.includes('.m3u8'))?.url ??
    autoList[0]?.url;
  if (!masterUrl || !isAllowedHlsProxyUrl(masterUrl)) return null;

  const m3u8Res = await fetch(masterUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Referer: 'https://www.dailymotion.com/',
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!m3u8Res.ok) return null;
  const rawManifest = await m3u8Res.text();
  return {
    contentType: 'application/vnd.apple.mpegurl; charset=utf-8',
    body: rewriteHlsManifest(rawManifest, m3u8Res.url || masterUrl),
  };
}

export async function resolveHlsProxy(rawUrl: string): Promise<{
  status: number;
  contentType: string;
  data: Buffer | string;
} | null> {
  const allowed = isAllowedHlsProxyUrl(rawUrl);
  if (!allowed) return null;

  const upstream = await fetch(allowed.toString(), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Referer: 'https://www.dailymotion.com/',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!upstream.ok) {
    return {
      status: upstream.status,
      contentType: 'text/plain',
      data: `Upstream error (${upstream.status})`,
    };
  }

  const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
  const isManifest =
    contentType.toLowerCase().includes('mpegurl') ||
    allowed.pathname.toLowerCase().endsWith('.m3u8');

  if (isManifest) {
    const text = await upstream.text();
    return {
      status: 200,
      contentType: 'application/vnd.apple.mpegurl; charset=utf-8',
      data: rewriteHlsManifest(text, upstream.url || allowed.toString()),
    };
  }

  const buf = Buffer.from(await upstream.arrayBuffer());
  return {
    status: 200,
    contentType,
    data: buf,
  };
}

export async function GET(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    const mode = url.searchParams.get('mode') ?? 'catalog';

    if (mode === 'trailer_hls') {
      const vid = (url.searchParams.get('vid') ?? '').trim();
      if (!DAILYMOTION_ID_RE.test(vid)) {
        return Response.json({ error: 'Invalid trailer id.' }, { status: 400 });
      }
      const hls = await resolveTrailerHls(vid);
      if (!hls) {
        return Response.json({ error: 'Trailer stream unavailable.' }, { status: 404 });
      }
      return new Response(hls.body, {
        status: 200,
        headers: {
          'Content-Type': hls.contentType,
          'Cache-Control': 'public, max-age=180',
        },
      });
    }

    if (mode === 'hls_proxy') {
      const targetUrl = (url.searchParams.get('url') ?? '').trim();
      const proxied = await resolveHlsProxy(targetUrl);
      if (!proxied) {
        return Response.json({ error: 'Invalid or disallowed stream URL.' }, { status: 400 });
      }
      return new Response(
        typeof proxied.data === 'string' ? proxied.data : new Uint8Array(proxied.data),
        {
          status: proxied.status,
          headers: {
            'Content-Type': proxied.contentType,
            'Cache-Control': 'public, max-age=120',
          },
        }
      );
    }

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
