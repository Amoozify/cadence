import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CharacterRig,
  buildStylizedCar,
  buildStylizedHero,
} from './voskWorldAssets';
import { WorldEmoteId, WorldLobbyMember, WorldOutfitId } from './voskWorldNet';
import { buildCaliforniaPalm } from './voskWorldEnvironment';

export const MAX_LOBBY_SLOTS = 4;

// Hero framing inspired by a sunlit town main-street showcase:
// Leader stands right-of-center on the sunlit avenue outside Vosk Hall with parked GT & Bank down the street
export const LOBBY_SLOT_POSITIONS: ReadonlyArray<{ x: number; y: number; z: number; yaw: number }> = [
  { x: 1.85, y: 0.04, z: 2.8, yaw: -0.18 },   // Slot 0: Party Leader (front right-of-center)
  { x: -1.15, y: 0.04, z: 1.25, yaw: 0.16 },  // Slot 1: Member 2 (left)
  { x: 4.55, y: 0.04, z: 0.85, yaw: -0.34 },  // Slot 2: Member 3 (outer right)
  { x: -3.75, y: 0.04, z: 2.15, yaw: 0.28 },  // Slot 3: Member 4 (outer left)
];

interface LobbyActor {
  uid: string;
  rig: CharacterRig;
  slotIdx: number;
  outfitId: WorldOutfitId;
  speaking: boolean;
  muted: boolean;
  ready: boolean;
  emote: WorldEmoteId | null;
  emoteStartedAt: number;
  pos: THREE.Vector3;
  yaw: number;
}

interface LobbyPadVisual {
  ringMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshStandardMaterial;
}

export interface DedicatedLobbyScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  syncMembers: (members: WorldLobbyMember[]) => void;
  setSelfSpeaking: (speaking: boolean) => void;
  setSelfMuted: (muted: boolean) => void;
  setSelfOutfit: (outfitId: WorldOutfitId) => void;
  triggerSelfEmote: (emote: WorldEmoteId) => void;
  setCameraMode?: (mode: 'cover' | 'lobby', autoOrbit?: boolean) => void;
  setOrbitYawDelta?: (deltaRad: number) => void;
  step: (
    dt: number,
    elapsed: number,
    cameraFocus: 'default' | 'locker' | string,
    animateRig: (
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
    ) => void
  ) => void;
  getLabelAnchors: () => Array<{ uid: string; x: number; y: number; z: number }>;
  getEmptySlotAnchors: () => Array<{ id: string; idx: number; x: number; y: number; z: number; occupied: boolean }>;
  dispose: () => void;
}

/* ==================== PROCEDURAL HIGH-CRAFT TEXTURES ==================== */

function createSunlitPlazaGroundTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  // Warm sunlit sandstone-dust avenue base
  ctx.fillStyle = '#cfaf82';
  ctx.fillRect(0, 0, size, size);

  // Subtle wind-swept sand bands
  for (let i = 0; i < 42; i += 1) {
    const y = (i / 42) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(235,210,170,0.22)' : 'rgba(155,118,74,0.12)';
    ctx.fillRect(0, y, size, 6 + (i % 5));
  }

  // Faceted warm earth patches for crisp tactile feel
  for (let i = 0; i < 220; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 26;
    ctx.fillStyle = Math.random() > 0.48 ? 'rgba(240,218,180,0.18)' : 'rgba(148,110,68,0.14)';
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x, y - r * 0.58);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r * 0.58);
    ctx.closePath();
    ctx.fill();
  }

  // Fine mineral pebbles & grit
  for (let i = 0; i < 720; i += 1) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(105,78,48,0.28)' : 'rgba(248,236,210,0.34)';
    const s = 1 + Math.random() * 2.4;
    ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(18, 18);
  map.anisotropy = maxAniso;

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i += 1) {
    const shade = Math.random() > 0.5 ? 168 : 88;
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.beginPath();
    bctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      2 + Math.random() * 10,
      1.5 + Math.random() * 6,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    bctx.fill();
  }
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(18, 18);
  bumpMap.anisotropy = maxAniso;

  const r = document.createElement('canvas');
  r.width = 256;
  r.height = 256;
  const rctx = r.getContext('2d')!;
  rctx.fillStyle = '#dedede';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i += 1) {
    const v = 195 + Math.floor(Math.random() * 52);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(Math.random() * 256, Math.random() * 256, 8, 8);
  }
  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(18, 18);
  roughnessMap.anisotropy = maxAniso;

  return { map, bumpMap, roughnessMap };
}

