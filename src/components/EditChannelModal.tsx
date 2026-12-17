import React, { useState } from 'react';
import {
  FolderPlus,
  Hash,
  Headphones,
  Plus,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  DiscordServer,
  ServerCategory,
  TextChannel,
  VoiceChannel,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  isChillingChannel,
} from '../utils/onboardingValidation';

interface EditChannelModalProps {
  server: DiscordServer;
  channelId: string;
  kind: 'text' | 'voice';
  onSaveServer: (
    nextServer: DiscordServer,
    prevInviteCode: string
  ) => Promise<void> | void;
  onClose: () => void;
}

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
  onSaveServer,
  onClose,
}) => {
  const targetText: TextChannel | undefined =
    kind === 'text'
      ? server.textChannels.find((t) => t.id === channelId)
      : undefined;
  const targetVoice: VoiceChannel | undefined =
    kind === 'voice'
      ? server.voiceChannels.find((v) => v.id === channelId)
      : undefined;

  const [name, setName] = useState(
    targetText?.name ?? targetVoice?.name ?? ''
  );
  const [topic, setTopic] = useState(targetText?.topic ?? '');
  const [categoryId, setCategoryId] = useState(
    targetText?.categoryId ?? targetVoice?.categoryId ?? ''
  );
  const [categories, setCategories] = useState<ServerCategory[]>(
    () => (server.categories ?? []).map((c) => ({ ...c }))
  );
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

      const nextServer: DiscordServer = {
        ...server,
        categories: nextCategories,
        textChannels:
          kind === 'text'
            ? server.textChannels.map((tc) =>
                tc.id === channelId
                  ? {
                      ...tc,
                      name: sanitizeChannelSlug(trimmed),
                      topic: topic.trim(),
                      categoryId: assignedCatId,
                    }
                  : tc
              )
            : server.textChannels,
        voiceChannels:
          kind === 'voice'
            ? server.voiceChannels.map((vc) =>
                vc.id === channelId
                  ? {
                      ...vc,
                      name: trimmed.slice(0, ACCOUNT_LIMITS.CHANNEL_NAME_MAX),
                      categoryId: assignedCatId,
                    }
                  : vc
              )
            : server.voiceChannels,
      };

      await onSaveServer(nextServer, server.inviteCode);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11131C]/60 p-4 backdrop-blur-xs"
    >
      <div className="ink-card w-full max-w-md rounded-2xl bg-[#DCE0FF] p-6 dark:bg-[#1E2336]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {kind === 'text' ? (
              <Hash className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            ) : isChilling ? (
              <Headphones className="h-4 w-4 text-[#48E58B]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
            )}
            <h2
              id="edit-channel-title"
              className="font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
            >
              Edit {kind === 'text' ? 'Text Channel' : isChilling ? 'Chilling Channel' : 'Voice Channel'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-white text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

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
      </div>
    </div>
  );
};
