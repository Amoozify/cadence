import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Headphones,
  HeadphoneOff,
  Keyboard,
  Lock,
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
  Radio,
  Users,
  Volume2,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { LofiPlayerState } from '../utils/lofiPlayer';
import { MusicChannelKind } from '../utils/onboardingValidation';
import { LofiChillScene } from './LofiChillScene';
import { HubRoleBadge } from './OwnerBadge';

export interface RemoteScreenShareItem {
  uid: string;
  displayName: string;
  stream: MediaStream;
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
}

const ScreenShareVideoCard: React.FC<{
  title: string;
  stream: MediaStream;
  onStopWatching?: () => void;
}> = ({ title, stream, onStopWatching }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => undefined);
    }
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
          ? 'fixed inset-0 z-50 h-screen w-screen rounded-none border-0'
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
          className="absolute inset-0 h-full w-full object-contain"
        />
      </div>
    </div>
  );
};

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
  const visibleRemoteShares = remoteScreenShares.filter(
    (share) => !hiddenSet.has(share.uid)
  );
  const hasVisibleScreenShare =
    (isSharingScreen && Boolean(screenStream)) || visibleRemoteShares.length > 0;

  const handleHideStream = (uid: string) => {
    setHiddenStreamUids((prev) => (prev.includes(uid) ? prev : [...prev, uid]));
  };

  const handleWatchStream = (uid: string) => {
    setHiddenStreamUids((prev) => prev.filter((id) => id !== uid));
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

        {isChillingChannel && lofiState?.isBlocked && onResumeLofi && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#78350F] shadow-[2px_2px_0px_#11131C] dark:border-[#6B501B] dark:bg-[#362912] dark:text-[#FCD34D] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 shrink-0" />
              <span>Your browser paused lofi radio audio. Click to start listening.</span>
            </div>
            <button
              type="button"
              onClick={onResumeLofi}
              className="ink-btn rounded-lg bg-[#48E58B] px-3 py-1 text-xs font-extrabold text-[#11131C]"
            >
              Start Radio Audio
            </button>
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
              const isHiddenLive = isLiveOther && hiddenSet.has(member.uid);

              return (
                <div
                  key={member.uid}
                  className={`inline-flex items-center gap-2 rounded-full border-[1.5px] px-2.5 py-1 text-xs font-bold shadow-[1.5px_1.5px_0px_#11131C] transition-all dark:shadow-[1.5px_1.5px_0px_#06070C] ${
                    speaking
                      ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] ring-2 ring-[#11131C] dark:border-[#07090E] dark:ring-[#48E58B]'
                      : 'border-[#11131C] bg-[#ECEEFF] text-[#2F354D] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                  }`}
                >
                  <img
                    src={member.avatar}
                    alt={member.displayName}
                    className="h-4 w-4 rounded-full border border-[#11131C] object-cover dark:border-[#07090E]"
                  />
                  <span className="max-w-[120px] truncate">
                    {member.displayName}
                    {isSelf ? ' (You)' : ''}
                  </span>
                  <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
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

        {/* 24/7 Music Bot Stages (Lofi Video Scene OR WorldRadio24 US Radio Cards) */}
        {isChillingChannel && !hasVisibleScreenShare && (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            {musicKind && musicKind !== 'lofi' ? (() => {
              const radioMeta =
                musicKind === 'hiphop'
                  ? {
                      code: '2R',
                      station: lofiState?.station.name ?? '2000 FM - RnB & Hip-Hop',
                      region: 'United States of America · english',
                      genreTag: 'HIPHOP - RNB',
                      bitrate: lofiState?.station.bitrateLabel ?? '128 KBPS',
                      botName: 'Vosk Hip Hop Bot',
                      accentGrad: 'from-[#9A3412] via-[#EA580C] to-[#F59E0B]',
                      pillBg: 'bg-[#FF9F68]/20 text-[#FFD8BF] border-[#FF9F68]/45',
                      barColor: 'bg-[#FF9F68]',
                      glowRing: 'border-[#48E58B] shadow-[0_0_24px_rgba(255,159,104,0.35)]',
                    }
                  : musicKind === 'rock'
                  ? {
                      code: 'RK',
                      station: lofiState?.station.name ?? '181.FM - The Rock! (HardRock)',
                      region: 'United States of America · english',
                      genreTag: 'ROCK - HARD ROCK',
                      bitrate: lofiState?.station.bitrateLabel ?? '128 KBPS',
                      botName: 'Vosk Rock Bot',
                      accentGrad: 'from-[#881337] via-[#E11D48] to-[#FB7185]',
                      pillBg: 'bg-[#FB7185]/20 text-[#FFE4E8] border-[#FB7185]/45',
                      barColor: 'bg-[#FB7185]',
                      glowRing: 'border-[#48E58B] shadow-[0_0_24px_rgba(251,113,133,0.35)]',
                    }
                  : {
                      code: 'PP',
                      station: lofiState?.station.name ?? '181.FM - The Mix (Pop Hits)',
                      region: 'United States of America · english',
                      genreTag: 'POP - TOP HITS',
                      bitrate: lofiState?.station.bitrateLabel ?? '128 KBPS',
                      botName: 'Vosk Pop Bot',
                      accentGrad: 'from-[#581C87] via-[#9333EA] to-[#EC4899]',
                      pillBg: 'bg-[#C084FC]/20 text-[#F3E8FF] border-[#C084FC]/45',
                      barColor: 'bg-[#C084FC]',
                      glowRing: 'border-[#48E58B] shadow-[0_0_24px_rgba(192,132,252,0.35)]',
                    };

              return (
                <div className="flex flex-1 flex-col justify-center gap-4 rounded-2xl border-2 border-[#11131C] bg-[#161926] p-5 text-white shadow-[5px_5px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[5px_5px_0px_#06070C] sm:p-8">
                  <div className="mx-auto w-full max-w-xl space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-[10px] font-extrabold tracking-wider text-[#48E58B] uppercase">
                        <Radio className="h-3.5 w-3.5" />
                        <span>{radioMeta.botName} · On Air</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-white/70">
                        worldradio24.com/united-states
                      </span>
                    </div>

                    <div className="flex flex-col gap-4 rounded-2xl border-2 border-[#323958] bg-[#1E2235] p-5 shadow-[3px_3px_0px_#06070C] sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <div
                          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 bg-gradient-to-br font-display text-2xl font-extrabold text-white ${radioMeta.accentGrad} ${radioMeta.glowRing}`}
                        >
                          {radioMeta.code}
                        </div>
                        <div className="min-w-0">
                          <h2 className="truncate font-display text-lg font-extrabold text-white sm:text-xl">
                            {radioMeta.station}
                          </h2>
                          <p className="mt-0.5 text-xs font-medium text-white/70">
                            {radioMeta.region}
                          </p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wide ${radioMeta.pillBg}`}
                            >
                              {radioMeta.genreTag}
                            </span>
                            <span className="rounded-full border border-[#48E58B]/45 bg-[#48E58B]/15 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#48E58B]">
                              {radioMeta.bitrate}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-end justify-end gap-1.5 self-end sm:self-center">
                        {[14, 24, 18, 30, 20].map((hPx, barIdx) => (
                          <span
                            key={barIdx}
                            className={`w-1.5 rounded-full transition-all ${radioMeta.barColor} ${
                              lofiState?.isPlaying ? 'animate-pulse' : 'opacity-40'
                            }`}
                            style={{
                              height: `${lofiState?.isPlaying ? hPx : 8}px`,
                              animationDelay: `${barIdx * 120}ms`,
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1B1F30] px-4 py-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-white/85">
                        <Volume2 className="h-4 w-4 text-[#48E58B]" />
                        <span>
                          {lofiState?.isConnecting
                            ? 'Connecting stream...'
                            : lofiState?.isBlocked
                            ? 'Stream paused by browser'
                            : lofiState?.isPlaying
                            ? 'Streaming live 24/7'
                            : 'Ready to play'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        {onChangeLofiVolume && (
                          <label className="flex items-center gap-2 text-[11px] font-mono font-bold text-white/75">
                            <span>VOL</span>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.02}
                              value={lofiState?.volume ?? 0.6}
                              onChange={(e) =>
                                onChangeLofiVolume(Number(e.target.value))
                              }
                              aria-label="Music bot volume"
                              className="h-1.5 w-24 accent-[#48E58B]"
                            />
                          </label>
                        )}
                        {lofiState?.isBlocked && onResumeLofi && (
                          <button
                            type="button"
                            onClick={onResumeLofi}
                            className="ink-btn rounded-lg bg-[#48E58B] px-3 py-1 text-xs font-extrabold text-[#11131C]"
                          >
                            Play Stream
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })() : (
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
                          className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C] bg-white px-2 py-1 text-xs font-bold text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3554]"
                        >
                          <img
                            src={member.avatar}
                            alt={member.displayName}
                            className="h-4 w-4 rounded-full border border-[#11131C] object-cover dark:border-[#07090E]"
                          />
                          <span className="max-w-[110px] truncate">
                            {member.displayName}
                            {isSelf ? ' (You)' : ''}
                          </span>
                          <HubRoleBadge role={member.hubRole} isOwner={member.isOwner} size="xs" />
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

              return (
                <div
                  key={member.uid}
                  role="button"
                  tabIndex={0}
                  onClick={() => onInspectMember?.(member)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onInspectMember?.(member);
                    }
                  }}
                  className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] ${
                    speaking ? 'ring-4 ring-[#48E58B]' : ''
                  }`}
                >
                  {isLiveOther && (
                    <span className="absolute right-3 top-3 rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] dark:border-[#07090E]">
                      LIVE
                    </span>
                  )}

                  <div className="relative">
                    <img
                      src={member.avatar}
                      alt={member.displayName}
                      className={`h-20 w-20 rounded-full border-2 border-[#11131C] bg-white object-cover dark:border-[#07090E] ${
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
            aria-pressed={isSharingScreen}
            className={`ink-btn flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold ${
              isSharingScreen
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
            }`}
          >
            <MonitorUp className="h-4 w-4" />
            <span className="hidden sm:inline">
              {isSharingScreen ? 'Stop Share' : 'Share Screen'}
            </span>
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
