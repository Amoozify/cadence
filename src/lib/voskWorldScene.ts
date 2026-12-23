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
import {
  DedicatedLobbyScene,
  createDedicatedLobbyScene,
} from './voskWorldLobby';
import {
  CityRpRuntime,
  RpHudState,
  RpLocationDef,
  RpRoleId,
  createCityRpRuntime,
} from './voskCityRpMode';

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
    x: -36,
    z: -36,
    radius: 8.5,
  },
  {
    id: 'games',
    label: 'Arcade Tower',
    signTop: 'ARCADE',
    signBottom: 'GAMES',
    shortDesc: 'Arcade cabinet plaza',
    actionLabel: 'Play Arcade VR',
    accent: '#FB923C',
    padGlow: '#F97316',
    x: 0,
    z: -50,
    radius: 8.5,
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
    x: 36,
    z: -36,
    radius: 8.5,
  },
  {
    id: 'music',
    label: 'Music Hall',
    signTop: 'MUSIC',
    signBottom: 'STAGE',
    shortDesc: 'Live festival decks',
    actionLabel: 'Open Music VR',
    accent: '#34D399',
    padGlow: '#10B981',
    x: 52,
    z: 6,
    radius: 9.0,
  },
  {
    id: 'movies',
    label: 'Cinema Hall',
    signTop: 'DRIVE-IN',
    signBottom: 'CINEMA',
    shortDesc: 'Giant outdoor screen',
    actionLabel: 'Watch Cinema VR',
    accent: '#A78BFA',
    padGlow: '#8B5CF6',
    x: 35,
    z: 40,
    radius: 10.0,
  },
  {
    id: 'explore',
    label: 'Pulse Stage',
    signTop: 'PULSE',
    signBottom: 'GALLERY',
    shortDesc: 'Community clip gallery',
    actionLabel: 'Browse Pulse VR',
    accent: '#FB7185',
    padGlow: '#F43F5E',
    x: -35,
    z: 40,
    radius: 8.5,
  },
  {
    id: 'voice',
    label: 'Voice Plaza',
    signTop: 'VOICE',
    signBottom: 'LOUNGE',
    shortDesc: 'Voice hangout lounge',
    actionLabel: 'Join Voice VR',
    accent: '#60A5FA',
    padGlow: '#38BDF8',
    x: -52,
    z: 6,
    radius: 8.5,
  },
];

export const WORLD_NPCS: WorldNpcDef[] = [
  {
    id: 'npc-mira',
    name: 'Mira',
    role: 'Style Weaver',
    outfitId: 'bard',
    featureId: 'shop',
    x: -28.5,
    z: -29.5,
    yaw: 0.72,
    accent: '#22D3EE',
    lines: [
      'Check out the spinning mannequins!',
      'Fresh streetwear & outfits inside!',
      'Drive over to the shop pad any time!',
    ],
  },
  {
    id: 'npc-rex',
    name: 'Rex',
    role: 'Arcade Captain',
    outfitId: 'knight',
    featureId: 'games',
    x: -5.2,
    z: -41,
    yaw: 0.12,
    accent: '#FB923C',
    lines: [
      'Grab the Vosk GT & hit the highway!',
      '4 arcade cabinets ready to play!',
      'Can you clear all 4 aerial rings?',
    ],
  },
  {
    id: 'npc-pip',
    name: 'Old Pip',
    role: 'Quest Keeper',
    outfitId: 'alchemist',
    featureId: 'quests',
    x: 28.5,
    z: -29,
    yaw: -0.7,
    accent: '#FACC15',
    lines: [
      '12 golden markers are across the valley!',
      'Hit 100+ KM/H on the outer expressway!',
      'Visit every district to unlock bonus XP!',
    ],
  },
  {
    id: 'npc-echo',
    name: 'DJ Echo',
    role: 'Sound Bard',
    outfitId: 'mage',
    featureId: 'music',
    x: 41.5,
    z: 6.5,
    yaw: -1.5,
    accent: '#34D399',
    lines: [
      'Stage decks live right now!',
      'Cruise past the pavilion with your squad!',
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
  onRpHudChange?: (hud: RpHudState | null) => void;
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
  rpInteract: (alt?: boolean) => void;
  rpSelectRole: (role: RpRoleId) => void;
  rpStartMission: (contractId: string) => void;
  rpSpawnVehicle: (kind: 'sports' | 'muscle' | 'pickup' | 'police' | 'taxi' | 'ems') => void;
  rpSetWaypoint: (poiId: RpLocationDef['id'] | null) => void;
  rpBribePolice: () => void;
  rpHonk: () => void;
  rpToggleSiren: () => void;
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

export const WORLD_PLAYABLE_RADIUS = 165;
const PLAYABLE_RADIUS = WORLD_PLAYABLE_RADIUS;
const RING_ROAD_RADIUS = 64;
const OUTER_RING_RADIUS = 118;
const GARDEN_RADIUS = 5.4;
const SPAWN_Z = 14.5;
const MIN_CAM_DIST_FROM_PLAYER = 6.0;
const MIN_CAM_HEIGHT = 1.5;

const LAKE_CENTER = { x: -94, z: -72, radius: 28 };

const STAR_COORDS: Array<[number, number]> = [
  [0, -26],
  [28, -18],
  [-28, -18],
  [64, -26],
  [64, 34],
  [-64, 32],
  [-64, -28],
  [0, 118],
  [0, -118],
  [118, 0],
  [-118, 0],
  [-74, -58],
];

const STUNT_RAMPS: RampSpec[] = [
  { x: 64, z: 0, yaw: 0, halfW: 3.8, halfL: 6.2, height: 3.5 },
  { x: -64, z: 0, yaw: Math.PI, halfW: 3.8, halfL: 6.2, height: 3.5 },
  { x: 0, z: 118, yaw: Math.PI / 2, halfW: 3.8, halfL: 6.6, height: 3.6 },
  { x: 0, z: -118, yaw: -Math.PI / 2, halfW: 3.8, halfL: 6.6, height: 3.6 },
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
  // Natural muted coastal meadow green (NO checkerboard squares!)
  ctx.fillStyle = '#536b42';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1.5 + Math.random() * 5.5;
    const palette = [
      'rgba(71, 96, 54, 0.28)',
      'rgba(94, 114, 70, 0.22)',
      'rgba(116, 128, 82, 0.14)',
      'rgba(62, 82, 48, 0.22)',
    ];
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.anisotropy = maxAniso;
  return tex;
}

function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i += 1) {
    const shade = i % 3 === 0 ? 78 : i % 3 === 1 ? 42 : 58;
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.24)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(14, 18, 22, 0.58)');
  grad.addColorStop(0.55, 'rgba(14, 18, 22, 0.22)');
  grad.addColorStop(1, 'rgba(14, 18, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createVoskLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1e293b';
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
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(img, 24, 24, 208, 208);
    tex.needsUpdate = true;
  };
  img.src = CADENCE_LOGO_SRC;
  return tex;
}

function createSkyDome(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(520, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        zenithColor: { value: new THREE.Color('#3b6ea5') },
        midColor: { value: new THREE.Color('#80a9ce') },
        horizonColor: { value: new THREE.Color('#dce2e8') },
        warmGlow: { value: new THREE.Color('#ffdbb0') },
        sunDir: { value: new THREE.Vector3(-0.48, 0.28, -0.83).normalize() },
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
        uniform vec3 zenithColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 warmGlow;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 d = normalize(vWorldPos);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
          col = mix(col, zenithColor, smoothstep(0.22, 0.85, h));
          // Natural golden-hour atmospheric sun scatter
          float sunDot = max(dot(d, sunDir), 0.0);
          col += warmGlow * pow(sunDot, 10.0) * 0.42;
          float sunDisc = smoothstep(0.9985, 0.9993, sunDot);
          col = mix(col, vec3(1.0, 0.97, 0.9), sunDisc * 0.92);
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

const sharedBarkMat = new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.94 });
const sharedPineMats = [
  new THREE.MeshStandardMaterial({ color: '#2f4b2c', roughness: 0.88 }),
  new THREE.MeshStandardMaterial({ color: '#395834', roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: '#415e38', roughness: 0.9 }),
];
const sharedOakMats = [
  new THREE.MeshStandardMaterial({ color: '#4c6d39', roughness: 0.86 }),
  new THREE.MeshStandardMaterial({ color: '#5a7841', roughness: 0.84 }),
  new THREE.MeshStandardMaterial({ color: '#6b7f44', roughness: 0.88 }),
];
const sharedModuleMaterials = new Set<THREE.Material>([
  sharedBarkMat,
  ...sharedPineMats,
  ...sharedOakMats,
]);

function buildPineTree(x: number, y: number, z: number, scale: number, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  g.rotation.y = seed * 1.9;
  const leafMat = sharedPineMats[Math.abs(Math.floor(seed * 7)) % sharedPineMats.length];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 3.2, 8), sharedBarkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  g.add(trunk);
  // Multi-tiered natural tapered alpine conifer
  [
    { r: 2.25, h: 2.1, ty: 2.8 },
    { r: 1.85, h: 2.0, ty: 4.0 },
    { r: 1.48, h: 1.85, ty: 5.1 },
    { r: 1.08, h: 1.7, ty: 6.1 },
    { r: 0.65, h: 1.5, ty: 6.95 },
  ].forEach((t, i) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 9), leafMat);
    c.position.y = t.ty;
    c.rotation.y = i * 0.52 + seed;
    c.castShadow = true;
    c.receiveShadow = true;
    g.add(c);
  });
  return g;
}

