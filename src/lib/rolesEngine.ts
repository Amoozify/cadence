import type {
  ChannelPermissionRole,
  DiscordServer,
  PermissionOverwrite,
  RoleAssignmentHistoryEntry,
  RoleAuditAction,
  ServerAuditLogEntry,
  ServerCategory,
  ServerCustomRole,
  ServerRole,
  TextChannel,
  VoiceChannel,
} from '../types/voice';
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_EVERYONE_PERMISSIONS,
  DEFAULT_MODERATOR_PERMISSIONS,
  DEFAULT_VIP_PERMISSIONS,
  PERMISSION_BY_KEY,
  isValidPermissionKey,
} from './rolesPermissions.ts';

export const MAX_ROLES_PER_SERVER = 250;
export const MAX_AUDIT_LOGS_PACKED = 200;
export const MAX_ASSIGNMENT_HISTORY_PACKED = 200;

export const EVERYONE_ROLE_ID = 'role-everyone';
export const DEFAULT_ADMIN_ROLE_ID = 'role-admin';
export const DEFAULT_MOD_ROLE_ID = 'role-moderator';
export const DEFAULT_VIP_ROLE_ID = 'role-vip';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export interface RoleActorContext {
  uid: string;
  name?: string;
  isHubPrivileged?: boolean;
}

export interface EvaluatedChannelPermissions {
  isOwner: boolean;
  isAdministrator: boolean;
  highestRolePosition: number;
  highestRole: ServerCustomRole | null;
  assignedRoles: ServerCustomRole[];
  effective: Record<string, boolean>;
  /** Tracks the source of each permission decision for debugging & UI badges. */
  sources: Partial<
    Record<
      string,
      'owner' | 'administrator' | 'everyone' | 'role' | 'category_overwrite' | 'channel_role_overwrite' | 'channel_user_overwrite' | 'default_deny'
    >
  >;
}

export interface ChannelOverwriteDiff {
  targetType: 'role' | 'user';
  targetId: string;
  permission: string;
  categoryState: 'allow' | 'deny' | 'inherit';
  channelState: 'allow' | 'deny' | 'inherit';
}

export interface ChannelSyncStatus {
  hasCategory: boolean;
  categoryId?: string;
  categoryName?: string;
  isSynced: boolean;
  differences: ChannelOverwriteDiff[];
}

export interface RoleOperationError {
  code:
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'HIERARCHY_VIOLATION'
    | 'PRIVILEGE_ESCALATION'
    | 'PROTECTED_ROLE'
    | 'LAST_ADMIN'
    | 'NOT_FOUND'
    | 'VALIDATION'
    | 'CONFLICT'
    | 'LIMIT_EXCEEDED';
  message: string;
  statusCode: number;
}

export interface RoleOperationResult {
  ok: boolean;
  nextServer?: DiscordServer;
  auditLogs?: ServerAuditLogEntry[];
  createdRole?: ServerCustomRole;
  updatedRole?: ServerCustomRole;
  error?: RoleOperationError;
}

