import React from 'react';

const CHRISTMAS_STORAGE_KEY = 'cadence_christmas_mode';

export function getInitialChristmasMode(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(CHRISTMAS_STORAGE_KEY);
    if (saved === 'off' || saved === 'false') return false;
    if (saved === 'on' || saved === 'true') return true;
  } catch {
    // Ignore storage failures
  }
  return true;
}

export function applyChristmasMode(enabled: boolean): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (enabled) {
      root.classList.add('christmas');
    } else {
      root.classList.remove('christmas');
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CHRISTMAS_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
      // Ignore storage failures
    }
  }
}

export const SantaHatSvg: React.FC<{ className?: string }> = ({
  className = 'h-7 w-7',
}) => (
  <svg
    viewBox="0 0 64 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Red hat body */}
    <path
      d="M12 34C14 19 25 9 39 10C46 10.5 52 15 54 22C50 20 45 21 43 25C41 29 43 32 45 34H12Z"
      fill="#E11D48"
      stroke="#11131C"
      strokeWidth="3.2"
      strokeLinejoin="round"
    />
    {/* Subtle highlight */}
    <path
      d="M21 25C23 18 29 14 36 14.5"
      stroke="#FB7185"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    {/* White fluffy brim */}
    <rect
      x="8"
      y="31"
      width="39"
      height="11"
      rx="5.5"
      fill="#FFFFFF"
      stroke="#11131C"
      strokeWidth="3.2"
    />
    {/* Pom-pom */}
    <circle
      cx="52.5"
      cy="24.5"
      r="6.5"
      fill="#FFFFFF"
      stroke="#11131C"
      strokeWidth="3.2"
    />
  </svg>
);

const GARLAND_BULBS = [
  { color: '#EF4444', glow: 'rgba(239,68,68,0.65)', delay: '0s' },
  { color: '#22C55E', glow: 'rgba(34,197,94,0.65)', delay: '0.45s' },
  { color: '#FACC15', glow: 'rgba(250,204,21,0.65)', delay: '0.9s' },
  { color: '#38BDF8', glow: 'rgba(56,189,248,0.65)', delay: '1.35s' },
  { color: '#EF4444', glow: 'rgba(239,68,68,0.65)', delay: '0.3s' },
  { color: '#22C55E', glow: 'rgba(34,197,94,0.65)', delay: '0.75s' },
  { color: '#FACC15', glow: 'rgba(250,204,21,0.65)', delay: '1.2s' },
  { color: '#38BDF8', glow: 'rgba(56,189,248,0.65)', delay: '1.65s' },
  { color: '#EF4444', glow: 'rgba(239,68,68,0.65)', delay: '0.2s' },
  { color: '#22C55E', glow: 'rgba(34,197,94,0.65)', delay: '0.65s' },
  { color: '#FACC15', glow: 'rgba(250,204,21,0.65)', delay: '1.1s' },
  { color: '#38BDF8', glow: 'rgba(56,189,248,0.65)', delay: '1.5s' },
  { color: '#EF4444', glow: 'rgba(239,68,68,0.65)', delay: '0.4s' },
  { color: '#22C55E', glow: 'rgba(34,197,94,0.65)', delay: '0.85s' },
  { color: '#FACC15', glow: 'rgba(250,204,21,0.65)', delay: '1.3s' },
  { color: '#38BDF8', glow: 'rgba(56,189,248,0.65)', delay: '1.75s' },
];

export const ChristmasGarland: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none fixed inset-x-0 top-0 z-40 flex h-3.5 items-start justify-around overflow-hidden px-3 ${className}`}
  >
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[#14532D]/70 dark:bg-[#22C55E]/35" />
    {GARLAND_BULBS.map((bulb, idx) => (
      <div
        key={idx}
        className={`flex flex-col items-center ${
          idx % 2 === 1 ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <span className="h-1 w-1.5 rounded-t-sm bg-[#11131C]/80 dark:bg-[#334155]" />
        <span
          className="vosk-xmas-bulb h-2.5 w-2 rounded-full border border-[#11131C]/70"
          style={{
            backgroundColor: bulb.color,
            boxShadow: `0 2px 8px ${bulb.glow}`,
            animationDelay: bulb.delay,
          }}
        />
      </div>
    ))}
  </div>
);

interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
}

const SNOWFLAKES: SnowflakeSpec[] = [
  { left: '4%', size: 4, duration: '11s', delay: '-2s', opacity: 0.45 },
  { left: '11%', size: 3, duration: '14s', delay: '-7s', opacity: 0.35 },
  { left: '18%', size: 5, duration: '12.5s', delay: '-4s', opacity: 0.5 },
  { left: '26%', size: 3.5, duration: '15s', delay: '-9s', opacity: 0.35 },
  { left: '34%', size: 4.5, duration: '10.5s', delay: '-1s', opacity: 0.45 },
  { left: '42%', size: 3, duration: '13.5s', delay: '-6s', opacity: 0.3 },
  { left: '50%', size: 5, duration: '12s', delay: '-10s', opacity: 0.45 },
  { left: '58%', size: 3.5, duration: '14.5s', delay: '-3s', opacity: 0.35 },
  { left: '66%', size: 4.5, duration: '11.5s', delay: '-8s', opacity: 0.45 },
  { left: '74%', size: 3, duration: '15.5s', delay: '-5s', opacity: 0.35 },
  { left: '82%', size: 5, duration: '12s', delay: '-11s', opacity: 0.45 },
  { left: '90%', size: 3.5, duration: '13.5s', delay: '-2.5s', opacity: 0.4 },
  { left: '96%', size: 4, duration: '11s', delay: '-6.5s', opacity: 0.4 },
];

export const SnowfallOverlay: React.FC<{ zIndexClass?: string }> = ({
  zIndexClass = 'z-30',
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none fixed inset-0 overflow-hidden ${zIndexClass}`}
  >
    {SNOWFLAKES.map((flake, idx) => (
      <span
        key={idx}
        className="vosk-snowflake absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.75)] dark:bg-[#E2F1FF]"
        style={{
          left: flake.left,
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          animationDuration: flake.duration,
          animationDelay: flake.delay,
        }}
      />
    ))}
  </div>
);
