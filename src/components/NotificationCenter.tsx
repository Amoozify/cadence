import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AtSign,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Gift,
  MessageCircle,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '../lib/pulseEngine';

export type NotificationCategory = 'dm' | 'gift' | 'follow' | 'friend' | 'pulse' | 'mention';

export interface AppNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  avatar?: string;
  accent?: string;
  createdAtMs: number;
  unread: boolean;
  actionLabel?: string;
  onAction: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

interface NotificationsContextValue {
  items: AppNotificationItem[];
  unreadCount: number;
  isOpen: boolean;
  toggleOpen: () => void;
  setOpen: (open: boolean) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  isSilenced?: boolean;
  mutedThreadCount?: number;
  onToggleSilence?: () => void;
  onClearAllMutes?: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export const NotificationsProvider: React.FC<{
  value: NotificationsContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
);

export function useNotifications(): NotificationsContextValue | null {
  return useContext(NotificationsContext);
}

export const HeaderNotificationBell: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  const ctx = useNotifications();
  if (!ctx) return null;

  return (
    <button
      type="button"
      onClick={ctx.toggleOpen}
      aria-label={`Notifications${ctx.unreadCount > 0 ? ` (${ctx.unreadCount} unread)` : ''}`}
      aria-expanded={ctx.isOpen}
      title={ctx.isSilenced ? 'Notifications (Silenced)' : 'Notifications'}
      className={`ink-btn relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-150 hover:-translate-y-0.5 ${
        ctx.isOpen
          ? 'bg-[#FDE047] text-[#11131C]'
          : ctx.isSilenced
            ? 'bg-[#F59E0B]/25 text-[#F59E0B] dark:bg-[#F59E0B]/20 dark:text-[#FDE68A]'
            : ctx.unreadCount > 0
              ? 'bg-[#FF6B9E] text-[#11131C]'
              : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
      } ${className}`}
    >
      {ctx.isSilenced ? (
        <BellOff className="h-4 w-4 stroke-[2.35]" />
      ) : (
        <Bell className="h-4 w-4 stroke-[2.35]" />
      )}
      {ctx.unreadCount > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[9px] font-extrabold leading-none text-white tabular-nums shadow-[1px_1px_0px_#06070C]">
          {ctx.unreadCount > 99 ? '99+' : ctx.unreadCount}
        </span>
      )}
    </button>
  );
};

type FilterTab = 'all' | 'messages' | 'gifts' | 'social';

const CATEGORY_META: Record<
  NotificationCategory,
  { icon: React.FC<{ className?: string }>; bg: string; label: string }
> = {
  dm: { icon: MessageCircle, bg: 'bg-[#4B55F6] text-white', label: 'Message' },
  gift: { icon: Gift, bg: 'bg-[#FDE047] text-[#11131C]', label: 'Gift' },
  follow: { icon: UserPlus, bg: 'bg-[#48E58B] text-[#11131C]', label: 'Follow' },
  friend: { icon: Users, bg: 'bg-[#FF6B9E] text-[#11131C]', label: 'Friend' },
  pulse: { icon: MessageCircle, bg: 'bg-[#38BDF8] text-[#11131C]', label: 'Pulse' },
  mention: { icon: AtSign, bg: 'bg-[#FB923C] text-[#11131C]', label: 'Mention' },
};

const NotificationAvatar: React.FC<{
  item: AppNotificationItem;
}> = ({ item }) => {
  const [failed, setFailed] = useState(false);
  const meta = CATEGORY_META[item.category];
  const Icon = meta.icon;

  return (
    <div className="relative h-10 w-10 shrink-0">
      <div
        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#11131C] font-display text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#06070C]"
        style={{ backgroundColor: item.accent || '#4B55F6' }}
      >
        {item.avatar && !failed ? (
          <img
            src={item.avatar}
            alt={item.title}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <Icon className="h-4.5 w-4.5 text-[#11131C]" />
        )}
      </div>
      <span
        className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] shadow-[1px_1px_0px_#06070C] ${meta.bg}`}
      >
        <Icon className="h-2.5 w-2.5 stroke-[2.6]" />
      </span>
    </div>
  );
};

