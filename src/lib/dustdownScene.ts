import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DustdownCharacterId,
  DustdownCollider,
  getDustdownCharacter,
} from './dustdownConfig';

export function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function createWesternRenderer(
  container: HTMLElement,
  isSoftwareGl: boolean
): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  renderer.setSize(w, h);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);
  return renderer;
}

export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
  return envTex;
}

export function createDustGroundTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ba966a';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle sandy wind ripples
  for (let i = 0; i < 48; i += 1) {
    const y = (i / 48) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(214,183,138,0.18)' : 'rgba(130,92,56,0.14)';
    ctx.fillRect(0, y, 512, 5 + (i % 4));
  }

  // Faceted desert dirt patches
  for (let i = 0; i < 240; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 28;
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(219,190,145,0.16)' : 'rgba(116,82,48,0.14)';
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x, y - r * 0.6);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r * 0.6);
    ctx.closePath();
    ctx.fill();
  }

  // Fine pebbles
  for (let i = 0; i < 520; i += 1) {
    ctx.fillStyle =
      Math.random() > 0.45 ? 'rgba(92,64,38,0.32)' : 'rgba(242,223,186,0.35)';
    const s = 1 + Math.random() * 2.5;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSurfaceBumpTexture(
  kind: 'dirt' | 'wood',
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'wood') {
    const planks = 12;
    const h = 256 / planks;
    for (let i = 0; i < planks; i += 1) {
      const y = i * h;
      ctx.fillStyle = '#a8a8a8';
      ctx.fillRect(0, y, 256, h - 3);
      ctx.fillStyle = '#202020';
      ctx.fillRect(0, y + h - 3, 256, 3);
      for (let g = 0; g < 14; g += 1) {
        ctx.fillStyle = g % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.18)';
        ctx.fillRect(Math.random() * 256, y, 1 + Math.random() * 4, h - 3);
      }
    }
  } else {
    for (let i = 0; i < 420; i += 1) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 2 + Math.random() * 11;
      const shade = Math.random() > 0.5 ? 165 : 85;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.65, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 480; i += 1) {
      const s = 1 + Math.random() * 2.2;
      ctx.fillStyle = Math.random() > 0.5 ? '#d9d9d9' : '#3a3a3a';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'dirt' ? 16 : 1, kind === 'dirt' ? 16 : 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildTumbleweed(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x8f744d,
    roughness: 0.96,
    metalness: 0,
    wireframe: true,
  });
  const s1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), mat);
  const s2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), mat);
  s2.rotation.set(0.7, 0.4, 0.2);
  g.add(s1, s2);
  g.position.y = 0.44;
  return g;
}

export function createDustHazePoints(scene: THREE.Scene): THREE.Points {
  const count = 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 64;
    positions[i * 3 + 1] = 0.4 + Math.random() * 9.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 86;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xe6cfa8,
    size: 0.14,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  return pts;
}

