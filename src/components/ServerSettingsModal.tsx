import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardList,
  Copy,
  Crop,
  FolderPlus,
  ImagePlus,
  KeyRound,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DiscordServer,
  MemberPresence,
  ServerCategory,
  TextChannel,
  VoiceChannel,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  DEFAULT_COMMUNITY_SERVER,
  VOSKCHAT_SERVER_LOGO,
  generateInviteCode,
} from '../utils/onboardingValidation';
import { ImageCropModal } from './ImageCropModal';
import { dataUrlToFile, uploadProfileMedia } from '../lib/supabaseStorage';
import { RolesManagerPanel } from './RolesManagerPanel';
import { MemberRolesTab } from './MemberRolesTab';
import { AuditLogPanel } from './AuditLogPanel';
import { ChannelPermissionsEditor } from './ChannelPermissionsEditor';
import { AutoModSettingsPanel, WelcomeBotSettingsPanel } from './VoiceAndServerWidgets';
import { canActorManageAnyRole, evaluateMemberPermissions } from '../lib/rolesEngine';
import { getServerBadgeTone, getServerInitial } from '../utils/serverBadge';

interface ServerSettingsModalProps {
  server: DiscordServer;
  members: MemberPresence[];
  selfUid: string;
  selfName?: string;
  isHubPrivileged?: boolean;
  canManage: boolean;
  isOwnerOrHubOwner: boolean;
  onSaveConfig: (
    nextServer: DiscordServer,
    prevInviteCode: string
  ) => Promise<void> | void;
  onServerSynced?: (nextServer: DiscordServer) => void;
  onDeleteServer?: (serverId: string) => Promise<void> | void;
  onLeaveServer?: (serverId: string) => Promise<void> | void;
  initialTab?: SettingsTab;
  onClose: () => void;
}

type SettingsTab =
  | 'overview'
  | 'invite'
  | 'roles'
  | 'channels'
  | 'members'
  | 'audit'
  | 'automod'
  | 'welcome'
  | 'rules';

const SLOWMODE_OPTIONS: Array<{ label: string; seconds: number }> = [
  { label: 'Off (No Limit)', seconds: 0 },
  { label: '5 seconds', seconds: 5 },
  { label: '15 seconds', seconds: 15 },
  { label: '30 seconds', seconds: 30 },
  { label: '60 seconds', seconds: 60 },
];

function sanitizeInviteSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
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

