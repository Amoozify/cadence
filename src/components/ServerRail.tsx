import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Globe,
  MonitorUp,
  Plus,
  Tv,
  Users,
  Volume2,
} from 'lucide-react';
import { ReelsIcon } from './ReelsIcon';
import { GamesIcon } from './GamesIcon';
import { VoskWorldIcon } from './VoskWorldIcon';
import { DiscordServer, MemberPresence } from '../types/voice';
import { PixelMascotLogo } from './PixelMascotLogo';
import {
  APP_ICON_CHANGED_EVENT,
  AppIconId,
  getAppIconSpec,
  getSavedAppIcon,
} from '../utils/appIcons';

export interface UnreadDmNotification {
  peer: MemberPresence;
  count: number;
}

interface ServerRailProps {
  servers: DiscordServer[];
  members: MemberPresence[];
  activeServerId: string | null;
  activeVoiceServerId?: string | null;
  isHomeActive: boolean;
  isExploreActive?: boolean;
  isMusicActive?: boolean;
  isMusicPlaying?: boolean;
  isMoviesActive?: boolean;
  isGamesActive?: boolean;
  isWorldActive?: boolean;
  unreadByServer?: Record<string, number>;
  mentionUnreadByServer?: Record<string, number>;
  unreadDmNotifications?: UnreadDmNotification[];
  onSelectHome: () => void;
  onSelectExplore?: () => void;
  onSelectMusic?: () => void;
  onSelectMovies?: () => void;
  onSelectGames?: () => void;
  onSelectWorld?: () => void;
  onSelectDm?: (peerUid: string) => void;
  onSelectServer: (serverId: string) => void;
  onOpenCreateServer: () => void;
}

const SERVER_COLORS = [
  'bg-[#FDE047] text-[#11131C]',
  'bg-[#FF9F68] text-[#11131C]',
  'bg-[#9CA6FF] text-[#11131C]',
  'bg-[#7CFFB2] text-[#11131C]',
];

