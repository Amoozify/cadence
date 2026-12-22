import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CADENCE_LOGO_SRC } from '../components/AppLoadingSplash';
import {
  AnimatedVrRefs,
  CarRig,
  CarStyleId,
  CharacterRig,
  buildStylizedCar,
  buildStylizedHero,
  buildVrFeatureExhibit,
} from './voskWorldAssets';
import {
  WorldEmoteId,
  WorldLobbyMember,
  WorldOutfitId,
  WorldPlayerStatePacket,
} from './voskWorldNet';
import {
  GameModeId,
  PartyHudState,
  PartyModeRuntime,
  createPartyModeRuntime,
} from './voskPartyModes';

export type WorldFeatureId =
  | 'voice'
  | 'music'
  | 'games'
  | 'movies'
  | 'shop'
  | 'explore'
  | 'quests';

export type WorldCameraFocus = 'default' | 'locker' | WorldFeatureId;

export interface WorldPortalZone {
  id: WorldFeatureId;
  label: string;
  signTop: string;
  signBottom: string;
  shortDesc: string;
  actionLabel: string;
  accent: string;
  padGlow: string;
  x: number;
  z: number;
  radius: number;
}

export interface WorldNpcDef {
  id: string;
  name: string;
  role: string;
  outfitId: WorldOutfitId;
  featureId: WorldFeatureId;
  x: number;
  z: number;
  yaw: number;
  accent: string;
  lines: string[];
}

export interface WorldMinimapBlip {
  x: number;
  z: number;
  color: string;
  kind: 'star' | 'car' | 'zone' | 'npc' | 'remote';
  label?: string;
}

export interface WorldTelemetry {
  x: number;
  z: number;
  yaw: number;
  speedKmh: number;
  maxSpeedSeen: number;
  boosting: boolean;
  boostCharge: number; // 0..100
  inCarId: string | null;
  inCarName: string | null;
  inCarAccent: string | null;
  starsCollected: number;
  totalStars: number;
  ringsCleared: number;
  totalRings: number;
  visitedZones: WorldFeatureId[];
  talkedNpcs: string[];
  blips: WorldMinimapBlip[];
  toast: { id: number; text: string; accent: string } | null;
}

export const WORLD_PORTAL_ZONES: WorldPortalZone[] = [
  {
    id: 'shop',
    label: 'Style Shop',
    signTop: 'STYLE',
    signBottom: 'SHOP',
    shortDesc: '3D mannequin boutique',
    actionLabel: 'Enter Shop VR',
    accent: '#22D3EE',
    padGlow: '#38BDF8',
    x: -24,
    z: -24,
    radius: 7.5,
  },
  {
    id: 'games',
    label: 'Arcade Tower',
    signTop: 'ARCADE',
    signBottom: 'GAMES',
    shortDesc: 'Neon 3D cabinet plaza',
    actionLabel: 'Play Arcade VR',
    accent: '#FB923C',
    padGlow: '#F97316',
    x: 0,
    z: -33,
    radius: 7.5,
  },
  {
    id: 'quests',
    label: 'Quests Tavern',
    signTop: 'QUESTS',
    signBottom: 'BOARD',
    shortDesc: 'Open-world rewards & chests',
    actionLabel: 'Open Quests VR',
    accent: '#FACC15',
    padGlow: '#EAB308',
    x: 24,
    z: -24,
    radius: 7.5,
  },
  {
    id: 'music',
    label: 'Music Hall',
    signTop: 'MUSIC',
    signBottom: 'STAGE',
    shortDesc: 'Live 3D festival decks',
    actionLabel: 'Open Music VR',
    accent: '#34D399',
    padGlow: '#10B981',
    x: 34,
    z: 4,
    radius: 8.0,
  },
  {
    id: 'movies',
    label: 'Cinema Hall',
    signTop: 'DRIVE-IN',
    signBottom: 'CINEMA',
    shortDesc: 'Giant 3D IMAX screen',
    actionLabel: 'Watch Cinema VR',
    accent: '#A78BFA',
    padGlow: '#8B5CF6',
    x: 23,
    z: 27,
    radius: 9.0,
  },
  {
    id: 'explore',
    label: 'Pulse Stage',
    signTop: 'PULSE',
    signBottom: 'HOLO',
    shortDesc: '3D holographic clip gallery',
    actionLabel: 'Browse Pulse VR',
    accent: '#FB7185',
    padGlow: '#F43F5E',
    x: -23,
    z: 27,
    radius: 7.5,
  },
  {
    id: 'voice',
    label: 'Voice Plaza',
    signTop: 'VOICE',
    signBottom: 'LOUNGE',
    shortDesc: '3D voice campfire orb',
    actionLabel: 'Join Voice VR',
    accent: '#60A5FA',
    padGlow: '#38BDF8',
    x: -34,
    z: 4,
    radius: 7.5,
  },
];

export const WORLD_NPCS: WorldNpcDef[] = [
  {
    id: 'npc-mira',
    name: 'Mira',
    role: 'Style Weaver',
    outfitId: 'bard',
    featureId: 'shop',
    x: -17.5,
    z: -19,
    yaw: 0.72,
    accent: '#22D3EE',
    lines: [
      'Check out the spinning 3D mannequins!',
      'Fresh streetwear & neon buddies inside!',
      'Drive over to the shop pad any time!',
    ],
  },
  {
    id: 'npc-rex',
    name: 'Rex',
    role: 'Arcade Captain',
    outfitId: 'knight',
    featureId: 'games',
    x: -4.2,
    z: -24.5,
    yaw: 0.12,
    accent: '#FB923C',
    lines: [
      'Grab the Vosk GT & hit the stunt ramps!',
      '4 glowing arcade cabinets ready to play!',
      'Can you clear all 4 aerial rings?',
    ],
  },
  {
    id: 'npc-pip',
    name: 'Old Pip',
    role: 'Quest Keeper',
    outfitId: 'alchemist',
    featureId: 'quests',
    x: 17.5,
    z: -18.5,
    yaw: -0.7,
    accent: '#FACC15',
    lines: [
      '12 golden stars are hidden across the valley!',
      'Hit 100 KM/H with Shift Turbo boost!',
      'Visit every district to unlock bonus XP!',
    ],
  },
  {
    id: 'npc-echo',
    name: 'DJ Echo',
    role: 'Sound Bard',
    outfitId: 'mage',
    featureId: 'music',
    x: 24.5,
    z: 4.5,
    yaw: -1.5,
    accent: '#34D399',
    lines: [
      'Speakers thumping live in 3D!',
      'Cruise past the stage with your squad!',
      'Press [E] to control the live decks!',
    ],
  },
];

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

export interface LocalPlayerSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
  sprinting: boolean;
  airborne: boolean;
}

export interface VoskWorldSceneCallbacks {
  onNearestZoneChange?: (zone: WorldPortalZone | null) => void;
  onNearestNpcChange?: (npc: WorldNpcDef | null) => void;
  onNearestCarChange?: (car: { id: string; name: string; accent: string } | null) => void;
  onNearCenterPortalChange?: (near: boolean) => void;
  onCenterPortalInteract?: () => void;
  onPartyHudChange?: (hud: PartyHudState | null) => void;
  onNpcLineChange?: (npcId: string, text: string | null) => void;
  onTelemetry?: (t: WorldTelemetry) => void;
  onProjectLabels?: (
    playerLabels: ProjectedLabel[],
    zoneLabels: ProjectedLabel[],
    npcLabels: ProjectedLabel[],
    emptySlotLabels: ProjectedLabel[],
    centerPortalLabel?: ProjectedLabel
  ) => void;
  onLocalSnapshot?: (snap: LocalPlayerSnapshot) => void;
  onZoneInteract?: (zoneId: WorldFeatureId) => void;
  onNpcInteract?: (npc: WorldNpcDef) => void;
  onContextLost?: (lost: boolean) => void;
}

export interface VoskWorldSceneOptions {
  container: HTMLElement;
  selfUid: string;
  selfOutfitId: WorldOutfitId;
  mode: 'lobby' | 'world';
  callbacks: VoskWorldSceneCallbacks;
}

export interface VoskWorldController {
  setMode: (mode: 'lobby' | 'world') => void;
  setGameMode: (mode: GameModeId) => void;
  restartPartyMode: () => void;
  setCameraFocus: (focus: WorldCameraFocus) => void;
  setSelfSpeaking: (speaking: boolean) => void;
  setSelfMuted: (muted: boolean) => void;
  setSelfOutfit: (outfitId: WorldOutfitId) => void;
  syncLobbyMembers: (members: WorldLobbyMember[]) => void;
  triggerSelfEmote: (emote: WorldEmoteId) => void;
  toggleVehicle: () => void;
  updateRemotePlayer: (packet: WorldPlayerStatePacket) => void;
  removeRemotePlayer: (uid: string) => void;
  resetCamera: () => void;
  teleportToZone: (zoneId: WorldFeatureId) => void;
  dispose: () => void;
}

interface RemoteActor {
  uid: string;
  rig: CharacterRig;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  moving: boolean;
  sprinting: boolean;
  airborne: boolean;
  speaking: boolean;
  isMuted: boolean;
  emote: WorldEmoteId | null;
  emoteStartedAt: number;
  lastEmoteTs: number;
  lastSeenAt: number;
  walkPhase: number;
}

interface NpcActor {
  def: WorldNpcDef;
  rig: CharacterRig;
  pos: THREE.Vector3;
  yaw: number;
  lineIdx: number;
  talkingUntil: number;
  nextSpeakAt: number;
  speakingVisible: boolean;
}

interface CarState {
  rig: CarRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  velY: number;
  steerAngle: number;
  wheelSpin: number;
}

interface RampSpec {
  x: number;
  z: number;
  yaw: number;
  halfW: number;
  halfL: number;
  height: number;
}

const _projVec = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camToPlayer = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const PLAYABLE_RADIUS = 71;
const RING_ROAD_RADIUS = 44;
const GARDEN_RADIUS = 4.2;
const LOBBY_CENTER_Z = 8.4;
const MIN_CAM_DIST_FROM_PLAYER = 6.0;
const MIN_CAM_HEIGHT = 1.5;
const MAX_LOBBY_PEDESTALS = 4;

const LOBBY_ARC_SLOTS: Array<{ x: number; z: number; y: number }> = [
  { x: 0, z: LOBBY_CENTER_Z + 0.55, y: 0.24 },
  { x: 2.95, z: LOBBY_CENTER_Z - 0.55, y: 0.16 },
  { x: -2.95, z: LOBBY_CENTER_Z - 0.55, y: 0.16 },
  { x: 5.55, z: LOBBY_CENTER_Z - 1.55, y: 0.12 },
];

