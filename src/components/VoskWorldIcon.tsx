import React from 'react';
import { CADENCE_LOGO_SRC } from './AppLoadingSplash';

interface VoskWorldIconProps {
  className?: string;
  active?: boolean;
}

/**
 * Miniature cartoon open-world planet with the Vosk logo perched at its core.
 * Used in the ServerRail in place of the removed YouTube button.
 */
export const VoskWorldIcon: React.FC<VoskWorldIconProps> = ({
  className = 'h-full w-full',
  active = false,
}) => {
  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-[inherit] ${className}`}
      aria-hidden="true"
    >
      {/* Sky & cartoon planet SVG backdrop */}
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="vwSky" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" fill="url(#vwSky)" />

        {/* Tiny sun sparkle */}
        <circle cx="9" cy="10" r="3.2" fill="#FDE047" stroke="#11131C" strokeWidth="1.2" />

        {/* Little cartoon clouds */}
        <path
          d="M31 12.5C31 11.1 32.1 10 33.5 10C34.1 10 34.7 10.2 35.1 10.6C35.5 9.7 36.4 9 37.5 9C39 9 40.2 10.2 40.2 11.7C41.2 11.8 42 12.6 42 13.6C42 14.7 41.1 15.5 40 15.5H33C31.9 15.5 31 14.6 31 13.5V12.5Z"
          fill="#FFFFFF"
          stroke="#11131C"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Cartoon open-world island horizon */}
        <path
          d="M-4 33C4 26 15 24 24 24C33 24 44 26 52 33V52H-4V33Z"
          fill="#48E58B"
          stroke="#11131C"
          strokeWidth="1.8"
        />
        {/* Lighter grass ridge */}
        <path
          d="M2 31C8 27 16 25.5 24 25.5C32 25.5 40 27 46 31"
          stroke="#86EFAC"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.7"
        />
        {/* Winding dirt path */}
        <path
          d="M20 48C21 41 25 38 24 31C23.5 28 24 26 24 26C25 27 27 29.5 27 33C27 38.5 31 41.5 31 48H20Z"
          fill="#FDE68A"
          stroke="#11131C"
          strokeWidth="1.1"
        />
        {/* Mini cartoon trees */}
        <circle cx="9.5" cy="33.5" r="4.2" fill="#22C55E" stroke="#11131C" strokeWidth="1.2" />
        <circle cx="38.5" cy="34.5" r="3.8" fill="#16A34A" stroke="#11131C" strokeWidth="1.2" />

        {/* Orbital world ring */}
        <ellipse
          cx="24"
          cy="24"
          rx="19.5"
          ry="8.2"
          transform="rotate(-18 24 24)"
          stroke={active ? '#FDE047' : '#FFFFFF'}
          strokeWidth="1.8"
          strokeDasharray="4 3"
          opacity="0.92"
        />
      </svg>

      {/* Center Vosk Logo Emblem */}
      <span
        className={`relative z-10 flex h-[26px] w-[26px] items-center justify-center rounded-full border-[1.8px] border-[#11131C] bg-white shadow-[0_2px_0_#11131C] transition-transform duration-200 ${
          active ? 'scale-105' : 'group-hover:scale-105'
        }`}
      >
        <img
          src={CADENCE_LOGO_SRC}
          alt=""
          className="h-[20px] w-[20px] object-contain"
          draggable={false}
        />
      </span>
    </span>
  );
};
