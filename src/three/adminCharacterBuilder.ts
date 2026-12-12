import * as THREE from 'three';
import type { TextureLibrary } from './textures';

export type FlashPoseMode =
  | 'sit_desk'
  | 'sit_car'
  | 'enter_car'
  | 'exit_car'
  | 'stand'
  | 'walk';

export interface AdminCharacterRig {
  root: THREE.Group;
  lowerBodyGroup: THREE.Group;
  upperBodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  backCape: THREE.Mesh;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  eyeLeft: THREE.Mesh;
  eyeRight: THREE.Mesh;
}

/**
 * Creates a sleek glowing white angled eye matching the exact curved almond silhouette
 * inside Flash's (Admin's) shadowed hood.
 */
function createGlowingEyeGeometry(side: -1 | 1): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  if (side === -1) {
    shape.moveTo(-0.072, 0.022);
    shape.quadraticCurveTo(-0.015, 0.014, 0.024, -0.014);
    shape.quadraticCurveTo(0.026, -0.026, 0.012, -0.028);
    shape.quadraticCurveTo(-0.032, -0.022, -0.068, 0.008);
    shape.quadraticCurveTo(-0.074, 0.017, -0.072, 0.022);
  } else {
    shape.moveTo(0.072, 0.022);
    shape.quadraticCurveTo(0.015, 0.014, -0.024, -0.014);
    shape.quadraticCurveTo(-0.026, -0.026, -0.012, -0.028);
    shape.quadraticCurveTo(0.032, -0.022, 0.068, 0.008);
    shape.quadraticCurveTo(0.074, 0.017, 0.072, 0.022);
  }
  return new THREE.ShapeGeometry(shape, 14);
}

/**
 * Builds the 3D sculpted hooded head geometry:
 * - Arched pointed cowl hood exterior framing the deep dark face cavity
 * - Deep pitch-black unlit shadow void head core (no human skin, nose, mouth, or hair)
 * - Two crisp glowing pure-white eyes floating within the hood shadow
 */