export const ServerRail: React.FC<ServerRailProps> = ({
  servers,
  members,
  activeServerId,
  activeVoiceServerId = null,
  isHomeActive,
  isExploreActive = false,
  isMusicActive = false,
  isMusicPlaying = false,
  isMoviesActive = false,
  isGamesActive = false,
  isWorldActive = false,
  unreadByServer = {},
  mentionUnreadByServer = {},
  unreadDmNotifications = [],
  onSelectHome,
  onSelectExplore,
  onSelectMusic,
  onSelectMovies,
  onSelectGames,
  onSelectWorld,
  onSelectDm,
  onSelectServer,
  onOpenCreateServer,
}) => {
  const [hoveredServerState, setHoveredServerState] = useState<{
    serverId: string;
    left: number;
    top: number;
  } | null>(null);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipGlide, setTooltipGlide] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const [appIconId, setAppIconId] = useState<AppIconId>(() => getSavedAppIcon());
  const [areAppsCollapsed, setAreAppsCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cadence_rail_apps_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onIconChanged = (ev: Event) => {
      const next = (ev as CustomEvent<AppIconId>).detail;
      if (next) setAppIconId(next);
    };
    window.addEventListener(APP_ICON_CHANGED_EVENT, onIconChanged);
    return () => window.removeEventListener(APP_ICON_CHANGED_EVENT, onIconChanged);
  }, []);

  const toggleAppsCollapsed = () => {
    setAreAppsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('cadence_rail_apps_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const hasAnyShortcut = Boolean(
    onSelectExplore || onSelectMusic || onSelectMovies || onSelectGames || onSelectWorld
  );
  const hasActiveShortcut = Boolean(
    isExploreActive || isMusicActive || isMoviesActive || isGamesActive || isWorldActive
  );

  const activeAppIcon = getAppIconSpec(appIconId);

  const clearTooltipTimers = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => () => clearTooltipTimers(), []);

  const showServerHover = (
    serverId: string,
    target: HTMLElement | null
  ): void => {
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const clampedTop = Math.max(
      56,
      Math.min(
        typeof window !== 'undefined' ? window.innerHeight - 80 : rect.top,
        rect.top + rect.height / 2
      )
    );
    const wasShowing = tooltipVisible || hideTimerRef.current !== null;
    clearTooltipTimers();
    setTooltipGlide(wasShowing && hoveredServerState !== null);
    setHoveredServerState({
      serverId,
      left: rect.right + 12,
      top: clampedTop,
    });
    if (wasShowing) {
      setTooltipVisible(true);
    } else {
      setTooltipVisible(false);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        setTooltipVisible(true);
      });
    }
  };

  const hideServerHover = (serverId?: string): void => {
    if (serverId && hoveredServerState?.serverId && hoveredServerState.serverId !== serverId) {
      return;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      setTooltipVisible(false);
      setTooltipGlide(false);
      unmountTimerRef.current = window.setTimeout(() => {
        unmountTimerRef.current = null;
        setHoveredServerState(null);
      }, 170);
    }, 90);
  };

  const dismissServerHoverImmediately = (): void => {
    clearTooltipTimers();
    setTooltipVisible(false);
    setTooltipGlide(false);
    setHoveredServerState(null);
  };

  const hoveredServer = hoveredServerState
    ? servers.find((s) => s.id === hoveredServerState.serverId) ?? null
    : null;
  const hoveredVoiceMembers = hoveredServer
    ? members.filter(
        (m) =>
          m.activeVoiceServerId === hoveredServer.id &&
          m.activeVoiceChannelId !== ''
      )
    : [];
  const hoveredScreenMembers = hoveredVoiceMembers.filter(
    (m) => m.isSharingScreen
  );
  const hoveredOnlineMembers = hoveredServer
    ? members.filter(
        (m) =>
          !m.isBot &&
          m.status !== 'offline' &&
          (hoveredServer.id === 'srv-voskchat-community' ||
            hoveredServer.memberIds.includes(m.uid) ||
            hoveredServer.ownerId === m.uid)
      )
    : [];

  return (
    <aside
      aria-label="Servers"
      className="flex h-full min-h-0 w-[72px] shrink-0 flex-col items-center overflow-hidden border-r-2 border-[#11131C] bg-[#C8CEFF] py-3.5 dark:border-[#323958] dark:bg-[#131622]"
    >
      {/* Home / Direct Messages */}
      <div className="relative flex shrink-0 items-center">
        {isHomeActive && (
          <span
            aria-hidden="true"
            className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
          />
        )}
        <button
          type="button"
          onClick={onSelectHome}
          aria-label="Direct Messages and Friends"
          title="Direct Messages"
          className={`ink-btn flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${activeAppIcon.bgClass} ${
            isHomeActive
              ? 'rounded-xl ring-2 ring-[#A855F7] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#C084FC] dark:ring-offset-[#131622]'
              : 'rounded-full'
          }`}
        >
          <PixelMascotLogo
            size={32}
            monoColor={activeAppIcon.monoColor}
            orbColor={activeAppIcon.orbColor}
            animated={activeAppIcon.animated || isHomeActive}
            className="transition-transform duration-200 hover:scale-105"
          />
        </button>
      </div>

      {/* Discord-style Unread DM Sender Bubbles */}
      {unreadDmNotifications.length > 0 && (
        <div
          className="mt-2.5 flex shrink-0 flex-col items-center gap-2.5"
          aria-label="Unread direct messages"
        >
          {unreadDmNotifications.map(({ peer, count }) => (
            <div key={peer.uid} className="relative flex shrink-0 items-center">
              <span
                aria-hidden="true"
                className="absolute -left-3 h-4 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
              />
              <button
                type="button"
                onClick={() => onSelectDm?.(peer.uid)}
                aria-label={`${peer.displayName} sent ${count} unread message(s)`}
                title={`${peer.displayName} · +${count} new DM`}
                className="ink-btn relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:bg-[#242A42] dark:focus-visible:ring-[#8B95FF]"
              >
                <img
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="h-full w-full rounded-lg object-cover"
                />
                <span className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] tabular-nums dark:border-[#07090E]">
                  +{count > 99 ? '99' : count}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className="my-3 h-[2px] w-7 shrink-0 rounded-full bg-[#11131C]/25 dark:bg-white/20"
        aria-hidden="true"
      />

      <nav
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto overflow-x-hidden px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Server list"
        onScroll={dismissServerHoverImmediately}
      >
        {servers.map((srv, idx) => {
          const isActive = !isHomeActive && srv.id === activeServerId;
          const activeVoiceCount = members.filter(
            (m) => m.activeVoiceServerId === srv.id && m.activeVoiceChannelId !== ''
          ).length;
          const unreadCount = unreadByServer[srv.id] ?? 0;
          const mentionCount = mentionUnreadByServer[srv.id] ?? 0;
          const colorClass = SERVER_COLORS[idx % SERVER_COLORS.length];

          const isHovered = tooltipVisible && hoveredServerState?.serverId === srv.id;

          return (
            <div key={srv.id} className="group/srv relative flex shrink-0 items-center">
              <span
                aria-hidden="true"
                className={`absolute -left-3 w-1.5 rounded-r border-y border-r transition-all duration-200 ease-out ${
                  isActive
                    ? 'h-7 border-[#11131C] bg-[#11131C] opacity-100 dark:border-[#353D5E] dark:bg-[#F1F4FF]'
                    : isHovered
                    ? 'h-5 border-[#11131C] bg-[#11131C] opacity-100 dark:border-[#353D5E] dark:bg-[#F1F4FF]'
                    : unreadCount > 0
                    ? mentionCount > 0
                      ? 'h-3.5 border-[#11131C] bg-[#FDE047] opacity-100 dark:border-[#07090E]'
                      : 'h-3.5 border-[#11131C] bg-[#F43F5E] opacity-100 dark:border-[#07090E]'
                    : 'h-0 border-transparent bg-transparent opacity-0'
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  dismissServerHoverImmediately();
                  onSelectServer(srv.id);
                }}
                onMouseEnter={(e) => showServerHover(srv.id, e.currentTarget)}
                onMouseLeave={() => hideServerHover(srv.id)}
                onFocus={(e) => showServerHover(srv.id, e.currentTarget)}
                onBlur={() => hideServerHover(srv.id)}
                aria-label={`Open ${srv.name}${
                  unreadCount > 0 ? ` (${unreadCount} unread)` : ''
                }`}
                aria-current={isActive ? 'page' : undefined}
                className={`ink-btn vosk-rail-server-btn relative flex h-11 w-11 shrink-0 items-center justify-center font-display text-xs font-bold tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${
                  srv.iconUrl
                    ? 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                    : colorClass
                } ${
                  isActive
                    ? 'rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#8B95FF] dark:ring-offset-[#131622]'
                    : 'rounded-full hover:rounded-xl'
                }`}
              >
                {srv.iconUrl ? (
                  <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[inherit]">
                    <img
                      src={srv.iconUrl}
                      alt={srv.name}
                      className="h-full w-full object-cover"
                    />
                  </span>
                ) : (
                  <span dir="auto" className="leading-none">
                    {srv.shortCode}
                  </span>
                )}
                {unreadCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1.5 flex h-4 min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] px-1 font-mono text-[9px] font-extrabold shadow-[1px_1px_0px_#11131C] tabular-nums dark:border-[#07090E] ${
                      mentionCount > 0
                        ? 'bg-[#FDE047] text-[#11131C]'
                        : 'bg-[#F43F5E] text-white'
                    }`}
                  >
                    {mentionCount > 0 ? '@' : '+'}
                    {unreadCount > 99 ? '99' : unreadCount}
                  </span>
                )}
                {activeVoiceCount > 0 && (
                  <span
                    title={
                      activeVoiceServerId === srv.id
                        ? 'You are connected to voice in this server'
                        : `${activeVoiceCount} in voice`
                    }
                    className="absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center gap-0.5 rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-1 font-mono text-[9px] font-bold text-[#11131C] tabular-nums dark:border-[#07090E]"
                  >
                    {activeVoiceServerId === srv.id && (
                      <Volume2 className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>{activeVoiceCount}</span>
                  </span>
                )}
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenCreateServer}
          aria-label="Add a Server"
          title="Add a Server"
          className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E3E8FF] text-[#4B55F6] transition-all duration-200 hover:bg-[#D5DCFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:bg-[#22284A] dark:text-[#96A7FF] dark:hover:bg-[#2B335E] dark:focus-visible:ring-[#8B95FF]"
        >
          <Plus className="h-5 w-5 stroke-[2.25]" />
        </button>
      </nav>

      {hasAnyShortcut && (
        <div className="mt-2 flex w-full shrink-0 flex-col items-center">
          <div
            className="mb-2 h-[2px] w-7 shrink-0 rounded-full bg-[#11131C]/15 dark:bg-white/15"
            aria-hidden="true"
          />

          <div
            aria-hidden={areAppsCollapsed}
            className={`grid w-full transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
              areAppsCollapsed
                ? 'pointer-events-none mb-0 grid-rows-[0fr] opacity-0'
                : 'mb-2.5 grid-rows-[1fr] opacity-100'
            }`}
          >
            <div className="overflow-hidden">
              <div className="flex flex-col items-center gap-3 px-2 py-0.5">
                {onSelectExplore && (
                  <div className="relative flex shrink-0 items-center">
                    {isExploreActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#E11D48] dark:bg-[#FB7185]"
                      />
                    )}
                    <button
                      type="button"
                      tabIndex={areAppsCollapsed ? -1 : 0}
                      onClick={onSelectExplore}
                      aria-label="Explore Pulse"
                      title="Explore Pulse"
                      aria-current={isExploreActive ? 'page' : undefined}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] dark:focus-visible:ring-[#FB7185] ${
                        isExploreActive
                          ? 'bg-[#E11D48] text-white shadow-sm'
                          : 'bg-[#FFE4EC] text-[#E11D48] hover:bg-[#FFCEDC] dark:bg-[#381B2C] dark:text-[#FB7185] dark:hover:bg-[#4A2239]'
                      }`}
                    >
                      <ReelsIcon className="h-[22px] w-[22px]" />
                    </button>
                  </div>
                )}

                {onSelectMusic && (
                  <div className="relative flex shrink-0 items-center">
                    {isMusicActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#059669] dark:bg-[#34D399]"
                      />
                    )}
                    <button
                      type="button"
                      tabIndex={areAppsCollapsed ? -1 : 0}
                      onClick={onSelectMusic}
                      aria-label="Music Player"
                      title="Music Player"
                      aria-current={isMusicActive ? 'page' : undefined}
                      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] dark:focus-visible:ring-[#34D399] ${
                        isMusicActive
                          ? 'bg-[#059669] text-white shadow-sm'
                          : 'bg-[#DCFCE7] text-[#059669] hover:bg-[#BBF7D0] dark:bg-[#143329] dark:text-[#34D399] dark:hover:bg-[#1B4537]'
                      }`}
                    >
                      <Disc3
                        className={`h-[22px] w-[22px] stroke-[2] ${
                          isMusicPlaying ? 'vosk-spin-vinyl' : ''
                        }`}
                      />
                      {isMusicPlaying && (
                        <span
                          aria-label="Playing"
                          className="absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center gap-[1.5px] rounded-full bg-[#11131C] px-1 ring-2 ring-[#C8CEFF] dark:ring-[#131622]"
                        >
                          <span
                            className="vosk-eq-bar h-2 w-[2px] rounded-sm bg-[#34D399]"
                            style={{ animationDuration: '0.62s' }}
                          />
                          <span
                            className="vosk-eq-bar h-2 w-[2px] rounded-sm bg-[#34D399]"
                            style={{ animationDelay: '160ms', animationDuration: '0.52s' }}
                          />
                          <span
                            className="vosk-eq-bar h-2 w-[2px] rounded-sm bg-[#34D399]"
                            style={{ animationDelay: '280ms', animationDuration: '0.72s' }}
                          />
                        </span>
                      )}
                    </button>
                  </div>
                )}

                {onSelectMovies && (
                  <div className="relative flex shrink-0 items-center">
                    {isMoviesActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#D97706] dark:bg-[#FBBF24]"
                      />
                    )}
                    <button
                      type="button"
                      tabIndex={areAppsCollapsed ? -1 : 0}
                      onClick={onSelectMovies}
                      aria-label="Movies & TV"
                      title="Movies & TV"
                      aria-current={isMoviesActive ? 'page' : undefined}
                      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] dark:focus-visible:ring-[#FBBF24] ${
                        isMoviesActive
                          ? 'bg-[#D97706] text-white shadow-sm'
                          : 'bg-[#FEF3C7] text-[#D97706] hover:bg-[#FDE68A] dark:bg-[#382714] dark:text-[#FBBF24] dark:hover:bg-[#493219]'
                      }`}
                    >
                      <Tv className="h-[21px] w-[21px] stroke-[2]" />
                    </button>
                  </div>
                )}

                {onSelectGames && (
                  <div className="relative flex shrink-0 items-center">
                    {isGamesActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#9333EA] dark:bg-[#C084FC]"
                      />
                    )}
                    <button
                      type="button"
                      tabIndex={areAppsCollapsed ? -1 : 0}
                      onClick={onSelectGames}
                      aria-label="Games Arcade"
                      title="Games Arcade"
                      aria-current={isGamesActive ? 'page' : undefined}
                      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9333EA] dark:focus-visible:ring-[#C084FC] ${
                        isGamesActive
                          ? 'bg-[#9333EA] text-white shadow-sm'
                          : 'bg-[#F3E8FF] text-[#9333EA] hover:bg-[#E9D5FF] dark:bg-[#2F1D44] dark:text-[#C084FC] dark:hover:bg-[#3E2759]'
                      }`}
                    >
                      <GamesIcon className="h-[22px] w-[22px]" />
                    </button>
                  </div>
                )}

                {onSelectWorld && (
                  <div className="relative flex shrink-0 items-center">
                    {isWorldActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#4B55F6] dark:bg-[#96A7FF]"
                      />
                    )}
                    <button
                      type="button"
                      tabIndex={areAppsCollapsed ? -1 : 0}
                      onClick={onSelectWorld}
                      aria-label="Vosk World"
                      title="Vosk World"
                      aria-current={isWorldActive ? 'page' : undefined}
                      className={`group relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:focus-visible:ring-[#8B95FF] ${
                        isWorldActive
                          ? 'bg-[#4B55F6] ring-2 ring-[#96A7FF]/60'
                          : 'bg-[#E3E8FF] hover:bg-[#D5DCFF] dark:bg-[#22284A] dark:hover:bg-[#2B335E]'
                      }`}
                    >
                      <VoskWorldIcon active={isWorldActive} className="h-full w-full" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAppsCollapsed}
            aria-expanded={!areAppsCollapsed}
            aria-label={areAppsCollapsed ? 'Show shortcuts' : 'Hide shortcuts'}
            title={areAppsCollapsed ? 'Show shortcuts' : 'Hide shortcuts'}
            className="relative flex h-7 w-11 shrink-0 items-center justify-center rounded-full border border-[#11131C]/15 bg-[#DCE1FF] text-[#4B55F6] transition-colors duration-150 hover:bg-[#CBD2FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:border-white/10 dark:bg-[#1E2233] dark:text-[#9AA3C2] dark:hover:bg-[#292F45] dark:hover:text-[#F1F4FF] dark:focus-visible:ring-[#8B95FF]"
          >
            {areAppsCollapsed ? (
              <ChevronUp className="h-4 w-4 stroke-[2.5]" />
            ) : (
              <ChevronDown className="h-4 w-4 stroke-[2.5]" />
            )}
            {areAppsCollapsed && (hasActiveShortcut || isMusicPlaying) && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#4B55F6] dark:bg-[#8B95FF]"
              />
            )}
          </button>
        </div>
      )}

      {/* Discord-style Floating Server Activity Hover Popover */}
      {hoveredServer && hoveredServerState && (
        <div
          role="tooltip"
          data-glide={tooltipGlide ? 'true' : 'false'}
          style={{
            left: hoveredServerState.left,
            top: hoveredServerState.top,
            opacity: tooltipVisible ? 1 : 0,
            transform: tooltipVisible
              ? 'translate3d(0, -50%, 0) scale(1)'
              : 'translate3d(-8px, -50%, 0) scale(0.95)',
          }}
          className="vosk-rail-tooltip pointer-events-none fixed z-[80] w-max max-w-[260px] rounded-xl border-2 border-[#11131C] bg-[#181B28] px-3.5 py-2.5 text-[#F1F4FF] shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C]"
        >
          {/* Left pointer notch */}
          <span
            aria-hidden="true"
            className="absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-[#11131C] bg-[#181B28] dark:border-[#353D5E]"
          />

          <div key={hoveredServer.id} className="vosk-rail-tooltip-content">
            {/* Server Header */}
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-[#CBD3F2]" />
              <span className="truncate font-display text-sm font-extrabold tracking-tight text-white">
                {hoveredServer.name}
              </span>
            </div>

            {/* Voice Users Row */}
            {hoveredVoiceMembers.length > 0 && (
              <div className="mt-2.5 flex items-center gap-2.5">
                <Volume2 className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <div className="flex items-center">
                  <div className="flex -space-x-2">
                    {hoveredVoiceMembers.slice(0, 5).map((m) => (
                      <img
                        key={`vh-${m.uid}`}
                        src={m.avatar}
                        alt={m.displayName}
                        className="h-6 w-6 rounded-full border-2 border-[#181B28] bg-white object-cover"
                      />
                    ))}
                  </div>
                  <span className="ml-1 inline-flex h-6 min-w-[26px] items-center justify-center rounded-full border border-white/10 bg-[#0D1017] px-2 font-mono text-[11px] font-extrabold text-white tabular-nums">
                    {hoveredVoiceMembers.length > 5
                      ? `+${hoveredVoiceMembers.length - 5}`
                      : hoveredVoiceMembers.length}
                  </span>
                </div>
              </div>
            )}

            {/* Screen Sharing Users Row */}
            {hoveredScreenMembers.length > 0 && (
              <div className="mt-2 flex items-center gap-2.5">
                <MonitorUp className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <div className="flex items-center">
                  <div className="flex -space-x-2">
                    {hoveredScreenMembers.slice(0, 5).map((m) => (
                      <img
                        key={`sh-${m.uid}`}
                        src={m.avatar}
                        alt={m.displayName}
                        className="h-6 w-6 rounded-full border-2 border-[#181B28] bg-white object-cover"
                      />
                    ))}
                  </div>
                  <span className="ml-1 inline-flex h-6 min-w-[26px] items-center justify-center rounded-full border border-white/10 bg-[#0D1017] px-2 font-mono text-[11px] font-extrabold text-white tabular-nums">
                    {hoveredScreenMembers.length > 5
                      ? `+${hoveredScreenMembers.length - 5}`
                      : hoveredScreenMembers.length}
                  </span>
                </div>
              </div>
            )}

            {/* Fallback when nobody is in voice yet */}
            {hoveredVoiceMembers.length === 0 && (
              <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-[#94A3B8]">
                <Users className="h-3.5 w-3.5 shrink-0 text-[#48E58B]" />
                {hoveredOnlineMembers.length > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <div className="flex -space-x-1.5">
                      {hoveredOnlineMembers.slice(0, 4).map((m) => (
                        <img
                          key={`oh-${m.uid}`}
                          src={m.avatar}
                          alt={m.displayName}
                          className="h-5 w-5 rounded-full border-2 border-[#181B28] bg-white object-cover"
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#CBD3F2] tabular-nums">
                      {hoveredOnlineMembers.length} online
                    </span>
                  </div>
                ) : (
                  <span>No one in voice yet</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
