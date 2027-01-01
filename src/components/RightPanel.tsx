import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Gamepad2,
  Globe,
  Headphones,
  MoreHorizontal,
  Music2,
  UserCheck,
  UserPlus,
  UserX,
  Volume2,
  X,
} from 'lucide-react';
import {
  DiscordServer,
  FriendRelation,
  MemberPresence,
} from '../types/voice';
import {
  HIPHOP_BOT_UID,
  METAL_BOT_UID,
  POP_BOT_UID,
  ROCK_BOT_UID,
  computeMutualServers,
} from '../utils/onboardingValidation';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge, ProfileBadgeTray, VoskPlusBadge } from './OwnerBadge';
import { resolveProfileThemeStyle } from '../utils/profileThemes';
import { ListeningActivityCard } from './ListeningActivityCard';
import { GameActivityCard, GameCoverThumb } from './GameActivityCard';
import {
  getMemberHighestHoistedRole,
  getMemberHighestRole,
  getRolesSortedDesc,
} from '../lib/rolesEngine';
import { getServerBadgeTone, getServerInitial } from '../utils/serverBadge';
import {
  ServerWorldOccupant,
  subscribeServerWorldPresence,
} from '../lib/serverWorldNet';

interface RightPanelProps {
  mode: 'friends' | 'dm' | 'server';
  members: MemberPresence[];
  servers: DiscordServer[];
  activeServer?: DiscordServer | null;
  selfUid: string;
  dmPeer?: MemberPresence | null;
  relations?: FriendRelation[];
  onSendFriendRequest?: (targetUid: string) => Promise<void>;
  onAcceptFriend?: (relationId: string) => void;
  onRemoveRelation?: (relationId: string) => void;
  onSelectServer?: (serverId: string) => void;
  onOpenServerWorld?: (server: DiscordServer) => void;
  onOpenMusic?: () => void;
  onJoinVoice: (serverId: string, channelId: string) => void;
  onInspectMember: (member: MemberPresence) => void;
  onContextMenuMember?: (member: MemberPresence, event: React.MouseEvent) => void;
  onCloseMobile: () => void;
  isLoading?: boolean;
  typingUids?: Record<string, boolean>;
}

const STATUS_DOT: Record<MemberPresence['status'], string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

const STATUS_LABEL: Record<MemberPresence['status'], string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do Not Disturb',
  offline: 'Offline',
};

function formatMemberSince(createdAt?: string): string | null {
  if (!createdAt) return null;
  const ms = Date.parse(createdAt);
  if (!Number.isFinite(ms)) return null;
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return null;
  }
}

