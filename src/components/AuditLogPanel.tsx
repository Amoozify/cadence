import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Lock,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  DiscordServer,
  RoleAuditAction,
  ServerAuditLogEntry,
} from '../types/voice';
import { evaluateMemberPermissions } from '../lib/rolesEngine';
import { fetchServerAuditLogs } from '../lib/rolesApi';

interface AuditLogPanelProps {
  server: DiscordServer;
  selfUid: string;
  isHubPrivileged?: boolean;
}

const ACTION_BADGE_COLORS: Record<RoleAuditAction, string> = {
  role_created: 'bg-[#D1FAE5] text-[#065F46]',
  role_updated: 'bg-[#DBEAFE] text-[#1E40AF]',
  role_deleted: 'bg-[#FFE4E8] text-[#9F1239]',
  role_duplicated: 'bg-[#E0E7FF] text-[#3730A3]',
  role_permissions_changed: 'bg-[#FEF3C7] text-[#92400E]',
  role_positions_changed: 'bg-[#EDE9FE] text-[#5B21B6]',
  role_assigned: 'bg-[#D1FAE5] text-[#065F46]',
  role_removed: 'bg-[#FFE4E8] text-[#9F1239]',
  roles_bulk_updated: 'bg-[#A7F3D0] text-[#064E3B]',
  channel_permissions_changed: 'bg-[#CFFAFE] text-[#155E75]',
  category_permissions_changed: 'bg-[#E0F2FE] text-[#075985]',
  channel_permissions_synced: 'bg-[#D1FAE5] text-[#065F46]',
  channel_permissions_reset: 'bg-[#F1F5F9] text-[#334155]',
  member_kicked: 'bg-[#FED7AA] text-[#9A3412]',
  member_banned: 'bg-[#F43F5E] text-white',
  member_unbanned: 'bg-[#D1FAE5] text-[#065F46]',
  member_timed_out: 'bg-[#FEF3C7] text-[#92400E]',
  administrator_granted: 'bg-[#FDE047] text-[#11131C]',
  administrator_revoked: 'bg-[#F43F5E] text-white',
};

const ALL_ACTIONS: RoleAuditAction[] = [
  'role_created',
  'role_updated',
  'role_deleted',
  'role_duplicated',
  'role_permissions_changed',
  'role_positions_changed',
  'role_assigned',
  'role_removed',
  'roles_bulk_updated',
  'channel_permissions_changed',
  'category_permissions_changed',
  'channel_permissions_synced',
  'channel_permissions_reset',
  'member_kicked',
  'member_banned',
  'member_unbanned',
  'member_timed_out',
  'administrator_granted',
  'administrator_revoked',
];

