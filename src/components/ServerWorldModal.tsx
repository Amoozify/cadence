import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Compass,
  Eye,
  Film,
  Hand,
  HeadphoneOff,
  Headphones,
  Loader2,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  MousePointer2,
  Palette,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Smile,
  Sparkles,
  Trees,
  Tv,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  MovieMediaType,
  MovieSummary,
  fetchMovieDetail,
  fetchMoviesCatalog,
  getTrailerHlsUrl,
} from '../lib/moviesEngine';
import {
  ServerWorldDesign,
  ServerWorldFurniture,
  WORLD_ACCENT_PRESETS,
  WORLD_AMBIENT_SHOWS,
  WORLD_FLOOR_PRESETS,
  WORLD_HAIR_PRESETS,
  WORLD_OUTFIT_PRESETS,
  WORLD_RUG_PRESETS,
  WORLD_SOFA_PRESETS,
  WORLD_WALL_PRESETS,
  WORLD_ZONES,
  WorldAvatarProjection,
  WorldLightingMood,
  WorldRemotePeerState,
  WorldZoneId,
  loadServerWorldDesign,
  saveServerWorldDesign,
} from '../lib/serverWorldRoom';
import {
  ServerWorldController,
  ServerWorldSelfState,
  createServerWorldScene,
} from '../lib/serverWorldScene';

interface ServerWorldModalProps {
  server: DiscordServer;
  selfMember: MemberPresence;
  isMuted?: boolean;
  isDeafened?: boolean;
  onToggleMute?: () => void;
  onToggleDeafen?: () => void;
  selfSpeaking?: boolean;
  onClose: () => void;
}

const WORLD_REACTIONS = ['👋', '❤️', '🍿', '😂', '✨', '🎵'];

const FURNITURE_LABELS: Array<{ key: keyof ServerWorldFurniture; label: string }> = [
  { key: 'plants', label: 'Plants' },
  { key: 'fairyLights', label: 'Fairy Lights' },
  { key: 'armchairs', label: 'Armchairs' },
  { key: 'coffeeTable', label: 'Coffee Table' },
  { key: 'ottoman', label: 'Pouf Ottoman' },
  { key: 'lamp', label: 'Floor Lamp' },
  { key: 'bookshelf', label: 'Bookshelf' },
  { key: 'kittyBed', label: 'Sleepy Kitty' },
  { key: 'starryWalls', label: 'Starry Walls' },
];

type WorldDrawer = 'none' | 'tv' | 'design' | 'chat' | 'reactions';
type CinemaTab = 'movies' | 'ambience' | 'file';

