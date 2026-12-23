import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  GripVertical,
  Lock,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DiscordServer,
  MemberPresence,
  ServerCustomRole,
} from '../types/voice';
import {
  PERMISSION_CATEGORIES,
  PERMISSION_DEFINITIONS,
  ROLE_COLOR_PRESETS,
  ROLE_ICON_PRESETS,
  getPermissionsForCategory,
  type PermissionCategoryId,
  type PermissionKey,
} from '../lib/rolesPermissions';
import {
  canActorAssignSpecificRole,
  canActorManageSpecificRole,
  ensureServerRoles,
  evaluateMemberPermissions,
  getMemberRoleIds,
  getRoleMemberCount,
} from '../lib/rolesEngine';
import { executeRoleOperation } from '../lib/rolesApi';

interface RolesManagerPanelProps {
  server: DiscordServer;
  members: MemberPresence[];
  selfUid: string;
  selfName?: string;
  isHubPrivileged?: boolean;
  onServerUpdated: (nextServer: DiscordServer) => void;
  onSaveFallback: (
    nextServer: DiscordServer,
    prevInviteCode: string
  ) => Promise<void> | void;
  onNotify?: (message: string) => void;
  onError?: (message: string) => void;
}

type EditorTab = 'display' | 'permissions' | 'members' | 'advanced';

