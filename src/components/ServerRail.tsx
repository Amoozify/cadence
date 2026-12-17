import React from 'react';
import { MessageSquare, Plus } from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';

interface ServerRailProps {
  servers: DiscordServer[];
  members: MemberPresence[];
  activeServerId: string | null;
  isHomeActive: boolean;
  onSelectHome: () => void;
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
  onSelectHome,
  onSelectServer,
  onOpenCreateServer,
}) => {
  return (
    <aside
      aria-label="Servers"
      className="flex h-full w-[72px] shrink-0 flex-col items-center border-r-2 border-[#11131C] bg-[#C8CEFF] py-3.5"
    >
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
          className={`ink-btn flex h-11 w-11 items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] ${
            isHomeActive
              ? 'rounded-xl bg-[#4B55F6] text-white'
              : 'rounded-full bg-[#4B55F6] text-white'
          }`}
        >
          <MessageSquare className="h-5 w-5" />
        </button>
      </div>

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
          const colorClass = SERVER_COLORS[idx % SERVER_COLORS.length];

          return (
            <div key={srv.id} className="relative flex items-center">
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute -left-3 h-6 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C]"
                />
              )}
              <button
                type="button"
                onClick={() => onSelectServer(srv.id)}
                aria-label={`Open ${srv.name}`}
                aria-current={isActive ? 'page' : undefined}
                title={srv.name}
                className={`ink-btn relative flex h-11 w-11 items-center justify-center font-display text-xs font-extrabold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] ${colorClass} ${
                  isActive
                    ? 'rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF]'
                    : 'rounded-full'
                }`}
              >
                <span>{srv.shortCode}</span>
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