function makeRoleId(prefix = 'role'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeAuditId(): string {
  return `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeHexColor(raw: unknown, fallback = '#4B55F6'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeRoleIcon(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  // Allow short emoji/symbol or safe https URL (reject javascript:/data: HTML vectors)
  if (trimmed.startsWith('https://') && trimmed.length <= 400) {
    return trimmed;
  }
  if (trimmed.length <= 16 && !/[<>]/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function sanitizePermissionsList(raw: unknown): typeof ALL_PERMISSION_KEYS {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: typeof ALL_PERMISSION_KEYS = [];
  for (const item of raw) {
    if (typeof item === 'string' && isValidPermissionKey(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export function sanitizeOverwrites(raw: unknown): PermissionOverwrite[] {
  if (!Array.isArray(raw)) return [];
  const out: PermissionOverwrite[] = [];
  const seenTargets = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<PermissionOverwrite>;
    const targetType = rec.targetType === 'user' ? 'user' : rec.targetType === 'role' ? 'role' : null;
    const targetId = typeof rec.targetId === 'string' ? rec.targetId.trim() : '';
    if (!targetType || !targetId) continue;
    const targetKey = `${targetType}:${targetId}`;
    if (seenTargets.has(targetKey)) continue;
    seenTargets.add(targetKey);

    const permissions: PermissionOverwrite['permissions'] = {};
    if (rec.permissions && typeof rec.permissions === 'object') {
      for (const [k, v] of Object.entries(rec.permissions)) {
        if (isValidPermissionKey(k) && (v === 'allow' || v === 'deny')) {
          permissions[k] = v;
        }
      }
    }
    if (Object.keys(permissions).length === 0) continue;
    out.push({
      id:
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id.trim()
          : `ow-${targetType}-${targetId}`,
      targetType,
      targetId,
      permissions,
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
    });
  }
  return out;
}

export function createDefaultRolesForServer(
  serverId: string,
  nowIso = new Date().toISOString()
): ServerCustomRole[] {
  return [
    {
      id: EVERYONE_ROLE_ID,
      serverId,
      name: '@everyone',
      color: '#94A3B8',
      position: 0,
      isHoisted: false,
      isMentionable: false,
      isAssignable: false,
      isDefault: true,
      isEveryone: true,
      isSystem: true,
      permissions: [...DEFAULT_EVERYONE_PERMISSIONS],
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
    },
    {
      id: DEFAULT_VIP_ROLE_ID,
      serverId,
      name: 'VIP',
      color: '#F59E0B',
      icon: '⭐',
      position: 10,
      isHoisted: true,
      isMentionable: true,
      isAssignable: true,
      isDefault: false,
      isSystem: false,
      permissions: [...DEFAULT_VIP_PERMISSIONS],
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
    },
    {
      id: DEFAULT_MOD_ROLE_ID,
      serverId,
      name: 'Moderator',
      color: '#4B55F6',
      icon: '🛡️',
      position: 20,
      isHoisted: true,
      isMentionable: true,
      isAssignable: true,
      isDefault: false,
      isSystem: false,
      permissions: [...DEFAULT_MODERATOR_PERMISSIONS],
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
    },
    {
      id: DEFAULT_ADMIN_ROLE_ID,
      serverId,
      name: 'Admin',
      color: '#F43F5E',
      icon: '👑',
      position: 30,
      isHoisted: true,
      isMentionable: false,
      isAssignable: true,
      isDefault: false,
      isSystem: false,
      permissions: [...DEFAULT_ADMIN_PERMISSIONS],
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
    },
  ];
}

/**
 * Ensures a DiscordServer always has a normalized roles array (with @everyone at position 0)
 * and a userRoleIds map hydrated from legacy memberRoles when needed.
 */
export function ensureServerRoles(server: DiscordServer): {
  roles: ServerCustomRole[];
  userRoleIds: Record<string, string[]>;
} {
  const nowIso = new Date().toISOString();
  let roles: ServerCustomRole[];

  if (Array.isArray(server.roles) && server.roles.length > 0) {
    roles = server.roles.map((r) => ({
      ...r,
      serverId: r.serverId || server.id,
      color: sanitizeHexColor(r.color, '#94A3B8'),
      icon: sanitizeRoleIcon(r.icon),
      permissions: sanitizePermissionsList(r.permissions),
      position: r.isEveryone || r.id === EVERYONE_ROLE_ID ? 0 : Math.max(1, Number(r.position) || 1),
      isEveryone: Boolean(r.isEveryone || r.id === EVERYONE_ROLE_ID),
      isSystem: Boolean(r.isSystem || r.isEveryone || r.id === EVERYONE_ROLE_ID),
      isHoisted: Boolean(r.isHoisted),
      isMentionable: Boolean(r.isMentionable),
      isAssignable: r.isEveryone || r.id === EVERYONE_ROLE_ID ? false : r.isAssignable !== false,
      isDefault: r.isEveryone || r.id === EVERYONE_ROLE_ID ? true : Boolean(r.isDefault),
      createdAt: r.createdAt || nowIso,
      updatedAt: r.updatedAt || nowIso,
    }));
    if (!roles.some((r) => r.isEveryone || r.id === EVERYONE_ROLE_ID)) {
      roles.push({
        id: EVERYONE_ROLE_ID,
        serverId: server.id,
        name: '@everyone',
        color: '#94A3B8',
        position: 0,
        isHoisted: false,
        isMentionable: false,
        isAssignable: false,
        isDefault: true,
        isEveryone: true,
        isSystem: true,
        permissions: [...DEFAULT_EVERYONE_PERMISSIONS],
        createdAt: nowIso,
        updatedAt: nowIso,
        version: 1,
      });
    }
  } else {
    roles = createDefaultRolesForServer(server.id, nowIso);
  }

  roles.sort((a, b) => b.position - a.position || a.name.localeCompare(b.name));

  const validRoleIds = new Set(roles.map((r) => r.id));
  const userRoleIds: Record<string, string[]> = {};

  if (server.userRoleIds && typeof server.userRoleIds === 'object') {
    for (const [uid, rIds] of Object.entries(server.userRoleIds)) {
      if (!Array.isArray(rIds)) continue;
      const clean = Array.from(
        new Set(rIds.filter((id) => typeof id === 'string' && validRoleIds.has(id) && id !== EVERYONE_ROLE_ID))
      );
      if (clean.length > 0) {
        userRoleIds[uid] = clean;
      }
    }
  }

  // Merge legacy memberRoles if userRoleIds doesn't already cover them
  if (server.memberRoles && typeof server.memberRoles === 'object') {
    for (const [uid, legacyRole] of Object.entries(server.memberRoles)) {
      const current = new Set(userRoleIds[uid] ?? []);
      if (legacyRole === 'admin' && validRoleIds.has(DEFAULT_ADMIN_ROLE_ID)) {
        if (current.size === 0) current.add(DEFAULT_ADMIN_ROLE_ID);
      } else if (legacyRole === 'moderator' && validRoleIds.has(DEFAULT_MOD_ROLE_ID)) {
        if (current.size === 0) current.add(DEFAULT_MOD_ROLE_ID);
      } else if (legacyRole === 'vip' && validRoleIds.has(DEFAULT_VIP_ROLE_ID)) {
        if (current.size === 0) current.add(DEFAULT_VIP_ROLE_ID);
      }
      if (current.size > 0) {
        userRoleIds[uid] = Array.from(current);
      }
    }
  }

  return { roles, userRoleIds };
}

/**
 * Computes legacy memberRoles map from normalized roles + userRoleIds
 * so older components / RPCs remain backward compatible.
 */
export function deriveLegacyMemberRoles(
  roles: ServerCustomRole[],
  userRoleIds: Record<string, string[]>
): Record<string, ServerRole> {
  const byId = new Map(roles.map((r) => [r.id, r]));
  const result: Record<string, ServerRole> = {};

  for (const [uid, ids] of Object.entries(userRoleIds)) {
    const assigned = ids
      .map((id) => byId.get(id))
      .filter((r): r is ServerCustomRole => Boolean(r));
    if (assigned.some((r) => r.permissions.includes('administrator') || r.id === DEFAULT_ADMIN_ROLE_ID)) {
      result[uid] = 'admin';
    } else if (
      assigned.some(
        (r) =>
          r.id === DEFAULT_MOD_ROLE_ID ||
          r.permissions.includes('manage_roles') ||
          r.permissions.includes('kick_members') ||
          r.permissions.includes('ban_members') ||
          r.permissions.includes('manage_messages')
      )
    ) {
      result[uid] = 'moderator';
    } else if (assigned.some((r) => r.id === DEFAULT_VIP_ROLE_ID || r.permissions.includes('priority_speaker'))) {
      result[uid] = 'vip';
    }
  }

  return result;
}

export function getRolesSortedDesc(server: DiscordServer | null | undefined): ServerCustomRole[] {
  if (!server) return [];
  const { roles } = ensureServerRoles(server);
  return roles.slice().sort((a, b) => b.position - a.position || a.name.localeCompare(b.name));
}

export function getMemberRoleIds(server: DiscordServer | null | undefined, uid: string): string[] {
  if (!server || !uid) return [];
  const { userRoleIds } = ensureServerRoles(server);
  return userRoleIds[uid] ?? [];
}

export function getMemberRoles(server: DiscordServer | null | undefined, uid: string): ServerCustomRole[] {
  if (!server || !uid) return [];
  const { roles, userRoleIds } = ensureServerRoles(server);
  const idSet = new Set(userRoleIds[uid] ?? []);
  return roles
    .filter((r) => idSet.has(r.id))
    .sort((a, b) => b.position - a.position || a.name.localeCompare(b.name));
}

export function getEveryoneRole(server: DiscordServer): ServerCustomRole {
  const { roles } = ensureServerRoles(server);
  return roles.find((r) => r.isEveryone || r.id === EVERYONE_ROLE_ID) ?? roles[roles.length - 1];
}

export function getMemberHighestRole(
  server: DiscordServer | null | undefined,
  uid: string
): ServerCustomRole | null {
  const assigned = getMemberRoles(server, uid);
  return assigned.length > 0 ? assigned[0] : null;
}

export function getMemberHighestHoistedRole(
  server: DiscordServer | null | undefined,
  uid: string
): ServerCustomRole | null {
  const assigned = getMemberRoles(server, uid);
  return assigned.find((r) => r.isHoisted && !r.isEveryone) ?? null;
}

export function getMemberHighestRolePosition(
  server: DiscordServer | null | undefined,
  uid: string,
  isHubPrivileged = false
): number {
  if (!server || !uid) return 0;
  if (isHubPrivileged || server.ownerId === uid) {
    return Number.POSITIVE_INFINITY;
  }
  const highest = getMemberHighestRole(server, uid);
  return highest ? highest.position : 0;
}

export function getRoleMemberCount(
  server: DiscordServer,
  roleId: string,
  allMemberIds?: string[]
): number {
  const { roles, userRoleIds } = ensureServerRoles(server);
  const role = roles.find((r) => r.id === roleId);
  if (!role) return 0;
  if (role.isEveryone) {
    const ids = new Set(allMemberIds ?? server.memberIds);
    if (server.ownerId) ids.add(server.ownerId);
    return ids.size;
  }
  let count = 0;
  const knownMembers = allMemberIds ? new Set(allMemberIds) : null;
  for (const [uid, rIds] of Object.entries(userRoleIds)) {
    if (knownMembers && !knownMembers.has(uid) && uid !== server.ownerId) continue;
    if (rIds.includes(roleId)) count += 1;
  }
  return count;
}

/**
 * Resolves legacy allowedWriteRoles / allowedSpeakRoles into effective permission check
 * if no granular overwrites are present on the channel.
 */
function legacyChannelAllowsUser(
  server: DiscordServer,
  uid: string,
  allowedRoles: ChannelPermissionRole[] | undefined,
  isHubPrivileged: boolean
): boolean | null {
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0 || allowedRoles.length >= 5) {
    return null;
  }
  if (isHubPrivileged || server.ownerId === uid) return true;
  const legacyRole = server.memberRoles?.[uid];
  if (legacyRole && allowedRoles.includes(legacyRole)) return true;
  if (!legacyRole && allowedRoles.includes('member')) return true;
  return false;
}

/**
 * Applies a single set of overwrites to the current effective permission map.
 * Discord precedence inside role overwrites:
 * - @everyone overwrite applies first.
 * - Combined custom role overwrites: DENY removes, then ALLOW grants (ALLOW beats DENY across roles).
 * - User overwrite applies last (explicit DENY or ALLOW always wins).
 */
function applyOverwritesLayer(
  effective: Record<string, boolean>,
  sources: EvaluatedChannelPermissions['sources'],
  overwrites: PermissionOverwrite[] | undefined,
  everyoneRoleId: string,
  assignedRoleIds: Set<string>,
  uid: string,
  layerTag: 'category_overwrite' | 'channel_role_overwrite'
): void {
  if (!Array.isArray(overwrites) || overwrites.length === 0) return;

  // 1. @everyone overwrite
  const everyoneOw = overwrites.find(
    (ow) => ow.targetType === 'role' && ow.targetId === everyoneRoleId
  );
  if (everyoneOw) {
    for (const [perm, state] of Object.entries(everyoneOw.permissions)) {
      if (state === 'deny') {
        effective[perm] = false;
        sources[perm] = layerTag;
      } else if (state === 'allow') {
        effective[perm] = true;
        sources[perm] = layerTag;
      }
    }
  }

  // 2. Role overwrites (aggregate deny first, then allow — Discord behavior)
  const roleDenies = new Set<string>();
  const roleAllows = new Set<string>();
  for (const ow of overwrites) {
    if (ow.targetType !== 'role' || ow.targetId === everyoneRoleId) continue;
    if (!assignedRoleIds.has(ow.targetId)) continue;
    for (const [perm, state] of Object.entries(ow.permissions)) {
      if (state === 'deny') roleDenies.add(perm);
      else if (state === 'allow') roleAllows.add(perm);
    }
  }
  for (const perm of roleDenies) {
    effective[perm] = false;
    sources[perm] = layerTag;
  }
  for (const perm of roleAllows) {
    effective[perm] = true;
    sources[perm] = layerTag;
  }

  // 3. Explicit user overwrite (takes highest precedence over role overwrites)
  const userOw = overwrites.find((ow) => ow.targetType === 'user' && ow.targetId === uid);
  if (userOw) {
    for (const [perm, state] of Object.entries(userOw.permissions)) {
      if (state === 'deny') {
        effective[perm] = false;
        sources[perm] = 'channel_user_overwrite';
      } else if (state === 'allow') {
        effective[perm] = true;
        sources[perm] = 'channel_user_overwrite';
      }
    }
  }
}

/**
 * Centralized Discord-like permission evaluation engine.
 * Resolution order:
 * 1. Server Owner (or Hub Owner/Manager) -> ALL ALLOW
 * 2. Administrator role permission -> ALL ALLOW (bypasses channel overwrites)
 * 3. Start with @everyone base permissions
 * 4. Combine (union) permissions from all assigned roles
 * 5. Apply parent category overwrites (when synced / present)
 * 6. Apply channel-specific role overwrites (@everyone -> roles: ALLOW overrides DENY)
 * 7. Apply channel-specific user overwrites (explicit DENY/ALLOW wins)
 * 8. Missing permissions always default to DENY
 */
export function evaluateMemberPermissions(
  server: DiscordServer | null | undefined,
  uid: string,
  options: {
    channel?: TextChannel | VoiceChannel | null;
    channelKind?: 'text' | 'voice';
    category?: ServerCategory | null;
    isHubPrivileged?: boolean;
  } = {}
): EvaluatedChannelPermissions {
  const effective: Record<string, boolean> = {};
  const sources: EvaluatedChannelPermissions['sources'] = {};

  for (const key of ALL_PERMISSION_KEYS) {
    effective[key] = false;
    sources[key] = 'default_deny';
  }

  if (!server || !uid) {
    return {
      isOwner: false,
      isAdministrator: false,
      highestRolePosition: 0,
      highestRole: null,
      assignedRoles: [],
      effective,
      sources,
    };
  }

  const isOwner = Boolean(options.isHubPrivileged || server.ownerId === uid);
  const { roles, userRoleIds } = ensureServerRoles(server);
  const assignedIdSet = new Set(userRoleIds[uid] ?? []);
  const assignedRoles = roles
    .filter((r) => assignedIdSet.has(r.id))
    .sort((a, b) => b.position - a.position);
  const highestRole = assignedRoles[0] ?? null;
  const highestRolePosition = isOwner
    ? Number.POSITIVE_INFINITY
    : highestRole?.position ?? 0;

  // 1. Server Owner -> full access
  if (isOwner) {
    for (const key of ALL_PERMISSION_KEYS) {
      effective[key] = true;
      sources[key] = 'owner';
    }
    return {
      isOwner: true,
      isAdministrator: true,
      highestRolePosition,
      highestRole,
      assignedRoles,
      effective,
      sources,
    };
  }

  // 2. Administrator -> full normal server access & bypasses channel overwrites
  const everyoneRole = roles.find((r) => r.isEveryone || r.id === EVERYONE_ROLE_ID);
  const hasAdmin =
    Boolean(everyoneRole?.permissions.includes('administrator')) ||
    assignedRoles.some((r) => r.permissions.includes('administrator'));

  if (hasAdmin) {
    for (const key of ALL_PERMISSION_KEYS) {
      effective[key] = true;
      sources[key] = 'administrator';
    }
    return {
      isOwner: false,
      isAdministrator: true,
      highestRolePosition,
      highestRole,
      assignedRoles,
      effective,
      sources,
    };
  }

  // 3. Start with @everyone permissions
  if (everyoneRole) {
    for (const perm of everyoneRole.permissions) {
      if (isValidPermissionKey(perm)) {
        effective[perm] = true;
        sources[perm] = 'everyone';
      }
    }
  }

  // 4. Combine permissions from all assigned roles
  for (const role of assignedRoles) {
    for (const perm of role.permissions) {
      if (isValidPermissionKey(perm)) {
        effective[perm] = true;
        sources[perm] = 'role';
      }
    }
  }

  // 5. Apply category overwrites when channel belongs to a category
  const channel = options.channel ?? null;
  const category =
    options.category ??
    (channel?.categoryId
      ? server.categories?.find((c) => c.id === channel.categoryId) ?? null
      : null);

  const everyoneRoleId = everyoneRole?.id ?? EVERYONE_ROLE_ID;

  if (category?.permissionOverwrites?.length && channel?.syncWithCategory !== false) {
    applyOverwritesLayer(
      effective,
      sources,
      category.permissionOverwrites,
      everyoneRoleId,
      assignedIdSet,
      uid,
      'category_overwrite'
    );
  }

  // 6 & 7. Apply channel-specific role + user overwrites
  if (channel?.permissionOverwrites?.length) {
    applyOverwritesLayer(
      effective,
      sources,
      channel.permissionOverwrites,
      everyoneRoleId,
      assignedIdSet,
      uid,
      'channel_role_overwrite'
    );
  } else if (channel) {
    // Backward compatibility with legacy allowedWriteRoles / allowedSpeakRoles
    if (options.channelKind === 'text' || 'allowedWriteRoles' in channel) {
      const legacy = legacyChannelAllowsUser(
        server,
        uid,
        (channel as TextChannel).allowedWriteRoles,
        false
      );
      if (legacy === false) {
        effective.send_messages = false;
        sources.send_messages = 'channel_role_overwrite';
      } else if (legacy === true) {
        effective.send_messages = true;
        sources.send_messages = 'channel_role_overwrite';
      }
    }
    if (options.channelKind === 'voice' || 'allowedSpeakRoles' in channel) {
      const legacy = legacyChannelAllowsUser(
        server,
        uid,
        (channel as VoiceChannel).allowedSpeakRoles,
        false
      );
      if (legacy === false) {
        effective.speak = false;
        sources.speak = 'channel_role_overwrite';
      } else if (legacy === true) {
        effective.speak = true;
        sources.speak = 'channel_role_overwrite';
      }
    }
  }

  return {
    isOwner: false,
    isAdministrator: false,
    highestRolePosition,
    highestRole,
    assignedRoles,
    effective,
    sources,
  };
}

export function hasPermission(
  server: DiscordServer | null | undefined,
  uid: string,
  permission: string,
  options: {
    channel?: TextChannel | VoiceChannel | null;
    channelKind?: 'text' | 'voice';
    category?: ServerCategory | null;
    isHubPrivileged?: boolean;
  } = {}
): boolean {
  const evaluated = evaluateMemberPermissions(server, uid, options);
  return Boolean(evaluated.effective[permission]);
}

export function canActorManageAnyRole(
  server: DiscordServer | null | undefined,
  uid: string,
  isHubPrivileged = false
): boolean {
  if (!server || !uid) return false;
  if (isHubPrivileged || server.ownerId === uid) return true;
  const ev = evaluateMemberPermissions(server, uid, { isHubPrivileged });
  return Boolean(
    ev.isOwner ||
      ev.isAdministrator ||
      ev.effective.manage_roles ||
      ev.effective.manage_permissions
  );
}

export function canActorManageSpecificRole(
  server: DiscordServer,
  actorUid: string,
  targetRole: ServerCustomRole,
  isHubPrivileged = false
): boolean {
  if (isHubPrivileged || server.ownerId === actorUid) return true;
  const ev = evaluateMemberPermissions(server, actorUid, { isHubPrivileged });
  if (!ev.isAdministrator && !ev.effective.manage_roles && !ev.effective.manage_permissions) {
    return false;
  }
  if (targetRole.isEveryone) return false;
  return ev.highestRolePosition > targetRole.position;
}

export function canActorAssignSpecificRole(
  server: DiscordServer,
  actorUid: string,
  targetRole: ServerCustomRole,
  mode: 'assign' | 'remove' = 'assign',
  isHubPrivileged = false
): boolean {
  if (targetRole.isEveryone) return false;
  if (isHubPrivileged || server.ownerId === actorUid) return true;
  const ev = evaluateMemberPermissions(server, actorUid, { isHubPrivileged });
  const hasPerm =
    ev.isAdministrator ||
    ev.effective.manage_roles ||
    (mode === 'assign' ? ev.effective.assign_roles : ev.effective.remove_roles);
  if (!hasPerm) return false;
  if (mode === 'assign' && !targetRole.isAssignable) return false;
  return ev.highestRolePosition > targetRole.position;
}

export function canActorManageMember(
  server: DiscordServer,
  actorUid: string,
  targetUid: string,
  isHubPrivileged = false
): boolean {
  if (!actorUid || !targetUid) return false;
  if (targetUid === server.ownerId) return false;
  if (isHubPrivileged) return true;
  if (actorUid === server.ownerId) return targetUid !== actorUid;
  if (actorUid === targetUid) return false;

  const actorPos = getMemberHighestRolePosition(server, actorUid, false);
  const targetPos = getMemberHighestRolePosition(server, targetUid, false);
  return actorPos > targetPos;
}

/**
 * Checks whether a channel's permission overwrites match its parent category.
 */
export function checkChannelSyncStatus(
  server: DiscordServer,
  channel: TextChannel | VoiceChannel
): ChannelSyncStatus {
  if (!channel.categoryId) {
    return {
      hasCategory: false,
      isSynced: false,
      differences: [],
    };
  }
  const category = server.categories?.find((c) => c.id === channel.categoryId);
  if (!category) {
    return {
      hasCategory: false,
      isSynced: false,
      differences: [],
    };
  }

  const catMap = new Map<string, Partial<Record<string, 'allow' | 'deny'>>>();
  for (const ow of sanitizeOverwrites(category.permissionOverwrites)) {
    catMap.set(`${ow.targetType}:${ow.targetId}`, ow.permissions as Partial<Record<string, 'allow' | 'deny'>>);
  }
  const chMap = new Map<string, Partial<Record<string, 'allow' | 'deny'>>>();
  for (const ow of sanitizeOverwrites(channel.permissionOverwrites)) {
    chMap.set(`${ow.targetType}:${ow.targetId}`, ow.permissions as Partial<Record<string, 'allow' | 'deny'>>);
  }

  const allTargets = new Set([...catMap.keys(), ...chMap.keys()]);
  const differences: ChannelOverwriteDiff[] = [];

  for (const targetKey of allTargets) {
    const [targetType, targetId] = targetKey.split(':') as ['role' | 'user', string];
    const cPerms = catMap.get(targetKey) ?? {};
    const chPerms = chMap.get(targetKey) ?? {};
    const allPerms = new Set([...Object.keys(cPerms), ...Object.keys(chPerms)]);
    for (const perm of allPerms) {
      const catState = cPerms[perm] ?? 'inherit';
      const chState = chPerms[perm] ?? 'inherit';
      if (catState !== chState) {
        differences.push({
          targetType,
          targetId,
          permission: perm,
          categoryState: catState,
          channelState: chState,
        });
      }
    }
  }

  return {
    hasCategory: true,
    categoryId: category.id,
    categoryName: category.name,
    isSynced: differences.length === 0,
    differences,
  };
}

function appendAudit(
  logs: ServerAuditLogEntry[],
  serverId: string,
  actor: RoleActorContext,
  action: RoleAuditAction,
  details: {
    targetId?: string;
    targetName?: string;
    previousValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    reason?: string;
  }
): { entry: ServerAuditLogEntry; nextLogs: ServerAuditLogEntry[] } {
  const nowMs = Date.now();
  const entry: ServerAuditLogEntry = {
    id: makeAuditId(),
    serverId,
    actorId: actor.uid,
    actorName: actor.name,
    targetId: details.targetId,
    targetName: details.targetName,
    action,
    previousValues: details.previousValues ?? null,
    newValues: details.newValues ?? null,
    reason: details.reason,
    timestamp: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
  };
  return {
    entry,
    nextLogs: [entry, ...logs].slice(0, MAX_AUDIT_LOGS_PACKED),
  };
}

function appendAssignmentHistory(
  history: RoleAssignmentHistoryEntry[],
  serverId: string,
  actor: RoleActorContext,
  userId: string,
  role: ServerCustomRole,
  action: 'assigned' | 'removed'
): RoleAssignmentHistoryEntry[] {
  const nowMs = Date.now();
  const entry: RoleAssignmentHistoryEntry = {
    id: `rh-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    serverId,
    userId,
    roleId: role.id,
    roleName: role.name,
    action,
    actorId: actor.uid,
    actorName: actor.name,
    createdAtMs: nowMs,
    timestamp: new Date(nowMs).toISOString(),
  };
  return [entry, ...history].slice(0, MAX_ASSIGNMENT_HISTORY_PACKED);
}

