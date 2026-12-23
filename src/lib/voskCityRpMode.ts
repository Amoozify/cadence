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
  { id: 'citizen', label: 'Citizen', color: '#38BDF8', perk: 'Free roam, cars & shops' },
  { id: 'police', label: 'Police', color: '#3B82F6', perk: 'Patrol cruiser & sirens' },
  { id: 'taxi', label: 'Taxi Driver', color: '#FACC15', perk: 'Paid passenger pickups' },
  { id: 'medic', label: 'EMS Medic', color: '#10B981', perk: 'Rescue calls & healing' },
  { id: 'courier', label: 'Courier', color: '#FB923C', perk: 'Fast city deliveries' },
  { id: 'robber', label: 'Outlaw', color: '#EF4444', perk: 'Bank & 24/7 heists' },
];

export interface RpLocationDef {
  id:
    | 'bank'
    | 'shop247'
    | 'customs'
    | 'police'
    | 'hospital'
    | 'taxi'
    | 'dealership'
    | 'gas'
    | 'apartment';
  label: string;
  shortLabel: string;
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
}

export const RP_WORLD_RADIUS = 220;
export const RP_ROAD_COORDS = [-120, -60, 0, 60, 120];
export const RP_ROAD_WIDTH = 14;
const LANE_OFFSET = 3.5;

export const RP_LOCATIONS: RpLocationDef[] = [
  {
    id: 'bank',
    label: 'VOSK BANK',
    shortLabel: 'BANK',
    accent: '#FACC15',
    actionHint: 'Rob Vault (+$2,500 · ★3)',
    x: 30,
    z: -30,
    padX: 30,
    padZ: -12,
    w: 28,
    d: 24,
    h: 36,
    bodyHex: '#334155',
    trimHex: '#FACC15',
  },
  {
    id: 'police',
    label: 'LSPD HQ',
    shortLabel: 'PD',
    accent: '#3B82F6',
    actionHint: 'Join Police & Patrol Car',
    x: -30,
    z: -30,
    padX: -30,
    padZ: -12,
    w: 28,
    d: 24,
    h: 18,
    bodyHex: '#dbeafe',
    trimHex: '#1d4ed8',
  },
  {
    id: 'hospital',
    label: 'EMS HOSPITAL',
    shortLabel: 'EMS',
    accent: '#10B981',
    actionHint: 'Heal & Join Medic',
    x: 90,
    z: -30,
    padX: 90,
    padZ: -12,
    w: 30,
    d: 24,
    h: 22,
    bodyHex: '#f8fafc',
    trimHex: '#10b981',
  },
  {
    id: 'customs',
    label: 'LS CUSTOMS',
    shortLabel: 'MOD',
    accent: '#A855F7',
    actionHint: 'Repair, Respray & Lose ★ ($300)',
    x: -90,
    z: 30,
    padX: -90,
    padZ: 48,
    w: 28,
    d: 20,
    h: 11,
    bodyHex: '#27272a',
    trimHex: '#a855f7',
  },
  {
    id: 'shop247',
    label: '24/7 MART',
    shortLabel: '24/7',
    accent: '#22C55E',
    actionHint: 'Buy Medkit/Armor ($150)',
    secondaryHint: 'Rob Register (+$650)',
    x: 30,
    z: 30,
    padX: 30,
    padZ: 48,
    w: 22,
    d: 18,
    h: 8,
    bodyHex: '#fef9c3',
    trimHex: '#16a34a',
  },
  {
    id: 'taxi',
    label: 'TAXI DEPOT',
    shortLabel: 'TAXI',
    accent: '#F59E0B',
    actionHint: 'Start Taxi Fare (+$450)',
    x: -30,
    z: 30,
    padX: -30,
    padZ: 48,
    w: 24,
    d: 18,
    h: 9,
    bodyHex: '#facc15',
    trimHex: '#1e293b',
  },
  {
    id: 'dealership',
    label: 'VOSK MOTORS',
    shortLabel: 'CARS',
    accent: '#F97316',
    actionHint: 'Spawn Sports / 4x4 Car',
    x: 90,
    z: 30,
    padX: 90,
    padZ: 48,
    w: 30,
    d: 22,
    h: 12,
    bodyHex: '#e2e8f0',
    trimHex: '#ea580c',
  },
  {
    id: 'gas',
    label: 'GAS & GO',
    shortLabel: 'GAS',
    accent: '#EF4444',
    actionHint: 'Refuel & Turbo ($40)',
    x: -90,
    z: -30,
    padX: -90,
    padZ: -12,
    w: 20,
    d: 14,
    h: 7,
    bodyHex: '#f1f5f9',
    trimHex: '#ef4444',
  },
  {
    id: 'apartment',
    label: 'GROVE HOUSE',
    shortLabel: 'HOME',
    accent: '#06B6D4',
    actionHint: 'Safe House (Cool Wanted)',
    x: -90,
    z: 90,
    padX: -90,
    padZ: 74,
    w: 20,
    d: 16,
    h: 8.5,
    bodyHex: '#fef3c7',
    trimHex: '#0284c7',
  },
];

export interface RpMinimapBlip {
  x: number;
  z: number;
  color: string;
  kind: 'poi' | 'police' | 'car' | 'npc' | 'mission' | 'remote';
  label?: string;
}

export interface RpHudState {
  cash: number;
  bank: number;
  health: number;
  armor: number;
  wantedStars: number;
  wantedCooldownRatio: number; // 0..1
  role: RpRoleId;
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
  missionPayout: number;
  waypointLabel: string | null;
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
  steerAngle: number;
  wheelSpin: number;
  isAi: boolean;
  isParked: boolean;
  // Road lane navigation
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  turnCooldown: number;
  redLight?: THREE.MeshBasicMaterial;
  blueLight?: THREE.MeshBasicMaterial;
  lightBar?: THREE.Group;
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
  sidewalkCoord: number;
  turnCooldown: number;
  fleeTimer: number;
}

