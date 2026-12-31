import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DEFAULT_SERVER_WORLD_DESIGN,
  ServerWorldDesign,
  WORLD_FLOOR_PRESETS,
  WorldAvatarProjection,
  WorldCharacterPreset,
  WorldDrinkEffect,
  WorldLightingMood,
  WorldRemotePeerState,
  WorldScreenQuad,
  WorldAuraId,
  WorldCameraMode,
  WorldGraphicsQuality,
  WorldPetId,
  WorldWeather,
  WorldZoneId,
  getWorldCharacter,
} from './serverWorldRoom';
import type { SpatialListenerPose } from './spatialSpeaker';
import {
  createAuraGroup,
  createLedDanceFloor,
  createPartyFxSystem,
  createPetMesh,
  createWeatherSystem,
} from './villaExpansionFx';

export interface ServerWorldSelfState {
  uid: string;
  displayName: string;
  x: number;
  y?: number;
  z: number;
  rotY: number;
  jumpY?: number;
  isSitting: boolean;
  isMoving: boolean;
  isSpeaking: boolean;
  isDancing?: boolean;
  isSipping?: boolean;
  isWaving?: boolean;
  isCheers?: boolean;
  heldDrinkEmoji?: string;
  heldDrinkColor?: string;
  drinkEffect?: WorldDrinkEffect;
  petId?: WorldPetId;
  auraId?: WorldAuraId;
  isSwimming?: boolean;
  isTyping?: boolean;
  bubbleText?: string;
  reactionEmoji?: string;
}

export interface ServerWorldController {
  updateDesign: (design: ServerWorldDesign) => void;
  setSelfSpeaking: (speaking: boolean) => void;
  setSelfBubble: (text: string | undefined) => void;
  setSelfReaction: (emoji: string | undefined) => void;
  setSelfCharacter: (characterId: string) => void;
  setSelfDrink: (drink: { emoji: string; color: string; effect: WorldDrinkEffect } | null) => void;
  setNpcBubble: (text: string | undefined) => void;
  setSpeakerLevel: (energy: number, isPlaying: boolean) => void;
  setSelfPet: (petId: WorldPetId) => void;
  setSelfAura: (auraId: WorldAuraId) => void;
  setWeather: (weather: WorldWeather) => void;
  setCameraMode: (mode: WorldCameraMode) => void;
  setQuality: (q: WorldGraphicsQuality) => void;
  triggerConfetti: (x?: number, z?: number) => void;
  triggerFireworks: () => void;
  triggerLanterns: () => void;
  teleportTo: (x: number, z: number) => void;
  capturePhotoDataUrl: () => string;
  setFreeLookEnabled: (enabled: boolean) => void;
  setEmbedScreenActive: (active: boolean) => void;
  toggleSit: () => boolean;
  triggerJump: () => void;
  triggerWave: () => void;
  triggerSip: () => void;
  triggerCheers: () => void;
  triggerDance: () => void;
  attachVideoElement: (video: HTMLVideoElement | null, movieTitle?: string) => void;
  attachCanvasSource: (canvas: HTMLCanvasElement | null, movieTitle?: string) => void;
  markCanvasSourceUpdated: () => void;
  syncRemotePeers: (peers: WorldRemotePeerState[]) => void;
  focusCameraPreset: (preset: 'follow' | 'cinema' | 'yard' | 'overview') => void;
  goToZone: (zone: WorldZoneId) => void;
  setInputEnabled: (enabled: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

export interface ServerWorldCallbacks {
  onProjections: (items: WorldAvatarProjection[]) => void;
  onNearSeatChange: (canSit: boolean, isSitting: boolean) => void;
  onSelfMove?: (state: ServerWorldSelfState) => void;
  onListenerMove?: (pose: SpatialListenerPose) => void;
  onFps?: (fps: number) => void;
  onHoverHint?: (hint: string | null) => void;
  onOpenCinema?: () => void;
  onOpenSpeaker?: () => void;
  onOpenBar?: () => void;
  onOpenLocker?: () => void;
  onSfx?: (kind: 'boing' | 'splash') => void;
  onCycleMood?: (next: WorldLightingMood) => void;
  onInteractNotice?: (text: string, emoji?: string) => void;
  onScreenQuad?: (quad: WorldScreenQuad) => void;
}

interface SeatSpot {
  x: number;
  z: number;
  rotY: number;
  y: number; // Absolute world Y of the cushion/bench top surface
  floorY: number; // Floor Y underneath this seat (0 ground, MEZZ_Y balcony)
  kind: 'sofa' | 'armchair' | 'stool' | 'yard' | 'lounger';
  label: string;
}

interface InteractableEntry {
  object: THREE.Object3D;
  label: string;
  action: () => void;
}

interface AvatarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  hairGroup: THREE.Group;
  accessoryGroup: THREE.Group;
  drinkGroup: THREE.Group;
  drinkLiquidMat: THREE.MeshStandardMaterial;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  speakingRing: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  outfitMat: THREE.MeshStandardMaterial;
  shortsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  characterId: string;
  heldDrinkEmoji?: string;
  heldDrinkColor?: string;
  drinkEffect: WorldDrinkEffect;
  drinkEffectTimer: number;
  blinkTimer: number;
  walkPhase: number;
  sitBlend: number;
  jumpY: number;
  jumpVel: number;
  waveTimer: number;
  sipTimer: number;
  cheersTimer: number;
  danceTimer: number;
  isDancing: boolean;
  isSipping: boolean;
  isWaving: boolean;
  isCheers: boolean;
  isSwimming: boolean;
  isRemote: boolean;
  remoteJumpY: number;
  targetX: number;
  targetZ: number;
  targetY: number;
  targetRotY: number;
  isSitting: boolean;
  isMoving: boolean;
  isSpeaking: boolean;
  displayName: string;
  bubbleText?: string;
  reactionEmoji?: string;
}

// Grand 2-Story Luxury Villa Estate Dimensions
const HALL_W = 36;
const HALL_D = 28;
const HALL_H = 9.0;
const HALL_HALF_W = HALL_W / 2; // 18
const HALL_HALF_D = HALL_D / 2; // 14

// Second-floor VIP Mezzanine Balcony overlooking the giant IMAX screen
const MEZZ_Y = 3.8;
const MEZZ_MIN_X = -11.8;
const MEZZ_MAX_X = 15.2;
const MEZZ_MIN_Z = 7.6;
const MEZZ_MAX_Z = 13.6;

// Grand Staircase connecting ground floor -> East end of Mezzanine balcony
const STAIR_MIN_X = 12.0;
const STAIR_MAX_X = 15.2;
const STAIR_START_Z = -0.8; // y = 0
const STAIR_END_Z = 7.6; // y = MEZZ_Y

// Resort Backyard Estate (+Z)
const YARD_W = 46;
const YARD_HALF_W = YARD_W / 2; // 23
const YARD_MIN_Z = HALL_HALF_D; // 14.0
const YARD_MAX_Z = 44.0;
const DOOR_HALF_W = 5.4; // 10.8m wide open double sliding glass doorway!

// Resort Swimming Pool footprint
const POOL_CENTER_X = -9.6;
const POOL_CENTER_Z = 28.0;
const POOL_W = 12.2;
const POOL_D = 8.6;

// Firepit Lounge footprint
const FIRE_X = 8.8;
const FIRE_Z = 29.0;

const SEATS: SeatSpot[] = [
  // Front U-shaped Cinema Sectional facing North screen (-Z); cushion top y = 0.46
  { x: -1.8, z: -3.2, rotY: Math.PI, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Front Sofa' },
  { x: 0, z: -3.2, rotY: Math.PI, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Front Sofa' },
  { x: 1.8, z: -3.2, rotY: Math.PI, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Front Sofa' },
  { x: -3.2, z: -4.85, rotY: Math.PI * 0.68, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Lounge Wing' },
  { x: 3.2, z: -4.85, rotY: -Math.PI * 0.68, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Lounge Wing' },
  // Second Rear Plush Cinema Sofa row facing screen
  { x: -2.0, z: 1.6, rotY: Math.PI, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Cinema Sofa' },
  { x: 0, z: 1.6, rotY: Math.PI, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Cinema Sofa' },
  { x: 2.0, z: 1.6, rotY: Math.PI, y: 0.46, floorY: 0, kind: 'sofa', label: 'Sit on Cinema Sofa' },
  // Cozy Armchairs (Cinema flank + Fireplace Reading Lounge)
  { x: -6.8, z: -1.6, rotY: Math.PI * 0.72, y: 0.46, floorY: 0, kind: 'armchair', label: 'Sit in Armchair' },
  { x: 6.8, z: -1.6, rotY: -Math.PI * 0.72, y: 0.46, floorY: 0, kind: 'armchair', label: 'Sit in Armchair' },
  { x: -13.6, z: -2.4, rotY: -Math.PI * 0.42, y: 0.46, floorY: 0, kind: 'armchair', label: 'Sit by Fireplace' },
  { x: -13.6, z: -5.2, rotY: -Math.PI * 0.58, y: 0.46, floorY: 0, kind: 'armchair', label: 'Sit by Fireplace' },
  // Kitchen Marble Island Bar Stools; seat top y = 0.68
  { x: 12.6, z: -8.2, rotY: Math.PI / 2, y: 0.68, floorY: 0, kind: 'stool', label: 'Sit at Kitchen Bar' },
  { x: 12.6, z: -7.0, rotY: Math.PI / 2, y: 0.68, floorY: 0, kind: 'stool', label: 'Sit at Kitchen Bar' },
  { x: 12.6, z: -5.8, rotY: Math.PI / 2, y: 0.68, floorY: 0, kind: 'stool', label: 'Sit at Kitchen Bar' },
  { x: 12.6, z: -4.6, rotY: Math.PI / 2, y: 0.68, floorY: 0, kind: 'stool', label: 'Sit at Kitchen Bar' },
  { x: 12.6, z: -3.4, rotY: Math.PI / 2, y: 0.68, floorY: 0, kind: 'stool', label: 'Sit at Kitchen Bar' },
  // VIP Second-Floor Mezzanine Balcony Sofas facing giant screen; cushion top = MEZZ_Y + 0.46
  { x: -6.2, z: 10.7, rotY: Math.PI, y: MEZZ_Y + 0.46, floorY: MEZZ_Y, kind: 'sofa', label: 'Sit on Balcony Sofa' },
  { x: -4.4, z: 10.7, rotY: Math.PI, y: MEZZ_Y + 0.46, floorY: MEZZ_Y, kind: 'sofa', label: 'Sit on Balcony Sofa' },
  { x: 1.6, z: 10.7, rotY: Math.PI, y: MEZZ_Y + 0.46, floorY: MEZZ_Y, kind: 'sofa', label: 'Sit on Balcony Sofa' },
  { x: 3.4, z: 10.7, rotY: Math.PI, y: MEZZ_Y + 0.46, floorY: MEZZ_Y, kind: 'sofa', label: 'Sit on Balcony Sofa' },
  // Outdoor Firepit Timber Benches (6 around stone firepit); bench top y = 0.34
  ...[0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2;
    const r = 3.2;
    return {
      x: FIRE_X + Math.sin(a) * r,
      z: FIRE_Z + Math.cos(a) * r,
      rotY: a + Math.PI,
      y: 0.34,
      floorY: 0,
      kind: 'yard' as const,
      label: 'Sit by Firepit',
    };
  }),
  // Poolside Sun Loungers; cushion top y = 0.36
  { x: -13.8, z: 35.2, rotY: Math.PI, y: 0.36, floorY: 0, kind: 'lounger', label: 'Relax on Sun Lounger' },
  { x: -11.0, z: 35.2, rotY: Math.PI, y: 0.36, floorY: 0, kind: 'lounger', label: 'Relax on Sun Lounger' },
  { x: -8.2, z: 35.2, rotY: Math.PI, y: 0.36, floorY: 0, kind: 'lounger', label: 'Relax on Sun Lounger' },
  { x: -5.4, z: 35.2, rotY: Math.PI, y: 0.36, floorY: 0, kind: 'lounger', label: 'Relax on Sun Lounger' },
];

const ZONE_SPAWNS: Record<
  WorldZoneId,
  { x: number; z: number; y: number; rotY: number; yaw: number; pitch: number; dist: number }
> = {
  hall: { x: 0, z: 4.5, y: 0, rotY: Math.PI, yaw: 0.22, pitch: 0.22, dist: 5.8 },
  cinema: { x: 0, z: -1.4, y: 0, rotY: Math.PI, yaw: 0, pitch: 0.12, dist: 6.4 },
  mezzanine: { x: -1.4, z: 9.8, y: MEZZ_Y, rotY: Math.PI, yaw: 0.12, pitch: 0.16, dist: 5.2 },
  kitchen: { x: 10.6, z: -5.8, y: 0, rotY: Math.PI / 2, yaw: -1.15, pitch: 0.2, dist: 5.2 },
  bar: { x: 11.4, z: -5.8, y: 0, rotY: Math.PI / 2, yaw: -1.25, pitch: 0.18, dist: 4.8 },
  reading: { x: -11.2, z: -3.2, y: 0, rotY: -Math.PI / 2, yaw: 1.05, pitch: 0.2, dist: 5.0 },
  games: { x: -9.8, z: 7.6, y: 0, rotY: -Math.PI / 2, yaw: 0.9, pitch: 0.24, dist: 5.4 },
  yard: { x: 0, z: 22.0, y: 0, rotY: 0, yaw: 0.3, pitch: 0.26, dist: 7.6 },
  firepit: { x: FIRE_X, z: FIRE_Z - 4.6, y: 0, rotY: 0, yaw: -0.35, pitch: 0.22, dist: 5.4 },
};

// Reusable math helpers outside render loop
const _vec3 = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

// Pure deterministic elevation helper for ground floor, grand staircase & VIP mezzanine balcony
function resolveFloorHeight(x: number, z: number, currentY: number): number {
  if (x >= STAIR_MIN_X - 0.2 && x <= STAIR_MAX_X + 0.2 && z >= STAIR_START_Z && z <= STAIR_END_Z) {
    const t = Math.max(0, Math.min(1, (z - STAIR_START_Z) / (STAIR_END_Z - STAIR_START_Z)));
    return t * MEZZ_Y;
  }
  if (
    x >= MEZZ_MIN_X &&
    x <= MEZZ_MAX_X &&
    z >= MEZZ_MIN_Z &&
    z <= MEZZ_MAX_Z &&
    currentY >= MEZZ_Y * 0.55
  ) {
    return MEZZ_Y;
  }
  return 0;
}

function clampWorldPosition(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  currentY = 0
): [number, number] {
  let x = nextX;
  let z = nextZ;

  // Keep inside villa walls or outer backyard estate
  if (z <= HALL_HALF_D + 0.05) {
    x = Math.max(-HALL_HALF_W + 0.9, Math.min(HALL_HALF_W - 0.9, x));
  } else {
    x = Math.max(-YARD_HALF_W + 1.1, Math.min(YARD_HALF_W - 1.1, x));
  }
  z = Math.max(-HALL_HALF_D + 3.0, Math.min(YARD_MAX_Z - 1.4, z));

  // If elevated on mezzanine balcony, keep inside glass balustrade railings!
  if (currentY >= MEZZ_Y * 0.65 && z >= MEZZ_MIN_Z - 0.2) {
    x = Math.max(MEZZ_MIN_X + 0.45, Math.min(MEZZ_MAX_X - 0.45, x));
    z = Math.min(MEZZ_MAX_Z - 0.45, z);
    // Prevent walking off North balcony edge except through staircase opening
    const onStairOpening = x >= STAIR_MIN_X - 0.1 && x <= STAIR_MAX_X + 0.1;
    if (!onStairOpening && z < MEZZ_MIN_Z + 0.4) {
      z = MEZZ_MIN_Z + 0.4;
    }
    return [x, z];
  }

  // South glass wall collision (allow passing freely through wide open 10.8m doorway!)
  const inDoor = Math.abs(x) < DOOR_HALF_W - 0.35;
  if (!inDoor) {
    if (prevZ <= HALL_HALF_D - 0.3 && z > HALL_HALF_D - 0.45) {
      z = HALL_HALF_D - 0.45;
    } else if (prevZ >= HALL_HALF_D + 0.3 && z < HALL_HALF_D + 0.45) {
      z = HALL_HALF_D + 0.45;
    }
  }

  // Keep out of center firepit stone ring
  const fx = x - FIRE_X;
  const fz = z - FIRE_Z;
  const fd = Math.hypot(fx, fz);
  if (fd < 1.55 && fd > 0.001) {
    x = FIRE_X + (fx / fd) * 1.55;
    z = FIRE_Z + (fz / fd) * 1.55;
  }

  return [x, z];
}

// High-resolution procedural PBR wood plank map + bump map
function createWoodPbrTextures(
  baseHex: string,
  grainHex: string,
  repeatX = 5.5,
  repeatY = 4.5
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const plankH = 64;
  const baseColor = new THREE.Color(baseHex);
  const rows = size / plankH;

  for (let r = 0; r < rows; r++) {
    const y = r * plankH;
    const offset = (r % 2) * 128 + ((r * 47) % 64);
    for (let x = -offset; x < size; x += 256) {
      const hash = ((r * 31 + x * 17) & 255) / 255;
      const shade = 0.87 + hash * 0.24;
      const c = baseColor.clone().multiplyScalar(shade);
      cCtx.fillStyle = `#${c.getHexString()}`;
      cCtx.fillRect(x, y + 1, 254, plankH - 2);

      const bv = Math.floor(145 + hash * 40);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y + 1, 254, plankH - 2);

      // Organic wood grain curves
      for (let g = 0; g < 8; g++) {
        const gy = y + 5 + g * 7.2;
        cCtx.strokeStyle = grainHex;
        cCtx.globalAlpha = 0.14 + (g % 3) * 0.06;
        cCtx.lineWidth = 1.2 + (g % 2) * 0.6;
        cCtx.beginPath();
        cCtx.moveTo(x, gy);
        cCtx.bezierCurveTo(
          x + 70,
          gy + Math.sin(r + g) * 4.5,
          x + 175,
          gy - Math.cos(r + g) * 4.0,
          x + 254,
          gy
        );
        cCtx.stroke();

        bCtx.strokeStyle = 'rgba(70,70,70,0.28)';
        bCtx.lineWidth = 1;
        bCtx.beginPath();
        bCtx.moveTo(x, gy);
        bCtx.lineTo(x + 254, gy);
        bCtx.stroke();
      }
      cCtx.globalAlpha = 1;

      // Vertical end seam
      cCtx.fillStyle = 'rgba(18,10,5,0.42)';
      cCtx.fillRect(x + 254, y, 2, plankH);
      bCtx.fillStyle = '#252525';
      bCtx.fillRect(x + 254, y, 2, plankH);
    }
    // Horizontal plank seam
    cCtx.fillStyle = 'rgba(18,10,5,0.36)';
    cCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, y, size, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return { map, bumpMap };
}

// Cozy geometric Persian-inspired woven lounge rug (replaces harsh spiral!)
function createCozyWovenRugTexture(hex: string): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(hex);
  const darker = base.clone().multiplyScalar(0.68);
  const lighter = base.clone().lerp(new THREE.Color('#f7e8d8'), 0.24);
  const gold = new THREE.Color('#e0b775');

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, w, h);

  // Subtle woven linen noise
  ctx.globalAlpha = 0.08;
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 1;

  // Double border frame
  ctx.strokeStyle = `#${darker.getHexString()}`;
  ctx.lineWidth = 24;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.strokeStyle = `#${gold.getHexString()}`;
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.strokeRect(48, 48, w - 96, h - 96);

  // Subtle inner diamond medallion
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = `#${darker.getHexString()}`;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.lineTo(132, 0);
  ctx.lineTo(0, 86);
  ctx.lineTo(-132, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `#${lighter.getHexString()}`;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = `#${gold.getHexString()}`;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(52, 0);
  ctx.lineTo(0, 34);
  ctx.lineTo(-52, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Corner stars
  ctx.fillStyle = `#${lighter.getHexString()}`;
  ctx.globalAlpha = 0.45;
  [[68, 68], [w - 68, 68], [68, h - 68], [w - 68, h - 68]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallTexture(wallHex: string, wainscotHex: string, starry: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, wallHex);
  grad.addColorStop(0.68, wallHex);
  grad.addColorStop(0.69, wainscotHex);
  grad.addColorStop(1, wainscotHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical wainscot panels
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let x = 24; x < 512; x += 64) {
    ctx.strokeRect(x, 188, 48, 56);
  }
  // Molding trim line
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 174, 512, 4);

  if (starry) {
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 89) % 500) + 6;
      const sy = ((i * 47) % 152) + 8;
      const sr = i % 9 === 0 ? 1.9 : i % 3 === 0 ? 1.2 : 0.8;
      ctx.fillStyle = i % 7 === 0 ? '#fde68a' : i % 5 === 0 ? '#e9d5ff' : '#ffffff';
      ctx.globalAlpha = 0.16 + ((i * 19) % 38) / 100;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3.2, 1);
  return tex;
}

function createGrassTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#23593a';
  ctx.fillRect(0, 0, size, size);

  // Soft lawn stripes
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 126, 78, 0.16)' : 'rgba(18, 48, 30, 0.14)';
    ctx.fillRect(0, i * 64, size, 64);
  }
  // Grass blade speckles
  for (let i = 0; i < 1800; i++) {
    const x = (i * 97) % size;
    const y = (i * 61 + Math.floor(i / 8) * 19) % size;
    ctx.fillStyle = i % 3 === 0 ? '#3a8455' : i % 2 === 0 ? '#1b472d' : '#4a9e67';
    ctx.globalAlpha = 0.25 + ((i * 13) % 35) / 100;
    ctx.fillRect(x, y, 2, 5);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 3.2);
  return tex;
}

function createPoolWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0ea5c6';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(186, 250, 255, 0.36)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 18; i++) {
    const cx = (i * 59) % size;
    const cy = (i * 83) % size;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24 + (i % 4) * 9, 14 + (i % 3) * 6, (i % 5) * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Unique Voskchat 3D Cinema Screen Art (NOT a generic clone!)
function drawScreenCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  serverName: string,
  design: ServerWorldDesign
) {
  const { tvState, accentColor } = design;
  if (tvState.mode === 'embed') {
    ctx.fillStyle = '#050209';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(196,181,253,0.45)';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tvState.title || 'Voskchat 3D Cinema', w / 2, h * 0.48);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Full Movie Stream Active', w / 2, h * 0.54);
    return;
  }
  if (tvState.mode === 'ambient') {
    if (tvState.ambientPreset === 'fireplace') {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#180a06');
      bg.addColorStop(0.65, '#3b150b');
      bg.addColorStop(1, '#5e220e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w / 2, h * 0.72, 20, w / 2, h * 0.72, 360);
      glow.addColorStop(0, 'rgba(255,195,90,0.88)');
      glow.addColorStop(0.45, 'rgba(249,115,22,0.45)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#361a10';
      ctx.fillRect(w * 0.32, h * 0.78, w * 0.36, 36);
      ctx.fillStyle = '#24110a';
      ctx.fillRect(w * 0.37, h * 0.74, w * 0.26, 26);

      for (let i = 0; i < 8; i++) {
        const fx = w * 0.34 + i * (w * 0.044);
        const fh = 96 + Math.sin(t * 4.6 + i * 1.4) * 42;
        const grad = ctx.createLinearGradient(fx, h * 0.76, fx, h * 0.76 - fh);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.55, '#fb923c');
        grad.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(fx, h * 0.76 - fh * 0.35, 36 - i * 1.2, fh * 0.6, Math.sin(t * 3 + i) * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 20; i++) {
        const ex = w * 0.28 + ((i * 53) % (w * 0.44)) + Math.sin(t * 1.4 + i) * 18;
        const ey = h * 0.75 - ((t * 44 + i * 35) % (h * 0.6));
        ctx.fillStyle = '#fde68a';
        ctx.globalAlpha = Math.max(0, 1 - (h * 0.75 - ey) / (h * 0.6));
        ctx.beginPath();
        ctx.arc(ex, ey, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (tvState.ambientPreset === 'rain') {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0a1226');
      bg.addColorStop(1, '#19294a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const bokeh = ['#a855f7', '#ec4899', '#38bdf8', '#fde047'];
      for (let i = 0; i < 16; i++) {
        const bx = ((i * 97) % w) + Math.sin(t * 0.4 + i) * 14;
        const by = h * 0.45 + ((i * 59) % (h * 0.44));
        ctx.fillStyle = bokeh[i % bokeh.length];
        ctx.globalAlpha = 0.2 + Math.sin(t + i) * 0.06;
        ctx.beginPath();
        ctx.arc(bx, by, 28 + (i % 4) * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(220,235,255,0.48)';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 1;
      for (let i = 0; i < 48; i++) {
        const rx = ((i * 71) + t * 44) % w;
        const ry = ((i * 93) + t * 280) % h;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 34);
        ctx.stroke();
      }
      return;
    }

    if (tvState.ambientPreset === 'aurora') {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#050b18');
      bg.addColorStop(1, '#0b1d30');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (let b = 0; b < 3; b++) {
        const grad = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.65);
        grad.addColorStop(0, 'rgba(52,211,153,0)');
        grad.addColorStop(0.45, b === 0 ? 'rgba(52,211,153,0.45)' : b === 1 ? 'rgba(168,85,247,0.38)' : 'rgba(56,189,248,0.32)');
        grad.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.6);
        for (let x = 0; x <= w; x += 24) {
          const y = h * (0.3 + b * 0.08) + Math.sin(x * 0.006 + t * (0.7 + b * 0.25) + b * 2) * 50;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h * 0.72);
        ctx.lineTo(0, h * 0.72);
        ctx.closePath();
        ctx.fill();
      }
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.35 + Math.sin(t * 2 + i) * 0.3;
        ctx.beginPath();
        ctx.arc((i * 83) % w, (i * 37) % (h * 0.65), 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#040812';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.8);
      ctx.lineTo(w * 0.22, h * 0.68);
      ctx.lineTo(w * 0.45, h * 0.82);
      ctx.lineTo(w * 0.7, h * 0.64);
      ctx.lineTo(w, h * 0.82);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      return;
    }

    // Lo-Fi Night Sky
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#100626');
    bg.addColorStop(0.55, '#200f46');
    bg.addColorStop(1, '#311359');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.28, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#180c36';
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.25, 45, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#e9d5ff' : '#fff';
      ctx.globalAlpha = 0.35 + Math.sin(t * 2.2 + i) * 0.35;
      ctx.beginPath();
      ctx.arc((i * 97) % w, (i * 53) % (h * 0.72), i % 6 === 0 ? 2.8 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = layer === 0 ? 'rgba(139,92,246,0.32)' : 'rgba(236,72,153,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) {
        const y = h * (0.72 + layer * 0.08) + Math.sin(x * 0.008 + t * (1.2 + layer * 0.4)) * 22;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tvState.title || 'Lo-Fi Night Sky', w / 2, h * 0.56);
    return;
  }

  // Unique VOSKCHAT 3D CINEMA Signature Idle Screen (gold/violet velvet theater aesthetic)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 30, w * 0.5, h * 0.5, w * 0.7);
  bg.addColorStop(0, '#241046');
  bg.addColorStop(0.55, '#110824');
  bg.addColorStop(1, '#05020b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle gold & violet marquee inner frame
  ctx.strokeStyle = 'rgba(245, 200, 110, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  // Soft animated spotlight beams
  for (let s = 0; s < 2; s++) {
    const angle = Math.sin(t * 0.55 + s * Math.PI) * 0.25;
    ctx.save();
    ctx.translate(s === 0 ? w * 0.2 : w * 0.8, h);
    ctx.rotate(angle);
    const cone = ctx.createLinearGradient(0, 0, 0, -h * 1.15);
    cone.addColorStop(0, s === 0 ? 'rgba(168,85,247,0.16)' : 'rgba(245,158,11,0.14)');
    cone.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(-190, -h * 1.15);
    ctx.lineTo(190, -h * 1.15);
    ctx.lineTo(40, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Drifting starlight sparkles
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#fde68a' : '#e9d5ff';
    ctx.globalAlpha = 0.25 + Math.sin(t * 1.8 + i * 0.9) * 0.25;
    ctx.beginPath();
    ctx.arc((i * 113 + t * 6) % w, (i * 67) % h, i % 5 === 0 ? 2.5 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Mini pixel mascot crest above headline
  const mx = w / 2;
  const my = h * 0.25;
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(mx, my, 46 + Math.sin(t * 2) * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mx, my, 40, 0, Math.PI * 2);
  ctx.stroke();

  // Play triangle
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(mx - 10, my - 15);
  ctx.lineTo(mx + 16, my);
  ctx.lineTo(mx - 10, my + 15);
  ctx.closePath();
  ctx.fill();

  // Signature headline
  ctx.fillStyle = '#fde68a';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★  VOSKCHAT 3D CINEMA  ★', w / 2, h * 0.42);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.fillText(`${serverName} Theater`, w / 2, h * 0.54);

  ctx.fillStyle = 'rgba(221,214,254,0.85)';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Click the screen or press Cinema TV below to watch Movies & Streams in 3D', w / 2, h * 0.63);

  // Subtle film strip bottom accent
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 170, h * 0.72, 340, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(192,132,252,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f3e8ff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Browse Voskchat Movies · Local File · Link', w / 2, h * 0.72 + 28);
}

function createChibiAvatar(
  displayName: string,
  outfitHex: string,
  hairHex: string,
  shadowTex: THREE.CanvasTexture
): AvatarRig {
  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  root.add(shadow);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x48e58b,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const speakingRing = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.59, 36), ringMat);
  speakingRing.rotation.x = -Math.PI / 2;
  speakingRing.position.y = 0.025;
  root.add(speakingRing);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6cfb6, roughness: 0.66, metalness: 0.02 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: outfitHex, roughness: 0.68, metalness: 0.04 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x2a6696, roughness: 0.76, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.58, metalness: 0.06 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: outfitHex, roughness: 0.45, metalness: 0.1 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, metalness: 0.02 });

  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.42, 0);
    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.17, 16), shortsMat);
    shortLeg.position.y = -0.05;
    shortLeg.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.22, 16), skinMat);
    calf.position.y = -0.22;
    calf.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), shoeMat);
    shoe.scale.set(0.95, 0.65, 1.38);
    shoe.position.set(0, -0.35, 0.04);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.098, 0.032, 16), soleMat);
    sole.scale.set(1, 1, 1.38);
    sole.position.set(0, -0.395, 0.04);
    leg.add(shortLeg, calf, shoe, sole);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.245, 0.28, 12, 20), outfitMat);
  torso.position.y = 0.72;
  torso.scale.set(1.06, 1, 0.86);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Cute hoodie front pocket
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.04), outfitMat);
  pocket.position.set(0, 0.63, 0.2);
  bodyGroup.add(pocket);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.24, 0.18, 18), shortsMat);
  pelvis.position.y = 0.48;
  pelvis.scale.set(1.05, 1, 0.88);
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.29, 0.86, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 10, 14), outfitMat);
    sleeve.position.y = -0.15;
    sleeve.rotation.z = side * 0.18;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), skinMat);
    hand.position.set(side * 0.04, -0.32, 0);
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.26;
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 28, 22), skinMat);
  head.scale.set(1.04, 0.96, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  const earGeo = new THREE.SphereGeometry(0.078, 14, 12);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.37, -0.02, 0);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.37, -0.02, 0);
  headGroup.add(leftEar, rightEar);

  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  const accessoryGroup = new THREE.Group();
  headGroup.add(accessoryGroup);

  // Held 3D drink cup attached to right hand
  const drinkGroup = new THREE.Group();
  drinkGroup.position.set(0.06, -0.32, 0.1);
  const cupGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.45,
    roughness: 0.12,
    metalness: 0.2,
  });
  const drinkLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xfb923c,
    emissiveIntensity: 0.35,
    roughness: 0.18,
  });
  const cupMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.18, 12), cupGlassMat);
  const liquidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.13, 12), drinkLiquidMat);
  liquidMesh.position.y = -0.015;
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  straw.position.set(0.025, 0.1, 0);
  straw.rotation.z = -0.22;
  drinkGroup.add(cupMesh, liquidMesh, straw);
  drinkGroup.visible = false;
  rightArm.add(drinkGroup);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1326, roughness: 0.12, metalness: 0.25 });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeGeo = new THREE.SphereGeometry(0.054, 14, 12);

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.135, -0.02, 0.355);
  leftEye.scale.set(0.85, 1.15, 0.5);
  const ls = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), sparkleMat);
  ls.position.set(0.018, 0.022, 0.042);
  leftEye.add(ls);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.135, -0.02, 0.355);
  rightEye.scale.set(0.85, 1.15, 0.5);
  const rs = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), sparkleMat);
  rs.position.set(0.018, 0.022, 0.042);
  rightEye.add(rs);
  headGroup.add(leftEye, rightEye);

  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8fab, transparent: true, opacity: 0.5 });
  const blushGeo = new THREE.CircleGeometry(0.055, 14);
  const lBlush = new THREE.Mesh(blushGeo, blushMat);
  lBlush.position.set(-0.22, -0.09, 0.32);
  lBlush.rotation.y = -0.45;
  const rBlush = new THREE.Mesh(blushGeo, blushMat);
  rBlush.position.set(0.22, -0.09, 0.32);
  rBlush.rotation.y = 0.45;
  headGroup.add(lBlush, rBlush);

  const rig: AvatarRig = {
    root,
    bodyGroup,
    headGroup,
    hairGroup,
    accessoryGroup,
    drinkGroup,
    drinkLiquidMat,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEye,
    rightEye,
    speakingRing,
    skinMat,
    outfitMat,
    shortsMat,
    shoeMat,
    hairMat,
    characterId: 'luna',
    drinkEffect: 'none',
    drinkEffectTimer: 0,
    blinkTimer: 2 + Math.random() * 2.5,
    walkPhase: 0,
    sitBlend: 0,
    jumpY: 0,
    jumpVel: 0,
    waveTimer: 0,
    sipTimer: 0,
    cheersTimer: 0,
    danceTimer: 0,
    isDancing: false,
    isSipping: false,
    isWaving: false,
    isCheers: false,
    isSwimming: false,
    isRemote: false,
    remoteJumpY: 0,
    targetX: 0,
    targetZ: 4.5,
    targetY: 0,
    targetRotY: Math.PI,
    isSitting: false,
    isMoving: false,
    isSpeaking: false,
    displayName,
  };
  applyCharacterToRig(rig, getWorldCharacter('luna'), true);
  return rig;
}

function clearGroupChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    if ((child as THREE.Mesh).geometry) {
      (child as THREE.Mesh).geometry.dispose();
    }
  }
}

function applyCharacterToRig(
  rig: AvatarRig,
  preset: WorldCharacterPreset,
  applyColors = true
) {
  rig.characterId = preset.id;
  if (applyColors) {
    rig.outfitMat.color.set(preset.outfitHex);
    rig.hairMat.color.set(preset.hairHex);
  }
  rig.skinMat.color.set(preset.skinHex);
  rig.shortsMat.color.set(preset.pantsHex);
  rig.shoeMat.color.set(preset.shoeHex);

  // Rebuild hairstyle cleanly
  clearGroupChildren(rig.hairGroup);
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.416, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
    rig.hairMat
  );
  hairCap.position.set(0, 0.05, -0.03);
  hairCap.rotation.x = -0.15;
  hairCap.castShadow = true;
  rig.hairGroup.add(hairCap);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 14), rig.hairMat);
  hairBack.position.set(0, 0.02, -0.13);
  hairBack.scale.set(1.06, 0.96, 0.92);
  rig.hairGroup.add(hairBack);

  const hs = preset.hairStyle;
  if (hs === 'long') {
    const lCurt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.24), rig.hairMat);
    lCurt.position.set(-0.32, -0.18, -0.08);
    const rCurt = lCurt.clone();
    rCurt.position.x = 0.32;
    const backFlow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.24), rig.hairMat);
    backFlow.position.set(0, -0.2, -0.26);
    rig.hairGroup.add(lCurt, rCurt, backFlow);
  } else if (hs === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), rig.hairMat);
    bun.position.set(0, 0.44, -0.2);
    rig.hairGroup.add(bun);
  } else if (hs === 'spiky') {
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 8), rig.hairMat);
      sp.position.set((i - 2) * 0.13, 0.42 + (i === 2 ? 0.06 : 0), 0.05 - Math.abs(i - 2) * 0.06);
      sp.rotation.z = -(i - 2) * 0.22;
      rig.hairGroup.add(sp);
    }
  } else if (hs === 'bob') {
    const bobL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), rig.hairMat);
    bobL.scale.set(0.65, 1.35, 1.0);
    bobL.position.set(-0.34, -0.08, -0.02);
    const bobR = bobL.clone();
    bobR.position.x = 0.34;
    rig.hairGroup.add(bobL, bobR);
  } else if (hs === 'afro') {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.49, 18, 14), rig.hairMat);
    puff.position.set(0, 0.16, -0.06);
    rig.hairGroup.add(puff);
  } else if (hs === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.32, 8, 12), rig.hairMat);
    tail.position.set(0, 0.06, -0.46);
    tail.rotation.x = 0.48;
    rig.hairGroup.add(tail);
  } else if (hs === 'mohawk') {
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.16), rig.hairMat);
      fin.position.set(0, 0.42 - i * 0.04, 0.14 - i * 0.16);
      fin.rotation.x = -0.3;
      rig.hairGroup.add(fin);
    }
  } else if (hs === 'curly') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), rig.hairMat);
      curl.position.set(Math.sin(a) * 0.26, 0.33, Math.cos(a) * 0.22 - 0.04);
      rig.hairGroup.add(curl);
    }
  } else if (hs === 'swoop') {
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), rig.hairMat);
    bang.position.set(-0.08, 0.28, 0.26);
    bang.scale.set(1.5, 0.56, 0.65);
    bang.rotation.z = 0.18;
    rig.hairGroup.add(bang);
  } else {
    // sleek side part
    const sleek = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), rig.hairMat);
    sleek.position.set(0.12, 0.28, 0.27);
    sleek.scale.set(1.5, 0.5, 0.55);
    rig.hairGroup.add(sleek);
  }

  // Rebuild accessory cleanly
  clearGroupChildren(rig.accessoryGroup);
  const acc = preset.accessory;
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.28, metalness: 0.72 });
  if (acc === 'glasses') {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.7 });
    const lRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 18), rimMat);
    lRing.position.set(-0.135, -0.02, 0.39);
    const rRing = lRing.clone();
    rRing.position.x = 0.135;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 0.015), rimMat);
    bridge.position.set(0, -0.02, 0.39);
    rig.accessoryGroup.add(lRing, rRing, bridge);
  } else if (acc === 'shades') {
    const lLens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.095, 0.04), darkMetal);
    lLens.position.set(-0.135, -0.01, 0.385);
    const rLens = lLens.clone();
    rLens.position.x = 0.135;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.024, 0.03), darkMetal);
    bar.position.set(0, 0.025, 0.385);
    rig.accessoryGroup.add(lLens, rLens, bar);
  } else if (acc === 'headphones') {
    const hpMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.65 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 8, 24, Math.PI), darkMetal);
    band.position.y = 0.04;
    const lCup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), hpMat);
    lCup.rotation.z = Math.PI / 2;
    lCup.position.set(-0.42, 0.0, 0);
    const rCup = lCup.clone();
    rCup.position.x = 0.42;
    rig.accessoryGroup.add(band, lCup, rCup);
  } else if (acc === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: preset.outfitHex, roughness: 0.55 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.43, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), capMat);
    dome.position.y = 0.09;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.038, 0.34), capMat);
    brim.position.set(0, 0.14, 0.38);
    rig.accessoryGroup.add(dome, brim);
  } else if (acc === 'beanie') {
    const bMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.85 });
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.435, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), bMat);
    hat.position.y = 0.09;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    pom.position.set(0, 0.5, -0.06);
    rig.accessoryGroup.add(hat, pom);
  } else if (acc === 'crown') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.25, roughness: 0.22, metalness: 0.85 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.1, 14), gold);
    base.position.y = 0.46;
    rig.accessoryGroup.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), gold);
      pt.position.set(Math.sin(a) * 0.19, 0.56, Math.cos(a) * 0.19);
      rig.accessoryGroup.add(pt);
    }
  } else if (acc === 'cat_ears') {
    const earOuter = new THREE.MeshStandardMaterial({ color: preset.hairHex, roughness: 0.6 });
    const earInner = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    [-1, 1].forEach((s) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), earOuter);
      cone.position.set(s * 0.24, 0.42, 0.06);
      cone.rotation.z = -s * 0.28;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), earInner);
      inner.position.set(s * 0.24, 0.4, 0.095);
      inner.rotation.z = -s * 0.28;
      rig.accessoryGroup.add(cone, inner);
    });
  } else if (acc === 'bow') {
    const bowMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });
    const lLoop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), bowMat);
    lLoop.scale.set(1.3, 0.78, 0.5);
    lLoop.position.set(-0.1, 0.43, 0.12);
    const rLoop = lLoop.clone();
    rLoop.position.x = 0.1;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), bowMat);
    knot.position.set(0, 0.43, 0.14);
    rig.accessoryGroup.add(lLoop, rLoop, knot);
  } else if (acc === 'halo') {
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 28), haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.62, 0);
    rig.accessoryGroup.add(halo);
  }
}

function createPottedPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb96c4f, roughness: 0.72 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcd7f61, roughness: 0.65 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x362216, roughness: 0.96 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x295f3c, roughness: 0.72 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x1d7049,
    roughness: 0.44,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const potPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.32, 0.56),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.36, 0.7),
    new THREE.Vector2(0.28, 0.7),
    new THREE.Vector2(0.28, 0.62),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 10, 22), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.69;
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.285, 16), soilMat);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.62;
  g.add(soil);

  [0, 1.05, 2.1, 3.15, 4.2, 5.25].forEach((a, idx) => {
    const h = 0.6 + (idx % 3) * 0.28;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, h, 8), stemMat);
    stem.position.set(Math.cos(a) * 0.07, 0.62 + h / 2, Math.sin(a) * 0.07);
    stem.rotation.z = -Math.cos(a) * 0.24;
    stem.rotation.x = Math.sin(a) * 0.24;
    g.add(stem);

    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), leafMat);
    leaf.scale.set(0.82, 0.12, 1.38);
    leaf.position.set(Math.cos(a) * 0.23, 0.62 + h + 0.04, Math.sin(a) * 0.23);
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 0.36;
    leaf.castShadow = true;
    g.add(leaf);
  });

  g.scale.setScalar(scale);
  return g;
}