function createHoodShellGeometry(): THREE.BufferGeometry {
  const segU = 28;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const openHalfAngle = 0.62;
  const startAng = openHalfAngle;
  const endAng = Math.PI * 2 - openHalfAngle;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const crownProfile = Math.sin(v * Math.PI * 0.88);
    const radiusBase = 0.245 * (1 - 0.14 * Math.pow(v, 1.4)) + 0.068 * crownProfile;
    const y = -0.06 + v * 0.44 + Math.pow(v, 2.2) * 0.035;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = startAng + u * (endAng - startAng);
      const edgeProx = Math.min(u, 1 - u) * 2;
      const browForward = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.085 * (1 - edgeProx * 0.65);
      const peakLift = Math.pow(v, 2.6) * (1 - edgeProx * 0.55) * 0.055;
      const foldWave = Math.sin(theta * 5.0 + v * 3.0) * 0.008 * (1 - v * 0.6);

      const apexPinch = 1 - Math.pow(v, 3.0) * 0.92;
      const r = (radiusBase + foldWave) * apexPinch;

      const x = Math.sin(theta) * r * 0.96;
      const z = Math.cos(theta) * r * 1.08 + browForward;
      const finalY = y + peakLift;

      positions.push(x, finalY, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds Flash (the Admin NPC) as a fully articulated 3D character rig strictly matching the reference:
 * matte charcoal-black arched hood, draped neck scarf/cowl folds, black sweeping cloak,
 * dark ribbed V-chevron tunic, completely pitch-black shadowed face void, and two glowing white eyes.
 * Supports standing, walking, car passenger seating, and HQ executive desk seating.
 */
export function buildAdminCharacter(textures?: TextureLibrary): AdminCharacterRig {
  const root = new THREE.Group();

  const cloakMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0d12,
    map: textures?.fabricWeaveMap ?? null,
    normalMap: textures?.fabricNormalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.84,
    metalness: 0.08,
    sheen: 0.28,
    sheenColor: new THREE.Color(0x273244),
    sheenRoughness: 0.78,
    side: THREE.DoubleSide,
  });

  const cowlMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1118,
    map: textures?.fabricWeaveMap ?? null,
    normalMap: textures?.fabricNormalMap ?? null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.82,
    metalness: 0.1,
    sheen: 0.3,
    sheenColor: new THREE.Color(0x2a364a),
    sheenRoughness: 0.75,
  });

  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0x06070b,
    map: textures?.fabricWeaveMap ?? null,
    roughness: 0.9,
    metalness: 0.12,
  });

  const innerHoodVoidMat = new THREE.MeshBasicMaterial({
    color: 0x010102,
    side: THREE.DoubleSide,
  });

  const voidFaceMat = new THREE.MeshBasicMaterial({
    color: 0x000001,
  });

  const glowingEyeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });

  const eyeHaloMat = new THREE.MeshBasicMaterial({
    color: 0xe2f1ff,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // ------------------------------------------------------------------
  // ARTICULATED LOWER BODY (Standing hip at y = 0.78; smoothly seats into desk or car!)
  // ------------------------------------------------------------------
  const lowerBodyGroup = new THREE.Group();
  root.add(lowerBodyGroup);

  const hipY = 0.78;
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.24, 0.22, 16),
    tunicMat
  );
  pelvis.scale.set(1.12, 1, 0.86);
  pelvis.position.set(0, hipY, 0.0);
  pelvis.castShadow = true;
  lowerBodyGroup.add(pelvis);

  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.135, hipY - 0.04, 0.0);
    lowerBodyGroup.add(hipPivot);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.092, 0.26, 6, 12),
      tunicMat
    );
    thigh.position.set(0, -0.18, 0);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.35, 0);
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.076, 0.26, 6, 12),
      tunicMat
    );
    shin.position.set(0, -0.17, 0);
    shin.castShadow = true;
    kneePivot.add(shin);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.095, 0.25),
      tunicMat
    );
    boot.position.set(0, -0.345, 0.045);
    boot.castShadow = true;
    kneePivot.add(boot);

    return { hipPivot, kneePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Draped cloak hem around pelvis & upper thighs
  const waistSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 0.42, 18, 1, true, Math.PI * 0.36, Math.PI * 1.28),
    cloakMat
  );
  waistSkirt.position.set(0, hipY - 0.18, -0.02);
  lowerBodyGroup.add(waistSkirt);

  // ------------------------------------------------------------------
  // UPPER BODY / TORSO / V-CHEVRON TUNIC / SWEEPING CLOAK
  // ------------------------------------------------------------------
  const upperBodyGroup = new THREE.Group();
  upperBodyGroup.position.set(0, 0.80, 0.0);
  root.add(upperBodyGroup);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.215, 0.62, 18),
    tunicMat
  );
  torso.scale.set(1.12, 1, 0.72);
  torso.position.set(0, 0.31, 0);
  torso.castShadow = true;
  upperBodyGroup.add(torso);

  // Layered V-chevron chest ribbing matching reference dark tunic pattern
  for (let i = 0; i < 4; i++) {
    const ry = 0.42 - i * 0.095;
    const widthScale = 1 - i * 0.11;
    [-1, 1].forEach((side) => {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.175 * widthScale, 0.032, 0.045),
        cowlMat
      );
      rib.position.set(side * 0.068 * widthScale, ry, 0.145);
      rib.rotation.z = side * 0.46;
      rib.rotation.y = -side * 0.22;
      upperBodyGroup.add(rib);
    });
  }

  // Sweeping Black Shoulder Mantle & Full Back Cape
  const shoulderMantle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.43, 0.42, 24, 2, true, Math.PI * 0.22, Math.PI * 1.56),
    cloakMat
  );
  shoulderMantle.scale.set(1.16, 1, 0.86);
  shoulderMantle.position.set(0, 0.43, -0.02);
  shoulderMantle.castShadow = true;
  upperBodyGroup.add(shoulderMantle);

  const backCape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.46, 0.98, 18, 1, true, Math.PI * 0.52, Math.PI * 0.96),
    cloakMat
  );
  backCape.scale.set(1.12, 1, 0.85);
  backCape.position.set(0, 0.06, -0.05);
  backCape.castShadow = true;
  upperBodyGroup.add(backCape);

  // Asymmetric Front Cloak Lapel Wings framing the V-opening on the chest
  [-1, 1].forEach((side) => {
    const lapelShape = new THREE.Shape();
    lapelShape.moveTo(0, 0.56);
    lapelShape.quadraticCurveTo(side * 0.14, 0.46, side * 0.24, 0.36);
    lapelShape.quadraticCurveTo(side * 0.34, 0.18, side * 0.36, -0.08);
    lapelShape.lineTo(side * 0.14, -0.08);
    lapelShape.quadraticCurveTo(side * 0.09, 0.22, 0, 0.49);
    lapelShape.closePath();

    const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.008,
      bevelThickness: 0.008,
    });
    const lapel = new THREE.Mesh(lapelGeo, cloakMat);
    lapel.position.set(side * 0.012, 0.05, 0.155);
    lapel.rotation.y = side * 0.32;
    lapel.castShadow = true;
    upperBodyGroup.add(lapel);
  });

  // Heavy Draped Scarf / Cowl Collar Rings around neck & clavicles
  const cowlRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.058, 12, 26),
    cowlMat
  );
  cowlRing1.rotation.x = Math.PI / 2 + 0.18;
  cowlRing1.scale.set(1.08, 0.94, 0.95);
  cowlRing1.position.set(0, 0.585, 0.025);
  cowlRing1.castShadow = true;
  upperBodyGroup.add(cowlRing1);

  const cowlRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.245, 0.052, 12, 26),
    cloakMat
  );
  cowlRing2.rotation.x = Math.PI / 2 + 0.25;
  cowlRing2.scale.set(1.14, 0.95, 0.85);
  cowlRing2.position.set(0, 0.535, 0.02);
  cowlRing2.castShadow = true;
  upperBodyGroup.add(cowlRing2);

  const scarfDrape = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.044, 10, 22, Math.PI * 1.15),
    cowlMat
  );
  scarfDrape.rotation.x = Math.PI * 0.58;
  scarfDrape.rotation.z = -Math.PI * 0.075;
  scarfDrape.position.set(0, 0.505, 0.055);
  upperBodyGroup.add(scarfDrape);

  // ------------------------------------------------------------------
  // ARTICULATED ARMS & HANDS (Draped Black Sleeves + Dark-Gloved Hands)
  // ------------------------------------------------------------------
  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.31, 0.52, 0.0);
    upperBodyGroup.add(shoulderPivot);

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 14, 12),
      cloakMat
    );
    shoulderCap.scale.set(1.1, 0.95, 1.05);
    shoulderPivot.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.094, 0.28, 14),
      cloakMat
    );
    upperSleeve.position.set(0, -0.14, 0.02);
    upperSleeve.castShadow = true;
    shoulderPivot.add(upperSleeve);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.27, 0.02);
    shoulderPivot.add(elbowPivot);

    const forearmSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.068, 0.26, 14),
      cloakMat
    );
    forearmSleeve.position.set(0, -0.13, 0);
    forearmSleeve.castShadow = true;
    elbowPivot.add(forearmSleeve);

    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.064, 0.014, 8, 16),
      cowlMat
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.255, 0);
    elbowPivot.add(cuff);

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.275, 0);
    elbowPivot.add(handGroup);

    const palm = new THREE.Mesh(
      new THREE.BoxGeometry(0.074, 0.082, 0.036),
      tunicMat
    );
    palm.position.set(0, -0.04, 0);
    handGroup.add(palm);

    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0085, 0.042, 4, 6),
        tunicMat
      );
      finger.position.set(-0.024 + f * 0.016, -0.098, 0.005);
      finger.rotation.x = 0.25;
      handGroup.add(finger);
    }

    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0095, 0.034, 4, 6),
      tunicMat
    );
    thumb.position.set(-side * 0.038, -0.048, 0.018);
    thumb.rotation.z = side * 0.45;
    handGroup.add(thumb);

    return { shoulderPivot, elbowPivot, handGroup };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // ------------------------------------------------------------------
  // HEAD, DEEP BLACK SHADOW VOID, POINTED HOOD & GLOWING WHITE EYES
  // ------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.65, 0.03);
  upperBodyGroup.add(headGroup);

  // Pitch-black unlit face void (zero human skin, hair, nose, or mouth)
  const voidHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 22, 18),
    voidFaceMat
  );
  voidHead.scale.set(0.86, 1.08, 0.94);
  voidHead.position.set(0, 0.125, -0.01);
  headGroup.add(voidHead);

  const chinShadow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.14, 0.14, 16),
    voidFaceMat
  );
  chinShadow.position.set(0, 0.01, -0.005);
  headGroup.add(chinShadow);

  const hoodGeo = createHoodShellGeometry();
  const hoodMesh = new THREE.Mesh(hoodGeo, cloakMat);
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  headGroup.add(hoodMesh);

  const innerHoodMesh = new THREE.Mesh(hoodGeo, innerHoodVoidMat);
  innerHoodMesh.scale.set(0.955, 0.965, 0.955);
  innerHoodMesh.position.set(0, 0.004, -0.006);
  headGroup.add(innerHoodMesh);

  const hoodRimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.142, -0.01, 0.145),
    new THREE.Vector3(-0.175, 0.13, 0.155),
    new THREE.Vector3(-0.115, 0.29, 0.148),
    new THREE.Vector3(0, 0.375, 0.138),
    new THREE.Vector3(0.115, 0.29, 0.148),
    new THREE.Vector3(0.175, 0.13, 0.155),
    new THREE.Vector3(0.142, -0.01, 0.145),
  ]);
  const hoodRim = new THREE.Mesh(
    new THREE.TubeGeometry(hoodRimCurve, 28, 0.019, 8, false),
    cowlMat
  );
  headGroup.add(hoodRim);

  // Two Glowing Pure-White Eyes floating inside the shadowed face void
  const eyeLeftGeo = createGlowingEyeGeometry(-1);
  const eyeRightGeo = createGlowingEyeGeometry(1);

  const eyeLeft = new THREE.Mesh(eyeLeftGeo, glowingEyeMat);
  eyeLeft.position.set(-0.044, 0.145, 0.132);
  eyeLeft.rotation.y = -0.08;

  const eyeRight = new THREE.Mesh(eyeRightGeo, glowingEyeMat);
  eyeRight.position.set(0.044, 0.145, 0.132);
  eyeRight.rotation.y = 0.08;

  const eyeLeftHalo = new THREE.Mesh(eyeLeftGeo, eyeHaloMat);
  eyeLeftHalo.scale.set(1.26, 1.32, 1);
  eyeLeftHalo.position.set(-0.044, 0.145, 0.130);
  eyeLeftHalo.rotation.y = -0.08;

  const eyeRightHalo = new THREE.Mesh(eyeRightGeo, eyeHaloMat);
  eyeRightHalo.scale.set(1.26, 1.32, 1);
  eyeRightHalo.position.set(0.044, 0.145, 0.130);
  eyeRightHalo.rotation.y = 0.08;

  headGroup.add(eyeLeftHalo, eyeRightHalo, eyeLeft, eyeRight);

  const rig: AdminCharacterRig = {
    root,
    lowerBodyGroup,
    upperBodyGroup,
    headGroup,
    leftHipPivot: leftLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightHipPivot: rightLeg.hipPivot,
    rightKneePivot: rightLeg.kneePivot,
    backCape,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    leftHand: leftArm.handGroup,
    rightHand: rightArm.handGroup,
    eyeLeft,
    eyeRight,
  };

  // Initialize default seated desk pose
  applySeatedDeskImmediate(rig);
  return rig;
}

