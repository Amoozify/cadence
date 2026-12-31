import React, { useEffect, useRef, useState } from 'react';
import { PresenceStatus } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';

export interface IncomingMessageToastItem {
  id: string;
  kind: 'dm' | 'channel';
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  authorDecoration?: string | null;
  authorStatus?: PresenceStatus;
  contextLabel: string;
  preview: string;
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
}

const IncomingMessageToastCard: React.FC<ToastCardProps> = ({
  item,
  onOpen,
  onRequestDismiss,
}) => {
  const [hovered, setHovered] = useState(false);
  const remainingRef = useRef(TOAST_DURATION_MS);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (item.exiting || hovered) return;
    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      onRequestDismiss(item.id);
    }, Math.max(400, remainingRef.current));
    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(400, remainingRef.current - elapsed);
    };
  }, [item.id, item.exiting, hovered, onRequestDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ '--vosk-toast-duration': `${TOAST_DURATION_MS}ms` } as React.CSSProperties}
      className={`vosk-msg-toast-card pointer-events-auto relative flex w-[324px] max-w-[calc(100vw-2rem)] items-center gap-3 overflow-hidden rounded-xl border border-white/15 bg-[#141620]/95 px-3 py-2.5 text-white shadow-[0_14px_34px_rgba(0,0,0,0.52)] backdrop-blur-md transition-[border-color,background-color] duration-150 hover:border-white/25 ${
        item.exiting ? 'vosk-msg-toast-exit' : 'vosk-msg-toast-enter'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <DecoratedAvatar
          src={item.authorAvatar}
          alt={item.authorName}
          decorationId={item.authorDecoration}
          sizeClass="h-10 w-10"
          imgClassName="border border-white/20 bg-[#1E2235]"
          statusDotClass={STATUS_DOT[item.authorStatus ?? 'online']}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-extrabold text-white">
              {item.authorName}
            </p>
            <span className="max-w-[130px] shrink-0 truncate text-[10px] font-medium text-[#8E98C2]">
              {item.contextLabel}
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-[#CBD3F2]">
            {item.preview}
          </p>
        </div>
      </button>
      <button
        type="button"
        onClick={() => onRequestDismiss(item.id)}
        aria-label="Dismiss message notification"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8E98C2] transition-colors hover:bg-white/10 hover:text-white"
      >
        ×
      </button>
      <span
        aria-hidden="true"
        className="vosk-msg-toast-progress pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#48E58B]/75"
      />
    </div>
  );
};

interface IncomingMessageToastStackProps {
  items: IncomingMessageToastItem[];
  hasMentionToast: boolean;
  onOpen: (item: IncomingMessageToastItem) => void;
  onDismiss: (id: string) => void;
}

export const IncomingMessageToastStack: React.FC<IncomingMessageToastStackProps> = ({
  items,
  hasMentionToast,
  onOpen,
  onDismiss,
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
        />
      ))}
    </div>
  );
};
