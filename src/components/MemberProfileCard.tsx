import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Edit3,
  Gamepad2,
  Gift,
  Headphones,
  Maximize2,
  MessageCircle,
  Minimize2,
  MoreHorizontal,
  SendHorizontal,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Volume2,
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
import { getMemberRoles } from '../lib/rolesEngine';
import { getServerBadgeTone, getServerInitial } from '../utils/serverBadge';

const USER_NOTES_STORAGE_KEY = 'voskchat_user_notes_v1';

function loadUserNote(uid: string): string {
  if (typeof window === 'undefined' || !uid) return '';
  try {
    const raw = window.localStorage.getItem(USER_NOTES_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as Record<string, string>;
    return typeof parsed?.[uid] === 'string' ? parsed[uid] : '';
  } catch {
    return '';
  }
}

function saveUserNote(uid: string, note: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const raw = window.localStorage.getItem(USER_NOTES_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const next = { ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    if (note.trim()) {
      next[uid] = note.slice(0, 256);
    } else {
      delete next[uid];
    }
    window.localStorage.setItem(USER_NOTES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

interface MemberProfileCardProps {
  member: MemberPresence;
  banner?: string;
  anchor?: { x: number; y: number } | null;
  selfUid: string;
  members?: MemberPresence[];
  servers: DiscordServer[];
  activeServer?: DiscordServer | null;
  relations: FriendRelation[];
  onSendFriendRequest: (targetUid: string) => Promise<void>;
  onAcceptFriend: (relationId: string) => void;
  onRemoveRelation: (relationId: string) => void;
  onSendQuickDm: (peerUid: string, content: string) => void;
  onOpenDm: (peerUid: string) => void;
  onGiftMember?: (peerUid: string) => void;
  onSelectServer?: (serverId: string) => void;
  onInspectMember?: (peerUid: string) => void;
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

type FullProfileTab = 'activity' | 'mutual_servers' | 'mutual_friends';

export const MemberProfileCard: React.FC<MemberProfileCardProps> = ({
  member,
  banner,
  anchor = null,
  selfUid,
  members = [],
  servers,
  activeServer = null,
  relations,
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveRelation,
  onSendQuickDm,
  onOpenDm,
  onGiftMember,
  onSelectServer,
  onInspectMember,
  onOpenMusic,
  onJoinVoice,
  onOpenEditProfile,
  onClose,
}) => {
  const [dmDraft, setDmDraft] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [isFullProfile, setIsFullProfile] = useState(false);
  const [activeTab, setActiveTab] = useState<FullProfileTab>('activity');
  const [mediaViewer, setMediaViewer] = useState<'avatar' | 'banner' | null>(null);
  const [noteDraft, setNoteDraft] = useState(() => loadUserNote(member.uid));
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties | null>(
    null
  );

  useEffect(() => {
    setNoteDraft(loadUserNote(member.uid));
    setMoreOpen(false);
    setActiveTab('activity');
    setMediaViewer(null);
  }, [member.uid]);

  React.useLayoutEffect(() => {
    if (isFullProfile) {
      setPopoverStyle(null);
      return;
    }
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

      let left =
        anchor.x < vw * 0.52 ? anchor.x + gap : anchor.x - cardW - gap;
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
  }, [anchor, member.uid, isFullProfile]);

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

  const mutualServers = useMemo(
    () =>
      isBot
        ? servers.filter((s) => s.id === member.activeVoiceServerId)
        : computeMutualServers(servers, selfUid, member.uid),
    [isBot, member.activeVoiceServerId, member.uid, selfUid, servers]
  );

  // Mutual accepted friends computed from visible accepted friend relations + members in shared servers
  const mutualFriends = useMemo(() => {
    if (isSelf || isBot || members.length === 0) return [];
    const selfFriendIds = new Set<string>();
    for (const r of relations) {
      if (r.status !== 'accepted') continue;
      if (r.fromUid === selfUid) selfFriendIds.add(r.toUid);
      else if (r.toUid === selfUid) selfFriendIds.add(r.fromUid);
    }
    const targetSharedServerIds = new Set(mutualServers.map((s) => s.id));
    return members.filter(
      (m) =>
        m.uid !== selfUid &&
        m.uid !== member.uid &&
        !m.isBot &&
        selfFriendIds.has(m.uid) &&
        servers.some(
          (s) =>
            targetSharedServerIds.has(s.id) &&
            (s.ownerId === m.uid || s.memberIds.includes(m.uid))
        )
    );
  }, [isBot, isSelf, member.uid, members, mutualServers, relations, selfUid, servers]);

  const memberVoiceLocation = useMemo(() => {
    if (!member.activeVoiceServerId || !member.activeVoiceChannelId) return null;
    const srv = servers.find((s) => s.id === member.activeVoiceServerId);
    const ch = srv?.voiceChannels.find((vc) => vc.id === member.activeVoiceChannelId);
    if (!srv || !ch) return null;
    return { server: srv, channel: ch };
  }, [member.activeVoiceChannelId, member.activeVoiceServerId, servers]);

  const memberSinceLabel = formatMemberSince(member.createdAt);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mediaViewer) {
        setMediaViewer(null);
      } else {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mediaViewer, onClose]);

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
  const memberRoles = activeServer ? getMemberRoles(activeServer, member.uid) : [];

  const renderFriendIconBtn = (sizeClass = 'h-8 w-8', extraClass = '') => {
    if (isSelf || isBot) return null;
    if (isFriend) {
      return (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenDm(member.uid);
          }}
          aria-label={`Message ${member.displayName}`}
          title="Friends"
          className={`flex ${sizeClass} items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] ${extraClass}`}
        >
          <UserCheck className="h-4 w-4" />
        </button>
      );
    }
    if (isIncomingPending && relation) {
      return (
        <button
          type="button"
          onClick={() => onAcceptFriend(relation.id)}
          aria-label="Accept friend request"
          title="Accept Friend Request"
          className={`flex ${sizeClass} items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] ${extraClass}`}
        >
          <Check className="h-4 w-4" />
        </button>
      );
    }
    if (isPending) {
      return (
        <button
          type="button"
          disabled
          aria-label="Friend request pending"
          title="Friend Request Pending"
          className={`flex ${sizeClass} items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-white text-[#4B5270] opacity-85 dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#B8C1E6] ${extraClass}`}
        >
          <Clock className="h-4 w-4" />
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => void onSendFriendRequest(member.uid)}
        aria-label={`Add ${member.displayName} as friend`}
        title="Add Friend"
        className={`flex ${sizeClass} items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#4B55F6] ${extraClass}`}
      >
        <UserPlus className="h-4 w-4" />
      </button>
    );
  };

  const renderMoreMenu = (alignClass = 'right-0 top-9', sizeClass = 'h-8 w-8') => (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMoreOpen((v) => !v)}
        aria-label="More user actions"
        title="More"
        className={`flex ${sizeClass} items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white hover:bg-[#11131C]`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {moreOpen && (
        <div
          className={`absolute z-30 w-44 overflow-hidden rounded-xl border-2 border-[#11131C] bg-white p-1 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F30] dark:shadow-[3px_3px_0px_#06070C] ${alignClass}`}
        >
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
          {!isSelf && !isBot && onGiftMember && (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onGiftMember(member.uid);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
            >
              <Gift className="h-3.5 w-3.5 text-[#A855F7]" />
              <span>Send Vcoin Gift</span>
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
              <span>{isFriend ? 'Remove Friend' : 'Cancel Request'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  // Full-size Avatar / Banner Lightbox (second click inside Full Profile)
  const renderMediaViewer = () => {
    if (!mediaViewer) return null;
    const isBannerView = mediaViewer === 'banner' && Boolean(banner);
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isBannerView ? `${member.displayName} banner` : `${member.displayName} avatar`}
        onClick={(e) => {
          e.stopPropagation();
          setMediaViewer(null);
        }}
        className="vosk-backdrop-fade fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/85 p-6 backdrop-blur-md"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMediaViewer(null);
          }}
          aria-label="Close image viewer"
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>

        <div
          onClick={(e) => e.stopPropagation()}
          className="vosk-card-pop flex flex-col items-center gap-4"
        >
          {isBannerView ? (
            <img
              src={banner}
              alt={`${member.displayName} banner`}
              className="max-h-[70vh] w-[min(90vw,860px)] rounded-2xl border-2 border-white/15 object-cover shadow-2xl"
            />
          ) : (
            <div className="overflow-hidden rounded-full border-4 border-white/15 bg-[#151928] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
              <img
                src={member.avatar}
                alt={member.displayName}
                className="h-[min(72vw,360px)] w-[min(72vw,360px)] object-cover"
              />
            </div>
          )}
          <div className="text-center">
            <p className="font-display text-lg font-extrabold text-white">
              {member.displayName}
            </p>
            <p className="font-mono text-xs font-semibold text-white/60">
              @{member.username}
            </p>
          </div>
        </div>
      </div>
    );
  };

  // Expanded Discord-style Full Profile View
  if (isFullProfile) {
    const hasActivity = Boolean(
      memberVoiceLocation ||
        member.gameActivity ||
        isSelf ||
        member.listeningActivity
    );
    return (
      <>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${member.displayName} full profile`}
          onClick={onClose}
          className="vosk-backdrop-fade fixed inset-0 z-50 flex items-center justify-center bg-[#090B12]/70 p-3 backdrop-blur-sm sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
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
            className="vosk-card-pop relative grid max-h-[88vh] w-full max-w-[780px] grid-cols-1 overflow-y-auto overflow-x-hidden rounded-3xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[8px_8px_0px_#11131C] md:grid-cols-[296px_1fr] md:overflow-hidden dark:border-[#323958] dark:bg-[#1E2236] dark:text-[#F1F4FF] dark:shadow-[8px_8px_0px_#06070C]"
          >
            {/* Left Column: Banner, Avatar, Identity, Actions, About, Note */}
            <div className="flex flex-col border-b-2 border-[#11131C]/15 bg-black/[0.04] md:max-h-[88vh] md:overflow-y-auto md:border-b-0 md:border-r-2 dark:border-white/[0.08] dark:bg-black/15">
              {/* Banner */}
              <div
                onClick={() => {
                  if (banner) setMediaViewer('banner');
                }}
                role={banner ? 'button' : undefined}
                tabIndex={banner ? 0 : undefined}
                title={banner ? 'View banner' : undefined}
                onKeyDown={(e) => {
                  if (banner && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setMediaViewer('banner');
                  }
                }}
                className={`relative h-28 shrink-0 border-b-2 border-[#11131C]/20 bg-[#A5AEFF] bg-cover bg-center dark:border-white/10 dark:bg-[#2F379E] ${
                  banner ? 'cursor-zoom-in' : ''
                }`}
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
              </div>

              <div className="flex flex-1 flex-col px-5 pb-5">
                {/* Clickable Avatar -> Opens Full-size Avatar Viewer */}
                <div className="relative z-10 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setMediaViewer('avatar')}
                    aria-label={`View ${member.displayName} avatar`}
                    title="View full avatar"
                    className="group/avatar relative -mt-12 shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
                  >
                    <DecoratedAvatar
                      src={member.avatar}
                      alt={member.displayName}
                      decorationId={member.avatarDecoration}
                      sizeClass="h-[88px] w-[88px]"
                      imgClassName="border-[4px] border-[#11131C] bg-white shadow-[3px_3px_0px_#11131C] dark:border-[#1E2236] dark:shadow-[3px_3px_0px_#06070C]"
                      statusDotClass={STATUS_DOT[member.status]}
                      statusDotSizeClass="h-6 w-6 border-[3.5px]"
                      statusTitle={STATUS_LABEL[member.status]}
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-center font-mono text-[10px] font-extrabold tracking-wider text-white uppercase opacity-0 transition-opacity duration-150 group-hover/avatar:opacity-100">
                      View
                      <br />
                      Avatar
                    </span>
                  </button>

                  {member.customStatus ? (
                    <div className="mt-2 min-w-0 flex-1 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1.5 text-xs font-semibold leading-snug text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]">
                      <p className="line-clamp-2 break-words">{member.customStatus}</p>
                    </div>
                  ) : null}
                </div>

                {/* Identity */}
                <div className="mt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                      className="font-display text-2xl font-extrabold leading-tight text-[#11131C] dark:text-[#F1F4FF]"
                    >
                      {member.displayName}
                    </h2>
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
                  </div>

                  <div className="mt-0.5 flex items-center gap-2 text-xs font-bold">
                    <span
                      style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                      className="font-mono text-[#3B4260] dark:text-[#9CA6CF]"
                    >
                      @{member.username}
                    </span>
                    <span className="opacity-40">•</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold">
                      <span className={`h-2 w-2 rounded-full ${STATUS_DOT[member.status]}`} />
                      <span
                        style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                        className="text-[#3B4260] dark:text-[#CBD3F2]"
                      >
                        {STATUS_LABEL[member.status]}
                      </span>
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <ProfileBadgeTray
                      role={member.hubRole}
                      isOwner={member.isOwner}
                      voskPlusTier={member.voskPlusTier}
                      size="sm"
                    />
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
                </div>

                {/* Action Row matching Screenshot #3 */}
                <div className="mt-4 flex items-center gap-2">
                  {isBot ? (
                    memberVoiceLocation && onJoinVoice ? (
                      <button
                        type="button"
                        onClick={() => {
                          onJoinVoice(
                            memberVoiceLocation.server.id,
                            memberVoiceLocation.channel.id
                          );
                          onClose();
                        }}
                        className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E]"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                        <span>Join Voice</span>
                      </button>
                    ) : null
                  ) : isSelf ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEditProfile();
                      }}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-3 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit Profile</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDm(member.uid);
                      }}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#F59E0B] px-3 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Message</span>
                    </button>
                  )}

                  {renderFriendIconBtn('h-9 w-9 shrink-0')}

                  {!isSelf && !isBot && onGiftMember && (
                    <button
                      type="button"
                      onClick={() => onGiftMember(member.uid)}
                      aria-label={`Send gift to ${member.displayName}`}
                      title="Send Gift"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white shadow-[1.5px_1.5px_0px_#11131C] transition-colors hover:bg-[#9333EA]"
                    >
                      <Gift className="h-4 w-4" />
                    </button>
                  )}

                  {renderMoreMenu('left-0 top-10 md:right-0 md:left-auto', 'h-9 w-9 shrink-0')}
                </div>

                {/* Info Card: About Me, Member Since, Note */}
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
                  className="mt-4 space-y-3 rounded-2xl border-2 border-[#11131C]/20 bg-white/85 p-3.5 dark:border-white/10 dark:bg-[#131625]/80"
                >
                  {member.aboutMe?.trim() && (
                    <div>
                      <p
                        style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                        className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#9CA6CF]"
                      >
                        About Me
                      </p>
                      <p
                        dir="auto"
                        style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                        className="mt-1 whitespace-pre-wrap break-words text-xs font-semibold leading-relaxed text-[#11131C] dark:text-[#E5EAFF]"
                      >
                        {member.aboutMe.trim()}
                      </p>
                    </div>
                  )}

                  {memberSinceLabel && (
                    <div className={member.aboutMe?.trim() ? 'border-t border-[#11131C]/10 pt-3 dark:border-white/10' : ''}>
                      <p
                        style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                        className="font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#9CA6CF]"
                      >
                        Member Since
                      </p>
                      <p
                        style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                        className="mt-1 text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                      >
                        {memberSinceLabel}
                      </p>
                    </div>
                  )}

                  <div
                    className={
                      member.aboutMe?.trim() || memberSinceLabel
                        ? 'border-t border-[#11131C]/10 pt-3 dark:border-white/10'
                        : ''
                    }
                  >
                    <label
                      htmlFor={`profile-note-${member.uid}`}
                      style={profileThemeStyle ? { color: profileThemeStyle.subTextColor } : undefined}
                      className="block font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#9CA6CF]"
                    >
                      Note (only visible to you)
                    </label>
                    <textarea
                      id={`profile-note-${member.uid}`}
                      rows={2}
                      maxLength={256}
                      value={noteDraft}
                      onChange={(e) => {
                        setNoteDraft(e.target.value);
                        saveUserNote(member.uid, e.target.value);
                      }}
                      placeholder="Click to add a note"
                      className="mt-1 w-full resize-none rounded-lg bg-transparent px-1 py-0.5 text-xs font-semibold text-[#11131C] placeholder:italic placeholder:text-[#64748B] focus:bg-black/5 focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#7E88B0] dark:focus:bg-white/5"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Tabs (Activity, Mutual Servers, Mutual Friends) */}
            <div className="flex min-h-[320px] flex-col md:max-h-[88vh]">
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#11131C]/15 px-5 pt-3 dark:border-white/10">
                <div className="flex min-w-0 items-center gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {(
                    [
                      { id: 'activity', label: 'Activity' },
                      {
                        id: 'mutual_servers',
                        label: `Mutual Servers · ${mutualServers.length}`,
                      },
                      ...(!isSelf && !isBot
                        ? [
                            {
                              id: 'mutual_friends',
                              label: `Mutual Friends · ${mutualFriends.length}`,
                            },
                          ]
                        : []),
                    ] as Array<{ id: FullProfileTab; label: string }>
                  ).map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative shrink-0 pb-3 text-xs font-extrabold transition-colors ${
                          isActive
                            ? 'text-[#11131C] dark:text-white'
                            : 'text-[#5A6282] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-[#4B55F6] dark:bg-[#A855F7]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mb-2 flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsFullProfile(false)}
                    aria-label="Collapse profile view"
                    title="Compact View"
                    className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C]/20 bg-white/80 text-[#11131C] transition-colors hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close user profile"
                    title="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C]/20 bg-white/80 text-[#11131C] transition-colors hover:bg-[#FFE4E8] dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-[#3A1924]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {activeTab === 'activity' && (
                  <div className="flex h-full flex-col gap-3">
                    {memberVoiceLocation && (
                      <div className="rounded-2xl border-2 border-[#11131C]/15 bg-white/85 p-3.5 dark:border-white/10 dark:bg-[#131625]/80">
                        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-extrabold tracking-wider text-[#15803D] uppercase dark:text-[#48E58B]">
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>In Voice</span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#4B55F6] font-display text-sm font-extrabold text-white">
                              {memberVoiceLocation.server.iconUrl ? (
                                <img
                                  src={memberVoiceLocation.server.iconUrl}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                getServerInitial(
                                  memberVoiceLocation.server.name,
                                  memberVoiceLocation.server.shortCode
                                )
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-[#11131C] dark:text-white">
                                {memberVoiceLocation.channel.name}
                              </p>
                              <p className="truncate text-[11px] font-semibold text-[#5A6282] dark:text-[#9CA6CF]">
                                in {memberVoiceLocation.server.name}
                              </p>
                            </div>
                          </div>
                          {onJoinVoice && (
                            <button
                              type="button"
                              onClick={() => {
                                onJoinVoice(
                                  memberVoiceLocation.server.id,
                                  memberVoiceLocation.channel.id
                                );
                                onClose();
                              }}
                              className="shrink-0 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3.5 py-2 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E]"
                            >
                              Join Voice
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {member.gameActivity && (
                      <GameActivityCard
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

                    {!hasActivity && (
                      <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black/5 text-[#5A6282] dark:bg-white/10 dark:text-[#9CA6CF]">
                          <Gamepad2 className="h-6 w-6" />
                        </div>
                        <p className="mt-3 text-sm font-extrabold text-[#11131C] dark:text-white">
                          Nothing going on right now.
                        </p>
                        <p className="mt-1 max-w-[260px] text-xs font-medium text-[#5A6282] dark:text-[#8E98C2]">
                          Games, music, and voice activity they share show up here.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'mutual_servers' && (
                  <div className="space-y-2">
                    {mutualServers.length === 0 ? (
                      <p className="py-10 text-center text-xs font-semibold text-[#5A6282] dark:text-[#8E98C2]">
                        No mutual servers yet.
                      </p>
                    ) : (
                      mutualServers.map((srv, i) => (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            onSelectServer?.(srv.id);
                            onClose();
                          }}
                          className="flex w-full items-center gap-3 rounded-2xl border-2 border-[#11131C]/10 bg-white/80 p-3 text-left transition-colors hover:bg-white dark:border-white/10 dark:bg-[#131625]/70 dark:hover:bg-[#191D30]"
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl font-display text-sm font-extrabold ${
                              srv.iconUrl ? 'bg-white dark:bg-[#242A42]' : getServerBadgeTone(srv.id, i).staticClass
                            }`}
                          >
                            {srv.iconUrl ? (
                              <img
                                src={srv.iconUrl}
                                alt={srv.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getServerInitial(srv.name, srv.shortCode)
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-extrabold text-[#11131C] dark:text-white">
                              {srv.name}
                            </p>
                            <p className="text-[11px] font-semibold text-[#5A6282] dark:text-[#8E98C2]">
                              {srv.memberIds.length} member
                              {srv.memberIds.length === 1 ? '' : 's'}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'mutual_friends' && (
                  <div className="space-y-2">
                    {mutualFriends.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-center">
                        <Users className="h-8 w-8 text-[#5A6282]/70 dark:text-[#8E98C2]/70" />
                        <p className="mt-2 text-xs font-semibold text-[#5A6282] dark:text-[#8E98C2]">
                          No mutual friends found.
                        </p>
                      </div>
                    ) : (
                      mutualFriends.map((mf) => (
                        <button
                          key={mf.uid}
                          type="button"
                          onClick={() => {
                            if (onInspectMember) {
                              onInspectMember(mf.uid);
                            } else {
                              onClose();
                              onOpenDm(mf.uid);
                            }
                          }}
                          className="flex w-full items-center gap-3 rounded-2xl border-2 border-[#11131C]/10 bg-white/80 p-2.5 text-left transition-colors hover:bg-white dark:border-white/10 dark:bg-[#131625]/70 dark:hover:bg-[#191D30]"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={mf.avatar}
                              alt={mf.displayName}
                              className="h-10 w-10 rounded-full border-2 border-[#11131C]/20 object-cover dark:border-white/15"
                            />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-[#131625] ${STATUS_DOT[mf.status]}`}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-extrabold text-[#11131C] dark:text-white">
                              {mf.displayName}
                            </p>
                            <p className="truncate font-mono text-[11px] font-semibold text-[#5A6282] dark:text-[#8E98C2]">
                              @{mf.username}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        {renderMediaViewer()}
      </>
    );
  }

  // Compact Mini Profile Popover Card
  return (
    <>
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
          {/* Top Banner with Quick Action Icons (Expand, Friend, Gift, More, Close) */}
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
              {/* Fullscreen / Expand Profile Button */}
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setIsFullProfile(true);
                }}
                aria-label="Expand full profile"
                title="View Full Profile"
                className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white shadow-[1.5px_1.5px_0px_#11131C] transition-colors hover:bg-[#4B55F6]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>

              {renderFriendIconBtn('h-8 w-8')}

              {/* Gift Button */}
              {!isSelf && !isBot && onGiftMember && (
                <button
                  type="button"
                  onClick={() => onGiftMember(member.uid)}
                  aria-label={`Send gift to ${member.displayName}`}
                  title="Send Gift"
                  className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]/80 text-white shadow-[1.5px_1.5px_0px_#11131C] transition-colors hover:bg-[#9333EA]"
                >
                  <Gift className="h-4 w-4" />
                </button>
              )}

              {renderMoreMenu('right-0 top-9', 'h-8 w-8')}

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

          {/* Avatar (Click -> Expand Full Profile) & Speech Bubble Status */}
          <div className="pb-4 pl-5 pr-4">
            <div className="relative z-10 flex items-start gap-3">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setIsFullProfile(true);
                }}
                aria-label={`View ${member.displayName} full profile`}
                title="View Profile"
                className="group/avatar relative -mt-10 shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
              >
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
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-center font-mono text-[9px] font-extrabold leading-tight tracking-wider text-white uppercase opacity-0 transition-opacity duration-150 group-hover/avatar:opacity-100">
                  View
                  <br />
                  Profile
                </span>
              </button>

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
              {memberRoles.length > 0 && (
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
              )}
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

            {/* Mutual Servers Bar */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('mutual_servers');
                setIsFullProfile(true);
              }}
              style={
                profileThemeStyle
                  ? {
                      backgroundColor: profileThemeStyle.surfaceBg,
                      borderColor: profileThemeStyle.surfaceBorder,
                      color: profileThemeStyle.textColor,
                    }
                  : undefined
              }
              className="mt-3 flex w-full items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 text-left shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[2px_2px_0px_#06070C]"
            >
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
                style={profileThemeStyle ? { color: profileThemeStyle.textColor } : undefined}
                className="text-xs font-bold text-[#2A304A] dark:text-[#CBD3F2]"
              >
                {mutualServers.length} Mutual{' '}
                {mutualServers.length === 1 ? 'Server' : 'Servers'}
              </span>
            </button>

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
      {renderMediaViewer()}
    </>
  );
};
