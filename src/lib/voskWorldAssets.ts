import * as THREE from 'three';
import { WorldOutfitId, getWorldOutfit } from './voskWorldNet';

export type CarStyleId = 'gt' | 'buggy' | 'muscle';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  hatGroup: THREE.Group;
  backGearGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  mouth: THREE.Mesh;
  speakRing: THREE.Mesh;
  capeMesh: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  capeMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  sparkBurst: THREE.Group;
  outfitId: WorldOutfitId;
  applyOutfit: (id: WorldOutfitId) => void;
  dispose: () => void;
}

export interface CarRig {
  id: string;
  name: string;
  style: CarStyleId;
  accent: string;
  root: THREE.Group;
  chassis: THREE.Group;
  frontWheels: THREE.Group[];
  rearWheels: THREE.Mesh[];
  brakeLightsMat: THREE.MeshBasicMaterial;
  boostFlames: THREE.Mesh[];
  underglowMat?: THREE.MeshBasicMaterial;
}

const HAIR_COLORS: Record<WorldOutfitId, string> = {
  scout: '#261f33',
  knight: '#453226',
  mage: '#dde4ff',
  ranger: '#2c1e16',
  alchemist: '#b8532a',
  bard: '#3b1c4a',
};

function createHairAndGear(
  outfitId: WorldOutfitId,
  primaryMat: THREE.Material,
  secondaryMat: THREE.Material,
  hairMat: THREE.Material
): { hat: THREE.Group; back: THREE.Group } {
  const hat = new THREE.Group();
  const back = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#1c2233',
    roughness: 0.4,
    metalness: 0.72,
  });
  const glowCyan = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const glowAmber = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  const glowPink = new THREE.MeshBasicMaterial({ color: '#f472b6' });
  const glowGreen = new THREE.MeshBasicMaterial({ color: '#4ade80' });

  // Layered spiky hair crown common base so head never looks bald
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.41, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
    hairMat
  );
  hairBack.position.set(0, 0.05, -0.04);
  hairBack.rotation.x = -0.18;
  hat.add(hairBack);

  // Expressive sculpted bangs
  [-0.2, 0, 0.2].forEach((bx, idx) => {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), hairMat);
    bang.position.set(bx, 0.24 - idx * 0.015, 0.31);
    bang.rotation.x = 0.7;
    bang.rotation.z = (idx - 1) * -0.35;
    hat.add(bang);
  });

  if (outfitId === 'scout') {
    // Streetwear backwards cap + cyber visor shades + crossbody pack
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.43, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      primaryMat
    );
    cap.position.set(0, 0.12, -0.02);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.32), secondaryMat);
    brim.position.set(0, 0.18, -0.4);
    brim.rotation.x = -0.14;
    // Sleek cyber visor shades across eyes!
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.15, 0.16), darkMetal);
    visor.position.set(0, 0.02, 0.34);
    const visorStripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.04), glowCyan);
    visorStripe.position.set(0, 0.02, 0.425);
    hat.add(cap, brim, visor, visorStripe);

    // Tactical backpack with glowing core
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.26), darkMetal);
    pack.position.set(0, 1.18, -0.36);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), glowCyan);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 1.24, -0.5);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.06), secondaryMat);
    strap.position.set(0, 1.0, -0.49);
    back.add(pack, core, strap);
  } else if (outfitId === 'knight') {
    // Vanguard horned helm + glowing slit visor + energy greatsword on back!
    const helm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.43, 0.52, 8),
      secondaryMat
    );
    helm.position.set(0, 0.2, 0);
    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.14), glowAmber);
    visorSlit.position.set(0, 0.06, 0.35);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.64), primaryMat);
    crest.position.set(0, 0.52, -0.02);
    const lHorn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), glowAmber);
    lHorn.position.set(-0.36, 0.4, 0.04);
    lHorn.rotation.z = 0.68;
    const rHorn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), glowAmber);
    rHorn.position.set(0.36, 0.4, 0.04);
    rHorn.rotation.z = -0.68;
    hat.add(helm, visorSlit, crest, lHorn, rHorn);

    // Energy greatsword strapped diagonally across back
    const swordGroup = new THREE.Group();
    swordGroup.position.set(0.05, 1.25, -0.38);
    swordGroup.rotation.z = -0.55;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.38, 0.06), glowCyan);
    blade.position.y = 0.25;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.12), darkMetal);
    guard.position.y = -0.45;
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 6), darkMetal);
    hilt.position.y = -0.68;
    swordGroup.add(blade, guard, hilt);
    back.add(swordGroup);
  } else if (outfitId === 'mage') {
    // Tilted arcane wizard hat + hovering crystal orb + rune staff!
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.06, 12), primaryMat);
    brim.position.set(0, 0.3, -0.02);
    brim.rotation.z = -0.1;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.94, 9), primaryMat);
    cone.position.set(0.08, 0.72, -0.08);
    cone.rotation.z = -0.22;
    cone.rotation.x = -0.18;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.1, 10), glowCyan);
    band.position.set(0.02, 0.38, -0.04);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowAmber);
    star.position.set(0.28, 1.15, -0.22);
    hat.add(brim, cone, band, star);

    // Floating rune staff + arcane shoulder orb
    const staff = new THREE.Group();
    staff.position.set(-0.22, 1.25, -0.38);
    staff.rotation.z = 0.42;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.85, 6), darkMetal);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glowCyan);
    orb.position.y = 1.02;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 16), glowPink);
    ring.position.y = 1.02;
    ring.rotation.x = Math.PI / 3;
    staff.add(pole, orb, ring);
    back.add(staff);
  } else if (outfitId === 'ranger') {
    // Swept hunter hood + arrow quiver with glowing fletching!
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      primaryMat
    );
    hood.position.set(0, 0.08, -0.04);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 7), primaryMat);
    peak.position.set(0, 0.3, -0.4);
    peak.rotation.x = -1.05;
    const scarfTrim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 12), secondaryMat);
    scarfTrim.position.set(0, -0.22, 0.02);
    scarfTrim.rotation.x = Math.PI / 2;
    hat.add(hood, peak, scarfTrim);

    const quiver = new THREE.Group();
    quiver.position.set(0.16, 1.26, -0.36);
    quiver.rotation.z = -0.36;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.72, 8), darkMetal);
    quiver.add(tube);
    [-0.06, 0, 0.06].forEach((ax, i) => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 5), secondaryMat);
      shaft.position.set(ax, 0.45, (i - 1) * 0.04);
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), glowGreen);
      fletch.position.set(ax, 0.68, (i - 1) * 0.04);
      quiver.add(shaft, fletch);
    });
    back.add(quiver);
  } else if (outfitId === 'alchemist') {
    // Aviator goggles with glowing cyan lenses + dual potion tank pack!
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), darkMetal);
    band.position.set(0, 0.24, 0);
    const lensGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12);
    const l1 = new THREE.Mesh(lensGeo, glowCyan);
    l1.rotation.x = Math.PI / 2;
    l1.position.set(-0.16, 0.24, 0.37);
    const l2 = new THREE.Mesh(lensGeo, glowCyan);
    l2.rotation.x = Math.PI / 2;
    l2.position.set(0.16, 0.24, 0.37);
    hat.add(band, l1, l2);

    // Glowing twin flask jetpack
    [-0.18, 0.18].forEach((tx, idx) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.62, 10), idx === 0 ? glowCyan : glowAmber);
      tank.position.set(tx, 1.2, -0.38);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), darkMetal);
      cap.position.set(tx, 1.54, -0.38);
      const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 8), darkMetal);
      nozzle.position.set(tx, 0.82, -0.38);
      back.add(tank, cap, nozzle);
    });
  } else {
    // Stylish bard beret + feather + cyber keytar strapped across back!
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.38, 0.16, 12), primaryMat);
    beret.position.set(-0.04, 0.34, -0.02);
    beret.rotation.z = 0.22;
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.64, 6), glowPink);
    plume.position.set(0.32, 0.56, -0.06);
    plume.rotation.z = -0.62;
    hat.add(beret, plume);

    const keytar = new THREE.Group();
    keytar.position.set(0, 1.18, -0.37);
    keytar.rotation.z = 0.62;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.82, 0.1), darkMetal);
    const keys = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.12), glowPink);
    keys.position.set(0.06, 0.05, -0.01);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.08), secondaryMat);
    neck.position.set(-0.02, 0.64, 0);
    keytar.add(body, keys, neck);
    back.add(keytar);
  }

  hat.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  back.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return { hat, back };
}

