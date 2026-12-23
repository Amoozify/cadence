import React, { useEffect, useState } from 'react';
import {
  FolderPlus,
  Hash,
  Headphones,
  Lock,
  Plus,
  Shield,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  ChannelPermissionRole,
  DiscordServer,
  MemberPresence,
  ServerCategory,
  TextChannel,
  VoiceChannel,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  isChillingChannel,
} from '../utils/onboardingValidation';
import {
  ALL_CHANNEL_PERMISSION_ROLES,
  CHANNEL_PERMISSION_ROLE_LABELS,
  formatAllowedRolesSummary,
  isChannelRoleRestricted,
  sanitizeChannelPermissionRoles,
} from '../utils/channelPermissions';
import { ChannelPermissionsEditor } from './ChannelPermissionsEditor';

interface EditChannelModalProps {
  server: DiscordServer;
  channelId: string;
  kind: 'text' | 'voice';
  members?: MemberPresence[];
  selfUid?: string;
  selfName?: string;
  isHubPrivileged?: boolean;
  onSaveServer: (
    nextServer: DiscordServer,
    prevInviteCode: string
  ) => Promise<void> | void;
  onServerSynced?: (nextServer: DiscordServer) => void;
  onClose: () => void;
}

export const ChannelPermissionPicker: React.FC<{
  kind: 'text' | 'voice';
  value?: ChannelPermissionRole[];
  onChange: (next?: ChannelPermissionRole[]) => void;
}> = ({ kind, value, onChange }) => {
  const restricted = isChannelRoleRestricted(value);
  const effectiveSet = new Set<ChannelPermissionRole>(
    restricted ? value! : ALL_CHANNEL_PERMISSION_ROLES
  );

  const toggleRole = (role: ChannelPermissionRole) => {
    if (role === 'owner') return;
    const next = new Set(effectiveSet);
    if (next.has(role)) {
      next.delete(role);
    } else {
      next.add(role);
    }
    next.add('owner');
    onChange(sanitizeChannelPermissionRoles(Array.from(next)));
  };

  const applyPreset = (preset?: ChannelPermissionRole[]) => {
    onChange(preset ? sanitizeChannelPermissionRoles(preset) : undefined);
  };

  const isPresetActive = (preset?: ChannelPermissionRole[]) => {
    if (!preset) return !restricted;
    if (!restricted) return false;
    return (
      preset.length === value!.length &&
      preset.every((r) => value!.includes(r))
    );
  };

  return (
    <div className="rounded-xl border-2 border-[#11131C]/20 bg-[#ECEEFF]/85 p-3 dark:border-[#353D5E] dark:bg-[#151928]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11131C] dark:text-[#E5EAFF]">
          {restricted ? (
            <Lock className="h-3.5 w-3.5 text-[#F43F5E]" />
          ) : (
            <Shield className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
          )}
          <span>
            {kind === 'text' ? 'Who can send messages' : 'Who can speak'}
          </span>
        </span>
        <span className="rounded border border-[#11131C]/15 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#3B4260] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#B8C1E6]">
          {formatAllowedRolesSummary(value)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => applyPreset(undefined)}
          className={`rounded-lg border-[1.5px] px-2 py-1.5 text-[11px] font-extrabold transition-colors ${
            isPresetActive(undefined)
              ? 'border-[#11131C] bg-[#48E58B] text-[#11131C]'
              : 'border-[#11131C]/25 bg-white text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
          }`}
        >
          Everyone
        </button>
        <button
          type="button"
          onClick={() =>
            applyPreset(['owner', 'admin', 'moderator', 'vip'])
          }
          className={`rounded-lg border-[1.5px] px-2 py-1.5 text-[11px] font-extrabold transition-colors ${
            isPresetActive(['owner', 'admin', 'moderator', 'vip'])
              ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
              : 'border-[#11131C]/25 bg-white text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
          }`}
        >
          VIP &amp; Staff
        </button>
        <button
          type="button"
          onClick={() => applyPreset(['owner', 'admin', 'moderator'])}
          className={`rounded-lg border-[1.5px] px-2 py-1.5 text-[11px] font-extrabold transition-colors ${
            isPresetActive(['owner', 'admin', 'moderator'])
              ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
              : 'border-[#11131C]/25 bg-white text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
          }`}
        >
          Owner &amp; Mods
        </button>
        <button
          type="button"
          onClick={() => applyPreset(['owner'])}
          className={`rounded-lg border-[1.5px] px-2 py-1.5 text-[11px] font-extrabold transition-colors ${
            isPresetActive(['owner'])
              ? 'border-[#11131C] bg-[#F43F5E] text-white'
              : 'border-[#11131C]/25 bg-white text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]'
          }`}
        >
          Owner Only
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {ALL_CHANNEL_PERMISSION_ROLES.map((role) => {
          const checked = effectiveSet.has(role);
          const lockedOwner = role === 'owner';
          return (
            <button
              key={role}
              type="button"
              disabled={lockedOwner}
              onClick={() => toggleRole(role)}
              aria-pressed={checked}
              className={`inline-flex items-center gap-1 rounded-md border-[1.5px] px-2 py-1 text-[11px] font-bold transition-colors ${
                checked
                  ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                  : 'border-[#11131C]/25 bg-white/75 text-[#4B5270] hover:bg-white dark:border-[#353D5E] dark:bg-[#1E2336] dark:text-[#8E98C2]'
              } ${lockedOwner ? 'cursor-default opacity-90' : ''}`}
            >
              <span>{checked ? '✓' : '+'}</span>
              <span>{CHANNEL_PERMISSION_ROLE_LABELS[role]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

function sanitizeChannelSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, ACCOUNT_LIMITS.CHANNEL_NAME_MAX) || 'channel'
  );
}

export const EditChannelModal: React.FC<EditChannelModalProps> = ({
  server,
  channelId,
  kind,
  members = [],
  selfUid = '',
  selfName,
  isHubPrivileged = false,
  onSaveServer,
  onServerSynced,
  onClose,
}) => {
  const [modalTab, setModalTab] = useState<'overview' | 'permissions'>('overview');
  const [liveServer, setLiveServer] = useState<DiscordServer>(server);

  const targetText: TextChannel | undefined =
    kind === 'text'
      ? liveServer.textChannels.find((t) => t.id === channelId)
      : undefined;
  const targetVoice: VoiceChannel | undefined =
    kind === 'voice'
      ? liveServer.voiceChannels.find((v) => v.id === channelId)
      : undefined;

  const [name, setName] = useState(
    targetText?.name ?? targetVoice?.name ?? ''
  );
  const [topic, setTopic] = useState(targetText?.topic ?? '');
  const [categoryId, setCategoryId] = useState(
    targetText?.categoryId ?? targetVoice?.categoryId ?? ''
  );
  const [allowedRoles, setAllowedRoles] = useState<
    ChannelPermissionRole[] | undefined
  >(
    kind === 'text'
      ? targetText?.allowedWriteRoles
      : targetVoice?.allowedSpeakRoles
  );
  const [categories, setCategories] = useState<ServerCategory[]>(
    () => (liveServer.categories ?? []).map((c) => ({ ...c }))
  );
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!targetText && !targetVoice) {
    return null;
  }

  const isChilling = targetVoice ? isChillingChannel(targetVoice) : false;
  const canDelete = kind === 'voice' || server.textChannels.length > 1;

  const handleAddInlineCategory = () => {
    const clean = newCatName.trim().slice(0, 28);
    if (clean.length < 2) {
      setError('Category name must be at least 2 characters.');
      return;
    }
    const created: ServerCategory = { id: `cat-${Date.now()}`, name: clean };
    setCategories((prev) => [...prev, created]);
    setCategoryId(created.id);
    setNewCatName('');
    setShowNewCat(false);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < ACCOUNT_LIMITS.CHANNEL_NAME_MIN) {
      setError('Channel name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const nextCategories = categories;
      const assignedCatId = categoryId || undefined;

      const nextRoles = sanitizeChannelPermissionRoles(allowedRoles);

      const nextServer: DiscordServer = {
        ...liveServer,
        categories: nextCategories,
        textChannels:
          kind === 'text'
            ? liveServer.textChannels.map((tc) =>
                tc.id === channelId
                  ? {
                      ...tc,
                      name: sanitizeChannelSlug(trimmed),
                      topic: topic.trim(),
                      categoryId: assignedCatId,
                      allowedWriteRoles: nextRoles,
                    }
                  : tc
              )
            : liveServer.textChannels,
        voiceChannels:
          kind === 'voice'
            ? liveServer.voiceChannels.map((vc) =>
                vc.id === channelId
                  ? {
                      ...vc,
                      name: trimmed.slice(0, ACCOUNT_LIMITS.CHANNEL_NAME_MAX),
                      categoryId: assignedCatId,
                      allowedSpeakRoles: nextRoles,
                    }
                  : vc
              )
            : liveServer.voiceChannels,
      };

      await onSaveServer(nextServer, liveServer.inviteCode);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save channel changes.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete) {
      setError('A server must keep at least 1 text channel.');
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const nextServer: DiscordServer = {
        ...server,
        textChannels:
          kind === 'text'
            ? server.textChannels.filter((tc) => tc.id !== channelId)
            : server.textChannels,
        voiceChannels:
          kind === 'voice'
            ? server.voiceChannels.filter((vc) => vc.id !== channelId)
            : server.voiceChannels,
      };
      await onSaveServer(nextServer, server.inviteCode);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete channel.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-channel-title"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#DCE0FF] dark:bg-[#1E2336]"
    >
      <div className="flex shrink-0 items-center justify-between border-b-2 border-[#11131C] bg-[#D0D6FF] px-4 py-3 dark:border-[#323958] dark:bg-[#171B2A] sm:px-8">
        <div className="flex items-center gap-2">
          {kind === 'text' ? (
            <Hash className="h-5 w-5 text-[#4B55F6] dark:text-[#8B95FF]" />
          ) : isChilling ? (
            <Headphones className="h-5 w-5 text-[#48E58B]" />
          ) : (
            <Volume2 className="h-5 w-5 text-[#4B55F6] dark:text-[#8B95FF]" />
          )}
          <h2
            id="edit-channel-title"
            className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
          >
            {name || (kind === 'text' ? 'Text Channel' : 'Voice Channel')} — Channel Settings
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close channel settings"
          className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-colors hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#3A1924]"
        >
          <X className="h-4 w-4" />
          <span className="hidden font-mono text-[10px] tracking-wider uppercase sm:inline">ESC</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="mx-auto w-full max-w-5xl rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[4px_4px_0px_#06070C] sm:p-6">

        {/* Overview / Permissions Tabs */}
        {!isChilling && selfUid && (
          <div className="flex gap-1.5 border-b-2 border-[#11131C]/15 pb-3 dark:border-[#323958]">
            <button
              type="button"
              onClick={() => setModalTab('overview')}
              className={`rounded-lg border-[1.5px] px-3 py-1 text-xs font-extrabold ${
                modalTab === 'overview'
                  ? 'border-[#11131C] bg-[#4B55F6] text-white'
                  : 'border-transparent text-[#3B4260] hover:bg-white/60 dark:text-[#B8C1E6]'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setModalTab('permissions')}
              className={`flex items-center gap-1.5 rounded-lg border-[1.5px] px-3 py-1 text-xs font-extrabold ${
                modalTab === 'permissions'
                  ? 'border-[#11131C] bg-[#4B55F6] text-white'
                  : 'border-transparent text-[#3B4260] hover:bg-white/60 dark:text-[#B8C1E6]'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Permissions</span>
            </button>
          </div>
        )}

        {statusNote && (
          <p className="mt-3 rounded-xl border-2 border-[#11131C] bg-[#D1FAE5] px-3 py-2 text-xs font-extrabold text-[#065F46]">
            {statusNote}
          </p>
        )}

        {modalTab === 'permissions' && !isChilling && selfUid ? (
          <div className="mt-4">
            <ChannelPermissionsEditor
              server={liveServer}
              members={members}
              targetKind={kind}
              targetId={channelId}
              selfUid={selfUid}
              selfName={selfName}
              isHubPrivileged={isHubPrivileged}
              onServerUpdated={(next) => {
                setLiveServer(next);
                onServerSynced?.(next);
              }}
              onSaveFallback={onSaveServer}
              onNotify={(msg) => {
                setError(null);
                setStatusNote(msg);
                window.setTimeout(() => setStatusNote(null), 2400);
              }}
              onError={setError}
            />
          </div>
        ) : (
        <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
          {error && (
            <p className="rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-2 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="edit-channel-name"
              className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
            >
              Channel Name
            </label>
            <input
              id="edit-channel-name"
              type="text"
              autoFocus
              maxLength={ACCOUNT_LIMITS.CHANNEL_NAME_MAX}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-semibold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
            />
          </div>

          {kind === 'text' && (
            <div>
              <label
                htmlFor="edit-channel-topic"
                className="mb-1.5 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
              >
                Channel Topic
              </label>
              <input
                id="edit-channel-topic"
                type="text"
                maxLength={140}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What is this channel about?"
                className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3.5 text-sm font-medium text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
              />
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="edit-channel-category"
                className="text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
              >
                Category
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#4B55F6] hover:underline dark:text-[#8B95FF]"
              >
                <FolderPlus className="h-3 w-3" />
                <span>{showNewCat ? 'Cancel' : 'New Category'}</span>
              </button>
            </div>

            <select
              id="edit-channel-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-bold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C]"
            >
              <option value="">Default Section</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            {showNewCat && (
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  maxLength={28}
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category name"
                  className="h-9 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                />
                <button
                  type="button"
                  onClick={handleAddInlineCategory}
                  className="ink-btn flex h-9 items-center gap-1 rounded-lg bg-[#48E58B] px-3 text-xs font-extrabold text-[#11131C]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </div>

          {!isChilling && (
            <ChannelPermissionPicker
              kind={kind}
              value={allowedRoles}
              onChange={setAllowedRoles}
            />
          )}

          <div className="flex items-center justify-between gap-2 border-t-2 border-[#11131C]/15 pt-4 dark:border-[#323958]">
            {canDelete ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleDelete()}
                className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#F43F5E] px-3.5 py-2 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#E11D48] disabled:opacity-50 dark:border-[#07090E]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmDelete ? 'Confirm Delete' : 'Delete Channel'}</span>
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                Last text channel
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="ink-btn rounded-lg bg-[#ECEEFF] px-4 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="ink-btn rounded-lg bg-[#48E58B] px-4 py-2 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
        )}
      </div>
      </div>
    </div>
  );
};
