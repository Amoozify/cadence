import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Car, Heart, LocateFixed, Sparkles, Utensils, X } from 'lucide-react';
import {
  MAX_ACTIVE_SCREEN_BUDDIES,
  getScreenBuddyById,
  ScreenBuddyItem,
} from '../utils/screenBuddies';
import {
  BuddyEyePose,
  BuddyMotionPose,
  PixelBuddySprite,
} from './PixelBuddySprite';
import {
  PIXEL_FOOD_KINDS,
  PIXEL_FOOD_LABELS,
  PixelCarProp,
  PixelFoodKind,
  PixelFoodProp,
  PixelSkateboardProp,
  PixelSpeechCloud,
} from './PixelBuddyEffects';

interface ScreenBuddiesOverlayProps {
  activeBuddyIds: string[];
  onDeactivateBuddy?: (buddyId: string) => void;
}

type BuddyAiState =
  | 'walk'
  | 'idle'
  | 'sit'
  | 'hop'
  | 'fall'
  | 'hurt'
  | 'dragged'
  | 'eat'
  | 'car'
  | 'skateboard'
  | 'music'
  | 'phone'
  | 'coffee'
  | 'nap'
  | 'duo';

type SpeechTone = 'normal' | 'hurt' | 'hungry' | 'happy' | 'car' | 'sleep';

interface BuddySpeech {
  text: string;
  typedChars: number;
  typeAccMs: number;
  delayMs: number;
  holdTimerMs: number;
  tone: SpeechTone;
}

interface DustParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
  color: string;
  size: number;
}

interface BuddyEntity {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  airY: number;
  airVy: number;
  targetX: number;
  targetY: number;
  fallLandY: number;
  facing: 'right' | 'left';
  aiState: BuddyAiState;
  stateTimerMs: number;
  stepPhase: number;
  stepTimerMs: number;
  wheelFrame: number;
  wheelTimerMs: number;
  breathe: boolean;
  breatheTimerMs: number;
  eyePose: BuddyEyePose;
  blinkTimerMs: number;
  blinkDurationMs: number;
  lookTimerMs: number;
  heartTimerMs: number;
  hurtTimerMs: number;
  fallPeakY: number;
  isSpawnDrop: boolean;
  hunger: number;
  energy: number;
  mood: number;
  foodKind: PixelFoodKind;
  speech: BuddySpeech | null;
  speechCooldownMs: number;
  lonelyCooldownMs: number;
  reuniteTargetId: string | null;
  ollieDone: boolean;
  effectPhase: number;
  effectTimerMs: number;
  duoVisualPose: BuddyMotionPose | null;
}

type DuoKind =
  | 'car_bump'
  | 'share_snack'
  | 'sync_dance'
  | 'tag_boop'
  | 'comfort_hurt';

interface DuoSession {
  kind: DuoKind;
  phase: 'setup' | 'action' | 'aftermath' | 'talk1' | 'talk2';
  aId: string;
  bId: string;
  laneY: number;
  targetAx: number;
  targetBx: number;
  timerMs: number;
  crashed: boolean;
}

interface ConversationSession {
  speakerA: string;
  speakerB: string;
  lines: Array<{ who: 'a' | 'b'; text: string; tone?: SpeechTone }>;
  stepIndex: number;
  waitMs: number;
}

const BUDDY_SIZE = 72;
const GRAVITY_PX_S2 = 1380;
const HURT_FALL_DISTANCE = 195;
const HURT_IMPACT_VY = 590;

const HURT_LINES = [
  'Ouch!! That was way too high! >_<',
  'Ow ow ow... my poor knees! T_T',
  'Hey! Be gentle with me pls!!',
  'Oof... seeing little pixel stars...',
  'Why did you drop me like that?! :(',
];

const COMFORTED_LINES = [
  'Aww thank u!! All better now ♥',
  'Hugs heal everything~ ♥',
  'Hehe okay I forgive you!',
];

const HUNGRY_LINES = [
  '*tummy rumbles*... need snacks!',
  'So hungry... food pls! >.<',
  'Wait, is it snack time yet?',
  'My energy bar is critically low!',
];

const CAR_LINES = [
  'Beep beep!! Outta my way! 🚗',
  'Cruisin’ around the screen~',
  'Vroom vroom! Road trip time!',
  'Check out my pixel ride!!',
];

const SKATE_LINES = [
  'Watch this kickflip!! 🛹',
  'Wheee~ skater mode!',
  'Catching air right now!!',
];

const MUSIC_LINES = [
  'This beat actually slaps ♪',
  '*vibing peacefully* ♫',
  'Headphones on, world off~',
];

const PHONE_LINES = [
  'Scrolling memes rn...',
  'Wait, who just pinged me?',
  'Checking the group chat~',
];

const COFFEE_LINES = [
  '*sips warm pixel coffee* ☕',
  'Caffeine boost acquired!',
  'Cozy coffee break~',
];

const NAP_LINES = [
  'Just 5 more mins... zzz',
  '*sleepy yawn*... nighty...',
  'Recharging pixel batteries...',
];

const SOLO_CHAT_LINES = [
  'Living my best pixel life~',
  'Wait... is someone watching me?',
  'Wonder what happens if I jump!',
  'Today feels like a great day!',
  'Do pixels dream of electric snacks?',
  'Hey! Drag me around sometime~',
];

const CONVERSATION_SCRIPTS: Array<
  Array<{ who: 'a' | 'b'; text: string; tone?: SpeechTone }>
> = [
  [
    { who: 'a', text: 'Psst! Wanna race cars later?' },
    { who: 'b', text: 'Only if you let me win!!' },
    { who: 'a', text: 'No promises~ vroom vroom!' },
  ],
  [
    { who: 'a', text: 'Did you eat my last slice of pizza?' },
    { who: 'b', text: 'Uh... maybe? It looked lonely!' },
    { who: 'a', text: 'Okay fair, let’s get ramen next!' },
  ],
  [
    { who: 'a', text: 'Careful! Gravity is super strong today!' },
    { who: 'b', text: 'Tell me about it... ouch!' },
    { who: 'a', text: 'Stick close to me then! ♥', tone: 'happy' },
  ],
  [
    { who: 'a', text: 'What song is stuck in your head?' },
    { who: 'b', text: 'Lo-fi beats on loop 24/7 ♪' },
    { who: 'a', text: 'Elite taste honestly!' },
  ],
  [
    { who: 'a', text: 'Do you ever feel tiny on this huge screen?' },
    { who: 'b', text: 'Yeah, but we own the whole workspace!' },
    { who: 'a', text: 'True!! Pixel squad forever!' },
  ],
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getBounds(vw: number, vh: number) {
  const minX = 76;
  const maxX = Math.max(minX + 60, vw - BUDDY_SIZE - 24);
  const minY = 92;
  const maxY = Math.max(minY + 80, vh - BUDDY_SIZE - 18);
  return { minX, maxX, minY, maxY };
}

function pick2DRoamTarget(
  vw: number,
  vh: number,
  currentX: number,
  currentY: number
): { targetX: number; targetY: number } {
  const { minX, maxX, minY, maxY } = getBounds(vw, vh);
  for (let i = 0; i < 5; i++) {
    const cx = minX + Math.random() * (maxX - minX);
    const cy = minY + Math.random() * (maxY - minY);
    if (Math.hypot(cx - currentX, cy - currentY) >= 120 || i === 4) {
      return { targetX: cx, targetY: cy };
    }
  }
  return {
    targetX: minX + Math.random() * (maxX - minX),
    targetY: minY + Math.random() * (maxY - minY),
  };
}

function steerEntity2D(ent: BuddyEntity, speed: number): void {
  const dx = ent.targetX - ent.x;
  const dy = ent.targetY - ent.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    ent.vx = 0;
    ent.vy = 0;
    return;
  }
  ent.vx = (dx / dist) * speed;
  ent.vy = (dy / dist) * speed;
  if (Math.abs(ent.vx) > 4) {
    ent.facing = ent.vx >= 0 ? 'right' : 'left';
  }
}

function setBuddySpeech(
  ent: BuddyEntity,
  text: string,
  tone: SpeechTone = 'normal',
  holdMs = 2800,
  delayMs = 220
): void {
  ent.speech = {
    text,
    typedChars: 0,
    typeAccMs: 0,
    delayMs,
    holdTimerMs: holdMs,
    tone,
  };
  ent.speechCooldownMs = 5500 + Math.random() * 4500;
}

