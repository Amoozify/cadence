import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Ban,
  BellOff,
  Check,
  Clock,
  Gavel,
  HeadphoneOff,
  MessageCircle,
  MicOff,
  MonitorOff,
  PhoneCall,
  PhoneOff,
  Shield,
  ShieldAlert,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FriendRelation, MemberPresence } from '../types/voice';

export interface MemberContextMenuProps {
  member: MemberPresence;
  x: number;
  y: number;
  isSelf: boolean;
  relation?: FriendRelation | null;
  isBlocked: boolean;
  localVolume: number;
  localMuted: boolean;
  localSoundboardMuted?: boolean;
  streamDisabled: boolean;
  canModerateTarget: boolean;
  canSelfServerVoiceMod?: boolean;
  serverName?: string | null;
  serverVoiceMuted: boolean;
  serverVoiceDeafened: boolean;
  serverSoundboardMuted?: boolean;
  timeoutUntilMs: number;
  onClose: () => void;
  onInspectProfile: (member: MemberPresence) => void;
  onOpenDm: (member: MemberPresence) => void;
  onStartCall: (member: MemberPresence) => void;
  onSendFriendRequest: (uid: string) => Promise<void> | void;
  onAcceptFriend: (relationId: string) => void;
  onRemoveRelation: (relationId: string) => void;
  onChangeLocalVolume: (uid: string, volume: number) => void;
  onToggleLocalMute: (uid: string) => void;
  onToggleLocalSoundboardMute?: (uid: string) => void;
  onToggleDisableStream: (uid: string) => void;
  onToggleBlock: (member: MemberPresence, currentlyBlocked: boolean) => void;
  onToggleServerVoiceMute?: (member: MemberPresence) => void;
  onToggleServerVoiceMuteDeafen?: (member: MemberPresence) => void;
  onToggleServerSoundboardMute?: (member: MemberPresence) => void;
  onDisconnectMember?: (member: MemberPresence) => void;
  canMoveTarget?: boolean;
  voiceChannels?: Array<{ id: string; name: string }>;
  onMoveMemberToChannel?: (
    member: MemberPresence,
    targetChannelId: string
  ) => void;
  onTimeoutMember?: (member: MemberPresence, minutes: number | null) => void;
  onKickMember?: (member: MemberPresence) => void;
  onBanMember?: (member: MemberPresence) => void;
  assignableRoles?: Array<{
    id: string;
    name: string;
    color: string;
    icon?: string;
    assigned: boolean;
    canToggle: boolean;
  }>;
  onToggleMemberRole?: (
    member: MemberPresence,
    roleId: string,
    currentlyAssigned: boolean
  ) => Promise<void> | void;
}

const TIMEOUT_PRESETS = [
  { label: '5m', minutes: 5 },
  { label: '15m', minutes: 15 },
  { label: '1h', minutes: 60 },
  { label: '24h', minutes: 1440 },
] as const;

