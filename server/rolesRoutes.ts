import type { Express, Request, Response } from 'express';
import type {
  RoleActorContext,
  RoleOperation,
} from '../src/lib/rolesEngine.ts';
import {
  applyRoleOperation,
  ensureServerRoles,
  evaluateMemberPermissions,
  getRoleMemberCount,
} from '../src/lib/rolesEngine.ts';
import {
  PERMISSION_CATEGORIES,
  PERMISSION_DEFINITIONS,
} from '../src/lib/rolesPermissions.ts';
import type {
  DiscordServer,
  PermissionOverwrite,
  ServerAuditLogEntry,
  ServerCategory,
  ServerCustomRole,
  ServerRole,
  TextChannel,
  VoiceChannel,
} from '../src/types/voice.ts';

const SUPABASE_URL =
  process.env.SUPABASE_URL?.trim() || 'https://xbspfygsljovbiwbabac.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY?.trim() || 'sb_publishable_Nn3l5t56ASoPHPZp0e3jNg_DcCYYBXN';
const SERVER_META_CHANNEL_ID = '__vosk_server_meta__';
const OWNER_EMAIL = 'forverlaster@gmail.com';

// Sliding-window rate limiter per actor UID for sensitive role mutations
const RATE_LIMIT_WINDOW_MS = 10_000;
const RATE_LIMIT_MAX_MUTATIONS = 30;
const mutationTimestamps = new Map<string, number[]>();

// Per-server async mutex to serialize concurrent updates & avoid race conditions
const serverLocks = new Map<string, Promise<void>>();

// Short-lived auth token cache to avoid spamming Supabase Auth on burst actions
const authCache = new Map<
  string,
  { uid: string; email: string; name: string; expiresAt: number }
>();

async function withServerLock<T>(serverId: string, fn: () => Promise<T>): Promise<T> {
  const prev = serverLocks.get(serverId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  serverLocks.set(
    serverId,
    prev.then(() => current)
  );
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (serverLocks.get(serverId) === current) {
      serverLocks.delete(serverId);
    }
  }
}

function checkRateLimit(actorUid: string): boolean {
  const now = Date.now();
  const list = (mutationTimestamps.get(actorUid) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (list.length >= RATE_LIMIT_MAX_MUTATIONS) {
    mutationTimestamps.set(actorUid, list);
    return false;
  }
  list.push(now);
  mutationTimestamps.set(actorUid, list);
  return true;
}

interface VerifiedAuthUser {
  uid: string;
  email: string;
  name: string;
  token: string;
}

async function verifyBearerToken(req: Request): Promise<VerifiedAuthUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;

  const cached = authCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    return { uid: cached.uid, email: cached.email, name: cached.name, token };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const user = (await res.json()) as {
      id?: string;
      email?: string;
      user_metadata?: { full_name?: string; name?: string };
    };
    if (!user?.id) return null;
    const email = String(user.email ?? '').toLowerCase();
    const name =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      email.split('@')[0] ||
      'Member';
    authCache.set(token, {
      uid: user.id,
      email,
      name,
      expiresAt: Date.now() + 60_000,
    });
    return { uid: user.id, email, name, token };
  } catch {
    return null;
  }
}