function createInitialEntity(id: string, index: number): BuddyEntity {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
  const { minY, maxY } = getBounds(vw, vh);
  const startX = Math.max(
    84,
    Math.min(vw - 120, vw * (0.3 + (index % 2) * 0.34))
  );
  const landY = Math.max(
    minY + 40,
    Math.min(maxY, minY + (maxY - minY) * (0.45 + (index % 2) * 0.25))
  );
  const startY = Math.max(28, landY - 140);
  const next = pick2DRoamTarget(vw, vh, startX, landY);

  return {
    id,
    x: startX,
    y: startY,
    vx: (index % 2 === 0 ? 1 : -1) * 20,
    vy: 0,
    airY: 0,
    airVy: 0,
    targetX: next.targetX,
    targetY: next.targetY,
    fallLandY: landY,
    facing: index % 2 === 0 ? 'right' : 'left',
    aiState: 'fall',
    stateTimerMs: 2000,
    stepPhase: 0,
    stepTimerMs: 0,
    wheelFrame: 0,
    wheelTimerMs: 0,
    breathe: false,
    breatheTimerMs: 0,
    eyePose: 'wide',
    blinkTimerMs: 1800 + index * 600,
    blinkDurationMs: 0,
    lookTimerMs: 1100,
    heartTimerMs: 0,
    hurtTimerMs: 0,
    fallPeakY: startY,
    isSpawnDrop: true,
    hunger: 74 + ((index * 11) % 20),
    energy: 80 + ((index * 9) % 16),
    mood: 88,
    foodKind: PIXEL_FOOD_KINDS[index % PIXEL_FOOD_KINDS.length],
    speech: null,
    speechCooldownMs: 2400 + index * 1400,
    lonelyCooldownMs: 8000,
    reuniteTargetId: null,
    ollieDone: false,
    effectPhase: 0,
    effectTimerMs: 0,
    duoVisualPose: null,
  };
}

function startActivity(
  ent: BuddyEntity,
  activity: BuddyAiState,
  vw: number,
  vh: number
): void {
  ent.aiState = activity;
  ent.duoVisualPose = null;
  ent.vx = 0;
  ent.vy = 0;

  if (activity === 'eat') {
    ent.foodKind = pickRandom(PIXEL_FOOD_KINDS);
    ent.stateTimerMs = 5400;
    const label = PIXEL_FOOD_LABELS[ent.foodKind];
    setBuddySpeech(ent, `Nom nom~ ${label} time!`, 'hungry', 2500, 180);
    return;
  }

  if (activity === 'car') {
    ent.stateTimerMs = 5200 + Math.random() * 2200;
    const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
    ent.targetX = next.targetX;
    ent.targetY = next.targetY;
    steerEntity2D(ent, 175 + Math.random() * 35);
    setBuddySpeech(ent, pickRandom(CAR_LINES), 'car', 1900, 140);
    return;
  }

  if (activity === 'skateboard') {
    ent.stateTimerMs = 4600 + Math.random() * 1800;
    ent.ollieDone = false;
    const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
    ent.targetX = next.targetX;
    ent.targetY = next.targetY;
    steerEntity2D(ent, 138 + Math.random() * 30);
    setBuddySpeech(ent, pickRandom(SKATE_LINES), 'happy', 1900, 160);
    return;
  }

  if (activity === 'music') {
    ent.stateTimerMs = 4800 + Math.random() * 2000;
    setBuddySpeech(ent, pickRandom(MUSIC_LINES), 'happy', 2500, 200);
    return;
  }

  if (activity === 'phone') {
    ent.stateTimerMs = 4000 + Math.random() * 2000;
    setBuddySpeech(ent, pickRandom(PHONE_LINES), 'normal', 2500, 220);
    return;
  }

  if (activity === 'coffee') {
    ent.stateTimerMs = 4400 + Math.random() * 1800;
    setBuddySpeech(ent, pickRandom(COFFEE_LINES), 'normal', 2500, 220);
    return;
  }

  if (activity === 'nap') {
    ent.stateTimerMs = 5200 + Math.random() * 2200;
    setBuddySpeech(ent, pickRandom(NAP_LINES), 'sleep', 2500, 240);
    return;
  }

  if (activity === 'sit') {
    ent.stateTimerMs = 2000 + Math.random() * 1800;
    return;
  }

  if (activity === 'walk') {
    const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
    ent.targetX = next.targetX;
    ent.targetY = next.targetY;
    steerEntity2D(ent, 58 + Math.random() * 26);
    ent.stateTimerMs = 3000 + Math.random() * 2800;
    return;
  }

  ent.stateTimerMs = 1500 + Math.random() * 1400;
}