function countMembersWithAdminRole(
  roles: ServerCustomRole[],
  userRoleIds: Record<string, string[]>,
  serverOwnerId: string
): number {
  const adminRoleIds = new Set(
    roles.filter((r) => r.permissions.includes('administrator')).map((r) => r.id)
  );
  if (adminRoleIds.size === 0) return 0;
  let count = 0;
  for (const [uid, rIds] of Object.entries(userRoleIds)) {
    if (uid === serverOwnerId) continue;
    if (rIds.some((id) => adminRoleIds.has(id))) count += 1;
  }
  return count;
}

function finalizeServer(
  server: DiscordServer,
  roles: ServerCustomRole[],
  userRoleIds: Record<string, string[]>,
  auditLogs: ServerAuditLogEntry[],
  history: RoleAssignmentHistoryEntry[],
  overrides: Partial<DiscordServer> = {}
): DiscordServer {
  const sortedRoles = roles
    .slice()
    .sort((a, b) => b.position - a.position || a.name.localeCompare(b.name));
  return {
    ...server,
    ...overrides,
    roles: sortedRoles,
    userRoleIds,
    memberRoles: deriveLegacyMemberRoles(sortedRoles, userRoleIds),
    auditLogs,
    roleAssignmentHistory: history,
    rolesVersion: (server.rolesVersion ?? 1) + 1,
  };
}

