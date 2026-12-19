import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  ListPlus,
  Loader2,
  Menu,
  Music2,
  PanelRight,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  MusicDeckSnapshot,
  MusicTrack,
  PLAYLIST_ACCENTS,
  RADIO_DECK_TRACKS,
  fetchMusicCatalog,
  formatTrackTime,
  musicDeckEngine,
} from '../lib/musicDeckEngine';

interface MusicPlayerViewProps {
  onOpenMobileSidebar?: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
}

type DeckTab = 'discover' | 'radio' | 'liked' | 'playlists' | 'queue';

const GENRE_FILTERS = [
  'All',
  'Electronic',
  'Hip-Hop/Rap',
  'Pop',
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

function TrackArt({
  track,
  sizeClass = 'h-11 w-11',
}: {
  track: MusicTrack;
  sizeClass?: string;
}) {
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

  const gradIdx =
    Math.abs(
      track.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % RADIO_GRADIENTS.length;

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
    <div
      className="flex h-6 items-end gap-1"
      aria-hidden="true"
    >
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
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
}) => {
  const [snap, setSnap] = useState<MusicDeckSnapshot>(() =>
    musicDeckEngine.getSnapshot()
  );
  const [tab, setTab] = useState<DeckTab>('discover');
  const [genre, setGenre] = useState<string>('All');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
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

  const requestSeqRef = useRef(0);

  useEffect(() => {
    return musicDeckEngine.subscribe(setSnap);
  }, []);

  useEffect(() => {
    setTurntableArtFailed(false);
  }, [snap.currentTrack?.artworkUrl]);

  // Close playlist menu on outside click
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

  const loadCatalog = async (nextGenre: string, nextQuery: string) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setFetchError(null);
    try {
      const result = await fetchMusicCatalog({
        mode: nextQuery.trim() ? 'search' : 'trending',
        genre: nextGenre,
        query: nextQuery.trim(),
        limit: 24,
      });
      if (seq !== requestSeqRef.current) return;
      setTracks(result);
      if (result.length === 0) {
        setFetchError(
          nextQuery.trim()
            ? 'No songs matched your search. Try another artist or mood.'
            : 'Could not load trending tracks right now.'
        );
      }
    } catch {
      if (seq !== requestSeqRef.current) return;
      setFetchError('Unable to reach music catalog. Check your connection.');
      setTracks([]);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void loadCatalog(genre, activeQuery);
  }, [genre, activeQuery]);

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

  const displayTrack = snap.currentTrack ?? tracks[0] ?? RADIO_DECK_TRACKS[0];
  const isCurrentActive = Boolean(snap.currentTrack);
  const progressPct =
    snap.currentTrack && !snap.currentTrack.isLive && snap.duration > 0
      ? Math.min(100, Math.max(0, (snap.currentTime / snap.duration) * 100))
      : 0;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTab('discover');
    setActiveQuery(searchInput.trim());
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
    options?: { onRemove?: () => void }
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
            ? 'border-[#11131C] bg-[#FDE047]/35 shadow-[2px_2px_0px_#11131C] dark:border-[#FDE047] dark:bg-[#2A2616] dark:shadow-[2px_2px_0px_#06070C]'
            : 'border-transparent hover:border-[#11131C]/20 hover:bg-[#ECEEFF] dark:hover:border-[#353D5E] dark:hover:bg-[#1E2336]'
        }`}
      >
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
              <Play className="h-4 w-4 translate-x-0.5 fill-current" />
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

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#F5F6FF] dark:bg-[#131622]">
      {/* Top Workspace Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b-2 border-[#11131C] bg-[#ECEEFF] px-4 dark:border-[#2C3352] dark:bg-[#171B2A]">
        <div className="flex min-w-0 items-center gap-2.5">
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
          <h1 className="truncate font-display text-lg font-extrabold text-[#11131C] whitespace-nowrap dark:text-[#F1F4FF]">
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
              placeholder="Search songs, artists, or moods..."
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
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Mobile Search */}
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 sm:hidden">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search songs or artists..."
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

          {/* Signature Focal Anchor: Cartoon Vinyl Turntable Hero Deck */}
          <section className="ink-card relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#23265A] via-[#312D73] to-[#4B55F6] p-5 text-white sm:p-6">
            <div className="flex flex-col items-center gap-6 md:flex-row md:items-center md:gap-8">
              {/* Spinning Vinyl Turntable */}
              <div className="relative flex h-44 w-44 shrink-0 items-center justify-center sm:h-48 sm:w-48">
                {/* Turntable platter shadow */}
                <div className="absolute inset-1 rounded-full bg-[#090B14]/45" />
                {/* Rotating LP Record */}
                <div
                  className={`relative flex h-40 w-40 items-center justify-center rounded-full border-[3px] border-[#11131C] bg-[#141621] shadow-[0_6px_0_#11131C] vosk-spin-vinyl sm:h-44 sm:w-44 ${
                    snap.isPlaying ? '' : 'vosk-vinyl-paused'
                  }`}
                >
                  {/* Record Grooves */}
                  <div className="absolute inset-3 rounded-full border border-white/10" />
                  <div className="absolute inset-6 rounded-full border border-white/10" />
                  <div className="absolute inset-9 rounded-full border border-white/10" />
                  {/* Sheen stripe */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-white/12 to-transparent"
                  />
                  {/* Center Album Art Label */}
                  <div className="relative z-10 h-16 w-16 overflow-hidden rounded-full border-[3px] border-[#FDE047] bg-[#4B55F6] sm:h-[74px] sm:w-[74px]">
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
                        <Music2 className="h-7 w-7" />
                      </div>
                    )}
                    <div className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#11131C] bg-white" />
                  </div>
                </div>

                {/* Hinged Cartoon Tonearm */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-1 top-2 h-24 w-10 origin-[26px_14px] transition-transform duration-300 ${
                    snap.isPlaying ? 'rotate-[24deg]' : '-rotate-[14deg]'
                  }`}
                >
                  <div className="absolute right-1.5 top-0 h-7 w-7 rounded-full border-2 border-[#11131C] bg-[#FDE047] shadow-[1px_1px_0px_#11131C]" />
                  <div className="absolute right-[17px] top-6 h-16 w-1.5 rounded-full border border-[#11131C] bg-[#E2E8F0]" />
                  <div className="absolute right-[14px] bottom-0 h-4 w-3 rounded-sm border-2 border-[#11131C] bg-[#FF6B9E]" />
                </div>
              </div>

              {/* Track Info & Arcade Transport Controls */}
              <div className="flex min-w-0 flex-1 flex-col items-center text-center md:items-start md:text-left">
                <div className="mb-2 flex flex-wrap items-center justify-center gap-3 md:justify-start">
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

                <h2 className="max-w-xl text-balance font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                  {displayTrack.title}
                </h2>
                <p className="mt-1 text-sm font-semibold text-white/80">
                  <span>{displayTrack.artist}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{displayTrack.genre}</span>
                </p>

                {snap.error && (
                  <p className="mt-2 rounded-lg border-2 border-[#11131C] bg-[#FEE2E2] px-3 py-1.5 text-xs font-extrabold text-[#991B1B]">
                    {snap.error}
                  </p>
                )}

                {/* Progress / Seek Bar */}
                <div className="mt-5 w-full max-w-xl">
                  {displayTrack.isLive && isCurrentActive ? (
                    <div className="flex items-center justify-between text-xs font-bold text-[#48E58B]">
                      <span>Streaming live broadcast</span>
                      <span className="font-mono">LIVE</span>
                    </div>
                  ) : (
                    <>
                      <div className="relative flex h-5 items-center">
                        <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#11131C] bg-[#11131C]/50">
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
                          value={isCurrentActive ? Math.min(snap.currentTime, snap.duration || displayTrack.durationSec || 1) : 0}
                          disabled={!isCurrentActive}
                          onChange={(e) => musicDeckEngine.seek(Number(e.target.value))}
                          aria-label="Seek track position"
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[11px] font-bold text-white/80 tabular-nums">
                        <span>{isCurrentActive ? formatTrackTime(snap.currentTime) : '0:00'}</span>
                        <span>
                          {formatTrackTime(
                            isCurrentActive
                              ? snap.duration || displayTrack.durationSec
                              : displayTrack.durationSec
                          )}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Transport Buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
                  <button
                    type="button"
                    onClick={() => musicDeckEngine.toggleShuffle()}
                    aria-label="Toggle shuffle"
                    title="Shuffle"
                    className={`ink-btn flex h-10 w-10 items-center justify-center rounded-xl ${
                      snap.shuffle
                        ? 'bg-[#FDE047] text-[#11131C]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <Shuffle className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => musicDeckEngine.prev()}
                    aria-label="Previous track"
                    className="ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                  >
                    <SkipBack className="h-4 w-4 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!snap.currentTrack) {
                        musicDeckEngine.playTrack(
                          displayTrack,
                          tracks.length > 0 ? tracks : RADIO_DECK_TRACKS
                        );
                      } else {
                        musicDeckEngine.togglePlay();
                      }
                    }}
                    aria-label={snap.isPlaying ? 'Pause' : 'Play'}
                    className="ink-btn flex h-12 items-center gap-2 rounded-xl bg-[#48E58B] px-6 text-sm font-extrabold text-[#11131C] whitespace-nowrap"
                  >
                    {snap.isLoading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : snap.isPlaying ? (
                      <Pause className="h-5 w-5 fill-current" />
                    ) : (
                      <Play className="h-5 w-5 fill-current" />
                    )}
                    <span>{snap.isPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => musicDeckEngine.next()}
                    aria-label="Next track"
                    className="ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                  >
                    <SkipForward className="h-4 w-4 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={() => musicDeckEngine.cycleRepeat()}
                    aria-label="Cycle repeat mode"
                    title={`Repeat: ${snap.repeat}`}
                    className={`ink-btn flex h-10 w-10 items-center justify-center rounded-xl ${
                      snap.repeat !== 'off'
                        ? 'bg-[#FF6B9E] text-white'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {snap.repeat === 'one' ? (
                      <Repeat1 className="h-4 w-4" />
                    ) : (
                      <Repeat className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => musicDeckEngine.toggleLike(displayTrack)}
                    aria-label="Like current track"
                    className={`ink-btn flex h-10 w-10 items-center justify-center rounded-xl ${
                      likedIdSet.has(displayTrack.id)
                        ? 'bg-[#FF6B9E] text-white'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        likedIdSet.has(displayTrack.id) ? 'fill-current' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white p-1 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#191D30] dark:shadow-[2px_2px_0px_#06070C]">
              {(
                [
                  { id: 'discover', label: 'Discover' },
                  { id: 'radio', label: 'Live Radio' },
                  { id: 'liked', label: `Liked (${snap.likedTracks.length})` },
                  { id: 'playlists', label: `Playlists (${snap.playlists.length})` },
                  { id: 'queue', label: `Queue (${snap.queue.length})` },
                ] as Array<{ id: DeckTab; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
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
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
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

              <div className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {activeQuery
                      ? `Search results for "${activeQuery}"`
                      : genre === 'All'
                      ? 'Trending Full Tracks'
                      : `${genre} Tracks`}
                  </h3>
                  {activeQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuery('');
                        setSearchInput('');
                      }}
                      className="text-xs font-bold text-[#4B55F6] hover:underline dark:text-[#A5AEFF]"
                    >
                      Reset search
                    </button>
                  )}
                </div>

                {loading ? (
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
                ) : fetchError && tracks.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                      {fetchError}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadCatalog(genre, activeQuery)}
                      className="ink-btn mt-4 rounded-lg bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                    >
                      Try again
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {tracks.map((track, idx) =>
                      renderTrackRow(track, idx, tracks)
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* LIVE RADIO TAB */}
          {tab === 'radio' && (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {RADIO_DECK_TRACKS.map((station, idx) => {
                const isActive = snap.currentTrack?.id === station.id;
                const isPlaying = isActive && snap.isPlaying;
                return (
                  <button
                    key={station.id}
                    type="button"
                    onClick={() =>
                      musicDeckEngine.playTrack(station, RADIO_DECK_TRACKS)
                    }
                    className={`ink-card flex flex-col justify-between rounded-2xl bg-gradient-to-br ${RADIO_GRADIENTS[idx % RADIO_GRADIENTS.length]} p-5 text-left text-white transition-transform hover:-translate-y-0.5`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Radio className="h-7 w-7 text-white" />
                      <span className="font-mono text-[11px] font-extrabold tracking-wide text-white/90">
                        {isPlaying ? 'PLAYING' : '24/7 LIVE'}
                      </span>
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
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                        {isPlaying ? (
                          <Pause className="h-4 w-4 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </section>
          )}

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
                    renderTrackRow(track, idx, snap.likedTracks)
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
        </div>
      </div>

      {/* Persistent Docked Bottom Control Bar */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t-2 border-[#11131C] bg-[#ECEEFF] px-4 py-2.5 dark:border-[#2C3352] dark:bg-[#171B2A]">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <TrackArt track={displayTrack} sizeClass="h-10 w-10" />
          <div className="min-w-0">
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
            className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex ${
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
        </div>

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
                  tracks.length > 0 ? tracks : RADIO_DECK_TRACKS
                );
              } else {
                musicDeckEngine.togglePlay();
              }
            }}
            aria-label={snap.isPlaying ? 'Pause' : 'Play'}
            className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#48E58B] text-[#11131C]"
          >
            {snap.isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5 fill-current" />
            )}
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

        <div className="hidden min-w-[140px] flex-1 items-center justify-end gap-2 sm:flex">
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
    </div>
  );
};
