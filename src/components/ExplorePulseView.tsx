import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Disc3,
  FileEdit,
  Film,
  Flame,
  Hash,
  Heart,
  Loader2,
  MapPin,
  Menu,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat2,
  Scissors,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import { MusicTrack, musicDeckEngine } from '../lib/musicDeckEngine';
import {
  PulseDrop,
  PulseFilterTab,
  buildServerPulseDrops,
  fetchPulseBatch,
  formatCompactCount,
  formatRelativeTime,
  playUploadSuccessChime,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';
import { UnreadDmNotification } from './ServerRail';
import { ReelSharePayload } from '../utils/chatPayloads';
import { uploadPulseMediaToR2 } from '../lib/supabaseStorage';
import { supabaseDb } from '../lib/supabaseDb';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { PulseProfileTarget, PulseProfileView } from './PulseProfileView';
import { HeaderNotificationBell } from './NotificationCenter';
import { VerifiedBadge } from './OwnerBadge';
import { PulseCommentsPanel } from './PulseCommentsPanel';
import { PulseStoriesBar } from './PulseStoriesBar';
import { PulseUserSearchModal } from './PulseUserSearchModal';
import { PulseSettingsModal } from './PulseSettingsModal';
import { ReelsIcon } from './ReelsIcon';
import {
  PulseCreatorAnalyticsModal,
  PulseDiscoveryModal,
  PulseDraftItem,
  PulseDraftsModal,
  PulseVideoTrimmerModal,
  VideoEditSettings,
  savePulseDraft,
} from './PulseStudioWidgets';

interface ExplorePulseViewProps {
  servers: DiscordServer[];
  members: MemberPresence[];
  friendPeerUids: string[];
  selfMember: MemberPresence;
  unreadDmNotifications: UnreadDmNotification[];
  recentDmPeers: MemberPresence[];
  focusedDropId?: string | null;
  onClearFocusedDrop?: () => void;
  onShareReelToDm: (peerUid: string, reel: ReelSharePayload, note?: string) => void;
  onOpenDm: (peerUid: string) => void;
  onOpenMusicTrack: (track: MusicTrack) => void;
  onOpenServer: (serverId: string) => void;
  onOpenMobileSidebar?: () => void;
  onPulseDropPublished?: (drop: PulseDrop) => void;
  onPulseDropDeleted?: (dropId: string) => void;
}

const FILTER_TABS: Array<{
  id: PulseFilterTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'for_you', label: 'For You', icon: Flame },
  { id: 'sound', label: 'Music', icon: Music2 },
  { id: 'clip', label: 'Clips', icon: Film },
  { id: 'server', label: 'Servers', icon: Users },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'drops', label: 'Drops', icon: Sparkles },
];

const QUICK_COMMENT_EMOJIS = ['🔥', '❤️', '😂', '🎵', '👏', '💀'];