export type RoleOperation =
  | {
      type: 'create_role';
      expectedVersion?: number;
      payload: {
        name: string;
        color?: string;
        icon?: string;
        isHoisted?: boolean;
        isMentionable?: boolean;
        isAssignable?: boolean;
        isDefault?: boolean;
        permissions?: string[];
      };
    }
  | {
      type: 'update_role';
      expectedVersion?: number;
      roleId: string;
      payload: {
        name?: string;
        color?: string;
        icon?: string | null;
        isHoisted?: boolean;
        isMentionable?: boolean;
        isAssignable?: boolean;
        isDefault?: boolean;
        permissions?: string[];
      };
    }
  | {
      type: 'delete_role';
      expectedVersion?: number;
      roleId: string;
    }
  | {
      type: 'duplicate_role';
      expectedVersion?: number;
      roleId: string;
    }
  | {
      type: 'reorder_roles';
      expectedVersion?: number;
      /** Ordered list of non-@everyone role IDs from HIGHEST priority to LOWEST priority. */
      orderedRoleIds: string[];
    }
  | {
      type: 'assign_role';
      expectedVersion?: number;
      userId: string;
      roleId: string;
      targetName?: string;
    }
  | {
      type: 'remove_role';
      expectedVersion?: number;
      userId: string;
      roleId: string;
      targetName?: string;
    }
  | {
      type: 'bulk_update_roles';
      expectedVersion?: number;
      userIds: string[];
      roleId: string;
      action: 'assign' | 'remove';
    }
  | {
      type: 'set_channel_overwrites';
      expectedVersion?: number;
      channelId: string;
      channelKind: 'text' | 'voice';
      overwrites: PermissionOverwrite[];
      syncWithCategory?: boolean;
    }
  | {
      type: 'set_category_overwrites';
      expectedVersion?: number;
      categoryId: string;
      overwrites: PermissionOverwrite[];
    }
  | {
      type: 'sync_channel_permissions';
      expectedVersion?: number;
      channelId: string;
      channelKind: 'text' | 'voice';
    }
  | {
      type: 'reset_channel_permissions';
      expectedVersion?: number;
      channelId: string;
      channelKind: 'text' | 'voice';
    }
  | {
      type: 'moderate_member';
      expectedVersion?: number;
      targetUid: string;
      targetName?: string;
      action: 'kick' | 'ban' | 'unban' | 'timeout' | 'clear_timeout';
      timeoutMinutes?: number;
      reason?: string;
    };

/**
 * Atomic, strictly-validated pure state transition engine for all Role & Permission operations.
 * Used identically by the Express backend API and unit tests to guarantee parity and security.
 */
