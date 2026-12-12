import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VehicleCustomization, VehicleKind, VehicleSpec } from '../types/game';
import { TextureLibrary } from './textures';

export interface VehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Group[];
  steeringWheel?: THREE.Object3D;
  leftDoorPivot?: THREE.Group;
  rightDoorPivot?: THREE.Group;
  setDoorOpen: (side: 'left' | 'right', openFraction: number) => void;
  setBoostActive: (active: boolean, elapsed: number) => void;
  applyCustomization: (custom?: VehicleCustomization) => void;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  leftIndicatorMat: THREE.MeshStandardMaterial;
  rightIndicatorMat: THREE.MeshStandardMaterial;
  boostFlames: THREE.Mesh[];
  headlightSpot?: THREE.SpotLight;
  seatOffset: THREE.Vector3;
  passengerSeatOffset?: THREE.Vector3;
  doorOffsets: THREE.Vector3[];
  kind: VehicleKind;
  spec: VehicleSpec;
  halfWidth: number;
  halfLength: number;
  isConvertible?: boolean;
  setRoofOpen?: (open: boolean, instant?: boolean) => void;
  getRoofOpen?: () => boolean;
  updateRoofAnimation?: (dt: number) => void;
}

function createConvertibleHullGeometry(width: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.22, 0.30);
  s.lineTo(2.28, 0.28);
  s.lineTo(2.38, 0.46);
  s.lineTo(2.08, 0.78);
  s.lineTo(1.52, 0.88);
  s.lineTo(0.84, 0.92);
  s.lineTo(0.64, 0.56);
  s.lineTo(-0.62, 0.56);
  s.lineTo(-0.84, 0.94);
  s.lineTo(-1.72, 0.96);
  s.lineTo(-2.14, 0.94);
  s.lineTo(-2.30, 0.48);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.085,
    bevelSize: 0.065,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCarLowerBodyGeometry(
  isSuv: boolean,
  isHyper: boolean,
  width: number
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  if (isSuv) {
    s.moveTo(-2.18, 0.38);
    s.lineTo(2.16, 0.38);
    s.lineTo(2.26, 0.68);
    s.lineTo(2.06, 1.06);
    s.lineTo(0.88, 1.1);
    s.lineTo(0.65, 0.74);
    s.lineTo(-1.18, 0.74);
    s.lineTo(-1.45, 1.08);
    s.lineTo(-2.14, 1.08);
    s.lineTo(-2.25, 0.64);
    s.closePath();
  } else if (isHyper) {
    s.moveTo(-2.22, 0.28);
    s.lineTo(2.3, 0.28);
    s.lineTo(2.38, 0.44);
    s.lineTo(2.08, 0.76);
    s.lineTo(0.84, 0.9);
    s.lineTo(0.56, 0.6);
    s.lineTo(-1.02, 0.6);
    s.lineTo(-1.38, 0.92);
    s.lineTo(-2.16, 0.92);
    s.lineTo(-2.32, 0.46);
    s.closePath();
  } else {
    s.moveTo(-2.18, 0.32);
    s.lineTo(2.24, 0.32);
    s.lineTo(2.32, 0.52);
    s.lineTo(2.04, 0.82);
    s.lineTo(0.82, 0.92);
    s.lineTo(0.58, 0.64);
    s.lineTo(-0.98, 0.64);
    s.lineTo(-1.35, 0.94);
    s.lineTo(-2.1, 0.94);
    s.lineTo(-2.28, 0.46);
    s.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createBikeTankGeometry(kind: VehicleKind): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  if (kind === 'streetfighter') {
    s.moveTo(-0.34, 0.78);
    s.lineTo(0.32, 0.82);
    s.lineTo(0.46, 1.04);
    s.lineTo(0.18, 1.15);
    s.lineTo(-0.22, 1.06);
    s.lineTo(-0.36, 0.88);
    s.closePath();
  } else if (kind === 'superbike') {
    s.moveTo(-0.36, 0.8);
    s.lineTo(0.38, 0.84);
    s.lineTo(0.56, 1.04);
    s.lineTo(0.16, 1.14);
    s.lineTo(-0.26, 1.02);
    s.lineTo(-0.38, 0.86);
    s.closePath();
  } else {
    s.moveTo(-0.34, 0.8);
    s.lineTo(0.36, 0.82);
    s.lineTo(0.48, 1.03);
    s.lineTo(0.14, 1.12);
    s.lineTo(-0.24, 1.02);
    s.lineTo(-0.36, 0.86);
    s.closePath();
  }

  const width = kind === 'streetfighter' ? 0.34 : 0.32;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createBikeTailGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-1.04, 0.92);
  s.lineTo(-0.38, 0.8);
  s.lineTo(-0.32, 0.92);
  s.lineTo(-0.92, 1.04);
  s.lineTo(-1.08, 0.99);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.12);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

interface WheelGeoSet {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  spokesGeo: THREE.BufferGeometry;
  rotorGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry;
}

const sharedWheelGeoCache = new Map<string, WheelGeoSet>();

function prepPartGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

function mergeWheelParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepped = parts.map(prepPartGeo);
  const merged = mergeGeometries(prepped, false);
  for (const p of prepped) p.dispose();
  merged.userData.shared = true;
  return merged;
}

function getSharedWheelGeos(radius: number, width: number): WheelGeoSet {
  const key = `${radius.toFixed(3)}_${width.toFixed(3)}`;
  const cached = sharedWheelGeoCache.get(key);
  if (cached) return cached;

  const tubeR = width * 0.44;
  const majorR = Math.max(0.14, radius - tubeR);

  const roundedTire = new THREE.TorusGeometry(majorR, tubeR, 12, 24);
  roundedTire.rotateY(Math.PI / 2);
  const innerBand = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.88, 18);
  innerBand.rotateZ(Math.PI / 2);
  const tireGeo = mergeWheelParts([roundedTire, innerBand]);

  const rimBarrel = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.72, 16);
  rimBarrel.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width * 0.82, 12);
  hub.rotateZ(Math.PI / 2);
  const rimGeo = mergeWheelParts([rimBarrel, hub]);

  const spokeParts: THREE.BufferGeometry[] = [];
  for (let sp = 0; sp < 5; sp++) {
    const ang = (sp * Math.PI * 2) / 5;
    for (const offsetAng of [-0.08, 0.08]) {
      const s = new THREE.BoxGeometry(width * 0.76, radius * 0.96, 0.032);
      s.rotateX(ang + offsetAng);
      spokeParts.push(s);
    }
  }
  const spokesGeo = mergeWheelParts(spokeParts);

  const rotorGeo = new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, 0.035, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  rotorGeo.translate(width * 0.28, 0, 0);
  rotorGeo.userData.shared = true;

  const caliperGeo = new THREE.BoxGeometry(0.08, radius * 0.24, radius * 0.2);
  caliperGeo.translate(width * 0.3, radius * 0.25, -radius * 0.22);
  caliperGeo.userData.shared = true;

  const glowParts = [-width * 0.36, width * 0.36].map((rx) => {
    const gr = new THREE.TorusGeometry(radius * 0.565, 0.016, 8, 22);
    gr.rotateY(Math.PI / 2);
    gr.translate(rx, 0, 0);
    return gr;
  });
  const glowGeo = mergeWheelParts(glowParts);

  const set: WheelGeoSet = {
    tireGeo,
    rimGeo,
    spokesGeo,
    rotorGeo,
    caliperGeo,
    glowGeo,
  };
  sharedWheelGeoCache.set(key, set);
  return set;
}

