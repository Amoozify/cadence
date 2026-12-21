import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Heart,
  Info,
  Menu,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Swords,
  Trophy,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { GamesIcon } from './GamesIcon';
import { GameCoverArt } from './GameCoverArt';
import { GamePlayModal } from './GamePlayModal';
import { GameTrailerCanvas } from './GameTrailerCanvas';
import { StrikeZoneModal } from './StrikeZoneModal';
import { DustdownModal } from './DustdownModal';
import { normalizeRoomCode } from '../lib/strikeZoneConfig';
import { normalizeDustdownRoomCode } from '../lib/dustdownConfig';
import {
  ARCADE_GAMES,
  ArcadeGameItem,
  ArcadeProgressState,
  GameCategoryId,
  getArcadeRankProgress,
  loadArcadeProgress,
  saveArcadeProgress,
} from '../lib/gamesCatalog';

interface GamesViewProps {
  selfMember: MemberPresence;
  members?: MemberPresence[];
  friendPeerUids?: string[];
  onInviteFriendToGame?: (
    peerUid: string,
    game: ArcadeGameItem,
    roomCode?: string
  ) => void;
  onOpenProfileSettings: () => void;
  onOpenMobileSidebar: () => void;
}

type SortMode = 'featured' | 'online' | 'az';

const CATEGORY_TABS: { id: GameCategoryId; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'shooters', label: 'Shooters' },
  { id: 'board', label: 'Chess & Board' },
  { id: 'arcade', label: 'Action Arcade' },
  { id: 'favorites', label: 'Favorites' },
];

