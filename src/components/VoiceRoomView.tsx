import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Headphones,
  HeadphoneOff,
  Keyboard,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PanelRight,
  PhoneOff,
  Users,
  Volume2,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';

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
}

const ScreenShareVideoCard: React.FC<{
  title: string;
  stream: MediaStream;
}> = ({ title, stream }) => {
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
      className={`relative flex flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[4px_4px_0px_#11131C] transition-all ${
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen rounded-none border-0'
          : 'flex-1 min-h-[460px] w-full'
      }`}
    >
      {/* Top Video Header Bar */}
      <div className="flex shrink-0 items-center justify-between border-b-2 border-[#11131C] bg-[#4B55F6] px-4 py-2.5 text-xs font-extrabold text-white">
        <div className="flex items-center gap-2">
          <span>{title}</span>
          <span className="rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px]">
            LIVE
          </span>
        </div>
        <div className="flex items-center gap-2">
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
                <span>Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Fullscreen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Screen Share Video Stream */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full object-contain"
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
}) => {
  const [showMemberTilesWhileSharing, setShowMemberTilesWhileSharing] =
    useState(false);

  const hasScreenShare =
    (isSharingScreen && Boolean(screenStream)) || remoteScreenShares.length > 0;

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF]">
      {/* Voice Channel Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation"
            className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Volume2 className="h-4 w-4 shrink-0 text-[#11131C]" />
          <h1 className="truncate font-display text-sm font-extrabold text-[#11131C]">
            {channelName}
          </h1>
          <span className="hidden text-xs font-semibold text-[#3B4260] sm:inline">
            · {serverName}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasScreenShare && (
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
                  : 'bg-[#ECEEFF] text-[#11131C]'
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
                : 'bg-[#ECEEFF] text-[#11131C]'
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
                : 'bg-[#ECEEFF] text-[#11131C]'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Voice Call Grid + Live Screen Share */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
        {audioPlaybackBlocked && onEnableAudio && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#78350F] shadow-[2px_2px_0px_#11131C]"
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

        {micError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-4 py-2.5 text-xs font-bold text-[#9F1239] shadow-[2px_2px_0px_#11131C]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{micError}</span>
            </div>
            {onRetryMic && (
              <button
                type="button"
                onClick={onRetryMic}
                className="ink-btn rounded-lg bg-white px-3 py-1 text-xs font-extrabold text-[#11131C]"
              >
                Retry Mic
              </button>
            )}
          </div>
        )}

        {/* Live Screen Shares (Self & Remote Peers) */}
        {isSharingScreen && screenStream && (
          <ScreenShareVideoCard
            title="You are sharing your screen"
            stream={screenStream}
          />
        )}

        {remoteScreenShares.map((share) => (
          <ScreenShareVideoCard
            key={share.uid}
            title={`${share.displayName}'s Screen`}
            stream={share.stream}
          />
        ))}

        {/* Speaker Badges bar while screen sharing so users see who is talking without hiding the stream */}
        {hasScreenShare && (
          <div className="flex flex-wrap items-center gap-2 px-1">
            {connectedMembers.map((member) => {
              const isSelf = member.uid === selfUid;
              const speaking =
                (isSelf ? selfSpeaking : Boolean(speakingUids[member.uid])) &&
                !member.isMuted &&
                !member.isDeafened;

              return (
                <div
                  key={member.uid}
                  className={`inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#11131C] px-2.5 py-1 text-xs font-bold shadow-[1.5px_1.5px_0px_#11131C] transition-all ${
                    speaking
                      ? 'bg-[#48E58B] text-[#11131C] ring-2 ring-[#11131C]'
                      : 'bg-[#ECEEFF] text-[#2F354D]'
                  }`}
                >
                  <img
                    src={member.avatar}
                    alt={member.displayName}
                    className="h-4 w-4 rounded-full border border-[#11131C] object-cover"
                  />
                  <span className="truncate max-w-[120px]">
                    {member.displayName}
                    {isSelf ? ' (You)' : ''}
                  </span>
                  {member.isMuted && <MicOff className="h-3 w-3 text-[#F43F5E]" />}
                </div>
              );
            })}
          </div>
        )}

        {/* Big Member Avatar Grid: Automatically hidden while screen sharing so screen is 100% visible */}
        {(!hasScreenShare || showMemberTilesWhileSharing) && (
          <div className="grid flex-1 auto-rows-max grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {connectedMembers.map((member) => {
              const isSelf = member.uid === selfUid;
              const speaking =
                (isSelf ? selfSpeaking : Boolean(speakingUids[member.uid])) &&
                !member.isMuted &&
                !member.isDeafened;

              return (
                <button
                  key={member.uid}
                  type="button"
                  onClick={() => onInspectMember?.(member)}
                  className={`flex flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[3px_3px_0px_#11131C] transition-transform hover:-translate-y-0.5 ${
                    speaking ? 'ring-4 ring-[#48E58B]' : ''
                  }`}
                >
                  <div className="relative">
                    <img
                      src={member.avatar}
                      alt={member.displayName}
                      className={`h-20 w-20 rounded-full border-2 border-[#11131C] bg-white object-cover ${
                        speaking ? 'ring-4 ring-[#48E58B]' : ''
                      }`}
                    />
                    {(member.isMuted || member.isDeafened) && (
                      <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#F43F5E] text-white">
                        {member.isDeafened ? (
                          <HeadphoneOff className="h-3.5 w-3.5" />
                        ) : (
                          <MicOff className="h-3.5 w-3.5" />
                        )}
                      </span>
                    )}
                  </div>

                  <p className="mt-3 font-display text-sm font-extrabold text-[#11131C]">
                    {member.displayName}
                    {isSelf ? ' (You)' : ''}
                  </p>
                  <p className="font-mono text-xs font-semibold text-[#4B5270]">
                    @{member.username}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {!hasScreenShare && connectedMembers.length <= 1 && (
          <p className="text-center text-xs font-semibold text-[#3B4260]">
            You&apos;re in {channelName}. Live voice audio is active — other
            members who join this channel will hear you immediately.
          </p>
        )}
      </div>

      {/* Discord Call Controls Bar */}
      <div className="flex shrink-0 flex-col items-center gap-2 border-t-2 border-[#11131C] bg-[#D0D6FF] px-4 py-3">
        {inputMode === 'push_to_talk' && (
          <button
            type="button"
            onClick={onOpenKeybindSettings}
            className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#11131C] px-3 py-1 text-[11px] font-extrabold shadow-[1.5px_1.5px_0px_#11131C] transition-colors ${
              isPttActive && !isMuted && !isDeafened
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#ECEEFF] text-[#11131C] hover:bg-white'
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
            aria-pressed={isMuted}
            className={`ink-btn flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold ${
              isMuted
                ? 'bg-[#F43F5E] text-white'
                : 'bg-[#ECEEFF] text-[#11131C]'
            }`}
          >
            {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{isMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDeafen}
            aria-pressed={isDeafened}
            className={`ink-btn flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold ${
              isDeafened
                ? 'bg-[#F43F5E] text-white'
                : 'bg-[#ECEEFF] text-[#11131C]'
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
                : 'bg-[#ECEEFF] text-[#11131C]'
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