function createClapboardTextures(
  baseHex: string,
  seamHex: string,
  maxAniso: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  const planks = 12;
  const h = size / planks;
  for (let i = 0; i < planks; i += 1) {
    const y = i * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, y, size, h - 2);
    ctx.fillStyle = seamHex;
    ctx.fillRect(0, y + h - 3, size, 3);

    bctx.fillStyle = '#b4b4b4';
    bctx.fillRect(0, y, size, h - 3);
    bctx.fillStyle = '#222222';
    bctx.fillRect(0, y + h - 3, size, 3);

    for (let g = 0; g < 10; g += 1) {
      const gx = Math.random() * size;
      const gw = 1 + Math.random() * 5;
      ctx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(gx, y, gw, h - 3);
      bctx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.1)';
      bctx.fillRect(gx, y, gw, h - 3);
    }

    // Subtle forged nail heads
    ctx.fillStyle = 'rgba(28,18,12,0.42)';
    ctx.fillRect(10, y + h * 0.45, 2, 2);
    ctx.fillRect(size - 12, y + h * 0.45, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createFramedSignTexture(
  label: string,
  sublabel: string | null,
  bgHex: string,
  textHex: string,
  borderHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 120);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = sublabel ? '900 58px Georgia, serif' : '900 72px Georgia, serif';
  ctx.fillText(label, 256, sublabel ? 66 : 82);
  if (sublabel) {
    ctx.fillStyle = borderHex;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(sublabel, 256, 118);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createPosterTexture(title: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 220;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efe2c7';
  ctx.fillRect(0, 0, 160, 220);
  ctx.strokeStyle = '#3b291a';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 148, 208);
  ctx.fillStyle = '#2c1e14';
  ctx.font = '900 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 80, 38);
  ctx.fillStyle = accent;
  ctx.fillRect(28, 56, 104, 88);
  ctx.fillStyle = '#2c1e14';
  ctx.beginPath();
  ctx.arc(80, 96, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(54, 120, 52, 24);
  ctx.fillStyle = '#5c4028';
  ctx.fillRect(30, 162, 100, 8);
  ctx.fillRect(42, 180, 76, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/* ==================== BRIGHT SUNLIT SKY DOME + CLOUDS ==================== */

function createSunlitSkyDome(): {
  mesh: THREE.Mesh;
  cloudGroup: THREE.Group;
} {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(190, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new THREE.Color('#2894b8') },
        mid: { value: new THREE.Color('#6ec0cf') },
        horizon: { value: new THREE.Color('#ebd0ae') },
        glow: { value: new THREE.Color('#ffe4b5') },
        sunDir: { value: new THREE.Vector3(-0.42, 0.34, -0.84).normalize() },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 zenith;
        uniform vec3 mid;
        uniform vec3 horizon;
        uniform vec3 glow;
        uniform vec3 sunDir;
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
          col = mix(col, zenith, smoothstep(0.20, 0.78, h));
          float sunDot = max(dot(d, sunDir), 0.0);
          col += glow * pow(sunDot, 10.0) * 0.42;
          col += vec3(1.0, 0.96, 0.86) * smoothstep(0.996, 0.9992, sunDot) * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );

  // Crisp stylized fluffy sunlit clouds (inspired by Dustdown 3D's sky!)
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#fdf9f2',
    roughness: 0.96,
    metalness: 0,
    emissive: '#e8dcc8',
    emissiveIntensity: 0.22,
  });
  const cloudCoords: Array<[number, number, number, number]> = [
    [-38, 36, -68, 1.35],
    [10, 42, -82, 1.75],
    [48, 34, -64, 1.25],
    [-64, 40, -28, 1.15],
    [64, 38, -24, 1.4],
    [-12, 46, -110, 1.9],
  ];
  cloudCoords.forEach(([cx, cy, cz, s]) => {
    const c = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(10, 2.6, 5.2), cloudMat);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.1, 4.2), cloudMat);
    p2.position.set(-1.4, 1.8, 0.2);
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.7, 3.6), cloudMat);
    p3.position.set(2.3, 1.4, -0.3);
    c.add(p1, p2, p3);
    c.position.set(cx, cy, cz);
    c.scale.setScalar(s);
    cloudGroup.add(c);
  });

  return { mesh, cloudGroup };
}

