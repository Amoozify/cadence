import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Bookmark,
  Bot,
  Check,
  Clock,
  Disc3,
  Film,
  Grid3X3,
  Hash,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Music2,
  Pencil,
  Play,
  Plus,
  Radio,
  Repeat2,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import { MusicTrack } from '../lib/musicDeckEngine';
import {
  PulseDrop,
  PulseDropKind,
  PulseFollowerRecord,
  formatCompactCount,
  formatRelativeTime,
  isRootOwnerPulseIdentity,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';
import { resolveProfileThemeStyle } from '../utils/profileThemes';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge, VerifiedBadge, VoskPlusBadge } from './OwnerBadge';
import { PulseCommentsBody } from './PulseCommentsPanel';

export interface PulseProfileTarget {
  handle: string;
  displayName: string;
  avatar?: string;
  accent?: string;
  memberUid?: string;
  kind?: PulseDropKind;
  serverId?: string;
  musicTrack?: MusicTrack;
}

interface PulseProfileViewProps {
  target: PulseProfileTarget;
  selfMember: MemberPresence;
  members: MemberPresence[];
  servers: DiscordServer[];
  allKnownDrops: PulseDrop[];
  onBack: () => void;
  onOpenProfile: (nextTarget: PulseProfileTarget) => void;
  onOpenDm: (peerUid: string) => void;
  onOpenCreateDrop: () => void;
  onOpenShareDrop: (drop: PulseDrop) => void;
  onOpenMusicTrack: (track: MusicTrack) => void;
  onOpenServer: (serverId: string) => void;
  onOpenSettings?: () => void;
  onJumpToFeedDrop?: (dropId: string) => void;
  onDeleteDrop?: (dropId: string) => void;
}

type ProfileTab = 'posts' | 'reposts';

const STATUS_DOT_CLASS: Record<MemberPresence['status'], string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#FACC15]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#64748B]',
};

const SafeAvatar: React.FC<{
  src?: string;
  alt: string;
  accent?: string;
  decorationId?: string | null;
  statusDotClass?: string;
  sizeClass?: string;
  textClass?: string;
}> = ({
  src,
  alt,
  accent = '#4B55F6',
  decorationId,
  statusDotClass,
  sizeClass = 'h-10 w-10',
  textClass = 'text-xs',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed && decorationId) {
    return (
      <DecoratedAvatar
        src={src}
        alt={alt}
        decorationId={decorationId}
        sizeClass={sizeClass}
        statusDotClass={statusDotClass}
        statusDotSizeClass="h-4 w-4 border-2"
        imgClassName="border-[3px] border-[#11131C] bg-[#1A1E30] shadow-[3px_3px_0px_#06070C]"
      />
    );
  }

  return (
    <span className={`relative inline-flex shrink-0 ${sizeClass}`}>
      <span
        className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[3px] border-[#11131C] font-display font-extrabold text-[#11131C] shadow-[3px_3px_0px_#06070C] ${textClass}`}
        style={{ backgroundColor: accent }}
      >
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{(alt || 'VC').slice(0, 2).toUpperCase()}</span>
        )}
      </span>
      {statusDotClass && (
        <span
          className={`absolute bottom-0.5 right-0.5 z-20 h-4 w-4 rounded-full border-2 border-[#11131C] ${statusDotClass}`}
        />
      )}
    </span>
  );
};

