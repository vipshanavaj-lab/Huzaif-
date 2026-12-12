import * as THREE from 'three';
import { TextureLibrary } from './textures';

export interface StoryNpcRig {
  missionId: string;
  name: string;
  role: string;
  group: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  marker: THREE.Mesh;
  x: number;
  z: number;
}

let cachedFallbackShadowMap: THREE.CanvasTexture | null = null;
function getContactShadowTexture(textures?: TextureLibrary): THREE.Texture {
  if (textures?.contactShadowMap) return textures.contactShadowMap;
  if (cachedFallbackShadowMap) return cachedFallbackShadowMap;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  cachedFallbackShadowMap = new THREE.CanvasTexture(c);
  return cachedFallbackShadowMap;
}

export function buildStoryNpc(
  missionId: string,
  name: string,
  role: string,
  x: number,
  z: number,
  yaw: number,
  accentColor: string,
  textures?: TextureLibrary
): StoryNpcRig {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;

  const col = new THREE.Color(accentColor);

  // Soft contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(textures),
      transparent: true,
      depthWrite: false,
      opacity: 0.54,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  group.add(shadow);

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x162138,
    map: textures?.fabricWeaveMap ?? null,
    normalMap: textures?.fabricNormalMap ?? null,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.52,
    metalness: 0.24,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 1.05,
    roughness: 0.24,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.42,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    map: textures?.fabricWeaveMap ?? null,
    roughness: 0.74,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.62,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x0b101b,
    roughness: 0.85,
  });

  // Proportional Legs + Multi-part Tech Sneakers
  const thighGeo = new THREE.CapsuleGeometry(0.088, 0.54, 6, 12);
  const shoeUpperGeo = new THREE.BoxGeometry(0.175, 0.095, 0.27);
  const shoeSoleGeo = new THREE.BoxGeometry(0.185, 0.036, 0.29);
  [-0.14, 0.14].forEach((lx) => {
    const leg = new THREE.Mesh(thighGeo, pantsMat);
    leg.position.set(lx, 0.42, 0);
    leg.castShadow = true;
    group.add(leg);

    const shoe = new THREE.Mesh(shoeUpperGeo, trimMat);
    shoe.position.set(lx, 0.07, 0.035);
    const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
    sole.position.set(lx, 0.018, 0.038);
    group.add(shoe, sole);
  });

  // Tailored Cyber-Coat Torso + Chest Conduit Seam + Belt
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.265, 0.235, 0.74, 16),
    coatMat
  );
  torso.scale.set(1.08, 1, 0.72);
  torso.position.y = 1.16;
  torso.castShadow = true;
  group.add(torso);

  const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.06), pantsMat);
  chestPanel.position.set(0, 1.18, 0.165);
  group.add(chestPanel);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.07, 0.36), trimMat);
  belt.position.y = 0.83;
  group.add(belt);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.042, 10, 20),
    trimMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.5;
  group.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 10), skinMat);
  neck.position.y = 1.56;
  group.add(neck);

  // Shoulder-Pivoted Articulated Arms + Cuffs + Hands
  const armGeo = new THREE.CapsuleGeometry(0.072, 0.44, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const buildStoryArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 1.44, 0);
    const sleeve = new THREE.Mesh(armGeo, coatMat);
    sleeve.position.y = -0.25;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.074, 0.045, 10), trimMat);
    cuff.position.y = -0.45;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.52;
    pivot.add(sleeve, cuff, hand);
    return pivot;
  };
  const leftArm = buildStoryArm(-1);
  const rightArm = buildStoryArm(1);
  group.add(leftArm, rightArm);

  // Sculpted Head + Hair + Curved Cyber-Visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), skinMat);
  head.position.y = 1.78;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.232, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 1.8, -0.02);
  group.add(hair);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.236, 0.11, 16, 1, true, -0.75, 1.5),
    trimMat
  );
  visor.position.set(0, 1.79, 0.02);
  group.add(visor);

  // Floating Story Quest Diamond
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.5,
    })
  );
  marker.position.y = 2.55;
  group.add(marker);

  return {
    missionId,
    name,
    role,
    group,
    head,
    leftArm,
    rightArm,
    marker,
    x,
    z,
  };
}

export type CitizenArchetype =
  | 'commuter'
  | 'student'
  | 'engineer'
  | 'jogger'
  | 'courier'
  | 'lounger';

export interface CitizenAppearance {
  archetype: CitizenArchetype;
  jacketColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  accentColor: number;
  hasBackpack?: boolean;
  hasCap?: boolean;
  hasVisor?: boolean;
  hasHolopad?: boolean;
  scale?: number;
}

