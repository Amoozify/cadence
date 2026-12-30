import * as THREE from 'three';
import {
  WORLD_AURAS,
  WORLD_PETS,
  WorldAuraId,
  WorldPetId,
  WorldWeather,
} from './serverWorldRoom';

export function createPetMesh(petId: WorldPetId): THREE.Group | null {
  if (petId === 'none') return null;
  const spec = WORLD_PETS.find((p) => p.id === petId);
  if (!spec) return null;

  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyHex, roughness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accentHex, roughness: 0.45 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x11131c });

  // Body + Head
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
  body.scale.set(1, 0.88, 1.15);
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), bodyMat);
  head.position.set(0, 0.44, 0.14);
  head.castShadow = true;
  g.add(head);

  // Cute eyes
  ([-0.075, 0.075] as const).forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.47, 0.31);
    g.add(eye);
  });

  if (petId === 'kitty' || petId === 'shiba') {
    ([-0.12, 0.12] as const).forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 4), accentMat);
      ear.position.set(ex, 0.62, 0.13);
      ear.rotation.z = ex < 0 ? 0.2 : -0.2;
      g.add(ear);
    });
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 4, 6), accentMat);
    tail.position.set(0, 0.34, -0.28);
    tail.rotation.x = 0.65;
    g.add(tail);
  } else if (petId === 'bunny') {
    ([-0.08, 0.08] as const).forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 8), bodyMat);
      ear.position.set(ex, 0.72, 0.11);
      g.add(ear);
    });
    const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), accentMat);
    fluff.position.set(0, 0.24, -0.27);
    g.add(fluff);
  } else if (petId === 'dragon') {
    ([-0.24, 0.24] as const).forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.16), accentMat);
      wing.position.set(wx, 0.36, -0.02);
      wing.rotation.z = wx < 0 ? 0.45 : -0.45;
      g.add(wing);
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3 });
    ([-0.08, 0.08] as const).forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6), hornMat);
      horn.position.set(hx, 0.64, 0.1);
      g.add(horn);
    });
  } else if (petId === 'owl') {
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), accentMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.42, 0.35);
    g.add(beak);
    ([-0.22, 0.22] as const).forEach((wx) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), accentMat);
      wing.scale.set(0.35, 1.0, 0.9);
      wing.position.set(wx, 0.28, 0);
      g.add(wing);
    });
  }

  return g;
}

export function createAuraGroup(auraId: WorldAuraId): THREE.Group | null {
  if (auraId === 'none') return null;
  const spec = WORLD_AURAS.find((a) => a.id === auraId);
  if (!spec) return null;

  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: spec.color,
    transparent: true,
    opacity: 0.92,
  });

  const count = 8;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const m =
      auraId === 'stars'
        ? new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat)
        : auraId === 'hearts'
        ? new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), mat)
        : auraId === 'fire'
        ? new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 5), mat)
        : new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 6, 12), mat);
    m.position.set(Math.cos(ang) * 0.78, 0.55 + (i % 3) * 0.32, Math.sin(ang) * 0.78);
    g.add(m);
  }
  return g;
}

export interface WeatherController {
  setWeather: (w: WorldWeather) => void;
  update: (dt: number, elapsed: number, focusX: number, focusZ: number) => void;
  dispose: () => void;
}

