import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  Crown,
  Eye,
  Flame,
  Gift,
  LayoutGrid,
  Lock,
  Menu,
  MessageCircle,
  MonitorUp,
  Plus,
  RefreshCw,
  Search,
  Server,
  Share2,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserPlus,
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
import {
  ActivityHeatmap,
  ActivityLineChart,
  ActivitySeriesPoint,
  AudienceDonutChart,
  DonutBreakdownItem,
  HealthComparisonBars,
  HeatmapMatrix,
  InsightsSpotlightCard,
  ScoreArcGauge,
  SpotlightInsightItem,
} from './admin/AdminAnalyticsCharts';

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
  onClose?: () => void;
}

type AdminTab = 'overview' | 'users' | 'servers' | 'pulse';
type DateRangeId = '24h' | '7d' | '30d' | 'all';
type RosterFilter = 'all' | 'online' | 'voice' | 'offline';
type RosterSort = 'status' | 'recent' | 'name';

const STATUS_DOT: Record<PresenceStatus, string> = {
  online: 'bg-[#9BE83C]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F26B36]',
  offline: 'bg-[#5A5A6A]',
};

const STATUS_LABEL: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do Not Disturb',
  offline: 'Offline',
};

const STATUS_SORT_WEIGHT: Record<PresenceStatus, number> = {
  online: 0,
  idle: 1,
  dnd: 2,
  offline: 3,
};

