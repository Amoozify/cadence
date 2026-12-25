import React from 'react';
import { findNameplate, type NameplateItem } from '../utils/nameplates';

const NameplateMotifSvg: React.FC<{ motif: NameplateItem['svgMotif'] }> = ({
  motif,
}) => {
  switch (motif) {
    case 'moon-clouds':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <circle cx="195" cy="14" r="1.2" fill="#FFF" opacity="0.85" />
          <circle cx="170" cy="22" r="1" fill="#E2E8F0" opacity="0.7" />
          <circle cx="242" cy="11" r="1.4" fill="#FFF" opacity="0.9" />
          <circle cx="152" cy="12" r="0.9" fill="#CBD5E1" opacity="0.65" />
          {/* Crescent Moon */}
          <path
            d="M219 10 a13 13 0 1 0 12 18 a10 10 0 1 1 -12 -18 z"
            fill="#F8FAFC"
            opacity="0.96"
          />
          {/* Clouds */}
          <path
            d="M128 56 Q146 34 172 42 Q196 28 220 40 Q242 32 260 44 L260 56 Z"
            fill="#0F172A"
            opacity="0.78"
          />
          <path
            d="M148 56 Q168 38 192 46 Q216 36 244 48 L260 50 L260 56 Z"
            fill="#334155"
            opacity="0.65"
          />
        </svg>
      );
    case 'yule-cat':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          {/* Glowing holiday lights line */}
          <path d="M168 42 Q204 52 254 34" stroke="#1E293B" strokeWidth="2.5" fill="none" />
          <circle cx="182" cy="44" r="3" fill="#EF4444" />
          <circle cx="198" cy="46" r="3" fill="#22C55E" />
          <circle cx="216" cy="44" r="3" fill="#FDE047" />
          <circle cx="234" cy="40" r="3" fill="#38BDF8" />
          <circle cx="249" cy="35" r="3" fill="#F472B6" />
          {/* Cute dark cartoon cat silhouette */}
          <g transform="translate(194,8)">
            <polygon points="8,14 12,2 20,10" fill="#0B0F1A" stroke="#334155" strokeWidth="1" />
            <polygon points="28,10 36,2 40,14" fill="#0B0F1A" stroke="#334155" strokeWidth="1" />
            <ellipse cx="24" cy="24" rx="17" ry="15" fill="#0B0F1A" stroke="#334155" strokeWidth="1" />
            <ellipse cx="18" cy="22" rx="3.4" ry="4" fill="#FDE047" />
            <ellipse cx="30" cy="22" rx="3.4" ry="4" fill="#FDE047" />
            <circle cx="18" cy="22" r="1.5" fill="#0B0F1A" />
            <circle cx="30" cy="22" r="1.5" fill="#0B0F1A" />
            {/* Red bow */}
            <polygon points="24,36 16,32 16,40" fill="#EF4444" />
            <polygon points="24,36 32,32 32,40" fill="#EF4444" />
            <circle cx="24" cy="36" r="2.6" fill="#B91C1C" />
          </g>
        </svg>
      );
    case 'ice-skate':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          {/* Snowy pines */}
          <polygon points="150,48 158,24 166,48" fill="#E0F2FE" opacity="0.55" />
          <polygon points="172,48 182,20 192,48" fill="#BAE6FD" opacity="0.65" />
          <rect x="130" y="46" width="130" height="12" fill="#F0F9FF" opacity="0.92" />
          {/* Cute white cloud bunny skater */}
          <g transform="translate(202,12)">
            <ellipse cx="8" cy="18" rx="9" ry="5" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" transform="rotate(-18 8 18)" />
            <ellipse cx="38" cy="18" rx="9" ry="5" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" transform="rotate(18 38 18)" />
            <ellipse cx="23" cy="20" rx="12" ry="10" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" />
            <circle cx="19" cy="19" r="1.5" fill="#1D4ED8" />
            <circle cx="27" cy="19" r="1.5" fill="#1D4ED8" />
            <ellipse cx="16" cy="22" rx="2.2" ry="1.2" fill="#FCA5A5" opacity="0.7" />
            <ellipse cx="30" cy="22" rx="2.2" ry="1.2" fill="#FCA5A5" opacity="0.7" />
            <path d="M16 32 L30 32" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'emerald-sparks':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <circle cx="180" cy="18" r="22" fill="#22C55E" opacity="0.24" />
          <circle cx="232" cy="34" r="20" fill="#4ADE80" opacity="0.3" />
          {[
            [156, 16, 2.2], [174, 34, 1.8], [188, 12, 2.5], [202, 26, 3],
            [218, 14, 1.8], [228, 38, 2.6], [244, 20, 2.2], [250, 42, 1.5],
            [196, 44, 1.7], [212, 34, 2.1], [238, 10, 1.8], [164, 42, 1.6],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={i % 2 === 0 ? '#86EFAC' : '#22C55E'} opacity="0.92" />
          ))}
        </svg>
      );
    case 'blood-moon':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <circle cx="222" cy="24" r="22" fill="#EF4444" opacity="0.92" />
          <circle cx="222" cy="24" r="28" fill="#DC2626" opacity="0.26" />
          {/* Spires + raven silhouette */}
          <path d="M136 56 L150 34 L158 56 L172 28 L184 56 Z" fill="#18080A" opacity="0.92" />
          <path
            d="M196 36 C206 24 222 22 232 28 L244 26 L236 33 L244 42 L226 42 L214 56 L196 56 Z"
            fill="#0F0507"
          />
          <circle cx="228" cy="29" r="1.4" fill="#FDE047" />
        </svg>
      );
    case 'eyes':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          {[
            [162, 18, 13, 6],
            [196, 12, 16, 7],
            [184, 38, 14, 6],
            [228, 28, 20, 9],
            [244, 46, 12, 5],
            [242, 10, 11, 5],
          ].map(([cx, cy, rx, ry], i) => (
            <g key={i}>
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#F8FAFC" opacity="0.9" />
              <circle cx={cx} cy={cy} r={ry * 0.65} fill="#090B12" />
              <circle cx={cx - 1.5} cy={cy - 1} r="1.1" fill="#FFF" />
            </g>
          ))}
        </svg>
      );
    case 'wolf-eye':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <path
            d="M118 28 Q165 6 226 16 Q244 20 260 28 L260 56 L130 56 Q160 40 198 38 Z"
            fill="#E5E7EB"
            opacity="0.22"
          />
          <path d="M138 14 L188 18 L170 28 Z" fill="#F8FAFC" opacity="0.32" />
          <path d="M148 36 L204 34 L180 48 Z" fill="#F8FAFC" opacity="0.2" />
          {/* Sharp glowing wolf eye */}
          <path
            d="M196 30 Q218 14 238 28 Q216 39 196 30 Z"
            fill="#F8FAFC"
            stroke="#0F172A"
            strokeWidth="2"
          />
          <circle cx="218" cy="27" r="6" fill="#0F172A" />
          <circle cx="216" cy="25" r="2" fill="#FFFFFF" />
        </svg>
      );
    case 'snow-day':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <path
            d="M130 40 Q180 10 220 30 T260 18"
            stroke="#7DD3FC"
            strokeWidth="12"
            strokeOpacity="0.28"
            fill="none"
          />
          {[
            [156, 16, 4], [182, 34, 3], [202, 14, 4.5], [224, 38, 3.5], [244, 22, 5],
            [170, 26, 2], [216, 24, 2], [236, 12, 2.2],
          ].map(([x, y, s], i) => (
            <rect
              key={i}
              x={x}
              y={y}
              width={s}
              height={s}
              fill="#FFFFFF"
              opacity={i < 5 ? 0.92 : 0.65}
              shapeRendering="crispEdges"
            />
          ))}
        </svg>
      );
    case 'stars-stripes':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          {/* Right half bold stripes matching the user's exact example, clear of left text */}
          <rect x="174" y="0" width="86" height="8" fill="#BE123C" />
          <rect x="174" y="8" width="86" height="8" fill="#CBD5E1" opacity="0.88" />
          <rect x="174" y="16" width="86" height="8" fill="#BE123C" />
          <rect x="174" y="24" width="86" height="8" fill="#CBD5E1" opacity="0.88" />
          <rect x="174" y="32" width="86" height="8" fill="#BE123C" />
          <rect x="174" y="40" width="86" height="8" fill="#CBD5E1" opacity="0.88" />
          <rect x="174" y="48" width="86" height="8" fill="#BE123C" />
          {/* Left blue canton with crisp stars */}
          <rect x="0" y="0" width="174" height="56" fill="#1E3A8A" opacity="0.92" />
          {[
            [102, 12], [128, 12], [154, 12],
            [115, 28], [141, 28],
            [102, 44], [128, 44], [154, 44],
          ].map(([cx, cy], idx) => (
            <polygon
              key={idx}
              points={`${cx},${cy - 6} ${cx + 2},${cy - 2} ${cx + 6},${cy - 2} ${cx + 3},${cy + 1} ${cx + 4},${cy + 5} ${cx},${cy + 3} ${cx - 4},${cy + 5} ${cx - 3},${cy + 1} ${cx - 6},${cy - 2} ${cx - 2},${cy - 2}`}
              fill="#FFFFFF"
              opacity="0.24"
            />
          ))}
        </svg>
      );
    case 'sakura':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <path d="M168 56 Q204 28 260 22" stroke="#581C87" strokeWidth="3" fill="none" />
          {[
            [178, 18, 7], [202, 28, 9], [222, 14, 8], [244, 26, 10], [234, 42, 6],
          ].map(([cx, cy, r], i) => (
            <g key={i} opacity="0.92">
              <circle cx={cx} cy={cy} r={r} fill="#F9A8D4" />
              <circle cx={cx - r * 0.4} cy={cy - r * 0.3} r={r * 0.45} fill="#FCE7F3" />
            </g>
          ))}
        </svg>
      );
    case 'cyber-grid':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          {[140, 165, 190, 215, 240].map((x) => (
            <line key={x} x1={x} y1="0" x2={x - 18} y2="56" stroke="#22D3EE" strokeWidth="1" opacity="0.45" />
          ))}
          {[14, 28, 42].map((y) => (
            <line key={y} x1="120" y1={y} x2="260" y2={y} stroke="#EC4899" strokeWidth="1.2" opacity="0.55" />
          ))}
          <circle cx="222" cy="24" r="14" fill="#F472B6" opacity="0.65" />
        </svg>
      );
    case 'gold-crown':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <polygon
            points="186,42 192,16 208,28 220,10 232,28 248,16 254,42"
            fill="#FDE047"
            stroke="#78350F"
            strokeWidth="2"
            opacity="0.92"
          />
          <rect x="186" y="42" width="68" height="6" rx="2" fill="#F59E0B" />
          <circle cx="220" cy="10" r="3" fill="#FFF" />
        </svg>
      );
    case 'synth-sun':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <circle cx="220" cy="30" r="20" fill="#FDE047" opacity="0.9" />
          <rect x="196" y="30" width="48" height="3" fill="#DB2777" />
          <rect x="196" y="37" width="48" height="3" fill="#6D28D9" />
          <rect x="196" y="44" width="48" height="3" fill="#140C26" />
        </svg>
      );
    case 'ember':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <path d="M168 56 Q190 22 214 38 Q232 8 258 40 L260 56 Z" fill="#F97316" opacity="0.7" />
          <path d="M188 56 Q208 30 228 46 Q244 24 260 48 L260 56 Z" fill="#FDE047" opacity="0.75" />
          <circle cx="192" cy="16" r="2.2" fill="#FDE047" />
          <circle cx="232" cy="12" r="2" fill="#FB923C" />
        </svg>
      );
    case 'ocean-wave':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <path d="M120 34 Q160 18 196 34 T260 28 L260 56 L120 56 Z" fill="#38BDF8" opacity="0.45" />
          <path d="M140 44 Q180 28 216 44 T260 38 L260 56 L140 56 Z" fill="#5EEAD4" opacity="0.6" />
        </svg>
      );
    case 'neon-bolts':
      return (
        <svg viewBox="0 0 260 56" className="h-full w-full" preserveAspectRatio="xMaxYMid slice">
          <polygon points="212,2 192,30 208,30 198,54 228,22 210,22" fill="#38BDF8" opacity="0.9" />
          <polygon points="242,8 228,28 239,28 232,48 254,22 240,22" fill="#FDE047" opacity="0.82" />
        </svg>
      );
    default:
      return null;
  }
};

