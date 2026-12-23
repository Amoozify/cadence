import * as THREE from 'three';
import {
  CarRig,
  CarStyleId,
  CharacterRig,
  buildStylizedCar,
  buildStylizedHero,
} from './voskWorldAssets';
import { WorldOutfitId } from './voskWorldNet';

export type RpRoleId =
  | 'citizen'
  | 'police'
  | 'taxi'
  | 'medic'
  | 'courier'
  | 'robber';

export interface RpRoleOption {
  id: RpRoleId;
  label: string;
  color: string;
  perk: string;
}

export const RP_ROLES: RpRoleOption[] = [
  { id: 'citizen', label: 'Citizen', color: '#38BDF8', perk: 'Free roam, stunts & stashes' },
  { id: 'police', label: 'Police', color: '#3B82F6', perk: 'Patrol cruiser & sirens' },
  { id: 'taxi', label: 'Taxi Driver', color: '#FACC15', perk: 'Paid passenger pickups' },
  { id: 'medic', label: 'EMS Medic', color: '#10B981', perk: 'Rescue calls & healing' },
  { id: 'courier', label: 'Courier', color: '#FB923C', perk: 'Fast city deliveries' },
  { id: 'robber', label: 'Outlaw', color: '#EF4444', perk: 'Vault & cargo heists' },
];

export type RpPoiId =
  | 'bank'
  | 'shop247'
  | 'customs'
  | 'police'
  | 'hospital'
  | 'taxi'
  | 'dealership'
  | 'gas'
  | 'apartment'
  | 'airport'
  | 'docks'
  | 'pier'
  | 'observatory'
  | 'warehouse'
  | 'nightclub'
  | 'maze_tower';

export interface RpLocationDef {
  id: RpPoiId;
  label: string;
  shortLabel: string;
  district: string;
  accent: string;
  actionHint: string;
  secondaryHint?: string;
  x: number;
  z: number;
  padX: number;
  padZ: number;
  w: number;
  d: number;
  h: number;
  bodyHex: string;
  trimHex: string;
  style?: 'glass' | 'brick' | 'commercial' | 'industrial';
}

export interface RpContractDef {
  id: string;
  title: string;
  category: 'HEIST' | 'RACE' | 'CARGO' | 'VIP';
  payout: number;
  xp: number;
  wantedOnStart: number;
  color: string;
  summary: string;
  steps: Array<{ label: string; x: number; z: number }>;
}

export const RP_WORLD_RADIUS = 380;
export const RP_ROAD_COORDS = [-180, -120, -60, 0, 60, 120, 180];
export const RP_HIGHWAY_COORD = 235;
export const RP_ROAD_WIDTH = 14;
const LANE_OFFSET = 3.5;

export const RP_LOCATIONS: RpLocationDef[] = [
  {
    id: 'maze_tower',
    label: 'MAZE TOWER',
    shortLabel: 'MAZE',
    district: 'Downtown',
    accent: '#38BDF8',
    actionHint: 'Collect VIP Bonus (+$400)',
    x: 30,
    z: -90,
    padX: 30,
    padZ: -70,
    w: 32,
    d: 30,
    h: 74,
    bodyHex: '#1e3a5f',
    trimHex: '#38bdf8',
    style: 'glass',
  },
  {
    id: 'bank',
    label: 'VOSK BANK',
    shortLabel: 'BANK',
    district: 'Downtown',
    accent: '#FACC15',
    actionHint: 'Crack Vault (+$2,800 · ★3)',
    x: 30,
    z: -30,
    padX: 30,
    padZ: -12,
    w: 30,
    d: 26,
    h: 40,
    bodyHex: '#334155',
    trimHex: '#facc15',
    style: 'glass',
  },
  {
    id: 'police',
    label: 'LSPD HQ',
    shortLabel: 'PD',
    district: 'Downtown',
    accent: '#3B82F6',
    actionHint: 'Join Police & Interceptor',
    x: -30,
    z: -30,
    padX: -30,
    padZ: -12,
    w: 30,
    d: 26,
    h: 22,
    bodyHex: '#dbeafe',
    trimHex: '#1d4ed8',
    style: 'commercial',
  },
  {
    id: 'hospital',
    label: 'EMS HOSPITAL',
    shortLabel: 'EMS',
    district: 'Downtown',
    accent: '#10B981',
    actionHint: 'Heal & Join Medic',
    x: 90,
    z: -30,
    padX: 90,
    padZ: -12,
    w: 32,
    d: 26,
    h: 28,
    bodyHex: '#f8fafc',
    trimHex: '#10b981',
    style: 'commercial',
  },
  {
    id: 'customs',
    label: 'LS CUSTOMS',
    shortLabel: 'MOD',
    district: 'Midtown',
    accent: '#A855F7',
    actionHint: 'Respray & Lose ★ ($300)',
    x: -90,
    z: 30,
    padX: -90,
    padZ: 48,
    w: 30,
    d: 22,
    h: 12,
    bodyHex: '#27272a',
    trimHex: '#a855f7',
    style: 'industrial',
  },
  {
    id: 'shop247',
    label: '24/7 MART',
    shortLabel: '24/7',
    district: 'Downtown',
    accent: '#22C55E',
    actionHint: 'Medkit & Armor ($150)',
    secondaryHint: 'Rob Register (+$750)',
    x: 30,
    z: 30,
    padX: 30,
    padZ: 48,
    w: 24,
    d: 18,
    h: 9,
    bodyHex: '#fef9c3',
    trimHex: '#16a34a',
    style: 'commercial',
  },
  {
    id: 'taxi',
    label: 'TAXI DEPOT',
    shortLabel: 'TAXI',
    district: 'Downtown',
    accent: '#F59E0B',
    actionHint: 'Start Taxi Fare (+$550)',
    x: -30,
    z: 30,
    padX: -30,
    padZ: 48,
    w: 26,
    d: 18,
    h: 10,
    bodyHex: '#facc15',
    trimHex: '#1e293b',
    style: 'commercial',
  },
  {
    id: 'dealership',
    label: 'VOSK MOTORS',
    shortLabel: 'CARS',
    district: 'Midtown',
    accent: '#F97316',
    actionHint: 'Spawn Sports / 4x4 Car',
    x: 90,
    z: 30,
    padX: 90,
    padZ: 48,
    w: 32,
    d: 24,
    h: 14,
    bodyHex: '#e2e8f0',
    trimHex: '#ea580c',
    style: 'glass',
  },
  {
    id: 'gas',
    label: 'GAS & GO',
    shortLabel: 'GAS',
    district: 'Midtown',
    accent: '#EF4444',
    actionHint: 'Refuel & Turbo ($40)',
    x: -90,
    z: -30,
    padX: -90,
    padZ: -12,
    w: 18,
    d: 12,
    h: 6.5,
    bodyHex: '#f1f5f9',
    trimHex: '#ef4444',
    style: 'commercial',
  },
  {
    id: 'apartment',
    label: 'GROVE HOUSE',
    shortLabel: 'HOME',
    district: 'Grove Park',
    accent: '#06B6D4',
    actionHint: 'Bank Cash & Clear Heat',
    x: -90,
    z: 90,
    padX: -90,
    padZ: 74,
    w: 22,
    d: 18,
    h: 10,
    bodyHex: '#fef3c7',
    trimHex: '#0284c7',
    style: 'brick',
  },
  {
    id: 'nightclub',
    label: 'PULSE CLUB',
    shortLabel: 'CLUB',
    district: 'West Vine',
    accent: '#EC4899',
    actionHint: 'Collect Club Cut (+$600)',
    x: -150,
    z: 30,
    padX: -150,
    padZ: 48,
    w: 30,
    d: 26,
    h: 18,
    bodyHex: '#312e81',
    trimHex: '#ec4899',
    style: 'brick',
  },
  {
    id: 'warehouse',
    label: 'EAST STASH',
    shortLabel: 'STASH',
    district: 'Eastside',
    accent: '#FB923C',
    actionHint: 'Start Cargo Hustle (+$900)',
    x: 150,
    z: 30,
    padX: 150,
    padZ: 48,
    w: 32,
    d: 26,
    h: 14,
    bodyHex: '#78716c',
    trimHex: '#ea580c',
    style: 'industrial',
  },
  {
    id: 'airport',
    label: 'LVIA AIRPORT',
    shortLabel: 'AIR',
    district: 'Airport',
    accent: '#0EA5E9',
    actionHint: 'Spawn Baja Trophy Truck',
    x: -292,
    z: -48,
    padX: -272,
    padZ: -20,
    w: 36,
    d: 26,
    h: 14,
    bodyHex: '#e2e8f0',
    trimHex: '#0284c7',
    style: 'industrial',
  },
  {
    id: 'docks',
    label: 'SANDY DOCKS',
    shortLabel: 'DOCK',
    district: 'Harbor',
    accent: '#F59E0B',
    actionHint: 'Grab Harbor Crate (+$850)',
    x: 292,
    z: 20,
    padX: 270,
    padZ: 20,
    w: 34,
    d: 28,
    h: 15,
    bodyHex: '#475569',
    trimHex: '#f59e0b',
    style: 'industrial',
  },
  {
    id: 'pier',
    label: 'DEL PERRO PIER',
    shortLabel: 'PIER',
    district: 'Vespucci',
    accent: '#2DD4BF',
    actionHint: 'Boardwalk Boost & Heal',
    x: 0,
    z: 262,
    padX: 0,
    padZ: 248,
    w: 18,
    d: 14,
    h: 7.5,
    bodyHex: '#fef3c7',
    trimHex: '#0d9488',
    style: 'commercial',
  },
  {
    id: 'observatory',
    label: 'OBSERVATORY',
    shortLabel: 'OBS',
    district: 'Voskwood',
    accent: '#C084FC',
    actionHint: 'Panorama Bonus (+$500)',
    x: 0,
    z: -286,
    padX: 0,
    padZ: -262,
    w: 36,
    d: 24,
    h: 18,
    bodyHex: '#f1f5f9',
    trimHex: '#8b5cf6',
    style: 'commercial',
  },
];

export const RP_CONTRACTS: RpContractDef[] = [
  {
    id: 'vault-heist',
    title: 'Union Vault Heist',
    category: 'HEIST',
    payout: 4500,
    xp: 450,
    wantedOnStart: 3,
    color: '#EF4444',
    summary: 'Hit Vosk Bank & smuggle the gold to Sandy Docks.',
    steps: [
      { label: 'Grab gold at Vosk Bank', x: 30, z: -12 },
      { label: 'Escape to Sandy Docks drop', x: 270, z: 20 },
    ],
  },
  {
    id: 'harbor-contraband',
    title: 'Harbor Contraband Run',
    category: 'CARGO',
    payout: 3200,
    xp: 320,
    wantedOnStart: 2,
    color: '#F59E0B',
    summary: 'Haul cargo from the Harbor Docks straight to LVIA Airport.',
    steps: [
      { label: 'Collect crate at Sandy Docks', x: 270, z: 20 },
      { label: 'Deliver to Airport Hangar', x: -272, z: -20 },
    ],
  },
  {
    id: 'ring-race',
    title: 'Freeway Midnight Loop',
    category: 'RACE',
    payout: 2800,
    xp: 300,
    wantedOnStart: 0,
    color: '#38BDF8',
    summary: 'Blast through 4 ring-highway checkpoints at top speed.',
    steps: [
      { label: 'North Ring Gate (1/4)', x: 0, z: -235 },
      { label: 'East Harbor Gate (2/4)', x: 235, z: 0 },
      { label: 'South Beach Gate (3/4)', x: 0, z: 235 },
      { label: 'West Airport Finish (4/4)', x: -235, z: 0 },
    ],
  },
  {
    id: 'runway-sprint',
    title: 'Airport Runway Sprint',
    category: 'RACE',
    payout: 2400,
    xp: 260,
    wantedOnStart: 0,
    color: '#2DD4BF',
    summary: 'Full-throttle sprint from the Jet Runway to Del Perro Pier.',
    steps: [
      { label: 'LVIA South Threshold (1/3)', x: -308, z: 120 },
      { label: 'Vespucci Boulevard (2/3)', x: -120, z: 235 },
      { label: 'Del Perro Pier Finish (3/3)', x: 0, z: 248 },
    ],
  },
  {
    id: 'maze-vip',
    title: 'Maze Tower VIP Drop',
    category: 'VIP',
    payout: 2200,
    xp: 240,
    wantedOnStart: 1,
    color: '#C084FC',
    summary: 'Pick up the encrypted case downtown & reach the Observatory.',
    steps: [
      { label: 'Pick up case at Maze Tower', x: 30, z: -70 },
      { label: 'Deliver to Observatory Crest', x: 0, z: -262 },
    ],
  },
  {
    id: 'beach-hustle',
    title: 'Boardwalk Courier Run',
    category: 'CARGO',
    payout: 1850,
    xp: 200,
    wantedOnStart: 0,
    color: '#EC4899',
    summary: 'Quick tour from Pulse Club through Grove Park to the Pier.',
    steps: [
      { label: 'Pickup at Pulse Club (1/3)', x: -150, z: 48 },
      { label: 'Grove Park Court (2/3)', x: 90, z: 90 },
      { label: 'Del Perro Pier (3/3)', x: 0, z: 248 },
    ],
  },
];

