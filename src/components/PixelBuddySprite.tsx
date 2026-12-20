import React from 'react';
import { ScreenBuddyItem } from '../utils/screenBuddies';
import { isPixelAnimalItem } from '../utils/pixelAnimals';
import { PixelAnimalSprite } from './PixelAnimalSprite';

export type BuddyMotionPose =
  | 'stand'
  | 'walkA'
  | 'walkB'
  | 'sit'
  | 'hop'
  | 'fall'
  | 'hurt'
  | 'dizzy'
  | 'sleep'
  | 'eat'
  | 'car'
  | 'skateboard'
  | 'music'
  | 'phone'
  | 'coffee'
  | 'umbrella'
  | 'balloon'
  | 'magic'
  | 'camera'
  | 'game'
  | 'paint'
  | 'box'
  | 'jetpack'
  | 'workout'
  | 'cook'
  | 'butterfly'
  | 'wave'
  | 'cheer'
  | 'meditate'
  | 'ninja'
  | 'hero'
  | 'shy'
  | 'march'
  | 'danceA'
  | 'danceB'
  | 'surf'
  | 'astro'
  | 'read';

export type BuddyEyePose =
  | 'center'
  | 'left'
  | 'right'
  | 'blink'
  | 'happy'
  | 'hurt'
  | 'sad'
  | 'sleep'
  | 'wide'
  | 'dizzy'
  | 'cool'
  | 'sparkle'
  | 'love'
  | 'concentrate';

export type BuddyHatKind =
  | 'none'
  | 'crown'
  | 'party_hat'
  | 'halo'
  | 'horns'
  | 'bunny_ears'
  | 'frog_hood'
  | 'cowboy'
  | 'top_hat'
  | 'cap'
  | 'headband'
  | 'flower'
  | 'sprout'
  | 'chef_hat'
  | 'astro_helmet'
  | 'pirate'
  | 'viking'
  | 'santa'
  | 'grad_cap'
  | 'sleep_cap'
  | 'antenna'
  | 'bow'
  | 'cat_beanie'
  | 'beret';

export type BuddyHeldItem =
  | 'none'
  | 'sword'
  | 'shield'
  | 'mic'
  | 'guitar'
  | 'donut'
  | 'icecream'
  | 'trophy'
  | 'diamond'
  | 'rose'
  | 'lantern'
  | 'broom'
  | 'fishing_rod'
  | 'watering_can'
  | 'katana'
  | 'laser'
  | 'book'
  | 'sparkler'
  | 'megaphone'
  | 'lollipop'
  | 'watermelon'
  | 'flag'
  | 'drum'
  | 'tea'
  | 'gem_staff';

