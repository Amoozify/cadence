import React, { useState } from 'react';
import { Disc3, Globe, MonitorUp, Plus, Tv, Users, Volume2 } from 'lucide-react';
import { ReelsIcon } from './ReelsIcon';
import { GamesIcon } from './GamesIcon';
import { VoskWorldIcon } from './VoskWorldIcon';
import { DiscordServer, MemberPresence } from '../types/voice';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';
import { SantaHatSvg } from './ChristmasThemeOverlay';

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
  christmasMode?: boolean;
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
  christmasMode = true,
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
    setHoveredServerState({
      serverId,
      left: rect.right + 12,
      top: clampedTop,
    });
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
      className={`flex h-full w-[72px] shrink-0 flex-col items-center border-r-2 border-[#11131C] py-3.5 dark:border-[#323958] ${
        christmasMode
          ? 'bg-[#D3E8F6] dark:bg-[#0D1A21]'
          : 'bg-[#C8CEFF] dark:bg-[#131622]'
      }`}
    >
      {/* Home / Direct Messages */}
      <div className="relative flex items-center">
        {isHomeActive && (
          <span
            aria-hidden="true"
            className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
          />
        )}
        {christmasMode && (
          <SantaHatSvg className="pointer-events-none absolute -top-3.5 -right-1 z-20 h-6 w-7 rotate-[16deg]" />
        )}
        <button
          type="button"
          onClick={onSelectHome}
          aria-label="Direct Messages and Friends"
          title="Direct Messages"
          className={`ink-btn flex h-11 w-11 items-center justify-center overflow-hidden bg-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:bg-[#242A42] dark:focus-visible:ring-[#8B95FF] ${
            isHomeActive
              ? christmasMode
                ? 'rounded-xl ring-2 ring-[#DC2626] ring-offset-2 ring-offset-[#D3E8F6] dark:ring-[#F87171] dark:ring-offset-[#0D1A21]'
                : 'rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#8B95FF] dark:ring-offset-[#131622]'
              : 'rounded-full'
          }`}
        >
          <img
            src={CADENCE_LOGO_SRC}
            alt="Voskchat Home"
            className="h-9 w-9 object-contain"
          />
        </button>
      </div>

      {/* Discord-style Unread DM Sender Bubbles */}
      {unreadDmNotifications.length > 0 && (
        <div
          className="mt-2.5 flex flex-col items-center gap-2.5"
          aria-label="Unread direct messages"
        >
          {unreadDmNotifications.map(({ peer, count }) => (
            <div key={peer.uid} className="relative flex items-center">
              <span
                aria-hidden="true"
                className="absolute -left-3 h-4 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
              />
              <button
                type="button"
                onClick={() => onSelectDm?.(peer.uid)}
                aria-label={`${peer.displayName} sent ${count} unread message(s)`}
                title={`${peer.displayName} · +${count} new DM`}
                className="ink-btn relative flex h-11 w-11 items-center justify-center rounded-xl bg-white p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:bg-[#242A42] dark:focus-visible:ring-[#8B95FF]"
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
        className="my-3 h-[2px] w-7 rounded-full bg-[#11131C]/25 dark:bg-white/20"
        aria-hidden="true"
      />

      <nav
        className="flex flex-1 flex-col items-center gap-3 overflow-y-auto px-2 py-1"
        aria-label="Server list"
        onScroll={() => setHoveredServerState(null)}
      >
        {servers.map((srv, idx) => {
          const isActive = !isHomeActive && srv.id === activeServerId;
          const activeVoiceCount = members.filter(
            (m) => m.activeVoiceServerId === srv.id && m.activeVoiceChannelId !== ''
          ).length;
          const unreadCount = unreadByServer[srv.id] ?? 0;
          const mentionCount = mentionUnreadByServer[srv.id] ?? 0;
          const colorClass = SERVER_COLORS[idx % SERVER_COLORS.length];

          return (
            <div key={srv.id} className="relative flex items-center">
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute -left-3 h-6 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
                />
              ) : (
                unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute -left-3 h-3.5 w-1.5 rounded-r border-y border-r border-[#11131C] dark:border-[#07090E] ${
                      mentionCount > 0 ? 'bg-[#FDE047]' : 'bg-[#F43F5E]'
                    }`}
                  />
                )
              )}
              <button
                type="button"
                onClick={() => onSelectServer(srv.id)}
                onMouseEnter={(e) => showServerHover(srv.id, e.currentTarget)}
                onMouseLeave={() =>
                  setHoveredServerState((cur) =>
                    cur?.serverId === srv.id ? null : cur
                  )
                }
                onFocus={(e) => showServerHover(srv.id, e.currentTarget)}
                onBlur={() =>
                  setHoveredServerState((cur) =>
                    cur?.serverId === srv.id ? null : cur
                  )
                }
                aria-label={`Open ${srv.name}${
                  unreadCount > 0 ? ` (${unreadCount} unread)` : ''
                }`}
                aria-current={isActive ? 'page' : undefined}
                className={`ink-btn relative flex h-11 w-11 items-center justify-center font-display focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${
                  /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(srv.shortCode)
                    ? 'text-[14px] font-bold tracking-normal leading-none'
                    : 'text-xs font-extrabold tracking-tight'
                } ${
                  srv.iconUrl
                    ? 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                    : colorClass
                } ${
                  isActive
                    ? 'rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#8B95FF] dark:ring-offset-[#131622]'
                    : 'rounded-full'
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
                  <span
                    dir="auto"
                    className={
                      /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(srv.shortCode)
                        ? 'px-0.5 leading-none'
                        : undefined
                    }
                  >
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
          className="ink-btn mt-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF]"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
        </button>

        {onSelectExplore && (
          <>
            <div
              className="my-0.5 h-[2px] w-7 rounded-full bg-[#11131C]/20 dark:bg-white/15"
              aria-hidden="true"
            />
            <div className="relative flex items-center">
              {isExploreActive && (
                <span
                  aria-hidden="true"
                  className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#FDE047]"
                />
              )}
              <button
                type="button"
                onClick={onSelectExplore}
                aria-label="Explore Pulse"
                title="Explore Pulse"
                aria-current={isExploreActive ? 'page' : undefined}
                className={`ink-btn flex h-11 w-11 items-center justify-center bg-gradient-to-br from-[#FF9F43] via-[#F43F5E] to-[#6366F1] text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#FDE047] ${
                  isExploreActive
                    ? 'rounded-xl ring-2 ring-[#FDE047] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#FDE047] dark:ring-offset-[#131622]'
                    : 'rounded-full'
                }`}
              >
                <ReelsIcon
                  className={`h-[22px] w-[22px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)] transition-transform duration-200 ${
                    isExploreActive ? 'scale-105' : ''
                  }`}
                />
              </button>
            </div>
          </>
        )}

        {onSelectMusic && (
          <div className="relative flex items-center">
            {isMusicActive && (
              <span
                aria-hidden="true"
                className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#48E58B]"
              />
            )}
            <button
              type="button"
              onClick={onSelectMusic}
              aria-label="Music Player"
              title="Music Player"
              aria-current={isMusicActive ? 'page' : undefined}
              className={`ink-btn relative flex h-11 w-11 items-center justify-center bg-gradient-to-br from-[#10B981] via-[#34D399] to-[#48E58B] text-[#11131C] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#48E58B] ${
                isMusicActive
                  ? 'rounded-xl ring-2 ring-[#48E58B] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#48E58B] dark:ring-offset-[#131622]'
                  : 'rounded-full'
              }`}
            >
              <Disc3
                className={`h-[22px] w-[22px] stroke-[2.25] transition-transform duration-200 ${
                  isMusicPlaying ? 'vosk-spin-vinyl' : ''
                } ${isMusicActive ? 'scale-105' : ''}`}
              />
              {isMusicPlaying && (
                <span
                  aria-label="Playing"
                  className="absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center gap-[1.5px] rounded-full border-[1.5px] border-[#11131C] bg-[#11131C] px-1 dark:border-[#07090E]"
                >
                  <span
                    className="h-2 w-[2px] rounded-sm bg-[#48E58B] vosk-eq-bar"
                    style={{ animationDuration: '0.62s' }}
                  />
                  <span
                    className="h-2 w-[2px] rounded-sm bg-[#48E58B] vosk-eq-bar"
                    style={{ animationDelay: '160ms', animationDuration: '0.52s' }}
                  />
                  <span
                    className="h-2 w-[2px] rounded-sm bg-[#48E58B] vosk-eq-bar"
                    style={{ animationDelay: '280ms', animationDuration: '0.72s' }}
                  />
                </span>
              )}
            </button>
          </div>
        )}

        {onSelectMovies && (
          <div className="relative flex items-center">
            {isMoviesActive && (
              <span
                aria-hidden="true"
                className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#38BDF8]"
              />
            )}
            <button
              type="button"
              onClick={onSelectMovies}
              aria-label="Movies & TV"
              title="Movies & TV"
              aria-current={isMoviesActive ? 'page' : undefined}
              className={`ink-btn relative flex h-11 w-11 items-center justify-center bg-gradient-to-br from-[#38BDF8] via-[#6366F1] to-[#A855F7] text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#38BDF8] ${
                isMoviesActive
                  ? 'rounded-xl ring-2 ring-[#38BDF8] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#38BDF8] dark:ring-offset-[#131622]'
                  : 'rounded-full'
              }`}
            >
              <Tv
                className={`h-[21px] w-[21px] stroke-[2.25] drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)] transition-transform duration-200 ${
                  isMoviesActive ? 'scale-105' : ''
                }`}
              />
            </button>
          </div>
        )}

        {onSelectGames && (
          <div className="relative flex items-center">
            {isGamesActive && (
              <span
                aria-hidden="true"
                className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#FB7185]"
              />
            )}
            <button
              type="button"
              onClick={onSelectGames}
              aria-label="Games Arcade"
              title="Games Arcade"
              aria-current={isGamesActive ? 'page' : undefined}
              className={`ink-btn relative flex h-11 w-11 items-center justify-center bg-gradient-to-br from-[#FB923C] via-[#F43F5E] to-[#DB2777] text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#FB7185] ${
                isGamesActive
                  ? 'rounded-xl ring-2 ring-[#FB7185] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#FB7185] dark:ring-offset-[#131622]'
                  : 'rounded-full'
              }`}
            >
              <GamesIcon
                className={`h-[22px] w-[22px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)] transition-transform duration-200 ${
                  isGamesActive ? 'scale-105' : ''
                }`}
              />
            </button>
          </div>
        )}

        {onSelectWorld && (
          <div className="relative flex items-center">
            {isWorldActive && (
              <span
                aria-hidden="true"
                className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#48E58B]"
              />
            )}
            <button
              type="button"
              onClick={onSelectWorld}
              aria-label="Vosk World"
              title="Vosk World"
              aria-current={isWorldActive ? 'page' : undefined}
              className={`ink-btn group relative flex h-11 w-11 items-center justify-center overflow-hidden bg-[#38BDF8] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#48E58B] ${
                isWorldActive
                  ? 'rounded-xl ring-2 ring-[#48E58B] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#48E58B] dark:ring-offset-[#131622]'
                  : 'rounded-full'
              }`}
            >
              <VoskWorldIcon active={isWorldActive} className="h-full w-full" />
            </button>
          </div>
        )}
      </nav>

      {/* Discord-style Floating Server Activity Hover Popover */}
      {hoveredServer && hoveredServerState && (
        <div
          role="tooltip"
          style={{
            left: hoveredServerState.left,
            top: hoveredServerState.top,
          }}
          className="pointer-events-none fixed z-[80] w-max max-w-[260px] -translate-y-1/2 rounded-xl border-2 border-[#11131C] bg-[#181B28] px-3.5 py-2.5 text-[#F1F4FF] shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C]"
        >
          {/* Left pointer notch */}
          <span
            aria-hidden="true"
            className="absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-[#11131C] bg-[#181B28] dark:border-[#353D5E]"
          />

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
      )}
    </aside>
  );
};
