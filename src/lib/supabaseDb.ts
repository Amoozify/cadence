import {
  ChannelMessage,
  DirectMessage,
  DiscordServer,
  FriendRelation,
  MemberPresence,
  MessageReaction,
  PresenceStatus,
  TextChannel,
  UserProfile,
  VoiceChannel,
} from '../types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  DEFAULT_COMMUNITY_SERVER,
} from '../utils/onboardingValidation';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseAuth } from './supabase';

export class MissingSchemaError extends Error {
  constructor(message = 'Supabase tables have not been created yet.') {
    super(message);
    this.name = 'MissingSchemaError';
  }
}

export interface ChannelMessageStub {
  id: string;
  serverId: string;
  channelId: string;
  authorId: string;
  createdAtMs: number;
}

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  const fn =
    typeof window !== 'undefined' && typeof window.fetch === 'function'
      ? window.fetch.bind(window)
      : fetch;
  return fn(url, init);
}

function buildHeaders(
  accessToken: string | undefined,
  extra: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...extra,
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
}

async function restRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    prefer?: string;
  } = {},
  hasRetried = false
): Promise<T> {
  const session = await supabaseAuth.ensureFreshSession();
  const headers = buildHeaders(
    session?.access_token,
    options.prefer ? { Prefer: options.prefer } : {}
  );
  const res = await safeFetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const errObj =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    const code = typeof errObj.code === 'string' ? errObj.code : '';
    const msg =
      typeof errObj.message === 'string'
        ? errObj.message
        : `Supabase REST error (${res.status})`;

    const isJwtExpired =
      res.status === 401 ||
      code === 'PGRST301' ||
      msg.toLowerCase().includes('jwt expired');

    if (isJwtExpired && !hasRetried) {
      const refreshed = await supabaseAuth.refreshSession(true);
      if (refreshed?.access_token) {
        return restRequest<T>(path, options, true);
      }
    }

    if (
      code === 'PGRST205' ||
      code === '42P01' ||
      msg.includes('Could not find the table')
    ) {
      throw new MissingSchemaError(msg);
    }
    throw new Error(msg);
  }

  return parsed as T;
}

function mapUserRow(raw: Record<string, unknown>, fallbackEmail: string): UserProfile | null {
  const displayName = typeof raw.display_name === 'string' ? raw.display_name.trim() : '';
  const username = typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : '';
  const avatar = typeof raw.avatar === 'string' ? raw.avatar.trim() : '';
  const status: PresenceStatus =
    raw.status === 'online' ||
    raw.status === 'idle' ||
    raw.status === 'dnd' ||
    raw.status === 'offline'
      ? raw.status
      : 'online';

  if (
    raw.onboarding_completed !== true ||
    displayName.length < ACCOUNT_LIMITS.DISPLAY_NAME_MIN ||
    username.length < ACCOUNT_LIMITS.USERNAME_MIN ||
    !ACCOUNT_LIMITS.USERNAME_PATTERN.test(username) ||
    !avatar
  ) {
    return null;
  }

  return {
    uid: String(raw.uid ?? ''),
    email:
      typeof raw.email === 'string' && raw.email.trim().length >= 3
        ? raw.email.trim()
        : fallbackEmail,
    displayName,
    username,
    avatar,
    status,
    customStatus: typeof raw.custom_status === 'string' ? raw.custom_status : '',
    banner: typeof raw.banner === 'string' ? raw.banner : '',
    aboutMe: typeof raw.about_me === 'string' ? raw.about_me : '',
    accentColor: typeof raw.accent_color === 'string' ? raw.accent_color : '#4B55F6',
    profileEffect: typeof raw.profile_effect === 'string' ? raw.profile_effect : 'sparkle',
    theme: typeof raw.theme === 'string' ? raw.theme : 'periwinkle',
    soundEnabled: typeof raw.sound_enabled === 'boolean' ? raw.sound_enabled : true,
    developerMode: typeof raw.developer_mode === 'boolean' ? raw.developer_mode : false,
    onboardingCompleted: true,
  };
}

