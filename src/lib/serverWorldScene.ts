import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DEFAULT_SERVER_WORLD_DESIGN,
  ServerWorldDesign,
  WORLD_FLOOR_PRESETS,
  WorldAvatarProjection,
  WorldLightingMood,
  WorldRemotePeerState,
  WorldZoneId,
} from './serverWorldRoom';

export interface ServerWorldSelfState {
  uid: string;
  displayName: string;
  x: number;
  z: number;
  rotY: number;
  isSitting: boolean;
  isMoving: boolean;
  isSpeaking: boolean;
  bubbleText?: string;
  reactionEmoji?: string;
}

export interface ServerWorldController {
  updateDesign: (design: ServerWorldDesign) => void;
  setSelfSpeaking: (speaking: boolean) => void;
  setSelfBubble: (text: string | undefined) => void;
  setSelfReaction: (emoji: string | undefined) => void;
  toggleSit: () => boolean;
  triggerJump: () => void;
  triggerWave: () => void;
  attachVideoElement: (video: HTMLVideoElement | null, movieTitle?: string) => void;
  syncRemotePeers: (peers: WorldRemotePeerState[]) => void;
  focusCameraPreset: (preset: 'follow' | 'cinema' | 'yard' | 'overview') => void;
  goToZone: (zone: WorldZoneId) => void;
  resize: () => void;
  dispose: () => void;
}

export interface ServerWorldCallbacks {
  onProjections: (items: WorldAvatarProjection[]) => void;
  onNearSeatChange: (canSit: boolean, isSitting: boolean) => void;
  onSelfMove?: (state: ServerWorldSelfState) => void;
  onFps?: (fps: number) => void;
  onHoverHint?: (hint: string | null) => void;
  onOpenCinema?: () => void;
  onCycleMood?: (next: WorldLightingMood) => void;
  onInteractNotice?: (text: string, emoji?: string) => void;
}

interface SeatSpot {
  x: number;
  z: number;
  rotY: number;
  y: number;
  kind: 'sofa' | 'armchair' | 'stool' | 'yard';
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
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  speakingRing: THREE.Mesh;
  outfitMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  blinkTimer: number;
  walkPhase: number;
  sitBlend: number;
  jumpY: number;
  jumpVel: number;
  waveTimer: number;
  targetX: number;
  targetZ: number;
  targetRotY: number;
  isSitting: boolean;
  isMoving: boolean;
  isSpeaking: boolean;
  displayName: string;
  bubbleText?: string;
  reactionEmoji?: string;
}

// Grand Estate Dimensions: Hall + Seamless Open Patio + Lush Backyard Courtyard
const HALL_W = 21;
const HALL_D = 17;
const HALL_H = 5.8;
const HALL_HALF_W = HALL_W / 2; // 10.5
const HALL_HALF_D = HALL_D / 2; // 8.5

const YARD_W = 25;
const YARD_MIN_Z = HALL_HALF_D; // 8.5
const YARD_MAX_Z = 25.0;
const DOOR_HALF_W = 3.85; // 7.7m wide open double sliding glass doorway!

const SEATS: SeatSpot[] = [
  // Center U-shaped Cinema Sectional facing North screen (-Z); cushion top y = 0.46
  { x: -1.8, z: -0.9, rotY: Math.PI, y: 0.46, kind: 'sofa', label: 'Sit on Sofa' },
  { x: 0, z: -0.9, rotY: Math.PI, y: 0.46, kind: 'sofa', label: 'Sit on Sofa' },
  { x: 1.8, z: -0.9, rotY: Math.PI, y: 0.46, kind: 'sofa', label: 'Sit on Sofa' },
  { x: -3.2, z: -2.55, rotY: Math.PI * 0.68, y: 0.46, kind: 'sofa', label: 'Sit on Lounge' },
  { x: 3.2, z: -2.55, rotY: -Math.PI * 0.68, y: 0.46, kind: 'sofa', label: 'Sit on Lounge' },
  // Cozy Armchairs; seat cushion top y = 0.46
  { x: -5.4, z: 0.4, rotY: Math.PI * 0.72, y: 0.46, kind: 'armchair', label: 'Sit in Armchair' },
  { x: 5.3, z: 0.4, rotY: -Math.PI * 0.72, y: 0.46, kind: 'armchair', label: 'Sit in Armchair' },
  // Snack Bar Stools; seat top y = 0.68
  { x: 7.4, z: -1.9, rotY: Math.PI / 2, y: 0.68, kind: 'stool', label: 'Sit at Snack Bar' },
  { x: 7.4, z: -0.5, rotY: Math.PI / 2, y: 0.68, kind: 'stool', label: 'Sit at Snack Bar' },
  { x: 7.4, z: 0.9, rotY: Math.PI / 2, y: 0.68, kind: 'stool', label: 'Sit at Snack Bar' },
  // Outdoor Firepit Log Benches; bench top y = 0.34
  { x: 4.5, z: 16.0, rotY: Math.PI, y: 0.34, kind: 'yard', label: 'Sit by Firepit' },
  { x: 4.5, z: 20.6, rotY: 0, y: 0.34, kind: 'yard', label: 'Sit by Firepit' },
  { x: 2.2, z: 18.3, rotY: Math.PI / 2, y: 0.34, kind: 'yard', label: 'Sit by Firepit' },
  { x: 6.8, z: 18.3, rotY: -Math.PI / 2, y: 0.34, kind: 'yard', label: 'Sit by Firepit' },
];

