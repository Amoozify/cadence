import React from 'react';
import { PixelAnimalItem } from '../utils/pixelAnimals';
import type {
  BuddyEyePose,
  BuddyHatKind,
  BuddyHeldItem,
  BuddyMotionPose,
} from './PixelBuddySprite';

interface PxRect {
  x: number;
  y: number;
  w?: number;
  h?: number;
  c: string;
}

interface PixelAnimalSpriteProps {
  animal: PixelAnimalItem;
  pose?: BuddyMotionPose;
  eyePose?: BuddyEyePose;
  hat?: BuddyHatKind;
  breathe?: boolean;
  facing?: 'right' | 'left';
  size?: number;
  className?: string;
  hideShadow?: boolean;
  showBandage?: boolean;
}

function drawEyes(
  rects: PxRect[],
  lx: number,
  rx: number,
  y: number,
  eyePose: BuddyEyePose,
  outline: string,
  glow: string,
  big = false
) {
  const push = (x: number, yy: number, w: number, h: number, c: string) =>
    rects.push({ x, y: yy, w, h, c });

  if (eyePose === 'blink' || eyePose === 'sleep') {
    push(lx, y + 1, 2, 1, outline);
    push(rx, y + 1, 2, 1, outline);
    return;
  }
  if (eyePose === 'happy') {
    push(lx, y + 1, 1, 1, outline);
    push(lx + 1, y, 1, 1, outline);
    push(rx, y, 1, 1, outline);
    push(rx + 1, y + 1, 1, 1, outline);
    return;
  }
  if (eyePose === 'hurt' || eyePose === 'sad') {
    push(lx, y, 1, 1, outline);
    push(lx + 1, y + 1, 1, 1, outline);
    push(rx + 1, y, 1, 1, outline);
    push(rx, y + 1, 1, 1, outline);
    return;
  }
  if (eyePose === 'love') {
    push(lx, y, 2, 2, '#F43F5E');
    push(rx, y, 2, 2, '#F43F5E');
    push(lx, y, 1, 1, '#FDA4AF');
    push(rx, y, 1, 1, '#FDA4AF');
    return;
  }
  if (eyePose === 'dizzy') {
    push(lx, y, 2, 1, outline);
    push(lx + 1, y + 1, 1, 1, glow);
    push(rx, y + 1, 2, 1, outline);
    push(rx, y, 1, 1, glow);
    return;
  }
  if (eyePose === 'cool') {
    push(lx - 1, y, 4, 2, '#0B0D12');
    push(rx - 1, y, 4, 2, '#0B0D12');
    push(lx + 2, y, 2, 1, '#0B0D12');
    push(lx, y, 1, 1, '#38BDF8');
    push(rx, y, 1, 1, '#38BDF8');
    return;
  }

  const pupilShift = eyePose === 'left' ? -1 : eyePose === 'right' ? 1 : 0;
  if (big) {
    // Big luminous cat/owl/frog eyes (matches Nighty's iconic round yellow-green eyes!)
    push(lx - 1, y, 3, 3, glow);
    push(rx, y, 3, 3, glow);
    const plx = Math.max(lx - 1, Math.min(lx + 1, lx + pupilShift));
    const prx = Math.max(rx, Math.min(rx + 2, rx + 1 + pupilShift));
    push(plx, y + 1, 1, 2, outline);
    push(prx, y + 1, 1, 2, outline);
    // Tiny specular eye sparkles
    push(lx - 1, y, 1, 1, '#FFFFFF');
    push(rx, y, 1, 1, '#FFFFFF');
    if (eyePose === 'sparkle' || eyePose === 'wide') {
      push(lx + 1, y, 1, 1, '#FFFFFF');
      push(rx + 2, y, 1, 1, '#FFFFFF');
    }
    return;
  }

  push(lx, y, 2, 2, outline);
  push(rx, y, 2, 2, outline);
  push(lx, y, 1, 1, eyePose === 'sparkle' ? '#FFFFFF' : glow);
  push(rx, y, 1, 1, eyePose === 'sparkle' ? '#FFFFFF' : glow);
}