/* ==================== COMPOSITE ARCHITECTURAL PROPS ==================== */

function buildBarrel(woodMat: THREE.Material, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.98, 10), woodMat);
  body.position.y = 0.49;
  body.castShadow = true;
  body.receiveShadow = true;
  const hoop1 = new THREE.Mesh(new THREE.CylinderGeometry(0.426, 0.426, 0.07, 10), ironMat);
  hoop1.position.y = 0.78;
  const hoop2 = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.07, 10), ironMat);
  hoop2.position.y = 0.24;
  g.add(body, hoop1, hoop2);
  return g;
}

function buildHangingLantern(): { group: THREE.Group; glowMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.4, metalness: 0.7 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffcb6b' });
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 6), capMat);
  chain.position.y = -0.24;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 6), capMat);
  cap.position.y = -0.5;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.28, 6), glowMat);
  glass.position.y = -0.68;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.06, 6), capMat);
  base.position.y = -0.84;
  group.add(chain, cap, glass, base);
  return { group, glowMat };
}

function buildWindow(w: number, h: number, trimMat: THREE.Material, glassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.22), trimMat);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), glassMat);
  pane.position.z = 0.06;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.44, 0.14, 0.34), trimMat);
  sill.position.set(0, -h * 0.5 - 0.12, 0.08);
  g.add(frame, pane, sill);
  return g;
}

function buildVoskHallBuilding(
  maxAniso: number,
  extraTextures: THREE.Texture[]
): { group: THREE.Group; lanternGlows: THREE.MeshBasicMaterial[] } {
  const group = new THREE.Group();
  const lanternGlows: THREE.MeshBasicMaterial[] = [];

  const wallTex = createClapboardTextures('#a6453c', '#5e231e', maxAniso);
  wallTex.map.repeat.set(3, 2);
  wallTex.bumpMap.repeat.set(3, 2);
  extraTextures.push(wallTex.map, wallTex.bumpMap);

  const signTex = createFramedSignTexture('VOSK PLAZA', 'OPEN WORLD HALL', '#f5e8cf', '#2c1e14', '#b87634', maxAniso);
  const posterTex = createPosterTexture('EXPLORE', '#2b7a94', maxAniso);
  extraTextures.push(signTex, posterTex);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.09,
    roughness: 0.86,
    metalness: 0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#4c3f34', roughness: 0.8, metalness: 0.05 });
  const deckMat = new THREE.MeshStandardMaterial({ color: '#8f6c4a', roughness: 0.88, metalness: 0 });
  const railMat = new THREE.MeshStandardMaterial({ color: '#5c4b3c', roughness: 0.82, metalness: 0 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1b2c3b', roughness: 0.18, metalness: 0.65 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#1a1411', roughness: 0.75 });
  const doorPanelMat = new THREE.MeshStandardMaterial({ color: '#7a5436', roughness: 0.78 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: '#a1774b', roughness: 0.86 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.45, metalness: 0.75 });

  // Main two-story timber facade
  const main = new THREE.Mesh(new THREE.BoxGeometry(15.2, 8.6, 8.2), wallMat);
  main.position.set(0, 4.3, 0);
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  // Raised wooden boardwalk porch
  const porch = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.56, 3.6), deckMat);
  porch.position.set(0, 0.28, 5.7);
  porch.castShadow = true;
  porch.receiveShadow = true;
  group.add(porch);

  // Second floor balcony deck
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.4, 3.5), trimMat);
  balcony.position.set(0, 4.45, 5.65);
  balcony.castShadow = true;
  balcony.receiveShadow = true;
  group.add(balcony);

  // Porch columns supporting upper balcony
  [-7.2, -3.2, 3.2, 7.2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.05, 0.32), trimMat);
    post.position.set(px, 2.48, 7.15);
    post.castShadow = true;
    group.add(post);
  });

  // Balcony top rail + vertical balusters
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.16, 0.18), railMat);
  topRail.position.set(0, 5.62, 7.26);
  group.add(topRail);
  for (let i = -14; i <= 14; i += 1) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.02, 0.11), railMat);
    bal.position.set(i * 0.52, 5.08, 7.26);
    group.add(bal);
  }

  // Grand roof parapet + framed sign board
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(15.8, 2.3, 0.72), trimMat);
  parapet.position.set(0, 9.6, 3.85);
  parapet.castShadow = true;
  group.add(parapet);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.6),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72 })
  );
  signFace.position.set(0, 9.45, 4.24);
  group.add(signFace);

  // Ground & upper story recessed reflective windows
  [-4.9, 4.9].forEach((wx) => {
    const w1 = buildWindow(2.5, 2.25, trimMat, glassMat);
    w1.position.set(wx, 2.2, 4.1);
    group.add(w1);
  });
  [-4.8, 0, 4.8].forEach((wx) => {
    const w2 = buildWindow(2.6, 2.2, trimMat, glassMat);
    w2.position.set(wx, 6.7, 4.1);
    group.add(w2);
  });

  // Double swinging entrance doorway
  const doorVoid = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 0.25), doorMat);
  doorVoid.position.set(0, 2.1, 4.12);
  group.add(doorVoid);
  [-0.74, 0.74].forEach((dx) => {
    const swing = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.05, 0.14), doorPanelMat);
    swing.position.set(dx, 1.85, 4.26);
    swing.castShadow = true;
    group.add(swing);
  });

  // Wanted / Explore poster on facade
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.32),
    new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.85 })
  );
  poster.position.set(2.55, 2.3, 4.15);
  group.add(poster);

  // Hanging brass porch lanterns
  [-3.85, 3.85].forEach((lx) => {
    const lantern = buildHangingLantern();
    lantern.group.position.set(lx, 4.24, 6.45);
    group.add(lantern.group);
    lanternGlows.push(lantern.glowMat);
  });

  // Porch props: barrels, railing fence, water trough / planter box
  const b1 = buildBarrel(barrelMat, ironMat);
  b1.position.set(-6.2, 0.56, 6.2);
  const b2 = buildBarrel(barrelMat, ironMat);
  b2.position.set(5.9, 0.56, 6.1);
  group.add(b1, b2);

  // Hitching rail / plaza railing
  const railPostL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.22), railMat);
  railPostL.position.set(-6.1, 0.62, 8.2);
  const railPostR = railPostL.clone();
  railPostR.position.x = -2.4;
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 0.16), railMat);
  railBar.position.set(-4.25, 1.12, 8.2);
  railPostL.castShadow = true;
  railPostR.castShadow = true;
  group.add(railPostL, railPostR, railBar);

  // Stone planter / water trough
  const trough = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 0.95), barrelMat);
  trough.position.set(4.1, 0.42, 8.15);
  trough.castShadow = true;
  trough.receiveShadow = true;
  const troughWater = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.12, 0.68),
    new THREE.MeshStandardMaterial({ color: '#58a6c4', roughness: 0.18, metalness: 0.4 })
  );
  troughWater.position.set(4.1, 0.84, 8.15);
  group.add(trough, troughWater);

  return { group, lanternGlows };
}