function createUShapedSectional(colorHex: string): {
  group: THREE.Group;
  fabricMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85, metalness: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4d2e1c, roughness: 0.58 });
  const pillowA = new THREE.MeshStandardMaterial({ color: 0x1e7e7a, roughness: 0.82 });
  const pillowB = new THREE.MeshStandardMaterial({ color: 0xe6b54c, roughness: 0.84 });
  const throwMat = new THREE.MeshStandardMaterial({ color: 0xf0e4d2, roughness: 0.9 });

  const makeModule = (w: number, d: number, x: number, z: number, rotY: number) => {
    const m = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), woodMat);
    plinth.position.y = 0.15;
    plinth.castShadow = true;
    m.add(plinth);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.24, d - 0.1), fabricMat);
    seat.position.set(0, 0.34, 0.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    m.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, 0.24), fabricMat);
    back.position.set(0, 0.68, -d / 2 + 0.14);
    back.rotation.x = -0.09;
    back.castShadow = true;
    m.add(back);

    m.position.set(x, 0, z);
    m.rotation.y = rotY;
    return m;
  };

  // Back center row facing -Z (screen) -> offset to z = -3.2
  g.add(makeModule(5.4, 1.05, 0, -3.2, Math.PI));
  // Left angled wing
  g.add(makeModule(2.8, 1.0, -3.2, -4.85, Math.PI * 0.68));
  // Right angled wing
  g.add(makeModule(2.8, 1.0, 3.2, -4.85, -Math.PI * 0.68));

  // Cozy scatter pillows
  [
    [-2.0, 0.62, -3.55, 0.25, pillowA],
    [2.0, 0.62, -3.55, -0.25, pillowB],
    [-3.15, 0.62, -4.7, 0.5, pillowB],
    [3.15, 0.62, -4.7, -0.5, pillowA],
  ].forEach(([px, py, pz, ry, mat]) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mat as THREE.Material);
    p.scale.set(0.65, 1.08, 0.9);
    p.position.set(px as number, py as number, pz as number);
    p.rotation.y = ry as number;
    p.castShadow = true;
    g.add(p);
  });

  // Soft draped cream throw blanket
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.9), throwMat);
  blanket.position.set(0.9, 0.47, -3.18);
  const drop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.05), throwMat);
  drop.position.set(0.9, 0.33, -3.65);
  g.add(blanket, drop);

  return { group: g, fabricMat };
}

function createStraightSofa(width: number, fabricMat: THREE.MeshStandardMaterial): THREE.Group {
  const m = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4d2e1c, roughness: 0.58 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 1.02), woodMat);
  plinth.position.y = 0.15;
  plinth.castShadow = true;
  m.add(plinth);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.24, 0.92), fabricMat);
  seat.position.set(0, 0.34, 0.04);
  seat.castShadow = true;
  seat.receiveShadow = true;
  m.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, 0.24), fabricMat);
  back.position.set(0, 0.68, -0.38);
  back.rotation.x = -0.09;
  back.castShadow = true;
  m.add(back);
  [-width / 2 + 0.12, width / 2 - 0.12].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.96), fabricMat);
    arm.position.set(ax, 0.52, 0.02);
    arm.castShadow = true;
    m.add(arm);
  });
  return m;
}

function createCypressTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x4d3424, roughness: 0.92 })
  );
  trunk.position.y = 0.7;
  g.add(trunk);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e5c3f, roughness: 0.78 });
  const foliageLight = new THREE.MeshStandardMaterial({ color: 0x2c7852, roughness: 0.74 });
  [
    [0, 2.3, 0.72, 2.1, foliageMat],
    [0, 3.8, 0.58, 1.9, foliageLight],
    [0, 5.2, 0.36, 1.4, foliageMat],
  ].forEach(([x, y, r, h, mat]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r as number, h as number, 9), mat as THREE.Material);
    c.position.set(x as number, y as number, 0);
    c.castShadow = true;
    g.add(c);
  });
  g.scale.setScalar(scale);
  return g;
}

function createSunLounger(): THREE.Group {
  const g = new THREE.Group();
  const teak = new THREE.MeshStandardMaterial({ color: 0x7c4f30, roughness: 0.65 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.8 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 2.1), teak);
  frame.position.y = 0.24;
  frame.castShadow = true;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 1.98), cushion);
  pad.position.y = 0.34;
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.72), cushion);
  backrest.position.set(0, 0.54, 0.72);
  backrest.rotation.x = 0.52;
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.24), accent);
  pillow.position.set(0, 0.74, 0.92);
  pillow.rotation.x = 0.52;
  [[-0.38, -0.82], [0.38, -0.82], [-0.38, 0.82], [0.38, 0.82]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.08), teak);
    leg.position.set(lx, 0.12, lz);
    g.add(leg);
  });
  g.add(frame, pad, backrest, pillow);
  return g;
}

function createResortUmbrella(): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 2.9, 10),
    new THREE.MeshStandardMaterial({ color: 0x4b3120, roughness: 0.6 })
  );
  pole.position.y = 1.45;
  pole.castShadow = true;
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.14, 14),
    new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.6, metalness: 0.4 })
  );
  base.position.y = 0.07;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 0.56, 8),
    new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.85, side: THREE.DoubleSide })
  );
  canopy.position.y = 2.86;
  canopy.castShadow = true;
  g.add(pole, base, canopy);
  return g;
}

function createPoolTable(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4d2c19, roughness: 0.45, metalness: 0.12 });
  const felt = new THREE.MeshStandardMaterial({ color: 0x157a4c, roughness: 0.92 });
  const pocketMat = new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 4.4), wood);
  base.position.y = 0.78;
  base.castShadow = true;
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.06, 4.02), felt);
  bed.position.y = 0.92;
  g.add(base, bed);
  [[-1.08, -1.96], [1.08, -1.96], [-1.08, 1.96], [1.08, 1.96]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.22), wood);
    leg.position.set(lx, 0.35, lz);
    leg.castShadow = true;
    g.add(leg);
  });
  [[-1.08, -1.96], [1.08, -1.96], [-1.1, 0], [1.1, 0], [-1.08, 1.96], [1.08, 1.96]].forEach(([px, pz]) => {
    const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), pocketMat);
    pk.position.set(px, 0.93, pz);
    g.add(pk);
  });
  const ballColors = [0xfef08a, 0x2563eb, 0xef4444, 0x7c3aed, 0xf97316, 0x10b981, 0x18181b];
  let idx = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 10),
        new THREE.MeshStandardMaterial({ color: ballColors[idx % ballColors.length], roughness: 0.15, metalness: 0.15 })
      );
      b.position.set((col - row / 2) * 0.115, 0.99, -0.9 - row * 0.1);
      g.add(b);
      idx++;
    }
  }
  const cueBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 })
  );
  cueBall.position.set(0, 0.99, 1.15);
  g.add(cueBall);
  // Suspended overhead brass pool lamp
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.28, metalness: 0.8 });
  const shade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 2.2), brass);
  shade.position.set(0, 2.55, 0);
  const bulbGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 2.0),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide })
  );
  bulbGlow.rotation.x = Math.PI / 2;
  bulbGlow.position.set(0, 2.43, 0);
  g.add(shade, bulbGlow);
  return g;
}

function createArcadeCabinet(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1830, roughness: 0.48, metalness: 0.22 });
  const trimMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.86), bodyMat);
  lower.position.y = 0.575;
  lower.castShadow = true;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.95, 0.62), bodyMat);
  upper.position.set(0, 1.62, -0.12);
  upper.castShadow = true;
  const crt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.56),
    new THREE.MeshBasicMaterial({ color: accentHex })
  );
  crt.position.set(0, 1.54, 0.2);
  crt.rotation.x = -0.18;
  const marquee = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.06), trimMat);
  marquee.position.set(0, 2.02, 0.18);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.34), bodyMat);
  deck.position.set(0, 1.12, 0.36);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), trimMat);
  stick.position.set(-0.18, 1.2, 0.38);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), trimMat);
  knob.position.set(-0.18, 1.27, 0.38);
  g.add(lower, upper, crt, marquee, deck, stick, knob);
  return g;
}

function createArmchair(): THREE.Group {
  const g = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x167d89, roughness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x523120, roughness: 0.58 });
  const legGeo = new THREE.CylinderGeometry(0.04, 0.028, 0.18, 12);
  [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.36], [0.42, 0.36]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.09, lz);
    leg.castShadow = true;
    g.add(leg);
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.28, 0.92), fabricMat);
  base.position.y = 0.32;
  base.castShadow = true;
  base.receiveShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.64, 0.22), fabricMat);
  back.position.set(0, 0.74, -0.36);
  back.rotation.x = -0.12;
  back.castShadow = true;
  g.add(base, back);
  [-0.46, 0.46].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.9), fabricMat);
    arm.position.set(ax, 0.56, 0);
    arm.castShadow = true;
    g.add(arm);
  });
  return g;
}

function createStyledTree(scale = 1, tint = 0x2c7a4e): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3b28, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 10), trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  g.add(trunk);

  const leafA = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.78 });
  const leafB = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint).lerp(new THREE.Color('#66b97a'), 0.28),
    roughness: 0.72,
  });

  [
    [0, 2.65, 0, 1.35, 1.15, leafA],
    [-0.68, 2.25, 0.45, 0.85, 0.78, leafB],
    [0.65, 2.4, -0.35, 0.9, 0.8, leafB],
    [0.15, 3.45, 0.15, 0.88, 0.82, leafB],
  ].forEach(([cx, cy, cz, rx, ry, mat]) => {
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), mat as THREE.Material);
    p.position.set(cx as number, cy as number, cz as number);
    p.scale.set(rx as number, ry as number, rx as number);
    p.castShadow = true;
    g.add(p);
  });
  g.scale.setScalar(scale);
  return g;
}

