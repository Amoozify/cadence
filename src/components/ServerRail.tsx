import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Download,
  Globe,
  Home,
  Loader2,
  MonitorUp,
  Plus,
  RefreshCw,
  Tv,
  Users,
  Volume2,
} from 'lucide-react';
import { DesktopUpdateStatus } from './DesktopUpdateBanner';
import { ReelsIcon } from './ReelsIcon';
import { GamesIcon } from './GamesIcon';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  ServerWorldOccupant,
  getCachedServerWorldOccupants,
  subscribeServerWorldPresence,
} from '../lib/serverWorldNet';
import {
  APP_ICON_CHANGED_EVENT,
  AppIconId,
  getAppIconSpec,
  getSavedAppIcon,
} from '../utils/appIcons';

export interface UnreadDmNotification {
  peer: MemberPresence;
  count: number;
}

interface ServerRailProps {
  servers: DiscordServer[];
  members: MemberPresence[];
  activeServerId: string | null;
  activeVoiceServerId?: string | null;
  isHomeActive: boolean;
  isExploreActive?: boolean;
  isMusicActive?: boolean;
  isMusicPlaying?: boolean;
  isMoviesActive?: boolean;
  isGamesActive?: boolean;
  unreadByServer?: Record<string, number>;
  mentionUnreadByServer?: Record<string, number>;
  unreadDmNotifications?: UnreadDmNotification[];
  onSelectHome: () => void;
  onSelectExplore?: () => void;
  onSelectMusic?: () => void;
  onSelectMovies?: () => void;
  onSelectGames?: () => void;
  onSelectDm?: (peerUid: string) => void;
  onSelectServer: (serverId: string) => void;
  onOpenCreateServer: () => void;
  onOpenDownloadDesktop?: () => void;
  onContextMenuServer?: (
    server: DiscordServer,
    event: React.MouseEvent
  ) => void;
  mutedServerIds?: Record<string, boolean>;
}

const SERVER_COLORS = [
  'bg-gradient-to-br from-[#FDE047] to-[#F59E0B] text-[#11131C]',
  'bg-gradient-to-br from-[#FF7AA8] to-[#E11D48] text-white',
  'bg-gradient-to-br from-[#818CF8] to-[#4F46E5] text-white',
  'bg-gradient-to-br from-[#48E58B] to-[#059669] text-[#11131C]',
  'bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-white',
  'bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-white',
  'bg-gradient-to-br from-[#C084FC] to-[#7C3AED] text-white',
  'bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-[#11131C]',
  'bg-gradient-to-br from-[#A3E635] to-[#65A30D] text-[#11131C]',
  'bg-gradient-to-br from-[#F472B6] to-[#BE185D] text-white',
  'bg-gradient-to-br from-[#60A5FA] to-[#2563EB] text-white',
  'bg-gradient-to-br from-[#FBBF24] to-[#D97706] text-[#11131C]',
];

