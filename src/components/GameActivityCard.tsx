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

interface GameCoverCacheEntry {
  coverUrl: string | null;
  fallbackUrl: string | null;
  proxyUrl: string | null;
  expiresAt: number;
}

const CLIENT_HIT_TTL_MS = 24 * 60 * 60 * 1000;
const CLIENT_MISS_TTL_MS = 60 * 1000;
const gameCoverClientCache = new Map<string, GameCoverCacheEntry>();
const gameCoverInFlight = new Map<string, Promise<GameCoverCacheEntry>>();

function pickInitialStage(entry: GameCoverCacheEntry): 'primary' | 'fallback' | 'proxy' | 'none' {
  if (entry.coverUrl) return 'primary';
  if (entry.fallbackUrl) return 'fallback';
  if (entry.proxyUrl) return 'proxy';
  return 'none';
}

function fetchGameCover(name: string): Promise<GameCoverCacheEntry> {
  const key = name.trim().toLowerCase();
  const cached = gameCoverClientCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached);
  }

  const pending = gameCoverInFlight.get(key);
  if (pending) return pending;

  const req = fetch(`/api/game-cover?name=${encodeURIComponent(name.trim())}`)
    .then(async (res) => {
      if (!res.ok) {
        return {
          coverUrl: null,
          fallbackUrl: null,
          proxyUrl: null,
          expiresAt: Date.now() + CLIENT_MISS_TTL_MS,
        };
      }
      const data = (await res.json()) as {
        coverUrl?: string | null;
        fallbackUrl?: string | null;
        proxyUrl?: string | null;
      };
      const coverUrl =
        typeof data.coverUrl === 'string' && data.coverUrl ? data.coverUrl : null;
      const fallbackUrl =
        typeof data.fallbackUrl === 'string' && data.fallbackUrl ? data.fallbackUrl : null;
      const proxyUrl =
        typeof data.proxyUrl === 'string' && data.proxyUrl ? data.proxyUrl : null;
      return {
        coverUrl,
        fallbackUrl,
        proxyUrl,
        expiresAt: Date.now() + (coverUrl || fallbackUrl || proxyUrl ? CLIENT_HIT_TTL_MS : CLIENT_MISS_TTL_MS),
      };
    })
    .catch(() => ({
      coverUrl: null,
      fallbackUrl: null,
      proxyUrl: null,
      expiresAt: Date.now() + CLIENT_MISS_TTL_MS,
    }))
    .then((entry) => {
      gameCoverClientCache.set(key, entry);
      gameCoverInFlight.delete(key);
      return entry;
    });

  gameCoverInFlight.set(key, req);
  return req;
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
  const [resolvedCover, setResolvedCover] = useState<GameCoverCacheEntry>({
    coverUrl: activity?.coverUrl ?? null,
    fallbackUrl: null,
    proxyUrl: null,
    expiresAt: 0,
  });
  const [imgStage, setImgStage] = useState<'primary' | 'fallback' | 'proxy' | 'none'>(
    activity?.coverUrl ? 'primary' : 'none'
  );

  useEffect(() => {
    if (!activity?.startedAtMs) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activity?.startedAtMs, activity?.name]);

  useEffect(() => {
    if (!activity?.name) {
      setResolvedCover({ coverUrl: null, fallbackUrl: null, proxyUrl: null, expiresAt: 0 });
      setImgStage('none');
      return;
    }

    if (activity.coverUrl) {
      setResolvedCover({
        coverUrl: activity.coverUrl,
        fallbackUrl: null,
        proxyUrl: null,
        expiresAt: Date.now() + CLIENT_HIT_TTL_MS,
      });
      setImgStage('primary');
      return;
    }

    const key = activity.name.trim().toLowerCase();
    const cached = gameCoverClientCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      setResolvedCover(cached);
      setImgStage(pickInitialStage(cached));
      return;
    }

    let cancelled = false;
    setImgStage('none');
    void fetchGameCover(activity.name).then((entry) => {
      if (cancelled) return;
      setResolvedCover(entry);
      setImgStage(pickInitialStage(entry));
    });

    return () => {
      cancelled = true;
    };
  }, [activity?.name, activity?.coverUrl]);

  if (!activity || !activity.name) return null;

  const elapsedClock = formatElapsedPlaytime(activity.startedAtMs, nowMs);
  const elapsedLabel = formatShortPlaytime(activity.startedAtMs, nowMs);

  const activeImgUrl =
    imgStage === 'primary'
      ? resolvedCover.coverUrl
      : imgStage === 'fallback'
      ? resolvedCover.fallbackUrl
      : imgStage === 'proxy'
      ? resolvedCover.proxyUrl
      : null;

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
        {activeImgUrl ? (
          <div
            className={`relative shrink-0 overflow-hidden rounded-xl border-2 border-[#11131C] bg-[#0F1220] shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[1.5px_1.5px_0px_#06070C] ${
              compact ? 'h-12 w-12' : 'h-14 w-14'
            }`}
          >
            <img
              src={activeImgUrl}
              alt={activity.name}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => {
                if (imgStage === 'primary' && resolvedCover.fallbackUrl) {
                  setImgStage('fallback');
                } else if (
                  (imgStage === 'primary' || imgStage === 'fallback') &&
                  resolvedCover.proxyUrl
                ) {
                  setImgStage('proxy');
                } else {
                  setImgStage('none');
                }
              }}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div
            className={`flex shrink-0 items-center justify-center rounded-xl border-2 border-[#11131C] bg-gradient-to-br from-[#4B55F6] via-[#7C3AED] to-[#48E58B] text-white shadow-[1.5px_1.5px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[1.5px_1.5px_0px_#06070C] ${
              compact ? 'h-11 w-11' : 'h-13 w-13'
            }`}
          >
            <Gamepad2 className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
          </div>
        )}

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
