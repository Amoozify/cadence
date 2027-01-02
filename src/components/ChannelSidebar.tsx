import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Flag,
  FolderPlus,
  Gamepad2,
  Gift,
  GripVertical,
  Hash,
  Headphones,
  HeadphoneOff,
  Home,
  Link2,
  Lock,
  LogOut,
  Mic,
  MicOff,
  Moon,
  Music,
  Pencil,
  PhoneOff,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import {
  CenterDestination,
  DiscordServer,
  MemberPresence,
  PresenceStatus,
  TextChannel,
  VoiceChannel,
  VoskPlusTier,
} from '../types/voice';
import { getServerBadgeTone, getServerInitial } from '../utils/serverBadge';
import {
  DEFAULT_COMMUNITY_SERVER,
  HIPHOP_BOT_UID,
  METAL_BOT_UID,
  MusicChannelKind,
  POP_BOT_UID,
  ROCK_BOT_UID,
  createHipHopBotPresence,
  createLofiBotPresence,
  createMetalBotPresence,
  createMusicBotPresence,
  createPopBotPresence,
  createRockBotPresence,
  isChillingChannel,
} from '../utils/onboardingValidation';
import {
  canUserSpeakInVoiceChannel,
  formatAllowedRolesSummary,
  isChannelPermissionRestricted,
  isChannelRoleRestricted,
} from '../utils/channelPermissions';
import { isHubPrivilegedRole } from '../utils/adminPermissions';
import {
  CHILLING_SECTION_ID,
  TEXT_SECTION_ID,
  VOICE_SECTION_ID,
  canDropChannelOnChannel,
  canDropChannelOnSection,
  moveTextChannel,
  moveVoiceChannel,
  reorderServerSections,
  resolveOrderedSections,
} from '../utils/sidebarReorder';
import { ThemeMode } from '../utils/theme';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { HubRoleBadge, VoskPlusBadge, VoskPlusIcon } from './OwnerBadge';
import { TwemojiIcon, TwemojiText } from './Twemoji';
import { UserProfilePopover } from './UserProfilePopover';
import { VcoinLogoIcon } from './QuestsView';
import {
  getVoiceChannelStatus,
  setVoiceChannelStatus,
  subscribeCommunityStore,
} from '../lib/communityFeaturesStore';
import { ServerWorldModal } from './ServerWorldModal';
import { VoiceStatusEditorModal } from './VoiceAndServerWidgets';
import { GameCoverThumb } from './GameActivityCard';
import {
  ServerWorldOccupant,
  subscribeServerWorldPresence,
} from '../lib/serverWorldNet';

interface ChannelSidebarProps {
  mode: 'home' | 'server';
  server: DiscordServer | null;
  destination: CenterDestination;
  members: MemberPresence[];
  dmPeers: MemberPresence[];
  selfMember: MemberPresence;
  unreadByChannel?: Record<string, number>;
  mentionUnreadByChannel?: Record<string, number>;
  unreadByDm?: Record<string, number>;
  activeVoiceServerName: string | null;
  activeVoiceChannelName: string | null;
  activeVoiceKey?: string | null;
  onSelectFriends: () => void;
  onSelectQuests?: () => void;
  onSelectShop?: () => void;
  onSelectVoskPlus?: () => void;
  onSelectMusic?: () => void;
  isMusicPlaying?: boolean;
  activeVoskPlusTier?: VoskPlusTier | null;
  questsClaimableCount?: number;
  vcoinBalance?: number;
  ownedDecorationsCount?: number;
  pendingGiftCount?: number;
  pendingFriendRequestCount?: number;
  onOpenGifts?: () => void;
  summonedBotByVoiceKey?: Record<string, MusicChannelKind>;
  onSelectDm: (peerUid: string) => void;
  onSelectTextChannel: (serverId: string, channelId: string) => void;
  onJoinVoiceChannel: (serverId: string, channelId: string) => void;
  onCreateChannel: (kind: 'text' | 'voice' | 'choose', categoryId?: string) => void;
  canManageServer: boolean;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onDisconnectVoice: () => void;
  onOpenQuickSearch: () => void;
  onOpenSettings: () => void;
  onOpenLanding: () => void;
  onChangeStatus: (status: PresenceStatus) => void;
  onChangeCustomStatus: (customStatus: string) => void;
  onOpenInvite: () => void;
  onOpenServerSettings?: () => void;
  onCreateCategory?: () => void;
  onMarkServerAsRead?: (serverId: string) => void;
  onOpenSettingsTab?: (
    tab: 'profile' | 'notifications' | 'privacy' | 'voice' | 'keybinds' | 'invoices'
  ) => void;
  onCopyServerLink?: (server: DiscordServer) => void;
  onLeaveServer?: (serverId: string) => Promise<void> | void;
  onReportServer?: (server: DiscordServer) => void;
  onEditChannel?: (
    serverId: string,
    channelId: string,
    kind: 'text' | 'voice'
  ) => void;
  onUpdateServerLayout?: (nextServer: DiscordServer) => void;
  onSignOut: () => void;
  isOwner?: boolean;
  onOpenAdminPanel?: () => void;
  isInChillingChannel?: boolean;
  themeMode?: ThemeMode;
  onToggleTheme?: () => void;
  onInspectMember?: (member: MemberPresence) => void;
  onContextMenuMember?: (member: MemberPresence, event: React.MouseEvent) => void;
  typingUids?: Record<string, boolean>;
  activeWorldServerId?: string | null;
  onOpenServerWorld?: (server: DiscordServer) => void;
  selfSpeaking?: boolean;
  speakingUids?: Record<string, boolean>;
  soundboardActiveByUid?: Record<string, { padName: string; padEmoji: string }>;
  getVoiceRttMs?: () => Promise<number | null>;
  canMoveVoiceMembers?: boolean;
  onMoveVoiceMember?: (
    member: MemberPresence,
    serverId: string,
    targetChannelId: string
  ) => void;
  isLoading?: boolean;
}

const STATUS_DOT: Record<MemberPresence['status'], string> = {
  online: 'bg-[#22C55E]',
  idle: 'bg-[#F59E0B]',
  dnd: 'bg-[#F43F5E]',
  offline: 'bg-[#94A3B8]',
};

interface VoiceConnectedBarProps {
  activeVoiceChannelName: string;
  activeVoiceServerName: string | null;
  activeVoiceKey?: string | null;
  onDisconnectVoice: () => void;
  getVoiceRttMs?: () => Promise<number | null>;
}

const PING_POLL_INTERVAL_MS = 2500;

let connectedVoiceBarCache: {
  key: string;
  pingMs: number | null;
  pingSource: 'webrtc' | 'http' | null;
} | null = null;

