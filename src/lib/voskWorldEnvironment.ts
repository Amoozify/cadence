import * as THREE from 'three';

export type TimeOfDayId = 'day' | 'golden' | 'sunset' | 'night';

export interface TimeOfDayConfig {
  id: TimeOfDayId;
  label: string;
  zenith: string;
  mid: string;
  horizon: string;
  warmGlow: string;
  fogColor: string;
  fogDensity: number;
  sunDir: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  exposure: number;
  windowGlow: number;
  starIntensity: number;
  cloudTint: string;
  cloudShadow: string;
  waterDeep: string;
  waterShallow: string;
  waterSkyReflect: string;
  lampGlow: number;
}

export const TIME_OF_DAY_PRESETS: Record<TimeOfDayId, TimeOfDayConfig> = {
  day: {
    id: 'day',
    label: 'Midday',
    zenith: '#2b6cb0',
    mid: '#6ea8dc',
    horizon: '#d8e6f2',
    warmGlow: '#fff4d6',
    fogColor: '#cedee9',
    fogDensity: 0.00105,
    sunDir: [-0.36, 0.72, -0.58],
    sunColor: '#fff8ec',
    sunIntensity: 2.35,
    hemiSky: '#a8d1f5',
    hemiGround: '#59634e',
    hemiIntensity: 1.05,
    rimColor: '#9ac6f0',
    rimIntensity: 0.55,
    exposure: 0.98,
    windowGlow: 0.08,
    starIntensity: 0.0,
    cloudTint: '#f8fbff',
    cloudShadow: '#8ea6bd',
    waterDeep: '#0a3a5c',
    waterShallow: '#1b8ea8',
    waterSkyReflect: '#89c0eb',
    lampGlow: 0.08,
  },
  golden: {
    id: 'golden',
    label: 'Golden',
    zenith: '#2d5788',
    mid: '#7c9bbf',
    horizon: '#f0cdb0',
    warmGlow: '#ffbc75',
    fogColor: '#d9c8be',
    fogDensity: 0.00125,
    sunDir: [-0.58, 0.28, -0.76],
    sunColor: '#ffdfb0',
    sunIntensity: 2.25,
    hemiSky: '#b7c7df',
    hemiGround: '#605646',
    hemiIntensity: 0.92,
    rimColor: '#9dbde0',
    rimIntensity: 0.58,
    exposure: 0.98,
    windowGlow: 0.35,
    starIntensity: 0.05,
    cloudTint: '#ffebd6',
    cloudShadow: '#8c7e8a',
    waterDeep: '#0c2f4a',
    waterShallow: '#1e6e84',
    waterSkyReflect: '#dfb99a',
    lampGlow: 0.55,
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    zenith: '#1d2d57',
    mid: '#6c4f78',
    horizon: '#e88b5a',
    warmGlow: '#ff7b3b',
    fogColor: '#9e6f6e',
    fogDensity: 0.00145,
    sunDir: [-0.74, 0.11, -0.66],
    sunColor: '#ff9d5c',
    sunIntensity: 1.9,
    hemiSky: '#7d6f9e',
    hemiGround: '#3d302d',
    hemiIntensity: 0.78,
    rimColor: '#8d7db5',
    rimIntensity: 0.52,
    exposure: 0.95,
    windowGlow: 1.15,
    starIntensity: 0.35,
    cloudTint: '#ffad7d',
    cloudShadow: '#4a3852',
    waterDeep: '#0c1e38',
    waterShallow: '#214c6b',
    waterSkyReflect: '#d87d56',
    lampGlow: 1.35,
  },
  night: {
    id: 'night',
    label: 'Night',
    zenith: '#070c1a',
    mid: '#0f1c38',
    horizon: '#1e2f4f',
    warmGlow: '#6e8ec2',
    fogColor: '#121d33',
    fogDensity: 0.00155,
    sunDir: [0.42, 0.48, -0.77],
    sunColor: '#8db1e8',
    sunIntensity: 0.75,
    hemiSky: '#29406e',
    hemiGround: '#1b2029',
    hemiIntensity: 0.62,
    rimColor: '#4c70a8',
    rimIntensity: 0.42,
    exposure: 1.08,
    windowGlow: 2.0,
    starIntensity: 1.0,
    cloudTint: '#2b3d5c',
    cloudShadow: '#0b1221',
    waterDeep: '#030b17',
    waterShallow: '#0a223b',
    waterSkyReflect: '#243c61',
    lampGlow: 2.2,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ==================== ANIMATED ATMOSPHERIC SKY DOME WITH CLOUDS & STARS ==================== */

export interface AtmosphericSky {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  applyPreset: (cfg: TimeOfDayConfig) => void;
  update: (elapsed: number, camPos: THREE.Vector3) => void;
  dispose: () => void;
}

export function createAtmosphericSky(radius = 950, initial: TimeOfDayId = 'golden'): AtmosphericSky {
  const cfg = TIME_OF_DAY_PRESETS[initial];
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(cfg.zenith) },
      uMid: { value: new THREE.Color(cfg.mid) },
      uHorizon: { value: new THREE.Color(cfg.horizon) },
      uWarmGlow: { value: new THREE.Color(cfg.warmGlow) },
      uSunDir: { value: new THREE.Vector3(...cfg.sunDir).normalize() },
      uCloudTint: { value: new THREE.Color(cfg.cloudTint) },
      uCloudShadow: { value: new THREE.Color(cfg.cloudShadow) },
      uStarIntensity: { value: cfg.starIntensity },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uWarmGlow;
      uniform vec3 uSunDir;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudShadow;
      uniform float uStarIntensity;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.18, 0.82, h));

        // Atmospheric horizon haze below horizon line
        if (d.y < 0.0) {
          col = mix(uHorizon, uHorizon * 0.72, smoothstep(0.0, -0.22, d.y));
        }

        // Mie scattering & sun/moon disc
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uWarmGlow * pow(sunDot, 7.0) * 0.42;
        col += uWarmGlow * pow(sunDot, 48.0) * 0.45;
        float disc = smoothstep(0.9982, 0.9994, sunDot);
        col = mix(col, mix(vec3(1.0, 0.98, 0.92), uWarmGlow, 0.25), disc * 0.95);

        // Starfield (visible at sunset & night)
        if (uStarIntensity > 0.01 && d.y > 0.04) {
          vec2 sg = floor(d.xz / (d.y + 0.16) * 210.0);
          float sh = hash21(sg);
          float tw = 0.72 + 0.28 * sin(uTime * 2.5 + sh * 62.8);
          float star = smoothstep(0.9945, 0.9995, sh) * tw * smoothstep(0.04, 0.35, d.y);
          col += vec3(0.86, 0.91, 1.0) * star * uStarIntensity;
        }

        // Volumetric-feel drifting procedural cloud layer
        if (d.y > 0.025) {
          vec2 cloudUv = d.xz / (d.y + 0.18) * 1.15;
          vec2 drift = vec2(uTime * 0.012, uTime * 0.005);
          float c1 = fbm(cloudUv * 1.25 + drift);
          float c2 = fbm(cloudUv * 2.4 - drift * 0.7 + vec2(4.2, 8.7));
          float density = smoothstep(0.47, 0.78, c1 * 0.72 + c2 * 0.32);
          float horizonFade = smoothstep(0.025, 0.22, d.y);
          float alpha = density * horizonFade * 0.82;
          // Sunlit rim on clouds facing sun
          float lit = smoothstep(0.42, 0.76, fbm((cloudUv + uSunDir.xz * 0.08) * 1.25 + drift));
          vec3 cColor = mix(uCloudShadow, uCloudTint, clamp(0.42 + (1.0 - lit) * 0.58 + pow(sunDot, 4.0) * 0.45, 0.0, 1.0));
          cColor += uWarmGlow * pow(sunDot, 6.0) * (1.0 - density * 0.35) * 0.28;
          col = mix(col, cColor, alpha);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(radius, 48, 28);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  return {
    mesh,
    material,
    applyPreset: (c) => {
      material.uniforms.uZenith.value.set(c.zenith);
      material.uniforms.uMid.value.set(c.mid);
      material.uniforms.uHorizon.value.set(c.horizon);
      material.uniforms.uWarmGlow.value.set(c.warmGlow);
      material.uniforms.uSunDir.value.set(...c.sunDir).normalize();
      material.uniforms.uCloudTint.value.set(c.cloudTint);
      material.uniforms.uCloudShadow.value.set(c.cloudShadow);
      material.uniforms.uStarIntensity.value = c.starIntensity;
    },
    update: (elapsed, camPos) => {
      material.uniforms.uTime.value = elapsed;
      mesh.position.set(camPos.x, 0, camPos.z);
    },
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/* ==================== ANIMATED REALISTIC WATER SHADER (FRESNEL + SUN GLINT) ==================== */

export interface RealisticWaterMaterial {
  material: THREE.ShaderMaterial;
  applyPreset: (cfg: TimeOfDayConfig) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createRealisticWaterMaterial(
  initial: TimeOfDayId = 'golden',
  waveScale = 0.09,
  foamEdge = 0.14
): RealisticWaterMaterial {
  const cfg = TIME_OF_DAY_PRESETS[initial];
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uWaveScale: { value: waveScale },
      uFoamEdge: { value: foamEdge },
      uDeepColor: { value: new THREE.Color(cfg.waterDeep) },
      uShallowColor: { value: new THREE.Color(cfg.waterShallow) },
      uSkyColor: { value: new THREE.Color(cfg.waterSkyReflect) },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uSunDir: { value: new THREE.Vector3(...cfg.sunDir).normalize() },
      uFogColor: { value: new THREE.Color(cfg.fogColor) },
      uFogDensity: { value: cfg.fogDensity },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWaveScale;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * uWaveScale * 1.4 + uTime * 1.35) * 0.12;
        float w2 = cos(wp.z * uWaveScale * 1.15 - uTime * 1.05) * 0.10;
        wp.y += (w1 + w2);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWaveScale;
      uniform float uFoamEdge;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float waveHeight(vec2 p) {
        float h = 0.0;
        h += sin(dot(p, vec2(1.0, 0.45)) * 1.15 + uTime * 1.4) * 0.45;
        h += sin(dot(p, vec2(-0.62, 0.92)) * 1.85 - uTime * 1.1) * 0.28;
        h += sin(dot(p, vec2(0.35, -1.15)) * 3.1 + uTime * 2.05) * 0.14;
        h += sin(dot(p, vec2(-1.4, -0.75)) * 4.4 - uTime * 1.65) * 0.08;
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz * uWaveScale * 2.0;
        float eps = 0.08;
        float h0 = waveHeight(p);
        float hx = waveHeight(p + vec2(eps, 0.0));
        float hz = waveHeight(p + vec2(0.0, eps));
        vec3 n = normalize(vec3((h0 - hx) * 1.65, 1.0, (h0 - hz) * 1.65));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.6);

        float crest = smoothstep(0.45, 0.95, h0 * 0.5 + 0.5);
        vec3 waterCol = mix(uDeepColor, uShallowColor, 0.28 + crest * 0.45);
        vec3 reflCol = mix(waterCol, uSkyColor, clamp(fresnel * 0.88 + 0.08, 0.0, 1.0));

        // Crisp sparkling solar specular path
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float specTight = pow(max(dot(n, halfVec), 0.0), 180.0);
        float specBroad = pow(max(dot(n, halfVec), 0.0), 22.0);
        reflCol += uSunColor * (specTight * 1.65 + specBroad * 0.22);

        // Subtle animated shoreline / whitecap foam
        float edge = max(0.0, 1.0 - min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)) * 18.0);
        float foamWave = smoothstep(0.58, 0.9, sin(vWorldPos.x * 0.45 + vWorldPos.z * 0.25 + uTime * 1.8) * 0.5 + 0.5);
        float whitecap = smoothstep(0.76, 0.96, h0) * 0.22;
        float foam = clamp(edge * foamWave * uFoamEdge * 6.0 + whitecap, 0.0, 0.72);
        reflCol = mix(reflCol, vec3(0.92, 0.96, 1.0), foam);

        // Exponential squared fog matching scene.fog
        float dist = length(cameraPosition - vWorldPos);
        float fogAmt = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        vec3 finalCol = mix(reflCol, uFogColor, clamp(fogAmt, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, 0.92);
      }
    `,
  });

  return {
    material,
    applyPreset: (c) => {
      material.uniforms.uDeepColor.value.set(c.waterDeep);
      material.uniforms.uShallowColor.value.set(c.waterShallow);
      material.uniforms.uSkyColor.value.set(c.waterSkyReflect);
      material.uniforms.uSunColor.value.set(c.sunColor);
      material.uniforms.uSunDir.value.set(...c.sunDir).normalize();
      material.uniforms.uFogColor.value.set(c.fogColor);
      material.uniforms.uFogDensity.value = c.fogDensity;
    },
    update: (elapsed) => {
      material.uniforms.uTime.value = elapsed;
    },
    dispose: () => {
      material.dispose();
    },
  };
}

/* ==================== HIGH-RES REALISTIC PBR PROCEDURAL TEXTURES ==================== */

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness?: THREE.CanvasTexture;
  dispose: () => void;
}

export function createNaturalTerrainTex(maxAniso: number, repeat = 48): PbrTextureSet {
  const rnd = mulberry32(421);
  const c = document.createElement('canvas');
  const bc = document.createElement('canvas');
  c.width = bc.width = 512;
  c.height = bc.height = 512;
  const ctx = c.getContext('2d')!;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#4e623d';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Soft macro organic patches
  for (let i = 0; i < 240; i += 1) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 18 + rnd() * 54;
    const cols = ['rgba(64,86,47,0.22)', 'rgba(98,112,68,0.18)', 'rgba(118,108,74,0.12)', 'rgba(54,74,42,0.2)'];
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blade strokes & soil speckles
  for (let i = 0; i < 9500; i += 1) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const len = 2 + rnd() * 4.5;
    const pick = i % 5;
    ctx.fillStyle =
      pick === 0 ? 'rgba(104,126,72,0.34)' :
      pick === 1 ? 'rgba(60,82,42,0.32)' :
      pick === 2 ? 'rgba(132,124,84,0.20)' :
      pick === 3 ? 'rgba(74,98,52,0.28)' :
      'rgba(48,66,34,0.28)';
    ctx.fillRect(x, y, 1.4, len);
    const bv = 90 + Math.floor(rnd() * 85);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, len);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeat, repeat);
  bump.anisotropy = maxAniso;

  return { map, bump, dispose: () => { map.dispose(); bump.dispose(); } };
}

export function createWeatheredAsphaltTex(maxAniso: number, repeatX = 16, repeatY = 16): PbrTextureSet {
  const rnd = mulberry32(909);
  const c = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  c.width = bc.width = rc.width = 512;
  c.height = bc.height = rc.height = 512;
  const ctx = c.getContext('2d')!;
  const bctx = bc.getContext('2d')!;
  const rctx = rc.getContext('2d')!;

  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle tire wear polish streaks
  [128, 178, 334, 384].forEach((tx) => {
    const g = ctx.createLinearGradient(tx - 24, 0, tx + 24, 0);
    g.addColorStop(0, 'rgba(20,22,26,0)');
    g.addColorStop(0.5, 'rgba(18,20,24,0.22)');
    g.addColorStop(1, 'rgba(20,22,26,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 24, 0, 48, 512);
    rctx.fillStyle = 'rgba(155,155,155,0.45)';
    rctx.fillRect(tx - 16, 0, 32, 512);
  });

  // Mineral aggregate speckle
  for (let i = 0; i < 14000; i += 1) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const s = 1 + rnd() * 1.8;
    const v = 32 + Math.floor(rnd() * 44);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(x, y, s, s);
    const bv = 75 + Math.floor(rnd() * 105);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, s, s);
  }

  // Hairline tar-sealed cracks
  ctx.strokeStyle = 'rgba(16,18,22,0.45)';
  ctx.lineWidth = 1.1;
  for (let cr = 0; cr < 7; cr += 1) {
    let px = rnd() * 512;
    let py = rnd() * 512;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 10; s += 1) {
      px += (rnd() - 0.5) * 32;
      py += (rnd() - 0.5) * 32;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeatX, repeatY);
  bump.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(rc);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(repeatX, repeatY);
  roughness.anisotropy = maxAniso;

  return { map, bump, roughness, dispose: () => { map.dispose(); bump.dispose(); roughness.dispose(); } };
}

export function createConcretePaverTex(maxAniso: number, repeat = 32): PbrTextureSet {
  const rnd = mulberry32(317);
  const c = document.createElement('canvas');
  const bc = document.createElement('canvas');
  c.width = bc.width = 512;
  c.height = bc.height = 512;
  const ctx = c.getContext('2d')!;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle paver variation
  const tile = 64;
  for (let gx = 0; gx < 512; gx += tile) {
    for (let gy = 0; gy < 512; gy += tile) {
      const tint = Math.floor((rnd() - 0.5) * 16);
      ctx.fillStyle = `rgb(${152 + tint},${156 + tint},${160 + tint})`;
      ctx.fillRect(gx + 1, gy + 1, tile - 2, tile - 2);
      ctx.strokeStyle = 'rgba(72,78,86,0.48)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx, gy, tile, tile);
      bctx.strokeStyle = '#404040';
      bctx.lineWidth = 3;
      bctx.strokeRect(gx, gy, tile, tile);
    }
  }
  for (let i = 0; i < 4500; i += 1) {
    const v = 120 + Math.floor(rnd() * 65);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeat, repeat);
  bump.anisotropy = maxAniso;

  return { map, bump, dispose: () => { map.dispose(); bump.dispose(); } };
}

export function createCoastalSandTex(maxAniso: number, repeat = 18): PbrTextureSet {
  const rnd = mulberry32(712);
  const c = document.createElement('canvas');
  const bc = document.createElement('canvas');
  c.width = bc.width = 512;
  c.height = bc.height = 512;
  const ctx = c.getContext('2d')!;
  const bctx = bc.getContext('2d')!;

  ctx.fillStyle = '#c9b896';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Soft wind ripple bands
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin((y / 512) * Math.PI * 16) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(182,164,128,${wave * 0.14})`;
    ctx.fillRect(0, y, 512, 2);
    const bv = Math.floor(105 + wave * 42);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 6500; i += 1) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(235,222,190,0.28)' : 'rgba(148,132,102,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat * 0.45);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(repeat, repeat * 0.45);
  bump.anisotropy = maxAniso;

  return { map, bump, dispose: () => { map.dispose(); bump.dispose(); } };
}

