import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Disc3,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Menu,
  Music2,
  PanelRight,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Send,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { HeaderNotificationBell } from './NotificationCenter';
import {
  MusicDailyData,
  MusicDeckSnapshot,
  MusicHomeData,
  MusicMixCard,
  MusicTrack,
  PLAYLIST_ACCENTS,
  RADIO_DECK_TRACKS,
  fetchMusicCatalog,
  fetchMusicDaily,
  fetchMusicHome,
  fetchRandomMusicTracks,
  formatCountdownTo,
  formatTrackTime,
  musicDeckEngine,
} from '../lib/musicDeckEngine';
import {
  MusicTasteProfile,
  buildPersonalizedShelves,
  musicTasteEngine,
} from '../lib/musicTasteEngine';
import { MemberPresence } from '../types/voice';
import { ShareMusicModal } from './ShareMusicModal';
import { MusicTogetherPanel } from './MusicTogetherPanel';
import { clearInviteCodeFromUrl, getInviteCodeFromUrl } from '../lib/mediaPartyNet';

interface MusicPlayerViewProps {
  userDisplayName?: string;
  members?: MemberPresence[];
  friendPeerUids?: string[];
  selfUid?: string;
  onShareTrackToDm?: (peerUid: string, track: MusicTrack, note?: string) => void;
  onOpenDm?: (peerUid: string) => void;
  onOpenMobileSidebar?: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  isMiniPlayerEnabled?: boolean;
  onToggleMiniPlayer?: () => void;
}

type DeckTab =
  | 'discover'
  | 'daily'
  | 'radio'
  | 'liked'
  | 'playlists'
  | 'queue'
  | 'together';
type ExpandedShelf = 'daily' | 'mix' | 'artist' | null;

const GENRE_FILTERS = [
  'All',
  'Pop',
  'Hip-Hop/Rap',
  'Electronic',
  'Rock',
  'R&B/Soul',
  'Ambient',
  'Jazz',
];

const EQ_BARS = [
  { delay: '0ms', duration: '0.68s', color: 'bg-[#48E58B]' },
  { delay: '140ms', duration: '0.52s', color: 'bg-[#FDE047]' },
  { delay: '260ms', duration: '0.78s', color: 'bg-[#FF6B9E]' },
  { delay: '90ms', duration: '0.61s', color: 'bg-[#38BDF8]' },
  { delay: '210ms', duration: '0.72s', color: 'bg-[#FF9F68]' },
  { delay: '320ms', duration: '0.58s', color: 'bg-[#C084FC]' },
];

const RADIO_GRADIENTS = [
  'from-[#4B55F6] to-[#7C3AED]',
  'from-[#FF9F68] to-[#F43F5E]',
  'from-[#EC4899] to-[#A855F7]',
  'from-[#F59E0B] to-[#EF4444]',
  'from-[#0EA5E9] to-[#48E58B]',
];

function CoverImage({
  url,
  fallbackUrls,
  alt,
  accent = '#4B55F6',
  className = '',
  roundedClass = 'rounded-xl',
  icon = 'music',
}: {
  url: string;
  fallbackUrls?: string[];
  alt: string;
  accent?: string;
  className?: string;
  roundedClass?: string;
  icon?: 'music' | 'radio';
}) {
  const candidates = useMemo(() => {
    const out: string[] = [];
    if (url) out.push(url);
    if (fallbackUrls) {
      for (const f of fallbackUrls) {
        if (f && !out.includes(f)) out.push(f);
      }
    }
    return out;
  }, [url, fallbackUrls]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [candidates.join('|')]);

  const activeUrl = candidates[idx];
  if (activeUrl) {
    return (
      <img
        src={activeUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setIdx((cur) => cur + 1)}
        className={`${className} ${roundedClass} object-cover`}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: accent }}
      className={`${className} ${roundedClass} flex items-center justify-center text-[#11131C]`}
    >
      {icon === 'radio' ? (
        <Radio className="h-7 w-7 opacity-80" />
      ) : (
        <Music2 className="h-7 w-7 opacity-80" />
      )}
    </div>
  );
}