function drawMiniHat(rects: PxRect[], hat: BuddyHatKind, yOffset: number) {
  if (hat === 'none') return;
  const push = (x: number, y: number, w: number, h: number, c: string) =>
    rects.push({ x, y: y + yOffset, w, h, c });

  if (hat === 'crown') {
    push(8, 2, 8, 3, '#FACC15');
    push(8, 1, 2, 1, '#FEF08A');
    push(11, 0, 2, 2, '#FEF08A');
    push(14, 1, 2, 1, '#FEF08A');
    push(11, 3, 2, 1, '#EF4444');
  } else if (hat === 'party_hat') {
    push(10, 4, 4, 1, '#F472B6');
    push(11, 2, 2, 2, '#38BDF8');
    push(11, 1, 2, 1, '#FDE047');
  } else if (hat === 'halo') {
    push(8, 1, 8, 1, '#FDE047');
    push(9, 2, 6, 1, '#FACC15');
  } else if (hat === 'flower') {
    push(15, 3, 3, 3, '#F472B6');
    push(16, 4, 1, 1, '#FDE047');
  } else if (hat === 'sprout') {
    push(11, 2, 1, 3, '#16A34A');
    push(9, 1, 2, 2, '#4ADE80');
    push(12, 1, 2, 2, '#4ADE80');
  } else if (hat === 'bow') {
    push(9, 3, 2, 2, '#FB7185');
    push(13, 3, 2, 2, '#FB7185');
    push(11, 3, 2, 2, '#F43F5E');
  } else if (hat === 'top_hat') {
    push(8, 4, 8, 1, '#1E293B');
    push(9, 1, 6, 3, '#0F172A');
    push(9, 3, 6, 1, '#EF4444');
  } else if (hat === 'santa') {
    push(8, 4, 8, 1, '#FFFFFF');
    push(9, 2, 6, 2, '#EF4444');
    push(14, 1, 2, 2, '#FFFFFF');
  } else if (hat === 'horns') {
    push(8, 2, 2, 2, '#EF4444');
    push(14, 2, 2, 2, '#EF4444');
  } else if (hat === 'cap') {
    push(8, 3, 8, 2, '#3B82F6');
    push(13, 4, 5, 1, '#1D4ED8');
  } else if (hat === 'cowboy') {
    push(6, 4, 12, 1, '#92400E');
    push(8, 2, 8, 2, '#B45309');
    push(8, 3, 8, 1, '#FDE047');
  } else if (hat === 'chef_hat') {
    push(8, 1, 8, 3, '#FFFFFF');
    push(9, 4, 6, 1, '#E2E8F0');
  }
}

