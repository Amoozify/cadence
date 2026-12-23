import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  DiscordServer,
  MemberPresence,
  PermissionOverwrite,
} from '../types/voice';
import {
  PERMISSION_CATEGORIES,
  getPermissionsForCategory,
  type PermissionKey,
  type PermissionState,
} from '../lib/rolesPermissions';
import {
  checkChannelSyncStatus,
  ensureServerRoles,
} from '../lib/rolesEngine';
import { executeRoleOperation } from '../lib/rolesApi';

interface ChannelPermissionsEditorProps {
  server: DiscordServer;
  members: MemberPresence[];
  targetKind: 'text' | 'voice' | 'category';
  targetId: string;
  selfUid: string;
  selfName?: string;
  isHubPrivileged?: boolean;
  onServerUpdated: (nextServer: DiscordServer) => void;
  onSaveFallback: (
    nextServer: DiscordServer,
    prevInviteCode: string
  ) => Promise<void> | void;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
}

function getOverwriteKey(type: 'role' | 'user', id: string): string {
  return `${type}:${id}`;
}

export const ChannelPermissionsEditor: React.FC<
  ChannelPermissionsEditorProps
> = ({
  server,
  members,
  targetKind,
  targetId,
  selfUid,
  selfName,
  isHubPrivileged = false,
  onServerUpdated,
  onSaveFallback,
  onNotify,
  onError,
}) => {
  const { roles: hydratedRoles } = useMemo(
    () => ensureServerRoles(server),
    [server]
  );
  const actor = useMemo(
    () => ({ uid: selfUid, name: selfName, isHubPrivileged }),
    [selfUid, selfName, isHubPrivileged]
  );

  const channelObj = useMemo(() => {
    if (targetKind === 'text') {
      return server.textChannels.find((c) => c.id === targetId);
    }
    if (targetKind === 'voice') {
      return server.voiceChannels.find((c) => c.id === targetId);
    }
    return undefined;
  }, [server, targetKind, targetId]);

  const categoryObj = useMemo(() => {
    if (targetKind === 'category') {
      return (server.categories ?? []).find((c) => c.id === targetId);
    }
    return undefined;
  }, [server, targetKind, targetId]);

  const baseOverwrites: PermissionOverwrite[] = useMemo(() => {
    if (targetKind === 'category') return categoryObj?.permissionOverwrites ?? [];
    return channelObj?.permissionOverwrites ?? [];
  }, [targetKind, categoryObj, channelObj]);

  const syncStatus = useMemo(() => {
    if (targetKind === 'category' || !channelObj) return null;
    return checkChannelSyncStatus(server, channelObj);
  }, [targetKind, server, channelObj]);

  const [draftOverwrites, setDraftOverwrites] = useState<PermissionOverwrite[]>(
    () => structuredClone(baseOverwrites)
  );
  const [selectedTargetKey, setSelectedTargetKey] = useState<string>(() => {
    const first = baseOverwrites[0];
    if (first) return getOverwriteKey(first.targetType, first.targetId);
    const everyone = hydratedRoles.find((r) => r.isEveryone);
    return everyone ? getOverwriteKey('role', everyone.id) : '';
  });

  useEffect(() => {
    setDraftOverwrites(structuredClone(baseOverwrites));
  }, [baseOverwrites, targetId, targetKind]);

  const [permSearch, setPermSearch] = useState('');
  const [showAllCategories, setShowAllCategories] = useState(
    targetKind === 'category'
  );
  const [showAddTarget, setShowAddTarget] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const targetsList = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        targetType: 'role' | 'user';
        targetId: string;
        label: string;
        color?: string;
        avatar?: string;
        overwriteCount: number;
      }
    >();

    // Always surface @everyone first
    const everyone = hydratedRoles.find((r) => r.isEveryone);
    if (everyone) {
      const k = getOverwriteKey('role', everyone.id);
      map.set(k, {
        key: k,
        targetType: 'role',
        targetId: everyone.id,
        label: everyone.name,
        color: everyone.color,
        overwriteCount: 0,
      });
    }

    for (const ow of draftOverwrites) {
      const k = getOverwriteKey(ow.targetType, ow.targetId);
      const count = Object.keys(ow.permissions).length;
      if (ow.targetType === 'role') {
        const r = hydratedRoles.find((role) => role.id === ow.targetId);
        map.set(k, {
          key: k,
          targetType: 'role',
          targetId: ow.targetId,
          label: r?.name ?? ow.targetId,
          color: r?.color ?? '#94A3B8',
          overwriteCount: count,
        });
      } else {
        const m = members.find((mem) => mem.uid === ow.targetId);
        map.set(k, {
          key: k,
          targetType: 'user',
          targetId: ow.targetId,
          label: m?.displayName ?? ow.targetId,
          avatar: m?.avatar,
          overwriteCount: count,
        });
      }
    }

    return Array.from(map.values());
  }, [draftOverwrites, hydratedRoles, members]);

  const activeTarget = useMemo(
    () =>
      targetsList.find((t) => t.key === selectedTargetKey) ?? targetsList[0],
    [targetsList, selectedTargetKey]
  );

  const activeOverwriteMap = useMemo(() => {
    if (!activeTarget) return {};
    return (
      draftOverwrites.find(
        (ow) =>
          ow.targetType === activeTarget.targetType &&
          ow.targetId === activeTarget.targetId
      )?.permissions ?? {}
    );
  }, [draftOverwrites, activeTarget]);

  const setPermissionState = (key: PermissionKey, state: PermissionState) => {
    if (!activeTarget) return;
    setDraftOverwrites((prev) => {
      const next = prev.map((ow) => ({
        ...ow,
        permissions: { ...ow.permissions },
      }));
      let entry = next.find(
        (ow) =>
          ow.targetType === activeTarget.targetType &&
          ow.targetId === activeTarget.targetId
      );
      if (state === 'inherit') {
        if (!entry) return prev;
        delete entry.permissions[key];
        return next.filter((ow) => Object.keys(ow.permissions).length > 0);
      }
      if (!entry) {
        entry = {
          id: `ow-${activeTarget.targetType}-${activeTarget.targetId}`,
          targetType: activeTarget.targetType,
          targetId: activeTarget.targetId,
          permissions: {},
          updatedAt: new Date().toISOString(),
        };
        next.push(entry);
      }
      entry.permissions[key] = state;
      entry.updatedAt = new Date().toISOString();
      return next;
    });
  };

  const handleAddTarget = (targetType: 'role' | 'user', id: string) => {
    const k = getOverwriteKey(targetType, id);
    setSelectedTargetKey(k);
    setShowAddTarget(false);
    setAddSearch('');
  };

  const handleRemoveTarget = (targetType: 'role' | 'user', id: string) => {
    setDraftOverwrites((prev) =>
      prev.filter(
        (ow) => !(ow.targetType === targetType && ow.targetId === id)
      )
    );
  };

  const handleSave = async () => {
    setIsBusy(true);
    setLocalError(null);
    const cleanOverwrites = draftOverwrites.filter(
      (ow) => Object.keys(ow.permissions).length > 0
    );
    const res = await executeRoleOperation({
      server,
      actor,
      operation:
        targetKind === 'category'
          ? {
              type: 'set_category_overwrites',
              expectedVersion: server.rolesVersion ?? 1,
              categoryId: targetId,
              overwrites: cleanOverwrites,
            }
          : {
              type: 'set_channel_overwrites',
              expectedVersion: server.rolesVersion ?? 1,
              channelId: targetId,
              channelKind: targetKind,
              overwrites: cleanOverwrites,
              syncWithCategory: false,
            },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      const msg = res.error || 'Failed to save permission overwrites.';
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    onServerUpdated(res.server);
    onNotify?.('Permission overwrites saved.');
  };

  const handleSyncWithCategory = async () => {
    if (targetKind === 'category') return;
    setIsBusy(true);
    setLocalError(null);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'sync_channel_permissions',
        expectedVersion: server.rolesVersion ?? 1,
        channelId: targetId,
        channelKind: targetKind,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    if (!res.ok || !res.server) {
      const msg = res.error || 'Failed to sync with category.';
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    onServerUpdated(res.server);
    onNotify?.('Channel permissions synced with category.');
  };

  const handleReset = async () => {
    if (targetKind === 'category') {
      setDraftOverwrites([]);
      return;
    }
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setIsBusy(true);
    setLocalError(null);
    const res = await executeRoleOperation({
      server,
      actor,
      operation: {
        type: 'reset_channel_permissions',
        expectedVersion: server.rolesVersion ?? 1,
        channelId: targetId,
        channelKind: targetKind,
      },
      onSaveFallback,
    });
    setIsBusy(false);
    setConfirmReset(false);
    if (!res.ok || !res.server) {
      const msg = res.error || 'Failed to reset channel permissions.';
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    onServerUpdated(res.server);
    onNotify?.('Channel permissions reset to defaults.');
  };

  const visibleCategories = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    return PERMISSION_CATEGORIES.map((cat) => {
      const perms = getPermissionsForCategory(cat.id).filter((p) => {
        if (!showAllCategories && targetKind !== 'category') {
          if (
            p.channelScope &&
            p.channelScope !== 'all' &&
            p.channelScope !== targetKind
          ) {
            return false;
          }
        }
        if (!q) return true;
        return (
          p.label.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.key.toLowerCase().includes(q)
        );
      });
      return { ...cat, perms };
    }).filter((c) => c.perms.length > 0);
  }, [permSearch, showAllCategories, targetKind]);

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

  const addableRoles = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return hydratedRoles.filter((r) => {
      const k = getOverwriteKey('role', r.id);
      if (targetsList.some((t) => t.key === k)) return false;
      return !q || r.name.toLowerCase().includes(q);
    });
  }, [hydratedRoles, targetsList, addSearch]);

  const addableMembers = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return humanMembers.filter((m) => {
      const k = getOverwriteKey('user', m.uid);
      if (targetsList.some((t) => t.key === k)) return false;
      return (
        !q ||
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q)
      );
    });
  }, [humanMembers, targetsList, addSearch]);

  return (
    <div className="space-y-3">
      {localError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-2 text-xs font-bold text-[#9F1239]">
          <span>{localError}</span>
          <button type="button" onClick={() => setLocalError(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Category Sync Status Banner */}
      {syncStatus && syncStatus.hasCategory && (
        <div
          className={`rounded-xl border-2 border-[#11131C] p-3 ${
            syncStatus.isSynced
              ? 'bg-[#D1FAE5] text-[#065F46] dark:border-[#10B981]/50 dark:bg-[#064E3B] dark:text-[#A7F3D0]'
              : 'bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B]/50 dark:bg-[#451A03] dark:text-[#FDE68A]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold">
              {syncStatus.isSynced ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {syncStatus.isSynced
                  ? `Synced with category "${syncStatus.categoryName}"`
                  : `Out of sync with "${syncStatus.categoryName}" (${syncStatus.differences.length} difference${syncStatus.differences.length === 1 ? '' : 's'})`}
              </span>
            </div>
            {!syncStatus.isSynced && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSyncWithCategory()}
                className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#11131C]"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Sync with Category</span>
              </button>
            )}
          </div>
          {!syncStatus.isSynced && syncStatus.differences.length > 0 && (
            <ul className="mt-2 max-h-20 space-y-0.5 overflow-y-auto pl-6 text-[10px] font-bold">
              {syncStatus.differences.slice(0, 8).map((d, i) => {
                const targetLabel =
                  d.targetType === 'role'
                    ? hydratedRoles.find((r) => r.id === d.targetId)?.name ??
                      d.targetId
                    : members.find((m) => m.uid === d.targetId)?.displayName ??
                      d.targetId;
                return (
                  <li key={i}>
                    {targetLabel} · {d.permission}: category={d.categoryState}, channel={d.channelState}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-[190px_1fr]">
        {/* Targets Column */}
        <div className="rounded-xl border-2 border-[#11131C]/20 bg-white p-2.5 dark:border-[#353D5E] dark:bg-[#151928]">
          <div className="mb-2 flex items-center justify-between gap-1">
            <span className="text-[11px] font-extrabold uppercase text-[#3B4260] dark:text-[#B8C1E6]">
              Roles / Members
            </span>
            <button
              type="button"
              onClick={() => setShowAddTarget((v) => !v)}
              className="flex h-6 w-6 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white"
              title="Add role or member overwrite"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {showAddTarget && (
            <div className="mb-2 space-y-1.5 rounded-lg border border-[#11131C]/20 bg-[#ECEEFF] p-2 dark:border-[#353D5E] dark:bg-[#1E2336]">
              <input
                type="text"
                autoFocus
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
                placeholder="Find role or member..."
                className="h-7 w-full rounded border border-[#11131C]/30 bg-white px-2 text-[11px] font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
              />
              <div className="max-h-32 space-y-1 overflow-y-auto">
                {addableRoles.map((r) => (
                  <button
                    key={`r-${r.id}`}
                    type="button"
                    onClick={() => handleAddTarget('role', r.id)}
                    className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] font-bold text-[#11131C] hover:bg-white dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
                  >
                    <span
                      style={{ backgroundColor: r.color }}
                      className="h-2.5 w-2.5 rounded-full"
                    />
                    <span className="truncate">{r.name}</span>
                  </button>
                ))}
                {addableMembers.slice(0, 12).map((m) => (
                  <button
                    key={`u-${m.uid}`}
                    type="button"
                    onClick={() => handleAddTarget('user', m.uid)}
                    className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] font-bold text-[#11131C] hover:bg-white dark:text-[#F1F4FF] dark:hover:bg-[#242A42]"
                  >
                    <User className="h-3 w-3 shrink-0 text-[#4B55F6]" />
                    <span className="truncate">{m.displayName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <ul className="space-y-1">
            {targetsList.map((t) => {
              const active = activeTarget?.key === t.key;
              return (
                <li
                  key={t.key}
                  className={`flex items-center justify-between gap-1 rounded-lg border-[1.5px] px-2 py-1.5 ${
                    active
                      ? 'border-[#11131C] bg-[#4B55F6] text-white'
                      : 'border-transparent text-[#11131C] hover:bg-[#ECEEFF] dark:text-[#F1F4FF] dark:hover:bg-[#242A42]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedTargetKey(t.key)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11px] font-bold"
                  >
                    {t.targetType === 'role' ? (
                      <span
                        style={{ backgroundColor: t.color || '#94A3B8' }}
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/20"
                      />
                    ) : (
                      <User className="h-3 w-3 shrink-0" />
                    )}
                    <span className="truncate">{t.label}</span>
                  </button>
                  {t.overwriteCount > 0 && t.targetId !== 'role-everyone' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRemoveTarget(t.targetType, t.targetId)
                      }
                      title="Remove overwrite"
                      className="opacity-75 hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Tri-state Matrix */}
        <div className="space-y-2.5 rounded-xl border-2 border-[#11131C]/20 bg-white p-3 dark:border-[#353D5E] dark:bg-[#151928]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-1 items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C]/30 bg-[#F6F8FF] px-2 py-1 dark:border-[#353D5E] dark:bg-[#1E2336]">
              <Search className="h-3.5 w-3.5 text-[#4B5270]" />
              <input
                type="text"
                value={permSearch}
                onChange={(e) => setPermSearch(e.target.value)}
                placeholder="Search overwrite permissions..."
                className="w-full bg-transparent text-xs font-semibold text-[#11131C] focus:outline-none dark:text-[#F1F4FF]"
              />
            </div>
            {targetKind !== 'category' && (
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#3B4260] dark:text-[#B8C1E6]">
                <input
                  type="checkbox"
                  checked={showAllCategories}
                  onChange={(e) => setShowAllCategories(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#4B55F6]"
                />
                <span>Show all</span>
              </label>
            )}
          </div>

          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {visibleCategories.map((cat) => (
              <div key={cat.id}>
                <h5 className="mb-1.5 font-mono text-[10px] font-extrabold uppercase tracking-wide text-[#4B5270] dark:text-[#8E98C2]">
                  {cat.label}
                </h5>
                <div className="space-y-1">
                  {cat.perms.map((perm) => {
                    const current: PermissionState =
                      (activeOverwriteMap as Record<string, PermissionState>)[
                        perm.key
                      ] ?? 'inherit';
                    return (
                      <div
                        key={`${cat.id}-${perm.key}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#11131C]/10 bg-[#F6F8FF] px-2.5 py-1.5 dark:border-[#353D5E] dark:bg-[#1E2336]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {perm.label}
                          </p>
                          <p className="truncate text-[10px] text-[#4B5270] dark:text-[#8E98C2]">
                            {perm.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 overflow-hidden rounded-lg border-[1.5px] border-[#11131C]/30 dark:border-[#353D5E]">
                          <button
                            type="button"
                            onClick={() => setPermissionState(perm.key, 'deny')}
                            title="Deny"
                            aria-label={`Deny ${perm.label}`}
                            className={`px-2 py-1 text-[11px] font-extrabold transition-colors ${
                              current === 'deny'
                                ? 'bg-[#F43F5E] text-white'
                                : 'bg-white text-[#64748B] hover:bg-[#FFE4E8] dark:bg-[#151928]'
                            }`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPermissionState(perm.key, 'inherit')
                            }
                            title="Inherit"
                            aria-label={`Inherit ${perm.label}`}
                            className={`border-x border-[#11131C]/20 px-2 py-1 text-[11px] font-extrabold transition-colors ${
                              current === 'inherit'
                                ? 'bg-[#CBD5E1] text-[#11131C] dark:bg-[#353D5E] dark:text-white'
                                : 'bg-white text-[#64748B] hover:bg-[#ECEEFF] dark:bg-[#151928]'
                            }`}
                          >
                            /
                          </button>
                          <button
                            type="button"
                            onClick={() => setPermissionState(perm.key, 'allow')}
                            title="Allow"
                            aria-label={`Allow ${perm.label}`}
                            className={`px-2 py-1 text-[11px] font-extrabold transition-colors ${
                              current === 'allow'
                                ? 'bg-[#48E58B] text-[#11131C]'
                                : 'bg-white text-[#64748B] hover:bg-[#D1FAE5] dark:bg-[#151928]'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleReset()}
          className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#11131C]/30 bg-white px-3 py-1.5 text-xs font-extrabold text-[#9F1239] hover:bg-[#FFE4E8] dark:border-[#6B2137] dark:bg-[#242A42] dark:text-[#FDA4AF]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{confirmReset ? 'Confirm Reset' : 'Reset Permissions'}</span>
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleSave()}
          className="ink-btn rounded-xl bg-[#48E58B] px-4 py-1.5 text-xs font-extrabold text-[#11131C] disabled:opacity-50"
        >
          {isBusy ? 'Saving...' : 'Save Overwrites'}
        </button>
      </div>
    </div>
  );
};