function TrackArt({
  track,
  sizeClass = 'h-11 w-11',
}: {
  track: MusicTrack;
  sizeClass?: string;
}) {
  const gradIdx =
    Math.abs(
      track.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % RADIO_GRADIENTS.length;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [track.artworkUrl]);

  if (track.artworkUrl && !failed) {
    return (
      <img
        src={track.artworkUrl}
        alt={track.title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} shrink-0 rounded-lg border-2 border-[#11131C] object-cover dark:border-[#07090E]`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] bg-gradient-to-br ${RADIO_GRADIENTS[gradIdx]} text-white dark:border-[#07090E]`}
    >
      {track.isLive ? (
        <Radio className="h-5 w-5" />
      ) : (
        <Music2 className="h-5 w-5" />
      )}
    </div>
  );
}

function EqualizerBars({ active }: { active: boolean }) {
  return (
    <div className="flex h-5 items-end gap-1" aria-hidden="true">
      {EQ_BARS.map((bar, idx) => (
        <span
          key={idx}
          style={{
            animationDelay: bar.delay,
            animationDuration: bar.duration,
            animationPlayState: active ? 'running' : 'paused',
          }}
          className={`w-1.5 rounded-sm border border-[#11131C] ${bar.color} ${
            active ? 'h-full vosk-eq-bar' : 'h-1.5 opacity-60'
          }`}
        />
      ))}
    </div>
  );
}

export const MusicPlayerView: React.FC<MusicPlayerViewProps> = ({
  userDisplayName = 'You',
  members = [],
  friendPeerUids = [],
  selfUid = '',
  onShareTrackToDm,
  onOpenDm,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
  isMiniPlayerEnabled = true,
  onToggleMiniPlayer,
}) => {
  const [snap, setSnap] = useState<MusicDeckSnapshot>(() =>
    musicDeckEngine.getSnapshot()
  );
  const [tab, setTab] = useState<DeckTab>(() =>
    getInviteCodeFromUrl('music') ? 'together' : 'discover'
  );
  const [musicPartyInviteCode, setMusicPartyInviteCode] = useState<string | null>(() =>
    getInviteCodeFromUrl('music')
  );
  const [partyStatus, setPartyStatus] = useState<{ active: boolean; count: number }>({
    active: false,
    count: 0,
  });
  const [genre, setGenre] = useState<string>('All');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');

  const [homeData, setHomeData] = useState<MusicHomeData | null>(null);
  const [homeLoading, setHomeLoading] = useState<boolean>(true);
  const [extraTrending, setExtraTrending] = useState<MusicTrack[]>([]);
  const [loadingMoreRandom, setLoadingMoreRandom] = useState<boolean>(false);
  const [tasteProfile, setTasteProfile] = useState<MusicTasteProfile>(() =>
    musicTasteEngine.getProfile()
  );
  const [mixRefreshNonce, setMixRefreshNonce] = useState<number>(0);
  const [dailyData, setDailyData] = useState<MusicDailyData | null>(null);
  const [dailyLoading, setDailyLoading] = useState<boolean>(false);
  const [expandedShelf, setExpandedShelf] = useState<ExpandedShelf>(null);
  const [selectedMix, setSelectedMix] = useState<MusicMixCard | null>(null);
  const [mixReturnTab, setMixReturnTab] = useState<'discover' | 'daily'>('discover');
  const [shareTrack, setShareTrack] = useState<MusicTrack | null>(null);

  const [searchTracks, setSearchTracks] = useState<MusicTrack[]>([]);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null
  );
  const [newPlaylistName, setNewPlaylistName] = useState<string>('');
  const [newPlaylistAccent, setNewPlaylistAccent] = useState<string>(
    PLAYLIST_ACCENTS[0]
  );
  const [showCreatePlaylist, setShowCreatePlaylist] = useState<boolean>(false);
  const [playlistMenuForTrackId, setPlaylistMenuForTrackId] = useState<
    string | null
  >(null);
  const [turntableArtFailed, setTurntableArtFailed] = useState<boolean>(false);
  const [radioCategory, setRadioCategory] = useState<string>('All');
  const [radioSearch, setRadioSearch] = useState<string>('');

  const requestSeqRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return musicDeckEngine.subscribe(setSnap);
  }, []);

  useEffect(() => {
    musicTasteEngine.setScope(selfUid);
  }, [selfUid]);

  useEffect(() => {
    return musicTasteEngine.subscribe(setTasteProfile);
  }, []);

  useEffect(() => {
    setTurntableArtFailed(false);
  }, [snap.currentTrack?.artworkUrl]);

  useEffect(() => {
    if (!playlistMenuForTrackId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-pl-menu="true"]')) return;
      setPlaylistMenuForTrackId(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [playlistMenuForTrackId]);

  useEffect(() => {
    let active = true;
    setHomeLoading(true);
    fetchMusicHome()
      .then((data) => {
        if (!active) return;
        if (data) {
          setHomeData(data);
        } else {
          // Graceful fallback to trending list
          void fetchMusicCatalog({ mode: 'trending', genre: 'All', limit: 20 }).then(
            (fallbackTracks) => {
              if (!active) return;
              setHomeData({
                dailyMixes: [],
                topMixes: [],
                favoriteArtists: [],
                trendingTracks: fallbackTracks,
              });
            }
          );
        }
      })
      .finally(() => {
        if (active) setHomeLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (tab !== 'daily' || dailyData) return;
    let active = true;
    setDailyLoading(true);
    fetchMusicDaily()
      .then((data) => {
        if (!active) return;
        if (data) setDailyData(data);
      })
      .finally(() => {
        if (active) setDailyLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, dailyData]);

  const isBrowseFiltered = Boolean(activeQuery.trim()) || genre !== 'All';

  const loadFilteredTracks = async (nextGenre: string, nextQuery: string) => {
    const seq = ++requestSeqRef.current;
    setSearchLoading(true);
    setFetchError(null);
    try {
      const result = await fetchMusicCatalog({
        mode: nextQuery.trim() ? 'search' : 'trending',
        genre: nextGenre,
        query: nextQuery.trim(),
        limit: 30,
        fullOnly: true,
      });
      if (seq !== requestSeqRef.current) return;
      setSearchTracks(result);
      if (result.length === 0) {
        setFetchError(
          nextQuery.trim()
            ? 'No full-length songs matched your search. Try another artist or song title.'
            : 'Could not load tracks for this genre right now.'
        );
      }
    } catch {
      if (seq !== requestSeqRef.current) return;
      setFetchError('Unable to reach music catalog. Check your connection.');
      setSearchTracks([]);
    } finally {
      if (seq === requestSeqRef.current) {
        setSearchLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!isBrowseFiltered) return;
    void loadFilteredTracks(genre, activeQuery);
  }, [genre, activeQuery, isBrowseFiltered]);

  const likedIdSet = useMemo(
    () => new Set(snap.likedTracks.map((t) => t.id)),
    [snap.likedTracks]
  );

  const selectedPlaylist = useMemo(
    () =>
      snap.playlists.find((p) => p.id === selectedPlaylistId) ??
      snap.playlists[0] ??
      null,
    [snap.playlists, selectedPlaylistId]
  );

  const allHomeTracks = useMemo(() => {
    if (!homeData) return RADIO_DECK_TRACKS;
    return (
      homeData.dailyMixes[0]?.tracks ??
      homeData.topMixes[0]?.tracks ??
      homeData.trendingTracks ??
      RADIO_DECK_TRACKS
    );
  }, [homeData]);

  const displayTrack =
    snap.currentTrack ??
    (isBrowseFiltered ? searchTracks[0] : allHomeTracks[0]) ??
    RADIO_DECK_TRACKS[0];
  const isCurrentActive = Boolean(snap.currentTrack);
  const progressPct =
    snap.currentTrack && !snap.currentTrack.isLive && snap.duration > 0
      ? Math.min(100, Math.max(0, (snap.currentTime / snap.duration) * 100))
      : 0;

  const combinedTrending = useMemo(() => {
    const base = homeData?.trendingTracks ?? [];
    if (extraTrending.length === 0) return base;
    const seen = new Set(base.map((t) => t.id));
    return [...base, ...extraTrending.filter((t) => !seen.has(t.id))];
  }, [homeData?.trendingTracks, extraTrending]);

  const allCatalogPool = useMemo(() => {
    const pool: MusicTrack[] = [];
    const seen = new Set<string>();
    const add = (list?: MusicTrack[]) => {
      if (!list) return;
      for (const t of list) {
        if (seen.has(t.id)) continue;
        seen.add(t.id);
        pool.push(t);
      }
    };
    add(combinedTrending);
    homeData?.dailyMixes.forEach((m) => add(m.tracks));
    homeData?.topMixes.forEach((m) => add(m.tracks));
    homeData?.favoriteArtists.forEach((m) => add(m.tracks));
    add(dailyData?.tracks);
    return pool;
  }, [combinedTrending, homeData, dailyData]);

  const personalizedShelves = useMemo(
    () =>
      buildPersonalizedShelves(
        homeData?.dailyMixes ?? [],
        homeData?.topMixes ?? [],
        homeData?.favoriteArtists ?? [],
        allCatalogPool,
        tasteProfile,
        {
          userSeed: selfUid || userDisplayName,
          refreshNonce: mixRefreshNonce,
          likedTracks: snap.likedTracks,
        }
      ),
    [
      homeData,
      allCatalogPool,
      tasteProfile,
      selfUid,
      userDisplayName,
      mixRefreshNonce,
      snap.likedTracks,
    ]
  );

  const handleLoadMoreRandom = async () => {
    if (loadingMoreRandom) return;
    setLoadingMoreRandom(true);
    try {
      const more = await fetchRandomMusicTracks({
        excludeIds: combinedTrending.map((t) => t.id),
        limit: 16,
        seed: Date.now() + extraTrending.length * 137,
      });
      if (more.length > 0) {
        setExtraTrending((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          return [...prev, ...more.filter((t) => !seen.has(t.id))];
        });
      }
    } finally {
      setLoadingMoreRandom(false);
    }
  };

  const openMixDetail = (
    mix: MusicMixCard,
    returnTab: 'discover' | 'daily' = 'discover'
  ) => {
    setMixReturnTab(returnTab);
    setSelectedMix(mix);
    setTab('discover');
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (cleaned) musicTasteEngine.recordSearch(cleaned);
    setSelectedMix(null);
    setExpandedShelf(null);
    setTab('discover');
    setActiveQuery(cleaned);
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const created = musicDeckEngine.createPlaylist(
      newPlaylistName,
      newPlaylistAccent
    );
    if (!created) return;
    setNewPlaylistName('');
    setShowCreatePlaylist(false);
    setSelectedPlaylistId(created.id);
    setTab('playlists');
  };

  const renderTrackRow = (
    track: MusicTrack,
    index: number,
    contextList: MusicTrack[],
    options?: { onRemove?: () => void; showIndex?: boolean }
  ) => {
    const isThisCurrent = snap.currentTrack?.id === track.id;
    const isThisPlaying = isThisCurrent && snap.isPlaying;
    const isLiked = likedIdSet.has(track.id);
    const menuOpen = playlistMenuForTrackId === track.id;

    return (
      <div
        key={`${track.id}-${index}`}
        className={`group flex items-center gap-3 rounded-xl border-2 px-3 py-2 transition-all ${
          isThisCurrent
            ? 'border-[#11131C] bg-[#FDE047]/30 shadow-[2px_2px_0px_#11131C] dark:border-[#FDE047] dark:bg-[#2A2616] dark:shadow-[2px_2px_0px_#06070C]'
            : 'border-transparent hover:border-[#11131C]/15 hover:bg-[#ECEEFF] dark:hover:border-[#353D5E] dark:hover:bg-[#1E2336]'
        }`}
      >
        {options?.showIndex && (
          <span className="hidden w-5 shrink-0 text-center font-mono text-xs font-bold text-[#64748B] tabular-nums sm:inline dark:text-[#8E98C2]">
            {index + 1}
          </span>
        )}
        <button
          type="button"
          onClick={() => musicDeckEngine.playTrack(track, contextList)}
          aria-label={isThisPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
        >
          <TrackArt track={track} sizeClass="h-11 w-11" />
          <span
            className={`absolute inset-0 flex items-center justify-center rounded-lg bg-[#11131C]/55 text-white transition-opacity ${
              isThisCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {isThisCurrent && snap.isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isThisPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={() => musicDeckEngine.playTrack(track, contextList)}
          className="min-w-0 flex-1 text-left focus-visible:outline-none"
        >
          <p
            className={`truncate text-sm font-extrabold ${
              isThisCurrent
                ? 'text-[#11131C] dark:text-[#FEF08A]'
                : 'text-[#11131C] dark:text-[#F1F4FF]'
            }`}
          >
            {track.title}
          </p>
          <p className="truncate text-xs font-medium text-[#4B5270] dark:text-[#9CA6D1]">
            <span>{track.artist}</span>
            <span aria-hidden="true"> · </span>
            <span>{track.genre}</span>
            {track.isLive && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-bold text-[#16A34A] dark:text-[#48E58B]">
                  Live radio
                </span>
              </>
            )}
            {track.isPreview && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-bold text-[#D97706] dark:text-[#FDE047]">
                  30s preview
                </span>
              </>
            )}
          </p>
        </button>

        <span className="hidden shrink-0 font-mono text-xs font-bold text-[#4B5270] tabular-nums sm:inline dark:text-[#8E98C2]">
          {track.isLive ? 'LIVE' : formatTrackTime(track.durationSec)}
        </span>

        <div className="relative flex shrink-0 items-center gap-1" data-pl-menu="true">
          <button
            type="button"
            onClick={() => musicDeckEngine.toggleLike(track)}
            aria-label={isLiked ? 'Remove from Liked' : 'Save to Liked'}
            title={isLiked ? 'Unlike' : 'Like'}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] transition-colors ${
              isLiked
                ? 'border-[#11131C] bg-[#FF6B9E] text-white dark:border-[#07090E]'
                : 'border-transparent text-[#4B5270] hover:border-[#11131C]/20 hover:bg-white dark:text-[#9CA6D1] dark:hover:bg-[#242A42]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
          </button>

          {onShareTrackToDm && (
            <button
              type="button"
              onClick={() => setShareTrack(track)}
              aria-label={`Share ${track.title} to DM`}
              title="Share to DM"
              className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-transparent text-[#4B5270] hover:border-[#11131C]/20 hover:bg-[#ECEEFF] hover:text-[#4B55F6] dark:text-[#9CA6D1] dark:hover:bg-[#242A42] dark:hover:text-[#A5AEFF]"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setPlaylistMenuForTrackId((cur) =>
                cur === track.id ? null : track.id
              )
            }
            aria-label="Add to playlist or queue"
            title="Add to playlist or queue"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-transparent text-[#4B5270] hover:border-[#11131C]/20 hover:bg-white dark:text-[#9CA6D1] dark:hover:bg-[#242A42]"
          >
            <ListPlus className="h-4 w-4" />
          </button>

          {options?.onRemove && (
            <button
              type="button"
              onClick={options.onRemove}
              aria-label={`Remove ${track.title}`}
              title="Remove"
              className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-transparent text-[#4B5270] hover:border-[#11131C]/20 hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:text-[#9CA6D1] dark:hover:bg-[#3A1E2A] dark:hover:text-[#FDA4AF]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {menuOpen && (
            <div className="absolute right-0 top-9 z-30 w-52 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[3px_3px_0px_#06070C]">
              <button
                type="button"
                onClick={() => {
                  musicDeckEngine.addToQueue(track);
                  setPlaylistMenuForTrackId(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-extrabold text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
              >
                <ListMusic className="h-3.5 w-3.5 text-[#4B55F6]" />
                <span>Add to queue</span>
              </button>
              <div className="my-1 border-t border-[#11131C]/10 dark:border-[#323958]" />
              {snap.playlists.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setPlaylistMenuForTrackId(null);
                    setShowCreatePlaylist(true);
                    setTab('playlists');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-[#4B55F6] hover:bg-[#ECEEFF] dark:text-[#A5AEFF] dark:hover:bg-[#242A42]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create a playlist</span>
                </button>
              ) : (
                snap.playlists.map((pl) => {
                  const inList = pl.tracks.some((t) => t.id === track.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        musicDeckEngine.toggleTrackInPlaylist(pl.id, track);
                        setPlaylistMenuForTrackId(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm border border-[#11131C]"
                          style={{ backgroundColor: pl.accent }}
                        />
                        <span className="truncate">{pl.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] font-extrabold text-[#16A34A] dark:text-[#48E58B]">
                        {inList ? 'Added' : '+'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDailyMixCard = (mix: MusicMixCard) => {
    const isPlayingThis =
      snap.isPlaying &&
      snap.currentTrack &&
      mix.tracks.some((t) => t.id === snap.currentTrack?.id);

    return (
      <div
        key={mix.id}
        onClick={() => openMixDetail(mix, tab === 'daily' ? 'daily' : 'discover')}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openMixDetail(mix, tab === 'daily' ? 'daily' : 'discover');
          }
        }}
        className="group ink-card flex cursor-pointer flex-col rounded-2xl bg-white p-3 transition-transform hover:-translate-y-1 dark:bg-[#191D30]"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#141621]">
          <CoverImage
            url={mix.coverUrl}
            fallbackUrls={mix.tracks.map((t) => t.artworkUrl)}
            alt={`${mix.title} ${mix.number ?? ''}`}
            accent={mix.accent}
            roundedClass="rounded-none"
            className="h-full w-full transition-transform duration-300 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
          {/* Top corner disc dot */}
          <span
            style={{ backgroundColor: mix.accent }}
            className="absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#11131C] shadow-[1px_1px_0px_#11131C]"
          >
            <Disc3 className="h-3 w-3 text-[#11131C]" />
          </span>
          {/* Spotify-style Daily Mix bottom color-block label + number */}
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
            <span
              style={{ backgroundColor: mix.accent }}
              className="rounded-md border-2 border-[#11131C] px-2 py-0.5 font-display text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C]"
            >
              {mix.title}
            </span>
            {mix.number && (
              <span
                style={{ backgroundColor: mix.accent }}
                className="rounded-md border-2 border-[#11131C] px-2 py-0.5 font-mono text-base font-extrabold leading-none text-[#11131C] shadow-[2px_2px_0px_#11131C] tabular-nums"
              >
                {mix.number}
              </span>
            )}
          </div>
          {/* Pop-in emerald Play button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (mix.tracks.length > 0) {
                musicDeckEngine.playTrack(mix.tracks[0], mix.tracks);
              }
            }}
            aria-label={`Play ${mix.title} ${mix.number ?? ''}`}
            className={`ink-btn absolute right-2.5 top-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C] transition-all ${
              isPlayingThis
                ? 'opacity-100 scale-100'
                : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
            }`}
          >
            {isPlayingThis ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>
        </div>
        <p className="mt-2.5 line-clamp-2 text-xs font-semibold leading-snug text-[#4B5270] dark:text-[#9CA6D1]">
          {mix.subtitle}
        </p>
      </div>
    );
  };

  const renderTopMixCard = (mix: MusicMixCard) => {
    const isPlayingThis =
      snap.isPlaying &&
      snap.currentTrack &&
      mix.tracks.some((t) => t.id === snap.currentTrack?.id);

    return (
      <div
        key={mix.id}
        onClick={() => openMixDetail(mix)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openMixDetail(mix);
          }
        }}
        className="group ink-card flex cursor-pointer flex-col rounded-2xl bg-white p-3 transition-transform hover:-translate-y-1 dark:bg-[#191D30]"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#141621]">
          <CoverImage
            url={mix.coverUrl}
            fallbackUrls={mix.tracks.map((t) => t.artworkUrl)}
            alt={mix.title}
            accent={mix.accent}
            roundedClass="rounded-none"
            className="h-full w-full transition-transform duration-300 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
          {/* Spotify-style full-width colored bottom ribbon */}
          <div
            style={{ backgroundColor: mix.accent }}
            className="absolute inset-x-0 bottom-3 flex items-center gap-2 border-y-2 border-[#11131C] px-2.5 py-1 text-[#11131C]"
          >
            <span className="h-4 w-1 shrink-0 rounded-sm bg-[#11131C]" />
            <span className="truncate font-display text-xs font-extrabold">
              {mix.title}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (mix.tracks.length > 0) {
                musicDeckEngine.playTrack(mix.tracks[0], mix.tracks);
              }
            }}
            aria-label={`Play ${mix.title}`}
            className={`ink-btn absolute bottom-14 right-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C] transition-all ${
              isPlayingThis
                ? 'opacity-100 scale-100'
                : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
            }`}
          >
            {isPlayingThis ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>
        </div>
        <p className="mt-2.5 line-clamp-2 text-xs font-semibold leading-snug text-[#4B5270] dark:text-[#9CA6D1]">
          {mix.subtitle}
        </p>
      </div>
    );
  };

  const renderArtistCard = (artist: MusicMixCard) => {
    const isPlayingThis =
      snap.isPlaying &&
      snap.currentTrack &&
      artist.tracks.some((t) => t.id === snap.currentTrack?.id);
    const isFollowed = tasteProfile.followedKeys.has(
      artist.title.trim().toLowerCase().replace(/\s+/g, ' ')
    );

    return (
      <div
        key={artist.id}
        onClick={() => openMixDetail(artist)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openMixDetail(artist);
          }
        }}
        className="group ink-card relative flex cursor-pointer flex-col items-center rounded-2xl bg-white p-3.5 text-center transition-transform hover:-translate-y-1 dark:bg-[#191D30]"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            musicTasteEngine.toggleFollowArtist({
              name: artist.title,
              coverUrl: artist.coverUrl,
              accent: artist.accent,
              tracks: artist.tracks,
            });
          }}
          aria-label={isFollowed ? `Unfollow ${artist.title}` : `Follow ${artist.title}`}
          title={isFollowed ? 'Following' : 'Follow artist'}
          className={`absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] transition-colors ${
            isFollowed
              ? 'border-[#11131C] bg-[#FF6B9E] text-white'
              : 'border-[#11131C]/15 bg-white/90 text-[#64748B] opacity-0 hover:text-[#FF6B9E] group-hover:opacity-100 dark:bg-[#242A42] dark:text-[#9CA6D1]'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${isFollowed ? 'fill-current' : ''}`} />
        </button>

        <div className="relative aspect-square w-full max-w-[168px]">
          <CoverImage
            url={artist.coverUrl}
            fallbackUrls={artist.tracks.map((t) => t.artworkUrl)}
            alt={artist.title}
            accent={artist.accent}
            roundedClass="rounded-full"
            className="h-full w-full border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E]"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (artist.tracks.length > 0) {
                musicDeckEngine.playTrack(artist.tracks[0], artist.tracks);
              }
            }}
            aria-label={`Play ${artist.title}`}
            className={`ink-btn absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C] transition-all ${
              isPlayingThis
                ? 'opacity-100 scale-100'
                : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
            }`}
          >
            {isPlayingThis ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 fill-current" />
            )}
          </button>
        </div>
        <p className="mt-3 w-full truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
          {artist.title}
        </p>
        <p className="text-xs font-semibold text-[#64748B] dark:text-[#8E98C2]">
          Artist
        </p>
      </div>
    );
  };

  const renderShelfSkeleton = (circular = false) => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="ink-card animate-pulse rounded-2xl bg-white p-3 dark:bg-[#191D30]"
        >
          <div
            className={`aspect-square w-full bg-[#DCE0FF] dark:bg-[#242A42] ${
              circular ? 'rounded-full' : 'rounded-xl'
            }`}
          />
          <div className="mt-3 h-3.5 w-3/4 rounded bg-[#DCE0FF] dark:bg-[#242A42]" />
          <div className="mt-2 h-2.5 w-1/2 rounded bg-[#DCE0FF] dark:bg-[#242A42]" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-x-hidden bg-[#F5F6FF] dark:bg-[#131622]">
      {/* Top Workspace Header */}
      <header className="relative z-20 flex h-14 w-full min-w-0 shrink-0 items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#ECEEFF] px-3 dark:border-[#2C3352] dark:bg-[#171B2A] sm:gap-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          {onOpenMobileSidebar && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open menu"
              className="ink-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#11131C] lg:hidden dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]">
            <Disc3 className={`h-4 w-4 ${snap.isPlaying ? 'vosk-spin-vinyl' : ''}`} />
          </div>
          <h1 className="truncate font-display text-base font-extrabold text-[#11131C] whitespace-nowrap dark:text-[#F1F4FF] sm:text-lg">
            Music Player
          </h1>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 items-center gap-2 sm:flex"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#8E98C2]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search artists, songs, or Persian hits..."
              aria-label="Search songs or artists"
              className="h-9 w-full rounded-lg border-2 border-[#11131C] bg-white pl-9 pr-8 text-xs font-bold text-[#11131C] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#4B55F6] dark:border-[#353D5E] dark:bg-[#111524] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setActiveQuery('');
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#64748B] hover:text-[#11131C] dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="ink-btn h-9 shrink-0 rounded-lg bg-[#4B55F6] px-3.5 text-xs font-extrabold text-white whitespace-nowrap"
          >
            Search
          </button>
        </form>

        <div className="flex shrink-0 items-center gap-2">
          <HeaderNotificationBell className="!h-9 !w-9" />

          {onToggleRightPanel && (
            <button
              type="button"
              onClick={onToggleRightPanel}
              aria-label="Toggle right panel"
              className={`ink-btn hidden h-9 w-9 items-center justify-center rounded-lg lg:flex ${
                isRightPanelOpen
                  ? 'bg-[#4B55F6] text-white'
                  : 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
              }`}
            >
              <PanelRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Scrollable Deck Viewport */}
      <div
        ref={scrollContainerRef}
        className="min-h-0 w-full min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-4 sm:px-5 sm:py-5"
      >
        <div className="mx-auto w-full min-w-0 max-w-6xl space-y-5 sm:space-y-6">
          {/* Mobile Search */}
          <form onSubmit={handleSearchSubmit} className="flex w-full min-w-0 items-center gap-2 sm:hidden">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search artists or songs..."
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white pl-9 pr-3 text-sm font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#111524] dark:text-[#F1F4FF]"
              />
            </div>
            <button
              type="submit"
              className="ink-btn h-10 shrink-0 rounded-lg bg-[#4B55F6] px-4 text-xs font-extrabold text-white"
            >
              Go
            </button>
          </form>

          {/* Compact Cartoon Vinyl Turntable Deck */}
          <section className="ink-card relative w-full min-w-0 overflow-hidden rounded-2xl bg-gradient-to-br from-[#23265A] via-[#312D73] to-[#4B55F6] p-3.5 text-white sm:p-5">
            <div className="flex min-w-0 flex-col items-center gap-4 xl:flex-row xl:items-center xl:gap-7">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center sm:h-36 sm:w-36">
                <div className="absolute inset-1 rounded-full bg-[#090B14]/45" />
                <div
                  className={`relative flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-[#11131C] bg-[#141621] shadow-[0_5px_0_#11131C] vosk-spin-vinyl sm:h-32 sm:w-32 ${
                    snap.isPlaying ? '' : 'vosk-vinyl-paused'
                  }`}
                >
                  <div className="absolute inset-2.5 rounded-full border border-white/10" />
                  <div className="absolute inset-5 rounded-full border border-white/10" />
                  <div className="relative z-10 h-12 w-12 overflow-hidden rounded-full border-[3px] border-[#FDE047] bg-[#4B55F6] sm:h-14 sm:w-14">
                    {displayTrack.artworkUrl && !turntableArtFailed ? (
                      <img
                        src={displayTrack.artworkUrl}
                        alt={displayTrack.title}
                        referrerPolicy="no-referrer"
                        onError={() => setTurntableArtFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#FF6B9E] to-[#FDE047] text-[#11131C]">
                        <Music2 className="h-5 w-5" />
                      </div>
                    )}
                    <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#11131C] bg-white" />
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-1 top-1 h-16 w-8 origin-[20px_10px] transition-transform duration-300 ${
                    snap.isPlaying ? 'rotate-[24deg]' : '-rotate-[14deg]'
                  }`}
                >
                  <div className="absolute right-1 top-0 h-5 w-5 rounded-full border-2 border-[#11131C] bg-[#FDE047]" />
                  <div className="absolute right-[12px] top-4 h-12 w-1 rounded-full border border-[#11131C] bg-[#E2E8F0]" />
                  <div className="absolute right-[9px] bottom-0 h-3 w-2.5 rounded-sm border border-[#11131C] bg-[#FF6B9E]" />
                </div>
              </div>

              <div className="flex w-full min-w-0 flex-1 flex-col items-center text-center xl:items-start xl:text-left">
                <div className="mb-1 flex flex-wrap items-center justify-center gap-3 xl:justify-start">
                  <span className="text-xs font-bold tracking-wide text-[#FDE047]">
                    {isCurrentActive
                      ? snap.currentTrack?.isLive
                        ? 'Now Playing · Live Radio'
                        : snap.currentTrack?.isPreview
                        ? 'Now Playing · 30s Preview'
                        : 'Now Playing · Full Track'
                      : 'Ready to Spin'}
                  </span>
                  <EqualizerBars active={snap.isPlaying} />
                </div>

                <h2 className="w-full max-w-full truncate font-display text-lg font-extrabold leading-tight text-white sm:text-2xl">
                  {displayTrack.title}
                </h2>
                <p className="w-full max-w-full truncate text-xs font-semibold text-white/80">
                  <span>{displayTrack.artist}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{displayTrack.genre}</span>
                </p>

                {snap.error && (
                  <p className="mt-2 rounded-lg border-2 border-[#11131C] bg-[#FEE2E2] px-3 py-1 text-xs font-extrabold text-[#991B1B]">
                    {snap.error}
                  </p>
                )}

                <div className="mt-3 flex w-full min-w-0 max-w-2xl flex-col gap-2.5 xl:flex-row xl:items-center xl:gap-4">
                  <div className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2 xl:w-auto xl:flex-nowrap xl:justify-start">
                    <button
                      type="button"
                      onClick={() => musicDeckEngine.toggleShuffle()}
                      aria-label="Toggle shuffle"
                      className={`ink-btn flex h-9 w-9 items-center justify-center rounded-xl ${
                        snap.shuffle
                          ? 'bg-[#FDE047] text-[#11131C]'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => musicDeckEngine.prev()}
                      aria-label="Previous track"
                      className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                    >
                      <SkipBack className="h-3.5 w-3.5 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!snap.currentTrack) {
                          musicDeckEngine.playTrack(
                            displayTrack,
                            isBrowseFiltered ? searchTracks : allHomeTracks
                          );
                        } else {
                          musicDeckEngine.togglePlay();
                        }
                      }}
                      aria-label={snap.isPlaying ? 'Pause' : 'Play'}
                      className="ink-btn flex h-10 items-center gap-1.5 rounded-xl bg-[#48E58B] px-5 text-xs font-extrabold text-[#11131C] whitespace-nowrap"
                    >
                      {snap.isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : snap.isPlaying ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" />
                      )}
                      <span>{snap.isPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => musicDeckEngine.next()}
                      aria-label="Next track"
                      className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                    >
                      <SkipForward className="h-3.5 w-3.5 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => musicDeckEngine.cycleRepeat()}
                      aria-label="Cycle repeat mode"
                      className={`ink-btn flex h-9 w-9 items-center justify-center rounded-xl ${
                        snap.repeat !== 'off'
                          ? 'bg-[#FF6B9E] text-white'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {snap.repeat === 'one' ? (
                        <Repeat1 className="h-3.5 w-3.5" />
                      ) : (
                        <Repeat className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => musicDeckEngine.toggleLike(displayTrack)}
                      aria-label="Like current track"
                      className={`ink-btn flex h-9 w-9 items-center justify-center rounded-xl ${
                        likedIdSet.has(displayTrack.id)
                          ? 'bg-[#FF6B9E] text-white'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          likedIdSet.has(displayTrack.id) ? 'fill-current' : ''
                        }`}
                      />
                    </button>
                    {onShareTrackToDm && (
                      <button
                        type="button"
                        onClick={() => setShareTrack(displayTrack)}
                        aria-label="Share current track to DM"
                        title="Share to DM"
                        className="ink-btn flex h-9 items-center gap-1.5 rounded-xl bg-[#FDE047] px-3 text-xs font-extrabold text-[#11131C]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Share</span>
                      </button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    {displayTrack.isLive && isCurrentActive ? (
                      <div className="flex items-center justify-between text-xs font-bold text-[#48E58B]">
                        <span>Live broadcast</span>
                        <span className="font-mono">LIVE</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="w-8 shrink-0 text-right font-mono text-[10px] font-bold text-white/80 tabular-nums">
                          {isCurrentActive ? formatTrackTime(snap.currentTime) : '0:00'}
                        </span>
                        <div className="relative flex h-4 flex-1 items-center">
                          <div className="h-2 w-full overflow-hidden rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/50">
                            <div
                              className="h-full bg-gradient-to-r from-[#48E58B] to-[#FDE047]"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(1, snap.duration || displayTrack.durationSec || 1)}
                            step={0.5}
                            value={
                              isCurrentActive
                                ? Math.min(
                                    snap.currentTime,
                                    snap.duration || displayTrack.durationSec || 1
                                  )
                                : 0
                            }
                            disabled={!isCurrentActive}
                            onChange={(e) => musicDeckEngine.seek(Number(e.target.value))}
                            aria-label="Seek track position"
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                          />
                        </div>
                        <span className="w-8 shrink-0 font-mono text-[10px] font-bold text-white/80 tabular-nums">
                          {formatTrackTime(
                            isCurrentActive
                              ? snap.duration || displayTrack.durationSec
                              : displayTrack.durationSec
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border-2 border-[#11131C] bg-white p-1 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#191D30] dark:shadow-[2px_2px_0px_#06070C] sm:flex-wrap sm:gap-1.5">
              {(
                [
                  { id: 'discover', label: 'Discover' },
                  { id: 'daily', label: 'Daily · 48h' },
                  { id: 'radio', label: 'Live Radio' },
                  { id: 'liked', label: `Liked (${snap.likedTracks.length})` },
                  { id: 'playlists', label: `Playlists (${snap.playlists.length})` },
                  { id: 'queue', label: `Queue (${snap.queue.length})` },
                  {
                    id: 'together',
                    label: partyStatus.active
                      ? `Play Together (${partyStatus.count || 1})`
                      : 'Play Together',
                  },
                ] as Array<{ id: DeckTab; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id === 'discover') {
                      setSelectedMix(null);
                      setExpandedShelf(null);
                    }
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-extrabold whitespace-nowrap transition-all ${
                    tab === item.id
                      ? 'border-2 border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E]'
                      : 'border-2 border-transparent text-[#4B5270] hover:bg-[#ECEEFF] hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:bg-[#242A42] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'playlists' && (
              <button
                type="button"
                onClick={() => setShowCreatePlaylist((v) => !v)}
                className="ink-btn flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>New Playlist</span>
              </button>
            )}
          </div>

          {/* DISCOVER TAB */}
          {tab === 'discover' && (
            <div className="space-y-7">
              {/* Genre filter chips */}
              {!selectedMix && !expandedShelf && (
                <div className="no-scrollbar flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
                  {GENRE_FILTERS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setActiveQuery('');
                        setSearchInput('');
                        setGenre(g);
                      }}
                      className={`rounded-lg border-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-all ${
                        genre === g && !activeQuery
                          ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#07090E]'
                          : 'border-[#11131C]/15 bg-white text-[#4B5270] hover:border-[#11131C] hover:text-[#11131C] dark:border-[#323958] dark:bg-[#191D30] dark:text-[#9CA6D1] dark:hover:text-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}

              {/* MIX / ARTIST DETAIL VIEW */}
              {selectedMix ? (
                <section className="space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMix(null);
                      if (mixReturnTab === 'daily') setTab('daily');
                    }}
                    className="ink-btn inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] dark:bg-[#191D30] dark:text-[#F1F4FF]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>
                      {mixReturnTab === 'daily'
                        ? 'Back to Daily'
                        : 'Back to Discover'}
                    </span>
                  </button>

                  <div
                    style={{
                      background: `linear-gradient(135deg, ${selectedMix.accent}33 0%, rgba(25,29,48,0.92) 68%)`,
                    }}
                    className="ink-card flex flex-col items-center gap-5 rounded-2xl bg-[#191D30] p-6 text-white sm:flex-row sm:items-end"
                  >
                    <CoverImage
                      url={selectedMix.coverUrl}
                      fallbackUrls={selectedMix.tracks.map((t) => t.artworkUrl)}
                      alt={selectedMix.title}
                      accent={selectedMix.accent}
                      roundedClass={
                        selectedMix.kind === 'artist'
                          ? 'rounded-full'
                          : 'rounded-2xl'
                      }
                      className="h-36 w-36 shrink-0 border-[3px] border-[#11131C] shadow-[4px_4px_0px_#11131C] sm:h-40 sm:w-40"
                    />
                    <div className="min-w-0 flex-1 text-center sm:text-left">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                        {selectedMix.kind === 'artist'
                          ? 'Artist Spotlight'
                          : selectedMix.kind === 'daily'
                          ? 'Made For You'
                          : 'Curated Mix'}
                      </p>
                      <h2 className="mt-1 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                        {selectedMix.title}
                        {selectedMix.number ? ` ${selectedMix.number}` : ''}
                      </h2>
                      <p className="mt-1.5 text-sm font-semibold text-white/80">
                        {selectedMix.subtitle} · {selectedMix.tracks.length} tracks
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedMix.tracks.length > 0) {
                              musicDeckEngine.playTrack(
                                selectedMix.tracks[0],
                                selectedMix.tracks
                              );
                            }
                          }}
                          className="ink-btn flex items-center gap-2 rounded-xl bg-[#48E58B] px-5 py-2.5 text-sm font-extrabold text-[#11131C]"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>Play All</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!snap.shuffle) musicDeckEngine.toggleShuffle();
                            if (selectedMix.tracks.length > 0) {
                              const rand =
                                selectedMix.tracks[
                                  Math.floor(
                                    Math.random() * selectedMix.tracks.length
                                  )
                                ];
                              musicDeckEngine.playTrack(rand, selectedMix.tracks);
                            }
                          }}
                          className="ink-btn flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-white/25"
                        >
                          <Shuffle className="h-4 w-4" />
                          <span>Shuffle</span>
                        </button>
                        {selectedMix.kind === 'artist' && (() => {
                          const isFollowed = tasteProfile.followedKeys.has(
                            selectedMix.title.trim().toLowerCase().replace(/\s+/g, ' ')
                          );
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                musicTasteEngine.toggleFollowArtist({
                                  name: selectedMix.title,
                                  coverUrl: selectedMix.coverUrl,
                                  accent: selectedMix.accent,
                                  tracks: selectedMix.tracks,
                                })
                              }
                              className={`ink-btn flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold ${
                                isFollowed
                                  ? 'bg-[#FF6B9E] text-white'
                                  : 'bg-[#FDE047] text-[#11131C]'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  isFollowed ? 'fill-current' : ''
                                }`}
                              />
                              <span>{isFollowed ? 'Following' : 'Follow'}</span>
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
                    <div className="space-y-1">
                      {selectedMix.tracks.map((track, idx) =>
                        renderTrackRow(track, idx, selectedMix.tracks, {
                          showIndex: true,
                        })
                      )}
                    </div>
                  </div>
                </section>
              ) : isBrowseFiltered ? (
                /* SEARCH / GENRE RESULTS */
                <section className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {activeQuery
                        ? `Search results for "${activeQuery}"`
                        : `${genre} Tracks`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuery('');
                        setSearchInput('');
                        setGenre('All');
                      }}
                      className="text-xs font-bold text-[#4B55F6] hover:underline dark:text-[#A5AEFF]"
                    >
                      Back to Discover
                    </button>
                  </div>
                  {searchLoading ? (
                    <div className="space-y-2.5">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div
                          key={i}
                          className="flex h-[60px] animate-pulse items-center gap-3 rounded-xl bg-[#ECEEFF] px-3 dark:bg-[#242A42]"
                        >
                          <div className="h-11 w-11 rounded-lg bg-[#D8DCFF] dark:bg-[#323958]" />
                          <div className="flex-1 space-y-2">
                            <div className="h-3.5 w-2/5 rounded bg-[#D8DCFF] dark:bg-[#323958]" />
                            <div className="h-2.5 w-1/4 rounded bg-[#D8DCFF] dark:bg-[#323958]" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : fetchError && searchTracks.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                        {fetchError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadFilteredTracks(genre, activeQuery)}
                        className="ink-btn mt-4 rounded-lg bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                      >
                        Try again
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {searchTracks.map((track, idx) =>
                        renderTrackRow(track, idx, searchTracks, { showIndex: true })
                      )}
                    </div>
                  )}
                </section>
              ) : (
                /* SPOTIFY-STYLE DISCOVER HOME SHELVES */
                <>
                  {/* 1. Made For <Username> (Daily Mix 01..06) */}
                  {(!expandedShelf || expandedShelf === 'daily') && (
                    <section className="space-y-3.5">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[#64748B] dark:text-[#8E98C2]">
                            Made For
                          </p>
                          <h2 className="font-display text-2xl font-extrabold leading-tight text-[#11131C] dark:text-[#F1F4FF]">
                            {userDisplayName}
                          </h2>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setMixRefreshNonce((n) => n + 1)}
                            className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 active:translate-y-0 dark:border-[#353D5E] dark:bg-[#1E2338] dark:text-[#F1F4FF]"
                            title="Generate a fresh set of mixes for your vibe"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Refresh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedShelf((cur) =>
                                cur === 'daily' ? null : 'daily'
                              )
                            }
                            className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#4B5270] hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:text-white"
                          >
                            <span>{expandedShelf === 'daily' ? 'Show less' : 'Show all'}</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {homeLoading ? (
                        renderShelfSkeleton()
                      ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                          {(expandedShelf === 'daily'
                            ? personalizedShelves.dailyMixes
                            : personalizedShelves.dailyMixes.slice(0, 4)
                          ).map(renderDailyMixCard)}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Compact Live Taste Profile Strip */}
                  {!expandedShelf && tasteProfile.hasTasteData && tasteProfile.topGenres.length > 0 && (
                    <section className="ink-card flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#1E245C] via-[#312E81] to-[#4C1D95] px-4 py-3 text-white">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C]">
                          <Sparkles className="h-3 w-3" />
                          <span>YOUR VIBE</span>
                        </span>
                        {tasteProfile.topGenres.slice(0, 4).map((g) => (
                          <span
                            key={g.key}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-extrabold"
                          >
                            <span>{g.genre}</span>
                            <span className="font-mono text-[#48E58B]">
                              {g.sharePct}%
                            </span>
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => musicTasteEngine.resetTaste()}
                        className="shrink-0 text-[11px] font-bold text-white/65 hover:text-white"
                      >
                        Reset taste
                      </button>
                    </section>
                  )}

                  {/* 2. Your top mixes (personalized) / Starter Mixes (new users) */}
                  {(!expandedShelf || expandedShelf === 'mix') && (
                    <section className="space-y-3.5">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <h2 className="font-display text-2xl font-extrabold leading-tight text-[#11131C] dark:text-[#F1F4FF]">
                            {tasteProfile.hasTasteData
                              ? 'Your top mixes'
                              : 'Starter Mixes'}
                          </h2>
                          {!tasteProfile.hasTasteData && (
                            <p className="mt-0.5 text-xs font-semibold text-[#64748B] dark:text-[#8E98C2]">
                              Play, like, or share songs so we learn your vibe &amp; build custom mixes
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedShelf((cur) =>
                              cur === 'mix' ? null : 'mix'
                            )
                          }
                          className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#4B5270] hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:text-white"
                        >
                          <span>{expandedShelf === 'mix' ? 'Show less' : 'Show all'}</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {homeLoading ? (
                        renderShelfSkeleton()
                      ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                          {(expandedShelf === 'mix'
                            ? personalizedShelves.topMixes
                            : personalizedShelves.topMixes.slice(0, 4)
                          ).map(renderTopMixCard)}
                        </div>
                      )}
                    </section>
                  )}

                  {/* 3. Your favorite artists (personalized) / Artists to Discover (new users) */}
                  {(!expandedShelf || expandedShelf === 'artist') && (
                    <section className="space-y-3.5">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <h2 className="font-display text-2xl font-extrabold leading-tight text-[#11131C] dark:text-[#F1F4FF]">
                            {tasteProfile.hasFavoriteArtists
                              ? 'Your favorite artists'
                              : 'Artists to Discover'}
                          </h2>
                          {!tasteProfile.hasFavoriteArtists && (
                            <p className="mt-0.5 text-xs font-semibold text-[#64748B] dark:text-[#8E98C2]">
                              No favorites yet — play, like, or follow artists to build your own shelf
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedShelf((cur) =>
                              cur === 'artist' ? null : 'artist'
                            )
                          }
                          className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#4B5270] hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:text-white"
                        >
                          <span>{expandedShelf === 'artist' ? 'Show less' : 'Show all'}</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {homeLoading ? (
                        renderShelfSkeleton(true)
                      ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                          {(expandedShelf === 'artist'
                            ? personalizedShelves.favoriteArtists
                            : personalizedShelves.favoriteArtists.slice(0, 4)
                          ).map(renderArtistCard)}
                        </div>
                      )}
                    </section>
                  )}

                  {/* 4. Trending Full Tracks (Audius) + Infinite Random (+) Loader */}
                  {!expandedShelf && combinedTrending.length > 0 && (
                    <section className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Trending Full Tracks ({combinedTrending.length})
                        </h3>
                        <span className="text-xs font-semibold text-[#64748B] dark:text-[#8E98C2]">
                          Full-length free streams
                        </span>
                      </div>
                      <div className="space-y-1">
                        {combinedTrending.map((track, idx) =>
                          renderTrackRow(track, idx, combinedTrending, {
                            showIndex: true,
                          })
                        )}
                      </div>
                      <div className="mt-4 flex justify-center border-t border-[#11131C]/10 pt-3 dark:border-[#2C3352]">
                        <button
                          type="button"
                          onClick={() => void handleLoadMoreRandom()}
                          disabled={loadingMoreRandom}
                          aria-label="Load more random tracks"
                          className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#4B55F6] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#3E48E5] disabled:opacity-70"
                        >
                          {loadingMoreRandom ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4 stroke-[3]" />
                          )}
                          <span>
                            {loadingMoreRandom
                              ? 'Loading random tracks...'
                              : 'Load more random tracks'}
                          </span>
                        </button>
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          )}

          {/* DAILY 48H FULL SONGS TAB */}
          {tab === 'daily' && (
            <div className="space-y-6">
              <section className="ink-card relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F766E] via-[#4B55F6] to-[#7C3AED] p-6 text-white">
                <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border-2 border-[#11131C] bg-[#48E58B] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]">
                        <Sparkles className="h-3 w-3" />
                        <span>100% FULL SONGS</span>
                      </span>
                      {dailyData && (
                        <span className="inline-flex items-center gap-1 rounded-md border-2 border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C]">
                          <Clock className="h-3 w-3" />
                          <span>
                            Refreshes in {formatCountdownTo(dailyData.refreshesAtMs)}
                          </span>
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                      Daily Full Tracks
                    </h2>
                    <p className="mt-1 max-w-xl text-xs font-semibold text-white/85 sm:text-sm">
                      Every song here plays in full — zero 30-second previews. Automatically rotates every 48 hours with fresh Pop, Hip-Hop, R&amp;B, Electronic, Lo-Fi &amp; Underground cuts.
                    </p>
                  </div>

                  {dailyData && dailyData.tracks.length > 0 && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          musicDeckEngine.playTrack(
                            dailyData.tracks[0],
                            dailyData.tracks
                          )
                        }
                        className="ink-btn flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2.5 text-xs font-extrabold text-[#11131C]"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Play Daily Mix</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!snap.shuffle) musicDeckEngine.toggleShuffle();
                          const rand =
                            dailyData.tracks[
                              Math.floor(Math.random() * dailyData.tracks.length)
                            ];
                          musicDeckEngine.playTrack(rand, dailyData.tracks);
                        }}
                        className="ink-btn flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2.5 text-xs font-extrabold text-white hover:bg-white/25"
                      >
                        <Shuffle className="h-4 w-4" />
                        <span>Shuffle</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {dailyLoading ? (
                renderShelfSkeleton()
              ) : !dailyData ||
                (dailyData.mixes.length === 0 && dailyData.tracks.length === 0) ? (
                <div className="ink-card rounded-2xl bg-white p-10 text-center dark:bg-[#171B2A]">
                  <Disc3 className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
                  <p className="text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                    Could not load today&apos;s full-length rotation right now.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDailyLoading(true);
                      void fetchMusicDaily()
                        .then((d) => {
                          if (d) setDailyData(d);
                        })
                        .finally(() => setDailyLoading(false));
                    }}
                    className="ink-btn mt-4 rounded-lg bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <>
                  {dailyData.mixes.length > 0 && (
                    <section className="space-y-3.5">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[#64748B] dark:text-[#8E98C2]">
                            Refreshes Every 48 Hours
                          </p>
                          <h3 className="font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            Daily Drops
                          </h3>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                        {dailyData.mixes.map(renderDailyMixCard)}
                      </div>
                    </section>
                  )}

                  {dailyData.tracks.length > 0 && (
                    <section className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          This Cycle&apos;s 48h Rotation ({dailyData.tracks.length} Full Songs)
                        </h3>
                        <span className="font-mono text-[10px] font-extrabold text-[#16A34A] dark:text-[#48E58B]">
                          CYCLE #{dailyData.cycleId}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {dailyData.tracks.map((track, idx) =>
                          renderTrackRow(track, idx, dailyData.tracks, {
                            showIndex: true,
                          })
                        )}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
          )}

          {/* LIVE RADIO TAB */}
          {tab === 'radio' && (() => {
            const categoryOrder = [
              'All',
              'English',
              'Persian',
              'Chilling',
              'Hype',
              'Our Choice',
              'Other',
            ];
            const counts: Record<string, number> = { All: RADIO_DECK_TRACKS.length };
            for (const s of RADIO_DECK_TRACKS) {
              const cat = s.genre || 'Other';
              counts[cat] = (counts[cat] || 0) + 1;
            }
            const query = radioSearch.trim().toLowerCase();
            const filtered = RADIO_DECK_TRACKS.filter((s) => {
              const matchesCat = radioCategory === 'All' || s.genre === radioCategory;
              if (!matchesCat) return false;
              if (!query) return true;
              return (
                s.title.toLowerCase().includes(query) ||
                s.artist.toLowerCase().includes(query) ||
                s.genre.toLowerCase().includes(query)
              );
            });
            return (
              <div className="space-y-4">
                <div className="ink-card flex flex-col gap-3 rounded-2xl bg-white p-3.5 dark:bg-[#171B2A]">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 sm:max-w-xs">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                      <input
                        type="text"
                        value={radioSearch}
                        onChange={(e) => setRadioSearch(e.target.value)}
                        placeholder="Search 39 live stations..."
                        className="w-full rounded-xl border-2 border-[#11131C] bg-[#F4F6FC] py-2 pl-9 pr-8 text-xs font-bold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:border-[#07090E] dark:bg-[#0F1320] dark:text-[#F1F4FF]"
                      />
                      {radioSearch && (
                        <button
                          type="button"
                          onClick={() => setRadioSearch('')}
                          aria-label="Clear station search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#11131C] dark:hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {categoryOrder
                        .filter((cat) => (counts[cat] || 0) > 0)
                        .map((cat) => {
                          const active = radioCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setRadioCategory(cat)}
                              className={`ink-btn rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                                active
                                  ? 'bg-[#FDE047] text-[#11131C]'
                                  : 'bg-[#F4F6FC] text-[#4B5270] hover:bg-[#E2E8F0] dark:bg-[#0F1320] dark:text-[#C7D2FE] dark:hover:bg-[#1E2438]'
                              }`}
                            >
                              {cat} ({counts[cat] || 0})
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </div>

                {filtered.length === 0 ? (
                  <div className="ink-card rounded-2xl bg-white py-12 text-center dark:bg-[#171B2A]">
                    <Radio className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
                    <p className="text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                      No live stations matched your filter.
                    </p>
                  </div>
                ) : (
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((station) => {
                      const stationIndex = RADIO_DECK_TRACKS.findIndex(
                        (s) => s.id === station.id
                      );
                      const isActive = snap.currentTrack?.id === station.id;
                      const isStationLoading = isActive && snap.isLoading;
                      const isPlaying = isActive && snap.isPlaying && !snap.isLoading;
                      return (
                        <button
                          key={station.id}
                          type="button"
                          onClick={() => {
                            if (isActive && (snap.isPlaying || snap.isLoading)) {
                              musicDeckEngine.pause();
                            } else if (isActive) {
                              musicDeckEngine.togglePlay();
                            } else {
                              musicDeckEngine.playTrack(station, RADIO_DECK_TRACKS);
                            }
                          }}
                          className={`ink-card flex flex-col justify-between rounded-2xl bg-gradient-to-br ${RADIO_GRADIENTS[(stationIndex >= 0 ? stationIndex : 0) % RADIO_GRADIENTS.length]} p-5 text-left text-white transition-transform hover:-translate-y-0.5`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Radio className="h-7 w-7 text-white" />
                            <div className="flex items-center gap-2">
                              {onShareTrackToDm && (
                                <span
                                  role="button"
                                  tabIndex={0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShareTrack(station);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setShareTrack(station);
                                    }
                                  }}
                                  title="Share radio to DM"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white/90 text-[#11131C] hover:bg-[#FDE047]"
                                >
                                  <Send className="h-3.5 w-3.5" />
                                </span>
                              )}
                              <span className="font-mono text-[11px] font-extrabold tracking-wide text-white/90">
                                {isStationLoading
                                  ? 'LOADING...'
                                  : isPlaying
                                    ? 'PLAYING'
                                    : '24/7 LIVE'}
                              </span>
                            </div>
                          </div>
                          <div className="mt-6 flex items-end justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate font-display text-xl font-extrabold">
                                {station.title}
                              </h3>
                              <p className="truncate text-xs font-semibold text-white/85">
                                {station.artist}
                              </p>
                            </div>
                            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                              {isStationLoading && (
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -inset-[5px] animate-spin rounded-full border-[3px] border-white/30 border-t-[#FDE047] border-r-white shadow-[0_0_12px_rgba(253,224,71,0.55)]"
                                />
                              )}
                              <span className="relative flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                                {isStationLoading ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : isPlaying ? (
                                  <Pause className="h-4 w-4 fill-current" />
                                ) : (
                                  <Play className="h-4 w-4 fill-current" />
                                )}
                              </span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </section>
                )}
              </div>
            );
          })()}

          {/* LIKED SONGS TAB */}
          {tab === 'liked' && (
            <section className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Liked Songs
                </h3>
                {snap.likedTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      musicDeckEngine.playTrack(
                        snap.likedTracks[0],
                        snap.likedTracks
                      )
                    }
                    className="ink-btn flex items-center gap-1.5 rounded-lg bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Play all</span>
                  </button>
                )}
              </div>
              {snap.likedTracks.length === 0 ? (
                <div className="py-10 text-center">
                  <Heart className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
                  <p className="text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                    Tap the heart icon on any song to save it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {snap.likedTracks.map((track, idx) =>
                    renderTrackRow(track, idx, snap.likedTracks, {
                      showIndex: true,
                    })
                  )}
                </div>
              )}
            </section>
          )}

          {/* PLAYLISTS TAB */}
          {tab === 'playlists' && (
            <section className="space-y-4">
              {showCreatePlaylist && (
                <form
                  onSubmit={handleCreatePlaylist}
                  className="ink-card flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 dark:bg-[#171B2A]"
                >
                  <div className="min-w-[200px] flex-1">
                    <label className="mb-1 block text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      Playlist name
                    </label>
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder="Late Night Coding"
                      maxLength={42}
                      required
                      className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-[#F5F6FF] px-3 text-sm font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#111524] dark:text-[#F1F4FF]"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      Cover color
                    </span>
                    <div className="flex items-center gap-1.5">
                      {PLAYLIST_ACCENTS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setNewPlaylistAccent(hex)}
                          aria-label={`Select color ${hex}`}
                          style={{ backgroundColor: hex }}
                          className={`h-7 w-7 rounded-lg border-2 transition-transform ${
                            newPlaylistAccent === hex
                              ? 'scale-110 border-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-white'
                              : 'border-[#11131C]/40'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreatePlaylist(false)}
                      className="ink-btn h-10 rounded-lg bg-[#ECEEFF] px-3 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="ink-btn h-10 rounded-lg bg-[#48E58B] px-4 text-xs font-extrabold text-[#11131C]"
                    >
                      Create
                    </button>
                  </div>
                </form>
              )}

              {snap.playlists.length === 0 ? (
                <div className="ink-card rounded-2xl bg-white p-10 text-center dark:bg-[#171B2A]">
                  <ListMusic className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
                  <p className="text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                    Build your own cartoon mixtape playlists.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCreatePlaylist(true)}
                    className="ink-btn mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create first playlist</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
                  <div className="space-y-2">
                    {snap.playlists.map((pl) => {
                      const active = selectedPlaylist?.id === pl.id;
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => setSelectedPlaylistId(pl.id)}
                          className={`flex w-full items-center gap-3 rounded-xl border-2 p-2.5 text-left transition-all ${
                            active
                              ? 'border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#FDE047] dark:bg-[#1E2336]'
                              : 'border-transparent bg-white/60 hover:border-[#11131C]/20 dark:bg-[#171B2A]'
                          }`}
                        >
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-[#11131C] text-white"
                            style={{ backgroundColor: pl.accent }}
                          >
                            <Music2 className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                              {pl.name}
                            </span>
                            <span className="block font-mono text-[11px] font-bold text-[#4B5270] tabular-nums dark:text-[#8E98C2]">
                              {pl.tracks.length} tracks
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedPlaylist && (
                    <div className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#11131C] text-white"
                            style={{ backgroundColor: selectedPlaylist.accent }}
                          >
                            <ListMusic className="h-5 w-5" />
                          </span>
                          <div>
                            <h3 className="font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                              {selectedPlaylist.name}
                            </h3>
                            <p className="font-mono text-xs font-bold text-[#4B5270] tabular-nums dark:text-[#8E98C2]">
                              {selectedPlaylist.tracks.length} songs saved
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {selectedPlaylist.tracks.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                musicDeckEngine.playTrack(
                                  selectedPlaylist.tracks[0],
                                  selectedPlaylist.tracks
                                )
                              }
                              className="ink-btn flex items-center gap-1.5 rounded-lg bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              <span>Play</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              musicDeckEngine.deletePlaylist(selectedPlaylist.id)
                            }
                            aria-label="Delete playlist"
                            className="ink-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {selectedPlaylist.tracks.length === 0 ? (
                        <p className="py-8 text-center text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                          Use the + icon next to any song in Discover to add it here.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {selectedPlaylist.tracks.map((track, idx) =>
                            renderTrackRow(track, idx, selectedPlaylist.tracks, {
                              showIndex: true,
                              onRemove: () =>
                                musicDeckEngine.toggleTrackInPlaylist(
                                  selectedPlaylist.id,
                                  track
                                ),
                            })
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* QUEUE TAB */}
          {tab === 'queue' && (
            <section className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Up Next Queue
                </h3>
                {snap.queue.length > 1 && (
                  <button
                    type="button"
                    onClick={() => musicDeckEngine.clearQueue()}
                    className="text-xs font-bold text-[#DC2626] hover:underline dark:text-[#FDA4AF]"
                  >
                    Clear queue
                  </button>
                )}
              </div>
              {snap.queue.length === 0 ? (
                <p className="py-10 text-center text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                  Queue is empty. Play a song from Discover or Live Radio.
                </p>
              ) : (
                <div className="space-y-1">
                  {snap.queue.map((track, idx) =>
                    renderTrackRow(track, idx, snap.queue, {
                      showIndex: true,
                      onRemove:
                        snap.currentTrack?.id === track.id
                          ? undefined
                          : () => musicDeckEngine.removeFromQueue(track.id),
                    })
                  )}
                </div>
              )}
            </section>
          )}

          {/* PLAY MUSIC WITH OTHERS TAB */}
          {tab === 'together' && (
            <MusicTogetherPanel
              selfUid={selfUid}
              userDisplayName={userDisplayName}
              members={members}
              friendPeerUids={friendPeerUids}
              snap={snap}
              availableTracks={(() => {
                const seen = new Set<string>();
                const out: MusicTrack[] = [];
                const push = (list?: MusicTrack[]) => {
                  if (!list) return;
                  for (const t of list) {
                    if (!t || seen.has(t.id)) continue;
                    seen.add(t.id);
                    out.push(t);
                  }
                };
                push(snap.currentTrack ? [snap.currentTrack] : []);
                push(searchTracks);
                push(homeData?.trendingTracks);
                push(extraTrending);
                push(dailyData?.tracks);
                push(snap.queue);
                push(snap.likedTracks);
                push(RADIO_DECK_TRACKS);
                return out;
              })()}
              initialInviteCode={musicPartyInviteCode}
              onClearInviteCode={() => {
                setMusicPartyInviteCode(null);
                clearInviteCodeFromUrl('music');
              }}
              onRoomPresenceChange={(active, count) =>
                setPartyStatus({ active, count })
              }
              onShareTrackToDm={onShareTrackToDm}
              onOpenDm={onOpenDm}
            />
          )}
        </div>
      </div>

      {/* Persistent Docked Bottom Control Bar */}
      <footer className="relative z-20 flex w-full min-w-0 shrink-0 flex-wrap items-center justify-between gap-2 overflow-hidden border-t-2 border-[#11131C] bg-[#ECEEFF] px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-[#2C3352] dark:bg-[#171B2A] sm:gap-3 sm:px-4 sm:py-2.5">
        <div className="order-1 flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <TrackArt track={displayTrack} sizeClass="h-9 w-9 sm:h-10 sm:w-10" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              {displayTrack.title}
            </p>
            <p className="truncate text-[11px] font-medium text-[#4B5270] dark:text-[#9CA6D1]">
              {displayTrack.artist}
            </p>
          </div>
          <button
            type="button"
            onClick={() => musicDeckEngine.toggleLike(displayTrack)}
            aria-label="Toggle favorite"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              likedIdSet.has(displayTrack.id)
                ? 'text-[#EC4899]'
                : 'text-[#64748B] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-white'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${
                likedIdSet.has(displayTrack.id) ? 'fill-current' : ''
              }`}
            />
          </button>
          {onShareTrackToDm && (
            <button
              type="button"
              onClick={() => setShareTrack(displayTrack)}
              aria-label="Share current track to DM"
              title="Share to DM"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-white hover:text-[#4B55F6] dark:text-[#8E98C2] dark:hover:bg-[#242A42] dark:hover:text-[#FDE047] sm:flex"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="order-3 flex w-full min-w-0 flex-col items-center gap-1.5 lg:order-2 lg:w-auto lg:max-w-md lg:flex-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => musicDeckEngine.prev()}
              aria-label="Previous"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#11131C] hover:bg-white dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!snap.currentTrack) {
                  musicDeckEngine.playTrack(
                    displayTrack,
                    isBrowseFiltered ? searchTracks : allHomeTracks
                  );
                } else {
                  musicDeckEngine.togglePlay();
                }
              }}
              aria-label={
                snap.isLoading
                  ? 'Loading'
                  : snap.isPlaying
                    ? 'Pause'
                    : 'Play'
              }
              className="relative flex h-9 w-9 items-center justify-center"
            >
              {snap.isLoading && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-[4px] animate-spin rounded-full border-[2.5px] border-[#48E58B]/25 border-t-[#11131C] border-r-[#48E58B] dark:border-t-[#FDE047]"
                />
              )}
              <span className="ink-btn relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#48E58B] text-[#11131C]">
                {snap.isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : snap.isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current" />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => musicDeckEngine.next()}
              aria-label="Next"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#11131C] hover:bg-white dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          {displayTrack.isLive && isCurrentActive ? (
            <div className="flex w-full max-w-sm items-center justify-between text-[10px] font-extrabold text-[#16A34A] dark:text-[#48E58B]">
              <span>Live broadcast</span>
              <span className="font-mono">LIVE</span>
            </div>
          ) : (
            <div className="flex w-full max-w-sm items-center gap-2">
              <span className="w-8 shrink-0 text-right font-mono text-[10px] font-bold text-[#4B5270] tabular-nums dark:text-[#9CA6D1]">
                {isCurrentActive ? formatTrackTime(snap.currentTime) : '0:00'}
              </span>
              <div className="relative flex h-4 flex-1 items-center">
                <div className="h-2 w-full overflow-hidden rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/20 dark:border-[#07090E] dark:bg-[#11131C]/70">
                  <div
                    className="h-full bg-gradient-to-r from-[#48E58B] to-[#FDE047]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, snap.duration || displayTrack.durationSec || 1)}
                  step={0.5}
                  value={
                    isCurrentActive
                      ? Math.min(
                          snap.currentTime,
                          snap.duration || displayTrack.durationSec || 1
                        )
                      : 0
                  }
                  disabled={!isCurrentActive}
                  onChange={(e) => musicDeckEngine.seek(Number(e.target.value))}
                  aria-label="Seek track position"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                />
              </div>
              <span className="w-8 shrink-0 font-mono text-[10px] font-bold text-[#4B5270] tabular-nums dark:text-[#9CA6D1]">
                {formatTrackTime(
                  isCurrentActive
                    ? snap.duration || displayTrack.durationSec
                    : displayTrack.durationSec
                )}
              </span>
            </div>
          )}
        </div>

        <div className="order-2 hidden min-w-[140px] flex-1 items-center justify-end gap-2 xl:order-3 xl:flex">
          {onToggleMiniPlayer && (
            <button
              type="button"
              onClick={onToggleMiniPlayer}
              aria-pressed={isMiniPlayerEnabled}
              aria-label={
                isMiniPlayerEnabled
                  ? 'Floating mini-player shortcut enabled'
                  : 'Enable floating mini-player shortcut'
              }
              title={
                isMiniPlayerEnabled
                  ? 'Floating Shortcut: ON (shown in other tabs)'
                  : 'Floating Shortcut: OFF (click to enable)'
              }
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
                isMiniPlayerEnabled
                  ? 'border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:-translate-y-[1px] hover:bg-[#5CF29B] active:translate-y-[1px] active:shadow-none dark:border-[#07090E]'
                  : 'border-2 border-transparent text-[#4B5270] hover:bg-white hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:bg-[#242A42] dark:hover:text-white'
              }`}
            >
              <PictureInPicture2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('queue')}
            aria-label="Show queue"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5270] hover:bg-white hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:bg-[#242A42] dark:hover:text-white"
          >
            <ListMusic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => musicDeckEngine.toggleMute()}
            aria-label={snap.isMuted ? 'Unmute' : 'Mute'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#4B5270] hover:bg-white hover:text-[#11131C] dark:text-[#9CA6D1] dark:hover:bg-[#242A42] dark:hover:text-white"
          >
            {snap.isMuted || snap.volume === 0 ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={snap.isMuted ? 0 : snap.volume}
            onChange={(e) => musicDeckEngine.setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="studio-slider w-24"
          />
        </div>
      </footer>

      {shareTrack && onShareTrackToDm && (
        <ShareMusicModal
          track={shareTrack}
          members={members}
          friendPeerUids={friendPeerUids}
          selfUid={selfUid}
          onSendToDm={onShareTrackToDm}
          onOpenDm={onOpenDm}
          onClose={() => setShareTrack(null)}
        />
      )}
    </div>
  );
};