function buildBroadleafTree(x: number, y: number, z: number, scale: number, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  g.rotation.y = seed * 2.1;
  const leafMat = sharedOakMats[Math.abs(Math.floor(seed * 5)) % sharedOakMats.length];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 3.5, 8), sharedBarkMat);
  trunk.position.y = 1.75;
  trunk.castShadow = true;
  g.add(trunk);
  // Multi-lobe organic foliage crown
  const lobes = [
    { x: 0, y: 4.4, z: 0, r: 1.85, sx: 1.15, sy: 0.9, sz: 1.1 },
    { x: 1.15, y: 3.9, z: 0.45, r: 1.35, sx: 1.0, sy: 0.85, sz: 1.0 },
    { x: -1.1, y: 4.0, z: -0.35, r: 1.32, sx: 1.0, sy: 0.88, sz: 1.0 },
    { x: 0.2, y: 4.0, z: -1.0, r: 1.25, sx: 1.05, sy: 0.82, sz: 0.95 },
    { x: -0.35, y: 5.2, z: 0.25, r: 1.18, sx: 1.05, sy: 0.8, sz: 1.0 },
  ];
  lobes.forEach((l) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(l.r, 1), leafMat);
    m.position.set(l.x, l.y, l.z);
    m.scale.set(l.sx, l.sy, l.sz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  return g;
}

function buildGlowingPad(glowHex: string, radius = 2.4) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#2b323b', roughness: 0.56, metalness: 0.45 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.18, 0.16, 32), stoneMat);
  base.position.y = 0.08;
  base.receiveShadow = true;
  g.add(base);
  const coreMat = new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.12 });
  const core = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.18, 32), coreMat);
  core.rotation.x = -Math.PI / 2;
  core.position.y = 0.165;
  g.add(core);
  const ringMat = new THREE.MeshBasicMaterial({ color: glowHex, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.18, radius - 0.06, 36), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.17;
  g.add(ring);
  return { group: g, ringMat, coreMat };
}

function buildMountainPeak(x: number, z: number, radius: number, height: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, -1.5, z);
  const rockColor = seed % 2 === 0 ? '#697175' : '#7a756b';
  const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.94, flatShading: true });
  const slopeMat = new THREE.MeshStandardMaterial({ color: '#4d6042', roughness: 0.96, flatShading: true });
  const main = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 8), rockMat);
  main.position.y = height * 0.48;
  main.rotation.y = seed * 0.7;
  main.scale.set(1.45, 1, 1.05);
  main.receiveShadow = true;
  const shoulder = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.82, height * 0.68, 7), slopeMat);
  shoulder.position.set(radius * 0.42, height * 0.3, -radius * 0.25);
  shoulder.rotation.y = seed * 1.1;
  shoulder.scale.set(1.3, 1, 1.1);
  g.add(main, shoulder);
  if (height > 44) {
    const snow = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.36, height * 0.32, 8),
      new THREE.MeshStandardMaterial({ color: '#dce4ec', roughness: 0.82, flatShading: true })
    );
    snow.position.y = height * 0.81;
    snow.rotation.y = seed * 0.7;
    snow.scale.set(1.45, 1, 1.05);
    g.add(snow);
  }
  return g;
}