const VoiceConnectedBar: React.FC<VoiceConnectedBarProps> = ({
  activeVoiceChannelName,
  activeVoiceServerName,
  activeVoiceKey = null,
  onDisconnectVoice,
  getVoiceRttMs,
}) => {
  const sessionKey =
    activeVoiceKey || `${activeVoiceServerName ?? ''}::${activeVoiceChannelName}`;
  const cachedForSession =
    connectedVoiceBarCache && connectedVoiceBarCache.key === sessionKey
      ? connectedVoiceBarCache
      : null;

  const [pingMs, setPingMs] = useState<number | null>(
    () => cachedForSession?.pingMs ?? null
  );
  const [pingSource, setPingSource] = useState<'webrtc' | 'http' | null>(
    () => cachedForSession?.pingSource ?? null
  );
  const [isOffline, setIsOffline] = useState(false);
  const [connectionStage, setConnectionStage] = useState<'connecting' | 'connected'>(
    () => (cachedForSession ? 'connected' : 'connecting')
  );
  const getVoiceRttMsRef = useRef(getVoiceRttMs);
  getVoiceRttMsRef.current = getVoiceRttMs;

  useEffect(() => {
    let cancelled = false;
    let inFlightController: AbortController | null = null;
    let timerId: number | null = null;
    const alreadyConnected =
      connectedVoiceBarCache !== null &&
      connectedVoiceBarCache.key === sessionKey;
    let minConnectingDone = alreadyConnected;
    let hasProbeSucceeded = alreadyConnected;

    if (alreadyConnected && connectedVoiceBarCache) {
      setConnectionStage('connected');
      setPingMs(connectedVoiceBarCache.pingMs);
      setPingSource(connectedVoiceBarCache.pingSource);
      setIsOffline(false);
    } else {
      setConnectionStage('connecting');
      setPingMs(null);
      setIsOffline(false);
    }

    const markConnectedIfReady = () => {
      if (!cancelled && minConnectingDone && hasProbeSucceeded) {
        setConnectionStage('connected');
        if (!connectedVoiceBarCache || connectedVoiceBarCache.key !== sessionKey) {
          connectedVoiceBarCache = {
            key: sessionKey,
            pingMs: null,
            pingSource: null,
          };
        }
      }
    };

    const minTimerId = alreadyConnected
      ? null
      : window.setTimeout(() => {
          minConnectingDone = true;
          markConnectedIfReady();
        }, 850);

    // Failsafe so slow networks don't stay stuck forever after 4s unless offline
    const maxTimerId = alreadyConnected
      ? null
      : window.setTimeout(() => {
          if (!cancelled && hasProbeSucceeded) {
            setConnectionStage('connected');
            if (!connectedVoiceBarCache || connectedVoiceBarCache.key !== sessionKey) {
              connectedVoiceBarCache = {
                key: sessionKey,
                pingMs: null,
                pingSource: null,
              };
            }
          }
        }, 4000);

    const scheduleNext = () => {
      if (cancelled) return;
      timerId = window.setTimeout(() => {
        void measureOnce();
      }, PING_POLL_INTERVAL_MS);
    };

    const pingSamples: number[] = [];
    const pushSmoothedPing = (rawMs: number, source: 'webrtc' | 'http') => {
      if (!Number.isFinite(rawMs) || rawMs <= 0) return;
      pingSamples.push(rawMs);
      if (pingSamples.length > 5) pingSamples.shift();
      const sorted = [...pingSamples].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 1
          ? sorted[mid]
          : (sorted[mid - 1] + sorted[mid]) / 2;
      const rounded = Math.max(1, Math.round(median));
      setPingMs(rounded);
      setPingSource(source);
      connectedVoiceBarCache = {
        key: sessionKey,
        pingMs: rounded,
        pingSource: source,
      };
    };

    const measureOnce = async () => {
      timerId = null;
      if (cancelled) return;
      if (document.hidden) {
        scheduleNext();
        return;
      }

      // 1. Prefer real direct WebRTC candidate-pair RTT when connected to voice peers
      try {
        const rtcRtt = getVoiceRttMsRef.current
          ? await getVoiceRttMsRef.current()
          : null;
        if (!cancelled && rtcRtt !== null && rtcRtt > 0) {
          pushSmoothedPing(rtcRtt, 'webrtc');
          setIsOffline(false);
          hasProbeSucceeded = true;
          markConnectedIfReady();
          scheduleNext();
          return;
        }
      } catch {
        // Fall through to lightweight /api/ping measurement
      }

      // 2. Lightweight HEAD probe against /api/ping, using Resource Timing RTT when available
      //    so cold TLS handshakes and browser event-loop jitter don't inflate the reading.
      const controller = new AbortController();
      inFlightController = controller;
      const probeUrl = `/api/ping?t=${Date.now()}`;
      const start = performance.now();
      let rescheduledEarly = false;
      try {
        const res = await fetch(probeUrl, {
          method: 'HEAD',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (cancelled) return;
        if (res.ok || res.status === 204) {
          const fallbackRtt = Math.max(1, performance.now() - start);
          let measuredRtt = fallbackRtt;
          try {
            const entries = performance.getEntriesByType(
              'resource'
            ) as PerformanceResourceTiming[];
            let match: PerformanceResourceTiming | undefined;
            for (let i = entries.length - 1; i >= 0; i -= 1) {
              if (entries[i].name.includes(probeUrl)) {
                match = entries[i];
                break;
              }
            }
            if (match && match.responseStart > 0) {
              const reqStart =
                match.requestStart > 0
                  ? match.requestStart
                  : match.connectEnd > 0
                    ? match.connectEnd
                    : match.fetchStart;
              const serverRtt = match.responseStart - reqStart;
              if (serverRtt > 0 && serverRtt < fallbackRtt) {
                measuredRtt = serverRtt;
              }
            }
          } catch {
            // Keep fallbackRtt if Resource Timing is unavailable
          }
          // Retry once on the very first cold-socket sample so initial TLS setup doesn't stick
          if (!hasProbeSucceeded && measuredRtt > 180) {
            setIsOffline(false);
            hasProbeSucceeded = true;
            markConnectedIfReady();
            rescheduledEarly = true;
            timerId = window.setTimeout(() => {
              void measureOnce();
            }, 350);
            return;
          }
          pushSmoothedPing(measuredRtt, 'http');
          setIsOffline(false);
          hasProbeSucceeded = true;
          markConnectedIfReady();
        }
      } catch (err) {
        if (cancelled) return;
        if ((err as { name?: string })?.name !== 'AbortError') {
          setIsOffline(true);
        }
      } finally {
        if (inFlightController === controller) {
          inFlightController = null;
        }
        if (!rescheduledEarly) {
          scheduleNext();
        }
      }
    };

    void measureOnce();

    return () => {
      cancelled = true;
      if (minTimerId !== null) window.clearTimeout(minTimerId);
      if (maxTimerId !== null) window.clearTimeout(maxTimerId);
      if (timerId !== null) window.clearTimeout(timerId);
      inFlightController?.abort();
    };
  }, [sessionKey]);

  const isConnecting = connectionStage === 'connecting' && !isOffline;

  const pingQuality = isOffline
    ? { color: 'text-[#E11D48] dark:text-[#FB7185]', label: 'Disconnected' }
    : isConnecting
    ? { color: 'text-[#D97706] dark:text-[#FBBF24]', label: 'Connecting' }
    : pingMs === null
    ? { color: 'text-[#16A34A] dark:text-[#4ADE80]', label: 'Connected' }
    : pingMs <= 200
    ? { color: 'text-[#16A34A] dark:text-[#4ADE80]', label: 'Excellent' }
    : pingMs <= 300
    ? { color: 'text-[#CA8A04] dark:text-[#FDE047]', label: 'Fair' }
    : { color: 'text-[#E11D48] dark:text-[#FDA4AF]', label: 'High Latency' };

  return (
    <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#11131C]/10 px-1 pb-2 pt-0.5 dark:border-white/[0.12]">
      <div className="min-w-0 flex-1">
        <div
          className={`flex items-center gap-1.5 text-[12px] font-semibold transition-colors duration-300 ${pingQuality.color}`}
          title={
            isOffline
              ? 'Connection check failed — retrying'
              : isConnecting
              ? 'Connecting to voice channel...'
              : pingMs !== null
              ? `Live ${pingSource === 'webrtc' ? 'WebRTC' : 'Server'} RTT: ${pingMs} ms (${pingQuality.label})`
              : 'Voice Connected'
          }
        >
          <span
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md transition-colors duration-300 ${
              isOffline
                ? 'bg-[#F43F5E]/15'
                : isConnecting
                ? 'bg-[#FBBF24]/15'
                : 'bg-[#22C55E]/15'
            }`}
          >
            <Wifi
              className={`h-3 w-3 shrink-0 ${
                isConnecting ? 'animate-pulse' : ''
              }`}
            />
          </span>
          <span className="truncate tabular-nums">
            {isOffline
              ? 'Reconnecting...'
              : isConnecting
              ? 'Connecting'
              : 'Voice Connected'}
          </span>
          {!isConnecting && !isOffline && pingMs !== null && (
            <span className="shrink-0 font-mono text-[10px] font-semibold opacity-75">
              {pingMs}ms
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate pl-0.5 text-[11px] font-normal text-[#5C647D] dark:text-[#949BA4]">
          {activeVoiceChannelName}
          {activeVoiceServerName ? ` / ${activeVoiceServerName}` : ''}
        </p>
      </div>
      <button
        type="button"
        onClick={onDisconnectVoice}
        aria-label="Disconnect"
        title="Disconnect"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#E11D48] transition-colors hover:bg-[#F43F5E]/15 dark:text-[#FB7185] dark:hover:bg-[#F43F5E]/20"
      >
        <PhoneOff className="h-[15px] w-[15px]" />
      </button>
    </div>
  );
};

type VoiceListEntryPhase = 'present' | 'entering' | 'exiting';

interface AnimatedVoiceEntry {
  uid: string;
  member: MemberPresence;
  phase: VoiceListEntryPhase;
}

const VOICE_EXIT_DURATION_MS = 260;

const AnimatedVoiceMemberList: React.FC<{
  members: MemberPresence[];
  renderRow: (
    member: MemberPresence,
    phase: VoiceListEntryPhase
  ) => React.ReactNode;
}> = ({ members, renderRow }) => {
  const [entries, setEntries] = useState<AnimatedVoiceEntry[]>(() =>
    members.map((member) => ({
      uid: member.uid,
      member,
      phase: 'present',
    }))
  );
  const enterRafsRef = useRef<Map<string, number>>(new Map());
  const exitTimersRef = useRef<Map<string, number>>(new Map());
  const prevUidsRef = useRef<Set<string>>(new Set(members.map((m) => m.uid)));
  const isFirstRunRef = useRef(true);

  useEffect(() => {
    const enterRafs = enterRafsRef.current;
    const exitTimers = exitTimersRef.current;
    return () => {
      enterRafs.forEach((id) => window.cancelAnimationFrame(id));
      exitTimers.forEach((id) => window.clearTimeout(id));
      enterRafs.clear();
      exitTimers.clear();
    };
  }, []);

  useLayoutEffect(() => {
    if (isFirstRunRef.current) {
      isFirstRunRef.current = false;
      prevUidsRef.current = new Set(members.map((m) => m.uid));
      return;
    }

    const incomingMap = new Map<string, MemberPresence>();
    for (const m of members) {
      incomingMap.set(m.uid, m);
    }

    const prevUids = prevUidsRef.current;
    const newlyJoined = new Set<string>();
    const newlyLeft = new Set<string>();

    for (const uid of incomingMap.keys()) {
      if (!prevUids.has(uid)) {
        newlyJoined.add(uid);
      }
    }
    for (const uid of prevUids) {
      if (!incomingMap.has(uid)) {
        newlyLeft.add(uid);
      }
    }
    prevUidsRef.current = new Set(incomingMap.keys());

    for (const uid of newlyJoined) {
      const exitTimer = exitTimersRef.current.get(uid);
      if (exitTimer !== undefined) {
        window.clearTimeout(exitTimer);
        exitTimersRef.current.delete(uid);
      }
      const existingRaf = enterRafsRef.current.get(uid);
      if (existingRaf !== undefined) window.cancelAnimationFrame(existingRaf);
      const raf1 = window.requestAnimationFrame(() => {
        const raf2 = window.requestAnimationFrame(() => {
          enterRafsRef.current.delete(uid);
          setEntries((curr) =>
            curr.map((entry) =>
              entry.uid === uid && entry.phase === 'entering'
                ? { ...entry, phase: 'present' }
                : entry
            )
          );
        });
        enterRafsRef.current.set(uid, raf2);
      });
      enterRafsRef.current.set(uid, raf1);
    }

    for (const uid of newlyLeft) {
      const enterRaf = enterRafsRef.current.get(uid);
      if (enterRaf !== undefined) {
        window.cancelAnimationFrame(enterRaf);
        enterRafsRef.current.delete(uid);
      }
      const existingExit = exitTimersRef.current.get(uid);
      if (existingExit !== undefined) window.clearTimeout(existingExit);
      const id = window.setTimeout(() => {
        exitTimersRef.current.delete(uid);
        setEntries((curr) => curr.filter((entry) => entry.uid !== uid));
      }, VOICE_EXIT_DURATION_MS);
      exitTimersRef.current.set(uid, id);
    }

    setEntries((prev) => {
      const prevByUid = new Map<string, AnimatedVoiceEntry>();
      const exitingByAnchor = new Map<number, AnimatedVoiceEntry[]>();

      prev.forEach((entry, idx) => {
        prevByUid.set(entry.uid, entry);
        if (!incomingMap.has(entry.uid)) {
          const list = exitingByAnchor.get(idx) ?? [];
          list.push(
            entry.phase === 'exiting' ? entry : { ...entry, phase: 'exiting' }
          );
          exitingByAnchor.set(idx, list);
        }
      });

      const ordered: AnimatedVoiceEntry[] = [];
      for (const incoming of members) {
        const prevEntry = prevByUid.get(incoming.uid);
        const phase: VoiceListEntryPhase = newlyJoined.has(incoming.uid)
          ? 'entering'
          : prevEntry && prevEntry.phase !== 'exiting'
          ? prevEntry.phase
          : 'present';
        ordered.push({ uid: incoming.uid, member: incoming, phase });
      }

      const sortedAnchors = Array.from(exitingByAnchor.keys()).sort(
        (a, b) => a - b
      );
      let insertedOffset = 0;
      for (const anchor of sortedAnchors) {
        const list = exitingByAnchor.get(anchor) ?? [];
        for (const item of list) {
          const insertIdx = Math.min(ordered.length, anchor + insertedOffset);
          ordered.splice(insertIdx, 0, item);
          insertedOffset += 1;
        }
      }

      return ordered;
    });
  }, [members]);

  if (entries.length === 0) return null;

  return (
    <ul className="space-y-[2px] pl-6 pt-0.5">
      {entries.map((entry) => renderRow(entry.member, entry.phase))}
    </ul>
  );
};

const AnimatedVoiceConnectedBar: React.FC<{
  activeVoiceChannelName: string | null;
  activeVoiceServerName: string | null;
  activeVoiceKey?: string | null;
  onDisconnectVoice: () => void;
  getVoiceRttMs?: () => Promise<number | null>;
}> = ({
  activeVoiceChannelName,
  activeVoiceServerName,
  activeVoiceKey = null,
  onDisconnectVoice,
  getVoiceRttMs,
}) => {
  const [rendered, setRendered] = useState<{
    channelName: string;
    serverName: string | null;
    voiceKey: string | null;
  } | null>(() =>
    activeVoiceChannelName
      ? {
          channelName: activeVoiceChannelName,
          serverName: activeVoiceServerName,
          voiceKey: activeVoiceKey,
        }
      : null
  );
  const [isOpen, setIsOpen] = useState(Boolean(activeVoiceChannelName));

  useEffect(() => {
    if (activeVoiceChannelName) {
      setRendered({
        channelName: activeVoiceChannelName,
        serverName: activeVoiceServerName,
        voiceKey: activeVoiceKey,
      });
      let rafRef = 0;
      rafRef = window.requestAnimationFrame(() => {
        rafRef = window.requestAnimationFrame(() => {
          setIsOpen(true);
        });
      });
      return () => window.cancelAnimationFrame(rafRef);
    }

    connectedVoiceBarCache = null;
    setIsOpen(false);
    const timer = window.setTimeout(() => {
      setRendered(null);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeVoiceChannelName, activeVoiceServerName, activeVoiceKey]);

  if (!rendered) return null;

  return (
    <div
      className={`vosk-voice-bar-wrap ${isOpen ? 'is-open' : ''}`}
      aria-hidden={!activeVoiceChannelName}
    >
      <div className="vosk-voice-bar-inner">
        <VoiceConnectedBar
          activeVoiceChannelName={rendered.channelName}
          activeVoiceServerName={rendered.serverName}
          activeVoiceKey={rendered.voiceKey}
          onDisconnectVoice={onDisconnectVoice}
          getVoiceRttMs={getVoiceRttMs}
        />
      </div>
    </div>
  );
};

export const ChannelSidebar: React.FC<ChannelSidebarProps> = ({
  mode,
  server,
  destination,
  members,
  dmPeers,
  selfMember,
  unreadByChannel = {},
  mentionUnreadByChannel = {},
  unreadByDm = {},
  activeVoiceServerName,
  activeVoiceChannelName,
  activeVoiceKey = null,
  onSelectFriends,
  onSelectQuests,
  onSelectShop,
  onSelectVoskPlus,
  onSelectMusic,
  isMusicPlaying = false,
  activeVoskPlusTier = null,
  questsClaimableCount = 0,
  vcoinBalance = 0,
  ownedDecorationsCount = 0,
  pendingGiftCount = 0,
  pendingFriendRequestCount = 0,
  onOpenGifts,
  summonedBotByVoiceKey = {},
  onSelectDm,
  onSelectTextChannel,
  onJoinVoiceChannel,
  onCreateChannel,
  canManageServer,
  onToggleMute,
  onToggleDeafen,
  onDisconnectVoice,
  onOpenQuickSearch,
  onOpenSettings,
  onOpenLanding,
  onChangeStatus,
  onChangeCustomStatus,
  onOpenInvite,
  onOpenServerSettings,
  onCreateCategory,
  onMarkServerAsRead,
  onOpenSettingsTab,
  onCopyServerLink,
  onLeaveServer,
  onReportServer,
  onEditChannel,
  onUpdateServerLayout,
  onSignOut,
  isOwner = false,
  onOpenAdminPanel,
  isInChillingChannel = false,
  themeMode = 'light',
  onToggleTheme,
  onInspectMember,
  onContextMenuMember,
  typingUids = {},
  activeWorldServerId = null,
  onOpenServerWorld,
  selfSpeaking = false,
  speakingUids = {},
  soundboardActiveByUid = {},
  getVoiceRttMs,
  canMoveVoiceMembers = false,
  onMoveVoiceMember,
  isLoading = false,
}) => {
  const [showWorldModal, setShowWorldModal] = useState(false);
  const [worldOccupants, setWorldOccupants] = useState<ServerWorldOccupant[]>([]);
  const [communityTick, setCommunityTick] = useState(0);
  const [voiceStatusTarget, setVoiceStatusTarget] = useState<{
    serverName: string;
    channelName: string;
  } | null>(null);
  const [vcClockNow, setVcClockNow] = useState(() => Date.now());
  const vcStartMapRef = useRef<Record<string, number> | null>(null);
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [copiedServerLink, setCopiedServerLink] = useState(false);
  const serverMenuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => subscribeCommunityStore(() => setCommunityTick((n) => n + 1)), []);

  if (vcStartMapRef.current === null) {
    try {
      const raw = localStorage.getItem('vosk_vc_timers_v1');
      vcStartMapRef.current = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      vcStartMapRef.current = {};
    }
  }

  // Keep voice channel occupancy start times accurate and reset to 0 when everyone leaves
  useEffect(() => {
    if (!server) return;
    const map = vcStartMapRef.current ?? {};
    vcStartMapRef.current = map;
    let changed = false;
    let anyOccupied = false;
    for (const vc of server.voiceChannels) {
      const key = `${server.id}:${vc.id}`;
      const occCount = members.filter(
        (m) =>
          m.activeVoiceServerId === server.id &&
          m.activeVoiceChannelId === vc.id &&
          !m.isBot
      ).length;
      if (occCount > 0) {
        anyOccupied = true;
        if (!map[key]) {
          map[key] = Date.now();
          changed = true;
        }
      } else if (map[key]) {
        delete map[key];
        changed = true;
      }
    }
    if (changed) {
      try {
        localStorage.setItem('vosk_vc_timers_v1', JSON.stringify(map));
      } catch {
        // ignore
      }
    }
    if (!anyOccupied) return;
    setVcClockNow(Date.now());
    const id = window.setInterval(() => setVcClockNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [server, members]);

  const formatVcElapsed = (startMs: number): string => {
    const totalSec = Math.max(0, Math.floor((vcClockNow - startMs) / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  useEffect(() => {
    setServerMenuOpen(false);
    setCopiedServerLink(false);
  }, [mode, server?.id]);

  useEffect(() => {
    if (!serverMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        serverMenuRef.current &&
        !serverMenuRef.current.contains(e.target as Node)
      ) {
        setServerMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setServerMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [serverMenuOpen]);

  useEffect(() => {
    if (mode !== 'server' || !server?.id) {
      setWorldOccupants([]);
      return;
    }
    return subscribeServerWorldPresence(server.id, (list) => {
      setWorldOccupants(list);
    });
  }, [mode, server?.id]);

  type SidebarDragItem =
    | { kind: 'section'; sectionId: string }
    | { kind: 'text'; channelId: string }
    | { kind: 'voice'; channelId: string }
    | {
        kind: 'voice-member';
        member: MemberPresence;
        fromChannelId: string;
      };

  type SidebarDropTarget =
    | { kind: 'section'; sectionId: string; position: 'before' | 'after' }
    | { kind: 'section-into'; sectionId: string }
    | {
        kind: 'channel';
        channelKind: 'text' | 'voice';
        channelId: string;
        position: 'before' | 'after';
      }
    | { kind: 'voice-member-into'; channelId: string };

  const [isProfilePopoverOpen, setIsProfilePopoverOpen] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<
    Record<string, boolean>
  >({});
  const [dragItem, setDragItem] = useState<SidebarDragItem | null>(null);
  const [dropTarget, setDropTarget] = useState<SidebarDropTarget | null>(null);
  const dragItemRef = useRef<SidebarDragItem | null>(null);

  const canDragReorder = Boolean(canManageServer && onUpdateServerLayout && server);

  const clearDragState = () => {
    dragItemRef.current = null;
    setDragItem(null);
    setDropTarget(null);
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  return (
    <aside
      aria-label="Channel and message navigation"
      className="flex h-full w-56 shrink-0 flex-col border-r border-[#11131C]/15 bg-[#D0D6FF] antialiased dark:border-white/[0.06] dark:bg-[#171B2A] lg:w-[240px]"
    >
      <div
        key={mode === 'server' ? `srv:${server?.id ?? 'none'}` : 'home'}
        className="vosk-sidebar-swap flex min-h-0 flex-1 flex-col"
      >
      {/* Top Search / Server Header */}
      <div
        className={`relative border-b border-[#11131C]/15 dark:border-white/[0.06] ${
          mode === 'server' && server?.bannerUrl && !isLoading ? 'p-0' : 'px-2.5 py-2'
        }`}
      >
        {mode === 'server' && server && isLoading ? (
          <div className="space-y-2.5" aria-busy="true" aria-label="Loading server">
            <div className="flex items-center justify-between gap-2 px-1.5 py-1">
              <div className="flex min-w-0 items-center gap-2">
                <div className="vosk-skeleton-pulse h-6 w-6 shrink-0 rounded-md bg-[#BFC7F5] dark:bg-[#2A314C]" />
                <div className="vosk-skeleton-pulse h-3.5 w-24 rounded-full bg-[#BFC7F5] dark:bg-[#2E3552]" />
              </div>
              <div className="vosk-skeleton-pulse h-4 w-4 shrink-0 rounded bg-[#C8CEFA]/80 dark:bg-[#232940]" />
            </div>
            <div className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border-[1.5px] border-[#11131C]/15 bg-[#C8CEFA]/45 px-2.5 dark:border-white/10 dark:bg-[#1E2336]">
              <div className="flex items-center gap-2">
                <div className="vosk-skeleton-pulse h-6 w-6 rounded-md bg-[#BFC7F5] dark:bg-[#2A314C]" />
                <div className="vosk-skeleton-pulse h-3 w-20 rounded-full bg-[#BFC7F5] dark:bg-[#2E3552]" />
              </div>
              <div className="vosk-skeleton-pulse h-3.5 w-3.5 rounded bg-[#C8CEFA]/80 dark:bg-[#232940]" />
            </div>
          </div>
        ) : mode === 'server' && server ? (
          <div
            ref={serverMenuRef}
            className={server.bannerUrl ? 'relative' : 'relative space-y-2'}
          >
            <div className="relative">
            {server.bannerUrl ? (
              <button
                type="button"
                onClick={() => setServerMenuOpen((v) => !v)}
                aria-expanded={serverMenuOpen}
                aria-label={`${server.name} server menu`}
                className="group relative block h-28 w-full overflow-hidden text-left focus:outline-none"
              >
                <img
                  src={server.bannerUrl}
                  alt={server.name}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-black/35" />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-3 py-2">
                  <h2 className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                    {server.name}
                  </h2>
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-black/35 text-white/90 transition-colors group-hover:bg-black/55">
                    {serverMenuOpen ? (
                      <X className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </span>
                </div>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setServerMenuOpen((v) => !v)}
                aria-expanded={serverMenuOpen}
                aria-label={`${server.name} server menu`}
                className="group flex w-full items-center justify-between gap-2 rounded-[6px] px-1.5 py-1 text-left transition-colors hover:bg-[#BFC7FF]/55 dark:hover:bg-white/[0.06]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {server.iconUrl ? (
                    <img
                      src={server.iconUrl}
                      alt={server.name}
                      className="h-5 w-5 shrink-0 rounded-[5px] border border-[#11131C]/20 bg-white object-cover dark:border-white/10 dark:bg-[#242A42]"
                    />
                  ) : (
                    <span
                      dir="auto"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] text-[11px] font-bold leading-none ${
                        getServerBadgeTone(server.id).staticClass
                      }`}
                    >
                      {getServerInitial(server.name, server.shortCode)}
                    </span>
                  )}
                  <h2 className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-[#11131C] dark:text-[#F2F3F5]">
                    {server.name}
                  </h2>
                </span>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#4E5569] transition-colors group-hover:text-[#11131C] dark:text-[#949BA4] dark:group-hover:text-[#F2F3F5]">
                  {serverMenuOpen ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>
            )}

            {/* Server Dropdown Menu (Discord / Voltex style) */}
            {serverMenuOpen && (
              <div
                role="menu"
                aria-label={`${server.name} actions`}
                className={`vosk-view-enter absolute z-[65] overflow-hidden rounded-xl border border-[#11131C]/15 bg-[#121318] p-1.5 text-[13px] font-medium text-[#E4E7F2] shadow-[0_18px_42px_rgba(0,0,0,0.65)] dark:border-white/10 ${
                  server.bannerUrl ? 'left-2 right-2 top-11' : 'left-0 right-0 top-full mt-1'
                }`}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setServerMenuOpen(false);
                    onOpenInvite();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <UserPlus className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                  <span className="truncate">Invite People</span>
                </button>

                {(canManageServer || server.id !== DEFAULT_COMMUNITY_SERVER.id) &&
                  onOpenServerSettings && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setServerMenuOpen(false);
                        onOpenServerSettings();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                    >
                      <Settings className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                      <span className="truncate">Server Settings</span>
                    </button>
                  )}

                {onSelectVoskPlus && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setServerMenuOpen(false);
                      onSelectVoskPlus();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#C4B5FD] transition-colors hover:bg-[#6D28D9]/25 hover:text-white"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                    <span className="truncate">Boost Server · Vosk+</span>
                  </button>
                )}

                <div className="my-1 border-t border-white/[0.08]" />

                {canManageServer && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setServerMenuOpen(false);
                      onCreateChannel('choose');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <Plus className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                    <span className="truncate">New Channel</span>
                  </button>
                )}

                {canManageServer && onCreateCategory && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setServerMenuOpen(false);
                      onCreateCategory();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <FolderPlus className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                    <span className="truncate">New Category</span>
                  </button>
                )}

                {onMarkServerAsRead && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onMarkServerAsRead(server.id);
                      setServerMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <CheckCheck className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                    <span className="truncate">Mark as Read</span>
                  </button>
                )}

                <div className="my-1 border-t border-white/[0.08]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setServerMenuOpen(false);
                    if (onOpenSettingsTab) onOpenSettingsTab('notifications');
                    else onOpenSettings();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Bell className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                  <span className="truncate">Notification Settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setServerMenuOpen(false);
                    if (onOpenSettingsTab) onOpenSettingsTab('privacy');
                    else onOpenSettings();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Shield className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                  <span className="truncate">Privacy Settings</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setServerMenuOpen(false);
                    if (onOpenSettingsTab) onOpenSettingsTab('profile');
                    else onOpenSettings();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Pencil className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                  <span className="truncate">Edit Server Profile</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCopyServerLink?.(server);
                    setCopiedServerLink(true);
                    window.setTimeout(() => {
                      setCopiedServerLink(false);
                      setServerMenuOpen(false);
                    }, 700);
                  }}
                  className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {copiedServerLink ? (
                      <Check className="h-4 w-4 shrink-0 text-[#48E58B]" />
                    ) : (
                      <Link2 className="h-4 w-4 shrink-0 text-[#9CA3BA]" />
                    )}
                    <span className="truncate">
                      {copiedServerLink ? 'Link Copied!' : 'Copy server link'}
                    </span>
                  </span>
                </button>

                {((server.id !== DEFAULT_COMMUNITY_SERVER.id &&
                  server.ownerId !== selfMember.uid &&
                  onLeaveServer) ||
                  onReportServer) && (
                  <>
                    <div className="my-1 border-t border-white/[0.08]" />

                    {server.id !== DEFAULT_COMMUNITY_SERVER.id &&
                      server.ownerId !== selfMember.uid &&
                      onLeaveServer && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setServerMenuOpen(false);
                            void onLeaveServer(server.id);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#F87171] transition-colors hover:bg-[#F43F5E]/15 hover:text-[#FCA5A5]"
                        >
                          <LogOut className="h-4 w-4 shrink-0" />
                          <span className="truncate">Leave Server</span>
                        </button>
                      )}

                    {onReportServer && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setServerMenuOpen(false);
                          onReportServer(server);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[#F87171] transition-colors hover:bg-[#F43F5E]/15 hover:text-[#FCA5A5]"
                      >
                        <Flag className="h-4 w-4 shrink-0" />
                        <span className="truncate">Report Server</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
            </div>

            <div className={server.bannerUrl ? 'px-2 py-1.5' : 'pt-1'}>

            {(() => {
              const mergedMap = new Map<string, { uid: string; displayName: string; avatarUrl?: string }>();
              for (const occ of worldOccupants) {
                const matched =
                  occ.uid === selfMember.uid
                    ? selfMember
                    : members.find((m) => m.uid === occ.uid);
                mergedMap.set(occ.uid, {
                  uid: occ.uid,
                  displayName: matched?.displayName || occ.displayName || 'Friend',
                  avatarUrl: matched?.avatar || undefined,
                });
              }
              const isWorldActiveForServer = Boolean(server && activeWorldServerId === server.id);
              if ((showWorldModal || isWorldActiveForServer) && !mergedMap.has(selfMember.uid)) {
                mergedMap.set(selfMember.uid, {
                  uid: selfMember.uid,
                  displayName: selfMember.displayName,
                  avatarUrl: selfMember.avatar || undefined,
                });
              }
              const insideList = Array.from(mergedMap.values());
              const visibleAvatars = insideList.slice(0, 4);
              const extraCount = Math.max(0, insideList.length - visibleAvatars.length);

              return (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenServerWorld && server) {
                      onOpenServerWorld(server);
                    } else {
                      setShowWorldModal(true);
                    }
                  }}
                  className={`group flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-[5px] text-left transition-colors ${
                    isWorldActiveForServer
                      ? 'bg-[#BFC7FF]/65 text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                      : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center text-[#5A627A] group-hover:text-[#11131C] dark:text-[#80848E] dark:group-hover:text-[#DBDEE1]">
                      <Home className="h-[16px] w-[16px] stroke-[1.75]" />
                      {insideList.length > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#48E58B]" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium leading-[18px]">
                        Server World
                      </span>
                      {insideList.length > 0 && (
                        <span className="block truncate text-[10.5px] font-normal leading-tight text-[#6B7280] dark:text-[#80848E]">
                          {insideList.length} inside
                        </span>
                      )}
                    </span>
                  </span>

                  {insideList.length > 0 ? (
                    <span className="flex shrink-0 items-center -space-x-1.5">
                      {visibleAvatars.map((u) => (
                        <span
                          key={u.uid}
                          title={u.displayName}
                          className="relative flex h-5 w-5 items-center justify-center overflow-hidden rounded-full border border-[#D0D6FF] bg-[#5865F2] text-[8px] font-bold text-white dark:border-[#171B2A]"
                        >
                          {u.avatarUrl ? (
                            <img
                              src={u.avatarUrl}
                              alt={u.displayName}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            (u.displayName || '?').slice(0, 1).toUpperCase()
                          )}
                        </span>
                      ))}
                      {extraCount > 0 && (
                        <span className="relative flex h-5 min-w-5 items-center justify-center rounded-full border border-[#D0D6FF] bg-[#11131C] px-1 text-[8px] font-semibold text-white dark:border-[#171B2A] dark:bg-[#2F3756]">
                          +{extraCount}
                        </span>
                      )}
                    </span>
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
                  )}
                </button>
              );
            })()}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <span className="font-display text-sm font-extrabold tracking-tight text-[#11131C] dark:text-[#F1F4FF]">
                Voskchat
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={
                      themeMode === 'dark'
                        ? 'Switch to light mode'
                        : 'Switch to dark mode'
                    }
                    title={
                      themeMode === 'dark'
                        ? 'Switch to light mode'
                        : 'Switch to dark mode'
                    }
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#FDE047] dark:shadow-[1.5px_1.5px_0px_#06070C] dark:hover:bg-[#2C3352]"
                  >
                    {themeMode === 'dark' ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenLanding}
                  aria-label="Home Page"
                  title="Home Page"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] hover:bg-white dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:shadow-[1.5px_1.5px_0px_#06070C] dark:hover:bg-[#2C3352]"
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenQuickSearch}
              aria-label="Find or start a conversation"
              className="flex h-8 w-full items-center justify-between rounded-md border-2 border-[#11131C] bg-[#ECEEFF] px-2.5 text-xs font-medium text-[#4B5270] shadow-[2px_2px_0px_#11131C] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B55F6] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#B8C1E6] dark:shadow-[2px_2px_0px_#06070C] dark:hover:bg-[#2C3352]"
            >
              <span className="truncate">Find or start a conversation</span>
              <Search className="h-3.5 w-3.5 shrink-0 text-[#11131C] dark:text-[#CBD3F2]" />
            </button>
          </>
        )}
      </div>

      {/* Main List */}
      <div className="flex-1 space-y-3 overflow-y-auto px-2 py-2.5">
        {mode === 'home' ? (
          <>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={onSelectFriends}
                aria-current={destination.kind === 'friends' ? 'page' : undefined}
                className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-[6px] text-left text-[13px] font-medium transition-colors ${
                  destination.kind === 'friends'
                    ? 'bg-[#4B55F6]/15 font-semibold text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                    : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Users className="h-4 w-4 shrink-0 stroke-[1.75]" />
                  <span className="truncate">Friends</span>
                </span>
                {pendingFriendRequestCount > 0 && (
                  <span
                    dir="ltr"
                    title={`${pendingFriendRequestCount} pending friend request${pendingFriendRequestCount === 1 ? '' : 's'}`}
                    aria-label={`${pendingFriendRequestCount} pending friend requests`}
                    className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[#F23F43] px-1 font-mono text-[10.5px] font-extrabold leading-none text-white tabular-nums"
                  >
                    {pendingFriendRequestCount > 9 ? '9+' : pendingFriendRequestCount}
                  </span>
                )}
              </button>

              {onSelectQuests && (
                <button
                  type="button"
                  onClick={onSelectQuests}
                  aria-current={destination.kind === 'quests' ? 'page' : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-[6px] text-left text-[13px] font-medium transition-colors ${
                    destination.kind === 'quests'
                      ? 'bg-[#4B55F6]/15 font-semibold text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                      : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Trophy
                      className={`h-4 w-4 shrink-0 stroke-[1.75] ${
                        destination.kind === 'quests'
                          ? 'text-[#D97706] dark:text-[#FDE047]'
                          : 'text-[#D97706]/85 dark:text-[#FDE047]/85'
                      }`}
                    />
                    <span className="truncate">Quests</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {questsClaimableCount > 0 ? (
                      <span className="rounded-full bg-[#48E58B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#11131C] tabular-nums">
                        {questsClaimableCount}
                      </span>
                    ) : vcoinBalance > 0 ? (
                      <span
                        title={`${vcoinBalance.toLocaleString()} Vcoin`}
                        className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#92400E] tabular-nums dark:text-[#FDE047]"
                      >
                        <VcoinLogoIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{vcoinBalance.toLocaleString()}</span>
                      </span>
                    ) : null}
                  </span>
                </button>
              )}

              {onSelectShop && (
                <button
                  type="button"
                  onClick={onSelectShop}
                  aria-current={destination.kind === 'shop' ? 'page' : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-[6px] text-left text-[13px] font-medium transition-colors ${
                    destination.kind === 'shop'
                      ? 'bg-[#4B55F6]/15 font-semibold text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                      : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ShoppingBag
                      className={`h-4 w-4 shrink-0 stroke-[1.75] ${
                        destination.kind === 'shop'
                          ? 'text-[#EA580C] dark:text-[#FF9F68]'
                          : 'text-[#EA580C]/85 dark:text-[#FF9F68]/85'
                      }`}
                    />
                    <span className="truncate">Shop</span>
                  </span>
                  {ownedDecorationsCount > 0 ? (
                    <span className="font-mono text-[10.5px] font-medium text-[#6B7280] tabular-nums dark:text-[#80848E]">
                      {ownedDecorationsCount}
                    </span>
                  ) : null}
                </button>
              )}

              {onSelectVoskPlus && (
                <button
                  type="button"
                  onClick={onSelectVoskPlus}
                  aria-current={
                    destination.kind === 'voskplus' ? 'page' : undefined
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2 py-[6px] text-left text-[13px] font-medium transition-colors ${
                    destination.kind === 'voskplus'
                      ? 'bg-gradient-to-r from-[#5B3DF5] via-[#7C3AED] to-[#A855F7] text-white'
                      : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <VoskPlusIcon
                      className={`h-4 w-4 shrink-0 ${
                        destination.kind === 'voskplus'
                          ? 'text-[#FDE047]'
                          : 'text-[#7C3AED] dark:text-[#C084FC]'
                      }`}
                    />
                    <span className="truncate">Vosk+</span>
                  </span>
                  {activeVoskPlusTier ? (
                    <span
                      className={`font-mono text-[10px] font-bold tracking-wider uppercase ${
                        destination.kind === 'voskplus'
                          ? 'text-[#FEF08A]'
                          : 'text-[#7C3AED] dark:text-[#C084FC]'
                      }`}
                    >
                      {activeVoskPlusTier === 'plus' ? 'PLUS' : 'BASIC'}
                    </span>
                  ) : null}
                </button>
              )}

              {pendingGiftCount > 0 && onOpenGifts && (
                <button
                  type="button"
                  onClick={onOpenGifts}
                  className="flex w-full items-center justify-between gap-2 rounded-[6px] border border-[#11131C]/20 bg-gradient-to-r from-[#FEF08A] to-[#FDE047] px-2 py-[6px] text-left text-[13px] font-semibold text-[#11131C]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Gift className="h-4 w-4 shrink-0 text-[#B45309]" />
                    <span className="truncate">Gift Box</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[#48E58B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#11131C] tabular-nums">
                    {pendingGiftCount} New
                  </span>
                </button>
              )}
            </div>

            <section aria-labelledby="dm-heading">
              <div className="mb-1 flex items-center justify-between px-1">
                <h3
                  id="dm-heading"
                  className="text-[10.5px] font-semibold tracking-[0.03em] text-[#4E5569] uppercase dark:text-[#949BA4]"
                >
                  Direct Messages
                </h3>
                <button
                  type="button"
                  onClick={onOpenQuickSearch}
                  aria-label="Start direct message"
                  className="flex h-5 w-5 items-center justify-center rounded text-[#4E5569] hover:text-[#11131C] dark:text-[#949BA4] dark:hover:text-[#F2F3F5]"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2]" />
                </button>
              </div>

              {dmPeers.length === 0 ? (
                <p className="px-2 py-2.5 text-xs font-normal text-[#4B5270] dark:text-[#80848E]">
                  No conversations yet. Search for a member or add a friend.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {dmPeers.map((peer) => {
                    const isActive =
                      destination.kind === 'dm' && destination.peerUid === peer.uid;
                    const unreadCount = isActive ? 0 : unreadByDm[peer.uid] ?? 0;
                    return (
                      <li
                        key={peer.uid}
                        onContextMenu={(e) => {
                          if (!onContextMenuMember) return;
                          e.preventDefault();
                          e.stopPropagation();
                          onContextMenuMember(peer, e);
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectDm(peer.uid)}
                          className={`flex w-full items-center gap-2 rounded-[6px] px-2 py-[5px] text-left transition-colors ${
                            isActive
                              ? 'bg-[#4B55F6]/15 text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                              : unreadCount > 0
                              ? 'bg-[#FFE4E8]/45 text-[#11131C] hover:bg-[#FFE4E8] dark:bg-[#F43F5E]/10 dark:text-[#F2F3F5] dark:hover:bg-[#F43F5E]/20'
                              : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                          }`}
                        >
                          <DecoratedAvatar
                            src={peer.avatar}
                            alt={peer.displayName}
                            decorationId={peer.avatarDecoration}
                            sizeClass="h-6 w-6"
                            imgClassName="border border-[#11131C]/20 dark:border-black/40"
                            statusDotClass={STATUS_DOT[peer.status]}
                            isTyping={Boolean(typingUids[peer.uid])}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1 [&_svg]:h-3.5 [&_svg]:w-3.5">
                              <span className={`truncate text-[13px] leading-[17px] ${isActive || unreadCount > 0 ? 'font-medium' : 'font-normal'}`}>
                                {peer.displayName}
                              </span>
                              <HubRoleBadge role={peer.hubRole} isOwner={peer.isOwner} size="xs" />
                              <VoskPlusBadge tier={peer.voskPlusTier} size="xs" />
                            </span>
                            {peer.gameActivity ? (
                              <span className="flex min-w-0 items-center gap-1 text-[10.5px] font-medium text-[#15803D] dark:text-[#48E58B]">
                                <Gamepad2 className="h-3 w-3 shrink-0" />
                                <span className="truncate">Playing {peer.gameActivity.name}</span>
                              </span>
                            ) : peer.listeningActivity?.isPlaying && peer.listeningActivity.title ? (
                              <span
                                title={
                                  peer.listeningActivity.artist
                                    ? `Listening to ${peer.listeningActivity.title} — ${peer.listeningActivity.artist}`
                                    : `Listening to ${peer.listeningActivity.title}`
                                }
                                className="flex min-w-0 items-center gap-1 text-[10.5px] font-medium text-[#15803D] dark:text-[#48E58B]"
                              >
                                <Music className="h-3 w-3 shrink-0" />
                                <span dir="auto" className="truncate">
                                  Listening to {peer.listeningActivity.title}
                                </span>
                              </span>
                            ) : (
                              peer.customStatus && (
                                <span className="block truncate text-[10.5px] font-normal text-[#6B7280] dark:text-[#80848E]">
                                  {peer.customStatus}
                                </span>
                              )
                            )}
                          </span>
                          {peer.gameActivity && (
                            <GameCoverThumb
                              activity={peer.gameActivity}
                              className="h-7 w-7 shrink-0 rounded-md border border-[#11131C]/30 dark:border-[#353D5E]"
                              iconClassName="h-3.5 w-3.5"
                            />
                          )}
                          {unreadCount > 0 && (
                            <span className="shrink-0 rounded-full bg-[#F43F5E] px-1.5 py-[1px] font-mono text-[10px] font-bold text-white tabular-nums">
                              {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        ) : server && isLoading ? (
          <div
            className="space-y-6 px-1 pt-1"
            aria-busy="true"
            aria-label="Loading channels"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="vosk-skeleton-pulse h-2.5 w-24 rounded-full bg-[#BFC7F5] dark:bg-[#2A314C]" />
                <div className="vosk-skeleton-pulse h-3.5 w-3.5 rounded bg-[#C8CEFA]/80 dark:bg-[#232940]" />
              </div>
              <div className="space-y-2">
                {['w-28', 'w-20', 'w-24'].map((wClass, idx) => (
                  <div
                    key={`sk-tc-${idx}`}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2"
                  >
                    <div className="vosk-skeleton-pulse h-4 w-4 shrink-0 rounded bg-[#BFC7F5] dark:bg-[#272D45]" />
                    <div
                      className={`vosk-skeleton-pulse h-3 ${wClass} rounded-full bg-[#C8CEFA]/90 dark:bg-[#252B43]`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="vosk-skeleton-pulse h-2.5 w-28 rounded-full bg-[#BFC7F5] dark:bg-[#2A314C]" />
                <div className="vosk-skeleton-pulse h-3.5 w-3.5 rounded bg-[#C8CEFA]/80 dark:bg-[#232940]" />
              </div>
              <div className="space-y-2">
                {['w-24', 'w-32'].map((wClass, idx) => (
                  <div
                    key={`sk-vc-${idx}`}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2"
                  >
                    <div className="vosk-skeleton-pulse h-4 w-4 shrink-0 rounded bg-[#BFC7F5] dark:bg-[#272D45]" />
                    <div
                      className={`vosk-skeleton-pulse h-3 ${wClass} rounded-full bg-[#C8CEFA]/90 dark:bg-[#252B43]`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          server && (() => {
            const catIds = new Set((server.categories ?? []).map((c) => c.id));
            const orderedSections = resolveOrderedSections(server);

            const renderTextChannelRow = (tc: TextChannel) => {
              const isViewed =
                destination.kind === 'text' &&
                destination.serverId === server.id &&
                destination.channelId === tc.id;
              const chKey = `${server.id}::${tc.id}`;
              const unreadCount = isViewed ? 0 : unreadByChannel[chKey] ?? 0;
              const mentionCount = isViewed ? 0 : mentionUnreadByChannel[chKey] ?? 0;
              const isWriteRestricted =
                isChannelRoleRestricted(tc.allowedWriteRoles) ||
                isChannelPermissionRestricted(tc);
              const writeSummary = isWriteRestricted
                ? isChannelRoleRestricted(tc.allowedWriteRoles)
                  ? formatAllowedRolesSummary(tc.allowedWriteRoles)
                  : 'restricted roles'
                : '';
              const isBeingDragged =
                dragItem?.kind === 'text' && dragItem.channelId === tc.id;
              const dropPos =
                dropTarget?.kind === 'channel' &&
                dropTarget.channelKind === 'text' &&
                dropTarget.channelId === tc.id
                  ? dropTarget.position
                  : null;

              return (
                <div
                  key={tc.id}
                  draggable={canDragReorder}
                  onDragStart={(e) => {
                    if (!canDragReorder) return;
                    e.stopPropagation();
                    const item: SidebarDragItem = {
                      kind: 'text',
                      channelId: tc.id,
                    };
                    dragItemRef.current = item;
                    setDragItem(item);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', `text:${tc.id}`);
                  }}
                  onDragEnd={clearDragState}
                  onDragOver={(e) => {
                    const activeDrag = dragItemRef.current;
                    if (!activeDrag || activeDrag.kind !== 'text') return;
                    if (
                      !canDropChannelOnChannel(
                        server,
                        'text',
                        activeDrag.channelId,
                        'text',
                        tc.id
                      )
                    ) {
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'move';
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pos: 'before' | 'after' =
                      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                    setDropTarget((prev) =>
                      prev?.kind === 'channel' &&
                      prev.channelKind === 'text' &&
                      prev.channelId === tc.id &&
                      prev.position === pos
                        ? prev
                        : {
                            kind: 'channel',
                            channelKind: 'text',
                            channelId: tc.id,
                            position: pos,
                          }
                    );
                  }}
                  onDrop={(e) => {
                    const activeDrag = dragItemRef.current;
                    if (!activeDrag || activeDrag.kind !== 'text') return;
                    if (
                      !canDropChannelOnChannel(
                        server,
                        'text',
                        activeDrag.channelId,
                        'text',
                        tc.id
                      )
                    ) {
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pos: 'before' | 'after' =
                      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                    const nextSrv = moveTextChannel(
                      server,
                      activeDrag.channelId,
                      { kind: 'text', channelId: tc.id, position: pos }
                    );
                    clearDragState();
                    if (nextSrv !== server) {
                      onUpdateServerLayout?.(nextSrv);
                    }
                  }}
                  className={`group relative flex w-full items-center rounded-[6px] transition-colors ${
                    canDragReorder ? 'select-none' : ''
                  } ${isBeingDragged ? 'opacity-45' : ''} ${
                    isViewed
                      ? 'bg-[#4B55F6]/15 font-medium text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                      : unreadCount > 0
                      ? 'font-semibold text-[#11131C] hover:bg-[#BFC7FF]/45 dark:text-[#F2F3F5] dark:hover:bg-white/[0.06]'
                      : 'font-medium text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                  }`}
                >
                  {dropPos === 'before' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-0.5 left-1 right-1 z-20 h-0.5 rounded-full bg-[#48E58B] shadow-[0_0_6px_#48E58B]"
                    />
                  )}
                  {dropPos === 'after' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-0.5 left-1 right-1 z-20 h-0.5 rounded-full bg-[#48E58B] shadow-[0_0_6px_#48E58B]"
                    />
                  )}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectTextChannel(server.id, tc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectTextChannel(server.id, tc.id);
                      }
                    }}
                    className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 px-2 py-[5px] text-left text-[13px] leading-[18px] ${
                      canDragReorder
                        ? 'cursor-grab active:cursor-grabbing'
                        : 'cursor-pointer'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        title={
                          isWriteRestricted
                            ? `Only ${writeSummary} can send messages`
                            : undefined
                        }
                        className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center"
                      >
                        <Hash
                          className={`h-[16px] w-[16px] stroke-[1.85] ${
                            isViewed
                              ? 'text-[#11131C] dark:text-[#DBDEE1]'
                              : unreadCount > 0
                              ? 'text-[#F43F5E]'
                              : 'text-[#6B7280] dark:text-[#80848E]'
                          }`}
                        />
                        {isWriteRestricted && (
                          <Lock
                            className={`absolute -right-[2px] -top-[1px] h-[9px] w-[9px] stroke-[2.5] ${
                              isViewed
                                ? 'text-[#11131C] dark:text-[#DBDEE1]'
                                : 'text-[#6B7280] dark:text-[#80848E]'
                            }`}
                          />
                        )}
                      </span>
                      <span className="truncate tracking-[-0.005em]">
                        <TwemojiText
                          text={tc.name}
                          linkify={false}
                          emojiClassName="inline-block h-[15px] w-[15px] align-[-2.5px] mr-0.5"
                          customEmojiClassName="inline-block h-[15px] w-[15px] align-[-2.5px] mr-0.5"
                        />
                      </span>
                    </span>
                    {unreadCount > 0 && (
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-[1px] font-mono text-[10px] font-bold tabular-nums ${
                          mentionCount > 0
                            ? 'bg-[#FDE047] text-[#11131C]'
                            : 'bg-[#F43F5E] text-white'
                        }`}
                      >
                        {mentionCount > 0 ? '@' : ''}
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </div>
                  {canManageServer && onEditChannel && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditChannel(server.id, tc.id, 'text');
                      }}
                      aria-label={`Edit #${tc.name}`}
                      title={`Edit #${tc.name}`}
                      className={`mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded transition-opacity focus-visible:pointer-events-auto focus-visible:opacity-100 ${
                        isViewed
                          ? 'text-[#4E5569] opacity-85 hover:text-[#11131C] dark:text-[#B5BAC1] dark:hover:text-white'
                          : 'pointer-events-none text-[#4E5569] opacity-0 hover:text-[#11131C] group-hover:pointer-events-auto group-hover:opacity-100 dark:text-[#949BA4] dark:hover:text-white'
                      }`}
                    >
                      <Settings className="h-[13.5px] w-[13.5px] stroke-[1.85]" />
                    </button>
                  )}
                </div>
              );
            };

            const renderVoiceChannelRow = (vc: VoiceChannel) => {
              const isViewed =
                destination.kind === 'voice' &&
                destination.serverId === server.id &&
                destination.channelId === vc.id;
              const isConnectedVoice =
                selfMember.activeVoiceServerId === server.id &&
                selfMember.activeVoiceChannelId === vc.id;
              const isActiveVoiceHighlight = isViewed || isConnectedVoice;
              const isChill =
                server.id === DEFAULT_COMMUNITY_SERVER.id &&
                isChillingChannel(vc);
              const isSpeakRestricted =
                !isChill &&
                (isChannelRoleRestricted(vc.allowedSpeakRoles) ||
                  isChannelPermissionRestricted(vc));
              const speakSummary = isSpeakRestricted
                ? isChannelRoleRestricted(vc.allowedSpeakRoles)
                  ? formatAllowedRolesSummary(vc.allowedSpeakRoles)
                  : 'restricted roles'
                : '';
              const humanMembers = members
                .filter(
                  (m) =>
                    m.activeVoiceServerId === server.id &&
                    m.activeVoiceChannelId === vc.id &&
                    !m.isBot
                )
                .slice()
                .sort((a, b) => {
                  const aName = (a.displayName || a.username || a.uid)
                    .trim()
                    .toLowerCase();
                  const bName = (b.displayName || b.username || b.uid)
                    .trim()
                    .toLowerCase();
                  return (
                    aName.localeCompare(bName, 'en', { sensitivity: 'base' }) ||
                    a.uid.localeCompare(b.uid)
                  );
                });
              const summonedKind = !isChill
                ? summonedBotByVoiceKey[`${server.id}::${vc.id}`]
                : undefined;
              const botMember = isChill
                ? createMusicBotPresence(server.id, vc)
                : summonedKind === 'lofi'
                ? createLofiBotPresence(server.id, vc.id)
                : summonedKind === 'hiphop'
                ? createHipHopBotPresence(server.id, vc.id)
                : summonedKind === 'rock'
                ? createRockBotPresence(server.id, vc.id)
                : summonedKind === 'pop'
                ? createPopBotPresence(server.id, vc.id)
                : summonedKind === 'metal'
                ? createMetalBotPresence(server.id, vc.id)
                : null;
              const connectedMembers = botMember
                ? [botMember, ...humanMembers]
                : humanMembers;
              const isBeingDragged =
                dragItem?.kind === 'voice' && dragItem.channelId === vc.id;
              const isVoiceMemberDropHere =
                dropTarget?.kind === 'voice-member-into' &&
                dropTarget.channelId === vc.id;
              const dropPos =
                dropTarget?.kind === 'channel' &&
                dropTarget.channelKind === 'voice' &&
                dropTarget.channelId === vc.id
                  ? dropTarget.position
                  : null;

              return (
                <div
                  key={vc.id}
                  draggable={canDragReorder}
                  onDragStart={(e) => {
                    if (!canDragReorder) return;
                    if (dragItemRef.current?.kind === 'voice-member') return;
                    e.stopPropagation();
                    const item: SidebarDragItem = {
                      kind: 'voice',
                      channelId: vc.id,
                    };
                    dragItemRef.current = item;
                    setDragItem(item);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', `voice:${vc.id}`);
                  }}
                  onDragEnd={clearDragState}
                  onDragOver={(e) => {
                    const activeDrag = dragItemRef.current;
                    if (!activeDrag) return;
                    if (activeDrag.kind === 'voice-member') {
                      if (!canMoveVoiceMembers || !onMoveVoiceMember) return;
                      if (activeDrag.fromChannelId === vc.id) return;
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      setDropTarget((prev) =>
                        prev?.kind === 'voice-member-into' &&
                        prev.channelId === vc.id
                          ? prev
                          : { kind: 'voice-member-into', channelId: vc.id }
                      );
                      return;
                    }
                    if (activeDrag.kind !== 'voice') return;
                    if (
                      !canDropChannelOnChannel(
                        server,
                        'voice',
                        activeDrag.channelId,
                        'voice',
                        vc.id
                      )
                    ) {
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'move';
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pos: 'before' | 'after' =
                      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                    setDropTarget((prev) =>
                      prev?.kind === 'channel' &&
                      prev.channelKind === 'voice' &&
                      prev.channelId === vc.id &&
                      prev.position === pos
                        ? prev
                        : {
                            kind: 'channel',
                            channelKind: 'voice',
                            channelId: vc.id,
                            position: pos,
                          }
                    );
                  }}
                  onDragLeave={(e) => {
                    const related = e.relatedTarget as Node | null;
                    if (related && e.currentTarget.contains(related)) return;
                    setDropTarget((prev) =>
                      prev?.kind === 'voice-member-into' &&
                      prev.channelId === vc.id
                        ? null
                        : prev
                    );
                  }}
                  onDrop={(e) => {
                    const activeDrag = dragItemRef.current;
                    if (!activeDrag) return;
                    if (activeDrag.kind === 'voice-member') {
                      if (!canMoveVoiceMembers || !onMoveVoiceMember) return;
                      if (activeDrag.fromChannelId === vc.id) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const movedMember = activeDrag.member;
                      clearDragState();
                      onMoveVoiceMember(movedMember, server.id, vc.id);
                      return;
                    }
                    if (activeDrag.kind !== 'voice') return;
                    if (
                      !canDropChannelOnChannel(
                        server,
                        'voice',
                        activeDrag.channelId,
                        'voice',
                        vc.id
                      )
                    ) {
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pos: 'before' | 'after' =
                      e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                    const nextSrv = moveVoiceChannel(
                      server,
                      activeDrag.channelId,
                      { kind: 'voice', channelId: vc.id, position: pos }
                    );
                    clearDragState();
                    if (nextSrv !== server) {
                      onUpdateServerLayout?.(nextSrv);
                    }
                  }}
                  className={`relative space-y-0.5 ${
                    canDragReorder ? 'select-none' : ''
                  } ${isBeingDragged ? 'opacity-45' : ''}`}
                >
                  {dropPos === 'before' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-0.5 left-1 right-1 z-20 h-0.5 rounded-full bg-[#48E58B] shadow-[0_0_6px_#48E58B]"
                    />
                  )}
                  {dropPos === 'after' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-0.5 left-1 right-1 z-20 h-0.5 rounded-full bg-[#48E58B] shadow-[0_0_6px_#48E58B]"
                    />
                  )}
                  <div
                    className={`group flex w-full items-center rounded-[6px] font-medium transition-colors ${
                      isVoiceMemberDropHere
                        ? 'border border-dashed border-[#48E58B] bg-[#48E58B]/20 text-[#11131C] dark:text-[#F2F3F5]'
                        : isConnectedVoice
                        ? 'bg-[#4B55F6]/18 text-[#11131C] dark:bg-[#4B55F6]/25 dark:text-[#F2F3F5]'
                        : isActiveVoiceHighlight
                        ? 'bg-[#4B55F6]/15 text-[#11131C] dark:bg-white/[0.11] dark:text-[#F2F3F5]'
                        : 'text-[#4E5569] hover:bg-[#BFC7FF]/45 hover:text-[#11131C] dark:text-[#949BA4] dark:hover:bg-white/[0.06] dark:hover:text-[#DBDEE1]'
                    }`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onJoinVoiceChannel(server.id, vc.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onJoinVoiceChannel(server.id, vc.id);
                        }
                      }}
                      className={`flex min-w-0 flex-1 items-center justify-between gap-1.5 px-2 py-[5px] text-left text-[13px] leading-[18px] ${
                        canDragReorder
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'cursor-pointer'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          title={
                            isSpeakRestricted
                              ? `Only ${speakSummary} can speak`
                              : undefined
                          }
                          className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center"
                        >
                          {isChill ? (
                            <Headphones
                              className={`h-[16px] w-[16px] stroke-[1.8] ${
                                isActiveVoiceHighlight
                                  ? 'text-[#22C55E] dark:text-[#48E58B]'
                                  : 'text-[#4B55F6] dark:text-[#48E58B]'
                              }`}
                            />
                          ) : (
                            <Volume2
                              className={`h-[16px] w-[16px] stroke-[1.8] ${
                                isActiveVoiceHighlight
                                  ? 'text-[#22C55E] dark:text-[#48E58B]'
                                  : 'text-[#6B7280] dark:text-[#80848E]'
                              }`}
                            />
                          )}
                          {isSpeakRestricted && (
                            <Lock
                              className={`absolute -right-[2px] -top-[1px] h-[9px] w-[9px] stroke-[2.5] ${
                                isActiveVoiceHighlight
                                  ? 'text-[#22C55E] dark:text-[#48E58B]'
                                  : 'text-[#6B7280] dark:text-[#80848E]'
                              }`}
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate tracking-[-0.005em]">
                            <TwemojiText
                              text={vc.name}
                              linkify={false}
                              emojiClassName="inline-block h-[15px] w-[15px] align-[-2.5px] mr-0.5"
                              customEmojiClassName="inline-block h-[15px] w-[15px] align-[-2.5px] mr-0.5"
                            />
                          </span>
                          {(() => {
                            void communityTick;
                            const st = server
                              ? getVoiceChannelStatus(server.name, vc.name)
                              : null;
                            const humanCount = connectedMembers.filter((m) => !m.isBot).length;
                            if (!st && humanCount === 0) return null;
                            if (!st) {
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (server) {
                                      setVoiceStatusTarget({
                                        serverName: server.name,
                                        channelName: vc.name,
                                      });
                                    }
                                  }}
                                  className="mt-[1px] flex max-w-full cursor-pointer items-center gap-1 text-[10.5px] font-medium leading-tight text-[#6B7280] transition hover:text-[#11131C] dark:text-[#949BA4] dark:hover:text-[#F2F3F5]"
                                >
                                  <span className="truncate">Set a channel status</span>
                                  <Pencil className="h-[10px] w-[10px] shrink-0 opacity-80" />
                                </button>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (server) {
                                    setVoiceStatusTarget({
                                      serverName: server.name,
                                      channelName: vc.name,
                                    });
                                  }
                                }}
                                title="Edit channel status"
                                className={`group/st mt-[1px] flex min-w-0 max-w-full cursor-pointer items-center gap-1 text-[10.5px] font-medium leading-tight ${
                                  isActiveVoiceHighlight
                                    ? 'text-[#16A34A] dark:text-[#48E58B]'
                                    : 'text-[#4B55F6] dark:text-[#8B95FF]'
                                }`}
                              >
                                {st.emoji && (
                                  <TwemojiIcon
                                    emoji={st.emoji}
                                    className="h-[13px] w-[13px] shrink-0"
                                  />
                                )}
                                <span className="min-w-0 truncate" dir="auto">
                                  <TwemojiText
                                    text={st.text}
                                    linkify={false}
                                    emojiClassName="inline-block h-[12px] w-[12px] align-[-2px] mx-[0.5px]"
                                    customEmojiClassName="inline-block h-[14px] w-[14px] align-[-2.5px] mx-[0.5px]"
                                  />
                                </span>
                                <Pencil className="h-[9.5px] w-[9.5px] shrink-0 opacity-60 transition group-hover/st:opacity-100" />
                              </button>
                            );
                          })()}
                        </span>
                      </span>
                      {isVoiceMemberDropHere ? (
                        <span className="shrink-0 rounded bg-[#48E58B] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#11131C]">
                          Move here
                        </span>
                      ) : (
                        (() => {
                          const humanCount = connectedMembers.filter((m) => !m.isBot).length;
                          if (humanCount > 0 && server) {
                            const timerKey = `${server.id}:${vc.id}`;
                            const startedAt = vcStartMapRef.current?.[timerKey] ?? vcClockNow;
                            return (
                              <span
                                title={`${humanCount} in voice`}
                                className="shrink-0 font-mono text-[11px] font-semibold text-[#16A34A] tabular-nums dark:text-[#48E58B]"
                              >
                                {formatVcElapsed(startedAt)}
                              </span>
                            );
                          }
                          if (connectedMembers.length > 0) {
                            return (
                              <span
                                className={`shrink-0 font-mono text-[11px] font-medium tabular-nums ${
                                  isActiveVoiceHighlight
                                    ? isChill
                                      ? 'text-[#16A34A] dark:text-[#48E58B]'
                                      : 'text-[#4E5569] dark:text-[#B5BAC1]'
                                    : 'text-[#6B7280] dark:text-[#80848E]'
                                }`}
                              >
                                {connectedMembers.length}
                              </span>
                            );
                          }
                          return null;
                        })()
                      )}
                    </div>
                    {canManageServer && onEditChannel && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditChannel(server.id, vc.id, 'voice');
                        }}
                        aria-label={`Edit ${vc.name}`}
                        title={`Edit ${vc.name}`}
                        className={`mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded transition-opacity focus-visible:pointer-events-auto focus-visible:opacity-100 ${
                          isActiveVoiceHighlight
                            ? 'text-[#4E5569] opacity-85 hover:text-[#11131C] dark:text-[#B5BAC1] dark:hover:text-white'
                            : 'pointer-events-none text-[#4E5569] opacity-0 hover:text-[#11131C] group-hover:pointer-events-auto group-hover:opacity-100 dark:text-[#949BA4] dark:hover:text-white'
                        }`}
                      >
                        <Settings className="h-[13.5px] w-[13.5px] stroke-[1.85]" />
                      </button>
                    )}
                  </div>

                  <AnimatedVoiceMemberList
                    key={`${server.id}::${vc.id}`}
                    members={connectedMembers}
                    renderRow={(member, phase) => {
                      const isExiting = phase === 'exiting';
                      const isSelf = member.uid === selfMember.uid;
                      const canSpeakHere =
                        isConnectedVoice &&
                        !member.isBot &&
                        !isChill &&
                        canUserSpeakInVoiceChannel(
                          server,
                          vc,
                          member.uid,
                          Boolean(member.isOwner) ||
                            isHubPrivilegedRole(member.hubRole)
                        );
                      const isSoundboardActive =
                        !isExiting &&
                        !member.isBot &&
                        Boolean(soundboardActiveByUid[member.uid]);
                      const isSpeaking =
                        !isExiting &&
                        ((canSpeakHere &&
                          !member.isMuted &&
                          !member.isDeafened &&
                          (isSelf
                            ? selfSpeaking
                            : Boolean(speakingUids[member.uid]))) ||
                          isSoundboardActive);
                      const isLiveSharing =
                        !member.isBot &&
                        Boolean(
                          member.isSharingScreen ||
                            (member.uid === selfMember.uid &&
                              selfMember.isSharingScreen)
                        );
                      const srvVoiceMod = server.voiceModerations?.[member.uid];
                      const isSrvMuted = Boolean(
                        srvVoiceMod?.muted || srvVoiceMod?.deafened
                      );
                      const isSrvDeafened = Boolean(srvVoiceMod?.deafened);
                      const showMutedIcon =
                        !member.isBot &&
                        (member.isMuted ||
                          isChill ||
                          member.isDeafened ||
                          isSrvMuted ||
                          isSrvDeafened);
                      const showDeafenedIcon =
                        !member.isBot &&
                        (member.isDeafened || isSrvDeafened);
                      const hasVoiceIcons = showMutedIcon || showDeafenedIcon;
                      const activeGameActivity = !member.isBot
                        ? member.gameActivity ??
                          (isSelf ? selfMember.gameActivity : null)
                        : null;
                      const canDragThisMember = Boolean(
                        !isExiting &&
                          canMoveVoiceMembers &&
                          onMoveVoiceMember &&
                          !member.isBot
                      );
                      const isMemberBeingDragged =
                        !isExiting &&
                        dragItem?.kind === 'voice-member' &&
                        dragItem.member.uid === member.uid;
                      return (
                        <li
                          key={member.uid}
                          aria-hidden={isExiting || undefined}
                          className={`vosk-voice-row ${
                            phase === 'entering'
                              ? 'is-entering'
                              : isExiting
                              ? 'is-exiting'
                              : ''
                          }`}
                        >
                          <div className="vosk-voice-row-inner -mx-1 px-1 py-[1px]">
                            <div
                              role="button"
                              tabIndex={isExiting ? -1 : 0}
                              draggable={canDragThisMember}
                              onDragStart={(e) => {
                                if (!canDragThisMember) return;
                                e.stopPropagation();
                                const item: SidebarDragItem = {
                                  kind: 'voice-member',
                                  member,
                                  fromChannelId: vc.id,
                                };
                                dragItemRef.current = item;
                                setDragItem(item);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData(
                                  'text/plain',
                                  `voice-member:${member.uid}`
                                );
                              }}
                              onDragEnd={clearDragState}
                              onClick={(e) => {
                                if (isExiting) return;
                                e.stopPropagation();
                                onInspectMember?.(member);
                              }}
                              onKeyDown={(e) => {
                                if (isExiting) return;
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onInspectMember?.(member);
                                }
                              }}
                              onContextMenu={(e) => {
                                if (isExiting || !onContextMenuMember) return;
                                e.preventDefault();
                                e.stopPropagation();
                                onContextMenuMember(member, e);
                              }}
                              title={
                                canDragThisMember
                                  ? `Drag to move ${member.displayName} to another voice channel · Click for profile`
                                  : `Click to view ${member.displayName}'s profile`
                              }
                              className={`group/member flex items-center justify-between gap-1.5 rounded-[5px] px-1.5 py-[3px] text-[12.5px] transition-colors ${
                                canDragThisMember
                                  ? 'cursor-grab select-none active:cursor-grabbing'
                                  : 'cursor-pointer'
                              } ${
                                isMemberBeingDragged
                                  ? 'scale-[0.98] opacity-45 ring-1 ring-dashed ring-[#4B55F6]'
                                  : isSpeaking
                                  ? 'bg-[#22C55E]/15 ring-1 ring-[#22C55E]/70 dark:bg-[#22C55E]/15 dark:ring-[#48E58B]/70'
                                  : 'hover:bg-[#BFC7FF]/45 dark:hover:bg-white/[0.06]'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                <DecoratedAvatar
                                    src={member.avatar}
                                    alt={member.displayName}
                                    decorationId={
                                      member.isBot
                                        ? null
                                        : member.avatarDecoration
                                    }
                                    sizeClass="h-[22px] w-[22px]"
                                    isSpeaking={isSpeaking}
                                    imgClassName={`border ${
                                      member.isBot
                                        ? member.uid === HIPHOP_BOT_UID
                                          ? 'border-[#FF9F68] bg-white ring-1 ring-[#FF9F68]/45 dark:bg-[#242A42]'
                                          : member.uid === ROCK_BOT_UID
                                          ? 'border-[#FB7185] bg-white ring-1 ring-[#FB7185]/45 dark:bg-[#242A42]'
                                          : member.uid === POP_BOT_UID
                                          ? 'border-[#C084FC] bg-white ring-1 ring-[#C084FC]/45 dark:bg-[#242A42]'
                                          : member.uid === METAL_BOT_UID
                                          ? 'border-[#F59E0B] bg-white ring-1 ring-[#F59E0B]/45 dark:bg-[#242A42]'
                                          : 'border-[#48E58B] bg-white ring-1 ring-[#48E58B]/40 dark:bg-[#242A42]'
                                        : isSpeaking
                                        ? 'border-[#22C55E]'
                                        : 'border-[#11131C]/30 dark:border-black/40'
                                    }`}
                                  />
                                <span
                                  className={`truncate font-medium leading-[17px] transition-colors ${
                                    isSpeaking
                                      ? 'text-[#15803D] dark:text-[#48E58B]'
                                      : 'text-[#3B4260] group-hover/member:text-[#11131C] dark:text-[#B5BAC1] dark:group-hover/member:text-[#F2F3F5]'
                                  }`}
                                >
                                  {member.displayName}
                                </span>
                                {member.isBot && (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#4B55F6] px-1 py-[1px] font-mono text-[8.5px] font-bold leading-none text-white">
                                    <Bot className="h-2.5 w-2.5" />
                                    BOT
                                  </span>
                                )}
                                <span className="inline-flex shrink-0 items-center gap-1 empty:hidden [&_svg]:h-[14px] [&_svg]:w-[14px]">
                                  <HubRoleBadge
                                    role={member.hubRole}
                                    isOwner={member.isOwner}
                                    size="xs"
                                  />
                                  {!member.isBot && (
                                    <VoskPlusBadge
                                      tier={member.voskPlusTier}
                                      size="xs"
                                    />
                                  )}
                                </span>
                                {isLiveSharing && (
                                  <span
                                    title={`${member.displayName} is sharing their screen`}
                                    className="inline-flex shrink-0 items-center gap-1 rounded bg-[#F43F5E] px-1.5 py-[2px] font-mono text-[8.5px] font-bold leading-none text-white"
                                  >
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                                    LIVE
                                  </span>
                                )}
                              </div>
                              {(hasVoiceIcons || activeGameActivity) && (
                                <div className="ml-auto flex shrink-0 items-center gap-1">
                                  {hasVoiceIcons && (
                                    <>
                                      {showMutedIcon && (
                                        <span
                                          title={
                                            isSrvMuted
                                              ? isSrvDeafened
                                                ? 'Server muted & deafened'
                                                : 'Server muted'
                                              : isChill && !member.isMuted
                                              ? 'Listen-only channel'
                                              : 'Muted'
                                          }
                                          className="inline-flex shrink-0"
                                        >
                                          <MicOff
                                            className={`h-3.5 w-3.5 ${
                                              isSrvMuted
                                                ? 'text-[#E11D48] dark:text-[#FB7185]'
                                                : 'text-[#80848E] dark:text-[#949BA4]'
                                            }`}
                                          />
                                        </span>
                                      )}
                                      {showDeafenedIcon && (
                                        <span
                                          title={
                                            isSrvDeafened
                                              ? 'Server deafened'
                                              : 'Deafened'
                                          }
                                          className="inline-flex shrink-0"
                                        >
                                          <HeadphoneOff
                                            className={`h-3.5 w-3.5 ${
                                              isSrvDeafened
                                                ? 'text-[#E11D48] dark:text-[#FB7185]'
                                                : 'text-[#80848E] dark:text-[#949BA4]'
                                            }`}
                                          />
                                        </span>
                                      )}
                                    </>
                                  )}
                                  {activeGameActivity && (
                                    <span
                                      title={`Playing ${activeGameActivity.name}`}
                                      className="flex shrink-0 items-center"
                                    >
                                      <GameCoverThumb
                                        activity={activeGameActivity}
                                        className="h-[18px] w-[18px] rounded-[4px] border border-[#11131C]/25 dark:border-white/15"
                                        iconClassName="h-2.5 w-2.5"
                                      />
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    }}
                  />
                </div>
              );
            };

            return orderedSections.map((sectionId) => {
              const isTextBuiltin = sectionId === TEXT_SECTION_ID;
              const isVoiceBuiltin = sectionId === VOICE_SECTION_ID;
              const isChillingBuiltin = sectionId === CHILLING_SECTION_ID;
              const customCat =
                !isTextBuiltin && !isVoiceBuiltin && !isChillingBuiltin
                  ? server.categories?.find((c) => c.id === sectionId)
                  : undefined;

              if (
                !isTextBuiltin &&
                !isVoiceBuiltin &&
                !isChillingBuiltin &&
                !customCat
              ) {
                return null;
              }

              const sectionTitle = isTextBuiltin
                ? 'Text Channels'
                : isVoiceBuiltin
                ? 'Voice Channels'
                : isChillingBuiltin
                ? 'Music'
                : customCat!.name;

              const headingId = isTextBuiltin
                ? 'text-channels-heading'
                : isVoiceBuiltin
                ? 'voice-channels-heading'
                : isChillingBuiltin
                ? 'chilling-channels-heading'
                : undefined;

              const sectionTextChannels = isTextBuiltin
                ? server.textChannels.filter(
                    (tc) => !tc.categoryId || !catIds.has(tc.categoryId)
                  )
                : customCat
                ? server.textChannels.filter((tc) => tc.categoryId === customCat.id)
                : [];

              const sectionVoiceChannels = isVoiceBuiltin
                ? server.voiceChannels.filter(
                    (vc) =>
                      (server.id !== DEFAULT_COMMUNITY_SERVER.id ||
                        !isChillingChannel(vc)) &&
                      (!vc.categoryId || !catIds.has(vc.categoryId))
                  )
                : isChillingBuiltin
                ? server.voiceChannels.filter(
                    (vc) =>
                      isChillingChannel(vc) &&
                      (!vc.categoryId || !catIds.has(vc.categoryId))
                  )
                : customCat
                ? server.voiceChannels.filter(
                    (vc) => vc.categoryId === customCat.id
                  )
                : [];

              const isCollapsed = Boolean(collapsedCategories[sectionId]);
              const isSectionDragged =
                dragItem?.kind === 'section' && dragItem.sectionId === sectionId;
              const sectionDropPos =
                dropTarget?.kind === 'section' && dropTarget.sectionId === sectionId
                  ? dropTarget.position
                  : null;
              const isDropChannelIntoSection =
                dropTarget?.kind === 'section-into' &&
                dropTarget.sectionId === sectionId;

              const handleChannelDropIntoSection = (e: React.DragEvent) => {
                const activeDrag = dragItemRef.current;
                if (
                  !activeDrag ||
                  (activeDrag.kind !== 'text' && activeDrag.kind !== 'voice')
                ) {
                  return;
                }
                if (
                  !canDropChannelOnSection(
                    server,
                    activeDrag.kind,
                    activeDrag.channelId,
                    sectionId
                  )
                ) {
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                const nextSrv =
                  activeDrag.kind === 'text'
                    ? moveTextChannel(server, activeDrag.channelId, {
                        kind: 'section',
                        sectionId,
                      })
                    : moveVoiceChannel(server, activeDrag.channelId, {
                        kind: 'section',
                        sectionId,
                      });
                clearDragState();
                if (nextSrv !== server) {
                  onUpdateServerLayout?.(nextSrv);
                }
              };

              const handleChannelDragOverSection = (e: React.DragEvent) => {
                const activeDrag = dragItemRef.current;
                if (
                  !activeDrag ||
                  (activeDrag.kind !== 'text' && activeDrag.kind !== 'voice')
                ) {
                  return;
                }
                if (
                  !canDropChannelOnSection(
                    server,
                    activeDrag.kind,
                    activeDrag.channelId,
                    sectionId
                  )
                ) {
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'move';
                setDropTarget((prev) =>
                  prev?.kind === 'section-into' && prev.sectionId === sectionId
                    ? prev
                    : { kind: 'section-into', sectionId }
                );
              };

              return (
                <section
                  key={sectionId}
                  aria-labelledby={headingId}
                  aria-label={headingId ? undefined : sectionTitle}
                  onDragOver={(e) => {
                    const activeDrag = dragItemRef.current;
                    if (!activeDrag) return;
                    if (activeDrag.kind === 'section') {
                      if (activeDrag.sectionId === sectionId) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos: 'before' | 'after' =
                        e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                      setDropTarget((prev) =>
                        prev?.kind === 'section' &&
                        prev.sectionId === sectionId &&
                        prev.position === pos
                          ? prev
                          : { kind: 'section', sectionId, position: pos }
                      );
                    } else {
                      handleChannelDragOverSection(e);
                    }
                  }}
                  onDrop={(e) => {
                    const activeDrag = dragItemRef.current;
                    if (!activeDrag) return;
                    if (activeDrag.kind === 'section') {
                      if (activeDrag.sectionId === sectionId) {
                        clearDragState();
                        return;
                      }
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pos: 'before' | 'after' =
                        e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                      const nextSrv = reorderServerSections(
                        server,
                        activeDrag.sectionId,
                        sectionId,
                        pos
                      );
                      clearDragState();
                      if (nextSrv !== server) {
                        onUpdateServerLayout?.(nextSrv);
                      }
                    } else {
                      handleChannelDropIntoSection(e);
                    }
                  }}
                  className={`relative rounded-xl transition-all ${
                    isSectionDragged ? 'opacity-45' : ''
                  } ${
                    isDropChannelIntoSection
                      ? 'bg-[#48E58B]/10 ring-2 ring-[#48E58B] ring-offset-1 ring-offset-transparent'
                      : ''
                  }`}
                >
                  {sectionDropPos === 'before' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2.5 left-0 right-0 z-20 h-1 rounded-full bg-[#4B55F6] shadow-[0_0_8px_#4B55F6] dark:bg-[#48E58B] dark:shadow-[0_0_8px_#48E58B]"
                    />
                  )}
                  {sectionDropPos === 'after' && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-2.5 left-0 right-0 z-20 h-1 rounded-full bg-[#4B55F6] shadow-[0_0_8px_#4B55F6] dark:bg-[#48E58B] dark:shadow-[0_0_8px_#48E58B]"
                    />
                  )}

                  {/* Draggable Category Header */}
                  <div
                    draggable={canDragReorder}
                    onDragStart={(e) => {
                      if (!canDragReorder) return;
                      const item: SidebarDragItem = {
                        kind: 'section',
                        sectionId,
                      };
                      dragItemRef.current = item;
                      setDragItem(item);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `section:${sectionId}`);
                    }}
                    onDragEnd={clearDragState}
                    onClick={() => toggleCategoryCollapse(sectionId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleCategoryCollapse(sectionId);
                      }
                    }}
                    className={`group mb-0.5 flex items-center justify-between rounded-[4px] px-1 py-0.5 transition-colors ${
                      canDragReorder
                        ? 'cursor-grab select-none active:cursor-grabbing'
                        : 'cursor-pointer'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1 text-[10.5px] font-semibold tracking-[0.03em] text-[#4E5569] uppercase group-hover:text-[#11131C] dark:text-[#949BA4] dark:group-hover:text-[#DBDEE1]">
                      {isChillingBuiltin ? (
                        <Music className="h-3 w-3 shrink-0 text-[#4B55F6] dark:text-[#48E58B]" />
                      ) : (
                        <ChevronDown
                          className={`h-3 w-3 shrink-0 stroke-[2] transition-transform duration-200 ease-out ${
                            isCollapsed ? '-rotate-90' : 'rotate-0'
                          }`}
                        />
                      )}
                      <h3 id={headingId} className="truncate">
                        {sectionTitle}
                      </h3>
                      {canDragReorder && (
                        <GripVertical className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-55" />
                      )}
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isChillingBuiltin ? (
                        <span className="rounded bg-[#48E58B]/15 px-1 py-[1px] font-mono text-[8.5px] font-bold text-[#15803D] dark:text-[#48E58B]">
                          24/7
                        </span>
                      ) : (
                        canManageServer &&
                        (isTextBuiltin ? (
                          <button
                            type="button"
                            onClick={() => onCreateChannel('text')}
                            aria-label="Create text channel"
                            className="flex h-5 w-5 items-center justify-center rounded text-[#4E5569] hover:text-[#11131C] dark:text-[#949BA4] dark:hover:text-[#DBDEE1]"
                          >
                            <Plus className="h-3.5 w-3.5 stroke-[2]" />
                          </button>
                        ) : isVoiceBuiltin ? (
                          <button
                            type="button"
                            onClick={() => onCreateChannel('voice')}
                            aria-label="Create voice channel"
                            className="flex h-5 w-5 items-center justify-center rounded text-[#4E5569] hover:text-[#11131C] dark:text-[#949BA4] dark:hover:text-[#DBDEE1]"
                          >
                            <Plus className="h-3.5 w-3.5 stroke-[2]" />
                          </button>
                        ) : (
                          customCat && (
                            <button
                              type="button"
                              onClick={() =>
                                onCreateChannel('choose', customCat.id)
                              }
                              aria-label={`Create channel in ${sectionTitle}`}
                              title={`Create channel in ${sectionTitle}`}
                              className="flex h-5 w-5 items-center justify-center rounded text-[#4E5569] hover:text-[#11131C] dark:text-[#949BA4] dark:hover:text-[#DBDEE1]"
                            >
                              <Plus className="h-3.5 w-3.5 stroke-[2]" />
                            </button>
                          )
                        ))
                      )}
                    </div>
                  </div>

                  {/* Channels inside this Category */}
                  <div
                    aria-hidden={isCollapsed}
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                      isCollapsed
                        ? 'pointer-events-none grid-rows-[0fr] opacity-0'
                        : 'grid-rows-[1fr] opacity-100'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="space-y-[2px]">
                        {sectionTextChannels.length === 0 &&
                        sectionVoiceChannels.length === 0 ? (
                          <p className="px-2 py-1 text-[11px] font-normal text-[#4B5270]/80 dark:text-[#80848E]/80">
                            {customCat ? 'Empty category' : 'No channels'}
                          </p>
                        ) : (
                          <>
                            {sectionTextChannels.map(renderTextChannelRow)}
                            {sectionVoiceChannels.map(renderVoiceChannelRow)}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              );
            });
          })()
        )}
      </div>
      </div>

      {/* Pending Gift Box Banner in Server Mode */}
      {mode === 'server' && pendingGiftCount > 0 && onOpenGifts && (
        <div className="shrink-0 border-t-2 border-[#11131C]/15 px-3 py-2 dark:border-[#323958]">
          <button
            type="button"
            onClick={onOpenGifts}
            className="flex w-full items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-gradient-to-r from-[#FEF08A] to-[#FDE047] px-3 py-2 text-left text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#07090E] dark:shadow-[2px_2px_0px_#06070C]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Gift className="h-4 w-4 shrink-0 text-[#B45309]" />
              <span className="truncate">Gift Box Waiting</span>
            </span>
            <span className="shrink-0 rounded-full border border-[#11131C] bg-[#48E58B] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#11131C]">
              {pendingGiftCount} Open
            </span>
          </button>
        </div>
      )}

      {/* Owner Admin Panel Entry (Pinned just above the User Dock) */}
      {isOwner && onOpenAdminPanel && (
        <div className="shrink-0 px-2 pb-1 pt-1">
          <button
            type="button"
            onClick={onOpenAdminPanel}
            aria-current={destination.kind === 'admin' ? 'page' : undefined}
            className={`flex w-full items-center justify-between gap-2 rounded-[6px] border px-2 py-[5px] text-left text-[12.5px] font-medium transition-colors ${
              destination.kind === 'admin'
                ? 'border-[#4B55F6]/50 bg-[#4B55F6]/20 text-[#11131C] dark:border-[#8B95FF]/40 dark:bg-[#4B55F6]/25 dark:text-white'
                : 'border-[#11131C]/12 bg-white/35 text-[#3B4260] hover:bg-white/60 hover:text-[#11131C] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#B5BAC1] dark:hover:bg-white/[0.08] dark:hover:text-[#F2F3F5]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <ShieldCheck
                className={`h-3.5 w-3.5 shrink-0 ${
                  destination.kind === 'admin'
                    ? 'text-[#4B55F6] dark:text-[#FEF08A]'
                    : 'text-[#4B55F6] dark:text-[#8B95FF]'
                }`}
              />
              <span className="truncate">Admin Panel</span>
            </span>
            <span
              className={`shrink-0 rounded px-1.5 py-[1px] font-mono text-[8.5px] font-bold uppercase ${
                destination.kind === 'admin'
                  ? 'bg-[#4B55F6] text-white dark:bg-white/20 dark:text-[#FEF08A]'
                  : 'bg-[#FDE047] text-[#11131C]'
              }`}
            >
              {selfMember.hubRole === 'manager' ? 'MANAGER' : 'ROOT'}
            </span>
          </button>
        </div>
      )}

      {/* Sleek Floating Discord-style User Dock */}
      <div className="relative shrink-0 px-2 pb-2 pt-1">
        {isProfilePopoverOpen && (
          <UserProfilePopover
            selfMember={selfMember}
            onEditProfile={onOpenSettings}
            onOpenMusic={onSelectMusic}
            onChangeStatus={onChangeStatus}
            onChangeCustomStatus={onChangeCustomStatus}
            onSignOut={onSignOut}
            onClose={() => setIsProfilePopoverOpen(false)}
          />
        )}

        <div className="overflow-hidden rounded-[14px] border border-white/60 bg-white/45 p-1.5 text-[#11131C] shadow-[0_8px_24px_rgba(17,19,28,0.10),inset_0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.18] dark:bg-white/[0.07] dark:text-[#F2F3F5] dark:shadow-[0_10px_28px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.20)]">
          <AnimatedVoiceConnectedBar
            activeVoiceChannelName={activeVoiceChannelName}
            activeVoiceServerName={activeVoiceServerName}
            activeVoiceKey={activeVoiceKey}
            onDisconnectVoice={onDisconnectVoice}
            getVoiceRttMs={getVoiceRttMs}
          />

          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              data-user-dock-trigger="true"
              aria-expanded={isProfilePopoverOpen}
              aria-label="Open profile menu"
              onClick={() => setIsProfilePopoverOpen((v) => !v)}
              title="Profile & Status"
              className="group/dock flex min-w-0 flex-1 items-center gap-2 rounded-[10px] p-1 text-left transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.09]"
            >
              <DecoratedAvatar
                src={selfMember.avatar}
                alt={selfMember.displayName}
                decorationId={selfMember.avatarDecoration}
                sizeClass="h-8 w-8"
                imgClassName="border border-black/10 bg-white dark:border-white/10 dark:bg-[#15171F]"
                statusDotClass={STATUS_DOT[selfMember.status]}
              />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1">
                  <p className="min-w-0 truncate text-[13px] font-semibold leading-[16px] text-[#11131C] dark:text-[#F2F3F5]">
                    {selfMember.displayName}
                  </p>
                  {selfMember.isSharingScreen && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#F43F5E] px-1 py-[1px] font-mono text-[8px] font-bold leading-none text-white">
                      <span className="h-1 w-1 animate-pulse rounded-full bg-white" />
                      LIVE
                    </span>
                  )}
                </div>
                <div className="mt-[1px] flex min-w-0 items-center gap-1">
                  {!selfMember.gameActivity &&
                  selfMember.listeningActivity?.isPlaying &&
                  selfMember.listeningActivity.title ? (
                    <p
                      dir="auto"
                      title={
                        selfMember.listeningActivity.artist
                          ? `Listening to ${selfMember.listeningActivity.title} — ${selfMember.listeningActivity.artist}`
                          : `Listening to ${selfMember.listeningActivity.title}`
                      }
                      className="flex min-w-0 items-center gap-1 text-[11px] font-medium leading-[14px] text-[#15803D] dark:text-[#48E58B]"
                    >
                      <Music className="h-[11px] w-[11px] shrink-0" />
                      <span className="truncate">
                        Listening to {selfMember.listeningActivity.title}
                      </span>
                    </p>
                  ) : (
                    <p className="min-w-0 truncate text-[11px] font-normal leading-[14px] text-[#5C647D] dark:text-[#949BA4]">
                      {selfMember.gameActivity
                        ? `Playing ${selfMember.gameActivity.name}`
                        : selfMember.customStatus || `@${selfMember.username}`}
                    </p>
                  )}
                </div>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={onToggleMute}
                disabled={isInChillingChannel}
                aria-label={
                  isInChillingChannel
                    ? 'Auto-muted in Chilling 24/7'
                    : selfMember.isMuted
                    ? 'Unmute'
                    : 'Mute'
                }
                aria-pressed={selfMember.isMuted || isInChillingChannel}
                title={
                  isInChillingChannel
                    ? 'Auto-muted in Chilling 24/7'
                    : selfMember.isMuted
                    ? 'Unmute'
                    : 'Mute'
                }
                className={`relative flex h-7 w-7 items-center justify-center rounded-[8px] transition-colors ${
                  selfMember.isMuted || isInChillingChannel
                    ? 'bg-[#F43F5E]/15 text-[#E11D48] hover:bg-[#F43F5E]/25 dark:bg-[#F43F5E]/20 dark:text-[#FB7185] dark:hover:bg-[#F43F5E]/30'
                    : 'text-[#4E5569] hover:bg-black/[0.07] hover:text-[#11131C] dark:text-[#B5BAC1] dark:hover:bg-white/[0.1] dark:hover:text-white'
                } ${isInChillingChannel ? 'cursor-not-allowed opacity-90' : ''}`}
              >
                {selfMember.isMuted || isInChillingChannel ? (
                  <MicOff className="h-[16px] w-[16px] stroke-[2]" />
                ) : (
                  <Mic className="h-[16px] w-[16px] stroke-[2]" />
                )}
                {isInChillingChannel && (
                  <Lock className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#11131C] p-0.5 text-[#FEF08A]" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleDeafen}
                aria-label={selfMember.isDeafened ? 'Undeafen' : 'Deafen'}
                aria-pressed={selfMember.isDeafened}
                title={selfMember.isDeafened ? 'Undeafen' : 'Deafen'}
                className={`flex h-7 w-7 items-center justify-center rounded-[8px] transition-colors ${
                  selfMember.isDeafened
                    ? 'bg-[#F43F5E]/15 text-[#E11D48] hover:bg-[#F43F5E]/25 dark:bg-[#F43F5E]/20 dark:text-[#FB7185] dark:hover:bg-[#F43F5E]/30'
                    : 'text-[#4E5569] hover:bg-black/[0.07] hover:text-[#11131C] dark:text-[#B5BAC1] dark:hover:bg-white/[0.1] dark:hover:text-white'
                }`}
              >
                {selfMember.isDeafened ? (
                  <HeadphoneOff className="h-[16px] w-[16px] stroke-[2]" />
                ) : (
                  <Headphones className="h-[16px] w-[16px] stroke-[2]" />
                )}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="User Settings"
                title="User Settings"
                className="group/settings flex h-7 w-7 items-center justify-center rounded-[8px] text-[#4E5569] transition-colors hover:bg-black/[0.07] hover:text-[#11131C] dark:text-[#B5BAC1] dark:hover:bg-white/[0.1] dark:hover:text-white"
              >
                <Settings className="h-[16px] w-[16px] stroke-[2] transition-transform duration-200 group-hover/settings:rotate-45" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {voiceStatusTarget && (
        <VoiceStatusEditorModal
          channelName={voiceStatusTarget.channelName}
          initialEmoji={
            getVoiceChannelStatus(
              voiceStatusTarget.serverName,
              voiceStatusTarget.channelName
            )?.emoji
          }
          initialText={
            getVoiceChannelStatus(
              voiceStatusTarget.serverName,
              voiceStatusTarget.channelName
            )?.text
          }
          onSave={(emoji, text) => {
            setVoiceChannelStatus(
              voiceStatusTarget.serverName,
              voiceStatusTarget.channelName,
              {
                emoji,
                text,
                updatedBy: selfMember.displayName || 'Member',
                updatedAtMs: Date.now(),
              }
            );
          }}
          onClear={() =>
            setVoiceChannelStatus(
              voiceStatusTarget.serverName,
              voiceStatusTarget.channelName,
              null
            )
          }
          onClose={() => setVoiceStatusTarget(null)}
        />
      )}

      {showWorldModal && server && (
        <ServerWorldModal
          server={server}
          selfMember={selfMember}
          isMuted={selfMember.isMuted}
          isDeafened={selfMember.isDeafened}
          onToggleMute={onToggleMute}
          onToggleDeafen={onToggleDeafen}
          selfSpeaking={selfSpeaking}
          onClose={() => setShowWorldModal(false)}
        />
      )}
    </aside>
  );
};

