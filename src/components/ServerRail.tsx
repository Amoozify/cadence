import React from 'react';
import { Plus } from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';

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
  unreadDmNotifications?: UnreadDmNotification[];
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
  unreadDmNotifications = [],
  onSelectHome,
  onSelectDm,
  onSelectServer,
  onOpenCreateServer,
}) => {
  return (
    <aside
      aria-label="Servers"
      className="flex h-full w-[72px] shrink-0 flex-col items-center border-r-2 border-[#11131C] bg-[#C8CEFF] py-3.5"
    >
      {/* Home / Direct Messages */}
      <div className="relative flex items-center">
        {isHomeActive && (
          <span
            aria-hidden="true"
            className="absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C]"
          />
        )}
        <button
          type="button"
          onClick={onSelectHome}
          aria-label="Direct Messages and Friends"
          title="Direct Messages"
          className={`ink-btn flex h-11 w-11 items-center justify-center overflow-hidden bg-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] ${
            isHomeActive
              ? 'rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF]'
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
                className="absolute -left-3 h-4 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C]"
              />
              <button
                type="button"
                onClick={() => onSelectDm?.(peer.uid)}
                aria-label={`${peer.displayName} sent ${count} unread message(s)`}
                title={`${peer.displayName} · +${count} new DM`}
                className="ink-btn relative flex h-11 w-11 items-center justify-center rounded-xl bg-white p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C]"
              >
                <img
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="h-full w-full rounded-lg object-cover"
                />
                <span className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] tabular-nums">
                  +{count > 99 ? '99' : count}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className="my-3 h-[2px] w-7 rounded-full bg-[#11131C]/25"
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
          const colorClass = SERVER_COLORS[idx % SERVER_COLORS.length];

          return (
            <div key={srv.id} className="relative flex items-center">
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute -left-3 h-6 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C]"
                />
              ) : (
                unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-3 h-3.5 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#F43F5E]"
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
                    ? `${srv.name} (+${unreadCount} unread)`
                    : srv.name
                }
                className={`ink-btn relative flex h-11 w-11 items-center justify-center font-display text-xs font-extrabold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] ${colorClass} ${
                  isActive
                    ? 'rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF]'
                    : 'rounded-full'
                }`}
              >
                <span>{srv.shortCode}</span>
                {unreadCount > 0 && (
                  <span
                    className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[9px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] tabular-nums"
                    title={`+${unreadCount} unread message(s)`}
                  >
                    +{unreadCount > 99 ? '99' : unreadCount}
                  </span>
                )}
                {activeVoiceCount > 0 && (
                  <span
                    className="absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-1 font-mono text-[9px] font-bold text-[#11131C] tabular-nums"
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
          className="ink-btn mt-1 flex h-11 w-11 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C]"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
        </button>
      </nav>
    </aside>
  );
};
