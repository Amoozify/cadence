import { DiscordServer } from '../types/voice';

export const MAX_SERVERS_PER_FOLDER = 4;
export const SERVER_RAIL_LAYOUT_STORAGE_KEY = 'voskchat_server_rail_layout_v1';
export const SERVER_RAIL_LAYOUT_CHANGED_EVENT = 'voskchat_server_rail_layout_changed';

export interface ServerFolderEntry {
  kind: 'folder';
  id: string;
  name?: string;
  color: string;
  serverIds: string[];
  isOpen: boolean;
}

export interface ServerItemEntry {
  kind: 'server';
  serverId: string;
}

export type ServerRailEntry = ServerItemEntry | ServerFolderEntry;

export const FOLDER_COLORS = [
  '#6B74FF', // Indigo (default)
  '#48E58B', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#38BDF8', // Sky
  '#A855F7', // Violet
] as const;

export function createFolderId(): string {
  return `fld-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function loadServerRailLayout(): ServerRailEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SERVER_RAIL_LAYOUT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: ServerRailEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      if (item.kind === 'server' && typeof item.serverId === 'string' && item.serverId) {
        result.push({ kind: 'server', serverId: item.serverId });
      } else if (
        item.kind === 'folder' &&
        typeof item.id === 'string' &&
        Array.isArray(item.serverIds)
      ) {
        const cleanIds = item.serverIds
          .filter((id: unknown): id is string => typeof id === 'string' && Boolean(id))
          .slice(0, MAX_SERVERS_PER_FOLDER);
        if (cleanIds.length > 0) {
          result.push({
            kind: 'folder',
            id: item.id,
            name: typeof item.name === 'string' ? item.name.trim().slice(0, 40) : undefined,
            color:
              typeof item.color === 'string' && item.color.startsWith('#')
                ? item.color
                : FOLDER_COLORS[0],
            serverIds: cleanIds,
            isOpen: Boolean(item.isOpen),
          });
        }
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function saveServerRailLayout(layout: ServerRailEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SERVER_RAIL_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
    window.dispatchEvent(new CustomEvent(SERVER_RAIL_LAYOUT_CHANGED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function reconcileServerRailLayout(
  layout: ServerRailEntry[],
  servers: DiscordServer[]
): ServerRailEntry[] {
  const validIds = new Set(servers.map((s) => s.id));
  const seen = new Set<string>();
  const next: ServerRailEntry[] = [];

  for (const entry of layout) {
    if (entry.kind === 'server') {
      if (validIds.has(entry.serverId) && !seen.has(entry.serverId)) {
        seen.add(entry.serverId);
        next.push({ kind: 'server', serverId: entry.serverId });
      }
    } else {
      const kept: string[] = [];
      for (const sid of entry.serverIds) {
        if (validIds.has(sid) && !seen.has(sid)) {
          if (kept.length < MAX_SERVERS_PER_FOLDER) {
            seen.add(sid);
            kept.push(sid);
          } else {
            // Overflow stays standalone on the rail
            seen.add(sid);
            next.push({ kind: 'server', serverId: sid });
          }
        }
      }
      if (kept.length >= 2) {
        next.push({
          ...entry,
          serverIds: kept,
        });
      } else if (kept.length === 1) {
        // Automatically dissolve single-server folder back to standalone server
        next.push({ kind: 'server', serverId: kept[0] });
      }
    }
  }

  for (const srv of servers) {
    if (!seen.has(srv.id)) {
      seen.add(srv.id);
      next.push({ kind: 'server', serverId: srv.id });
    }
  }

  return next;
}

export function findServerFolder(
  layout: ServerRailEntry[],
  serverId: string
): ServerFolderEntry | null {
  for (const entry of layout) {
    if (entry.kind === 'folder' && entry.serverIds.includes(serverId)) {
      return entry;
    }
  }
  return null;
}

function removeServerFromLayout(
  layout: ServerRailEntry[],
  serverId: string
): ServerRailEntry[] {
  const next: ServerRailEntry[] = [];
  for (const entry of layout) {
    if (entry.kind === 'server') {
      if (entry.serverId !== serverId) next.push(entry);
    } else {
      if (entry.serverIds.includes(serverId)) {
        const remaining = entry.serverIds.filter((id) => id !== serverId);
        if (remaining.length >= 2) {
          next.push({ ...entry, serverIds: remaining });
        } else if (remaining.length === 1) {
          next.push({ kind: 'server', serverId: remaining[0] });
        }
      } else {
        next.push(entry);
      }
    }
  }
  return next;
}

function getEntryKey(entry: ServerRailEntry): string {
  return entry.kind === 'server' ? entry.serverId : entry.id;
}

export function moveServerRelativeToEntry(
  layout: ServerRailEntry[],
  draggedServerId: string,
  targetEntryKey: string,
  position: 'before' | 'after'
): ServerRailEntry[] {
  if (draggedServerId === targetEntryKey) return layout;

  let resolvedTargetKey = targetEntryKey;
  const targetEntry = layout.find((entry) => getEntryKey(entry) === targetEntryKey);
  if (
    targetEntry &&
    targetEntry.kind === 'folder' &&
    targetEntry.serverIds.includes(draggedServerId)
  ) {
    const remaining = targetEntry.serverIds.filter((id) => id !== draggedServerId);
    if (remaining.length === 1) {
      resolvedTargetKey = remaining[0];
    }
  }

  const withoutDragged = removeServerFromLayout(layout, draggedServerId);
  const targetIdx = withoutDragged.findIndex(
    (entry) => getEntryKey(entry) === resolvedTargetKey
  );
  if (targetIdx < 0) {
    return layout;
  }

  const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
  return [
    ...withoutDragged.slice(0, insertIdx),
    { kind: 'server', serverId: draggedServerId },
    ...withoutDragged.slice(insertIdx),
  ];
}

export function moveFolderRelativeToEntry(
  layout: ServerRailEntry[],
  draggedFolderId: string,
  targetEntryKey: string,
  position: 'before' | 'after'
): ServerRailEntry[] {
  if (draggedFolderId === targetEntryKey) return layout;
  const folder = layout.find(
    (e): e is ServerFolderEntry => e.kind === 'folder' && e.id === draggedFolderId
  );
  if (!folder) return layout;

  const withoutDragged = layout.filter(
    (e) => !(e.kind === 'folder' && e.id === draggedFolderId)
  );
  const targetIdx = withoutDragged.findIndex(
    (e) => getEntryKey(e) === targetEntryKey
  );
  if (targetIdx < 0) return layout;

  const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
  return [
    ...withoutDragged.slice(0, insertIdx),
    folder,
    ...withoutDragged.slice(insertIdx),
  ];
}

export function mergeServersIntoFolder(
  layout: ServerRailEntry[],
  draggedServerId: string,
  targetServerId: string
): { layout: ServerRailEntry[]; folderId?: string; rejected?: 'folder_full' } {
  if (draggedServerId === targetServerId) return { layout };

  // Check if target is already inside a folder
  const existingTargetFolder = findServerFolder(layout, targetServerId);
  if (existingTargetFolder) {
    return addServerToFolder(layout, draggedServerId, existingTargetFolder.id, targetServerId, 'after');
  }

  // Create a brand new folder at the target server's position
  const withoutDragged = removeServerFromLayout(layout, draggedServerId);
  const targetIdx = withoutDragged.findIndex(
    (e) => e.kind === 'server' && e.serverId === targetServerId
  );
  if (targetIdx < 0) return { layout };

  const newFolderId = createFolderId();
  const newFolder: ServerFolderEntry = {
    kind: 'folder',
    id: newFolderId,
    color: FOLDER_COLORS[targetIdx % FOLDER_COLORS.length],
    serverIds: [targetServerId, draggedServerId],
    isOpen: false,
  };

  return {
    layout: [
      ...withoutDragged.slice(0, targetIdx),
      newFolder,
      ...withoutDragged.slice(targetIdx + 1),
    ],
    folderId: newFolderId,
  };
}

export function addServerToFolder(
  layout: ServerRailEntry[],
  draggedServerId: string,
  folderId: string,
  beforeOrAfterServerId?: string,
  position: 'before' | 'after' = 'after'
): { layout: ServerRailEntry[]; rejected?: 'folder_full' } {
  const folder = layout.find(
    (e): e is ServerFolderEntry => e.kind === 'folder' && e.id === folderId
  );
  if (!folder) return { layout };

  const alreadyInFolder = folder.serverIds.includes(draggedServerId);
  if (!alreadyInFolder && folder.serverIds.length >= MAX_SERVERS_PER_FOLDER) {
    return { layout, rejected: 'folder_full' };
  }

  if (alreadyInFolder && beforeOrAfterServerId === draggedServerId) {
    return { layout };
  }

  const next: ServerRailEntry[] = [];
  for (const entry of layout) {
    if (entry.kind === 'server') {
      if (entry.serverId !== draggedServerId) next.push(entry);
    } else if (entry.id === folderId) {
      const base = entry.serverIds.filter((id) => id !== draggedServerId);
      let insertIdx = base.length;
      if (beforeOrAfterServerId) {
        const idx = base.indexOf(beforeOrAfterServerId);
        if (idx >= 0) {
          insertIdx = position === 'before' ? idx : idx + 1;
        }
      }
      const nextIds = [
        ...base.slice(0, insertIdx),
        draggedServerId,
        ...base.slice(insertIdx),
      ].slice(0, MAX_SERVERS_PER_FOLDER);
      next.push({ ...entry, serverIds: nextIds });
    } else {
      if (entry.serverIds.includes(draggedServerId)) {
        const remaining = entry.serverIds.filter((id) => id !== draggedServerId);
        if (remaining.length >= 2) {
          next.push({ ...entry, serverIds: remaining });
        } else if (remaining.length === 1) {
          next.push({ kind: 'server', serverId: remaining[0] });
        }
      } else {
        next.push(entry);
      }
    }
  }

  return { layout: next };
}

export function toggleServerFolder(
  layout: ServerRailEntry[],
  folderId: string
): ServerRailEntry[] {
  return layout.map((entry) =>
    entry.kind === 'folder' && entry.id === folderId
      ? { ...entry, isOpen: !entry.isOpen }
      : entry
  );
}

export function updateServerFolderMeta(
  layout: ServerRailEntry[],
  folderId: string,
  patch: { name?: string; color?: string }
): ServerRailEntry[] {
  return layout.map((entry) =>
    entry.kind === 'folder' && entry.id === folderId
      ? {
          ...entry,
          ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 40) || undefined } : {}),
          ...(patch.color !== undefined ? { color: patch.color } : {}),
        }
      : entry
  );
}

export function ungroupServerFolder(
  layout: ServerRailEntry[],
  folderId: string
): ServerRailEntry[] {
  const next: ServerRailEntry[] = [];
  for (const entry of layout) {
    if (entry.kind === 'folder' && entry.id === folderId) {
      for (const sid of entry.serverIds) {
        next.push({ kind: 'server', serverId: sid });
      }
    } else {
      next.push(entry);
    }
  }
  return next;
}
