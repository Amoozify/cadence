import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import { MissingSchemaError, supabaseDb } from './lib/supabaseDb';
import { VoiceWebRtcManager } from './lib/voiceWebRtc';
import {
  AppView,
  CenterDestination,
  ChannelMessage,
  DirectMessage,
  DiscordServer,
  FriendRelation,
  MemberPresence,
  PresenceStatus,
  UserProfile,
} from './types/voice';
import {
  ACCOUNT_LIMITS,
  CARTOON_AVATAR_PRESETS,
  DEFAULT_COMMUNITY_SERVER,
  OnboardingDraft,
  buildUserProfilePayload,
  extractInviteCode,
  filterServerMembers,
  generateInviteCode,
  makeDmKey,
  suggestUsernameFromName,
  toggleMessageReaction,
} from './utils/onboardingValidation';
import { playVoiceJoinCue, playVoiceLeaveCue } from './utils/audioSynth';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { OnboardingFlow } from './components/OnboardingFlow';
import { ServerRail } from './components/ServerRail';
import { ChannelSidebar } from './components/ChannelSidebar';
import { FriendsView } from './components/FriendsView';
import { VoiceRoomView } from './components/VoiceRoomView';
import { ChatPanel, DisplayMessage } from './components/ChatPanel';
import { RightPanel } from './components/RightPanel';
import { MemberProfileCard } from './components/MemberProfileCard';
import {
  AddFriendModal,
  CreateChannelModal,
  CreateServerModal,
  QuickSearchModal,
  ServerInviteModal,
  UserSettingsModal,
} from './components/Modals';

const PENDING_INVITE_STORAGE_KEY = 'cadence_pending_invite';

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'app';
  if (params.get('onboarding') === '1') return 'onboarding';
  return 'landing';
}

function getInitialPendingInvite(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const fromUrl = extractInviteCode(params.get('invite') ?? '');
  if (fromUrl) {
    try {
      window.localStorage.setItem(PENDING_INVITE_STORAGE_KEY, fromUrl);
    } catch {
      // Ignore storage failures
    }
    return fromUrl;
  }
  try {
    const stored = window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY);
    return stored ? extractInviteCode(stored) || null : null;
  } catch {
    return null;
  }
}

