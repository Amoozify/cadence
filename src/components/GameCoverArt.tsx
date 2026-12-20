import React from 'react';
import { ArcadeGameItem } from '../lib/gamesCatalog';

interface GameCoverArtProps {
  game: ArcadeGameItem;
  className?: string;
}

const CartoonGameArtworkSvg: React.FC<{ gameId: ArcadeGameItem['id'] }> = ({
  gameId,
}) => {
  switch (gameId) {
    case 'astro':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          {/* Laser bolts */}
          <rect x="66" y="18" width="6" height="24" rx="3" fill="#FDE047" stroke="#11131C" strokeWidth="2" />
          <rect x="108" y="18" width="6" height="24" rx="3" fill="#FDE047" stroke="#11131C" strokeWidth="2" />
          {/* UFO */}
          <ellipse cx="90" cy="24" rx="28" ry="10" fill="#48E58B" stroke="#11131C" strokeWidth="3" />
          <path d="M74 22 C74 10 106 10 106 22 Z" fill="#A5F3FC" stroke="#11131C" strokeWidth="3" />
          {/* Starfighter */}
          <g transform="translate(50 48)">
            <polygon points="40,0 74,58 52,52 40,68 28,52 6,58" fill="#38BDF8" stroke="#11131C" strokeWidth="4" strokeLinejoin="round" />
            <polygon points="40,12 50,42 40,36 30,42" fill="#FFFFFF" stroke="#11131C" strokeWidth="3" />
            <polygon points="34,62 46,62 40,82" fill="#FB923C" stroke="#11131C" strokeWidth="2.5" />
          </g>
        </svg>
      );

    case 'tanks':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          {/* Muzzle blast */}
          <polygon points="122,42 154,32 142,48 162,56 138,60 148,74 122,60" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
          {/* Tank tracks & hull */}
          <rect x="26" y="76" width="96" height="32" rx="14" fill="#334155" stroke="#11131C" strokeWidth="4" />
          <circle cx="44" cy="92" r="8" fill="#94A3B8" stroke="#11131C" strokeWidth="2.5" />
          <circle cx="74" cy="92" r="8" fill="#94A3B8" stroke="#11131C" strokeWidth="2.5" />
          <circle cx="104" cy="92" r="8" fill="#94A3B8" stroke="#11131C" strokeWidth="2.5" />
          <rect x="34" y="54" width="80" height="28" rx="10" fill="#4ADE80" stroke="#11131C" strokeWidth="4" />
          <rect x="52" y="34" width="44" height="24" rx="8" fill="#22C55E" stroke="#11131C" strokeWidth="4" />
          <rect x="92" y="42" width="38" height="11" rx="4" fill="#16A34A" stroke="#11131C" strokeWidth="3.5" />
        </svg>
      );

    case 'blitz':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <circle cx="90" cy="70" r="48" fill="#FFFFFF" stroke="#11131C" strokeWidth="4" />
          <circle cx="90" cy="70" r="34" fill="#F43F5E" stroke="#11131C" strokeWidth="3.5" />
          <circle cx="90" cy="70" r="20" fill="#FFFFFF" stroke="#11131C" strokeWidth="3.5" />
          <circle cx="90" cy="70" r="9" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
          <path d="M90 12 V26 M90 114 V128 M32 70 H46 M134 70 H148" stroke="#FDE047" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'snake':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <path
            d="M30 98 C30 62 72 62 72 86 C72 110 114 110 114 72 C114 42 138 42 146 42"
            fill="none"
            stroke="#11131C"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path
            d="M30 98 C30 62 72 62 72 86 C72 110 114 110 114 72 C114 42 138 42 146 42"
            fill="none"
            stroke="#48E58B"
            strokeWidth="18"
            strokeLinecap="round"
          />
          <circle cx="144" cy="36" r="3.5" fill="#11131C" />
          <circle cx="144" cy="48" r="3.5" fill="#11131C" />
          <circle cx="42" cy="34" r="11" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
        </svg>
      );

    case 'pong':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <line x1="90" y1="16" x2="90" y2="128" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="8 8" opacity="0.55" />
          <rect x="24" y="34" width="16" height="58" rx="8" fill="#38BDF8" stroke="#11131C" strokeWidth="3.5" />
          <rect x="140" y="54" width="16" height="58" rx="8" fill="#F43F5E" stroke="#11131C" strokeWidth="3.5" />
          <circle cx="88" cy="68" r="12" fill="#FDE047" stroke="#11131C" strokeWidth="3.5" />
        </svg>
      );

    case 'dodge':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <circle cx="48" cy="38" r="20" fill="#FB923C" stroke="#11131C" strokeWidth="3.5" />
          <circle cx="42" cy="33" r="4" fill="#EA580C" />
          <circle cx="132" cy="46" r="16" fill="#F43F5E" stroke="#11131C" strokeWidth="3.5" />
          <polygon points="90,56 112,114 90,104 68,114" fill="#FFFFFF" stroke="#11131C" strokeWidth="4" strokeLinejoin="round" />
          <path d="M138 92 L142 100 L150 104 L142 108 L138 116 L134 108 L126 104 L134 100 Z" fill="#FDE047" stroke="#11131C" strokeWidth="2.5" />
        </svg>
      );

    case 'bricks':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <rect x="20" y="18" width="42" height="18" rx="5" fill="#F43F5E" stroke="#11131C" strokeWidth="3" />
          <rect x="69" y="18" width="42" height="18" rx="5" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
          <rect x="118" y="18" width="42" height="18" rx="5" fill="#48E58B" stroke="#11131C" strokeWidth="3" />
          <rect x="44" y="42" width="42" height="18" rx="5" fill="#38BDF8" stroke="#11131C" strokeWidth="3" />
          <rect x="94" y="42" width="42" height="18" rx="5" fill="#A855F7" stroke="#11131C" strokeWidth="3" />
          <circle cx="96" cy="82" r="10" fill="#FFFFFF" stroke="#11131C" strokeWidth="3.5" />
          <rect x="52" y="108" width="76" height="16" rx="8" fill="#FDE047" stroke="#11131C" strokeWidth="3.5" />
        </svg>
      );

    case 'drift':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <g transform="translate(56 18) rotate(8)">
            <rect width="62" height="98" rx="18" fill="#38BDF8" stroke="#11131C" strokeWidth="4" />
            <rect x="10" y="20" width="42" height="24" rx="8" fill="#0F172A" stroke="#11131C" strokeWidth="3" />
            <rect x="24" y="54" width="14" height="36" rx="4" fill="#FDE047" stroke="#11131C" strokeWidth="2.5" />
            <rect x="8" y="6" width="14" height="8" rx="3" fill="#FEF08A" />
            <rect x="40" y="6" width="14" height="8" rx="3" fill="#FEF08A" />
          </g>
        </svg>
      );

    case 'chess':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          {/* King silhouette */}
          <g transform="translate(34 16)">
            <path d="M32 6 V22 M24 14 H40" stroke="#FDE047" strokeWidth="5" strokeLinecap="round" />
            <path d="M18 24 H46 L42 54 H22 Z" fill="#FFFFFF" stroke="#11131C" strokeWidth="4" strokeLinejoin="round" />
            <path d="M22 54 L16 96 H48 L42 54 Z" fill="#FFFFFF" stroke="#11131C" strokeWidth="4" strokeLinejoin="round" />
            <rect x="10" y="96" width="44" height="14" rx="5" fill="#FDE047" stroke="#11131C" strokeWidth="4" />
          </g>
          {/* Knight silhouette */}
          <g transform="translate(92 32)">
            <path d="M20 78 L24 44 L10 38 L18 14 L38 8 L48 26 L44 78 Z" fill="#38BDF8" stroke="#11131C" strokeWidth="4" strokeLinejoin="round" />
            <rect x="14" y="78" width="40" height="14" rx="5" fill="#FFFFFF" stroke="#11131C" strokeWidth="4" />
          </g>
        </svg>
      );

    case 'connect4':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <rect x="28" y="18" width="124" height="104" rx="14" fill="#3B82F6" stroke="#11131C" strokeWidth="4" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => {
              const fill =
                (r === 2 && c <= 2) || (r === 1 && c === 3)
                  ? '#FDE047'
                  : (r === 1 && c <= 1) || (r === 2 && c === 3)
                  ? '#F43F5E'
                  : '#1E293B';
              return (
                <circle
                  key={`${c}-${r}`}
                  cx={48 + c * 28}
                  cy={42 + r * 28}
                  r="10.5"
                  fill={fill}
                  stroke="#11131C"
                  strokeWidth="3"
                />
              );
            })
          )}
        </svg>
      );

    case 'checkers':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <ellipse cx="66" cy="86" rx="34" ry="18" fill="#1E293B" stroke="#11131C" strokeWidth="4" />
          <ellipse cx="66" cy="76" rx="34" ry="18" fill="#334155" stroke="#11131C" strokeWidth="4" />
          <ellipse cx="112" cy="64" rx="34" ry="18" fill="#E11D48" stroke="#11131C" strokeWidth="4" />
          <ellipse cx="112" cy="52" rx="34" ry="18" fill="#FB7185" stroke="#11131C" strokeWidth="4" />
          <polygon points="96,46 104,34 112,44 120,34 128,46 124,56 100,56" fill="#FDE047" stroke="#11131C" strokeWidth="2.5" />
        </svg>
      );

    case 'tictactoe':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <path d="M68 20 V116 M112 20 V116 M34 52 H146 M34 84 H146" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
          <path d="M42 26 L60 44 M60 26 L42 44" stroke="#FDE047" strokeWidth="6" strokeLinecap="round" />
          <path d="M81 59 L99 77 M99 59 L81 77" stroke="#FDE047" strokeWidth="6" strokeLinecap="round" />
          <circle cx="129" cy="35" r="10" fill="none" stroke="#FB7185" strokeWidth="6" />
          <circle cx="51" cy="100" r="10" fill="none" stroke="#FB7185" strokeWidth="6" />
        </svg>
      );

    case 'battleship':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <circle cx="90" cy="68" r="50" fill="#0F172A" stroke="#11131C" strokeWidth="4" />
          <circle cx="90" cy="68" r="32" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="5 5" />
          <path d="M52 78 L128 78 L116 96 H64 Z" fill="#94A3B8" stroke="#11131C" strokeWidth="3.5" />
          <rect x="74" y="58" width="28" height="20" rx="4" fill="#E2E8F0" stroke="#11131C" strokeWidth="3" />
          <circle cx="116" cy="42" r="7" fill="#F43F5E" stroke="#11131C" strokeWidth="2.5" />
        </svg>
      );

    case 'memory':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <g transform="translate(28 24) rotate(-8)">
            <rect width="58" height="78" rx="12" fill="#FFFFFF" stroke="#11131C" strokeWidth="4" />
            <path d="M29 24 L34 34 L45 36 L37 44 L39 55 L29 49 L19 55 L21 44 L13 36 L24 34 Z" fill="#FDE047" stroke="#11131C" strokeWidth="2.5" />
          </g>
          <g transform="translate(88 28) rotate(8)">
            <rect width="58" height="78" rx="12" fill="#FDE047" stroke="#11131C" strokeWidth="4" />
            <path d="M29 24 L34 34 L45 36 L37 44 L39 55 L29 49 L19 55 L21 44 L13 36 L24 34 Z" fill="#F43F5E" stroke="#11131C" strokeWidth="2.5" />
          </g>
        </svg>
      );

    case 'word':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          {[
            { x: 24, y: 38, ch: 'W', rot: -8, bg: '#FDE047' },
            { x: 64, y: 24, ch: 'O', rot: 4, bg: '#FFFFFF' },
            { x: 104, y: 32, ch: 'R', rot: -5, bg: '#48E58B' },
            { x: 78, y: 74, ch: 'D', rot: 9, bg: '#38BDF8' },
          ].map((tile) => (
            <g key={tile.ch} transform={`translate(${tile.x} ${tile.y}) rotate(${tile.rot})`}>
              <rect width="46" height="46" rx="11" fill={tile.bg} stroke="#11131C" strokeWidth="3.5" />
              <text x="23" y="31" textAnchor="middle" fill="#11131C" fontWeight="900" fontSize="22">
                {tile.ch}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'puzzle2048':
      return (
        <svg viewBox="0 0 180 150" className="h-full w-full drop-shadow-[0_4px_0_rgba(17,19,28,0.45)]">
          <rect x="38" y="20" width="104" height="96" rx="18" fill="#FDE047" stroke="#11131C" strokeWidth="4" />
          <text x="90" y="78" textAnchor="middle" fill="#11131C" fontWeight="900" fontSize="30" fontFamily="Plus Jakarta Sans, sans-serif">
            2048
          </text>
        </svg>
      );

    default:
      return null;
  }
};

export const GameCoverArt: React.FC<GameCoverArtProps> = ({
  game,
  className = '',
}) => {
  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-2xl border-2 border-[#11131C] bg-gradient-to-br ${game.gradientClass} shadow-[4px_4px_0px_#11131C] transition-all duration-150 group-hover:-translate-y-1 group-hover:shadow-[6px_6px_0px_#11131C] dark:border-[#353D5E] dark:shadow-[4px_4px_0px_#06070C] dark:group-hover:shadow-[6px_6px_0px_#06070C] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.75) 1.2px, transparent 1.2px)',
          backgroundSize: '12px 12px',
        }}
      />

      <div className="absolute inset-x-2 top-3 bottom-14 flex items-center justify-center">
        <CartoonGameArtworkSvg gameId={game.id} />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
      />

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end px-2.5 pb-3 text-center">
        <span className="font-display text-sm font-black tracking-tight text-white drop-shadow-[0_2px_0_rgba(17,19,28,0.9)] sm:text-base">
          {game.displayLabel}
        </span>
        <span className="mt-0.5 text-[9px] font-extrabold tracking-widest text-white/85 uppercase">
          {game.modeTag}
        </span>
      </div>
    </div>
  );
};