export interface CitizenNpcRig {
  group: THREE.Group;
  torso: THREE.Mesh;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  holopad?: THREE.Mesh;
}

interface SharedCitizenGeo {
  torsoGeo: THREE.CylinderGeometry;
  hoodieGeo: THREE.CylinderGeometry;
  lapelGeo: THREE.BoxGeometry;
  beltGeo: THREE.BoxGeometry;
  neckGeo: THREE.CylinderGeometry;
  headGeo: THREE.SphereGeometry;
  hairShortGeo: THREE.SphereGeometry;
  hairBobGeo: THREE.SphereGeometry;
  capCrownGeo: THREE.SphereGeometry;
  capBrimGeo: THREE.BoxGeometry;
  visorGeo: THREE.CylinderGeometry;
  armGeo: THREE.CapsuleGeometry;
  cuffGeo: THREE.CylinderGeometry;
  handGeo: THREE.SphereGeometry;
  legGeo: THREE.CapsuleGeometry;
  shoeGeo: THREE.BoxGeometry;
  soleGeo: THREE.BoxGeometry;
  packGeo: THREE.BoxGeometry;
  briefcaseGeo: THREE.BoxGeometry;
  holopadGeo: THREE.BoxGeometry;
  shadowGeo: THREE.PlaneGeometry;
}

let sharedCitGeo: SharedCitizenGeo | null = null;
const citMatCache = new Map<string, THREE.MeshStandardMaterial>();

function getCitizenMat(
  key: string,
  hex: number,
  roughness = 0.6,
  metalness = 0.12,
  emissiveHex?: number,
  textures?: TextureLibrary,
  isFabric = false
): THREE.MeshStandardMaterial {
  const fullKey = `${key}_${hex}_${emissiveHex ?? 0}_${isFabric && textures ? 'f1' : 'f0'}`;
  let m = citMatCache.get(fullKey);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      map: isFabric ? textures?.fabricWeaveMap ?? null : null,
      normalMap: isFabric ? textures?.fabricNormalMap ?? null : null,
      normalScale: isFabric && textures ? new THREE.Vector2(0.35, 0.35) : new THREE.Vector2(1, 1),
      roughness,
      metalness,
      emissive: emissiveHex ?? 0x000000,
      emissiveIntensity: emissiveHex ? 0.95 : 0,
    });
    citMatCache.set(fullKey, m);
  }
  return m;
}

function getSharedCitizenGeo(): SharedCitizenGeo {
  if (sharedCitGeo) return sharedCitGeo;
  sharedCitGeo = {
    torsoGeo: new THREE.CylinderGeometry(0.23, 0.215, 0.64, 14),
    hoodieGeo: new THREE.CylinderGeometry(0.245, 0.235, 0.66, 14),
    lapelGeo: new THREE.BoxGeometry(0.14, 0.52, 0.05),
    beltGeo: new THREE.BoxGeometry(0.46, 0.055, 0.32),
    neckGeo: new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10),
    headGeo: new THREE.SphereGeometry(0.195, 14, 12),
    hairShortGeo: new THREE.SphereGeometry(0.206, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairBobGeo: new THREE.SphereGeometry(0.214, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.72),
    capCrownGeo: new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    capBrimGeo: new THREE.BoxGeometry(0.28, 0.038, 0.19),
    visorGeo: new THREE.CylinderGeometry(0.21, 0.21, 0.085, 12, 1, true, -0.72, 1.44),
    armGeo: new THREE.CapsuleGeometry(0.062, 0.42, 6, 10),
    cuffGeo: new THREE.CylinderGeometry(0.066, 0.064, 0.042, 10),
    handGeo: new THREE.SphereGeometry(0.058, 10, 8),
    legGeo: new THREE.CapsuleGeometry(0.078, 0.5, 6, 10),
    shoeGeo: new THREE.BoxGeometry(0.145, 0.082, 0.245),
    soleGeo: new THREE.BoxGeometry(0.155, 0.03, 0.26),
    packGeo: new THREE.BoxGeometry(0.32, 0.38, 0.14),
    briefcaseGeo: new THREE.BoxGeometry(0.08, 0.26, 0.34),
    holopadGeo: new THREE.BoxGeometry(0.22, 0.03, 0.3),
    shadowGeo: new THREE.PlaneGeometry(0.95, 0.95),
  };
  return sharedCitGeo;
}

