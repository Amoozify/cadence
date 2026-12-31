import React, { useId } from 'react';
import { getAvatarDecorationById } from '../utils/avatarDecorations';

interface AvatarDecorationOverlayProps {
  decorationId?: string | null;
}

export const AvatarDecorationOverlay: React.FC<AvatarDecorationOverlayProps> = ({
  decorationId,
}) => {
  const item = getAvatarDecorationById(decorationId);
  const id = item?.id ?? null;
  const uid = useId().replace(/:/g, '');
  if (!id) return null;

  if (item?.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute -inset-[10%] z-10 h-[120%] w-[120%] max-w-none object-contain select-none"
      />
    );
  }

  return (
    <svg
      viewBox="-30 -30 160 160"
      aria-hidden="true"
      className="pointer-events-none absolute -inset-[26%] z-10 h-[152%] w-[152%] overflow-visible select-none"
    >
      <defs>
        <linearGradient id={`visor-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
        <linearGradient id={`visor-beam-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#991B1B" />
          <stop offset="35%" stopColor="#EF4444" />
          <stop offset="50%" stopColor="#FCA5A5" />
          <stop offset="65%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id={`gambit-card-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="50%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#7E22CE" />
        </linearGradient>
        <radialGradient id={`mist-glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#7C3AED" stopOpacity="0" />
          <stop offset="82%" stopColor="#8B5CF6" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#4C1D95" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`gold-ring-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`cyber-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#818CF8" />
        </linearGradient>
        <linearGradient id={`inferno-grad-${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
        <linearGradient id={`frost-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={`neko-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={`emerald-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
      </defs>

      {id === 'cyclops_visor' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="53"
            fill="none"
            stroke="#EF4444"
            strokeWidth="2.4"
            strokeOpacity="0.45"
            className="vosk-deco-pulse"
          />
          <g className="vosk-deco-float">
            <rect
              x="16"
              y="-14"
              width="68"
              height="18"
              rx="9"
              fill={`url(#visor-gold-${uid})`}
              stroke="#11131C"
              strokeWidth="2"
            />
            <rect
              x="21"
              y="-9.5"
              width="58"
              height="9"
              rx="4.5"
              fill="#1E1B24"
              stroke="#451A03"
              strokeWidth="1"
            />
            <rect
              x="23"
              y="-7"
              width="54"
              height="4"
              rx="2"
              fill={`url(#visor-beam-${uid})`}
              className="vosk-deco-shimmer"
            />
            <rect x="38" y="-13" width="24" height="2" rx="1" fill="#FEF3C7" opacity="0.7" />
          </g>
        </g>
      )}

      {id === 'gambit_cards' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="55"
            fill="none"
            stroke="#EC4899"
            strokeWidth="5"
            strokeOpacity="0.32"
            strokeDasharray="18 10 8 12"
            className="vosk-deco-orbit"
          />
          <g className="vosk-deco-orbit-rev">
            <g transform="translate(65 -14) rotate(14)">
              <rect
                x="0"
                y="0"
                width="24"
                height="32"
                rx="3.5"
                fill={`url(#gambit-card-${uid})`}
                stroke="#FCE7F3"
                strokeWidth="1.6"
              />
              <circle cx="12" cy="16" r="4.5" fill="#FDF2F8" opacity="0.85" />
            </g>
            <g transform="translate(-14 66) rotate(-22)">
              <rect
                x="0"
                y="0"
                width="22"
                height="30"
                rx="3.5"
                fill={`url(#gambit-card-${uid})`}
                stroke="#FCE7F3"
                strokeWidth="1.6"
              />
              <polygon points="11,8 16,15 11,22 6,15" fill="#FDF2F8" opacity="0.9" />
            </g>
            <g transform="translate(76 68) rotate(26)">
              <rect
                x="0"
                y="0"
                width="21"
                height="28"
                rx="3.5"
                fill={`url(#gambit-card-${uid})`}
                stroke="#FCE7F3"
                strokeWidth="1.5"
              />
              <circle cx="10.5" cy="14" r="3.5" fill="#FDF2F8" opacity="0.85" />
            </g>
            <circle cx="14" cy="10" r="3.5" fill="#F472B6" className="vosk-deco-shimmer" />
            <circle cx="96" cy="36" r="2.8" fill="#E879F9" className="vosk-deco-shimmer" />
          </g>
        </g>
      )}

      {id === 'nightcrawler_mist' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="59"
            fill={`url(#mist-glow-${uid})`}
            className="vosk-deco-pulse"
          />
          <g className="vosk-deco-orbit">
            <circle cx="50" cy="-4" r="10" fill="#7C3AED" opacity="0.65" />
            <circle cx="88" cy="14" r="11" fill="#6D28D9" opacity="0.6" />
            <circle cx="103" cy="54" r="9" fill="#8B5CF6" opacity="0.65" />
            <circle cx="84" cy="90" r="12" fill="#5B21B6" opacity="0.65" />
            <circle cx="46" cy="104" r="10" fill="#7C3AED" opacity="0.6" />
            <circle cx="10" cy="86" r="11" fill="#6D28D9" opacity="0.65" />
            <circle cx="-4" cy="48" r="9" fill="#8B5CF6" opacity="0.6" />
            <circle cx="14" cy="12" r="10" fill="#5B21B6" opacity="0.65" />
          </g>
          <g className="vosk-deco-orbit-rev">
            <circle
              cx="50"
              cy="50"
              r="53"
              fill="none"
              stroke="#C084FC"
              strokeWidth="2.5"
              strokeDasharray="12 16 4 14"
              strokeLinecap="round"
              opacity="0.85"
            />
            <polygon points="94,18 96,24 102,26 96,28 94,34 92,28 86,26 92,24" fill="#F3E8FF" />
            <polygon points="8,70 10,75 15,77 10,79 8,84 6,79 1,77 6,75" fill="#DDD6FE" />
          </g>
        </g>
      )}

      {id === 'golden_rings' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="56"
            fill="none"
            stroke="#FBBF24"
            strokeWidth="3.5"
            strokeOpacity="0.45"
            className="vosk-deco-pulse"
          />
          <g className="vosk-deco-orbit">
            {Array.from({ length: 10 }).map((_, idx) => {
              const angle = (idx * 36 * Math.PI) / 180;
              const cx = 50 + Math.cos(angle) * 55;
              const cy = 50 + Math.sin(angle) * 55;
              return (
                <g key={idx} transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${idx * 36 + 24})`}>
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="7.2"
                    ry="4.8"
                    fill="none"
                    stroke={`url(#gold-ring-${uid})`}
                    strokeWidth="2.6"
                  />
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="7.2"
                    ry="4.8"
                    fill="none"
                    stroke="#FEF9C3"
                    strokeWidth="0.9"
                    strokeDasharray="6 14"
                  />
                </g>
              );
            })}
          </g>
        </g>
      )}

      {id === 'sakura_petals' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="53"
            fill="none"
            stroke="#F9A8D4"
            strokeWidth="2.8"
            strokeOpacity="0.65"
          />
          <path
            d="M 4,62 C -2,25 22,-4 60,-4"
            fill="none"
            stroke="#78350F"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <g className="vosk-deco-float">
            {[
              { x: 16, y: 10, s: 1 },
              { x: 38, y: -3, s: 0.9 },
              { x: 5, y: 34, s: 0.82 },
              { x: 86, y: 78, s: 0.95 },
              { x: 66, y: 97, s: 0.85 },
            ].map((fl, i) => (
              <g key={i} transform={`translate(${fl.x} ${fl.y}) scale(${fl.s})`}>
                <circle cx="0" cy="-4.5" r="3.6" fill="#FBCFE8" stroke="#DB2777" strokeWidth="0.7" />
                <circle cx="4.3" cy="-1.4" r="3.6" fill="#F9A8D4" stroke="#DB2777" strokeWidth="0.7" />
                <circle cx="2.7" cy="3.8" r="3.6" fill="#FBCFE8" stroke="#DB2777" strokeWidth="0.7" />
                <circle cx="-2.7" cy="3.8" r="3.6" fill="#F9A8D4" stroke="#DB2777" strokeWidth="0.7" />
                <circle cx="-4.3" cy="-1.4" r="3.6" fill="#FBCFE8" stroke="#DB2777" strokeWidth="0.7" />
                <circle cx="0" cy="0" r="2.2" fill="#FDE047" />
              </g>
            ))}
          </g>
          <g className="vosk-deco-orbit-slow">
            <ellipse cx="94" cy="24" rx="4.5" ry="2.4" transform="rotate(35 94 24)" fill="#F9A8D4" />
            <ellipse cx="22" cy="96" rx="4.5" ry="2.4" transform="rotate(-25 22 96)" fill="#FBCFE8" />
          </g>
        </g>
      )}

      {id === 'cyber_circuit' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="53"
            fill="none"
            stroke={`url(#cyber-grad-${uid})`}
            strokeWidth="3.2"
            strokeDasharray="24 7 10 7"
            strokeLinecap="round"
            className="vosk-deco-orbit"
          />
          <circle
            cx="50"
            cy="50"
            r="58"
            fill="none"
            stroke="#22D3EE"
            strokeWidth="1.6"
            strokeDasharray="4 12"
            className="vosk-deco-orbit-rev"
          />
          <g className="vosk-deco-shimmer">
            <circle cx="50" cy="-7" r="3.5" fill="#22D3EE" stroke="#083344" strokeWidth="1.2" />
            <circle cx="107" cy="50" r="3.5" fill="#38BDF8" stroke="#083344" strokeWidth="1.2" />
            <circle cx="50" cy="107" r="3.5" fill="#818CF8" stroke="#083344" strokeWidth="1.2" />
            <circle cx="-7" cy="50" r="3.5" fill="#22D3EE" stroke="#083344" strokeWidth="1.2" />
          </g>
        </g>
      )}

      {id === 'galaxy_orbit' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="55"
            fill="none"
            stroke="#A855F7"
            strokeWidth="2.5"
            strokeOpacity="0.55"
            className="vosk-deco-pulse"
          />
          <g transform="rotate(-20 50 50)">
            <ellipse
              cx="50"
              cy="50"
              rx="66"
              ry="20"
              fill="none"
              stroke="#E879F9"
              strokeWidth="2.2"
              strokeDasharray="34 10 14 8"
              opacity="0.9"
            />
          </g>
          <g className="vosk-deco-orbit">
            <circle cx="50" cy="-6" r="4.8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
            <circle cx="98" cy="78" r="3.8" fill="#FDE047" />
            <polygon points="8,24 10,29 15,31 10,33 8,38 6,33 1,31 6,29" fill="#F0ABFC" />
          </g>
        </g>
      )}

      {id === 'inferno_crown' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="54"
            fill="none"
            stroke={`url(#inferno-grad-${uid})`}
            strokeWidth="4"
            strokeOpacity="0.82"
            className="vosk-deco-pulse"
          />
          <g className="vosk-deco-float">
            <path
              d="M25,-3 L32,-18 L43,-9 L50,-24 L57,-9 L68,-18 L75,-3 Z"
              fill={`url(#inferno-grad-${uid})`}
              stroke="#11131C"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="-8" r="2.6" fill="#FEF08A" />
            <circle cx="36" cy="-6" r="2" fill="#FED7AA" />
            <circle cx="64" cy="-6" r="2" fill="#FED7AA" />
          </g>
        </g>
      )}

      {id === 'frost_crystal' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="53"
            fill="none"
            stroke={`url(#frost-grad-${uid})`}
            strokeWidth="3.2"
            className="vosk-deco-shimmer"
          />
          <g className="vosk-deco-orbit-slow">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50)`}>
                <polygon
                  points="50,-14 55,-3 50,3 45,-3"
                  fill="#BAE6FD"
                  stroke="#0284C7"
                  strokeWidth="1.2"
                />
              </g>
            ))}
          </g>
        </g>
      )}

      {id === 'cat_ears_neon' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="53"
            fill="none"
            stroke={`url(#neko-grad-${uid})`}
            strokeWidth="3.2"
          />
          <g className="vosk-deco-float">
            <path
              d="M12,18 L18,-14 L40,6"
              fill={`url(#neko-grad-${uid})`}
              stroke="#11131C"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M18,12 L21,-5 L33,6 Z" fill="#FBCFE8" />
            <path
              d="M88,18 L82,-14 L60,6"
              fill={`url(#neko-grad-${uid})`}
              stroke="#11131C"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M82,12 L79,-5 L67,6 Z" fill="#FBCFE8" />
          </g>
        </g>
      )}

      {id === 'pixel_arcade' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="54"
            fill="none"
            stroke="#FACC15"
            strokeWidth="4"
            strokeDasharray="6 6"
            className="vosk-deco-orbit-slow"
          />
          <g className="vosk-deco-float">
            <rect x="34" y="-14" width="32" height="10" fill="#FDE047" stroke="#11131C" strokeWidth="1.8" />
            <rect x="34" y="-20" width="6" height="6" fill="#FDE047" stroke="#11131C" strokeWidth="1.5" />
            <rect x="47" y="-22" width="6" height="8" fill="#48E58B" stroke="#11131C" strokeWidth="1.5" />
            <rect x="60" y="-20" width="6" height="6" fill="#FDE047" stroke="#11131C" strokeWidth="1.5" />
          </g>
          <rect x="93" y="16" width="6" height="6" fill="#48E58B" stroke="#11131C" strokeWidth="1" />
          <rect x="1" y="78" width="6" height="6" fill="#F43F5E" stroke="#11131C" strokeWidth="1" />
        </g>
      )}

      {id === 'emerald_aura' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="54"
            fill="none"
            stroke={`url(#emerald-grad-${uid})`}
            strokeWidth="3.6"
            className="vosk-deco-pulse"
          />
          <g className="vosk-deco-orbit">
            <circle
              cx="50"
              cy="50"
              r="59"
              fill="none"
              stroke="#48E58B"
              strokeWidth="2.4"
              strokeDasharray="28 18"
              strokeLinecap="round"
            />
            <polygon points="50,-14 55,-8 50,-2 45,-8" fill="#6EE7B7" stroke="#064E3B" strokeWidth="1" />
            <polygon points="50,102 55,108 50,114 45,108" fill="#6EE7B7" stroke="#064E3B" strokeWidth="1" />
          </g>
        </g>
      )}
    </svg>
  );
};