export function createClapboardTexture(
  baseHex: string,
  darkHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  const planks = 12;
  const h = 256 / planks;
  for (let i = 0; i < planks; i += 1) {
    const y = i * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, h - 2);
    // Plank shadow seam
    ctx.fillStyle = darkHex;
    ctx.fillRect(0, y + h - 3, 256, 3);
    // Vertical wood grain streaks
    for (let g = 0; g < 6; g += 1) {
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 256, y, 2 + Math.random() * 6, h - 3);
    }
    // Subtle nails
    ctx.fillStyle = 'rgba(20,12,8,0.45)';
    ctx.fillRect(10, y + h * 0.45, 2, 2);
    ctx.fillRect(244, y + h * 0.45, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSignTexture(
  label: string,
  bgHex: string,
  textHex: string,
  borderHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle wood weathering
  for (let i = 0; i < 18; i += 1) {
    ctx.fillStyle = 'rgba(60,35,20,0.08)';
    ctx.fillRect(0, i * 9, 512, 2);
  }

  // Ornate border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 116);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px Georgia, serif';
  ctx.fillText(label, 256, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createWantedPosterTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c8b698';
  ctx.fillRect(0, 0, 160, 200);
  ctx.strokeStyle = '#3b2618';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 148, 188);
  ctx.fillStyle = '#2d1c12';
  ctx.font = '900 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WANTED', 80, 42);
  // Silhouette hat & head
  ctx.fillStyle = '#3e2d22';
  ctx.fillRect(36, 78, 88, 10);
  ctx.fillRect(54, 58, 52, 22);
  ctx.beginPath();
  ctx.arc(80, 110, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d1c12';
  ctx.font = '800 20px monospace';
  ctx.fillText('$500', 80, 168);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPonchoTexture(
  primary: string,
  stripeA: string,
  stripeB: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  // Classic Western horizontal striped weave matching reference image
  const drawStripe = (y: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, 256, h);
  };
  drawStripe(20, 18, stripeA);
  drawStripe(44, 8, stripeB);
  drawStripe(108, 22, stripeA);
  drawStripe(136, 8, stripeB);
  drawStripe(148, 8, stripeA);
  drawStripe(196, 16, stripeB);
  drawStripe(218, 10, stripeA);

  // Subtle woven fabric noise
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 0, 3, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBarrelTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6c482c';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = x % 48 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.1)';
    ctx.fillRect(x, 0, 22, 256);
    ctx.fillStyle = '#311f12';
    ctx.fillRect(x + 22, 0, 2, 256);
  }
  // Iron hoops
  ctx.fillStyle = '#27292e';
  ctx.fillRect(0, 28, 256, 18);
  ctx.fillRect(0, 210, 256, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export interface SkyBackdropHandles {
  skyDome: THREE.Mesh;
  clouds: THREE.Group[];
  dispose: () => void;
}

export function createWesternSky(scene: THREE.Scene): SkyBackdropHandles {
  // Crisp desert sky dome matching the teal-blue sky & dusty horizon of the reference
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 256;
  const ctx = skyCanvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1f536e');
  grad.addColorStop(0.32, '#3a7a8c');
  grad.addColorStop(0.54, '#79a8a5');
  grad.addColorStop(0.68, '#c5d1be');
  grad.addColorStop(1.0, '#b59a78');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyGeo = new THREE.SphereGeometry(180, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Stylized flat-shaded white puffy desert clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xe9eeea,
    roughness: 0.96,
    metalness: 0,
    flatShading: true,
    fog: false,
  });
  const puffGeo = new THREE.BoxGeometry(1, 0.45, 1);
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 12; i += 1) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p += 1) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.position.set((p - 1.2) * 5.2, p === 1 ? 1.5 : 0, (p % 2) * 1.8);
      m.scale.set(5 + (p % 2) * 3, 2.2 + (p === 1 ? 1.6 : 0), 3.6 + (p % 2));
      cg.add(m);
    }
    const ang = (i / 12) * Math.PI * 2;
    const dist = 82 + (i % 3) * 18;
    cg.position.set(Math.cos(ang) * dist, 22 + (i % 4) * 5.5, Math.sin(ang) * dist);
    cg.rotation.y = ang + Math.PI * 0.5;
    clouds.push(cg);
    scene.add(cg);
  }

  return {
    skyDome,
    clouds,
    dispose: () => {
      skyTex.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      cloudMat.dispose();
      puffGeo.dispose();
    },
  };
}

export function addWesternLighting(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  shadowExtent = 46
): THREE.DirectionalLight {
  // Cool sky / warm dusty desert hemisphere fill
  const hemi = new THREE.HemisphereLight(0x88b8c4, 0x8f663c, 0.9);
  hemi.position.set(0, 50, 0);
  scene.add(hemi);

  // Warm high-afternoon desert key sunlight casting crisp shadows across dirt street
  const sun = new THREE.DirectionalLight(0xfff0cc, 2.3);
  sun.position.set(28, 36, 22);
  sun.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 115;
    sun.shadow.camera.left = -shadowExtent;
    sun.shadow.camera.right = shadowExtent;
    sun.shadow.camera.top = shadowExtent;
    sun.shadow.camera.bottom = -shadowExtent;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
  }
  scene.add(sun);

  // Subtle rim / desert bounce light from opposite canyon wall
  const rim = new THREE.DirectionalLight(0xd99b66, 0.65);
  rim.position.set(-24, 14, -22);
  scene.add(rim);

  scene.fog = new THREE.FogExp2(0xa7b7ad, 0.011);
  return sun;
}

export interface CowboyRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponPivot: THREE.Group;
  muzzlePoint: THREE.Object3D;
  hatColorMesh: THREE.Mesh;
  hitRadius: number;
  headHeight: number;
  setCharacter: (id: DustdownCharacterId) => void;
  updateAnimation: (
    time: number,
    walking: boolean,
    recoil: number,
    aimPitch?: number
  ) => void;
}

