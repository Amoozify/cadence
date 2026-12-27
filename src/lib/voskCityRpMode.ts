import * as THREE from 'three';
import {
  CarRig,
  CarStyleId,
  CharacterRig,
  buildStylizedCar,
  buildStylizedHero,
} from './voskWorldAssets';
import { WorldOutfitId } from './voskWorldNet';
import {
  RealisticWaterMaterial,
  TIME_OF_DAY_PRESETS,
  TimeOfDayId,
  buildCaliforniaPalm,
  buildRealisticBuilding,
  createArchitecturalSignTex,
  createCoastalSandTex,
  createConcretePaverTex,
  createInstancedBroadleafForest,
  createInstancedStreetlamps,
  createNaturalTerrainTex,
  createRealisticWaterMaterial,
  createWeatheredAsphaltTex,
} from './voskWorldEnvironment';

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

export const RP_WORLD_RADIUS = 480;
export const RP_ROAD_COORDS = [-180, -120, -60, 0, 60, 120, 180];
export const RP_HIGHWAY_COORD = 246;
export const RP_ROAD_WIDTH = 14;
const LANE_OFFSET = 3.5;

export const RP_LOCATIONS: RpLocationDef[] = [
  {
    id: 'maze_tower',
    label: 'MAZE TOWER',
    shortLabel: 'MAZE',
    district: 'Downtown',
    accent: '#38BDF8',
    actionHint: 'Collect VIP Contract (+$2,200)',
    x: 30,
    z: -90,
    padX: 30,
    padZ: -70,
    w: 32,
    d: 30,
    h: 82,
    bodyHex: '#1b314d',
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
    h: 44,
    bodyHex: '#2f3947',
    trimHex: '#eab308',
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
    h: 24,
    bodyHex: '#bcc8d4',
    trimHex: '#2563eb',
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
    h: 30,
    bodyHex: '#d5dce3',
    trimHex: '#10b981',
    style: 'commercial',
  },
  {
    id: 'customs',
    label: 'LS CUSTOMS',
    shortLabel: 'MOD',
    district: 'Midtown',
    accent: '#A855F7',
    actionHint: 'Repair, Respray & Clear ★ ($300)',
    x: -90,
    z: 30,
    padX: -90,
    padZ: 48,
    w: 30,
    d: 22,
    h: 13,
    bodyHex: '#33363d',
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
    h: 10,
    bodyHex: '#c8bfb0',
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
    h: 11,
    bodyHex: '#8d8064',
    trimHex: '#f59e0b',
    style: 'commercial',
  },
  {
    id: 'dealership',
    label: 'VOSK MOTORS',
    shortLabel: 'CARS',
    district: 'Midtown',
    accent: '#F97316',
    actionHint: 'Spawn Performance Car',
    x: 90,
    z: 30,
    padX: 90,
    padZ: 48,
    w: 32,
    d: 24,
    h: 16,
    bodyHex: '#2c3947',
    trimHex: '#ea580c',
    style: 'glass',
  },
  {
    id: 'gas',
    label: 'GAS & GO',
    shortLabel: 'GAS',
    district: 'Midtown',
    accent: '#EF4444',
    actionHint: 'Full Fuel & Nitro ($40)',
    x: -90,
    z: -30,
    padX: -90,
    padZ: -12,
    w: 20,
    d: 14,
    h: 7.5,
    bodyHex: '#b8bec5',
    trimHex: '#dc2626',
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
    w: 24,
    d: 20,
    h: 12,
    bodyHex: '#8d6c57',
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
    h: 20,
    bodyHex: '#24223b',
    trimHex: '#ec4899',
    style: 'brick',
  },
  {
    id: 'warehouse',
    label: 'EAST STASH',
    shortLabel: 'STASH',
    district: 'Eastside',
    accent: '#FB923C',
    actionHint: 'Grab Cargo Bonus (+$900)',
    x: 150,
    z: 30,
    padX: 150,
    padZ: 48,
    w: 32,
    d: 26,
    h: 15,
    bodyHex: '#5c5852',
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
    x: -310,
    z: -48,
    padX: -286,
    padZ: -20,
    w: 44,
    d: 30,
    h: 16,
    bodyHex: '#52606e',
    trimHex: '#0284c7',
    style: 'glass',
  },
  {
    id: 'docks',
    label: 'SANDY DOCKS',
    shortLabel: 'DOCK',
    district: 'Harbor',
    accent: '#F59E0B',
    actionHint: 'Start Harbor Run (+$3,200)',
    x: 312,
    z: 20,
    padX: 288,
    padZ: 20,
    w: 36,
    d: 28,
    h: 16,
    bodyHex: '#47515c',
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
    z: 274,
    padX: 0,
    padZ: 260,
    w: 20,
    d: 14,
    h: 8,
    bodyHex: '#b8a995',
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
    z: -318,
    padX: 0,
    padZ: -292,
    w: 42,
    d: 24,
    h: 16,
    bodyHex: '#d8dee6',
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
      { label: 'Escape to Sandy Docks drop', x: 288, z: 20 },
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
    summary: 'Haul cargo from Sandy Docks straight to LVIA Airport.',
    steps: [
      { label: 'Collect crate at Sandy Docks', x: 288, z: 20 },
      { label: 'Deliver to Airport Terminal', x: -286, z: -20 },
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
      { label: 'North Ring Gate (1/4)', x: 0, z: -RP_HIGHWAY_COORD },
      { label: 'East Harbor Gate (2/4)', x: RP_HIGHWAY_COORD, z: 0 },
      { label: 'South Beach Gate (3/4)', x: 0, z: RP_HIGHWAY_COORD },
      { label: 'West Airport Finish (4/4)', x: -RP_HIGHWAY_COORD, z: 0 },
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
      { label: 'LVIA South Threshold (1/3)', x: -342, z: 120 },
      { label: 'Vespucci Boulevard (2/3)', x: -120, z: RP_HIGHWAY_COORD },
      { label: 'Del Perro Pier Finish (3/3)', x: 0, z: 260 },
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
      { label: 'Deliver to Observatory Crest', x: 0, z: -292 },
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
      { label: 'Del Perro Pier (3/3)', x: 0, z: 260 },
    ],
  },
  {
    id: 'coast-super-loop',
    title: 'Pacific Coast Grand Prix',
    category: 'RACE',
    payout: 3900,
    xp: 410,
    wantedOnStart: 0,
    color: '#34D399',
    summary: 'High-speed coastal circuit spanning Hills, Docks, Beach & Airport.',
    steps: [
      { label: 'Voskwood Pass (1/4)', x: 0, z: -292 },
      { label: 'Harbor Pier (2/4)', x: 288, z: 20 },
      { label: 'Vespucci Boardwalk (3/4)', x: 0, z: 260 },
      { label: 'LVIA Approach (4/4)', x: -286, z: -20 },
    ],
  },
  {
    id: 'harbor-heist',
    title: 'Port Cargo Hijack',
    category: 'HEIST',
    payout: 4100,
    xp: 420,
    wantedOnStart: 2,
    color: '#FB923C',
    summary: 'Boost manifested cargo from East Stash out to the Runway.',
    steps: [
      { label: 'Grab manifest at East Stash', x: 150, z: 48 },
      { label: 'Load shipment at Sandy Docks', x: 288, z: 20 },
      { label: 'Escape via LVIA Runway', x: -342, z: -20 },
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
  fuel: number;
  turboLevel: number;
  gear: number;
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
  timeOfDay: TimeOfDayId;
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
  headlightGlowMat?: THREE.MeshBasicMaterial;
  sirenOn: boolean;
  chasePlayer: boolean;
  braking: boolean;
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
  bankAction: (
    action: 'deposit' | 'withdraw',
    amount: number,
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => void;
  vehicleMod: (
    mod: 'repair' | 'turbo' | 'paint',
    colorHex: string | undefined,
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => void;
  refuel: (
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void,
    onToast: (text: string, accent: string) => void
  ) => void;
  applyTimeOfDay: (tod: TimeOfDayId) => void;
  honk: (
    selfPos: THREE.Vector3,
    sound: (f1: number, f2: number, dur: number, vol?: number, wave?: OscillatorType) => void
  ) => void;
  toggleSiren: (onToast: (text: string, accent: string) => void) => void;
  reset: (selfPos: THREE.Vector3, selfYawRef: { v: number }) => void;
  dispose: () => void;
}

const SAVE_KEY = 'vosk_city_rp_save_v1';
const PED_OUTFITS: WorldOutfitId[] = ['scout', 'knight', 'mage', 'ranger', 'alchemist', 'bard'];
const TRAFFIC_PAINTS = ['#991b1b', '#1e3a5f', '#2d4f3b', '#c2591a', '#4b5563', '#3b3556', '#165a6e', '#d6dae0', '#8c7a52', '#521e28'];
const RESPAWN_SPOT = { x: -30, z: -6 };
const RANK_TITLES = ['Street Rookie', 'Local Hustler', 'Night Driver', 'Crew Runner', 'Block Boss', 'City Kingpin', 'Los Vosk Legend'];

interface RpSavedState {
  cash: number;
  bank: number;
  xp: number;
  missionsCompleted: number;
  streak: number;
  turboLevel: number;
  stashes: number[];
  stunts: number[];
}

function loadRpSave(): Partial<RpSavedState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<RpSavedState>;
  } catch {
    return {};
  }
}

function saveRpState(state: RpSavedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function getDistrictAt(x: number, z: number): string {
  if (x < -232) return 'LVIA Airport';
  if (x > 232) return 'Sandy Docks';
  if (z > 218) return 'Vespucci Beach';
  if (z < -232) return 'Voskwood Hills';
  if (x > 60 && z > 60) return 'Grove Park';
  if (x < -60 && z > 60) return 'Southside';
  if (x < -120) return 'West Vine';
  if (x > 120) return 'Eastside';
  return 'Downtown Vosk';
}

function createRunwayTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d3239';
  ctx.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 6500; i += 1) {
    const v = 36 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2);
  }
  ctx.fillStyle = '#e5e9ed';
  // Threshold piano keys
  for (let i = 0; i < 8; i += 1) {
    const px = 42 + i * 56;
    ctx.fillRect(px, 28, 32, 82);
    ctx.fillRect(px, 914, 32, 82);
  }
  // Edge lines
  ctx.fillRect(16, 0, 8, 1024);
  ctx.fillRect(488, 0, 8, 1024);
  // Dashed centerline
  for (let y = 135; y < 880; y += 68) {
    ctx.fillRect(249, y, 14, 42);
  }
  // Touchdown zone bars
  ctx.fillRect(96, 175, 58, 16);
  ctx.fillRect(358, 175, 58, 16);
  ctx.fillRect(96, 830, 58, 16);
  ctx.fillRect(358, 830, 58, 16);
  ctx.fillStyle = 'rgba(20,22,25,0.42)';
  ctx.fillRect(160, 150, 192, 140);
  ctx.fillRect(160, 730, 192, 140);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('27L', 256, 165);
  ctx.save();
  ctx.translate(256, 858);
  ctx.rotate(Math.PI);
  ctx.fillText('09R', 0, 0);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContainerTex(baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 8; x < 248; x += 10) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, 6, 4, 116);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 4, 6, 2, 116);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('VOSK LINE', 20, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRealisticFerrisWheel(x: number, z: number, bulbMat: THREE.MeshStandardMaterial) {
  const g = new THREE.Group();
  g.position.set(x, 0.9, z);
  const steelMat = new THREE.MeshStandardMaterial({ color: '#d4dce3', roughness: 0.38, metalness: 0.65 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72 });

  // A-frame support legs
  [-4.4, 4.4].forEach((sz) => {
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 24, 8), darkSteel);
    l1.position.set(-4.8, 11.4, sz);
    l1.rotation.z = -0.22;
    const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 24, 8), darkSteel);
    l2.position.set(4.8, 11.4, sz);
    l2.rotation.z = 0.22;
    l1.castShadow = l2.castShadow = true;
    g.add(l1, l2);
  });

  const wheel = new THREE.Group();
  wheel.position.y = 22.5;
  [-1.8, 1.8].forEach((rz) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.38, 10, 40), steelMat);
    rim.position.z = rz;
    wheel.add(rim);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.22, 8, 32), steelMat);
    innerRim.position.z = rz;
    wheel.add(innerRim);
  });

  const gondolaColors = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2'];
  const pods: THREE.Group[] = [];
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 30.2, 6), steelMat);
    spoke.rotation.z = ang;
    wheel.add(spoke);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), bulbMat);
    bulb.position.set(Math.cos(ang) * 15.2, Math.sin(ang) * 15.2, 2.2);
    wheel.add(bulb);

    const podWrap = new THREE.Group();
    podWrap.position.set(Math.cos(ang) * 15.2, Math.sin(ang) * 15.2, 0);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.2, 2.5),
      new THREE.MeshStandardMaterial({ color: gondolaColors[i % gondolaColors.length], roughness: 0.36, metalness: 0.25 })
    );
    cabin.position.y = -1.1;
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(2.18, 0.85, 2.58),
      new THREE.MeshStandardMaterial({ color: '#1e2c3a', roughness: 0.12, metalness: 0.8 })
    );
    glass.position.y = -0.85;
    podWrap.add(cabin, glass);
    wheel.add(podWrap);
    pods.push(podWrap);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 9.6, 16), darkSteel);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  g.add(wheel);
  return { group: g, wheel, pods };
}

