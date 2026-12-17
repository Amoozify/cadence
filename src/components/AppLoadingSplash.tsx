import React, { useEffect, useRef, useState } from 'react';

export const CADENCE_LOGO_SRC =
  '/assets/aistudio/Gemini_Generated_Image_42b3883742c37a97_00a1bc96.png';

const LAST_TIP_STORAGE_KEY = 'cadence_last_splash_tip_idx';

const DID_YOU_KNOW_TIPS = [
  'Thank you for using Voskchat! Hop into a voice lounge and turn a quiet evening into a great hangout.',
  'Thanks for hanging out with us on Voskchat — grab your friends, launch a game, and share the moment live.',
  'Hangout tip: late-night voice chats hit different when someone shares their screen for a group watch party.',
  'Thank you for choosing our service! Drop a funny GIF or sticker in #general to spark the group chat.',
  'Spending time together is effortless — jump into Chill Lounge to study, vibe to music, or just talk.',
  'Pro hangout move: react with emojis and reply directly to keep chaotic group chats super fun.',
  'Thank you for being part of Voskchat! Every legendary squad night starts with one "anyone on?" message.',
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
}

export const AppLoadingSplash: React.FC<AppLoadingSplashProps> = ({
  onComplete,
  durationMs = 2600,
}) => {
  const [tipIndex, setTipIndex] = useState<number>(() => pickDifferentTipIndex());
  const [fadingOut, setFadingOut] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => pickDifferentTipIndex(prev));
    }, 1500);

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, Math.max(400, durationMs - 260));

    const doneTimer = window.setTimeout(() => {
      onCompleteRef.current();
    }, durationMs);

    return () => {
      window.clearInterval(tipTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Voskchat"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#14151D] px-6 text-center transition-opacity duration-250 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Animated mascot centerpiece without orbiting ring */}
      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#11131C] bg-white shadow-[0_0_36px_rgba(88,101,242,0.45)]">
        <img
          src={CADENCE_LOGO_SRC}
          alt="Voskchat mascot"
          className="cadence-mascot-groove h-20 w-20 object-contain select-none"
        />
      </div>

      {/* Rotating thank-you & hangout tips */}
      <div className="mt-7 max-w-md space-y-1.5">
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