function createBuildingWindowTexture(baseHex: string, rows: number, cols: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);
  const cw = 256 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let col = 0; col < cols; col += 1) {
      const lit = Math.sin(r * 13.7 + col * 7.3) > 0.35;
      ctx.fillStyle = lit ? '#e5d4a6' : '#2a384a';
      ctx.fillRect(col * cw + 6, r * ch + 6, cw - 12, ch - 12);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCityBlockBuilding(x: number, z: number, w: number, d: number, h: number, yaw: number, toneHex: string): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const winTex = createBuildingWindowTexture(toneHex, Math.max(4, Math.floor(h / 4.2)), Math.max(3, Math.floor(w / 3.4)));
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.58, metalness: 0.2 })
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.5, 0.55, d + 0.5),
    new THREE.MeshStandardMaterial({ color: '#39414a', roughness: 0.78, metalness: 0.25 })
  );
  roof.position.y = h + 0.25;
  const penthouse = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.45, 1.8, d * 0.45),
    new THREE.MeshStandardMaterial({ color: '#47505a', roughness: 0.72 })
  );
  penthouse.position.y = h + 1.3;
  g.add(body, roof, penthouse);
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
  scene.background = new THREE.Color('#c6d5e3');
  scene.fog = new THREE.FogExp2('#ccd8e4', 0.0021);
  const worldSkyDome = createSkyDome();
  scene.add(worldSkyDome);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(50, initW / initH, 0.35, 1400);

  // Warm golden-hour sunlight + cool sky/earth hemisphere fill (zero flat dark ambient!)
  const hemi = new THREE.HemisphereLight('#a6c9ec', '#566149', 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffefd6', 2.05);
  sun.position.set(-72, 95, -96);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 280;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun);

  const fillRim = new THREE.DirectionalLight('#9dc2ea', 0.55);
  fillRim.position.set(64, 42, 76);
  scene.add(fillRim);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const grassTex = createGrassTexture(maxAniso);
  const asphaltTex = createAsphaltTexture(maxAniso);
  const shadowTex = createContactShadowTexture();
  const logoTex = createVoskLogoTexture();

  // Dedicated SEPARATE 3D Showroom Lobby Scene (100% isolated from open world!)
  const lobby: DedicatedLobbyScene = createDedicatedLobbyScene({
    selfUid,
    selfOutfitId,
    aspect: initW / initH,
    maxAniso,
    isSoftwareGl,
    envTex,
    shadowTex,
  });

  const persistentSkyObjs = new Set<THREE.Object3D>([worldSkyDome]);

  // HUGE Open-World Rolling Valley Terrain (340m radius extending smoothly into horizon fog!)
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(340, 80),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Expanded Multi-Ring Highway Network + Concrete Curbs + Crisp Lane Markings!
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.86,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: '#9aa0a6',
    roughness: 0.88,
    metalness: 0.04,
  });

  const ringRoad = new THREE.Mesh(new THREE.RingGeometry(RING_ROAD_RADIUS - 5.4, RING_ROAD_RADIUS + 5.4, 96), roadMat);
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.04;
  ringRoad.receiveShadow = true;
  scene.add(ringRoad);

  const outerRingRoad = new THREE.Mesh(new THREE.RingGeometry(OUTER_RING_RADIUS - 5.6, OUTER_RING_RADIUS + 5.6, 120), roadMat);
  outerRingRoad.rotation.x = -Math.PI / 2;
  outerRingRoad.position.y = 0.038;
  outerRingRoad.receiveShadow = true;
  scene.add(outerRingRoad);

  // Subtle concrete shoulder curbs lining outer expressway
  [OUTER_RING_RADIUS - 5.9, OUTER_RING_RADIUS + 5.9].forEach((cr) => {
    const curb = new THREE.Mesh(new THREE.RingGeometry(cr - 0.35, cr + 0.35, 120), curbMat);
    curb.rotation.x = -Math.PI / 2;
    curb.position.y = 0.045;
    scene.add(curb);
  });

  // Crisp painted dashed road lane markings (amber inner boulevard, crisp white outer expressway)
  const amberDashMat = new THREE.MeshBasicMaterial({ color: '#d8b468', side: THREE.DoubleSide });
  const whiteDashMat = new THREE.MeshBasicMaterial({ color: '#dfe5ec', side: THREE.DoubleSide });
  for (let i = 0; i < 64; i += 1) {
    const a = (i / 64) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.8), amberDashMat);
    d.rotation.x = -Math.PI / 2;
    d.rotation.z = -a;
    d.position.set(Math.cos(a) * RING_ROAD_RADIUS, 0.06, Math.sin(a) * RING_ROAD_RADIUS);
    scene.add(d);
  }
  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * Math.PI * 2;
    const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 3.2), whiteDashMat);
    d2.rotation.x = -Math.PI / 2;
    d2.rotation.z = -a;
    d2.position.set(Math.cos(a) * OUTER_RING_RADIUS, 0.058, Math.sin(a) * OUTER_RING_RADIUS);
    scene.add(d2);
  }

  // Central Town Plaza (r = 22) + Clean Stone Paver Apron + 4 Cardinal & Diagonal Avenues
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(22, 56), roadMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.042;
  plaza.receiveShadow = true;
  scene.add(plaza);

  const innerStonePlaza = new THREE.Mesh(
    new THREE.CircleGeometry(14.2, 48),
    new THREE.MeshStandardMaterial({ color: '#787e85', roughness: 0.85, metalness: 0.04 })
  );
  innerStonePlaza.rotation.x = -Math.PI / 2;
  innerStonePlaza.position.y = 0.048;
  innerStonePlaza.receiveShadow = true;
  scene.add(innerStonePlaza);

  [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach((rot) => {
    const blvd = new THREE.Mesh(new THREE.PlaneGeometry(8.4, OUTER_RING_RADIUS * 2.15), roadMat);
    blvd.rotation.x = -Math.PI / 2;
    blvd.rotation.z = rot;
    blvd.position.y = 0.036;
    blvd.receiveShadow = true;
    scene.add(blvd);
  });

  // Grounded modern matte-steel highway streetlamps along the outer expressway
  const poleMat = new THREE.MeshStandardMaterial({ color: '#333b45', roughness: 0.48, metalness: 0.65 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: '#fff3d6' });
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const lx = Math.cos(a) * (OUTER_RING_RADIUS + 6.6);
    const lz = Math.sin(a) * (OUTER_RING_RADIUS + 6.6);
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    lamp.rotation.y = -a;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6), poleMat);
    p.position.y = 3.1;
    p.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), poleMat);
    arm.position.set(-0.75, 6.1, 0);
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.24), lampHeadMat);
    fixture.position.set(-1.35, 6.02, 0);
    lamp.add(p, arm, fixture);
    scene.add(lamp);
  }

  // Realistic Emerald Lake with Sandy Shoreline & Timber Boardwalk Pier
  const sandBank = new THREE.Mesh(
    new THREE.CircleGeometry(LAKE_CENTER.radius + 6.5, 48),
    new THREE.MeshStandardMaterial({ color: '#b8a98a', roughness: 0.96, metalness: 0 })
  );
  sandBank.rotation.x = -Math.PI / 2;
  sandBank.position.set(LAKE_CENTER.x, 0.03, LAKE_CENTER.z);
  sandBank.receiveShadow = true;
  scene.add(sandBank);

  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(LAKE_CENTER.radius, 48),
    new THREE.MeshPhysicalMaterial({
      color: '#2b6d82',
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(LAKE_CENTER.x, 0.08, LAKE_CENTER.z);
  scene.add(lake);

  // Wooden lakeside pier stretching out over the water
  const pierMat = new THREE.MeshStandardMaterial({ color: '#785a3e', roughness: 0.9 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 16), pierMat);
  pier.position.set(LAKE_CENTER.x + 16, 0.34, LAKE_CENTER.z + 16);
  pier.rotation.y = 0.78;
  pier.receiveShadow = true;
  pier.castShadow = true;
  scene.add(pier);
  [-1.7, 1.7].forEach((px) => {
    for (let pi = 0; pi < 3; pi += 1) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.15, 8), pierMat);
      const offset = -5 + pi * 5;
      post.position.set(
        LAKE_CENTER.x + 16 + Math.cos(0.78) * px + Math.sin(0.78) * offset,
        0.55,
        LAKE_CENTER.z + 16 - Math.sin(0.78) * px + Math.cos(0.78) * offset
      );
      scene.add(post);
    }
  });

  // 4 Highway Stunt Ramps with crisp painted chevrons & clean steel rings
  const stuntRings: Array<{ mesh: THREE.Mesh; x: number; y: number; z: number; cleared: boolean }> = [];
  STUNT_RAMPS.forEach((r) => {
    const rampShape = new THREE.Mesh(
      new THREE.BoxGeometry(r.halfW * 2, 0.52, r.halfL * 2),
      new THREE.MeshStandardMaterial({
        color: '#464e58',
        roughness: 0.74,
        metalness: 0.2,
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
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(r.halfW * 2, 0.16, 0.42),
      new THREE.MeshStandardMaterial({ color: '#e5a93c', roughness: 0.4, metalness: 0.2 })
    );
    edge.position.set(0, r.height, r.halfL);
    grp.add(edge);
    scene.add(grp);

    const fx = r.x + Math.sin(r.yaw) * 12;
    const fz = r.z + Math.cos(r.yaw) * 12;
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.24, 12, 32),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.28, metalness: 0.65 })
    );
    ringMesh.position.set(fx, 5.0, fz);
    ringMesh.rotation.y = r.yaw;
    scene.add(ringMesh);
    stuntRings.push({ mesh: ringMesh, x: fx, y: 5.0, z: fz, cleared: false });
  });

  // Clean Architectural Central Plaza Fountain & Compass Monument (NO garish neon pink/cyan rings!)
  const voskMonument = new THREE.Group();
  voskMonument.position.set(0, 0, 0);
  const plinthStone = new THREE.MeshStandardMaterial({ color: '#4f5761', roughness: 0.66, metalness: 0.18 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 0.65, 32), plinthStone);
  plinth.position.y = 0.32;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  const basinWater = new THREE.Mesh(
    new THREE.CircleGeometry(3.9, 32),
    new THREE.MeshPhysicalMaterial({ color: '#2b7388', roughness: 0.08, metalness: 0.15, clearcoat: 1 })
  );
  basinWater.rotation.x = -Math.PI / 2;
  basinWater.position.y = 0.66;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 2.5, 16), plinthStone);
  pedestal.position.y = 1.6;
  pedestal.castShadow = true;

  const voskCrest = new THREE.Group();
  voskCrest.position.set(0, 4.1, 0);
  const rimMat = new THREE.MeshStandardMaterial({ color: '#c9a66b', metalness: 0.82, roughness: 0.24 });
  const coinRim = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.22, 32), rimMat);
  coinRim.rotation.x = Math.PI / 2;
  const faceMat = new THREE.MeshBasicMaterial({ map: logoTex });
  const frontFace = new THREE.Mesh(new THREE.CircleGeometry(1.12, 32), faceMat);
  frontFace.position.z = 0.12;
  const backFace = new THREE.Mesh(new THREE.CircleGeometry(1.12, 32), faceMat);
  backFace.position.z = -0.12;
  backFace.rotation.y = Math.PI;
  voskCrest.add(coinRim, frontFace, backFace);
  voskMonument.add(plinth, basinWater, pedestal, voskCrest);
  scene.add(voskMonument);

  // Build ALL 7 Feature Exhibits spaced comfortably around the expanded plaza ring
  const vrRefs: AnimatedVrRefs = {
    eqBars: [],
    displayMannequins: [],
    holoRings: [],
    cinemaScreenMat: new THREE.MeshBasicMaterial(),
    stageSpotlights: [],
    voiceCore: new THREE.Mesh(),
  };

  const portalRings: Array<{ zone: WorldPortalZone; ringMat: THREE.MeshBasicMaterial }> = [];
  WORLD_PORTAL_ZONES.forEach((zone) => {
    const exhibit = buildVrFeatureExhibit(zone.id, shadowTex, vrRefs);
    exhibit.position.set(zone.x, 0, zone.z);
    exhibit.lookAt(0, 0, 0);
    scene.add(exhibit);

    const pad = buildGlowingPad(zone.padGlow, 2.7);
    const dist = Math.hypot(zone.x, zone.z) || 1;
    pad.group.position.set(zone.x - (zone.x / dist) * 6.2, 0.02, zone.z - (zone.z / dist) * 6.2);
    scene.add(pad.group);
    portalRings.push({ zone, ringMat: pad.ringMat });
  });

  // 12 Subtle Golden Collectible Tokens across the expanded world
  const starCollectibles = STAR_COORDS.map(([sx, sz]) => {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.88, 0),
      new THREE.MeshStandardMaterial({
        color: '#f5b942',
        emissive: '#b47412',
        emissiveIntensity: 0.45,
        roughness: 0.22,
        metalness: 0.85,
      })
    );
    mesh.position.set(sx, 1.85, sz);
    mesh.castShadow = true;
    scene.add(mesh);
    return { x: sx, z: sz, mesh, collected: false };
  });

  // Architectural Skyline / District Buildings framing the outer avenue blocks (realistic scale & speed feel!)
  const buildingTones = ['#5e6770', '#6d665c', '#4c5764', '#7a7064', '#55606b'];
  const buildingPlacements: Array<[number, number, number, number, number, number]> = [
    [90, -28, 14, 14, 28, 0.1],
    [92, -52, 16, 12, 20, 0.2],
    [88, 32, 15, 13, 32, -0.15],
    [96, 56, 12, 12, 18, 0],
    [42, 86, 16, 12, 24, 0.3],
    [22, 92, 14, 14, 16, 0.05],
    [-26, 90, 15, 13, 22, -0.12],
    [-46, 86, 14, 12, 29, 0.22],
    [-90, 34, 16, 14, 26, -0.25],
    [-94, 12, 12, 12, 17, 0],
    [32, -88, 15, 14, 25, -0.1],
    [54, -84, 14, 12, 19, 0.25],
    [138, -28, 18, 14, 34, 0.15],
    [138, 28, 16, 16, 28, -0.2],
    [-138, 26, 18, 14, 30, 0.22],
    [28, 138, 16, 14, 24, 0.08],
    [-34, 140, 18, 15, 32, -0.1],
    [32, -138, 16, 14, 28, 0.14],
  ];
  buildingPlacements.forEach(([bx, bz, bw, bd, bh, byaw], idx) => {
    scene.add(buildCityBlockBuilding(bx, bz, bw, bd, bh, byaw, buildingTones[idx % buildingTones.length]));
  });

  // Natural Sculpted Mountain Range framing the outer valley horizon (r = 188..245)
  const peakCount = 28;
  for (let i = 0; i < peakCount; i += 1) {
    const a = (i / peakCount) * Math.PI * 2;
    const dist = 192 + (i % 3) * 24;
    const h = 32 + (i % 4) * 14;
    const r = 28 + (i % 3) * 9;
    scene.add(buildMountainPeak(Math.cos(a) * dist, Math.sin(a) * dist, r, h, i));
  }

  // Lush Mixed Forest (115 varied Alpine Pines & Broadleaf Oaks avoiding roads, lake & buildings)
  for (let i = 0; i < 115; i += 1) {
    const a = (i / 115) * Math.PI * 2 + (i % 5) * 0.07;
    const band = i % 3 === 0 ? 34 + (i % 4) * 5 : i % 3 === 1 ? 82 + (i % 5) * 5 : 140 + (i % 5) * 6;
    const tx = Math.cos(a) * band;
    const tz = Math.sin(a) * band;
    if (Math.hypot(tx - LAKE_CENTER.x, tz - LAKE_CENTER.z) < LAKE_CENTER.radius + 9) continue;
    if (Math.abs(tx) < 8 || Math.abs(tz) < 8) continue;
    if (Math.abs(tx - tz) < 8.5 || Math.abs(tx + tz) < 8.5) continue;
    if (Math.abs(Math.hypot(tx, tz) - RING_ROAD_RADIUS) < 9.5) continue;
    if (Math.abs(Math.hypot(tx, tz) - OUTER_RING_RADIUS) < 10) continue;
    if (WORLD_PORTAL_ZONES.some((z) => Math.hypot(tx - z.x, tz - z.z) < 13)) continue;
    if (buildingPlacements.some(([bx, bz]) => Math.hypot(tx - bx, tz - bz) < 16)) continue;
    const s = 0.85 + (i % 4) * 0.18;
    if (i % 2 === 0) scene.add(buildPineTree(tx, 0, tz, s, i));
    else scene.add(buildBroadleafTree(tx, 0, tz, s, i));
  }

  // 6 REALISTIC DRIVABLE VEHICLES parked around the expanded valley!
  const carSpecs: Array<{
    id: string;
    name: string;
    style: CarStyleId;
    x: number;
    z: number;
    yaw: number;
    paint?: string;
  }> = [
    { id: 'car-gt', name: 'Vosk GT Coupe', style: 'gt', x: 9.2, z: 16.5, yaw: -0.45, paint: '#1d3557' },
    { id: 'car-muscle', name: 'Vosk R8 Widebody', style: 'muscle', x: -9.8, z: 16.0, yaw: 0.42, paint: '#343a40' },
    { id: 'car-pickup', name: 'Trail 4x4 Pickup', style: 'pickup', x: 24, z: -20, yaw: -0.78, paint: '#8c2f39' },
    { id: 'car-buggy', name: 'Baja Trophy Truck', style: 'buggy', x: -62, z: -48, yaw: 0.65, paint: '#c2571a' },
    { id: 'car-gt-silver', name: 'Silverstone GT', style: 'gt', x: 64, z: 22, yaw: 0, paint: '#8d99ae' },
    { id: 'car-muscle-emerald', name: 'Emerald Coupe', style: 'muscle', x: 18, z: 54, yaw: -1.1, paint: '#2d6a4f' },
  ];
  const cars: CarState[] = carSpecs.map((sp) => {
    const rig = buildStylizedCar(sp.id, sp.name, sp.style, sp.x, sp.z, sp.yaw, sp.paint);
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

  // Talking animated NPCs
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

  // Self heroic character (main world only — lobby uses its own isolated actor!)
  const selfRig = buildStylizedHero(selfOutfitId, shadowTex);
  const selfPos = new THREE.Vector3(0, 0, SPAWN_Z);
  let selfVelY = 0;
  let selfYaw = Math.PI;
  let selfSpeaking = false;
  let selfMuted = false;
  let selfEmote: WorldEmoteId | null = null;
  let selfEmoteStartedAt = 0;
  let selfWalkPhase = 0;
  let selfAirborne = false;
  let wasSelfAirborne = false;
  let selfLandSquash = 0;
  let prevSelfYaw = Math.PI;
  selfRig.root.position.copy(selfPos);
  scene.add(selfRig.root);

  const remoteActors = new Map<string, RemoteActor>();
  let lobbyMembersList: WorldLobbyMember[] = [];

  // Snapshot valley environment meshes (excluding lights & sky dome)
  const valleyObjects: THREE.Object3D[] = scene.children.filter(
    (c) => !(c instanceof THREE.Light) && !persistentSkyObjs.has(c)
  );
  const valleyFog = new THREE.FogExp2('#ccd8e4', 0.0021);
  const valleyBg = new THREE.Color('#c6d5e3');
  const partySkyBg = new THREE.Color('#131b30');
  const partySkyFog = new THREE.FogExp2('#18223d', 0.0016);
  const rallySkyBg = new THREE.Color('#101728');
  const rallySkyFog = new THREE.FogExp2('#162036', 0.0022);
  const cityRpBg = new THREE.Color('#5cb4f2');
  const cityRpFog = new THREE.FogExp2('#9ed4fa', 0.00072);

  let activeGameMode: GameModeId = 'valley';
  let partyRuntime: PartyModeRuntime | null = null;
  let cityRpRuntime: CityRpRuntime | null = null;
  let nearCenterPortal = false;
  let lastPartyHudEmitAt = 0;
  let lastRpHudEmitAt = 0;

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
    if (cityRpRuntime) {
      scene.remove(cityRpRuntime.group);
      cityRpRuntime.dispose();
      cityRpRuntime = null;
    }
    activeGameMode = nextMode;
    activeCar = null;
    selfVelY = 0;
    pressedKeys.clear();
    cameraFocus = 'default';

    if (nextMode === 'valley') {
      worldSkyDome.visible = true;
      valleyObjects.forEach((obj) => (obj.visible = true));
      scene.background = valleyBg;
      scene.fog = valleyFog;
      selfRig.root.visible = true;
      const myIdx = Math.max(0, lobbyMembersList.findIndex((m) => m.uid === selfUid));
      selfPos.set((myIdx - Math.min(Math.max(lobbyMembersList.length - 1, 0), 1) * 0.5) * 3.4, 0, SPAWN_Z);
      selfYaw = Math.PI;
      callbacks.onPartyHudChange?.(null);
      callbacks.onRpHudChange?.(null);
      snapCameraBehind();
    } else if (nextMode === 'cityrp') {
      worldSkyDome.visible = false;
      valleyObjects.forEach((obj) => (obj.visible = false));
      cityRpRuntime = createCityRpRuntime(shadowTex, selfOutfitId, maxAniso);
      scene.add(cityRpRuntime.group);
      scene.background = cityRpBg;
      scene.fog = cityRpFog;
      selfRig.root.visible = true;
      selfPos.set(-30, 0, -4);
      selfYaw = Math.PI;
      camOrbitYaw = 0;
      camOrbitPitch = 0.28;
      camDistance = 12.8;
      callbacks.onPartyHudChange?.(null);
      playSoftChime(440, 740, 0.22, 0.075);
      showToast('VOSK CITY RP — Welcome to Los Vosk!', '#f59e0b');
      snapCameraBehind();
    } else {
      worldSkyDome.visible = true;
      valleyObjects.forEach((obj) => (obj.visible = false));
      partyRuntime = createPartyModeRuntime(nextMode, shadowTex, selfOutfitId);
      scene.add(partyRuntime.group);
      callbacks.onRpHudChange?.(null);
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
          selfPos.set(0, 60.2, 0);
          selfYaw = Math.PI;
          camOrbitYaw = 0;
        } else {
          // fallguys: start facing -Z straight down the obstacle course!
          selfPos.set(0, 0.2, 3.5);
          selfYaw = Math.PI;
          camOrbitYaw = 0;
        }
      }
      selfAirborne = false;
      wasSelfAirborne = false;
      selfLandSquash = 0;
      camOrbitPitch = nextMode === 'hexdrop' ? 0.5 : 0.34;
      camDistance = nextMode === 'rally' ? 13.5 : nextMode === 'hexdrop' ? 13.4 : 11.8;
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
  const desiredCamPos = new THREE.Vector3(0, 3.2, SPAWN_Z + 11.2);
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
      if (activeGameMode === 'cityrp' && cityRpRuntime) {
        if (e.code === 'KeyF') {
          const yBox = { v: selfYaw };
          cityRpRuntime.toggleVehicle(selfPos, yBox, playSoftChime, showToast);
          selfYaw = yBox.v;
        } else if (e.code === 'KeyE') {
          const yBox = { v: selfYaw };
          cityRpRuntime.interact(selfPos, yBox, playSoftChime, showToast, false);
          selfYaw = yBox.v;
        } else if (e.code === 'KeyR') {
          const yBox = { v: selfYaw };
          cityRpRuntime.interact(selfPos, yBox, playSoftChime, showToast, true);
          selfYaw = yBox.v;
        } else if (e.code === 'KeyH') {
          cityRpRuntime.honk(selfPos, playSoftChime);
        } else if (e.code === 'KeyL') {
          cityRpRuntime.toggleSiren(showToast);
        }
        return;
      }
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
    lobby.camera.aspect = w / h;
    lobby.camera.updateProjectionMatrix();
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
    seed: number,
    velY = 0,
    dt = 0.016,
    landSquash = 0,
    turnBank = 0
  ) => {
    const emoteAge = emote ? (performance.now() - emoteStartedAt) / 1000 : 99;
    const emoteActive = emote !== null && emoteAge < 2.4;
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    let targetLLegX = 0;
    let targetRLegX = 0;
    let targetLArmX = 0;
    let targetRArmX = 0;
    let targetLArmZ = -0.15;
    let targetRArmZ = 0.15;
    let targetBodyY = 0;
    let targetBodyRotX = 0;
    let targetBodyRotY = 0;
    let targetBodyRotZ = THREE.MathUtils.clamp(turnBank, -0.22, 0.22);
    let targetHeadRotX = 0;
    let targetHeadRotZ = THREE.MathUtils.clamp(-turnBank * 0.45, -0.12, 0.12);
    let targetCapeX = 0.18;
    let targetScaleX = 1;
    let targetScaleY = 1;
    let targetScaleZ = 1;

    if (airborne) {
      if (velY > 1.5) {
        // Jump launch / rising stretch with athletic knee drive & reaching arms
        const rise = THREE.MathUtils.clamp(velY / 11.4, 0.25, 1);
        targetLLegX = -0.68 * rise;
        targetRLegX = 0.48 * rise;
        targetLArmX = -1.18 * rise;
        targetRArmX = -0.92 * rise;
        targetLArmZ = -0.34;
        targetRArmZ = 0.34;
        targetBodyY = 0.06 * rise;
        targetBodyRotX = -0.09 * rise;
        targetCapeX = 0.62 + rise * 0.24;
        targetScaleX = 1 - 0.08 * rise;
        targetScaleY = 1 + 0.12 * rise;
        targetScaleZ = 1 - 0.08 * rise;
      } else if (velY >= -1.5) {
        // Apex float / balanced mid-air tuck
        targetLLegX = -0.34;
        targetRLegX = 0.26;
        targetLArmX = -0.45;
        targetRArmX = -0.45;
        targetLArmZ = -0.78;
        targetRArmZ = 0.78;
        targetBodyY = 0.04;
        targetBodyRotX = 0.04;
        targetCapeX = 0.56;
        targetScaleX = 1.03;
        targetScaleY = 0.96;
        targetScaleZ = 1.03;
      } else {
        // Falling dive with fluttering arms overhead & dynamic leg kick
        const fall = THREE.MathUtils.clamp((-velY - 1.5) / 14, 0.2, 1);
        const kick = Math.sin(t * 13 + seed) * (0.18 + fall * 0.22);
        targetLLegX = 0.28 + kick;
        targetRLegX = -0.22 - kick;
        targetLArmX = -2.25 - Math.sin(t * 15 + seed) * 0.22;
        targetRArmX = -2.15 + Math.sin(t * 15 + seed) * 0.22;
        targetLArmZ = -0.58 - fall * 0.28;
        targetRArmZ = 0.58 + fall * 0.28;
        targetBodyRotX = 0.12 + fall * 0.16;
        targetHeadRotX = -0.14;
        targetCapeX = 0.85 + Math.sin(t * 22 + seed) * 0.12;
        targetScaleX = 1 - 0.04 * fall;
        targetScaleY = 1 + 0.07 * fall;
        targetScaleZ = 1 - 0.04 * fall;
      }
    } else if (moving) {
      // Natural stride with torso counter-twist, sprint lean, head stabilization & vertical bob
      const amp = sprinting ? 0.88 : 0.6;
      const swing = Math.sin(walkPhase) * amp;
      const lift = Math.abs(Math.sin(walkPhase));
      targetLLegX = swing;
      targetRLegX = -swing;
      targetLArmX = -swing * (sprinting ? 0.98 : 0.86);
      targetRArmX = swing * (sprinting ? 0.98 : 0.86);
      targetLArmZ = -0.14 - (sprinting ? 0.08 : 0.02);
      targetRArmZ = 0.14 + (sprinting ? 0.08 : 0.02);
      targetBodyY = lift * (sprinting ? 0.19 : 0.12);
      targetBodyRotX = sprinting ? 0.22 : 0.09;
      targetBodyRotY = Math.sin(walkPhase) * (sprinting ? 0.18 : 0.1);
      targetHeadRotX = sprinting ? -0.1 : -0.04;
      targetCapeX = (sprinting ? 0.58 : 0.36) + Math.sin(walkPhase) * 0.14;
    } else {
      // Soft relaxed breathing idle
      const breath = Math.sin(t * 2.3 + seed);
      targetLArmZ = -0.16 + breath * 0.04;
      targetRArmZ = 0.16 - breath * 0.04;
      targetBodyY = breath * 0.03;
      targetCapeX = 0.18 + breath * 0.05;
    }

    // Apply springy landing squash-and-stretch recovery!
    if (landSquash > 0.01) {
      const sq = THREE.MathUtils.clamp(landSquash, 0, 1);
      targetScaleX *= 1 + sq * 0.16;
      targetScaleY *= 1 - sq * 0.18;
      targetScaleZ *= 1 + sq * 0.16;
      targetBodyY -= sq * 0.2;
      targetBodyRotX += sq * 0.18;
      targetLArmZ -= sq * 0.32;
      targetRArmZ += sq * 0.32;
    }

    const blend = airborne ? 13 : 16;
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, targetLLegX, blend, safeDt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, targetRLegX, blend, safeDt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targetLArmX, blend, safeDt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targetRArmX, blend, safeDt);
    rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetLArmZ, blend, safeDt);
    rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRArmZ, blend, safeDt);
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetBodyY, 18, safeDt);
    rig.bodyGroup.rotation.x = THREE.MathUtils.damp(rig.bodyGroup.rotation.x, targetBodyRotX, 14, safeDt);
    rig.bodyGroup.rotation.y = THREE.MathUtils.damp(rig.bodyGroup.rotation.y, targetBodyRotY, 14, safeDt);
    rig.bodyGroup.scale.x = THREE.MathUtils.damp(rig.bodyGroup.scale.x, targetScaleX, 18, safeDt);
    rig.bodyGroup.scale.y = THREE.MathUtils.damp(rig.bodyGroup.scale.y, targetScaleY, 18, safeDt);
    rig.bodyGroup.scale.z = THREE.MathUtils.damp(rig.bodyGroup.scale.z, targetScaleZ, 18, safeDt);
    rig.capeMesh.rotation.x = THREE.MathUtils.damp(rig.capeMesh.rotation.x, targetCapeX, 12, safeDt);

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
        targetBodyRotZ = Math.sin(t * 8) * 0.18;
      } else if (emote === 'spark') {
        rig.sparkBurst.visible = true;
        rig.sparkBurst.rotation.y = t * 4.5;
        rig.bodyGroup.position.y = Math.abs(Math.sin(t * 10)) * 0.25;
      }
    }
    rig.bodyGroup.rotation.z = THREE.MathUtils.damp(rig.bodyGroup.rotation.z, targetBodyRotZ, 12, safeDt);
    rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targetHeadRotZ, 12, safeDt);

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
      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targetHeadRotX, 12, safeDt);
      rMat.opacity = 0;
    }
  };

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
    renderer.compile(lobby.scene, lobby.camera);
  }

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

  const projectPointWith = (
    activeCam: THREE.Camera,
    wx: number,
    wy: number,
    wz: number,
    viewW: number,
    viewH: number
  ) => {
    _projVec.set(wx, wy, wz);
    const distance = activeCam.position.distanceTo(_projVec);
    _projVec.project(activeCam);
    const visible =
      _projVec.z > -1 && _projVec.z < 1 && _projVec.x > -1.08 && _projVec.x < 1.08 && _projVec.y > -1.08 && _projVec.y < 1.08;
    return {
      x: (_projVec.x * 0.5 + 0.5) * viewW,
      y: (-_projVec.y * 0.5 + 0.5) * viewH,
      visible,
      distance,
    };
  };
  const projectPoint = (wx: number, wy: number, wz: number, viewW: number, viewH: number) =>
    projectPointWith(camera, wx, wy, wz, viewW, viewH);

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

    const isLobby = currentMode === 'lobby';
    const isCityRp = activeGameMode === 'cityrp' && cityRpRuntime !== null;
    const isParty = activeGameMode !== 'valley' && activeGameMode !== 'cityrp' && partyRuntime !== null;

    // SEPARATE DEDICATED LOBBY WORLD: render ONLY lobby.scene with ZERO main-world bleed!
    if (isLobby && !isParty && !isCityRp) {
      lobby.step(dt, elapsed, cameraFocus, animateRig);
      renderer.render(lobby.scene, lobby.camera);

      if (callbacks.onProjectLabels) {
        const viewW = container.clientWidth || 1;
        const viewH = container.clientHeight || 1;
        const playerLabels: ProjectedLabel[] = lobby.getLabelAnchors().map((anc) => {
          const p = projectPointWith(lobby.camera, anc.x, anc.y, anc.z, viewW, viewH);
          return {
            id: anc.uid,
            x: p.x,
            y: p.y,
            visible: p.visible && cameraFocus === 'default',
            scale: THREE.MathUtils.clamp(9.6 / Math.max(5.5, p.distance), 0.78, 1.04),
          };
        });
        const emptySlotLabels: ProjectedLabel[] = lobby.getEmptySlotAnchors().map((slot) => {
          const sp = projectPointWith(lobby.camera, slot.x, slot.y, slot.z, viewW, viewH);
          return {
            id: slot.id,
            x: sp.x,
            y: sp.y,
            visible: !slot.occupied && cameraFocus === 'default' && sp.visible,
            scale: THREE.MathUtils.clamp(10 / Math.max(6, sp.distance), 0.78, 1.0),
          };
        });
        const hiddenZones: ProjectedLabel[] = WORLD_PORTAL_ZONES.map((z) => ({
          id: z.id,
          x: 0,
          y: 0,
          visible: false,
          scale: 1,
        }));
        const hiddenNpcs: ProjectedLabel[] = npcActors.map((n) => ({
          id: n.def.id,
          x: 0,
          y: 0,
          visible: false,
          scale: 1,
        }));
        callbacks.onProjectLabels(playerLabels, hiddenZones, hiddenNpcs, emptySlotLabels, {
          id: 'center-modes',
          x: 0,
          y: 0,
          visible: false,
          scale: 1,
        });
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
      return;
    }

    // Animate central monument crest
    voskCrest.position.y = 4.1 + Math.sin(elapsed * 1.6) * 0.14;
    voskCrest.rotation.y = elapsed * 0.45;

    // Animate VR 3D Concert EQ Bars, Spotlights, Mannequins & Voice Orb
    vrRefs.eqBars.forEach((bar, i) => {
      const s = 0.45 + Math.abs(Math.sin(elapsed * 6.5 + i * 0.7)) * 2.0;
      bar.scale.y = s;
      bar.position.y = 1.3 + s * 0.85;
    });
    vrRefs.stageSpotlights.forEach((sp, i) => {
      sp.rotation.z = Math.sin(elapsed * 1.1 + i * Math.PI) * 0.25;
    });
    vrRefs.displayMannequins.forEach((m, i) => {
      m.rotation.y = elapsed * 0.75 + i * 1.4;
    });
    vrRefs.holoRings.forEach((r) => {
      r.rotation.z = elapsed * 0.65;
    });
    if (vrRefs.voiceCore) {
      vrRefs.voiceCore.rotation.y = elapsed * 0.45;
      vrRefs.voiceCore.rotation.x = Math.sin(elapsed * 0.4) * 0.2;
      const vs = selfSpeaking && !selfMuted ? 1.14 + Math.sin(elapsed * 14) * 0.12 : 1 + Math.sin(elapsed * 1.8) * 0.04;
      vrRefs.voiceCore.scale.setScalar(vs);
    }

    // Animate spinning collectible tokens & aerial stunt rings
    starCollectibles.forEach((st) => {
      if (st.collected) return;
      st.mesh.rotation.y = elapsed * 2.1;
      st.mesh.position.y = 1.85 + Math.sin(elapsed * 2.4 + st.x) * 0.24;
    });
    stuntRings.forEach((r) => {
      if (r.cleared) {
        (r.mesh.material as THREE.MeshStandardMaterial).color.set('#22c55e');
      }
      r.mesh.rotation.z = elapsed * 0.7;
    });

    portalRings.forEach((p, i) => {
      const active = nearestZoneId === p.zone.id || cameraFocus === p.zone.id;
      p.ringMat.opacity = active ? 0.96 : 0.62 + Math.sin(elapsed * 2.2 + i) * 0.12;
    });

    let moving = false;
    let sprinting = false;
    let boosting = false;
    let speedKmh = 0;

    if (isCityRp && cityRpRuntime) {
      const velBox = { v: selfVelY };
      const yawBox = { v: selfYaw };
      const camYawBox = { v: camOrbitYaw };
      const carFlag = { active: false };
      const res = cityRpRuntime.step(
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
      selfAirborne = res.airborne;
      if (moving && !res.playerCarVisible) {
        selfWalkPhase += dt * (sprinting ? 14.5 : 10.5);
      }
      selfRig.root.visible = !res.playerCarVisible;

      const targetFov = boosting ? 62 : res.playerCarVisible ? 55 : 49;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
      camera.updateProjectionMatrix();
      const dist = res.playerCarVisible ? 13.6 : camDistance;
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

      if (nowMs - lastRpHudEmitAt > 95) {
        lastRpHudEmitAt = nowMs;
        const rList = Array.from(remoteActors.values()).map((a) => ({
          uid: a.uid,
          x: a.pos.x,
          z: a.pos.z,
        }));
        callbacks.onRpHudChange?.(cityRpRuntime.getHud(selfPos, selfYaw, rList));
      }
    } else if (isParty && partyRuntime) {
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
      selfAirborne = res.airborne;
      if (moving && !res.playerCarVisible) {
        selfWalkPhase += dt * (sprinting ? 14.5 : 10.5);
      }
      selfRig.root.visible = !res.playerCarVisible;

      const targetFov = boosting ? 64 : res.playerCarVisible ? 56 : 52;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
      camera.updateProjectionMatrix();
      const dist = res.playerCarVisible ? 13.5 : activeGameMode === 'hexdrop' ? 13.4 : 11.4;
      const h = Math.cos(camOrbitPitch) * dist;
      const v = Math.sin(camOrbitPitch) * dist;
      desiredCamPos.set(
        selfPos.x + Math.sin(camOrbitYaw) * h,
        activeGameMode === 'hexdrop' ? selfPos.y + 2.8 + v : Math.max(2.0, selfPos.y + 2.3 + v),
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
        selfAirborne = !activeCar && (selfPos.y > gY + 0.14 || Math.abs(selfVelY) > 0.45);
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

    if (wasSelfAirborne && !selfAirborne && !isLobby && !activeCar) {
      selfLandSquash = 1.0;
    }
    wasSelfAirborne = selfAirborne;
    selfLandSquash = Math.max(0, selfLandSquash - dt * 5.2);
    let yawDelta = selfYaw - prevSelfYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    prevSelfYaw = selfYaw;
    const selfTurnBank = moving && !selfAirborne ? -THREE.MathUtils.clamp((yawDelta / Math.max(dt, 0.008)) * 0.032, -0.18, 0.18) : 0;

    selfRig.root.position.copy(selfPos);
    selfRig.root.rotation.y = selfYaw;
    animateRig(
      selfRig,
      elapsed,
      moving,
      sprinting,
      !isLobby && !activeCar && selfAirborne,
      selfSpeaking && !selfMuted,
      selfEmote,
      selfEmoteStartedAt,
      selfWalkPhase,
      0,
      selfVelY,
      dt,
      selfLandSquash,
      selfTurnBank
    );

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
      animateRig(npc.rig, elapsed, false, false, false, !isLobby && nowMs < npc.talkingUntil, null, 0, 0, idx * 2.1, 0, dt);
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
      animateRig(actor.rig, elapsed, actor.moving, actor.sprinting, actor.airborne, actor.speaking && !actor.isMuted, actor.emote, actor.emoteStartedAt, actor.walkPhase, uid.length * 1.3, actor.airborne ? 2 : 0, dt);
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
        return { id: z.id, x: zp.x, y: zp.y, visible: !isLobby && !isParty && !isCityRp && cameraFocus === 'default' && zp.visible && zp.distance < 80, scale: THREE.MathUtils.clamp(22 / Math.max(14, zp.distance), 0.62, 1.05) };
      });
      const npcLabels: ProjectedLabel[] = npcActors.map((n) => {
        const np = projectPoint(n.pos.x, n.pos.y + 3.15, n.pos.z, viewW, viewH);
        return { id: n.def.id, x: np.x, y: np.y, visible: !isLobby && !isParty && !isCityRp && cameraFocus === 'default' && np.visible && np.distance < 36, scale: THREE.MathUtils.clamp(12 / Math.max(6, np.distance), 0.72, 1.0) };
      });
      const emptySlotLabels: ProjectedLabel[] = lobby.getEmptySlotAnchors().map((slot) => ({
        id: slot.id,
        x: 0,
        y: 0,
        visible: false,
        scale: 1,
      }));
      const cp = projectPoint(0, 6.4, 0, viewW, viewH);
      const centerPortalLabel: ProjectedLabel = {
        id: 'center-modes',
        x: cp.x,
        y: cp.y,
        visible: !isLobby && !isParty && !isCityRp && cameraFocus === 'default' && cp.visible && cp.distance < 65,
        scale: THREE.MathUtils.clamp(22 / Math.max(12, cp.distance), 0.7, 1.05),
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
        airborne: selfAirborne,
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
          const myIdx = Math.max(0, lobbyMembersList.findIndex((m) => m.uid === selfUid));
          selfPos.set((myIdx - Math.min(Math.max(lobbyMembersList.length - 1, 0), 1) * 0.5) * 3.4, 0, SPAWN_Z);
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
      selfAirborne = false;
      wasSelfAirborne = false;
      selfLandSquash = 0;
      if (activeGameMode === 'hexdrop') {
        selfPos.set(0, 60.2, 0);
        camOrbitPitch = 0.5;
      } else if (activeGameMode === 'fallguys') {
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
    setSelfSpeaking: (s) => {
      selfSpeaking = s;
      lobby.setSelfSpeaking(s);
    },
    setSelfMuted: (m) => {
      selfMuted = m;
      lobby.setSelfMuted(m);
    },
    setSelfOutfit: (id) => {
      selfRig.applyOutfit(id);
      lobby.setSelfOutfit(id);
      playSoftChime(523, 784, 0.14, 0.05);
    },
    syncLobbyMembers: (members) => {
      lobbyMembersList = members;
      lobby.syncMembers(members);
      const keep = new Set(members.map((m) => m.uid));
      remoteActors.forEach((a, uid) => {
        if (!keep.has(uid)) {
          scene.remove(a.rig.root);
          a.rig.dispose();
          remoteActors.delete(uid);
        }
      });
    },
    triggerSelfEmote: (emote) => {
      selfEmote = emote;
      selfEmoteStartedAt = performance.now();
      lobby.triggerSelfEmote(emote);
      playSoftChime(emote === 'cheer' ? 523 : 440, 740, 0.18, 0.055);
    },
    toggleVehicle: () => {
      if (activeGameMode === 'cityrp' && cityRpRuntime) {
        const yBox = { v: selfYaw };
        cityRpRuntime.toggleVehicle(selfPos, yBox, playSoftChime, showToast);
        selfYaw = yBox.v;
        return;
      }
      toggleVehicleAction();
    },
    rpInteract: (alt = false) => {
      if (activeGameMode !== 'cityrp' || !cityRpRuntime) return;
      const yBox = { v: selfYaw };
      cityRpRuntime.interact(selfPos, yBox, playSoftChime, showToast, alt);
      selfYaw = yBox.v;
    },
    rpSelectRole: (role) => {
      if (activeGameMode !== 'cityrp' || !cityRpRuntime) return;
      const yBox = { v: selfYaw };
      cityRpRuntime.selectRole(role, selfPos, yBox, showToast);
      selfYaw = yBox.v;
    },
    rpStartMission: (contractId) => {
      if (activeGameMode !== 'cityrp' || !cityRpRuntime) return;
      cityRpRuntime.startContract(contractId, playSoftChime, showToast);
    },
    rpSpawnVehicle: (kind) => {
      if (activeGameMode !== 'cityrp' || !cityRpRuntime) return;
      cityRpRuntime.spawnVehicle(kind, selfPos, selfYaw, showToast);
    },
    rpSetWaypoint: (poiId) => {
      cityRpRuntime?.setWaypoint(poiId);
    },
    rpBribePolice: () => {
      cityRpRuntime?.bribePolice(playSoftChime, showToast);
    },
    rpHonk: () => {
      cityRpRuntime?.honk(selfPos, playSoftChime);
    },
    rpToggleSiren: () => {
      cityRpRuntime?.toggleSiren(showToast);
    },
    updateRemotePlayer: (packet) => {
      // Ignore world movement packets if player is still in the separate lobby room
      if (currentMode === 'lobby') return;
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
      if (cityRpRuntime) {
        cityRpRuntime.dispose();
        cityRpRuntime = null;
      }
      lobby.dispose();
      selfRig.dispose();
      npcActors.forEach((n) => n.rig.dispose());
      remoteActors.forEach((a) => a.rig.dispose());
      grassTex.dispose();
      asphaltTex.dispose();
      shadowTex.dispose();
      logoTex.dispose();
      envTex.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => {
              if (!sharedModuleMaterials.has(m)) m.dispose();
            });
          } else if (obj.material && !sharedModuleMaterials.has(obj.material)) {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    },
  };
}