function buildWeaponMesh(kind: 'revolver' | 'rifle' | 'shotgun' | 'dual'): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f46,
    metalness: 0.85,
    roughness: 0.28,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c361c,
    roughness: 0.82,
    metalness: 0,
    flatShading: true,
  });

  if (kind === 'rifle') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.52), woodMat);
    stock.position.set(0, -0.02, -0.18);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.34), steelMat);
    body.position.set(0, 0.02, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 6), steelMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.04, 0.56);
    g.add(stock, body, barrel);
  } else if (kind === 'shotgun') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.42), woodMat);
    stock.position.set(0, -0.03, -0.14);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 6), steelMat);
    b1.rotation.x = Math.PI * 0.5;
    b1.position.set(-0.026, 0.04, 0.3);
    const b2 = b1.clone();
    b2.position.x = 0.026;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.22), woodMat);
    grip.position.set(0, 0.01, 0.24);
    g.add(stock, b1, b2, grip);
  } else {
    // Classic Six-Shooter Revolver
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.09), woodMat);
    grip.rotation.x = 0.28;
    grip.position.set(0, -0.06, -0.02);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.18), steelMat);
    frame.position.set(0, 0.03, 0.07);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 6), steelMat);
    cyl.rotation.x = Math.PI * 0.5;
    cyl.position.set(0, 0.03, 0.07);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.044, 0.28), steelMat);
    barrel.position.set(0, 0.045, 0.26);
    g.add(grip, frame, cyl, barrel);
  }
  return g;
}

