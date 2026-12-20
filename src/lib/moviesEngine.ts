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

export interface MovieCatalogResponse {
  items: MovieSummary[];
  type: MovieMediaType;
  genre: string;
  query: string;
  skip: number;
  nextSkip: number;
  hasMore: boolean;
  source: 'tmdb';
}

export class MovieApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'MovieApiError';
    this.status = status;
    this.code = code;
  }
}

export const MOVIE_GENRES = [
  'All',
  'Action',
  'Comedy',
  'Drama',
  'Sci-Fi',
  'Thriller',
  'Horror',
  'Animation',
  'Crime',
  'Adventure',
  'Romance',
  'Fantasy',
  'Mystery',
  'Documentary',
] as const;

const WATCHLIST_STORAGE_KEY = 'voskchat_tmdb_watchlist_v2';

export async function fetchMoviesCatalog(
  params: {
    type: MovieMediaType;
    genre?: string;
    q?: string;
    skip?: number;
  },
  signal?: AbortSignal
): Promise<MovieCatalogResponse> {
  const qs = new URLSearchParams({
    mode: 'catalog',
    type: params.type,
    skip: String(Math.max(0, Math.floor(params.skip ?? 0))),
  });
  if (params.q && params.q.trim()) {
    qs.set('q', params.q.trim());
  } else if (params.genre && params.genre !== 'All') {
    qs.set('genre', params.genre);
  }
  const res = await fetch(`/api/movies?${qs.toString()}`, { signal });
  const body = (await res.json().catch(() => ({}))) as Partial<MovieCatalogResponse> & {
    error?: string;
    code?: string;
  };
  if (!res.ok) {
    throw new MovieApiError(
      body.error || `Could not load TMDB catalog (${res.status}).`,
      res.status,
      body.code
    );
  }
  return {
    items: Array.isArray(body.items) ? body.items : [],
    type: body.type === 'series' ? 'series' : 'movie',
    genre: body.genre || 'All',
    query: body.query || '',
    skip: Number(body.skip) || 0,
    nextSkip: Number(body.nextSkip) || 20,
    hasMore: Boolean(body.hasMore),
    source: 'tmdb',
  };
}

export async function fetchMovieDetail(
  type: MovieMediaType,
  id: string,
  signal?: AbortSignal
): Promise<MovieDetail> {
  const qs = new URLSearchParams({ mode: 'detail', type, id });
  const res = await fetch(`/api/movies?${qs.toString()}`, { signal });
  const body = (await res.json().catch(() => ({}))) as {
    detail?: MovieDetail;
    error?: string;
    code?: string;
  };
  if (!res.ok) {
    throw new MovieApiError(
      body.error || `Could not load title details (${res.status}).`,
      res.status,
      body.code
    );
  }
  if (!body.detail) {
    throw new MovieApiError('Title details are unavailable.', 404);
  }
  return body.detail;
}

export async function fetchSeasonEpisodes(
  id: string,
  season: number,
  signal?: AbortSignal
): Promise<MovieEpisode[]> {
  const qs = new URLSearchParams({
    mode: 'season',
    id,
    season: String(season),
  });
  const res = await fetch(`/api/movies?${qs.toString()}`, { signal });
  if (!res.ok) return [];
  const body = (await res.json().catch(() => ({}))) as {
    episodes?: MovieEpisode[];
  };
  return Array.isArray(body.episodes) ? body.episodes : [];
}

export function getTrailerHlsUrl(videoId: string): string {
  return `/api/movies?mode=trailer_hls&vid=${encodeURIComponent(videoId.trim())}`;
}

export function loadWatchlist(): MovieSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MovieSummary =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as MovieSummary).id === 'string' &&
        (item as MovieSummary).id.startsWith('tmdb:') &&
        typeof (item as MovieSummary).title === 'string'
    );
  } catch {
    return [];
  }
}

export function saveWatchlist(list: MovieSummary[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WATCHLIST_STORAGE_KEY,
      JSON.stringify(list.slice(0, 120))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function toggleWatchlistItem(
  current: MovieSummary[],
  item: MovieSummary
): MovieSummary[] {
  const exists = current.some((x) => x.id === item.id);
  const next = exists
    ? current.filter((x) => x.id !== item.id)
    : [item, ...current];
  saveWatchlist(next);
  return next;
}
