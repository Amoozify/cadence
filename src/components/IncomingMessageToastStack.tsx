import React, { useEffect, useRef, useState } from 'react';
import { BellOff, Gamepad2, Reply, Send, X } from 'lucide-react';
import { PresenceStatus } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';

export interface IncomingMessageToastItem {
  id: string;
  kind: 'dm' | 'channel' | 'game';
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  authorDecoration?: string | null;
  authorStatus?: PresenceStatus;
  contextLabel: string;
  preview: string;
  gameName?: string;
  gameCoverUrl?: string | null;
  serverId?: string;
  channelId?: string;
  createdAtMs: number;
  exiting?: boolean;
}

const STATUS_DOT: Record<PresenceStatus, string> = {
  online: 'bg-[#48E58B]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#EF4444]',
  offline: 'bg-[#94A3B8]',
};

const TOAST_DURATION_MS = 6500;

interface ToastCardProps {
  item: IncomingMessageToastItem;
  onOpen: (item: IncomingMessageToastItem) => void;
  onRequestDismiss: (id: string) => void;
  onQuickReply?: (item: IncomingMessageToastItem, text: string) => void;
  onMute?: (item: IncomingMessageToastItem, scope: 'thread' | '1h' | 'forever') => void;
}

const IncomingMessageToastCard: React.FC<ToastCardProps> = ({
  item,
  onOpen,
  onRequestDismiss,
  onQuickReply,
  onMute,
}) => {
  const [hovered, setHovered] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [muteOpen, setMuteOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [gameImgFailed, setGameImgFailed] = useState(false);
  const remainingRef = useRef(TOAST_DURATION_MS);
  const startedAtRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isGameNotif = item.kind === 'game';
  const isPaused = hovered || replyOpen || muteOpen || Boolean(feedback);

  useEffect(() => {
    if (item.exiting || isPaused) return;
    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      onRequestDismiss(item.id);
    }, Math.max(400, remainingRef.current));
    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(400, remainingRef.current - elapsed);
    };
  }, [item.id, item.exiting, isPaused, onRequestDismiss]);

  useEffect(() => {
    if (replyOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [replyOpen]);

  const submitReply = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || !onQuickReply) return;
    onQuickReply(item, clean);
    setReplyOpen(false);
    setFeedback('Reply sent');
    window.setTimeout(() => onRequestDismiss(item.id), 850);
  };

  const triggerMute = (scope: 'thread' | '1h' | 'forever') => {
    onMute?.(item, scope);
    setMuteOpen(false);
    setFeedback(
      scope === 'thread'
        ? 'Chat muted'
        : scope === '1h'
          ? 'Notifications silenced for 1 hour'
          : 'All notifications silenced'
    );
    window.setTimeout(() => onRequestDismiss(item.id), 850);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ '--vosk-toast-duration': `${TOAST_DURATION_MS}ms` } as React.CSSProperties}
      className={`vosk-msg-toast-card pointer-events-auto relative flex w-[356px] max-w-[calc(100vw-2rem)] flex-col gap-2 overflow-hidden rounded-2xl border border-[#9CA6FF]/25 bg-[#141620]/96 px-3.5 py-3 text-white shadow-[0_16px_36px_rgba(0,0,0,0.58)] backdrop-blur-md transition-[border-color,background-color] duration-150 hover:border-[#9CA6FF]/45 ${
        item.exiting ? 'vosk-msg-toast-exit' : 'vosk-msg-toast-enter'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-gradient-to-b from-[#4B55F6] to-[#48E58B]"
      />

      <div className="flex items-start gap-3 pl-1">
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          {isGameNotif ? (
            <div className="relative h-11 w-11 shrink-0">
              {item.gameCoverUrl && !gameImgFailed ? (
                <img
                  src={item.gameCoverUrl}
                  alt={item.gameName || item.authorName}
                  referrerPolicy="no-referrer"
                  onError={() => setGameImgFailed(true)}
                  className="h-11 w-11 rounded-[11px] border-2 border-white/20 bg-[#1A1F33] object-cover shadow-[0_3px_10px_rgba(0,0,0,0.35)]"
                />
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-[11px] border-2 border-white/20 bg-gradient-to-br from-[#4B55F6] via-[#7C3AED] to-[#48E58B] text-white shadow-[0_3px_10px_rgba(0,0,0,0.35)]">
                  <Gamepad2 className="h-5 w-5" />
                </span>
              )}
              {item.authorAvatar && (
                <img
                  src={item.authorAvatar}
                  alt={item.authorName}
                  referrerPolicy="no-referrer"
                  className="absolute -bottom-1 -right-1 h-[21px] w-[21px] rounded-full border-2 border-[#161824] bg-[#23283D] object-cover shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                />
              )}
            </div>
          ) : (
            <DecoratedAvatar
              src={item.authorAvatar}
              alt={item.authorName}
              decorationId={item.authorDecoration}
              sizeClass="h-11 w-11"
              imgClassName="border-2 border-white/20 bg-[#1E2235]"
              statusDotClass={STATUS_DOT[item.authorStatus ?? 'online']}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-white">
                {item.authorName}
              </p>
              <span className="max-w-[138px] shrink-0 truncate rounded-full border border-[#9CA6FF]/25 bg-[#4B55F6]/20 px-2 py-0.5 text-[10px] font-bold text-[#C7D0FF]">
                {item.contextLabel}
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs leading-snug text-[#D6DDF8]">
              {item.preview}
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onRequestDismiss(item.id)}
          aria-label="Dismiss message notification"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[#8E98C2] transition-colors hover:bg-[#F43F5E]/25 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {feedback ? (
        <div className="pl-1">
          <span className="inline-flex items-center rounded-lg border border-[#48E58B]/40 bg-[#48E58B]/15 px-2.5 py-1 text-[11px] font-bold text-[#86EFAC]">
            {feedback}
          </span>
        </div>
      ) : (
        <>
          {(onQuickReply || onMute) && (
            <div className="flex items-center justify-between gap-2 pl-1">
              <div className="flex items-center gap-1.5">
                {onQuickReply && !isGameNotif && (
                  <button
                    type="button"
                    onClick={() => {
                      setMuteOpen(false);
                      setReplyOpen((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      replyOpen
                        ? 'border-[#7C86FF] bg-[#4B55F6]/40 text-white'
                        : 'border-white/15 bg-white/5 text-[#DBE2FF] hover:border-[#9CA6FF]/45 hover:bg-[#4B55F6]/25 hover:text-white'
                    }`}
                  >
                    <Reply className="h-3 w-3" />
                    <span>Reply</span>
                  </button>
                )}
                {onMute && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyOpen(false);
                      setMuteOpen((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      muteOpen
                        ? 'border-[#FDE047]/50 bg-[#F59E0B]/25 text-[#FDE68A]'
                        : 'border-white/15 bg-white/5 text-[#DBE2FF] hover:border-[#FDE047]/45 hover:bg-[#F59E0B]/20 hover:text-[#FDE68A]'
                    }`}
                  >
                    <BellOff className="h-3 w-3" />
                    <span>Silent</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="text-[10px] font-semibold text-[#7E88B0] hover:text-[#CBD3F2]"
              >
                Click to open
              </button>
            </div>
          )}

          {replyOpen && (
            <form onSubmit={submitReply} className="flex items-center gap-1.5 pl-1">
              <input
                ref={inputRef}
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setReplyOpen(false);
                  }
                }}
                placeholder={`Reply to ${item.authorName}...`}
                maxLength={1000}
                className="h-8 min-w-0 flex-1 rounded-lg border border-[#9CA6FF]/35 bg-[#0B0D16]/90 px-2.5 text-xs text-white placeholder-[#7E88B0] outline-none focus:border-[#48E58B]"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#48E58B] px-2.5 text-[11px] font-extrabold text-[#11131C] disabled:opacity-45"
              >
                <Send className="h-3 w-3" />
                <span>Send</span>
              </button>
            </form>
          )}

          {muteOpen && (
            <div className="flex flex-wrap items-center gap-1.5 pl-1">
              <button
                type="button"
                onClick={() => triggerMute('thread')}
                className="rounded-lg border border-[#FDE047]/35 bg-[#FDE047]/10 px-2.5 py-1 text-[10.5px] font-bold text-[#FDE68A] hover:bg-[#FDE047]/25 hover:text-white"
              >
                {item.kind === 'channel'
                  ? 'Mute channel'
                  : item.kind === 'game'
                    ? 'Mute player'
                    : 'Mute this chat'}
              </button>
              <button
                type="button"
                onClick={() => triggerMute('1h')}
                className="rounded-lg border border-[#FDE047]/35 bg-[#FDE047]/10 px-2.5 py-1 text-[10.5px] font-bold text-[#FDE68A] hover:bg-[#FDE047]/25 hover:text-white"
              >
                Silent 1h
              </button>
              <button
                type="button"
                onClick={() => triggerMute('forever')}
                className="rounded-lg border border-[#FDE047]/35 bg-[#FDE047]/10 px-2.5 py-1 text-[10.5px] font-bold text-[#FDE68A] hover:bg-[#FDE047]/25 hover:text-white"
              >
                Silent all
              </button>
            </div>
          )}
        </>
      )}

      <span
        aria-hidden="true"
        className="vosk-msg-toast-progress pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-[#4B55F6] to-[#48E58B]"
        style={isPaused ? { animationPlayState: 'paused' } : undefined}
      />
    </div>
  );
};

interface IncomingMessageToastStackProps {
  items: IncomingMessageToastItem[];
  hasMentionToast: boolean;
  onOpen: (item: IncomingMessageToastItem) => void;
  onDismiss: (id: string) => void;
  onQuickReply?: (item: IncomingMessageToastItem, text: string) => void;
  onMute?: (item: IncomingMessageToastItem, scope: 'thread' | '1h' | 'forever') => void;
}

export const IncomingMessageToastStack: React.FC<IncomingMessageToastStackProps> = ({
  items,
  hasMentionToast,
  onOpen,
  onDismiss,
  onQuickReply,
  onMute,
}) => {
  if (items.length === 0) return null;
  return (
    <div
      className={`pointer-events-none fixed right-4 z-[80] flex flex-col items-end gap-2.5 transition-[bottom] duration-200 ease-out ${
        hasMentionToast ? 'bottom-[78px]' : 'bottom-4'
      }`}
    >
      {items.map((item) => (
        <IncomingMessageToastCard
          key={item.id}
          item={item}
          onOpen={onOpen}
          onRequestDismiss={onDismiss}
          onQuickReply={onQuickReply}
          onMute={onMute}
        />
      ))}
    </div>
  );
};
