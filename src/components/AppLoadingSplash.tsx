import React, { useEffect, useRef, useState } from 'react';
import {
  ChristmasGarland,
  SantaHatSvg,
  SnowfallOverlay,
} from './ChristmasThemeOverlay';

export const CADENCE_LOGO_SRC =
  '/assets/aistudio/Gemini_Generated_Image_42b3883742c37a97_00a1bc96.png';

const LAST_TIP_STORAGE_KEY = 'cadence_last_splash_tip_idx';

const DID_YOU_KNOW_TIPS = [
  'Happy Holidays! Hop into a voice lounge and turn a snowy winter evening into a great hangout.',
  'Thanks for hanging out with us on Voskchat — grab your friends, launch a game, and share the moment live.',
  'Holiday hangout tip: winter voice chats hit different when someone shares their screen for a festive watch party.',
  'Season’s greetings! Drop a funny holiday GIF or sticker in #general to spark the group chat.',
  'Spending time together is effortless — jump into Chill Lounge to study, vibe to music, or just talk.',
  'Pro hangout move: react with emojis and reply directly to keep chaotic group chats super fun.',
  'Happy Christmas from Voskchat! Every legendary squad night starts with one "anyone on?" message.',
  'Voice rooms feel way livelier when you share your screen and let your friends cheer you on.',
  'Thanks for rolling with Voskchat — send a quick DM to check in on a friend you have not talked to today.',
  'Fun idea: create a private server for your closest crew and share the invite link in seconds.',
  'Good times are better shared: drop favorite clips, memes, photos, or notes right into your server chat.',
  'Thank you for using Voskchat! Make yourself at home, say hi in chat, and enjoy the holiday vibes with your crew.',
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
  christmasMode?: boolean;
}

export const AppLoadingSplash: React.FC<AppLoadingSplashProps> = ({
  onComplete,
  durationMs = 2600,
  maxWaitMs = 4500,
  readyToComplete = true,
  christmasMode = true,
}) => {
  const [tipIndex, setTipIndex] = useState<number>(() => pickDifferentTipIndex());
  const [minElapsed, setMinElapsed] = useState(durationMs <= 0);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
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
  }, [durationMs, maxWaitMs]);

  useEffect(() => {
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
  }, [minElapsed, readyToComplete, maxElapsed]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Voskchat"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-250 ${
        christmasMode
          ? 'bg-gradient-to-b from-[#0A151D] via-[#10212A] to-[#081016]'
          : 'bg-[#14151D]'
      } ${fadingOut ? 'opacity-0' : 'opacity-100'}`}
    >
      {christmasMode && (
        <>
          <ChristmasGarland className="z-10" />
          <SnowfallOverlay zIndexClass="z-0" />
        </>
      )}

      {/* Animated mascot centerpiece */}
      <div className="relative z-10 flex items-center justify-center">
        {christmasMode && (
          <SantaHatSvg className="pointer-events-none absolute -top-7 left-1/2 z-20 h-11 w-14 -translate-x-1/2 rotate-[12deg] drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]" />
        )}
        <div
          className={`flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 bg-white ${
            christmasMode
              ? 'border-[#DC2626] shadow-[0_0_38px_rgba(225,29,72,0.4),0_0_24px_rgba(34,197,94,0.28)]'
              : 'border-[#11131C] shadow-[0_0_36px_rgba(88,101,242,0.45)]'
          }`}
        >
          <img
            src={CADENCE_LOGO_SRC}
            alt="Voskchat mascot"
            className="cadence-mascot-groove h-20 w-20 object-contain select-none"
          />
        </div>
      </div>

      {/* Rotating thank-you & hangout tips */}
      <div className="relative z-10 mt-7 max-w-md space-y-1.5">
        <p
          className={`font-mono text-[11px] font-extrabold tracking-[0.16em] uppercase ${
            christmasMode ? 'text-[#86EFAC]' : 'text-[#8E96B8]'
          }`}
        >
          {christmasMode ? 'Happy Holidays · Did you know' : 'Did you know'}
        </p>
        <p className="min-h-[2.75rem] text-sm leading-relaxed font-semibold text-[#F1F5F9]">
          {DID_YOU_KNOW_TIPS[tipIndex]}
        </p>
      </div>
    </div>
  );
};
