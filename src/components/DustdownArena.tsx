import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Crosshair, LogOut, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import {
  DUSTDOWN_ARENA_HALF_L,
  DUSTDOWN_ARENA_HALF_W,
  DUSTDOWN_SPAWN_POINTS,
  DUSTDOWN_TARGET_KILLS,
  DustdownCharacterId,
  DustdownCollider,
  DustdownKillFeedEntry,
  DustdownLobbyMember,
  DustdownMatchSummary,
  DustdownStanding,
  getDustdownCharacter,
} from '../lib/dustdownConfig';
import {
  DustdownNetClient,
  DustdownPlayerHitPacket,
  DustdownPlayerStatePacket,
  DustdownWeaponFirePacket,
} from '../lib/dustdownNet';
import {
  addWesternLighting,
  applyStudioEnvironment,
  buildCowboyCharacter,
  buildTumbleweed,
  buildWesternArenaWorld,
  CowboyRig,
  createDustHazePoints,
  createWesternRenderer,
  createWesternSky,
  detectSoftwareGl,
} from '../lib/dustdownScene';
import { dustdownAudio } from '../lib/dustdownAudio';

interface DustdownArenaProps {
  roomCode: string;
  selfMember: DustdownLobbyMember;
  lobbyMembers: DustdownLobbyMember[];
  botsEnabled: boolean;
  soundEnabled: boolean;
  netRef: React.MutableRefObject<DustdownNetClient | null>;
  onToggleSound: () => void;
  onBackToLobby: () => void;
  onMatchEnd: (summary: DustdownMatchSummary) => void;
}

interface FighterRuntime {
  uid: string;
  displayName: string;
  username: string;
  avatar: string;
  characterId: DustdownCharacterId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  alive: boolean;
  deathFall: number;
  respawnTimer: number;
  walking: boolean;
  recoil: number;
  fireCooldown: number;
  targetX: number;
  targetZ: number;
  targetYaw: number;
  botStrafeDir: number;
  botThinkTimer: number;
  rig: CowboyRig;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface DustPuff {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  isSmoke: boolean;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  rz: number;
  life: number;
}

interface OverheadTagData {
  uid: string;
  displayName: string;
  avatar: string;
  isBot: boolean;
  maxHp: number;
}

// Pre-allocated math helpers (zero GC inside render loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

const BOT_PROFILES: Array<{
  uid: string;
  name: string;
  characterId: DustdownCharacterId;
}> = [
  { uid: 'bot_django', name: 'One-Eye Jack', characterId: 'marshal' },
  { uid: 'bot_calamity', name: 'Iron Bess', characterId: 'rattler' },
  { uid: 'bot_dusty', name: 'Dusty Pete', characterId: 'mesakid' },
];

function resolveHorizontalCollision(
  x: number,
  z: number,
  radius: number,
  colliders: DustdownCollider[]
): { x: number; z: number } {
  let nx = THREE.MathUtils.clamp(x, -DUSTDOWN_ARENA_HALF_W + radius, DUSTDOWN_ARENA_HALF_W - radius);
  let nz = THREE.MathUtils.clamp(z, -DUSTDOWN_ARENA_HALF_L + radius, DUSTDOWN_ARENA_HALF_L - radius);

  for (const c of colliders) {
    const cx = THREE.MathUtils.clamp(nx, c.minX, c.maxX);
    const cz = THREE.MathUtils.clamp(nz, c.minZ, c.maxZ);
    const dx = nx - cx;
    const dz = nz - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        nx += radius;
      }
    }
  }
  return { x: nx, z: nz };
}

