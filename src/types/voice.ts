import type { PermissionKey, PermissionState } from '../lib/rolesPermissions';

export type AppView = 'landing' | 'auth' | 'onboarding' | 'app';
export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';
export type FriendsTab = 'online' | 'all' | 'pending' | 'blocked';

export type VoskPlusTier = 'basic' | 'plus';
export type VoskPlusBilling = 'monthly' | 'yearly';

export interface VoskPlusSubscription {
  tier: VoskPlusTier;
  billing: VoskPlusBilling;
  startedAtMs: number;
  expiresAtMs: number;
  themeAccent?: string;
}

export type CenterDestination =
  | { kind: 'friends' }
  | { kind: 'quests' }
  | { kind: 'shop' }
  | { kind: 'voskplus' }
  | { kind: 'music' }
  | { kind: 'movies' }
  | { kind: 'games' }
  | { kind: 'explore' }
  | { kind: 'admin' }
  | { kind: 'dm'; peerUid: string }
  | { kind: 'text'; serverId: string; channelId: string }
  | { kind: 'voice'; serverId: string; channelId: string };

export interface PurchaseInvoice {
  invoiceId: string;
  itemId: string;
  itemName: string;
  itemCategory: string;
  price: number;
  currency: 'Vcoin';
  purchasedAtMs: number;
  accentColor?: string;
}

export interface UserQuestState {
  vcoinBalance: number;
  lastDailyClaimAtMs: number;
  dailyStreak: number;
  voiceSecondsProgress: number;
  voiceQuestsClaimedCount: number;
  streamSecondsProgress?: number;
  streamQuestsClaimedCount?: number;
  textMessagesProgress?: number;
  textQuestTier?: number;
  ownedDecorations?: string[];
  equippedDecorationId?: string | null;
  ownedPets?: string[];
  activePetIds?: string[];
  purchaseInvoices?: PurchaseInvoice[];
  claimedGiftIds?: string[];
  voskPlus?: VoskPlusSubscription | null;
}

export interface UserVcoinGift {
  id: string;
  toUid: string;
  fromUid: string;
  fromName: string;
  fromAvatar?: string;
  amount: number;
  giftKind?: 'vcoin' | 'decoration' | 'voskplus';
  decorationId?: string;
  decorationName?: string;
  decorationCategory?: string;
  decorationAccentColor?: string;
  voskPlusTier?: VoskPlusTier;
  voskPlusBilling?: VoskPlusBilling;
  note?: string;
  createdAtMs: number;
  openedAtMs?: number;
}

export interface AvatarPreset {
  id: string;
  label: string;
  image: string;
}

export type HubRole = 'owner' | 'manager' | 'member';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  avatar: string;
  status: PresenceStatus;
  customStatus: string;
  onboardingCompleted: boolean;
  hubRole?: HubRole;
  banner?: string;
  aboutMe?: string;
  accentColor?: string;
  profileEffect?: string;
  profileTheme?: string | null;
  avatarDecoration?: string | null;
  theme?: string;
  soundEnabled?: boolean;
  developerMode?: boolean;
  createdAt?: string;
}

export interface LiveListeningActivity {
  trackId: string;
  title: string;
  artist: string;
  artworkUrl?: string;
  isPlaying: boolean;
  isLive?: boolean;
  durationSec?: number;
  positionSec?: number;
  syncedAtMs: number;
}

export interface LiveGameActivity {
  name: string;
  exeName?: string;
  coverUrl?: string;
  startedAtMs: number;
  platform?: string;
  source?: 'desktop' | 'manual';
}

