import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  ExternalLink,
  Film,
  Info,
  Loader2,
  Menu,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  Tv,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { ShareMovieModal } from './ShareMovieModal';
import { WatchTogetherModal } from './WatchTogetherModal';
import { clearInviteCodeFromUrl, getInviteCodeFromUrl } from '../lib/mediaPartyNet';
import { MovieSharePayload } from '../utils/chatPayloads';
import {
  MOVIE_GENRES,
  MovieApiError,
  MovieDetail,
  MovieEpisode,
  MovieMediaType,
  MovieSummary,
  fetchMovieDetail,
  fetchMoviesCatalog,
  fetchSeasonEpisodes,
  getTrailerHlsUrl,
  loadWatchlist,
  toggleWatchlistItem,
} from '../lib/moviesEngine';

interface MoviesViewProps {
  selfMember: MemberPresence;
  members?: MemberPresence[];
  friendPeerUids?: string[];
  focusedMovie?: MovieSharePayload | null;
  onClearFocusedMovie?: () => void;
  onShareMovieToDm?: (peerUid: string, movie: MovieSummary, note?: string) => void;
  onOpenDm?: (peerUid: string) => void;
  onOpenProfileSettings: () => void;
  onOpenMobileSidebar: () => void;
}

type MoviesTab = 'movie' | 'series' | 'watchlist';

const STATUS_DOT_COLOR: Record<MemberPresence['status'], string> = {
  online: 'bg-[#48E58B]',
  idle: 'bg-[#FDE047]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

function formatReleaseDateDisplay(raw: string): string {
  if (!raw) return '';
  const d = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatEndsAt(runtimeMinutes: number | null | undefined): string {
  if (!runtimeMinutes || !Number.isFinite(runtimeMinutes) || runtimeMinutes <= 0) {
    return '';
  }
  const end = new Date(Date.now() + runtimeMinutes * 60 * 1000);
  return end.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortRuntime(runtimeMinutes: number | null | undefined, fallback: string): string {
  if (runtimeMinutes && Number.isFinite(runtimeMinutes) && runtimeMinutes > 0) {
    const h = Math.floor(runtimeMinutes / 60);
    const m = runtimeMinutes % 60;
    if (h <= 0) return `${m}m`;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return fallback.replace(/\s*\([^)]*\)/g, '').trim();
}

function useHlsVideoAttachment(
  videoEl: HTMLVideoElement | null,
  hlsUrl: string | null,
  enabled: boolean,
  skipIntro = false
): { isReady: boolean; hasError: boolean } {
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsReady(false);
    setHasError(false);

    if (!videoEl || !hlsUrl || !enabled) return;

    let hls: Hls | null = null;
    let cancelled = false;
    let didSkipIntro = false;

    const handleLoadedMetadata = () => {
      if (cancelled || !skipIntro || didSkipIntro) return;
      if (Number.isFinite(videoEl.duration) && videoEl.duration > 15 && videoEl.currentTime < 1.5) {
        didSkipIntro = true;
        try {
          videoEl.currentTime = 2.6;
        } catch {
          // ignore seek failures before buffer
        }
      }
    };

    const handlePlaying = () => {
      if (cancelled) return;
      if (videoEl.readyState >= 2) {
        setIsReady(true);
      }
      void videoEl.play().catch(() => undefined);
    };

    const handleCanPlay = () => {
      if (cancelled) return;
      void videoEl.play().catch(() => undefined);
      if (videoEl.readyState >= 3) {
        setIsReady(true);
      }
    };

    const handleError = () => {
      if (cancelled) return;
      setHasError(true);
    };

    videoEl.addEventListener('loadedmetadata', handleLoadedMetadata);
    videoEl.addEventListener('canplay', handleCanPlay);
    videoEl.addEventListener('playing', handlePlaying);
    videoEl.addEventListener('error', handleError);

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 20,
        startLevel: -1,
        capLevelToPlayerSize: false,
      });
      hls.loadSource(hlsUrl);
      hls.attachMedia(videoEl);
      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        if (cancelled) return;
        if (data.levels && data.levels.length > 0 && hls) {
          // Pick crisp 720p/1080p HD level immediately instead of blurry 240p/380p
          let bestIdx = data.levels.length - 1;
          let bestScore = -1;
          data.levels.forEach((lvl, idx) => {
            const h = lvl.height || 0;
            const score = h <= 1080 ? h : 1080 - (h - 1080) * 0.1;
            if (score >= bestScore) {
              bestScore = score;
              bestIdx = idx;
            }
          });
          hls.startLevel = bestIdx;
          hls.currentLevel = bestIdx;
          hls.nextLevel = bestIdx;
        }
        void videoEl.play().catch(() => undefined);
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (cancelled) return;
        if (data.fatal) {
          setHasError(true);
          hls?.destroy();
        }
      });
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = hlsUrl;
      void videoEl.play().catch(() => undefined);
    } else {
      setHasError(true);
    }

    return () => {
      cancelled = true;
      videoEl.removeEventListener('loadedmetadata', handleLoadedMetadata);
      videoEl.removeEventListener('canplay', handleCanPlay);
      videoEl.removeEventListener('playing', handlePlaying);
      videoEl.removeEventListener('error', handleError);
      if (hls) {
        hls.destroy();
      }
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [videoEl, hlsUrl, enabled, skipIntro]);

  return { isReady, hasError };
}

