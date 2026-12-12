import * as THREE from 'three';

export type TrafficVehicleStyle = 'sedan' | 'taxi' | 'van' | 'coupe';

export interface TrafficVehicleRig {
  group: THREE.Group;
  chassis: THREE.Mesh;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshBasicMaterial;
  taillightMat: THREE.MeshBasicMaterial;
  halfWidth: number;
  halfLength: number;
  wheelRadius: number;
}

interface SharedTrafficGeo {
  wheelGeo: THREE.CylinderGeometry;
  vanWheelGeo: THREE.CylinderGeometry;
  hubGeo: THREE.CylinderGeometry;
  sedanChassisGeo: THREE.BoxGeometry;
  sedanCabinGeo: THREE.BoxGeometry;
  sedanRoofGeo: THREE.BoxGeometry;
  coupeChassisGeo: THREE.BoxGeometry;
  coupeCabinGeo: THREE.BoxGeometry;
  spoilerWingGeo: THREE.BoxGeometry;
  spoilerStrutGeo: THREE.BoxGeometry;
  vanChassisGeo: THREE.BoxGeometry;
  vanCargoGeo: THREE.BoxGeometry;
  vanStripeGeo: THREE.BoxGeometry;
  taxiSignGeo: THREE.BoxGeometry;
  bumperGeo: THREE.BoxGeometry;
  lightBarGeo: THREE.BoxGeometry;
  wheelMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  taxiSignMat: THREE.MeshBasicMaterial;
  courierAccentMat: THREE.MeshBasicMaterial;
}

let sharedGeo: SharedTrafficGeo | null = null;

function getSharedTrafficGeo(): SharedTrafficGeo {
  if (sharedGeo) return sharedGeo;
  sharedGeo = {
    wheelGeo: new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12),
    vanWheelGeo: new THREE.CylinderGeometry(0.41, 0.41, 0.28, 12),
    hubGeo: new THREE.CylinderGeometry(0.21, 0.21, 0.26, 10),
    sedanChassisGeo: new THREE.BoxGeometry(1.88, 0.56, 4.18),
    sedanCabinGeo: new THREE.BoxGeometry(1.52, 0.52, 1.92),
    sedanRoofGeo: new THREE.BoxGeometry(1.48, 0.08, 1.56),
    coupeChassisGeo: new THREE.BoxGeometry(1.94, 0.48, 4.28),
    coupeCabinGeo: new THREE.BoxGeometry(1.5, 0.44, 1.75),
    spoilerWingGeo: new THREE.BoxGeometry(1.66, 0.06, 0.28),
    spoilerStrutGeo: new THREE.BoxGeometry(0.08, 0.2, 0.16),
    vanChassisGeo: new THREE.BoxGeometry(2.04, 0.58, 4.72),
    vanCargoGeo: new THREE.BoxGeometry(1.96, 1.18, 3.15),
    vanStripeGeo: new THREE.BoxGeometry(2.0, 0.14, 2.8),
    taxiSignGeo: new THREE.BoxGeometry(0.66, 0.18, 0.28),
    bumperGeo: new THREE.BoxGeometry(1.9, 0.22, 0.22),
    lightBarGeo: new THREE.BoxGeometry(1.48, 0.13, 0.08),
    wheelMat: new THREE.MeshStandardMaterial({ color: 0x111319, roughness: 0.85 }),
    rimMat: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 }),
    glassMat: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.35,
      envMapIntensity: 1.35,
    }),
    trimMat: new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 0.5 }),
    taxiSignMat: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    courierAccentMat: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  };
  for (const val of Object.values(sharedGeo)) {
    if (val instanceof THREE.BufferGeometry) {
      val.userData.shared = true;
    }
  }
  return sharedGeo;
}