export const GamesView: React.FC<GamesViewProps> = ({
  selfMember,
  members = [],
  friendPeerUids = [],
  onInviteFriendToGame,
  onOpenProfileSettings,
  onOpenMobileSidebar,
}) => {
  const [progress, setProgress] = useState<ArcadeProgressState>(() =>
    loadArcadeProgress(selfMember.uid)
  );
  const [category, setCategory] = useState<GameCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [promoIndex, setPromoIndex] = useState(0);
  const [showAllShooters, setShowAllShooters] = useState(false);
  const [showAllBoard, setShowAllBoard] = useState(false);
  const [activeGame, setActiveGame] = useState<ArcadeGameItem | null>(null);
  const [joinRoomCode, setJoinRoomCode] = useState('');
  const [initialLobbyCode, setInitialLobbyCode] = useState<string | undefined>(undefined);
  const [selectedGame, setSelectedGame] = useState<ArcadeGameItem | null>(null);
  const [isTrailerPaused, setIsTrailerPaused] = useState(false);
  const [isTrailerMuted, setIsTrailerMuted] = useState(true);
  const [infoGame, setInfoGame] = useState<ArcadeGameItem | null>(null);
  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [challengeGameId, setChallengeGameId] = useState<ArcadeGameItem['id']>('astro');
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [copiedGameLink, setCopiedGameLink] = useState(false);
  const [isPromoHovered, setIsPromoHovered] = useState(false);

  const shootersRowRef = useRef<HTMLDivElement | null>(null);
  const boardRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isPromoHovered) return;
    const timer = window.setInterval(() => {
      setPromoIndex((i) => i + 1);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPromoHovered]);

  const friendsList = useMemo(() => {
    const set = new Set(friendPeerUids);
    return members.filter((m) => m.uid !== selfMember.uid && set.has(m.uid));
  }, [friendPeerUids, members, selfMember.uid]);

  const updateProgress = (
    updater: (prev: ArcadeProgressState) => ArcadeProgressState
  ) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveArcadeProgress(selfMember.uid, next);
      return next;
    });
  };

  const featuredGames = useMemo(
    () => ARCADE_GAMES.filter((g) => g.featured),
    []
  );
  const activePromoGame =
    featuredGames[promoIndex % Math.max(1, featuredGames.length)] ?? ARCADE_GAMES[0];

  const rankInfo = useMemo(() => getArcadeRankProgress(progress.xp), [progress.xp]);

  const handleToggleFavorite = (gameId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    updateProgress((prev) => {
      const exists = prev.favorites.includes(gameId);
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((id) => id !== gameId)
          : [...prev.favorites, gameId],
      };
    });
  };

  const handleLaunchRandom = () => {
    const pick = ARCADE_GAMES[Math.floor(Math.random() * ARCADE_GAMES.length)];
    if (pick) setActiveGame(pick);
  };

  const shootersList = useMemo(
    () => ARCADE_GAMES.filter((g) => g.section === 'shooters'),
    []
  );
  const boardList = useMemo(
    () => ARCADE_GAMES.filter((g) => g.section === 'board'),
    []
  );

  const isFilteredView =
    category !== 'all' || searchQuery.trim().length > 0 || sortMode !== 'featured';

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = ARCADE_GAMES.filter((game) => {
      if (category === 'favorites' && !progress.favorites.includes(game.id)) {
        return false;
      }
      if (
        category !== 'all' &&
        category !== 'favorites' &&
        game.category !== category &&
        !(category === 'shooters' && game.section === 'shooters') &&
        !(category === 'board' && game.section === 'board')
      ) {
        return false;
      }
      if (q) {
        return (
          game.title.toLowerCase().includes(q) ||
          game.modeTag.toLowerCase().includes(q) ||
          game.tagline.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortMode === 'online') {
      return [...list].sort((a, b) => b.playersOnline - a.playersOnline);
    }
    if (sortMode === 'az') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [category, progress.favorites, searchQuery, sortMode]);

  const scrollRow = (
    ref: React.RefObject<HTMLDivElement | null>,
    dir: -1 | 1
  ) => {
    if (!ref.current) return;
    ref.current.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  const renderGameCard = (game: ArcadeGameItem, compactWidth = false) => {
    const isFav = progress.favorites.includes(game.id);
    return (
      <div
        key={game.id}
        className={`group flex flex-col ${
          compactWidth ? 'w-[146px] shrink-0 sm:w-[168px]' : 'w-full'
        }`}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            setIsTrailerPaused(false);
            setSelectedGame(game);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsTrailerPaused(false);
              setSelectedGame(game);
            }
          }}
          aria-label={`Open ${game.title} details`}
          className="relative cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
        >
          <GameCoverArt game={game} />

          {/* Hover Play Pill */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#FDE047] px-3 py-1.5 font-display text-xs font-black text-[#11131C] shadow-[2px_2px_0px_#11131C]">
              <Play className="h-3.5 w-3.5 fill-current" />
              Play
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => handleToggleFavorite(game.id, e)}
            aria-label={
              isFav
                ? `Remove ${game.title} from favorites`
                : `Add ${game.title} to favorites`
            }
            className={`absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#11131C] transition-all ${
              isFav
                ? 'bg-[#F43F5E] text-white opacity-100 shadow-[2px_2px_0px_#11131C]'
                : 'bg-white/90 text-[#11131C] opacity-0 shadow-[2px_2px_0px_#11131C] group-hover:opacity-100'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Metadata Row Below Card */}
        <div className="mt-2 flex items-start justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                setIsTrailerPaused(false);
                setSelectedGame(game);
              }}
              className="block w-full truncate text-left font-display text-sm font-extrabold text-[#11131C] hover:text-[#4B55F6] dark:text-[#F1F4FF] dark:hover:text-[#FDE047]"
            >
              {game.title}
            </button>
            <p className="truncate text-[11px] font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
              {game.modeTag} · {game.playersOnline} online
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInfoGame(game)}
            aria-label={`About ${game.title}`}
            title={`About ${game.title}`}
            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[#5E6684] transition-colors hover:bg-[#11131C]/10 hover:text-[#11131C] dark:text-[#9CA6C9] dark:hover:bg-white/10 dark:hover:text-white"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const handleCopyGameInvite = (game: ArcadeGameItem) => {
    const shareText = `Play ${game.title} with me on Voskchat Arcade!`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setCopiedGameLink(true);
    window.setTimeout(() => setCopiedGameLink(false), 2000);
  };

  const openSendGameModal = (game: ArcadeGameItem) => {
    setChallengeGameId(game.id);
    setInvitedUids([]);
    setCopiedGameLink(false);
    setChallengeModalOpen(true);
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#DCE0FF] text-[#11131C] dark:bg-[#0F111A] dark:text-[#F1F4FF]">
      {selectedGame ? (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#090B12] text-white">
          <section className="relative flex min-h-full w-full flex-1 flex-col justify-between overflow-hidden">
            {/* Live Animated Video-Like Gameplay Backdrop */}
            <GameTrailerCanvas
              gameId={selectedGame.id}
              paused={isTrailerPaused || Boolean(activeGame)}
            />

            {/* Edge Vignettes for Crisp Readability */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(9,11,18,0.72)_0%,rgba(9,11,18,0.38)_36%,rgba(9,11,18,0.12)_65%,rgba(9,11,18,0.36)_100%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(9,11,18,0.88)_0%,rgba(9,11,18,0.22)_32%,transparent_58%)]"
            />

            {/* Top Bar Controls (Back + Auto Trailer Controls) */}
            <div className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-6">
              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                className="ink-btn inline-flex items-center gap-2 rounded-xl bg-white/95 px-3.5 py-2 font-display text-xs font-black text-[#11131C] hover:bg-[#FDE047]"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2.75]" />
                <span>Back</span>
              </button>

              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#111524]/85 px-2.5 py-1.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#48E58B] backdrop-blur-md sm:inline-flex">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isTrailerPaused ? 'bg-[#FDE047]' : 'animate-pulse bg-[#48E58B]'
                    }`}
                  />
                  {isTrailerPaused ? 'Trailer Paused' : 'Auto Trailer'}
                </span>

                <button
                  type="button"
                  onClick={() => setIsTrailerPaused((v) => !v)}
                  title={isTrailerPaused ? 'Resume Background Trailer' : 'Pause Background Trailer'}
                  aria-label={isTrailerPaused ? 'Resume Background Trailer' : 'Pause Background Trailer'}
                  className="ink-btn flex h-9 w-9 items-center justify-center rounded-full bg-[#111524]/85 text-white backdrop-blur-md hover:bg-[#FDE047] hover:text-[#11131C]"
                >
                  {isTrailerPaused ? (
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  ) : (
                    <Pause className="h-4 w-4 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !isTrailerMuted;
                    setIsTrailerMuted(nextMuted);
                    updateProgress((prev) => ({ ...prev, soundEnabled: !nextMuted }));
                  }}
                  title={isTrailerMuted ? 'Unmute Game Audio' : 'Mute Game Audio'}
                  aria-label={isTrailerMuted ? 'Unmute Game Audio' : 'Mute Game Audio'}
                  className={`ink-btn flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md ${
                    isTrailerMuted
                      ? 'bg-[#111524]/85 text-white hover:bg-[#FDE047] hover:text-[#11131C]'
                      : 'bg-[#48E58B] text-[#11131C]'
                  }`}
                >
                  {isTrailerMuted ? (
                    <VolumeX className="h-4 w-4 stroke-[2.5]" />
                  ) : (
                    <Volume2 className="h-4 w-4 stroke-[2.5]" />
                  )}
                </button>
              </div>
            </div>

            {/* 2-Column Hero Foreground Matching MoviesView */}
            <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-8 px-4 pb-10 pt-10 sm:px-8 sm:pb-14 sm:pt-16 lg:flex-row lg:items-end">
              {/* Left Column */}
              <div className="flex max-w-2xl flex-1 flex-col items-start">
                <h2 className="mb-2 font-display text-4xl font-black uppercase leading-[1.02] tracking-tight text-white drop-shadow-[0_4px_0px_#11131C] sm:text-6xl">
                  {selectedGame.displayLabel}
                </h2>

                <p className="mb-5 font-display text-sm font-extrabold tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-base">
                  {selectedGame.modeTag} · Action · Arcade
                </p>

                {/* Action Row: Play Game + Favorite + Send the Game + Join Room */}
                <div className="mb-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInitialLobbyCode(undefined);
                      setActiveGame(selectedGame);
                    }}
                    className="ink-btn inline-flex items-center gap-2 rounded-full bg-[#FDE047] px-7 py-3 font-display text-sm font-black text-[#11131C] hover:bg-[#FEF08A]"
                  >
                    <Play className="h-4 w-4 fill-[#11131C]" />
                    <span>Play Game</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleToggleFavorite(selectedGame.id, e)}
                    title={
                      progress.favorites.includes(selectedGame.id)
                        ? 'In Favorites'
                        : 'Add to Favorites'
                    }
                    aria-label={
                      progress.favorites.includes(selectedGame.id)
                        ? 'Remove from Favorites'
                        : 'Add to Favorites'
                    }
                    className={`ink-btn flex h-11 w-11 items-center justify-center rounded-full ${
                      progress.favorites.includes(selectedGame.id)
                        ? 'bg-[#48E58B] text-[#11131C]'
                        : 'bg-white/15 text-white backdrop-blur-md hover:bg-white/25'
                    }`}
                  >
                    {progress.favorites.includes(selectedGame.id) ? (
                      <Check className="h-5 w-5 stroke-[3]" />
                    ) : (
                      <Plus className="h-5 w-5 stroke-[2.75]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openSendGameModal(selectedGame)}
                    title="Send the Game"
                    aria-label={`Send ${selectedGame.title}`}
                    className="ink-btn inline-flex h-11 items-center gap-2 rounded-full bg-[#38BDF8] px-5 font-display text-xs font-black text-[#11131C] hover:bg-[#7DD3FC]"
                  >
                    <Send className="h-4 w-4 stroke-[2.5]" />
                    <span>Send the Game</span>
                  </button>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const code =
                        selectedGame.id === 'dustdown'
                          ? normalizeDustdownRoomCode(joinRoomCode)
                          : normalizeRoomCode(joinRoomCode);
                      if (!code) return;
                      setInitialLobbyCode(code);
                      setJoinRoomCode('');
                      setActiveGame(selectedGame);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={joinRoomCode}
                      onChange={(e) => setJoinRoomCode(e.target.value)}
                      placeholder={
                        selectedGame.id === 'dustdown' ? 'Room DD-...' : 'Room SZ-...'
                      }
                      aria-label="Join by room code"
                      maxLength={8}
                      className="h-11 w-28 rounded-full border-2 border-white/25 bg-[#111524]/85 px-3.5 font-mono text-xs font-black uppercase text-white placeholder:text-white/55 backdrop-blur-md focus:border-[#FDE047] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="ink-btn inline-flex h-11 items-center rounded-full bg-white/95 px-4 font-display text-xs font-black text-[#11131C] hover:bg-[#48E58B]"
                    >
                      Join
                    </button>
                  </form>
                </div>

                {/* Metadata Line */}
                <div className="mb-2.5 flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-[13px]">
                  <span className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-black text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] tabular-nums">
                    <Star className="h-3 w-3 fill-[#11131C]" />
                    4.9
                  </span>
                  <span className="tabular-nums">2026</span>
                  <span className="text-white/60">·</span>
                  <span className="tabular-nums">{selectedGame.playersOnline} online</span>
                  <span className="text-white/60">·</span>
                  <span>Game</span>
                  <span className="rounded-md border border-white/30 bg-black/40 px-1.5 py-0.5 text-[10px] font-black text-white backdrop-blur-sm">
                    E
                  </span>
                </div>

                <p className="mb-2.5 text-xs font-semibold text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] sm:text-sm">
                  Creator:{' '}
                  <span className="font-extrabold text-white">Voskchat Arcade</span>
                </p>

                <div className="max-w-xl space-y-2">
                  <p className="text-sm font-semibold leading-relaxed text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                    {selectedGame.tagline}
                  </p>
                  <p className="text-xs font-medium leading-relaxed text-white/85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-sm">
                    {selectedGame.rules}
                  </p>
                </div>
              </div>

              {/* Right Column: Glass Info Card + Badges */}
              <div className="flex w-full shrink-0 flex-col gap-3 lg:w-[360px]">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#111524]/70 p-4 text-xs shadow-[4px_4px_0px_#11131C] backdrop-blur-md dark:border-[#353D5E]">
                  <dl className="divide-y divide-white/10">
                    <div className="flex items-center justify-between gap-4 py-2 first:pt-0">
                      <dt className="font-semibold text-white/60">Mode</dt>
                      <dd className="text-right font-extrabold text-white">
                        {selectedGame.id === 'dustdown'
                          ? '3D Saloon Showdown'
                          : 'Online Squad Arena'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2">
                      <dt className="font-semibold text-white/60">
                        {selectedGame.id === 'dustdown' ? 'Outlaws' : 'Operatives'}
                      </dt>
                      <dd className="text-right font-extrabold text-white">
                        {selectedGame.id === 'dustdown'
                          ? '4 Gunslingers'
                          : '4 Tactical Classes'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2">
                      <dt className="font-semibold text-white/60">Squad Size</dt>
                      <dd className="text-right font-extrabold text-white tabular-nums">
                        1–4 Players + Bots
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2">
                      <dt className="font-semibold text-white/60">Controls</dt>
                      <dd className="text-right font-extrabold text-white">
                        {selectedGame.id === 'dustdown'
                          ? 'WASD · Aim · Space'
                          : 'WASD · Mouse · Space'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2">
                      <dt className="font-semibold text-white/60">Your Best</dt>
                      <dd className="text-right font-extrabold text-[#FDE047] tabular-nums">
                        {progress.bestScore > 0
                          ? `${progress.bestScore.toLocaleString()} PTS`
                          : '—'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-2 last:pb-0">
                      <dt className="font-semibold text-white/60">Status</dt>
                      <dd className="text-right font-extrabold text-[#48E58B]">
                        {selectedGame.id === 'dustdown'
                          ? '3D Multiplayer Live'
                          : 'Multiplayer Live'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-md">
                    Vosk Arcade
                  </span>
                  <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-md">
                    60 FPS
                  </span>
                  <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-md">
                    Instant Play
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <>
          {/* Top Arcade Header */}
          <header className="flex shrink-0 items-center justify-between gap-4 border-b-2 border-[#11131C] bg-[#EEF1FF] px-4 py-3 dark:border-[#323958] dark:bg-[#161928] sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation sidebar"
            className="ink-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#11131C] dark:bg-[#232842] dark:text-[#F1F4FF] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#FB923C] via-[#F43F5E] to-[#DB2777] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E]">
              <GamesIcon className="h-5 w-5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)]" />
            </div>
            <h1 className="truncate font-display text-lg font-black tracking-tight whitespace-nowrap sm:text-xl">
              Voskchat Arcade
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#FEF08A] px-3 py-1.5 font-mono text-xs font-black text-[#11131C] shadow-[2px_2px_0px_#11131C] tabular-nums dark:border-[#353D5E]"
            title="Skill ELO Rating"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>{progress.rating} ELO</span>
          </div>

          {progress.winStreak > 0 && (
            <div
              className="hidden items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-2.5 py-1.5 font-mono text-xs font-black text-[#11131C] shadow-[2px_2px_0px_#11131C] tabular-nums sm:flex"
              title="Current Win Streak"
            >
              <Flame className="h-3.5 w-3.5" />
              <span>{progress.winStreak} Streak</span>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              updateProgress((prev) => ({
                ...prev,
                soundEnabled: !prev.soundEnabled,
              }))
            }
            aria-label={progress.soundEnabled ? 'Mute arcade FX' : 'Enable arcade FX'}
            title={progress.soundEnabled ? 'Mute arcade FX' : 'Enable arcade FX'}
            className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#11131C] dark:bg-[#232842] dark:text-[#F1F4FF]"
          >
            {progress.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProfileSettings}
            aria-label="Open profile settings"
            className="rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
          >
            <DecoratedAvatar
              src={selfMember.avatar}
              alt={selfMember.displayName}
              decorationId={selfMember.avatarDecoration}
              sizeClass="h-9 w-9"
            />
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1360px] space-y-6">
          {/* TOP PROMOTIONAL SHOWCASE & PLAYER ARCADE PASS */}
          <section
            aria-label="Arcade Highlights and Player Progress"
            className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch"
          >
            {/* Left: Cartoon Player Arcade Pass */}
            <div className="ink-card flex flex-col justify-between rounded-3xl bg-white p-5 dark:bg-[#1A1F33] lg:col-span-4">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <DecoratedAvatar
                      src={selfMember.avatar}
                      alt={selfMember.displayName}
                      decorationId={selfMember.avatarDecoration}
                      sizeClass="h-11 w-11"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-black text-[#11131C] dark:text-white">
                        {selfMember.displayName}
                      </h2>
                      <p className="truncate text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                        @{selfMember.username}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-xl border-2 border-[#11131C] px-2.5 py-1 font-display text-xs font-black shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] ${rankInfo.current.badgeBg} ${rankInfo.current.badgeText}`}
                  >
                    {rankInfo.current.name}
                  </span>
                </div>

                {/* Arcade Rank XP Progress */}
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-[#3C435E] dark:text-[#CBD3F2]">
                      Arcade Rank Progress
                    </span>
                    <span className="font-mono tabular-nums text-[#4B55F6] dark:text-[#FDE047]">
                      {Math.round(rankInfo.percent)}%
                    </span>
                  </div>
                  <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full border-2 border-[#11131C] bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#0F111A]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#48E58B] via-[#38BDF8] to-[#4B55F6] transition-all duration-300"
                      style={{ width: `${Math.max(6, rankInfo.percent)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-[#5E6684] dark:text-[#9CA6C9]">
                    <span>{rankInfo.current.name}</span>
                    <span>
                      {rankInfo.next
                        ? `${rankInfo.next.name} (${rankInfo.next.minXp.toLocaleString()} XP)`
                        : 'Max Rank'}
                    </span>
                  </div>
                </div>

                {/* Clean Stats Row */}
                <div className="mt-5 grid grid-cols-3 gap-2 border-t-2 border-dashed border-[#11131C]/15 pt-4 dark:border-white/10">
                  <div>
                    <p className="text-[11px] font-bold text-[#5E6684] dark:text-[#9CA6C9]">
                      Matches
                    </p>
                    <p className="mt-0.5 font-mono text-base font-black tabular-nums">
                      {progress.gamesPlayed}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#5E6684] dark:text-[#9CA6C9]">
                      Wins
                    </p>
                    <p className="mt-0.5 font-mono text-base font-black tabular-nums text-[#10B981]">
                      {progress.wins}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#5E6684] dark:text-[#9CA6C9]">
                      Best Score
                    </p>
                    <p className="mt-0.5 font-mono text-base font-black tabular-nums text-[#F59E0B]">
                      {progress.bestScore > 0
                        ? progress.bestScore.toLocaleString()
                        : '—'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLaunchRandom}
                  className="ink-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4B55F6] px-3 py-2.5 text-xs font-black text-white whitespace-nowrap"
                >
                  <Shuffle className="h-4 w-4" />
                  <span>Quick Match</span>
                </button>
                {onInviteFriendToGame && friendsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInvitedUids([]);
                      setChallengeModalOpen(true);
                    }}
                    className="ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-[#48E58B] px-3 py-2.5 text-xs font-black text-[#11131C] whitespace-nowrap"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Invite</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right: Animated Cartoon Promo Showcase */}
            <div className="flex flex-col gap-3.5 lg:col-span-8">
              {/* Main Featured Animated Cartoon Promo Banner */}
              <div
                onMouseEnter={() => setIsPromoHovered(true)}
                onMouseLeave={() => setIsPromoHovered(false)}
                className="relative flex min-h-[210px] flex-1 flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#181B2E] p-5 text-white shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] sm:p-6"
              >
                <GameTrailerCanvas
                  gameId={activePromoGame.id}
                  paused={isPromoHovered}
                />

                {/* Measured Scrim for Contrast */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0F111A]/90 via-[#0F111A]/55 to-transparent"
                />

                <div className="relative z-10 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-black/45 px-2.5 py-1 text-[11px] font-extrabold text-[#FDE047] backdrop-blur-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                    {activePromoGame.modeTag} · {activePromoGame.playersOnline} playing
                  </span>

                  {featuredGames.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPromoIndex(
                            (i) => (i - 1 + featuredGames.length) % featuredGames.length
                          )
                        }
                        aria-label="Previous featured game"
                        className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#11131C]"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPromoIndex((i) => (i + 1) % featuredGames.length)
                        }
                        aria-label="Next featured game"
                        className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#11131C]"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative z-10 mt-4 max-w-lg">
                  <h2
                    className="font-display text-2xl font-black tracking-tight text-white drop-shadow-[0_2px_0_#11131C] sm:text-3xl"
                    style={{ textWrap: 'balance' }}
                  >
                    {activePromoGame.promoBannerHeadline || activePromoGame.title}
                  </h2>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#E2E8F0] sm:text-sm">
                    {activePromoGame.promoBannerCopy || activePromoGame.tagline}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveGame(activePromoGame)}
                      className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#FDE047] px-4 py-2 font-display text-xs font-black text-[#11131C] whitespace-nowrap sm:text-sm"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Play {activePromoGame.title}</span>
                    </button>
                    {featuredGames.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        {featuredGames.map((fg, idx) => (
                          <button
                            key={fg.id}
                            type="button"
                            onClick={() => setPromoIndex(idx)}
                            aria-label={`Highlight ${fg.title}`}
                            className={`h-2.5 rounded-full border border-[#11131C] transition-all ${
                              idx === promoIndex % featuredGames.length
                                ? 'w-7 bg-[#FDE047]'
                                : 'w-2.5 bg-white/60 hover:bg-white'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SEARCH & FILTER BAR ABOVE GAME CARDS */}
          <section
            aria-label="Search and filter games"
            className="ink-card flex flex-col gap-3 rounded-2xl bg-white p-3 dark:bg-[#1A1F33] md:flex-row md:items-center"
          >
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar md:pb-0">
              {CATEGORY_TABS.map((tab) => {
                const isActive = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`shrink-0 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap ${
                      isActive
                        ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E]'
                        : 'border-transparent bg-[#EEF1FF] text-[#3C435E] hover:border-[#11131C]/20 dark:bg-[#232842] dark:text-[#CBD3F2]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-1 items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5E6684] dark:text-[#9CA6C9]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search shooters, chess, or board games..."
                  aria-label="Search your game"
                  className="w-full rounded-xl border-2 border-[#11131C] bg-[#F5F7FF] py-2 pr-8 pl-9 text-sm font-semibold text-[#11131C] placeholder:text-[#6B7394] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#111423] dark:text-white dark:placeholder:text-[#7D87AD]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-[#5E6684] hover:text-[#11131C] dark:text-[#9CA6C9] dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <SlidersHorizontal className="hidden h-4 w-4 text-[#5E6684] sm:block dark:text-[#9CA6C9]" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sort games"
                  className="rounded-xl border-2 border-[#11131C] bg-[#F5F7FF] px-2.5 py-2 text-xs font-extrabold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#111423] dark:text-white"
                >
                  <option value="featured">Featured</option>
                  <option value="online">Most Active</option>
                  <option value="az">A–Z</option>
                </select>
              </div>
            </div>
          </section>

          {/* GAME CARDS SECTIONS */}
          {isFilteredView ? (
            <section aria-label="Filtered games">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-base font-black sm:text-lg">
                  {CATEGORY_TABS.find((t) => t.id === category)?.label || 'Games'}{' '}
                  <span className="font-mono text-xs font-bold text-[#5E6684] tabular-nums dark:text-[#9CA6C9]">
                    ({filteredGames.length})
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('all');
                    setSearchQuery('');
                    setSortMode('featured');
                  }}
                  className="text-xs font-extrabold text-[#4B55F6] hover:underline dark:text-[#FDE047]"
                >
                  Reset Filters
                </button>
              </div>

              {filteredGames.length === 0 ? (
                <div className="ink-card flex flex-col items-center justify-center rounded-3xl bg-white py-12 text-center dark:bg-[#1A1F33]">
                  <Gamepad2 className="h-10 w-10 text-[#5E6684] dark:text-[#9CA6C9]" />
                  <h3 className="mt-3 font-display text-base font-black">
                    No matching games found
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                    Try another search term or switch back to all arcade games.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('all');
                      setSearchQuery('');
                    }}
                    className="ink-btn mt-4 rounded-xl bg-[#FDE047] px-4 py-2 text-xs font-black text-[#11131C]"
                  >
                    Show All Games
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {filteredGames.map((game) => renderGameCard(game))}
                </div>
              )}
            </section>
          ) : (
            <div className="space-y-7">
              {/* Section 1: Shooters & Action */}
              {shootersList.length > 0 && (
                <section aria-label="Shooters and Action">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Swords className="h-5 w-5 text-[#F97316]" />
                      <h2 className="font-display text-base font-black sm:text-lg">
                        Shooters & Action
                      </h2>
                    </div>

                    {shootersList.length > 1 && (
                      <div className="flex items-center gap-2">
                        {!showAllShooters && (
                          <div className="hidden items-center gap-1 sm:flex">
                            <button
                              type="button"
                              onClick={() => scrollRow(shootersRowRef, -1)}
                              aria-label="Scroll Shooters left"
                              className="ink-btn flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#11131C] dark:bg-[#232842] dark:text-white"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => scrollRow(shootersRowRef, 1)}
                              aria-label="Scroll Shooters right"
                              className="ink-btn flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#11131C] dark:bg-[#232842] dark:text-white"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowAllShooters((v) => !v)}
                          className="rounded-lg px-2 py-1 text-xs font-extrabold text-[#4B55F6] hover:bg-[#4B55F6]/10 dark:text-[#FDE047] dark:hover:bg-white/10"
                        >
                          {showAllShooters
                            ? 'Show Row'
                            : `Show All (${shootersList.length})`}
                        </button>
                      </div>
                    )}
                  </div>

                  {showAllShooters ? (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                      {shootersList.map((game) => renderGameCard(game))}
                    </div>
                  ) : (
                    <div
                      ref={shootersRowRef}
                      className="flex gap-4 overflow-x-auto pb-2 no-scrollbar"
                    >
                      {shootersList.map((game) => renderGameCard(game, true))}
                    </div>
                  )}
                </section>
              )}

              {/* Section 2: Chess & Board Games */}
              {boardList.length > 0 && (
                <section aria-label="Chess and Board Games">
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Crown className="h-5 w-5 text-[#10B981]" />
                      <h2 className="font-display text-base font-black sm:text-lg">
                        Chess & Board Games
                      </h2>
                    </div>

                    {boardList.length > 1 && (
                      <div className="flex items-center gap-2">
                        {!showAllBoard && (
                          <div className="hidden items-center gap-1 sm:flex">
                            <button
                              type="button"
                              onClick={() => scrollRow(boardRowRef, -1)}
                              aria-label="Scroll Chess and Board Games left"
                              className="ink-btn flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#11131C] dark:bg-[#232842] dark:text-white"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => scrollRow(boardRowRef, 1)}
                              aria-label="Scroll Chess and Board Games right"
                              className="ink-btn flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#11131C] dark:bg-[#232842] dark:text-white"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowAllBoard((v) => !v)}
                          className="rounded-lg px-2 py-1 text-xs font-extrabold text-[#4B55F6] hover:bg-[#4B55F6]/10 dark:text-[#FDE047] dark:hover:bg-white/10"
                        >
                          {showAllBoard
                            ? 'Show Row'
                            : `Show All (${boardList.length})`}
                        </button>
                      </div>
                    )}
                  </div>

                  {showAllBoard ? (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                      {boardList.map((game) => renderGameCard(game))}
                    </div>
                  ) : (
                    <div
                      ref={boardRowRef}
                      className="flex gap-4 overflow-x-auto pb-2 no-scrollbar"
                    >
                      {boardList.map((game) => renderGameCard(game, true))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
        </>
      )}

      {/* Send the Game / Challenge Friend Modal */}
      {challengeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setChallengeModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Send the Game"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ink-card w-full max-w-md rounded-3xl bg-white p-5 text-[#11131C] dark:bg-[#1A1F33] dark:text-white"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black">
                Send the Game
              </h3>
              <button
                type="button"
                onClick={() => setChallengeModalOpen(false)}
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF1FF] text-[#11131C] dark:bg-[#232842] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3">
              <label className="text-xs font-extrabold text-[#5E6684] dark:text-[#9CA6C9]">
                Selected game
              </label>
              <select
                value={challengeGameId}
                onChange={(e) =>
                  setChallengeGameId(e.target.value as ArcadeGameItem['id'])
                }
                className="mt-1 w-full rounded-xl border-2 border-[#11131C] bg-[#F5F7FF] px-3 py-2 text-xs font-black text-[#11131C] dark:border-[#353D5E] dark:bg-[#111423] dark:text-white"
              >
                {ARCADE_GAMES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.modeTag})
                  </option>
                ))}
              </select>
            </div>

            {onInviteFriendToGame && friendsList.length > 0 ? (
              <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
                {friendsList.map((fr) => {
                  const sent = invitedUids.includes(fr.uid);
                  const selectedInviteGame =
                    ARCADE_GAMES.find((g) => g.id === challengeGameId) ??
                    ARCADE_GAMES[0];
                  return (
                    <div
                      key={fr.uid}
                      className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#11131C]/15 bg-[#F5F7FF] px-3 py-2 dark:border-white/10 dark:bg-[#232842]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DecoratedAvatar
                          src={fr.avatar}
                          alt={fr.displayName}
                          decorationId={fr.avatarDecoration}
                          sizeClass="h-8 w-8"
                        />
                        <span className="truncate text-xs font-black">
                          {fr.displayName}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => {
                          onInviteFriendToGame(fr.uid, selectedInviteGame);
                          setInvitedUids((prev) => [...prev, fr.uid]);
                        }}
                        className={`ink-btn inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${
                          sent
                            ? 'bg-[#48E58B] text-[#11131C]'
                            : 'bg-[#4B55F6] text-white'
                        }`}
                      >
                        {sent ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Sent
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" /> Send DM
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border-2 border-[#11131C]/15 bg-[#F5F7FF] p-4 text-center dark:border-white/10 dark:bg-[#232842]">
                <p className="text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                  Copy a game invite message to share with friends anywhere.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                handleCopyGameInvite(
                  ARCADE_GAMES.find((g) => g.id === challengeGameId) ??
                    ARCADE_GAMES[0]
                )
              }
              className="ink-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-black text-[#11131C] hover:bg-[#7DD3FC]"
            >
              {copiedGameLink ? (
                <>
                  <Check className="h-4 w-4 stroke-[3]" />
                  <span>Invite Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy Invite Message</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Game Info Modal */}
      {infoGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setInfoGame(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`About ${infoGame.title}`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ink-card w-full max-w-md rounded-3xl bg-white p-5 text-[#11131C] dark:bg-[#1A1F33] dark:text-white"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-black">
                  {infoGame.title}
                </h3>
                <p className="text-xs font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                  {infoGame.modeTag} · {infoGame.playersOnline} players online
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInfoGame(null)}
                aria-label="Close info"
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF1FF] text-[#11131C] dark:bg-[#232842] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm font-medium leading-relaxed text-[#3C435E] dark:text-[#CBD3F2]">
              {infoGame.rules}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const g = infoGame;
                  setInfoGame(null);
                  setActiveGame(g);
                }}
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-black text-[#11131C]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Play {infoGame.title}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Playable Game Stage Modal */}
      {activeGame && activeGame.id === 'astro' ? (
        <StrikeZoneModal
          game={activeGame}
          selfPresence={selfMember}
          friends={friendsList}
          initialRoomCode={initialLobbyCode}
          soundEnabled={progress.soundEnabled}
          onInviteFriend={onInviteFriendToGame}
          onToggleSound={() =>
            updateProgress((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
            }))
          }
          onMatchFinished={(outcome) => {
            updateProgress((prev) => ({
              ...prev,
              rating: Math.max(400, prev.rating + outcome.ratingDelta),
              xp: prev.xp + outcome.xpEarned,
              gamesPlayed: prev.gamesPlayed + 1,
              wins: outcome.won ? prev.wins + 1 : prev.wins,
              winStreak: outcome.won
                ? prev.winStreak + 1
                : outcome.draw
                ? prev.winStreak
                : 0,
              bestScore: Math.max(prev.bestScore, outcome.score),
            }));
          }}
          onClose={() => {
            setActiveGame(null);
            setInitialLobbyCode(undefined);
          }}
        />
      ) : activeGame && activeGame.id === 'dustdown' ? (
        <DustdownModal
          game={activeGame}
          selfPresence={selfMember}
          friends={friendsList}
          initialRoomCode={initialLobbyCode}
          soundEnabled={progress.soundEnabled}
          onInviteFriend={onInviteFriendToGame}
          onToggleSound={() =>
            updateProgress((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
            }))
          }
          onMatchFinished={(outcome) => {
            updateProgress((prev) => ({
              ...prev,
              rating: Math.max(400, prev.rating + outcome.ratingDelta),
              xp: prev.xp + outcome.xpEarned,
              gamesPlayed: prev.gamesPlayed + 1,
              wins: outcome.won ? prev.wins + 1 : prev.wins,
              winStreak: outcome.won
                ? prev.winStreak + 1
                : outcome.draw
                ? prev.winStreak
                : 0,
              bestScore: Math.max(prev.bestScore, outcome.score),
            }));
          }}
          onClose={() => {
            setActiveGame(null);
            setInitialLobbyCode(undefined);
          }}
        />
      ) : activeGame ? (
        <GamePlayModal
          game={activeGame}
          rating={progress.rating}
          soundEnabled={progress.soundEnabled}
          friends={friendsList}
          onInviteFriend={onInviteFriendToGame}
          onToggleSound={() =>
            updateProgress((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
            }))
          }
          onMatchFinished={(outcome) => {
            updateProgress((prev) => ({
              ...prev,
              rating: Math.max(400, prev.rating + outcome.ratingDelta),
              xp: prev.xp + outcome.xpEarned,
              gamesPlayed: prev.gamesPlayed + 1,
              wins: outcome.won ? prev.wins + 1 : prev.wins,
              winStreak: outcome.won
                ? prev.winStreak + 1
                : outcome.draw
                ? prev.winStreak
                : 0,
              bestScore: Math.max(prev.bestScore, outcome.score),
            }));
          }}
          onClose={() => setActiveGame(null)}
        />
      ) : null}
    </div>
  );
};