export const PixelAnimalSprite: React.FC<PixelAnimalSpriteProps> = ({
  animal,
  pose = 'stand',
  eyePose = 'center',
  hat = 'none',
  breathe = false,
  facing = 'right',
  size = 72,
  className = '',
  hideShadow = false,
  showBandage = false,
}) => {
  const { species, palette: p, hasTufts, isCobra, isStriped, isSpotted } = animal.animalMeta;
  const isWalkA = pose === 'walkA' || pose === 'march' || pose === 'danceA';
  const isWalkB = pose === 'walkB' || pose === 'danceB';
  const isSit =
    pose === 'sit' ||
    pose === 'sleep' ||
    pose === 'hurt' ||
    pose === 'meditate' ||
    pose === 'read';
  const isHop = pose === 'hop' || pose === 'cheer' || pose === 'hero' || pose === 'jetpack';
  const isEat = pose === 'eat';
  const bob = isHop ? -2 : breathe && !isSit ? -1 : 0;
  const sitDrop = isSit ? 1 : 0;
  const yOff = bob + sitDrop;

  const rects: PxRect[] = [];
  const r = (x: number, y: number, w: number, h: number, c: string) =>
    rects.push({ x, y: y + yOff, w, h, c });

  const tailSwing = isWalkA || breathe ? 1 : 0;
  const legA = isWalkA ? -1 : isWalkB ? 1 : 0;
  const legB = isWalkA ? 1 : isWalkB ? -1 : 0;

  if (species === 'cat') {
    // True cat sprite — Nighty gets iconic loaf pose, tufted ears, bright yellow-green round eyes, & pale whiskers!
    const isLoaf = isSit;
    // Tail (swishes playfully!)
    if (isLoaf) {
      r(3, 16, 2, 2, p.outline);
      r(4, 15, 2, 2, p.body);
      r(3, 15, 1, 1, p.bodyLight);
    } else {
      r(2, 10 + tailSwing, 2, 4, p.outline);
      r(3, 13 + tailSwing, 2, 3, p.outline);
      r(3, 10 + tailSwing, 1, 4, p.body);
      r(4, 13 + tailSwing, 2, 2, p.body);
      r(2, 9 + tailSwing, 2, 2, p.bodyLight);
    }

    if (isLoaf) {
      // Cozy tucked-in loaf body (just like Nighty in the chair photo!)
      r(5, 13, 14, 6, p.outline);
      r(6, 13, 12, 5, p.body);
      r(6, 13, 12, 1, p.bodyLight);
      r(7, 17, 10, 1, p.bodyShade);
      // Tucked front paws peek subtly
      r(8, 17, 2, 1, p.belly);
      r(13, 17, 2, 1, p.belly);
    } else {
      // Standing / walking cat body
      r(5, 12, 12, 6, p.outline);
      r(6, 13, 10, 4, p.body);
      r(6, 13, 10, 1, p.bodyLight);
      r(6, 16, 10, 1, p.bodyShade);
      if (isStriped && p.spot) {
        r(8, 13, 1, 3, p.spot);
        r(11, 13, 1, 3, p.spot);
        r(14, 13, 1, 2, p.spot);
      }
      // Four animated paws
      r(6, 17 + legA, 2, 3, p.outline);
      r(6, 18 + legA, 2, 1, p.bodyShade);
      r(9, 17 + legB, 2, 3, p.outline);
      r(12, 17 + legA, 2, 3, p.outline);
      r(15, 17 + legB, 2, 3, p.outline);
      r(15, 18 + legB, 2, 1, p.bodyLight);
    }

    // Head (wide cute round loaf head)
    const hx = isLoaf ? 7 : 10;
    const hy = isLoaf ? 7 : 6;
    r(hx, hy, 10, 7, p.outline);
    r(hx + 1, hy + 1, 8, 5, p.body);
    r(hx + 1, hy + 1, 8, 1, p.bodyLight);

    // Tall pointed ears with Nighty's subtle tufts!
    r(hx, hy - 3, 3, 4, p.outline);
    r(hx + 1, hy - 2, 2, 3, p.body);
    r(hx + 1, hy - 1, 1, 2, p.earInner);
    r(hx + 7, hy - 3, 3, 4, p.outline);
    r(hx + 7, hy - 2, 2, 3, p.body);
    r(hx + 8, hy - 1, 1, 2, p.earInner);
    if (hasTufts) {
      r(hx, hy - 4, 1, 1, p.bodyLight);
      r(hx + 9, hy - 4, 1, 1, p.bodyLight);
    }
    if (isStriped && p.spot) {
      r(hx + 4, hy + 1, 2, 1, p.spot);
      r(hx + 3, hy + 2, 1, 1, p.spot);
      r(hx + 6, hy + 2, 1, 1, p.spot);
    }

    // Big luminous eyes
    drawEyes(rects, hx + 2, hx + 6, hy + 2 + yOff, eyePose, p.eye, p.eyeGlow, true);

    // Cute nose & mouth
    r(hx + 4, hy + 4, 2, 1, p.nose);
    if (isEat) {
      r(hx + 4, hy + 5, 2, 1, '#FB7185');
    } else if (animal.id === 'animal_nighty') {
      // Subtle mischievous Nighty glint!
      r(hx + 3, hy + 5, 4, 1, p.bodyLight);
    }

    // Delicate pale whiskers (signature detail from user's cat photo!)
    const wc = p.whisker ?? '#E2E8F0';
    r(hx - 2, hy + 3, 2, 1, wc);
    r(hx - 2, hy + 5, 2, 1, wc);
    r(hx + 10, hy + 3, 2, 1, wc);
    r(hx + 10, hy + 5, 2, 1, wc);
  } else if (species === 'dog') {
    // Wagging tail
    const wag = breathe || isWalkA ? -1 : 1;
    r(3, 11 + wag, 2, 4, p.outline);
    r(4, 12 + wag, 2, 2, p.bodyLight);
    // Body
    r(5, 12, 12, 6, p.outline);
    r(6, 13, 10, 4, p.body);
    r(7, 15, 8, 2, p.belly);
    if (isSpotted && p.spot) {
      r(7, 13, 2, 2, p.spot);
      r(11, 14, 2, 2, p.spot);
      r(14, 13, 1, 2, p.spot);
    }
    // Collar accent
    r(12, 13, 3, 1, p.extra ?? p.accent);
    // Legs
    if (isSit) {
      r(6, 17, 3, 2, p.outline);
      r(13, 17, 3, 2, p.outline);
    } else {
      r(6, 17 + legA, 2, 3, p.outline);
      r(9, 17 + legB, 2, 3, p.outline);
      r(12, 17 + legA, 2, 3, p.outline);
      r(15, 17 + legB, 2, 3, p.outline);
    }
    // Head
    r(10, 6, 10, 7, p.outline);
    r(11, 7, 8, 5, p.body);
    r(11, 10, 8, 2, p.belly);
    // Ears
    if (animal.id === 'animal_pug') {
      r(9, 7, 2, 4, p.spot ?? p.bodyShade);
      r(19, 7, 2, 4, p.spot ?? p.bodyShade);
      r(13, 9, 5, 3, p.spot ?? p.bodyShade);
    } else if (animal.id === 'animal_dalmatian') {
      r(9, 7, 2, 4, p.spot ?? p.outline);
      r(19, 7, 2, 4, p.earInner);
    } else {
      // Perky Shiba ears
      r(10, 4, 3, 3, p.outline);
      r(11, 5, 1, 2, p.earInner);
      r(17, 4, 3, 3, p.outline);
      r(18, 5, 1, 2, p.earInner);
    }
    drawEyes(rects, 12, 16, 8 + yOff, eyePose, p.eye, p.eyeGlow, false);
    r(15, 10, 2, 1, p.nose);
    if (isEat || eyePose === 'happy' || isHop) {
      r(15, 11, 2, 1, '#FB7185');
    }
  } else if (species === 'cow') {
    // Tail with tuft
    r(3, 12 + tailSwing, 1, 5, p.outline);
    r(2, 16 + tailSwing, 2, 2, p.spot ?? p.bodyShade);
    // Big cute spotted cow body
    r(4, 11, 14, 7, p.outline);
    r(5, 12, 12, 5, p.body);
    r(5, 12, 12, 1, p.bodyLight);
    if (isSpotted && p.spot) {
      r(6, 12, 3, 3, p.spot);
      r(11, 13, 3, 3, p.spot);
      r(8, 15, 2, 2, p.spot);
    }
    // Golden bell
    r(15, 14, 2, 2, p.extra ?? '#FACC15');
    // Legs
    if (isSit) {
      r(5, 17, 3, 2, p.outline);
      r(13, 17, 3, 2, p.outline);
    } else {
      r(5, 17 + legA, 2, 3, p.outline);
      r(8, 17 + legB, 2, 3, p.outline);
      r(12, 17 + legA, 2, 3, p.outline);
      r(15, 17 + legB, 2, 3, p.outline);
    }
    // Head
    r(11, 6, 10, 7, p.outline);
    r(12, 7, 8, 5, p.body);
    if (p.spot) {
      r(12, 7, 3, 2, p.spot);
    }
    // Horns & ears
    r(12, 4, 2, 2, '#E2E8F0');
    r(18, 4, 2, 2, '#E2E8F0');
    r(9, 7, 2, 2, p.outline);
    r(10, 7, 1, 1, p.earInner);
    r(21, 7, 2, 2, p.outline);
    r(21, 7, 1, 1, p.earInner);
    // Big pink snout
    r(13, 10, 7, 3, p.nose);
    r(14, 11, 1, 1, p.outline);
    r(18, 11, 1, 1, p.outline);
    drawEyes(rects, 13, 17, 8 + yOff, eyePose, p.eye, p.eyeGlow, false);
  } else if (species === 'snake') {
    // Undulating pixel serpent (with cobra hood flare + flicking forked tongue!)
    const wave = isWalkA || breathe ? 1 : 0;
    const isCoiled = isSit;
    if (isCoiled) {
      r(4, 15, 14, 5, p.outline);
      r(5, 16, 12, 3, p.body);
      r(6, 17, 10, 2, p.belly);
      if (p.spot) {
        r(7, 16, 2, 1, p.spot);
        r(11, 16, 2, 1, p.spot);
        r(14, 16, 1, 1, p.spot);
      }
      r(6, 12, 9, 4, p.outline);
      r(7, 13, 7, 2, p.body);
    } else {
      // S-curve slithering tail
      r(2, 16 - wave, 4, 3, p.outline);
      r(3, 17 - wave, 3, 1, p.bodyLight);
      r(5, 14 + wave, 5, 4, p.outline);
      r(6, 15 + wave, 4, 2, p.body);
      r(6, 16 + wave, 4, 1, p.belly);
      r(9, 12 - wave, 5, 5, p.outline);
      r(10, 13 - wave, 4, 3, p.body);
      r(10, 15 - wave, 4, 1, p.belly);
      if (p.spot) {
        r(6, 15 + wave, 2, 1, p.spot);
        r(10, 13 - wave, 2, 1, p.spot);
      }
    }
    // Raised snake neck & cobra hood
    const nx = isCoiled ? 10 : 12;
    const ny = isCoiled ? 7 : 6;
    if (isCobra) {
      r(nx - 2, ny + 2, 10, 6, p.outline);
      r(nx - 1, ny + 3, 8, 4, p.bodyLight);
      r(nx, ny + 4, 6, 3, p.belly);
      if (p.spot) {
        r(nx, ny + 3, 1, 1, p.spot);
        r(nx + 5, ny + 3, 1, 1, p.spot);
      }
    } else {
      r(nx + 1, ny + 4, 4, 4, p.outline);
      r(nx + 2, ny + 4, 2, 4, p.body);
    }
    // Head
    r(nx, ny, 7, 5, p.outline);
    r(nx + 1, ny + 1, 5, 3, p.body);
    r(nx + 1, ny + 1, 5, 1, p.bodyLight);
    drawEyes(rects, nx + 1, nx + 4, ny + 1 + yOff, eyePose, p.eye, p.eyeGlow, false);
    // Forked flicking red tongue!
    if (breathe || isWalkA || isEat || pose === 'hop') {
      r(nx + 7, ny + 3, 3, 1, '#EF4444');
      r(nx + 10, ny + 2, 1, 1, '#EF4444');
      r(nx + 10, ny + 4, 1, 1, '#EF4444');
    }
  } else if (species === 'bunny') {
    // Cotton puff tail
    r(4, 15, 3, 3, '#FFFFFF');
    // Round soft body
    r(6, 12, 11, 7, p.outline);
    r(7, 13, 9, 5, p.body);
    r(8, 15, 7, 3, p.belly);
    // Paws
    r(7, 18 + (isSit ? 0 : legA), 3, 2, p.outline);
    r(13, 18 + (isSit ? 0 : legB), 3, 2, p.outline);
    // Head
    r(8, 7, 9, 7, p.outline);
    r(9, 8, 7, 5, p.body);
    // Long expressive ears
    r(8, 1 + (breathe ? 1 : 0), 3, 6, p.outline);
    r(9, 2 + (breathe ? 1 : 0), 1, 5, p.earInner);
    r(14, 1, 3, 6, p.outline);
    r(15, 2, 1, 5, p.earInner);
    drawEyes(rects, 10, 14, 9 + yOff, eyePose, p.eye, p.eyeGlow, false);
    r(12, 11, 2, 1, p.nose);
  } else if (species === 'hamster') {
    // Super chubby round hamster
    r(6, 9, 12, 10, p.outline);
    r(7, 10, 10, 8, p.body);
    r(8, 13, 8, 5, p.belly);
    // Round ears
    r(7, 7, 3, 3, p.outline);
    r(8, 8, 1, 1, p.earInner);
    r(14, 7, 3, 3, p.outline);
    r(15, 8, 1, 1, p.earInner);
    // Chubby blush cheeks
    r(8, 13, 2, 2, p.spot ?? '#FCA5A5');
    r(14, 13, 2, 2, p.spot ?? '#FCA5A5');
    // Tiny paws
    r(8, 18 + (isSit ? 0 : legA), 2, 2, p.outline);
    r(14, 18 + (isSit ? 0 : legB), 2, 2, p.outline);
    drawEyes(rects, 9, 14, 11 + yOff, eyePose, p.eye, p.eyeGlow, false);
    r(11, 13, 2, 1, p.nose);
  } else if (species === 'pig') {
    // Curly tail
    r(3, 14, 2, 2, p.bodyShade);
    r(5, 11, 13, 7, p.outline);
    r(6, 12, 11, 5, p.body);
    r(6, 12, 11, 1, p.bodyLight);
    if (!isSit) {
      r(6, 17 + legA, 2, 3, p.bodyShade);
      r(9, 17 + legB, 2, 3, p.bodyShade);
      r(12, 17 + legA, 2, 3, p.bodyShade);
      r(15, 17 + legB, 2, 3, p.bodyShade);
    }
    r(11, 7, 9, 7, p.outline);
    r(12, 8, 7, 5, p.body);
    // Floppy triangular ears
    r(11, 6, 2, 2, p.earInner);
    r(18, 6, 2, 2, p.earInner);
    // Big round piggy snout
    r(14, 10, 5, 3, p.nose);
    r(15, 11, 1, 1, p.outline);
    r(17, 11, 1, 1, p.outline);
    drawEyes(rects, 13, 17, 8 + yOff, eyePose, p.eye, p.eyeGlow, false);
  } else if (species === 'sheep') {
    // Fluffy cloud wool puffs
    r(4, 9, 14, 9, p.outline);
    r(5, 10, 12, 7, p.body);
    r(6, 9, 10, 2, p.bodyLight);
    r(3, 11, 2, 5, p.bodyLight);
    // Dark legs
    if (!isSit) {
      r(6, 17 + legA, 2, 3, p.spot ?? p.outline);
      r(9, 17 + legB, 2, 3, p.spot ?? p.outline);
      r(12, 17 + legA, 2, 3, p.spot ?? p.outline);
      r(15, 17 + legB, 2, 3, p.spot ?? p.outline);
    }
    // Dark face peeking from wool
    r(13, 8, 7, 6, p.spot ?? '#334155');
    r(14, 7, 5, 2, p.bodyLight);
    r(11, 9, 2, 2, p.spot ?? '#334155');
    drawEyes(rects, 14, 17, 10 + yOff, eyePose, '#000000', p.eyeGlow, false);
  } else if (species === 'duck' || species === 'chicken') {
    const isDuck = species === 'duck';
    // Plump bird body
    r(5, 11, 12, 7, p.outline);
    r(6, 12, 10, 5, p.body);
    r(7, 11, 8, 1, p.bodyLight);
    // Wing flap
    r(8, 13 + (isHop || breathe ? -1 : 0), 5, 3, p.bodyShade);
    // Head
    r(11, 5, 8, 7, p.outline);
    r(12, 6, 6, 5, p.body);
    if (!isDuck) {
      // Red rooster/hen comb
      r(13, 3, 2, 2, p.accent);
      r(15, 4, 2, 1, p.accent);
      r(18, 10, 1, 2, p.accent);
    }
    // Beak
    r(19, 8, 3, 2, p.nose);
    // Feet
    r(8, 18 + (isSit ? 0 : legA), 3, 2, p.nose);
    r(13, 18 + (isSit ? 0 : legB), 3, 2, p.nose);
    drawEyes(rects, 13, 16, 7 + yOff, eyePose, p.eye, p.eyeGlow, false);
  } else if (species === 'goat') {
    r(4, 12, 13, 6, p.outline);
    r(5, 13, 11, 4, p.body);
    if (!isSit) {
      r(5, 17 + legA, 2, 3, p.spot ?? p.outline);
      r(8, 17 + legB, 2, 3, p.spot ?? p.outline);
      r(12, 17 + legA, 2, 3, p.spot ?? p.outline);
      r(15, 17 + legB, 2, 3, p.spot ?? p.outline);
    }
    r(11, 6, 9, 7, p.outline);
    r(12, 7, 7, 5, p.body);
    // Curved horns
    r(12, 3, 2, 3, p.spot ?? '#475569');
    r(11, 2, 2, 1, p.spot ?? '#475569');
    r(17, 3, 2, 3, p.spot ?? '#475569');
    r(18, 2, 2, 1, p.spot ?? '#475569');
    // Goatee beard
    r(16, 13, 2, 2, p.bodyLight);
    drawEyes(rects, 13, 17, 8 + yOff, eyePose, p.eye, p.eyeGlow, false);
    r(16, 10, 2, 1, p.nose);
  } else if (species === 'fox' || species === 'wolf') {
    // Big bushy tail
    r(2, 11 + tailSwing, 5, 5, p.outline);
    r(3, 12 + tailSwing, 4, 3, p.body);
    if (p.extra) r(2, 11 + tailSwing, 2, 2, p.extra);
    // Body
    r(6, 12, 11, 6, p.outline);
    r(7, 13, 9, 4, p.body);
    r(8, 15, 7, 2, p.belly);
    if (!isSit) {
      r(7, 17 + legA, 2, 3, p.earInner);
      r(10, 17 + legB, 2, 3, p.earInner);
      r(13, 17 + legA, 2, 3, p.earInner);
      r(15, 17 + legB, 2, 3, p.earInner);
    }
    // Sharp pointed snout & ears
    r(10, 6, 10, 7, p.outline);
    r(11, 7, 8, 5, p.body);
    r(11, 10, 8, 2, p.belly);
    r(10, 3, 3, 3, p.outline);
    r(11, 4, 1, 2, p.earInner);
    r(17, 3, 3, 3, p.outline);
    r(18, 4, 1, 2, p.earInner);
    drawEyes(rects, 12, 16, 8 + yOff, eyePose, p.eye, p.eyeGlow, false);
    r(16, 10, 2, 1, p.nose);
  } else if (species === 'panda' || species === 'bear') {
    const isPanda = species === 'panda';
    r(5, 11, 13, 8, p.outline);
    r(6, 12, 11, 6, p.body);
    r(7, 14, 9, 4, p.belly);
    if (isPanda && p.spot) {
      // Iconic black panda shoulders
      r(6, 12, 4, 3, p.spot);
      r(14, 12, 3, 3, p.spot);
    }
    if (!isSit) {
      r(6, 18 + legA, 3, 2, isPanda ? p.spot ?? p.outline : p.bodyShade);
      r(14, 18 + legB, 3, 2, isPanda ? p.spot ?? p.outline : p.bodyShade);
    }
    // Round head
    r(7, 5, 11, 8, p.outline);
    r(8, 6, 9, 6, p.body);
    // Round ears
    r(7, 3, 3, 3, isPanda ? p.spot ?? p.outline : p.body);
    r(8, 4, 1, 1, p.earInner);
    r(15, 3, 3, 3, isPanda ? p.spot ?? p.outline : p.body);
    r(16, 4, 1, 1, p.earInner);
    if (isPanda && p.spot) {
      r(9, 7, 3, 3, p.spot);
      r(14, 7, 3, 3, p.spot);
    } else {
      r(10, 9, 5, 3, p.belly);
    }
    drawEyes(rects, 9, 14, 8 + yOff, eyePose, isPanda ? '#FFFFFF' : p.eye, p.eyeGlow, false);
    r(12, 10, 2, 1, p.nose);
  } else if (species === 'frog') {
    // Plump sitting frog
    r(5, 11, 14, 8, p.outline);
    r(6, 12, 12, 6, p.body);
    r(8, 15, 8, 3, p.belly);
    // Eye bumps on top!
    r(6, 7, 4, 5, p.outline);
    r(7, 8, 2, 4, p.body);
    r(14, 7, 4, 5, p.outline);
    r(15, 8, 2, 4, p.body);
    // Rosy cheeks
    r(7, 13, 2, 1, p.spot ?? '#FB7185');
    r(15, 13, 2, 1, p.spot ?? '#FB7185');
    // Webbed feet
    r(4, 18 + (isSit ? 0 : legA), 4, 2, p.bodyShade);
    r(16, 18 + (isSit ? 0 : legB), 4, 2, p.bodyShade);
    drawEyes(rects, 7, 15, 9 + yOff, eyePose, p.eye, p.eyeGlow, false);
    // Wide frog smile
    r(10, 13, 4, 1, p.nose);
  } else if (species === 'dragon') {
    // Tiny wings
    const wingY = isHop || breathe ? -1 : 0;
    r(4, 8 + wingY, 4, 5, p.outline);
    r(5, 9 + wingY, 2, 3, p.accent);
    // Fiery tail
    r(2, 14 + tailSwing, 4, 3, p.bodyShade);
    r(1, 12 + tailSwing, 2, 2, p.extra ?? '#FACC15');
    // Body
    r(6, 11, 11, 7, p.outline);
    r(7, 12, 9, 5, p.body);
    r(9, 14, 6, 3, p.belly);
    if (!isSit) {
      r(7, 18 + legA, 2, 2, p.outline);
      r(14, 18 + legB, 2, 2, p.outline);
    }
    // Head + horns
    r(10, 5, 9, 7, p.outline);
    r(11, 6, 7, 5, p.body);
    r(11, 3, 2, 2, p.extra ?? '#FACC15');
    r(16, 3, 2, 2, p.extra ?? '#FACC15');
    drawEyes(rects, 12, 16, 7 + yOff, eyePose, p.eye, p.eyeGlow, false);
    if (breathe || isEat || isHop) {
      r(19, 9, 2, 1, '#F97316');
      r(21, 8, 1, 2, '#FACC15');
    }
  } else if (species === 'penguin') {
    r(6, 6, 12, 13, p.outline);
    r(7, 7, 10, 11, p.body);
    r(9, 11, 6, 7, p.belly);
    // Cute flippers
    r(4, 11 + (breathe ? -1 : 0), 2, 5, p.bodyShade);
    r(18, 11 + (breathe ? -1 : 0), 2, 5, p.bodyShade);
    // Orange beak & waddling feet
    r(11, 10, 2, 2, p.nose);
    r(8, 18 + (isSit ? 0 : legA), 3, 2, p.nose);
    r(13, 18 + (isSit ? 0 : legB), 3, 2, p.nose);
    drawEyes(rects, 9, 13, 8 + yOff, eyePose, p.eye, p.eyeGlow, false);
  } else if (species === 'owl') {
    r(6, 6, 12, 13, p.outline);
    r(7, 7, 10, 11, p.body);
    r(9, 12, 6, 5, p.belly);
    // Ear tufts
    r(6, 4, 3, 2, p.body);
    r(15, 4, 3, 2, p.body);
    // Wings
    r(5, 11 + (breathe ? -1 : 0), 2, 5, p.bodyShade);
    r(17, 11 + (breathe ? -1 : 0), 2, 5, p.bodyShade);
    drawEyes(rects, 8, 13, 8 + yOff, eyePose, p.eye, p.eyeGlow, true);
    r(11, 11, 2, 2, p.nose);
    r(9, 18, 2, 2, p.nose);
    r(13, 18, 2, 2, p.nose);
  } else if (species === 'axolotl') {
    // Frilly pink coral gills!
    r(3, 8, 3, 1, p.extra ?? '#F43F5E');
    r(3, 10, 3, 1, p.extra ?? '#F43F5E');
    r(3, 12, 3, 1, p.extra ?? '#F43F5E');
    r(18, 8, 3, 1, p.extra ?? '#F43F5E');
    r(18, 10, 3, 1, p.extra ?? '#F43F5E');
    r(18, 12, 3, 1, p.extra ?? '#F43F5E');
    // Tail & body
    r(2, 15 + tailSwing, 4, 3, p.bodyShade);
    r(6, 8, 12, 10, p.outline);
    r(7, 9, 10, 8, p.body);
    r(8, 14, 8, 3, p.belly);
    drawEyes(rects, 9, 14, 10 + yOff, eyePose, p.eye, p.eyeGlow, false);
    r(11, 12, 2, 1, p.nose);
  } else if (species === 'turtle') {
    // Patterned dome shell
    r(5, 10, 12, 8, p.outline);
    r(6, 11, 10, 6, p.extra ?? p.bodyShade);
    r(8, 12, 3, 2, p.bodyLight);
    r(12, 12, 3, 2, p.bodyLight);
    r(9, 15, 4, 2, p.belly);
    // Flippers
    r(6, 17 + (isSit ? 0 : legA), 3, 2, p.body);
    r(13, 17 + (isSit ? 0 : legB), 3, 2, p.body);
    // Head peeking out
    r(16, 11, 5, 5, p.outline);
    r(17, 12, 3, 3, p.body);
    drawEyes(rects, 18, 19, 13 + yOff, eyePose, p.eye, p.eyeGlow, false);
  } else if (species === 'bee') {
    // Fluttering translucent wings
    const flap = breathe || isWalkA ? -2 : 0;
    r(7, 6 + flap, 4, 4, '#E0F2FE');
    r(12, 6 + flap, 4, 4, '#E0F2FE');
    // Fuzzy striped body (hovering slightly!)
    r(5, 10, 14, 8, p.outline);
    r(6, 11, 12, 6, p.body);
    r(9, 11, 2, 6, p.spot ?? '#1F2937');
    r(13, 11, 2, 6, p.spot ?? '#1F2937');
    // Little stinger
    r(3, 13, 2, 2, p.spot ?? '#1F2937');
    drawEyes(rects, 15, 17, 12 + yOff, eyePose, p.eye, p.eyeGlow, false);
  }

  if (showBandage) {
    r(11, 6, 4, 2, '#FFFFFF');
    r(12, 6, 2, 2, '#FDA4AF');
  }

  drawMiniHat(rects, hat, yOff);

  const flip = facing === 'left';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      style={{
        overflow: 'visible',
        transform: flip ? 'scaleX(-1)' : undefined,
      }}
    >
      {!hideShadow && (
        <ellipse
          cx="12"
          cy="21"
          rx={isHop ? 5 : 7}
          ry="1.8"
          fill="rgba(0,0,0,0.34)"
        />
      )}
      {rects.map((px, i) => (
        <rect
          key={i}
          x={px.x}
          y={px.y}
          width={px.w ?? 1}
          height={px.h ?? 1}
          fill={px.c}
        />
      ))}
    </svg>
  );
};