export function buildStylizedHero(
  initialOutfitId: WorldOutfitId,
  shadowTex: THREE.CanvasTexture
): CharacterRig {
  const outfit = getWorldOutfit(initialOutfitId);
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const torsoMat = new THREE.MeshStandardMaterial({
    color: outfit.primaryHex,
    roughness: 0.42,
    metalness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: outfit.secondaryHex,
    roughness: 0.3,
    metalness: 0.45,
    emissive: outfit.secondaryHex,
    emissiveIntensity: 0.16,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: outfit.capeHex,
    roughness: 0.65,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: HAIR_COLORS[outfit.id],
    roughness: 0.62,
    metalness: 0.08,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#ffdbba',
    roughness: 0.68,
    metalness: 0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#191f30',
    roughness: 0.78,
    metalness: 0.15,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.45,
    metalness: 0.1,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f121e' });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  disposables.push(
    torsoMat,
    accentMat,
    capeMat,
    hairMat,
    skinMat,
    pantsMat,
    shoeMat,
    eyeMat,
    shineMat
  );

  // Ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);
  disposables.push(shadowGeo, shadowMat);

  // Speaking glowing ring at feet
  const speakRingGeo = new THREE.RingGeometry(0.82, 1.1, 32);
  const speakRingMat = new THREE.MeshBasicMaterial({
    color: '#4ade80',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const speakRing = new THREE.Mesh(speakRingGeo, speakRingMat);
  speakRing.rotation.x = -Math.PI / 2;
  speakRing.position.y = 0.05;
  root.add(speakRing);
  disposables.push(speakRingGeo, speakRingMat);

  // Athletic legs with knee guards + chunky stylized high-top sneakers!
  const thighGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.76, 8);
  const kneeGeo = new THREE.BoxGeometry(0.18, 0.14, 0.12);
  const shoeGeo = new THREE.BoxGeometry(0.26, 0.18, 0.44);
  const soleGeo = new THREE.BoxGeometry(0.28, 0.06, 0.46);
  disposables.push(thighGeo, kneeGeo, shoeGeo, soleGeo);

  const makeLeg = (sx: number) => {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.88, 0);
    const l = new THREE.Mesh(thighGeo, pantsMat);
    l.position.y = -0.36;
    l.castShadow = true;
    const knee = new THREE.Mesh(kneeGeo, accentMat);
    knee.position.set(0, -0.4, 0.11);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.76, 0.09);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(soleGeo, accentMat);
    sole.position.set(0, -0.85, 0.09);
    leg.add(l, knee, shoe, sole);
    return leg;
  };
  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  bodyGroup.add(leftLeg, rightLeg);

  // Tapered athletic streetwear/armor jacket + glowing collar trim
  const torsoGeo = new THREE.CylinderGeometry(0.45, 0.3, 0.86, 8);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = 1.32;
  torso.scale.set(1.06, 1, 0.76);
  torso.castShadow = true;
  bodyGroup.add(torso);
  disposables.push(torsoGeo);

  // Chest V-emblem accent plate
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.09), accentMat);
  chestPlate.position.set(0, 1.44, 0.31);
  chestPlate.rotation.z = Math.PI / 4;
  bodyGroup.add(chestPlate);

  // Chunky high collar / neck scarf
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.085, 8, 14), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.72;
  bodyGroup.add(collar);

  // Utility belt with pouches
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.15, 10), pantsMat);
  belt.position.y = 0.94;
  belt.scale.set(1.05, 1, 0.82);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.09), accentMat);
  buckle.position.set(0, 0.94, 0.28);
  bodyGroup.add(belt, buckle);

  // Split stylized dynamic scarf / half-cape
  const capeGeo = new THREE.BoxGeometry(0.46, 0.98, 0.055);
  capeGeo.translate(0, -0.46, 0);
  const capeMesh = new THREE.Mesh(capeGeo, capeMat);
  capeMesh.position.set(-0.18, 1.68, -0.26);
  capeMesh.rotation.x = 0.18;
  capeMesh.rotation.z = 0.12;
  capeMesh.castShadow = true;
  bodyGroup.add(capeMesh);
  disposables.push(capeGeo);

  // Arms with sharp armored shoulder pauldrons & fingerless gloves
  const armGeo = new THREE.CapsuleGeometry(0.105, 0.48, 6, 8);
  const padGeo = new THREE.BoxGeometry(0.28, 0.18, 0.28);
  const gloveGeo = new THREE.BoxGeometry(0.18, 0.2, 0.18);
  disposables.push(armGeo, padGeo, gloveGeo);

  const makeArm = (sx: number) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.56, 1.62, 0);
    const pad = new THREE.Mesh(padGeo, accentMat);
    pad.rotation.z = sx * -0.22;
    pad.position.set(sx * 0.02, 0.04, 0);
    pad.castShadow = true;
    const a = new THREE.Mesh(armGeo, torsoMat);
    a.position.y = -0.28;
    a.castShadow = true;
    const glove = new THREE.Mesh(gloveGeo, pantsMat);
    glove.position.y = -0.58;
    arm.add(pad, a, glove);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Back gear mount (energy sword / rune staff / quiver / jetpack / keytar / backpack!)
  const backGearGroup = new THREE.Group();
  bodyGroup.add(backGearGroup);

  // Expressive heroic head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.12, 0);
  bodyGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.36, 16, 14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(0.98, 1.04, 0.94);
  head.castShadow = true;
  headGroup.add(head);
  disposables.push(headGeo);

  // Sculpted stylized brows & eyes
  const browGeo = new THREE.BoxGeometry(0.14, 0.036, 0.05);
  const lBrow = new THREE.Mesh(browGeo, hairMat);
  lBrow.position.set(-0.14, 0.11, 0.34);
  lBrow.rotation.z = -0.14;
  const rBrow = new THREE.Mesh(browGeo, hairMat);
  rBrow.position.set(0.14, 0.11, 0.34);
  rBrow.rotation.z = 0.14;
  headGroup.add(lBrow, rBrow);

  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const glintGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.13, 0.01, 0.33);
  leftEye.scale.set(0.9, 1.24, 0.5);
  const lg = new THREE.Mesh(glintGeo, shineMat);
  lg.position.set(-0.115, 0.04, 0.36);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.13, 0.01, 0.33);
  rightEye.scale.set(0.9, 1.24, 0.5);
  const rg = new THREE.Mesh(glintGeo, shineMat);
  rg.position.set(0.145, 0.04, 0.36);
  headGroup.add(leftEye, rightEye, lg, rg);

  // Crisp glowing mouth for talking animation
  const mouthGeo = new THREE.SphereGeometry(0.06, 8, 6);
  const mouth = new THREE.Mesh(mouthGeo, eyeMat);
  mouth.position.set(0, -0.14, 0.335);
  mouth.scale.set(1.05, 0.24, 0.4);
  headGroup.add(mouth);

  // Signature sleek glowing Vosk earcups
  const cupGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.08, 12);
  const lc = new THREE.Mesh(cupGeo, accentMat);
  lc.rotation.z = Math.PI / 2;
  lc.position.set(-0.38, 0.0, 0.01);
  const rc = new THREE.Mesh(cupGeo, accentMat);
  rc.rotation.z = Math.PI / 2;
  rc.position.set(0.38, 0.0, 0.01);
  headGroup.add(lc, rc);

  const hatGroup = new THREE.Group();
  const initialGear = createHairAndGear(outfit.id, torsoMat, accentMat, hairMat);
  hatGroup.add(initialGear.hat);
  backGearGroup.add(initialGear.back);
  headGroup.add(hatGroup);

  // Spark emote stars
  const sparkBurst = new THREE.Group();
  sparkBurst.position.y = 2.65;
  sparkBurst.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.13, 0);
  disposables.push(starGeo);
  for (let i = 0; i < 6; i += 1) {
    const sm = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? '#fde047' : '#38bdf8',
    });
    const st = new THREE.Mesh(starGeo, sm);
    const a = (i / 6) * Math.PI * 2;
    st.position.set(Math.cos(a) * 0.82, (i % 3) * 0.26, Math.sin(a) * 0.82);
    sparkBurst.add(st);
    disposables.push(sm);
  }
  root.add(sparkBurst);

  const rig: CharacterRig = {
    root,
    bodyGroup,
    headGroup,
    hatGroup,
    backGearGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEye,
    rightEye,
    mouth,
    speakRing,
    capeMesh,
    torsoMat,
    accentMat,
    capeMat,
    hairMat,
    sparkBurst,
    outfitId: initialOutfitId,
    applyOutfit: (nextId: WorldOutfitId) => {
      const next = getWorldOutfit(nextId);
      if (rig.outfitId === next.id) return;
      rig.outfitId = next.id;
      torsoMat.color.set(next.primaryHex);
      accentMat.color.set(next.secondaryHex);
      accentMat.emissive.set(next.secondaryHex);
      capeMat.color.set(next.capeHex);
      hairMat.color.set(HAIR_COLORS[next.id]);
      const clearGroup = (grp: THREE.Group) => {
        while (grp.children.length > 0) {
          const ch = grp.children[0];
          grp.remove(ch);
          ch.traverse((o) => {
            if (o instanceof THREE.Mesh) o.geometry.dispose();
          });
        }
      };
      clearGroup(hatGroup);
      clearGroup(backGearGroup);
      const gear = createHairAndGear(next.id, torsoMat, accentMat, hairMat);
      hatGroup.add(gear.hat);
      backGearGroup.add(gear.back);
    },
    dispose: () => {
      hatGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      backGearGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      disposables.forEach((d) => d.dispose());
    },
  };
  return rig;
}

