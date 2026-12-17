import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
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
  resolvePendingTimestampMs,
  suggestUsernameFromName,
  toggleMessageReaction,
} from './utils/onboardingValidation';
import { playVoiceJoinCue, playVoiceLeaveCue } from './utils/audioSynth';
import { OperationType, auth, db, handleFirestoreError } from './lib/firebase';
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
  const [firebaseUser, setFirebaseUser] = useState<{
    uid: string;
    email: string;
    displayName?: string;
  } | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isSavingOnboarding, setIsSavingOnboarding] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  // Real Firestore-synced state (NO fake users!)
  const [servers, setServers] = useState<DiscordServer[]>([
    DEFAULT_COMMUNITY_SERVER,
  ]);
  const [syncedServerIds, setSyncedServerIds] = useState<string[]>([]);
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

  const viewRef = useRef<AppView>(view);
  viewRef.current = view;
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);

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
    const memberPath = `members/${uid}`;
    try {
      await updateDoc(doc(db, 'members', uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, memberPath);
    }
  };

  // Auth Gate with Supabase
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setAuthReady(true);
      const user = session?.user;
      if (user) {
        const adaptedUser = {
          uid: user.id,
          email: user.email ?? '',
          displayName: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'User',
        } as any;
        setFirebaseUser(adaptedUser);
      } else {
        setFirebaseUser(null);
        setUserProfile(null);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setAuthReady(true);
      const user = session?.user;
      if (!user) {
        setFirebaseUser(null);
        setUserProfile(null);
        setSyncedServerIds([]);
        setMembers([]);
        setChannelMessages([]);
        setDmMessages([]);
        setFriendRelations([]);
        return;
      }

      const adaptedUser = {
        uid: user.id,
        email: user.email ?? '',
        displayName: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'User',
      } as any;
      setFirebaseUser(adaptedUser);

      const userPath = `users/${user.id}`;
      let snap;
      try {
        snap = await getDoc(doc(db, 'users', user.id));
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, userPath);
        return;
      }

      if (snap.exists()) {
        const raw = snap.data() as Partial<UserProfile> & Record<string, unknown>;
        const cleanDisplayName =
          typeof raw.displayName === 'string' ? raw.displayName.trim() : '';
        const cleanUsername =
          typeof raw.username === 'string' ? raw.username.trim().toLowerCase() : '';
        const cleanAvatar = typeof raw.avatar === 'string' ? raw.avatar.trim() : '';
        const validStatus =
          raw.status === 'online' ||
          raw.status === 'idle' ||
          raw.status === 'dnd' ||
          raw.status === 'offline'
            ? raw.status
            : 'online';

        const hasValidDiscordProfile =
          raw.onboardingCompleted === true &&
          cleanDisplayName.length >= ACCOUNT_LIMITS.DISPLAY_NAME_MIN &&
          cleanUsername.length >= ACCOUNT_LIMITS.USERNAME_MIN &&
          ACCOUNT_LIMITS.USERNAME_PATTERN.test(cleanUsername) &&
          cleanAvatar.length > 0;

        if (hasValidDiscordProfile) {
          const profile: UserProfile = {
            uid: user.id,
            email:
              typeof raw.email === 'string' && raw.email.trim().length >= 3
                ? raw.email.trim().slice(0, 200)
                : (user.email ?? 'member@cadence.chat').slice(0, 200),
            displayName: cleanDisplayName.slice(0, ACCOUNT_LIMITS.DISPLAY_NAME_MAX),
            username: cleanUsername.slice(0, ACCOUNT_LIMITS.USERNAME_MAX),
            avatar: cleanAvatar.slice(0, 300),
            status: validStatus,
            customStatus:
              typeof raw.customStatus === 'string'
                ? raw.customStatus.slice(0, ACCOUNT_LIMITS.CUSTOM_STATUS_MAX)
                : '',
            onboardingCompleted: true,
          };
          setUserProfile(profile);
          if (viewRef.current === 'auth' || viewRef.current === 'onboarding') {
            setView('app');
          }
          const memberPath = `members/${user.id}`;
          try {
            await setDoc(doc(db, 'members', user.id), {
              uid: user.id,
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
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, memberPath);
          }
        } else {
          setUserProfile(null);
          if (viewRef.current !== 'app') {
            setView('onboarding');
          }
        }
      } else {
        setUserProfile(null);
        if (viewRef.current !== 'app') {
          setView('onboarding');
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Ensure default shared community server exists once authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const srvRef = doc(db, 'servers', DEFAULT_COMMUNITY_SERVER.id);
    const srvPath = `servers/${DEFAULT_COMMUNITY_SERVER.id}`;
    void getDoc(srvRef)
      .then((snap) => {
        if (!snap.exists()) {
          return setDoc(srvRef, {
            ...DEFAULT_COMMUNITY_SERVER,
            ownerId: firebaseUser.uid,
            memberIds: [firebaseUser.uid],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return undefined;
      })
      .then(() => {
        setSyncedServerIds((prev) =>
          prev.includes(DEFAULT_COMMUNITY_SERVER.id)
            ? prev
            : [...prev, DEFAULT_COMMUNITY_SERVER.id]
        );
      })
      .catch((error) => {
        handleFirestoreError(error, OperationType.WRITE, srvPath);
      });
  }, [authReady, firebaseUser]);

  // Listen ONLY to shared community server, servers user joined, and servers user owns
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const srvPath = 'servers';

    const mapServer = (
      docId: string,
      raw: Record<string, unknown>
    ): DiscordServer => ({
      id: String(raw.id ?? docId),
      ownerId: String(raw.ownerId ?? ''),
      name: String(raw.name ?? 'Server'),
      shortCode: String(raw.shortCode ?? 'SV'),
      isPublic: Boolean(raw.isPublic),
      inviteCode: String(raw.inviteCode ?? 'cadence-lounge'),
      memberIds: Array.isArray(raw.memberIds)
        ? raw.memberIds.map((id) => String(id))
        : [],
      textChannels: Array.isArray(raw.textChannels) ? raw.textChannels : [],
      voiceChannels: Array.isArray(raw.voiceChannels) ? raw.voiceChannels : [],
    });

    let defaultDoc: DiscordServer | null = null;
    let memberList: DiscordServer[] = [];
    let ownerList: DiscordServer[] = [];

    const mergeServers = () => {
      const byId = new Map<string, DiscordServer>();
      byId.set(DEFAULT_COMMUNITY_SERVER.id, DEFAULT_COMMUNITY_SERVER);
      if (defaultDoc) byId.set(defaultDoc.id, defaultDoc);
      memberList.forEach((s) => byId.set(s.id, s));
      ownerList.forEach((s) => byId.set(s.id, s));

      const merged = Array.from(byId.values()).sort((a, b) => {
        if (a.id === DEFAULT_COMMUNITY_SERVER.id) return -1;
        if (b.id === DEFAULT_COMMUNITY_SERVER.id) return 1;
        return a.name.localeCompare(b.name);
      });

      setServers(merged);
      setSyncedServerIds(merged.map((s) => s.id));
    };

    const unsubDefault = onSnapshot(
      doc(db, srvPath, DEFAULT_COMMUNITY_SERVER.id),
      (snap) => {
        if (snap.exists()) {
          defaultDoc = mapServer(
            snap.id,
            snap.data() as Record<string, unknown>
          );
          mergeServers();
        }
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.GET,
          `${srvPath}/${DEFAULT_COMMUNITY_SERVER.id}`
        );
      }
    );

    const unsubMember = onSnapshot(
      query(
        collection(db, srvPath),
        where('memberIds', 'array-contains', uid),
        limit(25)
      ),
      (snap) => {
        memberList = snap.docs.map((d) =>
          mapServer(d.id, d.data() as Record<string, unknown>)
        );
        mergeServers();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, srvPath);
      }
    );

    const unsubOwner = onSnapshot(
      query(collection(db, srvPath), where('ownerId', '==', uid), limit(25)),
      (snap) => {
        ownerList = snap.docs.map((d) =>
          mapServer(d.id, d.data() as Record<string, unknown>)
        );
        mergeServers();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, srvPath);
      }
    );

    return () => {
      unsubDefault();
      unsubMember();
      unsubOwner();
    };
  }, [authReady, firebaseUser]);

  // Listen to real registered members directory & voice presence
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const membersPath = 'members';
    const q = query(
      collection(db, membersPath),
      where('isDirectoryListed', '==', true),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        const next: MemberPresence[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            uid: String(raw.uid ?? d.id),
            displayName: String(raw.displayName ?? 'Member'),
            username: String(raw.username ?? 'member'),
            avatar: String(raw.avatar ?? CARTOON_AVATAR_PRESETS[0].image),
            status: (raw.status ?? 'online') as MemberPresence['status'],
            customStatus: String(raw.customStatus ?? ''),
            isDirectoryListed: Boolean(raw.isDirectoryListed),
            activeVoiceServerId: String(raw.activeVoiceServerId ?? ''),
            activeVoiceChannelId: String(raw.activeVoiceChannelId ?? ''),
            isMuted: Boolean(raw.isMuted),
            isDeafened: Boolean(raw.isDeafened),
            isSharingScreen: Boolean(raw.isSharingScreen),
          };
        });
        setMembers(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );
  }, [authReady, firebaseUser]);

  // Listen to messages in currently active server
  const activeMsgServerId =
    destination.kind === 'text' || destination.kind === 'voice'
      ? destination.serverId
      : activeServerId;

  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !activeMsgServerId ||
      !syncedServerIds.includes(activeMsgServerId)
    ) {
      return;
    }
    const msgPath = `servers/${activeMsgServerId}/messages`;
    const q = query(collection(db, msgPath), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const list: ChannelMessage[] = snap.docs.map((d) => {
          const raw = d.data();
          const msgId = String(raw.id ?? d.id);
          const createdAtMs = resolvePendingTimestampMs(msgId, raw.createdAt);
          return {
            id: msgId,
            serverId: String(raw.serverId ?? activeMsgServerId),
            channelId: String(raw.channelId ?? ''),
            authorId: String(raw.authorId ?? ''),
            authorName: String(raw.authorName ?? 'Member'),
            authorUsername: String(raw.authorUsername ?? 'member'),
            authorAvatar: String(raw.authorAvatar ?? CARTOON_AVATAR_PRESETS[0].image),
            content: String(raw.content ?? ''),
            timestampLabel: String(raw.timestampLabel ?? ''),
            reactions: Array.isArray(raw.reactions) ? raw.reactions : [],
            createdAtMs,
          };
        });
        list.sort(
          (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id)
        );
        setChannelMessages(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, msgPath);
      }
    );
  }, [authReady, firebaseUser, activeMsgServerId, syncedServerIds]);

  // Listen to real Friend Relations (incoming + outgoing)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const relPath = 'friendRequests';

    const mapDoc = (d: { id: string; data: () => Record<string, unknown> }): FriendRelation => {
      const raw = d.data();
      return {
        id: String(raw.id ?? d.id),
        fromUid: String(raw.fromUid ?? ''),
        toUid: String(raw.toUid ?? ''),
        status: (raw.status ?? 'pending') as FriendRelation['status'],
      };
    };

    let fromList: FriendRelation[] = [];
    let toList: FriendRelation[] = [];
    const merge = () => {
      const map = new Map<string, FriendRelation>();
      [...fromList, ...toList].forEach((r) => map.set(r.id, r));
      setFriendRelations(Array.from(map.values()));
    };

    const unsubFrom = onSnapshot(
      query(collection(db, relPath), where('fromUid', '==', uid), limit(50)),
      (snap) => {
        fromList = snap.docs.map(mapDoc);
        merge();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, relPath)
    );

    const unsubTo = onSnapshot(
      query(collection(db, relPath), where('toUid', '==', uid), limit(50)),
      (snap) => {
        toList = snap.docs.map(mapDoc);
        merge();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, relPath)
    );

    return () => {
      unsubFrom();
      unsubTo();
    };
  }, [authReady, firebaseUser]);

  // Listen to Direct Messages (sent + received)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const dmPath = 'dmMessages';

    const mapDm = (d: { id: string; data: () => Record<string, unknown> }): DirectMessage => {
      const raw = d.data();
      const dmId = String(raw.id ?? d.id);
      return {
        id: dmId,
        dmKey: String(raw.dmKey ?? ''),
        fromUid: String(raw.fromUid ?? ''),
        toUid: String(raw.toUid ?? ''),
        authorName: String(raw.authorName ?? 'Member'),
        authorAvatar: String(raw.authorAvatar ?? CARTOON_AVATAR_PRESETS[0].image),
        content: String(raw.content ?? ''),
        timestampLabel: String(raw.timestampLabel ?? ''),
        createdAtMs: resolvePendingTimestampMs(dmId, raw.createdAt),
      };
    };

    let sent: DirectMessage[] = [];
    let received: DirectMessage[] = [];
    const merge = () => {
      const map = new Map<string, DirectMessage>();
      [...sent, ...received].forEach((m) => map.set(m.id, m));
      const all = Array.from(map.values()).sort(
        (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id)
      );
      setDmMessages(all);
    };

    const unsubSent = onSnapshot(
      query(collection(db, dmPath), where('fromUid', '==', uid), limit(80)),
      (snap) => {
        sent = snap.docs.map(mapDm);
        merge();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, dmPath)
    );

    const unsubRecv = onSnapshot(
      query(collection(db, dmPath), where('toUid', '==', uid), limit(80)),
      (snap) => {
        received = snap.docs.map(mapDm);
        merge();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, dmPath)
    );

    return () => {
      unsubSent();
      unsubRecv();
    };
  }, [authReady, firebaseUser]);

  // Real microphone level listener while connected in voice
  useEffect(() => {
    const cleanup = () => {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
      setSelfSpeaking(false);
    };

    if (!activeVoice || isMuted || isDeafened) {
      cleanup();
      return cleanup;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      return cleanup;
    }

    let cancelled = false;
    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(buf);
          const avg = buf.reduce((a, b) => a + b, 0) / buf.length;
          setSelfSpeaking(avg > 12);
          micRafRef.current = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        // Headless or mic permission not granted yet
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [activeVoice, isMuted, isDeafened]);

  const selfUid = firebaseUser?.uid ?? 'local_preview';
  const selfMember: MemberPresence = useMemo(() => {
    const found = members.find((m) => m.uid === selfUid);
    if (found) return found;
    return {
      uid: selfUid,
      displayName: userProfile?.displayName ?? firebaseUser?.displayName ?? 'You',
      username:
        userProfile?.username ??
        suggestUsernameFromName(
          firebaseUser?.displayName ?? 'you',
          firebaseUser?.email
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
    firebaseUser,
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
      const uid = firebaseUser?.uid ?? 'local_preview';
      const email = firebaseUser?.email ?? 'member@cadence.chat';
      const payload = buildUserProfilePayload(uid, email, draft);

      if (firebaseUser) {
        const userRef = doc(db, 'users', uid);
        const memberRef = doc(db, 'members', uid);
        try {
          if (userProfile) {
            await updateDoc(userRef, {
              displayName: payload.displayName,
              username: payload.username,
              avatar: payload.avatar,
              status: payload.status,
              customStatus: payload.customStatus,
              onboardingCompleted: true,
              updatedAt: serverTimestamp(),
            });
          } else {
            const existingUserSnap = await getDoc(userRef);
            const existingCreatedAt = existingUserSnap.exists()
              ? existingUserSnap.data().createdAt
              : undefined;
            await setDoc(userRef, {
              ...payload,
              createdAt: existingCreatedAt ?? serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
        }
        try {
          await setDoc(memberRef, {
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
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `members/${uid}`);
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

    if (firebaseUser) {
      void syncMemberPresence(firebaseUser.uid, {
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

    if (firebaseUser) {
      void syncMemberPresence(firebaseUser.uid, {
        activeVoiceServerId: '',
        activeVoiceChannelId: '',
        isSharingScreen: false,
      });
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (firebaseUser) {
      void syncMemberPresence(firebaseUser.uid, { isMuted: next });
    }
  };

  const handleToggleDeafen = () => {
    const nextDeafen = !isDeafened;
    const nextMute = nextDeafen ? true : isMuted;
    setIsDeafened(nextDeafen);
    setIsMuted(nextMute);
    if (firebaseUser) {
      void syncMemberPresence(firebaseUser.uid, {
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
      if (firebaseUser) {
        void syncMemberPresence(firebaseUser.uid, { isSharingScreen: false });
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
        if (firebaseUser) {
          void syncMemberPresence(firebaseUser.uid, { isSharingScreen: false });
        }
      });
      setScreenStream(stream);
      setIsSharingScreen(true);
      if (firebaseUser) {
        void syncMemberPresence(firebaseUser.uid, { isSharingScreen: true });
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

    if (firebaseUser) {
      const srvPath = `servers/${id}`;
      void setDoc(doc(db, 'servers', id), {
        ...newSrv,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.CREATE, srvPath);
      });

      const invPath = `serverInvites/${inviteCode}`;
      void setDoc(doc(db, 'serverInvites', inviteCode), {
        inviteCode,
        serverId: id,
        serverName: clean,
        shortCode,
        ownerId: firebaseUser.uid,
        createdAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.CREATE, invPath);
      });
    } else {
      setServers((prev) => [...prev, newSrv]);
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

    if (!firebaseUser) {
      return 'Sign in with Google to join private servers via invite links.';
    }

    try {
      const invSnap = await getDoc(doc(db, 'serverInvites', code));
      if (!invSnap.exists()) {
        return 'Invite code not found or expired.';
      }
      const invData = invSnap.data();
      const serverId = String(invData.serverId ?? '');
      if (!serverId) {
        return 'Invalid invite target.';
      }

      if (!servers.some((s) => s.id === serverId)) {
        await updateDoc(doc(db, 'servers', serverId), {
          memberIds: arrayUnion(firebaseUser.uid),
          updatedAt: serverTimestamp(),
        });
      }

      const srvSnap = await getDoc(doc(db, 'servers', serverId));
      if (srvSnap.exists()) {
        const raw = srvSnap.data();
        const joinedSrv: DiscordServer = {
          id: String(raw.id ?? srvSnap.id),
          ownerId: String(raw.ownerId ?? ''),
          name: String(raw.name ?? 'Server'),
          shortCode: String(raw.shortCode ?? 'SV'),
          isPublic: Boolean(raw.isPublic),
          inviteCode: String(raw.inviteCode ?? code),
          memberIds: Array.isArray(raw.memberIds)
            ? raw.memberIds.map((m) => String(m))
            : [firebaseUser.uid],
          textChannels: Array.isArray(raw.textChannels) ? raw.textChannels : [],
          voiceChannels: Array.isArray(raw.voiceChannels) ? raw.voiceChannels : [],
        };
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
      }

      return null;
    } catch {
      return 'Unable to join server with this invite right now.';
    }
  };

  // Auto-join pending ?invite=<code> once signed in and onboarded
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile?.onboardingCompleted) return;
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
  }, [authReady, firebaseUser, userProfile?.onboardingCompleted, pendingInviteCode]);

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

    if (firebaseUser) {
      const srvPath = `servers/${srv.id}`;
      void updateDoc(doc(db, 'servers', srv.id), {
        textChannels: nextText.slice(0, 25),
        voiceChannels: nextVoice.slice(0, 25),
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, srvPath);
      });
    } else {
      setServers((prev) =>
        prev.map((s) =>
          s.id === srv.id
            ? { ...s, textChannels: nextText, voiceChannels: nextVoice }
            : s
        )
      );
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

    if (firebaseUser) {
      const msgPath = `servers/${serverId}/messages/${id}`;
      void setDoc(doc(db, 'servers', serverId, 'messages', id), {
        id,
        serverId,
        channelId,
        authorId: firebaseUser.uid,
        authorName: selfMember.displayName,
        authorUsername: selfMember.username,
        authorAvatar: selfMember.avatar,
        content: clean,
        timestampLabel,
        reactions: [],
        createdAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.CREATE, msgPath);
      });
    } else {
      setChannelMessages((prev) => [
        ...prev,
        {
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
        },
      ]);
    }
  };

  const handleDeleteServerMessage = (serverId: string, messageId: string) => {
    if (firebaseUser) {
      const msgPath = `servers/${serverId}/messages/${messageId}`;
      void deleteDoc(doc(db, 'servers', serverId, 'messages', messageId)).catch(
        (error) => handleFirestoreError(error, OperationType.DELETE, msgPath)
      );
    } else {
      setChannelMessages((prev) => prev.filter((m) => m.id !== messageId));
    }
  };

  const handleToggleChannelReaction = (
    serverId: string,
    messageId: string,
    emoji: string
  ) => {
    const target = channelMessages.find((m) => m.id === messageId);
    if (!target) return;
    const nextReactions = toggleMessageReaction(target.reactions, emoji, selfUid);

    if (firebaseUser) {
      const msgPath = `servers/${serverId}/messages/${messageId}`;
      void updateDoc(doc(db, 'servers', serverId, 'messages', messageId), {
        reactions: nextReactions,
      }).catch((error) => {
        handleFirestoreError(error, OperationType.UPDATE, msgPath);
      });
    } else {
      setChannelMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, reactions: nextReactions } : m
        )
      );
    }
  };

  const handleSendFriendRequest = async (targetUid: string) => {
    if (!firebaseUser) return;
    const id = makeDmKey(firebaseUser.uid, targetUid);
    const relPath = `friendRequests/${id}`;
    try {
      await setDoc(doc(db, 'friendRequests', id), {
        id,
        fromUid: firebaseUser.uid,
        toUid: targetUid,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, relPath);
    }
  };

  const handleAcceptFriend = (relationId: string) => {
    if (!firebaseUser) return;
    const relPath = `friendRequests/${relationId}`;
    void updateDoc(doc(db, 'friendRequests', relationId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    }).catch((error) => {
      handleFirestoreError(error, OperationType.UPDATE, relPath);
    });
  };

  const handleRemoveRelation = (relationId: string) => {
    if (!firebaseUser) return;
    const relPath = `friendRequests/${relationId}`;
    void deleteDoc(doc(db, 'friendRequests', relationId)).catch((error) => {
      handleFirestoreError(error, OperationType.DELETE, relPath);
    });
  };

  const handleSendDm = (peerUid: string, content: string) => {
    const id = `dm-${Date.now()}`;
    const dmKey = makeDmKey(selfUid, peerUid);
    const timestampLabel = formatNowLabel();
    const clean = content.trim().slice(0, ACCOUNT_LIMITS.MESSAGE_MAX);
    if (!clean) return;

    if (firebaseUser) {
      const dmPath = `dmMessages/${id}`;
      void setDoc(doc(db, 'dmMessages', id), {
        id,
        dmKey,
        fromUid: firebaseUser.uid,
        toUid: peerUid,
        authorName: selfMember.displayName,
        authorAvatar: selfMember.avatar,
        content: clean,
        timestampLabel,
        createdAt: serverTimestamp(),
      }).catch((error) => {
        handleFirestoreError(error, OperationType.CREATE, dmPath);
      });
    } else {
      setDmMessages((prev) => [
        ...prev,
        {
          id,
          dmKey,
          fromUid: selfUid,
          toUid: peerUid,
          authorName: selfMember.displayName,
          authorAvatar: selfMember.avatar,
          content: clean,
          timestampLabel,
          createdAtMs: Date.now(),
        },
      ]);
    }
  };

  const handleDeleteDmMessage = (messageId: string) => {
    if (firebaseUser) {
      const dmPath = `dmMessages/${messageId}`;
      void deleteDoc(doc(db, 'dmMessages', messageId)).catch((error) =>
        handleFirestoreError(error, OperationType.DELETE, dmPath)
      );
    } else {
      setDmMessages((prev) => prev.filter((m) => m.id !== messageId));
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
            email: firebaseUser?.email ?? 'member@cadence.chat',
            displayName: selfMember.displayName,
            username: selfMember.username,
            avatar: selfMember.avatar,
            status: nextStatus,
            customStatus: selfMember.customStatus,
            onboardingCompleted: true,
          }
    );

    if (firebaseUser) {
      if (userProfile) {
        void updateDoc(doc(db, 'users', firebaseUser.uid), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `users/${firebaseUser.uid}`
          );
        });
      }
      void syncMemberPresence(firebaseUser.uid, { status: nextStatus });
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
            email: firebaseUser?.email ?? 'member@cadence.chat',
            displayName: selfMember.displayName,
            username: selfMember.username,
            avatar: selfMember.avatar,
            status: selfMember.status,
            customStatus: clean,
            onboardingCompleted: true,
          }
    );

    if (firebaseUser) {
      if (userProfile) {
        void updateDoc(doc(db, 'users', firebaseUser.uid), {
          customStatus: clean,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `users/${firebaseUser.uid}`
          );
        });
      }
      void syncMemberPresence(firebaseUser.uid, { customStatus: clean });
    }
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await syncMemberPresence(firebaseUser.uid, {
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
      firebaseUser?.displayName?.trim().slice(0, ACCOUNT_LIMITS.DISPLAY_NAME_MAX) ||
      'New Member';
    return {
      displayName: userProfile?.displayName ?? defaultName,
      username:
        userProfile?.username ??
        suggestUsernameFromName(defaultName, firebaseUser?.email),
      avatar: userProfile?.avatar ?? CARTOON_AVATAR_PRESETS[0].image,
      status: userProfile?.status ?? 'online',
      customStatus: userProfile?.customStatus ?? '',
    };
  }, [userProfile, firebaseUser]);

  if (view === 'landing') {
    return (
      <LandingPage
        isAuthenticated={Boolean(firebaseUser)}
        hasCompletedOnboarding={Boolean(userProfile?.onboardingCompleted)}
        onPrimaryAction={() => {
          if (!firebaseUser) {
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
        email={firebaseUser?.email ?? 'account@cadence.chat'}
        isSubmitting={isSavingOnboarding}
        submitError={onboardingError}
        onComplete={handleSaveProfile}
        onSignOut={firebaseUser ? () => void handleSignOut() : undefined}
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
          dmVideoStream={callForThisPeer?.video ? dmCallStream : null}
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
            isMuted={isMuted}
            isDeafened={isDeafened}
            isSharingScreen={isSharingScreen}
            screenStream={screenStream}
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
              email: firebaseUser?.email ?? 'member@cadence.chat',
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
