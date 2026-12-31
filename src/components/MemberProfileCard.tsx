import React, { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Edit3,
  Headphones,
  MessageCircle,
  MoreHorizontal,
  SendHorizontal,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  DiscordServer,
  FriendRelation,
  MemberPresence,
} from '../types/voice';
import { computeMutualServers } from '../utils/onboardingValidation';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { ProfileBadgeTray } from './OwnerBadge';
import { resolveProfileThemeStyle } from '../utils/profileThemes';
import { ListeningActivityCard } from './ListeningActivityCard';
import { GameActivityCard } from './GameActivityCard';
import { MediaShelfCard } from './HangoutProfileAndVoiceWidgets';
import { getMemberRoles } from '../lib/rolesEngine';

interface MemberProfileCardProps {
  member: MemberPresence;
  banner?: string;
  anchor?: { x: number; y: number } | null;
  selfUid: string;
  servers: DiscordServer[];
  activeServer?: DiscordServer | null;
  relations: FriendRelation[];
  onSendFriendRequest: (targetUid: string) => Promise<void>;
  onAcceptFriend: (relationId: string) => void;
  onRemoveRelation: (relationId: string) => void;
  onSendQuickDm: (peerUid: string, content: string) => void;
  onOpenDm: (peerUid: string) => void;
  onOpenMusic?: () => void;
  onJoinVoice?: (serverId: string, channelId: string) => void;
  onOpenEditProfile: () => void;
  onClose: () => void;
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

export const MemberProfileCard: React.FC<MemberProfileCardProps> = ({
  member,
  banner,
  anchor = null,
  selfUid,
  servers,
  activeServer = null,
  relations,
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveRelation,
  onSendQuickDm,
  onOpenDm,
  onOpenMusic,
  onJoinVoice,
  onOpenEditProfile,
  onClose,
}) => {
  const [dmDraft, setDmDraft] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties | null>(
    null
  );

  React.useLayoutEffect(() => {
    const computePosition = () => {
      if (!anchor || typeof window === 'undefined' || window.innerWidth < 640) {
        setPopoverStyle(null);
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;
      const gap = 16;
      const cardRect = cardRef.current?.getBoundingClientRect();
      const cardW = cardRect?.width || 320;
      const cardH = cardRect?.height || 400;

      // Open to the right if clicked on the left side, to the left if clicked on the right side
      let left =
        anchor.x < vw * 0.52 ? anchor.x + gap : anchor.x - cardW - gap;
      // Fallback flip if preferred side overflows viewport
      if (left + cardW > vw - margin) {
        left = anchor.x - cardW - gap;
      }
      if (left < margin) {
        left = margin;
      }
      if (left + cardW > vw - margin) {
        left = Math.max(margin, vw - cardW - margin);
      }

      let top = anchor.y - 36;
      if (top + cardH > vh - margin) {
        top = vh - cardH - margin;
      }
      if (top < margin) {
        top = margin;
      }

      setPopoverStyle({
        position: 'fixed',
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: 'min(320px, calc(100vw - 24px))',
      });
    };

    computePosition();
    window.addEventListener('resize', computePosition);
    return () => window.removeEventListener('resize', computePosition);
  }, [anchor, member.uid]);

  const isSelf = member.uid === selfUid;
  const isBot = Boolean(member.isBot);
  const relation = relations.find(
    (r) =>
      (r.fromUid === selfUid && r.toUid === member.uid) ||
      (r.toUid === selfUid && r.fromUid === member.uid)
  );
  const isFriend = relation?.status === 'accepted';
  const isPending = relation?.status === 'pending';
  const isIncomingPending = isPending && relation?.toUid === selfUid;

  const mutualServers = isBot
    ? servers.filter((s) => s.id === member.activeVoiceServerId)
    : computeMutualServers(servers, selfUid, member.uid);
  const memberSinceLabel = formatMemberSince(member.createdAt);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmitDm = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = dmDraft.trim();
    if (!clean) return;
    onSendQuickDm(member.uid, clean);
    setDmDraft('');
    onClose();
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(member.uid);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  const profileThemeStyle = resolveProfileThemeStyle(member.profileTheme);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${member.displayName} profile`}
      onClick={onClose}
      className={`vosk-backdrop-fade fixed inset-0 z-50 flex items-center justify-center p-4 ${
        popoverStyle
          ? 'bg-[#11131C]/15 dark:bg-black/25'
          : 'bg-[#11131C]/45 backdrop-blur-[1px] dark:bg-black/65'
      }`}
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          ...(popoverStyle ?? {}),
          ...(profileThemeStyle
            ? {
                backgroundImage: profileThemeStyle.cardBackground,
                color: profileThemeStyle.textColor,
                borderColor: profileThemeStyle.isDarkText
                  ? '#11131C'
                  : profileThemeStyle.accent,
              }
            : {}),
        }}
        className="vosk-card-pop w-full max-w-[320px] max-h-[calc(100vh-24px)] overflow-y-auto overflow-x-hidden rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[5px_5px_0px_#06070C]"
      >
        {/* Top Banner with Quick Action Icons */}
        <div
          className="relative h-24 border-b-2 border-[#11131C] bg-[#A5AEFF] bg-cover bg-center dark:border-[#323958] dark:bg-[#2F379E]"
          style={
            banner
              ? { backgroundImage: `url(${banner})` }
              : profileThemeStyle
              ? { backgroundImage: profileThemeStyle.bannerBackground }
              : undefined
          }
        >
          {!banner && !profileThemeStyle && (
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-25"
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
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDm(member.uid);
                    }}
                    aria-label={`Message ${member.displayName}`}
                    title="Message"
                    className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:-translate-y-0.5 dark:border-[#07090E]"
                  >
                    <UserCheck className="h-4 w-4" />
                  </button>
                ) : isIncomingPending && relation ? (
                  <button
                    type="button"
                    onClick={() => onAcceptFriend(relation.id)}
                    aria-label="Accept friend request"
                    title="Accept Friend Request"
                    className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:-translate-y-0.5 dark:border-[#07090E]"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                ) : isPending ? (
                  <button
                    type="button"
                    disabled
                    aria-label="Friend request pending"
                    title="Friend Request Pending"
                    className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-white text-[#4B5270] opacity-85 dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#B8C1E6]"
                  >
                    <Clock className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onSendFriendRequest(member.uid)}
                    aria-label={`Add ${member.displayName} as friend`}
                    title="Add Friend"
                    className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#4B55F6]"
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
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
                <div className="absolute right-0 top-9 z-20 w-44 overflow-hidden rounded-xl border-2 border-[#11131C] bg-white p-1 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[3px_3px_0px_#06070C]">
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
                  {!isSelf && !isBot && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDm(member.uid);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Open Direct Message</span>
                    </button>
                  )}
                  {!isSelf && relation && (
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
              onClick={onClose}
              aria-label="Close user profile"
              className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Avatar & Speech Bubble Status */}
        <div className="pb-4 pl-5 pr-4">
          <div className="relative z-10 flex items-start gap-3">
            <div className="relative -mt-10 shrink-0">
              <DecoratedAvatar
                src={member.avatar}
                alt={member.displayName}
                decorationId={member.avatarDecoration}
                sizeClass="h-[72px] w-[72px]"
                imgClassName="border-[3px] border-[#11131C] bg-white shadow-[2px_2px_0px_#11131C] dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
                statusDotClass={STATUS_DOT[member.status]}
                statusDotSizeClass="h-5 w-5 border-[3px]"
                statusTitle={STATUS_LABEL[member.status]}
              />
            </div>

            {member.customStatus ? (
              <div className="mt-2 min-w-0 flex-1 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1.5 text-xs font-semibold leading-snug text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]">
                <p className="line-clamp-2 break-words">{member.customStatus}</p>
              </div>
            ) : (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-2.5 py-1 text-[11px] font-bold text-[#3B4260] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#CBD3F2] dark:shadow-[2px_2px_0px_#06070C]">
                <span
                  className={`h-2 w-2 rounded-full ${STATUS_DOT[member.status]}`}
                />
                <span>{STATUS_LABEL[member.status]}</span>
              </div>
            )}
          </div>

          {/* Display Name & @username + Mutual Tag */}
          <div className="mt-3">
            <div className="flex items-center gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <h2
                  style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                  className="truncate font-display text-xl font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                >
                  {member.displayName}
                </h2>
                <ProfileBadgeTray
                  role={member.hubRole}
                  isOwner={member.isOwner}
                  voskPlusTier={member.voskPlusTier}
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
              style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
              className="mt-0.5 font-mono text-xs font-bold text-[#3B4260] dark:text-[#8E98C2]"
            >
              @{member.username}
            </p>
            {activeServer && (() => {
              const memberRoles = getMemberRoles(activeServer, member.uid);
              if (memberRoles.length === 0) return null;
              return (
                <div className="mt-2 flex flex-wrap gap-1">
                  {memberRoles.map((r) => (
                    <span
                      key={r.id}
                      style={{ borderColor: r.color }}
                      className="inline-flex items-center gap-1 rounded-md border bg-white/80 px-1.5 py-0.5 text-[10px] font-extrabold text-[#11131C] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
                    >
                      <span
                        style={{ backgroundColor: r.color }}
                        className="h-2 w-2 rounded-full"
                      />
                      {r.icon && !r.icon.startsWith('https://') && (
                        <span className="text-[10px] leading-none">{r.icon}</span>
                      )}
                      <span>{r.name}</span>
                    </span>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* About Me / Bio */}
          {member.aboutMe?.trim() && (
            <div
              style={
                profileThemeStyle
                  ? {
                      backgroundColor: profileThemeStyle.surfaceBg,
                      borderColor: profileThemeStyle.surfaceBorder,
                      color: profileThemeStyle.textColor,
                    }
                  : undefined
              }
              className="mt-3 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <p
                style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                className="text-[11px] font-bold text-[#4B5270] dark:text-[#9CA6CF]"
              >
                About Me
              </p>
              <p
                dir="auto"
                style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                className="mt-0.5 whitespace-pre-wrap break-words text-xs font-semibold leading-relaxed text-[#11131C] dark:text-[#E5EAFF]"
              >
                {member.aboutMe.trim()}
              </p>
            </div>
          )}

          {/* Member Since */}
          {memberSinceLabel && (
            <div
              style={
                profileThemeStyle
                  ? {
                      backgroundColor: profileThemeStyle.surfaceBg,
                      borderColor: profileThemeStyle.surfaceBorder,
                      color: profileThemeStyle.textColor,
                    }
                  : undefined
              }
              className="mt-3 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <p
                style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                className="text-[11px] font-bold text-[#4B5270] dark:text-[#9CA6CF]"
              >
                Member Since
              </p>
              <p
                style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                className="mt-0.5 text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
              >
                {memberSinceLabel}
              </p>
            </div>
          )}

          {member.gameActivity && (
            <GameActivityCard
              compact
              className="mt-3"
              activity={member.gameActivity}
              styleOverride={
                profileThemeStyle
                  ? {
                      backgroundColor: profileThemeStyle.surfaceBg,
                      borderColor: profileThemeStyle.surfaceBorder,
                      color: profileThemeStyle.textColor,
                    }
                  : undefined
              }
              textColor={profileThemeStyle?.textColor}
              subTextColor={profileThemeStyle?.subTextColor}
            />
          )}

          {(isSelf || member.listeningActivity) && (
            <ListeningActivityCard
              compact
              className="mt-3"
              remoteActivity={isSelf ? undefined : member.listeningActivity}
              onOpenMusic={
                onOpenMusic
                  ? () => {
                      onClose();
                      onOpenMusic();
                    }
                  : undefined
              }
              styleOverride={
                profileThemeStyle
                  ? {
                      backgroundColor: profileThemeStyle.surfaceBg,
                      borderColor: profileThemeStyle.surfaceBorder,
                      color: profileThemeStyle.textColor,
                    }
                  : undefined
              }
              textColor={profileThemeStyle?.textColor}
              subTextColor={profileThemeStyle?.subTextColor}
            />
          )}

          <MediaShelfCard
            userUid={member.uid}
            editable={isSelf}
            compact
            className="mt-3"
          />

          {/* Mutual Servers Bar */}
          <div
            style={
              profileThemeStyle
                ? {
                    backgroundColor: profileThemeStyle.surfaceBg,
                    borderColor: profileThemeStyle.surfaceBorder,
                    color: profileThemeStyle.textColor,
                  }
                : undefined
            }
            className="mt-3 flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <div className="flex -space-x-1.5">
              {mutualServers.slice(0, 3).map((srv) => (
                <span
                  key={srv.id}
                  title={srv.name}
                  className="flex h-6 w-6 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#4B55F6] font-mono text-[9px] font-extrabold text-white dark:border-[#07090E]"
                >
                  {srv.shortCode}
                </span>
              ))}
            </div>
            <span
              style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
              className="text-xs font-bold text-[#2A304A] dark:text-[#CBD3F2]"
            >
              {mutualServers.length} Mutual{' '}
              {mutualServers.length === 1 ? 'Server' : 'Servers'}
            </span>
          </div>

          {/* Bot Voice Join CTA, Edit Profile, or Quick Message Box */}
          {isBot ? (
            member.activeVoiceServerId && member.activeVoiceChannelId && onJoinVoice ? (
              <button
                type="button"
                onClick={() => {
                  onJoinVoice(
                    member.activeVoiceServerId!,
                    member.activeVoiceChannelId!
                  );
                  onClose();
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] py-2.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
              >
                <Headphones className="h-4 w-4" />
                <span>Join Voice to Listen Music</span>
              </button>
            ) : null
          ) : isSelf ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEditProfile();
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] py-2.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:-translate-y-0.5 dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </button>
          ) : (
            <form onSubmit={handleSubmitDm} className="mt-3">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[2px_2px_0px_#06070C]">
                <input
                  type="text"
                  value={dmDraft}
                  onChange={(e) => setDmDraft(e.target.value)}
                  placeholder={`Message @${member.username}`}
                  aria-label={`Message @${member.username}`}
                  className="min-w-0 flex-1 bg-transparent px-2 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                />
                <button
                  type="submit"
                  disabled={!dmDraft.trim()}
                  aria-label={`Send message to @${member.username}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] disabled:opacity-40 dark:border-[#07090E]"
                >
                  <SendHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
