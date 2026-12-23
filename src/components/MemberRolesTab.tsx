import React, { useMemo, useState } from 'react';
import {
  Ban,
  ChevronDown,
  ChevronRight,
  Clock,
  History,
  Plus,
  Search,
  ShieldAlert,
  UserMinus,
  X,
} from 'lucide-react';
import type {
  DiscordServer,
  MemberPresence,
  ServerCustomRole,
} from '../types/voice';
import {
  canActorAssignSpecificRole,
  canActorManageMember,
  ensureServerRoles,
  evaluateMemberPermissions,
  getMemberHighestRole,
  getMemberRoles,
} from '../lib/rolesEngine';
import { executeRoleOperation } from '../lib/rolesApi';
import { HubRoleBadge } from './OwnerBadge';

interface MemberRolesTabProps {
  server: DiscordServer;
  members: MemberPresence[];
  selfUid: string;
  selfName?: string;
  isHubPrivileged?: boolean;
  isDefaultCommunity: boolean;
  onServerUpdated: (nextServer: DiscordServer) => void;
  onSaveFallback: (
    nextServer: DiscordServer,
    prevInviteCode: string
  ) => Promise<void> | void;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
}

function formatRemainingTimeout(untilMs: number): string {
  const diffMs = Math.max(0, untilMs - Date.now());
  const mins = Math.ceil(diffMs / 60000);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  return `${mins}m`;
}

