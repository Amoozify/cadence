import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Headphones,
  Link2,
  LogOut,
  Music2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  SkipBack,
  SkipForward,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  MediaPartyChatMsg,
  MediaPartyMember,
  MediaPartyNetClient,
  MediaPartyReaction,
  MusicPartyState,
  buildMediaInviteUrl,
  computeSyncedPosition,
  generateMediaRoomCode,
  sanitizeMediaRoomCode,
} from '../lib/mediaPartyNet';
import {
  MusicDeckSnapshot,
  MusicTrack,
  formatTrackTime,
  musicDeckEngine,
} from '../lib/musicDeckEngine';
import { MemberPresence } from '../types/voice';

interface MusicTogetherPanelProps {
  selfUid?: string;
  userDisplayName?: string;
  members?: MemberPresence[];
  friendPeerUids?: string[];
  snap: MusicDeckSnapshot;
  availableTracks: MusicTrack[];
  initialInviteCode?: string | null;
  onClearInviteCode?: () => void;
  onRoomPresenceChange?: (active: boolean, listenerCount: number) => void;
  onShareTrackToDm?: (peerUid: string, track: MusicTrack, note?: string) => void;
  onOpenDm?: (peerUid: string) => void;
}

const REACTIONS = ['🔥', '🎵', '💃', '❤️'];

function getSelfAvatar(members: MemberPresence[], selfUid: string): string {
  return members.find((m) => m.uid === selfUid)?.avatar || '';
}

function getSelfUsername(members: MemberPresence[], selfUid: string, fallback: string): string {
  return (
    members.find((m) => m.uid === selfUid)?.username ||
    fallback.toLowerCase().replace(/\s+/g, '') ||
    'listener'
  );
}