function rayHitsAABB(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  maxDist: number,
  c: DustdownCollider
): { dist: number; nx: number; ny: number; nz: number } | null {
  let tmin = 0;
  let tmax = maxDist;
  let hitNx = 0;
  let hitNy = 0;
  let hitNz = 0;

  const axes: Array<[number, number, number, number, number, number, number]> = [
    [origin.x, dir.x, c.minX, c.maxX, 1, 0, 0],
    [origin.y, dir.y, c.minY, c.maxY, 0, 1, 0],
    [origin.z, dir.z, c.minZ, c.maxZ, 0, 0, 1],
  ];

  for (const [o, d, minB, maxB, ax, ay, az] of axes) {
    if (Math.abs(d) < 1e-6) {
      if (o < minB || o > maxB) return null;
    } else {
      const inv = 1 / d;
      let t1 = (minB - o) * inv;
      let t2 = (maxB - o) * inv;
      let sign = -1;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
        sign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNx = ax * sign;
        hitNy = ay * sign;
        hitNz = az * sign;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  return tmin > 0 && tmin <= maxDist
    ? { dist: tmin, nx: hitNx, ny: hitNy, nz: hitNz }
    : null;
}

export const DustdownArena: React.FC<DustdownArenaProps> = ({
  roomCode,
  selfMember,
  lobbyMembers,
  botsEnabled,
  soundEnabled,
  netRef,
  onToggleSound,
  onBackToLobby,
  onMatchEnd,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tagElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const hpFillElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [hud, setHud] = useState({
    hp: getDustdownCharacter(selfMember.characterId).maxHp,
    maxHp: getDustdownCharacter(selfMember.characterId).maxHp,
    ammo: getDustdownCharacter(selfMember.characterId).magSize,
    maxAmmo: getDustdownCharacter(selfMember.characterId).magSize,
    reloading: false,
    kills: 0,
    deaths: 0,
    alive: true,
    respawnSec: 0,
    pointerLocked: false,
    ads: false,
    bloom: 0,
    hitMarker: 0,
    headshotFlash: false,
    damageFlash: 0,
    topKills: 0,
  });
  const [killFeed, setKillFeed] = useState<DustdownKillFeedEntry[]>([]);
  const [overheadTags, setOverheadTags] = useState<OverheadTagData[]>([]);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [scoreboard, setScoreboard] = useState<DustdownStanding[]>([]);

  const onMatchEndRef = useRef(onMatchEnd);
  useEffect(() => {
    onMatchEndRef.current = onMatchEnd;
  }, [onMatchEnd]);

  useEffect(() => {
    if (soundEnabled) dustdownAudio.startWind();
    else dustdownAudio.stopWind();
    return () => {
      dustdownAudio.stopWind();
    };
  }, [soundEnabled]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createWesternRenderer(container, isSoftwareGl);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const envTex = applyStudioEnvironment(renderer, scene);
    const sky = createWesternSky(scene);
    addWesternLighting(scene, isSoftwareGl, 52);

    const { colliders } = buildWesternArenaWorld(scene, maxAniso);
    const dustHaze = createDustHazePoints(scene);
    const tumbleweeds = [buildTumbleweed(), buildTumbleweed()];
    tumbleweeds[0].position.set(-14, 0.44, -6);
    tumbleweeds[1].position.set(12, 0.44, 16);
    tumbleweeds.forEach((tw) => scene.add(tw));

    const camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      260
    );

    // Star-burst 3D muzzle flash mesh + warm dynamic point light
    const muzzleFlash = new THREE.PointLight(0xffbe4a, 0, 11, 2);
    scene.add(muzzleFlash);
    const flashGeo = new THREE.OctahedronGeometry(0.18, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.92,
    });
    const flashMesh = new THREE.Mesh(flashGeo, flashMat);
    flashMesh.visible = false;
    scene.add(flashMesh);

    const selfSpec = getDustdownCharacter(selfMember.characterId);
    const selfSpawn = DUSTDOWN_SPAWN_POINTS[0];
    const selfRig = buildCowboyCharacter(selfMember.characterId, maxAniso);
    scene.add(selfRig.group);

    const selfState: FighterRuntime = {
      uid: selfMember.uid,
      displayName: selfMember.displayName,
      username: selfMember.username,
      avatar: selfMember.avatar,
      characterId: selfMember.characterId,
      isBot: false,
      x: selfSpawn.x,
      y: 0,
      z: selfSpawn.z,
      vy: 0,
      yaw: selfSpawn.yaw,
      pitch: 0.04,
      hp: selfSpec.maxHp,
      maxHp: selfSpec.maxHp,
      kills: 0,
      deaths: 0,
      damageDealt: 0,
      alive: true,
      deathFall: 0,
      respawnTimer: 0,
      walking: false,
      recoil: 0,
      fireCooldown: 0,
      targetX: selfSpawn.x,
      targetZ: selfSpawn.z,
      targetYaw: selfSpawn.yaw,
      botStrafeDir: 1,
      botThinkTimer: 0,
      rig: selfRig,
    };

    const remotes = new Map<string, FighterRuntime>();
    const syncTagList = () => {
      const list: OverheadTagData[] = [];
      remotes.forEach((f) => {
        list.push({
          uid: f.uid,
          displayName: f.displayName,
          avatar: f.avatar,
          isBot: f.isBot,
          maxHp: f.maxHp,
        });
      });
      setOverheadTags(list);
    };

    const addRemoteFighter = (
      uid: string,
      displayName: string,
      username: string,
      avatar: string,
      characterId: DustdownCharacterId,
      isBot: boolean,
      spawnIdx: number
    ) => {
      if (remotes.has(uid) || uid === selfMember.uid) return;
      const spec = getDustdownCharacter(characterId);
      const sp = DUSTDOWN_SPAWN_POINTS[spawnIdx % DUSTDOWN_SPAWN_POINTS.length];
      const rig = buildCowboyCharacter(characterId, maxAniso);
      rig.group.position.set(sp.x, 0, sp.z);
      scene.add(rig.group);
      remotes.set(uid, {
        uid,
        displayName,
        username,
        avatar,
        characterId,
        isBot,
        x: sp.x,
        y: 0,
        z: sp.z,
        vy: 0,
        yaw: sp.yaw,
        pitch: 0,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        alive: true,
        deathFall: 0,
        respawnTimer: 0,
        walking: false,
        recoil: 0,
        fireCooldown: 0.6 + Math.random() * 0.6,
        targetX: sp.x,
        targetZ: sp.z,
        targetYaw: sp.yaw,
        botStrafeDir: Math.random() > 0.5 ? 1 : -1,
        botThinkTimer: 0.8,
        rig,
      });
    };

    let spIdx = 1;
    for (const m of lobbyMembers) {
      if (m.uid === selfMember.uid) continue;
      addRemoteFighter(m.uid, m.displayName, m.username, m.avatar, m.characterId, false, spIdx++);
    }
    if (botsEnabled) {
      const botCount = Math.max(2, 4 - (remotes.size + 1));
      for (let i = 0; i < Math.min(BOT_PROFILES.length, botCount); i += 1) {
        const bp = BOT_PROFILES[i];
        addRemoteFighter(bp.uid, bp.name, bp.uid, '', bp.characterId, true, spIdx++);
      }
    }
    syncTagList();

    // Shared geometries/materials for tracers, gunpowder smoke, dust, sparks, brass casings & bullet holes
    const tracerGeo = new THREE.CylinderGeometry(0.024, 0.036, 1, 5);
    tracerGeo.rotateX(Math.PI * 0.5);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.95,
    });
    const tracers: TracerBeam[] = [];

    const puffGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xd4b686,
      transparent: true,
      opacity: 0.72,
    });
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xe6e4de,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xff8a2b,
      transparent: true,
      opacity: 0.96,
    });
    const puffs: DustPuff[] = [];

    const shellGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.068, 5);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xd9a841,
      metalness: 0.92,
      roughness: 0.24,
    });
    const shells: ShellCasing[] = [];

    const decalGeo = new THREE.CircleGeometry(0.085, 6);
    const decalMat = new THREE.MeshBasicMaterial({
      color: 0x1a120d,
      transparent: true,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const decals: THREE.Mesh[] = [];

    const spawnTracer = (ox: number, oy: number, oz: number, tx: number, ty: number, tz: number) => {
      _vA.set(ox, oy, oz);
      _vB.set(tx, ty, tz);
      const len = Math.max(0.2, _vA.distanceTo(_vB));
      const mesh = new THREE.Mesh(tracerGeo, tracerMat.clone());
      mesh.position.copy(_vA).lerp(_vB, 0.5);
      mesh.scale.set(1, 1, len);
      mesh.lookAt(_vB);
      scene.add(mesh);
      tracers.push({ mesh, life: 0.09, maxLife: 0.09 });
    };

    const spawnSmokePlume = (x: number, y: number, z: number, count = 3) => {
      for (let i = 0; i < count; i += 1) {
        const mesh = new THREE.Mesh(puffGeo, smokeMat.clone());
        mesh.position.set(x, y, z);
        scene.add(mesh);
        puffs.push({
          mesh,
          vx: (Math.random() - 0.5) * 1.4 + 0.55,
          vy: 0.7 + Math.random() * 1.1,
          vz: (Math.random() - 0.5) * 1.4,
          life: 0.75 + Math.random() * 0.35,
          maxLife: 1.1,
          isSmoke: true,
        });
      }
    };

    const spawnImpactPuff = (x: number, y: number, z: number, isHitSpark: boolean) => {
      const count = isHitSpark ? 8 : 5;
      for (let i = 0; i < count; i += 1) {
        const mesh = new THREE.Mesh(
          puffGeo,
          (isHitSpark ? sparkMat : dustMat).clone()
        );
        mesh.position.set(x, y, z);
        scene.add(mesh);
        puffs.push({
          mesh,
          vx: (Math.random() - 0.5) * 5.2,
          vy: 1.6 + Math.random() * 3.1,
          vz: (Math.random() - 0.5) * 5.2,
          life: isHitSpark ? 0.28 : 0.42,
          maxLife: isHitSpark ? 0.28 : 0.42,
          isSmoke: false,
        });
      }
    };

    const spawnShellCasing = (x: number, y: number, z: number, yaw: number) => {
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const mesh = new THREE.Mesh(shellGeo, shellMat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      shells.push({
        mesh,
        vx: rightX * (2.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.8,
        vy: 2.3 + Math.random() * 1.2,
        vz: rightZ * (2.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.8,
        rx: (Math.random() - 0.5) * 18,
        rz: (Math.random() - 0.5) * 18,
        life: 2.4,
      });
      if (shells.length > 32) {
        const old = shells.shift();
        if (old) scene.remove(old.mesh);
      }
    };

    const spawnBulletDecal = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
      const m = new THREE.Mesh(decalGeo, decalMat);
      m.position.set(x + nx * 0.015, y + ny * 0.015, z + nz * 0.015);
      _vA.set(m.position.x + nx, m.position.y + ny, m.position.z + nz);
      m.lookAt(_vA);
      scene.add(m);
      decals.push(m);
      if (decals.length > 48) {
        const old = decals.shift();
        if (old) scene.remove(old);
      }
    };

    let ammo = selfSpec.magSize;
    let reloading = false;
    let reloadTimer = 0;
    let hitMarkerTimer = 0;
    let headshotFlash = false;
    let damageFlashTimer = 0;
    let matchEnded = false;
    let netSendTimer = 0;
    let hudSyncTimer = 0;
    let muzzleLightTimer = 0;
    let footstepTimer = 0;
    let shakeIntensity = 0;
    let recoilBloom = 0;
    let isAds = false;
    let currentFov = 62;
    let targetCamRight = 1.15;
    let currentCamRight = 1.15;

    const pushKillFeed = (entry: DustdownKillFeedEntry) => {
      setKillFeed((prev) => [entry, ...prev].slice(0, 5));
    };

    const buildStandings = (): DustdownStanding[] => {
      const list: DustdownStanding[] = [
        {
          uid: selfState.uid,
          displayName: selfState.displayName,
          avatar: selfState.avatar,
          characterId: selfState.characterId,
          kills: selfState.kills,
          deaths: selfState.deaths,
          damageDealt: Math.round(selfState.damageDealt),
        },
      ];
      remotes.forEach((r) => {
        list.push({
          uid: r.uid,
          displayName: r.displayName,
          avatar: r.avatar,
          characterId: r.characterId,
          kills: r.kills,
          deaths: r.deaths,
          damageDealt: Math.round(r.damageDealt),
          isBot: r.isBot,
        });
      });
      return list.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    };

    const checkVictory = (winnerCandidate?: FighterRuntime) => {
      if (matchEnded) return;
      const top =
        winnerCandidate ??
        [selfState, ...Array.from(remotes.values())].find(
          (f) => f.kills >= DUSTDOWN_TARGET_KILLS
        );
      if (!top || top.kills < DUSTDOWN_TARGET_KILLS) return;
      matchEnded = true;
      const summary: DustdownMatchSummary = {
        winnerUid: top.uid,
        winnerName: top.displayName,
        standings: buildStandings(),
        endedAt: Date.now(),
      };
      netRef.current?.sendBroadcast('match:end', summary as unknown as Record<string, unknown>);
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      onMatchEndRef.current(summary);
    };

    const applyDamageToFighter = (
      victim: FighterRuntime,
      attackerUid: string,
      attackerName: string,
      weaponName: string,
      damage: number,
      isHeadshot: boolean
    ) => {
      if (!victim.alive || matchEnded) return;
      victim.hp = Math.max(0, victim.hp - damage);
      if (victim.uid === selfState.uid) {
        damageFlashTimer = 0.28;
        shakeIntensity = Math.min(0.45, shakeIntensity + 0.16);
      }
      if (victim.hp <= 0) {
        victim.alive = false;
        victim.deathFall = 0.01;
        victim.deaths += 1;
        victim.respawnTimer = 3.2;
        spawnImpactPuff(victim.x, 0.2, victim.z, false);
        const attacker =
          attackerUid === selfState.uid ? selfState : remotes.get(attackerUid);
        if (attacker) {
          attacker.kills += 1;
          attacker.damageDealt += damage;
        }
        const entry: DustdownKillFeedEntry = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          killerName: attackerName,
          victimName: victim.displayName,
          weaponName,
          isHeadshot,
          ts: Date.now(),
        };
        pushKillFeed(entry);
        if (attackerUid === selfState.uid) {
          dustdownAudio.playKill();
          netRef.current?.sendBroadcast(
            'match:kill',
            entry as unknown as Record<string, unknown>
          );
        }
        if (attacker) checkVictory(attacker);
      }
    };

    const startReload = () => {
      if (reloading || ammo >= selfSpec.magSize || !selfState.alive) return;
      reloading = true;
      reloadTimer = selfSpec.reloadMs / 1000;
      dustdownAudio.playReload();
    };

    const fireWeapon = () => {
      if (!selfState.alive || reloading || selfState.fireCooldown > 0 || matchEnded) return;
      if (ammo <= 0) {
        startReload();
        return;
      }

      ammo -= 1;
      selfState.fireCooldown = selfSpec.fireRateMs / 1000;
      selfState.recoil = 1;
      recoilBloom = Math.min(1.4, recoilBloom + (selfSpec.weaponKind === 'shotgun' ? 0.8 : 0.36));

      // Authentic upward + subtle horizontal camera recoil kick
      const kickPitch =
        selfSpec.weaponKind === 'shotgun'
          ? 0.062
          : selfSpec.weaponKind === 'rifle'
          ? 0.048
          : selfSpec.weaponKind === 'dual'
          ? 0.02
          : 0.032;
      selfState.pitch = THREE.MathUtils.clamp(
        selfState.pitch + kickPitch * (isAds ? 0.68 : 1),
        -0.45,
        0.58
      );
      selfState.yaw += (Math.random() - 0.5) * 0.012;
      shakeIntensity = Math.min(
        0.4,
        shakeIntensity + (selfSpec.weaponKind === 'shotgun' ? 0.2 : 0.09)
      );

      dustdownAudio.playShot(selfSpec.weaponKind, 0.3);

      // Compute camera ray center crosshair direction
      camera.getWorldPosition(_rayOrigin);
      camera.getWorldDirection(_rayDir);

      // Muzzle world position + flash light + flash mesh + brass shell casing + gunpowder smoke
      selfRig.muzzlePoint.getWorldPosition(_vC);
      muzzleFlash.position.copy(_vC);
      muzzleFlash.intensity = selfSpec.weaponKind === 'shotgun' ? 16 : 12;
      flashMesh.position.copy(_vC);
      flashMesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      flashMesh.scale.setScalar(selfSpec.weaponKind === 'shotgun' ? 1.5 : 1.0);
      flashMesh.visible = true;
      muzzleLightTimer = 0.055;

      spawnSmokePlume(_vC.x, _vC.y, _vC.z, selfSpec.weaponKind === 'shotgun' ? 5 : 2);
      if (selfSpec.weaponKind !== 'shotgun') {
        spawnShellCasing(_vC.x, _vC.y - 0.06, _vC.z, selfState.yaw);
      }

      const spreadMult = (isAds ? 0.38 : 1) + (selfState.walking ? 0.32 : 0) + recoilBloom * 0.4;

      for (let p = 0; p < selfSpec.pellets; p += 1) {
        const dir = _rayDir.clone();
        const spread = selfSpec.spreadRad * spreadMult;
        dir.x += (Math.random() - 0.5) * spread;
        dir.y += (Math.random() - 0.5) * spread;
        dir.z += (Math.random() - 0.5) * spread;
        dir.normalize();

        let closestDist = selfSpec.range;
        let hitFighter: FighterRuntime | null = null;
        let isHeadshot = false;
        let wallHit: { nx: number; ny: number; nz: number } | null = null;

        // Check walls & wooden cover first
        for (const c of colliders) {
          const hit = rayHitsAABB(_rayOrigin, dir, closestDist, c);
          if (hit !== null && hit.dist < closestDist) {
            closestDist = hit.dist;
            wallHit = { nx: hit.nx, ny: hit.ny, nz: hit.nz };
          }
        }

        // Check fighters along camera ray
        remotes.forEach((f) => {
          if (!f.alive) return;
          const bodyBox: DustdownCollider = {
            id: f.uid,
            minX: f.x - 0.52,
            maxX: f.x + 0.52,
            minY: f.y,
            maxY: f.y + 2.38,
            minZ: f.z - 0.52,
            maxZ: f.z + 0.52,
            kind: 'cover',
          };
          const hit = rayHitsAABB(_rayOrigin, dir, closestDist, bodyBox);
          if (hit !== null && hit.dist < closestDist) {
            closestDist = hit.dist;
            hitFighter = f;
            wallHit = null;
            const hitY = _rayOrigin.y + dir.y * hit.dist;
            isHeadshot = hitY >= f.y + 1.82;
          }
        });

        const tx = _rayOrigin.x + dir.x * closestDist;
        const ty = _rayOrigin.y + dir.y * closestDist;
        const tz = _rayOrigin.z + dir.z * closestDist;

        spawnTracer(_vC.x, _vC.y, _vC.z, tx, ty, tz);
        spawnImpactPuff(tx, ty, tz, Boolean(hitFighter));

        if (wallHit && !hitFighter) {
          spawnBulletDecal(tx, ty, tz, wallHit.nx, wallHit.ny, wallHit.nz);
          if (p === 0) dustdownAudio.playWoodImpact();
        }

        netRef.current?.sendBroadcast('weapon:fire', {
          id: `${Date.now()}_${p}`,
          shooterUid: selfState.uid,
          characterId: selfState.characterId,
          ox: _vC.x,
          oy: _vC.y,
          oz: _vC.z,
          tx,
          ty,
          tz,
          ts: Date.now(),
        });

        if (hitFighter) {
          const victim = hitFighter as FighterRuntime;
          const dmg = Math.round(selfSpec.damage * (isHeadshot ? 1.9 : 1));
          hitMarkerTimer = 0.22;
          headshotFlash = isHeadshot;
          dustdownAudio.playHit(isHeadshot);
          selfState.damageDealt += dmg;

          if (victim.isBot) {
            applyDamageToFighter(
              victim,
              selfState.uid,
              selfState.displayName,
              selfSpec.weaponName,
              dmg,
              isHeadshot
            );
          } else {
            netRef.current?.sendBroadcast('player:hit', {
              id: `${Date.now()}_${p}`,
              attackerUid: selfState.uid,
              victimUid: victim.uid,
              damage: dmg,
              isHeadshot,
              ts: Date.now(),
            });
            victim.hp = Math.max(0, victim.hp - dmg);
          }
        }
      }

      if (ammo <= 0) startReload();
    };

    const handleNetEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type: string; payload: unknown }>).detail;
      if (!detail) return;
      if (detail.type === 'player:state') {
        const pkt = detail.payload as DustdownPlayerStatePacket;
        if (!remotes.has(pkt.uid)) {
          addRemoteFighter(
            pkt.uid,
            pkt.displayName,
            pkt.username,
            pkt.avatar,
            pkt.characterId,
            false,
            remotes.size + 1
          );
          syncTagList();
        }
        const f = remotes.get(pkt.uid);
        if (f) {
          f.targetX = pkt.x;
          f.targetZ = pkt.z;
          f.y = pkt.y;
          f.targetYaw = pkt.yaw;
          f.pitch = pkt.pitch;
          f.hp = pkt.hp;
          f.kills = pkt.kills;
          f.deaths = pkt.deaths;
          f.damageDealt = pkt.damageDealt;
          if (f.alive && !pkt.alive) f.deathFall = 0.01;
          if (!f.alive && pkt.alive) f.deathFall = 0;
          f.alive = pkt.alive;
          f.walking = pkt.walking;
        }
      } else if (detail.type === 'weapon:fire') {
        const pkt = detail.payload as DustdownWeaponFirePacket;
        spawnTracer(pkt.ox, pkt.oy, pkt.oz, pkt.tx, pkt.ty, pkt.tz);
        spawnSmokePlume(pkt.ox, pkt.oy, pkt.oz, 2);
        spawnImpactPuff(pkt.tx, pkt.ty, pkt.tz, false);
        const f = remotes.get(pkt.shooterUid);
        if (f) {
          f.recoil = 0.9;
          const dist = Math.hypot(f.x - selfState.x, f.z - selfState.z);
          if (dist < 48) {
            dustdownAudio.playShot(
              getDustdownCharacter(pkt.characterId).weaponKind,
              Math.max(0.05, 0.22 * (1 - dist / 52))
            );
          }
        }
      } else if (detail.type === 'player:hit') {
        const pkt = detail.payload as DustdownPlayerHitPacket;
        if (pkt.victimUid === selfState.uid) {
          const attacker = remotes.get(pkt.attackerUid);
          applyDamageToFighter(
            selfState,
            pkt.attackerUid,
            attacker?.displayName ?? 'Outlaw',
            getDustdownCharacter(attacker?.characterId).weaponName,
            pkt.damage,
            pkt.isHeadshot
          );
        }
      } else if (detail.type === 'match:kill') {
        pushKillFeed(detail.payload as DustdownKillFeedEntry);
      } else if (detail.type === 'match:end') {
        if (!matchEnded) {
          matchEnded = true;
          if (document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }
          onMatchEndRef.current(detail.payload as DustdownMatchSummary);
        }
      }
    };
    window.addEventListener('dustdown-net-event', handleNetEvent);

    const keys = new Set<string>();
    let mouseDown = false;
    let dragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    const toggleAds = (next: boolean) => {
      if (isAds !== next) {
        isAds = next;
        dustdownAudio.playAdsClick();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowScoreboard(true);
        setScoreboard(buildStandings());
        return;
      }
      if (e.code === 'KeyR') startReload();
      if (e.code === 'KeyC') toggleAds(true);
      if (e.code === 'Space' && selfState.y <= 0.01 && selfState.alive) {
        selfState.vy = 7.6;
        dustdownAudio.playFootstep();
      }
      if (e.code === 'KeyF') fireWeapon();
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') setShowScoreboard(false);
      if (e.code === 'KeyC') toggleAds(false);
      keys.delete(e.code);
    };

    const onPointerLockChange = () => {
      setHud((h) => ({
        ...h,
        pointerLocked: document.pointerLockElement === renderer.domElement,
      }));
    };

    const onMouseMove = (e: MouseEvent) => {
      const sens = isAds ? 0.0016 : 0.0028;
      if (document.pointerLockElement === renderer.domElement) {
        selfState.yaw -= e.movementX * sens;
        selfState.pitch = THREE.MathUtils.clamp(
          selfState.pitch - e.movementY * (sens * 0.8),
          -0.45,
          0.58
        );
      } else if (dragging) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        selfState.yaw -= dx * (sens * 1.6);
        selfState.pitch = THREE.MathUtils.clamp(
          selfState.pitch - dy * (sens * 1.25),
          -0.45,
          0.58
        );
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== renderer.domElement) return;
      if (e.button === 2) {
        toggleAds(true);
        return;
      }
      if (e.button !== 0) return;
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
        dragging = true;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
      }
      mouseDown = true;
      fireWeapon();
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) toggleAds(false);
      mouseDown = false;
      dragging = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      if (e.target === renderer.domElement) e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    let disposed = false;
    let frameId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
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

    const respawnFighter = (f: FighterRuntime) => {
      const sp =
        DUSTDOWN_SPAWN_POINTS[Math.floor(Math.random() * DUSTDOWN_SPAWN_POINTS.length)];
      f.x = sp.x;
      f.y = 0;
      f.z = sp.z;
      f.vy = 0;
      f.yaw = sp.yaw;
      f.hp = f.maxHp;
      f.alive = true;
      f.deathFall = 0;
      f.rig.bodyGroup.rotation.x = 0;
      f.rig.bodyGroup.position.y = 0;
      f.targetX = sp.x;
      f.targetZ = sp.z;
      if (f.uid === selfState.uid) {
        ammo = selfSpec.magSize;
        reloading = false;
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      // Keyboard turn fallback
      if (keys.has('KeyQ') || keys.has('ArrowLeft')) selfState.yaw += 2.1 * dt;
      if (keys.has('KeyE') || keys.has('ArrowRight')) selfState.yaw -= 2.1 * dt;

      if (selfState.fireCooldown > 0) selfState.fireCooldown -= dt;
      if (hitMarkerTimer > 0) hitMarkerTimer -= dt;
      if (damageFlashTimer > 0) damageFlashTimer -= dt;
      shakeIntensity = Math.max(0, shakeIntensity - dt * 1.4);
      recoilBloom = Math.max(0, recoilBloom - dt * 2.2);

      if (muzzleLightTimer > 0) {
        muzzleLightTimer -= dt;
        if (muzzleLightTimer <= 0) {
          muzzleFlash.intensity = 0;
          flashMesh.visible = false;
        }
      }

      if (reloading) {
        reloadTimer -= dt;
        if (reloadTimer <= 0) {
          reloading = false;
          ammo = selfSpec.magSize;
        }
      }

      let headBob = 0;
      if (selfState.alive) {
        let moveF = 0;
        let moveR = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveF += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveF -= 1;
        if (keys.has('KeyD')) moveR += 1;
        if (keys.has('KeyA')) moveR -= 1;

        const len = Math.hypot(moveF, moveR);
        selfState.walking = len > 0.01;
        if (selfState.walking) {
          moveF /= len;
          moveR /= len;
          const sprinting = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !isAds;
          const speed = selfSpec.moveSpeed * (isAds ? 0.62 : sprinting ? 1.32 : 1);
          const fwdX = -Math.sin(selfState.yaw);
          const fwdZ = -Math.cos(selfState.yaw);
          const rightX = Math.cos(selfState.yaw);
          const rightZ = -Math.sin(selfState.yaw);
          const res = resolveHorizontalCollision(
            selfState.x + (fwdX * moveF + rightX * moveR) * speed * dt,
            selfState.z + (fwdZ * moveF + rightZ * moveR) * speed * dt,
            0.62,
            colliders
          );
          selfState.x = res.x;
          selfState.z = res.z;
          headBob = Math.sin(elapsed * (sprinting ? 13 : 9.5)) * 0.045;

          // Dirt boot footsteps + dust puffs
          footstepTimer -= dt;
          if (selfState.y <= 0.02 && footstepTimer <= 0) {
            footstepTimer = sprinting ? 0.28 : 0.39;
            dustdownAudio.playFootstep();
            const dp = new THREE.Mesh(puffGeo, dustMat.clone());
            dp.position.set(selfState.x, 0.08, selfState.z);
            dp.scale.setScalar(0.5);
            scene.add(dp);
            puffs.push({
              mesh: dp,
              vx: (Math.random() - 0.5) * 0.7,
              vy: 0.45 + Math.random() * 0.4,
              vz: (Math.random() - 0.5) * 0.7,
              life: 0.4,
              maxLife: 0.4,
              isSmoke: true,
            });
          }
        }

        selfState.vy -= 19.5 * dt;
        selfState.y = Math.max(0, selfState.y + selfState.vy * dt);
        if (selfState.y === 0) selfState.vy = 0;

        if (mouseDown && selfSpec.weaponKind === 'dual') {
          fireWeapon();
        }
      } else {
        selfState.deathFall = Math.min(1, selfState.deathFall + dt * 3.8);
        selfState.respawnTimer -= dt;
        if (selfState.respawnTimer <= 0) respawnFighter(selfState);
      }

      selfState.recoil = Math.max(0, selfState.recoil - dt * 5.2);
      selfRig.group.visible = true;
      selfRig.group.position.set(selfState.x, selfState.y, selfState.z);
      selfRig.group.rotation.y = selfState.yaw + Math.PI;
      if (selfState.alive) {
        selfRig.bodyGroup.rotation.x = 0;
        selfRig.updateAnimation(elapsed, selfState.walking, selfState.recoil, selfState.pitch);
      } else {
        selfRig.bodyGroup.rotation.x = -selfState.deathFall * (Math.PI * 0.48);
        selfRig.bodyGroup.position.y = -selfState.deathFall * 0.42;
      }

      // Smooth ADS FOV zoom & shoulder camera
      const targetFov = isAds ? 41 : 62;
      currentFov = THREE.MathUtils.damp(currentFov, targetFov, 11, dt);
      if (Math.abs(camera.fov - currentFov) > 0.05) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }
      targetCamRight = isAds ? 0.92 : 1.15;
      currentCamRight = THREE.MathUtils.damp(currentCamRight, targetCamRight, 11, dt);

      const fwdX = -Math.sin(selfState.yaw);
      const fwdZ = -Math.cos(selfState.yaw);
      const rightX = Math.cos(selfState.yaw);
      const rightZ = -Math.sin(selfState.yaw);
      const camBack = isAds ? 3.25 : 5.3;
      const shakeX = (Math.random() - 0.5) * shakeIntensity * 0.25;
      const shakeY = (Math.random() - 0.5) * shakeIntensity * 0.22;

      const desiredCamX = selfState.x - fwdX * camBack + rightX * currentCamRight + shakeX;
      const desiredCamZ = selfState.z - fwdZ * camBack + rightZ * currentCamRight;
      const desiredCamY = selfState.y + (isAds ? 2.28 : 2.55) - selfState.pitch * 1.4 + headBob + shakeY;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 15, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, Math.max(0.85, desiredCamY), 15, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 15, dt);

      _vA.set(
        selfState.x + fwdX * 18 + rightX * 0.35,
        selfState.y + 1.85 + Math.sin(selfState.pitch) * 18,
        selfState.z + fwdZ * 18 + rightZ * 0.35
      );
      camera.lookAt(_vA);

      // Update remote fighters & tactical AI bots (with realistic death fall)
      remotes.forEach((f) => {
        if (!f.alive) {
          f.deathFall = Math.min(1, f.deathFall + dt * 3.6);
          f.rig.group.visible = true;
          f.rig.group.position.set(f.x, f.y, f.z);
          f.rig.bodyGroup.rotation.x = -f.deathFall * (Math.PI * 0.48);
          f.rig.bodyGroup.position.y = -f.deathFall * 0.42;
          if (f.isBot) {
            f.respawnTimer -= dt;
            if (f.respawnTimer <= 0) respawnFighter(f);
          }
          return;
        }
        f.rig.group.visible = true;
        f.rig.bodyGroup.rotation.x = 0;
        f.recoil = Math.max(0, f.recoil - dt * 5.0);

        if (f.isBot) {
          const dx = selfState.x - f.x;
          const dz = selfState.z - f.z;
          const dist = Math.hypot(dx, dz) || 1;
          f.yaw = Math.atan2(-dx, -dz);
          f.botThinkTimer -= dt;
          if (f.botThinkTimer <= 0) {
            f.botThinkTimer = 1.2 + Math.random() * 1.4;
            f.botStrafeDir = Math.random() > 0.5 ? 1 : -1;
          }
          const botSpec = getDustdownCharacter(f.characterId);
          let moveX = 0;
          let moveZ = 0;
          if (dist > 15) {
            moveX = (dx / dist) * 0.72;
            moveZ = (dz / dist) * 0.72;
          } else if (dist < 7) {
            moveX = (-dx / dist) * 0.5;
            moveZ = (-dz / dist) * 0.5;
          }
          moveX += (-dz / dist) * f.botStrafeDir * 0.68;
          moveZ += (dx / dist) * f.botStrafeDir * 0.68;
          const res = resolveHorizontalCollision(
            f.x + moveX * botSpec.moveSpeed * 0.56 * dt,
            f.z + moveZ * botSpec.moveSpeed * 0.56 * dt,
            0.62,
            colliders
          );
          f.x = res.x;
          f.z = res.z;
          f.walking = true;

          f.fireCooldown -= dt;
          if (selfState.alive && dist < 36 && f.fireCooldown <= 0) {
            f.fireCooldown = 1.15 + Math.random() * 1.1;
            _rayOrigin.set(f.x, f.y + 1.55, f.z);
            _rayDir
              .set(selfState.x - f.x, selfState.y + 1.3 - (f.y + 1.55), selfState.z - f.z)
              .normalize();
            let blocked = false;
            for (const c of colliders) {
              if (rayHitsAABB(_rayOrigin, _rayDir, dist, c) !== null) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              f.recoil = 0.85;
              const hit = Math.random() < 0.34;
              const tx = selfState.x + (hit ? 0 : (Math.random() - 0.5) * 2.4);
              const ty = selfState.y + 1.35 + (hit ? 0 : (Math.random() - 0.5) * 1.2);
              const tz = selfState.z + (hit ? 0 : (Math.random() - 0.5) * 2.4);
              spawnTracer(f.x, f.y + 1.48, f.z, tx, ty, tz);
              spawnSmokePlume(f.x, f.y + 1.48, f.z, 2);
              spawnImpactPuff(tx, ty, tz, hit);
              dustdownAudio.playShot(botSpec.weaponKind, 0.16);
              if (hit) {
                applyDamageToFighter(
                  selfState,
                  f.uid,
                  f.displayName,
                  botSpec.weaponName,
                  Math.max(8, Math.round(botSpec.damage * 0.45)),
                  false
                );
              }
            }
          }
        } else {
          f.x = THREE.MathUtils.damp(f.x, f.targetX, 12, dt);
          f.z = THREE.MathUtils.damp(f.z, f.targetZ, 12, dt);
          f.yaw = THREE.MathUtils.damp(f.yaw, f.targetYaw, 12, dt);
        }

        f.rig.group.position.set(f.x, f.y, f.z);
        f.rig.group.rotation.y = f.yaw + Math.PI;
        f.rig.updateAnimation(elapsed + f.x * 0.1, f.walking, f.recoil, f.pitch);
      });

      // Ambient living frontier atmosphere: clouds, dust haze, tumbleweeds
      sky.clouds.forEach((c, idx) => {
        c.position.x += dt * (0.25 + (idx % 3) * 0.08);
        if (c.position.x > 110) c.position.x = -110;
      });
      dustHaze.position.x = Math.sin(elapsed * 0.12) * 3.0;
      tumbleweeds.forEach((tw, idx) => {
        tw.position.x += dt * (1.3 + idx * 0.35);
        tw.rotation.z -= dt * (2.6 + idx * 0.4);
        tw.position.y = 0.44 + Math.abs(Math.sin(elapsed * 3.2 + idx)) * 0.14;
        if (tw.position.x > 20) tw.position.x = -20;
      });

      // Update tracers
      for (let i = tracers.length - 1; i >= 0; i -= 1) {
        const t = tracers[i];
        t.life -= dt;
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life / t.maxLife);
        if (t.life <= 0) {
          scene.remove(t.mesh);
          (t.mesh.material as THREE.Material).dispose();
          tracers.splice(i, 1);
        }
      }

      // Update dust/smoke/sparks
      for (let i = puffs.length - 1; i >= 0; i -= 1) {
        const p = puffs[i];
        p.life -= dt;
        if (p.isSmoke) {
          p.vx *= 0.96;
          p.vz *= 0.96;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.setScalar(0.6 + (1 - p.life / p.maxLife) * 2.1);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (p.life / p.maxLife) * 0.38);
        } else {
          p.vy -= 10.5 * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.setScalar(0.45 + (1 - p.life / p.maxLife) * 0.9);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (p.life / p.maxLife) * 0.85);
        }
        if (p.life <= 0) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          puffs.splice(i, 1);
        }
      }

      // Update bouncing brass shell casings
      for (let i = shells.length - 1; i >= 0; i -= 1) {
        const s = shells[i];
        s.life -= dt;
        s.vy -= 14.5 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.rotation.x += s.rx * dt;
        s.mesh.rotation.z += s.rz * dt;
        if (s.mesh.position.y < 0.02) {
          s.mesh.position.y = 0.02;
          s.vy = -s.vy * 0.38;
          s.vx *= 0.65;
          s.vz *= 0.65;
          s.rx *= 0.5;
          s.rz *= 0.5;
        }
        if (s.life <= 0) {
          scene.remove(s.mesh);
          shells.splice(i, 1);
        }
      }

      renderer.render(scene, camera);

      // Update projected overhead Voskchat avatar/name/HP tags
      const w = container.clientWidth;
      const h = container.clientHeight;
      remotes.forEach((f) => {
        const el = tagElsRef.current.get(f.uid);
        if (!el) return;
        if (!f.alive) {
          el.style.opacity = '0';
          return;
        }
        _vB.set(f.x, f.y + 2.72, f.z);
        _vB.project(camera);
        if (_vB.z >= 1 || _vB.z <= -1 || Math.abs(_vB.x) > 1.15 || Math.abs(_vB.y) > 1.15) {
          el.style.opacity = '0';
          return;
        }
        const sx = (_vB.x * 0.5 + 0.5) * w;
        const sy = (-_vB.y * 0.5 + 0.5) * h;
        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        const fill = hpFillElsRef.current.get(f.uid);
        if (fill) {
          fill.style.width = `${Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100))}%`;
        }
      });

      // Broadcast state at ~20Hz
      netSendTimer -= dt;
      if (netSendTimer <= 0) {
        netSendTimer = 0.05;
        netRef.current?.sendBroadcast('player:state', {
          uid: selfState.uid,
          displayName: selfState.displayName,
          username: selfState.username,
          avatar: selfState.avatar,
          characterId: selfState.characterId,
          x: selfState.x,
          y: selfState.y,
          z: selfState.z,
          yaw: selfState.yaw,
          pitch: selfState.pitch,
          hp: selfState.hp,
          kills: selfState.kills,
          deaths: selfState.deaths,
          damageDealt: selfState.damageDealt,
          alive: selfState.alive,
          walking: selfState.walking,
          ts: Date.now(),
        });
      }

      hudSyncTimer -= dt;
      if (hudSyncTimer <= 0) {
        hudSyncTimer = 0.06;
        let topKills = selfState.kills;
        remotes.forEach((r) => {
          if (r.kills > topKills) topKills = r.kills;
        });
        setHud((prev) => ({
          ...prev,
          hp: Math.round(selfState.hp),
          maxHp: selfState.maxHp,
          ammo,
          maxAmmo: selfSpec.magSize,
          reloading,
          kills: selfState.kills,
          deaths: selfState.deaths,
          alive: selfState.alive,
          respawnSec: Math.max(0, Math.ceil(selfState.respawnTimer)),
          ads: isAds,
          bloom: recoilBloom + (selfState.walking ? 0.45 : 0),
          hitMarker: hitMarkerTimer,
          headshotFlash,
          damageFlash: damageFlashTimer,
          topKills,
        }));
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('dustdown-net-event', handleNetEvent);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      ro.disconnect();
      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }
      sky.dispose();
      envTex.dispose();
      tracerGeo.dispose();
      tracerMat.dispose();
      puffGeo.dispose();
      dustMat.dispose();
      smokeMat.dispose();
      sparkMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      decalGeo.dispose();
      decalMat.dispose();
      flashGeo.dispose();
      flashMat.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [botsEnabled, lobbyMembers, netRef, selfMember]);

  const selfSpec = getDustdownCharacter(selfMember.characterId);
  const gapPx = Math.round((hud.ads ? 3 : 8) + hud.bloom * 12);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#2b5d74] select-none">
      {/* Isolated WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-crosshair" />

      {/* Low-HP / Hit Damage Edge Vignette */}
      {(hud.damageFlash > 0 || hud.hp < hud.maxHp * 0.3) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: `inset 0 0 130px rgba(200,28,28,${Math.max(
              hud.hp < hud.maxHp * 0.3 ? 0.35 : 0,
              Math.min(0.68, hud.damageFlash * 2.3)
            )})`,
          }}
        />
      )}

      {/* Projected Overhead Voskchat Avatar + Name + Health Bar Tags */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {overheadTags.map((t) => (
          <div
            key={t.uid}
            ref={(el) => {
              if (el) tagElsRef.current.set(t.uid, el);
              else tagElsRef.current.delete(t.uid);
            }}
            style={{ opacity: 0, willChange: 'transform' }}
            className="absolute top-0 left-0 flex flex-col items-center gap-0.5"
          >
            <div className="flex items-center gap-1.5 rounded-xl border border-[#1c140e] bg-[#1e150e]/88 px-2 py-0.5 shadow-md">
              <div className="h-5 w-5 shrink-0 overflow-hidden rounded-full border border-[#e5c17d] bg-[#3b291c]">
                {t.avatar ? (
                  <img
                    src={t.avatar}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[9px] font-black text-[#f5c76e]">
                    {t.isBot ? 'B' : t.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="max-w-[90px] truncate font-display text-[10px] font-black text-[#fff6e5]">
                {t.displayName}
              </span>
              {t.isBot && (
                <span className="rounded bg-[#b8422a] px-1 text-[8px] font-black text-white">
                  BOT
                </span>
              )}
            </div>
            <div className="h-1.5 w-16 overflow-hidden rounded-full border border-[#1c140e] bg-[#1a120d]">
              <div
                ref={(el) => {
                  if (el) hpFillElsRef.current.set(t.uid, el);
                  else hpFillElsRef.current.delete(t.uid);
                }}
                className="h-full bg-[#e0523a] transition-all duration-75"
                style={{ width: '100%' }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Dynamic Realistic Bloom Crosshair & Hit Marker */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="h-1 w-1 rounded-full bg-[#ffe066] shadow-[0_0_2px_#000]" />
          <div
            className="absolute h-2.5 w-0.5 bg-white shadow-[0_0_2px_#000] transition-transform duration-75"
            style={{ transform: `translateY(-${gapPx}px)` }}
          />
          <div
            className="absolute h-2.5 w-0.5 bg-white shadow-[0_0_2px_#000] transition-transform duration-75"
            style={{ transform: `translateY(${gapPx}px)` }}
          />
          <div
            className="absolute h-0.5 w-2.5 bg-white shadow-[0_0_2px_#000] transition-transform duration-75"
            style={{ transform: `translateX(-${gapPx}px)` }}
          />
          <div
            className="absolute h-0.5 w-2.5 bg-white shadow-[0_0_2px_#000] transition-transform duration-75"
            style={{ transform: `translateX(${gapPx}px)` }}
          />
          {hud.hitMarker > 0 && (
            <Crosshair
              className={`absolute h-7 w-7 stroke-[2.5] ${
                hud.headshotFlash ? 'text-[#f43f5e]' : 'text-[#fde047]'
              }`}
            />
          )}
        </div>
      </div>

      {/* Top HUD Bar */}
      <div className="relative z-20 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border-2 border-[#1c140e] bg-[#241912]/90 px-3 py-1.5 text-xs font-black text-[#fff4dc] shadow-[2px_2px_0_#1c140e]">
            <Trophy className="h-3.5 w-3.5 text-[#f5c76e]" />
            <span className="font-mono tabular-nums">
              {hud.kills}/{DUSTDOWN_TARGET_KILLS}
            </span>
            <span className="text-[#8a6f52]">·</span>
            <span className="font-mono text-[10px] text-[#d8c4a4]">{roomCode}</span>
          </div>
          {!hud.pointerLocked && hud.alive && (
            <span className="rounded-xl border border-[#1c140e] bg-[#241912]/85 px-2.5 py-1 text-[10px] font-bold text-[#f5c76e]">
              Click to lock aim · Right Click / C to ADS · Shift sprint · R reload
            </span>
          )}
        </div>

        {/* Right: Kill Feed + Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle sound"
              className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#1c140e] bg-[#241912]/90 text-[#fff4dc]"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border-2 border-[#1c140e] bg-[#b8422a] px-3 font-display text-xs font-black text-white hover:bg-[#d15238]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lobby</span>
            </button>
          </div>
          <div className="flex flex-col items-end gap-1">
            {killFeed.map((kf) => (
              <div
                key={kf.id}
                className="rounded-lg border border-[#1c140e] bg-[#1a120d]/85 px-2.5 py-1 text-[10px] font-bold text-[#fff4dc]"
              >
                <span className="text-[#f5c76e]">{kf.killerName}</span>{' '}
                <span className="text-[#a89074]">[{kf.weaponName}]</span>{' '}
                {kf.isHeadshot && <span className="text-[#f43f5e]">HEADSHOT </span>}
                <span>{kf.victimName}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Compact Health & Ammo Strip */}
      <div className="pointer-events-none absolute right-4 bottom-4 left-4 z-20 flex items-end justify-between gap-3">
        <div className="flex items-center gap-3 rounded-2xl border-2 border-[#1c140e] bg-[#241912]/92 px-3.5 py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
          <div className="h-9 w-9 overflow-hidden rounded-full border-2 border-[#f5c76e] bg-[#3b291c]">
            {selfMember.avatar ? (
              <img
                src={selfMember.avatar}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-display text-xs font-black text-[#f5c76e]">
                {selfMember.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="w-36 sm:w-44">
            <div className="flex items-center justify-between text-[11px] font-black text-[#fff4dc]">
              <span>{selfSpec.name}</span>
              <span className="font-mono tabular-nums">{hud.hp} HP</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full border border-[#1c140e] bg-[#140d09]">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.hp < hud.maxHp * 0.3 ? 'bg-[#f43f5e]' : 'bg-[#48E58B]'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border-2 border-[#1c140e] bg-[#241912]/92 px-4 py-2.5 text-[#fff4dc] shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#d8c4a4]">
              {selfSpec.weaponName} {hud.ads ? '· ADS' : ''}
            </p>
            <p className="font-mono text-xl font-black leading-none tabular-nums text-[#f5c76e]">
              {hud.reloading ? (
                <span className="inline-flex items-center gap-1 text-sm text-[#e6d5b8]">
                  <RotateCcw className="h-3.5 w-3.5 animate-spin" /> Reload
                </span>
              ) : (
                `${hud.ammo} / ${hud.maxAmmo}`
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Respawn Overlay */}
      {!hud.alive && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/45">
          <div className="rounded-2xl border-2 border-[#f5c76e] bg-[#241912]/95 px-6 py-4 text-center text-[#fff4dc]">
            <p className="font-display text-2xl font-black uppercase text-[#f43f5e]">
              Gunned Down
            </p>
            <p className="mt-1 font-mono text-sm font-bold">
              Respawning in {hud.respawnSec}s...
            </p>
          </div>
        </div>
      )}

      {/* Tab Scoreboard */}
      {showScoreboard && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#f5c76e] bg-[#241912]/95 p-4 text-[#fff4dc]">
            <h3 className="font-display text-base font-black uppercase text-[#f5c76e]">
              Saloon Scoreboard · First to {DUSTDOWN_TARGET_KILLS}
            </h3>
            <div className="mt-3 divide-y divide-white/10 text-xs">
              {scoreboard.map((s, idx) => (
                <div key={s.uid} className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#a89074]">#{idx + 1}</span>
                    <span className="font-bold">{s.displayName}</span>
                    {s.isBot && (
                      <span className="rounded bg-[#b8422a] px-1 text-[9px] font-black">BOT</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#48E58B]">{s.kills}K</span>
                    <span className="text-[#f43f5e]">{s.deaths}D</span>
                    <span className="text-[#d8c4a4]">{s.damageDealt} DMG</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
