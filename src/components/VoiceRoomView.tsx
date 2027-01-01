import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AudioLines,
  BellOff,
  Bot,
  Check,
  ChevronDown,
  Copy,
  Disc3,
  Eye,
  EyeOff,
  Headphones,
  HeadphoneOff,
  Keyboard,
  LayoutGrid,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  MoreHorizontal,
  Music,
  PanelRight,
  PhoneOff,
  Settings,
  Sliders,
  SmilePlus,
  Users,
  Volume2,
  Wand2,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { LofiPlayerState } from '../utils/lofiPlayer';
import { MusicChannelKind } from '../utils/onboardingValidation';
import { SoundboardPad } from '../utils/soundboardCatalog';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { LofiChillScene } from './LofiChillScene';
import { HubRoleBadge, VoskPlusBadge } from './OwnerBadge';
import { HeaderNotificationBell } from './NotificationCenter';
import { SoundboardPopover } from './SoundboardPopover';
import { StreamQualityStats, VoiceDiagnosticSnapshot } from '../lib/voiceWebRtc';
import {
  StreamQualityBadge,
  StreamViewersBadge,
  useStreamQualityStats,
} from './StreamOverlays';
import { RelayFrameCanvas } from './RelayFrameCanvas';
import {
  AudioProcessingModal,
  VoiceStatusEditorModal,
} from './VoiceAndServerWidgets';
import {
  getVoiceChannelStatus,
  setVoiceChannelStatus,
  subscribeCommunityStore,
} from '../lib/communityFeaturesStore';
import {
  VideoReactionBar,
  VideoReactionBurst,
  VideoReactionBurstsLayer,
  VoiceChangerModal,
} from './HangoutProfileAndVoiceWidgets';
import {
  getVoiceChangerPrefs,
  subscribeHangoutStore,
} from '../lib/hangoutFeaturesStore';
import { DjCueDeckModal } from './DjCueDeckModal';
import { TwemojiIcon, TwemojiText } from './Twemoji';

export interface RemoteScreenShareItem {
  uid: string;
  displayName: string;
  stream: MediaStream | null;
  relayFrameUrl?: string | null;
  viewers?: MemberPresence[];
}

interface VoiceRoomViewProps {
  serverName: string;
  channelName: string;
  connectedMembers: MemberPresence[];
  selfUid: string;
  selfSpeaking: boolean;
  speakingUids?: Record<string, boolean>;
  isMuted: boolean;
  isDeafened: boolean;
  isSharingScreen: boolean;
  screenStream: MediaStream | null;
  remoteScreenShares?: RemoteScreenShareItem[];
  onRequestWatchStream?: (peerUid: string) => void;
  subscribeRelayFrame?: (
    peerUid: string,
    cb: (dataUrl: string) => void
  ) => () => void;
  subscribeRelayStats?: (
    peerUid: string,
    cb: (stats: StreamQualityStats) => void
  ) => () => void;
  getVideoStats?: (peerUid: string) => Promise<StreamQualityStats | null>;
  onP2pVideoLive?: (peerUid: string) => void;
  selfStreamViewers?: MemberPresence[];
  micError?: string | null;
  onRetryMic?: () => void;
  audioPlaybackBlocked?: boolean;
  onEnableAudio?: () => void;
  voiceDiagnostics?: VoiceDiagnosticSnapshot | null;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onToggleScreenShare: () => void;
  onDisconnect: () => void;
  onOpenMobileSidebar: () => void;
  isChatOpen: boolean;
  onToggleChat: () => void;
  isMembersOpen: boolean;
  onToggleMembers: () => void;
  onInspectMember?: (member: MemberPresence) => void;
  inputMode?: 'voice_activity' | 'push_to_talk';
  pttKeyLabel?: string;
  isPttActive?: boolean;
  onOpenKeybindSettings?: () => void;
  isChillingChannel?: boolean;
  musicKind?: MusicChannelKind | null;
  speakRestrictedReason?: string | null;
  lofiState?: LofiPlayerState;
  onResumeLofi?: () => void;
  onChangeLofiVolume?: (volume: number) => void;
  onSelectLofiStation?: (stationId: string) => void;
  onStepLofiStation?: (delta: 1 | -1) => void;
  summonedBot?: { kind: MusicChannelKind; member: MemberPresence } | null;
  onDismissSummonedBot?: () => void;
  onContextMenuMember?: (member: MemberPresence, event: React.MouseEvent) => void;
  disabledStreamUids?: Record<string, boolean>;
  onSetStreamDisabled?: (peerUid: string, disabled: boolean) => void;
  onPlaySoundboardPad?: (pad: SoundboardPad) => void;
  onStopSoundboard?: () => void;
  soundboardVolume?: number;
  onChangeSoundboardVolume?: (vol: number) => void;
  soundboardMutedAll?: boolean;
  onToggleSoundboardMuteAll?: () => void;
  soundboardRestrictedReason?: string | null;
  soundboardActiveByUid?: Record<string, { padName: string; padEmoji: string }>;
  soundboardMutedUids?: Record<string, boolean>;
  serverSoundboardMutedUids?: Record<string, boolean>;
}