export function buildStylizedCar(
  id: string,
  name: string,
  style: CarStyleId,
  x: number,
  z: number,
  yaw: number
): CarRig {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
  const chassis = new THREE.Group();
  root.add(chassis);

  const accent =
    style === 'gt' ? '#38bdf8' : style === 'buggy' ? '#fb923c' : '#ec4899';
  const bodyHex =
    style === 'gt' ? '#171f3b' : style === 'buggy' ? '#e65b1c' : '#231f2e';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.25,
    metalness: 0.72,
    flatShading: true,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0e172a',
    roughness: 0.1,
    metalness: 0.9,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111318', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.65,
  });
  const headLightMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe' });
  const brakeLightsMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const underglowMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Main low-poly body
  const hBody = style === 'buggy' ? 0.62 : 0.72;
  const wBody = style === 'buggy' ? 2.15 : 2.3;
  const lBody = style === 'buggy' ? 4.2 : 4.8;
  const base = new THREE.Mesh(new THREE.BoxGeometry(wBody, hBody, lBody), bodyMat);
  base.position.y = style === 'buggy' ? 0.85 : 0.76;
  base.castShadow = true;
  base.receiveShadow = true;
  chassis.add(base);

  // Hood wedge / cabin roof
  if (style === 'buggy') {
    const cageL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 1.9), rimMat);
    cageL.position.set(-0.92, 1.5, -0.15);
    const cageR = cageL.clone();
    cageR.position.x = 0.92;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 1.85), bodyMat);
    roof.position.set(0, 1.95, -0.15);
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.14), headLightMat);
    lightBar.position.set(0, 2.02, 0.8);
    chassis.add(cageL, cageR, roof, lightBar);
  } else {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.62, 2.35), glassMat);
    cabin.position.set(0, 1.38, -0.22);
    cabin.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 1.7), bodyMat);
    roof.position.set(0, 1.7, -0.28);
    chassis.add(cabin, roof);

    // Aggressive rear GT wing spoiler
    const sL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.24), bodyMat);
    sL.position.set(-0.78, 1.3, -2.15);
    const sR = sL.clone();
    sR.position.x = 0.78;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.48), rimMat);
    wing.position.set(0, 1.52, -2.2);
    chassis.add(sL, sR, wing);
  }

  // Headlight bar & neon rear taillight bar
  const hl = new THREE.Mesh(new THREE.BoxGeometry(wBody - 0.35, 0.16, 0.12), headLightMat);
  hl.position.set(0, style === 'buggy' ? 0.92 : 0.78, lBody / 2 + 0.02);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(wBody - 0.25, 0.16, 0.12), brakeLightsMat);
  tl.position.set(0, style === 'buggy' ? 0.92 : 0.82, -lBody / 2 - 0.02);
  chassis.add(hl, tl);

  // Subtle neon underglow strip
  const ug = new THREE.Mesh(new THREE.PlaneGeometry(wBody + 0.3, lBody - 0.4), underglowMat);
  ug.rotation.x = -Math.PI / 2;
  ug.position.y = 0.08;
  root.add(ug);

  // Twin exhaust turbo boost flames (hidden until Shift turbo!)
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.92,
  });
  const boostFlames: THREE.Mesh[] = [];
  [-0.58, 0.58].forEach((fx) => {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.45, 7), flameMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(fx, 0.52, -lBody / 2 - 0.72);
    fl.visible = false;
    chassis.add(fl);
    boostFlames.push(fl);
  });

  // 4 oversized stylized alloy wheels (front pair pivots for steering!)
  const wheelR = style === 'buggy' ? 0.56 : 0.46;
  const wheelW = style === 'buggy' ? 0.44 : 0.36;
  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 14);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, wheelW + 0.03, 10);
  const frontWheels: THREE.Group[] = [];
  const rearWheels: THREE.Mesh[] = [];

  const makeWheelMesh = () => {
    const w = new THREE.Mesh(tireGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    w.add(r);
    return w;
  };

  [-wBody / 2 - 0.14, wBody / 2 + 0.14].forEach((wx) => {
    const fg = new THREE.Group();
    fg.position.set(wx, wheelR, lBody * 0.31);
    fg.add(makeWheelMesh());
    root.add(fg);
    frontWheels.push(fg);

    const rw = makeWheelMesh();
    rw.position.set(wx, wheelR, -lBody * 0.31);
    root.add(rw);
    rearWheels.push(rw);
  });

  return {
    id,
    name,
    style,
    accent,
    root,
    chassis,
    frontWheels,
    rearWheels,
    brakeLightsMat,
    boostFlames,
    underglowMat,
  };
}

