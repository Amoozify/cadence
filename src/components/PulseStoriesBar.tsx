import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Send,
  Smile,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  PulseStory,
  formatRelativeTime,
  playUploadSuccessChime,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';
import { uploadPulseMediaToR2 } from '../lib/supabaseStorage';
import { parseCustomEmojiToken } from '../utils/chatPayloads';
import { EmojiGifPicker } from './EmojiGifPicker';
import { VerifiedBadge } from './OwnerBadge';
import { TwemojiText } from './Twemoji';
import {
  StoryStickerComposerBar,
  StoryStickerData,
  StoryStickerOverlay,
  saveStickersForStory,
} from './PulseStudioWidgets';

const STORY_BG_PRESETS = [
  'linear-gradient(135deg, #4B55F6 0%, #C026D3 55%, #FF6B9E 100%)',
  'linear-gradient(135deg, #059669 0%, #10B981 55%, #22D3EE 100%)',
  'linear-gradient(135deg, #F59E0B 0%, #EA580C 55%, #E11D48 100%)',
  'linear-gradient(135deg, #0F172A 0%, #312E81 60%, #4B55F6 100%)',
  'linear-gradient(135deg, #EC4899 0%, #8B5CF6 60%, #38BDF8 100%)',
];

const STORY_IMAGE_DURATION_MS = 5500;

interface StoryRingGroup {
  handle: string;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  stories: PulseStory[];
  hasUnviewed: boolean;
  isFollowed: boolean;
  isSelf: boolean;
}

