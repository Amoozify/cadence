import React, { useState } from 'react';
import {
  Check,
  Copy,
  Hash,
  Link2,
  LogOut,
  Search,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import {
  DiscordServer,
  MemberPresence,
  PresenceStatus,
  UserProfile,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  OnboardingDraft,
  sanitizeUsername,
  validateProfileDraft,
} from '../utils/onboardingValidation';

interface CreateChannelModalProps {
  kind: 'voice' | 'text';
  serverName: string;
  onClose: () => void;
  onCreate: (name: string, topic: string) => void;
}

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  kind,
  serverName,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < ACCOUNT_LIMITS.CHANNEL_NAME_MIN) {
      setError('Channel name must be at least 2 characters.');
      return;
    }
    onCreate(trimmed, topic.trim() || `${serverName} channel`);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-channel-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/55 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {kind === 'voice' ? (
              <Volume2 className="h-4 w-4 text-[#4B55F6]" />
            ) : (
              <Hash className="h-4 w-4 text-[#4B55F6]" />
            )}
            <h2
              id="create-channel-title"
              className="font-display text-base font-extrabold text-[#11131C]"
            >
              {kind === 'voice' ? 'Create Voice Channel' : 'Create Text Channel'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="channel-name-input"
              className="mb-1.5 block text-xs font-bold text-[#11131C]"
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
              placeholder={kind === 'voice' ? 'Lounge' : 'general-chat'}
              className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none"
            />
            {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48]">{error}</p>}
          </div>

          {kind === 'text' && (
            <div>
              <label
                htmlFor="channel-topic-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C]"
              >
                Topic (optional)
              </label>
              <input
                id="channel-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What is this channel about?"
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C]"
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
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6">
        <div className="flex items-center justify-between">
          <h2
            id="create-server-title"
            className="font-display text-base font-extrabold text-[#11131C]"
          >
            {tab === 'create' ? 'Create a Private Server' : 'Join a Server'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-extrabold transition-colors ${
              tab === 'create'
                ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white'
                : 'text-[#3B4260] hover:text-[#11131C]'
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
                ? 'border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white'
                : 'text-[#3B4260] hover:text-[#11131C]'
            }`}
          >
            Join by Invite
          </button>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
            <p className="text-xs font-medium text-[#3B4260]">
              New servers are private to you until you share the invite link with
              friends.
            </p>
            <div>
              <label
                htmlFor="srv-name-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C]"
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
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none"
              />
              {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48]">{error}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C]"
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
            <p className="text-xs font-medium text-[#3B4260]">
              Enter an invite link or code shared by a friend to join their
              server.
            </p>
            <div>
              <label
                htmlFor="srv-invite-input"
                className="mb-1.5 block text-xs font-bold text-[#11131C]"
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
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 font-mono text-xs font-bold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none"
              />
              {error && <p className="mt-1.5 text-xs font-bold text-[#E11D48]">{error}</p>}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C]"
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
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#4B55F6]" />
            <h2
              id="server-invite-title"
              className="font-display text-base font-extrabold text-[#11131C]"
            >
              Invite Friends to {server.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs font-medium text-[#3B4260]">
          Share this link or invite code so friends can join this server.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <p className="mb-1 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase">
              Server Invite Link
            </p>
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C]">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                aria-label="Server invite link"
                className="min-w-0 flex-1 bg-transparent px-2 font-mono text-xs font-bold text-[#11131C] focus:outline-none"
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
            <p className="mb-1 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase">
              Invite Code
            </p>
            <div className="flex items-center justify-between rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] px-3 py-2">
              <span className="font-mono text-sm font-extrabold text-[#4B55F6]">
                {server.inviteCode}
              </span>
              <button
                type="button"
                onClick={() => void copyText(server.inviteCode, 'code')}
                className="rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1 text-xs font-extrabold text-[#11131C] hover:bg-[#A5AEFF]"
              >
                {copiedCode ? 'Copied!' : 'Copy Code'}
              </button>
            </div>
          </div>
        </div>

        {friends.length > 0 && (
          <div className="mt-4 border-t-2 border-[#11131C]/15 pt-4">
            <p className="mb-2 text-[11px] font-extrabold tracking-wide text-[#2A304A] uppercase">
              Send directly to a friend
            </p>
            <ul className="max-h-40 space-y-1.5 overflow-y-auto">
              {friends.map((friend) => {
                const alreadySent = sentTo.includes(friend.uid);
                return (
                  <li
                    key={friend.uid}
                    className="flex items-center justify-between rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={friend.avatar}
                        alt={friend.displayName}
                        className="h-7 w-7 rounded-full border-[1.5px] border-[#11131C] object-cover"
                      />
                      <span className="truncate text-xs font-extrabold text-[#11131C]">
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
                      className="rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] px-2.5 py-1 text-[11px] font-extrabold text-white disabled:bg-[#48E58B] disabled:text-[#11131C]"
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
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6">
        <div className="flex items-center justify-between">
          <h2
            id="add-friend-title"
            className="font-display text-base font-extrabold text-[#11131C]"
          >
            Add Friend
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs font-medium text-[#3B4260]">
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
            className="h-10 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 text-sm font-medium text-[#11131C] focus:outline-none"
          />
          <button
            type="submit"
            className="ink-btn shrink-0 rounded-lg bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C]"
          >
            Send Request
          </button>
        </form>

        {feedback && (
          <p className="mt-2 text-xs font-bold text-[#4B55F6]">{feedback}</p>
        )}

        <div className="mt-4 max-h-52 space-y-1.5 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-xs font-medium text-[#4B5270]">
              No other registered users match right now.
            </p>
          ) : (
            filtered.map((member) => {
              const alreadyConnected = existingPeerUids.has(member.uid);
              return (
                <div
                  key={member.uid}
                  className="flex items-center justify-between rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={member.avatar}
                      alt={member.displayName}
                      className="h-8 w-8 rounded-full border-[1.5px] border-[#11131C] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#11131C]">
                        {member.displayName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#4B5270]">
                        @{member.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyConnected}
                    onClick={() => void onSendRequest(member.uid)}
                    className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C] disabled:bg-white disabled:opacity-50"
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
      <div className="ink-card w-full max-w-lg overflow-hidden rounded-2xl bg-[#DCE0FF]">
        <div className="flex items-center gap-2.5 border-b-2 border-[#11131C] bg-white px-4 py-3">
          <Search className="h-4 w-4 text-[#11131C]" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Where would you like to go?"
            className="flex-1 bg-transparent text-sm font-medium text-[#11131C] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-7 w-7 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#ECEEFF]"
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
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-bold text-[#11131C] hover:bg-[#A5AEFF]"
              >
                <span className="flex items-center gap-2.5">
                  <img
                    src={member.avatar}
                    alt={member.displayName}
                    className="h-6 w-6 rounded-full border border-[#11131C] object-cover"
                  />
                  <span>{member.displayName}</span>
                </span>
                <span className="font-mono text-xs text-[#3B4260]">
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
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-bold text-[#11131C] hover:bg-[#A5AEFF]"
              >
                <span className="flex items-center gap-2.5">
                  {item.kind === 'voice' ? (
                    <Volume2 className="h-4 w-4 text-[#4B55F6]" />
                  ) : (
                    <Hash className="h-4 w-4 text-[#3B4260]" />
                  )}
                  <span>{item.channelName}</span>
                </span>
                <span className="text-xs font-semibold text-[#3B4260]">
                  {item.serverName}
                </span>
              </button>
            </li>
          ))}

          {matchedMembers.length === 0 && matchedChannels.length === 0 && (
            <li className="py-8 text-center text-xs font-semibold text-[#4B5270]">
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
  onSave: (draft: OnboardingDraft) => Promise<void>;
  onSignOut: () => void;
  onClose: () => void;
}

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  profile,
  onSave,
  onSignOut,
  onClose,
}) => {
  const [tab, setTab] = useState<
    | 'profile'
    | 'account'
    | 'connections'
    | 'appearance'
    | 'voice'
    | 'notifications'
    | 'privacy'
    | 'nitro'
  >('profile');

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
    theme: profile.theme || 'periwinkle',
    soundEnabled: profile.soundEnabled ?? true,
    developerMode: profile.developerMode ?? false,
  });

  const [emailRevealed, setEmailRevealed] = useState(false);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [twoFaEnabled, setTwoFaEnabled] = useState(true);
  const [micTesting, setMicTesting] = useState(false);
  const [micVolume, setMicVolume] = useState(85);
  const [outputVolume, setOutputVolume] = useState(90);
  const [connectedServices, setConnectedServices] = useState({
    github: true,
    discord: false,
    spotify: true,
    steam: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateProfileDraft(draft);
    if (v.displayName || v.username || v.avatar) {
      setError(v.displayName || v.username || v.avatar || 'Invalid input.');
      return;
    }
    setSaving(true);
    try {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/75 p-2 sm:p-6 backdrop-blur-md"
    >
      <div className="flex h-[94vh] w-full max-w-5xl overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#1E2235] text-white shadow-[10px_10px_0px_#11131C]">
        {/* Left Sidebar navigation matching Discord settings */}
        <aside
          aria-label="User settings navigation"
          className="w-64 shrink-0 border-r-2 border-[#11131C] bg-[#171A29] p-4 flex flex-col justify-between overflow-y-auto"
        >
          <div className="space-y-6">
            <div>
              <p className="px-3 pb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                User Settings
              </p>
              <nav aria-label="Settings sections" className="space-y-1">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'profile'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Edit Profile & Vibe</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('account')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'account'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>My Account & Security</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('connections')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'connections'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Connected Accounts</span>
                </button>
              </nav>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="px-3 pb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                App Settings
              </p>
              <nav aria-label="App settings sections" className="space-y-1">
                <button
                  type="button"
                  onClick={() => setTab('appearance')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'appearance'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Appearance & Themes</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('voice')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'voice'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Voice & Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('notifications')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'notifications'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Notifications</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('privacy')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                    tab === 'privacy'
                      ? 'bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]'
                      : 'text-[#C5CDFA] hover:bg-[#252B43] hover:text-white'
                  }`}
                >
                  <span>Privacy & Safety</span>
                </button>
              </nav>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="px-3 pb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                Billing & Nitro
              </p>
              <button
                type="button"
                onClick={() => setTab('nitro')}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-extrabold transition-colors ${
                  tab === 'nitro'
                    ? 'bg-[#F43F5E] text-white shadow-[2px_2px_0px_#11131C]'
                    : 'text-[#F43F5E] hover:bg-[#252B43]'
                }`}
              >
                <span>⚡ Cadence Nitro & Boosts</span>
              </button>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-2 rounded-xl border-[1.5px] border-[#11131C] bg-[#FFE4E8] px-3 py-2.5 text-xs font-extrabold text-[#9F1239] shadow-[2px_2px_0px_#11131C] hover:bg-[#F43F5E] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span>Log Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Body */}
        <div className="flex flex-1 flex-col overflow-hidden bg-[#1E2235]">
          <header className="flex h-14 shrink-0 items-center justify-between border-b-2 border-[#11131C] px-6">
            <h2
              id="user-settings-title"
              className="font-display text-base font-extrabold text-white"
            >
              {tab === 'profile'
                ? 'User Profile & Customization'
                : tab === 'account'
                ? 'My Account & Security'
                : tab === 'connections'
                ? 'Connected Accounts'
                : tab === 'appearance'
                ? 'Appearance & Themes'
                : tab === 'voice'
                ? 'Voice & Video Settings'
                : tab === 'notifications'
                ? 'Notification & Sound Cues'
                : tab === 'privacy'
                ? 'Privacy & Safety'
                : 'Cadence Nitro & Server Boosts'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8]"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <form
            onSubmit={handleSubmit}
            className="flex-1 space-y-6 overflow-y-auto p-6"
          >
            {tab === 'profile' ? (
              <div className="space-y-6">
                {/* Banner Customization */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Profile Banner Image URL
                  </label>
                  <div className="flex items-center gap-4">
                    <div
                      className="h-20 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] bg-cover bg-center shadow-[3px_3px_0px_#11131C]"
                      style={{
                        backgroundImage: draft.banner
                          ? `url(${draft.banner})`
                          : 'linear-gradient(135deg, #4B55F6, #8B5CF6)',
                      }}
                    />
                  </div>
                  <input
                    type="url"
                    value={draft.banner}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, banner: e.target.value }))
                    }
                    placeholder="https://example.com/banner.gif"
                    className="mt-2 h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3 font-mono text-xs text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                  />
                </div>

                {/* Avatar selection */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Cartoon Avatars & GIF Presets
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {CARTOON_AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, avatar: preset.image }))
                        }
                        className={`group relative rounded-full border-2 border-[#11131C] p-0.5 transition-transform hover:scale-105 ${
                          draft.avatar === preset.image
                            ? 'bg-[#48E58B] ring-4 ring-[#48E58B]/30'
                            : 'bg-white'
                        }`}
                      >
                        <img
                          src={preset.image}
                          alt={preset.label}
                          className="h-14 w-14 rounded-full object-cover"
                        />
                        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-[10px] text-white">
                          ✨
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-3">
                    <label className="mb-1 block text-[11px] font-bold text-[#8A95C5]">
                      Or Paste Custom Avatar URL / GIF
                    </label>
                    <input
                      type="url"
                      value={draft.avatar}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, avatar: e.target.value }))
                      }
                      placeholder="https://example.com/avatar.gif"
                      className="h-10 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3 font-mono text-xs text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                      Display Name
                    </label>
                    <input
                      type="text"
                      maxLength={ACCOUNT_LIMITS.DISPLAY_NAME_MAX}
                      value={draft.displayName}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, displayName: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3.5 text-sm font-semibold text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                      Username
                    </label>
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
                      className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3.5 font-mono text-sm font-bold text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                    />
                  </div>
                </div>

                {/* About Me / Bio */}
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                    About Me / Bio (Markdown Supported)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={190}
                    value={draft.aboutMe}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, aboutMe: e.target.value }))
                    }
                    placeholder="Tell the world about yourself, your tech stack, or gaming setup..."
                    className="w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] p-3 text-sm text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#8A95C5]">
                    You can use markdown and links in your bio. (190 characters max)
                  </p>
                </div>

                {/* Accent Color */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Profile Accent Color
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {ACCENT_COLORS.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, accentColor: col.id }))
                        }
                        className={`flex items-center gap-2 rounded-xl border-2 border-[#11131C] px-3 py-2 text-xs font-bold shadow-[2px_2px_0px_#11131C] ${
                          draft.accentColor === col.id
                            ? 'ring-4 ring-white/30'
                            : ''
                        }`}
                        style={{ backgroundColor: col.bg }}
                      >
                        <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
                        <span>{col.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Profile Effect / Vibe */}
                <div>
                  <label className="mb-2 block text-xs font-extrabold tracking-wide text-[#8A95C5] uppercase">
                    Animated Profile Effect & Avatar Vibe
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PROFILE_EFFECTS.map((eff) => (
                      <button
                        key={eff.id}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, profileEffect: eff.id }))
                        }
                        className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3 text-left transition-all shadow-[2px_2px_0px_#11131C] ${
                          draft.profileEffect === eff.id
                            ? 'bg-[#4B55F6] text-white ring-2 ring-white/50'
                            : 'bg-[#171A29] text-[#C5CDFA] hover:bg-[#252B43]'
                        }`}
                      >
                        <span className="text-xs font-extrabold">{eff.label}</span>
                        <span className="text-[11px] opacity-80">{eff.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                    Custom Status / Quick Vibe
                  </label>
                  <input
                    type="text"
                    maxLength={ACCOUNT_LIMITS.CUSTOM_STATUS_MAX}
                    value={draft.customStatus}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, customStatus: e.target.value }))
                    }
                    placeholder="e.g. ⚡ Gaming & Hacking"
                    className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#171A29] px-3.5 text-sm font-medium text-white shadow-[2px_2px_0px_#11131C] focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ANIMATED_VIBES.map((vibe) => (
                      <button
                        key={vibe}
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, customStatus: vibe }))
                        }
                        className="rounded-lg border border-white/15 bg-[#171A29] px-2.5 py-1 text-[11px] font-bold text-[#C5CDFA] hover:bg-[#4B55F6] hover:text-white"
                      >
                        {vibe}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : tab === 'account' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#8A95C5] uppercase">
                    Account Information
                  </p>
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div>
                        <p className="text-xs font-bold text-[#8A95C5]">Username</p>
                        <p className="font-mono text-sm font-extrabold text-white">
                          @{draft.username}
                        </p>
                      </div>
                      <span className="rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white">
                        Verified Tag
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div>
                        <p className="text-xs font-bold text-[#8A95C5]">Email Address</p>
                        <p className="font-mono text-sm font-semibold text-white">
                          {emailRevealed ? profile.email : '••••••••••••@gmail.com'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEmailRevealed(!emailRevealed)}
                        className="rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4B55F6]"
                      >
                        {emailRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#8A95C5]">Phone Number</p>
                        <p className="font-mono text-sm font-semibold text-white">
                          {phoneRevealed ? '+1 (555) 382-9028' : '+1 ••••••••• 9028'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPhoneRevealed(!phoneRevealed)}
                        className="rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4B55F6]"
                      >
                        {phoneRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Password & Authentication
                  </h3>
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Two-Factor Authentication (2FA)</p>
                      <p className="text-xs text-[#8A95C5]">Protect your server ownership with authenticator app.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTwoFaEnabled(!twoFaEnabled)}
                      className={`rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                        twoFaEnabled ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#F43F5E] text-white'
                      }`}
                    >
                      {twoFaEnabled ? 'Enabled 🛡️' : 'Disabled'}
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-[#F43F5E]">
                    Account Management
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Disable your account or permanently delete your Cadence profile and messages.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-4 py-2 text-xs font-extrabold text-[#9F1239] shadow-[2px_2px_0px_#11131C]"
                    >
                      Disable Account
                    </button>
                  </div>
                </div>
              </div>
            ) : tab === 'connections' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Connected Accounts & Integrations
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Link your external accounts to display badges on your profile card.
                  </p>

                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1E2235] p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-black font-extrabold text-white">
                          GH
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">GitHub</p>
                          <p className="text-[11px] text-[#48E58B]">Connected successfully</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, github: !s.github }))
                        }
                        className="rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#F43F5E]"
                      >
                        {connectedServices.github ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1E2235] p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5865F2] font-extrabold text-white">
                          DC
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">Discord</p>
                          <p className="text-[11px] text-[#8A95C5]">Sync roles & friends</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, discord: !s.discord }))
                        }
                        className="rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#48E58B]"
                      >
                        {connectedServices.discord ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1E2235] p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1DB954] font-extrabold text-white">
                          SP
                        </span>
                        <div>
                          <p className="text-xs font-bold text-white">Spotify</p>
                          <p className="text-[11px] text-[#48E58B]">Display listening activity</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConnectedServices((s) => ({ ...s, spotify: !s.spotify }))
                        }
                        className="rounded-xl border border-white/20 bg-[#252B43] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#F43F5E]"
                      >
                        {connectedServices.spotify ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'appearance' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Theme & Style Mode
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Select your custom app interface aesthetic.
                  </p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, theme: 'periwinkle' }))}
                      className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3 text-left shadow-[2px_2px_0px_#11131C] ${
                        draft.theme === 'periwinkle'
                          ? 'bg-[#4B55F6] text-white'
                          : 'bg-[#1E2235] text-[#C5CDFA]'
                      }`}
                    >
                      <span className="text-xs font-extrabold">Periwinkle Ink (Default)</span>
                      <span className="text-[11px] opacity-85">Classic neo-cartoon purple & cream</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, theme: 'midnight' }))}
                      className={`flex flex-col rounded-xl border-2 border-[#11131C] p-3 text-left shadow-[2px_2px_0px_#11131C] ${
                        draft.theme === 'midnight'
                          ? 'bg-[#11131C] text-white ring-2 ring-[#48E58B]'
                          : 'bg-[#1E2235] text-[#C5CDFA]'
                      }`}
                    >
                      <span className="text-xs font-extrabold">Midnight Hacker (Nitro)</span>
                      <span className="text-[11px] opacity-85">Deep dark OLED & neon green accents</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Advanced Developer Tools
                  </h3>
                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-white">Developer Mode</p>
                      <p className="text-xs text-[#8A95C5]">Exposes copy ID buttons in context menus and channel lists.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({ ...d, developerMode: !d.developerMode }))
                      }
                      className={`rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                        draft.developerMode ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#252B43] text-white'
                      }`}
                    >
                      {draft.developerMode ? 'Enabled ⚡' : 'Disabled'}
                    </button>
                  </div>
                </div>
              </div>
            ) : tab === 'voice' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Voice & Video Settings (WebRTC Engine)
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                        Input Device (Microphone)
                      </label>
                      <select className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#1E2235] px-3 text-sm font-semibold text-white shadow-[2px_2px_0px_#11131C]">
                        <option>Default Microphone (Built-in Audio Array)</option>
                        <option>USB Condenser Studio Mic</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#C5CDFA]">
                        Output Device (Speaker / Headphones)
                      </label>
                      <select className="h-11 w-full rounded-xl border-2 border-[#11131C] bg-[#1E2235] px-3 text-sm font-semibold text-white shadow-[2px_2px_0px_#11131C]">
                        <option>Default Output (System Audio / Headphones)</option>
                        <option>Wireless Gaming Headset</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold text-[#C5CDFA] mb-1">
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
                      <div className="flex justify-between text-xs font-bold text-[#C5CDFA] mb-1">
                        <span>Output Volume</span>
                        <span>{outputVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={outputVolume}
                        onChange={(e) => setOutputVolume(Number(e.target.value))}
                        className="w-full accent-[#4B55F6]"
                      />
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setMicTesting(!micTesting)}
                        className={`rounded-xl border-2 border-[#11131C] px-4 py-2.5 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                          micTesting ? 'bg-[#F43F5E] text-white animate-pulse' : 'bg-[#48E58B] text-[#11131C]'
                        }`}
                      >
                        {micTesting ? 'Stop Mic Test 🔴' : 'Let’s Check (Mic Test)'}
                      </button>
                      {micTesting && (
                        <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#1E2235] p-3 border border-white/10">
                          <span className="h-3 w-3 rounded-full bg-[#48E58B] animate-ping" />
                          <span className="font-mono text-xs text-[#48E58B]">Audio input active & processing... Speak into your mic!</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'notifications' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Sound Cues & Desktop Alerts
                  </h3>
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-white">Sound Effects</p>
                        <p className="text-xs text-[#8A95C5]">Play sound when joining/leaving voice rooms or receiving DMs.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, soundEnabled: !d.soundEnabled }))
                        }
                        className={`rounded-xl border-2 border-[#11131C] px-4 py-2 text-xs font-extrabold shadow-[2px_2px_0px_#11131C] ${
                          draft.soundEnabled ? 'bg-[#48E58B] text-[#11131C]' : 'bg-[#252B43] text-white'
                        }`}
                      >
                        {draft.soundEnabled ? 'Enabled 🔔' : 'Muted'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : tab === 'privacy' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#171A29] p-5 shadow-[3px_3px_0px_#11131C]">
                  <h3 className="font-display text-sm font-extrabold text-white">
                    Direct Message Privacy & Safety
                  </h3>
                  <p className="mt-1 text-xs text-[#8A95C5]">
                    Manage who can message you and filter explicit media.
                  </p>
                  <div className="mt-4 space-y-3">
                    <label className="flex items-center gap-3 text-xs font-bold text-white cursor-pointer">
                      <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#4B55F6]" />
                      <span>Allow direct messages from server members</span>
                    </label>
                    <label className="flex items-center gap-3 text-xs font-bold text-white cursor-pointer">
                      <input type="checkbox" defaultChecked className="h-4 w-4 rounded accent-[#4B55F6]" />
                      <span>Keep me safe (Scan direct messages for explicit images)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border-2 border-[#11131C] bg-gradient-to-r from-[#4B55F6] to-[#8B5CF6] p-6 text-white shadow-[4px_4px_0px_#11131C]">
                  <span className="rounded-full bg-white/20 px-3 py-1 font-mono text-[10px] font-extrabold uppercase">
                    Cadence Nitro V1 Active
                  </span>
                  <h3 className="font-display text-xl font-black mt-2">Unlock Ultimate Chat & Voice Perks</h3>
                  <p className="mt-1 text-xs text-white/80">
                    Enjoy animated avatars, 500MB file uploads, HD video streaming, custom server boost badges, and custom per-server profiles.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={() => alert('Cadence Nitro Boost Active! All premium features unlocked.')}
                      className="rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-5 py-2.5 text-xs font-black text-[#11131C] shadow-[2px_2px_0px_#11131C]"
                    >
                      Redeem Server Boost 🚀
                    </button>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <p className="text-xs font-bold text-[#F43F5E]">{error}</p>
            )}

            <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="ink-btn rounded-xl bg-[#171A29] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#252B43]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="ink-btn rounded-xl bg-[#48E58B] px-5 py-2.5 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
              >
                {saving ? 'Saving Changes...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

