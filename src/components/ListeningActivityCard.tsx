import React, { useEffect, useState } from 'react';
import { Disc3, Music2, Pause, Play, Radio } from 'lucide-react';
import { MusicDeckSnapshot, musicDeckEngine } from '../lib/musicDeckEngine';

interface ListeningActivityCardProps {
  compact?: boolean;
  onOpenMusic?: () => void;
  styleOverride?: React.CSSProperties;
  textColor?: string;
  subTextColor?: string;
  className?: string;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const ListeningActivityCard: React.FC<ListeningActivityCardProps> = ({
  compact = false,
  onOpenMusic,
  styleOverride,
  textColor,
  subTextColor,
  className = '',
}) => {
  const [snap, setSnap] = useState<MusicDeckSnapshot>(() =>
    musicDeckEngine.getSnapshot()
  );
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    return musicDeckEngine.subscribe((next) => setSnap(next));
  }, []);

  const track = snap.currentTrack;

  useEffect(() => {
    setArtFailed(false);
  }, [track?.id, track?.artworkUrl]);

  if (!track) return null;

  const isLive = Boolean(track.isLive);
  const duration = snap.duration > 0 ? snap.duration : track.durationSec || 0;
  const elapsed = Math.min(Math.max(0, snap.currentTime), duration || snap.currentTime);
  const progressPct =
    !isLive && duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 100;

  return (
    <div
      style={styleOverride}
      className={`rounded-xl border-2 border-[#11131C] bg-white p-2.5 text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#191D2E] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] ${className}`}
    >
      {/* Header matching Discord "Listening to ..." */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenMusic?.()}
          className="flex min-w-0 items-center gap-1.5 text-left"
        >
          <span className="truncate text-[11px] font-extrabold tracking-tight">
            {snap.isPlaying ? 'Listening to Vosk Music' : 'Paused on Vosk Music'}
          </span>
          {isLive ? (
            <Radio
              className={`h-3.5 w-3.5 shrink-0 ${
                snap.isPlaying ? 'text-[#22C55E]' : 'text-[#8E98C2]'
              }`}
            />
          ) : (
            <Disc3
              className={`h-3.5 w-3.5 shrink-0 ${
                snap.isPlaying ? 'animate-spin text-[#22C55E]' : 'text-[#8E98C2]'
              }`}
              style={{ animationDuration: '4s' }}
            />
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            musicDeckEngine.togglePlay();
          }}
          aria-label={snap.isPlaying ? 'Pause music' : 'Play music'}
          title={snap.isPlaying ? 'Pause' : 'Play'}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#11131C] bg-[#48E58B] text-[#11131C] shadow-[1.5px_1.5px_0px_#11131C] transition-transform hover:-translate-y-0.5 active:translate-y-0 dark:border-[#07090E]"
        >
          {snap.isPlaying ? (
            <Pause className="h-3 w-3 fill-current" />
          ) : (
            <Play className="ml-0.5 h-3 w-3 fill-current" />
          )}
        </button>
      </div>

      {/* Main row: artwork + title + artist */}
      <button
        type="button"
        onClick={() => onOpenMusic?.()}
        className="group flex w-full items-center gap-2.5 text-left"
      >
        <div
          className={`relative shrink-0 overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#242A42] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[1.5px_1.5px_0px_#06070C] ${
            compact ? 'h-11 w-11' : 'h-13 w-13'
          }`}
        >
          {track.artworkUrl && !artFailed ? (
            <img
              src={track.artworkUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              onError={() => setArtFailed(true)}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#4B55F6] via-[#FF6B9E] to-[#FDE047] text-[#11131C]">
              <Music2 className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p
            dir="auto"
            style={textColor ? { color: textColor } : undefined}
            className="truncate font-display text-xs font-extrabold leading-tight text-[#11131C] group-hover:underline dark:text-white"
          >
            {track.title}
          </p>
          <p
            dir="auto"
            style={subTextColor ? { color: subTextColor } : undefined}
            className="mt-0.5 truncate text-[11px] font-semibold text-[#4B5270] dark:text-[#CBD3F2]"
          >
            {track.artist}
          </p>

          {/* Progress bar + elapsed / duration */}
          <div className="mt-1.5 flex items-center gap-2">
            <span
              style={subTextColor ? { color: subTextColor } : undefined}
              className="shrink-0 font-mono text-[10px] font-bold text-[#4B5270] tabular-nums dark:text-[#9CA6CF]"
            >
              {isLive ? 'LIVE' : formatClock(elapsed)}
            </span>
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full border border-[#11131C]/35 bg-[#DCE0FF] dark:border-white/15 dark:bg-[#2C3352]">
              <div
                className="h-full rounded-full bg-[#48E58B] transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              style={subTextColor ? { color: subTextColor } : undefined}
              className="shrink-0 font-mono text-[10px] font-bold text-[#4B5270] tabular-nums dark:text-[#9CA6CF]"
            >
              {isLive ? 'RADIO' : formatClock(duration)}
            </span>
          </div>
        </div>
      </button>
    </div>
  );
};