export interface RpMinimapBlip {
  x: number;
  z: number;
  color: string;
  kind: 'poi' | 'police' | 'car' | 'npc' | 'mission' | 'stash' | 'remote';
  label?: string;
}

export interface RpHudState {
  cash: number;
  bank: number;
  xp: number;
  level: number;
  rankTitle: string;
  xpToNext: number;
  health: number;
  armor: number;
  wantedStars: number;
  wantedCooldownRatio: number;
  role: RpRoleId;
  district: string;
  inVehicle: boolean;
  vehicleName: string | null;
  vehicleKind: 'civilian' | 'police' | 'taxi' | 'ems' | 'sports' | null;
  speedKmh: number;
  boostCharge: number;
  boosting: boolean;
  sirenOn: boolean;
  nearestPoi: RpLocationDef | null;
  nearestCarName: string | null;
  missionTitle: string | null;
  missionStepLabel: string | null;
  missionProgress: string | null;
  missionPayout: number;
  missionDistM: number;
  waypointLabel: string | null;
  waypointDistM: number;
  stashesFound: number;
  totalStashes: number;
  stuntsDone: number;
  totalStunts: number;
  missionsCompleted: number;
  streak: number;
  bustedTimer: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: RpMinimapBlip[];
  pedestrianCount: number;
  trafficCount: number;
  statusBanner: { id: number; text: string; color: string } | null;
}

interface RpVehicle {
  id: string;
  name: string;
  kind: 'civilian' | 'police' | 'taxi' | 'ems' | 'sports';
  style: CarStyleId;
  rig: CarRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  velY: number;
  steerAngle: number;
  wheelSpin: number;
  isAi: boolean;
  isParked: boolean;
  isHighway: boolean;
  highwayAngle: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  turnCooldown: number;
  redLight?: THREE.MeshBasicMaterial;
  blueLight?: THREE.MeshBasicMaterial;
  sirenOn: boolean;
  chasePlayer: boolean;
}

interface RpPedestrian {
  id: string;
  rig: CharacterRig;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  speed: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  turnCooldown: number;
  fleeTimer: number;
}

interface RpActiveMission {
  id: string;
  title: string;
  steps: Array<{ label: string; x: number; z: number }>;
  stepIdx: number;
  payout: number;
  xp: number;
  isRoleMission: boolean;
}

interface RpRampDef {
  x: number;
  z: number;
  yaw: number;
  halfW: number;
  length: number;
  height: number;
  cleared: boolean;
}

interface RpStash {
  x: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
}

export interface CityRpRuntime {
  group: THREE.Group;
  getHud: (
    selfPos: THREE.Vector3,
    selfYaw: number,
    remoteList: Array<{ uid: string; x: number; z: number }>
  ) => RpHudState;
  step: (
    dt: number,
    elapsed: number,
    keys: Set<string>,
    selfPos: THREE.Vector3,
    selfVelY: { v: number },
    selfYawRef: { v: number },
    camOrbitYawRef: { v: number },
    selfCarRef: { active: boolean },
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => {
    moving: boolean;
    sprinting: boolean;
    airborne: boolean;
    boosting: boolean;
    speedKmh: number;
    boostCharge: number;
    playerCarVisible: boolean;
  };
  toggleVehicle: (
    selfPos: THREE.Vector3,
    selfYawRef: { v: number },
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => void;
  interact: (
    selfPos: THREE.Vector3,
    selfYawRef: { v: number },
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void,
    altAction?: boolean
  ) => void;
  selectRole: (
    role: RpRoleId,
    selfPos: THREE.Vector3,
    selfYawRef: { v: number },
    onToast: (text: string, accent: string) => void
  ) => void;
  startContract: (
    contractId: string,
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => void;
  spawnVehicle: (
    kind: 'sports' | 'muscle' | 'pickup' | 'police' | 'taxi' | 'ems',
    selfPos: THREE.Vector3,
    selfYaw: number,
    onToast: (text: string, accent: string) => void
  ) => void;
  setWaypoint: (poiId: RpPoiId | null) => void;
  bribePolice: (
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => void;
  honk: (
    selfPos: THREE.Vector3,
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void
  ) => void;
  toggleSiren: (onToast: (text: string, accent: string) => void) => void;
  reset: (selfPos: THREE.Vector3, selfYawRef: { v: number }) => void;
  dispose: () => void;
}

const PED_OUTFITS: WorldOutfitId[] = ['scout', 'knight', 'mage', 'ranger', 'alchemist', 'bard'];
const TRAFFIC_PAINTS = ['#dc2626', '#2563eb', '#16a34a', '#ea580c', '#64748b', '#9333ea', '#0891b2', '#f8fafc', '#facc15', '#be123c'];
const RESPAWN_SPOT = { x: -30, z: -6 };
const RANK_TITLES = ['Street Rookie', 'Local Hustler', 'Night Driver', 'Crew Runner', 'Block Boss', 'City Kingpin', 'Los Vosk Legend'];

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getDistrictAt(x: number, z: number): string {
  if (x < -220) return 'LVIA Airport';
  if (x > 220) return 'Sandy Docks';
  if (z > 205) return 'Vespucci Beach';
  if (z < -220) return 'Voskwood Hills';
  if (x > 60 && z > 60) return 'Grove Park';
  if (x < -60 && z > 60) return 'Southside';
  if (x < -120) return 'West Vine';
  if (x > 120) return 'Eastside';
  return 'Downtown Vosk';
}

/* ==================== HIGH-RESOLUTION CARTOON-PBR TEXTURES ==================== */

function createHiResAsphaltTex(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rnd = seededRand(101);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tire-wear wheel tracks
  ctx.fillStyle = 'rgba(20,25,35,0.22)';
  ctx.fillRect(88, 0, 68, 512);
  ctx.fillRect(356, 0, 68, 512);
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(220, 0, 72, 512);

  // Crisp aggregate grit
  for (let i = 0; i < 6500; i += 1) {
    const shade = rnd();
    ctx.fillStyle = shade > 0.55 ? 'rgba(210,220,235,0.09)' : 'rgba(12,18,28,0.22)';
    const s = 1 + rnd() * 2.5;
    ctx.fillRect(rnd() * 512, rnd() * 512, s, s);
  }
  // Stylized road tar crack seams
  ctx.strokeStyle = 'rgba(15,20,28,0.42)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 5; k += 1) {
    ctx.beginPath();
    let cx = rnd() * 512;
    let cy = rnd() * 512;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s += 1) {
      cx += (rnd() - 0.5) * 48;
      cy += (rnd() - 0.5) * 48;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i += 1) {
    const v = Math.floor(90 + rnd() * 90);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function createHiResSidewalkTex(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rnd = seededRand(202);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d9d4c7';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile tint variation
  const tile = 64;
  for (let gx = 0; gx < 8; gx += 1) {
    for (let gy = 0; gy < 8; gy += 1) {
      const tint = (rnd() - 0.5) * 16;
      ctx.fillStyle = `rgb(${217 + tint}, ${212 + tint}, ${199 + tint})`;
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
      // Warm sunlit highlight corner
      ctx.fillStyle = 'rgba(255,252,240,0.22)';
      ctx.fillRect(gx * tile + 3, gy * tile + 3, tile - 8, 5);
    }
  }
  ctx.strokeStyle = '#8b8e93';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += tile) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  // Grit speckles
  for (let i = 0; i < 2200; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(60,65,75,0.11)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 2, 2);
  }

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#cfcfcf';
  bctx.fillRect(0, 0, 256, 256);
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) {
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i, 256); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, i); bctx.lineTo(256, i); bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(14, 14);
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function createHiResGrassTex(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const rnd = seededRand(303);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5f993e';
  ctx.fillRect(0, 0, 512, 512);

  // Soft painterly turf patches
  for (let i = 0; i < 320; i += 1) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(132, 198, 72, 0.34)' : i % 3 === 1 ? 'rgba(56, 108, 38, 0.28)' : 'rgba(163, 212, 92, 0.18)';
    ctx.beginPath();
    ctx.ellipse(rnd() * 512, rnd() * 512, 16 + rnd() * 28, 10 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp cartoon grass blade tufts
  for (let i = 0; i < 1600; i += 1) {
    const gx = rnd() * 512;
    const gy = rnd() * 512;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(166, 224, 96, 0.55)' : 'rgba(42, 82, 28, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + (rnd() - 0.5) * 6, gy - 6 - rnd() * 6);
    ctx.stroke();
  }

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d')!;
  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i += 1) {
    const v = Math.floor(80 + rnd() * 110);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rnd() * 256, rnd() * 256, 3, 5);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(36, 36);
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function createSandTex(maxAniso: number): THREE.CanvasTexture {
  const rnd = seededRand(404);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2cf84';
  ctx.fillRect(0, 0, 512, 512);
  // Stylized wind-rippled golden dunes
  for (let y = 0; y < 512; y += 28) {
    ctx.strokeStyle = y % 56 === 0 ? 'rgba(255,244,206,0.45)' : 'rgba(196,154,78,0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 24) {
      const wy = y + Math.sin((x / 512) * Math.PI * 4 + y * 0.1) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 2500; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(161,120,52,0.18)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 2.5, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = maxAniso;
  return tex;
}

function createOceanWaveTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1498c4';
  ctx.fillRect(0, 0, 512, 512);
  // Bold cartoon turquoise caustic arcs
  for (let y = 0; y < 512; y += 36) {
    ctx.strokeStyle = y % 72 === 0 ? 'rgba(165, 243, 252, 0.45)' : 'rgba(14, 116, 144, 0.4)';
    ctx.lineWidth = y % 72 === 0 ? 5 : 9;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 24) {
      const wy = y + Math.sin((x / 512) * Math.PI * 4 + y * 0.2) * 8;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 7);
  tex.anisotropy = maxAniso;
  return tex;
}

function createRunwayTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d3540';
  ctx.fillRect(0, 0, 512, 1024);
  // Edge stripes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(28, 0, 14, 1024);
  ctx.fillRect(470, 0, 14, 1024);
  // Center dashes
  for (let y = 40; y < 980; y += 92) {
    ctx.fillRect(246, y, 20, 52);
  }
  // Piano-key threshold markings at both ends
  for (let x = 70; x < 440; x += 48) {
    ctx.fillRect(x, 24, 28, 92);
    ctx.fillRect(x, 908, 28, 92);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('27R', 256, 205);
  ctx.fillText('09L', 256, 865);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContainerTex(colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 8; x < 256; x += 14) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 0, 5, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 5, 0, 3, 128);
  }
  ctx.strokeStyle = '#141923';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('VOSK', 24, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHiResFacadeTex(
  baseHex: string,
  trimHex: string,
  rows: number,
  cols: number,
  style: 'glass' | 'brick' | 'commercial' | 'industrial' = 'commercial',
  maxAniso = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 1024);

  if (style === 'brick') {
    for (let y = 0; y < 1024; y += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.11)';
      ctx.fillRect(0, y, 512, 3);
      const off = (y / 24) % 2 === 0 ? 0 : 24;
      for (let x = off; x < 512; x += 48) {
        ctx.fillRect(x, y, 3, 24);
      }
    }
  } else if (style === 'glass') {
    const sheen = ctx.createLinearGradient(0, 0, 512, 1024);
    sheen.addColorStop(0, 'rgba(186,230,253,0.16)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(1, 'rgba(14,165,233,0.2)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 512, 1024);
  } else if (style === 'industrial') {
    for (let x = 0; x < 512; x += 18) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 4, 1024);
    }
  }

  // Crisp comic outline frame
  ctx.strokeStyle = '#141923';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 1010);

  // Architectural roof cornice band
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 512, 42);
  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 42, 512, 7);

  // Ground-floor storefront with striped awning!
  const storeTop = 870;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(14, storeTop, 484, 140);
  // Glowing shop windows
  const shopGrad = ctx.createLinearGradient(0, storeTop, 0, 1010);
  shopGrad.addColorStop(0, '#fef08a');
  shopGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = shopGrad;
  ctx.fillRect(36, storeTop + 42, 190, 88);
  ctx.fillRect(286, storeTop + 42, 190, 88);
  // Striped cartoon awning
  for (let ax = 12; ax < 500; ax += 32) {
    ctx.fillStyle = ((ax - 12) / 32) % 2 === 0 ? trimHex : '#f8fafc';
    ctx.fillRect(ax, storeTop - 6, 32, 34);
  }
  ctx.strokeStyle = '#141923';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, storeTop - 6, 488, 34);

  // Upper floor windows with mullions, diagonal comic reflection & sills
  const usableH = storeTop - 72;
  const cw = 468 / Math.max(2, cols);
  const ch = usableH / Math.max(2, rows);
  for (let r = 0; r < rows; r += 1) {
    for (let col = 0; col < cols; col += 1) {
      const wx = 22 + col * cw + 8;
      const wy = 58 + r * ch + 10;
      const ww = Math.max(16, cw - 16);
      const wh = Math.max(18, ch - 20);
      // Ink border
      ctx.fillStyle = '#141923';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      const lit = Math.sin(r * 6.3 + col * 3.9 + baseHex.charCodeAt(1)) > 0.42;
      const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (lit) {
        grad.addColorStop(0, '#fef9c3');
        grad.addColorStop(1, '#f59e0b');
      } else if (style === 'glass') {
        grad.addColorStop(0, '#bae6fd');
        grad.addColorStop(1, '#0369a1');
      } else {
        grad.addColorStop(0, '#7dd3fc');
        grad.addColorStop(1, '#1e3a5f');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, wy, ww, wh);
      // Comic diagonal shine
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.45, wy);
      ctx.lineTo(wx, wy + wh * 0.65);
      ctx.closePath();
      ctx.fill();
      // Window cross mullions
      ctx.fillStyle = 'rgba(20,25,35,0.55)';
      ctx.fillRect(wx + ww * 0.48, wy, 3, wh);
      ctx.fillRect(wx, wy + wh * 0.55, ww, 3);
      // Concrete sill ledge
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(wx - 5, wy + wh + 2, ww + 10, 6);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSignBannerTex(text: string, bgHex: string, fgHex = '#ffffff', sub?: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  // Subtle halftone diagonal accent
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(140, 0); ctx.lineTo(60, 160); ctx.lineTo(0, 160);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#141923';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 146);
  ctx.font = '900 56px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#141923';
  const ty = sub ? 66 : 82;
  ctx.strokeText(text, 256, ty);
  ctx.fillStyle = fgHex;
  ctx.fillText(text, 256, ty);
  if (sub) {
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(sub, 256, 122);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(sub, 256, 122);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addInkOutline(mesh: THREE.Mesh, color = '#141923'): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, 32);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 })
  );
  mesh.add(line);
}