const PosterCard: React.FC<{
  item: MovieSummary;
  isSaved: boolean;
  onOpenDetail: (item: MovieSummary, autoPlay: boolean) => void;
  onToggleSave: (item: MovieSummary) => void;
  onShareMovie?: (item: MovieSummary) => void;
}> = ({ item, isSaved, onOpenDetail, onToggleSave, onShareMovie }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="group relative flex flex-col">
      <button
        type="button"
        onClick={() => onOpenDetail(item, false)}
        aria-label={`Open ${item.title}`}
        className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#1A1F33] text-left shadow-[4px_4px_0px_#11131C] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-1 hover:shadow-[6px_7px_0px_#11131C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE047] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] dark:hover:border-[#FDE047] dark:hover:shadow-[6px_7px_0px_#06070C]"
      >
        {!imgFailed ? (
          <img
            src={item.posterUrl}
            alt={item.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2E3659] via-[#1B2036] to-[#121626] p-4 text-center">
            <Film className="mb-2 h-8 w-8 text-[#FDE047]" />
            <span className="line-clamp-3 font-display text-sm font-extrabold text-white">
              {item.title}
            </span>
            {item.year && (
              <span className="mt-1 font-mono text-[11px] font-bold text-white/60">
                {item.year}
              </span>
            )}
          </div>
        )}

        {item.badge && (
          <span
            className={`absolute right-2 top-2 rounded-md border-[1.5px] border-[#11131C] px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider shadow-[2px_2px_0px_#11131C] ${
              item.badge === 'MOST LIKED'
                ? 'bg-white text-[#11131C]'
                : 'bg-[#FDE047] text-[#11131C]'
            }`}
          >
            {item.badge}
          </span>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0B0D14]/95 via-[#0B0D14]/45 to-transparent" />

        <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] ${
              isSaved
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#FDE047] text-[#11131C]'
            }`}
          >
            {isSaved ? (
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            ) : (
              <Bookmark className="h-3.5 w-3.5 stroke-[2.5]" />
            )}
          </span>
          {item.imdbRating !== null && (
            <span className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-[#11131C] bg-[#11131C]/90 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#FDE047] tabular-nums">
              <Star className="h-2.5 w-2.5 fill-[#FDE047] text-[#FDE047]" />
              {item.imdbRating.toFixed(1)}
            </span>
          )}
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0D14]/55 opacity-0 backdrop-blur-[2px] transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[3px_3px_0px_#11131C]">
            <Play className="ml-0.5 h-5 w-5 fill-[#11131C]" />
          </span>
          <span className="rounded-lg border border-[#11131C] bg-white px-2.5 py-1 font-display text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C]">
            View Details
          </span>
        </div>
      </button>

      {/* Bottom-right Quick Actions: Send to DM + Watchlist */}
      <div className="absolute bottom-[52px] right-2 z-10 flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
        {onShareMovie && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShareMovie(item);
            }}
            title="Send to DM"
            aria-label={`Send ${item.title} to DM`}
            className="ink-btn flex h-7 w-7 items-center justify-center rounded-lg bg-[#38BDF8] text-[#11131C] hover:bg-[#FDE047]"
          >
            <Send className="h-3.5 w-3.5 stroke-[2.5]" />
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(item);
          }}
          title={isSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
          aria-label={
            isSaved
              ? `Remove ${item.title} from Watchlist`
              : `Add ${item.title} to Watchlist`
          }
          className={`ink-btn flex h-7 w-7 items-center justify-center rounded-lg ${
            isSaved
              ? 'bg-[#48E58B] text-[#11131C]'
              : 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-white'
          }`}
        >
          {isSaved ? (
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          ) : (
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          )}
        </button>
      </div>

      <div className="mt-2 px-0.5">
        <p className="truncate font-display text-[13px] font-extrabold leading-tight text-[#11131C] dark:text-[#F1F4FF]">
          {item.title}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#525A78] dark:text-[#94A3B8]">
          {item.year && <span className="tabular-nums">{item.year}</span>}
          {item.year && item.genres[0] && <span>•</span>}
          {item.genres[0] && <span className="truncate">{item.genres[0]}</span>}
        </div>
      </div>
    </div>
  );
};

const PosterSkeleton: React.FC = () => (
  <div className="flex flex-col animate-pulse">
    <div className="aspect-[2/3] w-full rounded-2xl border-2 border-[#11131C]/20 bg-[#D8DDF8] dark:border-[#353D5E]/60 dark:bg-[#1E2338]" />
    <div className="mt-2 h-3.5 w-3/4 rounded bg-[#CBD2F0] dark:bg-[#252B45]" />
    <div className="mt-1 h-2.5 w-1/2 rounded bg-[#D8DDF8] dark:bg-[#1E2338]" />
  </div>
);

export const MoviesView: React.FC<MoviesViewProps> = ({
  selfMember,
  members = [],
  friendPeerUids = [],
  focusedMovie = null,
  onClearFocusedMovie,
  onShareMovieToDm,
  onOpenDm,
  onOpenProfileSettings,
  onOpenMobileSidebar,
}) => {
  const [activeTab, setActiveTab] = useState<MoviesTab>('movie');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [items, setItems] = useState<MovieSummary[]>([]);
  const [nextSkip, setNextSkip] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isConfigMissing, setIsConfigMissing] = useState(false);

  const [heroIndex, setHeroIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [failedBackdrops, setFailedBackdrops] = useState<Record<string, boolean>>({});

  const [watchlist, setWatchlist] = useState<MovieSummary[]>(() => loadWatchlist());

  // Detail & non-YouTube background trailer state
  const [selectedItem, setSelectedItem] = useState<MovieSummary | null>(null);
  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [playerMode, setPlayerMode] = useState<'none' | 'trailer' | 'movie'>('none');
  const [activeTrailerIdx, setActiveTrailerIdx] = useState(0);
  const [isBgMuted, setIsBgMuted] = useState(true);
  const [isBgPaused, setIsBgPaused] = useState(false);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  // Share modal state
  const [shareMovieItem, setShareMovieItem] = useState<MovieSummary | null>(null);

  // Watch Together room modal state
  const [watchPartyInviteCode, setWatchPartyInviteCode] = useState<string | null>(() =>
    getInviteCodeFromUrl('movie')
  );
  const [isWatchPartyOpen, setIsWatchPartyOpen] = useState<boolean>(() =>
    Boolean(getInviteCodeFromUrl('movie'))
  );
  const [watchPartyMovie, setWatchPartyMovie] = useState<MovieSummary | null>(null);
  const [watchPartyDetail, setWatchPartyDetail] = useState<MovieDetail | null>(null);

  // TV Season episode state
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonEpisodesMap, setSeasonEpisodesMap] = useState<Record<number, MovieEpisode[]>>({});
  const [isSeasonLoading, setIsSeasonLoading] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const detailScrollRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadMoreLockRef = useRef(false);
  const catalogReqIdRef = useRef(0);
  const detailReqIdRef = useRef(0);

  const [bgVideoEl, setBgVideoEl] = useState<HTMLVideoElement | null>(null);
  const [theaterVideoEl, setTheaterVideoEl] = useState<HTMLVideoElement | null>(null);

  const mediaType: MovieMediaType = activeTab === 'series' ? 'series' : 'movie';
  const isSearchMode = debouncedQuery.trim().length > 0;
  const watchlistIds = useMemo(
    () => new Set(watchlist.map((w) => w.id)),
    [watchlist]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadInitialCatalog = useCallback(async () => {
    if (activeTab === 'watchlist' && !isSearchMode) {
      setIsLoading(false);
      setError(null);
      setIsConfigMissing(false);
      return;
    }

    const reqId = ++catalogReqIdRef.current;
    setIsLoading(true);
    setError(null);
    setIsConfigMissing(false);
    setItems([]);
    setNextSkip(0);
    setHasMore(true);
    setHeroIndex(0);
    loadMoreLockRef.current = false;

    try {
      const data = await fetchMoviesCatalog({
        type: mediaType,
        genre: selectedGenre,
        q: debouncedQuery,
        skip: 0,
      });
      if (catalogReqIdRef.current !== reqId) return;
      setItems(data.items);
      setNextSkip(data.nextSkip);
      setHasMore(data.hasMore);
    } catch (err) {
      if (catalogReqIdRef.current !== reqId) return;
      if (err instanceof MovieApiError && err.code === 'TMDB_NOT_CONFIGURED') {
        setIsConfigMissing(true);
      }
      setError(err instanceof Error ? err.message : 'Unable to reach TMDB API.');
      setHasMore(false);
    } finally {
      if (catalogReqIdRef.current === reqId) {
        setIsLoading(false);
      }
    }
  }, [activeTab, mediaType, selectedGenre, debouncedQuery, isSearchMode]);

  useEffect(() => {
    void loadInitialCatalog();
  }, [loadInitialCatalog]);

  const loadMore = useCallback(async () => {
    if (activeTab === 'watchlist' && !isSearchMode) return;
    if (loadMoreLockRef.current || isLoading || isLoadingMore || !hasMore) return;
    loadMoreLockRef.current = true;
    const reqId = catalogReqIdRef.current;
    setIsLoadingMore(true);

    try {
      const data = await fetchMoviesCatalog({
        type: mediaType,
        genre: selectedGenre,
        q: debouncedQuery,
        skip: nextSkip,
      });
      if (catalogReqIdRef.current !== reqId) return;
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        for (const entry of data.items) {
          if (!seen.has(entry.id)) {
            seen.add(entry.id);
            merged.push(entry);
          }
        }
        return merged;
      });
      setNextSkip(data.nextSkip);
      setHasMore(data.hasMore && data.items.length > 0);
    } catch {
      setHasMore(false);
    } finally {
      if (catalogReqIdRef.current === reqId) {
        setIsLoadingMore(false);
      }
      loadMoreLockRef.current = false;
    }
  }, [
    activeTab,
    isSearchMode,
    isLoading,
    isLoadingMore,
    hasMore,
    mediaType,
    selectedGenre,
    debouncedQuery,
    nextSkip,
  ]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = scrollContainerRef.current;
    if (!sentinel || !hasMore || (activeTab === 'watchlist' && !isSearchMode) || selectedItem) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore();
        }
      },
      { root, rootMargin: '420px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore, activeTab, isSearchMode, items.length, selectedItem]);

  const heroItems = useMemo(() => {
    if (isSearchMode || activeTab === 'watchlist') return [];
    return items.slice(0, 6);
  }, [items, isSearchMode, activeTab]);

  useEffect(() => {
    if (heroItems.length <= 1 || isHeroPaused || selectedItem) return;
    const timer = window.setInterval(() => {
      setHeroIndex((cur) => (cur + 1) % heroItems.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [heroItems.length, isHeroPaused, selectedItem]);

  const currentHero = heroItems[heroIndex % Math.max(1, heroItems.length)] ?? null;

  const handleToggleSave = useCallback((item: MovieSummary) => {
    setWatchlist((prev) => toggleWatchlistItem(prev, item));
  }, []);

  const openDetailModal = useCallback(
    async (item: MovieSummary, autoPlay: boolean) => {
      const reqId = ++detailReqIdRef.current;
      setSelectedItem(item);
      setDetail(null);
      setDetailError(null);
      setIsDetailLoading(true);
      setPlayerMode('none');
      setActiveTrailerIdx(0);
      setIsBgMuted(true);
      setIsBgPaused(false);
      setIsOverviewExpanded(false);
      setLogoFailed(false);
      setSelectedSeason(1);
      setSeasonEpisodesMap({});
      setIsSeasonLoading(false);
      detailScrollRef.current?.scrollTo({ top: 0 });

      try {
        const fetched = await fetchMovieDetail(item.type, item.id);
        if (detailReqIdRef.current !== reqId) return;
        setDetail(fetched);
        if (fetched.seasons.length > 0) {
          const firstSeason = fetched.seasons[0];
          setSelectedSeason(firstSeason);
          setSeasonEpisodesMap({ [firstSeason]: fetched.episodes });
        }
        if (autoPlay) {
          if (fetched.type === 'movie') {
            setPlayerMode('movie');
          } else if (fetched.trailers.length > 0) {
            setPlayerMode('trailer');
          }
        }
      } catch (err) {
        if (detailReqIdRef.current !== reqId) return;
        setDetailError(
          err instanceof Error ? err.message : 'Could not load TMDB details.'
        );
      } finally {
        if (detailReqIdRef.current === reqId) {
          setIsDetailLoading(false);
        }
      }
    },
    []
  );

  // Open detail automatically when navigated from a DM MovieShareEmbed
  useEffect(() => {
    if (!focusedMovie) return;
    const summary: MovieSummary = {
      id: focusedMovie.id,
      type: focusedMovie.type,
      title: focusedMovie.title,
      year: focusedMovie.year ?? '',
      description: focusedMovie.description ?? '',
      genres: focusedMovie.genres ?? [],
      imdbRating: focusedMovie.imdbRating ?? null,
      voteCount: 0,
      runtime: focusedMovie.runtime ?? '',
      posterUrl: focusedMovie.posterUrl,
      posterSmallUrl: focusedMovie.posterUrl,
      backdropUrl: focusedMovie.backdropUrl || focusedMovie.posterUrl,
      logoUrl: '',
      cast: [],
      director: [],
      country: '',
      released: '',
      badge: null,
      trailerIds: [],
    };
    setActiveTab(focusedMovie.type === 'series' ? 'series' : 'movie');
    void openDetailModal(summary, false);
    onClearFocusedMovie?.();
  }, [focusedMovie, onClearFocusedMovie, openDetailModal]);

  const handleSelectSeason = useCallback(
    async (seasonNum: number) => {
      setSelectedSeason(seasonNum);
      if (!detail || detail.type !== 'series') return;
      if (seasonEpisodesMap[seasonNum]) return;
      setIsSeasonLoading(true);
      try {
        const eps = await fetchSeasonEpisodes(detail.id, seasonNum);
        setSeasonEpisodesMap((prev) => ({ ...prev, [seasonNum]: eps }));
      } finally {
        setIsSeasonLoading(false);
      }
    },
    [detail, seasonEpisodesMap]
  );

  const closeDetailModal = useCallback(() => {
    detailReqIdRef.current += 1;
    setSelectedItem(null);
    setDetail(null);
    setPlayerMode('none');
    setDetailError(null);
    setSeasonEpisodesMap({});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isWatchPartyOpen) {
          setIsWatchPartyOpen(false);
          setWatchPartyInviteCode(null);
          clearInviteCodeFromUrl('movie');
        } else if (shareMovieItem) {
          setShareMovieItem(null);
        } else if (playerMode !== 'none') {
          setPlayerMode('none');
        } else if (selectedItem) {
          closeDetailModal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, playerMode, shareMovieItem, isWatchPartyOpen, closeDetailModal]);

  const activeTrailers = detail?.trailers ?? [];
  const activeTrailer = activeTrailers[activeTrailerIdx] ?? null;
  const activeTrailerHlsUrl = activeTrailer ? getTrailerHlsUrl(activeTrailer.id) : null;

  // Background auto-playing non-YouTube trailer (muted by default, pauses when theater player is open)
  const bgTrailerAttach = useHlsVideoAttachment(
    bgVideoEl,
    activeTrailerHlsUrl,
    Boolean(selectedItem && activeTrailerHlsUrl && playerMode === 'none' && !isBgPaused),
    true
  );

  useEffect(() => {
    if (!bgVideoEl) return;
    bgVideoEl.muted = isBgMuted;
  }, [bgVideoEl, isBgMuted]);

  // Theater modal native HLS trailer player (unmuted, full controls)
  useHlsVideoAttachment(
    theaterVideoEl,
    activeTrailerHlsUrl,
    Boolean(selectedItem && activeTrailerHlsUrl && playerMode === 'trailer')
  );

  const activeTmdbId = selectedItem ? selectedItem.id.split(':')[2] ?? null : null;
  const movieEmbedUrl =
    selectedItem?.type === 'movie' && activeTmdbId
      ? `https://bingeapi.st/embed/movie/${activeTmdbId}`
      : selectedItem?.type === 'series' && activeTmdbId
        ? `https://bingeapi.st/embed/tv/${activeTmdbId}/${selectedSeason}/1`
        : null;

  const displayedCards =
    activeTab === 'watchlist' && !isSearchMode ? watchlist : items;

  const currentSeasonEpisodes = seasonEpisodesMap[selectedSeason] ?? [];

  const handleSelectTab = (tab: MoviesTab) => {
    setActiveTab(tab);
    if (tab !== 'watchlist') {
      setSelectedGenre('All');
    }
    if (selectedItem) {
      closeDetailModal();
    }
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Build MovieSummary from selected detail for sharing / watchlist
  const currentSummaryForAction: MovieSummary | null = selectedItem
    ? {
        ...selectedItem,
        title: detail?.title ?? selectedItem.title,
        genres: detail?.genres.length ? detail.genres : selectedItem.genres,
        imdbRating: detail?.imdbRating ?? selectedItem.imdbRating,
        runtime: detail?.runtime || selectedItem.runtime,
        backdropUrl: detail?.backdropUrl || selectedItem.backdropUrl,
        description: detail?.description || selectedItem.description,
      }
    : null;

  const detailOverview =
    detail?.description ||
    selectedItem?.description ||
    'No overview available on TMDB yet.';
  const isLongOverview = detailOverview.length > 210;

  const formattedRelease = formatReleaseDateDisplay(
    detail?.released || selectedItem?.released || ''
  );
  const shortRuntime = formatShortRuntime(
    detail?.runtimeMinutes,
    detail?.runtime || selectedItem?.runtime || ''
  );
  const endsAtLabel = formatEndsAt(detail?.runtimeMinutes);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#EEF1FF] text-[#11131C] dark:bg-[#0B0D14] dark:text-[#F1F4FF]">
      {/* Top Header Bar */}
      <header className="z-20 flex shrink-0 flex-wrap items-center gap-2.5 border-b-2 border-[#11131C] bg-white/95 px-3 py-2.5 backdrop-blur-md sm:flex-nowrap sm:gap-3 sm:px-5 dark:border-[#2C3352] dark:bg-[#111524]/95">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open menu"
          className="ink-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF1FF] text-[#11131C] md:hidden dark:bg-[#1E2338] dark:text-[#F1F4FF]"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#38BDF8] via-[#6366F1] to-[#A855F7] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E]">
            <Tv className="h-5 w-5 stroke-[2.3]" />
          </div>
          <div className="hidden lg:block">
            <h1 className="font-display text-base font-black leading-none tracking-tight text-[#11131C] dark:text-white">
              Movies
            </h1>
            <p className="mt-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#525A78] dark:text-[#94A3B8]">
              Powered by TMDB
            </p>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#EEF1FF] p-1 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F33]">
          {(
            [
              { id: 'movie', label: 'Movies' },
              { id: 'series', label: 'Series' },
              {
                id: 'watchlist',
                label: `List${watchlist.length > 0 ? ` (${watchlist.length})` : ''}`,
              },
            ] as Array<{ id: MoviesTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 font-display text-xs font-extrabold transition-all ${
                  active
                    ? 'border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]'
                    : 'text-[#4B5270] hover:text-[#11131C] dark:text-[#9BA4C4] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Watch Together quick launcher */}
        <button
          type="button"
          onClick={() => {
            setWatchPartyMovie(currentSummaryForAction);
            setWatchPartyDetail(detail);
            setWatchPartyInviteCode(null);
            setIsWatchPartyOpen(true);
          }}
          className="vosk-press inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3 py-2 font-display text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:brightness-110 dark:border-[#353D5E]"
          title="Watch Together with friends"
        >
          <Users className="h-3.5 w-3.5 stroke-[2.5]" />
          <span className="hidden sm:inline">Watch Together</span>
        </button>

        {/* Search bar */}
        <div className="relative order-3 flex w-full min-w-0 flex-1 items-center sm:order-none sm:ml-auto sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#525A78] dark:text-[#94A3B8]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (selectedItem) closeDetailModal();
            }}
            placeholder={`Search TMDB ${activeTab === 'series' ? 'series' : 'movies & shows'}...`}
            aria-label="Search TMDB movies and series"
            className="h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#F4F6FF] pl-9 pr-9 text-sm font-semibold text-[#11131C] placeholder:text-[#6B728E] shadow-[2px_2px_0px_#11131C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#38BDF8] dark:border-[#353D5E] dark:bg-[#191E30] dark:text-white dark:placeholder:text-[#7E88AA] dark:focus:bg-[#1E243B]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedQuery('');
              }}
              aria-label="Clear search"
              className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-lg border border-[#11131C]/30 bg-white text-[#11131C] hover:bg-[#FDE047] dark:border-white/20 dark:bg-[#2A314E] dark:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenProfileSettings}
          title={selfMember.displayName}
          aria-label={`Open profile for ${selfMember.displayName}`}
          className="ink-btn relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-0.5 dark:bg-[#242A42]"
        >
          <DecoratedAvatar
            src={selfMember.avatar}
            alt={selfMember.displayName}
            decorationId={selfMember.avatarDecoration}
            sizeClass="h-9 w-9"
            imgClassName="rounded-full"
          />
          <span
            aria-hidden="true"
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#11131C] ${STATUS_DOT_COLOR[selfMember.status]}`}
          />
        </button>
      </header>

      {/* Main Content Area: Full-Bleed Sample-Matched Detail View OR Catalog Grid */}
      {selectedItem ? (
        <div
          ref={detailScrollRef}
          className="flex-1 overflow-y-auto bg-[#EEF1FF] dark:bg-[#0B0D14]"
        >
          {/* Full-bleed Hero Stage with Auto-Playing Non-YouTube Trailer Background */}
          <section className="relative min-h-[470px] w-full overflow-hidden border-b-[3px] border-[#11131C] bg-[#0B0D14] sm:min-h-[530px] lg:min-h-[560px] dark:border-[#2C3352]">
            {/* Base Backdrop Image */}
            <img
              src={detail?.backdropUrl ?? selectedItem.backdropUrl}
              alt={selectedItem.title}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = selectedItem.posterUrl;
              }}
              className="absolute inset-0 h-full w-full object-cover object-center brightness-[1.18] contrast-[1.08] saturate-[1.12]"
            />

            {/* Native HTML5 Video Layer (Non-YouTube HLS Trailer Auto-Play) */}
            {activeTrailerHlsUrl && playerMode === 'none' && !isBgPaused && !bgTrailerAttach.hasError && (
              <video
                ref={setBgVideoEl}
                autoPlay
                muted={isBgMuted}
                loop
                playsInline
                aria-hidden="true"
                className={`absolute inset-0 h-full w-full object-cover object-center brightness-[1.2] contrast-[1.08] saturate-[1.12] transition-opacity duration-500 ${
                  bgTrailerAttach.isReady ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Ultra-light Edge Vignettes ONLY so center, top, and right remain crisp & luminous */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(9,11,18,0.46)_0%,rgba(9,11,18,0.16)_28%,transparent_48%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(9,11,18,0.74)_0%,rgba(9,11,18,0.12)_18%,transparent_34%)]"
            />

            {/* Top Bar Controls inside Hero (Back Button + Background Trailer Controls) */}
            <div className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-6">
              <button
                type="button"
                onClick={closeDetailModal}
                className="ink-btn inline-flex items-center gap-2 rounded-xl bg-white/95 px-3.5 py-2 font-display text-xs font-black text-[#11131C] hover:bg-[#FDE047]"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2.75]" />
                <span>Back</span>
              </button>

              {activeTrailerHlsUrl && !bgTrailerAttach.hasError && (
                <div className="flex items-center gap-2">
                  <span className="hidden items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#111524]/85 px-2.5 py-1.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#48E58B] backdrop-blur-md sm:inline-flex">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        bgTrailerAttach.isReady && !isBgPaused
                          ? 'animate-pulse bg-[#48E58B]'
                          : 'bg-[#FDE047]'
                      }`}
                    />
                    {isBgPaused
                      ? 'Trailer Paused'
                      : bgTrailerAttach.isReady
                        ? 'Auto Trailer'
                        : 'Loading Trailer'}
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsBgPaused((v) => !v)}
                    title={isBgPaused ? 'Resume Background Trailer' : 'Pause Background Trailer'}
                    aria-label={isBgPaused ? 'Resume Background Trailer' : 'Pause Background Trailer'}
                    className="ink-btn flex h-9 w-9 items-center justify-center rounded-full bg-[#111524]/85 text-white backdrop-blur-md hover:bg-[#FDE047] hover:text-[#11131C]"
                  >
                    {isBgPaused ? (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    ) : (
                      <Pause className="h-4 w-4 fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsBgMuted((v) => !v)}
                    title={isBgMuted ? 'Unmute Background Trailer' : 'Mute Background Trailer'}
                    aria-label={isBgMuted ? 'Unmute Background Trailer' : 'Mute Background Trailer'}
                    className={`ink-btn flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                      isBgMuted
                        ? 'bg-[#111524]/85 text-white hover:bg-[#FDE047] hover:text-[#11131C]'
                        : 'bg-[#48E58B] text-[#11131C]'
                    }`}
                  >
                    {isBgMuted ? (
                      <VolumeX className="h-4 w-4 stroke-[2.5]" />
                    ) : (
                      <Volume2 className="h-4 w-4 stroke-[2.5]" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Sample-Matched 2-Column Hero Foreground */}
            <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-8 px-4 pb-10 pt-10 sm:px-8 sm:pb-12 sm:pt-14 lg:flex-row lg:items-end">
              {/* Left Column: Title Logo, Genres, Action Buttons, Meta, Director, Overview */}
              <div className="flex max-w-2xl flex-1 flex-col items-start">
                {/* Transparent Movie/Series Logo (with stylized cartoon title fallback) */}
                {detail?.logoUrl && !logoFailed ? (
                  <img
                    src={detail.logoUrl}
                    alt={detail.title}
                    onError={() => setLogoFailed(true)}
                    className="mb-3 max-h-24 w-auto max-w-[320px] object-contain object-left drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)] sm:max-h-32 sm:max-w-[440px]"
                  />
                ) : (
                  <h2 className="mb-2 font-display text-3xl font-black leading-[1.03] tracking-tight text-white drop-shadow-[0_4px_0px_#11131C] sm:text-5xl">
                    {detail?.title ?? selectedItem.title}
                  </h2>
                )}

                {/* Genres Row (e.g. Science Fiction · Adventure) */}
                {(detail?.genres ?? selectedItem.genres).length > 0 && (
                  <p className="mb-4 font-display text-sm font-extrabold tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-base">
                    {(detail?.genres ?? selectedItem.genres).slice(0, 3).join(' · ')}
                  </p>
                )}

                {/* Action Row: Cartoon Play Pill + Watchlist + Trailer + Share to DM */}
                <div className="mb-5 flex flex-wrap items-center gap-2.5">
                  {movieEmbedUrl && (
                    <button
                      type="button"
                      onClick={() => setPlayerMode('movie')}
                      className="ink-btn inline-flex items-center gap-2 rounded-full bg-[#FDE047] px-7 py-3 font-display text-sm font-black text-[#11131C] hover:bg-[#FEF08A]"
                    >
                      <Play className="h-4 w-4 fill-[#11131C]" />
                      <span>Play</span>
                    </button>
                  )}

                  {currentSummaryForAction && (
                    <button
                      type="button"
                      onClick={() => handleToggleSave(currentSummaryForAction)}
                      title={
                        watchlistIds.has(selectedItem.id)
                          ? 'In Watchlist'
                          : 'Add to Watchlist'
                      }
                      aria-label={
                        watchlistIds.has(selectedItem.id)
                          ? 'Remove from Watchlist'
                          : 'Add to Watchlist'
                      }
                      className={`ink-btn flex h-11 w-11 items-center justify-center rounded-full ${
                        watchlistIds.has(selectedItem.id)
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
                      }`}
                    >
                      {watchlistIds.has(selectedItem.id) ? (
                        <Check className="h-5 w-5 stroke-[3]" />
                      ) : (
                        <Plus className="h-5 w-5 stroke-[2.75]" />
                      )}
                    </button>
                  )}

                  {activeTrailers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPlayerMode('trailer')}
                      title="Watch Trailer Fullscreen"
                      aria-label="Watch Trailer Fullscreen"
                      className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-[#48E58B] hover:text-[#11131C]"
                    >
                      <Clapperboard className="h-5 w-5 stroke-[2.3]" />
                    </button>
                  )}

                  {currentSummaryForAction && (
                    <button
                      type="button"
                      onClick={() => {
                        setWatchPartyMovie(currentSummaryForAction);
                        setWatchPartyDetail(detail);
                        setWatchPartyInviteCode(null);
                        setIsWatchPartyOpen(true);
                      }}
                      title="Watch Together with a friend"
                      aria-label={`Watch ${selectedItem.title} together`}
                      className="ink-btn vosk-press inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 font-display text-xs font-black text-white hover:brightness-110"
                    >
                      <Users className="h-4 w-4 stroke-[2.5]" />
                      <span>Watch Together</span>
                    </button>
                  )}

                  {onShareMovieToDm && currentSummaryForAction && (
                    <button
                      type="button"
                      onClick={() => setShareMovieItem(currentSummaryForAction)}
                      title="Send to DM"
                      aria-label={`Send ${selectedItem.title} to DM`}
                      className="ink-btn inline-flex h-11 items-center gap-2 rounded-full bg-[#38BDF8] px-4 font-display text-xs font-black text-[#11131C] hover:bg-[#7DD3FC]"
                    >
                      <Send className="h-4 w-4 stroke-[2.5]" />
                      <span>Send</span>
                    </button>
                  )}
                </div>

                {/* Metadata Line: ★ 7.4 · 2026 · 2h 31m · Movie */}
                <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-[13px]">
                  {(detail?.imdbRating ?? selectedItem.imdbRating) !== null && (
                    <span className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-black text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] tabular-nums">
                      <Star className="h-3 w-3 fill-[#11131C]" />
                      {(detail?.imdbRating ?? selectedItem.imdbRating)!.toFixed(1)}
                    </span>
                  )}
                  {(detail?.year || selectedItem.year) && (
                    <span className="tabular-nums">{detail?.year || selectedItem.year}</span>
                  )}
                  {shortRuntime && (
                    <>
                      <span className="text-white/60">·</span>
                      <span>{shortRuntime}</span>
                    </>
                  )}
                  <span className="text-white/60">·</span>
                  <span>{selectedItem.type === 'series' ? 'Series' : 'Movie'}</span>
                  {detail?.facts?.certification && (
                    <span className="rounded-md border border-white/30 bg-black/40 px-1.5 py-0.5 text-[10px] font-black text-white backdrop-blur-sm">
                      {detail.facts.certification}
                    </span>
                  )}
                </div>

                {/* Director / Creator Line */}
                {(detail?.director ?? []).length > 0 && (
                  <p className="mb-2.5 text-xs font-semibold text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] sm:text-sm">
                    {detail?.type === 'series' ? 'Creator' : 'Director'}:{' '}
                    <span className="font-extrabold text-white">
                      {detail!.director.join(', ')}
                    </span>
                  </p>
                )}

                {/* Synopsis with Read More */}
                <div className="max-w-xl">
                  <p
                    className={`text-xs font-medium leading-relaxed text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-sm ${
                      isOverviewExpanded ? '' : 'line-clamp-3'
                    }`}
                  >
                    {detailOverview}
                  </p>
                  {isLongOverview && (
                    <button
                      type="button"
                      onClick={() => setIsOverviewExpanded((v) => !v)}
                      className="mt-1 font-display text-xs font-extrabold text-[#FDE047] hover:underline"
                    >
                      {isOverviewExpanded ? 'Show less' : 'Read more'}
                    </button>
                  )}
                </div>

                {isDetailLoading && (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-black/50 px-3 py-1.5 font-mono text-[11px] font-bold text-white/90 backdrop-blur-md">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FDE047]" />
                    Loading details &amp; trailer stream...
                  </div>
                )}

                {detailError && (
                  <p className="mt-2 rounded-lg border border-[#F43F5E]/50 bg-[#2A121B]/80 px-3 py-1.5 text-xs font-bold text-[#FDA4AF]">
                    {detailError}
                  </p>
                )}
              </div>

              {/* Right Column: Sample-Matched Glass Info Card + Studio Logos */}
              <div className="flex w-full shrink-0 flex-col gap-3 lg:w-[360px]">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#111524]/65 p-4 text-xs shadow-[4px_4px_0px_#11131C] backdrop-blur-md dark:border-[#353D5E]">
                  <dl className="divide-y divide-white/10">
                    {(shortRuntime || detail?.runtime) && (
                      <div className="flex items-center justify-between gap-4 py-2 first:pt-0">
                        <dt className="font-semibold text-white/60">Runtime</dt>
                        <dd className="text-right font-extrabold text-white tabular-nums">
                          {shortRuntime || detail?.runtime}
                          {endsAtLabel && (
                            <span className="font-semibold text-white/65">
                              {' '}
                              · Ends {endsAtLabel}
                            </span>
                          )}
                        </dd>
                      </div>
                    )}

                    {detail?.language && (
                      <div className="flex items-center justify-between gap-4 py-2">
                        <dt className="font-semibold text-white/60">Language</dt>
                        <dd className="text-right font-extrabold text-white">
                          {detail.language}
                        </dd>
                      </div>
                    )}

                    {formattedRelease && (
                      <div className="flex items-center justify-between gap-4 py-2">
                        <dt className="font-semibold text-white/60">Release Date</dt>
                        <dd className="text-right font-extrabold text-white tabular-nums">
                          {formattedRelease}
                        </dd>
                      </div>
                    )}

                    {detail?.facts?.budget && (
                      <div className="flex items-center justify-between gap-4 py-2">
                        <dt className="font-semibold text-white/60">Budget</dt>
                        <dd className="text-right font-extrabold text-white tabular-nums">
                          {detail.facts.budget}
                        </dd>
                      </div>
                    )}

                    {detail?.facts?.boxOffice && (
                      <div className="flex items-center justify-between gap-4 py-2 last:pb-0">
                        <dt className="font-semibold text-white/60">Revenue</dt>
                        <dd className="text-right font-extrabold text-white tabular-nums">
                          {detail.facts.boxOffice}
                        </dd>
                      </div>
                    )}

                    {detail?.type === 'series' && detail.seasons.length > 0 && (
                      <div className="flex items-center justify-between gap-4 py-2">
                        <dt className="font-semibold text-white/60">Seasons</dt>
                        <dd className="text-right font-extrabold text-white tabular-nums">
                          {detail.seasons.length}{' '}
                          {detail.seasons.length === 1 ? 'Season' : 'Seasons'}
                        </dd>
                      </div>
                    )}

                    {detail?.facts?.status && (
                      <div className="flex items-center justify-between gap-4 py-2 last:pb-0">
                        <dt className="font-semibold text-white/60">Status</dt>
                        <dd className="text-right font-extrabold text-white">
                          {detail.facts.status}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Production Companies / Studio Logos */}
                {detail && detail.productionCompanies.length > 0 && (
                  <div className="flex flex-wrap items-center justify-end gap-3 px-1">
                    {detail.productionCompanies.slice(0, 4).map((pc) => (
                      <div
                        key={pc.name}
                        title={pc.name}
                        className="flex h-8 items-center justify-center rounded-lg border border-white/15 bg-black/45 px-2.5 backdrop-blur-sm"
                      >
                        {pc.logoUrl ? (
                          <img
                            src={pc.logoUrl}
                            alt={pc.name}
                            className="max-h-5 max-w-[82px] object-contain brightness-0 invert opacity-90"
                          />
                        ) : (
                          <span className="font-mono text-[10px] font-bold text-white/80">
                            {pc.name}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Below-Hero Content (Cast, Trailers Switcher, Episodes, Where to Watch, Similar) */}
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-4 py-6 sm:px-8 sm:py-8">
            {/* Non-YouTube Trailer Switcher */}
            {activeTrailers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-[#11131C] bg-white p-3 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#141827] dark:shadow-[3px_3px_0px_#05060B]">
                <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#525A78] dark:text-[#94A3B8]">
                  <Clapperboard className="h-3.5 w-3.5 text-[#4B55F6]" />
                  Trailers:
                </span>
                {activeTrailers.map((t, idx) => {
                  const isCurrent = idx === activeTrailerIdx;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTrailerIdx(idx);
                        setIsBgPaused(false);
                      }}
                      className={`rounded-xl border-2 border-[#11131C] px-3 py-1 font-display text-xs font-extrabold transition-all dark:border-[#353D5E] ${
                        isCurrent
                          ? 'bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                          : 'bg-[#EEF1FF] text-[#11131C] hover:bg-[#FDE047] dark:bg-[#1E243B] dark:text-white dark:hover:bg-[#313A5E]'
                      }`}
                    >
                      {t.title.length > 42 ? `${t.title.slice(0, 42)}…` : t.title}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Cast Strip */}
            {detail && detail.castMembers.length > 0 && (
              <section>
                <h3 className="mb-3 font-display text-lg font-black text-[#11131C] dark:text-white">
                  Cast
                </h3>
                <div className="flex gap-3.5 overflow-x-auto pb-2">
                  {detail.castMembers.map((person) => (
                    <div
                      key={`${person.name}-${person.character}`}
                      className="w-28 shrink-0 text-center"
                    >
                      <div className="mx-auto aspect-[3/4] w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#1E243B] shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[3px_3px_0px_#05060B]">
                        {person.profileUrl ? (
                          <img
                            src={person.profileUrl}
                            alt={person.name}
                            loading="lazy"
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                            <User className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                      <p className="mt-2 truncate font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                        {person.name}
                      </p>
                      {person.character && (
                        <p className="truncate font-mono text-[10px] font-bold text-[#525A78] dark:text-[#94A3B8]">
                          {person.character}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Where to Watch (TMDB Watch Providers) */}
            {detail?.streaming && detail.streaming.providers.length > 0 && (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-lg font-black text-[#11131C] dark:text-white">
                    Where to Watch ({detail.streaming.country})
                  </h3>
                  {detail.streaming.justWatchUrl && (
                    <a
                      href={detail.streaming.justWatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#4F46E5] hover:underline dark:text-[#93C5FD]"
                    >
                      TMDB Watch <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {detail.streaming.providers.map((p) => (
                    <a
                      key={`${p.name}-${p.webUrl}`}
                      href={p.webUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ink-btn inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 font-display text-xs font-extrabold text-[#11131C] hover:bg-[#48E58B] dark:bg-[#191E30] dark:text-white dark:hover:bg-[#48E58B] dark:hover:text-[#11131C]"
                    >
                      {p.logoUrl && (
                        <img
                          src={p.logoUrl}
                          alt={p.name}
                          className="h-5 w-5 rounded-md border border-[#11131C]/20 object-cover"
                        />
                      )}
                      <span>{p.name}</span>
                      {p.types[0] && (
                        <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-[9px] font-black dark:bg-white/15">
                          {p.types.join('/')}
                        </span>
                      )}
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* Series Episodes */}
            {detail && detail.type === 'series' && detail.seasons.length > 0 && (
              <section>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h3 className="mr-2 font-display text-lg font-black text-[#11131C] dark:text-white">
                    Episodes
                  </h3>
                  {detail.seasons.slice(0, 14).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void handleSelectSeason(s)}
                      className={`rounded-xl border-2 border-[#11131C] px-3 py-1 font-mono text-xs font-black dark:border-[#353D5E] ${
                        selectedSeason === s
                          ? 'bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                          : 'bg-white text-[#2E344D] dark:bg-[#191E30] dark:text-[#CBD3F2]'
                      }`}
                    >
                      S{s}
                    </button>
                  ))}
                </div>
                {isSeasonLoading ? (
                  <div className="flex items-center gap-2 py-4 font-mono text-xs font-bold text-[#525A78] dark:text-[#94A3B8]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
                    Loading Season {selectedSeason} episodes...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {currentSeasonEpisodes.slice(0, 30).map((ep) => (
                      <div
                        key={ep.id}
                        className="flex gap-3 overflow-hidden rounded-2xl border-2 border-[#11131C] bg-white p-2.5 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#141827] dark:shadow-[3px_3px_0px_#05060B]"
                      >
                        {ep.stillUrl && (
                          <img
                            src={ep.stillUrl}
                            alt={ep.title}
                            loading="lazy"
                            className="h-16 w-28 shrink-0 rounded-xl border border-[#11131C]/20 object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                            E{ep.episode} · {ep.title}
                          </p>
                          {ep.runtime && (
                            <span className="font-mono text-[9px] font-bold text-[#6366F1] dark:text-[#93C5FD]">
                              {ep.runtime}
                            </span>
                          )}
                          {ep.overview && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#525A78] dark:text-[#94A3B8]">
                              {ep.overview}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Similar Titles */}
            {detail && detail.similar.length > 0 && (
              <section>
                <h3 className="mb-3 font-display text-lg font-black text-[#11131C] dark:text-white">
                  More Like This
                </h3>
                <div className="flex gap-3.5 overflow-x-auto pb-2">
                  {detail.similar.map((sim) => (
                    <button
                      key={sim.id}
                      type="button"
                      onClick={() => void openDetailModal(sim, false)}
                      className="group w-32 shrink-0 text-left"
                    >
                      <div className="aspect-[2/3] w-full overflow-hidden rounded-2xl border-2 border-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform group-hover:-translate-y-1 dark:border-[#353D5E]">
                        <img
                          src={sim.posterSmallUrl}
                          alt={sim.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="mt-1.5 truncate font-display text-xs font-extrabold text-[#11131C] dark:text-white">
                        {sim.title}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      ) : (
        /* Main Scrollable Catalog Area */
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-3 pb-14 pt-4 sm:px-6"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
            {/* Full-width Featured Hero Carousel */}
            {!isSearchMode && activeTab !== 'watchlist' && currentHero && (
              <section
                aria-label="Featured TMDB Carousel"
                onMouseEnter={() => setIsHeroPaused(true)}
                onMouseLeave={() => setIsHeroPaused(false)}
                className="relative h-[340px] w-full overflow-hidden rounded-3xl border-[3px] border-[#11131C] bg-[#0C0F1A] shadow-[6px_6px_0px_#11131C] sm:h-[410px] lg:h-[460px] dark:border-[#353D5E] dark:shadow-[6px_6px_0px_#05060A]"
              >
                {!failedBackdrops[currentHero.id] ? (
                  <img
                    key={currentHero.id}
                    src={currentHero.backdropUrl}
                    alt={currentHero.title}
                    onError={() =>
                      setFailedBackdrops((prev) => ({
                        ...prev,
                        [currentHero.id]: true,
                      }))
                    }
                    className="h-full w-full object-cover object-center transition-all duration-500"
                  />
                ) : (
                  <img
                    src={currentHero.posterUrl}
                    alt={currentHero.title}
                    className="h-full w-full object-cover opacity-50 blur-sm"
                  />
                )}

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#090B12] via-[#090B12]/72 to-transparent" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090B12] via-transparent to-[#090B12]/25" />

                <div className="absolute inset-y-0 left-0 flex w-full max-w-2xl flex-col justify-end p-5 pb-12 sm:justify-center sm:py-10 sm:pl-16 sm:pr-10 lg:py-14 lg:pl-20">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-[#48E58B] px-2.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                      <Sparkles className="h-3 w-3" />
                      {currentHero.badge ?? 'TRENDING'}
                    </span>
                    {currentHero.imdbRating !== null && (
                      <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-[10px] font-black text-[#11131C] shadow-[2px_2px_0px_#11131C] tabular-nums">
                        <Star className="h-3 w-3 fill-[#11131C]" />
                        TMDB {currentHero.imdbRating.toFixed(1)}
                      </span>
                    )}
                    {currentHero.year && (
                      <span className="rounded-lg border border-white/25 bg-black/50 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm tabular-nums">
                        {currentHero.year}
                      </span>
                    )}
                  </div>

                  <h2 className="mb-3 font-display text-3xl font-black leading-[1.04] tracking-tight text-white drop-shadow-[0_4px_0px_#11131C] sm:text-5xl">
                    {currentHero.title}
                  </h2>

                  {currentHero.description && (
                    <p className="mb-4 line-clamp-2 max-w-md text-xs font-semibold leading-relaxed text-[#E2E8F0] sm:line-clamp-3 sm:text-sm">
                      {currentHero.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void openDetailModal(currentHero, false)}
                      className="ink-btn inline-flex items-center gap-2 rounded-2xl bg-[#FDE047] px-5 py-2.5 font-display text-sm font-black text-[#11131C] hover:bg-[#FEF08A] sm:px-6 sm:py-3"
                    >
                      <Play className="h-4 w-4 fill-[#11131C]" />
                      <span>Watch Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleSave(currentHero)}
                      aria-label={
                        watchlistIds.has(currentHero.id)
                          ? 'Remove from Watchlist'
                          : 'Add to Watchlist'
                      }
                      title={
                        watchlistIds.has(currentHero.id)
                          ? 'Saved in Watchlist'
                          : 'Add to Watchlist'
                      }
                      className={`ink-btn flex h-11 w-11 items-center justify-center rounded-full sm:h-12 sm:w-12 ${
                        watchlistIds.has(currentHero.id)
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
                      }`}
                    >
                      {watchlistIds.has(currentHero.id) ? (
                        <Check className="h-5 w-5 stroke-[3]" />
                      ) : (
                        <Plus className="h-5 w-5 stroke-[2.75]" />
                      )}
                    </button>

                    {onShareMovieToDm && (
                      <button
                        type="button"
                        onClick={() => setShareMovieItem(currentHero)}
                        aria-label={`Send ${currentHero.title} to DM`}
                        title="Send to DM"
                        className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-[#38BDF8] text-[#11131C] hover:bg-[#7DD3FC] sm:h-12 sm:w-12"
                      >
                        <Send className="h-5 w-5 stroke-[2.5]" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void openDetailModal(currentHero, false)}
                      aria-label="More Info"
                      title="More Info"
                      className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25 sm:h-12 sm:w-12"
                    >
                      <Info className="h-5 w-5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>

                {heroItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setHeroIndex(
                          (cur) => (cur - 1 + heroItems.length) % heroItems.length
                        )
                      }
                      aria-label="Previous featured title"
                      className="ink-btn absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-[#FDE047] hover:text-[#11131C] sm:flex"
                    >
                      <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHeroIndex((cur) => (cur + 1) % heroItems.length)
                      }
                      aria-label="Next featured title"
                      className="ink-btn absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-[#FDE047] hover:text-[#11131C] sm:flex"
                    >
                      <ChevronRight className="h-5 w-5 stroke-[2.5]" />
                    </button>
                  </>
                )}

                {heroItems.length > 1 && (
                  <div className="absolute bottom-3.5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border-2 border-[#11131C] bg-black/60 px-3 py-1.5 backdrop-blur-sm">
                    {heroItems.map((h, idx) => {
                      const isActive = idx === heroIndex;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => setHeroIndex(idx)}
                          aria-label={`Show slide ${idx + 1}: ${h.title}`}
                          className={`h-2 rounded-full transition-all ${
                            isActive
                              ? 'w-6 bg-[#FDE047]'
                              : 'w-2 bg-white/45 hover:bg-white/80'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}

                {currentHero.genres.length > 0 && (
                  <div className="pointer-events-none absolute bottom-3.5 right-4 hidden items-center gap-1.5 md:flex">
                    {currentHero.genres.slice(0, 2).map((g) => (
                      <span
                        key={g}
                        className="rounded-lg border border-white/25 bg-black/55 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {!isSearchMode && activeTab !== 'watchlist' && isLoading && (
              <div className="h-[340px] w-full animate-pulse rounded-3xl border-[3px] border-[#11131C]/20 bg-[#D8DDF8] sm:h-[410px] lg:h-[460px] dark:border-[#353D5E]/60 dark:bg-[#191E30]" />
            )}

            {/* Genre Filter Pills */}
            {!isSearchMode && activeTab !== 'watchlist' && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {MOVIE_GENRES.map((genre) => {
                  const active = selectedGenre === genre;
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => {
                        setSelectedGenre(genre);
                        scrollContainerRef.current?.scrollTo({
                          top: 0,
                          behavior: 'smooth',
                        });
                      }}
                      className={`shrink-0 rounded-xl border-2 border-[#11131C] px-3.5 py-1.5 font-display text-xs font-extrabold transition-all dark:border-[#353D5E] ${
                        active
                          ? 'bg-[#FDE047] text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#11131C] dark:shadow-[3px_3px_0px_#06070C]'
                          : 'bg-white text-[#2E344D] shadow-[2px_2px_0px_#11131C] hover:-translate-y-0.5 hover:bg-[#FFF9C4] dark:bg-[#191E30] dark:text-[#CBD3F2] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#242B44]'
                      }`}
                    >
                      {genre}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Section Heading */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-lg font-black tracking-tight text-[#11131C] sm:text-xl dark:text-white">
                  {isSearchMode
                    ? `Search results for "${debouncedQuery}"`
                    : activeTab === 'watchlist'
                      ? 'Your Watchlist'
                      : selectedGenre !== 'All'
                        ? `${selectedGenre} ${activeTab === 'series' ? 'Series' : 'Movies'}`
                        : activeTab === 'series'
                          ? 'Trending TV Series'
                          : 'Trending Movies'}
                </h2>
                {displayedCards.length > 0 && (
                  <span className="rounded-lg border-2 border-[#11131C] bg-white px-2 py-0.5 font-mono text-[10px] font-black text-[#11131C] shadow-[2px_2px_0px_#11131C] tabular-nums dark:border-[#353D5E] dark:bg-[#191E30] dark:text-[#FDE047]">
                    {displayedCards.length}
                  </span>
                )}
              </div>
              {!isSearchMode && activeTab !== 'watchlist' && (
                <span className="hidden rounded-lg border border-[#11131C]/20 bg-white/70 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#525A78] sm:inline-block dark:border-white/10 dark:bg-[#191E30] dark:text-[#94A3B8]">
                  via TMDB API
                </span>
              )}
            </div>

            {/* Setup / Error State */}
            {error && (
              <div
                className={`flex flex-col items-center justify-center rounded-3xl border-[3px] border-[#11131C] px-6 py-12 text-center shadow-[5px_5px_0px_#11131C] ${
                  isConfigMissing
                    ? 'bg-[#FEF9C3] dark:border-[#FDE047]/60 dark:bg-[#1F2233]'
                    : 'bg-[#FFE4E6] dark:border-[#F43F5E]/50 dark:bg-[#2A1620]'
                }`}
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[3px_3px_0px_#11131C]">
                  <Tv className="h-6 w-6" />
                </div>
                <h3
                  className={`font-display text-lg font-black ${
                    isConfigMissing
                      ? 'text-[#11131C] dark:text-[#FDE047]'
                      : 'text-[#9F1239] dark:text-[#FDA4AF]'
                  }`}
                >
                  {isConfigMissing
                    ? 'TMDB API Key Required'
                    : 'Could not load TMDB catalog'}
                </h3>
                <p
                  className={`mt-1.5 max-w-md text-sm font-semibold ${
                    isConfigMissing
                      ? 'text-[#3F3A1F] dark:text-[#CBD3F2]'
                      : 'text-[#881337] dark:text-[#FECDD3]'
                  }`}
                >
                  {isConfigMissing
                    ? 'Add TMDB_READ_TOKEN or TMDB_API_KEY in your Secrets / Environment Variables, then refresh to load movies and TV series directly from themoviedb.org.'
                    : error}
                </p>
                <button
                  type="button"
                  onClick={() => void loadInitialCatalog()}
                  className="ink-btn mt-5 inline-flex items-center gap-2 rounded-xl bg-[#48E58B] px-5 py-2.5 font-display text-xs font-black text-[#11131C]"
                >
                  <RefreshCw className="h-4 w-4" />
                  Retry
                </button>
              </div>
            )}

            {/* Empty State */}
            {!isLoading && !error && displayedCards.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#11131C]/40 bg-white/60 px-6 py-16 text-center dark:border-[#353D5E] dark:bg-[#141827]">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[3px_3px_0px_#11131C]">
                  {activeTab === 'watchlist' ? (
                    <Bookmark className="h-7 w-7" />
                  ) : (
                    <Film className="h-7 w-7" />
                  )}
                </div>
                <h3 className="font-display text-lg font-black text-[#11131C] dark:text-white">
                  {activeTab === 'watchlist'
                    ? 'Your Watchlist is empty'
                    : 'No TMDB titles found'}
                </h3>
                <p className="mt-1 max-w-sm text-sm font-semibold text-[#525A78] dark:text-[#94A3B8]">
                  {activeTab === 'watchlist'
                    ? 'Tap the + button on any movie or series card to save it here.'
                    : 'Try another search keyword or switch between Movies and Series.'}
                </p>
              </div>
            )}

            {/* Responsive Poster Grid */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {displayedCards.map((item) => (
                <PosterCard
                  key={`${item.type}-${item.id}`}
                  item={item}
                  isSaved={watchlistIds.has(item.id)}
                  onOpenDetail={(m, play) => void openDetailModal(m, play)}
                  onToggleSave={handleToggleSave}
                  onShareMovie={onShareMovieToDm ? (m) => setShareMovieItem(m) : undefined}
                />
              ))}

              {(isLoading || isLoadingMore) &&
                Array.from({ length: isLoading ? 12 : 6 }).map((_, i) => (
                  <PosterSkeleton key={`skel-${i}`} />
                ))}
            </div>

            {/* Infinite Scroll Sentinel */}
            {!error && activeTab !== 'watchlist' && (
              <div
                ref={sentinelRef}
                className="flex min-h-[60px] w-full items-center justify-center py-4"
              >
                {isLoadingMore ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#FDE047] px-4 py-2 font-display text-xs font-black text-[#11131C] shadow-[3px_3px_0px_#11131C]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading more {activeTab === 'series' ? 'series' : 'movies'}...
                  </div>
                ) : hasMore && items.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => void loadMore()}
                    className="ink-btn inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-display text-xs font-extrabold text-[#11131C] dark:bg-[#191E30] dark:text-[#F1F4FF]"
                  >
                    Load more
                  </button>
                ) : items.length > 0 ? (
                  <span className="font-mono text-[11px] font-bold text-[#6B728E] dark:text-[#7E88AA]">
                    You reached the end of the list
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Theater Player Modal (Movie stream OR Fullscreen Native HLS Trailer — zero YouTube) */}
      {selectedItem && playerMode !== 'none' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedItem.title} Player`}
          onClick={() => setPlayerMode('none')}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#06070C]/85 p-3 backdrop-blur-sm sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border-[3px] border-[#11131C] bg-[#0B0D14] shadow-[8px_8px_0px_#11131C] dark:border-[#353D5E]"
          >
            <div className="flex items-center justify-between gap-3 border-b-2 border-[#11131C] bg-[#141827] px-4 py-2.5 text-white dark:border-[#2C3352]">
              <div className="flex min-w-0 items-center gap-2">
                <Clapperboard className="h-4 w-4 shrink-0 text-[#FDE047]" />
                <span className="truncate font-display text-sm font-black">
                  {selectedItem.title}
                  {playerMode === 'trailer' && activeTrailer ? ` — ${activeTrailer.title}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPlayerMode('none')}
                aria-label="Close player"
                className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F43F5E] text-white"
              >
                <X className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              {playerMode === 'movie' && movieEmbedUrl ? (
                <iframe
                  key={movieEmbedUrl}
                  src={movieEmbedUrl}
                  title={`${selectedItem.title} - Player`}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : playerMode === 'trailer' && activeTrailerHlsUrl ? (
                <video
                  ref={setTheaterVideoEl}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full bg-black object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white/75">
                  Stream unavailable for this title.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Movie to DM Modal */}
      {shareMovieItem && onShareMovieToDm && (
        <ShareMovieModal
          movie={shareMovieItem}
          members={members}
          friendPeerUids={friendPeerUids}
          selfUid={selfMember.uid}
          onSendToDm={(peerUid, movie, note) => {
            onShareMovieToDm(peerUid, movie, note);
          }}
          onOpenDm={onOpenDm}
          onClose={() => setShareMovieItem(null)}
        />
      )}
      {/* Watch Together Synced Room Modal */}
      {isWatchPartyOpen && (
        <WatchTogetherModal
          selfMember={selfMember}
          members={members}
          friendPeerUids={friendPeerUids}
          initialMovie={watchPartyMovie}
          initialDetail={watchPartyDetail}
          initialInviteCode={watchPartyInviteCode}
          onClose={() => {
            setIsWatchPartyOpen(false);
            setWatchPartyInviteCode(null);
            clearInviteCodeFromUrl('movie');
          }}
          onShareMovieToDm={onShareMovieToDm}
          onOpenDm={onOpenDm}
        />
      )}
    </div>
  );
};