const StoryAvatarImg: React.FC<{
  src?: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = 'h-full w-full object-cover' }) => {
  const [failed, setFailed] = useState(false);
  const initials = (alt || '?').trim().slice(0, 2).toUpperCase();

  if (!src || failed) {
    return (
      <span className="flex h-full w-full items-center justify-center bg-[#2D3561] font-display text-sm font-extrabold text-white">
        {initials}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface PulseStoriesBarProps {
  selfMember: MemberPresence;
  members: MemberPresence[];
  stories: PulseStory[];
  viewedStoryIds: string[];
  likedStoryIds: string[];
  followedHandles: string[];
  blockedHandles: string[];
  servers?: DiscordServer[];
  onOpenDm: (peerUid: string) => void;
  onOpenProfileByHandle: (handle: string, member?: MemberPresence | null) => void;
  onOpenServer?: (serverId: string) => void;
  floatingOnDesktop?: boolean;
}

export const PulseStoriesBar: React.FC<PulseStoriesBarProps> = ({
  selfMember,
  members,
  stories,
  viewedStoryIds,
  likedStoryIds,
  followedHandles,
  blockedHandles,
  servers = [],
  onOpenDm,
  onOpenProfileByHandle,
  onOpenServer,
  floatingOnDesktop = false,
}) => {
  const selfHandle = useMemo(
    () => slugHandle(selfMember.username || selfMember.displayName),
    [selfMember.username, selfMember.displayName]
  );

  const railRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Creator Modal State
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [mode, setMode] = useState<'media' | 'gif' | 'text'>('media');
  const [storyFile, setStoryFile] = useState<File | null>(null);
  const [storyPreviewUrl, setStoryPreviewUrl] = useState('');
  const [pickedGifUrl, setPickedGifUrl] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [pendingSupers, setPendingSupers] = useState<
    Array<{ id: string; raw: string; name: string; url: string }>
  >([]);
  const [storyPickerTab, setStoryPickerTab] = useState<'emoji' | 'super' | 'gif' | null>(null);
  const [storyBg, setStoryBg] = useState(STORY_BG_PRESETS[0]);
  const [storyError, setStoryError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedSuccess, setUploadedSuccess] = useState(false);
  const [pendingStickers, setPendingStickers] = useState<StoryStickerData[]>([]);

  const hasVoskPlus =
    selfMember.voskPlusTier === 'basic' || selfMember.voskPlusTier === 'plus';

  // Viewer Modal State
  const [viewerGroupIdx, setViewerGroupIdx] = useState<number | null>(null);
  const [viewerStoryIdx, setViewerStoryIdx] = useState(0);
  const [viewerPaused, setViewerPaused] = useState(false);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyInputFocused, setReplyInputFocused] = useState(false);
  const [showRepliesSheet, setShowRepliesSheet] = useState(false);
  const [replySentToast, setReplySentToast] = useState(false);

  const viewedSet = useMemo(() => new Set(viewedStoryIds), [viewedStoryIds]);
  const likedSet = useMemo(() => new Set(likedStoryIds), [likedStoryIds]);
  const followedSet = useMemo(
    () => new Set(followedHandles.map((h) => slugHandle(h))),
    [followedHandles]
  );
  const blockedSet = useMemo(
    () => new Set(blockedHandles.map((h) => slugHandle(h))),
    [blockedHandles]
  );

  const { selfStories, otherGroups, allViewerGroups } = useMemo(() => {
    const now = Date.now();
    const active = stories.filter(
      (s) =>
        s.expiresAtMs > now &&
        !blockedSet.has(slugHandle(s.authorHandle)) &&
        pulseStore.canViewAccount(s.authorHandle, selfHandle)
    );

    const mine: PulseStory[] = [];
    const byHandle = new Map<string, PulseStory[]>();

    for (const st of active) {
      const h = slugHandle(st.authorHandle);
      if (st.authorUid === selfMember.uid || h === selfHandle) {
        mine.push(st);
      } else {
        const list = byHandle.get(h) ?? [];
        list.push(st);
        byHandle.set(h, list);
      }
    }

    mine.sort((a, b) => a.createdAtMs - b.createdAtMs);

    const others: StoryRingGroup[] = [];
    byHandle.forEach((list, handle) => {
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      const matched = members.find(
        (m) => slugHandle(m.username || m.displayName) === handle
      );
      const hasUnviewed = list.some((s) => !viewedSet.has(s.id));
      others.push({
        handle,
        authorUid: matched?.uid || list[0].authorUid,
        authorName: matched?.displayName || list[0].authorName,
        authorAvatar: matched?.avatar || list[0].authorAvatar,
        stories: list,
        hasUnviewed,
        isFollowed: followedSet.has(handle),
        isSelf: false,
      });
    });

    others.sort((a, b) => {
      if (a.hasUnviewed !== b.hasUnviewed) return a.hasUnviewed ? -1 : 1;
      if (a.isFollowed !== b.isFollowed) return a.isFollowed ? -1 : 1;
      return (
        b.stories[b.stories.length - 1].createdAtMs -
        a.stories[a.stories.length - 1].createdAtMs
      );
    });

    const selfGroup: StoryRingGroup | null =
      mine.length > 0
        ? {
            handle: selfHandle,
            authorUid: selfMember.uid,
            authorName: selfMember.displayName,
            authorAvatar: selfMember.avatar,
            stories: mine,
            hasUnviewed: mine.some((s) => !viewedSet.has(s.id)),
            isFollowed: true,
            isSelf: true,
          }
        : null;

    return {
      selfStories: mine,
      otherGroups: others,
      allViewerGroups: selfGroup ? [selfGroup, ...others] : others,
    };
  }, [stories, blockedSet, selfMember, selfHandle, members, viewedSet, followedSet]);

  const updateScrollArrows = () => {
    const el = railRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollArrows();
    window.addEventListener('resize', updateScrollArrows);
    return () => window.removeEventListener('resize', updateScrollArrows);
  }, [otherGroups.length, selfStories.length]);

  const activeGroup =
    viewerGroupIdx !== null ? allViewerGroups[viewerGroupIdx] ?? null : null;
  const activeStory =
    activeGroup ? activeGroup.stories[viewerStoryIdx] ?? null : null;

  // Mark story viewed when opened
  useEffect(() => {
    if (activeStory) {
      pulseStore.markStoryViewed(activeStory.id);
    }
  }, [activeStory]);

  const goNextStory = () => {
    if (!activeGroup || viewerGroupIdx === null) return;
    if (viewerStoryIdx < activeGroup.stories.length - 1) {
      setViewerStoryIdx((i) => i + 1);
      setProgressPct(0);
    } else if (viewerGroupIdx < allViewerGroups.length - 1) {
      setViewerGroupIdx((g) => (g === null ? null : g + 1));
      setViewerStoryIdx(0);
      setProgressPct(0);
    } else {
      setViewerGroupIdx(null);
      setViewerStoryIdx(0);
      setProgressPct(0);
    }
  };

  const goPrevStory = () => {
    if (!activeGroup || viewerGroupIdx === null) return;
    if (viewerStoryIdx > 0) {
      setViewerStoryIdx((i) => i - 1);
      setProgressPct(0);
    } else if (viewerGroupIdx > 0) {
      const prevGroup = allViewerGroups[viewerGroupIdx - 1];
      setViewerGroupIdx(viewerGroupIdx - 1);
      setViewerStoryIdx(Math.max(0, prevGroup.stories.length - 1));
      setProgressPct(0);
    } else {
      setProgressPct(0);
    }
  };

  // Reset reply sheet/toast when switching stories
  useEffect(() => {
    setShowRepliesSheet(false);
    setReplyDraft('');
    setReplyInputFocused(false);
  }, [activeStory?.id]);

  // Auto-progress timer for image/text stories
  useEffect(() => {
    if (
      !activeStory ||
      viewerPaused ||
      replyInputFocused ||
      showRepliesSheet ||
      activeStory.mediaKind === 'video'
    ) {
      return;
    }
    setProgressPct(0);
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / STORY_IMAGE_DURATION_MS) * 100);
      setProgressPct(pct);
      if (pct >= 100) {
        window.clearInterval(timer);
        goNextStory();
      }
    }, 60);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStory?.id, viewerPaused, replyInputFocused, showRepliesSheet]);

  const resetCreator = () => {
    if (storyPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(storyPreviewUrl);
    }
    setStoryFile(null);
    setStoryPreviewUrl('');
    setPickedGifUrl('');
    setStoryCaption('');
    setPendingSupers([]);
    setStoryPickerTab(null);
    setStoryError('');
    setUploadedSuccess(false);
    setPendingStickers([]);
    setMode('media');
  };

  const closeCreator = () => {
    if (isUploading) return;
    resetCreator();
    setIsCreatorOpen(false);
  };

  const handleOpenCreator = () => {
    resetCreator();
    setIsCreatorOpen(true);
  };

  const handleStoryFileChange = (file: File | null) => {
    setStoryError('');
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setStoryError('Please choose an image, GIF, or video.');
      return;
    }
    if (file.size > 40 * 1024 * 1024) {
      setStoryError('Story file must be smaller than 40 MB.');
      return;
    }
    if (storyPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(storyPreviewUrl);
    }
    setStoryFile(file);
    setStoryPreviewUrl(URL.createObjectURL(file));
  };

  const handleSelectStoryEmoji = (emojiOrToken: string) => {
    const ce = parseCustomEmojiToken(emojiOrToken);
    if (ce) {
      if (!hasVoskPlus) return;
      setPendingSupers((prev) => [
        ...prev.slice(-7),
        {
          id: `ss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          raw: emojiOrToken,
          name: ce.name,
          url: ce.url,
        },
      ]);
      setStoryPickerTab(null);
      return;
    }
    setStoryCaption((prev) => `${prev}${emojiOrToken}`);
  };

  const combinedStoryCaption = [
    storyCaption.trim(),
    ...pendingSupers.map((s) => s.raw),
  ]
    .filter(Boolean)
    .join(' ');

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoryError('');

    if (mode === 'media' && !storyFile) {
      setStoryError('Pick a photo, GIF, or video for your story.');
      return;
    }
    if (mode === 'gif' && !pickedGifUrl) {
      setStoryError('Pick a GIF from the GIF picker first.');
      return;
    }
    if (mode === 'text' && !combinedStoryCaption) {
      setStoryError('Write text or add an emoji for your story.');
      return;
    }

    setIsUploading(true);
    const startedAt = Date.now();
    try {
      let mediaUrl: string | undefined;
      let mediaKind: 'image' | 'video' | 'text' = 'text';

      if (mode === 'gif' && pickedGifUrl) {
        mediaKind = 'image';
        mediaUrl = pickedGifUrl;
      } else if (mode === 'media' && storyFile) {
        mediaKind = storyFile.type.startsWith('video/') ? 'video' : 'image';
        mediaUrl = await uploadPulseMediaToR2(storyFile, 'story');
      }

      const elapsed = Date.now() - startedAt;
      if (elapsed < 1100) {
        await new Promise((resolve) => window.setTimeout(resolve, 1100 - elapsed));
      }

      const createdStory = pulseStore.publishStory({
        authorUid: selfMember.uid,
        authorHandle: selfHandle,
        authorName: selfMember.displayName,
        authorAvatar: selfMember.avatar,
        mediaUrl,
        mediaKind,
        caption: combinedStoryCaption || undefined,
        backgroundGradient: mode === 'text' ? storyBg : undefined,
      });
      if (pendingStickers.length > 0 && createdStory?.id) {
        saveStickersForStory(createdStory.id, pendingStickers);
      }
      setPendingStickers([]);

      setStoryPickerTab(null);
      setUploadedSuccess(true);
      playUploadSuccessChime();
    } catch (err) {
      setStoryError(
        err instanceof Error ? err.message : 'Could not upload story.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSendStoryReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory) return;
    const text = replyDraft.trim();
    if (!text) return;
    pulseStore.addStoryReply(activeStory.id, {
      authorUid: selfMember.uid,
      authorHandle: selfHandle,
      authorName: selfMember.displayName,
      authorAvatar: selfMember.avatar,
      text,
    });
    setReplyDraft('');
    setReplySentToast(true);
    playUploadSuccessChime();
    window.setTimeout(() => setReplySentToast(false), 1600);
  };

  const openSelfStories = () => {
    if (selfStories.length > 0) {
      setViewerGroupIdx(0);
      setViewerStoryIdx(0);
      setViewerPaused(false);
      setProgressPct(0);
    } else {
      handleOpenCreator();
    }
  };

  const openOtherGroup = (otherIndex: number) => {
    const offset = selfStories.length > 0 ? 1 : 0;
    setViewerGroupIdx(otherIndex + offset);
    setViewerStoryIdx(0);
    setViewerPaused(false);
    setProgressPct(0);
  };

  const activeMember = activeGroup
    ? members.find((m) => m.uid === activeGroup.authorUid) ?? null
    : null;
  const activeIsVerified = activeGroup
    ? pulseStore.isVerified(activeGroup.handle, {
        email: activeMember?.email,
        isOwner: activeMember?.isOwner,
        hubRole: activeMember?.hubRole,
      })
    : false;

  return (
    <>
      {/* Transparent Floating Instagram-style Stories Strip */}
      <div
        className={
          floatingOnDesktop
            ? 'relative z-20 shrink-0 bg-transparent lg:pointer-events-none lg:absolute lg:left-3 lg:top-[58px] lg:max-w-[260px] xl:left-5 xl:max-w-[320px]'
            : 'relative z-20 shrink-0 bg-transparent'
        }
      >
        <div
          className={
            floatingOnDesktop
              ? 'relative mx-auto flex max-w-[1160px] items-center px-3 py-1.5 sm:px-5 lg:pointer-events-auto lg:mx-0 lg:px-1 lg:py-1'
              : 'relative mx-auto flex max-w-[1160px] items-center px-3 py-1.5 sm:px-5'
          }
        >
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => railRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
              aria-label="Scroll stories left"
              className="absolute left-2 top-[42%] z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#11131C] bg-white text-[#11131C] shadow-md transition-transform hover:scale-105 sm:flex"
            >
              <ChevronLeft className="h-4 w-4 stroke-[2.75]" />
            </button>
          )}

          <div
            ref={railRef}
            onScroll={updateScrollArrows}
            className="no-scrollbar flex w-full items-center gap-3 overflow-x-auto px-0.5 sm:gap-3.5"
          >
            {/* Leftmost: Self Profile + "+" Story Button */}
            <div className="flex w-[64px] shrink-0 flex-col items-center gap-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={openSelfStories}
                  aria-label={selfStories.length > 0 ? 'View your story' : 'Add to your story'}
                  className={`flex h-[54px] w-[54px] items-center justify-center rounded-full p-[2.5px] transition-transform duration-150 hover:scale-105 active:scale-95 ${
                    selfStories.length > 0
                      ? 'bg-[#22C55E]'
                      : 'bg-[#2D3554]/85'
                  }`}
                >
                  <span className="h-full w-full overflow-hidden rounded-full border-[2.5px] border-[#16192A] bg-[#16192A]">
                    <StoryAvatarImg
                      src={selfMember.avatar}
                      alt={selfMember.displayName}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenCreator();
                  }}
                  title="Add new story"
                  aria-label="Add new story"
                  className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#16192A] bg-[#48E58B] text-[#11131C] shadow-md transition-transform hover:scale-110 active:scale-95"
                >
                  <Plus className="h-3 w-3 stroke-[3.5]" />
                </button>
              </div>
              <span className="w-full truncate text-center text-[10px] font-bold text-[#E2E8F0] drop-shadow">
                {selfStories.length > 0 ? 'Your story' : 'Add story'}
              </span>
            </div>

            {/* Active Stories from other users */}
            {otherGroups.map((group, idx) => {
              const ringClass = group.hasUnviewed
                ? group.isFollowed
                  ? 'bg-gradient-to-tr from-[#22C55E] via-[#48E58B] to-[#10B981]'
                  : 'bg-gradient-to-tr from-[#FACC15] via-[#EC4899] to-[#9333EA]'
                : 'bg-[#3B425E]/80';

              return (
                <button
                  key={group.handle}
                  type="button"
                  onClick={() => openOtherGroup(idx)}
                  className="group flex w-[64px] shrink-0 flex-col items-center gap-1 focus:outline-none"
                >
                  <span
                    className={`flex h-[54px] w-[54px] items-center justify-center rounded-full p-[2.5px] transition-transform duration-150 group-hover:scale-105 group-active:scale-95 ${ringClass}`}
                  >
                    <span className="h-full w-full overflow-hidden rounded-full border-[2.5px] border-[#16192A] bg-[#16192A]">
                      <StoryAvatarImg
                        src={group.authorAvatar}
                        alt={group.authorName}
                      />
                    </span>
                  </span>
                  <span
                    className={`w-full truncate text-center text-[10px] font-semibold drop-shadow ${
                      group.hasUnviewed ? 'text-white' : 'text-[#A6B0D4]'
                    }`}
                  >
                    {group.handle}
                  </span>
                </button>
              );
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => railRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
              aria-label="Scroll stories right"
              className="absolute right-3 top-[42%] z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#11131C] bg-white text-[#11131C] shadow-md transition-transform hover:scale-105 sm:flex"
            >
              <ChevronRight className="h-4 w-4 stroke-[2.75]" />
            </button>
          )}
        </div>
      </div>

      {/* Story Creator Modal */}
      {isCreatorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={closeCreator}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ink-card flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-[28px] bg-[#16192A] text-white"
          >
            {isUploading ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <div className="relative flex h-20 w-20 items-center justify-center">
                  <span className="absolute inset-0 animate-ping rounded-[26px] bg-[#48E58B]/20" />
                  <span className="relative flex h-20 w-20 items-center justify-center rounded-[24px] border-2 border-[#11131C] bg-gradient-to-br from-[#4B55F6] to-[#C026D3] text-white shadow-[4px_4px_0px_#06070C]">
                    <Loader2 className="h-9 w-9 animate-spin stroke-[2.75]" />
                  </span>
                </div>
                <h3 className="mt-5 font-display text-xl font-extrabold tracking-tight text-white">
                  Uploading your story...
                </h3>
                <p className="mt-1.5 max-w-xs text-xs font-medium text-[#CBD3F2]">
                  Hang tight while we publish it to the Pulse bar.
                </p>
                <div className="mt-5 h-2.5 w-full max-w-[230px] overflow-hidden rounded-full border border-[#11131C] bg-[#0F121F]">
                  <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#48E58B] via-[#38BDF8] to-[#FF6B9E]" />
                </div>
              </div>
            ) : uploadedSuccess ? (
              <div className="relative flex flex-col items-center px-6 py-9 text-center">
                <button
                  type="button"
                  onClick={closeCreator}
                  aria-label="Close"
                  className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#242840] text-white hover:bg-[#323859]"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="flex h-20 w-20 items-center justify-center rounded-[24px] border-2 border-[#11131C] bg-[#3EE58E] text-[#11131C] shadow-[4px_4px_0px_#06070C]">
                  <Check className="h-10 w-10 stroke-[3.5]" />
                </div>

                <h3 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-white">
                  Story Uploaded!
                </h3>
                <p className="mt-1.5 max-w-xs text-sm font-medium text-[#CBD3F2]">
                  Your story is now live in the Pulse bar for 24 hours.
                </p>

                <div className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-[#FACC15] bg-[#2C2610] px-4 py-1.5 font-mono text-xs font-extrabold text-[#FDE047]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>@{selfHandle} · Active Story</span>
                </div>

                <div className="mt-6 flex w-full flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      closeCreator();
                      setViewerGroupIdx(0);
                      setViewerStoryIdx(Math.max(0, selfStories.length - 1));
                      setViewerPaused(false);
                      setProgressPct(0);
                    }}
                    className="h-12 w-full rounded-2xl border-2 border-[#11131C] bg-gradient-to-r from-[#FF5B9E] to-[#FF9D5C] font-display text-sm font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.35)_inset,3px_3px_0px_#06070C] transition-all hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                  >
                    View Story
                  </button>
                  <button
                    type="button"
                    onClick={closeCreator}
                    className="h-10 w-full rounded-2xl border-2 border-[#2B314E] bg-[#1E2338] text-xs font-extrabold text-[#CBD3F2] hover:text-white"
                  >
                    Back to Pulse
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublishStory} className="flex flex-col overflow-hidden">
                <div className="flex items-center justify-between border-b-2 border-[#252A42] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#48E58B]" />
                    <h3 className="font-display text-base font-extrabold text-white">
                      New Story
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={closeCreator}
                    aria-label="Close story creator"
                    className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#22273D] text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="relative flex-1 space-y-3 overflow-y-auto p-4">
                  {/* Mode switcher: Photo/Video | GIF | Text (WhatsApp style) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('media');
                        setStoryPickerTab(null);
                      }}
                      className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl border-2 text-[11px] font-extrabold transition-all ${
                        mode === 'media'
                          ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                          : 'border-[#2B314E] bg-[#101320] text-[#CBD3F2]'
                      }`}
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>Media</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('gif');
                        setStoryPickerTab(pickedGifUrl ? null : 'gif');
                      }}
                      className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl border-2 text-[11px] font-extrabold transition-all ${
                        mode === 'gif'
                          ? 'border-[#11131C] bg-[#FF6B9E] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                          : 'border-[#2B314E] bg-[#101320] text-[#CBD3F2]'
                      }`}
                    >
                      <span className="font-mono text-[10px] font-black">GIF</span>
                      <span>GIF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('text');
                        setStoryPickerTab(null);
                      }}
                      className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl border-2 text-[11px] font-extrabold transition-all ${
                        mode === 'text'
                          ? 'border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[2px_2px_0px_#06070C]'
                          : 'border-[#2B314E] bg-[#101320] text-[#CBD3F2]'
                      }`}
                    >
                      <Type className="h-3.5 w-3.5" />
                      <span>Text</span>
                    </button>
                  </div>

                  {mode === 'media' ? (
                    <label className="flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#4B55F6]/70 bg-[#101320] p-3 text-center transition-colors hover:border-[#48E58B]">
                      <input
                        type="file"
                        accept="video/*,image/*"
                        className="sr-only"
                        onChange={(e) => handleStoryFileChange(e.target.files?.[0] ?? null)}
                      />
                      {storyPreviewUrl ? (
                        storyFile?.type.startsWith('video/') ? (
                          <video
                            src={storyPreviewUrl}
                            controls
                            muted
                            playsInline
                            className="max-h-56 w-full rounded-xl object-contain"
                          />
                        ) : (
                          <img
                            src={storyPreviewUrl}
                            alt="Story preview"
                            className="max-h-56 w-full rounded-xl object-contain"
                          />
                        )
                      ) : (
                        <div className="flex flex-col items-center py-6">
                          <Upload className="h-8 w-8 text-[#48E58B]" />
                          <p className="mt-2 font-display text-xs font-extrabold text-white">
                            Upload Photo, GIF, or Video
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#8E98C2]">
                            Visible for 24 hours
                          </p>
                        </div>
                      )}
                    </label>
                  ) : mode === 'gif' ? (
                    <div className="flex flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#FF6B9E]/70 bg-[#101320] p-3 text-center">
                      {pickedGifUrl ? (
                        <div className="relative w-full">
                          <img
                            src={pickedGifUrl}
                            alt="Selected GIF story"
                            referrerPolicy="no-referrer"
                            className="mx-auto max-h-56 w-full rounded-xl object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => setStoryPickerTab('gif')}
                            className="mt-2 rounded-xl border-2 border-[#11131C] bg-[#FF6B9E] px-3 py-1.5 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
                          >
                            Change GIF
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setStoryPickerTab('gif')}
                          className="flex flex-col items-center py-6"
                        >
                          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#FF6B9E] font-mono text-sm font-black text-[#11131C] shadow-[3px_3px_0px_#06070C]">
                            GIF
                          </span>
                          <p className="mt-2.5 font-display text-xs font-extrabold text-white">
                            Pick a Trending GIF
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#8E98C2]">
                            Search GIPHY or choose from trending
                          </p>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div
                        className="flex aspect-[9/11] max-h-56 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-[#11131C] p-5 text-center shadow-[4px_4px_0px_#06070C]"
                        style={{ background: storyBg }}
                      >
                        {combinedStoryCaption ? (
                          <div
                            dir="auto"
                            className="max-h-full overflow-y-auto break-words font-display text-lg font-extrabold leading-snug text-white drop-shadow"
                          >
                            <TwemojiText
                              text={combinedStoryCaption}
                              emojiClassName="inline-block h-7 w-7 align-middle mx-0.5"
                              customEmojiClassName="inline-block h-11 w-11 align-middle mx-0.5"
                              linkify={false}
                            />
                          </div>
                        ) : (
                          <p className="font-display text-base font-extrabold text-white/80">
                            Type your status or drop Super Emojis...
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        {STORY_BG_PRESETS.map((grad) => (
                          <button
                            key={grad}
                            type="button"
                            onClick={() => setStoryBg(grad)}
                            aria-label="Choose background gradient"
                            className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                              storyBg === grad ? 'border-white scale-110' : 'border-[#11131C]'
                            }`}
                            style={{ background: grad }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pending Super Emoji preview chips */}
                  {pendingSupers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pendingSupers.map((tok) => (
                        <span
                          key={tok.id}
                          className="inline-flex items-center gap-1 rounded-full border border-[#48E58B]/50 bg-[#1B233A] py-0.5 pl-1.5 pr-1"
                        >
                          <img
                            src={tok.url}
                            alt={tok.name}
                            referrerPolicy="no-referrer"
                            className="h-5 w-5 object-contain"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPendingSupers((prev) =>
                                prev.filter((x) => x.id !== tok.id)
                              )
                            }
                            className="flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#F43F5E]"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                        {mode === 'text' ? 'Story Text' : 'Caption (Optional)'}
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setStoryPickerTab((t) => (t === 'super' ? null : 'super'))
                          }
                          title={
                            hasVoskPlus
                              ? 'Add Super Emoji'
                              : 'Super Emojis require Vosk+'
                          }
                          className={`inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[10px] font-extrabold transition-colors ${
                            storyPickerTab === 'super'
                              ? 'bg-[#48E58B] text-[#11131C]'
                              : hasVoskPlus
                                ? 'bg-[#1D2D3A] text-[#48E58B] hover:bg-[#244054]'
                                : 'bg-[#252B46] text-[#94A3B8]'
                          }`}
                        >
                          {hasVoskPlus ? (
                            <Zap className="h-3 w-3" />
                          ) : (
                            <Lock className="h-2.5 w-2.5" />
                          )}
                          <span>Super</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStoryPickerTab((t) => (t === 'emoji' ? null : 'emoji'))
                          }
                          title="Add Emoji"
                          className={`inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[10px] font-extrabold transition-colors ${
                            storyPickerTab === 'emoji'
                              ? 'bg-[#FDE047] text-[#11131C]'
                              : 'bg-[#252B46] text-[#CBD3F2] hover:text-white'
                          }`}
                        >
                          <Smile className="h-3 w-3" />
                          <span>Emoji</span>
                        </button>
                      </div>
                    </div>
                    <textarea
                      dir="auto"
                      rows={2}
                      maxLength={220}
                      value={storyCaption}
                      onChange={(e) => setStoryCaption(e.target.value)}
                      placeholder={
                        mode === 'text'
                          ? 'What is on your mind right now?'
                          : 'Add a short caption...'
                      }
                      className="w-full rounded-xl border-2 border-[#2B314E] bg-[#101320] p-2.5 text-xs font-semibold text-white placeholder-[#8E98C2] focus:border-[#4B55F6] focus:outline-none"
                    />
                  </div>

                  <StoryStickerComposerBar
                    servers={servers}
                    stickers={pendingStickers}
                    onChange={setPendingStickers}
                  />

                  {storyPickerTab && (
                    <div className="flex justify-center pt-1">
                      <div className="max-w-full overflow-hidden rounded-2xl border-2 border-[#11131C] shadow-[4px_4px_0px_#06070C]">
                        <EmojiGifPicker
                          initialTab={storyPickerTab}
                          superLocked={!hasVoskPlus}
                          superLockedMessage="Vosk+ badge required to use Super Emojis in Stories."
                          onSelectEmoji={handleSelectStoryEmoji}
                          onSendGifUrl={(url) => {
                            setPickedGifUrl(url);
                            setMode('gif');
                            setStoryPickerTab(null);
                          }}
                          onClose={() => setStoryPickerTab(null)}
                        />
                      </div>
                    </div>
                  )}

                  {storyError && (
                    <p className="rounded-xl border border-[#F43F5E]/50 bg-[#3A1924] px-3 py-2 text-xs font-bold text-[#FDA4AF]">
                      {storyError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t-2 border-[#252A42] bg-[#101320] px-4 py-3">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={closeCreator}
                    className="rounded-xl border-2 border-[#2B314E] bg-[#1A1E30] px-3.5 py-2 text-xs font-extrabold text-[#CBD3F2]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
                  >
                    {isUploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{isUploading ? 'Uploading...' : 'Share Story'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Story Viewer Modal */}
      {activeGroup && activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 backdrop-blur-sm sm:p-6"
          onClick={() => setViewerGroupIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-[min(90dvh,760px)] w-full max-w-[420px] flex-col overflow-hidden rounded-[28px] border-2 border-[#323958] bg-[#0B0D16] shadow-[8px_8px_0px_#04050A]"
          >
            {/* Segmented progress bars */}
            <div className="absolute inset-x-3 top-3 z-30 flex items-center gap-1">
              {activeGroup.stories.map((st, idx) => (
                <div
                  key={st.id}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
                >
                  <div
                    className="h-full bg-white transition-all duration-75"
                    style={{
                      width:
                        idx < viewerStoryIdx
                          ? '100%'
                          : idx === viewerStoryIdx
                            ? `${progressPct}%`
                            : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Viewer Header */}
            <div className="absolute inset-x-3 top-6 z-30 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const gHandle = activeGroup.handle;
                  const gMember = activeMember;
                  setViewerGroupIdx(null);
                  onOpenProfileByHandle(gHandle, gMember);
                }}
                className="flex min-w-0 items-center gap-2 rounded-full bg-black/45 py-1 pl-1 pr-3 backdrop-blur-xs"
              >
                <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-white/80">
                  <StoryAvatarImg
                    src={activeGroup.authorAvatar}
                    alt={activeGroup.authorName}
                  />
                </span>
                <span className="flex min-w-0 items-center gap-1 truncate font-display text-xs font-extrabold text-white">
                  <span className="truncate">@{activeGroup.handle}</span>
                  {activeIsVerified && <VerifiedBadge size="xs" />}
                </span>
                <span className="shrink-0 font-mono text-[10px] font-bold text-white/75">
                  {formatRelativeTime(activeStory.createdAtMs)}
                </span>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewerPaused((p) => !p)}
                  aria-label={viewerPaused ? 'Play story' : 'Pause story'}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs hover:bg-black/75"
                >
                  {viewerPaused ? (
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                </button>

                {activeStory.mediaKind === 'video' && (
                  <button
                    type="button"
                    onClick={() => setViewerMuted((m) => !m)}
                    aria-label={viewerMuted ? 'Unmute' : 'Mute'}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs hover:bg-black/75"
                  >
                    {viewerMuted ? (
                      <VolumeX className="h-3.5 w-3.5 text-[#FF6B9E]" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#48E58B]" />
                    )}
                  </button>
                )}

                {activeStory.authorUid === selfMember.uid && (
                  <button
                    type="button"
                    onClick={() => {
                      pulseStore.deleteStory(activeStory.id);
                      if (activeGroup.stories.length <= 1) {
                        setViewerGroupIdx(null);
                      } else {
                        setViewerStoryIdx(0);
                      }
                    }}
                    aria-label="Delete story"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-[#FDA4AF] backdrop-blur-xs hover:bg-[#F43F5E] hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setViewerGroupIdx(null)}
                  aria-label="Close story viewer"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs hover:bg-black/75"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Stage Content */}
            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
              {activeStory.mediaKind === 'video' && activeStory.mediaUrl ? (
                <video
                  key={activeStory.id}
                  src={activeStory.mediaUrl}
                  autoPlay
                  playsInline
                  muted={viewerMuted}
                  onTimeUpdate={(e) => {
                    const el = e.currentTarget;
                    if (Number.isFinite(el.duration) && el.duration > 0) {
                      setProgressPct((el.currentTime / el.duration) * 100);
                    }
                  }}
                  onEnded={goNextStory}
                  className="h-full w-full object-contain bg-black"
                />
              ) : activeStory.mediaKind === 'image' && activeStory.mediaUrl ? (
                <img
                  key={activeStory.id}
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || 'Story'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain bg-black"
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center p-8 text-center"
                  style={{
                    background: activeStory.backgroundGradient || STORY_BG_PRESETS[0],
                  }}
                >
                  <div
                    dir="auto"
                    className="break-words font-display text-2xl font-extrabold leading-snug text-white drop-shadow-md"
                  >
                    <TwemojiText
                      text={activeStory.caption || ''}
                      emojiClassName="inline-block h-8 w-8 align-middle mx-0.5"
                      customEmojiClassName="inline-block h-14 w-14 align-middle mx-1 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                    />
                  </div>
                </div>
              )}

              {/* Left / Right tap zones */}
              <button
                type="button"
                onClick={goPrevStory}
                aria-label="Previous story"
                className="absolute inset-y-20 left-0 z-20 w-1/3 cursor-pointer bg-transparent"
              />
              <button
                type="button"
                onClick={goNextStory}
                aria-label="Next story"
                className="absolute inset-y-20 right-0 z-20 w-1/3 cursor-pointer bg-transparent"
              />

              {/* Reply sent confirmation pill */}
              {replySentToast && (
                <div className="pointer-events-none absolute bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full border-2 border-[#11131C] bg-[#48E58B] px-3.5 py-1 font-display text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]">
                  Reply sent!
                </div>
              )}

              {/* Bottom Replies Sheet */}
              {showRepliesSheet && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute inset-x-0 bottom-0 z-40 flex max-h-[58%] flex-col rounded-t-[24px] border-t-2 border-[#323958] bg-[#121524]/95 backdrop-blur-md"
                >
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                    <span className="font-display text-xs font-extrabold text-white">
                      Replies ({activeStory.replies?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowRepliesSheet(false)}
                      aria-label="Close replies"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
                    {!activeStory.replies || activeStory.replies.length === 0 ? (
                      <p className="py-6 text-center text-xs font-medium text-[#94A3B8]">
                        No replies yet. Be the first to reply!
                      </p>
                    ) : (
                      activeStory.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="flex items-start gap-2.5 rounded-2xl bg-white/5 p-2.5"
                        >
                          <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/30">
                            <StoryAvatarImg
                              src={rep.authorAvatar}
                              alt={rep.authorName}
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-display text-xs font-extrabold text-white">
                                @{rep.authorHandle}
                              </span>
                              <span className="font-mono text-[10px] text-[#94A3B8]">
                                {formatRelativeTime(rep.createdAtMs)}
                              </span>
                            </div>
                            <p
                              dir="auto"
                              className="mt-0.5 break-words text-xs font-medium text-[#E2E8F0]"
                            >
                              {rep.text}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <StoryStickerOverlay
                storyKey={activeStory.id}
                selfUid={selfMember.uid}
                selfName={selfMember.displayName}
                onJoinServer={onOpenServer}
              />

              {/* Floating Gradient Footer Overlay: Caption + Reply Input + Heart + Replies */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3.5 pb-3.5 pt-10"
              >
                {activeStory.mediaKind !== 'text' && activeStory.caption && (
                  <p
                    dir="auto"
                    className="mb-2.5 line-clamp-3 text-sm font-semibold leading-snug text-white drop-shadow"
                  >
                    <TwemojiText
                      text={activeStory.caption}
                      emojiClassName="inline-block h-5 w-5 align-[-0.2em] mx-0.5"
                      customEmojiClassName="inline-block h-8 w-8 align-middle mx-0.5"
                    />
                  </p>
                )}

                {(() => {
                  const authorSettings = pulseStore.getSettings(activeGroup.handle);
                  const canReply =
                    activeGroup.isSelf ||
                    authorSettings.storyReplyPermission === 'everyone' ||
                    (authorSettings.storyReplyPermission === 'followers' &&
                      pulseStore.isFollowed(activeGroup.handle));
                  const replyCount = activeStory.replies?.length ?? 0;

                  return (
                    <div className="flex items-center gap-2">
                      {canReply ? (
                        <form
                          onSubmit={handleSendStoryReply}
                          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border border-white/35 bg-black/40 pl-3.5 pr-1.5 backdrop-blur-md focus-within:border-[#48E58B]"
                        >
                          <input
                            type="text"
                            dir="auto"
                            maxLength={220}
                            value={replyDraft}
                            onFocus={() => setReplyInputFocused(true)}
                            onBlur={() => setReplyInputFocused(false)}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={`Reply to @${activeGroup.handle}...`}
                            className="h-9 min-w-0 flex-1 bg-transparent text-xs font-semibold text-white placeholder-white/70 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!replyDraft.trim()}
                            aria-label="Send reply"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#48E58B] text-[#11131C] transition-transform active:scale-90 disabled:opacity-40"
                          >
                            <Send className="h-3.5 w-3.5 stroke-[2.5]" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex h-9 flex-1 items-center rounded-full border border-white/20 bg-black/35 px-3.5 text-[11px] font-semibold text-white/70 backdrop-blur-md">
                          Replies are limited by @{activeGroup.handle}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowRepliesSheet((v) => !v)}
                        aria-label="View replies"
                        title="Replies"
                        className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-white/30 bg-black/45 px-2.5 text-xs font-extrabold text-white backdrop-blur-md hover:bg-black/70"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {replyCount > 0 && <span className="tabular-nums">{replyCount}</span>}
                      </button>

                      <button
                        type="button"
                        onClick={() => pulseStore.toggleStoryLike(activeStory.id)}
                        aria-label="Like story"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-90 ${
                          likedSet.has(activeStory.id)
                            ? 'border-[#FF4D79] bg-[#FF4D79] text-white'
                            : 'border-white/30 bg-black/45 text-white backdrop-blur-md hover:bg-black/70'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            likedSet.has(activeStory.id) ? 'fill-current' : ''
                          }`}
                        />
                      </button>

                      {!activeGroup.isSelf && activeMember && (
                        <button
                          type="button"
                          onClick={() => {
                            const peerUid = activeMember.uid;
                            setViewerGroupIdx(null);
                            onOpenDm(peerUid);
                          }}
                          title="Send DM"
                          aria-label="Send DM"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-[#4B55F6] text-white shadow-md hover:brightness-110"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
