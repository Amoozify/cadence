// Unified reactive store for Cadence/Voskchat community features:
// Poll votes, Scheduled Messages, Pinned Messages, Voice Channel Statuses,
// Audio Processing Prefs, Community Events, AutoMod Rules, Welcome Bot,
// and Group DM Call Rooms.

const STORAGE_KEY = 'voskchat_community_features_v1';
export const COMMUNITY_STORE_EVENT = 'voskchat:community-features-changed';

export interface ScheduledMessageItem {
  id: string;
  targetType: 'channel' | 'dm';
  serverId?: string;
  channelId?: string;
  peerUid?: string;
  targetLabel: string;
  body: string;
  sendAtMs: number;
  createdAtMs: number;
}

export interface VoiceChannelStatusItem {
  emoji: string;
  text: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface AudioProcessingPrefs {
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
  noiseGateThreshold: number; // 0..100
  peerVolumes: Record<string, number>; // 0..200 (%)
}

export interface CommunityEventItem {
  id: string;
  serverId: string;
  title: string;
  description: string;
  locationType: 'voice' | 'text' | 'external';
  channelId?: string;
  externalUrl?: string;
  startsAtMs: number;
  endsAtMs: number;
  accentColor: string;
  createdByUid: string;
  createdByName: string;
  rsvpUserIds: string[];
  interestedUserIds: string[];
  reminded?: boolean;
  createdAtMs: number;
}

export interface AutoModRuleConfig {
  enabled: boolean;
  blockedWords: string[];
  blockedDomains: string[];
  blockDiscordInvites: boolean;
  maxMentions: number;
  duplicateCooldownSec: number;
  spamBurstLimit: number; // max msgs per 10s
  action: 'block' | 'warn' | 'timeout';
  timeoutSeconds: number;
}

export interface AutoModEventLog {
  id: string;
  serverId: string;
  userId: string;
  userName: string;
  rule: string;
  excerpt: string;
  action: 'block' | 'warn' | 'timeout';
  createdAtMs: number;
}

export interface WelcomeBotConfig {
  enabled: boolean;
  channelId: string;
  title: string;
  message: string;
  accentColor: string;
  tips: string[];
  sendAutoDm: boolean;
  dmMessage: string;
}

export interface GroupCallRoom {
  id: string;
  name: string;
  hostUid: string;
  participantUids: string[];
  mode: 'voice' | 'video';
  createdAtMs: number;
}

interface CommunityState {
  // pollId -> optionId -> userId[]
  pollVotes: Record<string, Record<string, string[]>>;
  scheduledMessages: ScheduledMessageItem[];
  // contextKey (srv:ch or dm:peer) -> messageId[]
  pinnedByContext: Record<string, string[]>;
  // "serverId:channelId" -> status
  voiceStatuses: Record<string, VoiceChannelStatusItem>;
  audioPrefs: AudioProcessingPrefs;
  events: CommunityEventItem[];
  automodByServer: Record<string, AutoModRuleConfig>;
  automodLogs: AutoModEventLog[];
  welcomeByServer: Record<string, WelcomeBotConfig>;
  groupCalls: GroupCallRoom[];
}

export const DEFAULT_AUDIO_PREFS: AudioProcessingPrefs = {
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
  noiseGateThreshold: 18,
  peerVolumes: {},
};

export const DEFAULT_AUTOMOD_CONFIG: AutoModRuleConfig = {
  enabled: true,
  blockedWords: ['scam', 'free nitro', 'phishing'],
  blockedDomains: [],
  blockDiscordInvites: false,
  maxMentions: 5,
  duplicateCooldownSec: 8,
  spamBurstLimit: 6,
  action: 'block',
  timeoutSeconds: 60,
};

export const DEFAULT_WELCOME_CONFIG: WelcomeBotConfig = {
  enabled: true,
  channelId: '',
  title: 'Welcome to the crew!',
  message: 'Grab a seat, introduce yourself in chat, and hop into a voice lounge whenever you like.',
  accentColor: '#4B55F6',
  tips: [
    'Pick your profile flair & avatar decoration in Shop',
    'Join a chill voice channel to hear live radio & earn Vcoin',
    'Check Community Events to RSVP for game nights & watch parties',
  ],
  sendAutoDm: false,
  dmMessage: 'Hey! Glad you joined us. Say hi in general chat anytime!',
};

function defaultState(): CommunityState {
  return {
    pollVotes: {},
    scheduledMessages: [],
    pinnedByContext: {},
    voiceStatuses: {},
    audioPrefs: { ...DEFAULT_AUDIO_PREFS, peerVolumes: {} },
    events: [],
    automodByServer: {},
    automodLogs: [],
    welcomeByServer: {},
    groupCalls: [],
  };
}

let cachedState: CommunityState | null = null;
const recentMessagesByUser = new Map<string, Array<{ text: string; atMs: number }>>();

function readState(): CommunityState {
  if (cachedState) return cachedState;
  try {
    const raw =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(STORAGE_KEY)
        : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CommunityState>;
      cachedState = {
        ...defaultState(),
        ...parsed,
        audioPrefs: {
          ...DEFAULT_AUDIO_PREFS,
          ...(parsed.audioPrefs ?? {}),
          peerVolumes: { ...(parsed.audioPrefs?.peerVolumes ?? {}) },
        },
      };
      return cachedState;
    }
  } catch {
    // ignore storage errors
  }
  cachedState = defaultState();
  return cachedState;
}

