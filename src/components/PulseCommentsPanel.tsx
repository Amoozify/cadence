import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Send,
  Smile,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import {
  PulseComment,
  PulseDrop,
  formatCompactCount,
  formatRelativeTime,
  pulseStore,
  slugHandle,
} from '../lib/pulseEngine';
import {
  isProxiedGifCdnUrl,
  parseCustomEmojiToken,
  toProxiedMediaUrl,
} from '../utils/chatPayloads';
import { EmojiGifPicker } from './EmojiGifPicker';
import { HubRoleBadge, VerifiedBadge, VoskPlusBadge } from './OwnerBadge';
import { TwemojiText } from './Twemoji';

const QUICK_REACTIONS = ['🔥', '❤️', '😂', '👏', '🎵', '💀', '😍', '⚡'];
const CUSTOM_EMOJI_SPLIT_RE = /(\[\[ce:[^|\]]+\|https:\/\/[^\]\s]+\]\])/g;

const CommentAvatar: React.FC<{
  src?: string;
  alt: string;
  sizeClass?: string;
}> = ({ src, alt, sizeClass = 'h-9 w-9' }) => {
  const [failed, setFailed] = useState(false);
  const initial = (alt || '?').trim().slice(0, 2).toUpperCase();

  if (!src || failed) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] font-display text-[11px] font-extrabold text-white ${sizeClass}`}
      >
        {initial}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full border-2 border-[#11131C] bg-[#1E2338] object-cover ${sizeClass}`}
    />
  );
};

const InlineSuperEmoji: React.FC<{
  name: string;
  url: string;
  sizeClass: string;
}> = ({ name, url, sizeClass }) => {
  const [stage, setStage] = useState<'direct' | 'proxy' | 'failed'>('direct');

  if (stage === 'failed') {
    return (
      <span className="inline-flex items-center rounded bg-[#252B46] px-1 py-0.5 font-mono text-[10px] font-bold text-[#CBD3F2]">
        :{name}:
      </span>
    );
  }

  return (
    <img
      src={stage === 'proxy' ? toProxiedMediaUrl(url) : url}
      alt={`:${name}:`}
      title={`:${name}:`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() =>
        setStage((prev) => (prev === 'direct' ? 'proxy' : 'failed'))
      }
      className={`inline-block align-middle object-contain select-none ${sizeClass}`}
    />
  );
};

const CommentGif: React.FC<{ url: string }> = ({ url }) => {
  const preferProxy = isProxiedGifCdnUrl(url);
  const [stage, setStage] = useState<'primary' | 'fallback' | 'failed'>(
    'primary'
  );

  if (stage === 'failed') {
    return (
      <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-2xl border border-[#2B314E] bg-[#1B1F33] px-3 py-2 text-[11px] font-bold text-[#94A3B8]">
        <ImageIcon className="h-3.5 w-3.5" />
        <span>GIF unavailable</span>
      </div>
    );
  }

  const resolvedSrc =
    stage === 'primary'
      ? preferProxy
        ? toProxiedMediaUrl(url)
        : url
      : preferProxy
        ? url
        : toProxiedMediaUrl(url);

  return (
    <div className="mt-1.5 overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#0B0D16] shadow-[3px_3px_0px_#06070C] inline-block max-w-[210px]">
      <img
        src={resolvedSrc}
        alt="GIF comment"
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() =>
          setStage((prev) => (prev === 'primary' ? 'fallback' : 'failed'))
        }
        className="block max-h-[170px] w-full object-cover"
      />
    </div>
  );
};