function applySeatedDeskImmediate(rig: AdminCharacterRig) {
  rig.lowerBodyGroup.position.set(0, -0.22, 0.02);
  rig.upperBodyGroup.position.set(0, 0.60, 0.0);
  rig.leftHipPivot.rotation.set(-1.46, 0, 0);
  rig.leftKneePivot.rotation.set(1.42, 0, 0);
  rig.rightHipPivot.rotation.set(-1.46, 0, 0);
  rig.rightKneePivot.rotation.set(1.42, 0, 0);
  rig.leftShoulderPivot.rotation.set(-0.34, 0.08, 0.12);
  rig.leftElbowPivot.rotation.set(-1.12, 0, -0.18);
  rig.rightShoulderPivot.rotation.set(-0.36, -0.08, -0.12);
  rig.rightElbowPivot.rotation.set(-1.14, 0, 0.18);
}

/**
 * Full multi-pose animation controller for Flash:
 * - 'sit_desk': Seated at Admin HQ executive desk (natural gestures & head tracking)
 * - 'sit_car': Seated visibly inside car passenger seat looking at driver/road
 * - 'enter_car': Smooth passenger-side car entry animation (leg over sill -> drop -> tuck)
 * - 'exit_car': Smooth passenger-side car exit animation (swing out -> step -> stand)
 * - 'stand': Standing upright inside airport / plaza / HQ
 * - 'walk': Smooth striding cape-flowing walk animation
 */
