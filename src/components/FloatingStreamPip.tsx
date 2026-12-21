import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MonitorUp,
  X,
} from 'lucide-react';
import { MemberPresence } from '../types/voice';
import { StreamQualityStats } from '../lib/voiceWebRtc';
import {
  StreamQualityBadge,
  StreamViewersBadge,
  useStreamQualityStats,
} from './StreamOverlays';

export interface FloatingStreamItem {
  uid: string;
  title: string;
  isSelf: boolean;
  stream: MediaStream | null;
  relayFrameUrl?: string | null;
  viewers: MemberPresence[];
}

interface FloatingStreamPipProps {
  visible: boolean;
  streams: FloatingStreamItem[];
  subscribeRelayFrame?: (
    peerUid: string,
    cb: (dataUrl: string) => void
  ) => () => void;
  subscribeRelayStats?: (
    peerUid: string,
    cb: (stats: StreamQualityStats) => void
  ) => () => void;
  getVideoStats?: (peerUid: string) => Promise<StreamQualityStats | null>;
  onP2pVideoLive?: (peerUid: string) => void;
  onReturnToVoice: () => void;
  onDismiss: () => void;
  onInspectMember?: (member: MemberPresence) => void;
}

interface PipPosition {
  x: number;
  y: number;
}

const POS_STORAGE_KEY = 'voskchat_floating_stream_pos_v1';
const PIP_WIDTH = 308;
const PIP_HEIGHT = 176;
const VIEWPORT_MARGIN = 14;

function clampPos(pos: PipPosition): PipPosition {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - PIP_WIDTH - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - PIP_HEIGHT - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, pos.y), maxY),
  };
}

