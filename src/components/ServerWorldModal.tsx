import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Hls from 'hls.js';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  CloudRain,
  Coins,
  Compass,
  Dices,
  Disc3,
  ExternalLink,
  Eye,
  Film,
  Gift,
  Hand,
  HeadphoneOff,
  Headphones,
  Loader2,
  MapPin,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  MousePointer2,
  Music2,
  Palette,
  PartyPopper,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Shirt,
  Shuffle,
  Sliders,
  Smile,
  Sparkles,
  Trash2,
  Trees,
  Tv,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wine,
  X,
} from 'lucide-react';
import { DiscordServer, MemberPresence } from '../types/voice';
import {
  MovieDetail,
  MovieMediaType,
  MovieSummary,
  fetchMovieDetail,
  fetchMoviesCatalog,
  getTrailerHlsUrl,
} from '../lib/moviesEngine';
import {
  MusicTrack,
  RADIO_DECK_TRACKS,
  fetchMusicCatalog,
} from '../lib/musicDeckEngine';
import { VillaSpatialSpeaker } from '../lib/spatialSpeaker';
import { AmbientSoundId, VillaAmbienceEngine } from '../lib/villaAmbience';
import {
  ServerWorldNetClient,
  ServerWorldTvFramePacket,
} from '../lib/serverWorldNet';
import { uploadWorldMediaToR2 } from '../lib/supabaseStorage';
import {
  BAR_DRINKS,
  MIXER_INGREDIENTS,
  ServerWorldDesign,
  ServerWorldFurniture,
  ServerWorldTvState,
  TRUTH_OR_DARE_PROMPTS,
  VILLA_TRIVIA,
  WORLD_ACCENT_PRESETS,
  WORLD_AMBIENT_SHOWS,
  WORLD_AURAS,
  WORLD_CHARACTERS,
  WORLD_FLOOR_PRESETS,
  WORLD_HAIR_PRESETS,
  WORLD_OUTFIT_PRESETS,
  WORLD_PETS,
  WORLD_RUG_PRESETS,
  WORLD_SOFA_PRESETS,
  WORLD_WALL_PRESETS,
  WORLD_WEATHER_OPTIONS,
  WORLD_ZONES,
  WorldAuraId,
  WorldAvatarProjection,
  WorldBarDrink,
  WorldCameraMode,
  WorldGraphicsQuality,
  WorldGuestbookNote,
  WorldLightingMood,
  WorldOutfitPreset,
  WorldPartyEvent,
  WorldPartyFxKind,
  WorldPetId,
  WorldRemotePeerState,
  WorldScreenQuad,
  WorldSpeakerState,
  WorldWeather,
  WorldZoneId,
  getWorldCharacter,
  loadServerWorldDesign,
  saveServerWorldDesign,
} from '../lib/serverWorldRoom';
import {
  ServerWorldController,
  ServerWorldSelfState,
  createServerWorldScene,
} from '../lib/serverWorldScene';

const EMBED_BASE_W = 1056;
const EMBED_BASE_H = 592;

function extractTmdbId(mediaId?: string): string | null {
  if (!mediaId) return null;
  const parts = mediaId.split(':');
  return parts.length >= 3 && parts[2] ? parts[2] : null;
}

function buildFullMovieEmbedUrl(
  tmdbId: string,
  mediaType: 'movie' | 'series',
  season = 1,
  episode = 1
): string {
  if (mediaType === 'series') {
    return `https://bingeapi.st/embed/tv/${encodeURIComponent(tmdbId)}/${Math.max(1, season)}/${Math.max(1, episode)}`;
  }
  return `https://bingeapi.st/embed/movie/${encodeURIComponent(tmdbId)}`;
}

/**
 * Solves an 8x8 linear system (Gaussian elimination with partial pivoting)
 * to map the rectangle (0,0)-(w,h) onto any projected 3D screen quad via CSS matrix3d.
 */
