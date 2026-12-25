import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Check,
  Clapperboard,
  Copy,
  Crown,
  Film,
  Link2,
  Loader2,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Send,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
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
  fetchMovieDetail,
  fetchSeasonEpisodes,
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

/**
 * Extracts the numeric TMDB id from app movie IDs such as:
 *   "tmdb:movie:1003596" -> "1003596"
 *   "tmdb:tv:1396"       -> "1396"
 *   "movie_1003596"      -> "1003596"
 *   "1003596"            -> "1003596"
 */
export function extractTmdbId(rawId: string | null | undefined): string {
  if (!rawId) return '';
  const trimmed = rawId.trim();
  const parts = trimmed.split(':');
  if (parts.length >= 3 && parts[0].toLowerCase() === 'tmdb') {
    return parts[2].trim();
  }
  const stripped = trimmed.replace(/^(movie|tv|series)[_:]/i, '').trim();
  return stripped;
}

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
  const [resolvedDetail, setResolvedDetail] = useState<MovieDetail | null>(initialDetail);
  const [episodeCount, setEpisodeCount] = useState<number>(12);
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

  // Callback ref state so HLS attaches reliably AFTER <video> mounts inside the room
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  const [trailerLoading, setTrailerLoading] = useState(false);
  const [trailerError, setTrailerError] = useState<string | null>(null);
  const [trailerReady, setTrailerReady] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [iframeReloadKey, setIframeReloadKey] = useState(0);

  const clientRef = useRef<MediaPartyNetClient<MoviePartyState> | null>(null);
  const stateRef = useRef<MoviePartyState>(partyState);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    stateRef.current = partyState;
  }, [partyState]);

  useEffect(() => {
    videoElRef.current = videoEl;
  }, [videoEl]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chatMessages.length]);

  const activeMovie = partyState.movie ?? initialMovie;

  // Keep resolvedDetail synced with initialDetail when provided
  useEffect(() => {
    if (initialDetail && activeMovie && initialDetail.id === activeMovie.id) {
      setResolvedDetail(initialDetail);
    }
  }, [initialDetail, activeMovie]);

  // Fetch MovieDetail automatically for joining friends (or when trailer/seasons aren't loaded yet)
  useEffect(() => {
    if (!activeMovie) return;
    if (resolvedDetail && resolvedDetail.id === activeMovie.id) return;

    const controller = new AbortController();
    fetchMovieDetail(activeMovie.type, activeMovie.id, controller.signal)
      .then((fetched) => {
        if (!controller.signal.aborted) {
          setResolvedDetail(fetched);
        }
      })
      .catch(() => {
        // Silent fallback — movie embed still works with TMDB id
      });

    return () => controller.abort();
  }, [activeMovie, resolvedDetail]);

  // Fetch episode count for TV series when season changes
  useEffect(() => {
    if (!activeMovie || activeMovie.type !== 'series') return;
    const controller = new AbortController();
    fetchSeasonEpisodes(activeMovie.id, partyState.season, controller.signal)
      .then((eps) => {
        if (!controller.signal.aborted && eps.length > 0) {
          setEpisodeCount(eps.length);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [activeMovie, partyState.season]);

  const activeTrailer = useMemo(() => {
    if (
      resolvedDetail &&
      activeMovie &&
      resolvedDetail.id === activeMovie.id &&
      resolvedDetail.trailers?.length > 0
    ) {
      return resolvedDetail.trailers[0];
    }
    return null;
  }, [resolvedDetail, activeMovie]);

  const trailerHlsUrl = useMemo(
    () => (activeTrailer ? getTrailerHlsUrl(activeTrailer.id) : ''),
    [activeTrailer]
  );

  const activeTmdbId = useMemo(
    () => extractTmdbId(activeMovie?.id),
    [activeMovie?.id]
  );

  const embedUrl = useMemo(() => {
    if (!activeMovie || !activeTmdbId) return '';
    if (activeMovie.type === 'series') {
      return `https://bingeapi.st/embed/tv/${encodeURIComponent(activeTmdbId)}/${partyState.season}/${partyState.episode}`;
    }
    return `https://bingeapi.st/embed/movie/${encodeURIComponent(activeTmdbId)}`;
  }, [activeMovie, activeTmdbId, partyState.season, partyState.episode]);

  const availableSeasons = useMemo(() => {
    if (
      resolvedDetail &&
      activeMovie &&
      resolvedDetail.id === activeMovie.id &&
      resolvedDetail.seasons?.length > 0
    ) {
      return resolvedDetail.seasons;
    }
    return [1, 2, 3];
  }, [resolvedDetail, activeMovie]);

  // Helper to seek & play/pause the HTML5 trailer element safely
  const syncVideoElementToState = useCallback(
    (target: MoviePartyState, allowAutoplayPrompt = true) => {
      const video = videoElRef.current;
      if (!video || target.mode !== 'trailer') return;

      const targetPos = computeSyncedPosition(
        target.positionSec,
        target.isPlaying,
        target.updatedAt,
        Date.now(),
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined
      );

      isApplyingRemoteRef.current = true;
      if (Number.isFinite(targetPos) && Math.abs((video.currentTime || 0) - targetPos) > 1.5) {
        try {
          video.currentTime = targetPos;
        } catch {
          // ignore seek before ready
        }
      }

      if (target.isPlaying) {
        void video
          .play()
          .then(() => {
            setAutoplayBlocked(false);
          })
          .catch(() => {
            if (allowAutoplayPrompt) {
              setAutoplayBlocked(true);
            }
          });
      } else if (!video.paused) {
        video.pause();
        setAutoplayBlocked(false);
      }

      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 350);
    },
    []
  );

  // Sync mute toggle directly onto <video>
  useEffect(() => {
    if (videoEl) {
      videoEl.muted = isMuted;
    }
  }, [videoEl, isMuted]);

  // Attach HLS trailer reliably whenever <video> mounts, mode is 'trailer', or URL changes
  useEffect(() => {
    setTrailerReady(false);
    setTrailerError(null);
    setAutoplayBlocked(false);

    if (!videoEl || !roomCode || partyState.mode !== 'trailer' || !trailerHlsUrl) {
      setTrailerLoading(false);
      return;
    }

    setTrailerLoading(true);
    let hls: Hls | null = null;
    let cancelled = false;

    const handleLoadedMetadata = () => {
      if (cancelled) return;
      if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
        setDurationSec(videoEl.duration);
      }
      setTrailerReady(true);
      setTrailerLoading(false);
      syncVideoElementToState(stateRef.current, true);
    };

    const handleCanPlay = () => {
      if (cancelled) return;
      setTrailerReady(true);
      setTrailerLoading(false);
    };

    const handleWaiting = () => {
      if (!cancelled) setTrailerLoading(true);
    };

    const handlePlaying = () => {
      if (cancelled) return;
      setTrailerLoading(false);
      setTrailerReady(true);
      setAutoplayBlocked(false);
    };

    const handleError = () => {
      if (cancelled) return;
      setTrailerLoading(false);
      setTrailerError('Trailer stream could not be loaded. Try switching to Full Movie.');
    };

    videoEl.addEventListener('loadedmetadata', handleLoadedMetadata);
    videoEl.addEventListener('canplay', handleCanPlay);
    videoEl.addEventListener('waiting', handleWaiting);
    videoEl.addEventListener('playing', handlePlaying);
    videoEl.addEventListener('error', handleError);

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 20,
        startLevel: -1,
        capLevelToPlayerSize: false,
      });
      hls.loadSource(trailerHlsUrl);
      hls.attachMedia(videoEl);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        if (cancelled || !hls) return;
        if (data.levels && data.levels.length > 0) {
          let bestIdx = data.levels.length - 1;
          let bestScore = -1;
          data.levels.forEach((lvl, idx) => {
            const h = lvl.height || 0;
            const score = h <= 1080 ? h : 1080 - (h - 1080) * 0.1;
            if (score >= bestScore) {
              bestScore = score;
              bestIdx = idx;
            }
          });
          hls.startLevel = bestIdx;
          hls.currentLevel = bestIdx;
          hls.nextLevel = bestIdx;
        }
        setTrailerLoading(false);
        syncVideoElementToState(stateRef.current, true);
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (cancelled) return;
        if (data.fatal) {
          setTrailerLoading(false);
          setTrailerError('Trailer stream failed to load. You can switch to Full Movie.');
          hls?.destroy();
        }
      });
    } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = trailerHlsUrl;
    } else {
      setTrailerLoading(false);
      setTrailerError('HLS playback is not supported in this browser.');
    }

    return () => {
      cancelled = true;
      videoEl.removeEventListener('loadedmetadata', handleLoadedMetadata);
      videoEl.removeEventListener('canplay', handleCanPlay);
      videoEl.removeEventListener('waiting', handleWaiting);
      videoEl.removeEventListener('playing', handlePlaying);
      videoEl.removeEventListener('error', handleError);
      hls?.destroy();
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [videoEl, roomCode, partyState.mode, trailerHlsUrl, syncVideoElementToState]);

  // Smooth shared clock ticker for movie embed & trailer progress bar
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current;
      const vid = videoElRef.current;
      if (s.mode === 'trailer' && vid && !vid.paused) {
        setDisplayPos(vid.currentTime);
        if (Number.isFinite(vid.duration) && vid.duration > 0) {
          setDurationSec(vid.duration);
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
    }, 400);
    return () => window.clearInterval(id);
  }, [durationSec]);

  const applyRemoteMovieState = useCallback(
    (incoming: MoviePartyState) => {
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
      if (incoming.mode === 'trailer') {
        syncVideoElementToState(incoming, true);
      }
    },
    [syncVideoElementToState]
  );

  const broadcastState = useCallback(
    (patch: Partial<MoviePartyState>, actionText?: string) => {
      const next: MoviePartyState = {
        ...stateRef.current,
        ...patch,
        updatedAt: Date.now(),
        updatedByUid: selfMember.uid,
        updatedByName: selfMember.displayName,
        lastActionText:
          actionText ?? patch.lastActionText ?? stateRef.current.lastActionText,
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
  }, [
    roomCode,
    selfMember.uid,
    selfMember.displayName,
    selfMember.username,
    selfMember.avatar,
    applyRemoteMovieState,
  ]);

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
    const vid = videoElRef.current;
    const willPlay = !partyState.isPlaying;
    const currentPos =
      partyState.mode === 'trailer' && vid ? vid.currentTime : displayPos;

    if (partyState.mode === 'trailer' && vid) {
      isApplyingRemoteRef.current = true;
      if (willPlay) {
        void vid
          .play()
          .then(() => setAutoplayBlocked(false))
          .catch(() => setAutoplayBlocked(true));
      } else {
        vid.pause();
        setAutoplayBlocked(false);
      }
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 250);
    }

    broadcastState(
      { isPlaying: willPlay, positionSec: currentPos },
      `${selfMember.displayName} ${willPlay ? 'played' : 'paused'} at ${formatClock(currentPos)}`
    );
  };

  const handleSharedSeek = (targetSec: number) => {
    const clamped = Math.max(
      0,
      durationSec > 0 && partyState.mode === 'trailer'
        ? Math.min(durationSec, targetSec)
        : targetSec
    );
    const vid = videoElRef.current;
    if (partyState.mode === 'trailer' && vid) {
      try {
        vid.currentTime = clamped;
      } catch {
        // ignore seek errors
      }
    }
    broadcastState(
      { positionSec: clamped },
      `${selfMember.displayName} jumped to ${formatClock(clamped)}`
    );
  };

  const handleForceResync = () => {
    if (partyState.mode === 'trailer') {
      syncVideoElementToState(stateRef.current, true);
    } else {
      setIframeReloadKey((k) => k + 1);
    }
    clientRef.current?.sendRequestState();
  };

  const handleTapToPlaySynced = () => {
    const vid = videoElRef.current;
    if (!vid) return;
    setAutoplayBlocked(false);
    syncVideoElementToState({ ...stateRef.current, isPlaying: true }, false);
    void vid.play().catch(() => {
      vid.muted = true;
      setIsMuted(true);
      void vid.play().catch(() => {});
    });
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
            {/* Mode Switcher + Series Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border-2 border-[#353D5E] bg-[#141827] p-1">
                  {trailerHlsUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        broadcastState(
                          { mode: 'trailer', isPlaying: false, positionSec: 0 },
                          `${selfMember.displayName} switched to Trailer (Live Sync)`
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

                {activeMovie?.type === 'series' && partyState.mode === 'movie' && (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#353D5E] bg-[#141827] px-2 py-1 text-xs font-bold">
                    <select
                      aria-label="Season"
                      value={partyState.season}
                      onChange={(e) => {
                        const s = Number(e.target.value) || 1;
                        broadcastState(
                          { season: s, episode: 1, positionSec: 0, isPlaying: false },
                          `${selfMember.displayName} switched to S${s} E1`
                        );
                      }}
                      className="rounded-lg bg-[#1E2336] px-2 py-1 text-xs font-black text-white focus:outline-none"
                    >
                      {availableSeasons.map((s) => (
                        <option key={s} value={s}>
                          S{s}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Episode"
                      value={partyState.episode}
                      onChange={(e) => {
                        const ep = Number(e.target.value) || 1;
                        broadcastState(
                          { episode: ep, positionSec: 0, isPlaying: false },
                          `${selfMember.displayName} switched to S${partyState.season} E${ep}`
                        );
                      }}
                      className="rounded-lg bg-[#1E2336] px-2 py-1 text-xs font-black text-white focus:outline-none"
                    >
                      {Array.from({ length: Math.max(1, episodeCount) }, (_, i) => i + 1).map(
                        (ep) => (
                          <option key={ep} value={ep}>
                            Ep {ep}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                )}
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
                <>
                  <video
                    ref={setVideoEl}
                    playsInline
                    preload="auto"
                    poster={activeMovie.backdropUrl || activeMovie.posterUrl || undefined}
                    onPlay={() => {
                      if (isApplyingRemoteRef.current) return;
                      broadcastState(
                        { isPlaying: true, positionSec: videoElRef.current?.currentTime || 0 },
                        `${selfMember.displayName} played`
                      );
                    }}
                    onPause={() => {
                      if (isApplyingRemoteRef.current) return;
                      broadcastState(
                        { isPlaying: false, positionSec: videoElRef.current?.currentTime || 0 },
                        `${selfMember.displayName} paused`
                      );
                    }}
                    className="h-full w-full object-contain"
                  />

                  {/* Loading spinner overlay */}
                  {trailerLoading && !trailerError && (
                    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/50">
                      <Loader2 className="h-8 w-8 animate-spin text-[#48E58B]" />
                      <span className="font-mono text-xs font-bold text-white/90">
                        Loading trailer stream...
                      </span>
                    </div>
                  )}

                  {/* Autoplay blocked click-to-sync overlay */}
                  {autoplayBlocked && !trailerError && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55">
                      <button
                        type="button"
                        onClick={handleTapToPlaySynced}
                        className="ink-btn inline-flex items-center gap-2 rounded-2xl bg-[#48E58B] px-5 py-3 font-display text-sm font-black text-[#11131C]"
                      >
                        <Play className="h-5 w-5 fill-current" />
                        <span>Click to Play &amp; Sync</span>
                      </button>
                    </div>
                  )}

                  {/* Error overlay with quick switch to Full Movie */}
                  {trailerError && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/85 p-6 text-center">
                      <p className="max-w-sm text-sm font-bold text-[#FCA5A5]">
                        {trailerError}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          broadcastState(
                            { mode: 'movie', isPlaying: false, positionSec: 0 },
                            `${selfMember.displayName} switched to Full Movie`
                          )
                        }
                        className="ink-btn inline-flex items-center gap-2 rounded-xl bg-[#FDE047] px-4 py-2 font-display text-xs font-black text-[#11131C]"
                      >
                        <Film className="h-4 w-4" />
                        <span>Switch to Full Movie</span>
                      </button>
                    </div>
                  )}

                  {/* Click-center play/pause overlay when paused & ready */}
                  {trailerReady && !partyState.isPlaying && !trailerLoading && !trailerError && !autoplayBlocked && (
                    <button
                      type="button"
                      onClick={handleSharedPlayPause}
                      aria-label="Play trailer for everyone"
                      className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 transition hover:bg-black/35"
                    >
                      <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[4px_4px_0px_#11131C]">
                        <Play className="ml-1 h-7 w-7 fill-current" />
                      </span>
                    </button>
                  )}
                </>
              ) : embedUrl ? (
                <iframe
                  key={`${embedUrl}#${iframeReloadKey}`}
                  title={activeMovie.title}
                  src={embedUrl}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm font-bold text-[#9CA6D1]">
                  <p>Stream URL unavailable for this title.</p>
                </div>
              )}
            </div>

            {/* Shared Sync Controls */}
            <div className="space-y-2 rounded-2xl border-2 border-[#353D5E] bg-[#141827] px-4 py-2.5">
              {/* Interactive scrubber bar for Trailer Live Sync */}
              {partyState.mode === 'trailer' && durationSec > 0 && (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={Math.floor(durationSec)}
                    value={Math.min(Math.floor(displayPos), Math.floor(durationSec))}
                    onChange={(e) => handleSharedSeek(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#48E58B]"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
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

                  {partyState.mode === 'trailer' && (
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      title={isMuted ? 'Unmute' : 'Mute'}
                      className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
                    >
                      {isMuted ? <VolumeX className="h-4 w-4 text-[#FCA5A5]" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleForceResync}
                    title="Resync playback with room"
                    className="ink-btn flex h-9 items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-extrabold text-white hover:bg-white/20"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sync</span>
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
