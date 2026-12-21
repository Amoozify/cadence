import React, { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crosshair,
  LogIn,
  Play,
  Shield,
  Sparkles,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  STRIKE_ZONE_ASSETS,
  STRIKE_ZONE_CHARACTERS,
  StrikeZoneCharacterId,
  StrikeZoneLobbyMember,
  getCharacterDef,
  normalizeRoomCode,
} from '../lib/strikeZoneConfig';
import { strikeZoneAudio } from '../lib/strikeZoneAudio';
import { StrikeZoneSprite } from './StrikeZoneSprite';

interface StrikeZoneLobbyProps {
  roomCode: string;
  connectionStatus: 'connecting' | 'connected' | 'offline';
  members: StrikeZoneLobbyMember[];
  selfUid: string;
  selectedCharacter: StrikeZoneCharacterId;
  selfReady: boolean;
  botsEnabled: boolean;
  soundEnabled: boolean;
  isHost: boolean;
  onSelectCharacter: (id: StrikeZoneCharacterId) => void;
  onToggleReady: () => void;
  onToggleBots: () => void;
  onToggleSound: () => void;
  onStartMatch: () => void;
  onJoinRoomCode: (code: string) => void;
  onOpenInviteModal: () => void;
  onExit: () => void;
}

const PAD_POSITIONS: Array<{
  left: string;
  top: string;
  scaleClass: string;
  facing: 'left' | 'right';
}> = [
  { left: '34%', top: '63%', scaleClass: 'scale-95', facing: 'right' },
  { left: '62%', top: '53%', scaleClass: 'scale-90', facing: 'left' },
  { left: '42%', top: '44%', scaleClass: 'scale-80', facing: 'right' },
  { left: '67%', top: '67%', scaleClass: 'scale-100', facing: 'left' },
];