export const ServerSettingsModal: React.FC<ServerSettingsModalProps> = ({
  server,
  members,
  selfUid,
  selfName,
  isHubPrivileged = false,
  onSaveConfig,
  onServerSynced,
  canManage,
  isOwnerOrHubOwner,
  onDeleteServer,
  onLeaveServer,
  initialTab = 'overview',
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [editingCategoryPermsId, setEditingCategoryPermsId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DiscordServer>(() => ({
    ...server,
    textChannels: server.textChannels.map((tc) => ({ ...tc })),
    voiceChannels: server.voiceChannels.map((vc) => ({ ...vc })),
    categories: (server.categories ?? []).map((c) => ({ ...c })),
    bannedIds: [...(server.bannedIds ?? [])],
    timeouts: { ...(server.timeouts ?? {}) },
    memberRoles: { ...(server.memberRoles ?? {}) },
    slowmodeSeconds: server.slowmodeSeconds ?? 0,
    welcomeMessage: server.welcomeMessage ?? '',
  }));

  const [isSaving, setIsSaving] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Category & Channel creator state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelType, setNewChannelType] = useState<'text' | 'voice' | 'chilling'>('text');
  const [newChannelCategoryId, setNewChannelCategoryId] = useState<string>('');
  const [newChannelTopic, setNewChannelTopic] = useState('');

  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingServerBanner, setUploadingServerBanner] = useState(false);
  const isDefaultCommunity = server.id === DEFAULT_COMMUNITY_SERVER.id;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cropSourceUrl) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, cropSourceUrl]);

  const canManageRoles = useMemo(
    () => canManage || canActorManageAnyRole(draft, selfUid, isHubPrivileged),
    [canManage, draft, selfUid, isHubPrivileged]
  );

  const canViewAuditLog = useMemo(() => {
    if (isHubPrivileged || draft.ownerId === selfUid) return true;
    const ev = evaluateMemberPermissions(draft, selfUid, { isHubPrivileged });
    return ev.isAdministrator || Boolean(ev.effective.view_audit_log);
  }, [draft, selfUid, isHubPrivileged]);

  const handleServerUpdatedFromApi = (nextServer: DiscordServer) => {
    setDraft(nextServer);
    onServerSynced?.(nextServer);
  };

  const fullInviteUrl = useMemo(() => {
    const slug = draft.inviteCode || server.inviteCode;
    return typeof window !== 'undefined'
      ? `${window.location.origin}/?invite=${slug}`
      : `/?invite=${slug}`;
  }, [draft.inviteCode, server.inviteCode]);

  const humanMembers = useMemo(
    () =>
      members.filter(
        (m) =>
          !m.isBot &&
          (draft.isPublic ||
            m.uid === draft.ownerId ||
            draft.memberIds.includes(m.uid))
      ),
    [members, draft.isPublic, draft.ownerId, draft.memberIds]
  );

  const onlineHumanCount = useMemo(
    () => humanMembers.filter((m) => m.status !== 'offline').length,
    [humanMembers]
  );

  const activeTimeoutCount = useMemo(() => {
    const now = Date.now();
    return Object.values(draft.timeouts ?? {}).filter((until) => until > now).length;
  }, [draft.timeouts]);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setStatusNote(msg);
    window.setTimeout(() => {
      setStatusNote((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  const persistServerDraft = async (nextDraft: DiscordServer, toastMsg: string) => {
    const cleanName = nextDraft.name.trim();
    if (cleanName.length < ACCOUNT_LIMITS.SERVER_NAME_MIN) {
      setErrorMsg('Server name must be at least 2 characters.');
      return;
    }
    const cleanSlug = sanitizeInviteSlug(nextDraft.inviteCode);
    if (cleanSlug.length < 3) {
      setErrorMsg('Invite code must be at least 3 characters.');
      return;
    }

    const normalized: DiscordServer = {
      ...nextDraft,
      name: cleanName.slice(0, ACCOUNT_LIMITS.SERVER_NAME_MAX),
      shortCode:
        nextDraft.shortCode.trim().toUpperCase().slice(0, 4) ||
        cleanName.slice(0, 2).toUpperCase(),
      inviteCode: cleanSlug,
    };

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveConfig(normalized, server.inviteCode);
      setDraft(normalized);
      showToast(toastMsg);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save server settings.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadLogo = async (file: File) => {
    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
    if (!looksLikeImage) {
      setErrorMsg('Please select an image file for the server logo.');
      return;
    }
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      if (!rawDataUrl) {
        setErrorMsg('Unable to read that image file.');
        return;
      }
      setErrorMsg(null);
      setCropSourceUrl(rawDataUrl);
    } catch {
      setErrorMsg('Unable to read that image file.');
    }
  };

  const handleUploadBanner = async (file: File) => {
    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
    if (!looksLikeImage) {
      setErrorMsg('Please select an image file for the server banner.');
      return;
    }
    setUploadingServerBanner(true);
    setErrorMsg(null);
    try {
      const uploadedUrl = await uploadProfileMedia(file, selfUid, 'banner');
      setDraft((prev) => ({ ...prev, bannerUrl: uploadedUrl }));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to upload server banner.'
      );
    } finally {
      setUploadingServerBanner(false);
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(fullInviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAddCategory = () => {
    const clean = newCategoryName.trim().slice(0, 28);
    if (clean.length < 2) {
      setErrorMsg('Category name must be at least 2 characters.');
      return;
    }
    const newCat: ServerCategory = {
      id: `cat-${Date.now()}`,
      name: clean,
    };
    const nextDraft: DiscordServer = {
      ...draft,
      categories: [...(draft.categories ?? []), newCat],
    };
    setNewCategoryName('');
    void persistServerDraft(nextDraft, `Category "${clean}" added.`);
  };

  const handleRenameCategory = (catId: string, name: string) => {
    setDraft((prev) => ({
      ...prev,
      categories: (prev.categories ?? []).map((c) =>
        c.id === catId ? { ...c, name: name.slice(0, 28) } : c
      ),
    }));
  };

  const handleDeleteCategory = (catId: string) => {
    const nextDraft: DiscordServer = {
      ...draft,
      categories: (draft.categories ?? []).filter((c) => c.id !== catId),
      textChannels: draft.textChannels.map((tc) =>
        tc.categoryId === catId ? { ...tc, categoryId: undefined } : tc
      ),
      voiceChannels: draft.voiceChannels.map((vc) =>
        vc.categoryId === catId ? { ...vc, categoryId: undefined } : vc
      ),
    };
    void persistServerDraft(
      nextDraft,
      'Category removed (channels moved to default sections).'
    );
  };

  const handleAddChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const rawName = newChannelName.trim();
    if (rawName.length < ACCOUNT_LIMITS.CHANNEL_NAME_MIN) {
      setErrorMsg('Channel name must be at least 2 characters.');
      return;
    }

    const catId = newChannelCategoryId || undefined;
    let nextDraft: DiscordServer;

    if (newChannelType === 'text') {
      const slug = sanitizeChannelSlug(rawName);
      const tc: TextChannel = {
        id: `tc-${Date.now()}`,
        name: slug,
        topic: newChannelTopic.trim() || `${draft.name} channel`,
        categoryId: catId,
      };
      nextDraft = {
        ...draft,
        textChannels: [...draft.textChannels, tc],
      };
    } else {
      const vc: VoiceChannel = {
        id:
          newChannelType === 'chilling'
            ? `vc-chilling-${Date.now()}`
            : `vc-${Date.now()}`,
        name: rawName.slice(0, ACCOUNT_LIMITS.CHANNEL_NAME_MAX),
        kind: newChannelType === 'chilling' ? 'chilling' : 'voice',
        categoryId: catId,
      };
      nextDraft = {
        ...draft,
        voiceChannels: [...draft.voiceChannels, vc],
      };
    }

    setNewChannelName('');
    setNewChannelTopic('');
    void persistServerDraft(nextDraft, 'Channel created.');
  };

  const navTabs: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ReactNode;
    visible?: boolean;
  }> = [
    { id: 'overview', label: 'Overview', icon: <Settings className="h-4 w-4" /> },
    { id: 'invite', label: 'Invite Link', icon: <Link2 className="h-4 w-4" /> },
    {
      id: 'roles',
      label: 'Roles & Perms',
      icon: <KeyRound className="h-4 w-4" />,
      visible: canManageRoles,
    },
    {
      id: 'channels',
      label: 'Categories & Add',
      icon: <FolderPlus className="h-4 w-4" />,
      visible: canManage,
    },
    {
      id: 'members',
      label: 'Members & Mod',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'audit',
      label: 'Audit Log',
      icon: <ClipboardList className="h-4 w-4" />,
      visible: canViewAuditLog,
    },
    {
      id: 'automod',
      label: 'AutoMod',
      icon: <ShieldAlert className="h-4 w-4" />,
      visible: canManage,
    },
    {
      id: 'welcome',
      label: 'Welcome Bot',
      icon: <Sparkles className="h-4 w-4" />,
      visible: canManage,
    },
    {
      id: 'rules',
      label: 'Slowmode & Stats',
      icon: <Sparkles className="h-4 w-4" />,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-settings-title"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#DCE0FF] dark:bg-[#1E2336]"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#DCE0FF] dark:bg-[#1E2336]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b-2 border-[#11131C] bg-[#D0D6FF] px-4 py-3 dark:border-[#323958] dark:bg-[#171B2A] sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {draft.iconUrl ? (
              <img
                src={draft.iconUrl}
                alt={draft.name}
                className="h-9 w-9 shrink-0 rounded-xl border-2 border-[#11131C] bg-white object-cover dark:border-[#353D5E] dark:bg-[#242A42]"
              />
            ) : (
              <span
                dir="auto"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-base font-bold leading-none ${
                  getServerBadgeTone(draft.id).staticClass
                }`}
              >
                {getServerInitial(draft.name, draft.shortCode)}
              </span>
            )}
            <div className="min-w-0">
              <h2
                id="server-settings-title"
                className="truncate font-display text-base font-extrabold text-[#11131C] dark:text-[#F1F4FF]"
              >
                {draft.name} — Server Settings
              </h2>
              <p className="text-[11px] font-semibold text-[#3B4260] dark:text-[#8E98C2]">
                {canManage
                  ? 'Full management: invite link, roles, branding, categories & moderation'
                  : 'Server info, members directory & slowmode rules'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close server settings"
            className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-colors hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#3A1924]"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline font-mono text-[10px] tracking-wider uppercase">ESC</span>
          </button>
        </div>

        {/* Mobile Tab Selector */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b-2 border-[#11131C]/15 bg-[#ECEEFF] px-3 py-2 dark:border-[#323958] dark:bg-[#151928] md:hidden">
          {navTabs
            .filter((t) => t.visible !== false)
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border-[1.5px] px-2.5 py-1.5 text-xs font-extrabold ${
                  tab === t.id
                    ? 'border-[#11131C] bg-[#4B55F6] text-white dark:border-[#8B95FF]'
                    : 'border-transparent text-[#3B4260] dark:text-[#B8C1E6]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop Left Tab Nav */}
          <nav
            aria-label="Server settings sections"
            className="hidden w-64 shrink-0 flex-col justify-between overflow-y-auto border-r-2 border-[#11131C]/20 bg-[#D0D6FF]/75 p-4 dark:border-[#323958] dark:bg-[#171B2A]/90 md:flex"
          >
            <div className="space-y-1.5">
              {navTabs
                .filter((t) => t.visible !== false)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left text-xs font-extrabold transition-all ${
                      tab === t.id
                        ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[2px_2px_0px_#06070C]'
                        : 'border-transparent text-[#1C2033] hover:bg-[#BFC7FF] dark:text-[#CBD3F2] dark:hover:bg-[#242A42]'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                ))}
            </div>

            <div className="space-y-2 border-t-2 border-[#11131C]/15 pt-3 dark:border-[#323958]">
              {!isDefaultCommunity && draft.ownerId !== selfUid && onLeaveServer && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    setIsSaving(true);
                    setErrorMsg(null);
                    try {
                      await onLeaveServer(draft.id);
                      onClose();
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Unable to leave server.'
                      );
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3 py-2 text-xs font-extrabold text-[#9F1239] hover:bg-[#FECDD3] disabled:opacity-60 dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Leave Server</span>
                </button>
              )}

              {isOwnerOrHubOwner && !isDefaultCommunity && onDeleteServer && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    setIsSaving(true);
                    setErrorMsg(null);
                    try {
                      await onDeleteServer(draft.id);
                      onClose();
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error
                          ? err.message
                          : 'Unable to delete server.'
                      );
                      setConfirmDelete(false);
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#F43F5E] px-3 py-2 text-xs font-extrabold text-white shadow-[2px_2px_0px_#11131C] hover:bg-[#E11D48] disabled:opacity-60 dark:border-[#07090E]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{confirmDelete ? 'Confirm Delete Server' : 'Delete Server'}</span>
                </button>
              )}
            </div>
          </nav>

          {/* Right Tab Content */}
          <div className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-8">
            <div className="mx-auto w-full max-w-6xl">
            {errorMsg && (
              <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3.5 py-2 text-xs font-bold text-[#9F1239] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FDA4AF]">
                <span>{errorMsg}</span>
                <button type="button" onClick={() => setErrorMsg(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {statusNote && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border-2 border-[#11131C] bg-[#D1FAE5] px-3.5 py-2 text-xs font-extrabold text-[#065F46] dark:border-[#10B981]/50 dark:bg-[#064E3B] dark:text-[#A7F3D0]">
                <Check className="h-4 w-4 shrink-0" />
                <span>{statusNote}</span>
              </div>
            )}

            {/* TAB 1: OVERVIEW */}
            {tab === 'overview' && (
              <div className="space-y-5">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
                  <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Server Identity & Logo
                  </h3>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    {draft.iconUrl ? (
                      <img
                        src={draft.iconUrl}
                        alt={draft.name}
                        className="h-16 w-16 rounded-2xl border-2 border-[#11131C] bg-white object-cover shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#242A42]"
                      />
                    ) : (
                      <div
                        dir="auto"
                        className={`flex h-16 w-16 items-center justify-center rounded-2xl font-display text-2xl font-bold leading-none ${
                          getServerBadgeTone(draft.id).staticClass
                        }`}
                      >
                        {getServerInitial(draft.name, draft.shortCode)}
                      </div>
                    )}

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadLogo(f);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="ink-btn flex items-center gap-1.5 rounded-lg bg-[#4B55F6] px-3 py-2 text-xs font-extrabold text-white"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Upload Logo</span>
                        </button>
                        {draft.iconUrl && (
                          <button
                            type="button"
                            onClick={() => setCropSourceUrl(draft.iconUrl || null)}
                            className="ink-btn flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                          >
                            <Crop className="h-3.5 w-3.5" />
                            <span>Crop</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              iconUrl: VOSKCHAT_SERVER_LOGO,
                            }))
                          }
                          className="ink-btn flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>Voskchat Mascot</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, iconUrl: '' }))
                          }
                          className="ink-btn rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#3B4260] dark:bg-[#242A42] dark:text-[#B8C1E6]"
                        >
                          Use Letters
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Server Banner */}
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                        Server Header Banner (Optional)
                      </span>
                      {canManage && draft.bannerUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, bannerUrl: '' }))
                          }
                          className="text-[11px] font-bold text-[#E11D48] hover:underline dark:text-[#FDA4AF]"
                        >
                          Remove Banner
                        </button>
                      )}
                    </div>
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadBanner(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <div
                        className="relative h-20 w-44 overflow-hidden rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#4B55F6] via-[#7C3AED] to-[#EC4899] bg-cover bg-center shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E]"
                        style={
                          draft.bannerUrl
                            ? { backgroundImage: `url(${draft.bannerUrl})` }
                            : undefined
                        }
                      >
                        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/25 px-2.5 py-2">
                          <span className="block truncate text-xs font-extrabold text-white drop-shadow">
                            {draft.name || 'Server Name'}
                          </span>
                        </div>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          disabled={uploadingServerBanner}
                          onClick={() => bannerInputRef.current?.click()}
                          className="ink-btn flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#11131C] disabled:opacity-60 dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>
                            {uploadingServerBanner ? 'Uploading...' : 'Upload Banner'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="srv-settings-name"
                        className="mb-1 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
                      >
                        Server Name
                      </label>
                      <input
                        id="srv-settings-name"
                        type="text"
                        disabled={!canManage}
                        maxLength={ACCOUNT_LIMITS.SERVER_NAME_MAX}
                        value={draft.name}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, name: e.target.value }))
                        }
                        className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3 text-sm font-semibold text-[#11131C] disabled:opacity-65 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="srv-settings-code"
                        className="mb-1 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
                      >
                        Short Badge (2-4)
                      </label>
                      <input
                        id="srv-settings-code"
                        type="text"
                        disabled={!canManage}
                        maxLength={4}
                        value={draft.shortCode}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            shortCode: e.target.value.toUpperCase(),
                          }))
                        }
                        className="h-10 w-full rounded-lg border-2 border-[#11131C] bg-white px-3 font-mono text-sm font-extrabold uppercase text-[#11131C] disabled:opacity-65 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label
                      htmlFor="srv-settings-welcome"
                      className="mb-1 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
                    >
                      Server Description / Welcome Note
                    </label>
                    <textarea
                      id="srv-settings-welcome"
                      rows={2}
                      disabled={!canManage}
                      maxLength={220}
                      value={draft.welcomeMessage ?? ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          welcomeMessage: e.target.value,
                        }))
                      }
                      placeholder="Write a welcome note or server vibe description..."
                      className="w-full rounded-lg border-2 border-[#11131C] bg-white px-3 py-2 text-xs font-medium text-[#11131C] disabled:opacity-65 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    />
                  </div>

                  {!isDefaultCommunity && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border-2 border-[#11131C]/20 bg-white px-3.5 py-2.5 dark:border-[#353D5E] dark:bg-[#151928]">
                      <div>
                        <p className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                          Public Server Discovery
                        </p>
                        <p className="text-[11px] font-medium text-[#4B5270] dark:text-[#8E98C2]">
                          {draft.isPublic
                            ? 'Anyone in Voskchat can view & join this server.'
                            : 'Private server: invite link required to join.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            isPublic: !prev.isPublic,
                          }))
                        }
                        className={`rounded-lg border-2 border-[#11131C] px-3 py-1.5 text-xs font-extrabold disabled:opacity-50 dark:border-[#353D5E] ${
                          draft.isPublic
                            ? 'bg-[#48E58B] text-[#11131C]'
                            : 'bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]'
                        }`}
                      >
                        {draft.isPublic ? 'Public' : 'Private'}
                      </button>
                    </div>
                  )}

                  {canManage && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void persistServerDraft(draft, 'Server overview updated!')
                        }
                        className="ink-btn rounded-xl bg-[#48E58B] px-5 py-2 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
                      >
                        {isSaving ? 'Saving...' : 'Save Overview'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Mobile Leave / Delete actions */}
                <div className="flex flex-wrap gap-2 md:hidden">
                  {!isDefaultCommunity && draft.ownerId !== selfUid && onLeaveServer && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={async () => {
                        setIsSaving(true);
                        setErrorMsg(null);
                        try {
                          await onLeaveServer(draft.id);
                          onClose();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error
                              ? err.message
                              : 'Unable to leave server.'
                          );
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                      className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] px-3.5 py-2 text-xs font-extrabold text-[#9F1239] disabled:opacity-60"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Leave Server</span>
                    </button>
                  )}
                  {isOwnerOrHubOwner && !isDefaultCommunity && onDeleteServer && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={async () => {
                        if (!confirmDelete) {
                          setConfirmDelete(true);
                          return;
                        }
                        setIsSaving(true);
                        setErrorMsg(null);
                        try {
                          await onDeleteServer(draft.id);
                          onClose();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error
                              ? err.message
                              : 'Unable to delete server.'
                          );
                          setConfirmDelete(false);
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                      className="flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#F43F5E] px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>
                        {confirmDelete ? 'Tap Again to Delete' : 'Delete Server'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: INVITE LINK */}
            {tab === 'invite' && (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
                  <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Custom Server Invite Link
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Customize your invite code or generate a fresh private invite link. Changing it updates your Supabase invite registry automatically.
                  </p>

                  <div className="mt-4">
                    <label
                      htmlFor="srv-invite-slug"
                      className="mb-1 block text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]"
                    >
                      Invite Code Slug
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="srv-invite-slug"
                        type="text"
                        disabled={!canManage}
                        maxLength={24}
                        value={draft.inviteCode}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            inviteCode: e.target.value.toLowerCase(),
                          }))
                        }
                        placeholder="my-cool-server"
                        className="h-10 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 font-mono text-xs font-bold text-[#11131C] disabled:opacity-65 dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                      />
                      {canManage && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              inviteCode: generateInviteCode().toLowerCase(),
                            }))
                          }
                          className="ink-btn flex h-10 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Regenerate</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="mb-1 text-xs font-bold text-[#11131C] dark:text-[#E5EAFF]">
                      Shareable URL Preview
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={fullInviteUrl}
                        aria-label="Shareable invite URL"
                        className="h-10 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 font-mono text-xs font-bold text-[#4B55F6] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#8B95FF]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopyInvite()}
                        className="ink-btn flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#4B55F6] px-3.5 text-xs font-extrabold text-white"
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {canManage && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void persistServerDraft(draft, 'Invite link updated!')
                        }
                        className="ink-btn rounded-xl bg-[#48E58B] px-5 py-2 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
                      >
                        {isSaving ? 'Saving...' : 'Save Invite Link'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: ROLES & PERMISSIONS */}
            {tab === 'roles' && canManageRoles && (
              <RolesManagerPanel
                server={draft}
                members={members}
                selfUid={selfUid}
                selfName={selfName}
                isHubPrivileged={isHubPrivileged}
                onServerUpdated={handleServerUpdatedFromApi}
                onSaveFallback={onSaveConfig}
                onNotify={showToast}
                onError={setErrorMsg}
              />
            )}

            {/* TAB 3: CATEGORIES & CHANNELS */}
            {tab === 'channels' && canManage && (
              <div className="space-y-5">
                {/* Categories Builder */}
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
                  <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Categories
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Group text, voice, or chilling channels into collapsible custom categories.
                  </p>

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      maxLength={28}
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category name (e.g. Squads, Events)"
                      className="h-9 min-w-0 flex-1 rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="ink-btn flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#48E58B] px-3 text-xs font-extrabold text-[#11131C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Category</span>
                    </button>
                  </div>

                  {(draft.categories ?? []).length > 0 && (
                    <>
                      <ul className="mt-3 space-y-2">
                        {(draft.categories ?? []).map((cat) => (
                          <li
                            key={cat.id}
                            className="flex items-center gap-2 rounded-xl border-2 border-[#11131C]/20 bg-white p-2 dark:border-[#353D5E] dark:bg-[#151928]"
                          >
                            <input
                              type="text"
                              maxLength={28}
                              value={cat.name}
                              onChange={(e) =>
                                handleRenameCategory(cat.id, e.target.value)
                              }
                              aria-label={`Category ${cat.name}`}
                              className="h-8 min-w-0 flex-1 rounded-md border border-[#11131C]/25 bg-[#F6F8FF] px-2.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCategoryPermsId(
                                  editingCategoryPermsId === cat.id ? null : cat.id
                                )
                              }
                              title="Edit category permissions"
                              className="flex h-8 shrink-0 items-center gap-1 rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-2 text-[10px] font-extrabold text-[#11131C] hover:bg-[#D0D6FF] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                            >
                              <Shield className="h-3 w-3 text-[#4B55F6] dark:text-[#8B95FF]" />
                              <span>Perms</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat.id)}
                              aria-label={`Delete category ${cat.name}`}
                              title="Delete category"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FFE4E8] text-[#E11D48] hover:bg-[#FECDD3] dark:border-[#6B2137] dark:bg-[#3A1924] dark:text-[#FB7185]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                      {editingCategoryPermsId && (
                        <div className="mt-3 rounded-xl border-2 border-[#4B55F6] bg-white p-3 dark:bg-[#151928]">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                              Category Permission Overwrites —{' '}
                              {(draft.categories ?? []).find(
                                (c) => c.id === editingCategoryPermsId
                              )?.name ?? ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingCategoryPermsId(null)}
                              aria-label="Close category permissions"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <ChannelPermissionsEditor
                            server={draft}
                            members={members}
                            targetKind="category"
                            targetId={editingCategoryPermsId}
                            selfUid={selfUid}
                            selfName={selfName}
                            isHubPrivileged={isHubPrivileged}
                            onServerUpdated={handleServerUpdatedFromApi}
                            onSaveFallback={onSaveConfig}
                            onNotify={showToast}
                            onError={setErrorMsg}
                          />
                        </div>
                      )}
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            void persistServerDraft(draft, 'Categories saved!')
                          }
                          className="ink-btn rounded-lg bg-[#48E58B] px-3.5 py-1.5 text-xs font-extrabold text-[#11131C] disabled:opacity-60"
                        >
                          {isSaving ? 'Saving...' : 'Save Categories'}
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Create Channel */}
                <form
                  onSubmit={handleAddChannel}
                  className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]"
                >
                  <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Create Channel
                  </h3>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      maxLength={ACCOUNT_LIMITS.CHANNEL_NAME_MAX}
                      value={newChannelName}
                      onChange={(e) => setNewChannelName(e.target.value)}
                      placeholder="Channel name"
                      className="h-9 rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-semibold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    />
                    <select
                      value={newChannelType}
                      onChange={(e) =>
                        setNewChannelType(
                          e.target.value as 'text' | 'voice' | 'chilling'
                        )
                      }
                      aria-label="Channel type"
                      className="h-9 rounded-lg border-2 border-[#11131C] bg-white px-2.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    >
                      <option value="text"># Text Channel</option>
                      <option value="voice">🔊 Voice Channel</option>
                      {isDefaultCommunity && (
                        <option value="chilling">🎧 Chilling (Lofi 24/7)</option>
                      )}
                    </select>
                    <select
                      value={newChannelCategoryId}
                      onChange={(e) => setNewChannelCategoryId(e.target.value)}
                      aria-label="Category assignment"
                      className="h-9 rounded-lg border-2 border-[#11131C] bg-white px-2.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    >
                      <option value="">Default Section</option>
                      {(draft.categories ?? []).map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {newChannelType === 'text' && (
                    <input
                      type="text"
                      value={newChannelTopic}
                      onChange={(e) => setNewChannelTopic(e.target.value)}
                      placeholder="Optional text channel topic..."
                      className="mt-2.5 h-9 w-full rounded-lg border-2 border-[#11131C] bg-white px-3 text-xs font-medium text-[#11131C] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]"
                    />
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                      Tip: Click the gear icon next to any channel in the left sidebar to edit or delete it.
                    </p>
                    <button
                      type="submit"
                      className="ink-btn flex items-center gap-1.5 rounded-lg bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Channel</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 4: MEMBERS & MODERATION */}
            {tab === 'members' && (
              <MemberRolesTab
                server={draft}
                members={members}
                selfUid={selfUid}
                selfName={selfName}
                isHubPrivileged={isHubPrivileged}
                isDefaultCommunity={isDefaultCommunity}
                onServerUpdated={handleServerUpdatedFromApi}
                onSaveFallback={onSaveConfig}
                onNotify={showToast}
                onError={setErrorMsg}
              />
            )}

            {/* TAB: AUDIT LOG */}
            {tab === 'audit' && (
              <AuditLogPanel
                server={draft}
                selfUid={selfUid}
                isHubPrivileged={isHubPrivileged}
              />
            )}

            {/* TAB 5: SLOWMODE & STATS */}
            {tab === 'rules' && (
              <div className="space-y-5">
                <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A] dark:shadow-[3px_3px_0px_#06070C]">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#4B55F6] dark:text-[#8B95FF]" />
                    <h3 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                      Chat Slowmode
                    </h3>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                    Limit how fast regular members can send consecutive messages in text channels. Moderators & owners bypass slowmode.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {SLOWMODE_OPTIONS.map((opt) => {
                      const active = (draft.slowmodeSeconds ?? 0) === opt.seconds;
                      return (
                        <button
                          key={opt.seconds}
                          type="button"
                          disabled={!canManage}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              slowmodeSeconds: opt.seconds,
                            }))
                          }
                          className={`rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-all disabled:opacity-60 ${
                            active
                              ? 'border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#8B95FF]'
                              : 'border-[#11131C]/30 bg-white text-[#11131C] hover:bg-[#DCE0FF] dark:border-[#353D5E] dark:bg-[#151928] dark:text-[#F1F4FF]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {canManage && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void persistServerDraft(draft, 'Slowmode rule saved!')
                        }
                        className="ink-btn rounded-xl bg-[#48E58B] px-5 py-2 text-xs font-extrabold text-[#11131C]"
                      >
                        {isSaving ? 'Saving...' : 'Save Slowmode'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Server Stats Grid */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A]">
                    <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                      Members
                    </p>
                    <p className="mt-1 font-display text-xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
                      {humanMembers.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A]">
                    <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                      Online Now
                    </p>
                    <p className="mt-1 font-display text-xl font-extrabold text-[#22C55E] tabular-nums">
                      {onlineHumanCount}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A]">
                    <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                      Text / Voice
                    </p>
                    <p className="mt-1 font-display text-xl font-extrabold text-[#4B55F6] tabular-nums dark:text-[#8B95FF]">
                      {draft.textChannels.length} / {draft.voiceChannels.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A]">
                    <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                      Categories
                    </p>
                    <p className="mt-1 font-display text-xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
                      {(draft.categories ?? []).length}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A]">
                    <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                      Active Timeouts
                    </p>
                    <p className="mt-1 font-display text-xl font-extrabold text-[#F59E0B] tabular-nums">
                      {activeTimeoutCount}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-3.5 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#171B2A]">
                    <p className="font-mono text-[10px] font-extrabold uppercase text-[#4B5270] dark:text-[#8E98C2]">
                      Banned
                    </p>
                    <p className="mt-1 font-display text-xl font-extrabold text-[#F43F5E] tabular-nums">
                      {(draft.bannedIds ?? []).length}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {tab === 'automod' && (
              <div className="mx-auto max-w-3xl">
                <AutoModSettingsPanel serverId={draft.id} canManage={canManage} />
              </div>
            )}

            {tab === 'welcome' && (
              <div className="mx-auto max-w-3xl">
                <WelcomeBotSettingsPanel server={draft} canManage={canManage} />
              </div>
            )}
            </div>
          </div>
        </div>
      </div>

      {cropSourceUrl && (
        <ImageCropModal
          imageSrc={cropSourceUrl}
          title="Edit Image"
          outputSize={256}
          maxDataUrlBytes={44_000}
          onCancel={() => setCropSourceUrl(null)}
          onApply={async (croppedDataUrl) => {
            setCropSourceUrl(null);
            setErrorMsg(null);
            try {
              const iconFile = dataUrlToFile(croppedDataUrl, `server-${draft.id}`);
              const uploadedUrl = await uploadProfileMedia(
                iconFile,
                selfUid,
                'server'
              );
              const nextDraft: DiscordServer = {
                ...draft,
                iconUrl: uploadedUrl,
              };
              setDraft(nextDraft);
              void persistServerDraft(nextDraft, 'Server logo uploaded & saved!');
            } catch (err) {
              setErrorMsg(
                err instanceof Error
                  ? err.message
                  : 'Unable to upload server logo to Cloudflare R2.'
              );
            }
          }}
        />
      )}
    </div>
  );
};