export function buildTrafficVehicle(
  style: TrafficVehicleStyle,
  bodyMat: THREE.MeshStandardMaterial
): TrafficVehicleRig {
  const g = getSharedTrafficGeo();
  const group = new THREE.Group();

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });

  let chassis: THREE.Mesh;
  let halfWidth = 0.98;
  let halfLength = 2.12;
  let wheelRadius = 0.36;
  let wheelX = 0.94;
  let wheelZ = 1.32;

  if (style === 'van') {
    halfWidth = 1.05;
    halfLength = 2.38;
    wheelRadius = 0.41;
    wheelX = 1.0;
    wheelZ = 1.48;

    chassis = new THREE.Mesh(g.vanChassisGeo, bodyMat);
    chassis.position.y = 0.6;
    chassis.castShadow = true;
    group.add(chassis);

    const cargo = new THREE.Mesh(g.vanCargoGeo, bodyMat);
    cargo.position.set(0, 1.42, -0.58);
    cargo.castShadow = true;
    group.add(cargo);

    const sideStripe = new THREE.Mesh(g.vanStripeGeo, g.courierAccentMat);
    sideStripe.position.set(0, 1.25, -0.58);
    group.add(sideStripe);

    const cabGlass = new THREE.Mesh(g.sedanCabinGeo, g.glassMat);
    cabGlass.position.set(0, 1.25, 1.05);
    group.add(cabGlass);

    const hl = new THREE.Mesh(g.lightBarGeo, headlightMat);
    hl.position.set(0, 0.72, 2.37);
    group.add(hl);

    const tl = new THREE.Mesh(g.lightBarGeo, taillightMat);
    tl.position.set(0, 0.85, -2.37);
    group.add(tl);
  } else if (style === 'coupe') {
    halfWidth = 1.0;
    halfLength = 2.16;

    chassis = new THREE.Mesh(g.coupeChassisGeo, bodyMat);
    chassis.position.y = 0.5;
    chassis.castShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(g.coupeCabinGeo, g.glassMat);
    cabin.position.set(0, 0.94, -0.18);
    group.add(cabin);

    const wing = new THREE.Mesh(g.spoilerWingGeo, g.trimMat);
    wing.position.set(0, 0.94, -1.86);
    group.add(wing);

    [-0.58, 0.58].forEach((sx) => {
      const strut = new THREE.Mesh(g.spoilerStrutGeo, g.trimMat);
      strut.position.set(sx, 0.82, -1.86);
      group.add(strut);
    });

    const hl = new THREE.Mesh(g.lightBarGeo, headlightMat);
    hl.position.set(0, 0.58, 2.15);
    group.add(hl);

    const tl = new THREE.Mesh(g.lightBarGeo, taillightMat);
    tl.position.set(0, 0.62, -2.15);
    group.add(tl);
  } else {
    chassis = new THREE.Mesh(g.sedanChassisGeo, bodyMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    group.add(chassis);

    const frontBumper = new THREE.Mesh(g.bumperGeo, g.trimMat);
    frontBumper.position.set(0, 0.34, 2.08);
    group.add(frontBumper);

    const rearBumper = new THREE.Mesh(g.bumperGeo, g.trimMat);
    rearBumper.position.set(0, 0.35, -2.08);
    group.add(rearBumper);

    const cabin = new THREE.Mesh(g.sedanCabinGeo, g.glassMat);
    cabin.position.set(0, 1.08, -0.18);
    group.add(cabin);

    const roofCap = new THREE.Mesh(g.sedanRoofGeo, bodyMat);
    roofCap.position.set(0, 1.35, -0.2);
    group.add(roofCap);

    if (style === 'taxi') {
      const sign = new THREE.Mesh(g.taxiSignGeo, g.taxiSignMat);
      sign.position.set(0, 1.48, -0.15);
      group.add(sign);
    }

    const hl = new THREE.Mesh(g.lightBarGeo, headlightMat);
    hl.position.set(0, 0.64, 2.1);
    group.add(hl);

    const tl = new THREE.Mesh(g.lightBarGeo, taillightMat);
    tl.position.set(0, 0.68, -2.1);
    group.add(tl);
  }

  const wheels: THREE.Mesh[] = [];
  const wGeo = style === 'van' ? g.vanWheelGeo : g.wheelGeo;
  [
    [-wheelX, wheelZ],
    [wheelX, wheelZ],
    [-wheelX, -wheelZ],
    [wheelX, -wheelZ],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wGeo, g.wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wheelRadius, wz);
    const hub = new THREE.Mesh(g.hubGeo, g.rimMat);
    w.add(hub);
    group.add(w);
    wheels.push(w);
  });

  return {
    group,
    chassis,
    wheels,
    headlightMat,
    taillightMat,
    halfWidth,
    halfLength,
    wheelRadius,
  };
}