const ZONE_SPAWNS: Record<WorldZoneId, { x: number; z: number; rotY: number; yaw: number; pitch: number; dist: number }> = {
  hall: { x: 0, z: 2.8, rotY: Math.PI, yaw: 0.16, pitch: 0.28, dist: 6.8 },
  cinema: { x: 0, z: -0.6, rotY: Math.PI, yaw: 0, pitch: 0.14, dist: 6.2 },
  reading: { x: -6.9, z: 1.5, rotY: -Math.PI / 2, yaw: 1.05, pitch: 0.26, dist: 5.2 },
  yard: { x: 0, z: 13.8, rotY: 0, yaw: 0.2, pitch: 0.32, dist: 7.6 },
  firepit: { x: 4.5, z: 14.8, rotY: 0, yaw: -0.35, pitch: 0.3, dist: 5.8 },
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

function clampWorldPosition(prevX: number, prevZ: number, nextX: number, nextZ: number): [number, number] {
  let x = nextX;
  let z = nextZ;

  // Keep inside outer estate bounds
  x = Math.max(-HALL_HALF_W + 0.75, Math.min(HALL_HALF_W - 0.75, x));
  if (z > HALL_HALF_D) {
    x = Math.max(-YARD_W / 2 + 1.0, Math.min(YARD_W / 2 - 1.0, x));
  }
  z = Math.max(-HALL_HALF_D + 2.65, Math.min(YARD_MAX_Z - 1.1, z));

  // South glass wall collision (allow passing freely through wide open center doorway!)
  const inDoor = Math.abs(x) < DOOR_HALF_W - 0.35;
  if (!inDoor) {
    if (prevZ <= HALL_HALF_D - 0.3 && z > HALL_HALF_D - 0.38) {
      z = HALL_HALF_D - 0.38;
    } else if (prevZ >= HALL_HALF_D + 0.3 && z < HALL_HALF_D + 0.38) {
      z = HALL_HALF_D + 0.38;
    }
  }

  // Keep out of swimming pool deep water (X: [-9.2, -2.6], Z: [15.6, 22.0])
  const poolMinX = -9.45;
  const poolMaxX = -2.35;
  const poolMinZ = 15.35;
  const poolMaxZ = 22.25;
  if (x > poolMinX && x < poolMaxX && z > poolMinZ && z < poolMaxZ) {
    const dl = Math.abs(x - poolMinX);
    const dr = Math.abs(poolMaxX - x);
    const dt = Math.abs(z - poolMinZ);
    const db = Math.abs(poolMaxZ - z);
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) x = poolMinX;
    else if (m === dr) x = poolMaxX;
    else if (m === dt) z = poolMinZ;
    else z = poolMaxZ;
  }

  // Keep out of center firepit stone ring (4.5, 18.3, radius ~1.15)
  const fx = x - 4.5;
  const fz = z - 18.3;
  const fd = Math.hypot(fx, fz);
  if (fd < 1.2 && fd > 0.001) {
    x = 4.5 + (fx / fd) * 1.2;
    z = 18.3 + (fz / fd) * 1.2;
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

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.418, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.05, -0.03);
  hairCap.rotation.x = -0.15;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.375, 22, 18), hairMat);
  hairBack.position.set(0, 0.02, -0.13);
  hairBack.scale.set(1.06, 0.96, 0.92);
  hairBack.castShadow = true;
  headGroup.add(hairBack);

  const tuftGeo = new THREE.SphereGeometry(0.145, 16, 12);
  const tuft1 = new THREE.Mesh(tuftGeo, hairMat);
  tuft1.position.set(-0.14, 0.36, 0.04);
  tuft1.scale.set(1.1, 0.72, 1.0);
  const tuft2 = new THREE.Mesh(tuftGeo, hairMat);
  tuft2.position.set(0.11, 0.38, 0.0);
  tuft2.scale.set(1.2, 0.78, 1.1);
  const bang = new THREE.Mesh(tuftGeo, hairMat);
  bang.position.set(-0.02, 0.25, 0.29);
  bang.scale.set(1.6, 0.62, 0.55);
  headGroup.add(tuft1, tuft2, bang);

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

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEye,
    rightEye,
    speakingRing,
    outfitMat,
    hairMat,
    blinkTimer: 2 + Math.random() * 2.5,
    walkPhase: 0,
    sitBlend: 0,
    jumpY: 0,
    jumpVel: 0,
    waveTimer: 0,
    targetX: 0,
    targetZ: 2.8,
    targetRotY: Math.PI,
    isSitting: false,
    isMoving: false,
    isSpeaking: false,
    displayName,
  };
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

  // Back center row facing -Z (screen) -> back side faces +Z!
  g.add(makeModule(5.0, 1.05, 0, -0.9, Math.PI));
  // Left angled wing
  g.add(makeModule(2.8, 1.0, -3.2, -2.55, Math.PI * 0.68));
  // Right angled wing
  g.add(makeModule(2.8, 1.0, 3.2, -2.55, -Math.PI * 0.68));

  // Cozy scatter pillows
  [
    [-1.95, 0.62, -1.25, 0.25, pillowA],
    [1.95, 0.62, -1.25, -0.25, pillowB],
    [-3.15, 0.62, -2.4, 0.5, pillowB],
    [3.15, 0.62, -2.4, -0.5, pillowA],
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
  blanket.position.set(0.9, 0.47, -0.88);
  const drop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.05), throwMat);
  drop.position.set(0.9, 0.33, -1.35);
  g.add(blanket, drop);

  return { group: g, fabricMat };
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
  scene.fog = new THREE.FogExp2('#150f29', 0.016);

  const w = Math.max(container.clientWidth, 320);
  const h = Math.max(container.clientHeight, 240);
  const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 120);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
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

  // Gradient Twilight Sky Dome (visible through glass patio doors & outside in yard)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 256;
  const skyCtx = skyCanvas.getContext('2d')!;
  const paintSky = (mood: WorldLightingMood) => {
    const g = skyCtx.createLinearGradient(0, 0, 0, 256);
    if (mood === 'daylight') {
      g.addColorStop(0, '#2c6ec9');
      g.addColorStop(0.5, '#6ca9f5');
      g.addColorStop(0.75, '#c7e3ff');
      g.addColorStop(1, '#dce9d5');
    } else if (mood === 'neon') {
      g.addColorStop(0, '#0a031d');
      g.addColorStop(0.48, '#280f54');
      g.addColorStop(0.75, '#591c6e');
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
    new THREE.SphereGeometry(62, 24, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // Glowing Crescent Moon high above backyard
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 24, 20),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, fog: false })
  );
  moonMesh.position.set(16, 20, 38);
  scene.add(moonMesh);

  // Outdoor Starfield dome points
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 52;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = 8 + r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.32, transparent: true, opacity: 0.8, fog: false })
  );
  scene.add(starPoints);

  // Lighting rig
  const hemi = new THREE.HemisphereLight(0xc4b5fd, 0x3b2416, 0.92);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffe6cc, 1.45);
  keyLight.position.set(-7, 11, 8);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 42;
  keyLight.shadow.camera.left = -18;
  keyLight.shadow.camera.right = 18;
  keyLight.shadow.camera.top = 18;
  keyLight.shadow.camera.bottom = -18;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const tvGlowLight = new THREE.PointLight(design.accentColor, 4.2, 16, 1.5);
  tvGlowLight.position.set(0, 2.8, -HALL_HALF_D + 1.8);
  scene.add(tvGlowLight);

  const lampPointLight = new THREE.PointLight(0xffcf87, 2.4, 10, 1.7);
  lampPointLight.position.set(-8.6, 2.1, -2.5);
  scene.add(lampPointLight);

  const snackPendantLight = new THREE.PointLight(0xffdca0, 2.2, 9.5, 1.8);
  snackPendantLight.position.set(8.6, 3.0, -0.5);
  scene.add(snackPendantLight);

  const poolGlowLight = new THREE.PointLight(0x22d3ee, 2.8, 12, 1.7);
  poolGlowLight.position.set(-5.9, 1.2, 18.8);
  scene.add(poolGlowLight);

  const firePointLight = new THREE.PointLight(0xff8c38, 4.2, 13, 1.6);
  firePointLight.position.set(4.5, 1.2, 18.3);
  scene.add(firePointLight);

  // List of interactive objects for raycasting
  const interactables: InteractableEntry[] = [];
  const walkableFloors: THREE.Object3D[] = [];

  // -------------------- GRAND HALL FLOOR & WALLS --------------------
  const floorPreset = WORLD_FLOOR_PRESETS.find((f) => f.id === design.floorTone) ?? WORLD_FLOOR_PRESETS[0];
  let floorPbr = createWoodPbrTextures(floorPreset.base, floorPreset.grain, 5.5, 4.5);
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

  // Walls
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

  // South Glass Patio Wall with WIDE OPEN center doorway!
  const sideWallW = (HALL_W - DOOR_HALF_W * 2) / 2;
  const southLeft = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, HALL_H, 0.24), wallMat);
  southLeft.position.set(-HALL_HALF_W + sideWallW / 2, HALL_H / 2, HALL_HALF_D);
  const southRight = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, HALL_H, 0.24), wallMat);
  southRight.position.set(HALL_HALF_W - sideWallW / 2, HALL_H / 2, HALL_HALF_D);
  const lintelH = 1.65;
  const southLintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W * 2 + 0.3, lintelH, 0.28), wallMat);
  southLintel.position.set(0, HALL_H - lintelH / 2, HALL_HALF_D);
  scene.add(southLeft, southRight, southLintel);

  // Sleek black aluminum doorway frame
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x181826, roughness: 0.32, metalness: 0.72 });
  [-DOOR_HALF_W, DOOR_HALF_W].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, HALL_H - lintelH, 0.34), frameMat);
    post.position.set(px, (HALL_H - lintelH) / 2, HALL_HALF_D);
    scene.add(post);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF_W * 2 + 0.2, 0.16, 0.36), frameMat);
  doorHeader.position.set(0, HALL_H - lintelH, HALL_HALF_D);
  scene.add(doorHeader);

  // Glass sliding door panels slid open on left & right sides
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9e8ff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.05,
    reflectivity: 0.7,
  });
  [-DOOR_HALF_W - 0.8, DOOR_HALF_W + 0.8].forEach((gx) => {
    const gPane = new THREE.Mesh(new THREE.BoxGeometry(1.9, HALL_H - lintelH - 0.1, 0.05), glassMat);
    gPane.position.set(gx, (HALL_H - lintelH) / 2, HALL_HALF_D + 0.22);
    scene.add(gPane);
  });

  // Architectural Ceiling with Wood Slat Beams & Recessed Warm Lights
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(HALL_W, HALL_D),
    new THREE.MeshStandardMaterial({ color: 0x120b1f, roughness: 0.94 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = HALL_H;
  scene.add(ceiling);

  const beamMat = new THREE.MeshStandardMaterial({ color: 0x3b2419, roughness: 0.72 });
  for (let bz = -6; bz <= 6; bz += 3) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, 0.22, 0.28), beamMat);
    beam.position.set(0, HALL_H - 0.11, bz);
    scene.add(beam);
  }

  // Acoustic walnut wood slat panels flanking the cinema screen
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x4f301e, roughness: 0.65 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.11, HALL_H - 0.6, 0.08), slatMat);
      slat.position.set(side * (5.25 + i * 0.34), HALL_H / 2 - 0.1, -HALL_HALF_D + 0.08);
      scene.add(slat);
    }
  }

  // Cozy Geometric Woven Lounge Rug (ZERO harsh blue spiral!)
  let rugTex = createCozyWovenRugTexture(design.rugColor);
  rugTex.anisotropy = maxAniso;
  const rugMat = new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95, metalness: 0.0 });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.035, 6.2), rugMat);
  rug.position.set(0, 0.018, -2.1);
  rug.receiveShadow = true;
  scene.add(rug);
  walkableFloors.push(rug);

  // -------------------- UNIQUE VOSKCHAT 3D CINEMA STAGE --------------------
  const stageDais = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.24, 2.3),
    new THREE.MeshStandardMaterial({ color: 0x261835, roughness: 0.52, metalness: 0.12 })
  );
  stageDais.position.set(0, 0.12, -HALL_HALF_D + 1.15);
  stageDais.receiveShadow = true;
  scene.add(stageDais);

  const screenLedMat = new THREE.MeshBasicMaterial({ color: design.accentColor });
  const stageLed = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.04, 0.04), screenLedMat);
  stageLed.position.set(0, 0.24, -HALL_HALF_D + 2.3);
  scene.add(stageLed);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024;
  screenCanvas.height = 576;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenCanvasTex = new THREE.CanvasTexture(screenCanvas);
  screenCanvasTex.colorSpace = THREE.SRGBColorSpace;
  screenCanvasTex.anisotropy = maxAniso;
  let activeVideoTex: THREE.VideoTexture | null = null;

  const screenFrame = new THREE.Mesh(
    new THREE.BoxGeometry(8.68, 4.94, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x0b0812, roughness: 0.28, metalness: 0.7 })
  );
  screenFrame.position.set(0, 2.95, -HALL_HALF_D + 0.16);
  screenFrame.castShadow = true;
  scene.add(screenFrame);

  // Gold marquee outer accent bezel
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c76b,
    emissive: 0xd99b26,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.8,
  });
  const topBezel = new THREE.Mesh(new THREE.BoxGeometry(8.84, 0.08, 0.22), goldMat);
  topBezel.position.set(0, 5.44, -HALL_HALF_D + 0.17);
  const botBezel = new THREE.Mesh(new THREE.BoxGeometry(8.84, 0.08, 0.22), goldMat);
  botBezel.position.set(0, 0.48, -HALL_HALF_D + 0.17);
  scene.add(topBezel, botBezel);

  const screenDisplayMat = new THREE.MeshBasicMaterial({ map: screenCanvasTex });
  const screenDisplay = new THREE.Mesh(new THREE.PlaneGeometry(8.36, 4.7), screenDisplayMat);
  screenDisplay.position.set(0, 2.95, -HALL_HALF_D + 0.26);
  scene.add(screenDisplay);

  interactables.push({
    object: screenDisplay,
    label: 'Click to open Voskchat 3D Cinema',
    action: () => callbacks.onOpenCinema?.(),
  });

  // Animated Plush Velvet Theater Curtains framing the screen
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x5c183c, roughness: 0.92, metalness: 0.04 });
  const leftCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.15, 0.2), curtainMat);
  leftCurtain.position.set(-4.35, 2.95, -HALL_HALF_D + 0.36);
  const rightCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.15, 0.2), curtainMat);
  rightCurtain.position.set(4.35, 2.95, -HALL_HALF_D + 0.36);
  scene.add(leftCurtain, rightCurtain);

  // Overhead Ceiling Cinema Projector + Soft Volumetric Light Beam Cone!
  const projectorBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.24, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1e1a2b, roughness: 0.35, metalness: 0.6 })
  );
  projectorBody.position.set(0, HALL_H - 0.55, 0.2);
  const projLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16),
    new THREE.MeshBasicMaterial({ color: 0xf3e8ff })
  );
  projLens.rotation.x = Math.PI / 2;
  projLens.position.set(0, HALL_H - 0.55, -0.06);
  scene.add(projectorBody, projLens);

  const beamConeMat = new THREE.MeshBasicMaterial({
    color: design.accentColor,
    transparent: true,
    opacity: 0.045,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.5, 8.6, 20, 1, true), beamConeMat);
  beamCone.position.set(0, 4.1, -4.2);
  beamCone.rotation.x = Math.PI * 0.41;
  scene.add(beamCone);

  // -------------------- FURNITURE INSIDE GRAND HALL --------------------
  const sofaBuilt = createUShapedSectional(design.sofaColor);
  scene.add(sofaBuilt.group);
  interactables.push({
    object: sofaBuilt.group,
    label: 'Click to sit on Sofa',
    action: () => moveToSeat(SEATS[1]),
  });

  // Coffee table in front of sofa with Popcorn Bucket + Glowing Candle
  const coffeeTableGroup = new THREE.Group();
  const tableTopMat = new THREE.MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.36, metalness: 0.08 });
  const legMatDark = new THREE.MeshStandardMaterial({ color: 0x1a1724, roughness: 0.4, metalness: 0.55 });
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.09, 1.15), tableTopMat);
  cTop.position.set(0, 0.46, -2.55);
  cTop.castShadow = true;
  cTop.receiveShadow = true;
  coffeeTableGroup.add(cTop);
  [[-1.08, -2.98], [1.08, -2.98], [-1.08, -2.12], [1.08, -2.12]].forEach(([lx, lz]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.46, 10), legMatDark);
    l.position.set(lx, 0.23, lz);
    l.castShadow = true;
    coffeeTableGroup.add(l);
  });
  // Striped popcorn bucket!
  const popcorn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.1, 0.24, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 })
  );
  popcorn.position.set(-0.45, 0.62, -2.55);
  const popTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 })
  );
  popTop.scale.set(1, 0.45, 1);
  popTop.position.set(-0.45, 0.75, -2.55);
  // Warm candle
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.11, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.85 })
  );
  candle.position.set(0.55, 0.56, -2.55);
  coffeeTableGroup.add(popcorn, popTop, candle);
  scene.add(coffeeTableGroup);

  const armchairsGroup = new THREE.Group();
  const cLeft = createArmchair();
  cLeft.position.set(-5.4, 0, 0.4);
  cLeft.rotation.y = Math.PI * 0.72;
  const cRight = createArmchair();
  cRight.position.set(5.3, 0, 0.4);
  cRight.rotation.y = -Math.PI * 0.72;
  armchairsGroup.add(cLeft, cRight);
  scene.add(armchairsGroup);
  interactables.push({
    object: cLeft,
    label: 'Click to sit in Armchair',
    action: () => moveToSeat(SEATS[5]),
  });
  interactables.push({
    object: cRight,
    label: 'Click to sit in Armchair',
    action: () => moveToSeat(SEATS[6]),
  });

  const ottomanGroup = new THREE.Group();
  const pouf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.48, 0.36, 22),
    new THREE.MeshStandardMaterial({ color: 0xc26c57, roughness: 0.9 })
  );
  pouf.position.set(-2.3, 0.18, 1.35);
  pouf.castShadow = true;
  ottomanGroup.add(pouf);
  scene.add(ottomanGroup);

  // Reading Corner: Tall Bookshelf + Interactive Vinyl Record Player + Floor Lamp + Sleepy Kitty
  const bookshelfGroup = new THREE.Group();
  const shelfWood = new THREE.MeshStandardMaterial({ color: 0x523426, roughness: 0.6 });
  const bsBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.08), shelfWood);
  bsBack.position.set(0, 1.6, -0.22);
  bookshelfGroup.add(bsBack);
  [-1.26, 0, 1.26].forEach((sx) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 0.48), shelfWood);
    side.position.set(sx, 1.6, 0);
    side.castShadow = true;
    bookshelfGroup.add(side);
  });
  [0.12, 0.76, 1.4, 2.04, 2.68, 3.16].forEach((sy) => {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 0.48), shelfWood);
    sh.position.set(0, sy, 0);
    bookshelfGroup.add(sh);
  });
  const bookColors = [0xc4b5fd, 0xf9a8d4, 0x93c5fd, 0xfde68a, 0x6ee7b7, 0xfdba74];
  [0.15, 0.79, 1.43, 2.07].forEach((baseY, rIdx) => {
    for (let i = 0; i < 11; i++) {
      const bh = 0.34 + ((i + rIdx) % 3) * 0.06;
      const bk = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, bh, 0.28),
        new THREE.MeshStandardMaterial({ color: bookColors[(i + rIdx * 2) % bookColors.length], roughness: 0.72 })
      );
      bk.position.set(-1.0 + i * 0.19, baseY + bh / 2, 0.02);
      bookshelfGroup.add(bk);
    }
  });
  bookshelfGroup.position.set(-HALL_HALF_W + 0.34, 0, 2.2);
  bookshelfGroup.rotation.y = Math.PI / 2;
  scene.add(bookshelfGroup);

  // Interactive Vinyl Record Player!
  let vinylSpinning = true;
  const vinylGroup = new THREE.Group();
  const vinylStand = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.78, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x5d3926, roughness: 0.5 })
  );
  vinylStand.position.y = 0.39;
  vinylStand.castShadow = true;
  const deckBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.08, 0.54),
    new THREE.MeshStandardMaterial({ color: 0x1b1628, roughness: 0.3, metalness: 0.45 })
  );
  deckBase.position.set(0, 0.82, 0);
  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.015, 28),
    new THREE.MeshStandardMaterial({ color: 0x0b0b12, roughness: 0.22, metalness: 0.65 })
  );
  vinylDisc.position.set(-0.06, 0.87, 0);
  const vinylLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.018, 18),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 })
  );
  vinylDisc.add(vinylLabel);
  vinylGroup.add(vinylStand, deckBase, vinylDisc);
  vinylGroup.position.set(-9.4, 0, -1.3);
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
    new THREE.CylinderGeometry(0.26, 0.32, 0.06, 20),
    new THREE.MeshStandardMaterial({ color: 0x262030, roughness: 0.38, metalness: 0.6 })
  );
  lampBase.position.set(-8.6, 0.03, -2.5);
  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 2.25, 12),
    new THREE.MeshStandardMaterial({ color: 0x2c2438, roughness: 0.35, metalness: 0.7 })
  );
  lampPole.position.set(-8.6, 1.15, -2.5);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.4, 0.44, 22, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xfff3dc,
      emissive: 0xffc87a,
      emissiveIntensity: 0.72,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  lampShade.position.set(-8.6, 2.24, -2.5);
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

  // Adorable Interactive Sleepy Kitty (breathes & swishes tail; click to pet!)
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
  kittyGroup.position.set(-5.8, 0, 3.6);
  scene.add(kittyGroup);
  interactables.push({
    object: kittyGroup,
    label: 'Click Kitty to pet',
    action: () => {
      kittyHappyTimer = 2.0;
      callbacks.onInteractNotice?.('Mrrrow! Kitty loves pets', '❤️');
    },
  });

  // Cinema Snack Bar Counter on Right Side (+X)
  const snackGroup = new THREE.Group();
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x3f2920, roughness: 0.48 });
  const marbleTopMat = new THREE.MeshStandardMaterial({ color: 0xece8e1, roughness: 0.22, metalness: 0.08 });
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.96, 4.8), counterMat);
  counterBase.position.set(8.6, 0.48, -0.5);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 5.05), marbleTopMat);
  counterTop.position.set(8.56, 1.0, -0.5);
  counterTop.castShadow = true;
  snackGroup.add(counterBase, counterTop);

  // Bar stools
  [-1.9, -0.5, 0.9].forEach((sz) => {
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 10), legMatDark);
    sPost.position.set(7.4, 0.31, sz);
    const sSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.22, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.72 })
    );
    sSeat.position.set(7.4, 0.64, sz);
    sSeat.castShadow = true;
    snackGroup.add(sPost, sSeat);
  });

  // Hanging warm globe pendant lights over Snack Bar
  [-1.8, -0.5, 0.8].forEach((pz) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.3, 6), legMatDark);
    cord.position.set(8.55, HALL_H - 1.15, pz);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe4a8 })
    );
    globe.position.set(8.55, HALL_H - 2.35, pz);
    snackGroup.add(cord, globe);
  });
  scene.add(snackGroup);

  // Indoor Lush Plants
  const plantsGroup = new THREE.Group();
  [
    [-9.1, -6.9, 1.3],
    [9.1, -6.9, 1.35],
    [-9.2, 6.9, 1.15],
    [9.1, 6.9, 1.2],
  ].forEach(([px, pz, sc]) => {
    const p = createPottedPlant(sc);
    p.position.set(px, 0, pz);
    plantsGroup.add(p);
  });
  scene.add(plantsGroup);

  // Indoor Twinkling Fairy Lights along ceiling beams
  const bulbCount = 46;
  const fairyMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe8a3 }),
    bulbCount
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bulbCount; i++) {
    const t = i / (bulbCount - 1);
    const x = -HALL_HALF_W + 0.8 + t * (HALL_W - 1.6);
    const sag = Math.sin(t * Math.PI * 6) * 0.14;
    dummy.position.set(x, HALL_H - 0.55 - Math.abs(sag), -HALL_HALF_D + 0.45);
    dummy.updateMatrix();
    fairyMesh.setMatrixAt(i, dummy.matrix);
  }
  fairyMesh.instanceMatrix.needsUpdate = true;
  scene.add(fairyMesh);

  // -------------------- LUSH BACKYARD COURTYARD (+Z) --------------------
  // Cedar Wooden Deck Terrace right outside open sliding doors
  const deckPbr = createWoodPbrTextures('#784c30', '#52301c', 4.5, 2.2);
  deckPbr.map.anisotropy = maxAniso;
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(16.5, 0.16, 5.2),
    new THREE.MeshStandardMaterial({
      map: deckPbr.map,
      bumpMap: deckPbr.bumpMap,
      bumpScale: 0.02,
      roughness: 0.72,
    })
  );
  deck.position.set(0, -0.06, HALL_HALF_D + 2.6);
  deck.receiveShadow = true;
  scene.add(deck);
  walkableFloors.push(deck);

  // Timber Pergola over Deck with String Fairy Lights
  const pergolaMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1f, roughness: 0.75 });
  [-6.8, -2.4, 2.4, 6.8].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), pergolaMat);
    post.position.set(px, 1.8, HALL_HALF_D + 4.9);
    post.castShadow = true;
    scene.add(post);
  });
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.22, 0.28), pergolaMat);
  mainBeam.position.set(0, 3.6, HALL_HALF_D + 4.9);
  scene.add(mainBeam);
  for (let rx = -6.4; rx <= 6.4; rx += 1.6) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 5.2), pergolaMat);
    rafter.position.set(rx, 3.74, HALL_HALF_D + 2.6);
    scene.add(rafter);
  }

  // Lush Grass Lawn extending out across Backyard
  const grassTex = createGrassTexture();
  grassTex.anisotropy = maxAniso;
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(YARD_W + 24, 28),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.08, 22);
  lawn.receiveShadow = true;
  scene.add(lawn);
  walkableFloors.push(lawn);

  // Stone Stepping Pavers Path from Deck to Yard
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9fa3b0, roughness: 0.85 });
  [
    [0, 14.8], [-0.4, 16.0], [0.2, 17.2], [0.0, 18.5],
    [1.2, 18.4], [-1.4, 18.6],
  ].forEach(([sx, sz]) => {
    const paver = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.06, 8), stoneMat);
    paver.position.set(sx, -0.04, sz);
    paver.receiveShadow = true;
    scene.add(paver);
  });

  // Glowing Backyard Swimming Pool with Animated Ripple Texture!
  const poolTex = createPoolWaterTexture();
  poolTex.anisotropy = maxAniso;
  const poolRimMat = new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.55 });
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 6.6), poolRimMat);
  poolRim.position.set(-5.9, -0.04, 18.8);
  poolRim.receiveShadow = true;
  scene.add(poolRim);

  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(6.1, 5.9),
    new THREE.MeshStandardMaterial({
      map: poolTex,
      color: 0x38bdf8,
      emissive: 0x0891b2,
      emissiveIntensity: 0.48,
      roughness: 0.12,
      metalness: 0.2,
    })
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(-5.9, 0.04, 18.8);
  scene.add(poolWater);
  interactables.push({
    object: poolWater,
    label: 'Click Pool to splash',
    action: () => callbacks.onInteractNotice?.('Cool shimmering pool!', '💦'),
  });

  // Cozy Stone Outdoor Firepit with Dancing Animated Flames & Log Benches
  const firepitGroup = new THREE.Group();
  const stoneRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.2, 10, 18),
    new THREE.MeshStandardMaterial({ color: 0x5d5c66, roughness: 0.92 })
  );
  stoneRing.rotation.x = Math.PI / 2;
  stoneRing.position.set(4.5, 0.14, 18.3);
  stoneRing.castShadow = true;
  firepitGroup.add(stoneRing);

  const emberBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 0.1, 14),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
  );
  emberBase.position.set(4.5, 0.06, 18.3);
  firepitGroup.add(emberBase);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9 });
  const flameCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 8), flameMat);
  flameCone.position.set(4.5, 0.62, 18.3);
  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.7, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  flameCore.position.set(4.5, 0.48, 18.3);
  firepitGroup.add(flameCone, flameCore);

  // Curved Log Benches around firepit
  const logMat = new THREE.MeshStandardMaterial({ color: 0x623b24, roughness: 0.88 });
  SEATS.filter((s) => s.kind === 'yard').forEach((s) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.34, 0.42), logMat);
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

  // Cedar Backyard Perimeter Fence + Swaying Stylized Trees
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x4b3120, roughness: 0.85 });
  const backFence = new THREE.Mesh(new THREE.BoxGeometry(YARD_W, 2.2, 0.18), fenceMat);
  backFence.position.set(0, 1.0, YARD_MAX_Z);
  const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 16.5), fenceMat);
  leftFence.position.set(-YARD_W / 2, 1.0, 16.75);
  const rightFence = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 16.5), fenceMat);
  rightFence.position.set(YARD_W / 2, 1.0, 16.75);
  scene.add(backFence, leftFence, rightFence);

  const swayTrees: THREE.Group[] = [];
  [
    [-11.0, 14.0, 1.15, 0x266e46],
    [-11.2, 23.0, 1.35, 0x2d7d4d],
    [-4.5, 24.4, 1.25, 0x226341],
    [1.8, 24.2, 1.1, 0x308252],
    [9.8, 23.8, 1.35, 0x256944],
    [11.2, 14.2, 1.2, 0x2d7c4f],
  ].forEach(([tx, tz, sc, col]) => {
    const tr = createStyledTree(sc, col);
    tr.position.set(tx, -0.05, tz);
    scene.add(tr);
    swayTrees.push(tr);
  });

  // Floating subtle star dust / fireflies (inside & yard!)
  const dustCount = 90;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 23;
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 4.5;
    dustPos[i * 3 + 2] = -7.5 + Math.random() * 31;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.085,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Glowing Click-to-Walk Destination Ring
  const waypointRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.42, 32),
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
  const contactShadowTex = createContactShadowTexture();
  const selfRig = createChibiAvatar(
    selfMeta.displayName,
    design.avatarOutfit,
    design.avatarHair,
    contactShadowTex
  );
  selfRig.root.position.set(0, 0, 2.8);
  selfRig.targetX = 0;
  selfRig.targetZ = 2.8;
  selfRig.targetRotY = Math.PI;
  scene.add(selfRig.root);

  const remoteRigs = new Map<string, AvatarRig>();

  const moveToSeat = (seat: SeatSpot) => {
    walkGoal = null;
    selfRig.isSitting = true;
    const fwdOffset = seat.kind === 'sofa' ? 0.16 : seat.kind === 'armchair' ? 0.12 : 0;
    selfRig.targetX = seat.x + Math.sin(seat.rotY) * fwdOffset;
    selfRig.targetZ = seat.z + Math.cos(seat.rotY) * fwdOffset;
    selfRig.targetRotY = seat.rotY;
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
      hemi.intensity = 0.3;
      keyLight.intensity = 0.25;
      keyLight.color.setHex(0x9ca3af);
      lampPointLight.intensity = 0.7;
      snackPendantLight.intensity = 0.65;
      tvGlowLight.intensity = 6.2;
      beamConeMat.opacity = 0.085;
      renderer.toneMappingExposure = 0.96;
      scene.fog = new THREE.FogExp2('#0d0818', 0.015);
    } else if (m === 'daylight') {
      hemi.intensity = 1.5;
      keyLight.intensity = 2.1;
      keyLight.color.setHex(0xffffff);
      lampPointLight.intensity = 0.3;
      snackPendantLight.intensity = 0.4;
      tvGlowLight.intensity = 1.8;
      beamConeMat.opacity = 0.012;
      renderer.toneMappingExposure = 1.12;
      scene.fog = new THREE.FogExp2('#bfd9f5', 0.008);
    } else if (m === 'neon') {
      hemi.intensity = 0.68;
      keyLight.intensity = 0.65;
      keyLight.color.setHex(0xd8b4fe);
      lampPointLight.intensity = 2.8;
      lampPointLight.color.set(design.accentColor);
      snackPendantLight.intensity = 2.4;
      tvGlowLight.intensity = 5.6;
      beamConeMat.opacity = 0.07;
      renderer.toneMappingExposure = 1.12;
      scene.fog = new THREE.FogExp2('#180a33', 0.016);
    } else {
      hemi.intensity = 0.95;
      keyLight.intensity = 1.4;
      keyLight.color.setHex(0xffe7cc);
      lampPointLight.intensity = 2.4;
      lampPointLight.color.setHex(0xffcf87);
      snackPendantLight.intensity = 2.2;
      tvGlowLight.intensity = 4.2;
      beamConeMat.opacity = 0.045;
      renderer.toneMappingExposure = 1.08;
      scene.fog = new THREE.FogExp2('#150f29', 0.014);
    }
  };

  const applyDesign = (next: ServerWorldDesign) => {
    const prev = design;
    design = { ...next, furniture: { ...next.furniture }, tvState: { ...next.tvState } };

    if (prev.floorTone !== design.floorTone) {
      const fp = WORLD_FLOOR_PRESETS.find((f) => f.id === design.floorTone) ?? WORLD_FLOOR_PRESETS[0];
      floorPbr.map.dispose();
      floorPbr.bumpMap.dispose();
      floorPbr = createWoodPbrTextures(fp.base, fp.grain, 5.5, 4.5);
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
    beamConeMat.color.set(design.accentColor);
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

  // Orbit camera state
  let orbitYaw = 0.14;
  let orbitPitch = 0.28;
  let orbitDist = 6.8;
  let camPreset: 'follow' | 'cinema' | 'yard' | 'overview' = 'follow';
  let isDragging = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastPx = 0;
  let lastPy = 0;
  let movedDist = 0;

  // Input state using e.code so WASD works on PERSIAN & ENGLISH keyboards alike!
  const codes = new Set<string>();
  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (document.activeElement as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    codes.add(e.code);
    if (e.code === 'KeyE') toggleSit();
    else if (e.code === 'Space') triggerJump();
    else if (e.code === 'KeyQ') triggerWave();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    codes.delete(e.code);
  };
  const onBlur = () => {
    codes.clear();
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
      if (hits.length > 0 && hits[0].distance < 26) {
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
    if (isDragging) {
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      lastPx = e.clientX;
      lastPy = e.clientY;
      movedDist += Math.hypot(dx, dy);
      if (movedDist > 5 && camPreset !== 'follow') camPreset = 'follow';
      orbitYaw -= dx * 0.0055;
      orbitPitch = Math.max(0.06, Math.min(1.08, orbitPitch + dy * 0.0048));
    } else {
      const hit = findInteractableHit(e);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      callbacks.onHoverHint?.(hit ? hit.label : null);
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    const totalDrag = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (totalDrag < 7) {
      // Genuine click! First check interactive props, then click-to-walk on floor/lawn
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
        const [tx, tz] = clampWorldPosition(selfRig.targetX, selfRig.targetZ, pt.x, pt.z);
        selfRig.isSitting = false;
        walkGoal = { x: tx, z: tz };
        waypointRing.position.set(tx, Math.max(0.04, pt.y + 0.03), tz);
        (waypointRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
        waypointRing.scale.set(0.6, 0.6, 1);
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    orbitDist = Math.max(2.8, Math.min(15.5, orbitDist + e.deltaY * 0.006));
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  const findNearestSeat = (x: number, z: number): SeatSpot | null => {
    let best: SeatSpot | null = null;
    let bestDist = 2.0;
    for (const s of SEATS) {
      if (s.kind === 'armchair' && !design.furniture.armchairs) continue;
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
      const [, sz] = clampWorldPosition(selfRig.targetX, selfRig.targetZ, selfRig.targetX, selfRig.targetZ + 0.85);
      selfRig.targetZ = sz;
      callbacks.onNearSeatChange(Boolean(findNearestSeat(selfRig.targetX, selfRig.targetZ)), false);
      return false;
    }
    const near = findNearestSeat(selfRig.targetX, selfRig.targetZ);
    if (!near) return false;
    moveToSeat(near);
    return true;
  };

  const triggerJump = () => {
    if (selfRig.isSitting) selfRig.isSitting = false;
    if (selfRig.jumpY <= 0.02) {
      selfRig.jumpVel = 5.4;
    }
  };

  const triggerWave = () => {
    selfRig.waveTimer = 1.6;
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
    rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, rig.targetX, 11, dt);
    rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, rig.targetZ, 11, dt);

    // Jump arc physics
    if (rig.jumpY > 0 || rig.jumpVel > 0) {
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
    let isBackSupportedSeat = false;
    if (rig.isSitting) {
      let nearestSeat: SeatSpot | null = null;
      let nearestDist = Infinity;
      for (const s of SEATS) {
        const d = Math.hypot(rig.targetX - s.x, rig.targetZ - s.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestSeat = s;
        }
      }
      if (nearestSeat && nearestDist < 1.8) {
        // Place avatar pelvis & bent thighs cleanly on top of the cushion surface
        // (pelvis bottom is at 0.39, bent thigh bottom is at 0.325 in local rig space)
        targetSeatLift = nearestSeat.y - 0.355;
        isBackSupportedSeat = nearestSeat.kind === 'sofa' || nearestSeat.kind === 'armchair';
      } else {
        // Fallback when sitting on the ground/away from known seat
        targetSeatLift = -0.22;
      }
    }

    rig.sitBlend = THREE.MathUtils.damp(rig.sitBlend, rig.isSitting ? 1 : 0, 10, dt);
    rig.bodyGroup.position.y = rig.jumpY + rig.sitBlend * targetSeatLift;
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(
      rig.bodyGroup.rotation.x,
      rig.isSitting && isBackSupportedSeat ? -0.07 : 0,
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

    // Wave gesture
    if (rig.waveTimer > 0) {
      rig.waveTimer = Math.max(0, rig.waveTimer - dt);
      rig.rightArm.rotation.z = -2.3 + Math.sin(elapsed * 16) * 0.35;
      rig.rightArm.rotation.x = 0.2;
    } else {
      rig.rightArm.rotation.z = THREE.MathUtils.damp(
        rig.rightArm.rotation.z,
        rig.isSitting ? -0.14 : 0,
        10,
        dt
      );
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

    const speed = 4.6;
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
        selfRig.targetZ + worldZ * speed * dt
      );
      selfRig.targetX = nx;
      selfRig.targetZ = nz;
      selfRig.targetRotY = Math.atan2(worldX, worldZ);
      selfRig.isMoving = true;
    } else if (walkGoal) {
      const dx = walkGoal.x - selfRig.targetX;
      const dz = walkGoal.z - selfRig.targetZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.14) {
        const step = Math.min(d, speed * dt);
        const [nx, nz] = clampWorldPosition(
          selfRig.targetX,
          selfRig.targetZ,
          selfRig.targetX + (dx / d) * step,
          selfRig.targetZ + (dz / d) * step
        );
        selfRig.targetX = nx;
        selfRig.targetZ = nz;
        selfRig.targetRotY = Math.atan2(dx, dz);
        selfRig.isMoving = true;
      } else {
        walkGoal = null;
        selfRig.isMoving = false;
      }
    } else {
      selfRig.isMoving = false;
    }

    // Fade & pulse waypoint ring
    const wpMat = waypointRing.material as THREE.MeshBasicMaterial;
    if (wpMat.opacity > 0.01) {
      wpMat.opacity = walkGoal
        ? 0.55 + Math.sin(elapsed * 8) * 0.25
        : Math.max(0, wpMat.opacity - dt * 1.8);
      const s = 0.9 + Math.sin(elapsed * 6) * 0.15;
      waypointRing.scale.set(s, s, 1);
    }

    const canSit = Boolean(findNearestSeat(selfRig.targetX, selfRig.targetZ));
    if (canSit !== lastCanSit) {
      lastCanSit = canSit;
      callbacks.onNearSeatChange(canSit, selfRig.isSitting);
    }

    updateAvatarRig(selfRig, dt);
    remoteRigs.forEach((rig) => updateAvatarRig(rig, dt));

    // Animated Theater Curtains (slide wider open when playing movie/ambience!)
    const curtainsOpen = design.tvState.mode === 'video' || design.tvState.mode === 'ambient';
    const targetCurtainX = curtainsOpen ? 4.95 : 4.35;
    leftCurtain.position.x = THREE.MathUtils.damp(leftCurtain.position.x, -targetCurtainX, 4, dt);
    rightCurtain.position.x = THREE.MathUtils.damp(rightCurtain.position.x, targetCurtainX, 4, dt);

    // Living world micro-animations
    if (vinylSpinning) vinylDisc.rotation.y += dt * 2.8;
    poolTex.offset.x = (elapsed * 0.03) % 1;
    poolTex.offset.y = (elapsed * 0.022) % 1;

    if (fireBoostTimer > 0) fireBoostTimer = Math.max(0, fireBoostTimer - dt);
    const boost = fireBoostTimer > 0 ? 1.45 : 1.0;
    flameCone.scale.set(1 + Math.sin(elapsed * 12) * 0.08, boost * (0.95 + Math.sin(elapsed * 9) * 0.14), 1);
    flameCore.scale.set(1, boost * (0.9 + Math.cos(elapsed * 11) * 0.16), 1);
    firePointLight.intensity = boost * (3.8 + Math.sin(elapsed * 14) * 0.65);

    if (kittyHappyTimer > 0) {
      kittyHappyTimer = Math.max(0, kittyHappyTimer - dt);
      catBody.scale.y = 0.74 + Math.abs(Math.sin(elapsed * 10)) * 0.14;
      catTail.rotation.y = Math.sin(elapsed * 14) * 0.45;
    } else {
      catBody.scale.y = 0.74 + Math.sin(elapsed * 2.1) * 0.045;
      catTail.rotation.y = Math.sin(elapsed * 2.4) * 0.18;
    }

    swayTrees.forEach((tr, i) => {
      tr.rotation.z = Math.sin(elapsed * 0.8 + i * 1.3) * 0.022;
    });

    dustPoints.position.y = Math.sin(elapsed * 0.65) * 0.16;
    dustPoints.rotation.y = elapsed * 0.015;

    screenAccum += dt;
    if (!activeVideoTex && screenAccum >= 0.05) {
      screenAccum = 0;
      drawScreenCanvas(screenCtx, screenCanvas.width, screenCanvas.height, elapsed, serverName, design);
      screenCanvasTex.needsUpdate = true;
    }

    // Smooth camera presets
    if (camPreset === 'cinema') {
      _targetCamPos.set(0, 2.85, 2.4);
      _targetLook.set(0, 2.95, -HALL_HALF_D);
    } else if (camPreset === 'yard') {
      _targetCamPos.set(-1.5, 4.4, 24.0);
      _targetLook.set(0, 1.5, 14.5);
    } else if (camPreset === 'overview') {
      _targetCamPos.set(-9.2, 5.2, 7.6);
      _targetLook.set(0.2, 1.6, -2.5);
    } else {
      const rx = selfRig.root.position.x;
      const rz = selfRig.root.position.z;
      const cx = rx + Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      const cy = 1.6 + Math.sin(orbitPitch) * orbitDist;
      const cz = rz + Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      const maxZ = rz > HALL_HALF_D - 1 ? 26.5 : 23.0;
      _targetCamPos.set(
        Math.max(-HALL_HALF_W + 0.65, Math.min(HALL_HALF_W - 0.65, cx)),
        Math.max(1.1, Math.min(rz > HALL_HALF_D ? 11.5 : HALL_H - 0.5, cy)),
        Math.max(-HALL_HALF_D + 0.8, Math.min(maxZ, cz))
      );
      _targetLook.set(rx, 1.25 + selfRig.jumpY * 0.4, rz);
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7.5, dt);
    camera.lookAt(_targetLook);

    renderer.render(scene, camera);

    // Project 2D avatar name tags & bubbles
    const cw = renderer.domElement.clientWidth;
    const ch = renderer.domElement.clientHeight;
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
    remoteRigs.forEach((rig, uid) => pushProj(uid, rig, false));
    callbacks.onProjections(projections);

    netEmitAccum += dt;
    if (netEmitAccum >= 0.14) {
      netEmitAccum = 0;
      callbacks.onSelfMove?.({
        uid: selfMeta.uid,
        displayName: selfMeta.displayName,
        x: selfRig.targetX,
        z: selfRig.targetZ,
        rotY: selfRig.targetRotY,
        isSitting: selfRig.isSitting,
        isMoving: selfRig.isMoving,
        isSpeaking: selfRig.isSpeaking,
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
    toggleSit,
    triggerJump,
    triggerWave,
    attachVideoElement: (video, movieTitle) => {
      if (activeVideoTex) {
        activeVideoTex.dispose();
        activeVideoTex = null;
      }
      if (video) {
        const vt = new THREE.VideoTexture(video);
        vt.colorSpace = THREE.SRGBColorSpace;
        activeVideoTex = vt;
        screenDisplayMat.map = vt;
      } else {
        screenDisplayMat.map = screenCanvasTex;
      }
      if (movieTitle) {
        design = { ...design, tvState: { ...design.tvState, title: movieTitle } };
      }
      screenDisplayMat.needsUpdate = true;
    },
    syncRemotePeers: (peers) => {
      const seen = new Set<string>();
      for (const p of peers) {
        if (p.uid === selfMeta.uid) continue;
        seen.add(p.uid);
        let rig = remoteRigs.get(p.uid);
        if (!rig) {
          rig = createChibiAvatar(
            p.displayName,
            p.outfitColor || '#ec4899',
            p.hairColor || '#1d1d2b',
            contactShadowTex
          );
          rig.root.position.set(p.x, 0, p.z);
          scene.add(rig.root);
          remoteRigs.set(p.uid, rig);
        }
        rig.displayName = p.displayName;
        rig.targetX = p.x;
        rig.targetZ = p.z;
        rig.targetRotY = p.rotY;
        rig.isSitting = p.isSitting;
        rig.isMoving = p.isMoving;
        rig.isSpeaking = Boolean(p.isSpeaking);
        if (p.outfitColor) rig.outfitMat.color.set(p.outfitColor);
        if (p.hairColor) rig.hairMat.color.set(p.hairColor);
        rig.bubbleText =
          p.bubbleText && p.bubbleAtMs && Date.now() - p.bubbleAtMs < 6500 ? p.bubbleText : undefined;
        rig.reactionEmoji =
          p.reactionEmoji && p.reactionAtMs && Date.now() - p.reactionAtMs < 2800
            ? p.reactionEmoji
            : undefined;
      }
      remoteRigs.forEach((rig, uid) => {
        if (!seen.has(uid)) {
          scene.remove(rig.root);
          remoteRigs.delete(uid);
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
      selfRig.targetRotY = z.rotY;
      orbitYaw = z.yaw;
      orbitPitch = z.pitch;
      orbitDist = z.dist;
      camPreset = 'follow';
    },
    resize: () => {
      const nw = Math.max(container.clientWidth, 320);
      const nh = Math.max(container.clientHeight, 240);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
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
      contactShadowTex.dispose();
      screenCanvasTex.dispose();
      activeVideoTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