export const RolesManagerPanel: React.FC<RolesManagerPanelProps> = ({
  server,
  members,
  selfUid,
  selfName,
  isHubPrivileged = false,
  onServerUpdated,
  onSaveFallback,
  onNotify,
  onError,
}) => {
  const { roles: hydratedRoles, userRoleIds } = useMemo(
    () => ensureServerRoles(server),
    [server]
  );

  const actor = useMemo(
    () => ({ uid: selfUid, name: selfName, isHubPrivileged }),
    [selfUid, selfName, isHubPrivileged]
  );

  const actorEval = useMemo(
    () => evaluateMemberPermissions(server, selfUid, { isHubPrivileged }),
    [server, selfUid, isHubPrivileged]
  );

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

  const humanMemberIds = useMemo(
    () => humanMembers.map((m) => m.uid),
    [humanMembers]
  );

  const [roleSearch, setRoleSearch] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    () => hydratedRoles[0]?.id ?? ''
  );
  const [editorTab, setEditorTab] = useState<EditorTab>('display');
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Drag & drop state
  const [draggedRoleId, setDraggedRoleId] = useState<string | null>(null);
  const [dragOverRoleId, setDragOverRoleId] = useState<string | null>(null);

  // Create role modal/inline form
  const [showCreate, setShowCreate] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#4B55F6');

  // Permission tab search & filter
  const [permSearch, setPermSearch] = useState('');
  const [activePermCategory, setActivePermCategory] = useState<
    PermissionCategoryId | 'all'
  >('all');

  // Members tab search & add
  const [memberSearch, setMemberSearch] = useState('');
  const [addMemberQuery, setAddMemberQuery] = useState('');

  const selectedRole: ServerCustomRole | undefined = useMemo(() => {
    return (
      hydratedRoles.find((r) => r.id === selectedRoleId) ?? hydratedRoles[0]
    );
  }, [hydratedRoles, selectedRoleId]);

  // Editable draft for the selected role
  const [draftName, setDraftName] = useState('');
  const [draftColor, setDraftColor] = useState('#4B55F6');
  const [draftIcon, setDraftIcon] = useState('');
  const [draftHoisted, setDraftHoisted] = useState(false);
  const [draftMentionable, setDraftMentionable] = useState(true);
  const [draftAssignable, setDraftAssignable] = useState(true);
  const [draftDefault, setDraftDefault] = useState(false);
  const [draftPerms, setDraftPerms] = useState<Set<PermissionKey>>(new Set());

  useEffect(() => {
    if (!selectedRole) return;
    setDraftName(selectedRole.name);
    setDraftColor(selectedRole.color);
    setDraftIcon(selectedRole.icon ?? '');
    setDraftHoisted(Boolean(selectedRole.isHoisted));
    setDraftMentionable(Boolean(selectedRole.isMentionable));
    setDraftAssignable(selectedRole.isAssignable !== false);
    setDraftDefault(Boolean(selectedRole.isDefault));
    setDraftPerms(new Set(selectedRole.permissions as PermissionKey[]));
    setConfirmDelete(false);
    setLocalError(null);
  }, [selectedRole?.id, selectedRole?.updatedAt, selectedRole?.version]);

  const canEditSelected = useMemo(() => {
    if (!selectedRole) return false;
    if (selectedRole.isEveryone) {
      return (
        isHubPrivileged ||
        actorEval.isOwner ||
        actorEval.isAdministrator ||
        Boolean(actorEval.effective.manage_roles) ||
        Boolean(actorEval.effective.manage_permissions)
      );
    }
    return canActorManageSpecificRole(
      server,
      selfUid,
      selectedRole,
      isHubPrivileged
    );
  }, [selectedRole, isHubPrivileged, actorEval, server, selfUid]);

  const canAssignSelected = useMemo(() => {
    if (!selectedRole || selectedRole.isEveryone) return false;
    return canActorAssignSpecificRole(
      server,
      selfUid,
      selectedRole,
      'assign',
      isHubPrivileged
    );
  }, [selectedRole, server, selfUid, isHubPrivileged]);

  const canRemoveSelected = useMemo(() => {
    if (!selectedRole || selectedRole.isEveryone) return false;
    return canActorAssignSpecificRole(
      server,
      selfUid,
      selectedRole,
      'remove',
      isHubPrivileged
    );
  }, [selectedRole, server, selfUid, isHubPrivileged]);

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedRole) return false;
    if (draftName.trim() !== selectedRole.name) return true;
    if (draftColor.toUpperCase() !== selectedRole.color.toUpperCase()) return true;
    if ((draftIcon.trim() || '') !== (selectedRole.icon ?? '')) return true;
    if (draftHoisted !== Boolean(selectedRole.isHoisted)) return true;
    if (draftMentionable !== Boolean(selectedRole.isMentionable)) return true;
    if (draftAssignable !== (selectedRole.isAssignable !== false)) return true;
    if (draftDefault !== Boolean(selectedRole.isDefault)) return true;
    const origSet = new Set(selectedRole.permissions);
    if (origSet.size !== draftPerms.size) return true;
    for (const p of draftPerms) {
      if (!origSet.has(p)) return true;
    }
    return false;
  }, [
    selectedRole,
    draftName,
    draftColor,
    draftIcon,
    draftHoisted,
    draftMentionable,
    draftAssignable,
    draftDefault,
    draftPerms,
  ]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return hydratedRoles;
    return hydratedRoles.filter((r) => r.name.toLowerCase().includes(q));
  }, [hydratedRoles, roleSearch]);

  const canGrantPermission = (key: PermissionKey): boolean => {
    if (selectedRole?.isEveryone && key === 'administrator') return false;
    if (isHubPrivileged || actorEval.isOwner || actorEval.isAdministrator) {
      return true;
    }
    if (key === 'administrator') return false;
    return Boolean(actorEval.effective[key]);
  };

  const reportError = (msg: string) => {
    setLocalError(msg);
    onError?.(msg);
  };

  const reportSuccess = (msg: string) => {
    setLocalError(null);
    onNotify?.(msg);
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newRoleName.trim();
    if (cleanName.length < 1) {
      reportError('Please enter a role name.');
      return;
    }
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'create_role',
        expectedVersion: server.rolesVersion ?? 1,
        payload: {
          name: cleanName,
          color: newRoleColor,
          isHoisted: false,
          isMentionable: true,
          isAssignable: true,
          isDefault: false,
          permissions: [],
        },
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not create role.');
      return;
    }
    onServerUpdated(res.server);
    if (res.createdRole) {
      setSelectedRoleId(res.createdRole.id);
    }
    setNewRoleName('');
    setShowCreate(false);
    setEditorTab('display');
    reportSuccess(`Created role "${cleanName}".`);
  };

  const handleSaveRole = async () => {
    if (!selectedRole) return;
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'update_role',
        expectedVersion: server.rolesVersion ?? 1,
        roleId: selectedRole.id,
        payload: {
          name: selectedRole.isEveryone ? '@everyone' : draftName.trim(),
          color: draftColor,
          icon: draftIcon.trim() || null,
          isHoisted: selectedRole.isEveryone ? false : draftHoisted,
          isMentionable: draftMentionable,
          isAssignable: selectedRole.isEveryone ? false : draftAssignable,
          isDefault: selectedRole.isEveryone ? true : draftDefault,
          permissions: Array.from(draftPerms),
        },
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not save role changes.');
      return;
    }
    onServerUpdated(res.server);
    reportSuccess(`Saved "${selectedRole.isEveryone ? '@everyone' : draftName.trim()}".`);
  };

  const handleDuplicateRole = async () => {
    if (!selectedRole) return;
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'duplicate_role',
        expectedVersion: server.rolesVersion ?? 1,
        roleId: selectedRole.id,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not duplicate role.');
      return;
    }
    onServerUpdated(res.server);
    if (res.createdRole) {
      setSelectedRoleId(res.createdRole.id);
    }
    reportSuccess(`Duplicated "${selectedRole.name}".`);
  };

  const handleDeleteRole = async () => {
    if (!selectedRole) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'delete_role',
        expectedVersion: server.rolesVersion ?? 1,
        roleId: selectedRole.id,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not delete role.');
      setConfirmDelete(false);
      return;
    }
    onServerUpdated(res.server);
    const nextFirst = res.server.roles?.[0]?.id ?? '';
    setSelectedRoleId(nextFirst);
    setConfirmDelete(false);
    reportSuccess(`Deleted role "${selectedRole.name}".`);
  };

  const handleReorderRoles = async (orderedNonEveryoneIds: string[]) => {
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'reorder_roles',
        expectedVersion: server.rolesVersion ?? 1,
        orderedRoleIds: orderedNonEveryoneIds,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Unable to reorder roles.');
      return;
    }
    onServerUpdated(res.server);
    reportSuccess('Role hierarchy updated.');
  };

  const moveRoleByOffset = (roleId: string, delta: -1 | 1) => {
    const nonEveryone = hydratedRoles
      .filter((r) => !r.isEveryone)
      .map((r) => r.id);
    const idx = nonEveryone.indexOf(roleId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= nonEveryone.length) return;
    const next = [...nonEveryone];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    void handleReorderRoles(next);
  };

  const handleDropOnRole = (targetRoleId: string) => {
    setDragOverRoleId(null);
    if (!draggedRoleId || draggedRoleId === targetRoleId) {
      setDraggedRoleId(null);
      return;
    }
    const nonEveryone = hydratedRoles
      .filter((r) => !r.isEveryone)
      .map((r) => r.id);
    const fromIdx = nonEveryone.indexOf(draggedRoleId);
    const toIdx = nonEveryone.indexOf(targetRoleId);
    setDraggedRoleId(null);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...nonEveryone];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    void handleReorderRoles(next);
  };

  const handleAssignMember = async (member: MemberPresence) => {
    if (!selectedRole) return;
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'assign_role',
        expectedVersion: server.rolesVersion ?? 1,
        userId: member.uid,
        roleId: selectedRole.id,
        targetName: member.displayName,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not assign role.');
      return;
    }
    onServerUpdated(res.server);
    reportSuccess(`Assigned ${selectedRole.name} to ${member.displayName}.`);
  };

  const handleRemoveMember = async (member: MemberPresence) => {
    if (!selectedRole) return;
    setIsBusy(true);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'remove_role',
        expectedVersion: server.rolesVersion ?? 1,
        userId: member.uid,
        roleId: selectedRole.id,
        targetName: member.displayName,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      reportError(res.error || 'Could not remove role.');
      return;
    }
    onServerUpdated(res.server);
    reportSuccess(`Removed ${selectedRole.name} from ${member.displayName}.`);
  };

  const togglePermission = (key: PermissionKey) => {
    if (!canEditSelected || !canGrantPermission(key)) return;
    setDraftPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const setCategoryPermissions = (
    catId: PermissionCategoryId | 'all',
    grant: boolean
  ) => {
    if (!canEditSelected) return;
    const defs =
      catId === 'all'
        ? PERMISSION_DEFINITIONS
        : getPermissionsForCategory(catId);
    setDraftPerms((prev) => {
      const next = new Set(prev);
      for (const def of defs) {
        if (def.key === 'administrator' && grant) continue; // require explicit toggle for admin
        if (!canGrantPermission(def.key)) continue;
        if (grant) next.add(def.key);
        else next.delete(def.key);
      }
      return next;
    });
  };

  const assignedMembers = useMemo(() => {
    if (!selectedRole) return [];
    const list = selectedRole.isEveryone
      ? humanMembers
      : humanMembers.filter((m) =>
          (userRoleIds[m.uid] ?? getMemberRoleIds(server, m.uid)).includes(
            selectedRole.id
          )
        );
    const q = memberSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
    );
  }, [selectedRole, humanMembers, userRoleIds, server, memberSearch]);

  const unassignedMembers = useMemo(() => {
    if (!selectedRole || selectedRole.isEveryone) return [];
    const q = addMemberQuery.trim().toLowerCase();
    return humanMembers.filter((m) => {
      const hasRole = (userRoleIds[m.uid] ?? []).includes(selectedRole.id);
      if (hasRole) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
      );
    });
  }, [selectedRole, humanMembers, userRoleIds, addMemberQuery]);

  const visibleCategories = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const cats =
      activePermCategory === 'all'
        ? PERMISSION_CATEGORIES
        : PERMISSION_CATEGORIES.filter((c) => c.id === activePermCategory);
    return cats
      .map((cat) => ({
        ...cat,
        perms: getPermissionsForCategory(cat.id).filter((p) => {
          if (!q) return true;
          return (
            p.label.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.key.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((c) => c.perms.length > 0);
  }, [permSearch, activePermCategory]);

  const renderRoleIcon = (icon?: string) => {
    if (!icon) return null;
    if (icon.startsWith('https://')) {
      return (
        <img
          src={icon}
          alt=""
          className="h-4 w-4 rounded-sm object-cover"
        />
      );
    }
    return <span className="text-xs leading-none">{icon}</span>;
  };

  return (
    <div className="space-y-4">
      {localError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-2 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{localError}</span>
          </span>
          <button
            type="button"
            onClick={() => setLocalError(null)}
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Role List Sidebar */}
        <div className="flex flex-col rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wide text-[#11131C] dark:text-[#F1F4FF]">
              Roles ({hydratedRoles.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              disabled={isBusy}
              className="ink-btn flex items-center gap-1 rounded-lg bg-[#4B55F6] px-2.5 py-1 text-[11px] font-extrabold text-white disabled:opacity-50"
            >
              <Plus className="h-3 w-3" />
              <span>New</span>
            </button>
          </div>

          {showCreate && (
            <form
              onSubmit={(e) => void handleCreateRole(e)}
              className="mt-2.5 space-y-2 rounded-xl border-2 border-[#11131C]/20 bg-white p-2.5 dark:border-[#353D5E] dark:bg-[#151928]"
            >
              <input
                type="text"
                autoFocus
                maxLength={40}
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="Role name (e.g. Events)"
                className="h-8 w-full rounded-md border-[1.5px] border-[#11131C] bg-[#F6F8FF] px-2 text-xs font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              />
              <div className="flex flex-wrap gap-1">
                {ROLE_COLOR_PRESETS.slice(0, 8).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewRoleColor(c)}
                    aria-label={`Select color ${c}`}
                    style={{ backgroundColor: c }}
                    className={`h-5 w-5 rounded-full border-2 ${
                      newRoleColor === c
                        ? 'scale-110 border-[#11131C] dark:border-white'
                        : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md px-2 py-1 text-[11px] font-bold text-[#4B5270] dark:text-[#8E98C2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="ink-btn rounded-md bg-[#48E58B] px-2.5 py-1 text-[11px] font-extrabold text-[#11131C]"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C]/30 bg-white px-2 py-1 dark:border-[#353D5E] dark:bg-[#151928]">
            <Search className="h-3.5 w-3.5 text-[#4B5270] dark:text-[#8E98C2]" />
            <input
              type="text"
              value={roleSearch}
              onChange={(e) => setRoleSearch(e.target.value)}
              placeholder="Search roles..."
              className="w-full bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
            />
          </div>

          <p className="mt-2 text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
            Drag roles to reorder hierarchy. Higher roles override lower ones.
          </p>

          <ul className="mt-2 max-h-[420px] space-y-1.5 overflow-y-auto pr-0.5">
            {filteredRoles.map((role) => {
              const isSelected = selectedRole?.id === role.id;
              const count = getRoleMemberCount(server, role.id, humanMemberIds);
              const canDrag =
                !role.isEveryone &&
                canActorManageSpecificRole(
                  server,
                  selfUid,
                  role,
                  isHubPrivileged
                );
              const isDragTarget =
                dragOverRoleId === role.id && draggedRoleId !== role.id;

              return (
                <li
                  key={role.id}
                  draggable={canDrag}
                  onDragStart={() => canDrag && setDraggedRoleId(role.id)}
                  onDragOver={(e) => {
                    if (!draggedRoleId || role.isEveryone) return;
                    e.preventDefault();
                    setDragOverRoleId(role.id);
                  }}
                  onDragLeave={() => setDragOverRoleId(null)}
                  onDrop={(e) => {
                    if (!role.isEveryone) {
                      e.preventDefault();
                      handleDropOnRole(role.id);
                    }
                  }}
                  onDragEnd={() => {
                    setDraggedRoleId(null);
                    setDragOverRoleId(null);
                  }}
                  className={`group flex items-center gap-1.5 rounded-xl border-2 px-2 py-1.5 transition-all ${
                    isSelected
                      ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF]'
                      : isDragTarget
                      ? 'border-dashed border-[#4B55F6] bg-[#D0D6FF] dark:bg-[#242A42]'
                      : 'border-transparent bg-white/80 text-[#11131C] hover:border-[#11131C]/30 dark:bg-[#151928] dark:text-[#F1F4FF]'
                  }`}
                >
                  {canDrag ? (
                    <GripVertical
                      className={`h-3.5 w-3.5 shrink-0 cursor-grab opacity-60 ${
                        isSelected ? 'text-white' : 'text-[#4B5270] dark:text-[#8E98C2]'
                      }`}
                    />
                  ) : (
                    <Lock
                      className={`h-3 w-3 shrink-0 opacity-50 ${
                        isSelected ? 'text-white' : 'text-[#4B5270] dark:text-[#8E98C2]'
                      }`}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      style={{ backgroundColor: role.color }}
                      className="h-3 w-3 shrink-0 rounded-full border border-[#11131C]/40"
                    />
                    {role.icon && (
                      <span className="shrink-0">{renderRoleIcon(role.icon)}</span>
                    )}
                    <span className="truncate text-xs font-extrabold">
                      {role.name}
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    {canDrag && !roleSearch && (
                      <div className="hidden items-center group-hover:flex">
                        <button
                          type="button"
                          onClick={() => moveRoleByOffset(role.id, -1)}
                          title="Move higher"
                          aria-label={`Move ${role.name} up`}
                          className="rounded p-0.5 hover:bg-black/10"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveRoleByOffset(role.id, 1)}
                          title="Move lower"
                          aria-label={`Move ${role.name} down`}
                          className="rounded p-0.5 hover:bg-black/10"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-[#ECEEFF] text-[#3B4260] dark:bg-[#242A42] dark:text-[#B8C1E6]'
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Role Editor */}
        {selectedRole ? (
          <div className="flex min-w-0 flex-col rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
            {/* Header & Sub-tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#11131C]/15 pb-3 dark:border-[#323958]">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  style={{ backgroundColor: draftColor }}
                  className="h-4 w-4 shrink-0 rounded-full border-2 border-[#11131C]"
                />
                {draftIcon && renderRoleIcon(draftIcon)}
                <h4 className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  {selectedRole.name}
                </h4>
                {selectedRole.isEveryone && (
                  <span className="rounded border border-[#11131C]/20 bg-[#DCE0FF] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#3B4260] dark:bg-[#242A42] dark:text-[#B8C1E6]">
                    DEFAULT BASE
                  </span>
                )}
                {selectedRole.isSystem && !selectedRole.isEveryone && (
                  <span className="rounded border border-[#11131C]/20 bg-[#FDE047] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
                    SYSTEM
                  </span>
                )}
                {!canEditSelected && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#11131C]/20 bg-[#FFE4E8] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#9F1239] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
                    <Lock className="h-2.5 w-2.5" /> READ ONLY
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'display', label: 'Display' },
                    { id: 'permissions', label: `Permissions (${draftPerms.size})` },
                    { id: 'members', label: `Members (${assignedMembers.length})` },
                    { id: 'advanced', label: 'Advanced' },
                  ] as Array<{ id: EditorTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setEditorTab(t.id)}
                    className={`rounded-lg border-[1.5px] px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                      editorTab === t.id
                        ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                        : 'border-transparent bg-white/70 text-[#3B4260] hover:bg-white dark:bg-[#151928] dark:text-[#B8C1E6]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Content */}
            <div className="mt-4 flex-1 space-y-4">
              {/* DISPLAY TAB */}
              {editorTab === 'display' && (
                <div className="space-y-4">
                  {/* Live Username Preview */}
                  <div className="flex items-center justify-between rounded-xl border-2 border-[#11131C]/20 bg-white px-3.5 py-2.5 dark:border-[#353D5E] dark:bg-[#151928]">
                    <div className="flex items-center gap-2.5">
                      <span
                        style={{ backgroundColor: draftColor }}
                        className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#11131C] text-xs font-extrabold text-white"
                      >
                        {draftIcon ? renderRoleIcon(draftIcon) : (draftName[0] || 'R').toUpperCase()}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span
                            style={{ color: draftColor }}
                            className="text-sm font-extrabold"
                          >
                            {selfName || 'Member'}
                          </span>
                          {draftIcon && renderRoleIcon(draftIcon)}
                          <span
                            style={{
                              borderColor: draftColor,
                              color: draftColor,
                            }}
                            className="rounded border px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase"
                          >
                            {draftName || 'Role'}
                          </span>
                        </div>
                        <p className="text-[10px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                          Live username & badge preview in chat and member list
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0">
                      <label className="mb-1 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                        Role Name
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        disabled={!canEditSelected || Boolean(selectedRole.isEveryone)}
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        className="h-9 w-full min-w-0 rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-bold text-[#11131C] disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="mb-1 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                        Role Color (Hex)
                      </label>
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="color"
                          disabled={!canEditSelected}
                          value={draftColor}
                          onChange={(e) => setDraftColor(e.target.value.toUpperCase())}
                          aria-label="Pick role color"
                          className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border-2 border-[#11131C] bg-white p-0.5 disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#151928]"
                        />
                        <input
                          type="text"
                          disabled={!canEditSelected}
                          maxLength={7}
                          value={draftColor}
                          onChange={(e) => setDraftColor(e.target.value.toUpperCase())}
                          className="h-9 w-full min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 font-mono text-xs font-bold text-[#11131C] disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Color presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {ROLE_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        disabled={!canEditSelected}
                        onClick={() => setDraftColor(hex)}
                        aria-label={`Use color ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`h-6 w-6 rounded-full border-2 transition-transform disabled:opacity-50 ${
                          draftColor.toUpperCase() === hex.toUpperCase()
                            ? 'scale-110 border-[#11131C] dark:border-white'
                            : 'border-[#11131C]/20'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Icon picker */}
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                        Role Icon (Emoji or HTTPS URL)
                      </label>
                      {draftIcon && canEditSelected && (
                        <button
                          type="button"
                          onClick={() => setDraftIcon('')}
                          className="text-[11px] font-bold text-[#F43F5E] hover:underline"
                        >
                          Clear Icon
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      disabled={!canEditSelected}
                      value={draftIcon}
                      onChange={(e) => setDraftIcon(e.target.value)}
                      placeholder="e.g. 🛡️ or https://..."
                      className="h-9 w-full rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-semibold text-[#11131C] disabled:opacity-60 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {ROLE_ICON_PRESETS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          disabled={!canEditSelected}
                          onClick={() => setDraftIcon(emoji)}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] text-sm disabled:opacity-50 ${
                            draftIcon === emoji
                              ? 'border-[#11131C] bg-[#4B55F6]/15 dark:border-[#8B95FF]'
                              : 'border-[#11131C]/20 bg-white dark:border-[#353D5E] dark:bg-[#151928]'
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      {
                        label: 'Display separately (Hoisted)',
                        desc: 'Show members with this role grouped separately in the member sidebar.',
                        checked: draftHoisted,
                        disabled: !canEditSelected || Boolean(selectedRole.isEveryone),
                        onChange: setDraftHoisted,
                      },
                      {
                        label: 'Allow @mentioning this role',
                        desc: 'Let members notify everyone holding this role.',
                        checked: draftMentionable,
                        disabled: !canEditSelected,
                        onChange: setDraftMentionable,
                      },
                      {
                        label: 'Assignable by authorized staff',
                        desc: 'Allow members with Assign Roles permission to grant this role.',
                        checked: draftAssignable,
                        disabled: !canEditSelected || Boolean(selectedRole.isEveryone),
                        onChange: setDraftAssignable,
                      },
                      {
                        label: 'Default role for new members',
                        desc: 'Automatically assign this role whenever someone joins the server.',
                        checked: draftDefault,
                        disabled: !canEditSelected || Boolean(selectedRole.isEveryone),
                        onChange: setDraftDefault,
                      },
                    ].map((opt) => (
                      <label
                        key={opt.label}
                        className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl border-2 border-[#11131C]/15 bg-white p-2.5 dark:border-[#353D5E] dark:bg-[#151928] ${
                          opt.disabled ? 'cursor-not-allowed opacity-60' : ''
                        }`}
                      >
                        <div>
                          <p className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {opt.label}
                          </p>
                          <p className="text-[10px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                            {opt.desc}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          disabled={opt.disabled}
                          checked={opt.checked}
                          onChange={(e) => opt.onChange(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#4B55F6]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* PERMISSIONS TAB */}
              {editorTab === 'permissions' && (
                <div className="space-y-3">
                  {/* Prominent Admin warning */}
                  {draftPerms.has('administrator') && (
                    <div className="flex items-start gap-2 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] p-2.5 text-xs font-bold text-[#92400E] dark:border-[#92400E]/60 dark:bg-[#451A03] dark:text-[#FDE68A]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Administrator is enabled. Members with this role have every normal server permission and bypass channel permission overwrites.
                      </span>
                    </div>
                  )}

                  {/* Search & Filter */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex min-w-[180px] flex-1 items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1.5 dark:border-[#353D5E] dark:bg-[#151928]">
                      <Search className="h-3.5 w-3.5 text-[#4B5270] dark:text-[#8E98C2]" />
                      <input
                        type="text"
                        value={permSearch}
                        onChange={(e) => setPermSearch(e.target.value)}
                        placeholder="Search permissions..."
                        className="w-full bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
                      />
                    </div>
                    <select
                      value={activePermCategory}
                      onChange={(e) =>
                        setActivePermCategory(
                          e.target.value as PermissionCategoryId | 'all'
                        )
                      }
                      aria-label="Filter permission category"
                      className="h-9 rounded-lg border-2 border-[#11131C] bg-white px-2 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    >
                      <option value="all">All Categories</option>
                      {PERMISSION_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {canEditSelected && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryPermissions(activePermCategory, true)
                          }
                          className="rounded-lg border-[1.5px] border-[#11131C] bg-[#D1FAE5] px-2.5 py-1.5 text-[11px] font-extrabold text-[#065F46]"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryPermissions(activePermCategory, false)
                          }
                          className="rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          Clear All
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Categories */}
                  <div className="max-h-[380px] space-y-3 overflow-y-auto pr-1">
                    {visibleCategories.length === 0 ? (
                      <p className="py-6 text-center text-xs font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                        No permissions match "{permSearch}".
                      </p>
                    ) : (
                      visibleCategories.map((cat) => (
                        <div
                          key={cat.id}
                          className="rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div>
                              <h5 className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                                {cat.label}
                              </h5>
                              <p className="text-[10px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                                {cat.description}
                              </p>
                            </div>
                            {canEditSelected && (
                              <div className="flex shrink-0 gap-1">
                                <button
                                  type="button"
                                  onClick={() => setCategoryPermissions(cat.id, true)}
                                  className="rounded border border-[#11131C]/20 bg-[#ECEEFF] px-2 py-0.5 text-[10px] font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                                >
                                  All
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCategoryPermissions(cat.id, false)}
                                  className="rounded border border-[#11131C]/20 bg-[#ECEEFF] px-2 py-0.5 text-[10px] font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                                >
                                  None
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {cat.perms.map((perm) => {
                              const checked = draftPerms.has(perm.key);
                              const allowed = canGrantPermission(perm.key);
                              const disabled = !canEditSelected || !allowed;
                              const isAdminKey = perm.key === 'administrator';
                              return (
                                <button
                                  key={`${cat.id}-${perm.key}`}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => togglePermission(perm.key)}
                                  className={`flex items-start justify-between gap-2 rounded-lg border-[1.5px] p-2 text-left transition-colors ${
                                    checked
                                      ? isAdminKey
                                        ? 'border-[#11131C] bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B] dark:bg-[#451A03] dark:text-[#FDE68A]'
                                        : 'border-[#11131C] bg-[#4B55F6]/10 text-[#11131C] dark:border-[#8B95FF] dark:bg-[#4B55F6]/20 dark:text-[#F1F4FF]'
                                      : 'border-[#11131C]/15 bg-[#F6F8FF] text-[#3B4260] dark:border-[#353D5E] dark:bg-[#1E2336] dark:text-[#CBD3F2]'
                                  } ${disabled ? 'cursor-not-allowed opacity-60' : 'hover:border-[#4B55F6]'}`}
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1">
                                      <span className="text-[11px] font-extrabold">
                                        {perm.label}
                                      </span>
                                      {!allowed && !selectedRole.isEveryone && (
                                        <span title="You cannot grant a permission you do not hold">
                                          <Lock className="h-3 w-3 text-[#F43F5E]" />
                                        </span>
                                      )}
                                      {isAdminKey && (
                                        <Shield className="h-3 w-3 text-[#F59E0B]" />
                                      )}
                                    </div>
                                    <p className="text-[10px] font-medium opacity-80">
                                      {perm.description}
                                    </p>
                                  </div>
                                  <span
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-[1.5px] ${
                                      checked
                                        ? isAdminKey
                                          ? 'border-[#92400E] bg-[#F59E0B] text-white'
                                          : 'border-[#11131C] bg-[#48E58B] text-[#11131C]'
                                        : 'border-[#11131C]/30 bg-white dark:border-[#353D5E] dark:bg-[#151928]'
                                    }`}
                                  >
                                    {checked && <Check className="h-3 w-3" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* MEMBERS TAB */}
              {editorTab === 'members' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-1 items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-white px-2.5 py-1.5 dark:border-[#353D5E] dark:bg-[#151928]">
                      <Search className="h-3.5 w-3.5 text-[#4B5270]" />
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search members in this role..."
                        className="w-full bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
                      />
                    </div>
                  </div>

                  {!selectedRole.isEveryone && canAssignSelected && (
                    <div className="rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        <UserPlus className="h-3.5 w-3.5 text-[#4B55F6]" />
                        <span>Add Member to {selectedRole.name}</span>
                      </p>
                      <input
                        type="text"
                        value={addMemberQuery}
                        onChange={(e) => setAddMemberQuery(e.target.value)}
                        placeholder="Filter members to assign..."
                        className="mb-2 h-8 w-full rounded-lg border-[1.5px] border-[#11131C]/30 bg-[#F6F8FF] px-2.5 text-xs font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                      />
                      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                        {unassignedMembers.length === 0 ? (
                          <span className="text-[11px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                            All matching members already have this role.
                          </span>
                        ) : (
                          unassignedMembers.slice(0, 20).map((m) => (
                            <button
                              key={m.uid}
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAssignMember(m)}
                              className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C]/25 bg-[#ECEEFF] px-2 py-1 text-[11px] font-bold text-[#11131C] hover:bg-[#D0D6FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                            >
                              <img
                                src={m.avatar}
                                alt=""
                                className="h-4 w-4 rounded-full object-cover"
                              />
                              <span>{m.displayName}</span>
                              <Plus className="h-3 w-3 text-[#4B55F6]" />
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
                    {assignedMembers.length === 0 ? (
                      <li className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#11131C]/20 py-8 text-xs font-semibold text-[#4B5270] dark:border-[#353D5E] dark:text-[#8E98C2]">
                        <Users className="mb-1 h-5 w-5 opacity-60" />
                        <span>No members assigned to this role yet.</span>
                      </li>
                    ) : (
                      assignedMembers.map((m) => (
                        <li
                          key={m.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C]/15 bg-white px-3 py-2 dark:border-[#353D5E] dark:bg-[#151928]"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={m.avatar}
                              alt={m.displayName}
                              className="h-7 w-7 shrink-0 rounded-full border border-[#11131C] object-cover"
                            />
                            <div className="min-w-0">
                              <p
                                style={{ color: selectedRole.isEveryone ? undefined : selectedRole.color }}
                                className="truncate text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
                              >
                                {m.displayName}
                              </p>
                              <p className="truncate font-mono text-[10px] text-[#4B5270] dark:text-[#8E98C2]">
                                @{m.username}
                              </p>
                            </div>
                          </div>
                          {!selectedRole.isEveryone && canRemoveSelected && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRemoveMember(m)}
                              className="flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C]/30 bg-[#FFE4E8] px-2 py-1 text-[10px] font-extrabold text-[#9F1239] hover:bg-[#FECDD3] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]"
                            >
                              <UserMinus className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          )}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}

              {/* ADVANCED TAB */}
              {editorTab === 'advanced' && (
                <div className="space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
                      <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                        Role ID
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <code className="truncate font-mono text-xs font-bold text-[#11131C] dark:text-[#F1F4FF]">
                          {selectedRole.id}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(selectedRole.id);
                              setCopiedId(true);
                              setTimeout(() => setCopiedId(false), 1500);
                            } catch {
                              // ignore
                            }
                          }}
                          className="rounded border border-[#11131C]/20 bg-[#ECEEFF] px-2 py-0.5 text-[10px] font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          {copiedId ? 'Copied' : <Copy className="h-3 w-3" />}
                        </button>
                      </div>
                    </div>
                    <div className="rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
                      <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                        Hierarchy Position
                      </p>
                      <p className="mt-1 font-display text-sm font-extrabold text-[#4B55F6] tabular-nums dark:text-[#8B95FF]">
                        {selectedRole.position}
                      </p>
                    </div>
                    <div className="rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
                      <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                        Created
                      </p>
                      <p className="mt-1 text-xs font-bold text-[#11131C] dark:text-[#F1F4FF]">
                        {new Date(selectedRole.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
                      <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                        Last Updated
                      </p>
                      <p className="mt-1 text-xs font-bold text-[#11131C] dark:text-[#F1F4FF]">
                        {new Date(selectedRole.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#11131C]/15 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
                    <div>
                      <p className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                        Role Actions
                      </p>
                      <p className="text-[10px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                        {selectedRole.isEveryone || selectedRole.isSystem
                          ? 'Protected system roles cannot be deleted.'
                          : 'Duplicate this role or permanently delete it.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!selectedRole.isEveryone && canEditSelected && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDuplicateRole()}
                          className="ink-btn flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Duplicate Role</span>
                        </button>
                      )}
                      {!selectedRole.isEveryone &&
                        !selectedRole.isSystem &&
                        canEditSelected && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteRole()}
                            className="flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-[#F43F5E] px-3 py-1.5 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#E11D48] dark:border-[#07090E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {confirmDelete ? 'Confirm Delete' : 'Delete Role'}
                            </span>
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Save Bar */}
            {canEditSelected && (editorTab === 'display' || editorTab === 'permissions') && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#11131C]/15 pt-3 dark:border-[#323958]">
                <span className="text-[11px] font-bold text-[#3B4260] dark:text-[#8E98C2]">
                  {hasUnsavedChanges
                    ? 'You have unsaved changes to this role.'
                    : 'All role changes saved.'}
                </span>
                <div className="flex items-center gap-2">
                  {hasUnsavedChanges && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setDraftName(selectedRole.name);
                        setDraftColor(selectedRole.color);
                        setDraftIcon(selectedRole.icon ?? '');
                        setDraftHoisted(Boolean(selectedRole.isHoisted));
                        setDraftMentionable(Boolean(selectedRole.isMentionable));
                        setDraftAssignable(selectedRole.isAssignable !== false);
                        setDraftDefault(Boolean(selectedRole.isDefault));
                        setDraftPerms(
                          new Set(selectedRole.permissions as PermissionKey[])
                        );
                      }}
                      className="rounded-lg border-[1.5px] border-[#11131C]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy || !hasUnsavedChanges}
                    onClick={() => void handleSaveRole()}
                    className="ink-btn rounded-xl bg-[#48E58B] px-4 py-1.5 text-xs font-extrabold text-[#11131C] disabled:opacity-50"
                  >
                    {isBusy ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-8 text-center text-xs font-semibold text-[#4B5270] dark:border-[#323958] dark:bg-[#171B2A] dark:text-[#8E98C2]">
            Select or create a role to configure permissions.
          </div>
        )}
      </div>
    </div>
  );
};
