import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  Headphones,
  HeadphoneOff,
  Keyboard,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PanelRight,
  PhoneOff,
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
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [stream]);

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[4px_4px_0px_#11131C]">
      <div className="flex items-center justify-between border-b-2 border-[#11131C] bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white">
        <span>{title}</span>
        <span className="rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px]">
          LIVE
        </span>
      </div>
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="aspect-video max-h-[360px] w-full bg-black object-contain"
      />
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

      {/* Voice Call Grid + Optional Live Screen Share */}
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

        {connectedMembers.length <= 1 && (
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
