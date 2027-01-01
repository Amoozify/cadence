import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Repeat1,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MusicDeckSnapshot, musicDeckEngine } from '../lib/musicDeckEngine';

interface FloatingMusicWidgetProps {
  visible: boolean;
  onOpenPlayer: () => void;
  onDismiss: () => void;
}

interface WidgetPosition {
  x: number;
  y: number;
}

const POS_STORAGE_KEY = 'voskchat_floating_music_pos_v1';
const COLLAPSED_STORAGE_KEY = 'voskchat_floating_music_collapsed_v1';
const EXPANDED_WIDTH = 340;
const EXPANDED_HEIGHT = 164;
const COLLAPSED_SIZE = 66;
const VIEWPORT_MARGIN = 14;

function clampPosition(
  pos: WidgetPosition,
  width: number,
  height: number
): WidgetPosition {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, pos.y), maxY),
  };
}

function getDefaultPosition(width: number, height: number): WidgetPosition {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return clampPosition(
    {
      x: window.innerWidth - width - 22,
      y: window.innerHeight - height - 22,
    },
    width,
    height
  );
}

function loadInitialPosition(collapsed: boolean): WidgetPosition {
  const width = collapsed ? COLLAPSED_SIZE : EXPANDED_WIDTH;
  const height = collapsed ? COLLAPSED_SIZE : EXPANDED_HEIGHT;
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WidgetPosition>;
      if (
        typeof parsed.x === 'number' &&
        Number.isFinite(parsed.x) &&
        typeof parsed.y === 'number' &&
        Number.isFinite(parsed.y)
      ) {
        return clampPosition({ x: parsed.x, y: parsed.y }, width, height);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return getDefaultPosition(width, height);
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

const ACCENT_DOTS = [
  'bg-[#FDE047]',
  'bg-[#48E58B]',
  'bg-[#FF6B9E]',
  'bg-[#38BDF8]',
  'bg-[#FF9F68]',
];

export const FloatingMusicWidget: React.FC<FloatingMusicWidgetProps> = ({
  visible,
  onOpenPlayer,
  onDismiss,
}) => {
  const [snap, setSnap] = useState<MusicDeckSnapshot>(() =>
    musicDeckEngine.getSnapshot()
  );
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [position, setPosition] = useState<WidgetPosition>(() =>
    loadInitialPosition(
      typeof window !== 'undefined' &&
        window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1'
    )
  );
  const [isDragging, setIsDragging] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    latestX: number;
    latestY: number;
    moved: boolean;
  } | null>(null);
  const positionRef = useRef(position);
  positionRef.current = position;

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return musicDeckEngine.subscribe((next) => {
      setSnap(next);
    });
  }, []);

  useEffect(() => {
    if (!visible) return;
    const rect = cardRef.current?.getBoundingClientRect();
    const width = rect?.width || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_WIDTH);
    const height =
      rect?.height || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_HEIGHT);
    setPosition((prev) => clampPosition(prev, width, height));
  }, [visible, isCollapsed]);

  useEffect(() => {
    const handleResize = () => {
      const rect = cardRef.current?.getBoundingClientRect();
      const width =
        rect?.width || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_WIDTH);
      const height =
        rect?.height || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_HEIGHT);
      setPosition((prev) => clampPosition(prev, width, height));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isCollapsed]);

  const persistPosition = (pos: WidgetPosition) => {
    try {
      window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // Ignore storage write errors
    }
  };

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const applyTransform = (pos: WidgetPosition) => {
    const el = cardRef.current;
    if (el) {
      el.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-drag="true"]')) return;

    const rect = cardRef.current?.getBoundingClientRect();
    const width = rect?.width || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_WIDTH);
    const height =
      rect?.height || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_HEIGHT);

    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: positionRef.current.x,
      originY: positionRef.current.y,
      width,
      height,
      latestX: positionRef.current.x,
      latestY: positionRef.current.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
      state.moved = true;
    }
    const clamped = clampPosition(
      { x: state.originX + dx, y: state.originY + dy },
      state.width,
      state.height
    );
    state.latestX = clamped.x;
    state.latestY = clamped.y;

    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        const active = dragStateRef.current;
        if (!active) return;
        applyTransform({ x: active.latestX, y: active.latestY });
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    const finalPos = { x: state.latestX, y: state.latestY };
    const wasMoved = state.moved;
    dragStateRef.current = null;
    setIsDragging(false);

    if (wasMoved) {
      positionRef.current = finalPos;
      applyTransform(finalPos);
      setPosition(finalPos);
      persistPosition(finalPos);
    } else if (isCollapsed) {
      toggleCollapsed();
    }
  };

  const track = snap.currentTrack;
  if (!visible || !track) {
    return null;
  }

  const isLiked = snap.likedTracks.some((t) => t.id === track.id);
  const isRepeatOne = snap.repeat === 'one';
  const effectiveVolume = snap.isMuted ? 0 : snap.volume;
  const effectiveDuration = track.isLive ? 0 : snap.duration || track.durationSec || 0;
  const progressPct =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (snap.currentTime / effectiveDuration) * 100))
      : 0;

  // Collapsed Mini Cartoon Vinyl Disc
  if (isCollapsed) {
    return (
      <div
        ref={cardRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `translate3d(${Math.round(position.x)}px, ${Math.round(position.y)}px, 0)`,
        }}
        title={`${track.title} — Drag to move · Click to expand`}
        aria-label={`Now playing shortcut: ${track.title}`}
        className={`fixed left-0 top-0 z-[75] h-[66px] w-[66px] touch-none select-none will-change-transform ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          className={`relative flex h-full w-full items-center justify-center rounded-full border-[3px] border-[#11131C] bg-gradient-to-br from-[#FDE047] via-[#FF9F68] to-[#FF6B9E] p-1 shadow-[5px_5px_0px_#11131C] transition-transform duration-150 dark:border-[#FDE047] dark:shadow-[5px_5px_0px_#06070C] ${
            isDragging ? 'scale-105' : 'hover:scale-105'
          }`}
        >
        <div
          className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] bg-[#141724]"
          style={{
            backgroundImage:
              'repeating-radial-gradient(circle, #181c2e 0px, #181c2e 2px, #0c0e17 3px, #0c0e17 4px)',
          }}
        >
          <div
            className={`relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-[#FDE047] bg-[#1E2336] ${
              snap.isPlaying ? 'vosk-spin-vinyl' : ''
            }`}
          >
            {track.artworkUrl ? (
              <img
                src={track.artworkUrl}
                alt={track.title}
                draggable={false}
                className="h-full w-full object-cover"
              />
            ) : (
              <Disc3 className="h-5 w-5 text-[#48E58B]" />
            )}
          </div>
          <span className="pointer-events-none absolute h-2.5 w-2.5 rounded-full border-[1.5px] border-[#11131C] bg-[#FDE047]" />
        </div>

        {/* Mini Cartoon Equalizer Sticker */}
        {snap.isPlaying ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1.5 -top-1 flex h-5 items-end gap-[2px] rounded-full border-2 border-[#11131C] bg-[#48E58B] px-1.5 pb-[3px] shadow-[2px_2px_0px_#11131C]"
          >
            <span
              className="h-2.5 w-[2.5px] rounded-full bg-[#11131C] vosk-eq-bar"
              style={{ animationDuration: '0.58s' }}
            />
            <span
              className="h-2.5 w-[2.5px] rounded-full bg-[#11131C] vosk-eq-bar"
              style={{ animationDelay: '150ms', animationDuration: '0.48s' }}
            />
            <span
              className="h-2.5 w-[2.5px] rounded-full bg-[#11131C] vosk-eq-bar"
              style={{ animationDelay: '260ms', animationDuration: '0.68s' }}
            />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#11131C] bg-[#4B55F6] text-white shadow-[2px_2px_0px_#11131C]"
          >
            <Music2 className="h-2.5 w-2.5" />
          </span>
        )}
        </div>
      </div>
    );
  }

  // Expanded Chunky Cartoon Mini-Turntable Card
  return (
    <div
      ref={cardRef}
      role="region"
      aria-label="Floating music player shortcut"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        transform: `translate3d(${Math.round(position.x)}px, ${Math.round(position.y)}px, 0)`,
      }}
      className={`fixed left-0 top-0 z-[75] w-[340px] max-w-[calc(100vw-24px)] touch-none select-none will-change-transform ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <div
        className={`relative overflow-hidden rounded-[22px] border-[3px] border-[#11131C] bg-gradient-to-br from-[#6366F1] via-[#4B55F6] to-[#7C3AED] text-white shadow-[6px_6px_0px_#11131C] transition-transform duration-150 dark:border-[#FDE047] dark:from-[#3B42C4] dark:via-[#2E2A7A] dark:to-[#5B21B6] dark:shadow-[6px_6px_0px_#06070C] ${
          isDragging ? 'scale-[1.02]' : ''
        }`}
      >
      {/* Subtle Comic Halftone Dots Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px)',
          backgroundSize: '12px 12px',
        }}
      />

      {/* Top Row: Sticker Status + Colorful Dots + Chunky Window Buttons */}
      <div className="relative flex items-center justify-between gap-2 px-3 pt-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border-2 border-[#11131C] px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider shadow-[2px_2px_0px_#11131C] ${
              track.isLive
                ? 'bg-[#F43F5E] text-white'
                : snap.isPlaying
                ? 'bg-[#48E58B] text-[#11131C]'
                : 'bg-[#FDE047] text-[#11131C]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                track.isLive
                  ? 'animate-pulse bg-white'
                  : snap.isPlaying
                  ? 'animate-pulse bg-[#11131C]'
                  : 'bg-[#11131C]'
              }`}
            />
            {track.isLive
              ? 'LIVE ON AIR'
              : snap.isPlaying
              ? 'NOW SPINNING'
              : 'READY TO SPIN'}
          </span>

          <div aria-hidden="true" className="hidden items-center gap-1 sm:flex">
            {ACCENT_DOTS.map((colorClass, idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full border border-[#11131C] ${colorClass} ${
                  snap.isPlaying ? 'animate-bounce' : 'opacity-80'
                }`}
                style={{
                  animationDelay: `${idx * 90}ms`,
                  animationDuration: '1.1s',
                }}
              />
            ))}
          </div>
        </div>

        <div data-no-drag="true" className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenPlayer}
            aria-label="Open full music player"
            title="Open Music Player"
            className="flex h-6 w-6 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#38BDF8] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-none"
          >
            <Maximize2 className="h-3 w-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Collapse shortcut"
            title="Minimize to vinyl"
            className="flex h-6 w-6 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#FDE047] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-none"
          >
            <Minimize2 className="h-3 w-3 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide music shortcut"
            title="Hide shortcut"
            className="flex h-6 w-6 items-center justify-center rounded-lg border-2 border-[#11131C] bg-[#F43F5E] text-white shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-none"
          >
            <X className="h-3.5 w-3.5 stroke-[2.75]" />
          </button>
        </div>
      </div>

      {/* Main Content: Mini Cartoon Turntable + Song Info */}
      <div className="relative flex items-center gap-3 px-3 pb-2.5 pt-2">
        {/* Mini Turntable Platter with Animated Cartoon Tonearm */}
        <button
          type="button"
          data-no-drag="true"
          onClick={onOpenPlayer}
          title="Open Music Player"
          className="relative flex h-[64px] w-[70px] shrink-0 items-center justify-start transition-transform hover:scale-105"
        >
          {/* Vinyl Disc */}
          <div
            className="relative flex h-[60px] w-[60px] items-center justify-center rounded-full border-[2.5px] border-[#11131C] shadow-[3px_3px_0px_#11131C]"
            style={{
              backgroundImage:
                'repeating-radial-gradient(circle, #222840 0px, #222840 2.5px, #101320 3.5px, #101320 5px)',
            }}
          >
            {/* Inner Label / Cover Art */}
            <div
              className={`relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-[#FDE047] bg-[#1E2336] ${
                snap.isPlaying ? 'vosk-spin-vinyl' : ''
              }`}
            >
              {track.artworkUrl ? (
                <img
                  src={track.artworkUrl}
                  alt={track.title}
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Disc3 className="h-5 w-5 text-[#48E58B]" />
              )}
            </div>
            {/* Center Spindle */}
            <span className="pointer-events-none absolute h-2.5 w-2.5 rounded-full border-[1.5px] border-[#11131C] bg-[#FDE047]" />
          </div>

          {/* Animated Cartoon Tonearm */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-0.5 top-0 flex origin-top flex-col items-center transition-transform duration-300 ease-out"
            style={{
              transform: snap.isPlaying ? 'rotate(20deg)' : 'rotate(-6deg)',
            }}
          >
            <span className="h-3.5 w-3.5 rounded-full border-2 border-[#11131C] bg-[#FDE047] shadow-[1px_1px_0px_#11131C]" />
            <span className="-mt-0.5 h-8 w-[3px] rounded-full border border-[#11131C] bg-white" />
            <span className="-mt-0.5 h-2 w-2 rounded-sm border border-[#11131C] bg-[#FF6B9E]" />
          </div>
        </button>

        {/* Track Details & Controls */}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            data-no-drag="true"
            onClick={onOpenPlayer}
            title="Go to Music Player"
            className="block w-full text-left"
          >
            <p className="truncate font-display text-sm font-extrabold leading-tight text-white drop-shadow-[1px_1px_0px_#11131C]">
              {track.title}
            </p>
            <p className="mt-0.5 truncate text-[11px] font-bold text-[#E0E7FF]">
              {track.artist}
            </p>
          </button>

          {/* Chunky Cartoon Control Buttons */}
          <div
            data-no-drag="true"
            className="mt-2 flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => musicDeckEngine.prev()}
              aria-label="Previous track"
              title="Previous"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-all hover:-translate-y-[1px] hover:bg-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
            >
              <SkipBack className="h-3.5 w-3.5 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => musicDeckEngine.togglePlay()}
              aria-label={snap.isPlaying ? 'Pause' : 'Play'}
              title={snap.isPlaying ? 'Pause' : 'Play'}
              className="flex h-8 items-center gap-1 rounded-xl border-2 border-[#11131C] bg-[#48E58B] px-3 text-xs font-extrabold text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-all hover:-translate-y-[1px] hover:bg-[#5CF29B] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
            >
              {snap.isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => musicDeckEngine.next()}
              aria-label="Next track"
              title="Next"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] bg-[#ECEEFF] text-[#11131C] shadow-[2px_2px_0px_#11131C] transition-all hover:-translate-y-[1px] hover:bg-white active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
            >
              <SkipForward className="h-3.5 w-3.5 fill-current" />
            </button>

            <button
              type="button"
              onClick={() =>
                musicDeckEngine.setRepeat(isRepeatOne ? 'off' : 'one')
              }
              aria-pressed={isRepeatOne}
              aria-label={
                isRepeatOne ? 'Disable infinite replay' : 'Enable infinite replay'
              }
              title={isRepeatOne ? 'Replay: Infinite ON' : 'Replay track infinitely'}
              className={`ml-auto flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] transition-all hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                isRepeatOne
                  ? 'bg-[#FDE047] text-[#11131C]'
                  : 'bg-[#ECEEFF]/90 text-[#11131C] hover:bg-white'
              }`}
            >
              <Repeat1 className="h-3.5 w-3.5 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => musicDeckEngine.toggleLike(track)}
              aria-pressed={isLiked}
              aria-label={isLiked ? 'Unlike track' : 'Like track'}
              title={isLiked ? 'Liked!' : 'Like track'}
              className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] transition-all hover:-translate-y-[1px] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none ${
                isLiked
                  ? 'bg-[#FF6B9E] text-white'
                  : 'bg-[#ECEEFF]/90 text-[#11131C] hover:bg-[#FFE4EE]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Chunky Cartoon Seek Bar */}
      <div
        data-no-drag="true"
        className="relative flex items-center gap-2 border-t-2 border-[#11131C] bg-[#181B2C]/65 px-3 py-1.5"
      >
        {!track.isLive && effectiveDuration > 0 ? (
          <>
            <span className="shrink-0 font-mono text-[10px] font-extrabold tabular-nums text-[#FDE047]">
              {formatTime(snap.currentTime)}
            </span>
            <button
              type="button"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.min(
                  1,
                  Math.max(0, (e.clientX - rect.left) / rect.width)
                );
                musicDeckEngine.seek(ratio * effectiveDuration);
              }}
              aria-label="Seek track"
              className="relative h-3 flex-1 cursor-pointer rounded-full border-2 border-[#11131C] bg-[#0F121E]"
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-[#FDE047] via-[#48E58B] to-[#38BDF8] transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#11131C] bg-[#FDE047] shadow-[1px_1px_0px_#11131C]"
                style={{ left: `${progressPct}%` }}
              />
            </button>
            <span className="shrink-0 font-mono text-[10px] font-extrabold tabular-nums text-[#E0E7FF]">
              {formatTime(effectiveDuration)}
            </span>
          </>
        ) : (
          <div className="flex w-full items-center justify-between">
            <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#48E58B]">
              ● Live Radio Stream
            </span>
            <span className="font-mono text-[9px] font-bold text-[#FDE047]">
              Drag anywhere
            </span>
          </div>
        )}
      </div>

      {/* Bottom Volume Slider Row */}
      <div
        data-no-drag="true"
        className="relative flex items-center gap-2 border-t border-white/10 bg-[#141726]/80 px-3 py-1.5"
      >
        <button
          type="button"
          onClick={() => musicDeckEngine.toggleMute()}
          aria-label={effectiveVolume === 0 ? 'Unmute track' : 'Mute track'}
          title={effectiveVolume === 0 ? 'Unmute' : 'Mute'}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#E0E7FF] transition-colors hover:bg-white/10 hover:text-[#FDE047]"
        >
          {effectiveVolume === 0 ? (
            <VolumeX className="h-3.5 w-3.5 text-[#FB7185]" />
          ) : effectiveVolume < 0.5 ? (
            <Volume1 className="h-3.5 w-3.5 text-[#FDE047]" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-[#48E58B]" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={effectiveVolume}
          onChange={(e) => musicDeckEngine.setVolume(Number(e.target.value))}
          aria-label="Music volume"
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-[#0F121E] accent-[#48E58B]"
          style={{
            background: `linear-gradient(to right, #48E58B 0%, #FDE047 ${Math.round(effectiveVolume * 100)}%, #0F121E ${Math.round(effectiveVolume * 100)}%, #0F121E 100%)`,
          }}
        />
        <span className="w-8 shrink-0 text-right font-mono text-[10px] font-extrabold tabular-nums text-[#E0E7FF]">
          {Math.round(effectiveVolume * 100)}%
        </span>
      </div>
      </div>
    </div>
  );
};
