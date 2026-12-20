import React, { useEffect, useState } from 'react';
import { ArcadeGameItem } from '../lib/gamesCatalog';

interface AnimatedArcadeBackdropProps {
  gameId: ArcadeGameItem['id'];
}

export const AnimatedArcadeBackdrop: React.FC<AnimatedArcadeBackdropProps> = ({
  gameId,
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 12);
    }, 650);
    return () => window.clearInterval(id);
  }, []);

  const palette =
    gameId === 'astro'
      ? 'from-[#0F172A] via-[#1D4ED8] to-[#312E81]'
      : gameId === 'chess'
      ? 'from-[#1E1B4B] via-[#3730A3] to-[#047857]'
      : 'from-[#1E293B] via-[#B45309] to-[#991B1B]';

  const waveScore = (850 + tick * 140).toLocaleString();

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br ${palette}`}
    >
      {/* Continuously scrolling star/grid pattern */}
      <div
        className="anim-arcade-grid absolute -inset-8 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.85) 1.5px, transparent 1.5px)',
          backgroundSize: '32px 32px',
        }}
      />

      <svg
        viewBox="0 0 800 320"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        {/* Subtle rotating comic sunbeams on right */}
        <g transform="translate(615 160)" opacity="0.14">
          <g className="anim-arcade-wheel">
            {Array.from({ length: 12 }).map((_, i) => (
              <polygon
                key={i}
                points="0,0 -26,-320 26,-320"
                fill="#FFFFFF"
                transform={`rotate(${i * 30})`}
              />
            ))}
          </g>
        </g>

        {/* ASTRO BLASTER: Animated Cartoon Space Shooter Battle */}
        {gameId === 'astro' && (
          <g>
            {/* Alien UFOs bobbing */}
            <g
              transform={`translate(${540 + (tick % 3) * 12} 42)`}
              className="anim-arcade-gem"
            >
              <ellipse cx="40" cy="22" rx="34" ry="12" fill="#48E58B" stroke="#11131C" strokeWidth="4" />
              <path d="M22 18 C22 4 58 4 58 18 Z" fill="#A5F3FC" stroke="#11131C" strokeWidth="3.5" />
            </g>

            <g
              transform={`translate(${660 - (tick % 3) * 10} 92)`}
              className="anim-arcade-coin"
            >
              <ellipse cx="32" cy="18" rx="28" ry="10" fill="#F43F5E" stroke="#11131C" strokeWidth="4" />
              <path d="M18 15 C18 4 46 4 46 15 Z" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
            </g>

            {/* Laser beam bolts */}
            <path
              d="M 480 210 L 575 76"
              stroke="#FDE047"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray="18 14"
              className="anim-arcade-dash"
            />
            <path
              d="M 510 225 L 675 112"
              stroke="#38BDF8"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="16 14"
              className="anim-arcade-dash"
            />

            {/* Cartoon Starfighter */}
            <g transform="translate(415 170)">
              <g className="anim-arcade-rocket">
                <polygon
                  points="44,0 82,66 56,58 44,78 32,58 6,66"
                  fill="#38BDF8"
                  stroke="#11131C"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <polygon
                  points="44,14 54,48 44,42 34,48"
                  fill="#FFFFFF"
                  stroke="#11131C"
                  strokeWidth="3"
                />
                <polygon
                  points="36,68 52,68 44,92"
                  fill={tick % 2 === 0 ? '#FDE047' : '#FB923C'}
                  stroke="#11131C"
                  strokeWidth="3"
                />
              </g>
            </g>

            {/* Live Wave Score Badge */}
            <g transform="translate(615 215)" className="anim-float">
              <rect
                width="142"
                height="42"
                rx="13"
                fill="#FDE047"
                stroke="#11131C"
                strokeWidth="4"
              />
              <text
                x="71"
                y="27"
                textAnchor="middle"
                fill="#11131C"
                fontWeight="900"
                fontSize="16"
                fontFamily="JetBrains Mono, monospace"
              >
                {waveScore} PTS
              </text>
            </g>
          </g>
        )}

        {/* GRAND CHESS: Animated Cartoon Chessboard & Jumping Knight */}
        {gameId === 'chess' && (
          <g transform="translate(405 38)">
            {/* Checkered Board */}
            <rect
              x="0"
              y="0"
              width="256"
              height="240"
              rx="18"
              fill="#1E293B"
              stroke="#11131C"
              strokeWidth="5"
            />
            {[0, 1, 2, 3].map((row) =>
              [0, 1, 2, 3].map((col) => {
                const isLight = (row + col) % 2 === 0;
                const isHighlighted =
                  (row === 1 && col === 2 && tick % 2 === 0) ||
                  (row === 2 && col === 1 && tick % 2 === 1);
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={16 + col * 56}
                    y={12 + row * 54}
                    width="54"
                    height="52"
                    rx="6"
                    fill={
                      isHighlighted
                        ? '#48E58B'
                        : isLight
                        ? '#E0E7FF'
                        : '#4338CA'
                    }
                    stroke="#11131C"
                    strokeWidth="2.5"
                  />
                );
              })
            )}

            {/* Animated King */}
            <g transform="translate(182 32)" className="anim-bob">
              <path d="M24 0 V14 M17 7 H31" stroke="#FDE047" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M12 16 H36 L33 40 H15 Z" fill="#FFFFFF" stroke="#11131C" strokeWidth="3.5" />
              <path d="M15 40 L10 72 H38 L33 40 Z" fill="#FFFFFF" stroke="#11131C" strokeWidth="3.5" />
              <rect x="6" y="72" width="36" height="11" rx="4" fill="#FDE047" stroke="#11131C" strokeWidth="3" />
            </g>

            {/* Jumping Cartoon Knight */}
            <g
              transform={`translate(${tick % 2 === 0 ? 74 : 130} ${
                tick % 2 === 0 ? 116 : 64
              })`}
              className="transition-all duration-500"
            >
              <path
                d="M14 66 L18 36 L6 30 L14 10 L32 6 L40 22 L36 66 Z"
                fill="#38BDF8"
                stroke="#11131C"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <rect x="10" y="66" width="32" height="11" rx="4" fill="#FFFFFF" stroke="#11131C" strokeWidth="3" />
            </g>

            {/* ELO Match Pill */}
            <g transform="translate(210 185)" className="anim-float">
              <rect
                width="136"
                height="40"
                rx="12"
                fill="#48E58B"
                stroke="#11131C"
                strokeWidth="4"
              />
              <text
                x="68"
                y="25"
                textAnchor="middle"
                fill="#11131C"
                fontWeight="900"
                fontSize="14"
                fontFamily="JetBrains Mono, monospace"
              >
                LIVE 1v1 ELO
              </text>
            </g>
          </g>
        )}

        {/* TANK CLASH: Animated Cartoon Tank Battle */}
        {gameId !== 'astro' && gameId !== 'chess' && (
          <g>
            {/* Firing trajectory arc */}
            <path
              d="M 480 154 Q 585 52 678 148"
              fill="none"
              stroke="#FDE047"
              strokeWidth="6"
              strokeDasharray="14 10"
              strokeLinecap="round"
              className="anim-arcade-dash"
            />
            {/* Flying shell */}
            <circle
              cx={520 + (tick % 4) * 38}
              cy={116 - Math.sin(((tick % 4) / 3) * Math.PI) * 40}
              r="9"
              fill="#FDE047"
              stroke="#11131C"
              strokeWidth="3.5"
            />
            {/* Left Blue Player Tank */}
            <g transform="translate(385 152)" className="anim-bob">
              <rect x="0" y="34" width="90" height="28" rx="12" fill="#1E293B" stroke="#11131C" strokeWidth="4" />
              <rect x="10" y="16" width="70" height="24" rx="8" fill="#38BDF8" stroke="#11131C" strokeWidth="4" />
              <rect x="26" y="0" width="38" height="20" rx="7" fill="#0284C7" stroke="#11131C" strokeWidth="4" />
              <rect x="62" y="6" width="34" height="9" rx="3" fill="#0369A1" stroke="#11131C" strokeWidth="3" />
            </g>
            {/* Right Red Rival Tank */}
            <g transform="translate(645 156)" className="anim-bob-alt">
              <rect x="0" y="34" width="90" height="28" rx="12" fill="#1E293B" stroke="#11131C" strokeWidth="4" />
              <rect x="10" y="16" width="70" height="24" rx="8" fill="#F43F5E" stroke="#11131C" strokeWidth="4" />
              <rect x="26" y="0" width="38" height="20" rx="7" fill="#E11D48" stroke="#11131C" strokeWidth="4" />
              <rect x="-6" y="6" width="34" height="9" rx="3" fill="#BE123C" stroke="#11131C" strokeWidth="3" />
            </g>
          </g>
        )}

        {/* Twinkling comic sparkles */}
        <g transform="translate(390 42)" className="anim-arcade-gem">
          <path
            d="M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z"
            fill="#FDE047"
            stroke="#11131C"
            strokeWidth="2.5"
          />
        </g>
      </svg>
    </div>
  );
};
