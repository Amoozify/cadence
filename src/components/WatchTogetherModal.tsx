import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Check,
  Clapperboard,
  Copy,
  Crown,
  Film,
  Link2,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  MediaPartyChatMsg,
  MediaPartyMember,
  MediaPartyNetClient,
  MediaPartyReaction,
  MoviePartyState,
  buildMediaInviteUrl,
  computeSyncedPosition,
  generateMediaRoomCode,
  sanitizeMediaRoomCode,
} from '../lib/mediaPartyNet';
import {
  MovieDetail,
  MovieSummary,
  getTrailerHlsUrl,
} from '../lib/moviesEngine';
import { MemberPresence } from '../types/voice';

interface WatchTogetherModalProps {
  selfMember: MemberPresence;
  members?: MemberPresence[];
  friendPeerUids?: string[];
  initialMovie?: MovieSummary | null;
  initialDetail?: MovieDetail | null;
  initialInviteCode?: string | null;
  onClose: () => void;
  onShareMovieToDm?: (peerUid: string, movie: MovieSummary, note?: string) => void;
  onOpenDm?: (peerUid: string) => void;
}

const REACTIONS = ['🍿', '😂', '😮', '🔥'];

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const WatchTogetherModal: React.FC<WatchTogetherModalProps> = ({
  selfMember,
  members = [],
  friendPeerUids = [],
  initialMovie = null,
  initialDetail = null,
  initialInviteCode = null,
  onClose,
  onShareMovieToDm,
  onOpenDm,
}) => {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState(initialInviteCode || '');
  const [status, setStatus] = useState<'connecting' | 'connected' | 'offline'>('offline');
  const [roomMembers, setRoomMembers] = useState<MediaPartyMember[]>([]);
  const [partyState, setPartyState] = useState<MoviePartyState>(() => ({
    movie: initialMovie,
    mode:
      initialDetail && initialDetail.trailers?.length > 0
        ? 'trailer'
        : 'movie',
    season: 1,
    episode: 1,
    isPlaying: false,
    positionSec: 0,
    updatedAt: Date.now(),
    updatedByUid: selfMember.uid,
    updatedByName: selfMember.displayName,
    lastActionText: initialMovie
      ? `${selfMember.displayName} prepared "${initialMovie.title}"`
      : 'Waiting for a movie...',
  }));
  const [displayPos, setDisplayPos] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [lastAction, setLastAction] = useState('');
  const [chatMessages, setChatMessages] = useState<MediaPartyChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [floatingReactions, setFloatingReactions] = useState<MediaPartyReaction[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showInviteDrawer, setShowInviteDrawer] = useState(false);
  const [invitedUids, setInvitedUids] = useState<Record<string, boolean>>({});

  const clientRef = useRef<MediaPartyNetClient<MoviePartyState> | null>(null);
  const stateRef = useRef<MoviePartyState>(partyState);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    stateRef.current = partyState;
  }, [partyState]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length]);

  const activeMovie = partyState.movie ?? initialMovie;
  const trailerHlsUrl = useMemo(() => {
    if (
      initialDetail &&
      activeMovie &&
      initialDetail.id === activeMovie.id &&
      initialDetail.trailers?.length > 0
    ) {
      return getTrailerHlsUrl(initialDetail.trailers[0].id);
    }
    return '';
  }, [initialDetail, activeMovie]);

  const embedUrl = useMemo(() => {
    if (!activeMovie) return '';
    const tmdb = activeMovie.id.replace(/^(movie|tv|series)_/i, '');
    if (activeMovie.type === 'series') {
      return `https://bingeapi.st/embed/tv/${encodeURIComponent(tmdb)}/${partyState.season}/${partyState.episode}`;
    }
    return `https://bingeapi.st/embed/movie/${encodeURIComponent(tmdb)}`;
  }, [activeMovie, partyState.season, partyState.episode]);

  // Attach HLS trailer if in trailer mode
  useEffect(() => {
    const video = videoRef.current;
    if (!video || partyState.mode !== 'trailer' || !trailerHlsUrl) return;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: false });
      hls.loadSource(trailerHlsUrl);
      hls.attachMedia(video);
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = trailerHlsUrl;
    }
    return () => {
      hls?.destroy();
    };
  }, [partyState.mode, trailerHlsUrl]);

  // Smooth shared clock ticker for movie embed & trailer progress bar
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.mode === 'trailer' && videoRef.current && !videoRef.current.paused) {
        setDisplayPos(videoRef.current.currentTime);
        if (Number.isFinite(videoRef.current.duration)) {
          setDurationSec(videoRef.current.duration);
        }
      } else {
        setDisplayPos(
          computeSyncedPosition(
            s.positionSec,
            s.isPlaying,
            s.updatedAt,
            Date.now(),
            s.mode === 'trailer' && durationSec > 0 ? durationSec : undefined
          )
        );
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [durationSec]);

  const applyRemoteMovieState = useCallback((incoming: MoviePartyState) => {
    setPartyState(incoming);
    if (incoming.lastActionText) {
      setLastAction(incoming.lastActionText);
    }
    const targetPos = computeSyncedPosition(
      incoming.positionSec,
      incoming.isPlaying,
      incoming.updatedAt
    );
    setDisplayPos(targetPos);

    if (incoming.mode === 'trailer' && videoRef.current) {
      const video = videoRef.current;
      isApplyingRemoteRef.current = true;
      if (Math.abs((video.currentTime || 0) - targetPos) > 1.5) {
        try {
          video.currentTime = targetPos;
        } catch {
          // ignore seek before ready
        }
      }
      if (incoming.isPlaying && video.paused) {
        void video.play().catch(() => {});
      } else if (!incoming.isPlaying && !video.paused) {
        video.pause();
      }
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 400);
    }
  }, []);

  const broadcastState = useCallback(
    (patch: Partial<MoviePartyState>, actionText?: string) => {
      const next: MoviePartyState = {
        ...stateRef.current,
        ...patch,
        updatedAt: Date.now(),
        updatedByUid: selfMember.uid,
        updatedByName: selfMember.displayName,
        lastActionText: actionText ?? patch.lastActionText ?? stateRef.current.lastActionText,
      };
      setPartyState(next);
      setDisplayPos(next.positionSec);
      if (next.lastActionText) setLastAction(next.lastActionText);
      clientRef.current?.sendState(next);
    },
    [selfMember.uid, selfMember.displayName]
  );

  // Connect WebSocket when roomCode is active
  useEffect(() => {
    if (!roomCode) {
      clientRef.current?.disconnect();
      clientRef.current = null;
      setRoomMembers([]);
      setStatus('offline');
      return;
    }

    const selfMeta: MediaPartyMember = {
      uid: selfMember.uid,
      displayName: selfMember.displayName,
      username: selfMember.username,
      avatar: selfMember.avatar || '',
      joinedAt: Date.now(),
    };

    const client = new MediaPartyNetClient<MoviePartyState>('movie', roomCode, selfMeta, {
      onStatusChange: setStatus,
      onPresenceChange: setRoomMembers,
      onStateSync: (incoming) => {
        if (incoming.updatedByUid === selfMember.uid) return;
        applyRemoteMovieState(incoming);
      },
      onRequestState: () => {
        const cur = stateRef.current;
        if (cur.movie) {
          const syncedPos = computeSyncedPosition(
            cur.positionSec,
            cur.isPlaying,
            cur.updatedAt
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
  }, [roomCode, selfMember.uid, selfMember.displayName, selfMember.username, selfMember.avatar, applyRemoteMovieState]);

  const handleCreateRoom = () => {
    const code = generateMediaRoomCode('movie');
    setChatMessages([]);
    setLastAction(`Room ${code} created — invite friends!`);
    setRoomCode(code);
  };

  const handleJoinRoom = (raw?: string) => {
    const target = (raw ?? joinInput).trim();
    if (!target) return;
    const code = sanitizeMediaRoomCode(target, 'movie');
    setChatMessages([]);
    setLastAction(`Joined Watch Room ${code}`);
    setRoomCode(code);
  };

  const handleSharedPlayPause = () => {
    const willPlay = !partyState.isPlaying;
    const currentPos =
      partyState.mode === 'trailer' && videoRef.current
        ? videoRef.current.currentTime
        : displayPos;
    if (partyState.mode === 'trailer' && videoRef.current) {
      isApplyingRemoteRef.current = true;
      if (willPlay) {
        void videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 250);
    }
    broadcastState(
      { isPlaying: willPlay, positionSec: currentPos },
      `${selfMember.displayName} ${willPlay ? 'resumed' : 'paused'} at ${formatClock(currentPos)}`
    );
  };

  const handleSharedSeek = (targetSec: number) => {
    const clamped = Math.max(
      0,
      durationSec > 0 && partyState.mode === 'trailer'
        ? Math.min(durationSec, targetSec)
        : targetSec
    );
    if (partyState.mode === 'trailer' && videoRef.current) {
      try {
        videoRef.current.currentTime = clamped;
      } catch {
        // ignore seek errors
      }
    }
    broadcastState(
      { positionSec: clamped },
      `${selfMember.displayName} jumped to ${formatClock(clamped)}`
    );
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(buildMediaInviteUrl('movie', roomCode));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleInviteFriend = (m: MemberPresence) => {
    if (!roomCode) return;
    const url = buildMediaInviteUrl('movie', roomCode);
    const note = `Watch Together invite! Code: ${roomCode} — ${url}`;
    if (onShareMovieToDm && activeMovie) {
      onShareMovieToDm(m.uid, activeMovie, note);
    } else if (onOpenDm) {
      onOpenDm(m.uid);
    }
    setInvitedUids((prev) => ({ ...prev, [m.uid]: true }));
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean || !roomCode) return;
    const msg: MediaPartyChatMsg = {
      id: `mc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uid: selfMember.uid,
      displayName: selfMember.displayName,
      avatar: selfMember.avatar || '',
      text: clean.slice(0, 260),
      ts: Date.now(),
    };
    setChatMessages((prev) => [...prev.slice(-79), msg]);
    clientRef.current?.sendChat(msg);
    setChatInput('');
  };

  const handleSendReaction = (emoji: string) => {
    const reaction: MediaPartyReaction = {
      id: `mr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uid: selfMember.uid,
      displayName: selfMember.displayName,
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
      .filter((m) => m.uid !== selfMember.uid)
      .sort((a, b) => {
        const af = friendSet.has(a.uid) ? 0 : 1;
        const bf = friendSet.has(b.uid) ? 0 : 1;
        if (af !== bf) return af - bf;
        const ao = a.status === 'offline' ? 1 : 0;
        const bo = b.status === 'offline' ? 1 : 0;
        return ao - bo || a.displayName.localeCompare(b.displayName);
      });
  }, [members, friendPeerUids, selfMember.uid]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#080A12]/95 text-white backdrop-blur-md">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#2C3352] bg-[#121626] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#EC4899] text-white">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-display text-base font-black">
                Watch Together{activeMovie ? ` — ${activeMovie.title}` : ''}
              </h2>
              {roomCode && (
                <span className="rounded-lg border-2 border-[#11131C] bg-[#FDE047] px-2 py-0.5 font-mono text-xs font-black text-[#11131C]">
                  {roomCode}
                </span>
              )}
            </div>
            {roomCode && (
              <p className="font-mono text-[11px] font-bold text-[#9CA6D1]">
                {status === 'connected'
                  ? `${roomMembers.length || 1} watching now · Anyone can control playback`
                  : 'Connecting to room...'}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {roomCode && (
            <>
              <button
                type="button"
                onClick={handleCopyCode}
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#242A42] px-3 py-1.5 text-xs font-extrabold text-white"
              >
                {copiedCode ? <Check className="h-3.5 w-3.5 text-[#48E58B]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode ? 'Copied' : 'Code'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInviteDrawer(true)}
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#48E58B] px-3 py-1.5 text-xs font-extrabold text-[#11131C]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Invite</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#FEE2E2] px-3 py-1.5 text-xs font-extrabold text-[#DC2626]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{roomCode ? 'Leave' : 'Close'}</span>
          </button>
        </div>
      </header>

      {/* BODY */}
      {!roomCode ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="ink-card w-full max-w-lg space-y-5 rounded-3xl border-2 border-[#353D5E] bg-[#141827] p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#EC4899]">
                <Film className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="font-display text-xl font-black">Watch Together</h3>
                <p className="text-xs font-bold text-[#9CA6D1]">
                  {initialMovie
                    ? `Start a shared screening of "${initialMovie.title}"`
                    : 'Create or join a movie watch room with friends'}
                </p>
              </div>
            </div>

            {initialInviteCode && (
              <div className="rounded-2xl border-2 border-[#11131C] bg-[#48E58B] p-4 text-[#11131C]">
                <p className="font-display text-sm font-black">
                  You&apos;re invited to watch together!
                </p>
                <p className="mt-0.5 font-mono text-xs font-bold">
                  Room code: {initialInviteCode}
                </p>
                <button
                  type="button"
                  onClick={() => handleJoinRoom(initialInviteCode)}
                  className="ink-btn mt-3 w-full rounded-xl bg-[#11131C] py-2.5 font-display text-xs font-black text-white"
                >
                  Accept Invite &amp; Enter Room
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleCreateRoom}
              className="ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FDE047] py-3 font-display text-sm font-black text-[#11131C] hover:bg-[#FEF08A]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Create Watch Room</span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJoinRoom();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                placeholder="Enter code (MOV-...)"
                maxLength={14}
                className="h-11 flex-1 rounded-xl border-2 border-[#353D5E] bg-[#0B0E18] px-3 font-mono text-xs font-extrabold text-white focus:border-[#FDE047] focus:outline-none"
              />
              <button
                type="submit"
                className="ink-btn h-11 rounded-xl bg-[#4B55F6] px-5 font-display text-xs font-black text-white"
              >
                Join
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-[1fr_320px]">
          {/* Stage */}
          <div className="flex min-h-0 flex-col gap-3">
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border-2 border-[#353D5E] bg-[#141827] p-1">
                {trailerHlsUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      broadcastState(
                        { mode: 'trailer', isPlaying: false, positionSec: 0 },
                        `${selfMember.displayName} switched to Trailer (full sync)`
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black ${
                      partyState.mode === 'trailer'
                        ? 'bg-[#48E58B] text-[#11131C]'
                        : 'text-[#CBD3F2] hover:text-white'
                    }`}
                  >
                    <Clapperboard className="h-3.5 w-3.5" />
                    <span>Trailer (Live Sync)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    broadcastState(
                      { mode: 'movie', isPlaying: false, positionSec: 0 },
                      `${selfMember.displayName} switched to Full Movie`
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black ${
                    partyState.mode === 'movie'
                      ? 'bg-[#FDE047] text-[#11131C]'
                      : 'text-[#CBD3F2] hover:text-white'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>Full Movie / Series</span>
                </button>
              </div>

              {lastAction && (
                <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FDE047]">
                  {lastAction}
                </span>
              )}
            </div>

            {/* Video Container */}
            <div className="relative flex-1 overflow-hidden rounded-2xl border-2 border-[#353D5E] bg-black">
              {floatingReactions.length > 0 && (
                <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col items-end gap-1">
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

              {!activeMovie ? (
                <div className="flex h-full items-center justify-center p-6 text-center text-sm font-bold text-[#9CA6D1]">
                  Waiting for someone in the room to select a movie...
                </div>
              ) : partyState.mode === 'trailer' && trailerHlsUrl ? (
                <video
                  ref={videoRef}
                  playsInline
                  onPlay={() => {
                    if (isApplyingRemoteRef.current) return;
                    broadcastState(
                      { isPlaying: true, positionSec: videoRef.current?.currentTime || 0 },
                      `${selfMember.displayName} played`
                    );
                  }}
                  onPause={() => {
                    if (isApplyingRemoteRef.current) return;
                    broadcastState(
                      { isPlaying: false, positionSec: videoRef.current?.currentTime || 0 },
                      `${selfMember.displayName} paused`
                    );
                  }}
                  className="h-full w-full object-contain"
                />
              ) : (
                <iframe
                  title={activeMovie.title}
                  src={embedUrl}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              )}
            </div>

            {/* Shared Sync Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#353D5E] bg-[#141827] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSharedSeek(displayPos - 10)}
                  className="ink-btn flex h-9 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>10</span>
                </button>
                <button
                  type="button"
                  onClick={handleSharedPlayPause}
                  className="ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#48E58B] text-[#11131C]"
                >
                  {partyState.isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSharedSeek(displayPos + 10)}
                  className="ink-btn flex h-9 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>10</span>
                </button>
                <span className="ml-1 font-mono text-xs font-bold text-[#FDE047] tabular-nums">
                  {formatClock(displayPos)}
                  {partyState.mode === 'trailer' && durationSec > 0
                    ? ` / ${formatClock(durationSec)}`
                    : ''}
                </span>
                {partyState.mode === 'movie' && (
                  <span className="hidden font-mono text-[10px] font-bold text-[#9CA6D1] sm:inline">
                    (Shared timer — keep player in sync with friends)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendReaction(emoji)}
                    className="ink-btn flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sm hover:bg-white/25"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Panel: Viewers + Chat */}
          <div className="flex min-h-0 flex-col gap-3">
            {/* Viewers */}
            <div className="rounded-2xl border-2 border-[#353D5E] bg-[#141827] p-3.5">
              <p className="mb-2 flex items-center gap-1.5 font-display text-xs font-black text-[#FDE047]">
                <Users className="h-4 w-4" />
                <span>{roomMembers.length || 1} Watching Now</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(roomMembers.length
                  ? roomMembers
                  : [
                      {
                        uid: selfMember.uid,
                        displayName: selfMember.displayName,
                        username: selfMember.username,
                        avatar: selfMember.avatar || '',
                        joinedAt: Date.now(),
                      },
                    ]
                ).map((v, idx) => (
                  <div
                    key={v.uid}
                    className="flex items-center gap-1.5 rounded-full border border-[#353D5E] bg-[#1E2336] py-0.5 pr-2.5 pl-1"
                  >
                    {v.avatar ? (
                      <img
                        src={v.avatar}
                        alt={v.displayName}
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EC4899] text-[9px] font-black">
                        {(v.displayName || 'V').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[96px] truncate text-[11px] font-extrabold">
                      {v.displayName}
                    </span>
                    {idx === 0 && <Crown className="h-3 w-3 text-[#FDE047]" />}
                  </div>
                ))}
              </div>
            </div>

            {/* Watch Chat */}
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border-2 border-[#353D5E] bg-[#141827] p-3.5">
              <p className="mb-2 font-display text-xs font-black text-white">Watch Chat</p>
              <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                {chatMessages.length === 0 && (
                  <p className="py-8 text-center text-xs font-bold text-[#9CA6D1]">
                    Chat live with everyone watching!
                  </p>
                )}
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-white/10 bg-[#1E2336] px-3 py-2"
                  >
                    <p className="text-[10px] font-black text-[#48E58B]">{msg.displayName}</p>
                    <p dir="auto" className="mt-0.5 text-xs font-bold text-white">
                      {msg.text}
                    </p>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
              <form onSubmit={handleSendChat} className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  dir="auto"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Say something..."
                  maxLength={240}
                  className="h-9 flex-1 rounded-xl border-2 border-[#353D5E] bg-[#0B0E18] px-3 text-xs font-bold text-white focus:border-[#FDE047] focus:outline-none"
                />
                <button
                  type="submit"
                  className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#EC4899] text-white"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Invite Friends Drawer */}
      {showInviteDrawer && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowInviteDrawer(false)}
        >
          <div
            className="ink-card w-full max-w-md rounded-2xl border-2 border-[#353D5E] bg-[#141827] p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-black">Invite Friends</h3>
                <p className="font-mono text-xs font-bold text-[#9CA6D1]">
                  Code: {roomCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteDrawer(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {sortedInviteMembers.map((m) => (
                <div
                  key={m.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1E2336] p-2.5"
                >
                  <span className="truncate text-xs font-extrabold">{m.displayName}</span>
                  <button
                    type="button"
                    onClick={() => handleInviteFriend(m)}
                    className={`ink-btn rounded-lg px-3 py-1.5 text-xs font-black ${
                      invitedUids[m.uid]
                        ? 'bg-[#48E58B] text-[#11131C]'
                        : 'bg-[#EC4899] text-white'
                    }`}
                  >
                    {invitedUids[m.uid] ? 'Sent!' : 'Invite'}
                  </button>
                </div>
              ))}
              {sortedInviteMembers.length === 0 && (
                <p className="py-6 text-center text-xs font-bold text-[#9CA6D1]">
                  Copy the link or code above to invite friends!
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