export const RightPanel: React.FC<RightPanelProps> = ({
  mode,
  members,
  servers,
  activeServer = null,
  selfUid,
  dmPeer,
  relations = [],
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveRelation,
  onSelectServer,
  onOpenServerWorld,
  onOpenMusic,
  onJoinVoice,
  onInspectMember,
  onContextMenuMember,
  onCloseMobile,
  isLoading = false,
  typingUids = {},
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [showMutualList, setShowMutualList] = useState(false);
  const [note, setNote] = useState('');
  const [memberFilterTab, setMemberFilterTab] = useState<'all' | 'bots'>('all');
  const [worldOccupantsByServer, setWorldOccupantsByServer] = useState<
    Record<string, ServerWorldOccupant[]>
  >({});

  const serverIdsKey = servers
    .slice(0, 20)
    .map((s) => s.id)
    .sort()
    .join('|');

  useEffect(() => {
    if (mode !== 'friends' || !serverIdsKey) return;
    const ids = serverIdsKey.split('|').filter(Boolean);
    const unsubs = ids.map((serverId) =>
      subscribeServerWorldPresence(serverId, (occupants) => {
        setWorldOccupantsByServer((prev) => {
          const curr = prev[serverId];
          if (
            curr &&
            curr.length === occupants.length &&
            curr.every(
              (item, idx) =>
                item.uid === occupants[idx]?.uid &&
                item.displayName === occupants[idx]?.displayName
            )
          ) {
            return prev;
          }
          return { ...prev, [serverId]: occupants };
        });
      })
    );
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [mode, serverIdsKey]);

  useEffect(() => {
    setMoreOpen(false);
    setShowMutualList(false);
    if (!dmPeer) return;
    try {
      setNote(window.localStorage.getItem(`cadence_note_${dmPeer.uid}`) ?? '');
    } catch {
      setNote('');
    }
  }, [dmPeer?.uid]);

  if (mode === 'dm' && dmPeer) {
    const isSelf = dmPeer.uid === selfUid;
    const isBot = Boolean(dmPeer.isBot);
    const relation = relations.find(
      (r) =>
        (r.fromUid === selfUid && r.toUid === dmPeer.uid) ||
        (r.toUid === selfUid && r.fromUid === dmPeer.uid)
    );
    const isFriend = relation?.status === 'accepted';
    const isPending = relation?.status === 'pending';
    const isIncomingPending = isPending && relation?.toUid === selfUid;
    const mutualServers = isBot
      ? servers.filter((s) => s.id === dmPeer.activeVoiceServerId)
      : computeMutualServers(servers, selfUid, dmPeer.uid);
    const memberSinceLabel = formatMemberSince(dmPeer.createdAt);
    const profileThemeStyle = resolveProfileThemeStyle(dmPeer.profileTheme);
    const themedCardStyle = profileThemeStyle
      ? {
          backgroundColor: profileThemeStyle.surfaceBg,
          borderColor: profileThemeStyle.surfaceBorder,
          color: profileThemeStyle.textColor,
        }
      : undefined;

    const peerVoiceSrv = dmPeer.activeVoiceServerId
      ? servers.find((s) => s.id === dmPeer.activeVoiceServerId)
      : null;
    const peerVoiceCh = peerVoiceSrv?.voiceChannels.find(
      (v) => v.id === dmPeer.activeVoiceChannelId
    );

    const handleCopyId = async () => {
      try {
        await navigator.clipboard.writeText(dmPeer.uid);
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 1800);
      } catch {
        setCopiedId(false);
      }
    };

    const handleNoteChange = (val: string) => {
      setNote(val);
      try {
        window.localStorage.setItem(`cadence_note_${dmPeer.uid}`, val);
      } catch {
        // Ignore storage errors
      }
    };

    return (
      <aside
        aria-label={`${dmPeer.displayName} profile sidebar`}
        style={
          profileThemeStyle
            ? {
                backgroundImage: profileThemeStyle.cardBackground,
                color: profileThemeStyle.textColor,
                borderColor: profileThemeStyle.isDarkText
                  ? '#11131C'
                  : profileThemeStyle.accent,
              }
            : undefined
        }
        className="flex h-full w-72 shrink-0 flex-col border-l-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#F1F4FF]"
      >
        {/* Scrollable Banner + Profile Details */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {/* Top Banner */}
          <div
            className="relative h-24 border-b-2 border-[#11131C] bg-[#A5AEFF] bg-cover bg-center dark:border-[#323958] dark:bg-[#2F379E]"
            style={
              dmPeer.banner
                ? { backgroundImage: `url(${dmPeer.banner})` }
                : profileThemeStyle
                ? { backgroundImage: profileThemeStyle.bannerBackground }
                : undefined
            }
          >
            {!dmPeer.banner && !profileThemeStyle && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden opacity-25"
                style={{
                  backgroundImage:
                    'radial-gradient(#4B55F6 1.5px, transparent 1.5px)',
                  backgroundSize: '12px 12px',
                }}
              />
            )}

            <div className="relative z-20 flex items-center justify-end gap-1.5 p-2.5">
              {!isSelf && !isBot && (
                <>
                  {isFriend ? (
                    <span
                      title="Friends"
                      className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E]"
                    >
                      <UserCheck className="h-4 w-4" />
                    </span>
                  ) : isIncomingPending && relation && onAcceptFriend ? (
                    <button
                      type="button"
                      onClick={() => onAcceptFriend(relation.id)}
                      aria-label="Accept friend request"
                      title="Accept Friend Request"
                      className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E]"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  ) : isPending ? (
                    <span
                      title="Friend Request Pending"
                      className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-white text-[#4B5270] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#B8C1E6]"
                    >
                      <Clock className="h-4 w-4" />
                    </span>
                  ) : (
                    onSendFriendRequest && (
                      <button
                        type="button"
                        onClick={() => void onSendFriendRequest(dmPeer.uid)}
                        aria-label={`Add ${dmPeer.displayName} as friend`}
                        title="Add Friend"
                        className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#4B55F6]"
                      >
                        <UserPlus className="h-4 w-4" />
                      </button>
                    )
                  )}
                </>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  aria-label="More user actions"
                  title="More"
                  className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white hover:bg-[#11131C]"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                {moreOpen && (
                  <div className="absolute right-0 top-9 z-30 w-44 overflow-hidden rounded-xl border-2 border-[#11131C] bg-white p-1 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[3px_3px_0px_#06070C]">
                    <button
                      type="button"
                      onClick={() => void handleCopyId()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
                    >
                      {copiedId ? (
                        <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-[#48E58B]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId ? 'Copied ID!' : 'Copy User ID'}</span>
                    </button>
                    {!isSelf && relation && onRemoveRelation && (
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveRelation(relation.id);
                          setMoreOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>
                          {isFriend ? 'Remove Friend' : 'Cancel Request'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close profile sidebar"
                className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924] lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Profile Details */}
          <div className="space-y-3 pb-4 pl-5 pr-4">
            <div className="relative z-10 flex items-start gap-3">
              <div className="relative -mt-10 shrink-0">
                <DecoratedAvatar
                  src={dmPeer.avatar}
                  alt={dmPeer.displayName}
                  decorationId={dmPeer.avatarDecoration}
                  sizeClass="h-[72px] w-[72px]"
                  imgClassName="border-[3px] border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
                  statusDotClass={STATUS_DOT[dmPeer.status]}
                  statusDotSizeClass="h-5 w-5 border-[3px]"
                  statusTitle={STATUS_LABEL[dmPeer.status]}
                />
              </div>

              {dmPeer.customStatus ? (
                <div
                  style={themedCardStyle}
                  className="mt-2 min-w-0 flex-1 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
                >
                  <p dir="auto" className="line-clamp-2 break-words">
                    {dmPeer.customStatus}
                  </p>
                </div>
              ) : (
                <div
                  style={themedCardStyle}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1 text-[11px] font-bold text-[#3B4260] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#CBD3F2] dark:shadow-[2px_2px_0px_#06070C]"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${STATUS_DOT[dmPeer.status]}`}
                  />
                  <span>{STATUS_LABEL[dmPeer.status]}</span>
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <h2
                    style={
                      profileThemeStyle
                        ? { color: profileThemeStyle.textColor }
                        : undefined
                    }
                    className="truncate font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                  >
                    {dmPeer.displayName}
                  </h2>
                  <ProfileBadgeTray
                    role={dmPeer.hubRole}
                    isOwner={dmPeer.isOwner}
                    voskPlusTier={dmPeer.voskPlusTier}
                    size="sm"
                  />
                </div>
                {isBot && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#11131C] bg-[#4B55F6] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white dark:border-[#07090E]">
                    <Bot className="h-2.5 w-2.5" />
                    BOT
                  </span>
                )}
                {isSelf && (
                  <span className="shrink-0 rounded border border-[#11131C] bg-[#A5AEFF] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                    YOU
                  </span>
                )}
                {isFriend && !isBot && (
                  <span className="shrink-0 rounded border border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E]">
                    FRIEND
                  </span>
                )}
              </div>
              <p
                style={
                  profileThemeStyle
                    ? { color: profileThemeStyle.subTextColor }
                    : undefined
                }
                className="mt-0.5 font-mono text-xs font-bold text-[#3B4260] dark:text-[#8E98C2]"
              >
                @{dmPeer.username}
              </p>
            </div>

            {/* About Me / Bio */}
            {dmPeer.aboutMe?.trim() && (
              <div
                style={themedCardStyle}
                className="rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
              >
                <p
                  style={
                    profileThemeStyle
                      ? { color: profileThemeStyle.subTextColor }
                      : undefined
                  }
                  className="text-[11px] font-bold text-[#4B5270] dark:text-[#9CA6CF]"
                >
                  About Me
                </p>
                <p
                  dir="auto"
                  style={
                    profileThemeStyle
                      ? { color: profileThemeStyle.textColor }
                      : undefined
                  }
                  className="mt-0.5 whitespace-pre-wrap break-words text-xs font-semibold leading-relaxed text-[#11131C] dark:text-[#E5EAFF]"
                >
                  {dmPeer.aboutMe.trim()}
                </p>
              </div>
            )}

            {/* Member Since */}
            {memberSinceLabel && (
              <div
                style={themedCardStyle}
                className="rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
              >
                <p
                  style={
                    profileThemeStyle
                      ? { color: profileThemeStyle.subTextColor }
                      : undefined
                  }
                  className="text-[11px] font-bold text-[#4B5270] dark:text-[#9CA6CF]"
                >
                  Member Since
                </p>
                <p
                  style={
                    profileThemeStyle
                      ? { color: profileThemeStyle.textColor }
                      : undefined
                  }
                  className="mt-0.5 text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                >
                  {memberSinceLabel}
                </p>
              </div>
            )}

            {/* Live PC Game Activity */}
            {dmPeer.gameActivity && (
              <GameActivityCard
                compact
                activity={dmPeer.gameActivity}
                styleOverride={themedCardStyle}
                textColor={profileThemeStyle?.textColor}
                subTextColor={profileThemeStyle?.subTextColor}
              />
            )}

            {/* Live Music Activity */}
            {(isSelf || dmPeer.listeningActivity) && (
              <ListeningActivityCard
                compact
                remoteActivity={isSelf ? undefined : dmPeer.listeningActivity}
                onOpenMusic={onOpenMusic}
                styleOverride={themedCardStyle}
                textColor={profileThemeStyle?.textColor}
                subTextColor={profileThemeStyle?.subTextColor}
              />
            )}

            {/* Mutual Servers Card */}
            <div
              style={themedCardStyle}
              className="rounded-xl border-2 border-[#11131C] bg-white p-3 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <button
                type="button"
                onClick={() => setShowMutualList((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-1.5">
                    {mutualServers.slice(0, 3).map((srv, i) => (
                      <span
                        key={srv.id}
                        title={srv.name}
                        dir="auto"
                        className={`flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold leading-none ${
                          getServerBadgeTone(srv.id, i).staticClass
                        }`}
                      >
                        {getServerInitial(srv.name, srv.shortCode)}
                      </span>
                    ))}
                  </div>
                  <span
                    style={
                      profileThemeStyle
                        ? { color: profileThemeStyle.textColor }
                        : undefined
                    }
                    className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                  >
                    {mutualServers.length} Mutual{' '}
                    {mutualServers.length === 1 ? 'Server' : 'Servers'}
                  </span>
                </div>
                {mutualServers.length > 0 && (
                  <span
                    style={
                      profileThemeStyle
                        ? { color: profileThemeStyle.subTextColor }
                        : undefined
                    }
                    className="font-mono text-[10px] font-bold text-[#4B55F6] dark:text-[#8B95FF]"
                  >
                    {showMutualList ? 'Hide' : 'View'}
                  </span>
                )}
              </button>

              {showMutualList && mutualServers.length > 0 && (
                <div className="mt-2.5 space-y-1.5 border-t border-[#11131C]/15 pt-2 dark:border-white/10">
                  {mutualServers.map((srv, i) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => onSelectServer?.(srv.id)}
                      className="flex w-full items-center gap-2 rounded-lg border border-[#11131C]/20 bg-[#ECEEFF] px-2 py-1.5 text-left text-xs font-bold text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
                    >
                      <span
                        dir="auto"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold leading-none ${
                          getServerBadgeTone(srv.id, i).staticClass
                        }`}
                      >
                        {getServerInitial(srv.name, srv.shortCode)}
                      </span>
                      <span className="truncate">{srv.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active Voice Channel Presence Card */}
            {peerVoiceSrv && peerVoiceCh && (
              <div
                style={themedCardStyle}
                className="rounded-xl border-2 border-[#11131C] bg-white p-3 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
              >
                <p
                  style={
                    profileThemeStyle
                      ? { color: profileThemeStyle.subTextColor }
                      : undefined
                  }
                  className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
                >
                  In Voice Channel
                </p>
                <button
                  type="button"
                  onClick={() => onJoinVoice(peerVoiceSrv.id, peerVoiceCh.id)}
                  className="mt-2 flex w-full items-center justify-between rounded-lg border-[1.5px] border-[#11131C] bg-[#A5AEFF] px-2.5 py-1.5 text-left text-xs font-bold text-[#11131C] hover:bg-[#48E58B] dark:border-[#07090E]"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {peerVoiceSrv.name} · {peerVoiceCh.name}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] font-extrabold uppercase">
                    Join
                  </span>
                </button>
              </div>
            )}

            {/* Personal Note Card */}
            <div
              style={themedCardStyle}
              className="rounded-xl border-2 border-[#11131C] bg-white p-3 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <label
                htmlFor={`dm-note-${dmPeer.uid}`}
                style={
                  profileThemeStyle
                    ? { color: profileThemeStyle.subTextColor }
                    : undefined
                }
                className="block font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]"
              >
                Note
              </label>
              <textarea
                id={`dm-note-${dmPeer.uid}`}
                rows={2}
                maxLength={200}
                value={note}
                onChange={(e) => handleNoteChange(e.target.value)}
                placeholder="Click to add a private note..."
                className="mt-1.5 w-full resize-none rounded-lg border border-[#11131C]/20 bg-[#ECEEFF]/60 px-2 py-1.5 text-xs font-medium text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:focus:border-[#8B95FF]"
              />
            </div>
          </div>
        </div>

        {/* Sticky Footer CTA matching Discord "View Full Profile" */}
        <div
          style={
            profileThemeStyle
              ? { borderColor: profileThemeStyle.surfaceBorder }
              : undefined
          }
          className="shrink-0 border-t-2 border-[#11131C]/15 p-3 dark:border-[#323958]"
        >
          <button
            type="button"
            onClick={() => onInspectMember(dmPeer)}
            className="ink-btn w-full rounded-xl bg-white py-2.5 text-xs font-extrabold text-[#11131C] hover:bg-[#A5AEFF] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:hover:bg-[#4B55F6]"
          >
            View Full Profile
          </button>
        </div>
      </aside>
    );
  }

  if (mode === 'friends') {
    const friendUidSet = new Set<string>();
    for (const r of relations) {
      if (r.status !== 'accepted') continue;
      if (r.fromUid === selfUid) friendUidSet.add(r.toUid);
      else if (r.toUid === selfUid) friendUidSet.add(r.fromUid);
    }

    const friendWorldServersByUid = new Map<string, DiscordServer[]>();
    for (const srv of servers) {
      const occupants = worldOccupantsByServer[srv.id];
      if (!occupants || occupants.length === 0) continue;
      for (const occ of occupants) {
        if (occ.uid === selfUid || !friendUidSet.has(occ.uid)) continue;
        const list = friendWorldServersByUid.get(occ.uid) ?? [];
        if (!list.some((s) => s.id === srv.id)) {
          list.push(srv);
          friendWorldServersByUid.set(occ.uid, list);
        }
      }
    }

    interface ActiveFriendEntry {
      member: MemberPresence;
      voiceServer: DiscordServer | null;
      voiceChannel: DiscordServer['voiceChannels'][number] | null;
      worldServers: DiscordServer[];
      isPlayingGame: boolean;
      isListeningMusic: boolean;
      priority: number;
    }

    const activeFriends: ActiveFriendEntry[] = [];
    for (const member of members) {
      if (member.uid === selfUid || member.isBot) continue;
      if (!friendUidSet.has(member.uid)) continue;

      const voiceServer = member.activeVoiceServerId
        ? servers.find((s) => s.id === member.activeVoiceServerId) ?? null
        : null;
      const voiceChannel =
        voiceServer && member.activeVoiceChannelId
          ? voiceServer.voiceChannels.find(
              (v) => v.id === member.activeVoiceChannelId
            ) ?? null
          : null;
      const worldServers = friendWorldServersByUid.get(member.uid) ?? [];
      const isPlayingGame =
        member.status !== 'offline' && Boolean(member.gameActivity?.name?.trim());
      const isListeningMusic =
        member.status !== 'offline' &&
        Boolean(
          member.listeningActivity?.isPlaying &&
            member.listeningActivity.title?.trim()
        );

      if (
        !voiceChannel &&
        worldServers.length === 0 &&
        !isPlayingGame &&
        !isListeningMusic
      ) {
        continue;
      }

      const priority =
        voiceChannel || worldServers.length > 0
          ? 0
          : isPlayingGame
          ? 1
          : 2;

      activeFriends.push({
        member,
        voiceServer,
        voiceChannel,
        worldServers,
        isPlayingGame,
        isListeningMusic,
        priority,
      });
    }

    activeFriends.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const aName = (a.member.displayName || a.member.username || '')
        .trim()
        .toLowerCase();
      const bName = (b.member.displayName || b.member.username || '')
        .trim()
        .toLowerCase();
      return aName.localeCompare(bName, 'en', { sensitivity: 'base' });
    });

    return (
      <aside
        aria-label="Active Now"
        className="flex h-full w-72 shrink-0 flex-col border-l-2 border-[#11131C] bg-[#D5DAFF] p-4 dark:border-[#323958] dark:bg-[#171B2A]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
            Active Now
          </h2>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close panel"
            className="flex h-7 w-7 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeFriends.length === 0 ? (
          <div className="rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 text-center shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]">
            <p className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              It&apos;s quiet for now...
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
              When a friend joins voice, enters a Server World, plays a game, or
              listens to music, you&apos;ll see them here.
            </p>
          </div>
        ) : (
          <div className="space-y-3 overflow-y-auto pr-0.5">
            {activeFriends.map(
              ({
                member,
                voiceServer,
                voiceChannel,
                worldServers,
                isPlayingGame,
                isListeningMusic,
              }) => {
                const subtitleParts: string[] = [];
                if (voiceChannel) subtitleParts.push('In Voice');
                if (worldServers.length > 0) subtitleParts.push('In Server World');
                if (isPlayingGame && member.gameActivity?.name) {
                  subtitleParts.push(`Playing ${member.gameActivity.name}`);
                } else if (isListeningMusic && member.listeningActivity?.title) {
                  subtitleParts.push(
                    `Listening to ${member.listeningActivity.title}`
                  );
                }

                return (
                  <div
                    key={member.uid}
                    onContextMenu={(e) => {
                      if (!onContextMenuMember) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onContextMenuMember(member, e);
                    }}
                    className="rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[2px_2px_0px_#06070C]"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectMember(member)}
                      className="flex w-full items-center gap-2.5 text-left"
                    >
                      <DecoratedAvatar
                        src={member.avatar}
                        alt={member.displayName}
                        decorationId={member.avatarDecoration}
                        sizeClass="h-9 w-9"
                        imgClassName="border-2 border-[#11131C] dark:border-[#07090E]"
                        statusDotClass={STATUS_DOT[member.status]}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {member.displayName}
                          </p>
                          <HubRoleBadge
                            role={member.hubRole}
                            isOwner={member.isOwner}
                            size="xs"
                          />
                          <VoskPlusBadge tier={member.voskPlusTier} size="xs" />
                        </div>
                        <p className="truncate text-[11px] font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                          {subtitleParts.join(' · ')}
                        </p>
                      </div>
                    </button>

                    <div className="mt-2.5 space-y-2 empty:hidden">
                      {voiceServer && voiceChannel && (
                        <button
                          type="button"
                          onClick={() => onJoinVoice(voiceServer.id, voiceChannel.id)}
                          className="group/join flex w-full items-center justify-between gap-2.5 rounded-xl border-2 border-[#11131C] bg-white p-2.5 text-left text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-colors hover:border-[#22C55E] hover:bg-[#F0FDF4] dark:border-[#323958] dark:bg-[#191D2E] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:border-[#48E58B]/65 dark:hover:bg-[#1F273B]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C]/15 bg-[#22C55E]/15 text-[#16A34A] dark:border-[#48E58B]/30 dark:bg-[#48E58B]/15 dark:text-[#48E58B]">
                              <Volume2 className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold leading-tight">
                                {voiceChannel.name}
                              </p>
                              <p className="mt-0.5 truncate text-[10.5px] font-medium text-[#5C647D] dark:text-[#949BA4]">
                                {voiceServer.name}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-colors group-hover/join:bg-[#34D399] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]">
                            Join
                          </span>
                        </button>
                      )}

                      {worldServers.map((worldSrv) => (
                        <button
                          key={worldSrv.id}
                          type="button"
                          onClick={() => {
                            if (onOpenServerWorld) {
                              onOpenServerWorld(worldSrv);
                            } else {
                              onSelectServer?.(worldSrv.id);
                            }
                          }}
                          className="group/world flex w-full items-center justify-between gap-2.5 rounded-xl border-2 border-[#11131C] bg-white p-2.5 text-left text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-colors hover:border-[#8B5CF6] hover:bg-[#F5F3FF] dark:border-[#323958] dark:bg-[#191D2E] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:border-[#A78BFA]/70 dark:hover:bg-[#221F3B]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C]/15 bg-[#8B5CF6]/15 text-[#7C3AED] dark:border-[#A78BFA]/30 dark:bg-[#A78BFA]/15 dark:text-[#C4B5FD]">
                              <Globe className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold leading-tight">
                                Server World
                              </p>
                              <p className="mt-0.5 truncate text-[10.5px] font-medium text-[#5C647D] dark:text-[#949BA4]">
                                {worldSrv.name}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg border-[1.5px] border-[#11131C] bg-[#C4B5FD] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-colors group-hover/world:bg-[#48E58B] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]">
                            Join
                          </span>
                        </button>
                      ))}

                      {isPlayingGame && (
                        <GameActivityCard
                          activity={member.gameActivity}
                          compact
                        />
                      )}

                      {isListeningMusic && (
                        <ListeningActivityCard
                          remoteActivity={member.listeningActivity}
                          onOpenMusic={onOpenMusic}
                          compact
                        />
                      )}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </aside>
    );
  }

  const compareMemberNames = (a: MemberPresence, b: MemberPresence) => {
    const aName = (a.displayName || a.username || a.uid).trim().toLowerCase();
    const bName = (b.displayName || b.username || b.uid).trim().toLowerCase();
    return (
      aName.localeCompare(bName, 'en', { sensitivity: 'base' }) ||
      a.uid.localeCompare(b.uid)
    );
  };
  const botMembers = members.filter((m) => Boolean(m.isBot));
  const onlineMembers = members
    .filter((m) => !m.isBot && m.status !== 'offline')
    .slice()
    .sort(compareMemberNames);
  const offlineMembers = members
    .filter((m) => !m.isBot && m.status === 'offline')
    .slice()
    .sort(compareMemberNames);
  const activeTab =
    botMembers.length > 0 && memberFilterTab === 'bots' ? 'bots' : 'all';

  return (
    <aside
      aria-label="Members"
      className="flex h-full w-64 shrink-0 flex-col border-l-2 border-[#11131C] bg-[#D5DAFF] p-4 dark:border-[#323958] dark:bg-[#171B2A]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
            {isLoading ? 'Members' : 'Members'}
          </h2>
          {isLoading && (
            <span className="rounded-md bg-[#BFC7F5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#3B4260] dark:bg-[#242A42] dark:text-[#8E98C2]">
              0
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close members"
          className="flex h-7 w-7 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isLoading ? (
        <div aria-busy="true" aria-label="Loading members" className="flex-1 space-y-3.5 overflow-hidden pt-2">
          {['w-28', 'w-24', 'w-32', 'w-20', 'w-28', 'w-24', 'w-30'].map((wClass, idx) => (
            <div key={idx} className="flex items-center gap-2.5">
              <div className="vosk-skeleton-pulse h-9 w-9 shrink-0 rounded-full bg-[#BFC7F5] dark:bg-[#252B43]" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className={`vosk-skeleton-pulse h-3 ${wClass} rounded-full bg-[#BFC7F5] dark:bg-[#2A314C]`} />
                <div className="vosk-skeleton-pulse h-2.5 w-16 rounded-full bg-[#C8CEFA]/80 dark:bg-[#21263B]" />
              </div>
            </div>
          ))}
        </div>
      ) : (
      <>
      {botMembers.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter members"
          className="mb-3 grid grid-cols-2 gap-1 rounded-xl border-2 border-[#11131C] bg-[#C8CEFF] p-1 dark:border-[#323958] dark:bg-[#131622]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setMemberFilterTab('all')}
            className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors ${
              activeTab === 'all'
                ? 'bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C]'
                : 'text-[#2A304A] hover:bg-white/60 dark:text-[#8E98C2] dark:hover:bg-[#242A42]'
            }`}
          >
            All ({onlineMembers.length + offlineMembers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bots'}
            onClick={() => setMemberFilterTab('bots')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors ${
              activeTab === 'bots'
                ? 'bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C]'
                : 'text-[#2A304A] hover:bg-white/60 dark:text-[#8E98C2] dark:hover:bg-[#242A42]'
            }`}
          >
            <Bot className="h-3 w-3" />
            <span>Bots ({botMembers.length})</span>
          </button>
        </div>
      )}

      <div className="flex-1 space-y-5 overflow-y-auto">
        {activeTab === 'all' && (() => {
          const hoistedRoles = activeServer
            ? getRolesSortedDesc(activeServer).filter(
                (r) => r.isHoisted && !r.isEveryone
              )
            : [];
          const buckets = new Map<string, { label: string; color?: string; members: MemberPresence[] }>();
          for (const role of hoistedRoles) {
            buckets.set(role.id, {
              label: role.name,
              color: role.color,
              members: [],
            });
          }
          const unhoistedOnline: MemberPresence[] = [];
          for (const m of onlineMembers) {
            const hoisted = activeServer
              ? getMemberHighestHoistedRole(activeServer, m.uid)
              : null;
            if (hoisted && buckets.has(hoisted.id)) {
              buckets.get(hoisted.id)!.members.push(m);
            } else {
              unhoistedOnline.push(m);
            }
          }
          const sections = [
            ...Array.from(buckets.entries())
              .filter(([, b]) => b.members.length > 0)
              .map(([id, b]) => ({ id, ...b })),
            ...(unhoistedOnline.length > 0
              ? [{ id: '__online__', label: 'Online', color: undefined, members: unhoistedOnline }]
              : []),
          ];

          return sections.map((section) => (
            <div key={section.id}>
              <p
                style={section.color ? { color: section.color } : undefined}
                className="mb-2 font-mono text-[11px] font-extrabold tracking-wider text-[#2A304A] uppercase tabular-nums dark:text-[#8E98C2]"
              >
                {section.label} — {section.members.length}
              </p>
              <ul className="space-y-1.5">
                {section.members.map((member) => {
                  const highestRole = activeServer
                    ? getMemberHighestRole(activeServer, member.uid)
                    : null;
                  return (
                    <li key={member.uid}>
                      <button
                        type="button"
                        onClick={() => onInspectMember(member)}
                        onContextMenu={(e) => {
                          if (!onContextMenuMember) return;
                          e.preventDefault();
                          e.stopPropagation();
                          onContextMenuMember(member, e);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                      >
                        <DecoratedAvatar
                          src={member.avatar}
                          alt={member.displayName}
                          decorationId={member.avatarDecoration}
                          sizeClass="h-8 w-8"
                          imgClassName="border-[1.5px] border-[#11131C] dark:border-[#07090E]"
                          statusDotClass={STATUS_DOT[member.status]}
                          isTyping={Boolean(typingUids[member.uid])}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1">
                            <span
                              style={
                                highestRole && !highestRole.isEveryone
                                  ? { color: highestRole.color }
                                  : undefined
                              }
                              className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                            >
                              {member.displayName}
                              {member.uid === selfUid ? ' (You)' : ''}
                            </span>
                            {highestRole?.icon && !highestRole.icon.startsWith('https://') && (
                              <span
                                title={highestRole.name}
                                className="shrink-0 text-[11px] leading-none"
                              >
                                {highestRole.icon}
                              </span>
                            )}
                            <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
                            <VoskPlusBadge tier={member.voskPlusTier} size="xs" />
                            {member.isSharingScreen && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#11131C] bg-[#F43F5E] px-1 py-0.5 font-mono text-[8px] font-extrabold leading-none text-white dark:border-[#07090E]">
                                <span className="h-1 w-1 animate-pulse rounded-full bg-white" />
                                LIVE
                              </span>
                            )}
                          </span>
                          {member.gameActivity ? (
                            <span className="flex min-w-0 items-center gap-1 text-[10px] font-bold text-[#15803D] dark:text-[#48E58B]">
                              <Gamepad2 className="h-3 w-3 shrink-0" />
                              <span className="truncate">Playing {member.gameActivity.name}</span>
                            </span>
                          ) : member.listeningActivity?.isPlaying && member.listeningActivity.title ? (
                            <span
                              title={
                                member.listeningActivity.artist
                                  ? `Listening to ${member.listeningActivity.title} — ${member.listeningActivity.artist}`
                                  : `Listening to ${member.listeningActivity.title}`
                              }
                              className="flex min-w-0 items-center gap-1 text-[10px] font-bold text-[#15803D] dark:text-[#48E58B]"
                            >
                              <Music2 className="h-3 w-3 shrink-0" />
                              <span dir="auto" className="truncate">
                                Listening to {member.listeningActivity.title}
                              </span>
                            </span>
                          ) : (
                            member.customStatus && (
                              <span className="block truncate text-[10px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                                {member.customStatus}
                              </span>
                            )
                          )}
                        </span>
                        {member.gameActivity && (
                          <GameCoverThumb
                            activity={member.gameActivity}
                            className="h-9 w-9 shrink-0 rounded-lg border-[1.5px] border-[#11131C] dark:border-[#353D5E]"
                            iconClassName="h-4 w-4"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ));
        })()}

        {botMembers.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-extrabold tracking-wider text-[#2A304A] uppercase tabular-nums dark:text-[#8E98C2]">
              <Bot className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
              <span>Bots — {botMembers.length}</span>
            </p>
            <ul className="space-y-1.5">
              {botMembers.map((bot) => {
                const isHipHop = bot.uid === HIPHOP_BOT_UID;
                const isRock = bot.uid === ROCK_BOT_UID;
                const isPop = bot.uid === POP_BOT_UID;
                const isMetal = bot.uid === METAL_BOT_UID;
                const ringClass = isHipHop
                  ? 'border-[#FF9F68] ring-[#FF9F68]/40'
                  : isRock
                  ? 'border-[#FB7185] ring-[#FB7185]/40'
                  : isPop
                  ? 'border-[#C084FC] ring-[#C084FC]/40'
                  : isMetal
                  ? 'border-[#F59E0B] ring-[#F59E0B]/40'
                  : 'border-[#48E58B] ring-[#48E58B]/40';
                const badgeClass = isHipHop
                  ? 'bg-[#FF9F68]'
                  : isRock
                  ? 'bg-[#FB7185]'
                  : isPop
                  ? 'bg-[#C084FC]'
                  : isMetal
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#48E58B]';
                const badgeLabel = isHipHop
                  ? 'HIPHOP'
                  : isRock
                  ? 'ROCK'
                  : isPop
                  ? 'POP'
                  : isMetal
                  ? 'METAL'
                  : 'LOFI';
                return (
                  <li key={bot.uid}>
                    <button
                      type="button"
                      onClick={() => onInspectMember(bot)}
                      onContextMenu={(e) => {
                        if (!onContextMenuMember) return;
                        e.preventDefault();
                        e.stopPropagation();
                        onContextMenuMember(bot, e);
                      }}
                      title={`View ${bot.displayName} profile`}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                    >
                      <span className="relative h-8 w-8 shrink-0">
                        <img
                          src={bot.avatar}
                          alt={bot.displayName}
                          className={`h-full w-full rounded-full border-[1.5px] bg-white object-cover ring-2 dark:bg-[#242A42] ${ringClass}`}
                        />
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
                          <Headphones className="h-2 w-2" />
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1">
                          <span className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {bot.displayName}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#11131C] bg-[#4B55F6] px-1 py-0.2 font-mono text-[8px] font-extrabold text-white dark:border-[#07090E]">
                            BOT
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center rounded border border-[#11131C] px-1 py-0.2 font-mono text-[8px] font-extrabold text-[#11131C] dark:border-[#07090E] ${badgeClass}`}
                          >
                            {badgeLabel}
                          </span>
                        </span>
                        {bot.customStatus && (
                          <span className="block truncate text-[10px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                            {bot.customStatus}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {activeTab === 'all' && offlineMembers.length > 0 && (
          <div>
            <p className="mb-2 font-mono text-[11px] font-extrabold tracking-wider text-[#4B5270] uppercase tabular-nums dark:text-[#8E98C2]">
              Offline — {offlineMembers.length}
            </p>
            <ul className="space-y-1 opacity-75">
              {offlineMembers.map((member) => (
                <li key={member.uid}>
                  <button
                    type="button"
                    onClick={() => onInspectMember(member)}
                    onContextMenu={(e) => {
                      if (!onContextMenuMember) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onContextMenuMember(member, e);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <DecoratedAvatar
                      src={member.avatar}
                      alt={member.displayName}
                      decorationId={member.avatarDecoration}
                      sizeClass="h-8 w-8"
                      imgClassName="border-[1.5px] border-[#11131C] dark:border-[#07090E]"
                    />
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate text-xs font-bold text-[#3B4260] dark:text-[#8E98C2]">
                        {member.displayName}
                      </span>
                      <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
                      <VoskPlusBadge tier={member.voskPlusTier} size="xs" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      </>
      )}
    </aside>
  );
};