/** Renders the equipped nameplate background layer cleanly behind avatars & names */
export const NameplateBackdrop: React.FC<{
  nameplateId?: string | null;
  className?: string;
}> = ({ nameplateId, className = '' }) => {
  const plate = findNameplate(nameplateId);
  if (!plate) return null;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] ${className}`}
      style={{ background: plate.artBackground }}
    >
      <span className="absolute inset-0 block">
        <NameplateMotifSvg motif={plate.svgMotif} />
      </span>
      <span
        className="absolute inset-0 block"
        style={{ background: plate.overlayGradient }}
      />
    </span>
  );
};

/** Preview card widget used inside Shop -> Nameplates */
export const NameplatePreviewBar: React.FC<{
  nameplate: NameplateItem;
  avatarUrl?: string;
  label?: string;
  compact?: boolean;
}> = ({ nameplate, avatarUrl, label, compact = false }) => (
  <div
    className={`relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border-2 border-[#11131C] shadow-[2px_2px_0px_#11131C] ${
      compact ? 'h-11 px-2.5' : 'h-12 px-3'
    }`}
    style={{ borderColor: nameplate.borderColor }}
  >
    <NameplateBackdrop nameplateId={nameplate.id} />
    <div className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-[#334155]/90">
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="h-3 w-3 rounded-full bg-white/40" />
      )}
    </div>
    {label ? (
      <span className="relative z-10 truncate text-xs font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        {label}
      </span>
    ) : (
      <span className="relative z-10 h-2.5 w-24 rounded-full bg-white/25" />
    )}
  </div>
);