function formatNowLabel(): string {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, '0')}:${now
    .getMinutes()
    .toString()
    .padStart(2, '0')}`;
}

export default function App() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<{
    uid: string;
    email: string;
    displayName?: string;
  } | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isSavingOnboarding, setIsSavingOnboarding] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);

  // Supabase-synced state
  const [servers, setServers] = useState<DiscordServer[]>([
    DEFAULT_COMMUNITY_SERVER,
  ]);
  const [syncedServerIds, setSyncedServerIds] = useState<string[]>([
    DEFAULT_COMMUNITY_SERVER.id,
  ]);
  const [members, setMembers] = useState<MemberPresence[]>([]);
  const [channelMessages, setChannelMessages] = useState<ChannelMessage[]>([]);
  const [dmMessages, setDmMessages] = useState<DirectMessage[]>([]);
  const [friendRelations, setFriendRelations] = useState<FriendRelation[]>([]);

  // Navigation & Voice State
  const [navMode, setNavMode] = useState<'home' | 'server'>('home');
  const [activeServerId, setActiveServerId] = useState<string>(
    DEFAULT_COMMUNITY_SERVER.id
  );
  const [destination, setDestination] = useState<CenterDestination>({
    kind: 'friends',
  });
  const [activeVoice, setActiveVoice] = useState<{
    serverId: string;
    channelId: string;
  } | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [selfSpeaking, setSelfSpeaking] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [micRetryTick, setMicRetryTick] = useState(0);
  const [audioPlaybackBlocked, setAudioPlaybackBlocked] = useState(false);
  const [remoteSpeakingMap, setRemoteSpeakingMap] = useState<
    Record<string, boolean>
  >({});
  const [remoteScreenStreams, setRemoteScreenStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const [isVoiceChatOpen, setIsVoiceChatOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modals & Popovers
  const [channelModalKind, setChannelModalKind] = useState<
    'text' | 'voice' | null
  >(null);
  const [isCreateServerOpen, setIsCreateServerOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isAddFriendOpen, setIsAddFriendOpen] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [inspectedMemberUid, setInspectedMemberUid] = useState<string | null>(
    null
  );
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(
    getInitialPendingInvite
  );
  const [activeDmCall, setActiveDmCall] = useState<{
    peerUid: string;
    video: boolean;
    muted: boolean;
  } | null>(null);
  const [dmCallStream, setDmCallStream] = useState<MediaStream | null>(null);
  const [dmRemoteVideoStream, setDmRemoteVideoStream] =
    useState<MediaStream | null>(null);

  const viewRef = useRef<AppView>(view);
  viewRef.current = view;
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);
  const voiceRtcRef = useRef<VoiceWebRtcManager | null>(null);
  const dmRtcRef = useRef<VoiceWebRtcManager | null>(null);
  const isMutedOrDeafenedRef = useRef(false);
  isMutedOrDeafenedRef.current = isMuted || isDeafened;

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsRightPanelOpen(e.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const syncMemberPresence = async (
    uid: string,
    patch: Partial<MemberPresence>
  ) => {
    if (!userProfile?.onboardingCompleted) return;
    try {
      await supabaseDb.updateMemberPresence(uid, patch);
    } catch (error) {
      if (error instanceof MissingSchemaError) {
        setSchemaMissing(true);
        return;
      }
      console.error('Failed to sync presence:', error);
    }
  };

  // Auth Gate with Supabase
  useEffect(() => {
    const handleSessionUser = async (
      sessionUser: {
        id: string;
        email: string;
        user_metadata?: { full_name?: string };
      } | null
    ) => {
      setAuthReady(true);

      if (!sessionUser) {
        setAuthUser(null);
        setUserProfile(null);
        setSyncedServerIds([DEFAULT_COMMUNITY_SERVER.id]);
        setMembers([]);
        setChannelMessages([]);
        setDmMessages([]);
        setFriendRelations([]);
        if (
          (viewRef.current === 'app' || viewRef.current === 'onboarding') &&
          !new URLSearchParams(window.location.search).has('autostart')
        ) {
          setView('auth');
        }
        return;
      }

      const adapted = {
        uid: sessionUser.id,
        email: sessionUser.email ?? '',
        displayName:
          sessionUser.user_metadata?.full_name ??
          sessionUser.email?.split('@')[0] ??
          'User',
      };
      setAuthUser(adapted);

      try {
        const profile = await supabaseDb.getUserProfile(
          adapted.uid,
          adapted.email || 'member@cadence.chat'
        );
        setSchemaMissing(false);
        if (profile) {
          setUserProfile(profile);
          if (viewRef.current === 'auth' || viewRef.current === 'onboarding') {
            setView('app');
          }
          await supabaseDb.upsertMember({
            uid: adapted.uid,
            displayName: profile.displayName,
            username: profile.username,
            avatar: profile.avatar,
            status: profile.status,
            customStatus: profile.customStatus,
            isDirectoryListed: true,
            activeVoiceServerId: '',
            activeVoiceChannelId: '',
            isMuted: false,
            isDeafened: false,
            isSharingScreen: false,
          });
        } else {
          setUserProfile(null);
          if (viewRef.current !== 'app') {
            setView('onboarding');
          }
        }
      } catch (error) {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          setUserProfile(null);
          if (viewRef.current !== 'app') {
            setView('onboarding');
          }
          return;
        }
        console.error('Failed to load Supabase user profile:', error);
      }
    };

    void supabase.auth.getSession().then(({ data: { session } }) => {
      void handleSessionUser(session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      void handleSessionUser(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Ensure default shared community server exists once authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    void supabaseDb
      .ensureDefaultCommunityServer(authUser.uid)
      .then(() => {
        setSyncedServerIds((prev) =>
          prev.includes(DEFAULT_COMMUNITY_SERVER.id)
            ? prev
            : [...prev, DEFAULT_COMMUNITY_SERVER.id]
        );
      })
      .catch((error) => {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          return;
        }
        console.error('Failed to ensure community server:', error);
      });
  }, [authReady, authUser]);

  // Poll servers, members, friend relations, and DMs from Supabase
  useEffect(() => {
    if (!authReady || !authUser) return;
    const uid = authUser.uid;
    let cancelled = false;

    const refreshGlobal = async () => {
      try {
        const [srvList, memberList, relList, dmList] = await Promise.all([
          supabaseDb.listVisibleServers(),
          supabaseDb.listMembers(),
          supabaseDb.listFriendRelations(uid),
          supabaseDb.listDmMessages(uid),
        ]);
        if (cancelled) return;
        setSchemaMissing(false);

        const byId = new Map<string, DiscordServer>();
        byId.set(DEFAULT_COMMUNITY_SERVER.id, DEFAULT_COMMUNITY_SERVER);
        srvList.forEach((s) => byId.set(s.id, s));
        const mergedServers = Array.from(byId.values()).sort((a, b) => {
          if (a.id === DEFAULT_COMMUNITY_SERVER.id) return -1;
          if (b.id === DEFAULT_COMMUNITY_SERVER.id) return 1;
          return a.name.localeCompare(b.name);
        });
        setServers(mergedServers);
        setSyncedServerIds(mergedServers.map((s) => s.id));
        setMembers(memberList);
        setFriendRelations(relList);
        setDmMessages(
          dmList.sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id))
        );
      } catch (error) {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          return;
        }
        console.error('Supabase sync error:', error);
      }
    };

    void refreshGlobal();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshGlobal();
      }
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authReady, authUser]);

  // Poll messages in currently active server
  const activeMsgServerId =
    destination.kind === 'text' || destination.kind === 'voice'
      ? destination.serverId
      : activeServerId;

  useEffect(() => {
    if (
      !authReady ||
      !authUser ||
      !activeMsgServerId ||
      !syncedServerIds.includes(activeMsgServerId)
    ) {
      return;
    }

    let cancelled = false;
    const refreshMessages = async () => {
      try {
        const list = await supabaseDb.listServerMessages(activeMsgServerId);
        if (cancelled) return;
        list.sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
        setChannelMessages(list);
      } catch (error) {
        if (error instanceof MissingSchemaError) {
          setSchemaMissing(true);
          return;
        }
        console.error('Failed to load server messages:', error);
      }
    };

    void refreshMessages();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshMessages();
      }
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authReady, authUser, activeMsgServerId, syncedServerIds]);

  // Real microphone capture + level listener while connected in voice
  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    const cleanup = () => {
      voiceRtcRef.current?.setLocalAudioStream(null);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
        audioCtx = null;
      }
      setSelfSpeaking(false);
      setMicError(null);
    };

    if (!activeVoice) {
      cleanup();
      return cleanup;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('Your browser does not support microphone capture.');
      return cleanup;
    }

    let cancelled = false;
    void navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        setMicError(null);
        stream.getAudioTracks().forEach((track) => {
          track.enabled = !isMutedOrDeafenedRef.current;
        });
        micStreamRef.current = stream;
        voiceRtcRef.current?.setLocalAudioStream(stream);

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (isMutedOrDeafenedRef.current) {
            setSelfSpeaking(false);
          } else {
            analyser.getByteFrequencyData(buf);
            const avg = buf.reduce((a, b) => a + b, 0) / buf.length;
            setSelfSpeaking(avg > 12);
          }
          micRafRef.current = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        if (!cancelled) {
          setMicError(
            'Microphone access blocked or unavailable. Allow mic access so others can hear you.'
          );
        }
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [activeVoice?.serverId, activeVoice?.channelId, micRetryTick]);

  // Toggle mic track enabled immediately on Mute/Deafen without dropping WebRTC
  useEffect(() => {
    const enabled = !(isMuted || isDeafened);
    micStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
    if (!enabled) {
      setSelfSpeaking(false);
    }
    voiceRtcRef.current?.setDeafened(isDeafened);
    voiceRtcRef.current?.resumeAudioPlayback();
  }, [isMuted, isDeafened]);

  const selfUid = authUser?.uid ?? 'local_preview';

  // WebRTC Peer Mesh for live voice audio & screen share across users
  useEffect(() => {
    if (!activeVoice || !authUser) {
      voiceRtcRef.current?.destroy();
      voiceRtcRef.current = null;
      setRemoteSpeakingMap({});
      setRemoteScreenStreams({});
      setAudioPlaybackBlocked(false);
      return;
    }

    const manager = new VoiceWebRtcManager({
      roomId: `cadence_voice_${activeVoice.serverId}_${activeVoice.channelId}`,
      selfUid: authUser.uid,
      onRemoteVideoStream: (peerUid, stream) => {
        setRemoteScreenStreams((prev) => ({ ...prev, [peerUid]: stream }));
      },
      onRemoteVideoRemoved: (peerUid) => {
        setRemoteScreenStreams((prev) => {
          if (!(peerUid in prev)) return prev;
          const next = { ...prev };
          delete next[peerUid];
          return next;
        });
      },
      onRemoteSpeakingChange: (peerUid, speaking) => {
        setRemoteSpeakingMap((prev) => {
          if (Boolean(prev[peerUid]) === speaking) return prev;
          return { ...prev, [peerUid]: speaking };
        });
      },
      onPlaybackBlockedChange: (blocked) => {
        setAudioPlaybackBlocked(blocked);
      },
    });

    voiceRtcRef.current = manager;
    manager.setDeafened(isDeafened);
    if (micStreamRef.current) {
      manager.setLocalAudioStream(micStreamRef.current);
    }
    if (screenStream) {
      manager.setLocalScreenStream(screenStream);
    }

    const unlockPlayback = () => {
      manager.resumeAudioPlayback();
    };
    window.addEventListener('pointerdown', unlockPlayback, { passive: true });
    window.addEventListener('keydown', unlockPlayback, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockPlayback);
      window.removeEventListener('keydown', unlockPlayback);
      manager.destroy();
      if (voiceRtcRef.current === manager) {
        voiceRtcRef.current = null;
      }
      setRemoteSpeakingMap({});
      setRemoteScreenStreams({});
      setAudioPlaybackBlocked(false);
    };
  }, [activeVoice?.serverId, activeVoice?.channelId, authUser?.uid]);

  // Keep WebRTC peer list synced with active voice channel members
  useEffect(() => {
    if (!activeVoice || !voiceRtcRef.current) return;
    const peerUids = members
      .filter(
        (m) =>
          m.uid !== selfUid &&
          m.activeVoiceServerId === activeVoice.serverId &&
          m.activeVoiceChannelId === activeVoice.channelId
      )
      .map((m) => m.uid);
    voiceRtcRef.current.syncPeers(peerUids);
  }, [members, activeVoice, selfUid]);

  // Forward screen-share MediaStream updates to active WebRTC peers
  useEffect(() => {
    voiceRtcRef.current?.setLocalScreenStream(screenStream);
  }, [screenStream]);

  // WebRTC Peer connection for 1-on-1 DM calls
  useEffect(() => {
    if (!activeDmCall || !authUser) {
      dmRtcRef.current?.destroy();
      dmRtcRef.current = null;
      setDmRemoteVideoStream(null);
      return;
    }

    const dmRoom = `cadence_dm_${makeDmKey(authUser.uid, activeDmCall.peerUid)}`;
    const manager = new VoiceWebRtcManager({
      roomId: dmRoom,
      selfUid: authUser.uid,
      onRemoteVideoStream: (_peerUid, stream) => {
        setDmRemoteVideoStream(stream);
      },
      onRemoteVideoRemoved: () => {
        setDmRemoteVideoStream(null);
      },
      onRemoteSpeakingChange: () => undefined,
    });

    dmRtcRef.current = manager;
    manager.syncPeers([activeDmCall.peerUid]);
    if (dmCallStream) {
      manager.setLocalAudioStream(dmCallStream);
      if (activeDmCall.video) {
        manager.setLocalScreenStream(dmCallStream);
      }
    }

    return () => {
      manager.destroy();
      if (dmRtcRef.current === manager) {
        dmRtcRef.current = null;
      }
      setDmRemoteVideoStream(null);
    };
  }, [activeDmCall?.peerUid, authUser?.uid]);

  useEffect(() => {
    if (!dmRtcRef.current || !activeDmCall) return;
    dmRtcRef.current.setLocalAudioStream(dmCallStream);
    dmRtcRef.current.setLocalScreenStream(activeDmCall.video ? dmCallStream : null);
  }, [dmCallStream, activeDmCall?.video]);
  const selfMember: MemberPresence = useMemo(() => {
    const found = members.find((m) => m.uid === selfUid);
    if (found) return found;
    return {
      uid: selfUid,
      displayName: userProfile?.displayName ?? authUser?.displayName ?? 'You',
      username:
        userProfile?.username ??
        suggestUsernameFromName(
          authUser?.displayName ?? 'you',
          authUser?.email
        ),
      avatar: userProfile?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
      status: userProfile?.status ?? 'online',
      customStatus: userProfile?.customStatus ?? '',
      isDirectoryListed: true,
      activeVoiceServerId: activeVoice?.serverId ?? '',
      activeVoiceChannelId: activeVoice?.channelId ?? '',
      isMuted,
      isDeafened,
      isSharingScreen,
    };
  }, [
    members,
    selfUid,
    userProfile,
    authUser,
    activeVoice,
    isMuted,
    isDeafened,
    isSharingScreen,
  ]);

  const allMembersWithSelf = useMemo(() => {
    if (members.some((m) => m.uid === selfUid)) return members;
    return [selfMember, ...members];
  }, [members, selfMember, selfUid]);

  const dmPeers = useMemo(() => {
    const peerIds = new Set<string>();
    dmMessages.forEach((m) => {
      peerIds.add(m.fromUid === selfUid ? m.toUid : m.fromUid);
    });
    friendRelations
      .filter((r) => r.status === 'accepted')
      .forEach((r) => {
        peerIds.add(r.fromUid === selfUid ? r.toUid : r.fromUid);
      });
    return allMembersWithSelf.filter((m) => m.uid !== selfUid && peerIds.has(m.uid));
  }, [dmMessages, friendRelations, allMembersWithSelf, selfUid]);

  const handleSaveProfile = async (draft: OnboardingDraft) => {
    setOnboardingError(null);
    setIsSavingOnboarding(true);
    try {
      const uid = authUser?.uid ?? 'local_preview';
      const email = authUser?.email ?? 'member@cadence.chat';
      const payload = buildUserProfilePayload(uid, email, draft);

      if (authUser) {
        try {
          await supabaseDb.upsertUserProfile(payload);
          await supabaseDb.upsertMember({
            uid,
            displayName: payload.displayName,
            username: payload.username,
            avatar: payload.avatar,
            status: payload.status,
            customStatus: payload.customStatus,
            isDirectoryListed: true,
            activeVoiceServerId: activeVoice?.serverId ?? '',
            activeVoiceChannelId: activeVoice?.channelId ?? '',
            isMuted,
            isDeafened,
            isSharingScreen,
          });
          setSchemaMissing(false);
        } catch (err) {
          if (err instanceof MissingSchemaError) {
            setSchemaMissing(true);
          } else {
            throw err;
          }
        }
      }

      setUserProfile(payload);
      setView('app');
    } catch (error) {
      setOnboardingError(
        error instanceof Error ? error.message : 'Unable to save profile.'
      );
    } finally {
      setIsSavingOnboarding(false);
    }
  };

  const handleJoinVoice = (serverId: string, channelId: string) => {
    setNavMode('server');
    setActiveServerId(serverId);
    setDestination({ kind: 'voice', serverId, channelId });
    setActiveVoice({ serverId, channelId });
    setIsMobileSidebarOpen(false);
    playVoiceJoinCue(isDeafened);

    if (authUser) {
      void syncMemberPresence(authUser.uid, {
        activeVoiceServerId: serverId,
        activeVoiceChannelId: channelId,
      });
    }
  };

  const handleDisconnectVoice = () => {
    screenStream?.getTracks().forEach((t) => t.stop());
    setScreenStream(null);
    setIsSharingScreen(false);
    setActiveVoice(null);
    playVoiceLeaveCue(isDeafened);

    if (authUser) {
      void syncMemberPresence(authUser.uid, {
        activeVoiceServerId: '',
        activeVoiceChannelId: '',
        isSharingScreen: false,
      });
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (authUser) {
      void syncMemberPresence(authUser.uid, { isMuted: next });
    }
  };

  const handleToggleDeafen = () => {
    const nextDeafen = !isDeafened;
    const nextMute = nextDeafen ? true : isMuted;
    setIsDeafened(nextDeafen);
    setIsMuted(nextMute);
    if (authUser) {
      void syncMemberPresence(authUser.uid, {
        isDeafened: nextDeafen,
        isMuted: nextMute,
      });
    }
  };

  const handleToggleScreenShare = async () => {
    if (isSharingScreen) {
      screenStream?.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      setIsSharingScreen(false);
      if (authUser) {
        void syncMemberPresence(authUser.uid, { isSharingScreen: false });
      }
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) return;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setScreenStream(null);
        setIsSharingScreen(false);
        if (authUser) {
          void syncMemberPresence(authUser.uid, { isSharingScreen: false });
        }
      });
      setScreenStream(stream);
      setIsSharingScreen(true);
      if (authUser) {
        void syncMemberPresence(authUser.uid, { isSharingScreen: true });
      }
    } catch {
      // User cancelled screen picker
    }
  };

  const handleCreateServer = (name: string) => {
    const clean = name.trim().slice(0, ACCOUNT_LIMITS.SERVER_NAME_MAX);
    const words = clean.split(/\s+/).filter(Boolean);
    const shortCode =
      words.length >= 2
        ? `${words[0][0]}${words[1][0]}`.toUpperCase()
        : clean.slice(0, 2).toUpperCase();
    const id = `srv-${Date.now()}`;
    const inviteCode = generateInviteCode();
    const newSrv: DiscordServer = {
      id,
      ownerId: selfUid,
      name: clean,
      shortCode,
      isPublic: false,
      inviteCode,
      memberIds: [selfUid],
      textChannels: [
        { id: `tc-${Date.now()}`, name: 'general', topic: `${clean} general chat` },
      ],
      voiceChannels: [{ id: `vc-${Date.now()}`, name: 'General' }],
    };

    setServers((prev) => [...prev, newSrv]);
    setSyncedServerIds((prev) => (prev.includes(id) ? prev : [...prev, id]));

    if (authUser) {
      void supabaseDb.createServer(newSrv).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to create server:', err);
      });
    }

    setNavMode('server');
    setActiveServerId(id);
    setDestination({
      kind: 'text',
      serverId: id,
      channelId: newSrv.textChannels[0].id,
    });
  };

  const handleJoinServerByInvite = async (
    rawInput: string
  ): Promise<string | null> => {
    const code = extractInviteCode(rawInput);
    if (!code) {
      return 'Please enter a valid invite link or code.';
    }

    const existing = servers.find(
      (s) => s.inviteCode.toLowerCase() === code.toLowerCase()
    );
    if (existing) {
      setNavMode('server');
      setActiveServerId(existing.id);
      if (existing.textChannels[0]) {
        setDestination({
          kind: 'text',
          serverId: existing.id,
          channelId: existing.textChannels[0].id,
        });
      }
      return null;
    }

    if (!authUser) {
      return 'Sign in to join private servers via invite links.';
    }

    try {
      const joinedSrv = await supabaseDb.joinServerByInvite(code, authUser.uid);
      if (!joinedSrv) {
        return 'Invite code not found or expired.';
      }
      setServers((prev) =>
        prev.some((s) => s.id === joinedSrv.id) ? prev : [...prev, joinedSrv]
      );
      setSyncedServerIds((prev) =>
        prev.includes(joinedSrv.id) ? prev : [...prev, joinedSrv.id]
      );
      setNavMode('server');
      setActiveServerId(joinedSrv.id);
      if (joinedSrv.textChannels[0]) {
        setDestination({
          kind: 'text',
          serverId: joinedSrv.id,
          channelId: joinedSrv.textChannels[0].id,
        });
      }
      return null;
    } catch (err) {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      return 'Unable to join server with this invite right now.';
    }
  };

  // Auto-join pending ?invite=<code> once signed in and onboarded
  useEffect(() => {
    if (!authReady || !authUser || !userProfile?.onboardingCompleted) return;
    if (!pendingInviteCode) return;

    const code = pendingInviteCode;
    setPendingInviteCode(null);
    try {
      window.localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
      const url = new URL(window.location.href);
      if (url.searchParams.has('invite')) {
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore URL/storage errors
    }

    setView('app');
    void handleJoinServerByInvite(code);
  }, [authReady, authUser, userProfile?.onboardingCompleted, pendingInviteCode]);

  const handleCreateChannel = (name: string, topic: string) => {
    const srv = servers.find((s) => s.id === activeServerId);
    if (!srv || srv.ownerId !== selfUid) return;

    const cleanName = name.trim().slice(0, ACCOUNT_LIMITS.CHANNEL_NAME_MAX);
    const id = `${channelModalKind === 'voice' ? 'vc' : 'tc'}-${Date.now()}`;

    const nextText =
      channelModalKind === 'text'
        ? [
            ...srv.textChannels,
            {
              id,
              name: cleanName.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
              topic,
            },
          ]
        : srv.textChannels;

    const nextVoice =
      channelModalKind === 'voice'
        ? [...srv.voiceChannels, { id, name: cleanName }]
        : srv.voiceChannels;

    setServers((prev) =>
      prev.map((s) =>
        s.id === srv.id
          ? { ...s, textChannels: nextText, voiceChannels: nextVoice }
          : s
      )
    );

    if (authUser) {
      void supabaseDb
        .updateServerChannels(srv.id, nextText, nextVoice)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to update server channels:', err);
        });
    }

    if (channelModalKind === 'text') {
      setDestination({ kind: 'text', serverId: srv.id, channelId: id });
    } else {
      handleJoinVoice(srv.id, id);
    }
  };

  const handleSendServerMessage = (
    serverId: string,
    channelId: string,
    content: string
  ) => {
    const id = `msg-${Date.now()}`;
    const timestampLabel = formatNowLabel();
    const clean = content.trim().slice(0, ACCOUNT_LIMITS.MESSAGE_MAX);
    if (!clean) return;

    const msg: ChannelMessage = {
      id,
      serverId,
      channelId,
      authorId: selfUid,
      authorName: selfMember.displayName,
      authorUsername: selfMember.username,
      authorAvatar: selfMember.avatar,
      content: clean,
      timestampLabel,
      reactions: [],
      createdAtMs: Date.now(),
    };

    setChannelMessages((prev) => [...prev, msg]);

    if (authUser) {
      void supabaseDb.sendServerMessage(msg).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to send message:', err);
      });
    }
  };

  const handleDeleteServerMessage = (_serverId: string, messageId: string) => {
    setChannelMessages((prev) => prev.filter((m) => m.id !== messageId));
    if (authUser) {
      void supabaseDb.deleteServerMessage(messageId).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to delete message:', err);
      });
    }
  };

  const handleToggleChannelReaction = (
    _serverId: string,
    messageId: string,
    emoji: string
  ) => {
    const target = channelMessages.find((m) => m.id === messageId);
    if (!target) return;
    const nextReactions = toggleMessageReaction(target.reactions, emoji, selfUid);

    setChannelMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, reactions: nextReactions } : m
      )
    );

    if (authUser) {
      void supabaseDb
        .updateMessageReactions(messageId, nextReactions)
        .catch((err) => {
          if (err instanceof MissingSchemaError) setSchemaMissing(true);
          else console.error('Failed to toggle reaction:', err);
        });
    }
  };

  const handleSendFriendRequest = async (targetUid: string) => {
    if (!authUser) return;
    const id = makeDmKey(authUser.uid, targetUid);
    setFriendRelations((prev) =>
      prev.some((r) => r.id === id)
        ? prev
        : [...prev, { id, fromUid: authUser.uid, toUid: targetUid, status: 'pending' }]
    );
    try {
      await supabaseDb.createFriendRequest(id, authUser.uid, targetUid);
    } catch (err) {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      else console.error('Failed to send friend request:', err);
    }
  };

  const handleAcceptFriend = (relationId: string) => {
    if (!authUser) return;
    setFriendRelations((prev) =>
      prev.map((r) => (r.id === relationId ? { ...r, status: 'accepted' } : r))
    );
    void supabaseDb.acceptFriendRequest(relationId).catch((err) => {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      else console.error('Failed to accept friend:', err);
    });
  };

  const handleRemoveRelation = (relationId: string) => {
    if (!authUser) return;
    setFriendRelations((prev) => prev.filter((r) => r.id !== relationId));
    void supabaseDb.removeFriendRelation(relationId).catch((err) => {
      if (err instanceof MissingSchemaError) setSchemaMissing(true);
      else console.error('Failed to remove friend relation:', err);
    });
  };

  const handleSendDm = (peerUid: string, content: string) => {
    const id = `dm-${Date.now()}`;
    const dmKey = makeDmKey(selfUid, peerUid);
    const timestampLabel = formatNowLabel();
    const clean = content.trim().slice(0, ACCOUNT_LIMITS.MESSAGE_MAX);
    if (!clean) return;

    const dm: DirectMessage = {
      id,
      dmKey,
      fromUid: selfUid,
      toUid: peerUid,
      authorName: selfMember.displayName,
      authorAvatar: selfMember.avatar,
      content: clean,
      timestampLabel,
      createdAtMs: Date.now(),
    };

    setDmMessages((prev) => [...prev, dm]);

    if (authUser) {
      void supabaseDb.sendDmMessage(dm).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to send DM:', err);
      });
    }
  };

  const handleDeleteDmMessage = (messageId: string) => {
    setDmMessages((prev) => prev.filter((m) => m.id !== messageId));
    if (authUser) {
      void supabaseDb.deleteDmMessage(messageId).catch((err) => {
        if (err instanceof MissingSchemaError) setSchemaMissing(true);
        else console.error('Failed to delete DM:', err);
      });
    }
  };

  const handleEndDmCall = () => {
    dmCallStream?.getTracks().forEach((t) => t.stop());
    setDmCallStream(null);
    setActiveDmCall(null);
    playVoiceLeaveCue(isDeafened);
  };

  const handleStartDmCall = async (peerUid: string, withVideo: boolean) => {
    dmCallStream?.getTracks().forEach((t) => t.stop());
    setDmCallStream(null);

    if (
      activeDmCall &&
      activeDmCall.peerUid === peerUid &&
      activeDmCall.video === withVideo
    ) {
      handleEndDmCall();
      return;
    }

    setActiveDmCall({ peerUid, video: withVideo, muted: false });
    playVoiceJoinCue(isDeafened);

    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: withVideo,
      });
      setDmCallStream(stream);
    } catch {
      // Mic/camera permission unavailable or headless browser
    }
  };

  const handleToggleDmCallMute = () => {
    setActiveDmCall((prev) => {
      if (!prev) return null;
      const nextMuted = !prev.muted;
      dmCallStream?.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
      return { ...prev, muted: nextMuted };
    });
  };

  const handleChangeStatus = (nextStatus: PresenceStatus) => {
    setUserProfile((prev) =>
      prev
        ? { ...prev, status: nextStatus }
        : {
            uid: selfUid,
            email: authUser?.email ?? 'member@cadence.chat',
            displayName: selfMember.displayName,
            username: selfMember.username,
            avatar: selfMember.avatar,
            status: nextStatus,
            customStatus: selfMember.customStatus,
            onboardingCompleted: true,
          }
    );

    if (authUser) {
      if (userProfile) {
        void supabaseDb
          .updateUserFields(authUser.uid, { status: nextStatus })
          .catch((err) => {
            if (err instanceof MissingSchemaError) setSchemaMissing(true);
            else console.error('Failed to update status:', err);
          });
      }
      void syncMemberPresence(authUser.uid, { status: nextStatus });
    }
  };

  const handleChangeCustomStatus = (nextCustomStatus: string) => {
    const clean = nextCustomStatus
      .trim()
      .slice(0, ACCOUNT_LIMITS.CUSTOM_STATUS_MAX);
    setUserProfile((prev) =>
      prev
        ? { ...prev, customStatus: clean }
        : {
            uid: selfUid,
            email: authUser?.email ?? 'member@cadence.chat',
            displayName: selfMember.displayName,
            username: selfMember.username,
            avatar: selfMember.avatar,
            status: selfMember.status,
            customStatus: clean,
            onboardingCompleted: true,
          }
    );

    if (authUser) {
      if (userProfile) {
        void supabaseDb
          .updateUserFields(authUser.uid, { customStatus: clean })
          .catch((err) => {
            if (err instanceof MissingSchemaError) setSchemaMissing(true);
            else console.error('Failed to update custom status:', err);
          });
      }
      void syncMemberPresence(authUser.uid, { customStatus: clean });
    }
  };

  const handleSignOut = async () => {
    if (authUser) {
      await syncMemberPresence(authUser.uid, {
        status: 'offline',
        activeVoiceServerId: '',
        activeVoiceChannelId: '',
        isSharingScreen: false,
      });
    }
    await supabase.auth.signOut();
    setView('landing');
  };

  const initialDraft: OnboardingDraft = useMemo(() => {
    const defaultName =
      authUser?.displayName?.trim().slice(0, ACCOUNT_LIMITS.DISPLAY_NAME_MAX) ||
      'New Member';
    return {
      displayName: userProfile?.displayName ?? defaultName,
      username:
        userProfile?.username ??
        suggestUsernameFromName(defaultName, authUser?.email),
      avatar: userProfile?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
      status: userProfile?.status ?? 'online',
      customStatus: userProfile?.customStatus ?? '',
    };
  }, [userProfile, authUser]);

  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(authUser)}
        hasCompletedOnboarding={Boolean(userProfile?.onboardingCompleted)}
        onPrimaryAction={() => {
          if (!authUser) {
            setView('auth');
          } else if (!userProfile?.onboardingCompleted) {
            setView('onboarding');
          } else {
            setView('app');
          }
        }}
        onSignInAction={() => setView('auth')}
      />
    );
  }

  if (view === 'auth') {
    return <AuthView onBackToLanding={() => setView('landing')} />;
  }

  if (view === 'onboarding') {
    return (
      <OnboardingFlow
        initialDraft={initialDraft}
        email={authUser?.email ?? 'account@cadence.chat'}
        isSubmitting={isSavingOnboarding}
        submitError={
          schemaMissing
            ? 'Supabase tables are not created yet. Run supabase/schema.sql in your Supabase SQL Editor first.'
            : onboardingError
        }
        onComplete={handleSaveProfile}
        onSignOut={authUser ? () => void handleSignOut() : undefined}
      />
    );
  }

  const activeServer =
    servers.find((s) => s.id === activeServerId) ?? servers[0] ?? null;

  const activeVoiceServer = activeVoice
    ? servers.find((s) => s.id === activeVoice.serverId)
    : null;
  const activeVoiceChannel = activeVoiceServer?.voiceChannels.find(
    (v) => v.id === activeVoice?.channelId
  );

  const existingPeerUids = new Set(
    friendRelations.map((r) => (r.fromUid === selfUid ? r.toUid : r.fromUid))
  );

  const acceptedFriends = friendRelations
    .filter((r) => r.status === 'accepted')
    .map((r) => (r.fromUid === selfUid ? r.toUid : r.fromUid));
  const friendMembers = allMembersWithSelf.filter((m) =>
    acceptedFriends.includes(m.uid)
  );
  const inspectedMember = inspectedMemberUid
    ? allMembersWithSelf.find((m) => m.uid === inspectedMemberUid) ?? null
    : null;
  const serverMembers =
    navMode === 'home'
      ? allMembersWithSelf
      : filterServerMembers(allMembersWithSelf, activeServer);

  const activeDmPeer: MemberPresence | null =
    destination.kind === 'dm'
      ? allMembersWithSelf.find((m) => m.uid === destination.peerUid) ?? null
      : null;

  const renderCenter = () => {
    if (destination.kind === 'friends') {
      return (
        <FriendsView
          selfUid={selfUid}
          members={allMembersWithSelf}
          relations={friendRelations}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onInspectMember={(member) => setInspectedMemberUid(member.uid)}
          onAcceptFriend={handleAcceptFriend}
          onRemoveRelation={handleRemoveRelation}
          onOpenAddFriend={() => setIsAddFriendOpen(true)}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        />
      );
    }

    if (destination.kind === 'dm') {
      const peer = activeDmPeer;
      const key = makeDmKey(selfUid, destination.peerUid);
      const msgs: DisplayMessage[] = dmMessages
        .filter((m) => m.dmKey === key)
        .map((m) => ({
          id: m.id,
          authorUid: m.fromUid,
          authorName: m.authorName,
          authorAvatar: m.authorAvatar,
          content: m.content,
          timestampLabel: m.timestampLabel,
        }));

      const callForThisPeer =
        activeDmCall && activeDmCall.peerUid === destination.peerUid
          ? { video: activeDmCall.video, muted: activeDmCall.muted }
          : null;

      return (
        <ChatPanel
          mode="dm"
          title={peer?.username ?? 'direct-message'}
          subtitle={peer?.displayName}
          conversationKey={key}
          peer={peer}
          messages={msgs}
          selfUid={selfUid}
          onSendMessage={(content) => handleSendDm(destination.peerUid, content)}
          onDeleteMessage={handleDeleteDmMessage}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
          onInspectAuthor={(uid) => setInspectedMemberUid(uid)}
          activeDmCall={callForThisPeer}
          dmVideoStream={
            dmRemoteVideoStream ?? (callForThisPeer?.video ? dmCallStream : null)
          }
          onStartDmCall={(withVideo) =>
            void handleStartDmCall(destination.peerUid, withVideo)
          }
          onToggleDmCallMute={handleToggleDmCallMute}
          onEndDmCall={handleEndDmCall}
          onJoinInvite={handleJoinServerByInvite}
        />
      );
    }

    if (destination.kind === 'voice') {
      const srv = servers.find((s) => s.id === destination.serverId);
      const vc = srv?.voiceChannels.find((v) => v.id === destination.channelId);
      const connected = allMembersWithSelf.filter(
        (m) =>
          m.activeVoiceServerId === destination.serverId &&
          m.activeVoiceChannelId === destination.channelId
      );
      const remoteScreenShares = Object.entries(remoteScreenStreams).map(
        ([uid, stream]) => ({
          uid,
          displayName:
            allMembersWithSelf.find((m) => m.uid === uid)?.displayName ??
            'Member',
          stream,
        })
      );
      const voiceChatMsgs: DisplayMessage[] = channelMessages
        .filter((m) => m.channelId === destination.channelId)
        .map((m) => ({
          id: m.id,
          authorUid: m.authorId,
          authorName: m.authorName,
          authorUsername: m.authorUsername,
          authorAvatar: m.authorAvatar,
          content: m.content,
          timestampLabel: m.timestampLabel,
          reactions: m.reactions,
        }));

      return (
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <VoiceRoomView
            serverName={srv?.name ?? 'Server'}
            channelName={vc?.name ?? 'Voice'}
            connectedMembers={connected}
            selfUid={selfUid}
            selfSpeaking={selfSpeaking}
            speakingUids={remoteSpeakingMap}
            isMuted={isMuted}
            isDeafened={isDeafened}
            isSharingScreen={isSharingScreen}
            screenStream={screenStream}
            remoteScreenShares={remoteScreenShares}
            micError={micError}
            onRetryMic={() => setMicRetryTick((n) => n + 1)}
            audioPlaybackBlocked={audioPlaybackBlocked}
            onEnableAudio={() => voiceRtcRef.current?.resumeAudioPlayback()}
            onToggleMute={handleToggleMute}
            onToggleDeafen={handleToggleDeafen}
            onToggleScreenShare={() => void handleToggleScreenShare()}
            onDisconnect={handleDisconnectVoice}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            isChatOpen={isVoiceChatOpen}
            onToggleChat={() => setIsVoiceChatOpen((v) => !v)}
            isMembersOpen={isRightPanelOpen}
            onToggleMembers={() => setIsRightPanelOpen((v) => !v)}
            onInspectMember={(member) => setInspectedMemberUid(member.uid)}
          />
          {isVoiceChatOpen && (
            <div className="hidden h-full w-80 shrink-0 border-l-2 border-[#11131C] md:flex md:flex-col">
              <ChatPanel
                mode="channel"
                title={vc?.name ?? 'voice-chat'}
                messages={voiceChatMsgs}
                selfUid={selfUid}
                onSendMessage={(content) =>
                  handleSendServerMessage(
                    destination.serverId,
                    destination.channelId,
                    content
                  )
                }
                onDeleteMessage={(msgId) =>
                  handleDeleteServerMessage(destination.serverId, msgId)
                }
                onToggleReaction={(msgId, emoji) =>
                  handleToggleChannelReaction(
                    destination.serverId,
                    msgId,
                    emoji
                  )
                }
                onInspectAuthor={(uid) => setInspectedMemberUid(uid)}
                onJoinInvite={handleJoinServerByInvite}
              />
            </div>
          )}
        </div>
      );
    }

    const srv = servers.find((s) => s.id === destination.serverId);
    const tc = srv?.textChannels.find((t) => t.id === destination.channelId);
    const msgs: DisplayMessage[] = channelMessages
      .filter((m) => m.channelId === destination.channelId)
      .map((m) => ({
        id: m.id,
        authorUid: m.authorId,
        authorName: m.authorName,
        authorUsername: m.authorUsername,
        authorAvatar: m.authorAvatar,
        content: m.content,
        timestampLabel: m.timestampLabel,
        reactions: m.reactions,
      }));

    return (
      <ChatPanel
        mode="channel"
        title={tc?.name ?? 'general'}
        subtitle={tc?.topic}
        conversationKey={`${destination.serverId}_${destination.channelId}`}
        messages={msgs}
        selfUid={selfUid}
        onSendMessage={(content) =>
          handleSendServerMessage(
            destination.serverId,
            destination.channelId,
            content
          )
        }
        onDeleteMessage={(msgId) =>
          handleDeleteServerMessage(destination.serverId, msgId)
        }
        onToggleReaction={(msgId, emoji) =>
          handleToggleChannelReaction(destination.serverId, msgId, emoji)
        }
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        isRightPanelOpen={isRightPanelOpen}
        onToggleRightPanel={() => setIsRightPanelOpen((v) => !v)}
        onInspectAuthor={(uid) => setInspectedMemberUid(uid)}
        onJoinInvite={handleJoinServerByInvite}
      />
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#DCE0FF] text-[#11131C]">
      {/* Desktop Left Rail + Sidebar (stays visible on medium/narrow desktop like Discord) */}
      <div className="hidden h-full md:flex">
        <ServerRail
          servers={servers}
          members={allMembersWithSelf}
          activeServerId={activeServer?.id ?? null}
          isHomeActive={navMode === 'home'}
          onSelectHome={() => {
            setNavMode('home');
            setDestination({ kind: 'friends' });
          }}
          onSelectServer={(srvId) => {
            setNavMode('server');
            setActiveServerId(srvId);
            const target = servers.find((s) => s.id === srvId);
            if (target?.textChannels[0]) {
              setDestination({
                kind: 'text',
                serverId: srvId,
                channelId: target.textChannels[0].id,
              });
            }
          }}
          onOpenCreateServer={() => setIsCreateServerOpen(true)}
        />
        <ChannelSidebar
          mode={navMode}
          server={activeServer}
          destination={destination}
          members={allMembersWithSelf}
          dmPeers={dmPeers}
          selfMember={selfMember}
          activeVoiceServerName={activeVoiceServer?.name ?? null}
          activeVoiceChannelName={activeVoiceChannel?.name ?? null}
          onSelectFriends={() => {
            setNavMode('home');
            setDestination({ kind: 'friends' });
          }}
          onSelectDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onSelectTextChannel={(srvId, chId) => {
            setNavMode('server');
            setDestination({ kind: 'text', serverId: srvId, channelId: chId });
          }}
          onJoinVoiceChannel={handleJoinVoice}
          onCreateChannel={(kind) => setChannelModalKind(kind)}
          canManageServer={Boolean(
            activeServer && activeServer.ownerId === selfUid
          )}
          onToggleMute={handleToggleMute}
          onToggleDeafen={handleToggleDeafen}
          onDisconnectVoice={handleDisconnectVoice}
          onOpenQuickSearch={() => setIsQuickSearchOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenLanding={() => setView('landing')}
          onChangeStatus={handleChangeStatus}
          onChangeCustomStatus={handleChangeCustomStatus}
          onOpenInvite={() => setIsInviteModalOpen(true)}
          onSignOut={() => void handleSignOut()}
        />
      </div>

      {/* Mobile Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="relative z-10 flex h-full">
            <ServerRail
              servers={servers}
              members={allMembersWithSelf}
              activeServerId={activeServer?.id ?? null}
              isHomeActive={navMode === 'home'}
              onSelectHome={() => {
                setNavMode('home');
                setDestination({ kind: 'friends' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectServer={(srvId) => {
                setNavMode('server');
                setActiveServerId(srvId);
                const target = servers.find((s) => s.id === srvId);
                if (target?.textChannels[0]) {
                  setDestination({
                    kind: 'text',
                    serverId: srvId,
                    channelId: target.textChannels[0].id,
                  });
                }
                setIsMobileSidebarOpen(false);
              }}
              onOpenCreateServer={() => {
                setIsMobileSidebarOpen(false);
                setIsCreateServerOpen(true);
              }}
            />
            <ChannelSidebar
              mode={navMode}
              server={activeServer}
              destination={destination}
              members={allMembersWithSelf}
              dmPeers={dmPeers}
              selfMember={selfMember}
              activeVoiceServerName={activeVoiceServer?.name ?? null}
              activeVoiceChannelName={activeVoiceChannel?.name ?? null}
              onSelectFriends={() => {
                setNavMode('home');
                setDestination({ kind: 'friends' });
                setIsMobileSidebarOpen(false);
              }}
              onSelectDm={(peerUid) => {
                setNavMode('home');
                setDestination({ kind: 'dm', peerUid });
                setIsMobileSidebarOpen(false);
              }}
              onSelectTextChannel={(srvId, chId) => {
                setNavMode('server');
                setDestination({ kind: 'text', serverId: srvId, channelId: chId });
                setIsMobileSidebarOpen(false);
              }}
              onJoinVoiceChannel={handleJoinVoice}
              onCreateChannel={(kind) => {
                setIsMobileSidebarOpen(false);
                setChannelModalKind(kind);
              }}
              canManageServer={Boolean(
                activeServer && activeServer.ownerId === selfUid
              )}
              onToggleMute={handleToggleMute}
              onToggleDeafen={handleToggleDeafen}
              onDisconnectVoice={handleDisconnectVoice}
              onOpenQuickSearch={() => {
                setIsMobileSidebarOpen(false);
                setIsQuickSearchOpen(true);
              }}
              onOpenSettings={() => {
                setIsMobileSidebarOpen(false);
                setIsSettingsOpen(true);
              }}
              onOpenLanding={() => {
                setIsMobileSidebarOpen(false);
                setView('landing');
              }}
              onChangeStatus={handleChangeStatus}
              onChangeCustomStatus={handleChangeCustomStatus}
              onOpenInvite={() => {
                setIsMobileSidebarOpen(false);
                setIsInviteModalOpen(true);
              }}
              onSignOut={() => {
                setIsMobileSidebarOpen(false);
                void handleSignOut();
              }}
            />
          </div>
        </div>
      )}

      {/* Center Content */}
      <main className="relative flex min-w-0 flex-1 overflow-hidden">
        {renderCenter()}
      </main>

      {/* Right Active Now / DM Profile / Members Sidebar */}
      {isRightPanelOpen && (
        <div className="fixed inset-y-0 right-0 z-30 flex lg:static lg:z-auto">
          <RightPanel
            mode={
              navMode === 'home'
                ? destination.kind === 'dm'
                  ? 'dm'
                  : 'friends'
                : 'server'
            }
            members={serverMembers}
            servers={servers}
            selfUid={selfUid}
            dmPeer={activeDmPeer}
            relations={friendRelations}
            onSendFriendRequest={handleSendFriendRequest}
            onAcceptFriend={handleAcceptFriend}
            onRemoveRelation={handleRemoveRelation}
            onSelectServer={(srvId) => {
              setNavMode('server');
              setActiveServerId(srvId);
              const target = servers.find((s) => s.id === srvId);
              if (target?.textChannels[0]) {
                setDestination({
                  kind: 'text',
                  serverId: srvId,
                  channelId: target.textChannels[0].id,
                });
              }
            }}
            onJoinVoice={handleJoinVoice}
            onInspectMember={(member) => setInspectedMemberUid(member.uid)}
            onCloseMobile={() => setIsRightPanelOpen(false)}
          />
        </div>
      )}

      {/* Modals & Profile Popovers */}
      {channelModalKind && activeServer && (
        <CreateChannelModal
          kind={channelModalKind}
          serverName={activeServer.name}
          onClose={() => setChannelModalKind(null)}
          onCreate={handleCreateChannel}
        />
      )}

      {isCreateServerOpen && (
        <CreateServerModal
          onClose={() => setIsCreateServerOpen(false)}
          onCreate={handleCreateServer}
          onJoinByInvite={handleJoinServerByInvite}
        />
      )}

      {isInviteModalOpen && activeServer && (
        <ServerInviteModal
          server={activeServer}
          friends={friendMembers}
          onSendDmInvite={(peerUid, inviteUrl) =>
            handleSendDm(
              peerUid,
              `Join my Cadence server "${activeServer.name}": ${inviteUrl}`
            )
          }
          onClose={() => setIsInviteModalOpen(false)}
        />
      )}

      {inspectedMember && (
        <MemberProfileCard
          member={inspectedMember}
          selfUid={selfUid}
          servers={servers}
          relations={friendRelations}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptFriend={handleAcceptFriend}
          onRemoveRelation={handleRemoveRelation}
          onSendQuickDm={(peerUid, content) => {
            handleSendDm(peerUid, content);
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onOpenDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
          onOpenEditProfile={() => setIsSettingsOpen(true)}
          onClose={() => setInspectedMemberUid(null)}
        />
      )}

      {isAddFriendOpen && (
        <AddFriendModal
          selfUid={selfUid}
          members={allMembersWithSelf}
          existingPeerUids={existingPeerUids}
          onSendRequest={handleSendFriendRequest}
          onClose={() => setIsAddFriendOpen(false)}
        />
      )}

      {isQuickSearchOpen && (
        <QuickSearchModal
          servers={servers}
          members={allMembersWithSelf}
          selfUid={selfUid}
          onClose={() => setIsQuickSearchOpen(false)}
          onJumpChannel={(srvId, chId, kind) => {
            setNavMode('server');
            setActiveServerId(srvId);
            if (kind === 'voice') {
              handleJoinVoice(srvId, chId);
            } else {
              setDestination({ kind: 'text', serverId: srvId, channelId: chId });
            }
          }}
          onJumpDm={(peerUid) => {
            setNavMode('home');
            setDestination({ kind: 'dm', peerUid });
          }}
        />
      )}

      {isSettingsOpen && (
        <UserSettingsModal
          profile={
            userProfile ?? {
              uid: selfUid,
              email: authUser?.email ?? 'member@cadence.chat',
              displayName: selfMember.displayName,
              username: selfMember.username,
              avatar: selfMember.avatar,
              status: selfMember.status,
              customStatus: selfMember.customStatus,
              onboardingCompleted: true,
            }
          }
          onSave={handleSaveProfile}
          onSignOut={() => {
            setIsSettingsOpen(false);
            void handleSignOut();
          }}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </div>
  );
}
