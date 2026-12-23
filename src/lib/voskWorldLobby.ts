import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CharacterRig,
  buildStylizedCar,
  buildStylizedHero,
} from './voskWorldAssets';
import { WorldEmoteId, WorldLobbyMember, WorldOutfitId } from './voskWorldNet';

export const MAX_LOBBY_SLOTS = 4;

export const LOBBY_SLOT_POSITIONS: ReadonlyArray<{ x: number; y: number; z: number; yaw: number }> = [
  { x: 0, y: 0.24, z: 0.9, yaw: 0.04 },         // Slot 0: Party Leader (elevated center)
  { x: 2.55, y: 0.14, z: -0.35, yaw: -0.22 },   // Slot 1: Member 2 (right)
  { x: -2.55, y: 0.14, z: -0.35, yaw: 0.22 },   // Slot 2: Member 3 (left)
  { x: 5.0, y: 0.1, z: -1.45, yaw: -0.38 },     // Slot 3: Member 4 (outer right)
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

function createConcreteFloorTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  ctx.fillStyle = '#242931';
  ctx.fillRect(0, 0, size, size);

  // Subtle mottled architectural concrete grain
  for (let i = 0; i < 4200; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 4;
    const v = i % 2 === 0 ? 44 : 30;
    ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 10}, 0.22)`;
    ctx.fillRect(x, y, r, r);
  }

  // Crisp subtle expansion joint seams (2x2 large slabs)
  ctx.strokeStyle = 'rgba(12, 15, 20, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(12, 12);
  map.anisotropy = maxAniso;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext('2d')!;
  rctx.fillStyle = '#707070';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 86 + Math.floor(Math.random() * 58);
    rctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rctx.fillRect(x, y, 10, 10);
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(12, 12);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function createLobbyHorizonDome(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(120, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new THREE.Color('#20334d') },
        mid: { value: new THREE.Color('#4a6684') },
        horizon: { value: new THREE.Color('#d99b6c') },
        glow: { value: new THREE.Color('#ffd3a1') },
        sunDir: { value: new THREE.Vector3(-0.32, 0.14, -0.94).normalize() },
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
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
          col = mix(col, zenith, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(d, sunDir), 0.0);
          col += glow * pow(sunDot, 12.0) * 0.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
}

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
  scene.background = new THREE.Color('#243347');
  scene.fog = new THREE.FogExp2('#2f3f52', 0.011);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(42, aspect, 0.2, 220);
  camera.position.set(0, 2.35, 9.2);
  const camTarget = new THREE.Vector3(0, 1.45, -1.0);
  const desiredCamPos = new THREE.Vector3(0, 2.35, 9.2);
  camera.lookAt(camTarget);

  // Clean sunlit-dusk horizon sky dome outside panoramic hangar windows
  const skyDome = createLobbyHorizonDome();
  scene.add(skyDome);

  // Balanced studio lighting rig (warm key + cool sky fill + crisp rim)
  const hemi = new THREE.HemisphereLight('#b5cde6', '#2b2d34', 0.92);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#ffe8cc', 2.05);
  keyLight.position.set(8, 12, 10);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#9ec5f0', 0.95);
  rimLight.position.set(-10, 7, -12);
  scene.add(rimLight);

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const overheadSoftbox = new THREE.RectAreaLight('#fff4e6', 2.4, 12, 4);
    overheadSoftbox.position.set(0, 6.2, 0.8);
    overheadSoftbox.lookAt(0, 0, 0);
    scene.add(overheadSoftbox);

    const carAccentBox = new THREE.RectAreaLight('#d8e6f5', 1.8, 9, 2.8);
    carAccentBox.position.set(-4.5, 4.6, -5.8);
    carAccentBox.lookAt(-2.5, 0.9, -6.4);
    scene.add(carAccentBox);
  }

  // Architectural matte slate/concrete hangar floor
  const floorMaps = createConcreteFloorTexture(maxAniso);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(46, 64),
    new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      roughnessMap: floorMaps.roughnessMap,
      roughness: 0.72,
      metalness: 0.14,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Subtle architectural brushed aluminum stage apron beneath pedestals
  const apronMat = new THREE.MeshStandardMaterial({
    color: '#1b2028',
    roughness: 0.56,
    metalness: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.2, 0.06, 48), apronMat);
  apron.position.set(0.7, 0.015, -0.45);
  apron.receiveShadow = true;
  scene.add(apron);

  // Architectural backdrop hangar structure (clean steel columns, acoustic oak slats, panoramic window wall)
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#1f252e',
    roughness: 0.42,
    metalness: 0.74,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#5c4632',
    roughness: 0.84,
    metalness: 0.04,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: '#191d24',
    roughness: 0.78,
    metalness: 0.25,
  });

  // Back panoramic window frame columns + low parapet wall
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(36, 1.35, 0.7), steelMat);
  parapet.position.set(0, 0.67, -11.5);
  scene.add(parapet);

  const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(36, 1.1, 1.0), steelMat);
  headerBeam.position.set(0, 6.85, -11.5);
  scene.add(headerBeam);

  [-14, -8.5, -3.2, 3.2, 8.5, 14].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.6, 0.85), steelMat);
    col.position.set(cx, 3.8, -11.4);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);
  });

  // Distant low mountain ridge silhouette outside panoramic hangar bay
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: '#344150',
    roughness: 0.96,
    metalness: 0,
  });
  const ridgeSpecs = [
    { x: -34, z: -48, r: 22, h: 16 },
    { x: -12, z: -56, r: 26, h: 20 },
    { x: 14, z: -52, r: 24, h: 18 },
    { x: 38, z: -46, r: 22, h: 15 },
    { x: -50, z: -36, r: 18, h: 14 },
    { x: 52, z: -38, r: 18, h: 13 },
  ];
  ridgeSpecs.forEach((m) => {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(m.r, m.h, 7), ridgeMat);
    peak.position.set(m.x, m.h * 0.42 - 1.5, m.z);
    peak.rotation.y = m.x * 0.13;
    peak.scale.set(1.35, 1, 0.72);
    scene.add(peak);
  });

  // Side timber acoustic slat wings framing the showroom
  [-11.5, 11.5].forEach((sx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.4, 18), steelMat);
    wall.position.set(sx, 3.7, -3.5);
    scene.add(wall);
    for (let i = 0; i < 10; i += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.52), timberMat);
      slat.position.set(sx + (sx < 0 ? 0.34 : -0.34), 3.3, -9.8 + i * 1.45);
      scene.add(slat);
    }
  });

  // Overhead truss ceiling & crisp diffused white light strips (zero neon!)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(28, 0.45, 22), ceilingMat);
  ceiling.position.set(0, 7.35, -1.8);
  scene.add(ceiling);

  const stripMat = new THREE.MeshBasicMaterial({ color: '#fff5e6' });
  [-4.2, 0, 4.2].forEach((lx) => {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 9.2), stripMat);
    fixture.position.set(lx, 7.06, -1.4);
    scene.add(fixture);
  });

  // Grounded showcase GT coupe parked in rear showroom bay at an editorial 3/4 angle
  const showcaseCar = buildStylizedCar(
    'lobby-showcase-gt',
    'Vosk GT',
    'gt',
    -2.9,
    -6.4,
    0.72,
    '#22384f'
  );
  scene.add(showcaseCar.root);

  // Subtle companion utility vehicle parked on right rear bay
  const showcaseRig2 = buildStylizedCar(
    'lobby-showcase-muscle',
    'Vosk R8',
    'muscle',
    4.9,
    -7.4,
    -0.58,
    '#343a46'
  );
  scene.add(showcaseRig2.root);

  // 4 Sleek Recessed Machined Circular Staging Pedestals (ZERO giant glowing cylinders!)
  const pads: LobbyPadVisual[] = [];
  const bezelGeo = new THREE.CylinderGeometry(1.18, 1.32, 0.12, 36);
  const heroBezelGeo = new THREE.CylinderGeometry(1.36, 1.52, 0.22, 40);
  const innerGeo = new THREE.CylinderGeometry(1.06, 1.06, 0.03, 36);
  const heroInnerGeo = new THREE.CylinderGeometry(1.22, 1.22, 0.03, 40);
  const ledGeo = new THREE.RingGeometry(1.08, 1.15, 40);
  const heroLedGeo = new THREE.RingGeometry(1.24, 1.32, 44);

  LOBBY_SLOT_POSITIONS.forEach((slot, i) => {
    const isHero = i === 0;
    const grp = new THREE.Group();
    grp.position.set(slot.x, 0, slot.z);

    const ringMat = new THREE.MeshStandardMaterial({
      color: isHero ? '#44505e' : '#353e4a',
      roughness: 0.3,
      metalness: 0.82,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: '#1e242c',
      roughness: 0.62,
      metalness: 0.28,
    });
    const ledMat = new THREE.MeshBasicMaterial({
      color: '#475569',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
    });

    const base = new THREE.Mesh(isHero ? heroBezelGeo : bezelGeo, ringMat);
    base.position.y = isHero ? 0.11 : 0.06;
    base.receiveShadow = true;
    base.castShadow = true;

    const topY = isHero ? 0.22 : 0.12;
    const disc = new THREE.Mesh(isHero ? heroInnerGeo : innerGeo, innerMat);
    disc.position.y = topY + 0.012;
    disc.receiveShadow = true;

    const led = new THREE.Mesh(isHero ? heroLedGeo : ledGeo, ledMat);
    led.rotation.x = -Math.PI / 2;
    led.position.y = topY + 0.029;

    grp.add(base, disc, led);
    scene.add(grp);
    pads.push({ ringMat, ledMat, innerMat });
  });

  // Dedicated deterministic Lobby Actors keyed by uid — NEVER depends on world packets!
  const actors = new Map<string, LobbyActor>();
  let orderedMembers: WorldLobbyMember[] = [];
  let selfSpeaking = false;
  let selfMuted = false;
  let selfOutfit: WorldOutfitId = selfOutfitId;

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
    // Only display up to MAX_LOBBY_SLOTS on pedestals, strictly in party order
    const capped = members.slice(0, MAX_LOBBY_SLOTS);
    orderedMembers = capped;
    const keepUids = new Set(capped.map((m) => m.uid));

    // Dispose and remove anyone who left the party
    actors.forEach((actor, uid) => {
      if (!keepUids.has(uid)) {
        scene.remove(actor.rig.root);
        actor.rig.dispose();
        actors.delete(uid);
      }
    });

    // Upsert every current party member directly onto their deterministic pedestal
    capped.forEach((m, idx) => {
      ensureActor(m, idx);
    });

    // Update thin pedestal bezel indicator rings
    for (let i = 0; i < MAX_LOBBY_SLOTS; i += 1) {
      const m = capped[i];
      const pad = pads[i];
      if (!m) {
        pad.ledMat.color.set('#475569');
        pad.ledMat.opacity = 0.28;
        pad.ringMat.color.set('#303843');
      } else {
        const spk = (m.uid === selfUid ? selfSpeaking : m.isSpeaking) && !(m.uid === selfUid ? selfMuted : m.isMuted);
        if (spk) {
          pad.ledMat.color.set('#38bdf8');
          pad.ledMat.opacity = 0.98;
        } else if (m.isReady) {
          pad.ledMat.color.set('#22c55e');
          pad.ledMat.opacity = 0.92;
        } else {
          pad.ledMat.color.set('#eab308');
          pad.ledMat.opacity = 0.8;
        }
        pad.ringMat.color.set(i === 0 ? '#505c6d' : '#3a4452');
      }
    }
  };

  // Seed self immediately so frame 0 is never empty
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
    step: (dt, elapsed, cameraFocus, animateRig) => {
      // Gently glide every actor to their exact pedestal slot (prevents snapping jumps when someone joins/leaves)
      actors.forEach((actor, uid) => {
        const slot = LOBBY_SLOT_POSITIONS[Math.min(actor.slotIdx, LOBBY_SLOT_POSITIONS.length - 1)];
        actor.pos.x = THREE.MathUtils.damp(actor.pos.x, slot.x, 10, dt);
        actor.pos.y = THREE.MathUtils.damp(actor.pos.y, slot.y, 10, dt);
        actor.pos.z = THREE.MathUtils.damp(actor.pos.z, slot.z, 10, dt);
        const targetYaw =
          uid === selfUid && cameraFocus === 'locker' ? 0.35 : slot.yaw;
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

      // Subtle cinematic showroom camera drift (never fights locker close-up)
      if (cameraFocus === 'locker') {
        const selfActor = actors.get(selfUid);
        const sx = selfActor ? selfActor.pos.x : 0;
        const sy = selfActor ? selfActor.pos.y : 0.24;
        const sz = selfActor ? selfActor.pos.z : 0.9;
        desiredCamPos.set(sx + 1.35, sy + 1.85, sz + 4.4);
        camTarget.set(sx + 0.65, sy + 1.38, sz);
      } else {
        const sway = Math.sin(elapsed * 0.22) * 0.38;
        desiredCamPos.set(sway + (orderedMembers.length > 1 ? 0.25 : 0), 2.38, 9.15);
        camTarget.set(orderedMembers.length > 2 ? 0.45 : orderedMembers.length === 2 ? 0.65 : 0, 1.45, -1.1);
      }
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.5, dt);
      camera.lookAt(camTarget);
    },
    getLabelAnchors: () => {
      const list: Array<{ uid: string; x: number; y: number; z: number }> = [];
      actors.forEach((a) => {
        list.push({ uid: a.uid, x: a.pos.x, y: a.pos.y + 3.05, z: a.pos.z });
      });
      return list;
    },
    getEmptySlotAnchors: () => {
      return LOBBY_SLOT_POSITIONS.map((slot, idx) => ({
        id: `slot-${idx}`,
        idx,
        x: slot.x,
        y: slot.y + 1.45,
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
      floorMaps.map.dispose();
      floorMaps.roughnessMap.dispose();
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