const DATE_RANGE_OPTIONS: Array<{ id: DateRangeId; label: string; ms: number | null }> = [
  { id: '24h', label: 'Last 24 hours', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: 'Last 7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: 'Last 30 days', ms: 30 * 24 * 60 * 60 * 1000 },
  { id: 'all', label: 'All time', ms: null },
];

const SERVER_COLORS = ['#9B8BFF', '#6F58D9', '#8BE62E', '#4F447E', '#38BDF8'];

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}m`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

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
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dateRange, setDateRange] = useState<DateRangeId>('30d');
  const [donutMode, setDonutMode] = useState<'presence' | 'roles' | 'servers'>('presence');
  const [showComparison, setShowComparison] = useState(true);
  const [reportCopied, setReportCopied] = useState(false);

  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [rosterSort, setRosterSort] = useState<RosterSort>('status');
  const [searchQuery, setSearchQuery] = useState('');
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
  const userSearchRef = useRef<HTMLInputElement | null>(null);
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
  }, [members, adminUsers, hubRolesMap, selfUid, selfEmail, serverNameById]);

  const selfAccount = useMemo(
    () => mergedAccounts.find((a) => a.uid === selfUid) ?? null,
    [mergedAccounts, selfUid]
  );

  // Deduplicated message dataset
  const allUniqueMessages = useMemo(() => {
    const map = new Map<string, { serverId: string; createdAtMs: number }>();
    channelMessageStubs.forEach((s) =>
      map.set(s.id, { serverId: s.serverId, createdAtMs: s.createdAtMs })
    );
    channelMessages.forEach((m) =>
      map.set(m.id, { serverId: m.serverId, createdAtMs: m.createdAtMs })
    );
    return Array.from(map.values());
  }, [channelMessageStubs, channelMessages]);

  const rangeCutoffMs = useMemo(() => {
    const opt = DATE_RANGE_OPTIONS.find((o) => o.id === dateRange);
    return opt?.ms ? Date.now() - opt.ms : 0;
  }, [dateRange]);

  const filteredMessages = useMemo(() => {
    if (!rangeCutoffMs) return allUniqueMessages;
    return allUniqueMessages.filter((m) => m.createdAtMs >= rangeCutoffMs);
  }, [allUniqueMessages, rangeCutoffMs]);

  const metrics = useMemo(() => {
    const totalUsers = mergedAccounts.length;
    const byStatus: Record<PresenceStatus, number> = {
      online: 0,
      idle: 0,
      dnd: 0,
      offline: 0,
    };
    const byRole: Record<HubRole, number> = {
      owner: 0,
      manager: 0,
      member: 0,
    };
    let inVoiceCount = 0;
    let liveStreamsCount = 0;
    let registeredInRange = 0;
    let registeredLast7d = 0;
    let activeInRange = 0;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    mergedAccounts.forEach((acc) => {
      byStatus[acc.status] += 1;
      byRole[acc.hubRole] += 1;
      if (acc.inVoice) inVoiceCount += 1;
      if (acc.isSharingScreen) liveStreamsCount += 1;
      if (acc.createdAt) {
        const ts = new Date(acc.createdAt).getTime();
        if (!Number.isNaN(ts)) {
          if (ts >= sevenDaysAgo) registeredLast7d += 1;
          if (!rangeCutoffMs || ts >= rangeCutoffMs) registeredInRange += 1;
        }
      }
      const updatedTs = acc.updatedAt ? new Date(acc.updatedAt).getTime() : NaN;
      if (
        acc.status !== 'offline' ||
        (!Number.isNaN(updatedTs) && (!rangeCutoffMs || updatedTs >= rangeCutoffMs))
      ) {
        activeInRange += 1;
      }
    });

    const onlineTotal = byStatus.online + byStatus.idle + byStatus.dnd;
    const activeTotal = Math.max(onlineTotal, activeInRange);
    const onlinePct =
      totalUsers > 0 ? Math.round((onlineTotal / totalUsers) * 100) : 0;
    const voiceSharePct =
      onlineTotal > 0 ? Math.round((inVoiceCount / onlineTotal) * 100) : 0;

    const totalChannels = servers.reduce(
      (sum, srv) => sum + srv.textChannels.length + srv.voiceChannels.length,
      0
    );

    const msgCountByServer = new Map<string, number>();
    const last24hCut = Date.now() - 24 * 60 * 60 * 1000;
    let messagesLast24h = 0;

    allUniqueMessages.forEach((item) => {
      if (item.createdAtMs >= last24hCut) messagesLast24h += 1;
    });
    filteredMessages.forEach((item) => {
      msgCountByServer.set(
        item.serverId,
        (msgCountByServer.get(item.serverId) ?? 0) + 1
      );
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

    const topServer = serverActivity[0] ?? null;
    const engagementScore = Math.min(
      100,
      Math.round(
        onlinePct * 0.55 +
          Math.min(100, filteredMessages.length * 1.4) * 0.3 +
          voiceSharePct * 0.15
      )
    );
    const offlinePressure = Math.max(0, 100 - onlinePct);
    const activeScore = Math.min(
      100,
      Math.max(
        onlineTotal > 0 || filteredMessages.length > 0 ? 12 : 0,
        Math.round(
          onlinePct * 0.5 +
            Math.min(100, (totalChannels > 0 ? filteredMessages.length / totalChannels : 0) * 14) *
              0.3 +
            (servers.length > 0 ? 20 : 0)
        )
      )
    );

    return {
      totalUsers,
      activeTotal,
      onlineTotal,
      onlinePct,
      voiceSharePct,
      byStatus,
      byRole,
      inVoiceCount,
      liveStreamsCount,
      registeredLast7d,
      registeredInRange,
      totalServers: servers.length,
      totalChannels,
      totalMessages: allUniqueMessages.length,
      rangeMessages: filteredMessages.length,
      messagesLast24h,
      serverActivity,
      topServer,
      engagementScore,
      offlinePressure,
      activeScore,
    };
  }, [mergedAccounts, servers, allUniqueMessages, filteredMessages, rangeCutoffMs]);

  // Build trend line chart buckets from real message timestamps
  const activitySeries = useMemo<ActivitySeriesPoint[]>(() => {
    const now = new Date();
    if (dateRange === '24h') {
      const buckets: ActivitySeriesPoint[] = [];
      for (let i = 11; i >= 0; i--) {
        const start = new Date(now.getTime() - (i + 1) * 2 * 60 * 60 * 1000);
        const end = new Date(now.getTime() - i * 2 * 60 * 60 * 1000);
        const count = filteredMessages.filter(
          (m) => m.createdAtMs >= start.getTime() && m.createdAtMs < end.getTime()
        ).length;
        const hh = end.getHours().toString().padStart(2, '0');
        buckets.push({
          key: `h-${i}`,
          label: `${start.getHours().toString().padStart(2, '0')}:00 – ${hh}:00`,
          shortLabel: `${hh}h`,
          value: count,
        });
      }
      return buckets;
    }

    const daysCount = dateRange === '7d' ? 7 : dateRange === '30d' ? 15 : 12;
    const stepDays = dateRange === '7d' ? 1 : dateRange === '30d' ? 2 : 7;
    const buckets: ActivitySeriesPoint[] = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const end = new Date(now.getTime() - i * stepDays * 86_400_000);
      const start = new Date(end.getTime() - stepDays * 86_400_000);
      const count = filteredMessages.filter(
        (m) => m.createdAtMs >= start.getTime() && m.createdAtMs < end.getTime()
      ).length;
      const shortLabel =
        dateRange === '7d'
          ? end.toLocaleDateString(undefined, { weekday: 'short' })
          : end.toLocaleDateString(undefined, { day: 'numeric' });
      const label =
        stepDays === 1
          ? end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
      buckets.push({
        key: `d-${i}`,
        label,
        shortLabel,
        value: count,
      });
    }
    return buckets;
  }, [dateRange, filteredMessages]);

  // Build trend line chart buckets from real user registration timestamps
  const registeredUsersSeries = useMemo<ActivitySeriesPoint[]>(() => {
    const now = new Date();
    const regTimestamps = mergedAccounts
      .map((acc) => (acc.createdAt ? new Date(acc.createdAt).getTime() : NaN))
      .filter((ts) => Number.isFinite(ts) && ts > 0);

    if (dateRange === '24h') {
      const buckets: ActivitySeriesPoint[] = [];
      for (let i = 11; i >= 0; i--) {
        const start = new Date(now.getTime() - (i + 1) * 2 * 60 * 60 * 1000);
        const end = new Date(now.getTime() - i * 2 * 60 * 60 * 1000);
        const count = regTimestamps.filter(
          (ts) => ts >= start.getTime() && ts < end.getTime()
        ).length;
        const hh = end.getHours().toString().padStart(2, '0');
        buckets.push({
          key: `ur-h-${i}`,
          label: `${start.getHours().toString().padStart(2, '0')}:00 – ${hh}:00`,
          shortLabel: `${hh}h`,
          value: count,
        });
      }
      return buckets;
    }

    const daysCount = dateRange === '7d' ? 7 : dateRange === '30d' ? 15 : 12;
    const stepDays = dateRange === '7d' ? 1 : dateRange === '30d' ? 2 : 7;
    const buckets: ActivitySeriesPoint[] = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const end = new Date(now.getTime() - i * stepDays * 86_400_000);
      const start = new Date(end.getTime() - stepDays * 86_400_000);
      const count = regTimestamps.filter(
        (ts) => ts >= start.getTime() && ts < end.getTime()
      ).length;
      const shortLabel =
        dateRange === '7d'
          ? end.toLocaleDateString(undefined, { weekday: 'short' })
          : end.toLocaleDateString(undefined, { day: 'numeric' });
      const label =
        stepDays === 1
          ? end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
      buckets.push({
        key: `ur-d-${i}`,
        label,
        shortLabel,
        value: count,
      });
    }
    return buckets;
  }, [dateRange, mergedAccounts]);

  // Build 7x6 Activity Heatmap from real message + account activity timestamps
  const heatmapMatrix = useMemo<HeatmapMatrix>(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const slots = ['6pm', '4pm', '12pm', '8am', '4am', '00am'];
    // Bucket mapping: row 0=18-23, row 1=16-17? Better equal 4h bands:
    // 0: 20-23, 1: 16-19, 2: 12-15, 3: 8-11, 4: 4-7, 5: 0-3
    const slotLabels = ['20h', '16h', '12h', '08h', '04h', '00h'];
    const values = slotLabels.map(() => days.map(() => 0));

    let morningCount = 0; // 04:00 - 11:59
    let dayCount = 0; // 12:00 - 19:59
    let eveningCount = 0; // 20:00 - 03:59

    const recordTimestamp = (ts: number) => {
      if (!Number.isFinite(ts) || ts <= 0) return;
      const d = new Date(ts);
      const dayIdx = d.getDay();
      const hr = d.getHours();
      let rowIdx = 5;
      if (hr >= 20) rowIdx = 0;
      else if (hr >= 16) rowIdx = 1;
      else if (hr >= 12) rowIdx = 2;
      else if (hr >= 8) rowIdx = 3;
      else if (hr >= 4) rowIdx = 4;
      else rowIdx = 5;
      values[rowIdx][dayIdx] += 1;

      if (hr >= 4 && hr < 12) morningCount += 1;
      else if (hr >= 12 && hr < 20) dayCount += 1;
      else eveningCount += 1;
    };

    filteredMessages.forEach((m) => recordTimestamp(m.createdAtMs));
    mergedAccounts.forEach((acc) => {
      if (acc.updatedAt) {
        const ts = new Date(acc.updatedAt).getTime();
        if (!rangeCutoffMs || ts >= rangeCutoffMs) {
          recordTimestamp(ts);
        }
      }
    });

    let maxVal = 0;
    let peakDay = 'Sun';
    let peakSlot = '12h';
    values.forEach((row, rIdx) => {
      row.forEach((v, cIdx) => {
        if (v > maxVal) {
          maxVal = v;
          peakDay = days[cIdx];
          peakSlot = slotLabels[rIdx];
        }
      });
    });

    const total = morningCount + dayCount + eveningCount;
    const dayPct = total > 0 ? Math.round((dayCount / total) * 100) : 0;
    const morningPct = total > 0 ? Math.round((morningCount / total) * 100) : 0;
    const eveningPct = total > 0 ? Math.max(0, 100 - dayPct - morningPct) : 0;

    const summary =
      total === 0
        ? 'No timestamped activity inside the selected window yet. Switch range to All time to inspect history.'
        : `Peak activity concentrates around ${peakDay} at ${peakSlot}. ${
            dayPct >= morningPct && dayPct >= eveningPct
              ? 'Daytime sessions lead your community engagement.'
              : morningPct >= eveningPct
                ? 'Morning check-ins drive the strongest traffic share.'
                : 'Evening and late-night hangouts dominate hub activity.'
          }`;

    return {
      days,
      slots: slotLabels,
      values,
      maxVal,
      dayPct,
      morningPct,
      eveningPct,
      summary,
    };
  }, [filteredMessages, mergedAccounts, rangeCutoffMs]);

  // Audience Donut data based on dropdown
  const donutData = useMemo<{ items: DonutBreakdownItem[]; total: number; totalLabel: string; note: string }>(() => {
    if (donutMode === 'roles') {
      const total = Math.max(1, metrics.totalUsers);
      const items: DonutBreakdownItem[] = [
        {
          id: 'owner',
          label: 'Owners',
          count: metrics.byRole.owner,
          pct: Math.round((metrics.byRole.owner / total) * 100),
          color: '#9B8BFF',
        },
        {
          id: 'manager',
          label: 'Managers',
          count: metrics.byRole.manager,
          pct: Math.round((metrics.byRole.manager / total) * 100),
          color: '#8BE62E',
        },
        {
          id: 'member',
          label: 'Members',
          count: metrics.byRole.member,
          pct: Math.round((metrics.byRole.member / total) * 100),
          color: '#4F447E',
        },
      ];
      return {
        items,
        total: metrics.totalUsers,
        totalLabel: 'Members',
        note: `${metrics.byRole.owner + metrics.byRole.manager} accounts currently hold full hub management permissions.`,
      };
    }

    if (donutMode === 'servers') {
      const top = metrics.serverActivity.slice(0, 5);
      const totalMsgs = Math.max(
        1,
        top.reduce((s, r) => s + r.msgCount, 0)
      );
      const items: DonutBreakdownItem[] = top.map((row, idx) => ({
        id: row.server.id,
        label: row.server.name,
        count: row.msgCount,
        pct: Math.round((row.msgCount / totalMsgs) * 100),
        color: SERVER_COLORS[idx % SERVER_COLORS.length],
      }));
      return {
        items:
          items.length > 0
            ? items
            : [
                {
                  id: 'none',
                  label: 'No servers',
                  count: 0,
                  pct: 0,
                  color: '#3A3A48',
                  hatched: true,
                },
              ],
        total: top.reduce((s, r) => s + r.msgCount, 0),
        totalLabel: 'Messages',
        note: metrics.topServer
          ? `${metrics.topServer.server.name} leads with ${metrics.topServer.msgCount.toLocaleString()} messages in this window.`
          : 'Create servers and channels to start tracking traffic share.',
      };
    }

    // Default: Presence breakdown
    const total = Math.max(1, metrics.totalUsers);
    const items: DonutBreakdownItem[] = [
      {
        id: 'online',
        label: 'Online',
        count: metrics.byStatus.online,
        pct: Math.round((metrics.byStatus.online / total) * 100),
        color: '#9B8BFF',
      },
      {
        id: 'idle',
        label: 'Idle',
        count: metrics.byStatus.idle,
        pct: Math.round((metrics.byStatus.idle / total) * 100),
        color: '#6E5CD9',
      },
      {
        id: 'dnd',
        label: 'Do Not Disturb',
        count: metrics.byStatus.dnd,
        pct: Math.round((metrics.byStatus.dnd / total) * 100),
        color: '#4F447E',
      },
      {
        id: 'offline',
        label: 'Offline',
        count: metrics.byStatus.offline,
        pct: Math.round((metrics.byStatus.offline / total) * 100),
        color: '#383846',
        hatched: true,
      },
    ];
    return {
      items,
      total: metrics.totalUsers,
      totalLabel: 'Total',
      note:
        metrics.onlinePct >= 50
          ? 'More than half of registered members are active right now.'
          : `${metrics.onlineTotal} of ${metrics.totalUsers} registered members are currently online.`,
    };
  }, [donutMode, metrics]);

  const spotlightInsights = useMemo<SpotlightInsightItem[]>(() => {
    const items: SpotlightInsightItem[] = [
      {
        badge: 'Insights',
        prefix: 'Live hub presence is at ',
        highlight: `${metrics.onlinePct}%`,
        suffix: ` with ${metrics.onlineTotal} active members right now.`,
      },
      {
        badge: 'Messages',
        prefix: 'Captured ',
        highlight: formatCompact(metrics.rangeMessages),
        suffix: ` messages across ${metrics.totalServers} servers and ${metrics.totalChannels} channels.`,
      },
      {
        badge: 'Voice Rooms',
        prefix: 'Currently ',
        highlight: `${metrics.inVoiceCount}`,
        suffix: ` members in voice${
          metrics.liveStreamsCount > 0 ? ` and ${metrics.liveStreamsCount} streaming live.` : ' channels right now.'
        }`,
      },
      {
        badge: 'Top Community',
        prefix: 'Most active server is ',
        highlight: metrics.topServer?.server.shortCode || 'HUB',
        suffix: metrics.topServer
          ? ` (${metrics.topServer.server.name}) with ${metrics.topServer.msgCount} msgs.`
          : ' — waiting for community activity.',
      },
    ];
    return items;
  }, [metrics]);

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
          if (a.hubRole !== b.hubRole) return a.hubRole === 'owner' ? -1 : 1;
          return a.displayName.localeCompare(b.displayName);
        }),
    [mergedAccounts]
  );

  const activeVoiceRooms = useMemo(
    () =>
      metrics.serverActivity.flatMap((item) =>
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
      ),
    [metrics.serverActivity, mergedAccounts]
  );

  const maxServerMsgs = Math.max(
    1,
    ...metrics.serverActivity.map((item) => item.msgCount)
  );
  const hasEmailsUnlocked = adminUsers.length > 1 || metrics.totalUsers <= 1;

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
        `Sent +${parsedAmount.toLocaleString()} Vcoin Gift Box to ${target?.displayName ?? 'user'}.`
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

  const handleShareReport = async () => {
    const summary = [
      `Voskchat Admin Report (${DATE_RANGE_OPTIONS.find((o) => o.id === dateRange)?.label})`,
      `Users: ${metrics.totalUsers} total | ${metrics.onlineTotal} online (${metrics.onlinePct}%)`,
      `New (7d): ${metrics.registeredLast7d}`,
      `Voice: ${metrics.inVoiceCount} in voice | ${metrics.liveStreamsCount} live streams`,
      `Messages: ${metrics.rangeMessages} in window | ${metrics.totalMessages} total`,
      `Servers: ${metrics.totalServers} | Channels: ${metrics.totalChannels}`,
      `Active Score: ${metrics.activeScore}%`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setReportCopied(true);
      window.setTimeout(() => setReportCopied(false), 2200);
    } catch {
      // Fallback: silent no-op if clipboard permission denied
    }
  };

  if (!canAccessAdmin) {
    return createPortal(
      <div className="fixed inset-0 z-[60] flex h-screen w-screen flex-col items-center justify-center bg-[#060609] p-6 text-center text-white">
        <div className="max-w-sm rounded-[24px] border border-white/[0.08] bg-[#0D0D12] p-7">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F26B36]/30 bg-[#F26B36]/10 text-[#F26B36]">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="font-display text-lg font-semibold text-white">
            Restricted Hub Console
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-white/55">
            Only verified Voskchat Hub Owners and Managers can access
            administrative analytics and user controls.
          </p>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="mt-5 inline-flex h-9 items-center gap-2 rounded-full border border-white/[0.12] bg-[#16161F] px-4 text-xs font-medium text-white hover:bg-[#1E1E2A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to App</span>
            </button>
          )}
        </div>
      </div>,
      document.body
    );
  }

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'users', label: 'Users', icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'servers', label: 'Servers', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'pulse', label: 'Pulse', icon: <Flame className="h-3.5 w-3.5" /> },
  ];

  const pageTitleByTab: Record<AdminTab, string> = {
    overview: 'Voskchat Data Overview',
    users: 'Users, Roles & Vcoin',
    servers: 'Servers & Live Voice',
    pulse: 'Pulse Verification & Moderation',
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex h-screen w-screen flex-col overflow-hidden bg-[#060609] text-white">
      {/* Sleek Obsidian Top Navigation Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#060609] px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit admin panel"
              title="Back to app"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#121218] text-white/80 transition-colors hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Open navigation"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#121218] text-white/80 hover:text-white md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}

          <span className="truncate font-display text-[17px] font-semibold tracking-tight text-white whitespace-nowrap">
            Voskchat
          </span>
        </div>

        {/* Center Segmented Tab Switcher matching reference */}
        <nav
          aria-label="Admin sections"
          className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-[#111117] p-1 sm:flex"
        >
          {navTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-medium whitespace-nowrap transition-all duration-150 ${
                  active
                    ? 'bg-white text-[#0A0A0F] shadow-sm'
                    : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right utility controls */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('users');
              window.setTimeout(() => userSearchRef.current?.focus(), 60);
            }}
            aria-label="Search users"
            title="Search users"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-[#121218] text-white/70 transition-colors hover:border-white/25 hover:text-white"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoadingAdminData}
            aria-label="Refresh analytics"
            title={
              lastRefreshedAt
                ? `Last synced ${new Date(lastRefreshedAt).toLocaleTimeString()}`
                : 'Refresh analytics'
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-[#121218] text-white/70 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoadingAdminData ? 'animate-spin' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              if (selfAccount) onInspectMember(selfAccount.presence);
            }}
            aria-label="Your admin profile"
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#B5A7FF] to-[#6E4CF2] p-[2px] shadow-[0_0_16px_rgba(124,92,255,0.45)] transition-transform hover:scale-105"
          >
            {selfAccount?.avatar ? (
              <img
                src={selfAccount.avatar}
                alt={selfAccount.displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#1C1635] text-xs font-semibold text-white">
                {(selfAccount?.displayName || selfEmail || 'A').slice(0, 1).toUpperCase()}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Tab Bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-white/[0.06] bg-[#060609] px-4 py-2 sm:hidden">
        {navTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium whitespace-nowrap ${
                active
                  ? 'bg-white text-[#0A0A0F]'
                  : 'bg-[#111117] text-white/65'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Scrollable Content Viewport */}
      <div className="flex-1 overflow-y-auto px-4 pb-8 pt-5 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-none space-y-5">
          {/* Sub-Header Row: Title + Date Range Selector + Primary Electric Violet Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate font-display text-[22px] font-medium tracking-[-0.02em] text-white sm:text-[26px]">
                {pageTitleByTab[activeTab]}
              </h1>
              <HubRoleBadge role={effectiveSelfRole} size="xs" tooltipSide="bottom" />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex items-center">
                <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-white/55" />
                <select
                  aria-label="Select date range"
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as DateRangeId)}
                  className="h-9 appearance-none rounded-full border border-white/[0.1] bg-[#111117] pl-8 pr-7 text-xs font-medium text-white/85 transition-colors hover:border-white/25 focus:border-[#8B7CFF] focus:outline-none"
                >
                  {DATE_RANGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => void handleShareReport()}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#8D74FF] to-[#6E4CF2] px-4 text-xs font-medium text-white whitespace-nowrap shadow-[0_0_24px_rgba(124,92,255,0.32)] transition-all hover:brightness-110 active:scale-[0.98]"
              >
                {reportCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Report copied</span>
                  </>
                ) : (
                  <>
                    <span>Share report</span>
                    <Share2 className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {adminError && (
            <div className="rounded-2xl border border-[#F26B36]/35 bg-[#F26B36]/10 px-4 py-3 text-xs font-medium text-[#FF946B]">
              {adminError}
            </div>
          )}

          {!hasEmailsUnlocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#111117] px-4 py-2.5 text-xs text-white/65">
              <span>
                Live roster & analytics active. Run the updated{' '}
                <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#C4B8FF]">
                  supabase/schema.sql
                </code>{' '}
                in Supabase SQL Editor to also unlock account emails & registration
                dates across all users.
              </span>
            </div>
          )}

          {/* ==================== OVERVIEW TAB (MATCHING REFERENCE) ==================== */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Upper Bento Section: 8 cols (3 KPIs + Line Chart + Comparison) + 4 cols tall Heatmap */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="flex flex-col gap-4 xl:col-span-8">
                  {/* Top 4 KPI Cards Row */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {/* KPI 1: Total Active Users */}
                    <div className="flex flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 transition-colors hover:border-white/[0.15]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-white/65">
                          <Users className="h-3.5 w-3.5 text-white/55" />
                          Total Active Users
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRosterFilter('all');
                            setRosterSort('status');
                            setActiveTab('users');
                          }}
                          aria-label="Inspect active users"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#14141C] text-white/70 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-5 flex items-baseline gap-2.5">
                        <span className="font-display text-[32px] font-medium leading-none tracking-[-0.03em] text-white tabular-nums">
                          {formatCompact(metrics.activeTotal)}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#92EB34] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#0B1204] tabular-nums">
                          <TrendingUp className="h-3 w-3" />
                          {metrics.totalUsers > 0
                            ? Math.round((metrics.activeTotal / metrics.totalUsers) * 100)
                            : 0}
                          %
                        </span>
                      </div>
                    </div>

                    {/* KPI 2: Total Registered Users */}
                    <div className="flex flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 transition-colors hover:border-white/[0.15]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-white/65">
                          <UserCheck className="h-3.5 w-3.5 text-white/55" />
                          Total Registered Users
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRosterFilter('all');
                            setRosterSort('name');
                            setActiveTab('users');
                          }}
                          aria-label="Inspect all registered users"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#14141C] text-white/70 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-5 flex items-baseline gap-2.5">
                        <span className="font-display text-[32px] font-medium leading-none tracking-[-0.03em] text-white tabular-nums">
                          {formatCompact(metrics.totalUsers)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#8D74FF]/20 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#C4B8FF] tabular-nums">
                          <Server className="h-3 w-3" />
                          {metrics.totalServers} srv
                        </span>
                      </div>
                    </div>

                    {/* KPI 3: New Users */}
                    <div className="flex flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 transition-colors hover:border-white/[0.15]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-white/65">
                          <UserPlus className="h-3.5 w-3.5 text-white/55" />
                          New Users
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRosterFilter('all');
                            setRosterSort('recent');
                            setActiveTab('users');
                          }}
                          aria-label="Inspect recent users"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#14141C] text-white/70 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-5 flex items-baseline gap-2.5">
                        <span className="font-display text-[32px] font-medium leading-none tracking-[-0.03em] text-white tabular-nums">
                          {formatCompact(metrics.registeredInRange)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums ${
                            metrics.registeredLast7d > 0
                              ? 'bg-[#92EB34] text-[#0B1204]'
                              : 'bg-[#E8572A] text-white'
                          }`}
                        >
                          {metrics.registeredLast7d > 0 ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {metrics.registeredLast7d > 0
                            ? `+${metrics.registeredLast7d} 7d`
                            : `${metrics.byStatus.offline} off`}
                        </span>
                      </div>
                    </div>

                    {/* KPI 4: Online Users (replaces Message Volume) */}
                    <div className="flex flex-col justify-between rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 transition-colors hover:border-white/[0.15]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-medium text-white/65">
                          <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#92EB34] opacity-60" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#92EB34]" />
                          </span>
                          Online Users
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRosterFilter('online');
                            setRosterSort('status');
                            setActiveTab('users');
                          }}
                          aria-label="Inspect online users"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-[#14141C] text-white/70 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-5 flex items-baseline gap-2.5">
                        <span className="font-display text-[32px] font-medium leading-none tracking-[-0.03em] text-white tabular-nums">
                          {formatCompact(metrics.onlineTotal)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#92EB34] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#0B1204] tabular-nums">
                          <Volume2 className="h-3 w-3" />
                          {metrics.inVoiceCount} voice
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Middle Row: Glowing Active Users Line Chart + Segmented Comparison */}
                  <div
                    className={`grid grid-cols-1 gap-4 ${
                      showComparison ? 'lg:grid-cols-12' : ''
                    }`}
                  >
                    <div className={showComparison ? 'lg:col-span-8' : ''}>
                      <ActivityLineChart
                        title="Registered Users Flow"
                        subtitle={`Tracking ${DATE_RANGE_OPTIONS.find((o) => o.id === dateRange)?.label.toLowerCase()}`}
                        points={registeredUsersSeries}
                        unitLabel="users"
                        totalLabel={`${metrics.registeredInRange.toLocaleString()} new · ${metrics.totalUsers.toLocaleString()} total`}
                      />
                    </div>

                    {showComparison ? (
                      <div className="lg:col-span-4">
                        <HealthComparisonBars
                          title="Growth vs Activity"
                          leftValue={
                            metrics.totalUsers > 0
                              ? Math.round(
                                  (metrics.activeTotal / metrics.totalUsers) * 100
                                )
                              : 0
                          }
                          leftLabel="Active Rate"
                          rightValue={
                            metrics.totalUsers > 0
                              ? Math.round(
                                  (metrics.registeredInRange / metrics.totalUsers) *
                                    100
                                )
                              : 0
                          }
                          rightLabel="New Share"
                          note={
                            metrics.registeredLast7d > 0
                              ? `${metrics.registeredLast7d} new user${metrics.registeredLast7d === 1 ? '' : 's'} joined in the past 7 days with ${metrics.onlineTotal} currently online.`
                              : `${metrics.activeTotal} of ${metrics.totalUsers} registered users were active in this window.`
                          }
                          onDismiss={() => setShowComparison(false)}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Right Tall Column: Activity Heatmap */}
                <div className="xl:col-span-4">
                  <ActivityHeatmap
                    title="User Activity Heatmap"
                    matrix={heatmapMatrix}
                  />
                </div>
              </div>

              {/* Lower Bento Row: Electric Violet Insights Card + Audience Donut + Score Arc Gauge */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <InsightsSpotlightCard items={spotlightInsights} />
                </div>

                <div className="lg:col-span-4">
                  <AudienceDonutChart
                    title="Audience"
                    totalValue={donutData.total}
                    totalLabel={donutData.totalLabel}
                    items={donutData.items}
                    mode={donutMode}
                    onModeChange={setDonutMode}
                    note={donutData.note}
                  />
                </div>

                <div className="lg:col-span-4">
                  <ScoreArcGauge
                    title="Activity Score"
                    score={metrics.activeScore}
                    label="Hub Score"
                    onActionClick={() => setActiveTab('servers')}
                  />
                </div>
              </div>

              {!showComparison && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowComparison(true)}
                    className="text-xs font-medium text-white/45 hover:text-white/80"
                  >
                    Restore Hub Balance card
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== USERS TAB ==================== */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              {/* Hub Roles & Automatic Badges */}
              <section
                aria-label="Hub Roles and Automatic Badges"
                className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 sm:p-6"
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2 lg:max-w-lg">
                    <div className="flex items-center gap-2.5">
                      <Crown className="h-4 w-4 text-[#FDE047]" />
                      <h2 className="font-display text-base font-semibold text-white">
                        Hub Roles & Automatic Badges
                      </h2>
                    </div>
                    <p className="text-xs leading-relaxed text-white/55">
                      Promote any registered user to <strong className="text-white/85">Owner</strong> or{' '}
                      <strong className="text-white/85">Manager</strong>. Both roles share full management
                      permissions and automatically equip their badge across Voskchat.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-white/65">
                      <span className="inline-flex items-center gap-1.5">
                        <OwnerBadge size="xs" />
                        Owner · Full Hub
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ManagerBadge size="xs" />
                        Manager · Full Hub
                      </span>
                    </div>
                  </div>

                  {onSetHubRole && (
                    <div className="flex flex-1 flex-col gap-2.5 rounded-2xl border border-white/[0.06] bg-[#13131A] p-4 lg:max-w-xl">
                      <p className="font-mono text-[10.5px] font-medium text-white/45">
                        Assign Role & Auto-Grant Badge
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Select member for hub role"
                          value={selectedRoleUid}
                          onChange={(e) => setSelectedRoleUid(e.target.value)}
                          className="h-9 min-w-[170px] flex-1 rounded-xl border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white focus:border-[#8B7CFF] focus:outline-none"
                        >
                          <option value="">Choose a user...</option>
                          {assignableAccounts.map((acc) => (
                            <option key={acc.uid} value={acc.uid}>
                              {acc.displayName} (@{acc.username}) — {acc.hubRole.toUpperCase()}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Choose hub role"
                          value={selectedRoleValue}
                          onChange={(e) => setSelectedRoleValue(e.target.value as HubRole)}
                          className="h-9 rounded-xl border border-white/[0.1] bg-[#0D0D12] px-3 text-xs font-medium text-white focus:border-[#8B7CFF] focus:outline-none"
                        >
                          <option value="owner">Owner (Gold Crown)</option>
                          <option value="manager">Manager (Emerald Shield)</option>
                          <option value="member">Member (No Badge)</option>
                        </select>

                        <button
                          type="button"
                          disabled={!selectedRoleUid || savingRoleUid === selectedRoleUid}
                          onClick={() => void handleAssignRole(selectedRoleUid, selectedRoleValue)}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#7C5CFF] px-4 text-xs font-medium text-white whitespace-nowrap hover:bg-[#6E4CF2] disabled:opacity-45"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>{savingRoleUid === selectedRoleUid ? 'Saving...' : 'Apply Role'}</span>
                        </button>
                      </div>

                      {roleFeedback && (
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#9BE83C]">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>{roleFeedback}</span>
                        </p>
                      )}
                      {roleError && (
                        <p className="text-[11px] font-medium text-[#FF8C5F]">{roleError}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Active Hub Staff */}
                <div className="mt-5 border-t border-white/[0.06] pt-4">
                  <p className="mb-2.5 font-mono text-[10.5px] text-white/40">
                    Active Hub Staff ({privilegedAccounts.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {privilegedAccounts.map((acc) => (
                      <div
                        key={acc.uid}
                        className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#14141B] py-1 pl-1.5 pr-3 text-xs"
                      >
                        <DecoratedAvatar
                          src={acc.avatar}
                          alt={acc.displayName}
                          decorationId={acc.presence.avatarDecoration}
                          sizeClass="h-6 w-6"
                        />
                        <span className="font-medium text-white">{acc.displayName}</span>
                        <HubRoleBadge role={acc.hubRole} size="xs" />
                        <span className="font-mono text-[10px] text-white/45">
                          {acc.isRootOwner ? 'Root' : acc.hubRole}
                        </span>
                        {onSetHubRole && !acc.isRootOwner && (
                          <button
                            type="button"
                            disabled={savingRoleUid === acc.uid}
                            onClick={() => void handleAssignRole(acc.uid, 'member')}
                            title="Remove hub role"
                            aria-label={`Remove role from ${acc.displayName}`}
                            className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full text-white/45 hover:bg-[#F26B36]/20 hover:text-[#FF8C5F]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Vcoin Gift Box + Root Owner Vault Grid */}
              {(onSendVcoinGift || (isRootOwnerSelf && onRootOwnerAddVcoin)) && (
                <div
                  className={`grid grid-cols-1 gap-4 ${
                    onSendVcoinGift && isRootOwnerSelf && onRootOwnerAddVcoin
                      ? 'lg:grid-cols-2'
                      : ''
                  }`}
                >
                  {onSendVcoinGift && (
                    <section
                      ref={giftSectionRef}
                      aria-label="Send Vcoin Gift Box"
                      className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5"
                    >
                      <div className="flex items-center gap-2">
                        <Gift className="h-4 w-4 text-[#A99BFF]" />
                        <h2 className="font-display text-base font-semibold text-white">
                          Send Vcoin Gift Box
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-white/50">
                        Reward any registered user with a claimable Vcoin Gift Box.
                      </p>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Select recipient for Vcoin gift"
                            value={giftTargetUid}
                            onChange={(e) => setGiftTargetUid(e.target.value)}
                            className="h-9 min-w-[160px] flex-1 rounded-xl border border-white/[0.1] bg-[#14141B] px-3 text-xs text-white focus:border-[#8B7CFF] focus:outline-none"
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

                          <div className="flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#14141B] px-3">
                            <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                            <input
                              type="number"
                              min={1}
                              max={1000000}
                              value={giftAmountStr}
                              onChange={(e) => setGiftAmountStr(e.target.value)}
                              aria-label="Vcoin gift amount"
                              className="w-20 bg-transparent font-mono text-xs font-semibold text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[50, 100, 250, 500, 1000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setGiftAmountStr(String(preset))}
                              className={`rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors tabular-nums ${
                                Number(giftAmountStr) === preset
                                  ? 'bg-[#7C5CFF] text-white'
                                  : 'bg-[#16161E] text-white/60 hover:text-white'
                              }`}
                            >
                              +{preset}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={giftNote}
                            onChange={(e) => setGiftNote(e.target.value)}
                            placeholder="Optional note (e.g. Community Event Winner)"
                            aria-label="Optional gift note"
                            className="h-9 min-w-[160px] flex-1 rounded-xl border border-white/[0.1] bg-[#14141B] px-3 text-xs text-white placeholder:text-white/35 focus:border-[#8B7CFF] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={!giftTargetUid || sendingGift}
                            onClick={() => void handleSendGift()}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#92EB34] px-4 text-xs font-semibold text-[#0B1204] whitespace-nowrap hover:brightness-105 disabled:opacity-45"
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>{sendingGift ? 'Sending...' : 'Send Gift'}</span>
                          </button>
                        </div>

                        {giftFeedback && (
                          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#9BE83C]">
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            <span>{giftFeedback}</span>
                          </p>
                        )}
                        {giftError && (
                          <p className="text-[11px] font-medium text-[#FF8C5F]">{giftError}</p>
                        )}
                      </div>
                    </section>
                  )}

                  {isRootOwnerSelf && onRootOwnerAddVcoin && (
                    <section
                      aria-label="Root Owner Self Vcoin Mint"
                      className="rounded-[22px] border border-[#7C5CFF]/35 bg-gradient-to-br from-[#17122B] via-[#100E1B] to-[#0D0D12] p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Crown className="h-4 w-4 text-[#FDE047]" />
                          <h2 className="font-display text-base font-semibold text-white">
                            Root Owner Vcoin Vault
                          </h2>
                        </div>
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#FDE047] tabular-nums">
                          <VcoinLogoIcon className="h-4 w-4" />
                          {selfVcoinBalance.toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-white/55">
                        Instantly add any Vcoin amount to {selfEmail}.
                      </p>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex h-9 min-w-[160px] flex-1 items-center gap-2 rounded-xl border border-white/[0.12] bg-[#0B0B10] px-3">
                            <VcoinLogoIcon className="h-4 w-4 shrink-0" />
                            <input
                              type="number"
                              min={1}
                              step={1}
                              value={rootSelfAmountStr}
                              onChange={(e) => setRootSelfAmountStr(e.target.value)}
                              aria-label="Root Owner self Vcoin amount"
                              className="w-full bg-transparent font-mono text-xs font-semibold text-white focus:outline-none"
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
                                  `Added +${parsed.toLocaleString()} Vcoin to your wallet.`
                                );
                              } catch (err) {
                                setRootSelfError(
                                  err instanceof Error ? err.message : 'Failed to add Vcoin.'
                                );
                              } finally {
                                setAddingRootSelfVcoin(false);
                              }
                            }}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#7C5CFF] px-4 text-xs font-medium text-white whitespace-nowrap hover:bg-[#6E4CF2] disabled:opacity-45"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{addingRootSelfVcoin ? 'Adding...' : 'Add to Wallet'}</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[500, 5000, 50000, 1000000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setRootSelfAmountStr(String(preset))}
                              className={`rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors tabular-nums ${
                                Number(rootSelfAmountStr) === preset
                                  ? 'bg-[#FDE047] text-[#0B0B10]'
                                  : 'bg-white/[0.06] text-white/65 hover:text-white'
                              }`}
                            >
                              +{preset.toLocaleString()}
                            </button>
                          ))}
                        </div>

                        {rootSelfFeedback && (
                          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#9BE83C]">
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            <span>{rootSelfFeedback}</span>
                          </p>
                        )}
                        {rootSelfError && (
                          <p className="text-[11px] font-medium text-[#FF8C5F]">{rootSelfError}</p>
                        )}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* Registered Accounts & Live Users Roster */}
              <section
                aria-label="Registered Users and Live Status"
                className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12]"
              >
                <div className="flex flex-col gap-3 border-b border-white/[0.06] p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Registered Accounts & Live Users
                    </h2>
                    <p className="mt-0.5 text-xs text-white/45 tabular-nums">
                      Showing {filteredRoster.length} of {mergedAccounts.length} members
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#13131A] p-1">
                      {(
                        [
                          { id: 'all', label: 'All', count: mergedAccounts.length },
                          { id: 'online', label: 'Online', count: metrics.onlineTotal },
                          { id: 'voice', label: 'Voice', count: metrics.inVoiceCount },
                          { id: 'offline', label: 'Offline', count: metrics.byStatus.offline },
                        ] as const
                      ).map((tab) => {
                        const active = rosterFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setRosterFilter(tab.id)}
                            className={`rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-white text-[#0A0A0F]'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {tab.label}{' '}
                            <span className="font-mono opacity-75 tabular-nums">{tab.count}</span>
                          </button>
                        );
                      })}
                    </div>

                    <select
                      aria-label="Sort user roster"
                      value={rosterSort}
                      onChange={(e) => setRosterSort(e.target.value as RosterSort)}
                      className="h-9 rounded-full border border-white/[0.1] bg-[#13131A] px-3 text-xs text-white/85 focus:border-[#8B7CFF] focus:outline-none"
                    >
                      <option value="status">Online First</option>
                      <option value="recent">Most Recent</option>
                      <option value="name">Display Name</option>
                    </select>

                    <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/35" />
                      <input
                        ref={userSearchRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search user, @handle, email..."
                        aria-label="Search registered users"
                        className="h-9 w-full rounded-full border border-white/[0.1] bg-[#13131A] pl-9 pr-8 text-xs text-white placeholder:text-white/35 focus:border-[#8B7CFF] focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear user filter"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {filteredRoster.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="font-display text-sm font-medium text-white">
                      No matching accounts found
                    </p>
                    <p className="mt-1 text-xs text-white/45">
                      Clear your search filter or switch tabs to view all registered users.
                    </p>
                    {(searchQuery || rosterFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setRosterFilter('all');
                        }}
                        className="mt-4 rounded-full bg-[#7C5CFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#6E4CF2]"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.06] font-mono text-[10.5px] font-medium text-white/40">
                          <th className="px-5 py-3">User</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Presence</th>
                          <th className="px-4 py-3">Voice</th>
                          <th className="px-4 py-3">Activity</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {filteredRoster.map((acc) => (
                          <tr
                            key={acc.uid}
                            className="transition-colors hover:bg-white/[0.025]"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <DecoratedAvatar
                                  src={acc.avatar}
                                  alt={acc.displayName}
                                  decorationId={acc.presence.avatarDecoration}
                                  sizeClass="h-8 w-8"
                                  statusDotClass={STATUS_DOT[acc.status]}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate font-medium text-white">
                                      {acc.displayName}
                                    </span>
                                    <HubRoleBadge role={acc.hubRole} size="xs" />
                                    {acc.uid === selfUid && (
                                      <span className="font-mono text-[10px] text-[#A99BFF]">
                                        you
                                      </span>
                                    )}
                                  </div>
                                  <p className="truncate font-mono text-[11px] text-white/40">
                                    @{acc.username}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px] text-white/65">
                              {acc.email || (
                                <span className="text-white/30">Directory profile</span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              {acc.isRootOwner ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FDE047]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Root Owner
                                </span>
                              ) : onSetHubRole ? (
                                <select
                                  aria-label={`Hub role for ${acc.displayName}`}
                                  value={acc.hubRole}
                                  disabled={savingRoleUid === acc.uid}
                                  onChange={(e) =>
                                    void handleAssignRole(acc.uid, e.target.value as HubRole)
                                  }
                                  className="h-8 rounded-lg border border-white/[0.1] bg-[#14141B] px-2.5 text-[11px] font-medium text-white focus:border-[#8B7CFF] focus:outline-none disabled:opacity-50"
                                >
                                  <option value="member">Member</option>
                                  <option value="manager">Manager</option>
                                  <option value="owner">Owner</option>
                                </select>
                              ) : (
                                <span className="capitalize text-white/70">{acc.hubRole}</span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              <span
                                className={`text-[11px] font-medium ${
                                  acc.status === 'online'
                                    ? 'text-[#9BE83C]'
                                    : acc.status === 'idle'
                                      ? 'text-[#F59E0B]'
                                      : acc.status === 'dnd'
                                        ? 'text-[#F26B36]'
                                        : 'text-white/40'
                                }`}
                              >
                                {STATUS_LABEL[acc.status]}
                              </span>
                              {acc.customStatus && (
                                <p className="mt-0.5 max-w-[150px] truncate text-[10px] text-white/40">
                                  {acc.customStatus}
                                </p>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              {acc.inVoice ? (
                                <div className="flex items-center gap-1.5 text-[11px] text-[#A99BFF]">
                                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                                  <span className="max-w-[130px] truncate">
                                    {acc.voiceLocation}
                                  </span>
                                  {acc.isSharingScreen && (
                                    <span className="text-[10px] font-semibold text-[#F26B36]">
                                      · Live
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-white/25">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px] text-white/60 tabular-nums">
                              {acc.createdAt ? (
                                <div>
                                  <p className="text-white/80">{formatShortDate(acc.createdAt)}</p>
                                  <p className="text-[10px] text-white/35">
                                    {formatRelativeTime(acc.updatedAt)}
                                  </p>
                                </div>
                              ) : (
                                formatRelativeTime(acc.updatedAt)
                              )}
                            </td>

                            <td className="px-5 py-3 text-right">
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
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#14141B] text-[#FDE047] hover:border-[#FDE047]/40 hover:bg-[#FDE047]/10"
                                  >
                                    <Gift className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onInspectMember(acc.presence)}
                                  title="Inspect Profile"
                                  aria-label={`Inspect ${acc.displayName}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#14141B] text-white/70 hover:border-white/25 hover:text-white"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                                {acc.uid !== selfUid && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenDm(acc.uid)}
                                    title="Direct Message"
                                    aria-label={`Message ${acc.displayName}`}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C5CFF]/20 text-[#C4B8FF] hover:bg-[#7C5CFF] hover:text-white"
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
            </div>
          )}

          {/* ==================== SERVERS TAB ==================== */}
          {activeTab === 'servers' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Server Activity & Footprint */}
              <section className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5 sm:p-6 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Server Activity & Channel Footprint
                    </h2>
                    <p className="mt-0.5 text-xs text-white/45">
                      {servers.length} servers · {metrics.totalChannels} channels ·{' '}
                      {metrics.messagesLast24h} messages in last 24h
                    </p>
                  </div>

                  {onCreateServer && (
                    <button
                      type="button"
                      onClick={onCreateServer}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#92EB34] px-4 text-xs font-semibold text-[#0B1204] whitespace-nowrap hover:brightness-105"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Server</span>
                    </button>
                  )}
                </div>

                {serverActionError && (
                  <div className="mt-4 rounded-xl border border-[#F26B36]/35 bg-[#F26B36]/10 px-3.5 py-2 text-xs text-[#FF8C5F]">
                    {serverActionError}
                  </div>
                )}
                {serverActionFeedback && (
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#92EB34]/30 bg-[#92EB34]/10 px-3.5 py-2 text-xs text-[#A6F74F]">
                    <Check className="h-3.5 w-3.5" />
                    <span>{serverActionFeedback}</span>
                  </div>
                )}

                <div className="mt-5 space-y-4">
                  {metrics.serverActivity.map((row) => {
                    const pct = Math.max(
                      row.msgCount === 0 ? 3 : 6,
                      Math.round((row.msgCount / maxServerMsgs) * 100)
                    );
                    const isDefaultLounge =
                      row.server.id === DEFAULT_COMMUNITY_SERVER.id;
                    const isConfirmingDel = confirmDeleteServerId === row.server.id;
                    return (
                      <div key={row.server.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => onSelectServer(row.server.id)}
                            className="group flex min-w-0 items-center gap-2.5 text-left font-medium text-white hover:text-[#B5A7FF]"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1A1829] font-mono text-[10px] font-semibold text-[#C4B8FF]">
                              {row.server.shortCode}
                            </span>
                            <span className="truncate">{row.server.name}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                          </button>

                          <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] text-white/55 tabular-nums">
                            <span>{row.channelCount} ch</span>
                            {row.voiceActive > 0 && (
                              <span className="text-[#9BE83C]">{row.voiceActive} voice</span>
                            )}
                            <span className="min-w-[56px] text-right font-medium text-white">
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
                                    className="rounded-lg bg-[#E54D2E] px-2 py-1 text-[10px] font-semibold text-white disabled:opacity-50"
                                  >
                                    {deletingServerId === row.server.id ? '...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteServerId(null)}
                                    className="rounded-lg border border-white/[0.12] px-2 py-1 text-[10px] text-white/75"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteServerId(row.server.id)}
                                  title={`Delete ${row.server.name}`}
                                  aria-label={`Delete ${row.server.name}`}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#14141B] text-white/50 hover:border-[#F26B36]/40 hover:bg-[#F26B36]/10 hover:text-[#FF8C5F]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#191922]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-[#9BE83C] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Right Column: Live Voice Rooms + Compact Server Stats */}
              <div className="space-y-4 lg:col-span-4">
                <section className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-white">
                      Live Voice Rooms
                    </h2>
                    <span className="font-mono text-xs text-[#9BE83C] tabular-nums">
                      {activeVoiceRooms.length} active
                    </span>
                  </div>

                  {activeVoiceRooms.length === 0 ? (
                    <div className="mt-4 rounded-2xl bg-[#13131A] p-5 text-center">
                      <Volume2 className="mx-auto h-5 w-5 text-white/30" />
                      <p className="mt-2 text-xs text-white/50">
                        No members are inside voice channels right now.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2.5">
                      {activeVoiceRooms.map((room) => (
                        <button
                          key={`${room.server.id}_${room.channel.id}`}
                          type="button"
                          onClick={() => onSelectServer(room.server.id)}
                          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#13131A] p-3 text-left transition-colors hover:border-[#7C5CFF]/40"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-white">
                              {room.channel.name}
                            </p>
                            <p className="truncate text-[11px] text-white/45">
                              {room.server.name}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {room.occupants.some((o) => o.isSharingScreen) && (
                              <MonitorUp className="h-3.5 w-3.5 text-[#F26B36]" />
                            )}
                            <span className="rounded-full bg-[#92EB34] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#0B1204] tabular-nums">
                              {room.occupants.length}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-[22px] border border-white/[0.08] bg-[#0D0D12] p-5">
                  <div className="flex items-center gap-2 text-xs text-white/55">
                    <Server className="h-4 w-4 text-[#A99BFF]" />
                    <span>Infrastructure Snapshot</span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <p className="font-display text-2xl font-medium text-white tabular-nums">
                        {metrics.totalServers}
                      </p>
                      <p className="text-[11px] text-white/45">Total servers</p>
                    </div>
                    <div>
                      <p className="font-display text-2xl font-medium text-white tabular-nums">
                        {metrics.totalChannels}
                      </p>
                      <p className="text-[11px] text-white/45">Total channels</p>
                    </div>
                    <div>
                      <p className="font-display text-2xl font-medium text-white tabular-nums">
                        {metrics.liveStreamsCount}
                      </p>
                      <p className="text-[11px] text-white/45">Live streams</p>
                    </div>
                    <div>
                      <p className="font-display text-2xl font-medium text-white tabular-nums">
                        {metrics.messagesLast24h}
                      </p>
                      <p className="text-[11px] text-white/45">Msgs / 24h</p>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ==================== PULSE TAB ==================== */}
          {activeTab === 'pulse' && (
            <AdminPulseSection
              members={members}
              onModerationSync={onPulseModerationSync}
              onClearHandleDrops={onPulseClearHandleDrops}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