function computeScreenMatrix3d(
  quad: WorldScreenQuad,
  w: number,
  h: number
): string | null {
  const { tl, tr, br, bl } = quad;
  // Quick signed area sanity check (avoid inverted/degenerate quads)
  const area =
    (tl.x * tr.y - tr.x * tl.y) +
    (tr.x * br.y - br.x * tr.y) +
    (br.x * bl.y - bl.x * br.y) +
    (bl.x * tl.y - tl.x * bl.y);
  if (!Number.isFinite(area) || area < 900) return null;

  const src = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const dst = [
    [tl.x, tl.y],
    [tr.x, tr.y],
    [br.x, br.y],
    [bl.x, bl.y],
  ];

  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = src[i];
    const [dx, dy] = dst[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  for (let i = 0; i < 8; i++) {
    let maxRow = i;
    let maxVal = Math.abs(A[i][i]);
    for (let r = i + 1; r < 8; r++) {
      const val = Math.abs(A[r][i]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = r;
      }
    }
    if (maxVal < 1e-9) return null;
    if (maxRow !== i) {
      const tmpA = A[i];
      A[i] = A[maxRow];
      A[maxRow] = tmpA;
      const tmpB = b[i];
      b[i] = b[maxRow];
      b[maxRow] = tmpB;
    }
    const pivot = A[i][i];
    for (let r = i + 1; r < 8; r++) {
      const factor = A[r][i] / pivot;
      if (factor === 0) continue;
      for (let c = i; c < 8; c++) A[r][c] -= factor * A[i][c];
      b[r] -= factor * b[i];
    }
  }

  const hMat = new Array<number>(8).fill(0);
  for (let i = 7; i >= 0; i--) {
    let sum = b[i];
    for (let c = i + 1; c < 8; c++) sum -= A[i][c] * hMat[c];
    hMat[i] = sum / A[i][i];
  }

  const [a, b1, c, d, e, f, g, h1] = hMat;
  if (!hMat.every(Number.isFinite)) return null;
  return `matrix3d(${a}, ${d}, 0, ${g}, ${b1}, ${e}, 0, ${h1}, 0, 0, 1, 0, ${c}, ${f}, 0, 1)`;
}

interface ServerWorldModalProps {
  server: DiscordServer;
  selfMember: MemberPresence;
  isMuted?: boolean;
  isDeafened?: boolean;
  onToggleMute?: () => void;
  onToggleDeafen?: () => void;
  selfSpeaking?: boolean;
  viewMode?: 'embedded' | 'fullscreen' | 'pip';
  onChangeViewMode?: (mode: 'embedded' | 'fullscreen' | 'pip') => void;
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

type WorldDrawer = 'none' | 'tv' | 'design' | 'chat' | 'reactions' | 'locker' | 'bar' | 'speaker' | 'party';
type CinemaTab = 'movies' | 'ambience' | 'file';
type SpeakerTab = 'discover' | 'radio' | 'custom';
type PartyTab = 'fx' | 'games' | 'guestbook';

const BAR_COINS_KEY = 'vosk_bar_coins_v1';
const OUTFIT_PRESETS_KEY = 'vosk_outfit_presets_v1';
const DAILY_CHEST_KEY = 'vosk_daily_chest_v1';
const GUESTBOOK_KEY_PREFIX = 'vosk_guestbook_v1_';

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function loadOutfitPresets(): WorldOutfitPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTFIT_PRESETS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveOutfitPresets(list: WorldOutfitPreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OUTFIT_PRESETS_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    // ignore storage errors
  }
}

function loadGuestbook(serverId: string): WorldGuestbookNote[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${GUESTBOOK_KEY_PREFIX}${serverId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function saveGuestbook(serverId: string, notes: WorldGuestbookNote[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${GUESTBOOK_KEY_PREFIX}${serverId}`, JSON.stringify(notes.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

function loadBarCoins(): number {
  if (typeof window === 'undefined') return 250;
  try {
    const raw = window.localStorage.getItem(BAR_COINS_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 250;
  } catch {
    return 250;
  }
}

function saveBarCoins(coins: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BAR_COINS_KEY, String(Math.max(0, Math.floor(coins))));
  } catch {
    // ignore storage errors
  }
}

export const ServerWorldModal: React.FC<ServerWorldModalProps> = ({
  server,
  selfMember,
  isMuted = false,
  isDeafened = false,
  onToggleMute,
  onToggleDeafen,
  selfSpeaking = false,
  viewMode = 'fullscreen',
  onChangeViewMode,
  onClose,
}) => {
  const isPip = viewMode === 'pip';
  const isExpandedFullscreen = viewMode === 'fullscreen';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ServerWorldController | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileUrlRef = useRef<string | null>(null);
  const netRef = useRef<ServerWorldNetClient | null>(null);
  const remotePeersRef = useRef<Map<string, WorldRemotePeerState>>(new Map());
  const lastSelfStateRef = useRef<Omit<WorldRemotePeerState, 'updatedAtMs'> | null>(null);
  const lastNetSendAtRef = useRef(0);
  const lastNetSigRef = useRef('');
  const lastDesignStampRef = useRef(0);
  const designRevRef = useRef(0);
  const speakerRevRef = useRef(0);
  const lastSpeakerStampRef = useRef(0);
  const lastSpeakerStopRef = useRef<WorldSpeakerState | null>(null);
  const speakerOpSeqRef = useRef(0);
  const weatherRef = useRef<WorldWeather>('clear');
  const remoteVideoUrlRef = useRef<string>('');
  const seekSyncTimerRef = useRef<number | null>(null);
  const relaySessionIdRef = useRef<string>('');
  const relayStopRef = useRef<(() => void) | null>(null);
  const remoteFrameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const remoteFrameCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const remoteFrameImgRef = useRef<HTMLImageElement | null>(null);
  const remoteFrameBusyRef = useRef<boolean>(false);
  const remoteFrameBusySinceRef = useRef<number>(0);
  const remoteStreamIdRef = useRef<string>('');
  const remoteAudioCtxRef = useRef<AudioContext | null>(null);
  const remoteAudioNextTimeRef = useRef<number>(0);
  const embedWrapRef = useRef<HTMLDivElement | null>(null);
  const theaterExpandedRef = useRef(false);
  const bubbleTimerRef = useRef<number | null>(null);
  const reactionTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const npcBubbleTimerRef = useRef<number | null>(null);
  const speakerEngineRef = useRef<VillaSpatialSpeaker | null>(null);
  const speakerStateRef = useRef<WorldSpeakerState | null>(null);
  const speakerUrlRef = useRef<string | null>(null);
  const speakerFileInputRef = useRef<HTMLInputElement | null>(null);
  const ambienceRef = useRef<VillaAmbienceEngine | null>(null);
  const lastMinimapTickRef = useRef(0);
  const selfPosRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });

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
  const [speakerTab, setSpeakerTab] = useState<SpeakerTab>('discover');
  const [partyTab, setPartyTab] = useState<PartyTab>('fx');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeZone, setActiveZone] = useState<WorldZoneId>('hall');
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [interactNotice, setInteractNotice] = useState<{ text: string; emoji?: string } | null>(
    null
  );

  // Locker & Bar state
  const [barCoins, setBarCoins] = useState<number>(() => loadBarCoins());
  const [heldDrink, setHeldDrink] = useState<WorldBarDrink | null>(null);
  const [marcoLine, setMarcoLine] = useState<string>(
    'Welcome to the villa bar! Pick your drink or snack.'
  );
  const [dailyClaimed, setDailyClaimed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DAILY_CHEST_KEY) === getTodayKey();
    } catch {
      return false;
    }
  });
  const [mixerPicks, setMixerPicks] = useState<string[]>([]);

  // Mega Expansion: Pets, Auras, Weather, Camera, Quality, Presets, Photo, Minimap, Party
  const [selfPetId, setSelfPetId] = useState<WorldPetId>('none');
  const [selfAuraId, setSelfAuraId] = useState<WorldAuraId>('none');
  const [weather, setWeather] = useState<WorldWeather>('clear');
  const [cameraMode, setCameraMode] = useState<WorldCameraMode>('third');
  const [quality, setQuality] = useState<WorldGraphicsQuality>('balanced');
  const [outfitPresets, setOutfitPresets] = useState<WorldOutfitPreset[]>(() => loadOutfitPresets());
  const [presetNameInput, setPresetNameInput] = useState('');
  const [ambientSounds, setAmbientSounds] = useState<Record<AmbientSoundId, boolean>>({
    rain: false,
    fireplace: false,
    waves: false,
    crickets: false,
  });
  const [photoFlash, setPhotoFlash] = useState(false);
  const [showMinimap, setShowMinimap] = useState(false);
  const [selfPos, setSelfPos] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const [remotePeersSnapshot, setRemotePeersSnapshot] = useState<WorldRemotePeerState[]>([]);
  const [summonInvite, setSummonInvite] = useState<{ senderName: string; x: number; z: number } | null>(null);

  // Party Mini-Games & Guestbook
  const [todResult, setTodResult] = useState<string | null>(null);
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [triviaResult, setTriviaResult] = useState<string | null>(null);
  const [diceResult, setDiceResult] = useState<number | null>(null);
  const [coinResult, setCoinResult] = useState<'Heads' | 'Tails' | null>(null);
  const [rpsResult, setRpsResult] = useState<string | null>(null);
  const [guestbookNotes, setGuestbookNotes] = useState<WorldGuestbookNote[]>(() =>
    loadGuestbook(server.id)
  );
  const [guestbookInput, setGuestbookInput] = useState('');

  // Villa 3D Spatial Speaker state
  const [speakerState, setSpeakerState] = useState<WorldSpeakerState | null>(null);
  const [speakerVolume, setSpeakerVolume] = useState(0.72);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [speaker3DEnabled, setSpeaker3DEnabled] = useState(true);
  const [speakerError, setSpeakerError] = useState<string | null>(null);
  const [speakerQuery, setSpeakerQuery] = useState('');
  const [speakerTracks, setSpeakerTracks] = useState<MusicTrack[]>([]);
  const [speakerLoading, setSpeakerLoading] = useState(false);
  const [speakerUrlInput, setSpeakerUrlInput] = useState('');
  const [speakerIsOutdoors, setSpeakerIsOutdoors] = useState(false);
  speakerStateRef.current = speakerState;

  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [freeLookEnabled, setFreeLookEnabled] = useState(false);
  const [theaterExpanded, setTheaterExpanded] = useState(false);
  const [embedReloadKey, setEmbedReloadKey] = useState(0);
  const [activeDetail, setActiveDetail] = useState<MovieDetail | null>(null);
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

  const videoMutedRef = useRef(videoMuted);
  videoMutedRef.current = videoMuted;
  weatherRef.current = weather;
  const designRef = useRef(design);
  designRef.current = design;
  const selfBubbleRef = useRef(selfBubble);
  selfBubbleRef.current = selfBubble;
  const selfReactionRef = useRef(selfReaction);
  selfReactionRef.current = selfReaction;
  const selfSpeakingRef = useRef(selfSpeaking);
  selfSpeakingRef.current = selfSpeaking;
  const heldDrinkRef = useRef<WorldBarDrink | null>(heldDrink);
  heldDrinkRef.current = heldDrink;
  const selfPetIdRef = useRef<WorldPetId>(selfPetId);
  selfPetIdRef.current = selfPetId;
  const selfAuraIdRef = useRef<WorldAuraId>(selfAuraId);
  selfAuraIdRef.current = selfAuraId;
  const isTypingRef = useRef(false);
  isTypingRef.current = activeDrawer === 'chat' && chatInput.trim().length > 0;
  theaterExpandedRef.current = theaterExpanded;

  const activeEmbedUrl = useMemo(() => {
    const tv = design.tvState;
    if (tv.mode !== 'embed') return null;
    if (tv.tmdbId) {
      return buildFullMovieEmbedUrl(
        tv.tmdbId,
        tv.mediaType === 'series' ? 'series' : 'movie',
        tv.season ?? 1,
        tv.episode ?? 1
      );
    }
    return tv.url || null;
  }, [design.tvState]);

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
        const rawNext = updater(prev);
        const rev = broadcast ? ++designRevRef.current : (rawNext.tvState.rev ?? designRevRef.current);
        const stamp = Date.now();
        const next: ServerWorldDesign = {
          ...rawNext,
          tvState: {
            ...rawNext.tvState,
            rev,
            updatedAt: stamp,
          },
        };
        saveServerWorldDesign(server.id, next);
        controllerRef.current?.updateDesign(next);
        if (broadcast) {
          lastDesignStampRef.current = stamp;
          netRef.current?.sendDesign(next, stamp);
        }
        return next;
      });
    },
    [server.id]
  );

  // Destroy any active HLS instance cleanly
  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  }, []);

  const stopRelay = useCallback(() => {
    if (relayStopRef.current) {
      relayStopRef.current();
      relayStopRef.current = null;
    }
    relaySessionIdRef.current = '';
  }, []);

  const stopRemoteFrameReceiver = useCallback(() => {
    remoteStreamIdRef.current = '';
    remoteAudioNextTimeRef.current = 0;
    remoteFrameBusyRef.current = false;
    remoteFrameBusySinceRef.current = 0;
  }, []);

  const stopVideoPlayback = useCallback(() => {
    stopRelay();
    stopRemoteFrameReceiver();
    destroyHls();
    needsStartResetRef.current = false;
    remoteVideoUrlRef.current = '';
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
  }, [destroyHls, stopRelay, stopRemoteFrameReceiver]);

  const startBlobFrameRelay = useCallback(
    (video: HTMLVideoElement, relayId: string) => {
      stopRelay();
      relaySessionIdRef.current = relayId;

      const relayCanvas = document.createElement('canvas');
      relayCanvas.width = 480;
      relayCanvas.height = 270;
      const relayCtx = relayCanvas.getContext('2d');
      let stopped = false;
      let seq = 0;
      const pcmQueue: Int16Array[] = [];
      let audioCtx: AudioContext | null = null;
      let audioProc: ScriptProcessorNode | null = null;
      let audioSrc: MediaStreamAudioSourceNode | null = null;
      let audioMuteGain: GainNode | null = null;

      try {
        const capVideo = video as HTMLVideoElement & {
          captureStream?: () => MediaStream;
          mozCaptureStream?: () => MediaStream;
        };
        const stream = capVideo.captureStream?.() || capVideo.mozCaptureStream?.();
        if (stream && stream.getAudioTracks().length > 0) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            audioCtx = new AudioCtx({ sampleRate: 12000 });
            audioSrc = audioCtx.createMediaStreamSource(stream);
            audioProc = audioCtx.createScriptProcessor(2048, 1, 1);
            audioMuteGain = audioCtx.createGain();
            audioMuteGain.gain.value = 0;
            audioProc.onaudioprocess = (ev) => {
              if (stopped || video.paused) return;
              const input = ev.inputBuffer.getChannelData(0);
              const out = new Int16Array(input.length);
              for (let i = 0; i < input.length; i++) {
                const s = Math.max(-1, Math.min(1, input[i]));
                out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
              }
              if (pcmQueue.length < 6) {
                pcmQueue.push(out);
              }
            };
            audioSrc.connect(audioProc);
            audioProc.connect(audioMuteGain);
            audioMuteGain.connect(audioCtx.destination);
          }
        }
      } catch {
        // captureStream unavailable; video frames will still stream cleanly
      }

      const timer = window.setInterval(() => {
        if (stopped || relaySessionIdRef.current !== relayId || !relayCtx) return;
        const client = netRef.current;
        if (!client || video.readyState < 2) return;
        if (video.paused && seq > 0) return;

        try {
          relayCtx.drawImage(video, 0, 0, relayCanvas.width, relayCanvas.height);
          let imageDataUrl = relayCanvas.toDataURL('image/webp', 0.56);
          if (!imageDataUrl.startsWith('data:image/webp')) {
            imageDataUrl = relayCanvas.toDataURL('image/jpeg', 0.56);
          }

          let audioPcmB64: string | undefined;
          if (pcmQueue.length > 0) {
            let totalSamples = 0;
            for (const c of pcmQueue) totalSamples += c.length;
            const merged = new Int16Array(totalSamples);
            let offset = 0;
            for (const c of pcmQueue) {
              merged.set(c, offset);
              offset += c.length;
            }
            pcmQueue.length = 0;
            const bytes = new Uint8Array(merged.buffer);
            let bin = '';
            for (let i = 0; i < bytes.length; i += 0x8000) {
              bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
            }
            audioPcmB64 = btoa(bin);
          }

          client.sendTvFrame({
            streamId: relayId,
            imageDataUrl,
            audioPcmB64,
            audioSampleRate: audioCtx?.sampleRate ?? 12000,
            currentTimeSec: video.currentTime || 0,
            durationSec: Number.isFinite(video.duration) ? video.duration : 0,
            seq: ++seq,
          });
        } catch {
          // ignore tainted/transient frame read errors
        }
      }, 125);

      relayStopRef.current = () => {
        stopped = true;
        window.clearInterval(timer);
        pcmQueue.length = 0;
        try {
          audioProc?.disconnect();
          audioSrc?.disconnect();
          audioMuteGain?.disconnect();
          if (audioCtx && audioCtx.state !== 'closed') {
            void audioCtx.close().catch(() => undefined);
          }
        } catch {
          // ignore audio cleanup error
        }
      };
    },
    [stopRelay]
  );

  const ensureRemoteFrameCanvas = useCallback((title?: string, streamKey?: string) => {
    const isNewCanvas = !remoteFrameCanvasRef.current;
    const isNewStream = Boolean(streamKey && remoteStreamIdRef.current !== streamKey);
    if (!remoteFrameCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 480;
      c.height = 270;
      remoteFrameCanvasRef.current = c;
      remoteFrameCtxRef.current = c.getContext('2d');
    }
    const c = remoteFrameCanvasRef.current;
    const ctx = remoteFrameCtxRef.current;
    if (ctx && (isNewCanvas || isNewStream)) {
      ctx.fillStyle = '#0c0717';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#c4b5fd';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title || 'Receiving Shared Video...', c.width / 2, c.height / 2);
    }
    return c;
  }, []);

  const loadRemoteVideoOnWall = useCallback(
    async (tv: ServerWorldTvState, senderNowMs?: number) => {
      const video = videoRef.current;
      if (!video) return;

      // Case B: Sender is live-streaming a local file via WebSocket frames + PCM audio
      if (!tv.url && tv.isBlobStream) {
        // Never treat echoed updates for our own active local blob stream as a remote stream
        const isOwnLocalStream =
          Boolean(fileUrlRef.current) &&
          (tv.streamOwnerUid === selfMember.uid ||
            (!tv.streamOwnerUid && Boolean(relaySessionIdRef.current)));
        if (isOwnLocalStream) {
          return;
        }
        const incomingStreamId = tv.streamOwnerUid || 'stream';
        if (
          remoteStreamIdRef.current === incomingStreamId &&
          remoteFrameCanvasRef.current &&
          !relaySessionIdRef.current
        ) {
          setVideoPlaying(tv.isPlaying);
          return;
        }
        stopRelay();
        destroyHls();
        remoteVideoUrlRef.current = '';
        video.pause();
        video.removeAttribute('src');
        if (fileUrlRef.current) {
          URL.revokeObjectURL(fileUrlRef.current);
          fileUrlRef.current = null;
        }
        const canvas = ensureRemoteFrameCanvas(tv.title, incomingStreamId);
        remoteStreamIdRef.current = incomingStreamId;
        setTheaterExpanded(false);
        setVideoError(null);
        setVideoPlaying(tv.isPlaying);
        controllerRef.current?.attachCanvasSource(canvas, tv.title);
        controllerRef.current?.markCanvasSourceUpdated();
        return;
      }

      if (!tv.url) return;

      stopRelay();
      stopRemoteFrameReceiver();

      const clockSkewMs = senderNowMs ? Date.now() - senderNowMs : 0;
      const updatedMs = (tv.playbackUpdatedAtMs ?? tv.updatedAt ?? Date.now()) + clockSkewMs;
      const elapsedSec = tv.isPlaying ? Math.max(0, (Date.now() - updatedMs) / 1000) : 0;
      let targetTime = Math.max(0, (tv.playbackTimeSec ?? 0) + elapsedSec);

      // Already loaded this exact video URL -> sync play/pause and seek without reloading
      if (remoteVideoUrlRef.current === tv.url && (video.src || hlsRef.current)) {
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        if (dur > 0 && targetTime > dur) targetTime = targetTime % dur;
        if (Math.abs((video.currentTime || 0) - targetTime) > 1.25) {
          try {
            video.currentTime = targetTime;
            setVideoCurrentTime(targetTime);
          } catch {
            // ignore before seekable
          }
        }
        if (tv.isPlaying && video.paused) {
          try {
            await video.play();
          } catch {
            video.muted = true;
            setVideoMuted(true);
            await video.play().catch(() => undefined);
          }
        } else if (!tv.isPlaying && !video.paused) {
          video.pause();
        }
        setVideoPlaying(tv.isPlaying);
        controllerRef.current?.attachVideoElement(video, tv.title);
        return;
      }

      // Load new remote video stream onto the 3D screen
      destroyHls();
      if (fileUrlRef.current) {
        URL.revokeObjectURL(fileUrlRef.current);
        fileUrlRef.current = null;
      }
      setVideoError(null);
      setTheaterExpanded(false);
      needsStartResetRef.current = false;
      remoteVideoUrlRef.current = tv.url;
      video.pause();
      video.muted = videoMutedRef.current;
      video.loop = true;

      const looksLikeHls = /\.m3u8(\?|$)/i.test(tv.url) || tv.url.includes('mode=trailer_hls');
      try {
        if (looksLikeHls && Hls.isSupported()) {
          await new Promise<void>((resolve, reject) => {
            const hls = new Hls({
              enableWorker: true,
              maxBufferLength: 20,
              startPosition: targetTime,
              autoStartLoad: true,
            });
            hlsRef.current = hls;
            let settled = false;
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              if (!settled) {
                settled = true;
                resolve();
              }
            });
            hls.on(Hls.Events.ERROR, (_ev, data) => {
              if (data.fatal && !settled) {
                settled = true;
                hls.destroy();
                if (hlsRef.current === hls) hlsRef.current = null;
                reject(new Error('Remote stream failed'));
              }
            });
            hls.loadSource(tv.url);
            hls.attachMedia(video);
          });
        } else {
          video.src = tv.url;
        }

        if (remoteVideoUrlRef.current !== tv.url) return;

        if (targetTime > 0.4) {
          try {
            const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
            video.currentTime = dur > 0 ? targetTime % dur : targetTime;
          } catch {
            // will sync when playable
          }
        }

        if (tv.isPlaying) {
          try {
            await video.play();
          } catch {
            video.muted = true;
            setVideoMuted(true);
            await video.play();
            showNotice('Muted for autoplay — tap volume to unmute', '🔇');
          }
        }
        setVideoCurrentTime(video.currentTime || targetTime);
        if (Number.isFinite(video.duration) && video.duration > 0) {
          setVideoDuration(video.duration);
        }
        controllerRef.current?.attachVideoElement(video, tv.title);
        setVideoPlaying(tv.isPlaying);
        showNotice(`Cinema synced: ${tv.title}`, '🎬');
      } catch {
        if (remoteVideoUrlRef.current === tv.url) {
          remoteVideoUrlRef.current = '';
          setVideoError('Could not load shared video stream.');
          setVideoPlaying(false);
        }
      }
    },
    [destroyHls, ensureRemoteFrameCanvas, selfMember.uid, showNotice, stopRelay, stopRemoteFrameReceiver]
  );

  // Real cross-browser & cross-device multiplayer room sync (WebSocket hub + BroadcastChannel mirror)
  useEffect(() => {
    const syncPeerCount = () => {
      const arr = Array.from(remotePeersRef.current.values());
      setPeerCount(1 + arr.length);
      setRemotePeersSnapshot(arr);
      controllerRef.current?.syncRemotePeers(arr);
    };

    const client = new ServerWorldNetClient(
      server.id,
      {
        uid: selfMember.uid,
        displayName: selfMember.displayName,
        outfitColor: designRef.current.avatarOutfit,
        hairColor: designRef.current.avatarHair,
      },
      {
        onPeerState: (uid, peerState) => {
          const isNew = !remotePeersRef.current.has(uid);
          remotePeersRef.current.set(uid, peerState);
          syncPeerCount();
          if (isNew) {
            ambienceRef.current?.playSfx('doorbell');
            showNotice(`${peerState.displayName} joined the villa`, '🔔');
          }
        },
        onPeerLeave: (uid) => {
          if (remotePeersRef.current.delete(uid)) {
            syncPeerCount();
          }
        },
        onRequestState: () => {
          if (lastSelfStateRef.current) {
            client.sendPeerState(lastSelfStateRef.current);
          }
          const curDesign = designRef.current;
          if (lastDesignStampRef.current > 0 || curDesign.tvState.mode !== 'idle') {
            const tv = curDesign.tvState;
            const isLocalBlobViewer =
              tv.mode === 'video' &&
              !tv.url &&
              Boolean(tv.isBlobStream) &&
              tv.streamOwnerUid !== selfMember.uid;
            const liveTimeSec =
              tv.mode === 'video' && !isLocalBlobViewer && videoRef.current
                ? videoRef.current.currentTime || tv.playbackTimeSec || 0
                : tv.playbackTimeSec;
            client.sendDesign(
              {
                ...curDesign,
                tvState: {
                  ...tv,
                  playbackTimeSec: liveTimeSec,
                  playbackUpdatedAtMs: Date.now(),
                },
              },
              lastDesignStampRef.current || Date.now()
            );
          }
          const curSpeaker = speakerStateRef.current;
          if (curSpeaker && !curSpeaker.streamUrl.startsWith('blob:')) {
            client.sendSpeaker(curSpeaker);
          } else if (
            lastSpeakerStopRef.current &&
            Date.now() - lastSpeakerStampRef.current < 120000
          ) {
            client.sendSpeaker(lastSpeakerStopRef.current);
          }
          if (weatherRef.current !== 'clear') {
            client.sendWeather(weatherRef.current);
          }
        },
        onDesignUpdate: (incomingDesign, _senderUid, updatedAt, senderNowMs) => {
          const clockSkewMs = senderNowMs ? Date.now() - senderNowMs : 0;
          const adjustedStamp = Math.min(Date.now() + 2000, updatedAt + clockSkewMs);
          if (
            lastDesignStampRef.current > 0 &&
            adjustedStamp + 600 < lastDesignStampRef.current
          ) {
            return;
          }
          const currentTv = designRef.current.tvState;
          const incomingTv = incomingDesign.tvState;
          const isEchoOfOwnBlob =
            Boolean(fileUrlRef.current) &&
            incomingTv.mode === 'video' &&
            !incomingTv.url &&
            Boolean(incomingTv.isBlobStream) &&
            (incomingTv.streamOwnerUid === selfMember.uid ||
              (!incomingTv.streamOwnerUid && Boolean(relaySessionIdRef.current)));
          const effectiveDesign: ServerWorldDesign = isEchoOfOwnBlob
            ? {
                ...incomingDesign,
                tvState: {
                  ...currentTv,
                  playbackTimeSec:
                    videoRef.current?.currentTime || currentTv.playbackTimeSec || 0,
                },
              }
            : incomingDesign;
          lastDesignStampRef.current = adjustedStamp;
          designRevRef.current = Math.max(
            designRevRef.current,
            effectiveDesign.tvState?.rev ?? 0
          );
          setDesign(effectiveDesign);
          saveServerWorldDesign(server.id, effectiveDesign);
          controllerRef.current?.updateDesign(effectiveDesign);
          if (isEchoOfOwnBlob) {
            return;
          }
          if (effectiveDesign.tvState.mode === 'video') {
            void loadRemoteVideoOnWall(effectiveDesign.tvState, senderNowMs);
          } else {
            stopVideoPlayback();
          }
        },
        onTvFrame: (packet: ServerWorldTvFramePacket) => {
          const tv = designRef.current.tvState;
          if (
            tv.mode !== 'video' ||
            tv.url ||
            tv.streamOwnerUid === selfMember.uid
          ) {
            return;
          }

          if (typeof packet.currentTimeSec === 'number') {
            setVideoCurrentTime(packet.currentTimeSec);
          }
          if (typeof packet.durationSec === 'number' && packet.durationSec > 0) {
            setVideoDuration(packet.durationSec);
          }

          const nowMs = Date.now();
          if (remoteFrameBusyRef.current && nowMs - remoteFrameBusySinceRef.current > 2000) {
            remoteFrameBusyRef.current = false;
          }

          if (!remoteFrameBusyRef.current) {
            remoteFrameBusyRef.current = true;
            remoteFrameBusySinceRef.current = nowMs;
            const incomingKey = tv.streamOwnerUid || packet.uid;
            const canvas = ensureRemoteFrameCanvas(tv.title, incomingKey);
            if (remoteStreamIdRef.current !== incomingKey) {
              remoteStreamIdRef.current = incomingKey;
              controllerRef.current?.attachCanvasSource(canvas, tv.title);
            }
            const ctx = remoteFrameCtxRef.current;
            const img = new Image();
            img.onload = () => {
              remoteFrameBusyRef.current = false;
              remoteFrameImgRef.current = img;
              if (ctx && img.naturalWidth > 0 && img.naturalHeight > 0) {
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                controllerRef.current?.markCanvasSourceUpdated();
              }
            };
            img.onerror = () => {
              remoteFrameBusyRef.current = false;
            };
            img.src = packet.imageDataUrl;
          }

          if (packet.audioPcmB64 && !videoMutedRef.current) {
            try {
              const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext })
                  .webkitAudioContext;
              if (!AudioCtx) return;
              if (!remoteAudioCtxRef.current || remoteAudioCtxRef.current.state === 'closed') {
                remoteAudioCtxRef.current = new AudioCtx();
                remoteAudioNextTimeRef.current = 0;
              }
              const actx = remoteAudioCtxRef.current;
              if (actx.state === 'suspended') {
                void actx.resume().catch(() => undefined);
              }
              const bin = atob(packet.audioPcmB64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              const pcm = new Int16Array(bytes.buffer);
              if (pcm.length > 0) {
                const sampleRate = packet.audioSampleRate || 12000;
                const buf = actx.createBuffer(1, pcm.length, sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
                const src = actx.createBufferSource();
                src.buffer = buf;
                src.connect(actx.destination);
                const nowAudio = actx.currentTime;
                if (
                  remoteAudioNextTimeRef.current < nowAudio ||
                  remoteAudioNextTimeRef.current - nowAudio > 0.35
                ) {
                  remoteAudioNextTimeRef.current = nowAudio + 0.04;
                }
                src.start(remoteAudioNextTimeRef.current);
                remoteAudioNextTimeRef.current += buf.duration;
              }
            } catch {
              // ignore transient PCM decode/play errors
            }
          }
        },
        onSpeakerUpdate: (incoming) => {
          const cur = speakerStateRef.current;
          const skewMs = incoming.senderNowMs ? Date.now() - incoming.senderNowMs : 0;
          const incomingAdjUpdated = Math.min(Date.now() + 2000, incoming.updatedAt + skewMs);
          const isStopPacket = Boolean(incoming.stopped || !incoming.streamUrl);
          const minAllowedStamp =
            !isStopPacket && incoming.isPlaying && lastSpeakerStopRef.current
              ? lastSpeakerStampRef.current + 120
              : lastSpeakerStampRef.current - 50;
          if (lastSpeakerStampRef.current > 0 && incomingAdjUpdated < minAllowedStamp) {
            return;
          }

          lastSpeakerStampRef.current = Math.max(lastSpeakerStampRef.current, incomingAdjUpdated);
          speakerRevRef.current = Math.max(speakerRevRef.current, incoming.rev ?? 0);
          const eng = speakerEngineRef.current;

          if (isStopPacket) {
            speakerOpSeqRef.current++;
            const stopCopy: WorldSpeakerState = {
              ...incoming,
              isPlaying: false,
              stopped: true,
              streamUrl: '',
              updatedAt: incomingAdjUpdated,
            };
            lastSpeakerStopRef.current = stopCopy;
            speakerStateRef.current = null;
            setSpeakerState(null);
            eng?.stop();
            return;
          }

          lastSpeakerStopRef.current = null;
          const normalized: WorldSpeakerState = {
            ...incoming,
            updatedAt: incomingAdjUpdated,
          };
          speakerStateRef.current = normalized;
          setSpeakerState(normalized);
          if (!eng) return;

          if (!normalized.isPlaying) {
            speakerOpSeqRef.current++;
            eng.pause();
            return;
          }

          if (cur && cur.streamUrl === normalized.streamUrl && eng.isPlaying()) {
            return;
          }
          const opSeq = ++speakerOpSeqRef.current;
          const startedLocalMs = normalized.startedAtMs + skewMs;
          const elapsedSec = normalized.isLive
            ? 0
            : Math.max(0, (Date.now() - startedLocalMs) / 1000);
          void eng
            .playTrack(
              {
                id: normalized.trackId,
                title: normalized.title,
                artist: normalized.artist,
                streamUrl: normalized.streamUrl,
                artworkUrl: normalized.artworkUrl,
                isLive: normalized.isLive,
              },
              elapsedSec
            )
            .then((ok) => {
              if (!ok || opSeq !== speakerOpSeqRef.current) {
                if (opSeq !== speakerOpSeqRef.current) eng.stop();
                return;
              }
              showNotice(`Speaker: ${normalized.title}`, '🔊');
            });
        },
        onPartyEvent: (ev: WorldPartyEvent) => {
          if (ev.kind === 'confetti') {
            controllerRef.current?.triggerConfetti(ev.x, ev.z);
            ambienceRef.current?.playSfx('confetti');
            showNotice(`${ev.senderName} popped confetti!`, '🎉');
          } else if (ev.kind === 'fireworks') {
            controllerRef.current?.triggerFireworks();
            ambienceRef.current?.playSfx('firework');
            showNotice(`${ev.senderName} launched fireworks!`, '🎆');
          } else if (ev.kind === 'lanterns') {
            controllerRef.current?.triggerLanterns();
            showNotice(`${ev.senderName} released sky lanterns!`, '🏮');
          } else if (ev.kind === 'summon' && ev.x != null && ev.z != null) {
            setSummonInvite({ senderName: ev.senderName, x: ev.x, z: ev.z });
            ambienceRef.current?.playSfx('doorbell');
            showNotice(`${ev.senderName} summoned everyone!`, '📣');
          }
        },
        onWeatherUpdate: (incomingWeather) => {
          setWeather(incomingWeather);
          controllerRef.current?.setWeather(incomingWeather);
          const label = WORLD_WEATHER_OPTIONS.find((w) => w.id === incomingWeather)?.label ?? incomingWeather;
          showNotice(`Weather: ${label}`, WORLD_WEATHER_OPTIONS.find((w) => w.id === incomingWeather)?.emoji ?? '🌤️');
        },
        onGuestbookNote: (note) => {
          setGuestbookNotes((prev) => {
            if (prev.some((n) => n.id === note.id)) return prev;
            const next = [note, ...prev].slice(0, 30);
            saveGuestbook(server.id, next);
            return next;
          });
        },
        onChatMessage: (msg) => {
          setChatLog((prev) =>
            prev.some((m) => m.id === msg.id)
              ? prev
              : [...prev.slice(-24), { id: msg.id, name: msg.name, text: msg.text }]
          );
        },
      }
    );
    netRef.current = client;
    client.connect();

    // Keep broadcasting last known self state even when this tab is hidden
    // (browsers pause requestAnimationFrame in background tabs).
    const keepaliveTimer = window.setInterval(() => {
      if (lastSelfStateRef.current) {
        client.sendPeerState(lastSelfStateRef.current);
      }
    }, 4000);

    // Immediately re-announce & sync whenever returning to this tab/window
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      if (lastSelfStateRef.current) {
        client.sendPeerState(lastSelfStateRef.current);
      }
      client.requestSync();
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    // Only prune peers that are no longer tracked in live WebSocket presence
    // AND have been completely silent for over 3 minutes (avoids vanishing on background tabs).
    const pruneTimer = window.setInterval(() => {
      const now = Date.now();
      let changed = false;
      remotePeersRef.current.forEach((p, uid) => {
        if (client.isPeerPresent(uid)) return;
        const maxIdleMs = client.isConnected() ? 180000 : 300000;
        if (now - p.updatedAtMs > maxIdleMs) {
          remotePeersRef.current.delete(uid);
          changed = true;
        }
      });
      if (changed) syncPeerCount();
    }, 5000);

    return () => {
      window.clearInterval(keepaliveTimer);
      window.clearInterval(pruneTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      client.disconnect();
      netRef.current = null;
      remotePeersRef.current.clear();
    };
  }, [server.id, selfMember.uid, selfMember.displayName]);

  // Fetch series metadata when restoring or receiving an embedded series remotely
  useEffect(() => {
    const tv = design.tvState;
    if (tv.mode !== 'embed' || tv.mediaType !== 'series' || !tv.mediaId) return;
    if (activeDetail?.id === tv.mediaId) return;
    let cancelled = false;
    fetchMovieDetail('series', tv.mediaId)
      .then((detail) => {
        if (!cancelled) setActiveDetail(detail);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [design.tvState.mode, design.tvState.mediaType, design.tvState.mediaId, activeDetail?.id]);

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
        onOpenSpeaker: () => {
          setActiveDrawer('speaker');
        },
        onOpenBar: () => {
          setActiveDrawer('bar');
        },
        onOpenLocker: () => {
          setActiveDrawer('locker');
        },
        onListenerMove: (pose) => {
          speakerEngineRef.current?.updateListener(pose);
          setSpeakerIsOutdoors((prev) => (prev === pose.isOutdoors ? prev : pose.isOutdoors));
        },
        onCycleMood: (next) => {
          commitDesign((d) => ({ ...d, lightingMood: next }));
          showNotice(`Lighting: ${next}`, '💡');
        },
        onSfx: (kind) => ambienceRef.current?.playSfx(kind),
        onInteractNotice: (text, emoji) => showNotice(text, emoji),
        onScreenQuad: (quad) => {
          const el = embedWrapRef.current;
          if (!el || theaterExpandedRef.current) return;
          if (!quad.visible) {
            el.style.visibility = 'hidden';
            return;
          }
          const mat = computeScreenMatrix3d(quad, EMBED_BASE_W, EMBED_BASE_H);
          if (!mat) {
            el.style.visibility = 'hidden';
            return;
          }
          el.style.visibility = 'visible';
          el.style.transform = mat;
        },
        onSelfMove: (state: ServerWorldSelfState) => {
          const drink = heldDrinkRef.current;
          const now = Date.now();
          selfPosRef.current = { x: state.x, z: state.z };
          if (now - lastMinimapTickRef.current >= 220) {
            lastMinimapTickRef.current = now;
            setSelfPos({ x: state.x, z: state.z });
          }
          const packet: Omit<WorldRemotePeerState, 'updatedAtMs'> = {
            ...state,
            characterId: designRef.current.characterId,
            outfitColor: designRef.current.avatarOutfit,
            hairColor: designRef.current.avatarHair,
            heldDrinkEmoji: state.heldDrinkEmoji ?? drink?.emoji,
            heldDrinkColor: state.heldDrinkColor ?? drink?.color,
            drinkEffect: state.drinkEffect ?? drink?.effect ?? 'none',
            isDancing: Boolean(state.isDancing),
            isSipping: Boolean(state.isSipping),
            isSpeaking: selfSpeakingRef.current,
            petId: selfPetIdRef.current,
            auraId: selfAuraIdRef.current,
            isTyping: isTypingRef.current,
            isSwimming: Boolean(state.isSwimming),
            bubbleText: selfBubbleRef.current,
            bubbleAtMs: selfBubbleRef.current ? now : 0,
            reactionEmoji: selfReactionRef.current,
            reactionAtMs: selfReactionRef.current ? now : 0,
          };
          lastSelfStateRef.current = packet;
          const sig = `${Math.round(state.x * 50)}:${Math.round((state.y ?? 0) * 50)}:${Math.round(
            state.z * 50
          )}:${Math.round(state.rotY * 20)}:${Math.round((state.jumpY ?? 0) * 50)}:${
            state.isSitting ? 1 : 0
          }:${state.isMoving ? 1 : 0}:${packet.isSpeaking ? 1 : 0}:${
            packet.isDancing ? 1 : 0
          }:${packet.isSipping ? 1 : 0}:${state.isWaving ? 1 : 0}:${state.isCheers ? 1 : 0}:${
            packet.isTyping ? 1 : 0
          }:${packet.isSwimming ? 1 : 0}:${packet.petId ?? ''}:${packet.auraId ?? ''}:${
            packet.characterId ?? ''
          }:${packet.outfitColor ?? ''}:${packet.hairColor ?? ''}:${
            packet.heldDrinkEmoji ?? ''
          }:${packet.drinkEffect ?? ''}:${packet.bubbleText ?? ''}:${
            packet.reactionEmoji ?? ''
          }`;
          if (sig !== lastNetSigRef.current || now - lastNetSendAtRef.current >= 1800) {
            lastNetSigRef.current = sig;
            lastNetSendAtRef.current = now;
            netRef.current?.sendPeerState(packet);
          }
        },
      }
    );
    controllerRef.current = controller;
    controller.setEmbedScreenActive(Boolean(activeEmbedUrl) && !theaterExpanded);

    const ro = new ResizeObserver(() => controller.resize());
    ro.observe(mount);

    return () => {
      ro.disconnect();
      stopRelay();
      stopRemoteFrameReceiver();
      destroyHls();
      if (seekSyncTimerRef.current) {
        window.clearTimeout(seekSyncTimerRef.current);
        seekSyncTimerRef.current = null;
      }
      if (remoteAudioCtxRef.current && remoteAudioCtxRef.current.state !== 'closed') {
        void remoteAudioCtxRef.current.close().catch(() => undefined);
        remoteAudioCtxRef.current = null;
      }
      controller.dispose();
      controllerRef.current = null;
      if (fileUrlRef.current) {
        URL.revokeObjectURL(fileUrlRef.current);
        fileUrlRef.current = null;
      }
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (npcBubbleTimerRef.current) window.clearTimeout(npcBubbleTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server.name, selfMember.uid, selfMember.displayName]);

  useEffect(() => {
    controllerRef.current?.setEmbedScreenActive(Boolean(activeEmbedUrl) && !theaterExpanded);
  }, [activeEmbedUrl, theaterExpanded]);

  useEffect(() => {
    controllerRef.current?.setSelfSpeaking(selfSpeaking);
  }, [selfSpeaking]);

  // Mount true Web Audio HRTF 3D Spatial Speaker engine + bass pulse driver
  useEffect(() => {
    const engine = new VillaSpatialSpeaker(({ isPlaying, error }) => {
      if (error) setSpeakerError(error);
      setSpeakerState((prev) => (prev ? { ...prev, isPlaying } : prev));
    });
    engine.setVolume(speakerVolume);
    engine.setMuted(speakerMuted);
    engine.setSpatialEnabled(speaker3DEnabled);
    speakerEngineRef.current = engine;

    const pulseTimer = window.setInterval(() => {
      const playing = engine.isPlaying();
      const energy = engine.getEnergyLevel(0.06);
      controllerRef.current?.setSpeakerLevel(energy, playing);
    }, 60);

    return () => {
      window.clearInterval(pulseTimer);
      engine.dispose();
      speakerEngineRef.current = null;
      if (speakerUrlRef.current) {
        URL.revokeObjectURL(speakerUrlRef.current);
        speakerUrlRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    speakerEngineRef.current?.setVolume(speakerVolume);
  }, [speakerVolume]);

  useEffect(() => {
    speakerEngineRef.current?.setMuted(speakerMuted);
  }, [speakerMuted]);

  // Mount Villa Ambience & SFX synthesizer
  useEffect(() => {
    const amb = new VillaAmbienceEngine();
    ambienceRef.current = amb;
    return () => {
      amb.dispose();
      ambienceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const amb = ambienceRef.current;
    if (!amb) return;
    (Object.keys(ambientSounds) as AmbientSoundId[]).forEach((id) => {
      amb.setAmbient(id, ambientSounds[id], id === 'crickets' ? 0.28 : 0.34);
    });
  }, [ambientSounds]);

  useEffect(() => {
    speakerEngineRef.current?.setSpatialEnabled(speaker3DEnabled);
  }, [speaker3DEnabled]);

  // Fetch Audius full tracks when Villa Speaker drawer opens
  useEffect(() => {
    if (activeDrawer !== 'speaker' || speakerTab !== 'discover') return;
    let cancelled = false;
    const timer = window.setTimeout(
      async () => {
        setSpeakerLoading(true);
        setSpeakerError(null);
        try {
          const list = await fetchMusicCatalog({
            mode: speakerQuery.trim() ? 'search' : 'trending',
            query: speakerQuery.trim() || undefined,
            limit: 18,
            fullOnly: true,
          });
          if (!cancelled) setSpeakerTracks(list);
        } catch {
          if (!cancelled) setSpeakerError('Could not load tracks right now. Try Live Radio!');
        } finally {
          if (!cancelled) setSpeakerLoading(false);
        }
      },
      speakerQuery.trim() ? 320 : 0
    );
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeDrawer, speakerTab, speakerQuery]);

  const handlePlaySpeakerTrack = useCallback(
    async (track: {
      id: string;
      title: string;
      artist: string;
      streamUrl: string;
      artworkUrl?: string;
      isLive?: boolean;
      broadcast?: boolean;
    }) => {
      setSpeakerError(null);
      const engine = speakerEngineRef.current;
      if (!engine) return;
      const opSeq = ++speakerOpSeqRef.current;
      const ok = await engine.playTrack(track, 0);
      if (!ok || opSeq !== speakerOpSeqRef.current) {
        if (opSeq !== speakerOpSeqRef.current) engine.stop();
        return;
      }
      const now = Math.max(lastSpeakerStampRef.current + 1, Date.now());
      lastSpeakerStampRef.current = now;
      lastSpeakerStopRef.current = null;
      const next: WorldSpeakerState = {
        isPlaying: true,
        stopped: false,
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        streamUrl: track.streamUrl,
        artworkUrl: track.artworkUrl,
        isLive: track.isLive,
        startedAtMs: now,
        updatedAt: now,
        rev: ++speakerRevRef.current,
      };
      speakerStateRef.current = next;
      setSpeakerState(next);
      if (track.broadcast !== false) {
        netRef.current?.sendSpeaker(next);
      }
      showNotice(`Playing in 3D: ${track.title}`, '🔊');
    },
    [showNotice]
  );

  const handleToggleSpeakerPlayPause = useCallback(() => {
    const engine = speakerEngineRef.current;
    const cur = speakerStateRef.current;
    if (!engine || !cur) return;
    speakerOpSeqRef.current++;
    const nowPlaying = engine.togglePlayPause();
    const now = Math.max(lastSpeakerStampRef.current + 1, Date.now());
    lastSpeakerStampRef.current = now;
    lastSpeakerStopRef.current = null;
    const next: WorldSpeakerState = {
      ...cur,
      isPlaying: nowPlaying,
      stopped: false,
      startedAtMs: nowPlaying
        ? now - Math.round((engine.getCurrentTime() || 0) * 1000)
        : cur.startedAtMs,
      updatedAt: now,
      rev: ++speakerRevRef.current,
    };
    speakerStateRef.current = next;
    setSpeakerState(next);
    if (!cur.streamUrl.startsWith('blob:')) {
      netRef.current?.sendSpeaker(next);
    }
  }, []);

  const handleStopSpeaker = useCallback(() => {
    speakerOpSeqRef.current++;
    speakerEngineRef.current?.stop();
    const cur = speakerStateRef.current;
    const now = Math.max(lastSpeakerStampRef.current + 1, Date.now());
    lastSpeakerStampRef.current = now;
    const stopPacket: WorldSpeakerState = {
      isPlaying: false,
      stopped: true,
      trackId: cur?.trackId ?? '',
      title: cur?.title ?? '',
      artist: cur?.artist ?? '',
      streamUrl: '',
      startedAtMs: 0,
      updatedAt: now,
      rev: ++speakerRevRef.current,
    };
    lastSpeakerStopRef.current = stopPacket;
    speakerStateRef.current = null;
    setSpeakerState(null);
    netRef.current?.sendSpeaker(stopPacket);
    showNotice('Speaker stopped', '🔇');
  }, [showNotice]);

  const handleSpeakerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (speakerUrlRef.current) URL.revokeObjectURL(speakerUrlRef.current);
    const localBlobUrl = URL.createObjectURL(file);
    speakerUrlRef.current = localBlobUrl;
    const trackId = `local_${Date.now()}`;
    const trackTitle = file.name.replace(/\.[^.]+$/, '');
    void handlePlaySpeakerTrack({
      id: trackId,
      title: trackTitle,
      artist: `${selfMember.displayName}'s Audio`,
      streamUrl: localBlobUrl,
      isLive: false,
      broadcast: false,
    }).then(async () => {
      let sharedUrl = '';
      try {
        sharedUrl = await uploadWorldMediaToR2(file);
      } catch {
        if (file.size <= 450 * 1024) {
          sharedUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
        }
      }
      if (!sharedUrl || speakerStateRef.current?.trackId !== trackId) return;
      const now = Math.max(lastSpeakerStampRef.current + 1, Date.now());
      lastSpeakerStampRef.current = now;
      lastSpeakerStopRef.current = null;
      const elapsedMs = Math.round((speakerEngineRef.current?.getCurrentTime() || 0) * 1000);
      const synced: WorldSpeakerState = {
        ...(speakerStateRef.current ?? {
          isPlaying: true,
          trackId,
          title: trackTitle,
          artist: `${selfMember.displayName}'s Audio`,
          isLive: false,
        }),
        stopped: false,
        streamUrl: sharedUrl,
        startedAtMs: now - elapsedMs,
        updatedAt: now,
        rev: ++speakerRevRef.current,
      };
      speakerStateRef.current = synced;
      setSpeakerState(synced);
      netRef.current?.sendSpeaker(synced);
      showNotice(`Synced audio to everyone: ${trackTitle}`, '🔊');
    });
    e.target.value = '';
  };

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

  useEffect(() => {
    controllerRef.current?.setInputEnabled(!isPip);
    if (isPip && freeLookEnabled) {
      setFreeLookEnabled(false);
      controllerRef.current?.setFreeLookEnabled(false);
    }
    const raf1 = window.requestAnimationFrame(() => controllerRef.current?.resize());
    const t = window.setTimeout(() => controllerRef.current?.resize(), 180);
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(t);
    };
  }, [isPip, viewMode, freeLookEnabled]);

  // Keyboard shortcuts using e.code so Persian keyboard layout works too
  useEffect(() => {
    if (isPip) return;
    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const tag = active?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || active?.isContentEditable) return;
      if (e.key === 'Escape') {
        if (freeLookEnabled) {
          setFreeLookEnabled(false);
          controllerRef.current?.setFreeLookEnabled(false);
        } else if (activeDrawer !== 'none') {
          setActiveDrawer('none');
        } else if (onChangeViewMode) {
          onChangeViewMode(viewMode === 'fullscreen' ? 'embedded' : 'pip');
        } else {
          onClose();
        }
      } else if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
      } else if (e.code === 'KeyV') {
        toggleFreeLook();
      } else if (e.code === 'KeyP') {
        setCameraMode((prev) => {
          const next: WorldCameraMode = prev === 'first' ? 'third' : 'first';
          controllerRef.current?.setCameraMode(next);
          showNotice(next === 'first' ? 'First-Person Camera (P)' : 'Third-Person Camera (P)', '📷');
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, freeLookEnabled, isPip, viewMode, onChangeViewMode, onClose, toggleFreeLook, showNotice]);

  const handleBackAction = () => {
    if (onChangeViewMode) {
      onChangeViewMode(viewMode === 'fullscreen' ? 'embedded' : 'pip');
    } else {
      onClose();
    }
  };

  const handleToggleFullscreen = () => {
    if (onChangeViewMode) {
      onChangeViewMode(viewMode === 'fullscreen' ? 'embedded' : 'fullscreen');
      return;
    }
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

  const handleSeekVideo = useCallback(
    (nextSeconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : videoDuration;
      const clamped = Math.max(0, dur > 0 ? Math.min(dur, nextSeconds) : nextSeconds);
      video.currentTime = clamped;
      setVideoCurrentTime(clamped);
      if (seekSyncTimerRef.current) window.clearTimeout(seekSyncTimerRef.current);
      seekSyncTimerRef.current = window.setTimeout(() => {
        seekSyncTimerRef.current = null;
        if (designRef.current.tvState.mode !== 'video') return;
        const v = videoRef.current;
        const t = v ? v.currentTime || clamped : clamped;
        const playing = v ? !v.paused : true;
        commitDesign((d) => ({
          ...d,
          tvState: {
            ...d.tvState,
            isPlaying: playing,
            playbackTimeSec: t,
            playbackUpdatedAtMs: Date.now(),
          },
        }));
      }, 180);
    },
    [commitDesign, videoDuration]
  );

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
      if (designRef.current.tvState.mode === 'video') {
        commitDesign((d) => ({
          ...d,
          tvState: {
            ...d.tvState,
            isPlaying: true,
            playbackTimeSec: v.currentTime || 0,
            playbackUpdatedAtMs: Date.now(),
          },
        }));
      }
    } else {
      v.pause();
      setVideoPlaying(false);
      if (designRef.current.tvState.mode === 'video') {
        commitDesign((d) => ({
          ...d,
          tvState: {
            ...d.tvState,
            isPlaying: false,
            playbackTimeSec: v.currentTime || 0,
            playbackUpdatedAtMs: Date.now(),
          },
        }));
      }
    }
  }, [commitDesign]);

  const playStreamOnWall = useCallback(
    async (
      src: string,
      title: string,
      opts?: { isBlob?: boolean; isHls?: boolean; localFile?: File }
    ) => {
      const video = videoRef.current;
      if (!video) return;
      setVideoError(null);
      setVideoCurrentTime(0);
      setVideoDuration(0);
      setTheaterExpanded(false);
      needsStartResetRef.current = true;
      stopRelay();
      stopRemoteFrameReceiver();
      destroyHls();
      remoteVideoUrlRef.current = '';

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
        try {
          await video.play();
        } catch (firstPlayErr) {
          const isLocalMkv =
            Boolean(opts?.isBlob) &&
            Boolean(opts?.localFile) &&
            /\.mkv$/i.test(opts?.localFile?.name || title);
          if (isLocalMkv && opts?.localFile) {
            const fallbackUrl = URL.createObjectURL(
              new Blob([opts.localFile], { type: 'video/webm' })
            );
            if (fileUrlRef.current && fileUrlRef.current !== fallbackUrl) {
              URL.revokeObjectURL(fileUrlRef.current);
            }
            fileUrlRef.current = fallbackUrl;
            video.src = fallbackUrl;
            await video.play();
          } else {
            throw firstPlayErr;
          }
        }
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

        const relayId = opts?.isBlob
          ? `stream_${selfMember.uid}_${Date.now().toString(36)}`
          : '';
        if (opts?.isBlob) {
          startBlobFrameRelay(video, relayId);
        }

        commitDesign((d) => ({
          ...d,
          lightingMood: 'cinema',
          tvState: {
            ...d.tvState,
            mode: 'video',
            title,
            url: opts?.isBlob ? '' : src,
            isBlobStream: Boolean(opts?.isBlob),
            streamOwnerUid: opts?.isBlob ? selfMember.uid : undefined,
            playbackTimeSec: 0,
            playbackUpdatedAtMs: Date.now(),
            tmdbId: undefined,
            mediaId: undefined,
            isPlaying: true,
          },
        }));
        showNotice(`Now playing from 0:00: ${title}`, '🎬');

        if (opts?.isBlob && opts.localFile) {
          uploadWorldMediaToR2(opts.localFile)
            .then((r2Url) => {
              if (!r2Url || relaySessionIdRef.current !== relayId) return;
              stopRelay();
              remoteVideoUrlRef.current = r2Url;
              commitDesign((d) => ({
                ...d,
                tvState: {
                  ...d.tvState,
                  mode: 'video',
                  title,
                  url: r2Url,
                  isBlobStream: false,
                  streamOwnerUid: undefined,
                  playbackTimeSec: video.currentTime || 0,
                  playbackUpdatedAtMs: Date.now(),
                  isPlaying: !video.paused,
                },
              }));
              showNotice(`HD video synced for everyone: ${title}`, '✨');
            })
            .catch(() => {
              // Keep live WebSocket frame+audio relay running seamlessly if R2 is unavailable
            });
        }
      } catch {
        needsStartResetRef.current = false;
        setVideoError(
          'Could not play that video. Make sure the file/link uses browser-supported codecs (H.264/VP9/AV1 + AAC/Opus) and allows playback.'
        );
        controllerRef.current?.attachVideoElement(null);
        setVideoPlaying(false);
      }
    },
    [
      commitDesign,
      destroyHls,
      selfMember.uid,
      showNotice,
      startBlobFrameRelay,
      stopRelay,
      stopRemoteFrameReceiver,
      videoMuted,
    ]
  );

  const handleSelectMovie = async (item: MovieSummary) => {
    setLoadingMovieId(item.id);
    setVideoError(null);
    const tmdbId = extractTmdbId(item.id);

    // Primary path: play the FULL movie or series using the exact same player as the Movies section!
    if (tmdbId) {
      stopVideoPlayback();
      const mediaType: 'movie' | 'series' = item.type === 'series' ? 'series' : 'movie';
      const embedUrl = buildFullMovieEmbedUrl(tmdbId, mediaType, 1, 1);
      setTheaterExpanded(false);
      setActiveDetail(null);
      setEmbedReloadKey((k) => k + 1);
      controllerRef.current?.focusCameraPreset('cinema');
      commitDesign((d) => ({
        ...d,
        lightingMood: 'cinema',
        tvState: {
          ...d.tvState,
          mode: 'embed',
          title: item.title,
          url: embedUrl,
          mediaId: item.id,
          tmdbId,
          mediaType,
          season: 1,
          episode: 1,
          isPlaying: true,
        },
      }));
      setActiveDrawer('none');
      showNotice(
        mediaType === 'series'
          ? `Full series on screen: ${item.title} S1E1`
          : `Full movie on screen: ${item.title}`,
        '🎬'
      );
      setLoadingMovieId(null);

      // Load full details in the background for series episode picking & optional trailer switch
      fetchMovieDetail(item.type, item.id)
        .then((detail) => setActiveDetail(detail))
        .catch(() => undefined);
      return;
    }

    // Fallback: HLS trailer on 3D canvas if item has no TMDB ID
    try {
      const detail = await fetchMovieDetail(item.type, item.id);
      setActiveDetail(detail);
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

  const handleSelectSeasonEpisode = (nextSeason: number, nextEpisode: number) => {
    const tv = design.tvState;
    if (!tv.tmdbId) return;
    const url = buildFullMovieEmbedUrl(tv.tmdbId, 'series', nextSeason, nextEpisode);
    setEmbedReloadKey((k) => k + 1);
    commitDesign((d) => ({
      ...d,
      tvState: {
        ...d.tvState,
        mode: 'embed',
        url,
        season: nextSeason,
        episode: nextEpisode,
        isPlaying: true,
      },
    }));
    showNotice(`${tv.title} · S${nextSeason} E${nextEpisode}`, '📺');
  };

  const handleSwitchToTrailer = async () => {
    const tv = design.tvState;
    if (!tv.mediaId) return;
    try {
      const detail =
        activeDetail && activeDetail.id === tv.mediaId
          ? activeDetail
          : await fetchMovieDetail(tv.mediaType === 'series' ? 'series' : 'movie', tv.mediaId);
      setActiveDetail(detail);
      const vid = detail.trailers?.[0]?.id;
      if (!vid) {
        showNotice('No trailer available for this title', '⚠️');
        return;
      }
      setTheaterExpanded(false);
      await playStreamOnWall(getTrailerHlsUrl(vid), tv.title, { isHls: true });
    } catch {
      showNotice('Could not load trailer stream', '⚠️');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    const lowerName = rawFile.name.toLowerCase();
    let preparedFile = rawFile;
    if (!rawFile.type || rawFile.type === 'application/octet-stream') {
      const inferredMime = lowerName.endsWith('.mkv')
        ? 'video/x-matroska'
        : lowerName.endsWith('.webm')
          ? 'video/webm'
          : lowerName.endsWith('.mp4') || lowerName.endsWith('.m4v')
            ? 'video/mp4'
            : lowerName.endsWith('.mov')
              ? 'video/quicktime'
              : '';
      if (inferredMime) {
        preparedFile = new File([rawFile], rawFile.name, {
          type: inferredMime,
          lastModified: rawFile.lastModified,
        });
      }
    }
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const url = URL.createObjectURL(preparedFile);
    fileUrlRef.current = url;
    void playStreamOnWall(url, preparedFile.name, { isBlob: true, localFile: preparedFile });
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
    netRef.current?.sendChat({
      id,
      uid: selfMember.uid,
      name: selfMember.displayName,
      text: trimmed,
      ts: Date.now(),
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

  const sayAsMarco = useCallback((line: string) => {
    setMarcoLine(line);
    controllerRef.current?.setNpcBubble(line);
    if (npcBubbleTimerRef.current) window.clearTimeout(npcBubbleTimerRef.current);
    npcBubbleTimerRef.current = window.setTimeout(() => {
      controllerRef.current?.setNpcBubble(undefined);
    }, 6500);
  }, []);

  const handleSelectCharacter = useCallback(
    (characterId: string) => {
      const char = getWorldCharacter(characterId);
      commitDesign((d) => ({
        ...d,
        characterId: char.id,
        avatarOutfit: char.outfitHex,
        avatarHair: char.hairHex,
      }));
      controllerRef.current?.setSelfCharacter(char.id);
      showNotice(`Equipped ${char.name} — ${char.tagline}`, char.emoji);
    },
    [commitDesign, showNotice]
  );

  const handleBuyDrink = useCallback(
    (drink: WorldBarDrink) => {
      if (barCoins < drink.price) {
        sayAsMarco('Short on coins! Hit +100 Refill — first rounds are on me.');
        showNotice(`Need ${drink.price} coins for ${drink.name}`, '🪙');
        return;
      }
      setBarCoins((prev) => {
        const next = Math.max(0, prev - drink.price);
        saveBarCoins(next);
        return next;
      });
      setHeldDrink(drink);
      controllerRef.current?.setSelfDrink({
        emoji: drink.emoji,
        color: drink.color,
        effect: drink.effect,
      });
      sayAsMarco(drink.marcoLine);
      triggerReaction(drink.emoji);
      setSelfBubble(drink.toastText);
      controllerRef.current?.setSelfBubble(drink.toastText);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => {
        setSelfBubble(undefined);
        controllerRef.current?.setSelfBubble(undefined);
      }, 4500);
      showNotice(`${drink.name} served! ${drink.effectLabel}`, drink.emoji);
    },
    [barCoins, sayAsMarco, showNotice]
  );

  const handleRefillCoins = useCallback(() => {
    setBarCoins((prev) => {
      const next = prev + 100;
      saveBarCoins(next);
      return next;
    });
    ambienceRef.current?.playSfx('coin');
    sayAsMarco('Fresh stack of +100 villa coins! Enjoy the night.');
    showNotice('+100 villa coins added!', '🪙');
  }, [sayAsMarco, showNotice]);

  const handleFinishDrink = useCallback(() => {
    setHeldDrink(null);
    controllerRef.current?.setSelfDrink(null);
    showNotice('Finished your drink!', '✨');
  }, [showNotice]);

  const handleClaimDailyChest = useCallback(() => {
    if (dailyClaimed) return;
    try {
      window.localStorage.setItem(DAILY_CHEST_KEY, getTodayKey());
    } catch {
      // ignore
    }
    setDailyClaimed(true);
    setBarCoins((prev) => {
      const next = prev + 150;
      saveBarCoins(next);
      return next;
    });
    ambienceRef.current?.playSfx('coin');
    controllerRef.current?.triggerConfetti();
    sayAsMarco('Daily Villa Chest opened! +150 coins for you!');
    showNotice('Daily Chest: +150 coins!', '🎁');
  }, [dailyClaimed, sayAsMarco, showNotice]);

  const handleTipMarco = useCallback(() => {
    if (barCoins < 10) {
      showNotice('Need 10 coins to tip Marco', '🪙');
      return;
    }
    setBarCoins((prev) => {
      const next = Math.max(0, prev - 10);
      saveBarCoins(next);
      return next;
    });
    ambienceRef.current?.playSfx('confetti');
    controllerRef.current?.triggerConfetti(10.2, -10.2);
    netRef.current?.sendPartyEvent({ kind: 'confetti', senderName: selfMember.displayName, x: 10.2, z: -10.2, ts: Date.now() });
    sayAsMarco('Whoa, thanks for the tip legend! Round of sparkle for the hall!');
    showNotice('Tipped Marco 10 coins!', '💖');
  }, [barCoins, sayAsMarco, selfMember.displayName, showNotice]);

  const handleFreeWater = useCallback(() => {
    setHeldDrink(null);
    controllerRef.current?.setSelfDrink(null);
    ambienceRef.current?.playSfx('cheers');
    sayAsMarco('Ice-cold sparkling water — fresh head guaranteed!');
    showNotice('Hydrated! Effects cleared.', '💧');
  }, [sayAsMarco, showNotice]);

  const handleToggleMixerIngredient = useCallback((id: string) => {
    setMixerPicks((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }, []);

  const handleServeCustomMix = useCallback(() => {
    if (mixerPicks.length === 0) return;
    const chosen = mixerPicks
      .map((id) => MIXER_INGREDIENTS.find((m) => m.id === id))
      .filter((x): x is (typeof MIXER_INGREDIENTS)[number] => Boolean(x));
    const lead = chosen[0];
    const customDrink: WorldBarDrink = {
      id: `custom_${Date.now()}`,
      name: `${chosen.map((c) => c.name.split(' ')[0]).join(' ')} Mix`,
      emoji: lead.emoji,
      color: lead.color,
      price: 20,
      description: 'Your custom handcrafted cocktail!',
      effect: chosen.find((c) => c.effect !== 'none')?.effect ?? 'sparkle',
      effectLabel: 'Custom Mix',
      marcoLine: 'Ooh, wild custom recipe! Shaken to perfection!',
      toastText: `Custom ${chosen.map((c) => c.emoji).join('')} mix!`,
    };
    setMixerPicks([]);
    handleBuyDrink(customDrink);
  }, [handleBuyDrink, mixerPicks]);

  const handleSelectPet = useCallback((petId: WorldPetId) => {
    setSelfPetId(petId);
    controllerRef.current?.setSelfPet(petId);
    const meta = WORLD_PETS.find((p) => p.id === petId);
    showNotice(petId === 'none' ? 'Pet dismissed' : `${meta?.name} is following you!`, meta?.emoji);
  }, [showNotice]);

  const handleSelectAura = useCallback((auraId: WorldAuraId) => {
    setSelfAuraId(auraId);
    controllerRef.current?.setSelfAura(auraId);
    const meta = WORLD_AURAS.find((a) => a.id === auraId);
    showNotice(auraId === 'none' ? 'Aura removed' : `${meta?.name} equipped!`, meta?.emoji);
  }, [showNotice]);

  const handleRandomizeLook = useCallback(() => {
    const ch = WORLD_CHARACTERS[Math.floor(Math.random() * WORLD_CHARACTERS.length)];
    const outfit = WORLD_OUTFIT_PRESETS[Math.floor(Math.random() * WORLD_OUTFIT_PRESETS.length)];
    const hair = WORLD_HAIR_PRESETS[Math.floor(Math.random() * WORLD_HAIR_PRESETS.length)];
    const pet = WORLD_PETS[Math.floor(Math.random() * WORLD_PETS.length)];
    const aura = WORLD_AURAS[Math.floor(Math.random() * WORLD_AURAS.length)];
    commitDesign((d) => ({
      ...d,
      characterId: ch.id,
      avatarOutfit: outfit.hex,
      avatarHair: hair.hex,
    }));
    controllerRef.current?.setSelfCharacter(ch.id);
    setSelfPetId(pet.id);
    controllerRef.current?.setSelfPet(pet.id);
    setSelfAuraId(aura.id);
    controllerRef.current?.setSelfAura(aura.id);
    ambienceRef.current?.playSfx('confetti');
    showNotice(`Randomized: ${ch.name} + ${pet.name}!`, '🎲');
  }, [commitDesign, showNotice]);

  const handleSavePreset = useCallback(() => {
    const name = presetNameInput.trim() || `Look #${outfitPresets.length + 1}`;
    const preset: WorldOutfitPreset = {
      id: `p_${Date.now()}`,
      name,
      characterId: designRef.current.characterId || 'luna',
      outfitHex: designRef.current.avatarOutfit,
      hairHex: designRef.current.avatarHair,
      petId: selfPetId,
      auraId: selfAuraId,
    };
    setOutfitPresets((prev) => {
      const next = [preset, ...prev].slice(0, 5);
      saveOutfitPresets(next);
      return next;
    });
    setPresetNameInput('');
    showNotice(`Saved "${name}"`, '🔖');
  }, [outfitPresets.length, presetNameInput, selfAuraId, selfPetId, showNotice]);

  const handleApplyPreset = useCallback((p: WorldOutfitPreset) => {
    commitDesign((d) => ({
      ...d,
      characterId: p.characterId,
      avatarOutfit: p.outfitHex,
      avatarHair: p.hairHex,
    }));
    controllerRef.current?.setSelfCharacter(p.characterId);
    setSelfPetId(p.petId);
    controllerRef.current?.setSelfPet(p.petId);
    setSelfAuraId(p.auraId);
    controllerRef.current?.setSelfAura(p.auraId);
    showNotice(`Loaded "${p.name}"`, '✨');
  }, [commitDesign, showNotice]);

  const handleDeletePreset = useCallback((id: string) => {
    setOutfitPresets((prev) => {
      const next = prev.filter((x) => x.id !== id);
      saveOutfitPresets(next);
      return next;
    });
  }, []);

  const handleChangeWeather = useCallback((next: WorldWeather) => {
    setWeather(next);
    controllerRef.current?.setWeather(next);
    netRef.current?.sendWeather(next);
    const meta = WORLD_WEATHER_OPTIONS.find((w) => w.id === next);
    showNotice(`Weather: ${meta?.label}`, meta?.emoji);
  }, [showNotice]);

  const handleTriggerPartyFx = useCallback((kind: WorldPartyFxKind) => {
    const pos = selfPosRef.current;
    if (kind === 'confetti') {
      controllerRef.current?.triggerConfetti(pos.x, pos.z);
      ambienceRef.current?.playSfx('confetti');
      showNotice('Confetti cannon!', '🎉');
    } else if (kind === 'fireworks') {
      controllerRef.current?.triggerFireworks();
      ambienceRef.current?.playSfx('firework');
      showNotice('Fireworks over the pool!', '🎆');
    } else if (kind === 'lanterns') {
      controllerRef.current?.triggerLanterns();
      showNotice('Sky lanterns released!', '🏮');
    } else if (kind === 'summon') {
      ambienceRef.current?.playSfx('doorbell');
      showNotice('Summoned everyone to your spot!', '📣');
    }
    netRef.current?.sendPartyEvent({
      kind,
      senderName: selfMember.displayName,
      x: pos.x,
      z: pos.z,
      ts: Date.now(),
    });
  }, [selfMember.displayName, showNotice]);

  const handleCycleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const order: WorldCameraMode[] = ['third', 'first', 'drone'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      controllerRef.current?.setCameraMode(next);
      showNotice(
        next === 'first' ? 'First-Person View (P)' : next === 'drone' ? 'Drone Orbit View' : 'Third-Person View',
        '📷'
      );
      return next;
    });
  }, [showNotice]);

  const handleCycleQuality = useCallback(() => {
    setQuality((prev) => {
      const order: WorldGraphicsQuality[] = ['ultra', 'balanced', 'lite'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      controllerRef.current?.setQuality(next);
      showNotice(`Graphics: ${next.toUpperCase()}`, '⚙️');
      return next;
    });
  }, [showNotice]);

  const handleCapturePhoto = useCallback(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ambienceRef.current?.playSfx('camera');
    setPhotoFlash(true);
    window.setTimeout(() => setPhotoFlash(false), 180);
    const dataUrl = ctrl.capturePhotoDataUrl();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `vosk-villa-${Date.now()}.png`;
    a.click();
    showNotice('Snapshot saved!', '📸');
  }, [showNotice]);

  const handlePostGuestbook = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const text = guestbookInput.trim();
    if (!text) return;
    const note: WorldGuestbookNote = {
      id: `gb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      author: selfMember.displayName,
      text,
      ts: Date.now(),
    };
    setGuestbookInput('');
    setGuestbookNotes((prev) => {
      const next = [note, ...prev].slice(0, 30);
      saveGuestbook(server.id, next);
      return next;
    });
    netRef.current?.sendGuestbookNote(note);
    showNotice('Signed the villa guestbook!', '📖');
  }, [guestbookInput, selfMember.displayName, server.id, showNotice]);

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

  const containerClass =
    viewMode === 'embedded'
      ? 'absolute inset-0 z-30 h-full w-full overflow-hidden bg-[#0b0614] text-white select-none'
      : viewMode === 'pip'
      ? 'fixed bottom-20 right-4 z-[85] h-[156px] w-[276px] max-w-[calc(100vw-2rem)] cursor-pointer overflow-hidden rounded-2xl border-2 border-[#11131C]/85 bg-[#0b0614] text-white shadow-[0_14px_38px_rgba(0,0,0,0.68)] ring-1 ring-white/15 select-none transition-shadow hover:shadow-[0_18px_46px_rgba(0,0,0,0.8)] dark:border-[#353D5E]'
      : 'fixed inset-0 z-[9999] h-[100dvh] w-screen overflow-hidden bg-[#0b0614] text-white select-none';

  const showFullscreenIcon = onChangeViewMode ? isExpandedFullscreen : isFullscreen;

  const modalContent = (
    <div
      ref={containerRef}
      role={isPip ? 'region' : 'dialog'}
      aria-modal={viewMode === 'fullscreen' ? 'true' : undefined}
      aria-label={`${server.name} 3D World`}
      onClick={isPip ? () => onChangeViewMode?.('embedded') : undefined}
      className={containerClass}
    >
      {/* Hidden video element used as live Three.js VideoTexture for the 3D Cinema Screen */}
      <video
        ref={videoRef}
        playsInline
        crossOrigin="anonymous"
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 h-px w-px opacity-0"
        onPlay={() => setVideoPlaying(true)}
        onPause={() => setVideoPlaying(false)}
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
        accept="video/*,.mkv,.webm,.mp4,.mov,.m4v,.avi,.m3u8,video/x-matroska,video/webm,video/mp4"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* 3D World Stage: Embed iframe sits underneath the alpha-cutout WebGL canvas so characters render in front */}
      <div
        className={`absolute inset-0 z-0 h-full w-full ${
          freeLookEnabled
            ? 'cursor-crosshair'
            : hoverHint
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Full Movie / Series Player locked in 3D perspective onto the villa cinema screen */}
        {activeEmbedUrl && (
          <div
            ref={embedWrapRef}
            style={
              theaterExpanded
                ? {
                    position: 'absolute',
                    inset: '62px 4vw 126px 4vw',
                    width: 'auto',
                    height: 'auto',
                    transform: 'none',
                    visibility: 'visible',
                    zIndex: 25,
                  }
                : {
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: `${EMBED_BASE_W}px`,
                    height: `${EMBED_BASE_H}px`,
                    transformOrigin: '0 0',
                    visibility: 'hidden',
                    zIndex: 2,
                  }
            }
            className={`overflow-hidden bg-black ${
              theaterExpanded
                ? 'mx-auto aspect-video max-h-[calc(100dvh-200px)] max-w-[1280px] rounded-2xl border-2 border-[#c4b5fd]/50 shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
                : 'rounded-[2px]'
            } ${
              freeLookEnabled || activeDrawer !== 'none'
                ? 'pointer-events-none'
                : 'pointer-events-auto'
            }`}
          >
            <iframe
              key={`${activeEmbedUrl}#${embedReloadKey}`}
              src={activeEmbedUrl}
              title={`${design.tvState.title} - Full Player`}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              className="h-full w-full border-0 bg-black"
            />
          </div>
        )}

        {/* Dedicated WebGL Mount Container (over the embed hole with alpha=0 cutout so foreground 3D meshes occlude it) */}
        <div
          ref={mountRef}
          style={{ zIndex: 3 }}
          className={`absolute inset-0 h-full w-full ${
            activeEmbedUrl && !theaterExpanded && !freeLookEnabled && activeDrawer === 'none'
              ? 'pointer-events-none'
              : 'pointer-events-auto'
          }`}
        />
      </div>

      {/* Minimal PiP Mini-Player Overlay */}
      {isPip && (
        <div className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#48E58B] shadow-[0_0_8px_#48E58B]" />
            <span className="truncate text-xs font-extrabold text-white drop-shadow">
              {server.name}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeViewMode?.('embedded');
              }}
              title="Expand Room"
              aria-label="Expand Room"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-black/45 text-white transition hover:bg-white/25"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              title="Leave Room"
              aria-label="Leave Room"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-black/45 text-white transition hover:bg-[#F43F5E]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Full HUD overlays hidden cleanly while docked in PiP mini-player */}
      <div className={isPip ? 'hidden' : 'contents'}>
      {/* Projected 2D Avatar Name Tags & Speech Bubbles (no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-0 z-[4] overflow-hidden">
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
                  p.uid === 'npc_marco_bartender'
                    ? 'border-[#fbbf24]/60 bg-[#2a1c08]/95 text-[#fde68a]'
                    : p.isSpeaking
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

      {/* Camera Snapshot White Flash Overlay */}
      {photoFlash && (
        <div className="pointer-events-none fixed inset-0 z-[10000] bg-white/85 transition-opacity duration-150" />
      )}

      {/* Top HUD Bar: Left Room Badge, Center Zone Bar, Right Controls (responsive flex so nothing overlaps) */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2">
        {/* Top-Left Minimal Room Badge */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleBackAction}
            title={
              onChangeViewMode
                ? viewMode === 'fullscreen'
                  ? 'Exit Fullscreen'
                  : 'Minimize to Mini-Player'
                : 'Leave Room'
            }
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
          <div className="pointer-events-auto hidden min-w-0 items-center gap-1 overflow-x-auto rounded-2xl border border-white/15 bg-[#140d21]/90 p-1 shadow-xl lg:flex">
            <Compass className="ml-1.5 mr-0.5 h-3.5 w-3.5 shrink-0 text-[#c4b5fd]" />
            {WORLD_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => handleZoneJump(z.id)}
                className={`vosk-press shrink-0 whitespace-nowrap rounded-xl px-2 py-1 text-[11px] font-bold transition-colors ${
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

        {/* Top-Right Camera, Quality, Photo, Minimap, Fullscreen + FPS + Mini Speaker Pill */}
        <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <div className="hidden rounded-xl border border-white/10 bg-[#140d21]/88 px-2 py-1.5 font-mono text-[10px] font-bold text-white/75 sm:block tabular-nums">
              {fps} FPS
            </div>
            <button
              type="button"
              onClick={handleCycleCameraMode}
              title="Cycle Camera Mode (Third / First / Drone · P)"
              className="vosk-press flex h-9 items-center gap-1 rounded-xl border border-white/15 bg-[#140d21]/92 px-2.5 text-[10px] font-bold uppercase text-white/90 hover:bg-[#23163b]"
            >
              <Eye className="h-3.5 w-3.5 text-[#c4b5fd]" />
              <span className="hidden sm:inline">{cameraMode}</span>
            </button>
            <button
              type="button"
              onClick={handleCycleQuality}
              title="Cycle Graphics Quality (Ultra / Balanced / Lite)"
              className="vosk-press hidden h-9 items-center gap-1 rounded-xl border border-white/15 bg-[#140d21]/92 px-2.5 text-[10px] font-bold uppercase text-white/85 hover:bg-[#23163b] md:flex"
            >
              <Sliders className="h-3.5 w-3.5 text-[#c4b5fd]" />
              <span>{quality}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMinimap((v) => !v)}
              title="Toggle Live Mini-Map Radar"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl border ${
                showMinimap
                  ? 'border-[#c4b5fd] bg-[#5b21b6] text-white'
                  : 'border-white/15 bg-[#140d21]/92 text-white hover:bg-[#23163b]'
              }`}
            >
              <MapPin className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleCapturePhoto}
              title="Take Snapshot Photo (PNG)"
              className="vosk-press flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#140d21]/92 text-white hover:bg-[#23163b]"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={showFullscreenIcon ? 'Exit Fullscreen' : 'Fullscreen'}
              className="vosk-press flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#140d21]/92 text-white hover:bg-[#23163b]"
            >
              {showFullscreenIcon ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>

          {speakerState && (
            <div className="flex max-w-[240px] items-center gap-2 rounded-xl border border-[#c4b5fd]/30 bg-[#140d21]/92 px-2.5 py-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => setActiveDrawer('speaker')}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                title="Open 3D Villa Speaker"
              >
                <Disc3
                  className={`h-4 w-4 shrink-0 text-[#c4b5fd] ${
                    speakerState.isPlaying ? 'animate-spin' : ''
                  }`}
                />
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-[11px] font-bold text-white">
                    {speakerState.title}
                  </span>
                  <span className="block truncate text-[9px] font-medium text-[#a78bfa]">
                    {speaker3DEnabled
                      ? speakerIsOutdoors
                        ? '3D · Poolside muffled'
                        : '3D · Hall reverb'
                      : 'Stereo flat'}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleSpeakerPlayPause}
                title={speakerState.isPlaying ? 'Pause music' : 'Play music'}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20"
              >
                {speakerState.isPlaying ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={handleStopSpeaker}
                title="Stop music"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F43F5E]/20 text-[#fda4af] hover:bg-[#F43F5E]/35"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Transient Interaction Notice Toast */}
      {interactNotice && (
        <div className="vosk-card-pop pointer-events-none absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#c4b5fd]/35 bg-[#180f2b]/95 px-3.5 py-1.5 text-xs font-bold text-white shadow-xl">
          {interactNotice.emoji && <span>{interactNotice.emoji}</span>}
          <span>{interactNotice.text}</span>
        </div>
      )}

      {/* Summon Friend Invite Pill */}
      {summonInvite && (
        <div className="vosk-card-pop pointer-events-auto absolute left-1/2 top-24 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#fbbf24]/50 bg-[#231607]/95 px-3.5 py-1.5 text-xs font-bold text-[#fde68a] shadow-xl">
          <span>📣 {summonInvite.senderName} summoned everyone!</span>
          <button
            type="button"
            onClick={() => {
              controllerRef.current?.teleportTo(summonInvite.x + 1.1, summonInvite.z + 1.1);
              setSummonInvite(null);
            }}
            className="rounded-full bg-[#fbbf24] px-2.5 py-0.5 text-[10px] font-black text-[#140d21] hover:bg-[#fde68a]"
          >
            Join
          </button>
          <button
            type="button"
            onClick={() => setSummonInvite(null)}
            className="text-white/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Mini-Map Radar */}
      {showMinimap && !dockCollapsed && (
        <div className="pointer-events-auto absolute bottom-20 right-3 z-20 w-[168px] rounded-2xl border border-[#c4b5fd]/30 bg-[#120b1f]/92 p-2 shadow-2xl">
          <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold text-[#c4b5fd]">
            <span>Villa Radar</span>
            <span className="text-white/50">Click dot</span>
          </div>
          <svg viewBox="-20 -16 40 56" className="h-[144px] w-full rounded-xl bg-[#090512] border border-white/10">
            {/* Hall */}
            <rect x="-18" y="-14" width="36" height="28" fill="#1e1333" stroke="#5b21b6" strokeWidth="0.4" />
            {/* Cinema Stage */}
            <rect x="-7" y="-13.6" width="14" height="1.5" fill="#a855f7" />
            {/* Bar / Marco */}
            <circle cx="10.2" cy="-10.2" r="1.4" fill="#fbbf24" />
            {/* Pool */}
            <rect x="-15.7" y="23.7" width="12.2" height="8.6" rx="0.8" fill="#0ea5e9" fillOpacity="0.6" stroke="#38bdf8" strokeWidth="0.3" />
            {/* Firepit */}
            <circle cx="8.8" cy="29" r="2.2" fill="#f97316" fillOpacity="0.7" />
            {/* Trampoline */}
            <circle cx="0" cy="33.5" r="1.8" fill="#10b981" fillOpacity="0.6" />
            {/* Remote Peers (click to teleport!) */}
            {remotePeersSnapshot.map((p) => (
              <g
                key={p.uid}
                className="cursor-pointer"
                onClick={() => {
                  controllerRef.current?.teleportTo(p.x + 1.0, p.z + 1.0);
                  showNotice(`Teleported to ${p.displayName}`, '⚡');
                }}
              >
                <circle cx={Math.max(-18.5, Math.min(18.5, p.x))} cy={Math.max(-14.5, Math.min(38.5, p.z))} r="1.45" fill="#ec4899" stroke="#fff" strokeWidth="0.35" />
                <title>Teleport to {p.displayName}</title>
              </g>
            ))}
            {/* Self Dot */}
            <circle
              cx={Math.max(-18.5, Math.min(18.5, selfPos.x))}
              cy={Math.max(-14.5, Math.min(38.5, selfPos.z))}
              r="1.55"
              fill="#48E58B"
              stroke="#fff"
              strokeWidth="0.4"
            />
          </svg>
          <div className="mt-1 flex items-center justify-between text-[9px] font-bold text-white/55">
            <span><span className="text-[#48E58B]">●</span> You</span>
            <span><span className="text-[#ec4899]">●</span> Friends</span>
            <span><span className="text-[#fbbf24]">●</span> Bar</span>
          </div>
        </div>
      )}

      {/* Compact Floating Cinema Bar when FULL MOVIE / SERIES embed is active */}
      {!dockCollapsed && activeDrawer === 'none' && design.tvState.mode === 'embed' && (
        <div className="pointer-events-auto absolute bottom-[112px] left-1/2 z-30 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#c4b5fd]/35 bg-[#140d21]/95 px-3 py-2 shadow-2xl">
          <span className="rounded-md bg-[#7c3aed]/35 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#e9d5ff]">
            {design.tvState.mediaType === 'series'
              ? `S${design.tvState.season ?? 1} E${design.tvState.episode ?? 1}`
              : 'FULL MOVIE'}
          </span>
          <span className="max-w-[160px] truncate text-xs font-extrabold text-white">
            {design.tvState.title}
          </span>

          {design.tvState.mediaType === 'series' && activeDetail?.seasons?.length ? (
            <div className="flex items-center gap-1">
              <select
                aria-label="Season"
                value={design.tvState.season ?? 1}
                onChange={(e) => handleSelectSeasonEpisode(Number(e.target.value), 1)}
                className="rounded-lg border border-white/15 bg-black/50 px-1.5 py-1 text-[10px] font-bold text-white focus:border-[#a855f7] focus:outline-none"
              >
                {activeDetail.seasons.map((s) => (
                  <option key={s} value={s} className="bg-[#140d21]">
                    S{s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Episode"
                value={design.tvState.episode ?? 1}
                onChange={(e) =>
                  handleSelectSeasonEpisode(design.tvState.season ?? 1, Number(e.target.value))
                }
                className="rounded-lg border border-white/15 bg-black/50 px-1.5 py-1 text-[10px] font-bold text-white focus:border-[#a855f7] focus:outline-none"
              >
                {(
                  activeDetail.episodes.filter(
                    (ep) => ep.season === (design.tvState.season ?? 1)
                  ).length > 0
                    ? activeDetail.episodes
                        .filter((ep) => ep.season === (design.tvState.season ?? 1))
                        .map((ep) => ep.episode)
                    : Array.from({ length: 12 }, (_, i) => i + 1)
                ).map((epNum) => (
                  <option key={epNum} value={epNum} className="bg-[#140d21]">
                    E{epNum}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setTheaterExpanded(false);
              controllerRef.current?.focusCameraPreset('cinema');
            }}
            title="Focus 3D Screen"
            className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-bold text-white hover:bg-white/20"
          >
            3D Wall
          </button>

          <button
            type="button"
            onClick={() => setTheaterExpanded((v) => !v)}
            title={theaterExpanded ? 'Back to 3D Wall' : 'Expand Theater View'}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
              theaterExpanded
                ? 'bg-[#7c3aed] text-white'
                : 'border border-white/15 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <ExternalLink className="h-3 w-3" />
            <span>{theaterExpanded ? 'Minimize' : 'Theater'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSwitchToTrailer()}
            title="Switch to Trailer"
            className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-white/75 hover:bg-white/15 hover:text-white"
          >
            Trailer
          </button>

          <button
            type="button"
            onClick={() => setEmbedReloadKey((k) => k + 1)}
            title="Reload player"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => {
              setTheaterExpanded(false);
              stopVideoPlayback();
              commitDesign((d) => ({
                ...d,
                tvState: {
                  ...d.tvState,
                  mode: 'idle',
                  title: 'Voskchat 3D Cinema',
                  url: '',
                  tmdbId: undefined,
                  mediaId: undefined,
                },
              }));
            }}
            title="Close movie"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F43F5E]/25 text-[#fda4af] hover:bg-[#F43F5E]/40"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Compact Floating Cinema Seek Bar when direct video/trailer is playing */}
      {!dockCollapsed && activeDrawer === 'none' && design.tvState.mode === 'video' && (
        <div className="pointer-events-auto absolute bottom-[112px] left-1/2 z-30 flex w-[min(560px,92vw)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-[#c4b5fd]/30 bg-[#140d21]/95 px-3 py-2 shadow-2xl">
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

      {/* Compact Held Drink Interaction Bar */}
      {!dockCollapsed && activeDrawer === 'none' && heldDrink && (
        <div
          className={`pointer-events-auto absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-[#fbbf24]/35 bg-[#140d21]/94 px-3 py-1.5 shadow-xl ${
            design.tvState.mode === 'embed' || design.tvState.mode === 'video'
              ? 'bottom-[168px]'
              : 'bottom-[114px]'
          }`}
        >
          <span className="text-base">{heldDrink.emoji}</span>
          <div className="mr-1 leading-tight">
            <div className="text-[11px] font-extrabold text-white">{heldDrink.name}</div>
            {heldDrink.effect !== 'none' && (
              <div className="text-[9px] font-bold text-[#fde68a]">{heldDrink.effectLabel}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => controllerRef.current?.triggerSip()}
            title="Sip drink (F)"
            className="vosk-press rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-bold text-white hover:bg-white/20"
          >
            Sip (F)
          </button>
          <button
            type="button"
            onClick={() => {
              controllerRef.current?.triggerCheers();
              triggerReaction('🥂');
              setSelfBubble('Cheers everyone! 🥂');
              controllerRef.current?.setSelfBubble('Cheers everyone! 🥂');
              if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
              bubbleTimerRef.current = window.setTimeout(() => {
                setSelfBubble(undefined);
                controllerRef.current?.setSelfBubble(undefined);
              }, 3200);
            }}
            title="Cheers toast (C)"
            className="vosk-press rounded-lg border border-[#fbbf24]/35 bg-[#fbbf24]/20 px-2 py-1 text-[10px] font-bold text-[#fde68a] hover:bg-[#fbbf24]/30"
          >
            Cheers (C)
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.triggerDance()}
            title="Dance (G)"
            className="vosk-press rounded-lg border border-[#c4b5fd]/35 bg-[#7c3aed]/35 px-2 py-1 text-[10px] font-bold text-[#e9d5ff] hover:bg-[#7c3aed]/55"
          >
            Dance (G)
          </button>
          <button
            type="button"
            onClick={handleFinishDrink}
            title="Finish & put down drink"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Interactive Prop Hover Hint / Controls Pill */}
      {!dockCollapsed && activeDrawer === 'none' && (
        <div className="pointer-events-none absolute bottom-[84px] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/12 bg-[#120b1f]/88 px-3.5 py-1 text-[10px] font-semibold text-white/80 shadow-lg">
          {hoverHint ? (
            <span className="text-[#e9d5ff]">{hoverHint}</span>
          ) : freeLookEnabled ? (
            <span className="text-[#86efac]">
              Free Look ON · Move mouse to look around · Press V or Esc to exit
            </span>
          ) : (
            'WASD · V look · P 1st-person · Space jump · E sit · Q wave · F sip · C cheers · G dance · H hide'
          )}
        </div>
      )}

      {/* Bottom-Anchored Voskchat 3D Cinema Drawer */}
      {!dockCollapsed && activeDrawer === 'tv' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 max-h-[68vh] w-[min(680px,95vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 p-4 shadow-2xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-[#c4b5fd]" />
              <div>
                <h3 className="text-sm font-extrabold text-white">Voskchat 3D Cinema</h3>
                <p className="text-[11px] text-[#a78bfa]">
                  Watch full movies &amp; series on your 3D villa theater screen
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
                      (design.tvState.mode === 'video' || design.tvState.mode === 'embed') &&
                      design.tvState.title === item.title;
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
                      setTheaterExpanded(false);
                      stopVideoPlayback();
                      commitDesign((d) => ({
                        ...d,
                        tvState: {
                          ...d.tvState,
                          mode: 'ambient',
                          ambientPreset: show.id,
                          title: show.label,
                          url: '',
                          tmdbId: undefined,
                          mediaId: undefined,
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
                  placeholder="Paste direct .mp4 / .webm / .mkv / .m3u8 link..."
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
                  setTheaterExpanded(false);
                  stopVideoPlayback();
                  commitDesign((d) => ({
                    ...d,
                    tvState: {
                      ...d.tvState,
                      mode: 'idle',
                      title: 'Voskchat 3D Cinema',
                      url: '',
                      tmdbId: undefined,
                      mediaId: undefined,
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
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 max-h-[60vh] w-[min(600px,94vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 p-4 shadow-2xl">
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
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 w-[min(360px,92vw)] -translate-x-1/2 rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 p-3 shadow-2xl">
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
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-[#c4b5fd]/25 bg-[#140d21]/97 px-3 py-2 shadow-2xl">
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

      {/* Character Locker Drawer (10 Playable Characters) */}
      {!dockCollapsed && activeDrawer === 'locker' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 max-h-[66vh] w-[min(640px,95vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/30 bg-[#140d21]/97 p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7c3aed]/25 text-[#c4b5fd]">
                <Shirt className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Character Locker</h3>
                <p className="text-[11px] text-[#a78bfa]">
                  Choose from 10 unique characters — synced live with everyone
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveDrawer('design')}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/85 hover:bg-white/15"
              >
                Design Room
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

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {WORLD_CHARACTERS.map((char) => {
              const selected = (design.characterId || 'luna') === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => handleSelectCharacter(char.id)}
                  className={`vosk-press group relative flex flex-col items-center rounded-2xl border p-2.5 text-center transition-colors ${
                    selected
                      ? 'border-[#c4b5fd] bg-[#5b21b6]/40 shadow-[0_0_20px_rgba(168,85,247,0.28)]'
                      : 'border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.09]'
                  }`}
                >
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#a855f7] text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <div
                    className="mb-2 flex h-14 w-14 items-center justify-center rounded-full border-[3px] text-2xl shadow-inner transition-transform group-hover:scale-105"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, ${char.outfitHex}, #130b22)`,
                      borderColor: char.hairHex,
                    }}
                  >
                    {char.emoji}
                  </div>
                  <div className="text-xs font-extrabold text-white">{char.name}</div>
                  <div className="mt-0.5 line-clamp-1 text-[10px] font-medium text-white/60">
                    {char.tagline}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/25"
                      style={{ backgroundColor: char.outfitHex }}
                      title="Outfit color"
                    />
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/25"
                      style={{ backgroundColor: char.hairHex }}
                      title="Hair color"
                    />
                    <span className="ml-0.5 rounded bg-white/10 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white/70">
                      {char.hairStyle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Companion Pets, Orbiting Auras & Outfit Presets */}
          <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
                Companion Pet
              </span>
              <button
                type="button"
                onClick={handleRandomizeLook}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-white/15"
              >
                <Shuffle className="h-3 w-3" />
                <span>Randomize Look</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {WORLD_PETS.map((pet) => (
                <button
                  key={pet.id}
                  type="button"
                  onClick={() => handleSelectPet(pet.id)}
                  className={`flex flex-col items-center rounded-xl border px-2 py-2 text-[10px] font-bold ${
                    selfPetId === pet.id
                      ? 'border-[#c4b5fd] bg-[#5b21b6]/45 text-white'
                      : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10'
                  }`}
                >
                  <span className="text-lg">{pet.emoji}</span>
                  <span className="mt-0.5 truncate">{pet.name}</span>
                </button>
              ))}
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
                Orbiting Aura
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {WORLD_AURAS.map((aura) => (
                  <button
                    key={aura.id}
                    type="button"
                    onClick={() => handleSelectAura(aura.id)}
                    className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[10px] font-bold ${
                      selfAuraId === aura.id
                        ? 'border-[#c4b5fd] bg-[#5b21b6]/45 text-white'
                        : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10'
                    }`}
                  >
                    <span>{aura.emoji}</span>
                    <span>{aura.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
                Saved Outfit Presets ({outfitPresets.length}/5)
              </div>
              <div className="mb-2 flex items-center gap-1.5">
                <input
                  type="text"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder="Preset name (e.g. Pool Party)..."
                  maxLength={22}
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#7c3aed] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#8b5cf6]"
                >
                  <Bookmark className="h-3 w-3" />
                  <span>Save</span>
                </button>
              </div>
              {outfitPresets.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {outfitPresets.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 pl-2.5 pr-1 py-1 text-[10px] font-bold"
                    >
                      <button
                        type="button"
                        onClick={() => handleApplyPreset(p)}
                        className="text-white hover:text-[#c4b5fd]"
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePreset(p.id)}
                        className="rounded p-0.5 text-white/45 hover:bg-white/10 hover:text-[#fb7185]"
                        title="Delete preset"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bar & NPC Marco Drawer */}
      {!dockCollapsed && activeDrawer === 'bar' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 max-h-[68vh] w-[min(660px,95vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#fbbf24]/30 bg-[#140d21]/97 p-4 shadow-2xl">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#fbbf24]/40 bg-[#2a1c08] text-xl">
                🍸
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Marco&apos;s Villa Bar</h3>
                <p className="max-w-[300px] truncate text-[11px] font-medium text-[#fde68a]">
                  &ldquo;{marcoLine}&rdquo;
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 rounded-xl border border-[#fbbf24]/35 bg-[#2a1c08]/90 px-2.5 py-1.5 text-xs font-extrabold text-[#fde68a]">
                <Coins className="h-3.5 w-3.5" />
                <span className="tabular-nums">{barCoins}</span>
              </div>
              <button
                type="button"
                onClick={handleRefillCoins}
                className="vosk-press rounded-xl border border-[#48E58B]/35 bg-[#0e2a1d] px-2.5 py-1.5 text-[11px] font-bold text-[#86efac] hover:bg-[#143d2a]"
              >
                +100 Refill
              </button>
              <button
                type="button"
                onClick={() => handleZoneJump('bar')}
                className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/85 hover:bg-white/15"
              >
                Walk to Bar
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

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {BAR_DRINKS.map((drink) => {
              const canAfford = barCoins >= drink.price;
              const isHolding = heldDrink?.id === drink.id;
              return (
                <div
                  key={drink.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                    isHolding
                      ? 'border-[#fbbf24]/60 bg-[#fbbf24]/10'
                      : 'border-white/10 bg-white/[0.04] hover:border-white/20'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 text-2xl"
                      style={{ backgroundColor: `${drink.color}28` }}
                    >
                      {drink.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-extrabold text-white">
                          {drink.name}
                        </span>
                        <span
                          className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold"
                          style={{
                            backgroundColor: `${drink.color}30`,
                            color: drink.color,
                          }}
                        >
                          {drink.effectLabel}
                        </span>
                      </div>
                      <p className="truncate text-[10px] text-white/60">{drink.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBuyDrink(drink)}
                    className={`vosk-press shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-extrabold ${
                      canAfford
                        ? 'bg-[#f59e0b] text-[#140d21] hover:bg-[#fbbf24]'
                        : 'border border-white/15 bg-white/5 text-white/45'
                    }`}
                  >
                    {drink.price} 🪙
                  </button>
                </div>
              );
            })}
          </div>

          {/* Custom 3-Ingredient Drink Mixer */}
          <div className="mt-3 rounded-xl border border-[#c4b5fd]/25 bg-black/30 p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
                Custom Drink Mixer (pick up to 3)
              </span>
              <button
                type="button"
                disabled={mixerPicks.length === 0}
                onClick={handleServeCustomMix}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold ${
                  mixerPicks.length > 0
                    ? 'bg-[#7c3aed] text-white hover:bg-[#8b5cf6]'
                    : 'bg-white/5 text-white/35'
                }`}
              >
                Shake Mix (20 🪙)
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MIXER_INGREDIENTS.map((ing) => {
                const picked = mixerPicks.includes(ing.id);
                return (
                  <button
                    key={ing.id}
                    type="button"
                    onClick={() => handleToggleMixerIngredient(ing.id)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                      picked
                        ? 'border-[#c4b5fd] bg-[#5b21b6]/60 text-white'
                        : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {ing.emoji} {ing.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={dailyClaimed}
                onClick={handleClaimDailyChest}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-bold ${
                  dailyClaimed
                    ? 'border-white/10 bg-white/5 text-white/40'
                    : 'border-[#48E58B]/50 bg-[#0e2a1d] text-[#86efac] hover:bg-[#143d2a]'
                }`}
              >
                <Gift className="h-3 w-3" />
                <span>{dailyClaimed ? 'Daily Claimed' : 'Daily Chest +150'}</span>
              </button>
              <button
                type="button"
                onClick={handleTipMarco}
                className="rounded-lg border border-[#f472b6]/40 bg-[#f472b6]/15 px-2.5 py-1 text-[10px] font-bold text-[#fbcfe8] hover:bg-[#f472b6]/25"
              >
                💖 Tip Marco (-10)
              </button>
              <button
                type="button"
                onClick={handleFreeWater}
                className="rounded-lg border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2.5 py-1 text-[10px] font-bold text-[#bae6fd] hover:bg-[#38bdf8]/25"
              >
                💧 Free Water
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  controllerRef.current?.triggerCheers();
                  ambienceRef.current?.playSfx('cheers');
                  triggerReaction('🥂');
                }}
                className="rounded-lg border border-[#fbbf24]/30 bg-[#fbbf24]/15 px-2.5 py-1 text-[10px] font-bold text-[#fde68a] hover:bg-[#fbbf24]/25"
              >
                🥂 Cheers
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.triggerDance()}
                className="rounded-lg border border-[#c4b5fd]/30 bg-[#7c3aed]/30 px-2.5 py-1 text-[10px] font-bold text-[#e9d5ff] hover:bg-[#7c3aed]/50"
              >
                💃 Dance
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D Villa Spatial Speaker Drawer */}
      {!dockCollapsed && activeDrawer === 'speaker' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 max-h-[68vh] w-[min(660px,95vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/30 bg-[#140d21]/97 p-4 shadow-2xl">
          <input
            ref={speakerFileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleSpeakerFileChange}
            className="hidden"
          />

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#c4b5fd]/35 bg-[#2a1747] text-[#c4b5fd]">
                <Disc3 className={`h-5 w-5 ${speakerState?.isPlaying ? 'animate-spin' : ''}`} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Villa 3D Speakers</h3>
                <p className="text-[11px] text-[#a78bfa]">
                  Spatial HRTF audio with room reverb — walk closer or outside to feel the sound
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSpeaker3DEnabled((v) => !v)}
                className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  speaker3DEnabled
                    ? 'border-[#48E58B]/50 bg-[#0e2a1d] text-[#86efac]'
                    : 'border-white/15 bg-white/5 text-white/65 hover:text-white'
                }`}
              >
                {speaker3DEnabled ? '3D Audio ON' : '3D Audio OFF'}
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

          {/* Now Playing & Volume Controls */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 p-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {speakerState?.artworkUrl ? (
                <img
                  src={speakerState.artworkUrl}
                  alt={speakerState.title}
                  className="h-10 w-10 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2a1747] text-[#c4b5fd]">
                  <Music2 className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-white">
                  {speakerState ? speakerState.title : 'Nothing playing'}
                </div>
                <div className="truncate text-[10px] text-white/60">
                  {speakerState
                    ? `${speakerState.artist} · ${
                        speaker3DEnabled
                          ? speakerIsOutdoors
                            ? 'Outside (muffled)'
                            : 'Inside (hall reverb)'
                          : 'Flat stereo'
                      }`
                    : 'Pick a song or radio station below'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSpeakerMuted((v) => !v)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                title={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
              >
                {speakerMuted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={speakerVolume}
                onChange={(e) => setSpeakerVolume(Number(e.target.value))}
                aria-label="Speaker volume"
                className="h-1.5 w-20 cursor-pointer accent-[#a855f7]"
              />
              {speakerState && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleSpeakerPlayPause}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c3aed] text-white hover:bg-[#8b5cf6]"
                    title={speakerState.isPlaying ? 'Pause' : 'Play'}
                  >
                    {speakerState.isPlaying ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleStopSpeaker}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F43F5E]/20 text-[#fda4af] hover:bg-[#F43F5E]/35"
                    title="Stop speaker"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {speakerError && (
            <div className="mb-3 rounded-xl border border-[#F43F5E]/40 bg-[#F43F5E]/15 px-3 py-2 text-[11px] font-bold text-[#fda4af]">
              {speakerError}
            </div>
          )}

          {/* Speaker Tabs */}
          <div className="mb-3 flex items-center gap-1.5 border-b border-white/10 pb-2.5">
            {(
              [
                { id: 'discover', label: 'Music Search' },
                { id: 'radio', label: 'Live Radio' },
                { id: 'custom', label: 'File / Link' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSpeakerTab(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  speakerTab === t.id
                    ? 'bg-[#7c3aed] text-white'
                    : 'bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {speakerTab === 'discover' && (
            <div>
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                <input
                  type="text"
                  value={speakerQuery}
                  onChange={(e) => setSpeakerQuery(e.target.value)}
                  placeholder="Search songs or artists..."
                  className="w-full rounded-xl border border-white/15 bg-black/40 py-2 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
                />
              </div>

              {speakerLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-[#c4b5fd]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading music...</span>
                </div>
              ) : speakerTracks.length === 0 ? (
                <div className="py-6 text-center text-xs text-white/55">
                  No tracks found. Try another search or switch to Live Radio!
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {speakerTracks.map((tr) => {
                    const active = speakerState?.trackId === tr.id && speakerState.isPlaying;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => void handlePlaySpeakerTrack(tr)}
                        className={`vosk-press flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                          active
                            ? 'border-[#c4b5fd] bg-[#5b21b6]/35'
                            : 'border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]'
                        }`}
                      >
                        {tr.artworkUrl ? (
                          <img
                            src={tr.artworkUrl}
                            alt={tr.title}
                            className="h-10 w-10 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2a1747] text-[#c4b5fd]">
                            <Music2 className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-white">{tr.title}</div>
                          <div className="truncate text-[10px] text-white/60">{tr.artist}</div>
                        </div>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white">
                          {active ? (
                            <Pause className="h-3 w-3" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {speakerTab === 'radio' && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {RADIO_DECK_TRACKS.map((st) => {
                const active = speakerState?.trackId === st.id && speakerState.isPlaying;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => void handlePlaySpeakerTrack(st)}
                    className={`vosk-press flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#48E58B]/60 bg-[#0e2a1d]'
                        : 'border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#c4b5fd]">
                      <Radio className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-white">{st.title}</div>
                      <div className="truncate text-[10px] text-white/60">{st.artist}</div>
                    </div>
                    <span className="rounded bg-[#48E58B]/20 px-1.5 py-0.5 text-[9px] font-black text-[#86efac]">
                      LIVE
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {speakerTab === 'custom' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => speakerFileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#c4b5fd]/40 bg-[#2a1747]/40 px-4 py-4 text-xs font-bold text-[#e9d5ff] hover:bg-[#2a1747]/70"
              >
                <Upload className="h-4 w-4" />
                <span>Choose Audio File from Device (MP3 / WAV / OGG)</span>
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const u = speakerUrlInput.trim();
                  if (!u) return;
                  void handlePlaySpeakerTrack({
                    id: `url_${Date.now()}`,
                    title: 'Custom Audio Stream',
                    artist: u.replace(/^https?:\/\//, '').slice(0, 32),
                    streamUrl: u,
                    isLive: false,
                  });
                  setSpeakerUrlInput('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="url"
                  value={speakerUrlInput}
                  onChange={(e) => setSpeakerUrlInput(e.target.value)}
                  placeholder="Paste direct audio URL (.mp3, .ogg, stream)..."
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#8b5cf6]"
                >
                  Play 3D
                </button>
              </form>
            </div>
          )}
          {/* Ambient Soundscape Mixer */}
          <div className="mt-3 border-t border-white/10 pt-2.5">
            <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
              Ambient Soundscape Mixer
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(
                [
                  { id: 'rain', label: 'Rain', emoji: '🌧️' },
                  { id: 'fireplace', label: 'Fireplace', emoji: '🔥' },
                  { id: 'waves', label: 'Ocean Waves', emoji: '🌊' },
                  { id: 'crickets', label: 'Night Crickets', emoji: '🦗' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    setAmbientSounds((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                  }
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold ${
                    ambientSounds[s.id]
                      ? 'border-[#48E58B]/60 bg-[#0e2a1d] text-[#86efac]'
                      : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                  }`}
                >
                  <span>{s.emoji}</span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Party, Weather, Mini-Games & Guestbook Drawer */}
      {!dockCollapsed && activeDrawer === 'party' && (
        <div className="vosk-popover-in absolute bottom-[84px] left-1/2 z-40 max-h-[68vh] w-[min(640px,95vw)] -translate-x-1/2 overflow-y-auto rounded-2xl border border-[#c4b5fd]/30 bg-[#140d21]/97 p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7c3aed]/25 text-[#c4b5fd]">
                <PartyPopper className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-white">Villa Party &amp; Games</h3>
                <p className="text-[11px] text-[#a78bfa]">
                  Weather, live party effects, mini-games &amp; guestbook
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-3 flex items-center gap-1.5 border-b border-white/10 pb-2.5">
            {(
              [
                { id: 'fx', label: 'Weather & FX', icon: CloudRain },
                { id: 'games', label: 'Mini-Games', icon: Dices },
                { id: 'guestbook', label: 'Guestbook', icon: BookOpen },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPartyTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    partyTab === t.id
                      ? 'bg-[#7c3aed] text-white'
                      : 'bg-white/5 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {partyTab === 'fx' && (
            <div className="space-y-3">
              <div>
                <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
                  Room-Synced Weather
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {WORLD_WEATHER_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => handleChangeWeather(w.id)}
                      className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-[11px] font-bold ${
                        weather === w.id
                          ? 'border-[#c4b5fd] bg-[#5b21b6]/55 text-white'
                          : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-xl">{w.emoji}</span>
                      <span className="mt-1">{w.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#c4b5fd]">
                  Live Party Effects (Everyone Sees!)
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => handleTriggerPartyFx('confetti')}
                    className="vosk-press rounded-xl border border-[#f472b6]/40 bg-[#f472b6]/15 px-3 py-3 text-xs font-extrabold text-[#fbcfe8] hover:bg-[#f472b6]/25"
                  >
                    🎉 Confetti Cannon
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerPartyFx('fireworks')}
                    className="vosk-press rounded-xl border border-[#fbbf24]/40 bg-[#fbbf24]/15 px-3 py-3 text-xs font-extrabold text-[#fde68a] hover:bg-[#fbbf24]/25"
                  >
                    🎆 Fireworks Show
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerPartyFx('lanterns')}
                    className="vosk-press rounded-xl border border-[#fb923c]/40 bg-[#fb923c]/15 px-3 py-3 text-xs font-extrabold text-[#fed7aa] hover:bg-[#fb923c]/25"
                  >
                    🏮 Sky Lanterns
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerPartyFx('summon')}
                    className="vosk-press rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3 py-3 text-xs font-extrabold text-[#bae6fd] hover:bg-[#38bdf8]/25"
                  >
                    📣 Summon Friends
                  </button>
                </div>
              </div>
            </div>
          )}

          {partyTab === 'games' && (
            <div className="space-y-3 text-xs">
              {/* Truth or Dare */}
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#fde68a]">🎲 Truth or Dare Spinner</span>
                  <button
                    type="button"
                    onClick={() => {
                      const pick = TRUTH_OR_DARE_PROMPTS[Math.floor(Math.random() * TRUTH_OR_DARE_PROMPTS.length)];
                      setTodResult(pick);
                      setSelfBubble(pick);
                      controllerRef.current?.setSelfBubble(pick);
                    }}
                    className="rounded-lg bg-[#7c3aed] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#8b5cf6]"
                  >
                    Spin
                  </button>
                </div>
                {todResult && <p className="text-[11px] font-semibold text-white/90">{todResult}</p>}
              </div>

              {/* Trivia Quiz */}
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-extrabold text-[#c4b5fd]">🧠 Villa Trivia</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTriviaIdx((i) => (i + 1) % VILLA_TRIVIA.length);
                      setTriviaResult(null);
                    }}
                    className="text-[10px] font-bold text-white/60 hover:text-white"
                  >
                    Next Q →
                  </button>
                </div>
                <p className="mb-2 font-bold text-white">{VILLA_TRIVIA[triviaIdx].q}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {VILLA_TRIVIA[triviaIdx].options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        const ok = idx === VILLA_TRIVIA[triviaIdx].answer;
                        setTriviaResult(ok ? 'Correct! +25 coins!' : 'Nope! Try the next one.');
                        if (ok) {
                          setBarCoins((c) => {
                            const n = c + 25;
                            saveBarCoins(n);
                            return n;
                          });
                          ambienceRef.current?.playSfx('coin');
                        }
                      }}
                      className="rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-bold text-white/85 hover:bg-white/15"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {triviaResult && <p className="mt-2 text-[11px] font-bold text-[#86efac]">{triviaResult}</p>}
              </div>

              {/* Quick Randomizers: Dice, Coin, RPS */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const n = 1 + Math.floor(Math.random() * 6);
                    setDiceResult(n);
                    triggerReaction('🎲');
                  }}
                  className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-center font-bold hover:bg-white/10"
                >
                  <div>🎲 Roll Dice</div>
                  <div className="mt-1 text-lg text-[#fde68a]">{diceResult ?? '–'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const r = Math.random() < 0.5 ? 'Heads' : 'Tails';
                    setCoinResult(r);
                    ambienceRef.current?.playSfx('coin');
                  }}
                  className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-center font-bold hover:bg-white/10"
                >
                  <div>🪙 Coin Flip</div>
                  <div className="mt-1 text-sm text-[#c4b5fd]">{coinResult ?? '–'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const items = ['✊ Rock', '✋ Paper', '✌️ Scissors'];
                    setRpsResult(items[Math.floor(Math.random() * items.length)]);
                  }}
                  className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-center font-bold hover:bg-white/10"
                >
                  <div>✊ RPS</div>
                  <div className="mt-1 text-xs text-[#86efac]">{rpsResult ?? '–'}</div>
                </button>
              </div>
            </div>
          )}

          {partyTab === 'guestbook' && (
            <div className="space-y-2.5">
              <form onSubmit={handlePostGuestbook} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={guestbookInput}
                  onChange={(e) => setGuestbookInput(e.target.value)}
                  placeholder="Sign the villa guestbook..."
                  maxLength={100}
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#a855f7] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#8b5cf6]"
                >
                  Sign
                </button>
              </form>
              {guestbookNotes.length === 0 ? (
                <p className="py-6 text-center text-xs text-white/55">
                  No notes yet. Leave the first memory!
                </p>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                  {guestbookNotes.map((n) => (
                    <div key={n.id} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
                      <span className="font-extrabold text-[#c4b5fd]">{n.author}: </span>
                      <span className="text-white/90">{n.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5">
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
              onClick={() => setActiveDrawer((d) => (d === 'locker' ? 'none' : 'locker'))}
              title="Character Locker (10 characters)"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'locker'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Shirt className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((d) => (d === 'speaker' ? 'none' : 'speaker'))}
              title="3D Villa Speakers & Music"
              className={`vosk-press relative flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'speaker'
                  ? 'bg-[#7c3aed] text-white'
                  : speakerState?.isPlaying
                  ? 'bg-[#5b21b6]/50 text-[#e9d5ff]'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Disc3 className={`h-4 w-4 ${speakerState?.isPlaying ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((d) => (d === 'bar' ? 'none' : 'bar'))}
              title="Marco's Villa Bar & Drinks"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'bar'
                  ? 'bg-[#d97706] text-white'
                  : 'text-[#fde68a]/90 hover:bg-white/10'
              }`}
            >
              <Wine className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.triggerDance()}
              title="Dance (G)"
              className="vosk-press hidden h-9 w-9 items-center justify-center rounded-xl text-white/85 hover:bg-white/10 md:flex"
            >
              <Music2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveDrawer((d) => (d === 'party' ? 'none' : 'party'))}
              title="Party FX, Weather, Games & Guestbook"
              className={`vosk-press flex h-9 w-9 items-center justify-center rounded-xl ${
                activeDrawer === 'party' ? 'bg-[#ec4899] text-white' : 'text-[#fbcfe8]/90 hover:bg-white/10'
              }`}
            >
              <PartyPopper className="h-4 w-4" />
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
    </div>
  );

  return modalContent;
};
