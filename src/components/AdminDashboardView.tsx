import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Check,
  Crown,
  Eye,
  Gift,
  Lock,
  Menu,
  MessageCircle,
  MessageSquare,
  MonitorUp,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  ChannelMessage,
  DiscordServer,
  HubRole,
  MemberPresence,
  PresenceStatus,
} from '../types/voice';
import { ChannelMessageStub } from '../lib/supabaseDb';
import {
  isHubPrivilegedRole,
  isOwnerEmail,
  resolveHubRole,
} from '../utils/adminPermissions';
import { DEFAULT_COMMUNITY_SERVER } from '../utils/onboardingValidation';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge, ManagerBadge, OwnerBadge } from './OwnerBadge';
import { VcoinLogoIcon } from './QuestsView';
import { AdminPulseSection } from './AdminPulseSection';

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  avatar: string;
  status: PresenceStatus;
  customStatus: string;
  theme: string;
  hubRole?: HubRole;
  createdAt: string;
  updatedAt: string;
}

interface AdminDashboardViewProps {
  isOwner: boolean;
  selfHubRole?: HubRole;
  hubRolesMap?: Record<string, HubRole>;
  selfUid: string;
  selfEmail?: string;
  members: MemberPresence[];
  adminUsers: AdminUserRecord[];
  servers: DiscordServer[];
  channelMessageStubs: ChannelMessageStub[];
  channelMessages: ChannelMessage[];
  isLoadingAdminData?: boolean;
  adminError?: string | null;
  lastRefreshedAt?: number;
  onRefresh: () => void;
  onInspectMember: (member: MemberPresence) => void;
  onOpenDm: (peerUid: string) => void;
  onSelectServer: (serverId: string) => void;
  onSetHubRole?: (targetUid: string, role: HubRole) => Promise<void>;
  onSendVcoinGift?: (
    targetUid: string,
    amount: number,
    note?: string
  ) => Promise<void>;
  selfVcoinBalance?: number;
  onRootOwnerAddVcoin?: (amount: number) => Promise<void> | void;
  onCreateServer?: () => void;
  onDeleteServer?: (serverId: string) => Promise<void>;
  onPulseModerationSync?: (
    verifiedHandles: string[],
    suspendedHandles: string[]
  ) => Promise<void>;
  onPulseClearHandleDrops?: (handle: string, dropIds: string[]) => Promise<void> | void;
  onOpenMobileSidebar: () => void;
}

type RosterFilter = 'all' | 'online' | 'voice' | 'offline';
type RosterSort = 'status' | 'recent' | 'name';

const STATUS_DOT: Record<PresenceStatus, string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

const STATUS_LABEL: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do Not Disturb',
  offline: 'Offline',
};

const STATUS_RING_COLOR: Record<PresenceStatus, string> = {
  online: '#22C55E',
  idle: '#F59E0B',
  dnd: '#F43F5E',
  offline: '#94A3B8',
};