export const ServerWorldModal: React.FC<ServerWorldModalProps> = ({
  server,
  selfMember,
  isMuted = false,
  isDeafened = false,
  onToggleMute,
  onToggleDeafen,
  selfSpeaking = false,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ServerWorldController | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileUrlRef = useRef<string | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const remotePeersRef = useRef<Map<string, WorldRemotePeerState>>(new Map());
  const bubbleTimerRef = useRef<number | null>(null);
  const reactionTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [design, setDesign] = useState<ServerWorldDesign>(() =>
    loadServerWorldDesign(server.id)
  );
  const [projections, setProjections] = useState<WorldAvatarProjection[]>([]);
  const [canSit, setCanSit] = useState(false);
  const [isSitting, setIsSitting] = useState(false);
  const [fps, setFps] = useState(60);
  const [peerCount, setPeerCount] = useState(1);
  const [activeDrawer, setActiveDrawer] = useState<WorldDrawer>('none');
  const [cinemaTab, setCinemaTab] = useState<CinemaTab>('movies');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeZone, setActiveZone] = useState<WorldZoneId>('hall');
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [interactNotice, setInteractNotice] = useState<{ text: string; emoji?: string } | null>(
    null
  );

  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [freeLookEnabled, setFreeLookEnabled] = useState(false);
  const needsStartResetRef = useRef(false);

  // Voskchat 3D Cinema Movie Catalog state
  const [movieType, setMovieType] = useState<MovieMediaType>('movie');
  const [movieQuery, setMovieQuery] = useState('');
  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [moviesLoading, setMoviesLoading] = useState(false);
  const [moviesError, setMoviesError] = useState<string | null>(null);
  const [loadingMovieId, setLoadingMovieId] = useState<string | null>(null);

  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<Array<{ id: string; name: string; text: string }>>([]);
  const [selfBubble, setSelfBubble] = useState<string | undefined>(undefined);
  const [selfReaction, setSelfReaction] = useState<string | undefined>(undefined);

  const designRef = useRef(design);
  designRef.current = design;
  const selfBubbleRef = useRef(selfBubble);
  selfBubbleRef.current = selfBubble;
  const selfReactionRef = useRef(selfReaction);
  selfReactionRef.current = selfReaction;
  const selfSpeakingRef = useRef(selfSpeaking);
  selfSpeakingRef.current = selfSpeaking;

  const showNotice = useCallback((text: string, emoji?: string) => {
    setInteractNotice({ text, emoji });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setInteractNotice(null);
    }, 2600);
  }, []);

  const commitDesign = useCallback(
    (updater: (prev: ServerWorldDesign) => ServerWorldDesign, broadcast = true) => {
      setDesign((prev) => {
        const next = updater(prev);
        saveServerWorldDesign(server.id, next);
        controllerRef.current?.updateDesign(next);
        if (broadcast) {
          channelRef.current?.postMessage({ type: 'design', design: next, uid: selfMember.uid });
        }
        return next;
      });
    },
    [server.id, selfMember.uid]
  );

  // Destroy any active HLS instance cleanly
  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  }, []);

  // BroadcastChannel multi-tab / local room sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`vosk_world_${server.id}`);
    channelRef.current = ch;

    const prune = () => {
      const now = Date.now();
      let changed = false;
      remotePeersRef.current.forEach((p, uid) => {
        if (now - p.updatedAtMs > 5000) {
          remotePeersRef.current.delete(uid);
          changed = true;
        }
      });
      if (changed) {
        const arr = Array.from(remotePeersRef.current.values());
        setPeerCount(1 + arr.length);
        controllerRef.current?.syncRemotePeers(arr);
      }
    };
    const pruneTimer = window.setInterval(prune, 2000);

    ch.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.uid === selfMember.uid) return;
      if (msg.type === 'peer_state') {
        remotePeersRef.current.set(msg.uid, {
          ...msg.state,
          updatedAtMs: Date.now(),
        });
        const arr = Array.from(remotePeersRef.current.values());
        setPeerCount(1 + arr.length);
        controllerRef.current?.syncRemotePeers(arr);
      } else if (msg.type === 'design' && msg.design) {
        setDesign(msg.design);
        saveServerWorldDesign(server.id, msg.design);
        controllerRef.current?.updateDesign(msg.design);
      } else if (msg.type === 'chat' && msg.text) {
        setChatLog((prev) => [...prev.slice(-24), { id: msg.id, name: msg.name, text: msg.text }]);
      }
    };

    return () => {
      window.clearInterval(pruneTimer);
      ch.postMessage({ type: 'leave', uid: selfMember.uid });
      ch.close();
      channelRef.current = null;
    };
  }, [server.id, selfMember.uid]);

  // Mount Three.js grand hall + backyard courtyard scene once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const controller = createServerWorldScene(
      mount,
      server.name,
      { uid: selfMember.uid, displayName: selfMember.displayName },
      designRef.current,
      {
        onProjections: (items) => setProjections(items),
        onNearSeatChange: (near, sitting) => {
          setCanSit(near);
          setIsSitting(sitting);
        },
        onFps: (f) => setFps(f),
        onHoverHint: (hint) => setHoverHint(hint),
        onOpenCinema: () => {
          setCinemaTab('movies');
          setActiveDrawer('tv');
        },
        onCycleMood: (next) => {
          commitDesign((d) => ({ ...d, lightingMood: next }));
          showNotice(`Lighting: ${next}`, '💡');
        },
        onInteractNotice: (text, emoji) => showNotice(text, emoji),
        onSelfMove: (state: ServerWorldSelfState) => {
          channelRef.current?.postMessage({
            type: 'peer_state',
            uid: selfMember.uid,
            state: {
              ...state,
              outfitColor: designRef.current.avatarOutfit,
              hairColor: designRef.current.avatarHair,
              isSpeaking: selfSpeakingRef.current,
              bubbleText: selfBubbleRef.current,
              bubbleAtMs: selfBubbleRef.current ? Date.now() : 0,
              reactionEmoji: selfReactionRef.current,
              reactionAtMs: selfReactionRef.current ? Date.now() : 0,
            },
          });
        },
      }
    );
    controllerRef.current = controller;

    const ro = new ResizeObserver(() => controller.resize());
    ro.observe(mount);

    return () => {
      ro.disconnect();
      destroyHls();
      controller.dispose();
      controllerRef.current = null;
      if (fileUrlRef.current) {
        URL.revokeObjectURL(fileUrlRef.current);
        fileUrlRef.current = null;
      }
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server.name, selfMember.uid, selfMember.displayName]);

  useEffect(() => {
    controllerRef.current?.setSelfSpeaking(selfSpeaking);
  }, [selfSpeaking]);

  // Fetch live Voskchat Movies catalog when Cinema drawer opens on Movies tab
  useEffect(() => {
    if (activeDrawer !== 'tv' || cinemaTab !== 'movies') return;
    const ac = new AbortController();
    const timer = window.setTimeout(
      async () => {
        setMoviesLoading(true);
        setMoviesError(null);
        try {
          const data = await fetchMoviesCatalog(
            { type: movieType, q: movieQuery.trim() || undefined },
            ac.signal
          );
          setMovies(data.items.slice(0, 12));
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
          setMoviesError(
            err instanceof Error ? err.message : 'Could not load Voskchat Movies catalog.'
          );
          setMovies([]);
        } finally {
          setMoviesLoading(false);
        }
      },
      movieQuery.trim() ? 320 : 0
    );
    return () => {
      window.clearTimeout(timer);
      ac.abort();
    };
  }, [activeDrawer, cinemaTab, movieType, movieQuery]);

  const toggleFreeLook = useCallback(() => {
    setFreeLookEnabled((prev) => {
      const next = !prev;
      controllerRef.current?.setFreeLookEnabled(next);
      showNotice(next ? 'Free Look ON · Move mouse to look (V)' : 'Free Look OFF', '🎯');
      return next;
    });
  }, [showNotice]);

  // Pause pointer lock automatically whenever a drawer opens so the user can click UI controls
  useEffect(() => {
    if (activeDrawer !== 'none' && freeLookEnabled) {
      setFreeLookEnabled(false);
      controllerRef.current?.setFreeLookEnabled(false);
    }
  }, [activeDrawer, freeLookEnabled]);

  // Keyboard shortcuts using e.code so Persian keyboard layout works too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (freeLookEnabled) {
          setFreeLookEnabled(false);
          controllerRef.current?.setFreeLookEnabled(false);
        } else if (activeDrawer !== 'none') {
          setActiveDrawer('none');
        } else {
          onClose();
        }
      } else if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
      } else if (e.code === 'KeyV') {
        toggleFreeLook();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, freeLookEnabled, onClose, toggleFreeLook]);

  const handleToggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const formatVideoTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const rem = total % 60;
    if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  const handleSeekVideo = useCallback((nextSeconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : videoDuration;
    const clamped = Math.max(0, dur > 0 ? Math.min(dur, nextSeconds) : nextSeconds);
    video.currentTime = clamped;
    setVideoCurrentTime(clamped);
  }, [videoDuration]);

  const skipVideoBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      handleSeekVideo((video.currentTime || 0) + delta);
    },
    [handleSeekVideo]
  );

  const toggleVideoPlayPause = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setVideoPlaying(true);
    } else {
      v.pause();
      setVideoPlaying(false);
    }
  }, []);

  const stopVideoPlayback = useCallback(() => {
    destroyHls();
    needsStartResetRef.current = false;
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = null;
    }
    controllerRef.current?.attachVideoElement(null);
    setVideoPlaying(false);
    setVideoCurrentTime(0);
    setVideoDuration(0);
    setVideoError(null);
  }, [destroyHls]);

  const playStreamOnWall = useCallback(
    async (src: string, title: string, opts?: { isBlob?: boolean; isHls?: boolean }) => {
      const video = videoRef.current;
      if (!video) return;
      setVideoError(null);
      setVideoCurrentTime(0);
      setVideoDuration(0);
      needsStartResetRef.current = true;
      destroyHls();

      if (!opts?.isBlob && fileUrlRef.current) {
        URL.revokeObjectURL(fileUrlRef.current);
        fileUrlRef.current = null;
      }

      video.pause();
      video.muted = videoMuted;
      video.loop = true;

      const looksLikeHls =
        opts?.isHls || /\.m3u8(\?|$)/i.test(src) || src.includes('mode=trailer_hls');

      try {
        if (looksLikeHls && Hls.isSupported()) {
          await new Promise<void>((resolve, reject) => {
            const hls = new Hls({
              enableWorker: true,
              maxBufferLength: 20,
              startPosition: 0,
              autoStartLoad: true,
            });
            hlsRef.current = hls;
            let settled = false;
            const onReady = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            hls.on(Hls.Events.MANIFEST_PARSED, onReady);
            hls.on(Hls.Events.ERROR, (_ev, data) => {
              if (data.fatal && !settled) {
                settled = true;
                hls.destroy();
                if (hlsRef.current === hls) hlsRef.current = null;
                reject(new Error('Stream failed to load.'));
              }
            });
            hls.loadSource(src);
            hls.attachMedia(video);
          });
        } else {
          video.src = src;
        }

        // Always start playback cleanly from 0:00
        try {
          video.currentTime = 0;
        } catch {
          // Will reset again on loadedmetadata
        }
        await video.play();
        if (needsStartResetRef.current && video.currentTime > 1.5) {
          video.currentTime = 0;
        }
        needsStartResetRef.current = false;
        setVideoCurrentTime(0);
        if (Number.isFinite(video.duration) && video.duration > 0) {
          setVideoDuration(video.duration);
        }
        controllerRef.current?.attachVideoElement(video, title);
        controllerRef.current?.focusCameraPreset('cinema');
        setVideoPlaying(true);
        commitDesign((d) => ({
          ...d,
          lightingMood: 'cinema',
          tvState: {
            ...d.tvState,
            mode: 'video',
            title,
            url: opts?.isBlob ? '' : src,
            isPlaying: true,
          },
        }));
        showNotice(`Now playing from 0:00: ${title}`, '🎬');
      } catch {
        needsStartResetRef.current = false;
        setVideoError('Could not play that video stream. Try another title or an MP4/WebM file.');
        controllerRef.current?.attachVideoElement(null);
        setVideoPlaying(false);
      }
    },
    [commitDesign, destroyHls, showNotice, videoMuted]
  );

  const handleSelectMovie = async (item: MovieSummary) => {
    setLoadingMovieId(item.id);
    setVideoError(null);
    try {
      const detail = await fetchMovieDetail(item.type, item.id);
      const vid = detail.trailers?.[0]?.id || item.trailerIds?.[0];
      if (!vid) {
        setVideoError(`"${item.title}" has no playable stream right now.`);
        return;
      }
      const hlsUrl = getTrailerHlsUrl(vid);
      await playStreamOnWall(hlsUrl, item.title, { isHls: true });
    } catch {
      setVideoError(`Could not load "${item.title}" for the 3D cinema.`);
    } finally {
      setLoadingMovieId(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    void playStreamOnWall(url, file.name, { isBlob: true });
    e.target.value = '';
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');
    const id = `${Date.now()}-${Math.random()}`;
    setChatLog((prev) => [...prev.slice(-24), { id, name: selfMember.displayName, text: trimmed }]);
    setSelfBubble(trimmed);
    controllerRef.current?.setSelfBubble(trimmed);
    channelRef.current?.postMessage({
      type: 'chat',
      id,
      uid: selfMember.uid,
      name: selfMember.displayName,
      text: trimmed,
    });
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      setSelfBubble(undefined);
      controllerRef.current?.setSelfBubble(undefined);
    }, 6500);
  };

  const triggerReaction = (emoji: string) => {
    setSelfReaction(emoji);
    controllerRef.current?.setSelfReaction(emoji);
    if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = window.setTimeout(() => {
      setSelfReaction(undefined);
      controllerRef.current?.setSelfReaction(undefined);
    }, 2800);
  };

  const handleZoneJump = (zoneId: WorldZoneId) => {
    setActiveZone(zoneId);
    controllerRef.current?.goToZone(zoneId);
    const label = WORLD_ZONES.find((z) => z.id === zoneId)?.label ?? zoneId;
    showNotice(`Heading to ${label}`, '🧭');
  };

  const moodOptions: Array<{ id: WorldLightingMood; label: string }> = useMemo(
    () => [
      { id: 'cozy', label: 'Cozy' },
      { id: 'cinema', label: 'Cinema' },
      { id: 'daylight', label: 'Daylight' },
      { id: 'neon', label: 'Purple Neon' },
    ],
    []
  );

  const modalContent = (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${server.name} 3D World`}
      className="fixed inset-0 z-[9999] h-[100dvh] w-screen overflow-hidden bg-[#0b0614] text-white select-none"
    >
      {/* Hidden video element used as live Three.js VideoTexture for the 3D Cinema Screen */}
      <video
        ref={videoRef}
        playsInline
        crossOrigin="anonymous"
        className="hidden"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (needsStartResetRef.current) {
            try {
              v.currentTime = 0;
            } catch {
              // ignore
            }
            needsStartResetRef.current = false;
          }
          if (Number.isFinite(v.duration) && v.duration > 0) setVideoDuration(v.duration);
          setVideoCurrentTime(v.currentTime || 0);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setVideoDuration(d);
        }}
        onTimeUpdate={(e) => setVideoCurrentTime(e.currentTarget.currentTime || 0)}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className={`absolute inset-0 h-full w-full ${
          freeLookEnabled
            ? 'cursor-crosshair'
            : hoverHint
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Projected 2D Avatar Name Tags & Speech Bubbles (no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {projections.map((p) =>
          p.visible ? (
            <div
              key={p.uid}
              style={{
                transform: `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`,
              }}
              className="absolute left-0 top-0 flex flex-col items-center gap-1"
            >
              {p.reactionEmoji && (
                <div className="vosk-card-pop text-2xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]">
                  {p.reactionEmoji}
                </div>
              )}
              {p.bubbleText && (
                <div className="vosk-card-pop max-w-[220px] truncate rounded-xl border border-[#c4b5fd]/40 bg-[#1a102d]/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg">
                  {p.bubbleText}
                </div>
              )}
              <div
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold shadow-md ${
                  p.isSpeaking
                    ? 'border-[#48E58B] bg-[#0e261a]/92 text-[#48E58B]'
                    : 'border-white/15 bg-[#120b1f]/88 text-white'
                }`}
              >
                {p.name}
                {p.isSitting ? ' · sitting' : ''}
              </div>
            </div>
          ) : null
        )}
      </div>

      {/* Top-Left Minimal Room Badge */}
      <div className="pointer-events-auto absolute left-3 top-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          title="Leave Room"
          className="vosk-press flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#140d21]/92 text-white hover:bg-[#23163b]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="rounded-xl border border-white/15 bg-[#140d21]/92 px-3 py-1.5">
          <div className="text-xs font-extrabold leading-tight text-white">{server.name}</div>
          <div className="text-[10px] font-semibold text-[#c4b5fd]">Grand Luxury Villa &amp; Pool</div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#140d21]/92 px-2.5 py-2 text-xs font-bold text-white/90">
          <Users className="h-3.5 w-3.5 text-[#c4b5fd]" />
          <span className="tabular-nums">{peerCount}</span>
        </div>
      </div>

      {/* Top-Center Zone Jump Bar */}
      {!dockCollapsed && (
        <div className="pointer-events-auto absolute left-1/2 top-3 hidden -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/15 bg-[#140d21]/90 p-1 shadow-xl lg:flex">
          <Compass className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-[#c4b5fd]" />
          {WORLD_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => handleZoneJump(z.id)}
              className={`vosk-press rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                activeZone === z.id
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>
      )}

      {/* Top-Right Fullscreen + FPS Pill */}
      <div className="pointer-events-auto absolute right-3 top-3 flex items-center gap-2">
        <div className="hidden rounded-xl border border-white/10 bg-[#140d21]/88 px-2.5 py-1.5 font-mono text-[10px] font-bold text-white/75 sm:block tabular-nums">
          {fps} FPS
        </div>
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title="Toggle Fullscreen"
          className="vosk-press flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#140d21]/92 text-white hover:bg-[#23163b]"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Transient Interaction Notice Toast */}
      {interactNotice && (
        <div className="vosk-card-pop pointer-events-none absolute left-1/2 top-16 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#c4b5fd]/35 bg-[#180f2b]/95 px-3.5 py-1.5 text-xs font-bold text-white shadow-xl">
          {interactNotice.emoji && <span>{interactNotice.emoji}</span>}
          <span>{interactNotice.text}</span>
        </div>
      )}

      {/* Compact Floating Cinema Seek Bar when movie is playing */}
      {!dockCollapsed && activeDrawer === 'none' && design.tvState.mode === 'video' && (
        <div className="pointer-events-auto absolute bottom-[112px] left-1/2 flex w-[min(560px,92vw)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-[#c4b5fd]/30 bg-[#140d21]/95 px-3 py-2 shadow-2xl">
          <button
            type="button"
            onClick={() => skipVideoBy(-10)}
            title="Rewind 10s"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleVideoPlayPause}
            title={videoPlaying ? 'Pause' : 'Play'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7c3aed] text-white hover:bg-[#8b5cf6]"
          >
            {videoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => skipVideoBy(10)}
            title="Forward 10s"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <span className="shrink-0 font-mono text-[10px] font-bold text-[#c4b5fd] tabular-nums">
            {formatVideoTime(videoCurrentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(1, videoDuration)}
            step={0.5}
            value={Math.min(videoCurrentTime, Math.max(1, videoDuration))}
            onChange={(e) => handleSeekVideo(Number(e.target.value))}
            aria-label="Seek video"
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#a855f7]"
          />
          <span className="shrink-0 font-mono text-[10px] font-bold text-white/65 tabular-nums">
            {formatVideoTime(videoDuration)}
          </span>
          <button
            type="button"
            onClick={() => {
              const next = !videoMuted;
              setVideoMuted(next);
              if (videoRef.current) videoRef.current.muted = next;
            }}
            title={videoMuted ? 'Unmute' : 'Mute'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            {videoMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}

      {/* Interactive Prop Hover Hint / Controls Pill */}
      {!dockCollapsed && activeDrawer === 'none' && (
        <div className="pointer-events-none absolute bottom-[84px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/12 bg-[#120b1f]/88 px-3.5 py-1 text-[10px] font-semibold text-white/80 shadow-lg">
          {hoverHint ? (
            <span className="text-[#e9d5ff]">{hoverHint}</span>
          ) : freeLookEnabled ? (
            <span className="text-[#86efac]">
              Free Look ON · Move mouse to look around · Press V or Esc to exit
            </span>
          ) : (
            'WASD / Click floor · V free look (no hold) · Space jump · E sit · Q wave · H hide'
          )}
        </div>
      )}

      {/* Bottom-Anchored Voskchat 3D Cinema Drawer */}
      {!dockCollapsed && activeDrawer === 'tv' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 max-h-[68vh] w-[min(680px,95vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 p-4 shadow-2xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-[#c4b5fd]" />
              <div>
                <h3 className="text-sm font-extrabold text-white">Voskchat 3D Cinema</h3>
                <p className="text-[11px] text-[#a78bfa]">
                  Stream movies directly onto your grand hall theater screen
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => controllerRef.current?.focusCameraPreset('cinema')}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/15"
              >
                Focus Screen
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Cinema Tabs */}
          <div className="mb-3 flex items-center gap-1.5 border-b border-white/10 pb-2.5">
            {(
              [
                { id: 'movies', label: 'Voskchat Movies' },
                { id: 'ambience', label: 'Ambience' },
                { id: 'file', label: 'File / Link' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCinemaTab(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  cinemaTab === t.id
                    ? 'bg-[#7c3aed] text-white'
                    : 'bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Movies Catalog Tab */}
          {cinemaTab === 'movies' && (
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="flex rounded-xl border border-white/10 bg-black/30 p-0.5">
                  {(['movie', 'series'] as const).map((mt) => (
                    <button
                      key={mt}
                      type="button"
                      onClick={() => setMovieType(mt)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        movieType === mt ? 'bg-[#7c3aed] text-white' : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {mt === 'movie' ? 'Movies' : 'Series'}
                    </button>
                  ))}
                </div>
                <div className="relative min-w-[180px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                  <input
                    type="text"
                    value={movieQuery}
                    onChange={(e) => setMovieQuery(e.target.value)}
                    placeholder="Search Voskchat movies..."
                    className="w-full rounded-xl border border-white/15 bg-black/40 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
                  />
                </div>
              </div>

              {moviesLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-white/70">
                  <Loader2 className="h-4 w-4 animate-spin text-[#c4b5fd]" />
                  <span>Loading Voskchat Movies...</span>
                </div>
              ) : moviesError ? (
                <p className="rounded-xl border border-[#fb7185]/30 bg-[#fb7185]/10 px-3 py-2 text-xs font-semibold text-[#fda4af]">
                  {moviesError}
                </p>
              ) : movies.length === 0 ? (
                <p className="py-6 text-center text-xs text-white/60">
                  No titles found. Try another search.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {movies.map((item) => {
                    const isLoadingThis = loadingMovieId === item.id;
                    const isPlayingThis =
                      design.tvState.mode === 'video' && design.tvState.title === item.title;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={Boolean(loadingMovieId)}
                        onClick={() => void handleSelectMovie(item)}
                        className={`group relative overflow-hidden rounded-xl border text-left transition-all ${
                          isPlayingThis
                            ? 'border-[#c4b5fd] ring-2 ring-[#a855f7]/60'
                            : 'border-white/10 hover:border-white/40'
                        }`}
                      >
                        <div className="relative aspect-[2/3] w-full bg-[#1f1633]">
                          {item.posterSmallUrl || item.posterUrl ? (
                            <img
                              src={item.posterSmallUrl || item.posterUrl}
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white/30">
                              <Film className="h-6 w-6" />
                            </div>
                          )}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                            {isLoadingThis ? (
                              <Loader2 className="h-5 w-5 animate-spin text-white" />
                            ) : (
                              <Play className="h-6 w-6 fill-white text-white" />
                            )}
                          </div>
                          {isLoadingThis && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                              <Loader2 className="h-5 w-5 animate-spin text-[#c4b5fd]" />
                            </div>
                          )}
                        </div>
                        <div className="truncate bg-[#120b20] px-1.5 py-1 text-[10px] font-bold text-white">
                          {item.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Ambience Tab */}
          {cinemaTab === 'ambience' && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WORLD_AMBIENT_SHOWS.map((show) => {
                const active =
                  design.tvState.mode === 'ambient' && design.tvState.ambientPreset === show.id;
                return (
                  <button
                    key={show.id}
                    type="button"
                    onClick={() => {
                      stopVideoPlayback();
                      commitDesign((d) => ({
                        ...d,
                        tvState: {
                          ...d.tvState,
                          mode: 'ambient',
                          ambientPreset: show.id,
                          title: show.label,
                          isPlaying: true,
                        },
                      }));
                    }}
                    className={`rounded-xl border px-2.5 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#c4b5fd] bg-[#5b21b6]/70 text-white'
                        : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold">{show.label}</div>
                    <div className="truncate text-[9px] opacity-70">{show.subtitle}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Local File / Direct Link Tab */}
          {cinemaTab === 'file' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7c3aed] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#8b5cf6]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>File from device</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!videoUrlInput.trim()) return;
                  void playStreamOnWall(videoUrlInput.trim(), 'Shared Video');
                }}
                className="flex min-w-[200px] flex-1 items-center gap-1.5"
              >
                <input
                  type="url"
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                  placeholder="Paste direct .mp4 / .webm / .m3u8 link..."
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20"
                >
                  Play
                </button>
              </form>
            </div>
          )}

          {videoError && (
            <p className="mt-2 text-[11px] font-semibold text-[#fb7185]">{videoError}</p>
          )}

          {design.tvState.mode === 'video' && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2">
              <button
                type="button"
                onClick={() => skipVideoBy(-10)}
                title="Rewind 10s"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => skipVideoBy(10)}
                title="Forward 10s"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <span className="shrink-0 font-mono text-[10px] font-bold text-[#c4b5fd] tabular-nums">
                {formatVideoTime(videoCurrentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, videoDuration)}
                step={0.5}
                value={Math.min(videoCurrentTime, Math.max(1, videoDuration))}
                onChange={(e) => handleSeekVideo(Number(e.target.value))}
                aria-label="Seek cinema video"
                className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#a855f7]"
              />
              <span className="shrink-0 font-mono text-[10px] font-bold text-white/65 tabular-nums">
                {formatVideoTime(videoDuration)}
              </span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  commitDesign((d) => ({
                    ...d,
                    lightingMood: d.lightingMood === 'cinema' ? 'cozy' : 'cinema',
                  }))
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                  design.lightingMood === 'cinema'
                    ? 'border-[#c4b5fd] bg-[#5b21b6]/70 text-white'
                    : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                <Clapperboard className="h-3.5 w-3.5" />
                <span>Cinema Lighting</span>
              </button>

              {design.tvState.mode === 'video' && (
                <>
                  <button
                    type="button"
                    onClick={toggleVideoPlayPause}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/10 hover:bg-white/20"
                  >
                    {videoPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !videoMuted;
                      setVideoMuted(next);
                      if (videoRef.current) videoRef.current.muted = next;
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/10 hover:bg-white/20"
                  >
                    {videoMuted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </>
              )}
            </div>

            {design.tvState.mode !== 'idle' && (
              <button
                type="button"
                onClick={() => {
                  stopVideoPlayback();
                  commitDesign((d) => ({
                    ...d,
                    tvState: {
                      ...d.tvState,
                      mode: 'idle',
                      title: 'Voskchat 3D Cinema',
                      url: '',
                    },
                  }));
                }}
                className="text-[11px] font-bold text-white/60 hover:text-white"
              >
                Reset Screen
              </button>
            )}
          </div>
        </div>
      )}

      {/* Design Your Grand House Drawer */}
      {!dockCollapsed && activeDrawer === 'design' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 max-h-[60vh] w-[min(600px,94vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#c4b5fd]" />
              <h3 className="text-sm font-extrabold text-white">Design Your Grand Home</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 text-xs">
            {/* Walls */}
            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                Wall Color
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WORLD_WALL_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      commitDesign((d) => ({ ...d, wallColor: p.wall, wainscotColor: p.wainscot }))
                    }
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                      design.wallColor === p.wall
                        ? 'border-[#c4b5fd] bg-white/15 text-white'
                        : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: p.wall }}
                    />
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Floor + Lighting */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Floor Wood
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WORLD_FLOOR_PRESETS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => commitDesign((d) => ({ ...d, floorTone: f.id }))}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                        design.floorTone === f.id
                          ? 'border-[#c4b5fd] bg-white/15 text-white'
                          : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: f.base }} />
                      <span>{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Lighting Mood
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {moodOptions.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => commitDesign((d) => ({ ...d, lightingMood: m.id }))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        design.lightingMood === m.id
                          ? 'border-[#c4b5fd] bg-[#5b21b6]/80 text-white'
                          : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sofa, Rug, Accent swatches */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Sofa
                </p>
                <div className="flex gap-1.5">
                  {WORLD_SOFA_PRESETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      title={s.label}
                      onClick={() => commitDesign((d) => ({ ...d, sofaColor: s.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        design.sofaColor === s.hex ? 'scale-110 border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Rug
                </p>
                <div className="flex gap-1.5">
                  {WORLD_RUG_PRESETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      title={s.label}
                      onClick={() => commitDesign((d) => ({ ...d, rugColor: s.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        design.rugColor === s.hex ? 'scale-110 border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Screen Glow
                </p>
                <div className="flex gap-1.5">
                  {WORLD_ACCENT_PRESETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      title={s.label}
                      onClick={() => commitDesign((d) => ({ ...d, accentColor: s.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        design.accentColor === s.hex ? 'scale-110 border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Furniture toggles */}
            <div>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                Furniture &amp; Decor
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FURNITURE_LABELS.map((item) => {
                  const on = design.furniture[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        commitDesign((d) => ({
                          ...d,
                          furniture: { ...d.furniture, [item.key]: !d.furniture[item.key] },
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                        on
                          ? 'border-[#48E58B]/60 bg-[#0e2a1d] text-[#86efac]'
                          : 'border-white/10 bg-white/5 text-white/55'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Avatar Outfit & Hair */}
            <div className="grid gap-3 border-t border-white/10 pt-2.5 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Your Hoodie
                </p>
                <div className="flex gap-1.5">
                  {WORLD_OUTFIT_PRESETS.map((o) => (
                    <button
                      key={o.label}
                      type="button"
                      title={o.label}
                      onClick={() => commitDesign((d) => ({ ...d, avatarOutfit: o.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        design.avatarOutfit === o.hex ? 'scale-110 border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: o.hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Your Hair
                </p>
                <div className="flex gap-1.5">
                  {WORLD_HAIR_PRESETS.map((h) => (
                    <button
                      key={h.label}
                      type="button"
                      title={h.label}
                      onClick={() => commitDesign((d) => ({ ...d, avatarHair: h.hex }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        design.avatarHair === h.hex ? 'scale-110 border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: h.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chat Drawer */}
      {!dockCollapsed && activeDrawer === 'chat' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 w-[min(360px,92vw)] -translate-x-1/2 rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-extrabold text-white">Room Chat</span>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5 hover:bg-white/15"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {chatLog.length > 0 && (
            <div className="mb-2 max-h-32 space-y-1 overflow-y-auto pr-1 text-[11px]">
              {chatLog.map((m) => (
                <div key={m.id} className="rounded-lg bg-white/5 px-2 py-1">
                  <span className="font-bold text-[#c4b5fd]">{m.name}: </span>
                  <span className="text-white/90">{m.text}</span>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say hi in the room..."
              maxLength={120}
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed] text-white hover:bg-[#8b5cf6]"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Reactions Drawer */}
      {!dockCollapsed && activeDrawer === 'reactions' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 px-3 py-2 shadow-2xl">
          {WORLD_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => triggerReaction(emoji)}
              className="vosk-press flex h-9 w-9 items-center justify-center rounded-xl text-xl hover:bg-white/10"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#140d21]/92 px-3 py-0.5 text-[10px] font-bold text-white/75 hover:text-white"
        >
          {dockCollapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1 rounded-2xl border border-white/15 bg-[#140d21]/94 p-1.5 shadow-2xl">
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Unmute' : 'Mute'}
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                isMuted ? 'bg-[#F43F5E]/20 text-[#fb7185]' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleDeafen}
              title={isDeafened ? 'Undeafen' : 'Deafen'}
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                isDeafened ? 'bg-[#F43F5E]/20 text-[#fb7185]' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              {isDeafened ? (
                <HeadphoneOff className="h-4 w-4" />
              ) : (
                <Headphones className="h-4 w-4" />
              )}
            </button>

            <span className="mx-0.5 h-5 w-px bg-white/15" />

            <button
              type="button"
              onClick={() => controllerRef.current?.toggleSit()}
              title={isSitting ? 'Stand up (E)' : canSit ? 'Sit down (E)' : 'Walk near seat to sit'}
              className={`vosk-press flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold ${
                isSitting
                  ? 'bg-[#7c3aed] text-white'
                  : canSit
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'text-white/50 hover:bg-white/5'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isSitting ? 'Stand' : 'Sit'}</span>
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.triggerJump()}
              title="Jump (Space)"
              className="vosk-press hidden h-9 items-center rounded-xl px-2.5 text-[11px] font-bold text-white/85 hover:bg-white/10 md:flex"
            >
              Jump
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.triggerWave()}
              title="Wave (Q)"
              className="vosk-press hidden h-9 w-9 items-center justify-center rounded-xl text-white/85 hover:bg-white/10 sm:flex"
            >
              <Hand className="h-4 w-4" />
            </button>

            <span className="mx-0.5 hidden h-5 w-px bg-white/15 sm:block" />

            <button
              type="button"
              onClick={() => {
                setCinemaTab('movies');
                setActiveDrawer((d) => (d === 'tv' ? 'none' : 'tv'));
              }}
              title="Voskchat 3D Cinema"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'tv' ? 'bg-[#7c3aed] text-white' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Tv className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((d) => (d === 'design' ? 'none' : 'design'))}
              title="Design Home & Avatar"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'design'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.focusCameraPreset('yard')}
              title="Backyard Courtyard Camera"
              className="vosk-press flex h-9 w-9 items-center justify-center rounded-xl text-white/85 hover:bg-white/10"
            >
              <Trees className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.focusCameraPreset('overview')}
              title="Estate Overview Camera"
              className="vosk-press flex h-9 w-9 items-center justify-center rounded-xl text-white/85 hover:bg-white/10"
            >
              <Camera className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((d) => (d === 'reactions' ? 'none' : 'reactions'))}
              title="Reactions"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'reactions'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Smile className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((d) => (d === 'chat' ? 'none' : 'chat'))}
              title="Room Chat"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'chat'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <MessageCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleFreeLook}
              title="Toggle Free Look Camera (V) — Move mouse without holding"
              className={`vosk-press flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold ${
                freeLookEnabled
                  ? 'bg-[#059669] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Look</span>
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.focusCameraPreset('follow')}
              title="Follow Avatar"
              className="vosk-press hidden h-9 w-9 items-center justify-center rounded-xl text-white/85 hover:bg-white/10 sm:flex"
            >
              <Eye className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