export function buildCowboyCharacter(
  characterId: DustdownCharacterId,
  maxAniso: number
): CowboyRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Soft grounded contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sctx = shadowCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  sg.addColorStop(0, 'rgba(35,22,12,0.52)');
  sg.addColorStop(1, 'rgba(35,22,12,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.y = 0.025;
  group.add(contactShadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9bfa0,
    roughness: 0.78,
    metalness: 0,
    flatShading: true,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x452d1c,
    roughness: 0.8,
    metalness: 0.05,
    flatShading: true,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x4a3520,
    roughness: 0.9,
    metalness: 0,
    flatShading: true,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0x1f1c1a,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0x7a5d3b,
    roughness: 0.7,
    metalness: 0.05,
    flatShading: true,
  });
  const featherMat = new THREE.MeshStandardMaterial({
    color: 0x6f1d1b,
    roughness: 0.65,
    metalness: 0,
    flatShading: true,
  });
  const mustacheMat = new THREE.MeshStandardMaterial({
    color: 0x261c16,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0d6,
    roughness: 0.25,
    metalness: 0.9,
    flatShading: true,
  });
  const ponchoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
  });

  // Legs (pivoted at hips y = 0.96 so boots touch y = 0)
  const makeLeg = (xOffset: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.96, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.74, 0.26), pantsMat);
    thigh.position.y = -0.37;
    thigh.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.28), bandMat);
    cuff.position.y = -0.74;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.36), bootMat);
    boot.position.set(0, -0.88, 0.05);
    boot.castShadow = true;
    leg.add(thigh, cuff, boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis / Leather Belt / Metallic Steel Buckle
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.34), pantsMat);
  pelvis.position.y = 0.98;
  pelvis.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.09, 0.37), bootMat);
  belt.position.y = 1.06;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.04), buckleMat);
  buckle.position.set(0, 1.06, 0.195);
  bodyGroup.add(pelvis, belt, buckle);

  // Torso & Draped Low-Poly Striped Poncho matching the reference silhouette
  const torsoBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.62, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.9, flatShading: true })
  );
  torsoBase.position.y = 1.38;
  torsoBase.castShadow = true;

  const ponchoBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.46, 0.68, 6),
    ponchoMat
  );
  ponchoBody.scale.set(1.08, 1, 0.78);
  ponchoBody.position.y = 1.44;
  ponchoBody.castShadow = true;
  ponchoBody.receiveShadow = true;

  const shoulderCapeL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.42), ponchoMat);
  shoulderCapeL.position.set(-0.34, 1.58, 0);
  shoulderCapeL.rotation.z = 0.36;
  shoulderCapeL.castShadow = true;
  const shoulderCapeR = shoulderCapeL.clone();
  shoulderCapeR.position.x = 0.34;
  shoulderCapeR.rotation.z = -0.36;

  bodyGroup.add(torsoBase, ponchoBody, shoulderCapeL, shoulderCapeR);

  // Arms (pivoted at shoulder y = 1.62)
  const makeArm = (xOffset: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 1.6, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.34, 0.18), skinMat);
    upper.position.y = -0.17;
    upper.castShadow = true;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.17), gloveMat);
    fore.position.set(0, -0.44, 0.04);
    fore.rotation.x = -0.3;
    fore.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.15), gloveMat);
    hand.position.set(0, -0.58, 0.09);
    arm.add(upper, fore, hand);
    return arm;
  };
  const leftArm = makeArm(-0.41);
  const rightArm = makeArm(0.41);
  bodyGroup.add(leftArm, rightArm);

  // Weapon pivot on right hand
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.56, 0.16);
  rightArm.add(weaponPivot);
  const leftWeaponPivot = new THREE.Group();
  leftWeaponPivot.position.set(0, -0.56, 0.16);
  leftArm.add(leftWeaponPivot);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.04, 0.52);
  weaponPivot.add(muzzlePoint);

  // Head Group with wide-brimmed hat, feather & thick dark mustache
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.82, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 6), skinMat);
  neck.position.y = 0.02;
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.3), skinMat);
  face.position.y = 0.22;
  face.castShadow = true;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.26), skinMat);
  jaw.position.set(0, 0.09, 0.04);

  // Shaded low-poly eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x16110e });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.02), eyeMat);
  eyeL.position.set(-0.075, 0.25, 0.152);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.075;

  // Iconic thick handlebar mustache
  const mustache = new THREE.Group();
  const mCenter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.07), mustacheMat);
  const mSideL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.065), mustacheMat);
  mSideL.position.set(-0.1, -0.025, -0.005);
  mSideL.rotation.z = 0.35;
  const mSideR = mSideL.clone();
  mSideR.position.x = 0.1;
  mSideR.rotation.z = -0.35;
  mustache.add(mCenter, mSideL, mSideR);
  mustache.position.set(0, 0.16, 0.155);

  // Wide-brimmed cowboy hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.045, 8), hatMat);
  brim.scale.set(1.06, 1, 1.15);
  brim.position.y = 0.36;
  brim.castShadow = true;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.2, 6), hatMat);
  crown.position.y = 0.47;
  crown.castShadow = true;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.23, 0.055, 6), bandMat);
  hatBand.position.y = 0.4;
  // Tucked feather
  const feather = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.09), featherMat);
  feather.position.set(0.19, 0.5, -0.04);
  feather.rotation.z = -0.35;

  headGroup.add(neck, face, jaw, eyeL, eyeR, mustache, brim, crown, hatBand, feather);

  let currentPonchoTex: THREE.CanvasTexture | null = null;
  let currentWeaponKind: string | null = null;

  const setCharacter = (id: DustdownCharacterId) => {
    const spec = getDustdownCharacter(id);
    if (currentPonchoTex) currentPonchoTex.dispose();
    currentPonchoTex = createPonchoTexture(
      spec.ponchoPrimary,
      spec.ponchoStripeA,
      spec.ponchoStripeB,
      maxAniso
    );
    ponchoMat.map = currentPonchoTex;
    ponchoMat.needsUpdate = true;

    pantsMat.color.set(spec.pantsColor);
    hatMat.color.set(spec.hatColor);
    bandMat.color.set(spec.bandColor);
    featherMat.color.set(spec.featherColor);
    mustache.visible = spec.hasMustache;
    shoulderCapeL.visible = spec.isPoncho;
    shoulderCapeR.visible = spec.isPoncho;

    if (currentWeaponKind !== spec.weaponKind) {
      currentWeaponKind = spec.weaponKind;
      weaponPivot.clear();
      weaponPivot.add(muzzlePoint);
      weaponPivot.add(buildWeaponMesh(spec.weaponKind));
      leftWeaponPivot.clear();
      if (spec.weaponKind === 'dual') {
        leftWeaponPivot.add(buildWeaponMesh('revolver'));
      }
      muzzlePoint.position.set(
        0,
        0.04,
        spec.weaponKind === 'rifle' ? 0.92 : spec.weaponKind === 'shotgun' ? 0.62 : 0.42
      );
    }
  };

  setCharacter(characterId);

  const updateAnimation = (
    time: number,
    walking: boolean,
    recoil: number,
    aimPitch = 0
  ) => {
    const bob = walking ? Math.abs(Math.sin(time * 9.5)) * 0.06 : Math.sin(time * 2.1) * 0.015;
    bodyGroup.position.y = bob;

    if (walking) {
      const swing = Math.sin(time * 9.5) * 0.55;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
    } else {
      leftLeg.rotation.x *= 0.8;
      rightLeg.rotation.x *= 0.8;
    }

    // Gun arm ready & recoil kick
    const idleSway = Math.sin(time * 2.0) * 0.04;
    if (walking || aimPitch !== 0 || recoil > 0.01) {
      rightArm.rotation.x = -1.25 + aimPitch * 0.7 - recoil * 0.42;
      leftArm.rotation.x =
        currentWeaponKind === 'dual'
          ? -1.22 + aimPitch * 0.7 - recoil * 0.25
          : walking
          ? -Math.sin(time * 9.5) * 0.42
          : -0.18 + idleSway;
    } else {
      // Relaxed gunslinger stance like the reference image!
      rightArm.rotation.x = -0.1 + idleSway;
      rightArm.rotation.z = -0.14;
      leftArm.rotation.x = -0.05 - idleSway;
      leftArm.rotation.z = 0.14;
    }
  };

  return {
    group,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponPivot,
    muzzlePoint,
    hatColorMesh: brim,
    hitRadius: 0.62,
    headHeight: 2.38,
    setCharacter,
    updateAnimation,
  };
}