const ScreenShareVideoCard: React.FC<{
  peerUid?: string;
  title: string;
  stream: MediaStream | null;
  relayFrameUrl?: string | null;
  subscribeRelayFrame?: (
    peerUid: string,
    cb: (dataUrl: string) => void
  ) => () => void;
  subscribeRelayStats?: (
    peerUid: string,
    cb: (stats: StreamQualityStats) => void
  ) => () => void;
  getVideoStats?: (peerUid: string) => Promise<StreamQualityStats | null>;
  onP2pVideoLive?: (peerUid: string) => void;
  viewers?: MemberPresence[];
  onInspectMember?: (member: MemberPresence) => void;
  onStopWatching?: () => void;
  isSingleShare?: boolean;
}> = React.memo(
  ({
    peerUid,
    title,
    stream,
    relayFrameUrl,
    subscribeRelayFrame,
    subscribeRelayStats,
    getVideoStats,
    onP2pVideoLive,
    viewers = [],
    onInspectMember,
    onStopWatching,
    isSingleShare = true,
  }) => {
    const slotRef = useRef<HTMLDivElement | null>(null);
    const headerRef = useRef<HTMLDivElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [hasFrames, setHasFrames] = useState(false);
    const [hasRelayImg, setHasRelayImg] = useState(Boolean(relayFrameUrl));
    const [videoRatio, setVideoRatio] = useState<number | null>(null);
    const [relayRatio, setRelayRatio] = useState<number | null>(null);
    const [fittedSize, setFittedSize] = useState<{ width: number; height: number } | null>(
      null
    );
    const qualityStats = useStreamQualityStats(
      videoRef,
      stream,
      hasFrames,
      peerUid,
      subscribeRelayStats,
      getVideoStats
    );

    const updateVideoRatio = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      const next = width / height;
      setVideoRatio((prev) => (prev && Math.abs(prev - next) < 0.005 ? prev : next));
    };

    const handleRelayFrameSizeChange = React.useCallback(
      (width: number, height: number) => {
        if (width <= 0 || height <= 0) return;
        const next = width / height;
        setRelayRatio((prev) => (prev && Math.abs(prev - next) < 0.005 ? prev : next));
      },
      []
    );

    useEffect(() => {
      if (!relayFrameUrl && !subscribeRelayFrame) {
        setHasRelayImg(false);
        setRelayRatio(null);
      }
    }, [relayFrameUrl, subscribeRelayFrame]);

    const activeAspectRatio = hasFrames
      ? videoRatio ?? relayRatio ?? 16 / 9
      : hasRelayImg || Boolean(relayFrameUrl)
        ? relayRatio ?? videoRatio ?? 16 / 9
        : 16 / 9;

    useEffect(() => {
      const slot = slotRef.current;
      if (!slot || isFullscreen) return;

      const computeFit = () => {
        const availW = slot.clientWidth;
        if (availW <= 0) return;
        const headerH = headerRef.current?.offsetHeight ?? 44;
        // Account for 2px border on each side plus the 4px solid ink drop shadow.
        const chromeX = 8;
        const chromeY = 8;
        const maxVideoW = Math.max(160, availW - chromeX);
        const maxStageH = isSingleShare
          ? Math.max(220, slot.clientHeight - chromeY)
          : Math.min(Math.round(window.innerHeight * 0.56), 540);
        const maxVideoH = Math.max(140, maxStageH - headerH);

        let videoW = maxVideoW;
        let videoH = videoW / activeAspectRatio;
        if (videoH > maxVideoH) {
          videoH = maxVideoH;
          videoW = videoH * activeAspectRatio;
        }
        const nextW = Math.floor(videoW);
        const nextH = Math.floor(videoH);
        setFittedSize((prev) =>
          prev && prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      };

      computeFit();
      const observer = new ResizeObserver(computeFit);
      observer.observe(slot);
      if (headerRef.current) {
        observer.observe(headerRef.current);
      }
      window.addEventListener('resize', computeFit);
      return () => {
        observer.disconnect();
        window.removeEventListener('resize', computeFit);
      };
    }, [activeAspectRatio, isFullscreen, isSingleShare]);

  const confirmedTrackIdRef = useRef<string | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !stream) {
      confirmedTrackIdRef.current = null;
      setHasFrames(false);
      setVideoRatio(null);
      if (el) el.srcObject = null;
      return;
    }

    const nextTrackId = stream.getVideoTracks()[0]?.id ?? null;
    const currentStream =
      el.srcObject instanceof MediaStream ? el.srcObject : null;
    const currentTrackId = currentStream?.getVideoTracks()[0]?.id ?? null;
    const sameTrack = Boolean(nextTrackId && currentTrackId === nextTrackId);

    if (!sameTrack) {
      confirmedTrackIdRef.current = null;
      setHasFrames(false);
      el.muted = true;
      el.playsInline = true;
      el.srcObject = stream;
    }

    let frameCheckTimer: number | null = null;
    const stopFrameCheck = () => {
      if (frameCheckTimer !== null) {
        window.clearInterval(frameCheckTimer);
        frameCheckTimer = null;
      }
    };

    const checkFrames = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        updateVideoRatio(el.videoWidth, el.videoHeight);
        setHasFrames(true);
        if (peerUid && nextTrackId && confirmedTrackIdRef.current !== nextTrackId) {
          confirmedTrackIdRef.current = nextTrackId;
          onP2pVideoLive?.(peerUid);
        }
        stopFrameCheck();
      }
    };

    const tryPlay = () => {
      if (el.paused) {
        void el.play().catch(() => undefined);
      }
      checkFrames();
    };
    tryPlay();

    const tracks = stream.getVideoTracks();
    const handleUnmute = () => {
      tryPlay();
    };
    tracks.forEach((t) => t.addEventListener('unmute', handleUnmute));
    el.addEventListener('loadedmetadata', tryPlay);
    el.addEventListener('loadeddata', tryPlay);
    el.addEventListener('canplay', tryPlay);
    el.addEventListener('playing', tryPlay);

    if (el.videoWidth <= 0 || el.videoHeight <= 0) {
      frameCheckTimer = window.setInterval(() => {
        checkFrames();
      }, 300);
    }

    return () => {
      stopFrameCheck();
      tracks.forEach((t) => t.removeEventListener('unmute', handleUnmute));
      el.removeEventListener('loadedmetadata', tryPlay);
      el.removeEventListener('loadeddata', tryPlay);
      el.removeEventListener('canplay', tryPlay);
      el.removeEventListener('playing', tryPlay);
    };
  }, [stream, peerUid, onP2pVideoLive]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // In-app fallback if iframe prevents Fullscreen API
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <div
      ref={slotRef}
      className={
        isFullscreen
          ? 'contents'
          : `flex w-full items-center justify-center ${
              isSingleShare ? 'min-h-0 flex-1' : ''
            }`
      }
    >
      <div
        ref={containerRef}
        style={
          isFullscreen || !fittedSize
            ? undefined
            : { width: `${fittedSize.width + 4}px` }
        }
        className={`relative flex flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[4px_4px_0px_#11131C] transition-[border-radius,box-shadow] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] ${
          isFullscreen
            ? 'fixed inset-0 z-50 h-[100dvh] w-full rounded-none border-0'
            : 'max-w-full shrink-0'
        }`}
      >
        {/* Top Video Header Bar */}
        <div
          ref={headerRef}
          className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#4B55F6] px-3.5 py-2 text-xs font-extrabold text-white dark:border-[#323958]"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="truncate">{title}</span>
            <StreamQualityBadge stats={qualityStats} />
            <StreamViewersBadge
              viewers={viewers}
              align="left"
              onInspectMember={onInspectMember}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onStopWatching && (
              <button
                type="button"
                onClick={onStopWatching}
                aria-label="Don't Watch Stream"
                title="Don't Watch Stream"
                className="flex h-7 items-center gap-1.5 rounded-lg border border-[#11131C] bg-[#F43F5E] px-2.5 text-[11px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] transition-colors hover:bg-[#E11D48]"
              >
                <EyeOff className="h-3.5 w-3.5" />
                <span>Don&apos;t Watch Stream</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="flex h-7 items-center gap-1.5 rounded-lg border border-[#11131C] bg-white/20 px-2.5 text-[11px] font-bold text-white shadow-[1px_1px_0px_#11131C] transition-colors hover:bg-white hover:text-[#11131C]"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Screen Share Video Stream */}
        <div
          style={
            isFullscreen
              ? undefined
              : fittedSize
                ? { height: `${fittedSize.height}px` }
                : { aspectRatio: String(activeAspectRatio) }
          }
          className={`relative w-full bg-black ${
            isFullscreen ? 'min-h-0 flex-1' : ''
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            onLoadedData={() => {
              if (
                videoRef.current &&
                videoRef.current.videoWidth > 0 &&
                videoRef.current.videoHeight > 0
              ) {
                updateVideoRatio(
                  videoRef.current.videoWidth,
                  videoRef.current.videoHeight
                );
                setHasFrames(true);
              }
            }}
            onResize={() => {
              if (
                videoRef.current &&
                videoRef.current.videoWidth > 0 &&
                videoRef.current.videoHeight > 0
              ) {
                updateVideoRatio(
                  videoRef.current.videoWidth,
                  videoRef.current.videoHeight
                );
                setHasFrames(true);
              }
            }}
            className={`absolute inset-0 h-full w-full object-contain ${
              !hasFrames && (hasRelayImg || Boolean(relayFrameUrl))
                ? 'opacity-0'
                : 'opacity-100'
            }`}
          />
          <RelayFrameCanvas
            peerUid={peerUid}
            relayFrameUrl={relayFrameUrl}
            subscribeRelayFrame={subscribeRelayFrame}
            onHasFrameChange={setHasRelayImg}
            onFrameSizeChange={handleRelayFrameSizeChange}
            ariaLabel={title}
            className={`absolute inset-0 h-full w-full object-contain ${
              !hasFrames && (hasRelayImg || Boolean(relayFrameUrl))
                ? 'opacity-100'
                : 'pointer-events-none opacity-0'
            }`}
          />
          {!hasFrames && !hasRelayImg && !relayFrameUrl && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0D14]/90 px-4 text-center text-xs font-bold text-[#B8C1E6]">
              <MonitorUp className="h-7 w-7 animate-pulse text-[#8B95FF]" />
              <span>Connecting to video stream...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
ScreenShareVideoCard.displayName = 'ScreenShareVideoCard';

export const VoiceRoomView: React.FC<VoiceRoomViewProps> = ({
  serverName,
  channelName,
  connectedMembers,
  selfUid,
  selfSpeaking,
  speakingUids = {},
  isMuted,
  isDeafened,
  isSharingScreen,
  screenStream,
  remoteScreenShares = [],
  onRequestWatchStream,
  subscribeRelayFrame,
  subscribeRelayStats,
  getVideoStats,
  onP2pVideoLive,
  selfStreamViewers = [],
  micError,
  onRetryMic,
  audioPlaybackBlocked = false,
  onEnableAudio,
  voiceDiagnostics = null,
  onToggleMute,
  onToggleDeafen,
  onToggleScreenShare,
  onDisconnect,
  onOpenMobileSidebar,
  isChatOpen,
  onToggleChat,
  isMembersOpen,
  onToggleMembers,
  onInspectMember,
  inputMode = 'voice_activity',
  pttKeyLabel = 'V',
  isPttActive = false,
  onOpenKeybindSettings,
  isChillingChannel = false,
  musicKind = null,
  speakRestrictedReason = null,
  lofiState,
  onResumeLofi,
  onChangeLofiVolume,
  summonedBot = null,
  onDismissSummonedBot,
  onContextMenuMember,
  disabledStreamUids = {},
  onSetStreamDisabled,
  onPlaySoundboardPad,
  onStopSoundboard,
  soundboardVolume = 80,
  onChangeSoundboardVolume,
  soundboardMutedAll = false,
  onToggleSoundboardMuteAll,
  soundboardRestrictedReason = null,
  soundboardActiveByUid = {},
  soundboardMutedUids = {},
  serverSoundboardMutedUids = {},
}) => {
  const [showMemberTilesWhileSharing, setShowMemberTilesWhileSharing] =
    useState(false);
  const [showVoiceChanger, setShowVoiceChanger] = useState(false);
  const [showDjDeck, setShowDjDeck] = useState(false);
  const [watchGridMode, setWatchGridMode] = useState(false);
  const [reactionBursts, setReactionBursts] = useState<VideoReactionBurst[]>([]);
  const [fxTick, setFxTick] = useState(0);

  useEffect(() => subscribeHangoutStore(() => setFxTick((n) => n + 1)), []);

  const triggerVideoBurst = (preset: { label: string; isWord: boolean; bg?: string }) => {
    const id = `burst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const burst: VideoReactionBurst = {
      id,
      label: preset.label,
      isWord: preset.isWord,
      bg: preset.bg,
      leftPct: 16 + Math.round(Math.random() * 68),
    };
    setReactionBursts((prev) => [...prev.slice(-14), burst]);
    window.setTimeout(() => {
      setReactionBursts((prev) => prev.filter((b) => b.id !== id));
    }, 2350);
  };
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [copiedDiagnostics, setCopiedDiagnostics] = useState(false);
  const [hiddenStreamUids, setHiddenStreamUids] = useState<string[]>([]);
  const [openDockMenu, setOpenDockMenu] = useState<
    'mic' | 'more' | 'soundboard' | null
  >(null);
  const [showAudioModal, setShowAudioModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [, setCommunityTick] = useState(0);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const isRestrictedMute = isChillingChannel || Boolean(speakRestrictedReason);

  useEffect(() => subscribeCommunityStore(() => setCommunityTick((n) => n + 1)), []);
  const roomStatusKey = `${serverName}::${channelName}`;
  const activeRoomStatus = getVoiceChannelStatus(serverName, channelName);
  void roomStatusKey;

  useEffect(() => {
    if (!openDockMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setOpenDockMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDockMenu(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDockMenu]);

  // Clear hidden flags automatically if a remote streamer stops sharing so a future stream opens cleanly
  useEffect(() => {
    const activeStreamers = new Set<string>();
    remoteScreenShares.forEach((s) => activeStreamers.add(s.uid));
    connectedMembers.forEach((m) => {
      if (m.uid !== selfUid && m.isSharingScreen) {
        activeStreamers.add(m.uid);
      }
    });
    setHiddenStreamUids((prev) => {
      const next = prev.filter((uid) => activeStreamers.has(uid));
      return next.length === prev.length ? prev : next;
    });
  }, [remoteScreenShares, connectedMembers, selfUid]);

  const hiddenSet = new Set(hiddenStreamUids);
  const isStreamBlockedForUid = (uid: string) =>
    hiddenSet.has(uid) || Boolean(disabledStreamUids[uid]);
  const visibleRemoteShares = isChillingChannel
    ? []
    : remoteScreenShares.filter((share) => !isStreamBlockedForUid(share.uid));
  const hasVisibleScreenShare =
    !isChillingChannel &&
    ((isSharingScreen && Boolean(screenStream)) || visibleRemoteShares.length > 0);

  const handleHideStream = (uid: string) => {
    setHiddenStreamUids((prev) => (prev.includes(uid) ? prev : [...prev, uid]));
    onSetStreamDisabled?.(uid, true);
  };

  const handleWatchStream = (uid: string) => {
    setHiddenStreamUids((prev) => prev.filter((id) => id !== uid));
    onSetStreamDisabled?.(uid, false);
    onRequestWatchStream?.(uid);
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] dark:bg-[#1D2235]">
      {/* Voice Channel Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#1A1F30] sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation"
            className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          {isChillingChannel ? (
            <Music className="h-4 w-4 shrink-0 text-[#4B55F6] dark:text-[#48E58B]" />
          ) : (
            <Volume2 className="h-4 w-4 shrink-0 text-[#11131C] dark:text-[#8B95FF]" />
          )}
          <h1 className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
            {channelName}
          </h1>
          <span className="hidden text-xs font-semibold text-[#3B4260] dark:text-[#8E98C2] sm:inline">
            · {serverName}
          </span>
          {isChillingChannel ? (
            <span className="hidden items-center gap-1 rounded-md border border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E] sm:inline-flex">
              <Lock className="h-2.5 w-2.5" />
              24/7 MUSIC
            </span>
          ) : speakRestrictedReason ? (
            <span className="hidden items-center gap-1 rounded-md border border-[#11131C] bg-[#FDE047] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#11131C] dark:border-[#07090E] sm:inline-flex">
              <Lock className="h-2.5 w-2.5" />
              LISTEN-ONLY
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasVisibleScreenShare && (
            <button
              type="button"
              onClick={() => setShowMemberTilesWhileSharing((prev) => !prev)}
              aria-label={
                showMemberTilesWhileSharing ? 'Hide Member Tiles' : 'Show Member Tiles'
              }
              title={
                showMemberTilesWhileSharing ? 'Hide Member Tiles' : 'Show Member Tiles'
              }
              className={`ink-btn flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold ${
                showMemberTilesWhileSharing
                  ? 'bg-[#4B55F6] text-white'
                  : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {showMemberTilesWhileSharing ? 'Hide Tiles' : 'Show Tiles'}
              </span>
            </button>
          )}

          {voiceDiagnostics && (
            <button
              type="button"
              onClick={() => setShowDiagnostics((prev) => !prev)}
              aria-label="Toggle voice diagnostics"
              aria-pressed={showDiagnostics}
              title="Voice connection diagnostics"
              className={`ink-btn flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold ${
                showDiagnostics
                  ? 'bg-[#4B55F6] text-white'
                  : voiceDiagnostics.signaling === 'error' ||
                    voiceDiagnostics.turn === 'error' ||
                    voiceDiagnostics.turn === 'unconfigured'
                  ? 'bg-[#FEF3C7] text-[#78350F] dark:bg-[#362912] dark:text-[#FCD34D]'
                  : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Net</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleChat}
            aria-pressed={isChatOpen}
            className={`ink-btn flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold ${
              isChatOpen
                ? 'bg-[#4B55F6] text-white'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Show Chat</span>
          </button>

          <button
            type="button"
            onClick={() => setShowStatusModal(true)}
            title="Set voice channel status"
            className="ink-btn flex h-8 items-center gap-1 rounded-lg bg-[#ECEEFF] px-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <SmilePlus className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
            <span className="hidden md:inline">Status</span>
          </button>

          <button
            type="button"
            onClick={() => setWatchGridMode((v) => !v)}
            title="Toggle Multi-Camera Watch Grid (PiP side-by-side)"
            aria-pressed={watchGridMode}
            className={`ink-btn flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold ${
              watchGridMode
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Watch Grid</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVoiceChanger(true)}
            title="Fun Voice Changer Filters"
            className={`ink-btn flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold ${
              (() => {
                void fxTick;
                return getVoiceChangerPrefs().enabled;
              })()
                ? 'bg-[#FF6B9E] text-[#11131C]'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Voice FX</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDjDeck(true)}
            title="Live DJ Cue Deck (preview next track in headphones)"
            className="ink-btn flex h-8 items-center gap-1 rounded-lg bg-[#FDE047] px-2 text-xs font-bold text-[#11131C]"
          >
            <Disc3 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">DJ Cue</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAudioModal(true)}
            title="Audio processing, mic loopback & user volumes"
            className="ink-btn flex h-8 items-center gap-1 rounded-lg bg-[#ECEEFF] px-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <Sliders className="h-3.5 w-3.5 text-[#48E58B]" />
            <span className="hidden md:inline">Audio</span>
          </button>

          <HeaderNotificationBell />

          <button
            type="button"
            onClick={onToggleMembers}
            aria-label="Toggle members list"
            aria-pressed={isMembersOpen}
            className={`ink-btn flex h-8 w-8 items-center justify-center rounded-lg ${
              isMembersOpen
                ? 'bg-[#4B55F6] text-white'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Voice Call Grid + Live Screen Share */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-5">
        {activeRoomStatus && (
          <button
            type="button"
            onClick={() => setShowStatusModal(true)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#EEF0FF] px-3.5 py-2 text-left shadow-[2px_2px_0_#11131C] transition hover:bg-white dark:border-[#353D5E] dark:bg-[#191E31] dark:hover:bg-[#232A48]"
          >
            <span className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-[#11131C] dark:text-white">
              {activeRoomStatus.emoji && (
                <TwemojiIcon
                  emoji={activeRoomStatus.emoji}
                  className="h-5 w-5 shrink-0"
                />
              )}
              <span className="truncate" dir="auto">
                <TwemojiText
                  text={activeRoomStatus.text}
                  linkify={false}
                  emojiClassName="inline-block h-[16px] w-[16px] align-[-3px] mx-[1px]"
                  customEmojiClassName="inline-block h-[18px] w-[18px] align-[-4px] mx-[1px]"
                />
              </span>
            </span>
            <span className="text-[10px] font-bold text-[#64748B]">Edit</span>
          </button>
        )}

        {showDiagnostics && voiceDiagnostics && (
          <div className="ink-card rounded-xl bg-white p-3 font-mono text-[11px] text-[#11131C] dark:bg-[#191E30] dark:text-[#E5EAFF]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide">
                <Activity className="h-3.5 w-3.5 text-[#4B55F6]" />
                <span>Voice Diagnostics</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const lines = [
                    `Room: ${serverName} / ${channelName}`,
                    `Signaling: ${voiceDiagnostics.signaling} (${voiceDiagnostics.transport})${voiceDiagnostics.signalingError ? ` err=${voiceDiagnostics.signalingError}` : ''}`,
                    `TURN: ${voiceDiagnostics.turn}${voiceDiagnostics.turnDetail ? ` (${voiceDiagnostics.turnDetail})` : ''}`,
                    `AudioCtx: ${voiceDiagnostics.audioCtx} | wsTx:${voiceDiagnostics.wsTx}`,
                    `Mic: ${micError ? `error (${micError})` : voiceDiagnostics.micAttached ? (voiceDiagnostics.micEnabled ? 'live' : 'muted') : 'missing'}`,
                    `Peers: ${voiceDiagnostics.peerCount} active / ${voiceDiagnostics.discoveredPeers} discovered`,
                    ...voiceDiagnostics.peers.map(
                      (p) =>
                        `  ${p.uid.slice(0, 8)} mode=${p.mode} pc=${p.pcState} ice=${p.iceState} sig=${p.sigState} cand=${p.candidateType} lCand=${p.localCands} rCand=${p.remoteCands} sdp=${p.sdpRx}/${p.sdpTx} rx=${p.rxBytes}B tx=${p.txBytes}B wsRx=${p.wsRx}${p.rttMs !== null ? ` rtt=${p.rttMs}ms` : ''}${p.sdpErr ? ` err="${p.sdpErr}"` : ''}`
                    ),
                  ];
                  const report = lines.join('\n');
                  if (navigator.clipboard?.writeText) {
                    void navigator.clipboard
                      .writeText(report)
                      .then(() => {
                        setCopiedDiagnostics(true);
                        window.setTimeout(() => setCopiedDiagnostics(false), 1800);
                      })
                      .catch(() => undefined);
                  }
                }}
                className="ink-btn inline-flex items-center gap-1 rounded-md bg-[#ECEEFF] px-2 py-1 text-[10px] font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              >
                {copiedDiagnostics ? (
                  <>
                    <Check className="h-3 w-3 text-[#16A34A]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div className="rounded-lg border border-[#11131C]/20 bg-[#F4F5FF] px-2 py-1 dark:border-[#323958] dark:bg-[#111524]">
                <span className="font-bold opacity-70">Signaling: </span>
                <span className="font-extrabold">{voiceDiagnostics.signaling}</span>
                <span className="opacity-70"> ({voiceDiagnostics.transport})</span>
                {voiceDiagnostics.signalingError && (
                  <div className="break-all text-[10px] text-[#DC2626] dark:text-[#FCA5A5]">
                    {voiceDiagnostics.signalingError}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#11131C]/20 bg-[#F4F5FF] px-2 py-1 dark:border-[#323958] dark:bg-[#111524]">
                <span className="font-bold opacity-70">TURN: </span>
                <span className="font-extrabold">{voiceDiagnostics.turn}</span>
                {voiceDiagnostics.turnDetail && (
                  <div className="break-all text-[10px] opacity-80">
                    {voiceDiagnostics.turnDetail}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#11131C]/20 bg-[#F4F5FF] px-2 py-1 dark:border-[#323958] dark:bg-[#111524]">
                <span className="font-bold opacity-70">AudioCtx: </span>
                <span className="font-extrabold">{voiceDiagnostics.audioCtx}</span>
                <span className="ml-2 opacity-70">wsTx:{voiceDiagnostics.wsTx}</span>
              </div>

              <div className="rounded-lg border border-[#11131C]/20 bg-[#F4F5FF] px-2 py-1 dark:border-[#323958] dark:bg-[#111524]">
                <span className="font-bold opacity-70">Mic: </span>
                <span className="font-extrabold">
                  {micError
                    ? 'error'
                    : voiceDiagnostics.micAttached
                    ? voiceDiagnostics.micEnabled
                      ? 'live'
                      : 'muted'
                    : 'missing'}
                </span>
                {micError && (
                  <div className="break-all text-[10px] text-[#DC2626] dark:text-[#FCA5A5]">
                    {micError}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-2 border-t border-[#11131C]/15 pt-2 dark:border-[#323958]">
              <div className="mb-1 font-bold opacity-70">
                Peers ({voiceDiagnostics.peerCount} active / {voiceDiagnostics.discoveredPeers} seen)
              </div>
              {voiceDiagnostics.peers.length === 0 ? (
                <div className="opacity-60">No peer connections yet.</div>
              ) : (
                <div className="space-y-1">
                  {voiceDiagnostics.peers.map((p) => (
                    <div
                      key={p.uid}
                      className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border border-[#11131C]/15 bg-[#F4F5FF] px-2 py-1 text-[10px] dark:border-[#323958] dark:bg-[#111524]"
                    >
                      <span className="font-extrabold">{p.uid.slice(0, 8)}</span>
                      <span className="rounded bg-[#4B55F6]/15 px-1 font-bold text-[#4B55F6] dark:text-[#A5B4FC]">
                        {p.mode}
                      </span>
                      <span>pc:{p.pcState}</span>
                      <span>ice:{p.iceState}</span>
                      <span>sig:{p.sigState}</span>
                      <span>cand:{p.candidateType}</span>
                      <span>lCand:{p.localCands}</span>
                      <span>rCand:{p.remoteCands}</span>
                      <span>sdp:{p.sdpRx}/{p.sdpTx}</span>
                      <span>rx:{p.rxBytes}B</span>
                      <span>tx:{p.txBytes}B</span>
                      <span>wsRx:{p.wsRx}</span>
                      {p.rttMs !== null && <span>rtt:{p.rttMs}ms</span>}
                      {p.sdpErr && (
                        <span className="w-full break-all text-[#DC2626] dark:text-[#FCA5A5]">
                          err:{p.sdpErr}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {audioPlaybackBlocked && onEnableAudio && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#78350F] shadow-[2px_2px_0px_#11131C] dark:border-[#6B501B] dark:bg-[#362912] dark:text-[#FCD34D] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Your browser paused incoming voice audio. Click to hear other members.</span>
            </div>
            <button
              type="button"
              onClick={onEnableAudio}
              className="ink-btn rounded-lg bg-[#48E58B] px-3 py-1 text-xs font-extrabold text-[#11131C]"
            >
              Enable Sound
            </button>
          </div>
        )}

        {(isChillingChannel || Boolean(summonedBot)) &&
          lofiState?.isBlocked &&
          onResumeLofi && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#78350F] shadow-[2px_2px_0px_#11131C] dark:border-[#6B501B] dark:bg-[#362912] dark:text-[#FCD34D] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Your browser paused music bot audio. Click to start listening.</span>
            </div>
            <button
              type="button"
              onClick={onResumeLofi}
              className="ink-btn rounded-lg bg-[#48E58B] px-3 py-1 text-xs font-extrabold text-[#11131C]"
            >
              Start Bot Audio
            </button>
          </div>
        )}

        {summonedBot && !isChillingChannel && (
          <div
            onContextMenu={(e) => {
              if (!onContextMenuMember) return;
              e.preventDefault();
              e.stopPropagation();
              onContextMenuMember(summonedBot.member, e);
            }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#11131C] bg-gradient-to-r from-[#ECEEFF] via-[#E0E7FF] to-[#D1FAE5]/70 px-4 py-3 shadow-[3px_3px_0px_#11131C] dark:border-[#4B55F6] dark:from-[#242A42] dark:via-[#1F253E] dark:to-[#132A24] dark:shadow-[3px_3px_0px_#06070C]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative h-11 w-11 shrink-0">
                <img
                  src={summonedBot.member.avatar}
                  alt={summonedBot.member.displayName}
                  className="h-full w-full rounded-full border-2 border-[#11131C] bg-white object-cover ring-2 ring-[#48E58B]/60 dark:border-[#07090E]"
                />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#11131C] bg-[#48E58B] text-[#11131C]">
                  <Music className="h-2.5 w-2.5" />
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {summonedBot.member.displayName}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded border border-[#11131C] bg-[#4B55F6] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-white dark:border-[#07090E]">
                    <Bot className="h-2.5 w-2.5" />
                    BOT
                  </span>
                  <span className="rounded border border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#11131C] dark:border-[#07090E]">
                    {summonedBot.kind}
                  </span>
                </div>
                <p className="truncate text-[11px] font-semibold text-[#3B4260] dark:text-[#CBD3F2]">
                  {lofiState?.trackTitle || summonedBot.member.customStatus}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {lofiState && onChangeLofiVolume && (
                <label className="flex items-center gap-2 rounded-xl border-[1.5px] border-[#11131C]/25 bg-white/85 px-2.5 py-1 text-[11px] font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]">
                  <Volume2 className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#48E58B]" />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={lofiState.volume}
                    onChange={(e) => onChangeLofiVolume(Number(e.target.value))}
                    aria-label="Music bot volume"
                    className="h-1.5 w-20 accent-[#4B55F6]"
                  />
                </label>
              )}

              {onDismissSummonedBot && (
                <button
                  type="button"
                  onClick={onDismissSummonedBot}
                  className="ink-btn inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-3 text-xs font-extrabold text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Leave</span>
                </button>
              )}
            </div>
          </div>
        )}

        {speakRestrictedReason && !isChillingChannel && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#78350F] shadow-[2px_2px_0px_#11131C] dark:border-[#6B501B] dark:bg-[#362912] dark:text-[#FCD34D] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" />
              <span>Listen-only channel — {speakRestrictedReason}</span>
            </div>
          </div>
        )}

        {micError && !isRestrictedMute && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-4 py-2.5 text-xs font-bold text-[#9F1239] shadow-[2px_2px_0px_#11131C] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{micError}</span>
            </div>
            {onRetryMic && (
              <button
                type="button"
                onClick={onRetryMic}
                className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              >
                Retry Mic
              </button>
            )}
          </div>
        )}

        {/* Live Screen Shares + Multi-Camera Watch Grid (PiP Side-by-Side) + Reaction Bursts */}
        {hasVisibleScreenShare && (() => {
          const totalVisibleShares =
            (isSharingScreen && screenStream ? 1 : 0) + visibleRemoteShares.length;
          const isSingleShare =
            totalVisibleShares === 1 && !showMemberTilesWhileSharing;
          return (
            <div
              className={`flex flex-col gap-2 ${
                isSingleShare ? 'min-h-0 flex-1' : ''
              }`}
            >
              <div
                className={`${isSingleShare ? 'min-h-0 flex-1' : ''} ${
                  watchGridMode
                    ? 'grid grid-cols-1 gap-3 lg:grid-cols-[1fr_240px]'
                    : 'flex flex-col gap-3'
                }`}
              >
                <div
                  className={`relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl ${
                    isSingleShare ? 'min-h-0 flex-1 w-full' : ''
                  }`}
                >
                  {isSharingScreen && screenStream && (
                    <ScreenShareVideoCard
                      title="You are sharing your screen"
                      stream={screenStream}
                      viewers={selfStreamViewers}
                      onInspectMember={onInspectMember}
                      isSingleShare={isSingleShare}
                    />
                  )}

                  {visibleRemoteShares.map((share) => (
                    <ScreenShareVideoCard
                      key={share.uid}
                      peerUid={share.uid}
                      title={`${share.displayName}'s Screen`}
                      stream={share.stream}
                      relayFrameUrl={share.relayFrameUrl}
                      subscribeRelayFrame={subscribeRelayFrame}
                      subscribeRelayStats={subscribeRelayStats}
                      getVideoStats={getVideoStats}
                      onP2pVideoLive={onP2pVideoLive}
                      viewers={share.viewers ?? []}
                      onInspectMember={onInspectMember}
                      onStopWatching={() => handleHideStream(share.uid)}
                      isSingleShare={isSingleShare}
                    />
                  ))}

                  <VideoReactionBurstsLayer bursts={reactionBursts} />
                </div>

              {watchGridMode && (
                <aside className="flex flex-row gap-2 overflow-x-auto lg:flex-col lg:overflow-y-auto">
                  {connectedMembers.slice(0, 6).map((m) => {
                    const isSelf = m.uid === selfUid;
                    const speaking = isSelf ? selfSpeaking : Boolean(speakingUids[m.uid]);
                    return (
                      <button
                        key={m.uid}
                        type="button"
                        onClick={() => onInspectMember?.(m)}
                        className={`flex min-w-[130px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[#11131C] bg-white p-3 shadow-[2px_2px_0_#11131C] dark:border-[#353D5E] dark:bg-[#191E31] ${
                          speaking ? 'ring-2 ring-[#48E58B]' : ''
                        }`}
                      >
                        <DecoratedAvatar
                          src={m.avatar}
                          alt={m.displayName}
                          decorationId={m.isBot ? null : m.avatarDecoration}
                          sizeClass="h-12 w-12"
                          isSpeaking={speaking}
                          imgClassName="border-2 border-[#11131C] bg-white"
                        />
                        <span className="max-w-full truncate text-xs font-extrabold text-[#11131C] dark:text-white">
                          {m.displayName}
                        </span>
                      </button>
                    );
                  })}
                </aside>
              )}
              </div>
            </div>
          );
        })()}

        {!hasVisibleScreenShare && reactionBursts.length > 0 && (
          <div className="pointer-events-none fixed inset-0 z-40">
            <VideoReactionBurstsLayer bursts={reactionBursts} />
          </div>
        )}

        {/* Compact Speaker Badges bar while screen sharing so users see who is talking (and can Watch hidden streams) without hiding the main screen */}
        {hasVisibleScreenShare && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 px-1">
            {connectedMembers.map((member) => {
              const isSelf = member.uid === selfUid;
              const isSoundboardActive =
                !member.isBot && Boolean(soundboardActiveByUid[member.uid]);
              const speaking =
                ((isSelf ? selfSpeaking : Boolean(speakingUids[member.uid])) &&
                  !member.isMuted &&
                  !member.isDeafened) ||
                isSoundboardActive;
              const hasRemoteStream = remoteScreenShares.some(
                (s) => s.uid === member.uid
              );
              const isLiveOther = !isSelf && (member.isSharingScreen || hasRemoteStream);
              const isMemberLive = isSelf
                ? isSharingScreen
                : member.isSharingScreen || hasRemoteStream;
              const isHiddenLive = isLiveOther && isStreamBlockedForUid(member.uid);

              return (
                <div
                  key={member.uid}
                  onContextMenu={(e) => {
                    if (member.isBot || !onContextMenuMember) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onContextMenuMember(member, e);
                  }}
                  className={`vosk-voice-tile-in inline-flex items-center gap-2 rounded-full border-[1.5px] px-2.5 py-1 text-xs font-bold shadow-[1.5px_1.5px_0px_#11131C] transition-all dark:shadow-[1.5px_1.5px_0px_#06070C] ${
                    speaking
                      ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] ring-2 ring-[#11131C] dark:border-[#07090E] dark:ring-[#48E58B]'
                      : 'border-[#11131C] bg-[#ECEEFF] text-[#2F354D] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                  }`}
                >
                  <DecoratedAvatar
                    src={member.avatar}
                    alt={member.displayName}
                    decorationId={member.isBot ? null : member.avatarDecoration}
                    sizeClass="h-4 w-4"
                    isSpeaking={speaking}
                    imgClassName="border border-[#11131C] dark:border-[#07090E]"
                  />
                  <span className="max-w-[120px] truncate">
                    {member.displayName}
                    {isSelf ? ' (You)' : ''}
                  </span>
                  <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
                  {isMemberLive && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[9px] font-extrabold leading-none text-white dark:border-[#07090E]">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      LIVE
                    </span>
                  )}
                  {member.isMuted && <MicOff className="h-3 w-3 text-[#F43F5E]" />}
                  {isHiddenLive && (
                    <button
                      type="button"
                      onClick={() => handleWatchStream(member.uid)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#11131C] bg-[#48E58B] px-2 py-0.5 text-[10px] font-extrabold text-[#11131C] hover:bg-[#34D87B]"
                    >
                      <Eye className="h-2.5 w-2.5" />
                      <span>Watch Stream</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {hasVisibleScreenShare && (
          <div className="flex shrink-0 justify-center pt-0.5">
            <VideoReactionBar onBurst={triggerVideoBurst} />
          </div>
        )}

        {/* 24/7 Music Bot Stages (Ambient Loop Video Scenes for Lofi, Hip-Hop, Rock & Pop) */}
        {isChillingChannel && !hasVisibleScreenShare && (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            {musicKind === 'pop' ? (
              <LofiChillScene
                videoSrc="/assets/aistudio/animate_this_now_5db53223_f0d7d267_1738901d.mp4"
                ariaLabel="Pop 24/7 ambient loop"
              />
            ) : musicKind === 'hiphop' ? (
              <LofiChillScene
                videoSrc="/assets/aistudio/___________________hip_8e566824_380bd47d.mp4"
                ariaLabel="Hip Hop 24/7 ambient loop"
              />
            ) : musicKind === 'rock' ? (
              <LofiChillScene
                videoSrc="/assets/aistudio/animate_this_now_5db53223_47c74014_3128354d.mp4"
                ariaLabel="Rock 24/7 ambient loop"
              />
            ) : musicKind === 'metal' ? (
              <LofiChillScene
                videoSrc="/assets/aistudio/animate_this_now_5db53223_47c74014_3128354d.mp4"
                ariaLabel="Metal 24/7 ambient loop"
              />
            ) : (
              <LofiChillScene />
            )}

            {connectedMembers.some((m) => !m.isBot) && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF]/90 px-3 py-2 dark:border-[#323958] dark:bg-[#1E2336]">
                <span className="font-mono text-[10px] font-extrabold tracking-wide text-[#4B5270] uppercase dark:text-[#8E98C2]">
                  Listening Together
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {connectedMembers
                    .filter((m) => !m.isBot)
                    .map((member) => {
                      const isSelf = member.uid === selfUid;
                      return (
                        <button
                          key={member.uid}
                          type="button"
                          onClick={() => onInspectMember?.(member)}
                          onContextMenu={(e) => {
                            if (!onContextMenuMember) return;
                            e.preventDefault();
                            e.stopPropagation();
                            onContextMenuMember(member, e);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C] bg-white px-2 py-1 text-xs font-bold text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3554]"
                        >
                          <DecoratedAvatar
                            src={member.avatar}
                            alt={member.displayName}
                            decorationId={member.avatarDecoration}
                            sizeClass="h-4 w-4"
                            imgClassName="border border-[#11131C] dark:border-[#07090E]"
                          />
                          <span className="max-w-[110px] truncate">
                            {member.displayName}
                            {isSelf ? ' (You)' : ''}
                          </span>
                          <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
                          {!member.isBot && (
                            <VoskPlusBadge tier={member.voskPlusTier} size="xs" />
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Big Member Avatar Grid: Used for regular voice rooms or when screen share tile view is toggled */}
        {(!isChillingChannel || hasVisibleScreenShare) &&
          (!hasVisibleScreenShare || showMemberTilesWhileSharing) && (
          <div className="grid flex-1 auto-rows-max grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {connectedMembers
              .filter((m) => !m.isBot)
              .map((member) => {
              const isSelf = member.uid === selfUid;
              const isSoundboardActive =
                !member.isBot && Boolean(soundboardActiveByUid[member.uid]);
              const speaking =
                ((isSelf ? selfSpeaking : Boolean(speakingUids[member.uid])) &&
                  !member.isMuted &&
                  !member.isDeafened &&
                  !isRestrictedMute) ||
                (isSoundboardActive && !isRestrictedMute);
              const memberMuted = member.isMuted || isRestrictedMute;
              const hasRemoteStream = remoteScreenShares.some(
                (s) => s.uid === member.uid
              );
              const isLiveOther =
                !isSelf && (member.isSharingScreen || hasRemoteStream);
              const isMemberLive = isSelf
                ? isSharingScreen
                : member.isSharingScreen || hasRemoteStream;

              return (
                <div
                  key={member.uid}
                  role="button"
                  tabIndex={0}
                  onClick={() => onInspectMember?.(member)}
                  onContextMenu={(e) => {
                    if (!onContextMenuMember) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onContextMenuMember(member, e);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onInspectMember?.(member);
                    }
                  }}
                  className={`vosk-voice-tile-in relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] transition-all hover:-translate-y-0.5 hover:bg-[#F5F6FF] hover:ring-2 hover:ring-[#4B55F6]/45 dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] dark:hover:bg-[#2B3350] ${
                    speaking ? 'ring-4 ring-[#48E58B]' : ''
                  }`}
                >
                  {isMemberLive && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] dark:border-[#07090E]">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      LIVE
                    </span>
                  )}

                  {soundboardActiveByUid[member.uid] && (
                    <span className="absolute left-3 top-3 inline-flex max-w-[140px] items-center gap-1 rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-2 py-0.5 text-[10px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E]">
                      <span className="shrink-0">
                        {soundboardActiveByUid[member.uid].padEmoji}
                      </span>
                      <span className="truncate">
                        {soundboardActiveByUid[member.uid].padName}
                      </span>
                    </span>
                  )}

                  {!soundboardActiveByUid[member.uid] &&
                    (Boolean(soundboardMutedUids[member.uid]) ||
                      Boolean(serverSoundboardMutedUids[member.uid])) && (
                      <span
                        title={
                          serverSoundboardMutedUids[member.uid]
                            ? 'Soundboard muted by moderator'
                            : 'Soundboard muted by you'
                        }
                        className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-[#11131C] bg-[#FFE4E8] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]"
                      >
                        <BellOff className="h-2.5 w-2.5" />
                        <span>SB MUTED</span>
                      </span>
                    )}

                  <div className="relative">
                    <DecoratedAvatar
                      src={member.avatar}
                      alt={member.displayName}
                      decorationId={member.avatarDecoration}
                      sizeClass="h-20 w-20"
                      isSpeaking={speaking}
                      imgClassName={`border-2 border-[#11131C] bg-white dark:border-[#07090E] ${
                        speaking ? 'ring-4 ring-[#48E58B]' : ''
                      }`}
                    />
                    {(memberMuted || member.isDeafened) && (
                      <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#F43F5E] text-white dark:border-[#07090E]">
                        {member.isDeafened ? (
                          <HeadphoneOff className="h-3.5 w-3.5" />
                        ) : (
                          <MicOff className="h-3.5 w-3.5" />
                        )}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex max-w-full items-center justify-center gap-1.5">
                    <p className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {member.displayName}
                      {isSelf ? ' (You)' : ''}
                    </p>
                    <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
                    {!member.isBot && (
                      <VoskPlusBadge tier={member.voskPlusTier} size="xs" />
                    )}
                  </div>
                  <p className="font-mono text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                    @{member.username}
                  </p>

                  {isLiveOther && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleWatchStream(member.uid);
                      }}
                      className="ink-btn mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-3.5 py-1.5 text-xs font-extrabold text-[#11131C]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Watch Stream</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!hasVisibleScreenShare && connectedMembers.length <= 1 && !isChillingChannel && (
          <p className="text-center text-xs font-semibold text-[#3B4260] dark:text-[#8E98C2]">
            You&apos;re in {channelName}. Live voice audio is active — other
            members who join this channel will hear you immediately.
          </p>
        )}
      </div>

      {/* Discord-Style Grouped Cartoon Call Controls Bar */}
      <div
        ref={dockRef}
        className="relative flex shrink-0 flex-col items-center gap-2 border-t-2 border-[#11131C] bg-[#D0D6FF] px-3 py-3 dark:border-[#323958] dark:bg-[#171B2A] sm:px-4"
      >
        {inputMode === 'push_to_talk' && !isRestrictedMute && (
          <button
            type="button"
            onClick={onOpenKeybindSettings}
            className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1 text-[11px] font-extrabold shadow-[1.5px_1.5px_0px_#11131C] transition-colors dark:shadow-[1.5px_1.5px_0px_#06070C] ${
              isPttActive && !isMuted && !isDeafened
                ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] dark:border-[#07090E]'
                : 'border-[#11131C] bg-[#ECEEFF] text-[#11131C] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>
              {isMuted || isDeafened
                ? `Push to Talk muted ([${pttKeyLabel}])`
                : isPttActive
                ? `Transmitting · [${pttKeyLabel}]`
                : `Hold [${pttKeyLabel}] to Talk`}
            </span>
          </button>
        )}

        <div className="relative flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {/* Group 1: Audio Capsule (Mute + dropdown, Deafen) */}
          <div className="relative flex h-12 items-center gap-0.5 rounded-[18px] border-2 border-[#11131C] bg-[#ECEEFF] p-1 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
            <div className="flex items-center">
              <button
                type="button"
                onClick={onToggleMute}
                disabled={isRestrictedMute}
                aria-pressed={isMuted || isRestrictedMute}
                aria-label={
                  isChillingChannel
                    ? 'Auto-Muted in 24/7 Music channel'
                    : speakRestrictedReason
                    ? `Listen-Only: ${speakRestrictedReason}`
                    : isMuted
                    ? 'Unmute microphone'
                    : 'Mute microphone'
                }
                title={
                  isChillingChannel
                    ? 'Listeners are automatically muted in 24/7 Music channels'
                    : speakRestrictedReason
                    ? speakRestrictedReason
                    : isMuted
                    ? 'Unmute'
                    : 'Mute'
                }
                className={`relative flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                  isMuted || isRestrictedMute
                    ? 'border-[1.5px] border-[#11131C] bg-[#F43F5E] text-white shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#E11D48] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                    : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
                } ${isRestrictedMute ? 'cursor-not-allowed opacity-90' : ''}`}
              >
                {isMuted || isRestrictedMute ? (
                  <MicOff className="h-[19px] w-[19px]" />
                ) : (
                  <Mic className="h-[19px] w-[19px]" />
                )}
                {isRestrictedMute && (
                  <Lock className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-[#11131C] p-[1px] text-white" />
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  setOpenDockMenu((prev) => (prev === 'mic' ? null : 'mic'))
                }
                aria-label="Microphone options"
                aria-expanded={openDockMenu === 'mic'}
                title="Voice & Mic Options"
                className={`flex h-9 w-6 items-center justify-center rounded-lg text-[#3B4260] transition-colors hover:bg-[#D8DCFF] hover:text-[#11131C] dark:text-[#AEB7DA] dark:hover:bg-[#313958] dark:hover:text-white ${
                  openDockMenu === 'mic'
                    ? 'bg-[#D8DCFF] text-[#11131C] dark:bg-[#313958] dark:text-white'
                    : ''
                }`}
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    openDockMenu === 'mic' ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            <div className="mx-0.5 h-6 w-[1.5px] rounded-full bg-[#11131C]/15 dark:bg-white/10" />

            <button
              type="button"
              onClick={onToggleDeafen}
              aria-pressed={isDeafened}
              aria-label={isDeafened ? 'Undeafen audio' : 'Deafen audio'}
              title={isDeafened ? 'Undeafen' : 'Deafen'}
              className={`flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                isDeafened
                  ? 'border-[1.5px] border-[#11131C] bg-[#F43F5E] text-white shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#E11D48] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                  : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
              }`}
            >
              {isDeafened ? (
                <HeadphoneOff className="h-[19px] w-[19px]" />
              ) : (
                <Headphones className="h-[19px] w-[19px]" />
              )}
            </button>

            {openDockMenu === 'mic' && (
              <div
                role="menu"
                className="ink-card absolute bottom-[calc(100%+10px)] left-0 z-40 w-60 rounded-2xl bg-[#ECEEFF] p-2 text-xs text-[#11131C] dark:bg-[#1E2336] dark:text-[#F1F4FF]"
              >
                <div className="mb-1.5 rounded-xl border-[1.5px] border-[#11131C]/15 bg-white/70 px-2.5 py-2 dark:border-[#353D5E] dark:bg-[#242A42]">
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-wide text-[#4B5270] dark:text-[#8E98C2]">
                    Input Mode
                  </p>
                  <p className="mt-0.5 font-display text-xs font-extrabold">
                    {inputMode === 'push_to_talk'
                      ? `Push to Talk ([${pttKeyLabel}])`
                      : 'Voice Activity'}
                  </p>
                  {isRestrictedMute && (
                    <p className="mt-1 text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]">
                      {isChillingChannel
                        ? 'Auto-muted in 24/7 Music channels.'
                        : speakRestrictedReason}
                    </p>
                  )}
                </div>

                {micError && !isRestrictedMute && onRetryMic && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onRetryMic();
                      setOpenDockMenu(null);
                    }}
                    className="mb-1 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold text-[#9F1239] transition-colors hover:bg-[#FFE4E8] dark:text-[#FDA4AF] dark:hover:bg-[#3A1924]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Retry Microphone</span>
                  </button>
                )}

                {onOpenKeybindSettings && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenKeybindSettings();
                      setOpenDockMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold transition-colors hover:bg-[#D8DCFF] dark:hover:bg-[#2E3554]"
                  >
                    <Keyboard className="h-4 w-4 shrink-0 text-[#4B55F6] dark:text-[#8B95FF]" />
                    <span>Voice &amp; Keybind Settings</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Group 2: Stage & Tools Capsule (Share Screen, Chat, Members, More) */}
          <div className="relative flex h-12 items-center gap-1 rounded-[18px] border-2 border-[#11131C] bg-[#ECEEFF] p-1 shadow-[3px_3px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
            <button
              type="button"
              onClick={onToggleScreenShare}
              disabled={isChillingChannel}
              aria-pressed={isSharingScreen && !isChillingChannel}
              aria-label={
                isChillingChannel
                  ? 'Screen sharing disabled'
                  : isSharingScreen
                  ? 'Stop sharing screen'
                  : 'Share screen'
              }
              title={
                isChillingChannel
                  ? 'Screen sharing is disabled in 24/7 Music channels'
                  : isSharingScreen
                  ? 'Stop Share'
                  : 'Share Screen'
              }
              className={`relative flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                isChillingChannel
                  ? 'cursor-not-allowed text-[#4B5270]/60 dark:text-[#8E98C2]/50'
                  : isSharingScreen
                  ? 'border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:bg-[#34D87B] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                  : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
              }`}
            >
              <MonitorUp className="h-[19px] w-[19px]" />
              {isChillingChannel && (
                <Lock className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-[#11131C] p-[1px] text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleChat}
              aria-pressed={isChatOpen}
              aria-label={isChatOpen ? 'Hide voice chat' : 'Show voice chat'}
              title={isChatOpen ? 'Hide Chat' : 'Show Chat'}
              className={`flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                isChatOpen
                  ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                  : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
              }`}
            >
              <MessageSquare className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={onToggleMembers}
              aria-pressed={isMembersOpen}
              aria-label={isMembersOpen ? 'Hide members list' : 'Show members list'}
              title={isMembersOpen ? 'Hide Members' : 'Show Members'}
              className={`flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                isMembersOpen
                  ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                  : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
              }`}
            >
              <Users className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenDockMenu((prev) =>
                  prev === 'soundboard' ? null : 'soundboard'
                )
              }
              aria-pressed={openDockMenu === 'soundboard'}
              aria-expanded={openDockMenu === 'soundboard'}
              aria-label="Open Soundboard (1,050+ sounds)"
              title={
                soundboardRestrictedReason
                  ? soundboardRestrictedReason
                  : soundboardMutedAll
                  ? 'Soundboard (Incoming Muted)'
                  : 'Soundboard'
              }
              className={`relative flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                openDockMenu === 'soundboard'
                  ? 'border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                  : soundboardMutedAll || Boolean(soundboardRestrictedReason)
                  ? 'text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]'
                  : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
              }`}
            >
              <AudioLines className="h-[18px] w-[18px]" />
              {(soundboardMutedAll || Boolean(soundboardRestrictedReason)) && (
                <BellOff className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-[#11131C] p-[1px] text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setOpenDockMenu((prev) => (prev === 'more' ? null : 'more'))
              }
              aria-label="More call options"
              aria-expanded={openDockMenu === 'more'}
              title="More Options"
              className={`flex h-9 w-10 items-center justify-center rounded-xl transition-all active:translate-y-[1px] ${
                openDockMenu === 'more'
                  ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]'
                  : 'text-[#11131C] hover:bg-[#D8DCFF] dark:text-[#F1F4FF] dark:hover:bg-[#313958]'
              }`}
            >
              <MoreHorizontal className="h-[19px] w-[19px]" />
            </button>

            {openDockMenu === 'soundboard' && onPlaySoundboardPad && (
              <SoundboardPopover
                onPlayPad={onPlaySoundboardPad}
                onStopAll={() => onStopSoundboard?.()}
                volume={soundboardVolume}
                onChangeVolume={(vol) => onChangeSoundboardVolume?.(vol)}
                soundboardMutedAll={soundboardMutedAll}
                onToggleMuteAll={() => onToggleSoundboardMuteAll?.()}
                restrictedReason={soundboardRestrictedReason}
                onClose={() => setOpenDockMenu(null)}
              />
            )}

            {openDockMenu === 'more' && (
              <div
                role="menu"
                className="ink-card absolute bottom-[calc(100%+10px)] right-0 z-40 w-56 rounded-2xl bg-[#ECEEFF] p-2 text-xs text-[#11131C] dark:bg-[#1E2336] dark:text-[#F1F4FF]"
              >
                {onToggleSoundboardMuteAll && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleSoundboardMuteAll();
                      setOpenDockMenu(null);
                    }}
                    className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold transition-colors ${
                      soundboardMutedAll
                        ? 'text-[#15803D] hover:bg-[#DCFCE7] dark:text-[#48E58B] dark:hover:bg-[#163326]'
                        : 'text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]'
                    }`}
                  >
                    <BellOff className="h-4 w-4 shrink-0" />
                    <span>
                      {soundboardMutedAll
                        ? 'Unmute Soundboard'
                        : 'Mute Soundboard'}
                    </span>
                  </button>
                )}

                {hasVisibleScreenShare && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowMemberTilesWhileSharing((prev) => !prev);
                      setOpenDockMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold transition-colors hover:bg-[#D8DCFF] dark:hover:bg-[#2E3554]"
                  >
                    <Users className="h-4 w-4 shrink-0 text-[#4B55F6] dark:text-[#8B95FF]" />
                    <span>
                      {showMemberTilesWhileSharing
                        ? 'Hide Member Tiles'
                        : 'Show Member Tiles'}
                    </span>
                  </button>
                )}

                {audioPlaybackBlocked && onEnableAudio && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onEnableAudio();
                      setOpenDockMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold text-[#15803D] transition-colors hover:bg-[#DCFCE7] dark:text-[#48E58B] dark:hover:bg-[#163326]"
                  >
                    <Volume2 className="h-4 w-4 shrink-0" />
                    <span>Enable Incoming Audio</span>
                  </button>
                )}

                {micError && !isRestrictedMute && onRetryMic && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onRetryMic();
                      setOpenDockMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold text-[#9F1239] transition-colors hover:bg-[#FFE4E8] dark:text-[#FDA4AF] dark:hover:bg-[#3A1924]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Retry Microphone</span>
                  </button>
                )}

                {onOpenKeybindSettings && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onOpenKeybindSettings();
                      setOpenDockMenu(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-bold transition-colors hover:bg-[#D8DCFF] dark:hover:bg-[#2E3554]"
                  >
                    <Settings className="h-4 w-4 shrink-0 text-[#4B55F6] dark:text-[#8B95FF]" />
                    <span>Voice &amp; Keybind Settings</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Group 3: Standalone Red Disconnect Button */}
          <button
            type="button"
            onClick={onDisconnect}
            aria-label="Disconnect from voice"
            title="Disconnect"
            className="ink-btn flex h-12 w-[68px] items-center justify-center rounded-[18px] bg-[#F43F5E] text-white hover:bg-[#E11D48]"
          >
            <PhoneOff className="h-5 w-5" />
          </button>
        </div>
      </div>

      {showAudioModal && (
        <AudioProcessingModal
          connectedMembers={connectedMembers}
          selfUid={selfUid}
          onClose={() => setShowAudioModal(false)}
        />
      )}

      {showStatusModal && (
        <VoiceStatusEditorModal
          channelName={channelName}
          initialEmoji={activeRoomStatus?.emoji}
          initialText={activeRoomStatus?.text}
          onSave={(emoji, text) => {
            const me = connectedMembers.find((m) => m.uid === selfUid);
            setVoiceChannelStatus(serverName, channelName, {
              emoji,
              text,
              updatedBy: me?.displayName || 'Member',
              updatedAtMs: Date.now(),
            });
          }}
          onClear={() => setVoiceChannelStatus(serverName, channelName, null)}
          onClose={() => setShowStatusModal(false)}
        />
      )}

      {showVoiceChanger && (
        <VoiceChangerModal onClose={() => setShowVoiceChanger(false)} />
      )}

      {showDjDeck && (
        <DjCueDeckModal
          roomName={channelName}
          onClose={() => setShowDjDeck(false)}
        />
      )}
    </div>
  );
};