export const AuditLogPanel: React.FC<AuditLogPanelProps> = ({
  server,
  selfUid,
  isHubPrivileged = false,
}) => {
  const actorEval = useMemo(
    () => evaluateMemberPermissions(server, selfUid, { isHubPrivileged }),
    [server, selfUid, isHubPrivileged]
  );

  const canView =
    isHubPrivileged ||
    actorEval.isOwner ||
    actorEval.isAdministrator ||
    Boolean(actorEval.effective.view_audit_log);

  const [logs, setLogs] = useState<ServerAuditLogEntry[]>(
    server.auditLogs ?? []
  );
  const [isLoading, setIsLoading] = useState(false);
  const [actionFilter, setActionFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLogs = async () => {
    if (!canView) return;
    setIsLoading(true);
    const res = await fetchServerAuditLogs(server.id, {
      action: actionFilter || undefined,
    });
    if (!res.error) {
      setLogs(res.logs.length > 0 ? res.logs : server.auditLogs ?? []);
    } else {
      setLogs(server.auditLogs ?? []);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    setLogs(server.auditLogs ?? []);
    void loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server.id, server.rolesVersion, actionFilter, canView]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (actionFilter && entry.action !== actionFilter) return false;
      if (!q) return true;
      return (
        (entry.actorName ?? '').toLowerCase().includes(q) ||
        entry.actorId.toLowerCase().includes(q) ||
        (entry.targetName ?? '').toLowerCase().includes(q) ||
        (entry.targetId ?? '').toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q)
      );
    });
  }, [logs, actionFilter, searchQuery]);

  if (!canView) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-8 text-center dark:border-[#323958] dark:bg-[#171B2A]">
        <Lock className="mb-2 h-6 w-6 text-[#F43F5E]" />
        <p className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
          Audit Log Restricted
        </p>
        <p className="mt-1 text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
          You need the View Audit Log or Administrator permission to view server audit logs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            <div>
              <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                Server Audit Log ({filteredLogs.length})
              </h3>
              <p className="text-[11px] font-medium text-[#3B4260] dark:text-[#8E98C2]">
                Chronological history of role, permission, overwrite, and moderation changes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={isLoading}
            className="ink-btn flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <div className="flex min-w-[180px] flex-1 items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1.5 dark:border-[#353D5E] dark:bg-[#151928]">
            <Search className="h-3.5 w-3.5 text-[#4B5270]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, target, or action..."
              className="w-full bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label="Filter audit action type"
            className="h-9 rounded-lg border-2 border-[#11131C] bg-white px-2.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
          >
            <option value="">All Actions</option>
            {ALL_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
          {filteredLogs.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-[#11131C]/20 py-10 text-center text-xs font-semibold text-[#4B5270] dark:border-[#353D5E] dark:text-[#8E98C2]">
              No audit log entries match your filters.
            </div>
          ) : (
            filteredLogs.map((entry) => {
              const expanded = expandedId === entry.id;
              const badgeCls =
                ACTION_BADGE_COLORS[entry.action] ??
                'bg-[#ECEEFF] text-[#11131C]';
              const hasDetails =
                entry.previousValues != null || entry.newValues != null;

              return (
                <div
                  key={entry.id}
                  className="rounded-xl border-2 border-[#11131C]/15 bg-white p-2.5 dark:border-[#353D5E] dark:bg-[#151928]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(expanded ? null : entry.id)
                    }
                    className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      {hasDetails ? (
                        expanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#4B5270]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#4B5270]" />
                        )
                      ) : (
                        <span className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span
                        className={`rounded border border-[#11131C]/20 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase ${badgeCls}`}
                      >
                        {entry.action.replace(/_/g, ' ')}
                      </span>
                      <span className="truncate text-xs font-bold text-[#11131C] dark:text-[#F1F4FF]">
                        {entry.actorName || entry.actorId}
                        {entry.targetName || entry.targetId ? (
                          <span className="font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                            {' '}
                            → {entry.targetName || entry.targetId}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </button>

                  {entry.reason && (
                    <p className="mt-1 pl-6 text-[11px] font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                      Reason: {entry.reason}
                    </p>
                  )}

                  {expanded && hasDetails && (
                    <div className="mt-2 grid gap-2 border-t border-[#11131C]/10 pt-2 sm:grid-cols-2 dark:border-[#353D5E]">
                      <div>
                        <p className="mb-1 font-mono text-[9px] font-extrabold uppercase text-[#9F1239] dark:text-[#FDA4AF]">
                          Previous
                        </p>
                        <pre className="max-h-40 overflow-auto rounded-lg bg-[#F6F8FF] p-2 font-mono text-[10px] text-[#11131C] dark:bg-[#1E2336] dark:text-[#CBD3F2]">
                          {JSON.stringify(entry.previousValues ?? {}, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 font-mono text-[9px] font-extrabold uppercase text-[#065F46] dark:text-[#A7F3D0]">
                          New
                        </p>
                        <pre className="max-h-40 overflow-auto rounded-lg bg-[#F6F8FF] p-2 font-mono text-[10px] text-[#11131C] dark:bg-[#1E2336] dark:text-[#CBD3F2]">
                          {JSON.stringify(entry.newValues ?? {}, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