function mapMemberRow(raw: Record<string, unknown>): MemberPresence {
  return {
    uid: String(raw.uid ?? ''),
    displayName: String(raw.display_name ?? 'Member'),
    username: String(raw.username ?? 'member'),
    avatar: String(raw.avatar ?? CARTOON_AVATAR_PRESETS[0].image),
    status: (raw.status ?? 'online') as PresenceStatus,
    customStatus: String(raw.custom_status ?? ''),
    isDirectoryListed: Boolean(raw.is_directory_listed ?? true),
    activeVoiceServerId: String(raw.active_voice_server_id ?? ''),
    activeVoiceChannelId: String(raw.active_voice_channel_id ?? ''),
    isMuted: Boolean(raw.is_muted),
    isDeafened: Boolean(raw.is_deafened),
    isSharingScreen: Boolean(raw.is_sharing_screen),
  };
}

function mapServerRow(raw: Record<string, unknown>): DiscordServer {
  const id = String(raw.id ?? '');
  let name = String(raw.name ?? 'Server');
  let shortCode = String(raw.short_code ?? 'SV');
  if (id === DEFAULT_COMMUNITY_SERVER.id && (name === 'Cadence Lounge' || !raw.name)) {
    name = DEFAULT_COMMUNITY_SERVER.name;
    shortCode = DEFAULT_COMMUNITY_SERVER.shortCode;
  }
  return {
    id,
    ownerId: String(raw.owner_id ?? ''),
    name,
    shortCode,
    isPublic: Boolean(raw.is_public),
    inviteCode: String(raw.invite_code ?? 'voskchat-lounge'),
    memberIds: Array.isArray(raw.member_ids)
      ? raw.member_ids.map((i) => String(i))
      : [],
    textChannels: Array.isArray(raw.text_channels)
      ? (raw.text_channels as TextChannel[])
      : [],
    voiceChannels: Array.isArray(raw.voice_channels)
      ? (raw.voice_channels as VoiceChannel[])
      : [],
  };
}

function mapChannelMessageRow(raw: Record<string, unknown>): ChannelMessage {
  return {
    id: String(raw.id ?? ''),
    serverId: String(raw.server_id ?? ''),
    channelId: String(raw.channel_id ?? ''),
    authorId: String(raw.author_id ?? ''),
    authorName: String(raw.author_name ?? 'Member'),
    authorUsername: String(raw.author_username ?? 'member'),
    authorAvatar: String(raw.author_avatar ?? CARTOON_AVATAR_PRESETS[0].image),
    content: String(raw.content ?? ''),
    timestampLabel: String(raw.timestamp_label ?? ''),
    reactions: Array.isArray(raw.reactions)
      ? (raw.reactions as MessageReaction[])
      : [],
    createdAtMs: Number(raw.created_at_ms ?? Date.now()),
  };
}

function mapFriendRelationRow(raw: Record<string, unknown>): FriendRelation {
  return {
    id: String(raw.id ?? ''),
    fromUid: String(raw.from_uid ?? ''),
    toUid: String(raw.to_uid ?? ''),
    status: (raw.status ?? 'pending') as FriendRelation['status'],
  };
}

function mapDmMessageRow(raw: Record<string, unknown>): DirectMessage {
  return {
    id: String(raw.id ?? ''),
    dmKey: String(raw.dm_key ?? ''),
    fromUid: String(raw.from_uid ?? ''),
    toUid: String(raw.to_uid ?? ''),
    authorName: String(raw.author_name ?? 'Member'),
    authorAvatar: String(raw.author_avatar ?? CARTOON_AVATAR_PRESETS[0].image),
    content: String(raw.content ?? ''),
    timestampLabel: String(raw.timestamp_label ?? ''),
    createdAtMs: Number(raw.created_at_ms ?? Date.now()),
  };
}