function loadInitialPosition(): PipPosition {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PipPosition>;
      if (
        typeof parsed.x === 'number' &&
        Number.isFinite(parsed.x) &&
        typeof parsed.y === 'number' &&
        Number.isFinite(parsed.y)
      ) {
        return clampPos({ x: parsed.x, y: parsed.y });
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return clampPos({
    x: window.innerWidth - PIP_WIDTH - 22,
    y: window.innerHeight - PIP_HEIGHT - 22,
  });
}

export const FloatingStreamPip: React.FC<FloatingStreamPipProps> = ({
  visible,
  streams,
  subscribeRelayFrame,
  subscribeRelayStats,
  getVideoStats,
  onP2pVideoLive,
  onReturnToVoice,
  onDismiss,
  onInspectMember,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [pos, setPos] = useState<PipPosition>(() => loadInitialPosition());
  const [isDragging, setIsDragging] = useState(false);
  const [hasFrames, setHasFrames] = useState(false);
  const [hasRelayImg, setHasRelayImg] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const relayImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const safeIndex = streams.length > 0 ? activeIndex % streams.length : 0;
  const active = visible && streams.length > 0 ? streams[safeIndex] : null;
  const peerUid = active && !active.isSelf ? active.uid : undefined;

  const qualityStats = useStreamQualityStats(
    videoRef,
    active?.stream ?? null,
    hasFrames,
    peerUid,
    subscribeRelayStats,
    getVideoStats
  );

  // Keep within viewport on window resize
  useEffect(() => {
    const handleResize = () => setPos((prev) => clampPos(prev));
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const confirmedTrackIdRef = useRef<string | null>(null);

  // Attach MediaStream video element
  useEffect(() => {
    const el = videoRef.current;
    const stream = active?.stream ?? null;
    if (!el || !stream) {
      confirmedTrackIdRef.current = null;
      setHasFrames(false);
      if (el) el.srcObject = null;
      return;
    }
    const nextTrackId = stream.getVideoTracks()[0]?.id ?? null;
    const currentStream =
      el.srcObject instanceof MediaStream ? el.srcObject : null;
    const currentTrackId = currentStream?.getVideoTracks()[0]?.id ?? null;
    if (!(nextTrackId && currentTrackId === nextTrackId)) {
      confirmedTrackIdRef.current = null;
      setHasFrames(false);
      el.muted = true;
      el.playsInline = true;
      el.srcObject = stream;
    }
    let timer: number | null = null;
    const check = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setHasFrames(true);
        if (peerUid && nextTrackId && confirmedTrackIdRef.current !== nextTrackId) {
          confirmedTrackIdRef.current = nextTrackId;
          onP2pVideoLive?.(peerUid);
        }
        if (timer !== null) {
          window.clearInterval(timer);
          timer = null;
        }
      }
    };
    const tryPlay = () => {
      if (el.paused) {
        void el.play().catch(() => undefined);
      }
      check();
    };
    tryPlay();
    if (el.videoWidth <= 0 || el.videoHeight <= 0) {
      timer = window.setInterval(check, 400);
    }
    el.addEventListener('loadeddata', tryPlay);
    el.addEventListener('playing', tryPlay);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      el.removeEventListener('loadeddata', tryPlay);
      el.removeEventListener('playing', tryPlay);
    };
  }, [active?.uid, active?.stream, peerUid, onP2pVideoLive]);

  // Seed / clear relay image
  useEffect(() => {
    const img = relayImgRef.current;
    const url = active?.relayFrameUrl ?? null;
    if (!url) {
      setHasRelayImg(false);
      if (img) img.removeAttribute('src');
      return;
    }
    if (img && !img.getAttribute('src')) {
      img.src = url;
    }
    setHasRelayImg(true);
  }, [active?.uid, active?.relayFrameUrl]);

  // Direct DOM subscription for relay frames (zero React re-renders per frame)
  useEffect(() => {
    if (!peerUid || !subscribeRelayFrame) return;
    let mounted = true;
    let announced = false;
    const unsubscribe = subscribeRelayFrame(peerUid, (dataUrl) => {
      if (!mounted) return;
      const img = relayImgRef.current;
      if (img) {
        img.src = dataUrl;
      }
      if (!announced) {
        announced = true;
        setHasRelayImg(true);
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [peerUid, subscribeRelayFrame]);

  if (!active) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };

    const handleMove = (ev: PointerEvent) => {
      const state = dragRef.current;
      if (!state) return;
      const dx = ev.clientX - state.startX;
      const dy = ev.clientY - state.startY;
      if (Math.hypot(dx, dy) > 4) state.moved = true;
      setPos(clampPos({ x: state.originX + dx, y: state.originY + dy }));
    };

    const handleUp = () => {
      const state = dragRef.current;
      dragRef.current = null;
      setIsDragging(false);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (state) {
        if (!state.moved) {
          onReturnToVoice();
        } else {
          setPos((current) => {
            try {
              window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(current));
            } catch {
              // Ignore storage write errors
            }
            return current;
          });
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const showRelay = !hasFrames && (hasRelayImg || Boolean(active.relayFrameUrl));

  return (
    <div
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${PIP_WIDTH}px`,
        height: `${PIP_HEIGHT}px`,
      }}
      onPointerDown={handlePointerDown}
      className={`group fixed z-50 rounded-2xl border-2 border-[#11131C] bg-[#0B0D14] shadow-[5px_5px_0px_#06070C] select-none dark:border-[#3A4366] ${
        isDragging ? 'cursor-grabbing opacity-95' : 'cursor-grab'
      }`}
    >
      {/* Clipped inner media & gradient chrome */}
      <div className="absolute inset-0 overflow-hidden rounded-[14px]">
        {/* Live Stream Video / Relay Img */}
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`absolute inset-0 h-full w-full object-contain ${
            showRelay ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <img
          ref={relayImgRef}
          decoding="async"
          alt={active.title}
          draggable={false}
          className={`absolute inset-0 h-full w-full object-contain ${
            showRelay ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />
        {!hasFrames && !showRelay && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#0B0D14] text-[11px] font-bold text-[#9FA9CF]">
            <MonitorUp className="h-5 w-5 animate-pulse text-[#8B95FF]" />
            <span>Connecting stream...</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/75 via-black/30 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
      </div>

      {/* Top Overlay: Viewers + Quality/FPS/LIVE (unclipped so popover floats freely) */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-1.5 p-2">
        <StreamViewersBadge
          viewers={active.viewers}
          compact
          align="left"
          onInspectMember={onInspectMember}
        />
        <StreamQualityBadge stats={qualityStats} compact />
      </div>

      {/* Bottom Overlay: Title + Controls */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-1.5 px-2.5 pb-2 pt-4">
        <div className="flex min-w-0 items-center gap-1.5">
          {streams.length > 1 && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev - 1 + streams.length) % streams.length);
                }}
                aria-label="Previous stream"
                className="flex h-5 w-5 items-center justify-center rounded bg-black/60 text-white hover:bg-[#4B55F6]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev + 1) % streams.length);
                }}
                aria-label="Next stream"
                className="flex h-5 w-5 items-center justify-center rounded bg-black/60 text-white hover:bg-[#4B55F6]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <span className="truncate text-[11px] font-extrabold text-white drop-shadow">
            {active.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReturnToVoice();
            }}
            title="Return to Voice Channel"
            aria-label="Return to Voice Channel"
            className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#11131C] bg-[#4B55F6] text-white shadow-[1px_1px_0px_#11131C] transition-colors hover:bg-[#6069FF]"
          >
            <ExternalLink className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            title="Hide preview"
            aria-label="Hide preview"
            className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#11131C] bg-[#1F2436] text-white shadow-[1px_1px_0px_#11131C] transition-colors hover:bg-[#F43F5E]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