export interface FacadeTexturePair {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createRealisticFacadeTex(
  bodyHex: string,
  trimHex: string,
  rows: number,
  cols: number,
  style: 'glass' | 'brick' | 'commercial' | 'industrial',
  maxAniso: number
): FacadeTexturePair {
  const rnd = mulberry32((rows * 73 + cols * 19 + bodyHex.charCodeAt(1) * 13) | 0);
  const c = document.createElement('canvas');
  const ec = document.createElement('canvas');
  c.width = ec.width = 512;
  c.height = ec.height = 512;
  const ctx = c.getContext('2d')!;
  const ectx = ec.getContext('2d')!;

  ctx.fillStyle = bodyHex;
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  // Material surface micro-texture
  if (style === 'brick') {
    for (let y = 0; y < 512; y += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, y, 512, 1.2);
      const offset = (y / 8) % 2 === 0 ? 0 : 12;
      for (let x = offset; x < 512; x += 24) {
        ctx.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},0.05)`;
        ctx.fillRect(x, y, 22, 6.8);
      }
    }
  } else if (style === 'industrial') {
    for (let x = 0; x < 512; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 0, 4, 512);
    }
  } else if (style === 'commercial') {
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, 512, 2);
    }
  }

  // Subtle vertical grime / weather gradient
  const grime = ctx.createLinearGradient(0, 0, 0, 512);
  grime.addColorStop(0, 'rgba(0,0,0,0.14)');
  grime.addColorStop(0.15, 'rgba(0,0,0,0.0)');
  grime.addColorStop(0.84, 'rgba(0,0,0,0.0)');
  grime.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, 512, 512);

  const safeRows = Math.max(2, Math.min(18, rows));
  const safeCols = Math.max(2, Math.min(12, cols));
  const cw = 512 / safeCols;
  const ch = 512 / safeRows;
  const padX = style === 'glass' ? cw * 0.06 : cw * 0.16;
  const padY = style === 'glass' ? ch * 0.11 : ch * 0.2;

  for (let r = 0; r < safeRows; r += 1) {
    // Architectural spandrel slab band
    if (style === 'glass') {
      ctx.fillStyle = 'rgba(12,18,28,0.52)';
      ctx.fillRect(0, r * ch, 512, ch * 0.16);
    }
    for (let col = 0; col < safeCols; col += 1) {
      const wx = col * cw + padX;
      const wy = r * ch + padY;
      const ww = Math.max(6, cw - padX * 2);
      const wh = Math.max(6, ch - padY * 2);
      const roll = rnd();

      // Window recess frame
      ctx.fillStyle = 'rgba(12,16,22,0.58)';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      if (style === 'industrial' && r > 1) {
        continue;
      }

      if (roll > 0.66) {
        // Warm interior lit office/apartment
        const warm = roll > 0.85 ? '#ffdca3' : '#d6c5a3';
        const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        g.addColorStop(0, warm);
        g.addColorStop(1, '#7a6f5b');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
        ectx.fillStyle = roll > 0.85 ? '#ffcf87' : '#d4b88a';
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      } else if (roll > 0.56) {
        // Cool TV / office glow
        ctx.fillStyle = '#5e88ad';
        ctx.fillRect(wx, wy, ww, wh);
        ectx.fillStyle = '#6da4d6';
        ectx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      } else {
        // Reflective sky-tinted architectural glass
        const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        g.addColorStop(0, style === 'glass' ? '#3d5f80' : '#253445');
        g.addColorStop(0.5, style === 'glass' ? '#253e59' : '#1b2736');
        g.addColorStop(1, '#141e29');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Crisp mullion divider
      if (ww > 22) {
        ctx.fillStyle = 'rgba(18,22,28,0.62)';
        ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      }
      // Subtle diagonal sky specular reflection
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.36, wh * 0.48);
    }
  }

  // Subtle trim accent band near ground
  ctx.fillStyle = trimHex;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 502, 512, 10);
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAniso;

  return { map, emissiveMap, dispose: () => { map.dispose(); emissiveMap.dispose(); } };
}

/* ==================== MULTI-PART REALISTIC BUILDING ARCHITECT ==================== */

export interface RealisticBuildingResult {
  group: THREE.Group;
  facadeMats: THREE.MeshStandardMaterial[];
  beaconMat?: THREE.MeshBasicMaterial;
  textures: FacadeTexturePair[];
}

export function buildRealisticBuilding(params: {
  x: number;
  y?: number;
  z: number;
  w: number;
  d: number;
  h: number;
  yaw?: number;
  bodyHex: string;
  trimHex: string;
  style: 'glass' | 'brick' | 'commercial' | 'industrial';
  maxAniso: number;
  windowGlow: number;
  withSignage?: { label: string; color: string };
  withHelipad?: boolean;
}): RealisticBuildingResult {
  const { x, y = 0, z, w, d, h, yaw = 0, bodyHex, trimHex, style, maxAniso, windowGlow, withSignage, withHelipad } = params;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;

  const facadeMats: THREE.MeshStandardMaterial[] = [];
  const textures: FacadeTexturePair[] = [];

  const plinthH = Math.min(4.8, h * 0.34);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: style === 'glass' ? '#2c333d' : style === 'brick' ? '#524942' : '#40454c',
    roughness: 0.78,
    metalness: 0.14,
  });

  // Grounded stone/concrete base podium with storefront glass band
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, plinthH, d + 0.6), plinthMat);
  plinth.position.y = plinthH * 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  if (h > 10) {
    const storefrontMat = new THREE.MeshStandardMaterial({
      color: '#1e2c3a',
      emissive: '#f5d7a1',
      emissiveIntensity: 0.16 * Math.max(0.4, windowGlow),
      roughness: 0.12,
      metalness: 0.78,
    });
    facadeMats.push(storefrontMat);
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.72, plinthH * 0.58, d + 0.72), storefrontMat);
    glassBand.position.y = plinthH * 0.42;
    g.add(glassBand);
    // Canopy ledge above podium
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.8, 0.45, d + 1.8),
      new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.62, metalness: 0.38 })
    );
    canopy.position.y = plinthH + 0.15;
    canopy.castShadow = true;
    g.add(canopy);
  }

  // Main tower shaft with paired emissive window map
  const rows = Math.max(2, Math.floor(h / 4.4));
  const cols = Math.max(3, Math.floor(w / 4.6));
  const texPair = createRealisticFacadeTex(bodyHex, trimHex, rows, cols, style, maxAniso);
  textures.push(texPair);

  const mainMat = new THREE.MeshStandardMaterial({
    map: texPair.map,
    emissive: '#ffffff',
    emissiveMap: texPair.emissiveMap,
    emissiveIntensity: windowGlow * 0.72,
    roughness: style === 'glass' ? 0.22 : style === 'industrial' ? 0.68 : 0.72,
    metalness: style === 'glass' ? 0.55 : style === 'industrial' ? 0.35 : 0.08,
  });
  facadeMats.push(mainMat);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Subtle vertical architectural corner piers on taller towers
  if (h >= 24 && style === 'glass') {
    const mullionMat = new THREE.MeshStandardMaterial({ color: '#1e242e', roughness: 0.38, metalness: 0.72 });
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [-w / 2, d / 2],
      [w / 2, d / 2],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, h + 0.8, 0.9), mullionMat);
      col.position.set(cx, h * 0.5, cz);
      g.add(col);
    });
  }

  // Stepped upper setback tier for tall skyscrapers
  let topY = h;
  if (h >= 34) {
    const tierH = h * 0.22;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, tierH, d * 0.76), mainMat);
    tier.position.y = h + tierH * 0.5;
    tier.castShadow = true;
    tier.receiveShadow = true;
    g.add(tier);
    topY = h + tierH;

    const midParapet = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.7, 0.8, d + 0.7),
      new THREE.MeshStandardMaterial({ color: '#2b313a', roughness: 0.65, metalness: 0.32 })
    );
    midParapet.position.y = h + 0.3;
    g.add(midParapet);
  }

  // Crisp roof parapet rim (recessed flat membrane roof inside)
  const parapetMat = new THREE.MeshStandardMaterial({ color: '#313740', roughness: 0.74, metalness: 0.25 });
  const roofW = h >= 34 ? w * 0.76 : w;
  const roofD = h >= 34 ? d * 0.76 : d;
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.9, 0.95, roofD + 0.9), parapetMat);
  roofSlab.position.y = topY + 0.45;
  roofSlab.receiveShadow = true;
  g.add(roofSlab);

  // Subtle architectural trim accent stripe just below parapet
  const trimBand = new THREE.Mesh(
    new THREE.BoxGeometry(roofW + 0.96, 0.48, roofD + 0.96),
    new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.35, metalness: 0.45 })
  );
  trimBand.position.y = topY - 0.1;
  g.add(trimBand);

  // Rooftop mechanical bulkhead, HVAC chillers & spire/beacon
  const mechMat = new THREE.MeshStandardMaterial({ color: '#5c646e', roughness: 0.72, metalness: 0.32 });
  if (h >= 12 && !withHelipad) {
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(roofW * 0.34, 2.4, roofD * 0.32), mechMat);
    bulkhead.position.set(-roofW * 0.18, topY + 2.0, -roofD * 0.14);
    bulkhead.castShadow = true;
    g.add(bulkhead);

    const hvac = new THREE.Mesh(new THREE.BoxGeometry(roofW * 0.18, 1.25, roofD * 0.18), new THREE.MeshStandardMaterial({ color: '#7a828c', roughness: 0.65, metalness: 0.4 }));
    hvac.position.set(roofW * 0.2, topY + 1.45, roofD * 0.12);
    g.add(hvac);
  }

  let beaconMat: THREE.MeshBasicMaterial | undefined;
  if (h >= 30 && !withHelipad) {
    const mastH = h >= 50 ? 14 : 7.5;
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.28, mastH, 6),
      new THREE.MeshStandardMaterial({ color: '#8a949f', roughness: 0.42, metalness: 0.75 })
    );
    mast.position.set(0, topY + 0.9 + mastH * 0.5, 0);
    g.add(mast);
    beaconMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), beaconMat);
    bulb.position.set(0, topY + 0.9 + mastH + 0.2, 0);
    g.add(bulb);
  }

  if (withHelipad) {
    const padTex = createHelipadTex(maxAniso);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(roofW * 0.44, roofW * 0.46, 0.55, 28),
      new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.78 })
    );
    pad.position.y = topY + 1.1;
    g.add(pad);
  }

  // Sleek architectural facade fascia sign (subtle illuminated channel sign — no cartoonish boxes!)
  if (withSignage) {
    const sTex = createArchitecturalSignTex(withSignage.label, withSignage.color, maxAniso);
    const sW = Math.min(w * 0.88, 19);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(sW, 2.8, 0.42),
      new THREE.MeshStandardMaterial({
        map: sTex,
        emissiveMap: sTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.55,
        roughness: 0.35,
      })
    );
    signBoard.position.set(0, Math.min(h - 1.5, Math.max(plinthH + 2.2, h * 0.88)), d * 0.5 + 0.26);
    g.add(signBoard);
  }

  return { group: g, facadeMats, beaconMat, textures };
}

function createHelipadTex(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#333b45';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(92, 74, 18, 108);
  ctx.fillRect(146, 74, 18, 108);
  ctx.fillRect(108, 118, 40, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createArchitecturalSignTex(label: string, accentHex: string, maxAniso: number, sub = ''): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#121822';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 14, 128);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 46px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 260, sub ? 48 : 64);
  if (sub) {
    ctx.fillStyle = accentHex;
    ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(sub, 260, 88);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/* ==================== INSTANCED NATURAL FOREST, PALMS, ROCKS & STREETLAMPS ==================== */

export interface TreeTransform {
  x: number;
  y: number;
  z: number;
  scale: number;
  yaw: number;
  tint: string;
}

export function createInstancedPineForest(transforms: TreeTransform[]): THREE.Group {
  const g = new THREE.Group();
  const count = transforms.length;
  if (count === 0) return g;

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 3.6, 7);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4f3c2c', roughness: 0.94 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const foliageMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 });
  const tier1Geo = new THREE.ConeGeometry(2.35, 2.8, 8);
  tier1Geo.translate(0, 3.6, 0);
  const tier2Geo = new THREE.ConeGeometry(1.78, 2.6, 8);
  tier2Geo.translate(0, 5.2, 0);
  const tier3Geo = new THREE.ConeGeometry(1.12, 2.4, 8);
  tier3Geo.translate(0, 6.7, 0);

  const t1 = new THREE.InstancedMesh(tier1Geo, foliageMat, count);
  const t2 = new THREE.InstancedMesh(tier2Geo, foliageMat, count);
  const t3 = new THREE.InstancedMesh(tier3Geo, foliageMat, count);
  [t1, t2, t3].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  transforms.forEach((tr, i) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(0, tr.yaw, 0);
    dummy.scale.setScalar(tr.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    t1.setMatrixAt(i, dummy.matrix);
    t2.setMatrixAt(i, dummy.matrix);
    t3.setMatrixAt(i, dummy.matrix);
    col.set(tr.tint);
    t1.setColorAt(i, col);
    t2.setColorAt(i, col.clone().offsetHSL(0, 0, 0.04));
    t3.setColorAt(i, col.clone().offsetHSL(0, 0, 0.08));
  });

  [trunks, t1, t2, t3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    g.add(m);
  });
  return g;
}

export function createInstancedBroadleafForest(transforms: TreeTransform[]): THREE.Group {
  const g = new THREE.Group();
  const count = transforms.length;
  if (count === 0) return g;

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.38, 3.8, 7);
  trunkGeo.translate(0, 1.9, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#584433', roughness: 0.94 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 });
  const mainGeo = new THREE.IcosahedronGeometry(2.05, 1);
  mainGeo.scale(1.18, 0.86, 1.08);
  mainGeo.translate(0, 4.7, 0);
  const sideGeo = new THREE.IcosahedronGeometry(1.42, 1);
  sideGeo.scale(1.08, 0.84, 1.0);
  sideGeo.translate(1.15, 4.15, 0.38);

  const c1 = new THREE.InstancedMesh(mainGeo, crownMat, count);
  const c2 = new THREE.InstancedMesh(sideGeo, crownMat, count);
  c1.castShadow = c2.castShadow = true;
  c1.receiveShadow = c2.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  transforms.forEach((tr, i) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(0, tr.yaw, 0);
    dummy.scale.setScalar(tr.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    c1.setMatrixAt(i, dummy.matrix);
    c2.setMatrixAt(i, dummy.matrix);
    col.set(tr.tint);
    c1.setColorAt(i, col);
    c2.setColorAt(i, col.clone().offsetHSL(0.01, -0.02, 0.05));
  });

  [trunks, c1, c2].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    g.add(m);
  });
  return g;
}

export function createInstancedBoulders(transforms: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number; tint: string }>): THREE.InstancedMesh {
  const geo = new THREE.DodecahedronGeometry(1.0, 1);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  transforms.forEach((tr, i) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(tr.yaw * 0.3, tr.yaw, tr.yaw * 0.2);
    dummy.scale.set(tr.sx, tr.sy, tr.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    col.set(tr.tint);
    mesh.setColorAt(i, col);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function buildCaliforniaPalm(x: number, y: number, z: number, scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  g.rotation.y = seed * 2.1;

  const barkMat = new THREE.MeshStandardMaterial({ color: '#705841', roughness: 0.95 });
  const frondMat = new THREE.MeshStandardMaterial({ color: '#3b6633', roughness: 0.82, side: THREE.DoubleSide });

  let cx = 0;
  let cy = 0;
  const lean = (seed % 2 === 0 ? 1 : -1) * 0.22;
  for (let s = 0; s < 6; s += 1) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 - s * 0.02, 0.29 - s * 0.02, 1.55, 7),
      barkMat
    );
    seg.position.set(cx, cy + 0.72, 0);
    seg.rotation.z = lean * (1 - s * 0.1);
    seg.castShadow = true;
    g.add(seg);
    cx -= Math.sin(seg.rotation.z) * 1.4;
    cy += Math.cos(seg.rotation.z) * 1.42;
  }

  const crown = new THREE.Group();
  crown.position.set(cx, cy + 0.2, 0);
  for (let f = 0; f < 9; f += 1) {
    const ang = (f / 9) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 4.0, 1, 3), frondMat);
    const pos = frond.geometry.attributes.position;
    for (let k = 0; k < pos.count; k += 1) {
      const py = pos.getY(k);
      const t = (py + 2.0) / 4.0;
      pos.setZ(k, -t * t * 1.15);
      pos.setX(k, pos.getX(k) * (1 - Math.abs(t - 0.35) * 0.65));
    }
    frond.geometry.computeVertexNormals();
    frond.rotation.set(Math.PI * 0.34, ang, 0);
    frond.position.set(Math.sin(ang) * 1.4, -0.3 + (f % 2) * 0.3, Math.cos(ang) * 1.4);
    frond.castShadow = true;
    crown.add(frond);
  }
  g.add(crown);
  return g;
}

export function createInstancedStreetlamps(
  positions: Array<{ x: number; y: number; z: number; yaw: number }>,
  lampBulbMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const count = positions.length;
  if (count === 0) return g;

  const poleMat = new THREE.MeshStandardMaterial({ color: '#2b313a', roughness: 0.44, metalness: 0.72 });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.17, 7.6, 6);
  poleGeo.translate(0, 3.8, 0);
  const armGeo = new THREE.BoxGeometry(2.1, 0.14, 0.14);
  armGeo.translate(-0.95, 7.52, 0);
  const bulbGeo = new THREE.BoxGeometry(0.68, 0.12, 0.32);
  bulbGeo.translate(-1.68, 7.42, 0);

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, count);
  const bulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, count);

  const dummy = new THREE.Object3D();
  positions.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    arms.setMatrixAt(i, dummy.matrix);
    bulbs.setMatrixAt(i, dummy.matrix);
  });

  [poles, arms, bulbs].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    g.add(m);
  });
  return g;
}
