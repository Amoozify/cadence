import React from 'react';
import { AppWorldThemeId } from '../utils/voskPlus';

interface AppWorldThemeOverlayProps {
  themeId: AppWorldThemeId;
}

export const AppWorldThemeOverlay: React.FC<AppWorldThemeOverlayProps> = ({
  themeId,
}) => {
  if (themeId === 'default') return null;

  if (themeId === 'cyberpunk') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Top neon HUD trim */}
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00F0FF] via-[#FF007A] to-[#FCEE0A] shadow-[0_0_14px_rgba(0,240,255,0.65)]" />

        {/* Corner HUD brackets */}
        <div className="absolute left-3 top-3 h-7 w-7 border-l-2 border-t-2 border-[#00F0FF]/55" />
        <div className="absolute right-3 top-3 h-7 w-7 border-r-2 border-t-2 border-[#FCEE0A]/55" />
        <div className="absolute bottom-3 left-3 h-7 w-7 border-b-2 border-l-2 border-[#FF007A]/50" />
        <div className="absolute bottom-3 right-3 h-7 w-7 border-b-2 border-r-2 border-[#00F0FF]/55" />

        {/* Soft ambient corner glows */}
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#00F0FF]/12 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#FF007A]/12 blur-3xl" />

        {/* Traveling laser scan beam */}
        <div className="absolute inset-x-0 top-0 h-20 animate-[vosk-world-scan_10s_linear_infinite] bg-gradient-to-b from-transparent via-[#00F0FF]/10 to-transparent" />
      </div>
    );
  }

  if (themeId === 'gtavi') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Top Miami dusk ribbon */}
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF4DA6] via-[#FF9F43] to-[#38BDF8] shadow-[0_0_14px_rgba(255,77,166,0.6)]" />

        {/* Sunset haze */}
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#FF4DA6]/14 blur-3xl" />
        <div className="absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-[#FF9F43]/14 blur-3xl" />

        {/* Stylized Retro Sun + Palm Tree Silhouette at bottom-right */}
        <svg
          viewBox="0 0 220 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute bottom-0 right-4 h-40 w-48 opacity-30 dark:opacity-40"
        >
          <defs>
            <linearGradient id="vice-sun" x1="120" y1="28" x2="120" y2="148" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="50%" stopColor="#FF9F43" />
              <stop offset="100%" stopColor="#FF4DA6" />
            </linearGradient>
          </defs>
          <circle cx="148" cy="108" r="54" fill="url(#vice-sun)" />
          <rect x="86" y="102" width="124" height="5" fill="#1A0B2E" />
          <rect x="86" y="114" width="124" height="6" fill="#1A0B2E" />
          <rect x="86" y="128" width="124" height="7" fill="#1A0B2E" />
          <rect x="86" y="143" width="124" height="9" fill="#1A0B2E" />
          {/* Palm trunk + fronds */}
          <path
            d="M112 180C115 144 123 114 136 86"
            stroke="#0F071A"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M136 86C112 72 88 76 74 92C95 86 116 86 136 86ZM136 86C118 62 96 54 78 58C100 64 119 72 136 86ZM136 86C150 62 174 56 192 64C171 67 154 74 136 86ZM136 86C162 76 184 86 196 104C176 94 156 89 136 86Z"
            fill="#0F071A"
          />
        </svg>
      </div>
    );
  }

  if (themeId === 'halloween') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Top pumpkin & spectral trim */}
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF6B1A] via-[#9D4EDD] to-[#FF6B1A] shadow-[0_0_14px_rgba(255,107,26,0.65)]" />

        {/* Corner Webs */}
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute left-0 top-0 h-28 w-28 opacity-35"
        >
          <path
            d="M0 0L110 30M0 0L90 68M0 0L58 102M0 0L22 115M25 6C23 19 16 29 5 34M52 14C46 37 32 54 11 65M82 22C71 54 50 78 18 93"
            stroke="#E9D5FF"
            strokeWidth="1.5"
          />
        </svg>
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute right-0 top-0 h-28 w-28 -scale-x-100 opacity-35"
        >
          <path
            d="M0 0L110 30M0 0L90 68M0 0L58 102M0 0L22 115M25 6C23 19 16 29 5 34M52 14C46 37 32 54 11 65M82 22C71 54 50 78 18 93"
            stroke="#E9D5FF"
            strokeWidth="1.5"
          />
        </svg>

        {/* Drifting Bats */}
        <svg
          viewBox="0 0 48 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute left-[14%] top-12 h-6 w-12 animate-[vosk-world-bat_7s_ease-in-out_infinite] text-[#C084FC]/60"
        >
          <path
            d="M24 14C20 8 11 4 2 8C7 11 8 15 6 19C12 16 17 16 21 19L24 22L27 19C31 16 36 16 42 19C40 15 41 11 46 8C37 4 28 8 24 14Z"
            fill="currentColor"
          />
        </svg>
        <svg
          viewBox="0 0 48 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute right-[18%] top-20 h-5 w-10 animate-[vosk-world-bat_9s_ease-in-out_infinite_1.5s] text-[#FF6B1A]/60"
        >
          <path
            d="M24 14C20 8 11 4 2 8C7 11 8 15 6 19C12 16 17 16 21 19L24 22L27 19C31 16 36 16 42 19C40 15 41 11 46 8C37 4 28 8 24 14Z"
            fill="currentColor"
          />
        </svg>

        {/* Floating Warm Embers */}
        <span className="absolute bottom-6 left-[20%] h-2.5 w-2.5 animate-[vosk-world-ember_6s_ease-in-out_infinite] rounded-full bg-[#FF6B1A]/75 blur-[1px]" />
        <span className="absolute bottom-10 left-[54%] h-2 w-2 animate-[vosk-world-ember_7.5s_ease-in-out_infinite_1.2s] rounded-full bg-[#F59E0B]/70 blur-[1px]" />
        <span className="absolute bottom-4 right-[22%] h-2.5 w-2.5 animate-[vosk-world-ember_5.5s_ease-in-out_infinite_2s] rounded-full bg-[#A855F7]/70 blur-[1px]" />
      </div>
    );
  }

  if (themeId === 'matrix') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00FF87] via-[#10B981] to-[#34D399] shadow-[0_0_14px_rgba(0,255,135,0.65)]" />
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#00FF87]/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#10B981]/12 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-24 animate-[vosk-world-scan_9s_linear_infinite] bg-gradient-to-b from-transparent via-[#00FF87]/10 to-transparent" />
      </div>
    );
  }

  if (themeId === 'purple_glass') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -left-32 -top-28 h-[420px] w-[420px] rounded-full bg-[#7C3AED]/28 blur-[110px]" />
        <div className="absolute right-[-100px] top-[12%] h-[460px] w-[460px] rounded-full bg-[#A855F7]/22 blur-[120px]" />
        <div className="absolute bottom-[-120px] left-[28%] h-[420px] w-[520px] rounded-full bg-[#4F46E5]/24 blur-[120px]" />
        <div className="absolute bottom-[8%] right-[14%] h-[280px] w-[280px] rounded-full bg-[#EC4899]/16 blur-[100px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C4B5FD]/45 to-transparent" />
      </div>
    );
  }

  const AMBIENT_OVERLAYS: Record<
    Exclude<
      AppWorldThemeId,
      'default' | 'cyberpunk' | 'gtavi' | 'halloween' | 'matrix' | 'purple_glass'
    >,
    { ribbon: string; glowA: string; glowB: string; shadow: string }
  > = {
    crimson: {
      ribbon: 'from-[#E11D48] via-[#FB7185] to-[#F97316]',
      glowA: 'bg-[#F43F5E]/12',
      glowB: 'bg-[#F97316]/12',
      shadow: 'shadow-[0_0_14px_rgba(244,63,94,0.6)]',
    },
    aurora: {
      ribbon: 'from-[#2DD4BF] via-[#38BDF8] to-[#818CF8]',
      glowA: 'bg-[#2DD4BF]/14',
      glowB: 'bg-[#818CF8]/14',
      shadow: 'shadow-[0_0_14px_rgba(45,212,191,0.6)]',
    },
    solar: {
      ribbon: 'from-[#D97706] via-[#FBBF24] to-[#FDE047]',
      glowA: 'bg-[#F59E0B]/14',
      glowB: 'bg-[#FDE047]/10',
      shadow: 'shadow-[0_0_14px_rgba(245,158,11,0.58)]',
    },
    sakura: {
      ribbon: 'from-[#EC4899] via-[#F9A8D4] to-[#F43F5E]',
      glowA: 'bg-[#F472B6]/15',
      glowB: 'bg-[#FB7185]/12',
      shadow: 'shadow-[0_0_14px_rgba(236,72,153,0.55)]',
    },
    ocean: {
      ribbon: 'from-[#0284C7] via-[#38BDF8] to-[#2DD4BF]',
      glowA: 'bg-[#0EA5E9]/14',
      glowB: 'bg-[#2DD4BF]/12',
      shadow: 'shadow-[0_0_14px_rgba(14,165,233,0.58)]',
    },
    lavender: {
      ribbon: 'from-[#7E22CE] via-[#C084FC] to-[#818CF8]',
      glowA: 'bg-[#A855F7]/14',
      glowB: 'bg-[#818CF8]/12',
      shadow: 'shadow-[0_0_14px_rgba(168,85,247,0.58)]',
    },
    mocha: {
      ribbon: 'from-[#92400E] via-[#C27848] to-[#E6B89C]',
      glowA: 'bg-[#C27848]/14',
      glowB: 'bg-[#D97706]/10',
      shadow: 'shadow-[0_0_14px_rgba(194,120,72,0.5)]',
    },
  };

  const ambient = AMBIENT_OVERLAYS[themeId];
  if (!ambient) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <div
        className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${ambient.ribbon} ${ambient.shadow}`}
      />
      <div
        className={`absolute -left-24 -top-24 h-72 w-72 rounded-full blur-3xl ${ambient.glowA}`}
      />
      <div
        className={`absolute -bottom-24 -right-24 h-72 w-72 rounded-full blur-3xl ${ambient.glowB}`}
      />
    </div>
  );
};