export const MemberRolesTab: React.FC<MemberRolesTabProps> = ({
  server,
  members,
  selfUid,
  selfName,
  isHubPrivileged = false,
  isDefaultCommunity,
  onServerUpdated,
  onSaveFallback,
  onNotify,
  onError,
}) => {
  const { roles: hydratedRoles } = useMemo(
    () => ensureServerRoles(server),
    [server]
  );
  const customRoles = useMemo(
    () => hydratedRoles.filter((r) => !r.isEveryone),
    [hydratedRoles]
  );

  const actor = useMemo(
    () => ({ uid: selfUid, name: selfName, isHubPrivileged }),
    [selfUid, selfName, isHubPrivileged]
  );
  const actorEval = useMemo(
    () => evaluateMemberPermissions(server, selfUid, { isHubPrivileged }),
    [server, selfUid, isHubPrivileged]
  );

  const canAssignAny =
    isHubPrivileged ||
    actorEval.isOwner ||
    actorEval.isAdministrator ||
    Boolean(actorEval.effective.manage_roles) ||
    Boolean(actorEval.effective.assign_roles);
  const canKick =
    isHubPrivileged ||
    actorEval.isOwner ||
    actorEval.isAdministrator ||
    Boolean(actorEval.effective.kick_members);
  const canBan =
    isHubPrivileged ||
    actorEval.isOwner ||
    actorEval.isAdministrator ||
    Boolean(actorEval.effective.ban_members);
  const canTimeout =
    isHubPrivileged ||
    actorEval.isOwner ||
    actorEval.isAdministrator ||
    Boolean(actorEval.effective.timeout_members);

  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set());
  const [bulkRoleId, setBulkRoleId] = useState<string>(customRoles[0]?.id ?? '');
  const [pickerMemberUid, setPickerMemberUid] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const humanMembers = useMemo(
    () =>
      members.filter(
        (m) =>
          !m.isBot &&
          (server.isPublic ||
            m.uid === server.ownerId ||
            server.memberIds.includes(m.uid))
      ),
    [members, server.isPublic, server.ownerId, server.memberIds]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return humanMembers.filter((m) => {
      if (q) {
        const hit =
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          m.uid.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (roleFilter === 'all') return true;
      const memberRoleIds = getMemberRoles(server, m.uid).map((r) => r.id);
      if (roleFilter === 'none') return memberRoleIds.length === 0;
      return memberRoleIds.includes(roleFilter);
    });
  }, [humanMembers, memberSearch, roleFilter, server]);

  const assignableRoles = useMemo(
    () =>
      customRoles.filter((r) =>
        canActorAssignSpecificRole(server, selfUid, r, 'assign', isHubPrivileged)
      ),
    [customRoles, server, selfUid, isHubPrivileged]
  );

  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const toggleSelectedUid = (uid: string) => {
    setSelectedUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const handleToggleRole = async (
    member: MemberPresence,
    role: ServerCustomRole,
    hasRole: boolean
  ) => {
    setIsBusy(true);
    setLocalError(null);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: hasRole ? 'remove_role' : 'assign_role',
        expectedVersion: server.rolesVersion ?? 1,
        userId: member.uid,
        roleId: role.id,
        targetName: member.displayName,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not update member role.');
      return;
    }
    onServerUpdated(res.server);
    onNotify?.(
      hasRole
        ? `Removed ${role.name} from ${member.displayName}.`
        : `Assigned ${role.name} to ${member.displayName}.`
    );
  };

  const handleBulkAction = async (action: 'assign' | 'remove') => {
    const roleId = bulkRoleId || assignableRoles[0]?.id;
    if (!roleId || selectedUids.size === 0) return;
    setIsBusy(true);
    setLocalError(null);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'bulk_update_roles',
        expectedVersion: server.rolesVersion ?? 1,
        userIds: Array.from(selectedUids),
        roleId,
        action,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Bulk role update failed.');
      return;
    }
    onServerUpdated(res.server);
    const roleName = customRoles.find((r) => r.id === roleId)?.name ?? 'role';
    onNotify?.(
      action === 'assign'
        ? `Assigned ${roleName} to ${selectedUids.size} member(s).`
        : `Removed ${roleName} from ${selectedUids.size} member(s).`
    );
    setSelectedUids(new Set());
  };

  const handleModerate = async (
    targetUid: string,
    action: 'kick' | 'ban' | 'unban' | 'timeout' | 'clear_timeout',
    targetName?: string,
    timeoutMinutes?: number
  ) => {
    setIsBusy(true);
    setLocalError(null);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'moderate_member',
        expectedVersion: server.rolesVersion ?? 1,
        targetUid,
        targetName,
        action,
        timeoutMinutes,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Moderation action denied.');
      return;
    }
    onServerUpdated(res.server);
    onNotify?.(
      action === 'timeout'
        ? `Timed out ${targetName || targetUid} for ${timeoutMinutes}m.`
        : action === 'clear_timeout'
        ? 'Timeout cleared.'
        : action === 'kick'
        ? `${targetName || targetUid} kicked.`
        : action === 'ban'
        ? `${targetName || targetUid} banned.`
        : 'User unbanned.'
    );
  };

  const historyEntries = server.roleAssignmentHistory ?? [];

  return (
    <div className="space-y-4">
      {localError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-2 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
          <span>{localError}</span>
          <button type="button" onClick={() => setLocalError(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
        {/* Header & Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              Members ({humanMembers.length})
            </h3>
            <p className="text-[11px] font-medium text-[#3B4260] dark:text-[#8E98C2]">
              Assign multiple roles, filter by role, bulk-edit, or moderate members.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1 dark:border-[#353D5E] dark:bg-[#151928]">
              <Search className="h-3.5 w-3.5 text-[#4B5270] dark:text-[#8E98C2]" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search members..."
                className="w-32 bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter members by role"
              className="h-8 rounded-lg border-2 border-[#11131C] bg-white px-2 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
            >
              <option value="all">All Roles</option>
              <option value="none">No Custom Role</option>
              {customRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bulk Actions Toolbar */}
        {canAssignAny && selectedUids.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#D0D6FF] px-3 py-2 dark:border-[#8B95FF] dark:bg-[#242A42]">
            <span className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              {selectedUids.size} member{selectedUids.size === 1 ? '' : 's'} selected
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={bulkRoleId || assignableRoles[0]?.id || ''}
                onChange={(e) => setBulkRoleId(e.target.value)}
                aria-label="Bulk target role"
                className="h-7 rounded-md border-[1.5px] border-[#11131C] bg-white px-2 text-[11px] font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
              >
                {assignableRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isBusy || assignableRoles.length === 0}
                onClick={() => void handleBulkAction('assign')}
                className="rounded-md border-[1.5px] border-[#11131C] bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C]"
              >
                Bulk Assign
              </button>
              <button
                type="button"
                disabled={isBusy || assignableRoles.length === 0}
                onClick={() => void handleBulkAction('remove')}
                className="rounded-md border-[1.5px] border-[#11131C] bg-[#FFE4E8] px-2.5 py-1 text-[11px] font-extrabold text-[#9F1239]"
              >
                Bulk Remove
              </button>
              <button
                type="button"
                onClick={() => setSelectedUids(new Set())}
                className="px-1.5 text-[11px] font-bold text-[#3B4260] dark:text-[#B8C1E6]"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Member List */}
        <div className="mt-3 space-y-2">
          {filteredMembers.length === 0 ? (
            <p className="py-5 text-center text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
              No matching members found.
            </p>
          ) : (
            filteredMembers.map((member) => {
              const isSrvOwner = member.uid === server.ownerId;
              const memberRoles = getMemberRoles(server, member.uid);
              const highestRole = getMemberHighestRole(server, member.uid);
              const timeoutUntil = server.timeouts?.[member.uid] ?? 0;
              const isTimedOut = timeoutUntil > Date.now();
              const canModerateTarget = canActorManageMember(
                server,
                selfUid,
                member.uid,
                isHubPrivileged
              );
              const isProtected =
                isSrvOwner ||
                member.isOwner ||
                member.hubRole === 'owner' ||
                member.hubRole === 'manager' ||
                member.uid === selfUid;
              const isPickerOpen = pickerMemberUid === member.uid;

              return (
                <div
                  key={member.uid}
                  className="rounded-xl border-2 border-[#11131C]/20 bg-white p-2.5 dark:border-[#353D5E] dark:bg-[#151928]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {canAssignAny && (
                        <input
                          type="checkbox"
                          checked={selectedUids.has(member.uid)}
                          onChange={() => toggleSelectedUid(member.uid)}
                          aria-label={`Select ${member.displayName}`}
                          className="h-4 w-4 shrink-0 accent-[#4B55F6]"
                        />
                      )}
                      <img
                        src={member.avatar}
                        alt={member.displayName}
                        className="h-9 w-9 shrink-0 rounded-full border-[1.5px] border-[#11131C] bg-white object-cover dark:border-[#07090E]"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            style={{
                              color:
                                highestRole && !isSrvOwner
                                  ? highestRole.color
                                  : undefined,
                            }}
                            className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                          >
                            {member.displayName}
                          </span>
                          <HubRoleBadge
                            role={member.hubRole}
                            isOwner={member.isOwner}
                            size="xs"
                          />
                          {isSrvOwner && (
                            <span className="rounded border border-[#11131C] bg-[#FDE047] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
                              OWNER
                            </span>
                          )}
                          {isTimedOut && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#11131C] bg-[#F59E0B] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
                              <Clock className="h-2.5 w-2.5" />
                              {formatRemainingTimeout(timeoutUntil)}
                            </span>
                          )}
                        </div>
                        <p className="truncate font-mono text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                          @{member.username}
                        </p>

                        {/* Multi-role pills */}
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {memberRoles.map((r) => {
                            const canRemove = canActorAssignSpecificRole(
                              server,
                              selfUid,
                              r,
                              'remove',
                              isHubPrivileged
                            );
                            return (
                              <span
                                key={r.id}
                                style={{ borderColor: r.color }}
                                className="inline-flex items-center gap-1 rounded-md border bg-[#F6F8FF] px-1.5 py-0.5 text-[10px] font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                              >
                                <span
                                  style={{ backgroundColor: r.color }}
                                  className="h-2 w-2 rounded-full"
                                />
                                {r.icon && (
                                  <span className="text-[10px] leading-none">
                                    {r.icon.startsWith('https://') ? '' : r.icon}
                                  </span>
                                )}
                                <span>{r.name}</span>
                                {canRemove && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleToggleRole(member, r, true)
                                    }
                                    aria-label={`Remove ${r.name} from ${member.displayName}`}
                                    className="ml-0.5 text-[#4B5270] hover:text-[#F43F5E]"
                                  >
                                    <X className="h-2.5 w-2.5" />
                                  </button>
                                )}
                              </span>
                            );
                          })}
                          {canAssignAny && assignableRoles.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPickerMemberUid(
                                  isPickerOpen ? null : member.uid
                                )
                              }
                              className="inline-flex items-center gap-0.5 rounded-md border border-dashed border-[#4B55F6] px-1.5 py-0.5 text-[10px] font-extrabold text-[#4B55F6] hover:bg-[#4B55F6]/10 dark:text-[#8B95FF]"
                            >
                              <Plus className="h-2.5 w-2.5" />
                              <span>Role</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Hierarchy-enforced moderation controls */}
                    {canModerateTarget && !isProtected && (canTimeout || canKick || canBan) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canTimeout &&
                          (isTimedOut ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleModerate(
                                  member.uid,
                                  'clear_timeout',
                                  member.displayName
                                )
                              }
                              className="rounded-md border-[1.5px] border-[#11131C] bg-[#48E58B] px-2 py-1 text-[10px] font-extrabold text-[#11131C]"
                            >
                              Clear Timeout
                            </button>
                          ) : (
                            <select
                              value=""
                              disabled={isBusy}
                              onChange={(e) => {
                                const mins = Number(e.target.value);
                                if (mins > 0) {
                                  void handleModerate(
                                    member.uid,
                                    'timeout',
                                    member.displayName,
                                    mins
                                  );
                                }
                              }}
                              aria-label={`Timeout ${member.displayName}`}
                              className="h-7 rounded-md border-[1.5px] border-[#11131C] bg-[#FEF3C7] px-2 text-[11px] font-extrabold text-[#92400E] dark:border-[#92400E]/60 dark:bg-[#451A03] dark:text-[#FDE68A]"
                            >
                              <option value="">Timeout...</option>
                              <option value="5">5 mins</option>
                              <option value="15">15 mins</option>
                              <option value="60">1 hour</option>
                              <option value="1440">24 hours</option>
                            </select>
                          ))}

                        {canKick && !isDefaultCommunity && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerate(
                                member.uid,
                                'kick',
                                member.displayName
                              )
                            }
                            className="flex h-7 items-center gap-1 rounded-md border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-2 text-[11px] font-extrabold text-[#11131C] hover:bg-[#FED7AA] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                          >
                            <UserMinus className="h-3 w-3" />
                            <span>Kick</span>
                          </button>
                        )}

                        {canBan && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerate(
                                member.uid,
                                'ban',
                                member.displayName
                              )
                            }
                            className="flex h-7 items-center gap-1 rounded-md border-[1.5px] border-[#11131C] bg-[#F43F5E] px-2 text-[11px] font-extrabold text-white hover:bg-[#E11D48] dark:border-[#07090E]"
                          >
                            <Ban className="h-3 w-3" />
                            <span>Ban</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Multi-Role Assignment Popover */}
                  {isPickerOpen && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#11131C]/10 pt-2 dark:border-[#353D5E]">
                      {assignableRoles.map((r) => {
                        const hasRole = memberRoles.some((mr) => mr.id === r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleToggleRole(member, r, hasRole)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border-[1.5px] px-2 py-1 text-[11px] font-bold transition-colors ${
                              hasRole
                                ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                                : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#11131C] hover:border-[#4B55F6] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                            }`}
                          >
                            <span
                              style={{ backgroundColor: r.color }}
                              className="h-2.5 w-2.5 rounded-full border border-black/20"
                            />
                            <span>{r.name}</span>
                            {hasRole && <span>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Banned Users Section */}
      {canBan && (
        <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#F43F5E]" />
            <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
              Banned Users ({(server.bannedIds ?? []).length})
            </h3>
          </div>
          {(server.bannedIds ?? []).length === 0 ? (
            <p className="mt-2 text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
              No banned users in this server.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {(server.bannedIds ?? []).map((bannedUid) => {
                const profile = members.find((m) => m.uid === bannedUid);
                return (
                  <li
                    key={bannedUid}
                    className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C]/20 bg-white px-3 py-2 dark:border-[#353D5E] dark:bg-[#151928]"
                  >
                    <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      {profile
                        ? `${profile.displayName} (@${profile.username})`
                        : bannedUid}
                    </p>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleModerate(
                          bannedUid,
                          'unban',
                          profile?.displayName
                        )
                      }
                      className="ink-btn rounded-lg bg-[#48E58B] px-3 py-1 text-[11px] font-extrabold text-[#11131C]"
                    >
                      Unban
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Collapsible Role Assignment History */}
      <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="flex items-center gap-2 font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
            <History className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            <span>Role Assignment History ({historyEntries.length})</span>
          </span>
          {showHistory ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        {showHistory && (
          <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto">
            {historyEntries.length === 0 ? (
              <p className="text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
                No role changes recorded yet.
              </p>
            ) : (
              historyEntries.map((entry) => {
                const target = members.find((m) => m.uid === entry.userId);
                return (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#11131C]/15 bg-white px-2.5 py-1.5 text-[11px] dark:border-[#353D5E] dark:bg-[#151928]"
                  >
                    <span className="font-semibold text-[#11131C] dark:text-[#F1F4FF]">
                      <strong>{entry.actorName || entry.actorId}</strong>{' '}
                      <span
                        className={
                          entry.action === 'assigned'
                            ? 'text-[#059669]'
                            : 'text-[#E11D48]'
                        }
                      >
                        {entry.action}
                      </span>{' '}
                      <strong>{entry.roleName}</strong>{' '}
                      {entry.action === 'assigned' ? 'to' : 'from'}{' '}
                      <strong>{target?.displayName || entry.userId}</strong>
                    </span>
                    <span className="font-mono text-[10px] text-[#4B5270] dark:text-[#8E98C2]">
                      {new Date(entry.timestamp).toLocaleString()}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
