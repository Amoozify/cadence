import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Disc3,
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
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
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
  pulseStore,
} from '../lib/pulseEngine';
import { UnreadDmNotification } from './ServerRail';
import { ReelSharePayload } from '../utils/chatPayloads';
import { uploadChatFile } from '../lib/supabaseStorage';
import { DecoratedAvatar } from './AvatarDecorationFrame';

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
}) => {
  const [, setStoreTick] = useState(0);
  useEffect(() => pulseStore.subscribe(() => setStoreTick((t) => t + 1)), []);

  const snap = pulseStore.getSnapshot();
  const isMuted = snap.isMuted;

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
  const [commentsDropId, setCommentsDropId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [shareDrop, setShareDrop] = useState<PulseDrop | null>(null);
  const [shareSearch, setShareSearch] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [sentPeerUids, setSentPeerUids] = useState<string[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createFile, setCreateFile] = useState<File | null>(null);
  const [createPreviewUrl, setCreatePreviewUrl] = useState('');
  const [createCaption, setCreateCaption] = useState('');
  const [createLocation, setCreateLocation] = useState('');
  const [createHashtags, setCreateHashtags] = useState('#VoskPulse #CreatorDrop');
  const [createError, setCreateError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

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
  }, [loadBatch]);

  // Combined visible drops per selected tab
  const visibleDrops = useMemo(() => {
    const allWithUser = [...snap.userDrops, ...feedDrops];
    const seen = new Set<string>();
    const deduped = allWithUser.filter((d) => {
      if (seen.has(d.id)) return false;
      seen.add(d.id);
      return true;
    });

    if (activeTab === 'for_you') return deduped;
    if (activeTab === 'sound') return deduped.filter((d) => d.kind === 'sound');
    if (activeTab === 'clip') return deduped.filter((d) => d.kind === 'clip');
    if (activeTab === 'server') {
      const serverDrops = buildServerPulseDrops(servers, members, selfMember.uid);
      const fromFeed = deduped.filter((d) => d.kind === 'server');
      const sSeen = new Set<string>();
      return [...serverDrops, ...fromFeed].filter((d) => {
        if (sSeen.has(d.id)) return false;
        sSeen.add(d.id);
        return true;
      });
    }
    if (activeTab === 'saved') {
      const savedSet = new Set(snap.savedIds);
      return deduped.filter((d) => savedSet.has(d.id));
    }
    return snap.userDrops;
  }, [activeTab, feedDrops, snap.userDrops, snap.savedIds, servers, members, selfMember.uid]);

  const clampedActiveIndex =
    visibleDrops.length === 0 ? 0 : Math.min(activeIndex, visibleDrops.length - 1);
  const activeDrop = visibleDrops[clampedActiveIndex] ?? null;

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

    if (!activeDrop || activeDrop.mediaKind !== 'audio_stage' || !activeDrop.audioUrl) {
      audio.pause();
      if (audio.getAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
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
    audio.muted = isMuted;
    audio.volume = isMuted ? 0 : 1;

    if (isPaused) {
      audio.pause();
    } else {
      audio.play().catch(() => {
        // Browser autoplay guard — user can tap play/mute
      });
    }
  }, [activeDrop, isPaused, isMuted]);

  // Sync video playback for active user_drop videos
  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([dropId, vid]) => {
      if (!vid) return;
      if (activeDrop?.id === dropId && activeDrop.mediaKind === 'video') {
        vid.muted = isMuted;
        if (isPaused) {
          vid.pause();
        } else {
          vid.play().catch(() => {});
        }
      } else {
        vid.pause();
      }
    });
  }, [activeDrop, isPaused, isMuted]);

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
          setShareDrop(null);
          setCommentsDropId(null);
        }
        return;
      }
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
          setHeartBurstId(activeDrop.id);
          window.setTimeout(() => setHeartBurstId((cur) => (cur === activeDrop.id ? null : cur)), 650);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrop, clampedActiveIndex, scrollToSlide, isCreateOpen, shareDrop, commentsDropId]);

  const handleStageTap = (drop: PulseDrop) => {
    const now = Date.now();
    if (lastTapRef.current.id === drop.id && now - lastTapRef.current.at < 280) {
      lastTapRef.current = { id: '', at: 0 };
      pulseStore.toggleLike(drop, true);
      setHeartBurstId(drop.id);
      window.setTimeout(() => {
        setHeartBurstId((cur) => (cur === drop.id ? null : cur));
      }, 650);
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
    try {
      const isVideo = createFile.type.startsWith('video/');
      let mediaUrl = '';
      try {
        const uploaded = await uploadChatFile(createFile, selfMember.uid);
        mediaUrl = uploaded.url;
      } catch {
        // Fallback for small local preview if cloud storage is temporarily unavailable
        if (createFile.size <= 1.8 * 1024 * 1024) {
          mediaUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsDataURL(createFile);
          });
        } else {
          throw new Error('Upload failed. Try a smaller file or check your connection.');
        }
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
        baseLikes: 1,
        baseComments: 0,
        baseReposts: 0,
        baseShares: 0,
        createdAtMs: Date.now(),
        isUserCreated: true,
        ownerUid: selfMember.uid,
      };
      pulseStore.publishUserDrop(created);
      if (createPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(createPreviewUrl);
      }
      setCreateFile(null);
      setCreatePreviewUrl('');
      setCreateCaption('');
      setCreateLocation('');
      setCreateHashtags('#VoskPulse #CreatorDrop');
      setIsCreateOpen(false);
      setActiveTab('for_you');
      setActiveIndex(0);
      scrollerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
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

      {/* Top floating header bar */}
      <header className="relative z-20 flex shrink-0 items-center gap-2.5 border-b-2 border-[#252A42] bg-[#121522]/90 px-3 py-2.5 backdrop-blur-md sm:px-4">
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
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#FDE047] via-[#FF6B9E] to-[#4B55F6] text-[#11131C] shadow-[2px_2px_0px_#06070C]">
            <Compass className="h-4.5 w-4.5 stroke-[2.5]" />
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

        {/* Filter chips */}
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-1">
          {FILTER_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-all ${
                  active
                    ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                    : 'border-[#2B314E] bg-[#1A1E30] text-[#CBD3F2] hover:border-[#4B55F6] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Create Drop button */}
        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="ink-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C] transition-transform hover:-translate-y-0.5"
        >
          <Plus className="h-4 w-4 stroke-[2.75]" />
          <span className="hidden sm:inline">Drop</span>
        </button>
      </header>

      {/* Main vertical snap Reels scroller */}
      <div
        ref={scrollerRef}
        className="no-scrollbar relative z-10 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain"
      >
        {isLoading ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6">
            <div className="flex h-[min(calc(100dvh-160px),680px)] aspect-[9/16] max-w-[calc(100vw-32px)] flex-col items-center justify-center rounded-3xl border-2 border-[#2B314E] bg-[#16192A]/90 shadow-[6px_6px_0px_#06070C]">
              <Loader2 className="h-9 w-9 animate-spin text-[#48E58B]" />
              <p className="mt-3 font-display text-sm font-extrabold text-[#CBD3F2]">
                Loading Voskchat Pulse...
              </p>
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
                className="relative flex h-full w-full snap-center snap-always items-center justify-center px-2 py-2.5 sm:px-6 sm:py-3"
              >
                <div className="flex h-full w-full max-w-[1120px] items-center justify-center gap-4 lg:gap-7">
                  {/* Desktop LEFT WING: Creator + caption + hashtags */}
                  <div className="hidden w-[250px] shrink-0 flex-col justify-end self-end pb-8 lg:flex xl:w-[290px]">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] font-display text-sm font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
                        style={{ backgroundColor: drop.creatorAccent }}
                      >
                        {drop.creatorAvatar || drop.posterUrl ? (
                          <img
                            src={drop.creatorAvatar || drop.posterUrl}
                            alt={drop.creatorName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>{drop.creatorName.slice(0, 2).toUpperCase()}</span>
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-display text-sm font-extrabold text-white">
                            @{drop.creatorHandle}
                          </span>
                          <span className="text-[#4B5270]">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              pulseStore.toggleFollow(
                                drop.creatorHandle,
                                drop.kind === 'sound' ? drop.musicTrack?.artist : undefined
                              )
                            }
                            className={`shrink-0 text-xs font-extrabold transition-colors ${
                              followed
                                ? 'text-[#48E58B] hover:text-[#7CFFB2]'
                                : 'text-[#8B95FF] hover:text-white'
                            }`}
                          >
                            {followed ? 'Following' : 'Follow'}
                          </button>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-semibold text-[#94A3B8]">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{drop.locationOrTag}</span>
                        </p>
                      </div>
                    </div>

                    <p
                      dir="auto"
                      className="mt-3 text-sm font-semibold leading-snug text-[#EEF2FF]"
                    >
                      {drop.caption}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {drop.hashtags.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[#2C3352] bg-[#181C2E] px-2 py-0.5 font-mono text-[10px] font-bold text-[#9CA6FF]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {drop.kind === 'sound' && drop.musicTrack && (
                        <button
                          type="button"
                          onClick={() => onOpenMusicTrack(drop.musicTrack!)}
                          className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-3.5 py-2 text-xs font-extrabold text-[#11131C]"
                        >
                          <Music2 className="h-3.5 w-3.5" />
                          <span>Open in Music Player</span>
                        </button>
                      )}
                      {drop.kind === 'server' && drop.serverId && (
                        <button
                          type="button"
                          onClick={() => onOpenServer(drop.serverId!)}
                          className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#FDE047] px-3.5 py-2 text-xs font-extrabold text-[#11131C]"
                        >
                          <Hash className="h-3.5 w-3.5" />
                          <span>Open Server</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* CENTER 9:16 VERTICAL STAGE */}
                  <div
                    onClick={() => handleStageTap(drop)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleStageTap(drop);
                    }}
                    aria-label={`${drop.creatorName}: ${drop.caption}`}
                    className="group relative h-[min(calc(100dvh-106px),780px)] w-full max-w-[440px] cursor-pointer overflow-hidden rounded-[26px] border-2 border-[#11131C] bg-[#0B0E18] shadow-[6px_6px_0px_#06070C] select-none sm:aspect-[9/16] sm:w-auto dark:border-[#353D5E]"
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
                        muted={isMuted}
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
                        className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 pb-20 pt-14"
                        style={{
                          background: `linear-gradient(160deg, ${drop.creatorAccent}44 0%, #101322CC 52%, #070910EE 100%)`,
                        }}
                      >
                        {/* Spinning Vinyl + Album Art */}
                        <div className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
                          <div
                            className={`absolute inset-0 rounded-full border-4 border-[#11131C] bg-[radial-gradient(circle,#1F2438_0%,#0B0D14_58%,#1A1E2E_72%,#0A0C12_100%)] shadow-[0_12px_36px_rgba(0,0,0,0.65)] ${
                              isActiveSlide && !isPaused ? 'animate-spin' : ''
                            }`}
                            style={{ animationDuration: '9s' }}
                          />
                          <div className="relative z-10 h-32 w-32 overflow-hidden rounded-full border-4 border-[#FDE047] bg-[#1A1E30] shadow-inner sm:h-36 sm:w-36">
                            {drop.mediaUrl ? (
                              <img
                                src={drop.mediaUrl}
                                alt={drop.musicTrack?.title || drop.caption}
                                className="h-full w-full object-cover"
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
                        <div className="mt-7 flex h-12 items-end justify-center gap-1.5">
                          {EQ_BARS.map((peak, barIdx) => (
                            <span
                              key={barIdx}
                              className={`w-2 rounded-full border border-[#11131C] transition-all duration-300 ${
                                isActiveSlide && !isPaused ? 'animate-pulse' : ''
                              }`}
                              style={{
                                height:
                                  isActiveSlide && !isPaused
                                    ? `${Math.max(20, Math.round(peak * 46))}px`
                                    : '10px',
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
                        <div className="mt-6 w-full max-w-[300px] rounded-2xl border-2 border-white/15 bg-black/45 px-4 py-3 text-center backdrop-blur-md">
                          <p
                            dir="auto"
                            className="line-clamp-2 font-display text-lg font-extrabold leading-tight text-white"
                          >
                            {drop.musicTrack?.title || drop.creatorName}
                          </p>
                          <p className="mt-1 truncate text-xs font-bold text-[#CBD3F2]">
                            {drop.musicTrack?.artist || drop.creatorName} ·{' '}
                            {formatDuration(audioProgress.dur || drop.durationSec || 0)}
                          </p>
                        </div>
                      </div>
                    ) : drop.mediaKind === 'server_stage' ? (
                      <div
                        className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 pb-20 pt-14 text-center"
                        style={{
                          background: `linear-gradient(155deg, ${drop.creatorAccent} 0%, #242B55 48%, #0E111E 100%)`,
                        }}
                      >
                        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-[28px] border-4 border-[#11131C] bg-white shadow-[5px_5px_0px_#06070C]">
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

                    {/* Double-tap heart burst */}
                    {heartBurstId === drop.id && (
                      <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                        <Heart className="vosk-heart-burst h-24 w-24 fill-[#FF4D79] text-[#11131C] drop-shadow-[0_6px_18px_rgba(255,77,121,0.75)]" />
                      </div>
                    )}

                    {/* Bottom gradient + Mobile creator overlay */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pb-4 pt-16 lg:pb-3 lg:pt-10">
                      <div className="pointer-events-auto pr-14 lg:hidden">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] text-[10px] font-extrabold text-[#11131C]"
                            style={{ backgroundColor: drop.creatorAccent }}
                          >
                            {drop.creatorAvatar || drop.posterUrl ? (
                              <img
                                src={drop.creatorAvatar || drop.posterUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              drop.creatorName.slice(0, 2).toUpperCase()
                            )}
                          </span>
                          <span className="truncate font-display text-xs font-extrabold text-white">
                            @{drop.creatorHandle}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              pulseStore.toggleFollow(
                                drop.creatorHandle,
                                drop.kind === 'sound' ? drop.musicTrack?.artist : undefined
                              );
                            }}
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${
                              followed
                                ? 'border-[#48E58B] bg-[#48E58B]/20 text-[#48E58B]'
                                : 'border-white/50 bg-black/35 text-white'
                            }`}
                          >
                            {followed ? 'Following' : 'Follow'}
                          </button>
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

                      {/* Mobile action stack tucked bottom-right inside card */}
                      <div className="pointer-events-auto absolute bottom-12 right-2.5 flex flex-col items-center gap-2.5 sm:hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            pulseStore.toggleLike(drop);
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

                    {/* Mute toggle button */}
                    {(drop.mediaKind === 'audio_stage' || drop.mediaKind === 'video') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          pulseStore.setMuted(!isMuted);
                        }}
                        aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                        className="absolute bottom-3 right-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#11131C] bg-black/65 text-white backdrop-blur-sm transition-transform hover:scale-105"
                      >
                        {isMuted ? (
                          <VolumeX className="h-4 w-4 text-[#FF6B9E]" />
                        ) : (
                          <Volume2 className="h-4 w-4 text-[#48E58B]" />
                        )}
                      </button>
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

                  {/* RIGHT VERTICAL ACTION STACK (tablet & desktop) */}
                  <div className="hidden shrink-0 flex-col items-center gap-4 self-end pb-4 sm:flex">
                    <button
                      type="button"
                      onClick={() => pulseStore.toggleLike(drop)}
                      aria-label={liked ? 'Unlike' : 'Like'}
                      className="group flex flex-col items-center gap-1"
                    >
                      <span
                        className={`ink-btn flex h-11 w-11 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${
                          liked
                            ? 'bg-[#FF4D79] text-white'
                            : 'bg-[#1A1E30] text-white hover:bg-[#252B46]'
                        }`}
                      >
                        <Heart className={`h-5 w-5 ${liked ? 'fill-current' : ''}`} />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold text-[#E2E8F0] tabular-nums">
                        {formatCompactCount(likeCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCommentsDropId(drop.id)}
                      aria-label="Open comments"
                      className="group flex flex-col items-center gap-1"
                    >
                      <span className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-[#1A1E30] text-white transition-transform group-hover:scale-105 group-hover:bg-[#252B46]">
                        <MessageCircle className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold text-[#E2E8F0] tabular-nums">
                        {formatCompactCount(commentCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pulseStore.toggleRepost(drop.id)}
                      aria-label={reposted ? 'Undo repost' : 'Repost'}
                      className="group flex flex-col items-center gap-1"
                    >
                      <span
                        className={`ink-btn flex h-11 w-11 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${
                          reposted
                            ? 'bg-[#48E58B] text-[#11131C]'
                            : 'bg-[#1A1E30] text-white hover:bg-[#252B46]'
                        }`}
                      >
                        <Repeat2 className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold text-[#E2E8F0] tabular-nums">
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
                      className="group flex flex-col items-center gap-1"
                    >
                      <span className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-[#4B55F6] text-white transition-transform group-hover:scale-105">
                        <Send className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-[11px] font-extrabold text-[#E2E8F0] tabular-nums">
                        {formatCompactCount(shareCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => pulseStore.toggleSave(drop.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save'}
                      className="group flex flex-col items-center gap-1"
                    >
                      <span
                        className={`ink-btn flex h-11 w-11 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${
                          saved
                            ? 'bg-[#FDE047] text-[#11131C]'
                            : 'bg-[#1A1E30] text-white hover:bg-[#252B46]'
                        }`}
                      >
                        <Bookmark className={`h-5 w-5 ${saved ? 'fill-current' : ''}`} />
                      </span>
                    </button>

                    {drop.isUserCreated && drop.ownerUid === selfMember.uid && (
                      <button
                        type="button"
                        onClick={() => pulseStore.deleteUserDrop(drop.id)}
                        aria-label="Delete your drop"
                        title="Delete Drop"
                        className="ink-btn flex h-10 w-10 items-center justify-center rounded-full bg-[#3A1924] text-[#FF6B9E] hover:bg-[#F43F5E] hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}

                    {/* Mini spinning disc / creator thumbnail */}
                    <button
                      type="button"
                      onClick={() => {
                        if (drop.kind === 'sound' && drop.musicTrack) {
                          onOpenMusicTrack(drop.musicTrack);
                        } else if (drop.kind === 'server' && drop.serverId) {
                          onOpenServer(drop.serverId);
                        }
                      }}
                      title={
                        drop.kind === 'sound'
                          ? 'Open track in Music Player'
                          : drop.creatorName
                      }
                      className={`mt-1 flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border-2 border-[#FDE047] bg-[#141726] shadow-[2px_2px_0px_#06070C] ${
                        drop.kind === 'sound' && isActiveSlide && !isPaused
                          ? 'animate-spin'
                          : ''
                      }`}
                      style={{
                        animationDuration: '7s',
                        backgroundColor: !drop.posterUrl && !drop.mediaUrl ? drop.creatorAccent : undefined,
                      }}
                    >
                      {drop.posterUrl || drop.mediaUrl ? (
                        <img
                          src={drop.posterUrl || drop.mediaUrl}
                          alt={drop.creatorName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Disc3 className="h-5 w-5 text-[#11131C]" />
                      )}
                    </button>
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
        <div className="pointer-events-auto absolute right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 md:flex">
          <button
            type="button"
            disabled={clampedActiveIndex <= 0}
            onClick={() => scrollToSlide(clampedActiveIndex - 1)}
            aria-label="Previous drop"
            className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-[#1B1F33] text-white disabled:opacity-35"
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            disabled={clampedActiveIndex >= visibleDrops.length - 1}
            onClick={() => scrollToSlide(clampedActiveIndex + 1)}
            aria-label="Next drop"
            className="ink-btn flex h-11 w-11 items-center justify-center rounded-full bg-[#1B1F33] text-white disabled:opacity-35"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Bottom-right floating Messages pill (matches screenshot aesthetic, uses real unread DMs) */}
      {primaryMsgPeerUid && (
        <button
          type="button"
          onClick={() => onOpenDm(primaryMsgPeerUid)}
          className="ink-btn absolute bottom-4 right-4 z-20 hidden items-center gap-2.5 rounded-full bg-[#1B1F33] px-3.5 py-2 text-white transition-transform hover:-translate-y-0.5 md:flex"
        >
          <span className="relative flex items-center justify-center">
            <Send className="h-4.5 w-4.5 text-white" />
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
                  className="h-6 w-6 rounded-full border-2 border-[#1B1F33] bg-white object-cover"
                />
              ))}
            </div>
          )}
        </button>
      )}

      {/* Comments slide-over drawer */}
      {commentsDrop && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:justify-end"
          onClick={() => setCommentsDropId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[72dvh] w-full flex-col rounded-t-3xl border-t-2 border-[#353D5E] bg-[#141726] shadow-2xl sm:h-full sm:max-w-[380px] sm:rounded-none sm:border-l-2 sm:border-t-0"
          >
            <div className="flex items-center justify-between border-b-2 border-[#252A42] px-4 py-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-white">
                  Comments ({commentsDrop.baseComments + activeComments.length})
                </h3>
                <p className="truncate text-[11px] font-semibold text-[#8E98C2]">
                  @{commentsDrop.creatorHandle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCommentsDropId(null)}
                aria-label="Close comments"
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#22273D] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {activeComments.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <MessageCircle className="h-9 w-9 text-[#4B55F6]/70" />
                  <p className="mt-2 font-display text-sm font-extrabold text-white">
                    Start the conversation
                  </p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Drop your reaction below.
                  </p>
                </div>
              ) : (
                activeComments.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start gap-2.5 rounded-2xl border border-[#252A42] bg-[#1B1F33] p-3"
                  >
                    <img
                      src={c.authorAvatar}
                      alt={c.authorName}
                      className="h-8 w-8 shrink-0 rounded-full border-2 border-[#11131C] bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-xs font-extrabold text-white">
                          {c.authorName}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-[#8E98C2]">
                          {formatRelativeTime(c.createdAtMs)}
                        </span>
                      </div>
                      <p dir="auto" className="mt-1 text-xs font-medium text-[#E2E8F0]">
                        {c.text}
                      </p>
                    </div>
                    {c.authorUid === selfMember.uid && (
                      <button
                        type="button"
                        onClick={() => pulseStore.deleteComment(commentsDrop.id, c.id)}
                        aria-label="Delete comment"
                        className="shrink-0 text-[#8E98C2] hover:text-[#F43F5E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitComment}
              className="border-t-2 border-[#252A42] bg-[#101320] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
            >
              <div className="mb-2 flex items-center gap-1.5">
                {QUICK_COMMENT_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setCommentDraft((prev) => `${prev}${em}`)}
                    className="rounded-lg border border-[#2B314E] bg-[#1A1E30] px-2 py-1 text-sm hover:border-[#4B55F6]"
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="auto"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add a comment..."
                  className="h-10 flex-1 rounded-xl border-2 border-[#2B314E] bg-[#1A1E30] px-3 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#4B55F6] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!commentDraft.trim()}
                  className="ink-btn flex h-10 items-center justify-center rounded-xl bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C] disabled:opacity-45"
                >
                  Post
                </button>
              </div>
            </form>
          </div>
        </div>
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
          onClick={() => !isPublishing && setIsCreateOpen(false)}
        >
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
                onClick={() => setIsCreateOpen(false)}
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

            <div className="flex items-center justify-end gap-2 border-t-2 border-[#252A42] bg-[#101320] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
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
          </form>
        </div>
      )}
    </div>
  );
};
