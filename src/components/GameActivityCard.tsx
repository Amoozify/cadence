import React, { useEffect, useState } from 'react';
import { Gamepad2, Monitor } from 'lucide-react';
import { LiveGameActivity } from '../types/voice';

interface GameActivityCardProps {
  activity?: LiveGameActivity | null;
  compact?: boolean;
  styleOverride?: React.CSSProperties;
  textColor?: string;
  subTextColor?: string;
  className?: string;
}

export function formatElapsedPlaytime(startedAtMs: number, nowMs: number): string {
  const totalSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatShortPlaytime(startedAtMs: number, nowMs: number): string {
  const totalMin = Math.max(0, Math.floor((nowMs - startedAtMs) / 60000));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours > 0) {
    return `${hours}h ${mins}m elapsed`;
  }
  if (mins > 0) {
    return `${mins}m elapsed`;
  }
  return 'Just started';
}

export const GameActivityCard: React.FC<GameActivityCardProps> = ({
  activity,
  compact = false,
  styleOverride,
  textColor,
  subTextColor,
  className = '',
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activity?.startedAtMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activity?.startedAtMs, activity?.name]);

  if (!activity || !activity.name) return null;

  const elapsedClock = formatElapsedPlaytime(activity.startedAtMs, nowMs);
  const elapsedLabel = formatShortPlaytime(activity.startedAtMs, nowMs);

  return (
    <div
      style={styleOverride}
      className={`rounded-xl border-2 border-[#11131C] bg-white p-2.5 text-[#11131C] shadow-[2px_2px_0px_#11131C] dark:border-[#323958] dark:bg-[#191D2E] dark:text-[#F1F4FF] dark:shadow-[2px_2px_0px_#06070C] ${className}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-extrabold tracking-tight">
          <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
          <span className="truncate">Playing a game</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#11131C]/20 bg-[#48E58B]/15 px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[#15803D] dark:border-[#48E58B]/30 dark:text-[#48E58B]">
          <Monitor className="h-2.5 w-2.5" />
          PC
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className={`flex shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#4B55F6] via-[#7C3AED] to-[#48E58B] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[1.5px_1.5px_0px_#06070C] ${
            compact ? 'h-11 w-11' : 'h-13 w-13'
          }`}
        >
          <Gamepad2 className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
        </div>

        <div className="min-w-0 flex-1">
          <p
            dir="auto"
            style={textColor ? { color: textColor } : undefined}
            className="truncate font-display text-xs font-extrabold leading-tight text-[#11131C] dark:text-white"
          >
            {activity.name}
          </p>
          <p
            style={subTextColor ? { color: subTextColor } : undefined}
            className="mt-0.5 truncate text-[11px] font-semibold text-[#4B5270] dark:text-[#CBD3F2]"
          >
            {elapsedLabel}
          </p>
          <p className="mt-1 font-mono text-[10px] font-extrabold text-[#15803D] tabular-nums dark:text-[#48E58B]">
            {elapsedClock} elapsed
          </p>
        </div>
      </div>
    </div>
  );
};