export interface MemberPresence {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  banner?: string;
  aboutMe?: string;
  profileTheme?: string | null;
  avatarDecoration?: string | null;
  status: PresenceStatus;
  customStatus: string;
  listeningActivity?: LiveListeningActivity | null;
  gameActivity?: LiveGameActivity | null;
  isDirectoryListed: boolean;
  activeVoiceServerId: string;
  activeVoiceChannelId: string;
  isMuted: boolean;
  isDeafened: boolean;
  isSharingScreen: boolean;
  isOwner?: boolean;
  hubRole?: HubRole;
  voskPlusTier?: VoskPlusTier | null;
  isBot?: boolean;
  email?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type PermissionOverwriteTargetType = 'role' | 'user';

export interface PermissionOverwrite {
  id: string;
  targetType: PermissionOverwriteTargetType;
  targetId: string;
  permissions: Partial<Record<PermissionKey, PermissionState>>;
  updatedAt?: string;
}

export interface ServerCustomRole {
  id: string;
  serverId: string;
  name: string;
  color: string;
  icon?: string;
  position: number;
  isHoisted: boolean;
  isMentionable: boolean;
  isAssignable: boolean;
  isDefault: boolean;
  isEveryone?: boolean;
  isSystem?: boolean;
  permissions: PermissionKey[];
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  version?: number;
}

export interface RoleAssignmentHistoryEntry {
  id: string;
  serverId: string;
  userId: string;
  roleId: string;
  roleName: string;
  action: 'assigned' | 'removed';
  actorId: string;
  actorName?: string;
  createdAtMs: number;
  timestamp: string;
}

export type RoleAuditAction =
  | 'role_created'
  | 'role_updated'
  | 'role_deleted'
  | 'role_duplicated'
  | 'role_permissions_changed'
  | 'role_positions_changed'
  | 'role_assigned'
  | 'role_removed'
  | 'roles_bulk_updated'
  | 'channel_permissions_changed'
  | 'category_permissions_changed'
  | 'channel_permissions_synced'
  | 'channel_permissions_reset'
  | 'member_kicked'
  | 'member_banned'
  | 'member_unbanned'
  | 'member_timed_out'
  | 'administrator_granted'
  | 'administrator_revoked';

export interface ServerAuditLogEntry {
  id: string;
  serverId: string;
  actorId: string;
  actorName?: string;
  targetId?: string;
  targetName?: string;
  action: RoleAuditAction;
  previousValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  reason?: string;
  timestamp: string;
  createdAtMs: number;
}

export interface ServerCategory {
  id: string;
  name: string;
  permissionOverwrites?: PermissionOverwrite[];
}

export type ServerRole = 'admin' | 'moderator' | 'vip' | 'member';
export type ChannelPermissionRole = 'owner' | ServerRole;

export interface TextChannel {
  id: string;
  name: string;
  topic: string;
  categoryId?: string;
  allowedWriteRoles?: ChannelPermissionRole[];
  permissionOverwrites?: PermissionOverwrite[];
  syncWithCategory?: boolean;
}

export interface VoiceChannel {
  id: string;
  name: string;
  kind?: 'voice' | 'chilling';
  categoryId?: string;
  allowedSpeakRoles?: ChannelPermissionRole[];
  permissionOverwrites?: PermissionOverwrite[];
  syncWithCategory?: boolean;
}

export interface DiscordServer {
  id: string;
  ownerId: string;
  name: string;
  shortCode: string;
  iconUrl?: string;
  bannerUrl?: string;
  isPublic: boolean;
  inviteCode: string;
  memberIds: string[];
  textChannels: TextChannel[];
  voiceChannels: VoiceChannel[];
  categories?: ServerCategory[];
  sectionOrder?: string[];
  bannedIds?: string[];
  timeouts?: Record<string, number>;
  voiceModerations?: Record<
    string,
    { muted?: boolean; deafened?: boolean; soundboardMuted?: boolean }
  >;
  memberRoles?: Record<string, ServerRole>;
  hubRoles?: Record<string, HubRole>;
  pulseVerifiedHandles?: string[];
  pulseSuspendedHandles?: string[];
  slowmodeSeconds?: number;
  welcomeMessage?: string;
  roles?: ServerCustomRole[];
  userRoleIds?: Record<string, string[]>;
  roleAssignmentHistory?: RoleAssignmentHistoryEntry[];
  auditLogs?: ServerAuditLogEntry[];
  rolesVersion?: number;
  nicknames?: Record<string, string>;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface ChannelMessage {
  id: string;
  serverId: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  content: string;
  timestampLabel: string;
  reactions: MessageReaction[];
  createdAtMs: number;
}

export interface FriendRelation {
  id: string;
  fromUid: string;
  toUid: string;
  status: 'pending' | 'accepted' | 'blocked';
}

export interface DirectMessage {
  id: string;
  dmKey: string;
  fromUid: string;
  toUid: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  timestampLabel: string;
  reactions?: MessageReaction[];
  createdAtMs: number;
}
