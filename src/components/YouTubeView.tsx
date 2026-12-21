import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  Flame,
  Loader2,
  Menu,
  Play,
  RefreshCw,
  Search,
  Server,
  ThumbsUp,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { DecoratedAvatar } from './AvatarDecorationFrame';
import { YouTubeIcon } from './YouTubeIcon';
import {
  YOUTUBE_REGIONS,
  YouTubeApiError,
  YouTubeSearchFilter,
  YouTubeStreamDetail,
  YouTubeVideoItem,
  fetchYouTubeSearch,
  fetchYouTubeStreams,
  fetchYouTubeSuggestions,
  fetchYouTubeTrending,
  formatCompactCount,
  formatInstanceHost,
  formatVideoDuration,
  getProxiedThumbUrl,
  loadPreferredPipedInstance,
  savePreferredPipedInstance,
} from '../lib/youtubeEngine';

interface YouTubeViewProps {
  selfMember: MemberPresence;
  onOpenProfileSettings: () => void;
  onOpenMobileSidebar: () => void;
}

interface PlayableSource {
  id: string;
  label: string;
  kind: 'hls' | 'muxed' | 'split';
  url: string;
  audioUrl?: string;
  height: number;
  bitrate: number;
}

const SEARCH_FILTER_TABS: Array<{ id: YouTubeSearchFilter; label: string }> = [
  { id: 'videos', label: 'Videos' },
  { id: 'music_songs', label: 'Music' },
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
];

const QUICK_TOPICS = [
  'lofi beats',
  'coding tutorial',
  'gaming highlights',
  'podcast',
  'documentary',
  'persian music',
  'tech review',
  'stand up comedy',
];

const YouTubeThumb: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [mode, setMode] = useState<'direct' | 'proxy' | 'failed'>('direct');

  useEffect(() => {
    setMode(src ? 'direct' : 'failed');
  }, [src]);

  if (!src || mode === 'failed') {
    return (
      <div
        className={`flex items-center justify-center bg-[#181C2B] text-[#7D87AC] ${className}`}
      >
        <YouTubeIcon className="h-8 w-8 opacity-60" />
      </div>
    );
  }

  const resolvedSrc = mode === 'proxy' ? getProxiedThumbUrl(src) : src;
  if (!resolvedSrc) {
    return (
      <div
        className={`flex items-center justify-center bg-[#181C2B] text-[#7D87AC] ${className}`}
      >
        <YouTubeIcon className="h-8 w-8 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        setMode((prev) => (prev === 'direct' ? 'proxy' : 'failed'));
      }}
      className={className}
    />
  );
};

