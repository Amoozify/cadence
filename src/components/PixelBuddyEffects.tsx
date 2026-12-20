import React from 'react';

export type PixelFoodKind =
  | 'ramen'
  | 'burger'
  | 'pizza'
  | 'boba'
  | 'cake'
  | 'onigiri';

export const PIXEL_FOOD_KINDS: PixelFoodKind[] = [
  'ramen',
  'burger',
  'pizza',
  'boba',
  'cake',
  'onigiri',
];

export const PIXEL_FOOD_LABELS: Record<PixelFoodKind, string> = {
  ramen: 'Ramen',
  burger: 'Burger',
  pizza: 'Pizza',
  boba: 'Boba',
  cake: 'Cake',
  onigiri: 'Onigiri',
};

interface PxRect {
  x: number;
  y: number;
  w?: number;
  h?: number;
  c: string;
}

/* --------------------------------------------------------------------------
 * Crisp Pixel Convertible Car (buddy sits inside!)
 * -------------------------------------------------------------------------- */
export const PixelCarProp: React.FC<{
  accentColor: string;
  facing: 'right' | 'left';
  wheelFrame: number;
  size?: number;
}> = ({ accentColor, facing, wheelFrame, size = 96 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };

  // Ground shadow
  px(2, 17, 'rgba(17,19,28,0.28)', 24, 1);

  // Windshield frame (right side)
  px(17, 6, '#11131C', 2, 4);
  px(18, 7, '#BAE6FD', 1, 3);
  px(19, 8, '#7DD3FC', 1, 2);

  // Main car body outline
  px(2, 9, '#11131C', 23, 6);
  px(1, 10, '#11131C', 25, 4);
  px(3, 8, '#11131C', 5, 2); // spoiler / trunk lip

  // Car paint fill
  px(3, 10, accentColor, 21, 3);
  px(4, 9, accentColor, 3, 1);
  // Gloss highlight stripe
  px(4, 10, 'rgba(255,255,255,0.45)', 18, 1);
  // Lower bumper / shadow trim
  px(3, 13, '#1E293B', 21, 1);
  px(2, 12, '#CBD5E1', 2, 1); // rear bumper
  px(23, 12, '#CBD5E1', 2, 1); // front bumper

  // Headlight + tail light
  px(24, 10, '#FDE047', 2, 2);
  px(1, 10, '#F43F5E', 2, 2);

  // Door line + handle
  px(11, 11, '#11131C', 1, 2);
  px(13, 11, '#F8FAFC', 2, 1);

  // Front & rear wheel wells + animated spinning rims
  const drawWheel = (cx: number) => {
    px(cx - 2, 13, '#11131C', 5, 5);
    px(cx - 1, 14, '#334155', 3, 3);
    if (wheelFrame % 2 === 0) {
      px(cx, 15, '#E2E8F0', 1, 1);
      px(cx - 1, 15, '#94A3B8', 1, 1);
      px(cx + 1, 15, '#94A3B8', 1, 1);
    } else {
      px(cx, 15, '#F8FAFC', 1, 1);
      px(cx, 14, '#94A3B8', 1, 1);
      px(cx, 16, '#94A3B8', 1, 1);
    }
  };
  drawWheel(7);
  drawWheel(20);

  // Little exhaust puff behind car
  if (wheelFrame % 3 !== 2) {
    const puffDrift = wheelFrame % 2;
    px(0, 12 - puffDrift, 'rgba(226,232,240,0.85)', 2, 2);
  }

  return (
    <svg
      width={size}
      height={Math.round((size * 18) / 28)}
      viewBox="0 0 28 18"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{
        imageRendering: 'pixelated',
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
      }}
    >
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={r.y}
          width={r.w ?? 1}
          height={r.h ?? 1}
          fill={r.c}
        />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Crisp Pixel Skateboard
 * -------------------------------------------------------------------------- */
export const PixelSkateboardProp: React.FC<{
  accentColor: string;
  facing: 'right' | 'left';
  wheelFrame: number;
  size?: number;
}> = ({ accentColor, facing, wheelFrame, size = 64 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };

  // Deck (upturned nose & tail)
  px(1, 1, '#11131C', 2, 2);
  px(15, 1, '#11131C', 2, 2);
  px(2, 2, '#11131C', 14, 2);
  px(3, 2, accentColor, 12, 1);
  px(2, 1, '#FDE047', 1, 1);
  px(15, 1, '#FDE047', 1, 1);

  // Trucks & spinning wheels
  px(4, 4, '#94A3B8', 2, 1);
  px(12, 4, '#94A3B8', 2, 1);
  const wheelColor = wheelFrame % 2 === 0 ? '#F43F5E' : '#FB7185';
  px(4, 4, '#11131C', 3, 3);
  px(5, 5, wheelColor, 1, 1);
  px(11, 4, '#11131C', 3, 3);
  px(12, 5, wheelColor, 1, 1);

  return (
    <svg
      width={size}
      height={Math.round((size * 7) / 18)}
      viewBox="0 0 18 7"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{
        imageRendering: 'pixelated',
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
      }}
    >
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={r.y}
          width={r.w ?? 1}
          height={r.h ?? 1}
          fill={r.c}
        />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Crisp Pixel Food Props (when buddy gets hungry & eats!)
 * -------------------------------------------------------------------------- */
export const PixelFoodProp: React.FC<{
  kind: PixelFoodKind;
  frame: number;
  size?: number;
}> = ({ kind, frame, size = 28 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };

  const steamLift = frame % 2;

  if (kind === 'ramen') {
    // Steam wisps
    px(4, 1 - steamLift, '#E2E8F0', 1, 2);
    px(7, 0 + steamLift, '#CBD5E1', 1, 2);
    // Chopsticks
    px(8, 2, '#78350F', 3, 1);
    px(9, 1, '#92400E', 3, 1);
    // Noodles & egg
    px(2, 4, '#FDE047', 8, 2);
    px(3, 3, '#FFFFFF', 2, 2);
    px(4, 4, '#FB923C', 1, 1);
    px(6, 4, '#22C55E', 2, 1);
    // Bowl
    px(1, 5, '#11131C', 10, 5);
    px(2, 6, '#EF4444', 8, 3);
    px(2, 7, '#FDE047', 8, 1);
    px(3, 10, '#11131C', 6, 1);
  } else if (kind === 'burger') {
    px(2, 2, '#11131C', 8, 2);
    px(3, 2, '#F59E0B', 6, 2); // top bun
    px(4, 2, '#FEF3C7', 1, 1); // sesame
    px(7, 2, '#FEF3C7', 1, 1);
    px(2, 4, '#22C55E', 8, 1); // lettuce
    px(2, 5, '#FACC15', 8, 1); // cheese
    px(2, 6, '#78350F', 8, 2); // patty
    px(2, 8, '#11131C', 8, 2);
    px(3, 8, '#D97706', 6, 1); // bottom bun
  } else if (kind === 'pizza') {
    px(5, 1, '#11131C', 2, 2);
    px(4, 3, '#11131C', 4, 2);
    px(3, 5, '#11131C', 6, 3);
    px(2, 8, '#11131C', 8, 2);
    px(5, 2, '#FACC15', 2, 2);
    px(4, 4, '#FACC15', 4, 3);
    px(3, 7, '#FACC15', 6, 1);
    px(5, 5, '#EF4444', 1, 1); // pepperoni
    px(6, 7, '#EF4444', 2, 1);
    px(2, 8, '#D97706', 8, 2); // crust
  } else if (kind === 'boba') {
    // Straw
    px(6, 0, '#11131C', 1, 3);
    px(7, 0, '#F43F5E', 1, 3);
    // Cup
    px(3, 3, '#11131C', 6, 8);
    px(4, 4, '#FDE68A', 4, 5);
    px(3, 3, '#F8FAFC', 6, 1); // lid
    // Pearls
    px(4, 9, '#1E1B4B', 1, 1);
    px(6, 9, '#1E1B4B', 1, 1);
    px(5, 8, '#1E1B4B', 1, 1);
  } else if (kind === 'cake') {
    // Strawberry on top
    px(5, 1, '#EF4444', 2, 2);
    px(5, 0, '#22C55E', 2, 1);
    // Cake slice
    px(2, 3, '#11131C', 8, 7);
    px(3, 4, '#FFF1F2', 6, 2); // frosting
    px(3, 6, '#FBCFE8', 6, 2); // sponge
    px(3, 8, '#F43F5E', 6, 1); // jam
  } else {
    // Onigiri rice ball
    px(4, 2, '#11131C', 4, 2);
    px(3, 4, '#11131C', 6, 3);
    px(2, 7, '#11131C', 8, 3);
    px(4, 3, '#FFFFFF', 4, 5);
    px(3, 5, '#FFFFFF', 6, 4);
    px(4, 7, '#1E293B', 4, 3); // nori seaweed
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={r.y}
          width={r.w ?? 1}
          height={r.h ?? 1}
          fill={r.c}
        />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Retro Pixel Speech Cloud Bubble with Typewriter Reveal
 * -------------------------------------------------------------------------- */
export interface PixelSpeechCloudProps {
  text: string;
  typedChars: number;
  tone?: 'normal' | 'hurt' | 'hungry' | 'happy' | 'car' | 'sleep';
  shiftX?: number;
}

export const PixelSpeechCloud: React.FC<PixelSpeechCloudProps> = ({
  text,
  typedChars,
  tone = 'normal',
  shiftX = 0,
}) => {
  const safeCount = Math.max(0, Math.min(text.length, typedChars));
  const visible = text.slice(0, safeCount);
  const isTyping = safeCount < text.length;

  const toneStyle =
    tone === 'hurt'
      ? 'border-[#E11D48] bg-[#FFF1F2] text-[#881337] shadow-[3px_3px_0px_#881337] dark:border-[#FB7185] dark:bg-[#2E101C] dark:text-[#FFE4E6] dark:shadow-[3px_3px_0px_#06070C]'
      : tone === 'hungry'
      ? 'border-[#D97706] bg-[#FFFBEB] text-[#78350F] shadow-[3px_3px_0px_#78350F] dark:border-[#FBBF24] dark:bg-[#271E0E] dark:text-[#FEF3C7] dark:shadow-[3px_3px_0px_#06070C]'
      : tone === 'car'
      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1E3A8A] shadow-[3px_3px_0px_#1E3A8A] dark:border-[#60A5FA] dark:bg-[#152039] dark:text-[#DBEAFE] dark:shadow-[3px_3px_0px_#06070C]'
      : tone === 'sleep'
      ? 'border-[#6366F1] bg-[#EEF2FF] text-[#312E81] shadow-[3px_3px_0px_#312E81] dark:border-[#818CF8] dark:bg-[#1A1B36] dark:text-[#E0E7FF] dark:shadow-[3px_3px_0px_#06070C]'
      : 'border-[#11131C] bg-white text-[#11131C] shadow-[3px_3px_0px_#11131C] dark:border-[#4B5580] dark:bg-[#181D31] dark:text-[#F1F4FF] dark:shadow-[3px_3px_0px_#06070C]';

  const dotBorder =
    tone === 'hurt'
      ? 'border-[#E11D48] bg-[#FFF1F2] dark:border-[#FB7185] dark:bg-[#2E101C]'
      : tone === 'hungry'
      ? 'border-[#D97706] bg-[#FFFBEB] dark:border-[#FBBF24] dark:bg-[#271E0E]'
      : tone === 'car'
      ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#60A5FA] dark:bg-[#152039]'
      : tone === 'sleep'
      ? 'border-[#6366F1] bg-[#EEF2FF] dark:border-[#818CF8] dark:bg-[#1A1B36]'
      : 'border-[#11131C] bg-white dark:border-[#4B5580] dark:bg-[#181D31]';

  return (
    <div
      style={{ transform: `translateX(calc(-50% + ${Math.round(shiftX)}px))` }}
      className="pointer-events-none absolute bottom-[calc(100%+12px)] left-1/2 z-30 flex w-max flex-col items-center"
    >
      {/* Single-line stepped pixel cloud bubble */}
      <div
        className={`relative w-max border-2 px-3 py-1.5 text-center font-mono text-[11px] font-bold leading-none tracking-tight whitespace-nowrap ${toneStyle}`}
        style={{
          imageRendering: 'pixelated',
          borderRadius: '4px',
        }}
      >
        {/* Stepped pixel cloud puffs on top & sides */}
        <span
          aria-hidden="true"
          className={`absolute -top-2 left-4 h-2 w-6 border-x-2 border-t-2 ${dotBorder}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -top-1.5 right-4 h-1.5 w-4 border-x-2 border-t-2 ${dotBorder}`}
        />
        <span
          aria-hidden="true"
          className={`absolute top-1.5 -left-1.5 h-3 w-1.5 border-y-2 border-l-2 ${dotBorder}`}
        />
        <span
          aria-hidden="true"
          className={`absolute top-1.5 -right-1.5 h-3 w-1.5 border-y-2 border-r-2 ${dotBorder}`}
        />

        {visible.length === 0 ? (
          <span className="inline-flex items-center gap-1 opacity-75">
            <span className="inline-block h-1.5 w-1.5 animate-pulse bg-current" />
            <span className="inline-block h-1.5 w-1.5 animate-pulse bg-current [animation-delay:120ms]" />
            <span className="inline-block h-1.5 w-1.5 animate-pulse bg-current [animation-delay:240ms]" />
          </span>
        ) : (
          <span>
            {visible}
            {isTyping && (
              <span className="ml-0.5 inline-block h-2.5 w-1.5 translate-y-[1px] animate-pulse bg-current" />
            )}
          </span>
        )}
      </div>

      {/* Stepped pixel cloud tail */}
      <div
        style={{ transform: `translateX(${Math.round(-shiftX * 0.45)}px)` }}
        className="mt-0.5 flex flex-col items-center gap-0.5"
      >
        <span className={`block h-2 w-2.5 border-2 ${dotBorder}`} />
        <span className={`block h-1.5 w-1.5 border-2 ${dotBorder}`} />
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * Crisp Pixel Umbrella Prop
 * -------------------------------------------------------------------------- */
export const PixelUmbrellaProp: React.FC<{
  accentColor: string;
  size?: number;
}> = ({ accentColor, size = 56 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  px(7, 0, '#11131C', 2, 1);
  px(4, 1, '#11131C', 8, 2);
  px(2, 3, '#11131C', 12, 3);
  px(1, 5, '#11131C', 14, 1);
  px(5, 2, accentColor, 6, 3);
  px(3, 3, accentColor, 10, 2);
  px(6, 2, '#FFFFFF', 2, 3);
  px(10, 3, '#FFFFFF', 2, 2);
  // Handle
  px(7, 6, '#78350F', 1, 7);
  px(8, 12, '#78350F', 2, 1);

  return (
    <svg
      width={size}
      height={Math.round((size * 14) / 16)}
      viewBox="0 0 16 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Crisp Pixel Balloon Prop
 * -------------------------------------------------------------------------- */
export const PixelBalloonProp: React.FC<{
  accentColor: string;
  frame: number;
  size?: number;
}> = ({ accentColor, frame, size = 34 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  const sway = frame % 2;
  px(3, 0, '#11131C', 6, 7);
  px(2, 1, '#11131C', 8, 5);
  px(3, 1, accentColor, 6, 5);
  px(4, 2, '#FFFFFF', 2, 2);
  px(5, 7, '#11131C', 2, 1);
  // Wavy string
  px(5 + sway, 8, '#CBD5E1', 1, 2);
  px(6 - sway, 10, '#CBD5E1', 1, 2);
  px(5, 12, '#CBD5E1', 1, 2);

  return (
    <svg
      width={size}
      height={Math.round((size * 14) / 12)}
      viewBox="0 0 12 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Crisp Pixel Artist Easel Prop
 * -------------------------------------------------------------------------- */
export const PixelEaselProp: React.FC<{
  accentColor: string;
  size?: number;
}> = ({ accentColor, size = 36 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  // Wooden legs
  px(5, 0, '#78350F', 2, 14);
  px(2, 9, '#92400E', 2, 5);
  px(8, 9, '#92400E', 2, 5);
  // Canvas
  px(1, 2, '#11131C', 10, 8);
  px(2, 3, '#FFFBEB', 8, 6);
  // Tiny sunset + heart painting
  px(3, 7, '#22C55E', 6, 2);
  px(3, 4, '#38BDF8', 6, 3);
  px(7, 4, '#FDE047', 2, 2);
  px(4, 5, accentColor, 2, 2);

  return (
    <svg
      width={size}
      height={Math.round((size * 14) / 12)}
      viewBox="0 0 12 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Animated Flapping Pixel Butterfly
 * -------------------------------------------------------------------------- */
export const PixelButterflyProp: React.FC<{
  frame: number;
  size?: number;
}> = ({ frame, size = 24 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  const wingsOpen = frame % 2 === 0;
  // Body
  px(4, 2, '#11131C', 1, 5);
  if (wingsOpen) {
    px(1, 1, '#F472B6', 3, 3);
    px(5, 1, '#F472B6', 3, 3);
    px(2, 2, '#FDE047', 1, 1);
    px(6, 2, '#FDE047', 1, 1);
    px(2, 4, '#C084FC', 2, 2);
    px(5, 4, '#C084FC', 2, 2);
  } else {
    px(3, 1, '#F472B6', 1, 4);
    px(5, 1, '#F472B6', 1, 4);
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 9 8"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Flickering Pixel Campfire (Duo Scene!)
 * -------------------------------------------------------------------------- */
export const PixelCampfireProp: React.FC<{
  frame: number;
  size?: number;
}> = ({ frame, size = 44 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  const flicker = frame % 2;
  // Glow base
  px(1, 11, 'rgba(251,146,60,0.35)', 12, 2);
  // Crossed logs
  px(2, 10, '#11131C', 10, 3);
  px(3, 10, '#78350F', 8, 2);
  px(4, 11, '#92400E', 6, 1);
  // Animated flames
  px(4, 5, '#EF4444', 6, 5);
  px(5, 3 + flicker, '#F97316', 4, 6);
  px(6, 1 + (1 - flicker), '#F97316', 2, 3);
  px(6, 5 + flicker, '#FDE047', 2, 4);
  px(5 + flicker, 2, '#FDE047', 1, 1); // spark

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Pulsing Retro Pixel Boombox (Duo Dance Party!)
 * -------------------------------------------------------------------------- */
export const PixelBoomboxProp: React.FC<{
  frame: number;
  size?: number;
}> = ({ frame, size = 46 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  const pulse = frame % 2 === 0;
  // Handle
  px(4, 2, '#11131C', 8, 1);
  px(4, 3, '#11131C', 1, 2);
  px(11, 3, '#11131C', 1, 2);
  // Body
  px(1, 4, '#11131C', 14, 7);
  px(2, 5, '#475569', 12, 5);
  px(2, 5, '#94A3B8', 12, 1);
  // Speakers
  px(3, 6, '#1E293B', 3, 3);
  px(10, 6, '#1E293B', 3, 3);
  px(4, 7, pulse ? '#38BDF8' : '#F472B6', 1, 1);
  px(11, 7, pulse ? '#F472B6' : '#38BDF8', 1, 1);
  // Cassette deck
  px(7, 6, '#11131C', 2, 3);
  px(7, 7, '#FDE047', 2, 1);

  return (
    <svg
      width={size}
      height={Math.round((size * 12) / 16)}
      viewBox="0 0 16 12"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Wrapped Pixel Gift Box (Duo Surprise!)
 * -------------------------------------------------------------------------- */
export const PixelGiftBoxProp: React.FC<{
  size?: number;
}> = ({ size = 30 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  // Ribbon bow
  px(3, 1, '#FDE047', 2, 2);
  px(7, 1, '#FDE047', 2, 2);
  // Lid
  px(1, 3, '#11131C', 10, 3);
  px(2, 4, '#FB7185', 8, 1);
  // Box
  px(2, 6, '#11131C', 8, 5);
  px(3, 6, '#F43F5E', 6, 4);
  // Gold cross ribbon
  px(5, 3, '#FDE047', 2, 7);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Crisp Pixel Surfboard Prop
 * -------------------------------------------------------------------------- */
export const PixelSurfboardProp: React.FC<{
  accentColor: string;
  size?: number;
}> = ({ accentColor, size = 64 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  px(2, 2, '#11131C', 14, 2);
  px(1, 2, '#11131C', 2, 1);
  px(16, 1, '#11131C', 2, 2);
  px(3, 2, accentColor, 13, 1);
  px(6, 2, '#FFFFFF', 4, 1);
  px(4, 4, '#38BDF8', 10, 1);

  return (
    <svg
      width={size}
      height={Math.round((size * 6) / 18)}
      viewBox="0 0 18 6"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Cute Pixel Snowman Prop
 * -------------------------------------------------------------------------- */
export const PixelSnowmanProp: React.FC<{
  size?: number;
}> = ({ size = 38 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  px(4, 1, '#11131C', 4, 2);
  px(3, 3, '#11131C', 6, 1);
  px(3, 4, '#FFFFFF', 6, 3);
  px(4, 5, '#11131C', 1, 1);
  px(7, 5, '#11131C', 1, 1);
  px(5, 6, '#F97316', 2, 1);
  px(3, 7, '#EF4444', 6, 1);
  px(2, 8, '#FFFFFF', 8, 5);
  px(5, 9, '#11131C', 1, 1);
  px(5, 11, '#11131C', 1, 1);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Pixel Treasure Chest (Duo Treasure Hunt!)
 * -------------------------------------------------------------------------- */
export const PixelTreasureChestProp: React.FC<{
  open?: boolean;
  size?: number;
}> = ({ open = false, size = 40 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  px(2, open ? 2 : 4, '#78350F', 10, 3);
  px(2, open ? 2 : 4, '#FACC15', 1, 3);
  px(11, open ? 2 : 4, '#FACC15', 1, 3);
  if (open) {
    px(3, 5, '#FDE047', 8, 2);
    px(5, 4, '#38BDF8', 2, 1);
    px(8, 4, '#F43F5E', 2, 1);
  }
  px(2, 7, '#11131C', 10, 5);
  px(3, 8, '#92400E', 8, 3);
  px(6, 7, '#FACC15', 2, 2);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

/* --------------------------------------------------------------------------
 * Pixel Tea Table (Duo Tea Party!)
 * -------------------------------------------------------------------------- */
export const PixelTeaTableProp: React.FC<{
  size?: number;
}> = ({ size = 42 }) => {
  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };
  // Teapot & teacups
  px(5, 3, '#F472B6', 4, 3);
  px(4, 4, '#F472B6', 1, 1);
  px(9, 4, '#F472B6', 1, 1);
  px(2, 5, '#FFFFFF', 2, 1);
  px(10, 5, '#FFFFFF', 2, 1);
  // Tablecloth & legs
  px(1, 6, '#FFFBEB', 12, 2);
  px(2, 8, '#78350F', 2, 5);
  px(10, 8, '#78350F', 2, 5);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      shapeRendering="crispEdges"
      className="pointer-events-none select-none"
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w ?? 1} height={r.h ?? 1} fill={r.c} />
      ))}
    </svg>
  );
};