interface RpMission {
  label: string;
  x: number;
  z: number;
  payout: number;
  role: RpRoleId;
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
  spawnVehicle: (
    kind: 'sports' | 'muscle' | 'pickup' | 'police' | 'taxi' | 'ems',
    selfPos: THREE.Vector3,
    selfYaw: number,
    onToast: (text: string, accent: string) => void
  ) => void;
  setWaypoint: (poiId: RpLocationDef['id'] | null) => void;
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
const TRAFFIC_PAINTS = ['#dc2626', '#2563eb', '#16a34a', '#ea580c', '#64748b', '#9333ea', '#0891b2', '#f8fafc'];
const RESPAWN_SPOT = { x: -30, z: -8 };

function createCartoonAsphaltTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#38404d';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.16)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCartoonSidewalkTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d8d5cc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

function createCartoonGrassTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6ba347';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 194, 78, 0.35)' : 'rgba(72, 128, 46, 0.25)';
    ctx.beginPath();
    ctx.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 14, 6 + Math.random() * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAniso;
  return tex;
}

function createCartoonFacadeTex(baseHex: string, trimHex: string, rows: number, cols: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle vertical stylized stripes
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, 32, 512);
  ctx.fillRect(192, 0, 64, 512);

  // Crisp comic outline border
  ctx.strokeStyle = '#18202c';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 502);

  const cw = 236 / cols;
  const ch = 460 / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let col = 0; col < cols; col += 1) {
      const wx = 10 + col * cw + 6;
      const wy = 24 + r * ch + 6;
      const ww = Math.max(10, cw - 12);
      const wh = Math.max(10, ch - 12);
      // Dark cartoon window frame
      ctx.fillStyle = '#18202c';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      const lit = Math.sin(r * 7.1 + col * 4.3) > 0.45;
      if (lit) {
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(1, '#f59e0b');
      } else {
        grad.addColorStop(0, '#7dd3fc');
        grad.addColorStop(1, '#1e3a5f');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, wy, ww, wh);
      // Diagonal comic sheen
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.45, wy);
      ctx.lineTo(wx, wy + wh * 0.65);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Accent roof band
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 22, 256, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignBannerTex(text: string, bgHex: string, fgHex = '#ffffff'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#141923';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 114);
  ctx.font = '900 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#141923';
  ctx.strokeText(text, 256, 66);
  ctx.fillStyle = fgHex;
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addInkOutline(mesh: THREE.Mesh, color = '#17202d'): void {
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
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3ea34d', roughness: 0.72 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 7.6, 7), trunkMat);
  trunk.position.y = 3.8;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.2, 5), leafMat);
    frond.position.set(Math.cos(a) * 1.45 - 0.3, 7.5, Math.sin(a) * 1.45);
    frond.rotation.z = Math.PI / 2.25;
    frond.rotation.y = -a;
    frond.scale.set(0.32, 1, 1);
    frond.castShadow = true;
    g.add(frond);
  }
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
  g.position.set(0, 14, -188);
  const letters = 'VOSKWOOD';
  const mat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
  const legMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });
  const spacing = 10.5;
  letters.split('').forEach((ch, idx) => {
    const lx = (idx - (letters.length - 1) / 2) * spacing;
    const holder = new THREE.Group();
    holder.position.set(lx, Math.sin(idx * 0.55) * 1.4, 0);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 11.5, 1.4),
      new THREE.MeshBasicMaterial({ map: createSignBannerTex(ch, '#f8fafc', '#1e293b') })
    );
    panel.position.y = 6.5;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12, 0.8), legMat);
    leg.position.y = 0;
    holder.add(panel, leg);
    void mat;
    g.add(holder);
  });
  return g;
}