export const ScreenBuddiesOverlay: React.FC<ScreenBuddiesOverlayProps> = ({
  activeBuddyIds,
  onDeactivateBuddy,
}) => {
  const buddies = useMemo(
    () =>
      activeBuddyIds
        .slice(0, MAX_ACTIVE_SCREEN_BUDDIES)
        .map((id) => getScreenBuddyById(id))
        .filter((item): item is ScreenBuddyItem => Boolean(item)),
    [activeBuddyIds]
  );

  const entitiesRef = useRef<Map<string, BuddyEntity>>(new Map());
  const dustRef = useRef<DustParticle[]>([]);
  const nextDustIdRef = useRef(1);
  const convoRef = useRef<ConversationSession | null>(null);
  const convoCooldownRef = useRef(8500);
  const duoRef = useRef<DuoSession | null>(null);
  const duoCooldownRef = useRef(6500);

  const dragRef = useRef<{
    id: string;
    pointerId: number | null;
    offsetX: number;
    offsetY: number;
    startX: number;
    startY: number;
    moved: boolean;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
  } | null>(null);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [, setRenderTick] = useState(0);

  useEffect(() => {
    if (!hoveredId) return;
    const clearHover = () => setHoveredId(null);
    window.addEventListener('pointerdown', clearHover);
    return () => window.removeEventListener('pointerdown', clearHover);
  }, [hoveredId]);

  const spawnParticles = (
    cx: number,
    cy: number,
    count: number,
    colors: string[] = ['#CBD5E1'],
    spreadSpeed = 110
  ) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * spreadSpeed;
      dustRef.current.push({
        id: nextDustIdRef.current++,
        x: cx + (Math.random() - 0.5) * 14,
        y: cy + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        lifeMs: 440 + Math.random() * 240,
        maxLifeMs: 680,
        color: colors[i % colors.length],
        size: Math.random() < 0.5 ? 6 : 8,
      });
    }
    if (dustRef.current.length > 50) {
      dustRef.current = dustRef.current.slice(-50);
    }
  };

  const triggerDuoScene = (
    forcedKind?: DuoKind,
    vwArg?: number,
    vhArg?: number
  ) => {
    const list = Array.from(entitiesRef.current.values());
    if (list.length < 2) return;
    const [a, b] = list;
    if (
      a.aiState === 'dragged' ||
      b.aiState === 'dragged' ||
      a.aiState === 'fall' ||
      b.aiState === 'fall'
    ) {
      return;
    }

    const vw = vwArg ?? (typeof window !== 'undefined' ? window.innerWidth : 1200);
    const vh = vhArg ?? (typeof window !== 'undefined' ? window.innerHeight : 760);
    const { minX, maxX, minY, maxY } = getBounds(vw, vh);

    const choices: DuoKind[] = [
      'car_bump',
      'car_bump',
      'share_snack',
      'sync_dance',
      'tag_boop',
    ];
    const kind = forcedKind ?? pickRandom(choices);
    const midX = Math.max(
      minX + 145,
      Math.min(maxX - 145, (a.x + b.x) * 0.5)
    );
    const laneY = Math.max(
      minY + 36,
      Math.min(maxY - 24, (a.y + b.y) * 0.5)
    );

    convoRef.current = null;
    a.speech = null;
    b.speech = null;
    a.reuniteTargetId = null;
    b.reuniteTargetId = null;

    if (kind === 'car_bump') {
      const aOnLeft = a.x <= b.x;
      const targetAx = Math.max(minX, midX - 135);
      const targetBx = Math.min(maxX, midX + 135);
      a.aiState = 'duo';
      b.aiState = 'duo';
      a.duoVisualPose = 'walkA';
      b.duoVisualPose = 'walkA';
      duoRef.current = {
        kind: 'car_bump',
        phase: 'setup',
        aId: a.id,
        bId: b.id,
        laneY,
        targetAx: aOnLeft ? targetAx : targetBx,
        targetBx: aOnLeft ? targetBx : targetAx,
        timerMs: 3600,
        crashed: false,
      };
    } else if (kind === 'share_snack') {
      a.foodKind = pickRandom(PIXEL_FOOD_KINDS);
      b.foodKind = a.foodKind;
      a.aiState = 'duo';
      b.aiState = 'duo';
      duoRef.current = {
        kind: 'share_snack',
        phase: 'setup',
        aId: a.id,
        bId: b.id,
        laneY,
        targetAx: Math.max(minX, midX - 42),
        targetBx: Math.min(maxX, midX + 42),
        timerMs: 3600,
        crashed: false,
      };
    } else if (kind === 'sync_dance') {
      a.aiState = 'duo';
      b.aiState = 'duo';
      duoRef.current = {
        kind: 'sync_dance',
        phase: 'setup',
        aId: a.id,
        bId: b.id,
        laneY,
        targetAx: Math.max(minX, midX - 44),
        targetBx: Math.min(maxX, midX + 44),
        timerMs: 3600,
        crashed: false,
      };
    } else if (kind === 'tag_boop') {
      a.aiState = 'duo';
      b.aiState = 'duo';
      duoRef.current = {
        kind: 'tag_boop',
        phase: 'action',
        aId: a.id,
        bId: b.id,
        laneY,
        targetAx: b.x,
        targetBx: b.y,
        timerMs: 4200,
        crashed: false,
      };
    } else if (kind === 'comfort_hurt') {
      const hurtOne = a.hurtTimerMs > 0 ? a : b;
      const helper = hurtOne.id === a.id ? b : a;
      helper.aiState = 'duo';
      duoRef.current = {
        kind: 'comfort_hurt',
        phase: 'setup',
        aId: helper.id,
        bId: hurtOne.id,
        laneY: hurtOne.y,
        targetAx:
          hurtOne.x > vw * 0.5 ? hurtOne.x - 66 : hurtOne.x + 66,
        targetBx: hurtOne.x,
        timerMs: 3600,
        crashed: false,
      };
    }
  };

  // Sync entity map with activeBuddyIds (max 2)
  useEffect(() => {
    const map = entitiesRef.current;
    const activeSet = new Set(buddies.map((b) => b.id));
    for (const key of Array.from(map.keys())) {
      if (!activeSet.has(key)) map.delete(key);
    }
    buddies.forEach((b, idx) => {
      if (!map.has(b.id)) {
        const ent = createInitialEntity(b.id, idx);
        map.set(b.id, ent);
        setBuddySpeech(ent, `Hi! ${b.name} is here~`, 'happy', 2400, 320);
      }
    });
    if (buddies.length < 2) {
      duoRef.current = null;
      convoRef.current = null;
    }
    setRenderTick((t) => (t + 1) % 100000);
  }, [buddies]);

  // Main physics, 2D roaming, gravity, stop-on-speak, and duo interactions loop
  useEffect(() => {
    if (buddies.length === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    let uiAccMs = 0;

    const tick = (now: number) => {
      const dt = Math.min(56, Math.max(8, now - lastTime));
      const dtSec = dt / 1000;
      lastTime = now;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const { minX, maxX, minY, maxY } = getBounds(vw, vh);

      // Update particles
      if (dustRef.current.length > 0) {
        dustRef.current = dustRef.current.filter((p) => {
          p.lifeMs -= dt;
          if (p.lifeMs <= 0) return false;
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          p.vy += 320 * dtSec;
          return true;
        });
      }

      // ----------------------------------------------------------------------
      // DUO INTERACTION DIRECTOR (2 buddies doing cute things together!)
      // ----------------------------------------------------------------------
      if (duoRef.current) {
        const duo = duoRef.current;
        const a = entitiesRef.current.get(duo.aId);
        const b = entitiesRef.current.get(duo.bId);
        if (
          !a ||
          !b ||
          a.aiState === 'dragged' ||
          b.aiState === 'dragged' ||
          a.aiState === 'fall' ||
          b.aiState === 'fall'
        ) {
          if (a && a.aiState === 'duo') {
            a.aiState = 'idle';
            a.duoVisualPose = null;
          }
          if (b && b.aiState === 'duo') {
            b.aiState = 'idle';
            b.duoVisualPose = null;
          }
          duoRef.current = null;
        } else {
          duo.timerMs -= dt;

          if (duo.kind === 'car_bump') {
            if (duo.phase === 'setup') {
              // Walk to opposite sides on shared laneY
              const dxA = duo.targetAx - a.x;
              const dyA = duo.laneY - a.y;
              const dA = Math.hypot(dxA, dyA);
              const dxB = duo.targetBx - b.x;
              const dyB = duo.laneY - b.y;
              const dB = Math.hypot(dxB, dyB);

              if (dA > 8) {
                a.vx = (dxA / dA) * 140;
                a.vy = (dyA / dA) * 140;
                a.x += a.vx * dtSec;
                a.y += a.vy * dtSec;
                a.facing = a.vx >= 0 ? 'right' : 'left';
                a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                a.x = duo.targetAx;
                a.y = duo.laneY;
                a.vx = 0;
                a.vy = 0;
                a.facing = duo.targetBx >= duo.targetAx ? 'right' : 'left';
                a.duoVisualPose = 'stand';
              }

              if (dB > 8) {
                b.vx = (dxB / dB) * 140;
                b.vy = (dyB / dB) * 140;
                b.x += b.vx * dtSec;
                b.y += b.vy * dtSec;
                b.facing = b.vx >= 0 ? 'right' : 'left';
                b.duoVisualPose = b.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                b.x = duo.targetBx;
                b.y = duo.laneY;
                b.vx = 0;
                b.vy = 0;
                b.facing = duo.targetAx >= duo.targetBx ? 'right' : 'left';
                b.duoVisualPose = 'stand';
              }

              if ((dA <= 8 && dB <= 8) || duo.timerMs <= 0) {
                duo.phase = 'action';
                duo.timerMs = 3200;
                a.duoVisualPose = 'car';
                b.duoVisualPose = 'car';
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                a.vx = (a.facing === 'right' ? 1 : -1) * 195;
                b.vx = (b.facing === 'right' ? 1 : -1) * 195;
                a.vy = 0;
                b.vy = 0;
              }
            } else if (duo.phase === 'action') {
              a.x += a.vx * dtSec;
              b.x += b.vx * dtSec;
              a.duoVisualPose = 'car';
              b.duoVisualPose = 'car';

              if (Math.abs(a.x - b.x) <= 74 || duo.timerMs <= 0) {
                // CRASH!! Both cars bump into each other!
                duo.phase = 'aftermath';
                duo.crashed = true;
                duo.timerMs = 520;
                const midCrashX = (a.x + b.x) * 0.5 + BUDDY_SIZE * 0.5;
                const midCrashY = duo.laneY + BUDDY_SIZE * 0.55;
                spawnParticles(
                  midCrashX,
                  midCrashY,
                  14,
                  ['#FACC15', '#FB923C', '#F43F5E', '#FFFFFF'],
                  165
                );
                const pushDir = a.x <= b.x ? -1 : 1;
                a.vx = pushDir * 135;
                b.vx = -pushDir * 135;
                a.airVy = -215;
                b.airVy = -215;
                a.heartTimerMs = 0;
                b.heartTimerMs = 0;
              }
            } else if (duo.phase === 'aftermath') {
              a.x = Math.max(minX, Math.min(maxX, a.x + a.vx * dtSec));
              b.x = Math.max(minX, Math.min(maxX, b.x + b.vx * dtSec));
              a.vx *= Math.pow(0.08, dtSec);
              b.vx *= Math.pow(0.08, dtSec);
              if (duo.timerMs <= 0) {
                // Both stop in place & talk!
                a.vx = 0;
                b.vx = 0;
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                a.duoVisualPose = 'car';
                b.duoVisualPose = 'car';
                duo.phase = 'talk1';
                setBuddySpeech(
                  a,
                  'BONK!! Watch ur bumper!! >_<',
                  'hurt',
                  2200,
                  140
                );
              }
            } else if (duo.phase === 'talk1') {
              a.vx = 0;
              b.vx = 0;
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(
                  b,
                  'Haha oops!! Rematch?! 🚗',
                  'car',
                  2200,
                  160
                );
              }
            } else if (duo.phase === 'talk2') {
              a.vx = 0;
              b.vx = 0;
              if (!b.speech) {
                a.aiState = 'idle';
                b.aiState = 'idle';
                a.duoVisualPose = null;
                b.duoVisualPose = null;
                a.stateTimerMs = 1500;
                b.stateTimerMs = 1500;
                duoRef.current = null;
                duoCooldownRef.current = 11000 + Math.random() * 6000;
              }
            }
          } else if (duo.kind === 'share_snack') {
            if (duo.phase === 'setup') {
              const dxA = duo.targetAx - a.x;
              const dyA = duo.laneY - a.y;
              const dA = Math.hypot(dxA, dyA);
              const dxB = duo.targetBx - b.x;
              const dyB = duo.laneY - b.y;
              const dB = Math.hypot(dxB, dyB);

              if (dA > 8) {
                a.x += (dxA / dA) * 125 * dtSec;
                a.y += (dyA / dA) * 125 * dtSec;
                a.facing = dxA >= 0 ? 'right' : 'left';
                a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                a.x = duo.targetAx;
                a.y = duo.laneY;
                a.facing = b.x >= a.x ? 'right' : 'left';
                a.duoVisualPose = 'sit';
              }

              if (dB > 8) {
                b.x += (dxB / dB) * 125 * dtSec;
                b.y += (dyB / dB) * 125 * dtSec;
                b.facing = dxB >= 0 ? 'right' : 'left';
                b.duoVisualPose = b.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                b.x = duo.targetBx;
                b.y = duo.laneY;
                b.facing = a.x >= b.x ? 'right' : 'left';
                b.duoVisualPose = 'sit';
              }

              if ((dA <= 8 && dB <= 8) || duo.timerMs <= 0) {
                duo.phase = 'talk1';
                a.duoVisualPose = 'eat';
                b.duoVisualPose = 'eat';
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                a.hunger = Math.min(100, a.hunger + 35);
                b.hunger = Math.min(100, b.hunger + 35);
                a.heartTimerMs = 1500;
                b.heartTimerMs = 1500;
                const foodLabel = PIXEL_FOOD_LABELS[a.foodKind];
                setBuddySpeech(
                  a,
                  `Let’s share ${foodLabel} together! ♥`,
                  'hungry',
                  2300,
                  140
                );
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.heartTimerMs = 1500;
                setBuddySpeech(b, 'Yum!! Best picnic ever~ ♥', 'happy', 2200, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) {
                a.aiState = 'idle';
                b.aiState = 'idle';
                a.duoVisualPose = null;
                b.duoVisualPose = null;
                a.stateTimerMs = 1600;
                b.stateTimerMs = 1600;
                duoRef.current = null;
                duoCooldownRef.current = 11000 + Math.random() * 6000;
              }
            }
          } else if (duo.kind === 'sync_dance') {
            if (duo.phase === 'setup') {
              const dxA = duo.targetAx - a.x;
              const dyA = duo.laneY - a.y;
              const dA = Math.hypot(dxA, dyA);
              const dxB = duo.targetBx - b.x;
              const dyB = duo.laneY - b.y;
              const dB = Math.hypot(dxB, dyB);

              if (dA > 8) {
                a.x += (dxA / dA) * 125 * dtSec;
                a.y += (dyA / dA) * 125 * dtSec;
                a.facing = dxA >= 0 ? 'right' : 'left';
                a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                a.duoVisualPose = 'music';
              }
              if (dB > 8) {
                b.x += (dxB / dB) * 125 * dtSec;
                b.y += (dyB / dB) * 125 * dtSec;
                b.facing = dxB >= 0 ? 'right' : 'left';
                b.duoVisualPose = b.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                b.duoVisualPose = 'music';
              }

              if ((dA <= 8 && dB <= 8) || duo.timerMs <= 0) {
                duo.phase = 'action';
                duo.timerMs = 2800;
                a.duoVisualPose = 'music';
                b.duoVisualPose = 'music';
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
              }
            } else if (duo.phase === 'action') {
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                a.duoVisualPose = 'stand';
                b.duoVisualPose = 'stand';
                a.heartTimerMs = 1300;
                setBuddySpeech(
                  a,
                  'We’re totally in sync!! ♪',
                  'happy',
                  2200,
                  140
                );
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.heartTimerMs = 1300;
                setBuddySpeech(b, 'Best pixel duo ever! ♫', 'happy', 2200, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) {
                a.aiState = 'idle';
                b.aiState = 'idle';
                a.duoVisualPose = null;
                b.duoVisualPose = null;
                a.stateTimerMs = 1500;
                b.stateTimerMs = 1500;
                duoRef.current = null;
                duoCooldownRef.current = 11000 + Math.random() * 6000;
              }
            }
          } else if (duo.kind === 'tag_boop') {
            if (duo.phase === 'action') {
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const d = Math.hypot(dx, dy);
              b.duoVisualPose = 'stand';
              if (d > 58 && duo.timerMs > 0) {
                a.x += (dx / d) * 165 * dtSec;
                a.y += (dy / d) * 165 * dtSec;
                a.facing = dx >= 0 ? 'right' : 'left';
                a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                // Boop!
                a.duoVisualPose = 'hop';
                b.duoVisualPose = 'hop';
                a.airVy = -220;
                b.airVy = -250;
                a.heartTimerMs = 1500;
                b.heartTimerMs = 1500;
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                spawnParticles(
                  (a.x + b.x) * 0.5 + BUDDY_SIZE * 0.5,
                  (a.y + b.y) * 0.5 + 16,
                  8,
                  ['#F43F5E', '#FB7185', '#FDE047'],
                  95
                );
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Tag!! Gotcha~ ♥', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Hehe my turn next time!', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) {
                a.aiState = 'idle';
                b.aiState = 'idle';
                a.duoVisualPose = null;
                b.duoVisualPose = null;
                a.stateTimerMs = 1400;
                b.stateTimerMs = 1400;
                duoRef.current = null;
                duoCooldownRef.current = 10500 + Math.random() * 6000;
              }
            }
          } else if (duo.kind === 'comfort_hurt') {
            if (duo.phase === 'setup') {
              const targetX = b.x > vw * 0.5 ? b.x - 62 : b.x + 62;
              const dx = targetX - a.x;
              const dy = b.y - a.y;
              const d = Math.hypot(dx, dy);
              if (d > 10 && duo.timerMs > 0) {
                a.x += (dx / d) * 155 * dtSec;
                a.y += (dy / d) * 155 * dtSec;
                a.facing = dx >= 0 ? 'right' : 'left';
                a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                a.duoVisualPose = 'stand';
                a.heartTimerMs = 1800;
                b.heartTimerMs = 1800;
                b.hurtTimerMs = Math.min(b.hurtTimerMs, 1100);
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Oh no!! Are u okay?! ♥', 'happy', 2200, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.hurtTimerMs = 0;
                b.aiState = 'duo';
                b.duoVisualPose = 'hop';
                b.airVy = -210;
                setBuddySpeech(b, 'Thank u!! All better ♥', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) {
                a.aiState = 'idle';
                b.aiState = 'idle';
                a.duoVisualPose = null;
                b.duoVisualPose = null;
                a.stateTimerMs = 1400;
                b.stateTimerMs = 1400;
                duoRef.current = null;
                duoCooldownRef.current = 10000 + Math.random() * 5000;
              }
            }
          }
        }
      } else if (buddies.length === 2) {
        // Check if one buddy is hurt -> auto-comfort!
        const [first, second] = Array.from(entitiesRef.current.values());
        if (first && second) {
          const oneHurt =
            (first.aiState === 'hurt' &&
              second.aiState !== 'hurt' &&
              second.aiState !== 'fall' &&
              second.aiState !== 'dragged') ||
            (second.aiState === 'hurt' &&
              first.aiState !== 'hurt' &&
              first.aiState !== 'fall' &&
              first.aiState !== 'dragged');
          if (oneHurt) {
            triggerDuoScene('comfort_hurt', vw, vh);
          } else {
            duoCooldownRef.current -= dt;
            if (duoCooldownRef.current <= 0) {
              duoCooldownRef.current = 11000 + Math.random() * 7000;
              triggerDuoScene(undefined, vw, vh);
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // MULTI-BUDDY CONVERSATION (when not in a DuoScene)
      // ----------------------------------------------------------------------
      if (!duoRef.current && convoRef.current) {
        const convo = convoRef.current;
        const a = entitiesRef.current.get(convo.speakerA);
        const b = entitiesRef.current.get(convo.speakerB);
        if (!a || !b || a.aiState === 'dragged' || b.aiState === 'dragged') {
          convoRef.current = null;
        } else {
          const prevLine = convo.lines[convo.stepIndex - 1];
          const activeSpeaker = prevLine?.who === 'a' ? a : b;
          const stillTalking =
            convo.stepIndex > 0 && activeSpeaker.speech !== null;
          if (!stillTalking) {
            convo.waitMs -= dt;
            if (convo.waitMs <= 0) {
              if (convo.stepIndex >= convo.lines.length) {
                convoRef.current = null;
                convoCooldownRef.current = 12000 + Math.random() * 8000;
              } else {
                const line = convo.lines[convo.stepIndex];
                const whoEnt = line.who === 'a' ? a : b;
                const otherEnt = line.who === 'a' ? b : a;
                whoEnt.facing = otherEnt.x >= whoEnt.x ? 'right' : 'left';
                otherEnt.facing = whoEnt.x >= otherEnt.x ? 'right' : 'left';
                setBuddySpeech(
                  whoEnt,
                  line.text,
                  line.tone ?? 'normal',
                  2300,
                  180
                );
                convo.stepIndex += 1;
                convo.waitMs = 380;
              }
            }
          }
        }
      } else if (!duoRef.current && buddies.length === 2) {
        convoCooldownRef.current -= dt;
        if (convoCooldownRef.current <= 0) {
          convoCooldownRef.current = 9500 + Math.random() * 7000;
          const list = Array.from(entitiesRef.current.values()).filter(
            (e) =>
              (e.aiState === 'idle' ||
                e.aiState === 'walk' ||
                e.aiState === 'sit') &&
              !e.speech
          );
          if (list.length === 2 && Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y) <= 300) {
            const [a, b] = list;
            a.aiState = 'idle';
            b.aiState = 'idle';
            a.vx = 0;
            a.vy = 0;
            b.vx = 0;
            b.vy = 0;
            a.stateTimerMs = 9500;
            b.stateTimerMs = 9500;
            convoRef.current = {
              speakerA: a.id,
              speakerB: b.id,
              lines: pickRandom(CONVERSATION_SCRIPTS),
              stepIndex: 0,
              waitMs: 120,
            };
          }
        }
      }

      // Check separation loneliness in 2D when 2 buddies are far apart
      const entityList = Array.from(entitiesRef.current.values());
      if (!duoRef.current && entityList.length === 2) {
        const farThreshold = Math.max(410, vw * 0.5);
        for (const ent of entityList) {
          if (ent.lonelyCooldownMs > 0) {
            ent.lonelyCooldownMs = Math.max(0, ent.lonelyCooldownMs - dt);
          }
          if (
            ent.lonelyCooldownMs <= 0 &&
            (ent.aiState === 'idle' || ent.aiState === 'walk') &&
            !ent.reuniteTargetId &&
            !ent.speech
          ) {
            const other = entityList.find((o) => o.id !== ent.id);
            if (other && Math.hypot(other.x - ent.x, other.y - ent.y) > farThreshold) {
              ent.lonelyCooldownMs = 18000;
              ent.reuniteTargetId = other.id;
              ent.aiState = 'walk';
              ent.targetX = Math.max(
                minX,
                Math.min(maxX, other.x + (ent.x < other.x ? -78 : 78))
              );
              ent.targetY = Math.max(minY, Math.min(maxY, other.y));
              steerEntity2D(ent, 110);
              ent.stateTimerMs = 5500;
              ent.mood = Math.max(20, ent.mood - 12);
              setBuddySpeech(
                ent,
                "Hey wait! You're too far away! :(",
                'hurt',
                2400,
                140
              );
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // PER-BUDDY SIMULATION
      // ----------------------------------------------------------------------
      entitiesRef.current.forEach((ent) => {
        if (ent.heartTimerMs > 0) {
          ent.heartTimerMs = Math.max(0, ent.heartTimerMs - dt);
        }
        if (ent.speechCooldownMs > 0) {
          ent.speechCooldownMs = Math.max(0, ent.speechCooldownMs - dt);
        }

        // Typewriter speech cloud update
        if (ent.speech) {
          if (ent.speech.delayMs > 0) {
            ent.speech.delayMs = Math.max(0, ent.speech.delayMs - dt);
          } else if (ent.speech.typedChars < ent.speech.text.length) {
            ent.speech.typeAccMs += dt;
            const charInterval = 34;
            while (
              ent.speech.typeAccMs >= charInterval &&
              ent.speech.typedChars < ent.speech.text.length
            ) {
              ent.speech.typeAccMs -= charInterval;
              ent.speech.typedChars += 1;
            }
          } else {
            ent.speech.holdTimerMs -= dt;
            if (ent.speech.holdTimerMs <= 0) {
              ent.speech = null;
            }
          }
        }

        // Life stats
        const hungerDrainPerSec =
          ent.aiState === 'walk' || ent.aiState === 'skateboard'
            ? 1.45
            : ent.aiState === 'car'
            ? 1.05
            : ent.aiState === 'eat'
            ? 0
            : 0.9;
        ent.hunger = Math.max(0, ent.hunger - hungerDrainPerSec * dtSec);

        if (ent.aiState === 'eat') {
          ent.hunger = Math.min(100, ent.hunger + 16 * dtSec);
          ent.mood = Math.min(100, ent.mood + 8 * dtSec);
        } else if (ent.aiState === 'nap') {
          ent.energy = Math.min(100, ent.energy + 15 * dtSec);
        } else if (ent.aiState === 'coffee') {
          ent.energy = Math.min(100, ent.energy + 11 * dtSec);
        } else {
          ent.energy = Math.max(0, ent.energy - 0.6 * dtSec);
        }

        ent.effectTimerMs += dt;
        if (ent.effectTimerMs >= 320) {
          ent.effectTimerMs = 0;
          ent.effectPhase = (ent.effectPhase + 1) % 6;
        }

        if (
          ent.aiState === 'car' ||
          ent.aiState === 'skateboard' ||
          ent.duoVisualPose === 'car'
        ) {
          ent.wheelTimerMs += dt;
          if (ent.wheelTimerMs >= 95) {
            ent.wheelTimerMs = 0;
            ent.wheelFrame = (ent.wheelFrame + 1) % 4;
          }
        }

        // Step cycle for walking / duo walking
        if (
          (ent.aiState === 'walk' && ent.speech === null) ||
          ent.duoVisualPose === 'walkA' ||
          ent.duoVisualPose === 'walkB'
        ) {
          ent.stepTimerMs += dt;
          if (ent.stepTimerMs >= 165) {
            ent.stepTimerMs = 0;
            ent.stepPhase = (ent.stepPhase + 1) % 4;
          }
        }

        // Breathing cycle
        ent.breatheTimerMs += dt;
        if (
          ent.breatheTimerMs >=
          (ent.aiState === 'music' || ent.duoVisualPose === 'music' ? 320 : 600)
        ) {
          ent.breatheTimerMs = 0;
          ent.breathe = !ent.breathe;
        }

        // Air hop/knockback gravity (above current 2D ground y)
        if (ent.airY < 0 || ent.airVy < 0) {
          ent.airVy += GRAVITY_PX_S2 * dtSec;
          ent.airY += ent.airVy * dtSec;
          if (ent.airY >= 0) {
            ent.airY = 0;
            ent.airVy = 0;
            if (ent.aiState === 'hop') {
              ent.aiState = 'idle';
              ent.stateTimerMs = 1100 + Math.random() * 1100;
            }
          }
        }

        // Eye expressions
        const duoHurt =
          duoRef.current?.kind === 'car_bump' &&
          (duoRef.current.phase === 'aftermath' ||
            duoRef.current.phase === 'talk1');
        if (ent.aiState === 'hurt' || (ent.aiState === 'duo' && duoHurt)) {
          ent.eyePose = ent.hurtTimerMs > 1600 || duoHurt ? 'hurt' : 'sad';
        } else if (ent.aiState === 'nap') {
          ent.eyePose = 'sleep';
        } else if (ent.aiState === 'dragged' || ent.aiState === 'fall') {
          ent.eyePose = 'wide';
        } else if (
          ent.aiState === 'hop' ||
          ent.aiState === 'eat' ||
          ent.aiState === 'car' ||
          ent.duoVisualPose === 'eat' ||
          ent.duoVisualPose === 'music' ||
          ent.duoVisualPose === 'hop' ||
          ent.heartTimerMs > 0
        ) {
          ent.eyePose = 'happy';
        } else if (ent.hunger < 26 || ent.reuniteTargetId) {
          ent.eyePose = 'sad';
        } else if (ent.blinkDurationMs > 0) {
          ent.blinkDurationMs = Math.max(0, ent.blinkDurationMs - dt);
          ent.eyePose = 'blink';
        } else {
          ent.blinkTimerMs -= dt;
          if (ent.blinkTimerMs <= 0) {
            ent.blinkDurationMs = 150;
            ent.blinkTimerMs = 2200 + Math.random() * 2600;
            ent.eyePose = 'blink';
          } else {
            ent.lookTimerMs -= dt;
            if (ent.lookTimerMs <= 0) {
              ent.lookTimerMs = 900 + Math.random() * 1400;
              if (ent.aiState === 'walk' || ent.aiState === 'skateboard') {
                ent.eyePose = Math.random() < 0.72 ? 'right' : 'center';
              } else {
                const dirs: BuddyEyePose[] = ['left', 'center', 'right'];
                ent.eyePose = dirs[Math.floor(Math.random() * dirs.length)];
              }
            }
          }
        }

        if (ent.aiState === 'dragged') {
          ent.stepTimerMs += dt;
          if (ent.stepTimerMs >= 110) {
            ent.stepTimerMs = 0;
            ent.stepPhase = (ent.stepPhase + 1) % 4;
          }
          return;
        }

        if (prefersReducedMotion) return;

        // Duo state is driven by the Duo Director above
        if (ent.aiState === 'duo') {
          return;
        }

        // Hurt recovery
        if (ent.aiState === 'hurt') {
          ent.hurtTimerMs -= dt;
          if (ent.hurtTimerMs <= 0) {
            ent.hurtTimerMs = 0;
            ent.aiState = 'idle';
            ent.stateTimerMs = 1300;
          }
          return;
        }

        // Falling downward under real gravity (drag-drop / spawn drop)
        if (ent.aiState === 'fall') {
          ent.vy += GRAVITY_PX_S2 * dtSec;
          ent.x += ent.vx * dtSec;
          ent.y += ent.vy * dtSec;
          ent.vx *= Math.pow(0.28, dtSec);
          ent.fallPeakY = Math.min(ent.fallPeakY, ent.y);

          if (ent.x <= minX) {
            ent.x = minX;
            ent.vx = Math.abs(ent.vx) * 0.55;
            ent.facing = 'right';
          } else if (ent.x >= maxX) {
            ent.x = maxX;
            ent.vx = -Math.abs(ent.vx) * 0.55;
            ent.facing = 'left';
          }

          if (ent.y < 12) {
            ent.y = 12;
            ent.vy = Math.abs(ent.vy) * 0.35;
          }

          const targetFloor = ent.isSpawnDrop ? ent.fallLandY : maxY;
          if (ent.y >= targetFloor) {
            const impactVy = ent.vy;
            const fallDist = targetFloor - ent.fallPeakY;
            ent.y = targetFloor;
            ent.vy = 0;
            ent.vx = 0;

            const wasSpawn = ent.isSpawnDrop;
            ent.isSpawnDrop = false;

            if (
              !wasSpawn &&
              (fallDist >= HURT_FALL_DISTANCE || impactVy >= HURT_IMPACT_VY)
            ) {
              ent.aiState = 'hurt';
              ent.hurtTimerMs = fallDist >= 360 ? 5200 : 3900;
              ent.mood = Math.max(10, ent.mood - 26);
              spawnParticles(
                ent.x + BUDDY_SIZE / 2,
                ent.y + BUDDY_SIZE - 4,
                8,
                ['#FDA4AF', '#CBD5E1']
              );
              setBuddySpeech(ent, pickRandom(HURT_LINES), 'hurt', 3000, 120);
            } else {
              if (impactVy > 200) {
                spawnParticles(ent.x + BUDDY_SIZE / 2, ent.y + BUDDY_SIZE - 4, 5);
              }
              ent.aiState = 'idle';
              ent.stateTimerMs = 1100 + Math.random() * 1000;
            }
          }
          return;
        }

        // Clamp within 2D bounds
        ent.x = Math.max(minX, Math.min(maxX, ent.x));
        ent.y = Math.max(minY, Math.min(maxY, ent.y));

        // IMPORTANT: Stand still in one place whenever speaking!
        const isSpeaking = ent.speech !== null;

        if (
          !isSpeaking &&
          (ent.aiState === 'walk' ||
            ent.aiState === 'car' ||
            ent.aiState === 'skateboard')
        ) {
          ent.x += ent.vx * dtSec;
          ent.y += ent.vy * dtSec;

          if (ent.x <= minX) {
            ent.x = minX;
            ent.vx = Math.abs(ent.vx);
            ent.facing = 'right';
          } else if (ent.x >= maxX) {
            ent.x = maxX;
            ent.vx = -Math.abs(ent.vx);
            ent.facing = 'left';
          }

          if (ent.y <= minY) {
            ent.y = minY;
            ent.vy = Math.abs(ent.vy);
          } else if (ent.y >= maxY) {
            ent.y = maxY;
            ent.vy = -Math.abs(ent.vy);
          }

          if (ent.aiState === 'walk') {
            if (ent.reuniteTargetId) {
              const targetBuddy = entitiesRef.current.get(ent.reuniteTargetId);
              if (
                !targetBuddy ||
                Math.hypot(targetBuddy.x - ent.x, targetBuddy.y - ent.y) <= 105
              ) {
                ent.reuniteTargetId = null;
                ent.aiState = 'hop';
                ent.airVy = -270;
                ent.heartTimerMs = 1400;
                ent.mood = Math.min(100, ent.mood + 18);
                setBuddySpeech(ent, 'Yay! Found you~ ♥', 'happy', 2200, 140);
                return;
              }
            } else if (
              Math.hypot(ent.targetX - ent.x, ent.targetY - ent.y) <= 18
            ) {
              if (Math.random() < 0.45) {
                const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
                ent.targetX = next.targetX;
                ent.targetY = next.targetY;
                steerEntity2D(ent, 56 + Math.random() * 26);
              } else {
                ent.stateTimerMs = 0;
              }
            }
          } else {
            // Car / skateboard smooth 2D waypoint steering
            if (Math.hypot(ent.targetX - ent.x, ent.targetY - ent.y) <= 24) {
              const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
              ent.targetX = next.targetX;
              ent.targetY = next.targetY;
              steerEntity2D(ent, ent.aiState === 'car' ? 185 : 145);
            }
            if (
              ent.aiState === 'skateboard' &&
              !ent.ollieDone &&
              ent.stateTimerMs < 2400
            ) {
              ent.ollieDone = true;
              ent.airVy = -275;
              spawnParticles(ent.x + BUDDY_SIZE / 2, ent.y + BUDDY_SIZE - 4, 4);
            }
          }
        }

        // Occasional spontaneous solo pixel thought (stops in place while speaking!)
        if (
          ent.speech === null &&
          ent.speechCooldownMs <= 0 &&
          ent.aiState !== 'nap' &&
          ent.aiState !== 'car' &&
          ent.aiState !== 'skateboard' &&
          Math.random() < 0.008
        ) {
          if (ent.hunger < 38) {
            setBuddySpeech(ent, pickRandom(HUNGRY_LINES), 'hungry', 2500, 200);
          } else {
            setBuddySpeech(ent, pickRandom(SOLO_CHAT_LINES), 'normal', 2500, 220);
          }
        }

        // Don't switch away from current activity while mid-sentence
        if (isSpeaking) return;

        ent.stateTimerMs -= dt;
        if (ent.stateTimerMs <= 0) {
          if (ent.hunger <= 34 && ent.aiState !== 'eat') {
            startActivity(ent, 'eat', vw, vh);
            return;
          }
          if (
            ent.energy <= 28 &&
            ent.aiState !== 'nap' &&
            ent.aiState !== 'coffee'
          ) {
            startActivity(ent, Math.random() < 0.65 ? 'nap' : 'coffee', vw, vh);
            return;
          }
          if (ent.aiState === 'eat') {
            setBuddySpeech(
              ent,
              `Yummy ${PIXEL_FOOD_LABELS[ent.foodKind]}!! ♥`,
              'happy',
              2100,
              140
            );
            ent.aiState = 'hop';
            ent.airVy = -255;
            ent.heartTimerMs = 1200;
            return;
          }

          const r = Math.random();
          if (ent.aiState === 'walk') {
            if (r < 0.14) startActivity(ent, 'car', vw, vh);
            else if (r < 0.25) startActivity(ent, 'skateboard', vw, vh);
            else if (r < 0.37) startActivity(ent, 'music', vw, vh);
            else if (r < 0.47) startActivity(ent, 'phone', vw, vh);
            else if (r < 0.57) startActivity(ent, 'coffee', vw, vh);
            else if (r < 0.70) startActivity(ent, 'sit', vw, vh);
            else if (r < 0.84) startActivity(ent, 'idle', vw, vh);
            else {
              ent.aiState = 'hop';
              ent.airVy = -280;
            }
          } else {
            if (r < 0.14) startActivity(ent, 'car', vw, vh);
            else if (r < 0.24) startActivity(ent, 'skateboard', vw, vh);
            else startActivity(ent, 'walk', vw, vh);
          }
        }
      });

      uiAccMs += dt;
      if (uiAccMs >= 36) {
        uiAccMs = 0;
        setRenderTick((t) => (t + 1) % 100000);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [buddies.length]);

  // Global pointer & touch listeners for smooth desktop + mobile dragging with gravity
  useEffect(() => {
    const updateDragPosition = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const ent = entitiesRef.current.get(drag.id);
      if (!ent) return;
      const now = performance.now();
      const dtSec = Math.max(0.008, (now - drag.lastTime) / 1000);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nextX = Math.max(
        12,
        Math.min(vw - BUDDY_SIZE - 12, clientX - drag.offsetX)
      );
      const nextY = Math.max(
        16,
        Math.min(vh - BUDDY_SIZE - 16, clientY - drag.offsetY)
      );

      const instVx = (nextX - drag.lastX) / dtSec;
      const instVy = (nextY - drag.lastY) / dtSec;
      drag.vx = drag.vx * 0.55 + instVx * 0.45;
      drag.vy = drag.vy * 0.55 + instVy * 0.45;
      drag.lastX = nextX;
      drag.lastY = nextY;
      drag.lastTime = now;
      if (Math.hypot(nextX - drag.startX, nextY - drag.startY) > 6) {
        drag.moved = true;
      }
      if (Math.abs(drag.vx) > 20) {
        ent.facing = drag.vx >= 0 ? 'right' : 'left';
      }
      ent.x = nextX;
      ent.y = nextY;
      setRenderTick((t) => (t + 1) % 100000);
    };

    const finishDrag = () => {
      const drag = dragRef.current;
      if (!drag) return;
      const ent = entitiesRef.current.get(drag.id);
      if (ent) {
        const { maxY } = getBounds(window.innerWidth, window.innerHeight);
        if (!drag.moved) {
          if (ent.hurtTimerMs > 0) {
            ent.hurtTimerMs = 0;
            ent.mood = Math.min(100, ent.mood + 30);
            setBuddySpeech(ent, pickRandom(COMFORTED_LINES), 'happy', 2300, 100);
          }
          ent.aiState = 'hop';
          ent.airVy = -270;
          ent.vx = 0;
          ent.vy = 0;
          ent.heartTimerMs = 1400;
          // On touch/tap, show compact action bar briefly so mobile users can also feed/car
          setHoveredId(drag.id);
        } else {
          // Dropped / thrown -> gravity pulls down to floor!
          ent.vx = Math.max(-380, Math.min(380, drag.vx * 0.42));
          ent.vy = Math.max(-420, Math.min(280, drag.vy * 0.42));
          ent.fallPeakY = ent.y;
          ent.isSpawnDrop = false;
          if (ent.y < maxY - 8 || ent.vy < -40) {
            ent.aiState = 'fall';
          } else {
            ent.y = maxY;
            ent.vx = 0;
            ent.vy = 0;
            ent.aiState = 'idle';
            ent.stateTimerMs = 1100;
          }
        }
      }
      dragRef.current = null;
      setRenderTick((t) => (t + 1) % 100000);
    };

    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== null && e.pointerId !== drag.pointerId) return;
      updateDragPosition(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== null && e.pointerId !== drag.pointerId) return;
      finishDrag();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!dragRef.current) return;
      if (e.touches.length > 0) {
        e.preventDefault();
        const t = e.touches[0];
        updateDragPosition(t.clientX, t.clientY);
      }
    };

    const onTouchEnd = () => {
      if (!dragRef.current) return;
      finishDrag();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  if (buddies.length === 0) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;

  return (
    <div
      aria-hidden="false"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {/* Pixel Dust & Crash Spark Particles */}
      {dustRef.current.map((p) => (
        <div
          key={p.id}
          style={{
            transform: `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            opacity: Math.max(0, Math.min(1, p.lifeMs / p.maxLifeMs)),
          }}
          className="pointer-events-none absolute top-0 left-0 border border-[#11131C]"
        />
      ))}

      {buddies.map((buddy) => {
        const ent = entitiesRef.current.get(buddy.id);
        if (!ent) return null;

        let pose: BuddyMotionPose = 'stand';
        if (ent.aiState === 'duo' && ent.duoVisualPose) {
          pose = ent.duoVisualPose;
        } else if (ent.speech !== null && ent.aiState === 'walk') {
          // Stand still when talking!
          pose = 'stand';
        } else if (ent.aiState === 'hop') pose = 'hop';
        else if (ent.aiState === 'fall' || ent.aiState === 'dragged') pose = 'fall';
        else if (ent.aiState === 'hurt') pose = 'hurt';
        else if (ent.aiState === 'nap') pose = 'sleep';
        else if (ent.aiState === 'eat') pose = 'eat';
        else if (ent.aiState === 'car') pose = 'car';
        else if (ent.aiState === 'skateboard') pose = 'skateboard';
        else if (ent.aiState === 'music') pose = 'music';
        else if (ent.aiState === 'phone') pose = 'phone';
        else if (ent.aiState === 'coffee') pose = 'coffee';
        else if (ent.aiState === 'sit') pose = 'sit';
        else if (ent.aiState === 'walk') {
          pose =
            ent.stepPhase === 0
              ? 'walkA'
              : ent.stepPhase === 2
              ? 'walkB'
              : 'stand';
        }

        const isCarRender = pose === 'car';
        const isSkateRender = pose === 'skateboard';
        const isEatRender = pose === 'eat';
        const isMusicRender = pose === 'music';
        const isHurtRender = pose === 'hurt' || ent.eyePose === 'hurt';
        const isNapRender = pose === 'sleep';

        const isHovered = hoveredId === buddy.id;
        const carBounceY =
          isCarRender && ent.speech === null
            ? ent.wheelFrame % 2 === 0
              ? -1
              : 1
            : 0;
        const hurtShiverX =
          ent.aiState === 'hurt' && ent.hurtTimerMs > 2800
            ? ent.effectPhase % 2 === 0
              ? -1
              : 1
            : 0;

        // Clamp speech bubble horizontally so it never clips off edges
        const centerX = ent.x + BUDDY_SIZE / 2;
        let speechShiftX = 0;
        if (centerX < 140) speechShiftX = 140 - centerX;
        else if (centerX > vw - 140) speechShiftX = vw - 140 - centerX;

        return (
          <div
            key={buddy.id}
            onMouseEnter={() => setHoveredId(buddy.id)}
            onMouseLeave={() =>
              setHoveredId((cur) => (cur === buddy.id ? null : cur))
            }
            style={{
              transform: `translate3d(${Math.round(
                ent.x + hurtShiverX
              )}px, ${Math.round(ent.y + ent.airY + carBounceY)}px, 0)`,
              width: BUDDY_SIZE,
              height: BUDDY_SIZE,
              touchAction: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
            className="pointer-events-auto absolute top-0 left-0 touch-none select-none"
          >
            {/* Pixel Typewriter Speech Cloud Above Head */}
            {ent.speech && ent.aiState !== 'dragged' && (
              <PixelSpeechCloud
                text={ent.speech.text}
                typedChars={ent.speech.typedChars}
                tone={ent.speech.tone}
                shiftX={speechShiftX}
              />
            )}

            {/* Floating Pixel Heart */}
            {ent.heartTimerMs > 0 && (
              <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 animate-bounce text-sm font-black text-[#F43F5E] drop-shadow-[0_1px_0_#11131C]">
                ♥
              </div>
            )}

            {/* Dizzy Pixel Stars when Hurt */}
            {isHurtRender && !ent.speech && (
              <div
                style={{
                  transform: `translateX(${
                    ent.effectPhase % 2 === 0 ? -4 : 4
                  }px)`,
                }}
                className="pointer-events-none absolute -top-4 left-1/2 flex -translate-x-1/2 items-center gap-1 font-mono text-[11px] font-black text-[#FACC15] drop-shadow-[1px_1px_0_#11131C]"
              >
                <span>✦</span>
                <span className="text-[#FB7185]">!</span>
                <span>✦</span>
              </div>
            )}

            {/* Floating Pixel Zzz while Napping */}
            {isNapRender && !ent.speech && (
              <div
                style={{
                  transform: `translateY(${
                    ent.effectPhase % 2 === 0 ? -2 : -6
                  }px)`,
                }}
                className="pointer-events-none absolute -top-4 right-1 font-mono text-[11px] font-black text-[#818CF8] drop-shadow-[1px_1px_0_#11131C] transition-transform"
              >
                Zzz
              </div>
            )}

            {/* Floating Pixel Music Notes while Vibing */}
            {isMusicRender && !ent.speech && (
              <div
                style={{
                  transform: `translateY(${
                    ent.effectPhase % 2 === 0 ? -1 : -5
                  }px)`,
                }}
                className="pointer-events-none absolute -top-4 left-2 flex gap-2 font-mono text-xs font-black text-[#38BDF8] drop-shadow-[1px_1px_0_#11131C] transition-transform"
              >
                <span>♪</span>
                <span className="text-[#F472B6]">♫</span>
              </div>
            )}

            {/* Low Hunger Badge */}
            {ent.hunger < 28 &&
              !isEatRender &&
              !ent.speech &&
              !isHovered && (
                <div className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 rounded border border-[#11131C] bg-[#FEF3C7] px-1 font-mono text-[9px] font-bold text-[#92400E] shadow-[1px_1px_0_#11131C]">
                  hungry!
                </div>
              )}

            {/* Hover / Tap Control Bar */}
            {isHovered && ent.aiState !== 'dragged' && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className={`absolute left-1/2 z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border-2 border-[#11131C] bg-white/95 px-1.5 py-0.5 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F33] ${
                  ent.speech ? '-bottom-8' : '-top-9'
                }`}
              >
                <button
                  type="button"
                  title={`Pet ${buddy.name}`}
                  aria-label={`Pet ${buddy.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (ent.aiState === 'hurt') {
                      ent.hurtTimerMs = 0;
                      setBuddySpeech(
                        ent,
                        pickRandom(COMFORTED_LINES),
                        'happy',
                        2200,
                        100
                      );
                    }
                    ent.aiState = 'hop';
                    ent.airVy = -270;
                    ent.vx = 0;
                    ent.vy = 0;
                    ent.heartTimerMs = 1500;
                    ent.mood = Math.min(100, ent.mood + 20);
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#F43F5E] hover:bg-[#FFE4E8]"
                >
                  <Heart className="h-3 w-3 fill-current" />
                </button>
                <button
                  type="button"
                  title={`Feed ${buddy.name} (${Math.round(ent.hunger)}% full)`}
                  aria-label={`Feed ${buddy.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    duoRef.current = null;
                    startActivity(
                      ent,
                      'eat',
                      window.innerWidth,
                      window.innerHeight
                    );
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#D97706] hover:bg-[#FEF3C7]"
                >
                  <Utensils className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Drive pixel car"
                  aria-label={`Drive ${buddy.name} in pixel car`}
                  onClick={(e) => {
                    e.stopPropagation();
                    duoRef.current = null;
                    startActivity(
                      ent,
                      'car',
                      window.innerWidth,
                      window.innerHeight
                    );
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#2563EB] hover:bg-[#DBEAFE]"
                >
                  <Car className="h-3 w-3" />
                </button>
                {buddies.length === 2 && (
                  <button
                    type="button"
                    title="Bumper cars / Play together!"
                    aria-label="Play together with both buddies"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerDuoScene(
                        'car_bump',
                        window.innerWidth,
                        window.innerHeight
                      );
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded-md text-[#9333EA] hover:bg-[#F3E8FF]"
                  >
                    <Sparkles className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  title="Drop from center"
                  aria-label={`Move ${buddy.name} to center`}
                  onClick={(e) => {
                    e.stopPropagation();
                    duoRef.current = null;
                    ent.x = window.innerWidth * 0.5 - BUDDY_SIZE / 2;
                    ent.y = window.innerHeight * 0.35 - BUDDY_SIZE / 2;
                    ent.aiState = 'fall';
                    ent.vy = 0;
                    ent.vx = 0;
                    ent.fallPeakY = ent.y;
                    ent.isSpawnDrop = true;
                    ent.fallLandY = window.innerHeight * 0.65;
                  }}
                  className="flex h-5 w-5 items-center justify-center rounded-md text-[#4B55F6] hover:bg-[#EEF1FF] dark:text-[#8B95FF]"
                >
                  <LocateFixed className="h-3 w-3" />
                </button>
                {onDeactivateBuddy && (
                  <button
                    type="button"
                    title={`Hide ${buddy.name}`}
                    aria-label={`Hide ${buddy.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeactivateBuddy(buddy.id);
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded-md text-[#5E6684] hover:bg-[#F1F5F9] hover:text-[#11131C] dark:text-[#9CA6C9]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Draggable & Clickable Pixel Buddy + Props (Desktop + Mobile Touch) */}
            <div
              role="button"
              tabIndex={0}
              aria-label={`${buddy.name} screen buddy — drag or click`}
              style={{
                touchAction: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore if pointer capture is unsupported
                }
                ent.aiState = 'dragged';
                ent.duoVisualPose = null;
                ent.vx = 0;
                ent.vy = 0;
                ent.airY = 0;
                ent.airVy = 0;
                ent.reuniteTargetId = null;
                dragRef.current = {
                  id: buddy.id,
                  pointerId: e.pointerId,
                  offsetX: e.clientX - ent.x,
                  offsetY: e.clientY - ent.y,
                  startX: ent.x,
                  startY: ent.y,
                  moved: false,
                  lastX: ent.x,
                  lastY: ent.y,
                  lastTime: performance.now(),
                  vx: 0,
                  vy: 0,
                };
              }}
              onTouchStart={(e) => {
                if (dragRef.current || e.touches.length === 0) return;
                const t = e.touches[0];
                ent.aiState = 'dragged';
                ent.duoVisualPose = null;
                ent.vx = 0;
                ent.vy = 0;
                ent.airY = 0;
                ent.airVy = 0;
                ent.reuniteTargetId = null;
                dragRef.current = {
                  id: buddy.id,
                  pointerId: null,
                  offsetX: t.clientX - ent.x,
                  offsetY: t.clientY - ent.y,
                  startX: ent.x,
                  startY: ent.y,
                  moved: false,
                  lastX: ent.x,
                  lastY: ent.y,
                  lastTime: performance.now(),
                  vx: 0,
                  vy: 0,
                };
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  ent.aiState = 'hop';
                  ent.airVy = -270;
                  ent.heartTimerMs = 1400;
                }
              }}
              className={`relative flex h-full w-full touch-none items-center justify-center transition-transform ${
                ent.aiState === 'dragged'
                  ? 'scale-110 cursor-grabbing'
                  : 'cursor-grab hover:scale-105'
              }`}
            >
              <div
                className={
                  isCarRender
                    ? '-translate-y-2'
                    : isSkateRender
                    ? '-translate-y-2.5'
                    : ''
                }
              >
                <PixelBuddySprite
                  buddy={buddy}
                  pose={pose}
                  eyePose={ent.eyePose}
                  breathe={ent.breathe}
                  facing={ent.facing}
                  size={BUDDY_SIZE}
                  hideShadow={
                    isCarRender ||
                    isSkateRender ||
                    ent.aiState === 'fall' ||
                    ent.aiState === 'dragged'
                  }
                  showBandage={ent.aiState === 'hurt'}
                />
              </div>

              {isCarRender && (
                <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2">
                  <PixelCarProp
                    accentColor={buddy.accentColor}
                    facing={ent.facing}
                    wheelFrame={ent.wheelFrame}
                    size={96}
                  />
                </div>
              )}

              {isSkateRender && (
                <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2">
                  <PixelSkateboardProp
                    accentColor={buddy.accentColor}
                    facing={ent.facing}
                    wheelFrame={ent.wheelFrame}
                    size={62}
                  />
                </div>
              )}

              {isEatRender && (
                <div
                  className={`pointer-events-none absolute bottom-2 ${
                    ent.facing === 'right' ? '-right-3' : '-left-3'
                  }`}
                >
                  <PixelFoodProp
                    kind={ent.foodKind}
                    frame={ent.effectPhase}
                    size={28}
                  />
                </div>
              )}

              {pose === 'coffee' && (
                <div
                  style={{
                    transform: `translateY(${
                      ent.effectPhase % 2 === 0 ? 0 : -3
                    }px)`,
                  }}
                  className={`pointer-events-none absolute top-5 font-mono text-[10px] font-bold text-[#94A3B8] ${
                    ent.facing === 'right' ? '-right-1' : '-left-1'
                  }`}
                >
                  ~
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
