export type AppView = 'landing' | 'auth' | 'onboarding' | 'app';
export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';
export type FriendsTab = 'online' | 'all' | 'pending' | 'blocked';

export type CenterDestination =
  | { kind: 'friends' }
  | { kind: 'dm'; peerUid: string }
  | { kind: 'text'; serverId: string; channelId: string }
  | { kind: 'voice'; serverId: string; channelId: string };

export interface AvatarPreset {
  id: string;
  label: string;
  image: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  avatar: string;
  status: PresenceStatus;
  customStatus: string;
  onboardingCompleted: boolean;
  banner?: string;
  aboutMe?: string;
  accentColor?: string;
  profileEffect?: string;
  theme?: string;
  soundEnabled?: boolean;
  developerMode?: boolean;
}

export interface MemberPresence {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  status: PresenceStatus;
  customStatus: string;
  isDirectoryListed: boolean;
  activeVoiceServerId: string;
  activeVoiceChannelId: string;
  isMuted: boolean;
  isDeafened: boolean;
  isSharingScreen: boolean;
}

export interface TextChannel {
  id: string;
  name: string;
  topic: string;
}

export interface VoiceChannel {
  id: string;
  name: string;
}

export interface DiscordServer {
  id: string;
  ownerId: string;
  name: string;
  shortCode: string;
  isPublic: boolean;
  inviteCode: string;
  memberIds: string[];
  textChannels: TextChannel[];
  voiceChannels: VoiceChannel[];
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
  createdAtMs: number;
}