function buildRealisticJetliner(x: number, y: number, z: number, yaw: number, liveryHex = '#1d4ed8'): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#e6eaef', roughness: 0.26, metalness: 0.35 });
  const liveryMat = new THREE.MeshStandardMaterial({ color: liveryHex, roughness: 0.32, metalness: 0.28 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#13212e', roughness: 0.08, metalness: 0.9 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.8 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 30, 18), whiteMat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 4.2;
  body.castShadow = true;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12), whiteMat);
  nose.scale.set(1, 1, 1.95);
  nose.position.set(0, 4.2, 15);
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 1.8), glassMat);
  cockpit.position.set(0, 5.1, 16.4);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7.2, 16), whiteMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.set(0, 4.2, -18.5);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34, 0.48, 6.2), whiteMat);
  wing.position.set(0, 3.6, 1.0);
  wing.castShadow = true;
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.8, 5.6), liveryMat);
  tailFin.position.set(0, 8.2, -16.8);
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.34, 3.2), whiteMat);
  hStab.position.set(0, 4.4, -17.4);
  [-7.2, 7.2].forEach((ex) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.95, 4.2, 12), metalMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(ex, 2.5, 2.6);
    g.add(pod);
  });
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.24, 2.24, 28, 16), liveryMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = 3.8;
  stripe.scale.set(1.01, 1, 0.25);
  g.add(body, nose, cockpit, tailCone, wing, tailFin, hStab, stripe);
  return g;
}

function buildDetailedGantryCrane(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const steelMat = new THREE.MeshStandardMaterial({ color: '#c2571a', roughness: 0.48, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.6 });
  [
    [-8.5, -6],
    [8.5, -6],
    [-8.5, 6],
    [8.5, 6],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.25, 32, 1.25), steelMat);
    leg.position.set(lx, 16, lz);
    leg.castShadow = true;
    g.add(leg);
  });
  const cross = new THREE.Mesh(new THREE.BoxGeometry(18.5, 1.4, 13.2), steelMat);
  cross.position.set(0, 14, 0);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(58, 2.1, 3.8), steelMat);
  boom.position.set(18, 32, 0);
  boom.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.4), darkMat);
  cab.position.set(22, 29.8, 0);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 12, 6), darkMat);
  cable.position.set(36, 25, 0);
  const spreader = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 4.4), darkMat);
  spreader.position.set(36, 19, 0);
  g.add(cross, boom, cab, cable, spreader);
  return g;
}

function buildVoskwoodHillSign(): THREE.Group {
  const g = new THREE.Group();
  const letters = 'VOSKWOOD';
  const mat = new THREE.MeshStandardMaterial({ color: '#e6eaef', roughness: 0.58 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });
  for (let i = 0; i < letters.length; i += 1) {
    const lx = (i - (letters.length - 1) / 2) * 16;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11, 1.0), frameMat);
    pole.position.set(lx, 19, -278);
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#edf1f5';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 96px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letters[i], 64, 68);
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 11.5, 1.4),
      [mat, mat, mat, mat, new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canvas), roughness: 0.55 }), mat]
    );
    plate.position.set(lx, 26.5, -278);
    plate.castShadow = true;
    g.add(pole, plate);
  }
  return g;
}

function buildCashStashMesh(): THREE.Group {
  const g = new THREE.Group();
  const caseMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.95, 0.42),
    new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#059669',
      emissiveIntensity: 0.5,
      metalness: 0.45,
      roughness: 0.3,
    })
  );
  caseMesh.position.y = 1.4;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 1.65, 24),
    new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide, transparent: true, opacity: 0.68 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  g.add(caseMesh, ring);
  return g;
}

function buildLightBar(kind: 'police' | 'ems' | 'taxi'): {
  group: THREE.Group;
  redMat: THREE.MeshBasicMaterial;
  blueMat: THREE.MeshBasicMaterial;
} {
  const g = new THREE.Group();
  g.position.set(0, 1.88, -0.05);
  const redMat = new THREE.MeshBasicMaterial({ color: kind === 'taxi' ? '#facc15' : '#ef4444' });
  const blueMat = new THREE.MeshBasicMaterial({ color: kind === 'police' ? '#3b82f6' : kind === 'ems' ? '#f8fafc' : '#facc15' });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 0.36), new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.3 }));
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.3), redMat);
  left.position.set(-0.34, 0.12, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.3), blueMat);
  right.position.set(0.34, 0.12, 0);
  g.add(base, left, right);
  return { group: g, redMat, blueMat };
}

