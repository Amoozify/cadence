import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  Footprints,
  Heart,
  LocateFixed,
  MessageSquare,
  MessageSquareOff,
  Sparkles,
  Utensils,
  Wand2,
  X,
} from 'lucide-react';
import {
  MAX_ACTIVE_SCREEN_BUDDIES,
  SCREEN_BUDDY_PREFS_EVENT,
  ScreenBuddyBehaviorPrefs,
  ScreenBuddyItem,
  getScreenBuddyById,
  getScreenBuddyPrefs,
  setScreenBuddyPrefs,
} from '../utils/screenBuddies';
import { isPixelAnimalItem } from '../utils/pixelAnimals';
import {
  buildAnimalAnimalConversation,
  buildHumanAnimalConversation,
  getAnimalSound,
  type AnimalVoicePack,
} from '../utils/animalVoicesCatalog';
import {
  BuddyEyePose,
  BuddyHatKind,
  BuddyHeldItem,
  BuddyMotionPose,
  PixelBuddySprite,
} from './PixelBuddySprite';
import {
  PIXEL_FOOD_KINDS,
  PIXEL_FOOD_LABELS,
  PixelBalloonProp,
  PixelBoomboxProp,
  PixelButterflyProp,
  PixelCampfireProp,
  PixelCarProp,
  PixelEaselProp,
  PixelFoodKind,
  PixelFoodProp,
  PixelGiftBoxProp,
  PixelSkateboardProp,
  PixelSnowmanProp,
  PixelSpeechCloud,
  PixelSurfboardProp,
  PixelTeaTableProp,
  PixelTreasureChestProp,
  PixelUmbrellaProp,
} from './PixelBuddyEffects';
import {
  BuddyAnimationSpec,
  IndexedNoRepeatDeck,
  NoRepeatDeck,
  TOTAL_ANIMATIONS_COUNT,
  getBuddyAnimationByIndex,
} from '../utils/buddyAnimationsCatalog';
import {
  COMFORTED_LINES_CATALOG,
  ConversationScript,
  DIZZY_LINES_CATALOG,
  DUO_CONVERSATIONS_CATALOG,
  HUNGRY_LINES_CATALOG,
  HURT_LINES_CATALOG,
  SOLO_THOUGHTS_CATALOG,
} from '../utils/buddyConversationsCatalog';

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
  | 'dizzy'
  | 'dragged'
  | 'eat'
  | 'car'
  | 'skateboard'
  | 'music'
  | 'phone'
  | 'coffee'
  | 'nap'
  | 'custom_anim'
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
  animAgeMs: number;
  activeAnim: BuddyAnimationSpec | null;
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
  dizzyTimerMs: number;
  shakeVisualScore: number;
  fallPeakY: number;
  isSpawnDrop: boolean;
  umbrellaGlide: boolean;
  cameraFlashMs: number;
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
  duoEyePose: BuddyEyePose | null;
  duoHat: BuddyHatKind;
  duoHeldItem: BuddyHeldItem;
}

type DuoKind =
  | 'car_bump'
  | 'share_snack'
  | 'sync_dance'
  | 'tag_boop'
  | 'comfort_hurt'
  | 'camp_fire'
  | 'boombox_party'
  | 'gift_surprise'
  | 'selfie_duo'
  | 'high_five'
  | 'dizzy_laugh'
  | 'sword_duel'
  | 'rock_concert'
  | 'tea_party'
  | 'snowball_fight'
  | 'treasure_hunt'
  | 'magic_show'
  | 'surf_duo'
  | 'yoga_sync';

type DuoSharedProp =
  | 'campfire'
  | 'boombox'
  | 'gift_closed'
  | 'gift_open'
  | 'tea_table'
  | 'snowman'
  | 'chest_closed'
  | 'chest_open'
  | null;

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
  sharedProp: DuoSharedProp;
  sharedPropX: number;
  sharedPropY: number;
  duoFlashMs: number;
}

interface ConversationSession {
  speakerA: string;
  speakerB: string;
  lines: ConversationScript;
  stepIndex: number;
  waitMs: number;
  isCuratedAnimal?: boolean;
}

const BUDDY_SIZE = 72;
const GRAVITY_PX_S2 = 1380;
const HURT_FALL_DISTANCE = 195;
const HURT_IMPACT_VY = 590;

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

function applyBuddySpeech(
  ent: BuddyEntity,
  text: string,
  tone: SpeechTone = 'normal',
  holdMs = 2600,
  delayMs = 190
): void {
  ent.speech = {
    text,
    typedChars: 0,
    typeAccMs: 0,
    delayMs,
    holdTimerMs: holdMs,
    tone,
  };
  ent.speechCooldownMs = 4600 + Math.random() * 3800;
}

