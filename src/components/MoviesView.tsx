import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Film,
  Info,
  Loader2,
  Menu,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Tv,
  User,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';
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
  loadWatchlist,
  toggleWatchlistItem,
} from '../lib/moviesEngine';

interface MoviesViewProps {
  selfMember: MemberPresence;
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

const PosterCard: React.FC<{
  item: MovieSummary;
  isSaved: boolean;
  onOpenDetail: (item: MovieSummary, autoPlay: boolean) => void;
  onToggleSave: (item: MovieSummary) => void;
}> = ({ item, isSaved, onOpenDetail, onToggleSave }) => {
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
        className={`ink-btn absolute bottom-[52px] right-2 z-10 flex h-7 w-7 items-center justify-center rounded-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 ${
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

  // Detail & Trailer modal state
  const [selectedItem, setSelectedItem] = useState<MovieSummary | null>(null);
  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [playerMode, setPlayerMode] = useState<'none' | 'trailer' | 'movie'>('none');
  const [activeTrailerIdx, setActiveTrailerIdx] = useState(0);

  // TV Season episode state
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonEpisodesMap, setSeasonEpisodesMap] = useState<Record<number, MovieEpisode[]>>({});
  const [isSeasonLoading, setIsSeasonLoading] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadMoreLockRef = useRef(false);
  const catalogReqIdRef = useRef(0);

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
    if (!sentinel || !hasMore || (activeTab === 'watchlist' && !isSearchMode)) {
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
  }, [hasMore, loadMore, activeTab, isSearchMode, items.length]);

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
      setSelectedItem(item);
      setDetail(null);
      setDetailError(null);
      setIsDetailLoading(true);
      setPlayerMode('none');
      setActiveTrailerIdx(0);
      setSelectedSeason(1);
      setSeasonEpisodesMap({});
      setIsSeasonLoading(false);

      try {
        const fetched = await fetchMovieDetail(item.type, item.id);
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
        setDetailError(
          err instanceof Error ? err.message : 'Could not load TMDB details.'
        );
      } finally {
        setIsDetailLoading(false);
      }
    },
    []
  );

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
    setSelectedItem(null);
    setDetail(null);
    setPlayerMode('none');
    setDetailError(null);
    setSeasonEpisodesMap({});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedItem) {
        closeDetailModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, closeDetailModal]);

  const activeTrailers = detail?.trailers ?? [];
  const activeTrailer = activeTrailers[activeTrailerIdx] ?? null;

  const activeTmdbId = selectedItem ? selectedItem.id.split(':')[2] ?? null : null;
  const movieEmbedUrl =
    selectedItem?.type === 'movie' && activeTmdbId
      ? `https://bingeapi.st/embed/movie/${activeTmdbId}`
      : null;

  const displayedCards =
    activeTab === 'watchlist' && !isSearchMode ? watchlist : items;

  const currentSeasonEpisodes = seasonEpisodesMap[selectedSeason] ?? [];

  const handleSelectTab = (tab: MoviesTab) => {
    setActiveTab(tab);
    if (tab !== 'watchlist') {
      setSelectedGenre('All');
    }
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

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

        {/* Search bar */}
        <div className="relative order-3 flex w-full min-w-0 flex-1 items-center sm:order-none sm:ml-auto sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#525A78] dark:text-[#94A3B8]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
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

      {/* Main Scrollable Area */}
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
                    onClick={() => void openDetailModal(currentHero, true)}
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

      {/* TMDB Detail & Trailer Modal */}
      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.title}
          onClick={closeDetailModal}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#06070C]/80 p-3 backdrop-blur-sm sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-[3px] border-[#11131C] bg-white shadow-[8px_8px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#141827] dark:shadow-[8px_8px_0px_#040508]"
          >
            {/* Top Player / Backdrop Banner */}
            <div className="relative aspect-video max-h-[420px] w-full shrink-0 overflow-hidden border-b-2 border-[#11131C] bg-[#0B0D14] dark:border-[#353D5E]">
              {playerMode === 'movie' && movieEmbedUrl ? (
                <iframe
                  key={movieEmbedUrl}
                  src={movieEmbedUrl}
                  title={`${selectedItem.title} - Player`}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : playerMode === 'trailer' && activeTrailer ? (
                <iframe
                  key={activeTrailer.id}
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeTrailer.id)}?autoplay=1&rel=0`}
                  title={`${selectedItem.title} - ${activeTrailer.title}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <>
                  <img
                    src={detail?.backdropUrl ?? selectedItem.backdropUrl}
                    alt={selectedItem.title}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        selectedItem.posterUrl;
                    }}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14] via-[#0B0D14]/45 to-transparent" />
                  <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-7">
                    <h2 className="font-display text-2xl font-black leading-tight text-white drop-shadow-[0_3px_0px_#11131C] sm:text-4xl">
                      {detail?.title ?? selectedItem.title}
                    </h2>
                    {detail?.tagline && (
                      <p className="mt-1 text-xs font-bold italic text-[#E2E8F0] sm:text-sm">
                        “{detail.tagline}”
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      {movieEmbedUrl && (
                        <button
                          type="button"
                          onClick={() => setPlayerMode('movie')}
                          className="ink-btn inline-flex items-center gap-2 rounded-2xl bg-[#FDE047] px-5 py-2.5 font-display text-sm font-black text-[#11131C]"
                        >
                          <Play className="h-4 w-4 fill-[#11131C]" />
                          Play Movie
                        </button>
                      )}
                      {activeTrailers.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setPlayerMode('trailer')}
                          className="ink-btn inline-flex items-center gap-2 rounded-2xl bg-[#48E58B] px-5 py-2.5 font-display text-sm font-black text-[#11131C]"
                        >
                          <Play className="h-4 w-4 fill-[#11131C]" />
                          Play Trailer
                        </button>
                      ) : !movieEmbedUrl && isDetailLoading ? (
                        <span className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#11131C] bg-white/90 px-4 py-2 font-display text-xs font-extrabold text-[#11131C]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Loading TMDB videos...
                        </span>
                      ) : (
                        <span className="rounded-xl border border-white/25 bg-black/60 px-3 py-1.5 font-mono text-[11px] font-bold text-white/90">
                          No official trailer on TMDB
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleSave(selectedItem)}
                        className={`ink-btn inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 font-display text-xs font-black ${
                          watchlistIds.has(selectedItem.id)
                            ? 'bg-[#FDE047] text-[#11131C]'
                            : 'bg-white text-[#11131C]'
                        }`}
                      >
                        {watchlistIds.has(selectedItem.id) ? (
                          <>
                            <Check className="h-4 w-4 stroke-[3]" />
                            In Watchlist
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 stroke-[2.5]" />
                            Watchlist
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close movie details"
                className="ink-btn absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#F43F5E] text-white"
              >
                <X className="h-5 w-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Scrollable Detail Content */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {/* Multiple trailer switcher */}
              {activeTrailers.length > 1 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#525A78] dark:text-[#94A3B8]">
                    Videos:
                  </span>
                  {activeTrailers.map((t, idx) => {
                    const hasDuplicateTitle =
                      activeTrailers.filter((x) => x.title === t.title).length > 1;
                    const label =
                      !t.title || hasDuplicateTitle
                        ? `${t.type || 'Trailer'} ${idx + 1}`
                        : t.title;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setActiveTrailerIdx(idx);
                          setPlayerMode('trailer');
                        }}
                        className={`rounded-lg border-2 border-[#11131C] px-2.5 py-1 font-display text-[11px] font-extrabold transition-all dark:border-[#353D5E] ${
                          idx === activeTrailerIdx && playerMode === 'trailer'
                            ? 'bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                            : 'bg-[#EEF1FF] text-[#11131C] hover:bg-[#FDE047] dark:bg-[#1E243B] dark:text-white dark:hover:bg-[#313A5E]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Meta chips */}
              <div className="flex flex-wrap items-center gap-2">
                {(detail?.imdbRating ?? selectedItem.imdbRating) !== null && (
                  <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 font-mono text-xs font-black text-[#11131C] shadow-[2px_2px_0px_#11131C] tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-[#11131C]" />
                    TMDB {(detail?.imdbRating ?? selectedItem.imdbRating)!.toFixed(1)}
                    {(detail?.voteCount ?? selectedItem.voteCount) > 0 && (
                      <span className="font-bold opacity-70">
                        ({(detail?.voteCount ?? selectedItem.voteCount).toLocaleString()})
                      </span>
                    )}
                  </span>
                )}
                {(detail?.year || selectedItem.year) && (
                  <span className="rounded-xl border-2 border-[#11131C] bg-[#EEF1FF] px-2.5 py-1 font-mono text-xs font-bold text-[#11131C] tabular-nums dark:border-[#353D5E] dark:bg-[#1E243B] dark:text-[#E2E8F0]">
                    {detail?.year || selectedItem.year}
                  </span>
                )}
                {detail?.runtime && (
                  <span className="inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#EEF1FF] px-2.5 py-1 font-mono text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#1E243B] dark:text-[#E2E8F0]">
                    <Clock className="h-3 w-3" />
                    {detail.runtime}
                  </span>
                )}
                {detail?.facts?.certification && (
                  <span className="rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1 font-mono text-xs font-black text-[#11131C] dark:border-[#353D5E] dark:bg-[#252C47] dark:text-white">
                    {detail.facts.certification}
                  </span>
                )}
                {detail?.facts?.status && (
                  <span className="rounded-xl border border-[#11131C]/25 bg-[#EEF1FF] px-2.5 py-1 font-mono text-[11px] font-bold text-[#4B5270] dark:border-white/15 dark:bg-[#1E243B] dark:text-[#9BA4C4]">
                    {detail.facts.status}
                  </span>
                )}
              </div>

              {/* Genres */}
              {(detail?.genres ?? selectedItem.genres).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(detail?.genres ?? selectedItem.genres).map((g) => (
                    <span
                      key={g}
                      className="rounded-lg border border-[#11131C]/30 bg-[#EEF1FF] px-2.5 py-0.5 font-display text-[11px] font-extrabold text-[#2E344D] dark:border-white/15 dark:bg-[#1E243B] dark:text-[#CBD3F2]"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {/* Synopsis */}
              <p className="mt-4 text-sm font-medium leading-relaxed text-[#2D334C] dark:text-[#CBD3F2]">
                {detail?.description ||
                  selectedItem.description ||
                  'No overview available on TMDB yet.'}
              </p>

              {isDetailLoading && (
                <div className="mt-4 flex items-center gap-2 font-mono text-xs font-bold text-[#525A78] dark:text-[#94A3B8]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#6366F1]" />
                  Loading cast, trailers, and watch providers from TMDB...
                </div>
              )}

              {detailError && (
                <p className="mt-3 text-xs font-bold text-[#E11D48] dark:text-[#FDA4AF]">
                  {detailError}
                </p>
              )}

              {/* Where to Watch (TMDB Watch Providers) */}
              {detail?.streaming && detail.streaming.providers.length > 0 && (
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-display text-sm font-black text-[#11131C] dark:text-white">
                      Where to Watch ({detail.streaming.country})
                    </h3>
                    {detail.streaming.justWatchUrl && (
                      <a
                        href={detail.streaming.justWatchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#4F46E5] hover:underline dark:text-[#93C5FD]"
                      >
                        TMDB Watch <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {detail.streaming.providers.map((p) => (
                      <a
                        key={`${p.name}-${p.webUrl}`}
                        href={p.webUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#EEF1FF] px-3 py-1.5 font-display text-xs font-extrabold text-[#11131C] hover:bg-[#48E58B] dark:bg-[#1E243B] dark:text-white dark:hover:bg-[#48E58B] dark:hover:text-[#11131C]"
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
                </div>
              )}

              {/* Cast strip with portraits */}
              {detail && detail.castMembers.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 font-display text-sm font-black text-[#11131C] dark:text-white">
                    Cast
                  </h3>
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {detail.castMembers.map((person) => (
                      <div
                        key={`${person.name}-${person.character}`}
                        className="w-24 shrink-0 text-center"
                      >
                        <div className="mx-auto aspect-[3/4] w-full overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#1E243B] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E]">
                          {person.profileUrl ? (
                            <img
                              src={person.profileUrl}
                              alt={person.name}
                              loading="lazy"
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                              <User className="h-7 w-7" />
                            </div>
                          )}
                        </div>
                        <p className="mt-1.5 truncate font-display text-[11px] font-extrabold text-[#11131C] dark:text-white">
                          {person.name}
                        </p>
                        {person.character && (
                          <p className="truncate font-mono text-[9px] font-bold text-[#525A78] dark:text-[#94A3B8]">
                            {person.character}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Director / Facts */}
              {(detail?.director.length ||
                detail?.country ||
                detail?.facts?.budget ||
                detail?.facts?.boxOffice) ? (
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(detail?.director ?? []).length > 0 && (
                    <div className="rounded-2xl border-2 border-[#11131C]/15 bg-[#F4F6FF] p-3 dark:border-[#353D5E]/60 dark:bg-[#191F33]">
                      <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#525A78] dark:text-[#94A3B8]">
                        {detail?.type === 'series' ? 'Creator' : 'Director'}
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#11131C] dark:text-white">
                        {detail!.director.join(', ')}
                      </p>
                    </div>
                  )}
                  {(detail?.facts?.budget || detail?.facts?.boxOffice) && (
                    <div className="rounded-2xl border-2 border-[#11131C]/15 bg-[#F4F6FF] p-3 dark:border-[#353D5E]/60 dark:bg-[#191F33]">
                      <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#525A78] dark:text-[#94A3B8]">
                        Budget & Revenue
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#11131C] dark:text-white">
                        {detail.facts.budget ? `Budget: ${detail.facts.budget}` : ''}
                        {detail.facts.budget && detail.facts.boxOffice ? ' • ' : ''}
                        {detail.facts.boxOffice
                          ? `Revenue: ${detail.facts.boxOffice}`
                          : ''}
                      </p>
                    </div>
                  )}
                  {detail?.country && (
                    <div className="rounded-2xl border-2 border-[#11131C]/15 bg-[#F4F6FF] p-3 dark:border-[#353D5E]/60 dark:bg-[#191F33]">
                      <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#525A78] dark:text-[#94A3B8]">
                        Country
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#11131C] dark:text-white">
                        {detail.country}
                      </p>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Series Episodes */}
              {detail && detail.type === 'series' && detail.seasons.length > 0 && (
                <div className="mt-6">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h3 className="mr-2 font-display text-sm font-black text-[#11131C] dark:text-white">
                      Episodes
                    </h3>
                    {detail.seasons.slice(0, 14).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void handleSelectSeason(s)}
                        className={`rounded-lg border-2 border-[#11131C] px-2.5 py-1 font-mono text-[11px] font-black dark:border-[#353D5E] ${
                          selectedSeason === s
                            ? 'bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C]'
                            : 'bg-[#EEF1FF] text-[#2E344D] dark:bg-[#1E243B] dark:text-[#CBD3F2]'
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
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {currentSeasonEpisodes.slice(0, 30).map((ep) => (
                        <div
                          key={ep.id}
                          className="flex gap-3 overflow-hidden rounded-xl border-2 border-[#11131C]/20 bg-[#F4F6FF] p-2 dark:border-[#353D5E]/60 dark:bg-[#191F33]"
                        >
                          {ep.stillUrl && (
                            <img
                              src={ep.stillUrl}
                              alt={ep.title}
                              loading="lazy"
                              className="h-16 w-28 shrink-0 rounded-lg border border-[#11131C]/20 object-cover"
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
                </div>
              )}

              {/* Similar Titles */}
              {detail && detail.similar.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 font-display text-sm font-black text-[#11131C] dark:text-white">
                    More Like This
                  </h3>
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {detail.similar.map((sim) => (
                      <button
                        key={sim.id}
                        type="button"
                        onClick={() => void openDetailModal(sim, false)}
                        className="group w-28 shrink-0 text-left"
                      >
                        <div className="aspect-[2/3] w-full overflow-hidden rounded-xl border-2 border-[#11131C] shadow-[3px_3px_0px_#11131C] transition-transform group-hover:-translate-y-0.5 dark:border-[#353D5E]">
                          <img
                            src={sim.posterSmallUrl}
                            alt={sim.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <p className="mt-1.5 truncate font-display text-[11px] font-extrabold text-[#11131C] dark:text-white">
                          {sim.title}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