function buildSideBankBuilding(
  title: string,
  baseHex: string,
  seamHex: string,
  maxAniso: number,
  extraTextures: THREE.Texture[]
): THREE.Group {
  const g = new THREE.Group();
  const tex = createClapboardTextures(baseHex, seamHex, maxAniso);
  tex.map.repeat.set(2, 1.6);
  tex.bumpMap.repeat.set(2, 1.6);
  const signTex = createFramedSignTexture(title, null, '#f3e7ce', '#2c1e14', '#5c4632', maxAniso);
  extraTextures.push(tex.map, tex.bumpMap, signTex);

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.88,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#513c2a', roughness: 0.82 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#243542', roughness: 0.22, metalness: 0.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(11.4, 6.4, 8.4), wallMat);
  body.position.set(0, 3.2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // False-front parapet
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.2, 0.62), trimMat);
  parapet.position.set(0, 7.1, 3.98);
  parapet.castShadow = true;
  g.add(parapet);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.55),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.74 })
  );
  sign.position.set(0, 7.1, 4.32);
  g.add(sign);

  // Porch canopy + posts
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.36, 3.0), trimMat);
  porchFloor.position.set(0, 0.18, 5.6);
  porchFloor.receiveShadow = true;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.28, 3.2), trimMat);
  canopy.position.set(0, 3.85, 5.65);
  canopy.rotation.x = 0.08;
  canopy.castShadow = true;
  g.add(porchFloor, canopy);

  [-5.2, -1.8, 1.8, 5.2].forEach((px) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.65, 0.24), trimMat);
    p.position.set(px, 2.0, 6.95);
    p.castShadow = true;
    g.add(p);
  });

  // Door + side windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.75, 0.18), trimMat);
  door.position.set(0, 1.72, 4.22);
  g.add(door);
  [-3.4, 3.4].forEach((wx) => {
    const w = buildWindow(1.9, 1.9, trimMat, glassMat);
    w.position.set(wx, 2.1, 4.2);
    g.add(w);
  });

  return g;
}