export const MusicTogetherPanel: React.FC<MusicTogetherPanelProps> = ({
  selfUid = '',
  userDisplayName = 'Listener',
  members = [],
  friendPeerUids = [],
  snap,
  availableTracks,
  initialInviteCode = null,
  onClearInviteCode,
  onRoomPresenceChange,
  onShareTrackToDm,
  onOpenDm,
}) => {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState('');
  const [pendingInvite, setPendingInvite] = useState<string | null>(initialInviteCode);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'offline'>('offline');
  const [roomMembers, setRoomMembers] = useState<MediaPartyMember[]>([]);
  const [roomState, setRoomState] = useState<MusicPartyState | null>(null);
  const [lastAction, setLastAction] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<MediaPartyChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [floatingReactions, setFloatingReactions] = useState<MediaPartyReaction[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [invitedUids, setInvitedUids] = useState<Record<string, boolean>>({});
  const [trackQuery, setTrackQuery] = useState('');
  const [scrubValue, setScrubValue] = useState<number | null>(null);

  const clientRef = useRef<MediaPartyNetClient<MusicPartyState> | null>(null);
  const roomStateRef = useRef<MusicPartyState | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const remoteGuardTimerRef = useRef<number | null>(null);
  const joinedAtRef = useRef<number>(Date.now());
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialInviteCode && !roomCode) {
      setPendingInvite(initialInviteCode);
      setJoinInput(initialInviteCode);
    }
  }, [initialInviteCode, roomCode]);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  useEffect(() => {
    onRoomPresenceChange?.(Boolean(roomCode), roomMembers.length);
  }, [roomCode, roomMembers.length, onRoomPresenceChange]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length]);

  const effectiveSelfUid = useMemo(
    () => selfUid || `guest-${Math.random().toString(36).slice(2, 8)}`,
    [selfUid]
  );

  const markApplyingRemote = useCallback(() => {
    isApplyingRemoteRef.current = true;
    if (remoteGuardTimerRef.current !== null) {
      window.clearTimeout(remoteGuardTimerRef.current);
    }
    remoteGuardTimerRef.current = window.setTimeout(() => {
      isApplyingRemoteRef.current = false;
    }, 650);
  }, []);

  const applyRemoteMusicState = useCallback(
    (incoming: MusicPartyState) => {
      setRoomState(incoming);
      if (incoming.lastActionText) {
        setLastAction(incoming.lastActionText);
      }

      if (!incoming.track) return;
      markApplyingRemote();

      const snapNow = musicDeckEngine.getSnapshot();
      const targetPos = computeSyncedPosition(
        incoming.positionSec,
        incoming.isPlaying,
        incoming.updatedAt,
        Date.now(),
        incoming.track.durationSec || undefined
      );

      if (snapNow.currentTrack?.id !== incoming.track.id) {
        musicDeckEngine.playTrack(incoming.track, availableTracks.length ? availableTracks : [incoming.track]);
        window.setTimeout(() => {
          if (incoming.track && !incoming.track.isLive && targetPos > 0.5) {
            musicDeckEngine.seek(targetPos);
          }
          if (!incoming.isPlaying) {
            musicDeckEngine.pause();
          }
        }, 420);
      } else {
        if (
          !incoming.track.isLive &&
          Math.abs((snapNow.currentTime || 0) - targetPos) > 1.8
        ) {
          musicDeckEngine.seek(targetPos);
        }
        if (incoming.isPlaying && !snapNow.isPlaying) {
          musicDeckEngine.togglePlay();
        } else if (!incoming.isPlaying && snapNow.isPlaying) {
          musicDeckEngine.pause();
        }
      }
    },
    [availableTracks, markApplyingRemote]
  );

  const broadcastState = useCallback(
    (next: Omit<MusicPartyState, 'updatedAt' | 'updatedByUid' | 'updatedByName'>) => {
      const packet: MusicPartyState = {
        ...next,
        updatedAt: Date.now(),
        updatedByUid: effectiveSelfUid,
        updatedByName: userDisplayName,
      };
      setRoomState(packet);
      if (packet.lastActionText) setLastAction(packet.lastActionText);
      clientRef.current?.sendState(packet);
    },
    [effectiveSelfUid, userDisplayName]
  );

  // Connect WebSocket client whenever roomCode is active
  useEffect(() => {
    if (!roomCode) {
      if (clientRef.current) {
        clientRef.current.disconnect();
        clientRef.current = null;
      }
      setRoomMembers([]);
      setStatus('offline');
      return;
    }

    joinedAtRef.current = Date.now();
    const selfMeta: MediaPartyMember = {
      uid: effectiveSelfUid,
      displayName: userDisplayName,
      username: getSelfUsername(members, effectiveSelfUid, userDisplayName),
      avatar: getSelfAvatar(members, effectiveSelfUid),
      joinedAt: joinedAtRef.current,
    };

    const client = new MediaPartyNetClient<MusicPartyState>('music', roomCode, selfMeta, {
      onStatusChange: setStatus,
      onPresenceChange: setRoomMembers,
      onStateSync: (incoming) => {
        if (incoming.updatedByUid === effectiveSelfUid) return;
        applyRemoteMusicState(incoming);
      },
      onRequestState: () => {
        const cur = roomStateRef.current;
        if (cur?.track) {
          const syncedPos = computeSyncedPosition(
            cur.positionSec,
            cur.isPlaying,
            cur.updatedAt,
            Date.now(),
            cur.track.durationSec || undefined
          );
          client.sendState({
            ...cur,
            positionSec: syncedPos,
            updatedAt: Date.now(),
          });
        }
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-79), msg]
        );
      },
      onReaction: (reaction) => {
        setFloatingReactions((prev) => [...prev.slice(-7), reaction]);
        window.setTimeout(() => {
          setFloatingReactions((prev) => prev.filter((r) => r.id !== reaction.id));
        }, 2600);
      },
    });

    clientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, effectiveSelfUid, userDisplayName]);

  useEffect(
    () => () => {
      if (remoteGuardTimerRef.current !== null) {
        window.clearTimeout(remoteGuardTimerRef.current);
      }
    },
    []
  );

  const handleCreateRoom = () => {
    const code = generateMediaRoomCode('music');
    setPendingInvite(null);
    onClearInviteCode?.();
    setChatMessages([]);
    setLastAction(`Room ${code} created — invite friends!`);
    setRoomCode(code);
    if (snap.currentTrack) {
      setRoomState({
        track: snap.currentTrack,
        isPlaying: snap.isPlaying,
        positionSec: snap.currentTime || 0,
        updatedAt: Date.now(),
        updatedByUid: effectiveSelfUid,
        updatedByName: userDisplayName,
        lastActionText: `${userDisplayName} started with ${snap.currentTrack.title}`,
      });
    } else {
      setRoomState(null);
    }
  };

  const handleJoinRoom = (rawCode?: string) => {
    const target = (rawCode ?? joinInput).trim();
    if (!target) return;
    const code = sanitizeMediaRoomCode(target, 'music');
    setPendingInvite(null);
    onClearInviteCode?.();
    setChatMessages([]);
    setLastAction(`Joined room ${code}`);
    setRoomState(null);
    setRoomCode(code);
  };

  const handleLeaveRoom = () => {
    setRoomCode(null);
    setRoomState(null);
    setRoomMembers([]);
    setChatMessages([]);
    setLastAction('');
    setShowInviteModal(false);
    setInvitedUids({});
  };

  const activeTrack = roomState?.track ?? snap.currentTrack;
  const isCurrentRoomTrack =
    Boolean(activeTrack) && snap.currentTrack?.id === activeTrack?.id;
  const effectiveDuration =
    activeTrack?.isLive
      ? 0
      : (isCurrentRoomTrack ? snap.duration : 0) || activeTrack?.durationSec || 0;
  const livePosition =
    scrubValue !== null
      ? scrubValue
      : isCurrentRoomTrack
      ? snap.currentTime || 0
      : roomState
      ? computeSyncedPosition(
          roomState.positionSec,
          roomState.isPlaying,
          roomState.updatedAt,
          Date.now(),
          effectiveDuration || undefined
        )
      : 0;
  const effectivePlaying = isCurrentRoomTrack ? snap.isPlaying : Boolean(roomState?.isPlaying);

  // Democratic controls — ANY listener can control playback for everyone!
  const handleSharedPlayPause = () => {
    if (!activeTrack) {
      const first = availableTracks[0];
      if (!first) return;
      handleSharedSelectTrack(first);
      return;
    }
    if (isApplyingRemoteRef.current) return;
    const willPlay = !effectivePlaying;
    if (snap.currentTrack?.id !== activeTrack.id) {
      musicDeckEngine.playTrack(activeTrack, availableTracks.length ? availableTracks : [activeTrack]);
      if (!willPlay) {
        window.setTimeout(() => musicDeckEngine.pause(), 200);
      }
    } else if (willPlay) {
      musicDeckEngine.togglePlay();
    } else {
      musicDeckEngine.pause();
    }
    broadcastState({
      track: activeTrack,
      isPlaying: willPlay,
      positionSec: livePosition,
      lastActionText: `${userDisplayName} ${willPlay ? 'resumed' : 'paused'} at ${formatTrackTime(
        livePosition
      )}`,
    });
  };

  const handleSharedSeek = (targetSec: number) => {
    if (!activeTrack || activeTrack.isLive) return;
    const clamped = Math.max(0, Math.min(effectiveDuration || 9999, targetSec));
    if (snap.currentTrack?.id === activeTrack.id) {
      musicDeckEngine.seek(clamped);
    }
    setScrubValue(null);
    broadcastState({
      track: activeTrack,
      isPlaying: effectivePlaying,
      positionSec: clamped,
      lastActionText: `${userDisplayName} jumped to ${formatTrackTime(clamped)}`,
    });
  };

  const handleSharedSelectTrack = (track: MusicTrack) => {
    musicDeckEngine.playTrack(track, availableTracks.length ? availableTracks : [track]);
    broadcastState({
      track,
      isPlaying: true,
      positionSec: 0,
      lastActionText: `${userDisplayName} changed song to "${track.title}"`,
    });
  };

  const handleSharedStep = (delta: 1 | -1) => {
    const list = availableTracks.length ? availableTracks : snap.queue;
    if (!list.length) return;
    const idx = activeTrack ? list.findIndex((t) => t.id === activeTrack.id) : -1;
    const nextIdx =
      idx >= 0 ? (idx + delta + list.length) % list.length : 0;
    const nextTrack = list[nextIdx];
    if (nextTrack) {
      handleSharedSelectTrack(nextTrack);
    }
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyLink = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(buildMediaInviteUrl('music', roomCode));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleInviteMember = (member: MemberPresence) => {
    if (!roomCode) return;
    const url = buildMediaInviteUrl('music', roomCode);
    const note = `Join my Play Together music room! Code: ${roomCode} — ${url}`;
    const trackForInvite = activeTrack ?? availableTracks[0];
    if (onShareTrackToDm && trackForInvite) {
      onShareTrackToDm(member.uid, trackForInvite, note);
    } else if (onOpenDm) {
      onOpenDm(member.uid);
    }
    setInvitedUids((prev) => ({ ...prev, [member.uid]: true }));
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean || !roomCode) return;
    const msg: MediaPartyChatMsg = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uid: effectiveSelfUid,
      displayName: userDisplayName,
      avatar: getSelfAvatar(members, effectiveSelfUid),
      text: clean.slice(0, 260),
      ts: Date.now(),
    };
    setChatMessages((prev) => [...prev.slice(-79), msg]);
    clientRef.current?.sendChat(msg);
    setChatInput('');
  };

  const handleSendReaction = (emoji: string) => {
    const reaction: MediaPartyReaction = {
      id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uid: effectiveSelfUid,
      displayName: userDisplayName,
      emoji,
      ts: Date.now(),
    };
    setFloatingReactions((prev) => [...prev.slice(-7), reaction]);
    clientRef.current?.sendReaction(reaction);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== reaction.id));
    }, 2600);
  };

  const sortedInviteMembers = useMemo(() => {
    const friendSet = new Set(friendPeerUids);
    return [...members]
      .filter((m) => m.uid !== effectiveSelfUid)
      .sort((a, b) => {
        const af = friendSet.has(a.uid) ? 0 : 1;
        const bf = friendSet.has(b.uid) ? 0 : 1;
        if (af !== bf) return af - bf;
        const ao = a.status === 'offline' ? 1 : 0;
        const bo = b.status === 'offline' ? 1 : 0;
        if (ao !== bo) return ao - bo;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [members, friendPeerUids, effectiveSelfUid]);

  const filteredTracks = useMemo(() => {
    const q = trackQuery.trim().toLowerCase();
    const list = availableTracks.length ? availableTracks : snap.queue;
    if (!q) return list.slice(0, 18);
    return list
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [availableTracks, snap.queue, trackQuery]);

  // ---------- PRE-JOIN LOBBY ----------
  if (!roomCode) {
    return (
      <div className="space-y-5">
        {pendingInvite && (
          <div className="ink-card flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#48E58B] p-4 text-[#11131C]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#11131C] bg-white">
                <Headphones className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm font-black">
                  You&apos;re invited to a Listening Room!
                </p>
                <p className="font-mono text-xs font-bold">Code: {pendingInvite}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleJoinRoom(pendingInvite)}
                className="ink-btn rounded-xl bg-[#11131C] px-4 py-2 font-display text-xs font-black text-white hover:bg-[#4B55F6]"
              >
                Accept &amp; Join
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingInvite(null);
                  onClearInviteCode?.();
                }}
                className="ink-btn rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#11131C]"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <section className="ink-card overflow-hidden rounded-3xl bg-gradient-to-br from-[#4B55F6] via-[#6D28D9] to-[#EC4899] p-6 text-white sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2.5 py-1 font-mono text-[11px] font-black text-[#11131C] shadow-[2px_2px_0px_#11131C]">
                <Headphones className="h-3.5 w-3.5" />
                SHARED LISTENING ROOM
              </span>
              <h2 className="font-display text-2xl font-black tracking-tight sm:text-3xl">
                Play Music With Others
              </h2>
              <p className="text-sm font-semibold text-white/90">
                Create a synced listening room, invite friends by DM or link, see
                everyone listening live, and let anyone play, pause, seek, or swap tracks
                together in real time.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCreateRoom}
                  className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#48E58B] px-5 py-3 font-display text-sm font-black text-[#11131C] hover:bg-[#6CF0A4]"
                >
                  <Music2 className="h-4 w-4" />
                  <span>Create Listening Room</span>
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleJoinRoom();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    placeholder="Room code (MUS-...)"
                    maxLength={14}
                    className="h-11 w-44 rounded-xl border-2 border-[#11131C] bg-white px-3 font-mono text-xs font-extrabold text-[#11131C] placeholder:text-[#64748B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="ink-btn h-11 rounded-xl bg-[#FDE047] px-4 font-display text-xs font-black text-[#11131C] hover:bg-[#FEF08A]"
                  >
                    Join
                  </button>
                </form>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 rounded-2xl border-2 border-[#11131C] bg-[#11131C]/35 p-4 backdrop-blur-sm sm:min-w-[240px]">
              <p className="font-mono text-[10px] font-black tracking-wider text-[#FDE047] uppercase">
                How It Works
              </p>
              <div className="space-y-2 text-xs font-bold text-white/95">
                <p>1. Create a room &amp; get a code</p>
                <p>2. Invite friends via DM or link</p>
                <p>3. Everyone sees who&apos;s listening</p>
                <p>4. Anyone can play, pause, seek, skip</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // ---------- ACTIVE LISTENING ROOM ----------
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (livePosition / effectiveDuration) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Room Header Bar */}
      <div className="ink-card flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#4B55F6] text-white">
            <Headphones className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-black text-[#11131C] dark:text-white">
                Listening Room
              </span>
              <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-xs font-black text-[#11131C]">
                {roomCode}
              </span>
            </div>
            <p className="font-mono text-[11px] font-bold text-[#4B5270] dark:text-[#9CA6D1]">
              {status === 'connected'
                ? `${roomMembers.length || 1} listening now · Anyone can control playback`
                : status === 'connecting'
                ? 'Connecting to room...'
                : 'Offline — retrying connection'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCode}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#ECEEFF] px-3 py-2 text-xs font-extrabold text-[#11131C] dark:bg-[#242A42] dark:text-white"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedCode ? 'Copied!' : 'Code'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3 py-2 text-xs font-extrabold text-[#11131C]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-3.5 py-2 text-xs font-extrabold text-[#11131C]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Invite Friends</span>
          </button>
          <button
            type="button"
            onClick={handleLeaveRoom}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-extrabold text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </div>

      {/* Live Listeners Strip */}
      <div className="ink-card flex flex-wrap items-center gap-2.5 rounded-2xl bg-[#F4F5FF] px-4 py-3 dark:bg-[#141827]">
        <span className="inline-flex items-center gap-1.5 font-display text-xs font-black text-[#11131C] dark:text-[#FDE047]">
          <Users className="h-4 w-4 text-[#4B55F6] dark:text-[#FDE047]" />
          <span>{roomMembers.length || 1} Listening</span>
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {(roomMembers.length
            ? roomMembers
            : [
                {
                  uid: effectiveSelfUid,
                  displayName: userDisplayName,
                  username: userDisplayName,
                  avatar: getSelfAvatar(members, effectiveSelfUid),
                  joinedAt: joinedAtRef.current,
                },
              ]
          ).map((listener, idx) => (
            <div
              key={listener.uid}
              className="flex items-center gap-1.5 rounded-full border-2 border-[#11131C] bg-white py-0.5 pr-2.5 pl-1 shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#323958] dark:bg-[#1E2336]"
            >
              {listener.avatar ? (
                <img
                  src={listener.avatar}
                  alt={listener.displayName}
                  className="h-5 w-5 rounded-full border border-[#11131C] object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-[9px] font-black text-white">
                  {(listener.displayName || 'L').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="max-w-[110px] truncate text-[11px] font-extrabold text-[#11131C] dark:text-white">
                {listener.displayName}
                {listener.uid === effectiveSelfUid ? ' (You)' : ''}
              </span>
              {idx === 0 && <Crown className="h-3 w-3 text-[#F59E0B]" />}
            </div>
          ))}
        </div>
      </div>

      {/* Main Grid: Shared Player + Live Chat */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.35fr_0.9fr]">
        {/* Left: Shared Deck & Track Picker */}
        <div className="space-y-5">
          <div className="ink-card relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#191D30] via-[#262D4D] to-[#11131C] p-5 text-white sm:p-6">
            {floatingReactions.length > 0 && (
              <div className="pointer-events-none absolute top-4 right-4 flex flex-col items-end gap-1">
                {floatingReactions.map((r) => (
                  <span
                    key={r.id}
                    className="rounded-full border border-[#11131C] bg-white/90 px-2.5 py-0.5 text-sm font-black text-[#11131C] shadow"
                  >
                    {r.emoji} {r.displayName}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-[#11131C] bg-[#4B55F6] shadow-[3px_3px_0px_#06070C] sm:h-32 sm:w-32">
                {activeTrack?.artworkUrl ? (
                  <img
                    src={activeTrack.artworkUrl}
                    alt={activeTrack.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Music2 className="h-10 w-10 text-white" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-mono text-[10px] font-black tracking-wider text-[#48E58B] uppercase">
                  {activeTrack
                    ? effectivePlaying
                      ? 'Synced Playing'
                      : 'Synced Paused'
                    : 'Pick a song below to start'}
                </p>
                <h3 className="truncate font-display text-xl font-black sm:text-2xl">
                  {activeTrack?.title || 'No Track Selected'}
                </h3>
                <p className="truncate text-sm font-bold text-white/75">
                  {activeTrack?.artist || 'Anyone in the room can choose a track'}
                </p>
                {lastAction && (
                  <p className="inline-block rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FDE047]">
                    {lastAction}
                  </p>
                )}
              </div>
            </div>

            {/* Seek Bar */}
            <div className="mt-5 flex items-center gap-3">
              <span className="w-10 text-right font-mono text-[11px] font-bold text-white/80 tabular-nums">
                {formatTrackTime(livePosition)}
              </span>
              <div className="relative flex-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#11131C] bg-white/20">
                  <div
                    className="h-full bg-gradient-to-r from-[#48E58B] to-[#38BDF8]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, effectiveDuration || 1)}
                  step={0.5}
                  disabled={!activeTrack || Boolean(activeTrack.isLive)}
                  value={Math.min(livePosition, Math.max(1, effectiveDuration || 1))}
                  onChange={(e) => setScrubValue(Number(e.target.value))}
                  onMouseUp={(e) =>
                    handleSharedSeek(Number((e.target as HTMLInputElement).value))
                  }
                  onTouchEnd={(e) =>
                    handleSharedSeek(Number((e.target as HTMLInputElement).value))
                  }
                  aria-label="Seek room playback"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
                />
              </div>
              <span className="w-10 font-mono text-[11px] font-bold text-white/80 tabular-nums">
                {activeTrack?.isLive ? 'LIVE' : formatTrackTime(effectiveDuration)}
              </span>
            </div>

            {/* Shared Playback Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSharedStep(-1)}
                  aria-label="Previous track for everyone"
                  className="ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSharedSeek(livePosition - 10)}
                  disabled={!activeTrack || Boolean(activeTrack.isLive)}
                  title="Back 10s for everyone"
                  className="ink-btn flex h-10 items-center gap-1 rounded-xl bg-white/15 px-2.5 text-xs font-extrabold text-white hover:bg-white/25 disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>10</span>
                </button>
                <button
                  type="button"
                  onClick={handleSharedPlayPause}
                  aria-label={effectivePlaying ? 'Pause for everyone' : 'Play for everyone'}
                  className="ink-btn flex h-12 w-12 items-center justify-center rounded-2xl bg-[#48E58B] text-[#11131C] hover:bg-[#6CF0A4]"
                >
                  {effectivePlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSharedSeek(livePosition + 10)}
                  disabled={!activeTrack || Boolean(activeTrack.isLive)}
                  title="Forward 10s for everyone"
                  className="ink-btn flex h-10 items-center gap-1 rounded-xl bg-white/15 px-2.5 text-xs font-extrabold text-white hover:bg-white/25 disabled:opacity-40"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>10</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSharedStep(1)}
                  aria-label="Next track for everyone"
                  className="ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendReaction(emoji)}
                    className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-base hover:bg-white/30"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Track Picker */}
          <div className="ink-card rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-sm font-black text-[#11131C] dark:text-white">
                Change Song For Everyone
              </h4>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder="Filter tracks..."
                  className="h-8 w-44 rounded-lg border-2 border-[#11131C]/25 bg-[#F4F5FF] pr-2.5 pl-8 text-xs font-bold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#323958] dark:bg-[#0F111A] dark:text-white"
                />
              </div>
            </div>
            <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredTracks.map((t) => {
                const isActive = activeTrack?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSharedSelectTrack(t)}
                    className={`flex items-center gap-2.5 rounded-xl border-2 p-2 text-left transition-all ${
                      isActive
                        ? 'border-[#11131C] bg-[#48E58B]/25 dark:border-[#48E58B]'
                        : 'border-transparent bg-[#F4F5FF] hover:border-[#11131C]/30 dark:bg-[#1F253B]'
                    }`}
                  >
                    {t.artworkUrl ? (
                      <img
                        src={t.artworkUrl}
                        alt={t.title}
                        className="h-10 w-10 shrink-0 rounded-lg border border-[#11131C] object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#11131C] bg-[#4B55F6] text-white">
                        <Music2 className="h-4 w-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold text-[#11131C] dark:text-white">
                        {t.title}
                      </span>
                      <span className="block truncate text-[11px] font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                        {t.artist}
                      </span>
                    </span>
                  </button>
                );
              })}
              {filteredTracks.length === 0 && (
                <p className="col-span-full py-6 text-center text-xs font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                  No tracks found. Open Discover to load songs first!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Room Chat */}
        <div className="ink-card flex h-[430px] flex-col rounded-2xl bg-white p-4 dark:bg-[#171B2A]">
          <h4 className="mb-3 font-display text-sm font-black text-[#11131C] dark:text-white">
            Room Chat
          </h4>
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {chatMessages.length === 0 && (
              <p className="py-10 text-center text-xs font-bold text-[#64748B] dark:text-[#9CA6D1]">
                Say hi or drop reactions while listening together!
              </p>
            )}
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-xl border border-[#11131C]/15 bg-[#F4F5FF] px-3 py-2 dark:border-[#323958] dark:bg-[#1F253B]"
              >
                <p className="text-[10px] font-black text-[#4B55F6] dark:text-[#FDE047]">
                  {msg.displayName}
                </p>
                <p
                  dir="auto"
                  className="mt-0.5 text-xs font-bold text-[#11131C] dark:text-[#F1F4FF]"
                >
                  {msg.text}
                </p>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleSendChat} className="mt-3 flex gap-2">
            <input
              type="text"
              dir="auto"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Write a message..."
              maxLength={240}
              className="h-10 flex-1 rounded-xl border-2 border-[#11131C]/25 bg-[#F4F5FF] px-3 text-xs font-bold text-[#11131C] focus:border-[#4B55F6] focus:outline-none dark:border-[#323958] dark:bg-[#0F111A] dark:text-white"
            />
            <button
              type="submit"
              className="ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#4B55F6] text-white"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Invite Friends Modal */}
      {showInviteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B14]/70 p-4 backdrop-blur-sm"
          onClick={() => setShowInviteModal(false)}
        >
          <div
            className="ink-card w-full max-w-md rounded-2xl bg-white p-5 dark:bg-[#171B2A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-black text-[#11131C] dark:text-white">
                  Invite Friends
                </h3>
                <p className="font-mono text-xs font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                  Room code: {roomCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="ink-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECEEFF] text-[#11131C] dark:bg-[#242A42] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 flex gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="ink-btn flex-1 rounded-xl bg-[#38BDF8] py-2 text-xs font-black text-[#11131C]"
              >
                {copiedLink ? 'Link Copied!' : 'Copy Invite Link'}
              </button>
              <button
                type="button"
                onClick={handleCopyCode}
                className="ink-btn flex-1 rounded-xl bg-[#FDE047] py-2 text-xs font-black text-[#11131C]"
              >
                {copiedCode ? 'Code Copied!' : 'Copy Room Code'}
              </button>
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {sortedInviteMembers.map((m) => (
                <div
                  key={m.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#11131C]/15 bg-[#F4F5FF] p-2.5 dark:border-[#323958] dark:bg-[#1F253B]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {m.avatar ? (
                      <img
                        src={m.avatar}
                        alt={m.displayName}
                        className="h-8 w-8 rounded-full border border-[#11131C] object-cover"
                      />
                    ) : (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#11131C] bg-[#4B55F6] text-xs font-black text-white">
                        {(m.displayName || 'U').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#11131C] dark:text-white">
                        {m.displayName}
                      </p>
                      <p className="text-[10px] font-bold text-[#4B5270] dark:text-[#9CA6D1]">
                        {m.status === 'offline' ? 'Offline' : 'Online'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInviteMember(m)}
                    className={`ink-btn rounded-lg px-3 py-1.5 text-xs font-black ${
                      invitedUids[m.uid]
                        ? 'bg-[#48E58B] text-[#11131C]'
                        : 'bg-[#4B55F6] text-white'
                    }`}
                  >
                    {invitedUids[m.uid] ? 'Sent!' : 'Invite'}
                  </button>
                </div>
              ))}
              {sortedInviteMembers.length === 0 && (
                <p className="py-6 text-center text-xs font-bold text-[#64748B] dark:text-[#9CA6D1]">
                  Share the invite link or code with your friends!
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