export const MemberContextMenu: React.FC<MemberContextMenuProps> = ({
  member,
  x,
  y,
  isSelf,
  relation,
  isBlocked,
  localVolume,
  localMuted,
  localSoundboardMuted = false,
  streamDisabled,
  canModerateTarget,
  canSelfServerVoiceMod = false,
  serverName,
  serverVoiceMuted,
  serverVoiceDeafened,
  serverSoundboardMuted = false,
  timeoutUntilMs,
  onClose,
  onInspectProfile,
  onOpenDm,
  onStartCall,
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveRelation,
  onChangeLocalVolume,
  onToggleLocalMute,
  onToggleLocalSoundboardMute,
  onToggleDisableStream,
  onToggleBlock,
  onToggleServerVoiceMute,
  onToggleServerVoiceMuteDeafen,
  onToggleServerSoundboardMute,
  onDisconnectMember,
  canMoveTarget = false,
  voiceChannels = [],
  onMoveMemberToChannel,
  onTimeoutMember,
  onKickMember,
  onBanMember,
  assignableRoles = [],
  onToggleMemberRole,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: x,
    top: y,
  });
  const [timeoutPickerOpen, setTimeoutPickerOpen] = useState(false);
  const [movePickerOpen, setMovePickerOpen] = useState(false);
  const [rolesPickerOpen, setRolesPickerOpen] = useState(false);
  const [busyRoleId, setBusyRoleId] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 10;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setCoords({
      left: Math.min(Math.max(pad, x), maxLeft),
      top: Math.min(Math.max(pad, y), maxTop),
    });
  }, [x, y, timeoutPickerOpen, movePickerOpen, rolesPickerOpen, canModerateTarget, canSelfServerVoiceMod, isSelf]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onClose]);

  const isFriend = relation?.status === 'accepted';
  const isPending = relation?.status === 'pending';
  const isIncomingPending = isPending && relation?.toUid !== member.uid;
  const isTimedOut = timeoutUntilMs > Date.now();
  const isBothMutedAndDeafened = serverVoiceMuted && serverVoiceDeafened;
  const hasRolesSection =
    !member.isBot &&
    assignableRoles.length > 0 &&
    Boolean(onToggleMemberRole);
  const assignedRoles = hasRolesSection
    ? assignableRoles.filter((r) => r.assigned)
    : [];

  const handleRoleToggle = async (roleId: string, currentlyAssigned: boolean) => {
    if (!onToggleMemberRole || busyRoleId) return;
    setBusyRoleId(roleId);
    try {
      await onToggleMemberRole(member, roleId, currentlyAssigned);
    } finally {
      setBusyRoleId(null);
    }
  };

  const renderRolesPicker = () => (
    <div>
      <button
        type="button"
        role="menuitem"
        aria-expanded={rolesPickerOpen}
        onClick={() => setRolesPickerOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#4B55F6] transition-colors hover:bg-[#ECEEFF] dark:text-[#8B95FF] dark:hover:bg-[#242A42]"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          <span>Roles</span>
          {assignedRoles.length > 0 && (
            <span className="flex items-center -space-x-1">
              {assignedRoles.slice(0, 3).map((r) => (
                <span
                  key={r.id}
                  title={r.name}
                  style={{ backgroundColor: r.color }}
                  className="h-2.5 w-2.5 rounded-full border border-[#141722]"
                />
              ))}
            </span>
          )}
        </span>
        <span className="font-mono text-[10px] opacity-75">
          {rolesPickerOpen
            ? 'Hide'
            : assignedRoles.length > 0
              ? `${assignedRoles.length}`
              : 'Select'}
        </span>
      </button>
      {rolesPickerOpen && (
        <div className="mt-1 max-h-48 space-y-0.5 overflow-y-auto rounded-lg border border-[#11131C]/15 bg-[#ECEEFF]/70 p-1 dark:border-[#353D5E] dark:bg-[#1E2336]">
          {assignableRoles.map((role) => {
            const isBusy = busyRoleId === role.id;
            const disabled = !role.canToggle || Boolean(busyRoleId);
            return (
              <button
                key={role.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={role.assigned}
                disabled={disabled}
                onClick={() => void handleRoleToggle(role.id, role.assigned)}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[11px] font-bold transition-colors ${
                  disabled
                    ? 'cursor-not-allowed opacity-50'
                    : 'text-[#11131C] hover:bg-[#D8DDFF] dark:text-[#F1F4FF] dark:hover:bg-[#2A314A]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    style={{ backgroundColor: role.color }}
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/20"
                  />
                  {role.icon && !role.icon.startsWith('https://') && (
                    <span className="shrink-0 text-[10px] leading-none">
                      {role.icon}
                    </span>
                  )}
                  <span className="truncate">{role.name}</span>
                </span>
                <span
                  style={
                    role.assigned
                      ? { backgroundColor: role.color, borderColor: role.color }
                      : undefined
                  }
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px] transition-colors ${
                    role.assigned
                      ? 'text-white'
                      : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                  } ${isBusy ? 'animate-pulse' : ''}`}
                >
                  {role.assigned && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Actions for ${member.displayName}`}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      className="fixed z-[90] max-h-[calc(100vh-20px)] w-60 overflow-y-auto rounded-xl border-2 border-[#11131C] bg-white p-1.5 text-[#11131C] shadow-[5px_5px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#141722] dark:text-[#F1F4FF] dark:shadow-[5px_5px_0px_#06070C]"
    >
      {/* Quick Actions */}
      <div className="space-y-0.5">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onInspectProfile(member);
            onClose();
          }}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#4B55F6] hover:text-white"
        >
          <span>Profile</span>
          <User className="h-3.5 w-3.5 opacity-80" />
        </button>

        {!isSelf && !member.isBot && (
          <>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onOpenDm(member);
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#4B55F6] hover:text-white"
            >
              <span>Message</span>
              <MessageCircle className="h-3.5 w-3.5 opacity-80" />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onStartCall(member);
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#4B55F6] hover:text-white"
            >
              <span>Start a Call</span>
              <PhoneCall className="h-3.5 w-3.5 opacity-80" />
            </button>

            {!isBlocked && (
              isFriend && relation ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onRemoveRelation(relation.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#4B55F6] hover:text-white"
                >
                  <span>Remove Friend</span>
                  <UserCheck className="h-3.5 w-3.5 opacity-80" />
                </button>
              ) : isIncomingPending && relation ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onAcceptFriend(relation.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#15803D] transition-colors hover:bg-[#48E58B] hover:text-[#11131C] dark:text-[#48E58B]"
                >
                  <span>Accept Friend</span>
                  <UserCheck className="h-3.5 w-3.5" />
                </button>
              ) : isPending ? (
                <div className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                  <span>Request Pending</span>
                  <Clock className="h-3.5 w-3.5 opacity-70" />
                </div>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    void onSendFriendRequest(member.uid);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#4B55F6] hover:text-white"
                >
                  <span>Add Friend</span>
                  <UserPlus className="h-3.5 w-3.5 opacity-80" />
                </button>
              )
            )}
          </>
        )}
      </div>

      {isSelf && (canSelfServerVoiceMod || hasRolesSection) && (
        <>
          <div className="my-1.5 h-[1px] bg-[#11131C]/15 dark:bg-white/10" />
          <div className="px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
            {serverName
              ? `${serverName} · ${canSelfServerVoiceMod ? 'Mod' : 'Roles'}`
              : canSelfServerVoiceMod
                ? 'Moderation'
                : 'Roles'}
          </div>
          <div className="mt-0.5 space-y-0.5">
            {canSelfServerVoiceMod && onToggleServerVoiceMute && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={serverVoiceMuted}
                onClick={() => onToggleServerVoiceMute(member)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
              >
                <span className="flex items-center gap-2">
                  <MicOff className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>Mute Voice</span>
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                    serverVoiceMuted
                      ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                      : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                  }`}
                >
                  {serverVoiceMuted && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </button>
            )}
            {canSelfServerVoiceMod && onToggleServerVoiceMuteDeafen && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={isBothMutedAndDeafened}
                onClick={() => onToggleServerVoiceMuteDeafen(member)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
              >
                <span className="flex items-center gap-2">
                  <HeadphoneOff className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>Mute &amp; Deafen</span>
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                    isBothMutedAndDeafened
                      ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                      : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                  }`}
                >
                  {isBothMutedAndDeafened && (
                    <Check className="h-3 w-3 stroke-[3]" />
                  )}
                </span>
              </button>
            )}
            {canSelfServerVoiceMod && onToggleServerSoundboardMute && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={serverSoundboardMuted}
                onClick={() => onToggleServerSoundboardMute(member)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
              >
                <span className="flex items-center gap-2">
                  <BellOff className="h-3.5 w-3.5 text-[#F43F5E]" />
                  <span>Mute Soundboard (All)</span>
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                    serverSoundboardMuted
                      ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                      : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                  }`}
                >
                  {serverSoundboardMuted && (
                    <Check className="h-3 w-3 stroke-[3]" />
                  )}
                </span>
              </button>
            )}
            {hasRolesSection && renderRolesPicker()}
          </div>
        </>
      )}

      {!isSelf && (
        <>
          <div className="my-1.5 h-[1px] bg-[#11131C]/15 dark:bg-white/10" />

          {/* User / Bot Volume Slider */}
          <div className="px-2.5 py-1.5">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5">
                {localMuted || localVolume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#F43F5E]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
                )}
                <span>{member.isBot ? 'Bot Volume' : 'User Volume'}</span>
              </span>
              <span className="font-mono text-[11px] font-extrabold text-[#4B5270] tabular-nums dark:text-[#CBD3F2]">
                {localMuted ? 0 : localVolume}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={member.isBot ? 100 : 200}
              step={5}
              value={localMuted ? 0 : localVolume}
              onChange={(e) =>
                onChangeLocalVolume(member.uid, Number(e.target.value))
              }
              aria-label={`Volume for ${member.displayName}`}
              className="h-1.5 w-full cursor-pointer accent-[#4B55F6] dark:accent-[#5865F2]"
            />
          </div>

          <div className="my-1.5 h-[1px] bg-[#11131C]/15 dark:bg-white/10" />

          {/* Local Self-Only Audio & Stream Toggles */}
          <div className="space-y-0.5">
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={localMuted}
              onClick={() => onToggleLocalMute(member.uid)}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
            >
              <span className="flex items-center gap-2">
                <MicOff className="h-3.5 w-3.5 opacity-80" />
                <span>{member.isBot ? 'Mute Bot' : 'Mute'}</span>
              </span>
              <span
                className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                  localMuted
                    ? 'border-[#4B55F6] bg-[#4B55F6] text-white'
                    : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                }`}
              >
                {localMuted && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
            </button>

            {!member.isBot && onToggleLocalSoundboardMute && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={localSoundboardMuted}
                onClick={() => onToggleLocalSoundboardMute(member.uid)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
              >
                <span className="flex items-center gap-2">
                  <BellOff className="h-3.5 w-3.5 opacity-80" />
                  <span>Mute Soundboard</span>
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                    localSoundboardMuted
                      ? 'border-[#4B55F6] bg-[#4B55F6] text-white'
                      : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                  }`}
                >
                  {localSoundboardMuted && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </button>
            )}

            {!member.isBot && (
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={streamDisabled}
                onClick={() => onToggleDisableStream(member.uid)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
              >
                <span className="flex items-center gap-2">
                  <MonitorOff className="h-3.5 w-3.5 opacity-80" />
                  <span>Disable Stream</span>
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                    streamDisabled
                      ? 'border-[#4B55F6] bg-[#4B55F6] text-white'
                      : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                  }`}
                >
                  {streamDisabled && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </button>
            )}
          </div>

          {/* Moderation Section (only when caller holds role permissions) */}
          {canModerateTarget && (
            <>
              <div className="my-1.5 h-[1px] bg-[#11131C]/15 dark:bg-white/10" />
              <div className="px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
                {serverName ? `${serverName} · Mod` : 'Moderation'}
              </div>

              <div className="mt-0.5 space-y-0.5">
                {onToggleServerVoiceMute && (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={serverVoiceMuted}
                    onClick={() => onToggleServerVoiceMute(member)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <span className="flex items-center gap-2">
                      <MicOff className="h-3.5 w-3.5 text-[#F43F5E]" />
                      <span>Mute Voice</span>
                    </span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                        serverVoiceMuted
                          ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                          : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                      }`}
                    >
                      {serverVoiceMuted && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </button>
                )}

                {onToggleServerVoiceMuteDeafen && (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={isBothMutedAndDeafened}
                    onClick={() => onToggleServerVoiceMuteDeafen(member)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <span className="flex items-center gap-2">
                      <HeadphoneOff className="h-3.5 w-3.5 text-[#F43F5E]" />
                      <span>Mute &amp; Deafen</span>
                    </span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                        isBothMutedAndDeafened
                          ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                          : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                      }`}
                    >
                      {isBothMutedAndDeafened && (
                        <Check className="h-3 w-3 stroke-[3]" />
                      )}
                    </span>
                  </button>
                )}

                {onToggleServerSoundboardMute && (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={serverSoundboardMuted}
                    onClick={() => onToggleServerSoundboardMute(member)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors hover:bg-[#ECEEFF] dark:hover:bg-[#242A42]"
                  >
                    <span className="flex items-center gap-2">
                      <BellOff className="h-3.5 w-3.5 text-[#F43F5E]" />
                      <span>Mute Soundboard (All)</span>
                    </span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border-[1.5px] transition-colors ${
                        serverSoundboardMuted
                          ? 'border-[#F43F5E] bg-[#F43F5E] text-white'
                          : 'border-[#4B5270]/60 bg-transparent dark:border-[#8E98C2]/60'
                      }`}
                    >
                      {serverSoundboardMuted && (
                        <Check className="h-3 w-3 stroke-[3]" />
                      )}
                    </span>
                  </button>
                )}

                {canMoveTarget &&
                  onMoveMemberToChannel &&
                  member.activeVoiceChannelId &&
                  voiceChannels.some(
                    (vc) => vc.id !== member.activeVoiceChannelId
                  ) && (
                    <div>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setMovePickerOpen((v) => !v)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#4B55F6] transition-colors hover:bg-[#ECEEFF] dark:text-[#8B95FF] dark:hover:bg-[#242A42]"
                      >
                        <span className="flex items-center gap-2">
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          <span>Move to Voice</span>
                        </span>
                        <span className="font-mono text-[10px] opacity-75">
                          {movePickerOpen ? 'Hide' : 'Select'}
                        </span>
                      </button>
                      {movePickerOpen && (
                        <div className="mt-1 space-y-0.5 rounded-lg border border-[#11131C]/15 bg-[#ECEEFF]/70 p-1 dark:border-[#353D5E] dark:bg-[#1E2336]">
                          {voiceChannels
                            .filter((vc) => vc.id !== member.activeVoiceChannelId)
                            .map((vc) => (
                              <button
                                key={vc.id}
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onMoveMemberToChannel(member, vc.id);
                                  onClose();
                                }}
                                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] font-bold text-[#11131C] transition-colors hover:bg-[#48E58B] hover:text-[#11131C] dark:text-[#F1F4FF] dark:hover:bg-[#48E58B] dark:hover:text-[#11131C]"
                              >
                                <Volume2 className="h-3 w-3 shrink-0 opacity-75" />
                                <span className="truncate">{vc.name}</span>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                {onDisconnectMember && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!member.activeVoiceChannelId}
                    onClick={() => {
                      if (!member.activeVoiceChannelId) return;
                      onDisconnectMember(member);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                      member.activeVoiceChannelId
                        ? 'text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]'
                        : 'cursor-not-allowed text-[#4B5270]/50 dark:text-[#8E98C2]/45'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <PhoneOff className="h-3.5 w-3.5" />
                      <span>Disconnect</span>
                    </span>
                    {!member.activeVoiceChannelId && (
                      <span className="font-mono text-[10px]">Offline</span>
                    )}
                  </button>
                )}

                {hasRolesSection && renderRolesPicker()}

                {onTimeoutMember && (
                  <div>
                    {isTimedOut ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onTimeoutMember(member, null);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#D97706] transition-colors hover:bg-[#FEF3C7] dark:text-[#FBBF24] dark:hover:bg-[#3A2B11]"
                      >
                        <span className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5" />
                          <span>Remove Timeout</span>
                        </span>
                        <span className="font-mono text-[10px] tabular-nums">
                          {Math.max(
                            1,
                            Math.ceil((timeoutUntilMs - Date.now()) / 60000)
                          )}
                          m
                        </span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => setTimeoutPickerOpen((v) => !v)}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#B45309] transition-colors hover:bg-[#FEF3C7] dark:text-[#FCD34D] dark:hover:bg-[#3A2B11]"
                        >
                          <span className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5" />
                            <span>Timeout</span>
                          </span>
                          <span className="font-mono text-[10px] opacity-75">
                            {timeoutPickerOpen ? 'Hide' : 'Select'}
                          </span>
                        </button>
                        {timeoutPickerOpen && (
                          <div className="mt-1 grid grid-cols-4 gap-1 px-2 pb-1">
                            {TIMEOUT_PRESETS.map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => {
                                  onTimeoutMember(member, p.minutes);
                                  onClose();
                                }}
                                className="rounded-md border border-[#11131C]/30 bg-[#FEF3C7] py-1 font-mono text-[10px] font-extrabold text-[#92400E] hover:bg-[#FDE047] dark:border-[#6B501B] dark:bg-[#2F2410] dark:text-[#FDE047] dark:hover:bg-[#4A3817]"
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {onKickMember && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onKickMember(member);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold text-[#EA580C] transition-colors hover:bg-[#FFEDD5] dark:text-[#FB923C] dark:hover:bg-[#3B2112]"
                  >
                    <span>Kick</span>
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}

                {onBanMember && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onBanMember(member);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-extrabold text-[#E11D48] transition-colors hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]"
                  >
                    <span>Ban</span>
                    <Gavel className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </>
          )}

          {!canModerateTarget && hasRolesSection && (
            <>
              <div className="my-1.5 h-[1px] bg-[#11131C]/15 dark:bg-white/10" />
              <div className="px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider text-[#4B5270] uppercase dark:text-[#8E98C2]">
                {serverName ? `${serverName} · Roles` : 'Roles'}
              </div>
              <div className="mt-0.5">{renderRolesPicker()}</div>
            </>
          )}

          {!member.isBot && (
            <>
              <div className="my-1.5 h-[1px] bg-[#11131C]/15 dark:bg-white/10" />

              {/* Block / Unblock */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleBlock(member, isBlocked);
                  onClose();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-extrabold transition-colors ${
                  isBlocked
                    ? 'text-[#15803D] hover:bg-[#DCFCE7] dark:text-[#48E58B] dark:hover:bg-[#132E22]'
                    : 'text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]'
                }`}
              >
                <span>{isBlocked ? 'Unblock' : 'Block'}</span>
                {isBlocked ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <Ban className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
};