function createInitialEntity(id: string, index: number): BuddyEntity {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
  const { minX, maxX, minY, maxY } = getBounds(vw, vh);
  const halfSpan = Math.max(80, (maxX - minX) * 0.45);
  const zoneMin = index % 2 === 0 ? minX : minX + halfSpan;
  const zoneMax = index % 2 === 0 ? minX + halfSpan : maxX;
  const startX = Math.max(
    minX,
    Math.min(maxX, zoneMin + Math.random() * Math.max(40, zoneMax - zoneMin))
  );
  const landY = Math.max(
    minY + 36,
    Math.min(maxY, minY + (maxY - minY) * (0.28 + Math.random() * 0.66))
  );
  const startY = Math.max(24, landY - (110 + Math.random() * 90));
  const next = pick2DRoamTarget(vw, vh, startX, landY);
  const dropWithUmbrella = Math.random() < 0.4;

  return {
    id,
    x: startX,
    y: startY,
    vx: (Math.random() < 0.5 ? 1 : -1) * (15 + Math.random() * 25),
    vy: 0,
    airY: 0,
    airVy: 0,
    targetX: next.targetX,
    targetY: next.targetY,
    fallLandY: landY,
    facing: Math.random() < 0.5 ? 'right' : 'left',
    aiState: 'fall',
    stateTimerMs: 2000,
    animAgeMs: 0,
    activeAnim: null,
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
    dizzyTimerMs: 0,
    shakeVisualScore: 0,
    fallPeakY: startY,
    isSpawnDrop: true,
    umbrellaGlide: dropWithUmbrella,
    cameraFlashMs: 0,
    hunger: 68 + Math.floor(Math.random() * 28),
    energy: 72 + Math.floor(Math.random() * 25),
    mood: 88,
    foodKind: pickRandom(PIXEL_FOOD_KINDS),
    speech: null,
    speechCooldownMs: 2200 + index * 1200,
    lonelyCooldownMs: 8000,
    reuniteTargetId: null,
    ollieDone: false,
    effectPhase: 0,
    effectTimerMs: 0,
    duoVisualPose: null,
    duoEyePose: null,
    duoHat: 'none',
    duoHeldItem: 'none',
  };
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
  const convoCooldownRef = useRef(3600);
  const duoRef = useRef<DuoSession | null>(null);
  const duoCooldownRef = useRef(4800);

  // Persistent non-repeating shuffle decks across page refreshes!
  const animDeckRef = useRef<IndexedNoRepeatDeck<BuddyAnimationSpec> | null>(null);
  const convoDeckRef = useRef<NoRepeatDeck<ConversationScript> | null>(null);
  const soloDeckRef = useRef<NoRepeatDeck<string> | null>(null);
  const hurtDeckRef = useRef<NoRepeatDeck<string> | null>(null);
  const dizzyDeckRef = useRef<NoRepeatDeck<string> | null>(null);
  const hungryDeckRef = useRef<NoRepeatDeck<string> | null>(null);
  const comfortDeckRef = useRef<NoRepeatDeck<string> | null>(null);

  if (!animDeckRef.current) {
    animDeckRef.current = new IndexedNoRepeatDeck(
      TOTAL_ANIMATIONS_COUNT,
      getBuddyAnimationByIndex,
      'cadence_buddy_anim_deck_v3'
    );
  }
  if (!convoDeckRef.current) {
    convoDeckRef.current = new NoRepeatDeck(
      DUO_CONVERSATIONS_CATALOG,
      'cadence_buddy_convo_deck_v1'
    );
  }
  if (!soloDeckRef.current) {
    soloDeckRef.current = new NoRepeatDeck(
      SOLO_THOUGHTS_CATALOG,
      'cadence_buddy_solo_deck_v1'
    );
  }
  if (!hurtDeckRef.current) {
    hurtDeckRef.current = new NoRepeatDeck(
      HURT_LINES_CATALOG,
      'cadence_buddy_hurt_deck_v1'
    );
  }
  if (!dizzyDeckRef.current) {
    dizzyDeckRef.current = new NoRepeatDeck(
      DIZZY_LINES_CATALOG,
      'cadence_buddy_dizzy_deck_v1'
    );
  }
  if (!hungryDeckRef.current) {
    hungryDeckRef.current = new NoRepeatDeck(
      HUNGRY_LINES_CATALOG,
      'cadence_buddy_hungry_deck_v1'
    );
  }
  if (!comfortDeckRef.current) {
    comfortDeckRef.current = new NoRepeatDeck(
      COMFORTED_LINES_CATALOG,
      'cadence_buddy_comfort_deck_v1'
    );
  }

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
    shakeScore: number;
    lastShakeSignX: number;
    lastShakeSignY: number;
    shakeDecayMs: number;
    sparkThrottleMs: number;
  } | null>(null);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [buddyPrefs, setBuddyPrefsState] = useState<ScreenBuddyBehaviorPrefs>(() =>
    getScreenBuddyPrefs()
  );
  const buddyPrefsRef = useRef<ScreenBuddyBehaviorPrefs>(buddyPrefs);
  buddyPrefsRef.current = buddyPrefs;
  const [, setRenderTick] = useState(0);

  const setBuddySpeech = (
    ent: BuddyEntity,
    text: string,
    tone: SpeechTone = 'normal',
    holdMs = 2600,
    delayMs = 190,
    allowCuratedAnimalSound = false
  ): void => {
    if (!buddyPrefsRef.current.conversationsEnabled) return;
    const buddyMeta = getScreenBuddyById(ent.id);
    if (isPixelAnimalItem(buddyMeta) && !allowCuratedAnimalSound) {
      let mood: keyof AnimalVoicePack = 'idle';
      if (tone === 'hurt' || ent.aiState === 'hurt') {
        mood = 'hurt';
      } else if (ent.aiState === 'dizzy') {
        mood = 'dizzy';
      } else if (tone === 'hungry' || ent.aiState === 'eat') {
        mood = 'hungry';
      } else if (tone === 'sleep' || ent.aiState === 'nap') {
        mood = 'sleep';
      } else if (tone === 'car' || ent.aiState === 'car' || ent.aiState === 'skateboard') {
        mood = 'car';
      } else if (tone === 'happy') {
        mood = 'happy';
      } else if (ent.aiState === 'hop' || ent.aiState === 'custom_anim') {
        mood = 'play';
      }
      const soundText = getAnimalSound(
        buddyMeta.id,
        buddyMeta.animalMeta.species,
        mood
      );
      applyBuddySpeech(ent, soundText, tone, holdMs, delayMs);
      return;
    }
    applyBuddySpeech(ent, text, tone, holdMs, delayMs);
  };

  const applyPrefsSideEffects = (next: ScreenBuddyBehaviorPrefs) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 760;
    if (!next.animationsEnabled) {
      duoRef.current = null;
      entitiesRef.current.forEach((ent) => {
        ent.activeAnim = null;
        ent.duoVisualPose = null;
        ent.duoEyePose = null;
        ent.duoHat = 'none';
        ent.duoHeldItem = 'none';
        ent.umbrellaGlide = false;
        ent.cameraFlashMs = 0;
        if (
          ent.aiState !== 'dragged' &&
          ent.aiState !== 'fall' &&
          ent.aiState !== 'hurt' &&
          ent.aiState !== 'dizzy' &&
          ent.aiState !== 'walk' &&
          ent.aiState !== 'idle'
        ) {
          ent.airY = 0;
          ent.airVy = 0;
          ent.aiState = 'walk';
          const roam = pick2DRoamTarget(vw, vh, ent.x, ent.y);
          ent.targetX = roam.targetX;
          ent.targetY = roam.targetY;
          steerEntity2D(ent, 60 + Math.random() * 24);
          ent.stateTimerMs = 2800 + Math.random() * 2000;
        }
      });
    }
    if (!next.conversationsEnabled) {
      convoRef.current = null;
      entitiesRef.current.forEach((ent) => {
        ent.speech = null;
      });
    }
    setRenderTick((t) => (t + 1) % 100000);
  };

  useEffect(() => {
    const syncPrefs = () => {
      const latest = getScreenBuddyPrefs();
      buddyPrefsRef.current = latest;
      setBuddyPrefsState(latest);
      applyPrefsSideEffects(latest);
    };
    window.addEventListener(SCREEN_BUDDY_PREFS_EVENT, syncPrefs);
    return () => window.removeEventListener(SCREEN_BUDDY_PREFS_EVENT, syncPrefs);
  }, []);

  const toggleAnimationsMode = () => {
    const next = setScreenBuddyPrefs({
      animationsEnabled: !buddyPrefsRef.current.animationsEnabled,
    });
    buddyPrefsRef.current = next;
    setBuddyPrefsState(next);
    applyPrefsSideEffects(next);
  };

  const toggleConversationsMode = () => {
    const next = setScreenBuddyPrefs({
      conversationsEnabled: !buddyPrefsRef.current.conversationsEnabled,
    });
    buddyPrefsRef.current = next;
    setBuddyPrefsState(next);
    applyPrefsSideEffects(next);
  };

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
    if (dustRef.current.length > 68) {
      dustRef.current = dustRef.current.slice(-68);
    }
  };

  const startCustomCatalogAnimation = (
    ent: BuddyEntity,
    vw: number,
    vh: number,
    withSpeech = true
  ) => {
    const spec = animDeckRef.current!.next();
    ent.aiState = 'custom_anim';
    ent.activeAnim = spec;
    ent.animAgeMs = 0;
    ent.stateTimerMs = spec.durationMs;
    ent.duoVisualPose = null;
    ent.duoEyePose = null;
    ent.duoHat = 'none';
    ent.duoHeldItem = 'none';
    ent.vx = 0;
    ent.vy = 0;
    ent.airY = 0;
    ent.airVy = 0;

    if (spec.companionProp === 'food') {
      ent.foodKind = pickRandom(PIXEL_FOOD_KINDS);
    }
    if (spec.pose === 'camera' || spec.poseAlt === 'camera') {
      ent.cameraFlashMs = 340;
    }

    if (spec.motion !== 'still' && spec.speed > 0) {
      const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
      ent.targetX = next.targetX;
      ent.targetY = next.targetY;
      steerEntity2D(ent, spec.speed);
    }

    if (withSpeech) {
      setBuddySpeech(ent, spec.line, 'happy', 2100, 140);
    }

    spawnParticles(
      ent.x + BUDDY_SIZE * 0.5,
      ent.y + BUDDY_SIZE * 0.45,
      7,
      spec.particleColors,
      105
    );
  };

  const startActivity = (
    ent: BuddyEntity,
    activity: BuddyAiState,
    vw: number,
    vh: number
  ) => {
    if (activity === 'custom_anim') {
      startCustomCatalogAnimation(ent, vw, vh, true);
      return;
    }

    ent.aiState = activity;
    ent.activeAnim = null;
    ent.duoVisualPose = null;
    ent.duoEyePose = null;
    ent.duoHat = 'none';
    ent.duoHeldItem = 'none';
    ent.vx = 0;
    ent.vy = 0;
    ent.umbrellaGlide = false;
    ent.cameraFlashMs = 0;

    if (activity === 'eat') {
      ent.foodKind = pickRandom(PIXEL_FOOD_KINDS);
      ent.stateTimerMs = 5000;
      const label = PIXEL_FOOD_LABELS[ent.foodKind];
      setBuddySpeech(ent, `Nom nom~ ${label} time!`, 'hungry', 2400, 160);
      return;
    }
    if (activity === 'car') {
      ent.stateTimerMs = 5000 + Math.random() * 1800;
      const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
      ent.targetX = next.targetX;
      ent.targetY = next.targetY;
      steerEntity2D(ent, 180 + Math.random() * 35);
      setBuddySpeech(ent, pickRandom(CAR_LINES), 'car', 1900, 140);
      return;
    }
    if (activity === 'skateboard') {
      ent.stateTimerMs = 4600 + Math.random() * 1600;
      ent.ollieDone = false;
      const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
      ent.targetX = next.targetX;
      ent.targetY = next.targetY;
      steerEntity2D(ent, 145 + Math.random() * 25);
      setBuddySpeech(ent, pickRandom(SKATE_LINES), 'happy', 1900, 160);
      return;
    }
    if (activity === 'music') {
      ent.stateTimerMs = 4500 + Math.random() * 1500;
      setBuddySpeech(ent, pickRandom(MUSIC_LINES), 'happy', 2300, 180);
      return;
    }
    if (activity === 'phone') {
      ent.stateTimerMs = 3800 + Math.random() * 1600;
      setBuddySpeech(ent, pickRandom(PHONE_LINES), 'normal', 2300, 200);
      return;
    }
    if (activity === 'coffee') {
      ent.stateTimerMs = 4200 + Math.random() * 1500;
      setBuddySpeech(ent, pickRandom(COFFEE_LINES), 'normal', 2300, 200);
      return;
    }
    if (activity === 'nap') {
      ent.stateTimerMs = 5000 + Math.random() * 1600;
      setBuddySpeech(ent, pickRandom(NAP_LINES), 'sleep', 2300, 220);
      return;
    }
    if (activity === 'sit') {
      ent.stateTimerMs = 1900 + Math.random() * 1400;
      return;
    }
    if (activity === 'walk') {
      const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
      ent.targetX = next.targetX;
      ent.targetY = next.targetY;
      steerEntity2D(ent, 60 + Math.random() * 26);
      ent.stateTimerMs = 2800 + Math.random() * 2200;
      return;
    }
    ent.stateTimerMs = 1400 + Math.random() * 1200;
  };

  const triggerDuoScene = (
    forcedKind?: DuoKind,
    vwArg?: number,
    vhArg?: number
  ) => {
    const list = Array.from(entitiesRef.current.values());
    if (list.length < 2) return;
    let a = list[0];
    let b = list[1];
    if (list.length > 2) {
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      // Slightly prefer pairing a human buddy with a pixel animal when both are active!
      const human = shuffled.find((e) => !isPixelAnimalItem(getScreenBuddyById(e.id)));
      const animal = shuffled.find((e) => isPixelAnimalItem(getScreenBuddyById(e.id)));
      if (human && animal && Math.random() < 0.72) {
        a = human;
        b = animal;
      } else {
        a = shuffled[0];
        b = shuffled[1];
      }
    }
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
      'camp_fire',
      'boombox_party',
      'gift_surprise',
      'selfie_duo',
      'high_five',
      'share_snack',
      'sync_dance',
      'tag_boop',
      'sword_duel',
      'rock_concert',
      'tea_party',
      'snowball_fight',
      'treasure_hunt',
      'magic_show',
      'surf_duo',
      'yoga_sync',
    ];
    const kind = forcedKind ?? pickRandom(choices);
    const midX = Math.max(
      minX + 140,
      Math.min(maxX - 140, (a.x + b.x) * 0.5)
    );
    const laneY = Math.max(
      minY + 42,
      Math.min(maxY - 24, (a.y + b.y) * 0.5)
    );

    convoRef.current = null;
    a.speech = null;
    b.speech = null;
    a.reuniteTargetId = null;
    b.reuniteTargetId = null;
    a.activeAnim = null;
    b.activeAnim = null;
    a.duoEyePose = null;
    b.duoEyePose = null;
    a.duoHat = 'none';
    b.duoHat = 'none';
    a.duoHeldItem = 'none';
    b.duoHeldItem = 'none';
    a.airY = 0;
    b.airY = 0;
    a.airVy = 0;
    b.airVy = 0;

    const baseSession = (
      ax: number,
      bx: number,
      sharedProp: DuoSharedProp = null,
      phase: DuoSession['phase'] = 'setup'
    ): DuoSession => {
      a.aiState = 'duo';
      b.aiState = 'duo';
      return {
        kind,
        phase,
        aId: a.id,
        bId: b.id,
        laneY,
        targetAx: ax,
        targetBx: bx,
        timerMs: 3600,
        crashed: false,
        sharedProp,
        sharedPropX: midX,
        sharedPropY: laneY,
        duoFlashMs: 0,
      };
    };

    if (kind === 'car_bump') {
      const aOnLeft = a.x <= b.x;
      const targetAx = Math.max(minX, midX - 135);
      const targetBx = Math.min(maxX, midX + 135);
      duoRef.current = baseSession(
        aOnLeft ? targetAx : targetBx,
        aOnLeft ? targetBx : targetAx
      );
    } else if (kind === 'camp_fire') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 60),
        Math.min(maxX, midX + 60),
        'campfire'
      );
    } else if (kind === 'boombox_party') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 60),
        Math.min(maxX, midX + 60),
        'boombox'
      );
    } else if (kind === 'gift_surprise') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 52),
        Math.min(maxX, midX + 52),
        'gift_closed'
      );
    } else if (kind === 'tea_party') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 58),
        Math.min(maxX, midX + 58),
        'tea_table'
      );
    } else if (kind === 'snowball_fight') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 88),
        Math.min(maxX, midX + 88),
        'snowman'
      );
    } else if (kind === 'treasure_hunt') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 56),
        Math.min(maxX, midX + 56),
        'chest_closed'
      );
    } else if (kind === 'selfie_duo') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 38),
        Math.min(maxX, midX + 38)
      );
    } else if (kind === 'high_five' || kind === 'sword_duel') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 34),
        Math.min(maxX, midX + 34)
      );
    } else if (kind === 'rock_concert') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 62),
        Math.min(maxX, midX + 62),
        'boombox'
      );
    } else if (kind === 'magic_show') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 54),
        Math.min(maxX, midX + 54),
        'gift_closed'
      );
    } else if (kind === 'surf_duo' || kind === 'yoga_sync') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 50),
        Math.min(maxX, midX + 50)
      );
    } else if (kind === 'share_snack') {
      a.foodKind = pickRandom(PIXEL_FOOD_KINDS);
      b.foodKind = a.foodKind;
      duoRef.current = baseSession(
        Math.max(minX, midX - 42),
        Math.min(maxX, midX + 42)
      );
    } else if (kind === 'sync_dance') {
      duoRef.current = baseSession(
        Math.max(minX, midX - 44),
        Math.min(maxX, midX + 44)
      );
    } else if (kind === 'tag_boop') {
      duoRef.current = baseSession(b.x, b.y, null, 'action');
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
        targetAx: hurtOne.x > vw * 0.5 ? hurtOne.x - 66 : hurtOne.x + 66,
        targetBx: hurtOne.x,
        timerMs: 3600,
        crashed: false,
        sharedProp: null,
        sharedPropX: hurtOne.x,
        sharedPropY: hurtOne.y,
        duoFlashMs: 0,
      };
    } else if (kind === 'dizzy_laugh') {
      const dizzyOne = a.aiState === 'dizzy' ? a : b;
      const helper = dizzyOne.id === a.id ? b : a;
      helper.aiState = 'duo';
      dizzyOne.aiState = 'duo';
      dizzyOne.duoVisualPose = 'dizzy';
      dizzyOne.duoEyePose = 'dizzy';
      duoRef.current = {
        kind: 'dizzy_laugh',
        phase: 'setup',
        aId: helper.id,
        bId: dizzyOne.id,
        laneY: dizzyOne.y,
        targetAx: dizzyOne.x > vw * 0.5 ? dizzyOne.x - 66 : dizzyOne.x + 66,
        targetBx: dizzyOne.x,
        timerMs: 3400,
        crashed: false,
        sharedProp: null,
        sharedPropX: dizzyOne.x,
        sharedPropY: dizzyOne.y,
        duoFlashMs: 0,
      };
    }
  };

  // Sync entity map with activeBuddyIds (max 2) — launch random unseen animations on refresh!
  useEffect(() => {
    const map = entitiesRef.current;
    const activeSet = new Set(buddies.map((b) => b.id));
    for (const key of Array.from(map.keys())) {
      if (!activeSet.has(key)) map.delete(key);
    }
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 760;

    buddies.forEach((b, idx) => {
      if (!map.has(b.id)) {
        const ent = createInitialEntity(b.id, idx);
        map.set(b.id, ent);
        if (!buddyPrefsRef.current.animationsEnabled) {
          ent.y = ent.fallLandY;
          ent.isSpawnDrop = false;
          ent.umbrellaGlide = false;
          startActivity(ent, 'walk', vw, vh);
        } else if (Math.random() < 0.55) {
          // Spawn directly into a random unseen animation from the 1,440+ deck!
          ent.y = ent.fallLandY;
          ent.isSpawnDrop = false;
          ent.umbrellaGlide = false;
          startCustomCatalogAnimation(ent, vw, vh, idx === 0 || Math.random() < 0.65);
        } else {
          setBuddySpeech(
            ent,
            ent.umbrellaGlide ? 'Parachute arrival!! ☂' : soloDeckRef.current!.next(),
            'happy',
            2200,
            240
          );
        }
      }
    });
    if (buddies.length < 2) {
      duoRef.current = null;
      convoRef.current = null;
    }
    setRenderTick((t) => (t + 1) % 100000);
  }, [buddies]);

  // Main physics, 1440+ animations, 1500+ conversations, and duo interactions loop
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

      // Update drag shake decay while holding buddy still
      if (dragRef.current) {
        const d = dragRef.current;
        if (d.sparkThrottleMs > 0) d.sparkThrottleMs = Math.max(0, d.sparkThrottleMs - dt);
        if (d.shakeDecayMs > 0) {
          d.shakeDecayMs -= dt;
        } else if (d.shakeScore > 0) {
          d.shakeScore = Math.max(0, d.shakeScore - dtSec * 3.5);
          const draggedEnt = entitiesRef.current.get(d.id);
          if (draggedEnt) {
            draggedEnt.shakeVisualScore = d.shakeScore;
          }
        }
      }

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
      // DUO INTERACTION DIRECTOR (19+ distinct interactive duo scenes!)
      // ----------------------------------------------------------------------
      if (duoRef.current) {
        const duo = duoRef.current;
        if (duo.duoFlashMs > 0) {
          duo.duoFlashMs = Math.max(0, duo.duoFlashMs - dt);
        }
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
            a.duoEyePose = null;
            a.duoHat = 'none';
            a.duoHeldItem = 'none';
          }
          if (b && b.aiState === 'duo') {
            b.aiState = 'idle';
            b.duoVisualPose = null;
            b.duoEyePose = null;
            b.duoHat = 'none';
            b.duoHeldItem = 'none';
          }
          duoRef.current = null;
        } else {
          duo.timerMs -= dt;

          const finishDuo = () => {
            a.aiState = 'idle';
            b.aiState = 'idle';
            a.duoVisualPose = null;
            b.duoVisualPose = null;
            a.duoEyePose = null;
            b.duoEyePose = null;
            a.duoHat = 'none';
            b.duoHat = 'none';
            a.duoHeldItem = 'none';
            b.duoHeldItem = 'none';
            a.dizzyTimerMs = 0;
            b.dizzyTimerMs = 0;
            a.stateTimerMs = 1400;
            b.stateTimerMs = 1400;
            duoRef.current = null;
            duoCooldownRef.current = 9500 + Math.random() * 6000;
          };

          const moveBothToTargets = (
            speed: number,
            arrivedPoseA: BuddyMotionPose,
            arrivedPoseB: BuddyMotionPose
          ) => {
            const dxA = duo.targetAx - a.x;
            const dyA = duo.laneY - a.y;
            const dA = Math.hypot(dxA, dyA);
            const dxB = duo.targetBx - b.x;
            const dyB = duo.laneY - b.y;
            const dB = Math.hypot(dxB, dyB);

            if (dA > 8) {
              a.vx = (dxA / dA) * speed;
              a.vy = (dyA / dA) * speed;
              a.x += a.vx * dtSec;
              a.y += a.vy * dtSec;
              a.facing = a.vx >= 0 ? 'right' : 'left';
              a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
            } else {
              a.x = duo.targetAx;
              a.y = duo.laneY;
              a.vx = 0;
              a.vy = 0;
              a.facing = b.x >= a.x ? 'right' : 'left';
              a.duoVisualPose = arrivedPoseA;
            }

            if (dB > 8) {
              b.vx = (dxB / dB) * speed;
              b.vy = (dyB / dB) * speed;
              b.x += b.vx * dtSec;
              b.y += b.vy * dtSec;
              b.facing = b.vx >= 0 ? 'right' : 'left';
              b.duoVisualPose = b.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
            } else {
              b.x = duo.targetBx;
              b.y = duo.laneY;
              b.vx = 0;
              b.vy = 0;
              b.facing = a.x >= b.x ? 'right' : 'left';
              b.duoVisualPose = arrivedPoseB;
            }

            return (dA <= 8 && dB <= 8) || duo.timerMs <= 0;
          };

          if (duo.kind === 'car_bump') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(145, 'stand', 'stand')) {
                duo.phase = 'action';
                duo.timerMs = 3200;
                a.duoVisualPose = 'car';
                b.duoVisualPose = 'car';
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                a.vx = (a.facing === 'right' ? 1 : -1) * 195;
                b.vx = (b.facing === 'right' ? 1 : -1) * 195;
              }
            } else if (duo.phase === 'action') {
              a.x += a.vx * dtSec;
              b.x += b.vx * dtSec;
              if (Math.abs(a.x - b.x) <= 74 || duo.timerMs <= 0) {
                duo.phase = 'aftermath';
                duo.crashed = true;
                duo.timerMs = 520;
                spawnParticles(
                  (a.x + b.x) * 0.5 + BUDDY_SIZE * 0.5,
                  duo.laneY + BUDDY_SIZE * 0.55,
                  14,
                  ['#FACC15', '#FB923C', '#F43F5E', '#FFFFFF'],
                  165
                );
                const pushDir = a.x <= b.x ? -1 : 1;
                a.vx = pushDir * 135;
                b.vx = -pushDir * 135;
                a.airVy = -215;
                b.airVy = -215;
              }
            } else if (duo.phase === 'aftermath') {
              a.x = Math.max(minX, Math.min(maxX, a.x + a.vx * dtSec));
              b.x = Math.max(minX, Math.min(maxX, b.x + b.vx * dtSec));
              a.vx *= Math.pow(0.08, dtSec);
              b.vx *= Math.pow(0.08, dtSec);
              if (duo.timerMs <= 0) {
                a.vx = 0;
                b.vx = 0;
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                duo.phase = 'talk1';
                setBuddySpeech(a, 'BONK!! Watch ur bumper!! >_<', 'hurt', 2100, 140);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Haha oops!! Rematch?! 🚗', 'car', 2100, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'sword_duel') {
            if (duo.phase === 'setup') {
              a.duoHat = 'viking';
              b.duoHat = 'crown';
              a.duoHeldItem = 'sword';
              b.duoHeldItem = 'katana';
              if (moveBothToTargets(140, 'hero', 'hero')) {
                duo.phase = 'action';
                duo.timerMs = 1800;
                a.duoEyePose = 'concentrate';
                b.duoEyePose = 'concentrate';
              }
            } else if (duo.phase === 'action') {
              if (Math.random() < 0.25) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 28,
                  2,
                  ['#FDE047', '#FFFFFF', '#38BDF8'],
                  140
                );
              }
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                a.duoVisualPose = 'cheer';
                b.duoVisualPose = 'hop';
                a.airVy = -180;
                b.airVy = -180;
                setBuddySpeech(a, 'En garde!! Sword duel!! ⚔️', 'happy', 2000, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Haha it’s a draw, knight ♥', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'rock_concert') {
            if (duo.phase === 'setup') {
              a.duoHat = 'headband';
              b.duoHat = 'party_hat';
              a.duoHeldItem = 'mic';
              b.duoHeldItem = 'guitar';
              if (moveBothToTargets(140, 'danceA', 'danceB')) {
                duo.phase = 'action';
                duo.timerMs = 2400;
                a.duoEyePose = 'cool';
                b.duoEyePose = 'sparkle';
              }
            } else if (duo.phase === 'action') {
              a.duoVisualPose = a.effectPhase % 2 === 0 ? 'danceA' : 'danceB';
              b.duoVisualPose = b.effectPhase % 2 === 0 ? 'danceB' : 'danceA';
              if (Math.random() < 0.24) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 20,
                  2,
                  ['#F472B6', '#38BDF8', '#FDE047'],
                  125
                );
              }
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                setBuddySpeech(a, 'PIXEL ROCK SHOW!! 🎸🔥', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'SOLD OUT CROWD TONIGHT!! ♫', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'tea_party') {
            if (duo.phase === 'setup') {
              a.duoHat = 'top_hat';
              b.duoHat = 'bow';
              a.duoHeldItem = 'tea';
              b.duoHeldItem = 'tea';
              if (moveBothToTargets(120, 'sit', 'sit')) {
                duo.phase = 'action';
                duo.timerMs = 1900;
                a.duoEyePose = 'happy';
                b.duoEyePose = 'happy';
                a.heartTimerMs = 1500;
                b.heartTimerMs = 1500;
              }
            } else if (duo.phase === 'action') {
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Pinkies up!! Fancy tea~ 🍵', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Exquisite vibes darling ♥', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'snowball_fight') {
            if (duo.phase === 'setup') {
              a.duoHat = 'santa';
              b.duoHat = 'cat_beanie';
              if (moveBothToTargets(135, 'cheer', 'cheer')) {
                duo.phase = 'action';
                duo.timerMs = 1900;
                a.duoEyePose = 'sparkle';
                b.duoEyePose = 'wide';
              }
            } else if (duo.phase === 'action') {
              if (Math.random() < 0.28) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 26,
                  3,
                  ['#FFFFFF', '#BAE6FD', '#38BDF8'],
                  140
                );
              }
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                b.airVy = -200;
                setBuddySpeech(a, 'SNOWBALL INCOMING!! ❄️', 'happy', 2000, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Direct hit!! Truce for cocoa? ⛄', 'happy', 2200, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'treasure_hunt') {
            if (duo.phase === 'setup') {
              a.duoHat = 'pirate';
              b.duoHat = 'pirate';
              a.duoHeldItem = 'lantern';
              b.duoHeldItem = 'sword';
              if (moveBothToTargets(130, 'stand', 'stand')) {
                duo.phase = 'action';
                duo.timerMs = 1400;
              }
            } else if (duo.phase === 'action') {
              if (duo.timerMs <= 0) {
                duo.sharedProp = 'chest_open';
                a.duoVisualPose = 'hop';
                b.duoVisualPose = 'cheer';
                a.duoEyePose = 'sparkle';
                b.duoEyePose = 'love';
                a.airVy = -220;
                b.airVy = -220;
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 34,
                  16,
                  ['#FACC15', '#FDE047', '#38BDF8', '#F43F5E'],
                  150
                );
                duo.phase = 'talk1';
                setBuddySpeech(a, 'JACKPOT!! Pixel treasure!! 💎', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'We’re boba billionaires now!! 🪙', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'magic_show') {
            if (duo.phase === 'setup') {
              a.duoHeldItem = 'gem_staff';
              b.duoHat = 'bunny_ears';
              if (moveBothToTargets(130, 'magic', 'stand')) {
                duo.phase = 'action';
                duo.timerMs = 1500;
                a.duoEyePose = 'sparkle';
                b.duoEyePose = 'wide';
              }
            } else if (duo.phase === 'action') {
              if (Math.random() < 0.25) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 28,
                  3,
                  ['#C084FC', '#FDE047', '#38BDF8'],
                  130
                );
              }
              if (duo.timerMs <= 0) {
                duo.sharedProp = 'gift_open';
                b.duoVisualPose = 'hop';
                b.airVy = -230;
                duo.phase = 'talk1';
                setBuddySpeech(a, 'ABRACADABRA!! Sparkle spell ✨', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Whoa!! How did u do that?! 🔮', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'surf_duo') {
            if (duo.phase === 'setup') {
              a.duoHeldItem = 'watermelon';
              b.duoHat = 'flower';
              if (moveBothToTargets(135, 'surf', 'surf')) {
                duo.phase = 'action';
                duo.timerMs = 1800;
                a.duoEyePose = 'cool';
                b.duoEyePose = 'happy';
              }
            } else if (duo.phase === 'action') {
              if (Math.random() < 0.2) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 56,
                  2,
                  ['#38BDF8', '#BAE6FD', '#FFFFFF'],
                  90
                );
              }
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Surf’s up across the screen!! 🌊', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Cowabunga!! Hang ten buddy 🏄', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'yoga_sync') {
            if (duo.phase === 'setup') {
              a.duoHat = 'halo';
              b.duoHat = 'sprout';
              if (moveBothToTargets(115, 'meditate', 'meditate')) {
                duo.phase = 'action';
                duo.timerMs = 2000;
                a.duoEyePose = 'sleep';
                b.duoEyePose = 'sleep';
              }
            } else if (duo.phase === 'action') {
              if (Math.random() < 0.14) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 26,
                  2,
                  ['#86EFAC', '#A5F3FC', '#C084FC'],
                  70
                );
              }
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                a.duoEyePose = 'happy';
                b.duoEyePose = 'happy';
                setBuddySpeech(a, 'Inner pixel peace unlocked~ 🪷', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Ommm... super zen duo ✨', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'camp_fire') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(125, 'sit', 'sit')) {
                duo.phase = 'action';
                duo.timerMs = 2200;
                a.duoEyePose = 'happy';
                b.duoEyePose = 'happy';
                a.heartTimerMs = 1500;
                b.heartTimerMs = 1500;
              }
            } else if (duo.phase === 'action') {
              if (Math.random() < 0.16) {
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.sharedPropY + 34,
                  2,
                  ['#F97316', '#FDE047'],
                  60
                );
              }
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Cozy campfire night~ 🔥', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.heartTimerMs = 1400;
                setBuddySpeech(b, 'Extra toasty!! ♥', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'boombox_party') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(135, 'music', 'music')) {
                duo.phase = 'action';
                duo.timerMs = 2400;
                a.duoEyePose = 'cool';
                b.duoEyePose = 'cool';
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.sharedPropY + 28,
                  10,
                  ['#38BDF8', '#F472B6', '#FDE047', '#48E58B'],
                  130
                );
              }
            } else if (duo.phase === 'action') {
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Turn it up!! ♫', 'happy', 2000, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                a.airVy = -190;
                b.airVy = -190;
                setBuddySpeech(b, 'Party mode ON!! ♪', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'gift_surprise') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(130, 'stand', 'stand')) {
                duo.phase = 'talk1';
                a.heartTimerMs = 1500;
                a.duoEyePose = 'happy';
                setBuddySpeech(a, 'Surprise gift for u! 🎁', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                duo.sharedProp = 'gift_open';
                b.duoVisualPose = 'hop';
                b.duoEyePose = 'love';
                b.airVy = -240;
                b.heartTimerMs = 2000;
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.sharedPropY + 34,
                  14,
                  ['#F43F5E', '#FDE047', '#38BDF8', '#C084FC'],
                  140
                );
                setBuddySpeech(b, 'OMG I love it!! ♥', 'happy', 2200, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'selfie_duo') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(135, 'camera', 'cheer')) {
                duo.phase = 'action';
                duo.timerMs = 850;
                a.duoEyePose = 'happy';
                b.duoEyePose = 'sparkle';
                a.facing = 'right';
                b.facing = 'left';
              }
            } else if (duo.phase === 'action') {
              if (duo.timerMs <= 0) {
                duo.duoFlashMs = 360;
                spawnParticles(
                  duo.sharedPropX + BUDDY_SIZE * 0.5,
                  duo.laneY + 24,
                  10,
                  ['#FFFFFF', '#FDE047', '#38BDF8'],
                  115
                );
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Duo selfie time!! 📸', 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.heartTimerMs = 1500;
                setBuddySpeech(b, "Lookin' iconic!! ♥", 'happy', 2100, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'high_five') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(150, 'stand', 'stand')) {
                duo.phase = 'action';
                duo.timerMs = 750;
                a.duoVisualPose = 'hop';
                b.duoVisualPose = 'hop';
                a.duoEyePose = 'sparkle';
                b.duoEyePose = 'sparkle';
                a.airVy = -265;
                b.airVy = -265;
                a.heartTimerMs = 1700;
                b.heartTimerMs = 1700;
                spawnParticles(
                  (a.x + b.x) * 0.5 + BUDDY_SIZE * 0.5,
                  duo.laneY + 12,
                  14,
                  ['#FDE047', '#F43F5E', '#38BDF8'],
                  135
                );
              }
            } else if (duo.phase === 'action') {
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                setBuddySpeech(a, 'HIGH FIVE!! 🙌', 'happy', 2000, 100);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Best team ever!! ♥', 'happy', 2000, 120);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'share_snack') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(125, 'sit', 'sit')) {
                duo.phase = 'talk1';
                a.duoVisualPose = 'eat';
                b.duoVisualPose = 'eat';
                a.duoEyePose = 'happy';
                b.duoEyePose = 'happy';
                a.hunger = Math.min(100, a.hunger + 35);
                b.hunger = Math.min(100, b.hunger + 35);
                a.heartTimerMs = 1500;
                b.heartTimerMs = 1500;
                const foodLabel = PIXEL_FOOD_LABELS[a.foodKind];
                setBuddySpeech(
                  a,
                  `Sharing ${foodLabel} together! ♥`,
                  'hungry',
                  2200,
                  140
                );
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.heartTimerMs = 1500;
                setBuddySpeech(b, 'Yum!! Best picnic ever~ ♥', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'sync_dance') {
            if (duo.phase === 'setup') {
              if (moveBothToTargets(125, 'danceA', 'danceB')) {
                duo.phase = 'action';
                duo.timerMs = 2400;
                a.duoEyePose = 'happy';
                b.duoEyePose = 'happy';
              }
            } else if (duo.phase === 'action') {
              a.duoVisualPose = a.effectPhase % 2 === 0 ? 'danceA' : 'danceB';
              b.duoVisualPose = b.effectPhase % 2 === 0 ? 'danceB' : 'danceA';
              if (duo.timerMs <= 0) {
                duo.phase = 'talk1';
                a.duoVisualPose = 'stand';
                b.duoVisualPose = 'stand';
                a.heartTimerMs = 1300;
                setBuddySpeech(a, 'Totally in sync!! ♪', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk1') {
              if (!a.speech) {
                duo.phase = 'talk2';
                b.heartTimerMs = 1300;
                setBuddySpeech(b, 'Best pixel duo ever! ♫', 'happy', 2100, 140);
              }
            } else if (duo.phase === 'talk2') {
              if (!b.speech) finishDuo();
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
              if (!b.speech) finishDuo();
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
                setBuddySpeech(a, 'Oh no!! Are u okay?! ♥', 'happy', 2100, 120);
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
              if (!b.speech) finishDuo();
            }
          } else if (duo.kind === 'dizzy_laugh') {
            if (duo.phase === 'setup') {
              const targetX = b.x > vw * 0.5 ? b.x - 62 : b.x + 62;
              const dx = targetX - a.x;
              const dy = b.y - a.y;
              const d = Math.hypot(dx, dy);
              b.duoVisualPose = 'dizzy';
              b.duoEyePose = 'dizzy';
              if (d > 10 && duo.timerMs > 0) {
                a.x += (dx / d) * 155 * dtSec;
                a.y += (dy / d) * 155 * dtSec;
                a.facing = dx >= 0 ? 'right' : 'left';
                a.duoVisualPose = a.stepPhase % 2 === 0 ? 'walkA' : 'walkB';
              } else {
                a.facing = b.x >= a.x ? 'right' : 'left';
                b.facing = a.x >= b.x ? 'right' : 'left';
                a.duoVisualPose = 'hop';
                a.duoEyePose = 'happy';
                a.airVy = -190;
                duo.phase = 'talk1';
                setBuddySpeech(a, 'Whoa u look super dizzy!! 😂', 'happy', 2200, 120);
              }
            } else if (duo.phase === 'talk1') {
              b.duoVisualPose = 'dizzy';
              b.duoEyePose = 'dizzy';
              if (!a.speech) {
                duo.phase = 'talk2';
                setBuddySpeech(b, 'Stop spinning pls @_@', 'normal', 2200, 120);
              }
            } else if (duo.phase === 'talk2') {
              b.duoVisualPose = 'dizzy';
              b.duoEyePose = 'dizzy';
              if (!b.speech) finishDuo();
            }
          }
        }
      } else if (buddies.length === 2 && buddyPrefsRef.current.animationsEnabled) {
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
          const oneDizzy =
            (first.aiState === 'dizzy' &&
              second.aiState !== 'dizzy' &&
              second.aiState !== 'hurt' &&
              second.aiState !== 'fall' &&
              second.aiState !== 'dragged') ||
            (second.aiState === 'dizzy' &&
              first.aiState !== 'dizzy' &&
              first.aiState !== 'hurt' &&
              first.aiState !== 'fall' &&
              first.aiState !== 'dragged');

          if (oneHurt) {
            triggerDuoScene('comfort_hurt', vw, vh);
          } else if (oneDizzy && Math.random() < 0.04) {
            triggerDuoScene('dizzy_laugh', vw, vh);
          } else {
            duoCooldownRef.current -= dt;
            if (duoCooldownRef.current <= 0) {
              duoCooldownRef.current = 10000 + Math.random() * 6500;
              triggerDuoScene(undefined, vw, vh);
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // NON-REPEATING 1,500+ CONVERSATION ENGINE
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
                convoCooldownRef.current = 6800 + Math.random() * 5200;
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
                  2200,
                  180,
                  Boolean(convo.isCuratedAnimal)
                );
                convo.stepIndex += 1;
                convo.waitMs = 340;
              }
            }
          }
        }
      } else if (
        !duoRef.current &&
        buddies.length >= 2 &&
        buddyPrefsRef.current.conversationsEnabled
      ) {
        convoCooldownRef.current -= dt;
        if (convoCooldownRef.current <= 0) {
          convoCooldownRef.current = 6500 + Math.random() * 4500;
          const list = Array.from(entitiesRef.current.values()).filter(
            (e) =>
              (e.aiState === 'idle' ||
                e.aiState === 'walk' ||
                e.aiState === 'sit' ||
                e.aiState === 'custom_anim') &&
              !e.speech
          );
          if (list.length >= 2) {
            let a = list[0];
            let b = list[1];
            let bestDist = Infinity;
            for (let i = 0; i < list.length; i++) {
              for (let j = i + 1; j < list.length; j++) {
                const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
                if (d < bestDist) {
                  bestDist = d;
                  a = list[i];
                  b = list[j];
                }
              }
            }
            if (bestDist <= 380) {
              const metaA = getScreenBuddyById(a.id);
              const metaB = getScreenBuddyById(b.id);
              const aIsAnimal = isPixelAnimalItem(metaA);
              const bIsAnimal = isPixelAnimalItem(metaB);
              let script: ConversationScript;
              let isCuratedAnimal = false;

              if (aIsAnimal && !bIsAnimal && metaB) {
                script = buildHumanAnimalConversation(
                  metaB.name,
                  metaA.id,
                  metaA.name.replace(/\s*😈/g, '').trim(),
                  metaA.animalMeta.species,
                  false
                );
                isCuratedAnimal = true;
              } else if (!aIsAnimal && bIsAnimal && metaA) {
                script = buildHumanAnimalConversation(
                  metaA.name,
                  metaB.id,
                  metaB.name.replace(/\s*😈/g, '').trim(),
                  metaB.animalMeta.species,
                  true
                );
                isCuratedAnimal = true;
              } else if (aIsAnimal && bIsAnimal) {
                script = buildAnimalAnimalConversation(
                  metaA.id,
                  metaA.animalMeta.species,
                  metaB.id,
                  metaB.animalMeta.species
                );
                isCuratedAnimal = true;
              } else {
                script = convoDeckRef.current!.next();
              }

              a.aiState = 'idle';
              b.aiState = 'idle';
              a.activeAnim = null;
              b.activeAnim = null;
              a.vx = 0;
              a.vy = 0;
              b.vx = 0;
              b.vy = 0;
              a.stateTimerMs = 9500;
              b.stateTimerMs = 9500;
              convoRef.current = {
                speakerA: a.id,
                speakerB: b.id,
                lines: script,
                stepIndex: 0,
                waitMs: 120,
                isCuratedAnimal,
              };
            }
          }
        }
      }

      // Separation loneliness in 2D
      const entityList = Array.from(entitiesRef.current.values());
      if (!duoRef.current && entityList.length >= 2) {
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
            if (
              other &&
              Math.hypot(other.x - ent.x, other.y - ent.y) > farThreshold
            ) {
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
                2200,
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
        if (ent.cameraFlashMs > 0) {
          ent.cameraFlashMs = Math.max(0, ent.cameraFlashMs - dt);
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
            ? 1.15
            : ent.aiState === 'eat'
            ? 0
            : 0.85;
        ent.hunger = Math.max(0, ent.hunger - hungerDrainPerSec * dtSec);

        if (ent.aiState === 'eat') {
          ent.hunger = Math.min(100, ent.hunger + 16 * dtSec);
          ent.mood = Math.min(100, ent.mood + 8 * dtSec);
        } else if (ent.aiState === 'nap') {
          ent.energy = Math.min(100, ent.energy + 15 * dtSec);
        } else if (ent.aiState === 'coffee') {
          ent.energy = Math.min(100, ent.energy + 11 * dtSec);
        } else {
          ent.energy = Math.max(0, ent.energy - 0.55 * dtSec);
        }

        ent.effectTimerMs += dt;
        if (ent.effectTimerMs >= 240) {
          ent.effectTimerMs = 0;
          ent.effectPhase = (ent.effectPhase + 1) % 8;
        }

        if (
          ent.aiState === 'car' ||
          ent.aiState === 'skateboard' ||
          ent.duoVisualPose === 'car' ||
          ent.activeAnim?.companionProp === 'car' ||
          ent.activeAnim?.companionProp === 'skateboard'
        ) {
          ent.wheelTimerMs += dt;
          if (ent.wheelTimerMs >= 95) {
            ent.wheelTimerMs = 0;
            ent.wheelFrame = (ent.wheelFrame + 1) % 4;
          }
        }

        if (
          ((ent.aiState === 'walk' || ent.aiState === 'custom_anim') &&
            ent.speech === null) ||
          ent.duoVisualPose === 'walkA' ||
          ent.duoVisualPose === 'walkB'
        ) {
          ent.stepTimerMs += dt;
          if (ent.stepTimerMs >= 165) {
            ent.stepTimerMs = 0;
            ent.stepPhase = (ent.stepPhase + 1) % 4;
          }
        }

        ent.breatheTimerMs += dt;
        const breathePeriod =
          ent.aiState === 'dizzy' || ent.aiState === 'custom_anim'
            ? 210
            : ent.aiState === 'music' || ent.duoVisualPose === 'music'
            ? 320
            : 580;
        if (ent.breatheTimerMs >= breathePeriod) {
          ent.breatheTimerMs = 0;
          ent.breathe = !ent.breathe;
        }

        // Custom catalog animation airborne / float physics
        const animSpec = ent.aiState === 'custom_anim' ? ent.activeAnim : null;
        if (animSpec) {
          ent.animAgeMs += dt;
          if (animSpec.motion === 'float_wave' || animSpec.motion === 'hover_bob') {
            const bobAmp = animSpec.motion === 'hover_bob' ? 9 : 6;
            const bobBase = animSpec.motion === 'hover_bob' ? -12 : -18;
            ent.airY = bobBase + Math.sin(now / 260 + ent.x * 0.02) * bobAmp;
            ent.airVy = 0;
          } else if (
            (animSpec.motion === 'bounce_hop' ||
              animSpec.motion === 'spin_hop' ||
              animSpec.motion === 'pogo_bounce' ||
              animSpec.motion === 'moon_bounce' ||
              animSpec.motion === 'tiptoe_hop') &&
            ent.airY === 0 &&
            ent.airVy === 0 &&
            Math.random() <
              (animSpec.motion === 'pogo_bounce' || animSpec.motion === 'tiptoe_hop'
                ? 0.14
                : animSpec.motion === 'moon_bounce'
                ? 0.09
                : 0.045) &&
            ent.speech === null
          ) {
            ent.airVy =
              animSpec.motion === 'pogo_bounce'
                ? -305
                : animSpec.motion === 'moon_bounce'
                ? -335
                : animSpec.motion === 'tiptoe_hop'
                ? -165
                : -245;
          }
          if (Math.random() < animSpec.particleRate * 0.55) {
            spawnParticles(
              ent.x + BUDDY_SIZE * 0.5,
              ent.y + ent.airY + BUDDY_SIZE * 0.5,
              1,
              animSpec.particleColors,
              65
            );
          }
        }

        // Air hop/knockback gravity
        if (
          (!animSpec ||
            (animSpec.motion !== 'float_wave' && animSpec.motion !== 'hover_bob')) &&
          (ent.airY < 0 || ent.airVy < 0)
        ) {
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
        if (ent.aiState === 'duo' && ent.duoEyePose) {
          ent.eyePose = ent.duoEyePose;
        } else if (ent.aiState === 'hurt' || (ent.aiState === 'duo' && duoHurt)) {
          ent.eyePose = ent.hurtTimerMs > 1600 || duoHurt ? 'hurt' : 'sad';
        } else if (
          ent.aiState === 'dizzy' ||
          (ent.aiState === 'dragged' && ent.shakeVisualScore >= 4.2) ||
          (ent.aiState === 'fall' && ent.dizzyTimerMs > 0)
        ) {
          ent.eyePose = 'dizzy';
        } else if (animSpec) {
          ent.eyePose = animSpec.eyePose;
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
        if (ent.aiState === 'duo') return;

        // Dizzy stagger recovery after being shaken!
        if (ent.aiState === 'dizzy') {
          ent.dizzyTimerMs -= dt;
          if (ent.speech === null) {
            const wobbleVx = Math.sin(now / 145 + ent.stepPhase) * 44;
            ent.x = Math.max(minX, Math.min(maxX, ent.x + wobbleVx * dtSec));
          }
          if (Math.random() < 0.14) {
            spawnParticles(
              ent.x + BUDDY_SIZE * 0.5,
              ent.y + 4,
              1,
              ['#FDE047', '#38BDF8', '#F472B6'],
              55
            );
          }
          if (ent.dizzyTimerMs <= 0) {
            ent.dizzyTimerMs = 0;
            ent.shakeVisualScore = 0;
            ent.aiState = 'idle';
            ent.stateTimerMs = 1300;
            setBuddySpeech(ent, 'Whew... head stopped spinning!', 'happy', 2000, 100);
          }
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

        // Falling downward under real gravity
        if (ent.aiState === 'fall') {
          ent.vy += GRAVITY_PX_S2 * dtSec;
          if (ent.umbrellaGlide) {
            ent.vy = Math.min(ent.vy, 118);
          }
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
            const wasUmbrella = ent.umbrellaGlide;
            ent.isSpawnDrop = false;
            ent.umbrellaGlide = false;

            if (ent.dizzyTimerMs > 0) {
              ent.aiState = 'dizzy';
              ent.mood = Math.max(25, ent.mood - 10);
              spawnParticles(
                ent.x + BUDDY_SIZE / 2,
                ent.y + 8,
                8,
                ['#FDE047', '#38BDF8', '#F472B6'],
                120
              );
              setBuddySpeech(
                ent,
                dizzyDeckRef.current!.next(),
                'normal',
                2600,
                110
              );
            } else if (
              !wasSpawn &&
              !wasUmbrella &&
              (fallDist >= HURT_FALL_DISTANCE || impactVy >= HURT_IMPACT_VY)
            ) {
              ent.aiState = 'hurt';
              ent.hurtTimerMs = fallDist >= 360 ? 5000 : 3800;
              ent.mood = Math.max(10, ent.mood - 26);
              spawnParticles(
                ent.x + BUDDY_SIZE / 2,
                ent.y + BUDDY_SIZE - 4,
                8,
                ['#FDA4AF', '#CBD5E1']
              );
              setBuddySpeech(
                ent,
                hurtDeckRef.current!.next(),
                'hurt',
                2800,
                120
              );
            } else if (wasSpawn) {
              if (impactVy > 180) {
                spawnParticles(ent.x + BUDDY_SIZE / 2, ent.y + BUDDY_SIZE - 4, 5);
              }
              if (buddyPrefsRef.current.animationsEnabled) {
                // Immediately launch a random unseen animation upon landing from refresh drop!
                startCustomCatalogAnimation(
                  ent,
                  vw,
                  vh,
                  ent.speech === null
                );
              } else {
                startActivity(ent, 'walk', vw, vh);
              }
            } else {
              if (impactVy > 200) {
                spawnParticles(ent.x + BUDDY_SIZE / 2, ent.y + BUDDY_SIZE - 4, 5);
              }
              ent.aiState = 'idle';
              ent.stateTimerMs = 900 + Math.random() * 800;
            }
          }
          return;
        }

        // Clamp within 2D bounds
        ent.x = Math.max(minX, Math.min(maxX, ent.x));
        ent.y = Math.max(minY, Math.min(maxY, ent.y));

        // Stand still in one place whenever speaking!
        const isSpeaking = ent.speech !== null;
        const isMovingCore =
          ent.aiState === 'walk' ||
          ent.aiState === 'car' ||
          ent.aiState === 'skateboard';

        if (!isSpeaking && animSpec && animSpec.motion !== 'still') {
          if (animSpec.motion === 'orbit') {
            const ang = ent.animAgeMs * 0.004;
            ent.x += Math.cos(ang) * animSpec.speed * 0.85 * dtSec;
            ent.y += Math.sin(ang) * animSpec.speed * 0.85 * dtSec;
            ent.facing = Math.cos(ang) >= 0 ? 'right' : 'left';
          } else if (animSpec.motion === 'figure8') {
            const ang = ent.animAgeMs * 0.0032;
            const dx = Math.cos(ang) * animSpec.speed * 1.1;
            const dy = Math.cos(ang * 2) * animSpec.speed * 0.7;
            ent.x += dx * dtSec;
            ent.y += dy * dtSec;
            ent.facing = dx >= 0 ? 'right' : 'left';
          } else if (animSpec.motion === 'zigzag') {
            const weave = Math.sin(ent.animAgeMs * 0.008) * 75;
            ent.x += ent.vx * dtSec;
            ent.y += (ent.vy + weave) * dtSec;
          } else if (animSpec.motion === 'moonwalk') {
            ent.x += ent.vx * 0.7 * dtSec;
            ent.y += ent.vy * 0.7 * dtSec;
            // Face opposite of velocity for classic moonwalk!
            if (Math.abs(ent.vx) > 4) {
              ent.facing = ent.vx >= 0 ? 'left' : 'right';
            }
          } else if (animSpec.motion === 'stealth_creep') {
            const stepMove = Math.sin(ent.animAgeMs * 0.006) > -0.2;
            if (stepMove) {
              ent.x += ent.vx * dtSec;
              ent.y += ent.vy * dtSec;
            }
          } else if (animSpec.motion === 'spiral_zoom') {
            const ang = ent.animAgeMs * 0.0065;
            const pulse = 0.65 + 0.55 * Math.sin(ent.animAgeMs * 0.003);
            const dx = Math.cos(ang) * animSpec.speed * pulse;
            const dy = Math.sin(ang) * animSpec.speed * pulse;
            ent.x += dx * dtSec;
            ent.y += dy * dtSec;
            ent.facing = dx >= 0 ? 'right' : 'left';
          } else if (animSpec.motion === 'skid_slide') {
            const burst = Math.abs(Math.cos(ent.animAgeMs * 0.0045));
            ent.x += ent.vx * (0.35 + burst * 1.15) * dtSec;
            ent.y += ent.vy * (0.35 + burst * 1.15) * dtSec;
          } else if (animSpec.motion === 'patrol_box') {
            const leg = Math.floor(ent.animAgeMs / 750) % 4;
            const spd = Math.max(40, animSpec.speed);
            if (leg === 0) {
              ent.x += spd * dtSec;
              ent.facing = 'right';
            } else if (leg === 1) {
              ent.y += spd * 0.75 * dtSec;
            } else if (leg === 2) {
              ent.x -= spd * dtSec;
              ent.facing = 'left';
            } else {
              ent.y -= spd * 0.75 * dtSec;
            }
          } else if (animSpec.motion === 'boomerang') {
            const osc = Math.sin(ent.animAgeMs * 0.0035);
            const dx = ent.vx * osc * 1.25;
            const dy = ent.vy * osc * 0.9;
            ent.x += dx * dtSec;
            ent.y += dy * dtSec;
            if (Math.abs(dx) > 4) ent.facing = dx >= 0 ? 'right' : 'left';
          } else if (animSpec.motion === 'hyper_zip' || animSpec.motion === 'rocket_dash') {
            const mult = animSpec.motion === 'rocket_dash' ? 1.55 : 1.38;
            ent.x += ent.vx * mult * dtSec;
            ent.y += ent.vy * mult * dtSec;
          } else if (animSpec.motion === 'waltz_circle') {
            const ang = ent.animAgeMs * 0.0046;
            const dx = Math.cos(ang) * Math.max(55, animSpec.speed * 0.9);
            const dy = Math.sin(ang) * Math.max(40, animSpec.speed * 0.6);
            ent.x += dx * dtSec;
            ent.y += dy * dtSec;
            ent.facing = dx >= 0 ? 'right' : 'left';
          } else if (animSpec.motion === 'cha_cha') {
            const beat = Math.floor(ent.animAgeMs / 280) % 4;
            const spd = Math.max(45, animSpec.speed);
            if (beat === 0 || beat === 1) {
              ent.x += spd * 0.95 * dtSec;
              ent.facing = 'right';
            } else {
              ent.x -= spd * 0.95 * dtSec;
              ent.facing = 'left';
            }
          } else {
            ent.x += ent.vx * dtSec;
            ent.y += ent.vy * dtSec;
          }

          if (ent.x <= minX) {
            ent.x = minX;
            ent.vx = Math.abs(ent.vx);
            if (animSpec.motion !== 'moonwalk') ent.facing = 'right';
          } else if (ent.x >= maxX) {
            ent.x = maxX;
            ent.vx = -Math.abs(ent.vx);
            if (animSpec.motion !== 'moonwalk') ent.facing = 'left';
          }
          if (ent.y <= minY) {
            ent.y = minY;
            ent.vy = Math.abs(ent.vy);
          } else if (ent.y >= maxY) {
            ent.y = maxY;
            ent.vy = -Math.abs(ent.vy);
          }

          if (
            (animSpec.motion === 'pace' ||
              animSpec.motion === 'roam_fast' ||
              animSpec.motion === 'dash') &&
            Math.hypot(ent.targetX - ent.x, ent.targetY - ent.y) <= 22
          ) {
            const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
            ent.targetX = next.targetX;
            ent.targetY = next.targetY;
            steerEntity2D(ent, Math.max(45, animSpec.speed));
          }
        } else if (!isSpeaking && isMovingCore) {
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
                setBuddySpeech(ent, 'Yay! Found you~ ♥', 'happy', 2100, 140);
                return;
              }
            } else if (
              Math.hypot(ent.targetX - ent.x, ent.targetY - ent.y) <= 18
            ) {
              if (Math.random() < 0.45) {
                const next = pick2DRoamTarget(vw, vh, ent.x, ent.y);
                ent.targetX = next.targetX;
                ent.targetY = next.targetY;
                steerEntity2D(ent, 58 + Math.random() * 26);
              } else {
                ent.stateTimerMs = 0;
              }
            }
          } else {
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
          buddyPrefsRef.current.conversationsEnabled &&
          ent.speech === null &&
          ent.speechCooldownMs <= 0 &&
          ent.aiState !== 'nap' &&
          ent.aiState !== 'car' &&
          ent.aiState !== 'skateboard' &&
          Math.random() < 0.0085
        ) {
          if (ent.hunger < 38) {
            setBuddySpeech(
              ent,
              hungryDeckRef.current!.next(),
              'hungry',
              2300,
              180
            );
          } else {
            setBuddySpeech(
              ent,
              soloDeckRef.current!.next(),
              'normal',
              2300,
              190
            );
          }
        }

        // Don't switch away from current activity while mid-sentence
        if (isSpeaking) return;

        ent.stateTimerMs -= dt;
        if (ent.stateTimerMs <= 0) {
          ent.airY = 0;
          ent.airVy = 0;
          ent.activeAnim = null;

          if (!buddyPrefsRef.current.animationsEnabled) {
            if (Math.random() < 0.88) {
              startActivity(ent, 'walk', vw, vh);
            } else {
              startActivity(ent, 'idle', vw, vh);
            }
            return;
          }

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

          // Autonomous variety: frequently pick from the 1,440-animation catalog!
          const r = Math.random();
          if (ent.aiState === 'walk' || ent.aiState === 'idle') {
            if (r < 0.62) {
              startCustomCatalogAnimation(ent, vw, vh, Math.random() < 0.72);
            } else if (r < 0.72) {
              startActivity(ent, 'car', vw, vh);
            } else if (r < 0.8) {
              startActivity(ent, 'skateboard', vw, vh);
            } else if (r < 0.9) {
              startActivity(ent, 'sit', vw, vh);
            } else {
              ent.aiState = 'hop';
              ent.airVy = -280;
            }
          } else {
            if (r < 0.45) {
              startCustomCatalogAnimation(ent, vw, vh, Math.random() < 0.7);
            } else {
              startActivity(ent, 'walk', vw, vh);
            }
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

  // Global pointer & touch listeners for desktop + mobile dragging + SHAKE-TO-DIZZY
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

      if (Math.abs(instVx) > 250) {
        const signX = instVx >= 0 ? 1 : -1;
        if (drag.lastShakeSignX !== 0 && signX !== drag.lastShakeSignX) {
          drag.shakeScore += 1.3;
          drag.shakeDecayMs = 460;
        }
        drag.lastShakeSignX = signX;
      }
      if (Math.abs(instVy) > 250) {
        const signY = instVy >= 0 ? 1 : -1;
        if (drag.lastShakeSignY !== 0 && signY !== drag.lastShakeSignY) {
          drag.shakeScore += 1.15;
          drag.shakeDecayMs = 460;
        }
        drag.lastShakeSignY = signY;
      }

      ent.shakeVisualScore = drag.shakeScore;
      if (drag.shakeScore >= 4.2 && drag.sparkThrottleMs <= 0) {
        drag.sparkThrottleMs = 150;
        spawnParticles(
          nextX + BUDDY_SIZE * 0.5,
          nextY + 8,
          2,
          ['#FDE047', '#38BDF8', '#F472B6'],
          95
        );
      }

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
        const wasShaken = drag.shakeScore >= 5.0;
        ent.shakeVisualScore = 0;

        if (!drag.moved) {
          if (ent.hurtTimerMs > 0) {
            ent.hurtTimerMs = 0;
            ent.mood = Math.min(100, ent.mood + 30);
            setBuddySpeech(
              ent,
              comfortDeckRef.current!.next(),
              'happy',
              2200,
              100
            );
          } else if (ent.dizzyTimerMs > 0) {
            setBuddySpeech(
              ent,
              'Hehe still spinning~ @_@ ♥',
              'happy',
              2000,
              100
            );
          }
          ent.aiState = 'hop';
          ent.activeAnim = null;
          ent.airVy = -270;
          ent.vx = 0;
          ent.vy = 0;
          ent.heartTimerMs = 1400;
          setHoveredId(drag.id);
        } else {
          ent.vx = Math.max(-380, Math.min(380, drag.vx * 0.42));
          ent.vy = Math.max(-420, Math.min(280, drag.vy * 0.42));
          ent.fallPeakY = ent.y;
          ent.isSpawnDrop = false;
          ent.activeAnim = null;
          ent.umbrellaGlide =
            !wasShaken && ent.y < maxY - 190 && Math.random() < 0.22;
          ent.dizzyTimerMs = wasShaken
            ? Math.min(6200, 3800 + Math.round(drag.shakeScore * 200))
            : 0;

          if (ent.y < maxY - 8 || ent.vy < -40) {
            ent.aiState = 'fall';
            if (ent.umbrellaGlide) {
              setBuddySpeech(ent, 'Umbrella parachute!! ☂', 'happy', 2000, 80);
            }
          } else if (wasShaken) {
            ent.y = maxY;
            ent.vx = 0;
            ent.vy = 0;
            ent.aiState = 'dizzy';
            spawnParticles(
              ent.x + BUDDY_SIZE / 2,
              ent.y + 8,
              8,
              ['#FDE047', '#38BDF8', '#F472B6'],
              120
            );
            setBuddySpeech(
              ent,
              dizzyDeckRef.current!.next(),
              'normal',
              2600,
              100
            );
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
  const activeDuo = duoRef.current;

  return (
    <div
      aria-hidden="false"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {/* Pixel Dust, Sparks & Magic Particles */}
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

      {/* Shared Duo Props (Campfire / Boombox / Gift / Tea / Snowman / Chest) */}
      {activeDuo && activeDuo.phase !== 'setup' && activeDuo.sharedProp && (
        <div
          style={{
            transform: `translate3d(${Math.round(
              activeDuo.sharedPropX + BUDDY_SIZE * 0.5
            )}px, ${Math.round(
              activeDuo.sharedPropY + BUDDY_SIZE - 42
            )}px, 0) translateX(-50%)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-30"
        >
          {activeDuo.sharedProp === 'campfire' && (
            <PixelCampfireProp
              frame={entitiesRef.current.get(activeDuo.aId)?.effectPhase ?? 0}
              size={44}
            />
          )}
          {activeDuo.sharedProp === 'boombox' && (
            <PixelBoomboxProp
              frame={entitiesRef.current.get(activeDuo.aId)?.effectPhase ?? 0}
              size={46}
            />
          )}
          {activeDuo.sharedProp === 'gift_closed' && (
            <PixelGiftBoxProp size={30} />
          )}
          {activeDuo.sharedProp === 'tea_table' && <PixelTeaTableProp size={42} />}
          {activeDuo.sharedProp === 'snowman' && <PixelSnowmanProp size={38} />}
          {activeDuo.sharedProp === 'chest_closed' && (
            <PixelTreasureChestProp open={false} size={40} />
          )}
          {activeDuo.sharedProp === 'chest_open' && (
            <PixelTreasureChestProp open={true} size={40} />
          )}
        </div>
      )}

      {activeDuo && activeDuo.duoFlashMs > 0 && (
        <div
          style={{
            transform: `translate3d(${Math.round(
              activeDuo.sharedPropX + BUDDY_SIZE * 0.5 - 32
            )}px, ${Math.round(activeDuo.laneY - 8)}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-50 h-16 w-16 animate-ping rounded-full bg-white/80"
        />
      )}

      {buddies.map((buddy) => {
        const ent = entitiesRef.current.get(buddy.id);
        if (!ent) return null;

        const animSpec = ent.aiState === 'custom_anim' ? ent.activeAnim : null;

        let pose: BuddyMotionPose = 'stand';
        let hat: BuddyHatKind = 'none';
        let heldItem: BuddyHeldItem = 'none';
        let companionProp = animSpec ? animSpec.companionProp : 'none';

        if (ent.aiState === 'duo') {
          pose = ent.duoVisualPose ?? 'stand';
          hat = ent.duoHat;
          heldItem = ent.duoHeldItem;
        } else if (
          ent.speech !== null &&
          (ent.aiState === 'walk' ||
            (animSpec && animSpec.motion !== 'still'))
        ) {
          pose = animSpec?.pose === 'box' ? 'box' : 'stand';
          if (animSpec) {
            hat = animSpec.hat;
            heldItem = animSpec.heldItem;
          }
        } else if (ent.aiState === 'hop') pose = 'hop';
        else if (ent.aiState === 'fall' || ent.aiState === 'dragged') {
          pose = ent.umbrellaGlide
            ? 'umbrella'
            : ent.shakeVisualScore >= 4.2
            ? 'dizzy'
            : 'fall';
        } else if (ent.aiState === 'dizzy') pose = 'dizzy';
        else if (ent.aiState === 'hurt') pose = 'hurt';
        else if (ent.aiState === 'nap') pose = 'sleep';
        else if (ent.aiState === 'eat') {
          pose = 'eat';
          companionProp = 'food';
        } else if (ent.aiState === 'car') {
          pose = 'car';
          companionProp = 'car';
        } else if (ent.aiState === 'skateboard') {
          pose = 'skateboard';
          companionProp = 'skateboard';
        } else if (ent.aiState === 'music') pose = 'music';
        else if (ent.aiState === 'phone') pose = 'phone';
        else if (ent.aiState === 'coffee') pose = 'coffee';
        else if (ent.aiState === 'sit') pose = 'sit';
        else if (animSpec) {
          pose =
            animSpec.poseAlt && ent.effectPhase % 2 === 1
              ? animSpec.poseAlt
              : animSpec.pose;
          hat = animSpec.hat;
          heldItem = animSpec.heldItem;
        } else if (ent.aiState === 'walk') {
          pose =
            ent.stepPhase === 0
              ? 'walkA'
              : ent.stepPhase === 2
              ? 'walkB'
              : 'stand';
        }

        const isCarRender = pose === 'car' || companionProp === 'car';
        const isSkateRender = pose === 'skateboard' || companionProp === 'skateboard';
        const isSurfRender = pose === 'surf' || companionProp === 'surfboard';
        const isEatRender = pose === 'eat' || companionProp === 'food';
        const isMusicRender =
          pose === 'music' || pose === 'danceA' || pose === 'danceB';
        const isHurtRender = pose === 'hurt' || ent.eyePose === 'hurt';
        const isDizzyRender = pose === 'dizzy' || ent.eyePose === 'dizzy';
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
        const dizzyWobbleX =
          isDizzyRender && ent.aiState !== 'dragged'
            ? ent.effectPhase % 2 === 0
              ? -2
              : 2
            : 0;
        const vibeJitterX =
          animSpec?.motion === 'vibrating'
            ? ent.effectPhase % 2 === 0
              ? -1
              : 1
            : 0;

        let innerRotateDeg = 0;
        let innerScaleX = 1;
        let innerScaleY = 1;
        if (animSpec) {
          if (animSpec.rotate === 'sway') {
            innerRotateDeg = ent.breathe ? 4 : -4;
          } else if (animSpec.rotate === 'wobble') {
            innerRotateDeg = ent.effectPhase % 2 === 0 ? -8 : 8;
          } else if (animSpec.rotate === 'tilt_forward') {
            innerRotateDeg = ent.facing === 'right' ? 9 : -9;
          } else if (animSpec.rotate === 'flip_spin') {
            innerRotateDeg = (ent.effectPhase * 45) % 360;
          } else if (animSpec.rotate === 'headbang') {
            innerRotateDeg = ent.effectPhase % 2 === 0 ? 12 : -5;
            innerScaleY = ent.effectPhase % 2 === 0 ? 0.93 : 1.04;
          } else if (animSpec.rotate === 'barrel_roll') {
            innerRotateDeg = (ent.effectPhase * 90) % 360;
            innerScaleX = 0.94;
          } else if (animSpec.rotate === 'squish_bounce') {
            innerScaleX = ent.effectPhase % 2 === 0 ? 1.12 : 0.92;
            innerScaleY = ent.effectPhase % 2 === 0 ? 0.88 : 1.1;
          } else if (animSpec.rotate === 'pendulum') {
            innerRotateDeg = ent.effectPhase % 2 === 0 ? -14 : 14;
          } else if (animSpec.rotate === 'spin_step') {
            innerRotateDeg = (ent.effectPhase * 60) % 360;
            innerScaleY = ent.effectPhase % 2 === 0 ? 0.95 : 1.05;
          } else if (animSpec.rotate === 'lean_back') {
            innerRotateDeg = ent.facing === 'right' ? -11 : 11;
          } else if (animSpec.rotate === 'jelly_shake') {
            innerRotateDeg = ent.effectPhase % 2 === 0 ? -6 : 6;
            innerScaleX = ent.effectPhase % 2 === 0 ? 1.09 : 0.93;
            innerScaleY = ent.effectPhase % 2 === 0 ? 0.92 : 1.08;
          } else if (animSpec.rotate === 'heartbeat_pop') {
            const beat = ent.effectPhase % 3 === 0 ? 1.14 : 1.0;
            innerScaleX = beat;
            innerScaleY = beat;
          }
        }

        // Clamp speech bubble horizontally so it never clips off edges
        const centerX = ent.x + BUDDY_SIZE / 2;
        let speechShiftX = 0;
        if (centerX < 150) speechShiftX = 150 - centerX;
        else if (centerX > vw - 150) speechShiftX = vw - 150 - centerX;

        const orbitOffset = ent.effectPhase % 2 === 0 ? -7 : 7;

        return (
          <div
            key={buddy.id}
            onMouseEnter={() => setHoveredId(buddy.id)}
            onMouseLeave={() =>
              setHoveredId((cur) => (cur === buddy.id ? null : cur))
            }
            style={{
              transform: `translate3d(${Math.round(
                ent.x + hurtShiverX + dizzyWobbleX + vibeJitterX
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

            {/* Orbiting Dizzy Pixel Stars when Shaken! */}
            {isDizzyRender && !ent.speech && (
              <div
                style={{ transform: `translateX(${orbitOffset}px)` }}
                className="pointer-events-none absolute -top-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 font-mono text-[11px] font-black drop-shadow-[1px_1px_0_#11131C] transition-transform"
              >
                <span className="text-[#FDE047]">★</span>
                <span className="text-[#38BDF8]">@</span>
                <span className="text-[#F472B6]">✦</span>
              </div>
            )}

            {/* Floating Custom Animation Badge */}
            {animSpec?.floatingSymbol && !ent.speech && !isDizzyRender && (
              <div
                style={{
                  transform: `translateY(${
                    ent.effectPhase % 2 === 0 ? -1 : -5
                  }px)`,
                }}
                className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-xs font-black drop-shadow-[1px_1px_0_#11131C] transition-transform"
              >
                {animSpec.floatingSymbol}
              </div>
            )}

            {/* Dizzy Pixel Stars when Hurt */}
            {isHurtRender && !isDizzyRender && !ent.speech && (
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
            {isMusicRender && !ent.speech && !animSpec?.floatingSymbol && (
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

            {/* Solo Camera Flash Pulse */}
            {ent.cameraFlashMs > 0 && (
              <div className="pointer-events-none absolute top-4 -right-4 h-10 w-10 animate-ping rounded-full bg-white/85" />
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
                className={`absolute left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-1 rounded-xl border-2 border-[#11131C] bg-white/95 px-2 py-1 shadow-[2px_2px_0px_#11131C] dark:border-[#353D5E] dark:bg-[#1A1F33] ${
                  ent.speech ? '-bottom-14' : '-top-14'
                }`}
              >
                <div className="flex items-center gap-0.5">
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
                          comfortDeckRef.current!.next(),
                          'happy',
                          2200,
                          100
                        );
                      } else if (ent.aiState === 'dizzy') {
                        ent.dizzyTimerMs = 0;
                        setBuddySpeech(
                          ent,
                          'Thanks! Head feels better ♥',
                          'happy',
                          2100,
                          100
                        );
                      }
                      ent.aiState = 'hop';
                      ent.activeAnim = null;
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
                      if (!buddyPrefsRef.current.animationsEnabled) {
                        const next = setScreenBuddyPrefs({ animationsEnabled: true });
                        buddyPrefsRef.current = next;
                        setBuddyPrefsState(next);
                      }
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
                      if (!buddyPrefsRef.current.animationsEnabled) {
                        const next = setScreenBuddyPrefs({ animationsEnabled: true });
                        buddyPrefsRef.current = next;
                        setBuddyPrefsState(next);
                      }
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
                  <button
                    type="button"
                    title="Next animation (240,000+ animations!)"
                    aria-label={`Play random animation for ${buddy.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!buddyPrefsRef.current.animationsEnabled) {
                        const next = setScreenBuddyPrefs({ animationsEnabled: true });
                        buddyPrefsRef.current = next;
                        setBuddyPrefsState(next);
                      }
                      duoRef.current = null;
                      ent.dizzyTimerMs = 0;
                      ent.hurtTimerMs = 0;
                      startCustomCatalogAnimation(
                        ent,
                        window.innerWidth,
                        window.innerHeight,
                        true
                      );
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded-md text-[#059669] hover:bg-[#D1FAE5]"
                  >
                    <Wand2 className="h-3 w-3" />
                  </button>
                  {buddies.length === 2 && (
                    <button
                      type="button"
                      title="Play together!"
                      aria-label="Play together with both buddies"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!buddyPrefsRef.current.animationsEnabled) {
                          const next = setScreenBuddyPrefs({ animationsEnabled: true });
                          buddyPrefsRef.current = next;
                          setBuddyPrefsState(next);
                        }
                        triggerDuoScene(
                          undefined,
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
                      ent.activeAnim = null;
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

                {/* Mode Toggles Row: Walk-Only (Animations Off) & Silent (Conversations Off) */}
                <div className="flex w-full items-center justify-center gap-1 border-t border-[#11131C]/10 pt-1 dark:border-white/10">
                  <button
                    type="button"
                    title={
                      buddyPrefs.animationsEnabled
                        ? 'Turn animations off (Walk only)'
                        : 'Turn animations back on'
                    }
                    aria-label={
                      buddyPrefs.animationsEnabled
                        ? 'Turn animations off (Walk only)'
                        : 'Turn animations back on'
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAnimationsMode();
                    }}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-extrabold transition-colors ${
                      !buddyPrefs.animationsEnabled
                        ? 'bg-[#4B55F6] text-white'
                        : 'bg-[#EEF1FF] text-[#2A304A] hover:bg-[#DFE5FF] dark:bg-[#252B44] dark:text-[#CBD3F2] dark:hover:bg-[#313858]'
                    }`}
                  >
                    <Footprints className="h-2.5 w-2.5 shrink-0" />
                    <span>
                      {buddyPrefs.animationsEnabled ? 'Anims: ON' : 'Walk Only'}
                    </span>
                  </button>
                  <button
                    type="button"
                    title={
                      buddyPrefs.conversationsEnabled
                        ? 'Turn conversations off'
                        : 'Turn conversations back on'
                    }
                    aria-label={
                      buddyPrefs.conversationsEnabled
                        ? 'Turn conversations off'
                        : 'Turn conversations back on'
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleConversationsMode();
                    }}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-extrabold transition-colors ${
                      !buddyPrefs.conversationsEnabled
                        ? 'bg-[#F43F5E] text-white'
                        : 'bg-[#EEF1FF] text-[#2A304A] hover:bg-[#DFE5FF] dark:bg-[#252B44] dark:text-[#CBD3F2] dark:hover:bg-[#313858]'
                    }`}
                  >
                    {buddyPrefs.conversationsEnabled ? (
                      <MessageSquare className="h-2.5 w-2.5 shrink-0" />
                    ) : (
                      <MessageSquareOff className="h-2.5 w-2.5 shrink-0" />
                    )}
                    <span>
                      {buddyPrefs.conversationsEnabled ? 'Talk: ON' : 'Talk: OFF'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Draggable & Clickable Pixel Buddy + Props (Desktop + Mobile Touch) */}
            <div
              role="button"
              tabIndex={0}
              aria-label={`${buddy.name} screen buddy — drag or shake`}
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
                ent.activeAnim = null;
                ent.duoVisualPose = null;
                ent.duoEyePose = null;
                ent.duoHat = 'none';
                ent.duoHeldItem = 'none';
                ent.vx = 0;
                ent.vy = 0;
                ent.airY = 0;
                ent.airVy = 0;
                ent.reuniteTargetId = null;
                ent.umbrellaGlide = false;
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
                  shakeScore: 0,
                  lastShakeSignX: 0,
                  lastShakeSignY: 0,
                  shakeDecayMs: 0,
                  sparkThrottleMs: 0,
                };
              }}
              onTouchStart={(e) => {
                if (dragRef.current || e.touches.length === 0) return;
                const t = e.touches[0];
                ent.aiState = 'dragged';
                ent.activeAnim = null;
                ent.duoVisualPose = null;
                ent.duoEyePose = null;
                ent.duoHat = 'none';
                ent.duoHeldItem = 'none';
                ent.vx = 0;
                ent.vy = 0;
                ent.airY = 0;
                ent.airVy = 0;
                ent.reuniteTargetId = null;
                ent.umbrellaGlide = false;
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
                  shakeScore: 0,
                  lastShakeSignX: 0,
                  lastShakeSignY: 0,
                  shakeDecayMs: 0,
                  sparkThrottleMs: 0,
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
                style={
                  innerRotateDeg !== 0 || innerScaleX !== 1 || innerScaleY !== 1
                    ? {
                        transform: `rotate(${innerRotateDeg}deg) scale(${innerScaleX}, ${innerScaleY})`,
                      }
                    : undefined
                }
                className={`transition-transform duration-150 ${
                  isCarRender
                    ? '-translate-y-2'
                    : isSkateRender || isSurfRender
                    ? '-translate-y-2.5'
                    : ''
                }`}
              >
                <PixelBuddySprite
                  buddy={buddy}
                  pose={pose}
                  eyePose={ent.eyePose}
                  hat={hat}
                  heldItem={heldItem}
                  breathe={ent.breathe}
                  facing={ent.facing}
                  size={BUDDY_SIZE}
                  hideShadow={
                    isCarRender ||
                    isSkateRender ||
                    isSurfRender ||
                    pose === 'jetpack' ||
                    pose === 'balloon' ||
                    pose === 'astro' ||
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

              {isSurfRender && (
                <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2">
                  <PixelSurfboardProp
                    accentColor={buddy.accentColor}
                    size={64}
                  />
                </div>
              )}

              {(pose === 'umbrella' || companionProp === 'umbrella') && (
                <div
                  className={`pointer-events-none absolute -top-6 ${
                    ent.facing === 'right' ? '-right-2' : '-left-2'
                  }`}
                >
                  <PixelUmbrellaProp accentColor={buddy.accentColor} size={52} />
                </div>
              )}

              {(pose === 'balloon' || companionProp === 'balloon') && (
                <div
                  className={`pointer-events-none absolute -top-8 ${
                    ent.facing === 'right' ? '-right-2' : '-left-2'
                  }`}
                >
                  <PixelBalloonProp
                    accentColor={buddy.accentColor}
                    frame={ent.effectPhase}
                    size={32}
                  />
                </div>
              )}

              {(pose === 'paint' || companionProp === 'easel') && (
                <div
                  className={`pointer-events-none absolute bottom-0 ${
                    ent.facing === 'right' ? '-right-6' : '-left-6'
                  }`}
                >
                  <PixelEaselProp accentColor={buddy.accentColor} size={38} />
                </div>
              )}

              {(pose === 'butterfly' || companionProp === 'butterfly') && (
                <div
                  style={{
                    transform: `translateY(${
                      ent.effectPhase % 2 === 0 ? -4 : 2
                    }px)`,
                  }}
                  className={`pointer-events-none absolute -top-3 transition-transform ${
                    ent.facing === 'right' ? '-right-4' : '-left-4'
                  }`}
                >
                  <PixelButterflyProp frame={ent.effectPhase} size={24} />
                </div>
              )}

              {companionProp === 'campfire' && (
                <div
                  className={`pointer-events-none absolute bottom-0 ${
                    ent.facing === 'right' ? '-right-7' : '-left-7'
                  }`}
                >
                  <PixelCampfireProp frame={ent.effectPhase} size={34} />
                </div>
              )}

              {companionProp === 'boombox' && (
                <div
                  className={`pointer-events-none absolute bottom-0 ${
                    ent.facing === 'right' ? '-right-7' : '-left-7'
                  }`}
                >
                  <PixelBoomboxProp frame={ent.effectPhase} size={36} />
                </div>
              )}

              {companionProp === 'gift' && (
                <div
                  className={`pointer-events-none absolute bottom-1 ${
                    ent.facing === 'right' ? '-right-4' : '-left-4'
                  }`}
                >
                  <PixelGiftBoxProp size={26} />
                </div>
              )}

              {companionProp === 'snowman' && (
                <div
                  className={`pointer-events-none absolute bottom-0 ${
                    ent.facing === 'right' ? '-right-6' : '-left-6'
                  }`}
                >
                  <PixelSnowmanProp size={32} />
                </div>
              )}

              {companionProp === 'chest' && (
                <div
                  className={`pointer-events-none absolute bottom-0 ${
                    ent.facing === 'right' ? '-right-6' : '-left-6'
                  }`}
                >
                  <PixelTreasureChestProp open={true} size={32} />
                </div>
              )}

              {companionProp === 'tea_table' && (
                <div
                  className={`pointer-events-none absolute bottom-0 ${
                    ent.facing === 'right' ? '-right-7' : '-left-7'
                  }`}
                >
                  <PixelTeaTableProp size={34} />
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
