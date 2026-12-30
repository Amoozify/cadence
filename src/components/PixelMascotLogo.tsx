import React from 'react';

interface PixelMascotLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
  monoColor?: string;
  orbColor?: string;
}

/**
 * Exact pixel-art recreation of the purple Voskchat mascot with teal & gold
 * collar and floating side orbs, rendered razor-sharp with zero external files.
 */
export const PixelMascotLogo: React.FC<PixelMascotLogoProps> = ({
  size = 40,
  animated = false,
  className = '',
  monoColor,
  orbColor,
}) => {
  const outline = monoColor ? '#00000000' : '#261047';
  const body = monoColor ?? '#9B30FF';
  const bodyDark = monoColor ?? '#6D1FC4';
  const bodyLight = monoColor ?? '#C77DFF';
  const cheek = monoColor ?? '#D89CFF';
  const eye = monoColor ? '#11131C' : '#090612';
  const sparkle = '#FFFFFF';
  const nose = monoColor ?? '#B3246E';
  const collarDark = monoColor ?? '#1B4B5A';
  const collarTeal = monoColor ?? '#1E8A82';
  const gold = monoColor ?? '#F5A623';
  const goldHi = monoColor ?? '#FFE066';
  const orb = orbColor ?? monoColor ?? '#8B2CFF';
  const orbLight = orbColor ? '#E9D5FF' : monoColor ? '#FFFFFF' : '#D29BFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 20"
      fill="none"
      shapeRendering="crispEdges"
      className={`${animated ? 'vosk-pixel-mascot-wrap' : ''} ${className}`}
      aria-label="Voskchat pixel mascot"
    >
      {/* Left floating pixel orb */}
      <g className={animated ? 'vosk-pixel-orb-left' : undefined}>
        <rect x="1" y="10" width="3" height="3" fill={bodyDark} />
        <rect x="2" y="9" width="1" height="1" fill={orb} />
        <rect x="0" y="11" width="1" height="1" fill={orb} />
        <rect x="2" y="13" width="1" height="1" fill={bodyDark} />
        <rect x="4" y="11" width="1" height="1" fill={orb} />
        <rect x="1" y="10" width="1" height="1" fill={orbLight} />
        <rect x="2" y="10" width="1" height="1" fill={goldHi} />
        <rect x="2" y="11" width="1" height="1" fill={orbLight} />
      </g>

      {/* Right floating pixel orb */}
      <g className={animated ? 'vosk-pixel-orb-right' : undefined}>
        <rect x="20" y="9" width="3" height="3" fill={bodyDark} />
        <rect x="21" y="8" width="1" height="1" fill={orb} />
        <rect x="19" y="10" width="1" height="1" fill={orb} />
        <rect x="21" y="12" width="1" height="1" fill={bodyDark} />
        <rect x="23" y="10" width="1" height="1" fill={orb} />
        <rect x="20" y="9" width="1" height="1" fill={orbLight} />
        <rect x="21" y="9" width="1" height="1" fill={goldHi} />
        <rect x="21" y="10" width="1" height="1" fill={orbLight} />
      </g>

      {/* Main creature group (bounces in animated mode) */}
      <g className={animated ? 'vosk-pixel-body-hop' : undefined}>
        {/* Ears + Top outline */}
        <rect x="8" y="1" width="8" height="1" fill={outline} />
        <rect x="6" y="2" width="2" height="1" fill={outline} />
        <rect x="16" y="2" width="2" height="1" fill={outline} />
        <rect x="5" y="3" width="1" height="2" fill={outline} />
        <rect x="18" y="3" width="1" height="2" fill={outline} />
        <rect x="5" y="5" width="1" height="1" fill={bodyDark} />
        <rect x="18" y="5" width="1" height="1" fill={bodyDark} />

        {/* Body silhouette outline */}
        <rect x="6" y="6" width="1" height="2" fill={outline} />
        <rect x="17" y="6" width="1" height="2" fill={outline} />
        <rect x="5" y="8" width="1" height="7" fill={outline} />
        <rect x="18" y="8" width="1" height="7" fill={outline} />
        <rect x="6" y="15" width="1" height="1" fill={outline} />
        <rect x="17" y="15" width="1" height="1" fill={outline} />
        <rect x="5" y="16" width="1" height="2" fill={outline} />
        <rect x="18" y="16" width="1" height="2" fill={outline} />
        <rect x="6" y="17" width="12" height="1" fill={outline} />

        {/* Ears fill */}
        <rect x="6" y="3" width="2" height="3" fill={bodyDark} />
        <rect x="16" y="3" width="2" height="3" fill={bodyDark} />
        <rect x="7" y="3" width="1" height="2" fill={body} />
        <rect x="16" y="3" width="1" height="2" fill={body} />

        {/* Head & Body fill */}
        <rect x="8" y="2" width="8" height="2" fill={bodyDark} />
        <rect x="7" y="3" width="10" height="13" fill={body} />
        <rect x="6" y="8" width="12" height="7" fill={body} />
        <rect x="6" y="15" width="12" height="2" fill={bodyDark} />

        {/* Subtle side shading */}
        <rect x="6" y="10" width="1" height="5" fill={bodyDark} />
        <rect x="17" y="10" width="1" height="5" fill={bodyDark} />

        {/* Forehead T highlight */}
        <rect x="11" y="3" width="3" height="1" fill={cheek} />
        <rect x="12" y="4" width="1" height="2" fill={cheek} />

        {/* Lower muzzle / cheek patch */}
        <rect x="9" y="7" width="6" height="2" fill={cheek} />
        <rect x="8" y="8" width="8" height="2" fill={bodyLight} />

        {/* Cute blinking eyes */}
        <g className={animated ? 'vosk-pixel-eyes-blink' : undefined}>
          <rect x="9" y="5" width="2" height="2" fill={eye} />
          <rect x="10" y="5" width="1" height="1" fill={sparkle} />
          <rect x="13" y="5" width="2" height="2" fill={eye} />
          <rect x="14" y="5" width="1" height="1" fill={sparkle} />
        </g>

        {/* Nose & smiling w mouth */}
        <rect x="11" y="7" width="2" height="1" fill={nose} />
        <rect x="10" y="8" width="1" height="1" fill={outline} />
        <rect x="12" y="8" width="1" height="1" fill={outline} />
        <rect x="14" y="8" width="1" height="1" fill={outline} />
        <rect x="11" y="9" width="1" height="1" fill={outline} />
        <rect x="13" y="9" width="1" height="1" fill={outline} />

        {/* Teal & gold collar */}
        <rect x="6" y="9" width="1" height="2" fill={collarDark} />
        <rect x="7" y="10" width="10" height="1" fill={collarTeal} />
        <rect x="7" y="11" width="10" height="1" fill={collarDark} />
        <rect x="17" y="9" width="1" height="2" fill={collarDark} />
        {/* Collar gold accents */}
        <rect x="7" y="10" width="1" height="1" fill={gold} />
        <rect x="9" y="10" width="1" height="1" fill={gold} />
        <rect x="14" y="10" width="1" height="1" fill={gold} />
        <rect x="16" y="10" width="1" height="1" fill={gold} />
        {/* Center gold diamond charm */}
        <rect x="11" y="10" width="2" height="1" fill={goldHi} />
        <rect x="11" y="11" width="2" height="1" fill={gold} />

        {/* Cute tummy buttons */}
        <rect x="11" y="12" width="1" height="1" fill={outline} />
        <rect x="11" y="13" width="2" height="2" fill={outline} />
        <rect x="12" y="13" width="1" height="1" fill={gold} />

        {/* Little feet / paws */}
        <rect x="6" y="16" width="2" height="1" fill={bodyLight} />
        <rect x="16" y="16" width="2" height="1" fill={bodyLight} />
      </g>
    </svg>
  );
};
