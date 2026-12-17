import React, { useEffect, useRef } from 'react';
import {
  Headphones,
  HeadphoneOff,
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

interface VoiceRoomViewProps {
  serverName: string;
  channelName: string;
  connectedMembers: MemberPresence[];
  selfUid: string;
  selfSpeaking: boolean;
  isMuted: boolean;
  isDeafened: boolean;
  isSharingScreen: boolean;
  screenStream: MediaStream | null;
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
}

export const VoiceRoomView: React.FC<VoiceRoomViewProps> = ({
  serverName,
  channelName,
  connectedMembers,
  selfUid,
  selfSpeaking,
  isMuted,
  isDeafened,
  isSharingScreen,
  screenStream,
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
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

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
        {isSharingScreen && screenStream && (
          <div className="overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#11131C] shadow-[4px_4px_0px_#11131C]">
            <div className="flex items-center justify-between border-b-2 border-[#11131C] bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white">
              <span>You are sharing your screen</span>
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
        )}

        <div className="grid flex-1 auto-rows-max grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {connectedMembers.map((member) => {
            const isSelf = member.uid === selfUid;
            const speaking = isSelf && selfSpeaking && !member.isMuted;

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
                  {member.isMuted && (
                    <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#F43F5E] text-white">
                      <MicOff className="h-3.5 w-3.5" />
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
            You&apos;re in {channelName}. Other signed-in members who join this
            channel appear here live.
          </p>
        )}
      </div>

      {/* Discord Call Controls Bar */}
      <div className="flex shrink-0 items-center justify-center gap-3 border-t-2 border-[#11131C] bg-[#D0D6FF] px-4 py-3">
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
  );
};