const STAR_COORDS: Array<[number, number]> = [
  [0, -16],
  [18, -10],
  [-18, -10],
  [44, -18],
  [44, 22],
  [-44, 20],
  [-44, -18],
  [0, 44],
  [0, -44],
  [-48, -36],
  [28, 36],
  [-28, 36],
];

const STUNT_RAMPS: RampSpec[] = [
  { x: 44, z: 0, yaw: 0, halfW: 3.4, halfL: 5.5, height: 3.4 },
  { x: -44, z: 0, yaw: Math.PI, halfW: 3.4, halfL: 5.5, height: 3.4 },
  { x: 0, z: 44, yaw: Math.PI / 2, halfW: 3.4, halfL: 5.5, height: 3.2 },
  { x: 0, z: -44, yaw: -Math.PI / 2, halfW: 3.4, halfL: 5.5, height: 3.2 },
];

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3c6616';
  ctx.fillRect(0, 0, 512, 512);
  const cell = 64;
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = '#4a7a1d';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
      ctx.fillStyle = 'rgba(255, 224, 150, 0.03)';
      ctx.fillRect(x * cell + 8, y * cell + 8, cell - 16, cell - 16);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.anisotropy = maxAniso;
  return tex;
}

function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252a38';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(14, 10, 24, 0.65)');
  grad.addColorStop(0.55, 'rgba(14, 10, 24, 0.25)');
  grad.addColorStop(1, 'rgba(14, 10, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 250, 220, 1)');
  grad.addColorStop(0.35, 'rgba(255, 200, 110, 0.7)');
  grad.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function createVoskLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff9ed';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#4b55f6';
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 116px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', 128, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.fillStyle = '#fff9ed';
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(img, 24, 24, 208, 208);
    tex.needsUpdate = true;
  };
  img.src = CADENCE_LOGO_SRC;
  return tex;
}

function createSkyDome(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(280, 36, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#020410') },
        midColor: { value: new THREE.Color('#0b1033') },
        horizonColor: { value: new THREE.Color('#1d1340') },
        nebulaA: { value: new THREE.Color('#6d28d9') },
        nebulaB: { value: new THREE.Color('#0284c7') },
        moonDir: { value: new THREE.Vector3(0.46, 0.36, -0.81).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 nebulaA;
        uniform vec3 nebulaB;
        uniform vec3 moonDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 d = normalize(vWorldPos);
          float h = clamp(d.y, -1.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.08, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.72, h));
          // Swirling cosmic nebula galaxy band across the night sky
          float band = exp(-pow((d.y - d.x * 0.38 - 0.16) * 4.2, 2.0));
          float swirl = 0.5 + 0.5 * sin(d.x * 7.0 + d.z * 5.0 + sin(d.y * 9.0) * 1.6);
          col += nebulaA * band * swirl * 0.34;
          col += nebulaB * band * (1.0 - swirl) * 0.24;
          // Crisp glowing moon disc
          float moonDot = dot(d, moonDir);
          float moonDisc = smoothstep(0.9964, 0.9974, moonDot);
          float moonHalo = pow(max(moonDot, 0.0), 30.0);
          col += vec3(0.35, 0.65, 1.0) * moonHalo * 0.42;
          col = mix(col, vec3(0.94, 0.97, 1.0), moonDisc * 0.96);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
}

let sharedAudioCtx: AudioContext | null = null;
function playSoftChime(
  startFreq: number,
  endFreq: number,
  duration: number,
  volume = 0.055,
  type: OscillatorType = 'triangle'
): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') void sharedAudioCtx.resume();
    const now = sharedAudioCtx.currentTime;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore audio block
  }
}

function buildPineTree(x: number, y: number, z: number, scale: number, hex = '#43691a'): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4c2f1a', roughness: 0.92, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 1.9, 7), trunkMat);
  trunk.position.y = 0.95;
  trunk.castShadow = true;
  g.add(trunk);
  [
    { r: 1.95, h: 2.0, ty: 2.2 },
    { r: 1.55, h: 1.85, ty: 3.35 },
    { r: 1.15, h: 1.75, ty: 4.4 },
    { r: 0.78, h: 1.6, ty: 5.3 },
  ].forEach((t, i) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), leafMat);
    c.position.y = t.ty;
    c.rotation.y = i * 0.4 + x * 0.1;
    c.castShadow = true;
    g.add(c);
  });
  return g;
}

function buildGlowingPad(glowHex: string, radius = 2.2, withBeam = false) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#2b3347', roughness: 0.45, metalness: 0.6, flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.25, 0.24, 24), stoneMat);
  base.position.y = 0.12;
  base.receiveShadow = true;
  g.add(base);
  const coreMat = new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.26 });
  const core = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.24, 28), coreMat);
  core.rotation.x = -Math.PI / 2;
  core.position.y = 0.25;
  g.add(core);
  const ringMat = new THREE.MeshBasicMaterial({ color: glowHex, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.26, radius - 0.04, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.255;
  g.add(ring);
  let beamMat: THREE.MeshBasicMaterial | undefined;
  if (withBeam) {
    beamMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.085,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.94, 3.8, 22, 1, true), beamMat);
    beam.position.y = 2.1;
    g.add(beam);
  }
  return { group: g, ringMat, coreMat, beamMat };
}

function buildFloatingSkyIsland(x: number, y: number, z: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6b554e', roughness: 0.92, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({ color: '#4d731e', roughness: 0.86, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#ffb05e', emissive: '#ff5210', emissiveIntensity: 2.5, roughness: 0.3 });
  const under = new THREE.Mesh(new THREE.ConeGeometry(7.2, 11.8, 9), rockMat);
  under.rotation.x = Math.PI;
  under.position.y = -4.2;
  g.add(under);
  [
    { y: -1.4, r: 6.1, tilt: 0.08 },
    { y: -3.2, r: 4.9, tilt: -0.06 },
    { y: -5.1, r: 3.4, tilt: 0.1 },
  ].forEach((b) => {
    const v = new THREE.Mesh(new THREE.TorusGeometry(b.r, 0.28, 6, 18), glowMat);
    v.rotation.x = Math.PI / 2 + b.tilt;
    v.position.y = b.y;
    g.add(v);
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.2, 1.8, 10), grassMat);
  top.position.y = 1.6;
  g.add(top);
  [
    { dx: -2.6, dz: 1.1, s: 0.72 },
    { dx: 1.5, dz: -1.7, s: 0.88 },
    { dx: 3.0, dz: 1.5, s: 0.62 },
  ].forEach((tr) => g.add(buildPineTree(tr.dx, 2.4, tr.dz, tr.s, '#3d5e15')));
  return g;
}

function buildCliffPillar(x: number, z: number, radius: number, height: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const rock = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.9, radius * 1.16, height, 8),
    new THREE.MeshStandardMaterial({ color: '#9c6638', roughness: 0.94, flatShading: true })
  );
  rock.position.y = height / 2 - 0.5;
  rock.rotation.y = (x + z) * 0.12;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.15, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#466a19', roughness: 0.88, flatShading: true })
  );
  cap.scale.set(1.06, 0.52, 1.06);
  cap.position.y = height - 0.3;
  g.add(rock, cap);
  return g;
}

function getRampHeight(x: number, z: number): number {
  let maxH = 0;
  for (const r of STUNT_RAMPS) {
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= r.halfW && lz >= -r.halfL && lz <= r.halfL) {
      const t = (lz + r.halfL) / (r.halfL * 2);
      const h = t * r.height;
      if (h > maxH) maxH = h;
    }
  }
  return maxH;
}