interface LiveAnimalPreviewProps {
  animal: PixelAnimalItem;
  size?: number;
  patrolWidth?: number;
  patrolHeight?: number;
  forcedMode?: 'auto' | 'walk' | 'idle' | 'sit' | 'hop' | 'sleep';
  showSoundBubble?: boolean;
}

export const LiveAnimalPreview: React.FC<LiveAnimalPreviewProps> = ({
  animal,
  size = 82,
  patrolWidth = 48,
  patrolHeight,
  forcedMode = 'auto',
  showSoundBubble = false,
}) => {
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 240);
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  const cycle = tick % 40;
  const activeMode =
    forcedMode !== 'auto'
      ? forcedMode
      : cycle < 16
      ? 'walk'
      : cycle < 26
      ? 'sit'
      : cycle < 34
      ? 'idle'
      : 'hop';

  let pose: BuddyMotionPose = 'stand';
  if (activeMode === 'walk') {
    const step = tick % 4;
    pose = step === 0 ? 'walkA' : step === 2 ? 'walkB' : 'stand';
  } else if (activeMode === 'sit') {
    pose = 'sit';
  } else if (activeMode === 'sleep') {
    pose = 'sleep';
  } else if (activeMode === 'hop') {
    pose = tick % 2 === 0 ? 'hop' : 'stand';
  }

  const breathe = tick % 6 >= 3;
  const blinkTick = tick % 19 === 0;
  const eyePose: BuddyEyePose =
    activeMode === 'sleep'
      ? 'sleep'
      : activeMode === 'hop'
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
    patrolHeight ?? (patrolWidth > 0 ? Math.round(patrolWidth * 0.34) : 0);
  const offsetX =
    activeMode === 'walk' && patrolWidth > 0
      ? Math.round(Math.sin(theta) * (patrolWidth * 0.5))
      : 0;
  const offsetY =
    activeMode === 'walk' && resolvedPatrolHeight > 0
      ? Math.round(Math.sin(theta * 2) * (resolvedPatrolHeight * 0.5))
      : 0;

  return (
    <div className="relative flex flex-col items-center justify-center">
      {showSoundBubble && (
        <div className="mb-1 rounded-lg border border-white/20 bg-black/70 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow">
          {animal.animalMeta.soundLabel.split('/')[0].trim()}
        </div>
      )}
      <div
        className="flex items-center justify-center transition-transform duration-150"
        style={{ transform: `translate3d(${offsetX}px, ${offsetY}px, 0)` }}
      >
        <PixelAnimalSprite
          animal={animal}
          pose={pose}
          eyePose={eyePose}
          breathe={breathe}
          facing={facing}
          size={size}
        />
      </div>
    </div>
  );
};