export function createCityRpRuntime(
  shadowTex: THREE.CanvasTexture,
  selfOutfitId: WorldOutfitId,
  maxAniso: number
): CityRpRuntime {
  const group = new THREE.Group();
  const grassTex = createCartoonGrassTex(maxAniso);
  const asphaltTex = createCartoonAsphaltTex(maxAniso);
  const sidewalkTex = createCartoonSidewalkTex(maxAniso);

  // Huge sunlit cartoon terrain slab + southern beach + turquoise ocean
  const terrain = new THREE.Mesh(
    new THREE.PlaneGeometry(680, 680),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.04;
  terrain.receiveShadow = true;
  group.add(terrain);

  const cityPad = new THREE.Mesh(
    new THREE.BoxGeometry(290, 0.16, 290),
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.86 })
  );
  cityPad.position.set(0, -0.04, 0);
  cityPad.receiveShadow = true;
  group.add(cityPad);

  // Vespucci golden beach + bright turquoise cartoon ocean + pier!
  const beach = new THREE.Mesh(
    new THREE.BoxGeometry(620, 0.22, 46),
    new THREE.MeshStandardMaterial({ color: '#f2cf84', roughness: 0.95 })
  );
  beach.position.set(0, -0.02, 168);
  beach.receiveShadow = true;
  group.add(beach);

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(820, 260),
    new THREE.MeshPhysicalMaterial({
      color: '#169cc4',
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.08, 300);
  group.add(ocean);

  // Wooden beach pier & colorful umbrellas
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(11, 0.65, 58),
    new THREE.MeshStandardMaterial({ color: '#9c6b43', roughness: 0.9 })
  );
  pier.position.set(0, 0.55, 198);
  group.add(pier);
  [-48, -22, 26, 54, 86].forEach((ux, i) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: '#f8fafc' })
    );
    pole.position.set(ux, 1.6, 174 + (i % 2) * 5);
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 1.0, 8),
      new THREE.MeshStandardMaterial({ color: ['#ef4444', '#38bdf8', '#facc15', '#ec4899', '#10b981'][i], roughness: 0.7 })
    );
    top.position.set(ux, 3.2, 174 + (i % 2) * 5);
    group.add(pole, top);
  });

  // Northern hills + iconic VOSKWOOD sign!
  const hillMat = new THREE.MeshStandardMaterial({ color: '#588a42', roughness: 0.95, flatShading: true });
  [-155, -75, 0, 75, 155].forEach((hx, i) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(62 + (i % 2) * 14, 34 + (i % 3) * 8, 9), hillMat);
    hill.position.set(hx, 12, -206 - (i % 2) * 12);
    hill.scale.set(1.4, 0.75, 0.9);
    group.add(hill);
  });
  group.add(buildVoskwoodSign());

  // 5×5 Cartoon Asphalt City Street Grid with yellow double centerlines & crosswalks
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: '#f1f5f9' });

  RP_ROAD_COORDS.forEach((coord) => {
    // North-South Avenue
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(RP_ROAD_WIDTH, 290), roadMat);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(coord, 0.06, 0);
    ns.receiveShadow = true;
    group.add(ns);

    // East-West Street
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(290, RP_ROAD_WIDTH), roadMat);
    ew.rotation.x = -Math.PI / 2;
    ew.position.set(0, 0.062, coord);
    ew.receiveShadow = true;
    group.add(ew);

    // Yellow center lines
    const nsLine = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 286), yellowLineMat);
    nsLine.rotation.x = -Math.PI / 2;
    nsLine.position.set(coord, 0.075, 0);
    const ewLine = new THREE.Mesh(new THREE.PlaneGeometry(286, 0.45), yellowLineMat);
    ewLine.rotation.x = -Math.PI / 2;
    ewLine.position.set(0, 0.075, coord);
    group.add(nsLine, ewLine);
  });

  // Crisp crosswalk zebra stripes at intersections
  RP_ROAD_COORDS.forEach((rx) => {
    RP_ROAD_COORDS.forEach((rz) => {
      for (let s = -4.5; s <= 4.5; s += 2.2) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2), whiteLineMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(rx + s, 0.078, rz + RP_ROAD_WIDTH / 2 + 1.4);
        group.add(stripe);
      }
    });
  });

  // Palm trees & stylized streetlamps lining avenues & beach
  for (let i = -120; i <= 120; i += 30) {
    group.add(buildPalmTree(i, 152, 1.0 + (Math.abs(i) % 3) * 0.12));
    group.add(buildPalmTree(i + 10, -148, 0.95));
  }
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.6 });
  RP_ROAD_COORDS.forEach((rx) => {
    [-90, -30, 30, 90].forEach((rz) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 6.2, 6), poleMat);
      p.position.set(rx + RP_ROAD_WIDTH / 2 + 1.5, 3.1, rz);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.22, 0.4),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      lamp.position.set(rx + RP_ROAD_WIDTH / 2 + 1.0, 6.2, rz);
      group.add(p, lamp);
    });
  });

  // Solid building collider list (axis-aligned boxes for smooth player & car collisions!)
  const colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];

  // Build ALL 9 Interactive RP Buildings with bold cartoon ink outlines & rooftop signs!
  const poiRingMats: Map<string, THREE.MeshBasicMaterial> = new Map();
  RP_LOCATIONS.forEach((loc) => {
    const tex = createCartoonFacadeTex(
      loc.bodyHex,
      loc.trimHex,
      Math.max(2, Math.floor(loc.h / 4.2)),
      Math.max(3, Math.floor(loc.w / 4.6))
    );
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(loc.w, loc.h, loc.d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 })
    );
    body.position.set(loc.x, loc.h / 2, loc.z);
    body.castShadow = true;
    body.receiveShadow = true;
    addInkOutline(body);
    group.add(body);

    const roofTrim = new THREE.Mesh(
      new THREE.BoxGeometry(loc.w + 1.1, 0.9, loc.d + 1.1),
      new THREE.MeshStandardMaterial({ color: loc.trimHex, roughness: 0.48 })
    );
    roofTrim.position.set(loc.x, loc.h + 0.45, loc.z);
    addInkOutline(roofTrim);
    group.add(roofTrim);

    // Bold painted rooftop sign facing south/avenue
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(loc.w - 2, 19), 4.0, 0.8),
      new THREE.MeshBasicMaterial({ map: createSignBannerTex(loc.label, loc.trimHex, '#ffffff') })
    );
    sign.position.set(loc.x, loc.h + 2.9, loc.z + loc.d / 2 - 0.8);
    group.add(sign);

    // Crisp flat interaction marker pad on the sidewalk apron
    const padMat = new THREE.MeshBasicMaterial({
      color: loc.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const pad = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.25, 28), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(loc.padX, 0.11, loc.padZ);
    group.add(pad);
    poiRingMats.set(loc.id, padMat);

    colliders.push({
      minX: loc.x - loc.w / 2 - 0.8,
      maxX: loc.x + loc.w / 2 + 0.8,
      minZ: loc.z - loc.d / 2 - 0.8,
      maxZ: loc.z + loc.d / 2 + 0.8,
    });
  });

  // Grove Park Basketball Court at (90, 90)
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.85 })
  );
  court.rotation.x = -Math.PI / 2;
  court.position.set(90, 0.08, 90);
  group.add(court);
  const courtLine = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 2.75, 24),
    new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
  );
  courtLine.rotation.x = -Math.PI / 2;
  courtLine.position.set(90, 0.09, 90);
  group.add(courtLine);

  // Decorative Cartoon City Skyline & Suburban Houses filling remaining blocks
  const fillerBlocks: Array<[number, number, string, string, number, number, number]> = [
    [-90, -90, '#64748b', '#38bdf8', 30, 26, 28],
    [-30, -90, '#475569', '#f472b6', 32, 24, 42],
    [30, -90, '#52525b', '#facc15', 28, 26, 48],
    [90, -90, '#334155', '#10b981', 30, 24, 32],
    [-30, 90, '#e2e8f0', '#f97316', 24, 20, 12],
    [30, 90, '#fde68a', '#ec4899', 26, 22, 16],
  ];
  fillerBlocks.forEach(([bx, bz, baseHex, trimHex, w, d, h]) => {
    const tex = createCartoonFacadeTex(baseHex, trimHex, Math.max(2, Math.floor(h / 4.4)), 4);
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 })
    );
    b.position.set(bx, h / 2, bz);
    b.castShadow = true;
    b.receiveShadow = true;
    addInkOutline(b);
    group.add(b);
    colliders.push({ minX: bx - w / 2 - 0.8, maxX: bx + w / 2 + 0.8, minZ: bz - d / 2 - 0.8, maxZ: bz + d / 2 + 0.8 });
  });

  // Mission / Waypoint Golden Beacon Ring
  const beaconMesh = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 4.4, 32),
    new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  beaconMesh.rotation.x = -Math.PI / 2;
  beaconMesh.visible = false;
  group.add(beaconMesh);
  const beaconCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 18, 12),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.42 })
  );
  beaconCol.visible = false;
  group.add(beaconCol);

  // ---- ALIVE VEHICLES: Traffic + Police + Taxi + Ambulance + Parked Cars ----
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
    axis: 'x' | 'z' = 'x',
    dir: 1 | -1 = 1,
    laneCoord = 0
  ): RpVehicle => {
    const id = `rp-veh-${vehSeq++}`;
    const rig = buildStylizedCar(id, name, style, x, z, yaw, paint);
    let redLight: THREE.MeshBasicMaterial | undefined;
    let blueLight: THREE.MeshBasicMaterial | undefined;
    let lightBar: THREE.Group | undefined;
    if (kind === 'police' || kind === 'ems' || kind === 'taxi') {
      const lb = buildLightBar(kind);
      rig.chassis.add(lb.group);
      lightBar = lb.group;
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
      speed: isAi ? 10 + Math.random() * 4 : 0,
      steerAngle: 0,
      wheelSpin: 0,
      isAi,
      isParked,
      axis,
      dir,
      laneCoord,
      turnCooldown: 1.5 + Math.random() * 2,
      redLight,
      blueLight,
      lightBar,
      sirenOn: false,
      chasePlayer: false,
    };
    vehicles.push(v);
    return v;
  };

  // Spawn 14 ALIVE AI cars driving along actual city road lanes!
  const roadPairs = [-60, 0, 60, 120, -120];
  for (let i = 0; i < 14; i += 1) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const roadCenter = roadPairs[i % roadPairs.length];
    const laneCoord = roadCenter + (dir > 0 ? LANE_OFFSET : -LANE_OFFSET);
    const along = -105 + ((i * 37) % 210);
    const x = axis === 'x' ? along : laneCoord;
    const z = axis === 'x' ? laneCoord : along;
    const yaw = axis === 'x' ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI;
    const isCop = i < 3;
    const isTaxi = i === 3 || i === 4;
    const isEms = i === 5;
    if (isCop) {
      createRpVehicle('LSPD Cruiser', 'police', 'muscle', x, z, yaw, '#111827', true, false, axis, dir, laneCoord);
    } else if (isTaxi) {
      createRpVehicle('Vosk Cab', 'taxi', 'gt', x, z, yaw, '#facc15', true, false, axis, dir, laneCoord);
    } else if (isEms) {
      createRpVehicle('EMS Rescue', 'ems', 'pickup', x, z, yaw, '#f8fafc', true, false, axis, dir, laneCoord);
    } else {
      const style: CarStyleId = i % 3 === 0 ? 'gt' : i % 3 === 1 ? 'pickup' : 'muscle';
      createRpVehicle(
        style === 'gt' ? 'Comet GT' : style === 'pickup' ? 'Rancher 4x4' : 'Dominator',
        style === 'gt' ? 'sports' : 'civilian',
        style,
        x,
        z,
        yaw,
        TRAFFIC_PAINTS[i % TRAFFIC_PAINTS.length],
        true,
        false,
        axis,
        dir,
        laneCoord
      );
    }
  }

  // Hero starter parked sports car right near player spawn
  createRpVehicle('Vosk Banshee GT', 'sports', 'gt', -14, -8, Math.PI / 2, '#ea580c', false, true);
  createRpVehicle('LSPD Interceptor', 'police', 'muscle', -38, -12, 0, '#0f172a', false, true);
  createRpVehicle('Vosk Cab #07', 'taxi', 'gt', -30, 44, Math.PI, '#facc15', false, true);

  // ---- 26 WALKING CARTOON PEDESTRIAN NPCs ON SIDEWALKS ----
  const peds: RpPedestrian[] = [];
  for (let i = 0; i < 26; i += 1) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
    const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
    const roadCenter = RP_ROAD_COORDS[i % RP_ROAD_COORDS.length];
    const sidewalkOffset = (i % 3 === 0 ? 1 : -1) * (RP_ROAD_WIDTH / 2 + 2.4);
    const sidewalkCoord = roadCenter + sidewalkOffset;
    const along = -112 + ((i * 29) % 224);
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
      speed: 2.3 + Math.random() * 1.1,
      axis,
      dir,
      sidewalkCoord,
      turnCooldown: 1 + Math.random() * 3,
      fleeTimer: 0,
    });
  }

  // ---- RP GAME STATE ----
  let cash = 1200;
  let bank = 5000;
  let health = 100;
  let armor = 40;
  let wantedStars = 0;
  let wantedTimer = 0;
  let bustProgress = 0;
  let bustedTimer = 0;
  let role: RpRoleId = 'citizen';
  let activeCar: RpVehicle | null = null;
  let boostCharge = 100;
  let lastBoosting = false;
  let activeMission: RpMission | null = null;
  let waypointPoiId: RpLocationDef['id'] | null = null;
  let bannerSeq = 1;
  let statusBanner: { id: number; text: string; color: string; expiresAt: number } | null = null;
  const setBanner = (text: string, color = '#facc15', dur = 3200) => {
    statusBanner = { id: bannerSeq++, text, color, expiresAt: performance.now() + dur };
  };

  void selfOutfitId;

  const isInsideBuilding = (x: number, z: number, margin = 0.6): boolean => {
    for (const c of colliders) {
      if (x >= c.minX - margin && x <= c.maxX + margin && z >= c.minZ - margin && z <= c.maxZ + margin) {
        return true;
      }
    }
    return false;
  };

  const raiseWanted = (starsToAdd: number, reason: string, onToast: (t: string, c: string) => void) => {
    if (role === 'police') return;
    wantedStars = Math.min(5, Math.max(wantedStars, 0) + starsToAdd);
    wantedTimer = 18;
    setBanner(`★ ${wantedStars} WANTED — ${reason}`, '#ef4444', 3600);
    onToast(`★ ${wantedStars} ${reason}!`, '#ef4444');
  };

  const assignMissionForRole = (targetRole: RpRoleId) => {
    const spots = RP_LOCATIONS.filter((l) => l.id !== 'apartment');
    const pick = spots[Math.floor(Math.random() * spots.length)];
    if (targetRole === 'taxi') {
      activeMission = { label: `Pickup @ ${pick.label}`, x: pick.padX, z: pick.padZ, payout: 450, role: 'taxi' };
    } else if (targetRole === 'medic') {
      activeMission = { label: `Rescue @ ${pick.label}`, x: pick.padX, z: pick.padZ, payout: 500, role: 'medic' };
    } else if (targetRole === 'courier') {
      activeMission = { label: `Deliver to ${pick.label}`, x: pick.padX, z: pick.padZ, payout: 520, role: 'courier' };
    } else if (targetRole === 'police') {
      activeMission = { label: `Patrol ${pick.label}`, x: pick.padX, z: pick.padZ, payout: 600, role: 'police' };
    } else {
      activeMission = null;
    }
  };

  const toggleVehicle: CityRpRuntime['toggleVehicle'] = (selfPos, selfYawRef, sound, onToast) => {
    if (activeCar) {
      selfPos.set(
        activeCar.pos.x - Math.cos(activeCar.yaw) * 3.1,
        0,
        activeCar.pos.z + Math.sin(activeCar.yaw) * 3.1
      );
      selfYawRef.v = activeCar.yaw;
      activeCar.speed = 0;
      activeCar.isParked = true;
      activeCar.rig.boostFlames.forEach((f) => (f.visible = false));
      activeCar = null;
      sound(260, 180, 0.14, 0.05);
      return;
    }
    let best: RpVehicle | null = null;
    let bestD = 5.8;
    for (const v of vehicles) {
      const d = Math.hypot(selfPos.x - v.pos.x, selfPos.z - v.pos.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    if (!best) return;
    const wasAi = best.isAi;
    best.isAi = false;
    best.isParked = false;
    best.chasePlayer = false;
    activeCar = best;
    sound(320, 620, 0.18, 0.06);
    if (wasAi) {
      raiseWanted(best.kind === 'police' ? 2 : 1, best.kind === 'police' ? 'STOLE POLICE CRUISER' : 'CARJACKING', onToast);
    } else {
      onToast(`Entered ${best.name}`, '#38bdf8');
    }
  };

  const spawnVehicle: CityRpRuntime['spawnVehicle'] = (kind, selfPos, selfYaw, onToast) => {
    const sx = selfPos.x + Math.sin(selfYaw) * 6;
    const sz = selfPos.z + Math.cos(selfYaw) * 6;
    const map: Record<typeof kind, { name: string; vkind: RpVehicle['kind']; style: CarStyleId; paint: string }> = {
      sports: { name: 'Vosk GT Coupe', vkind: 'sports', style: 'gt', paint: '#ea580c' },
      muscle: { name: 'Widebody V8', vkind: 'sports', style: 'muscle', paint: '#1f2937' },
      pickup: { name: 'Trail 4x4', vkind: 'civilian', style: 'pickup', paint: '#991b1b' },
      police: { name: 'LSPD Cruiser', vkind: 'police', style: 'muscle', paint: '#0f172a' },
      taxi: { name: 'Vosk Cab', vkind: 'taxi', style: 'gt', paint: '#facc15' },
      ems: { name: 'EMS Rescue', vkind: 'ems', style: 'pickup', paint: '#f8fafc' },
    };
    const spec = map[kind];
    createRpVehicle(spec.name, spec.vkind, spec.style, sx, sz, selfYaw, spec.paint, false, true);
    setBanner(`Spawned ${spec.name} nearby!`, '#38bdf8');
    onToast(`Spawned ${spec.name}`, '#38bdf8');
  };

  const selectRole: CityRpRuntime['selectRole'] = (nextRole, selfPos, selfYawRef, onToast) => {
    role = nextRole;
    if (nextRole === 'police') {
      wantedStars = 0;
      wantedTimer = 0;
      spawnVehicle('police', selfPos, selfYawRef.v, onToast);
    } else if (nextRole === 'taxi') {
      spawnVehicle('taxi', selfPos, selfYawRef.v, onToast);
    } else if (nextRole === 'medic') {
      health = 100;
      spawnVehicle('ems', selfPos, selfYawRef.v, onToast);
    }
    assignMissionForRole(nextRole);
    const meta = RP_ROLES.find((r) => r.id === nextRole);
    setBanner(`ROLE: ${meta?.label.toUpperCase() ?? nextRole}`, meta?.color ?? '#38bdf8');
    onToast(`Role set: ${meta?.label ?? nextRole}`, meta?.color ?? '#38bdf8');
  };

  const interact: CityRpRuntime['interact'] = (selfPos, selfYawRef, sound, onToast, altAction = false) => {
    const poi = RP_LOCATIONS.find((l) => Math.hypot(selfPos.x - l.padX, selfPos.z - l.padZ) < 6.8);
    if (!poi) return;
    if (poi.id === 'bank') {
      cash += 2500;
      role = 'robber';
      sound(520, 980, 0.25, 0.08);
      raiseWanted(3, 'BANK HEIST (+$2,500)', onToast);
    } else if (poi.id === 'shop247') {
      if (altAction) {
        cash += 650;
        role = 'robber';
        sound(520, 880, 0.2, 0.07);
        raiseWanted(1, 'STORE ROBBERY (+$650)', onToast);
      } else if (cash >= 150) {
        cash -= 150;
        health = 100;
        armor = 100;
        sound(440, 720, 0.2, 0.07);
        setBanner('Medkit & Armor Purchased!', '#10b981');
        onToast('Healed + Full Armor!', '#10b981');
      } else {
        onToast('Need $150 for Medkit!', '#ef4444');
      }
    } else if (poi.id === 'customs') {
      if (cash >= 300 || wantedStars === 0) {
        if (wantedStars > 0) cash -= 300;
        wantedStars = 0;
        wantedTimer = 0;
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
        onToast('Car Resprayed · Wanted Cleared!', '#a855f7');
      } else {
        onToast('Need $300 to clear Wanted!', '#ef4444');
      }
    } else if (poi.id === 'police') {
      selectRole('police', selfPos, selfYawRef, onToast);
    } else if (poi.id === 'hospital') {
      health = 100;
      selectRole('medic', selfPos, selfYawRef, onToast);
    } else if (poi.id === 'taxi') {
      selectRole('taxi', selfPos, selfYawRef, onToast);
    } else if (poi.id === 'dealership') {
      const cycle: Array<'sports' | 'muscle' | 'pickup'> = ['sports', 'muscle', 'pickup'];
      spawnVehicle(cycle[Math.floor(Math.random() * cycle.length)], selfPos, selfYawRef.v, onToast);
    } else if (poi.id === 'gas') {
      if (cash >= 40) cash -= 40;
      boostCharge = 100;
      sound(400, 680, 0.16, 0.05);
      onToast('Turbo Fuel Full!', '#38bdf8');
    } else if (poi.id === 'apartment') {
      bank += cash;
      cash = 0;
      wantedStars = 0;
      wantedTimer = 0;
      health = 100;
      sound(440, 660, 0.22, 0.06);
      setBanner('Safe House: Cash Banked & Heat Cleared!', '#06b6d4');
      onToast('Cash Banked & Safe!', '#06b6d4');
    }
  };

  const bribePolice: CityRpRuntime['bribePolice'] = (sound, onToast) => {
    if (wantedStars === 0) {
      onToast('No Wanted Stars active.', '#38bdf8');
      return;
    }
    const total = cash + bank;
    if (total < 500) {
      onToast('Need $500 to call off police!', '#ef4444');
      return;
    }
    if (cash >= 500) cash -= 500;
    else {
      const rem = 500 - cash;
      cash = 0;
      bank -= rem;
    }
    wantedStars = 0;
    wantedTimer = 0;
    sound(520, 780, 0.22, 0.06);
    setBanner('Wanted Stars Cleared (-$500)', '#10b981');
    onToast('Police called off (-$500)', '#10b981');
  };

  const honk: CityRpRuntime['honk'] = (selfPos, sound) => {
    sound(260, 240, 0.18, 0.07, 'square');
    peds.forEach((p) => {
      if (Math.hypot(p.pos.x - selfPos.x, p.pos.z - selfPos.z) < 16) {
        p.fleeTimer = 2.6;
      }
    });
  };

  const toggleSiren: CityRpRuntime['toggleSiren'] = (onToast) => {
    if (!activeCar || (activeCar.kind !== 'police' && activeCar.kind !== 'ems')) return;
    activeCar.sirenOn = !activeCar.sirenOn;
    onToast(activeCar.sirenOn ? 'Siren ON' : 'Siren OFF', '#3b82f6');
  };

  const reset: CityRpRuntime['reset'] = (selfPos, selfYawRef) => {
    cash = 1200;
    bank = 5000;
    health = 100;
    armor = 40;
    wantedStars = 0;
    wantedTimer = 0;
    bustProgress = 0;
    bustedTimer = 0;
    activeCar = null;
    activeMission = null;
    selfPos.set(RESPAWN_SPOT.x, 0, RESPAWN_SPOT.z);
    selfYawRef.v = Math.PI;
  };

  const step: CityRpRuntime['step'] = (
    dt,
    elapsed,
    keys,
    selfPos,
    selfVelY,
    selfYawRef,
    camOrbitYawRef,
    selfCarRef,
    sound,
    onToast
  ) => {
    let moving = false;
    let sprinting = false;
    let boosting = false;
    let speedKmh = 0;

    if (bustedTimer > 0) {
      bustedTimer = Math.max(0, bustedTimer - dt);
      if (bustedTimer === 0) {
        selfPos.set(RESPAWN_SPOT.x, 0, RESPAWN_SPOT.z);
        selfYawRef.v = 0;
      }
    }

    // Player Driving OR On-Foot controls
    if (activeCar && bustedTimer === 0) {
      selfCarRef.active = true;
      const accel =
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const steer =
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) -
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      const wantBoost = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && accel > 0 && boostCharge > 2;
      boosting = wantBoost;
      if (wantBoost) boostCharge = Math.max(0, boostCharge - dt * 28);
      else boostCharge = Math.min(100, boostCharge + dt * 14);

      const maxSpd = boosting ? 44 : activeCar.kind === 'sports' || activeCar.kind === 'police' ? 34 : 26;
      if (accel !== 0) activeCar.speed += accel * (boosting ? 32 : 22) * dt;
      else activeCar.speed *= Math.pow(0.18, dt);
      if (keys.has('Space')) activeCar.speed *= Math.pow(0.06, dt); // handbrake!
      activeCar.speed = THREE.MathUtils.clamp(activeCar.speed, -12, maxSpd);

      const speedFactor = THREE.MathUtils.clamp(Math.abs(activeCar.speed) / 9, 0, 1);
      const rev = activeCar.speed >= 0 ? 1 : -1;
      activeCar.yaw += steer * 2.25 * speedFactor * rev * dt;
      activeCar.steerAngle = THREE.MathUtils.damp(activeCar.steerAngle, steer * 0.44, 10, dt);

      const nx = activeCar.pos.x + Math.sin(activeCar.yaw) * activeCar.speed * dt;
      const nz = activeCar.pos.z + Math.cos(activeCar.yaw) * activeCar.speed * dt;
      if (!isInsideBuilding(nx, nz, 2.0) && Math.abs(nx) < RP_WORLD_RADIUS && nz > -170 && nz < 178) {
        activeCar.pos.x = nx;
        activeCar.pos.z = nz;
      } else {
        activeCar.speed *= -0.25;
      }

      activeCar.wheelSpin += activeCar.speed * dt * 1.4;
      activeCar.rig.frontWheels.forEach((fw) => {
        fw.rotation.y = activeCar!.steerAngle;
        fw.children[0].rotation.x = activeCar!.wheelSpin;
      });
      activeCar.rig.rearWheels.forEach((rw) => (rw.rotation.x = activeCar!.wheelSpin));
      activeCar.rig.boostFlames.forEach((fl) => (fl.visible = boosting));
      activeCar.rig.root.position.copy(activeCar.pos);
      activeCar.rig.root.rotation.y = activeCar.yaw;
      selfPos.copy(activeCar.pos);
      selfYawRef.v = activeCar.yaw;
      speedKmh = Math.round(Math.abs(activeCar.speed) * 3.2);
      moving = speedKmh > 2;

      // Smooth chase camera alignment behind car
      const chaseYaw = activeCar.yaw + Math.PI;
      let dy = chaseYaw - camOrbitYawRef.v;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      camOrbitYawRef.v += dy * Math.min(1, dt * 4.2);
    } else if (bustedTimer === 0) {
      selfCarRef.active = false;
      let fwd = 0;
      let side = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) side -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) side += 1;
      if (fwd !== 0 || side !== 0) {
        moving = true;
        sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const spd = sprinting ? 12.6 : 8.2;
        const fx = -Math.sin(camOrbitYawRef.v);
        const fz = -Math.cos(camOrbitYawRef.v);
        const rx = Math.cos(camOrbitYawRef.v);
        const rz = -Math.sin(camOrbitYawRef.v);
        let mx = fx * fwd + rx * side;
        let mz = fz * fwd + rz * side;
        const len = Math.hypot(mx, mz) || 1;
        mx /= len;
        mz /= len;
        const nx = selfPos.x + mx * spd * dt;
        const nz = selfPos.z + mz * spd * dt;
        if (!isInsideBuilding(nx, selfPos.z, 0.9)) selfPos.x = THREE.MathUtils.clamp(nx, -RP_WORLD_RADIUS, RP_WORLD_RADIUS);
        if (!isInsideBuilding(selfPos.x, nz, 0.9)) selfPos.z = THREE.MathUtils.clamp(nz, -168, 178);
        const tYaw = Math.atan2(mx, mz);
        let dYaw = tYaw - selfYawRef.v;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        selfYawRef.v += dYaw * Math.min(1, dt * 12);
      }
      if (keys.has('Space') && selfPos.y <= 0.05 && selfVelY.v <= 0) {
        selfVelY.v = 8.8;
      }
      if (selfPos.y > 0 || selfVelY.v > 0) {
        selfPos.y += selfVelY.v * dt;
        selfVelY.v -= 22 * dt;
        if (selfPos.y <= 0) {
          selfPos.y = 0;
          selfVelY.v = 0;
        }
      }
    }

    // Update ALL AI traffic cars + Police Chase AI!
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
        v.chasePlayer = wantedStars > 0 && Math.hypot(selfPos.x - v.pos.x, selfPos.z - v.pos.z) < 95 + wantedStars * 20;
        v.sirenOn = v.chasePlayer;
        if (v.redLight && v.blueLight) {
          const flash = v.sirenOn && Math.sin(elapsed * 18) > 0;
          v.redLight.color.set(v.sirenOn ? (flash ? '#ff2d2d' : '#450a0a') : '#7f1d1d');
          v.blueLight.color.set(v.sirenOn ? (flash ? '#0c1f50' : '#3b82f6') : '#1e3a8a');
        }
      }

      if (v.isParked || !v.isAi) return;

      if (v.chasePlayer && v.kind === 'police') {
        const dx = selfPos.x - v.pos.x;
        const dz = selfPos.z - v.pos.z;
        const dist = Math.hypot(dx, dz);
        const tYaw = Math.atan2(dx, dz);
        let dYaw = tYaw - v.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        v.yaw += dYaw * Math.min(1, dt * 3.6);
        const chaseSpd = dist > 9 ? 16 + wantedStars * 2.2 : 6;
        const nx = v.pos.x + Math.sin(v.yaw) * chaseSpd * dt;
        const nz = v.pos.z + Math.cos(v.yaw) * chaseSpd * dt;
        if (!isInsideBuilding(nx, nz, 1.8)) {
          v.pos.x = nx;
          v.pos.z = nz;
        }
        if (dist < 10.5 && speedKmh < 16) copClose = true;
        v.wheelSpin += chaseSpd * dt * 1.3;
      } else {
        // Normal lane-following city traffic AI with intersection turns!
        v.turnCooldown -= dt;
        const roadSpd = 10.5;
        const dx = v.axis === 'x' ? v.dir * roadSpd * dt : 0;
        const dz = v.axis === 'z' ? v.dir * roadSpd * dt : 0;
        v.pos.x += dx;
        v.pos.z += dz;

        // Smooth wrap around city edges
        if (v.pos.x > 136) { v.dir = -1; v.laneCoord = Math.round(v.pos.z / 60) * 60 - LANE_OFFSET; }
        if (v.pos.x < -136) { v.dir = 1; v.laneCoord = Math.round(v.pos.z / 60) * 60 + LANE_OFFSET; }
        if (v.pos.z > 136) { v.dir = -1; v.laneCoord = Math.round(v.pos.x / 60) * 60 - LANE_OFFSET; }
        if (v.pos.z < -136) { v.dir = 1; v.laneCoord = Math.round(v.pos.x / 60) * 60 + LANE_OFFSET; }

        // Turn cleanly at major intersections
        if (v.turnCooldown <= 0) {
          const along = v.axis === 'x' ? v.pos.x : v.pos.z;
          const nearestInt = RP_ROAD_COORDS.find((rc) => Math.abs(along - rc) < 1.2);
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

    // Wanted stars cooldown & BUSTED arrest check
    if (wantedStars > 0 && bustedTimer === 0) {
      if (copClose) {
        bustProgress += dt;
        if (bustProgress > 2.4) {
          bustProgress = 0;
          bustedTimer = 2.6;
          activeCar = null;
          const fine = Math.min(cash, 250);
          cash -= fine;
          wantedStars = 0;
          wantedTimer = 0;
          setBanner(`BUSTED! Fined $${fine} · Released at LSPD`, '#ef4444', 3200);
          onToast(`BUSTED! -$${fine}`, '#ef4444');
        }
      } else {
        bustProgress = Math.max(0, bustProgress - dt * 0.5);
        wantedTimer -= dt;
        if (wantedTimer <= 0) {
          wantedStars = 0;
          setBanner('You lost the cops!', '#4ade80', 2800);
          onToast('Wanted level cleared!', '#4ade80');
        }
      }
    }

    // Update 26 Walking Cartoon Pedestrians on Sidewalks!
    peds.forEach((p, idx) => {
      const distPlayer = Math.hypot(selfPos.x - p.pos.x, selfPos.z - p.pos.z);
      if (distPlayer < 2.2 && activeCar && speedKmh > 18) {
        p.fleeTimer = 3.2;
        raiseWanted(1, 'HIT & RUN', onToast);
      }
      if (p.fleeTimer > 0) {
        p.fleeTimer -= dt;
        const fx = p.pos.x - selfPos.x;
        const fz = p.pos.z - selfPos.z;
        const fl = Math.hypot(fx, fz) || 1;
        p.pos.x = THREE.MathUtils.clamp(p.pos.x + (fx / fl) * 6.8 * dt, -142, 142);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z + (fz / fl) * 6.8 * dt, -142, 142);
        p.yaw = Math.atan2(fx, fz);
        p.walkPhase += dt * 15;
      } else {
        p.turnCooldown -= dt;
        const stepD = p.speed * dt;
        if (p.axis === 'x') p.pos.x += p.dir * stepD;
        else p.pos.z += p.dir * stepD;
        if (p.pos.x > 134) p.dir = -1;
        if (p.pos.x < -134) p.dir = 1;
        if (p.pos.z > 134) p.dir = -1;
        if (p.pos.z < -134) p.dir = 1;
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
        p.walkPhase += dt * 8.5;
      }
      const swing = Math.sin(p.walkPhase + idx) * 0.52;
      p.rig.leftLeg.rotation.x = swing;
      p.rig.rightLeg.rotation.x = -swing;
      p.rig.leftArm.rotation.x = -swing * 0.85;
      p.rig.rightArm.rotation.x = swing * 0.85;
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.yaw;
    });

    // Mission / Waypoint Golden Beacon updates!
    const activeTarget = activeMission
      ? { x: activeMission.x, z: activeMission.z, isMission: true }
      : waypointPoiId
        ? (() => {
            const p = RP_LOCATIONS.find((l) => l.id === waypointPoiId);
            return p ? { x: p.padX, z: p.padZ, isMission: false } : null;
          })()
        : null;
    if (activeTarget) {
      beaconMesh.visible = true;
      beaconCol.visible = true;
      beaconMesh.position.set(activeTarget.x, 0.14, activeTarget.z);
      beaconMesh.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.12);
      beaconCol.position.set(activeTarget.x, 9, activeTarget.z);
      const dist = Math.hypot(selfPos.x - activeTarget.x, selfPos.z - activeTarget.z);
      if (activeTarget.isMission && activeMission && dist < 7.0) {
        cash += activeMission.payout;
        sound(523, 1046, 0.28, 0.08);
        setBanner(`Job Complete! +$${activeMission.payout}`, '#4ade80');
        onToast(`Job Complete! +$${activeMission.payout}`, '#4ade80');
        assignMissionForRole(role);
      } else if (!activeTarget.isMission && dist < 7.5) {
        waypointPoiId = null;
      }
    } else {
      beaconMesh.visible = false;
      beaconCol.visible = false;
    }

    // Pulse POI rings near player
    poiRingMats.forEach((mat, id) => {
      const poi = RP_LOCATIONS.find((l) => l.id === id);
      const near = poi ? Math.hypot(selfPos.x - poi.padX, selfPos.z - poi.padZ) < 8 : false;
      mat.opacity = near ? 1.0 : 0.65 + Math.sin(elapsed * 3) * 0.12;
    });

    lastBoosting = boosting;
    return {
      moving,
      sprinting,
      airborne: selfVelY.v > 0.2,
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
    const nearestPoi =
      RP_LOCATIONS.find((l) => Math.hypot(px - l.padX, pz - l.padZ) < 6.8) ?? null;
    let nearestCarName: string | null = null;
    if (!activeCar) {
      let bestD = 5.8;
      for (const v of vehicles) {
        const d = Math.hypot(px - v.pos.x, pz - v.pos.z);
        if (d < bestD) {
          bestD = d;
          nearestCarName = v.name;
        }
      }
    }
    const blips: RpMinimapBlip[] = [];
    RP_LOCATIONS.forEach((l) => blips.push({ x: l.padX, z: l.padZ, color: l.accent, kind: 'poi', label: l.shortLabel }));
    vehicles.forEach((v) => {
      if (v === activeCar) return;
      if (v.kind === 'police') blips.push({ x: v.pos.x, z: v.pos.z, color: v.chasePlayer ? '#ef4444' : '#3b82f6', kind: 'police' });
      else blips.push({ x: v.pos.x, z: v.pos.z, color: '#cbd5e1', kind: 'car' });
    });
    if (activeMission) {
      blips.push({ x: activeMission.x, z: activeMission.z, color: '#facc15', kind: 'mission' });
    } else if (waypointPoiId) {
      const wp = RP_LOCATIONS.find((l) => l.id === waypointPoiId);
      if (wp) blips.push({ x: wp.padX, z: wp.padZ, color: '#facc15', kind: 'mission' });
    }
    remoteList.forEach((rm) => blips.push({ x: rm.x, z: rm.z, color: '#4ade80', kind: 'remote' }));

    return {
      cash,
      bank,
      health,
      armor,
      wantedStars,
      wantedCooldownRatio: wantedStars > 0 ? Math.max(0, Math.min(1, wantedTimer / 18)) : 0,
      role,
      inVehicle: Boolean(activeCar),
      vehicleName: activeCar?.name ?? null,
      vehicleKind: activeCar?.kind ?? null,
      speedKmh: activeCar ? Math.round(Math.abs(activeCar.speed) * 3.2) : 0,
      boostCharge: Math.round(boostCharge),
      boosting: lastBoosting,
      sirenOn: Boolean(activeCar?.sirenOn),
      nearestPoi,
      nearestCarName,
      missionTitle: activeMission?.label ?? null,
      missionPayout: activeMission?.payout ?? 0,
      waypointLabel: waypointPoiId ? RP_LOCATIONS.find((l) => l.id === waypointPoiId)?.label ?? null : null,
      bustedTimer,
      playerX: px,
      playerZ: pz,
      playerYaw: pyaw,
      blips,
      pedestrianCount: peds.length,
      trafficCount: vehicles.length,
      statusBanner: statusBanner && performance.now() < statusBanner.expiresAt
        ? { id: statusBanner.id, text: statusBanner.text, color: statusBanner.color }
        : null,
    };
  };

  const dispose = () => {
    peds.forEach((p) => p.rig.dispose());
    grassTex.dispose();
    asphaltTex.dispose();
    sidewalkTex.dispose();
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
    spawnVehicle,
    setWaypoint: (id) => {
      waypointPoiId = id;
    },
    bribePolice,
    honk,
    toggleSiren,
    reset,
    dispose,
  };
}