export function buildSaloonBuilding(maxAniso: number): THREE.Group {
  const g = new THREE.Group();

  const redWoodTex = createClapboardTexture('#6e2c24', '#3b1510', maxAniso);
  const redWoodBump = createSurfaceBumpTexture('wood', maxAniso);
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a20,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const redWoodMat = new THREE.MeshStandardMaterial({
    map: redWoodTex,
    bumpMap: redWoodBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2a231e,
    roughness: 0.85,
    metalness: 0.04,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x243038,
    roughness: 0.22,
    metalness: 0.6,
    flatShading: true,
  });
  const porchMat = new THREE.MeshStandardMaterial({
    color: 0x5c4230,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
  });

  // Main two-story timber structure
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(12.6, 8.6, 9.0), redWoodMat);
  mainBody.position.set(0, 4.3, -2.5);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Dark shadowed doorway interior alcove behind swinging batwing doors
  const doorVoid = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.0, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x16110e })
  );
  doorVoid.position.set(0, 1.85, 1.9);
  g.add(doorVoid);

  // Batwing swinging saloon doors
  const batMat = new THREE.MeshStandardMaterial({ color: 0x4d3422, roughness: 0.85, flatShading: true });
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.08), batMat);
  doorL.position.set(-0.56, 1.55, 2.15);
  doorL.rotation.y = 0.28;
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.08), batMat);
  doorR.position.set(0.56, 1.55, 2.15);
  doorR.rotation.y = -0.22;
  g.add(doorL, doorR);

  // Wooden Boardwalk Porch & Steps
  const deck = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.48, 3.4), porchMat);
  deck.position.set(0, 0.24, 3.5);
  deck.receiveShadow = true;
  deck.castShadow = true;
  const step = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.24, 0.8), darkWoodMat);
  step.position.set(0, 0.12, 5.4);
  step.receiveShadow = true;
  g.add(deck, step);

  // Lower Porch Columns & Overhanging Balcony Floor
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.36, 3.4), trimMat);
  balconyDeck.position.set(0, 3.85, 3.5);
  balconyDeck.castShadow = true;
  balconyDeck.receiveShadow = true;
  g.add(balconyDeck);

  [-5.9, -2.0, 2.0, 5.9].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.45, 0.32), trimMat);
    col.position.set(px, 2.15, 4.9);
    col.castShadow = true;
    g.add(col);
  });

  // Balcony Railing + Balusters
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.14, 0.18), trimMat);
  topRail.position.set(0, 4.95, 5.02);
  g.add(topRail);
  for (let x = -5.8; x <= 5.8; x += 0.72) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.96, 0.09), darkWoodMat);
    bal.position.set(x, 4.46, 5.02);
    g.add(bal);
  }
  const sideRailL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 3.1), trimMat);
  sideRailL.position.set(-6.35, 4.95, 3.5);
  const sideRailR = sideRailL.clone();
  sideRailR.position.x = 6.35;
  g.add(sideRailL, sideRailR);

  // Upper facade cornice pediment + iconic arched SALOON sign
  const pediment = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.75, 1.2), trimMat);
  pediment.position.set(0, 8.9, 1.8);
  pediment.castShadow = true;
  g.add(pediment);

  const signBack = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.15, 0.35), darkWoodMat);
  signBack.position.set(0, 7.6, 2.15);
  const signFaceTex = createSignTexture('SALOON', '#c9be9e', '#3a1b14', '#402819', maxAniso);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.7, 1.75),
    new THREE.MeshStandardMaterial({ map: signFaceTex, roughness: 0.75, metalness: 0 })
  );
  signFace.position.set(0, 7.6, 2.34);
  g.add(signBack, signFace);

  // Classic tall wooden front pilasters framing the balcony
  [-6.2, 6.2].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, 9.2, 0.75), trimMat);
    pil.position.set(px, 4.6, 1.95);
    pil.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.4, 1.15), trimMat);
    cap.position.set(px, 9.2, 1.95);
    g.add(pil, cap);
  });

  // Lower & Upper framed windows
  [-3.8, 3.8].forEach((wx) => {
    const winLow = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.85, 0.16), glassMat);
    winLow.position.set(wx, 2.15, 2.02);
    const frameLow = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.1, 0.12), trimMat);
    frameLow.position.set(wx, 2.15, 1.98);
    g.add(frameLow, winLow);

    const winUp = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.95, 0.16), glassMat);
    winUp.position.set(wx, 5.45, 2.02);
    const frameUp = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.2, 0.12), trimMat);
    frameUp.position.set(wx, 5.45, 1.98);
    g.add(frameUp, winUp);
  });
  const centerUpWin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.05, 0.16), glassMat);
  centerUpWin.position.set(0, 5.45, 2.02);
  g.add(centerUpWin);

  // WANTED Poster right beside saloon door
  const posterTex = createWantedPosterTexture(maxAniso);
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.85),
    new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.9 })
  );
  poster.position.set(2.4, 2.1, 2.12);
  g.add(poster);

  // Porch awning overhang accent & small wooden barrels on boardwalk
  const barrelTex = createBarrelTexture(maxAniso);
  const barrelMat = new THREE.MeshStandardMaterial({ map: barrelTex, roughness: 0.85, flatShading: true });
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.95, 8), barrelMat);
  b1.position.set(-4.8, 0.96, 4.1);
  b1.castShadow = true;
  const b2 = b1.clone();
  b2.position.set(4.9, 0.96, 4.0);
  g.add(b1, b2);

  // Warm hanging porch oil lanterns casting realistic amber frontier light
  const lanternFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1c1b19,
    metalness: 0.85,
    roughness: 0.35,
  });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd275 });
  [-3.8, 3.8].forEach((lx) => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 5), lanternFrameMat);
    chain.position.set(lx, 3.55, 4.65);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 6), lanternFrameMat);
    housing.position.set(lx, 3.22, 4.65);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), lanternGlowMat);
    bulb.position.set(lx, 3.22, 4.65);
    const light = new THREE.PointLight(0xffb454, 4.2, 11, 2);
    light.position.set(lx, 3.12, 4.8);
    g.add(chain, housing, bulb, light);
  });

  // Wooden horse hitching rail right outside the Saloon boardwalk
  const railPostL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), darkWoodMat);
  railPostL.position.set(-4.2, 0.575, 6.25);
  railPostL.castShadow = true;
  const railPostR = railPostL.clone();
  railPostR.position.x = -1.6;
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.12, 0.12), darkWoodMat);
  railBar.position.set(-2.9, 1.02, 6.25);
  railBar.castShadow = true;
  g.add(railPostL, railPostR, railBar);

  // Horse water trough with reflective desert-sky water surface
  const troughBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.85), porchMat);
  troughBox.position.set(3.2, 0.325, 6.2);
  troughBox.castShadow = true;
  troughBox.receiveShadow = true;
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 0.64),
    new THREE.MeshStandardMaterial({
      color: 0x3b6f7a,
      roughness: 0.08,
      metalness: 0.55,
    })
  );
  water.rotation.x = -Math.PI * 0.5;
  water.position.set(3.2, 0.66, 6.2);
  g.add(troughBox, water);

  return g;
}