export const NotificationDrawer: React.FC = () => {
  const ctx = useNotifications();
  const [filter, setFilter] = useState<FilterTab>('all');

  useEffect(() => {
    if (!ctx?.isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') ctx.setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ctx]);

  const filteredItems = useMemo(() => {
    if (!ctx) return [];
    if (filter === 'all') return ctx.items;
    if (filter === 'messages') {
      return ctx.items.filter((i) => i.category === 'dm' || i.category === 'mention');
    }
    if (filter === 'gifts') {
      return ctx.items.filter((i) => i.category === 'gift');
    }
    return ctx.items.filter(
      (i) => i.category === 'follow' || i.category === 'friend' || i.category === 'pulse'
    );
  }, [ctx, filter]);

  if (!ctx || !ctx.isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-black/45 p-2 pt-12 backdrop-blur-[1px] sm:p-4 sm:pt-14"
      onClick={() => ctx.setOpen(false)}
    >
      <aside
        role="dialog"
        aria-label="Notifications"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[82dvh] w-full max-w-[380px] flex-col overflow-hidden rounded-[26px] border-2 border-[#11131C] bg-[#F5F6FF] text-[#11131C] shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#16192A] dark:text-[#F1F4FF] dark:shadow-[6px_6px_0px_#06070C]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#11131C] bg-[#FDE047] px-4 py-3 text-[#11131C] dark:border-[#353D5E]">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0px_#11131C]">
              <Bell className="h-4 w-4 stroke-[2.5]" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-extrabold leading-none">
                Notifications
              </h2>
              <p className="mt-0.5 font-mono text-[10px] font-bold text-[#11131C]/75 tabular-nums">
                {ctx.unreadCount > 0 ? `${ctx.unreadCount} unread` : 'All caught up'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {ctx.onToggleSilence && (
              <button
                type="button"
                onClick={ctx.onToggleSilence}
                title={ctx.isSilenced ? 'Unmute notifications' : 'Silence notifications'}
                className={`inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#11131C] px-2.5 text-[11px] font-extrabold shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 ${
                  ctx.isSilenced
                    ? 'bg-[#11131C] text-[#FDE047]'
                    : 'bg-white text-[#11131C]'
                }`}
              >
                {ctx.isSilenced ? (
                  <>
                    <Bell className="h-3.5 w-3.5" />
                    <span>Unmute</span>
                  </>
                ) : (
                  <>
                    <BellOff className="h-3.5 w-3.5" />
                    <span>Silent</span>
                  </>
                )}
              </button>
            )}
            {ctx.unreadCount > 0 && (
              <button
                type="button"
                onClick={ctx.markAllRead}
                className="inline-flex h-8 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-white px-2.5 text-[11px] font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Read all</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => ctx.setOpen(false)}
              aria-label="Close notifications"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white text-[#11131C] shadow-[2px_2px_0px_#11131C] hover:bg-[#ECEEFF]"
            >
              <X className="h-4 w-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {(ctx.isSilenced || (ctx.mutedThreadCount ?? 0) > 0) && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#11131C]/15 bg-[#FEF3C7] px-3.5 py-2 text-[11px] font-bold text-[#78350F] dark:border-[#252A42] dark:bg-[#2A2212] dark:text-[#FDE68A]">
            <span className="flex items-center gap-1.5 truncate">
              <BellOff className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {ctx.isSilenced
                  ? 'Notifications are silenced'
                  : `${ctx.mutedThreadCount} muted chat${ctx.mutedThreadCount === 1 ? '' : 's'}`}
              </span>
            </span>
            {ctx.onClearAllMutes && (
              <button
                type="button"
                onClick={ctx.onClearAllMutes}
                className="shrink-0 rounded-lg border border-[#11131C]/30 bg-white/80 px-2 py-0.5 text-[10px] font-extrabold text-[#11131C] hover:bg-white dark:bg-[#16192A] dark:text-[#FDE68A]"
              >
                Unmute all
              </button>
            )}
          </div>
        )}

        {/* Filter Chips */}
        <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b-2 border-[#11131C]/15 bg-[#ECEEFF] px-3 py-2 dark:border-[#252A42] dark:bg-[#121522]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'messages', label: 'Messages' },
              { id: 'gifts', label: 'Gifts' },
              { id: 'social', label: 'Social' },
            ] as Array<{ id: FilterTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 rounded-xl border-2 px-3 py-1 text-xs font-extrabold transition-all ${
                filter === tab.id
                  ? 'border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:shadow-[2px_2px_0px_#06070C]'
                  : 'border-[#11131C]/20 bg-white text-[#3B4260] hover:border-[#4B55F6] dark:border-[#2B314E] dark:bg-[#1A1E30] dark:text-[#CBD3F2]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Feed List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#11131C]/20 bg-white/60 px-6 py-12 text-center dark:border-[#2C3352] dark:bg-[#121522]/60">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[3px_3px_0px_#06070C]">
                <Check className="h-6 w-6 stroke-[2.75]" />
              </span>
              <p className="mt-3 font-display text-sm font-extrabold">
                Nothing new here yet
              </p>
              <p className="mt-1 max-w-[240px] text-xs font-medium text-[#4B5270] dark:text-[#94A3B8]">
                Follows, direct messages, gifts, friend requests, and Pulse replies show up here live.
              </p>
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border-2 p-3 transition-all ${
                  item.unread
                    ? 'border-[#11131C] bg-white shadow-[3px_3px_0px_#11131C] dark:border-[#4B55F6] dark:bg-[#1E2338] dark:shadow-[3px_3px_0px_#06070C]'
                    : 'border-[#11131C]/15 bg-white/75 dark:border-[#252A42] dark:bg-[#141726]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <NotificationAvatar item={item} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-display text-xs font-extrabold">
                        {item.title}
                      </p>
                      <span className="shrink-0 font-mono text-[10px] font-bold text-[#64748B] dark:text-[#8E98C2]">
                        {formatRelativeTime(item.createdAtMs)}
                      </span>
                    </div>
                    <p
                      dir="auto"
                      className="mt-0.5 line-clamp-2 text-xs font-medium text-[#3B4260] dark:text-[#CBD3F2]"
                    >
                      {item.body}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          ctx.markRead(item.id);
                          ctx.setOpen(false);
                          item.onAction();
                        }}
                        className="inline-flex h-7 items-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 text-[11px] font-extrabold text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:-translate-y-0.5 dark:shadow-[1.5px_1.5px_0px_#06070C]"
                      >
                        {item.actionLabel || 'Open'}
                      </button>
                      {item.secondaryActionLabel && item.onSecondaryAction && (
                        <button
                          type="button"
                          onClick={() => {
                            ctx.markRead(item.id);
                            item.onSecondaryAction?.();
                          }}
                          className="inline-flex h-7 items-center rounded-lg border-[1.5px] border-[#11131C]/30 bg-[#ECEEFF] px-2.5 text-[11px] font-extrabold text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-white"
                        >
                          {item.secondaryActionLabel}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