const STATUS_SORT_WEIGHT: Record<PresenceStatus, number> = {
  online: 0,
  idle: 1,
  dnd: 2,
  offline: 3,
};

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Active recently';
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatShortDate(iso);
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  isOwner,
  selfHubRole,
  hubRolesMap = {},
  selfUid,
  selfEmail,
  members,
  adminUsers,
  servers,
  channelMessageStubs,
  channelMessages,
  isLoadingAdminData = false,
  adminError = null,
  lastRefreshedAt,
  onRefresh,
  onInspectMember,
  onOpenDm,
  onSelectServer,
  onSetHubRole,
  onSendVcoinGift,
  selfVcoinBalance = 0,
  onRootOwnerAddVcoin,
  onCreateServer,
  onDeleteServer,
  onPulseModerationSync,
  onPulseClearHandleDrops,
  onOpenMobileSidebar,
}) => {
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [rosterSort, setRosterSort] = useState<RosterSort>('status');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredStatus, setHoveredStatus] = useState<PresenceStatus | null>(null);
  const [selectedRoleUid, setSelectedRoleUid] = useState<string>('');
  const [selectedRoleValue, setSelectedRoleValue] = useState<HubRole>('manager');
  const [savingRoleUid, setSavingRoleUid] = useState<string | null>(null);
  const [roleFeedback, setRoleFeedback] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [confirmDeleteServerId, setConfirmDeleteServerId] = useState<string | null>(null);
  const [deletingServerId, setDeletingServerId] = useState<string | null>(null);
  const [serverActionError, setServerActionError] = useState<string | null>(null);
  const [serverActionFeedback, setServerActionFeedback] = useState<string | null>(null);

  const giftSectionRef = useRef<HTMLElement | null>(null);
  const [giftTargetUid, setGiftTargetUid] = useState<string>('');
  const [giftAmountStr, setGiftAmountStr] = useState<string>('100');
  const [giftNote, setGiftNote] = useState<string>('');
  const [sendingGift, setSendingGift] = useState(false);
  const [giftFeedback, setGiftFeedback] = useState<string | null>(null);
  const [giftError, setGiftError] = useState<string | null>(null);

  const [rootSelfAmountStr, setRootSelfAmountStr] = useState<string>('1000');
  const [addingRootSelfVcoin, setAddingRootSelfVcoin] = useState(false);
  const [rootSelfFeedback, setRootSelfFeedback] = useState<string | null>(null);
  const [rootSelfError, setRootSelfError] = useState<string | null>(null);

  const isRootOwnerSelf = isOwnerEmail(selfEmail);
  const effectiveSelfRole: HubRole =
    selfHubRole ??
    resolveHubRole({
      email: selfEmail,
      explicitRole: hubRolesMap[selfUid],
      isOwnerFlag: isOwner,
    });
  const canAccessAdmin = isOwner || isHubPrivilegedRole(effectiveSelfRole);

  const serverNameById = useMemo(
    () => new Map(servers.map((s) => [s.id, s])),
    [servers]
  );

  // Merge full auth-table user records (when admin RLS is applied) with live member presence directory
  const mergedAccounts = useMemo(() => {
    const memberByUid = new Map(members.map((m) => [m.uid, m]));
    const userByUid = new Map(adminUsers.map((u) => [u.uid, u]));
    const allUids = new Set<string>([
      ...members.map((m) => m.uid),
      ...adminUsers.map((u) => u.uid),
    ]);

    return Array.from(allUids).map((uid) => {
      const m = memberByUid.get(uid);
      const u = userByUid.get(uid);
      const email =
        u?.email || m?.email || (uid === selfUid ? selfEmail ?? '' : '');
      const status: PresenceStatus = m?.status ?? u?.status ?? 'offline';
      const displayName = m?.displayName || u?.displayName || 'Member';
      const username = m?.username || u?.username || 'member';
      const avatar = m?.avatar || u?.avatar || '';
      const customStatus = m?.customStatus ?? u?.customStatus ?? '';
      const isRootOwner = isOwnerEmail(email);
      const hubRole = resolveHubRole({
        email,
        explicitRole: hubRolesMap[uid] ?? m?.hubRole ?? u?.hubRole,
        isOwnerFlag: Boolean(m?.isOwner),
      });
      const ownerAccount = hubRole === 'owner';

      const presence: MemberPresence = m
        ? {
            ...m,
            hubRole,
            isOwner: ownerAccount,
            email: email || m.email,
          }
        : {
            uid,
            displayName,
            username,
            avatar,
            status,
            customStatus,
            isDirectoryListed: true,
            activeVoiceServerId: '',
            activeVoiceChannelId: '',
            isMuted: false,
            isDeafened: false,
            isSharingScreen: false,
            isOwner: ownerAccount,
            hubRole,
            email,
            createdAt: u?.createdAt,
            updatedAt: u?.updatedAt,
          };

      const activeSrv = presence.activeVoiceServerId
        ? serverNameById.get(presence.activeVoiceServerId)
        : undefined;
      const activeVc = activeSrv?.voiceChannels.find(
        (v) => v.id === presence.activeVoiceChannelId
      );

      return {
        uid,
        email,
        displayName,
        username,
        avatar,
        status,
        customStatus,
        isRootOwner,
        hubRole,
        isOwnerAccount: ownerAccount,
        inVoice: Boolean(presence.activeVoiceChannelId),
        voiceLocation:
          activeSrv && activeVc
            ? `${activeSrv.name} · ${activeVc.name}`
            : presence.activeVoiceChannelId
              ? 'In Voice Room'
              : '',
        isSharingScreen: presence.isSharingScreen,
        createdAt: u?.createdAt || m?.createdAt || '',
        updatedAt: m?.updatedAt || u?.updatedAt || '',
        presence,
      };
    });
  }, [
    members,
    adminUsers,
    hubRolesMap,
    selfUid,
    selfEmail,
    serverNameById,
  ]);

  const metrics = useMemo(() => {
    const totalUsers = mergedAccounts.length;
    const byStatus: Record<PresenceStatus, number> = {
      online: 0,
      idle: 0,
      dnd: 0,
      offline: 0,
    };
    let inVoiceCount = 0;
    let liveStreamsCount = 0;
    let registeredLast7d = 0;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    mergedAccounts.forEach((acc) => {
      byStatus[acc.status] += 1;
      if (acc.inVoice) inVoiceCount += 1;
      if (acc.isSharingScreen) liveStreamsCount += 1;
      if (acc.createdAt) {
        const ts = new Date(acc.createdAt).getTime();
        if (!Number.isNaN(ts) && ts >= sevenDaysAgo) {
          registeredLast7d += 1;
        }
      }
    });

    const onlineTotal = byStatus.online + byStatus.idle + byStatus.dnd;
    const onlinePct =
      totalUsers > 0 ? Math.round((onlineTotal / totalUsers) * 100) : 0;

    const totalChannels = servers.reduce(
      (sum, srv) => sum + srv.textChannels.length + srv.voiceChannels.length,
      0
    );

    // Deduplicate message stubs + loaded channelMessages
    const uniqueMsgIds = new Map<string, { serverId: string; createdAtMs: number }>();
    channelMessageStubs.forEach((s) =>
      uniqueMsgIds.set(s.id, { serverId: s.serverId, createdAtMs: s.createdAtMs })
    );
    channelMessages.forEach((m) =>
      uniqueMsgIds.set(m.id, { serverId: m.serverId, createdAtMs: m.createdAtMs })
    );

    const msgCountByServer = new Map<string, number>();
    const last24hCut = Date.now() - 24 * 60 * 60 * 1000;
    let messagesLast24h = 0;

    uniqueMsgIds.forEach((item) => {
      msgCountByServer.set(
        item.serverId,
        (msgCountByServer.get(item.serverId) ?? 0) + 1
      );
      if (item.createdAtMs >= last24hCut) {
        messagesLast24h += 1;
      }
    });

    const serverActivity = servers
      .map((srv) => {
        const msgCount = msgCountByServer.get(srv.id) ?? 0;
        const voiceActive = mergedAccounts.filter(
          (acc) => acc.presence.activeVoiceServerId === srv.id
        ).length;
        return {
          server: srv,
          msgCount,
          voiceActive,
          channelCount: srv.textChannels.length + srv.voiceChannels.length,
        };
      })
      .sort((a, b) => b.msgCount - a.msgCount || b.voiceActive - a.voiceActive);

    return {
      totalUsers,
      onlineTotal,
      onlinePct,
      byStatus,
      inVoiceCount,
      liveStreamsCount,
      registeredLast7d,
      totalServers: servers.length,
      totalChannels,
      totalMessages: uniqueMsgIds.size,
      messagesLast24h,
      serverActivity,
    };
  }, [mergedAccounts, servers, channelMessageStubs, channelMessages]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = mergedAccounts.filter((acc) => {
      if (rosterFilter === 'online' && acc.status === 'offline') return false;
      if (rosterFilter === 'voice' && !acc.inVoice) return false;
      if (rosterFilter === 'offline' && acc.status !== 'offline') return false;
      if (q) {
        const hay =
          `${acc.displayName} ${acc.username} ${acc.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (rosterSort === 'name') {
        return a.displayName.localeCompare(b.displayName);
      }
      if (rosterSort === 'recent') {
        const ta = new Date(a.createdAt || a.updatedAt || 0).getTime() || 0;
        const tb = new Date(b.createdAt || b.updatedAt || 0).getTime() || 0;
        return tb - ta || a.displayName.localeCompare(b.displayName);
      }
      return (
        STATUS_SORT_WEIGHT[a.status] - STATUS_SORT_WEIGHT[b.status] ||
        Number(b.inVoice) - Number(a.inVoice) ||
        a.displayName.localeCompare(b.displayName)
      );
    });

    return list;
  }, [mergedAccounts, rosterFilter, rosterSort, searchQuery]);

  // Donut Chart Segments
  const donutSegments = useMemo(() => {
    const radius = 50;
    const circumference = 2 * Math.PI * radius;
    const total = Math.max(1, metrics.totalUsers);
    const order: PresenceStatus[] = ['online', 'idle', 'dnd', 'offline'];
    let offsetAccum = 0;

    return order.map((status) => {
      const count = metrics.byStatus[status];
      const fraction = metrics.totalUsers > 0 ? count / total : 0;
      const dashLength = fraction * circumference;
      const segment = {
        status,
        count,
        pct: Math.round(fraction * 100),
        color: STATUS_RING_COLOR[status],
        dashArray: `${dashLength} ${circumference}`,
        dashOffset: -offsetAccum,
      };
      offsetAccum += dashLength;
      return segment;
    });
  }, [metrics]);

  const assignableAccounts = useMemo(
    () =>
      mergedAccounts
        .filter((acc) => !acc.isRootOwner)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [mergedAccounts]
  );

  const privilegedAccounts = useMemo(
    () =>
      mergedAccounts
        .filter((acc) => acc.hubRole === 'owner' || acc.hubRole === 'manager')
        .sort((a, b) => {
          if (a.hubRole !== b.hubRole) {
            return a.hubRole === 'owner' ? -1 : 1;
          }
          return a.displayName.localeCompare(b.displayName);
        }),
    [mergedAccounts]
  );

  const handleAssignRole = async (targetUid: string, nextRole: HubRole) => {
    if (!onSetHubRole || !targetUid) return;
    setRoleError(null);
    setRoleFeedback(null);
    setSavingRoleUid(targetUid);
    try {
      await onSetHubRole(targetUid, nextRole);
      const target = mergedAccounts.find((a) => a.uid === targetUid);
      const roleLabel =
        nextRole === 'owner'
          ? 'Owner (Crown Badge)'
          : nextRole === 'manager'
            ? 'Manager (Shield Badge)'
            : 'Member';
      setRoleFeedback(
        `${target?.displayName ?? 'User'} is now ${roleLabel} across the hub.`
      );
    } catch (err) {
      setRoleError(
        err instanceof Error ? err.message : 'Unable to update hub role.'
      );
    } finally {
      setSavingRoleUid(null);
    }
  };

  const handleSendGift = async () => {
    if (!onSendVcoinGift) return;
    setGiftError(null);
    setGiftFeedback(null);
    if (!giftTargetUid) {
      setGiftError('Select a user to send the Vcoin gift to.');
      return;
    }
    const parsedAmount = Math.floor(Number(giftAmountStr));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 1_000_000) {
      setGiftError('Enter a valid Vcoin amount between 1 and 1,000,000.');
      return;
    }
    setSendingGift(true);
    try {
      await onSendVcoinGift(giftTargetUid, parsedAmount, giftNote.trim() || undefined);
      const target = mergedAccounts.find((a) => a.uid === giftTargetUid);
      setGiftFeedback(
        `Sent a +${parsedAmount.toLocaleString()} Vcoin Gift Box to ${target?.displayName ?? 'user'}! They can open it when they check Voskchat.`
      );
      setGiftNote('');
    } catch (err) {
      setGiftError(
        err instanceof Error ? err.message : 'Unable to send Vcoin gift.'
      );
    } finally {
      setSendingGift(false);
    }
  };

  if (!canAccessAdmin) {
    return (
      <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-center bg-[#E2E6FF] p-6 text-center dark:bg-[#1D2235]">
        <div className="max-w-sm rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-6 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[4px_4px_0px_#06070C]">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#FFE4E8] text-[#E11D48] dark:border-[#07090E] dark:bg-[#3A1924] dark:text-[#FB7185]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
            Restricted Hub Console
          </h2>
          <p className="mt-1.5 text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
            Only verified Voskchat Hub Owners and Managers can access full
            administrative analytics and user controls.
          </p>
        </div>
      </div>
    );
  }

  const maxServerMsgs = Math.max(
    1,
    ...metrics.serverActivity.map((item) => item.msgCount)
  );
  const activeVoiceRooms = metrics.serverActivity.flatMap((item) =>
    item.server.voiceChannels
      .map((vc) => {
        const occupants = mergedAccounts.filter(
          (acc) =>
            acc.presence.activeVoiceServerId === item.server.id &&
            acc.presence.activeVoiceChannelId === vc.id
        );
        return {
          server: item.server,
          channel: vc,
          occupants,
        };
      })
      .filter((r) => r.occupants.length > 0)
  );

  const hasEmailsUnlocked = adminUsers.length > 1 || metrics.totalUsers <= 1;

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#E2E6FF] dark:bg-[#1D2235]">
      {/* Top Admin Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b-2 border-[#11131C] bg-[#D8DCFF] px-3 dark:border-[#323958] dark:bg-[#1A1F30] sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation"
            className="ink-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-[#F1F4FF] md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]">
            <ShieldCheck className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                Admin Panel · Hub Analytics
              </h1>
              <HubRoleBadge role={effectiveSelfRole} size="xs" tooltipSide="bottom" />
            </div>
            <p className="hidden truncate font-mono text-[10px] font-semibold text-[#3B4260] dark:text-[#8E98C2] sm:block">
              Full Permission {effectiveSelfRole === 'manager' ? 'Manager' : 'Owner'} ·{' '}
              {selfEmail || 'forverlaster@gmail.com'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {lastRefreshedAt && (
            <span className="hidden font-mono text-[11px] font-semibold text-[#3B4260] tabular-nums dark:text-[#8E98C2] md:inline">
              Synced{' '}
              {new Date(lastRefreshedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoadingAdminData}
            className="ink-btn flex h-8 items-center gap-1.5 rounded-lg bg-[#ECEEFF] px-3 text-xs font-extrabold whitespace-nowrap text-[#11131C] hover:bg-white disabled:opacity-60 dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2C3352]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingAdminData ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* Scrollable Analytics Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        {/* Optional hint if admin RLS policies in schema.sql haven't been re-applied yet */}
        {!hasEmailsUnlocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-[#FEF3C7] px-4 py-2.5 text-xs font-bold text-[#78350F] shadow-[2px_2px_0px_#11131C] dark:border-[#6B501B] dark:bg-[#362912] dark:text-[#FCD34D] dark:shadow-[2px_2px_0px_#06070C]">
            <span>
              Live roster & analytics active. Run the updated{' '}
              <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
                supabase/schema.sql
              </code>{' '}
              in Supabase SQL Editor to also unlock account emails & registration
              dates across all users.
            </span>
          </div>
        )}

        {/* KPI Cards Strip */}
        <section
          aria-label="Key Hub Metrics"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
        >
          {/* KPI 1: Registered Users */}
          <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                Registered Users
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#A5AEFF] text-[#11131C] dark:border-[#07090E]">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-mono text-3xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
              {metrics.totalUsers}
            </p>
            <p className="mt-1 text-xs font-semibold text-[#3B4260] tabular-nums dark:text-[#B8C1E6]">
              {metrics.registeredLast7d > 0
                ? `+${metrics.registeredLast7d} joined last 7d`
                : `${metrics.totalUsers} total hub accounts`}
            </p>
          </div>

          {/* KPI 2: Online Right Now */}
          <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                Online Right Now
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] dark:border-[#07090E]">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="font-mono text-3xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
                {metrics.onlineTotal}
              </p>
              <span className="rounded border border-[#11131C]/25 bg-[#48E58B]/30 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-[#15803D] tabular-nums dark:border-[#48E58B]/40 dark:bg-[#48E58B]/15 dark:text-[#48E58B]">
                {metrics.onlinePct}% active
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] font-semibold text-[#3B4260] tabular-nums dark:text-[#B8C1E6]">
              {metrics.byStatus.online} Online · {metrics.byStatus.idle} Idle ·{' '}
              {metrics.byStatus.dnd} DND
            </p>
          </div>

          {/* KPI 3: Voice & Live Streams */}
          <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                Voice & Streams
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#4B55F6] text-white dark:border-[#07090E]">
                <Volume2 className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <p className="font-mono text-3xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
                {metrics.inVoiceCount}
              </p>
              {metrics.liveStreamsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white tabular-nums dark:border-[#07090E]">
                  <MonitorUp className="h-3 w-3" />
                  {metrics.liveStreamsCount} LIVE
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-semibold text-[#3B4260] tabular-nums dark:text-[#B8C1E6]">
              {activeVoiceRooms.length} active voice{' '}
              {activeVoiceRooms.length === 1 ? 'room' : 'rooms'} right now
            </p>
          </div>

          {/* KPI 4: Servers & Message Volume */}
          <div className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                Hub Content
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C] dark:border-[#07090E]">
                <MessageSquare className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-mono text-3xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
              {metrics.totalMessages}
            </p>
            <p className="mt-1 font-mono text-[11px] font-semibold text-[#3B4260] tabular-nums dark:text-[#B8C1E6]">
              {metrics.totalServers} servers · {metrics.totalChannels} channels
              {metrics.messagesLast24h > 0
                ? ` · ${metrics.messagesLast24h} today`
                : ''}
            </p>
          </div>
        </section>

        {/* Visual Analytics Row: Presence Donut + Server Activity Bars */}
        <section
          aria-label="Analytics Charts"
          className="grid grid-cols-1 gap-4 lg:grid-cols-12"
        >
          {/* Left 5 cols: Presence Distribution Donut + Live Voice Rooms */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Live Presence Telemetry
                </h2>
                <span className="rounded border border-[#11131C]/20 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#3B4260] tabular-nums dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#CBD3F2]">
                  REALTIME
                </span>
              </div>

              <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
                {/* Interactive SVG Donut Chart */}
                <div className="relative h-36 w-36 shrink-0">
                  <svg
                    viewBox="0 0 132 132"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label="User presence status distribution"
                  >
                    <circle
                      cx="66"
                      cy="66"
                      r="50"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="18"
                      className="text-[#D0D6FF] dark:text-[#171B2A]"
                    />
                    {metrics.totalUsers > 0 &&
                      donutSegments.map(
                        (seg) =>
                          seg.count > 0 && (
                            <circle
                              key={seg.status}
                              cx="66"
                              cy="66"
                              r="50"
                              fill="none"
                              stroke={seg.color}
                              strokeWidth={
                                hoveredStatus === seg.status ? '21' : '18'
                              }
                              strokeDasharray={seg.dashArray}
                              strokeDashoffset={seg.dashOffset}
                              className="cursor-pointer transition-all duration-150"
                              onMouseEnter={() => setHoveredStatus(seg.status)}
                              onMouseLeave={() => setHoveredStatus(null)}
                            />
                          )
                      )}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-2xl font-extrabold text-[#11131C] tabular-nums dark:text-[#F1F4FF]">
                      {hoveredStatus
                        ? metrics.byStatus[hoveredStatus]
                        : metrics.onlineTotal}
                    </span>
                    <span className="font-mono text-[10px] font-bold tracking-wide text-[#4B5270] uppercase dark:text-[#8E98C2]">
                      {hoveredStatus
                        ? STATUS_LABEL[hoveredStatus]
                        : 'Online Now'}
                    </span>
                  </div>
                </div>

                {/* Legend Breakdown */}
                <div className="w-full flex-1 space-y-2">
                  {donutSegments.map((seg) => (
                    <button
                      key={seg.status}
                      type="button"
                      onMouseEnter={() => setHoveredStatus(seg.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() =>
                        setRosterFilter(
                          seg.status === 'offline' ? 'offline' : 'online'
                        )
                      }
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                        hoveredStatus === seg.status
                          ? 'border-[#11131C] bg-white dark:border-[#8B95FF] dark:bg-[#171B2A]'
                          : 'border-transparent bg-white/60 hover:bg-white dark:bg-[#171B2A]/60 dark:hover:bg-[#171B2A]'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#11131C] dark:text-[#F1F4FF]">
                        <span
                          className={`h-2.5 w-2.5 rounded-full border border-[#11131C] dark:border-[#07090E] ${STATUS_DOT[seg.status]}`}
                        />
                        <span>{STATUS_LABEL[seg.status]}</span>
                      </span>
                      <span className="font-mono text-xs font-extrabold text-[#3B4260] tabular-nums dark:text-[#CBD3F2]">
                        {seg.count}{' '}
                        <span className="text-[10px] text-[#64748B] dark:text-[#8E98C2]">
                          ({seg.pct}%)
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Active Voice Rooms Strip */}
            <div className="mt-4 border-t border-[#11131C]/15 pt-3 dark:border-white/10">
              <p className="mb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                Live Voice Channels ({activeVoiceRooms.length})
              </p>
              {activeVoiceRooms.length === 0 ? (
                <p className="text-xs font-medium text-[#4B5270] dark:text-[#8E98C2]">
                  No members are inside voice channels right now.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activeVoiceRooms.map((room) => (
                    <div
                      key={`${room.server.id}_${room.channel.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#11131C] bg-white px-2.5 py-1 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#4B55F6] dark:text-[#8B95FF]" />
                      <span>
                        {room.server.shortCode} · {room.channel.name}
                      </span>
                      <span className="rounded bg-[#48E58B] px-1.5 py-0.2 font-mono text-[10px] font-extrabold text-[#11131C] tabular-nums">
                        {room.occupants.length}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 7 cols: Server & Channel Message Activity Chart */}
          <div className="flex flex-col justify-between rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C] lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    Server Activity & Channel Footprint
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                    Owners & Managers can open, edit, create, or delete any server
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {onCreateServer && (
                    <button
                      type="button"
                      onClick={onCreateServer}
                      className="ink-btn flex h-7 items-center gap-1 rounded-lg bg-[#48E58B] px-2.5 text-[11px] font-extrabold text-[#11131C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Server</span>
                    </button>
                  )}
                  <span className="flex items-center gap-1 rounded border border-[#11131C]/20 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#3B4260] tabular-nums dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#CBD3F2]">
                    <Server className="h-3 w-3" />
                    {servers.length} SERVERS
                  </span>
                </div>
              </div>

              {adminError && (
                <div className="mt-3 rounded-xl border-2 border-[#11131C] bg-[#FFE4E6] px-3 py-2 text-xs font-bold text-[#BE123C] dark:bg-[#3A1622] dark:text-[#FDA4AF]">
                  {adminError}
                </div>
              )}
              {serverActionError && (
                <div className="mt-3 rounded-xl border-2 border-[#11131C] bg-[#FFE4E6] px-3 py-2 text-xs font-bold text-[#BE123C] dark:bg-[#3A1622] dark:text-[#FDA4AF]">
                  {serverActionError}
                </div>
              )}
              {serverActionFeedback && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]">
                  <Check className="h-3.5 w-3.5" />
                  <span>{serverActionFeedback}</span>
                </div>
              )}

              <div className="mt-4 space-y-3">
                {metrics.serverActivity.map((row) => {
                  const pct = Math.max(
                    6,
                    Math.round((row.msgCount / maxServerMsgs) * 100)
                  );
                  const isDefaultLounge =
                    row.server.id === DEFAULT_COMMUNITY_SERVER.id;
                  const isConfirmingDel =
                    confirmDeleteServerId === row.server.id;
                  return (
                    <div key={row.server.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onSelectServer(row.server.id)}
                          className="group flex min-w-0 items-center gap-2 text-left font-extrabold text-[#11131C] hover:text-[#4B55F6] dark:text-[#F1F4FF] dark:hover:text-[#8B95FF]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-[1.5px] border-[#11131C] bg-[#4B55F6] font-mono text-[9px] font-extrabold text-white dark:border-[#07090E]">
                            {row.server.shortCode}
                          </span>
                          <span className="truncate">{row.server.name}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                        <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-bold text-[#3B4260] tabular-nums dark:text-[#CBD3F2]">
                          <span>{row.channelCount} ch</span>
                          {row.voiceActive > 0 && (
                            <span className="rounded bg-[#48E58B]/30 px-1.5 py-0.5 text-[#15803D] dark:bg-[#48E58B]/15 dark:text-[#48E58B]">
                              {row.voiceActive} voice
                            </span>
                          )}
                          <span className="min-w-[54px] text-right font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                            {row.msgCount} msg
                          </span>
                          {onDeleteServer && !isDefaultLounge && (
                            isConfirmingDel ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingServerId === row.server.id}
                                  onClick={async () => {
                                    setDeletingServerId(row.server.id);
                                    setServerActionError(null);
                                    setServerActionFeedback(null);
                                    try {
                                      await onDeleteServer(row.server.id);
                                      setServerActionFeedback(
                                        `Deleted server "${row.server.name}".`
                                      );
                                    } catch (err) {
                                      setServerActionError(
                                        err instanceof Error
                                          ? err.message
                                          : `Failed to delete "${row.server.name}".`
                                      );
                                    } finally {
                                      setDeletingServerId(null);
                                      setConfirmDeleteServerId(null);
                                    }
                                  }}
                                  className="rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white disabled:opacity-50"
                                >
                                  {deletingServerId === row.server.id ? '...' : 'Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteServerId(null)}
                                  className="rounded border border-[#11131C]/30 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
                                >
                                  No
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteServerId(row.server.id)}
                                title={`Delete ${row.server.name}`}
                                aria-label={`Delete ${row.server.name}`}
                                className="flex h-6 w-6 items-center justify-center rounded-md border border-[#11131C]/25 bg-white text-[#E11D48] hover:bg-[#FFE4E8] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#FB7185] dark:hover:bg-[#3A1924]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full border border-[#11131C]/35 bg-white dark:border-[#353D5E] dark:bg-[#171B2A]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4B55F6] to-[#48E58B] transition-all duration-300"
                          style={{ width: `${row.msgCount === 0 ? 4 : pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#11131C]/15 pt-3 text-[11px] font-semibold text-[#3B4260] dark:border-white/10 dark:text-[#8E98C2]">
              <span>
                Click any server name to jump directly into its channels with full
                management access.
              </span>
              <span className="font-mono font-bold tabular-nums">
                {metrics.messagesLast24h} msgs / 24h
              </span>
            </div>
          </div>
        </section>

        {/* Hub Roles & Auto-Badge Assignment Section */}
        <section
          aria-label="Hub Roles and Automatic Badges"
          className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2 lg:max-w-lg">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C] dark:border-[#07090E]">
                  <Crown className="h-4 w-4" />
                </span>
                <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                  Hub Roles & Automatic Badges
                </h2>
              </div>
              <p className="text-xs font-medium text-[#3B4260] dark:text-[#B8C1E6]">
                Promote any registered user to <strong>Owner</strong> or{' '}
                <strong>Manager</strong>. Both roles share identical full
                permissions (create, edit, or delete any server & access Admin
                Panel) and automatically equip their badge everywhere in Voskchat.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <div className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#11131C] bg-white px-3 py-1.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]">
                  <OwnerBadge size="xs" />
                  <span>Owner Badge</span>
                  <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#FDE047]">
                    FULL HUB
                  </span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#11131C] bg-white px-3 py-1.5 text-xs font-bold text-[#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]">
                  <ManagerBadge size="xs" />
                  <span>Manager Badge</span>
                  <span className="rounded bg-[#D1FAE5] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#065F46] dark:bg-[#10B981]/20 dark:text-[#6EE7B7]">
                    FULL HUB
                  </span>
                </div>
              </div>
            </div>

            {onSetHubRole && (
              <div className="flex flex-1 flex-col gap-2 rounded-xl border-2 border-[#11131C]/20 bg-white p-3.5 dark:border-[#353D5E] dark:bg-[#171B2A] lg:max-w-xl">
                <p className="font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
                  Assign Role & Auto-Grant Badge
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Select member for hub role"
                    value={selectedRoleUid}
                    onChange={(e) => setSelectedRoleUid(e.target.value)}
                    className="h-9 min-w-[170px] flex-1 rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-2.5 text-xs font-bold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                  >
                    <option value="">Choose a user...</option>
                    {assignableAccounts.map((acc) => (
                      <option key={acc.uid} value={acc.uid}>
                        {acc.displayName} (@{acc.username}) —{' '}
                        {acc.hubRole.toUpperCase()}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Choose hub role"
                    value={selectedRoleValue}
                    onChange={(e) =>
                      setSelectedRoleValue(e.target.value as HubRole)
                    }
                    className="h-9 rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-2.5 text-xs font-extrabold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                  >
                    <option value="owner">Owner (Gold Crown)</option>
                    <option value="manager">Manager (Emerald Shield)</option>
                    <option value="member">Member (No Badge)</option>
                  </select>

                  <button
                    type="button"
                    disabled={!selectedRoleUid || savingRoleUid === selectedRoleUid}
                    onClick={() => void handleAssignRole(selectedRoleUid, selectedRoleValue)}
                    className="ink-btn flex h-9 items-center gap-1.5 rounded-xl bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C] disabled:opacity-50"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>
                      {savingRoleUid === selectedRoleUid
                        ? 'Saving...'
                        : 'Apply Role'}
                    </span>
                  </button>
                </div>

                {roleFeedback && (
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#15803D] dark:text-[#48E58B]">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{roleFeedback}</span>
                  </p>
                )}
                {roleError && (
                  <p className="text-[11px] font-bold text-[#E11D48] dark:text-[#FB7185]">
                    {roleError}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Active Owners & Managers Strip */}
          <div className="mt-4 border-t border-[#11131C]/15 pt-3.5 dark:border-white/10">
            <p className="mb-2 font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:text-[#8E98C2]">
              Active Hub Staff ({privilegedAccounts.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {privilegedAccounts.map((acc) => (
                <div
                  key={acc.uid}
                  className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-[#11131C] bg-white px-2.5 py-1.5 text-xs shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#171B2A] dark:shadow-[1.5px_1.5px_0px_#06070C]"
                >
                  <DecoratedAvatar
                    src={acc.avatar}
                    alt={acc.displayName}
                    decorationId={acc.presence.avatarDecoration}
                    sizeClass="h-6 w-6"
                    imgClassName="border border-[#11131C] dark:border-[#07090E]"
                  />
                  <span className="font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                    {acc.displayName}
                  </span>
                  <HubRoleBadge role={acc.hubRole} size="xs" />
                  <span className="rounded bg-[#ECEEFF] px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#3B4260] dark:bg-[#242A42] dark:text-[#CBD3F2]">
                    {acc.isRootOwner ? 'ROOT OWNER' : acc.hubRole}
                  </span>
                  {onSetHubRole && !acc.isRootOwner && (
                    <button
                      type="button"
                      disabled={savingRoleUid === acc.uid}
                      onClick={() => void handleAssignRole(acc.uid, 'member')}
                      title="Remove hub role"
                      aria-label={`Remove role from ${acc.displayName}`}
                      className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-md text-[#E11D48] hover:bg-[#FFE4E8] dark:text-[#FB7185] dark:hover:bg-[#3A1924]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Admin Vcoin Gift Box Sender */}
        {onSendVcoinGift && (
          <section
            ref={giftSectionRef}
            aria-label="Send Vcoin Gift Box"
            className="rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#FFFBEB] via-[#FEF9C3] to-[#ECEEFF] p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#FACC15]/60 dark:from-[#2B2410] dark:via-[#242014] dark:to-[#242A42] dark:shadow-[3px_3px_0px_#06070C]"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2 lg:max-w-md">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C] dark:border-[#07090E]">
                    <Gift className="h-4 w-4" />
                  </span>
                  <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#FDE047]">
                    Send Vcoin Gift Box
                  </h2>
                </div>
                <p className="text-xs font-medium text-[#3B4260] dark:text-[#E5DEBF]">
                  Reward any registered user with Vcoin. They will see a Gift
                  Box popup and press <strong>Open</strong> to claim the Vcoin
                  into their balance.
                </p>
              </div>

              <div className="flex flex-1 flex-col gap-2.5 rounded-xl border-2 border-[#11131C]/20 bg-white p-3.5 dark:border-[#353D5E] dark:bg-[#171B2A] lg:max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Select recipient for Vcoin gift"
                    value={giftTargetUid}
                    onChange={(e) => setGiftTargetUid(e.target.value)}
                    className="h-9 min-w-[180px] flex-1 rounded-xl border-[1.5px] border-[#11131C] bg-[#ECEEFF] px-2.5 text-xs font-bold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                  >
                    <option value="">Choose recipient...</option>
                    {mergedAccounts
                      .slice()
                      .sort((a, b) => a.displayName.localeCompare(b.displayName))
                      .map((acc) => (
                        <option key={acc.uid} value={acc.uid}>
                          {acc.displayName} (@{acc.username})
                        </option>
                      ))}
                  </select>

                  <div className="flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#11131C] bg-[#FFFBEB] px-2.5 py-1 dark:border-[#FACC15]/50 dark:bg-[#2B2410]">
                    <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                    <input
                      type="number"
                      min={1}
                      max={1000000}
                      value={giftAmountStr}
                      onChange={(e) => setGiftAmountStr(e.target.value)}
                      aria-label="Vcoin gift amount"
                      className="w-20 bg-transparent font-mono text-xs font-extrabold text-[#11131C] focus:outline-none dark:text-[#FDE047]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[50, 100, 250, 500, 1000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setGiftAmountStr(String(preset))}
                      className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-extrabold transition-colors ${
                        Number(giftAmountStr) === preset
                          ? 'border-[#11131C] bg-[#FDE047] text-[#11131C]'
                          : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#11131C] hover:bg-[#FDE047]/60 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#CBD3F2]'
                      }`}
                    >
                      +{preset}
                    </button>
                  ))}
                  <input
                    type="text"
                    maxLength={80}
                    value={giftNote}
                    onChange={(e) => setGiftNote(e.target.value)}
                    placeholder="Optional note (e.g. Community Event Winner)"
                    aria-label="Optional gift note"
                    className="h-8 min-w-[160px] flex-1 rounded-lg border-[1.5px] border-[#11131C]/30 bg-[#ECEEFF] px-2.5 text-xs font-medium text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF]"
                  />
                  <button
                    type="button"
                    disabled={!giftTargetUid || sendingGift}
                    onClick={() => void handleSendGift()}
                    className="ink-btn inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#48E58B] px-3.5 text-xs font-extrabold text-[#11131C] disabled:opacity-50"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>{sendingGift ? 'Sending...' : 'Send Gift'}</span>
                  </button>
                </div>

                {giftFeedback && (
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#15803D] dark:text-[#48E58B]">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{giftFeedback}</span>
                  </p>
                )}
                {giftError && (
                  <p className="text-[11px] font-bold text-[#E11D48] dark:text-[#FB7185]">
                    {giftError}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Root Owner Exclusive Unlimited Self Vcoin Top-Up */}
        {isRootOwnerSelf && onRootOwnerAddVcoin && (
          <section
            aria-label="Root Owner Self Vcoin Mint"
            className="rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#EEF2FF] via-[#E0E7FF] to-[#FEF08A]/55 p-5 shadow-[3px_3px_0px_#11131C] dark:border-[#F59E0B]/70 dark:from-[#242A42] dark:via-[#1F253E] dark:to-[#362912] dark:shadow-[3px_3px_0px_#06070C]"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5 lg:max-w-md">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#FDE047] text-[#11131C] dark:border-[#07090E]">
                    <Crown className="h-4 w-4" />
                  </span>
                  <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#FDE047]">
                    Root Owner Vcoin Vault
                  </h2>
                  <span className="rounded border border-[#11131C] bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#92400E] dark:border-[#F59E0B]/60 dark:bg-[#362912] dark:text-[#FDE047]">
                    ROOT ONLY
                  </span>
                </div>
                <p className="text-xs font-medium text-[#3B4260] dark:text-[#CBD3F2]">
                  Exclusively available for Root Owner ({selfEmail}). Instantly
                  add any amount of Vcoin directly to your own wallet.
                </p>
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#11131C]/25 bg-white px-2.5 py-1 text-xs font-extrabold text-[#11131C] tabular-nums dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#FDE047]">
                  <VcoinLogoIcon className="h-4 w-4" />
                  <span>Your Balance: {selfVcoinBalance.toLocaleString()} Vcoin</span>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-2.5 rounded-xl border-2 border-[#11131C]/20 bg-white p-3.5 dark:border-[#353D5E] dark:bg-[#171B2A] lg:max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex min-w-[160px] flex-1 items-center gap-2 rounded-xl border-[1.5px] border-[#11131C] bg-[#FFFBEB] px-3 py-1.5 dark:border-[#FACC15]/50 dark:bg-[#2B2410]">
                    <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={rootSelfAmountStr}
                      onChange={(e) => setRootSelfAmountStr(e.target.value)}
                      aria-label="Root Owner self Vcoin amount"
                      placeholder="Enter any amount..."
                      className="w-full bg-transparent font-mono text-xs font-extrabold text-[#11131C] focus:outline-none dark:text-[#FDE047]"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={addingRootSelfVcoin}
                    onClick={async () => {
                      setRootSelfFeedback(null);
                      setRootSelfError(null);
                      const parsed = Math.floor(Number(rootSelfAmountStr));
                      if (!Number.isFinite(parsed) || parsed < 1) {
                        setRootSelfError('Enter a valid positive Vcoin amount.');
                        return;
                      }
                      setAddingRootSelfVcoin(true);
                      try {
                        await onRootOwnerAddVcoin(parsed);
                        setRootSelfFeedback(
                          `Added +${parsed.toLocaleString()} Vcoin directly to your wallet!`
                        );
                      } catch (err) {
                        setRootSelfError(
                          err instanceof Error
                            ? err.message
                            : 'Failed to add Vcoin.'
                        );
                      } finally {
                        setAddingRootSelfVcoin(false);
                      }
                    }}
                    className="ink-btn inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#48E58B] px-4 text-xs font-extrabold text-[#11131C] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {addingRootSelfVcoin ? 'Adding...' : 'Add to My Wallet'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[500, 5000, 50000, 1000000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRootSelfAmountStr(String(preset))}
                      className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-extrabold transition-colors tabular-nums ${
                        Number(rootSelfAmountStr) === preset
                          ? 'border-[#11131C] bg-[#FDE047] text-[#11131C]'
                          : 'border-[#11131C]/20 bg-[#ECEEFF] text-[#11131C] hover:bg-[#FDE047]/60 dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#CBD3F2]'
                      }`}
                    >
                      +{preset.toLocaleString()}
                    </button>
                  ))}
                </div>

                {rootSelfFeedback && (
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#15803D] dark:text-[#48E58B]">
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{rootSelfFeedback}</span>
                  </p>
                )}
                {rootSelfError && (
                  <p className="text-[11px] font-bold text-[#E11D48] dark:text-[#FB7185]">
                    {rootSelfError}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Registered Users & Live Online Roster Table */}
        <section
          aria-label="Registered Users and Live Status"
          className="rounded-2xl border-2 border-[#11131C] bg-[#ECEEFF] shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#242A42] dark:shadow-[3px_3px_0px_#06070C]"
        >
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b-2 border-[#11131C]/15 p-4 dark:border-[#323958] lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                Registered Accounts & Live Users
              </h2>
              <p className="text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                Showing {filteredRoster.length} of {mergedAccounts.length}{' '}
                registered hub members
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Pills/Tabs */}
              <div className="flex items-center gap-1 rounded-xl border-[1.5px] border-[#11131C] bg-white p-1 dark:border-[#353D5E] dark:bg-[#171B2A]">
                {(
                  [
                    { id: 'all', label: 'All', count: mergedAccounts.length },
                    { id: 'online', label: 'Online', count: metrics.onlineTotal },
                    { id: 'voice', label: 'In Voice', count: metrics.inVoiceCount },
                    {
                      id: 'offline',
                      label: 'Offline',
                      count: metrics.byStatus.offline,
                    },
                  ] as const
                ).map((tab) => {
                  const active = rosterFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRosterFilter(tab.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#4B55F6] text-white'
                          : 'text-[#3B4260] hover:bg-[#ECEEFF] dark:text-[#B8C1E6] dark:hover:bg-[#242A42]'
                      }`}
                    >
                      {tab.label}{' '}
                      <span className="font-mono opacity-80 tabular-nums">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sort Select */}
              <select
                aria-label="Sort user roster"
                value={rosterSort}
                onChange={(e) => setRosterSort(e.target.value as RosterSort)}
                className="h-9 rounded-xl border-[1.5px] border-[#11131C] bg-white px-2.5 text-xs font-bold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF]"
              >
                <option value="status">Sort: Online First</option>
                <option value="recent">Sort: Most Recent</option>
                <option value="name">Sort: Display Name</option>
              </select>

              {/* Search Box */}
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4B5270] dark:text-[#8E98C2]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search user, @handle, email..."
                  aria-label="Search registered users"
                  className="h-9 w-full rounded-xl border-[1.5px] border-[#11131C] bg-white pl-8 pr-7 text-xs font-semibold text-[#11131C] placeholder:text-[#64748B] focus:border-[#4B55F6] focus:outline-none dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:placeholder:text-[#8E98C2]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear user filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#4B5270] hover:text-[#11131C] dark:text-[#8E98C2] dark:hover:text-[#F1F4FF]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Data Grid Table */}
          {filteredRoster.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-display text-sm font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                No matching accounts found
              </p>
              <p className="mt-1 text-xs font-medium text-[#3B4260] dark:text-[#8E98C2]">
                Clear your search filter or switch tabs to view all registered
                users.
              </p>
              {(searchQuery || rosterFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRosterFilter('all');
                  }}
                  className="ink-btn mt-3 rounded-lg bg-[#48E58B] px-3.5 py-1.5 text-xs font-extrabold text-[#11131C]"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#11131C]/15 bg-[#D8DCFF]/60 font-mono text-[10px] font-extrabold tracking-wider text-[#3B4260] uppercase dark:border-[#323958] dark:bg-[#1A1F30] dark:text-[#8E98C2]">
                    <th className="px-4 py-2.5">User</th>
                    <th className="px-4 py-2.5">Account Email</th>
                    <th className="px-4 py-2.5">Hub Role & Badge</th>
                    <th className="px-4 py-2.5">Presence</th>
                    <th className="px-4 py-2.5">Voice / Live</th>
                    <th className="px-4 py-2.5">Registered / Activity</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#11131C]/10 text-xs dark:divide-[#323958]">
                  {filteredRoster.map((acc) => (
                    <tr
                      key={acc.uid}
                      className="transition-colors hover:bg-white/70 dark:hover:bg-[#1E243B]"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <DecoratedAvatar
                            src={acc.avatar}
                            alt={acc.displayName}
                            decorationId={acc.presence.avatarDecoration}
                            sizeClass="h-8 w-8"
                            imgClassName="border-[1.5px] border-[#11131C] bg-white dark:border-[#07090E]"
                            statusDotClass={STATUS_DOT[acc.status]}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-display text-xs font-extrabold text-[#11131C] dark:text-[#F1F4FF]">
                                {acc.displayName}
                              </span>
                              <HubRoleBadge role={acc.hubRole} size="xs" />
                              {acc.uid === selfUid && (
                                <span className="rounded border border-[#11131C]/30 bg-[#A5AEFF] px-1 py-0.2 font-mono text-[9px] font-extrabold text-[#11131C]">
                                  YOU
                                </span>
                              )}
                            </div>
                            <p className="truncate font-mono text-[11px] font-semibold text-[#4B5270] dark:text-[#8E98C2]">
                              @{acc.username}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#2B314C] dark:text-[#CBD3F2]">
                        {acc.email || (
                          <span className="text-[#64748B] dark:text-[#8E98C2]">
                            Directory Profile
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-2.5">
                        {acc.isRootOwner ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#11131C] bg-[#FEF3C7] px-2 py-1 font-mono text-[10px] font-extrabold text-[#92400E] dark:border-[#F59E0B]/60 dark:bg-[#362912] dark:text-[#FDE047]">
                            ROOT OWNER
                          </span>
                        ) : onSetHubRole ? (
                          <select
                            aria-label={`Hub role for ${acc.displayName}`}
                            value={acc.hubRole}
                            disabled={savingRoleUid === acc.uid}
                            onChange={(e) =>
                              void handleAssignRole(
                                acc.uid,
                                e.target.value as HubRole
                              )
                            }
                            className={`h-8 rounded-lg border-[1.5px] px-2 font-mono text-[11px] font-extrabold focus:outline-none disabled:opacity-60 ${
                              acc.hubRole === 'owner'
                                ? 'border-[#11131C] bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B]/70 dark:bg-[#362912] dark:text-[#FDE047]'
                                : acc.hubRole === 'manager'
                                  ? 'border-[#11131C] bg-[#D1FAE5] text-[#065F46] dark:border-[#10B981]/70 dark:bg-[#103227] dark:text-[#6EE7B7]'
                                  : 'border-[#11131C]/30 bg-white text-[#3B4260] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#CBD3F2]'
                            }`}
                          >
                            <option value="member">Member</option>
                            <option value="manager">Manager (Badge)</option>
                            <option value="owner">Owner (Badge)</option>
                          </select>
                        ) : (
                          <span className="font-mono text-[11px] font-bold uppercase text-[#3B4260] dark:text-[#CBD3F2]">
                            {acc.hubRole}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[acc.status]}`}
                          />
                          <span className="font-bold text-[#11131C] dark:text-[#F1F4FF]">
                            {STATUS_LABEL[acc.status]}
                          </span>
                        </div>
                        {acc.customStatus && (
                          <p className="mt-0.5 max-w-[160px] truncate text-[10px] text-[#4B5270] dark:text-[#8E98C2]">
                            {acc.customStatus}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-2.5">
                        {acc.inVoice ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#11131C]/25 bg-[#48E58B]/25 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#15803D] dark:border-[#48E58B]/40 dark:bg-[#48E58B]/15 dark:text-[#48E58B]">
                              <Volume2 className="h-3 w-3" />
                              <span className="max-w-[130px] truncate">
                                {acc.voiceLocation}
                              </span>
                            </span>
                            {acc.isSharingScreen && (
                              <span className="rounded border border-[#11131C] bg-[#F43F5E] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-white dark:border-[#07090E]">
                                LIVE
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-[#64748B] dark:text-[#8E98C2]">
                            —
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#3B4260] tabular-nums dark:text-[#B8C1E6]">
                        {acc.createdAt ? (
                          <div>
                            <p className="font-bold text-[#11131C] dark:text-[#F1F4FF]">
                              {formatShortDate(acc.createdAt)}
                            </p>
                            <p className="text-[10px] text-[#64748B] dark:text-[#8E98C2]">
                              Seen {formatRelativeTime(acc.updatedAt)}
                            </p>
                          </div>
                        ) : (
                          <span>{formatRelativeTime(acc.updatedAt)}</span>
                        )}
                      </td>

                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {onSendVcoinGift && (
                            <button
                              type="button"
                              onClick={() => {
                                setGiftTargetUid(acc.uid);
                                setGiftFeedback(null);
                                setGiftError(null);
                                giftSectionRef.current?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'center',
                                });
                              }}
                              title="Send Vcoin Gift"
                              aria-label={`Send Vcoin Gift to ${acc.displayName}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-[#FDE047] text-[#11131C] hover:bg-[#FACC15] dark:border-[#07090E]"
                            >
                              <Gift className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectMember(acc.presence)}
                            title="Inspect Profile"
                            aria-label={`Inspect ${acc.displayName}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-white text-[#11131C] hover:bg-[#A5AEFF] dark:border-[#353D5E] dark:bg-[#171B2A] dark:text-[#F1F4FF] dark:hover:bg-[#4B55F6]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {acc.uid !== selfUid && (
                            <button
                              type="button"
                              onClick={() => onOpenDm(acc.uid)}
                              title="Direct Message"
                              aria-label={`Message ${acc.displayName}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#11131C] bg-[#4B55F6] text-white hover:bg-[#3A44E3] dark:border-[#07090E]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <AdminPulseSection
          members={members}
          onModerationSync={onPulseModerationSync}
          onClearHandleDrops={onPulseClearHandleDrops}
        />
      </div>
    </div>
  );
};
