import React from 'react';
import { Plus } from 'lucide-react';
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
  isHomeActive: boolean;
  unreadByServer?: Record<string, number>;
  mentionUnreadByServer?: Record<string, number>;
  unreadDmNotifications?: UnreadDmNotification[];
  christmasMode?: boolean;
  onSelectHome: () => void;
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
  isHomeActive,
  unreadByServer = {},
  mentionUnreadByServer = {},
  unreadDmNotifications = [],
  christmasMode = true,
  onSelectHome,
  onSelectDm,
  onSelectServer,
  onOpenCreateServer,
}) => {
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
                aria-label={`Open ${srv.name}${
                  unreadCount > 0 ? ` (${unreadCount} unread)` : ''
                }`}
                aria-current={isActive ? 'page' : undefined}
                title={
                  unreadCount > 0
                    ? `${srv.name} (${mentionCount > 0 ? '@' : '+'}${unreadCount} unread)`
                    : srv.name
                }
                className={`ink-btn relative flex h-11 w-11 items-center justify-center font-display text-xs font-extrabold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${
                  srv.iconUrl
                    ? 'bg-white p-0.5 text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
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
                      className="h-full w-full object-contain"
                    />
                  </span>
                ) : (
                  <span>{srv.shortCode}</span>
                )}
                {unreadCount > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1.5 flex h-4 min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] px-1 font-mono text-[9px] font-extrabold shadow-[1px_1px_0px_#11131C] tabular-nums dark:border-[#07090E] ${
                      mentionCount > 0
                        ? 'bg-[#FDE047] text-[#11131C]'
                        : 'bg-[#F43F5E] text-white'
                    }`}
                    title={`${mentionCount > 0 ? '@' : '+'}${unreadCount} unread message(s)`}
                  >
                    {mentionCount > 0 ? '@' : '+'}
                    {unreadCount > 99 ? '99' : unreadCount}
                  </span>
                )}
                {activeVoiceCount > 0 && (
                  <span
                    className="absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-1 font-mono text-[9px] font-bold text-[#11131C] tabular-nums dark:border-[#07090E]"
                    title={`${activeVoiceCount} in voice`}
                  >
                    {activeVoiceCount}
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
      </nav>
    </aside>
  );
};