export function createWeatherSystem(scene: THREE.Scene): WeatherController {
  const COUNT = 420;
  const positions = new Float32Array(COUNT * 3);
  const velocities = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 68;
    positions[i * 3 + 1] = Math.random() * 26;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 68;
    velocities[i] = 0.6 + Math.random() * 0.8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.25,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.visible = false;
  scene.add(points);

  let mode: WorldWeather = 'clear';

  return {
    setWeather: (w: WorldWeather) => {
      mode = w;
      if (w === 'rain') {
        points.visible = true;
        mat.color.set(0x7dd3fc);
        mat.size = 0.18;
        mat.opacity = 0.72;
        scene.fog = new THREE.FogExp2(0x131d33, 0.016);
      } else if (w === 'snow') {
        points.visible = true;
        mat.color.set(0xf8fafc);
        mat.size = 0.34;
        mat.opacity = 0.9;
        scene.fog = new THREE.FogExp2(0x1e253d, 0.014);
      } else if (w === 'sakura') {
        points.visible = true;
        mat.color.set(0xf9a8d4);
        mat.size = 0.38;
        mat.opacity = 0.92;
        scene.fog = new THREE.FogExp2(0x2a1830, 0.01);
      } else if (w === 'sunset') {
        points.visible = false;
        scene.fog = new THREE.FogExp2(0x4a2534, 0.009);
      } else {
        points.visible = false;
        scene.fog = new THREE.FogExp2(0x140d21, 0.008);
      }
    },
    update: (dt, elapsed, fx, fz) => {
      if (!points.visible) return;
      const arr = geo.attributes.position.array as Float32Array;
      const fallSpeed = mode === 'rain' ? 22 : mode === 'snow' ? 2.6 : 1.9;
      const drift = mode === 'rain' ? 1.5 : Math.sin(elapsed * 0.9) * 1.6;
      for (let i = 0; i < COUNT; i++) {
        const idx = i * 3;
        arr[idx + 1] -= fallSpeed * velocities[i] * dt;
        arr[idx] += drift * dt * 0.5;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 24 + Math.random() * 5;
          arr[idx] = fx + (Math.random() - 0.5) * 64;
          arr[idx + 2] = fz + (Math.random() - 0.5) * 64;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(points);
      geo.dispose();
      mat.dispose();
    },
  };
}

export interface PartyFxController {
  triggerConfetti: (x: number, z: number) => void;
  triggerFireworks: (poolX: number, poolZ: number) => void;
  triggerLanterns: (poolX: number, poolZ: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function createPartyFxSystem(scene: THREE.Scene): PartyFxController {
  const confettiColors = [0xf43f5e, 0xfbbf24, 0x34d399, 0x38bdf8, 0xa855f7, 0xf472b6];
  const confetti: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rot: number;
    life: number;
  }> = [];
  const cGeo = new THREE.PlaneGeometry(0.18, 0.12);

  const lanterns: Array<{ mesh: THREE.Mesh; vy: number; sway: number; life: number }> = [];
  const lGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.42, 8);
  const lMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });

  return {
    triggerConfetti: (cx, cz) => {
      for (let i = 0; i < 65; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: confettiColors[i % confettiColors.length],
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(cGeo, mat);
        mesh.position.set(cx + (Math.random() - 0.5) * 1.4, 2.4 + Math.random() * 0.8, cz + (Math.random() - 0.5) * 1.4);
        scene.add(mesh);
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.8 + Math.random() * 4.5;
        confetti.push({
          mesh,
          vx: Math.cos(ang) * spd,
          vy: 4.5 + Math.random() * 5.2,
          vz: Math.sin(ang) * spd,
          rot: (Math.random() - 0.5) * 12,
          life: 3.4 + Math.random() * 1.5,
        });
      }
    },
    triggerFireworks: (px, pz) => {
      for (let b = 0; b < 3; b++) {
        const bx = px + (b - 1) * 7.5 + (Math.random() - 0.5) * 2;
        const by = 11 + Math.random() * 4.5;
        const bz = pz - 2 + (Math.random() - 0.5) * 4;
        const burstColor = confettiColors[Math.floor(Math.random() * confettiColors.length)];
        for (let i = 0; i < 34; i++) {
          const mat = new THREE.MeshBasicMaterial({ color: burstColor });
          const mesh = new THREE.Mesh(cGeo, mat);
          mesh.scale.setScalar(1.65);
          mesh.position.set(bx, by, bz);
          scene.add(mesh);
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const spd = 3.2 + Math.random() * 5.2;
          confetti.push({
            mesh,
            vx: Math.sin(phi) * Math.cos(theta) * spd,
            vy: Math.cos(phi) * spd + 1.4,
            vz: Math.sin(phi) * Math.sin(theta) * spd,
            rot: 8,
            life: 2.1 + Math.random() * 0.9,
          });
        }
      }
    },
    triggerLanterns: (px, pz) => {
      for (let i = 0; i < 12; i++) {
        const mesh = new THREE.Mesh(lGeo, lMat);
        mesh.position.set(
          px + (Math.random() - 0.5) * 16,
          1.4 + Math.random() * 1.8,
          pz + (Math.random() - 0.5) * 10
        );
        scene.add(mesh);
        lanterns.push({
          mesh,
          vy: 1.0 + Math.random() * 1.1,
          sway: Math.random() * Math.PI * 2,
          life: 14 + Math.random() * 6,
        });
      }
    },
    update: (dt) => {
      for (let i = confetti.length - 1; i >= 0; i--) {
        const p = confetti[i];
        p.life -= dt;
        p.vy -= 7.2 * dt;
        p.vx *= 0.985;
        p.vz *= 0.985;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rot * dt;
        p.mesh.rotation.y += p.rot * 0.7 * dt;
        if (p.life <= 0 || p.mesh.position.y < 0.05) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          confetti.splice(i, 1);
        }
      }
      for (let i = lanterns.length - 1; i >= 0; i--) {
        const l = lanterns[i];
        l.life -= dt;
        l.sway += dt * 1.4;
        l.mesh.position.y += l.vy * dt;
        l.mesh.position.x += Math.sin(l.sway) * 0.45 * dt;
        if (l.life <= 0) {
          scene.remove(l.mesh);
          lanterns.splice(i, 1);
        }
      }
    },
    dispose: () => {
      confetti.forEach((p) => {
        scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      });
      confetti.length = 0;
      lanterns.forEach((l) => scene.remove(l.mesh));
      lanterns.length = 0;
      cGeo.dispose();
      lGeo.dispose();
      lMat.dispose();
    },
  };
}

export interface LedDanceFloorController {
  update: (dt: number, elapsed: number, energy: number, isPlaying: boolean) => void;
  dispose: () => void;
}

export function createLedDanceFloor(scene: THREE.Scene): LedDanceFloorController {
  const group = new THREE.Group();
  const tiles: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; ix: number; iz: number }> = [];
  const geo = new THREE.PlaneGeometry(1.18, 1.18);
  const palette = [0xa855f7, 0xec4899, 0x38bdf8, 0x34d399, 0xfbbf24];

  for (let ix = 0; ix < 6; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      const mat = new THREE.MeshBasicMaterial({
        color: palette[(ix + iz) % palette.length],
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(-3.2 + ix * 1.28, 0.032, -5.2 + iz * 1.28);
      group.add(m);
      tiles.push({ mesh: m, mat, ix, iz });
    }
  }
  scene.add(group);

  return {
    update: (_dt, elapsed, energy, isPlaying) => {
      group.visible = isPlaying;
      if (!isPlaying) return;
      for (const t of tiles) {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + t.ix * 0.9 + t.iz * 0.7);
        const colorIdx = Math.floor(elapsed * 1.5 + t.ix + t.iz) % palette.length;
        t.mat.color.setHex(palette[colorIdx]);
        t.mat.opacity = 0.06 + wave * (0.1 + energy * 0.28);
      }
    },
    dispose: () => {
      scene.remove(group);
      geo.dispose();
      tiles.forEach((t) => t.mat.dispose());
    },
  };
}
