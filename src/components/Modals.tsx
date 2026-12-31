import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronLeft,
  Copy,
  Crop,
  Hash,
  ImagePlus,
  Keyboard,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Mic,
  MonitorUp,
  Palette,
  Plus,
  Receipt,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { uploadProfileMedia } from '../lib/supabaseStorage';
import {
  DEFAULT_VOICE_KEYBIND_SETTINGS,
  VoiceKeybindSettings,
  formatKeyCodeLabel,
} from '../utils/voiceKeybinds';
import {
  ChannelPermissionRole,
  DiscordServer,
  MemberPresence,
  PresenceStatus,
  PurchaseInvoice,
  UserProfile,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  OnboardingDraft,
  sanitizeUsername,
  validateProfileDraft,
} from '../utils/onboardingValidation';
import { ThemeMode } from '../utils/theme';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { ChannelPermissionPicker } from './EditChannelModal';
import { ImageCropModal, dataUrlToFile } from './ImageCropModal';
import { VcoinLogoIcon } from './QuestsView';
import {
  PROFILE_THEME_PRESETS,
  buildCustomProfileTheme,
  parseCustomProfileColors,
  resolveProfileThemeStyle,
} from '../utils/profileThemes';
import {
  AppWorldThemeId,
  VOSK_PLUS_THEMES,
  VoskPlusThemePreset,
} from '../utils/voskPlus';
import { AppIconPickerSection } from './AppIconPickerSection';