const GridTileMedia: React.FC<{ drop: PulseDrop }> = ({ drop }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [drop.mediaUrl, drop.posterUrl]);

  if (drop.mediaKind === 'video') {
    if (drop.posterUrl && !imgFailed) {
      return (
        <img
          src={drop.posterUrl}
          alt={drop.caption}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      );
    }
    return (
      <video
        src={drop.mediaUrl}
        muted
        playsInline
        preload="metadata"
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  if (drop.mediaKind === 'audio_stage') {
    return (
      <div
        className="relative flex h-full w-full flex-col items-center justify-center p-3 text-center"
        style={{
          background: `linear-gradient(155deg, ${drop.creatorAccent}88 0%, #141726 55%, #090B12 100%)`,
        }}
      >
        <div className="h-16 w-16 overflow-hidden rounded-full border-2 border-[#FDE047] bg-[#1A1E30] shadow-[3px_3px_0px_#06070C] sm:h-20 sm:w-20">
          {drop.mediaUrl && !imgFailed ? (
            <img
              src={drop.mediaUrl}
              alt={drop.musicTrack?.title || drop.caption}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Disc3 className="h-8 w-8 text-[#FDE047]" />
            </div>
          )}
        </div>
        <p
          dir="auto"
          className="mt-2.5 line-clamp-2 font-display text-[11px] font-extrabold leading-tight text-white"
        >
          {drop.musicTrack?.title || drop.caption}
        </p>
      </div>
    );
  }

  if (drop.mediaKind === 'server_stage') {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center p-3 text-center"
        style={{
          background: `linear-gradient(155deg, ${drop.creatorAccent} 0%, #1F264A 52%, #0E111E 100%)`,
        }}
      >
        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#11131C] bg-white shadow-[3px_3px_0px_#06070C]">
          {drop.mediaUrl && !imgFailed ? (
            <img
              src={drop.mediaUrl}
              alt={drop.creatorName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <span className="font-display text-lg font-extrabold text-[#11131C]">
              {drop.serverCode || drop.creatorName.slice(0, 2).toUpperCase()}
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-1 font-display text-xs font-extrabold text-white">
          {drop.creatorName}
        </p>
        <span className="mt-1 font-mono text-[10px] font-bold text-[#FDE047]">
          {drop.serverOnlineCount ?? 0} online
        </span>
      </div>
    );
  }

  if (drop.mediaUrl && !imgFailed) {
    return (
      <img
        src={drop.mediaUrl}
        alt={drop.caption}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    );
  }

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center p-3 text-center"
      style={{
        background: `linear-gradient(160deg, ${drop.creatorAccent}55 0%, #161A2C 100%)`,
      }}
    >
      <Film className="h-8 w-8 text-[#CBD3F2]" />
      <p dir="auto" className="mt-2 line-clamp-2 text-[11px] font-bold text-white">
        {drop.caption}
      </p>
    </div>
  );
};

export const PulseProfileView: React.FC<PulseProfileViewProps> = ({
  target,
  selfMember,
  members,
  servers,
  allKnownDrops,
  onBack,
  onOpenProfile,
  onOpenDm,
  onOpenCreateDrop,
  onOpenShareDrop,
  onOpenMusicTrack,
  onOpenServer,
  onOpenSettings,
  onJumpToFeedDrop,
  onDeleteDrop,
}) => {
  const [, setStoreTick] = useState(0);
  useEffect(() => pulseStore.subscribe(() => setStoreTick((t) => t + 1)), []);

  const snap = pulseStore.getSnapshot();
  const selfHandle = slugHandle(selfMember.username || selfMember.displayName);
  const normHandle = target.handle.toLowerCase();

  // Resolve matching Voskchat member (for direct DM redirect, avatar decoration, live status)
  const matchedMember = useMemo(() => {
    if (target.memberUid) {
      const byUid = members.find((m) => m.uid === target.memberUid);
      if (byUid) return byUid;
    }
    return (
      members.find(
        (m) =>
          !m.isBot &&
          (slugHandle(m.username) === normHandle ||
            m.username.toLowerCase() === normHandle)
      ) ?? null
    );
  }, [members, normHandle, target.memberUid]);

  const isSelf =
    matchedMember?.uid === selfMember.uid ||
    target.memberUid === selfMember.uid ||
    normHandle === selfHandle;

  const matchedServer = useMemo(() => {
    if (target.serverId) {
      return servers.find((s) => s.id === target.serverId) ?? null;
    }
    return servers.find((s) => slugHandle(s.name) === normHandle) ?? null;
  }, [servers, target.serverId, normHandle]);

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [selectedDrop, setSelectedDrop] = useState<PulseDrop | null>(null);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [listModal, setListModal] = useState<'followers' | 'following' | 'blocked' | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [modalMuted, setModalMuted] = useState(snap.isMuted);
  const modalAudioRef = useRef<HTMLAudioElement | null>(null);

  // Reset UI sub-states whenever switching to another profile
  useEffect(() => {
    setActiveTab('posts');
    setSelectedDrop(null);
    setIsEditingBio(false);
    setListModal(null);
    setConfirmDeleteId(null);
  }, [normHandle]);

  // Escape closes modals first, then profile view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (selectedDrop) {
        setSelectedDrop(null);
      } else if (listModal) {
        setListModal(null);
      } else if (isEditingBio) {
        setIsEditingBio(false);
      } else {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDrop, listModal, isEditingBio, onBack]);

  // Sync audio playback when previewing an audio drop modal
  useEffect(() => {
    const audio = modalAudioRef.current;
    if (!audio) return;
    if (!selectedDrop || selectedDrop.mediaKind !== 'audio_stage' || !selectedDrop.audioUrl) {
      audio.pause();
      if (audio.getAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
      }
      return;
    }
    audio.src = selectedDrop.audioUrl;
    audio.muted = modalMuted;
    audio.play().catch(() => {});
  }, [selectedDrop, modalMuted]);

  useEffect(() => {
    if (modalAudioRef.current) {
      modalAudioRef.current.muted = modalMuted;
    }
  }, [modalMuted]);

  const effectiveHandle = isSelf ? selfHandle : normHandle;
  const effectiveDisplayName = isSelf
    ? selfMember.displayName
    : matchedMember?.displayName || matchedServer?.name || target.displayName;
  const effectiveAvatar = isSelf
    ? selfMember.avatar
    : matchedMember?.avatar || matchedServer?.iconUrl || target.avatar;
  const effectiveAccent = target.accent || (isSelf ? '#48E58B' : '#4B55F6');
  const effectiveDecoration = isSelf
    ? selfMember.avatarDecoration
    : matchedMember?.avatarDecoration;
  const effectiveStatusDot = isSelf
    ? STATUS_DOT_CLASS[selfMember.status]
    : matchedMember
      ? STATUS_DOT_CLASS[matchedMember.status]
      : undefined;

  const effectiveBanner = isSelf
    ? selfMember.banner
    : matchedMember?.banner;
  const effectiveProfileTheme = isSelf
    ? selfMember.profileTheme
    : matchedMember?.profileTheme;
  const profileThemeStyle = useMemo(
    () => resolveProfileThemeStyle(effectiveProfileTheme),
    [effectiveProfileTheme]
  );

  const effectiveEmail = isSelf ? selfMember.email : matchedMember?.email;
  const effectiveIsOwner = isSelf ? selfMember.isOwner : matchedMember?.isOwner;
  const effectiveHubRole = isSelf ? selfMember.hubRole : matchedMember?.hubRole;
  const effectiveVoskPlusTier = isSelf
    ? selfMember.voskPlusTier
    : matchedMember?.voskPlusTier;
  const effectiveIsBot = isSelf ? selfMember.isBot : matchedMember?.isBot;

  const isTargetRootOwner = isRootOwnerPulseIdentity({
    handle: effectiveHandle,
    email: effectiveEmail,
    isOwner: effectiveIsOwner,
    hubRole: effectiveHubRole,
  });
  const isTargetVerified = pulseStore.isVerified(effectiveHandle, {
    email: effectiveEmail,
    isOwner: effectiveIsOwner,
    hubRole: effectiveHubRole,
  });
  const isTargetSuspended = pulseStore.isSuspended(effectiveHandle);
  const isTargetBlocked = !isSelf && pulseStore.isBlocked(effectiveHandle);
  const blockedHandles = snap.blockedHandles ?? [];

  const customBio = pulseStore.getProfileBio(effectiveHandle);
  const displayBio =
    customBio ||
    (isSelf
      ? selfMember.customStatus
      : matchedMember?.customStatus ||
        matchedServer?.welcomeMessage ||
        '');

  const creatorTypeLabel = isSelf
    ? 'Your Pulse Profile'
    : matchedMember
      ? 'Voskchat Member'
      : matchedServer
        ? 'Community Server'
        : target.kind === 'sound'
          ? 'Music Artist'
          : target.kind === 'clip'
            ? 'Motion Creator'
            : 'Creator';

  // Deduplicated pool of all known drops (userDrops + current feed + repost cache)
  const dropPool = useMemo(() => {
    const map = new Map<string, PulseDrop>();
    snap.userDrops.forEach((d) => map.set(d.id, d));
    allKnownDrops.forEach((d) => {
      if (!map.has(d.id)) map.set(d.id, d);
    });
    Object.values(snap.repostedDropsCache).forEach((d) => {
      if (!map.has(d.id)) map.set(d.id, d);
    });
    return Array.from(map.values());
  }, [snap.userDrops, allKnownDrops, snap.repostedDropsCache]);

  // Posts published by this profile
  const profilePosts = useMemo(() => {
    return dropPool
      .filter((d) => {
        if (isSelf) {
          return d.ownerUid === selfMember.uid || (d.isUserCreated && d.creatorHandle.toLowerCase() === selfHandle);
        }
        if (matchedMember && d.ownerUid === matchedMember.uid) return true;
        if (matchedServer && d.serverId === matchedServer.id) return true;
        return d.creatorHandle.toLowerCase() === effectiveHandle;
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [dropPool, isSelf, selfMember.uid, selfHandle, matchedMember, matchedServer, effectiveHandle]);

  // Reposts by this profile (real reposts tracked in pulseStore for self)
  const profileReposts = useMemo(() => {
    if (!isSelf) return [];
    const byId = new Map(dropPool.map((d) => [d.id, d]));
    return snap.repostedIds
      .map((id) => byId.get(id))
      .filter((d): d is PulseDrop => Boolean(d));
  }, [isSelf, dropPool, snap.repostedIds]);

  const followers: PulseFollowerRecord[] = pulseStore.getFollowers(effectiveHandle);
  const followingProfiles = isSelf ? pulseStore.getFollowedProfiles() : [];
  const followersCount = followers.length;
  const followingCount = isSelf ? followingProfiles.length : 0;
  const targetFollowStatus = isSelf ? 'none' : pulseStore.getFollowStatus(effectiveHandle);
  const isFollowingTarget = targetFollowStatus === 'following';
  const isTargetPrivate = pulseStore.isPrivate(effectiveHandle);
  const canViewTargetContent = pulseStore.canViewAccount(effectiveHandle, selfHandle);
  const incomingRequestsCount = isSelf
    ? pulseStore.getIncomingFollowRequests(selfHandle).length
    : 0;
  const effectiveStatusDotVisible =
    isSelf || pulseStore.getSettings(effectiveHandle).showActivityStatus
      ? effectiveStatusDot
      : undefined;

  const actorPayload = useMemo(
    () => ({
      uid: selfMember.uid,
      handle: selfHandle,
      displayName: selfMember.displayName,
      avatar: selfMember.avatar,
      accent: '#48E58B',
    }),
    [selfMember.uid, selfHandle, selfMember.displayName, selfMember.avatar]
  );

  const handleToggleFollow = (
    handle: string,
    extra?: {
      artistNameForMusic?: string;
      displayName?: string;
      avatar?: string;
      accent?: string;
      memberUid?: string;
      kind?: PulseDropKind;
      serverId?: string;
    }
  ) => {
    pulseStore.toggleFollow(handle, {
      artistNameForMusic: extra?.artistNameForMusic,
      actor: actorPayload,
      targetProfile: extra
        ? {
            handle,
            displayName: extra.displayName || handle,
            avatar: extra.avatar,
            accent: extra.accent,
            memberUid: extra.memberUid,
            kind: extra.kind,
            serverId: extra.serverId,
          }
        : undefined,
    });
  };

  const handleSaveBio = (e: React.FormEvent) => {
    e.preventDefault();
    pulseStore.setProfileBio(effectiveHandle, bioDraft);
    setIsEditingBio(false);
  };

  const gridItems = activeTab === 'posts' ? profilePosts : profileReposts;

  const activeModalDrop = selectedDrop
    ? dropPool.find((d) => d.id === selectedDrop.id) ?? selectedDrop
    : null;
  const modalComments = activeModalDrop ? pulseStore.getComments(activeModalDrop.id) : [];

  const featuredTrack =
    target.musicTrack ??
    profilePosts.find((d) => d.musicTrack)?.musicTrack ??
    null;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0E1019] text-white">
      {/* Audio player strictly for inline modal preview */}
      <audio ref={modalAudioRef} loop preload="metadata" />

      {/* Subtle ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage: `radial-gradient(circle at 18% 12%, ${effectiveAccent}33, transparent 42%), radial-gradient(circle at 82% 86%, rgba(255,107,158,0.16), transparent 44%)`,
        }}
      />

      {/* Sticky Top Profile Header */}
      <header className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#252A42] bg-[#121522]/92 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#1E2338] px-3 text-xs font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#272D47] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-extrabold leading-none text-white sm:text-base">
              @{effectiveHandle}
            </h2>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#94A3B8]">
              {creatorTypeLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isSelf ? (
            <button
              type="button"
              onClick={onOpenCreateDrop}
              className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <Plus className="h-4 w-4 stroke-[2.75]" />
              <span>New Drop</span>
            </button>
          ) : matchedMember && matchedMember.uid !== selfMember.uid ? (
            <button
              type="button"
              onClick={() => onOpenDm(matchedMember.uid)}
              className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] px-3.5 text-xs font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.22)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Message</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Scrollable Profile Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
        <div className="mx-auto w-full max-w-[920px] space-y-6">
          {/* Instagram-style Cartoon Profile Hero Card with Banner */}
          <section className="overflow-hidden rounded-[28px] border-2 border-[#11131C] bg-[#16192A]/95 shadow-[6px_6px_0px_#06070C] dark:border-[#323958]">
            {/* Profile Banner */}
            <div className="relative h-32 w-full overflow-hidden border-b-2 border-[#11131C] sm:h-40">
              {effectiveBanner ? (
                <img
                  src={effectiveBanner}
                  alt={`${effectiveDisplayName} banner`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : profileThemeStyle ? (
                <div
                  className="h-full w-full"
                  style={{ background: profileThemeStyle.bannerBackground }}
                />
              ) : (
                <div
                  className="h-full w-full"
                  style={{
                    backgroundColor: '#2F379E',
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.22) 1.5px, transparent 1.5px), linear-gradient(125deg, #4B55F6 0%, #2F379E 58%, #1E2468 100%)',
                    backgroundSize: '18px 18px, 100% 100%',
                  }}
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 to-transparent"
              />
              {isTargetSuspended && (
                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#F43F5E] px-2.5 py-1 font-mono text-[10px] font-extrabold text-white shadow-[2px_2px_0px_#06070C]">
                  <Ban className="h-3 w-3" />
                  Suspended on Pulse
                </span>
              )}
            </div>

            <div className="px-5 pb-6 pt-0 sm:px-7 sm:pb-7">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:gap-7">
              {/* Avatar overlapping bottom-left edge of banner */}
              <div className="relative z-10 -mt-12 shrink-0 sm:-mt-14">
                <div className="rounded-full bg-[#16192A] p-1 shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
                  <SafeAvatar
                    src={effectiveAvatar}
                    alt={effectiveDisplayName}
                    accent={effectiveAccent}
                    decorationId={effectiveDecoration}
                    statusDotClass={effectiveStatusDotVisible}
                    sizeClass="h-24 w-24 sm:h-28 sm:w-28"
                    textClass="text-2xl sm:text-3xl"
                  />
                </div>
              </div>

              {/* Identity + Badges + Stats + Bio + Actions */}
              <div className="flex min-w-0 flex-1 flex-col items-center pt-1 text-center sm:items-start sm:pt-3 sm:text-left">
                <div className="flex flex-col items-center sm:items-start">
                  <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 sm:justify-start">
                    <h1 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                      {effectiveDisplayName}
                    </h1>
                    {isTargetVerified && (
                      <VerifiedBadge
                        size="sm"
                        label={
                          isTargetRootOwner
                            ? 'Root Owner · Verified'
                            : 'Verified on Pulse'
                        }
                      />
                    )}
                    {(effectiveIsOwner ||
                      effectiveHubRole === 'owner' ||
                      effectiveHubRole === 'manager' ||
                      isTargetRootOwner) && (
                      <HubRoleBadge
                        role={
                          effectiveIsOwner || isTargetRootOwner
                            ? 'owner'
                            : effectiveHubRole
                        }
                        size="sm"
                      />
                    )}
                    {effectiveVoskPlusTier && (
                      <VoskPlusBadge size="sm" tier={effectiveVoskPlusTier} />
                    )}
                    {effectiveIsBot && (
                      <span className="inline-flex h-6 items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#5865F2] px-1.5 font-mono text-[10px] font-extrabold text-white shadow-[1.5px_1.5px_0px_#06070C]">
                        <Bot className="h-3 w-3" />
                        BOT
                      </span>
                    )}
                    {isTargetPrivate && (
                      <span
                        title="Private account"
                        className="inline-flex h-6 items-center gap-1 rounded-lg border-2 border-[#11131C] bg-[#2C2610] px-1.5 font-mono text-[10px] font-extrabold text-[#FDE047]"
                      >
                        <Lock className="h-3 w-3" />
                        Private
                      </span>
                    )}
                  </div>
                  <span className="mt-0.5 font-mono text-xs font-bold text-[#9CA6FF]">
                    @{effectiveHandle}
                  </span>
                </div>

                {/* Stats Row: Posts / Followers / Following */}
                <div className="mt-4 grid w-full max-w-md grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('posts')}
                    className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] px-3 py-2.5 shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FDE047] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <span className="font-display text-lg font-extrabold leading-none text-white tabular-nums sm:text-xl">
                      {formatCompactCount(profilePosts.length)}
                    </span>
                    <span className="mt-1 text-[11px] font-bold text-[#94A3B8]">
                      Posts
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setListModal('followers')}
                    className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] px-3 py-2.5 shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#48E58B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <span className="font-display text-lg font-extrabold leading-none text-white tabular-nums sm:text-xl">
                      {formatCompactCount(followersCount)}
                    </span>
                    <span className="mt-1 text-[11px] font-bold text-[#94A3B8]">
                      Followers
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setListModal('following')}
                    className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] px-3 py-2.5 shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FF6B9E] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <span className="font-display text-lg font-extrabold leading-none text-white tabular-nums sm:text-xl">
                      {formatCompactCount(followingCount)}
                    </span>
                    <span className="mt-1 text-[11px] font-bold text-[#94A3B8]">
                      Following
                    </span>
                  </button>
                </div>

                {/* Bio or inline bio editor */}
                {isEditingBio ? (
                  <form
                    onSubmit={handleSaveBio}
                    className="mt-4 w-full max-w-md space-y-2 text-left"
                  >
                    <textarea
                      dir="auto"
                      rows={2}
                      maxLength={180}
                      value={bioDraft}
                      onChange={(e) => setBioDraft(e.target.value)}
                      placeholder="Write a short Pulse bio..."
                      className="w-full rounded-2xl border-2 border-[#353D5E] bg-[#101320] px-3 py-2 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#48E58B] focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingBio(false)}
                        className="rounded-xl border-2 border-[#2B314E] bg-[#1A1E30] px-3 py-1.5 text-xs font-extrabold text-[#CBD3F2] hover:bg-[#252B46]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3.5 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                        <span>Save</span>
                      </button>
                    </div>
                  </form>
                ) : displayBio ? (
                  <p
                    dir="auto"
                    className="mt-4 max-w-md text-sm font-medium leading-relaxed text-[#E2E8F0]"
                  >
                    {displayBio}
                  </p>
                ) : isSelf ? (
                  <p className="mt-3 text-xs font-medium text-[#8E98C2]">
                    Add a short bio so people know your vibe on Pulse.
                  </p>
                ) : null}

                {/* Primary Profile Action Buttons */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                  {isSelf ? (
                    <>
                      <button
                        type="button"
                        onClick={onOpenCreateDrop}
                        className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-4 text-xs font-extrabold text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                      >
                        <Plus className="h-4 w-4 stroke-[2.75]" />
                        <span>Create Drop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBioDraft(customBio || selfMember.customStatus || '');
                          setIsEditingBio(true);
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#242A44] px-4 text-xs font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2F3656] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit Bio</span>
                      </button>
                      {onOpenSettings && (
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="relative inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#242A44] px-4 text-xs font-extrabold text-[#FDE047] shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2F3656] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                        >
                          <Settings className="h-3.5 w-3.5" />
                          <span>Settings</span>
                          {incomingRequestsCount > 0 && (
                            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4D79] px-1 font-mono text-[10px] font-black text-white">
                              {incomingRequestsCount}
                            </span>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setListModal('blocked')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#242A44] px-4 text-xs font-extrabold text-[#FDA4AF] shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#3A1622] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Blocked ({blockedHandles.length})</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {!isTargetBlocked && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFollow(effectiveHandle, {
                              artistNameForMusic:
                                target.kind === 'sound' ? target.displayName : undefined,
                              displayName: effectiveDisplayName,
                              avatar: effectiveAvatar,
                              accent: effectiveAccent,
                              memberUid: matchedMember?.uid,
                              kind: target.kind,
                              serverId: matchedServer?.id,
                            })
                          }
                          className={`inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] px-5 text-xs font-extrabold shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                            isFollowingTarget
                              ? 'bg-[#48E58B] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,3px_3px_0px_#06070C]'
                              : targetFollowStatus === 'requested'
                                ? 'bg-[#2B314E] text-[#FDE047]'
                                : 'bg-[#FDE047] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,3px_3px_0px_#06070C]'
                          }`}
                        >
                          {isFollowingTarget ? (
                            <>
                              <UserCheck className="h-4 w-4 stroke-[2.5]" />
                              <span>Following</span>
                            </>
                          ) : targetFollowStatus === 'requested' ? (
                            <>
                              <Clock className="h-4 w-4 stroke-[2.5]" />
                              <span>Requested</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-4 w-4 stroke-[2.5]" />
                              <span>Follow</span>
                            </>
                          )}
                        </button>
                      )}

                      {/* Redirect directly to existing Voskchat DM/PV */}
                      {!isTargetBlocked &&
                        matchedMember &&
                        matchedMember.uid !== selfMember.uid && (
                          <button
                            type="button"
                            onClick={() => onOpenDm(matchedMember.uid)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] px-4 text-xs font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.2)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>Direct Message</span>
                          </button>
                        )}

                      {!isTargetBlocked && matchedServer && (
                        <button
                          type="button"
                          onClick={() => onOpenServer(matchedServer.id)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#242A44] px-4 text-xs font-extrabold text-[#FDE047] shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2F3656] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                        >
                          <Hash className="h-3.5 w-3.5" />
                          <span>Open Server</span>
                        </button>
                      )}

                      {!isTargetBlocked && featuredTrack && (
                        <button
                          type="button"
                          onClick={() => onOpenMusicTrack(featuredTrack)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#242A44] px-4 text-xs font-extrabold text-[#48E58B] shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#2F3656] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                        >
                          <Music2 className="h-3.5 w-3.5" />
                          <span>Open Music</span>
                        </button>
                      )}

                      {!isTargetRootOwner && (
                        <button
                          type="button"
                          onClick={() => pulseStore.toggleBlock(effectiveHandle)}
                          className={`inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] px-4 text-xs font-extrabold shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                            isTargetBlocked
                              ? 'bg-[#48E58B] text-[#11131C]'
                              : 'bg-[#3A1622] text-[#FDA4AF] hover:bg-[#4C1D2E]'
                          }`}
                        >
                          <Ban className="h-3.5 w-3.5" />
                          <span>{isTargetBlocked ? 'Unblock User' : 'Block User'}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
            </div>
          </section>

          {isTargetBlocked ? (
            <section className="flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-[#FB7185]/50 bg-[#1B1220]/90 px-6 py-14 text-center shadow-[6px_6px_0px_#06070C]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#3A1622] text-[#FDA4AF] shadow-[3px_3px_0px_#06070C]">
                <ShieldCheck className="h-7 w-7" />
              </span>
              <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                You blocked @{effectiveHandle}
              </h3>
              <p className="mt-1.5 max-w-sm text-xs font-medium leading-relaxed text-[#CBD3F2]">
                Their drops and reposts are hidden from your Pulse feed and profile view. Unblock anytime to see their posts again.
              </p>
              <button
                type="button"
                onClick={() => pulseStore.toggleBlock(effectiveHandle)}
                className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-5 text-xs font-extrabold text-[#11131C] shadow-[3px_3px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <Ban className="h-4 w-4" />
                <span>Unblock @{effectiveHandle}</span>
              </button>
            </section>
          ) : !canViewTargetContent ? (
            <section className="flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-[#FDE047]/45 bg-[#1B1920]/90 px-6 py-14 text-center shadow-[6px_6px_0px_#06070C]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#2C2610] text-[#FDE047] shadow-[3px_3px_0px_#06070C]">
                <Lock className="h-7 w-7" />
              </span>
              <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                This account is private
              </h3>
              <p className="mt-1.5 max-w-sm text-xs font-medium leading-relaxed text-[#CBD3F2]">
                Follow @{effectiveHandle} to see their reels, posts, reposts, and stories once they approve your request.
              </p>
              <button
                type="button"
                onClick={() =>
                  handleToggleFollow(effectiveHandle, {
                    displayName: effectiveDisplayName,
                    avatar: effectiveAvatar,
                    accent: effectiveAccent,
                    memberUid: matchedMember?.uid,
                    kind: target.kind,
                    serverId: matchedServer?.id,
                  })
                }
                className={`mt-5 inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] px-5 text-xs font-extrabold shadow-[3px_3px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                  targetFollowStatus === 'requested'
                    ? 'bg-[#2B314E] text-[#FDE047]'
                    : 'bg-[#FDE047] text-[#11131C]'
                }`}
              >
                {targetFollowStatus === 'requested' ? (
                  <>
                    <Clock className="h-4 w-4 stroke-[2.5]" />
                    <span>Requested — Cancel</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4 stroke-[2.5]" />
                    <span>Send Follow Request</span>
                  </>
                )}
              </button>
            </section>
          ) : (
            <>
          {/* Instagram-style Separate Tabs: Posts / Reposts */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className={`inline-flex h-11 flex-1 max-w-[240px] items-center justify-center gap-2 rounded-2xl border-2 px-4 text-xs font-extrabold transition-all duration-150 sm:text-sm ${
                activeTab === 'posts'
                  ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,3px_3px_0px_#06070C]'
                  : 'border-[#2B314E] bg-[#16192A] text-[#CBD3F2] hover:-translate-y-0.5 hover:border-[#4B55F6] hover:text-white'
              }`}
            >
              <Grid3X3 className="h-4 w-4 stroke-[2.5]" />
              <span>Posts</span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {profilePosts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('reposts')}
              className={`inline-flex h-11 flex-1 max-w-[240px] items-center justify-center gap-2 rounded-2xl border-2 px-4 text-xs font-extrabold transition-all duration-150 sm:text-sm ${
                activeTab === 'reposts'
                  ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,3px_3px_0px_#06070C]'
                  : 'border-[#2B314E] bg-[#16192A] text-[#CBD3F2] hover:-translate-y-0.5 hover:border-[#48E58B] hover:text-white'
              }`}
            >
              <Repeat2 className="h-4 w-4 stroke-[2.5]" />
              <span>Reposts</span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {profileReposts.length}
              </span>
            </button>
          </div>

          {/* 3-Column Post Grid */}
          {gridItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-[#2C3352] bg-[#141726]/70 px-6 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] text-[#FDE047] shadow-[3px_3px_0px_#06070C]">
                {activeTab === 'posts' ? (
                  <Grid3X3 className="h-6 w-6" />
                ) : (
                  <Repeat2 className="h-6 w-6 text-[#48E58B]" />
                )}
              </span>
              <h3 className="mt-4 font-display text-base font-extrabold text-white">
                {activeTab === 'posts'
                  ? isSelf
                    ? 'No drops posted yet'
                    : 'No drops found yet'
                  : isSelf
                    ? 'No reposts yet'
                    : 'No public reposts yet'}
              </h3>
              <p className="mt-1.5 max-w-xs text-xs font-medium leading-relaxed text-[#94A3B8]">
                {activeTab === 'posts'
                  ? isSelf
                    ? 'Share your first video, photo, or GIF to build your Pulse grid.'
                    : 'Scroll the Pulse feed to discover more drops from this creator.'
                  : isSelf
                    ? 'Tap the Repost button on any drop in Pulse and it will appear right here.'
                    : `Reposts from @${effectiveHandle} will show up here when shared.`}
              </p>
              {activeTab === 'posts' && isSelf ? (
                <button
                  type="button"
                  onClick={onOpenCreateDrop}
                  className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-4 text-xs font-extrabold text-[#11131C] shadow-[3px_3px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <Plus className="h-4 w-4 stroke-[2.75]" />
                  <span>Post First Drop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBack}
                  className="mt-5 inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#FDE047] px-4 text-xs font-extrabold text-[#11131C] shadow-[3px_3px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <span>Explore Feed</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
              {gridItems.map((drop) => {
                const liked = pulseStore.isLiked(drop.id);
                const likes = drop.baseLikes + (liked ? 1 : 0);
                const comments = drop.baseComments + pulseStore.getComments(drop.id).length;

                return (
                  <button
                    key={drop.id}
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      setSelectedDrop(drop);
                    }}
                    className="group relative aspect-[3/4] w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#141726] text-left shadow-[4px_4px_0px_#06070C] transition-all duration-150 hover:-translate-y-1 hover:border-[#FDE047] hover:shadow-[5px_6px_0px_#06070C] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none dark:border-[#323958]"
                  >
                    <GridTileMedia drop={drop} />

                    {/* Subtle corner type icon */}
                    <div className="pointer-events-none absolute right-2 top-2 z-10 flex items-center gap-1">
                      {activeTab === 'reposts' && (
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#06070C]">
                          <Repeat2 className="h-3.5 w-3.5 stroke-[2.5]" />
                        </span>
                      )}
                      {drop.mediaKind === 'video' && (
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-[#11131C] bg-black/70 text-white backdrop-blur-xs">
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        </span>
                      )}
                      {drop.mediaKind === 'audio_stage' && (
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C]">
                          <Music2 className="h-3.5 w-3.5" />
                        </span>
                      )}
                      {drop.mediaKind === 'server_stage' && (
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FF6B9E] text-[#11131C]">
                          <Radio className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    {/* Hover overlay with real counts */}
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/60 opacity-0 backdrop-blur-[2px] transition-opacity duration-150 group-hover:opacity-100">
                      <div className="flex items-center gap-4 text-white">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold tabular-nums">
                          <Heart
                            className={`h-4 w-4 ${liked ? 'fill-[#FF4D79] text-[#FF4D79]' : ''}`}
                          />
                          {formatCompactCount(likes)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold tabular-nums">
                          <MessageCircle className="h-4 w-4" />
                          {formatCompactCount(comments)}
                        </span>
                      </div>
                      <p
                        dir="auto"
                        className="mt-2 line-clamp-2 max-w-[85%] text-center text-[11px] font-semibold text-white/90"
                      >
                        {drop.caption}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
            </>
          )}
        </div>
      </div>

      {/* Followers / Following Modal */}
      {listModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setListModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[76dvh] w-full max-w-md flex-col overflow-hidden rounded-[26px] border-2 border-[#11131C] bg-[#16192A] text-white shadow-[6px_6px_0px_#06070C] dark:border-[#353D5E]"
          >
            <div className="flex items-center justify-between border-b-2 border-[#252A42] px-4 py-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#FDE047]" />
                <h3 className="font-display text-sm font-extrabold text-white">
                  {listModal === 'followers'
                    ? `Followers (${followersCount})`
                    : `Following (${followingCount})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setListModal(null)}
                aria-label="Close list"
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#22273D] text-white shadow-[2px_2px_0px_#06070C] hover:bg-[#2F3656]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3.5">
              {listModal === 'followers' ? (
                followers.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <Users className="h-9 w-9 text-[#4B55F6]/70" />
                    <p className="mt-2 font-display text-sm font-extrabold text-white">
                      No followers yet
                    </p>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      Real people who follow @{effectiveHandle} will appear here.
                    </p>
                  </div>
                ) : (
                  followers.map((f) => {
                    const fMember =
                      members.find((m) => m.uid === f.uid) ??
                      members.find((m) => slugHandle(m.username) === f.handle.toLowerCase()) ??
                      null;
                    return (
                      <div
                        key={`${f.uid}_${f.handle}`}
                        className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-[#252A42] bg-[#1B1F33] px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setListModal(null);
                            onOpenProfile({
                              handle: f.handle,
                              displayName: f.displayName,
                              avatar: f.avatar,
                              accent: f.accent,
                              memberUid: f.uid,
                            });
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <SafeAvatar
                            src={f.avatar}
                            alt={f.displayName}
                            accent={f.accent}
                            sizeClass="h-10 w-10"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-display text-xs font-extrabold text-white">
                              {f.displayName}
                            </p>
                            <p className="truncate font-mono text-[10px] font-semibold text-[#9CA6FF]">
                              @{f.handle} · {formatRelativeTime(f.followedAtMs)}
                            </p>
                          </div>
                        </button>
                        {fMember && fMember.uid !== selfMember.uid && (
                          <button
                            type="button"
                            onClick={() => {
                              setListModal(null);
                              onOpenDm(fMember.uid);
                            }}
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#4B55F6] px-2.5 text-[11px] font-extrabold text-white shadow-[2px_2px_0px_#06070C]"
                          >
                            <Send className="h-3 w-3" />
                            <span>DM</span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )
              ) : followingProfiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <UserPlus className="h-9 w-9 text-[#48E58B]/75" />
                  <p className="mt-2 font-display text-sm font-extrabold text-white">
                    {isSelf ? 'Not following anyone yet' : 'Following list is private'}
                  </p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    {isSelf
                      ? 'Follow creators in Pulse to see them listed here.'
                      : 'You can manage who you follow from your own Pulse profile.'}
                  </p>
                </div>
              ) : (
                followingProfiles.map((fp) => {
                  const pMember =
                    (fp.memberUid && members.find((m) => m.uid === fp.memberUid)) ||
                    members.find((m) => slugHandle(m.username) === fp.handle.toLowerCase()) ||
                    null;
                  return (
                    <div
                      key={fp.handle}
                      className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#252A42] bg-[#1B1F33] px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setListModal(null);
                          onOpenProfile({
                            handle: fp.handle,
                            displayName: pMember?.displayName || fp.displayName,
                            avatar: pMember?.avatar || fp.avatar,
                            accent: fp.accent,
                            memberUid: pMember?.uid || fp.memberUid,
                            kind: fp.kind,
                            serverId: fp.serverId,
                          });
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <SafeAvatar
                          src={pMember?.avatar || fp.avatar}
                          alt={pMember?.displayName || fp.displayName}
                          accent={fp.accent}
                          sizeClass="h-10 w-10"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold text-white">
                            {pMember?.displayName || fp.displayName}
                          </p>
                          <p className="truncate font-mono text-[10px] font-semibold text-[#9CA6FF]">
                            @{fp.handle}
                          </p>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {pMember && pMember.uid !== selfMember.uid && (
                          <button
                            type="button"
                            onClick={() => {
                              setListModal(null);
                              onOpenDm(pMember.uid);
                            }}
                            aria-label="Message"
                            className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#06070C]"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleFollow(fp.handle)}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#282E4A] px-2.5 text-[11px] font-extrabold text-[#CBD3F2] shadow-[2px_2px_0px_#06070C] hover:bg-[#3A1924] hover:text-[#FDA4AF]"
                        >
                          <UserMinus className="h-3 w-3" />
                          <span>Unfollow</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blocked Users Modal */}
      {listModal === 'blocked' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setListModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[75dvh] w-full max-w-md flex-col overflow-hidden rounded-[28px] border-2 border-[#11131C] bg-[#16192A] shadow-[8px_8px_0px_#06070C] dark:border-[#323958]"
          >
            <div className="flex items-center justify-between border-b-2 border-[#252A42] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Ban className="h-4 w-4 text-[#FDA4AF]" />
                <h3 className="font-display text-sm font-extrabold text-white">
                  Blocked Accounts ({blockedHandles.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setListModal(null)}
                aria-label="Close blocked list"
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#242A44] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {blockedHandles.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="font-display text-sm font-extrabold text-white">
                    No blocked accounts
                  </p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Users you block on Pulse will appear here.
                  </p>
                </div>
              ) : (
                blockedHandles.map((bh) => {
                  const matched = members.find(
                    (m) => slugHandle(m.username || m.displayName) === slugHandle(bh)
                  );
                  return (
                    <div
                      key={bh}
                      className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#252A42] bg-[#1E2338] p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <SafeAvatar
                          src={matched?.avatar}
                          alt={matched?.displayName || bh}
                          sizeClass="h-9 w-9"
                          textClass="text-xs"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold text-white">
                            {matched?.displayName || `@${bh}`}
                          </p>
                          <p className="truncate font-mono text-[10px] font-bold text-[#9CA6FF]">
                            @{bh}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => pulseStore.toggleBlock(bh)}
                        className="shrink-0 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
                      >
                        Unblock
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Reel / Post Viewer Modal */}
      {activeModalDrop && (() => {
        const liked = pulseStore.isLiked(activeModalDrop.id);
        const reposted = pulseStore.isReposted(activeModalDrop.id);
        const saved = pulseStore.isSaved(activeModalDrop.id);
        const likeCount = activeModalDrop.baseLikes + (liked ? 1 : 0);
        const repostCount = activeModalDrop.baseReposts + (reposted ? 1 : 0);
        const commentCount = activeModalDrop.baseComments + modalComments.length;
        const shareCount =
          activeModalDrop.baseShares + pulseStore.getShareBoost(activeModalDrop.id);
        const isOwner =
          activeModalDrop.isUserCreated && activeModalDrop.ownerUid === selfMember.uid;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
            onClick={() => {
              setSelectedDrop(null);
              setConfirmDeleteId(null);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-[28px] border-2 border-[#11131C] bg-[#141726] shadow-[8px_8px_0px_#06070C] md:h-[min(84dvh,680px)] md:flex-row dark:border-[#353D5E]"
            >
              {/* Left Stage */}
              <div className="relative flex aspect-[9/11] w-full shrink-0 items-center justify-center bg-[#090B12] md:aspect-auto md:h-full md:w-[54%]">
                {activeModalDrop.mediaKind === 'video' ? (
                  <video
                    src={activeModalDrop.mediaUrl}
                    poster={activeModalDrop.posterUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    muted={modalMuted}
                    className="h-full w-full object-contain"
                  />
                ) : activeModalDrop.mediaKind === 'audio_stage' ? (
                  <div className="relative h-full w-full">
                    <GridTileMedia drop={activeModalDrop} />
                    <button
                      type="button"
                      onClick={() => setModalMuted((m) => !m)}
                      aria-label={modalMuted ? 'Unmute' : 'Mute'}
                      className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-black/75 text-white shadow-[2px_2px_0px_#06070C]"
                    >
                      {modalMuted ? (
                        <VolumeX className="h-4 w-4 text-[#FF6B9E]" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-[#48E58B]" />
                      )}
                    </button>
                  </div>
                ) : activeModalDrop.mediaKind === 'server_stage' ? (
                  <GridTileMedia drop={activeModalDrop} />
                ) : (
                  <img
                    src={activeModalDrop.mediaUrl}
                    alt={activeModalDrop.caption}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDrop(null);
                    setConfirmDeleteId(null);
                  }}
                  aria-label="Close post"
                  className="absolute left-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-black/70 text-white shadow-[2px_2px_0px_#06070C] md:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Right Details + Actions + Comments */}
              <div className="flex min-h-0 flex-1 flex-col border-t-2 border-[#252A42] bg-[#16192A] md:border-l-2 md:border-t-0">
                <div className="flex items-center justify-between gap-2 border-b-2 border-[#252A42] px-4 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDrop(null);
                      onOpenProfile({
                        handle: activeModalDrop.creatorHandle,
                        displayName: activeModalDrop.creatorName,
                        avatar: activeModalDrop.creatorAvatar,
                        accent: activeModalDrop.creatorAccent,
                        memberUid: activeModalDrop.ownerUid,
                        kind: activeModalDrop.kind,
                        serverId: activeModalDrop.serverId,
                        musicTrack: activeModalDrop.musicTrack,
                      });
                    }}
                    className="flex min-w-0 items-center gap-2.5 text-left"
                  >
                    <SafeAvatar
                      src={activeModalDrop.creatorAvatar}
                      alt={activeModalDrop.creatorName}
                      accent={activeModalDrop.creatorAccent}
                      sizeClass="h-9 w-9"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-extrabold text-white">
                        @{activeModalDrop.creatorHandle}
                      </p>
                      <p className="flex items-center gap-1 truncate text-[10px] font-semibold text-[#94A3B8]">
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">{activeModalDrop.locationOrTag}</span>
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDrop(null);
                      setConfirmDeleteId(null);
                    }}
                    aria-label="Close post"
                    className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#22273D] text-white shadow-[2px_2px_0px_#06070C] hover:bg-[#2F3656] md:flex"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Caption + Action Bar */}
                <div className="shrink-0 space-y-2.5 border-b border-white/10 px-4 pt-3 pb-2">
                  <p dir="auto" className="text-sm font-semibold leading-snug text-[#F1F5F9]">
                    {activeModalDrop.caption}
                  </p>
                  {activeModalDrop.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono font-bold text-[#9CA6FF]">
                      {activeModalDrop.hashtags.slice(0, 6).map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  )}

                  {/* Tactile Action Bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => pulseStore.toggleLike(activeModalDrop)}
                      className={`inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] px-3 text-xs font-extrabold shadow-[2px_2px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                        liked
                          ? 'bg-[#FF4D79] text-white'
                          : 'bg-[#1E2338] text-white hover:border-[#FF4D79]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                      <span className="font-mono tabular-nums">{formatCompactCount(likeCount)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pulseStore.toggleRepost(activeModalDrop.id, activeModalDrop)}
                      className={`inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] px-3 text-xs font-extrabold shadow-[2px_2px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                        reposted
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#1E2338] text-white hover:border-[#48E58B]'
                      }`}
                    >
                      <Repeat2 className="h-4 w-4" />
                      <span className="font-mono tabular-nums">{formatCompactCount(repostCount)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenShareDrop(activeModalDrop)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] px-3 text-xs font-extrabold text-white shadow-[2px_2px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span className="font-mono tabular-nums">{formatCompactCount(shareCount)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pulseStore.toggleSave(activeModalDrop.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save'}
                      className={`flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#11131C] shadow-[2px_2px_0px_#06070C] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                        saved
                          ? 'bg-[#FDE047] text-[#11131C]'
                          : 'bg-[#1E2338] text-white hover:border-[#FDE047]'
                      }`}
                    >
                      <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                    </button>

                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteId === activeModalDrop.id) {
                            pulseStore.deleteUserDrop(activeModalDrop.id);
                            onDeleteDrop?.(activeModalDrop.id);
                            setConfirmDeleteId(null);
                            setSelectedDrop(null);
                          } else {
                            setConfirmDeleteId(activeModalDrop.id);
                          }
                        }}
                        className={`inline-flex h-10 items-center gap-1 rounded-2xl border-2 border-[#11131C] px-3 text-xs font-extrabold shadow-[2px_2px_0px_#06070C] transition-all ${
                          confirmDeleteId === activeModalDrop.id
                            ? 'bg-[#F43F5E] text-white'
                            : 'bg-[#3A1924] text-[#FDA4AF] hover:bg-[#F43F5E] hover:text-white'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{confirmDeleteId === activeModalDrop.id ? 'Confirm' : 'Delete'}</span>
                      </button>
                    )}

                    {onJumpToFeedDrop && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDrop(null);
                          onJumpToFeedDrop(activeModalDrop.id);
                        }}
                        className="ml-auto text-xs font-extrabold text-[#9CA6FF] hover:text-white hover:underline"
                      >
                        Open in Feed
                      </button>
                    )}
                  </div>
                </div>

                {/* Instagram-style Comments Body (GIFs, Vosk+ Super Emojis, Replies, Likes) */}
                <PulseCommentsBody
                  drop={activeModalDrop}
                  comments={modalComments}
                  selfMember={selfMember}
                  members={members}
                  embedded
                  onOpenAuthorProfile={(c) => {
                    const cmMember = members.find((m) => m.uid === c.authorUid);
                    setSelectedDrop(null);
                    onOpenProfile({
                      handle: cmMember
                        ? slugHandle(cmMember.username)
                        : slugHandle(c.authorName),
                      displayName: c.authorName,
                      avatar: c.authorAvatar,
                      memberUid: c.authorUid,
                    });
                  }}
                />
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