export function buildCitizenNpc(
  app: CitizenAppearance,
  textures?: TextureLibrary
): CitizenNpcRig {
  const g = getSharedCitizenGeo();
  const group = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(textures),
    transparent: true,
    depthWrite: false,
    opacity: 0.48,
  });
  const shadow = new THREE.Mesh(g.shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  const jacketMat = getCitizenMat('j', app.jacketColor, 0.58, 0.16, undefined, textures, true);
  const pantsMat = getCitizenMat('p', app.pantsColor, 0.74, 0.06, undefined, textures, true);
  const skinMat = getCitizenMat('s', app.skinColor, 0.46, 0.02);
  const hairMat = getCitizenMat('h', app.hairColor, 0.72, 0.06);
  const accentMat = getCitizenMat('a', app.accentColor, 0.32, 0.24, app.accentColor);
  const soleMat = getCitizenMat('sl', 0x0b1120, 0.85, 0.08);
  const packMat = getCitizenMat(
    'pk',
    app.archetype === 'courier' ? app.accentColor : 0x1e293b,
    0.52,
    0.22
  );

  const isHoodie = app.archetype === 'student' || app.archetype === 'jogger';
  const torso = new THREE.Mesh(isHoodie ? g.hoodieGeo : g.torsoGeo, jacketMat);
  torso.scale.set(1.06, 1, 0.72);
  torso.position.y = 1.07;
  torso.castShadow = true;
  group.add(torso);

  const lapel = new THREE.Mesh(g.lapelGeo, pantsMat);
  lapel.position.set(0, 1.08, 0.15);
  group.add(lapel);

  const belt = new THREE.Mesh(g.beltGeo, soleMat);
  belt.position.set(0, 0.77, 0);
  group.add(belt);

  const neck = new THREE.Mesh(g.neckGeo, skinMat);
  neck.position.set(0, 1.43, 0);
  group.add(neck);

  if (app.hasBackpack) {
    const pack = new THREE.Mesh(g.packGeo, packMat);
    pack.position.set(0, 1.11, -0.19);
    group.add(pack);
  }

  const head = new THREE.Mesh(g.headGeo, skinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  group.add(head);

  if (app.hasCap) {
    const cap = new THREE.Mesh(g.capCrownGeo, accentMat);
    cap.position.y = 1.65;
    group.add(cap);
    const brim = new THREE.Mesh(g.capBrimGeo, accentMat);
    brim.position.set(0, 1.66, 0.17);
    group.add(brim);
  } else {
    const hair = new THREE.Mesh(
      app.archetype === 'commuter' ? g.hairBobGeo : g.hairShortGeo,
      hairMat
    );
    hair.position.set(0, 1.64, -0.02);
    group.add(hair);
  }

  if (app.hasVisor) {
    const visor = new THREE.Mesh(g.visorGeo, accentMat);
    visor.position.set(0, 1.63, 0.01);
    group.add(visor);
  }

  // Shoulder-pivoted arms so swinging rotates naturally around shoulder joint
  const createArmPivot = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.305, 1.33, 0);
    const sleeve = new THREE.Mesh(g.armGeo, jacketMat);
    sleeve.position.y = -0.24;
    const cuff = new THREE.Mesh(g.cuffGeo, accentMat);
    cuff.position.y = -0.44;
    const hand = new THREE.Mesh(g.handGeo, skinMat);
    hand.position.y = -0.5;
    pivot.add(sleeve, cuff, hand);
    return pivot;
  };
  const leftArm = createArmPivot(-1);
  const rightArm = createArmPivot(1);
  group.add(leftArm, rightArm);

  if (app.archetype === 'commuter' && !app.hasBackpack) {
    const briefcase = new THREE.Mesh(g.briefcaseGeo, packMat);
    briefcase.position.set(0, -0.56, 0.04);
    rightArm.add(briefcase);
  }

  let holopad: THREE.Mesh | undefined;
  if (app.hasHolopad) {
    holopad = new THREE.Mesh(g.holopadGeo, accentMat);
    holopad.position.set(0, -0.5, 0.16);
    holopad.rotation.x = -0.35;
    rightArm.add(holopad);
  }

  // Hip-pivoted legs so walking & seated poses swing naturally from the hip joint
  const createLegPivot = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.72, 0);
    const legMesh = new THREE.Mesh(g.legGeo, pantsMat);
    legMesh.position.y = -0.32;
    const shoe = new THREE.Mesh(g.shoeGeo, accentMat);
    shoe.position.set(0, -0.65, 0.04);
    const sole = new THREE.Mesh(g.soleGeo, soleMat);
    sole.position.set(0, -0.7, 0.045);
    pivot.add(legMesh, shoe, sole);
    return pivot;
  };
  const leftLeg = createLegPivot(-1);
  const rightLeg = createLegPivot(1);
  group.add(leftLeg, rightLeg);

  if (app.scale && app.scale !== 1) {
    group.scale.setScalar(app.scale);
  }

  return {
    group,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    holopad,
  };
}