function buildPlayableSources(detail: YouTubeStreamDetail): PlayableSource[] {
  const sources: PlayableSource[] = [];
  const seenKeys = new Set<string>();

  const bestAudio = [...detail.audioStreams]
    .filter((a) => a.url.startsWith('https://'))
    .sort((a, b) => {
      const aMp4 = a.format.toUpperCase().includes('M4A') || a.mimeType.includes('mp4') ? 1 : 0;
      const bMp4 = b.format.toUpperCase().includes('M4A') || b.mimeType.includes('mp4') ? 1 : 0;
      if (aMp4 !== bMp4) return bMp4 - aMp4;
      return b.bitrate - a.bitrate;
    })[0];

  // 1. Progressive muxed streams (single <video> element, reliable seeking & audio)
  const muxed = detail.videoStreams
    .filter((s) => !s.videoOnly && s.url.startsWith('https://'))
    .sort((a, b) => {
      const aIsHls = a.format.toUpperCase() === 'HLS' || a.mimeType.includes('mpegurl');
      const bIsHls = b.format.toUpperCase() === 'HLS' || b.mimeType.includes('mpegurl');
      if (aIsHls !== bIsHls) return aIsHls ? 1 : -1;
      if (b.height !== a.height) return b.height - a.height;
      return b.bitrate - a.bitrate;
    });

  for (const s of muxed) {
    const isHls = s.format.toUpperCase() === 'HLS' || s.mimeType.includes('mpegurl');
    const qualityLabel = s.quality || (s.height > 0 ? `${s.height}p` : 'Auto');
    const key = `${isHls ? 'hls' : 'muxed'}-${qualityLabel}-${s.format}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    sources.push({
      id: key,
      label: isHls ? `${qualityLabel} (HLS)` : `${qualityLabel}${s.format ? ` ${s.format.replace('MPEG_4', 'MP4')}` : ''}`,
      kind: isHls ? 'hls' : 'muxed',
      url: s.url,
      height: s.height,
      bitrate: s.bitrate,
    });
  }

  // 2. Adaptive HLS manifest (great for 720p/1080p & live streams)
  if (detail.hls && detail.hls.startsWith('https://')) {
    sources.unshift({
      id: 'auto-hls',
      label: 'Auto (HLS)',
      kind: 'hls',
      url: detail.hls,
      height: 0,
      bitrate: 0,
    });
  }

  // 3. Split video-only + best audio streams for crisp 720p/1080p when no muxed MP4 exists
  if (bestAudio) {
    const videoOnly = detail.videoStreams
      .filter(
        (s) =>
          s.videoOnly &&
          s.url.startsWith('https://') &&
          (s.mimeType.includes('mp4') || s.mimeType.includes('webm') || s.format.toUpperCase().includes('MPEG_4'))
      )
      .sort((a, b) => {
        if (b.height !== a.height) return b.height - a.height;
        const aMp4 = a.mimeType.includes('mp4') ? 1 : 0;
        const bMp4 = b.mimeType.includes('mp4') ? 1 : 0;
        if (aMp4 !== bMp4) return bMp4 - aMp4;
        return b.bitrate - a.bitrate;
      });

    const addedHeights = new Set<string>();
    for (const s of videoOnly) {
      const qLabel = s.quality || (s.height > 0 ? `${s.height}p` : '');
      if (!qLabel || addedHeights.has(qLabel)) continue;
      addedHeights.add(qLabel);
      sources.push({
        id: `split-${qLabel}-${s.height}`,
        label: `${qLabel} HD`,
        kind: 'split',
        url: s.url,
        audioUrl: bestAudio.url,
        height: s.height,
        bitrate: s.bitrate,
      });
    }
  }

  return sources;
}

const PipedVideoPlayer: React.FC<{
  detail: YouTubeStreamDetail;
  onRetryOtherInstance: () => void;
}> = ({ detail, onRetryOtherInstance }) => {
  const sources = useMemo(() => buildPlayableSources(detail), [detail]);
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const activeSource = useMemo(() => {
    if (selectedSourceId) {
      const match = sources.find((s) => s.id === selectedSourceId);
      if (match) return match;
    }
    // Prefer a direct muxed MP4 if available, else HLS, else split HD
    return (
      sources.find((s) => s.kind === 'muxed') ??
      sources.find((s) => s.kind === 'hls') ??
      sources[0] ??
      null
    );
  }, [selectedSourceId, sources]);

  useEffect(() => {
    setSelectedSourceId('');
    setPlaybackError(null);
    setIsBuffering(true);
  }, [detail.id, detail.instance]);

  useEffect(() => {
    const video = videoRef.current;
    const audio = audioRef.current;
    if (!video || !activeSource) return;

    setPlaybackError(null);
    setIsBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }

    let cancelled = false;

    if (activeSource.kind === 'hls') {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: detail.livestream,
          backBufferLength: 60,
        });
        hlsRef.current = hls;
        hls.loadSource(activeSource.url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (cancelled) return;
          setIsBuffering(false);
          void video.play().catch(() => undefined);
        });
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (cancelled || !data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else {
            setPlaybackError('Stream could not be loaded. Try another quality or Piped server.');
            setIsBuffering(false);
            hls.destroy();
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = activeSource.url;
        video.load();
        void video.play().catch(() => undefined);
      } else {
        setPlaybackError('HLS playback is not supported in this browser.');
        setIsBuffering(false);
      }
    } else if (activeSource.kind === 'split' && activeSource.audioUrl && audio) {
      video.src = activeSource.url;
      audio.src = activeSource.audioUrl;
      video.load();
      audio.load();

      const syncAudioPlay = () => {
        if (Math.abs(audio.currentTime - video.currentTime) > 0.25) {
          audio.currentTime = video.currentTime;
        }
        audio.volume = video.volume;
        audio.muted = video.muted;
        audio.playbackRate = video.playbackRate;
        void audio.play().catch(() => undefined);
      };
      const syncAudioPause = () => audio.pause();
      const syncAudioSeek = () => {
        audio.currentTime = video.currentTime;
      };
      const syncAudioRate = () => {
        audio.playbackRate = video.playbackRate;
      };
      const syncAudioVolume = () => {
        audio.volume = video.volume;
        audio.muted = video.muted;
      };
      const syncAudioDrift = () => {
        if (!video.paused && !audio.paused && Math.abs(audio.currentTime - video.currentTime) > 0.35) {
          audio.currentTime = video.currentTime;
        }
      };

      video.addEventListener('play', syncAudioPlay);
      video.addEventListener('pause', syncAudioPause);
      video.addEventListener('seeking', syncAudioSeek);
      video.addEventListener('ratechange', syncAudioRate);
      video.addEventListener('volumechange', syncAudioVolume);
      video.addEventListener('timeupdate', syncAudioDrift);
      void video.play().catch(() => undefined);

      return () => {
        cancelled = true;
        video.removeEventListener('play', syncAudioPlay);
        video.removeEventListener('pause', syncAudioPause);
        video.removeEventListener('seeking', syncAudioSeek);
        video.removeEventListener('ratechange', syncAudioRate);
        video.removeEventListener('volumechange', syncAudioVolume);
        video.removeEventListener('timeupdate', syncAudioDrift);
        audio.pause();
      };
    } else {
      video.src = activeSource.url;
      video.load();
      void video.play().catch(() => undefined);
    }

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeSource, detail.livestream]);

  const handleSelectSource = (srcId: string) => {
    setSelectedSourceId(srcId);
  };

  if (!activeSource) {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#0B0E17] p-6 text-center text-white shadow-[4px_4px_0px_#11131C] dark:border-[#323958]">
        <AlertCircle className="mb-3 h-10 w-10 text-[#FB7185]" />
        <p className="font-display text-base font-extrabold">No playable stream returned</p>
        <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
          This Piped server did not return a direct video stream for this title. Try switching to another Piped instance.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onRetryOtherInstance}
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#4B55F6] px-4 py-2 text-xs font-extrabold text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Another Server
          </button>
          <a
            href={`https://piped.video/watch?v=${encodeURIComponent(detail.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#1E2438] px-4 py-2 text-xs font-extrabold text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open on piped.video
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-black shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:shadow-[4px_4px_0px_#06070C]">
        <video
          ref={videoRef}
          controls
          playsInline
          poster={detail.thumbnailUrl ? getProxiedThumbUrl(detail.thumbnailUrl) : undefined}
          onCanPlay={() => setIsBuffering(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onError={() => {
            setIsBuffering(false);
            setPlaybackError('This stream URL failed to load. Try another quality or Piped server.');
          }}
          className="h-full w-full bg-black object-contain"
        />
        <audio ref={audioRef} className="hidden" preload="auto" />

        {isBuffering && !playbackError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
            <div className="flex items-center gap-2 rounded-xl border-2 border-white/20 bg-black/75 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm">
              <Loader2 className="h-4 w-4 animate-spin text-[#FB7185]" />
              Loading stream...
            </div>
          </div>
        )}

        {playbackError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-5 text-center text-white">
            <AlertCircle className="mb-2.5 h-8 w-8 text-[#FB7185]" />
            <p className="font-display text-sm font-extrabold">{playbackError}</p>
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onRetryOtherInstance}
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-3.5 py-1.5 text-xs font-extrabold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Switch Server
              </button>
              <a
                href={`https://piped.video/watch?v=${encodeURIComponent(detail.id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#242B42] px-3.5 py-1.5 text-xs font-extrabold text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open on piped.video
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Quality & source switcher bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#11131C] bg-white px-3 py-2 shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#191E2F] dark:shadow-[2px_2px_0px_#06070C]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#5E6684] dark:text-[#9CA6C9]">
            Quality
          </span>
          {sources.slice(0, 7).map((src) => {
            const isSelected = activeSource.id === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => handleSelectSource(src.id)}
                className={`rounded-lg border-[1.5px] px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                  isSelected
                    ? 'border-[#11131C] bg-[#EF4444] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-white/30'
                    : 'border-[#11131C]/20 bg-[#F3F4F9] text-[#11131C] hover:border-[#11131C] dark:border-white/15 dark:bg-[#232940] dark:text-[#E2E8F0] dark:hover:border-white/40'
                }`}
              >
                {src.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
          <span className="inline-flex items-center gap-1 font-mono">
            <Server className="h-3 w-3 text-[#48E58B]" />
            {formatInstanceHost(detail.instance)}
          </span>
          <a
            href={`https://piped.video/watch?v=${encodeURIComponent(detail.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Open on piped.video"
            className="inline-flex items-center gap-1 rounded-lg border border-[#11131C]/20 px-2 py-0.5 text-[11px] font-bold text-[#11131C] hover:bg-[#F1F4FF] dark:border-white/15 dark:text-[#E2E8F0] dark:hover:bg-[#242B42]"
          >
            <ExternalLink className="h-3 w-3" />
            Piped
          </a>
        </div>
      </div>
    </div>
  );
};

export const YouTubeView: React.FC<YouTubeViewProps> = ({
  selfMember,
  onOpenProfileSettings,
  onOpenMobileSidebar,
}) => {
  const [region, setRegion] = useState('US');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<YouTubeSearchFilter>('videos');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [preferredInstance, setPreferredInstance] = useState<string>(() =>
    loadPreferredPipedInstance()
  );
  const [instances, setInstances] = useState<string[]>([]);
  const [activeInstance, setActiveInstance] = useState<string>('');
  const [showInstanceMenu, setShowInstanceMenu] = useState(false);

  const [items, setItems] = useState<YouTubeVideoItem[]>([]);
  const [nextpage, setNextpage] = useState<string | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideoItem | null>(null);
  const [streamDetail, setStreamDetail] = useState<YouTubeStreamDetail | null>(null);
  const [loadingStream, setLoadingStream] = useState(false);
  const [streamError, setStreamError] = useState<{
    message: string;
    code?: string;
  } | null>(null);
  const [descExpanded, setDescExpanded] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const instanceMenuRef = useRef<HTMLDivElement | null>(null);

  // Close popovers on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
      if (
        instanceMenuRef.current &&
        !instanceMenuRef.current.contains(e.target as Node)
      ) {
        setShowInstanceMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Debounced search suggestions
  useEffect(() => {
    const q = searchInput.trim();
    if (!q || !showSuggestions || q === activeQuery) {
      setSuggestions([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      void fetchYouTubeSuggestions(q, preferredInstance || undefined, ctrl.signal).then(
        (list) => setSuggestions(list)
      );
    }, 240);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [searchInput, showSuggestions, activeQuery, preferredInstance]);

  const loadFeed = useCallback(
    async (opts?: {
      query?: string;
      filter?: YouTubeSearchFilter;
      reg?: string;
      inst?: string;
    }) => {
      const q = (opts?.query ?? activeQuery).trim();
      const filter = opts?.filter ?? searchFilter;
      const reg = opts?.reg ?? region;
      const inst = opts?.inst !== undefined ? opts.inst : preferredInstance;

      setLoadingFeed(true);
      setFeedError(null);
      try {
        const res = q
          ? await fetchYouTubeSearch(q, filter, null, inst || undefined)
          : await fetchYouTubeTrending(reg, inst || undefined);
        setItems(res.items);
        setNextpage(res.nextpage ?? null);
        setActiveInstance(res.instance);
        if (res.instances?.length) setInstances(res.instances);
      } catch (err) {
        if (err instanceof YouTubeApiError) {
          setFeedError(err.message);
          if (err.instances.length) setInstances(err.instances);
        } else {
          setFeedError('Could not load videos from Piped right now.');
        }
        setItems([]);
        setNextpage(null);
      } finally {
        setLoadingFeed(false);
      }
    },
    [activeQuery, searchFilter, region, preferredInstance]
  );

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const handleLoadMore = async () => {
    if (!nextpage || !activeQuery || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchYouTubeSearch(
        activeQuery,
        searchFilter,
        nextpage,
        preferredInstance || activeInstance || undefined
      );
      setItems((prev) => {
        const seen = new Set(prev.map((i) => `${i.type}:${i.id}`));
        const merged = [...prev];
        for (const item of res.items) {
          const k = `${item.type}:${item.id}`;
          if (!seen.has(k)) {
            seen.add(k);
            merged.push(item);
          }
        }
        return merged;
      });
      setNextpage(res.nextpage ?? null);
      setActiveInstance(res.instance);
    } catch {
      // keep existing items on transient pagination failure
    } finally {
      setLoadingMore(false);
    }
  };

  const openVideo = useCallback(
    async (item: YouTubeVideoItem, overrideInstance?: string) => {
      if (item.type !== 'stream') {
        // For playlists/channels, search their title so users can keep browsing inside the app
        setSelectedVideo(null);
        setStreamDetail(null);
        setStreamError(null);
        setSearchInput(item.title);
        setActiveQuery(item.title);
        setSearchFilter('videos');
        return;
      }

      setSelectedVideo(item);
      setDescExpanded(false);
      setLoadingStream(true);
      setStreamError(null);
      setStreamDetail(null);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        const detail = await fetchYouTubeStreams(
          item.id,
          overrideInstance !== undefined
            ? overrideInstance || undefined
            : preferredInstance || undefined
        );
        setStreamDetail(detail);
        setActiveInstance(detail.instance);
      } catch (err) {
        if (err instanceof YouTubeApiError) {
          setStreamError({ message: err.message, code: err.code });
          if (err.instances.length) setInstances(err.instances);
        } else {
          setStreamError({ message: 'Could not load this video stream.' });
        }
      } finally {
        setLoadingStream(false);
      }
    },
    [preferredInstance]
  );

  const handleSearchSubmit = (e?: React.FormEvent, forcedQuery?: string) => {
    if (e) e.preventDefault();
    const q = (forcedQuery ?? searchInput).trim();
    setShowSuggestions(false);
    setSuggestions([]);
    setSelectedVideo(null);
    setStreamDetail(null);
    setStreamError(null);
    setSearchInput(q);
    setActiveQuery(q);
  };

  const handleResetHome = () => {
    setSelectedVideo(null);
    setStreamDetail(null);
    setStreamError(null);
    setSearchInput('');
    setActiveQuery('');
    setShowSuggestions(false);
  };

  const handleSelectInstance = (inst: string) => {
    setPreferredInstance(inst);
    savePreferredPipedInstance(inst);
    setShowInstanceMenu(false);
    if (selectedVideo) {
      void openVideo(selectedVideo, inst);
    }
  };

  const handleRetryOtherInstance = () => {
    if (!selectedVideo) return;
    const pool = instances.length > 0 ? instances : [];
    const cur = streamDetail?.instance || activeInstance || preferredInstance;
    const next = pool.find((i) => i !== cur) || '';
    void openVideo(selectedVideo, next);
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F7F8FC] text-[#11131C] dark:bg-[#0D101B] dark:text-[#F1F4FF]">
      {/* Header Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b-2 border-[#11131C] bg-white px-3.5 py-2.5 dark:border-[#323958] dark:bg-[#141826] sm:px-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open menu"
            className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3F4F9] text-[#11131C] dark:bg-[#232940] dark:text-white md:hidden"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={handleResetHome}
            className="flex items-center gap-2 text-left transition-transform active:scale-95"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#FF0000] via-[#EF4444] to-[#DC2626] text-white shadow-[2px_2px_0px_#11131C] dark:border-[#323958]">
              <YouTubeIcon className="h-5 w-5" />
            </span>
            <div className="hidden leading-tight sm:block">
              <div className="font-display text-base font-extrabold tracking-tight">
                YouTube
              </div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5E6684] dark:text-[#9CA6C9]">
                via Piped Proxy
              </div>
            </div>
          </button>
        </div>

        {/* Search Box */}
        <div ref={searchWrapRef} className="relative order-3 w-full sm:order-2 sm:max-w-lg sm:flex-1">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E6684] dark:text-[#9CA6C9]" />
              <input
                type="text"
                value={searchInput}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowSuggestions(false);
                }}
                placeholder="Search YouTube videos..."
                className="h-9 w-full rounded-xl border-2 border-[#11131C] bg-[#F3F4F9] pl-9 pr-8 text-xs font-semibold text-[#11131C] placeholder:text-[#7D87AC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EF4444] dark:border-[#323958] dark:bg-[#1D2337] dark:text-white dark:placeholder:text-[#7D87AC] dark:focus:bg-[#232A42]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSuggestions([]);
                    if (activeQuery) handleResetHome();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#5E6684] hover:bg-black/10 hover:text-[#11131C] dark:text-[#9CA6C9] dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="ink-btn h-9 shrink-0 rounded-xl bg-[#EF4444] px-3.5 text-xs font-extrabold text-white"
            >
              Search
            </button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border-2 border-[#11131C] bg-white py-1 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#181C2B] dark:shadow-[4px_4px_0px_#06070C]">
              {suggestions.map((sg) => (
                <button
                  key={sg}
                  type="button"
                  onClick={() => handleSearchSubmit(undefined, sg)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-semibold hover:bg-[#F3F4F9] dark:hover:bg-[#232940]"
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#5E6684] dark:text-[#9CA6C9]" />
                  <span className="truncate">{sg}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          {/* Piped Instance Switcher */}
          <div ref={instanceMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowInstanceMenu((v) => !v)}
              title="Choose Piped server"
              className="ink-btn flex h-9 items-center gap-1.5 rounded-xl bg-[#F3F4F9] px-2.5 font-mono text-[11px] font-bold text-[#11131C] dark:bg-[#232940] dark:text-[#E2E8F0]"
            >
              <Server className="h-3.5 w-3.5 text-[#48E58B]" />
              <span className="hidden max-w-[120px] truncate lg:inline">
                {preferredInstance
                  ? formatInstanceHost(preferredInstance)
                  : activeInstance
                    ? formatInstanceHost(activeInstance)
                    : 'Auto'}
              </span>
            </button>

            {showInstanceMenu && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-64 overflow-hidden rounded-xl border-2 border-[#11131C] bg-white p-1.5 shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#181C2B] dark:shadow-[4px_4px_0px_#06070C]">
                <div className="px-2 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#5E6684] dark:text-[#9CA6C9]">
                  Piped API Server
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectInstance('')}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-bold ${
                    !preferredInstance
                      ? 'bg-[#EF4444]/15 text-[#DC2626] dark:text-[#FB7185]'
                      : 'hover:bg-[#F3F4F9] dark:hover:bg-[#232940]'
                  }`}
                >
                  <span>Auto (Failover)</span>
                  {!preferredInstance && <span className="h-2 w-2 rounded-full bg-[#48E58B]" />}
                </button>
                <div className="my-1 h-px bg-[#11131C]/10 dark:bg-white/10" />
                {instances.map((inst) => {
                  const isActive = preferredInstance === inst;
                  return (
                    <button
                      key={inst}
                      type="button"
                      onClick={() => handleSelectInstance(inst)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-mono text-[11px] font-semibold ${
                        isActive
                          ? 'bg-[#EF4444]/15 text-[#DC2626] dark:text-[#FB7185]'
                          : 'hover:bg-[#F3F4F9] dark:hover:bg-[#232940]'
                      }`}
                    >
                      <span className="truncate">{formatInstanceHost(inst)}</span>
                      {inst === activeInstance && (
                        <span
                          title="Currently active"
                          className="h-2 w-2 shrink-0 rounded-full bg-[#48E58B]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (selectedVideo) {
                void openVideo(selectedVideo);
              } else {
                void loadFeed();
              }
            }}
            aria-label="Refresh"
            title="Refresh"
            className="ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3F4F9] text-[#11131C] dark:bg-[#232940] dark:text-white"
          >
            <RefreshCw className={`h-4 w-4 ${loadingFeed || loadingStream ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onOpenProfileSettings}
            aria-label="Profile settings"
            className="hidden rounded-full transition-transform hover:scale-105 sm:block"
          >
            <DecoratedAvatar
              src={selfMember.avatar}
              alt={selfMember.displayName}
              decorationId={selfMember.isBot ? null : selfMember.avatarDecoration}
              sizeClass="h-9 w-9"
            />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-3.5 py-4 sm:px-5"
      >
        {selectedVideo ? (
          /* Video Watch View */
          <div className="mx-auto max-w-[1440px]">
            <button
              type="button"
              onClick={() => {
                setSelectedVideo(null);
                setStreamDetail(null);
                setStreamError(null);
              }}
              className="ink-btn mb-3.5 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#11131C] dark:bg-[#191E2F] dark:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {activeQuery ? 'Search Results' : 'Trending'}
            </button>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
              {/* Left Column: Player + Details */}
              <div className="min-w-0">
                {loadingStream ? (
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#0B0E17] text-white shadow-[4px_4px_0px_#11131C] dark:border-[#323958]">
                    <Loader2 className="mb-2.5 h-8 w-8 animate-spin text-[#EF4444]" />
                    <p className="font-display text-sm font-bold">
                      Resolving video stream via Piped...
                    </p>
                  </div>
                ) : streamError ? (
                  <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border-2 border-[#11131C] bg-[#0B0E17] p-6 text-center text-white shadow-[4px_4px_0px_#11131C] dark:border-[#323958]">
                    <AlertCircle className="mb-3 h-10 w-10 text-[#FB7185]" />
                    <p className="font-display text-base font-extrabold">
                      Stream temporarily unavailable
                    </p>
                    <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#CBD3F2]">
                      {streamError.message}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleRetryOtherInstance}
                        className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-extrabold text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Try Another Server
                      </button>
                      <a
                        href={`https://piped.video/watch?v=${encodeURIComponent(selectedVideo.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#242B42] px-4 py-2 text-xs font-extrabold text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open on piped.video
                      </a>
                    </div>
                  </div>
                ) : streamDetail ? (
                  <PipedVideoPlayer
                    detail={streamDetail}
                    onRetryOtherInstance={handleRetryOtherInstance}
                  />
                ) : null}

                {/* Video Meta Card */}
                <div className="mt-3.5 rounded-2xl border-2 border-[#11131C] bg-white p-4 shadow-[3px_3px_0px_#11131C] dark:border-[#323958] dark:bg-[#181C2B] dark:shadow-[3px_3px_0px_#06070C]">
                  <h1 className="font-display text-lg font-extrabold leading-snug sm:text-xl">
                    {streamDetail?.title || selectedVideo.title}
                  </h1>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#11131C]/10 pb-3 dark:border-white/10">
                    <div className="flex items-center gap-2.5">
                      {(streamDetail?.uploaderAvatar || selectedVideo.uploaderAvatar) ? (
                        <YouTubeThumb
                          src={streamDetail?.uploaderAvatar || selectedVideo.uploaderAvatar}
                          alt={streamDetail?.uploader || selectedVideo.uploaderName}
                          className="h-10 w-10 rounded-full border-2 border-[#11131C] object-cover dark:border-[#323958]"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#EF4444]/15 font-display text-sm font-extrabold text-[#EF4444]">
                          {(streamDetail?.uploader || selectedVideo.uploaderName || '?').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-1 text-sm font-extrabold">
                          <span>{streamDetail?.uploader || selectedVideo.uploaderName}</span>
                          {(streamDetail?.uploaderVerified || selectedVideo.uploaderVerified) && (
                            <BadgeCheck className="h-4 w-4 text-[#38BDF8]" />
                          )}
                        </div>
                        {streamDetail && streamDetail.uploaderSubscriberCount >= 0 && (
                          <div className="font-mono text-[11px] font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                            {formatCompactCount(streamDetail.uploaderSubscriberCount)} subscribers
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                      {(streamDetail?.views ?? selectedVideo.views) >= 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#11131C]/15 bg-[#F3F4F9] px-2.5 py-1 dark:border-white/15 dark:bg-[#232940]">
                          <Eye className="h-3.5 w-3.5 text-[#5E6684] dark:text-[#9CA6C9]" />
                          {formatCompactCount(streamDetail?.views ?? selectedVideo.views)} views
                        </span>
                      )}
                      {streamDetail && streamDetail.likes >= 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#11131C]/15 bg-[#F3F4F9] px-2.5 py-1 dark:border-white/15 dark:bg-[#232940]">
                          <ThumbsUp className="h-3.5 w-3.5 text-[#48E58B]" />
                          {formatCompactCount(streamDetail.likes)}
                        </span>
                      )}
                      {(streamDetail?.uploadDate || selectedVideo.uploadedDate) && (
                        <span className="rounded-lg border border-[#11131C]/15 bg-[#F3F4F9] px-2.5 py-1 text-[#5E6684] dark:border-white/15 dark:bg-[#232940] dark:text-[#9CA6C9]">
                          {streamDetail?.uploadDate || selectedVideo.uploadedDate}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  {(streamDetail?.description || selectedVideo.shortDescription) && (
                    <div className="mt-3">
                      <p
                        className={`whitespace-pre-wrap break-words text-xs leading-relaxed text-[#374151] dark:text-[#CBD3F2] ${
                          descExpanded ? '' : 'line-clamp-4'
                        }`}
                      >
                        {streamDetail?.description || selectedVideo.shortDescription}
                      </p>
                      {(streamDetail?.description || '').length > 220 && (
                        <button
                          type="button"
                          onClick={() => setDescExpanded((v) => !v)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-extrabold text-[#EF4444] hover:underline"
                        >
                          {descExpanded ? (
                            <>
                              Show less <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Show more <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Related Videos */}
              <aside className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#5E6684] dark:text-[#9CA6C9]">
                    Up Next
                  </h2>
                </div>
                {(streamDetail?.relatedStreams?.length ?? 0) > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    {streamDetail!.relatedStreams.slice(0, 16).map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => void openVideo(rel)}
                        className="group flex gap-2.5 rounded-xl border-2 border-[#11131C] bg-white p-2 text-left shadow-[2px_2px_0px_#11131C] transition-transform hover:-translate-y-0.5 dark:border-[#323958] dark:bg-[#181C2B] dark:shadow-[2px_2px_0px_#06070C]"
                      >
                        <div className="relative h-[74px] w-[132px] shrink-0 overflow-hidden rounded-lg border border-[#11131C]/20 bg-black dark:border-white/10">
                          <YouTubeThumb
                            src={rel.thumbnail}
                            alt={rel.title}
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                          <span
                            className={`absolute bottom-1 right-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white ${
                              rel.duration < 0 ? 'bg-[#EF4444]' : 'bg-black/80'
                            }`}
                          >
                            {formatVideoDuration(rel.duration)}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 text-xs font-extrabold leading-snug">
                            {rel.title}
                          </div>
                          <div className="mt-1 truncate text-[11px] font-semibold text-[#5E6684] dark:text-[#9CA6C9]">
                            {rel.uploaderName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#7D87AC]">
                            {rel.views >= 0 && <span>{formatCompactCount(rel.views)} views</span>}
                            {rel.uploadedDate && <span>• {rel.uploadedDate}</span>}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-[#11131C]/25 p-4 text-center text-xs font-semibold text-[#5E6684] dark:border-white/15 dark:text-[#9CA6C9]">
                    {loadingStream ? 'Loading related videos...' : 'No related videos available.'}
                  </div>
                )}
              </aside>
            </div>
          </div>
        ) : (
          /* Feed / Search View */
          <div className="mx-auto max-w-[1440px]">
            {/* Filter / Region Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeQuery ? (
                  <>
                    <span className="mr-1 font-display text-sm font-extrabold">
                      Results for “{activeQuery}”
                    </span>
                    {SEARCH_FILTER_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSearchFilter(tab.id)}
                        className={`rounded-lg border-2 px-3 py-1 text-xs font-extrabold transition-all ${
                          searchFilter === tab.id
                            ? 'border-[#11131C] bg-[#EF4444] text-white shadow-[2px_2px_0px_#11131C] dark:border-white/25'
                            : 'border-[#11131C]/20 bg-white text-[#11131C] hover:border-[#11131C] dark:border-white/15 dark:bg-[#191E2F] dark:text-[#E2E8F0]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 font-display text-base font-extrabold">
                      <Flame className="h-4.5 w-4.5 text-[#EF4444]" />
                      Trending
                    </span>
                    <select
                      aria-label="Region"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="ml-2 h-8 rounded-lg border-2 border-[#11131C] bg-white px-2.5 font-mono text-xs font-bold text-[#11131C] shadow-[2px_2px_0px_#11131C] focus:outline-none dark:border-[#323958] dark:bg-[#191E2F] dark:text-white"
                    >
                      {YOUTUBE_REGIONS.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.label} ({r.code})
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_TOPICS.slice(0, 5).map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => handleSearchSubmit(undefined, topic)}
                    className="rounded-lg border border-[#11131C]/20 bg-white px-2.5 py-1 text-[11px] font-bold text-[#374151] transition-colors hover:border-[#EF4444] hover:text-[#EF4444] dark:border-white/15 dark:bg-[#191E2F] dark:text-[#CBD3F2] dark:hover:border-[#FB7185] dark:hover:text-[#FB7185]"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>

            {feedError ? (
              <div className="mx-auto my-12 flex max-w-md flex-col items-center rounded-2xl border-2 border-[#11131C] bg-white p-6 text-center shadow-[4px_4px_0px_#11131C] dark:border-[#323958] dark:bg-[#181C2B] dark:shadow-[4px_4px_0px_#06070C]">
                <AlertCircle className="mb-3 h-10 w-10 text-[#EF4444]" />
                <h2 className="font-display text-base font-extrabold">
                  Could not reach Piped API
                </h2>
                <p className="mt-1.5 text-xs text-[#5E6684] dark:text-[#9CA6C9]">
                  {feedError}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadFeed()}
                    className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-extrabold text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectInstance('')}
                    className="ink-btn inline-flex items-center gap-1.5 rounded-xl bg-[#F3F4F9] px-4 py-2 text-xs font-extrabold text-[#11131C] dark:bg-[#232940] dark:text-white"
                  >
                    Use Auto Failover
                  </button>
                </div>
              </div>
            ) : loadingFeed ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-2xl border-2 border-[#11131C]/20 bg-white dark:border-white/10 dark:bg-[#181C2B]"
                  >
                    <div className="aspect-video w-full animate-pulse bg-[#E5E7EB] dark:bg-[#232940]" />
                    <div className="space-y-2 p-3">
                      <div className="h-3.5 w-11/12 animate-pulse rounded bg-[#E5E7EB] dark:bg-[#232940]" />
                      <div className="h-3 w-2/3 animate-pulse rounded bg-[#E5E7EB] dark:bg-[#232940]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="mx-auto my-12 max-w-md rounded-2xl border-2 border-dashed border-[#11131C]/25 p-8 text-center dark:border-white/15">
                <YouTubeIcon className="mx-auto mb-3 h-10 w-10 text-[#7D87AC]" />
                <p className="font-display text-base font-extrabold">No videos found</p>
                <p className="mt-1 text-xs text-[#5E6684] dark:text-[#9CA6C9]">
                  Try a different search query or region.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((item) => (
                    <button
                      key={`${item.type}:${item.id}`}
                      type="button"
                      onClick={() => void openVideo(item)}
                      className="group flex flex-col overflow-hidden rounded-2xl border-2 border-[#11131C] bg-white text-left shadow-[3px_3px_0px_#11131C] transition-transform duration-150 hover:-translate-y-0.5 dark:border-[#323958] dark:bg-[#181C2B] dark:shadow-[3px_3px_0px_#06070C]"
                    >
                      <div className="relative aspect-video w-full overflow-hidden border-b-2 border-[#11131C] bg-[#0B0E17] dark:border-[#323958]">
                        <YouTubeThumb
                          src={item.thumbnail}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/25">
                          <span className="flex h-11 w-11 scale-90 items-center justify-center rounded-full border-2 border-white bg-[#EF4444] text-white opacity-0 shadow-lg transition-all group-hover:scale-100 group-hover:opacity-100">
                            <Play className="ml-0.5 h-5 w-5 fill-current" />
                          </span>
                        </div>
                        {item.type === 'stream' ? (
                          <span
                            className={`absolute bottom-2 right-2 rounded-md border border-black/40 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white ${
                              item.duration < 0 ? 'bg-[#EF4444]' : 'bg-black/85'
                            }`}
                          >
                            {formatVideoDuration(item.duration)}
                          </span>
                        ) : item.type === 'playlist' ? (
                          <span className="absolute bottom-2 right-2 rounded-md bg-[#4B55F6] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                            {item.videos ? `${item.videos} videos` : 'Playlist'}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex flex-1 gap-2.5 p-3">
                        {item.uploaderAvatar && (
                          <YouTubeThumb
                            src={item.uploaderAvatar}
                            alt={item.uploaderName}
                            className="h-8 w-8 shrink-0 rounded-full border-[1.5px] border-[#11131C] object-cover dark:border-[#323958]"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="line-clamp-2 font-display text-[13px] font-extrabold leading-snug text-[#11131C] dark:text-white">
                            {item.title}
                          </h3>
                          <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#5E6684] dark:text-[#9CA6C9]">
                            <span className="truncate">{item.uploaderName || 'YouTube'}</span>
                            {item.uploaderVerified && (
                              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold text-[#7D87AC]">
                            {item.views >= 0 && (
                              <span>{formatCompactCount(item.views)} views</span>
                            )}
                            {item.uploadedDate && <span>• {item.uploadedDate}</span>}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {activeQuery && nextpage && (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadMore()}
                      disabled={loadingMore}
                      className="ink-btn inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-extrabold text-[#11131C] disabled:opacity-60 dark:bg-[#191E2F] dark:text-white"
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Loading more...
                        </>
                      ) : (
                        'Load More Videos'
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