function buildLowPolyMesaRim(): THREE.Group {
  const g = new THREE.Group();
  const rockPalette = ['#c99b72', '#bd8c64', '#ad7e5a', '#9f7556'];
  const specs: Array<[number, number, number, number, number]> = [
    [-64, -76, 34, 26, 0],
    [-26, -86, 40, 30, 1],
    [18, -90, 44, 34, 2],
    [62, -74, 36, 28, 3],
    [-86, -24, 30, 22, 1],
    [88, -22, 32, 24, 0],
    [-46, 78, 38, 22, 2],
    [12, 86, 42, 24, 3],
    [60, 74, 34, 20, 1],
  ];
  specs.forEach(([x, z, r, h, cIdx]) => {
    const mat = new THREE.MeshStandardMaterial({
      color: rockPalette[cIdx % rockPalette.length],
      roughness: 0.94,
      metalness: 0,
      flatShading: true,
    });
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r, h, 8), mat);
    mesa.position.set(x, h * 0.44 - 1.2, z);
    mesa.rotation.y = x * 0.08;
    mesa.scale.set(1.25, 1, 0.85);
    g.add(mesa);
  });
  return g;
}

function buildStylizedPine(x: number, z: number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4c32', roughness: 0.9 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: '#3b6e42', roughness: 0.88, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#49824f', roughness: 0.86, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.8, 7), trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.2, 7), leafMat1);
  c1.position.y = 3.2;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.6, 7), leafMat2);
  c2.position.y = 4.9;
  c2.castShadow = true;
  const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.0, 7), leafMat1);
  c3.position.y = 6.3;
  g.add(trunk, c1, c2, c3);
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  return g;
}

/* ==================== MAIN LOBBY FACTORY ==================== */