function commitState(next: CommunityState): void {
  cachedState = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(COMMUNITY_STORE_EVENT));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeCommunityStore(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => cb();
  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cachedState = null;
      cb();
    }
  };
  window.addEventListener(COMMUNITY_STORE_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(COMMUNITY_STORE_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

// --- Polls ---
export function getPollVotes(pollId: string): Record<string, string[]> {
  return readState().pollVotes[pollId] ?? {};
}

export function castPollVote(
  pollId: string,
  optionId: string,
  userId: string,
  multiSelect: boolean
): void {
  const st = readState();
  const currentPoll: Record<string, string[]> = { ...(st.pollVotes[pollId] ?? {}) };

  if (multiSelect) {
    const existing = new Set(currentPoll[optionId] ?? []);
    if (existing.has(userId)) existing.delete(userId);
    else existing.add(userId);
    currentPoll[optionId] = Array.from(existing);
  } else {
    const alreadyInThis = (currentPoll[optionId] ?? []).includes(userId);
    for (const key of Object.keys(currentPoll)) {
      currentPoll[key] = (currentPoll[key] ?? []).filter((u) => u !== userId);
    }
    if (!alreadyInThis) {
      currentPoll[optionId] = [...(currentPoll[optionId] ?? []), userId];
    }
  }

  commitState({
    ...st,
    pollVotes: { ...st.pollVotes, [pollId]: currentPoll },
  });
}

// --- Scheduled Messages ---
export function getScheduledMessages(): ScheduledMessageItem[] {
  return [...readState().scheduledMessages].sort((a, b) => a.sendAtMs - b.sendAtMs);
}

export function addScheduledMessage(
  item: Omit<ScheduledMessageItem, 'id' | 'createdAtMs'>
): ScheduledMessageItem {
  const st = readState();
  const nextItem: ScheduledMessageItem = {
    ...item,
    id: `sched_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAtMs: Date.now(),
  };
  commitState({
    ...st,
    scheduledMessages: [...st.scheduledMessages, nextItem],
  });
  return nextItem;
}

export function removeScheduledMessage(id: string): void {
  const st = readState();
  commitState({
    ...st,
    scheduledMessages: st.scheduledMessages.filter((m) => m.id !== id),
  });
}

// --- Pinned Messages ---
export function makePinContextKey(
  kind: 'channel' | 'dm',
  idA: string,
  idB?: string
): string {
  return kind === 'channel' ? `ch:${idA}:${idB ?? ''}` : `dm:${idA}`;
}

export function getPinnedIds(contextKey: string): string[] {
  return readState().pinnedByContext[contextKey] ?? [];
}

export function isMessagePinned(contextKey: string, messageId: string): boolean {
  return getPinnedIds(contextKey).includes(messageId);
}

export function togglePinMessage(contextKey: string, messageId: string): boolean {
  const st = readState();
  const list = st.pinnedByContext[contextKey] ?? [];
  const exists = list.includes(messageId);
  const nextList = exists
    ? list.filter((id) => id !== messageId)
    : [messageId, ...list].slice(0, 100);
  commitState({
    ...st,
    pinnedByContext: { ...st.pinnedByContext, [contextKey]: nextList },
  });
  return !exists;
}

// --- Voice Channel Status ---
export function getVoiceChannelStatus(
  serverId: string,
  channelId: string
): VoiceChannelStatusItem | null {
  return readState().voiceStatuses[`${serverId}:${channelId}`] ?? null;
}

export function setVoiceChannelStatus(
  serverId: string,
  channelId: string,
  status: VoiceChannelStatusItem | null
): void {
  const st = readState();
  const key = `${serverId}:${channelId}`;
  const nextStatuses = { ...st.voiceStatuses };
  if (!status || (!status.text.trim() && !status.emoji.trim())) {
    delete nextStatuses[key];
  } else {
    nextStatuses[key] = status;
  }
  commitState({ ...st, voiceStatuses: nextStatuses });
}

// --- Audio Processing Prefs ---
export function getAudioProcessingPrefs(): AudioProcessingPrefs {
  return readState().audioPrefs;
}

export function updateAudioProcessingPrefs(
  patch: Partial<AudioProcessingPrefs>
): AudioProcessingPrefs {
  const st = readState();
  const nextPrefs: AudioProcessingPrefs = {
    ...st.audioPrefs,
    ...patch,
    peerVolumes: {
      ...st.audioPrefs.peerVolumes,
      ...(patch.peerVolumes ?? {}),
    },
  };
  commitState({ ...st, audioPrefs: nextPrefs });
  return nextPrefs;
}

export function setPeerVolume(peerUid: string, volumePct: number): void {
  const st = readState();
  const clamped = Math.max(0, Math.min(200, Math.round(volumePct)));
  commitState({
    ...st,
    audioPrefs: {
      ...st.audioPrefs,
      peerVolumes: { ...st.audioPrefs.peerVolumes, [peerUid]: clamped },
    },
  });
}

// --- Community Events ---
export function getEventsForServer(serverId: string): CommunityEventItem[] {
  return readState()
    .events.filter((e) => e.serverId === serverId)
    .sort((a, b) => a.startsAtMs - b.startsAtMs);
}

export function createCommunityEvent(
  event: Omit<CommunityEventItem, 'id' | 'rsvpUserIds' | 'interestedUserIds' | 'createdAtMs'>
): CommunityEventItem {
  const st = readState();
  const created: CommunityEventItem = {
    ...event,
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    rsvpUserIds: [event.createdByUid],
    interestedUserIds: [],
    createdAtMs: Date.now(),
  };
  commitState({ ...st, events: [...st.events, created] });
  return created;
}

export function deleteCommunityEvent(eventId: string): void {
  const st = readState();
  commitState({ ...st, events: st.events.filter((e) => e.id !== eventId) });
}

export function toggleEventRsvp(
  eventId: string,
  userId: string,
  kind: 'going' | 'interested'
): void {
  const st = readState();
  const next = st.events.map((evt) => {
    if (evt.id !== eventId) return evt;
    const going = new Set(evt.rsvpUserIds);
    const interested = new Set(evt.interestedUserIds);
    if (kind === 'going') {
      if (going.has(userId)) going.delete(userId);
      else {
        going.add(userId);
        interested.delete(userId);
      }
    } else {
      if (interested.has(userId)) interested.delete(userId);
      else {
        interested.add(userId);
        going.delete(userId);
      }
    }
    return {
      ...evt,
      rsvpUserIds: Array.from(going),
      interestedUserIds: Array.from(interested),
    };
  });
  commitState({ ...st, events: next });
}

export function markEventReminded(eventId: string): void {
  const st = readState();
  commitState({
    ...st,
    events: st.events.map((e) => (e.id === eventId ? { ...e, reminded: true } : e)),
  });
}

// --- AutoMod Engine ---
export function getAutoModConfig(serverId: string): AutoModRuleConfig {
  return readState().automodByServer[serverId] ?? { ...DEFAULT_AUTOMOD_CONFIG };
}

export function saveAutoModConfig(serverId: string, config: AutoModRuleConfig): void {
  const st = readState();
  commitState({
    ...st,
    automodByServer: { ...st.automodByServer, [serverId]: config },
  });
}

export function getAutoModLogs(serverId: string): AutoModEventLog[] {
  return readState()
    .automodLogs.filter((l) => l.serverId === serverId)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function recordAutoModEvent(
  entry: Omit<AutoModEventLog, 'id' | 'createdAtMs'>
): void {
  const st = readState();
  const next: AutoModEventLog = {
    ...entry,
    id: `am_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: Date.now(),
  };
  commitState({
    ...st,
    automodLogs: [next, ...st.automodLogs].slice(0, 120),
  });
}

export function checkAutoModMessage(
  serverId: string,
  userId: string,
  userName: string,
  text: string
): { allowed: boolean; action?: 'block' | 'warn' | 'timeout'; reason?: string; timeoutSeconds?: number } {
  const cfg = getAutoModConfig(serverId);
  if (!cfg.enabled || !text.trim()) return { allowed: true };
  const lower = text.toLowerCase();

  // 1. Blocked words
  for (const rawWord of cfg.blockedWords) {
    const word = rawWord.trim().toLowerCase();
    if (word && lower.includes(word)) {
      const reason = `Blocked keyword detected ("${rawWord.trim()}")`;
      recordAutoModEvent({
        serverId,
        userId,
        userName,
        rule: `Keyword: ${rawWord.trim()}`,
        excerpt: text.slice(0, 80),
        action: cfg.action,
      });
      return {
        allowed: cfg.action === 'warn',
        action: cfg.action,
        reason,
        timeoutSeconds: cfg.timeoutSeconds,
      };
    }
  }

  // 2. External invites
  if (cfg.blockDiscordInvites && /discord\.gg\/|discord\.com\/invite\//i.test(text)) {
    const reason = 'External server invite links are blocked by AutoMod.';
    recordAutoModEvent({
      serverId,
      userId,
      userName,
      rule: 'Invite Link Filter',
      excerpt: text.slice(0, 80),
      action: cfg.action,
    });
    return {
      allowed: cfg.action === 'warn',
      action: cfg.action,
      reason,
      timeoutSeconds: cfg.timeoutSeconds,
    };
  }

  // 3. Blocked domains
  for (const rawDomain of cfg.blockedDomains) {
    const domain = rawDomain.trim().toLowerCase();
    if (domain && lower.includes(domain)) {
      const reason = `Link domain "${rawDomain.trim()}" is blocked by AutoMod.`;
      recordAutoModEvent({
        serverId,
        userId,
        userName,
        rule: `Domain: ${rawDomain.trim()}`,
        excerpt: text.slice(0, 80),
        action: cfg.action,
      });
      return {
        allowed: cfg.action === 'warn',
        action: cfg.action,
        reason,
        timeoutSeconds: cfg.timeoutSeconds,
      };
    }
  }

  // 4. Max mentions
  const mentionCount = (text.match(/@[a-zA-Z0-9_.-]+/g) ?? []).length;
  if (cfg.maxMentions > 0 && mentionCount > cfg.maxMentions) {
    const reason = `Too many mentions (${mentionCount}/${cfg.maxMentions} max).`;
    recordAutoModEvent({
      serverId,
      userId,
      userName,
      rule: `Mention Spam (${mentionCount})`,
      excerpt: text.slice(0, 80),
      action: cfg.action,
    });
    return {
      allowed: cfg.action === 'warn',
      action: cfg.action,
      reason,
      timeoutSeconds: cfg.timeoutSeconds,
    };
  }

  // 5. Duplicate & burst spam throttling
  const key = `${serverId}:${userId}`;
  const now = Date.now();
  const history = (recentMessagesByUser.get(key) ?? []).filter(
    (m) => now - m.atMs < Math.max(12000, cfg.duplicateCooldownSec * 1000)
  );
  const dupHit =
    cfg.duplicateCooldownSec > 0 &&
    history.some(
      (m) =>
        m.text === lower.trim() && now - m.atMs < cfg.duplicateCooldownSec * 1000
    );
  const burstHit =
    cfg.spamBurstLimit > 0 &&
    history.filter((m) => now - m.atMs < 10000).length >= cfg.spamBurstLimit;

  if (dupHit || burstHit) {
    const rule = dupHit ? 'Duplicate Message Throttle' : 'Spam Burst Limit';
    const reason = dupHit
      ? `Please wait ${cfg.duplicateCooldownSec}s before repeating the same message.`
      : `Slow down — max ${cfg.spamBurstLimit} messages per 10 seconds.`;
    recordAutoModEvent({
      serverId,
      userId,
      userName,
      rule,
      excerpt: text.slice(0, 80),
      action: cfg.action,
    });
    return {
      allowed: cfg.action === 'warn',
      action: cfg.action,
      reason,
      timeoutSeconds: cfg.timeoutSeconds,
    };
  }

  history.push({ text: lower.trim(), atMs: now });
  recentMessagesByUser.set(key, history.slice(-15));
  return { allowed: true };
}

// --- Welcome Bot Config ---
export function getWelcomeBotConfig(serverId: string, fallbackMessage = ''): WelcomeBotConfig {
  const existing = readState().welcomeByServer[serverId];
  if (existing) return existing;
  return {
    ...DEFAULT_WELCOME_CONFIG,
    message: fallbackMessage.trim() || DEFAULT_WELCOME_CONFIG.message,
  };
}

export function saveWelcomeBotConfig(serverId: string, config: WelcomeBotConfig): void {
  const st = readState();
  commitState({
    ...st,
    welcomeByServer: { ...st.welcomeByServer, [serverId]: config },
  });
}

// --- Group DM Call Rooms ---
export function getActiveGroupCalls(): GroupCallRoom[] {
  return readState().groupCalls;
}

export function createGroupCallRoom(
  name: string,
  hostUid: string,
  participantUids: string[],
  mode: 'voice' | 'video'
): GroupCallRoom {
  const st = readState();
  const unique = Array.from(new Set([hostUid, ...participantUids])).slice(0, 12);
  const room: GroupCallRoom = {
    id: `gcall_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Group Call',
    hostUid,
    participantUids: unique,
    mode,
    createdAtMs: Date.now(),
  };
  commitState({ ...st, groupCalls: [room, ...st.groupCalls].slice(0, 10) });
  return room;
}

export function updateGroupCallMembers(roomId: string, participantUids: string[]): void {
  const st = readState();
  commitState({
    ...st,
    groupCalls: st.groupCalls.map((r) =>
      r.id === roomId ? { ...r, participantUids: Array.from(new Set(participantUids)) } : r
    ),
  });
}

export function endGroupCallRoom(roomId: string): void {
  const st = readState();
  commitState({ ...st, groupCalls: st.groupCalls.filter((r) => r.id !== roomId) });
}