const CommentTextContent: React.FC<{ text: string }> = ({ text }) => {
  const parsed = useMemo(() => {
    if (!text) return { parts: [] as Array<{ kind: 'text'; value: string } | { kind: 'ce'; name: string; url: string; raw: string }>, jumbo: false };
    const chunks = text.split(CUSTOM_EMOJI_SPLIT_RE).filter(Boolean);
    const parts: Array<
      | { kind: 'text'; value: string }
      | { kind: 'ce'; name: string; url: string; raw: string }
    > = [];
    let ceCount = 0;
    let hasVisibleText = false;

    for (const chunk of chunks) {
      const ce = parseCustomEmojiToken(chunk);
      if (ce) {
        parts.push({ kind: 'ce', name: ce.name, url: ce.url, raw: chunk });
        ceCount += 1;
      } else {
        if (chunk.trim().length > 0) hasVisibleText = true;
        parts.push({ kind: 'text', value: chunk });
      }
    }

    const jumbo = !hasVisibleText && ceCount >= 1 && ceCount <= 3;
    return { parts, jumbo };
  }, [text]);

  if (!text.trim()) return null;

  return (
    <p
      dir="auto"
      className={`mt-0.5 break-words text-[#E8ECFF] ${
        parsed.jumbo
          ? 'flex flex-wrap items-center gap-1.5 py-1'
          : 'text-[13px] leading-snug'
      }`}
    >
      {parsed.parts.map((part, idx) =>
        part.kind === 'ce' ? (
          <InlineSuperEmoji
            key={`${part.name}-${idx}`}
            name={part.name}
            url={part.url}
            sizeClass={
              parsed.jumbo ? 'h-12 w-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]' : 'mx-0.5 h-6 w-6'
            }
          />
        ) : (
          <TwemojiText key={`t-${idx}`} text={part.value} />
        )
      )}
    </p>
  );
};

export interface PulseCommentsBodyProps {
  drop: PulseDrop;
  comments: PulseComment[];
  selfMember: MemberPresence;
  members: MemberPresence[];
  embedded?: boolean;
  onOpenAuthorProfile?: (comment: PulseComment) => void;
}

