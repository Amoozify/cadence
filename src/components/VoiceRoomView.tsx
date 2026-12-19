import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Eye,
  EyeOff,
  Headphones,
  HeadphoneOff,
  Keyboard,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Music,
  PanelRight,
  PhoneOff,
  Users,
  Volume2,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { LofiPlayerState } from '../utils/lofiPlayer';
import { MusicChannelKind } from '../utils/onboardingValidation';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { LofiChillScene } from './LofiChillScene';
import { HubRoleBadge, VoskPlusBadge } from './OwnerBadge';
import { HeaderNotificationBell } from './NotificationCenter';

export interface RemoteScreenShareItem {
  uid: string;
  displayName: string;
  stream: MediaStream | null;
  relayFrameUrl?: string | null;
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
  micError?: string | null;
  onRetryMic?: () => void;
  audioPlaybackBlocked?: boolean;
  onEnableAudio?: () => void;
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
}

const ScreenShareVideoCard: React.FC<{
  title: string;
  stream: MediaStream | null;
  relayFrameUrl?: string | null;
  onStopWatching?: () => void;
}> = React.memo(({ title, stream, relayFrameUrl, onStopWatching }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasFrames, setHasFrames] = useState(false);

  useEffect(() => {
    setHasFrames(false);
    const el = videoRef.current;
    if (!el || !stream) {
      if (el) el.srcObject = null;
      return;
    }

    el.muted = true;
    el.playsInline = true;
    el.srcObject = stream;

    let frameCheckTimer: number | null = null;
    const stopFrameCheck = () => {
      if (frameCheckTimer !== null) {
        window.clearInterval(frameCheckTimer);
        frameCheckTimer = null;
      }
    };

    const checkFrames = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setHasFrames(true);
        stopFrameCheck();
      }
    };

    const tryPlay = () => {
      void el.play().catch(() => undefined);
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
  }, [stream]);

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
      ref={containerRef}
      className={`relative flex flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[4px_4px_0px_#11131C] transition-all dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] ${
        isFullscreen
          ? 'fixed inset-0 z-50 h-[100dvh] w-full rounded-none border-0'
          : 'flex-1 min-h-[300px] w-full'
      }`}
    >
      {/* Top Video Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white dark:border-[#323958]">
        <div className="flex items-center gap-2">
          <span>{title}</span>
          <span className="rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px]">
            LIVE
          </span>
        </div>
        <div className="flex items-center gap-2">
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
      <div className="relative min-h-0 flex-1 bg-black">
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
              setHasFrames(true);
            }
          }}
          onResize={() => {
            if (
              videoRef.current &&
              videoRef.current.videoWidth > 0 &&
              videoRef.current.videoHeight > 0
            ) {
              setHasFrames(true);
            }
          }}
          className={`absolute inset-0 h-full w-full object-contain ${
            !hasFrames && relayFrameUrl ? 'opacity-0' : 'opacity-100'
          }`}
        />
        {!hasFrames && relayFrameUrl && (
          <img
            src={relayFrameUrl}
            alt={title}
            className="absolute inset-0 h-full w-full object-contain"
          />
        )}
        {!hasFrames && !relayFrameUrl && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0D14]/90 px-4 text-center text-xs font-bold text-[#B8C1E6]">
            <MonitorUp className="h-7 w-7 animate-pulse text-[#8B95FF]" />
            <span>Connecting to video stream...</span>
          </div>
        )}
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
  micError,
  onRetryMic,
  audioPlaybackBlocked = false,
  onEnableAudio,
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
}) => {
  const [showMemberTilesWhileSharing, setShowMemberTilesWhileSharing] =
    useState(false);
  const [hiddenStreamUids, setHiddenStreamUids] = useState<string[]>([]);
  const isRestrictedMute = isChillingChannel || Boolean(speakRestrictedReason);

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

        {/* Live Screen Shares (Self & Visible Remote Peers) */}
        {isSharingScreen && screenStream && (
          <ScreenShareVideoCard
            title="You are sharing your screen"
            stream={screenStream}
          />
        )}

        {visibleRemoteShares.map((share) => (
          <ScreenShareVideoCard
            key={share.uid}
            title={`${share.displayName}'s Screen`}
            stream={share.stream}
            relayFrameUrl={share.relayFrameUrl}
            onStopWatching={() => handleHideStream(share.uid)}
          />
        ))}

        {/* Compact Speaker Badges bar while screen sharing so users see who is talking (and can Watch hidden streams) without hiding the main screen */}
        {hasVisibleScreenShare && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 px-1">
            {connectedMembers.map((member) => {
              const isSelf = member.uid === selfUid;
              const speaking =
                (isSelf ? selfSpeaking : Boolean(speakingUids[member.uid])) &&
                !member.isMuted &&
                !member.isDeafened;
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
                  className={`inline-flex items-center gap-2 rounded-full border-[1.5px] px-2.5 py-1 text-xs font-bold shadow-[1.5px_1.5px_0px_#11131C] transition-all dark:shadow-[1.5px_1.5px_0px_#06070C] ${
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
              const speaking =
                (isSelf ? selfSpeaking : Boolean(speakingUids[member.uid])) &&
                !member.isMuted &&
                !member.isDeafened &&
                !isRestrictedMute;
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
                  className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] transition-all hover:-translate-y-0.5 hover:bg-[#F5F6FF] hover:ring-2 hover:ring-[#4B55F6]/45 dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] dark:hover:bg-[#2B3350] ${
                    speaking ? 'ring-4 ring-[#48E58B]' : ''
                  }`}
                >
                  {isMemberLive && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] dark:border-[#07090E]">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                      LIVE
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

      {/* Discord Call Controls Bar */}
      <div className="flex shrink-0 flex-col items-center gap-2 border-t-2 border-[#11131C] bg-[#D0D6FF] px-4 py-3 dark:border-[#323958] dark:bg-[#171B2A]">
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

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onToggleMute}
            disabled={isRestrictedMute}
            aria-pressed={isMuted || isRestrictedMute}
            title={
              isChillingChannel
                ? 'Listeners are automatically muted in 24/7 Music channels'
                : speakRestrictedReason
                ? speakRestrictedReason
                : isMuted
                ? 'Unmute'
                : 'Mute'
            }
            className={`ink-btn flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold ${
              isMuted || isRestrictedMute
                ? 'bg-[#F43F5E] text-white'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            } ${isRestrictedMute ? 'cursor-not-allowed opacity-90' : ''}`}
          >
            {isMuted || isRestrictedMute ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
            <span>
              {isChillingChannel
                ? 'Auto-Muted'
                : speakRestrictedReason
                ? 'Listen-Only'
                : isMuted
                ? 'Unmute'
                : 'Mute'}
            </span>
            {isRestrictedMute && <Lock className="h-3.5 w-3.5 opacity-85" />}
          </button>

          <button
            type="button"
            onClick={onToggleDeafen}
            aria-pressed={isDeafened}
            className={`ink-btn flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold ${
              isDeafened
                ? 'bg-[#F43F5E] text-white'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            {isDeafened ? (
              <HeadphoneOff className="h-4 w-4" />
            ) : (
              <Headphones className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {isDeafened ? 'Undeafen' : 'Deafen'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleScreenShare}
            disabled={isChillingChannel}
            aria-pressed={isSharingScreen && !isChillingChannel}
            title={
              isChillingChannel
                ? 'Screen sharing is disabled in 24/7 Music channels'
                : isSharingScreen
                ? 'Stop Share'
                : 'Share Screen'
            }
            className={`ink-btn flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold ${
              isChillingChannel
                ? 'cursor-not-allowed bg-[#ECEEFF]/60 text-[#4B5270] opacity-75 dark:bg-[#242A42]/60 dark:text-[#8E98C2]'
                : isSharingScreen
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <MonitorUp className="h-4 w-4" />
            <span className="hidden sm:inline">
              {isChillingChannel
                ? 'Share Disabled'
                : isSharingScreen
                ? 'Stop Share'
                : 'Share Screen'}
            </span>
            {isChillingChannel && <Lock className="h-3.5 w-3.5 opacity-85" />}
          </button>

          <button
            type="button"
            onClick={onDisconnect}
            aria-label="Disconnect from voice"
            className="ink-btn flex h-11 items-center gap-2 rounded-full bg-[#F43F5E] px-5 text-xs font-extrabold text-white"
          >
            <PhoneOff className="h-4 w-4" />
            <span>Disconnect</span>
          </button>
        </div>
      </div>
    </div>
  );
};
