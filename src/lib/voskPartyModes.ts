import * as THREE from 'three';
import {
  CarRig,
  CarStyleId,
  CharacterRig,
  buildStylizedCar,
  buildStylizedHero,
} from './voskWorldAssets';
import { WorldOutfitId } from './voskWorldNet';

export type GameModeId = 'valley' | 'cityrp' | 'fallguys' | 'hexdrop' | 'rally';

export interface GameModeOption {
  id: GameModeId;
  title: string;
  subtitle: string;
  badge: string;
  playersLabel: string;
  accent: string;
  gradient: string;
  controlsHint: string;
}

export const GAME_MODES: GameModeOption[] = [
  {
    id: 'cityrp',
    title: 'VOSK CITY RP',
    subtitle: 'Cartoon GTA-style open city: traffic, NPCs, police, jobs & heists!',
    badge: 'NEW · RP',
    playersLabel: '1–8 Players · Alive City',
    accent: '#F59E0B',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 52%, #0284C7 100%)',
    controlsHint: 'WASD · F Hijack Car · E Interact · P Phone · H Horn',
  },
  {
    id: 'fallguys',
    title: 'FALL VOSK',
    subtitle: 'Obstacle race: sweepers, bumpers, hex dash & Crown gate!',
    badge: 'HOT · PARTY',
    playersLabel: '1–8 Players + Bots',
    accent: '#F472B6',
    gradient: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 55%, #38BDF8 100%)',
    controlsHint: 'WASD Move · Space Jump · Reach the Crown!',
  },
  {
    id: 'hexdrop',
    title: 'HEX DROP',
    subtitle: '6-layer slow-crumbling hexagon arena. Last hero standing wins!',
    badge: 'SURVIVAL',
    playersLabel: '1–8 Players + Bots',
    accent: '#FACC15',
    gradient: 'linear-gradient(135deg, #F59E0B 0%, #EF4444 55%, #EC4899 100%)',
    controlsHint: 'WASD Move · Space Jump · Tiles crack slowly!',
  },
  {
    id: 'rally',
    title: 'STUNT RALLY',
    subtitle: 'Huge winding space highway circuit with 8 boost pads & skyline!',
    badge: 'RACING',
    playersLabel: '1–8 Racers + AI',
    accent: '#38BDF8',
    gradient: 'linear-gradient(135deg, #06B6D4 0%, #3B82F6 55%, #A855F7 100%)',
    controlsHint: 'W/S Gas · A/D Steer · Shift Turbo · 2 Laps',
  },
  {
    id: 'valley',
    title: 'VOSK VALLEY',
    subtitle: 'Free-roam open world with cars, VR districts, NPCs & stars.',
    badge: 'OPEN WORLD',
    playersLabel: 'Free Roam',
    accent: '#4ADE80',
    gradient: 'linear-gradient(135deg, #10B981 0%, #0EA5E9 55%, #6366F1 100%)',
    controlsHint: 'WASD · F Drive · Shift Boost · E Open VR',
  },
];

export interface PartyStanding {
  id: string;
  name: string;
  isSelf: boolean;
  isBot: boolean;
  progress: number;
  finished: boolean;
  eliminated: boolean;
  color: string;
}

export interface PartyHudState {
  mode: GameModeId;
  phase: 'countdown' | 'playing' | 'finished' | 'eliminated';
  countdown: number;
  elapsedMs: number;
  checkpoint: number;
  totalCheckpoints: number;
  rank: number;
  totalRacers: number;
  aliveCount: number;
  lap: number;
  totalLaps: number;
  speedKmh: number;
  boostCharge: number;
  boosting: boolean;
  finishTimeMs: number | null;
  winnerName: string | null;
  standings: PartyStanding[];
}

interface HexTile {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  x: number;
  y: number;
  z: number;
  r: number;
  state: 'solid' | 'triggered' | 'dropped';
  timer: number;
  autoRespawn: boolean;
}

interface SweeperBar {
  pivot: THREE.Group;
  y: number;
  halfLen: number;
  speed: number;
  angle: number;
}

interface MovingPlat {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfD: number;
  amp: number;
  speed: number;
  phase: number;
  dx: number;
}

interface BumperPillar {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  radius: number;
  pulse: number;
}

interface BotRacer {
  id: string;
  name: string;
  color: string;
  rig: CharacterRig;
  pos: THREE.Vector3;
  velY: number;
  yaw: number;
  speed: number;
  laneX: number;
  walkPhase: number;
  checkpoint: number;
  finished: boolean;
  eliminated: boolean;
  finishTimeMs: number | null;
  jumpCd: number;
  knockX: number;
  knockZ: number;
}

interface RivalCar {
  id: string;
  name: string;
  color: string;
  rig: CarRig;
  angle: number; // parameter along oval track
  laneOffset: number;
  speed: number; // rad/s angular approx scaled by track
  lapsDone: number;
  finished: boolean;
  wheelSpin: number;
}

const BOT_NAMES = ['Nova', 'Pebble', 'Turbo', 'Mochi', 'Zappy', 'Pippa', 'Bongo'];
const BOT_OUTFITS: WorldOutfitId[] = ['bard', 'knight', 'mage', 'alchemist', 'ranger', 'scout', 'bard'];
const BOT_COLORS = ['#F472B6', '#FB923C', '#A78BFA', '#FACC15', '#34D399', '#38BDF8', '#FB7185'];

const TRACK_RX = 82;
const TRACK_RZ = 58;
const TRACK_HALF_W = 8.4;
const RALLY_LAPS = 2;

function getRallyRadiusOffset(angle: number): number {
  return Math.sin(angle * 3) * 6.5 + Math.cos(angle * 2) * 4.2;
}

function getRallyPoint(angle: number, lane = 0): { x: number; z: number; yaw: number; tx: number; tz: number } {
  const w = getRallyRadiusOffset(angle);
  const x = Math.cos(angle) * (TRACK_RX + w + lane);
  const z = Math.sin(angle) * (TRACK_RZ + w * 0.72 + lane);
  const eps = 0.01;
  const w2 = getRallyRadiusOffset(angle + eps);
  const x2 = Math.cos(angle + eps) * (TRACK_RX + w2 + lane);
  const z2 = Math.sin(angle + eps) * (TRACK_RZ + w2 * 0.72 + lane);
  const tx = x2 - x;
  const tz = z2 - z;
  return { x, z, yaw: Math.atan2(tx, tz), tx, tz };
}

function createArchBannerTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.font = '900 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 2; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildArch(
  title: string,
  color: string,
  width: number,
  height: number,
  accent: string
): THREE.Group {
  const g = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.45, 0.55, height, 10);
  const postMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 });
  const lp = new THREE.Mesh(postGeo, postMat);
  lp.position.set(-width / 2, height / 2, 0);
  const rp = new THREE.Mesh(postGeo, postMat);
  rp.position.set(width / 2, height / 2, 0);
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(width + 1.4, 2.2, 1.1),
    new THREE.MeshBasicMaterial({ map: createArchBannerTexture(title, color, accent) })
  );
  beam.position.set(0, height + 0.6, 0);
  g.add(lp, rp, beam);
  return g;
}

function buildCrownMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    emissive: '#D97706',
    emissiveIntensity: 0.5,
    metalness: 0.78,
    roughness: 0.2,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, 0.9, 8), mat);
  g.add(base);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 5), mat);
    spike.position.set(Math.cos(a) * 1.15, 0.85, Math.sin(a) * 1.15);
    g.add(spike);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#38BDF8' : '#F472B6' })
    );
    gem.position.set(Math.cos(a) * 1.38, 0.05, Math.sin(a) * 1.38);
    g.add(gem);
  }
  return g;
}

export interface PartyModeRuntime {
  group: THREE.Group;
  mode: GameModeId;
  getHud: (selfName: string, selfColor: string, remoteList: Array<{ uid: string; name: string; z: number; y: number }>) => PartyHudState;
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
  playerCarRig: CarRig;
  reset: () => void;
  dispose: () => void;
}

export function createPartyModeRuntime(
  mode: Exclude<GameModeId, 'valley' | 'cityrp'>,
  shadowTex: THREE.CanvasTexture,
  selfOutfitId: WorldOutfitId
): PartyModeRuntime {
  const group = new THREE.Group();
  const hexTiles: HexTile[] = [];
  const sweepers: SweeperBar[] = [];
  const movingPlats: MovingPlat[] = [];
  const bumpers: BumperPillar[] = [];
  const bots: BotRacer[] = [];
  const rivalCars: RivalCar[] = [];
  const pendulums: Array<{ pivot: THREE.Group; x: number; y: number; z: number; phase: number }> = [];
  const boostPads: Array<{ x: number; z: number; angle: number; mesh: THREE.Mesh }> = [];
  let crownMesh: THREE.Group | null = null;

  // Player car used in Stunt Rally
  const playerCarRig = buildStylizedCar('self-rally-gt', 'Vosk GT', 'gt', TRACK_RX, 0, Math.PI / 2);
  playerCarRig.root.visible = mode === 'rally';
  group.add(playerCarRig.root);

  // Runtime state
  let phase: 'countdown' | 'playing' | 'finished' | 'eliminated' = 'countdown';
  let countdownTimer = 3.2;
  let elapsedMs = 0;
  let checkpoint = 0;
  let knockX = 0;
  let knockZ = 0;
  let finishTimeMs: number | null = null;
  let winnerName: string | null = null;
  let boostCharge = 100;
  let carSpeed = 0;
  let carAngle = 0;
  let carLane = 0;
  let carLap = 1;
  let carMaxSector = 0;
  let carWheelSpin = 0;
  let carSteer = 0;
  let totalCheckpoints = 3;
  let lastSelfZ = 3.5;
  let lastBoosting = false;

  // Floating decorative clouds beneath every party arena
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 });
  for (let i = 0; i < 18; i += 1) {
    const cg = new THREE.Group();
    const ang = (i / 18) * Math.PI * 2;
    const rad = 28 + (i % 4) * 18;
    cg.position.set(
      Math.cos(ang) * rad,
      mode === 'fallguys' ? -12 - (i % 3) * 4 : -14 - (i % 3) * 5,
      mode === 'fallguys' ? -72 + Math.sin(ang) * 78 : Math.sin(ang) * rad
    );
    for (let k = 0; k < 3; k += 1) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(4.5 + (k % 2) * 2.5, 1), cloudMat);
      puff.position.set((k - 1) * 4.5, (k % 2) * 1.4, 0);
      puff.scale.set(1.4, 0.55, 1.1);
      cg.add(puff);
    }
    group.add(cg);
  }

  // Static solid box platforms for Fall Vosk
  const solidBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; y: number; rampToY?: number; rampZStart?: number; rampZEnd?: number }> = [];

  const addBlock = (cx: number, cy: number, cz: number, w: number, h: number, d: number, color: string, register = true) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.06 })
    );
    m.position.set(cx, cy - h / 2, cz);
    group.add(m);
    if (register) {
      solidBoxes.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        y: cy,
      });
    }
    return m;
  };

  if (mode === 'fallguys') {
    totalCheckpoints = 3;
    // Start Plaza
    addBlock(0, 0, 0, 22, 1.6, 18, '#38BDF8');
    // Checker start line
    const startLine = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 2.2),
      new THREE.MeshBasicMaterial({ map: createCheckeredTexture() })
    );
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, 0.04, -5.5);
    group.add(startLine);

    const startArch = buildArch('FALL VOSK', '#EC4899', 18, 6.2, '#FEF08A');
    startArch.position.set(0, 0, -6.5);
    group.add(startArch);

    // Side pink rails on start
    addBlock(-10.5, 0.7, 0, 1, 0.7, 18, '#F472B6', false);
    addBlock(10.5, 0.7, 0, 1, 0.7, 18, '#F472B6', false);

    // Section 1: Spinning Sweeper Deck (-9 to -43)
    addBlock(0, 0, -26, 18, 1.4, 34, '#A78BFA');
    addBlock(0, 0.03, -26, 14, 0.06, 32, '#C4B5FD', false);
    [-19, -32].forEach((sz, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.9, sz);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.3, 1.8, 14),
        new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3 })
      );
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.48, 15.6, 12),
        new THREE.MeshStandardMaterial({ color: i === 0 ? '#FB7185' : '#FACC15', roughness: 0.3, emissive: i === 0 ? '#BE123C' : '#CA8A04', emissiveIntensity: 0.25 })
      );
      bar.rotation.z = Math.PI / 2;
      pivot.add(hub, bar);
      group.add(pivot);
      sweepers.push({ pivot, y: 0.9, halfLen: 7.8, speed: i === 0 ? 1.85 : -2.2, angle: i * 1.4 });
    });

    // Checkpoint 1 Deck (-43 to -51)
    addBlock(0, 0, -47, 20, 1.4, 8, '#34D399');
    const cp1 = buildArch('CHECKPOINT 1', '#10B981', 16, 5.2, '#FFFFFF');
    cp1.position.set(0, 0, -47);
    group.add(cp1);

    // Section 2: Sliding Sky Bridges (-51 to -81)
    [
      { z: -57, amp: 5.5, speed: 1.5, phase: 0, color: '#FACC15' },
      { z: -66, amp: 6.2, speed: 1.85, phase: 1.9, color: '#FB923C' },
      { z: -75, amp: 5.2, speed: 1.65, phase: 3.4, color: '#38BDF8' },
    ].forEach((p) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 1.2, 6.2),
        new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.35 })
      );
      m.position.set(0, -0.6, p.z);
      group.add(m);
      movingPlats.push({ mesh: m, x: 0, y: 0, z: p.z, halfW: 4.25, halfD: 3.1, amp: p.amp, speed: p.speed, phase: p.phase, dx: 0 });
    });

    // Checkpoint 2 Deck (-81 to -89)
    addBlock(0, 0, -85, 20, 1.4, 8, '#34D399');
    const cp2 = buildArch('CHECKPOINT 2', '#06B6D4', 16, 5.2, '#FFFFFF');
    cp2.position.set(0, 0, -85);
    group.add(cp2);

    // Section 3: Bumper Gauntlet (-89 to -118)
    addBlock(0, 0, -103.5, 20, 1.4, 29, '#F472B6');
    const bumperCoords: Array<[number, number]> = [
      [-5.2, -94],
      [5.2, -94],
      [0, -100],
      [-5.8, -105],
      [5.8, -105],
      [-2.8, -112],
      [2.8, -112],
    ];
    bumperCoords.forEach(([bx, bz], i) => {
      const bm = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.75, 2.3, 16),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#FDE047' : '#22D3EE',
          emissive: i % 2 === 0 ? '#CA8A04' : '#0284C7',
          emissiveIntensity: 0.25,
          roughness: 0.25,
        })
      );
      bm.position.set(bx, 1.15, bz);
      const cap = new THREE.Mesh(
        new THREE.TorusGeometry(1.52, 0.22, 8, 20),
        new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.y = 0.8;
      bm.add(cap);
      group.add(bm);
      bumpers.push({ mesh: bm, x: bx, y: 1.15, z: bz, radius: 1.95, pulse: 0 });
    });

    // Overhead swinging foam hammer across bumper center
    const penPivot = new THREE.Group();
    penPivot.position.set(0, 9.5, -103.5);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 8.2, 8),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0' })
    );
    rod.position.y = -4.1;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: '#EC4899', emissive: '#9D174D', emissiveIntensity: 0.3 })
    );
    head.rotation.z = Math.PI / 2;
    head.position.y = -8.0;
    penPivot.add(rod, head);
    group.add(penPivot);
    pendulums.push({ pivot: penPivot, x: 0, y: 1.5, z: -103.5, phase: 0 });

    // Checkpoint 3 Deck (-118 to -125)
    addBlock(0, 0, -121.5, 20, 1.4, 7, '#34D399');
    const cp3 = buildArch('FINAL DASH!', '#F59E0B', 16, 5.2, '#FFFFFF');
    cp3.position.set(0, 0, -121.5);
    group.add(cp3);

    // Section 4: Disappearing Pastel Hex Tiles (-126 to -144)
    const hexGeo = new THREE.CylinderGeometry(1.72, 1.72, 0.55, 6);
    const tileColors = ['#38BDF8', '#FACC15', '#F472B6', '#A78BFA', '#34D399'];
    for (let row = 0; row < 6; row += 1) {
      const z = -126.8 - row * 2.95;
      const offsetX = (row % 2) * 1.55;
      for (let col = -2; col <= 2; col += 1) {
        const x = col * 3.1 + offsetX - 0.75;
        const cHex = tileColors[(row + col + 10) % tileColors.length];
        const baseColor = new THREE.Color(cHex);
        const mat = new THREE.MeshStandardMaterial({ color: baseColor.clone(), roughness: 0.3 });
        const mesh = new THREE.Mesh(hexGeo, mat);
        mesh.position.set(x, -0.25, z);
        group.add(mesh);
        hexTiles.push({ mesh, mat, baseColor, x, y: 0, z, r: 1.9, state: 'solid', timer: 0, autoRespawn: true });
      }
    }

    // Finish Ramp & Giant Crown Gate (-145 to -162)
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1.2, 10),
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3 })
    );
    ramp.position.set(0, 0.65, -149.2);
    ramp.rotation.x = 0.24;
    group.add(ramp);
    solidBoxes.push({
      minX: -8,
      maxX: 8,
      minZ: -154.2,
      maxZ: -144.2,
      y: 0,
      rampToY: 2.3,
      rampZStart: -144.2,
      rampZEnd: -154.2,
    });

    addBlock(0, 2.3, -158.5, 20, 1.6, 10, '#FDE047');
    const finishArch = buildArch('★ CROWN ★', '#F59E0B', 18, 6.8, '#FFFFFF');
    finishArch.position.set(0, 2.3, -157.5);
    group.add(finishArch);
    crownMesh = buildCrownMesh();
    crownMesh.position.set(0, 5.2, -159.5);
    group.add(crownMesh);

    // Spawn 7 lively AI Bean Bots!
    for (let i = 0; i < 7; i += 1) {
      const rig = buildStylizedHero(BOT_OUTFITS[i], shadowTex);
      const bx = -6 + (i % 4) * 4;
      const bz = 2.5 - Math.floor(i / 4) * 2.8;
      rig.root.position.set(bx, 0, bz);
      group.add(rig.root);
      bots.push({
        id: `bot-${i}`,
        name: BOT_NAMES[i],
        color: BOT_COLORS[i],
        rig,
        pos: new THREE.Vector3(bx, 0, bz),
        velY: 0,
        yaw: Math.PI,
        speed: 7.4 + Math.random() * 2.6,
        laneX: -6 + i * 2,
        walkPhase: Math.random() * 5,
        checkpoint: 0,
        finished: false,
        eliminated: false,
        finishTimeMs: null,
        jumpCd: 0.4 + Math.random() * 0.8,
        knockX: 0,
        knockZ: 0,
      });
    }
  } else if (mode === 'hexdrop') {
    totalCheckpoints = 1;
    // 6 stacked high-altitude hexagonal survival layers (12m vertical spacing so camera is never blinded!)
    const hexGeo = new THREE.CylinderGeometry(1.86, 1.86, 0.48, 6);
    const layerDefs = [
      { y: 60, color: '#38BDF8' },
      { y: 48, color: '#A78BFA' },
      { y: 36, color: '#F472B6' },
      { y: 24, color: '#FB7185' },
      { y: 12, color: '#FB923C' },
      { y: 0, color: '#FACC15' },
    ];
    const spacing = 3.38;
    layerDefs.forEach((layer) => {
      const baseColor = new THREE.Color(layer.color);
      for (let q = -4; q <= 4; q += 1) {
        for (let r = -4; r <= 4; r += 1) {
          if (Math.abs(q + r) > 4) continue;
          const x = spacing * (q + r / 2);
          const z = spacing * (r * 0.866);
          const mat = new THREE.MeshStandardMaterial({
            color: baseColor.clone(),
            emissive: baseColor.clone(),
            emissiveIntensity: 0.14,
            roughness: 0.34,
            metalness: 0.08,
          });
          const mesh = new THREE.Mesh(hexGeo, mat);
          mesh.position.set(x, layer.y - 0.24, z);
          group.add(mesh);
          hexTiles.push({
            mesh,
            mat,
            baseColor,
            x,
            y: layer.y,
            z,
            r: 2.04,
            state: 'solid',
            timer: 0,
            autoRespawn: false,
          });
        }
      }
    });

    // Spawn 7 AI Bots on the top layer (y = 60)!
    for (let i = 0; i < 7; i += 1) {
      const ang = (i / 7) * Math.PI * 2;
      const rig = buildStylizedHero(BOT_OUTFITS[i], shadowTex);
      const bx = Math.cos(ang) * 7.6;
      const bz = Math.sin(ang) * 7.6;
      rig.root.position.set(bx, 60, bz);
      group.add(rig.root);
      bots.push({
        id: `bot-${i}`,
        name: BOT_NAMES[i],
        color: BOT_COLORS[i],
        rig,
        pos: new THREE.Vector3(bx, 60, bz),
        velY: 0,
        yaw: ang + Math.PI,
        speed: 6.0 + Math.random() * 1.8,
        laneX: 0,
        walkPhase: Math.random() * 5,
        checkpoint: 0,
        finished: false,
        eliminated: false,
        finishTimeMs: null,
        jumpCd: 0.6 + Math.random() * 1.1,
        knockX: 0,
        knockZ: 0,
      });
    }
  } else if (mode === 'rally') {
    totalCheckpoints = 4;
    // MASSIVE Winding Neon Grand Prix Space Highway Circuit!
    const segs = 96;
    const roadMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.58, metalness: 0.28 });
    const railOuterMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
    const railInnerMat = new THREE.MeshBasicMaterial({ color: '#F472B6' });
    const stripeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const lampMat = new THREE.MeshBasicMaterial({ color: '#a5f3fc' });
    for (let i = 0; i < segs; i += 1) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = getRallyPoint(a0, 0);
      const p1 = getRallyPoint(a1, 0);
      const pm = getRallyPoint((a0 + a1) / 2, 0);
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z) + 1.2;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2, 1.3, len), roadMat);
      slab.position.set(pm.x, -0.65, pm.z);
      slab.rotation.y = pm.yaw;
      group.add(slab);

      // Double dashed highway lane stripes!
      [-2.8, 2.8].forEach((lx) => {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.28, len * 0.55), stripeMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(lx, 0.68, 0);
        slab.add(stripe);
      });

      const ro = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, len), railOuterMat);
      ro.position.set(TRACK_HALF_W - 0.18, 1.05, 0);
      const ri = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, len), railInnerMat);
      ri.position.set(-TRACK_HALF_W + 0.18, 1.05, 0);
      slab.add(ro, ri);

      // Cyber highway streetlights every 6 segments
      if (i % 6 === 0) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6.2, 6), roadMat);
        pole.position.set(TRACK_HALF_W - 0.2, 3.1, 0);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.24, 0.5), lampMat);
        lamp.position.set(-0.75, 3.1, 0);
        pole.add(lamp);
        slab.add(pole);
      }
    }

    // Start / Finish Gate & 3 Checkpoint Neon Arches
    const startPt = getRallyPoint(0, 0);
    const startGate = buildArch('RALLY · 2 LAPS', '#38BDF8', 17.6, 7.6, '#FEF08A');
    startGate.position.set(startPt.x, 0, startPt.z);
    startGate.rotation.y = startPt.yaw;
    group.add(startGate);

    [Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((ca, idx) => {
      const cp = getRallyPoint(ca, 0);
      const gate = buildArch(`SECTOR ${idx + 2}`, idx === 1 ? '#F472B6' : '#A78BFA', 17.4, 7.0, '#FFFFFF');
      gate.position.set(cp.x, 0, cp.z);
      gate.rotation.y = cp.yaw;
      group.add(gate);
    });

    // Cyber Skyline Towers inside the circuit infield & outer rim!
    const towerColors = ['#1e1b4b', '#172554', '#2e1065', '#0f172a'];
    for (let i = 0; i < 18; i += 1) {
      const ta = (i / 18) * Math.PI * 2;
      const dist = i % 2 === 0 ? 32 + (i % 3) * 8 : 112 + (i % 3) * 14;
      const th = 18 + (i % 5) * 12;
      const tw = 6 + (i % 3) * 3;
      const tm = new THREE.Mesh(
        new THREE.BoxGeometry(tw, th, tw),
        new THREE.MeshStandardMaterial({
          color: towerColors[i % towerColors.length],
          emissive: i % 2 === 0 ? '#1d4ed8' : '#7e22ce',
          emissiveIntensity: 0.28,
          roughness: 0.35,
          metalness: 0.65,
        })
      );
      tm.position.set(Math.cos(ta) * dist, th / 2 - 14, Math.sin(ta) * dist);
      group.add(tm);
    }

    // 8 Glowing Turbo Boost Pads around the huge highway!
    [0.35, 1.1, 1.9, 2.7, 3.5, 4.3, 5.1, 5.85].forEach((ba) => {
      const bp = getRallyPoint(ba, (Math.sin(ba * 5) > 0 ? 2.2 : -2.2));
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 7.2),
        new THREE.MeshBasicMaterial({ color: '#4ADE80' })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = -bp.yaw;
      pad.position.set(bp.x, 0.08, bp.z);
      group.add(pad);
      boostPads.push({ x: bp.x, z: bp.z, angle: ba, mesh: pad });
    });

    // 3 AI Rival Cars
    const rivalSpecs: Array<{ style: CarStyleId; name: string; color: string; lane: number; speed: number }> = [
      { style: 'buggy', name: 'Nova Buggy', color: '#fb923c', lane: -4.2, speed: 0.28 },
      { style: 'muscle', name: 'Vex Drift', color: '#f472b6', lane: 3.8, speed: 0.31 },
      { style: 'gt', name: 'Ace GT', color: '#facc15', lane: 0.4, speed: 0.26 },
    ];
    rivalSpecs.forEach((sp, i) => {
      const p0 = getRallyPoint(-0.08 - i * 0.05, sp.lane);
      const rig = buildStylizedCar(`ai-${i}`, sp.name, sp.style, p0.x, p0.z, p0.yaw);
      group.add(rig.root);
      rivalCars.push({
        id: `rival-${i}`,
        name: sp.name,
        color: sp.color,
        rig,
        angle: -0.08 - i * 0.05,
        laneOffset: sp.lane,
        speed: sp.speed,
        lapsDone: 0,
        finished: false,
        wheelSpin: 0,
      });
    });
  }

  const reset = () => {
    phase = 'countdown';
    countdownTimer = 3.2;
    elapsedMs = 0;
    checkpoint = 0;
    knockX = 0;
    knockZ = 0;
    finishTimeMs = null;
    winnerName = null;
    boostCharge = 100;
    carSpeed = 0;
    carAngle = 0;
    carLane = -1.6;
    carLap = 1;
    carMaxSector = 0;
    carSteer = 0;

    hexTiles.forEach((t) => {
      t.state = 'solid';
      t.timer = 0;
      t.mesh.visible = true;
      t.mesh.position.set(t.x, t.y - 0.24, t.z);
      t.mat.color.copy(t.baseColor);
      t.mat.emissive.copy(t.baseColor);
      t.mat.emissiveIntensity = 0.14;
    });

    bots.forEach((b, i) => {
      b.finished = false;
      b.eliminated = false;
      b.finishTimeMs = null;
      b.checkpoint = 0;
      b.velY = 0;
      b.knockX = 0;
      b.knockZ = 0;
      b.rig.root.visible = true;
      if (mode === 'fallguys') {
        b.pos.set(-6 + (i % 4) * 4, 0, 2.5 - Math.floor(i / 4) * 2.8);
      } else if (mode === 'hexdrop') {
        const ang = (i / 7) * Math.PI * 2;
        b.pos.set(Math.cos(ang) * 7.6, 60, Math.sin(ang) * 7.6);
      }
      b.rig.root.position.copy(b.pos);
    });

    rivalCars.forEach((rc, i) => {
      rc.angle = -0.08 - i * 0.05;
      rc.lapsDone = 0;
      rc.finished = false;
    });
  };

  const getCheckpointSpawn = (cp: number): [number, number, number] => {
    if (mode === 'hexdrop') return [0, 60, 0];
    if (cp >= 3) return [0, 0.2, -121.5];
    if (cp === 2) return [0, 0.2, -85];
    if (cp === 1) return [0, 0.2, -47];
    return [0, 0.2, 3.5];
  };

  const getFloorY = (x: number, z: number, curY: number): number | null => {
    let best: number | null = null;
    if (mode === 'fallguys') {
      for (const b of solidBoxes) {
        if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
          let sy = b.y;
          if (b.rampToY !== undefined && b.rampZStart !== undefined && b.rampZEnd !== undefined) {
            const t = THREE.MathUtils.clamp((z - b.rampZStart) / (b.rampZEnd - b.rampZStart), 0, 1);
            sy = b.y + t * (b.rampToY - b.y);
          }
          if (curY >= sy - 1.4 && (best === null || sy > best)) best = sy;
        }
      }
      for (const mp of movingPlats) {
        if (x >= mp.x - mp.halfW && x <= mp.x + mp.halfW && z >= mp.z - mp.halfD && z <= mp.z + mp.halfD) {
          if (curY >= mp.y - 1.2 && (best === null || mp.y > best)) best = mp.y;
        }
      }
    }
    for (const ht of hexTiles) {
      if (ht.state === 'dropped') continue;
      if (Math.hypot(x - ht.x, z - ht.z) <= ht.r) {
        if (curY >= ht.y - 1.1 && (best === null || ht.y > best)) best = ht.y;
      }
    }
    return best;
  };

  const triggerTileUnder = (x: number, y: number, z: number) => {
    for (const ht of hexTiles) {
      if (ht.state !== 'solid') continue;
      if (Math.abs(y - ht.y) < 0.7 && Math.hypot(x - ht.x, z - ht.z) <= ht.r * 0.92) {
        ht.state = 'triggered';
        ht.timer = mode === 'hexdrop' ? 2.05 : 2.15;
        ht.mat.color.set('#fde047');
        ht.mat.emissive.set('#ca8a04');
        ht.mat.emissiveIntensity = 0.35;
      }
    }
  };

  const step: PartyModeRuntime['step'] = (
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

    if (crownMesh) {
      crownMesh.rotation.y = elapsed * 1.8;
      crownMesh.position.y = 5.1 + Math.sin(elapsed * 3) * 0.35;
    }

    // Update countdown
    if (phase === 'countdown') {
      const prev = Math.ceil(countdownTimer);
      countdownTimer -= dt;
      const cur = Math.ceil(countdownTimer);
      if (cur !== prev && cur > 0) sound(520, 520, 0.12, 0.06);
      if (countdownTimer <= 0) {
        phase = 'playing';
        sound(780, 1040, 0.25, 0.08);
        onToast('GO! GO! GO!', '#4ADE80');
      }
    } else if (phase === 'playing') {
      elapsedMs += dt * 1000;
    }

    // Animate moving platforms
    movingPlats.forEach((mp) => {
      const prevX = mp.x;
      mp.x = Math.sin(elapsed * mp.speed + mp.phase) * mp.amp;
      mp.dx = mp.x - prevX;
      mp.mesh.position.x = mp.x;
    });

    // Animate sweepers
    sweepers.forEach((sw) => {
      sw.angle += sw.speed * dt;
      sw.pivot.rotation.y = sw.angle;
    });

    // Animate swinging pendulums
    pendulums.forEach((p) => {
      p.pivot.rotation.z = Math.sin(elapsed * 2.1 + p.phase) * 0.9;
    });

    // Pulse bumpers
    bumpers.forEach((b) => {
      if (b.pulse > 0) {
        b.pulse = Math.max(0, b.pulse - dt * 5);
        b.mesh.scale.set(1 + b.pulse * 0.28, 1, 1 + b.pulse * 0.28);
      }
    });

    // Slowly crumble triggered hex tiles with 3-stage warning (yellow -> orange -> red shake & sink!)
    hexTiles.forEach((ht) => {
      if (ht.state === 'triggered') {
        ht.timer -= dt;
        if (ht.timer > 1.3) {
          // Stage 1: warm yellow warning glow
          ht.mat.color.set('#fde047');
          ht.mat.emissive.set('#ca8a04');
          ht.mat.emissiveIntensity = 0.28 + Math.sin(elapsed * 8) * 0.1;
          ht.mesh.position.y = ht.y - 0.24;
        } else if (ht.timer > 0.65) {
          // Stage 2: bright orange + gentle tremble
          ht.mat.color.set('#fb923c');
          ht.mat.emissive.set('#ea580c');
          ht.mat.emissiveIntensity = 0.42;
          ht.mesh.position.y = ht.y - 0.28 - Math.abs(Math.sin(elapsed * 18)) * 0.05;
        } else {
          // Stage 3: vivid red flash + shake & slow sink before breaking!
          ht.mat.color.set(Math.sin(elapsed * 32) > 0 ? '#ef4444' : '#fca5a5');
          ht.mat.emissive.set('#b91c1c');
          ht.mat.emissiveIntensity = 0.58;
          const sink = (0.65 - Math.max(0, ht.timer)) * 0.35;
          ht.mesh.position.y = ht.y - 0.30 - sink - Math.abs(Math.sin(elapsed * 36)) * 0.08;
        }
        if (ht.timer <= 0) {
          ht.state = 'dropped';
          ht.timer = 5.4;
          ht.mesh.visible = false;
        }
      } else if (ht.state === 'dropped' && ht.autoRespawn) {
        ht.timer -= dt;
        if (ht.timer <= 0) {
          ht.state = 'solid';
          ht.mesh.visible = true;
          ht.mesh.position.y = ht.y - 0.24;
          ht.mat.color.copy(ht.baseColor);
          ht.mat.emissive.copy(ht.baseColor);
          ht.mat.emissiveIntensity = 0.14;
        }
      }
      // Hide upper layers strictly above the player in Hex Drop so the camera is NEVER blinded!
      if (mode === 'hexdrop' && ht.state !== 'dropped') {
        ht.mesh.visible = ht.y <= selfPos.y + 4.2;
      }
    });

    // Boost pads glow pulse
    boostPads.forEach((bp, i) => {
      const mat = bp.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(Math.sin(elapsed * 8 + i) > 0 ? '#4ADE80' : '#38BDF8');
    });

    // ---- STUNT RALLY MODE (car racing!) ----
    if (mode === 'rally') {
      selfCarRef.active = true;
      playerCarRig.root.visible = true;
      const canDrive = phase === 'playing' || phase === 'finished';
      const accel = canDrive ? (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) : 0;
      const steer = canDrive ? (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) : 0;
      const wantBoost = canDrive && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && accel > 0 && boostCharge > 2;
      boosting = wantBoost;
      if (wantBoost) boostCharge = Math.max(0, boostCharge - dt * 32);
      else boostCharge = Math.min(100, boostCharge + dt * 15);

      const maxSpd = boosting ? 48 : 34;
      if (accel !== 0) carSpeed += accel * (boosting ? 38 : 26) * dt;
      else carSpeed *= Math.pow(0.22, dt);
      carSpeed = THREE.MathUtils.clamp(carSpeed, -10, maxSpd);

      // Update lane & angle along smooth oval
      const speedNorm = THREE.MathUtils.clamp(carSpeed / 12, -1, 1);
      carLane = THREE.MathUtils.clamp(carLane - steer * 11 * Math.abs(speedNorm) * dt, -TRACK_HALF_W + 1.8, TRACK_HALF_W - 1.8);
      carSteer = THREE.MathUtils.damp(carSteer, steer * 0.4, 10, dt);

      const avgR = (TRACK_RX + TRACK_RZ) / 2;
      const prevSector = Math.floor((((carAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2));
      carAngle += (carSpeed / avgR) * dt;
      const curSector = Math.floor((((carAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2));

      if (curSector > carMaxSector && curSector - carMaxSector === 1) {
        carMaxSector = curSector;
      }
      if (prevSector === 3 && curSector === 0 && carMaxSector >= 2 && phase === 'playing') {
        carMaxSector = 0;
        if (carLap < RALLY_LAPS) {
          carLap += 1;
          sound(660, 990, 0.22, 0.08);
          onToast(`LAP ${carLap}/${RALLY_LAPS}!`, '#38BDF8');
        } else {
          phase = 'finished';
          finishTimeMs = elapsedMs;
          if (!winnerName) winnerName = 'YOU';
          sound(523, 1046, 0.4, 0.1);
          onToast('★ RACE COMPLETE!', '#FACC15');
        }
      }

      const pt = getRallyPoint(carAngle, carLane);
      const px = pt.x;
      const pz = pt.z;
      const yaw = pt.yaw;

      // Check boost pads
      boostPads.forEach((bp) => {
        if (Math.hypot(px - bp.x, pz - bp.z) < 5.4) {
          carSpeed = Math.max(carSpeed, 52);
          boostCharge = Math.min(100, boostCharge + 24);
        }
      });

      selfPos.set(px, 0, pz);
      lastSelfZ = pz;
      lastBoosting = boosting;
      selfYawRef.v = yaw;
      camOrbitYawRef.v = yaw + Math.PI;
      playerCarRig.root.position.copy(selfPos);
      playerCarRig.root.rotation.y = yaw;
      carWheelSpin += carSpeed * dt * 1.4;
      playerCarRig.frontWheels.forEach((fw) => {
        fw.rotation.y = carSteer;
        fw.children[0].rotation.x = carWheelSpin;
      });
      playerCarRig.rearWheels.forEach((rw) => {
        rw.rotation.x = carWheelSpin;
      });
      playerCarRig.boostFlames.forEach((fl) => {
        fl.visible = boosting || carSpeed > 40;
      });
      speedKmh = Math.round(Math.abs(carSpeed) * 3.1);

      // Update AI Rival Cars along the winding highway!
      rivalCars.forEach((rc) => {
        if (phase === 'playing' || phase === 'finished') {
          const prevA = rc.angle;
          rc.angle += rc.speed * dt;
          if (Math.floor(prevA / (Math.PI * 2)) < Math.floor(rc.angle / (Math.PI * 2))) {
            rc.lapsDone += 1;
            if (rc.lapsDone >= RALLY_LAPS && !rc.finished) {
              rc.finished = true;
              if (!winnerName) winnerName = rc.name;
            }
          }
        }
        const rp = getRallyPoint(rc.angle, rc.laneOffset);
        rc.rig.root.position.set(rp.x, 0, rp.z);
        rc.rig.root.rotation.y = rp.yaw;
        rc.wheelSpin += 20 * dt;
        rc.rig.frontWheels.forEach((fw) => (fw.children[0].rotation.x = rc.wheelSpin));
        rc.rig.rearWheels.forEach((rw) => (rw.rotation.x = rc.wheelSpin));
      });

      return {
        moving: speedKmh > 2,
        sprinting: boosting,
        airborne: false,
        boosting,
        speedKmh,
        boostCharge: Math.round(boostCharge),
        playerCarVisible: true,
      };
    }

    // ---- ON-FOOT PARTY MODES: FALL VOSK & HEX DROP ----
    selfCarRef.active = false;
    playerCarRig.root.visible = false;

    if (phase === 'playing') {
      let fwd = 0;
      let side = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) side -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) side += 1;

      if (fwd !== 0 || side !== 0) {
        moving = true;
        sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const spd = sprinting ? 12.2 : 9.4;
        const fx = -Math.sin(camOrbitYawRef.v);
        const fz = -Math.cos(camOrbitYawRef.v);
        const rx = Math.cos(camOrbitYawRef.v);
        const rz = -Math.sin(camOrbitYawRef.v);
        let mx = fx * fwd + rx * side;
        let mz = fz * fwd + rz * side;
        const mLen = Math.hypot(mx, mz) || 1;
        mx /= mLen;
        mz /= mLen;
        selfPos.x += mx * spd * dt;
        selfPos.z += mz * spd * dt;
        const tYaw = Math.atan2(mx, mz);
        let dy = tYaw - selfYawRef.v;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        selfYawRef.v += dy * Math.min(1, dt * 13);
      }

      // Apply knockback impulse
      selfPos.x += knockX * dt;
      selfPos.z += knockZ * dt;
      knockX *= Math.pow(0.05, dt);
      knockZ *= Math.pow(0.05, dt);

      // Floor collision & moving platform carry
      const floorY = getFloorY(selfPos.x, selfPos.z, selfPos.y);
      if (keys.has('Space') && floorY !== null && Math.abs(selfPos.y - floorY) < 0.28 && selfVelY.v <= 0) {
        selfVelY.v = 11.4;
        sound(300, 560, 0.14, 0.055);
      }

      if (floorY !== null && selfPos.y <= floorY + 0.12 && selfVelY.v <= 0) {
        selfPos.y = floorY;
        selfVelY.v = 0;
        triggerTileUnder(selfPos.x, floorY, selfPos.z);
        // Carry player on moving platform
        for (const mp of movingPlats) {
          if (Math.abs(selfPos.y - mp.y) < 0.3 && Math.abs(selfPos.x - mp.x) <= mp.halfW && Math.abs(selfPos.z - mp.z) <= mp.halfD) {
            selfPos.x += mp.dx;
          }
        }
      } else {
        selfPos.y += selfVelY.v * dt;
        selfVelY.v -= 25 * dt;
      }

      // Sweeper collision (jump over them!)
      sweepers.forEach((sw) => {
        if (selfPos.y > 1.35) return;
        const dx = selfPos.x;
        const dz = selfPos.z - sw.pivot.position.z;
        if (Math.hypot(dx, dz) > sw.halfLen + 0.5) return;
        const cosA = Math.cos(sw.angle);
        const sinA = Math.sin(sw.angle);
        const perp = Math.abs(-sinA * dx + cosA * dz);
        if (perp < 0.85) {
          knockX = -sinA * 18;
          knockZ = cosA * 18 + 9;
          selfVelY.v = 5.5;
          sound(190, 90, 0.18, 0.07, 'sawtooth');
        }
      });

      // Bumper bounce!
      bumpers.forEach((b) => {
        const dx = selfPos.x - b.x;
        const dz = selfPos.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < b.radius && selfPos.y < 2.6) {
          const nx = dx / (d || 1);
          const nz = dz / (d || 1);
          knockX = nx * 19;
          knockZ = nz * 19;
          selfVelY.v = 4.6;
          b.pulse = 1;
          sound(340, 720, 0.14, 0.065);
        }
      });

      // Checkpoints & Finish (Fall Vosk)
      if (mode === 'fallguys') {
        if (selfPos.z < -45 && checkpoint < 1) {
          checkpoint = 1;
          sound(523, 784, 0.2, 0.07);
          onToast('CHECKPOINT 1 REACHED!', '#34D399');
        }
        if (selfPos.z < -83 && checkpoint < 2) {
          checkpoint = 2;
          sound(523, 784, 0.2, 0.07);
          onToast('CHECKPOINT 2 REACHED!', '#38BDF8');
        }
        if (selfPos.z < -119 && checkpoint < 3) {
          checkpoint = 3;
          sound(523, 784, 0.2, 0.07);
          onToast('FINAL HEX DASH!', '#FACC15');
        }
        if (selfPos.z < -155.5 && selfPos.y >= 1.8) {
          phase = 'finished';
          finishTimeMs = elapsedMs;
          if (!winnerName) winnerName = 'YOU';
          sound(523, 1046, 0.45, 0.1);
          onToast('👑 YOU CLAIMED THE CROWN!', '#FACC15');
        }
        if (selfPos.y < -12) {
          const [sx, sy, sz] = getCheckpointSpawn(checkpoint);
          selfPos.set(sx, sy, sz);
          selfVelY.v = 0;
          knockX = 0;
          knockZ = 0;
          sound(220, 140, 0.18, 0.05);
        }
      } else if (mode === 'hexdrop') {
        if (selfPos.y < -8) {
          phase = 'eliminated';
          sound(240, 110, 0.35, 0.08, 'sawtooth');
          onToast('ELIMINATED! Watch the finale!', '#FB7185');
        }
      }
    }

    // Update lively AI Bean Bots!
    bots.forEach((b, idx) => {
      if (b.eliminated) return;
      if (phase === 'playing') {
        if (mode === 'fallguys' && !b.finished) {
          b.pos.z -= b.speed * dt;
          b.pos.x += (b.laneX - b.pos.x) * Math.min(1, dt * 1.4) + Math.sin(elapsed * 2.2 + idx) * 1.4 * dt;
          b.pos.y = b.pos.z < -144 ? THREE.MathUtils.clamp((-144 - b.pos.z) * 0.22, 0, 2.3) : 0;
          b.jumpCd -= dt;
          if (b.jumpCd <= 0) {
            b.jumpCd = 0.8 + Math.random() * 1.3;
            b.velY = 7.5;
          }
          if (b.velY !== 0 || b.pos.y > 0.1) {
            const base = b.pos.z < -144 ? THREE.MathUtils.clamp((-144 - b.pos.z) * 0.22, 0, 2.3) : 0;
            b.pos.y += b.velY * dt;
            b.velY -= 24 * dt;
            if (b.pos.y <= base) {
              b.pos.y = base;
              b.velY = 0;
            }
          }
          if (b.pos.z < -156) {
            b.finished = true;
            b.finishTimeMs = elapsedMs;
            if (!winnerName) winnerName = b.name;
          }
        } else if (mode === 'hexdrop') {
          b.yaw += (Math.sin(elapsed * 1.7 + idx * 2) * 2.1) * dt;
          b.pos.x += Math.sin(b.yaw) * b.speed * 0.72 * dt;
          b.pos.z += Math.cos(b.yaw) * b.speed * 0.72 * dt;
          if (Math.hypot(b.pos.x, b.pos.z) > 10.5) {
            b.yaw = Math.atan2(-b.pos.x, -b.pos.z);
          }
          const by = getFloorY(b.pos.x, b.pos.z, b.pos.y);
          if (by !== null && b.pos.y <= by + 0.15 && b.velY <= 0) {
            b.pos.y = by;
            b.velY = 0;
            triggerTileUnder(b.pos.x, by, b.pos.z);
            b.jumpCd -= dt;
            if (b.jumpCd <= 0) {
              b.jumpCd = 0.8 + Math.random() * 1.2;
              b.velY = 8.4;
            }
          } else {
            b.pos.y += b.velY * dt;
            b.velY -= 24 * dt;
          }
          if (b.pos.y < -8) {
            b.eliminated = true;
            b.rig.root.visible = false;
          }
        }
        b.walkPhase += dt * (b.speed > 7.5 ? 12.8 : 10.5);
      }
      b.rig.root.position.copy(b.pos);
      b.rig.root.rotation.y = b.yaw;
      // Smooth realistic bot animation with jump rise / fall dive & stride bounce!
      const botFloorY =
        mode === 'fallguys'
          ? (b.pos.z < -144 ? THREE.MathUtils.clamp((-144 - b.pos.z) * 0.22, 0, 2.3) : 0)
          : getFloorY(b.pos.x, b.pos.z, b.pos.y);
      const botAirborne = botFloorY === null || b.pos.y - botFloorY > 0.24 || Math.abs(b.velY) > 0.6;
      const dmp = Math.min(1, dt * 14);
      if (botAirborne) {
        if (b.velY > 1.2) {
          b.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(b.rig.leftLeg.rotation.x, -0.62, dmp);
          b.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(b.rig.rightLeg.rotation.x, 0.45, dmp);
          b.rig.leftArm.rotation.x = THREE.MathUtils.lerp(b.rig.leftArm.rotation.x, -1.05, dmp);
          b.rig.rightArm.rotation.x = THREE.MathUtils.lerp(b.rig.rightArm.rotation.x, -0.9, dmp);
          b.rig.leftArm.rotation.z = THREE.MathUtils.lerp(b.rig.leftArm.rotation.z, -0.42, dmp);
          b.rig.rightArm.rotation.z = THREE.MathUtils.lerp(b.rig.rightArm.rotation.z, 0.42, dmp);
          b.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(b.rig.bodyGroup.rotation.x, -0.08, dmp);
          b.rig.bodyGroup.scale.set(0.94, 1.09, 0.94);
        } else {
          const flutter = Math.sin(elapsed * 11 + idx) * 0.24;
          b.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(b.rig.leftLeg.rotation.x, 0.25 + flutter, dmp);
          b.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(b.rig.rightLeg.rotation.x, -0.22 - flutter, dmp);
          b.rig.leftArm.rotation.x = THREE.MathUtils.lerp(b.rig.leftArm.rotation.x, -2.1 + flutter * 0.5, dmp);
          b.rig.rightArm.rotation.x = THREE.MathUtils.lerp(b.rig.rightArm.rotation.x, -2.0 - flutter * 0.5, dmp);
          b.rig.leftArm.rotation.z = THREE.MathUtils.lerp(b.rig.leftArm.rotation.z, -0.62, dmp);
          b.rig.rightArm.rotation.z = THREE.MathUtils.lerp(b.rig.rightArm.rotation.z, 0.62, dmp);
          b.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(b.rig.bodyGroup.rotation.x, 0.14, dmp);
          b.rig.bodyGroup.scale.set(1, 1, 1);
        }
        b.rig.capeMesh.rotation.x = THREE.MathUtils.lerp(b.rig.capeMesh.rotation.x, 0.72, dmp);
      } else if (phase === 'playing') {
        const swing = Math.sin(b.walkPhase) * 0.66;
        b.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(b.rig.leftLeg.rotation.x, swing, dmp);
        b.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(b.rig.rightLeg.rotation.x, -swing, dmp);
        b.rig.leftArm.rotation.x = THREE.MathUtils.lerp(b.rig.leftArm.rotation.x, -swing * 0.88, dmp);
        b.rig.rightArm.rotation.x = THREE.MathUtils.lerp(b.rig.rightArm.rotation.x, swing * 0.88, dmp);
        b.rig.leftArm.rotation.z = THREE.MathUtils.lerp(b.rig.leftArm.rotation.z, -0.15, dmp);
        b.rig.rightArm.rotation.z = THREE.MathUtils.lerp(b.rig.rightArm.rotation.z, 0.15, dmp);
        b.rig.bodyGroup.position.y = Math.abs(Math.sin(b.walkPhase)) * 0.13;
        b.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(b.rig.bodyGroup.rotation.x, 0.14, dmp);
        b.rig.bodyGroup.rotation.y = Math.sin(b.walkPhase) * 0.11;
        b.rig.bodyGroup.scale.set(1, 1, 1);
        b.rig.capeMesh.rotation.x = 0.42 + Math.sin(b.walkPhase) * 0.14;
      } else {
        b.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(b.rig.leftLeg.rotation.x, 0, dmp);
        b.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(b.rig.rightLeg.rotation.x, 0, dmp);
        b.rig.leftArm.rotation.x = THREE.MathUtils.lerp(b.rig.leftArm.rotation.x, 0, dmp);
        b.rig.rightArm.rotation.x = THREE.MathUtils.lerp(b.rig.rightArm.rotation.x, 0, dmp);
        b.rig.bodyGroup.position.y = Math.sin(elapsed * 2.4 + idx) * 0.03;
        b.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(b.rig.bodyGroup.rotation.x, 0, dmp);
        b.rig.bodyGroup.rotation.y = THREE.MathUtils.lerp(b.rig.bodyGroup.rotation.y, 0, dmp);
        b.rig.bodyGroup.scale.set(1, 1, 1);
      }
    });

    // Check Hex Drop Victory!
    if (mode === 'hexdrop' && phase === 'playing') {
      const aliveBots = bots.filter((b) => !b.eliminated).length;
      if (aliveBots === 0) {
        phase = 'finished';
        finishTimeMs = elapsedMs;
        winnerName = 'YOU';
        sound(523, 1046, 0.45, 0.1);
        onToast('HEX DROP CHAMPION!', '#FACC15');
      }
    }

    lastSelfZ = selfPos.z;
    lastBoosting = boosting;
    const curFloorY = getFloorY(selfPos.x, selfPos.z, selfPos.y);
    const isSelfAirborne =
      curFloorY === null || selfPos.y - curFloorY > 0.22 || Math.abs(selfVelY.v) > 0.45;
    return {
      moving,
      sprinting,
      airborne: isSelfAirborne,
      boosting,
      speedKmh,
      boostCharge: Math.round(boostCharge),
      playerCarVisible: false,
    };
  };

  const getHud: PartyModeRuntime['getHud'] = (selfName, selfColor, remoteList) => {
    const standings: PartyStanding[] = [];
    if (mode === 'rally') {
      const selfProg = (carLap - 1) + (((carAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      standings.push({
        id: 'self',
        name: selfName,
        isSelf: true,
        isBot: false,
        progress: selfProg,
        finished: phase === 'finished',
        eliminated: false,
        color: selfColor,
      });
      rivalCars.forEach((rc) => {
        standings.push({
          id: rc.id,
          name: rc.name,
          isSelf: false,
          isBot: true,
          progress: rc.angle / (Math.PI * 2),
          finished: rc.finished,
          eliminated: false,
          color: rc.color,
        });
      });
    } else if (mode === 'fallguys') {
      standings.push({
        id: 'self',
        name: selfName,
        isSelf: true,
        isBot: false,
        progress: THREE.MathUtils.clamp((3.5 - lastSelfZ) / 159.5, 0, 1),
        finished: phase === 'finished',
        eliminated: false,
        color: selfColor,
      });
      bots.forEach((b) => {
        standings.push({
          id: b.id,
          name: b.name,
          isSelf: false,
          isBot: true,
          progress: THREE.MathUtils.clamp((3 - b.pos.z) / 160, 0, 1),
          finished: b.finished,
          eliminated: false,
          color: b.color,
        });
      });
      remoteList.forEach((rm) => {
        standings.push({
          id: rm.uid,
          name: rm.name,
          isSelf: false,
          isBot: false,
          progress: THREE.MathUtils.clamp((3 - rm.z) / 160, 0, 1),
          finished: rm.z < -155,
          eliminated: false,
          color: '#4ADE80',
        });
      });
    } else {
      standings.push({
        id: 'self',
        name: selfName,
        isSelf: true,
        isBot: false,
        progress: phase === 'eliminated' ? 0 : 1,
        finished: phase === 'finished',
        eliminated: phase === 'eliminated',
        color: selfColor,
      });
      bots.forEach((b) => {
        standings.push({
          id: b.id,
          name: b.name,
          isSelf: false,
          isBot: true,
          progress: b.eliminated ? 0 : b.pos.y / 62 + 0.2,
          finished: false,
          eliminated: b.eliminated,
          color: b.color,
        });
      });
    }

    standings.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      return b.progress - a.progress;
    });

    const rank = Math.max(1, standings.findIndex((s) => s.isSelf) + 1);
    const aliveCount = standings.filter((s) => !s.eliminated).length;

    return {
      mode,
      phase,
      countdown: Math.max(0, Math.ceil(countdownTimer)),
      elapsedMs,
      checkpoint,
      totalCheckpoints,
      rank,
      totalRacers: standings.length,
      aliveCount,
      lap: carLap,
      totalLaps: RALLY_LAPS,
      speedKmh: Math.round(Math.abs(carSpeed) * 3.1),
      boostCharge: Math.round(boostCharge),
      boosting: lastBoosting,
      finishTimeMs,
      winnerName,
      standings: standings.slice(0, 8),
    };
  };

  // Prevent unused param warning cleanly
  void selfOutfitId;

  const dispose = () => {
    bots.forEach((b) => b.rig.dispose());
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
  };

  return { group, mode, getHud, step, playerCarRig, reset, dispose };
}
