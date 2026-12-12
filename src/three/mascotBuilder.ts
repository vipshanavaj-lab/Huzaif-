import * as THREE from 'three';
import { OutfitSpec } from '../types/game';
import { TextureLibrary } from './textures';

export interface MascotRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  jacketMaterials: THREE.MeshStandardMaterial[];
  trimPrimaryMaterials: THREE.MeshStandardMaterial[];
  trimSecondaryMaterials: THREE.MeshStandardMaterial[];
  applyOutfit: (outfit: OutfitSpec) => void;
}

/**
 * Builds the official Optimum Mascot as an articulated 3D character rig:
 * - White rounded head with soft lavender underside tint & cute smile
 * - Wide curved light-periwinkle ski-goggle visor with dark strap & Optimum infinity symbol
 * - Dark tech jacket with cyan collar/sleeve stripes & neon lime pocket/cuff accents
 * - Articulated arms & legs for walking, running, jumping, and driving
 */
export function buildOptimumMascot(
  textures: TextureLibrary,
  initialOutfit: OutfitSpec
): MascotRig {
  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.02
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials
  const headWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6ff,
    roughness: 0.34,
    metalness: 0.04,
  });
  const headShadowTintMat = new THREE.MeshStandardMaterial({
    color: 0xbcc4f5,
    roughness: 0.42,
    metalness: 0.04,
  });
  const darkStrapMat = new THREE.MeshStandardMaterial({
    color: 0x141824,
    roughness: 0.48,
    metalness: 0.25,
  });
  const visorLensMat = new THREE.MeshPhysicalMaterial({
    map: textures.visorFaceMap,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    emissive: 0x26325e,
    emissiveIntensity: 0.24,
    envMapIntensity: 1.35,
  });

  const jacketMat = new THREE.MeshStandardMaterial({
    color: initialOutfit.jacketColor,
    map: textures.fabricWeaveMap,
    normalMap: textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.56,
    metalness: 0.16,
  });
  const innerTeeMat = new THREE.MeshStandardMaterial({
    color: 0x252c3f,
    map: textures.fabricWeaveMap,
    roughness: 0.72,
    metalness: 0.06,
  });
  const trimPrimaryMat = new THREE.MeshStandardMaterial({
    color: initialOutfit.trimPrimary,
    roughness: 0.24,
    metalness: 0.42,
    emissive: initialOutfit.trimPrimary,
    emissiveIntensity: 0.52,
  });
  const trimSecondaryMat = new THREE.MeshStandardMaterial({
    color: initialOutfit.trimSecondary,
    roughness: 0.24,
    metalness: 0.42,
    emissive: initialOutfit.trimSecondary,
    emissiveIntensity: 0.6,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x121722,
    map: textures.fabricWeaveMap,
    normalMap: textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.72,
    metalness: 0.08,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff,
    roughness: 0.34,
    metalness: 0.14,
  });
  const rubberOutsoleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
    metalness: 0.08,
  });

  // --- LEGS (pivot at hip y = 0.78) ---
  const createLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.19, 0.78, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.118, 0.34, 8, 14),
      pantsMat
    );
    thigh.position.y = -0.27;
    thigh.castShadow = true;
    hip.add(thigh);

    // Subtle articulated cargo/knee seam panel
    const kneePad = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.13, 0.06),
      innerTeeMat
    );
    kneePad.position.set(0, -0.34, 0.1);
    hip.add(kneePad);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.31),
      shoeMat
    );
    shoe.position.set(0, -0.68, 0.04);
    hip.add(shoe);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      shoeMat
    );
    toeCap.scale.set(0.98, 0.65, 1.05);
    toeCap.position.set(0, -0.7, 0.17);
    hip.add(toeCap);

    // Shoe tongue & dark lace straps
    const tongue = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.07, 0.14),
      darkStrapMat
    );
    tongue.position.set(0, -0.61, 0.11);
    tongue.rotation.x = 0.4;
    hip.add(tongue);

    const heelAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.232, 0.095, 0.085),
      trimSecondaryMat
    );
    heelAccent.position.set(0, -0.68, -0.09);
    hip.add(heelAccent);

    const midsole = new THREE.Mesh(
      new THREE.BoxGeometry(0.236, 0.045, 0.38),
      trimPrimaryMat
    );
    midsole.position.set(0, -0.745, 0.07);
    hip.add(midsole);

    const outsole = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.025, 0.39),
      rubberOutsoleMat
    );
    outsole.position.set(0, -0.772, 0.07);
    hip.add(outsole);

    return hip;
  };

  const leftLegPivot = createLeg(-1);
  const rightLegPivot = createLeg(1);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // --- TORSO (dark bomber jacket + cyan collar + ribbed hem + neon lime pockets + back emblem) ---
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.31, 0.68, 20),
    jacketMat
  );
  torso.position.y = 1.1;
  torso.scale.set(1.08, 1, 0.84);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Ribbed bomber jacket waist hem & shoulder seam bolsters
  const waistRib = new THREE.Mesh(
    new THREE.CylinderGeometry(0.316, 0.312, 0.085, 20),
    innerTeeMat
  );
  waistRib.scale.set(1.09, 1, 0.85);
  waistRib.position.y = 0.785;
  bodyGroup.add(waistRib);

  [-0.27, 0.27].forEach((sx) => {
    const shoulderPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      jacketMat
    );
    shoulderPad.scale.set(0.95, 0.68, 1.15);
    shoulderPad.position.set(sx, 1.37, 0);
    bodyGroup.add(shoulderPad);
  });

  // Inner front shirt panel
  const frontPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.62, 0.08),
    innerTeeMat
  );
  frontPanel.position.set(0, 1.09, 0.23);
  bodyGroup.add(frontPanel);

  // Vertical jacket zipper trim
  [-0.13, 0.13].forEach((x) => {
    const zip = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.6, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.78 })
    );
    zip.position.set(x, 1.09, 0.255);
    bodyGroup.add(zip);
  });

  // Cyan high collar & shoulder piping
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.045, 10, 24, Math.PI * 1.45),
    trimPrimaryMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 1.43, -0.02);
  bodyGroup.add(collar);

  // Lime-green angled pocket stripes on front jacket
  [-0.22, 0.22].forEach((x, idx) => {
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.16, 0.04),
      trimSecondaryMat
    );
    pocket.position.set(x, 0.88, 0.23);
    pocket.rotation.z = idx === 0 ? 0.55 : -0.55;
    bodyGroup.add(pocket);
  });

  // Official Optimum Logo plate on the back of the jacket
  const backEmblem = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.32),
    new THREE.MeshBasicMaterial({ map: textures.optimumLogoMap })
  );
  backEmblem.position.set(0, 1.14, -0.27);
  backEmblem.rotation.y = Math.PI;
  bodyGroup.add(backEmblem);

  // --- ARMS (pivot at shoulders y = 1.35) ---
  const createArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.37, 1.34, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.096, 0.34, 8, 14),
      jacketMat
    );
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    // Cyan sleeve stripe
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.28, 0.04),
      trimPrimaryMat
    );
    stripe.position.set(side * 0.09, -0.18, 0);
    shoulder.add(stripe);

    // Lime-green wrist cuff
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.09, 0.055, 12),
      trimSecondaryMat
    );
    cuff.position.y = -0.39;
    shoulder.add(cuff);

    // White hand
    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 12),
      headWhiteMat
    );
    hand.position.y = -0.47;
    hand.castShadow = false;
    shoulder.add(hand);

    return shoulder;
  };

  const leftArmPivot = createArm(-1);
  const rightArmPivot = createArm(1);
  bodyGroup.add(leftArmPivot, rightArmPivot);

  // --- HEAD (White rounded mascot head, periwinkle-blue visor with black Optimum symbol, cute smile) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.84, 0);
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 24),
    headWhiteMat
  );
  headMesh.scale.set(1.06, 0.98, 0.98);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Subtle lower-face lavender-blue cheek shadow bowl
  const lowerShade = new THREE.Mesh(
    new THREE.SphereGeometry(0.422, 20, 16, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38),
    headShadowTintMat
  );
  lowerShade.scale.set(1.06, 0.98, 0.98);
  headGroup.add(lowerShade);

  // Dark goggle strap wrapping smoothly around the head
  const strap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.448, 0.448, 0.15, 28, 1, false),
    darkStrapMat
  );
  strap.scale.set(1.04, 1, 0.96);
  strap.position.y = 0.045;
  headGroup.add(strap);

  // Sculpted side strap clips
  [-1, 1].forEach((side) => {
    const clip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.19, 0.14),
      trimPrimaryMat
    );
    clip.position.set(side * 0.44, 0.045, 0.06);
    headGroup.add(clip);
  });

  // Curved 3D ski-goggle frame (wraps naturally around front of head)
  const visorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x121622,
    roughness: 0.42,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });
  const visorFrameArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.468, 0.468, 0.34, 24, 1, true, -0.82, 1.64),
    visorFrameMat
  );
  visorFrameArc.scale.set(1.06, 1, 0.99);
  visorFrameArc.position.set(0, 0.045, 0.03);
  headGroup.add(visorFrameArc);

  // Curved brow & lower goggle rim caps
  [-0.165, 0.165].forEach((ry) => {
    const rimBar = new THREE.Mesh(
      new THREE.TorusGeometry(0.468, 0.024, 8, 22, 1.64),
      darkStrapMat
    );
    rimBar.rotation.x = Math.PI / 2;
    rimBar.rotation.z = Math.PI * 0.5 - 0.82;
    rimBar.scale.set(1.06, 0.99, 1);
    rimBar.position.set(0, 0.045 + ry, 0.03);
    headGroup.add(rimBar);
  });

  // Curved goggle lens surface carrying the Optimum infinity symbol
  const visorLensGeo = new THREE.CylinderGeometry(0.478, 0.478, 0.285, 24, 1, true, -0.74, 1.48);
  const visorLens = new THREE.Mesh(visorLensGeo, visorLensMat);
  visorLens.scale.set(1.055, 1, 1.0);
  visorLens.position.set(0, 0.045, 0.038);
  headGroup.add(visorLens);

  // Cute smile arc on lower face
  const smileGeo = new THREE.TorusGeometry(0.065, 0.015, 8, 16, Math.PI * 0.85);
  const smile = new THREE.Mesh(smileGeo, darkStrapMat);
  smile.position.set(0, -0.22, 0.395);
  smile.rotation.z = Math.PI * 1.07;
  headGroup.add(smile);

  const applyOutfit = (outfit: OutfitSpec) => {
    jacketMat.color.setHex(outfit.jacketColor);
    trimPrimaryMat.color.setHex(outfit.trimPrimary);
    trimPrimaryMat.emissive.setHex(outfit.trimPrimary);
    trimSecondaryMat.color.setHex(outfit.trimSecondary);
    trimSecondaryMat.emissive.setHex(outfit.trimSecondary);
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    jacketMaterials: [jacketMat],
    trimPrimaryMaterials: [trimPrimaryMat],
    trimSecondaryMaterials: [trimSecondaryMat],
    applyOutfit,
  };
}

