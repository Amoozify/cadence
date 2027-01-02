import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Download,
  Folder,
  Globe,
  Home,
  Loader2,
  MonitorUp,
  Plus,
  RefreshCw,
  Tv,
  Ungroup,
  Users,
  X,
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
import {
  getServerBadgeTone,
  getServerInitial,
  getServerToneIndex,
} from '../utils/serverBadge';
import {
  FOLDER_COLORS,
  MAX_SERVERS_PER_FOLDER,
  SERVER_RAIL_LAYOUT_CHANGED_EVENT,
  ServerFolderEntry,
  ServerRailEntry,
  addServerToFolder,
  loadServerRailLayout,
  mergeServersIntoFolder,
  moveFolderRelativeToEntry,
  moveServerRelativeToEntry,
  reconcileServerRailLayout,
  saveServerRailLayout,
  toggleServerFolder,
  ungroupServerFolder,
  updateServerFolderMeta,
} from '../utils/serverRailLayout';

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

const VoiceActivityBars: React.FC<{
  live?: boolean;
  className?: string;
}> = ({ live = false, className = '' }) => (
  <span
    aria-hidden="true"
    className={`vosk-rail-voice-bars inline-flex h-[9px] items-end gap-[1.5px] ${className}`}
  >
    <span
      className={`${live ? 'vosk-voice-bar-live' : 'vosk-voice-bar-idle'} h-[5px] w-[1.75px] rounded-full bg-current`}
      style={live ? { animationDuration: '0.68s' } : { animationDuration: '1.4s' }}
    />
    <span
      className={`${live ? 'vosk-voice-bar-live' : 'vosk-voice-bar-idle'} h-[9px] w-[1.75px] rounded-full bg-current`}
      style={
        live
          ? { animationDelay: '150ms', animationDuration: '0.52s' }
          : { animationDelay: '220ms', animationDuration: '1.2s' }
      }
    />
    <span
      className={`${live ? 'vosk-voice-bar-live' : 'vosk-voice-bar-idle'} h-[6px] w-[1.75px] rounded-full bg-current`}
      style={
        live
          ? { animationDelay: '280ms', animationDuration: '0.74s' }
          : { animationDelay: '440ms', animationDuration: '1.5s' }
      }
    />
  </span>
);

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

  // Discord-style server order & folders (max 4 per folder), synced across rails
  const [rawLayout, setRawLayout] = useState<ServerRailEntry[]>(() =>
    loadServerRailLayout()
  );
  const railLayout = useMemo(
    () => reconcileServerRailLayout(rawLayout, servers),
    [rawLayout, servers]
  );

  const railNavRef = useRef<HTMLElement | null>(null);
  const railLayoutRef = useRef<ServerRailEntry[]>(railLayout);
  const serversRef = useRef<DiscordServer[]>(servers);
  const flipSnapshotRef = useRef<Map<string, number> | null>(null);
  const droppedFromRef = useRef<{ flipId: string; centerY: number } | null>(null);
  const lastGhostYRef = useRef<number | null>(null);
  railLayoutRef.current = railLayout;
  serversRef.current = servers;

  const captureFlipSnapshot = () => {
    const nav = railNavRef.current;
    if (!nav) return null;
    const map = new Map<string, number>();
    nav.querySelectorAll<HTMLElement>('[data-flip-id]').forEach((el) => {
      const id = el.dataset.flipId;
      if (id) map.set(id, el.getBoundingClientRect().top);
    });
    return map;
  };

  const commitLayout = (next: ServerRailEntry[], opts?: { animate?: boolean }) => {
    if (opts?.animate !== false) {
      flipSnapshotRef.current = captureFlipSnapshot();
    } else {
      flipSnapshotRef.current = null;
      droppedFromRef.current = null;
    }
    const reconciled = reconcileServerRailLayout(next, serversRef.current);
    railLayoutRef.current = reconciled;
    setRawLayout(reconciled);
    saveServerRailLayout(reconciled);
  };

  useLayoutEffect(() => {
    const prevMap = flipSnapshotRef.current;
    const dropped = droppedFromRef.current;
    if (!prevMap && !dropped) return;
    flipSnapshotRef.current = null;
    droppedFromRef.current = null;

    const nav = railNavRef.current;
    if (!nav) return;

    nav.querySelectorAll<HTMLElement>('[data-flip-id]').forEach((el) => {
      const id = el.dataset.flipId;
      if (!id || typeof el.animate !== 'function') return;

      const rect = el.getBoundingClientRect();
      if (dropped && id === dropped.flipId) {
        const nextCenterY = rect.top + rect.height / 2;
        const dy = dropped.centerY - nextCenterY;
        el.animate(
          [
            { transform: `translate3d(0, ${dy}px, 0) scale(1.06)` },
            { transform: 'translate3d(0, 0, 0) scale(1)' },
          ],
          {
            duration: 340,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }
        );
        return;
      }

      const prevTop = prevMap?.get(id);
      if (prevTop === undefined) return;
      const deltaY = prevTop - rect.top;
      if (Math.abs(deltaY) < 1) return;

      el.animate(
        [
          { transform: `translate3d(0, ${deltaY}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        {
          duration: 340,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }
      );
    });
  }, [railLayout]);

  useEffect(() => {
    const handleSync = () => setRawLayout(loadServerRailLayout());
    window.addEventListener(SERVER_RAIL_LAYOUT_CHANGED_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(SERVER_RAIL_LAYOUT_CHANGED_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  type DragItem =
    | { kind: 'server'; serverId: string }
    | { kind: 'folder'; folderId: string };
  type DropTarget =
    | { kind: 'entry-before'; entryKey: string }
    | { kind: 'entry-after'; entryKey: string }
    | { kind: 'merge-server'; serverId: string }
    | { kind: 'into-folder'; folderId: string; isFull: boolean }
    | { kind: 'folder-server-before'; folderId: string; serverId: string }
    | { kind: 'folder-server-after'; folderId: string; serverId: string };
  type DragGhostMeta =
    | {
        kind: 'server';
        name: string;
        iconUrl?: string;
        initial: string;
        railClass: string;
      }
    | {
        kind: 'folder';
        name: string;
        color: string;
        count: number;
      };
  type DragGhostState = DragGhostMeta & { x: number; y: number };
  type PointerDragStart = {
    item: DragItem;
    ghost: DragGhostMeta;
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
  };

  const [draggingItem, setDraggingItem] = useState<DragItem | null>(null);
  const draggingItemRef = useRef<DragItem | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const [dragGhost, setDragGhost] = useState<DragGhostState | null>(null);
  const pointerDragStartRef = useRef<PointerDragStart | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const [folderNotice, setFolderNotice] = useState<string | null>(null);
  const folderNoticeTimerRef = useRef<number | null>(null);
  const [hoveredFolderState, setHoveredFolderState] = useState<{
    folderId: string;
    left: number;
    top: number;
  } | null>(null);
  const [folderMenuState, setFolderMenuState] = useState<{
    folderId: string;
    left: number;
    top: number;
  } | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState('');

  const areDropTargetsEqual = (a: DropTarget | null, b: DropTarget | null): boolean => {
    if (a === b) return true;
    if (!a || !b || a.kind !== b.kind) return false;
    switch (a.kind) {
      case 'entry-before':
      case 'entry-after':
        return a.entryKey === (b as typeof a).entryKey;
      case 'merge-server':
        return a.serverId === (b as typeof a).serverId;
      case 'into-folder':
        return (
          a.folderId === (b as typeof a).folderId &&
          a.isFull === (b as typeof a).isFull
        );
      case 'folder-server-before':
      case 'folder-server-after':
        return (
          a.folderId === (b as typeof a).folderId &&
          a.serverId === (b as typeof a).serverId
        );
    }
  };

  const setDropTargetSynced = (next: DropTarget | null) => {
    if (areDropTargetsEqual(dropTargetRef.current, next)) return;
    dropTargetRef.current = next;
    setDropTarget(next);
  };

  const showFolderNotice = (msg: string) => {
    setFolderNotice(msg);
    if (folderNoticeTimerRef.current !== null) {
      window.clearTimeout(folderNoticeTimerRef.current);
    }
    folderNoticeTimerRef.current = window.setTimeout(() => {
      folderNoticeTimerRef.current = null;
      setFolderNotice(null);
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (folderNoticeTimerRef.current !== null) {
        window.clearTimeout(folderNoticeTimerRef.current);
      }
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!folderMenuState) return;
    const onOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-vosk-folder-menu="true"]')) return;
      setFolderMenuState(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFolderMenuState(null);
    };
    window.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [folderMenuState]);

  const clearDragState = () => {
    draggingItemRef.current = null;
    dropTargetRef.current = null;
    pointerDragStartRef.current = null;
    setDraggingItem(null);
    setDropTarget(null);
    setDragGhost(null);
  };

  const serverById = useMemo(
    () => new Map(servers.map((s) => [s.id, s])),
    [servers]
  );
  const serverOrderIdx = useMemo(
    () => new Map(servers.map((s, i) => [s.id, i])),
    [servers]
  );

  const handleDropExecution = (active: DragItem, target: DropTarget) => {
    const currentLayout = railLayoutRef.current;

    if (active.kind === 'folder') {
      if (target.kind === 'entry-before') {
        commitLayout(
          moveFolderRelativeToEntry(currentLayout, active.folderId, target.entryKey, 'before')
        );
      } else if (target.kind === 'entry-after') {
        commitLayout(
          moveFolderRelativeToEntry(currentLayout, active.folderId, target.entryKey, 'after')
        );
      }
      return;
    }

    // active.kind === 'server'
    if (target.kind === 'entry-before') {
      commitLayout(
        moveServerRelativeToEntry(currentLayout, active.serverId, target.entryKey, 'before')
      );
      return;
    }
    if (target.kind === 'entry-after') {
      commitLayout(
        moveServerRelativeToEntry(currentLayout, active.serverId, target.entryKey, 'after')
      );
      return;
    }
    if (target.kind === 'merge-server') {
      if (active.serverId === target.serverId) return;
      const res = mergeServersIntoFolder(currentLayout, active.serverId, target.serverId);
      if (res.rejected === 'folder_full') {
        showFolderNotice(`حداکثر ${MAX_SERVERS_PER_FOLDER} سرور در هر پوشه`);
      } else {
        commitLayout(res.layout);
      }
      return;
    }
    if (target.kind === 'into-folder') {
      const res = addServerToFolder(currentLayout, active.serverId, target.folderId);
      if (res.rejected === 'folder_full') {
        showFolderNotice(`حداکثر ${MAX_SERVERS_PER_FOLDER} سرور در هر پوشه`);
      } else {
        commitLayout(res.layout);
      }
      return;
    }
    if (target.kind === 'folder-server-before') {
      const res = addServerToFolder(
        currentLayout,
        active.serverId,
        target.folderId,
        target.serverId,
        'before'
      );
      if (res.rejected === 'folder_full') {
        showFolderNotice(`حداکثر ${MAX_SERVERS_PER_FOLDER} سرور در هر پوشه`);
      } else {
        commitLayout(res.layout);
      }
      return;
    }
    if (target.kind === 'folder-server-after') {
      const res = addServerToFolder(
        currentLayout,
        active.serverId,
        target.folderId,
        target.serverId,
        'after'
      );
      if (res.rejected === 'folder_full') {
        showFolderNotice(`حداکثر ${MAX_SERVERS_PER_FOLDER} سرور در هر پوشه`);
      } else {
        commitLayout(res.layout);
      }
    }
  };

  const computeDropTargetAtPoint = (
    clientX: number,
    clientY: number,
    active: DragItem
  ): DropTarget | null => {
    const nav = railNavRef.current;
    if (!nav) return null;
    const navRect = nav.getBoundingClientRect();
    // Pointer X is intentionally locked to the rail column inside onPointerMove,
    // so we only clamp generously vertically to prevent accidental dropouts.
    if (clientY < navRect.top - 120 || clientY > navRect.bottom + 120) {
      return null;
    }

    const currentLayout = railLayoutRef.current;
    const entryEls = Array.from(
      nav.querySelectorAll<HTMLElement>('[data-rail-entry-key]')
    );
    if (entryEls.length === 0) return null;

    if (active.kind === 'folder') {
      for (const el of entryEls) {
        const key = el.dataset.railEntryKey;
        if (!key) continue;
        const rect = el.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom) {
          if (key === active.folderId) return null;
          const relY = (clientY - rect.top) / Math.max(1, rect.height);
          return relY < 0.5
            ? { kind: 'entry-before', entryKey: key }
            : { kind: 'entry-after', entryKey: key };
        }
      }
      // In gaps or past the ends, snap to nearest top-level entry
      let nearest: { key: string; rect: DOMRect; dist: number } | null = null;
      for (const el of entryEls) {
        const key = el.dataset.railEntryKey;
        if (!key) continue;
        const rect = el.getBoundingClientRect();
        const dist =
          clientY < rect.top ? rect.top - clientY : Math.max(0, clientY - rect.bottom);
        if (!nearest || dist < nearest.dist) {
          nearest = { key, rect, dist };
        }
      }
      if (!nearest || nearest.key === active.folderId) return null;
      const midY = nearest.rect.top + nearest.rect.height / 2;
      return clientY < midY
        ? { kind: 'entry-before', entryKey: nearest.key }
        : { kind: 'entry-after', entryKey: nearest.key };
    }

    // active.kind === 'server'
    for (const el of entryEls) {
      const key = el.dataset.railEntryKey;
      const entryKind = el.dataset.railEntryKind;
      if (!key) continue;
      const rect = el.getBoundingClientRect();
      if (clientY < rect.top || clientY > rect.bottom) continue;

      if (entryKind === 'server') {
        if (key === active.serverId) return null;
        const relY = (clientY - rect.top) / Math.max(1, rect.height);
        // Generous top/bottom reorder zones (32% each) so moving up/down feels effortless,
        // with a clear center zone (36%) for creating a folder.
        if (relY < 0.32) {
          return { kind: 'entry-before', entryKey: key };
        }
        if (relY > 0.68) {
          return { kind: 'entry-after', entryKey: key };
        }
        return { kind: 'merge-server', serverId: key };
      }

      // entryKind === 'folder'
      const folderEntry = currentLayout.find(
        (item): item is ServerFolderEntry => item.kind === 'folder' && item.id === key
      );
      const isFull = Boolean(
        folderEntry &&
          !folderEntry.serverIds.includes(active.serverId) &&
          folderEntry.serverIds.length >= MAX_SERVERS_PER_FOLDER
      );
      const isOpen = el.dataset.railFolderOpen === 'true';

      if (!isOpen) {
        const relY = (clientY - rect.top) / Math.max(1, rect.height);
        if (relY < 0.28) return { kind: 'entry-before', entryKey: key };
        if (relY > 0.72) return { kind: 'entry-after', entryKey: key };
        return { kind: 'into-folder', folderId: key, isFull };
      }

      // Expanded folder: outer top/bottom edge pulls/places server outside the folder
      if (clientY - rect.top < 8) {
        return { kind: 'entry-before', entryKey: key };
      }
      if (rect.bottom - clientY < 8) {
        return { kind: 'entry-after', entryKey: key };
      }

      // Check header button of expanded folder
      const headerEl = el.querySelector<HTMLElement>('[data-rail-folder-header]');
      if (headerEl) {
        const hRect = headerEl.getBoundingClientRect();
        if (clientY >= hRect.top && clientY <= hRect.bottom) {
          const alreadyInside = Boolean(
            folderEntry && folderEntry.serverIds.includes(active.serverId)
          );
          if (alreadyInside && folderEntry) {
            const firstOther = folderEntry.serverIds.find((id) => id !== active.serverId);
            return firstOther
              ? { kind: 'folder-server-before', folderId: key, serverId: firstOther }
              : null;
          }
          return { kind: 'into-folder', folderId: key, isFull };
        }
      }

      // Check child servers inside the expanded folder
      const childEls = Array.from(
        el.querySelectorAll<HTMLElement>('[data-rail-inside-folder]')
      );
      for (const child of childEls) {
        const childServerId = child.dataset.railServerId;
        if (!childServerId) continue;
        const cRect = child.getBoundingClientRect();
        if (clientY >= cRect.top && clientY <= cRect.bottom) {
          if (childServerId === active.serverId) return null;
          const relY = (clientY - cRect.top) / Math.max(1, cRect.height);
          return relY < 0.5
            ? {
                kind: 'folder-server-before',
                folderId: key,
                serverId: childServerId,
              }
            : {
                kind: 'folder-server-after',
                folderId: key,
                serverId: childServerId,
              };
        }
      }

      // In gaps between child servers inside the expanded folder, snap to nearest child
      if (childEls.length > 0) {
        let nearestChild: { serverId: string; rect: DOMRect; dist: number } | null = null;
        for (const child of childEls) {
          const childServerId = child.dataset.railServerId;
          if (!childServerId) continue;
          const cRect = child.getBoundingClientRect();
          const dist =
            clientY < cRect.top
              ? cRect.top - clientY
              : Math.max(0, clientY - cRect.bottom);
          if (!nearestChild || dist < nearestChild.dist) {
            nearestChild = { serverId: childServerId, rect: cRect, dist };
          }
        }
        if (nearestChild && nearestChild.serverId !== active.serverId) {
          const cMidY = nearestChild.rect.top + nearestChild.rect.height / 2;
          return clientY < cMidY
            ? {
                kind: 'folder-server-before',
                folderId: key,
                serverId: nearestChild.serverId,
              }
            : {
                kind: 'folder-server-after',
                folderId: key,
                serverId: nearestChild.serverId,
              };
        }
        return null;
      }

      return { kind: 'into-folder', folderId: key, isFull };
    }

    // In gap between top-level entries or below the list
    let nearest: { key: string; rect: DOMRect; dist: number } | null = null;
    for (const el of entryEls) {
      const key = el.dataset.railEntryKey;
      if (!key) continue;
      const rect = el.getBoundingClientRect();
      const dist =
        clientY < rect.top ? rect.top - clientY : Math.max(0, clientY - rect.bottom);
      if (!nearest || dist < nearest.dist) {
        nearest = { key, rect, dist };
      }
    }
    if (!nearest || nearest.key === active.serverId) return null;
    const midY = nearest.rect.top + nearest.rect.height / 2;
    return clientY < midY
      ? { kind: 'entry-before', entryKey: nearest.key }
      : { kind: 'entry-after', entryKey: nearest.key };
  };

  const handleDropExecutionRef = useRef(handleDropExecution);
  const computeDropTargetRef = useRef(computeDropTargetAtPoint);
  handleDropExecutionRef.current = handleDropExecution;
  computeDropTargetRef.current = computeDropTargetAtPoint;

  const startPointerDrag = (
    e: React.PointerEvent<HTMLElement>,
    item: DragItem,
    ghost: DragGhostMeta
  ) => {
    // Only primary mouse button / touch / pen
    if (e.button !== 0) return;
    dismissServerHoverImmediately();
    setHoveredFolderState(null);
    pointerDragStartRef.current = {
      item,
      ghost,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const start = pointerDragStartRef.current;
      if (!start || e.pointerId !== start.pointerId) return;

      if (!start.active) {
        const dist = Math.hypot(e.clientX - start.startX, e.clientY - start.startY);
        if (dist < 6) return;
        start.active = true;
        suppressClickRef.current = true;
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
          suppressClickTimerRef.current = null;
        }
        dismissServerHoverImmediately();
        setHoveredFolderState(null);
        setFolderMenuState(null);
        draggingItemRef.current = start.item;
        setDraggingItem(start.item);
      }

      if (e.cancelable) e.preventDefault();

      // Confine dragging strictly inside the ServerRail column (vertical slide only)
      const nav = railNavRef.current;
      let ghostX = e.clientX;
      let ghostY = e.clientY;
      let hitY = e.clientY;
      if (nav) {
        const navRect = nav.getBoundingClientRect();
        // Lock horizontally to the exact center of the rail
        ghostX = navRect.left + navRect.width / 2;

        // Clamp vertically strictly between the top and bottom of the server entries
        const entryEls = Array.from(
          nav.querySelectorAll<HTMLElement>('[data-rail-entry-key]')
        );
        if (entryEls.length > 0) {
          const firstTop = entryEls[0].getBoundingClientRect().top;
          const lastBottom = entryEls[entryEls.length - 1].getBoundingClientRect().bottom;
          const visualMin = Math.max(navRect.top + 22, firstTop + 22);
          const visualMax = Math.min(navRect.bottom - 22, lastBottom - 22);
          ghostY = Math.max(
            Math.min(visualMin, visualMax),
            Math.min(Math.max(visualMin, visualMax), e.clientY)
          );
          hitY = Math.max(firstTop - 1, Math.min(lastBottom + 1, e.clientY));
        } else {
          ghostY = Math.max(navRect.top + 22, Math.min(navRect.bottom - 22, e.clientY));
        }

        // Gentle auto-scroll when dragging against top/bottom edge of rail
        if (e.clientY < navRect.top + 36) {
          nav.scrollTop -= 8;
        } else if (e.clientY > navRect.bottom - 36) {
          nav.scrollTop += 8;
        }
      }

      lastGhostYRef.current = ghostY;
      setDragGhost({ ...start.ghost, x: ghostX, y: ghostY });

      const nextTarget = computeDropTargetRef.current(ghostX, hitY, start.item);
      setDropTargetSynced(nextTarget);
    };

    const finishPointerDrag = (e: PointerEvent, commit: boolean) => {
      const start = pointerDragStartRef.current;
      if (!start || e.pointerId !== start.pointerId) return;

      const wasActive = start.active;
      const finalItem = draggingItemRef.current;
      const finalTarget = dropTargetRef.current;
      const releaseGhostY = lastGhostYRef.current;
      lastGhostYRef.current = null;
      clearDragState();

      if (wasActive) {
        if (commit && finalItem && finalTarget) {
          if (releaseGhostY !== null) {
            droppedFromRef.current = {
              flipId:
                finalItem.kind === 'server'
                  ? `srv-${finalItem.serverId}`
                  : `fld-${finalItem.folderId}`,
              centerY: releaseGhostY,
            };
          }
          handleDropExecutionRef.current(finalItem, finalTarget);
          if (!flipSnapshotRef.current) {
            droppedFromRef.current = null;
          }
        }
        if (suppressClickTimerRef.current !== null) {
          window.clearTimeout(suppressClickTimerRef.current);
        }
        suppressClickTimerRef.current = window.setTimeout(() => {
          suppressClickTimerRef.current = null;
          suppressClickRef.current = false;
        }, 120);
      }
    };

    const onPointerUp = (e: PointerEvent) => finishPointerDrag(e, true);
    const onPointerCancel = (e: PointerEvent) => finishPointerDrag(e, false);

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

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
          className={`vosk-press flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden bg-[#242A42] shadow-sm transition-[border-radius,transform,box-shadow] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:focus-visible:ring-[#8B95FF] ${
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
                className="ink-btn relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#11131C] dark:bg-[#242A42] dark:focus-visible:ring-[#8B95FF]"
              >
                <img
                  src={peer.avatar}
                  alt={peer.displayName}
                  className="h-full w-full rounded-full object-cover"
                />
                <span className="absolute -bottom-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] bg-[#F43F5E] px-1 font-mono text-[10px] font-extrabold text-white shadow-[1px_1px_0px_#11131C] tabular-nums dark:border-[#07090E]">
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
        ref={railNavRef}
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-3.5 overflow-y-auto overflow-x-hidden px-1.5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Server list"
        onScroll={() => {
          dismissServerHoverImmediately();
          setHoveredFolderState(null);
        }}
      >
        {railLayout.map((entry) => {
          const renderServerButton = (
            srv: DiscordServer,
            opts?: { insideFolderId?: string; hidden?: boolean }
          ) => {
            const idx = serverOrderIdx.get(srv.id) ?? 0;
            const isActive = !isHomeActive && srv.id === activeServerId;
            const isSelfInVoice = activeVoiceServerId === srv.id;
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
            const colorIdx = getServerToneIndex(srv.id, idx);
            const badgeTone = getServerBadgeTone(srv.id, idx);
            const serverInitial = getServerInitial(srv.name, srv.shortCode);
            const isHovered = tooltipVisible && hoveredServerState?.serverId === srv.id;
            const isDraggingThis =
              draggingItem?.kind === 'server' && draggingItem.serverId === srv.id;

            const isDropBefore = opts?.insideFolderId
              ? dropTarget?.kind === 'folder-server-before' &&
                dropTarget.folderId === opts.insideFolderId &&
                dropTarget.serverId === srv.id
              : dropTarget?.kind === 'entry-before' && dropTarget.entryKey === srv.id;
            const isDropAfter = opts?.insideFolderId
              ? dropTarget?.kind === 'folder-server-after' &&
                dropTarget.folderId === opts.insideFolderId &&
                dropTarget.serverId === srv.id
              : dropTarget?.kind === 'entry-after' && dropTarget.entryKey === srv.id;
            const isDropMerge =
              !opts?.insideFolderId &&
              dropTarget?.kind === 'merge-server' &&
              dropTarget.serverId === srv.id;

            return (
              <div
                key={srv.id}
                data-flip-id={`srv-${srv.id}`}
                data-rail-entry-key={opts?.insideFolderId ? undefined : srv.id}
                data-rail-entry-kind={opts?.insideFolderId ? undefined : 'server'}
                data-rail-server-id={srv.id}
                data-rail-inside-folder={opts?.insideFolderId}
                className="group/srv relative flex shrink-0 items-center"
              >
                {/* Drop indicator line above */}
                {isDropBefore && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-[7px] left-1/2 z-30 h-[3.5px] w-11 -translate-x-1/2 rounded-full bg-[#48E58B] shadow-[0_0_10px_rgba(72,229,139,0.85)]"
                  />
                )}
                {/* Drop indicator line below */}
                {isDropAfter && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-[7px] left-1/2 z-30 h-[3.5px] w-11 -translate-x-1/2 rounded-full bg-[#48E58B] shadow-[0_0_10px_rgba(72,229,139,0.85)]"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`absolute ${
                    opts?.insideFolderId ? '-left-[18px]' : '-left-3'
                  } w-1.5 rounded-r border-y border-r transition-all duration-200 ease-out ${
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
                  tabIndex={opts?.hidden ? -1 : 0}
                  draggable={false}
                  onDragStart={(e) => e.preventDefault()}
                  data-server-tone={srv.iconUrl ? undefined : colorIdx}
                  data-active={isActive ? 'true' : undefined}
                  onPointerDown={(e) =>
                    startPointerDrag(
                      e,
                      { kind: 'server', serverId: srv.id },
                      {
                        kind: 'server',
                        name: srv.name,
                        iconUrl: srv.iconUrl,
                        initial: serverInitial,
                        railClass: srv.iconUrl
                          ? 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                          : badgeTone.railClass,
                      }
                    )
                  }
                  onClick={(e) => {
                    if (suppressClickRef.current) {
                      e.preventDefault();
                      e.stopPropagation();
                      return;
                    }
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
                  onMouseEnter={(e) => {
                    if (!draggingItemRef.current) {
                      showServerHover(srv.id, e.currentTarget);
                    }
                  }}
                  onMouseLeave={() => hideServerHover(srv.id)}
                  onBlur={() => hideServerHover(srv.id)}
                  aria-label={`Open ${srv.name}${
                    isMuted ? ' (muted)' : ''
                  }${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`vosk-press vosk-rail-server-btn relative flex h-11 w-11 shrink-0 cursor-grab select-none items-center justify-center font-display text-[17px] font-bold tracking-normal transition-[transform,border-radius,opacity,box-shadow] duration-200 ease-out active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:focus-visible:ring-[#8B95FF] ${
                    isDraggingThis ? 'scale-95 opacity-35' : ''
                  } ${
                    isDropBefore ? 'translate-y-[3px]' : isDropAfter ? '-translate-y-[3px]' : ''
                  } ${
                    isDropMerge
                      ? 'scale-105 rounded-[14px] ring-[3px] ring-[#7C5CFF] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#9B8BFF] dark:ring-offset-[#131622]'
                      : ''
                  } ${
                    isMuted && !isActive ? 'opacity-65 hover:opacity-100' : ''
                  } ${
                    srv.iconUrl
                      ? 'bg-white text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                      : badgeTone.railClass
                  } ${
                    isActive
                      ? `vosk-rail-server-active rounded-[14px] ring-2 ring-offset-2 ring-offset-[#C8CEFF] dark:ring-offset-[#131622] ${badgeTone.ringClass}`
                      : isSelfInVoice
                      ? `${
                          opts?.insideFolderId
                            ? 'rounded-[13px] hover:rounded-[14px]'
                            : 'rounded-full hover:rounded-[14px]'
                        } vosk-rail-server-in-voice ring-2 ring-[#10B981]/75 ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#34D399]/75 dark:ring-offset-[#131622]`
                      : opts?.insideFolderId
                      ? 'rounded-[13px] hover:rounded-[14px]'
                      : 'rounded-full hover:rounded-[14px]'
                  }`}
                >
                  {srv.iconUrl ? (
                    <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[inherit]">
                      <img
                        src={srv.iconUrl}
                        alt={srv.name}
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    </span>
                  ) : (
                    <span dir="auto" className="leading-none">
                      {serverInitial}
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
                        isSelfInVoice
                          ? `You + ${Math.max(0, activeVoiceCount - 1)} in voice`
                          : `${activeVoiceCount} in voice`
                      }
                      className={`vosk-rail-ring-cutout vosk-rail-voice-badge absolute -bottom-1 -right-1.5 flex h-[18px] min-w-[26px] items-center justify-center gap-[3px] rounded-full px-[5px] font-mono text-[9.5px] font-extrabold leading-none tabular-nums ring-[2.5px] ring-[#C8CEFF] transition-transform duration-150 group-hover/srv:scale-105 dark:ring-[#131622] ${
                        isSelfInVoice ? 'vosk-rail-voice-badge-self' : ''
                      }`}
                    >
                      <VoiceActivityBars live={isSelfInVoice} />
                      <span>{activeVoiceCount}</span>
                    </span>
                  ) : worldCount > 0 ? (
                    <span
                      title={`${worldCount} in Server World`}
                      className="vosk-rail-ring-cutout vosk-rail-voice-badge absolute -bottom-1 -right-1.5 flex h-[18px] min-w-[26px] items-center justify-center gap-[3px] rounded-full px-[5px] font-mono text-[9.5px] font-extrabold leading-none tabular-nums ring-[2.5px] ring-[#C8CEFF] transition-transform duration-150 group-hover/srv:scale-105 dark:ring-[#131622]"
                    >
                      <Home className="vosk-rail-voice-bars h-2.5 w-2.5 shrink-0" />
                      <span>{worldCount}</span>
                    </span>
                  ) : null}
                </button>
              </div>
            );
          };

          if (entry.kind === 'server') {
            const srv = serverById.get(entry.serverId);
            if (!srv) return null;
            return renderServerButton(srv);
          }

          // Discord-style Server Folder (2x2 collapsed preview / expanded vertical pill)
          const folder: ServerFolderEntry = entry;
          const folderServers = folder.serverIds
            .map((sid) => serverById.get(sid))
            .filter((s): s is DiscordServer => Boolean(s));
          if (folderServers.length === 0) return null;

          const isFolderActive =
            !isHomeActive &&
            Boolean(activeServerId && folder.serverIds.includes(activeServerId));
          const folderUnread = folderServers.reduce(
            (sum, s) => sum + (mutedServerIds[s.id] ? 0 : unreadByServer[s.id] ?? 0),
            0
          );
          const folderMentions = folderServers.reduce(
            (sum, s) => sum + (mentionUnreadByServer[s.id] ?? 0),
            0
          );
          const folderVoiceCount = folderServers.reduce(
            (sum, s) =>
              sum + members.filter((m) => isMemberInServerVoice(m, s)).length,
            0
          );
          const isSelfInFolderVoice = folderServers.some(
            (s) => s.id === activeVoiceServerId
          );
          const isDraggingFolder =
            draggingItem?.kind === 'folder' && draggingItem.folderId === folder.id;
          const isFolderDropBefore =
            dropTarget?.kind === 'entry-before' && dropTarget.entryKey === folder.id;
          const isFolderDropAfter =
            dropTarget?.kind === 'entry-after' && dropTarget.entryKey === folder.id;
          const isFolderDropInto =
            dropTarget?.kind === 'into-folder' && dropTarget.folderId === folder.id;
          const isFolderFullForDrag =
            draggingItem?.kind === 'server' &&
            !folder.serverIds.includes(draggingItem.serverId) &&
            folder.serverIds.length >= MAX_SERVERS_PER_FOLDER;

          const openFolderContext = (e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            dismissServerHoverImmediately();
            setHoveredFolderState(null);
            setFolderNameDraft(folder.name ?? '');
            const rect = e.currentTarget.getBoundingClientRect();
            setFolderMenuState({
              folderId: folder.id,
              left: rect.right + 12,
              top: Math.min(window.innerHeight - 190, Math.max(20, rect.top)),
            });
          };

          const folderGhost: DragGhostMeta = {
            kind: 'folder',
            name: folder.name || `${folderServers.length} servers`,
            color: folder.color,
            count: folderServers.length,
          };

          const isFolderOpen = folder.isOpen;

          return (
            <div
              key={folder.id}
              data-flip-id={`fld-${folder.id}`}
              data-rail-entry-key={folder.id}
              data-rail-entry-kind="folder"
              data-rail-folder-id={folder.id}
              data-rail-folder-open={isFolderOpen ? 'true' : 'false'}
              className={`relative flex shrink-0 flex-col items-center border transition-[padding,border-radius,background-color,border-color,box-shadow,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isFolderOpen
                  ? 'rounded-[20px] border-[#11131C]/12 bg-[#B5BEFF]/70 p-1.5 dark:border-white/[0.06] dark:bg-[#1B1E2E]'
                  : 'rounded-[14px] border-[#11131C]/15 bg-[#B7BFFF]/85 p-0 hover:bg-[#A8B2FF] dark:border-white/10 dark:bg-[#1E2130] dark:hover:bg-[#262A3E]'
              } ${isDraggingFolder ? 'scale-95 opacity-35' : ''} ${
                isFolderDropInto
                  ? isFolderFullForDrag
                    ? 'scale-[1.03] ring-[3px] ring-[#F43F5E] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-offset-[#131622]'
                    : 'scale-[1.03] ring-[3px] ring-[#7C5CFF] ring-offset-2 ring-offset-[#C8CEFF] dark:ring-[#9B8BFF] dark:ring-offset-[#131622]'
                  : !isFolderOpen && isFolderActive
                    ? 'ring-2 ring-[#11131C]/35 dark:ring-white/30'
                    : ''
              }`}
            >
              {isFolderDropBefore && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-[7px] left-1/2 z-30 h-[3.5px] w-11 -translate-x-1/2 rounded-full bg-[#48E58B] shadow-[0_0_10px_rgba(72,229,139,0.85)]"
                />
              )}
              {isFolderDropAfter && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-[7px] left-1/2 z-30 h-[3.5px] w-11 -translate-x-1/2 rounded-full bg-[#48E58B] shadow-[0_0_10px_rgba(72,229,139,0.85)]"
                />
              )}

              {/* Left active / unread indicator when collapsed */}
              <span
                aria-hidden="true"
                className={`absolute -left-3 top-[22px] w-1.5 -translate-y-1/2 rounded-r border-y border-r transition-all duration-300 ease-out ${
                  !isFolderOpen && isFolderActive
                    ? 'vosk-rail-active-pill h-7 border-[#11131C] bg-[#11131C] opacity-100 dark:border-[#353D5E] dark:bg-[#F1F4FF]'
                    : !isFolderOpen && (folderUnread > 0 || folderMentions > 0)
                      ? folderMentions > 0
                        ? 'h-3.5 border-[#11131C] bg-[#FDE047] opacity-100 dark:border-[#07090E]'
                        : 'h-3.5 border-[#11131C] bg-[#F43F5E] opacity-100 dark:border-[#07090E]'
                      : 'h-0 border-transparent bg-transparent opacity-0'
                }`}
              />

              {/* Persistent top header button — cross-fades 2x2 preview ↔ colored folder icon */}
              <button
                type="button"
                data-rail-folder-header={folder.id}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) =>
                  startPointerDrag(e, { kind: 'folder', folderId: folder.id }, folderGhost)
                }
                onClick={(e) => {
                  if (suppressClickRef.current) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                  }
                  setHoveredFolderState(null);
                  commitLayout(toggleServerFolder(railLayout, folder.id), {
                    animate: false,
                  });
                }}
                onContextMenu={openFolderContext}
                onMouseEnter={(e) => {
                  if (isFolderOpen || draggingItemRef.current) return;
                  dismissServerHoverImmediately();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setHoveredFolderState({
                    folderId: folder.id,
                    left: rect.right + 12,
                    top: Math.max(48, Math.min(window.innerHeight - 60, rect.top + rect.height / 2)),
                  });
                }}
                onMouseLeave={() =>
                  setHoveredFolderState((cur) => (cur?.folderId === folder.id ? null : cur))
                }
                title={
                  isFolderOpen
                    ? folder.name
                      ? `${folder.name} (${folderServers.length}/${MAX_SERVERS_PER_FOLDER})`
                      : `Collapse folder (${folderServers.length}/${MAX_SERVERS_PER_FOLDER})`
                    : undefined
                }
                aria-expanded={isFolderOpen}
                aria-label={
                  isFolderOpen
                    ? 'Collapse server folder'
                    : `Open folder ${folder.name || folderServers.map((s) => s.name).join(', ')}`
                }
                className={`vosk-press relative flex h-11 w-11 shrink-0 cursor-grab select-none items-center justify-center rounded-[14px] transition-colors duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:cursor-grabbing ${
                  isFolderOpen
                    ? 'bg-[#DCE2FF]/80 hover:bg-white dark:bg-[#25293E] dark:hover:bg-[#2E334D]'
                    : 'bg-transparent'
                }`}
              >
                {/* Collapsed 2x2 server preview layer */}
                <span
                  aria-hidden={isFolderOpen}
                  className={`absolute inset-0 grid grid-cols-2 grid-rows-2 gap-[3px] p-[5px] transition-[opacity,transform] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isFolderOpen
                      ? 'pointer-events-none scale-75 opacity-0'
                      : 'scale-100 opacity-100'
                  }`}
                >
                  {folderServers.slice(0, MAX_SERVERS_PER_FOLDER).map((fs) => {
                    const fIdx = serverOrderIdx.get(fs.id) ?? 0;
                    const tone = getServerBadgeTone(fs.id, fIdx);
                    const initial = getServerInitial(fs.name, fs.shortCode);
                    return (
                      <span
                        key={fs.id}
                        className={`flex h-full w-full items-center justify-center overflow-hidden rounded-[5px] font-display text-[9px] font-extrabold leading-none ${
                          fs.iconUrl ? 'bg-white dark:bg-[#242A42]' : tone.railClass
                        }`}
                      >
                        {fs.iconUrl ? (
                          <img
                            src={fs.iconUrl}
                            alt=""
                            draggable={false}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>{initial}</span>
                        )}
                      </span>
                    );
                  })}
                </span>

                {/* Expanded colored folder icon layer */}
                <span
                  aria-hidden={!isFolderOpen}
                  className={`absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isFolderOpen
                      ? 'scale-100 opacity-100'
                      : 'pointer-events-none scale-50 opacity-0'
                  }`}
                >
                  <Folder
                    className="h-5 w-5"
                    style={{ color: folder.color, fill: folder.color }}
                  />
                </span>

                {/* Unread / Voice badges fade smoothly when opening */}
                {(folderUnread > 0 || folderMentions > 0) && (
                  <span
                    className={`pointer-events-none absolute -top-1.5 -right-1.5 flex h-4 min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-[#11131C] px-1 font-mono text-[9px] font-extrabold shadow-[1px_1px_0px_#11131C] tabular-nums transition-[opacity,transform] duration-200 ease-out dark:border-[#07090E] ${
                      isFolderOpen ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
                    } ${
                      folderMentions > 0
                        ? 'bg-[#FDE047] text-[#11131C]'
                        : 'bg-[#F43F5E] text-white'
                    }`}
                  >
                    {folderMentions > 0 ? '@' : '+'}
                    {folderMentions > 0
                      ? folderMentions > 99
                        ? '99'
                        : folderMentions
                      : folderUnread > 99
                        ? '99'
                        : folderUnread}
                  </span>
                )}
                {folderVoiceCount > 0 && (
                  <span
                    className={`vosk-rail-ring-cutout vosk-rail-voice-badge pointer-events-none absolute -bottom-1 -right-1.5 flex h-[18px] min-w-[26px] items-center justify-center gap-[3px] rounded-full px-[5px] font-mono text-[9.5px] font-extrabold leading-none tabular-nums ring-[2.5px] ring-[#C8CEFF] transition-[opacity,transform] duration-200 ease-out dark:ring-[#131622] ${
                      isSelfInFolderVoice ? 'vosk-rail-voice-badge-self' : ''
                    } ${
                      isFolderOpen ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
                    }`}
                  >
                    <VoiceActivityBars live={isSelfInFolderVoice} />
                    <span>{folderVoiceCount}</span>
                  </span>
                )}
              </button>

              {/* Smoothly expanding / collapsing server list inside the folder */}
              <div
                aria-hidden={!isFolderOpen}
                className={`grid w-full transition-[grid-template-rows,opacity,margin-top] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isFolderOpen
                    ? 'mt-2 grid-rows-[1fr] opacity-100'
                    : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                }`}
              >
                <div
                  className={`overflow-hidden px-5 -mx-5 transition-[padding,margin] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isFolderOpen ? 'pt-2.5 pb-2.5 -mt-2.5 -mb-2.5' : 'py-0 my-0'
                  }`}
                >
                  <div
                    className={`flex flex-col items-center gap-2.5 transition-transform duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isFolderOpen ? 'translate-y-0 scale-100' : '-translate-y-2 scale-90'
                    }`}
                  >
                    {folderServers.map((fs, fsIdx) => (
                      <div
                        key={fs.id}
                        style={{
                          transitionDelay: isFolderOpen ? `${fsIdx * 35}ms` : '0ms',
                        }}
                        className={`transition-[opacity,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isFolderOpen
                            ? 'translate-y-0 opacity-100'
                            : '-translate-y-1.5 opacity-0'
                        }`}
                      >
                        {renderServerButton(fs, {
                          insideFolderId: folder.id,
                          hidden: !isFolderOpen,
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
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
                <span className="vosk-rail-tooltip-voice-bars flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/[0.06] text-[#4ADE80]">
                  <VoiceActivityBars live={activeVoiceServerId === hoveredServer.id} />
                </span>
                <div className="flex items-center gap-2">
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
                  <span className="font-mono text-[11px] font-bold text-[#CBD3F2] tabular-nums">
                    {hoveredVoiceMembers.length} in voice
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
      {/* Folder Hover Tooltip listing server names (Discord-style) */}
      {hoveredFolderState &&
        (() => {
          const fld = railLayout.find(
            (e): e is ServerFolderEntry =>
              e.kind === 'folder' && e.id === hoveredFolderState.folderId
          );
          if (!fld) return null;
          const names = fld.serverIds
            .map((sid) => serverById.get(sid)?.name)
            .filter(Boolean)
            .join(', ');
          return (
            <div
              role="tooltip"
              style={{
                left: hoveredFolderState.left,
                top: hoveredFolderState.top,
                transform: 'translate3d(0, -50%, 0)',
              }}
              className="pointer-events-none fixed z-[85] max-w-[240px] rounded-xl border border-white/10 bg-[#181B28] px-3 py-2 text-xs font-semibold leading-snug text-white shadow-xl"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l border-white/10 bg-[#181B28]"
              />
              {fld.name ? (
                <div>
                  <p className="font-display font-bold text-white">{fld.name}</p>
                  <p className="mt-0.5 text-[11px] font-normal text-white/65">{names}</p>
                </div>
              ) : (
                <p>{names}</p>
              )}
            </div>
          );
        })()}

      {/* Folder Right-Click Settings Popover (Rename, Color, Ungroup) */}
      {folderMenuState &&
        (() => {
          const fld = railLayout.find(
            (e): e is ServerFolderEntry =>
              e.kind === 'folder' && e.id === folderMenuState.folderId
          );
          if (!fld) return null;
          return (
            <div
              data-vosk-folder-menu="true"
              style={{
                left: folderMenuState.left,
                top: folderMenuState.top,
              }}
              className="fixed z-[95] w-56 rounded-2xl border border-white/10 bg-[#181B28] p-3 text-white shadow-2xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-xs font-semibold text-white">
                  Folder Settings ({fld.serverIds.length}/{MAX_SERVERS_PER_FOLDER})
                </span>
                <button
                  type="button"
                  onClick={() => setFolderMenuState(null)}
                  className="rounded-md p-0.5 text-white/50 hover:bg-white/10 hover:text-white"
                  aria-label="Close folder settings"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitLayout(
                    updateServerFolderMeta(railLayout, fld.id, {
                      name: folderNameDraft,
                    })
                  );
                  setFolderMenuState(null);
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  value={folderNameDraft}
                  onChange={(e) => setFolderNameDraft(e.target.value)}
                  placeholder="Folder name (optional)"
                  maxLength={40}
                  className="h-8 w-full rounded-lg border border-white/10 bg-[#0F111A] px-2.5 text-xs text-white placeholder:text-white/35 focus:border-[#7C5CFF] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-1.5">
                  {FOLDER_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        commitLayout(
                          updateServerFolderMeta(railLayout, fld.id, { color: hex })
                        )
                      }
                      aria-label={`Set folder color ${hex}`}
                      className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                        fld.color === hex ? 'ring-2 ring-white ring-offset-2 ring-offset-[#181B28]' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="submit"
                    className="h-7 flex-1 rounded-lg bg-[#6B74FF] text-[11px] font-semibold text-white hover:bg-[#5B64EE]"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitLayout(ungroupServerFolder(railLayout, fld.id));
                      setFolderMenuState(null);
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[11px] font-medium text-white/80 hover:bg-[#F43F5E]/20 hover:text-[#FDA4AF]"
                  >
                    <Ungroup className="h-3 w-3" />
                    Ungroup
                  </button>
                </div>
              </form>
            </div>
          );
        })()}

      {/* Brief Folder Limit Notice Toast */}
      {folderNotice && (
        <div
          role="status"
          className="fixed bottom-4 left-20 z-[100] rounded-xl border border-[#F43F5E]/40 bg-[#1A1320] px-3.5 py-2 text-xs font-semibold text-[#FDA4AF] shadow-xl"
        >
          {folderNotice}
        </div>
      )}

      {/* Floating Drag Ghost Preview */}
      {dragGhost &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            style={{
              left: dragGhost.x,
              top: dragGhost.y,
              transform: 'translate(-50%, -50%) scale(1.06)',
            }}
            className="pointer-events-none fixed z-[120] flex h-11 w-11 items-center justify-center rounded-[14px] shadow-[0_12px_28px_rgba(0,0,0,0.45)] ring-2 ring-[#7C5CFF] dark:ring-[#9B8BFF]"
          >
            {dragGhost.kind === 'server' ? (
              dragGhost.iconUrl ? (
                <img
                  src={dragGhost.iconUrl}
                  alt=""
                  draggable={false}
                  className="h-full w-full rounded-[14px] object-cover"
                />
              ) : (
                <span
                  className={`flex h-full w-full items-center justify-center rounded-[14px] font-display text-[17px] font-bold leading-none ${dragGhost.railClass}`}
                >
                  {dragGhost.initial}
                </span>
              )
            ) : (
              <span className="flex h-full w-full items-center justify-center rounded-[14px] bg-[#1E2130]">
                <Folder
                  className="h-5 w-5"
                  style={{ color: dragGhost.color, fill: dragGhost.color }}
                />
              </span>
            )}
          </div>,
          document.body
        )}
    </aside>
  );
};