export function applyRoleOperation(
  server: DiscordServer,
  actor: RoleActorContext,
  operation: RoleOperation
): RoleOperationResult {
  if (!actor?.uid) {
    return {
      ok: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication is required.',
        statusCode: 401,
      },
    };
  }

  // Optimistic concurrency guard to prevent race conditions during concurrent updates
  if (
    operation.expectedVersion !== undefined &&
    operation.expectedVersion !== (server.rolesVersion ?? 1)
  ) {
    return {
      ok: false,
      error: {
        code: 'CONFLICT',
        message: 'Roles were updated by another administrator. Please refresh and try again.',
        statusCode: 409,
      },
    };
  }

  const { roles: baseRoles, userRoleIds: baseUserRoleIds } = ensureServerRoles(server);
  const roles = baseRoles.map((r) => ({ ...r, permissions: [...r.permissions] }));
  const userRoleIds: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(baseUserRoleIds)) {
    userRoleIds[k] = [...v];
  }
  let auditLogs: ServerAuditLogEntry[] = [...(server.auditLogs ?? [])];
  let history: RoleAssignmentHistoryEntry[] = [...(server.roleAssignmentHistory ?? [])];

  const actorEval = evaluateMemberPermissions(server, actor.uid, {
    isHubPrivileged: actor.isHubPrivileged,
  });
  const isOwner = actorEval.isOwner;
  const isAdmin = actorEval.isAdministrator;
  const actorCanManageRoles =
    isOwner || isAdmin || actorEval.effective.manage_roles || actorEval.effective.manage_permissions;
  const actorCanManageChannels =
    isOwner || isAdmin || actorEval.effective.manage_channels || actorEval.effective.manage_permissions;

  const newEntries: ServerAuditLogEntry[] = [];
  const log = (
    action: RoleAuditAction,
    details: {
      targetId?: string;
      targetName?: string;
      previousValues?: Record<string, unknown> | null;
      newValues?: Record<string, unknown> | null;
      reason?: string;
    }
  ) => {
    const res = appendAudit(auditLogs, server.id, actor, action, details);
    auditLogs = res.nextLogs;
    newEntries.push(res.entry);
  };

  const nowIso = new Date().toISOString();

  // Helper: prevent non-owner/non-admin from granting permissions they don't possess
  const checkPermissionEscalation = (nextPerms: string[], currentPerms: string[] = []): RoleOperationError | null => {
    if (isOwner || isAdmin) return null;
    const prevSet = new Set(currentPerms);
    for (const perm of nextPerms) {
      if (perm === 'administrator') {
        return {
          code: 'PRIVILEGE_ESCALATION',
          message: 'Only the Server Owner or an Administrator can grant the Administrator permission.',
          statusCode: 403,
        };
      }
      if (!prevSet.has(perm) && !actorEval.effective[perm]) {
        const label = PERMISSION_BY_KEY[perm as keyof typeof PERMISSION_BY_KEY]?.label ?? perm;
        return {
          code: 'PRIVILEGE_ESCALATION',
          message: `You cannot grant "${label}" because you do not hold that permission yourself.`,
          statusCode: 403,
        };
      }
    }
    return null;
  };

  switch (operation.type) {
    case 'create_role': {
      if (!actorCanManageRoles) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Roles permission.',
            statusCode: 403,
          },
        };
      }
      if (roles.length >= MAX_ROLES_PER_SERVER) {
        return {
          ok: false,
          error: {
            code: 'LIMIT_EXCEEDED',
            message: `Maximum limit of ${MAX_ROLES_PER_SERVER} roles reached.`,
            statusCode: 400,
          },
        };
      }
      const name = String(operation.payload.name ?? '').trim().slice(0, 40);
      if (name.length < 1) {
        return {
          ok: false,
          error: {
            code: 'VALIDATION',
            message: 'Role name is required.',
            statusCode: 400,
          },
        };
      }
      const perms = sanitizePermissionsList(operation.payload.permissions ?? []);
      const escalationErr = checkPermissionEscalation(perms, []);
      if (escalationErr) return { ok: false, error: escalationErr };

      const nonEveryone = roles.filter((r) => !r.isEveryone);
      const maxPos = nonEveryone.reduce((m, r) => Math.max(m, r.position), 0);
      const newPosition = isOwner
        ? maxPos + 10
        : Math.max(1, Math.min(maxPos + 1, Math.floor(actorEval.highestRolePosition) - 1));

      if (!isOwner && newPosition >= actorEval.highestRolePosition) {
        return {
          ok: false,
          error: {
            code: 'HIERARCHY_VIOLATION',
            message: 'Cannot create a role at or above your highest role position.',
            statusCode: 403,
          },
        };
      }

      const created: ServerCustomRole = {
        id: makeRoleId('role'),
        serverId: server.id,
        name,
        color: sanitizeHexColor(operation.payload.color, '#4B55F6'),
        icon: sanitizeRoleIcon(operation.payload.icon),
        position: newPosition,
        isHoisted: Boolean(operation.payload.isHoisted),
        isMentionable: Boolean(operation.payload.isMentionable),
        isAssignable: operation.payload.isAssignable !== false,
        isDefault: Boolean(operation.payload.isDefault),
        isEveryone: false,
        isSystem: false,
        permissions: perms,
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: actor.uid,
        version: 1,
      };
      roles.push(created);

      log('role_created', {
        targetId: created.id,
        targetName: created.name,
        newValues: {
          name: created.name,
          color: created.color,
          position: created.position,
          isHoisted: created.isHoisted,
          permissionsCount: created.permissions.length,
        },
      });
      if (created.permissions.includes('administrator')) {
        log('administrator_granted', {
          targetId: created.id,
          targetName: created.name,
          newValues: { administrator: true },
        });
      }

      return {
        ok: true,
        createdRole: created,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'update_role': {
      if (!actorCanManageRoles) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Roles permission.',
            statusCode: 403,
          },
        };
      }
      const idx = roles.findIndex((r) => r.id === operation.roleId);
      if (idx === -1) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Role not found.', statusCode: 404 },
        };
      }
      const target = roles[idx];

      // Only Owner / Admin can modify @everyone permissions; nobody can rename/delete @everyone
      if (target.isEveryone) {
        if (!isOwner && !isAdmin) {
          return {
            ok: false,
            error: {
              code: 'PROTECTED_ROLE',
              message: 'Only the Server Owner or an Administrator can modify @everyone permissions.',
              statusCode: 403,
            },
          };
        }
      } else if (!isOwner && actorEval.highestRolePosition <= target.position) {
        return {
          ok: false,
          error: {
            code: 'HIERARCHY_VIOLATION',
            message: 'You cannot edit a role ranked equal to or higher than your highest role.',
            statusCode: 403,
          },
        };
      }

      const prevSnapshot = {
        name: target.name,
        color: target.color,
        icon: target.icon ?? null,
        isHoisted: target.isHoisted,
        isMentionable: target.isMentionable,
        isAssignable: target.isAssignable,
        isDefault: target.isDefault,
        permissions: [...target.permissions],
      };

      let nextPerms = [...target.permissions];
      if (operation.payload.permissions !== undefined) {
        nextPerms = sanitizePermissionsList(operation.payload.permissions);
        // Prevent non-admin role escalation
        const escErr = checkPermissionEscalation(nextPerms, target.permissions);
        if (escErr) return { ok: false, error: escErr };

        // Never allow @everyone to receive Administrator permission
        if (target.isEveryone && nextPerms.includes('administrator')) {
          return {
            ok: false,
            error: {
              code: 'PROTECTED_ROLE',
              message: 'The @everyone role cannot be granted Administrator permission.',
              statusCode: 400,
            },
          };
        }

        // Prevent removing administrator from the last admin role when non-owner depends on it
        const hadAdmin = target.permissions.includes('administrator');
        const hasAdminNext = nextPerms.includes('administrator');
        if (hadAdmin && !hasAdminNext && !isOwner) {
          const otherAdminRoles = roles.filter(
            (r) => r.id !== target.id && r.permissions.includes('administrator')
          );
          if (otherAdminRoles.length === 0) {
            return {
              ok: false,
              error: {
                code: 'LAST_ADMIN',
                message: 'Cannot revoke Administrator from the last Administrator role.',
                statusCode: 400,
              },
            };
          }
          const adminMembers = countMembersWithAdminRole(roles, userRoleIds, server.ownerId);
          if (adminMembers <= 1 && (userRoleIds[actor.uid]?.includes(target.id) ?? false)) {
            return {
              ok: false,
              error: {
                code: 'LAST_ADMIN',
                message: 'Cannot remove Administrator permission from yourself as the last administrator.',
                statusCode: 400,
              },
            };
          }
        }
      }

      const nextName = target.isEveryone
        ? '@everyone'
        : operation.payload.name !== undefined
        ? String(operation.payload.name).trim().slice(0, 40)
        : target.name;
      if (!nextName) {
        return {
          ok: false,
          error: { code: 'VALIDATION', message: 'Role name cannot be empty.', statusCode: 400 },
        };
      }

      const updated: ServerCustomRole = {
        ...target,
        name: nextName,
        color:
          operation.payload.color !== undefined
            ? sanitizeHexColor(operation.payload.color, target.color)
            : target.color,
        icon:
          operation.payload.icon === null
            ? undefined
            : operation.payload.icon !== undefined
            ? sanitizeRoleIcon(operation.payload.icon)
            : target.icon,
        isHoisted: target.isEveryone
          ? false
          : operation.payload.isHoisted !== undefined
          ? Boolean(operation.payload.isHoisted)
          : target.isHoisted,
        isMentionable: target.isEveryone
          ? false
          : operation.payload.isMentionable !== undefined
          ? Boolean(operation.payload.isMentionable)
          : target.isMentionable,
        isAssignable: target.isEveryone
          ? false
          : operation.payload.isAssignable !== undefined
          ? Boolean(operation.payload.isAssignable)
          : target.isAssignable,
        isDefault: target.isEveryone
          ? true
          : operation.payload.isDefault !== undefined
          ? Boolean(operation.payload.isDefault)
          : target.isDefault,
        permissions: nextPerms,
        updatedAt: nowIso,
        version: (target.version ?? 1) + 1,
      };
      roles[idx] = updated;

      const addedPerms = nextPerms.filter((p) => !prevSnapshot.permissions.includes(p));
      const removedPerms = prevSnapshot.permissions.filter((p) => !nextPerms.includes(p));

      if (addedPerms.length > 0 || removedPerms.length > 0) {
        log('role_permissions_changed', {
          targetId: updated.id,
          targetName: updated.name,
          previousValues: { removed: removedPerms },
          newValues: { added: addedPerms },
        });
        if (addedPerms.includes('administrator')) {
          log('administrator_granted', {
            targetId: updated.id,
            targetName: updated.name,
            previousValues: { administrator: false },
            newValues: { administrator: true },
          });
        }
        if (removedPerms.includes('administrator')) {
          log('administrator_revoked', {
            targetId: updated.id,
            targetName: updated.name,
            previousValues: { administrator: true },
            newValues: { administrator: false },
          });
        }
      }

      const displayChanged =
        prevSnapshot.name !== updated.name ||
        prevSnapshot.color !== updated.color ||
        prevSnapshot.icon !== (updated.icon ?? null) ||
        prevSnapshot.isHoisted !== updated.isHoisted ||
        prevSnapshot.isMentionable !== updated.isMentionable ||
        prevSnapshot.isAssignable !== updated.isAssignable ||
        prevSnapshot.isDefault !== updated.isDefault;

      if (displayChanged || (addedPerms.length === 0 && removedPerms.length === 0)) {
        log('role_updated', {
          targetId: updated.id,
          targetName: updated.name,
          previousValues: {
            name: prevSnapshot.name,
            color: prevSnapshot.color,
            icon: prevSnapshot.icon,
            isHoisted: prevSnapshot.isHoisted,
            isMentionable: prevSnapshot.isMentionable,
            isAssignable: prevSnapshot.isAssignable,
            isDefault: prevSnapshot.isDefault,
          },
          newValues: {
            name: updated.name,
            color: updated.color,
            icon: updated.icon ?? null,
            isHoisted: updated.isHoisted,
            isMentionable: updated.isMentionable,
            isAssignable: updated.isAssignable,
            isDefault: updated.isDefault,
          },
        });
      }

      return {
        ok: true,
        updatedRole: updated,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'delete_role': {
      if (!actorCanManageRoles) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Roles permission.',
            statusCode: 403,
          },
        };
      }
      const target = roles.find((r) => r.id === operation.roleId);
      if (!target) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Role not found.', statusCode: 404 },
        };
      }
      if (target.isEveryone || target.isSystem) {
        return {
          ok: false,
          error: {
            code: 'PROTECTED_ROLE',
            message: 'Protected system roles cannot be deleted.',
            statusCode: 400,
          },
        };
      }
      if (!isOwner && actorEval.highestRolePosition <= target.position) {
        return {
          ok: false,
          error: {
            code: 'HIERARCHY_VIOLATION',
            message: 'You cannot delete a role ranked equal to or higher than your highest role.',
            statusCode: 403,
          },
        };
      }
      if (target.permissions.includes('administrator') && !isOwner) {
        const remainingAdminRoles = roles.filter(
          (r) => r.id !== target.id && r.permissions.includes('administrator')
        );
        if (remainingAdminRoles.length === 0) {
          return {
            ok: false,
            error: {
              code: 'LAST_ADMIN',
              message: 'Cannot delete the last Administrator role.',
              statusCode: 400,
            },
          };
        }
      }

      const remaining = roles.filter((r) => r.id !== target.id);
      for (const uid of Object.keys(userRoleIds)) {
        const nextIds = userRoleIds[uid].filter((id) => id !== target.id);
        if (nextIds.length > 0) userRoleIds[uid] = nextIds;
        else delete userRoleIds[uid];
      }

      // Clean up channel & category overwrites referencing this role
      const cleanOws = (ows?: PermissionOverwrite[]) =>
        ows?.filter((ow) => !(ow.targetType === 'role' && ow.targetId === target.id));

      const textChannels = server.textChannels.map((tc) => ({
        ...tc,
        permissionOverwrites: cleanOws(tc.permissionOverwrites),
      }));
      const voiceChannels = server.voiceChannels.map((vc) => ({
        ...vc,
        permissionOverwrites: cleanOws(vc.permissionOverwrites),
      }));
      const categories = server.categories?.map((cat) => ({
        ...cat,
        permissionOverwrites: cleanOws(cat.permissionOverwrites),
      }));

      log('role_deleted', {
        targetId: target.id,
        targetName: target.name,
        previousValues: {
          name: target.name,
          color: target.color,
          position: target.position,
          permissionsCount: target.permissions.length,
        },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, remaining, userRoleIds, auditLogs, history, {
          textChannels,
          voiceChannels,
          categories,
        }),
        auditLogs: newEntries,
      };
    }

    case 'duplicate_role': {
      if (!actorCanManageRoles) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Roles permission.',
            statusCode: 403,
          },
        };
      }
      if (roles.length >= MAX_ROLES_PER_SERVER) {
        return {
          ok: false,
          error: {
            code: 'LIMIT_EXCEEDED',
            message: `Maximum limit of ${MAX_ROLES_PER_SERVER} roles reached.`,
            statusCode: 400,
          },
        };
      }
      const source = roles.find((r) => r.id === operation.roleId);
      if (!source) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Source role not found.', statusCode: 404 },
        };
      }
      const escalationErr = checkPermissionEscalation(source.permissions, []);
      if (escalationErr) return { ok: false, error: escalationErr };

      const nonEveryone = roles.filter((r) => !r.isEveryone);
      const maxPos = nonEveryone.reduce((m, r) => Math.max(m, r.position), 0);
      const nextPos = isOwner
        ? Math.min(source.position + 1, maxPos + 1)
        : Math.max(1, Math.min(source.position, Math.floor(actorEval.highestRolePosition) - 1));

      const duplicated: ServerCustomRole = {
        ...source,
        id: makeRoleId('role'),
        name: `${source.name} Copy`.slice(0, 40),
        position: nextPos,
        isEveryone: false,
        isSystem: false,
        isAssignable: true,
        isDefault: false,
        permissions: [...source.permissions],
        createdAt: nowIso,
        updatedAt: nowIso,
        createdBy: actor.uid,
        version: 1,
      };
      roles.push(duplicated);

      log('role_duplicated', {
        targetId: duplicated.id,
        targetName: duplicated.name,
        previousValues: { sourceRoleId: source.id, sourceRoleName: source.name },
        newValues: { name: duplicated.name, color: duplicated.color, position: duplicated.position },
      });

      return {
        ok: true,
        createdRole: duplicated,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'reorder_roles': {
      if (!actorCanManageRoles) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Roles permission.',
            statusCode: 403,
          },
        };
      }
      const nonEveryoneRoles = roles.filter((r) => !r.isEveryone);
      const nonEveryoneById = new Map(nonEveryoneRoles.map((r) => [r.id, r]));
      const orderedUnique = Array.from(
        new Set(operation.orderedRoleIds.filter((id) => nonEveryoneById.has(id)))
      );
      // Include any omitted non-@everyone roles at the bottom preserving existing order
      for (const r of nonEveryoneRoles) {
        if (!orderedUnique.includes(r.id)) {
          orderedUnique.push(r.id);
        }
      }

      const prevOrder = nonEveryoneRoles
        .slice()
        .sort((a, b) => b.position - a.position)
        .map((r) => ({ id: r.id, position: r.position }));

      const total = orderedUnique.length;
      const proposedPositions = new Map<string, number>();
      orderedUnique.forEach((roleId, index) => {
        proposedPositions.set(roleId, (total - index) * 10);
      });

      // Enforce hierarchy for non-owners: cannot move a role at/above actor's highest role
      // and cannot place a manageable role above actor's highest role.
      if (!isOwner) {
        for (const r of nonEveryoneRoles) {
          const newPos = proposedPositions.get(r.id) ?? r.position;
          const prevRank = prevOrder.findIndex((p) => p.id === r.id);
          const nextRank = orderedUnique.indexOf(r.id);
          if (r.position >= actorEval.highestRolePosition && prevRank !== nextRank) {
            return {
              ok: false,
              error: {
                code: 'HIERARCHY_VIOLATION',
                message: `Cannot reorder "${r.name}" because it is at or above your highest role.`,
                statusCode: 403,
              },
            };
          }
          if (r.position < actorEval.highestRolePosition && newPos >= actorEval.highestRolePosition) {
            // Shift down below actor? Better to block if moving above a role >= actor
            const roleAboveOrEqualCount = nonEveryoneRoles.filter(
              (other) => other.position >= actorEval.highestRolePosition
            ).length;
            if (nextRank < roleAboveOrEqualCount) {
              return {
                ok: false,
                error: {
                  code: 'HIERARCHY_VIOLATION',
                  message: `Cannot move "${r.name}" above or equal to your highest role.`,
                  statusCode: 403,
                },
              };
            }
          }
        }
      }

      for (const r of roles) {
        if (r.isEveryone) {
          r.position = 0;
        } else {
          r.position = proposedPositions.get(r.id) ?? r.position;
          r.updatedAt = nowIso;
        }
      }

      log('role_positions_changed', {
        previousValues: { order: prevOrder.map((p) => p.id) },
        newValues: { order: orderedUnique },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'assign_role': {
      const targetRole = roles.find((r) => r.id === operation.roleId);
      if (!targetRole) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Role not found.', statusCode: 404 },
        };
      }
      if (targetRole.isEveryone) {
        return {
          ok: false,
          error: {
            code: 'PROTECTED_ROLE',
            message: 'Every member already has the @everyone role automatically.',
            statusCode: 400,
          },
        };
      }
      if (!canActorAssignSpecificRole(server, actor.uid, targetRole, 'assign', actor.isHubPrivileged)) {
        return {
          ok: false,
          error: {
            code: targetRole.isAssignable ? 'HIERARCHY_VIOLATION' : 'FORBIDDEN',
            message: !targetRole.isAssignable
              ? `The role "${targetRole.name}" is not configured as assignable.`
              : `You cannot assign "${targetRole.name}" due to missing permissions or role hierarchy.`,
            statusCode: 403,
          },
        };
      }

      const current = new Set(userRoleIds[operation.userId] ?? []);
      if (current.has(targetRole.id)) {
        return {
          ok: true,
          nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
          auditLogs: [],
        };
      }
      current.add(targetRole.id);
      userRoleIds[operation.userId] = Array.from(current);
      history = appendAssignmentHistory(history, server.id, actor, operation.userId, targetRole, 'assigned');

      log('role_assigned', {
        targetId: operation.userId,
        targetName: operation.targetName ?? operation.userId,
        newValues: { roleId: targetRole.id, roleName: targetRole.name },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'remove_role': {
      const targetRole = roles.find((r) => r.id === operation.roleId);
      if (!targetRole) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Role not found.', statusCode: 404 },
        };
      }
      if (targetRole.isEveryone) {
        return {
          ok: false,
          error: {
            code: 'PROTECTED_ROLE',
            message: 'The @everyone role cannot be removed from members.',
            statusCode: 400,
          },
        };
      }
      if (!canActorAssignSpecificRole(server, actor.uid, targetRole, 'remove', actor.isHubPrivileged)) {
        return {
          ok: false,
          error: {
            code: 'HIERARCHY_VIOLATION',
            message: `You cannot remove "${targetRole.name}" due to missing permissions or role hierarchy.`,
            statusCode: 403,
          },
        };
      }

      // Prevent removing the last admin role from the last admin member (if actor is non-owner)
      if (targetRole.permissions.includes('administrator') && !isOwner) {
        const adminCount = countMembersWithAdminRole(roles, userRoleIds, server.ownerId);
        if (adminCount <= 1 && (userRoleIds[operation.userId]?.includes(targetRole.id) ?? false)) {
          return {
            ok: false,
            error: {
              code: 'LAST_ADMIN',
              message: 'Cannot remove the last Administrator from this server.',
              statusCode: 400,
            },
          };
        }
      }

      const nextList = (userRoleIds[operation.userId] ?? []).filter((id) => id !== targetRole.id);
      if (nextList.length > 0) userRoleIds[operation.userId] = nextList;
      else delete userRoleIds[operation.userId];
      history = appendAssignmentHistory(history, server.id, actor, operation.userId, targetRole, 'removed');

      log('role_removed', {
        targetId: operation.userId,
        targetName: operation.targetName ?? operation.userId,
        previousValues: { roleId: targetRole.id, roleName: targetRole.name },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'bulk_update_roles': {
      const targetRole = roles.find((r) => r.id === operation.roleId);
      if (!targetRole) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Role not found.', statusCode: 404 },
        };
      }
      if (targetRole.isEveryone) {
        return {
          ok: false,
          error: {
            code: 'PROTECTED_ROLE',
            message: 'The @everyone role cannot be bulk modified.',
            statusCode: 400,
          },
        };
      }
      if (
        !canActorAssignSpecificRole(
          server,
          actor.uid,
          targetRole,
          operation.action,
          actor.isHubPrivileged
        )
      ) {
        return {
          ok: false,
          error: {
            code: 'HIERARCHY_VIOLATION',
            message: `Not authorized to bulk ${operation.action} "${targetRole.name}".`,
            statusCode: 403,
          },
        };
      }
      const uniqueUsers = Array.from(new Set(operation.userIds.filter(Boolean))).slice(0, 200);
      if (uniqueUsers.length === 0) {
        return {
          ok: false,
          error: { code: 'VALIDATION', message: 'Select at least one member.', statusCode: 400 },
        };
      }

      const affected: string[] = [];
      for (const uid of uniqueUsers) {
        const current = new Set(userRoleIds[uid] ?? []);
        if (operation.action === 'assign' && !current.has(targetRole.id)) {
          current.add(targetRole.id);
          userRoleIds[uid] = Array.from(current);
          history = appendAssignmentHistory(history, server.id, actor, uid, targetRole, 'assigned');
          affected.push(uid);
        } else if (operation.action === 'remove' && current.has(targetRole.id)) {
          current.delete(targetRole.id);
          if (current.size > 0) userRoleIds[uid] = Array.from(current);
          else delete userRoleIds[uid];
          history = appendAssignmentHistory(history, server.id, actor, uid, targetRole, 'removed');
          affected.push(uid);
        }
      }

      log('roles_bulk_updated', {
        targetId: targetRole.id,
        targetName: targetRole.name,
        newValues: { action: operation.action, count: affected.length, userIds: affected },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history),
        auditLogs: newEntries,
      };
    }

    case 'set_channel_overwrites': {
      if (!actorCanManageChannels) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Channels / Manage Permissions permission.',
            statusCode: 403,
          },
        };
      }
      const sanitizedOws = sanitizeOverwrites(operation.overwrites);
      const list = operation.channelKind === 'text' ? server.textChannels : server.voiceChannels;
      const targetCh = list.find((c) => c.id === operation.channelId);
      if (!targetCh) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Channel not found.', statusCode: 404 },
        };
      }

      // Prevent escalation in channel overwrites
      if (!isOwner && !isAdmin) {
        for (const ow of sanitizedOws) {
          for (const [perm, state] of Object.entries(ow.permissions)) {
            if (state === 'allow' && !actorEval.effective[perm]) {
              return {
                ok: false,
                error: {
                  code: 'PRIVILEGE_ESCALATION',
                  message: `Cannot allow "${perm}" in channel overwrites without holding it yourself.`,
                  statusCode: 403,
                },
              };
            }
          }
        }
      }

      const prevOws = targetCh.permissionOverwrites ?? [];
      const textChannels =
        operation.channelKind === 'text'
          ? server.textChannels.map((tc) =>
              tc.id === operation.channelId
                ? {
                    ...tc,
                    permissionOverwrites: sanitizedOws.length > 0 ? sanitizedOws : undefined,
                    syncWithCategory: operation.syncWithCategory ?? false,
                  }
                : tc
            )
          : server.textChannels;
      const voiceChannels =
        operation.channelKind === 'voice'
          ? server.voiceChannels.map((vc) =>
              vc.id === operation.channelId
                ? {
                    ...vc,
                    permissionOverwrites: sanitizedOws.length > 0 ? sanitizedOws : undefined,
                    syncWithCategory: operation.syncWithCategory ?? false,
                  }
                : vc
            )
          : server.voiceChannels;

      log('channel_permissions_changed', {
        targetId: targetCh.id,
        targetName: targetCh.name,
        previousValues: { overwritesCount: prevOws.length },
        newValues: { overwritesCount: sanitizedOws.length, channelKind: operation.channelKind },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history, {
          textChannels,
          voiceChannels,
        }),
        auditLogs: newEntries,
      };
    }

    case 'set_category_overwrites': {
      if (!actorCanManageChannels) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Missing Manage Channels / Manage Permissions permission.',
            statusCode: 403,
          },
        };
      }
      const targetCat = server.categories?.find((c) => c.id === operation.categoryId);
      if (!targetCat) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Category not found.', statusCode: 404 },
        };
      }
      const sanitizedOws = sanitizeOverwrites(operation.overwrites);
      const categories = (server.categories ?? []).map((cat) =>
        cat.id === operation.categoryId
          ? { ...cat, permissionOverwrites: sanitizedOws.length > 0 ? sanitizedOws : undefined }
          : cat
      );

      log('category_permissions_changed', {
        targetId: targetCat.id,
        targetName: targetCat.name,
        previousValues: { overwritesCount: targetCat.permissionOverwrites?.length ?? 0 },
        newValues: { overwritesCount: sanitizedOws.length },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history, {
          categories,
        }),
        auditLogs: newEntries,
      };
    }

    case 'sync_channel_permissions': {
      if (!actorCanManageChannels) {
        return {
          ok: false,
          error: { code: 'FORBIDDEN', message: 'Missing Manage Channels permission.', statusCode: 403 },
        };
      }
      const list = operation.channelKind === 'text' ? server.textChannels : server.voiceChannels;
      const targetCh = list.find((c) => c.id === operation.channelId);
      if (!targetCh) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Channel not found.', statusCode: 404 },
        };
      }
      const cat = server.categories?.find((c) => c.id === targetCh.categoryId);
      if (!cat) {
        return {
          ok: false,
          error: { code: 'VALIDATION', message: 'This channel does not belong to a category.', statusCode: 400 },
        };
      }
      const clonedOws = sanitizeOverwrites(cat.permissionOverwrites).map((ow) => ({
        ...ow,
        permissions: { ...ow.permissions },
      }));
      const textChannels =
        operation.channelKind === 'text'
          ? server.textChannels.map((tc) =>
              tc.id === targetCh.id
                ? { ...tc, permissionOverwrites: clonedOws.length > 0 ? clonedOws : undefined, syncWithCategory: true }
                : tc
            )
          : server.textChannels;
      const voiceChannels =
        operation.channelKind === 'voice'
          ? server.voiceChannels.map((vc) =>
              vc.id === targetCh.id
                ? { ...vc, permissionOverwrites: clonedOws.length > 0 ? clonedOws : undefined, syncWithCategory: true }
                : vc
            )
          : server.voiceChannels;

      log('channel_permissions_synced', {
        targetId: targetCh.id,
        targetName: targetCh.name,
        newValues: { categoryId: cat.id, categoryName: cat.name, overwritesCount: clonedOws.length },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history, {
          textChannels,
          voiceChannels,
        }),
        auditLogs: newEntries,
      };
    }

    case 'reset_channel_permissions': {
      if (!actorCanManageChannels) {
        return {
          ok: false,
          error: { code: 'FORBIDDEN', message: 'Missing Manage Channels permission.', statusCode: 403 },
        };
      }
      const list = operation.channelKind === 'text' ? server.textChannels : server.voiceChannels;
      const targetCh = list.find((c) => c.id === operation.channelId);
      if (!targetCh) {
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Channel not found.', statusCode: 404 },
        };
      }
      const textChannels =
        operation.channelKind === 'text'
          ? server.textChannels.map((tc) =>
              tc.id === targetCh.id
                ? { ...tc, permissionOverwrites: undefined, allowedWriteRoles: undefined, syncWithCategory: true }
                : tc
            )
          : server.textChannels;
      const voiceChannels =
        operation.channelKind === 'voice'
          ? server.voiceChannels.map((vc) =>
              vc.id === targetCh.id
                ? { ...vc, permissionOverwrites: undefined, allowedSpeakRoles: undefined, syncWithCategory: true }
                : vc
            )
          : server.voiceChannels;

      log('channel_permissions_reset', {
        targetId: targetCh.id,
        targetName: targetCh.name,
        previousValues: { overwritesCount: targetCh.permissionOverwrites?.length ?? 0 },
        newValues: { overwritesCount: 0 },
      });

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history, {
          textChannels,
          voiceChannels,
        }),
        auditLogs: newEntries,
      };
    }

    case 'moderate_member': {
      const targetUid = operation.targetUid;
      if (!targetUid) {
        return {
          ok: false,
          error: { code: 'VALIDATION', message: 'Target user is required.', statusCode: 400 },
        };
      }
      const requiredPerm =
        operation.action === 'kick'
          ? 'kick_members'
          : operation.action === 'ban' || operation.action === 'unban'
          ? 'ban_members'
          : 'timeout_members';

      if (!isOwner && !isAdmin && !actorEval.effective[requiredPerm]) {
        return {
          ok: false,
          error: {
            code: 'FORBIDDEN',
            message: `Missing required permission: ${requiredPerm}.`,
            statusCode: 403,
          },
        };
      }

      if (operation.action !== 'unban' && !canActorManageMember(server, actor.uid, targetUid, actor.isHubPrivileged)) {
        return {
          ok: false,
          error: {
            code: 'HIERARCHY_VIOLATION',
            message: 'You cannot moderate the Server Owner, yourself, or a member with an equal or higher role.',
            statusCode: 403,
          },
        };
      }

      const nextTimeouts = { ...(server.timeouts ?? {}) };
      let nextMemberIds = [...server.memberIds];
      let nextBanned = [...(server.bannedIds ?? [])];

      if (operation.action === 'kick') {
        nextMemberIds = nextMemberIds.filter((id) => id !== targetUid);
        delete userRoleIds[targetUid];
        delete nextTimeouts[targetUid];
        log('member_kicked', {
          targetId: targetUid,
          targetName: operation.targetName ?? targetUid,
          reason: operation.reason,
        });
      } else if (operation.action === 'ban') {
        nextMemberIds = nextMemberIds.filter((id) => id !== targetUid);
        nextBanned = Array.from(new Set([...nextBanned, targetUid]));
        delete userRoleIds[targetUid];
        delete nextTimeouts[targetUid];
        log('member_banned', {
          targetId: targetUid,
          targetName: operation.targetName ?? targetUid,
          reason: operation.reason,
        });
      } else if (operation.action === 'unban') {
        nextBanned = nextBanned.filter((id) => id !== targetUid);
        log('member_unbanned', {
          targetId: targetUid,
          targetName: operation.targetName ?? targetUid,
          reason: operation.reason,
        });
      } else if (operation.action === 'timeout') {
        const mins = Math.max(1, Math.min(40320, Math.floor(operation.timeoutMinutes ?? 5)));
        nextTimeouts[targetUid] = Date.now() + mins * 60 * 1000;
        log('member_timed_out', {
          targetId: targetUid,
          targetName: operation.targetName ?? targetUid,
          newValues: { durationMinutes: mins, untilMs: nextTimeouts[targetUid] },
          reason: operation.reason,
        });
      } else if (operation.action === 'clear_timeout') {
        delete nextTimeouts[targetUid];
        log('member_timed_out', {
          targetId: targetUid,
          targetName: operation.targetName ?? targetUid,
          newValues: { cleared: true },
        });
      }

      return {
        ok: true,
        nextServer: finalizeServer(server, roles, userRoleIds, auditLogs, history, {
          memberIds: nextMemberIds,
          bannedIds: nextBanned,
          timeouts: nextTimeouts,
        }),
        auditLogs: newEntries,
      };
    }

    default:
      return {
        ok: false,
        error: { code: 'VALIDATION', message: 'Unknown role operation.', statusCode: 400 },
      };
  }
}

export function getDefaultRoleIdsForNewMember(server: DiscordServer): string[] {
  const { roles } = ensureServerRoles(server);
  return roles.filter((r) => r.isDefault && !r.isEveryone).map((r) => r.id);
}

export function applyDefaultRolesToMember(
  server: DiscordServer,
  userId: string
): DiscordServer {
  const defaultIds = getDefaultRoleIdsForNewMember(server);
  if (defaultIds.length === 0) return server;
  const { roles, userRoleIds } = ensureServerRoles(server);
  const current = new Set(userRoleIds[userId] ?? []);
  let changed = false;
  for (const id of defaultIds) {
    if (!current.has(id)) {
      current.add(id);
      changed = true;
    }
  }
  if (!changed) return server;
  userRoleIds[userId] = Array.from(current);
  return finalizeServer(
    server,
    roles,
    userRoleIds,
    server.auditLogs ?? [],
    server.roleAssignmentHistory ?? []
  );
}