export function buildStagecoach(maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  const bodyTex = createClapboardTexture('#702e23', '#3b1510', maxAniso);
  const bodyMat = new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.82, flatShading: true });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x2f231b, roughness: 0.88, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.65, metalness: 0.35, flatShading: true });

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 3.1), bodyMat);
  cabin.position.y = 1.65;
  cabin.castShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.18, 3.3), trimMat);
  roof.position.y = 2.55;
  roof.castShadow = true;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 0.65), wheelMat);
  bench.position.set(0, 1.55, 1.85);
  const under = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 3.8), trimMat);
  under.position.y = 0.78;
  g.add(cabin, roof, bench, under);

  // 4 Spoked low-poly wheels
  const wheelPositions: Array<[number, number, number]> = [
    [-1.18, 0.72, -1.2],
    [1.18, 0.72, -1.2],
    [-1.18, 0.62, 1.3],
    [1.18, 0.62, 1.3],
  ];
  wheelPositions.forEach(([wx, wy, wz]) => {
    const r = wy;
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 6, 12), trimMat);
    rim.rotation.y = Math.PI * 0.5;
    rim.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 6), wheelMat);
    hub.rotation.z = Math.PI * 0.5;
    wg.add(rim, hub);
    for (let s = 0; s < 4; s += 1) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, r * 1.9, 0.07), wheelMat);
      sp.rotation.x = (s * Math.PI) / 4;
      wg.add(sp);
    }
    g.add(wg);
  });

  return g;
}

