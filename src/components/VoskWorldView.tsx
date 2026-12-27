import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Check,
  Coins,
  Compass,
  Copy,
  Crown,
  Disc3,
  Flame,
  Gauge,
  Globe,
  Hand,
  Headphones,
  HeadphoneOff,
  Link2,
  Lock,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  Shirt,
  Sparkles,
  Star,
  Target,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import {
  ModeProposal,
  WORLD_OUTFITS,
  VoskWorldNetClient,
  WorldChatPacket,
  WorldEmoteId,
  WorldLobbyMember,
  WorldLobbySettings,
  WorldOutfitId,
  WorldPlayerStatePacket,
  buildWorldInviteUrl,
  generateWorldRoomCode,
  getModeProposalStatus,
  getPartyStartState,
  pickWorldAvatarColor,
  pickWorldOutfitId,
  sanitizeWorldRoomCode,
} from '../lib/voskWorldNet';
import {
  LocalPlayerSnapshot,
  ProjectedLabel,
  WORLD_NPCS,
  WORLD_PLAYABLE_RADIUS,
  WORLD_PORTAL_ZONES,
  VoskWorldController,
  WorldCameraFocus,
  WorldFeatureId,
  WorldNpcDef,
  WorldPortalZone,
  WorldTelemetry,
  createVoskWorldScene,
} from '../lib/voskWorldScene';
import {
  GAME_MODES,
  GameModeId,
  PartyHudState,
} from '../lib/voskPartyModes';
import { RpHudState } from '../lib/voskCityRpMode';
import { TimeOfDayId } from '../lib/voskWorldEnvironment';
import { VoskCityRpHud } from './VoskCityRpHud';

type WorldPhase = 'loading' | 'lobby' | 'world';

export type WorldOverlayFeatureId =
  | 'friends'
  | 'quests'
  | 'shop'
  | 'music'
  | 'movies'
  | 'games'
  | 'explore'
  | 'voice';

interface BubbleState {
  text: string;
  expiresAt: number;
}

interface VoskWorldViewProps {
  selfMember: MemberPresence;
  members: MemberPresence[];
  friendPeerUids: string[];
  initialRoomCode?: string | null;
  vcoinBalance?: number;
  dailyStreak?: number;
  isMuted: boolean;
  isDeafened: boolean;
  selfSpeaking: boolean;
  speakingUids: Record<string, boolean>;
  hasActiveVoice: boolean;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onSendDmInvite: (peerUid: string, roomCode: string, inviteUrl: string) => void;
  renderInWorldFeature?: (
    feature: WorldOverlayFeatureId,
    onClose: () => void
  ) => React.ReactNode;
  onOpenSettings?: () => void;
  onOpenMobileSidebar?: () => void;
  onClearInitialRoomCode?: () => void;
}

const LOADING_TIPS = [
  'Preparing the private squad hangar bay...',
  'Expanding Vosk Valley roads, city & mountain ridge...',
  'Tuning GT coupes, widebody & 4x4 trophy trucks...',
  'Setting golden-hour lighting & lakeside pier...',
  'Syncing party readiness & open-world landmarks...',
];

const TOP_TABS: Array<{
  id: 'play' | 'locker' | WorldOverlayFeatureId;
  label: string;
  accent?: string;
}> = [
  { id: 'play', label: 'PLAY' },
  { id: 'locker', label: 'LOCKER' },
  { id: 'shop', label: 'SHOP', accent: '#22D3EE' },
  { id: 'quests', label: 'QUESTS', accent: '#FACC15' },
  { id: 'games', label: 'ARCADE', accent: '#FB923C' },
  { id: 'music', label: 'MUSIC', accent: '#34D399' },
  { id: 'movies', label: 'CINEMA', accent: '#A78BFA' },
  { id: 'explore', label: 'PULSE', accent: '#FB7185' },
  { id: 'voice', label: 'VOICE', accent: '#60A5FA' },
  { id: 'friends', label: 'SQUAD' },
];

const FEATURE_LABELS: Record<WorldOverlayFeatureId, { title: string; accent: string }> = {
  shop: { title: 'Style Shop VR', accent: '#22D3EE' },
  quests: { title: 'Quest Board VR', accent: '#FACC15' },
  games: { title: 'Arcade Tower VR', accent: '#FB923C' },
  music: { title: 'Music Stage VR', accent: '#34D399' },
  movies: { title: 'Drive-In Cinema VR', accent: '#A78BFA' },
  explore: { title: 'Pulse Holo VR', accent: '#FB7185' },
  voice: { title: 'Voice Lounge VR', accent: '#60A5FA' },
  friends: { title: 'Friends & Squad', accent: '#9CA6FF' },
};

const EMOTE_BUTTONS: Array<{
  id: WorldEmoteId;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'wave', label: 'Wave', icon: <Hand className="h-3.5 w-3.5" /> },
  { id: 'cheer', label: 'Cheer', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'dance', label: 'Dance', icon: <Disc3 className="h-3.5 w-3.5" /> },
  { id: 'spark', label: 'Spark', icon: <Compass className="h-3.5 w-3.5" /> },
];

const DEFAULT_TELEMETRY: WorldTelemetry = {
  x: 0,
  z: 8,
  yaw: 0,
  speedKmh: 0,
  maxSpeedSeen: 0,
  boosting: false,
  boostCharge: 100,
  inCarId: null,
  inCarName: null,
  inCarAccent: null,
  starsCollected: 0,
  totalStars: 12,
  ringsCleared: 0,
  totalRings: 4,
  visitedZones: [],
  talkedNpcs: [],
  blips: [],
  toast: null,
};