export function createServerWorldScene(
  container: HTMLElement,
  serverName: string,
  selfMeta: { uid: string; displayName: string },
  initialDesign: ServerWorldDesign,
  callbacks: ServerWorldCallbacks
): ServerWorldController {
  const isSoftwareGl = detectSoftwareGl();
  let design: ServerWorldDesign = { ...DEFAULT_SERVER_WORLD_DESIGN, ...initialDesign };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#130d24');
  scene.fog = new THREE.FogExp2('#150f29', 0.0085);

  const w = Math.max(container.clientWidth, 320);
  const h = Math.max(container.clientHeight, 240);
  const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 220);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor('#130d24', 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Gradient Twilight Sky Dome (visible through glass patio doors & outside in estate)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d')!;
  const paintSky = (mood: WorldLightingMood) => {
    const g = skyCtx.createLinearGradient(0, 0, 0, 256);
    if (mood === 'daylight') {
      g.addColorStop(0, '#2c6ec9');
      g.addColorStop(0.5, '#6ca9f5');
      g.addColorStop(0.76, '#c7e3ff');
      g.addColorStop(1, '#dce9d5');
    } else if (mood === 'neon') {
      g.addColorStop(0, '#09021b');
      g.addColorStop(0.48, '#280f54');
      g.addColorStop(0.76, '#591c6e');
      g.addColorStop(1, '#120822');
    } else {
      g.addColorStop(0, '#09061a');
      g.addColorStop(0.48, '#1b1440');
      g.addColorStop(0.76, '#3f2859');
      g.addColorStop(1, '#140c24');
    }
    skyCtx.fillStyle = g;
    skyCtx.fillRect(0, 0, 64, 256);
  };
  paintSky(design.lightingMood);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(120, 24, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // Glowing Moon high above the villa estate
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 24, 20),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, fog: false })
  );
  moonMesh.position.set(28, 36, 72);
  scene.add(moonMesh);

  // Outdoor Starfield dome points
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 98;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = 14 + r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.55, transparent: true, opacity: 0.85, fog: false })
  );
  scene.add(starPoints);

  // Lighting rig scaled for the grand 2-story luxury villa
  const hemi = new THREE.HemisphereLight(0xc4b5fd, 0x3b2416, 0.95);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffe6cc, 1.45);
  keyLight.position.set(-14, 22, 16);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 85;
  keyLight.shadow.camera.left = -32;
  keyLight.shadow.camera.right = 32;
  keyLight.shadow.camera.top = 34;
  keyLight.shadow.camera.bottom = -28;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const tvGlowLight = new THREE.PointLight(design.accentColor, 5.2, 26, 1.4);
  tvGlowLight.position.set(0, 4.2, -HALL_HALF_D + 3.2);
  scene.add(tvGlowLight);

  const lampPointLight = new THREE.PointLight(0xffcf87, 3.0, 14, 1.6);
  lampPointLight.position.set(-14.8, 2.4, -6.2);
  scene.add(lampPointLight);

  const hearthLight = new THREE.PointLight(0xff8c38, 4.6, 15, 1.5);
  hearthLight.position.set(-15.8, 1.4, -3.8);
  scene.add(hearthLight);

  const snackPendantLight = new THREE.PointLight(0xffdca0, 3.6, 16, 1.5);
  snackPendantLight.position.set(13.8, 4.6, -5.8);
  scene.add(snackPendantLight);

  const gamesGlowLight = new THREE.PointLight(0x34d399, 2.6, 12, 1.6);
  gamesGlowLight.position.set(-12.8, 3.2, 7.6);
  scene.add(gamesGlowLight);

  const poolGlowLight = new THREE.PointLight(0x22d3ee, 4.8, 22, 1.5);
  poolGlowLight.position.set(POOL_CENTER_X, 1.6, POOL_CENTER_Z);
  scene.add(poolGlowLight);

  const firePointLight = new THREE.PointLight(0xff8c38, 5.2, 18, 1.5);
  firePointLight.position.set(FIRE_X, 1.6, FIRE_Z);
  scene.add(firePointLight);

  // Interactive objects & walkable surfaces for raycasting
  const interactables: InteractableEntry[] = [];
  const walkableFloors: THREE.Object3D[] = [];

  // -------------------- GRAND VILLA GROUND FLOOR & WALLS --------------------
  const floorPreset = WORLD_FLOOR_PRESETS.find((f) => f.id === design.floorTone) ?? WORLD_FLOOR_PRESETS[0];
  let floorPbr = createWoodPbrTextures(floorPreset.base, floorPreset.grain, 9.0, 7.0);
  floorPbr.map.anisotropy = maxAniso;
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorPbr.map,
    bumpMap: floorPbr.bumpMap,
    bumpScale: 0.018,
    roughness: 0.56,
    metalness: 0.05,
  });
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), floorMat);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.receiveShadow = true;
  scene.add(hallFloor);
  walkableFloors.push(hallFloor);

  // Walls with customizable wainscoting texture
  let wallTex = createWallTexture(design.wallColor, design.wainscotColor, design.furniture.starryWalls);
  wallTex.anisotropy = maxAniso;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88, metalness: 0.02 });

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), wallMat);
  backWall.position.set(0, HALL_H / 2, -HALL_HALF_D);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL_D, HALL_H), wallMat);
  leftWall.position.set(-HALL_HALF_W, HALL_H / 2, 0);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.receiveShadow = true;
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL_D, HALL_H), wallMat);
  rightWall.position.set(HALL_HALF_W, HALL_H / 2, 0);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.receiveShadow = true;
  scene.add(rightWall);

  // Exterior villa stucco shell around the sides & back so outside camera views look gorgeous
  const exteriorMat = new THREE.MeshStandardMaterial({ color: 0x261f36, roughness: 0.82 });
  const extBack = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 0.6, HALL_H + 0.5, 0.3), exteriorMat);
  extBack.position.set(0, HALL_H / 2, -HALL_HALF_D - 0.16);
  const extLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, HALL_H + 0.5, HALL_D + 0.6), exteriorMat);
  extLeft.position.set(-HALL_HALF_W - 0.16, HALL_H / 2, 0);
  const extRight = new THREE.Mesh(new THREE.BoxGeometry(0.3, HALL_H + 0.5, HALL_D + 0.6), exteriorMat);
  extRight.position.set(HALL_HALF_W + 0.16, HALL_H / 2, 0);
  scene.add(extBack, extLeft, extRight);

  // South Panoramic Glass Patio Facade with WIDE OPEN 10.8m center doorway
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x181826, roughness: 0.32, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9e8ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.05,
    reflectivity: 0.7,
  });
  const sideWallW = (HALL_W - DOOR_HALF_W * 2) / 2;
  const cornerW = 2.6;
  const winW = sideWallW - cornerW;
  const lintelH = 2.2;
  const doorH = HALL_H - lintelH;

  // Solid outer corner piers + low sill wall under side panoramic windows + top lintel
  const leftPier = new THREE.Mesh(new THREE.BoxGeometry(cornerW, HALL_H, 0.32), wallMat);
  leftPier.position.set(-HALL_HALF_W + cornerW / 2, HALL_H / 2, HALL_HALF_D);
  const rightPier = new THREE.Mesh(new THREE.BoxGeometry(cornerW, HALL_H, 0.32), wallMat);
  rightPier.position.set(HALL_HALF_W - cornerW / 2, HALL_H / 2, HALL_HALF_D);
  const southLintel = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 0.4, lintelH, 0.36), wallMat);
  southLintel.position.set(0, HALL_H - lintelH / 2, HALL_HALF_D);
  scene.add(leftPier, rightPier, southLintel);

  [-1, 1].forEach((side) => {
    const wx = side * (DOOR_HALF_W + winW / 2);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.65, 0.3), wallMat);
    sill.position.set(wx, 0.325, HALL_HALF_D);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, doorH - 0.65, 0.06), glassMat);
    pane.position.set(wx, 0.65 + (doorH - 0.65) / 2, HALL_HALF_D);
    scene.add(sill, pane);
    // Vertical black steel mullions
    for (let i = 1; i <= 2; i++) {
      const mx = side * (DOOR_HALF_W + (winW / 3) * i);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH, 0.24), frameMat);
      mullion.position.set(mx, doorH / 2, HALL_HALF_D);
      scene.add(mullion);
    }
  });

  // Doorway steel frame & slid-open glass doors
  [-DOOR_HALF_W, DOOR_HALF_W].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, doorH, 0.38), frameMat);
    post.position.set(px, doorH / 2, HALL_HALF_D);
    scene.add(post);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W * 2 + 0.3, 0.2, 0.4), frameMat);
  doorHeader.position.set(0, doorH, HALL_HALF_D);
  scene.add(doorHeader);
  [-DOOR_HALF_W - 1.4, DOOR_HALF_W + 1.4].forEach((gx) => {
    const gPane = new THREE.Mesh(new THREE.BoxGeometry(2.8, doorH - 0.1, 0.06), glassMat);
    gPane.position.set(gx, doorH / 2, HALL_HALF_D + 0.26);
    scene.add(gPane);
  });

  // Architectural Ceiling with Wood Beams, Panoramic Skylight & Recessed Warm Lights
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x120b1f, roughness: 0.94 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = HALL_H;
  scene.add(ceiling);

  const skylightGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshBasicMaterial({ color: 0x261e44 })
  );
  skylightGlow.rotation.x = Math.PI / 2;
  skylightGlow.position.set(0, HALL_H - 0.04, 1.2);
  scene.add(skylightGlow);

  const beamMat = new THREE.MeshStandardMaterial({ color: 0x3b2419, roughness: 0.72 });
  for (let bz = -11; bz <= 11; bz += 4.4) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, 0.32, 0.36), beamMat);
    beam.position.set(0, HALL_H - 0.16, bz);
    scene.add(beam);
  }
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 1.2, 0.42, HALL_D + 1.2), exteriorMat);
  roofTrim.position.set(0, HALL_H + 0.22, 0);
  scene.add(roofTrim);

  // Subtle recessed warm ceiling downlights
  const puckMat = new THREE.MeshBasicMaterial({ color: 0xffe8b6 });
  for (const px of [-12, -5, 5, 12]) {
    for (const pz of [-9, -2, 5, 11]) {
      const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), puckMat);
      puck.position.set(px, HALL_H - 0.05, pz);
      scene.add(puck);
    }
  }

  // Acoustic walnut wood slat panels flanking the giant cinema screen
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x4f301e, roughness: 0.65 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, HALL_H - 0.8, 0.1), slatMat);
      slat.position.set(side * (8.4 + i * 0.42), HALL_H / 2 - 0.1, -HALL_HALF_D + 0.08);
      scene.add(slat);
    }
  }

  // Grand Woven Lounge Rug framing the two-row cinema lounge
  let rugTex = createCozyWovenRugTexture(design.rugColor);
  rugTex.anisotropy = maxAniso;
  const rugMat = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95, metalness: 0.0 });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.035, 9.6), rugMat);
  rug.position.set(0, 0.018, -2.0);
  rug.receiveShadow = true;
  scene.add(rug);
  walkableFloors.push(rug);

  // -------------------- GIANT UNOBSTRUCTED 3D CINEMA STAGE --------------------
  const stageDais = new THREE.Mesh(
    new THREE.BoxGeometry(16.8, 0.28, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x261835, roughness: 0.52, metalness: 0.12 })
  );
  stageDais.position.set(0, 0.14, -HALL_HALF_D + 1.4);
  stageDais.receiveShadow = true;
  scene.add(stageDais);

  const screenLedMat = new THREE.MeshBasicMaterial({ color: design.accentColor });
  const stageLed = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.05, 0.05), screenLedMat);
  stageLed.position.set(0, 0.28, -HALL_HALF_D + 2.8);
  scene.add(stageLed);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1280;
  screenCanvas.height = 720;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenCanvasTex = new THREE.CanvasTexture(screenCanvas);
  screenCanvasTex.colorSpace = THREE.SRGBColorSpace;
  screenCanvasTex.anisotropy = maxAniso;
  let activeVideoTex: THREE.Texture | null = null;
  let activeVideoEl: HTMLVideoElement | null = null;
  let activeVideoMirrorCanvas: HTMLCanvasElement | null = null;
  let activeVideoMirrorCtx: CanvasRenderingContext2D | null = null;
  let activeVideoUsingMirror = false;
  let hasBlittedVideoFrame = false;
  let detachVideoListeners: (() => void) | null = null;
  let activeCanvasTex: THREE.CanvasTexture | null = null;

  const blitVideoFrame = (force = false) => {
    if (!activeVideoUsingMirror || !activeVideoEl || !activeVideoMirrorCanvas || !activeVideoMirrorCtx || !activeVideoTex) {
      return;
    }
    const v = activeVideoEl;
    if (v.readyState < 2 || v.videoWidth <= 0 || v.videoHeight <= 0) {
      return;
    }
    // Keep the last decoded frame frozen while paused unless a seek/load explicitly requested a refresh
    if (!force && v.paused && hasBlittedVideoFrame) {
      return;
    }
    const maxW = 1280;
    const maxH = 720;
    const scale = Math.min(1, maxW / v.videoWidth, maxH / v.videoHeight);
    const targetW = Math.max(2, Math.round(v.videoWidth * scale));
    const targetH = Math.max(2, Math.round(v.videoHeight * scale));
    if (activeVideoMirrorCanvas.width !== targetW || activeVideoMirrorCanvas.height !== targetH) {
      activeVideoMirrorCanvas.width = targetW;
      activeVideoMirrorCanvas.height = targetH;
    }
    try {
      activeVideoMirrorCtx.drawImage(v, 0, 0, targetW, targetH);
      hasBlittedVideoFrame = true;
      activeVideoTex.needsUpdate = true;
    } catch {
      // Fallback to direct VideoTexture if cross-origin stream restricts canvas draw
      activeVideoUsingMirror = false;
      activeVideoTex.dispose();
      const vt = new THREE.VideoTexture(v);
      vt.colorSpace = THREE.SRGBColorSpace;
      activeVideoTex = vt;
      screenDisplayMat.map = vt;
      screenDisplayMat.needsUpdate = true;
    }
  };

  const cleanupVideoAttachment = () => {
    if (detachVideoListeners) {
      detachVideoListeners();
      detachVideoListeners = null;
    }
    activeVideoEl = null;
    activeVideoUsingMirror = false;
    hasBlittedVideoFrame = false;
    if (activeVideoTex) {
      activeVideoTex.dispose();
      activeVideoTex = null;
    }
    activeVideoMirrorCanvas = null;
    activeVideoMirrorCtx = null;
  };

  const screenFrame = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 7.7, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x0b0812, roughness: 0.28, metalness: 0.7 })
  );
  screenFrame.position.set(0, 4.25, -HALL_HALF_D + 0.2);
  screenFrame.castShadow = true;
  scene.add(screenFrame);

  // Twin 3D Floorstanding Studio Speaker Towers flanking the Cinema Stage
  const speakerWooferMeshes: THREE.Mesh[] = [];
  const speakerWaveRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  const speakerLedMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  let speakerEnergyTarget = 0;
  let speakerEnergyCurrent = 0;
  let speakerIsPlaying = false;

  const speakerCabMat = new THREE.MeshStandardMaterial({
    color: 0x16141f,
    roughness: 0.38,
    metalness: 0.28,
  });
  const speakerTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a853,
    roughness: 0.3,
    metalness: 0.72,
  });
  const speakerConeMat = new THREE.MeshStandardMaterial({
    color: 0x0b0a10,
    roughness: 0.65,
    metalness: 0.2,
  });

  ([-7.65, 7.65] as const).forEach((sx, idx) => {
    const tower = new THREE.Group();
    tower.position.set(sx, 0.28, -HALL_HALF_D + 1.55);
    tower.rotation.y = idx === 0 ? 0.24 : -0.24;

    // Base plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.14, 1.04),
      new THREE.MeshStandardMaterial({ color: 0x0c0a12, roughness: 0.45, metalness: 0.45 })
    );
    plinth.position.y = 0.07;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    tower.add(plinth);

    // Main cabinet
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.55, 0.84), speakerCabMat);
    cabinet.position.y = 1.42;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    tower.add(cabinet);

    // Subtle brass side accent strips
    ([-0.485, 0.485] as const).forEach((bx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.5, 0.06), speakerTrimMat);
      strip.position.set(bx, 1.42, 0.41);
      tower.add(strip);
    });

    // Top glowing acoustic bar
    const topLed = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.04), speakerLedMat);
    topLed.position.set(0, 2.58, 0.425);
    tower.add(topLed);

    // Dual woofers (low + mid) + tweeter dome
    const driverSpecs = [
      { y: 0.85, r: 0.34, isWoofer: true },
      { y: 1.66, r: 0.28, isWoofer: true },
      { y: 2.24, r: 0.13, isWoofer: false },
    ];
    for (const d of driverSpecs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.028, 10, 28), speakerLedMat);
      ring.position.set(0, d.y, 0.425);
      tower.add(ring);

      const cone = new THREE.Mesh(
        new THREE.CircleGeometry(d.r - 0.01, 24),
        speakerConeMat
      );
      cone.position.set(0, d.y, 0.428);
      tower.add(cone);

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(d.r * 0.32, 14, 10),
        d.isWoofer ? speakerTrimMat : speakerLedMat
      );
      cap.scale.set(1, 1, 0.45);
      cap.position.set(0, d.y, 0.432);
      tower.add(cap);

      if (d.isWoofer) speakerWooferMeshes.push(cone, cap);
    }

    // Subtle expanding 3D acoustic wave rings when playing
    for (let w = 0; w < 2; w++) {
      const wMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xa855f7 : 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const wRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.02, 8, 32), wMat);
      wRing.position.set(0, 1.32, 0.55);
      wRing.visible = false;
      tower.add(wRing);
      speakerWaveRings.push({ mesh: wRing, mat: wMat, phase: w * 0.5 + idx * 0.18 });
    }

    scene.add(tower);
    interactables.push({
      object: cabinet,
      label: 'Click to open 3D Villa Speaker & Music',
      action: () => callbacks.onOpenSpeaker?.(),
    });
  });

  // Gold marquee outer bezels
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c76b,
    emissive: 0xd99b26,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.8,
  });
  const topBezel = new THREE.Mesh(new THREE.BoxGeometry(13.85, 0.1, 0.26), goldMat);
  topBezel.position.set(0, 8.13, -HALL_HALF_D + 0.22);
  const botBezel = new THREE.Mesh(new THREE.BoxGeometry(13.85, 0.1, 0.26), goldMat);
  botBezel.position.set(0, 0.4, -HALL_HALF_D + 0.22);
  scene.add(topBezel, botBezel);

  // Crisp, completely unobstructed 13.2m x 7.4m cinema video surface (no cone or bulbs in front!)
  const screenDisplayMat = new THREE.MeshBasicMaterial({ map: screenCanvasTex });
  // Depth-tested alpha-0 cutout material used when a 3D CSS embed iframe sits underneath the WebGL canvas,
  // allowing foreground avatars, sofas, and architecture to naturally occlude the movie screen.
  const screenCutoutMat = new THREE.ShaderMaterial({
    vertexShader: `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
      }
    `,
    blending: THREE.NoBlending,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    toneMapped: false,
  });
  let embedScreenActive = design.tvState.mode === 'embed';
  const screenDisplay: THREE.Mesh<THREE.PlaneGeometry, THREE.Material> = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 7.4),
    screenDisplayMat as THREE.Material
  );
  screenDisplay.position.set(0, 4.25, -HALL_HALF_D + 0.33);
  scene.add(screenDisplay);

  interactables.push({
    object: screenDisplay,
    label: 'Click to open Voskchat 3D Cinema',
    action: () => callbacks.onOpenCinema?.(),
  });

  // Animated Plush Velvet Theater Curtains flanking the giant screen cleanly outside the picture
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x5c183c, roughness: 0.92, metalness: 0.04 });
  const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.5, 8.0, 0.24), curtainMat);
  leftCurtain.position.set(-7.15, 4.25, -HALL_HALF_D + 0.42);
  const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.5, 8.0, 0.24), curtainMat);
  rightCurtain.position.set(7.15, 4.25, -HALL_HALF_D + 0.42);
  scene.add(leftCurtain, rightCurtain);

  // Ceiling Projector fixture (no additive purple cone over the video!)
  const projectorBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.28, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x1e1a2b, roughness: 0.35, metalness: 0.6 })
  );
  projectorBody.position.set(0, HALL_H - 0.55, 2.2);
  const projLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.14, 16),
    new THREE.MeshBasicMaterial({ color: 0xf3e8ff })
  );
  projLens.rotation.x = Math.PI / 2;
  projLens.position.set(0, HALL_H - 0.55, 1.88);
  scene.add(projectorBody, projLens);

  // -------------------- GRAND HALL CINEMA SEATING --------------------
  const sofaBuilt = createUShapedSectional(design.sofaColor);
  scene.add(sofaBuilt.group);
  interactables.push({
    object: sofaBuilt.group,
    label: 'Click to sit on Front Sofa',
    action: () => moveToSeatGroup(SEATS.slice(0, 5)),
  });

  // Second plush cinema sofa row facing the giant screen
  const rearSofa = createStraightSofa(5.4, sofaBuilt.fabricMat);
  rearSofa.position.set(0, 0, 1.6);
  rearSofa.rotation.y = Math.PI;
  scene.add(rearSofa);
  interactables.push({
    object: rearSofa,
    label: 'Click to sit on Rear Cinema Sofa',
    action: () => moveToSeatGroup(SEATS.slice(5, 8)),
  });

  // Coffee table in front of sectional with Popcorn Bucket + Glowing Candle
  const coffeeTableGroup = new THREE.Group();
  const tableTopMat = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.36, metalness: 0.08 });
  const legMatDark = new THREE.MeshStandardMaterial({ color: 0x1a1724, roughness: 0.4, metalness: 0.55 });
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.35), tableTopMat);
  cTop.position.set(0, 0.46, -5.2);
  cTop.castShadow = true;
  cTop.receiveShadow = true;
  coffeeTableGroup.add(cTop);
  [[-1.38, -5.72], [1.38, -5.72], [-1.38, -4.68], [1.38, -4.68]].forEach(([lx, lz]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.46, 10), legMatDark);
    l.position.set(lx, 0.23, lz);
    l.castShadow = true;
    coffeeTableGroup.add(l);
  });
  const popcorn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.11, 0.28, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 })
  );
  popcorn.position.set(-0.58, 0.64, -5.2);
  const popTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 })
  );
  popTop.scale.set(1, 0.45, 1);
  popTop.position.set(-0.58, 0.78, -5.2);
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.85 })
  );
  candle.position.set(0.68, 0.57, -5.2);
  coffeeTableGroup.add(popcorn, popTop, candle);
  scene.add(coffeeTableGroup);

  // Armchairs (2 flanking cinema lounge + 2 cozy fireplace reading chairs)
  const armchairsGroup = new THREE.Group();
  const cLeft = createArmchair();
  cLeft.position.set(-6.8, 0, -1.6);
  cLeft.rotation.y = Math.PI * 0.72;
  const cRight = createArmchair();
  cRight.position.set(6.8, 0, -1.6);
  cRight.rotation.y = -Math.PI * 0.72;
  const fpChair1 = createArmchair();
  fpChair1.position.set(-13.6, 0, -2.4);
  fpChair1.rotation.y = -Math.PI * 0.42;
  const fpChair2 = createArmchair();
  fpChair2.position.set(-13.6, 0, -5.2);
  fpChair2.rotation.y = -Math.PI * 0.58;
  armchairsGroup.add(cLeft, cRight, fpChair1, fpChair2);
  scene.add(armchairsGroup);
  [
    [cLeft, SEATS[8], 'Click to sit in Armchair'],
    [cRight, SEATS[9], 'Click to sit in Armchair'],
    [fpChair1, SEATS[10], 'Click to sit by Fireplace'],
    [fpChair2, SEATS[11], 'Click to sit by Fireplace'],
  ].forEach(([obj, seat, label]) => {
    interactables.push({
      object: obj as THREE.Object3D,
      label: label as string,
      action: () => moveToSeat(seat as SeatSpot),
    });
  });

  const ottomanGroup = new THREE.Group();
  const pouf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.58, 0.38, 22),
    new THREE.MeshStandardMaterial({ color: 0xc26c57, roughness: 0.9 })
  );
  pouf.position.set(-3.8, 0.19, -0.4);
  pouf.castShadow = true;
  ottomanGroup.add(pouf);
  scene.add(ottomanGroup);

  // -------------------- SECOND-FLOOR VIP MEZZANINE BALCONY & STAIRS --------------------
  const mezzSlab = new THREE.Mesh(
    new THREE.BoxGeometry(MEZZ_MAX_X - MEZZ_MIN_X, 0.34, MEZZ_MAX_Z - MEZZ_MIN_Z),
    new THREE.MeshStandardMaterial({ color: 0x3a261c, roughness: 0.58, metalness: 0.08 })
  );
  mezzSlab.position.set(
    (MEZZ_MIN_X + MEZZ_MAX_X) / 2,
    MEZZ_Y - 0.17,
    (MEZZ_MIN_Z + MEZZ_MAX_Z) / 2
  );
  mezzSlab.receiveShadow = true;
  mezzSlab.castShadow = true;
  scene.add(mezzSlab);
  walkableFloors.push(mezzSlab);

  const mezzTrim = new THREE.Mesh(
    new THREE.BoxGeometry(MEZZ_MAX_X - MEZZ_MIN_X + 0.06, 0.08, 0.14),
    goldMat
  );
  mezzTrim.position.set((MEZZ_MIN_X + MEZZ_MAX_X) / 2, MEZZ_Y - 0.04, MEZZ_MIN_Z);
  scene.add(mezzTrim);

  // Support columns under mezzanine placed wide outside the patio doors
  [-11.2, -6.2, 6.2, 11.4, 14.8].forEach((cx) => {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, MEZZ_Y - 0.3, 14),
      frameMat
    );
    col.position.set(cx, (MEZZ_Y - 0.3) / 2, MEZZ_MIN_Z + 0.25);
    col.castShadow = true;
    scene.add(col);
  });

  // Glass Balustrade Railings along balcony edge (opening cleanly at staircase!)
  const railGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.24,
    roughness: 0.1,
    metalness: 0.1,
  });
  const frontRailLen = STAIR_MIN_X - MEZZ_MIN_X;
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(frontRailLen, 1.0, 0.06), railGlassMat);
  frontGlass.position.set(MEZZ_MIN_X + frontRailLen / 2, MEZZ_Y + 0.5, MEZZ_MIN_Z + 0.08);
  const frontCap = new THREE.Mesh(new THREE.BoxGeometry(frontRailLen, 0.08, 0.14), frameMat);
  frontCap.position.set(MEZZ_MIN_X + frontRailLen / 2, MEZZ_Y + 1.02, MEZZ_MIN_Z + 0.08);
  const westRailGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.0, MEZZ_MAX_Z - MEZZ_MIN_Z),
    railGlassMat
  );
  westRailGlass.position.set(MEZZ_MIN_X + 0.08, MEZZ_Y + 0.5, (MEZZ_MIN_Z + MEZZ_MAX_Z) / 2);
  const westRailCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, MEZZ_MAX_Z - MEZZ_MIN_Z),
    frameMat
  );
  westRailCap.position.set(MEZZ_MIN_X + 0.08, MEZZ_Y + 1.02, (MEZZ_MIN_Z + MEZZ_MAX_Z) / 2);
  scene.add(frontGlass, frontCap, westRailGlass, westRailCap);

  // Two VIP Balcony Sofas overlooking the giant screen + glass coffee table
  const balcSofaL = createStraightSofa(3.8, sofaBuilt.fabricMat);
  balcSofaL.position.set(-5.3, MEZZ_Y, 10.7);
  balcSofaL.rotation.y = Math.PI;
  const balcSofaR = createStraightSofa(3.8, sofaBuilt.fabricMat);
  balcSofaR.position.set(2.5, MEZZ_Y, 10.7);
  balcSofaR.rotation.y = Math.PI;
  const balcTable = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.08, 1.0),
    new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45, roughness: 0.1 })
  );
  balcTable.position.set(-1.4, MEZZ_Y + 0.48, 9.8);
  scene.add(balcSofaL, balcSofaR, balcTable);
  interactables.push({
    object: balcSofaL,
    label: 'Click to sit on VIP Balcony Sofa',
    action: () => moveToSeatGroup(SEATS.slice(17, 19)),
  });
  interactables.push({
    object: balcSofaR,
    label: 'Click to sit on VIP Balcony Sofa',
    action: () => moveToSeatGroup(SEATS.slice(19, 21)),
  });

  // Grand 16-step Walnut/Marble Staircase climbing smoothly to East side of Balcony
  const marbleTopMat = new THREE.MeshStandardMaterial({ color: 0xece8e1, roughness: 0.22, metalness: 0.08 });
  const stepCount = 16;
  const stairW = STAIR_MAX_X - STAIR_MIN_X;
  const stairLen = STAIR_END_Z - STAIR_START_Z;
  const stepDepth = stairLen / stepCount;
  const stepRise = MEZZ_Y / stepCount;
  for (let i = 0; i < stepCount; i++) {
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(stairW, stepRise * 0.96, stepDepth + 0.04),
      i % 2 === 0 ? marbleTopMat : beamMat
    );
    tread.position.set(
      (STAIR_MIN_X + STAIR_MAX_X) / 2,
      (i + 0.5) * stepRise,
      STAIR_START_Z + (i + 0.5) * stepDepth
    );
    tread.castShadow = true;
    tread.receiveShadow = true;
    scene.add(tread);
    walkableFloors.push(tread);
  }
  const stairAngle = Math.atan2(MEZZ_Y, stairLen);
  const stairHyp = Math.hypot(MEZZ_Y, stairLen);
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, stairHyp), goldMat);
  stairRail.position.set(STAIR_MIN_X + 0.06, MEZZ_Y / 2 + 0.98, (STAIR_START_Z + STAIR_END_Z) / 2);
  stairRail.rotation.x = -stairAngle;
  scene.add(stairRail);

  // -------------------- WEST WING: STONE FIREPLACE, LIBRARY, VINYL & KITTY --------------------
  const hearthGroup = new THREE.Group();
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x4b4852, roughness: 0.9 });
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, HALL_H - 0.1, 3.6), stoneDarkMat);
  chimney.position.set(-HALL_HALF_W + 0.58, (HALL_H - 0.1) / 2, -3.8);
  chimney.castShadow = true;
  const firebox = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.5, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x16121c, roughness: 0.95 })
  );
  firebox.position.set(-HALL_HALF_W + 0.82, 0.9, -3.8);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.16, 4.1), beamMat);
  mantel.position.set(-HALL_HALF_W + 0.68, 2.05, -3.8);
  const hearthPad = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 4.2), marbleTopMat);
  hearthPad.position.set(-HALL_HALF_W + 0.9, 0.06, -3.8);
  const hearthFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.95, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa63d })
  );
  hearthFlame.position.set(-HALL_HALF_W + 0.98, 0.62, -3.8);
  const hearthCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.62, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  hearthCore.position.set(-HALL_HALF_W + 1.0, 0.48, -3.8);
  const hearthArt = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.8, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.45 })
  );
  hearthArt.position.set(-HALL_HALF_W + 1.15, 3.65, -3.8);
  hearthGroup.add(chimney, firebox, mantel, hearthPad, hearthFlame, hearthCore, hearthArt);
  scene.add(hearthGroup);

  // Two Tall Bookshelves flanking the Fireplace
  const bookshelfGroup = new THREE.Group();
  const shelfWood = new THREE.MeshStandardMaterial({ color: 0x523426, roughness: 0.6 });
  const buildBookshelfUnit = (zPos: number) => {
    const unit = new THREE.Group();
    const bsBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 0.08), shelfWood);
    bsBack.position.set(0, 1.9, -0.22);
    unit.add(bsBack);
    [-1.36, 0, 1.36].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.8, 0.5), shelfWood);
      side.position.set(sx, 1.9, 0);
      side.castShadow = true;
      unit.add(side);
    });
    [0.12, 0.84, 1.56, 2.28, 3.0, 3.74].forEach((sy) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.07, 0.5), shelfWood);
      sh.position.set(0, sy, 0);
      unit.add(sh);
    });
    const bookColors = [0xc4b5fd, 0xf9a8d4, 0x93c5fd, 0xfde68a, 0x6ee7b7, 0xfdba74];
    [0.15, 0.87, 1.59, 2.31, 3.03].forEach((baseY, rIdx) => {
      for (let i = 0; i < 12; i++) {
        const bh = 0.36 + ((i + rIdx) % 3) * 0.08;
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, bh, 0.28),
          new THREE.MeshStandardMaterial({ color: bookColors[(i + rIdx * 2) % bookColors.length], roughness: 0.72 })
        );
        bk.position.set(-1.1 + i * 0.2, baseY + bh / 2, 0.02);
        unit.add(bk);
      }
    });
    unit.position.set(-HALL_HALF_W + 0.36, 0, zPos);
    unit.rotation.y = Math.PI / 2;
    return unit;
  };
  bookshelfGroup.add(buildBookshelfUnit(1.6), buildBookshelfUnit(-8.6));
  scene.add(bookshelfGroup);

  // Interactive Vinyl Record Player
  let vinylSpinning = true;
  const vinylGroup = new THREE.Group();
  const vinylStand = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.82, 0.74),
    new THREE.MeshStandardMaterial({ color: 0x5d3926, roughness: 0.5 })
  );
  vinylStand.position.y = 0.41;
  vinylStand.castShadow = true;
  const deckBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.08, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x1b1628, roughness: 0.3, metalness: 0.45 })
  );
  deckBase.position.set(0, 0.86, 0);
  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.015, 28),
    new THREE.MeshStandardMaterial({ color: 0x0b0b12, roughness: 0.22, metalness: 0.65 })
  );
  vinylDisc.position.set(-0.06, 0.91, 0);
  const vinylLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.018, 18),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 })
  );
  vinylDisc.add(vinylLabel);
  vinylGroup.add(vinylStand, deckBase, vinylDisc);
  vinylGroup.position.set(-15.6, 0, -0.6);
  vinylGroup.rotation.y = Math.PI / 2;
  scene.add(vinylGroup);
  interactables.push({
    object: vinylGroup,
    label: 'Click Vinyl Player to toggle spin',
    action: () => {
      vinylSpinning = !vinylSpinning;
      callbacks.onInteractNotice?.(vinylSpinning ? 'Vinyl spinning · Cozy beats' : 'Vinyl paused', '🎵');
    },
  });

  // Floor Lamp (Click to cycle lighting mood!)
  const lampGroup = new THREE.Group();
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0x262030, roughness: 0.38, metalness: 0.6 })
  );
  lampBase.position.set(-14.8, 0.03, -6.2);
  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.034, 2.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x2c2438, roughness: 0.35, metalness: 0.7 })
  );
  lampPole.position.set(-14.8, 1.22, -6.2);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.44, 0.48, 22, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xfff3dc,
      emissive: 0xffc87a,
      emissiveIntensity: 0.75,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  lampShade.position.set(-14.8, 2.4, -6.2);
  lampGroup.add(lampBase, lampPole, lampShade);
  scene.add(lampGroup);
  interactables.push({
    object: lampGroup,
    label: 'Click Lamp to change Lighting Mood',
    action: () => {
      const order: WorldLightingMood[] = ['cozy', 'cinema', 'daylight', 'neon'];
      const next = order[(order.indexOf(design.lightingMood) + 1) % order.length];
      callbacks.onCycleMood?.(next);
      callbacks.onInteractNotice?.(`Lighting: ${next}`, '💡');
    },
  });

  // Adorable Interactive Sleepy Kitty
  let kittyHappyTimer = 0;
  const kittyGroup = new THREE.Group();
  const cushion = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.13, 14, 28),
    new THREE.MeshStandardMaterial({ color: 0xe89ec0, roughness: 0.9 })
  );
  cushion.rotation.x = Math.PI / 2;
  cushion.position.y = 0.12;
  cushion.castShadow = true;
  const innerBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.4, 0.09, 20),
    new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.95 })
  );
  innerBed.position.y = 0.06;
  const fur = new THREE.MeshStandardMaterial({ color: 0xfaf7ff, roughness: 0.8 });
  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), fur);
  catBody.scale.set(1.25, 0.74, 0.95);
  catBody.position.set(-0.02, 0.2, 0);
  const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), fur);
  catHead.position.set(0.18, 0.25, 0.06);
  const cEarGeo = new THREE.ConeGeometry(0.05, 0.1, 6);
  const ce1 = new THREE.Mesh(cEarGeo, fur);
  ce1.position.set(-0.05, 0.12, 0.02);
  const ce2 = new THREE.Mesh(cEarGeo, fur);
  ce2.position.set(0.05, 0.12, 0.02);
  catHead.add(ce1, ce2);
  const catTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.26, 6, 8), fur);
  catTail.position.set(-0.28, 0.22, 0.08);
  catTail.rotation.z = Math.PI * 0.35;
  kittyGroup.add(cushion, innerBed, catBody, catHead, catTail);
  kittyGroup.position.set(-10.8, 0, 1.4);
  scene.add(kittyGroup);
  interactables.push({
    object: kittyGroup,
    label: 'Click Kitty to pet',
    action: () => {
      kittyHappyTimer = 2.0;
      callbacks.onInteractNotice?.('Mrrrow! Kitty loves pets', '❤️');
    },
  });

  // -------------------- SOUTH-WEST GAMES WING: BILLIARDS & ARCADE --------------------
  const poolTable = createPoolTable();
  poolTable.position.set(-12.8, 0, 7.6);
  scene.add(poolTable);
  interactables.push({
    object: poolTable,
    label: 'Click Billiards Table to shoot',
    action: () => callbacks.onInteractNotice?.('Nice break shot!', '🎱'),
  });

  const arcade1 = createArcadeCabinet(0x22d3ee);
  arcade1.position.set(-17.1, 0, 6.0);
  arcade1.rotation.y = Math.PI / 2;
  const arcade2 = createArcadeCabinet(0xe879f9);
  arcade2.position.set(-17.1, 0, 8.2);
  arcade2.rotation.y = Math.PI / 2;
  scene.add(arcade1, arcade2);
  [arcade1, arcade2].forEach((cab) => {
    interactables.push({
      object: cab,
      label: 'Click Arcade Cabinet to play',
      action: () => callbacks.onInteractNotice?.('Insert coin · High score!', '🕹️'),
    });
  });

  // -------------------- EAST WING: GOURMET KITCHEN, MARBLE ISLAND & DINING --------------------
  const snackGroup = new THREE.Group();
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x3f2920, roughness: 0.48 });
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.98, 6.0), counterMat);
  counterBase.position.set(14.0, 0.49, -5.8);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 6.25), marbleTopMat);
  counterTop.position.set(13.95, 1.02, -5.8);
  counterTop.castShadow = true;
  snackGroup.add(counterBase, counterTop);

  // Back Kitchen Cabinetry Wall, Stainless Fridge & Espresso Machine
  const backCab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.96, 8.2), counterMat);
  backCab.position.set(17.15, 0.48, -5.8);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 8.3), marbleTopMat);
  backTop.position.set(17.15, 1.0, -5.8);
  const upperCab = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 6.2), counterMat);
  upperCab.position.set(17.3, 2.75, -5.0);
  const fridge = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 2.45, 1.35),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })
  );
  fridge.position.set(17.1, 1.225, -9.1);
  fridge.castShadow = true;
  const espresso = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.48, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.28, metalness: 0.72 })
  );
  espresso.position.set(17.1, 1.28, -5.4);
  snackGroup.add(backCab, backTop, upperCab, fridge, espresso);

  // 5 Kitchen Island Bar Stools matching SEATS[12..16]
  [-8.2, -7.0, -5.8, -4.6, -3.4].forEach((sz, idx) => {
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.66, 10), legMatDark);
    sPost.position.set(12.6, 0.33, sz);
    const sSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.24, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.72 })
    );
    sSeat.position.set(12.6, 0.68, sz);
    sSeat.castShadow = true;
    snackGroup.add(sPost, sSeat);
    interactables.push({
      object: sSeat,
      label: 'Click to sit at Bar',
      action: () => moveToSeat(SEATS[12 + idx]),
    });
  });

  // Illuminated Back-Bar Bottle Shelves behind Marco the Bartender
  const bottleColors = [0xfb923c, 0x34d399, 0xc084fc, 0xfde047, 0x38bdf8, 0xf472b6, 0xfacc15];
  const shelfBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.05, 4.6),
    new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.4 })
  );
  shelfBar.position.set(17.25, 1.85, -5.8);
  const shelfGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.04, 4.4),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  shelfGlow.position.set(17.12, 1.88, -5.8);
  snackGroup.add(shelfBar, shelfGlow);
  bottleColors.forEach((col, i) => {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.22, roughness: 0.18 })
    );
    bottle.position.set(17.22, 2.04, -7.4 + i * 0.52);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.05, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3 })
    );
    neck.position.set(17.22, 2.26, -7.4 + i * 0.52);
    snackGroup.add(bottle, neck);
  });

  // Clickable Neon Bar Counter surface opens Marco's Bar Menu
  const barOrderZone = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.24, 5.4),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
  );
  barOrderZone.position.set(13.95, 1.16, -5.8);
  snackGroup.add(barOrderZone);
  interactables.push({
    object: barOrderZone,
    label: 'Click to order drinks from Marco',
    action: () => callbacks.onOpenBar?.(),
  });

  // Shared soft contact shadow texture for NPC + Player avatars
  const contactShadowTex = createContactShadowTexture();

  // NPC Bartender "Marco" standing behind the Marble Bar
  const marcoRig = createChibiAvatar('Marco · Bartender', '#1e1b2e', '#2b1b17', contactShadowTex);
  applyCharacterToRig(marcoRig, {
    id: 'marco',
    name: 'Marco',
    tagline: 'Head Bartender',
    emoji: '🍸',
    outfitHex: '#1f2937',
    hairHex: '#2b1b17',
    skinHex: '#e6b18f',
    pantsHex: '#0f172a',
    shoeHex: '#111827',
    hairStyle: 'swoop',
    accessory: 'none',
  });
  // Crisp crimson bow tie + golden shaker for Marco
  const bowTie = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.07, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 })
  );
  bowTie.position.set(0, 0.88, 0.23);
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.36, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
  );
  apron.position.set(0, 0.58, 0.22);
  const shaker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.05, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.88 })
  );
  shaker.position.set(0.06, -0.3, 0.1);
  marcoRig.bodyGroup.add(bowTie, apron);
  marcoRig.rightArm.add(shaker);
  marcoRig.root.position.set(15.35, 0, -5.8);
  marcoRig.targetX = 15.35;
  marcoRig.targetZ = -5.8;
  marcoRig.targetY = 0;
  marcoRig.targetRotY = -Math.PI / 2;
  marcoRig.bubbleText = 'Welcome! Click me for drinks 🍸';
  scene.add(marcoRig.root);
  interactables.push({
    object: marcoRig.root,
    label: 'Click Marco to buy drinks & cocktails',
    action: () => callbacks.onOpenBar?.(),
  });

  // Glowing 3D Style Locker / Wardrobe beside the Lounge
  const lockerGroup = new THREE.Group();
  const lockerBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.55, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x261a3b, roughness: 0.42, metalness: 0.35 })
  );
  lockerBody.position.set(-16.2, 1.275, 4.2);
  lockerBody.castShadow = true;
  const lockerMirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 2.05, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x7c3aed, emissiveIntensity: 0.28, roughness: 0.1, metalness: 0.85 })
  );
  lockerMirror.position.set(-15.63, 1.32, 4.2);
  const lockerTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.08, 2.18),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 })
  );
  lockerTrim.position.set(-15.64, 2.55, 4.2);
  lockerGroup.add(lockerBody, lockerMirror, lockerTrim);
  scene.add(lockerGroup);
  interactables.push({
    object: lockerGroup,
    label: 'Click Locker to change character (10 styles)',
    action: () => callbacks.onOpenLocker?.(),
  });

  // 4 Warm Globe Pendants hanging over Kitchen Island
  [-8.0, -6.5, -5.1, -3.6].forEach((pz) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 4.4, 6), legMatDark);
    cord.position.set(14.0, HALL_H - 2.2, pz);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe4a8 })
    );
    globe.position.set(14.0, HALL_H - 4.45, pz);
    snackGroup.add(cord, globe);
  });

  // Modern Walnut Dining Table with 4 chairs
  const diningTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.5), tableTopMat);
  diningTop.position.set(9.8, 0.76, -9.6);
  diningTop.castShadow = true;
  snackGroup.add(diningTop);
  [[8.7, -10.2], [10.9, -10.2], [8.7, -9.0], [10.9, -9.0]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.74, 8), legMatDark);
    leg.position.set(lx, 0.37, lz);
    snackGroup.add(leg);
  });
  [[9.2, -10.65], [10.4, -10.65], [9.2, -8.55], [10.4, -8.55]].forEach(([cx, cz]) => {
    const ch = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.46, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.7 })
    );
    ch.position.set(cx, 0.23, cz);
    snackGroup.add(ch);
  });
  scene.add(snackGroup);

  // Indoor Lush Plants (including balcony palms!)
  const plantsGroup = new THREE.Group();
  [
    [-16.4, -11.8, 1.6],
    [16.4, -11.8, 1.65],
    [-16.2, 12.2, 1.4],
    [16.2, 12.2, 1.45],
    [-9.4, -11.6, 1.35],
    [9.4, -11.6, 1.35],
    [-10.4, 12.4, 1.2],
    [6.6, 12.4, 1.2],
  ].forEach(([px, pz, sc], i) => {
    const p = createPottedPlant(sc);
    p.position.set(px, i >= 6 ? MEZZ_Y : 0, pz);
    plantsGroup.add(p);
  });
  scene.add(plantsGroup);

  // Warm Twinkling Fairy Lights ONLY along East/West high perimeter beams & outdoor pergola (clear of screen!)
  const bulbPerSide = 22;
  const totalBulbs = bulbPerSide * 3;
  const fairyMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.065, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe8a3 }),
    totalBulbs
  );
  const dummy = new THREE.Object3D();
  let bi = 0;
  // West beam
  for (let i = 0; i < bulbPerSide; i++) {
    const t = i / (bulbPerSide - 1);
    const z = -HALL_HALF_D + 2.2 + t * (HALL_D - 4.4);
    const sag = Math.abs(Math.sin(t * Math.PI * 5)) * 0.22;
    dummy.position.set(-HALL_HALF_W + 0.65, HALL_H - 0.65 - sag, z);
    dummy.updateMatrix();
    fairyMesh.setMatrixAt(bi++, dummy.matrix);
  }
  // East beam
  for (let i = 0; i < bulbPerSide; i++) {
    const t = i / (bulbPerSide - 1);
    const z = -HALL_HALF_D + 2.2 + t * (HALL_D - 4.4);
    const sag = Math.abs(Math.sin(t * Math.PI * 5)) * 0.22;
    dummy.position.set(HALL_HALF_W - 0.65, HALL_H - 0.65 - sag, z);
    dummy.updateMatrix();
    fairyMesh.setMatrixAt(bi++, dummy.matrix);
  }
  // Outdoor Pergola string lights
  for (let i = 0; i < bulbPerSide; i++) {
    const t = i / (bulbPerSide - 1);
    const x = -12.6 + t * 25.2;
    const sag = Math.abs(Math.sin(t * Math.PI * 4)) * 0.24;
    dummy.position.set(x, 3.85 - sag, HALL_HALF_D + 5.8);
    dummy.updateMatrix();
    fairyMesh.setMatrixAt(bi++, dummy.matrix);
  }
  fairyMesh.instanceMatrix.needsUpdate = true;
  scene.add(fairyMesh);

  // -------------------- MASSIVE RESORT BACKYARD COURTYARD (+Z) --------------------
  // Wide Outer Grass Terrain + Distant Rolling Hills silhouettes
  const grassTex = createGrassTexture();
  grassTex.repeat.set(8, 8);
  grassTex.anisotropy = maxAniso;
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.09, 28);
  lawn.receiveShadow = true;
  scene.add(lawn);
  walkableFloors.push(lawn);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x1e3531, roughness: 0.98 });
  [
    [-42, -5, 52, 24, 16],
    [40, -2, 54, 26, 18],
    [0, -10, 74, 20, 14],
    [-38, -8, -48, 26, 18],
    [36, -6, -46, 24, 16],
  ].forEach(([hx, hy, hz, rx, ry]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(rx, 16, 12), hillMat);
    hill.position.set(hx, hy, hz);
    hill.scale.set(1.2, ry / rx, 0.9);
    scene.add(hill);
  });

  // Covered Cedar Deck Terrace & Outdoor Pergola
  const deckPbr = createWoodPbrTextures('#784c30', '#52301c', 7.5, 2.8);
  deckPbr.map.anisotropy = maxAniso;
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.16, 6.4),
    new THREE.MeshStandardMaterial({
      map: deckPbr.map,
      bumpMap: deckPbr.bumpMap,
      bumpScale: 0.02,
      roughness: 0.72,
    })
  );
  deck.position.set(0, -0.06, HALL_HALF_D + 3.2);
  deck.receiveShadow = true;
  scene.add(deck);
  walkableFloors.push(deck);

  const pergolaMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1f, roughness: 0.75 });
  [-13.0, -6.5, 0, 6.5, 13.0].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.1, 0.28), pergolaMat);
    post.position.set(px, 2.05, HALL_HALF_D + 6.0);
    post.castShadow = true;
    scene.add(post);
  });
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.28, 0.34), pergolaMat);
  mainBeam.position.set(0, 4.1, HALL_HALF_D + 6.0);
  scene.add(mainBeam);
  for (let rx = -12.6; rx <= 12.6; rx += 1.8) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 6.6), pergolaMat);
    rafter.position.set(rx, 4.26, HALL_HALF_D + 3.2);
    scene.add(rafter);
  }

  // Outdoor Patio Lounge Sofa & Side Table under Pergola
  const patioSofa = createStraightSofa(3.6, new THREE.MeshStandardMaterial({ color: 0xe5e0d5, roughness: 0.85 }));
  patioSofa.position.set(-8.5, 0.02, HALL_HALF_D + 2.8);
  const patioTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.9), pergolaMat);
  patioTable.position.set(-8.5, 0.21, HALL_HALF_D + 4.3);
  scene.add(patioSofa, patioTable);

  // Stone Stepping Pavers Path from Deck to Pool & Firepit
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9fa3b0, roughness: 0.85 });
  [
    [0, 21.8], [-0.4, 23.4], [0.2, 25.0], [0.0, 26.8],
    [-1.8, 27.6], [2.0, 27.8], [3.6, 28.4], [5.2, 28.8],
  ].forEach(([sx, sz]) => {
    const paver = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.07, 8), stoneMat);
    paver.position.set(sx, -0.04, sz);
    paver.receiveShadow = true;
    scene.add(paver);
  });

  // Giant Resort Swimming Pool with Travertine Deck, Sun Loungers & Umbrellas
  const poolTex = createPoolWaterTexture();
  poolTex.repeat.set(2, 1.5);
  poolTex.anisotropy = maxAniso;
  const poolRimMat = new THREE.MeshStandardMaterial({ color: 0xdfd9ce, roughness: 0.58 });
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(POOL_W + 2.2, 0.16, POOL_D + 4.4), poolRimMat);
  poolRim.position.set(POOL_CENTER_X, -0.04, POOL_CENTER_Z + 1.2);
  poolRim.receiveShadow = true;
  scene.add(poolRim);
  walkableFloors.push(poolRim);

  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(POOL_W, POOL_D),
    new THREE.MeshStandardMaterial({
      map: poolTex,
      color: 0x38bdf8,
      emissive: 0x0891b2,
      emissiveIntensity: 0.54,
      roughness: 0.1,
      metalness: 0.22,
    })
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(POOL_CENTER_X, 0.05, POOL_CENTER_Z);
  scene.add(poolWater);
  interactables.push({
    object: poolWater,
    label: 'Click Resort Pool to splash & swim',
    action: () => {
      walkGoal = { x: POOL_CENTER_X, z: POOL_CENTER_Z };
      callbacks.onInteractNotice?.('Heading into the pool! 💦', '🏊');
    },
  });

  // Pink Inflatable Pool Donut Float
  const poolFloat = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.24, 12, 24),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.28 })
  );
  poolFloat.rotation.x = Math.PI / 2;
  poolFloat.position.set(POOL_CENTER_X + 2.2, 0.14, POOL_CENTER_Z - 1.2);
  scene.add(poolFloat);

  // Backyard Trampoline (super bounce when stepping on it!)
  const trampX = 0;
  const trampZ = 33.5;
  const trampGroup = new THREE.Group();
  const trampRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.16, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 })
  );
  trampRim.rotation.x = Math.PI / 2;
  trampRim.position.y = 0.56;
  const trampMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const trampPad = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.08, 24), trampMat);
  trampPad.position.y = 0.55;
  trampGroup.add(trampRim, trampPad);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.56, 6),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 })
    );
    leg.position.set(Math.cos(ang) * 2.0, 0.28, Math.sin(ang) * 2.0);
    trampGroup.add(leg);
  }
  trampGroup.position.set(trampX, 0, trampZ);
  scene.add(trampGroup);
  interactables.push({
    object: trampPad,
    label: 'Click Trampoline to bounce sky high!',
    action: () => {
      walkGoal = { x: trampX, z: trampZ };
      callbacks.onInteractNotice?.('Running to the trampoline!', '🤸');
    },
  });

  // Interactive Beach Ball (bump/kick physics!)
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.22, roughness: 0.35 })
  );
  ball.position.set(0.5, 0.42, 23.0);
  ball.castShadow = true;
  scene.add(ball);
  const ballVel = { x: 0, y: 0, z: 0 };
  interactables.push({
    object: ball,
    label: 'Click Beach Ball to kick it!',
    action: () => {
      const dx = ball.position.x - selfRig.root.position.x;
      const dz = ball.position.z - selfRig.root.position.z;
      const d = Math.hypot(dx, dz) || 1;
      ballVel.x = (dx / d) * 8.5;
      ballVel.z = (dz / d) * 8.5;
      ballVel.y = 5.2;
      callbacks.onSfx?.('boing');
    },
  });

  // Weather, Party FX & Bass-Synced LED Dance Floor
  const weatherSys = createWeatherSystem(scene);
  const partyFx = createPartyFxSystem(scene);
  const ledFloor = createLedDanceFloor(scene);

  // Self Companion Pet & Orbiting Aura
  let selfPetId: WorldPetId = 'none';
  let selfPetMesh: THREE.Group | null = null;
  let selfAuraId: WorldAuraId = 'none';
  let selfAuraGroup: THREE.Group | null = null;
  let cameraMode: WorldCameraMode = 'third';
  let selfIsSwimming = false;
  let wasSwimming = false;
  let trampCooldown = 0;

  const setSelfPet = (petId: WorldPetId) => {
    if (selfPetId === petId) return;
    selfPetId = petId;
    if (selfPetMesh) {
      scene.remove(selfPetMesh);
      selfPetMesh = null;
    }
    const created = createPetMesh(petId);
    if (created) {
      created.position.set(selfRig.root.position.x + 1.1, selfRig.root.position.y, selfRig.root.position.z + 0.6);
      scene.add(created);
      selfPetMesh = created;
    }
  };

  const setSelfAura = (auraId: WorldAuraId) => {
    if (selfAuraId === auraId) return;
    selfAuraId = auraId;
    if (selfAuraGroup) {
      selfRig.root.remove(selfAuraGroup);
      selfAuraGroup = null;
    }
    const created = createAuraGroup(auraId);
    if (created) {
      selfRig.root.add(created);
      selfAuraGroup = created;
    }
  };

  // Remote peer pets & auras cache
  const remotePets = new Map<string, { id: WorldPetId; mesh: THREE.Group }>();
  const remoteAuras = new Map<string, { id: WorldAuraId; group: THREE.Group }>();

  // 4 Teak Sun Loungers + 2 Resort Umbrellas matching SEATS[27..30]
  [-13.8, -11.0, -8.2, -5.4].forEach((lx, idx) => {
    const lounger = createSunLounger();
    lounger.position.set(lx, 0.04, 35.2);
    lounger.rotation.y = Math.PI;
    scene.add(lounger);
    interactables.push({
      object: lounger,
      label: 'Click to relax on Sun Lounger',
      action: () => moveToSeat(SEATS[27 + idx]),
    });
  });
  [-12.4, -6.8].forEach((ux) => {
    const umb = createResortUmbrella();
    umb.position.set(ux, 0.04, 36.2);
    scene.add(umb);
  });

  // Circular Travertine Firepit Plaza & 6 Timber Benches
  const firepitGroup = new THREE.Group();
  const firePad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.4, 0.12, 28),
    poolRimMat
  );
  firePad.position.set(FIRE_X, -0.02, FIRE_Z);
  firePad.receiveShadow = true;
  firepitGroup.add(firePad);
  walkableFloors.push(firePad);

  const stoneRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.24, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x5d5c66, roughness: 0.92 })
  );
  stoneRing.rotation.x = Math.PI / 2;
  stoneRing.position.set(FIRE_X, 0.18, FIRE_Z);
  stoneRing.castShadow = true;
  firepitGroup.add(stoneRing);

  const emberBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 0.12, 16),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
  );
  emberBase.position.set(FIRE_X, 0.09, FIRE_Z);
  firepitGroup.add(emberBase);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.92 });
  const flameCone = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.35, 8), flameMat);
  flameCone.position.set(FIRE_X, 0.78, FIRE_Z);
  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.9, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  flameCore.position.set(FIRE_X, 0.6, FIRE_Z);
  firepitGroup.add(flameCone, flameCore);

  const logMat = new THREE.MeshStandardMaterial({ color: 0x623b24, roughness: 0.88 });
  SEATS.filter((s) => s.kind === 'yard').forEach((s) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.34, 0.46), logMat);
    bench.position.set(s.x, 0.17, s.z);
    bench.rotation.y = s.rotY;
    bench.castShadow = true;
    firepitGroup.add(bench);
    interactables.push({
      object: bench,
      label: 'Click to sit by Firepit',
      action: () => moveToSeat(s),
    });
  });
  scene.add(firepitGroup);
  let fireBoostTimer = 0;
  interactables.push({
    object: flameCone,
    label: 'Click Firepit to stoke flames',
    action: () => {
      fireBoostTimer = 2.5;
      callbacks.onInteractNotice?.('Crackling firepit warmed up!', '🔥');
    },
  });

  // Perimeter Villa Estate Walls & Warm Bollard Lanterns
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x3b2f3d, roughness: 0.82 });
  const backFence = new THREE.Mesh(new THREE.BoxGeometry(YARD_W, 2.5, 0.32), fenceMat);
  backFence.position.set(0, 1.15, YARD_MAX_Z);
  const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, YARD_MAX_Z - YARD_MIN_Z), fenceMat);
  leftFence.position.set(-YARD_HALF_W, 1.15, (YARD_MIN_Z + YARD_MAX_Z) / 2);
  const rightFence = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, YARD_MAX_Z - YARD_MIN_Z), fenceMat);
  rightFence.position.set(YARD_HALF_W, 1.15, (YARD_MIN_Z + YARD_MAX_Z) / 2);
  scene.add(backFence, leftFence, rightFence);

  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffdf9a });
  [
    [-2.4, 21.8], [2.4, 21.8],
    [-16.8, 22.8], [-2.8, 28.0],
    [15.4, 24.5], [15.4, 34.5],
    [-18.8, 39.0], [0, 39.5],
  ].forEach(([lx, lz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.85, 8), frameMat);
    post.position.set(lx, 0.42, lz);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8), lanternGlowMat);
    bulb.position.set(lx, 0.9, lz);
    scene.add(post, bulb);
  });

  // Swaying Stylized Trees & Mediterranean Cypress Trees framing the Estate
  const swayTrees: THREE.Group[] = [];
  [
    [-20.0, 18.0, 1.35, 0x266e46],
    [-20.2, 31.0, 1.5, 0x2d7d4d],
    [-16.5, 41.2, 1.4, 0x226341],
    [-3.5, 41.6, 1.25, 0x308252],
    [9.0, 41.0, 1.5, 0x256944],
    [20.2, 33.5, 1.45, 0x2d7c4f],
    [20.4, 20.5, 1.3, 0x277049],
  ].forEach(([tx, tz, sc, col]) => {
    const tr = createStyledTree(sc, col);
    tr.position.set(tx, -0.06, tz);
    scene.add(tr);
    swayTrees.push(tr);
  });
  [
    [-20.5, 24.5, 1.15],
    [-10.2, 41.2, 1.25],
    [2.5, 41.4, 1.2],
    [16.5, 40.8, 1.3],
    [20.6, 26.8, 1.18],
  ].forEach(([cx, cz, sc]) => {
    const cy = createCypressTree(sc);
    cy.position.set(cx, -0.06, cz);
    scene.add(cy);
    swayTrees.push(cy);
  });

  // Subtle floating dust / fireflies across the grand estate
  const dustCount = 140;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 42;
    dustPos[i * 3 + 1] = 0.8 + Math.random() * 7.2;
    dustPos[i * 3 + 2] = -12 + Math.random() * 52;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.09,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Glowing Click-to-Walk Destination Ring
  const waypointRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.48, 32),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  waypointRing.rotation.x = -Math.PI / 2;
  waypointRing.position.y = 0.05;
  scene.add(waypointRing);
  let walkGoal: { x: number; z: number } | null = null;

  // Self & Remote Chibi Avatars
  const selfRig = createChibiAvatar(
    selfMeta.displayName,
    design.avatarOutfit,
    design.avatarHair,
    contactShadowTex
  );
  selfRig.root.position.set(0, 0, 4.5);
  selfRig.targetX = 0;
  selfRig.targetZ = 4.5;
  selfRig.targetY = 0;
  selfRig.targetRotY = Math.PI;
  scene.add(selfRig.root);

  const remoteRigs = new Map<string, AvatarRig>();

  const isSeatOccupied = (seat: SeatSpot): boolean => {
    const fwdOffset = seat.kind === 'sofa' ? 0.16 : seat.kind === 'armchair' ? 0.12 : 0;
    const seatWorldX = seat.x + Math.sin(seat.rotY) * fwdOffset;
    const seatWorldZ = seat.z + Math.cos(seat.rotY) * fwdOffset;
    for (const rig of remoteRigs.values()) {
      if (!rig.isSitting) continue;
      if (Math.abs(rig.targetY - seat.floorY) > 1.2) continue;
      if (Math.hypot(rig.targetX - seatWorldX, rig.targetZ - seatWorldZ) < 0.85) {
        return true;
      }
    }
    return false;
  };

  const pickAvailableSeat = (candidates: SeatSpot[]): SeatSpot | null => {
    let best: SeatSpot | null = null;
    let bestDist = Infinity;
    for (const s of candidates) {
      if (s.kind === 'armchair' && !design.furniture.armchairs) continue;
      if (isSeatOccupied(s)) continue;
      const d = Math.hypot(selfRig.targetX - s.x, selfRig.targetZ - s.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  };

  const moveToSeatGroup = (candidates: SeatSpot[]) => {
    const free = pickAvailableSeat(candidates);
    if (!free) {
      callbacks.onInteractNotice?.('All seats here are taken!', '🪑');
      return;
    }
    moveToSeat(free);
  };

  const moveToSeat = (seat: SeatSpot) => {
    let chosen = seat;
    if (isSeatOccupied(chosen)) {
      const sameFloorGroup = SEATS.filter(
        (s) => s.kind === chosen.kind && Math.abs(s.floorY - chosen.floorY) < 0.5 && s.label === chosen.label
      );
      const alternative = pickAvailableSeat(sameFloorGroup);
      if (!alternative) {
        callbacks.onInteractNotice?.('That seat is already taken!', '🪑');
        return;
      }
      chosen = alternative;
    }
    walkGoal = null;
    selfRig.isSitting = true;
    const fwdOffset = chosen.kind === 'sofa' ? 0.16 : chosen.kind === 'armchair' ? 0.12 : 0;
    selfRig.targetX = chosen.x + Math.sin(chosen.rotY) * fwdOffset;
    selfRig.targetZ = chosen.z + Math.cos(chosen.rotY) * fwdOffset;
    selfRig.targetY = chosen.floorY;
    selfRig.targetRotY = chosen.rotY;
    callbacks.onNearSeatChange(true, true);
  };

  // Lighting mood applicator
  const applyMood = () => {
    const m = design.lightingMood;
    paintSky(m);
    skyTex.needsUpdate = true;
    moonMesh.visible = m !== 'daylight';
    starPoints.visible = m !== 'daylight';

    if (m === 'cinema') {
      hemi.intensity = 0.34;
      keyLight.intensity = 0.3;
      keyLight.color.setHex(0x9ca3af);
      lampPointLight.intensity = 0.85;
      hearthLight.intensity = 2.4;
      snackPendantLight.intensity = 0.85;
      gamesGlowLight.intensity = 1.2;
      tvGlowLight.intensity = 7.0;
      renderer.toneMappingExposure = 0.98;
      scene.fog = new THREE.FogExp2('#0d0818', 0.0085);
    } else if (m === 'daylight') {
      hemi.intensity = 1.55;
      keyLight.intensity = 2.15;
      keyLight.color.setHex(0xffffff);
      lampPointLight.intensity = 0.35;
      hearthLight.intensity = 1.4;
      snackPendantLight.intensity = 0.6;
      gamesGlowLight.intensity = 0.8;
      tvGlowLight.intensity = 1.8;
      renderer.toneMappingExposure = 1.12;
      scene.fog = new THREE.FogExp2('#bfd9f5', 0.005);
    } else if (m === 'neon') {
      hemi.intensity = 0.72;
      keyLight.intensity = 0.7;
      keyLight.color.setHex(0xd8b4fe);
      lampPointLight.intensity = 3.2;
      lampPointLight.color.set(design.accentColor);
      hearthLight.intensity = 3.2;
      snackPendantLight.intensity = 3.0;
      gamesGlowLight.intensity = 3.8;
      tvGlowLight.intensity = 6.2;
      renderer.toneMappingExposure = 1.12;
      scene.fog = new THREE.FogExp2('#180a33', 0.009);
    } else {
      hemi.intensity = 0.98;
      keyLight.intensity = 1.45;
      keyLight.color.setHex(0xffe7cc);
      lampPointLight.intensity = 3.0;
      lampPointLight.color.setHex(0xffcf87);
      hearthLight.intensity = 4.6;
      snackPendantLight.intensity = 3.6;
      gamesGlowLight.intensity = 2.6;
      tvGlowLight.intensity = 5.2;
      renderer.toneMappingExposure = 1.08;
      scene.fog = new THREE.FogExp2('#150f29', 0.0085);
    }
  };

  const applyDesign = (next: ServerWorldDesign) => {
    const prev = design;
    design = { ...next, furniture: { ...next.furniture }, tvState: { ...next.tvState } };

    if (prev.floorTone !== design.floorTone) {
      const fp = WORLD_FLOOR_PRESETS.find((f) => f.id === design.floorTone) ?? WORLD_FLOOR_PRESETS[0];
      floorPbr.map.dispose();
      floorPbr.bumpMap.dispose();
      floorPbr = createWoodPbrTextures(fp.base, fp.grain, 9.0, 7.0);
      floorPbr.map.anisotropy = maxAniso;
      floorMat.map = floorPbr.map;
      floorMat.bumpMap = floorPbr.bumpMap;
      floorMat.needsUpdate = true;
    }
    if (prev.rugColor !== design.rugColor) {
      rugTex.dispose();
      rugTex = createCozyWovenRugTexture(design.rugColor);
      rugTex.anisotropy = maxAniso;
      rugMat.map = rugTex;
      rugMat.needsUpdate = true;
    }
    if (
      prev.wallColor !== design.wallColor ||
      prev.wainscotColor !== design.wainscotColor ||
      prev.furniture.starryWalls !== design.furniture.starryWalls
    ) {
      wallTex.dispose();
      wallTex = createWallTexture(design.wallColor, design.wainscotColor, design.furniture.starryWalls);
      wallTex.anisotropy = maxAniso;
      wallMat.map = wallTex;
      wallMat.needsUpdate = true;
    }

    sofaBuilt.fabricMat.color.set(design.sofaColor);
    tvGlowLight.color.set(design.accentColor);
    screenLedMat.color.set(design.accentColor);
    if (design.characterId && design.characterId !== selfRig.characterId) {
      applyCharacterToRig(selfRig, getWorldCharacter(design.characterId), false);
    }
    selfRig.outfitMat.color.set(design.avatarOutfit);
    selfRig.hairMat.color.set(design.avatarHair);

    plantsGroup.visible = design.furniture.plants;
    fairyMesh.visible = design.furniture.fairyLights;
    coffeeTableGroup.visible = design.furniture.coffeeTable;
    ottomanGroup.visible = design.furniture.ottoman;
    armchairsGroup.visible = design.furniture.armchairs;
    lampGroup.visible = design.furniture.lamp;
    lampPointLight.visible = design.furniture.lamp;
    bookshelfGroup.visible = design.furniture.bookshelf;
    kittyGroup.visible = design.furniture.kittyBed;

    applyMood();
  };

  applyDesign(design);

  // Orbit & Free-Look camera state (closer framing so characters & drinks pop!)
  let orbitYaw = 0.22;
  let orbitPitch = 0.22;
  let orbitDist = 5.8;
  let camPreset: 'follow' | 'cinema' | 'yard' | 'overview' = 'follow';
  let freeLookEnabled = false;
  let hasFreeAnchor = false;
  let lastFreeX = 0;
  let lastFreeY = 0;
  let isDragging = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastPx = 0;
  let lastPy = 0;
  let movedDist = 0;

  // Input state using e.code so WASD works on PERSIAN & ENGLISH keyboards alike!
  let inputEnabled = true;
  const codes = new Set<string>();
  const onKeyDown = (e: KeyboardEvent) => {
    if (!inputEnabled) return;
    const active = document.activeElement as HTMLElement | null;
    const tag = active?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || active?.isContentEditable) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    codes.add(e.code);
    if (e.code === 'KeyE') toggleSit();
    else if (e.code === 'Space') triggerJump();
    else if (e.code === 'KeyQ') triggerWave();
    else if (e.code === 'KeyF') triggerSip();
    else if (e.code === 'KeyC') triggerCheers();
    else if (e.code === 'KeyG') triggerDance();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    codes.delete(e.code);
  };
  const onBlur = () => {
    codes.clear();
    hasFreeAnchor = false;
  };

  const inputTarget: HTMLElement = container.parentElement ?? renderer.domElement;

  const setFreeLookEnabled = (enabled: boolean) => {
    freeLookEnabled = enabled;
    hasFreeAnchor = false;
    if (enabled) {
      camPreset = 'follow';
      inputTarget.style.cursor = 'crosshair';
      renderer.domElement.style.cursor = 'crosshair';
      try {
        renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback unlocked mouse-delta tracking handles iframe/Electron restrictions seamlessly
      }
    } else {
      inputTarget.style.cursor = 'grab';
      renderer.domElement.style.cursor = 'grab';
      try {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
      } catch {
        // ignore
      }
    }
  };

  const getPointerNdc = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  const findInteractableHit = (e: PointerEvent): InteractableEntry | null => {
    getPointerNdc(e);
    _raycaster.setFromCamera(_ndc, camera);
    for (const item of interactables) {
      if (!item.object.visible) continue;
      const hits = _raycaster.intersectObject(item.object, true);
      if (hits.length > 0 && hits[0].distance < 36) {
        return item;
      }
    }
    return null;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    isDragging = true;
    movedDist = 0;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    lastPx = e.clientX;
    lastPy = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    // Free-look rotates camera smoothly with mouse motion — NO button hold required!
    if (freeLookEnabled && !isDragging) {
      const pointerLocked = document.pointerLockElement === renderer.domElement;
      let dx = 0;
      let dy = 0;
      if (pointerLocked) {
        dx = e.movementX || 0;
        dy = e.movementY || 0;
      } else {
        if (hasFreeAnchor) {
          dx = e.clientX - lastFreeX;
          dy = e.clientY - lastFreeY;
        }
        lastFreeX = e.clientX;
        lastFreeY = e.clientY;
        hasFreeAnchor = true;
      }
      if (dx !== 0 || dy !== 0) {
        if (camPreset !== 'follow') camPreset = 'follow';
        orbitYaw -= dx * 0.0046;
        orbitPitch = Math.max(0.05, Math.min(1.08, orbitPitch + dy * 0.0038));
      }
      return;
    }

    if (isDragging) {
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      lastPx = e.clientX;
      lastPy = e.clientY;
      movedDist += Math.hypot(dx, dy);
      if (movedDist > 5 && camPreset !== 'follow') camPreset = 'follow';
      orbitYaw -= dx * 0.0055;
      orbitPitch = Math.max(0.05, Math.min(1.08, orbitPitch + dy * 0.0048));
    } else {
      const targetNode = e.target as Node | null;
      if (targetNode && !inputTarget.contains(targetNode)) {
        return;
      }
      const hit = findInteractableHit(e);
      const cursor = hit ? 'pointer' : 'grab';
      inputTarget.style.cursor = cursor;
      renderer.domElement.style.cursor = cursor;
      callbacks.onHoverHint?.(hit ? hit.label : null);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    const totalDrag = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (totalDrag < 7) {
      const hit = findInteractableHit(e);
      if (hit) {
        hit.action();
        return;
      }
      getPointerNdc(e);
      _raycaster.setFromCamera(_ndc, camera);
      const floorHits = _raycaster.intersectObjects(walkableFloors, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        const [tx, tz] = clampWorldPosition(
          selfRig.targetX,
          selfRig.targetZ,
          pt.x,
          pt.z,
          selfRig.targetY
        );
        selfRig.isSitting = false;
        walkGoal = { x: tx, z: tz };
        const goalY = resolveFloorHeight(tx, tz, selfRig.targetY);
        waypointRing.position.set(tx, Math.max(0.04, goalY + 0.04), tz);
        (waypointRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
        waypointRing.scale.set(0.6, 0.6, 1);
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    orbitDist = Math.max(2.4, Math.min(22.0, orbitDist + e.deltaY * 0.008));
  };

  inputTarget.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  inputTarget.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  const findNearestSeat = (x: number, z: number, y: number): SeatSpot | null => {
    let best: SeatSpot | null = null;
    let bestDist = 2.6;
    for (const s of SEATS) {
      if (s.kind === 'armchair' && !design.furniture.armchairs) continue;
      if (Math.abs(s.floorY - y) > 1.4) continue;
      if (isSeatOccupied(s)) continue;
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  };

  let lastCanSit = false;
  const toggleSit = (): boolean => {
    if (selfRig.isSitting) {
      selfRig.isSitting = false;
      const [, sz] = clampWorldPosition(
        selfRig.targetX,
        selfRig.targetZ,
        selfRig.targetX,
        selfRig.targetZ + 0.9,
        selfRig.targetY
      );
      selfRig.targetZ = sz;
      callbacks.onNearSeatChange(
        Boolean(findNearestSeat(selfRig.targetX, selfRig.targetZ, selfRig.targetY)),
        false
      );
      return false;
    }
    const near = findNearestSeat(selfRig.targetX, selfRig.targetZ, selfRig.targetY);
    if (!near) return false;
    moveToSeat(near);
    return true;
  };

  const triggerJump = () => {
    if (selfRig.isSitting) selfRig.isSitting = false;
    if (selfRig.jumpY <= 0.02) {
      selfRig.jumpVel =
        selfRig.drinkEffect === 'bounce' && selfRig.drinkEffectTimer > 0 ? 7.8 : 5.4;
    }
  };

  const triggerWave = () => {
    selfRig.waveTimer = 1.6;
  };

  const triggerSip = () => {
    if (!selfRig.heldDrinkEmoji) {
      callbacks.onInteractNotice?.('Visit Marco at the bar to grab a drink!', '🍸');
      return;
    }
    selfRig.sipTimer = 1.25;
    selfRig.isSipping = true;
    callbacks.onInteractNotice?.(`Sipping ${selfRig.heldDrinkEmoji}`, selfRig.heldDrinkEmoji);
  };

  const triggerCheers = () => {
    selfRig.cheersTimer = 1.9;
    callbacks.onInteractNotice?.('Cheers! 🥂', '🥂');
  };

  const triggerDance = () => {
    selfRig.danceTimer = selfRig.danceTimer > 0.1 ? 0 : 4.5;
    selfRig.isDancing = selfRig.danceTimer > 0.1;
  };

  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let screenAccum = 0;
  let fpsCount = 0;
  let fpsTime = 0;
  let netEmitAccum = 0;
  let elapsed = 0;

  const updateAvatarRig = (rig: AvatarRig, dt: number) => {
    const posLambda = rig.isRemote ? 7.5 : 12;
    rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, rig.targetX, posLambda, dt);
    rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, rig.targetZ, posLambda, dt);
    rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, rig.targetY, 12, dt);

    // Jump arc physics (local physics or smooth remote jumpY)
    if (rig.isRemote) {
      rig.jumpY = THREE.MathUtils.damp(rig.jumpY, rig.remoteJumpY, 16, dt);
    } else if (rig.jumpY > 0 || rig.jumpVel > 0) {
      rig.jumpVel -= 15.5 * dt;
      rig.jumpY += rig.jumpVel * dt;
      if (rig.jumpY <= 0) {
        rig.jumpY = 0;
        rig.jumpVel = 0;
      }
    }

    let diff = rig.targetRotY - rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rig.root.rotation.y += diff * Math.min(1, dt * 11);

    let targetSeatLift = 0.08;
    let backrestLean = 0;
    if (rig.isSitting) {
      let nearestSeat: SeatSpot | null = null;
      let nearestDist = Infinity;
      for (const s of SEATS) {
        if (Math.abs(s.floorY - rig.targetY) > 1.5) continue;
        const d = Math.hypot(rig.targetX - s.x, rig.targetZ - s.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestSeat = s;
        }
      }
      if (nearestSeat && nearestDist < 1.9) {
        // Place avatar pelvis & bent thighs flush on top of cushion relative to current floor height
        targetSeatLift = nearestSeat.y - nearestSeat.floorY - 0.355;
        backrestLean =
          nearestSeat.kind === 'lounger'
            ? -0.22
            : nearestSeat.kind === 'sofa' || nearestSeat.kind === 'armchair'
            ? -0.08
            : 0;
      } else {
        targetSeatLift = -0.22;
      }
    }

    rig.sitBlend = THREE.MathUtils.damp(rig.sitBlend, rig.isSitting ? 1 : 0, 10, dt);
    const swimOffsetY =
      rig.isRemote && rig.isSwimming && !rig.isSitting
        ? -0.35 + Math.sin(elapsed * 4.2) * 0.08
        : 0;
    rig.bodyGroup.position.y = rig.jumpY + rig.sitBlend * targetSeatLift + swimOffsetY;
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
      rig.bodyGroup.rotation.x,
      rig.isSitting ? backrestLean : 0,
      10,
      dt
    );

    if (rig.isMoving && !rig.isSitting) {
      rig.walkPhase += dt * 11.5;
      const swing = Math.sin(rig.walkPhase) * 0.62;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 10, dt);
      rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 10, dt);
      rig.leftArm.rotation.x = -swing * 0.72;
      rig.rightArm.rotation.x = swing * 0.72;
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0, 10, dt);
      rig.bodyGroup.position.y += Math.abs(Math.sin(rig.walkPhase)) * 0.07;
    } else if (rig.isSitting) {
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, -1.52, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, -1.52, 10, dt);
      rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0.08, 10, dt);
      rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, -0.08, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.58, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.58, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0.14, 10, dt);
      rig.bodyGroup.position.y += Math.sin(elapsed * 2.2) * 0.01;
    } else {
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
      rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 10, dt);
      rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 10, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 10, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 10, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, 0, 10, dt);
      rig.bodyGroup.position.y += Math.sin(elapsed * 2.5) * 0.018;
    }

    if (rig.drinkEffectTimer > 0) {
      rig.drinkEffectTimer = Math.max(0, rig.drinkEffectTimer - dt);
      if (rig.drinkEffectTimer === 0) rig.drinkEffect = 'none';
    }

    if (rig.danceTimer > 0) {
      rig.danceTimer = Math.max(0, rig.danceTimer - dt);
      rig.isDancing = rig.danceTimer > 0;
      rig.bodyGroup.rotation.y += dt * 4.5;
      rig.bodyGroup.position.y += Math.abs(Math.sin(elapsed * 9.5)) * 0.16;
      rig.leftArm.rotation.z = 2.2 + Math.sin(elapsed * 12) * 0.4;
      rig.rightArm.rotation.z = -2.2 - Math.sin(elapsed * 12) * 0.4;
    } else if (rig.isDancing) {
      rig.bodyGroup.rotation.y += dt * 4.0;
      rig.bodyGroup.position.y += Math.abs(Math.sin(elapsed * 9.5)) * 0.15;
      rig.leftArm.rotation.z = 2.2 + Math.sin(elapsed * 12) * 0.4;
      rig.rightArm.rotation.z = -2.2 - Math.sin(elapsed * 12) * 0.4;
    } else {
      rig.bodyGroup.rotation.y = THREE.MathUtils.damp(rig.bodyGroup.rotation.y, 0, 10, dt);
    }

    if (rig.drinkEffect === 'tipsy' && (rig.drinkEffectTimer > 0 || rig.isRemote)) {
      rig.bodyGroup.rotation.z = Math.sin(elapsed * 3.8) * 0.11;
    } else {
      rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, 0, 8, dt);
    }

    if (rig.sipTimer > 0) {
      rig.sipTimer = Math.max(0, rig.sipTimer - dt);
      rig.isSipping = rig.sipTimer > 0;
      rig.rightArm.rotation.x = -1.65;
      rig.rightArm.rotation.z = -0.35;
    } else if (rig.isSipping) {
      rig.rightArm.rotation.x = -1.65;
      rig.rightArm.rotation.z = -0.35;
    } else if (rig.cheersTimer > 0 || rig.isCheers) {
      if (rig.cheersTimer > 0) rig.cheersTimer = Math.max(0, rig.cheersTimer - dt);
      rig.rightArm.rotation.x = -2.35;
      rig.rightArm.rotation.z = -0.32 + Math.sin(elapsed * 14) * 0.18;
    } else if (rig.waveTimer > 0 || rig.isWaving) {
      if (rig.waveTimer > 0) rig.waveTimer = Math.max(0, rig.waveTimer - dt);
      rig.rightArm.rotation.z = -2.3 + Math.sin(elapsed * 16) * 0.35;
      rig.rightArm.rotation.x = 0.2;
    } else if (!rig.isDancing) {
      rig.rightArm.rotation.z = THREE.MathUtils.damp(
        rig.rightArm.rotation.z,
        rig.isSitting ? -0.14 : 0,
        10,
        dt
      );
      if (rig.heldDrinkEmoji && !rig.isMoving) {
        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.78, 10, dt);
      }
    }

    rig.blinkTimer -= dt;
    const eyeScaleY = rig.blinkTimer < 0.12 ? 0.12 : 1.15;
    rig.leftEye.scale.y = THREE.MathUtils.damp(rig.leftEye.scale.y, eyeScaleY, 22, dt);
    rig.rightEye.scale.y = THREE.MathUtils.damp(rig.rightEye.scale.y, eyeScaleY, 22, dt);
    if (rig.blinkTimer <= 0) rig.blinkTimer = 2.6 + Math.random() * 2.8;

    const ringMat = rig.speakingRing.material as THREE.MeshBasicMaterial;
    const targetRingOpacity = rig.isSpeaking ? 0.72 + Math.sin(elapsed * 12) * 0.2 : 0;
    ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, targetRingOpacity, 14, dt);
    if (rig.isSpeaking) {
      const s = 1 + Math.sin(elapsed * 10) * 0.08;
      rig.speakingRing.scale.set(s, s, 1);
    }
  };

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    fpsCount++;
    fpsTime += dt;
    if (fpsTime >= 0.75) {
      callbacks.onFps?.(Math.round(fpsCount / fpsTime));
      fpsCount = 0;
      fpsTime = 0;
    }

    // WASD / Arrow movement via e.code (works on Persian & English keyboards!)
    let moveX = 0;
    let moveZ = 0;
    if (codes.has('KeyW') || codes.has('ArrowUp')) moveZ -= 1;
    if (codes.has('KeyS') || codes.has('ArrowDown')) moveZ += 1;
    if (codes.has('KeyA') || codes.has('ArrowLeft')) moveX -= 1;
    if (codes.has('KeyD') || codes.has('ArrowRight')) moveX += 1;

    const speed =
      selfRig.drinkEffect === 'speed' && selfRig.drinkEffectTimer > 0 ? 7.8 : 5.4;
    if (moveX !== 0 || moveZ !== 0) {
      walkGoal = null;
      if (selfRig.isSitting) selfRig.isSitting = false;
      const len = Math.hypot(moveX, moveZ) || 1;
      moveX /= len;
      moveZ /= len;
      const sin = Math.sin(orbitYaw);
      const cos = Math.cos(orbitYaw);
      const worldX = moveX * cos + moveZ * sin;
      const worldZ = -moveX * sin + moveZ * cos;
      const [nx, nz] = clampWorldPosition(
        selfRig.targetX,
        selfRig.targetZ,
        selfRig.targetX + worldX * speed * dt,
        selfRig.targetZ + worldZ * speed * dt,
        selfRig.targetY
      );
      selfRig.targetX = nx;
      selfRig.targetZ = nz;
      selfRig.targetY = resolveFloorHeight(nx, nz, selfRig.targetY);
      selfRig.targetRotY = Math.atan2(worldX, worldZ);
      selfRig.isMoving = true;
    } else if (walkGoal) {
      const dx = walkGoal.x - selfRig.targetX;
      const dz = walkGoal.z - selfRig.targetZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.16) {
        const step = Math.min(d, speed * dt);
        const [nx, nz] = clampWorldPosition(
          selfRig.targetX,
          selfRig.targetZ,
          selfRig.targetX + (dx / d) * step,
          selfRig.targetZ + (dz / d) * step,
          selfRig.targetY
        );
        const moved = Math.hypot(nx - selfRig.targetX, nz - selfRig.targetZ);
        if (moved < 0.004) {
          walkGoal = null;
          selfRig.isMoving = false;
        } else {
          selfRig.targetX = nx;
          selfRig.targetZ = nz;
          selfRig.targetY = resolveFloorHeight(nx, nz, selfRig.targetY);
          selfRig.targetRotY = Math.atan2(dx, dz);
          selfRig.isMoving = true;
        }
      } else {
        walkGoal = null;
        selfRig.isMoving = false;
      }
    } else {
      selfRig.isMoving = false;
    }

    const wpMat = waypointRing.material as THREE.MeshBasicMaterial;
    if (wpMat.opacity > 0.01) {
      wpMat.opacity = walkGoal
        ? 0.55 + Math.sin(elapsed * 8) * 0.25
        : Math.max(0, wpMat.opacity - dt * 1.8);
      const s = 0.9 + Math.sin(elapsed * 6) * 0.15;
      waypointRing.scale.set(s, s, 1);
    }

    const canSit = Boolean(findNearestSeat(selfRig.targetX, selfRig.targetZ, selfRig.targetY));
    if (canSit !== lastCanSit) {
      lastCanSit = canSit;
      callbacks.onNearSeatChange(canSit, selfRig.isSitting);
    }

    updateAvatarRig(selfRig, dt);

    // Update Self Companion Pet following smoothly behind
    if (selfPetMesh) {
      const behindX = selfRig.root.position.x - Math.sin(selfRig.targetRotY) * 1.15 + Math.cos(selfRig.targetRotY) * 0.65;
      const behindZ = selfRig.root.position.z - Math.cos(selfRig.targetRotY) * 1.15 - Math.sin(selfRig.targetRotY) * 0.65;
      selfPetMesh.position.x = THREE.MathUtils.damp(selfPetMesh.position.x, behindX, 4.5, dt);
      selfPetMesh.position.z = THREE.MathUtils.damp(selfPetMesh.position.z, behindZ, 4.5, dt);
      selfPetMesh.position.y =
        selfRig.root.position.y +
        (selfRig.jumpY > 0.05 ? selfRig.jumpY * 0.85 : Math.abs(Math.sin(elapsed * 5.2)) * (selfRig.isMoving ? 0.16 : 0.05));
      selfPetMesh.rotation.y = Math.atan2(
        selfRig.root.position.x - selfPetMesh.position.x,
        selfRig.root.position.z - selfPetMesh.position.z
      );
    }
    if (selfAuraGroup) {
      selfAuraGroup.rotation.y += dt * 1.45;
      selfAuraGroup.position.y = Math.sin(elapsed * 2.5) * 0.08;
    }

    // Pool swimming check & float animation
    const inPoolX = Math.abs(selfRig.root.position.x - POOL_CENTER_X) < POOL_W * 0.48;
    const inPoolZ = Math.abs(selfRig.root.position.z - POOL_CENTER_Z) < POOL_D * 0.48;
    selfIsSwimming = inPoolX && inPoolZ && !selfRig.isSitting;
    if (selfIsSwimming) {
      selfRig.bodyGroup.position.y = -0.35 + Math.sin(elapsed * 4.2) * 0.08;
      if (!wasSwimming) callbacks.onSfx?.('splash');
    } else if (wasSwimming) {
      selfRig.bodyGroup.position.y = 0;
    }
    wasSwimming = selfIsSwimming;
    poolFloat.position.y = 0.14 + Math.sin(elapsed * 2.0) * 0.05;
    poolFloat.rotation.z = Math.sin(elapsed * 1.4) * 0.06;

    // Trampoline super bounce!
    trampCooldown = Math.max(0, trampCooldown - dt);
    if (
      trampCooldown <= 0 &&
      Math.hypot(selfRig.root.position.x - trampX, selfRig.root.position.z - trampZ) < 1.95 &&
      selfRig.jumpY < 0.25 &&
      !selfRig.isSitting
    ) {
      selfRig.jumpVel = 10.6;
      trampCooldown = 0.55;
      callbacks.onSfx?.('boing');
    }

    // Interactive beach ball physics
    const bdx = ball.position.x - selfRig.root.position.x;
    const bdz = ball.position.z - selfRig.root.position.z;
    const bd = Math.hypot(bdx, bdz);
    if (bd < 0.95 && bd > 0.01 && selfRig.isMoving) {
      ballVel.x += (bdx / bd) * 3.8 * dt * 15;
      ballVel.z += (bdz / bd) * 3.8 * dt * 15;
      ballVel.y = Math.max(ballVel.y, 2.2);
    }
    ballVel.y -= 13.5 * dt;
    ball.position.x += ballVel.x * dt;
    ball.position.y += ballVel.y * dt;
    ball.position.z += ballVel.z * dt;
    if (ball.position.y < 0.42) {
      ball.position.y = 0.42;
      ballVel.y = Math.abs(ballVel.y) * 0.55;
      if (ballVel.y < 0.35) ballVel.y = 0;
    }
    ballVel.x *= 0.975;
    ballVel.z *= 0.975;
    ball.rotation.x += ballVel.z * dt * 1.2;
    ball.rotation.z -= ballVel.x * dt * 1.2;
    // Keep ball inside yard bounds
    if (Math.abs(ball.position.x) > YARD_HALF_W - 1.5) ballVel.x *= -0.7;
    if (ball.position.z < HALL_HALF_D + 0.8 || ball.position.z > 42) ballVel.z *= -0.7;
    ball.position.x = Math.max(-YARD_HALF_W + 1.5, Math.min(YARD_HALF_W - 1.5, ball.position.x));
    ball.position.z = Math.max(HALL_HALF_D + 0.8, Math.min(42, ball.position.z));

    // Weather, Party FX & Bass-Synced LED Dance Floor
    weatherSys.update(dt, elapsed, selfRig.root.position.x, selfRig.root.position.z);
    partyFx.update(dt);
    ledFloor.update(dt, elapsed, speakerEnergyCurrent, speakerIsPlaying);

    // Living NPC Bartender Marco turns gently toward visitors & shakes cocktail
    const md = Math.hypot(selfRig.root.position.x - marcoRig.targetX, selfRig.root.position.z - marcoRig.targetZ);
    if (md < 9) {
      marcoRig.targetRotY = Math.atan2(
        selfRig.root.position.x - marcoRig.targetX,
        selfRig.root.position.z - marcoRig.targetZ
      );
      marcoRig.rightArm.rotation.x = -1.2 + Math.sin(elapsed * 9) * 0.28;
      marcoRig.rightArm.rotation.z = -0.25;
    } else {
      marcoRig.targetRotY = -Math.PI / 2;
      marcoRig.rightArm.rotation.x = THREE.MathUtils.damp(marcoRig.rightArm.rotation.x, -0.35, 8, dt);
    }
    updateAvatarRig(marcoRig, dt);
    remoteRigs.forEach((rig, uid) => {
      updateAvatarRig(rig, dt);
      const rp = remotePets.get(uid);
      if (rp) {
        const bx = rig.root.position.x - Math.sin(rig.targetRotY) * 1.15;
        const bz = rig.root.position.z - Math.cos(rig.targetRotY) * 1.15;
        rp.mesh.position.x = THREE.MathUtils.damp(rp.mesh.position.x, bx, 4.2, dt);
        rp.mesh.position.z = THREE.MathUtils.damp(rp.mesh.position.z, bz, 4.2, dt);
        rp.mesh.position.y = rig.root.position.y + Math.abs(Math.sin(elapsed * 4.5)) * 0.08;
      }
      const ra = remoteAuras.get(uid);
      if (ra) ra.group.rotation.y += dt * 1.45;
    });

    // Animated Theater Curtains slide cleanly outside the giant unobstructed screen
    const curtainsOpen =
      design.tvState.mode === 'video' ||
      design.tvState.mode === 'ambient' ||
      design.tvState.mode === 'embed';
    const targetCurtainX = curtainsOpen ? 7.8 : 7.15;
    leftCurtain.position.x = THREE.MathUtils.damp(leftCurtain.position.x, -targetCurtainX, 4, dt);
    rightCurtain.position.x = THREE.MathUtils.damp(rightCurtain.position.x, targetCurtainX, 4, dt);

    // Living villa micro-animations
    if (vinylSpinning) vinylDisc.rotation.y += dt * 2.8;
    poolTex.offset.x = (elapsed * 0.025) % 1;
    poolTex.offset.y = (elapsed * 0.018) % 1;

    hearthFlame.scale.set(1 + Math.sin(elapsed * 11) * 0.08, 0.92 + Math.sin(elapsed * 8.5) * 0.14, 1);
    hearthCore.scale.set(1, 0.9 + Math.cos(elapsed * 10) * 0.15, 1);

    if (fireBoostTimer > 0) fireBoostTimer = Math.max(0, fireBoostTimer - dt);
    const boost = fireBoostTimer > 0 ? 1.45 : 1.0;
    flameCone.scale.set(1 + Math.sin(elapsed * 12) * 0.08, boost * (0.95 + Math.sin(elapsed * 9) * 0.14), 1);
    flameCore.scale.set(1, boost * (0.9 + Math.cos(elapsed * 11) * 0.16), 1);
    firePointLight.intensity = boost * (4.8 + Math.sin(elapsed * 14) * 0.7);

    if (kittyHappyTimer > 0) {
      kittyHappyTimer = Math.max(0, kittyHappyTimer - dt);
      catBody.scale.y = 0.74 + Math.abs(Math.sin(elapsed * 10)) * 0.14;
      catTail.rotation.y = Math.sin(elapsed * 14) * 0.45;
    } else {
      catBody.scale.y = 0.74 + Math.sin(elapsed * 2.1) * 0.045;
      catTail.rotation.y = Math.sin(elapsed * 2.4) * 0.18;
    }

    swayTrees.forEach((tr, i) => {
      tr.rotation.z = Math.sin(elapsed * 0.8 + i * 1.3) * 0.02;
    });

    dustPoints.position.y = Math.sin(elapsed * 0.65) * 0.18;
    dustPoints.rotation.y = elapsed * 0.012;

    screenAccum += dt;
    if (activeVideoTex && activeVideoUsingMirror) {
      blitVideoFrame(false);
    } else if (!activeVideoTex && !activeCanvasTex && screenAccum >= 0.05) {
      screenAccum = 0;
      drawScreenCanvas(screenCtx, screenCanvas.width, screenCanvas.height, elapsed, serverName, design);
      screenCanvasTex.needsUpdate = true;
    }

    // Smooth camera presets scaled for the grand 2-story luxury villa & resort pool
    if (camPreset === 'cinema') {
      _targetCamPos.set(0, 3.85, -1.0);
      _targetLook.set(0, 4.25, -HALL_HALF_D + 0.33);
    } else if (camPreset === 'yard') {
      _targetCamPos.set(0, 8.2, 41.5);
      _targetLook.set(0, 2.2, 23.0);
    } else if (camPreset === 'overview') {
      _targetCamPos.set(-15.2, 7.6, 11.4);
      _targetLook.set(1.5, 2.4, -3.5);
    } else if (cameraMode === 'drone') {
      const rx = selfRig.root.position.x;
      const rz = selfRig.root.position.z;
      const ang = elapsed * 0.28;
      _targetCamPos.set(rx + Math.sin(ang) * 14, 9.5 + Math.sin(elapsed * 0.4) * 1.5, rz + Math.cos(ang) * 14);
      _targetLook.set(rx, 1.8, rz);
    } else if (cameraMode === 'first') {
      const rx = selfRig.root.position.x;
      const ry = selfRig.root.position.y + 1.42 + selfRig.jumpY * 0.5;
      const rz = selfRig.root.position.z;
      _targetCamPos.set(rx, ry, rz);
      _targetLook.set(
        rx - Math.sin(orbitYaw) * 6,
        ry - Math.sin(orbitPitch) * 3.5,
        rz - Math.cos(orbitYaw) * 6
      );
    } else {
      const rx = selfRig.root.position.x;
      const ry = selfRig.root.position.y;
      const rz = selfRig.root.position.z;
      const outside = rz > HALL_HALF_D - 0.5;
      const cx = rx + Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      const cy = ry + 1.52 + Math.sin(orbitPitch) * orbitDist;
      const cz = rz + Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      const tipsySway =
        selfRig.drinkEffect === 'tipsy' && selfRig.drinkEffectTimer > 0
          ? Math.sin(elapsed * 2.8) * 0.28
          : 0;
      const minBoundX = outside ? -YARD_HALF_W + 1.0 : -HALL_HALF_W + 0.9;
      const maxBoundX = outside ? YARD_HALF_W - 1.0 : HALL_HALF_W - 0.9;
      const maxZ = outside ? 48.0 : 41.0;
      _targetCamPos.set(
        Math.max(minBoundX, Math.min(maxBoundX, cx + tipsySway)),
        Math.max(1.15, Math.min(outside ? 18.0 : HALL_H - 0.55, cy)),
        Math.max(-HALL_HALF_D + 0.9, Math.min(maxZ, cz))
      );
      _targetLook.set(rx, ry + 1.18 + selfRig.jumpY * 0.4, rz);
    }

    selfRig.root.visible = cameraMode !== 'first';
    camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7.5, dt);
    camera.lookAt(_targetLook);
    camera.updateMatrixWorld();

    // Project the 4 corners of the giant 13.2m x 7.4m cinema screen BEFORE rendering so the WebGL cutout
    // and CSS3D full-movie iframe align in the exact same frame with zero lag or foreground clipping.
    const cw = renderer.domElement.clientWidth;
    const ch = renderer.domElement.clientHeight;
    let screenInFront = false;
    let screenQuad: WorldScreenQuad | null = null;
    if (callbacks.onScreenQuad || embedScreenActive) {
      const sz = -HALL_HALF_D + 0.33;
      const sy = 4.25;
      const hw = 6.62;
      const hh = 3.72;
      const projectCorner = (x: number, y: number, z: number) => {
        _vec3.set(x, y, z).project(camera);
        return {
          x: (_vec3.x * 0.5 + 0.5) * cw,
          y: (-_vec3.y * 0.5 + 0.5) * ch,
          z: _vec3.z,
        };
      };
      const tl = projectCorner(-hw, sy + hh, sz);
      const tr = projectCorner(hw, sy + hh, sz);
      const br = projectCorner(hw, sy - hh, sz);
      const bl = projectCorner(-hw, sy - hh, sz);
      const area =
        (tl.x * tr.y - tr.x * tl.y) +
        (tr.x * br.y - br.x * tr.y) +
        (br.x * bl.y - bl.x * br.y) +
        (bl.x * tl.y - tl.x * bl.y);
      screenInFront =
        camera.position.z > sz + 0.35 &&
        tl.z > -1 &&
        tl.z < 1 &&
        tr.z > -1 &&
        tr.z < 1 &&
        br.z > -1 &&
        br.z < 1 &&
        bl.z > -1 &&
        bl.z < 1 &&
        Number.isFinite(area) &&
        area >= 900;
      screenQuad = {
        visible: screenInFront,
        tl: { x: tl.x, y: tl.y },
        tr: { x: tr.x, y: tr.y },
        br: { x: br.x, y: br.y },
        bl: { x: bl.x, y: bl.y },
      };
    }

    const wantCutout = embedScreenActive && screenInFront;
    const nextScreenMat: THREE.Material = wantCutout ? screenCutoutMat : screenDisplayMat;
    if (screenDisplay.material !== nextScreenMat) {
      screenDisplay.material = nextScreenMat;
    }

    renderer.render(scene, camera);

    // Project 2D avatar name tags & bubbles
    const projections: WorldAvatarProjection[] = [];
    const pushProj = (uid: string, rig: AvatarRig, isSelf: boolean) => {
      _vec3.set(
        rig.root.position.x,
        rig.root.position.y + rig.bodyGroup.position.y + 1.96,
        rig.root.position.z
      );
      _vec3.project(camera);
      const visible = _vec3.z > -1 && _vec3.z < 1;
      projections.push({
        uid,
        name: rig.displayName,
        x: (_vec3.x * 0.5 + 0.5) * cw,
        y: (-_vec3.y * 0.5 + 0.5) * ch,
        visible,
        isSelf,
        isSpeaking: rig.isSpeaking,
        isSitting: rig.isSitting,
        bubbleText: rig.bubbleText,
        reactionEmoji: rig.reactionEmoji,
      });
    };
    pushProj(selfMeta.uid, selfRig, true);
    pushProj('npc_marco_bartender', marcoRig, false);
    remoteRigs.forEach((rig, uid) => pushProj(uid, rig, false));
    callbacks.onProjections(projections);

    if (callbacks.onScreenQuad && screenQuad) {
      callbacks.onScreenQuad(screenQuad);
    }

    // Animate twin 3D studio speakers from live Web Audio bass energy
    speakerEnergyCurrent = THREE.MathUtils.damp(
      speakerEnergyCurrent,
      speakerIsPlaying ? speakerEnergyTarget : 0,
      14,
      dt
    );
    const wooferScale = 1 + speakerEnergyCurrent * 0.14;
    for (const m of speakerWooferMeshes) {
      m.scale.x = wooferScale;
      m.scale.y = wooferScale;
    }
    speakerLedMat.emissiveIntensity = speakerIsPlaying ? 0.8 + speakerEnergyCurrent * 1.9 : 0.32;
    for (const wr of speakerWaveRings) {
      if (!speakerIsPlaying) {
        wr.mesh.visible = false;
        continue;
      }
      wr.phase = (wr.phase + dt * (0.65 + speakerEnergyCurrent * 0.55)) % 1;
      const p = wr.phase;
      wr.mesh.visible = true;
      wr.mesh.scale.setScalar(0.85 + p * 2.4);
      wr.mesh.position.z = 0.5 + p * 1.45;
      wr.mat.opacity = Math.max(0, (1 - p) * (0.28 + speakerEnergyCurrent * 0.42));
    }

    netEmitAccum += dt;
    if (netEmitAccum >= 0.08) {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const isOutdoors =
        selfRig.root.position.z > HALL_HALF_D - 0.1 ||
        Math.abs(selfRig.root.position.x) > HALL_HALF_W;
      callbacks.onListenerMove?.({
        x: selfRig.root.position.x,
        y: selfRig.root.position.y + 1.5,
        z: selfRig.root.position.z,
        fwdX: fwd.x,
        fwdY: fwd.y,
        fwdZ: fwd.z,
        upX: up.x,
        upY: up.y,
        upZ: up.z,
        isOutdoors,
      });
    }
    if (netEmitAccum >= 0.1) {
      netEmitAccum = 0;
      callbacks.onSelfMove?.({
        uid: selfMeta.uid,
        displayName: selfMeta.displayName,
        x: selfRig.targetX,
        y: selfRig.targetY,
        z: selfRig.targetZ,
        rotY: selfRig.targetRotY,
        jumpY: selfRig.jumpY,
        isSitting: selfRig.isSitting,
        isMoving: selfRig.isMoving,
        isSpeaking: selfRig.isSpeaking,
        isDancing: selfRig.isDancing,
        isSipping: selfRig.isSipping,
        isWaving: selfRig.waveTimer > 0,
        isCheers: selfRig.cheersTimer > 0,
        petId: selfPetId,
        auraId: selfAuraId,
        isSwimming: selfIsSwimming,
        heldDrinkEmoji: selfRig.heldDrinkEmoji,
        heldDrinkColor: selfRig.heldDrinkColor,
        drinkEffect: selfRig.drinkEffect,
        bubbleText: selfRig.bubbleText,
        reactionEmoji: selfRig.reactionEmoji,
      });
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };

  if (!isSoftwareGl) renderer.compile(scene, camera);
  drawScreenCanvas(screenCtx, screenCanvas.width, screenCanvas.height, 0, serverName, design);
  screenCanvasTex.needsUpdate = true;
  tick();

  return {
    updateDesign: applyDesign,
    setSelfSpeaking: (speaking) => {
      selfRig.isSpeaking = speaking;
    },
    setSelfBubble: (text) => {
      selfRig.bubbleText = text;
    },
    setSelfReaction: (emoji) => {
      selfRig.reactionEmoji = emoji;
    },
    setSelfCharacter: (characterId) => {
      applyCharacterToRig(selfRig, getWorldCharacter(characterId), true);
    },
    setSelfDrink: (drink) => {
      if (!drink) {
        selfRig.heldDrinkEmoji = undefined;
        selfRig.heldDrinkColor = undefined;
        selfRig.drinkEffect = 'none';
        selfRig.drinkEffectTimer = 0;
        selfRig.drinkGroup.visible = false;
        return;
      }
      selfRig.heldDrinkEmoji = drink.emoji;
      selfRig.heldDrinkColor = drink.color;
      selfRig.drinkLiquidMat.color.set(drink.color);
      selfRig.drinkLiquidMat.emissive.set(drink.color);
      selfRig.drinkGroup.visible = true;
      selfRig.drinkEffect = drink.effect;
      selfRig.drinkEffectTimer = drink.effect === 'none' ? 0 : 22;
      selfRig.sipTimer = 1.25;
    },
    setNpcBubble: (text) => {
      marcoRig.bubbleText = text;
    },
    setSpeakerLevel: (energy, isPlaying) => {
      speakerEnergyTarget = Math.max(0, Math.min(1, energy));
      speakerIsPlaying = isPlaying;
    },
    setSelfPet,
    setSelfAura,
    setWeather: (weather) => weatherSys.setWeather(weather),
    setCameraMode: (mode) => {
      cameraMode = mode;
      if (mode === 'third') camPreset = 'follow';
    },
    setQuality: (q) => {
      if (q === 'lite') {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
      } else if (q === 'balanced') {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.shadowMap.enabled = true;
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
      }
    },
    triggerConfetti: (x, z) => {
      partyFx.triggerConfetti(x ?? selfRig.root.position.x, z ?? selfRig.root.position.z);
    },
    triggerFireworks: () => partyFx.triggerFireworks(0, POOL_CENTER_Z),
    triggerLanterns: () => partyFx.triggerLanterns(0, POOL_CENTER_Z),
    teleportTo: (x, z) => {
      walkGoal = null;
      selfRig.isSitting = false;
      selfRig.targetX = x;
      selfRig.targetZ = z;
      selfRig.root.position.x = x;
      selfRig.root.position.z = z;
      selfRig.targetY = 0;
      selfRig.root.position.y = 0;
    },
    capturePhotoDataUrl: () => {
      const prevMat = screenDisplay.material;
      screenDisplay.material = screenDisplayMat;
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      screenDisplay.material = prevMat;
      return dataUrl;
    },
    setFreeLookEnabled,
    setEmbedScreenActive: (active) => {
      embedScreenActive = active;
    },
    toggleSit,
    triggerJump,
    triggerWave,
    triggerSip,
    triggerCheers,
    triggerDance,
    attachVideoElement: (video, movieTitle) => {
      if (activeCanvasTex) {
        activeCanvasTex.dispose();
        activeCanvasTex = null;
      }
      // Keep the existing texture & frozen frame if this exact video element is already attached
      if (video && activeVideoEl === video && activeVideoTex) {
        screenDisplayMat.map = activeVideoTex;
        blitVideoFrame(false);
        if (movieTitle) {
          design = { ...design, tvState: { ...design.tvState, title: movieTitle } };
        }
        screenDisplayMat.needsUpdate = true;
        return;
      }
      cleanupVideoAttachment();
      if (video) {
        const c = document.createElement('canvas');
        c.width = 1280;
        c.height = 720;
        const ctx = c.getContext('2d');
        activeVideoEl = video;
        if (ctx) {
          activeVideoMirrorCanvas = c;
          activeVideoMirrorCtx = ctx;
          activeVideoUsingMirror = true;
          hasBlittedVideoFrame = false;
          const ct = new THREE.CanvasTexture(c);
          ct.colorSpace = THREE.SRGBColorSpace;
          ct.anisotropy = maxAniso;
          activeVideoTex = ct;
          screenDisplayMat.map = ct;
          const handleRefresh = () => blitVideoFrame(true);
          video.addEventListener('loadeddata', handleRefresh);
          video.addEventListener('canplay', handleRefresh);
          video.addEventListener('playing', handleRefresh);
          video.addEventListener('seeked', handleRefresh);
          detachVideoListeners = () => {
            video.removeEventListener('loadeddata', handleRefresh);
            video.removeEventListener('canplay', handleRefresh);
            video.removeEventListener('playing', handleRefresh);
            video.removeEventListener('seeked', handleRefresh);
          };
          blitVideoFrame(true);
        } else {
          const vt = new THREE.VideoTexture(video);
          vt.colorSpace = THREE.SRGBColorSpace;
          activeVideoTex = vt;
          screenDisplayMat.map = vt;
        }
      } else {
        screenDisplayMat.map = screenCanvasTex;
      }
      if (movieTitle) {
        design = { ...design, tvState: { ...design.tvState, title: movieTitle } };
      }
      screenDisplayMat.needsUpdate = true;
    },
    attachCanvasSource: (canvas, movieTitle) => {
      cleanupVideoAttachment();
      if (activeCanvasTex) {
        activeCanvasTex.dispose();
        activeCanvasTex = null;
      }
      if (canvas) {
        const ct = new THREE.CanvasTexture(canvas);
        ct.colorSpace = THREE.SRGBColorSpace;
        ct.anisotropy = maxAniso;
        activeCanvasTex = ct;
        screenDisplayMat.map = ct;
      } else {
        screenDisplayMat.map = screenCanvasTex;
      }
      if (movieTitle) {
        design = { ...design, tvState: { ...design.tvState, title: movieTitle } };
      }
      screenDisplayMat.needsUpdate = true;
    },
    markCanvasSourceUpdated: () => {
      if (activeCanvasTex) {
        activeCanvasTex.needsUpdate = true;
      }
    },
    syncRemotePeers: (peers) => {
      const seen = new Set<string>();
      for (const p of peers) {
        if (p.uid === selfMeta.uid) continue;
        seen.add(p.uid);
        let rig = remoteRigs.get(p.uid);
        const targetPy =
          typeof p.y === 'number' && Number.isFinite(p.y)
            ? p.y
            : resolveFloorHeight(p.x, p.z, rig?.targetY ?? 0);
        if (!rig) {
          rig = createChibiAvatar(
            p.displayName,
            p.outfitColor || '#ec4899',
            p.hairColor || '#1d1d2b',
            contactShadowTex
          );
          rig.isRemote = true;
          rig.root.position.set(p.x, targetPy, p.z);
          rig.root.rotation.y = p.rotY;
          rig.targetX = p.x;
          rig.targetZ = p.z;
          rig.targetY = targetPy;
          scene.add(rig.root);
          remoteRigs.set(p.uid, rig);
        } else if (
          Math.hypot(p.x - rig.root.position.x, p.z - rig.root.position.z) > 9.0 ||
          Math.abs(targetPy - rig.root.position.y) > 2.2
        ) {
          // Intentional zone jump / teleport: snap cleanly instead of streaking across rooms
          rig.root.position.set(p.x, targetPy, p.z);
        }
        rig.displayName = p.displayName;
        rig.targetX = p.x;
        rig.targetZ = p.z;
        rig.targetY = targetPy;
        rig.targetRotY = p.rotY;
        rig.remoteJumpY = typeof p.jumpY === 'number' ? Math.max(0, p.jumpY) : 0;
        rig.isSitting = p.isSitting;
        rig.isMoving = p.isMoving;
        rig.isSpeaking = Boolean(p.isSpeaking);
        rig.isSwimming = Boolean(p.isSwimming);
        rig.isWaving = Boolean(p.isWaving);
        rig.isCheers = Boolean(p.isCheers);
        if (p.characterId && p.characterId !== rig.characterId) {
          applyCharacterToRig(rig, getWorldCharacter(p.characterId), false);
        }
        if (p.outfitColor) rig.outfitMat.color.set(p.outfitColor);
        if (p.hairColor) rig.hairMat.color.set(p.hairColor);
        rig.heldDrinkEmoji = p.heldDrinkEmoji;
        rig.drinkGroup.visible = Boolean(p.heldDrinkEmoji);
        if (p.heldDrinkColor) {
          rig.drinkLiquidMat.color.set(p.heldDrinkColor);
          rig.drinkLiquidMat.emissive.set(p.heldDrinkColor);
        }
        rig.drinkEffect = p.drinkEffect ?? 'none';
        rig.isDancing = Boolean(p.isDancing);
        rig.isSipping = Boolean(p.isSipping);
        rig.bubbleText =
          p.bubbleText && p.bubbleAtMs && Date.now() - p.bubbleAtMs < 6500
            ? p.bubbleText
            : p.isTyping
            ? 'typing...'
            : undefined;
        rig.reactionEmoji =
          p.reactionEmoji && p.reactionAtMs && Date.now() - p.reactionAtMs < 2800
            ? p.reactionEmoji
            : undefined;

        const nextPetId: WorldPetId = p.petId ?? 'none';
        const curPet = remotePets.get(p.uid);
        if (curPet?.id !== nextPetId) {
          if (curPet) {
            scene.remove(curPet.mesh);
            remotePets.delete(p.uid);
          }
          const createdPet = createPetMesh(nextPetId);
          if (createdPet) {
            createdPet.position.set(p.x + 1.0, rig.root.position.y, p.z + 0.5);
            scene.add(createdPet);
            remotePets.set(p.uid, { id: nextPetId, mesh: createdPet });
          }
        }

        const nextAuraId: WorldAuraId = p.auraId ?? 'none';
        const curAura = remoteAuras.get(p.uid);
        if (curAura?.id !== nextAuraId) {
          if (curAura) {
            rig.root.remove(curAura.group);
            remoteAuras.delete(p.uid);
          }
          const createdAura = createAuraGroup(nextAuraId);
          if (createdAura) {
            rig.root.add(createdAura);
            remoteAuras.set(p.uid, { id: nextAuraId, group: createdAura });
          }
        }
      }
      remoteRigs.forEach((rig, uid) => {
        if (!seen.has(uid)) {
          scene.remove(rig.root);
          remoteRigs.delete(uid);
          const rp = remotePets.get(uid);
          if (rp) {
            scene.remove(rp.mesh);
            remotePets.delete(uid);
          }
          const ra = remoteAuras.get(uid);
          if (ra) {
            rig.root.remove(ra.group);
            remoteAuras.delete(uid);
          }
        }
      });
    },
    focusCameraPreset: (preset) => {
      camPreset = preset;
    },
    goToZone: (zone) => {
      const z = ZONE_SPAWNS[zone];
      walkGoal = null;
      selfRig.isSitting = false;
      selfRig.targetX = z.x;
      selfRig.targetZ = z.z;
      selfRig.targetY = z.y;
      selfRig.root.position.x = z.x;
      selfRig.root.position.z = z.z;
      selfRig.root.position.y = z.y;
      selfRig.targetRotY = z.rotY;
      orbitYaw = z.yaw;
      orbitPitch = z.pitch;
      orbitDist = z.dist;
      camPreset = 'follow';
    },
    setInputEnabled: (enabled) => {
      inputEnabled = enabled;
      if (!enabled) {
        codes.clear();
        hasFreeAnchor = false;
      }
    },
    resize: () => {
      const nw = Math.max(container.clientWidth, 120);
      const nh = Math.max(container.clientHeight, 80);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      setFreeLookEnabled(false);
      inputTarget.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      inputTarget.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      floorPbr.map.dispose();
      floorPbr.bumpMap.dispose();
      deckPbr.map.dispose();
      deckPbr.bumpMap.dispose();
      rugTex.dispose();
      wallTex.dispose();
      grassTex.dispose();
      poolTex.dispose();
      skyTex.dispose();
      envTex.dispose();
      weatherSys.dispose();
      partyFx.dispose();
      ledFloor.dispose();
      contactShadowTex.dispose();
      screenCanvasTex.dispose();
      screenCutoutMat.dispose();
      cleanupVideoAttachment();
      activeCanvasTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}