export function buildFrontierBuilding(
  signLabel: string,
  colorHex: string,
  darkHex: string,
  width: number,
  height: number,
  depth: number,
  maxAniso: number
): THREE.Group {
  const g = new THREE.Group();
  const woodTex = createClapboardTexture(colorHex, darkHex, maxAniso);
  const wallMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.88, flatShading: true });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.28, metalness: 0.55, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // False-front Old West parapet
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 1.35, 0.55), trimMat);
  parapet.position.set(0, height + 0.6, depth * 0.5 - 0.15);
  parapet.castShadow = true;
  g.add(parapet);

  const signTex = createSignTexture(signLabel, '#c9ba98', '#2b1810', '#402819', maxAniso);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.min(width - 1.2, 5.4), 1.05),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 })
  );
  sign.position.set(0, height + 0.55, depth * 0.5 + 0.14);
  g.add(sign);

  // Wooden front porch awning + posts
  const porch = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.28, 2.2), trimMat);
  porch.position.set(0, 0.14, depth * 0.5 + 1.0);
  porch.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.22, 2.4), trimMat);
  roof.position.set(0, 3.2, depth * 0.5 + 1.1);
  roof.rotation.x = 0.14;
  roof.castShadow = true;
  g.add(porch, roof);

  [-width * 0.44, 0, width * 0.44].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), trimMat);
    post.position.set(px, 1.65, depth * 0.5 + 2.0);
    post.castShadow = true;
    g.add(post);
  });

  // Door & windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.14), trimMat);
  door.position.set(0, 1.45, depth * 0.5 + 0.02);
  g.add(door);

  [-width * 0.28, width * 0.28].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.14), winMat);
    win.position.set(wx, 1.9, depth * 0.5 + 0.02);
    g.add(win);
  });

  return g;
}

export function buildDesertPerimeter(scene: THREE.Scene): void {
  const mesaColors = [0x9e4b2c, 0x873b22, 0xb86239, 0x7a3922];
  const rockGeo = new THREE.CylinderGeometry(1, 1.45, 1, 7);

  // Layered flat-shaded terracotta mesas ringing the entire town horizon
  const placements: Array<[number, number, number, number]> = [
    [0, -76, 36, 22],
    [-46, -68, 26, 17],
    [48, -64, 30, 19],
    [-68, -22, 24, 16],
    [70, -18, 28, 20],
    [-66, 36, 25, 15],
    [68, 34, 26, 16],
    [-36, 74, 30, 19],
    [34, 72, 28, 18],
    [0, 82, 34, 21],
  ];
  placements.forEach(([x, z, r, h], idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: mesaColors[idx % mesaColors.length],
      roughness: 0.96,
      metalness: 0,
      flatShading: true,
    });
    const m = new THREE.Mesh(rockGeo, mat);
    m.position.set(x, h * 0.45, z);
    m.scale.set(r, h, r * 0.72);
    m.rotation.y = idx * 0.9;
    scene.add(m);
  });

  // Low-poly saguaro cacti scattered around the outskirts
  const cactusMat = new THREE.MeshStandardMaterial({
    color: 0x3f6b3c,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
  });
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.38, 3.8, 6);
  const armGeo = new THREE.CylinderGeometry(0.2, 0.22, 1.4, 5);
  const cactusCoords: Array<[number, number]> = [
    [-34, -42],
    [32, -46],
    [-38, 12],
    [36, 18],
    [-32, 48],
    [34, 46],
    [-16, -54],
    [22, -52],
    [-12, 54],
    [18, 52],
  ];
  cactusCoords.forEach(([x, z], i) => {
    const cg = new THREE.Group();
    const s = 0.85 + (i % 3) * 0.22;
    const t = new THREE.Mesh(trunkGeo, cactusMat);
    t.position.y = 1.9;
    t.castShadow = true;
    const a1 = new THREE.Mesh(armGeo, cactusMat);
    a1.position.set(0.55, 2.35, 0);
    a1.rotation.z = -0.35;
    const a2 = new THREE.Mesh(armGeo, cactusMat);
    a2.position.set(-0.55, 1.95, 0);
    a2.rotation.z = 0.4;
    cg.add(t, a1, a2);
    cg.scale.setScalar(s);
    cg.position.set(x, 0, z);
    cg.rotation.y = i * 1.1;
    scene.add(cg);
  });
}