export const VoskWorldView: React.FC<VoskWorldViewProps> = ({
  selfMember,
  members,
  friendPeerUids,
  initialRoomCode,
  vcoinBalance = 0,
  dailyStreak = 0,
  isMuted,
  isDeafened,
  selfSpeaking,
  speakingUids,
  hasActiveVoice,
  onToggleMute,
  onToggleDeafen,
  onSendDmInvite,
  renderInWorldFeature,
  onOpenSettings,
  onOpenMobileSidebar,
  onClearInitialRoomCode,
}) => {
  const [phase, setPhase] = useState<WorldPhase>('loading');
  const [loadingProgress, setLoadingProgress] = useState(10);
  const [loadingTipIdx, setLoadingTipIdx] = useState(0);

  const [roomCode, setRoomCode] = useState<string>(() =>
    initialRoomCode ? sanitizeWorldRoomCode(initialRoomCode) : 'VSK-PLAZA1'
  );
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [connStatus, setConnStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [lobbyMembers, setLobbyMembers] = useState<WorldLobbyMember[]>([]);
  const [lobbySettings, setLobbySettings] = useState<WorldLobbySettings>({
    isPrivate: false,
    maxPlayers: 8,
    lobbyTitle: 'Vosk Valley',
  });
  const [isReady, setIsReady] = useState(false);
  const [outfitId, setOutfitId] = useState<WorldOutfitId>(() =>
    pickWorldOutfitId(selfMember.uid)
  );
  const [remoteStates, setRemoteStates] = useState<Record<string, WorldPlayerStatePacket>>({});
  const [nearestZone, setNearestZone] = useState<WorldPortalZone | null>(null);
  const [nearestNpc, setNearestNpc] = useState<WorldNpcDef | null>(null);
  const [nearestCar, setNearestCar] = useState<{ id: string; name: string; accent: string } | null>(null);
  const [nearCenterPortal, setNearCenterPortal] = useState(false);
  const [activeGameMode, setActiveGameMode] = useState<GameModeId>('valley');
  const [isModePickerOpen, setIsModePickerOpen] = useState(false);
  const [modeProposal, setModeProposal] = useState<ModeProposal | null>(null);
  const [partyHud, setPartyHud] = useState<PartyHudState | null>(null);
  const [rpHud, setRpHud] = useState<RpHudState | null>(null);
  const [isRpPhoneOpen, setIsRpPhoneOpen] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayId>('golden');
  const [npcSpeech, setNpcSpeech] = useState<Record<string, string>>({});
  const [telemetry, setTelemetry] = useState<WorldTelemetry>(DEFAULT_TELEMETRY);
  const [activeOverlayFeature, setActiveOverlayFeature] = useState<WorldOverlayFeatureId | null>(null);
  const [isVrExpanded, setIsVrExpanded] = useState(false);
  const [isLockerOpen, setIsLockerOpen] = useState(false);
  const [isQuestTrackerOpen, setIsQuestTrackerOpen] = useState(true);
  const [webglLost, setWebglLost] = useState(false);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isEmoteOpen, setIsEmoteOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isLobbyPanelOpen, setIsLobbyPanelOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);
  const [invitedUids, setInvitedUids] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState('');
  const [chatBubbles, setChatBubbles] = useState<Record<string, BubbleState>>({});
  const [localWorldMicSpeaking, setLocalWorldMicSpeaking] = useState(false);
  const [localWorldMicOn, setLocalWorldMicOn] = useState(false);
  const [micPermissionNote, setMicPermissionNote] = useState<string | null>(null);
  const [kickedNotice, setKickedNotice] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<VoskWorldController | null>(null);
  const netRef = useRef<VoskWorldNetClient | null>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const zoneLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const npcLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slotLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const centerPortalLabelRef = useRef<HTMLDivElement | null>(null);
  const selfEmoteRef = useRef<{ id: WorldEmoteId | null; ts: number }>({ id: null, ts: 0 });

  const selfAccentColor = useMemo(() => pickWorldAvatarColor(selfMember.uid), [selfMember.uid]);
  const isWorldMicActive = hasActiveVoice ? !isMuted : localWorldMicOn && !isMuted;
  const effectiveSelfSpeaking = (selfSpeaking || localWorldMicSpeaking) && isWorldMicActive;

  const effectiveSelfSpeakingRef = useRef(effectiveSelfSpeaking);
  effectiveSelfSpeakingRef.current = effectiveSelfSpeaking;
  const isMutedRef = useRef(!isWorldMicActive);
  isMutedRef.current = !isWorldMicActive;
  const selfMemberRef = useRef(selfMember);
  selfMemberRef.current = selfMember;
  const selfAccentColorRef = useRef(selfAccentColor);
  selfAccentColorRef.current = selfAccentColor;
  const outfitIdRef = useRef(outfitId);
  outfitIdRef.current = outfitId;
  const isReadyRef = useRef(isReady);
  isReadyRef.current = isReady;
  const selfJoinedAtRef = useRef<number>(Date.now());
  const hostUidRef = useRef<string>(selfMember.uid);
  const lastRoomCodeRef = useRef<string>(roomCode);
  if (lastRoomCodeRef.current !== roomCode) {
    lastRoomCodeRef.current = roomCode;
    selfJoinedAtRef.current = Date.now();
  }

  const inviteUrl = useMemo(() => buildWorldInviteUrl(roomCode), [roomCode]);

  const effectiveLobbyMembers = useMemo<WorldLobbyMember[]>(() => {
    const selfEntry: WorldLobbyMember = {
      uid: selfMember.uid,
      displayName: selfMember.displayName,
      username: selfMember.username,
      avatar: selfMember.avatar,
      avatarDecoration: selfMember.avatarDecoration ?? undefined,
      accentColor: selfAccentColor,
      outfitId,
      joinedAt: selfJoinedAtRef.current,
      inWorld: phase === 'world',
      isReady,
      isMuted: !isWorldMicActive,
      isSpeaking: effectiveSelfSpeaking,
    };
    if (lobbyMembers.length === 0) return [selfEntry];
    const hasSelf = lobbyMembers.some((m) => m.uid === selfMember.uid);
    return hasSelf
      ? lobbyMembers.map((m) => (m.uid === selfMember.uid ? { ...selfEntry, joinedAt: Math.min(m.joinedAt, selfEntry.joinedAt) } : m))
      : [selfEntry, ...lobbyMembers];
  }, [lobbyMembers, selfMember, selfAccentColor, outfitId, phase, isReady, isWorldMicActive, effectiveSelfSpeaking]);

  const partyStart = useMemo(
    () => getPartyStartState(effectiveLobbyMembers, selfMember.uid),
    [effectiveLobbyMembers, selfMember.uid]
  );
  const orderedLobbyMembers = partyStart.orderedMembers;
  const hostUid = partyStart.hostUid;
  const isHost = partyStart.isHost;
  const readyCount = partyStart.readyCount;
  const totalCount = partyStart.totalCount;
  const allReady = partyStart.allReady;
  const canStart = partyStart.canStart;
  hostUidRef.current = hostUid;
  const playerLevel = Math.max(1, 1 + Math.floor(vcoinBalance / 250) + Math.floor(dailyStreak / 2) + telemetry.starsCollected);

  const friendMembers = useMemo(() => {
    const idSet = new Set(friendPeerUids);
    const matches = members.filter((m) => !m.isBot && m.uid !== selfMember.uid && idSet.has(m.uid));
    return matches.length > 0
      ? matches
      : members.filter((m) => !m.isBot && m.uid !== selfMember.uid).slice(0, 12);
  }, [members, friendPeerUids, selfMember.uid]);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(sanitizeWorldRoomCode(initialRoomCode));
      onClearInitialRoomCode?.();
    }
  }, [initialRoomCode, onClearInitialRoomCode]);

  useEffect(() => {
    if (phase !== 'loading') return;
    setLoadingProgress(14);
    const tipTimer = window.setInterval(() => setLoadingTipIdx((n) => (n + 1) % LOADING_TIPS.length), 520);
    const progTimer = window.setInterval(() => setLoadingProgress((p) => Math.min(100, p + 22)), 200);
    const doneTimer = window.setTimeout(() => {
      setLoadingProgress(100);
      setPhase('lobby');
    }, 1350);
    return () => {
      window.clearInterval(tipTimer);
      window.clearInterval(progTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === 'loading') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyB') setIsEmoteOpen((v) => !v);
      else if (e.code === 'KeyP') setIsRpPhoneOpen((v) => !v);
      else if (e.code === 'Escape') {
        setActiveOverlayFeature(null);
        setIsVrExpanded(false);
        setIsLockerOpen(false);
        setIsEmoteOpen(false);
        setIsLobbyPanelOpen(false);
        setIsModePickerOpen(false);
        setIsRpPhoneOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  useEffect(() => {
    let focus: WorldCameraFocus = 'default';
    if (isLockerOpen) focus = 'locker';
    else if (
      activeOverlayFeature &&
      activeOverlayFeature !== 'friends' &&
      WORLD_PORTAL_ZONES.some((z) => z.id === activeOverlayFeature)
    ) {
      focus = activeOverlayFeature as WorldFeatureId;
    }
    controllerRef.current?.setCameraFocus(focus);
  }, [isLockerOpen, activeOverlayFeature]);

  useEffect(() => {
    if (phase === 'loading' || hasActiveVoice || isMuted || !localWorldMicOn) {
      setLocalWorldMicSpeaking(false);
      return;
    }
    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let rafId = 0;
    const startMic = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMicPermissionNote('Microphone not supported in this browser.');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        setMicPermissionNote(null);
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        let holdUntil = 0;
        const poll = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const now = performance.now();
          if (sum / data.length > 15) holdUntil = now + 280;
          setLocalWorldMicSpeaking(now < holdUntil);
          rafId = window.requestAnimationFrame(poll);
        };
        poll();
      } catch {
        setMicPermissionNote('Allow mic access to animate voice icon.');
        setLocalWorldMicOn(false);
      }
    };
    void startMic();
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      setLocalWorldMicSpeaking(false);
      stream?.getTracks().forEach((t) => t.stop());
      if (audioCtx) void audioCtx.close().catch(() => {});
    };
  }, [phase, hasActiveVoice, isMuted, localWorldMicOn]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setChatBubbles((prev) => {
        let changed = false;
        const next: Record<string, BubbleState> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.expiresAt > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 800);
    return () => window.clearInterval(timer);
  }, []);

  const openInWorldFeature = useCallback((feature: WorldOverlayFeatureId) => {
    setIsLockerOpen(false);
    setIsEmoteOpen(false);
    setIsLobbyPanelOpen(false);
    setIsVrExpanded(false);
    setActiveOverlayFeature(feature);
  }, []);

  const closeOverlays = useCallback(() => {
    setActiveOverlayFeature(null);
    setIsVrExpanded(false);
    setIsLockerOpen(false);
  }, []);

  const handleProjectLabels = useCallback(
    (
      playerLabels: ProjectedLabel[],
      zoneLabels: ProjectedLabel[],
      npcLabels: ProjectedLabel[],
      emptySlotLabels: ProjectedLabel[],
      centerPortalLabel?: ProjectedLabel
    ) => {
      const apply = (el: HTMLElement | null | undefined, p: ProjectedLabel, pointer = false) => {
        if (!el) return;
        if (!p.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          if (pointer) el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -100%) scale(${p.scale.toFixed(3)})`;
        }
      };
      for (const pl of playerLabels) apply(labelRefs.current[pl.id], pl, false);
      for (const zl of zoneLabels) apply(zoneLabelRefs.current[zl.id], zl, true);
      for (const nl of npcLabels) apply(npcLabelRefs.current[nl.id], nl, true);
      for (const sl of emptySlotLabels) apply(slotLabelRefs.current[sl.id], sl, true);
      if (centerPortalLabel) apply(centerPortalLabelRef.current, centerPortalLabel, true);
    },
    []
  );

  const handleLocalSnapshot = useCallback((snap: LocalPlayerSnapshot) => {
    const net = netRef.current;
    if (!net) return;
    const sm = selfMemberRef.current;
    net.sendPlayerState({
      uid: sm.uid,
      displayName: sm.displayName,
      username: sm.username,
      avatar: sm.avatar,
      accentColor: selfAccentColorRef.current,
      outfitId: outfitIdRef.current,
      x: snap.x,
      y: snap.y,
      z: snap.z,
      yaw: snap.yaw,
      moving: snap.moving,
      sprinting: snap.sprinting,
      airborne: snap.airborne,
      speaking: effectiveSelfSpeakingRef.current,
      isMuted: isMutedRef.current,
      emote: selfEmoteRef.current.id,
      emoteTs: selfEmoteRef.current.ts,
      ts: Date.now(),
    });
  }, []);

  const handleNpcLineChange = useCallback((npcId: string, text: string | null) => {
    setNpcSpeech((prev) => {
      if (!text) {
        if (!(npcId in prev)) return prev;
        const copy = { ...prev };
        delete copy[npcId];
        return copy;
      }
      return { ...prev, [npcId]: text };
    });
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const controller = createVoskWorldScene({
      container: mount,
      selfUid: selfMemberRef.current.uid,
      selfOutfitId: outfitIdRef.current,
      mode: 'lobby',
      callbacks: {
        onNearestZoneChange: (z) => setNearestZone(z),
        onNearestNpcChange: (n) => setNearestNpc(n),
        onNearestCarChange: (c) => setNearestCar(c),
        onNearCenterPortalChange: (near) => setNearCenterPortal(near),
        onCenterPortalInteract: () => setIsModePickerOpen(true),
        onPartyHudChange: (hud) => setPartyHud(hud),
        onRpHudChange: (hud) => setRpHud(hud),
        onNpcLineChange: handleNpcLineChange,
        onTelemetry: (t) => setTelemetry(t),
        onProjectLabels: handleProjectLabels,
        onLocalSnapshot: handleLocalSnapshot,
        onZoneInteract: (zoneId) => openInWorldFeature(zoneId),
        onNpcInteract: (npc) => openInWorldFeature(npc.featureId),
        onContextLost: (lost) => setWebglLost(lost),
      },
    });
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [handleProjectLabels, handleLocalSnapshot, handleNpcLineChange, openInWorldFeature]);

  useEffect(() => {
    controllerRef.current?.setMode(phase === 'world' ? 'world' : 'lobby');
  }, [phase]);
  useEffect(() => {
    controllerRef.current?.setSelfSpeaking(effectiveSelfSpeaking);
  }, [effectiveSelfSpeaking]);
  useEffect(() => {
    controllerRef.current?.setSelfMuted(!isWorldMicActive);
  }, [isWorldMicActive]);
  useEffect(() => {
    controllerRef.current?.setSelfOutfit(outfitId);
  }, [outfitId]);
  useEffect(() => {
    controllerRef.current?.syncLobbyMembers(orderedLobbyMembers);
  }, [orderedLobbyMembers]);

  useEffect(() => {
    const selfMeta: WorldLobbyMember = {
      uid: selfMemberRef.current.uid,
      displayName: selfMemberRef.current.displayName,
      username: selfMemberRef.current.username,
      avatar: selfMemberRef.current.avatar,
      avatarDecoration: selfMemberRef.current.avatarDecoration ?? undefined,
      accentColor: selfAccentColorRef.current,
      outfitId: outfitIdRef.current,
      joinedAt: selfJoinedAtRef.current,
      inWorld: phase === 'world',
      isReady: isReadyRef.current,
      isMuted: isMutedRef.current,
      isSpeaking: effectiveSelfSpeakingRef.current,
    };
    const net = new VoskWorldNetClient(roomCode, selfMeta, {
      onStatusChange: (status) => setConnStatus(status),
      onPresenceChange: (list) => {
        setLobbyMembers(list);
        const activeIds = new Set(list.map((m) => m.uid));
        setRemoteStates((prev) => {
          let changed = false;
          const next: Record<string, WorldPlayerStatePacket> = {};
          for (const [uid, st] of Object.entries(prev)) {
            if (activeIds.has(uid)) next[uid] = st;
            else {
              controllerRef.current?.removeRemotePlayer(uid);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      },
      onPlayerState: (packet) => {
        controllerRef.current?.updateRemotePlayer(packet);
        setRemoteStates((prev) => ({ ...prev, [packet.uid]: packet }));
      },
      onChatMessage: (msg: WorldChatPacket) => {
        setChatBubbles((prev) => ({ ...prev, [msg.uid]: { text: msg.text, expiresAt: Date.now() + 6200 } }));
      },
      onLobbySettings: (settings) => setLobbySettings(settings),
      onStartWorld: (payload) => {
        if (payload.hostUid && hostUidRef.current && payload.hostUid !== hostUidRef.current) return;
        const validMode = payload.mode ? GAME_MODES.find((g) => g.id === payload.mode) : undefined;
        closeOverlays();
        setIsModePickerOpen(false);
        if (validMode) {
          setActiveGameMode(validMode.id);
          controllerRef.current?.setGameMode(validMode.id);
        }
        setPhase('world');
      },
      onReturnToLobby: () => {
        closeOverlays();
        setIsModePickerOpen(false);
        setIsReady(false);
        setPhase('lobby');
      },
      onModeSelect: (payload) => {
        const valid = GAME_MODES.find((g) => g.id === payload.mode);
        if (valid) {
          closeOverlays();
          setIsModePickerOpen(false);
          setModeProposal(null);
          setIsRpPhoneOpen(false);
          setActiveGameMode(valid.id);
          setPhase('world');
          controllerRef.current?.setGameMode(valid.id);
        }
      },
      onModePropose: (payload) => {
        if (!GAME_MODES.some((g) => g.id === payload.mode)) return;
        setIsModePickerOpen(false);
        setModeProposal({
          id: payload.proposalId,
          mode: payload.mode,
          proposerUid: payload.proposerUid,
          proposerName: payload.proposerName,
          readyUids: payload.proposerUid ? [payload.proposerUid] : [],
          createdAt: payload.createdAt,
        });
      },
      onModeReady: (payload) => {
        setModeProposal((prev) => {
          if (!prev || prev.id !== payload.proposalId) return prev;
          const nextSet = new Set(prev.readyUids);
          if (payload.ready) nextSet.add(payload.uid);
          else nextSet.delete(payload.uid);
          return { ...prev, readyUids: Array.from(nextSet) };
        });
      },
      onModeCancel: (payload) => {
        setModeProposal((prev) => (prev && prev.id === payload.proposalId ? null : prev));
      },
      onKicked: (targetUid) => {
        if (targetUid === selfMemberRef.current.uid) {
          setKickedNotice('You were removed from that lobby. Moved to a new lobby.');
          setIsReady(false);
          setRoomCode(generateWorldRoomCode());
          setPhase('lobby');
        }
      },
    });
    netRef.current = net;
    net.connect();
    return () => {
      net.disconnect();
      netRef.current = null;
      setRemoteStates({});
    };
  }, [roomCode, closeOverlays]);

  useEffect(() => {
    netRef.current?.trackSelf({
      uid: selfMember.uid,
      displayName: selfMember.displayName,
      username: selfMember.username,
      avatar: selfMember.avatar,
      avatarDecoration: selfMember.avatarDecoration ?? undefined,
      accentColor: selfAccentColor,
      outfitId,
      joinedAt: selfJoinedAtRef.current,
      inWorld: phase === 'world',
      isReady,
      isMuted: !isWorldMicActive,
      isSpeaking: effectiveSelfSpeaking,
    });
  }, [selfMember.uid, selfMember.displayName, selfMember.username, selfMember.avatar, selfMember.avatarDecoration, selfAccentColor, outfitId, phase, isReady, isWorldMicActive, effectiveSelfSpeaking]);

  const handleCopy = (kind: 'code' | 'link', value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(kind);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };
  const handleJoinCustomCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeWorldRoomCode(joinCodeInput.trim());
    if (!cleaned) return;
    setRoomCode(cleaned);
    setJoinCodeInput('');
    setIsLobbyPanelOpen(false);
  };
  const handleCreateNewLobby = () => {
    setRoomCode(generateWorldRoomCode());
    setIsLobbyPanelOpen(false);
  };
  const handleTogglePrivacy = () => {
    if (!isHost) return;
    const next: WorldLobbySettings = { ...lobbySettings, isPrivate: !lobbySettings.isPrivate };
    setLobbySettings(next);
    netRef.current?.sendLobbySettings(next);
  };
  const handleStartWorld = () => {
    if (!isHost || !allReady) return;
    closeOverlays();
    setIsModePickerOpen(false);
    netRef.current?.sendStartWorld(activeGameMode);
    setPhase('world');
    if (activeGameMode !== 'valley') {
      controllerRef.current?.setGameMode(activeGameMode);
    }
  };
  const handleReturnToLobby = () => {
    closeOverlays();
    setIsModePickerOpen(false);
    setIsReady(false);
    setPhase('lobby');
    if (isHost && totalCount > 1) {
      netRef.current?.sendReturnToLobby();
    }
  };
  const handleLaunchGameMode = (mode: GameModeId, broadcast = true) => {
    if (phase === 'lobby') {
      setActiveGameMode(mode);
      setIsModePickerOpen(false);
      return;
    }
    // Require everyone in a multiplayer squad to Ready Up before entering a new match/mode!
    if (broadcast && totalCount > 1) {
      const proposalId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setIsModePickerOpen(false);
      setModeProposal({
        id: proposalId,
        mode,
        proposerUid: selfMember.uid,
        proposerName: selfMember.displayName,
        readyUids: [selfMember.uid],
        createdAt: Date.now(),
      });
      netRef.current?.sendModePropose(proposalId, mode);
      return;
    }
    closeOverlays();
    setIsModePickerOpen(false);
    setModeProposal(null);
    setIsRpPhoneOpen(false);
    setActiveGameMode(mode);
    setPhase('world');
    controllerRef.current?.setGameMode(mode);
  };

  const handleConfirmModeProposal = useCallback((mode: GameModeId) => {
    closeOverlays();
    setIsModePickerOpen(false);
    setModeProposal(null);
    setIsRpPhoneOpen(false);
    setActiveGameMode(mode);
    setPhase('world');
    controllerRef.current?.setGameMode(mode);
    netRef.current?.sendModeSelect(mode);
  }, [closeOverlays]);

  const handleToggleModeReady = () => {
    if (!modeProposal) return;
    const isAlreadyReady = modeProposal.readyUids.includes(selfMember.uid);
    const nextReady = !isAlreadyReady;
    setModeProposal((prev) => {
      if (!prev) return prev;
      const set = new Set(prev.readyUids);
      if (nextReady) set.add(selfMember.uid);
      else set.delete(selfMember.uid);
      return { ...prev, readyUids: Array.from(set) };
    });
    netRef.current?.sendModeReady(modeProposal.id, nextReady);
  };

  const handleCancelModeProposal = () => {
    if (!modeProposal) return;
    netRef.current?.sendModeCancel(modeProposal.id);
    setModeProposal(null);
  };

  const modeProposalStatus = useMemo(() => {
    if (!modeProposal) return null;
    return getModeProposalStatus(modeProposal, orderedLobbyMembers, selfMember.uid);
  }, [modeProposal, orderedLobbyMembers, selfMember.uid]);

  useEffect(() => {
    if (!modeProposal || !modeProposalStatus?.allReady) return;
    const isLauncher = modeProposal.proposerUid === selfMember.uid || isHost;
    if (!isLauncher) return;
    const t = window.setTimeout(() => {
      const targetMode = GAME_MODES.find((g) => g.id === modeProposal.mode)?.id;
      if (targetMode) handleConfirmModeProposal(targetMode);
    }, 450);
    return () => window.clearTimeout(t);
  }, [modeProposal, modeProposalStatus?.allReady, selfMember.uid, isHost, handleConfirmModeProposal]);
  const handleKickMember = (targetUid: string) => {
    if (!isHost || targetUid === selfMember.uid) return;
    netRef.current?.sendKickMember(targetUid);
  };
  const handleInviteFriend = (peerUid: string) => {
    onSendDmInvite(peerUid, roomCode, inviteUrl);
    setInvitedUids((prev) => ({ ...prev, [peerUid]: true }));
  };
  const handleTriggerEmote = (emote: WorldEmoteId) => {
    selfEmoteRef.current = { id: emote, ts: Date.now() };
    controllerRef.current?.triggerSelfEmote(emote);
    setIsEmoteOpen(false);
  };
  const handleSendWorldChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim().slice(0, 90);
    if (!text) return;
    setChatInput('');
    setChatBubbles((prev) => ({ ...prev, [selfMember.uid]: { text, expiresAt: Date.now() + 6200 } }));
    netRef.current?.sendChat({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      uid: selfMember.uid,
      displayName: selfMember.displayName,
      avatar: selfMember.avatar,
      text,
      ts: Date.now(),
    });
  };
  const handleWorldMicClick = () => {
    if (hasActiveVoice) onToggleMute();
    else if (isMuted) {
      onToggleMute();
      setLocalWorldMicOn(true);
    } else setLocalWorldMicOn((v) => !v);
  };

  const nameplatePlayers = useMemo(() => {
    if (phase === 'lobby') {
      return orderedLobbyMembers.map((m, idx) => ({
        uid: m.uid,
        displayName: m.displayName,
        username: m.username,
        speaking: m.uid === selfMember.uid ? effectiveSelfSpeaking : (m.isSpeaking || Boolean(speakingUids[m.uid])) && !m.isMuted,
        isMuted: m.uid === selfMember.uid ? !isWorldMicActive : m.isMuted,
        isReady: m.isReady,
        isHost: idx === 0,
        isSelf: m.uid === selfMember.uid,
      }));
    }
    const list = [
      {
        uid: selfMember.uid,
        displayName: selfMember.displayName,
        username: selfMember.username,
        speaking: effectiveSelfSpeaking,
        isMuted: !isWorldMicActive,
        isReady,
        isHost,
        isSelf: true,
      },
    ];
    for (const [uid, st] of Object.entries(remoteStates)) {
      list.push({
        uid,
        displayName: st.displayName,
        username: st.username,
        speaking: (st.speaking || Boolean(speakingUids[uid])) && !st.isMuted,
        isMuted: st.isMuted,
        isReady: true,
        isHost: uid === hostUid,
        isSelf: false,
      });
    }
    return list;
  }, [phase, orderedLobbyMembers, selfMember, effectiveSelfSpeaking, isWorldMicActive, isReady, isHost, hostUid, remoteStates, speakingUids]);

  const handleTopTabClick = (tabId: 'play' | 'locker' | WorldOverlayFeatureId) => {
    if (tabId === 'play') {
      closeOverlays();
      return;
    }
    if (tabId === 'locker') {
      setActiveOverlayFeature(null);
      setIsLobbyPanelOpen(false);
      setIsLockerOpen((v) => !v);
      return;
    }
    openInWorldFeature(tabId);
  };

  const openWorldQuests = useMemo(
    () => [
      { id: 'stars', label: 'Collect Golden Stars', cur: telemetry.starsCollected, max: telemetry.totalStars, color: '#FACC15' },
      { id: 'rings', label: 'Clear Aerial Ramp Rings', cur: telemetry.ringsCleared, max: telemetry.totalRings, color: '#4ADE80' },
      { id: 'zones', label: 'Visit VR Districts', cur: telemetry.visitedZones.length, max: WORLD_PORTAL_ZONES.length, color: '#38BDF8' },
      { id: 'npcs', label: 'Talk to Valley NPCs', cur: telemetry.talkedNpcs.length, max: WORLD_NPCS.length, color: '#FB7185' },
      { id: 'speed', label: 'Hit 100+ KM/H Turbo', cur: Math.min(100, telemetry.maxSpeedSeen), max: 100, color: '#FB923C' },
    ],
    [telemetry]
  );

  // Minimap coordinate helper (maps expanded [-173..173] world space onto 112x112 circular radar)
  const mapCoord = (val: number) => 56 + (val / (WORLD_PLAYABLE_RADIUS + 8)) * 48;

  return (
    <div className="relative h-full w-full flex-1 overflow-hidden bg-[#18202c] select-none">
      {/* Persistent 3D Canvas (Dedicated Hangar Lobby or Expanded Sunlit Open World) */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {webglLost && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#141923] p-6">
          <div className="max-w-sm rounded-2xl border border-white/15 bg-[#1b2230] p-6 text-center text-white">
            <p className="font-display text-lg font-extrabold">3D view paused</p>
            <p className="mt-2 text-sm text-white/75">Graphics context was reset. Reload or wait a moment.</p>
          </div>
        </div>
      )}

      {/* Floating Two-Line VR District Signs (world phase only!) */}
      {phase === 'world' && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {WORLD_PORTAL_ZONES.map((zone) => (
            <div
              key={zone.id}
              ref={(el) => {
                zoneLabelRefs.current[zone.id] = el;
              }}
              style={{ opacity: 0 }}
              className="absolute top-0 left-0 will-change-transform"
            >
              <button
                type="button"
                onClick={() => openInWorldFeature(zone.id)}
                className="flex flex-col items-center leading-none transition-transform duration-150 hover:scale-110"
              >
                <span
                  className="font-display text-base font-black tracking-wide text-white"
                  style={{ textShadow: '-2px -2px 0 #14182a, 2px -2px 0 #14182a, -2px 2px 0 #14182a, 2px 2px 0 #14182a, 0 4px 0 #14182a' }}
                >
                  {zone.signTop}
                </span>
                <span
                  className="-mt-0.5 font-display text-sm font-black tracking-wider"
                  style={{ color: zone.accent, textShadow: '-2px -2px 0 #14182a, 2px -2px 0 #14182a, -2px 2px 0 #14182a, 2px 2px 0 #14182a, 0 3px 0 #14182a' }}
                >
                  {zone.signBottom}
                </span>
              </button>
            </div>
          ))}

          {/* Floating Center Party Modes Portal Sign */}
          <div
            ref={centerPortalLabelRef}
            style={{ opacity: 0 }}
            className="absolute top-0 left-0 will-change-transform"
          >
            <button
              type="button"
              onClick={() => setIsModePickerOpen(true)}
              className="flex flex-col items-center gap-0.5 rounded-2xl border-2 border-[#FACC15] bg-[#0E1328]/92 px-3 py-1.5 text-center shadow-[0_0_24px_rgba(244,114,182,0.55)] transition-colors hover:bg-[#1E274A]"
            >
              <span className="font-display text-xs font-black tracking-wider text-[#FACC15]">★ PARTY MODES</span>
              <span className="font-mono text-[9px] font-bold text-[#F472B6]">FALL VOSK · HEX DROP · RALLY</span>
            </button>
          </div>
        </div>
      )}

      {/* Talking NPC Badges & Speech Bubbles (world phase only!) */}
      {phase === 'world' && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {WORLD_NPCS.map((npc) => {
            const line = npcSpeech[npc.id];
            const isNear = nearestNpc?.id === npc.id;
            return (
              <div
                key={npc.id}
                ref={(el) => {
                  npcLabelRefs.current[npc.id] = el;
                }}
                style={{ opacity: 0 }}
                className="absolute top-0 left-0 flex flex-col items-center gap-1"
              >
                {line && (
                  <button
                    type="button"
                    onClick={() => openInWorldFeature(npc.featureId)}
                    className="relative mb-0.5 max-w-[190px] rounded-xl border-2 border-[#14182A] bg-[#FFFDF7] px-2.5 py-1 text-center text-[11px] font-bold text-[#14182A] shadow-[0_3px_0_#14182A]"
                  >
                    {line}
                    <span aria-hidden="true" className="absolute -bottom-[6px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#14182A] bg-[#FFFDF7]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openInWorldFeature(npc.featureId)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#12162A]/90 px-2.5 py-0.5 text-white shadow-md"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: npc.accent }} />
                  <span className="font-display text-[11px] font-extrabold">{npc.name}</span>
                  {isNear && <span className="rounded bg-[#FDE047] px-1 font-mono text-[9px] font-black text-[#11131C]">E</span>}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating [+] Invite Slot Markers over Empty Lobby Pedestals (wrapper owns translate3d so hover NEVER shifts/glitches!) */}
      {phase === 'lobby' && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={`slot-${idx}`}
              ref={(el) => {
                slotLabelRefs.current[`slot-${idx}`] = el;
              }}
              style={{ opacity: 0 }}
              className="absolute top-0 left-0 will-change-transform"
            >
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(true)}
                aria-label="Invite friend to lobby pedestal"
                className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/65 bg-[#141A33]/82 text-white shadow-xl transition-[background-color,border-color,color,transform] duration-150 hover:scale-110 hover:border-white hover:bg-[#38BDF8] hover:text-[#0F172A] active:scale-95"
              >
                <Plus className="h-5 w-5 stroke-[2.8]" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Overhead 3D Player Nameplates with Crown, @username, Live Voice Icon & Ready */}
      {phase !== 'loading' && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {nameplatePlayers.map((p) => {
            const bubble = chatBubbles[p.uid];
            return (
              <div
                key={p.uid}
                ref={(el) => {
                  labelRefs.current[p.uid] = el;
                }}
                style={{ opacity: 0 }}
                className="absolute top-0 left-0 flex flex-col items-center gap-0.5"
              >
                {bubble && (
                  <div className="relative mb-1 max-w-[200px] rounded-xl border-2 border-[#14182A] bg-[#FFFDF7] px-2.5 py-1 text-center text-[11px] font-bold text-[#14182A]">
                    <span className="line-clamp-2 break-words">{bubble.text}</span>
                    <span aria-hidden="true" className="absolute -bottom-[6px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#14182A] bg-[#FFFDF7]" />
                  </div>
                )}
                {p.speaking && (
                  <div className="mb-0.5 flex items-center gap-1 rounded-full border border-[#14182A] bg-[#4ADE80] px-2 py-0.5 shadow-md">
                    <Mic className="h-2.5 w-2.5 stroke-[2.8] text-[#11131C]" />
                    <span className="flex h-2.5 items-end gap-[2px]">
                      <span className="vosk-eq-bar h-2.5 w-[2.5px] rounded-full bg-[#11131C]" />
                      <span className="vosk-eq-bar h-2.5 w-[2.5px] rounded-full bg-[#11131C]" style={{ animationDelay: '120ms' }} />
                      <span className="vosk-eq-bar h-2.5 w-[2.5px] rounded-full bg-[#11131C]" style={{ animationDelay: '220ms' }} />
                    </span>
                  </div>
                )}
                <span className="font-mono text-[10px] font-bold text-white/90" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>
                  @{p.username}
                </span>
                <div className="flex items-center gap-1.5 rounded-lg bg-[#0E1328]/90 px-2.5 py-0.5 text-white ring-1 ring-white/20 shadow-lg">
                  {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 fill-[#FACC15] text-[#F59E0B]" />}
                  <span className="max-w-[120px] truncate font-display text-xs font-extrabold">{p.displayName}</span>
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      p.speaking ? 'bg-[#22C55E] text-[#11131C]' : p.isMuted ? 'bg-[#F43F5E] text-white' : 'bg-[#38BDF8] text-[#11131C]'
                    }`}
                  >
                    {p.isMuted && !p.speaking ? <MicOff className="h-2.5 w-2.5 stroke-[2.5]" /> : <Mic className="h-2.5 w-2.5 stroke-[2.5]" />}
                  </span>
                </div>
                {phase === 'lobby' && (
                  <span className={`font-display text-[11px] font-extrabold ${p.isReady ? 'text-[#4ADE80]' : 'text-[#FB7185]'}`} style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}>
                    {p.isReady ? 'Ready' : 'Not Ready'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* PHASE 1: Loading */}
      {phase === 'loading' && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#172130] via-[#263448] to-[#3a4a5e] px-6 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-white/20 bg-[#131b27] shadow-2xl">
            <img src={CADENCE_LOGO_SRC} alt="Vosk World" className="h-14 w-14 object-contain" />
          </div>
          <h2 className="mt-5 font-display text-3xl font-black tracking-wide text-white">VOSK VALLEY</h2>
          <p className="mt-1.5 text-sm font-medium text-white/75">{LOADING_TIPS[loadingTipIdx]}</p>
          <div className="mt-4 h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#e5a93c] transition-[width] duration-200" style={{ width: `${loadingProgress}%` }} />
          </div>
          <p className="mt-2 font-mono text-xs font-semibold text-white/65 tabular-nums">{loadingProgress}%</p>
        </div>
      )}

      {/* Shared Fortnite-Style Floating Top Nav Tabs */}
      {phase !== 'loading' && (
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {onOpenMobileSidebar && (
              <button type="button" onClick={onOpenMobileSidebar} className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#0E1328]/90 text-white ring-1 ring-white/20 lg:hidden">
                <Menu className="h-5 w-5" />
              </button>
            )}
            <nav className="pointer-events-auto flex max-w-[74vw] items-center gap-1 overflow-x-auto rounded-2xl bg-[#0E1328]/92 p-1.5 ring-1 ring-white/15 shadow-xl">
              <button type="button" onClick={() => handleTopTabClick('play')} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1C2446]">
                <img src={CADENCE_LOGO_SRC} alt="Vosk" className="h-5 w-5 object-contain" />
              </button>
              {TOP_TABS.map((tab) => {
                const active = tab.id === 'play' ? !activeOverlayFeature && !isLockerOpen : tab.id === 'locker' ? isLockerOpen : activeOverlayFeature === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleTopTabClick(tab.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-display text-[11px] font-black tracking-wide whitespace-nowrap ${
                      active ? 'bg-white text-[#11131C]' : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {tab.accent && !active && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tab.accent }} />}
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsModePickerOpen(true)}
              className="flex h-10 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-3.5 font-display text-xs font-black tracking-wide text-white shadow-lg ring-1 ring-white/25 hover:brightness-110"
            >
              <Crown className="h-3.5 w-3.5 text-[#FDE047]" />
              <span>MODES</span>
            </button>
            <button type="button" onClick={() => openInWorldFeature('quests')} className="flex h-10 items-center gap-1.5 rounded-2xl bg-[#0E1328]/92 px-3 font-mono text-xs font-extrabold text-white ring-1 ring-white/15">
              <Coins className="h-4 w-4 text-[#FACC15]" />
              <span className="tabular-nums">{vcoinBalance.toLocaleString()}</span>
            </button>
            <button type="button" onClick={() => onOpenSettings?.()} className="flex h-10 items-center gap-2 rounded-2xl bg-[#0E1328]/92 pr-2.5 pl-1.5 text-white ring-1 ring-white/15">
              <DecoratedAvatar src={selfMember.avatar} alt={selfMember.displayName} decorationId={selfMember.avatarDecoration} sizeClass="h-7 w-7" />
              <Settings className="h-3.5 w-3.5 text-white/70" />
            </button>
          </div>
        </div>
      )}

      {/* Achievement Toast Popups */}
      {telemetry.toast && phase === 'world' && (
        <div
          key={telemetry.toast.id}
          className="pointer-events-none absolute top-16 left-1/2 z-40 -translate-x-1/2 rounded-2xl bg-[#0E1328]/95 px-4 py-2 font-display text-xs font-black tracking-wide text-white ring-2 shadow-2xl"
          style={{ borderColor: telemetry.toast.accent, color: telemetry.toast.accent }}
        >
          {telemetry.toast.text}
        </div>
      )}

      {kickedNotice && (
        <div className="pointer-events-auto absolute top-16 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#991B1B] px-3.5 py-2 text-xs font-bold text-white">
          <span>{kickedNotice}</span>
          <button type="button" onClick={() => setKickedNotice(null)}><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* LOBBY PHASE: Fortnite-style Corner Controls */}
      {phase === 'lobby' && !activeOverlayFeature && !isLockerOpen && (
        <>
          <div className="pointer-events-auto absolute top-16 left-3.5 z-30 w-[238px] rounded-2xl bg-[#0E1328]/92 p-3 text-white ring-1 ring-white/15 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-black text-[#38BDF8]">{lobbySettings.lobbyTitle.toUpperCase()}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/80">
                {connStatus === 'connected' ? 'LIVE' : connStatus === 'connecting' ? 'SYNC' : 'LOCAL'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <button type="button" onClick={() => handleCopy('code', roomCode)} className="inline-flex items-center gap-1 font-mono text-xs font-extrabold hover:text-[#FDE047]">
                {roomCode}
                {copiedKey === 'code' ? <Check className="h-3.5 w-3.5 text-[#4ADE80]" /> : <Copy className="h-3 w-3 text-white/60" />}
              </button>
              <span className="font-mono text-[11px] text-white/75 tabular-nums">{totalCount}/{lobbySettings.maxPlayers} · {readyCount}/{totalCount} Ready</span>
            </div>
            <div className="mt-2 flex gap-1.5">
              <button type="button" onClick={() => setIsInviteModalOpen(true)} className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#4B55F6] py-1.5 font-display text-[11px] font-extrabold">
                <UserPlus className="h-3 w-3" /> Invite
              </button>
              <button type="button" onClick={() => setIsLobbyPanelOpen((v) => !v)} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-display text-[11px] font-extrabold">
                <Users className="h-3 w-3" /> Manage
              </button>
            </div>
          </div>

          <div className="pointer-events-none absolute right-4 bottom-20 z-30 flex flex-col gap-2">
            <div className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-[#0E1328]/90 text-white ring-1 ring-white/20">
              <span className="font-mono text-[9px] text-white/60">LVL</span>
              <span className="font-display text-lg font-black leading-none tabular-nums">{playerLevel}</span>
            </div>
            <div className="flex h-12 w-14 flex-col items-center justify-center rounded-2xl bg-[#0E1328]/90 text-white ring-1 ring-[#FACC15]/35">
              <Flame className="h-4 w-4 text-[#FB923C]" />
              <span className="font-mono text-[10px] font-extrabold tabular-nums">{dailyStreak}d</span>
            </div>
          </div>

          <div className="pointer-events-auto absolute bottom-5 left-4 z-30 w-[258px] rounded-2xl border border-white/15 bg-[#101621]/95 p-3.5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-black tracking-wide text-white">
                  {GAME_MODES.find((g) => g.id === activeGameMode)?.title ?? 'VOSK VALLEY'}
                </h2>
                <p className="text-[11px] font-medium text-white/60">
                  {totalCount > 1 ? `Squad Hangar · ${totalCount} players` : 'Solo Hangar · Ready to deploy'}
                </p>
              </div>
              {isHost && (
                <button
                  type="button"
                  onClick={handleTogglePrivacy}
                  title="Toggle Lobby Privacy"
                  className="rounded-lg border border-white/15 bg-white/8 px-2 py-1 text-[10px] font-bold text-white/85 hover:bg-white/15"
                >
                  {lobbySettings.isPrivate ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Globe className="h-3.5 w-3.5 text-emerald-400" />}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsModePickerOpen(true)}
              className="mt-2.5 flex w-full items-center justify-between rounded-xl border border-white/12 bg-white/6 px-3 py-2 text-left text-xs font-bold text-white/90 hover:bg-white/12"
            >
              <span className="truncate">Map: {GAME_MODES.find((g) => g.id === activeGameMode)?.title ?? 'Vosk Valley'}</span>
              <span className="font-mono text-[10px] text-amber-300">CHANGE</span>
            </button>

            <button
              type="button"
              onClick={() => setIsReady((v) => !v)}
              className={`mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border font-display text-xs font-black tracking-wider transition-colors ${
                isReady
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                  : 'border-white/20 bg-white/10 text-white hover:bg-white/18'
              }`}
            >
              {isReady && <Check className="h-4 w-4 stroke-[2.8]" />}
              {isReady ? 'READY — CLICK TO UNREADY' : 'READY UP'}
            </button>

            {isHost ? (
              <button
                type="button"
                onClick={handleStartWorld}
                disabled={!canStart}
                className={`mt-2 flex h-12 w-full items-center justify-center rounded-xl font-display text-sm font-black tracking-wider transition-all ${
                  canStart
                    ? 'bg-emerald-400 text-[#0c1410] shadow-lg hover:bg-emerald-300 active:scale-[0.99]'
                    : 'cursor-not-allowed border border-white/10 bg-white/8 text-white/45'
                }`}
              >
                {canStart ? 'START GAME' : `WAITING (${readyCount}/${totalCount} READY)`}
              </button>
            ) : (
              <div className="mt-2 flex h-12 w-full items-center justify-center rounded-xl border border-white/10 bg-white/6 px-3 text-center text-[11px] font-semibold text-white/75">
                {allReady
                  ? 'Everyone ready — waiting for party leader...'
                  : isReady
                    ? `Waiting for squad (${readyCount}/${totalCount} ready)`
                    : 'Press Ready Up so leader can start'}
              </div>
            )}
          </div>
        </>
      )}

      {/* VOSK CITY RP HUD */}
      {phase === 'world' && activeGameMode === 'cityrp' && rpHud && !activeOverlayFeature && !isLockerOpen && (
        <VoskCityRpHud
          hud={rpHud}
          isPhoneOpen={isRpPhoneOpen}
          onTogglePhone={() => setIsRpPhoneOpen((v) => !v)}
          onInteract={(alt) => controllerRef.current?.rpInteract(alt)}
          onToggleVehicle={() => controllerRef.current?.toggleVehicle()}
          onSelectRole={(role) => controllerRef.current?.rpSelectRole(role)}
          onStartMission={(id) => controllerRef.current?.rpStartMission(id)}
          onSpawnVehicle={(kind) => controllerRef.current?.rpSpawnVehicle(kind)}
          onSetWaypoint={(id) => controllerRef.current?.rpSetWaypoint(id)}
          onBribePolice={() => controllerRef.current?.rpBribePolice()}
          onBankAction={(action, amount) => controllerRef.current?.rpBankAction(action, amount)}
          onVehicleMod={(mod, colorHex) => controllerRef.current?.rpVehicleMod(mod, colorHex)}
          onRefuel={() => controllerRef.current?.rpRefuel()}
          onSetTimeOfDay={(tod) => {
            setTimeOfDay(tod);
            controllerRef.current?.setTimeOfDay(tod);
          }}
          onToggleFog={() => controllerRef.current?.rpToggleFog()}
          onHonk={() => controllerRef.current?.rpHonk()}
          onToggleSiren={() => controllerRef.current?.rpToggleSiren()}
          onOpenModes={() => setIsModePickerOpen(true)}
        />
      )}

      {/* PARTY MODE LIVE HUD (Fall Vosk / Hex Drop / Stunt Rally) */}
      {phase === 'world' && activeGameMode !== 'valley' && activeGameMode !== 'cityrp' && partyHud && (
        <>
          {/* Giant Countdown */}
          {partyHud.phase === 'countdown' && partyHud.countdown > 0 && (
            <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
              <div className="flex flex-col items-center">
                <span className="font-display text-8xl font-black text-[#FDE047]" style={{ textShadow: '0 6px 0 #11131C, 0 0 40px rgba(250,204,21,0.75)' }}>
                  {partyHud.countdown}
                </span>
                <span className="mt-2 rounded-full bg-[#0E1328]/90 px-4 py-1 font-display text-sm font-black text-white ring-2 ring-[#F472B6]">
                  {GAME_MODES.find((g) => g.id === activeGameMode)?.title}
                </span>
              </div>
            </div>
          )}

          {/* Top-Left Live Rank & Timer */}
          <div className="pointer-events-auto absolute top-16 left-4 z-30 flex items-center gap-2 rounded-2xl bg-[#0E1328]/92 px-3.5 py-2 text-white ring-1 ring-white/20 shadow-2xl">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FACC15] to-[#F97316] font-display text-lg font-black text-[#11131C]">
              #{partyHud.rank}
            </div>
            <div className="leading-tight">
              <p className="font-display text-xs font-black tracking-wide text-[#F472B6]">
                {GAME_MODES.find((g) => g.id === activeGameMode)?.title}
              </p>
              <p className="font-mono text-[11px] font-bold text-white/85 tabular-nums">
                {(partyHud.elapsedMs / 1000).toFixed(1)}s
                {activeGameMode === 'fallguys' && ` · CP ${partyHud.checkpoint}/${partyHud.totalCheckpoints}`}
                {activeGameMode === 'hexdrop' && ` · ${partyHud.aliveCount} Alive`}
                {activeGameMode === 'rally' && ` · Lap ${partyHud.lap}/${partyHud.totalLaps}`}
              </p>
            </div>
          </div>

          {/* Top-Right Compact Live Leaderboard */}
          <div className="pointer-events-none absolute top-16 right-4 z-30 w-[190px] rounded-2xl bg-[#0E1328]/90 p-2.5 text-white ring-1 ring-white/15 shadow-xl">
            <p className="mb-1.5 font-display text-[10px] font-black tracking-wider text-[#FACC15]">LIVE STANDINGS</p>
            <div className="space-y-1">
              {partyHud.standings.slice(0, 6).map((s, idx) => (
                <div
                  key={s.id}
                  className={`flex items-center justify-between rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                    s.isSelf ? 'bg-[#38BDF8]/25 text-[#BAE6FD] ring-1 ring-[#38BDF8]/60' : s.eliminated ? 'opacity-40 line-through' : 'bg-white/5 text-white/85'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span className="font-mono text-[9px] text-white/60">{idx + 1}.</span>
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="truncate">{s.name}</span>
                  </span>
                  {s.finished && <Crown className="h-3 w-3 shrink-0 text-[#FACC15]" />}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom-Left Quick Controls & Speedometer for Rally */}
          <div className="pointer-events-auto absolute bottom-4 left-4 z-30 flex items-center gap-2">
            {activeGameMode === 'rally' && (
              <div className="flex items-center gap-2 rounded-2xl bg-[#0E1328]/92 px-3 py-2 text-white ring-1 ring-white/20">
                <Gauge className="h-5 w-5 text-[#38BDF8]" />
                <span className="font-display text-lg font-black tabular-nums">{partyHud.speedKmh}</span>
                <span className="font-mono text-[9px] text-white/60">KM/H</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => controllerRef.current?.restartPartyMode()}
              className="rounded-xl bg-[#FDE047] px-3 py-2 font-display text-xs font-black text-[#11131C] shadow-lg"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={() => setIsModePickerOpen(true)}
              className="rounded-xl bg-[#EC4899] px-3 py-2 font-display text-xs font-black text-white shadow-lg"
            >
              Modes
            </button>
            <button
              type="button"
              onClick={() => handleLaunchGameMode('valley')}
              className="rounded-xl bg-[#0E1328]/90 px-3 py-2 font-display text-xs font-black text-white ring-1 ring-white/20"
            >
              Back to Valley
            </button>
          </div>

          {/* Finish / Eliminated Modal */}
          {(partyHud.phase === 'finished' || partyHud.phase === 'eliminated') && (
            <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-4">
              <div className="w-full max-w-sm rounded-3xl border-2 border-[#FACC15] bg-[#0E1328]/96 p-6 text-center text-white shadow-2xl">
                <Crown className={`mx-auto h-12 w-12 ${partyHud.phase === 'finished' ? 'text-[#FACC15]' : 'text-[#FB7185]'}`} />
                <h3 className="mt-2 font-display text-2xl font-black tracking-wide">
                  {partyHud.phase === 'finished' ? (partyHud.rank === 1 ? 'VICTORY!' : `FINISHED #${partyHud.rank}`) : 'ELIMINATED'}
                </h3>
                <p className="mt-1 font-mono text-xs text-white/75">
                  Time: {(partyHud.elapsedMs / 1000).toFixed(2)}s · Winner: {partyHud.winnerName ?? 'You'}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartPartyMode()}
                    className="w-full rounded-xl bg-[#FDE047] py-2.5 font-display text-sm font-black text-[#11131C]"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModePickerOpen(true)}
                    className="w-full rounded-xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] py-2.5 font-display text-sm font-black text-white"
                  >
                    Switch Map / Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchGameMode('valley')}
                    className="w-full rounded-xl bg-white/10 py-2 font-display text-xs font-bold text-white"
                  >
                    Return to Vosk Valley
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* OPEN WORLD PHASE: Radar Minimap, Quest Tracker, Car Speedometer & Prompts! */}
      {phase === 'world' && activeGameMode === 'valley' && !activeOverlayFeature && !isLockerOpen && (
        <>
          {/* Circular Radar Minimap (top-left) */}
          <div className="pointer-events-auto absolute top-16 left-4 z-30 flex flex-col items-start gap-1.5">
            <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-[#38BDF8]/70 bg-[#0B1024]/92 shadow-2xl">
              <svg viewBox="0 0 112 112" className="h-full w-full">
                {/* 3-ring highway network (r=76, r=148, r=218) */}
                <circle cx="56" cy="56" r={(76 / (WORLD_PLAYABLE_RADIUS + 8)) * 48} fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="2.4" />
                <circle cx="56" cy="56" r={(148 / (WORLD_PLAYABLE_RADIUS + 8)) * 48} fill="none" stroke="rgba(229,169,60,0.34)" strokeWidth="2.4" />
                <circle cx="56" cy="56" r={(218 / (WORLD_PLAYABLE_RADIUS + 8)) * 48} fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="2.2" />
                <line x1="56" y1="10" x2="56" y2="102" stroke="rgba(255,255,255,0.16)" strokeWidth="2.0" />
                <line x1="10" y1="56" x2="102" y2="56" stroke="rgba(255,255,255,0.16)" strokeWidth="2.0" />
                <line x1="22" y1="22" x2="90" y2="90" stroke="rgba(255,255,255,0.11)" strokeWidth="1.6" />
                <line x1="90" y1="22" x2="22" y2="90" stroke="rgba(255,255,255,0.11)" strokeWidth="1.6" />
                {/* Emerald Lake (-112, -86, r=34) */}
                <circle cx={mapCoord(-112)} cy={mapCoord(-86)} r={(34 / (WORLD_PLAYABLE_RADIUS + 8)) * 48} fill="rgba(34,116,144,0.82)" />
                {/* Blips: Stars, Cars, VR Zones, Remote Players */}
                {telemetry.blips.map((b, i) => (
                  <circle
                    key={i}
                    cx={mapCoord(b.x)}
                    cy={mapCoord(b.z)}
                    r={b.kind === 'zone' ? 3.0 : b.kind === 'car' ? 2.4 : b.kind === 'remote' ? 2.6 : 1.8}
                    fill={b.color}
                  />
                ))}
                {/* Self rotating direction arrow */}
                <g transform={`translate(${mapCoord(telemetry.x)}, ${mapCoord(telemetry.z)}) rotate(${(-telemetry.yaw * 180) / Math.PI + 180})`}>
                  <polygon points="0,-5.5 4,4.5 0,2 -4,4.5" fill="#FFFFFF" stroke="#0B1024" strokeWidth="1" />
                </g>
              </svg>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[#0b0f17]/86 px-2.5 py-1 font-mono text-[10px] font-bold text-white border border-white/12">
              <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
              <span>{telemetry.starsCollected}/{telemetry.totalStars}</span>
              <span className="text-white/30">·</span>
              <Flame className="h-3 w-3 text-[#4ADE80]" />
              <span>{telemetry.ringsCleared}/{telemetry.totalRings}</span>
            </div>
            <div className="flex items-center gap-0.5 rounded-lg border border-white/12 bg-[#0b0f17]/84 p-0.5">
              {(
                [
                  ['day', 'Day'],
                  ['golden', 'Gold'],
                  ['sunset', 'Dusk'],
                  ['night', 'Night'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTimeOfDay(id);
                    controllerRef.current?.setTimeOfDay(id);
                  }}
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-semibold transition-colors ${
                    timeOfDay === id ? 'bg-amber-400/90 text-[#0b0f17]' : 'text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Collapsible Live Quest Tracker (top-right) */}
          <div className="pointer-events-auto absolute top-16 right-4 z-30 w-[215px]">
            <button
              type="button"
              onClick={() => setIsQuestTrackerOpen((v) => !v)}
              className="flex w-full items-center justify-between rounded-t-xl bg-[#0E1328]/92 px-3 py-1.5 font-display text-[11px] font-black tracking-wide text-[#FACC15] ring-1 ring-white/15"
            >
              <span className="flex items-center gap-1.5"><Target className="h-3.5 w-3.5" /> VALLEY QUESTS</span>
              <span className="text-white/60">{isQuestTrackerOpen ? '−' : '+'}</span>
            </button>
            {isQuestTrackerOpen && (
              <div className="space-y-1.5 rounded-b-xl bg-[#0E1328]/88 p-2.5 ring-1 ring-white/15">
                {openWorldQuests.map((q) => {
                  const done = q.cur >= q.max;
                  return (
                    <div key={q.id} className="text-[10px]">
                      <div className="flex justify-between font-bold text-white/90">
                        <span className={done ? 'text-[#4ADE80] line-through' : ''}>{q.label}</span>
                        <span className="font-mono tabular-nums">{q.cur}/{q.max}</span>
                      </div>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (q.cur / q.max) * 100)}%`, backgroundColor: done ? '#4ADE80' : q.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {micPermissionNote && (
            <div className="pointer-events-auto absolute top-48 left-4 z-30 max-w-[200px] rounded-xl bg-[#FDE047] px-3 py-1.5 text-[11px] font-bold text-[#11131C]">
              {micPermissionNote}
            </div>
          )}

          {/* Proximity Prompts: Center Party Portal / Drive Car / Talk NPC / Enter VR Exhibit */}
          {(nearCenterPortal || nearestCar || nearestNpc || nearestZone) && !telemetry.inCarId && (
            <div className="pointer-events-auto absolute bottom-20 left-1/2 z-30 flex -translate-x-1/2 flex-wrap justify-center gap-2">
              {nearCenterPortal && (
                <button
                  type="button"
                  onClick={() => setIsModePickerOpen(true)}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] via-[#8B5CF6] to-[#38BDF8] px-4 py-2 font-display text-sm font-black text-white shadow-xl ring-2 ring-[#FDE047]"
                >
                  <span className="rounded bg-[#11131C] px-1.5 py-0.5 font-mono text-[11px] text-[#FDE047]">E</span>
                  <Crown className="h-4 w-4 text-[#FDE047]" />
                  Party Modes (Fall Vosk!)
                </button>
              )}
              {nearestCar && (
                <button
                  type="button"
                  onClick={() => controllerRef.current?.toggleVehicle()}
                  style={{ backgroundColor: nearestCar.accent }}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2 font-display text-sm font-black text-[#11131C] shadow-xl hover:scale-105"
                >
                  <span className="rounded bg-[#11131C] px-1.5 py-0.5 font-mono text-[11px] text-white">F</span>
                  <Car className="h-4 w-4" />
                  Drive {nearestCar.name}
                </button>
              )}
              {nearestNpc && (
                <button
                  type="button"
                  onClick={() => openInWorldFeature(nearestNpc.featureId)}
                  style={{ backgroundColor: nearestNpc.accent }}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2 font-display text-sm font-black text-[#11131C] shadow-xl hover:scale-105"
                >
                  <span className="rounded bg-[#11131C] px-1.5 py-0.5 font-mono text-[11px] text-white">E</span>
                  Talk to {nearestNpc.name}
                </button>
              )}
              {!nearestNpc && nearestZone && (
                <button
                  type="button"
                  onClick={() => openInWorldFeature(nearestZone.id)}
                  style={{ backgroundColor: nearestZone.accent }}
                  className="flex items-center gap-2 rounded-2xl px-4 py-2 font-display text-sm font-black text-[#11131C] shadow-xl hover:scale-105"
                >
                  <span className="rounded bg-[#11131C] px-1.5 py-0.5 font-mono text-[11px] text-white">E</span>
                  {nearestZone.actionLabel}
                </button>
              )}
            </div>
          )}

          {/* LIVE ARCADE SPEEDOMETER & TURBO BOOST METER (when driving a car!) */}
          {telemetry.inCarId ? (
            <div className="pointer-events-auto absolute bottom-4 left-4 z-30 flex items-center gap-3 rounded-2xl bg-[#0E1328]/92 px-4 py-2.5 text-white ring-1 ring-white/20 shadow-2xl">
              <Gauge className="h-6 w-6" style={{ color: telemetry.inCarAccent ?? '#38BDF8' }} />
              <div>
                <div className="flex items-baseline gap-1.5 leading-none">
                  <span className="font-display text-2xl font-black tabular-nums">{telemetry.speedKmh}</span>
                  <span className="font-mono text-[10px] font-bold text-white/60">KM/H</span>
                </div>
                <div className="mt-1 h-2 w-28 overflow-hidden rounded-full bg-white/15">
                  <div className={`h-full rounded-full transition-all ${telemetry.boosting ? 'bg-[#38BDF8]' : 'bg-[#FDE047]'}`} style={{ width: `${telemetry.boostCharge}%` }} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => controllerRef.current?.toggleVehicle()}
                className="rounded-xl bg-white/12 px-2.5 py-1.5 font-mono text-[10px] font-black text-white hover:bg-[#F43F5E]"
              >
                [F] EXIT
              </button>
            </div>
          ) : (
            <div className="pointer-events-auto absolute bottom-4 left-4 z-30 flex items-center gap-2">
              <button
                type="button"
                onClick={handleWorldMicClick}
                className={`flex h-10 items-center gap-1.5 rounded-xl px-3 font-display text-xs font-black shadow-lg ${isWorldMicActive ? 'bg-[#4ADE80] text-[#11131C]' : 'bg-[#F43F5E] text-white'}`}
              >
                {isWorldMicActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                <span>{isWorldMicActive ? 'MIC ON' : 'MUTED'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleDeafen}
                className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-lg ${isDeafened ? 'bg-[#F43F5E] text-white' : 'bg-[#0E1328]/90 text-white ring-1 ring-white/20'}`}
              >
                {isDeafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
              </button>
              <span className="hidden rounded-xl bg-[#0E1328]/84 px-3 py-2 font-mono text-[10px] font-bold text-white/75 ring-1 ring-white/15 sm:inline-block">
                WASD · F Drive · Shift Boost · E Open VR
              </span>
            </div>
          )}
        </>
      )}

      {/* Lobby Manage Drawer */}
      {isLobbyPanelOpen && (
        <div className="pointer-events-auto absolute top-16 left-[260px] z-40 w-[min(320px,90vw)] rounded-2xl bg-[#0E1328]/95 p-4 text-white ring-1 ring-white/20 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-black">SQUAD LOBBY</h3>
            <button type="button" onClick={() => setIsLobbyPanelOpen(false)}><X className="h-4 w-4 text-white/70" /></button>
          </div>
          <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
            {orderedLobbyMembers.map((m, idx) => (
              <div key={m.uid} className="flex items-center justify-between rounded-xl bg-white/8 px-2.5 py-1.5">
                <div className="flex min-w-0 items-center gap-2">
                  <DecoratedAvatar src={m.avatar} alt={m.displayName} decorationId={m.avatarDecoration} sizeClass="h-7 w-7" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-xs font-extrabold">
                      {idx === 0 && <Crown className="h-3 w-3 fill-[#FACC15] text-[#F59E0B]" />}
                      {m.displayName}
                    </p>
                    <p className="truncate font-mono text-[10px] text-white/60">@{m.username}</p>
                  </div>
                </div>
                {isHost && m.uid !== selfMember.uid && (
                  <button type="button" onClick={() => handleKickMember(m.uid)} className="rounded bg-[#F43F5E]/25 p-1 text-[#FDA4AF]">
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={handleJoinCustomCode} className="mt-3 flex gap-1.5">
            <input value={joinCodeInput} onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())} placeholder="Join code..." className="min-w-0 flex-1 rounded-xl bg-white/10 px-2.5 py-1.5 font-mono text-xs text-white" />
            <button type="submit" className="rounded-xl bg-[#FDE047] px-3 font-display text-xs font-black text-[#11131C]">Join</button>
          </form>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => handleCopy('link', inviteUrl)} className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-white/10 py-1.5 text-[11px] font-bold"><Link2 className="h-3.5 w-3.5" /> Copy link</button>
            <button type="button" onClick={handleCreateNewLobby} className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#38BDF8] py-1.5 text-[11px] font-black text-[#0F172A]"><RefreshCw className="h-3.5 w-3.5" /> New</button>
          </div>
        </div>
      )}

      {/* Bottom-Right Fortnite Pill Bar */}
      {phase !== 'loading' && !activeOverlayFeature && (
        <div className="pointer-events-auto absolute right-4 bottom-4 z-30 flex items-center gap-2">
          {phase === 'lobby' && (
            <button type="button" onClick={handleWorldMicClick} className={`flex h-10 items-center gap-1.5 rounded-full px-3.5 font-display text-xs font-black ${isWorldMicActive ? 'bg-[#4ADE80] text-[#11131C]' : 'bg-[#0E1328]/90 text-white ring-1 ring-white/25'}`}>
              {isWorldMicActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              <span>{isWorldMicActive ? 'MIC' : 'MUTED'}</span>
            </button>
          )}
          {phase === 'world' && (
            <>
              <button type="button" onClick={() => controllerRef.current?.resetCamera()} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0E1328]/90 text-white ring-1 ring-white/20">
                <RotateCcw className="h-4 w-4" />
              </button>
              <button type="button" onClick={handleReturnToLobby} className="flex h-10 items-center rounded-full bg-[#0E1328]/90 px-4 font-display text-xs font-black text-white ring-1 ring-white/20">
                LOBBY
              </button>
            </>
          )}
          <button type="button" onClick={() => { setIsEmoteOpen(false); setIsChatOpen((v) => !v); }} className={`flex h-10 items-center gap-1.5 rounded-full px-4 font-display text-xs font-black ring-1 ${isChatOpen ? 'bg-white text-[#11131C] ring-white' : 'bg-[#0E1328]/90 text-white ring-white/20'}`}>
            <MessageSquare className="h-3.5 w-3.5" /> CHAT
          </button>
          <button type="button" onClick={() => { setIsChatOpen(false); setIsEmoteOpen((v) => !v); }} className={`flex h-10 items-center gap-1.5 rounded-full px-4 font-display text-xs font-black ring-1 ${isEmoteOpen ? 'bg-[#FDE047] text-[#11131C] ring-[#FDE047]' : 'bg-[#0E1328]/90 text-white ring-white/20'}`}>
            <span className="rounded bg-white/15 px-1 font-mono text-[10px]">B</span> EMOTE
          </button>
        </div>
      )}

      {isChatOpen && phase !== 'loading' && !activeOverlayFeature && (
        <form onSubmit={handleSendWorldChat} className="pointer-events-auto absolute right-4 bottom-16 z-40 flex w-[min(320px,88vw)] items-center gap-2 rounded-2xl bg-[#0E1328]/95 p-2 ring-1 ring-white/20 shadow-2xl">
          <input autoFocus value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Say something overhead..." maxLength={90} className="h-9 min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white" />
          <button type="submit" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDE047] text-[#11131C]"><Send className="h-4 w-4" /></button>
        </form>
      )}

      {isEmoteOpen && phase !== 'loading' && !activeOverlayFeature && (
        <div className="pointer-events-auto absolute right-4 bottom-16 z-40 flex items-center gap-1.5 rounded-2xl bg-[#0E1328]/95 p-2 ring-1 ring-white/20 shadow-2xl">
          {EMOTE_BUTTONS.map((em) => (
            <button key={em.id} type="button" onClick={() => handleTriggerEmote(em.id)} className="flex flex-col items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-white hover:bg-[#FDE047] hover:text-[#11131C]">
              {em.icon}
              <span className="font-display text-[10px] font-extrabold">{em.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* IN-WORLD 3D LOCKER */}
      {isLockerOpen && phase !== 'loading' && (
        <div className="pointer-events-auto absolute top-16 right-4 bottom-20 z-30 flex w-[min(320px,90vw)] flex-col rounded-3xl bg-[#0E1328]/94 p-5 text-white ring-1 ring-white/20 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><Shirt className="h-4 w-4 text-[#38BDF8]" /><h3 className="font-display text-base font-black">LOCKER</h3></div>
            <button type="button" onClick={() => setIsLockerOpen(false)}><X className="h-4 w-4 text-white/70" /></button>
          </div>
          <p className="mt-1 text-xs text-white/65">Each hero has unique hair, armor, visor & back gear.</p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {WORLD_OUTFITS.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setOutfitId(o.id)}
                className={`flex flex-col items-center gap-2 rounded-2xl p-3 ${o.id === outfitId ? 'bg-white text-[#11131C] ring-2 ring-[#FDE047]' : 'bg-white/8 text-white hover:bg-white/15'}`}
              >
                <span className="h-10 w-10 rounded-full border-2 border-[#11131C]" style={{ background: `linear-gradient(135deg, ${o.primaryHex}, ${o.secondaryHex})` }} />
                <span className="font-display text-xs font-black">{o.label}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => openInWorldFeature('shop')} className="mt-auto w-full rounded-xl bg-[#22D3EE] py-2.5 font-display text-xs font-black text-[#0F172A]">Open 3D Style Shop</button>
        </div>
      )}

      {/* TRUE VR SPATIAL FEATURE PANEL (right-docked so you STILL SEE the live 3D exhibit on the left!) */}
      {activeOverlayFeature && phase !== 'loading' && (
        <div
          className={`pointer-events-auto absolute top-16 bottom-3 z-40 flex flex-col overflow-hidden rounded-3xl border-2 border-white/25 bg-[#101528]/96 shadow-2xl transition-all ${
            isVrExpanded ? 'inset-x-3' : 'right-3 w-[min(540px,92vw)]'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0C1122] px-3.5 py-2.5 text-white">
            <div className="flex items-center gap-2">
              <button type="button" onClick={closeOverlays} className="inline-flex items-center gap-1 rounded-xl bg-[#FDE047] px-2.5 py-1.5 font-display text-[11px] font-black text-[#11131C]">
                <ArrowLeft className="h-3.5 w-3.5 stroke-[2.8]" /> World
              </button>
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: FEATURE_LABELS[activeOverlayFeature].accent }} />
              <span className="font-display text-xs font-black tracking-wide">{FEATURE_LABELS[activeOverlayFeature].title}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsVrExpanded((v) => !v)}
                title={isVrExpanded ? 'Side-by-side VR view' : 'Expand full view'}
                className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
              >
                {isVrExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button type="button" onClick={closeOverlays} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="relative flex-1 overflow-hidden">
            {renderInWorldFeature ? renderInWorldFeature(activeOverlayFeature, closeOverlays) : null}
          </div>
        </div>
      )}

      {/* Invite Friends Modal */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setIsInviteModalOpen(false)}>
          <div className="w-full max-w-md rounded-3xl bg-[#0E1328] p-5 text-white ring-1 ring-white/20 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black">Invite to Vosk Valley</h3>
              <button type="button" onClick={() => setIsInviteModalOpen(false)}><X className="h-5 w-5 text-white/70" /></button>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/15">
              <span className="flex-1 truncate font-mono text-xs font-extrabold">{roomCode}</span>
              <button type="button" onClick={() => handleCopy('link', inviteUrl)} className="inline-flex items-center gap-1 rounded-lg bg-[#4ADE80] px-2.5 py-1 text-[11px] font-black text-[#11131C]">
                {copiedKey === 'link' ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Link2 className="h-3.5 w-3.5" /> Copy link</>}
              </button>
            </div>
            <div className="mt-4 max-h-60 space-y-2 overflow-y-auto">
              {friendMembers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/20 p-4 text-center text-xs text-white/55">Share the link above to invite friends.</p>
              ) : (
                friendMembers.map((peer) => {
                  const sent = Boolean(invitedUids[peer.uid]);
                  return (
                    <div key={peer.uid} className="flex items-center justify-between rounded-xl bg-white/8 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <DecoratedAvatar src={peer.avatar} alt={peer.displayName} decorationId={peer.avatarDecoration} sizeClass="h-8 w-8" />
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold">{peer.displayName}</p>
                          <p className="truncate font-mono text-[11px] text-white/55">@{peer.username}</p>
                        </div>
                      </div>
                      <button type="button" disabled={sent} onClick={() => handleInviteFriend(peer.uid)} className={`rounded-lg px-3 py-1.5 text-xs font-black ${sent ? 'bg-[#4ADE80]/20 text-[#86EFAC]' : 'bg-[#FDE047] text-[#11131C]'}`}>
                        {sent ? 'Sent' : 'Invite'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
      {/* Party Modes & Maps Picker Modal (Fall Vosk, Hex Drop, Stunt Rally, Vosk Valley) */}
      {isModePickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/68 p-4"
          onClick={() => setIsModePickerOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border-2 border-[#38BDF8]/50 bg-[#0E1328] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 font-display text-2xl font-black tracking-wide">
                  <Crown className="h-6 w-6 text-[#FACC15]" />
                  PARTY MODES & MAPS
                </h3>
                <p className="mt-0.5 text-xs text-white/65">
                  Pick a mode to play solo with bots or launch together with your whole squad!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModePickerOpen(false)}
                className="rounded-xl bg-white/10 p-2 text-white/75 hover:bg-white/20 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {GAME_MODES.map((m) => {
                const isActive = activeGameMode === m.id && phase === 'world';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleLaunchGameMode(m.id)}
                    className={`group relative overflow-hidden rounded-2xl p-4 text-left text-white shadow-xl transition-[transform,filter] duration-150 hover:brightness-110 active:scale-[0.98] ${
                      isActive ? 'ring-3 ring-[#FDE047]' : 'ring-1 ring-white/20'
                    }`}
                    style={{ background: m.gradient }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-black/30 px-2 py-0.5 font-mono text-[10px] font-black tracking-wider">
                        {m.badge}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-white/90">
                        {m.playersLabel}
                      </span>
                    </div>
                    <h4 className="mt-3 font-display text-xl font-black tracking-wide drop-shadow">
                      {m.title}
                    </h4>
                    <p className="mt-1 text-xs font-semibold text-white/90">
                      {m.subtitle}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="rounded-md bg-black/25 px-2 py-0.5 font-mono text-[9px] font-bold text-white/90">
                        {m.controlsHint}
                      </span>
                      <span className="rounded-xl bg-[#FDE047] px-3 py-1 font-display text-xs font-black text-[#11131C] shadow">
                        {isActive ? 'PLAYING' : 'PLAY →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* SYNCHRONIZED SQUAD MODE READY-CHECK MODAL */}
      {modeProposal && modeProposalStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-400 bg-[#0f172a] p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-wider text-amber-300">
                  MATCH READY-CHECK
                </p>
                <h3 className="mt-0.5 font-display text-2xl font-black tracking-wide">
                  {GAME_MODES.find((g) => g.id === modeProposal.mode)?.title ?? modeProposal.mode.toUpperCase()}
                </h3>
                <p className="text-xs text-white/70">
                  Proposed by {modeProposal.proposerName} · {modeProposalStatus.readyCount}/{modeProposalStatus.totalCount} Ready
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelModeProposal}
                className="rounded-lg bg-white/10 p-1.5 text-white/75 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-52 space-y-1.5 overflow-y-auto">
              {orderedLobbyMembers.map((m) => {
                const ready = modeProposal.readyUids.includes(m.uid);
                return (
                  <div
                    key={m.uid}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                      ready ? 'border-emerald-400/50 bg-emerald-500/15' : 'border-white/10 bg-white/6'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <DecoratedAvatar src={m.avatar} alt={m.displayName} decorationId={m.avatarDecoration} sizeClass="h-8 w-8" />
                      <span className="truncate font-display text-xs font-extrabold">{m.displayName}</span>
                    </div>
                    <span className={`font-mono text-[10px] font-black ${ready ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {ready ? 'READY ✓' : 'WAITING...'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleToggleModeReady}
                className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-black tracking-wider ${
                  modeProposalStatus.selfReady
                    ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                    : 'bg-emerald-400 text-[#0c1410] hover:bg-emerald-300'
                }`}
              >
                {modeProposalStatus.selfReady && <Check className="h-4 w-4 stroke-[3]" />}
                {modeProposalStatus.selfReady ? 'READY — CLICK TO UNREADY' : 'READY FOR MATCH'}
              </button>

              {modeProposalStatus.allReady && (modeProposal.proposerUid === selfMember.uid || isHost) && (
                <button
                  type="button"
                  onClick={() => {
                    const target = GAME_MODES.find((g) => g.id === modeProposal.mode)?.id;
                    if (target) handleConfirmModeProposal(target);
                  }}
                  className="flex h-11 w-full items-center justify-center rounded-xl bg-amber-400 font-display text-sm font-black text-[#0f172a]"
                >
                  LAUNCH NOW
                </button>
              )}

              <button
                type="button"
                onClick={handleCancelModeProposal}
                className="w-full rounded-xl bg-white/8 py-2 font-mono text-[11px] font-bold text-white/70 hover:bg-white/15"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
