import React from 'react';
import { ScreenBuddyItem } from '../utils/screenBuddies';

export type BuddyMotionPose =
  | 'stand'
  | 'walkA'
  | 'walkB'
  | 'sit'
  | 'hop'
  | 'fall'
  | 'hurt'
  | 'sleep'
  | 'eat'
  | 'car'
  | 'skateboard'
  | 'music'
  | 'phone'
  | 'coffee';

export type BuddyEyePose =
  | 'center'
  | 'left'
  | 'right'
  | 'blink'
  | 'happy'
  | 'hurt'
  | 'sad'
  | 'sleep'
  | 'wide';

interface PixelBuddySpriteProps {
  buddy: ScreenBuddyItem;
  pose?: BuddyMotionPose;
  eyePose?: BuddyEyePose;
  breathe?: boolean;
  facing?: 'right' | 'left';
  size?: number;
  className?: string;
  hideShadow?: boolean;
  showBandage?: boolean;
}

interface PxRect {
  x: number;
  y: number;
  w?: number;
  h?: number;
  c: string;
}

export const PixelBuddySprite: React.FC<PixelBuddySpriteProps> = ({
  buddy,
  pose = 'stand',
  eyePose = 'center',
  breathe = false,
  facing = 'right',
  size = 68,
  className = '',
  hideShadow = false,
  showBandage = false,
}) => {
  const p = buddy.palette;
  const isSittingPose =
    pose === 'sit' || pose === 'hurt' || pose === 'sleep' || pose === 'eat';
  const isMusicBob = pose === 'music' && breathe;
  const headBob =
    pose === 'hop' || pose === 'fall'
      ? -1
      : isMusicBob
      ? 1
      : breathe
      ? 1
      : 0;
  const torsoBob =
    pose === 'hop' || pose === 'fall'
      ? -1
      : isMusicBob
      ? 1
      : breathe
      ? 1
      : 0;
  const sitDrop = pose === 'hurt' ? 2 : isSittingPose ? 1 : 0;
  const dy = headBob + sitDrop + (pose === 'car' ? 1 : 0);
  const bodyDy = torsoBob + sitDrop + (pose === 'car' ? 1 : 0);

  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x, y, w, h, c });
  };

  /* ------------------------------------------------------------------------
   * 1. GROUND SHADOW (hidden when airborne, in car, or on skateboard)
   * ------------------------------------------------------------------------ */
  if (!hideShadow && pose !== 'fall' && pose !== 'car') {
    px(6, 19, 'rgba(17,19,28,0.22)', 8, 1);
  }

  /* ------------------------------------------------------------------------
   * 2. BACK HAIR / TAIL / CAPE BEHIND BODY
   * ------------------------------------------------------------------------ */
  if ((buddy.variant === 'neko' || buddy.variant === 'kitsune') && pose !== 'car') {
    const tailWag =
      pose === 'walkA' || pose === 'fall' || breathe ? -1 : 0;
    const tailTip =
      buddy.variant === 'kitsune' ? p.extra || p.accent : p.extra || p.hairDark;
    const tailBase =
      buddy.variant === 'kitsune' ? p.hair : p.extra || p.hairDark;
    px(2, 13 + tailWag, p.outline, 2, 2);
    px(3, 14 + tailWag, tailBase, 2, 2);
    px(1, 12 + tailWag, p.outline, 2, 2);
    px(2, 12 + tailWag, tailTip, 1, 2);
  }

  if (buddy.variant === 'knight' && pose !== 'car') {
    const capeSway =
      pose === 'walkA' || pose === 'skateboard'
        ? -1
        : pose === 'walkB'
        ? 1
        : 0;
    px(4 + Math.min(0, capeSway), 13 + bodyDy, p.outline, 1, 3);
    px(5, 13 + bodyDy, p.outfitShade, 1, 3);
  }

  /* ------------------------------------------------------------------------
   * 3. SIDE HAIR / TWIN-DRILLS / TWIN-TAILS
   * ------------------------------------------------------------------------ */
  if (buddy.variant === 'drill') {
    const drillBob =
      pose === 'fall' ? -2 : pose === 'walkA' ? -1 : breathe ? 1 : 0;
    // Left twin drill
    px(1, 5 + drillBob, p.outline, 4, 6);
    px(2, 4 + drillBob, p.outline, 3, 2);
    px(2, 5 + drillBob, p.hair, 3, 5);
    px(2, 6 + drillBob, p.hairLight, 2, 1);
    px(2, 8 + drillBob, p.hairDark, 3, 1);
    px(3, 10 + drillBob, p.hairDark, 2, 1);

    // Right twin drill
    px(15, 5 + drillBob, p.outline, 4, 6);
    px(15, 4 + drillBob, p.outline, 3, 2);
    px(15, 5 + drillBob, p.hair, 3, 5);
    px(16, 6 + drillBob, p.hairLight, 2, 1);
    px(15, 8 + drillBob, p.hairDark, 3, 1);
    px(15, 10 + drillBob, p.hairDark, 2, 1);
  }

  if (buddy.variant === 'twintail') {
    const tailSwing =
      pose === 'fall'
        ? -1
        : pose === 'walkA' || pose === 'skateboard'
        ? -1
        : pose === 'walkB'
        ? 1
        : 0;
    // Left long twin-tail
    px(2 + tailSwing, 5 + dy, p.outline, 3, 10);
    px(1 + tailSwing, 8 + dy, p.outline, 4, 7);
    px(3 + tailSwing, 5 + dy, p.hair, 2, 9);
    px(2 + tailSwing, 8 + dy, p.hair, 2, 6);
    px(2 + tailSwing, 13 + dy, p.hairDark, 2, 1);
    px(4, 5 + dy, p.trim, 2, 2);

    // Right long twin-tail
    px(15 - tailSwing, 5 + dy, p.outline, 3, 10);
    px(15 - tailSwing, 8 + dy, p.outline, 4, 7);
    px(15 - tailSwing, 5 + dy, p.hair, 2, 9);
    px(16 - tailSwing, 8 + dy, p.hair, 2, 6);
    px(16 - tailSwing, 13 + dy, p.hairDark, 2, 1);
    px(14, 5 + dy, p.trim, 2, 2);
  }

  /* ------------------------------------------------------------------------
   * 4. LEGS & FEET (hidden when seated inside pixel car)
   * ------------------------------------------------------------------------ */
  if (pose === 'car') {
    // Seated inside car — legs tucked behind car body
  } else if (isSittingPose) {
    // Seated tucked legs extending forward (hurt splays slightly wider)
    const splay = pose === 'hurt' ? 1 : 0;
    px(6 - splay, 16, p.outline, 3, 2);
    px(11 + splay, 16, p.outline, 3, 2);
    px(7 - splay, 16, p.shoe, 2, 1);
    px(11 + splay, 16, p.shoe, 2, 1);
    px(7 - splay, 15, p.skinShade, 1, 1);
    px(12 + splay, 15, p.skinShade, 1, 1);
  } else if (pose === 'skateboard') {
    // Skateboarding wide balanced stance
    px(5, 16, p.outline, 3, 3);
    px(6, 17, p.shoe, 2, 1);
    px(12, 16, p.outline, 3, 3);
    px(12, 17, p.shoe, 2, 1);
  } else if (pose === 'fall') {
    // Airborne flailing legs
    const kick = breathe ? 1 : 0;
    px(6, 15 + kick, p.outline, 3, 3);
    px(7, 16 + kick, p.shoe, 2, 1);
    px(11, 16 - kick, p.outline, 3, 3);
    px(11, 17 - kick, p.shoe, 2, 1);
  } else if (pose === 'walkA') {
    px(6, 15, p.outline, 3, 3);
    px(7, 16, p.shoe, 2, 1);
    px(11, 16, p.outline, 3, 3);
    px(11, 16, p.skinShade, 2, 1);
    px(11, 17, p.shoe, 2, 1);
  } else if (pose === 'walkB') {
    px(6, 16, p.outline, 3, 3);
    px(7, 16, p.skinShade, 2, 1);
    px(7, 17, p.shoe, 2, 1);
    px(11, 15, p.outline, 3, 3);
    px(11, 16, p.shoe, 2, 1);
  } else if (pose === 'hop') {
    px(6, 15, p.outline, 3, 3);
    px(7, 16, p.shoe, 2, 1);
    px(11, 15, p.outline, 3, 3);
    px(11, 16, p.shoe, 2, 1);
  } else {
    px(6, 16, p.outline, 3, 3);
    px(7, 16, p.skinShade, 1, 1);
    px(7, 17, p.shoe, 2, 1);
    px(11, 16, p.outline, 3, 3);
    px(12, 16, p.skinShade, 1, 1);
    px(11, 17, p.shoe, 2, 1);
  }

  /* ------------------------------------------------------------------------
   * 5. TORSO, ARMS & OUTFIT
   * ------------------------------------------------------------------------ */
  px(6, 12 + bodyDy, p.outline, 8, 5);
  px(7, 12 + bodyDy, p.outfit, 6, 3);
  px(7, 14 + bodyDy, p.outfitShade, 6, 1);
  if (pose !== 'car') {
    px(6, 15 + bodyDy, p.outline, 8, 1);
    px(7, 15 + bodyDy, p.trim, 6, 1);
  }
  px(9, 12 + bodyDy, p.skin, 2, 1);
  px(9, 13 + bodyDy, p.accent, 2, 2);

  // Arms by pose
  if (pose === 'hop' || pose === 'fall') {
    // Raised arms (excited hop or falling panic!)
    const armJitter = pose === 'fall' && breathe ? -1 : 0;
    px(4, 9 + bodyDy + armJitter, p.outline, 2, 3);
    px(5, 10 + bodyDy + armJitter, p.skin, 1, 1);
    px(14, 9 + bodyDy - armJitter, p.outline, 2, 3);
    px(14, 10 + bodyDy - armJitter, p.skin, 1, 1);
  } else if (pose === 'hurt') {
    // One hand holding head/cheek in ouch pose
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 9 + bodyDy, p.outline, 2, 3);
    px(14, 10 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'eat') {
    // Arm lifting snack to mouth
    const chewLift = breathe ? -1 : 0;
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy + chewLift, p.outline, 2, 3);
    px(14, 11 + bodyDy + chewLift, p.skin, 1, 1);
  } else if (pose === 'phone') {
    // Holding a glowing tiny pixel phone in front
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy, p.outline, 2, 3);
    px(14, 12 + bodyDy, p.skin, 1, 1);
    // Mini glowing phone
    px(15, 9 + bodyDy, '#11131C', 3, 4);
    px(16, 10 + bodyDy, '#38BDF8', 1, 2);
  } else if (pose === 'coffee') {
    // Holding a warm steaming pixel mug
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy, p.outline, 2, 3);
    px(14, 12 + bodyDy, p.skin, 1, 1);
    px(15, 11 + bodyDy, '#11131C', 3, 3);
    px(16, 12 + bodyDy, '#F8FAFC', 2, 2);
    px(16, 11 + bodyDy, '#78350F', 2, 1);
  } else if (pose === 'car') {
    // Hands forward on steering wheel
    px(5, 13 + bodyDy, p.outline, 2, 2);
    px(13, 13 + bodyDy, p.outline, 2, 2);
    px(14, 13 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'skateboard') {
    // Outstretched balance arms
    px(3, 11 + bodyDy, p.outline, 3, 2);
    px(4, 12 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy, p.outline, 3, 2);
    px(15, 12 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'walkA') {
    px(4, 13 + bodyDy, p.outline, 2, 3);
    px(5, 14 + bodyDy, p.skin, 1, 1);
    px(14, 12 + bodyDy, p.outline, 2, 3);
    px(14, 13 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'walkB') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 13 + bodyDy, p.outline, 2, 3);
    px(14, 14 + bodyDy, p.skin, 1, 1);
  } else {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 12 + bodyDy, p.outline, 2, 3);
    px(14, 13 + bodyDy, p.skin, 1, 1);
  }

  if (buddy.variant === 'knight' && pose !== 'car' && pose !== 'phone' && pose !== 'coffee') {
    px(14, 12 + bodyDy, p.outline, 3, 4);
    px(15, 13 + bodyDy, p.extra || '#CBD5E1', 1, 2);
  }

  /* ------------------------------------------------------------------------
   * 6. HEAD, FACE, HAIR & EYES
   * ------------------------------------------------------------------------ */
  px(5, 4 + dy, p.outline, 10, 8);
  px(4, 5 + dy, p.outline, 12, 6);

  // Skin face
  px(6, 7 + dy, p.skin, 8, 4);
  px(6, 10 + dy, p.skinShade, 8, 1);

  // Hair crown & bangs
  px(6, 4 + dy, p.hair, 8, 4);
  px(5, 5 + dy, p.hair, 10, 3);
  px(7, 5 + dy, p.hairLight, 2, 1);
  px(11, 5 + dy, p.hairLight, 2, 1);
  px(6, 7 + dy, p.hair, 2, 2);
  px(9, 7 + dy, p.hair, 2, 1);
  px(12, 7 + dy, p.hair, 2, 2);
  px(5, 7 + dy, p.hairDark, 1, 3);
  px(14, 7 + dy, p.hairDark, 1, 3);

  // Variant Top Hat / Ears / Ahoge
  if (buddy.variant === 'drill') {
    const ahogeShift = pose === 'walkA' || pose === 'car' ? 1 : 0;
    px(9 + ahogeShift, 1 + dy, p.hair, 2, 1);
    px(10 + ahogeShift, 2 + dy, p.hairLight, 1, 1);
    px(9, 3 + dy, p.hair, 1, 1);
  } else if (buddy.variant === 'neko' || buddy.variant === 'kitsune') {
    const earOuter =
      buddy.variant === 'kitsune' ? p.hair : p.extra || p.outline;
    const earInner =
      buddy.variant === 'kitsune' ? p.extra || p.accent : p.trim;
    px(5, 2 + dy, p.outline, 3, 3);
    px(6, 2 + dy, earOuter, 2, 2);
    px(6, 3 + dy, earInner, 1, 1);
    px(12, 2 + dy, p.outline, 3, 3);
    px(12, 2 + dy, earOuter, 2, 2);
    px(13, 3 + dy, earInner, 1, 1);
  } else if (buddy.variant === 'knight') {
    px(6, 6 + dy, p.trim, 8, 1);
    px(9, 6 + dy, p.accent, 2, 1);
  } else if (buddy.variant === 'mage') {
    px(9, 0 + dy, p.outline, 3, 2);
    px(7, 1 + dy, p.outline, 6, 3);
    px(4, 4 + dy, p.outline, 12, 2);
    px(8, 2 + dy, p.outfit, 4, 2);
    px(5, 4 + dy, p.outfit, 10, 1);
    px(9, 3 + dy, p.accent, 2, 1);
  }

  // Pixel Headphones overlay when vibing to music
  if (pose === 'music') {
    px(5, 3 + dy, '#11131C', 10, 1);
    px(4, 4 + dy, '#11131C', 1, 5);
    px(15, 4 + dy, '#11131C', 1, 5);
    px(3, 6 + dy, p.accent, 2, 3);
    px(15, 6 + dy, p.accent, 2, 3);
  }

  /* ------------------------------------------------------------------------
   * 7. ANIMATED EYES & EXPRESSIONS
   * ------------------------------------------------------------------------ */
  if (eyePose === 'blink' || eyePose === 'sleep') {
    px(7, 9 + dy, p.eye, 2, 1);
    px(11, 9 + dy, p.eye, 2, 1);
    if (eyePose === 'sleep') {
      px(9, 10 + dy, '#FB7185', 2, 1); // tiny peaceful sleepy mouth
    }
  } else if (eyePose === 'hurt') {
    // > < wincing eyes + tiny ouch blush/mouth
    px(6, 8 + dy, p.eye, 1, 1);
    px(7, 9 + dy, p.eye, 1, 1);
    px(6, 10 + dy, p.eye, 1, 1);
    px(13, 8 + dy, p.eye, 1, 1);
    px(12, 9 + dy, p.eye, 1, 1);
    px(13, 10 + dy, p.eye, 1, 1);
    px(9, 10 + dy, '#F43F5E', 2, 1);
  } else if (eyePose === 'sad') {
    // T_T teary sad eyes with blue pixel tears
    px(7, 8 + dy, p.eye, 2, 1);
    px(11, 8 + dy, p.eye, 2, 1);
    px(7, 9 + dy, '#38BDF8', 1, 2);
    px(12, 9 + dy, '#38BDF8', 1, 2);
    px(9, 10 + dy, p.eye, 2, 1);
  } else if (eyePose === 'wide') {
    // O O surprised / falling eyes + little 'o' mouth
    px(7, 8 + dy, '#FFFFFF', 2, 2);
    px(7, 8 + dy, p.eye, 1, 2);
    px(11, 8 + dy, '#FFFFFF', 2, 2);
    px(12, 8 + dy, p.eye, 1, 2);
    px(9, 10 + dy, '#FB7185', 2, 1);
  } else if (eyePose === 'happy') {
    px(7, 8 + dy, p.eye, 1, 1);
    px(8, 9 + dy, p.eye, 1, 1);
    px(11, 9 + dy, p.eye, 1, 1);
    px(12, 8 + dy, p.eye, 1, 1);
    px(6, 10 + dy, '#FB7185', 1, 1);
    px(13, 10 + dy, '#FB7185', 1, 1);
  } else {
    const eyeShift = eyePose === 'left' ? -1 : eyePose === 'right' ? 1 : 0;
    const lx = Math.max(6, Math.min(8, 7 + eyeShift));
    const rx = Math.max(11, Math.min(13, 12 + eyeShift));
    px(lx, 8 + dy, p.eye, 1, 2);
    px(rx, 8 + dy, p.eye, 1, 2);
    if (p.eyeGlow) {
      px(lx, 9 + dy, p.eyeGlow, 1, 1);
      px(rx, 9 + dy, p.eyeGlow, 1, 1);
    }
  }

  // Cute tiny white/pink band-aid on cheek when hurt
  if (showBandage || pose === 'hurt') {
    px(12, 10 + dy, '#FFFFFF', 2, 1);
    px(12, 10 + dy, '#FDA4AF', 1, 1);
  }

  // Animated chewing mouth when eating
  if (pose === 'eat' && breathe) {
    px(9, 10 + dy, '#F43F5E', 2, 1);
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      shapeRendering="crispEdges"
      aria-label={buddy.name}
      className={`select-none ${className}`}
      style={{
        imageRendering: 'pixelated',
        transform: facing === 'left' ? 'scaleX(-1)' : undefined,
      }}
    >
      {rects.map((r, idx) => (
        <rect
          key={idx}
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

interface LiveBuddyPreviewProps {
  buddy: ScreenBuddyItem;
  size?: number;
  patrolWidth?: number;
  patrolHeight?: number;
  forcedMode?: 'auto' | 'walk' | 'idle' | 'sit' | 'hop';
}

export const LiveBuddyPreview: React.FC<LiveBuddyPreviewProps> = ({
  buddy,
  size = 76,
  patrolWidth = 44,
  patrolHeight,
  forcedMode = 'auto',
}) => {
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 240);
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  const cycle = tick % 36;
  const activeMode =
    forcedMode !== 'auto'
      ? forcedMode
      : cycle < 16
      ? 'walk'
      : cycle < 26
      ? 'idle'
      : cycle < 33
      ? 'sit'
      : 'hop';

  let pose: BuddyMotionPose = 'stand';
  if (activeMode === 'walk') {
    const step = tick % 4;
    pose = step === 0 ? 'walkA' : step === 2 ? 'walkB' : 'stand';
  } else if (activeMode === 'sit') {
    pose = 'sit';
  } else if (activeMode === 'hop') {
    pose = tick % 2 === 0 ? 'hop' : 'stand';
  }

  const breathe = tick % 6 >= 3;
  const blinkTick = tick % 19 === 0;
  const eyePose: BuddyEyePose =
    activeMode === 'hop'
      ? 'happy'
      : blinkTick
      ? 'blink'
      : activeMode === 'walk'
      ? 'right'
      : tick % 16 < 5
      ? 'left'
      : tick % 16 < 11
      ? 'center'
      : 'right';

  // Smooth 2D figure-eight patrol (up/down + left/right) inside preview stages
  const theta = ((tick % 48) / 48) * Math.PI * 2;
  const velX = Math.cos(theta);
  const facing: 'right' | 'left' =
    activeMode === 'walk' && velX < 0 ? 'left' : 'right';
  const resolvedPatrolHeight =
    patrolHeight ?? (patrolWidth > 0 ? Math.round(patrolWidth * 0.42) : 0);
  const offsetX =
    activeMode === 'walk' && patrolWidth > 0
      ? Math.round(Math.sin(theta) * (patrolWidth * 0.5))
      : 0;
  const offsetY =
    activeMode === 'walk' && resolvedPatrolHeight > 0
      ? Math.round(Math.sin(theta * 2) * (resolvedPatrolHeight * 0.5))
      : 0;

  return (
    <div
      className="flex items-center justify-center transition-transform duration-150"
      style={{ transform: `translate3d(${offsetX}px, ${offsetY}px, 0)` }}
    >
      <PixelBuddySprite
        buddy={buddy}
        pose={pose}
        eyePose={eyePose}
        breathe={breathe}
        facing={facing}
        size={size}
      />
    </div>
  );
};
