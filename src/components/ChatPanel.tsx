import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  CornerUpLeft,
  Hash,
  Menu,
  Mic,
  MicOff,
  PanelRight,
  Phone,
  PhoneOff,
  Pin,
  Search,
  SendHorizontal,
  SmilePlus,
  Trash2,
  UserCircle2,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { MemberPresence, MessageReaction } from '../types/voice';
import {
  encodeReplyMessage,
  extractInviteCodesFromText,
  parseReplyMessage,
  shouldGroupWithPrevious,
} from '../utils/onboardingValidation';

export interface DisplayMessage {
  id: string;
  authorUid: string;
  authorName: string;
  authorUsername?: string;
  authorAvatar: string;
  content: string;
  timestampLabel: string;
  reactions?: MessageReaction[];
}

interface ChatPanelProps {
  mode: 'channel' | 'dm';
  title: string;
  subtitle?: string;
  conversationKey?: string;
  peer?: MemberPresence | null;
  messages: DisplayMessage[];
  selfUid: string;
  onSendMessage: (content: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onOpenMobileSidebar?: () => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  onInspectAuthor?: (uid: string) => void;
  hideHeader?: boolean;
  activeDmCall?: { video: boolean; muted: boolean } | null;
  dmVideoStream?: MediaStream | null;
  onStartDmCall?: (withVideo: boolean) => void;
  onToggleDmCallMute?: () => void;
  onEndDmCall?: () => void;
  onJoinInvite?: (inviteCode: string) => Promise<string | null>;
}

const QUICK_EMOJIS = ['👍', '🔥', '😂', '❤️'];

const STATUS_DOT: Record<MemberPresence['status'], string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

export const ChatPanel: React.FC<ChatPanelProps> = ({
  mode,
  title,
  subtitle,
  conversationKey,
  peer,
  messages,
  selfUid,
  onSendMessage,
  onDeleteMessage,
  onToggleReaction,
  onOpenMobileSidebar,
  isRightPanelOpen,
  onToggleRightPanel,
  onInspectAuthor,
  hideHeader = false,
  activeDmCall,
  dmVideoStream,
  onStartDmCall,
  onToggleDmCallMute,
  onEndDmCall,
  onJoinInvite,
}) => {
  const [draft, setDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [replyingTo, setReplyingTo] = useState<DisplayMessage | null>(null);
  const [pickerForId, setPickerForId] = useState<string | null>(null);
  const [joiningInviteCode, setJoiningInviteCode] = useState<string | null>(
    null
  );
  const [inviteJoinStatus, setInviteJoinStatus] = useState<
    Record<string, string>
  >({});
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const pinStorageKey = `cadence_pins_${conversationKey ?? `${mode}_${title}`}`;
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(pinStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setReplyingTo(null);
    setSearchQuery('');
    setShowPinnedOnly(false);
    setPickerForId(null);
    try {
      const raw = window.localStorage.getItem(pinStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setPinnedIds(Array.isArray(parsed) ? parsed.map(String) : []);
    } catch {
      setPinnedIds([]);
    }
  }, [pinStorageKey]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = dmVideoStream ?? null;
    }
  }, [dmVideoStream]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, title]);

  const togglePinMessage = (msgId: string) => {
    setPinnedIds((prev) => {
      const next = prev.includes(msgId)
        ? prev.filter((id) => id !== msgId)
        : [msgId, ...prev];
      try {
        window.localStorage.setItem(pinStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = encodeReplyMessage(
      replyingTo
        ? { authorName: replyingTo.authorName, content: replyingTo.content }
        : null,
      draft
    );
    if (!payload) return;
    onSendMessage(payload);
    setDraft('');
    setReplyingTo(null);
  };

  const visibleMessages = useMemo(() => {
    let list = messages;
    if (showPinnedOnly) {
      list = list.filter((m) => pinnedIds.includes(m.id));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        const parsed = parseReplyMessage(m.content);
        return (
          parsed.body.toLowerCase().includes(q) ||
          m.authorName.toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [messages, showPinnedOnly, pinnedIds, searchQuery]);

  const dmDisplayLabel = peer?.displayName ?? subtitle ?? title;
  const dmHandle = peer?.username ?? title;

  return (
    <section
      aria-label={`Chat in ${mode === 'dm' ? dmDisplayLabel : title}`}
      className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF]"
    >
      {!hideHeader && (
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {onOpenMobileSidebar && (
              <button
                type="button"
                onClick={onOpenMobileSidebar}
                aria-label="Open navigation"
                className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}

            {mode === 'dm' && peer ? (
              <button
                type="button"
                onClick={() => onInspectAuthor?.(peer.uid)}
                className="flex min-w-0 items-center gap-2.5 rounded-lg px-1 py-0.5 text-left hover:bg-[#ECEEFF]"
                aria-label={`Inspect ${peer.displayName}`}
              >
                <span className="relative h-7 w-7 shrink-0">
                  <img
                    src={peer.avatar}
                    alt={peer.displayName}
                    className="h-full w-full rounded-full border-[1.5px] border-[#11131C] bg-white object-cover"
                  />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-[1.5px] border-[#11131C] ${
                      STATUS_DOT[peer.status]
                    }`}
                  />
                </span>
                <h1 className="truncate font-display text-sm font-extrabold text-[#11131C]">
                  {peer.displayName}
                </h1>
              </button>
            ) : (
              <>
                {mode === 'channel' ? (
                  <Hash className="h-4 w-4 shrink-0 text-[#11131C]" />
                ) : (
                  <AtSign className="h-4 w-4 shrink-0 text-[#4B55F6]" />
                )}
                <h1 className="truncate font-display text-sm font-extrabold text-[#11131C]">
                  {mode === 'dm' ? dmDisplayLabel : title}
                </h1>
                {subtitle && mode === 'channel' && (
                  <span className="hidden truncate text-xs font-medium text-[#3B4260] sm:inline">
                    · {subtitle}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {mode === 'dm' && (
              <>
                {onStartDmCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartDmCall(false)}
                      aria-label="Start Voice Call"
                      title="Start Voice Call"
                      className={`ink-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                        activeDmCall && !activeDmCall.video
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#ECEEFF] text-[#11131C]'
                      }`}
                    >
                      <Phone className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartDmCall(true)}
                      aria-label="Start Video Call"
                      title="Start Video Call"
                      className={`ink-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                        activeDmCall?.video
                          ? 'bg-[#48E58B] text-[#11131C]'
                          : 'bg-[#ECEEFF] text-[#11131C]'
                      }`}
                    >
                      <Video className="h-4 w-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowPinnedOnly((v) => !v)}
                  aria-label="Toggle pinned messages"
                  aria-pressed={showPinnedOnly}
                  title="Pinned Messages"
                  className={`ink-btn relative flex h-8 w-8 items-center justify-center rounded-lg ${
                    showPinnedOnly
                      ? 'bg-[#4B55F6] text-white'
                      : 'bg-[#ECEEFF] text-[#11131C]'
                  }`}
                >
                  <Pin className="h-4 w-4" />
                  {pinnedIds.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[9px] font-extrabold text-white">
                      {pinnedIds.length}
                    </span>
                  )}
                </button>
              </>
            )}

            {onToggleRightPanel && (
              <button
                type="button"
                onClick={onToggleRightPanel}
                aria-label={
                  mode === 'dm' ? 'Toggle user profile' : 'Toggle members list'
                }
                aria-pressed={isRightPanelOpen}
                title={mode === 'dm' ? 'Show User Profile' : 'Show Members List'}
                className={`ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isRightPanelOpen
                    ? 'bg-[#4B55F6] text-white'
                    : 'bg-[#ECEEFF] text-[#11131C]'
                }`}
              >
                {mode === 'dm' ? (
                  <UserCircle2 className="h-4 w-4" />
                ) : (
                  <PanelRight className="h-4 w-4" />
                )}
              </button>
            )}

            {mode === 'dm' && (
              <div className="hidden items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1 shadow-[1.5px_1.5px_0px_#11131C] sm:flex">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search @${dmHandle}`}
                  aria-label={`Search messages with ${dmHandle}`}
                  className="w-28 bg-transparent text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:outline-none md:w-36"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="text-[#4B5270] hover:text-[#11131C]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <Search className="h-3.5 w-3.5 text-[#4B5270]" />
                )}
              </div>
            )}
          </div>
        </header>
      )}

      {/* Active DM Call Strip */}
      {mode === 'dm' && activeDmCall && (
        <div className="flex shrink-0 flex-col gap-2 border-b-2 border-[#11131C] bg-[#4B55F6] px-4 py-3 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {peer && (
                <img
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="h-8 w-8 rounded-full border-2 border-[#11131C] bg-white object-cover"
                />
              )}
              <div>
                <p className="text-xs font-extrabold">
                  {activeDmCall.video ? 'Video Call' : 'Voice Call'} with{' '}
                  {dmDisplayLabel}
                </p>
                <p className="font-mono text-[10px] text-[#DCE0FF]">
                  Mic {activeDmCall.muted ? 'Muted' : 'Live'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onToggleDmCallMute && (
                <button
                  type="button"
                  onClick={onToggleDmCallMute}
                  aria-label={activeDmCall.muted ? 'Unmute call' : 'Mute call'}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] ${
                    activeDmCall.muted
                      ? 'bg-[#F43F5E] text-white'
                      : 'bg-white text-[#11131C]'
                  }`}
                >
                  {activeDmCall.muted ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              )}
              {onStartDmCall && (
                <button
                  type="button"
                  onClick={() => onStartDmCall(!activeDmCall.video)}
                  aria-label={
                    activeDmCall.video ? 'Turn off camera' : 'Turn on camera'
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C]"
                >
                  {activeDmCall.video ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <VideoOff className="h-4 w-4" />
                  )}
                </button>
              )}
              {onEndDmCall && (
                <button
                  type="button"
                  onClick={onEndDmCall}
                  aria-label="Leave call"
                  className="flex h-8 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#F43F5E] px-2.5 text-xs font-extrabold text-white"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>Leave</span>
                </button>
              )}
            </div>
          </div>

          {activeDmCall.video && dmVideoStream && (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="max-h-44 w-full rounded-xl border-2 border-[#11131C] bg-[#11131C] object-cover"
            />
          )}
        </div>
      )}

      {/* Filter Indicator */}
      {showPinnedOnly && (
        <div className="flex shrink-0 items-center justify-between border-b-2 border-[#11131C]/15 bg-[#ECEEFF] px-4 py-1.5 text-xs font-bold text-[#11131C]">
          <span>Showing {visibleMessages.length} pinned message(s)</span>
          <button
            type="button"
            onClick={() => setShowPinnedOnly(false)}
            className="text-[#4B55F6] hover:underline"
          >
            Show all
          </button>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-4">
        {visibleMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            {mode === 'dm' && peer && !searchQuery && !showPinnedOnly ? (
              <>
                <img
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="mb-3 h-16 w-16 rounded-full border-2 border-[#11131C] bg-white object-cover shadow-[3px_3px_0px_#11131C]"
                />
                <p className="font-display text-lg font-extrabold text-[#11131C]">
                  {peer.displayName}
                </p>
                <p className="font-mono text-xs font-bold text-[#4B5270]">
                  @{peer.username}
                </p>
                <p className="mt-2 max-w-xs text-xs font-medium text-[#3B4260]">
                  This is the beginning of your direct message history with{' '}
                  <span className="font-bold text-[#11131C]">
                    {peer.displayName}
                  </span>
                  .
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-base font-extrabold text-[#11131C]">
                  {showPinnedOnly
                    ? 'No pinned messages yet'
                    : searchQuery
                    ? `No messages matching "${searchQuery}"`
                    : `Welcome to ${
                        mode === 'channel' ? `#${title}` : `@${dmHandle}`
                      }`}
                </p>
                <p className="mt-1 max-w-xs text-xs font-medium text-[#3B4260]">
                  {showPinnedOnly
                    ? 'Hover over any message and click the pin icon to save it here.'
                    : searchQuery
                    ? 'Try a different keyword or clear the search box.'
                    : 'This is the start of the conversation. Send a message below.'}
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-0.5">
            {visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : undefined;
              const isGrouped = shouldGroupWithPrevious(prev, msg);
              const parsed = parseReplyMessage(msg.content);
              const isPinned = pinnedIds.includes(msg.id);

              return (
                <article
                  key={msg.id}
                  className={`group relative rounded-xl border-[1.5px] px-2.5 transition-colors hover:border-[#11131C]/20 hover:bg-[#ECEEFF] ${
                    isPinned
                      ? 'border-[#4B55F6]/35 bg-[#ECEEFF]/75'
                      : 'border-transparent'
                  } ${isGrouped ? 'py-0.5' : 'mt-2.5 pt-1.5 pb-1'}`}
                >
                  {/* Reply Reference Line */}
                  {parsed.replyTo && (
                    <div className="mb-1 flex items-center gap-1.5 pl-[18px] text-xs text-[#3B4260]">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-4 rounded-tl-md border-l-2 border-t-2 border-[#4B55F6]"
                      />
                      <span className="font-extrabold text-[#4B55F6]">
                        @{parsed.replyTo.authorName}
                      </span>
                      <span
                        dir="auto"
                        className="truncate text-[11px] font-medium text-[#3B4260]"
                      >
                        {parsed.replyTo.snippet}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    {isGrouped ? (
                      <div className="flex w-9 shrink-0 items-center justify-end pt-0.5">
                        <span className="font-mono text-[10px] font-semibold text-[#4B5270] opacity-0 transition-opacity duration-75 group-hover:opacity-100">
                          {msg.timestampLabel}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onInspectAuthor?.(msg.authorUid)}
                        className="mt-0.5 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6]"
                        aria-label={`Inspect ${msg.authorName}`}
                      >
                        <img
                          src={msg.authorAvatar}
                          alt={msg.authorName}
                          className="h-9 w-9 rounded-full border-2 border-[#11131C] bg-white object-cover"
                        />
                      </button>
                    )}

                    <div className="min-w-0 flex-1">
                      {!isGrouped && (
                        <div className="flex items-baseline gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectAuthor?.(msg.authorUid)}
                            className="text-sm font-extrabold text-[#11131C] hover:underline"
                          >
                            {msg.authorName}
                          </button>
                          <span className="font-mono text-[11px] font-semibold text-[#4B5270]">
                            {msg.timestampLabel}
                          </span>
                          {isPinned && (
                            <span className="inline-flex items-center gap-0.5 rounded border border-[#11131C]/30 bg-[#A5AEFF]/50 px-1 py-0.2 font-mono text-[9px] font-extrabold text-[#11131C]">
                              <Pin className="h-2.5 w-2.5" />
                              PINNED
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-left text-sm leading-relaxed font-medium text-[#1F2437] break-words whitespace-pre-wrap">
                        <span dir="auto">{parsed.body}</span>
                      </p>

                      {onJoinInvite &&
                        extractInviteCodesFromText(parsed.body).map((code) => {
                          const err = inviteJoinStatus[code];
                          return (
                            <div
                              key={code}
                              className="mt-2 max-w-xs rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] p-3 shadow-[2px_2px_0px_#11131C]"
                            >
                              <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase">
                                Server Invite
                              </p>
                              <p className="mt-0.5 font-mono text-xs font-extrabold text-[#4B55F6]">
                                Invite Code: {code}
                              </p>
                              {err && (
                                <p className="mt-1 text-[11px] font-bold text-[#E11D48]">
                                  {err}
                                </p>
                              )}
                              <button
                                type="button"
                                disabled={joiningInviteCode === code}
                                onClick={async () => {
                                  setJoiningInviteCode(code);
                                  const msgErr = await onJoinInvite(code);
                                  setJoiningInviteCode(null);
                                  if (msgErr) {
                                    setInviteJoinStatus((prev) => ({
                                      ...prev,
                                      [code]: msgErr,
                                    }));
                                  }
                                }}
                                className="ink-btn mt-2.5 w-full rounded-lg bg-[#48E58B] py-1.5 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
                              >
                                {joiningInviteCode === code
                                  ? 'Joining...'
                                  : 'Join Server'}
                              </button>
                            </div>
                          );
                        })}

                      {msg.reactions &&
                        msg.reactions.length > 0 &&
                        onToggleReaction && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {msg.reactions.map((rx) => {
                              const reacted = rx.userIds.includes(selfUid);
                              return (
                                <button
                                  key={rx.emoji}
                                  type="button"
                                  onClick={() =>
                                    onToggleReaction(msg.id, rx.emoji)
                                  }
                                  className={`inline-flex items-center gap-1 rounded-md border-[1.5px] px-2 py-0.5 text-xs font-bold ${
                                    reacted
                                      ? 'border-[#11131C] bg-[#4B55F6] text-white'
                                      : 'border-[#11131C] bg-white text-[#11131C]'
                                  }`}
                                >
                                  <span>{rx.emoji}</span>
                                  <span className="font-mono text-[11px] tabular-nums">
                                    {rx.userIds.length}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                    </div>

                    {/* Hover Actions Bar */}
                    <div className="absolute -top-2.5 right-2.5 z-10 flex items-center gap-0.5 rounded-lg border-2 border-[#11131C] bg-white p-0.5 opacity-0 shadow-[2px_2px_0px_#11131C] transition-opacity duration-75 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(msg);
                          inputRef.current?.focus();
                        }}
                        aria-label={`Reply to ${msg.authorName}`}
                        title="Reply"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#11131C] hover:bg-[#DCE0FF]"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePinMessage(msg.id)}
                        aria-label={isPinned ? 'Unpin message' : 'Pin message'}
                        title={isPinned ? 'Unpin message' : 'Pin message'}
                        className={`flex h-7 w-7 items-center justify-center rounded-md hover:bg-[#DCE0FF] ${
                          isPinned ? 'text-[#4B55F6]' : 'text-[#11131C]'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>

                      {onToggleReaction && (
                        <button
                          type="button"
                          onClick={() =>
                            setPickerForId((cur) =>
                              cur === msg.id ? null : msg.id
                            )
                          }
                          aria-label="Add reaction"
                          title="Add Reaction"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#11131C] hover:bg-[#DCE0FF]"
                        >
                          <SmilePlus className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {onDeleteMessage && msg.authorUid === selfUid && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msg.id)}
                          aria-label="Delete message"
                          title="Delete"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#E11D48] hover:bg-[#FFE4E8]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {pickerForId === msg.id && onToggleReaction && (
                      <div className="absolute right-3 top-6 z-20 flex items-center gap-1 rounded-lg border-2 border-[#11131C] bg-white p-1 shadow-[2px_2px_0px_#11131C]">
                        {QUICK_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              onToggleReaction(msg.id, emoji);
                              setPickerForId(null);
                            }}
                            className="rounded px-1.5 py-0.5 text-sm hover:bg-[#DCE0FF]"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t-2 border-[#11131C]/15 bg-[#D8DCFF] p-3"
      >
        {replyingTo && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-t-xl border-2 border-b-0 border-[#11131C] bg-[#ECEEFF] px-3 py-1.5 text-xs">
            <div className="flex min-w-0 items-center gap-1.5">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-[#4B55F6]" />
              <span className="font-bold text-[#3B4260]">Replying to</span>
              <span className="font-extrabold text-[#11131C]">
                @{replyingTo.authorName}
              </span>
              <span dir="auto" className="truncate text-[#4B5270]">
                {parseReplyMessage(replyingTo.content).body}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancel reply"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#11131C] bg-white text-[#11131C] hover:bg-[#FFE4E8]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[2px_2px_0px_#11131C]">
          <input
            ref={inputRef}
            type="text"
            dir="auto"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              mode === 'channel'
                ? `Message #${title}`
                : `Message @${dmDisplayLabel}`
            }
            aria-label={`Message ${mode === 'dm' ? dmDisplayLabel : title}`}
            className="min-w-0 flex-1 bg-transparent px-2.5 text-sm font-medium text-[#11131C] placeholder:text-[#64748B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] disabled:opacity-45"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
};
