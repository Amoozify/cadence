import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  GripVertical,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { MusicDeckSnapshot, musicDeckEngine } from '../lib/musicDeckEngine';

interface FloatingMusicWidgetProps {
  visible: boolean;
  onOpenPlayer: () => void;
}

interface WidgetPosition {
  x: number;
  y: number;
}

const POS_STORAGE_KEY = 'voskchat_floating_music_pos_v1';
const COLLAPSED_STORAGE_KEY = 'voskchat_floating_music_collapsed_v1';
const EXPANDED_WIDTH = 312;
const EXPANDED_HEIGHT = 96;
const COLLAPSED_SIZE = 58;
const VIEWPORT_MARGIN = 12;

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
      x: window.innerWidth - width - 20,
      y: window.innerHeight - height - 20,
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

export const FloatingMusicWidget: React.FC<FloatingMusicWidgetProps> = ({
  visible,
  onOpenPlayer,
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
  const [dismissedTrackKey, setDismissedTrackKey] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const positionRef = useRef(position);
  positionRef.current = position;

  useEffect(() => {
    return musicDeckEngine.subscribe((next) => {
      setSnap(next);
    });
  }, []);

  // Re-show shortcut automatically when a new track starts or user returns from Music Player
  const currentTrackKey = snap.currentTrack
    ? `${snap.currentTrack.id}`
    : null;
  useEffect(() => {
    if (!currentTrackKey) {
      setDismissedTrackKey(null);
    } else if (dismissedTrackKey && dismissedTrackKey !== currentTrackKey) {
      setDismissedTrackKey(null);
    }
  }, [currentTrackKey, dismissedTrackKey]);

  useEffect(() => {
    if (!visible) return;
    // Clamp immediately when becoming visible or switching collapsed/expanded size
    const rect = cardRef.current?.getBoundingClientRect();
    const width = rect?.width || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_WIDTH);
    const height = rect?.height || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_HEIGHT);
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Do not start dragging from interactive controls
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-drag="true"]')) return;

    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: positionRef.current.x,
      originY: positionRef.current.y,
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
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      state.moved = true;
    }
    const rect = cardRef.current?.getBoundingClientRect();
    const width = rect?.width || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_WIDTH);
    const height =
      rect?.height || (isCollapsed ? COLLAPSED_SIZE : EXPANDED_HEIGHT);
    const nextPos = clampPosition(
      { x: state.originX + dx, y: state.originY + dy },
      width,
      height
    );
    setPosition(nextPos);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    const wasMoved = state.moved;
    dragStateRef.current = null;
    setIsDragging(false);

    if (wasMoved) {
      persistPosition(positionRef.current);
    } else if (isCollapsed) {
      toggleCollapsed();
    }
  };

  const track = snap.currentTrack;
  if (!visible || !track || (currentTrackKey && dismissedTrackKey === currentTrackKey)) {
    return null;
  }

  const effectiveDuration = track.isLive ? 0 : snap.duration || track.durationSec || 0;
  const progressPct =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (snap.currentTime / effectiveDuration) * 100))
      : 0;

  if (isCollapsed) {
    return (
      <div
        ref={cardRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        }}
        title={`${track.title} — Drag to move · Click to expand`}
        aria-label={`Now playing shortcut: ${track.title}`}
        className={`fixed left-0 top-0 z-[75] flex h-[58px] w-[58px] touch-none select-none items-center justify-center rounded-full border-2 border-[#11131C] bg-gradient-to-br from-[#10B981] via-[#34D399] to-[#48E58B] p-1 shadow-[4px_4px_0px_#11131C] transition-shadow dark:border-[#48E58B] dark:shadow-[4px_4px_0px_#06070C] ${
          isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
        }`}
      >
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[#11131C] bg-[#11131C]">
          {track.artworkUrl ? (
            <img
              src={track.artworkUrl}
              alt={track.title}
              draggable={false}
              className={`h-full w-full object-cover ${
                snap.isPlaying ? 'vosk-spin-vinyl' : ''
              }`}
            />
          ) : (
            <Disc3
              className={`h-6 w-6 text-[#48E58B] ${
                snap.isPlaying ? 'vosk-spin-vinyl' : ''
              }`}
            />
          )}
          <span className="pointer-events-none absolute h-2.5 w-2.5 rounded-full border border-[#11131C] bg-[#FDE047]" />
        </div>
        {snap.isPlaying && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center gap-[1.5px] rounded-full border-[1.5px] border-[#11131C] bg-[#11131C] px-1"
          >
            <span
              className="h-2 w-[2px] rounded-sm bg-[#48E58B] vosk-eq-bar"
              style={{ animationDuration: '0.62s' }}
            />
            <span
              className="h-2 w-[2px] rounded-sm bg-[#48E58B] vosk-eq-bar"
              style={{ animationDelay: '160ms', animationDuration: '0.52s' }}
            />
          </span>
        )}
      </div>
    );
  }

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
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
      }}
      className={`fixed left-0 top-0 z-[75] w-[312px] max-w-[calc(100vw-24px)] touch-none select-none overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br from-[#F5F6FF] via-[#E5E9FF] to-[#DCFCE7]/90 text-[#11131C] shadow-[4px_4px_0px_#11131C] transition-shadow dark:border-[#4B55F6] dark:from-[#1B1F38] dark:via-[#171B2E] dark:to-[#122620] dark:text-[#F1F4FF] dark:shadow-[4px_4px_0px_#06070C] ${
        isDragging ? 'cursor-grabbing ring-2 ring-[#48E58B]' : 'cursor-grab'
      }`}
    >
      <div className="flex items-center gap-2.5 p-2.5 pb-2">
        {/* Subtle Drag Grip */}
        <div
          aria-hidden="true"
          className="flex shrink-0 items-center text-[#4B5270]/60 dark:text-[#8E98C2]/60"
        >
          <GripVertical className="h-4 w-4" />
        </div>

        {/* Spinning Mini Vinyl / Cover */}
        <button
          type="button"
          data-no-drag="true"
          onClick={onOpenPlayer}
          title="Open Music Player"
          className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] bg-[#11131C] shadow-[2px_2px_0px_#11131C] transition-transform hover:scale-105 dark:border-[#48E58B]/80 dark:shadow-[2px_2px_0px_#06070C]"
        >
          {track.artworkUrl ? (
            <img
              src={track.artworkUrl}
              alt={track.title}
              draggable={false}
              className={`h-full w-full object-cover ${
                snap.isPlaying ? 'vosk-spin-vinyl' : ''
              }`}
            />
          ) : (
            <Disc3
              className={`h-6 w-6 text-[#48E58B] ${
                snap.isPlaying ? 'vosk-spin-vinyl' : ''
              }`}
            />
          )}
          <span className="pointer-events-none absolute h-2.5 w-2.5 rounded-full border border-[#11131C] bg-[#FDE047]" />
        </button>

        {/* Track Title & Artist */}
        <button
          type="button"
          data-no-drag="true"
          onClick={onOpenPlayer}
          title="Go to Music Player"
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-center gap-1.5">
            <p className="truncate font-display text-xs font-extrabold leading-tight">
              {track.title}
            </p>
            {track.isLive && (
              <span className="shrink-0 rounded border border-[#11131C] bg-[#F43F5E] px-1 py-0.5 font-mono text-[8px] font-extrabold leading-none text-white">
                LIVE
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            {snap.isPlaying && (
              <span className="flex h-2.5 shrink-0 items-end gap-[1.5px]">
                <span
                  className="h-full w-[2px] rounded-sm bg-[#16A34A] dark:bg-[#48E58B] vosk-eq-bar"
                  style={{ animationDuration: '0.62s' }}
                />
                <span
                  className="h-full w-[2px] rounded-sm bg-[#16A34A] dark:bg-[#48E58B] vosk-eq-bar"
                  style={{ animationDelay: '160ms', animationDuration: '0.52s' }}
                />
                <span
                  className="h-full w-[2px] rounded-sm bg-[#16A34A] dark:bg-[#48E58B] vosk-eq-bar"
                  style={{ animationDelay: '280ms', animationDuration: '0.72s' }}
                />
              </span>
            )}
            <p className="truncate text-[11px] font-semibold text-[#4B5270] dark:text-[#A5B0D8]">
              {track.artist}
            </p>
          </div>
        </button>

        {/* Window Controls: Open / Collapse / Hide */}
        <div
          data-no-drag="true"
          className="flex shrink-0 flex-col items-end gap-0.5 self-start"
        >
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onOpenPlayer}
              aria-label="Open full music player"
              title="Open Music Player"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#3B4260] transition-colors hover:bg-[#11131C]/10 hover:text-[#11131C] dark:text-[#A5B0D8] dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Collapse shortcut"
              title="Minimize to disc"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#3B4260] transition-colors hover:bg-[#11131C]/10 hover:text-[#11131C] dark:text-[#A5B0D8] dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Minimize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDismissedTrackKey(currentTrackKey)}
              aria-label="Hide music shortcut"
              title="Hide shortcut"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#3B4260] transition-colors hover:bg-[#FFE4E8] hover:text-[#E11D48] dark:text-[#A5B0D8] dark:hover:bg-[#3A1924] dark:hover:text-[#FB7185]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Playback Bar + Controls */}
      <div
        data-no-drag="true"
        className="flex items-center justify-between gap-2 border-t-[1.5px] border-[#11131C]/15 bg-white/50 px-3 py-1.5 dark:border-white/10 dark:bg-black/20"
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => musicDeckEngine.prev()}
            aria-label="Previous track"
            title="Previous"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#11131C]/20 bg-white/80 text-[#11131C] transition-transform hover:bg-white active:translate-y-[1px] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3554]"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => musicDeckEngine.togglePlay()}
            aria-label={snap.isPlaying ? 'Pause' : 'Play'}
            title={snap.isPlaying ? 'Pause' : 'Play'}
            className="flex h-7 w-9 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:bg-[#34D87B] active:translate-y-[1px] dark:border-[#07090E] dark:shadow-[1.5px_1.5px_0px_#06070C]"
          >
            {snap.isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" />
            )}
          </button>
          <button
            type="button"
            onClick={() => musicDeckEngine.next()}
            aria-label="Next track"
            title="Next"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[#11131C]/20 bg-white/80 text-[#11131C] transition-transform hover:bg-white active:translate-y-[1px] dark:border-[#353D5E] dark:bg-[#242A42] dark:text-[#F1F4FF] dark:hover:bg-[#2E3554]"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Seekable Progress */}
        {!track.isLive && effectiveDuration > 0 ? (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="shrink-0 font-mono text-[10px] font-bold tabular-nums text-[#4B5270] dark:text-[#A5B0D8]">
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
              className="group relative h-2.5 flex-1 cursor-pointer overflow-hidden rounded-full border border-[#11131C]/35 bg-[#C4CBFF]/70 dark:border-[#353D5E] dark:bg-[#242A42]"
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-[#4B55F6] to-[#48E58B] transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </button>
            <span className="shrink-0 font-mono text-[10px] font-bold tabular-nums text-[#4B5270] dark:text-[#A5B0D8]">
              {formatTime(effectiveDuration)}
            </span>
          </div>
        ) : (
          <span className="font-mono text-[10px] font-extrabold uppercase tracking-wide text-[#16A34A] dark:text-[#48E58B]">
            Live Stream
          </span>
        )}
      </div>
    </div>
  );
};
