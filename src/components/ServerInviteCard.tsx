import React, { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Loader2 } from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import { supabaseDb } from '../lib/supabaseDb';
import { getServerBadgeTone, getServerInitial } from '../utils/serverBadge';

interface ServerInviteCardProps {
  inviteCode: string;
  servers?: DiscordServer[];
  allMembers?: MemberPresence[];
  selfUid: string;
  joining: boolean;
  error?: string;
  onJoin: (code: string) => Promise<void>;
}

const previewCache = new Map<string, DiscordServer | null>();

export const ServerInviteCard: React.FC<ServerInviteCardProps> = ({
  inviteCode,
  servers = [],
  allMembers = [],
  selfUid,
  joining,
  error,
  onJoin,
}) => {
  const normalizedCode = inviteCode.trim().toLowerCase();

  const localServer = useMemo(
    () =>
      servers.find((s) => s.inviteCode.toLowerCase() === normalizedCode) ?? null,
    [servers, normalizedCode]
  );

  const [fetchedServer, setFetchedServer] = useState<DiscordServer | null>(() =>
    previewCache.has(normalizedCode)
      ? previewCache.get(normalizedCode) ?? null
      : null
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    if (localServer) return;
    if (previewCache.has(normalizedCode)) {
      setFetchedServer(previewCache.get(normalizedCode) ?? null);
      return;
    }
    let cancelled = false;
    void supabaseDb
      .lookupServerByInvite(normalizedCode)
      .then((srv) => {
        previewCache.set(normalizedCode, srv);
        if (!cancelled) setFetchedServer(srv);
      })
      .catch(() => {
        previewCache.set(normalizedCode, null);
      });
    return () => {
      cancelled = true;
    };
  }, [localServer, normalizedCode]);

  const server = localServer ?? fetchedServer;
  const isMember = Boolean(
    server && (server.memberIds.includes(selfUid) || server.ownerId === selfUid)
  );

  const { memberCount, onlineCount } = useMemo(() => {
    if (!server) return { memberCount: 0, onlineCount: 0 };
    const humanMembers = allMembers.filter((m) => !m.isBot);
    const scoped = server.isPublic
      ? humanMembers
      : humanMembers.filter(
          (m) => m.uid === server.ownerId || server.memberIds.includes(m.uid)
        );
    const total = Math.max(
      server.memberIds.length,
      scoped.length,
      server.ownerId ? 1 : 0
    );
    const online = scoped.filter((m) => m.status !== 'offline').length;
    return { memberCount: total, onlineCount: online };
  }, [server, allMembers]);

  const showIconImg = Boolean(server?.iconUrl && !imgFailed);
  const displayName = server?.name || 'Server Invite';
  const serverInitial = getServerInitial(displayName, server?.shortCode);
  const badgeTone = getServerBadgeTone(server?.id || normalizedCode);
  const description = server?.welcomeMessage?.trim() || '';

  return (
    <div className="mt-2 w-full max-w-[360px] overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#232634] text-white shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1E2130] dark:shadow-[4px_4px_0px_#06070C]">
      {/* Subtle banner strip at top matching Discord's invite embed */}
      <div className="relative h-14 w-full overflow-hidden bg-gradient-to-b from-[#3A3F54] via-[#272A39] to-[#1E2130]">
        {showIconImg && (
          <img
            src={server!.iconUrl}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-125 object-cover opacity-35 blur-md"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-[#1E2130]/95" />
      </div>

      {/* Body with overlapping server icon */}
      <div className="px-4 pb-4">
        <div className="relative -mt-8 mb-2.5 flex items-end justify-between">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[4px] border-[#232634] shadow-md dark:border-[#1E2130] ${
              showIconImg ? 'bg-[#232634] dark:bg-[#1E2130]' : badgeTone.staticClass
            }`}
          >
            {showIconImg ? (
              <img
                src={server!.iconUrl}
                alt={displayName}
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span dir="auto" className="font-display text-2xl font-bold leading-none">
                {serverInitial}
              </span>
            )}
          </div>
          <span className="mb-1 rounded-md border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[10px] font-bold text-[#9BA4C4]">
            {normalizedCode}
          </span>
        </div>

        {/* Server Name + badge */}
        <div className="flex items-center gap-1.5">
          <h4 className="truncate font-display text-[17px] font-black leading-tight text-white">
            {displayName}
          </h4>
          {server && (
            <BadgeCheck className="h-4 w-4 shrink-0 text-[#48E58B]" />
          )}
        </div>

        {/* Online & Member counts */}
        {server ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#B8C1D9]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#48E58B]" />
              <span className="tabular-nums">{onlineCount} Online</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#80848E]" />
              <span className="tabular-nums">
                {memberCount} {memberCount === 1 ? 'Member' : 'Members'}
              </span>
            </span>
          </div>
        ) : (
          <p className="mt-1 text-xs font-medium text-[#9BA4C4]">
            You&apos;ve been invited to join a server
          </p>
        )}

        {/* Description / welcome message */}
        {description && (
          <p className="mt-2 line-clamp-2 text-xs font-medium leading-relaxed text-[#CBD3F2]">
            {description}
          </p>
        )}

        {error && (
          <p className="mt-2 text-[11px] font-bold text-[#FB7185]">{error}</p>
        )}

        <button
          type="button"
          disabled={joining}
          onClick={() => void onJoin(normalizedCode)}
          className={`mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] py-2 font-display text-sm font-black transition-all active:translate-y-0.5 disabled:opacity-65 ${
            isMember
              ? 'bg-[#2E344D] text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#3A4260]'
              : 'bg-[#23A55A] text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#1E924F]'
          }`}
        >
          {joining ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Joining...</span>
            </>
          ) : isMember ? (
            <span>Go to Server</span>
          ) : (
            <span>Join</span>
          )}
        </button>
      </div>
    </div>
  );
};