export const PulseCommentsBody: React.FC<PulseCommentsBodyProps> = ({
  drop,
  comments,
  selfMember,
  members,
  embedded = false,
  onOpenAuthorProfile,
}) => {
  const [draft, setDraft] = useState('');
  const [pendingSuperTokens, setPendingSuperTokens] = useState<
    Array<{ id: string; raw: string; name: string; url: string }>
  >([]);
  const [replyTarget, setReplyTarget] = useState<{
    rootId: string;
    authorName: string;
    authorUid: string;
  } | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const [pickerTab, setPickerTab] = useState<'emoji' | 'super' | 'gif' | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasVoskPlus =
    selfMember.voskPlusTier === 'basic' || selfMember.voskPlusTier === 'plus';

  const membersByUid = useMemo(() => {
    const map = new Map<string, MemberPresence>();
    members.forEach((m) => map.set(m.uid, m));
    return map;
  }, [members]);

  // Group comments into top-level threads and replies sorted chronologically
  const { rootComments, repliesByParent } = useMemo(() => {
    const roots: PulseComment[] = [];
    const byParent: Record<string, PulseComment[]> = {};
    const validIds = new Set(comments.map((c) => c.id));

    for (const c of comments) {
      if (c.parentId && validIds.has(c.parentId)) {
        if (!byParent[c.parentId]) byParent[c.parentId] = [];
        byParent[c.parentId].push(c);
      } else {
        roots.push(c);
      }
    }

    // Newest root first; replies oldest-to-newest for natural reading
    roots.sort((a, b) => b.createdAtMs - a.createdAtMs);
    Object.values(byParent).forEach((list) =>
      list.sort((a, b) => a.createdAtMs - b.createdAtMs)
    );

    return { rootComments: roots, repliesByParent: byParent };
  }, [comments]);

  const handleStartReply = (comment: PulseComment, rootId: string) => {
    setReplyTarget({
      rootId,
      authorName: comment.authorName,
      authorUid: comment.authorUid,
    });
    setExpandedThreads((prev) => ({ ...prev, [rootId]: true }));
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSelectPickerEmoji = (emojiOrToken: string) => {
    const ce = parseCustomEmojiToken(emojiOrToken);
    if (ce) {
      if (!hasVoskPlus) return;
      setPendingSuperTokens((prev) => [
        ...prev.slice(-7),
        {
          id: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          raw: emojiOrToken,
          name: ce.name,
          url: ce.url,
        },
      ]);
      setPickerTab(null);
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }
    setDraft((prev) => `${prev}${emojiOrToken}`);
  };

  const submitCommentPayload = (payload: { text: string; gifUrl?: string }) => {
    const trimmedText = payload.text.trim();
    if (!trimmedText && !payload.gifUrl) return;

    const parentId = replyTarget?.rootId ?? null;
    pulseStore.addComment(drop.id, {
      authorUid: selfMember.uid,
      authorName: selfMember.displayName,
      authorAvatar: selfMember.avatar,
      authorVoskPlusTier: selfMember.voskPlusTier ?? null,
      text: trimmedText,
      gifUrl: payload.gifUrl,
      parentId,
      replyToAuthorName: replyTarget?.authorName,
      replyToUid: replyTarget?.authorUid,
      likedByUids: [],
    });

    if (parentId) {
      setExpandedThreads((prev) => ({ ...prev, [parentId]: true }));
    }
    setDraft('');
    setPendingSuperTokens([]);
    setReplyTarget(null);
    setPickerTab(null);
  };

  const handleSendGif = (gifUrl: string) => {
    const combinedText = [draft.trim(), ...pendingSuperTokens.map((t) => t.raw)]
      .filter(Boolean)
      .join(' ');
    submitCommentPayload({ text: combinedText, gifUrl });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const combinedText = [draft.trim(), ...pendingSuperTokens.map((t) => t.raw)]
      .filter(Boolean)
      .join(' ');
    submitCommentPayload({ text: combinedText });
  };

  const canSubmit = draft.trim().length > 0 || pendingSuperTokens.length > 0;

  const renderBadges = (c: PulseComment) => {
    const member = membersByUid.get(c.authorUid);
    const handle = member ? slugHandle(member.username) : slugHandle(c.authorName);
    const verified = pulseStore.isVerified(handle, {
      email: member?.email,
      isOwner: member?.isOwner,
      hubRole: member?.hubRole,
    });
    const plusTier = member?.voskPlusTier ?? c.authorVoskPlusTier ?? null;
    const hasHubRole = member?.hubRole === 'owner' || member?.hubRole === 'manager' || member?.isOwner;

    return (
      <span className="inline-flex shrink-0 items-center gap-1 align-middle">
        {verified && <VerifiedBadge size="xs" />}
        {hasHubRole && (
          <HubRoleBadge
            role={member?.isOwner ? 'owner' : member?.hubRole}
            size="xs"
          />
        )}
        {plusTier && <VoskPlusBadge size="xs" tier={plusTier} />}
      </span>
    );
  };

  const renderRow = (c: PulseComment, rootId: string, isReply = false) => {
    const likes = c.likedByUids ?? [];
    const isLiked = likes.includes(selfMember.uid);
    const canDelete = c.authorUid === selfMember.uid;

    return (
      <div
        key={c.id}
        className={`group flex items-start gap-2.5 ${isReply ? 'py-1.5' : 'py-2'}`}
      >
        <button
          type="button"
          onClick={() => onOpenAuthorProfile?.(c)}
          className="mt-0.5 shrink-0 focus:outline-none"
        >
          <CommentAvatar
            src={c.authorAvatar}
            alt={c.authorName}
            sizeClass={isReply ? 'h-7 w-7' : 'h-9 w-9'}
          />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <button
              type="button"
              onClick={() => onOpenAuthorProfile?.(c)}
              className="truncate font-display text-[13px] font-extrabold text-white hover:text-[#FDE047] hover:underline"
            >
              {c.authorName}
            </button>
            {renderBadges(c)}
            <span className="font-mono text-[10px] font-semibold text-[#7E87AC]">
              {formatRelativeTime(c.createdAtMs)}
            </span>
          </div>

          {isReply && c.replyToAuthorName && (
            <div className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#8B95FF]">
              <CornerDownRight className="h-3 w-3 shrink-0" />
              <span>@{slugHandle(c.replyToAuthorName)}</span>
            </div>
          )}

          {c.text && <CommentTextContent text={c.text} />}
          {c.gifUrl && <CommentGif url={c.gifUrl} />}

          <div className="mt-1 flex items-center gap-3.5 text-[11px] font-bold text-[#8E98C2]">
            {likes.length > 0 && (
              <span className="font-mono tabular-nums text-[#CBD3F2]">
                {formatCompactCount(likes.length)}{' '}
                {likes.length === 1 ? 'like' : 'likes'}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleStartReply(c, rootId)}
              className="transition-colors hover:text-white"
            >
              Reply
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => pulseStore.deleteComment(drop.id, c.id)}
                className="inline-flex items-center gap-1 text-[#8E98C2] opacity-80 transition-opacity hover:text-[#FB7185] sm:opacity-0 sm:group-hover:opacity-100"
              >
                <Trash2 className="h-3 w-3" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => pulseStore.toggleCommentLike(drop.id, c.id, selfMember.uid)}
          aria-label={isLiked ? 'Unlike comment' : 'Like comment'}
          className="mt-1 flex shrink-0 flex-col items-center gap-0.5 p-1 transition-transform active:scale-90"
        >
          <Heart
            className={`h-4 w-4 transition-colors ${
              isLiked
                ? 'fill-[#FF4D79] text-[#FF4D79]'
                : 'text-[#7E87AC] hover:text-white'
            }`}
          />
          {likes.length > 0 && (
            <span
              className={`font-mono text-[9px] font-bold tabular-nums ${
                isLiked ? 'text-[#FF4D79]' : 'text-[#7E87AC]'
              }`}
            >
              {formatCompactCount(likes.length)}
            </span>
          )}
        </button>
      </div>
    );
  };

  return (
    <div
      className={`relative flex flex-col ${
        embedded ? 'flex-1 min-h-0' : 'flex-1 min-h-0'
      }`}
    >
      {/* Comments List */}
      <div
        className={`flex-1 overflow-y-auto ${
          embedded ? 'px-3.5 py-2' : 'px-4 py-2'
        }`}
      >
        {rootComments.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#1E2338] text-[#9CA6FF] shadow-[3px_3px_0px_#06070C]">
              <MessageCircle className="h-6 w-6" />
            </span>
            <p className="mt-3 font-display text-sm font-extrabold text-white">
              No comments yet
            </p>
            <p className="mt-1 max-w-[220px] text-xs font-medium text-[#8E98C2]">
              Drop a reaction, reply, or GIF to start the vibe.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {rootComments.map((root) => {
              const replies = repliesByParent[root.id] ?? [];
              const isExpanded = Boolean(expandedThreads[root.id]);

              return (
                <div key={root.id}>
                  {renderRow(root, root.id, false)}
                  {replies.length > 0 && (
                    <div className="ml-11 mt-0.5 border-l-2 border-[#252B46] pl-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedThreads((prev) => ({
                            ...prev,
                            [root.id]: !prev[root.id],
                          }))
                        }
                        className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#9CA6FF] hover:text-white"
                      >
                        <span className="h-[1.5px] w-4 bg-[#3D4670]" />
                        {isExpanded ? (
                          <>
                            <span>Hide replies</span>
                            <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            <span>
                              View replies ({replies.length})
                            </span>
                            <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                      {isExpanded && (
                        <div className="space-y-0.5">
                          {replies.map((reply) => renderRow(reply, root.id, true))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Instagram-style Pill Composer */}
      <div
        className={`relative shrink-0 border-t border-white/10 bg-[#111422]/95 ${
          embedded ? 'px-3 py-2.5' : 'px-3.5 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {/* Picker Popover cleanly anchored right above composer */}
        {pickerTab && (
          <div className="absolute inset-x-2 bottom-full z-30 mb-2 flex justify-center sm:inset-x-auto sm:right-2">
            <div className="max-h-[340px] max-w-full overflow-auto rounded-3xl border-2 border-[#11131C] shadow-[6px_6px_0px_#06070C]">
              <EmojiGifPicker
                initialTab={pickerTab}
                superLocked={!hasVoskPlus}
                superLockedMessage="Vosk+ badge required to post Super Emojis in Pulse comments."
                onSelectEmoji={handleSelectPickerEmoji}
                onSendGifUrl={handleSendGif}
                onClose={() => setPickerTab(null)}
              />
            </div>
          </div>
        )}
        {/* Quick reaction bar */}
        <div className="mb-2 flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {QUICK_REACTIONS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setDraft((prev) => `${prev}${em}`)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1C2035] text-base transition-transform hover:scale-110 hover:bg-[#272D4A] active:scale-95"
            >
              {em}
            </button>
          ))}
        </div>

        {/* Replying to indicator */}
        {replyTarget && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-[#323A60] bg-[#1A1F36] px-3 py-1.5 text-[11px] font-bold text-[#CBD3F2]">
            <span className="truncate">
              Replying to{' '}
              <span className="font-extrabold text-[#FDE047]">
                @{slugHandle(replyTarget.authorName)}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              aria-label="Cancel reply"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2B314E] text-white hover:bg-[#F43F5E]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Pending Super Emojis preview strip (visual chips, never raw tokens) */}
        {pendingSuperTokens.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {pendingSuperTokens.map((tok) => (
              <span
                key={tok.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#48E58B]/50 bg-[#1B233A] py-1 pl-2 pr-1.5"
              >
                <img
                  src={tok.url}
                  alt={tok.name}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 object-contain"
                />
                <span className="max-w-[70px] truncate text-[10px] font-bold text-[#CBD3F2]">
                  {tok.name}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPendingSuperTokens((prev) =>
                      prev.filter((item) => item.id !== tok.id)
                    )
                  }
                  aria-label={`Remove ${tok.name}`}
                  className="flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-white hover:bg-[#F43F5E]"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <CommentAvatar
            src={selfMember.avatar}
            alt={selfMember.displayName}
            sizeClass="h-8 w-8"
          />

          <div className="flex flex-1 items-center gap-1 rounded-full border-2 border-[#2A3150] bg-[#191D30] py-1 pl-3.5 pr-1.5 transition-colors focus-within:border-[#4B55F6]">
            <input
              ref={inputRef}
              type="text"
              dir="auto"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                replyTarget
                  ? `Reply to @${slugHandle(replyTarget.authorName)}...`
                  : 'Add a comment...'
              }
              className="h-8 min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-white placeholder-[#7E87AC] focus:outline-none"
            />

            <button
              type="button"
              onClick={() => setPickerTab((cur) => (cur === 'gif' ? null : 'gif'))}
              title="Post a GIF"
              className={`rounded-full px-2 py-1 font-mono text-[10px] font-extrabold transition-colors ${
                pickerTab === 'gif'
                  ? 'bg-[#FF6B9E] text-[#11131C]'
                  : 'bg-[#252B46] text-[#CBD3F2] hover:bg-[#323A5C] hover:text-white'
              }`}
            >
              GIF
            </button>

            <button
              type="button"
              onClick={() => setPickerTab((cur) => (cur === 'super' ? null : 'super'))}
              title={
                hasVoskPlus
                  ? 'Super Emojis (Vosk+)'
                  : 'Super Emojis require Vosk+ badge'
              }
              className={`flex h-7 items-center gap-0.5 rounded-full px-2 text-[10px] font-extrabold transition-colors ${
                pickerTab === 'super'
                  ? 'bg-[#48E58B] text-[#11131C]'
                  : hasVoskPlus
                    ? 'bg-[#1D2D3A] text-[#48E58B] hover:bg-[#234052]'
                    : 'bg-[#252B46] text-[#94A3B8] hover:text-[#FDE047]'
              }`}
            >
              {hasVoskPlus ? (
                <Zap className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3 w-3" />
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setPickerTab((cur) => (cur === 'emoji' ? null : 'emoji'))
              }
              title="Emoji"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                pickerTab === 'emoji'
                  ? 'bg-[#FDE047] text-[#11131C]'
                  : 'text-[#94A3B8] hover:bg-[#252B46] hover:text-white'
              }`}
            >
              <Smile className="h-4 w-4" />
            </button>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Post comment"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#06070C] transition-all hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-40"
          >
            <Send className="h-4 w-4 stroke-[2.5]" />
          </button>
        </form>
      </div>
    </div>
  );
};

interface PulseCommentsPanelProps {
  drop: PulseDrop;
  comments: PulseComment[];
  selfMember: MemberPresence;
  members: MemberPresence[];
  onClose: () => void;
  onOpenAuthorProfile?: (comment: PulseComment) => void;
}

export const PulseCommentsPanel: React.FC<PulseCommentsPanelProps> = ({
  drop,
  comments,
  selfMember,
  members,
  onClose,
  onOpenAuthorProfile,
}) => {
  const totalCount = drop.baseComments + comments.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[78dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border-2 border-[#11131C] bg-[#141726]/98 shadow-[8px_8px_0px_#06070C] sm:h-[min(82dvh,640px)] sm:rounded-[28px] dark:border-[#323958]"
      >
        {/* Instagram-style centered header with X on left */}
        <div className="relative flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#22273D] text-white transition-colors hover:bg-[#2F3656]"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col items-center">
            <h3 className="font-display text-sm font-extrabold tracking-tight text-white">
              Comments
            </h3>
            <span className="font-mono text-[10px] font-bold text-[#8E98C2] tabular-nums">
              {formatCompactCount(totalCount)} · @{drop.creatorHandle}
            </span>
          </div>

          <span className="h-8 w-8 shrink-0" aria-hidden="true" />
        </div>

        <PulseCommentsBody
          drop={drop}
          comments={comments}
          selfMember={selfMember}
          members={members}
          onOpenAuthorProfile={onOpenAuthorProfile}
        />
      </div>
    </div>
  );
};