function buildPalmTree(x: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#9c6b43', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#39a148', roughness: 0.72 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 8.6, 7), trunkMat);
  trunk.position.y = 4.3;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.8, 5), leafMat);
    frond.position.set(Math.cos(a) * 1.65 - 0.32, 8.4, Math.sin(a) * 1.65);
    frond.rotation.z = Math.PI / 2.22;
    frond.rotation.y = -a;
    frond.scale.set(0.32, 1, 1);
    g.add(frond);
  }
  return g;
}

function buildCityTree(x: number, z: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.42, 4.4, 7),
    new THREE.MeshStandardMaterial({ color: '#7c5332', roughness: 0.9 })
  );
  trunk.position.y = 2.2;
  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.3, 0),
    new THREE.MeshStandardMaterial({ color: '#469e3d', roughness: 0.8, flatShading: true })
  );
  crown.position.y = 5.2;
  addInkOutline(crown, '#1d3a1a');
  g.add(trunk, crown);
  return g;
}

function buildLightBar(kind: 'police' | 'ems' | 'taxi'): {
  group: THREE.Group;
  redMat?: THREE.MeshBasicMaterial;
  blueMat?: THREE.MeshBasicMaterial;
} {
  const g = new THREE.Group();
  if (kind === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.24, 0.34),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    sign.position.set(0, 1.56, 0.05);
    g.add(sign);
    return { group: g };
  }
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.14, 0.3),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4 })
  );
  base.position.set(0, 1.54, 0.04);
  const redMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const blueMat = new THREE.MeshBasicMaterial({ color: kind === 'police' ? '#3b82f6' : '#f8fafc' });
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.24), redMat);
  left.position.set(-0.28, 1.58, 0.04);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.24), blueMat);
  right.position.set(0.28, 1.58, 0.04);
  g.add(base, left, right);
  return { group: g, redMat, blueMat };
}

function buildVoskwoodSign(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 20, -328);
  const letters = 'VOSKWOOD';
  const legMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });
  const spacing = 14.5;
  letters.split('').forEach((ch, idx) => {
    const lx = (idx - (letters.length - 1) / 2) * spacing;
    const holder = new THREE.Group();
    holder.position.set(lx, Math.sin(idx * 0.55) * 2.1, 0);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 15.8, 1.8),
      new THREE.MeshBasicMaterial({ map: createSignBannerTex(ch, '#f8fafc', '#1e293b') })
    );
    panel.position.y = 8.5;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 16, 1.1), legMat);
    leg.position.y = 0;
    holder.add(panel, leg);
    g.add(holder);
  });
  return g;
}

function buildFerrisWheel(x: number, z: number): { group: THREE.Group; wheel: THREE.Group } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
  const legGeo = new THREE.CylinderGeometry(0.35, 0.5, 22, 6);
  const l1 = new THREE.Mesh(legGeo, frameMat);
  l1.position.set(-4.5, 10, 0); l1.rotation.z = -0.22;
  const l2 = new THREE.Mesh(legGeo, frameMat);
  l2.position.set(4.5, 10, 0); l2.rotation.z = 0.22;
  g.add(l1, l2);

  const wheel = new THREE.Group();
  wheel.position.set(0, 20, 0);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(13.5, 0.55, 8, 28),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.35 })
  );
  wheel.add(rim);
  const rim2 = new THREE.Mesh(
    new THREE.TorusGeometry(10.5, 0.25, 6, 24),
    new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#db2777', emissiveIntensity: 0.3 })
  );
  wheel.add(rim2);
  const podColors = ['#ef4444', '#facc15', '#4ade80', '#38bdf8', '#ec4899', '#fb923c'];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 13.5, 4),
      frameMat
    );
    spoke.position.set(Math.cos(a) * 6.75, Math.sin(a) * 6.75, 0);
    spoke.rotation.z = a - Math.PI / 2;
    wheel.add(spoke);
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.0, 2.2),
      new THREE.MeshStandardMaterial({ color: podColors[i % podColors.length], roughness: 0.4 })
    );
    pod.position.set(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0);
    addInkOutline(pod);
    wheel.add(pod);
  }
  g.add(wheel);
  return { group: g, wheel };
}

function buildJetliner(x: number, z: number, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 2.8, z);
  g.rotation.y = yaw;
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.15 });
  const blueMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 28, 12), whiteMat);
  body.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.5, 12), whiteMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 16.6;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.2, 6.4), blueMat);
  tail.position.set(0, 4.2, -11.5);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 5.8), blueMat);
  wing.position.set(0, -0.3, 1.5);
  const e1 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 4.2, 8), new THREE.MeshStandardMaterial({ color: '#334155' }));
  e1.rotation.x = Math.PI / 2; e1.position.set(-7.5, -1.2, 2.5);
  const e2 = e1.clone(); e2.position.x = 7.5;
  addInkOutline(wing);
  addInkOutline(tail);
  g.add(body, nose, tail, wing, e1, e2);
  return g;
}

function buildCargoCrane(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.55 });
  const legGeo = new THREE.BoxGeometry(1.6, 28, 1.6);
  [[-6, -4], [6, -4], [-6, 4], [6, 4]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, yellowMat);
    leg.position.set(lx, 14, lz);
    addInkOutline(leg);
    g.add(leg);
  });
  const boom = new THREE.Mesh(new THREE.BoxGeometry(44, 2.2, 3.2), yellowMat);
  boom.position.set(8, 28, 0);
  addInkOutline(boom);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.5, 4.2), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
  cab.position.set(10, 24.5, 0);
  g.add(boom, cab);
  return g;
}

