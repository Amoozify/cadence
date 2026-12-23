import type {
  DiscordServer,
  PermissionOverwrite,
  ServerAuditLogEntry,
  ServerCustomRole,
} from '../types/voice';
import {
  EvaluatedChannelPermissions,
  RoleActorContext,
  RoleOperation,
  applyRoleOperation,
} from './rolesEngine';
import { supabaseAuth } from './supabase';

export interface RolesApiResult {
  ok: boolean;
  server?: DiscordServer;
  createdRole?: ServerCustomRole;
  updatedRole?: ServerCustomRole;
  auditLogs?: ServerAuditLogEntry[];
  rolesVersion?: number;
  error?: string;
  code?: string;
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const session = await supabaseAuth.ensureFreshSession().catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  return headers;
}

async function callRolesEndpoint(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown
): Promise<Response> {
  const headers = await getBearerHeaders();
  return fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

/**
 * Executes a validated role/permission mutation against the Express backend API (/api/roles/*).
 * If the API endpoint is unreachable (e.g., offline preview), safely evaluates the exact same
 * shared rolesEngine rules locally and persists through onSaveFallback.
 */
export async function executeRoleOperation(params: {
  server: DiscordServer;
  actor: RoleActorContext;
  operation: RoleOperation;
  onSaveFallback: (nextServer: DiscordServer, prevInviteCode: string) => Promise<void> | void;
}): Promise<RolesApiResult> {
  const { server, actor, operation, onSaveFallback } = params;
  const baseUrl = `/api/roles/${encodeURIComponent(server.id)}`;

  let endpoint = baseUrl;
  let method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST';
  let payload: unknown = { expectedVersion: server.rolesVersion ?? 1 };

  switch (operation.type) {
    case 'create_role':
      endpoint = baseUrl;
      method = 'POST';
      payload = { ...operation.payload, expectedVersion: server.rolesVersion ?? 1 };
      break;
    case 'update_role':
      endpoint = `${baseUrl}/${encodeURIComponent(operation.roleId)}`;
      method = 'PATCH';
      payload = { ...operation.payload, expectedVersion: server.rolesVersion ?? 1 };
      break;
    case 'delete_role':
      endpoint = `${baseUrl}/${encodeURIComponent(operation.roleId)}`;
      method = 'DELETE';
      payload = { expectedVersion: server.rolesVersion ?? 1 };
      break;
    case 'duplicate_role':
      endpoint = `${baseUrl}/${encodeURIComponent(operation.roleId)}/duplicate`;
      method = 'POST';
      payload = { expectedVersion: server.rolesVersion ?? 1 };
      break;
    case 'reorder_roles':
      endpoint = `${baseUrl}/reorder`;
      method = 'PUT';
      payload = {
        orderedRoleIds: operation.orderedRoleIds,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'assign_role':
      endpoint = `${baseUrl}/members/${encodeURIComponent(operation.userId)}/roles`;
      method = 'POST';
      payload = {
        roleId: operation.roleId,
        targetName: operation.targetName,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'remove_role':
      endpoint = `${baseUrl}/members/${encodeURIComponent(operation.userId)}/roles/${encodeURIComponent(operation.roleId)}`;
      method = 'DELETE';
      payload = {
        targetName: operation.targetName,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'bulk_update_roles':
      endpoint = `${baseUrl}/members/bulk-roles`;
      method = 'POST';
      payload = {
        userIds: operation.userIds,
        roleId: operation.roleId,
        action: operation.action,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'set_channel_overwrites':
      endpoint = `${baseUrl}/channels/${encodeURIComponent(operation.channelId)}/overwrites`;
      method = 'PUT';
      payload = {
        channelKind: operation.channelKind,
        overwrites: operation.overwrites,
        syncWithCategory: operation.syncWithCategory,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'sync_channel_permissions':
      endpoint = `${baseUrl}/channels/${encodeURIComponent(operation.channelId)}/sync`;
      method = 'POST';
      payload = {
        channelKind: operation.channelKind,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'reset_channel_permissions':
      endpoint = `${baseUrl}/channels/${encodeURIComponent(operation.channelId)}/reset`;
      method = 'POST';
      payload = {
        channelKind: operation.channelKind,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'set_category_overwrites':
      endpoint = `${baseUrl}/categories/${encodeURIComponent(operation.categoryId)}/overwrites`;
      method = 'PUT';
      payload = {
        overwrites: operation.overwrites,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
    case 'moderate_member':
      endpoint = `${baseUrl}/members/${encodeURIComponent(operation.targetUid)}/moderate`;
      method = 'POST';
      payload = {
        action: operation.action,
        targetName: operation.targetName,
        timeoutMinutes: operation.timeoutMinutes,
        reason: operation.reason,
        expectedVersion: server.rolesVersion ?? 1,
      };
      break;
  }

  try {
    const res = await callRolesEndpoint(endpoint, method, payload);
    if (res.ok) {
      const data = (await res.json()) as {
        server?: DiscordServer;
        createdRole?: ServerCustomRole;
        updatedRole?: ServerCustomRole;
        auditLogs?: ServerAuditLogEntry[];
        rolesVersion?: number;
      };
      if (data.server) {
        // Keep client local state synced cleanly via parent callback without re-triggering PATCH errors
        return {
          ok: true,
          server: data.server,
          createdRole: data.createdRole,
          updatedRole: data.updatedRole,
          auditLogs: data.auditLogs,
          rolesVersion: data.rolesVersion,
        };
      }
    } else if (res.status >= 400 && res.status < 500 && res.status !== 404) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };
      return {
        ok: false,
        error: errBody.error || 'Operation was denied by the server.',
        code: errBody.code,
      };
    }
  } catch {
    // Network unreachable — fall back to validated engine + direct Supabase save
  }

  const localResult = applyRoleOperation(server, actor, operation);
  if (!localResult.ok || !localResult.nextServer) {
    return {
      ok: false,
      error: localResult.error?.message || 'Role operation denied.',
      code: localResult.error?.code,
    };
  }
  await onSaveFallback(localResult.nextServer, server.inviteCode);
  return {
    ok: true,
    server: localResult.nextServer,
    createdRole: localResult.createdRole,
    updatedRole: localResult.updatedRole,
    auditLogs: localResult.auditLogs,
    rolesVersion: localResult.nextServer.rolesVersion,
  };
}

export async function fetchServerAuditLogs(
  serverId: string,
  filters: { action?: string; actor?: string } = {}
): Promise<{ logs: ServerAuditLogEntry[]; error?: string }> {
  const qs = new URLSearchParams();
  if (filters.action) qs.set('action', filters.action);
  if (filters.actor) qs.set('actor', filters.actor);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  try {
    const res = await callRolesEndpoint(
      `/api/roles/${encodeURIComponent(serverId)}/audit-logs${query}`,
      'GET'
    );
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      return { logs: [], error: err.error || 'Unable to load audit logs.' };
    }
    const data = (await res.json()) as { logs?: ServerAuditLogEntry[] };
    return { logs: data.logs ?? [] };
  } catch {
    return { logs: [], error: 'Audit log API unavailable.' };
  }
}

export async function evaluatePermissionsRemote(
  serverId: string,
  params: { userId?: string; channelId?: string; channelKind?: 'text' | 'voice' }
): Promise<EvaluatedChannelPermissions | null> {
  try {
    const res = await callRolesEndpoint(
      `/api/roles/${encodeURIComponent(serverId)}/evaluate`,
      'POST',
      params
    );
    if (!res.ok) return null;
    return (await res.json()) as EvaluatedChannelPermissions;
  } catch {
    return null;
  }
}

export type { PermissionOverwrite };
