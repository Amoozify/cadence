import React from 'react';
import {
  StrikeZoneCharacterId,
  getCharacterDef,
} from '../lib/strikeZoneConfig';

interface StrikeZoneSpriteProps {
  characterId: StrikeZoneCharacterId;
  className?: string;
  facing?: 'left' | 'right';
}

export const StrikeZoneSprite: React.FC<StrikeZoneSpriteProps> = ({
  characterId,
  className = 'h-44 w-auto',
  facing = 'right',
}) => {
  const def = getCharacterDef(characterId);
  const isHeavy = characterId === 'titan';
  const isScout = characterId === 'phantom';
  const isSniper = characterId === 'valkyrie';

  return (
    <svg
      viewBox="0 0 180 220"
      className={className}
      style={facing === 'left' ? { transform: 'scaleX(-1)' } : undefined}
      aria-label={`${def.name} tactical operative`}
    >
      <defs>
        <linearGradient id={`sz-body-${characterId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={def.primaryColor} />
          <stop offset="100%" stopColor={def.secondaryColor} />
        </linearGradient>
        <linearGradient id={`sz-visor-${characterId}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={def.visorColor} />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>

      {/* Ground contact shadow */}
      <ellipse cx="90" cy="204" rx={isHeavy ? 52 : 42} ry="11" fill="rgba(6,8,15,0.62)" />

      {/* Back cape / antenna / pack detail */}
      {isSniper && (
        <path
          d="M66 96 L48 168 L74 162 L82 108 Z"
          fill="#4C0519"
          stroke="#11131C"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      )}
      {isHeavy && (
        <rect
          x="52"
          y="74"
          width="30"
          height="58"
          rx="10"
          fill="#475569"
          stroke="#11131C"
          strokeWidth="4"
        />
      )}
      {isScout && (
        <path
          d="M62 84 L48 64 M68 88 L60 54"
          stroke="#11131C"
          strokeWidth="6"
          strokeLinecap="round"
        />
      )}

      {/* Left Boot & Leg */}
      <g>
        <path
          d="M72 138 L64 186 L82 186 L88 138 Z"
          fill="#1E293B"
          stroke="#11131C"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <rect x="64" y="156" width="18" height="11" rx="4" fill={def.accentColor} stroke="#11131C" strokeWidth="2.5" />
        <path
          d="M54 184 H86 C89 184 91 187 91 190 V198 C91 201 88 203 85 203 H52 C49 203 48 199 49 195 Z"
          fill="#0F172A"
          stroke="#11131C"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </g>

      {/* Right Boot & Leg */}
      <g>
        <path
          d="M94 138 L100 186 L118 186 L110 138 Z"
          fill="#334155"
          stroke="#11131C"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <rect x="98" y="156" width="18" height="11" rx="4" fill={def.accentColor} stroke="#11131C" strokeWidth="2.5" />
        <path
          d="M94 184 H128 C132 184 136 189 135 196 C135 201 131 203 127 203 H94 C91 203 89 200 89 196 V189 C89 186 91 184 94 184 Z"
          fill="#0F172A"
          stroke="#11131C"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </g>

      {/* Tactical Belt */}
      <rect
        x={isHeavy ? 56 : 62}
        y="128"
        width={isHeavy ? 68 : 56}
        height="18"
        rx="6"
        fill="#1E293B"
        stroke="#11131C"
        strokeWidth="4"
      />
      <rect x="82" y="131" width="16" height="12" rx="3" fill={def.accentColor} stroke="#11131C" strokeWidth="2.5" />

      {/* Armored Torso */}
      <path
        d={
          isHeavy
            ? 'M48 76 C50 66 68 62 90 62 C112 62 130 66 132 76 L124 130 H56 Z'
            : 'M58 76 C60 66 72 64 90 64 C108 64 120 66 122 76 L116 130 H64 Z'
        }
        fill={`url(#sz-body-${characterId})`}
        stroke="#11131C"
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Chest plate highlight */}
      <path
        d={isHeavy ? 'M64 76 H116 L111 108 H69 Z' : 'M70 76 H110 L106 104 H74 Z'}
        fill="#1E293B"
        stroke="#11131C"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="82" y="84" width="16" height="7" rx="3.5" fill={def.visorColor} />

      {/* Shoulder Pauldrons */}
      <ellipse
        cx={isHeavy ? 52 : 59}
        cy="82"
        rx={isHeavy ? 18 : 13}
        ry={isHeavy ? 17 : 13}
        fill={def.primaryColor}
        stroke="#11131C"
        strokeWidth="4"
      />
      <ellipse
        cx={isHeavy ? 128 : 121}
        cy="82"
        rx={isHeavy ? 18 : 13}
        ry={isHeavy ? 17 : 13}
        fill={def.primaryColor}
        stroke="#11131C"
        strokeWidth="4"
      />

      {/* Helmet & Head */}
      <g>
        <path
          d={
            isHeavy
              ? 'M60 44 C60 22 120 22 120 44 L118 66 C112 72 68 72 62 66 Z'
              : 'M64 42 C64 20 116 20 116 42 L114 63 C106 70 74 70 66 63 Z'
          }
          fill={`url(#sz-body-${characterId})`}
          stroke="#11131C"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* Helmet brow trim */}
        <path
          d="M66 39 C78 33 102 33 114 39"
          fill="none"
          stroke={def.accentColor}
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Glowing tactical visor */}
        <path
          d={
            isScout
              ? 'M72 44 H110 L106 55 H76 Z'
              : isSniper
              ? 'M70 43 H112 L107 52 L92 56 L74 52 Z'
              : 'M70 43 H110 C112 43 112 56 106 57 H74 C68 56 68 43 70 43 Z'
          }
          fill={`url(#sz-visor-${characterId})`}
          stroke="#11131C"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Sniper monocular lens */}
        {isSniper && (
          <circle cx="99" cy="48" r="5" fill="#F43F5E" stroke="#11131C" strokeWidth="2.5" />
        )}
      </g>

      {/* Weapon Held Across Front */}
      <g transform="translate(52 94)">
        {characterId === 'vanguard' && (
          <>
            <rect x="6" y="14" width="24" height="14" rx="4" fill="#334155" stroke="#11131C" strokeWidth="3.5" />
            <rect x="24" y="10" width="60" height="20" rx="5" fill="#1E293B" stroke="#11131C" strokeWidth="3.5" />
            <rect x="82" y="15" width="26" height="9" rx="3" fill="#64748B" stroke="#11131C" strokeWidth="3" />
            <rect x="44" y="3" width="20" height="9" rx="3" fill={def.accentColor} stroke="#11131C" strokeWidth="2.5" />
            <rect x="52" y="28" width="11" height="20" rx="3" fill="#475569" stroke="#11131C" strokeWidth="3" transform="rotate(14 52 28)" />
            <rect x="66" y="16" width="12" height="5" rx="2" fill={def.visorColor} />
          </>
        )}

        {characterId === 'phantom' && (
          <>
            <rect x="18" y="12" width="52" height="19" rx="6" fill="#0F172A" stroke="#11131C" strokeWidth="3.5" />
            <rect x="68" y="16" width="20" height="9" rx="3" fill="#38BDF8" stroke="#11131C" strokeWidth="3" />
            <rect x="38" y="28" width="10" height="22" rx="3" fill="#334155" stroke="#11131C" strokeWidth="3" />
            <rect x="28" y="17" width="30" height="5" rx="2.5" fill={def.accentColor} />
          </>
        )}

        {characterId === 'titan' && (
          <>
            <rect x="0" y="10" width="30" height="18" rx="5" fill="#334155" stroke="#11131C" strokeWidth="3.5" />
            <rect x="24" y="6" width="70" height="26" rx="7" fill="#1E293B" stroke="#11131C" strokeWidth="3.5" />
            <rect x="92" y="11" width="18" height="15" rx="3" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
            <rect x="44" y="24" width="28" height="10" rx="4" fill="#B45309" stroke="#11131C" strokeWidth="3" />
            <circle cx="52" cy="18" r="4" fill="#F59E0B" />
            <circle cx="64" cy="18" r="4" fill="#F59E0B" />
          </>
        )}

        {characterId === 'valkyrie' && (
          <>
            <rect x="-4" y="15" width="34" height="14" rx="4" fill="#334155" stroke="#11131C" strokeWidth="3.5" />
            <rect x="24" y="11" width="54" height="18" rx="4" fill="#1E293B" stroke="#11131C" strokeWidth="3.5" />
            <rect x="76" y="16" width="48" height="8" rx="2" fill="#475569" stroke="#11131C" strokeWidth="3" />
            <rect x="34" y="0" width="34" height="11" rx="4" fill="#0F172A" stroke="#11131C" strokeWidth="3" />
            <circle cx="66" cy="5.5" r="3.5" fill="#F43F5E" />
            <rect x="86" y="18.5" width="32" height="3" rx="1.5" fill="#FDA4AF" />
          </>
        )}
      </g>

      {/* Front Gloved Hand */}
      <circle cx="96" cy="112" r="9" fill="#0F172A" stroke="#11131C" strokeWidth="3" />
    </svg>
  );
};