interface CreateChannelModalProps {
  kind: 'voice' | 'text' | 'choose';
  serverName: string;
  categoryName?: string;
  onClose: () => void;
  onCreate: (
    name: string,
    topic: string,
    kind: 'voice' | 'text',
    allowedRoles?: ChannelPermissionRole[]
  ) => void;
}

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  kind,
  serverName,
  categoryName,
  onClose,
  onCreate,
}) => {
  const [selectedKind, setSelectedKind] = useState<'voice' | 'text'>(
    kind === 'voice' ? 'voice' : 'text'
  );
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [allowedRoles, setAllowedRoles] = useState<
    ChannelPermissionRole[] | undefined
  >(undefined);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < ACCOUNT_LIMITS.CHANNEL_NAME_MIN) {
      setError('Channel name must be at least 2 characters.');
      return;
    }
    onCreate(
      trimmed,
      topic.trim() || `${serverName} channel`,
      selectedKind,
      allowedRoles
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-channel-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {selectedKind === 'voice' ? (
              <Volume2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            ) : (
              <Hash className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            )}
            <div>
              <h2
                id="create-channel-title"
                className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
              >
                {kind === 'choose'
                  ? 'Create Channel'
                  : selectedKind === 'voice'
                  ? 'Create Voice Channel'
                  : 'Create Text Channel'}
              </h2>
              {categoryName && (
                <p className="text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]">
                  in <span className="uppercase">{categoryName}</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {kind === 'choose' && (
            <div>
              <span className="mb-2 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                Channel Type
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedKind('text')}
                  aria-pressed={selectedKind === 'text'}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-all ${
                    selectedKind === 'text'
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C] bg-white text-[#11131C] hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                  }`}
                >
                  <Hash
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      selectedKind === 'text'
                        ? 'text-white'
                        : 'text-[#4B55F6] dark:text-[#8B95FF]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold">Text</p>
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        selectedKind === 'text'
                          ? 'text-white/85'
                          : 'text-[#4B5270] dark:text-[#8E98C2]'
                      }`}
                    >
                      Messages, images & GIFs
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedKind('voice')}
                  aria-pressed={selectedKind === 'voice'}
                  className={`flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-all ${
                    selectedKind === 'voice'
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF] dark:shadow-[2px_2px_0px_#06070C]'
                      : 'border-[#11131C] bg-white text-[#11131C] hover:bg-[#ECEEFF] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                  }`}
                >
                  <Volume2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      selectedKind === 'voice'
                        ? 'text-white'
                        : 'text-[#4B55F6] dark:text-[#8B95FF]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold">Voice</p>
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        selectedKind === 'voice'
                          ? 'text-white/85'
                          : 'text-[#4B5270] dark:text-[#8E98C2]'
                      }`}
                    >
                      Hang out with voice & video
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="channel-name-input"
              className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
            >
              Channel Name
            </label>
            <input
              id="channel-name-input"
              type="text"
              autoFocus
              maxLength={ACCOUNT_LIMITS.CHANNEL_NAME_MAX}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder={selectedKind === 'voice' ? 'Lounge' : 'general-chat'}
              className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:shadow-[2px_2px_0px_#06070C]"
            />
            {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">{error}</p>}
          </div>

          {selectedKind === 'text' && (
            <div>
              <label
                htmlFor="channel-topic-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
              >
                Topic (optional)
              </label>
              <input
                id="channel-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What is this channel about?"
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:shadow-[2px_2px_0px_#06070C]"
              />
            </div>
          )}

          <ChannelPermissionPicker
            kind={selectedKind}
            value={allowedRoles}
            onChange={setAllowedRoles}
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ink-btn rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
            >
              Create Channel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CreateServerModalProps {
  onClose: () => void;
  onCreate: (name: string) => void;
  onJoinByInvite: (inviteInput: string) => Promise<string | null>;
}

export const CreateServerModal: React.FC<CreateServerModalProps> = ({
  onClose,
  onCreate,
  onJoinByInvite,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < ACCOUNT_LIMITS.SERVER_NAME_MIN) {
      setError('Server name must be at least 2 characters.');
      return;
    }
    onCreate(trimmed);
    onClose();
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) {
      setError('Paste an invite link or code to join.');
      return;
    }
    setJoining(true);
    setError('');
    try {
      const errMsg = await onJoinByInvite(inviteInput);
      if (errMsg) {
        setError(errMsg);
      } else {
        onClose();
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-server-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <h2
            id="create-server-title"
            className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
          >
            {tab === 'create' ? 'Create a Private Server' : 'Join a Server'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-1 dark:border-[#323958] dark:bg-[#151928]">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-extrabold transition-colors ${
              tab === 'create'
                ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]'
                : 'text-[#3B4260] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]'
            }`}
          >
            Create New
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-extrabold transition-colors ${
              tab === 'join'
                ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]'
                : 'text-[#3B4260] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]'
            }`}
          >
            Join by Invite
          </button>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
            <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
              New servers are private to you until you share the invite link with
              friends.
            </p>
            <div>
              <label
                htmlFor="srv-name-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
              >
                Server Name
              </label>
              <input
                id="srv-name-input"
                type="text"
                autoFocus
                maxLength={ACCOUNT_LIMITS.SERVER_NAME_MAX}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="Gaming Squad"
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:shadow-[2px_2px_0px_#06070C]"
              />
              {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">{error}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="ink-btn rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C]"
              >
                Create Server
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleJoinSubmit(e)} className="mt-5 space-y-4">
            <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
              Enter an invite link or code shared by a friend to join their
              server.
            </p>
            <div>
              <label
                htmlFor="srv-invite-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
              >
                Invite Link or Code
              </label>
              <input
                id="srv-invite-input"
                type="text"
                autoFocus
                value={inviteInput}
                onChange={(e) => {
                  setInviteInput(e.target.value);
                  setError('');
                }}
                placeholder="e.g. k7m2x9p4 or https://.../?invite=k7m2x9p4"
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 font-mono text-xs font-bold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2] dark:shadow-[2px_2px_0px_#06070C]"
              />
              {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48] dark:text-[#FB7185]">{error}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={joining}
                className="ink-btn rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
              >
                {joining ? 'Joining...' : 'Join Server'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

interface ServerInviteModalProps {
  server: DiscordServer;
  friends: MemberPresence[];
  onSendDmInvite: (peerUid: string, inviteUrl: string) => void;
  onClose: () => void;
}

export const ServerInviteModal: React.FC<ServerInviteModalProps> = ({
  server,
  friends,
  onSendDmInvite,
  onClose,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [sentTo, setSentTo] = useState<string[]>([]);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?invite=${server.inviteCode}`
      : `/?invite=${server.inviteCode}`;

  const copyText = async (text: string, kind: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'link') {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-invite-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            <h2
              id="server-invite-title"
              className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
            >
              Invite Friends to {server.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
          Share this link or invite code so friends can join this server.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <p className="mb-1 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase dark:text-[#8E98C2]">
              Server Invite Link
            </p>
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:shadow-[2px_2px_0px_#06070C]">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                aria-label="Server invite link"
                className="min-w-0 flex-1 bg-transparent px-2 font-mono text-xs font-bold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
              />
              <button
                type="button"
                onClick={() => void copyText(inviteUrl, 'link')}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase dark:text-[#8E98C2]">
              Invite Code
            </p>
            <div className="flex items-center justify-between rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#242A42]">
              <span className="font-mono text-sm font-extrabold text-[#4B55F6] dark:text-[#8B95FF]">
                {server.inviteCode}
              </span>
              <button
                type="button"
                onClick={() => void copyText(server.inviteCode, 'code')}
                className="rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1 text-xs font-extrabold text-[#11131C] hover:bg-[#A5AEFF] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:hover:bg-[#4B55F6]"
              >
                {copiedCode ? 'Copied!' : 'Copy Code'}
              </button>
            </div>
          </div>
        </div>

        {friends.length > 0 && (
          <div className="mt-4 border-t-2 border-[#11131C]/15 pt-4 dark:border-[#323958]">
            <p className="mb-2 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase dark:text-[#8E98C2]">
              Send directly to a friend
            </p>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {friends.map((friend) => {
                const alreadySent = sentTo.includes(friend.uid);
                return (
                  <li
                    key={friend.uid}
                    className="flex items-center justify-between rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#242A42]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={friend.avatar}
                        alt={friend.displayName}
                        className="h-7 w-7 rounded-full border-[1.5px] border-[#11131C] object-cover dark:border-[#07090E]"
                      />
                      <span className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        {friend.displayName}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={alreadySent}
                      onClick={() => {
                        onSendDmInvite(friend.uid, inviteUrl);
                        setSentTo((prev) => [...prev, friend.uid]);
                      }}
                      className="rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] px-2.5 py-1 text-[11px] font-extrabold text-white disabled:bg-[#48E58B] disabled:text-[#11131C] dark:border-[#07090E]"
                    >
                      {alreadySent ? 'Sent!' : 'Invite'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

interface AddFriendModalProps {
  selfUid: string;
  members: MemberPresence[];
  existingPeerUids: Set<string>;
  onSendRequest: (targetUid: string) => Promise<void>;
  onClose: () => void;
}

export const AddFriendModal: React.FC<AddFriendModalProps> = ({
  selfUid,
  members,
  existingPeerUids,
  onSendRequest,
  onClose,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const normalized = usernameInput.trim().toLowerCase().replace(/^@+/, '');
  const otherMembers = members.filter((m) => m.uid !== selfUid);
  const filtered = normalized
    ? otherMembers.filter(
        (m) =>
          m.username.includes(normalized) ||
          m.displayName.toLowerCase().includes(normalized)
      )
    : otherMembers;

  const handleDirectSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const match = otherMembers.find((m) => m.username === normalized);
    if (!match) {
      setFeedback('No registered user found with that exact username.');
      return;
    }
    if (existingPeerUids.has(match.uid)) {
      setFeedback('You already have a connection or pending request with this user.');
      return;
    }
    await onSendRequest(match.uid);
    setFeedback(`Friend request sent to @${match.username}!`);
    setUsernameInput('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-friend-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <h2
            id="add-friend-title"
            className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
          >
            Add Friend
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
          Enter a member&apos;s username or pick from registered users below.
        </p>

        <form onSubmit={handleDirectSend} className="mt-4 flex gap-2">
          <input
            type="text"
            value={usernameInput}
            onChange={(e) => {
              setUsernameInput(e.target.value);
              setFeedback(null);
            }}
            placeholder="Enter a username..."
            className="h-10 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 text-sm font-medium text-[#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
          />
          <button
            type="submit"
            className="ink-btn shrink-0 rounded-lg bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C]"
          >
            Send Request
          </button>
        </form>

        {feedback && (
          <p className="mt-2 text-xs font-bold text-[#4B55F6] dark:text-[#8B95FF]">{feedback}</p>
        )}

        <div className="mt-4 max-h-52 space-y-1.5 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
              No other registered users match right now.
            </p>
          ) : (
            filtered.map((member) => {
              const alreadyConnected = existingPeerUids.has(member.uid);
              return (
                <div
                  key={member.uid}
                  className="flex items-center justify-between rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#242A42]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={member.avatar}
                      alt={member.displayName}
                      className="h-8 w-8 rounded-full border-[1.5px] border-[#11131C] object-cover dark:border-[#07090E]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        {member.displayName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#4B5270] dark:text-[#8E98C2]">
                        @{member.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyConnected}
                    onClick={() => void onSendRequest(member.uid)}
                    className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] disabled:bg-white disabled:opacity-50 dark:border-[#07090E] dark:disabled:bg-[#171B2A] dark:disabled:text-[#8E98C2]"
                  >
                    <UserPlus className="h-3 w-3" />
                    <span>{alreadyConnected ? 'Added' : 'Add'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface QuickSearchModalProps {
  servers: DiscordServer[];
  members: MemberPresence[];
  selfUid: string;
  onClose: () => void;
  onJumpChannel: (
    serverId: string,
    channelId: string,
    kind: 'voice' | 'text'
  ) => void;
  onJumpDm: (peerUid: string) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  servers,
  members,
  selfUid,
  onClose,
  onJumpChannel,
  onJumpDm,
}) => {
  const [queryText, setQueryText] = useState('');
  const q = queryText.trim().toLowerCase();

  const channelItems = servers.flatMap((srv) => [
    ...srv.textChannels.map((tc) => ({
      serverId: srv.id,
      serverName: srv.name,
      channelId: tc.id,
      channelName: tc.name,
      kind: 'text' as const,
    })),
    ...srv.voiceChannels.map((vc) => ({
      serverId: srv.id,
      serverName: srv.name,
      channelId: vc.id,
      channelName: vc.name,
      kind: 'voice' as const,
    })),
  ]);

  const matchedChannels = q
    ? channelItems.filter(
        (i) =>
          i.channelName.toLowerCase().includes(q) ||
          i.serverName.toLowerCase().includes(q)
      )
    : channelItems;

  const matchedMembers = members
    .filter((m) => m.uid !== selfUid)
    .filter(
      (m) =>
        !q ||
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick switcher"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#11131C]/55 p-4 pt-20 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-lg overflow-hidden rounded-2xl bg-[#DCE0FF] dark:bg-[#1E2336]">
        <div className="flex items-center gap-2.5 border-b-2 border-[#11131C] bg-white px-4 py-3 dark:border-[#323958] dark:bg-[#151928]">
          <Search className="h-4 w-4 text-[#11131C] dark:text-[#8E98C2]" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Where would you like to go?"
            className="flex-1 bg-transparent text-sm font-medium text-[#11131C] focus:outline-none dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-7 w-7 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2">
          {matchedMembers.map((member) => (
            <li key={member.uid}>
              <button
                type="button"
                onClick={() => {
                  onJumpDm(member.uid);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-bold text-[#11131C] hover:bg-[#A5AEFF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
              >
                <span className="flex items-center gap-2.5">
                  <img
                    src={member.avatar}
                    alt={member.displayName}
                    className="h-6 w-6 rounded-full border border-[#11131C] object-cover dark:border-[#07090E]"
                  />
                  <span>{member.displayName}</span>
                </span>
                <span className="font-mono text-xs text-[#3B4260] dark:text-[#8E98C2]">
                  @{member.username}
                </span>
              </button>
            </li>
          ))}

          {matchedChannels.map((item) => (
            <li key={`${item.serverId}-${item.channelId}`}>
              <button
                type="button"
                onClick={() => {
                  onJumpChannel(item.serverId, item.channelId, item.kind);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-bold text-[#11131C] hover:bg-[#A5AEFF] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
              >
                <span className="flex items-center gap-2.5">
                  {item.kind === 'voice' ? (
                    <Volume2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
                  ) : (
                    <Hash className="h-4 w-4 text-[#3B4260] dark:text-[#8E98C2]" />
                  )}
                  <span>{item.channelName}</span>
                </span>
                <span className="text-xs font-semibold text-[#3B4260] dark:text-[#8E98C2]">
                  {item.serverName}
                </span>
              </button>
            </li>
          ))}

          {matchedMembers.length === 0 && matchedChannels.length === 0 && (
            <li className="py-8 text-center text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
              No channels or members found
            </li>
          )}
        </ul>
      </div>
    </div>
  );
};

interface UserSettingsModalProps {
  profile: UserProfile;
  voiceSettings?: VoiceKeybindSettings;
  purchaseInvoices?: PurchaseInvoice[];
  vcoinBalance?: number;
  onOpenShop?: () => void;
  initialTab?:
    | 'profile'
    | 'account'
    | 'connections'
    | 'appearance'
    | 'voice'
    | 'keybinds'
    | 'notifications'
    | 'privacy'
    | 'invoices'
    | 'nitro';
  onPreviewTheme?: (mode: ThemeMode) => void;
  activeWorldTheme?: AppWorldThemeId;
  hasVoskPlus?: boolean;
  onApplyWorldTheme?: (preset: VoskPlusThemePreset) => void;
  onOpenVoskPlus?: () => void;
  onSave: (draft: OnboardingDraft) => Promise<void>;
  onSaveVoiceSettings?: (settings: VoiceKeybindSettings) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  profile,
  voiceSettings = DEFAULT_VOICE_KEYBIND_SETTINGS,
  purchaseInvoices = [],
  vcoinBalance = 0,
  onOpenShop,
  initialTab = 'profile',
  onPreviewTheme,
  activeWorldTheme = 'default',
  hasVoskPlus = false,
  onApplyWorldTheme,
  onOpenVoskPlus,
  onSave,
  onSaveVoiceSettings,
  onSignOut,
  onClose,
}) => {
  const [tab, setTab] = useState<
    | 'profile'
    | 'account'
    | 'connections'
    | 'appearance'
    | 'voice'
    | 'keybinds'
    | 'notifications'
    | 'privacy'
    | 'invoices'
    | 'nitro'
  >(initialTab);
  const [mobilePanel, setMobilePanel] = useState<'menu' | 'detail'>(() =>
    initialTab && initialTab !== 'profile' ? 'detail' : 'menu'
  );
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [settingsSearch, setSettingsSearch] = useState('');
  const [copiedInvoiceId, setCopiedInvoiceId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
    if (initialTab && initialTab !== 'profile') {
      setMobilePanel('detail');
    }
  }, [initialTab]);

  const selectSettingsTab = (nextTab: typeof tab) => {
    setTab(nextTab);
    setMobilePanel('detail');
  };

  const handleCopyInvoice = async (invoiceId: string) => {
    try {
      await navigator.clipboard.writeText(invoiceId);
      setCopiedInvoiceId(invoiceId);
      window.setTimeout(() => {
        setCopiedInvoiceId((cur) => (cur === invoiceId ? null : cur));
      }, 1800);
    } catch {
      setCopiedInvoiceId(null);
    }
  };

  const [draft, setDraft] = useState<OnboardingDraft>({
    displayName: profile.displayName,
    username: profile.username,
    avatar: profile.avatar,
    status: profile.status,
    customStatus: profile.customStatus,
    banner: profile.banner || '',
    aboutMe: profile.aboutMe || '',
    accentColor: profile.accentColor || '#4B55F6',
    profileEffect: profile.profileEffect || 'sparkle',
    profileTheme: profile.profileTheme ?? null,
    theme: profile.theme || 'periwinkle',
    soundEnabled: profile.soundEnabled ?? true,
    developerMode: profile.developerMode ?? false,
  });
  const [customThemeOpen, setCustomThemeOpen] = useState(
    Boolean(profile.profileTheme?.startsWith('custom:'))
  );
  const [customPrimaryColor, setCustomPrimaryColor] = useState(
    () => parseCustomProfileColors(profile.profileTheme).primary
  );
  const [customSecondaryColor, setCustomSecondaryColor] = useState(
    () => parseCustomProfileColors(profile.profileTheme).secondary
  );

  const [voiceDraft, setVoiceDraft] = useState<VoiceKeybindSettings>(voiceSettings);
  const [recordingKeyFor, setRecordingKeyFor] = useState<
    'ptt' | 'mute' | 'deafen' | null
  >(null);

  useEffect(() => {
    if (!recordingKeyFor) return;
    const handleCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setRecordingKeyFor(null);
        return;
      }
      const label = formatKeyCodeLabel(e.code, e.key);
      setVoiceDraft((prev) => {
        if (recordingKeyFor === 'ptt') {
          return {
            ...prev,
            pttKeyCode: e.code,
            pttKeyLabel: label,
            inputMode: 'push_to_talk',
          };
        }
        if (recordingKeyFor === 'mute') {
          return {
            ...prev,
            toggleMuteKeyCode: e.code,
            toggleMuteKeyLabel: label,
          };
        }
        return {
          ...prev,
          toggleDeafenKeyCode: e.code,
          toggleDeafenKeyLabel: label,
        };
      });
      setRecordingKeyFor(null);
    };

    window.addEventListener('keydown', handleCaptureKey, true);
    return () => window.removeEventListener('keydown', handleCaptureKey, true);
  }, [recordingKeyFor]);

  const [emailRevealed, setEmailRevealed] = useState(false);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [twoFaEnabled, setTwoFaEnabled] = useState(true);
  const [micTesting, setMicTesting] = useState(false);
  const [micTestLevel, setMicTestLevel] = useState(0);
  const [micTestDetected, setMicTestDetected] = useState(false);
  const [micTestError, setMicTestError] = useState<string | null>(null);
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedInputDeviceId, setSelectedInputDeviceId] = useState('default');
  const [micVolume, setMicVolume] = useState(85);
  const [outputVolume, setOutputVolume] = useState(90);
  const micTestStreamRef = useRef<MediaStream | null>(null);
  const micTestAudioCtxRef = useRef<AudioContext | null>(null);
  const micTestRafRef = useRef<number | null>(null);
  const micTestPeakAtRef = useRef(0);
  const micTestSmoothLevelRef = useRef(0);
  const micVolumeRef = useRef(micVolume);
  micVolumeRef.current = micVolume;

  const stopMicTest = () => {
    if (micTestRafRef.current !== null) {
      window.cancelAnimationFrame(micTestRafRef.current);
      micTestRafRef.current = null;
    }
    if (micTestStreamRef.current) {
      micTestStreamRef.current.getTracks().forEach((track) => track.stop());
      micTestStreamRef.current = null;
    }
    if (micTestAudioCtxRef.current) {
      void micTestAudioCtxRef.current.close().catch(() => undefined);
      micTestAudioCtxRef.current = null;
    }
    micTestSmoothLevelRef.current = 0;
    micTestPeakAtRef.current = 0;
    setMicTestLevel(0);
    setMicTestDetected(false);
    setMicTesting(false);
  };

  const refreshInputDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = devices.filter((d) => d.kind === 'audioinput');
      setInputDevices(audioInputs);
    } catch {
      // Ignore enumerateDevices errors
    }
  };

  const startMicTest = async (deviceIdOverride?: string) => {
    stopMicTest();
    setMicTestError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicTestError('Your browser does not support microphone testing.');
      return;
    }
    const targetDeviceId = deviceIdOverride ?? selectedInputDeviceId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(targetDeviceId && targetDeviceId !== 'default'
            ? { deviceId: { exact: targetDeviceId } }
            : {}),
        },
      });
      micTestStreamRef.current = stream;
      void refreshInputDevices();

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx({ latencyHint: 'interactive' });
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, micVolumeRef.current / 100);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.25;
      source.connect(gain);
      gain.connect(analyser);

      micTestAudioCtxRef.current = ctx;
      setMicTesting(true);
      const buf = new Uint8Array(analyser.fftSize);

      const tick = () => {
        if (!micTestStreamRef.current || !micTestAudioCtxRef.current) return;
        gain.gain.value = Math.max(0, micVolumeRef.current / 100);
        analyser.getByteTimeDomainData(buf);
        let sumSq = 0;
        let peak = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const sample = (buf[i] - 128) / 128;
          const abs = Math.abs(sample);
          if (abs > peak) peak = abs;
          sumSq += sample * sample;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        // Scale speech RMS naturally across the full bar meter (like Discord)
        const rawLevel = Math.min(1, Math.max(rms * 5.2, peak * 1.15));
        const prev = micTestSmoothLevelRef.current;
        const smoothed =
          rawLevel > prev ? prev * 0.35 + rawLevel * 0.65 : prev * 0.82 + rawLevel * 0.18;
        micTestSmoothLevelRef.current = smoothed < 0.008 ? 0 : smoothed;
        setMicTestLevel(micTestSmoothLevelRef.current);

        if (rms > 0.012 || peak > 0.05) {
          micTestPeakAtRef.current = Date.now();
          setMicTestDetected(true);
        } else if (Date.now() - micTestPeakAtRef.current > 1800) {
          setMicTestDetected(false);
        }
        micTestRafRef.current = window.requestAnimationFrame(tick);
      };
      micTestRafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      stopMicTest();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicTestError('Microphone permission denied. Allow mic access in your browser settings.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setMicTestError('No microphone detected on this device.');
      } else {
        setMicTestError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to access microphone.'
        );
      }
    }
  };

  useEffect(() => {
    if (tab === 'voice') {
      void refreshInputDevices();
    } else if (micTesting) {
      stopMicTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    return () => {
      stopMicTest();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [connectedServices, setConnectedServices] = useState({
    github: true,
    discord: false,
    spotify: true,
    steam: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [cropAvatarSrc, setCropAvatarSrc] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);

  const desktopStartupBridge =
    typeof window !== 'undefined'
      ? (
          window as unknown as {
            voskDesktop?: {
              isDesktop?: boolean;
              getAutoLaunch?: () => Promise<{ supported?: boolean; enabled?: boolean }>;
              setAutoLaunch?: (
                enabled: boolean
              ) => Promise<{ ok?: boolean; supported?: boolean; enabled?: boolean }>;
              onAutoLaunchChange?: (cb: (enabled: boolean) => void) => () => void;
            };
          }
        ).voskDesktop
      : undefined;
  const isDesktopAppShell = Boolean(desktopStartupBridge?.isDesktop);
  const canToggleAutoLaunch =
    isDesktopAppShell &&
    typeof desktopStartupBridge?.getAutoLaunch === 'function' &&
    typeof desktopStartupBridge?.setAutoLaunch === 'function';
  const [autoLaunchEnabled, setAutoLaunchEnabled] = useState(true);
  const [autoLaunchSupported, setAutoLaunchSupported] = useState(true);
  const [autoLaunchSaving, setAutoLaunchSaving] = useState(false);

  useEffect(() => {
    if (!canToggleAutoLaunch || !desktopStartupBridge?.getAutoLaunch) return;
    let active = true;
    void desktopStartupBridge
      .getAutoLaunch()
      .then((res) => {
        if (!active || !res) return;
        if (typeof res.enabled === 'boolean') setAutoLaunchEnabled(res.enabled);
        if (typeof res.supported === 'boolean') setAutoLaunchSupported(res.supported);
      })
      .catch(() => undefined);

    const unsub = desktopStartupBridge.onAutoLaunchChange?.((nextEnabled) => {
      if (active) setAutoLaunchEnabled(Boolean(nextEnabled));
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, [canToggleAutoLaunch, desktopStartupBridge]);

  const handleToggleAutoLaunch = async () => {
    if (!canToggleAutoLaunch || !desktopStartupBridge?.setAutoLaunch || autoLaunchSaving) {
      return;
    }
    const nextValue = !autoLaunchEnabled;
    setAutoLaunchEnabled(nextValue);
    setAutoLaunchSaving(true);
    try {
      const res = await desktopStartupBridge.setAutoLaunch(nextValue);
      if (typeof res?.enabled === 'boolean') {
        setAutoLaunchEnabled(res.enabled);
      }
    } catch {
      setAutoLaunchEnabled(!nextValue);
    } finally {
      setAutoLaunchSaving(false);
    }
  };

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !recordingKeyFor && !cropAvatarSrc) {
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose, recordingKeyFor, cropAvatarSrc]);

  const handleApplyCroppedAvatar = async (croppedDataUrl: string) => {
    setCropAvatarSrc(null);
    setError(null);
    setUploadingAvatar(true);
    try {
      const croppedFile = dataUrlToFile(croppedDataUrl, 'profile-avatar');
      const uploadedUrl = await uploadProfileMedia(
        croppedFile,
        profile.uid,
        'avatar'
      );
      setDraft((d) => ({ ...d, avatar: uploadedUrl }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to upload cropped avatar to Cloudflare R2.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUploadFile = async (
    file: File | undefined,
    kind: 'avatar' | 'banner'
  ) => {
    if (!file) return;
    setError(null);

    if (kind === 'avatar') {
      const isImage =
        file.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
      if (!isImage) {
        setError('Please select an image file for your avatar.');
        return;
      }
      const isGif =
        file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
      if (!isGif) {
        try {
          const rawDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () =>
              reject(new Error('Failed to read image file.'));
            reader.readAsDataURL(file);
          });
          if (!rawDataUrl) {
            setError('Unable to read that image file.');
            return;
          }
          setCropAvatarSrc(rawDataUrl);
          return;
        } catch {
          setError('Unable to read that image file.');
          return;
        }
      }
    }

    if (kind === 'avatar') setUploadingAvatar(true);
    else setUploadingBanner(true);

    try {
      const uploadedUrl = await uploadProfileMedia(file, profile.uid, kind);
      setDraft((d) =>
        kind === 'avatar'
          ? { ...d, avatar: uploadedUrl }
          : { ...d, banner: uploadedUrl }
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to upload image file.'
      );
    } finally {
      if (kind === 'avatar') setUploadingAvatar(false);
      else setUploadingBanner(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateProfileDraft(draft);
    if (v.displayName || v.username || v.avatar) {
      setError(v.displayName || v.username || v.avatar || 'Invalid input.');
      return;
    }
    setSaving(true);
    try {
      onSaveVoiceSettings?.(voiceDraft);
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const ANIMATED_VIBES = [
    '⚡ Gaming & Hacking',
    '🔥 Leveling Up',
    '🎧 Vibing to Music',
    '☕ Coding & Coffee',
    '🌙 AFK / Late Night',
    '👑 Server Owner',
  ];

  const PROFILE_EFFECTS = [
    { id: 'sparkle', label: '✨ Cyberpunk Sparkle', desc: 'Floating neon particles' },
    { id: 'nebula', label: '🌌 Nebula Stars', desc: 'Cosmic sparkling aura' },
    { id: 'flame', label: '🔥 Neon Flame', desc: 'Warm animated energy' },
    { id: 'crown', label: '👑 Royal Crown', desc: 'Elite member glow' },
  ];

  const ACCENT_COLORS = [
    { id: '#4B55F6', label: 'Periwinkle Blue', bg: '#4B55F6' },
    { id: '#48E58B', label: 'Matrix Emerald', bg: '#48E58B' },
    { id: '#F43F5E', label: 'Crimson Rose', bg: '#F43F5E' },
    { id: '#F59E0B', label: 'Amber Gold', bg: '#F59E0B' },
    { id: '#8B5CF6', label: 'Electric Purple', bg: '#8B5CF6' },
    { id: '#EC4899', label: 'Hot Pink', bg: '#EC4899' },
  ];

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: typeof tab;
      label: string;
      icon: React.FC<{ className?: string }>;
      badge?: string | number;
      accent?: 'default' | 'danger' | 'green';
    }>;
  }> = [
    {
      label: 'User Settings',
      items: [
        { id: 'profile', label: 'Profile', icon: User },
        { id: 'account', label: 'Security', icon: Shield },
        { id: 'connections', label: 'Connections', icon: Link2 },
      ],
    },
    {
      label: 'App Settings',
      items: [
        { id: 'appearance', label: 'Appearance', icon: Palette },
        { id: 'voice', label: 'Voice & Media', icon: Mic },
        { id: 'keybinds', label: 'Keybinds', icon: Keyboard },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'privacy', label: 'Privacy & Safety', icon: Lock },
      ],
    },
    {
      label: 'Billing & Plus',
      items: [
        {
          id: 'invoices',
          label: 'Invoices',
          icon: Receipt,
          badge: purchaseInvoices.length > 0 ? purchaseInvoices.length : undefined,
          accent: 'green',
        },
        { id: 'nitro', label: 'Voskchat Plus', icon: Zap, accent: 'danger' },
      ],
    },
  ];

  const normalizedSearch = settingsSearch.trim().toLowerCase();
  const filteredNavGroups = navGroups
    .map((g) => ({
      ...g,
      items: normalizedSearch
        ? g.items.filter((item) => {
            if (item.label.toLowerCase().includes(normalizedSearch)) return true;
            if (
              item.id === 'notifications' &&
              ['startup', 'boot', 'launch', 'windows', 'desktop', 'sound'].some((kw) =>
                kw.includes(normalizedSearch) || normalizedSearch.includes(kw)
              )
            ) {
              return true;
            }
            return false;
          })
        : g.items,
    }))
    .filter((g) => g.items.length > 0);

  const tabMeta: Record<typeof tab, { title: string; subtitle: string }> = {
    profile: {
      title: 'Profile',
      subtitle: 'Identity, avatar and theme — this is how you pop out to everyone else.',
    },
    account: {
      title: 'Security',
      subtitle: 'Manage your account credentials, contact visibility and 2FA protection.',
    },
    connections: {
      title: 'Connections',
      subtitle: 'Link external accounts to display activity and badges on your profile.',
    },
    appearance: {
      title: 'Appearance',
      subtitle: 'Tune your visual theme, world palette, app icon and developer options.',
    },
    voice: {
      title: 'Voice & Media',
      subtitle: 'Choose your mic, speaker devices, volume levels and input mode.',
    },
    keybinds: {
      title: 'Keybinds',
      subtitle: 'Assign quick keyboard shortcuts for push-to-talk, mute and deafen.',
    },
    notifications: {
      title: 'Notifications',
      subtitle: 'Control sound cues and alerts across calls and messages.',
    },
    privacy: {
      title: 'Privacy & Safety',
      subtitle: 'Manage who can reach you and keep direct messages safe.',
    },
    invoices: {
      title: 'Invoices',
      subtitle: 'Browse your decoration receipts, spending summary and Invoice IDs.',
    },
    nitro: {
      title: 'Voskchat Plus',
      subtitle: 'Manage perks, custom themes and server boosts.',
    },
  };

  const statusMeta =
    draft.status === 'online'
      ? { label: 'Online', dot: 'bg-[#22C55E]', text: 'text-[#4ADE80]' }
      : draft.status === 'idle'
      ? { label: 'Idle', dot: 'bg-[#F59E0B]', text: 'text-[#FBBF24]' }
      : draft.status === 'dnd'
      ? { label: 'Do not disturb', dot: 'bg-[#EF4444]', text: 'text-[#F87171]' }
      : { label: 'Invisible', dot: 'bg-[#6B7280]', text: 'text-[#9CA3AF]' };

  const cardPreviewTheme = resolveProfileThemeStyle(draft.profileTheme);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-settings-title"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#12141B] text-[#E6E9F2]"
    >
      <div className="flex h-full w-full overflow-hidden">
        {/* Sleek Left Sidebar */}
        <aside
          aria-label="User settings navigation"
          className={`${
            mobilePanel === 'menu' ? 'flex' : 'hidden'
          } w-full shrink-0 flex-col justify-between overflow-y-auto border-r border-white/[0.06] bg-[#0F1117] px-3.5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:flex md:w-[252px] md:px-4 md:py-6`}
        >
          <div className="space-y-5">
            {/* Mobile Header */}
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 md:hidden">
              <span className="text-base font-bold tracking-tight text-white">Settings</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9CA3B5] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sidebar Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6F7689]" />
              <input
                type="text"
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                placeholder="Search"
                aria-label="Search settings"
                className="h-9 w-full rounded-lg border border-white/[0.07] bg-white/[0.03] pl-9 pr-3 text-[13px] text-white placeholder:text-[#6F7689] transition-colors focus:border-white/20 focus:bg-white/[0.05] focus:outline-none"
              />
            </div>

            {/* Grouped Navigation */}
            <div className="space-y-5">
              {filteredNavGroups.length === 0 ? (
                <p className="px-2.5 text-xs text-[#6F7689]">No matching sections.</p>
              ) : (
                filteredNavGroups.map((group) => (
                  <div key={group.label}>
                    <p className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.09em] text-[#6F7689] uppercase">
                      {group.label}
                    </p>
                    <nav aria-label={group.label} className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = tab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => selectSettingsTab(item.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                              active
                                ? 'bg-white/[0.09] font-semibold text-white'
                                : item.accent === 'danger'
                                ? 'font-medium text-[#FB7185] hover:bg-white/[0.04]'
                                : 'font-medium text-[#9CA3B5] hover:bg-white/[0.04] hover:text-white'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  active
                                    ? 'text-white'
                                    : item.accent === 'danger'
                                    ? 'text-[#FB7185]'
                                    : 'text-[#777E91]'
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {item.badge !== undefined && (
                              <span className="rounded-md bg-[#48E58B]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#48E58B] tabular-nums">
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-white/[0.06] pt-3">
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#F87171] transition-colors hover:bg-[#F87171]/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Pane */}
        <div
          className={`${
            mobilePanel === 'detail' ? 'flex' : 'hidden'
          } relative min-w-0 flex-1 flex-col overflow-hidden bg-[#161821] md:flex`}
        >
          {/* Mobile Sub-header */}
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/[0.06] px-4 md:hidden">
            <button
              type="button"
              onClick={() => setMobilePanel('menu')}
              aria-label="Back to settings menu"
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#C9CFDF] hover:bg-white/[0.06]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#9CA3B5] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Floating Desktop ESC Close Button */}
          <div className="absolute right-6 top-6 z-10 hidden flex-col items-center gap-1 md:flex">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.03] text-[#A8AFC2] transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#6F7689]">
              ESC
            </span>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 md:px-12 md:py-10 md:pr-20">
              <div className="mx-auto w-full max-w-[960px]">
                {/* Page Heading */}
                <div className="mb-8">
                  <h2
                    id="user-settings-title"
                    className="text-2xl font-bold tracking-tight text-white"
                  >
                    {tabMeta[tab].title}
                  </h2>
                  <p className="mt-1 text-[13px] text-[#8E95A8]">
                    {tabMeta[tab].subtitle}
                  </p>
                </div>

                {tab === 'profile' ? (
                  <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_292px]">
                    {/* Left Form Column */}
                    <div className="min-w-0 divide-y divide-white/[0.06]">
                      {/* Identity */}
                      <section className="space-y-4 pb-7">
                        <h3 className="text-sm font-bold text-white">Identity</h3>
                        <div>
                          <label className="mb-1.5 block text-[10px] font-semibold tracking-[0.08em] text-[#8E95A8] uppercase">
                            Display Name
                          </label>
                          <input
                            type="text"
                            maxLength={ACCOUNT_LIMITS.DISPLAY_NAME_MAX}
                            value={draft.displayName}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, displayName: e.target.value }))
                            }
                            className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0F1117] px-3.5 text-sm text-white placeholder:text-[#5F6678] transition-colors focus:border-[#7C82F8] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-[10px] font-semibold tracking-[0.08em] text-[#8E95A8] uppercase">
                            Username
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#6F7689]">
                              @
                            </span>
                            <input
                              type="text"
                              maxLength={ACCOUNT_LIMITS.USERNAME_MAX}
                              value={draft.username}
                              onChange={(e) =>
                                setDraft((d) => ({
                                  ...d,
                                  username: sanitizeUsername(e.target.value),
                                }))
                              }
                              className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0F1117] pl-8 pr-3.5 font-mono text-sm text-white placeholder:text-[#5F6678] transition-colors focus:border-[#7C82F8] focus:outline-none"
                            />
                          </div>
                          <p className="mt-1.5 text-[11px] text-[#6F7689]">
                            3–24 characters · lowercase a–z, 0–9, underscore and dot.
                          </p>
                        </div>
                      </section>

                      {/* Avatar */}
                      <section className="py-7">
                        <h3 className="mb-3.5 text-sm font-bold text-white">Avatar</h3>
                        <input
                          ref={avatarFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            void handleUploadFile(file, 'avatar');
                          }}
                        />
                        <div className="flex flex-wrap items-center gap-4">
                          <img
                            src={draft.avatar}
                            alt="Current avatar preview"
                            className="h-16 w-16 shrink-0 rounded-full border border-white/[0.1] bg-[#232635] object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={uploadingAvatar}
                                onClick={() => avatarFileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.07] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] disabled:opacity-60"
                              >
                                {uploadingAvatar ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" />
                                )}
                                <span>{uploadingAvatar ? 'Uploading...' : 'Change Avatar'}</span>
                              </button>
                              {draft.avatar && (
                                <button
                                  type="button"
                                  disabled={uploadingAvatar}
                                  onClick={() => setCropAvatarSrc(draft.avatar)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-transparent px-3 py-2 text-xs font-medium text-[#A8AFC2] transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-60"
                                >
                                  <Crop className="h-3.5 w-3.5" />
                                  <span>Crop</span>
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-[#6F7689]">
                              PNG, JPG, GIF or WebP — you can crop after picking.
                            </p>
                          </div>
                        </div>

                        <div className="mt-4">
                          <p className="mb-2 text-[11px] font-medium text-[#7D8496]">
                            Or choose a preset
                          </p>
                          <div className="flex flex-wrap items-center gap-2.5">
                            {CARTOON_AVATAR_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() =>
                                  setDraft((d) => ({ ...d, avatar: preset.image }))
                                }
                                title={preset.label}
                                className={`rounded-full p-0.5 transition-transform hover:scale-105 ${
                                  draft.avatar === preset.image
                                    ? 'ring-2 ring-[#48E58B]'
                                    : 'ring-1 ring-white/10 hover:ring-white/30'
                                }`}
                              >
                                <img
                                  src={preset.image}
                                  alt={preset.label}
                                  className="h-10 w-10 rounded-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      </section>

                      {/* Banner image */}
                      <section className="py-7">
                        <h3 className="mb-3 text-sm font-bold text-white">Banner image</h3>
                        <input
                          ref={bannerFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            void handleUploadFile(file, 'banner');
                          }}
                        />
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => bannerFileInputRef.current?.click()}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              bannerFileInputRef.current?.click();
                            }
                          }}
                          className="group relative h-24 w-full max-w-[360px] cursor-pointer overflow-hidden rounded-xl border border-white/[0.1] bg-[#0F1117] bg-cover bg-center"
                          style={{
                            backgroundImage: draft.banner
                              ? `url(${draft.banner})`
                              : cardPreviewTheme
                              ? cardPreviewTheme.cardBackground
                              : 'linear-gradient(135deg, #272A3A 0%, #151722 100%)',
                          }}
                        >
                          <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
                              <ImagePlus className="h-3.5 w-3.5" />
                              <span>{uploadingBanner ? 'Uploading...' : 'Change Banner'}</span>
                            </span>
                          </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={uploadingBanner}
                            onClick={() => bannerFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white hover:bg-white/[0.1] disabled:opacity-60"
                          >
                            {uploadingBanner ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            <span>{uploadingBanner ? 'Uploading...' : 'Upload Banner'}</span>
                          </button>
                          {draft.banner && (
                            <button
                              type="button"
                              onClick={() => setDraft((d) => ({ ...d, banner: '' }))}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#F87171]/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                          <span className="text-[11px] text-[#6F7689]">
                            PNG, JPG, GIF or WebP
                          </span>
                        </div>
                      </section>

                      {/* About me */}
                      <section className="py-7">
                        <h3 className="text-sm font-bold text-white">About me</h3>
                        <p className="mt-1 mb-3 text-xs text-[#7D8496]">
                          A short description others see in member lists and on your profile. Markdown and links are supported.
                        </p>
                        <div className="relative">
                          <textarea
                            rows={3}
                            maxLength={190}
                            value={draft.aboutMe}
                            onChange={(e) =>
                              setDraft((d) => ({ ...d, aboutMe: e.target.value }))
                            }
                            placeholder="Tell everyone a little about yourself..."
                            className="w-full resize-none rounded-lg border border-white/[0.1] bg-[#0F1117] p-3 pb-7 text-sm text-white placeholder:text-[#5F6678] transition-colors focus:border-[#7C82F8] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute bottom-2.5 right-3 font-mono text-[10px] text-[#6F7689] tabular-nums">
                            {draft.aboutMe.length}/190
                          </span>
                        </div>
                      </section>

                      {/* Custom Status / Quick Vibe */}
                      <section className="py-7">
                        <h3 className="mb-1 text-sm font-bold text-white">Custom Status</h3>
                        <p className="mb-3 text-xs text-[#7D8496]">
                          Shows as your vibe bubble on your profile card.
                        </p>
                        <input
                          type="text"
                          maxLength={ACCOUNT_LIMITS.CUSTOM_STATUS_MAX}
                          value={draft.customStatus}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, customStatus: e.target.value }))
                          }
                          placeholder="What's the vibe today?"
                          className="h-10 w-full rounded-lg border border-white/[0.1] bg-[#0F1117] px-3.5 text-sm text-white placeholder:text-[#5F6678] focus:border-[#7C82F8] focus:outline-none"
                        />
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {ANIMATED_VIBES.map((vibe) => (
                            <button
                              key={vibe}
                              type="button"
                              onClick={() => setDraft((d) => ({ ...d, customStatus: vibe }))}
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                draft.customStatus === vibe
                                  ? 'border-white/25 bg-white/[0.12] text-white'
                                  : 'border-white/[0.07] bg-white/[0.03] text-[#9CA3B5] hover:bg-white/[0.07] hover:text-white'
                              }`}
                            >
                              {vibe}
                            </button>
                          ))}
                        </div>
                      </section>

                      {/* Profile Card Theme */}
                      <section className="py-7">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-white">Profile Theme</h3>
                          <span className="text-[11px] text-[#6F7689]">Visible to everyone</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          <button
                            type="button"
                            onClick={() => {
                              setCustomThemeOpen(false);
                              setDraft((d) => ({ ...d, profileTheme: null }));
                            }}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                              !draft.profileTheme
                                ? 'border-[#48E58B]/70 bg-white/[0.08] text-white'
                                : 'border-white/[0.08] bg-[#0F1117] text-[#A8AFC2] hover:border-white/20 hover:text-white'
                            }`}
                          >
                            <span className="h-4 w-4 shrink-0 rounded-full border border-white/20 bg-[#232635]" />
                            <span className="truncate">Default</span>
                          </button>

                          {PROFILE_THEME_PRESETS.map((preset) => {
                            const active = draft.profileTheme === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => {
                                  setCustomThemeOpen(false);
                                  setCustomPrimaryColor(preset.primary);
                                  setCustomSecondaryColor(preset.secondary);
                                  setDraft((d) => ({ ...d, profileTheme: preset.id }));
                                }}
                                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                                  active
                                    ? 'border-[#48E58B]/70 bg-white/[0.08] text-white'
                                    : 'border-white/[0.08] bg-[#0F1117] text-[#A8AFC2] hover:border-white/20 hover:text-white'
                                }`}
                              >
                                <span
                                  className="h-4 w-4 shrink-0 rounded-full border border-white/15"
                                  style={{
                                    backgroundImage: `linear-gradient(135deg, ${preset.primary} 0%, ${preset.secondary} 100%)`,
                                  }}
                                />
                                <span className="truncate">{preset.name}</span>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => {
                              setCustomThemeOpen(true);
                              setDraft((d) => ({
                                ...d,
                                profileTheme: buildCustomProfileTheme(
                                  customPrimaryColor,
                                  customSecondaryColor
                                ),
                              }));
                            }}
                            className={`flex items-center gap-2 rounded-lg border border-dashed px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                              draft.profileTheme?.startsWith('custom:') || customThemeOpen
                                ? 'border-[#48E58B]/70 bg-white/[0.08] text-white'
                                : 'border-white/20 bg-[#0F1117] text-[#A5AEFF] hover:border-white/35'
                            }`}
                          >
                            <span
                              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#4B55F6] text-white"
                              style={
                                draft.profileTheme?.startsWith('custom:')
                                  ? {
                                      backgroundImage: `linear-gradient(135deg, ${customPrimaryColor} 0%, ${customSecondaryColor} 100%)`,
                                    }
                                  : undefined
                              }
                            >
                              <Plus className="h-3 w-3" />
                            </span>
                            <span className="truncate">Custom</span>
                          </button>
                        </div>

                        {customThemeOpen && (
                          <div className="mt-3 flex flex-wrap items-center gap-4 rounded-lg border border-white/[0.08] bg-[#0F1117] p-3">
                            <label className="flex items-center gap-2.5 text-xs text-[#C5CDFA]">
                              <input
                                type="color"
                                value={customPrimaryColor}
                                onChange={(e) => {
                                  const nextPrimary = e.target.value;
                                  setCustomPrimaryColor(nextPrimary);
                                  setDraft((d) => ({
                                    ...d,
                                    profileTheme: buildCustomProfileTheme(
                                      nextPrimary,
                                      customSecondaryColor
                                    ),
                                  }));
                                }}
                                className="h-8 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                              />
                              <span>
                                Top Color
                                <span className="block font-mono text-[10px] text-[#6F7689]">
                                  {customPrimaryColor.toUpperCase()}
                                </span>
                              </span>
                            </label>
                            <label className="flex items-center gap-2.5 text-xs text-[#C5CDFA]">
                              <input
                                type="color"
                                value={customSecondaryColor}
                                onChange={(e) => {
                                  const nextSecondary = e.target.value;
                                  setCustomSecondaryColor(nextSecondary);
                                  setDraft((d) => ({
                                    ...d,
                                    profileTheme: buildCustomProfileTheme(
                                      customPrimaryColor,
                                      nextSecondary
                                    ),
                                  }));
                                }}
                                className="h-8 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                              />
                              <span>
                                Bottom Color
                                <span className="block font-mono text-[10px] text-[#6F7689]">
                                  {customSecondaryColor.toUpperCase()}
                                </span>
                              </span>
                            </label>
                          </div>
                        )}
                      </section>

                      {/* Accent & Effect */}
                      <section className="space-y-5 py-7">
                        <div>
                          <h3 className="mb-2.5 text-sm font-bold text-white">Accent Color</h3>
                          <div className="flex flex-wrap gap-2">
                            {ACCENT_COLORS.map((col) => (
                              <button
                                key={col.id}
                                type="button"
                                onClick={() => setDraft((d) => ({ ...d, accentColor: col.id }))}
                                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                  draft.accentColor === col.id
                                    ? 'border-white/40 bg-white/[0.1] text-white'
                                    : 'border-white/[0.08] bg-[#0F1117] text-[#A8AFC2] hover:border-white/20 hover:text-white'
                                }`}
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: col.bg }}
                                />
                                <span>{col.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <h3 className="mb-2.5 text-sm font-bold text-white">Profile Effect</h3>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {PROFILE_EFFECTS.map((eff) => (
                              <button
                                key={eff.id}
                                type="button"
                                onClick={() => setDraft((d) => ({ ...d, profileEffect: eff.id }))}
                                className={`flex flex-col rounded-lg border px-3 py-2.5 text-left transition-colors ${
                                  draft.profileEffect === eff.id
                                    ? 'border-[#7C82F8]/70 bg-[#4B55F6]/15 text-white'
                                    : 'border-white/[0.08] bg-[#0F1117] text-[#A8AFC2] hover:border-white/20 hover:text-white'
                                }`}
                              >
                                <span className="text-xs font-semibold">{eff.label}</span>
                                <span className="text-[11px] text-[#7D8496]">{eff.desc}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </section>

                      {/* Purchases shortcut */}
                      <section className="pt-7">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#101219] p-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#48E58B]/10 text-[#48E58B]">
                              <Receipt className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-xs font-semibold text-white">
                                Shop Purchases &amp; Invoices ({purchaseInvoices.length})
                              </p>
                              <p className="font-mono text-[11px] text-[#7D8496]">
                                {purchaseInvoices[0]
                                  ? `Latest: ${purchaseInvoices[0].itemName} · ${purchaseInvoices[0].invoiceId}`
                                  : 'View your Vcoin decoration receipts and Invoice IDs'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab('invoices')}
                            className="rounded-lg border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.12]"
                          >
                            View Invoices
                          </button>
                        </div>
                      </section>
                    </div>

                    {/* Right Sticky Live Preview Column */}
                    <div className="lg:sticky lg:top-2 lg:self-start">
                      <p className="mb-2.5 text-[10px] font-semibold tracking-[0.09em] text-[#7D8496] uppercase">
                        Preview
                      </p>
                      <div
                        style={
                          cardPreviewTheme
                            ? {
                                backgroundImage: cardPreviewTheme.cardBackground,
                                color: cardPreviewTheme.textColor,
                                borderColor: cardPreviewTheme.surfaceBorder,
                              }
                            : undefined
                        }
                        className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#101218] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.75)]"
                      >
                        {/* Preview Banner */}
                        <div
                          className="h-24 w-full bg-cover bg-center"
                          style={{
                            backgroundImage: draft.banner
                              ? `url(${draft.banner})`
                              : `linear-gradient(135deg, ${draft.accentColor || '#4B55F6'}88 0%, #1F1B2E 100%)`,
                          }}
                        />

                        <div className="px-4 pb-4">
                          {/* Avatar + Status + Vibe Bubble */}
                          <div className="-mt-9 flex items-end gap-2.5">
                            <div className="relative shrink-0">
                              <img
                                src={draft.avatar}
                                alt={draft.displayName}
                                className="h-[68px] w-[68px] rounded-full border-4 border-[#101218] bg-[#232635] object-cover"
                              />
                              <span
                                className={`absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-[3px] border-[#101218] ${statusMeta.dot}`}
                              />
                            </div>
                            <div className="mb-2 min-w-0 flex-1">
                              <div className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/[0.1] bg-[#1A1D27]/95 px-2.5 py-1 text-[11px] text-[#C9CFDF] shadow-sm">
                                <span className="truncate">
                                  {draft.customStatus || "What's the vibe today?"}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Name & Handle */}
                          <div className="mt-3">
                            <p
                              style={cardPreviewTheme ? { color: cardPreviewTheme.textColor } : undefined}
                              className="truncate text-base font-bold leading-tight text-white"
                            >
                              {draft.displayName || 'Your Name'}
                            </p>
                            <p
                              style={cardPreviewTheme ? { color: cardPreviewTheme.subTextColor } : undefined}
                              className="mt-0.5 truncate text-xs text-[#9CA3B5]"
                            >
                              @{draft.username || 'you'} ·{' '}
                              <span className={cardPreviewTheme ? '' : statusMeta.text}>
                                {statusMeta.label}
                              </span>
                            </p>
                          </div>

                          {/* Bio Snippet */}
                          {draft.aboutMe.trim() && (
                            <p
                              style={cardPreviewTheme ? { color: cardPreviewTheme.subTextColor } : undefined}
                              className="mt-3 line-clamp-3 border-t border-white/[0.07] pt-3 text-xs leading-relaxed text-[#B6BCCF]"
                            >
                              {draft.aboutMe}
                            </p>
                          )}

                          {/* Quick message bar visual */}
                          <div className="mt-3.5 rounded-lg border border-white/[0.08] bg-black/25 px-3 py-2 text-xs text-[#6F7689]">
                            Message @{draft.username || 'you'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : tab === 'account' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8C93A6] uppercase">
                    Account Information
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3.5">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#8C93A6]">Username</p>
                        <p className="mt-0.5 truncate font-mono text-sm font-semibold text-white">
                          @{draft.username}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                        Verified Tag
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3.5">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#8C93A6]">Email Address</p>
                        <p className="mt-0.5 truncate font-mono text-sm font-medium text-white">
                          {emailRevealed ? profile.email : '••••••••••••@gmail.com'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEmailRevealed(!emailRevealed)}
                        className="shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#DDE2EE] transition-colors hover:bg-white/[0.1] hover:text-white"
                      >
                        {emailRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#8C93A6]">Phone Number</p>
                        <p className="mt-0.5 truncate font-mono text-sm font-medium text-white">
                          {phoneRevealed ? '+1 (555) 382-9028' : '+1 ••••••••• 9028'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPhoneRevealed(!phoneRevealed)}
                        className="shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#DDE2EE] transition-colors hover:bg-white/[0.1] hover:text-white"
                      >
                        {phoneRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Password & Authentication
                  </h3>
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-white">Two-Factor Authentication (2FA)</p>
                      <p className="mt-0.5 text-xs text-[#8C93A6]">Protect your server ownership with authenticator app.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTwoFaEnabled(!twoFaEnabled)}
                      className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        twoFaEnabled
                          ? 'border-emerald-400/25 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                          : 'border-rose-400/25 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                      }`}
                    >
                      {twoFaEnabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.04] p-5">
                  <h3 className="text-sm font-semibold text-rose-400">
                    Account Management
                  </h3>
                  <p className="mt-1 text-xs text-[#9CA3B5]">
                    Disable your account or permanently delete your Voskchat profile and messages.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/25 hover:text-rose-200"
                    >
                      Disable Account
                    </button>
                  </div>
                </div>
              </div>
            ) : tab === 'connections' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Connected Accounts & Integrations
                  </h3>
                  <p className="mt-1 text-xs text-[#8C93A6]">
                    Link your external accounts to display badges on your profile card.
                  </p>

                  <div className="mt-4 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#101218]">
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black text-xs font-bold text-white ring-1 ring-white/10">
                          GH
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white">GitHub</p>
                          <p className="truncate text-[11px] text-[#48E58B]">
                            {connectedServices.github ? 'Connected successfully' : 'Not connected'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, github: !s.github }))
                        }
                        className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          connectedServices.github
                            ? 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-300'
                            : 'border-emerald-400/20 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                        }`}
                      >
                        {connectedServices.github ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#5865F2] text-xs font-bold text-white">
                          DC
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white">Discord</p>
                          <p className="truncate text-[11px] text-[#8C93A6]">
                            {connectedServices.discord ? 'Synced roles & friends' : 'Sync roles & friends'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, discord: !s.discord }))
                        }
                        className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          connectedServices.discord
                            ? 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-300'
                            : 'border-emerald-400/20 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                        }`}
                      >
                        {connectedServices.discord ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1DB954] text-xs font-bold text-white">
                          SP
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white">Spotify</p>
                          <p className="truncate text-[11px] text-[#48E58B]">
                            {connectedServices.spotify ? 'Display listening activity' : 'Not connected'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, spotify: !s.spotify }))
                        }
                        className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          connectedServices.spotify
                            ? 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-300'
                            : 'border-emerald-400/20 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                        }`}
                      >
                        {connectedServices.spotify ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'appearance' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Theme & Style Mode
                  </h3>
                  <p className="mt-1 text-xs text-[#8C93A6]">
                    Select your custom app interface aesthetic.
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((d) => ({ ...d, theme: 'periwinkle' }));
                        onPreviewTheme?.('light');
                        if (activeWorldTheme === 'purple_glass') {
                          onApplyWorldTheme?.(VOSK_PLUS_THEMES[0]);
                        }
                      }}
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                        draft.theme === 'periwinkle' && activeWorldTheme !== 'purple_glass'
                          ? 'border-[#636BFF] bg-[#4B55F6]/20 text-white'
                          : 'border-white/[0.07] bg-[#101218] text-[#B8BFD1] hover:border-white/[0.15] hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-semibold">Periwinkle Light</span>
                      <span className="mt-0.5 text-[11px] opacity-75">Bright studio periwinkle &amp; crisp ink</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((d) => ({ ...d, theme: 'midnight' }));
                        onPreviewTheme?.('dark');
                        if (activeWorldTheme === 'purple_glass') {
                          onApplyWorldTheme?.(VOSK_PLUS_THEMES[0]);
                        }
                      }}
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                        draft.theme === 'midnight' && activeWorldTheme !== 'purple_glass'
                          ? 'border-[#48E58B]/60 bg-[#48E58B]/10 text-white'
                          : 'border-white/[0.07] bg-[#101218] text-[#B8BFD1] hover:border-white/[0.15] hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-semibold">Midnight Dark</span>
                      <span className="mt-0.5 text-[11px] opacity-75">Deep slate night mode &amp; emerald accents</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const pg = VOSK_PLUS_THEMES.find((t) => t.id === 'purple_glass');
                        setDraft((d) => ({ ...d, theme: 'midnight' }));
                        onPreviewTheme?.('dark');
                        if (pg) {
                          onApplyWorldTheme?.(pg);
                        }
                      }}
                      className={`relative flex flex-col overflow-hidden rounded-xl border p-3.5 text-left backdrop-blur-md transition-colors ${
                        activeWorldTheme === 'purple_glass'
                          ? 'border-[#C4B5FD] bg-gradient-to-br from-[#4C1D95]/80 via-[#2E1065]/75 to-[#160A2B]/90 text-white'
                          : 'border-[#A78BFA]/25 bg-gradient-to-br from-[#2E1065]/50 to-[#160A2B]/70 text-[#E9D5FF] hover:border-[#C084FC]/50'
                      }`}
                    >
                      <span className="text-xs font-semibold">Purple Glass</span>
                      <span className="mt-0.5 text-[11px] opacity-75">Frosted obsidian-violet glass UI</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                        <Palette className="h-4 w-4 text-[#A5AEFF]" />
                        <span>World Themes ({VOSK_PLUS_THEMES.length})</span>
                      </h3>
                      <p className="mt-1 text-xs text-[#8C93A6]">
                        Recolor the entire app in both Light and Dark mode. Pick any world below to apply instantly.
                      </p>
                    </div>
                    {activeWorldTheme !== 'default' && onApplyWorldTheme && (
                      <button
                        type="button"
                        onClick={() => onApplyWorldTheme(VOSK_PLUS_THEMES[0])}
                        className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-[11px] font-medium text-[#DDE2EE] transition-colors hover:bg-white/[0.1] hover:text-white"
                      >
                        Reset to Classic
                      </button>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {VOSK_PLUS_THEMES.map((preset) => {
                      const isActive = activeWorldTheme === preset.id;
                      const locked = preset.requiresVoskPlus && !hasVoskPlus;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenVoskPlus?.();
                              return;
                            }
                            onApplyWorldTheme?.(preset);
                          }}
                          className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                            isActive
                              ? 'border-[#48E58B]/60 bg-[#48E58B]/[0.08] text-white'
                              : 'border-white/[0.07] bg-[#101218] text-[#B8BFD1] hover:border-white/[0.16] hover:bg-white/[0.03]'
                          }`}
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-gradient-to-br ${preset.previewAtmosphereClass}`}
                          >
                            {isActive ? (
                              <Check className="h-4 w-4 text-white drop-shadow" />
                            ) : locked ? (
                              <Lock className="h-3.5 w-3.5 text-white/80" />
                            ) : null}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-semibold text-white">
                                {preset.name}
                              </span>
                              <span className="shrink-0 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9CA5C9]">
                                {isActive ? 'Active' : locked ? 'Vosk+' : preset.requiresVoskPlus ? 'Ready' : 'Free'}
                              </span>
                            </div>
                            <p className="truncate text-[10px] text-[#8C93A6]">
                              {preset.subtitle}
                            </p>
                            <div className="mt-1 flex items-center gap-1">
                              {preset.swatchClasses.map((swatch, idx) => (
                                <span
                                  key={idx}
                                  className={`h-2 w-3.5 rounded-sm border border-black/30 ${swatch}`}
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {!hasVoskPlus && onOpenVoskPlus && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4B55F6]/30 bg-[#4B55F6]/10 px-3.5 py-2.5">
                      <p className="text-xs font-medium text-[#DDE2FF]">
                        Unlock all {VOSK_PLUS_THEMES.length} full-app World Themes with Vosk+.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenVoskPlus}
                        className="rounded-lg bg-[#4B55F6] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#3B44D9]"
                      >
                        Open Vosk+
                      </button>
                    </div>
                  )}
                </div>

                <AppIconPickerSection
                  hasVoskPlus={hasVoskPlus}
                  onOpenVoskPlus={onOpenVoskPlus}
                />

                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Advanced Developer Tools
                  </h3>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-white">Developer Mode</p>
                      <p className="mt-0.5 text-xs text-[#8C93A6]">Exposes copy ID buttons in context menus and channel lists.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({ ...d, developerMode: !d.developerMode }))
                      }
                      className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        draft.developerMode
                          ? 'border-emerald-400/25 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                          : 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:bg-white/[0.1]'
                      }`}
                    >
                      {draft.developerMode ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
              </div>
            ) : tab === 'voice' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Voice Input Mode
                  </h3>
                  <p className="mt-1 text-xs text-[#8C93A6]">
                    Choose between open mic (Voice Activity) or holding a key to speak (Push to Talk).
                  </p>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceDraft((v) => ({
                          ...v,
                          inputMode: 'voice_activity',
                        }))
                      }
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                        voiceDraft.inputMode === 'voice_activity'
                          ? 'border-[#636BFF]/70 bg-[#4B55F6]/15 text-white'
                          : 'border-white/[0.07] bg-[#101218] text-[#B8BFD1] hover:border-white/[0.15] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <Mic className="h-3.5 w-3.5" />
                        <span>Voice Activity</span>
                      </span>
                      <span className="mt-1 text-[11px] opacity-75">
                        Mic automatically transmits whenever you speak.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setVoiceDraft((v) => ({
                          ...v,
                          inputMode: 'push_to_talk',
                        }))
                      }
                      className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                        voiceDraft.inputMode === 'push_to_talk'
                          ? 'border-[#48E58B]/60 bg-[#48E58B]/10 text-white'
                          : 'border-white/[0.07] bg-[#101218] text-[#B8BFD1] hover:border-white/[0.15] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <Keyboard className="h-3.5 w-3.5" />
                        <span>Push to Talk</span>
                      </span>
                      <span className="mt-1 text-[11px] opacity-75">
                        Hold [{voiceDraft.pttKeyLabel || 'V'}] to transmit in voice channels.
                      </span>
                    </button>
                  </div>

                  {voiceDraft.inputMode === 'push_to_talk' && (
                    <div className="mt-4 space-y-3 rounded-xl border border-white/[0.07] bg-[#101218] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-white">
                            Push-to-Talk Shortcut
                          </p>
                          <p className="text-[11px] text-[#8C93A6]">
                            Click the button and press any key on your keyboard.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'ptt' ? null : 'ptt'
                            )
                          }
                          className={`rounded-lg px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
                            recordingKeyFor === 'ptt'
                              ? 'animate-pulse bg-[#F43F5E] text-white'
                              : 'bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                          }`}
                        >
                          {recordingKeyFor === 'ptt'
                            ? 'Press any key...'
                            : `Key: ${voiceDraft.pttKeyLabel || 'V'}`}
                        </button>
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-xs font-medium text-[#B8BFD1]">
                          <span>Push-to-Talk Release Delay</span>
                          <span>{voiceDraft.pttReleaseDelayMs} ms</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1000"
                          step="50"
                          value={voiceDraft.pttReleaseDelayMs}
                          onChange={(e) =>
                            setVoiceDraft((v) => ({
                              ...v,
                              pttReleaseDelayMs: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#48E58B]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Voice & Video Settings (WebRTC Engine)
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#B8BFD1]">
                        Input Device (Microphone)
                      </label>
                      <select
                        value={selectedInputDeviceId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setSelectedInputDeviceId(nextId);
                          if (micTesting) {
                            void startMicTest(nextId);
                          }
                        }}
                        className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#101218] px-3 text-sm font-medium text-white focus:border-white/25 focus:outline-none"
                      >
                        <option value="default">Default Microphone (System Default)</option>
                        {inputDevices
                          .filter((d) => d.deviceId && d.deviceId !== 'default')
                          .map((d, idx) => (
                            <option key={d.deviceId} value={d.deviceId}>
                              {d.label || `Microphone ${idx + 1}`}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#B8BFD1]">
                        Output Device (Speaker / Headphones)
                      </label>
                      <select className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#101218] px-3 text-sm font-medium text-white focus:border-white/25 focus:outline-none">
                        <option>Default Output (System Audio / Headphones)</option>
                        <option>Wireless Gaming Headset</option>
                      </select>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-xs font-medium text-[#B8BFD1]">
                        <span>Input Volume</span>
                        <span>{micVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={micVolume}
                        onChange={(e) => setMicVolume(Number(e.target.value))}
                        className="w-full accent-[#48E58B]"
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-xs font-medium text-[#B8BFD1]">
                        <span>Output Volume</span>
                        <span>{outputVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={outputVolume}
                        onChange={(e) => setOutputVolume(Number(e.target.value))}
                        className="w-full accent-[#636BFF]"
                      />
                    </div>

                    <div className="pt-2">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (micTesting) {
                              stopMicTest();
                            } else {
                              void startMicTest();
                            }
                          }}
                          className={`shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                            micTesting
                              ? 'bg-[#F43F5E] text-white hover:bg-[#E11D48]'
                              : 'bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                          }`}
                        >
                          {micTesting ? 'Stop Testing' : 'Let’s Check (Mic Test)'}
                        </button>

                        <div
                          className="flex h-9 flex-1 items-center gap-[3px] overflow-hidden rounded-lg border border-white/[0.08] bg-[#101218] px-2.5"
                          role="meter"
                          aria-label="Microphone input level"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(micTestLevel * 100)}
                        >
                          {Array.from({ length: 42 }).map((_, idx) => {
                            const threshold = (idx + 1) / 42;
                            const active = micTesting && micTestLevel >= threshold * 0.92;
                            const hot = active && threshold > 0.85;
                            return (
                              <span
                                key={idx}
                                className={`h-5 flex-1 rounded-full transition-colors duration-75 ${
                                  active
                                    ? hot
                                      ? 'bg-[#FACC15] shadow-[0_0_6px_rgba(250,204,21,0.55)]'
                                      : 'bg-[#48E58B] shadow-[0_0_6px_rgba(72,229,139,0.5)]'
                                    : 'bg-white/[0.08]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {micTestError ? (
                        <p className="mt-2.5 text-xs font-medium text-[#F87171]">
                          {micTestError}
                        </p>
                      ) : micTesting ? (
                        <p
                          className={`mt-2.5 text-xs font-medium ${
                            micTestDetected ? 'text-[#48E58B]' : 'text-[#8C93A6]'
                          }`}
                        >
                          {micTestDetected
                            ? 'Microphone is working! Input audio detected.'
                            : 'Speak into your microphone to see the green bar move.'}
                        </p>
                      ) : (
                        <p className="mt-2 text-[11px] text-[#7A8194]">
                          Click Let’s Check and speak to verify your microphone input works.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'keybinds' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Voice Keybinds & Push to Talk
                      </h3>
                      <p className="mt-1 text-xs text-[#8C93A6]">
                        Bind keyboard keys for Push to Talk, Mute, and Deafen while in voice channels.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceDraft((v) => ({
                          ...v,
                          inputMode:
                            v.inputMode === 'push_to_talk'
                              ? 'voice_activity'
                              : 'push_to_talk',
                        }))
                      }
                      className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        voiceDraft.inputMode === 'push_to_talk'
                          ? 'border-emerald-400/25 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                          : 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:bg-white/[0.1]'
                      }`}
                    >
                      {voiceDraft.inputMode === 'push_to_talk'
                        ? 'Push to Talk: ON'
                        : 'Push to Talk: OFF (Voice Activity)'}
                    </button>
                  </div>

                  <div className="mt-5 divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#101218]">
                    {/* Push to Talk Keybind */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Push to Talk
                        </p>
                        <p className="text-[11px] text-[#8C93A6]">
                          Hold this key to talk when Push to Talk mode is enabled.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'ptt' ? null : 'ptt'
                            )
                          }
                          className={`min-w-[126px] rounded-lg px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
                            recordingKeyFor === 'ptt'
                              ? 'animate-pulse bg-[#F43F5E] text-white'
                              : 'bg-[#4B55F6] text-white hover:bg-[#3D46DC]'
                          }`}
                        >
                          {recordingKeyFor === 'ptt'
                            ? 'Press any key...'
                            : voiceDraft.pttKeyLabel || 'Unassigned'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVoiceDraft((v) => ({
                              ...v,
                              pttKeyCode: DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyCode,
                              pttKeyLabel: DEFAULT_VOICE_KEYBIND_SETTINGS.pttKeyLabel,
                            }))
                          }
                          className="rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-[#B8BFD1] transition-colors hover:bg-white/[0.09] hover:text-white"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    {/* Toggle Mute Keybind */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Toggle Mute
                        </p>
                        <p className="text-[11px] text-[#8C93A6]">
                          Quickly mute or unmute your microphone with one keypress.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'mute' ? null : 'mute'
                            )
                          }
                          className={`min-w-[126px] rounded-lg border px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
                            recordingKeyFor === 'mute'
                              ? 'animate-pulse border-transparent bg-[#F43F5E] text-white'
                              : 'border-white/[0.1] bg-white/[0.05] text-white hover:bg-white/[0.1]'
                          }`}
                        >
                          {recordingKeyFor === 'mute'
                            ? 'Press any key...'
                            : voiceDraft.toggleMuteKeyLabel || 'Record Keybind'}
                        </button>
                        {voiceDraft.toggleMuteKeyCode && (
                          <button
                            type="button"
                            onClick={() =>
                              setVoiceDraft((v) => ({
                                ...v,
                                toggleMuteKeyCode: '',
                                toggleMuteKeyLabel: '',
                              }))
                            }
                            className="rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Toggle Deafen Keybind */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Toggle Deafen
                        </p>
                        <p className="text-[11px] text-[#8C93A6]">
                          Quickly deafen or undeafen incoming voice audio.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRecordingKeyFor((cur) =>
                              cur === 'deafen' ? null : 'deafen'
                            )
                          }
                          className={`min-w-[126px] rounded-lg border px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
                            recordingKeyFor === 'deafen'
                              ? 'animate-pulse border-transparent bg-[#F43F5E] text-white'
                              : 'border-white/[0.1] bg-white/[0.05] text-white hover:bg-white/[0.1]'
                          }`}
                        >
                          {recordingKeyFor === 'deafen'
                            ? 'Press any key...'
                            : voiceDraft.toggleDeafenKeyLabel || 'Record Keybind'}
                        </button>
                        {voiceDraft.toggleDeafenKeyCode && (
                          <button
                            type="button"
                            onClick={() =>
                              setVoiceDraft((v) => ({
                                ...v,
                                toggleDeafenKeyCode: '',
                                toggleDeafenKeyLabel: '',
                              }))
                            }
                            className="rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Release Delay Slider */}
                  <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#101218] p-3.5">
                    <div className="mb-1 flex justify-between text-xs font-medium text-[#B8BFD1]">
                      <span>Push-to-Talk Release Delay</span>
                      <span>{voiceDraft.pttReleaseDelayMs} ms</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1000"
                      step="50"
                      value={voiceDraft.pttReleaseDelayMs}
                      onChange={(e) =>
                        setVoiceDraft((v) => ({
                          ...v,
                          pttReleaseDelayMs: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#48E58B]"
                    />
                    <p className="mt-1 text-[11px] text-[#8C93A6]">
                      Keeps your mic open briefly after releasing the key so words don&apos;t cut off.
                    </p>
                  </div>
                </div>
              </div>
            ) : tab === 'notifications' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Sound Cues & Desktop Alerts
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-white">Sound Effects</p>
                        <p className="mt-0.5 text-xs text-[#8C93A6]">Play sound when joining/leaving voice rooms or receiving DMs.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, soundEnabled: !d.soundEnabled }))
                        }
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          draft.soundEnabled
                            ? 'border-emerald-400/25 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                            : 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:bg-white/[0.1]'
                        }`}
                      >
                        {draft.soundEnabled ? 'Enabled' : 'Muted'}
                      </button>
                    </div>
                  </div>
                </div>

                {isDesktopAppShell && (
                  <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                    <h3 className="text-sm font-semibold text-white">
                      Desktop Startup &amp; System Behavior
                    </h3>
                    <div className="mt-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-white">
                            Open Voskchat on PC Startup
                          </p>
                          <p className="mt-0.5 text-xs text-[#8C93A6]">
                            {!canToggleAutoLaunch
                              ? 'Update the desktop app to toggle startup launch directly from Settings.'
                              : !autoLaunchSupported
                                ? 'Automatic startup launch is supported on Windows and macOS desktop builds.'
                                : 'Automatically launch Voskchat whenever your computer turns on.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canToggleAutoLaunch || !autoLaunchSupported || autoLaunchSaving}
                          onClick={handleToggleAutoLaunch}
                          className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            autoLaunchEnabled && canToggleAutoLaunch
                              ? 'border-emerald-400/25 bg-[#48E58B] text-[#0E1310] hover:bg-[#5EF09D]'
                              : 'border-white/[0.1] bg-white/[0.05] text-[#DDE2EE] hover:bg-white/[0.1]'
                          }`}
                        >
                          {autoLaunchEnabled && canToggleAutoLaunch ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : tab === 'privacy' ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Direct Message Privacy & Safety
                  </h3>
                  <p className="mt-1 text-xs text-[#8C93A6]">
                    Manage who can message you and filter explicit media.
                  </p>
                  <div className="mt-4 space-y-3">
                    <label className="flex cursor-pointer items-center gap-3 text-xs font-medium text-[#E5E9F5]">
                      <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#4B55F6]" />
                      <span>Allow direct messages from server members</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-3 text-xs font-medium text-[#E5E9F5]">
                      <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#4B55F6]" />
                      <span>Keep me safe (Scan direct messages for explicit images)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : tab === 'invoices' ? (
              (() => {
                const q = invoiceSearch.trim().toLowerCase();
                const filteredInvoices = q
                  ? purchaseInvoices.filter(
                      (inv) =>
                        inv.invoiceId.toLowerCase().includes(q) ||
                        inv.itemName.toLowerCase().includes(q) ||
                        inv.itemCategory.toLowerCase().includes(q)
                    )
                  : purchaseInvoices;
                const totalSpent = purchaseInvoices.reduce(
                  (sum, inv) => sum + inv.price,
                  0
                );

                return (
                  <div className="space-y-5">
                    {/* Summary Strip */}
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-4">
                        <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8C93A6] uppercase">
                          Total Invoices
                        </p>
                        <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                          {purchaseInvoices.length}
                        </p>
                      </div>

                      <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-4">
                        <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8C93A6] uppercase">
                          Total Vcoin Spent
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-[#FDE047] tabular-nums">
                          <VcoinLogoIcon className="h-5 w-5 shrink-0" />
                          <span>{totalSpent.toLocaleString()}</span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-4">
                        <p className="font-mono text-[10px] font-semibold tracking-wider text-[#8C93A6] uppercase">
                          Current Wallet
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-2xl font-bold text-[#48E58B] tabular-nums">
                            <VcoinLogoIcon className="h-5 w-5 shrink-0" />
                            <span>{vcoinBalance.toLocaleString()}</span>
                          </span>
                          {onOpenShop && (
                            <button
                              type="button"
                              onClick={onOpenShop}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#4B55F6]"
                            >
                              <ShoppingBag className="h-3 w-3" />
                              <span>Shop</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Search Invoices */}
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F7689]" />
                      <input
                        type="text"
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        placeholder="Search by Invoice ID (e.g. INV-VSK-...) or item name..."
                        className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#101218] pl-10 pr-9 font-mono text-xs font-medium text-white placeholder:text-[#6F7689] focus:border-white/25 focus:outline-none"
                      />
                      {invoiceSearch && (
                        <button
                          type="button"
                          onClick={() => setInvoiceSearch('')}
                          aria-label="Clear invoice search"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C93A6] hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Invoices List */}
                    {filteredInvoices.length === 0 ? (
                      <div className="rounded-xl border border-white/[0.07] bg-[#141720] p-10 text-center">
                        <Receipt className="mx-auto h-9 w-9 text-[#6F7689]" />
                        <h3 className="mt-3 text-sm font-semibold text-white">
                          {purchaseInvoices.length === 0
                            ? 'No purchase invoices yet'
                            : 'No invoices match your search'}
                        </h3>
                        <p className="mt-1 text-xs text-[#8C93A6]">
                          {purchaseInvoices.length === 0
                            ? 'When you unlock an avatar decoration in the Vcoin Shop, your Invoice ID and receipt will appear here.'
                            : 'Try clearing the search query to see all receipts.'}
                        </p>
                        {purchaseInvoices.length === 0 && onOpenShop && (
                          <button
                            type="button"
                            onClick={onOpenShop}
                            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#4B55F6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3B44D9]"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Browse Decoration Shop</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredInvoices.map((inv) => {
                          const isCopied = copiedInvoiceId === inv.invoiceId;
                          return (
                            <article
                              key={inv.invoiceId}
                              className="rounded-xl border border-white/[0.07] bg-[#141720] p-4"
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex min-w-0 items-center gap-3.5">
                                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#101218]">
                                    <DecoratedAvatar
                                      src={profile.avatar}
                                      alt={inv.itemName}
                                      decorationId={inv.itemId}
                                      sizeClass="h-9 w-9"
                                      imgClassName="border border-white/10 bg-[#232736]"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="truncate text-sm font-semibold text-white">
                                        {inv.itemName}
                                      </h4>
                                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#48E58B] uppercase">
                                        PAID
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] text-[#8C93A6]">
                                      {inv.itemCategory} · Purchased by @{profile.username}
                                    </p>
                                    <p className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                                      {new Date(inv.purchasedAtMs).toLocaleString(
                                        undefined,
                                        {
                                          year: 'numeric',
                                          month: 'short',
                                          day: 'numeric',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        }
                                      )}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-row items-center justify-between gap-3 border-t border-white/[0.06] pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                                  <div className="flex items-center gap-1.5 text-sm font-bold text-[#FDE047] tabular-nums">
                                    <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                                    <span>{inv.price.toLocaleString()} Vcoin</span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded-md border border-white/[0.08] bg-[#101218] px-2.5 py-1 font-mono text-[11px] font-medium text-[#A5AEFF]">
                                      {inv.invoiceId}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleCopyInvoice(inv.invoiceId)
                                      }
                                      aria-label={`Copy invoice ${inv.invoiceId}`}
                                      className="flex h-7 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.05] px-2 font-mono text-[10px] font-medium text-white transition-colors hover:bg-[#4B55F6]"
                                    >
                                      {isCopied ? (
                                        <>
                                          <Check className="h-3 w-3 text-[#48E58B]" />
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
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="space-y-5">
                <div className="rounded-xl border border-white/[0.1] bg-gradient-to-r from-[#4B55F6]/90 to-[#7C3AED]/90 p-6 text-white">
                  <span className="rounded-md bg-white/15 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide">
                    Voskchat Plus Active
                  </span>
                  <h3 className="mt-2.5 text-lg font-bold tracking-tight">Unlock Ultimate Chat &amp; Voice Perks</h3>
                  <p className="mt-1 text-xs leading-relaxed text-white/80">
                    Enjoy animated avatars, 500MB file uploads, HD video streaming, custom server boost badges, and custom per-server profiles.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={() => alert('Voskchat Nitro Boost Active! All premium features unlocked.')}
                      className="rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-bold text-[#0E1310] transition-colors hover:bg-[#5EF09D]"
                    >
                      Redeem Server Boost 🚀
                    </button>
                  </div>
                </div>
              </div>
            )}
              </div>
            </div>

            <div className="shrink-0 border-t border-white/[0.06] bg-[#101218]/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md md:px-12">
              <div className="mx-auto flex w-full max-w-[960px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                {error ? (
                  <p className="text-xs font-semibold text-[#F87171]">{error}</p>
                ) : (
                  <span className="hidden text-[11px] text-[#6F7689] sm:inline">
                    Changes save to your account when you click Save Changes.
                  </span>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 rounded-lg px-4 py-2 text-xs font-medium text-[#A8AFC2] transition-colors hover:bg-white/[0.06] hover:text-white sm:flex-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-bold text-[#0E1310] transition-colors hover:bg-[#5EF09D] disabled:opacity-60 sm:flex-none"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      {cropAvatarSrc && (
        <ImageCropModal
          imageSrc={cropAvatarSrc}
          title="Edit Image"
          outputSize={512}
          maxDataUrlBytes={180_000}
          onCancel={() => setCropAvatarSrc(null)}
          onApply={(croppedDataUrl) => {
            void handleApplyCroppedAvatar(croppedDataUrl);
          }}
        />
      )}
    </div>
  );
};

export interface ScreenSharePickerModalProps {
  onClose: () => void;
  onStartFallback: () => void;
}

export const ScreenSharePickerModal: React.FC<ScreenSharePickerModalProps> = ({
  onClose,
  onStartFallback,
}) => {
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="screen-share-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[5px_5px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336] dark:shadow-[5px_5px_0px_#06070C]">
        <div className="flex items-center justify-between border-b-2 border-[#11131C] pb-3 dark:border-[#323958]">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
              <MonitorUp className="h-4 w-4" />
            </span>
            <h3
              id="screen-share-dialog-title"
              className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
            >
              Share Your Screen
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#3A1924]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#2D334D] dark:text-[#B8C1E6]">
          <p className="font-bold text-[#11131C] dark:text-[#F1F4FF]">
            To select your actual desktop monitor, window, or Chrome tab:
          </p>
          <p>
            Chrome security blocks the native screen picker popup inside embedded preview iframes. Open Voskchat in a full browser tab to select and share your actual screen with zero restrictions:
          </p>

          <a
            href={currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-4 py-3 text-sm font-extrabold text-[#11131C] shadow-[2.5px_2.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2.5px_2.5px_0px_#06070C]"
          >
            <span>Open in Full Tab to Select Screen ↗</span>
          </a>

          <div className="my-2 flex items-center gap-2">
            <div className="h-[1.5px] flex-1 bg-[#11131C]/20 dark:bg-[#323958]" />
            <span className="font-mono text-[10px] font-bold text-[#64748B] uppercase dark:text-[#8E98C2]">
              Or Test Here
            </span>
            <div className="h-[1.5px] flex-1 bg-[#11131C]/20 dark:bg-[#323958]" />
          </div>

          <button
            type="button"
            onClick={() => {
              onStartFallback();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#11131C] bg-white px-4 py-2.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#2C3352]"
          >
            <span>Preview with Simulated Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
};