export function createVoskWorldScene(
  options: VoskWorldSceneOptions
): VoskWorldController {
  const { container, selfUid, selfOutfitId, callbacks } = options;
  let currentMode: 'lobby' | 'world' = options.mode;
  let cameraFocus: WorldCameraFocus = 'default';

  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const initW = Math.max(1, container.clientWidth);
  const initH = Math.max(1, container.clientHeight);
  renderer.setSize(initW, initH);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040716');
  scene.fog = new THREE.FogExp2('#0c1130', 0.0038);
  const spaceSkyDome = createSkyDome();
  scene.add(spaceSkyDome);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(48, initW / initH, 0.35, 420);

  const hemi = new THREE.HemisphereLight('#7aa2ff', '#1b2845', 0.72);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#a5c9ff', 1.45);
  sun.position.set(-34, 42, -38);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.left = -56;
  sun.shadow.camera.right = 56;
  sun.shadow.camera.top = 56;
  sun.shadow.camera.bottom = -56;
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun);

  const moonRim = new THREE.DirectionalLight('#c084fc', 0.9);
  moonRim.position.set(36, 28, 36);
  scene.add(moonRim);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const grassTex = createGrassTexture(maxAniso);
  const asphaltTex = createAsphaltTexture(maxAniso);
  const shadowTex = createContactShadowTexture();
  const glowTex = createSoftGlowTexture();
  const logoTex = createVoskLogoTexture();

  // Dense multi-colored Cosmic Starfield visible in ALL modes!
  const starGeo = new THREE.BufferGeometry();
  const starCount = 620;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const palette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#93c5fd'),
    new THREE.Color('#fde047'),
    new THREE.Color('#d8b4fe'),
    new THREE.Color('#67e8f9'),
  ];
  for (let i = 0; i < starCount; i += 1) {
    const t = Math.random() * Math.PI * 2;
    const p = -0.1 + Math.random() * 0.62;
    const r = 215 + Math.random() * 35;
    starPos[i * 3] = Math.cos(t) * Math.cos(p) * r;
    starPos[i * 3 + 1] = Math.sin(p) * r + 18;
    starPos[i * 3 + 2] = Math.sin(t) * Math.cos(p) * r;
    const sc = palette[i % palette.length];
    starColors[i * 3] = sc.r;
    starColors[i * 3 + 1] = sc.g;
    starColors[i * 3 + 2] = sc.b;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const spaceStars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 2.2, vertexColors: true, transparent: true, opacity: 0.95 })
  );
  scene.add(spaceStars);

  // Giant Cosmic Ringed Planet & Distant Purple Moon floating in space behind the world!
  const spacePlanetsGroup = new THREE.Group();
  const saturnPlanet = new THREE.Group();
  saturnPlanet.position.set(-105, 68, -145);
  const saturnBody = new THREE.Mesh(
    new THREE.SphereGeometry(22, 28, 20),
    new THREE.MeshStandardMaterial({
      color: '#6366f1',
      emissive: '#312e81',
      emissiveIntensity: 0.55,
      roughness: 0.72,
    })
  );
  const saturnRing = new THREE.Mesh(
    new THREE.RingGeometry(28, 42, 48),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  saturnRing.rotation.x = Math.PI / 2.6;
  saturnRing.rotation.y = 0.35;
  saturnPlanet.add(saturnBody, saturnRing);

  const cyberMoon = new THREE.Mesh(
    new THREE.SphereGeometry(11, 20, 16),
    new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#831843',
      emissiveIntensity: 0.5,
      roughness: 0.8,
    })
  );
  cyberMoon.position.set(112, 54, -125);
  spacePlanetsGroup.add(saturnPlanet, cyberMoon);
  scene.add(spacePlanetsGroup);

  const persistentSpaceObjs = new Set<THREE.Object3D>([spaceSkyDome, spaceStars, spacePlanetsGroup]);

  // Floating golden fireflies across the huge valley
  const ffCount = 120;
  const ffPos = new Float32Array(ffCount * 3);
  const ffPhase = new Float32Array(ffCount);
  for (let i = 0; i < ffCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const d = 5 + Math.random() * 62;
    ffPos[i * 3] = Math.cos(a) * d;
    ffPos[i * 3 + 1] = 1.0 + Math.random() * 8.5;
    ffPos[i * 3 + 2] = Math.sin(a) * d;
    ffPhase[i] = Math.random() * Math.PI * 2;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  scene.add(
    new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({
        map: glowTex,
        color: '#ffd27d',
        size: 0.9,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );

  // HUGE open-world island ground
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(120, 64),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Expanded Multi-Ring Highway Network + Diagonal Avenues + Neon Streetlights!
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.82,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ringRoad = new THREE.Mesh(new THREE.RingGeometry(RING_ROAD_RADIUS - 4.8, RING_ROAD_RADIUS + 4.8, 72), roadMat);
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.04;
  ringRoad.receiveShadow = true;
  scene.add(ringRoad);

  // Outer Expressway Ring (r = 62) so driving has WAY more roads!
  const OUTER_RING_R = 62;
  const outerRingRoad = new THREE.Mesh(new THREE.RingGeometry(OUTER_RING_R - 4.2, OUTER_RING_R + 4.2, 84), roadMat);
  outerRingRoad.rotation.x = -Math.PI / 2;
  outerRingRoad.position.y = 0.038;
  outerRingRoad.receiveShadow = true;
  scene.add(outerRingRoad);

  // Glowing yellow dashed highway lane lines (mid ring) & cyan dashed lines (outer expressway)
  const dashMat = new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide });
  const outerDashMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide });
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.2), dashMat);
    d.rotation.x = -Math.PI / 2;
    d.rotation.z = -a;
    d.position.set(Math.cos(a) * RING_ROAD_RADIUS, 0.06, Math.sin(a) * RING_ROAD_RADIUS);
    scene.add(d);
  }
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2;
    const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.6), outerDashMat);
    d2.rotation.x = -Math.PI / 2;
    d2.rotation.z = -a;
    d2.position.set(Math.cos(a) * OUTER_RING_R, 0.058, Math.sin(a) * OUTER_RING_R);
    scene.add(d2);
  }

  // Central Plaza disc + Cross & Diagonal Boulevards connecting every single VR exhibit!
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(15.5, 42), roadMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.04;
  plaza.receiveShadow = true;
  scene.add(plaza);

  [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach((rot) => {
    const blvd = new THREE.Mesh(new THREE.PlaneGeometry(7.2, OUTER_RING_R * 2.12), roadMat);
    blvd.rotation.x = -Math.PI / 2;
    blvd.rotation.z = rot;
    blvd.position.y = 0.035;
    blvd.receiveShadow = true;
    scene.add(blvd);
  });

  // Glowing cyber streetlamps around both rings for crisp dark-space driving!
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.7 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#bae6fd' });
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const lx = Math.cos(a) * (OUTER_RING_R + 4.9);
    const lz = Math.sin(a) * (OUTER_RING_R + 4.9);
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 6), poleMat);
    p.position.y = 2.6;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), bulbMat);
    head.position.y = 5.35;
    lamp.add(p, head);
    scene.add(lamp);
  }

  // Shimmering Twilight Lagoon Lake (NW outer open-world landmark!)
  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(16, 36),
    new THREE.MeshStandardMaterial({
      color: '#0e7490',
      emissive: '#083344',
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.72,
    })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(-50, 0.08, -38);
  scene.add(lake);

  // Wooden pier stretching out over the lake
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.25, 11),
    new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.9 })
  );
  pier.position.set(-44, 0.22, -29);
  pier.rotation.y = 0.5;
  scene.add(pier);

  // 4 Giant Highway Stunt Ramps + Floating Aerial Rings!
  const stuntRings: Array<{ mesh: THREE.Mesh; x: number; y: number; z: number; cleared: boolean }> = [];
  STUNT_RAMPS.forEach((r) => {
    const rampShape = new THREE.Mesh(
      new THREE.BoxGeometry(r.halfW * 2, 0.45, r.halfL * 2),
      new THREE.MeshStandardMaterial({
        color: '#2e3852',
        roughness: 0.6,
        metalness: 0.35,
        flatShading: true,
      })
    );
    const tilt = Math.atan2(r.height, r.halfL * 2);
    const grp = new THREE.Group();
    grp.position.set(r.x, 0, r.z);
    grp.rotation.y = r.yaw;
    rampShape.position.set(0, r.height * 0.48, 0);
    rampShape.rotation.x = -tilt;
    rampShape.castShadow = true;
    rampShape.receiveShadow = true;
    grp.add(rampShape);
    // Glowing neon boost chevron edge
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(r.halfW * 2, 0.18, 0.45),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    edge.position.set(0, r.height, r.halfL);
    grp.add(edge);
    scene.add(grp);

    // Floating aerial Stunt Ring ahead of ramp launch!
    const fx = r.x + Math.sin(r.yaw) * 11;
    const fz = r.z + Math.cos(r.yaw) * 11;
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.28, 10, 28),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    ringMesh.position.set(fx, 4.8, fz);
    ringMesh.rotation.y = r.yaw;
    scene.add(ringMesh);
    stuntRings.push({ mesh: ringMesh, x: fx, y: 4.8, z: fz, cleared: false });
  });

  // Central Plaza Vosk Party Modes Monument (fixed upright logo decals on BOTH faces!)
  const voskMonument = new THREE.Group();
  voskMonument.position.set(0, 0, 0);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.8, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: '#1e2742', roughness: 0.4, metalness: 0.65 })
  );
  plinth.position.y = 0.4;
  const plinthRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.15, 0.14, 10, 48),
    new THREE.MeshBasicMaterial({ color: '#f472b6' })
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.08;
  const plinthInnerRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.55, 0.1, 8, 48),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  plinthInnerRing.rotation.x = Math.PI / 2;
  plinthInnerRing.position.y = 0.82;
  const voskCrest = new THREE.Group();
  voskCrest.position.set(0, 3.8, 0);
  const rimMat = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.78, roughness: 0.22 });
  const coinRim = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.24, 32), rimMat);
  coinRim.rotation.x = Math.PI / 2;
  const faceMat = new THREE.MeshBasicMaterial({ map: logoTex });
  const frontFace = new THREE.Mesh(new THREE.CircleGeometry(1.16, 32), faceMat);
  frontFace.position.z = 0.13;
  const backFace = new THREE.Mesh(new THREE.CircleGeometry(1.16, 32), faceMat);
  backFace.position.z = -0.13;
  backFace.rotation.y = Math.PI;
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.56, 0.075, 10, 36),
    new THREE.MeshBasicMaterial({ color: '#38bdf8' })
  );
  voskCrest.add(coinRim, frontFace, backFace, halo);
  voskMonument.add(plinth, plinthRing, plinthInnerRing, voskCrest);
  scene.add(voskMonument);

  // Build ALL 7 VR 3D Feature Exhibits across the huge open world!
  const vrRefs: AnimatedVrRefs = {
    eqBars: [],
    displayMannequins: [],
    holoRings: [],
    cinemaScreenMat: new THREE.MeshBasicMaterial(),
    stageSpotlights: [],
    voiceCore: new THREE.Mesh(),
  };

  const portalRings: Array<{ zone: WorldPortalZone; ringMat: THREE.MeshBasicMaterial; beamMat?: THREE.MeshBasicMaterial }> = [];
  WORLD_PORTAL_ZONES.forEach((zone) => {
    const exhibit = buildVrFeatureExhibit(zone.id, shadowTex, vrRefs);
    exhibit.position.set(zone.x, 0, zone.z);
    exhibit.lookAt(0, 0, 0);
    scene.add(exhibit);

    const pad = buildGlowingPad(zone.padGlow, 2.8, true);
    pad.group.position.set(
      zone.x - (zone.x / (Math.hypot(zone.x, zone.z) || 1)) * 5.2,
      0.02,
      zone.z - (zone.z / (Math.hypot(zone.x, zone.z) || 1)) * 5.2
    );
    scene.add(pad.group);
    portalRings.push({ zone, ringMat: pad.ringMat, beamMat: pad.beamMat });
  });

  // 12 Collectible Golden VCoin Stars scattered across the open world!
  const starCollectibles = STAR_COORDS.map(([sx, sz]) => {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.92, 0),
      new THREE.MeshStandardMaterial({
        color: '#fde047',
        emissive: '#f59e0b',
        emissiveIntensity: 1.4,
        roughness: 0.2,
        metalness: 0.8,
      })
    );
    mesh.position.set(sx, 1.9, sz);
    scene.add(mesh);
    return { x: sx, z: sz, mesh, collected: false };
  });

  // Towering perimeter sandstone canyon mountains framing the huge island
  const cliffCount = 26;
  for (let i = 0; i < cliffCount; i += 1) {
    const a = (i / cliffCount) * Math.PI * 2;
    const dist = 84 + (i % 3) * 8;
    const h = 16 + (i % 4) * 6;
    const cx = Math.cos(a) * dist;
    const cz = Math.sin(a) * dist;
    scene.add(buildCliffPillar(cx, cz, 9 + (i % 3) * 2.5, h));
    if (i % 2 === 0) scene.add(buildPineTree(cx, h - 0.1, cz, 1.35));
  }

  // Lush open-world pine clusters avoiding roads & exhibits
  for (let i = 0; i < 42; i += 1) {
    const a = (i / 42) * Math.PI * 2 + 0.11;
    const r = i % 2 === 0 ? 58 + (i % 4) * 4 : 21 + (i % 3) * 3.5;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    if (Math.hypot(tx + 50, tz + 38) < 17) continue; // keep lake clear
    if (Math.abs(tx) < 5 || Math.abs(tz) < 5) continue; // keep boulevards clear
    if (WORLD_PORTAL_ZONES.some((z) => Math.hypot(tx - z.x, tz - z.z) < 9.5)) continue;
    scene.add(buildPineTree(tx, 0, tz, 0.95 + (i % 3) * 0.25, i % 2 === 0 ? '#496e1c' : '#355414'));
  }

  // Soaring Floating Magma/Crystal Sky Islands across the horizon
  const islands = [
    buildFloatingSkyIsland(-6, 30, -76, 1.75),
    buildFloatingSkyIsland(-36, 34, -72, 0.72),
    buildFloatingSkyIsland(32, 32, -74, 0.68),
    buildFloatingSkyIsland(62, 29, 10, 0.8),
  ];
  islands.forEach((il) => scene.add(il));

  // 3 DRIVABLE STYLIZED 3D CARS scattered around Vosk Valley!
  const carSpecs: Array<{ id: string; name: string; style: CarStyleId; x: number; z: number; yaw: number }> = [
    { id: 'car-gt', name: 'Vosk GT Coupe', style: 'gt', x: 6.8, z: 12.2, yaw: -0.45 },
    { id: 'car-buggy', name: 'Sunset Buggy', style: 'buggy', x: 18, z: -12, yaw: 0.9 },
    { id: 'car-muscle', name: 'Cyber Drift', style: 'muscle', x: 14, z: 22, yaw: -1.1 },
  ];
  const cars: CarState[] = carSpecs.map((sp) => {
    const rig = buildStylizedCar(sp.id, sp.name, sp.style, sp.x, sp.z, sp.yaw);
    scene.add(rig.root);
    return {
      rig,
      pos: new THREE.Vector3(sp.x, 0, sp.z),
      yaw: sp.yaw,
      speed: 0,
      velY: 0,
      steerAngle: 0,
      wheelSpin: 0,
    };
  });

  // Fortnite-style sleek glowing circular lobby pedestals
  const lobbyPedestalsGroup = new THREE.Group();
  const lobbyPadRefs: Array<{ ringMat: THREE.MeshBasicMaterial; coreMat: THREE.MeshBasicMaterial; beamMat?: THREE.MeshBasicMaterial }> = [];
  for (let i = 0; i < MAX_LOBBY_PEDESTALS; i += 1) {
    const isHero = i === 0;
    const lp = buildGlowingPad(isHero ? '#38BDF8' : '#64748B', isHero ? 1.5 : 1.2, isHero);
    const slot = LOBBY_ARC_SLOTS[i];
    lp.group.position.set(slot.x, 0.02, slot.z);
    lobbyPadRefs.push({ ringMat: lp.ringMat, coreMat: lp.coreMat, beamMat: lp.beamMat });
    lobbyPedestalsGroup.add(lp.group);
  }
  scene.add(lobbyPedestalsGroup);

  // Talking animated 3D NPCs (built with the NEW heroic character rigs!)
  const npcActors: NpcActor[] = WORLD_NPCS.map((def, idx) => {
    const rig = buildStylizedHero(def.outfitId, shadowTex);
    rig.root.position.set(def.x, 0, def.z);
    rig.root.rotation.y = def.yaw;
    scene.add(rig.root);
    return {
      def,
      rig,
      pos: new THREE.Vector3(def.x, 0, def.z),
      yaw: def.yaw,
      lineIdx: 0,
      talkingUntil: 0,
      nextSpeakAt: performance.now() + 2600 + idx * 1800,
      speakingVisible: false,
    };
  });

  // Self heroic character
  const selfRig = buildStylizedHero(selfOutfitId, shadowTex);
  const selfPos = new THREE.Vector3(0, 0.24, LOBBY_CENTER_Z + 0.55);
  let selfVelY = 0;
  let selfYaw = 0;
  let selfSpeaking = false;
  let selfMuted = false;
  let selfEmote: WorldEmoteId | null = null;
  let selfEmoteStartedAt = 0;
  let selfWalkPhase = 0;
  selfRig.root.position.copy(selfPos);
  scene.add(selfRig.root);

  const remoteActors = new Map<string, RemoteActor>();
  let lobbyMembersList: WorldLobbyMember[] = [];

  // Snapshot valley environment meshes (excluding lights & persistent cosmic space sky/planets/stars!)
  const valleyObjects: THREE.Object3D[] = scene.children.filter(
    (c) => !(c instanceof THREE.Light) && !persistentSpaceObjs.has(c)
  );
  const valleyFog = new THREE.FogExp2('#0c1130', 0.0038);
  const valleyBg = new THREE.Color('#040716');
  const partySkyBg = new THREE.Color('#06091e');
  const partySkyFog = new THREE.FogExp2('#0c1130', 0.0032);
  const rallySkyBg = new THREE.Color('#030511');
  const rallySkyFog = new THREE.FogExp2('#0b0f2c', 0.003);

  let activeGameMode: GameModeId = 'valley';
  let partyRuntime: PartyModeRuntime | null = null;
  let nearCenterPortal = false;
  let lastPartyHudEmitAt = 0;

  // Open-world quest & vehicle tracking state
  let activeCar: CarState | null = null;
  let boostCharge = 100;
  let maxSpeedSeen = 0;
  let toastSeq = 1;
  let activeToast: { id: number; text: string; accent: string; expiresAt: number } | null = null;
  const visitedZones = new Set<WorldFeatureId>();
  const talkedNpcs = new Set<string>();
  const showToast = (text: string, accent = '#facc15') => {
    activeToast = { id: toastSeq++, text, accent, expiresAt: performance.now() + 3400 };
  };

  const applyGameMode = (nextMode: GameModeId) => {
    if (partyRuntime) {
      scene.remove(partyRuntime.group);
      partyRuntime.dispose();
      partyRuntime = null;
    }
    activeGameMode = nextMode;
    activeCar = null;
    selfVelY = 0;
    pressedKeys.clear();
    cameraFocus = 'default';

    if (nextMode === 'valley') {
      valleyObjects.forEach((obj) => (obj.visible = true));
      scene.background = valleyBg;
      scene.fog = valleyFog;
      selfRig.root.visible = true;
      selfPos.set(0, 0, LOBBY_CENTER_Z + 1.8);
      selfYaw = Math.PI;
      callbacks.onPartyHudChange?.(null);
      snapCameraBehind();
    } else {
      valleyObjects.forEach((obj) => (obj.visible = false));
      lobbyPedestalsGroup.visible = false;
      partyRuntime = createPartyModeRuntime(nextMode, shadowTex, selfOutfitId);
      scene.add(partyRuntime.group);
      if (nextMode === 'rally') {
        scene.background = rallySkyBg;
        scene.fog = rallySkyFog;
        selfRig.root.visible = false;
        selfPos.set(82, 0, 0);
        selfYaw = Math.PI;
        camOrbitYaw = Math.PI / 2;
      } else {
        scene.background = partySkyBg;
        scene.fog = partySkyFog;
        selfRig.root.visible = true;
        if (nextMode === 'hexdrop') {
          selfPos.set(0, 30.2, 0);
          selfYaw = Math.PI;
          camOrbitYaw = 0;
        } else {
          // fallguys: start facing -Z straight down the obstacle course!
          selfPos.set(0, 0.2, 3.5);
          selfYaw = Math.PI;
          camOrbitYaw = 0;
        }
      }
      camOrbitPitch = 0.34;
      camDistance = nextMode === 'rally' ? 13.5 : 11.8;
      playSoftChime(440, 880, 0.24, 0.08);
      showToast(
        nextMode === 'fallguys' ? 'FALL VOSK — Reach the Crown!' : nextMode === 'hexdrop' ? 'HEX DROP — Outlast the bots!' : 'STUNT RALLY — 2 Laps!',
        '#facc15'
      );
    }
  };

  // Camera state with rock-solid anti-clipping invariants
  let camOrbitYaw = 0;
  let camOrbitPitch = 0.26;
  let camDistance = 12.6;
  const camTarget = new THREE.Vector3(0, 2.2, -3);
  const desiredCamPos = new THREE.Vector3(0, 3.2, LOBBY_CENTER_Z + 9.2);
  camera.position.copy(desiredCamPos);
  camera.lookAt(camTarget);

  let activePointerId: number | null = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let hasHoverPos = false;
  const pressedKeys = new Set<string>();
  let nearestZoneId: WorldFeatureId | null = null;
  let nearestNpcId: string | null = null;
  let nearestCarId: string | null = null;
  let lastSnapshotEmitAt = 0;
  let lastTelemetryEmitAt = 0;

  const isTyping = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable;
  };

  const resetPointerDrag = () => {
    hasHoverPos = false;
    if (activePointerId !== null) {
      try {
        renderer.domElement.releasePointerCapture(activePointerId);
      } catch {
        // ignore
      }
      activePointerId = null;
    }
  };

  const toggleVehicleAction = () => {
    if (currentMode !== 'world') return;
    if (activeCar) {
      // Exit car cleanly to the left side
      selfPos.set(
        activeCar.pos.x - Math.cos(activeCar.yaw) * 3.1,
        0,
        activeCar.pos.z + Math.sin(activeCar.yaw) * 3.1
      );
      selfYaw = activeCar.yaw;
      selfRig.root.visible = true;
      activeCar.speed = 0;
      activeCar.rig.boostFlames.forEach((f) => (f.visible = false));
      activeCar = null;
      playSoftChime(440, 260, 0.14, 0.05);
    } else {
      let best: CarState | null = null;
      let bestD = 5.4;
      for (const c of cars) {
        const d = Math.hypot(selfPos.x - c.pos.x, selfPos.z - c.pos.z);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (best) {
        activeCar = best;
        selfRig.root.visible = false;
        camOrbitYaw = best.yaw + Math.PI;
        playSoftChime(220, 520, 0.2, 0.07, 'sawtooth');
        showToast(`Driving ${best.rig.name} — SHIFT for Turbo!`, best.rig.accent);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (isTyping(e.target)) return;
    pressedKeys.add(e.code);
    if (currentMode === 'world' && cameraFocus === 'default') {
      if (e.code === 'KeyF' && activeGameMode === 'valley') {
        toggleVehicleAction();
      } else if (e.code === 'Space' && activeGameMode === 'valley' && !activeCar && selfPos.y <= 0.04) {
        selfVelY = 8.8;
        playSoftChime(280, 520, 0.14, 0.055);
      } else if (e.code === 'KeyE' && activeGameMode === 'valley') {
        if (nearCenterPortal) {
          playSoftChime(523, 880, 0.18, 0.075);
          callbacks.onCenterPortalInteract?.();
          return;
        }
        if (nearestNpcId) {
          const npc = npcActors.find((n) => n.def.id === nearestNpcId);
          if (npc) {
            talkedNpcs.add(npc.def.id);
            npc.talkingUntil = performance.now() + 4500;
            playSoftChime(460, 760, 0.16, 0.065);
            callbacks.onNpcInteract?.(npc.def);
            return;
          }
        }
        if (nearestZoneId) {
          visitedZones.add(nearestZoneId);
          playSoftChime(440, 740, 0.16, 0.065);
          callbacks.onZoneInteract?.(nearestZoneId);
        }
      }
    }
  };

  const handleKeyUp = (e: KeyboardEvent) => pressedKeys.delete(e.code);
  const handlePointerDown = (e: PointerEvent) => {
    if (currentMode !== 'world' || cameraFocus !== 'default') return;
    if (e.button !== 0) return;
    // Try pointer lock for seamless infinite 360° look (gracefully falls back to free hover-look in iframes)
    if (e.pointerType === 'mouse' && document.pointerLockElement !== renderer.domElement) {
      try {
        const res = renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // ignore if blocked by iframe/browser
      }
    }
    if (e.pointerType !== 'mouse' && activePointerId === null) {
      activePointerId = e.pointerId;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      hasHoverPos = true;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };
  const handlePointerMove = (e: PointerEvent) => {
    if (currentMode !== 'world' || cameraFocus !== 'default') {
      hasHoverPos = false;
      return;
    }
    // Touch still uses drag; mouse rotates freely WITHOUT holding any button!
    if (e.pointerType !== 'mouse' && activePointerId !== e.pointerId) return;

    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === renderer.domElement) {
      dx = THREE.MathUtils.clamp(e.movementX || 0, -100, 100);
      dy = THREE.MathUtils.clamp(e.movementY || 0, -100, 100);
    } else {
      if (!hasHoverPos) {
        hasHoverPos = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        return;
      }
      dx = THREE.MathUtils.clamp(e.clientX - lastPointerX, -90, 90);
      dy = THREE.MathUtils.clamp(e.clientY - lastPointerY, -90, 90);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    }
    camOrbitYaw -= dx * 0.0056;
    camOrbitPitch = THREE.MathUtils.clamp(camOrbitPitch + dy * 0.0042, 0.16, 0.88);
  };
  const handlePointerLeave = () => {
    hasHoverPos = false;
  };
  const handlePointerUp = (e: PointerEvent) => {
    if (activePointerId === e.pointerId) resetPointerDrag();
  };
  const handleWheel = (e: WheelEvent) => {
    if (currentMode !== 'world' || cameraFocus !== 'default') return;
    camDistance = THREE.MathUtils.clamp(camDistance + e.deltaY * 0.01, 7.8, 22);
  };
  const handleBlur = () => {
    resetPointerDrag();
    pressedKeys.clear();
  };
  const handleResize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const handleContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLost?.(true);
  };
  const handleContextRestored = () => callbacks.onContextLost?.(false);

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);
  document.addEventListener('visibilitychange', handleBlur);
  window.addEventListener('resize', handleResize);
  renderer.domElement.addEventListener('pointerdown', handlePointerDown);
  renderer.domElement.addEventListener('pointermove', handlePointerMove);
  renderer.domElement.addEventListener('pointerenter', handlePointerLeave);
  renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
  renderer.domElement.addEventListener('pointerup', handlePointerUp);
  renderer.domElement.addEventListener('pointercancel', handlePointerUp);
  renderer.domElement.addEventListener('wheel', handleWheel, { passive: true });
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  const animateRig = (
    rig: CharacterRig,
    t: number,
    moving: boolean,
    sprinting: boolean,
    airborne: boolean,
    speaking: boolean,
    emote: WorldEmoteId | null,
    emoteStartedAt: number,
    walkPhase: number,
    seed: number
  ) => {
    const emoteAge = emote ? (performance.now() - emoteStartedAt) / 1000 : 99;
    const emoteActive = emote !== null && emoteAge < 2.4;

    if (airborne) {
      rig.leftLeg.rotation.x = 0.35;
      rig.rightLeg.rotation.x = -0.35;
      rig.leftArm.rotation.z = -0.45;
      rig.rightArm.rotation.z = 0.45;
      rig.bodyGroup.position.y = 0;
      rig.capeMesh.rotation.x = 0.56;
    } else if (moving) {
      const swing = Math.sin(walkPhase) * (sprinting ? 0.85 : 0.58);
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.9;
      rig.rightArm.rotation.x = swing * 0.9;
      rig.leftArm.rotation.z = -0.14;
      rig.rightArm.rotation.z = 0.14;
      rig.bodyGroup.position.y = Math.abs(Math.sin(walkPhase)) * 0.14;
      rig.bodyGroup.rotation.x = sprinting ? 0.14 : 0.05;
      rig.capeMesh.rotation.x = 0.4 + Math.sin(walkPhase) * 0.16;
    } else {
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      rig.leftArm.rotation.x = 0;
      rig.rightArm.rotation.x = 0;
      rig.leftArm.rotation.z = -0.16 + Math.sin(t * 2.1 + seed) * 0.04;
      rig.rightArm.rotation.z = 0.16 - Math.sin(t * 2.1 + seed) * 0.04;
      rig.bodyGroup.position.y = Math.sin(t * 2.5 + seed) * 0.025;
      rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, 0, 10, 0.016);
      rig.capeMesh.rotation.x = 0.18 + Math.sin(t * 2.2 + seed) * 0.06;
    }

    rig.sparkBurst.visible = false;
    if (emoteActive) {
      if (emote === 'wave') {
        rig.rightArm.rotation.z = 2.45 + Math.sin(t * 16) * 0.35;
        rig.rightArm.rotation.x = -0.25;
      } else if (emote === 'cheer') {
        rig.leftArm.rotation.z = -2.6;
        rig.rightArm.rotation.z = 2.6;
        rig.bodyGroup.position.y = Math.abs(Math.sin(t * 12)) * 0.42;
      } else if (emote === 'dance') {
        rig.leftArm.rotation.z = -1.6 + Math.sin(t * 14) * 0.55;
        rig.rightArm.rotation.z = 1.6 + Math.sin(t * 14) * 0.55;
        rig.bodyGroup.rotation.z = Math.sin(t * 8) * 0.18;
      } else if (emote === 'spark') {
        rig.sparkBurst.visible = true;
        rig.sparkBurst.rotation.y = t * 4.5;
        rig.bodyGroup.position.y = Math.abs(Math.sin(t * 10)) * 0.25;
      }
    } else {
      rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, 0, 10, 0.016);
    }

    const blink = (t + seed * 1.7) % 4.4;
    const eyeScale = blink > 4.24 ? 0.14 : 1.24;
    rig.leftEye.scale.y = eyeScale;
    rig.rightEye.scale.y = eyeScale;

    const rMat = rig.speakRing.material as THREE.MeshBasicMaterial;
    if (speaking) {
      rig.mouth.scale.y = 0.55 + Math.abs(Math.sin(t * 22 + seed)) * 1.3;
      rig.headGroup.rotation.x = Math.sin(t * 14) * 0.05;
      rig.speakRing.scale.setScalar(1 + Math.sin(t * 12) * 0.12);
      rMat.opacity = 0.85;
    } else {
      rig.mouth.scale.y = 0.24;
      rig.headGroup.rotation.x = 0;
      rMat.opacity = 0;
    }
  };

  if (!isSoftwareGl) renderer.compile(scene, camera);

  let frameId = 0;
  let disposed = false;
  const clock = new THREE.Clock();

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
      if (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const projectPoint = (wx: number, wy: number, wz: number, viewW: number, viewH: number) => {
    _projVec.set(wx, wy, wz);
    const distance = camera.position.distanceTo(_projVec);
    _projVec.project(camera);
    const visible =
      _projVec.z > -1 && _projVec.z < 1 && _projVec.x > -1.08 && _projVec.x < 1.08 && _projVec.y > -1.08 && _projVec.y < 1.08;
    return {
      x: (_projVec.x * 0.5 + 0.5) * viewW,
      y: (-_projVec.y * 0.5 + 0.5) * viewH,
      visible,
      distance,
    };
  };

  const snapCameraBehind = () => {
    camOrbitYaw = activeCar ? activeCar.yaw + Math.PI : selfYaw + Math.PI;
    camOrbitPitch = 0.26;
    camDistance = activeCar ? 13.5 : 11.8;
    const h = Math.cos(camOrbitPitch) * camDistance;
    const v = Math.sin(camOrbitPitch) * camDistance;
    camera.position.set(selfPos.x + Math.sin(camOrbitYaw) * h, Math.max(2.2, selfPos.y + 2 + v), selfPos.z + Math.cos(camOrbitYaw) * h);
    camTarget.set(selfPos.x, selfPos.y + 1.9, selfPos.z);
    camera.lookAt(camTarget);
  };

  const tick = () => {
    if (disposed) return;
    const dt = Math.min(clock.getDelta() || 0.016, 0.05);
    const elapsed = clock.getElapsedTime();
    const nowMs = performance.now();

    // Animate sky islands, monument, fireflies, VR exhibits!
    islands.forEach((il, i) => {
      il.position.y = (i === 0 ? 30 : 32) + Math.sin(elapsed * 0.55 + i) * 1.1;
    });
    // Slowly rotate the ringed planet & cosmic sky monument
    saturnPlanet.rotation.y = elapsed * 0.08;
    cyberMoon.rotation.y = -elapsed * 0.06;
    voskCrest.position.y = 3.8 + Math.sin(elapsed * 2.1) * 0.22;
    voskCrest.rotation.y = elapsed * 0.72;

    const ffArr = ffGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < ffCount; i += 1) {
      ffArr[i * 3 + 1] += Math.sin(elapsed * 1.4 + ffPhase[i]) * 0.004;
    }
    ffGeo.attributes.position.needsUpdate = true;

    // Animate VR 3D Concert EQ Bars, Spotlights, Mannequins & Voice Orb!
    vrRefs.eqBars.forEach((bar, i) => {
      const s = 0.45 + Math.abs(Math.sin(elapsed * 6.5 + i * 0.7)) * 2.2;
      bar.scale.y = s;
      bar.position.y = 1.3 + s * 0.9;
    });
    vrRefs.stageSpotlights.forEach((sp, i) => {
      sp.rotation.z = Math.sin(elapsed * 1.3 + i * Math.PI) * 0.35;
    });
    vrRefs.displayMannequins.forEach((m, i) => {
      m.rotation.y = elapsed * 0.95 + i * 1.4;
    });
    vrRefs.holoRings.forEach((r) => {
      r.rotation.z = elapsed * 0.85;
    });
    if (vrRefs.voiceCore) {
      vrRefs.voiceCore.rotation.y = elapsed * 0.6;
      vrRefs.voiceCore.rotation.x = Math.sin(elapsed * 0.5) * 0.25;
      const vs = selfSpeaking && !selfMuted ? 1.18 + Math.sin(elapsed * 16) * 0.14 : 1 + Math.sin(elapsed * 2) * 0.06;
      vrRefs.voiceCore.scale.setScalar(vs);
    }

    // Animate spinning collectible stars & aerial stunt rings
    starCollectibles.forEach((st) => {
      if (st.collected) return;
      st.mesh.rotation.y = elapsed * 2.4;
      st.mesh.position.y = 1.9 + Math.sin(elapsed * 3.0 + st.x) * 0.32;
    });
    stuntRings.forEach((r) => {
      if (r.cleared) {
        (r.mesh.material as THREE.MeshBasicMaterial).color.set('#4ade80');
      }
      r.mesh.rotation.z = elapsed * 0.9;
    });

    portalRings.forEach((p, i) => {
      const active = nearestZoneId === p.zone.id || cameraFocus === p.zone.id;
      p.ringMat.opacity = active ? 1 : 0.72 + Math.sin(elapsed * 2.6 + i) * 0.2;
      if (p.beamMat) p.beamMat.opacity = active ? 0.16 : 0.065;
    });

    const isLobby = currentMode === 'lobby';
    const isParty = activeGameMode !== 'valley' && partyRuntime !== null;
    lobbyPedestalsGroup.visible = isLobby && !isParty;
    let moving = false;
    let sprinting = false;
    let boosting = false;
    let speedKmh = 0;

    if (isParty && partyRuntime) {
      const velBox = { v: selfVelY };
      const yawBox = { v: selfYaw };
      const camYawBox = { v: camOrbitYaw };
      const carFlag = { active: false };
      const res = partyRuntime.step(
        dt,
        elapsed,
        pressedKeys,
        selfPos,
        velBox,
        yawBox,
        camYawBox,
        carFlag,
        playSoftChime,
        showToast
      );
      selfVelY = velBox.v;
      selfYaw = yawBox.v;
      camOrbitYaw = camYawBox.v;
      moving = res.moving;
      sprinting = res.sprinting;
      boosting = res.boosting;
      speedKmh = res.speedKmh;
      boostCharge = res.boostCharge;
      selfRig.root.visible = !res.playerCarVisible;

      const targetFov = boosting ? 62 : res.playerCarVisible ? 55 : 50;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
      camera.updateProjectionMatrix();
      const dist = res.playerCarVisible ? 13.5 : 11.4;
      const h = Math.cos(camOrbitPitch) * dist;
      const v = Math.sin(camOrbitPitch) * dist;
      desiredCamPos.set(
        selfPos.x + Math.sin(camOrbitYaw) * h,
        Math.max(2.0, selfPos.y + 2.3 + v),
        selfPos.z + Math.cos(camOrbitYaw) * h
      );
      camTarget.set(selfPos.x, selfPos.y + (res.playerCarVisible ? 1.5 : 2.0), selfPos.z);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 8.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 8.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 8.5, dt);
      camera.lookAt(camTarget);

      if (nowMs - lastPartyHudEmitAt > 90) {
        lastPartyHudEmitAt = nowMs;
        const rList = Array.from(remoteActors.values()).map((a) => ({
          uid: a.uid,
          name: a.uid.slice(0, 6),
          z: a.pos.z,
          y: a.pos.y,
        }));
        callbacks.onPartyHudChange?.(partyRuntime.getHud('You', '#38BDF8', rList));
      }
    } else if (isLobby) {
      const ordered = lobbyMembersList;
      const selfIdx = Math.max(0, ordered.findIndex((m) => m.uid === selfUid));
      const selfSlot = LOBBY_ARC_SLOTS[Math.min(selfIdx, LOBBY_ARC_SLOTS.length - 1)];
      selfRig.root.visible = true;
      selfPos.x = THREE.MathUtils.damp(selfPos.x, selfSlot.x, 8, dt);
      selfPos.y = THREE.MathUtils.damp(selfPos.y, selfSlot.y, 8, dt);
      selfPos.z = THREE.MathUtils.damp(selfPos.z, selfSlot.z, 8, dt);
      selfYaw = THREE.MathUtils.damp(selfYaw, cameraFocus === 'locker' ? 0.28 : 0, 8, dt);

      for (let i = 0; i < MAX_LOBBY_PEDESTALS; i += 1) {
        const m = ordered[i];
        const refs = lobbyPadRefs[i];
        if (m) {
          const spk = m.isSpeaking && !m.isMuted;
          const col = spk ? '#4ADE80' : i === 0 ? '#38BDF8' : m.isReady ? '#22D3EE' : '#FACC15';
          refs.ringMat.color.set(col);
          refs.ringMat.opacity = 0.96;
          refs.coreMat.color.set(col);
          refs.coreMat.opacity = spk ? 0.42 : 0.26;
          if (refs.beamMat) refs.beamMat.opacity = spk ? 0.16 : 0.08;
        } else {
          refs.ringMat.color.set('#94A3B8');
          refs.ringMat.opacity = 0.42;
          refs.coreMat.color.set('#64748B');
          refs.coreMat.opacity = 0.12;
          if (refs.beamMat) refs.beamMat.opacity = 0;
        }
      }

      if (cameraFocus === 'locker') {
        desiredCamPos.set(selfPos.x + 1.5, 2.25, selfPos.z + 5.1);
        camTarget.set(selfPos.x + 0.85, 1.65, selfPos.z);
      } else {
        desiredCamPos.set(Math.sin(elapsed * 0.22) * 0.85, 3.25, LOBBY_CENTER_Z + 8.9);
        camTarget.set(0, 2.0, -5);
      }
      camera.fov = THREE.MathUtils.damp(camera.fov, 48, 6, dt);
      camera.updateProjectionMatrix();
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 4.5));
      camera.lookAt(camTarget);
    } else {
      // WORLD MODE: DRIVING OR ON-FOOT!
      if (activeCar && cameraFocus === 'default') {
        const accel = (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0) - (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0);
        const steer = (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0) - (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0);
        const wantBoost = (pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight')) && accel > 0 && boostCharge > 2;
        boosting = wantBoost;

        if (wantBoost) {
          boostCharge = Math.max(0, boostCharge - dt * 32);
        } else {
          boostCharge = Math.min(100, boostCharge + dt * 16);
        }

        const topSpeed = boosting ? 42 : 27;
        if (accel !== 0) {
          activeCar.speed += accel * (boosting ? 34 : 21) * dt;
        } else {
          activeCar.speed *= Math.pow(0.18, dt);
        }
        activeCar.speed = THREE.MathUtils.clamp(activeCar.speed, -12, topSpeed);

        const speedFactor = THREE.MathUtils.clamp(Math.abs(activeCar.speed) / 8, 0, 1);
        const dirSign = activeCar.speed >= 0 ? 1 : -1;
        activeCar.yaw += steer * 2.15 * speedFactor * dirSign * dt;
        activeCar.steerAngle = THREE.MathUtils.damp(activeCar.steerAngle, steer * 0.42, 10, dt);

        activeCar.pos.x += Math.sin(activeCar.yaw) * activeCar.speed * dt;
        activeCar.pos.z += Math.cos(activeCar.yaw) * activeCar.speed * dt;

        // Clamp within outer canyon ridge
        const dOrig = Math.hypot(activeCar.pos.x, activeCar.pos.z);
        if (dOrig > PLAYABLE_RADIUS) {
          activeCar.pos.x = (activeCar.pos.x / dOrig) * PLAYABLE_RADIUS;
          activeCar.pos.z = (activeCar.pos.z / dOrig) * PLAYABLE_RADIUS;
          activeCar.speed *= 0.45;
        }
        // Keep out of central monument plinth
        if (dOrig < GARDEN_RADIUS + 1.1) {
          activeCar.pos.x = (activeCar.pos.x / (dOrig || 1)) * (GARDEN_RADIUS + 1.1);
          activeCar.pos.z = (activeCar.pos.z / (dOrig || 1)) * (GARDEN_RADIUS + 1.1);
          activeCar.speed *= 0.4;
        }

        // Ramp launch physics!
        const groundY = getRampHeight(activeCar.pos.x, activeCar.pos.z);
        if (groundY > activeCar.pos.y) {
          activeCar.pos.y = groundY;
          if (activeCar.speed > 12) activeCar.velY = Math.max(activeCar.velY, activeCar.speed * 0.34);
        } else if (activeCar.pos.y > 0 || activeCar.velY > 0) {
          activeCar.pos.y += activeCar.velY * dt;
          activeCar.velY -= 24 * dt;
          if (activeCar.pos.y <= 0) {
            activeCar.pos.y = 0;
            activeCar.velY = 0;
          }
        }

        // Animate wheels, chassis lean, brake lights & turbo boost flames!
        activeCar.wheelSpin += activeCar.speed * dt * 1.4;
        activeCar.rig.frontWheels.forEach((fw) => {
          fw.rotation.y = activeCar!.steerAngle;
          fw.children[0].rotation.x = activeCar!.wheelSpin;
        });
        activeCar.rig.rearWheels.forEach((rw) => {
          rw.rotation.x = activeCar!.wheelSpin;
        });
        activeCar.rig.chassis.rotation.z = THREE.MathUtils.damp(activeCar.rig.chassis.rotation.z, -steer * speedFactor * 0.08, 8, dt);
        activeCar.rig.brakeLightsMat.color.set(accel < 0 ? '#ff6b6b' : '#b91c1c');
        activeCar.rig.boostFlames.forEach((fl) => {
          fl.visible = boosting;
          fl.scale.set(1, 0.8 + Math.sin(elapsed * 42) * 0.35, 1);
        });

        activeCar.rig.root.position.copy(activeCar.pos);
        activeCar.rig.root.rotation.y = activeCar.yaw;
        selfPos.copy(activeCar.pos);
        selfYaw = activeCar.yaw;
        speedKmh = Math.round(Math.abs(activeCar.speed) * 3.1);
        if (speedKmh > maxSpeedSeen) maxSpeedSeen = speedKmh;
        if (speedKmh >= 100 && maxSpeedSeen >= 100 && maxSpeedSeen - speedKmh < 2) {
          // triggered once
        }
        // Auto-follow chase camera smoothly behind vehicle with FOV punch!
        const chaseYaw = activeCar.yaw + Math.PI;
        let dy = chaseYaw - camOrbitYaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        camOrbitYaw += dy * Math.min(1, dt * 4.2);
      } else if (cameraFocus === 'default') {
        let fwd = 0;
        let side = 0;
        if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) fwd += 1;
        if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) fwd -= 1;
        if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) side -= 1;
        if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) side += 1;

        if (fwd !== 0 || side !== 0) {
          moving = true;
          sprinting = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight');
          camera.getWorldDirection(_camForward);
          _camForward.y = 0;
          if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
          _camRight.crossVectors(_camForward, _up).normalize();
          _moveDir.set(0, 0, 0).addScaledVector(_camForward, fwd).addScaledVector(_camRight, side);
          if (_moveDir.lengthSq() > 0.0001) _moveDir.normalize();
          const speed = sprinting ? 13.5 : 8.5;
          selfPos.x += _moveDir.x * speed * dt;
          selfPos.z += _moveDir.z * speed * dt;
          const tYaw = Math.atan2(_moveDir.x, _moveDir.z);
          let dYaw = tYaw - selfYaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          selfYaw += dYaw * Math.min(1, dt * 12);
          selfWalkPhase += dt * (sprinting ? 15 : 10);
        }

        const dOrig = Math.hypot(selfPos.x, selfPos.z);
        if (dOrig > PLAYABLE_RADIUS) {
          selfPos.x = (selfPos.x / dOrig) * PLAYABLE_RADIUS;
          selfPos.z = (selfPos.z / dOrig) * PLAYABLE_RADIUS;
        }
        if (dOrig < GARDEN_RADIUS) {
          selfPos.x = (selfPos.x / (dOrig || 1)) * GARDEN_RADIUS;
          selfPos.z = (selfPos.z / (dOrig || 1)) * GARDEN_RADIUS;
        }
        const gY = getRampHeight(selfPos.x, selfPos.z);
        if (selfPos.y > gY || selfVelY > 0) {
          selfPos.y += selfVelY * dt;
          selfVelY -= 22 * dt;
          if (selfPos.y <= gY) {
            selfPos.y = gY;
            selfVelY = 0;
          }
        } else {
          selfPos.y = gY;
        }
      }

      // Check star pickups! (on foot OR driving!)
      starCollectibles.forEach((st) => {
        if (st.collected) return;
        const dist = Math.hypot(selfPos.x - st.x, selfPos.z - st.z);
        if (dist < (activeCar ? 4.4 : 2.8)) {
          st.collected = true;
          st.mesh.visible = false;
          playSoftChime(660, 1180, 0.2, 0.08);
          showToast('★ Golden Star Collected!', '#facc15');
        }
      });

      // Check aerial stunt rings!
      stuntRings.forEach((r) => {
        if (r.cleared) return;
        const dist = Math.hypot(selfPos.x - r.x, selfPos.z - r.z);
        if (dist < 4.5 && selfPos.y > 1.8) {
          r.cleared = true;
          playSoftChime(523, 1046, 0.26, 0.09);
          showToast('🔥 STUNT RING CLEARED!', '#4ade80');
        }
      });

      // Detect nearest VR zone, NPC & parked car
      let bestZone: WorldPortalZone | null = null;
      let bestZD = Infinity;
      for (const z of WORLD_PORTAL_ZONES) {
        const d = Math.hypot(selfPos.x - z.x, selfPos.z - z.z);
        if (d <= z.radius && d < bestZD) {
          bestZD = d;
          bestZone = z;
          if (!visitedZones.has(z.id)) {
            visitedZones.add(z.id);
            showToast(`Discovered ${z.label}!`, z.accent);
          }
        }
      }
      if ((bestZone?.id ?? null) !== nearestZoneId) {
        nearestZoneId = bestZone?.id ?? null;
        callbacks.onNearestZoneChange?.(bestZone);
      }

      let bestNpc: WorldNpcDef | null = null;
      let bestND = Infinity;
      for (const n of npcActors) {
        const d = Math.hypot(selfPos.x - n.pos.x, selfPos.z - n.pos.z);
        if (d <= 5.2 && d < bestND) {
          bestND = d;
          bestNpc = n.def;
        }
      }
      if ((bestNpc?.id ?? null) !== nearestNpcId) {
        nearestNpcId = bestNpc?.id ?? null;
        callbacks.onNearestNpcChange?.(bestNpc);
      }

      let bestCar: CarState | null = null;
      if (!activeCar) {
        let bestCD = 5.4;
        for (const c of cars) {
          const d = Math.hypot(selfPos.x - c.pos.x, selfPos.z - c.pos.z);
          if (d < bestCD) {
            bestCD = d;
            bestCar = c;
          }
        }
      }
      if ((bestCar?.rig.id ?? null) !== nearestCarId) {
        nearestCarId = bestCar?.rig.id ?? null;
        callbacks.onNearestCarChange?.(
          bestCar ? { id: bestCar.rig.id, name: bestCar.rig.name, accent: bestCar.rig.accent } : null
        );
      }

      const distToCenter = Math.hypot(selfPos.x, selfPos.z);
      const nextNearCenter = distToCenter < 9.2;
      if (nextNearCenter !== nearCenterPortal) {
        nearCenterPortal = nextNearCenter;
        callbacks.onNearCenterPortalChange?.(nextNearCenter);
      }

      // Camera framing: true VR zoom onto 3D exhibit when a feature is open!
      const targetFov = boosting ? 62 : activeCar ? 54 : 48;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
      camera.updateProjectionMatrix();

      if (cameraFocus === 'locker') {
        desiredCamPos.set(selfPos.x + 1.6, selfPos.y + 2.3, selfPos.z + 5.2);
        camTarget.set(selfPos.x + 0.9, selfPos.y + 1.6, selfPos.z);
      } else if (cameraFocus !== 'default') {
        const z = WORLD_PORTAL_ZONES.find((item) => item.id === cameraFocus);
        if (z) {
          const d = Math.hypot(z.x, z.z) || 1;
          desiredCamPos.set(z.x - (z.x / d) * 14.5, 5.4, z.z - (z.z / d) * 14.5);
          camTarget.set(z.x, 3.6, z.z);
        }
      } else {
        const dist = activeCar ? Math.max(camDistance, 12.8) : camDistance;
        const h = Math.cos(camOrbitPitch) * dist;
        const v = Math.sin(camOrbitPitch) * dist;
        desiredCamPos.set(
          selfPos.x + Math.sin(camOrbitYaw) * h,
          Math.max(MIN_CAM_HEIGHT + 0.6, selfPos.y + 2.2 + v),
          selfPos.z + Math.cos(camOrbitYaw) * h
        );
        camTarget.set(selfPos.x, selfPos.y + (activeCar ? 1.5 : 2.0), selfPos.z);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 8.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 8.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 8.5, dt);

      if (cameraFocus === 'default') {
        _camToPlayer.set(
          camera.position.x - selfPos.x,
          camera.position.y - (selfPos.y + 1.75),
          camera.position.z - selfPos.z
        );
        const curDist = _camToPlayer.length();
        const minR = activeCar ? 8.2 : MIN_CAM_DIST_FROM_PLAYER;
        if (curDist < minR) {
          if (curDist < 0.01) _camToPlayer.set(Math.sin(camOrbitYaw), 0.35, Math.cos(camOrbitYaw));
          _camToPlayer.normalize().multiplyScalar(minR);
          camera.position.set(
            selfPos.x + _camToPlayer.x,
            Math.max(MIN_CAM_HEIGHT, selfPos.y + 1.75 + _camToPlayer.y),
            selfPos.z + _camToPlayer.z
          );
        }
        if (camera.position.y < MIN_CAM_HEIGHT) camera.position.y = MIN_CAM_HEIGHT;
      }
      camera.lookAt(camTarget);
    }

    selfRig.root.position.copy(selfPos);
    selfRig.root.rotation.y = selfYaw;
    animateRig(selfRig, elapsed, moving, sprinting, !isLobby && !activeCar && selfPos.y > 0.1, selfSpeaking && !selfMuted, selfEmote, selfEmoteStartedAt, selfWalkPhase, 0);

    // Update NPCs
    npcActors.forEach((npc, idx) => {
      const d = Math.hypot(selfPos.x - npc.pos.x, selfPos.z - npc.pos.z);
      const tYaw = !isLobby && d < 8 ? Math.atan2(selfPos.x - npc.pos.x, selfPos.z - npc.pos.z) : npc.def.yaw;
      let dy = tYaw - npc.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      npc.yaw += dy * Math.min(1, dt * 6);
      npc.rig.root.rotation.y = npc.yaw;
      if (!isLobby && nowMs >= npc.nextSpeakAt) {
        const text = npc.def.lines[npc.lineIdx % npc.def.lines.length];
        npc.lineIdx += 1;
        npc.talkingUntil = nowMs + 4200;
        npc.nextSpeakAt = nowMs + 10000 + (idx % 3) * 2400;
        npc.speakingVisible = true;
        callbacks.onNpcLineChange?.(npc.def.id, text);
      } else if (npc.speakingVisible && nowMs > npc.talkingUntil) {
        npc.speakingVisible = false;
        callbacks.onNpcLineChange?.(npc.def.id, null);
      }
      animateRig(npc.rig, elapsed, false, false, false, !isLobby && nowMs < npc.talkingUntil, null, 0, 0, idx * 2.1);
    });

    // Update remote players
    remoteActors.forEach((actor, uid) => {
      if (nowMs - actor.lastSeenAt > 30000) {
        scene.remove(actor.rig.root);
        actor.rig.dispose();
        remoteActors.delete(uid);
        return;
      }
      actor.pos.x = THREE.MathUtils.damp(actor.pos.x, actor.targetPos.x, 10, dt);
      actor.pos.y = THREE.MathUtils.damp(actor.pos.y, actor.targetPos.y, 10, dt);
      actor.pos.z = THREE.MathUtils.damp(actor.pos.z, actor.targetPos.z, 10, dt);
      let dYaw = actor.targetYaw - actor.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      actor.yaw += dYaw * Math.min(1, dt * 10);
      if (actor.moving) actor.walkPhase += dt * (actor.sprinting ? 14 : 9.5);
      actor.rig.root.position.copy(actor.pos);
      actor.rig.root.rotation.y = actor.yaw;
      animateRig(actor.rig, elapsed, actor.moving, actor.sprinting, actor.airborne, actor.speaking && !actor.isMuted, actor.emote, actor.emoteStartedAt, actor.walkPhase, uid.length * 1.3);
    });

    renderer.render(scene, camera);

    if (callbacks.onProjectLabels) {
      const viewW = container.clientWidth || 1;
      const viewH = container.clientHeight || 1;
      const playerLabels: ProjectedLabel[] = [];
      const selfProj = projectPoint(selfPos.x, selfPos.y + (activeCar ? 3.2 : 3.15), selfPos.z, viewW, viewH);
      playerLabels.push({
        id: selfUid,
        x: selfProj.x,
        y: selfProj.y,
        visible: selfProj.visible && cameraFocus === 'default',
        scale: THREE.MathUtils.clamp(11 / Math.max(6, selfProj.distance), 0.78, 1.06),
      });
      remoteActors.forEach((a) => {
        const p = projectPoint(a.pos.x, a.pos.y + 3.15, a.pos.z, viewW, viewH);
        playerLabels.push({ id: a.uid, x: p.x, y: p.y, visible: p.visible && cameraFocus === 'default', scale: THREE.MathUtils.clamp(11 / Math.max(6, p.distance), 0.75, 1.02) });
      });
      const zoneLabels: ProjectedLabel[] = WORLD_PORTAL_ZONES.map((z) => {
        const zp = projectPoint(z.x, z.id === 'movies' ? 12.2 : 9.6, z.z, viewW, viewH);
        return { id: z.id, x: zp.x, y: zp.y, visible: !isLobby && !isParty && cameraFocus === 'default' && zp.visible && zp.distance < 80, scale: THREE.MathUtils.clamp(22 / Math.max(14, zp.distance), 0.62, 1.05) };
      });
      const npcLabels: ProjectedLabel[] = npcActors.map((n) => {
        const np = projectPoint(n.pos.x, n.pos.y + 3.15, n.pos.z, viewW, viewH);
        return { id: n.def.id, x: np.x, y: np.y, visible: !isLobby && !isParty && cameraFocus === 'default' && np.visible && np.distance < 36, scale: THREE.MathUtils.clamp(12 / Math.max(6, np.distance), 0.72, 1.0) };
      });
      const emptySlotLabels: ProjectedLabel[] = LOBBY_ARC_SLOTS.map((slot, idx) => {
        const sp = projectPoint(slot.x, slot.y + 1.65, slot.z, viewW, viewH);
        return { id: `slot-${idx}`, x: sp.x, y: sp.y, visible: isLobby && !isParty && cameraFocus === 'default' && idx >= Math.max(1, lobbyMembersList.length) && sp.visible, scale: THREE.MathUtils.clamp(11 / Math.max(7, sp.distance), 0.78, 1.0) };
      });
      const cp = projectPoint(0, 6.2, 0, viewW, viewH);
      const centerPortalLabel: ProjectedLabel = {
        id: 'center-modes',
        x: cp.x,
        y: cp.y,
        visible: !isLobby && !isParty && cameraFocus === 'default' && cp.visible && cp.distance < 48,
        scale: THREE.MathUtils.clamp(18 / Math.max(10, cp.distance), 0.7, 1.05),
      };
      callbacks.onProjectLabels(playerLabels, zoneLabels, npcLabels, emptySlotLabels, centerPortalLabel);
    }

    if (currentMode === 'world' && nowMs - lastTelemetryEmitAt > 110) {
      lastTelemetryEmitAt = nowMs;
      const blips: WorldMinimapBlip[] = [];
      WORLD_PORTAL_ZONES.forEach((z) => blips.push({ x: z.x, z: z.z, color: z.accent, kind: 'zone', label: z.signBottom }));
      cars.forEach((c) => blips.push({ x: c.pos.x, z: c.pos.z, color: c.rig.accent, kind: 'car' }));
      starCollectibles.forEach((s) => {
        if (!s.collected) blips.push({ x: s.x, z: s.z, color: '#facc15', kind: 'star' });
      });
      remoteActors.forEach((a) => blips.push({ x: a.pos.x, z: a.pos.z, color: '#4ade80', kind: 'remote' }));
      callbacks.onTelemetry?.({
        x: selfPos.x,
        z: selfPos.z,
        yaw: selfYaw,
        speedKmh,
        maxSpeedSeen,
        boosting,
        boostCharge: Math.round(boostCharge),
        inCarId: activeCar?.rig.id ?? null,
        inCarName: activeCar?.rig.name ?? null,
        inCarAccent: activeCar?.rig.accent ?? null,
        starsCollected: starCollectibles.filter((s) => s.collected).length,
        totalStars: starCollectibles.length,
        ringsCleared: stuntRings.filter((r) => r.cleared).length,
        totalRings: stuntRings.length,
        visitedZones: Array.from(visitedZones),
        talkedNpcs: Array.from(talkedNpcs),
        blips,
        toast: activeToast && nowMs < activeToast.expiresAt ? { id: activeToast.id, text: activeToast.text, accent: activeToast.accent } : null,
      });
    }

    if (currentMode === 'world' && nowMs - lastSnapshotEmitAt > 90) {
      lastSnapshotEmitAt = nowMs;
      callbacks.onLocalSnapshot?.({
        x: Number(selfPos.x.toFixed(2)),
        y: Number(selfPos.y.toFixed(2)),
        z: Number(selfPos.z.toFixed(2)),
        yaw: Number(selfYaw.toFixed(2)),
        moving: moving || speedKmh > 2,
        sprinting: sprinting || boosting,
        airborne: selfPos.y > 0.1,
      });
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = window.requestAnimationFrame(tick);
  };

  tick();

  return {
    setMode: (mode) => {
      if (currentMode === mode) return;
      currentMode = mode;
      cameraFocus = 'default';
      resetPointerDrag();
      pressedKeys.clear();
      if (mode !== 'world' && document.pointerLockElement === renderer.domElement) {
        try { document.exitPointerLock?.(); } catch { /* ignore */ }
      }
      if (mode === 'world') {
        if (activeGameMode === 'valley') {
          selfPos.set(0, 0, LOBBY_CENTER_Z + 1.8);
          selfVelY = 0;
          selfYaw = Math.PI;
          activeCar = null;
          selfRig.root.visible = true;
          snapCameraBehind();
        }
        playSoftChime(392, 659, 0.22, 0.065);
      } else if (activeGameMode !== 'valley') {
        applyGameMode('valley');
      }
    },
    setGameMode: (mode) => applyGameMode(mode),
    restartPartyMode: () => {
      if (!partyRuntime) return;
      partyRuntime.reset();
      selfVelY = 0;
      if (activeGameMode === 'hexdrop') selfPos.set(0, 30.2, 0);
      else if (activeGameMode === 'fallguys') {
        selfPos.set(0, 0.2, 3.5);
        camOrbitYaw = 0;
      } else if (activeGameMode === 'rally') {
        selfPos.set(82, 0, 0);
        camOrbitYaw = Math.PI / 2;
      }
      playSoftChime(440, 880, 0.2, 0.07);
    },
    setCameraFocus: (focus) => {
      cameraFocus = focus;
      resetPointerDrag();
      pressedKeys.clear();
      if (focus !== 'default' && document.pointerLockElement === renderer.domElement) {
        try { document.exitPointerLock?.(); } catch { /* ignore */ }
      }
    },
    setSelfSpeaking: (s) => { selfSpeaking = s; },
    setSelfMuted: (m) => { selfMuted = m; },
    setSelfOutfit: (id) => {
      selfRig.applyOutfit(id);
      playSoftChime(523, 784, 0.14, 0.05);
    },
    syncLobbyMembers: (members) => {
      lobbyMembersList = members;
      const keep = new Set(members.map((m) => m.uid));
      remoteActors.forEach((a, uid) => {
        if (!keep.has(uid) && currentMode === 'lobby') {
          scene.remove(a.rig.root);
          a.rig.dispose();
          remoteActors.delete(uid);
        }
      });
    },
    triggerSelfEmote: (emote) => {
      selfEmote = emote;
      selfEmoteStartedAt = performance.now();
      playSoftChime(emote === 'cheer' ? 523 : 440, 740, 0.18, 0.055);
    },
    toggleVehicle: () => toggleVehicleAction(),
    updateRemotePlayer: (packet) => {
      let actor = remoteActors.get(packet.uid);
      if (!actor) {
        const rig = buildStylizedHero(packet.outfitId ?? 'knight', shadowTex);
        rig.root.position.set(packet.x, packet.y, packet.z);
        scene.add(rig.root);
        actor = {
          uid: packet.uid,
          rig,
          pos: new THREE.Vector3(packet.x, packet.y, packet.z),
          targetPos: new THREE.Vector3(packet.x, packet.y, packet.z),
          yaw: packet.yaw,
          targetYaw: packet.yaw,
          moving: packet.moving,
          sprinting: packet.sprinting,
          airborne: packet.airborne,
          speaking: packet.speaking,
          isMuted: packet.isMuted,
          emote: packet.emote,
          emoteStartedAt: 0,
          lastEmoteTs: packet.emoteTs,
          lastSeenAt: performance.now(),
          walkPhase: 0,
        };
        remoteActors.set(packet.uid, actor);
      } else {
        if (packet.outfitId) actor.rig.applyOutfit(packet.outfitId);
        actor.targetPos.set(packet.x, packet.y, packet.z);
        actor.targetYaw = packet.yaw;
        actor.moving = packet.moving;
        actor.sprinting = packet.sprinting;
        actor.airborne = packet.airborne;
        actor.speaking = packet.speaking;
        actor.isMuted = packet.isMuted;
        actor.lastSeenAt = performance.now();
        if (packet.emote && packet.emoteTs !== actor.lastEmoteTs) {
          actor.emote = packet.emote;
          actor.lastEmoteTs = packet.emoteTs;
          actor.emoteStartedAt = performance.now();
        }
      }
    },
    removeRemotePlayer: (uid) => {
      const a = remoteActors.get(uid);
      if (!a) return;
      scene.remove(a.rig.root);
      a.rig.dispose();
      remoteActors.delete(uid);
    },
    resetCamera: () => snapCameraBehind(),
    teleportToZone: (zoneId) => {
      const z = WORLD_PORTAL_ZONES.find((i) => i.id === zoneId);
      if (!z) return;
      const d = Math.hypot(z.x, z.z) || 1;
      const tx = z.x - (z.x / d) * 8.5;
      const tz = z.z - (z.z / d) * 8.5;
      if (activeCar) {
        activeCar.pos.set(tx, 0, tz);
        activeCar.speed = 0;
      } else {
        selfPos.set(tx, 0, tz);
      }
      selfPos.set(tx, 0, tz);
      selfYaw = Math.atan2(z.x - tx, z.z - tz);
      snapCameraBehind();
    },
    dispose: () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleBlur);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerenter', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (document.pointerLockElement === renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }

      if (partyRuntime) {
        partyRuntime.dispose();
        partyRuntime = null;
      }
      selfRig.dispose();
      npcActors.forEach((n) => n.rig.dispose());
      remoteActors.forEach((a) => a.rig.dispose());
      grassTex.dispose();
      asphaltTex.dispose();
      shadowTex.dispose();
      glowTex.dispose();
      logoTex.dispose();
      envTex.dispose();
      starGeo.dispose();
      ffGeo.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}
