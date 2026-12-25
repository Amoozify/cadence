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

const PIXEL_BULB_PALETTE = [
  { body: '#EF4444', shade: '#B91C1C', shine: '#FECACA', delay: '0s' },
  { body: '#22C55E', shade: '#15803D', shine: '#BBF7D0', delay: '0.4s' },
  { body: '#FACC15', shade: '#CA8A04', shine: '#FEF9C3', delay: '0.8s' },
  { body: '#38BDF8', shade: '#0284C7', shine: '#E0F2FE', delay: '1.2s' },
  { body: '#F472B6', shade: '#BE185D', shine: '#FCE7F3', delay: '0.25s' },
];

const GARLAND_BULBS = Array.from({ length: 18 }, (_, i) => {
  const palette = PIXEL_BULB_PALETTE[i % PIXEL_BULB_PALETTE.length];
  return {
    ...palette,
    delay: `${((i * 0.27) % 1.6).toFixed(2)}s`,
    drop: i % 2 === 0 ? 0 : 2,
  };
});

/** Crisp pixel-art cartoon holiday string lights hanging along the top edge */
export const ChristmasGarland: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none fixed inset-x-0 top-0 z-40 h-7 overflow-hidden ${className}`}
  >
    {/* Stepped pixel-art dark green/ink looping wire cord */}
    <svg
      className="block h-3 w-full"
      viewBox="0 0 180 12"
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
    >
      {/* Top cord backing for crisp cartoon outline */}
      <path
        d="M0 1 H12 V2 H24 V3 H36 V2 H48 V1 H60 V2 H72 V3 H84 V2 H96 V1 H108 V2 H120 V3 H132 V2 H144 V1 H156 V2 H168 V3 H180"
        stroke="#0F172A"
        strokeWidth="3"
        fill="none"
      />
      <path
        d="M0 1 H12 V2 H24 V3 H36 V2 H48 V1 H60 V2 H72 V3 H84 V2 H96 V1 H108 V2 H120 V3 H132 V2 H144 V1 H156 V2 H168 V3 H180"
        stroke="#16A34A"
        strokeWidth="1.5"
        fill="none"
      />
    </svg>

    {/* Pixel-art cartoon light bulbs with dark outlines, sockets & pixel specular dot */}
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-around px-1">
      {GARLAND_BULBS.map((bulb, idx) => (
        <div
          key={idx}
          className={`flex flex-col items-center ${
            idx % 2 === 1 ? 'hidden sm:flex' : 'flex'
          }`}
          style={{ marginTop: `${bulb.drop + 1}px` }}
        >
          <svg
            width="14"
            height="20"
            viewBox="0 0 7 10"
            shapeRendering="crispEdges"
            className="vosk-xmas-bulb"
            style={{ animationDelay: bulb.delay }}
          >
            {/* Wire stem */}
            <rect x="3" y="0" width="1" height="1" fill="#15803D" />
            {/* Dark ink socket */}
            <rect x="2" y="1" width="3" height="2" fill="#11131C" />
            <rect x="2" y="2" width="3" height="1" fill="#475569" />
            {/* Dark pixel outline around bulb body */}
            <rect x="1" y="3" width="5" height="5" fill="#11131C" />
            <rect x="2" y="8" width="3" height="1" fill="#11131C" />
            <rect x="0" y="4" width="1" height="3" fill="#11131C" />
            <rect x="6" y="4" width="1" height="3" fill="#11131C" />
            {/* Bulb main color */}
            <rect x="1" y="4" width="5" height="3" fill={bulb.body} />
            <rect x="2" y="3" width="3" height="5" fill={bulb.body} />
            {/* Bottom/right cartoon shadow pixel */}
            <rect x="4" y="5" width="1" height="2" fill={bulb.shade} />
            <rect x="3" y="7" width="2" height="1" fill={bulb.shade} />
            {/* Crisp 1px specular shine */}
            <rect x="2" y="4" width="1" height="1" fill={bulb.shine} />
            <rect x="2" y="5" width="1" height="1" fill="#FFFFFF" />
          </svg>
        </div>
      ))}
    </div>
  </div>
);

interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  variant: 0 | 1 | 2 | 3;
  tint: string;
}

const SNOW_TINTS = ['#FFFFFF', '#E0F2FE', '#F0F9FF'];

const SNOWFLAKES: SnowflakeSpec[] = Array.from({ length: 38 }, (_, i) => {
  const layer = i % 3; // 0: distant small, 1: mid, 2: near chunky pixel snowflake
  const leftPct = ((i * 37 + 11) % 97) + 1;
  const variant = (i % 4) as 0 | 1 | 2 | 3;
  const size =
    variant === 0
      ? layer === 0
        ? 10
        : layer === 1
        ? 14
        : 18
      : variant === 1
      ? layer === 0
        ? 8
        : layer === 1
        ? 12
        : 15
      : variant === 2
      ? layer === 0
        ? 8
        : layer === 1
        ? 10
        : 12
      : layer === 0
      ? 6
      : layer === 1
      ? 8
      : 10;
  const durationSec =
    layer === 0
      ? 12 + ((i * 11) % 40) / 10
      : layer === 1
      ? 9.2 + ((i * 9) % 32) / 10
      : 7.0 + ((i * 7) % 24) / 10;
  const delaySec = -((i * 2.17) % durationSec);
  const opacity =
    layer === 0
      ? 0.56 + ((i * 3) % 14) / 100
      : layer === 1
      ? 0.74 + ((i * 5) % 14) / 100
      : 0.92;

  return {
    left: `${leftPct}%`,
    size,
    duration: `${durationSec.toFixed(1)}s`,
    delay: `${delaySec.toFixed(1)}s`,
    opacity: Number(opacity.toFixed(2)),
    variant,
    tint: SNOW_TINTS[i % SNOW_TINTS.length],
  };
});

/** Retro 8-bit cartoon pixel-art snowflake SVG sprites (no blurry circles) */
const PixelSnowflakeSvg: React.FC<{ variant: 0 | 1 | 2 | 3; tint: string }> = ({
  variant,
  tint,
}) => {
  if (variant === 0) {
    // Classic 9x9 pixel crystal snowflake with subtle dark outline corners
    return (
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 9 9"
        shapeRendering="crispEdges"
        className="block"
      >
        {/* Subtle dark ink shadow for cartoon pop on light & dark screens */}
        <g fill="#0F172A" fillOpacity="0.28" transform="translate(0,0.45)">
          <rect x="4" y="0" width="1" height="9" />
          <rect x="0" y="4" width="9" height="1" />
          <rect x="1" y="1" width="1" height="1" />
          <rect x="7" y="1" width="1" height="1" />
          <rect x="1" y="7" width="1" height="1" />
          <rect x="7" y="7" width="1" height="1" />
          <rect x="2" y="2" width="1" height="1" />
          <rect x="6" y="2" width="1" height="1" />
          <rect x="2" y="6" width="1" height="1" />
          <rect x="6" y="6" width="1" height="1" />
        </g>
        <g fill={tint}>
          <rect x="4" y="0" width="1" height="9" />
          <rect x="0" y="4" width="9" height="1" />
          <rect x="1" y="1" width="1" height="1" />
          <rect x="7" y="1" width="1" height="1" />
          <rect x="1" y="7" width="1" height="1" />
          <rect x="7" y="7" width="1" height="1" />
          <rect x="2" y="2" width="1" height="1" />
          <rect x="6" y="2" width="1" height="1" />
          <rect x="2" y="6" width="1" height="1" />
          <rect x="6" y="6" width="1" height="1" />
        </g>
        {/* Bright center pixel */}
        <rect x="4" y="4" width="1" height="1" fill="#BAE6FD" />
      </svg>
    );
  }
  if (variant === 1) {
    // 7x7 pixel plus-star flake
    return (
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 7 7"
        shapeRendering="crispEdges"
        className="block"
      >
        <g fill="#0F172A" fillOpacity="0.24" transform="translate(0,0.4)">
          <rect x="3" y="0" width="1" height="7" />
          <rect x="0" y="3" width="7" height="1" />
          <rect x="2" y="2" width="3" height="3" />
        </g>
        <g fill={tint}>
          <rect x="3" y="0" width="1" height="7" />
          <rect x="0" y="3" width="7" height="1" />
          <rect x="2" y="2" width="3" height="3" />
        </g>
        <rect x="3" y="3" width="1" height="1" fill="#BAE6FD" />
      </svg>
    );
  }
  if (variant === 2) {
    // 5x5 pixel diamond flake
    return (
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 5 5"
        shapeRendering="crispEdges"
        className="block"
      >
        <g fill="#0F172A" fillOpacity="0.24" transform="translate(0,0.35)">
          <rect x="2" y="0" width="1" height="5" />
          <rect x="0" y="2" width="5" height="1" />
          <rect x="1" y="1" width="3" height="3" />
        </g>
        <g fill={tint}>
          <rect x="2" y="0" width="1" height="5" />
          <rect x="0" y="2" width="5" height="1" />
          <rect x="1" y="1" width="3" height="3" />
        </g>
      </svg>
    );
  }
  // 4x4 chunky pixel square puff
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 4 4"
      shapeRendering="crispEdges"
      className="block"
    >
      <rect x="0" y="0" width="4" height="4" fill="#11131C" fillOpacity="0.2" />
      <rect x="0.5" y="0.5" width="3" height="3" fill={tint} />
    </svg>
  );
};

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
        className="vosk-snowflake absolute -top-6 block"
        style={{
          left: flake.left,
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          animationDuration: flake.duration,
          animationDelay: flake.delay,
        }}
      >
        <PixelSnowflakeSvg variant={flake.variant} tint={flake.tint} />
      </span>
    ))}
  </div>
);
