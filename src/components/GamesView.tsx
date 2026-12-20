import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Gamepad2,
  Heart,
  Info,
  Menu,
  Play,
  Search,
  Send,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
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
import { AnimatedArcadeBackdrop } from './AnimatedArcadeBackdrop';
import { GamePlayModal } from './GamePlayModal';
import {
  ARCADE_GAMES,
  ARCADE_PROMO_ASSETS,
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
  onInviteFriendToGame?: (peerUid: string, game: ArcadeGameItem) => void;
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
  const [infoGame, setInfoGame] = useState<ArcadeGameItem | null>(null);
  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [challengeGameId, setChallengeGameId] = useState<ArcadeGameItem['id']>('chess');
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [isPromoHovered, setIsPromoHovered] = useState(false);
  const [shootersPromoFailed, setShootersPromoFailed] = useState(false);
  const [boardPromoFailed, setBoardPromoFailed] = useState(false);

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
          onClick={() => setActiveGame(game)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveGame(game);
            }
          }}
          aria-label={`Play ${game.title}`}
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
              onClick={() => setActiveGame(game)}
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

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#DCE0FF] text-[#11131C] dark:bg-[#0F111A] dark:text-[#F1F4FF]">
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

            {/* Right: Animated Cartoon Promo Showcase + 2 Category Spotlight Cards */}
            <div className="flex flex-col gap-3.5 lg:col-span-8">
              {/* Main Featured Animated Cartoon Promo Banner */}
              <div
                onMouseEnter={() => setIsPromoHovered(true)}
                onMouseLeave={() => setIsPromoHovered(false)}
                className="relative flex min-h-[210px] flex-1 flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#11131C] bg-[#181B2E] p-5 text-white shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] sm:p-6"
              >
                <AnimatedArcadeBackdrop gameId={activePromoGame.id} />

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
                  </div>
                </div>
              </div>

              {/* 2 Spotlight Category Promo Cards */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setCategory('shooters')}
                  className={`group relative flex items-end overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#2563EB] to-[#7C3AED] text-left shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[3px_3px_0px_#06070C] ${
                    category === 'shooters' ? 'ring-2 ring-[#FDE047]' : ''
                  }`}
                >
                  <div className="relative h-28 w-full">
                    {!shootersPromoFailed && (
                      <img
                        src={ARCADE_PROMO_ASSETS.shootersCard}
                        alt="Online Shooters and Action Arcade"
                        referrerPolicy="no-referrer"
                        onError={() => setShootersPromoFailed(true)}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0F111A]/95 via-[#0F111A]/45 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3.5 py-2.5 text-white">
                      <div className="flex items-center gap-2">
                        <Swords className="h-4 w-4 text-[#FDE047]" />
                        <span className="font-display text-sm font-black">
                          Shooters & Action
                        </span>
                      </div>
                      <span className="font-mono text-xs font-extrabold text-[#48E58B] tabular-nums">
                        {shootersList.length} games
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCategory('board')}
                  className={`group relative flex items-end overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#059669] to-[#0F766E] text-left shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[3px_3px_0px_#06070C] ${
                    category === 'board' ? 'ring-2 ring-[#FDE047]' : ''
                  }`}
                >
                  <div className="relative h-28 w-full">
                    {!boardPromoFailed && (
                      <img
                        src={ARCADE_PROMO_ASSETS.boardCard}
                        alt="Chess and Board Games"
                        referrerPolicy="no-referrer"
                        onError={() => setBoardPromoFailed(true)}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0F111A]/95 via-[#0F111A]/45 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-3.5 py-2.5 text-white">
                      <div className="flex items-center gap-2">
                        <Crown className="h-4 w-4 text-[#48E58B]" />
                        <span className="font-display text-sm font-black">
                          Chess & Board Games
                        </span>
                      </div>
                      <span className="font-mono text-xs font-extrabold text-[#FDE047] tabular-nums">
                        {boardList.length} games
                      </span>
                    </div>
                  </div>
                </button>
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
              <section aria-label="Shooters and Action">
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Swords className="h-5 w-5 text-[#F97316]" />
                    <h2 className="font-display text-base font-black sm:text-lg">
                      Shooters & Action
                    </h2>
                  </div>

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

              {/* Section 2: Chess & Board Games */}
              <section aria-label="Chess and Board Games">
                <div className="mb-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown className="h-5 w-5 text-[#10B981]" />
                    <h2 className="font-display text-base font-black sm:text-lg">
                      Chess & Board Games
                    </h2>
                  </div>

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
            </div>
          )}
        </div>
      </div>

      {/* Challenge Friend Modal */}
      {challengeModalOpen && onInviteFriendToGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setChallengeModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Challenge a friend"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ink-card w-full max-w-md rounded-3xl bg-white p-5 text-[#11131C] dark:bg-[#1A1F33] dark:text-white"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black">
                Challenge a Friend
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
                Pick a game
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

            <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
              {friendsList.map((fr) => {
                const sent = invitedUids.includes(fr.uid);
                const selectedGame =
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
                        onInviteFriendToGame(fr.uid, selectedGame);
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
      {activeGame && (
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
      )}
    </div>
  );
};