export function createCityRpRuntime(
  shadowTex: THREE.CanvasTexture,
  selfOutfitId: WorldOutfitId,
  maxAniso: number,
  initialTod: TimeOfDayId = 'golden'
): CityRpRuntime {
  const group = new THREE.Group();
  const saved = loadRpSave();
  let currentTod: TimeOfDayId = initialTod;
  const initCfg = TIME_OF_DAY_PRESETS[currentTod];

  const grassPbr = createNaturalTerrainTex(maxAniso, 56);
  const asphaltPbr = createWeatheredAsphaltTex(maxAniso, 28, 28);
  const sidewalkPbr = createConcretePaverTex(maxAniso, 34);
  const sandPbr = createCoastalSandTex(maxAniso, 26);
  const oceanWater: RealisticWaterMaterial = createRealisticWaterMaterial(currentTod, 0.045, 0.18);
  const runwayTex = createRunwayTex(maxAniso);

  const cityLampMat = new THREE.MeshStandardMaterial({
    color: '#fff1d0',
    emissive: '#ffd285',
    emissiveIntensity: initCfg.lampGlow,
    roughness: 0.25,
  });
  const ferrisBulbMat = new THREE.MeshStandardMaterial({
    color: '#ffe8a3',
    emissive: '#ffbb55',
    emissiveIntensity: initCfg.lampGlow * 1.1 + 0.3,
    roughness: 0.2,
  });
  const buildingFacadeMats: THREE.MeshStandardMaterial[] = [];
  const buildingBeaconMats: THREE.MeshBasicMaterial[] = [];
  const facadeTexPairs: Array<{ dispose: () => void }> = [];

  // MASSIVE 1600×1600 coastal terrain + Downtown concrete slab
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    new THREE.MeshStandardMaterial({
      map: grassPbr.map,
      bumpMap: grassPbr.bump,
      bumpScale: 0.28,
      roughness: 0.95,
    })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.08;
  terrain.receiveShadow = true;
  group.add(terrain);

  const cityPad = new THREE.Mesh(
    new THREE.BoxGeometry(446, 0.22, 446),
    new THREE.MeshStandardMaterial({
      map: sidewalkPbr.map,
      bumpMap: sidewalkPbr.bump,
      bumpScale: 0.15,
      roughness: 0.86,
    })
  );
  cityPad.position.set(0, -0.04, 0);
  cityPad.receiveShadow = true;
  group.add(cityPad);

  // Outer 4-Lane Ring Highway Boulevard (±246) + Concrete Median Barriers
  const highwayMat = new THREE.MeshStandardMaterial({
    map: asphaltPbr.map,
    bumpMap: asphaltPbr.bump,
    bumpScale: 0.14,
    roughnessMap: asphaltPbr.roughness,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: '#e0b857' });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: '#dce2e8' });
  const barrierMat = new THREE.MeshStandardMaterial({ color: '#8a929c', roughness: 0.88 });
  const hwySpan = RP_HIGHWAY_COORD * 2 + 22;

  [-RP_HIGHWAY_COORD, RP_HIGHWAY_COORD].forEach((c) => {
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(hwySpan, 22), highwayMat);
    ew.rotation.x = -Math.PI / 2; ew.position.set(0, 0.052, c); ew.receiveShadow = true;
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(22, hwySpan), highwayMat);
    ns.rotation.x = -Math.PI / 2; ns.position.set(c, 0.052, 0); ns.receiveShadow = true;
    const ewLineL = new THREE.Mesh(new THREE.PlaneGeometry(hwySpan - 12, 0.28), yellowLineMat);
    ewLineL.rotation.x = -Math.PI / 2; ewLineL.position.set(0, 0.072, c - 0.35);
    const ewLineR = new THREE.Mesh(new THREE.PlaneGeometry(hwySpan - 12, 0.28), yellowLineMat);
    ewLineR.rotation.x = -Math.PI / 2; ewLineR.position.set(0, 0.072, c + 0.35);
    const nsLineL = new THREE.Mesh(new THREE.PlaneGeometry(0.28, hwySpan - 12), yellowLineMat);
    nsLineL.rotation.x = -Math.PI / 2; nsLineL.position.set(c - 0.35, 0.072, 0);
    const nsLineR = new THREE.Mesh(new THREE.PlaneGeometry(0.28, hwySpan - 12), yellowLineMat);
    nsLineR.rotation.x = -Math.PI / 2; nsLineR.position.set(c + 0.35, 0.072, 0);
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(hwySpan, 0.45, 0.55), barrierMat);
    shoulder.position.set(0, 0.22, c + (c > 0 ? 11.2 : -11.2));
    group.add(ew, ns, ewLineL, ewLineR, nsLineL, nsLineR, shoulder);
  });

  // 7×7 Grand City Street Grid + Double Yellow Centerlines
  RP_ROAD_COORDS.forEach((coord) => {
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(RP_ROAD_WIDTH, 492), highwayMat);
    ns.rotation.x = -Math.PI / 2; ns.position.set(coord, 0.058, 0); ns.receiveShadow = true;
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(492, RP_ROAD_WIDTH), highwayMat);
    ew.rotation.x = -Math.PI / 2; ew.position.set(0, 0.06, coord); ew.receiveShadow = true;
    const nsLine1 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 488), yellowLineMat);
    nsLine1.rotation.x = -Math.PI / 2; nsLine1.position.set(coord - 0.24, 0.076, 0);
    const nsLine2 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 488), yellowLineMat);
    nsLine2.rotation.x = -Math.PI / 2; nsLine2.position.set(coord + 0.24, 0.076, 0);
    const ewLine1 = new THREE.Mesh(new THREE.PlaneGeometry(488, 0.24), yellowLineMat);
    ewLine1.rotation.x = -Math.PI / 2; ewLine1.position.set(0, 0.076, coord - 0.24);
    const ewLine2 = new THREE.Mesh(new THREE.PlaneGeometry(488, 0.24), yellowLineMat);
    ewLine2.rotation.x = -Math.PI / 2; ewLine2.position.set(0, 0.076, coord + 0.24);
    group.add(ns, ew, nsLine1, nsLine2, ewLine1, ewLine2);
  });

  // Instanced crosswalk stripes & stop bars across all 49 intersections
  const cwGeo = new THREE.PlaneGeometry(0.9, 2.5);
  cwGeo.rotateX(-Math.PI / 2);
  const cwMesh = new THREE.InstancedMesh(cwGeo, whiteLineMat, 49 * 5 * 2);
  const cwDummy = new THREE.Object3D();
  let cwIdx = 0;
  RP_ROAD_COORDS.forEach((rx) => {
    RP_ROAD_COORDS.forEach((rz) => {
      for (let s = -4.4; s <= 4.4; s += 2.2) {
        cwDummy.position.set(rx + s, 0.079, rz + RP_ROAD_WIDTH / 2 + 1.5);
        cwDummy.rotation.set(0, 0, 0);
        cwDummy.updateMatrix();
        cwMesh.setMatrixAt(cwIdx++, cwDummy.matrix);
        cwDummy.position.set(rx + RP_ROAD_WIDTH / 2 + 1.5, 0.079, rz + s);
        cwDummy.rotation.set(0, Math.PI / 2, 0);
        cwDummy.updateMatrix();
        cwMesh.setMatrixAt(cwIdx++, cwDummy.matrix);
      }
    });
  });
  cwMesh.instanceMatrix.needsUpdate = true;
  cwMesh.computeBoundingSphere();
  group.add(cwMesh);

  // Realistic Overhead Traffic Signal Gantries (Red / Amber / Green phases obeyed by AI traffic!)
  const poleMat = new THREE.MeshStandardMaterial({ color: '#272e38', roughness: 0.44, metalness: 0.72 });
  const trafficLights: Array<{
    x: number;
    z: number;
    r: THREE.MeshBasicMaterial;
    y: THREE.MeshBasicMaterial;
    g: THREE.MeshBasicMaterial;
    phase: number;
    ewGreen: boolean;
  }> = [];
  [-120, 0, 120].forEach((rx, idx) => {
    [-120, 0, 120].forEach((rz, jdx) => {
      const px = rx + RP_ROAD_WIDTH / 2 + 1.8;
      const pz = rz + RP_ROAD_WIDTH / 2 + 1.8;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 8.2, 8), poleMat);
      p.position.set(px, 4.1, pz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 0.22), poleMat);
      arm.position.set(px - 3.3, 7.9, pz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.85, 0.68), poleMat);
      box.position.set(px - 5.2, 7.2, pz);
      const rMat = new THREE.MeshBasicMaterial({ color: '#ff2d2d' });
      const yMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
      const gMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
      const rl = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), rMat);
      rl.position.set(px - 5.2, 7.72, pz + 0.35);
      const yl = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), yMat);
      yl.position.set(px - 5.2, 7.2, pz + 0.35);
      const gl = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), gMat);
      gl.position.set(px - 5.2, 6.68, pz + 0.35);
      trafficLights.push({ x: rx, z: rz, r: rMat, y: yMat, g: gMat, phase: (idx + jdx) * 2.1, ewGreen: true });
      group.add(p, arm, box, rl, yl, gl);
    });
  });

  // 108 Instanced Streetlamps lining boulevards, highway & beach boardwalk
  const lampPos: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  for (let i = -210; i <= 210; i += 42) {
    lampPos.push({ x: i, y: 0, z: RP_HIGHWAY_COORD - 12.2, yaw: Math.PI / 2 });
    lampPos.push({ x: i, y: 0, z: -RP_HIGHWAY_COORD + 12.2, yaw: -Math.PI / 2 });
    lampPos.push({ x: RP_HIGHWAY_COORD - 12.2, y: 0, z: i, yaw: 0 });
    lampPos.push({ x: -RP_HIGHWAY_COORD + 12.2, y: 0, z: i, yaw: Math.PI });
  }
  [-120, 0, 120].forEach((c) => {
    for (let s = -150; s <= 150; s += 60) {
      lampPos.push({ x: c + 8.8, y: 0, z: s + 28, yaw: 0 });
      lampPos.push({ x: s + 28, y: 0, z: c + 8.8, yaw: -Math.PI / 2 });
    }
  });
  group.add(createInstancedStreetlamps(lampPos, cityLampMat));

  // ---- DISTRICT 1: VESPUCCI BEACH, ANIMATED FRESNEL OCEAN & DEL PERRO PIER ----
  const beach = new THREE.Mesh(
    new THREE.BoxGeometry(1240, 0.28, 78),
    new THREE.MeshStandardMaterial({
      map: sandPbr.map,
      bumpMap: sandPbr.bump,
      bumpScale: 0.16,
      roughness: 0.94,
    })
  );
  beach.position.set(0, -0.02, 294);
  beach.receiveShadow = true;
  group.add(beach);

  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2400, 920), oceanWater.material);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.2, 760);
  group.add(ocean);

  const eastBay = new THREE.Mesh(new THREE.PlaneGeometry(920, 1600), oceanWater.material);
  eastBay.rotation.x = -Math.PI / 2;
  eastBay.position.set(820, -0.2, 60);
  group.add(eastBay);

  // Del Perro Timber Pier with pilings, guard railings & upgraded Ferris Wheel
  const pierMat = new THREE.MeshStandardMaterial({ color: '#785a3e', roughness: 0.9 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(22, 0.85, 138), pierMat);
  pier.position.set(0, 0.55, 336);
  pier.castShadow = true;
  pier.receiveShadow = true;
  group.add(pier);
  [-9.5, 9.5].forEach((rx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 138), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 }));
    rail.position.set(rx, 1.55, 336);
    group.add(rail);
    for (let pz = 285; pz <= 398; pz += 18) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 8), pierMat);
      piling.position.set(rx, -0.6, pz);
      group.add(piling);
    }
  });
  const ferris = buildRealisticFerrisWheel(0, 368, ferrisBulbMat);
  group.add(ferris.group);

  // Lifeguard towers & beach umbrellas
  [-175, -90, 90, 175].forEach((ux, i) => {
    const tower = new THREE.Group();
    tower.position.set(ux, 0, 294);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.8, 3.6), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 }));
    legs.position.y = 1.9;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.8, 4.0), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#1d4ed8' : '#b91c1c', roughness: 0.52 }));
    cabin.position.y = 4.9;
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 4.8), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.6 }));
    roof.position.y = 6.5;
    tower.add(legs, cabin, roof);
    group.add(tower);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.4, 6), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
    pole.position.set(ux + 16, 1.7, 306);
    const top = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.15, 10), new THREE.MeshStandardMaterial({ color: ['#b91c1c', '#d97706', '#0f766e', '#1d4ed8'][i], roughness: 0.75 }));
    top.position.set(ux + 16, 3.55, 306);
    group.add(pole, top);
  });

  // ---- DISTRICT 2: SCULPTED VOSKWOOD HILLS & OBSERVATORY ----
  const hillMat = new THREE.MeshStandardMaterial({ color: '#4d6541', roughness: 0.96 });
  [
    [-340, -370, 145, 58],
    [-210, -385, 130, 68],
    [-90, -370, 125, 56],
    [0, -365, 138, 62],
    [100, -372, 128, 54],
    [220, -385, 135, 66],
    [350, -368, 150, 52],
  ].forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 24, 14), hillMat);
    hill.position.set(hx, -hh * 0.18, hz);
    hill.scale.set(1.25, hh / hr, 0.85);
    hill.receiveShadow = true;
    group.add(hill);
  });
  group.add(buildVoskwoodHillSign());
  const obsBase = new THREE.Mesh(
    new THREE.BoxGeometry(48, 11, 22),
    new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.62 })
  );
  obsBase.position.set(0, 18, -326);
  const obsDome = new THREE.Mesh(
    new THREE.SphereGeometry(13.5, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#e6eaef', roughness: 0.34, metalness: 0.2 })
  );
  obsDome.position.set(0, 23.5, -326);
  group.add(obsBase, obsDome);

  // ---- DISTRICT 3: WESTERN LVIA AIRPORT (EXTENDED RUNWAY, HANGARS, 2 JETLINERS, TOWER) ----
  const tarmac = new THREE.Mesh(
    new THREE.BoxGeometry(148, 0.16, 390),
    new THREE.MeshStandardMaterial({ color: '#39414a', roughness: 0.9 })
  );
  tarmac.position.set(-336, -0.02, 0);
  tarmac.receiveShadow = true;
  group.add(tarmac);
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 360),
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.84 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-348, 0.09, 0);
  group.add(runway);
  // Runway edge lighting
  const rwyLightMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  for (let lz = -165; lz <= 165; lz += 30) {
    [-22.5, 22.5].forEach((lx) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), rwyLightMat);
      b.position.set(-348 + lx, 0.25, lz);
      group.add(b);
    });
  }
  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 5.2, 36, 12), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.62 }));
  towerBase.position.set(-296, 18, 54);
  const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 6.0, 7.2, 10), new THREE.MeshStandardMaterial({ color: '#1b3b5a', roughness: 0.14, metalness: 0.78 }));
  towerCab.position.set(-296, 38.5, 54);
  const airportBeacon = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 5.4), new THREE.MeshBasicMaterial({ color: '#facc15' }));
  airportBeacon.position.set(-296, 43.2, 54);
  group.add(towerBase, towerCab, airportBeacon);
  group.add(buildRealisticJetliner(-318, 0, 82, 0.22, '#1d4ed8'));
  group.add(buildRealisticJetliner(-320, 0, -112, -0.35, '#b91c1c'));

  // Ambient overhead flying jetliner cruising across Los Vosk skies!
  const skyJet = buildRealisticJetliner(0, 125, -40, Math.PI / 2, '#0ea5e9');
  group.add(skyJet);

  // ---- DISTRICT 4: EASTERN SANDY DOCKS (3 CRANES, CONTAINERS, CARGO SHIP & CRUISING BOAT) ----
  const dockApron = new THREE.Mesh(
    new THREE.BoxGeometry(142, 0.22, 360),
    new THREE.MeshStandardMaterial({ color: '#4c545e', roughness: 0.9 })
  );
  dockApron.position.set(324, -0.02, 20);
  dockApron.receiveShadow = true;
  group.add(dockApron);
  group.add(buildDetailedGantryCrane(346, -68));
  group.add(buildDetailedGantryCrane(346, 20));
  group.add(buildDetailedGantryCrane(346, 108));
  const contColors = ['#8c2d2d', '#1e426e', '#a67b24', '#2d5c40', '#9a461e'];
  for (let i = 0; i < 20; i += 1) {
    const cx = 294 + (i % 2) * 16;
    const cz = -112 + Math.floor(i / 2) * 24;
    const stackH = i % 3 === 0 ? 3 : i % 2 === 0 ? 2 : 1;
    for (let h = 0; h < stackH; h += 1) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(11.8, 4.8, 5.2),
        new THREE.MeshStandardMaterial({ map: createContainerTex(contColors[(i + h) % contColors.length]), roughness: 0.68 })
      );
      box.position.set(cx, 2.4 + h * 4.8, cz);
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);
    }
  }
  const shipHull = new THREE.Mesh(new THREE.BoxGeometry(28, 10, 126), new THREE.MeshStandardMaterial({ color: '#6b1d1d', roughness: 0.72 }));
  shipHull.position.set(412, 3.2, 24);
  const shipDeck = new THREE.Mesh(new THREE.BoxGeometry(26, 1.2, 124), new THREE.MeshStandardMaterial({ color: '#333b45', roughness: 0.8 }));
  shipDeck.position.set(412, 8.6, 24);
  const shipBridge = new THREE.Mesh(new THREE.BoxGeometry(24, 19, 20), new THREE.MeshStandardMaterial({ color: '#dde3ea', roughness: 0.55 }));
  shipBridge.position.set(412, 18.2, -26);
  group.add(shipHull, shipDeck, shipBridge);

  // Ambient yacht cruising along Vespucci coastline
  const cruiseBoat = new THREE.Group();
  const cbHull = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.4, 16), new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.3 }));
  cbHull.position.y = 1.0;
  const cbDeck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 7.2), new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.16, metalness: 0.75 }));
  cbDeck.position.set(0, 3.0, -1.2);
  cruiseBoat.add(cbHull, cbDeck);
  cruiseBoat.position.set(140, 0.2, 420);
  group.add(cruiseBoat);

  // ---- MODERN MATTE HIGHWAY BILLBOARDS ----
  const billboards: Array<[number, number, number, string, string, string]> = [
    [0, -158, 0, 'VOSK TELECOM', '#0ea5e9', 'FIBER ACROSS LOS VOSK'],
    [-156, -70, Math.PI / 2, 'VOSK MOTORS', '#ea580c', 'FINANCING AVAILABLE'],
    [156, -70, -Math.PI / 2, 'LSPD RECRUIT', '#2563eb', 'SERVE THE CITY'],
    [0, 158, Math.PI, 'PACIFIC BANK', '#eab308', 'TRUST & SECURITY'],
  ];
  billboards.forEach(([bx, bz, ry, title, col, sub]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = ry;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 17, 8), poleMat);
    post.position.y = 8.5;
    const sTex = createArchitecturalSignTex(title, col, maxAniso, sub);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(22, 6.2, 0.8),
      new THREE.MeshStandardMaterial({ map: sTex, emissiveMap: sTex, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.45 })
    );
    board.position.y = 18.5;
    bg.add(post, board);
    group.add(bg);
  });

  // California Palms along Vespucci Beach & North Boulevard + Instanced Street Oaks
  for (let i = -220; i <= 220; i += 34) {
    group.add(buildCaliforniaPalm(i, 0, 266, 1.0 + (Math.abs(i) % 3) * 0.14, i));
    group.add(buildCaliforniaPalm(i + 14, 0, -218, 0.96, i + 7));
  }
  const cityOakTransforms: Array<{ x: number; y: number; z: number; scale: number; yaw: number; tint: string }> = [];
  for (let i = -180; i <= 180; i += 60) {
    if (i === 0) continue;
    cityOakTransforms.push({ x: i + 18, y: 0, z: 152, scale: 0.95, yaw: i, tint: '#4b6c39' });
    cityOakTransforms.push({ x: i - 18, y: 0, z: -152, scale: 0.92, yaw: -i, tint: '#52733e' });
    cityOakTransforms.push({ x: i + 20, y: 0, z: 96, scale: 0.85, yaw: i * 0.7, tint: '#486636' });
  }
  group.add(createInstancedBroadleafForest(cityOakTransforms));

  // ---- SOLID COLLIDERS + ALL 16 MULTI-PART REALISTIC POI BUILDINGS ----
  const colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  const poiRingMats = new Map<string, THREE.MeshBasicMaterial>();
  RP_LOCATIONS.forEach((loc) => {
    const built = buildRealisticBuilding({
      x: loc.x,
      z: loc.z,
      w: loc.w,
      d: loc.d,
      h: loc.h,
      bodyHex: loc.bodyHex,
      trimHex: loc.trimHex,
      style: loc.style ?? 'commercial',
      maxAniso,
      windowGlow: initCfg.windowGlow,
      withSignage: { label: loc.label, color: loc.trimHex },
      withHelipad: loc.id === 'maze_tower' || loc.id === 'hospital',
    });
    group.add(built.group);
    buildingFacadeMats.push(...built.facadeMats);
    if (built.beaconMat) buildingBeaconMats.push(built.beaconMat);
    facadeTexPairs.push(...built.textures);

    const padMat = new THREE.MeshBasicMaterial({
      color: loc.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.6, 32), padMat);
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

  // Downtown Central Fountain Plaza at (-30, -90)
  const fountain = new THREE.Group();
  fountain.position.set(-30, 0, -90);
  const fBasin = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.1, 1.3, 32), new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.65 }));
  fBasin.position.y = 0.65;
  const fWater = new THREE.Mesh(new THREE.CircleGeometry(7.6, 32), oceanWater.material);
  fWater.rotation.x = -Math.PI / 2;
  fWater.position.y = 1.25;
  const fSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 5.2, 16), new THREE.MeshStandardMaterial({ color: '#b0b7c0', roughness: 0.55 }));
  fSpire.position.y = 3.1;
  fountain.add(fBasin, fWater, fSpire);
  group.add(fountain);

  // Grove Park Basketball Court at (90, 90)
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 18),
    new THREE.MeshStandardMaterial({ color: '#8f3f26', roughness: 0.88 })
  );
  court.rotation.x = -Math.PI / 2;
  court.position.set(90, 0.09, 90);
  const courtLine = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.9, 28),
    new THREE.MeshBasicMaterial({ color: '#e5e7eb', side: THREE.DoubleSide })
  );
  courtLine.rotation.x = -Math.PI / 2;
  courtLine.position.set(90, 0.1, 90);
  group.add(court, courtLine);

  // Realistic Skyline & Suburban Filler Architecture (26 multi-part towers/blocks!)
  const fillerSpecs: Array<[number, number, string, string, number, number, number, 'glass' | 'brick' | 'commercial' | 'industrial']> = [
    [-90, -90, '#2c3d52', '#38bdf8', 32, 28, 48, 'glass'],
    [90, -90, '#263645', '#10b981', 32, 26, 56, 'glass'],
    [-150, -90, '#7c4c3e', '#d97706', 30, 26, 28, 'brick'],
    [150, -90, '#2e3440', '#ec4899', 30, 28, 42, 'glass'],
    [-150, -30, '#8d969e', '#ea580c', 28, 24, 20, 'commercial'],
    [150, -30, '#4f5a66', '#06b6d4', 32, 26, 26, 'industrial'],
    [-30, 90, '#967c6a', '#f97316', 26, 22, 16, 'brick'],
    [30, 90, '#8c8678', '#38bdf8', 26, 22, 21, 'commercial'],
    [-150, 90, '#7d6255', '#38bdf8', 28, 22, 18, 'brick'],
    [150, 90, '#8a5d52', '#f59e0b', 28, 22, 16, 'brick'],
    [-90, -150, '#1c2b3d', '#38bdf8', 32, 26, 68, 'glass'],
    [-30, -150, '#263447', '#ec4899', 30, 24, 74, 'glass'],
    [30, -150, '#2f3d4f', '#facc15', 30, 24, 62, 'glass'],
    [90, -150, '#1f2d3b', '#22c55e', 32, 26, 54, 'glass'],
    [-150, -150, '#6e493b', '#fb923c', 26, 24, 24, 'brick'],
    [150, -150, '#3e4652', '#0ea5e9', 28, 24, 34, 'industrial'],
    [-90, 150, '#8f7d6c', '#22c55e', 24, 20, 13, 'brick'],
    [-30, 150, '#9e978b', '#0284c7', 26, 22, 15, 'commercial'],
    [30, 150, '#8c96a0', '#f43f5e', 26, 22, 17, 'commercial'],
    [90, 150, '#737d6b', '#0d9488', 26, 22, 14, 'brick'],
    [-150, 150, '#917f78', '#eab308', 26, 22, 15, 'commercial'],
    [150, 150, '#5a626b', '#7c3aed', 28, 22, 21, 'industrial'],
    [-212, -90, '#2b394a', '#38bdf8', 22, 22, 34, 'glass'],
    [212, -90, '#2e3842', '#f59e0b', 22, 22, 32, 'glass'],
    [-212, 90, '#6c5a4f', '#ea580c', 22, 20, 18, 'brick'],
    [212, 90, '#4c545e', '#0ea5e9', 22, 20, 22, 'industrial'],
  ];
  fillerSpecs.forEach(([bx, bz, baseHex, trimHex, w, d, h, st]) => {
    const built = buildRealisticBuilding({
      x: bx,
      z: bz,
      w,
      d,
      h,
      bodyHex: baseHex,
      trimHex,
      style: st,
      maxAniso,
      windowGlow: initCfg.windowGlow,
    });
    group.add(built.group);
    buildingFacadeMats.push(...built.facadeMats);
    if (built.beaconMat) buildingBeaconMats.push(built.beaconMat);
    facadeTexPairs.push(...built.textures);
    colliders.push({ minX: bx - w / 2 - 0.9, maxX: bx + w / 2 + 0.9, minZ: bz - d / 2 - 0.9, maxZ: bz + d / 2 + 0.9 });
  });

  // ---- 10 STUNT RAMPS ----
  const stuntRamps: RpRampDef[] = [
    { x: -348, z: -40, yaw: 0, halfW: 6, length: 14, height: 4.8, cleared: false },
    { x: -348, z: 40, yaw: Math.PI, halfW: 6, length: 14, height: 4.8, cleared: false },
    { x: 0, z: RP_HIGHWAY_COORD, yaw: Math.PI / 2, halfW: 5.5, length: 13, height: 4.2, cleared: false },
    { x: RP_HIGHWAY_COORD, z: -60, yaw: 0, halfW: 5.5, length: 13, height: 4.0, cleared: false },
    { x: -RP_HIGHWAY_COORD, z: 120, yaw: 0, halfW: 5.5, length: 13, height: 4.2, cleared: false },
    { x: 120, z: RP_HIGHWAY_COORD, yaw: -Math.PI / 2, halfW: 5.5, length: 13, height: 4.2, cleared: false },
    { x: 0, z: -180, yaw: Math.PI / 2, halfW: 5.5, length: 13, height: 4.0, cleared: false },
    { x: 288, z: 96, yaw: 0, halfW: 5.5, length: 13, height: 4.2, cleared: false },
    { x: 120, z: -RP_HIGHWAY_COORD, yaw: Math.PI / 2, halfW: 5.5, length: 13, height: 4.2, cleared: false },
    { x: -120, z: -RP_HIGHWAY_COORD, yaw: -Math.PI / 2, halfW: 5.5, length: 13, height: 4.2, cleared: false },
  ];
  const rampMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72, metalness: 0.25 });
  const rampLipMat = new THREE.MeshStandardMaterial({ color: '#e5a93c', roughness: 0.42 });
  stuntRamps.forEach((rm, idx) => {
    const grp = new THREE.Group();
    grp.position.set(rm.x, 0, rm.z);
    grp.rotation.y = rm.yaw;
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(rm.halfW * 2, 0.65, rm.length), rampMat);
    const slope = Math.atan2(rm.height, rm.length);
    wedge.position.set(0, rm.height / 2, 0);
    wedge.rotation.x = -slope;
    wedge.castShadow = true;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(rm.halfW * 2, 0.18, 0.6), rampLipMat);
    lip.position.set(0, rm.height, rm.length / 2);
    grp.add(wedge, lip);
    group.add(grp);
    if (saved.stunts?.includes(idx)) rm.cleared = true;
  });

  // ---- 22 HIDDEN CASH STASH BRIEFCASE COLLECTIBLES ----
  const stashCoords: Array<[number, number]> = [
    [-12, -45], [52, -110], [-65, -135], [120, -108], [175, -15], [-175, -45],
    [-110, 118], [45, 118], [108, 92], [175, 118], [0, 330], [-115, 290],
    [130, 290], [-305, -120], [-320, 120], [285, -72], [285, 118], [0, -275],
    [-212, 0], [212, 0], [-180, -180], [180, 180],
  ];
  const stashes: RpStash[] = stashCoords.map(([sx, sz], idx) => {
    const mesh = buildCashStashMesh();
    mesh.position.set(sx, 0, sz);
    const collected = Boolean(saved.stashes?.includes(idx));
    if (collected) mesh.visible = false;
    group.add(mesh);
    return { x: sx, z: sz, collected, mesh };
  });

  // ---- MISSION / WAYPOINT GOLDEN BEACON + 3D GPS CHEVRON ARROW ----
  const beaconMesh = new THREE.Mesh(
    new THREE.RingGeometry(4.0, 5.2, 32),
    new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  beaconMesh.rotation.x = -Math.PI / 2;
  beaconMesh.visible = false;
  group.add(beaconMesh);
  const beaconCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 38, 12),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.28 })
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

  // ---- 28 ALIVE VEHICLES (Smart Traffic obeying Red Lights + Police + Taxi + EMS + Highway + Parked) ----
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
    // Subtle front headlight glow discs (bright at Sunset/Night!)
    const headlightGlowMat = new THREE.MeshBasicMaterial({
      color: '#fff4d6',
      transparent: true,
      opacity: currentTod === 'night' ? 0.92 : currentTod === 'sunset' ? 0.65 : 0.2,
    });
    [-0.65, 0.65].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.22), headlightGlowMat);
      hl.position.set(hx, 0.72, 2.28);
      rig.chassis.add(hl);
    });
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
      headlightGlowMat,
      sirenOn: false,
      chasePlayer: false,
      braking: false,
    };
    vehicles.push(v);
    return v;
  };

  for (let i = 0; i < 24; i += 1) {
    const isHwy = i >= 16;
    if (isHwy) {
      const ha = ((i - 16) / 8) * Math.PI * 2;
      const hx = Math.cos(ha) * RP_HIGHWAY_COORD;
      const hz = Math.sin(ha) * RP_HIGHWAY_COORD;
      createRpVehicle(
        i % 2 === 0 ? 'Highway GT' : 'Baja Runner',
        i % 2 === 0 ? 'sports' : 'civilian',
        i % 2 === 0 ? 'gt' : 'buggy',
        THREE.MathUtils.clamp(hx, -RP_HIGHWAY_COORD, RP_HIGHWAY_COORD),
        THREE.MathUtils.clamp(hz, -RP_HIGHWAY_COORD, RP_HIGHWAY_COORD),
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
    const along = -160 + ((i * 43) % 320);
    const x = axis === 'x' ? along : laneCoord;
    const z = axis === 'x' ? laneCoord : along;
    const yaw = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI;
    if (i < 4) {
      createRpVehicle('LSPD Cruiser', 'police', 'muscle', x, z, yaw, '#111827', true, false, { axis, dir, laneCoord });
    } else if (i === 4 || i === 5 || i === 6) {
      createRpVehicle('Vosk Cab', 'taxi', 'gt', x, z, yaw, '#e0a81b', true, false, { axis, dir, laneCoord });
    } else if (i === 7 || i === 8) {
      createRpVehicle('EMS Rescue', 'ems', 'pickup', x, z, yaw, '#e6eaef', true, false, { axis, dir, laneCoord });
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
  createRpVehicle('Vosk Banshee GT', 'sports', 'gt', -14, -6, Math.PI / 2, '#99281d', false, true);
  createRpVehicle('LSPD Interceptor', 'police', 'muscle', -38, -12, 0, '#0f172a', false, true);
  createRpVehicle('Vosk Cab #07', 'taxi', 'gt', -30, 44, Math.PI, '#e0a81b', false, true);
  createRpVehicle('Baja Trophy Truck', 'sports', 'buggy', -288, -12, Math.PI / 2, '#9a461e', false, true);

  // ---- 46 WALKING PEDESTRIANS ----
  const peds: RpPedestrian[] = [];
  for (let i = 0; i < 46; i += 1) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const roadCenter = RP_ROAD_COORDS[i % RP_ROAD_COORDS.length];
    const sidewalkOffset = (i % 3 === 0 ? 1 : -1) * (RP_ROAD_WIDTH / 2 + 2.5);
    const sidewalkCoord = roadCenter + sidewalkOffset;
    const along = -165 + ((i * 31) % 330);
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
      speed: 2.2 + Math.random() * 1.1,
      axis,
      dir,
      turnCooldown: 1 + Math.random() * 3,
      fleeTimer: 0,
    });
  }

  // ---- PERSISTENT RP GAME STATE ----
  let cash = typeof saved.cash === 'number' ? saved.cash : 1500;
  let bank = typeof saved.bank === 'number' ? saved.bank : 5000;
  let xp = typeof saved.xp === 'number' ? saved.xp : 0;
  let health = 100;
  let armor = 50;
  let fuel = 100;
  let turboLevel = typeof saved.turboLevel === 'number' ? saved.turboLevel : 1;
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
  let missionsCompleted = typeof saved.missionsCompleted === 'number' ? saved.missionsCompleted : 0;
  let streak = typeof saved.streak === 'number' ? saved.streak : 0;
  let bannerSeq = 1;
  let statusBanner: { id: number; text: string; color: string; expiresAt: number } | null = null;
  const setBanner = (text: string, color = '#facc15', dur = 3200) => {
    statusBanner = { id: bannerSeq++, text, color, expiresAt: performance.now() + dur };
  };
  void selfOutfitId;

  const persistProgress = () => {
    saveRpState({
      cash,
      bank,
      xp,
      missionsCompleted,
      streak,
      turboLevel,
      stashes: stashes.map((s, i) => (s.collected ? i : -1)).filter((i) => i >= 0),
      stunts: stuntRamps.map((r, i) => (r.cleared ? i : -1)).filter((i) => i >= 0),
    });
  };

  const applyTimeOfDay: CityRpRuntime['applyTimeOfDay'] = (tod) => {
    currentTod = tod;
    const cfg = TIME_OF_DAY_PRESETS[tod];
    oceanWater.applyPreset(cfg);
    cityLampMat.emissiveIntensity = cfg.lampGlow;
    ferrisBulbMat.emissiveIntensity = cfg.lampGlow * 1.1 + 0.35;
    buildingFacadeMats.forEach((m) => {
      m.emissiveIntensity = cfg.windowGlow * 0.78;
    });
    const hlOpacity = tod === 'night' ? 0.94 : tod === 'sunset' ? 0.65 : tod === 'golden' ? 0.32 : 0.14;
    vehicles.forEach((v) => {
      if (v.headlightGlowMat) v.headlightGlowMat.opacity = hlOpacity;
    });
  };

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
    let bestD = 6.2;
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
      sports: { name: 'Vosk GT Coupe', vkind: 'sports', style: 'gt', paint: '#99281d' },
      muscle: { name: 'Widebody V8', vkind: 'sports', style: 'muscle', paint: '#1e293b' },
      pickup: { name: 'Baja 4x4 Truck', vkind: 'civilian', style: 'buggy', paint: '#8c2f39' },
      police: { name: 'LSPD Cruiser', vkind: 'police', style: 'muscle', paint: '#0f172a' },
      taxi: { name: 'Vosk Cab', vkind: 'taxi', style: 'gt', paint: '#e0a81b' },
      ems: { name: 'EMS Rescue', vkind: 'ems', style: 'pickup', paint: '#e6eaef' },
    };
    const spec = map[kind];
    createRpVehicle(spec.name, spec.vkind, spec.style, sx, sz, selfYaw, spec.paint, false, true);
    fuel = 100;
    setBanner(`Delivered ${spec.name}`, '#38bdf8');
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

  const bankAction: CityRpRuntime['bankAction'] = (action, amount, sound, onToast) => {
    const amt = Math.max(0, Math.floor(amount));
    if (amt <= 0) return;
    if (action === 'deposit') {
      const actual = Math.min(cash, amt);
      if (actual <= 0) { onToast('No cash to deposit', '#f59e0b'); return; }
      cash -= actual; bank += actual;
      sound(480, 740, 0.16, 0.05);
      setBanner(`Deposited $${actual.toLocaleString()} to bank`, '#10b981', 2600);
      persistProgress();
    } else {
      const actual = Math.min(bank, amt);
      if (actual <= 0) { onToast('Insufficient bank balance', '#ef4444'); return; }
      bank -= actual; cash += actual;
      sound(480, 620, 0.16, 0.05);
      setBanner(`Withdrew $${actual.toLocaleString()} cash`, '#38bdf8', 2600);
      persistProgress();
    }
  };

  const vehicleMod: CityRpRuntime['vehicleMod'] = (mod, colorHex, sound, onToast) => {
    if (!activeCar) { onToast('Enter a vehicle first', '#f59e0b'); return; }
    if (mod === 'repair') {
      if (cash >= 150) cash -= 150;
      fuel = 100; boostCharge = 100;
      sound(520, 880, 0.2, 0.06);
      setBanner('Vehicle repaired & refueled', '#10b981', 2400);
    } else if (mod === 'turbo') {
      if (turboLevel >= 3) { onToast('Turbo already max (Stage 3)', '#f59e0b'); return; }
      const cost = turboLevel * 850;
      if (cash + bank < cost) { onToast(`Need $${cost.toLocaleString()}`, '#ef4444'); return; }
      if (cash >= cost) cash -= cost; else { bank -= (cost - cash); cash = 0; }
      turboLevel += 1;
      sound(420, 1080, 0.28, 0.07);
      setBanner(`Turbo Upgrade → Stage ${turboLevel}`, '#a855f7', 3000);
      persistProgress();
    } else if (mod === 'paint' && colorHex) {
      activeCar.rig.chassis.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshPhysicalMaterial && o.material.clearcoat > 0.5 && o.material.opacity >= 0.99) {
          o.material.color.set(colorHex);
        }
      });
      sound(600, 840, 0.18, 0.05);
      setBanner('Custom respray applied', colorHex, 2200);
    }
  };

  const refuel: CityRpRuntime['refuel'] = (sound, onToast) => {
    if (cash >= 40) cash -= 40;
    fuel = 100;
    boostCharge = 100;
    sound(420, 680, 0.16, 0.05);
    setBanner('Tank full & nitro charged', '#38bdf8', 2200);
    onToast('Fuel 100% · Nitro 100%', '#38bdf8');
    persistProgress();
  };

  const interact: CityRpRuntime['interact'] = (selfPos, selfYawRef, sound, onToast, altAction = false) => {
    const poi = RP_LOCATIONS.find((l) => Math.hypot(selfPos.x - l.padX, selfPos.z - l.padZ) < 8.0);
    if (!poi) return;
    if (poi.id === 'bank') {
      cash += 2800; xp += 180; role = 'robber';
      sound(520, 980, 0.25, 0.08);
      raiseWanted(3, 'BANK HEIST (+$2,800)', onToast);
      persistProgress();
    } else if (poi.id === 'shop247') {
      if (altAction) {
        cash += 750; xp += 90; role = 'robber';
        sound(520, 880, 0.2, 0.07);
        raiseWanted(1, 'STORE ROBBERY (+$750)', onToast);
        persistProgress();
      } else if (cash >= 150) {
        cash -= 150; health = 100; armor = 100;
        sound(440, 720, 0.2, 0.07);
        setBanner('Medkit & Armor Full', '#10b981');
        persistProgress();
      } else onToast('Need $150', '#ef4444');
    } else if (poi.id === 'customs') {
      if (cash >= 300 || wantedStars === 0) {
        if (wantedStars > 0) cash -= 300;
        wantedStars = 0; wantedTimer = 0; fuel = 100; boostCharge = 100;
        if (activeCar) {
          const nextPaint = TRAFFIC_PAINTS[Math.floor(Math.random() * TRAFFIC_PAINTS.length)];
          vehicleMod('paint', nextPaint, sound, onToast);
        }
        sound(620, 920, 0.25, 0.07);
        setBanner('Repaired, Resprayed & Wanted Cleared', '#a855f7');
        persistProgress();
      } else onToast('Need $300', '#ef4444');
    } else if (poi.id === 'police') selectRole('police', selfPos, selfYawRef, onToast);
    else if (poi.id === 'hospital') { health = 100; selectRole('medic', selfPos, selfYawRef, onToast); }
    else if (poi.id === 'taxi') selectRole('taxi', selfPos, selfYawRef, onToast);
    else if (poi.id === 'dealership') spawnVehicle((['sports', 'muscle', 'pickup'] as const)[Math.floor(Math.random() * 3)], selfPos, selfYawRef.v, onToast);
    else if (poi.id === 'airport') spawnVehicle('pickup', selfPos, selfYawRef.v, onToast);
    else if (poi.id === 'gas') refuel(sound, onToast);
    else if (poi.id === 'apartment') {
      bank += cash; cash = 0; wantedStars = 0; wantedTimer = 0; health = 100;
      sound(440, 660, 0.22, 0.06);
      setBanner('Safe House: Cash Banked & Heat Cleared', '#06b6d4');
      persistProgress();
    } else if (poi.id === 'maze_tower') {
      startContract('maze-vip', sound, onToast);
    } else if (poi.id === 'docks') {
      startContract('harbor-contraband', sound, onToast);
    } else if (poi.id === 'warehouse') {
      cash += 900; xp += 120;
      sound(480, 860, 0.2, 0.07);
      setBanner('Eastside Cargo Bonus +$900', '#fb923c');
      persistProgress();
    } else if (poi.id === 'nightclub') {
      cash += 600; xp += 80;
      sound(520, 920, 0.2, 0.06);
      setBanner('Pulse Club VIP Cut +$600', '#ec4899');
      persistProgress();
    } else if (poi.id === 'pier' || poi.id === 'observatory') {
      cash += 500; health = 100; boostCharge = 100; fuel = 100; xp += 90;
      sound(520, 920, 0.2, 0.07);
      setBanner(`${poi.label} Bonus +$500`, poi.accent);
      persistProgress();
    }
  };

  const bribePolice: CityRpRuntime['bribePolice'] = (sound, onToast) => {
    if (wantedStars === 0) { onToast('No Wanted Stars', '#38bdf8'); return; }
    if (cash + bank < 500) { onToast('Need $500', '#ef4444'); return; }
    if (cash >= 500) cash -= 500; else { bank -= (500 - cash); cash = 0; }
    wantedStars = 0; wantedTimer = 0;
    sound(520, 780, 0.22, 0.06);
    setBanner('Wanted Cleared (-$500)', '#10b981');
    persistProgress();
  };

  const honk: CityRpRuntime['honk'] = (selfPos, sound) => {
    sound(260, 240, 0.18, 0.07, 'square');
    peds.forEach((p) => { if (Math.hypot(p.pos.x - selfPos.x, p.pos.z - selfPos.z) < 20) p.fleeTimer = 2.6; });
  };

  const toggleSiren: CityRpRuntime['toggleSiren'] = (onToast) => {
    if (!activeCar || (activeCar.kind !== 'police' && activeCar.kind !== 'ems')) return;
    activeCar.sirenOn = !activeCar.sirenOn;
    onToast(activeCar.sirenOn ? 'Siren ON' : 'Siren OFF', '#3b82f6');
  };

  const reset: CityRpRuntime['reset'] = (selfPos, selfYawRef) => {
    health = 100; armor = 50; fuel = 100;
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

    // Update realistic ocean shader, Ferris wheel (upright gondolas!), airport beacon, aircraft & boat!
    oceanWater.update(elapsed);
    ferris.wheel.rotation.z = elapsed * 0.2;
    ferris.pods.forEach((p) => { p.rotation.z = -ferris.wheel.rotation.z; });
    airportBeacon.rotation.y = elapsed * 2.2;
    skyJet.position.set(((elapsed * 38) % 1300) - 650, 128 + Math.sin(elapsed * 0.2) * 4, -65);
    cruiseBoat.position.set(Math.sin(elapsed * 0.08) * 260, 0.2 + Math.sin(elapsed * 1.4) * 0.16, 435);
    cruiseBoat.rotation.y = Math.cos(elapsed * 0.08) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    buildingBeaconMats.forEach((bm, idx) => {
      bm.color.set(Math.sin(elapsed * 3.1 + idx) > 0.3 ? '#ff3b30' : '#4a0c0a');
    });

    // Cycle 3-phase traffic lights (Green → Amber → Red)
    trafficLights.forEach((tl) => {
      const cyc = ((elapsed * 0.45 + tl.phase) % 10 + 10) % 10;
      const isGreen = cyc < 4.5;
      const isAmber = cyc >= 4.5 && cyc < 5.8;
      tl.ewGreen = isGreen || isAmber;
      tl.r.color.set(!isGreen && !isAmber ? '#ff2d2d' : '#3a0a0a');
      tl.y.color.set(isAmber ? '#fbbf24' : '#3a2a0a');
      tl.g.color.set(isGreen ? '#22c55e' : '#082c16');
    });

    if (bustedTimer > 0) {
      bustedTimer = Math.max(0, bustedTimer - dt);
      if (bustedTimer === 0) { selfPos.set(RESPAWN_SPOT.x, 0, RESPAWN_SPOT.z); selfYawRef.v = 0; }
    }

    if (activeCar && bustedTimer === 0) {
      selfCarRef.active = true;
      const accel = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      const hasFuel = fuel > 0.2;
      const wantBoost = hasFuel && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && accel > 0 && boostCharge > 2;
      boosting = wantBoost;
      boostCharge = wantBoost ? Math.max(0, boostCharge - dt * 24) : Math.min(100, boostCharge + dt * 16);

      const turboMult = 1 + (turboLevel - 1) * 0.14;
      const maxSpd = !hasFuel ? 9 : boosting ? 54 * turboMult : activeCar.kind === 'sports' || activeCar.kind === 'police' ? 41 * turboMult : 32 * turboMult;
      if (accel !== 0) activeCar.speed += accel * (boosting ? 38 : 26) * turboMult * dt;
      else activeCar.speed *= Math.pow(0.18, dt);
      if (keys.has('Space')) activeCar.speed *= Math.pow(0.06, dt);
      activeCar.speed = THREE.MathUtils.clamp(activeCar.speed, -14, maxSpd);
      if (Math.abs(activeCar.speed) > 2) {
        fuel = Math.max(0, fuel - dt * (boosting ? 1.15 : 0.28));
      }

      const speedFactor = THREE.MathUtils.clamp(Math.abs(activeCar.speed) / 9, 0, 1);
      const rev = activeCar.speed >= 0 ? 1 : -1;
      activeCar.yaw += steer * 2.35 * speedFactor * rev * dt;
      activeCar.steerAngle = THREE.MathUtils.damp(activeCar.steerAngle, steer * 0.44, 10, dt);

      const nx = activeCar.pos.x + Math.sin(activeCar.yaw) * activeCar.speed * dt;
      const nz = activeCar.pos.z + Math.cos(activeCar.yaw) * activeCar.speed * dt;
      if (!isInsideBuilding(nx, nz, 2.0) && Math.abs(nx) < RP_WORLD_RADIUS && nz > -340 && nz < 400) {
        activeCar.pos.x = nx;
        activeCar.pos.z = nz;
      } else {
        activeCar.speed *= -0.22;
      }

      const gy = getRampHeight(activeCar.pos.x, activeCar.pos.z);
      if (gy > activeCar.pos.y) {
        activeCar.pos.y = gy;
        if (activeCar.speed > 16) activeCar.velY = Math.max(activeCar.velY, activeCar.speed * 0.38);
      } else if (activeCar.pos.y > 0 || activeCar.velY > 0) {
        activeCar.pos.y += activeCar.velY * dt;
        activeCar.velY -= 24 * dt;
        if (activeCar.pos.y <= 0) { activeCar.pos.y = 0; activeCar.velY = 0; }
      }

      stuntRamps.forEach((rm) => {
        if (!rm.cleared && activeCar!.pos.y > 3.6 && Math.hypot(activeCar!.pos.x - rm.x, activeCar!.pos.z - rm.z) < 16) {
          rm.cleared = true;
          cash += 350; xp += 120;
          sound(523, 1046, 0.28, 0.08);
          setBanner('STUNT JUMP COMPLETED +$350', '#facc15', 3000);
          onToast('STUNT JUMP +$350', '#facc15');
          persistProgress();
        }
      });

      activeCar.wheelSpin += activeCar.speed * dt * 1.4;
      activeCar.rig.frontWheels.forEach((fw) => { fw.rotation.y = activeCar!.steerAngle; fw.children[0].rotation.x = activeCar!.wheelSpin; });
      activeCar.rig.rearWheels.forEach((rw) => (rw.rotation.x = activeCar!.wheelSpin));
      activeCar.rig.chassis.rotation.z = THREE.MathUtils.damp(activeCar.rig.chassis.rotation.z, -steer * speedFactor * 0.065, 9, dt);
      activeCar.rig.brakeLightsMat.color.set(accel < 0 || keys.has('Space') ? '#ff4444' : '#7f1d1d');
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
        if (!isInsideBuilding(selfPos.x, nz, 0.9)) selfPos.z = THREE.MathUtils.clamp(nz, -340, 400);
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

    stashes.forEach((st) => {
      if (st.collected) return;
      st.mesh.children[0].rotation.y = elapsed * 2.2;
      st.mesh.children[0].position.y = 1.45 + Math.sin(elapsed * 3.1 + st.x) * 0.25;
      if (Math.hypot(selfPos.x - st.x, selfPos.z - st.z) < (activeCar ? 5.2 : 3.2)) {
        st.collected = true;
        st.mesh.visible = false;
        cash += 500; xp += 80;
        sound(620, 1180, 0.22, 0.08);
        setBanner('CASH STASH FOUND +$500', '#4ade80', 2600);
        onToast('Cash Stash +$500', '#4ade80');
        persistProgress();
      }
    });

    // Update Smart AI Traffic (stops for Red Lights & player obstacles + brake lights!)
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
        v.chasePlayer = wantedStars > 0 && Math.hypot(selfPos.x - v.pos.x, selfPos.z - v.pos.z) < 145 + wantedStars * 25;
        v.sirenOn = v.chasePlayer;
        if (v.redLight && v.blueLight) {
          const flash = v.sirenOn && Math.sin(elapsed * 18) > 0;
          v.redLight.color.set(v.sirenOn ? (flash ? '#ff2d2d' : '#450a0a') : '#7f1d1d');
          v.blueLight.color.set(v.sirenOn ? (flash ? '#0c1f50' : '#3b82f6') : '#1e3a8a');
        }
      }
      if (v.isParked || !v.isAi) return;

      v.braking = false;
      if (v.chasePlayer && v.kind === 'police') {
        const dx = selfPos.x - v.pos.x, dz = selfPos.z - v.pos.z;
        const dist = Math.hypot(dx, dz);
        const tYaw = Math.atan2(dx, dz);
        let dYaw = tYaw - v.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        v.yaw += dYaw * Math.min(1, dt * 4.0);
        const chaseSpd = dist > 10 ? 19 + wantedStars * 2.5 : 5;
        const nx = v.pos.x + Math.sin(v.yaw) * chaseSpd * dt, nz = v.pos.z + Math.cos(v.yaw) * chaseSpd * dt;
        if (!isInsideBuilding(nx, nz, 1.8)) { v.pos.x = nx; v.pos.z = nz; }
        if (dist < 11 && speedKmh < 18) copClose = true;
        v.wheelSpin += chaseSpd * dt * 1.3;
      } else if (v.isHighway) {
        const s = 23 * dt;
        v.highwayAngle += s / RP_HIGHWAY_COORD;
        const t = ((v.highwayAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const seg = t / (Math.PI / 2);
        const span = RP_HIGHWAY_COORD * 2;
        let hx = RP_HIGHWAY_COORD, hz = RP_HIGHWAY_COORD;
        if (seg < 1) { hx = RP_HIGHWAY_COORD - seg * span; hz = -RP_HIGHWAY_COORD; v.yaw = -Math.PI / 2; }
        else if (seg < 2) { hx = -RP_HIGHWAY_COORD; hz = -RP_HIGHWAY_COORD + (seg - 1) * span; v.yaw = 0; }
        else if (seg < 3) { hx = -RP_HIGHWAY_COORD + (seg - 2) * span; hz = RP_HIGHWAY_COORD; v.yaw = Math.PI / 2; }
        else { hx = RP_HIGHWAY_COORD; hz = RP_HIGHWAY_COORD - (seg - 3) * span; v.yaw = Math.PI; }
        v.pos.x = hx; v.pos.z = hz;
        v.wheelSpin += 23 * dt;
      } else {
        // Check red traffic lights ahead along lane
        let mustStop = false;
        const fx = v.axis === 'x' ? v.dir : 0;
        const fz = v.axis === 'z' ? v.dir : 0;
        for (const tl of trafficLights) {
          const dx = tl.x - v.pos.x;
          const dz = tl.z - v.pos.z;
          const ahead = dx * fx + dz * fz;
          const lat = Math.abs(dx * fz - dz * fx);
          if (ahead > 8 && ahead < 16 && lat < 6) {
            const allowed = v.axis === 'x' ? tl.ewGreen : !tl.ewGreen;
            if (!allowed) mustStop = true;
          }
        }
        // Brake for player directly ahead
        const pdx = selfPos.x - v.pos.x;
        const pdz = selfPos.z - v.pos.z;
        const pAhead = pdx * fx + pdz * fz;
        const pLat = Math.abs(pdx * fz - pdz * fx);
        if (pAhead > 2 && pAhead < 11 && pLat < 3.6) mustStop = true;

        v.braking = mustStop;
        const roadSpd = mustStop ? 0 : 12.5;
        v.turnCooldown -= dt;
        if (v.axis === 'x') v.pos.x += v.dir * roadSpd * dt; else v.pos.z += v.dir * roadSpd * dt;
        if (v.pos.x > 215) { v.dir = -1; v.laneCoord = Math.round(v.pos.z / 60) * 60 - LANE_OFFSET; }
        if (v.pos.x < -215) { v.dir = 1; v.laneCoord = Math.round(v.pos.z / 60) * 60 + LANE_OFFSET; }
        if (v.pos.z > 215) { v.dir = -1; v.laneCoord = Math.round(v.pos.x / 60) * 60 - LANE_OFFSET; }
        if (v.pos.z < -215) { v.dir = 1; v.laneCoord = Math.round(v.pos.x / 60) * 60 + LANE_OFFSET; }
        if (!mustStop && v.turnCooldown <= 0) {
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
      v.rig.brakeLightsMat.color.set(v.braking ? '#ff3b30' : '#631414');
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
          persistProgress();
        }
      } else {
        bustProgress = Math.max(0, bustProgress - dt * 0.5);
        wantedTimer -= dt;
        if (wantedTimer <= 0) { wantedStars = 0; setBanner('Wanted level cleared', '#4ade80', 2600); }
      }
    }

    // Update Walking Pedestrians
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

    // Active Mission / Waypoint Golden Beacon + Overhead GPS Arrow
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
      beaconMesh.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.12);
      beaconCol.position.set(activeTarget.x, 19, activeTarget.z);
      const ang = Math.atan2(activeTarget.x - selfPos.x, activeTarget.z - selfPos.z);
      gpsArrow.position.set(selfPos.x + Math.sin(ang) * 2.4, selfPos.y + (activeCar ? 3.5 : 4.1) + Math.sin(elapsed * 4) * 0.15, selfPos.z + Math.cos(ang) * 2.4);
      gpsArrow.rotation.set(Math.PI / 2, 0, -ang);

      const dist = Math.hypot(selfPos.x - activeTarget.x, selfPos.z - activeTarget.z);
      if (activeTarget.isMission && activeMission && dist < 9.5) {
        if (activeMission.stepIdx + 1 < activeMission.steps.length) {
          activeMission.stepIdx += 1;
          sound(523, 880, 0.2, 0.08);
          setBanner(`CHECKPOINT · Next: ${activeMission.steps[activeMission.stepIdx].label}`, '#38bdf8', 3000);
          onToast('Next checkpoint marked', '#38bdf8');
        } else {
          const earned = activeMission.payout;
          cash += earned;
          xp += activeMission.xp;
          missionsCompleted += 1;
          streak += 1;
          sound(523, 1046, 0.34, 0.09);
          setBanner(`${activeMission.title} COMPLETE +$${earned.toLocaleString()}`, '#4ade80', 3800);
          onToast(`Mission Complete +$${earned.toLocaleString()}`, '#4ade80');
          persistProgress();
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
      mat.opacity = poi && Math.hypot(selfPos.x - poi.padX, selfPos.z - poi.padZ) < 9.5 ? 0.96 : 0.6 + Math.sin(elapsed * 2.8) * 0.14;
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
    const nearestPoi = RP_LOCATIONS.find((l) => Math.hypot(px - l.padX, pz - l.padZ) < 8.0) ?? null;
    let nearestCarName: string | null = null;
    if (!activeCar) {
      let bestD = 6.2;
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
    const speedKmh = activeCar ? Math.round(Math.abs(activeCar.speed) * 3.3) : 0;
    const gear = activeCar ? (activeCar.speed < -0.5 ? -1 : speedKmh === 0 ? 0 : Math.min(6, Math.floor(speedKmh / 28) + 1)) : 0;

    const blips: RpMinimapBlip[] = [];
    RP_LOCATIONS.forEach((l) => blips.push({ x: l.padX, z: l.padZ, color: l.accent, kind: 'poi', label: l.shortLabel }));
    stashes.forEach((s) => { if (!s.collected) blips.push({ x: s.x, z: s.z, color: '#34d399', kind: 'stash' }); });
    vehicles.forEach((v) => {
      if (v === activeCar) return;
      if (v.kind === 'police') blips.push({ x: v.pos.x, z: v.pos.z, color: v.chasePlayer ? '#ef4444' : '#3b82f6', kind: 'police' });
      else blips.push({ x: v.pos.x, z: v.pos.z, color: '#cbd5e1', kind: 'car' });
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
      fuel: Math.round(fuel),
      turboLevel,
      gear,
      wantedStars,
      wantedCooldownRatio: wantedStars > 0 ? Math.max(0, Math.min(1, wantedTimer / 20)) : 0,
      role,
      district: getDistrictAt(px, pz),
      inVehicle: Boolean(activeCar),
      vehicleName: activeCar?.name ?? null,
      vehicleKind: activeCar?.kind ?? null,
      speedKmh,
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
      timeOfDay: currentTod,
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
    grassPbr.dispose();
    asphaltPbr.dispose();
    sidewalkPbr.dispose();
    sandPbr.dispose();
    oceanWater.dispose();
    runwayTex.dispose();
    facadeTexPairs.forEach((p) => p.dispose());
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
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
    bankAction,
    vehicleMod,
    refuel,
    applyTimeOfDay,
    honk,
    toggleSiren,
    reset,
    dispose,
  };
}
