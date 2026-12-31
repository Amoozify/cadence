import React, { useEffect, useRef, useState } from 'react';
import { PixelMascotLogo } from './PixelMascotLogo';

export const CADENCE_LOGO_SRC = '/voskchat-logo.png';

const LAST_TIP_STORAGE_KEY = 'cadence_last_splash_tip_idx';

const DID_YOU_KNOW_TIPS = [
  'Hop into a voice lounge and turn any evening into a great hangout.',
  'Thanks for hanging out with us on Voskchat — grab your friends, launch a game, and share the moment live.',
  'Hangout tip: voice chats hit different when someone shares their screen for a Watch Together session.',
  'Drop a funny GIF or sticker in #general to spark the group chat.',
  'Spending time together is effortless — jump into Chill Lounge to study, vibe to music, or just talk.',
  'Pro hangout move: react with emojis and reply directly to keep chaotic group chats super fun.',
  'Every legendary squad night starts with one "anyone on?" message.',
  'Voice rooms feel way livelier when you share your screen and let your friends cheer you on.',
  'Thanks for rolling with Voskchat — send a quick DM to check in on a friend you have not talked to today.',
  'Fun idea: create a private server for your closest crew and share the invite link in seconds.',
  'Good times are better shared: drop favorite clips, memes, photos, or notes right into your server chat.',
  'Thank you for using Voskchat! Make yourself at home, say hi in chat, and enjoy hanging out with your crew.',
];

function pickDifferentTipIndex(excludeIndex?: number): number {
  if (DID_YOU_KNOW_TIPS.length <= 1) return 0;

  let prevStored = excludeIndex;
  if (prevStored === undefined && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LAST_TIP_STORAGE_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isInteger(parsed)) {
          prevStored = parsed;
        }
      }
    } catch {
      // Ignore storage failures
    }
  }

  let next = Math.floor(Math.random() * DID_YOU_KNOW_TIPS.length);
  if (next === prevStored) {
    next = (next + 1 + Math.floor(Math.random() * (DID_YOU_KNOW_TIPS.length - 1))) % DID_YOU_KNOW_TIPS.length;
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LAST_TIP_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage failures
    }
  }

  return next;
}

interface AppLoadingSplashProps {
  onComplete: () => void;
  durationMs?: number;
  maxWaitMs?: number;
  readyToComplete?: boolean;
  active?: boolean;
}

export const AppLoadingSplash: React.FC<AppLoadingSplashProps> = ({
  onComplete,
  durationMs = 2600,
  maxWaitMs = 4500,
  readyToComplete = true,
  active = true,
}) => {
  const [tipIndex, setTipIndex] = useState<number>(() => pickDifferentTipIndex());
  const [minElapsed, setMinElapsed] = useState(durationMs <= 0);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!active) return;

    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => pickDifferentTipIndex(prev));
    }, 1500);

    const minTimer =
      durationMs > 0
        ? window.setTimeout(() => {
            setMinElapsed(true);
          }, durationMs)
        : null;

    const maxTimer = window.setTimeout(() => {
      setMaxElapsed(true);
    }, Math.max(durationMs, maxWaitMs));

    return () => {
      window.clearInterval(tipTimer);
      if (minTimer !== null) window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [active, durationMs, maxWaitMs]);

  useEffect(() => {
    if (!active) return;
    if (completedRef.current) return;
    if (!((minElapsed && readyToComplete) || maxElapsed)) return;
    completedRef.current = true;
    setFadingOut(true);
    const doneTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, 200);
    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [active, minElapsed, readyToComplete, maxElapsed]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Voskchat"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#14151D] px-6 text-center transition-opacity duration-250 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Animated pixel mascot centerpiece */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        <span
          aria-hidden="true"
          className="vosk-star-twinkle pointer-events-none absolute -left-8 -top-3 h-2 w-2 bg-[#E9D5FF]"
        />
        <span
          aria-hidden="true"
          className="vosk-star-twinkle pointer-events-none absolute -right-7 top-1 h-1.5 w-1.5 bg-[#FDE047] [animation-delay:0.7s]"
        />
        <span
          aria-hidden="true"
          className="vosk-star-twinkle pointer-events-none absolute -right-9 bottom-6 h-2 w-2 bg-[#C084FC] [animation-delay:1.3s]"
        />
        <div className="flex items-center justify-center drop-shadow-[0_0_26px_rgba(168,85,247,0.5)]">
          <PixelMascotLogo size={108} animated />
        </div>
        <div
          aria-hidden="true"
          className="vosk-pixel-shadow mt-1.5 h-2 w-16 rounded-full bg-[#A855F7]/45 blur-[2px]"
        />
      </div>

      {/* Rotating thank-you & hangout tips */}
      <div className="relative z-10 mt-7 max-w-md space-y-1.5">
        <p className="font-mono text-[11px] font-extrabold tracking-[0.16em] text-[#8E96B8] uppercase">
          Did you know
        </p>
        <p className="min-h-[2.75rem] text-sm leading-relaxed font-semibold text-[#F1F5F9]">
          {DID_YOU_KNOW_TIPS[tipIndex]}
        </p>
      </div>
    </div>
  );
};