export type MascotAnimMode = 'idle' | 'walk' | 'run' | 'jump' | 'drive' | 'sit' | 'dance';

export type DanceStyleId = 'none' | 'edm' | 'freestyle' | 'robot' | 'hiphop' | 'party';

export interface MascotLocomotionState {
  stridePhase: number;
  moveSpeed: number;
  velY: number;
}

export function updateMascotAnimation(
  rig: MascotRig,
  mode: MascotAnimMode,
  time: number,
  dt: number,
  steerInput = 0,
  isBike = false,
  throttleInput = 0,
  turnBank = 0,
  landingCompression = 0,
  danceStyle: DanceStyleId = 'edm',
  beatPulse = 0.5,
  locomotion?: MascotLocomotionState
) {
  const damp = (cur: number, target: number, speed = 14) =>
    THREE.MathUtils.damp(cur, target, speed, dt);

  // Subtle squash-and-stretch landing recovery (keeps mascot proportions authentic)
  const clampedComp = THREE.MathUtils.clamp(landingCompression, 0, 0.14);
  const scaleYTarget = 1 - clampedComp;
  const scaleXZTarget = 1 + clampedComp * 0.55;
  rig.bodyGroup.scale.y = damp(rig.bodyGroup.scale.y, scaleYTarget, 16);
  rig.bodyGroup.scale.x = damp(rig.bodyGroup.scale.x, scaleXZTarget, 16);
  rig.bodyGroup.scale.z = damp(rig.bodyGroup.scale.z, scaleXZTarget, 16);

  if (mode === 'dance' && danceStyle !== 'none') {
    // `time` is beat count synced to the 126 BPM song clock (1.0 per quarter-note kick beat)
    const b = time;
    const p = b * Math.PI * 2;
    const halfP = b * Math.PI;
    const barP = b * Math.PI * 0.5;
    const kick = Math.pow(Math.max(0, Math.cos(p * 0.5)), 2);

    if (danceStyle === 'edm') {
      const bounce = kick * (0.14 + beatPulse * 0.1);
      rig.bodyGroup.position.x = damp(rig.bodyGroup.position.x, 0, 14);
      rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, bounce, 20);
      rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, -0.06 - kick * 0.08, 16);
      rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, Math.sin(halfP) * 0.24, 14);
      rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, Math.sin(halfP) * 0.09, 14);

      rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, Math.sin(halfP) * 0.44, 18);
      rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -Math.sin(halfP) * 0.44, 18);
      rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -2.42 + Math.sin(p) * 0.38, 20);
      rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -2.42 + Math.cos(p) * 0.38, 20);
      rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, -0.34 - Math.abs(Math.sin(halfP)) * 0.28, 16);
      rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, 0.34 + Math.abs(Math.sin(halfP)) * 0.28, 16);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, kick * 0.22 - 0.04, 18);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, Math.sin(halfP) * 0.18, 14);
      rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 14);
      return;
    }

    if (danceStyle === 'freestyle') {
      const groove = Math.abs(Math.sin(p)) * (0.08 + beatPulse * 0.04);
      rig.bodyGroup.position.x = damp(rig.bodyGroup.position.x, Math.sin(barP) * 0.08, 12);
      rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, -0.03 + groove, 16);
      rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.06 + Math.sin(p) * 0.06, 12);
      rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, Math.sin(halfP) * 0.44, 12);
      rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, Math.sin(barP) * 0.16, 12);

      rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, Math.sin(halfP) * 0.48, 14);
      rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -Math.sin(halfP) * 0.48, 14);
      rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -1.35 + Math.sin(halfP) * 0.95, 14);
      rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -1.35 - Math.sin(halfP) * 0.95, 14);
      rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, -0.35 + Math.cos(barP) * 0.28, 14);
      rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, 0.35 - Math.cos(barP) * 0.28, 14);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, Math.sin(p) * 0.12, 12);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, Math.cos(halfP) * 0.26, 12);
      rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, -Math.sin(barP) * 0.1, 12);
      return;
    }

    if (danceStyle === 'robot') {
      const step = Math.floor(b * 2);
      const pose = ((step % 8) + 8) % 8;
      const snap = 28;
      rig.bodyGroup.position.x = damp(rig.bodyGroup.position.x, 0, snap);
      rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, pose % 2 === 0 ? 0.04 : -0.02, snap);
      rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, pose % 4 === 0 ? 0.09 : -0.03, snap);
      rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, ((pose % 4) - 1.5) * 0.24, snap);
      rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, pose % 4 === 2 ? 0.12 : pose % 4 === 3 ? -0.12 : 0, snap);

      rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, pose % 2 === 0 ? -0.24 : 0.2, snap);
      rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, pose % 2 === 0 ? 0.2 : -0.24, snap);
      rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, pose % 2 === 0 ? -1.56 : -0.42, snap);
      rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, pose % 2 === 1 ? -1.56 : -2.35, snap);
      rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, pose % 4 === 1 ? -0.92 : -0.12, snap);
      rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, pose % 4 === 3 ? 0.92 : 0.12, snap);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, pose % 2 === 0 ? 0.12 : -0.08, snap);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, ((pose % 3) - 1) * 0.44, snap);
      rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, pose % 4 === 1 ? 0.14 : pose % 4 === 3 ? -0.14 : 0, snap);
      return;
    }

    if (danceStyle === 'hiphop') {
      const dip = -0.1 + (1 - kick) * (0.09 + beatPulse * 0.04);
      rig.bodyGroup.position.x = damp(rig.bodyGroup.position.x, 0, 14);
      rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, dip, 20);
      rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.16 + kick * 0.14, 16);
      rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, Math.sin(halfP) * 0.26, 14);
      rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, Math.sin(halfP) * 0.14, 14);

      rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, -0.22 + Math.sin(halfP) * 0.34, 16);
      rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -0.22 - Math.sin(halfP) * 0.34, 16);
      rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -1.12 - Math.max(0, Math.sin(halfP)) * 0.72, 18);
      rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -1.12 - Math.max(0, -Math.sin(halfP)) * 0.72, 18);
      rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, Math.cos(halfP) * 0.3, 16);
      rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, -Math.cos(halfP) * 0.3, 16);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, 0.26 * kick, 18);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, -Math.sin(halfP) * 0.16, 14);
      rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, Math.sin(halfP) * 0.08, 14);
      return;
    }

    // 'party' — Joyful side-step, overhead claps & crowd cheer
    const clapPhase = Math.sin(p);
    const partyHop = Math.abs(Math.sin(p)) * (0.1 + beatPulse * 0.06);
    rig.bodyGroup.position.x = damp(rig.bodyGroup.position.x, Math.sin(halfP) * 0.14, 14);
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, partyHop, 18);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, -0.04, 14);
    rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, Math.sin(halfP) * 0.22, 14);
    rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, Math.sin(halfP) * 0.18, 14);

    rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, Math.sin(halfP) * 0.36, 16);
    rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -Math.sin(halfP) * 0.36, 16);
    rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -1.95 - clapPhase * 0.34, 18);
    rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -1.95 - clapPhase * 0.34, 18);
    rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, clapPhase > 0 ? 0.22 : -0.72, 18);
    rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, clapPhase > 0 ? -0.22 : 0.72, 18);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, Math.sin(p) * 0.1, 14);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, Math.sin(halfP) * 0.22, 14);
    rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, -Math.sin(halfP) * 0.14, 14);
    return;
  }

  rig.bodyGroup.position.x = damp(rig.bodyGroup.position.x, 0, 14);
  rig.headGroup.rotation.z = damp(rig.headGroup.rotation.z, 0, 12);

  if (mode === 'sit') {
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, -0.32, 14);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.04, 12);
    rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, 0, 12);
    rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, 0, 12);
    rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, -1.42, 14);
    rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -1.42, 14);
    rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -0.82, 12);
    rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -0.82, 12);
    rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, 0.12, 12);
    rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, -0.12, 12);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.04, 8);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, Math.sin(time * 0.6) * 0.08, 6);
    return;
  }

  if (mode === 'drive') {
    rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, 0, 14);
    if (isBike) {
      // Authentic sport-motorcycle riding posture: tucked forward, wide handlebar grip, tucked pegs
      const speedTuck = Math.max(0, throttleInput) * 0.14;
      rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, -0.32, 16);
      rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.28 + speedTuck, 12);
      rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, -steerInput * 0.14, 12);
      rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, -0.78, 14);
      rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -0.78, 14);
      rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -1.28 + steerInput * 0.22, 14);
      rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -1.28 - steerInput * 0.22, 14);
      rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, -0.26, 14);
      rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, 0.26, 14);
      rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.18 - speedTuck * 0.5, 12);
      rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, steerInput * 0.3, 10);
      return;
    }

    // Seated car driving pose with steering wheel lean & head glance
    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, -0.35, 16);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, 0.1, 14);
    rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, 0, 12);
    rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, -1.25, 14);
    rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -1.25, 14);
    rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -1.1 + steerInput * 0.18, 14);
    rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -1.1 - steerInput * 0.18, 14);
    rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, -0.18, 14);
    rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, 0.18, 14);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -0.05, 12);
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, steerInput * 0.24, 10);
    return;
  }

  if (mode === 'jump') {
    const velY = locomotion?.velY ?? 0;
    const airFrac = THREE.MathUtils.clamp(velY / 9.2, -1, 1);
    const bankRoll = THREE.MathUtils.clamp(turnBank * 0.14, -0.18, 0.18);
    // Smoothly morph pose from upward takeoff push -> midair poise -> landing preparation
    const riseBlend = THREE.MathUtils.clamp((airFrac + 0.25) / 1.25, 0, 1);
    const bodyPitch = THREE.MathUtils.lerp(0.18, 0.04, riseBlend);
    const leftLegTarget = THREE.MathUtils.lerp(-0.42, -0.68, riseBlend);
    const rightLegTarget = THREE.MathUtils.lerp(0.18, 0.44, riseBlend);
    const armLiftTarget = THREE.MathUtils.lerp(-1.42, -2.18, riseBlend);
    const armSpreadTarget = THREE.MathUtils.lerp(0.46, 0.28, riseBlend);

    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, riseBlend * 0.04, 14);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, bodyPitch, 11);
    rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, 0, 10);
    rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, bankRoll, 10);
    rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, leftLegTarget, 12);
    rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, rightLegTarget, 12);
    rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, armLiftTarget, 12);
    rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, armLiftTarget, 12);
    rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, armSpreadTarget, 12);
    rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, -armSpreadTarget, 12);
    rig.headGroup.rotation.x = damp(
      rig.headGroup.rotation.x,
      THREE.MathUtils.lerp(0.1, -0.12, riseBlend),
      10
    );
    rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, bankRoll * 0.7, 10);
    return;
  }

  if (mode === 'walk' || mode === 'run') {
    const isRun = mode === 'run';
    // Use distance-accumulated continuous stridePhase when provided (prevents phase jumps & foot sliding!)
    const phase = locomotion ? locomotion.stridePhase : time * (isRun ? 13.0 : 7.8);
    const speedNorm = locomotion
      ? THREE.MathUtils.clamp(locomotion.moveSpeed / 7.4, 0, 1.88)
      : isRun
      ? 1.85
      : 1.0;
    const runBlend = locomotion
      ? THREE.MathUtils.clamp((locomotion.moveSpeed - 7.0) / 6.6, 0, 1)
      : isRun
      ? 1
      : 0;
    const walkWeight = THREE.MathUtils.clamp(speedNorm, 0, 1);

    // Smooth stride amplitude proportional to real horizontal velocity so feet match ground travel
    const amp = THREE.MathUtils.lerp(0.64 * walkWeight, 0.98, runBlend);
    // Smooth cosine double-step bobbing (eliminates sharp V-cusps from Math.abs(Math.sin))
    const strideWave = 0.5 - 0.5 * Math.cos(phase * 2);
    const bounceAmp = THREE.MathUtils.lerp(0.044 * walkWeight, 0.105, runBlend);
    const landSink = -clampedComp * 0.38;
    const bob = strideWave * bounceAmp + landSink;

    const lean = THREE.MathUtils.lerp(0.085 * walkWeight, 0.22, runBlend);
    const twist = Math.sin(phase) * THREE.MathUtils.lerp(0.055 * walkWeight, 0.115, runBlend);
    const bankRoll = THREE.MathUtils.clamp(
      turnBank * THREE.MathUtils.lerp(0.1, 0.18, runBlend),
      -0.22,
      0.22
    );

    rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, bob, 18);
    rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, lean, 12);
    rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, twist, 14);
    rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, bankRoll, 11);

    const swing = Math.sin(phase) * amp;
    const armGain = THREE.MathUtils.lerp(0.86, 1.02, runBlend);
    const armOut = THREE.MathUtils.lerp(0.13, 0.19, runBlend);

    rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, swing, 22);
    rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, -swing, 22);
    rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, -swing * armGain, 22);
    rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, swing * armGain, 22);
    rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, armOut, 16);
    rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, -armOut, 16);
    rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, -lean * 0.56, 14);
    rig.headGroup.rotation.y = damp(
      rig.headGroup.rotation.y,
      -twist * 0.55 + bankRoll * 0.85,
      14
    );
    return;
  }

  // Idle breathing, smooth landing absorption & natural micro look
  const breath = Math.sin(time * 2.2) * 0.02 - clampedComp * 0.42;
  rig.bodyGroup.position.y = damp(rig.bodyGroup.position.y, breath, 12);
  rig.bodyGroup.rotation.x = damp(rig.bodyGroup.rotation.x, clampedComp * 0.45, 11);
  rig.bodyGroup.rotation.y = damp(rig.bodyGroup.rotation.y, Math.sin(time * 0.9) * 0.03, 9);
  rig.bodyGroup.rotation.z = damp(rig.bodyGroup.rotation.z, 0, 11);
  rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, -clampedComp * 0.85, 13);
  rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, clampedComp * 0.45, 13);
  rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, Math.sin(time * 2.2) * 0.04, 11);
  rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, -Math.sin(time * 2.2) * 0.04, 11);
  rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, 0.14, 11);
  rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, -0.14, 11);
  rig.headGroup.rotation.x = damp(rig.headGroup.rotation.x, Math.sin(time * 1.4) * 0.024, 9);
  rig.headGroup.rotation.y = damp(rig.headGroup.rotation.y, Math.sin(time * 0.7) * 0.1, 7);
}