const EQ_BARS = [0.45, 0.85, 0.62, 1.0, 0.55, 0.9, 0.7, 0.48, 0.94, 0.6, 0.78, 0.5];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatDropTimestamp(createdAtMs: number): string {
  if (!Number.isFinite(createdAtMs) || createdAtMs <= 0) return '';
  const diffMs = Math.max(0, Date.now() - createdAtMs);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return diffDay === 1 ? '1 day ago' : `${diffDay} days ago`;
  return new Date(createdAtMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const SafeThumb: React.FC<{
  src?: string;
  alt: string;
  fallbackText?: string;
  accent?: string;
  className?: string;
  icon?: React.ReactNode;
}> = ({ src, alt, fallbackText, accent = '#4B55F6', className = '', icon }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      className="flex h-full w-full items-center justify-center font-display font-extrabold text-[#11131C]"
      style={{ backgroundColor: accent }}
    >
      {icon ?? (fallbackText || alt || 'VC').slice(0, 2).toUpperCase()}
    </span>
  );
};

export const ExplorePulseView: React.FC<ExplorePulseViewProps> = ({
  servers,
  members,
  friendPeerUids,
  selfMember,
  unreadDmNotifications,
  recentDmPeers,
  focusedDropId = null,
  onClearFocusedDrop,
  onShareReelToDm,
  onOpenDm,
  onOpenMusicTrack,
  onOpenServer,
  onOpenMobileSidebar,
  onPulseDropPublished,
  onPulseDropDeleted,
}) => {
  const [, setStoreTick] = useState(0);
  useEffect(() => pulseStore.subscribe(() => setStoreTick((t) => t + 1)), []);

  const snap = pulseStore.getSnapshot();
  const isMuted = snap.isMuted;

  const [volume, setVolume] = useState<number>(() => {
    if (typeof window === 'undefined') return 0.85;
    const saved = Number(window.localStorage.getItem('voskchat_pulse_volume_v1'));
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.85;
  });
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const volumeHideTimerRef = useRef<number | null>(null);
  const needsUnmuteGestureRef = useRef(false);
  const effectiveVolume = isMuted ? 0 : volume;

  useEffect(() => {
    try {
      window.localStorage.setItem('voskchat_pulse_volume_v1', String(volume));
    } catch {
      // Ignore quota errors
    }
  }, [volume]);

  const updateVolume = useCallback((nextVal: number) => {
    const clamped = Math.max(0, Math.min(1, nextVal));
    setVolume(clamped);
    if (clamped > 0 && pulseStore.getSnapshot().isMuted) {
      pulseStore.setMuted(false);
    } else if (clamped === 0 && !pulseStore.getSnapshot().isMuted) {
      pulseStore.setMuted(true);
    }
    if (audioRef.current) {
      audioRef.current.muted = clamped === 0;
      audioRef.current.volume = clamped;
    }
    Object.values(videoRefs.current).forEach((vid) => {
      if (!vid) return;
      vid.muted = clamped === 0;
      vid.volume = clamped;
    });
  }, []);

  const activeDropIdRef = useRef<string | null>(null);
  const pendingJumpDropIdRef = useRef<string | null>(null);

  const handleToggleMute = useCallback(() => {
    if (isMuted || volume === 0) {
      const targetVol = volume > 0 ? volume : 0.85;
      setVolume(targetVol);
      pulseStore.setMuted(false);
      needsUnmuteGestureRef.current = false;
      if (audioRef.current) {
        audioRef.current.muted = false;
        audioRef.current.volume = targetVol;
        audioRef.current.play().catch(() => {});
      }
      const activeId = activeDropIdRef.current;
      if (activeId && videoRefs.current[activeId]) {
        const vid = videoRefs.current[activeId]!;
        vid.muted = false;
        vid.volume = targetVol;
        vid.play().catch(() => {});
      }
    } else {
      pulseStore.setMuted(true);
    }
  }, [isMuted, volume]);

  const [activeTab, setActiveTab] = useState<PulseFilterTab>('for_you');
  const [feedDrops, setFeedDrops] = useState<PulseDrop[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [audioProgress, setAudioProgress] = useState<{ cur: number; dur: number }>({
    cur: 0,
    dur: 0,
  });
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [heartBurstSeq, setHeartBurstSeq] = useState(0);
  const heartBurstTimerRef = useRef<number | null>(null);

  const triggerHeartBurst = useCallback((dropId: string) => {
    if (heartBurstTimerRef.current) {
      window.clearTimeout(heartBurstTimerRef.current);
      heartBurstTimerRef.current = null;
    }
    setHeartBurstId(dropId);
    setHeartBurstSeq((s) => s + 1);
    heartBurstTimerRef.current = window.setTimeout(() => {
      setHeartBurstId((cur) => (cur === dropId ? null : cur));
      heartBurstTimerRef.current = null;
    }, 800);
  }, []);

  useEffect(() => {
    return () => {
      if (heartBurstTimerRef.current) {
        window.clearTimeout(heartBurstTimerRef.current);
      }
    };
  }, []);
  const [commentsDropId, setCommentsDropId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [shareDrop, setShareDrop] = useState<PulseDrop | null>(null);
  const [shareSearch, setShareSearch] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [sentPeerUids, setSentPeerUids] = useState<string[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isUserSearchOpen, setIsUserSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [profileTarget, setProfileTarget] = useState<PulseProfileTarget | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [createFile, setCreateFile] = useState<File | null>(null);
  const [createPreviewUrl, setCreatePreviewUrl] = useState('');
  const [createCaption, setCreateCaption] = useState('');
  const [createLocation, setCreateLocation] = useState('');
  const [createHashtags, setCreateHashtags] = useState('#VoskPulse #CreatorDrop');
  const [createError, setCreateError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [dropUploadSuccess, setDropUploadSuccess] = useState(false);
  const [isDiscoveryOpen, setIsDiscoveryOpen] = useState(false);
  const [isDraftsOpen, setIsDraftsOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isTrimmerOpen, setIsTrimmerOpen] = useState(false);
  const [videoEdit, setVideoEdit] = useState<VideoEditSettings | null>(null);
  const [discoveryFilter, setDiscoveryFilter] = useState<{ label: string; query: string } | null>(null);
  const [draftSavedToast, setDraftSavedToast] = useState(false);

  const selfHandle = useMemo(
    () => slugHandle(selfMember.username || selfMember.displayName),
    [selfMember.username, selfMember.displayName]
  );

  const followActor = useMemo(
    () => ({
      uid: selfMember.uid,
      handle: selfHandle,
      displayName: selfMember.displayName,
      avatar: selfMember.avatar,
      accent: '#48E58B',
    }),
    [selfMember.uid, selfHandle, selfMember.displayName, selfMember.avatar]
  );

  const findVoskMemberForDrop = useCallback(
    (drop: PulseDrop): MemberPresence | null => {
      if (drop.ownerUid) {
        const byUid = members.find((m) => m.uid === drop.ownerUid);
        if (byUid) return byUid;
      }
      const norm = drop.creatorHandle.toLowerCase();
      return (
        members.find(
          (m) =>
            !m.isBot &&
            (slugHandle(m.username) === norm || m.username.toLowerCase() === norm)
        ) ?? null
      );
    },
    [members]
  );

  const openProfileForDrop = useCallback(
    (drop: PulseDrop) => {
      const matched = findVoskMemberForDrop(drop);
      setProfileTarget({
        handle: drop.creatorHandle,
        displayName: matched?.displayName || drop.creatorName,
        avatar: matched?.avatar || drop.creatorAvatar || (drop.mediaKind === 'image' ? drop.posterUrl : undefined),
        accent: drop.creatorAccent,
        memberUid: matched?.uid || drop.ownerUid,
        kind: drop.kind,
        serverId: drop.serverId,
        musicTrack: drop.musicTrack,
      });
    },
    [findVoskMemberForDrop]
  );

  const openMyProfile = useCallback(() => {
    setProfileTarget({
      handle: selfHandle,
      displayName: selfMember.displayName,
      avatar: selfMember.avatar,
      accent: '#48E58B',
      memberUid: selfMember.uid,
      kind: 'user_drop',
    });
  }, [selfHandle, selfMember.displayName, selfMember.avatar, selfMember.uid]);

  const toggleFollowDrop = useCallback(
    (drop: PulseDrop) => {
      const matched = findVoskMemberForDrop(drop);
      pulseStore.toggleFollow(drop.creatorHandle, {
        artistNameForMusic: drop.kind === 'sound' ? drop.musicTrack?.artist : undefined,
        actor: followActor,
        targetProfile: {
          handle: drop.creatorHandle,
          displayName: matched?.displayName || drop.creatorName,
          avatar: matched?.avatar || drop.creatorAvatar,
          accent: drop.creatorAccent,
          memberUid: matched?.uid || drop.ownerUid,
          kind: drop.kind,
          serverId: drop.serverId,
        },
      });
    },
    [findVoskMemberForDrop, followActor]
  );

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const lastTapRef = useRef<{ id: string; at: number }>({ id: '', at: 0 });
  const batchRef = useRef<{ clipOffset: number; seed: number; loading: boolean }>({
    clipOffset: 0,
    seed: Math.floor(Math.random() * 100000),
    loading: false,
  });

  // Load initial batch immediately
  const loadBatch = useCallback(
    async (initial: boolean) => {
      if (batchRef.current.loading) return;
      batchRef.current.loading = true;
      if (initial) {
        setIsLoading(true);
        setHasError(false);
      } else {
        setIsLoadingMore(true);
      }
      try {
        const excludeIds = initial ? [] : feedDrops.map((d) => d.id);
        const excludeMusicIds = initial
          ? []
          : feedDrops.map((d) => d.musicTrack?.id).filter((x): x is string => Boolean(x));
        const nextSeed = batchRef.current.seed + (initial ? 0 : 17);
        batchRef.current.seed = nextSeed;

        const batch = await fetchPulseBatch({
          excludeIds,
          excludeMusicIds,
          clipOffset: initial ? 0 : batchRef.current.clipOffset,
          seed: nextSeed,
          servers,
          members,
          selfUid: selfMember.uid,
          includeServers: initial,
        });
        batchRef.current.clipOffset += 8;

        if (initial) {
          if (batch.length === 0) {
            setFeedDrops(buildServerPulseDrops(servers, members, selfMember.uid));
          } else {
            setFeedDrops(batch);
          }
        } else if (batch.length > 0) {
          setFeedDrops((prev) => {
            const seen = new Set(prev.map((d) => d.id));
            return [...prev, ...batch.filter((d) => !seen.has(d.id))];
          });
        }
      } catch {
        if (initial) setHasError(true);
      } finally {
        batchRef.current.loading = false;
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [feedDrops, servers, members, selfMember.uid]
  );

  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    void loadBatch(true);
    void supabaseDb
      .listPulseDrops()
      .then((rows) => {
        if (Array.isArray(rows)) {
          pulseStore.setRemoteUserDrops(rows);
        }
      })
      .catch(() => undefined);
  }, [loadBatch]);

  // Combined visible drops per selected tab
  const visibleDrops = useMemo(() => {
    const allWithUser = [...snap.userDrops, ...feedDrops];
    const seen = new Set<string>();
    const deduped = allWithUser.filter((d) => {
      if (pulseStore.isBlocked(d.creatorHandle)) return false;
      if (!pulseStore.canViewAccount(d.creatorHandle, selfHandle)) return false;
      if (seen.has(d.id)) return false;
      seen.add(d.id);
      return true;
    });

    let scoped: PulseDrop[];
    if (activeTab === 'for_you') scoped = deduped;
    else if (activeTab === 'sound') scoped = deduped.filter((d) => d.kind === 'sound');
    else if (activeTab === 'clip') scoped = deduped.filter((d) => d.kind === 'clip');
    else if (activeTab === 'server') {
      const serverDrops = buildServerPulseDrops(servers, members, selfMember.uid);
      const fromFeed = deduped.filter((d) => d.kind === 'server');
      const sSeen = new Set<string>();
      scoped = [...serverDrops, ...fromFeed].filter((d) => {
        if (sSeen.has(d.id)) return false;
        sSeen.add(d.id);
        return true;
      });
    } else if (activeTab === 'saved') {
      const savedSet = new Set(snap.savedIds);
      scoped = deduped.filter((d) => savedSet.has(d.id));
    } else {
      scoped = snap.userDrops;
    }

    if (discoveryFilter?.query) {
      const q = discoveryFilter.query.toLowerCase();
      return scoped.filter(
        (d) =>
          (d.caption || '').toLowerCase().includes(q) ||
          (d.locationOrTag || '').toLowerCase().includes(q) ||
          (d.hashtags || []).some((h) => h.toLowerCase().includes(q)) ||
          (d.musicTrack?.title || '').toLowerCase().includes(q) ||
          (d.musicTrack?.artist || '').toLowerCase().includes(q)
      );
    }
    return scoped;
  }, [activeTab, discoveryFilter, feedDrops, snap.userDrops, snap.savedIds, servers, members, selfMember.uid, selfHandle]);

  const clampedActiveIndex =
    visibleDrops.length === 0 ? 0 : Math.min(activeIndex, visibleDrops.length - 1);
  const activeDrop = visibleDrops[clampedActiveIndex] ?? null;
  activeDropIdRef.current = activeDrop?.id ?? null;

  // Reset scroll cleanly when tab changes
  useEffect(() => {
    setActiveIndex(0);
    setIsPaused(false);
    setAudioProgress({ cur: 0, dur: 0 });
    scrollerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  // Scroll to focused drop when opened from a DM share embed
  useEffect(() => {
    if (!focusedDropId || visibleDrops.length === 0) return;
    const idx = visibleDrops.findIndex((d) => d.id === focusedDropId);
    if (idx >= 0) {
      setActiveTab('for_you');
      window.setTimeout(() => {
        slideRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setActiveIndex(idx);
        onClearFocusedDrop?.();
      }, 120);
    }
  }, [focusedDropId, visibleDrops, onClearFocusedDrop]);

  // Automatically jump straight to a newly published drop even if the user was scrolled down
  useEffect(() => {
    const targetId = pendingJumpDropIdRef.current;
    if (!targetId || visibleDrops.length === 0) return;
    const idx = visibleDrops.findIndex((d) => d.id === targetId);
    if (idx < 0) return;
    pendingJumpDropIdRef.current = null;
    setIsPaused(false);
    setAudioProgress({ cur: 0, dur: 0 });
    setActiveIndex(idx);
    requestAnimationFrame(() => {
      const slideEl = slideRefs.current[idx];
      if (slideEl) {
        slideEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        scrollerRef.current?.scrollTo({ top: idx * (scrollerRef.current?.clientHeight || 0), behavior: 'smooth' });
      }
    });
  }, [visibleDrops]);

  // Track active slide via IntersectionObserver
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || visibleDrops.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            const raw = entry.target.getAttribute('data-pulse-idx');
            const parsed = raw ? Number.parseInt(raw, 10) : -1;
            if (Number.isFinite(parsed) && parsed >= 0) {
              bestIdx = parsed;
              bestRatio = entry.intersectionRatio;
            }
          }
        }
        if (bestIdx >= 0 && bestRatio >= 0.55) {
          setActiveIndex((prev) => {
            if (prev !== bestIdx) {
              setIsPaused(false);
              setAudioProgress({ cur: 0, dur: 0 });
            }
            return bestIdx;
          });
        }
      },
      { root, threshold: [0.55, 0.75, 0.9] }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [visibleDrops.length, activeTab]);

  // Prefetch next batch near bottom
  useEffect(() => {
    if (
      (activeTab === 'for_you' || activeTab === 'sound' || activeTab === 'clip') &&
      visibleDrops.length > 0 &&
      clampedActiveIndex >= visibleDrops.length - 3
    ) {
      void loadBatch(false);
    }
  }, [activeTab, clampedActiveIndex, visibleDrops.length, loadBatch]);

  // Single dedicated <audio> engine for Sound Drops
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (
      profileTarget ||
      !activeDrop ||
      activeDrop.mediaKind !== 'audio_stage' ||
      !activeDrop.audioUrl
    ) {
      audio.pause();
      if (!activeDrop || activeDrop.mediaKind !== 'audio_stage') {
        if (audio.getAttribute('src')) {
          audio.removeAttribute('src');
          audio.load();
        }
      }
      return;
    }

    // Avoid overlapping with global Music Player
    if (!isPaused && musicDeckEngine.getSnapshot().isPlaying) {
      musicDeckEngine.pause();
    }

    if (audio.getAttribute('data-drop-id') !== activeDrop.id) {
      audio.setAttribute('data-drop-id', activeDrop.id);
      audio.src = activeDrop.audioUrl;
      audio.currentTime = 0;
    }
    audio.muted = effectiveVolume === 0;
    audio.volume = effectiveVolume;

    if (isPaused) {
      audio.pause();
    } else {
      audio.play().catch(() => {
        // Autoplay policy blocked unmuted playback: retry muted and unlock on first user interaction
        needsUnmuteGestureRef.current = true;
        audio.muted = true;
        audio.play().catch(() => {});
      });
    }
  }, [activeDrop, isPaused, effectiveVolume, profileTarget]);

  // Sync video playback for active user_drop videos
  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([dropId, vid]) => {
      if (!vid) return;
      if (!profileTarget && activeDrop?.id === dropId && activeDrop.mediaKind === 'video') {
        vid.muted = effectiveVolume === 0;
        vid.volume = effectiveVolume;
        if (isPaused) {
          vid.pause();
        } else {
          const playPromise = vid.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              // If browser blocked unmuted autoplay, play silently right away and unmute on first gesture
              needsUnmuteGestureRef.current = true;
              vid.muted = true;
              vid.play().catch(() => {});
            });
          }
        }
      } else {
        vid.pause();
      }
    });
  }, [activeDrop, isPaused, effectiveVolume, profileTarget]);

  // Automatically unlock audio on the user's very first interaction anywhere on screen
  useEffect(() => {
    const unlockSound = () => {
      if (!needsUnmuteGestureRef.current) return;
      if (pulseStore.getSnapshot().isMuted || volume === 0) {
        needsUnmuteGestureRef.current = false;
        return;
      }
      needsUnmuteGestureRef.current = false;
      if (!isPaused && !profileTarget) {
        if (activeDrop?.mediaKind === 'audio_stage' && audioRef.current) {
          audioRef.current.muted = false;
          audioRef.current.volume = volume;
          audioRef.current.play().catch(() => {});
        } else if (activeDrop?.mediaKind === 'video') {
          const vid = videoRefs.current[activeDrop.id];
          if (vid) {
            vid.muted = false;
            vid.volume = volume;
            vid.play().catch(() => {});
          }
        }
      }
    };
    window.addEventListener('pointerdown', unlockSound, { passive: true });
    window.addEventListener('keydown', unlockSound, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockSound);
      window.removeEventListener('keydown', unlockSound);
    };
  }, [activeDrop, isPaused, profileTarget, volume]);

  // Pause Pulse audio on unmount
  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
      }
    };
  }, []);

  const scrollToSlide = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(visibleDrops.length - 1, nextIdx));
      const target = slideRefs.current[clamped];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setActiveIndex(clamped);
        setIsPaused(false);
      }
    },
    [visibleDrops.length]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (isCreateOpen || shareDrop || commentsDropId) {
        if (e.key === 'Escape') {
          setIsCreateOpen(false);
          setDropUploadSuccess(false);
          setShareDrop(null);
          setCommentsDropId(null);
        }
        return;
      }
      if (profileTarget) return;
      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        scrollToSlide(clampedActiveIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        scrollToSlide(clampedActiveIndex - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        pulseStore.setMuted(!pulseStore.getSnapshot().isMuted);
      } else if ((e.key === 'l' || e.key === 'L') && activeDrop) {
        e.preventDefault();
        const liked = pulseStore.toggleLike(activeDrop);
        if (liked) {
          triggerHeartBurst(activeDrop.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrop, clampedActiveIndex, scrollToSlide, isCreateOpen, shareDrop, commentsDropId, profileTarget, triggerHeartBurst]);

  const handleStageTap = (drop: PulseDrop) => {
    const now = Date.now();
    if (lastTapRef.current.id === drop.id && now - lastTapRef.current.at < 280) {
      lastTapRef.current = { id: '', at: 0 };
      pulseStore.toggleLike(drop, true);
      triggerHeartBurst(drop.id);
      return;
    }
    lastTapRef.current = { id: drop.id, at: now };
    if (drop.mediaKind === 'audio_stage' || drop.mediaKind === 'video') {
      setIsPaused((p) => !p);
    }
  };

  const handleSeek = (ratio: number) => {
    if (!activeDrop) return;
    if (activeDrop.mediaKind === 'audio_stage' && audioRef.current?.duration) {
      const next = Math.max(0, Math.min(audioRef.current.duration, ratio * audioRef.current.duration));
      audioRef.current.currentTime = next;
      setAudioProgress({ cur: next, dur: audioRef.current.duration });
    } else if (activeDrop.mediaKind === 'video') {
      const vid = videoRefs.current[activeDrop.id];
      if (vid?.duration) {
        const next = Math.max(0, Math.min(vid.duration, ratio * vid.duration));
        vid.currentTime = next;
        setAudioProgress({ cur: next, dur: vid.duration });
      }
    }
  };

  const commentsDrop = commentsDropId
    ? visibleDrops.find((d) => d.id === commentsDropId) ??
      feedDrops.find((d) => d.id === commentsDropId) ??
      snap.userDrops.find((d) => d.id === commentsDropId) ??
      null
    : null;
  const activeComments = commentsDrop ? pulseStore.getComments(commentsDrop.id) : [];

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsDrop) return;
    const text = commentDraft.trim();
    if (!text) return;
    pulseStore.addComment(commentsDrop.id, {
      authorUid: selfMember.uid,
      authorName: selfMember.displayName,
      authorAvatar: selfMember.avatar,
      text,
    });
    setCommentDraft('');
  };

  // Searchable DM share recipients (friends first)
  const shareCandidates = useMemo(() => {
    const friendSet = new Set(friendPeerUids);
    const q = shareSearch.trim().toLowerCase();
    return members
      .filter((m) => !m.isBot && m.uid !== selfMember.uid)
      .filter((m) => {
        if (!q) return true;
        return (
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const af = friendSet.has(a.uid) ? 0 : 1;
        const bf = friendSet.has(b.uid) ? 0 : 1;
        if (af !== bf) return af - bf;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [members, friendPeerUids, selfMember.uid, shareSearch]);

  const handleSendShareToPeer = (peerUid: string) => {
    if (!shareDrop) return;
    const payload: ReelSharePayload = {
      id: shareDrop.id,
      kind: shareDrop.kind,
      creatorHandle: shareDrop.creatorHandle,
      creatorName: shareDrop.creatorName,
      creatorAccent: shareDrop.creatorAccent,
      caption: shareDrop.caption.slice(0, 220),
      mediaUrl: shareDrop.mediaUrl,
      ...(shareDrop.posterUrl ? { posterUrl: shareDrop.posterUrl } : {}),
      mediaKind: shareDrop.mediaKind,
      ...(shareNote.trim() ? { note: shareNote.trim().slice(0, 200) } : {}),
    };
    onShareReelToDm(peerUid, payload, shareNote.trim() || undefined);
    pulseStore.recordShare(shareDrop);
    setSentPeerUids((prev) => (prev.includes(peerUid) ? prev : [...prev, peerUid]));
  };

  const handleCreateFilePick = (file: File | null) => {
    if (!file) return;
    if (createPreviewUrl && createPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(createPreviewUrl);
    }
    setCreateFile(file);
    setCreatePreviewUrl(URL.createObjectURL(file));
    setCreateError('');
  };

  const handlePublishDrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createFile) {
      setCreateError('Pick a video, image, or GIF first.');
      return;
    }
    const caption = createCaption.trim();
    if (!caption) {
      setCreateError('Write a short caption for your drop.');
      return;
    }

    setIsPublishing(true);
    setCreateError('');
    const startedAt = Date.now();
    try {
      const isVideo = createFile.type.startsWith('video/');
      const mediaUrl = await uploadPulseMediaToR2(createFile);

      const elapsed = Date.now() - startedAt;
      if (elapsed < 1100) {
        await new Promise((resolve) => window.setTimeout(resolve, 1100 - elapsed));
      }

      const tags = createHashtags
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
        .slice(0, 6);

      const created: PulseDrop = {
        id: `pulse_user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'user_drop',
        creatorHandle: selfMember.username.toLowerCase().replace(/[^a-z0-9_]+/g, '_') || 'me',
        creatorName: selfMember.displayName,
        creatorAvatar: selfMember.avatar,
        creatorAccent: '#48E58B',
        locationOrTag: createLocation.trim() || 'Voskchat Drop',
        caption,
        hashtags: tags.length > 0 ? tags : ['#VoskPulse'],
        mediaUrl,
        mediaKind: isVideo ? 'video' : 'image',
        baseLikes: 0,
        baseComments: 0,
        baseReposts: 0,
        baseShares: 0,
        createdAtMs: Date.now(),
        isUserCreated: true,
        ownerUid: selfMember.uid,
      };
      await supabaseDb.savePulseDrop({ ...created, ownerUid: selfMember.uid });
      pulseStore.publishUserDrop(created);
      onPulseDropPublished?.(created);
      if (createPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(createPreviewUrl);
      }
      setCreateFile(null);
      setCreatePreviewUrl('');
      setCreateCaption('');
      setCreateLocation('');
      setCreateHashtags('#VoskPulse #CreatorDrop');
      setVideoEdit(null);
      pendingJumpDropIdRef.current = created.id;
      setActiveTab((prev) => (prev === 'drops' ? 'drops' : 'for_you'));
      setIsPaused(false);
      setAudioProgress({ cur: 0, dur: 0 });
      setDropUploadSuccess(true);
      playUploadSuccessChime();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not publish drop.');
    } finally {
      setIsPublishing(false);
    }
  };

  // Floating Messages pill summary
  const totalUnreadDms = unreadDmNotifications.reduce((acc, item) => acc + item.count, 0);
  const msgPillAvatars =
    unreadDmNotifications.length > 0
      ? unreadDmNotifications.slice(0, 3).map((n) => n.peer)
      : recentDmPeers.slice(0, 3);
  const primaryMsgPeerUid =
    unreadDmNotifications[0]?.peer.uid ?? recentDmPeers[0]?.uid ?? null;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0E1019] text-white">
      {/* Shared audio player for Sound Drops */}
      <audio
        ref={audioRef}
        preload="metadata"
        loop
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setAudioProgress({ cur: el.currentTime, dur: el.duration });
          }
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setAudioProgress({ cur: el.currentTime, dur: el.duration });
          }
        }}
      />

      {/* Ambient subtle grid glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 20%, rgba(75,85,246,0.22), transparent 42%), radial-gradient(circle at 82% 78%, rgba(255,107,158,0.18), transparent 42%), radial-gradient(circle at 50% 50%, rgba(72,229,139,0.08), transparent 55%)',
        }}
      />

      {/* Top floating header bar (2 clean rows on mobile, single sleek row on sm+) */}
      <header className="relative z-20 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b-2 border-[#252A42] bg-[#121522]/90 px-2.5 py-1.5 backdrop-blur-md sm:flex-nowrap sm:gap-2.5 sm:px-4">
        <div className="order-1 flex shrink-0 items-center gap-2">
          {onOpenMobileSidebar && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open navigation"
              className="ink-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#20253A] text-white md:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          )}

          <div className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#FF9F43] via-[#F43F5E] to-[#6366F1] text-white shadow-[2px_2px_0px_#06070C]">
              <ReelsIcon className="h-[18px] w-[18px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)]" />
            </span>
            <div className="hidden sm:block">
              <h1 className="font-display text-sm font-extrabold leading-none tracking-tight text-white">
                PULSE
              </h1>
              <p className="mt-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-[#8E98C2]">
                Explore Feed
              </p>
            </div>
          </div>
        </div>

        {/* Filter tabs — full-width scrollable row on mobile, centered inline on sm+ */}
        <div className="no-scrollbar order-3 flex w-full min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 sm:order-2 sm:w-auto sm:flex-1 sm:px-1 sm:pb-0">
          {FILTER_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-2xl border-2 px-3 text-xs font-extrabold whitespace-nowrap transition-all duration-150 sm:h-9 ${
                  active
                    ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,2px_2px_0px_#06070C]'
                    : 'border-[#2B314E] bg-[#1A1E30] text-[#CBD3F2] hover:-translate-y-0.5 hover:border-[#4B55F6] hover:bg-[#232842] hover:text-white active:translate-y-0'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Header Controls: Trends + Drafts + Analytics + Search + Settings + Bell + My Profile + Drop */}
        <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 sm:order-3 sm:ml-0 sm:gap-2">
          <button
            type="button"
            onClick={() => setIsDiscoveryOpen(true)}
            title="Trending Hashtags, Sounds & Places"
            aria-label="Open Trends & Discovery"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:w-9 ${
              discoveryFilter
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#1E2338] text-[#48E58B] hover:border-[#48E58B]'
            }`}
          >
            <TrendingUp className="h-4 w-4 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={() => setIsDraftsOpen(true)}
            title="Drafts & Scheduled Drops"
            aria-label="Open Drafts"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] text-[#CBD3F2] shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#4B55F6] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:w-9"
          >
            <FileEdit className="h-4 w-4 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={() => setIsAnalyticsOpen(true)}
            title="Creator Analytics Dashboard"
            aria-label="Open Creator Analytics"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] text-[#FF6B9E] shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FF6B9E] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:w-9"
          >
            <BarChart3 className="h-4 w-4 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={() => setIsUserSearchOpen(true)}
            title="Search Users & Creators"
            aria-label="Search users"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] text-[#CBD3F2] shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#48E58B] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:w-9 lg:w-auto lg:gap-1.5 lg:px-3"
          >
            <Search className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden text-xs font-extrabold lg:inline">Search</span>
          </button>

          {(() => {
            const reqCount = pulseStore.getIncomingFollowRequests(selfHandle).length;
            return (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                title="Pulse Settings & Privacy"
                aria-label="Pulse settings"
                className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] text-[#FDE047] shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FDE047] hover:text-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:w-9"
              >
                <Settings className="h-4 w-4 stroke-[2.5]" />
                {reqCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-[#11131C] bg-[#FF4D79] px-1 font-mono text-[9px] font-black text-white">
                    {reqCount}
                  </span>
                )}
              </button>
            );
          })()}

          <HeaderNotificationBell className="!h-8 !w-8 !rounded-2xl sm:!h-9 sm:!w-9" />

          <button
            type="button"
            onClick={openMyProfile}
            title="My Pulse Profile"
            aria-label="Open my Pulse profile"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#1E2338] pl-1 pr-1 text-xs font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FDE047] hover:bg-[#272D47] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:pr-3"
          >
            <DecoratedAvatar
              src={selfMember.avatar}
              alt={selfMember.displayName}
              decorationId={selfMember.avatarDecoration}
              sizeClass="h-6 w-6"
              imgClassName="border border-[#11131C] bg-white"
            />
            <span className="hidden sm:inline">Profile</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDropUploadSuccess(false);
              setIsCreateOpen(true);
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-2.5 text-xs font-extrabold text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:h-9 sm:px-3"
          >
            <Plus className="h-4 w-4 stroke-[2.75]" />
            <span className="hidden sm:inline">Drop</span>
          </button>
        </div>
      </header>

      {discoveryFilter && (
        <div className="relative z-20 flex items-center justify-center gap-2 border-b border-[#2B314E] bg-[#16192A]/95 px-3 py-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#11131C] bg-[#48E58B] px-3 py-0.5 font-mono text-[10px] font-black text-[#11131C]">
            <TrendingUp className="h-3 w-3" />
            <span>Filtering: {discoveryFilter.label}</span>
          </span>
          <button
            type="button"
            onClick={() => setDiscoveryFilter(null)}
            className="inline-flex items-center gap-1 rounded-full border border-[#2B314E] bg-[#1E2338] px-2 py-0.5 text-[10px] font-bold text-[#CBD3F2] hover:text-white"
          >
            <X className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      )}

      {/* Instagram-style Stories Bar */}
      <PulseStoriesBar
        selfMember={selfMember}
        members={members}
        stories={snap.stories ?? []}
        viewedStoryIds={snap.viewedStoryIds ?? []}
        likedStoryIds={snap.likedStoryIds ?? []}
        followedHandles={snap.followedHandles}
        blockedHandles={snap.blockedHandles ?? []}
        servers={servers}
        floatingOnDesktop
        onOpenDm={onOpenDm}
        onOpenServer={onOpenServer}
        onOpenProfileByHandle={(handle, matched) =>
          setProfileTarget({
            handle,
            displayName: matched?.displayName || `@${handle}`,
            avatar: matched?.avatar,
            memberUid: matched?.uid,
          })
        }
      />

      {/* Main vertical snap Reels scroller */}
      <div
        ref={scrollerRef}
        className="no-scrollbar relative z-10 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain"
      >
        {isLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading Pulse feed"
            className="flex h-full w-full items-center justify-center px-2 py-1.5 sm:py-2"
          >
            <div className="relative h-full w-full max-w-[calc(100%-8px)] sm:aspect-[9/16] sm:h-full sm:w-auto sm:max-w-[calc(100%-148px)] lg:max-w-[calc(100%-560px)] xl:max-w-[calc(100%-660px)]">
              {/* Left creator card skeleton */}
              <div className="absolute bottom-2 right-full mr-4 hidden w-[240px] flex-col justify-end lg:flex xl:mr-5 xl:w-[290px]">
                <div className="rounded-[22px] border-2 border-[#323958] bg-[#141726]/88 p-4 shadow-[5px_5px_0px_#06070C] backdrop-blur-md">
                  <div className="animate-pulse">
                    <div className="flex items-center gap-2.5">
                      <span className="h-12 w-12 shrink-0 rounded-full bg-[#3A3D45]" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <span className="block h-3.5 w-3/4 rounded-md bg-[#3A3D45]" />
                        <span className="block h-2.5 w-1/2 rounded-md bg-[#2E3240]" />
                      </div>
                    </div>
                    <div className="mt-3.5 space-y-2">
                      <span className="block h-3 w-full rounded-md bg-[#3A3D45]" />
                      <span className="block h-3 w-5/6 rounded-md bg-[#3A3D45]" />
                      <span className="block h-3 w-2/3 rounded-md bg-[#3A3D45]" />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <span className="h-2.5 w-14 rounded-md bg-[#2E3240]" />
                      <span className="h-2.5 w-12 rounded-md bg-[#2E3240]" />
                      <span className="h-2.5 w-16 rounded-md bg-[#2E3240]" />
                    </div>
                    <div className="mt-3.5 flex items-center gap-2">
                      <span className="h-9 w-24 rounded-2xl bg-[#3A3D45]" />
                      <span className="h-9 w-28 rounded-2xl bg-[#2E3240]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Center 9:16 Reels skeleton */}
              <div className="relative flex h-full w-full flex-col justify-end overflow-hidden rounded-[22px] border border-white/5 bg-[#20232A] p-4 shadow-2xl">
                <div className="animate-pulse space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="h-9 w-9 shrink-0 rounded-full bg-[#3A3D45]" />
                    <span className="h-3.5 w-3/5 rounded-md bg-[#3A3D45]" />
                  </div>
                  <span className="block h-3 w-[44%] rounded-md bg-[#3A3D45]" />
                  <span className="block h-3 w-[68%] rounded-md bg-[#3A3D45]" />
                </div>
              </div>

              {/* Right vertical action stack skeleton */}
              <div className="absolute bottom-2 left-full ml-3.5 hidden flex-col items-center gap-3 sm:flex">
                <div className="animate-pulse flex flex-col items-center gap-3">
                  {[true, true, true, true, false].map((hasCount, i) => (
                    <div key={i} className="flex flex-col items-center gap-1.5">
                      <span className="h-12 w-12 rounded-2xl border-2 border-[#11131C] bg-[#1D2238] shadow-[3px_3px_0px_#06070C]" />
                      {hasCount && (
                        <span className="h-2.5 w-5 rounded bg-[#2E3240]" />
                      )}
                    </div>
                  ))}
                  <span className="mt-1 h-11 w-11 rounded-2xl border-2 border-[#FDE047]/40 bg-[#1D2238] shadow-[3px_3px_0px_#06070C]" />
                </div>
              </div>
            </div>
          </div>
        ) : visibleDrops.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
            <div className="ink-card flex max-w-sm flex-col items-center rounded-3xl bg-[#16192A] p-8">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[3px_3px_0px_#06070C]">
                {activeTab === 'saved' ? (
                  <Bookmark className="h-7 w-7" />
                ) : hasError ? (
                  <Radio className="h-7 w-7" />
                ) : (
                  <Sparkles className="h-7 w-7" />
                )}
              </span>
              <h2 className="mt-4 font-display text-lg font-extrabold text-white">
                {activeTab === 'saved'
                  ? 'No saved drops yet'
                  : activeTab === 'drops'
                    ? 'Post your first Pulse Drop'
                    : 'Nothing here right now'}
              </h2>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#94A3B8]">
                {activeTab === 'saved'
                  ? 'Bookmark your favorite Sound Drops, Clips, or Servers to keep them right here.'
                  : activeTab === 'drops'
                    ? 'Share a vertical video, photo, or GIF with caption and hashtags directly to Pulse.'
                    : 'Try another filter tab or reload the feed.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (activeTab === 'drops') setIsCreateOpen(true);
                  else if (hasError) void loadBatch(true);
                  else setActiveTab('for_you');
                }}
                className="ink-btn mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
              >
                {activeTab === 'drops' ? (
                  <>
                    <Plus className="h-4 w-4" />
                    <span>Create Drop</span>
                  </>
                ) : (
                  <span>{hasError ? 'Retry Feed' : 'Back to For You'}</span>
                )}
              </button>
            </div>
          </div>
        ) : (
          visibleDrops.map((drop, idx) => {
            const isActiveSlide = idx === clampedActiveIndex;
            const liked = pulseStore.isLiked(drop.id);
            const reposted = pulseStore.isReposted(drop.id);
            const saved = pulseStore.isSaved(drop.id);
            const followed = pulseStore.isFollowed(drop.creatorHandle);
            const extraComments = pulseStore.getComments(drop.id).length;
            const shareBoost = pulseStore.getShareBoost(drop.id);

            const likeCount = drop.baseLikes + (liked ? 1 : 0);
            const commentCount = drop.baseComments + extraComments;
            const repostCount = drop.baseReposts + (reposted ? 1 : 0);
            const shareCount = drop.baseShares + shareBoost;

            const kindBadge =
              drop.kind === 'sound'
                ? { label: 'FULL AUDIO', bg: 'bg-[#48E58B] text-[#11131C]' }
                : drop.kind === 'server'
                  ? { label: 'COMMUNITY', bg: 'bg-[#FDE047] text-[#11131C]' }
                  : drop.kind === 'user_drop'
                    ? { label: 'CREATOR DROP', bg: 'bg-[#FF6B9E] text-[#11131C]' }
                    : { label: 'MOTION CLIP', bg: 'bg-[#38BDF8] text-[#11131C]' };

            const progressRatio =
              isActiveSlide && audioProgress.dur > 0
                ? Math.min(1, audioProgress.cur / audioProgress.dur)
                : 0;

            return (
              <div
                key={drop.id}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                data-pulse-idx={idx}
                className="relative flex h-full w-full snap-center snap-always items-center justify-center px-2 py-1.5 sm:py-2"
              >
                {/* Exact centered 9:16 stage anchor — left creator card & right actions attach outside without shifting center */}
                <div className="relative h-full w-full max-w-[calc(100%-8px)] sm:aspect-[9/16] sm:h-full sm:w-auto sm:max-w-[calc(100%-148px)] lg:max-w-[calc(100%-560px)] xl:max-w-[calc(100%-660px)]">
                  {/* Desktop LEFT WING: Creator card anchored beside bottom-left edge of the reel */}
                  {(() => {
                    const matchedMember = findVoskMemberForDrop(drop);
                    const isSelfDrop =
                      drop.ownerUid === selfMember.uid ||
                      drop.creatorHandle.toLowerCase() === selfHandle;
                    const safeAvatarSrc =
                      matchedMember?.avatar ||
                      drop.creatorAvatar ||
                      (drop.mediaKind === 'audio_stage' || drop.mediaKind === 'image'
                        ? drop.posterUrl
                        : undefined);

                    return (
                      <div className="absolute bottom-2 right-full mr-4 hidden w-[240px] flex-col justify-end lg:flex xl:mr-5 xl:w-[290px]">
                        <div className="rounded-[22px] border-2 border-[#11131C] bg-[#141726]/88 p-4 shadow-[5px_5px_0px_#06070C] backdrop-blur-md dark:border-[#323958]">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => openProfileForDrop(drop)}
                              aria-label={`View @${drop.creatorHandle} profile`}
                              className="group/av flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] font-display text-sm font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C] transition-transform hover:scale-105 hover:border-[#FDE047]"
                              style={{ backgroundColor: drop.creatorAccent }}
                            >
                              <SafeThumb
                                src={safeAvatarSrc}
                                alt={drop.creatorName}
                                fallbackText={drop.creatorName}
                                accent={drop.creatorAccent}
                              />
                            </button>

                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => openProfileForDrop(drop)}
                                className="flex max-w-full items-center gap-1 truncate text-left font-display text-sm font-extrabold text-white hover:text-[#FDE047] hover:underline"
                              >
                                <span className="truncate">@{drop.creatorHandle}</span>
                                {pulseStore.isVerified(drop.creatorHandle, {
                                  email: matchedMember?.email,
                                  isOwner: matchedMember?.isOwner,
                                  hubRole: matchedMember?.hubRole,
                                }) && <VerifiedBadge size="xs" />}
                              </button>
                              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-semibold text-[#94A3B8]">
                                <MapPin className="h-3 w-3 shrink-0" />
                                <span className="truncate">{drop.locationOrTag}</span>
                                {drop.createdAtMs > 0 && (
                                  <>
                                    <span aria-hidden="true" className="shrink-0 opacity-60">
                                      ·
                                    </span>
                                    <span
                                      title={new Date(drop.createdAtMs).toLocaleString()}
                                      className="shrink-0 font-medium text-[#CBD5E1]"
                                    >
                                      {formatDropTimestamp(drop.createdAtMs)}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Caption cleanly bounded inside the card so RTL/Persian aligns nicely */}
                          <p
                            dir="auto"
                            className="mt-3 w-full break-words text-sm font-semibold leading-snug text-[#F1F5F9]"
                          >
                            {drop.caption}
                          </p>

                          {/* Clean unboxed hashtags */}
                          {drop.hashtags.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-x-2 gap-y-1 font-mono text-[11px] font-bold text-[#9CA6FF]">
                              {drop.hashtags.slice(0, 5).map((tag) => (
                                <span key={tag}>{tag}</span>
                              ))}
                            </div>
                          )}

                          {/* Tactile Neo-Cartoon Creator Buttons */}
                          <div className="mt-3.5 flex flex-wrap items-center gap-2">
                            {!isSelfDrop && (() => {
                              const status = pulseStore.getFollowStatus(drop.creatorHandle);
                              return (
                                <button
                                  type="button"
                                  onClick={() => toggleFollowDrop(drop)}
                                  className={`inline-flex h-9 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] px-3.5 text-xs font-extrabold shadow-[2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                                    status === 'following' || followed
                                      ? 'bg-[#48E58B] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,2px_2px_0px_#06070C]'
                                      : status === 'requested'
                                        ? 'bg-[#2B314E] text-[#FDE047]'
                                        : 'bg-[#FDE047] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,2px_2px_0px_#06070C]'
                                  }`}
                                >
                                  {status === 'following' || followed ? (
                                    <>
                                      <UserCheck className="h-3.5 w-3.5 stroke-[2.5]" />
                                      <span>Following</span>
                                    </>
                                  ) : status === 'requested' ? (
                                    <>
                                      <Clock className="h-3.5 w-3.5 stroke-[2.5]" />
                                      <span>Requested</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserPlus className="h-3.5 w-3.5 stroke-[2.5]" />
                                      <span>Follow</span>
                                    </>
                                  )}
                                </button>
                              );
                            })()}

                            {matchedMember && matchedMember.uid !== selfMember.uid && (
                              <button
                                type="button"
                                onClick={() => onOpenDm(matchedMember.uid)}
                                title={`Message @${matchedMember.username}`}
                                className="inline-flex h-9 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] px-3 text-xs font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.22)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>DM</span>
                              </button>
                            )}

                            {isSelfDrop && (
                              <button
                                type="button"
                                onClick={openMyProfile}
                                className="inline-flex h-9 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#242A44] px-3.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FDE047]"
                              >
                                <span>View Profile</span>
                              </button>
                            )}

                            {drop.kind === 'sound' && drop.musicTrack && (
                              <button
                                type="button"
                                onClick={() => onOpenMusicTrack(drop.musicTrack!)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                              >
                                <Music2 className="h-3.5 w-3.5" />
                                <span>Music Player</span>
                              </button>
                            )}

                            {drop.kind === 'server' && drop.serverId && (
                              <button
                                type="button"
                                onClick={() => onOpenServer(drop.serverId!)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-[#FDE047] px-3.5 text-xs font-extrabold text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,2px_2px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                              >
                                <Hash className="h-3.5 w-3.5" />
                                <span>Open Server</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* CENTER 9:16 VERTICAL STAGE */}
                  <div
                    onClick={() => handleStageTap(drop)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleStageTap(drop);
                    }}
                    aria-label={`${drop.creatorName}: ${drop.caption}`}
                    className="group relative h-full w-full cursor-pointer overflow-hidden rounded-[22px] border-2 border-[#11131C] bg-[#0B0E18] shadow-[6px_6px_0px_#06070C] select-none dark:border-[#353D5E]"
                  >
                    {/* Ambient blurred backdrop */}
                    {drop.mediaUrl && (
                      <img
                        src={drop.posterUrl || drop.mediaUrl}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
                      />
                    )}

                    {/* Stage content by kind */}
                    {drop.mediaKind === 'video' ? (
                      <video
                        ref={(el) => {
                          videoRefs.current[drop.id] = el;
                        }}
                        src={drop.mediaUrl}
                        poster={drop.posterUrl || undefined}
                        loop
                        playsInline
                        preload="auto"
                        autoPlay={isActiveSlide && !isPaused && !profileTarget}
                        muted={effectiveVolume === 0}
                        onLoadedMetadata={(e) => {
                          const el = e.currentTarget;
                          el.volume = effectiveVolume;
                          el.muted = effectiveVolume === 0;
                          if (isActiveSlide && !isPaused && !profileTarget) {
                            el.play().catch(() => {
                              needsUnmuteGestureRef.current = true;
                              el.muted = true;
                              el.play().catch(() => {});
                            });
                          }
                        }}
                        onCanPlay={(e) => {
                          if (!isActiveSlide || isPaused || profileTarget) return;
                          const el = e.currentTarget;
                          if (el.paused) {
                            el.volume = effectiveVolume;
                            el.muted = effectiveVolume === 0;
                            el.play().catch(() => {
                              needsUnmuteGestureRef.current = true;
                              el.muted = true;
                              el.play().catch(() => {});
                            });
                          }
                        }}
                        onTimeUpdate={(e) => {
                          if (!isActiveSlide) return;
                          const el = e.currentTarget;
                          if (Number.isFinite(el.duration) && el.duration > 0) {
                            setAudioProgress({ cur: el.currentTime, dur: el.duration });
                          }
                        }}
                        className="relative z-10 h-full w-full object-cover"
                      />
                    ) : drop.mediaKind === 'audio_stage' ? (
                      <div
                        className="relative z-10 flex h-full w-full flex-col items-center justify-center px-4 pb-44 pt-12 lg:px-6 lg:pb-20 lg:pt-14"
                        style={{
                          background: `linear-gradient(160deg, ${drop.creatorAccent}44 0%, #101322CC 52%, #070910EE 100%)`,
                        }}
                      >
                        {/* Spinning Vinyl + Album Art (fluidly scales with full-height 9:16 card) */}
                        <div className="relative flex aspect-square w-[48%] max-w-[210px] items-center justify-center lg:w-[64%] lg:max-w-[320px]">
                          <div
                            className={`absolute inset-0 rounded-full border-4 border-[#11131C] bg-[radial-gradient(circle,#1F2438_0%,#0B0D14_58%,#1A1E2E_72%,#0A0C12_100%)] shadow-[0_12px_36px_rgba(0,0,0,0.65)] ${
                              isActiveSlide && !isPaused ? 'animate-spin' : ''
                            }`}
                            style={{ animationDuration: '9s' }}
                          />
                          <div className="relative z-10 aspect-square w-[58%] overflow-hidden rounded-full border-4 border-[#FDE047] bg-[#1A1E30] shadow-inner">
                            {drop.mediaUrl ? (
                              <SafeThumb
                                src={drop.mediaUrl}
                                alt={drop.musicTrack?.title || drop.caption}
                                accent={drop.creatorAccent}
                                icon={<Disc3 className="h-10 w-10 text-[#11131C]" />}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <Disc3 className="h-12 w-12 text-[#FDE047]" />
                              </div>
                            )}
                            <span className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#11131C] bg-[#0B0E18]" />
                          </div>
                        </div>

                        {/* Kinetic EQ Bars */}
                        <div className="mt-4 flex h-10 items-end justify-center gap-1 lg:mt-7 lg:h-12 lg:gap-1.5">
                          {EQ_BARS.map((peak, barIdx) => (
                            <span
                              key={barIdx}
                              className={`w-1.5 rounded-full border border-[#11131C] transition-all duration-300 lg:w-2 ${
                                isActiveSlide && !isPaused ? 'animate-pulse' : ''
                              }`}
                              style={{
                                height:
                                  isActiveSlide && !isPaused
                                    ? `${Math.max(16, Math.round(peak * 40))}px`
                                    : '8px',
                                backgroundColor:
                                  barIdx % 3 === 0
                                    ? '#48E58B'
                                    : barIdx % 3 === 1
                                      ? '#FDE047'
                                      : '#FF6B9E',
                                animationDelay: `${barIdx * 90}ms`,
                              }}
                            />
                          ))}
                        </div>

                        {/* Track Info Card */}
                        <div className="mt-4 w-[84%] max-w-[330px] rounded-2xl border-2 border-white/15 bg-black/45 px-3 py-2 text-center backdrop-blur-md lg:mt-6 lg:px-4 lg:py-3">
                          <p
                            dir="auto"
                            className="line-clamp-2 font-display text-base font-extrabold leading-tight text-white lg:text-lg"
                          >
                            {drop.musicTrack?.title || drop.creatorName}
                          </p>
                          <p className="mt-1 truncate text-[11px] font-bold text-[#CBD3F2] lg:text-xs">
                            {drop.musicTrack?.artist || drop.creatorName} ·{' '}
                            {formatDuration(audioProgress.dur || drop.durationSec || 0)}
                          </p>
                        </div>
                      </div>
                    ) : drop.mediaKind === 'server_stage' ? (
                      <div
                        className="relative z-10 flex h-full w-full flex-col items-center justify-center px-5 pb-44 pt-12 text-center lg:px-6 lg:pb-20 lg:pt-14"
                        style={{
                          background: `linear-gradient(155deg, ${drop.creatorAccent} 0%, #242B55 48%, #0E111E 100%)`,
                        }}
                      >
                        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-[24px] border-4 border-[#11131C] bg-white shadow-[5px_5px_0px_#06070C] lg:h-24 lg:w-24 lg:rounded-[28px]">
                          {drop.mediaUrl ? (
                            <img
                              src={drop.mediaUrl}
                              alt={drop.creatorName}
                              className="h-full w-full object-contain p-1"
                            />
                          ) : (
                            <span className="font-display text-2xl font-extrabold text-[#11131C]">
                              {drop.serverCode || drop.creatorName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-white">
                          {drop.creatorName}
                        </h3>
                        <p className="mt-2 line-clamp-3 max-w-[280px] text-xs font-semibold leading-relaxed text-[#E2E8F0]">
                          {drop.caption}
                        </p>

                        <div className="mt-5 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1 font-mono text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]">
                            <span className="h-2 w-2 rounded-full bg-[#11131C]" />
                            {drop.serverOnlineCount ?? 0} online
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#1A1E30] px-3 py-1 font-mono text-[11px] font-extrabold text-[#FDE047] shadow-[2px_2px_0px_#06070C]">
                            <Radio className="h-3 w-3" />
                            {drop.serverVoiceCount ?? 0} voice
                          </span>
                        </div>

                        {drop.serverMemberAvatars && drop.serverMemberAvatars.length > 0 && (
                          <div className="mt-4 flex -space-x-2">
                            {drop.serverMemberAvatars.slice(0, 4).map((av, i) => (
                              <img
                                key={i}
                                src={av}
                                alt=""
                                className="h-8 w-8 rounded-full border-2 border-[#11131C] bg-white object-cover"
                              />
                            ))}
                          </div>
                        )}

                        {drop.serverId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenServer(drop.serverId!);
                            }}
                            className="ink-btn mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#FDE047] px-5 py-2.5 text-sm font-extrabold text-[#11131C]"
                          >
                            <Hash className="h-4 w-4 stroke-[2.5]" />
                            <span>{drop.serverIsMember ? 'Enter Server' : 'Explore Server'}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <img
                        src={drop.mediaUrl}
                        alt={drop.caption}
                        className="relative z-10 h-full w-full object-contain"
                      />
                    )}

                    {/* Top badge + slide index */}
                    <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex items-center justify-between">
                      <span
                        className={`rounded-lg border-2 border-[#11131C] px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-wider shadow-[2px_2px_0px_#06070C] ${kindBadge.bg}`}
                      >
                        {kindBadge.label}
                      </span>
                      <span className="rounded-lg border border-white/15 bg-black/50 px-2 py-0.5 font-mono text-[10px] font-bold text-white/90 backdrop-blur-sm tabular-nums">
                        {idx + 1} / {visibleDrops.length}
                      </span>
                    </div>

                    {/* Paused indicator */}
                    {isPaused && (drop.mediaKind === 'audio_stage' || drop.mediaKind === 'video') && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/20">
                        <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#48E58B]/95 text-[#11131C] shadow-[4px_4px_0px_#06070C]">
                          <Play className="ml-0.5 h-7 w-7 fill-current" />
                        </span>
                      </div>
                    )}

                    {/* Like / Double-tap heart burst */}
                    {heartBurstId === drop.id && (
                      <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                        <Heart
                          key={heartBurstSeq}
                          className="vosk-heart-burst h-28 w-28 fill-[#FF4D79] text-[#11131C] drop-shadow-[0_10px_28px_rgba(255,77,121,0.8)]"
                        />
                      </div>
                    )}

                    {/* Bottom gradient + Mobile creator overlay */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pb-4 pt-16 lg:pb-3 lg:pt-10">
                      <div className="pointer-events-auto pr-14 lg:hidden">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openProfileForDrop(drop);
                            }}
                            aria-label={`Open @${drop.creatorHandle} profile`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] text-[10px] font-extrabold text-[#11131C]"
                            style={{ backgroundColor: drop.creatorAccent }}
                          >
                            <SafeThumb
                              src={drop.creatorAvatar || (drop.mediaKind !== 'video' ? drop.posterUrl : undefined)}
                              alt={drop.creatorName}
                              fallbackText={drop.creatorName}
                              accent={drop.creatorAccent}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openProfileForDrop(drop);
                            }}
                            className="flex min-w-0 items-center gap-1 truncate font-display text-xs font-extrabold text-white hover:underline"
                          >
                            <span className="truncate">@{drop.creatorHandle}</span>
                            {pulseStore.isVerified(drop.creatorHandle, {
                              email: findVoskMemberForDrop(drop)?.email,
                              isOwner: findVoskMemberForDrop(drop)?.isOwner,
                              hubRole: findVoskMemberForDrop(drop)?.hubRole,
                            }) && <VerifiedBadge size="xs" />}
                          </button>
                          {drop.createdAtMs > 0 && (
                            <span
                              title={new Date(drop.createdAtMs).toLocaleString()}
                              className="shrink-0 text-[10px] font-semibold text-white/75"
                            >
                              · {formatDropTimestamp(drop.createdAtMs)}
                            </span>
                          )}
                          {drop.ownerUid !== selfMember.uid &&
                            drop.creatorHandle.toLowerCase() !== selfHandle && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFollowDrop(drop);
                                }}
                                className={`rounded-xl border-2 border-[#11131C] px-2 py-0.5 text-[10px] font-extrabold shadow-[1.5px_1.5px_0px_#06070C] ${
                                  followed
                                    ? 'bg-[#48E58B] text-[#11131C]'
                                    : 'bg-[#FDE047] text-[#11131C]'
                                }`}
                              >
                                {followed ? 'Following' : 'Follow'}
                              </button>
                            )}
                        </div>
                        <p
                          dir="auto"
                          className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-white"
                        >
                          {drop.caption}
                        </p>
                        {drop.kind === 'sound' && drop.musicTrack && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMusicTrack(drop.musicTrack!);
                            }}
                            className="mt-2 inline-flex items-center gap-1 rounded-lg border border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-[10px] font-extrabold text-[#11131C]"
                          >
                            <Music2 className="h-3 w-3" />
                            <span>Open in Music</span>
                          </button>
                        )}
                      </div>

                      {/* Mobile action stack tucked cleanly above the mute button */}
                      <div className="pointer-events-auto absolute bottom-16 right-2.5 flex flex-col items-center gap-3 sm:hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const nowLiked = pulseStore.toggleLike(drop);
                            if (nowLiked) {
                              triggerHeartBurst(drop.id);
                            }
                          }}
                          aria-label="Like"
                          className="flex flex-col items-center gap-0.5 text-white"
                        >
                          <Heart
                            className={`h-6 w-6 drop-shadow ${
                              liked ? 'fill-[#FF4D79] text-[#FF4D79]' : ''
                            }`}
                          />
                          <span className="font-mono text-[10px] font-extrabold drop-shadow">
                            {formatCompactCount(likeCount)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCommentsDropId(drop.id);
                          }}
                          aria-label="Comments"
                          className="flex flex-col items-center gap-0.5 text-white"
                        >
                          <MessageCircle className="h-6 w-6 drop-shadow" />
                          <span className="font-mono text-[10px] font-extrabold drop-shadow">
                            {formatCompactCount(commentCount)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareDrop(drop);
                            setSentPeerUids([]);
                            setShareNote('');
                            setShareSearch('');
                          }}
                          aria-label="Share"
                          className="flex flex-col items-center gap-0.5 text-white"
                        >
                          <Send className="h-5 w-5 drop-shadow" />
                          <span className="font-mono text-[10px] font-extrabold drop-shadow">
                            {formatCompactCount(shareCount)}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            pulseStore.toggleSave(drop.id);
                          }}
                          aria-label="Save"
                          className="flex flex-col items-center gap-0.5 text-white"
                        >
                          <Bookmark
                            className={`h-5 w-5 drop-shadow ${
                              saved ? 'fill-[#FDE047] text-[#FDE047]' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Instagram-style Mute toggle + vertical Volume Slider Pill */}
                    {(drop.mediaKind === 'audio_stage' || drop.mediaKind === 'video') && (
                      <div
                        className="absolute bottom-3 right-3 z-30 flex flex-col items-center"
                        onClick={(e) => e.stopPropagation()}
                        onMouseEnter={() => {
                          if (volumeHideTimerRef.current) {
                            window.clearTimeout(volumeHideTimerRef.current);
                            volumeHideTimerRef.current = null;
                          }
                          setShowVolumeSlider(true);
                        }}
                        onMouseLeave={() => {
                          if (volumeHideTimerRef.current) {
                            window.clearTimeout(volumeHideTimerRef.current);
                          }
                          volumeHideTimerRef.current = window.setTimeout(() => {
                            setShowVolumeSlider(false);
                          }, 220);
                        }}
                      >
                        {showVolumeSlider && (
                          <div className="mb-2 flex flex-col items-center gap-2 rounded-full border border-white/15 bg-[#242832]/92 px-2 py-3 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md">
                            <div
                              role="slider"
                              tabIndex={0}
                              aria-label="Reel volume"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={Math.round(effectiveVolume * 100)}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                const targetEl = e.currentTarget;
                                targetEl.setPointerCapture(e.pointerId);
                                const applyFromClientY = (clientY: number) => {
                                  const rect = targetEl.getBoundingClientRect();
                                  const ratio = 1 - (clientY - rect.top) / rect.height;
                                  updateVolume(ratio);
                                };
                                applyFromClientY(e.clientY);
                                const onMove = (ev: PointerEvent) => {
                                  applyFromClientY(ev.clientY);
                                };
                                const onUp = () => {
                                  window.removeEventListener('pointermove', onMove);
                                  window.removeEventListener('pointerup', onUp);
                                };
                                window.addEventListener('pointermove', onMove);
                                window.addEventListener('pointerup', onUp);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'ArrowUp') {
                                  e.preventDefault();
                                  updateVolume(effectiveVolume + 0.08);
                                } else if (e.key === 'ArrowDown') {
                                  e.preventDefault();
                                  updateVolume(effectiveVolume - 0.08);
                                }
                              }}
                              className="relative flex h-24 w-6 cursor-pointer touch-none items-center justify-center focus:outline-none"
                            >
                              <div className="relative h-full w-1.5 overflow-hidden rounded-full bg-white/30">
                                <div
                                  className="absolute inset-x-0 bottom-0 rounded-full bg-white"
                                  style={{ height: `${effectiveVolume * 100}%` }}
                                />
                              </div>
                              <span
                                className="pointer-events-none absolute left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                                style={{
                                  bottom: `calc(${effectiveVolume * 100}% - 8px)`,
                                }}
                              />
                            </div>

                            <span className="font-mono text-[9px] font-bold text-white/80 tabular-nums">
                              {Math.round(effectiveVolume * 100)}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleMute();
                            setShowVolumeSlider(true);
                          }}
                          aria-label={effectiveVolume === 0 ? 'Unmute audio' : 'Mute audio'}
                          className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#11131C] bg-black/65 text-white backdrop-blur-sm transition-transform hover:scale-105"
                        >
                          {effectiveVolume === 0 ? (
                            <VolumeX className="h-4 w-4 text-[#FF6B9E]" />
                          ) : (
                            <Volume2 className="h-4 w-4 text-[#48E58B]" />
                          )}
                        </button>
                      </div>
                    )}

                    {/* Play/Pause compact button for audio/video */}
                    {(drop.mediaKind === 'audio_stage' || drop.mediaKind === 'video') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsPaused((p) => !p);
                        }}
                        aria-label={isPaused ? 'Play' : 'Pause'}
                        className="absolute bottom-3 left-3 z-30 hidden h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-sm lg:flex"
                      >
                        {isPaused ? (
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        )}
                      </button>
                    )}

                    {/* Seekable progress bar for audio/video */}
                    {(drop.mediaKind === 'audio_stage' || drop.mediaKind === 'video') && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          if (rect.width > 0) {
                            handleSeek((e.clientX - rect.left) / rect.width);
                          }
                        }}
                        className="absolute inset-x-0 bottom-0 z-30 h-2.5 cursor-pointer bg-white/15"
                        role="progressbar"
                        aria-valuenow={Math.round(progressRatio * 100)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="h-full bg-gradient-to-r from-[#48E58B] via-[#FDE047] to-[#FF6B9E] transition-all duration-150"
                          style={{ width: `${Math.round(progressRatio * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* RIGHT VERTICAL ACTION STACK anchored outside right edge of the reel */}
                  <div className="absolute bottom-2 left-full ml-3.5 hidden flex-col items-center gap-3 sm:flex">
                    <button
                      type="button"
                      onClick={() => {
                        const nowLiked = pulseStore.toggleLike(drop);
                        if (nowLiked) {
                          triggerHeartBurst(drop.id);
                        }
                      }}
                      aria-label={liked ? 'Unlike' : 'Like'}
                      title={liked ? 'Unlike' : 'Like'}
                      className="group flex flex-col items-center gap-1"
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 group-hover:-translate-y-0.5 group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none ${
                          liked
                            ? 'bg-[#FF4D79] text-white shadow-[0_1px_0_rgba(255,255,255,0.35)_inset,3px_3px_0px_#06070C]'
                            : 'bg-[#1D2238] text-white group-hover:border-[#FF4D79] group-hover:bg-[#2B1F30]'
                        }`}
                      >
                        <Heart
                          className={`h-5 w-5 transition-transform duration-150 group-hover:scale-110 ${
                            liked ? 'fill-current scale-110' : ''
                          }`}
                        />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold leading-none text-[#F1F5F9] tabular-nums">
                        {formatCompactCount(likeCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCommentsDropId(drop.id)}
                      aria-label="Open comments"
                      title="Comments"
                      className="group flex flex-col items-center gap-1"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1D2238] text-white shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-[#38BDF8] group-hover:bg-[#192A3D] group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none">
                        <MessageCircle className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold leading-none text-[#F1F5F9] tabular-nums">
                        {formatCompactCount(commentCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pulseStore.toggleRepost(drop.id, drop)}
                      aria-label={reposted ? 'Undo repost' : 'Repost'}
                      title={reposted ? 'Undo repost' : 'Repost'}
                      className="group flex flex-col items-center gap-1"
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 group-hover:-translate-y-0.5 group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none ${
                          reposted
                            ? 'bg-[#48E58B] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,3px_3px_0px_#06070C]'
                            : 'bg-[#1D2238] text-white group-hover:border-[#48E58B] group-hover:bg-[#18302A]'
                        }`}
                      >
                        <Repeat2 className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold leading-none text-[#F1F5F9] tabular-nums">
                        {formatCompactCount(repostCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShareDrop(drop);
                        setSentPeerUids([]);
                        setShareNote('');
                        setShareSearch('');
                      }}
                      aria-label="Share to DM"
                      title="Share to DM"
                      className="group flex flex-col items-center gap-1"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1D2238] text-white shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-[#4B55F6] group-hover:bg-[#1E2548] group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none">
                        <Send className="h-5 w-5 transition-transform duration-150 group-hover:scale-110" />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold leading-none text-[#F1F5F9] tabular-nums">
                        {formatCompactCount(shareCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pulseStore.toggleSave(drop.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save'}
                      title={saved ? 'Saved' : 'Save'}
                      className="group flex flex-col items-center gap-1"
                    >
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 group-hover:-translate-y-0.5 group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none ${
                          saved
                            ? 'bg-[#FDE047] text-[#11131C] shadow-[0_1px_0_rgba(255,255,255,0.55)_inset,3px_3px_0px_#06070C]'
                            : 'bg-[#1D2238] text-white group-hover:border-[#FDE047] group-hover:bg-[#332E19]'
                        }`}
                      >
                        <Bookmark
                          className={`h-5 w-5 transition-transform duration-150 group-hover:scale-110 ${
                            saved ? 'fill-current' : ''
                          }`}
                        />
                      </span>
                    </button>

                    {drop.isUserCreated && drop.ownerUid === selfMember.uid && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirmDeleteId === drop.id) {
                            pulseStore.deleteUserDrop(drop.id);
                            void supabaseDb.deletePulseDrop(drop.id).catch(() => undefined);
                            onPulseDropDeleted?.(drop.id);
                            setConfirmDeleteId(null);
                          } else {
                            setConfirmDeleteId(drop.id);
                          }
                        }}
                        aria-label={confirmDeleteId === drop.id ? 'Confirm delete drop' : 'Delete your drop'}
                        title={confirmDeleteId === drop.id ? 'Click again to delete' : 'Delete Drop'}
                        className={`flex h-10 items-center justify-center rounded-2xl border-2 border-[#11131C] px-2.5 text-[10px] font-extrabold shadow-[3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                          confirmDeleteId === drop.id
                            ? 'bg-[#F43F5E] text-white'
                            : 'w-11 bg-[#361824] text-[#FDA4AF] hover:border-[#F43F5E] hover:bg-[#F43F5E] hover:text-white'
                        }`}
                      >
                        {confirmDeleteId === drop.id ? (
                          <span>Sure?</span>
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    )}

                    {/* Fixed Creator / Spinning Disc thumbnail button (never renders video in <img>) */}
                    {(() => {
                      const thumbSrc =
                        drop.kind === 'sound'
                          ? drop.posterUrl || drop.mediaUrl
                          : drop.kind === 'server'
                            ? drop.mediaUrl || drop.creatorAvatar
                            : drop.kind === 'user_drop'
                              ? drop.creatorAvatar || drop.posterUrl
                              : drop.posterUrl || drop.mediaUrl;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            if (drop.kind === 'sound' && drop.musicTrack) {
                              onOpenMusicTrack(drop.musicTrack);
                            } else if (drop.kind === 'server' && drop.serverId) {
                              onOpenServer(drop.serverId);
                            } else {
                              openProfileForDrop(drop);
                            }
                          }}
                          title={
                            drop.kind === 'sound'
                              ? 'Open track in Music Player'
                              : drop.kind === 'server'
                                ? 'Open server'
                                : `View @${drop.creatorHandle} profile`
                          }
                          className={`mt-1 flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#FDE047] bg-[#141726] shadow-[3px_3px_0px_#06070C] transition-transform duration-150 hover:-translate-y-0.5 hover:scale-105 ${
                            drop.kind === 'sound' && isActiveSlide && !isPaused
                              ? 'animate-spin'
                              : ''
                          }`}
                          style={{ animationDuration: '7s' }}
                        >
                          <SafeThumb
                            src={thumbSrc}
                            alt={drop.creatorName}
                            fallbackText={drop.creatorName}
                            accent={drop.creatorAccent}
                            icon={
                              drop.kind === 'sound' ? (
                                <Disc3 className="h-5 w-5 text-[#11131C]" />
                              ) : undefined
                            }
                          />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isLoadingMore && (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-6 w-6 animate-spin text-[#48E58B]" />
          </div>
        )}
      </div>

      {/* Desktop far-right Up / Down navigation arrows */}
      {visibleDrops.length > 1 && (
        <div className="pointer-events-auto absolute right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-2.5 md:flex">
          <button
            type="button"
            disabled={clampedActiveIndex <= 0}
            onClick={() => scrollToSlide(clampedActiveIndex - 1)}
            aria-label="Previous drop"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1D2238] text-white shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FDE047] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-35 disabled:hover:translate-y-0"
          >
            <ChevronUp className="h-5 w-5 stroke-[2.5]" />
          </button>
          <button
            type="button"
            disabled={clampedActiveIndex >= visibleDrops.length - 1}
            onClick={() => scrollToSlide(clampedActiveIndex + 1)}
            aria-label="Next drop"
            className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1D2238] text-white shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#FDE047] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-35 disabled:hover:translate-y-0"
          >
            <ChevronDown className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>
      )}

      {/* Bottom-right floating Messages button */}
      {primaryMsgPeerUid && (
        <button
          type="button"
          onClick={() => onOpenDm(primaryMsgPeerUid)}
          className="absolute bottom-4 right-4 z-20 hidden items-center gap-2.5 rounded-2xl border-2 border-[#11131C] bg-[#1D2238] px-3.5 py-2 text-white shadow-[0_1px_0_rgba(255,255,255,0.16)_inset,3px_3px_0px_#06070C] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#48E58B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none md:flex"
        >
          <span className="relative flex items-center justify-center">
            <Send className="h-4 w-4 text-white" />
            {totalUnreadDms > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[9px] font-extrabold text-white tabular-nums">
                {totalUnreadDms > 99 ? '99+' : totalUnreadDms}
              </span>
            )}
          </span>
          <span className="font-display text-xs font-extrabold">Messages</span>
          {msgPillAvatars.length > 0 && (
            <div className="flex -space-x-2 pl-0.5">
              {msgPillAvatars.map((peer) => (
                <img
                  key={peer.uid}
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="h-6 w-6 rounded-full border-2 border-[#1D2238] bg-white object-cover"
                />
              ))}
            </div>
          )}
        </button>
      )}

      {/* Instagram-style Comments Panel */}
      {commentsDrop && (
        <PulseCommentsPanel
          drop={commentsDrop}
          comments={activeComments}
          selfMember={selfMember}
          members={members}
          onClose={() => setCommentsDropId(null)}
          onOpenAuthorProfile={(c) => {
            const cmMember = members.find((m) => m.uid === c.authorUid);
            setCommentsDropId(null);
            setProfileTarget({
              handle: cmMember ? slugHandle(cmMember.username) : slugHandle(c.authorName),
              displayName: c.authorName,
              avatar: c.authorAvatar,
              memberUid: c.authorUid,
            });
          }}
        />
      )}

      {/* DM Share Modal */}
      {shareDrop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShareDrop(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ink-card flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-[#16192A] text-white"
          >
            <div className="flex items-center justify-between border-b-2 border-[#252A42] px-4 py-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-white">
                  Share to DM
                </h3>
                <p className="truncate text-[11px] font-semibold text-[#8E98C2]">
                  @{shareDrop.creatorHandle} · {shareDrop.caption.slice(0, 40)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareDrop(null)}
                aria-label="Close share dialog"
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#22273D] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 border-b-2 border-[#252A42] p-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E98C2]" />
                <input
                  type="text"
                  value={shareSearch}
                  onChange={(e) => setShareSearch(e.target.value)}
                  placeholder="Search friends or users..."
                  className="h-10 w-full rounded-xl border-2 border-[#2B314E] bg-[#101320] pl-9 pr-3 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#4B55F6] focus:outline-none"
                />
              </div>
              <input
                type="text"
                dir="auto"
                value={shareNote}
                onChange={(e) => setShareNote(e.target.value)}
                placeholder="Add a note (optional)..."
                className="h-9 w-full rounded-xl border-2 border-[#2B314E] bg-[#101320] px-3 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#48E58B] focus:outline-none"
              />
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {shareCandidates.length === 0 ? (
                <p className="py-6 text-center text-xs font-semibold text-[#94A3B8]">
                  No matching people found.
                </p>
              ) : (
                shareCandidates.map((peer) => {
                  const isSent = sentPeerUids.includes(peer.uid);
                  return (
                    <div
                      key={peer.uid}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#252A42] bg-[#1B1F33] px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <DecoratedAvatar
                          src={peer.avatar}
                          alt={peer.displayName}
                          decorationId={peer.avatarDecoration}
                          sizeClass="h-9 w-9"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold text-white">
                            {peer.displayName}
                          </p>
                          <p className="truncate text-[10px] font-semibold text-[#8E98C2]">
                            @{peer.username}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isSent ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShareDrop(null);
                              onOpenDm(peer.uid);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-[11px] font-extrabold text-[#11131C]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Open DM</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSendShareToPeer(peer.uid)}
                            className="ink-btn inline-flex items-center gap-1 rounded-xl bg-[#4B55F6] px-3 py-1.5 text-[11px] font-extrabold text-white"
                          >
                            <Send className="h-3 w-3" />
                            <span>Send</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Pulse Drop modal */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!isPublishing) {
              setIsCreateOpen(false);
              setDropUploadSuccess(false);
            }
          }}
        >
          {isPublishing ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="ink-card flex w-full max-w-md flex-col items-center rounded-[28px] bg-[#16192A] px-6 py-12 text-center text-white"
            >
              <div className="relative flex h-20 w-20 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-[26px] bg-[#48E58B]/20" />
                <span className="relative flex h-20 w-20 items-center justify-center rounded-[24px] border-2 border-[#11131C] bg-gradient-to-br from-[#4B55F6] to-[#FF6B9E] text-white shadow-[4px_4px_0px_#06070C]">
                  <Loader2 className="h-9 w-9 animate-spin stroke-[2.75]" />
                </span>
              </div>
              <h3 className="mt-5 font-display text-xl font-extrabold tracking-tight text-white">
                Publishing your drop...
              </h3>
              <p className="mt-1.5 max-w-xs text-xs font-medium text-[#CBD3F2]">
                Hang tight while your reel goes live on Voskchat Pulse.
              </p>
              <div className="mt-5 h-2.5 w-full max-w-[230px] overflow-hidden rounded-full border border-[#11131C] bg-[#0F121F]">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#48E58B] via-[#38BDF8] to-[#FF6B9E]" />
              </div>
            </div>
          ) : dropUploadSuccess ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="ink-card relative flex w-full max-w-md flex-col items-center rounded-[28px] bg-[#16192A] px-6 py-9 text-center text-white"
            >
              <button
                type="button"
                onClick={() => {
                  setIsCreateOpen(false);
                  setDropUploadSuccess(false);
                }}
                aria-label="Close"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#242840] text-white transition-colors hover:bg-[#323859]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex h-20 w-20 items-center justify-center rounded-[24px] border-2 border-[#11131C] bg-[#3EE58E] text-[#11131C] shadow-[4px_4px_0px_#06070C]">
                <Check className="h-10 w-10 stroke-[3.5]" />
              </div>

              <h3 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-white">
                Drop Uploaded!
              </h3>
              <p className="mt-1.5 max-w-xs text-sm font-medium text-[#CBD3F2]">
                Your Pulse drop is live and ready for everyone to watch.
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-[#FACC15] bg-[#2C2610] px-4 py-1.5 font-mono text-xs font-extrabold text-[#FDE047]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>@{selfHandle} · Published on Pulse</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsCreateOpen(false);
                  setDropUploadSuccess(false);
                  const latestId = snap.userDrops[0]?.id;
                  if (latestId) {
                    const idx = visibleDrops.findIndex((d) => d.id === latestId);
                    if (idx >= 0) {
                      setActiveIndex(idx);
                      setIsPaused(false);
                      slideRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  }
                }}
                className="mt-6 h-12 w-full rounded-2xl border-2 border-[#11131C] bg-gradient-to-r from-[#FF5B9E] to-[#FF9D5C] font-display text-sm font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.35)_inset,3px_3px_0px_#06070C] transition-all hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
              >
                Watch My Drop
              </button>
            </div>
          ) : (
          <form
            onSubmit={handlePublishDrop}
            onClick={(e) => e.stopPropagation()}
            className="ink-card flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-[#16192A] text-white"
          >
            <div className="flex items-center justify-between border-b-2 border-[#252A42] px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5 text-[#FDE047]" />
                <h3 className="font-display text-base font-extrabold text-white">
                  New Pulse Drop
                </h3>
              </div>
              <button
                type="button"
                disabled={isPublishing}
                onClick={() => {
                  setIsCreateOpen(false);
                  setDropUploadSuccess(false);
                }}
                aria-label="Close creator"
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#22273D] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <label className="flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#4B55F6]/70 bg-[#101320] p-3 text-center transition-colors hover:border-[#48E58B]">
                <input
                  type="file"
                  accept="video/*,image/*"
                  className="sr-only"
                  onChange={(e) => handleCreateFilePick(e.target.files?.[0] ?? null)}
                />
                {createPreviewUrl ? (
                  createFile?.type.startsWith('video/') ? (
                    <video
                      src={createPreviewUrl}
                      controls
                      muted
                      playsInline
                      style={
                        videoEdit
                          ? {
                              filter: `brightness(${videoEdit.brightness}%) contrast(${videoEdit.contrast}%) saturate(${videoEdit.saturate}%)`,
                            }
                          : undefined
                      }
                      className="max-h-56 w-full rounded-xl object-contain"
                    />
                  ) : (
                    <img
                      src={createPreviewUrl}
                      alt="Drop preview"
                      className="max-h-56 w-full rounded-xl object-contain"
                    />
                  )
                ) : (
                  <div className="flex flex-col items-center py-6">
                    <Upload className="h-8 w-8 text-[#48E58B]" />
                    <p className="mt-2 font-display text-xs font-extrabold text-white">
                      Upload Video, Image, or GIF
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8E98C2]">
                      Vertical 9:16 looks best
                    </p>
                  </div>
                )}
              </label>

              {createPreviewUrl && createFile?.type.startsWith('video/') && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#2B314E] bg-[#16192A] px-3 py-2">
                  <div className="text-[11px] font-bold text-[#CBD3F2]">
                    {videoEdit ? (
                      <span>
                        Edited: {videoEdit.preset} · {videoEdit.aspect} ·{' '}
                        {videoEdit.trimStartSec.toFixed(1)}s–{videoEdit.trimEndSec.toFixed(1)}s
                        {videoEdit.musicTrackTitle ? ` · 🎵 ${videoEdit.musicTrackTitle}` : ''}
                      </span>
                    ) : (
                      <span>Crop, trim, adjust filters & add a music overlay.</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsTrimmerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span>Trim & Filters</span>
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  Caption
                </label>
                <textarea
                  dir="auto"
                  rows={3}
                  value={createCaption}
                  onChange={(e) => setCreateCaption(e.target.value)}
                  placeholder="Say something catchy..."
                  className="w-full rounded-xl border-2 border-[#2B314E] bg-[#101320] p-2.5 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#4B55F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    Location / Mood
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={createLocation}
                    onChange={(e) => setCreateLocation(e.target.value)}
                    placeholder="Late Night Vibe"
                    className="h-9 w-full rounded-xl border-2 border-[#2B314E] bg-[#101320] px-3 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#4B55F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    Hashtags
                  </label>
                  <input
                    type="text"
                    value={createHashtags}
                    onChange={(e) => setCreateHashtags(e.target.value)}
                    placeholder="#VoskPulse #Clip"
                    className="h-9 w-full rounded-xl border-2 border-[#2B314E] bg-[#101320] px-3 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#4B55F6] focus:outline-none"
                  />
                </div>
              </div>

              {createError && (
                <p className="rounded-xl border border-[#F43F5E]/50 bg-[#3A1924] px-3 py-2 text-xs font-bold text-[#FDA4AF]">
                  {createError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#252A42] bg-[#101320] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={isPublishing || !createCaption.trim()}
                onClick={() => {
                  savePulseDraft({
                    caption: createCaption.trim(),
                    hashtags: createHashtags.trim() || '#VoskPulse',
                    location: createLocation.trim(),
                    kind: createFile?.type.startsWith('video/') ? 'clip' : 'user_drop',
                  });
                  setDraftSavedToast(true);
                  window.setTimeout(() => setDraftSavedToast(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#2B314E] bg-[#1E2338] px-3 py-2 text-xs font-extrabold text-[#FDE047] hover:border-[#FDE047] disabled:opacity-50"
              >
                <FileEdit className="h-3.5 w-3.5" />
                <span>{draftSavedToast ? 'Saved!' : 'Save Draft'}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-xl border-2 border-[#2B314E] bg-[#1A1E30] px-3.5 py-2 text-xs font-extrabold text-[#CBD3F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPublishing}
                  className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
                >
                  {isPublishing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{isPublishing ? 'Publishing...' : 'Publish Drop'}</span>
                </button>
              </div>
            </div>
          </form>
          )}
        </div>
      )}

      {/* Instagram-style Cartoon Pulse Profile Overlay */}
      {profileTarget && (
        <div className="absolute inset-0 z-40">
          <PulseProfileView
            target={profileTarget}
            selfMember={selfMember}
            members={members}
            servers={servers}
            allKnownDrops={[...snap.userDrops, ...feedDrops]}
            onBack={() => setProfileTarget(null)}
            onOpenProfile={(nextTarget) => setProfileTarget(nextTarget)}
            onOpenDm={onOpenDm}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenCreateDrop={() => setIsCreateOpen(true)}
            onOpenShareDrop={(dropToShare) => {
              setShareDrop(dropToShare);
              setSentPeerUids([]);
              setShareNote('');
              setShareSearch('');
            }}
            onOpenMusicTrack={onOpenMusicTrack}
            onOpenServer={onOpenServer}
            onDeleteDrop={(dropId) => {
              void supabaseDb.deletePulseDrop(dropId).catch(() => undefined);
              onPulseDropDeleted?.(dropId);
            }}
            onJumpToFeedDrop={(dropId) => {
              setProfileTarget(null);
              const idx = visibleDrops.findIndex((d) => d.id === dropId);
              if (idx >= 0) {
                window.setTimeout(() => {
                  scrollToSlide(idx);
                }, 100);
              } else {
                setActiveTab('for_you');
              }
            }}
          />
        </div>
      )}

      {/* Pulse User Search Modal */}
      <PulseUserSearchModal
        isOpen={isUserSearchOpen}
        onClose={() => setIsUserSearchOpen(false)}
        selfMember={selfMember}
        members={members}
        servers={servers}
        allKnownDrops={[...snap.userDrops, ...feedDrops]}
        onSelectProfile={(target) => setProfileTarget(target)}
      />

      {/* Pulse User Settings & Privacy Modal */}
      <PulseSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        selfMember={selfMember}
        onOpenProfileByHandle={(handle) => {
          const matched = members.find(
            (m) => slugHandle(m.username || m.displayName) === slugHandle(handle)
          );
          setProfileTarget({
            handle,
            displayName: matched?.displayName || `@${handle}`,
            avatar: matched?.avatar,
            memberUid: matched?.uid,
          });
        }}
      />
      {/* Pulse Trends & Discovery Modal */}
      {isDiscoveryOpen && (
        <PulseDiscoveryModal
          drops={[...snap.userDrops, ...feedDrops]}
          onSelectFilter={(label, query) => {
            setDiscoveryFilter({ label, query });
            setActiveTab('for_you');
            setIsDiscoveryOpen(false);
          }}
          onClose={() => setIsDiscoveryOpen(false)}
        />
      )}

      {/* Pulse Drafts & Scheduled Drops Modal */}
      {isDraftsOpen && (
        <PulseDraftsModal
          onRestoreDraft={(draft: PulseDraftItem) => {
            setCreateCaption(draft.caption);
            setCreateHashtags(draft.hashtags);
            setCreateLocation(draft.location || '');
            setIsDraftsOpen(false);
            setDropUploadSuccess(false);
            setIsCreateOpen(true);
          }}
          onClose={() => setIsDraftsOpen(false)}
        />
      )}

      {/* Pulse Creator Analytics Dashboard */}
      {isAnalyticsOpen && (
        <PulseCreatorAnalyticsModal
          selfHandle={selfHandle}
          drops={[...snap.userDrops, ...feedDrops]}
          followersCount={pulseStore.getFollowers(selfHandle).length}
          onClose={() => setIsAnalyticsOpen(false)}
        />
      )}

      {/* In-App Short Video Trimmer & Filters */}
      {isTrimmerOpen && createPreviewUrl && (
        <PulseVideoTrimmerModal
          videoUrl={createPreviewUrl}
          onApply={(settings) => {
            setVideoEdit(settings);
            setIsTrimmerOpen(false);
          }}
          onClose={() => setIsTrimmerOpen(false)}
        />
      )}
    </div>
  );
};