export function createVrScreenTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  bgTop: string,
  bgBot: string,
  lines: string[]
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 288);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 288);

  // Futuristic VR grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 288);
    ctx.stroke();
  }
  for (let y = 0; y < 288; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Outer glowing border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 268);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText('● LIVE 3D PORTAL', 36, 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 36, 118);

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 36, 154);

  lines.forEach((ln, i) => {
    ctx.fillStyle = i % 2 === 0 ? accentHex : '#fef9c3';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(ln, 36, 198 + i * 32);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface AnimatedVrRefs {
  eqBars: THREE.Mesh[];
  displayMannequins: THREE.Group[];
  holoRings: THREE.Mesh[];
  cinemaScreenMat: THREE.MeshBasicMaterial;
  stageSpotlights: THREE.Mesh[];
  voiceCore: THREE.Mesh;
}

export function buildVrFeatureExhibit(
  id: 'shop' | 'games' | 'quests' | 'music' | 'movies' | 'explore' | 'voice',
  shadowTex: THREE.CanvasTexture,
  refs: AnimatedVrRefs
): THREE.Group {
  const g = new THREE.Group();
  const darkSteel = new THREE.MeshStandardMaterial({
    color: '#1b2236',
    roughness: 0.45,
    metalness: 0.72,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#5a361e',
    roughness: 0.9,
    flatShading: true,
  });

  if (id === 'movies') {
    // HUGE 3D Drive-In Starlight Cinema IMAX Screen!
    const tex = createVrScreenTexture(
      'CINEMA HALL',
      'Watch movies & series with your squad',
      '#a78bfa',
      '#1e1438',
      '#0b1024',
      ['▸ NOW SHOWING IN 3D THEATER', '▸ PRESS [E] TO OPEN FULL LIBRARY']
    );
    const screenMat = new THREE.MeshBasicMaterial({ map: tex });
    refs.cinemaScreenMat = screenMat;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 8.1), screenMat);
    screen.position.set(0, 6.2, -1.6);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(15.4, 9.0, 0.7), darkSteel);
    frame.position.set(0, 6.2, -2.0);
    frame.castShadow = true;
    const trussL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.6, 0.9), darkSteel);
    trussL.position.set(-7.1, 5.2, -2.0);
    const trussR = trussL.clone();
    trussR.position.x = 7.1;
    // Glowing neon marquee strip across top
    const marquee = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.32, 0.25),
      new THREE.MeshBasicMaterial({ color: '#a78bfa' })
    );
    marquee.position.set(0, 10.8, -1.65);
    g.add(screen, frame, trussL, trussR, marquee);
    // Low drive-in curb bollards
    [-5.5, -2.8, 0, 2.8, 5.5].forEach((bx) => {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: '#a78bfa', emissive: '#7c3aed', emissiveIntensity: 0.9 })
      );
      b.position.set(bx, 0.45, 2.5);
      g.add(b);
    });
  } else if (id === 'music') {
    // Giant 3D Festival Concert Stage with pulsing speaker stacks & 3D EQ bars!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(13.5, 1.3, 6.8), darkSteel);
    deck.position.set(0, 0.65, -1.4);
    deck.receiveShadow = true;
    g.add(deck);

    const screenTex = createVrScreenTexture(
      'MUSIC HALL',
      'Live radio decks & squad listening',
      '#34d399',
      '#0b2922',
      '#0a1424',
      ['♪ LIVE FESTIVAL STAGE', '♪ PRESS [E] TO CONTROL DECKS']
    );
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 4.8),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    backdrop.position.set(0, 4.8, -4.4);
    g.add(backdrop);

    // Towering Speaker Stacks
    [-5.5, 5.5].forEach((sx) => {
      const stack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.8, 2.0), darkSteel);
      stack.position.set(sx, 3.6, -2.2);
      stack.castShadow = true;
      g.add(stack);
      [2.2, 3.8, 5.4].forEach((wy) => {
        const cone = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.72, 16),
          new THREE.MeshBasicMaterial({ color: '#34d399', side: THREE.DoubleSide })
        );
        cone.position.set(sx, wy, -1.16);
        g.add(cone);
      });
    });

    // Live animated 3D Equalizer Columns behind DJ table!
    for (let i = 0; i < 9; i += 1) {
      const barMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#34d399' : '#38bdf8',
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.35), barMat);
      bar.position.set((i - 4) * 0.95, 2.4, -3.5);
      g.add(bar);
      refs.eqBars.push(bar);
    }

    // Sweeping Sky Spotlights
    [-4.5, 4.5].forEach((lx) => {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.8, 16, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: lx < 0 ? '#34d399' : '#38bdf8',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      beam.position.set(lx, 9.2, -3.2);
      g.add(beam);
      refs.stageSpotlights.push(beam);
    });
  } else if (id === 'games') {
    // 3D Neon Arcade Pavilion lined with physical glowing arcade cabinets!
    const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 4.2, 8), darkSteel);
    towerBase.position.set(0, 2.1, -3.4);
    towerBase.castShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.2, 3.8, 8),
      new THREE.MeshStandardMaterial({ color: '#b9382c', roughness: 0.65, flatShading: true })
    );
    roof.position.set(0, 6.0, -3.4);
    roof.castShadow = true;
    const topBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshBasicMaterial({ color: '#fb923c' })
    );
    topBeacon.position.set(0, 8.7, -3.4);
    g.add(towerBase, roof, topBeacon);

    // 4 Glowing Physical Arcade Cabinets fanning out front!
    const cabColors = ['#fb923c', '#38bdf8', '#f472b6', '#4ade80'];
    [-4.6, -1.6, 1.6, 4.6].forEach((cx, i) => {
      const cab = new THREE.Group();
      cab.position.set(cx, 0, i === 0 || i === 3 ? 0.6 : -0.2);
      cab.rotation.y = (i - 1.5) * -0.2;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.55, 1.15), darkSteel);
      body.position.y = 1.28;
      body.castShadow = true;
      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(1.02, 0.78),
        new THREE.MeshBasicMaterial({ color: cabColors[i] })
      );
      scr.position.set(0, 1.68, 0.59);
      const marq = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.34, 0.16),
        new THREE.MeshBasicMaterial({ color: cabColors[i] })
      );
      marq.position.set(0, 2.38, 0.55);
      cab.add(body, scr, marq);
      g.add(cab);
    });
  } else if (id === 'shop') {
    // 3D Open-Air Boutique Showcase with 3 SPINNING HERO MANNEQUINS!
    const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.65, 5.2), darkSteel);
    podiumBase.position.set(0, 0.32, -1.2);
    podiumBase.receiveShadow = true;
    const signTex = createVrScreenTexture(
      'STYLE SHOP',
      'Avatar frames, outfits & buddies',
      '#22d3ee',
      '#0b2238',
      '#10182b',
      ['✦ LIVE 3D MANNEQUIN SHOWCASE', '✦ PRESS [E] TO TRY & BUY']
    );
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 3.6),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    board.position.set(0, 4.9, -3.5);
    g.add(podiumBase, board);

    const sampleOutfits: WorldOutfitId[] = ['knight', 'mage', 'bard'];
    [-3.4, 0, 3.4].forEach((mx, i) => {
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.3, 0.38, 16),
        new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.5 })
      );
      stand.position.set(mx, 0.84, -0.7);
      const mannequin = buildStylizedHero(sampleOutfits[i], shadowTex);
      mannequin.root.position.set(mx, 1.04, -0.7);
      mannequin.root.scale.setScalar(0.95);
      g.add(stand, mannequin.root);
      refs.displayMannequins.push(mannequin.root);
    });
  } else if (id === 'quests') {
    // Giant 3D Guild Quest Noticeboard + Glowing Treasure Chests!
    const boardTex = createVrScreenTexture(
      'QUEST BOARD',
      'Earn VCoins & Daily Streaks',
      '#facc15',
      '#362511',
      '#1b130a',
      ['★ COLLECT 12 VALLEY STARS', '★ CLEAR 4 STUNT RAMP RINGS', '★ PRESS [E] FOR ALL QUESTS']
    );
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.2, 0.55), woodMat);
    boardFrame.position.set(0, 3.6, -2.4);
    boardFrame.castShadow = true;
    const boardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 4.4),
      new THREE.MeshBasicMaterial({ map: boardTex })
    );
    boardFace.position.set(0, 3.6, -2.1);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.2, 7), woodMat);
    postL.position.set(-4.6, 3.1, -2.4);
    const postR = postL.clone();
    postR.position.x = 4.6;
    g.add(boardFrame, boardFace, postL, postR);

    // 2 Glowing Golden Treasure Chests
    [-2.8, 2.8].forEach((cx) => {
      const chest = new THREE.Group();
      chest.position.set(cx, 0, 0.6);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 1.05), woodMat);
      box.position.y = 0.48;
      box.castShadow = true;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.16, 1.1),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.7 })
      );
      trim.position.y = 0.85;
      chest.add(box, trim);
      g.add(chest);
    });
  } else if (id === 'explore') {
    // 3D Semi-Circle of Floating Holographic Pulse Screens!
    const titles = ['TOP DROPS', 'PULSE LIVE', 'COMMUNITY'];
    const colors = ['#fb7185', '#f472b6', '#38bdf8'];
    [-4.2, 0, 4.2].forEach((px, i) => {
      const tex = createVrScreenTexture(
        titles[i],
        'Scroll live clips in VR space',
        colors[i],
        '#2e1227',
        '#141226',
        ['♥ TRENDING NOW', '▸ PRESS [E] TO EXPLORE']
      );
      const frame = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 5.2),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
      );
      frame.position.set(px, 3.8, i === 1 ? -3.0 : -1.5);
      frame.rotation.y = (i - 1) * -0.45;
      g.add(frame);
    });
  } else {
    // 3D Voice Plaza Amphitheater with pulsing holographic voice core!
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.45, 1),
      new THREE.MeshStandardMaterial({
        color: '#60a5fa',
        emissive: '#38bdf8',
        emissiveIntensity: 1.4,
        wireframe: true,
      })
    );
    core.position.set(0, 3.4, -1.2);
    refs.voiceCore = core;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.1, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#4ade80' })
    );
    halo.position.set(0, 3.4, -1.2);
    halo.rotation.x = Math.PI / 2.2;
    refs.holoRings.push(halo);
    g.add(core, halo);
    // Circular amphitheater stone benches
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 3 - 0.5) * Math.PI * 0.9;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.9), darkSteel);
      bench.position.set(Math.sin(a) * 4.2, 0.28, -1.2 + Math.cos(a) * 3.6);
      bench.rotation.y = a;
      g.add(bench);
    }
  }

  return g;
}
