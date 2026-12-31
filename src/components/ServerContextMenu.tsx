import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Link2,
  LogOut,
} from 'lucide-react';
import { DiscordServer } from '../types/voice';
import { DEFAULT_COMMUNITY_SERVER } from '../utils/onboardingValidation';

export type ServerNotificationLevel = 'all' | 'mentions' | 'nothing';

export interface ServerPreference {
  mutedUntilMs: number | null; // null = not muted, -1 = forever, >0 = epoch ms
  notificationLevel: ServerNotificationLevel;
  hideMutedChannels: boolean;
}

export const DEFAULT_SERVER_PREFERENCE: ServerPreference = {
  mutedUntilMs: null,
  notificationLevel: 'all',
  hideMutedChannels: false,
};

const MUTE_OPTIONS: Array<{ label: string; durationMs: number }> = [
  { label: 'For 15 Minutes', durationMs: 15 * 60 * 1000 },
  { label: 'For 1 Hour', durationMs: 60 * 60 * 1000 },
  { label: 'For 3 Hours', durationMs: 3 * 60 * 60 * 1000 },
  { label: 'For 8 Hours', durationMs: 8 * 60 * 60 * 1000 },
  { label: 'For 24 Hours', durationMs: 24 * 60 * 60 * 1000 },
  { label: 'Until I turn it back on', durationMs: -1 },
];

const NOTIF_OPTIONS: Array<{
  id: ServerNotificationLevel;
  label: string;
}> = [
  { id: 'all', label: 'All Messages' },
  { id: 'mentions', label: 'Only @mentions' },
  { id: 'nothing', label: 'Nothing' },
];

const PREFS_STORAGE_KEY = 'voskchat_server_prefs_v1';

export function loadServerPreferences(): Record<string, ServerPreference> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, ServerPreference>;
  } catch {
    return {};
  }
}