interface PixelBuddySpriteProps {
  buddy: ScreenBuddyItem;
  pose?: BuddyMotionPose;
  eyePose?: BuddyEyePose;
  hat?: BuddyHatKind;
  heldItem?: BuddyHeldItem;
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
  hat = 'none',
  heldItem = 'none',
  breathe = false,
  facing = 'right',
  size = 68,
  className = '',
  hideShadow = false,
  showBandage = false,
}) => {
  if (isPixelAnimalItem(buddy)) {
    return (
      <PixelAnimalSprite
        animal={buddy}
        pose={pose}
        eyePose={eyePose}
        hat={hat}
        breathe={breathe}
        facing={facing}
        size={size}
        className={className}
        hideShadow={hideShadow}
        showBandage={showBandage}
      />
    );
  }
  const p = buddy.palette;
  const isSittingPose =
    pose === 'sit' ||
    pose === 'hurt' ||
    pose === 'sleep' ||
    pose === 'eat' ||
    pose === 'game' ||
    pose === 'meditate' ||
    pose === 'read';
  const isMusicBob = (pose === 'music' || pose === 'danceA' || pose === 'danceB') && breathe;
  const isDizzySway = pose === 'dizzy';
  const dizzyOffsetX = isDizzySway ? (breathe ? 1 : -1) : 0;
  const isFloatPose =
    pose === 'hop' ||
    pose === 'fall' ||
    pose === 'jetpack' ||
    pose === 'meditate' ||
    pose === 'astro';
  const headBob = isFloatPose ? -1 : isMusicBob ? 1 : breathe ? 1 : 0;
  const torsoBob = isFloatPose ? -1 : isMusicBob ? 1 : breathe ? 1 : 0;
  const sitDrop =
    pose === 'hurt' ? 2 : pose === 'box' ? 3 : isSittingPose ? 1 : 0;
  const dy = headBob + sitDrop + (pose === 'car' ? 1 : 0);
  const bodyDy = torsoBob + sitDrop + (pose === 'car' ? 1 : 0);

  const rects: PxRect[] = [];
  const px = (x: number, y: number, c: string, w = 1, h = 1) => {
    rects.push({ x: x + dizzyOffsetX, y, w, h, c });
  };

  /* ------------------------------------------------------------------------
   * 1. GROUND SHADOW
   * ------------------------------------------------------------------------ */
  if (
    !hideShadow &&
    pose !== 'fall' &&
    pose !== 'car' &&
    pose !== 'jetpack' &&
    pose !== 'astro'
  ) {
    px(6, 19, 'rgba(17,19,28,0.22)', 8, 1);
  }

  /* ------------------------------------------------------------------------
   * 2. BACK HAIR / TAIL / CAPE / JETPACK BEHIND BODY
   * ------------------------------------------------------------------------ */
  if (pose === 'jetpack' || pose === 'astro') {
    px(3, 10 + bodyDy, '#11131C', 3, 5);
    px(4, 11 + bodyDy, '#CBD5E1', 2, 3);
    px(4, 12 + bodyDy, p.accent, 1, 1);
    if (pose === 'jetpack') {
      const flameLen = breathe ? 3 : 2;
      px(3, 15 + bodyDy, '#F97316', 2, flameLen);
      px(4, 15 + bodyDy, '#FDE047', 1, Math.max(1, flameLen - 1));
    }
  }

  if (pose === 'hero') {
    // Flowing hero cape!
    const capeWave = breathe ? -1 : 0;
    px(2 + capeWave, 12 + bodyDy, '#B91C1C', 4, 5);
    px(3 + capeWave, 13 + bodyDy, '#EF4444', 3, 3);
  }

  if (
    (buddy.variant === 'neko' || buddy.variant === 'kitsune') &&
    pose !== 'car' &&
    pose !== 'box'
  ) {
    const tailWag =
      pose === 'walkA' || pose === 'fall' || pose === 'jetpack' || breathe
        ? -1
        : 0;
    const tailTip =
      buddy.variant === 'kitsune' ? p.extra || p.accent : p.extra || p.hairDark;
    const tailBase =
      buddy.variant === 'kitsune' ? p.hair : p.extra || p.hairDark;
    px(2, 13 + tailWag, p.outline, 2, 2);
    px(3, 14 + tailWag, tailBase, 2, 2);
    px(1, 12 + tailWag, p.outline, 2, 2);
    px(2, 12 + tailWag, tailTip, 1, 2);
  }

  if (buddy.variant === 'knight' && pose !== 'car' && pose !== 'box') {
    const capeSway =
      pose === 'walkA' || pose === 'skateboard' || pose === 'jetpack'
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
      pose === 'fall' || pose === 'jetpack'
        ? -2
        : pose === 'walkA' || pose === 'danceA'
        ? -1
        : breathe
        ? 1
        : 0;
    px(1, 5 + drillBob + (pose === 'box' ? 3 : 0), p.outline, 4, 6);
    px(2, 4 + drillBob + (pose === 'box' ? 3 : 0), p.outline, 3, 2);
    px(2, 5 + drillBob + (pose === 'box' ? 3 : 0), p.hair, 3, 5);
    px(2, 6 + drillBob + (pose === 'box' ? 3 : 0), p.hairLight, 2, 1);
    px(2, 8 + drillBob + (pose === 'box' ? 3 : 0), p.hairDark, 3, 1);
    px(3, 10 + drillBob + (pose === 'box' ? 3 : 0), p.hairDark, 2, 1);

    px(15, 5 + drillBob + (pose === 'box' ? 3 : 0), p.outline, 4, 6);
    px(15, 4 + drillBob + (pose === 'box' ? 3 : 0), p.outline, 3, 2);
    px(15, 5 + drillBob + (pose === 'box' ? 3 : 0), p.hair, 3, 5);
    px(16, 6 + drillBob + (pose === 'box' ? 3 : 0), p.hairLight, 2, 1);
    px(15, 8 + drillBob + (pose === 'box' ? 3 : 0), p.hairDark, 3, 1);
    px(15, 10 + drillBob + (pose === 'box' ? 3 : 0), p.hairDark, 2, 1);
  }

  if (buddy.variant === 'twintail') {
    const tailSwing =
      pose === 'fall' || pose === 'jetpack'
        ? -1
        : pose === 'walkA' || pose === 'skateboard' || pose === 'danceA'
        ? -1
        : pose === 'walkB' || pose === 'danceB'
        ? 1
        : 0;
    px(2 + tailSwing, 5 + dy, p.outline, 3, 10);
    px(1 + tailSwing, 8 + dy, p.outline, 4, 7);
    px(3 + tailSwing, 5 + dy, p.hair, 2, 9);
    px(2 + tailSwing, 8 + dy, p.hair, 2, 6);
    px(2 + tailSwing, 13 + dy, p.hairDark, 2, 1);
    px(4, 5 + dy, p.trim, 2, 2);

    px(15 - tailSwing, 5 + dy, p.outline, 3, 10);
    px(15 - tailSwing, 8 + dy, p.outline, 4, 7);
    px(15 - tailSwing, 5 + dy, p.hair, 2, 9);
    px(16 - tailSwing, 8 + dy, p.hair, 2, 6);
    px(16 - tailSwing, 13 + dy, p.hairDark, 2, 1);
    px(14, 5 + dy, p.trim, 2, 2);
  }

  /* ------------------------------------------------------------------------
   * 4. LEGS & FEET (hidden in car / cardboard box)
   * ------------------------------------------------------------------------ */
  if (pose === 'car' || pose === 'box') {
    // Hidden inside car or stealth cardboard box
  } else if (pose === 'meditate') {
    // Cross-legged floating lotus pose
    px(5, 15 + bodyDy, p.outline, 4, 2);
    px(11, 15 + bodyDy, p.outline, 4, 2);
    px(6, 15 + bodyDy, p.shoe, 3, 1);
    px(11, 15 + bodyDy, p.shoe, 3, 1);
  } else if (isSittingPose) {
    const splay = pose === 'hurt' ? 1 : 0;
    px(6 - splay, 16, p.outline, 3, 2);
    px(11 + splay, 16, p.outline, 3, 2);
    px(7 - splay, 16, p.shoe, 2, 1);
    px(11 + splay, 16, p.shoe, 2, 1);
    px(7 - splay, 15, p.skinShade, 1, 1);
    px(12 + splay, 15, p.skinShade, 1, 1);
  } else if (pose === 'skateboard' || pose === 'surf') {
    px(5, 16, p.outline, 3, 3);
    px(6, 17, p.shoe, 2, 1);
    px(12, 16, p.outline, 3, 3);
    px(12, 17, p.shoe, 2, 1);
  } else if (pose === 'fall' || pose === 'jetpack' || pose === 'astro') {
    const kick = breathe ? 1 : 0;
    px(6, 15 + kick, p.outline, 3, 3);
    px(7, 16 + kick, p.shoe, 2, 1);
    px(11, 16 - kick, p.outline, 3, 3);
    px(11, 17 - kick, p.shoe, 2, 1);
  } else if (pose === 'workout' || pose === 'cheer' || pose === 'danceA') {
    const spread = breathe || pose === 'danceA' ? 1 : 0;
    px(6 - spread, 16, p.outline, 3, 3);
    px(7 - spread, 17, p.shoe, 2, 1);
    px(11 + spread, 16, p.outline, 3, 3);
    px(11 + spread, 17, p.shoe, 2, 1);
  } else if (pose === 'danceB') {
    px(7, 15, p.outline, 3, 3);
    px(8, 16, p.shoe, 2, 1);
    px(11, 16, p.outline, 3, 3);
    px(11, 17, p.shoe, 2, 1);
  } else if (pose === 'dizzy') {
    px(6, 16, p.outline, 3, 3);
    px(7, 17, p.shoe, 2, 1);
    px(12, 15, p.outline, 3, 3);
    px(12, 16, p.shoe, 2, 1);
  } else if (pose === 'walkA' || pose === 'march') {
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
   * 5. TORSO, ARMS & HELD ITEMS
   * ------------------------------------------------------------------------ */
  if (pose !== 'box') {
    px(6, 12 + bodyDy, p.outline, 8, 5);
    px(7, 12 + bodyDy, p.outfit, 6, 3);
    px(7, 14 + bodyDy, p.outfitShade, 6, 1);
    if (pose !== 'car') {
      px(6, 15 + bodyDy, p.outline, 8, 1);
      px(7, 15 + bodyDy, p.trim, 6, 1);
    }
    px(9, 12 + bodyDy, p.skin, 2, 1);
    px(9, 13 + bodyDy, p.accent, 2, 2);
  }

  if (pose === 'box') {
    px(4, 12, '#11131C', 12, 7);
    px(5, 13, '#D97706', 10, 5);
    px(5, 13, '#F59E0B', 10, 1);
    px(4, 12, '#B45309', 4, 1);
    px(12, 12, '#B45309', 4, 1);
    px(9, 14, '#FEF3C7', 2, 2);
    px(9, 17, '#FEF3C7', 2, 1);
  } else if (pose === 'hop' || pose === 'fall' || pose === 'butterfly' || pose === 'cheer') {
    const armJitter = (pose === 'fall' || pose === 'butterfly' || pose === 'cheer') && breathe ? -1 : 0;
    px(4, 9 + bodyDy + armJitter, p.outline, 2, 3);
    px(5, 10 + bodyDy + armJitter, p.skin, 1, 1);
    px(14, 9 + bodyDy - armJitter, p.outline, 2, 3);
    px(14, 10 + bodyDy - armJitter, p.skin, 1, 1);
  } else if (pose === 'wave') {
    const waveShift = breathe ? -1 : 1;
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14 + waveShift, 8 + bodyDy, p.outline, 2, 4);
    px(14 + waveShift, 8 + bodyDy, p.skin, 1, 2);
  } else if (pose === 'hero') {
    px(4, 11 + bodyDy, p.outline, 2, 3);
    px(5, 12 + bodyDy, p.skin, 1, 1);
    px(14, 8 + bodyDy, p.outline, 2, 4);
    px(14, 8 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'meditate') {
    px(4, 12 + bodyDy, p.outline, 2, 2);
    px(4, 13 + bodyDy, p.skin, 1, 1);
    px(14, 12 + bodyDy, p.outline, 2, 2);
    px(15, 13 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'shy') {
    px(5, 12 + bodyDy, p.outline, 2, 3);
    px(6, 13 + bodyDy, p.skin, 1, 1);
    px(13, 12 + bodyDy, p.outline, 2, 3);
    px(13, 13 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'ninja') {
    px(2, 11 + bodyDy, p.outline, 4, 2);
    px(3, 12 + bodyDy, p.skin, 1, 1);
    px(14, 12 + bodyDy, p.outline, 3, 2);
    px(15, 12 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'danceA' || pose === 'danceB') {
    const upLeft = pose === 'danceA' ? -3 : 0;
    const upRight = pose === 'danceB' ? -3 : 0;
    px(4, 12 + bodyDy + upLeft, p.outline, 2, 3);
    px(5, 12 + bodyDy + upLeft, p.skin, 1, 1);
    px(14, 12 + bodyDy + upRight, p.outline, 2, 3);
    px(14, 12 + bodyDy + upRight, p.skin, 1, 1);
  } else if (pose === 'read') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(14, 12 + bodyDy, p.outline, 2, 3);
    // Open pixel book
    px(7, 13 + bodyDy, '#11131C', 6, 3);
    px(8, 13 + bodyDy, '#FFFBEB', 2, 2);
    px(10, 13 + bodyDy, '#FEF3C7', 2, 2);
  } else if (pose === 'dizzy') {
    const sway = breathe ? -1 : 1;
    px(3, 11 + bodyDy + sway, p.outline, 3, 2);
    px(4, 12 + bodyDy + sway, p.skin, 1, 1);
    px(14, 11 + bodyDy - sway, p.outline, 3, 2);
    px(15, 12 + bodyDy - sway, p.skin, 1, 1);
  } else if (pose === 'workout') {
    const lift = breathe ? -3 : 0;
    px(4, 11 + bodyDy + lift, p.outline, 2, 3);
    px(5, 11 + bodyDy + lift, p.skin, 1, 1);
    px(3, 9 + bodyDy + lift, '#334155', 3, 2);
    px(14, 11 + bodyDy + lift, p.outline, 2, 3);
    px(14, 11 + bodyDy + lift, p.skin, 1, 1);
    px(14, 9 + bodyDy + lift, '#334155', 3, 2);
  } else if (pose === 'game') {
    px(4, 13 + bodyDy, p.outline, 2, 2);
    px(14, 13 + bodyDy, p.outline, 2, 2);
    px(7, 13 + bodyDy, '#11131C', 6, 3);
    px(8, 14 + bodyDy, breathe ? '#48E58B' : '#38BDF8', 4, 1);
  } else if (pose === 'magic') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 10 + bodyDy, p.outline, 2, 3);
    px(14, 11 + bodyDy, p.skin, 1, 1);
    px(15, 8 + bodyDy, '#78350F', 1, 4);
    px(14, 6 + bodyDy, breathe ? '#FDE047' : '#F472B6', 3, 2);
  } else if (pose === 'camera') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(14, 11 + bodyDy, p.outline, 2, 2);
    px(13, 10 + bodyDy, '#1E293B', 5, 4);
    px(15, 11 + bodyDy, '#38BDF8', 2, 2);
    px(14, 9 + bodyDy, '#FDE047', 1, 1);
  } else if (pose === 'paint') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(14, 11 + bodyDy + (breathe ? -1 : 0), p.outline, 2, 3);
    px(15, 9 + bodyDy + (breathe ? -1 : 0), '#78350F', 1, 3);
    px(15, 8 + bodyDy + (breathe ? -1 : 0), p.accent, 2, 1);
  } else if (pose === 'cook') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(14, 11 + bodyDy, p.outline, 2, 3);
    px(15, 12 + bodyDy, '#1E293B', 4, 1);
    px(16, 13 + bodyDy, '#334155', 3, 1);
    const cakeY = breathe ? 7 : 11;
    px(16, cakeY + bodyDy, '#F59E0B', 3, 1);
    px(17, cakeY + bodyDy, '#FDE047', 1, 1);
  } else if (pose === 'umbrella' || pose === 'balloon') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 10 + bodyDy, p.outline, 2, 3);
    px(14, 11 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'hurt') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 9 + bodyDy, p.outline, 2, 3);
    px(14, 10 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'eat') {
    const chewLift = breathe ? -1 : 0;
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy + chewLift, p.outline, 2, 3);
    px(14, 11 + bodyDy + chewLift, p.skin, 1, 1);
  } else if (pose === 'phone') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy, p.outline, 2, 3);
    px(14, 12 + bodyDy, p.skin, 1, 1);
    px(15, 9 + bodyDy, '#11131C', 3, 4);
    px(16, 10 + bodyDy, '#38BDF8', 1, 2);
  } else if (pose === 'coffee') {
    px(4, 12 + bodyDy, p.outline, 2, 3);
    px(5, 13 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy, p.outline, 2, 3);
    px(14, 12 + bodyDy, p.skin, 1, 1);
    px(15, 11 + bodyDy, '#11131C', 3, 3);
    px(16, 12 + bodyDy, '#F8FAFC', 2, 2);
    px(16, 11 + bodyDy, '#78350F', 2, 1);
  } else if (pose === 'car') {
    px(5, 13 + bodyDy, p.outline, 2, 2);
    px(13, 13 + bodyDy, p.outline, 2, 2);
    px(14, 13 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'skateboard' || pose === 'surf') {
    px(3, 11 + bodyDy, p.outline, 3, 2);
    px(4, 12 + bodyDy, p.skin, 1, 1);
    px(14, 11 + bodyDy, p.outline, 3, 2);
    px(15, 12 + bodyDy, p.skin, 1, 1);
  } else if (pose === 'walkA' || pose === 'march') {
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

  /* ------------------------------------------------------------------------
   * 5B. HELD PIXEL ITEMS (24 distinct crisp accessories!)
   * ------------------------------------------------------------------------ */
  if (heldItem !== 'none' && pose !== 'car' && pose !== 'box') {
    const hY = bodyDy;
    if (heldItem === 'sword' || heldItem === 'katana') {
      const bladeColor = heldItem === 'katana' ? '#F8FAFC' : '#38BDF8';
      px(16, 6 + hY, '#11131C', 2, 7);
      px(16, 7 + hY, bladeColor, 1, 5);
      px(15, 12 + hY, '#FACC15', 3, 1);
      px(16, 13 + hY, '#78350F', 1, 2);
    } else if (heldItem === 'shield') {
      px(1, 11 + hY, '#11131C', 4, 5);
      px(2, 12 + hY, p.accent, 2, 3);
      px(2, 13 + hY, '#FDE047', 1, 1);
    } else if (heldItem === 'mic') {
      px(16, 9 + hY, '#11131C', 2, 5);
      px(16, 8 + hY, '#94A3B8', 2, 2);
      px(16, 10 + hY, '#334155', 1, 3);
    } else if (heldItem === 'guitar') {
      px(15, 10 + hY, '#11131C', 4, 5);
      px(16, 11 + hY, p.accent, 2, 3);
      px(18, 7 + hY, '#78350F', 1, 4);
    } else if (heldItem === 'donut') {
      px(15, 11 + hY, '#F59E0B', 4, 4);
      px(16, 11 + hY, '#F472B6', 3, 2);
      px(16, 12 + hY, '#FFFFFF', 1, 1);
    } else if (heldItem === 'icecream') {
      px(16, 13 + hY, '#D97706', 2, 3);
      px(15, 10 + hY, '#F472B6', 4, 3);
      px(16, 9 + hY, '#FFFBEB', 2, 2);
    } else if (heldItem === 'trophy') {
      px(15, 8 + hY, '#FDE047', 4, 3);
      px(16, 11 + hY, '#F59E0B', 2, 2);
      px(15, 13 + hY, '#78350F', 4, 1);
    } else if (heldItem === 'diamond') {
      px(15, 10 + hY, '#38BDF8', 4, 2);
      px(16, 9 + hY, '#BAE6FD', 2, 1);
      px(16, 12 + hY, '#0284C7', 2, 2);
    } else if (heldItem === 'rose') {
      px(16, 10 + hY, '#22C55E', 1, 4);
      px(15, 8 + hY, '#F43F5E', 3, 2);
    } else if (heldItem === 'lantern') {
      px(16, 10 + hY, '#78350F', 1, 2);
      px(15, 12 + hY, '#11131C', 3, 4);
      px(16, 13 + hY, breathe ? '#FDE047' : '#FB923C', 1, 2);
    } else if (heldItem === 'broom') {
      px(16, 6 + hY, '#78350F', 1, 9);
      px(15, 14 + hY, '#F59E0B', 3, 3);
    } else if (heldItem === 'fishing_rod') {
      px(16, 7 + hY, '#78350F', 1, 6);
      px(17, 6 + hY, '#92400E', 3, 1);
      px(20, 7 + hY, '#CBD5E1', 1, 6);
      px(20, 13 + hY, '#38BDF8', 1, 1);
    } else if (heldItem === 'watering_can') {
      px(15, 12 + hY, '#38BDF8', 4, 3);
      px(19, 11 + hY, '#0284C7', 2, 2);
    } else if (heldItem === 'laser') {
      px(15, 11 + hY, '#334155', 4, 2);
      px(19, 11 + hY, breathe ? '#48E58B' : '#38BDF8', 3, 1);
    } else if (heldItem === 'book') {
      px(15, 11 + hY, p.accent, 3, 4);
      px(16, 12 + hY, '#FFFBEB', 2, 2);
    } else if (heldItem === 'sparkler') {
      px(16, 11 + hY, '#94A3B8', 1, 4);
      px(15, 8 + hY, breathe ? '#FDE047' : '#F472B6', 3, 3);
    } else if (heldItem === 'megaphone') {
      px(15, 11 + hY, '#EF4444', 2, 2);
      px(17, 10 + hY, '#F8FAFC', 3, 4);
    } else if (heldItem === 'lollipop') {
      px(16, 12 + hY, '#F8FAFC', 1, 4);
      px(15, 8 + hY, '#F472B6', 3, 4);
      px(16, 9 + hY, '#FDE047', 1, 2);
    } else if (heldItem === 'watermelon') {
      px(15, 11 + hY, '#22C55E', 4, 3);
      px(16, 11 + hY, '#EF4444', 2, 2);
    } else if (heldItem === 'flag') {
      px(16, 6 + hY, '#CBD5E1', 1, 9);
      px(17, 6 + hY, p.accent, 4, 3);
    } else if (heldItem === 'drum') {
      px(14, 12 + hY, '#EF4444', 5, 4);
      px(14, 12 + hY, '#F8FAFC', 5, 1);
    } else if (heldItem === 'tea') {
      px(15, 12 + hY, '#22C55E', 3, 3);
      px(16, 10 + hY, '#E2E8F0', 1, 1);
    } else if (heldItem === 'gem_staff') {
      px(16, 6 + hY, '#78350F', 1, 10);
      px(15, 4 + hY, '#38BDF8', 3, 3);
      px(16, 5 + hY, '#FFFFFF', 1, 1);
    }
  }

  if (
    buddy.variant === 'knight' &&
    heldItem === 'none' &&
    pose !== 'car' &&
    pose !== 'box' &&
    pose !== 'phone' &&
    pose !== 'coffee' &&
    pose !== 'game' &&
    pose !== 'magic' &&
    pose !== 'camera' &&
    pose !== 'paint' &&
    pose !== 'cook'
  ) {
    px(14, 12 + bodyDy, p.outline, 3, 4);
    px(15, 13 + bodyDy, p.extra || '#CBD5E1', 1, 2);
  }

  /* ------------------------------------------------------------------------
   * 6. HEAD, FACE, HAIR & VARIANT DETAILS
   * ------------------------------------------------------------------------ */
  px(5, 4 + dy, p.outline, 10, 8);
  px(4, 5 + dy, p.outline, 12, 6);

  px(6, 7 + dy, p.skin, 8, 4);
  px(6, 10 + dy, p.skinShade, 8, 1);

  px(6, 4 + dy, p.hair, 8, 4);
  px(5, 5 + dy, p.hair, 10, 3);
  px(7, 5 + dy, p.hairLight, 2, 1);
  px(11, 5 + dy, p.hairLight, 2, 1);
  px(6, 7 + dy, p.hair, 2, 2);
  px(9, 7 + dy, p.hair, 2, 1);
  px(12, 7 + dy, p.hair, 2, 2);
  px(5, 7 + dy, p.hairDark, 1, 3);
  px(14, 7 + dy, p.hairDark, 1, 3);

  if (buddy.variant === 'drill' && hat === 'none') {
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
  } else if (buddy.variant === 'mage' && hat === 'none') {
    px(9, 0 + dy, p.outline, 3, 2);
    px(7, 1 + dy, p.outline, 6, 3);
    px(4, 4 + dy, p.outline, 12, 2);
    px(8, 2 + dy, p.outfit, 4, 2);
    px(5, 4 + dy, p.outfit, 10, 1);
    px(9, 3 + dy, p.accent, 2, 1);
  }

  /* ------------------------------------------------------------------------
   * 6B. PIXEL HATS & HEADGEAR (24 distinct hats!)
   * ------------------------------------------------------------------------ */
  const effectiveHat: BuddyHatKind =
    hat !== 'none'
      ? hat
      : pose === 'paint'
      ? 'beret'
      : pose === 'cook'
      ? 'chef_hat'
      : pose === 'astro'
      ? 'astro_helmet'
      : pose === 'ninja'
      ? 'headband'
      : 'none';

  if (effectiveHat === 'crown') {
    px(6, 1 + dy, '#11131C', 8, 3);
    px(6, 2 + dy, '#FACC15', 8, 2);
    px(6, 1 + dy, '#FDE047', 2, 1);
    px(9, 1 + dy, '#FDE047', 2, 1);
    px(12, 1 + dy, '#FDE047', 2, 1);
    px(9, 2 + dy, '#F43F5E', 2, 1);
  } else if (effectiveHat === 'party_hat') {
    px(8, 1 + dy, '#11131C', 4, 3);
    px(9, 0 + dy, '#FDE047', 2, 1);
    px(8, 2 + dy, p.accent, 4, 2);
    px(9, 1 + dy, '#38BDF8', 2, 1);
  } else if (effectiveHat === 'halo') {
    px(6, -1 + dy, '#FDE047', 8, 1);
    px(5, 0 + dy, '#FACC15', 1, 1);
    px(14, 0 + dy, '#FACC15', 1, 1);
  } else if (effectiveHat === 'horns') {
    px(4, 1 + dy, '#EF4444', 2, 3);
    px(3, 0 + dy, '#FDE047', 2, 2);
    px(14, 1 + dy, '#EF4444', 2, 3);
    px(15, 0 + dy, '#FDE047', 2, 2);
  } else if (effectiveHat === 'bunny_ears') {
    px(6, -2 + dy, '#FFFFFF', 2, 6);
    px(7, -1 + dy, '#FDA4AF', 1, 4);
    px(12, -2 + dy, '#FFFFFF', 2, 6);
    px(12, -1 + dy, '#FDA4AF', 1, 4);
  } else if (effectiveHat === 'frog_hood') {
    px(5, 2 + dy, '#22C55E', 10, 3);
    px(6, 1 + dy, '#FFFFFF', 2, 2);
    px(12, 1 + dy, '#FFFFFF', 2, 2);
    px(7, 2 + dy, '#11131C', 1, 1);
    px(12, 2 + dy, '#11131C', 1, 1);
  } else if (effectiveHat === 'cowboy') {
    px(4, 3 + dy, '#78350F', 12, 1);
    px(6, 1 + dy, '#92400E', 8, 2);
    px(6, 2 + dy, '#F59E0B', 8, 1);
  } else if (effectiveHat === 'top_hat') {
    px(5, 3 + dy, '#11131C', 10, 1);
    px(7, -1 + dy, '#11131C', 6, 4);
    px(7, 2 + dy, '#F43F5E', 6, 1);
  } else if (effectiveHat === 'cap') {
    px(6, 2 + dy, p.accent, 8, 2);
    px(12, 3 + dy, '#11131C', 5, 1);
  } else if (effectiveHat === 'headband') {
    px(5, 5 + dy, '#EF4444', 10, 1);
    px(2, 5 + dy, '#EF4444', 2, 2);
  } else if (effectiveHat === 'flower') {
    px(13, 2 + dy, '#F472B6', 3, 3);
    px(14, 3 + dy, '#FDE047', 1, 1);
  } else if (effectiveHat === 'sprout') {
    px(9, 1 + dy, '#22C55E', 2, 3);
    px(7, 0 + dy, '#4ADE80', 3, 2);
    px(11, 1 + dy, '#22C55E', 2, 1);
  } else if (effectiveHat === 'chef_hat') {
    px(6, 0 + dy, '#FFFFFF', 8, 3);
    px(5, 1 + dy, '#FFFFFF', 10, 2);
    px(6, 3 + dy, '#CBD5E1', 8, 1);
  } else if (effectiveHat === 'astro_helmet') {
    px(4, 3 + dy, '#E2E8F0', 12, 1);
    px(3, 4 + dy, '#CBD5E1', 1, 8);
    px(16, 4 + dy, '#CBD5E1', 1, 8);
    px(6, 6 + dy, 'rgba(56,189,248,0.35)', 8, 4);
  } else if (effectiveHat === 'pirate') {
    px(4, 2 + dy, '#11131C', 12, 2);
    px(6, 0 + dy, '#1E293B', 8, 2);
    px(9, 1 + dy, '#FFFFFF', 2, 2);
  } else if (effectiveHat === 'viking') {
    px(6, 2 + dy, '#94A3B8', 8, 2);
    px(4, 1 + dy, '#F8FAFC', 2, 3);
    px(14, 1 + dy, '#F8FAFC', 2, 3);
  } else if (effectiveHat === 'santa') {
    px(6, 1 + dy, '#EF4444', 8, 2);
    px(5, 3 + dy, '#FFFFFF', 10, 1);
    px(13, 0 + dy, '#FFFFFF', 2, 2);
  } else if (effectiveHat === 'grad_cap') {
    px(4, 2 + dy, '#1E293B', 12, 1);
    px(7, 3 + dy, '#1E293B', 6, 1);
    px(14, 3 + dy, '#FDE047', 1, 3);
  } else if (effectiveHat === 'sleep_cap') {
    px(6, 2 + dy, '#6366F1', 8, 2);
    px(13, 3 + dy, '#FFFFFF', 2, 2);
  } else if (effectiveHat === 'antenna') {
    px(9, 1 + dy, '#94A3B8', 2, 3);
    px(8, -1 + dy, breathe ? '#48E58B' : '#38BDF8', 4, 2);
  } else if (effectiveHat === 'bow') {
    px(7, 2 + dy, '#F43F5E', 2, 2);
    px(11, 2 + dy, '#F43F5E', 2, 2);
    px(9, 3 + dy, '#FB7185', 2, 1);
  } else if (effectiveHat === 'cat_beanie') {
    px(5, 2 + dy, '#334155', 10, 3);
    px(5, 0 + dy, '#334155', 2, 2);
    px(13, 0 + dy, '#334155', 2, 2);
  } else if (effectiveHat === 'beret' && buddy.variant !== 'mage') {
    px(6, 2 + dy, '#11131C', 8, 2);
    px(7, 2 + dy, p.accent, 6, 2);
    px(9, 1 + dy, '#11131C', 2, 1);
  }

  // Pixel Headphones overlay when vibing to music
  if (pose === 'music' || pose === 'danceA' || pose === 'danceB') {
    px(5, 3 + dy, '#11131C', 10, 1);
    px(4, 4 + dy, '#11131C', 1, 5);
    px(15, 4 + dy, '#11131C', 1, 5);
    px(3, 6 + dy, p.accent, 2, 3);
    px(15, 6 + dy, p.accent, 2, 3);
  }

  /* ------------------------------------------------------------------------
   * 7. ANIMATED EYES & EXPRESSIONS
   * ------------------------------------------------------------------------ */
  if (eyePose === 'dizzy') {
    if (breathe) {
      px(6, 8 + dy, p.eye, 2, 1);
      px(7, 9 + dy, '#38BDF8', 1, 1);
      px(6, 10 + dy, p.eye, 2, 1);
      px(12, 8 + dy, p.eye, 2, 1);
      px(12, 9 + dy, '#38BDF8', 1, 1);
      px(12, 10 + dy, p.eye, 2, 1);
    } else {
      px(7, 8 + dy, p.eye, 1, 2);
      px(6, 9 + dy, '#F472B6', 1, 1);
      px(12, 8 + dy, p.eye, 1, 2);
      px(13, 9 + dy, '#F472B6', 1, 1);
    }
    px(6, 10 + dy, '#FB7185', 1, 1);
    px(13, 10 + dy, '#FB7185', 1, 1);
    px(9, 10 + dy, '#FB7185', 2, 1);
  } else if (eyePose === 'cool') {
    px(5, 8 + dy, '#0F172A', 10, 1);
    px(6, 8 + dy, '#0F172A', 4, 2);
    px(11, 8 + dy, '#0F172A', 4, 2);
    px(7, 8 + dy, '#38BDF8', 1, 1);
    px(12, 8 + dy, '#38BDF8', 1, 1);
    px(9, 10 + dy, '#FB7185', 2, 1);
  } else if (eyePose === 'love') {
    px(6, 8 + dy, '#F43F5E', 3, 1);
    px(7, 9 + dy, '#F43F5E', 1, 1);
    px(11, 8 + dy, '#F43F5E', 3, 1);
    px(12, 9 + dy, '#F43F5E', 1, 1);
    px(6, 10 + dy, '#FDA4AF', 1, 1);
    px(13, 10 + dy, '#FDA4AF', 1, 1);
  } else if (eyePose === 'sparkle') {
    px(7, 8 + dy, p.eye, 2, 2);
    px(7, 8 + dy, '#FFFFFF', 1, 1);
    px(8, 9 + dy, '#FDE047', 1, 1);
    px(11, 8 + dy, p.eye, 2, 2);
    px(11, 8 + dy, '#FFFFFF', 1, 1);
    px(12, 9 + dy, '#FDE047', 1, 1);
    px(6, 10 + dy, '#FB7185', 1, 1);
    px(13, 10 + dy, '#FB7185', 1, 1);
  } else if (eyePose === 'concentrate') {
    px(6, 8 + dy, p.eye, 2, 1);
    px(7, 9 + dy, p.eye, 1, 1);
    px(12, 8 + dy, p.eye, 2, 1);
    px(12, 9 + dy, p.eye, 1, 1);
  } else if (eyePose === 'blink' || eyePose === 'sleep') {
    px(7, 9 + dy, p.eye, 2, 1);
    px(11, 9 + dy, p.eye, 2, 1);
    if (eyePose === 'sleep') {
      px(9, 10 + dy, '#FB7185', 2, 1);
    }
  } else if (eyePose === 'hurt') {
    px(6, 8 + dy, p.eye, 1, 1);
    px(7, 9 + dy, p.eye, 1, 1);
    px(6, 10 + dy, p.eye, 1, 1);
    px(13, 8 + dy, p.eye, 1, 1);
    px(12, 9 + dy, p.eye, 1, 1);
    px(13, 10 + dy, p.eye, 1, 1);
    px(9, 10 + dy, '#F43F5E', 2, 1);
  } else if (eyePose === 'sad') {
    px(7, 8 + dy, p.eye, 2, 1);
    px(11, 8 + dy, p.eye, 2, 1);
    px(7, 9 + dy, '#38BDF8', 1, 2);
    px(12, 9 + dy, '#38BDF8', 1, 2);
    px(9, 10 + dy, p.eye, 2, 1);
  } else if (eyePose === 'wide') {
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

  if (showBandage || pose === 'hurt') {
    px(12, 10 + dy, '#FFFFFF', 2, 1);
    px(12, 10 + dy, '#FDA4AF', 1, 1);
  }

  if (pose === 'eat' && breathe) {
    px(9, 10 + dy, '#F43F5E', 2, 1);
  }

  return (
    <svg
      width={Math.round(size * 1.24)}
      height={Math.round(size * 1.18)}
      viewBox="-3 -4 26 25"
      shapeRendering="crispEdges"
      aria-label={buddy.name}
      className={`select-none overflow-visible ${className}`}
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