export function createDedicatedLobbyScene(options: {
  selfUid: string;
  selfOutfitId: WorldOutfitId;
  aspect: number;
  maxAniso: number;
  isSoftwareGl: boolean;
  envTex: THREE.Texture;
  shadowTex: THREE.CanvasTexture;
}): DedicatedLobbyScene {
  const { selfUid, selfOutfitId, aspect, maxAniso, isSoftwareGl, envTex, shadowTex } = options;

  const scene = new THREE.Scene();
  // Warm sunlit golden-horizon backdrop & fog matching Dustdown 3D's inviting clarity
  scene.background = new THREE.Color('#e6d2b5');
  scene.fog = new THREE.FogExp2('#e4cdb0', 0.0085);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(44, aspect, 0.2, 280);
  camera.position.set(0.3, 2.25, 9.6);
  const camTarget = new THREE.Vector3(0.4, 1.8, -2.5);
  const desiredCamPos = new THREE.Vector3(0.3, 2.25, 9.6);
  camera.lookAt(camTarget);

  const extraTextures: THREE.Texture[] = [];

  // Bright sunlit sky dome + stylized puffy white clouds
  const sky = createSunlitSkyDome();
  scene.add(sky.mesh, sky.cloudGroup);

  // Warm 3-point outdoor sunlit lighting rig (no dark hangar gloom!)
  const hemi = new THREE.HemisphereLight('#d6ecf7', '#a68256', 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff0d1', 2.25);
  keyLight.position.set(-16, 22, 16);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.left = -28;
  keyLight.shadow.camera.right = 28;
  keyLight.shadow.camera.top = 24;
  keyLight.shadow.camera.bottom = -20;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 75;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#9fd4ed', 0.72);
  rimLight.position.set(16, 12, -18);
  scene.add(rimLight);

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const warmBounce = new THREE.RectAreaLight('#ffe8c4', 1.1, 14, 5);
    warmBounce.position.set(0, 6.0, 5.0);
    warmBounce.lookAt(1.5, 1.0, 1.0);
    scene.add(warmBounce);
  }

  // Sunlit expansive ground with crisp sandstone-dust albedo, bump & roughness
  const groundTex = createSunlitPlazaGroundTextures(maxAniso);
  extraTextures.push(groundTex.map, groundTex.bumpMap, groundTex.roughnessMap);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 280),
    new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: 0.08,
      roughnessMap: groundTex.roughnessMap,
      roughness: 0.94,
      metalness: 0,
    })
  );
  ground.rotation.x = -Math.PI * 0.5;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle sunlit canyon/mesa horizon rim so there is zero empty edge void
  scene.add(buildLowPolyMesaRim());

  // Hero left landmark: Sunlit two-story VOSK PLAZA hall framed just like Dustdown's Saloon!
  const hall = buildVoskHallBuilding(maxAniso, extraTextures);
  hall.group.position.set(-5.8, 0, -6.5);
  hall.group.rotation.y = 0.42;
  scene.add(hall.group);

  // Right background landmark: Warm sandstone VOSK BANK building
  const bank = buildSideBankBuilding('VOSK BANK', '#a6825c', '#5b422a', maxAniso, extraTextures);
  bank.position.set(17.2, 0, -14.2);
  bank.rotation.y = -Math.PI * 0.5 - 0.14;
  scene.add(bank);

  // Opposite left distance building for rich town depth
  const garage = buildSideBankBuilding('GARAGE', '#7c6552', '#423428', maxAniso, extraTextures);
  garage.position.set(-22, 0, -24);
  garage.rotation.y = 0.55;
  scene.add(garage);

  // Hero parked stylized vehicles down the sunlit avenue (mirrors the stagecoach focal balance!)
  const showcaseCar = buildStylizedCar(
    'lobby-showcase-gt',
    'Vosk GT',
    'gt',
    6.8,
    -8.4,
    0.22,
    '#c2412c'
  );
  scene.add(showcaseCar.root);

  const showcaseCar2 = buildStylizedCar(
    'lobby-showcase-pickup',
    'Vosk Baja',
    'pickup',
    12.4,
    -2.2,
    -0.95,
    '#345c7a'
  );
  scene.add(showcaseCar2.root);

  // Warm palms & valley pines softening the skyline behind the buildings
  const palm1 = buildCaliforniaPalm(13.5);
  palm1.position.set(11.6, 0, -16.5);
  const palm2 = buildCaliforniaPalm(11.2);
  palm2.position.set(-16.2, 0, -11.5);
  const palm3 = buildCaliforniaPalm(12.4);
  palm3.position.set(22.5, 0, -6.0);
  scene.add(palm1, palm2, palm3);
  scene.add(buildStylizedPine(-15.5, -18.5, 1.45));
  scene.add(buildStylizedPine(6.5, -24.0, 1.35));
  scene.add(buildStylizedPine(19.5, -22.5, 1.55));
  scene.add(buildStylizedPine(-6.5, -28.0, 1.6));

  // Floating warm sunlit golden dust motes drifting in the air
  const moteCount = 240;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i += 1) {
    motePositions[i * 3] = (Math.random() - 0.5) * 52;
    motePositions[i * 3 + 1] = 0.5 + Math.random() * 10.5;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#fff1d2',
    size: 0.16,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  scene.add(dustMotes);

  // Subtle recessed sandstone/brass ground markers beneath the 4 squad slots (zero neon cylinders!)
  const pads: LobbyPadVisual[] = [];
  const ringGeo = new THREE.RingGeometry(0.82, 0.96, 36);
  const discGeo = new THREE.CircleGeometry(0.82, 36);
  LOBBY_SLOT_POSITIONS.forEach((slot, i) => {
    const isHero = i === 0;
    const grp = new THREE.Group();
    grp.position.set(slot.x, 0.025, slot.z);

    const ringMat = new THREE.MeshStandardMaterial({
      color: isHero ? '#8a6b47' : '#7a6349',
      roughness: 0.6,
      metalness: 0.35,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: '#b8986e',
      roughness: 0.92,
      metalness: 0,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    const ledMat = new THREE.MeshBasicMaterial({
      color: '#eab308',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isHero ? 0.85 : 0.32,
    });

    const ring = new THREE.Mesh(ringGeo, ledMat);
    ring.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(discGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = -0.005;
    if (isHero) grp.scale.setScalar(1.12);
    grp.add(inner, ring);
    scene.add(grp);
    pads.push({ ringMat, ledMat, innerMat });
  });

  // Lobby actor map
  const actors = new Map<string, LobbyActor>();
  let orderedMembers: WorldLobbyMember[] = [];
  let selfSpeaking = false;
  let selfMuted = false;
  let selfOutfit: WorldOutfitId = selfOutfitId;
  let cameraMode: 'cover' | 'lobby' = 'lobby';
  let autoOrbit = true;
  let userOrbitYaw = 0;

  const ensureActor = (m: WorldLobbyMember, slotIdx: number): LobbyActor => {
    const slot = LOBBY_SLOT_POSITIONS[Math.min(slotIdx, LOBBY_SLOT_POSITIONS.length - 1)];
    const outfitId = m.uid === selfUid ? selfOutfit : m.outfitId ?? 'scout';
    let actor = actors.get(m.uid);
    if (!actor) {
      const rig = buildStylizedHero(outfitId, shadowTex);
      rig.root.position.set(slot.x, slot.y, slot.z);
      rig.root.rotation.y = slot.yaw;
      scene.add(rig.root);
      actor = {
        uid: m.uid,
        rig,
        slotIdx,
        outfitId,
        speaking: m.uid === selfUid ? selfSpeaking : Boolean(m.isSpeaking),
        muted: m.uid === selfUid ? selfMuted : Boolean(m.isMuted),
        ready: Boolean(m.isReady),
        emote: null,
        emoteStartedAt: 0,
        pos: new THREE.Vector3(slot.x, slot.y, slot.z),
        yaw: slot.yaw,
      };
      actors.set(m.uid, actor);
    } else {
      actor.slotIdx = slotIdx;
      actor.ready = Boolean(m.isReady);
      actor.speaking = m.uid === selfUid ? selfSpeaking : Boolean(m.isSpeaking);
      actor.muted = m.uid === selfUid ? selfMuted : Boolean(m.isMuted);
      if (actor.outfitId !== outfitId) {
        actor.outfitId = outfitId;
        actor.rig.applyOutfit(outfitId);
      }
    }
    return actor;
  };

  const syncMembers = (members: WorldLobbyMember[]) => {
    const capped = members.slice(0, MAX_LOBBY_SLOTS);
    orderedMembers = capped;
    const keepUids = new Set(capped.map((m) => m.uid));

    actors.forEach((actor, uid) => {
      if (!keepUids.has(uid)) {
        scene.remove(actor.rig.root);
        actor.rig.dispose();
        actors.delete(uid);
      }
    });

    capped.forEach((m, idx) => ensureActor(m, idx));

    for (let i = 0; i < MAX_LOBBY_SLOTS; i += 1) {
      const m = capped[i];
      const pad = pads[i];
      if (!m) {
        pad.ledMat.color.set('#c4a982');
        pad.ledMat.opacity = 0.24;
      } else {
        const spk = (m.uid === selfUid ? selfSpeaking : m.isSpeaking) && !(m.uid === selfUid ? selfMuted : m.isMuted);
        if (spk) {
          pad.ledMat.color.set('#38bdf8');
          pad.ledMat.opacity = 0.95;
        } else if (m.isReady) {
          pad.ledMat.color.set('#22c55e');
          pad.ledMat.opacity = 0.9;
        } else {
          pad.ledMat.color.set('#eab308');
          pad.ledMat.opacity = 0.72;
        }
      }
    }
  };

  syncMembers([
    {
      uid: selfUid,
      displayName: 'Player',
      username: 'player',
      avatar: '',
      outfitId: selfOutfitId,
      joinedAt: 0,
      inWorld: false,
      isReady: false,
      isMuted: false,
      isSpeaking: false,
    },
  ]);

  return {
    scene,
    camera,
    syncMembers,
    setSelfSpeaking: (speaking) => {
      selfSpeaking = speaking;
      const a = actors.get(selfUid);
      if (a) a.speaking = speaking;
    },
    setSelfMuted: (muted) => {
      selfMuted = muted;
      const a = actors.get(selfUid);
      if (a) a.muted = muted;
    },
    setSelfOutfit: (outfitId) => {
      selfOutfit = outfitId;
      const a = actors.get(selfUid);
      if (a && a.outfitId !== outfitId) {
        a.outfitId = outfitId;
        a.rig.applyOutfit(outfitId);
      }
    },
    triggerSelfEmote: (emote) => {
      const a = actors.get(selfUid);
      if (a) {
        a.emote = emote;
        a.emoteStartedAt = performance.now();
      }
    },
    setCameraMode: (mode, orbit = true) => {
      cameraMode = mode;
      autoOrbit = orbit;
    },
    setOrbitYawDelta: (deltaRad) => {
      userOrbitYaw = THREE.MathUtils.clamp(userOrbitYaw + deltaRad, -0.58, 0.58);
    },
    step: (dt, elapsed, cameraFocus, animateRig) => {
      actors.forEach((actor, uid) => {
        const slot = LOBBY_SLOT_POSITIONS[Math.min(actor.slotIdx, LOBBY_SLOT_POSITIONS.length - 1)];
        actor.pos.x = THREE.MathUtils.damp(actor.pos.x, slot.x, 10, dt);
        actor.pos.y = THREE.MathUtils.damp(actor.pos.y, slot.y, 10, dt);
        actor.pos.z = THREE.MathUtils.damp(actor.pos.z, slot.z, 10, dt);
        const targetYaw = uid === selfUid && cameraFocus === 'locker' ? 0.34 : slot.yaw;
        actor.yaw = THREE.MathUtils.damp(actor.yaw, targetYaw, 10, dt);
        actor.rig.root.position.copy(actor.pos);
        actor.rig.root.rotation.y = actor.yaw;

        animateRig(
          actor.rig,
          elapsed,
          false,
          false,
          false,
          actor.speaking && !actor.muted,
          actor.emote,
          actor.emoteStartedAt,
          0,
          actor.slotIdx * 1.4
        );
      });

      // Gentle ambient drift for clouds & golden sunlight dust motes
      sky.cloudGroup.position.x = Math.sin(elapsed * 0.03) * 6;
      dustMotes.rotation.y = elapsed * 0.015;
      hall.lanternGlows.forEach((m, idx) => {
        m.color.setHex(Math.sin(elapsed * 3.1 + idx) > -0.2 ? 0xffcf70 : 0xf5b84c);
      });

      if (cameraFocus === 'locker') {
        const selfActor = actors.get(selfUid);
        const sx = selfActor ? selfActor.pos.x : 1.85;
        const sy = selfActor ? selfActor.pos.y : 0.04;
        const sz = selfActor ? selfActor.pos.z : 2.8;
        desiredCamPos.set(sx + 1.15, sy + 1.75, sz + 4.25);
        camTarget.set(sx + 0.5, sy + 1.32, sz);
      } else if (cameraMode === 'cover') {
        const angle = autoOrbit ? elapsed * 0.14 : 0.1;
        const rx = Math.sin(angle) * 4.2;
        const rz = Math.cos(angle) * 1.4;
        desiredCamPos.set(0.8 + rx, 3.6 + Math.sin(elapsed * 0.25) * 0.28, 12.2 + rz);
        camTarget.set(0.2, 2.0, -3.4);
      } else {
        const sway = Math.sin(elapsed * 0.28) * 0.34;
        const orbitX = Math.sin(userOrbitYaw) * 6.5;
        const orbitZ = Math.cos(userOrbitYaw) * 1.2 - 1.2;
        desiredCamPos.set(0.35 + sway + orbitX, 2.24, 9.65 + orbitZ);
        camTarget.set(
          orderedMembers.length > 2 ? 0.65 : 0.45,
          1.82,
          -2.4
        );
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.2, dt);
      camera.lookAt(camTarget);
    },
    getLabelAnchors: () => {
      const list: Array<{ uid: string; x: number; y: number; z: number }> = [];
      actors.forEach((a) => {
        list.push({ uid: a.uid, x: a.pos.x, y: a.pos.y + 2.9, z: a.pos.z });
      });
      return list;
    },
    getEmptySlotAnchors: () => {
      return LOBBY_SLOT_POSITIONS.map((slot, idx) => ({
        id: `slot-${idx}`,
        idx,
        x: slot.x,
        y: slot.y + 1.38,
        z: slot.z,
        occupied: Boolean(orderedMembers[idx]),
      }));
    },
    dispose: () => {
      actors.forEach((a) => {
        scene.remove(a.rig.root);
        a.rig.dispose();
      });
      actors.clear();
      extraTextures.forEach((t) => t.dispose());
      moteGeo.dispose();
      moteMat.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
    },
  };
}