function buildCashStashMesh(): THREE.Group {
  const g = new THREE.Group();
  const caseMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.1, 0.45),
    new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.65 })
  );
  caseMesh.position.y = 1.4;
  addInkOutline(caseMesh);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.45, 20),
    new THREE.MeshBasicMaterial({ color: '#4ade80', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(caseMesh, ring);
  return g;
}

export function createCityRpRuntime(
  shadowTex: THREE.CanvasTexture,
  selfOutfitId: WorldOutfitId,
  maxAniso: number
): CityRpRuntime {
  const group = new THREE.Group();
  const grass = createHiResGrassTex(maxAniso);
  const asphalt = createHiResAsphaltTex(maxAniso);
  const sidewalk = createHiResSidewalkTex(maxAniso);
  const sandTex = createSandTex(maxAniso);
  const oceanTex = createOceanWaveTex(maxAniso);
  const runwayTex = createRunwayTex(maxAniso);

  // MASSIVE 1100×1100 world terrain + 420×420 downtown concrete slab
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(1180, 1180),
    new THREE.MeshStandardMaterial({
      map: grass.map,
      bumpMap: grass.bump,
      bumpScale: 0.22,
      roughness: 0.92,
    })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.05;
  terrain.receiveShadow = true;
  group.add(terrain);

  const cityPad = new THREE.Mesh(
    new THREE.BoxGeometry(430, 0.16, 430),
    new THREE.MeshStandardMaterial({
      map: sidewalk.map,
      bumpMap: sidewalk.bump,
      bumpScale: 0.14,
      roughness: 0.86,
    })
  );
  cityPad.position.set(0, -0.04, 0);
  cityPad.receiveShadow = true;
  group.add(cityPad);

  // Outer 4-Lane Ring Highway Boulevard (±235)
  const highwayMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    bumpMap: asphalt.bump,
    bumpScale: 0.12,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: '#f1f5f9' });
  const hwySpan = RP_HIGHWAY_COORD * 2 + 18;
  [-RP_HIGHWAY_COORD, RP_HIGHWAY_COORD].forEach((c) => {
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(hwySpan, 18), highwayMat);
    ew.rotation.x = -Math.PI / 2; ew.position.set(0, 0.052, c); ew.receiveShadow = true;
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(18, hwySpan), highwayMat);
    ns.rotation.x = -Math.PI / 2; ns.position.set(c, 0.052, 0); ns.receiveShadow = true;
    const ewLine = new THREE.Mesh(new THREE.PlaneGeometry(hwySpan - 8, 0.5), yellowLineMat);
    ewLine.rotation.x = -Math.PI / 2; ewLine.position.set(0, 0.072, c);
    const nsLine = new THREE.Mesh(new THREE.PlaneGeometry(0.5, hwySpan - 8), yellowLineMat);
    nsLine.rotation.x = -Math.PI / 2; nsLine.position.set(c, 0.072, 0);
    group.add(ew, ns, ewLine, nsLine);
  });

  // 7×7 Grand City Street Grid + Double Centerlines + Crosswalks
  RP_ROAD_COORDS.forEach((coord) => {
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(RP_ROAD_WIDTH, 470), highwayMat);
    ns.rotation.x = -Math.PI / 2; ns.position.set(coord, 0.058, 0); ns.receiveShadow = true;
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(470, RP_ROAD_WIDTH), highwayMat);
    ew.rotation.x = -Math.PI / 2; ew.position.set(0, 0.06, coord); ew.receiveShadow = true;
    const nsLine = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 466), yellowLineMat);
    nsLine.rotation.x = -Math.PI / 2; nsLine.position.set(coord, 0.076, 0);
    const ewLine = new THREE.Mesh(new THREE.PlaneGeometry(466, 0.45), yellowLineMat);
    ewLine.rotation.x = -Math.PI / 2; ewLine.position.set(0, 0.076, coord);
    group.add(ns, ew, nsLine, ewLine);
  });

  RP_ROAD_COORDS.forEach((rx) => {
    RP_ROAD_COORDS.forEach((rz) => {
      for (let s = -4.5; s <= 4.5; s += 2.2) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.3), whiteLineMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(rx + s, 0.078, rz + RP_ROAD_WIDTH / 2 + 1.4);
        group.add(stripe);
      }
    });
  });

  // Traffic lights cycling red/yellow/green along central intersections!
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.6 });
  const trafficLightMats: Array<{ r: THREE.MeshBasicMaterial; g: THREE.MeshBasicMaterial; phase: number }> = [];
  [-120, 0, 120].forEach((rx, idx) => {
    [-120, 0, 120].forEach((rz, jdx) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.6, 6), poleMat);
      p.position.set(rx + RP_ROAD_WIDTH / 2 + 1.6, 3.8, rz + RP_ROAD_WIDTH / 2 + 1.6);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), poleMat);
      box.position.set(rx + RP_ROAD_WIDTH / 2 + 1.6, 7.2, rz + RP_ROAD_WIDTH / 2 + 1.6);
      const rMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      const gMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
      const rl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.98), rMat);
      rl.position.set(rx + RP_ROAD_WIDTH / 2 + 1.6, 7.75, rz + RP_ROAD_WIDTH / 2 + 1.6);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.98), gMat);
      gl.position.set(rx + RP_ROAD_WIDTH / 2 + 1.6, 6.7, rz + RP_ROAD_WIDTH / 2 + 1.6);
      trafficLightMats.push({ r: rMat, g: gMat, phase: (idx + jdx) * 1.9 });
      group.add(p, box, rl, gl);
    });
  });

  // ---- DISTRICT 1: VESPUCCI BEACH, ANIMATED OCEAN & DEL PERRO PIER ----
  const beach = new THREE.Mesh(
    new THREE.BoxGeometry(1020, 0.24, 68),
    new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94 })
  );
  beach.position.set(0, -0.02, 276);
  beach.receiveShadow = true;
  group.add(beach);

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 340),
    new THREE.MeshPhysicalMaterial({
      map: oceanTex,
      color: '#22b8dc',
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.06, 465);
  group.add(ocean);

  // Eastern Harbor Bay Ocean
  const eastBay = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 560),
    new THREE.MeshPhysicalMaterial({ map: oceanTex, color: '#1eaad0', roughness: 0.16, clearcoat: 0.85 })
  );
  eastBay.rotation.x = -Math.PI / 2;
  eastBay.position.set(445, -0.06, 40);
  group.add(eastBay);

  // Del Perro Timber Pier + Spinning Ferris Wheel!
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.8, 124),
    new THREE.MeshStandardMaterial({ color: '#9a6840', roughness: 0.88 })
  );
  pier.position.set(0, 0.55, 318);
  addInkOutline(pier);
  group.add(pier);
  const ferris = buildFerrisWheel(0, 342);
  group.add(ferris.group);

  // Lifeguard towers & colorful umbrellas along Vespucci Beach
  [-155, -80, 80, 155].forEach((ux, i) => {
    const tower = new THREE.Group();
    tower.position.set(ux, 0, 278);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 3.4), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
    legs.position.y = 1.8;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 3.8), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#0284c7' : '#ef4444' }));
    cabin.position.y = 4.6;
    addInkOutline(cabin);
    tower.add(legs, cabin);
    group.add(tower);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 6), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
    pole.position.set(ux + 14, 1.7, 290);
    const top = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.1, 8), new THREE.MeshStandardMaterial({ color: ['#ef4444', '#facc15', '#ec4899', '#10b981'][i] }));
    top.position.set(ux + 14, 3.5, 290);
    group.add(pole, top);
  });

  // ---- DISTRICT 2: NORTHERN VOSKWOOD HILLS & OBSERVATORY ----
  const hillMat = new THREE.MeshStandardMaterial({ color: '#4d823b', roughness: 0.94, flatShading: true });
  [-260, -160, -70, 0, 70, 160, 260].forEach((hx, i) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(78 + (i % 2) * 20, 46 + (i % 3) * 14, 9), hillMat);
    hill.position.set(hx, 18, -338 - (i % 2) * 18);
    hill.scale.set(1.45, 0.82, 0.92);
    group.add(hill);
  });
  group.add(buildVoskwoodSign());
  // White Observatory Dome behind sign base
  const obsDome = new THREE.Mesh(
    new THREE.SphereGeometry(12, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.15 })
  );
  obsDome.position.set(0, 18, -286);
  group.add(obsDome);

  // ---- DISTRICT 3: WESTERN LVIA AIRPORT (RUNWAY, CONTROL TOWER, JETLINER) ----
  const tarmac = new THREE.Mesh(
    new THREE.BoxGeometry(118, 0.14, 320),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 })
  );
  tarmac.position.set(-306, -0.02, 0);
  group.add(tarmac);
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 290),
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.84 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-322, 0.09, 0);
  group.add(runway);
  // Airport Control Tower + Rotating Beacon
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(10, 32, 10), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 }));
  towerBase.position.set(-282, 16, 48);
  addInkOutline(towerBase);
  const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 6.2, 6.5, 8), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.2, metalness: 0.4 }));
  towerCab.position.set(-282, 35, 48);
  const airportBeacon = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 5.2), new THREE.MeshBasicMaterial({ color: '#facc15' }));
  airportBeacon.position.set(-282, 39.5, 48);
  group.add(towerBase, towerCab, airportBeacon);
  group.add(buildJetliner(-304, 62, 0.18));

  // ---- DISTRICT 4: EASTERN SANDY DOCKS (CRANES, CONTAINERS, CARGO SHIP) ----
  const dockApron = new THREE.Mesh(
    new THREE.BoxGeometry(118, 0.18, 280),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 })
  );
  dockApron.position.set(306, -0.02, 20);
  group.add(dockApron);
  group.add(buildCargoCrane(322, -32));
  group.add(buildCargoCrane(322, 68));
  const contColors = ['#dc2626', '#2563eb', '#eab308', '#16a34a', '#ea580c'];
  for (let i = 0; i < 16; i += 1) {
    const cx = 278 + (i % 2) * 16;
    const cz = -78 + Math.floor(i / 2) * 20;
    const stackH = i % 3 === 0 ? 2 : 1;
    for (let h = 0; h < stackH; h += 1) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 5.0, 5.2),
        new THREE.MeshStandardMaterial({ map: createContainerTex(contColors[(i + h) % contColors.length]), roughness: 0.65 })
      );
      box.position.set(cx, 2.5 + h * 5.0, cz);
      addInkOutline(box);
      group.add(box);
    }
  }
  // Cargo ship floating beside docks!
  const shipHull = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 108), new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.7 }));
  shipHull.position.set(378, 3.2, 24);
  addInkOutline(shipHull);
  const shipBridge = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 18), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 }));
  shipBridge.position.set(378, 15.5, -20);
  group.add(shipHull, shipBridge);

  // ---- GRAND BILLBOARDS & PARODY GTA ADS ----
  const billboards: Array<[number, number, number, string, string, string]> = [
    [0, -155, 0, 'SPRUNK!', '#16a34a', 'TASTE THE TURBO'],
    [-150, -68, Math.PI / 2, 'VOSK COLA', '#dc2626', 'LOS VOSK CLASSIC'],
    [150, -68, -Math.PI / 2, 'LSPD HIRING', '#1d4ed8', 'SERVE & CHASE'],
    [0, 155, Math.PI, 'VOSK MOTORS', '#ea580c', 'NO CREDIT NEEDED'],
  ];
  billboards.forEach(([bx, bz, ry, title, col, sub]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = ry;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 16, 8), poleMat);
    post.position.y = 8;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(22, 8.2, 1.0),
      new THREE.MeshBasicMaterial({ map: createSignBannerTex(title, col, '#ffffff', sub) })
    );
    board.position.y = 18;
    addInkOutline(board);
    bg.add(post, board);
    group.add(bg);
  });

  // Trees & Palms across boulevards, beach & park
  for (let i = -210; i <= 210; i += 35) {
    group.add(buildPalmTree(i, 250, 1.0 + (Math.abs(i) % 3) * 0.14));
    group.add(buildPalmTree(i + 12, -212, 0.96));
  }
  for (let i = -150; i <= 150; i += 60) {
    if (i === 0) continue;
    group.add(buildCityTree(i + 18, 150, 1.1));
    group.add(buildCityTree(i - 18, -150, 1.05));
  }

  // ---- SOLID COLLIDERS + ALL 16 INTERACTIVE POI BUILDINGS ----
  const colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  const poiRingMats = new Map<string, THREE.MeshBasicMaterial>();
  RP_LOCATIONS.forEach((loc) => {
    const tex = createHiResFacadeTex(
      loc.bodyHex,
      loc.trimHex,
      Math.max(2, Math.floor(loc.h / 4.8)),
      Math.max(3, Math.floor(loc.w / 5.2)),
      loc.style ?? 'commercial',
      maxAniso
    );
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(loc.w, loc.h, loc.d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58, metalness: loc.style === 'glass' ? 0.35 : 0.08 })
    );
    body.position.set(loc.x, loc.h / 2, loc.z);
    body.castShadow = true;
    body.receiveShadow = true;
    addInkOutline(body);
    group.add(body);

    const roofTrim = new THREE.Mesh(
      new THREE.BoxGeometry(loc.w + 1.4, 1.1, loc.d + 1.4),
      new THREE.MeshStandardMaterial({ color: loc.trimHex, roughness: 0.44 })
    );
    roofTrim.position.set(loc.x, loc.h + 0.55, loc.z);
    addInkOutline(roofTrim);
    group.add(roofTrim);

    // Rooftop HVAC units for architectural realism
    if (loc.h >= 12) {
      const hvac = new THREE.Mesh(
        new THREE.BoxGeometry(loc.w * 0.28, 2.2, loc.d * 0.28),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.72 })
      );
      hvac.position.set(loc.x - loc.w * 0.2, loc.h + 2.2, loc.z);
      addInkOutline(hvac);
      group.add(hvac);
    }

    // Iconic Maze Tower Helipad!
    if (loc.id === 'maze_tower') {
      const heli = new THREE.Mesh(
        new THREE.CylinderGeometry(9.5, 9.5, 0.6, 24),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
      );
      heli.position.set(loc.x, loc.h + 1.4, loc.z);
      group.add(heli);
    }

    // Rooftop Billboard Sign
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(loc.w - 2, 22), 4.8, 0.9),
      new THREE.MeshBasicMaterial({ map: createSignBannerTex(loc.label, loc.trimHex, '#ffffff') })
    );
    sign.position.set(loc.x, loc.h + 3.6, loc.z + loc.d / 2 - 0.8);
    group.add(sign);

    // High-visibility interaction pad
    const padMat = new THREE.MeshBasicMaterial({
      color: loc.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.84,
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.65, 28), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(loc.padX, 0.13, loc.padZ);
    group.add(pad);
    poiRingMats.set(loc.id, padMat);

    colliders.push({
      minX: loc.x - loc.w / 2 - 0.9,
      maxX: loc.x + loc.w / 2 + 0.9,
      minZ: loc.z - loc.d / 2 - 0.9,
      maxZ: loc.z + loc.d / 2 + 0.9,
    });
  });

  // Downtown Central Fountain Plaza at (0, 0) -> offset to (-30, -90)
  const fountain = new THREE.Group();
  fountain.position.set(-30, 0, -90);
  const fBasin = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 1.4, 24), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 }));
  fBasin.position.y = 0.7;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.2, 24), new THREE.MeshPhysicalMaterial({ color: '#38bdf8', roughness: 0.08, clearcoat: 1 }));
  fWater.position.y = 1.35;
  const fSpire = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 5.2, 12), new THREE.MeshStandardMaterial({ color: '#cbd5e1' }));
  fSpire.position.y = 3.2;
  fountain.add(fBasin, fWater, fSpire);
  group.add(fountain);

  // Grove Park Basketball Court at (90, 90)
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 18),
    new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.85 })
  );
  court.rotation.x = -Math.PI / 2;
  court.position.set(90, 0.09, 90);
  const courtLine = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.95, 24),
    new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
  );
  courtLine.rotation.x = -Math.PI / 2;
  courtLine.position.set(90, 0.1, 90);
  group.add(court, courtLine);

  // Rich Hi-Res Skyline & Suburban Blocks filling the 7×7 city!
  const fillerSpecs: Array<[number, number, string, string, number, number, number, 'glass' | 'brick' | 'commercial' | 'industrial']> = [
    [-90, -90, '#475569', '#38bdf8', 32, 28, 42, 'glass'],
    [90, -90, '#334155', '#10b981', 32, 26, 48, 'glass'],
    [-150, -90, '#9a3412', '#facc15', 30, 26, 26, 'brick'],
    [150, -90, '#3f3f46', '#ec4899', 30, 28, 36, 'glass'],
    [-150, -30, '#cbd5e1', '#f97316', 28, 24, 18, 'commercial'],
    [150, -30, '#64748b', '#06b6d4', 32, 26, 24, 'industrial'],
    [-30, 90, '#e2e8f0', '#f97316', 26, 22, 14, 'brick'],
    [30, 90, '#fde68a', '#ec4899', 26, 22, 18, 'commercial'],
    [-150, 90, '#a8a29e', '#38bdf8', 28, 22, 16, 'brick'],
    [150, 90, '#fca5a5', '#f59e0b', 28, 22, 14, 'brick'],
    [-90, -150, '#1e293b', '#38bdf8', 32, 26, 56, 'glass'],
    [-30, -150, '#334155', '#f472b6', 30, 24, 62, 'glass'],
    [30, -150, '#475569', '#facc15', 30, 24, 52, 'glass'],
    [90, -150, '#1f2937', '#22c55e', 32, 26, 44, 'glass'],
    [-150, -150, '#78350f', '#fb923c', 26, 24, 22, 'brick'],
    [150, -150, '#374151', '#0ea5e9', 28, 24, 30, 'industrial'],
    [-90, 150, '#fef3c7', '#22c55e', 24, 20, 11, 'brick'],
    [-30, 150, '#fed7aa', '#0284c7', 26, 22, 13, 'commercial'],
    [30, 150, '#bfdbfe', '#f43f5e', 26, 22, 15, 'commercial'],
    [90, 150, '#d9f99d', '#0d9488', 26, 22, 12, 'brick'],
    [-150, 150, '#fecdd3', '#eab308', 26, 22, 14, 'commercial'],
    [150, 150, '#cbd5e1', '#7c3aed', 28, 22, 18, 'industrial'],
  ];
  fillerSpecs.forEach(([bx, bz, baseHex, trimHex, w, d, h, st]) => {
    const tex = createHiResFacadeTex(baseHex, trimHex, Math.max(2, Math.floor(h / 4.8)), 4, st, maxAniso);
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: st === 'glass' ? 0.35 : 0.68, metalness: st === 'glass' ? 0.42 : 0.06 })
    );
    b.position.set(bx, h / 2, bz);
    b.castShadow = true;
    b.receiveShadow = true;
    addInkOutline(b);
    group.add(b);
    colliders.push({ minX: bx - w / 2 - 0.9, maxX: bx + w / 2 + 0.9, minZ: bz - d / 2 - 0.9, maxZ: bz + d / 2 + 0.9 });
  });

  // ---- 8 MEGA STUNT RAMPS ACROSS THE CITY! ----
  const stuntRamps: RpRampDef[] = [
    { x: -322, z: -40, yaw: 0, halfW: 6, length: 14, height: 4.8, cleared: false },
    { x: -322, z: 40, yaw: Math.PI, halfW: 6, length: 14, height: 4.8, cleared: false },
    { x: 0, z: 235, yaw: Math.PI / 2, halfW: 5, length: 12, height: 4.2, cleared: false },
    { x: 235, z: -60, yaw: 0, halfW: 5, length: 12, height: 4.0, cleared: false },
    { x: -235, z: 120, yaw: 0, halfW: 5, length: 12, height: 4.2, cleared: false },
    { x: 120, z: 235, yaw: -Math.PI / 2, halfW: 5, length: 12, height: 4.2, cleared: false },
    { x: 0, z: -180, yaw: Math.PI / 2, halfW: 5, length: 12, height: 4.0, cleared: false },
    { x: 270, z: 92, yaw: 0, halfW: 5, length: 12, height: 4.2, cleared: false },
  ];
  const rampMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.55 });
  stuntRamps.forEach((rm) => {
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(rm.halfW * 2, 0.7, rm.length), rampMat);
    const slope = Math.atan2(rm.height, rm.length);
    wedge.position.set(rm.x, rm.height / 2, rm.z);
    wedge.rotation.order = 'YXZ';
    wedge.rotation.y = rm.yaw;
    wedge.rotation.x = -slope;
    addInkOutline(wedge);
    group.add(wedge);
  });

  // ---- 18 HIDDEN CASH STASH BRIEFCASE COLLECTIBLES! ----
  const stashCoords: Array<[number, number]> = [
    [-12, -45], [52, -110], [-65, -135], [120, -108], [175, -15], [-175, -45],
    [-110, 118], [45, 118], [108, 92], [175, 118], [0, 315], [-115, 275],
    [130, 275], [-290, -110], [-302, 108], [268, -68], [268, 112], [0, -252],
  ];
  const stashes: RpStash[] = stashCoords.map(([sx, sz]) => {
    const mesh = buildCashStashMesh();
    mesh.position.set(sx, 0, sz);
    group.add(mesh);
    return { x: sx, z: sz, collected: false, mesh };
  });

  // ---- MISSION / WAYPOINT GOLDEN BEACON + 3D GPS CHEVRON ARROW ----
  const beaconMesh = new THREE.Mesh(
    new THREE.RingGeometry(4.0, 5.2, 32),
    new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  beaconMesh.rotation.x = -Math.PI / 2;
  beaconMesh.visible = false;
  group.add(beaconMesh);
  const beaconCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 36, 12),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.36 })
  );
  beaconCol.visible = false;
  group.add(beaconCol);

  const gpsArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1.8, 4),
    new THREE.MeshBasicMaterial({ color: '#facc15' })
  );
  gpsArrow.rotation.x = Math.PI / 2;
  gpsArrow.visible = false;
  group.add(gpsArrow);

  // ---- 24 ALIVE VEHICLES (Traffic + Police + Taxi + EMS + Highway + Parked) ----
  const vehicles: RpVehicle[] = [];
  let vehSeq = 1;
  const createRpVehicle = (
    name: string,
    kind: RpVehicle['kind'],
    style: CarStyleId,
    x: number,
    z: number,
    yaw: number,
    paint: string,
    isAi: boolean,
    isParked: boolean,
    opts?: { axis?: 'x' | 'z'; dir?: 1 | -1; laneCoord?: number; isHighway?: boolean; highwayAngle?: number }
  ): RpVehicle => {
    const id = `rp-veh-${vehSeq++}`;
    const rig = buildStylizedCar(id, name, style, x, z, yaw, paint);
    let redLight: THREE.MeshBasicMaterial | undefined;
    let blueLight: THREE.MeshBasicMaterial | undefined;
    if (kind === 'police' || kind === 'ems' || kind === 'taxi') {
      const lb = buildLightBar(kind);
      rig.chassis.add(lb.group);
      redLight = lb.redMat;
      blueLight = lb.blueMat;
    }
    group.add(rig.root);
    const v: RpVehicle = {
      id,
      name,
      kind,
      style,
      rig,
      pos: new THREE.Vector3(x, 0, z),
      yaw,
      speed: isAi ? 12 + Math.random() * 5 : 0,
      velY: 0,
      steerAngle: 0,
      wheelSpin: 0,
      isAi,
      isParked,
      isHighway: Boolean(opts?.isHighway),
      highwayAngle: opts?.highwayAngle ?? 0,
      axis: opts?.axis ?? 'x',
      dir: opts?.dir ?? 1,
      laneCoord: opts?.laneCoord ?? 0,
      turnCooldown: 1.5 + Math.random() * 2,
      redLight,
      blueLight,
      sirenOn: false,
      chasePlayer: false,
    };
    vehicles.push(v);
    return v;
  };

  for (let i = 0; i < 20; i += 1) {
    const isHwy = i >= 14;
    if (isHwy) {
      const ha = ((i - 14) / 6) * Math.PI * 2;
      const hx = Math.cos(ha) * 235;
      const hz = Math.sin(ha) * 235;
      createRpVehicle(
        i % 2 === 0 ? 'Highway GT' : 'Baja Runner',
        i % 2 === 0 ? 'sports' : 'civilian',
        i % 2 === 0 ? 'gt' : 'buggy',
        THREE.MathUtils.clamp(hx, -235, 235),
        THREE.MathUtils.clamp(hz, -235, 235),
        ha,
        TRAFFIC_PAINTS[i % TRAFFIC_PAINTS.length],
        true,
        false,
        { isHighway: true, highwayAngle: ha }
      );
      continue;
    }
    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const rc = RP_ROAD_COORDS[i % RP_ROAD_COORDS.length];
    const laneCoord = rc + (dir > 0 ? LANE_OFFSET : -LANE_OFFSET);
    const along = -160 + ((i * 41) % 320);
    const x = axis === 'x' ? along : laneCoord;
    const z = axis === 'x' ? laneCoord : along;
    const yaw = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI;
    if (i < 4) {
      createRpVehicle('LSPD Cruiser', 'police', 'muscle', x, z, yaw, '#111827', true, false, { axis, dir, laneCoord });
    } else if (i === 4 || i === 5 || i === 6) {
      createRpVehicle('Vosk Cab', 'taxi', 'gt', x, z, yaw, '#facc15', true, false, { axis, dir, laneCoord });
    } else if (i === 7 || i === 8) {
      createRpVehicle('EMS Rescue', 'ems', 'pickup', x, z, yaw, '#f8fafc', true, false, { axis, dir, laneCoord });
    } else {
      const style: CarStyleId = i % 3 === 0 ? 'gt' : i % 3 === 1 ? 'pickup' : 'muscle';
      createRpVehicle(
        style === 'gt' ? 'Comet GT' : style === 'pickup' ? 'Rancher 4x4' : 'Dominator V8',
        style === 'gt' ? 'sports' : 'civilian',
        style,
        x,
        z,
        yaw,
        TRAFFIC_PAINTS[i % TRAFFIC_PAINTS.length],
        true,
        false,
        { axis, dir, laneCoord }
      );
    }
  }

  // Hero starter parked rides near spawn & districts
  createRpVehicle('Vosk Banshee GT', 'sports', 'gt', -14, -6, Math.PI / 2, '#ea580c', false, true);
  createRpVehicle('LSPD Interceptor', 'police', 'muscle', -38, -12, 0, '#0f172a', false, true);
  createRpVehicle('Vosk Cab #07', 'taxi', 'gt', -30, 44, Math.PI, '#facc15', false, true);
  createRpVehicle('Baja Trophy Truck', 'sports', 'buggy', -276, -12, Math.PI / 2, '#c2410c', false, true);

  // ---- 38 WALKING CARTOON PEDESTRIANS ----
  const peds: RpPedestrian[] = [];
  for (let i = 0; i < 38; i += 1) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const roadCenter = RP_ROAD_COORDS[i % RP_ROAD_COORDS.length];
    const sidewalkOffset = (i % 3 === 0 ? 1 : -1) * (RP_ROAD_WIDTH / 2 + 2.5);
    const sidewalkCoord = roadCenter + sidewalkOffset;
    const along = -165 + ((i * 33) % 330);
    const x = axis === 'x' ? along : sidewalkCoord;
    const z = axis === 'x' ? sidewalkCoord : along;
    const rig = buildStylizedHero(PED_OUTFITS[i % PED_OUTFITS.length], shadowTex);
    rig.root.position.set(x, 0, z);
    group.add(rig.root);
    peds.push({
      id: `ped-${i}`,
      rig,
      pos: new THREE.Vector3(x, 0, z),
      yaw: axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI,
      walkPhase: Math.random() * 6,
      speed: 2.3 + Math.random() * 1.2,
      axis,
      dir,
      turnCooldown: 1 + Math.random() * 3,
      fleeTimer: 0,
    });
  }

  // ---- RP GAME STATE ----
  let cash = 1500;
  let bank = 5000;
  let xp = 0;
  let health = 100;
  let armor = 50;
  let wantedStars = 0;
  let wantedTimer = 0;
  let bustProgress = 0;
  let bustedTimer = 0;
  let role: RpRoleId = 'citizen';
  let activeCar: RpVehicle | null = null;
  let boostCharge = 100;
  let lastBoosting = false;
  let activeMission: RpActiveMission | null = null;
  let waypointPoiId: RpPoiId | null = null;
  let missionsCompleted = 0;
  let streak = 0;
  let bannerSeq = 1;
  let statusBanner: { id: number; text: string; color: string; expiresAt: number } | null = null;
  const setBanner = (text: string, color = '#facc15', dur = 3200) => {
    statusBanner = { id: bannerSeq++, text, color, expiresAt: performance.now() + dur };
  };
  void selfOutfitId;

  const isInsideBuilding = (x: number, z: number, margin = 0.6): boolean => {
    for (const c of colliders) {
      if (x >= c.minX - margin && x <= c.maxX + margin && z >= c.minZ - margin && z <= c.maxZ + margin) return true;
    }
    return false;
  };

  const getRampHeight = (x: number, z: number): number => {
    let h = 0;
    for (const rm of stuntRamps) {
      const dx = x - rm.x;
      const dz = z - rm.z;
      const cosA = Math.cos(-rm.yaw);
      const sinA = Math.sin(-rm.yaw);
      const lx = dx * cosA - dz * sinA;
      const lz = dx * sinA + dz * cosA;
      if (Math.abs(lx) <= rm.halfW && Math.abs(lz) <= rm.length / 2) {
        const t = (lz + rm.length / 2) / rm.length;
        h = Math.max(h, t * rm.height);
      }
    }
    return h;
  };

  const raiseWanted = (starsToAdd: number, reason: string, onToast: (t: string, c: string) => void) => {
    if (role === 'police') return;
    wantedStars = Math.min(5, Math.max(wantedStars, 0) + starsToAdd);
    wantedTimer = 20;
    setBanner(`★ ${wantedStars} WANTED — ${reason}`, '#ef4444', 3600);
    onToast(`★ ${wantedStars} ${reason}!`, '#ef4444');
  };

  const assignMissionForRole = (targetRole: RpRoleId) => {
    const spots = RP_LOCATIONS.filter((l) => l.id !== 'apartment');
    const pick = spots[Math.floor(Math.random() * spots.length)];
    const bonus = Math.min(5, streak) * 120;
    if (targetRole === 'taxi') {
      activeMission = { id: 'role-taxi', title: `Taxi Fare: ${pick.label}`, steps: [{ label: `Pickup @ ${pick.label}`, x: pick.padX, z: pick.padZ }], stepIdx: 0, payout: 550 + bonus, xp: 100, isRoleMission: true };
    } else if (targetRole === 'medic') {
      activeMission = { id: 'role-ems', title: `EMS Call: ${pick.label}`, steps: [{ label: `Rescue @ ${pick.label}`, x: pick.padX, z: pick.padZ }], stepIdx: 0, payout: 600 + bonus, xp: 110, isRoleMission: true };
    } else if (targetRole === 'courier') {
      activeMission = { id: 'role-courier', title: `Delivery: ${pick.label}`, steps: [{ label: `Drop @ ${pick.label}`, x: pick.padX, z: pick.padZ }], stepIdx: 0, payout: 650 + bonus, xp: 115, isRoleMission: true };
    } else if (targetRole === 'police') {
      activeMission = { id: 'role-police', title: `Patrol: ${pick.label}`, steps: [{ label: `Secure ${pick.label}`, x: pick.padX, z: pick.padZ }], stepIdx: 0, payout: 700 + bonus, xp: 120, isRoleMission: true };
    } else {
      activeMission = null;
    }
  };

  const startContract: CityRpRuntime['startContract'] = (contractId, sound, onToast) => {
    const def = RP_CONTRACTS.find((c) => c.id === contractId);
    if (!def) return;
    activeMission = {
      id: def.id,
      title: def.title,
      steps: def.steps,
      stepIdx: 0,
      payout: def.payout,
      xp: def.xp,
      isRoleMission: false,
    };
    waypointPoiId = null;
    if (def.wantedOnStart > 0 && role !== 'police') {
      raiseWanted(def.wantedOnStart, def.title.toUpperCase(), onToast);
    } else {
      setBanner(`MISSION: ${def.title} (+$${def.payout.toLocaleString()})`, def.color, 3600);
      onToast(`Started: ${def.title}`, def.color);
    }
    sound(440, 780, 0.22, 0.075);
  };

  const toggleVehicle: CityRpRuntime['toggleVehicle'] = (selfPos, selfYawRef, sound, onToast) => {
    if (activeCar) {
      selfPos.set(activeCar.pos.x - Math.cos(activeCar.yaw) * 3.1, 0, activeCar.pos.z + Math.sin(activeCar.yaw) * 3.1);
      selfYawRef.v = activeCar.yaw;
      activeCar.speed = 0;
      activeCar.isParked = true;
      activeCar.rig.boostFlames.forEach((f) => (f.visible = false));
      activeCar = null;
      sound(260, 180, 0.14, 0.05);
      return;
    }
    let best: RpVehicle | null = null;
    let bestD = 6.0;
    for (const v of vehicles) {
      const d = Math.hypot(selfPos.x - v.pos.x, selfPos.z - v.pos.z);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (!best) return;
    const wasAi = best.isAi;
    best.isAi = false;
    best.isParked = false;
    best.isHighway = false;
    best.chasePlayer = false;
    activeCar = best;
    sound(320, 620, 0.18, 0.06);
    if (wasAi) raiseWanted(best.kind === 'police' ? 2 : 1, best.kind === 'police' ? 'STOLE CRUISER' : 'CARJACKING', onToast);
    else onToast(`Entered ${best.name}`, '#38bdf8');
  };

  const spawnVehicle: CityRpRuntime['spawnVehicle'] = (kind, selfPos, selfYaw, onToast) => {
    const sx = selfPos.x + Math.sin(selfYaw) * 6.5;
    const sz = selfPos.z + Math.cos(selfYaw) * 6.5;
    const map: Record<typeof kind, { name: string; vkind: RpVehicle['kind']; style: CarStyleId; paint: string }> = {
      sports: { name: 'Vosk GT Coupe', vkind: 'sports', style: 'gt', paint: '#ea580c' },
      muscle: { name: 'Widebody V8', vkind: 'sports', style: 'muscle', paint: '#1f2937' },
      pickup: { name: 'Baja 4x4 Truck', vkind: 'civilian', style: 'buggy', paint: '#991b1b' },
      police: { name: 'LSPD Cruiser', vkind: 'police', style: 'muscle', paint: '#0f172a' },
      taxi: { name: 'Vosk Cab', vkind: 'taxi', style: 'gt', paint: '#facc15' },
      ems: { name: 'EMS Rescue', vkind: 'ems', style: 'pickup', paint: '#f8fafc' },
    };
    const spec = map[kind];
    createRpVehicle(spec.name, spec.vkind, spec.style, sx, sz, selfYaw, spec.paint, false, true);
    setBanner(`Spawned ${spec.name}!`, '#38bdf8');
    onToast(`Spawned ${spec.name}`, '#38bdf8');
  };

  const selectRole: CityRpRuntime['selectRole'] = (nextRole, selfPos, selfYawRef, onToast) => {
    role = nextRole;
    if (nextRole === 'police') {
      wantedStars = 0; wantedTimer = 0;
      spawnVehicle('police', selfPos, selfYawRef.v, onToast);
    } else if (nextRole === 'taxi') spawnVehicle('taxi', selfPos, selfYawRef.v, onToast);
    else if (nextRole === 'medic') { health = 100; spawnVehicle('ems', selfPos, selfYawRef.v, onToast); }
    assignMissionForRole(nextRole);
    const meta = RP_ROLES.find((r) => r.id === nextRole);
    setBanner(`ROLE: ${meta?.label.toUpperCase() ?? nextRole}`, meta?.color ?? '#38bdf8');
    onToast(`Role set: ${meta?.label ?? nextRole}`, meta?.color ?? '#38bdf8');
  };

  const interact: CityRpRuntime['interact'] = (selfPos, selfYawRef, sound, onToast, altAction = false) => {
    const poi = RP_LOCATIONS.find((l) => Math.hypot(selfPos.x - l.padX, selfPos.z - l.padZ) < 7.5);
    if (!poi) return;
    if (poi.id === 'bank') {
      cash += 2800; xp += 180; role = 'robber';
      sound(520, 980, 0.25, 0.08);
      raiseWanted(3, 'BANK HEIST (+$2,800)', onToast);
    } else if (poi.id === 'shop247') {
      if (altAction) {
        cash += 750; xp += 90; role = 'robber';
        sound(520, 880, 0.2, 0.07);
        raiseWanted(1, 'STORE ROBBERY (+$750)', onToast);
      } else if (cash >= 150) {
        cash -= 150; health = 100; armor = 100;
        sound(440, 720, 0.2, 0.07);
        setBanner('Medkit & Armor Full!', '#10b981');
      } else onToast('Need $150!', '#ef4444');
    } else if (poi.id === 'customs') {
      if (cash >= 300 || wantedStars === 0) {
        if (wantedStars > 0) cash -= 300;
        wantedStars = 0; wantedTimer = 0;
        if (activeCar) {
          const nextPaint = TRAFFIC_PAINTS[Math.floor(Math.random() * TRAFFIC_PAINTS.length)];
          activeCar.rig.chassis.traverse((o) => {
            if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshPhysicalMaterial && o.material.clearcoat > 0.5 && o.material.opacity >= 0.99) {
              o.material.color.set(nextPaint);
            }
          });
        }
        sound(620, 920, 0.25, 0.07);
        setBanner('Resprayed & Wanted Cleared!', '#a855f7');
      } else onToast('Need $300!', '#ef4444');
    } else if (poi.id === 'police') selectRole('police', selfPos, selfYawRef, onToast);
    else if (poi.id === 'hospital') { health = 100; selectRole('medic', selfPos, selfYawRef, onToast); }
    else if (poi.id === 'taxi') selectRole('taxi', selfPos, selfYawRef, onToast);
    else if (poi.id === 'dealership') spawnVehicle((['sports', 'muscle', 'pickup'] as const)[Math.floor(Math.random() * 3)], selfPos, selfYawRef.v, onToast);
    else if (poi.id === 'airport') spawnVehicle('pickup', selfPos, selfYawRef.v, onToast);
    else if (poi.id === 'gas') { if (cash >= 40) cash -= 40; boostCharge = 100; sound(400, 680, 0.16, 0.05); onToast('Turbo Full!', '#38bdf8'); }
    else if (poi.id === 'apartment') {
      bank += cash; cash = 0; wantedStars = 0; wantedTimer = 0; health = 100;
      sound(440, 660, 0.22, 0.06);
      setBanner('Safe House: Cash Banked & Heat Cleared!', '#06b6d4');
    } else if (poi.id === 'maze_tower') {
      startContract('maze-vip', sound, onToast);
    } else if (poi.id === 'docks') {
      startContract('harbor-contraband', sound, onToast);
    } else if (poi.id === 'warehouse') {
      cash += 900; xp += 120;
      sound(480, 860, 0.2, 0.07);
      setBanner('Eastside Cargo Bonus +$900!', '#fb923c');
    } else if (poi.id === 'nightclub') {
      cash += 600; xp += 80;
      sound(520, 920, 0.2, 0.06);
      setBanner('Pulse Club VIP Cut +$600!', '#ec4899');
    } else if (poi.id === 'pier' || poi.id === 'observatory') {
      cash += 500; health = 100; boostCharge = 100; xp += 90;
      sound(520, 920, 0.2, 0.07);
      setBanner(`${poi.label} Bonus +$500!`, poi.accent);
    }
  };

  const bribePolice: CityRpRuntime['bribePolice'] = (sound, onToast) => {
    if (wantedStars === 0) { onToast('No Wanted Stars.', '#38bdf8'); return; }
    if (cash + bank < 500) { onToast('Need $500!', '#ef4444'); return; }
    if (cash >= 500) cash -= 500; else { bank -= (500 - cash); cash = 0; }
    wantedStars = 0; wantedTimer = 0;
    sound(520, 780, 0.22, 0.06);
    setBanner('Wanted Cleared (-$500)', '#10b981');
  };

  const honk: CityRpRuntime['honk'] = (selfPos, sound) => {
    sound(260, 240, 0.18, 0.07, 'square');
    peds.forEach((p) => { if (Math.hypot(p.pos.x - selfPos.x, p.pos.z - selfPos.z) < 18) p.fleeTimer = 2.6; });
  };

  const toggleSiren: CityRpRuntime['toggleSiren'] = (onToast) => {
    if (!activeCar || (activeCar.kind !== 'police' && activeCar.kind !== 'ems')) return;
    activeCar.sirenOn = !activeCar.sirenOn;
    onToast(activeCar.sirenOn ? 'Siren ON' : 'Siren OFF', '#3b82f6');
  };

  const reset: CityRpRuntime['reset'] = (selfPos, selfYawRef) => {
    cash = 1500; bank = 5000; health = 100; armor = 50;
    wantedStars = 0; wantedTimer = 0; bustProgress = 0; bustedTimer = 0;
    activeCar = null; activeMission = null;
    selfPos.set(RESPAWN_SPOT.x, 0, RESPAWN_SPOT.z);
    selfYawRef.v = Math.PI;
  };

  const step: CityRpRuntime['step'] = (
    dt, elapsed, keys, selfPos, selfVelY, selfYawRef, camOrbitYawRef, selfCarRef, sound, onToast
  ) => {
    let moving = false;
    let sprinting = false;
    let boosting = false;
    let speedKmh = 0;

    // Animate ocean waves, Ferris wheel & Airport radar beacon!
    oceanTex.offset.y = (elapsed * 0.04) % 1;
    oceanTex.offset.x = Math.sin(elapsed * 0.18) * 0.04;
    ferris.wheel.rotation.z = elapsed * 0.22;
    airportBeacon.rotation.y = elapsed * 2.2;

    // Cycle city traffic lights
    trafficLightMats.forEach((tl) => {
      const green = Math.sin(elapsed * 0.75 + tl.phase) > 0;
      tl.r.color.set(green ? '#450a0a' : '#ff2d2d');
      tl.g.color.set(green ? '#22c55e' : '#052e16');
    });

    if (bustedTimer > 0) {
      bustedTimer = Math.max(0, bustedTimer - dt);
      if (bustedTimer === 0) { selfPos.set(RESPAWN_SPOT.x, 0, RESPAWN_SPOT.z); selfYawRef.v = 0; }
    }

    if (activeCar && bustedTimer === 0) {
      selfCarRef.active = true;
      const accel = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      const wantBoost = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && accel > 0 && boostCharge > 2;
      boosting = wantBoost;
      boostCharge = wantBoost ? Math.max(0, boostCharge - dt * 26) : Math.min(100, boostCharge + dt * 16);

      const maxSpd = boosting ? 54 : activeCar.kind === 'sports' || activeCar.kind === 'police' ? 40 : 31;
      if (accel !== 0) activeCar.speed += accel * (boosting ? 36 : 25) * dt;
      else activeCar.speed *= Math.pow(0.18, dt);
      if (keys.has('Space')) activeCar.speed *= Math.pow(0.06, dt);
      activeCar.speed = THREE.MathUtils.clamp(activeCar.speed, -14, maxSpd);

      const speedFactor = THREE.MathUtils.clamp(Math.abs(activeCar.speed) / 9, 0, 1);
      const rev = activeCar.speed >= 0 ? 1 : -1;
      activeCar.yaw += steer * 2.3 * speedFactor * rev * dt;
      activeCar.steerAngle = THREE.MathUtils.damp(activeCar.steerAngle, steer * 0.44, 10, dt);

      const nx = activeCar.pos.x + Math.sin(activeCar.yaw) * activeCar.speed * dt;
      const nz = activeCar.pos.z + Math.cos(activeCar.yaw) * activeCar.speed * dt;
      if (!isInsideBuilding(nx, nz, 2.0) && Math.abs(nx) < RP_WORLD_RADIUS && nz > -310 && nz < 365) {
        activeCar.pos.x = nx;
        activeCar.pos.z = nz;
      } else {
        activeCar.speed *= -0.22;
      }

      // Mega Stunt Ramp Jump Physics!
      const gy = getRampHeight(activeCar.pos.x, activeCar.pos.z);
      if (gy > activeCar.pos.y) {
        activeCar.pos.y = gy;
        if (activeCar.speed > 16) activeCar.velY = Math.max(activeCar.velY, activeCar.speed * 0.38);
      } else if (activeCar.pos.y > 0 || activeCar.velY > 0) {
        activeCar.pos.y += activeCar.velY * dt;
        activeCar.velY -= 24 * dt;
        if (activeCar.pos.y <= 0) {
          activeCar.pos.y = 0;
          activeCar.velY = 0;
        }
      }

      // Check Stunt Ramp completion bonus!
      stuntRamps.forEach((rm) => {
        if (!rm.cleared && activeCar!.pos.y > 3.6 && Math.hypot(activeCar!.pos.x - rm.x, activeCar!.pos.z - rm.z) < 16) {
          rm.cleared = true;
          cash += 350; xp += 120;
          sound(523, 1046, 0.28, 0.08);
          setBanner('STUNT JUMP COMPLETED! +$350', '#facc15', 3000);
          onToast('STUNT JUMP +$350!', '#facc15');
        }
      });

      activeCar.wheelSpin += activeCar.speed * dt * 1.4;
      activeCar.rig.frontWheels.forEach((fw) => { fw.rotation.y = activeCar!.steerAngle; fw.children[0].rotation.x = activeCar!.wheelSpin; });
      activeCar.rig.rearWheels.forEach((rw) => (rw.rotation.x = activeCar!.wheelSpin));
      activeCar.rig.boostFlames.forEach((fl) => (fl.visible = boosting));
      activeCar.rig.root.position.copy(activeCar.pos);
      activeCar.rig.root.rotation.y = activeCar.yaw;
      selfPos.copy(activeCar.pos);
      selfYawRef.v = activeCar.yaw;
      speedKmh = Math.round(Math.abs(activeCar.speed) * 3.3);
      moving = speedKmh > 2;

      const chaseYaw = activeCar.yaw + Math.PI;
      let dy = chaseYaw - camOrbitYawRef.v;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      camOrbitYawRef.v += dy * Math.min(1, dt * 4.4);
    } else if (bustedTimer === 0) {
      selfCarRef.active = false;
      let fwd = 0, side = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) side -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) side += 1;
      if (fwd !== 0 || side !== 0) {
        moving = true;
        sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const spd = sprinting ? 13.4 : 8.6;
        const fx = -Math.sin(camOrbitYawRef.v), fz = -Math.cos(camOrbitYawRef.v);
        const rx = Math.cos(camOrbitYawRef.v), rz = -Math.sin(camOrbitYawRef.v);
        let mx = fx * fwd + rx * side, mz = fz * fwd + rz * side;
        const len = Math.hypot(mx, mz) || 1;
        mx /= len; mz /= len;
        const nx = selfPos.x + mx * spd * dt, nz = selfPos.z + mz * spd * dt;
        if (!isInsideBuilding(nx, selfPos.z, 0.9)) selfPos.x = THREE.MathUtils.clamp(nx, -RP_WORLD_RADIUS, RP_WORLD_RADIUS);
        if (!isInsideBuilding(selfPos.x, nz, 0.9)) selfPos.z = THREE.MathUtils.clamp(nz, -310, 365);
        const tYaw = Math.atan2(mx, mz);
        let dYaw = tYaw - selfYawRef.v;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        selfYawRef.v += dYaw * Math.min(1, dt * 12);
      }
      const gy = getRampHeight(selfPos.x, selfPos.z);
      if (keys.has('Space') && Math.abs(selfPos.y - gy) < 0.2 && selfVelY.v <= 0) selfVelY.v = 9.4;
      if (selfPos.y > gy || selfVelY.v > 0) {
        selfPos.y += selfVelY.v * dt;
        selfVelY.v -= 22 * dt;
        if (selfPos.y <= gy) { selfPos.y = gy; selfVelY.v = 0; }
      } else selfPos.y = gy;
    }

    // Collect hidden golden briefcases (on foot or car!)
    stashes.forEach((st) => {
      if (st.collected) return;
      st.mesh.children[0].rotation.y = elapsed * 2.2;
      st.mesh.children[0].position.y = 1.45 + Math.sin(elapsed * 3.1 + st.x) * 0.25;
      if (Math.hypot(selfPos.x - st.x, selfPos.z - st.z) < (activeCar ? 5.2 : 3.2)) {
        st.collected = true;
        st.mesh.visible = false;
        cash += 500; xp += 80;
        sound(620, 1180, 0.22, 0.08);
        setBanner('CASH STASH FOUND! +$500', '#4ade80', 2600);
        onToast('Cash Stash +$500!', '#4ade80');
      }
    });

    // Update ALL 24 AI traffic vehicles + Police chase + Ring Highway racers
    let copClose = false;
    vehicles.forEach((v) => {
      if (v === activeCar) {
        if (v.redLight && v.blueLight) {
          const flash = v.sirenOn && Math.sin(elapsed * 16) > 0;
          v.redLight.color.set(v.sirenOn ? (flash ? '#ff2d2d' : '#550000') : '#7f1d1d');
          v.blueLight.color.set(v.sirenOn ? (flash ? '#001c55' : '#3b82f6') : '#1e3a8a');
        }
        return;
      }
      if (v.kind === 'police') {
        v.chasePlayer = wantedStars > 0 && Math.hypot(selfPos.x - v.pos.x, selfPos.z - v.pos.z) < 130 + wantedStars * 25;
        v.sirenOn = v.chasePlayer;
        if (v.redLight && v.blueLight) {
          const flash = v.sirenOn && Math.sin(elapsed * 18) > 0;
          v.redLight.color.set(v.sirenOn ? (flash ? '#ff2d2d' : '#450a0a') : '#7f1d1d');
          v.blueLight.color.set(v.sirenOn ? (flash ? '#0c1f50' : '#3b82f6') : '#1e3a8a');
        }
      }
      if (v.isParked || !v.isAi) return;

      if (v.chasePlayer && v.kind === 'police') {
        const dx = selfPos.x - v.pos.x, dz = selfPos.z - v.pos.z;
        const dist = Math.hypot(dx, dz);
        const tYaw = Math.atan2(dx, dz);
        let dYaw = tYaw - v.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        v.yaw += dYaw * Math.min(1, dt * 3.8);
        const chaseSpd = dist > 10 ? 18 + wantedStars * 2.5 : 6;
        const nx = v.pos.x + Math.sin(v.yaw) * chaseSpd * dt, nz = v.pos.z + Math.cos(v.yaw) * chaseSpd * dt;
        if (!isInsideBuilding(nx, nz, 1.8)) { v.pos.x = nx; v.pos.z = nz; }
        if (dist < 11 && speedKmh < 18) copClose = true;
        v.wheelSpin += chaseSpd * dt * 1.3;
      } else if (v.isHighway) {
        // Cruise around the square outer ring highway (±235)
        const s = 22 * dt;
        v.highwayAngle += s / 235;
        const t = ((v.highwayAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const seg = t / (Math.PI / 2);
        let hx = 235, hz = 235;
        if (seg < 1) { hx = 235 - seg * 470; hz = -235; v.yaw = -Math.PI / 2; }
        else if (seg < 2) { hx = -235; hz = -235 + (seg - 1) * 470; v.yaw = 0; }
        else if (seg < 3) { hx = -235 + (seg - 2) * 470; hz = 235; v.yaw = Math.PI / 2; }
        else { hx = 235; hz = 235 - (seg - 3) * 470; v.yaw = Math.PI; }
        v.pos.x = hx; v.pos.z = hz;
        v.wheelSpin += 22 * dt;
      } else {
        v.turnCooldown -= dt;
        const roadSpd = 12;
        if (v.axis === 'x') v.pos.x += v.dir * roadSpd * dt; else v.pos.z += v.dir * roadSpd * dt;
        if (v.pos.x > 210) { v.dir = -1; v.laneCoord = Math.round(v.pos.z / 60) * 60 - LANE_OFFSET; }
        if (v.pos.x < -210) { v.dir = 1; v.laneCoord = Math.round(v.pos.z / 60) * 60 + LANE_OFFSET; }
        if (v.pos.z > 210) { v.dir = -1; v.laneCoord = Math.round(v.pos.x / 60) * 60 - LANE_OFFSET; }
        if (v.pos.z < -210) { v.dir = 1; v.laneCoord = Math.round(v.pos.x / 60) * 60 + LANE_OFFSET; }
        if (v.turnCooldown <= 0) {
          const along = v.axis === 'x' ? v.pos.x : v.pos.z;
          const nearestInt = RP_ROAD_COORDS.find((rc) => Math.abs(along - rc) < 1.3);
          if (nearestInt !== undefined && Math.random() < 0.35) {
            v.axis = v.axis === 'x' ? 'z' : 'x';
            v.dir = Math.random() < 0.5 ? 1 : -1;
            v.laneCoord = nearestInt + (v.dir > 0 ? LANE_OFFSET : -LANE_OFFSET);
            v.turnCooldown = 3.2;
          }
        }
        v.yaw = v.axis === 'x' ? (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : v.dir > 0 ? 0 : Math.PI;
        v.wheelSpin += roadSpd * dt * 1.2;
      }
      v.rig.frontWheels.forEach((fw) => (fw.children[0].rotation.x = v.wheelSpin));
      v.rig.rearWheels.forEach((rw) => (rw.rotation.x = v.wheelSpin));
      v.rig.root.position.copy(v.pos);
      v.rig.root.rotation.y = v.yaw;
    });

    if (wantedStars > 0 && bustedTimer === 0) {
      if (copClose) {
        bustProgress += dt;
        if (bustProgress > 2.4) {
          bustProgress = 0; bustedTimer = 2.6; activeCar = null;
          const fine = Math.min(cash, 300); cash -= fine;
          wantedStars = 0; wantedTimer = 0;
          setBanner(`BUSTED! -$${fine} · Released at LSPD`, '#ef4444', 3200);
        }
      } else {
        bustProgress = Math.max(0, bustProgress - dt * 0.5);
        wantedTimer -= dt;
        if (wantedTimer <= 0) { wantedStars = 0; setBanner('You lost the cops!', '#4ade80', 2800); }
      }
    }

    // Update 38 Walking Cartoon Pedestrians
    peds.forEach((p, idx) => {
      if (Math.hypot(selfPos.x - p.pos.x, selfPos.z - p.pos.z) < 2.2 && activeCar && speedKmh > 18) {
        p.fleeTimer = 3.2;
        raiseWanted(1, 'HIT & RUN', onToast);
      }
      if (p.fleeTimer > 0) {
        p.fleeTimer -= dt;
        const fx = p.pos.x - selfPos.x, fz = p.pos.z - selfPos.z;
        const fl = Math.hypot(fx, fz) || 1;
        p.pos.x = THREE.MathUtils.clamp(p.pos.x + (fx / fl) * 7.2 * dt, -205, 205);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z + (fz / fl) * 7.2 * dt, -205, 205);
        p.yaw = Math.atan2(fx, fz);
        p.walkPhase += dt * 15;
      } else {
        p.turnCooldown -= dt;
        if (p.axis === 'x') p.pos.x += p.dir * p.speed * dt; else p.pos.z += p.dir * p.speed * dt;
        if (p.pos.x > 195) p.dir = -1; if (p.pos.x < -195) p.dir = 1;
        if (p.pos.z > 195) p.dir = -1; if (p.pos.z < -195) p.dir = 1;
        if (p.turnCooldown <= 0) {
          const along = p.axis === 'x' ? p.pos.x : p.pos.z;
          const corner = RP_ROAD_COORDS.find((rc) => Math.abs(along - rc) < 1.2);
          if (corner !== undefined && Math.random() < 0.45) {
            p.axis = p.axis === 'x' ? 'z' : 'x';
            p.dir = Math.random() < 0.5 ? 1 : -1;
            p.turnCooldown = 2.6;
          }
        }
        p.yaw = p.axis === 'x' ? (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : p.dir > 0 ? 0 : Math.PI;
        p.walkPhase += dt * 9.0;
      }
      const swing = Math.sin(p.walkPhase + idx) * 0.56;
      p.rig.leftLeg.rotation.x = swing; p.rig.rightLeg.rotation.x = -swing;
      p.rig.leftArm.rotation.x = -swing * 0.85; p.rig.rightArm.rotation.x = swing * 0.85;
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.yaw;
    });

    // Active Multi-Step Mission / Waypoint Golden Beacon + Overhead GPS Arrow!
    const curStep = activeMission ? activeMission.steps[activeMission.stepIdx] : null;
    const activeTarget = curStep
      ? { x: curStep.x, z: curStep.z, isMission: true }
      : waypointPoiId
        ? (() => {
            const p = RP_LOCATIONS.find((l) => l.id === waypointPoiId);
            return p ? { x: p.padX, z: p.padZ, isMission: false } : null;
          })()
        : null;

    if (activeTarget) {
      beaconMesh.visible = true;
      beaconCol.visible = true;
      gpsArrow.visible = true;
      beaconMesh.position.set(activeTarget.x, 0.16, activeTarget.z);
      beaconMesh.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.14);
      beaconCol.position.set(activeTarget.x, 18, activeTarget.z);
      const ang = Math.atan2(activeTarget.x - selfPos.x, activeTarget.z - selfPos.z);
      gpsArrow.position.set(selfPos.x + Math.sin(ang) * 2.4, selfPos.y + (activeCar ? 3.5 : 4.1) + Math.sin(elapsed * 4) * 0.16, selfPos.z + Math.cos(ang) * 2.4);
      gpsArrow.rotation.set(Math.PI / 2, 0, -ang);

      const dist = Math.hypot(selfPos.x - activeTarget.x, selfPos.z - activeTarget.z);
      if (activeTarget.isMission && activeMission && dist < 9.5) {
        if (activeMission.stepIdx + 1 < activeMission.steps.length) {
          activeMission.stepIdx += 1;
          sound(523, 880, 0.2, 0.08);
          setBanner(`CHECKPOINT! Next: ${activeMission.steps[activeMission.stepIdx].label}`, '#38bdf8', 3000);
          onToast('Next checkpoint marked!', '#38bdf8');
        } else {
          const earned = activeMission.payout;
          cash += earned;
          xp += activeMission.xp;
          missionsCompleted += 1;
          streak += 1;
          sound(523, 1046, 0.34, 0.09);
          setBanner(`${activeMission.title} COMPLETE! +$${earned.toLocaleString()}`, '#4ade80', 3800);
          onToast(`Mission Complete! +$${earned.toLocaleString()}`, '#4ade80');
          if (activeMission.isRoleMission) assignMissionForRole(role);
          else activeMission = null;
        }
      } else if (!activeTarget.isMission && dist < 9.0) {
        waypointPoiId = null;
      }
    } else {
      beaconMesh.visible = false;
      beaconCol.visible = false;
      gpsArrow.visible = false;
    }

    poiRingMats.forEach((mat, id) => {
      const poi = RP_LOCATIONS.find((l) => l.id === id);
      mat.opacity = poi && Math.hypot(selfPos.x - poi.padX, selfPos.z - poi.padZ) < 9 ? 1.0 : 0.65 + Math.sin(elapsed * 3) * 0.14;
    });

    lastBoosting = boosting;
    const playerFloorY = activeCar ? getRampHeight(activeCar.pos.x, activeCar.pos.z) : getRampHeight(selfPos.x, selfPos.z);
    return {
      moving,
      sprinting,
      airborne: !activeCar && (selfPos.y - playerFloorY > 0.2 || Math.abs(selfVelY.v) > 0.4),
      boosting,
      speedKmh,
      boostCharge: Math.round(boostCharge),
      playerCarVisible: Boolean(activeCar),
    };
  };

  const getHud: CityRpRuntime['getHud'] = (selfPos, selfYaw, remoteList) => {
    const px = activeCar ? activeCar.pos.x : selfPos.x;
    const pz = activeCar ? activeCar.pos.z : selfPos.z;
    const pyaw = activeCar ? activeCar.yaw : selfYaw;
    const nearestPoi = RP_LOCATIONS.find((l) => Math.hypot(px - l.padX, pz - l.padZ) < 7.5) ?? null;
    let nearestCarName: string | null = null;
    if (!activeCar) {
      let bestD = 6.0;
      for (const v of vehicles) {
        const d = Math.hypot(px - v.pos.x, pz - v.pos.z);
        if (d < bestD) { bestD = d; nearestCarName = v.name; }
      }
    }

    const level = Math.floor(xp / 500) + 1;
    const rankTitle = RANK_TITLES[Math.min(RANK_TITLES.length - 1, level - 1)];
    const xpToNext = 500 - (xp % 500);
    const curStep = activeMission ? activeMission.steps[activeMission.stepIdx] : null;
    const wp = waypointPoiId ? RP_LOCATIONS.find((l) => l.id === waypointPoiId) ?? null : null;

    const blips: RpMinimapBlip[] = [];
    RP_LOCATIONS.forEach((l) => blips.push({ x: l.padX, z: l.padZ, color: l.accent, kind: 'poi', label: l.shortLabel }));
    stashes.forEach((s) => { if (!s.collected) blips.push({ x: s.x, z: s.z, color: '#4ade80', kind: 'stash' }); });
    vehicles.forEach((v) => {
      if (v === activeCar) return;
      if (v.kind === 'police') blips.push({ x: v.pos.x, z: v.pos.z, color: v.chasePlayer ? '#ef4444' : '#3b82f6', kind: 'police' });
      else blips.push({ x: v.pos.x, z: v.pos.z, color: '#e2e8f0', kind: 'car' });
    });
    if (curStep) blips.push({ x: curStep.x, z: curStep.z, color: '#facc15', kind: 'mission' });
    else if (wp) blips.push({ x: wp.padX, z: wp.padZ, color: '#facc15', kind: 'mission' });
    remoteList.forEach((rm) => blips.push({ x: rm.x, z: rm.z, color: '#22c55e', kind: 'remote' }));

    return {
      cash,
      bank,
      xp,
      level,
      rankTitle,
      xpToNext,
      health,
      armor,
      wantedStars,
      wantedCooldownRatio: wantedStars > 0 ? Math.max(0, Math.min(1, wantedTimer / 20)) : 0,
      role,
      district: getDistrictAt(px, pz),
      inVehicle: Boolean(activeCar),
      vehicleName: activeCar?.name ?? null,
      vehicleKind: activeCar?.kind ?? null,
      speedKmh: activeCar ? Math.round(Math.abs(activeCar.speed) * 3.3) : 0,
      boostCharge: Math.round(boostCharge),
      boosting: lastBoosting,
      sirenOn: Boolean(activeCar?.sirenOn),
      nearestPoi,
      nearestCarName,
      missionTitle: activeMission?.title ?? null,
      missionStepLabel: curStep?.label ?? null,
      missionProgress: activeMission ? `${activeMission.stepIdx + 1}/${activeMission.steps.length}` : null,
      missionPayout: activeMission?.payout ?? 0,
      missionDistM: curStep ? Math.round(Math.hypot(px - curStep.x, pz - curStep.z)) : 0,
      waypointLabel: wp?.label ?? null,
      waypointDistM: wp ? Math.round(Math.hypot(px - wp.padX, pz - wp.padZ)) : 0,
      stashesFound: stashes.filter((s) => s.collected).length,
      totalStashes: stashes.length,
      stuntsDone: stuntRamps.filter((r) => r.cleared).length,
      totalStunts: stuntRamps.length,
      missionsCompleted,
      streak,
      bustedTimer,
      playerX: px,
      playerZ: pz,
      playerYaw: pyaw,
      blips,
      pedestrianCount: peds.length,
      trafficCount: vehicles.length,
      statusBanner: statusBanner && performance.now() < statusBanner.expiresAt ? { id: statusBanner.id, text: statusBanner.text, color: statusBanner.color } : null,
    };
  };

  const dispose = () => {
    peds.forEach((p) => p.rig.dispose());
    grass.map.dispose(); grass.bump.dispose();
    asphalt.map.dispose(); asphalt.bump.dispose();
    sidewalk.map.dispose(); sidewalk.bump.dispose();
    sandTex.dispose(); oceanTex.dispose(); runwayTex.dispose();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      } else if (obj instanceof THREE.LineSegments) {
        obj.geometry?.dispose();
        (obj.material as THREE.Material)?.dispose();
      }
    });
  };

  return {
    group,
    getHud,
    step,
    toggleVehicle,
    interact,
    selectRole,
    startContract,
    spawnVehicle,
    setWaypoint: (id) => { waypointPoiId = id; },
    bribePolice,
    honk,
    toggleSiren,
    reset,
    dispose,
  };
}