export function buildWesternArenaWorld(
  scene: THREE.Scene,
  maxAniso: number
): { colliders: DustdownCollider[]; groundMesh: THREE.Mesh } {
  // Extended desert ground plane with procedural bump map (never boxed in floating void)
  const groundTex = createDustGroundTexture(maxAniso);
  const groundBump = createSurfaceBumpTexture('dirt', maxAniso);
  const groundGeo = new THREE.PlaneGeometry(240, 240);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundBump,
    bumpScale: 0.09,
    roughness: 0.95,
    metalness: 0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI * 0.5;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  buildDesertPerimeter(scene);

  const colliders: DustdownCollider[] = [];
  const addCollider = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    kind: DustdownCollider['kind']
  ) => {
    colliders.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: 0,
      maxY: h,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      kind,
    });
  };

  // Star Centerpiece: Red Two-Story SALOON on West side of main street
  const saloon = buildSaloonBuilding(maxAniso);
  saloon.position.set(-23, 0, -2);
  saloon.rotation.y = Math.PI * 0.5;
  scene.add(saloon);
  addCollider('saloon', -24, -2, 11.5, 13.5, 9.2, 'building');

  // West side companion buildings
  const sheriff = buildFrontierBuilding('SHERIFF', '#735338', '#422e1d', 10, 5.2, 8.5, maxAniso);
  sheriff.position.set(-23, 0, -21);
  sheriff.rotation.y = Math.PI * 0.5;
  scene.add(sheriff);
  addCollider('sheriff', -23, -21, 9.5, 10.5, 6.5, 'building');

  const stables = buildFrontierBuilding('STABLES', '#5c3c28', '#332015', 11, 5.6, 8.5, maxAniso);
  stables.position.set(-23, 0, 19);
  stables.rotation.y = Math.PI * 0.5;
  scene.add(stables);
  addCollider('stables', -23, 19, 9.5, 11.5, 6.8, 'building');

  // East side frontier street buildings
  const bank = buildFrontierBuilding('BANK', '#8c694a', '#523b26', 11, 6.2, 8.5, maxAniso);
  bank.position.set(23, 0, -14);
  bank.rotation.y = -Math.PI * 0.5;
  scene.add(bank);
  addCollider('bank', 23, -14, 9.5, 11.5, 7.5, 'building');

  const general = buildFrontierBuilding('GENERAL', '#7a3f30', '#452218', 11.5, 5.5, 8.5, maxAniso);
  general.position.set(23, 0, 6);
  general.rotation.y = -Math.PI * 0.5;
  scene.add(general);
  addCollider('general', 23, 6, 9.5, 12, 6.8, 'building');

  const hotel = buildFrontierBuilding('HOTEL', '#5e4b3c', '#362920', 10.5, 7.2, 8.5, maxAniso);
  hotel.position.set(23, 0, 24);
  hotel.rotation.y = -Math.PI * 0.5;
  scene.add(hotel);
  addCollider('hotel', 23, 24, 9.5, 11, 8.2, 'building');

  // Stagecoach parked on the dusty main street
  const wagon1 = buildStagecoach(maxAniso);
  wagon1.position.set(4.5, 0, -12);
  wagon1.rotation.y = 0.22;
  scene.add(wagon1);
  addCollider('wagon1', 4.5, -12, 2.8, 3.9, 2.6, 'wagon');

  const wagon2 = buildStagecoach(maxAniso);
  wagon2.position.set(-5.2, 0, 14);
  wagon2.rotation.y = -2.85;
  scene.add(wagon2);
  addCollider('wagon2', -5.2, 14, 2.8, 3.9, 2.6, 'wagon');

  // Low wooden barrels & supply crates for dynamic shootouts & cover
  const barrelTex = createBarrelTexture(maxAniso);
  const barrelMat = new THREE.MeshStandardMaterial({
    map: barrelTex,
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
  });
  const crateTex = createClapboardTexture('#8a623b', '#4d331d', maxAniso);
  const crateMat = new THREE.MeshStandardMaterial({
    map: crateTex,
    roughness: 0.9,
    metalness: 0,
    flatShading: true,
  });

  const cratePositions: Array<[number, number, number, number, number]> = [
    [-7.5, -4.5, 2.1, 1.35, 2.1],
    [8.2, 1.5, 2.2, 1.4, 1.6],
    [-1.5, 1.8, 1.6, 1.25, 1.6],
    [7.8, -22, 2.2, 1.4, 1.9],
    [-8.4, 24, 2.2, 1.4, 1.9],
    [0.5, -24, 2.4, 1.35, 1.6],
    [1.8, 25, 2.4, 1.35, 1.6],
  ];
  cratePositions.forEach(([x, z, w, h, d], idx) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
    mesh.position.set(x, h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addCollider(`crate_${idx}`, x, z, w, d, h, 'cover');

    // Companion barrel
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 1.05, 8), barrelMat);
    bar.position.set(x + (idx % 2 === 0 ? w * 0.5 + 0.55 : -w * 0.5 - 0.55), 0.525, z + 0.2);
    bar.castShadow = true;
    bar.receiveShadow = true;
    scene.add(bar);
  });

  return { colliders, groundMesh };
}