const AvatarBadge: React.FC<{
  avatar: string;
  displayName: string;
  accentColor: string;
  ready: boolean;
  isSelf: boolean;
}> = ({ avatar, displayName, accentColor, ready, isSelf }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = (displayName || 'P').trim().slice(0, 2).toUpperCase();

  return (
    <div className="mb-1.5 flex flex-col items-center">
      <div className="flex items-center gap-2 rounded-2xl border-2 border-[#11131C] bg-[#0F1322]/92 px-2.5 py-1.5 shadow-[3px_3px_0px_#11131C] backdrop-blur-md">
        <div
          className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 bg-[#1E243B]"
          style={{ borderColor: ready ? '#48E58B' : accentColor }}
        >
          {avatar && !imgFailed ? (
            <img
              src={avatar}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center font-display text-xs font-black text-white">
              {initials}
            </div>
          )}
        </div>

        <div className="max-w-[120px] min-w-0">
          <div className="flex items-center gap-1">
            <span className="truncate font-display text-xs font-black text-white">
              {displayName}
            </span>
            {isSelf && (
              <span className="shrink-0 font-mono text-[9px] font-black text-[#FDE047]">
                YOU
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-[10px] font-bold">
            <span
              className={ready ? 'text-[#48E58B]' : 'text-[#9CA6C9]'}
            >
              {ready ? 'Ready' : 'Selecting'}
            </span>
          </div>
        </div>

        {ready && (
          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#11131C] bg-[#48E58B] text-[#11131C]">
            <Check className="h-3 w-3 stroke-[3]" />
          </div>
        )}
      </div>
      <div className="h-2.5 w-0.5 bg-[#11131C]" />
    </div>
  );
};

export const StrikeZoneLobby: React.FC<StrikeZoneLobbyProps> = ({
  roomCode,
  connectionStatus,
  members,
  selfUid,
  selectedCharacter,
  selfReady,
  botsEnabled,
  soundEnabled,
  isHost,
  onSelectCharacter,
  onToggleReady,
  onToggleBots,
  onToggleSound,
  onStartMatch,
  onJoinRoomCode,
  onOpenInviteModal,
  onExit,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [bgFailed, setBgFailed] = useState(false);

  const slots = [0, 1, 2, 3].map((idx) => members[idx] ?? null);
  const activeChar = getCharacterDef(selectedCharacter);

  const handleCopyCode = () => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(roomCode).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeRoomCode(joinInput);
    if (!normalized || normalized === roomCode) return;
    onJoinRoomCode(normalized);
    setJoinInput('');
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0D111C] text-white select-none">
      {/* Rooftop Hangar Lobby Backdrop */}
      {!bgFailed && (
        <img
          src={STRIKE_ZONE_ASSETS.lobbyBg}
          alt="Strike Zone tactical squad hangar lobby"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_58%,transparent_22%,rgba(7,10,18,0.68)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070A12]/80 via-transparent to-[#070A12]/94"
      />

      {/* Top Squad Lobby Control Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#11131C]/80 bg-[#0B0F1A]/78 px-3.5 py-2.5 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExit}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 font-display text-xs font-black text-[#11131C] whitespace-nowrap hover:bg-[#FDE047]"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[2.75]" />
            <span>Leave</span>
          </button>

          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-black tracking-tight text-white sm:text-lg whitespace-nowrap">
              Strike Zone
            </h2>
            <span className="hidden text-xs font-semibold text-[#9CA6C9] sm:inline whitespace-nowrap">
              · Squad Lobby ({members.length}/4)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Live Room Connection Label */}
          <span className="hidden items-center gap-1.5 font-mono text-[11px] font-bold text-[#CBD3F2] md:inline-flex whitespace-nowrap">
            <span
              className={`h-2 w-2 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-[#48E58B]'
                  : connectionStatus === 'connecting'
                  ? 'bg-[#FDE047]'
                  : 'bg-[#F43F5E]'
              }`}
            />
            {connectionStatus === 'connected'
              ? 'Room Live'
              : connectionStatus === 'connecting'
              ? 'Syncing'
              : 'Local'}
          </span>

          {/* Room Code Copy Button */}
          <button
            type="button"
            onClick={handleCopyCode}
            title="Copy room code"
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#1A2138] px-3 py-1.5 font-mono text-xs font-black text-[#FDE047] whitespace-nowrap hover:bg-[#252E4D]"
          >
            <span>{roomCode}</span>
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-[#48E58B]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-white/80" />
            )}
          </button>

          {/* Join by Room Code */}
          <form onSubmit={handleJoinSubmit} className="hidden items-center gap-1 sm:flex">
            <input
              type="text"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="Join SZ-..."
              aria-label="Enter room code to join"
              maxLength={7}
              className="w-24 rounded-xl border-2 border-[#323B5C] bg-[#0B0F1A]/90 px-2.5 py-1.5 font-mono text-xs font-bold uppercase text-white placeholder:text-[#7D87AD] focus:border-[#38BDF8] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Join room"
              className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#38BDF8] text-[#11131C] hover:bg-[#7DD3FC]"
            >
              <LogIn className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>
          </form>

          <button
            type="button"
            onClick={onOpenInviteModal}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3 py-1.5 font-display text-xs font-black text-[#11131C] whitespace-nowrap hover:bg-[#7DD3FC]"
          >
            <UserPlus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Invite Friends</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="ink-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[#1A2138] text-white hover:bg-[#252E4D]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Center Stage: 4 Squad Pads With Characters + Overhead Voskchat Profiles */}
      <main className="relative z-10 flex-1 overflow-hidden">
        {/* Desktop Positioned Stage on the Painted Hangar Circles */}
        <div className="relative hidden h-full w-full md:block">
          {slots.map((member, idx) => {
            const pos = PAD_POSITIONS[idx];
            if (!member) {
              return (
                <button
                  key={`empty-${idx}`}
                  type="button"
                  onClick={onOpenInviteModal}
                  style={{ left: pos.left, top: pos.top }}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 transition-transform hover:scale-105"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-white/55 bg-[#0F1322]/65 text-white/85 backdrop-blur-sm transition-colors group-hover:border-[#38BDF8] group-hover:text-[#38BDF8]">
                    <UserPlus className="h-5 w-5" />
                  </div>
                  <span className="rounded-lg border border-white/25 bg-[#0F1322]/80 px-2.5 py-0.5 font-display text-[11px] font-extrabold text-white/85 backdrop-blur-sm group-hover:text-[#FDE047]">
                    Invite Friend
                  </span>
                </button>
              );
            }

            const def = getCharacterDef(member.characterId);
            const isSelf = member.uid === selfUid;

            return (
              <div
                key={member.uid}
                style={{ left: pos.left, top: pos.top }}
                className={`absolute -translate-x-1/2 -translate-y-[74%] flex flex-col items-center transition-all duration-300 ${pos.scaleClass}`}
              >
                {/* Floating Voskchat Profile Avatar & Name Above Character */}
                <AvatarBadge
                  avatar={member.avatar}
                  displayName={member.displayName}
                  accentColor={def.primaryColor}
                  ready={member.ready}
                  isSelf={isSelf}
                />

                {/* Animated Tactical Operative Character */}
                <div className="relative anim-bob">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-1 left-1/2 h-6 w-28 -translate-x-1/2 rounded-full opacity-65 blur-md"
                    style={{ backgroundColor: def.primaryColor }}
                  />
                  <StrikeZoneSprite
                    characterId={member.characterId}
                    facing={pos.facing}
                    className="relative h-44 w-auto drop-shadow-[0_12px_18px_rgba(0,0,0,0.65)] lg:h-52"
                  />
                </div>

                {/* Operative Class Label Under Pad */}
                <div className="mt-0.5 rounded-lg border-2 border-[#11131C] bg-[#0B0F1A]/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-[2px_2px_0px_#11131C]"
                  style={{ color: def.accentColor }}
                >
                  {def.name} · {def.weaponName}
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile Responsive 2x2 Grid Stage */}
        <div className="grid h-full grid-cols-2 place-items-center gap-3 overflow-y-auto p-3 md:hidden">
          {slots.map((member, idx) => {
            if (!member) {
              return (
                <button
                  key={`m-empty-${idx}`}
                  type="button"
                  onClick={onOpenInviteModal}
                  className="flex h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/35 bg-[#0F1322]/60 backdrop-blur-sm"
                >
                  <UserPlus className="h-6 w-6 text-[#38BDF8]" />
                  <span className="font-display text-xs font-black text-white/85">
                    Invite Friend
                  </span>
                </button>
              );
            }
            const def = getCharacterDef(member.characterId);
            return (
              <div
                key={member.uid}
                className="flex w-full flex-col items-center rounded-2xl border-2 border-[#11131C] bg-[#0F1322]/75 p-2 backdrop-blur-sm"
              >
                <AvatarBadge
                  avatar={member.avatar}
                  displayName={member.displayName}
                  accentColor={def.primaryColor}
                  ready={member.ready}
                  isSelf={member.uid === selfUid}
                />
                <StrikeZoneSprite
                  characterId={member.characterId}
                  className="h-28 w-auto"
                />
                <span
                  className="mt-0.5 text-[10px] font-black uppercase"
                  style={{ color: def.accentColor }}
                >
                  {def.name}
                </span>
              </div>
            );
          })}
        </div>
      </main>

      {/* Bottom Character Selector & Match Launch Dock */}
      <footer className="relative z-20 border-t-2 border-[#11131C] bg-[#0B0F1A]/90 px-3.5 py-3 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-[1380px] flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* 4 Selectable Character Classes */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex-1">
            {STRIKE_ZONE_CHARACTERS.map((char) => {
              const selected = char.id === selectedCharacter;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    strikeZoneAudio.unlock();
                    strikeZoneAudio.playSelect();
                    onSelectCharacter(char.id);
                  }}
                  className={`flex items-center gap-2.5 rounded-2xl border-2 p-2 text-left transition-all ${
                    selected
                      ? 'border-[#FDE047] bg-[#1A2138] shadow-[3px_3px_0px_#11131C] -translate-y-0.5'
                      : 'border-[#2B3350] bg-[#121728]/90 hover:border-white/45'
                  }`}
                >
                  <div
                    className="flex h-12 w-11 shrink-0 items-end justify-center overflow-hidden rounded-xl border border-[#11131C]"
                    style={{
                      background: `linear-gradient(160deg, ${char.primaryColor}44, ${char.secondaryColor}88)`,
                    }}
                  >
                    <StrikeZoneSprite
                      characterId={char.id}
                      className="h-12 w-auto"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-display text-xs font-black text-white">
                        {char.name}
                      </span>
                      <span
                        className="shrink-0 font-mono text-[9px] font-black uppercase"
                        style={{ color: char.accentColor }}
                      >
                        {char.role}
                      </span>
                    </div>
                    <p className="truncate text-[10px] font-semibold text-[#9CA6C9]">
                      {char.weaponName}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[9px] font-mono font-bold text-white/80 tabular-nums">
                      <span className="inline-flex items-center gap-0.5">
                        <Shield className="h-2.5 w-2.5 text-[#38BDF8]" />
                        {char.maxHp}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Zap className="h-2.5 w-2.5 text-[#FDE047]" />
                        {char.stats.mobility}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Crosshair className="h-2.5 w-2.5 text-[#F43F5E]" />
                        {char.damage * char.pellets}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Launch Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2 lg:shrink-0">
            <button
              type="button"
              onClick={onToggleBots}
              className={`ink-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 font-display text-xs font-black whitespace-nowrap ${
                botsEnabled
                  ? 'bg-[#263052] text-[#48E58B]'
                  : 'bg-[#171C2E] text-[#9CA6C9]'
              }`}
              title="Fill empty slots with AI tactical bots"
            >
              <Bot className="h-4 w-4" />
              <span>Bots: {botsEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleReady}
              className={`ink-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 font-display text-xs font-black whitespace-nowrap ${
                selfReady
                  ? 'bg-[#48E58B] text-[#11131C]'
                  : 'bg-white text-[#11131C] hover:bg-[#FEF08A]'
              }`}
            >
              <Check className="h-4 w-4 stroke-[3]" />
              <span>{selfReady ? 'Ready!' : 'Ready'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                strikeZoneAudio.unlock();
                strikeZoneAudio.playSelect();
                onStartMatch();
              }}
              className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#FDE047] px-5 py-2.5 font-display text-sm font-black text-[#11131C] whitespace-nowrap hover:bg-[#FEF08A]"
            >
              <Play className="h-4 w-4 fill-[#11131C]" />
              <span>{isHost ? 'Start Match' : 'Deploy Now'}</span>
            </button>
          </div>
        </div>

        {/* Selected Class Summary Strip */}
        <div className="mx-auto mt-2 hidden max-w-[1380px] items-center justify-between gap-4 text-[11px] font-semibold text-[#9CA6C9] sm:flex">
          <div className="flex items-center gap-2 truncate">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FDE047]" />
            <span className="font-black text-white">{activeChar.name}:</span>
            <span className="truncate">{activeChar.description}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0 font-mono text-[10px] font-bold text-[#CBD3F2]">
            <span>WASD Move</span>
            <span>·</span>
            <span>Mouse Aim & Fire</span>
            <span>·</span>
            <span>Space Dash</span>
            <span>·</span>
            <span>R Reload</span>
            <span className="hidden items-center gap-1 md:inline-flex text-[#48E58B]">
              · <Users className="h-3 w-3" /> {members.length} in squad
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