export function saveServerPreferences(
  prefs: Record<string, ServerPreference>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function isServerMuted(
  pref?: ServerPreference | null,
  nowMs = Date.now()
): boolean {
  if (!pref || pref.mutedUntilMs === null || pref.mutedUntilMs === undefined) {
    return false;
  }
  if (pref.mutedUntilMs === -1) return true;
  return pref.mutedUntilMs > nowMs;
}

function formatMuteRemaining(mutedUntilMs: number): string {
  if (mutedUntilMs === -1) return 'Muted';
  const diffMin = Math.max(1, Math.round((mutedUntilMs - Date.now()) / 60000));
  if (diffMin < 60) return `Muted · ${diffMin}m left`;
  const diffHr = Math.round(diffMin / 60);
  return `Muted · ${diffHr}h left`;
}

export interface ServerContextMenuProps {
  server: DiscordServer;
  x: number;
  y: number;
  unreadCount: number;
  canManage: boolean;
  isOwner: boolean;
  preference: ServerPreference;
  onClose: () => void;
  onMarkAsRead: (serverId: string) => void;
  onInvite: (server: DiscordServer) => void;
  onUpdatePreference: (
    serverId: string,
    patch: Partial<ServerPreference>
  ) => void;
  onOpenServerSettings: (server: DiscordServer) => void;
  onOpenPrivacySettings: () => void;
  onOpenEditServerProfile: () => void;
  onCreateChannel: (server: DiscordServer) => void;
  onCreateCategory: (server: DiscordServer) => void;
  onCopyInviteLink: (server: DiscordServer) => void;
  onCopyServerId: (server: DiscordServer) => void;
  onLeaveServer?: (serverId: string) => Promise<void> | void;
}

export const ServerContextMenu: React.FC<ServerContextMenuProps> = ({
  server,
  x,
  y,
  unreadCount,
  canManage,
  isOwner,
  preference,
  onClose,
  onMarkAsRead,
  onInvite,
  onUpdatePreference,
  onOpenServerSettings,
  onOpenPrivacySettings,
  onOpenEditServerProfile,
  onCreateChannel,
  onCreateCategory,
  onCopyInviteLink,
  onCopyServerId,
  onLeaveServer,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: x,
    top: y,
  });
  const [openSubmenu, setOpenSubmenu] = useState<
    'mute' | 'notifications' | 'copy' | null
  >(null);
  const [flipSubmenuLeft, setFlipSubmenuLeft] = useState(false);

  const muted = isServerMuted(preference);
  const notifLabel =
    NOTIF_OPTIONS.find((o) => o.id === preference.notificationLevel)?.label ??
    'All Messages';
  const showServerSettings =
    canManage || server.id !== DEFAULT_COMMUNITY_SERVER.id;
  const canLeave =
    server.id !== DEFAULT_COMMUNITY_SERVER.id &&
    !isOwner &&
    Boolean(onLeaveServer);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const nextLeft = Math.max(
      pad,
      Math.min(x, window.innerWidth - rect.width - pad)
    );
    const nextTop = Math.max(
      pad,
      Math.min(y, window.innerHeight - rect.height - pad)
    );
    setPos({ left: nextLeft, top: nextTop });
    setFlipSubmenuLeft(nextLeft + rect.width + 210 > window.innerWidth);
  }, [x, y]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScroll);
    };
  }, [onClose]);

  const submenuPosClass = flipSubmenuLeft
    ? 'right-[calc(100%+6px)]'
    : 'left-[calc(100%+6px)]';

  const rowClass =
    'flex w-full items-center justify-between gap-3 rounded-[4px] px-2.5 py-[6px] text-left text-[13px] font-medium leading-[18px] text-[#DBDEE1] transition-colors hover:bg-[#4752C4] hover:text-white';

  const dividerClass = 'my-1 border-t border-white/[0.08]';

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`${server.name} options`}
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      className="vosk-popover-in fixed z-[140] w-[224px] select-none rounded-[6px] border border-black/50 bg-[#111214] p-1.5 text-[#DBDEE1] shadow-[0_12px_32px_rgba(0,0,0,0.65)] antialiased"
    >
      {/* Mark As Read */}
      <button
        type="button"
        role="menuitem"
        disabled={unreadCount <= 0}
        onClick={() => {
          onMarkAsRead(server.id);
          onClose();
        }}
        className={`flex w-full items-center justify-between rounded-[4px] px-2.5 py-[6px] text-left text-[13px] font-medium leading-[18px] transition-colors ${
          unreadCount > 0
            ? 'text-[#DBDEE1] hover:bg-[#4752C4] hover:text-white'
            : 'cursor-default text-[#6D6F78]'
        }`}
      >
        <span>Mark As Read</span>
      </button>

      <div className={dividerClass} />

      {/* Invite to Server */}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onInvite(server);
          onClose();
        }}
        className={rowClass}
      >
        <span>Invite to Server</span>
      </button>

      <div className={dividerClass} />

      {/* Mute Server */}
      <div
        className="relative"
        onMouseEnter={() => setOpenSubmenu('mute')}
        onMouseLeave={() => setOpenSubmenu((s) => (s === 'mute' ? null : s))}
      >
        <button
          type="button"
          role="menuitem"
          onClick={() =>
            setOpenSubmenu((s) => (s === 'mute' ? null : 'mute'))
          }
          className={rowClass}
        >
          <span className="min-w-0">
            <span className="block">
              {muted ? 'Unmute Server' : 'Mute Server'}
            </span>
            {muted && preference.mutedUntilMs !== null && (
              <span className="block text-[11px] font-normal leading-tight text-[#949BA4]">
                {formatMuteRemaining(preference.mutedUntilMs)}
              </span>
            )}
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
        </button>
        {openSubmenu === 'mute' && (
          <div
            role="menu"
            className={`absolute top-0 z-[150] w-[198px] rounded-[6px] border border-black/50 bg-[#111214] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] ${submenuPosClass}`}
          >
            {muted && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onUpdatePreference(server.id, { mutedUntilMs: null });
                    onClose();
                  }}
                  className={rowClass}
                >
                  <span>Unmute Server</span>
                </button>
                <div className={dividerClass} />
              </>
            )}
            {MUTE_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  onUpdatePreference(server.id, {
                    mutedUntilMs:
                      opt.durationMs === -1
                        ? -1
                        : Date.now() + opt.durationMs,
                  });
                  onClose();
                }}
                className={rowClass}
              >
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notification Settings */}
      <div
        className="relative"
        onMouseEnter={() => setOpenSubmenu('notifications')}
        onMouseLeave={() =>
          setOpenSubmenu((s) => (s === 'notifications' ? null : s))
        }
      >
        <button
          type="button"
          role="menuitem"
          onClick={() =>
            setOpenSubmenu((s) =>
              s === 'notifications' ? null : 'notifications'
            )
          }
          className={rowClass}
        >
          <span className="min-w-0">
            <span className="block">Notification Settings</span>
            <span className="block text-[11px] font-normal leading-tight text-[#949BA4]">
              {notifLabel}
            </span>
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
        </button>
        {openSubmenu === 'notifications' && (
          <div
            role="menu"
            className={`absolute top-0 z-[150] w-[190px] rounded-[6px] border border-black/50 bg-[#111214] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] ${submenuPosClass}`}
          >
            {NOTIF_OPTIONS.map((opt) => {
              const selected = preference.notificationLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    onUpdatePreference(server.id, {
                      notificationLevel: opt.id,
                    });
                    onClose();
                  }}
                  className={rowClass}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#5865F2] group-hover:text-white" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hide Muted Channels */}
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={preference.hideMutedChannels}
        onClick={() => {
          onUpdatePreference(server.id, {
            hideMutedChannels: !preference.hideMutedChannels,
          });
          onClose();
        }}
        className={rowClass}
      >
        <span>Hide Muted Channels</span>
        <span
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
            preference.hideMutedChannels
              ? 'border-[#5865F2] bg-[#5865F2] text-white'
              : 'border-[#80848E] bg-transparent'
          }`}
        >
          {preference.hideMutedChannels && (
            <Check className="h-3 w-3 stroke-[3]" />
          )}
        </span>
      </button>

      <div className={dividerClass} />

      {/* Server Settings / Privacy / Per-server Profile */}
      {showServerSettings && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onOpenServerSettings(server);
            onClose();
          }}
          className={rowClass}
        >
          <span>Server Settings</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onOpenPrivacySettings();
          onClose();
        }}
        className={rowClass}
      >
        <span>Privacy Settings</span>
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onOpenEditServerProfile();
          onClose();
        }}
        className={rowClass}
      >
        <span>Edit Per-server Profile</span>
      </button>

      {/* Create Channel & Category */}
      {canManage && (
        <>
          <div className={dividerClass} />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCreateChannel(server);
              onClose();
            }}
            className={rowClass}
          >
            <span>Create Channel</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCreateCategory(server);
              onClose();
            }}
            className={rowClass}
          >
            <span>Create Category</span>
          </button>
        </>
      )}

      <div className={dividerClass} />

      {/* Copy Server Info */}
      <div
        className="relative"
        onMouseEnter={() => setOpenSubmenu('copy')}
        onMouseLeave={() => setOpenSubmenu((s) => (s === 'copy' ? null : s))}
      >
        <button
          type="button"
          role="menuitem"
          onClick={() =>
            setOpenSubmenu((s) => (s === 'copy' ? null : 'copy'))
          }
          className={rowClass}
        >
          <span>Copy Server Info</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
        </button>
        {openSubmenu === 'copy' && (
          <div
            role="menu"
            className={`absolute bottom-0 z-[150] w-[186px] rounded-[6px] border border-black/50 bg-[#111214] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.65)] ${submenuPosClass}`}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCopyInviteLink(server);
                onClose();
              }}
              className={rowClass}
            >
              <span className="flex items-center gap-2">
                <Link2 className="h-3.5 w-3.5 opacity-80" />
                <span>Copy Invite Link</span>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onCopyServerId(server);
                onClose();
              }}
              className={rowClass}
            >
              <span className="flex items-center gap-2">
                <Copy className="h-3.5 w-3.5 opacity-80" />
                <span>Copy Server ID</span>
              </span>
            </button>
          </div>
        )}
      </div>

      {canLeave && (
        <>
          <div className={dividerClass} />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void onLeaveServer?.(server.id);
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-[4px] px-2.5 py-[6px] text-left text-[13px] font-medium leading-[18px] text-[#FA777C] transition-colors hover:bg-[#DA373C] hover:text-white"
          >
            <span>Leave Server</span>
            <LogOut className="h-3.5 w-3.5 shrink-0" />
          </button>
        </>
      )}
    </div>
  );
};