interface DecoratedAvatarProps {
  src: string;
  alt: string;
  decorationId?: string | null;
  sizeClass?: string;
  wrapperClassName?: string;
  imgClassName?: string;
  isSpeaking?: boolean;
  isTyping?: boolean;
  statusDotClass?: string;
  statusDotSizeClass?: string;
  statusTitle?: string;
  badgeOverlay?: React.ReactNode;
}

export const DecoratedAvatar: React.FC<DecoratedAvatarProps> = ({
  src,
  alt,
  decorationId,
  sizeClass = 'h-9 w-9',
  wrapperClassName = '',
  imgClassName = 'border-2 border-[#11131C] bg-white dark:border-[#07090E]',
  isSpeaking = false,
  isTyping = false,
  statusDotClass,
  statusDotSizeClass = 'h-2.5 w-2.5 border-[1.5px]',
  statusTitle,
  badgeOverlay,
}) => {
  return (
    <span className={`relative inline-block shrink-0 ${sizeClass} ${wrapperClassName}`}>
      <img
        src={src}
        alt={alt}
        className={`h-full w-full rounded-full object-cover ${imgClassName} ${
          isSpeaking ? '!border-[#22C55E]' : ''
        }`}
      />
      <AvatarDecorationOverlay decorationId={decorationId} />
      {isSpeaking && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[2px] z-[25] rounded-full ring-[2.5px] ring-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.85)] transition-all"
        />
      )}
      {statusDotClass && (
        isTyping ? (
          <span
            title={statusTitle ? `${statusTitle} · Typing...` : 'Typing...'}
            aria-label="Typing"
            className={`absolute -bottom-0.5 -right-1 z-20 flex h-[14px] items-center justify-center gap-[2px] rounded-full border-[1.5px] border-[#11131C] px-[4px] shadow-sm dark:border-[#07090E] ${statusDotClass}`}
          >
            <span className="vosk-typing-dot-1 h-[3.5px] w-[3.5px] rounded-full bg-white" />
            <span className="vosk-typing-dot-2 h-[3.5px] w-[3.5px] rounded-full bg-white" />
            <span className="vosk-typing-dot-3 h-[3.5px] w-[3.5px] rounded-full bg-white" />
          </span>
        ) : (
          <span
            title={statusTitle}
            className={`absolute -bottom-0.5 -right-0.5 z-20 rounded-full border-[#11131C] dark:border-[#07090E] ${statusDotSizeClass} ${statusDotClass}`}
          />
        )
      )}
      {badgeOverlay && (
        <span className="absolute -bottom-0.5 -right-0.5 z-20">{badgeOverlay}</span>
      )}
    </span>
  );
};