export function updateFlashCharacterAnimation(
  rig: AdminCharacterRig,
  mode: FlashPoseMode,
  dt: number,
  elapsed: number,
  lookTargetPos: THREE.Vector3,
  flashWorldPos: THREE.Vector3,
  isTalking: boolean,
  instant = false,
  animProgress = 0
) {
  const damp = instant ? 1 : 1 - Math.exp(-9 * dt);
  const lerp = THREE.MathUtils.lerp;

  // Blazing white eyes subtle life pulse
  const eyeScaleY = 1 + Math.sin(elapsed * 2.4) * 0.025;
  rig.eyeLeft.scale.y = eyeScaleY;
  rig.eyeRight.scale.y = eyeScaleY;

  const prog = THREE.MathUtils.clamp(animProgress, 0, 1);
  let targetCapeX = 1.0;
  let targetCapeY = 1.0;
  let targetCapeZ = 1.0;
  if (mode === 'sit_car') {
    targetCapeX = 0.84;
    targetCapeY = 0.34;
    targetCapeZ = 0.28;
  } else if (mode === 'enter_car') {
    targetCapeX = lerp(1.0, 0.84, prog);
    targetCapeY = lerp(1.0, 0.34, prog);
    targetCapeZ = lerp(1.0, 0.28, prog);
  } else if (mode === 'exit_car') {
    targetCapeX = lerp(0.84, 1.0, prog);
    targetCapeY = lerp(0.34, 1.0, prog);
    targetCapeZ = lerp(0.28, 1.0, prog);
  }
  rig.backCape.scale.x = lerp(rig.backCape.scale.x, targetCapeX, damp);
  rig.backCape.scale.y = lerp(rig.backCape.scale.y, targetCapeY, damp);
  rig.backCape.scale.z = lerp(rig.backCape.scale.z, targetCapeZ, damp);

  if (mode === 'sit_desk') {
    rig.lowerBodyGroup.position.y = lerp(rig.lowerBodyGroup.position.y, -0.22, damp);
    rig.lowerBodyGroup.position.z = lerp(rig.lowerBodyGroup.position.z, 0.02, damp);
    rig.upperBodyGroup.position.y = lerp(
      rig.upperBodyGroup.position.y,
      0.60 + Math.sin(elapsed * 1.6) * 0.008,
      damp
    );
    rig.upperBodyGroup.rotation.x = lerp(
      rig.upperBodyGroup.rotation.x,
      isTalking ? 0.045 : 0.015 + Math.sin(elapsed * 0.9) * 0.012,
      damp
    );
    rig.backCape.rotation.x = lerp(rig.backCape.rotation.x, 0.06, damp);

    rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, -1.46, damp);
    rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, 1.42, damp);
    rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, -1.46, damp);
    rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, 1.42, damp);

    const dx = lookTargetPos.x - flashWorldPos.x;
    const dz = lookTargetPos.z - flashWorldPos.z;
    const dist = Math.hypot(dx, dz);
    const visitorInOffice = dist < 14.5 && dz > 0.2;

    const desiredHeadYaw = visitorInOffice
      ? THREE.MathUtils.clamp(Math.atan2(dx, dz) * 0.68, -0.52, 0.52)
      : Math.sin(elapsed * 0.42) * 0.14;
    const desiredHeadPitch = isTalking
      ? -0.02 + Math.sin(elapsed * 3.8) * 0.045
      : visitorInOffice
      ? -0.01 + Math.sin(elapsed * 1.4) * 0.02
      : 0.05 + Math.sin(elapsed * 0.7) * 0.025;
    const desiredHeadRoll = isTalking
      ? Math.sin(elapsed * 2.1) * 0.035
      : Math.sin(elapsed * 0.5) * 0.015;

    rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, desiredHeadYaw, damp);
    rig.headGroup.rotation.x = lerp(rig.headGroup.rotation.x, desiredHeadPitch, damp);
    rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, desiredHeadRoll, damp);

    let targetLShoulderX = -0.34;
    let targetLShoulderZ = 0.12;
    let targetLElbowX = -1.12;
    let targetRShoulderX = -0.36;
    let targetRShoulderZ = -0.12;
    let targetRElbowX = -1.14;
    let targetLHandZ = 0.06;
    let targetRHandZ = -0.06;

    if (isTalking) {
      targetLShoulderX = -0.52 + Math.sin(elapsed * 3.1) * 0.14;
      targetLShoulderZ = 0.18 + Math.cos(elapsed * 2.4) * 0.06;
      targetLElbowX = -1.28 + Math.sin(elapsed * 3.4) * 0.16;
      targetLHandZ = 0.14 + Math.sin(elapsed * 4.0) * 0.12;

      targetRShoulderX = -0.46 + Math.cos(elapsed * 2.7) * 0.12;
      targetRShoulderZ = -0.16 - Math.sin(elapsed * 2.2) * 0.05;
      targetRElbowX = -1.18 + Math.cos(elapsed * 3.0) * 0.14;
      targetRHandZ = -0.12 - Math.cos(elapsed * 3.6) * 0.10;
    } else if (visitorInOffice) {
      targetLShoulderX = -0.38 + Math.sin(elapsed * 1.5) * 0.025;
      targetLElbowX = -1.16 + Math.sin(elapsed * 1.5) * 0.03;
      targetRShoulderX = -0.38 - Math.sin(elapsed * 1.5) * 0.025;
      targetRElbowX = -1.16 - Math.sin(elapsed * 1.5) * 0.03;
    } else {
      const typePulse = Math.sin(elapsed * 6.5) * 0.035;
      targetLShoulderX = -0.42 + typePulse;
      targetLElbowX = -1.24 - typePulse * 1.2;
      targetRShoulderX = -0.42 - typePulse;
      targetRElbowX = -1.24 + typePulse * 1.2;
    }

    rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, targetLShoulderX, damp);
    rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, targetLShoulderZ, damp);
    rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, targetLElbowX, damp);
    rig.leftHand.rotation.z = lerp(rig.leftHand.rotation.z, targetLHandZ, damp);

    rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, targetRShoulderX, damp);
    rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, targetRShoulderZ, damp);
    rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, targetRElbowX, damp);
    rig.rightHand.rotation.z = lerp(rig.rightHand.rotation.z, targetRHandZ, damp);
    return;
  }

  if (mode === 'enter_car') {
    // Dedicated passenger-door boarding animation (completely overrides walk stride & idle sway)
    const entryDamp = instant ? 1 : 1 - Math.exp(-14 * dt);
    const p1 = THREE.MathUtils.clamp(prog / 0.42, 0, 1);
    const p2 = THREE.MathUtils.clamp((prog - 0.36) / 0.64, 0, 1);
    const s1 = p1 * p1 * (3 - 2 * p1);
    const s2 = p2 * p2 * (3 - 2 * p2);

    const lowY = p2 <= 0 ? lerp(0, -0.10, s1) : lerp(-0.10, -0.34, s2);
    const lowZ = p2 <= 0 ? lerp(0, 0.01, s1) : lerp(0.01, 0.02, s2);
    const upY = p2 <= 0 ? lerp(0.78, 0.54, s1) : lerp(0.54, 0.38, s2);
    const torsoX = p2 <= 0 ? lerp(0.02, 0.14, s1) : lerp(0.14, -0.10, s2);

    const rHipX = p2 <= 0 ? lerp(-0.1, -1.16, s1) : lerp(-1.16, -1.42, s2);
    const rKneeX = p2 <= 0 ? lerp(0.12, 0.92, s1) : lerp(0.92, 0.34, s2);
    const lHipX = p2 <= 0 ? lerp(0, -0.45, s1) : lerp(-0.45, -1.42, s2);
    const lKneeX = p2 <= 0 ? lerp(0, 0.58, s1) : lerp(0.58, 0.34, s2);

    rig.lowerBodyGroup.position.y = lerp(rig.lowerBodyGroup.position.y, lowY, entryDamp);
    rig.lowerBodyGroup.position.z = lerp(rig.lowerBodyGroup.position.z, lowZ, entryDamp);
    rig.upperBodyGroup.position.y = lerp(rig.upperBodyGroup.position.y, upY, entryDamp);
    rig.upperBodyGroup.rotation.x = lerp(rig.upperBodyGroup.rotation.x, torsoX, entryDamp);
    rig.backCape.rotation.x = lerp(rig.backCape.rotation.x, lerp(0.05, -0.14, s2), entryDamp);

    rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, lHipX, entryDamp);
    rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, lKneeX, entryDamp);
    rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, rHipX, entryDamp);
    rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, rKneeX, entryDamp);

    rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, lerp(0.0, -0.18, s2), entryDamp);
    rig.headGroup.rotation.x = lerp(rig.headGroup.rotation.x, lerp(0.06, -0.02, s2), entryDamp);
    rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, 0, entryDamp);

    rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, lerp(-0.2, -0.34, s2), entryDamp);
    rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, 0.14, entryDamp);
    rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, lerp(-0.55, -1.04, s2), entryDamp);
    rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, p2 <= 0 ? lerp(-0.15, -0.52, s1) : lerp(-0.52, -0.34, s2), entryDamp);
    rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, -0.14, entryDamp);
    rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, lerp(-0.48, -1.04, s2), entryDamp);
    return;
  }

  if (mode === 'exit_car') {
    // Smooth passenger exit sequence: lean forward & swing right leg out -> rise cleanly onto ground
    const exitDamp = instant ? 1 : 1 - Math.exp(-14 * dt);
    const p1 = THREE.MathUtils.clamp(prog / 0.52, 0, 1);
    const p2 = THREE.MathUtils.clamp((prog - 0.45) / 0.55, 0, 1);
    const s1 = p1 * p1 * (3 - 2 * p1);
    const s2 = p2 * p2 * (3 - 2 * p2);

    const lowY = p2 <= 0 ? lerp(-0.34, -0.12, s1) : lerp(-0.12, 0, s2);
    const lowZ = lerp(0.02, 0, s2);
    const upY = p2 <= 0 ? lerp(0.38, 0.56, s1) : lerp(0.56, 0.78, s2);
    const torsoX = p2 <= 0 ? lerp(-0.10, 0.14, s1) : lerp(0.14, 0.0, s2);

    const rHipX = p2 <= 0 ? lerp(-1.42, -0.82, s1) : lerp(-0.82, 0, s2);
    const rKneeX = p2 <= 0 ? lerp(0.34, 0.68, s1) : lerp(0.68, 0, s2);
    const lHipX = p2 <= 0 ? lerp(-1.42, -0.95, s1) : lerp(-0.95, 0, s2);
    const lKneeX = p2 <= 0 ? lerp(0.34, 0.72, s1) : lerp(0.72, 0, s2);

    rig.lowerBodyGroup.position.y = lerp(rig.lowerBodyGroup.position.y, lowY, exitDamp);
    rig.lowerBodyGroup.position.z = lerp(rig.lowerBodyGroup.position.z, lowZ, exitDamp);
    rig.upperBodyGroup.position.y = lerp(rig.upperBodyGroup.position.y, upY, exitDamp);
    rig.upperBodyGroup.rotation.x = lerp(rig.upperBodyGroup.rotation.x, torsoX, exitDamp);
    rig.backCape.rotation.x = lerp(rig.backCape.rotation.x, lerp(-0.14, 0.05, s2), exitDamp);

    rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, lHipX, exitDamp);
    rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, lKneeX, exitDamp);
    rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, rHipX, exitDamp);
    rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, rKneeX, exitDamp);

    rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, 0, exitDamp);
    rig.headGroup.rotation.x = lerp(rig.headGroup.rotation.x, 0.02, exitDamp);
    rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, 0, exitDamp);

    rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, lerp(-0.34, -0.1, s2), exitDamp);
    rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, 0.14, exitDamp);
    rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, lerp(-1.02, -0.26, s2), exitDamp);
    rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, lerp(-0.34, -0.1, s2), exitDamp);
    rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, -0.14, exitDamp);
    rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, lerp(-1.02, -0.26, s2), exitDamp);
    return;
  }

  if (mode === 'sit_car') {
    // Seated cleanly inside the convertible passenger bucket seat with legs tucked in the footwell
    rig.lowerBodyGroup.position.y = lerp(rig.lowerBodyGroup.position.y, -0.34, damp);
    rig.lowerBodyGroup.position.z = lerp(rig.lowerBodyGroup.position.z, 0.02, damp);
    rig.upperBodyGroup.position.y = lerp(rig.upperBodyGroup.position.y, 0.38, damp);
    rig.upperBodyGroup.rotation.x = lerp(rig.upperBodyGroup.rotation.x, -0.10, damp);
    rig.backCape.rotation.x = lerp(rig.backCape.rotation.x, -0.14, damp);

    rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, -1.42, damp);
    rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, 0.34, damp);
    rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, -1.42, damp);
    rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, 0.34, damp);

    // Glance toward driver (-X) when conversing, or out windshield (+Z)
    const carHeadYaw = isTalking
      ? -0.38 + Math.sin(elapsed * 2.2) * 0.08
      : Math.sin(elapsed * 0.65) * 0.18 - 0.08;
    const carHeadPitch = isTalking ? Math.sin(elapsed * 3.4) * 0.04 : -0.02;
    rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, carHeadYaw, damp);
    rig.headGroup.rotation.x = lerp(rig.headGroup.rotation.x, carHeadPitch, damp);
    rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, 0, damp);

    // Relaxed arms resting on lap or gesturing subtly during car conversation
    const lShX = isTalking ? -0.45 + Math.sin(elapsed * 3.0) * 0.1 : -0.34;
    const rShX = isTalking ? -0.42 + Math.cos(elapsed * 2.6) * 0.08 : -0.34;
    rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, lShX, damp);
    rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, 0.14, damp);
    rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, -1.04, damp);
    rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, rShX, damp);
    rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, -0.14, damp);
    rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, -1.04, damp);
    return;
  }

  if (mode === 'walk') {
    const stride = elapsed * 6.8;
    const swing = Math.sin(stride) * 0.52;
    const kneeL = Math.max(0, Math.sin(stride + 0.6)) * 0.56;
    const kneeR = Math.max(0, Math.sin(stride + Math.PI + 0.6)) * 0.56;
    const bob = Math.abs(Math.sin(stride)) * 0.036;

    rig.lowerBodyGroup.position.y = lerp(rig.lowerBodyGroup.position.y, bob, damp);
    rig.lowerBodyGroup.position.z = lerp(rig.lowerBodyGroup.position.z, 0, damp);
    rig.upperBodyGroup.position.y = lerp(rig.upperBodyGroup.position.y, 0.78 + bob, damp);
    rig.upperBodyGroup.rotation.x = lerp(rig.upperBodyGroup.rotation.x, 0.06, damp);
    rig.backCape.rotation.x = lerp(
      rig.backCape.rotation.x,
      0.16 + Math.sin(elapsed * 5.2) * 0.05,
      damp
    );

    rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, swing, damp);
    rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, kneeL, damp);
    rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, -swing, damp);
    rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, kneeR, damp);

    rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, -swing * 0.55, damp);
    rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, 0.14, damp);
    rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, -0.35, damp);
    rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, swing * 0.55, damp);
    rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, -0.14, damp);
    rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, -0.35, damp);

    rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, Math.sin(stride * 0.5) * 0.05, damp);
    rig.headGroup.rotation.x = lerp(rig.headGroup.rotation.x, -0.02, damp);
    rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, 0, damp);
    return;
  }

  // 'stand' — calm dignified standing posture with subtle cape sway & speaking gestures
  const breath = Math.sin(elapsed * 2.1) * 0.012;
  rig.lowerBodyGroup.position.y = lerp(rig.lowerBodyGroup.position.y, 0, damp);
  rig.lowerBodyGroup.position.z = lerp(rig.lowerBodyGroup.position.z, 0, damp);
  rig.upperBodyGroup.position.y = lerp(rig.upperBodyGroup.position.y, 0.78 + breath, damp);
  rig.upperBodyGroup.rotation.x = lerp(rig.upperBodyGroup.rotation.x, isTalking ? 0.03 : 0.0, damp);
  rig.backCape.rotation.x = lerp(rig.backCape.rotation.x, 0.05 + Math.sin(elapsed * 1.8) * 0.02, damp);

  rig.leftHipPivot.rotation.x = lerp(rig.leftHipPivot.rotation.x, 0, damp);
  rig.leftKneePivot.rotation.x = lerp(rig.leftKneePivot.rotation.x, 0, damp);
  rig.rightHipPivot.rotation.x = lerp(rig.rightHipPivot.rotation.x, 0, damp);
  rig.rightKneePivot.rotation.x = lerp(rig.rightKneePivot.rotation.x, 0, damp);

  const standHeadYaw = isTalking ? Math.sin(elapsed * 1.9) * 0.09 : Math.sin(elapsed * 0.6) * 0.12;
  rig.headGroup.rotation.y = lerp(rig.headGroup.rotation.y, standHeadYaw, damp);
  rig.headGroup.rotation.x = lerp(
    rig.headGroup.rotation.x,
    isTalking ? Math.sin(elapsed * 3.5) * 0.03 : 0.01,
    damp
  );
  rig.headGroup.rotation.z = lerp(rig.headGroup.rotation.z, 0, damp);

  const standLShX = isTalking ? -0.45 + Math.sin(elapsed * 3.0) * 0.14 : -0.08;
  const standLElX = isTalking ? -0.95 + Math.sin(elapsed * 3.3) * 0.12 : -0.24;
  const standRShX = isTalking ? -0.36 + Math.cos(elapsed * 2.6) * 0.10 : -0.08;
  const standRElX = isTalking ? -0.82 + Math.cos(elapsed * 2.9) * 0.10 : -0.24;

  rig.leftShoulderPivot.rotation.x = lerp(rig.leftShoulderPivot.rotation.x, standLShX, damp);
  rig.leftShoulderPivot.rotation.z = lerp(rig.leftShoulderPivot.rotation.z, 0.15, damp);
  rig.leftElbowPivot.rotation.x = lerp(rig.leftElbowPivot.rotation.x, standLElX, damp);
  rig.rightShoulderPivot.rotation.x = lerp(rig.rightShoulderPivot.rotation.x, standRShX, damp);
  rig.rightShoulderPivot.rotation.z = lerp(rig.rightShoulderPivot.rotation.z, -0.15, damp);
  rig.rightElbowPivot.rotation.x = lerp(rig.rightElbowPivot.rotation.x, standRElX, damp);
}

/**
 * Legacy wrapper for seated HQ office updates.
 */
export function updateAdminCharacterAnimation(
  rig: AdminCharacterRig,
  dt: number,
  elapsed: number,
  playerPos: THREE.Vector3,
  adminWorldPos: THREE.Vector3,
  isTalking: boolean
) {
  updateFlashCharacterAnimation(
    rig,
    'sit_desk',
    dt,
    elapsed,
    playerPos,
    adminWorldPos,
    isTalking
  );
}