function getServerColorIndex(serverId: string, fallbackIndex: number): number {
  let hash = 2166136261;
  for (let i = 0; i < serverId.length; i += 1) {
    hash ^= serverId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const mixed = ((hash >>> 0) + fallbackIndex * 3) % SERVER_COLORS.length;
  return mixed;
}

export const ServerRail: React.FC<ServerRailProps> = ({
  servers,
  members,
  activeServerId,
  activeVoiceServerId = null,
  isHomeActive,
  isExploreActive = false,
  isMusicActive = false,
  isMusicPlaying = false,
  isMoviesActive = false,
  isGamesActive = false,
  unreadByServer = {},
  mentionUnreadByServer = {},
  unreadDmNotifications = [],
  onSelectHome,
  onSelectExplore,
  onSelectMusic,
  onSelectMovies,
  onSelectGames,
  onSelectDm,
  onSelectServer,
  onOpenCreateServer,
  onOpenDownloadDesktop,
  onContextMenuServer,
  mutedServerIds = {},
}) => {
  const isDesktopApp =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { voskDesktop?: { isDesktop?: boolean } })
        .voskDesktop?.isDesktop
    );
  const [hoveredServerState, setHoveredServerState] = useState<{
    serverId: string;
    left: number;
    top: number;
  } | null>(null);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipGlide, setTooltipGlide] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const [appIconId, setAppIconId] = useState<AppIconId>(() => getSavedAppIcon());
  const [areAppsCollapsed, setAreAppsCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cadence_rail_apps_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const [desktopUpdateStatus, setDesktopUpdateStatus] =
    useState<DesktopUpdateStatus | null>(null);

  useEffect(() => {
    const onIconChanged = (ev: Event) => {
      const next = (ev as CustomEvent<AppIconId>).detail;
      if (next) setAppIconId(next);
    };
    window.addEventListener(APP_ICON_CHANGED_EVENT, onIconChanged);
    return () => window.removeEventListener(APP_ICON_CHANGED_EVENT, onIconChanged);
  }, []);

  useEffect(() => {
    if (!isDesktopApp || typeof window === 'undefined') return;
    const bridge = (
      window as unknown as {
        voskDesktop?: {
          isDesktop?: boolean;
          electronMajor?: number | null;
          getVersion?: () => Promise<string>;
          getUpdateStatus?: () => Promise<DesktopUpdateStatus>;
          checkForUpdate?: () => Promise<DesktopUpdateStatus>;
          onUpdateStatus?: (cb: (status: DesktopUpdateStatus) => void) => () => void;
          installUpdate?: (candidate?: {
            url?: string | null;
            version?: string | null;
            name?: string | null;
            size?: number | null;
            isPatch?: boolean;
            electronMajor?: number | null;
          }) => Promise<{ ok: boolean; error?: string }>;
        };
      }
    ).voskDesktop;
    if (!bridge) return;

    const getRunningElectronMajor = (): number | null => {
      if (typeof bridge.electronMajor === 'number' && bridge.electronMajor > 0) {
        return bridge.electronMajor;
      }
      const match = navigator.userAgent.match(/Electron\/(\d+)/i);
      return match ? Number.parseInt(match[1], 10) || null : null;
    };

    const parseSemver = (raw?: string | null): number[] => {
      if (!raw) return [0, 0, 0];
      const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
      const parts = cleaned.split('.').map((p) => Number.parseInt(p, 10));
      return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
    };

    const compareSemver = (aRaw?: string | null, bRaw?: string | null): number => {
      const a = parseSemver(aRaw);
      const b = parseSemver(bRaw);
      for (let i = 0; i < 3; i += 1) {
        if (a[i] !== b[i]) return a[i] - b[i];
      }
      return 0;
    };

    const isNewer = (candidate?: string | null, current?: string | null): boolean =>
      compareSemver(candidate, current) > 0;

    let mounted = true;
    let installedVersion: string | null = null;

    const syncFromServer = async () => {
      if (!installedVersion) return;
      try {
        const res = await fetch(`/api/desktop/download?meta=1&t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const meta = (await res.json()) as {
          available?: boolean;
          version?: string | null;
          url?: string | null;
          name?: string | null;
          size?: number | null;
          patchUrl?: string | null;
          patchName?: string | null;
          patchSize?: number | null;
          patchElectronMajor?: number | null;
        };
        if (!mounted || !meta?.available || !meta.version || !installedVersion) return;
        if (isNewer(meta.version, installedVersion)) {
          const runningMajor = getRunningElectronMajor();
          const canUsePatch =
            compareSemver(installedVersion, '1.2.1') >= 0 &&
            Boolean(meta.patchUrl) &&
            (!meta.patchElectronMajor ||
              !runningMajor ||
              meta.patchElectronMajor === runningMajor);
          const chosenUrl = canUsePatch ? meta.patchUrl : meta.url;
          const chosenName = canUsePatch ? meta.patchName : meta.name;
          const chosenSize = canUsePatch ? meta.patchSize : meta.size;

          setDesktopUpdateStatus((prev) => {
            if (
              prev?.state === 'downloading' ||
              prev?.state === 'installing' ||
              prev?.state === 'error'
            ) {
              return prev;
            }
            if (
              prev?.state === 'available' &&
              prev.version &&
              !isNewer(meta.version, prev.version)
            ) {
              return prev;
            }
            return {
              state: 'available',
              currentVersion: installedVersion,
              version: meta.version,
              name: chosenName ?? null,
              size: typeof chosenSize === 'number' ? chosenSize : null,
              url: chosenUrl ?? null,
              isPatch: canUsePatch,
            };
          });
        } else {
          setDesktopUpdateStatus((prev) =>
            prev?.state === 'downloading' || prev?.state === 'installing'
              ? prev
              : { state: 'up-to-date', currentVersion: installedVersion, version: meta.version }
          );
        }
      } catch {
        // Ignore transient offline errors
      }
    };

    const runCheck = () => {
      void bridge.checkForUpdate?.().catch(() => undefined);
      void syncFromServer();
    };

    Promise.resolve(bridge.getVersion?.())
      .then((ver) => {
        if (mounted && typeof ver === 'string' && ver.trim()) {
          installedVersion = ver.trim();
        }
      })
      .catch(() => undefined)
      .finally(async () => {
        if (!mounted) return;
        try {
          const initial = await bridge.getUpdateStatus?.();
          if (mounted && initial) {
            if (!installedVersion && initial.currentVersion?.trim()) {
              installedVersion = initial.currentVersion.trim();
            }
            if (
              installedVersion &&
              initial.state === 'available' &&
              initial.version &&
              !isNewer(initial.version, installedVersion)
            ) {
              setDesktopUpdateStatus({
                ...initial,
                state: 'up-to-date',
                currentVersion: installedVersion,
              });
            } else {
              setDesktopUpdateStatus(initial);
            }
          }
        } catch {
          // Ignore initial status read errors
        }
        runCheck();
      });

    const unsubscribe = bridge.onUpdateStatus?.((next) => {
      if (!mounted || !next) return;
      const nextCurrent = next.currentVersion?.trim() || installedVersion;
      if (next.currentVersion?.trim()) {
        installedVersion = next.currentVersion.trim();
      }
      setDesktopUpdateStatus((prev) => {
        if (
          next.state === 'available' &&
          nextCurrent &&
          next.version &&
          !isNewer(next.version, nextCurrent)
        ) {
          return { ...next, state: 'up-to-date', currentVersion: nextCurrent };
        }
        if (
          prev?.state === 'available' &&
          prev.version &&
          next.state === 'up-to-date' &&
          (!nextCurrent || isNewer(prev.version, nextCurrent))
        ) {
          return prev;
        }
        if (
          prev?.state === 'available' &&
          prev.version &&
          next.state === 'available' &&
          next.version &&
          isNewer(prev.version, next.version)
        ) {
          return prev;
        }
        return nextCurrent ? { ...next, currentVersion: nextCurrent } : next;
      });
    });

    const intervalId = window.setInterval(runCheck, 3 * 60 * 1000);
    const onFocus = () => runCheck();
    window.addEventListener('focus', onFocus);

    return () => {
      mounted = false;
      unsubscribe?.();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [isDesktopApp]);

  const showDesktopUpdateIcon =
    isDesktopApp &&
    Boolean(desktopUpdateStatus) &&
    (desktopUpdateStatus?.state === 'available' ||
      desktopUpdateStatus?.state === 'downloading' ||
      desktopUpdateStatus?.state === 'installing' ||
      desktopUpdateStatus?.state === 'error');

  const handleInstallDesktopUpdate = async () => {
    if (!desktopUpdateStatus) return;
    if (
      desktopUpdateStatus.state === 'downloading' ||
      desktopUpdateStatus.state === 'installing'
    ) {
      return;
    }
    const bridge = (
      window as unknown as {
        voskDesktop?: {
          electronMajor?: number | null;
          getVersion?: () => Promise<string>;
          checkForUpdate?: () => Promise<DesktopUpdateStatus>;
          installUpdate?: (candidate?: {
            url?: string | null;
            version?: string | null;
            name?: string | null;
            size?: number | null;
            isPatch?: boolean;
            electronMajor?: number | null;
          }) => Promise<{ ok: boolean; error?: string }>;
        };
      }
    ).voskDesktop;
    const currentVer =
      desktopUpdateStatus.currentVersion ||
      (await Promise.resolve(bridge?.getVersion?.()).catch(() => null)) ||
      null;
    const supportsPatch = (() => {
      if (!currentVer) return false;
      const parts = currentVer.trim().replace(/^v/i, '').split('-')[0].split('.');
      const maj = Number.parseInt(parts[0] || '0', 10) || 0;
      const min = Number.parseInt(parts[1] || '0', 10) || 0;
      const pat = Number.parseInt(parts[2] || '0', 10) || 0;
      return maj > 1 || (maj === 1 && (min > 2 || (min === 2 && pat >= 1)));
    })();
    if (!bridge?.installUpdate) {
      onOpenDownloadDesktop?.();
      return;
    }
    const electronMajor =
      typeof bridge.electronMajor === 'number' && bridge.electronMajor > 0
        ? bridge.electronMajor
        : (() => {
            const m = navigator.userAgent.match(/Electron\/(\d+)/i);
            return m ? Number.parseInt(m[1], 10) || null : null;
          })();
    const candidate = {
      url: desktopUpdateStatus.url ?? null,
      version: desktopUpdateStatus.version ?? null,
      name: desktopUpdateStatus.name ?? null,
      size: desktopUpdateStatus.size ?? null,
      isPatch: supportsPatch && Boolean(desktopUpdateStatus.isPatch),
      electronMajor,
    };
    try {
      const result = await bridge.installUpdate(candidate);
      if (result && !result.ok) {
        setDesktopUpdateStatus((prev) =>
          prev
            ? {
                ...prev,
                state: 'error',
                error: result.error || 'Update download failed. Click to retry.',
              }
            : prev
        );
      }
    } catch (err) {
      setDesktopUpdateStatus((prev) =>
        prev
          ? {
              ...prev,
              state: 'error',
              error:
                err instanceof Error
                  ? err.message
                  : 'Update download failed. Click to retry.',
            }
          : prev
      );
    }
  };

  const toggleAppsCollapsed = () => {
    setAreAppsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('cadence_rail_apps_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const hasAnyShortcut = Boolean(
    onSelectExplore || onSelectMusic || onSelectMovies || onSelectGames
  );
  const hasActiveShortcut = Boolean(
    isExploreActive || isMusicActive || isMoviesActive || isGamesActive
  );

  const activeAppIcon = getAppIconSpec(appIconId);

  const clearTooltipTimers = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => () => clearTooltipTimers(), []);

  const showServerHover = (
    serverId: string,
    target: HTMLElement | null
  ): void => {
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const clampedTop = Math.max(
      56,
      Math.min(
        typeof window !== 'undefined' ? window.innerHeight - 80 : rect.top,
        rect.top + rect.height / 2
      )
    );
    const wasShowing = tooltipVisible || hideTimerRef.current !== null;
    clearTooltipTimers();
    setTooltipGlide(wasShowing && hoveredServerState !== null);
    setHoveredServerState({
      serverId,
      left: rect.right + 12,
      top: clampedTop,
    });
    if (wasShowing) {
      setTooltipVisible(true);
    } else {
      setTooltipVisible(false);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        setTooltipVisible(true);
      });
    }
  };

  const hideServerHover = (serverId?: string): void => {
    if (serverId && hoveredServerState?.serverId && hoveredServerState.serverId !== serverId) {
      return;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      setTooltipVisible(false);
      setTooltipGlide(false);
      unmountTimerRef.current = window.setTimeout(() => {
        unmountTimerRef.current = null;
        setHoveredServerState(null);
      }, 170);
    }, 90);
  };

  const dismissServerHoverImmediately = (): void => {
    clearTooltipTimers();
    setTooltipVisible(false);
    setTooltipGlide(false);
    setHoveredServerState(null);
  };

  const [worldOccupantsByServer, setWorldOccupantsByServer] = useState<
    Record<string, ServerWorldOccupant[]>
  >({});

  const pendingHoverServerId = hoveredServerState?.serverId ?? null;
  const primaryServerId = servers[0]?.id ?? null;

  useEffect(() => {
    const serverIds = new Set<string>();
    if (primaryServerId) serverIds.add(primaryServerId);
    if (activeServerId) serverIds.add(activeServerId);
    if (pendingHoverServerId) serverIds.add(pendingHoverServerId);
    if (serverIds.size === 0) return;

    const unsubs: Array<() => void> = [];
    for (const srvId of serverIds) {
      const cached = getCachedServerWorldOccupants(srvId);
      if (cached.length > 0) {
        setWorldOccupantsByServer((prev) =>
          prev[srvId] === cached ? prev : { ...prev, [srvId]: cached }
        );
      }
      unsubs.push(
        subscribeServerWorldPresence(srvId, (occupants) => {
          setWorldOccupantsByServer((prev) => ({
            ...prev,
            [srvId]: occupants,
          }));
        })
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [primaryServerId, activeServerId, pendingHoverServerId]);

  const isMemberInServerVoice = (
    m: MemberPresence,
    srv: DiscordServer
  ): boolean =>
    m.activeVoiceServerId === srv.id &&
    m.activeVoiceChannelId !== '' &&
    srv.voiceChannels.some((vc) => vc.id === m.activeVoiceChannelId);

  const hoveredServer = hoveredServerState
    ? servers.find((s) => s.id === hoveredServerState.serverId) ?? null
    : null;
  const hoveredVoiceMembers = hoveredServer
    ? members.filter((m) => isMemberInServerVoice(m, hoveredServer))
    : [];
  const hoveredScreenMembers = hoveredVoiceMembers.filter(
    (m) => m.isSharingScreen
  );
  const hoveredWorldRaw = hoveredServer
    ? worldOccupantsByServer[hoveredServer.id] ??
      getCachedServerWorldOccupants(hoveredServer.id)
    : [];
  const hoveredWorldMembers = hoveredServer
    ? hoveredWorldRaw.map((occ) => {
        const matched = members.find((m) => m.uid === occ.uid);
        return {
          uid: occ.uid,
          displayName: matched?.displayName || occ.displayName || 'Friend',
          avatar: matched?.avatar || '',
        };
      })
    : [];
  const hoveredOnlineMembers = hoveredServer
    ? members.filter(
        (m) =>
          !m.isBot &&
          m.status !== 'offline' &&
          (hoveredServer.id === 'srv-voskchat-community' ||
            hoveredServer.memberIds.includes(m.uid) ||
            hoveredServer.ownerId === m.uid)
      )
    : [];

  return (
    <aside
      aria-label="Servers"
      className="vosk-server-rail flex h-full min-h-0 w-[72px] shrink-0 flex-col items-center overflow-hidden border-r-2 border-[#11131C] bg-[#C8CEFF] py-3.5 dark:border-[#323958] dark:bg-[#131622]"
    >
      {/* Home / Direct Messages */}
      <div className="relative flex shrink-0 items-center">
        {isHomeActive && (
          <span
            aria-hidden="true"
            className="vosk-rail-active-pill absolute -left-3 h-7 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
          />
        )}
        <button
          type="button"
          onClick={onSelectHome}
          aria-label="Direct Messages and Friends"
          title="Direct Messages"
          className={`vosk-press flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden bg-[#090612] shadow-sm transition-[border-radius,transform,box-shadow] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${
            isHomeActive
              ? 'rounded-[14px] shadow-[0_0_0_1px_rgba(168,85,247,0.38)]'
              : 'rounded-full hover:rounded-[14px]'
          }`}
        >
          <img
            src="/voskchat-logo.png"
            alt="Voskchat"
            className="h-full w-full object-cover object-center"
          />
        </button>
      </div>

      {/* Discord-style Unread DM Sender Bubbles */}
      {unreadDmNotifications.length > 0 && (
        <div
          className="mt-2.5 flex shrink-0 flex-col items-center gap-2.5"
          aria-label="Unread direct messages"
        >
          {unreadDmNotifications.map(({ peer, count }) => (
            <div key={peer.uid} className="relative flex shrink-0 items-center">
              <span
                aria-hidden="true"
                className="vosk-rail-active-pill absolute -left-3 h-4 w-1.5 rounded-r border-y border-r border-[#11131C] bg-[#11131C] dark:border-[#353D5E] dark:bg-[#F1F4FF]"
              />
              <button
                type="button"
                onClick={() => onSelectDm?.(peer.uid)}
                aria-label={`${peer.displayName} sent ${count} unread message(s)`}
                title={`${peer.displayName} · +${count} new DM`}
                className="ink-btn relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:bg-[#242A42] dark:focus-visible:ring-[#8B95FF]"
              >
                <img
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="h-full w-full rounded-lg object-cover"
                />
                <span className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] tabular-nums dark:border-[#07090E]">
                  +{count > 99 ? '99' : count}
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className="vosk-rail-divider my-3 h-[2px] w-7 shrink-0 rounded-full bg-[#11131C]/25 dark:bg-white/20"
        aria-hidden="true"
      />

      <nav
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto overflow-x-hidden px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Server list"
        onScroll={dismissServerHoverImmediately}
      >
        {servers.map((srv, idx) => {
          const isActive = !isHomeActive && srv.id === activeServerId;
          const activeVoiceCount = members.filter((m) =>
            isMemberInServerVoice(m, srv)
          ).length;
          const worldCount = (
            worldOccupantsByServer[srv.id] ??
            getCachedServerWorldOccupants(srv.id)
          ).length;
          const unreadCount = unreadByServer[srv.id] ?? 0;
          const mentionCount = mentionUnreadByServer[srv.id] ?? 0;
          const isMuted = Boolean(mutedServerIds[srv.id]);
          const colorIdx = getServerColorIndex(srv.id, idx);
          const colorClass = SERVER_COLORS[colorIdx];

          const isHovered = tooltipVisible && hoveredServerState?.serverId === srv.id;

          return (
            <div key={srv.id} className="group/srv relative flex shrink-0 items-center">
              <span
                aria-hidden="true"
                className={`absolute -left-3 w-1.5 rounded-r border-y border-r transition-all duration-200 ease-out ${
                  isActive
                    ? 'vosk-rail-active-pill h-7 border-[#11131C] bg-[#11131C] opacity-100 dark:border-[#353D5E] dark:bg-[#F1F4FF]'
                    : isHovered
                    ? 'vosk-rail-active-pill h-5 border-[#11131C] bg-[#11131C] opacity-100 dark:border-[#353D5E] dark:bg-[#F1F4FF]'
                    : unreadCount > 0 && !isMuted
                    ? mentionCount > 0
                      ? 'h-3.5 border-[#11131C] bg-[#FDE047] opacity-100 dark:border-[#07090E]'
                      : 'h-3.5 border-[#11131C] bg-[#F43F5E] opacity-100 dark:border-[#07090E]'
                    : 'h-0 border-transparent bg-transparent opacity-0'
                }`}
              />
              <button
                type="button"
                data-server-tone={srv.iconUrl ? undefined : colorIdx}
                data-active={isActive ? 'true' : undefined}
                onPointerDown={() => dismissServerHoverImmediately()}
                onClick={() => {
                  dismissServerHoverImmediately();
                  onSelectServer(srv.id);
                }}
                onContextMenu={(e) => {
                  if (!onContextMenuServer) return;
                  e.preventDefault();
                  e.stopPropagation();
                  dismissServerHoverImmediately();
                  onContextMenuServer(srv, e);
                }}
                onMouseEnter={(e) => showServerHover(srv.id, e.currentTarget)}
                onMouseLeave={() => hideServerHover(srv.id)}
                onBlur={() => hideServerHover(srv.id)}
                aria-label={`Open ${srv.name}${
                  isMuted ? ' (muted)' : ''
                }${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                aria-current={isActive ? 'page' : undefined}
                className={`ink-btn vosk-rail-server-btn relative flex h-11 w-11 shrink-0 items-center justify-center font-display text-xs font-bold tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${
                  isMuted && !isActive ? 'opacity-65 hover:opacity-100' : ''
                } ${
                  srv.iconUrl
                    ? 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                    : colorClass
                } ${
                  isActive
                    ? 'vosk-rail-server-active rounded-xl ring-2 ring-[#4B55F6] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#8B95FF] dark:ring-offset-[#131622]'
                    : 'rounded-full hover:rounded-xl'
                }`}
              >
                {srv.iconUrl ? (
                  <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[inherit]">
                    <img
                      src={srv.iconUrl}
                      alt={srv.name}
                      className="h-full w-full object-cover"
                    />
                  </span>
                ) : (
                  <span dir="auto" className="leading-none">
                    {srv.shortCode}
                  </span>
                )}
                {unreadCount > 0 && (!isMuted || mentionCount > 0) && (
                  <span
                    className={`absolute -top-1.5 -right-1.5 flex h-4 min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] px-1 font-mono text-[9px] font-extrabold shadow-[1px_1px_0px_#11131C] tabular-nums dark:border-[#07090E] ${
                      mentionCount > 0
                        ? 'bg-[#FDE047] text-[#11131C]'
                        : 'bg-[#F43F5E] text-white'
                    }`}
                  >
                    {mentionCount > 0 ? '@' : '+'}
                    {unreadCount > 99 ? '99' : unreadCount}
                  </span>
                )}
                {activeVoiceCount > 0 ? (
                  <span
                    title={
                      activeVoiceServerId === srv.id
                        ? 'You are connected to voice in this server'
                        : `${activeVoiceCount} in voice`
                    }
                    className="absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center gap-0.5 rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-1 font-mono text-[9px] font-bold text-[#11131C] tabular-nums dark:border-[#07090E]"
                  >
                    {activeVoiceServerId === srv.id && (
                      <Volume2 className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>{activeVoiceCount}</span>
                  </span>
                ) : worldCount > 0 ? (
                  <span
                    title={`${worldCount} in Server World`}
                    className="absolute -bottom-1 -right-1 flex h-4 min-w-[18px] items-center justify-center gap-0.5 rounded-full border-[1.5px] border-[#11131C] bg-[#48E58B] px-1 font-mono text-[9px] font-bold text-[#11131C] tabular-nums dark:border-[#07090E]"
                  >
                    <Home className="h-2.5 w-2.5 shrink-0" />
                    <span>{worldCount}</span>
                  </span>
                ) : null}
              </button>
            </div>
          );
        })}

        {/* Add a Server (+) right below the servers list */}
        <button
          type="button"
          onClick={onOpenCreateServer}
          aria-label="Add a Server"
          title="Add a Server"
          className="vosk-press vosk-rail-add-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E3E8FF] text-[#4B55F6] hover:rounded-[14px] hover:bg-[#D5DCFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:bg-[#22284A] dark:text-[#96A7FF] dark:hover:bg-[#2B335E] dark:focus-visible:ring-[#8B95FF]"
        >
          <Plus className="h-5 w-5 stroke-[2.25]" />
        </button>

        {hasAnyShortcut && (
          <div className="mt-1 flex w-full shrink-0 flex-col items-center">
            <div
              className="vosk-rail-divider mb-2.5 h-[2px] w-7 shrink-0 rounded-full bg-[#11131C]/15 dark:bg-white/15"
              aria-hidden="true"
            />

            <div
              aria-hidden={areAppsCollapsed}
              className={`grid w-full transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${
                areAppsCollapsed
                  ? 'pointer-events-none mb-0 grid-rows-[0fr] opacity-0'
                  : 'mb-2.5 grid-rows-[1fr] opacity-100'
              }`}
            >
              <div className="overflow-hidden">
                <div className="flex flex-col items-center gap-3 py-0.5">
                  {onSelectExplore && (
                    <div className="relative flex shrink-0 items-center">
                      {isExploreActive && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#E11D48] dark:bg-[#FB7185]"
                        />
                      )}
                      <button
                        type="button"
                        tabIndex={areAppsCollapsed ? -1 : 0}
                        onClick={onSelectExplore}
                        aria-label="Explore Pulse"
                        title="Explore Pulse"
                        aria-current={isExploreActive ? 'page' : undefined}
                        className={`vosk-press flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] dark:focus-visible:ring-[#FB7185] ${
                          isExploreActive
                            ? 'bg-[#E11D48] text-white shadow-sm'
                            : 'bg-[#FFE4EC] text-[#E11D48] hover:bg-[#FFCEDC] dark:bg-[#381B2C] dark:text-[#FB7185] dark:hover:bg-[#4A2239]'
                        }`}
                      >
                        <ReelsIcon className="h-[22px] w-[22px]" />
                      </button>
                    </div>
                  )}

                  {onSelectMusic && (
                    <div className="relative flex shrink-0 items-center">
                      {isMusicActive && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#059669] dark:bg-[#34D399]"
                        />
                      )}
                      <button
                        type="button"
                        tabIndex={areAppsCollapsed ? -1 : 0}
                        onClick={onSelectMusic}
                        aria-label="Music Player"
                        title="Music Player"
                        aria-current={isMusicActive ? 'page' : undefined}
                        className={`vosk-press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] dark:focus-visible:ring-[#34D399] ${
                          isMusicActive
                            ? 'bg-[#059669] text-white shadow-sm'
                            : 'bg-[#DCFCE7] text-[#059669] hover:bg-[#BBF7D0] dark:bg-[#143329] dark:text-[#34D399] dark:hover:bg-[#1B4537]'
                        }`}
                      >
                        <Disc3
                          className={`h-[22px] w-[22px] stroke-[2] ${
                            isMusicPlaying ? 'vosk-spin-vinyl' : ''
                          }`}
                        />
                        {isMusicPlaying && (
                          <span
                            aria-label="Playing"
                            className="vosk-rail-ring-cutout absolute -bottom-1 -right-1 flex h-4 min-w-[16px] items-center justify-center gap-[1.5px] rounded-full bg-[#11131C] px-1 ring-2 ring-[#C8CEFF] dark:ring-[#131622]"
                          >
                            <span
                              className="vosk-eq-bar h-2 w-[2px] rounded-sm bg-[#34D399]"
                              style={{ animationDuration: '0.62s' }}
                            />
                            <span
                              className="vosk-eq-bar h-2 w-[2px] rounded-sm bg-[#34D399]"
                              style={{ animationDelay: '160ms', animationDuration: '0.52s' }}
                            />
                            <span
                              className="vosk-eq-bar h-2 w-[2px] rounded-sm bg-[#34D399]"
                              style={{ animationDelay: '280ms', animationDuration: '0.72s' }}
                            />
                          </span>
                        )}
                      </button>
                    </div>
                  )}

                  {onSelectMovies && (
                    <div className="relative flex shrink-0 items-center">
                      {isMoviesActive && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#D97706] dark:bg-[#FBBF24]"
                        />
                      )}
                      <button
                        type="button"
                        tabIndex={areAppsCollapsed ? -1 : 0}
                        onClick={onSelectMovies}
                        aria-label="Movies & TV"
                        title="Movies & TV"
                        aria-current={isMoviesActive ? 'page' : undefined}
                        className={`vosk-press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] dark:focus-visible:ring-[#FBBF24] ${
                          isMoviesActive
                            ? 'bg-[#D97706] text-white shadow-sm'
                            : 'bg-[#FEF3C7] text-[#D97706] hover:bg-[#FDE68A] dark:bg-[#382714] dark:text-[#FBBF24] dark:hover:bg-[#493219]'
                        }`}
                      >
                        <Tv className="h-[21px] w-[21px] stroke-[2]" />
                      </button>
                    </div>
                  )}

                  {onSelectGames && (
                    <div className="relative flex shrink-0 items-center">
                      {isGamesActive && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-3 h-6 w-1 rounded-r-full bg-[#9333EA] dark:bg-[#C084FC]"
                        />
                      )}
                      <button
                        type="button"
                        tabIndex={areAppsCollapsed ? -1 : 0}
                        onClick={onSelectGames}
                        aria-label="Games Arcade"
                        title="Games Arcade"
                        aria-current={isGamesActive ? 'page' : undefined}
                        className={`vosk-press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9333EA] dark:focus-visible:ring-[#C084FC] ${
                          isGamesActive
                            ? 'bg-[#9333EA] text-white shadow-sm'
                            : 'bg-[#F3E8FF] text-[#9333EA] hover:bg-[#E9D5FF] dark:bg-[#2F1D44] dark:text-[#C084FC] dark:hover:bg-[#3E2759]'
                        }`}
                      >
                        <GamesIcon className="h-[22px] w-[22px]" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleAppsCollapsed}
              aria-expanded={!areAppsCollapsed}
              aria-label={areAppsCollapsed ? 'Show shortcuts' : 'Hide shortcuts'}
              title={areAppsCollapsed ? 'Show shortcuts' : 'Hide shortcuts'}
              className="vosk-rail-toggle-btn relative flex h-7 w-11 shrink-0 items-center justify-center rounded-full border border-[#11131C]/15 bg-[#DCE1FF] text-[#4B55F6] transition-colors duration-150 hover:bg-[#CBD2FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:border-white/10 dark:bg-[#1E2233] dark:text-[#9AA3C2] dark:hover:bg-[#292F45] dark:hover:text-[#F1F4FF] dark:focus-visible:ring-[#8B95FF]"
            >
              {areAppsCollapsed ? (
                <ChevronUp className="h-4 w-4 stroke-[2.5]" />
              ) : (
                <ChevronDown className="h-4 w-4 stroke-[2.5]" />
              )}
              {areAppsCollapsed && (hasActiveShortcut || isMusicPlaying) && (
                <span
                  aria-hidden="true"
                  className="vosk-rail-accent-dot absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#4B55F6] dark:bg-[#8B95FF]"
                />
              )}
            </button>
          </div>
        )}
      </nav>

      {/* Web-only Download Desktop App Button OR PC Desktop In-Place Update Icon at Bottom */}
      {!isDesktopApp && onOpenDownloadDesktop ? (
        <div className="mt-2 flex w-full shrink-0 flex-col items-center">
          <div
            className="vosk-rail-divider mb-2.5 h-[2px] w-7 shrink-0 rounded-full bg-[#11131C]/15 dark:bg-white/15"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={onOpenDownloadDesktop}
            aria-label="Download Desktop App"
            title="Download Desktop App"
            className="vosk-press vosk-rail-download-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E3E8FF] text-[#4B55F6] hover:rounded-[14px] hover:bg-[#48E58B] hover:text-[#11131C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:bg-[#1E2438] dark:text-[#48E58B] dark:hover:bg-[#48E58B] dark:hover:text-[#11131C] dark:focus-visible:ring-[#48E58B]"
          >
            <Download className="h-5 w-5 stroke-[2.25]" />
          </button>
        </div>
      ) : showDesktopUpdateIcon && desktopUpdateStatus ? (
        (() => {
          const isBusy =
            desktopUpdateStatus.state === 'downloading' ||
            desktopUpdateStatus.state === 'installing';
          const isErr = desktopUpdateStatus.state === 'error';
          const pct = Math.max(
            0,
            Math.min(100, Math.round(desktopUpdateStatus.progress ?? 0))
          );
          const versionTag = desktopUpdateStatus.version
            ? desktopUpdateStatus.version.startsWith('v')
              ? desktopUpdateStatus.version
              : `v${desktopUpdateStatus.version}`
            : '';
          const label = isBusy
            ? desktopUpdateStatus.state === 'installing'
              ? 'Installing update & restarting...'
              : `Downloading update ${pct}%`
            : isErr
              ? 'Update failed — Click to retry'
              : `New Desktop Update${versionTag ? ` (${versionTag})` : ''} — Click to update`;

          return (
            <div className="mt-2 flex w-full shrink-0 flex-col items-center">
              <div
                className="vosk-rail-divider mb-2.5 h-[2px] w-7 shrink-0 rounded-full bg-[#11131C]/15 dark:bg-white/15"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={handleInstallDesktopUpdate}
                disabled={isBusy}
                aria-label={label}
                title={label}
                className={`vosk-press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 ${
                  isErr
                    ? 'bg-[#3A1E28] text-[#FB7185] hover:rounded-[14px] hover:bg-[#F43F5E] hover:text-white focus-visible:ring-[#FB7185]'
                    : isBusy
                      ? 'cursor-wait bg-[#143329] text-[#48E58B] ring-2 ring-[#48E58B]/60'
                      : 'vosk-rail-update-btn bg-[#1E2438] text-[#48E58B] hover:rounded-[14px] hover:bg-[#48E58B] hover:text-[#11131C] focus-visible:ring-[#48E58B]'
                }`}
              >
                {isBusy ? (
                  desktopUpdateStatus.state === 'downloading' && pct > 0 ? (
                    <span className="font-mono text-[10px] font-extrabold tabular-nums">
                      {pct}%
                    </span>
                  ) : (
                    <Loader2 className="h-5 w-5 animate-spin stroke-[2.25]" />
                  )
                ) : isErr ? (
                  <RefreshCw className="h-5 w-5 stroke-[2.25]" />
                ) : (
                  <Download className="h-5 w-5 stroke-[2.25]" />
                )}
                {!isBusy && (
                  <span
                    aria-hidden="true"
                    className={`vosk-rail-ring-cutout absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-2 ring-[#C8CEFF] dark:ring-[#131622] ${
                      isErr ? 'bg-[#F43F5E]' : 'bg-[#48E58B]'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 animate-ping rounded-full ${
                        isErr ? 'bg-[#FB7185]' : 'bg-[#86EFAC]'
                      }`}
                    />
                  </span>
                )}
              </button>
            </div>
          );
        })()
      ) : null}

      {/* Discord-style Floating Server Activity Hover Popover */}
      {hoveredServer && hoveredServerState && (
        <div
          role="tooltip"
          data-glide={tooltipGlide ? 'true' : 'false'}
          style={{
            left: hoveredServerState.left,
            top: hoveredServerState.top,
            opacity: tooltipVisible ? 1 : 0,
            transform: 'translate3d(0, -50%, 0)',
          }}
          className="vosk-rail-tooltip pointer-events-none fixed z-[80] w-max max-w-[260px] rounded-xl border-2 border-[#11131C] bg-[#181B28] px-3.5 py-2.5 text-[#F1F4FF] shadow-[4px_4px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C]"
        >
          {/* Left pointer notch */}
          <span
            aria-hidden="true"
            className="vosk-rail-tooltip-notch absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b-2 border-l-2 border-[#11131C] bg-[#181B28] dark:border-[#353D5E]"
          />

          <div className="vosk-rail-tooltip-content">
            {/* Server Header */}
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-[#CBD3F2]" />
              <span className="truncate font-display text-sm font-extrabold tracking-tight text-white">
                {hoveredServer.name}
              </span>
            </div>

            {/* Voice Users Row */}
            {hoveredVoiceMembers.length > 0 && (
              <div className="mt-2.5 flex items-center gap-2.5">
                <Volume2 className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <div className="flex items-center">
                  <div className="flex -space-x-2">
                    {hoveredVoiceMembers.slice(0, 5).map((m) => (
                      <img
                        key={`vh-${m.uid}`}
                        src={m.avatar}
                        alt={m.displayName}
                        className="h-6 w-6 rounded-full border-2 border-[#181B28] bg-white object-cover"
                      />
                    ))}
                  </div>
                  <span className="ml-1 inline-flex h-6 min-w-[26px] items-center justify-center rounded-full border border-white/10 bg-[#0D1017] px-2 font-mono text-[11px] font-extrabold text-white tabular-nums">
                    {hoveredVoiceMembers.length > 5
                      ? `+${hoveredVoiceMembers.length - 5}`
                      : hoveredVoiceMembers.length}
                  </span>
                </div>
              </div>
            )}

            {/* Screen Sharing Users Row */}
            {hoveredScreenMembers.length > 0 && (
              <div className="mt-2 flex items-center gap-2.5">
                <MonitorUp className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <div className="flex items-center">
                  <div className="flex -space-x-2">
                    {hoveredScreenMembers.slice(0, 5).map((m) => (
                      <img
                        key={`sh-${m.uid}`}
                        src={m.avatar}
                        alt={m.displayName}
                        className="h-6 w-6 rounded-full border-2 border-[#181B28] bg-white object-cover"
                      />
                    ))}
                  </div>
                  <span className="ml-1 inline-flex h-6 min-w-[26px] items-center justify-center rounded-full border border-white/10 bg-[#0D1017] px-2 font-mono text-[11px] font-extrabold text-white tabular-nums">
                    {hoveredScreenMembers.length > 5
                      ? `+${hoveredScreenMembers.length - 5}`
                      : hoveredScreenMembers.length}
                  </span>
                </div>
              </div>
            )}

            {/* Server World Users Row */}
            {hoveredWorldMembers.length > 0 && (
              <div
                className="mt-2 flex items-center gap-2.5"
                title="In Server World"
              >
                <Home
                  className="h-4 w-4 shrink-0 text-[#48E58B]"
                  aria-label="In Server World"
                />
                <div className="flex items-center">
                  <div className="flex -space-x-2">
                    {hoveredWorldMembers.slice(0, 5).map((m) =>
                      m.avatar ? (
                        <img
                          key={`wh-${m.uid}`}
                          src={m.avatar}
                          alt={m.displayName}
                          className="h-6 w-6 rounded-full border-2 border-[#181B28] bg-white object-cover"
                        />
                      ) : (
                        <span
                          key={`wh-${m.uid}`}
                          title={m.displayName}
                          className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#181B28] bg-[#4B55F6] text-[9px] font-bold text-white"
                        >
                          {(m.displayName || '?').slice(0, 1).toUpperCase()}
                        </span>
                      )
                    )}
                  </div>
                  <span className="ml-1 inline-flex h-6 min-w-[26px] items-center justify-center rounded-full border border-white/10 bg-[#0D1017] px-2 font-mono text-[11px] font-extrabold text-white tabular-nums">
                    {hoveredWorldMembers.length > 5
                      ? `+${hoveredWorldMembers.length - 5}`
                      : hoveredWorldMembers.length}
                  </span>
                </div>
              </div>
            )}

            {/* Fallback when nobody is in voice or Server World yet */}
            {hoveredVoiceMembers.length === 0 && hoveredWorldMembers.length === 0 && (
              <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold text-[#94A3B8]">
                <Users className="h-3.5 w-3.5 shrink-0 text-[#48E58B]" />
                {hoveredOnlineMembers.length > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <div className="flex -space-x-1.5">
                      {hoveredOnlineMembers.slice(0, 4).map((m) => (
                        <img
                          key={`oh-${m.uid}`}
                          src={m.avatar}
                          alt={m.displayName}
                          className="h-5 w-5 rounded-full border-2 border-[#181B28] bg-white object-cover"
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#CBD3F2] tabular-nums">
                      {hoveredOnlineMembers.length} online
                    </span>
                  </div>
                ) : (
                  <span>No one in voice yet</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