async function supabaseRest<T>(
  path: string,
  token: string,
  options: { method?: string; body?: unknown; prefer?: string } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
  if (options.prefer) headers.Prefer = options.prefer;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase REST (${res.status}): ${text || 'Request failed'}`);
  }
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

async function resolveActorContext(
  user: VerifiedAuthUser
): Promise<RoleActorContext> {
  let isHubPrivileged = user.email === OWNER_EMAIL;
  if (!isHubPrivileged) {
    try {
      const rows = await supabaseRest<Array<{ hub_role?: string; display_name?: string }>>(
        `users?uid=eq.${encodeURIComponent(user.uid)}&select=hub_role,display_name&limit=1`,
        user.token
      );
      if (rows[0]?.hub_role === 'owner' || rows[0]?.hub_role === 'manager') {
        isHubPrivileged = true;
      }
      if (rows[0]?.display_name) {
        return { uid: user.uid, name: rows[0].display_name, isHubPrivileged };
      }
    } catch {
      // Ignore profile lookup errors; default non-privileged
    }
  }
  return { uid: user.uid, name: user.name, isHubPrivileged };
}

function mapRawServer(raw: Record<string, unknown>): DiscordServer {
  const rawTextArr = Array.isArray(raw.text_channels)
    ? (raw.text_channels as Array<Record<string, unknown>>)
    : [];
  const metaRaw = rawTextArr.find((item) => String(item?.id ?? '') === SERVER_META_CHANNEL_ID);
  const textChannels = rawTextArr
    .filter((item) => String(item?.id ?? '') !== SERVER_META_CHANNEL_ID)
    .map((item) => item as unknown as TextChannel);

  return {
    id: String(raw.id ?? ''),
    ownerId: String(raw.owner_id ?? ''),
    name: String(raw.name ?? 'Server'),
    shortCode: String(raw.short_code ?? 'SV'),
    iconUrl: typeof metaRaw?.iconUrl === 'string' ? metaRaw.iconUrl : undefined,
    isPublic: Boolean(raw.is_public),
    inviteCode: String(raw.invite_code ?? ''),
    memberIds: Array.isArray(raw.member_ids) ? raw.member_ids.map(String) : [],
    textChannels,
    voiceChannels: Array.isArray(raw.voice_channels)
      ? (raw.voice_channels as VoiceChannel[])
      : [],
    categories: Array.isArray(metaRaw?.categories)
      ? (metaRaw.categories as ServerCategory[])
      : undefined,
    sectionOrder: Array.isArray(metaRaw?.sectionOrder)
      ? metaRaw.sectionOrder.map(String)
      : undefined,
    bannedIds: Array.isArray(metaRaw?.bannedIds)
      ? metaRaw.bannedIds.map(String)
      : undefined,
    timeouts:
      metaRaw?.timeouts && typeof metaRaw.timeouts === 'object'
        ? (metaRaw.timeouts as Record<string, number>)
        : undefined,
    voiceModerations:
      metaRaw?.voiceModerations && typeof metaRaw.voiceModerations === 'object'
        ? (metaRaw.voiceModerations as DiscordServer['voiceModerations'])
        : undefined,
    memberRoles:
      metaRaw?.memberRoles && typeof metaRaw.memberRoles === 'object'
        ? (metaRaw.memberRoles as Record<string, ServerRole>)
        : undefined,
    hubRoles:
      metaRaw?.hubRoles && typeof metaRaw.hubRoles === 'object'
        ? (metaRaw.hubRoles as DiscordServer['hubRoles'])
        : undefined,
    pulseVerifiedHandles: Array.isArray(metaRaw?.pulseVerifiedHandles)
      ? metaRaw.pulseVerifiedHandles.map(String)
      : undefined,
    pulseSuspendedHandles: Array.isArray(metaRaw?.pulseSuspendedHandles)
      ? metaRaw.pulseSuspendedHandles.map(String)
      : undefined,
    slowmodeSeconds:
      typeof metaRaw?.slowmodeSeconds === 'number' ? metaRaw.slowmodeSeconds : undefined,
    welcomeMessage:
      typeof metaRaw?.welcomeMessage === 'string' ? metaRaw.welcomeMessage : undefined,
    roles: Array.isArray(metaRaw?.roles)
      ? (metaRaw.roles as ServerCustomRole[])
      : undefined,
    userRoleIds:
      metaRaw?.userRoleIds && typeof metaRaw.userRoleIds === 'object'
        ? (metaRaw.userRoleIds as Record<string, string[]>)
        : undefined,
    roleAssignmentHistory: Array.isArray(metaRaw?.roleAssignmentHistory)
      ? (metaRaw.roleAssignmentHistory as DiscordServer['roleAssignmentHistory'])
      : undefined,
    auditLogs: Array.isArray(metaRaw?.auditLogs)
      ? (metaRaw.auditLogs as ServerAuditLogEntry[])
      : undefined,
    rolesVersion:
      typeof metaRaw?.rolesVersion === 'number' ? metaRaw.rolesVersion : 1,
    nicknames:
      metaRaw?.nicknames && typeof metaRaw.nicknames === 'object'
        ? (metaRaw.nicknames as Record<string, string>)
        : undefined,
  };
}

function packTextWithMeta(srv: DiscordServer): unknown[] {
  const clean = srv.textChannels.filter((tc) => tc.id !== SERVER_META_CHANNEL_ID);
  const meta: Record<string, unknown> = {
    id: SERVER_META_CHANNEL_ID,
    name: '__meta__',
    topic: '',
    iconUrl: srv.iconUrl || undefined,
    categories: srv.categories,
    sectionOrder: srv.sectionOrder,
    bannedIds: srv.bannedIds,
    timeouts: srv.timeouts,
    voiceModerations: srv.voiceModerations,
    memberRoles: srv.memberRoles,
    hubRoles: srv.hubRoles,
    pulseVerifiedHandles: srv.pulseVerifiedHandles,
    pulseSuspendedHandles: srv.pulseSuspendedHandles,
    slowmodeSeconds: srv.slowmodeSeconds || undefined,
    welcomeMessage: srv.welcomeMessage || undefined,
    roles: srv.roles,
    userRoleIds: srv.userRoleIds,
    roleAssignmentHistory: srv.roleAssignmentHistory,
    auditLogs: srv.auditLogs,
    rolesVersion: srv.rolesVersion,
    nicknames: srv.nicknames,
  };
  return [...clean, meta];
}

async function fetchServer(serverId: string, token: string): Promise<DiscordServer | null> {
  const rows = await supabaseRest<Array<Record<string, unknown>>>(
    `servers?id=eq.${encodeURIComponent(serverId)}&select=*&limit=1`,
    token
  );
  if (!rows.length) return null;
  return mapRawServer(rows[0]);
}

async function persistServer(
  srv: DiscordServer,
  token: string,
  newAuditLogs: ServerAuditLogEntry[] = []
): Promise<void> {
  await supabaseRest<unknown>(
    `servers?id=eq.${encodeURIComponent(srv.id)}`,
    token,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        member_ids: srv.memberIds,
        text_channels: packTextWithMeta(srv),
        voice_channels: srv.voiceChannels.slice(0, 25),
        updated_at: new Date().toISOString(),
      },
    }
  );

  // Best-effort write into normalized audit_logs table when migration SQL is installed
  if (newAuditLogs.length > 0) {
    for (const log of newAuditLogs) {
      void supabaseRest<unknown>('rpc/insert_role_audit_log', token, {
        method: 'POST',
        body: {
          p_id: log.id,
          p_server_id: log.serverId,
          p_actor_name: log.actorName ?? null,
          p_target_id: log.targetId ?? null,
          p_target_name: log.targetName ?? null,
          p_action: log.action,
          p_previous_values: log.previousValues ?? null,
          p_new_values: log.newValues ?? null,
          p_reason: log.reason ?? null,
        },
      }).catch(() => undefined);
    }
  }
}

function sendError(res: Response, status: number, message: string, code = 'ERROR'): void {
  res.status(status).json({ error: message, code });
}

export function registerRolesRoutes(app: Express): void {
  // Permissions catalog metadata
  app.get('/api/roles/catalog/permissions', (_req: Request, res: Response) => {
    res.json({
      categories: PERMISSION_CATEGORIES,
      permissions: PERMISSION_DEFINITIONS,
    });
  });

  // Fetch roles & member counts for a server
  app.get('/api/roles/:serverId', async (req: Request, res: Response) => {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      sendError(res, 401, 'Authentication required.', 'UNAUTHORIZED');
      return;
    }
    try {
      const server = await fetchServer(String(req.params.serverId), authUser.token);
      if (!server) {
        sendError(res, 404, 'Server not found.', 'NOT_FOUND');
        return;
      }
      const { roles, userRoleIds } = ensureServerRoles(server);
      const memberCounts: Record<string, number> = {};
      for (const r of roles) {
        memberCounts[r.id] = getRoleMemberCount(server, r.id);
      }
      res.json({
        serverId: server.id,
        roles,
        userRoleIds,
        memberCounts,
        roleAssignmentHistory: server.roleAssignmentHistory ?? [],
        rolesVersion: server.rolesVersion ?? 1,
      });
    } catch (err) {
      sendError(res, 502, err instanceof Error ? err.message : 'Failed to load roles.');
    }
  });

  // Fetch members holding a specific role
  app.get('/api/roles/:serverId/:roleId/members', async (req: Request, res: Response) => {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      sendError(res, 401, 'Authentication required.', 'UNAUTHORIZED');
      return;
    }
    try {
      const server = await fetchServer(String(req.params.serverId), authUser.token);
      if (!server) {
        sendError(res, 404, 'Server not found.', 'NOT_FOUND');
        return;
      }
      const roleId = String(req.params.roleId);
      const { roles, userRoleIds } = ensureServerRoles(server);
      const role = roles.find((r) => r.id === roleId);
      if (!role) {
        sendError(res, 404, 'Role not found.', 'NOT_FOUND');
        return;
      }
      const memberIds = role.isEveryone
        ? Array.from(new Set([...server.memberIds, server.ownerId].filter(Boolean)))
        : Object.entries(userRoleIds)
            .filter(([, ids]) => ids.includes(roleId))
            .map(([uid]) => uid);
      res.json({ roleId, memberIds, count: memberIds.length });
    } catch (err) {
      sendError(res, 502, err instanceof Error ? err.message : 'Failed to fetch role members.');
    }
  });

  // Centralized atomic mutation runner with mutex + rate limiter + auth
  const runMutation = async (
    req: Request,
    res: Response,
    buildOp: () => RoleOperation
  ): Promise<void> => {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      sendError(res, 401, 'Authentication required.', 'UNAUTHORIZED');
      return;
    }
    if (!checkRateLimit(authUser.uid)) {
      sendError(res, 429, 'Too many role changes. Please wait a moment.', 'RATE_LIMITED');
      return;
    }
    const serverId = String(req.params.serverId);
    try {
      await withServerLock(serverId, async () => {
        const server = await fetchServer(serverId, authUser.token);
        if (!server) {
          sendError(res, 404, 'Server not found.', 'NOT_FOUND');
          return;
        }
        const actor = await resolveActorContext(authUser);
        const op = buildOp();
        const result = applyRoleOperation(server, actor, op);
        if (!result.ok || !result.nextServer) {
          sendError(
            res,
            result.error?.statusCode ?? 403,
            result.error?.message ?? 'Operation denied.',
            result.error?.code ?? 'FORBIDDEN'
          );
          return;
        }
        await persistServer(result.nextServer, authUser.token, result.auditLogs ?? []);
        res.json({
          ok: true,
          server: result.nextServer,
          createdRole: result.createdRole,
          updatedRole: result.updatedRole,
          auditLogs: result.auditLogs ?? [],
          rolesVersion: result.nextServer.rolesVersion ?? 1,
        });
      });
    } catch (err) {
      sendError(
        res,
        502,
        err instanceof Error ? err.message : 'Failed to apply role change.'
      );
    }
  };

  // Create role
  app.post('/api/roles/:serverId', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'create_role',
      expectedVersion: req.body?.expectedVersion,
      payload: req.body ?? {},
    }));
  });

  // Reorder roles (placed before /:roleId route to avoid collision)
  app.put('/api/roles/:serverId/reorder', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'reorder_roles',
      expectedVersion: req.body?.expectedVersion,
      orderedRoleIds: Array.isArray(req.body?.orderedRoleIds)
        ? req.body.orderedRoleIds.map(String)
        : [],
    }));
  });

  // Bulk assign/remove roles
  app.post('/api/roles/:serverId/members/bulk-roles', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'bulk_update_roles',
      expectedVersion: req.body?.expectedVersion,
      userIds: Array.isArray(req.body?.userIds) ? req.body.userIds.map(String) : [],
      roleId: String(req.body?.roleId ?? ''),
      action: req.body?.action === 'remove' ? 'remove' : 'assign',
    }));
  });

  // Moderate member with strict hierarchy enforcement
  app.post('/api/roles/:serverId/members/:userId/moderate', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'moderate_member',
      expectedVersion: req.body?.expectedVersion,
      targetUid: String(req.params.userId),
      targetName: req.body?.targetName ? String(req.body.targetName) : undefined,
      action: req.body?.action,
      timeoutMinutes:
        typeof req.body?.timeoutMinutes === 'number' ? req.body.timeoutMinutes : undefined,
      reason: req.body?.reason ? String(req.body.reason) : undefined,
    }));
  });

  // Assign role to member
  app.post('/api/roles/:serverId/members/:userId/roles', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'assign_role',
      expectedVersion: req.body?.expectedVersion,
      userId: String(req.params.userId),
      roleId: String(req.body?.roleId ?? ''),
      targetName: req.body?.targetName ? String(req.body.targetName) : undefined,
    }));
  });

  // Remove role from member
  app.delete('/api/roles/:serverId/members/:userId/roles/:roleId', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'remove_role',
      expectedVersion:
        typeof req.body?.expectedVersion === 'number'
          ? req.body.expectedVersion
          : undefined,
      userId: String(req.params.userId),
      roleId: String(req.params.roleId),
      targetName: req.body?.targetName ? String(req.body.targetName) : undefined,
    }));
  });

  // Update channel overwrites
  app.put('/api/roles/:serverId/channels/:channelId/overwrites', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'set_channel_overwrites',
      expectedVersion: req.body?.expectedVersion,
      channelId: String(req.params.channelId),
      channelKind: req.body?.channelKind === 'voice' ? 'voice' : 'text',
      overwrites: Array.isArray(req.body?.overwrites)
        ? (req.body.overwrites as PermissionOverwrite[])
        : [],
      syncWithCategory:
        typeof req.body?.syncWithCategory === 'boolean'
          ? req.body.syncWithCategory
          : false,
    }));
  });

  // Sync channel permissions with parent category
  app.post('/api/roles/:serverId/channels/:channelId/sync', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'sync_channel_permissions',
      expectedVersion: req.body?.expectedVersion,
      channelId: String(req.params.channelId),
      channelKind: req.body?.channelKind === 'voice' ? 'voice' : 'text',
    }));
  });

  // Reset channel permission overwrites
  app.post('/api/roles/:serverId/channels/:channelId/reset', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'reset_channel_permissions',
      expectedVersion: req.body?.expectedVersion,
      channelId: String(req.params.channelId),
      channelKind: req.body?.channelKind === 'voice' ? 'voice' : 'text',
    }));
  });

  // Update category overwrites
  app.put('/api/roles/:serverId/categories/:categoryId/overwrites', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'set_category_overwrites',
      expectedVersion: req.body?.expectedVersion,
      categoryId: String(req.params.categoryId),
      overwrites: Array.isArray(req.body?.overwrites)
        ? (req.body.overwrites as PermissionOverwrite[])
        : [],
    }));
  });

  // Evaluate effective permissions for any member & optional channel
  app.post('/api/roles/:serverId/evaluate', async (req: Request, res: Response) => {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      sendError(res, 401, 'Authentication required.', 'UNAUTHORIZED');
      return;
    }
    try {
      const server = await fetchServer(String(req.params.serverId), authUser.token);
      if (!server) {
        sendError(res, 404, 'Server not found.', 'NOT_FOUND');
        return;
      }
      const targetUid = String(req.body?.userId || authUser.uid);
      const channelId = req.body?.channelId ? String(req.body.channelId) : '';
      const channelKind = req.body?.channelKind === 'voice' ? 'voice' : 'text';
      const channel = channelId
        ? channelKind === 'voice'
          ? server.voiceChannels.find((c) => c.id === channelId) ?? null
          : server.textChannels.find((c) => c.id === channelId) ?? null
        : null;
      const actor = await resolveActorContext(authUser);
      const result = evaluateMemberPermissions(server, targetUid, {
        channel,
        channelKind,
        isHubPrivileged: targetUid === authUser.uid ? actor.isHubPrivileged : false,
      });
      res.json(result);
    } catch (err) {
      sendError(res, 502, err instanceof Error ? err.message : 'Evaluation failed.');
    }
  });

  // Audit logs (authorized View Audit Log / Administrator / Owner only)
  app.get('/api/roles/:serverId/audit-logs', async (req: Request, res: Response) => {
    const authUser = await verifyBearerToken(req);
    if (!authUser) {
      sendError(res, 401, 'Authentication required.', 'UNAUTHORIZED');
      return;
    }
    try {
      const server = await fetchServer(String(req.params.serverId), authUser.token);
      if (!server) {
        sendError(res, 404, 'Server not found.', 'NOT_FOUND');
        return;
      }
      const actor = await resolveActorContext(authUser);
      const ev = evaluateMemberPermissions(server, actor.uid, {
        isHubPrivileged: actor.isHubPrivileged,
      });
      if (!ev.isOwner && !ev.isAdministrator && !ev.effective.view_audit_log) {
        sendError(res, 403, 'Missing View Audit Log permission.', 'FORBIDDEN');
        return;
      }
      const actionFilter = String(req.query.action ?? '').trim();
      const actorFilter = String(req.query.actor ?? '').trim().toLowerCase();
      let logs = [...(server.auditLogs ?? [])];
      if (actionFilter && actionFilter !== 'all') {
        logs = logs.filter((l) => l.action === actionFilter);
      }
      if (actorFilter) {
        logs = logs.filter(
          (l) =>
            l.actorId.toLowerCase().includes(actorFilter) ||
            (l.actorName ?? '').toLowerCase().includes(actorFilter) ||
            (l.targetName ?? '').toLowerCase().includes(actorFilter)
        );
      }
      res.json({ logs, total: logs.length });
    } catch (err) {
      sendError(res, 502, err instanceof Error ? err.message : 'Failed to load audit logs.');
    }
  });

  // Duplicate role
  app.post('/api/roles/:serverId/:roleId/duplicate', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'duplicate_role',
      expectedVersion: req.body?.expectedVersion,
      roleId: String(req.params.roleId),
    }));
  });

  // Update role
  app.patch('/api/roles/:serverId/:roleId', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'update_role',
      expectedVersion: req.body?.expectedVersion,
      roleId: String(req.params.roleId),
      payload: req.body ?? {},
    }));
  });

  // Delete role
  app.delete('/api/roles/:serverId/:roleId', (req: Request, res: Response) => {
    void runMutation(req, res, () => ({
      type: 'delete_role',
      expectedVersion:
        typeof req.body?.expectedVersion === 'number'
          ? req.body.expectedVersion
          : undefined,
      roleId: String(req.params.roleId),
    }));
  });
}