export function buildVehicle(
  spec: VehicleSpec,
  textures: TextureLibrary,
  isSoftwareGl: boolean
): VehicleRig {
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const boostFlames: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.primaryColor,
    metalness: 0.88,
    roughness: 0.13,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.58,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: textures.carbonWeaveMap,
    color: 0xffffff,
    metalness: 0.44,
    roughness: 0.36,
    envMapIntensity: 1.15,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: textures.brushedMetalRoughnessMap,
    metalness: 0.94,
    roughness: 0.16,
    envMapIntensity: 1.44,
  });

  const goldForkMat = new THREE.MeshStandardMaterial({
    color: spec.id === 'superbike' ? 0xf59e0b : 0xcbd5e1,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    metalness: 0.94,
    roughness: 0.15,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.58,
    roughness: 0.2,
    emissive: spec.accentColor,
    emissiveIntensity: 0.82,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    metalness: 0.12,
    roughness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.38,
    depthWrite: false,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.55,
  });

  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.98,
    roughness: 0.05,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    map: textures.tireTreadMap,
    color: 0xd1d5db,
    roughness: 0.82,
    metalness: 0.08,
  });

  const seatLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    normalMap: textures.leatherNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.56,
    metalness: 0.12,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: spec.accentColor,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.065, 0.52, 8);
  flameGeo.rotateX(-Math.PI / 2);

  const setBoostActive = (active: boolean, elapsed: number) => {
    for (let i = 0; i < boostFlames.length; i++) {
      const f = boostFlames[i];
      f.visible = active;
      if (active) {
        const flicker = 0.82 + Math.sin(elapsed * 48 + i * 1.7) * 0.28;
        f.scale.set(1.0, 1.0, flicker * 1.35);
      }
    }
  };

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.16,
    metalness: 0.94,
    envMapIntensity: 1.35,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.34,
    metalness: 0.65,
  });

  const applyCustomization = (custom?: VehicleCustomization) => {
    const paintHex =
      custom?.paintHex !== undefined && custom.paintHex >= 0
        ? custom.paintHex
        : spec.primaryColor;
    bodyMat.color.setHex(paintHex);

    const rimStyle = custom?.rimStyle ?? 'stock';
    if (rimStyle === 'carbon') {
      rimMat.color.setHex(0x1e293b);
      rimMat.metalness = 0.55;
      rimMat.roughness = 0.38;
    } else if (rimStyle === 'gold') {
      rimMat.color.setHex(0xfbbf24);
      rimMat.metalness = 0.94;
      rimMat.roughness = 0.16;
    } else if (rimStyle === 'cyan') {
      rimMat.color.setHex(0x22d3ee);
      rimMat.metalness = 0.85;
      rimMat.roughness = 0.18;
    } else {
      rimMat.color.setHex(0xe2e8f0);
      rimMat.metalness = 0.92;
      rimMat.roughness = 0.18;
    }
    caliperMat.color.setHex(rimStyle === 'gold' ? 0xfbbf24 : rimStyle === 'cyan' ? 0x22d3ee : spec.accentColor);
  };

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f7ff,
    emissive: 0xcffafe,
    emissiveIntensity: 1.75,
    roughness: 0.12,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2d55,
    emissive: 0xff1e42,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  const leftIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.18,
    roughness: 0.25,
  });

  const rightIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.18,
    roughness: 0.25,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(
      spec.category === 'Bike' ? 1.8 : 3.05,
      spec.category === 'Bike' ? 3.25 : 5.45
    ),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.66,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Detailed multi-part tyre + twin-spoke alloy rim + brake rotor & caliper (6 merged shared meshes)
  const makeWheel = (radius: number, width: number) => {
    const wheelGroup = new THREE.Group();
    const g = getSharedWheelGeos(radius, width);

    const tireMesh = new THREE.Mesh(g.tireGeo, tireMat);
    tireMesh.castShadow = false;
    wheelGroup.add(tireMesh);

    const rimMesh = new THREE.Mesh(g.rimGeo, rimMat);
    wheelGroup.add(rimMesh);

    const spokesMesh = new THREE.Mesh(g.spokesGeo, carbonMat);
    wheelGroup.add(spokesMesh);

    const rotorMesh = new THREE.Mesh(g.rotorGeo, alloyMat);
    wheelGroup.add(rotorMesh);

    const caliperMesh = new THREE.Mesh(g.caliperGeo, caliperMat);
    wheelGroup.add(caliperMesh);

    const glowMesh = new THREE.Mesh(g.glowGeo, accentMat);
    wheelGroup.add(glowMesh);

    wheels.push(wheelGroup);
    return wheelGroup;
  };

  if (spec.category === 'Bike') {
    const isSuperbike = spec.id === 'superbike';
    const isStreetfighter = spec.id === 'streetfighter';

    // Perimeter Frame, Engine Block, Gearbox & Belly Pan
    const engineCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.42, 0.86),
      carbonMat
    );
    engineCore.position.set(0, 0.54, 0.02);
    engineCore.castShadow = true;
    chassisGroup.add(engineCore);

    const crankCase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.44, 12),
      alloyMat
    );
    crankCase.rotation.z = Math.PI / 2;
    crankCase.position.set(0, 0.46, -0.05);
    chassisGroup.add(crankCase);

    const bellyPan = new THREE.Mesh(
      new THREE.BoxGeometry(isSuperbike ? 0.42 : 0.32, 0.18, 0.94),
      isStreetfighter ? carbonMat : bodyMat
    );
    bellyPan.position.set(0, 0.31, 0.12);
    bellyPan.rotation.x = -0.08;
    chassisGroup.add(bellyPan);

    // Frame spars / trellis bars on both sides
    [-1, 1].forEach((side) => {
      const spar = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.1, 0.96),
        isStreetfighter ? accentMat : alloyMat
      );
      spar.position.set(side * 0.2, 0.78, 0.04);
      spar.rotation.x = 0.28;
      chassisGroup.add(spar);

      if (isStreetfighter) {
        const trellis = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6),
          accentMat
        );
        trellis.position.set(side * 0.21, 0.65, 0.12);
        trellis.rotation.x = -0.65;
        chassisGroup.add(trellis);
      }

      // Rear swingarm + monoshock spring
      const swingarm = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.1, 0.66),
        alloyMat
      );
      swingarm.position.set(side * 0.16, 0.42, -0.52);
      chassisGroup.add(swingarm);

      // Dual or GP sport exhausts
      if (isStreetfighter && side === -1) {
        // Right-side stubby GP exhaust only
      } else {
        const header = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.042, 0.52, 8),
          alloyMat
        );
        header.rotation.x = Math.PI / 2 - 0.15;
        header.position.set(side * 0.19, 0.35, 0.12);
        chassisGroup.add(header);

        const muffler = new THREE.Mesh(
          new THREE.CylinderGeometry(0.052, 0.064, isSuperbike ? 0.66 : 0.76, 10),
          isSuperbike ? carbonMat : alloyMat
        );
        muffler.rotation.x = Math.PI / 2 - (isSuperbike ? 0.24 : 0.16);
        muffler.position.set(
          side * 0.23,
          isSuperbike ? 0.56 : 0.45,
          isSuperbike ? -0.62 : -0.55
        );
        chassisGroup.add(muffler);

        const exhaustFlame = new THREE.Mesh(flameGeo, flameMat);
        exhaustFlame.position.set(
          side * 0.23,
          isSuperbike ? 0.64 : 0.52,
          isSuperbike ? -1.16 : -1.12
        );
        exhaustFlame.visible = false;
        chassisGroup.add(exhaustFlame);
        boostFlames.push(exhaustFlame);
      }
    });

    // Rear Monoshock Coil
    const shock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8),
      accentMat
    );
    shock.position.set(0, 0.62, -0.34);
    shock.rotation.x = 0.55;
    chassisGroup.add(shock);

    // Sculpted Fuel Tank + Tail Fairing
    const tank = new THREE.Mesh(createBikeTankGeometry(spec.id), bodyMat);
    tank.castShadow = true;
    chassisGroup.add(tank);

    const tailFairing = new THREE.Mesh(createBikeTailGeometry(), bodyMat);
    tailFairing.castShadow = true;
    chassisGroup.add(tailFairing);

    // Rider Saddle & Pillion Pad
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.11, 0.56),
      seatLeatherMat
    );
    seat.position.set(0, 0.85, -0.22);
    seat.rotation.x = 0.08;
    chassisGroup.add(seat);

    // Rear mudguard hugger + plate bracket
    const rearHugger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.26, 14, 1, true, -0.8, 1.3),
      carbonMat
    );
    rearHugger.rotation.z = Math.PI / 2;
    rearHugger.position.set(0, 0.42, -0.84);
    chassisGroup.add(rearHugger);

    // Brake / Tail Light & Rear Amber Indicators
    const taillight = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.08),
      taillightMat
    );
    taillight.position.set(0, 0.98, -1.07);
    chassisGroup.add(taillight);

    [-0.17, 0.17].forEach((ix) => {
      const ind = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.045, 0.05),
        ix < 0 ? leftIndicatorMat : rightIndicatorMat
      );
      ind.position.set(ix, 0.94, -1.06);
      chassisGroup.add(ind);
    });

    // Side Aero Fairings (Aero-Bike & Superbike)
    if (!isStreetfighter) {
      [-1, 1].forEach((side) => {
        const sideCowl = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.36, 0.82),
          bodyMat
        );
        sideCowl.position.set(side * 0.23, 0.72, 0.34);
        sideCowl.rotation.x = -0.18;
        sideCowl.castShadow = true;
        chassisGroup.add(sideCowl);

        const accentFin = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.06, 0.96),
          accentMat
        );
        accentFin.position.set(side * 0.26, 0.78, 0.16);
        chassisGroup.add(accentFin);

        if (isSuperbike) {
          // Aero downforce winglet
          const winglet = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.035, 0.22),
            carbonMat
          );
          winglet.position.set(side * 0.31, 0.84, 0.72);
          winglet.rotation.z = side * -0.22;
          chassisGroup.add(winglet);
        }
      });

      // Front Aero Cowl + Tinted Bubble Windscreen + Twin DRLs
      const noseCowl = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.36, 0.56),
        bodyMat
      );
      noseCowl.position.set(0, 0.92, 0.76);
      noseCowl.rotation.x = -0.45;
      noseCowl.castShadow = true;
      chassisGroup.add(noseCowl);

      const windscreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, isSuperbike ? 0.38 : 0.3, 0.42),
        glassMat
      );
      windscreen.position.set(0, 1.18, 0.74);
      windscreen.rotation.x = isSuperbike ? -0.78 : -0.68;
      chassisGroup.add(windscreen);

      [-0.12, 0.12].forEach((hx) => {
        const hl = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.08, 0.08),
          headlightMat
        );
        hl.position.set(hx, 0.88, 1.03);
        hl.rotation.y = hx < 0 ? 0.18 : -0.18;
        chassisGroup.add(hl);
      });

      const logoBadge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.2),
        new THREE.MeshBasicMaterial({ map: textures.optimumLogoMap })
      );
      logoBadge.position.set(0, 1.05, 0.88);
      logoBadge.rotation.x = -0.95;
      chassisGroup.add(logoBadge);
    }

    // Front Steering Assembly (pivots around Y when steering!)
    const frontForkPivot = new THREE.Group();
    frontForkPivot.position.set(0, 0, 0.72);
    frontWheelPivots.push(frontForkPivot);
    root.add(frontForkPivot);

    const frontWheel = makeWheel(0.38, 0.2);
    frontWheel.position.set(0, 0.38, 0.15);
    frontForkPivot.add(frontWheel);

    // Front mudguard fender
    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12, 1, true, -0.5, 1.25),
      bodyMat
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.set(0, 0.4, 0.15);
    frontForkPivot.add(frontFender);

    // Upside-down Twin Forks + Triple Clamp
    [-0.13, 0.13].forEach((fx) => {
      const forkLower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.44, 8),
        alloyMat
      );
      forkLower.position.set(fx, 0.56, 0.08);
      forkLower.rotation.x = -0.34;
      frontForkPivot.add(forkLower);

      const forkUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.034, 0.46, 8),
        goldForkMat
      );
      forkUpper.position.set(fx, 0.88, -0.04);
      forkUpper.rotation.x = -0.34;
      frontForkPivot.add(forkUpper);
    });

    const tripleClamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.055, 0.14),
      carbonMat
    );
    tripleClamp.position.set(0, 1.08, -0.11);
    frontForkPivot.add(tripleClamp);

    // Digital TFT Cockpit Dash
    const tftScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.11, 0.04),
      new THREE.MeshBasicMaterial({ color: spec.accentColor })
    );
    tftScreen.position.set(0, 1.15, -0.02);
    tftScreen.rotation.x = -0.55;
    frontForkPivot.add(tftScreen);

    // Handlebars + Rubber Grips + Brake/Clutch Levers + Mirrors + Front Turn Indicators
    const barRiseY = isStreetfighter ? 1.16 : 1.09;
    const barZ = isStreetfighter ? -0.16 : -0.14;
    const barHalfW = isStreetfighter ? 0.42 : 0.38;

    const handlebar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, barHalfW * 2, 8),
      carbonMat
    );
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, barRiseY, barZ);
    frontForkPivot.add(handlebar);

    [-1, 1].forEach((side) => {
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8),
        tireMat
      );
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * (barHalfW - 0.07), barRiseY, barZ);
      frontForkPivot.add(grip);

      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.02, 0.024),
        alloyMat
      );
      lever.position.set(side * (barHalfW - 0.09), barRiseY - 0.015, barZ + 0.055);
      frontForkPivot.add(lever);

      // Rear-view mirror stalk + mirror head + mirror glass
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6),
        carbonMat
      );
      stalk.position.set(side * (barHalfW - 0.14), barRiseY + 0.08, barZ + 0.02);
      stalk.rotation.z = -side * 0.42;
      frontForkPivot.add(stalk);

      const mirrorCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.07, 0.05),
        bodyMat
      );
      mirrorCap.position.set(side * (barHalfW - 0.06), barRiseY + 0.16, barZ + 0.02);
      frontForkPivot.add(mirrorCap);

      const mirrorFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.055),
        mirrorGlassMat
      );
      mirrorFace.position.set(side * (barHalfW - 0.06), barRiseY + 0.16, barZ - 0.006);
      mirrorFace.rotation.y = Math.PI;
      frontForkPivot.add(mirrorFace);

      // Front amber indicator pod
      const fInd = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.04, 0.05),
        side < 0 ? leftIndicatorMat : rightIndicatorMat
      );
      fInd.position.set(side * 0.24, 0.95, 0.04);
      frontForkPivot.add(fInd);
    });

    if (isStreetfighter) {
      // Exposed twin projector headlights + compact flyscreen mounted on forks
      [-0.1, 0.1].forEach((px) => {
        const lampPod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.095, 0.14, 12),
          carbonMat
        );
        lampPod.rotation.x = Math.PI / 2;
        lampPod.position.set(px, 0.96, 0.07);
        frontForkPivot.add(lampPod);

        const lampLens = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12),
          headlightMat
        );
        lampLens.rotation.x = Math.PI / 2;
        lampLens.position.set(px, 0.96, 0.14);
        frontForkPivot.add(lampLens);
      });

      const flyscreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.22, 0.05),
        glassMat
      );
      flyscreen.position.set(0, 1.15, 0.07);
      flyscreen.rotation.x = -0.45;
      frontForkPivot.add(flyscreen);
    }

    const rearWheel = makeWheel(0.4, 0.26);
    rearWheel.position.set(0, 0.4, -0.82);
    root.add(rearWheel);

    return {
      root,
      chassisGroup,
      wheels,
      frontWheelPivots,
      setDoorOpen: () => {},
      setBoostActive,
      applyCustomization,
      headlightMat,
      taillightMat,
      leftIndicatorMat,
      rightIndicatorMat,
      boostFlames,
      seatOffset: new THREE.Vector3(0, 0.56, -0.2),
      doorOffsets: [
        new THREE.Vector3(-0.85, 0, -0.15),
        new THREE.Vector3(0.85, 0, -0.15),
      ],
      kind: spec.id,
      spec,
      halfWidth: 0.62,
      halfLength: 1.38,
    };
  }

  // --- Luxury 2-Door Convertible Sports Car (Optimum Apex Spyder) ---
  if (spec.id === 'convertible') {
    const bodyWidth = 1.94;
    const smoothStep01 = (edge0: number, edge1: number, x: number) => {
      const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
      return t * t * (3 - 2 * t);
    };

    const sculptedHull = new THREE.Mesh(
      createConvertibleHullGeometry(bodyWidth),
      bodyMat
    );
    sculptedHull.castShadow = true;
    sculptedHull.receiveShadow = true;
    chassisGroup.add(sculptedHull);

    // Dual sculpted hood aero vents + carbon front splitter + twin-kidney GT grille
    [-0.32, 0.32].forEach((vx) => {
      const hoodLouvre = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.03, 0.46),
        carbonMat
      );
      hoodLouvre.position.set(vx, 0.89, 1.32);
      hoodLouvre.rotation.x = 0.14;
      chassisGroup.add(hoodLouvre);
    });

    const frontSplitter = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 1.0, 0.05, 0.34),
      carbonMat
    );
    frontSplitter.position.set(0, 0.27, 2.28);
    chassisGroup.add(frontSplitter);

    const splitterTrim = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.98, 0.02, 0.06),
      accentMat
    );
    splitterTrim.position.set(0, 0.285, 2.43);
    chassisGroup.add(splitterTrim);

    const grilleSurround = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.66, 0.24, 0.09),
      alloyMat
    );
    grilleSurround.position.set(0, 0.46, 2.30);
    chassisGroup.add(grilleSurround);

    const grilleMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.60, 0.19, 0.10),
      carbonMat
    );
    grilleMesh.position.set(0, 0.46, 2.31);
    chassisGroup.add(grilleMesh);

    // Luxury Saddle Cognac Quilted Leather Interior Material
    const saddleLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x9e592b,
      normalMap: textures.leatherNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.44,
      metalness: 0.08,
      envMapIntensity: 1.12,
    });
    const darkLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e28,
      normalMap: textures.leatherNormalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.48,
      metalness: 0.10,
    });
    const roofFabricMat = new THREE.MeshStandardMaterial({
      map: textures.fabricWeaveMap,
      normalMap: textures.fabricNormalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      color: 0x161a24,
      roughness: 0.78,
      metalness: 0.08,
    });

    // Deep carpeted cockpit footwell + inner carbon tub sills
    const cockpitFloor = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.06, 1.48),
      darkLeatherMat
    );
    cockpitFloor.position.set(0, 0.28, -0.05);
    chassisGroup.add(cockpitFloor);

    // Two detailed luxury leather bucket seats (x = -0.38 driver, +0.38 passenger)
    [-0.38, 0.38].forEach((sx) => {
      const seatGroup = new THREE.Group();
      seatGroup.position.set(sx, 0, -0.14);
      chassisGroup.add(seatGroup);

      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, 0.10, 0.44),
        saddleLeatherMat
      );
      cushion.position.set(0, 0.45, 0.02);
      seatGroup.add(cushion);

      // Thigh bolsters
      [-0.21, 0.21].forEach((bx) => {
        const thighBolster = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.14, 0.42),
          saddleLeatherMat
        );
        thighBolster.position.set(bx, 0.48, 0.02);
        thighBolster.rotation.z = bx > 0 ? 0.18 : -0.18;
        seatGroup.add(thighBolster);

        const shoulderBolster = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.46, 0.14),
          saddleLeatherMat
        );
        shoulderBolster.position.set(bx * 0.94, 0.73, -0.22);
        shoulderBolster.rotation.x = -0.18;
        shoulderBolster.rotation.y = bx > 0 ? -0.22 : 0.22;
        seatGroup.add(shoulderBolster);
      });

      // Reclined quilted leather backrest + carbon rear shell
      const backrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.50, 0.10),
        saddleLeatherMat
      );
      backrest.position.set(0, 0.72, -0.24);
      backrest.rotation.x = -0.18;
      seatGroup.add(backrest);

      const seatShell = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.52, 0.05),
        carbonMat
      );
      seatShell.position.set(0, 0.72, -0.295);
      seatShell.rotation.x = -0.18;
      seatGroup.add(seatShell);

      // Integrated leather headrest + illuminated Optimum piping badge
      const headrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.17, 0.10),
        saddleLeatherMat
      );
      headrest.position.set(0, 1.03, -0.30);
      headrest.rotation.x = -0.12;
      seatGroup.add(headrest);

      const crest = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.028, 0.02),
        accentMat
      );
      crest.position.set(0, 1.04, -0.245);
      seatGroup.add(crest);
    });

    // Twin Satin-Chrome Rollover Hoops + Central Glass Wind Deflector
    [-0.38, 0.38].forEach((rx) => {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.155, 0.026, 8, 16, Math.PI),
        alloyMat
      );
      hoop.position.set(rx, 0.96, -0.58);
      chassisGroup.add(hoop);
    });
    const windDeflector = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.022),
      glassMat
    );
    windDeflector.position.set(0, 1.06, -0.58);
    chassisGroup.add(windDeflector);

    // Two-Tone Stitched Leather Dashboard, Digital Instrument Cluster, Center Tunnel & Steering Wheel
    const dashLower = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.82, 0.18, 0.34),
      darkLeatherMat
    );
    dashLower.position.set(0, 0.76, 0.54);
    chassisGroup.add(dashLower);

    const dashLeatherTrim = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.82, 0.05, 0.32),
      saddleLeatherMat
    );
    dashLeatherTrim.position.set(0, 0.86, 0.53);
    chassisGroup.add(dashLeatherTrim);

    const dashBinnacle = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.12, 0.16),
      carbonMat
    );
    dashBinnacle.position.set(-0.38, 0.90, 0.44);
    chassisGroup.add(dashBinnacle);

    const dashScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.095),
      new THREE.MeshBasicMaterial({ color: spec.accentColor })
    );
    dashScreen.position.set(-0.38, 0.89, 0.358);
    dashScreen.rotation.y = Math.PI;
    chassisGroup.add(dashScreen);

    const centerNavScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    centerNavScreen.position.set(0, 0.81, 0.368);
    centerNavScreen.rotation.y = Math.PI;
    centerNavScreen.rotation.x = 0.22;
    chassisGroup.add(centerNavScreen);

    const centerConsole = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.22, 1.02),
      darkLeatherMat
    );
    centerConsole.position.set(0, 0.48, -0.04);
    chassisGroup.add(centerConsole);

    const consoleLid = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.04, 0.46),
      saddleLeatherMat
    );
    consoleLid.position.set(0, 0.60, -0.24);
    chassisGroup.add(consoleLid);

    const driveDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.045, 0.035, 12),
      alloyMat
    );
    driveDial.position.set(0, 0.605, 0.10);
    chassisGroup.add(driveDial);

    const steeringCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8),
      alloyMat
    );
    steeringCol.rotation.x = Math.PI / 3;
    steeringCol.position.set(-0.38, 0.84, 0.36);
    chassisGroup.add(steeringCol);

    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.38, 0.89, 0.25);
    steeringWheelGroup.rotation.x = -0.38;
    const steeringRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.022, 8, 18),
      darkLeatherMat
    );
    const steeringSpoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.032, 0.024),
      alloyMat
    );
    const steeringBadge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.028, 10),
      accentMat
    );
    steeringBadge.rotation.x = Math.PI / 2;
    steeringWheelGroup.add(steeringRim, steeringSpoke, steeringBadge);
    chassisGroup.add(steeringWheelGroup);

    // Raked Brushed-Aluminum Windshield Frame + Header Seal Rail (no rear C-pillar cage!)
    [-1, 1].forEach((side) => {
      const aPillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.68, 0.075),
        alloyMat
      );
      aPillar.position.set(side * (bodyWidth * 0.43), 1.13, 0.54);
      aPillar.rotation.x = 0.74;
      chassisGroup.add(aPillar);
    });

    const headerRail = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.87, 0.055, 0.10),
      alloyMat
    );
    headerRail.position.set(0, 1.38, 0.29);
    chassisGroup.add(headerRail);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.82, 0.04, 0.78),
      glassMat
    );
    windshield.position.set(0, 1.14, 0.54);
    windshield.rotation.x = 0.74;
    chassisGroup.add(windshield);

    // Frameless Hinged Sports Doors with Leather Armrests + Aero Wing Mirrors
    let leftDoorPivot: THREE.Group | undefined;
    let rightDoorPivot: THREE.Group | undefined;
    const doorLength = 1.26;
    const hingeZ = 0.60;

    [-1, 1].forEach((side) => {
      const doorPivot = new THREE.Group();
      doorPivot.position.set(side * (bodyWidth * 0.5 + 0.025), 0.66, hingeZ);
      chassisGroup.add(doorPivot);
      if (side === -1) leftDoorPivot = doorPivot;
      else rightDoorPivot = doorPivot;

      const doorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.40, doorLength),
        bodyMat
      );
      doorPanel.position.set(0, 0, -doorLength * 0.5);
      doorPanel.castShadow = true;
      doorPivot.add(doorPanel);

      const doorInnerLeather = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.28, doorLength * 0.84),
        saddleLeatherMat
      );
      doorInnerLeather.position.set(-side * 0.04, 0.02, -doorLength * 0.5);
      doorPivot.add(doorInnerLeather);

      const doorStrake = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.04, doorLength * 0.78),
        carbonMat
      );
      doorStrake.position.set(side * 0.04, -0.08, -doorLength * 0.52);
      doorPivot.add(doorStrake);

      const doorHandle = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.038, 0.22),
        alloyMat
      );
      doorHandle.position.set(side * 0.045, 0.14, -doorLength * 0.64);
      doorPivot.add(doorHandle);

      const mirrorArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.042, 0.055),
        carbonMat
      );
      mirrorArm.position.set(side * 0.09, 0.21, -0.08);
      doorPivot.add(mirrorArm);

      const mirror = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.095, 0.14),
        bodyMat
      );
      mirror.position.set(side * 0.16, 0.23, -0.10);
      doorPivot.add(mirror);

      const mirrorReflector = new THREE.Mesh(
        new THREE.PlaneGeometry(0.17, 0.075),
        mirrorGlassMat
      );
      mirrorReflector.position.set(side * 0.16, 0.23, -0.174);
      mirrorReflector.rotation.y = Math.PI;
      doorPivot.add(mirrorReflector);

      // Sculpted Carbon Side Skirts + Side Air Intake Scoops
      const skirt = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.075, 3.16),
        carbonMat
      );
      skirt.position.set(side * (bodyWidth * 0.5 + 0.065), 0.30, 0);
      chassisGroup.add(skirt);

      const sideScoop = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.22, 0.34),
        carbonMat
      );
      sideScoop.position.set(side * (bodyWidth * 0.5 + 0.04), 0.66, -0.82);
      chassisGroup.add(sideScoop);

      // Quad Chrome Exhausts + Boost Flames
      const exhaustOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.22, 10),
        alloyMat
      );
      exhaustOuter.rotation.x = Math.PI / 2;
      exhaustOuter.position.set(side * 0.60, 0.35, -2.26);
      chassisGroup.add(exhaustOuter);

      const exhaustInner = exhaustOuter.clone();
      exhaustInner.position.x = side * 0.43;
      chassisGroup.add(exhaustInner);

      [0.60, 0.43].forEach((ex) => {
        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.scale.set(1.15, 1.15, 1.4);
        flame.position.set(side * ex, 0.35, -2.54);
        flame.visible = false;
        chassisGroup.add(flame);
        boostFlames.push(flame);
      });
    });

    // Rear Diffuser, Ducktail Lip Spoiler & Twin-Bar LED Taillights
    const diffuser = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.84, 0.16, 0.18),
      carbonMat
    );
    diffuser.position.set(0, 0.33, -2.24);
    chassisGroup.add(diffuser);

    const ducktail = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.92, 0.065, 0.18),
      carbonMat
    );
    ducktail.position.set(0, 0.99, -2.10);
    ducktail.rotation.x = -0.22;
    chassisGroup.add(ducktail);

    const ducktailGlow = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.90, 0.02, 0.04),
      accentMat
    );
    ducktailGlow.position.set(0, 1.01, -2.18);
    chassisGroup.add(ducktailGlow);

    const tailBar = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.76, 0.075, 0.09),
      taillightMat
    );
    tailBar.position.set(0, 0.78, -2.24);
    chassisGroup.add(tailBar);

    [-1, 1].forEach((side) => {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.095, 0.12),
        headlightMat
      );
      hl.position.set(side * 0.67, 0.63, 2.23);
      chassisGroup.add(hl);

      const drl = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.026, 0.06),
        accentMat
      );
      drl.position.set(side * 0.66, 0.70, 2.24);
      drl.rotation.z = side * -0.06;
      chassisGroup.add(drl);

      const indMat = side < 0 ? leftIndicatorMat : rightIndicatorMat;
      const frontInd = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.06, 0.11),
        indMat
      );
      frontInd.position.set(side * 0.88, 0.58, 2.19);
      chassisGroup.add(frontInd);

      const rearInd = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.065, 0.10),
        indMat
      );
      rearInd.position.set(side * 0.85, 0.74, -2.24);
      chassisGroup.add(rearInd);
    });

    // Official Optimum Logo Hood Emblem
    const hoodLogo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.48),
      new THREE.MeshBasicMaterial({ map: textures.optimumLogoMap })
    );
    hoodLogo.rotation.x = -Math.PI / 2 + 0.13;
    hoodLogo.position.set(0, 0.905, 1.62);
    chassisGroup.add(hoodLogo);

    // ------------------------------------------------------------------
    // MOTORIZED OPENABLE / CLOSABLE CONVERTIBLE ROOF MECHANISM
    // ------------------------------------------------------------------
    // 1) Articulated Rear Clamshell Tonneau Deck (lifts during roof motion)
    const tonneauDeckPivot = new THREE.Group();
    tonneauDeckPivot.position.set(0, 0.96, -1.86);
    chassisGroup.add(tonneauDeckPivot);

    const tonneauLid = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.84, 0.06, 1.12),
      bodyMat
    );
    tonneauLid.position.set(0, 0.01, 0.56);
    tonneauLid.castShadow = true;
    tonneauDeckPivot.add(tonneauLid);

    [-0.38, 0.38].forEach((bx) => {
      const speedsterButtress = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.09, 0.76),
        bodyMat
      );
      speedsterButtress.position.set(bx, 0.06, 0.74);
      tonneauDeckPivot.add(speedsterButtress);
    });

    // 2) Articulated 2-Stage Folding Roof Assembly (stows neatly under tonneau lid)
    const roofRearPivot = new THREE.Group();
    roofRearPivot.position.set(0, 0.96, -1.14);
    chassisGroup.add(roofRearPivot);

    // Rear sloped roof deck + tinted rear window glass
    const roofRearGlass = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.68, 0.04, 0.72),
      glassMat
    );
    roofRearGlass.position.set(0, 0.24, 0.28);
    roofRearGlass.rotation.x = -0.64;
    roofRearPivot.add(roofRearGlass);

    [-1, 1].forEach((side) => {
      const rearSail = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.065, 0.74),
        roofFabricMat
      );
      rearSail.position.set(side * (bodyWidth * 0.38), 0.24, 0.28);
      rearSail.rotation.x = -0.64;
      roofRearPivot.add(rearSail);

      const midRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.06, 0.46),
        roofFabricMat
      );
      midRail.position.set(side * (bodyWidth * 0.39), 0.45, 0.78);
      roofRearPivot.add(midRail);
    });

    const roofMidCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.76, 0.055, 0.48),
      roofFabricMat
    );
    roofMidCanopy.position.set(0, 0.45, 0.78);
    roofRearPivot.add(roofMidCanopy);

    // Front hinged half-panel that folds backward over roofMidCanopy and seals onto headerRail
    const roofFrontPivot = new THREE.Group();
    roofFrontPivot.position.set(0, 0.45, 1.02);
    roofRearPivot.add(roofFrontPivot);

    const roofFrontCanopy = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.76, 0.055, 0.44),
      roofFabricMat
    );
    roofFrontCanopy.position.set(0, 0, 0.22);
    roofFrontPivot.add(roofFrontCanopy);

    [-1, 1].forEach((side) => {
      const frontRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.06, 0.44),
        roofFabricMat
      );
      frontRail.position.set(side * (bodyWidth * 0.39), 0, 0.22);
      roofFrontPivot.add(frontRail);
    });

    const roofFrontSeal = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.82, 0.048, 0.055),
      alloyMat
    );
    roofFrontSeal.position.set(0, -0.01, 0.42);
    roofFrontPivot.add(roofFrontSeal);

    let roofTargetOpen = true;
    let roofOpenFrac = 1.0;

    const applyRoofPose = (frac: number) => {
      const f = THREE.MathUtils.clamp(frac, 0, 1);
      // 4-phase mechanical clamshell stowage:
      // 0..0.25 tonneau opens | 0.15..0.55 front canopy folds up/back | 0.45..0.85 stack drops into bay | 0.80..1.00 tonneau closes flush
      const tonneauOpenU = smoothStep01(0.0, 0.25, f);
      const tonneauCloseU = smoothStep01(0.80, 1.0, f);
      const tonneauLift = tonneauOpenU * (1.0 - tonneauCloseU);
      tonneauDeckPivot.rotation.x = -0.62 * tonneauLift;

      const frontFoldU = smoothStep01(0.15, 0.55, f);
      const rearStowU = smoothStep01(0.45, 0.85, f);
      roofFrontPivot.rotation.x = -2.95 * frontFoldU;
      roofRearPivot.position.set(
        0,
        THREE.MathUtils.lerp(0.96, 0.44, rearStowU),
        THREE.MathUtils.lerp(-1.14, -1.36, rearStowU)
      );
      roofRearPivot.rotation.x = -0.34 * rearStowU;
      roofRearPivot.visible = f < 0.87;
    };

    applyRoofPose(roofOpenFrac);

    const setRoofOpen = (open: boolean, instant = false) => {
      roofTargetOpen = open;
      if (instant) {
        roofOpenFrac = open ? 1.0 : 0.0;
        applyRoofPose(roofOpenFrac);
      }
    };

    const getRoofOpen = () => roofTargetOpen;

    const updateRoofAnimation = (dt: number) => {
      const target = roofTargetOpen ? 1.0 : 0.0;
      if (Math.abs(roofOpenFrac - target) < 0.002) {
        if (roofOpenFrac !== target) {
          roofOpenFrac = target;
          applyRoofPose(roofOpenFrac);
        }
        return;
      }
      const speed = 0.78; // ~1.28s full motorized convertible cycle
      if (roofOpenFrac < target) {
        roofOpenFrac = Math.min(target, roofOpenFrac + dt * speed);
      } else {
        roofOpenFrac = Math.max(target, roofOpenFrac - dt * speed);
      }
      applyRoofPose(roofOpenFrac);
    };

    // Twin-spoke forged alloys & tires
    const wheelRad = 0.39;
    const wheelZFront = 1.44;
    const wheelZRear = -1.44;
    const wheelX = bodyWidth * 0.5 + 0.08;
    [-1, 1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * wheelX, wheelRad, wheelZFront);
      pivot.add(makeWheel(wheelRad, 0.28));
      frontWheelPivots.push(pivot);
      root.add(pivot);

      const rear = makeWheel(wheelRad, 0.30);
      rear.position.set(side * wheelX, wheelRad, wheelZRear);
      root.add(rear);
    });

    const setDoorOpen = (side: 'left' | 'right', openFraction: number) => {
      const clamped = THREE.MathUtils.clamp(openFraction, 0, 1);
      const maxAngle = 0.96;
      if (side === 'left' && leftDoorPivot) {
        leftDoorPivot.rotation.y = clamped * maxAngle;
      } else if (side === 'right' && rightDoorPivot) {
        rightDoorPivot.rotation.y = -clamped * maxAngle;
      }
    };

    const halfWidth = bodyWidth * 0.58;
    return {
      root,
      chassisGroup,
      wheels,
      frontWheelPivots,
      steeringWheel: steeringWheelGroup,
      leftDoorPivot,
      rightDoorPivot,
      setDoorOpen,
      setBoostActive,
      applyCustomization,
      headlightMat,
      taillightMat,
      leftIndicatorMat,
      rightIndicatorMat,
      boostFlames,
      seatOffset: new THREE.Vector3(-0.38, 0.20, -0.14),
      passengerSeatOffset: new THREE.Vector3(0.38, 0.16, -0.10),
      doorOffsets: [
        new THREE.Vector3(-(halfWidth + 0.68), 0, -0.05),
        new THREE.Vector3(halfWidth + 0.68, 0, -0.05),
      ],
      kind: spec.id,
      spec,
      halfWidth,
      halfLength: 2.40,
      isConvertible: true,
      setRoofOpen,
      getRoofOpen,
      updateRoofAnimation,
    };
  }

  // --- Sculpted Sports Coupe / Hyper-GT / Armored SUV with Open Panoramic Cabin ---
  const isSuv = spec.id === 'suv';
  const isHyper = spec.id === 'hyper';
  const bodyWidth = isSuv ? 1.94 : 1.9;
  const sculptedHull = new THREE.Mesh(
    createCarLowerBodyGeometry(isSuv, isHyper, bodyWidth),
    bodyMat
  );
  sculptedHull.castShadow = true;
  sculptedHull.receiveShadow = true;
  chassisGroup.add(sculptedHull);

  // Hood aero vents / power bulge
  const hoodVent = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.48, 0.04, 0.45),
    carbonMat
  );
  hoodVent.position.set(0, isSuv ? 1.07 : isHyper ? 0.85 : 0.91, 1.15);
  hoodVent.rotation.x = 0.14;
  chassisGroup.add(hoodVent);

  // Interior Cabin Floor, Bucket Seats, Dashboard & Steering Wheel
  const seatFloor = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.84, 0.08, 1.72),
    carbonMat
  );
  seatFloor.position.set(0, 0.42, -0.18);
  chassisGroup.add(seatFloor);

  [-0.38, 0.38].forEach((sx) => {
    const seatBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.48),
      seatLeatherMat
    );
    seatBase.position.set(sx, 0.54, -0.18);
    chassisGroup.add(seatBase);

    const seatBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.56, 0.14),
      seatLeatherMat
    );
    seatBack.position.set(sx, 0.84, -0.4);
    seatBack.rotation.x = -0.16;
    chassisGroup.add(seatBack);

    const headrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, 0.11),
      accentMat
    );
    headrest.position.set(sx, 1.16, -0.45);
    chassisGroup.add(headrest);
  });

  const dashboard = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.82, 0.22, 0.34),
    carbonMat
  );
  dashboard.position.set(0, 0.78, 0.54);
  chassisGroup.add(dashboard);

  const dashScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.13),
    new THREE.MeshBasicMaterial({ color: spec.accentColor })
  );
  dashScreen.position.set(-0.22, 0.83, 0.365);
  dashScreen.rotation.y = Math.PI;
  chassisGroup.add(dashScreen);

  const centerConsole = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 0.95),
    carbonMat
  );
  centerConsole.position.set(0, 0.55, -0.04);
  chassisGroup.add(centerConsole);

  const steeringCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.28, 8),
    rimMat
  );
  steeringCol.rotation.x = Math.PI / 3;
  steeringCol.position.set(-0.36, 0.86, 0.36);
  chassisGroup.add(steeringCol);

  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-0.36, 0.92, 0.25);
  steeringWheelGroup.rotation.x = -0.38;
  const steeringRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.024, 8, 18),
    carbonMat
  );
  const steeringSpoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.035, 0.025),
    accentMat
  );
  steeringWheelGroup.add(steeringRim, steeringSpoke);
  chassisGroup.add(steeringWheelGroup);

  // Rollbar / A-Pillars / C-Pillars + Clear Tinted Roof Panel
  const roofY = isSuv ? 1.68 : 1.46;
  [-1, 1].forEach((side) => {
    const xPos = side * (bodyWidth * 0.42);
    const aPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.68, 0.085),
      carbonMat
    );
    aPillar.position.set(xPos, isSuv ? 1.34 : 1.16, 0.56);
    aPillar.rotation.x = isSuv ? 0.55 : 0.72;
    chassisGroup.add(aPillar);

    const cPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.64, 0.11),
      bodyMat
    );
    cPillar.position.set(xPos, isSuv ? 1.34 : 1.16, -1.16);
    cPillar.rotation.x = isSuv ? -0.45 : -0.78;
    chassisGroup.add(cPillar);

    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.075, isSuv ? 1.54 : 1.22),
      bodyMat
    );
    rail.position.set(xPos, roofY, isSuv ? -0.35 : -0.32);
    chassisGroup.add(rail);
  });

  // Tinted panoramic windshield, roof glass, rear glass & shark-fin antenna
  const panoramicRoof = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.76, 0.05, isSuv ? 1.45 : 1.15),
    glassMat
  );
  panoramicRoof.position.set(0, roofY, isSuv ? -0.35 : -0.32);
  chassisGroup.add(panoramicRoof);

  const sharkFin = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.12, 0.22),
    bodyMat
  );
  sharkFin.position.set(0, roofY + 0.06, isSuv ? -0.92 : -0.76);
  chassisGroup.add(sharkFin);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.8, 0.05, isSuv ? 0.72 : 0.82),
    glassMat
  );
  windshield.position.set(0, isSuv ? 1.34 : 1.18, 0.56);
  windshield.rotation.x = isSuv ? 0.85 : 0.68;
  chassisGroup.add(windshield);

  const rearGlass = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.78, 0.05, isSuv ? 0.65 : 0.86),
    glassMat
  );
  rearGlass.position.set(0, isSuv ? 1.34 : 1.18, -1.14);
  rearGlass.rotation.x = isSuv ? -0.92 : -0.58;
  chassisGroup.add(rearGlass);

  // Hinged interactive doors with mirrors + reflective glass faces
  let leftDoorPivot: THREE.Group | undefined;
  let rightDoorPivot: THREE.Group | undefined;
  const doorLength = 1.34;
  const hingeZ = 0.53;

  [-1, 1].forEach((side) => {
    const doorPivot = new THREE.Group();
    doorPivot.position.set(side * (bodyWidth * 0.5 + 0.03), 0.72, hingeZ);
    chassisGroup.add(doorPivot);
    if (side === -1) leftDoorPivot = doorPivot;
    else rightDoorPivot = doorPivot;

    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.42, doorLength),
      bodyMat
    );
    doorPanel.position.set(0, 0, -doorLength * 0.5);
    doorPanel.castShadow = true;
    doorPivot.add(doorPanel);

    const doorInnerTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.32, doorLength * 0.86),
      carbonMat
    );
    doorInnerTrim.position.set(-side * 0.04, 0, -doorLength * 0.5);
    doorPivot.add(doorInnerTrim);

    const doorHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.05, 0.24),
      accentMat
    );
    doorHandle.position.set(side * 0.05, 0.16, -doorLength * 0.62);
    doorPivot.add(doorHandle);

    const mirrorArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.05, 0.06),
      carbonMat
    );
    mirrorArm.position.set(side * 0.09, isSuv ? 0.34 : 0.23, -0.05);
    doorPivot.add(mirrorArm);

    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.11, 0.15),
      bodyMat
    );
    mirror.position.set(side * 0.16, isSuv ? 0.36 : 0.25, -0.07);
    doorPivot.add(mirror);

    const mirrorReflector = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.085),
      mirrorGlassMat
    );
    mirrorReflector.position.set(side * 0.16, isSuv ? 0.36 : 0.25, -0.148);
    mirrorReflector.rotation.y = Math.PI;
    doorPivot.add(mirrorReflector);

    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.09, 3.2),
      accentMat
    );
    skirt.position.set(side * (bodyWidth * 0.5 + 0.08), 0.34, 0);
    chassisGroup.add(skirt);

    // Exhaust pipes (quad tips for hypercar, dual for coupe/SUV) + Turbo Boost Flames
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.24, 10),
      rimMat
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(side * 0.56, 0.38, -2.26);
    chassisGroup.add(exhaust);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.scale.set(1.25, 1.25, 1.45);
    flame.position.set(side * 0.56, 0.38, -2.56);
    flame.visible = false;
    chassisGroup.add(flame);
    boostFlames.push(flame);

    if (isHyper) {
      const exhaustInner = exhaust.clone();
      exhaustInner.position.x = side * 0.38;
      chassisGroup.add(exhaustInner);

      const flameInner = new THREE.Mesh(flameGeo, flameMat);
      flameInner.scale.set(1.15, 1.15, 1.35);
      flameInner.position.set(side * 0.38, 0.38, -2.56);
      flameInner.visible = false;
      chassisGroup.add(flameInner);
      boostFlames.push(flameInner);
    }
  });

  if (isSuv) {
    [-0.62, 0.62].forEach((rx) => {
      const rackRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.07, 1.45),
        rimMat
      );
      rackRail.position.set(rx, roofY + 0.07, -0.38);
      chassisGroup.add(rackRail);
    });
    const skidPlate = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.72, 0.12, 0.22),
      alloyMat
    );
    skidPlate.position.set(0, 0.35, 2.24);
    chassisGroup.add(skidPlate);
  } else {
    const splitter = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.96, 0.055, 0.36),
      carbonMat
    );
    splitter.position.set(0, 0.28, 2.25);
    chassisGroup.add(splitter);
  }

  // Front grille & rear diffuser
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.64, 0.24, 0.1),
    carbonMat
  );
  grille.position.set(0, 0.48, 2.26);
  chassisGroup.add(grille);

  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.8, 0.16, 0.18),
    carbonMat
  );
  diffuser.position.set(0, 0.35, -2.24);
  chassisGroup.add(diffuser);

  if (!isSuv) {
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 1.0, 0.06, 0.36),
      carbonMat
    );
    wing.position.set(0, isHyper ? 1.28 : 1.24, -2.04);
    chassisGroup.add(wing);

    const wingTip = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 1.02, 0.025, 0.37),
      accentMat
    );
    wingTip.position.set(0, isHyper ? 1.31 : 1.27, -2.04);
    chassisGroup.add(wingTip);

    [-0.55, 0.55].forEach((sx) => {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.28, 0.16),
        carbonMat
      );
      strut.position.set(sx, isHyper ? 1.12 : 1.08, -2.0);
      chassisGroup.add(strut);
    });
  }

  // Headlights + Front & Rear Turn Indicators
  [-1, 1].forEach((side) => {
    const lx = side * 0.66;
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.1, 0.12),
      headlightMat
    );
    hl.position.set(lx, isSuv ? 0.78 : 0.64, 2.21);
    chassisGroup.add(hl);

    const indMat = side < 0 ? leftIndicatorMat : rightIndicatorMat;
    const frontInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.07, 0.12),
      indMat
    );
    frontInd.position.set(side * 0.88, isSuv ? 0.72 : 0.58, 2.18);
    chassisGroup.add(frontInd);

    const rearInd = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.07, 0.1),
      indMat
    );
    rearInd.position.set(side * 0.84, isSuv ? 0.82 : 0.72, -2.24);
    chassisGroup.add(rearInd);
  });

  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(bodyWidth * 0.72, 0.09, 0.1),
    taillightMat
  );
  tailBar.position.set(0, isSuv ? 0.88 : 0.78, -2.24);
  chassisGroup.add(tailBar);

  // Official Optimum Logo decal on the sculpted hood
  const hoodLogo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.5),
    new THREE.MeshBasicMaterial({ map: textures.optimumLogoMap })
  );
  hoodLogo.rotation.x = -Math.PI / 2 + 0.13;
  hoodLogo.position.set(0, isSuv ? 1.09 : 0.92, 1.54);
  chassisGroup.add(hoodLogo);

  const wheelRad = isSuv ? 0.45 : 0.39;
  const wheelZFront = 1.42;
  const wheelZRear = -1.42;
  const wheelX = bodyWidth * 0.5 + 0.08;

  [-1, 1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * wheelX, wheelRad, wheelZFront);
    pivot.add(makeWheel(wheelRad, 0.28));
    frontWheelPivots.push(pivot);
    root.add(pivot);

    const rear = makeWheel(wheelRad, 0.3);
    rear.position.set(side * wheelX, wheelRad, wheelZRear);
    root.add(rear);
  });

  // Sleek DRL Signature Light Blades + Sculpted Wheel Arch Flares
  [-1, 1].forEach((side) => {
    const drl = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.028, 0.06),
      accentMat
    );
    drl.position.set(side * 0.65, isSuv ? 0.85 : 0.71, 2.22);
    drl.rotation.z = side * -0.06;
    chassisGroup.add(drl);

    [1.42, -1.42].forEach((wz) => {
      const arch = new THREE.Mesh(
        new THREE.CylinderGeometry(
          (isSuv ? 0.45 : 0.39) + 0.08,
          (isSuv ? 0.45 : 0.39) + 0.08,
          0.16,
          12,
          1,
          true,
          -Math.PI * 0.35,
          Math.PI * 0.7
        ),
        carbonMat
      );
      arch.rotation.z = Math.PI / 2;
      arch.position.set(side * (bodyWidth * 0.5 + 0.06), isSuv ? 0.46 : 0.4, wz);
      chassisGroup.add(arch);
    });
  });

  const setDoorOpen = (side: 'left' | 'right', openFraction: number) => {
    const clamped = THREE.MathUtils.clamp(openFraction, 0, 1);
    const maxAngle = 0.92;
    if (side === 'left' && leftDoorPivot) {
      leftDoorPivot.rotation.y = clamped * maxAngle;
    } else if (side === 'right' && rightDoorPivot) {
      rightDoorPivot.rotation.y = -clamped * maxAngle;
    }
  };

  const halfWidth = bodyWidth * 0.58;
  return {
    root,
    chassisGroup,
    wheels,
    frontWheelPivots,
    steeringWheel: steeringWheelGroup,
    leftDoorPivot,
    rightDoorPivot,
    setDoorOpen,
    setBoostActive,
    applyCustomization,
    headlightMat,
    taillightMat,
    leftIndicatorMat,
    rightIndicatorMat,
    boostFlames,
    seatOffset: new THREE.Vector3(-0.36, isSuv ? 0.32 : 0.2, -0.14),
    doorOffsets: [
      new THREE.Vector3(-(halfWidth + 0.68), 0, -0.05),
      new THREE.Vector3(halfWidth + 0.68, 0, -0.05),
    ],
    kind: spec.id,
    spec,
    halfWidth,
    halfLength: 2.38,
  };
}