export const supabaseDb = {
  async getUserProfile(uid: string, fallbackEmail: string): Promise<UserProfile | null> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `users?uid=eq.${encodeURIComponent(uid)}&select=*&limit=1`
    );
    if (!rows.length) return null;
    return mapUserRow(rows[0], fallbackEmail);
  },

  async upsertUserProfile(profile: UserProfile): Promise<void> {
    await restRequest<unknown>('users?on_conflict=uid', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        uid: profile.uid,
        email: profile.email,
        display_name: profile.displayName,
        username: profile.username,
        avatar: profile.avatar,
        status: profile.status,
        custom_status: profile.customStatus,
        banner: profile.banner ?? '',
        about_me: profile.aboutMe ?? '',
        accent_color: profile.accentColor ?? '#4B55F6',
        profile_effect: profile.profileEffect ?? 'sparkle',
        theme: profile.theme ?? 'periwinkle',
        sound_enabled: profile.soundEnabled ?? true,
        developer_mode: profile.developerMode ?? false,
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async updateUserFields(
    uid: string,
    patch: Partial<{ status: PresenceStatus; customStatus: string; theme: string }>
  ): Promise<void> {
    const body: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.customStatus !== undefined) body.custom_status = patch.customStatus;
    if (patch.theme !== undefined) body.theme = patch.theme;

    await restRequest<unknown>(`users?uid=eq.${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body,
    });
  },

  async upsertMember(member: MemberPresence): Promise<void> {
    await restRequest<unknown>('members?on_conflict=uid', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        uid: member.uid,
        display_name: member.displayName,
        username: member.username,
        avatar: member.avatar,
        status: member.status,
        custom_status: member.customStatus,
        is_directory_listed: member.isDirectoryListed,
        active_voice_server_id: member.activeVoiceServerId,
        active_voice_channel_id: member.activeVoiceChannelId,
        is_muted: member.isMuted,
        is_deafened: member.isDeafened,
        is_sharing_screen: member.isSharingScreen,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async updateMemberPresence(
    uid: string,
    patch: Partial<MemberPresence>
  ): Promise<void> {
    const body: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.displayName !== undefined) body.display_name = patch.displayName;
    if (patch.username !== undefined) body.username = patch.username;
    if (patch.avatar !== undefined) body.avatar = patch.avatar;
    if (patch.status !== undefined) body.status = patch.status;
    if (patch.customStatus !== undefined) body.custom_status = patch.customStatus;
    if (patch.activeVoiceServerId !== undefined)
      body.active_voice_server_id = patch.activeVoiceServerId;
    if (patch.activeVoiceChannelId !== undefined)
      body.active_voice_channel_id = patch.activeVoiceChannelId;
    if (patch.isMuted !== undefined) body.is_muted = patch.isMuted;
    if (patch.isDeafened !== undefined) body.is_deafened = patch.isDeafened;
    if (patch.isSharingScreen !== undefined)
      body.is_sharing_screen = patch.isSharingScreen;

    await restRequest<unknown>(`members?uid=eq.${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body,
    });
  },

  async listMembers(): Promise<MemberPresence[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      'members?is_directory_listed=eq.true&select=*&limit=100'
    );
    return rows.map(mapMemberRow);
  },

  async ensureDefaultCommunityServer(uid: string): Promise<void> {
    const existing = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}&select=id,name&limit=1`
    );
    if (existing.length > 0) {
      if (existing[0].name === 'Cadence Lounge') {
        await restRequest<unknown>(
          `servers?id=eq.${encodeURIComponent(DEFAULT_COMMUNITY_SERVER.id)}`,
          {
            method: 'PATCH',
            prefer: 'return=minimal',
            body: {
              name: DEFAULT_COMMUNITY_SERVER.name,
              short_code: DEFAULT_COMMUNITY_SERVER.shortCode,
              updated_at: new Date().toISOString(),
            },
          }
        ).catch(() => undefined);
      }
      return;
    }

    await restRequest<unknown>('servers?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=ignore-duplicates,return=minimal',
      body: {
        id: DEFAULT_COMMUNITY_SERVER.id,
        owner_id: uid,
        name: DEFAULT_COMMUNITY_SERVER.name,
        short_code: DEFAULT_COMMUNITY_SERVER.shortCode,
        is_public: true,
        invite_code: DEFAULT_COMMUNITY_SERVER.inviteCode,
        member_ids: [uid],
        text_channels: DEFAULT_COMMUNITY_SERVER.textChannels,
        voice_channels: DEFAULT_COMMUNITY_SERVER.voiceChannels,
        updated_at: new Date().toISOString(),
      },
    });
  },

  async listVisibleServers(): Promise<DiscordServer[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      'servers?select=*&limit=50'
    );
    return rows.map(mapServerRow);
  },

  async createServer(srv: DiscordServer): Promise<void> {
    await restRequest<unknown>('servers', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        id: srv.id,
        owner_id: srv.ownerId,
        name: srv.name,
        short_code: srv.shortCode,
        is_public: srv.isPublic,
        invite_code: srv.inviteCode,
        member_ids: srv.memberIds,
        text_channels: srv.textChannels,
        voice_channels: srv.voiceChannels,
        updated_at: new Date().toISOString(),
      },
    });

    await restRequest<unknown>('server_invites?on_conflict=invite_code', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        invite_code: srv.inviteCode,
        server_id: srv.id,
        server_name: srv.name,
        short_code: srv.shortCode,
        owner_id: srv.ownerId,
      },
    });
  },

  async updateServerChannels(
    serverId: string,
    textChannels: TextChannel[],
    voiceChannels: VoiceChannel[]
  ): Promise<void> {
    await restRequest<unknown>(`servers?id=eq.${encodeURIComponent(serverId)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        text_channels: textChannels.slice(0, 25),
        voice_channels: voiceChannels.slice(0, 25),
        updated_at: new Date().toISOString(),
      },
    });
  },

  async joinServerByInvite(code: string, uid: string): Promise<DiscordServer | null> {
    const invRows = await restRequest<Record<string, unknown>[]>(
      `server_invites?invite_code=eq.${encodeURIComponent(code)}&select=*&limit=1`
    );
    if (!invRows.length) return null;
    const serverId = String(invRows[0].server_id ?? '');
    if (!serverId) return null;

    const srvRows = await restRequest<Record<string, unknown>[]>(
      `servers?id=eq.${encodeURIComponent(serverId)}&select=*&limit=1`
    );
    if (!srvRows.length) return null;

    const srv = mapServerRow(srvRows[0]);
    if (!srv.memberIds.includes(uid)) {
      const nextMembers = [...srv.memberIds, uid];
      await restRequest<unknown>(`servers?id=eq.${encodeURIComponent(serverId)}`, {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: {
          member_ids: nextMembers,
          updated_at: new Date().toISOString(),
        },
      });
      srv.memberIds = nextMembers;
    }

    return srv;
  },

  async listServerMessages(serverId: string): Promise<ChannelMessage[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(serverId)}&order=created_at_ms.asc&limit=150`
    );
    return rows.map(mapChannelMessageRow);
  },

  async listServerMessagesSince(
    serverId: string,
    afterCreatedAtMs: number
  ): Promise<ChannelMessage[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        serverId
      )}&created_at_ms=gt.${Math.floor(afterCreatedAtMs)}&order=created_at_ms.asc&limit=100`
    );
    return rows.map(mapChannelMessageRow);
  },

  async listServerMessageMeta(
    serverId: string
  ): Promise<Array<{ id: string; reactions: MessageReaction[] }>> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `server_messages?server_id=eq.${encodeURIComponent(
        serverId
      )}&select=id,reactions&order=created_at_ms.asc&limit=200`
    );
    return rows.map((r) => ({
      id: String(r.id ?? ''),
      reactions: Array.isArray(r.reactions)
        ? (r.reactions as MessageReaction[])
        : [],
    }));
  },

  async listVisibleChannelMessageStubs(): Promise<ChannelMessageStub[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      'server_messages?select=id,server_id,channel_id,author_id,created_at_ms&order=created_at_ms.desc&limit=250'
    );
    return rows.map((r) => ({
      id: String(r.id ?? ''),
      serverId: String(r.server_id ?? ''),
      channelId: String(r.channel_id ?? ''),
      authorId: String(r.author_id ?? ''),
      createdAtMs: Number(r.created_at_ms ?? 0),
    }));
  },

  async sendServerMessage(msg: ChannelMessage): Promise<void> {
    await restRequest<unknown>('server_messages', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        id: msg.id,
        server_id: msg.serverId,
        channel_id: msg.channelId,
        author_id: msg.authorId,
        author_name: msg.authorName,
        author_username: msg.authorUsername,
        author_avatar: msg.authorAvatar,
        content: msg.content,
        timestamp_label: msg.timestampLabel,
        reactions: msg.reactions,
        created_at_ms: msg.createdAtMs,
      },
    });
  },

  async deleteServerMessage(messageId: string): Promise<void> {
    await restRequest<unknown>(
      `server_messages?id=eq.${encodeURIComponent(messageId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    );
  },

  async updateMessageReactions(
    messageId: string,
    reactions: MessageReaction[]
  ): Promise<void> {
    await restRequest<unknown>(
      `server_messages?id=eq.${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { reactions },
      }
    );
  },

  async listFriendRelations(uid: string): Promise<FriendRelation[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `friend_relations?or=(from_uid.eq.${encodeURIComponent(uid)},to_uid.eq.${encodeURIComponent(uid)})&select=*&limit=100`
    );
    return rows.map(mapFriendRelationRow);
  },

  async createFriendRequest(id: string, fromUid: string, toUid: string): Promise<void> {
    await restRequest<unknown>('friend_relations?on_conflict=id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        id,
        from_uid: fromUid,
        to_uid: toUid,
        status: 'pending',
        updated_at: new Date().toISOString(),
      },
    });
  },

  async acceptFriendRequest(id: string): Promise<void> {
    await restRequest<unknown>(`friend_relations?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        status: 'accepted',
        updated_at: new Date().toISOString(),
      },
    });
  },

  async removeFriendRelation(id: string): Promise<void> {
    await restRequest<unknown>(`friend_relations?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      prefer: 'return=minimal',
    });
  },

  async listDmMessages(uid: string): Promise<DirectMessage[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(uid)},to_uid.eq.${encodeURIComponent(uid)})&order=created_at_ms.asc&limit=160`
    );
    return rows.map(mapDmMessageRow);
  },

  async listDmMessagesSince(
    uid: string,
    afterCreatedAtMs: number
  ): Promise<DirectMessage[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(
        uid
      )},to_uid.eq.${encodeURIComponent(uid)})&created_at_ms=gt.${Math.floor(
        afterCreatedAtMs
      )}&order=created_at_ms.asc&limit=100`
    );
    return rows.map(mapDmMessageRow);
  },

  async listDmMessageIds(uid: string): Promise<string[]> {
    const rows = await restRequest<Record<string, unknown>[]>(
      `dm_messages?or=(from_uid.eq.${encodeURIComponent(
        uid
      )},to_uid.eq.${encodeURIComponent(uid)})&select=id&limit=250`
    );
    return rows.map((r) => String(r.id ?? '')).filter(Boolean);
  },

  async sendDmMessage(msg: DirectMessage): Promise<void> {
    await restRequest<unknown>('dm_messages', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        id: msg.id,
        dm_key: msg.dmKey,
        from_uid: msg.fromUid,
        to_uid: msg.toUid,
        author_name: msg.authorName,
        author_avatar: msg.authorAvatar,
        content: msg.content,
        timestamp_label: msg.timestampLabel,
        created_at_ms: msg.createdAtMs,
      },
    });
  },

  async deleteDmMessage(messageId: string): Promise<void> {
    await restRequest<unknown>(
      `dm_messages?id=eq.${encodeURIComponent(messageId)}`,
      { method: 'DELETE', prefer: 'return=minimal' }
    );
  },
};
