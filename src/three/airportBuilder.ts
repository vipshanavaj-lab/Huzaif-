import * as THREE from 'three';
import type { BoxCollider, WeatherShelterBox } from './cityBuilder';
import { buildCitizenNpc, CitizenNpcRig } from './npcBuilder';
import { drawOptimumSymbol, type TextureLibrary } from './textures';

export const AIRPORT_LOCATION = {
  name: 'OPTIMUM INTL AIRPORT',
  centerX: 280,
  centerZ: 0,
  dropoffX: 223.2,
  dropoffZ: 0,
  terminalDoorX: 234,
  terminalDoorZ: 0,
  gateExitX: 254,
  gateExitZ: 0,
  runwayX: 306,
  color: '#38bdf8',
} as const;

export interface AirlinerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  gearGroup: THREE.Group;
  fanBlades: THREE.Object3D[];
  landingBeamMat: THREE.MeshBasicMaterial;
  navBeaconMat: THREE.MeshBasicMaterial;
  strobeMat: THREE.MeshBasicMaterial;
  cabinEmissiveMat: THREE.MeshPhysicalMaterial;
  smokeGroup: THREE.Group;
  smokePuffs: THREE.Mesh[];
}

export interface AirportGroundVehicle {
  mesh: THREE.Group;
  baseX: number;
  baseZ: number;
  patrolAxis: 'x' | 'z';
  patrolSpan: number;
  speed: number;
  phase: number;
}

export interface AirportPassengerNpc {
  rig: CitizenNpcRig;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  delayFrac: number;
}

export interface AirportBuildResult {
  group: THREE.Group;
  airliner: AirlinerRig;
  passengers: AirportPassengerNpc[];
  groundStaff: CitizenNpcRig[];
  groundVehicles: AirportGroundVehicle[];
  radarDish: THREE.Group;
  slidingDoors: { left: THREE.Mesh; right: THREE.Mesh };
  weatherShelters: WeatherShelterBox[];
  update: (
    dt: number,
    elapsed: number,
    isNight: boolean,
    deplaneProgress: number,
    doorsOpenFrac: number,
    playerPos?: THREE.Vector3
  ) => void;
  setLandingSmoke: (intensity: number) => void;
}

function createAirportSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 224);
    grad.addColorStop(0, '#040a16');
    grad.addColorStop(0.5, '#0b1b34');
    grad.addColorStop(1, '#040a16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 224);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 208);

    drawOptimumSymbol(ctx, 114, 112, 112, 54, '#38bdf8', 8, '#38bdf8');
    drawOptimumSymbol(ctx, 910, 112, 112, 54, '#38bdf8', 8, '#38bdf8');

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 50px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 512, 92);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 24px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(subtitle, 512, 160);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPickupBayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
    ctx.fillRect(18, 18, 476, 476);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 14;
    ctx.setLineDash([34, 18]);
    ctx.strokeRect(20, 20, 472, 472);
    ctx.setLineDash([]);

    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 54px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIP PICKUP', 0, -34);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('FLASH ARRIVAL BAY', 0, 28);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRunwayStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#182030';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle concrete wear
    for (let i = 0; i < 400; i++) {
      const rx = (i * 73) % 512;
      const ry = (i * 139) % 1024;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(rx, ry, 14, 4);
    }

    // Outer white edge lines
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(20, 0, 10, 1024);
    ctx.fillRect(482, 0, 10, 1024);

    // Centerline dashed markings
    for (let y = 32; y < 990; y += 96) {
      ctx.fillRect(250, y, 12, 52);
    }

    // Touchdown piano-key threshold stripes at both ends
    for (let k = 0; k < 6; k++) {
      const kx = 54 + k * 34;
      const kxR = 304 + k * 34;
      ctx.fillRect(kx, 24, 18, 86);
      ctx.fillRect(kxR, 24, 18, 86);
      ctx.fillRect(kx, 914, 18, 86);
      ctx.fillRect(kxR, 914, 18, 86);
    }

    // Runway numbers
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('18R', 256, 178);
    ctx.save();
    ctx.translate(256, 846);
    ctx.rotate(Math.PI);
    ctx.fillText('36L', 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAirliner(textures: TextureLibrary): AirlinerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hullMat = new THREE.MeshPhysicalMaterial({
    map: textures.airlinerSkinMap,
    normalMap: textures.airlinerSkinNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    emissiveMap: textures.airlinerSkinEmissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.25,
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.34,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
  });
  const wingPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf0f7,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughness: 0.24,
    metalness: 0.38,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.38,
  });
  const navyBellyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f3d,
    roughness: 0.28,
    metalness: 0.56,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
  });
  const cyanAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.72,
    roughness: 0.24,
    metalness: 0.5,
  });
  const cockpitGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x06101f,
    roughness: 0.06,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  });
  const chromeLipMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: textures.brushedMetalRoughnessMap,
    roughness: 0.15,
    metalness: 0.94,
    envMapIntensity: 1.5,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.76,
  });
  const fanBladeMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.35,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    map: textures.tireTreadMap,
    color: 0x9ca3af,
    roughness: 0.84,
    metalness: 0.08,
  });
  const navBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const landingBeamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // 1. Contoured Aerodynamic Fuselage (tail at z=-13.8 .. nose radome at z=+12.6)
  // Profile points revolved around +Y then rotated (Y=PI, X=PI/2) so U=0.5 is belly, U=0.25/0.75 are port/starboard flanks
  const fuselageProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -13.8), // APU nozzle tip
    new THREE.Vector2(0.26, -13.3),
    new THREE.Vector2(0.56, -12.0),
    new THREE.Vector2(1.06, -9.8),
    new THREE.Vector2(1.48, -7.4),
    new THREE.Vector2(1.64, -5.2), // main cabin barrel
    new THREE.Vector2(1.66, 0.0),
    new THREE.Vector2(1.65, 5.4),
    new THREE.Vector2(1.56, 7.6),
    new THREE.Vector2(1.32, 9.2), // cockpit crown curve
    new THREE.Vector2(0.95, 10.6),
    new THREE.Vector2(0.52, 11.75),
    new THREE.Vector2(0.22, 12.35),
    new THREE.Vector2(0.01, 12.6), // nose radome tip
  ];
  const fuselageGeo = new THREE.LatheGeometry(fuselageProfile, 30);
  fuselageGeo.rotateY(Math.PI);
  fuselageGeo.rotateX(Math.PI / 2);
  fuselageGeo.computeVertexNormals();

  const fuselageMesh = new THREE.Mesh(fuselageGeo, hullMat);
  fuselageMesh.position.set(0, 2.82, 0);
  fuselageMesh.castShadow = true;
  fuselageMesh.receiveShadow = true;
  bodyGroup.add(fuselageMesh);

  // Dark metallic APU tail exhaust cone & radome nose cap seam ring
  const apuExhaust = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.3, 0.72, 14),
    darkMetalMat
  );
  apuExhaust.rotation.x = Math.PI / 2;
  apuExhaust.position.set(0, 2.82, -13.55);
  bodyGroup.add(apuExhaust);

  const noseRadome = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    navyBellyMat
  );
  noseRadome.rotation.x = Math.PI / 2;
  noseRadome.scale.set(1.02, 1.02, 1.45);
  noseRadome.position.set(0, 2.76, 11.98);
  bodyGroup.add(noseRadome);

  // Wing-to-fuselage aerodynamic belly fairing bulge
  const bellyFairing = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.76, 8.2),
    navyBellyMat
  );
  bellyFairing.position.set(0, 1.56, -0.2);
  bodyGroup.add(bellyFairing);

  // Dorsal VHF blade antennas & Satcom dome
  const satcomDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 10),
    wingPaintMat
  );
  satcomDome.scale.set(0.68, 0.48, 2.1);
  satcomDome.position.set(0, 4.46, -2.4);
  bodyGroup.add(satcomDome);

  [4.8, -5.6].forEach((az) => {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.34), wingPaintMat);
    blade.position.set(0, 4.62, az);
    blade.rotation.x = -0.3;
    bodyGroup.add(blade);
  });

  // Multi-pane curved Flight-Deck Cockpit Windshield + Metallic Mullion Frame
  const cockpitGroup = new THREE.Group();
  cockpitGroup.position.set(0, 3.24, 9.72);
  bodyGroup.add(cockpitGroup);

  const paneConfigs: Array<{ x: number; y: number; z: number; ry: number; rx: number; w: number; h: number }> = [
    { x: -0.34, y: 0.14, z: 0.42, ry: -0.26, rx: -0.52, w: 0.64, h: 0.46 },
    { x: 0.34, y: 0.14, z: 0.42, ry: 0.26, rx: -0.52, w: 0.64, h: 0.46 },
    { x: -0.82, y: 0.08, z: -0.02, ry: -0.86, rx: -0.36, w: 0.56, h: 0.42 },
    { x: 0.82, y: 0.08, z: -0.02, ry: 0.86, rx: -0.36, w: 0.56, h: 0.42 },
  ];
  paneConfigs.forEach((p) => {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(p.w + 0.07, p.h + 0.07, 0.06),
      darkMetalMat
    );
    frame.position.set(p.x, p.y, p.z);
    frame.rotation.set(p.rx, p.ry, 0);
    cockpitGroup.add(frame);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(p.w, p.h, 0.075),
      cockpitGlassMat
    );
    glass.position.set(p.x, p.y, p.z);
    glass.rotation.set(p.rx, p.ry, 0);
    cockpitGroup.add(glass);
  });

  // 2. Swept Tapered Vertical Stabilizer & Horizontal Tailplanes
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(4.2, 0);
  tailShape.lineTo(1.75, 4.75);
  tailShape.lineTo(-0.45, 4.75);
  tailShape.closePath();

  const tailFinGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  const tailFin = new THREE.Mesh(tailFinGeo, navyBellyMat);
  tailFin.rotation.y = Math.PI / 2;
  tailFin.position.set(-0.12, 3.65, -8.35);
  tailFin.castShadow = true;
  bodyGroup.add(tailFin);

  // Leading-edge brushed metal anti-ice trim on vertical fin
  const tailLeadingStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 5.15, 0.16),
    chromeLipMat
  );
  tailLeadingStrip.position.set(0, 6.02, -9.55);
  tailLeadingStrip.rotation.x = 0.43;
  bodyGroup.add(tailLeadingStrip);

  // Exact 4:5 aspect Optimum Logo on both sides of vertical tail fin
  const tailLogoMat = new THREE.MeshBasicMaterial({
    map: textures.optimumLogoMap,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const tailLogoPlaneR = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.85), tailLogoMat);
  tailLogoPlaneR.rotation.y = Math.PI / 2;
  tailLogoPlaneR.position.set(0.17, 6.15, -10.35);
  bodyGroup.add(tailLogoPlaneR);

  const tailLogoPlaneL = tailLogoPlaneR.clone();
  tailLogoPlaneL.rotation.y = -Math.PI / 2;
  tailLogoPlaneL.position.x = -0.17;
  bodyGroup.add(tailLogoPlaneL);

  // Swept Tapered Horizontal Stabilizers
  const hStabShape = new THREE.Shape();
  hStabShape.moveTo(0, 1.15);
  hStabShape.lineTo(3.95, -0.75);
  hStabShape.lineTo(3.95, -1.55);
  hStabShape.lineTo(0, -0.95);
  hStabShape.closePath();
  const hStabGeo = new THREE.ExtrudeGeometry(hStabShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  hStabGeo.rotateX(Math.PI / 2);
  [-1, 1].forEach((side) => {
    const hStab = new THREE.Mesh(hStabGeo, wingPaintMat);
    hStab.scale.x = side;
    hStab.position.set(side * 0.4, 3.22, -10.95);
    hStab.rotation.z = side * 0.06;
    hStab.castShadow = true;
    bodyGroup.add(hStab);
  });

  // 3. Swept Cambered Airfoil Main Wings, Flap-Track Fairings, Blended Winglets & High-Bypass Turbofans
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 2.35);
  wingShape.lineTo(10.6, -2.55);
  wingShape.lineTo(10.6, -3.75);
  wingShape.lineTo(0, -1.65);
  wingShape.closePath();
  const mainWingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  mainWingGeo.rotateX(Math.PI / 2);

  const fanBlades: THREE.Object3D[] = [];
  const detailGroup = new THREE.Group();
  const lowGroup = new THREE.Group();
  const planeLod = new THREE.LOD();
  planeLod.addLevel(detailGroup, 0);
  planeLod.addLevel(lowGroup, 165);
  bodyGroup.add(planeLod);

  const fanBladeGeo = new THREE.BoxGeometry(0.13, 0.72, 0.032);
  const flapFairingGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.55, 8);
  flapFairingGeo.rotateX(Math.PI / 2);

  [-1, 1].forEach((side) => {
    // Swept main wing
    const wing = new THREE.Mesh(mainWingGeo, wingPaintMat);
    wing.scale.x = side;
    wing.position.set(side * 1.15, 2.1, 0.25);
    wing.rotation.z = side * 0.065; // realistic positive wing dihedral
    wing.castShadow = true;
    wing.receiveShadow = true;
    bodyGroup.add(wing);

    // Metallic wing leading-edge slat strip
    const slat = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.09, 0.18), chromeLipMat);
    slat.position.set(side * 6.25, 2.36, 0.18);
    slat.rotation.y = side * -0.435;
    slat.rotation.z = side * 0.065;
    detailGroup.add(slat);

    // Under-wing flap-track actuator fairings (3 per wing)
    [3.1, 5.7, 8.2].forEach((fx, fi) => {
      const fPod = new THREE.Mesh(flapFairingGeo, wingPaintMat);
      fPod.position.set(side * fx, 1.98 + fx * 0.04, -1.65 - fi * 0.55);
      detailGroup.add(fPod);
    });

    // Blended canted winglet + Optimum cyan tip & navigation light
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.38, 1.05), navyBellyMat);
    winglet.position.set(side * 11.75, 3.38, -2.92);
    winglet.rotation.z = side * -0.24;
    winglet.rotation.x = -0.18;
    bodyGroup.add(winglet);

    const wingletStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.16), cyanAccentMat);
    wingletStripe.position.set(side * 11.78, 3.38, -2.52);
    wingletStripe.rotation.z = side * -0.24;
    wingletStripe.rotation.x = -0.18;
    bodyGroup.add(wingletStripe);

    // Wingtip Nav Light (Port Red / Starboard Green) + Wingtip White Strobe
    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff2d55 : 0x22c55e })
    );
    navLight.position.set(side * 11.65, 2.75, -2.42);
    bodyGroup.add(navLight);

    const tipStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), strobeMat);
    tipStrobe.position.set(side * 11.68, 2.77, -3.15);
    bodyGroup.add(tipStrobe);

    // Under-wing Engine Pylon & Sculpted High-Bypass Turbofan Nacelle
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 2.35), wingPaintMat);
    pylon.position.set(side * 4.1, 1.92, 0.35);
    pylon.castShadow = true;
    bodyGroup.add(pylon);

    const engGroup = new THREE.Group();
    engGroup.position.set(side * 4.1, 1.56, 1.12);
    bodyGroup.add(engGroup);

    const cowlGeo = new THREE.CylinderGeometry(0.84, 0.78, 2.65, 22, 1, true);
    cowlGeo.rotateX(Math.PI / 2);
    const cowl = new THREE.Mesh(cowlGeo, wingPaintMat);
    cowl.castShadow = true;
    engGroup.add(cowl);

    // Metallic anti-ice intake lip ring
    const intakeLip = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.075, 10, 22), chromeLipMat);
    intakeLip.position.z = 1.31;
    engGroup.add(intakeLip);

    // Dark intake inner barrel + aft exhaust nozzle + center exhaust cone
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.72, 2.58, 20, 1, true),
      darkMetalMat
    );
    barrel.rotation.x = Math.PI / 2;
    engGroup.add(barrel);

    const exhaustNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.44, 0.85, 16),
      darkMetalMat
    );
    exhaustNozzle.rotation.x = Math.PI / 2;
    exhaustNozzle.position.z = -1.42;
    engGroup.add(exhaustNozzle);

    const exhaustCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.78, 12),
      chromeLipMat
    );
    exhaustCone.rotation.x = -Math.PI / 2;
    exhaustCone.position.z = -1.85;
    engGroup.add(exhaustCone);

    // High-detail rotating 16-blade Fan Rotor + Conical Spinner (LOD 0)
    const fanRotor = new THREE.Group();
    fanRotor.position.z = 0.86;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 14), darkMetalMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.z = 0.22;
    fanRotor.add(spinner);

    const spinnerTip = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), cyanAccentMat);
    spinnerTip.position.z = 0.34;
    fanRotor.add(spinnerTip);

    for (let bi = 0; bi < 16; bi++) {
      const ang = (bi * Math.PI * 2) / 16;
      const bladePivot = new THREE.Group();
      bladePivot.rotation.z = ang;
      const blade = new THREE.Mesh(fanBladeGeo, fanBladeMat);
      blade.position.y = 0.38;
      blade.rotation.y = 0.38;
      bladePivot.add(blade);
      fanRotor.add(bladePivot);
    }
    detailGroup.add(fanRotor);
    // Sync rotor world position to nacelle
    engGroup.add(fanRotor);
    fanBlades.push(fanRotor);
  });

  // Top & Belly Red Anti-Collision Beacons
  const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), navBeaconMat);
  topBeacon.position.set(0, 4.52, 1.2);
  bodyGroup.add(topBeacon);

  const bellyBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), navBeaconMat);
  bellyBeacon.position.set(0, 1.15, -0.8);
  bodyGroup.add(bellyBeacon);

  // Volumetric Landing Light Cones + Nose Gear Headlamp
  const landingBeam = new THREE.Mesh(
    new THREE.ConeGeometry(2.4, 20, 16, 1, true),
    landingBeamMat
  );
  landingBeam.rotation.x = Math.PI / 2;
  landingBeam.position.set(0, 1.35, 19.2);
  bodyGroup.add(landingBeam);

  // 4. Detailed Tricycle Landing Gear (Oleo Struts, Torque Links, Bogies, Wheel Hubs & Doors)
  const gearGroup = new THREE.Group();
  bodyGroup.add(gearGroup);

  const addDetailedGear = (gx: number, gz: number, isMain: boolean) => {
    const gGrp = new THREE.Group();
    gGrp.position.set(gx, 0, gz);
    gearGroup.add(gGrp);

    const strutH = isMain ? 1.55 : 1.48;
    const wheelR = isMain ? 0.44 : 0.34;
    const wheelW = isMain ? 0.26 : 0.2;

    const mainStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(isMain ? 0.11 : 0.085, isMain ? 0.095 : 0.075, strutH, 10),
      chromeLipMat
    );
    mainStrut.position.y = wheelR + strutH * 0.5 - 0.1;
    gGrp.add(mainStrut);

    // Oleo torque scissor & drag brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.9, 0.09), darkMetalMat);
    brace.position.set(0, wheelR + 0.65, isMain ? 0.34 : -0.3);
    brace.rotation.x = isMain ? -0.45 : 0.42;
    gGrp.add(brace);

    // Gear bay doors
    const bayDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.95), wingPaintMat);
    bayDoor.position.set(gx >= 0 ? 0.36 : -0.36, 1.48, 0);
    gGrp.add(bayDoor);

    const zRows = isMain ? [-0.42, 0.42] : [0];
    zRows.forEach((rz) => {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), darkMetalMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, wheelR, rz);
      gGrp.add(axle);

      [-0.24, 0.24].forEach((wx) => {
        const tire = new THREE.Mesh(
          new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 16),
          tireMat
        );
        tire.rotation.z = Math.PI / 2;
        tire.position.set(wx, wheelR, rz);
        tire.castShadow = true;
        gGrp.add(tire);

        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, wheelW + 0.02, 12),
          chromeLipMat
        );
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, wheelR, rz);
        gGrp.add(hub);
      });
    });

    if (!isMain) {
      const taxiLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), strobeMat);
      taxiLamp.position.set(0, 1.05, 0.14);
      gGrp.add(taxiLamp);
    }
  };
  addDetailedGear(0, 8.65, false);
  addDetailedGear(-2.15, -0.75, true);
  addDetailedGear(2.15, -0.75, true);

  // Low-LOD distant placeholder hull (zero extra clutter beyond 165m)
  const lowWing = new THREE.Mesh(new THREE.BoxGeometry(21, 0.2, 3.2), wingPaintMat);
  lowWing.position.set(0, 2.2, -0.6);
  lowGroup.add(lowWing);

  // 5. Dynamic Volumetric Touchdown Tire Smoke Puffs
  const smokeGroup = new THREE.Group();
  smokeGroup.visible = false;
  root.add(smokeGroup);
  const smokePuffs: THREE.Mesh[] = [];
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const puffGeo = new THREE.SphereGeometry(0.68, 10, 8);
  for (let i = 0; i < 10; i++) {
    const puff = new THREE.Mesh(puffGeo, smokeMat);
    const sideX = i % 2 === 0 ? -2.15 : 2.15;
    puff.position.set(sideX + ((i % 3) - 1) * 0.35, 0.48 + (i % 4) * 0.16, -0.8 - i * 0.92);
    smokeGroup.add(puff);
    smokePuffs.push(puff);
  }

  return {
    root,
    bodyGroup,
    gearGroup,
    fanBlades,
    landingBeamMat,
    navBeaconMat,
    strobeMat,
    cabinEmissiveMat: hullMat,
    smokeGroup,
    smokePuffs,
  };
}

/**
 * Builds the 3D Optimum International Airport directly outside the East City Gateway:
 * - East Highway Connector (x = 208..236, z in [-12, 12])
 * - Glass & Steel Optimum International Airport Terminal (x = 234..254, z in [-34, 34])
 * - ATC Control Tower with rotating radar dish (x = 252, z = -52)
 * - Apron Gate & Boarding Ramp (x = 254..284, z in [-44, 44])
 * - Full North-South Runway with animated approach/edge/PAPI lights (x = 308, z in [-118, 118])
 * - Ground service vehicles, airport marshallers, deplaning passengers, and animated Commercial Airliner
 */
export function buildOptimumAirport(
  parentGroup: THREE.Group,
  colliders: BoxCollider[],
  weatherShelters: WeatherShelterBox[],
  cameraOccluders: THREE.Object3D[],
  textures: TextureLibrary
): AirportBuildResult {
  const group = new THREE.Group();
  parentGroup.add(group);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    color: 0x334155,
    roughness: 0.78,
    metalness: 0.16,
  });

  const apronConcreteMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    color: 0x73849c,
    roughness: 0.72,
    metalness: 0.14,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: textures.brushedMetalRoughnessMap,
    roughness: 0.32,
    metalness: 0.72,
  });

  const lightWallMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.42,
    metalness: 0.25,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const amberGlowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.22,
    depthWrite: false,
  });

  // 1. EAST CONNECTOR ROAD, VISITOR PARKING APRON & FULL AIRPORT TARMAC
  const connectorRoad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 24), asphaltMat);
  connectorRoad.position.set(215, -0.02, 0);
  connectorRoad.receiveShadow = true;
  group.add(connectorRoad);

  // Dedicated Airport Visitor Parking Apron (south of arrival lane for parked vehicles)
  const parkingApron = new THREE.Mesh(new THREE.BoxGeometry(14, 0.08, 12), asphaltMat);
  parkingApron.position.set(219, -0.02, -16);
  parkingApron.receiveShadow = true;
  group.add(parkingApron);

  const stallStripeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  [-18.2, -12.8].forEach((sz) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.18), stallStripeMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(218.5, 0.026, sz);
    group.add(line);
  });

  // Designated VIP Pickup Bay outside Terminal 01 curb (x = 220.6..225.6, z = -4.8..4.8)
  const pickupBayTex = textures.registerTexture(createPickupBayTexture(), true);
  const pickupBayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 9.2),
    new THREE.MeshBasicMaterial({
      map: pickupBayTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  pickupBayMesh.rotation.x = -Math.PI / 2;
  pickupBayMesh.position.set(AIRPORT_LOCATION.dropoffX, 0.028, AIRPORT_LOCATION.dropoffZ);
  group.add(pickupBayMesh);

  // Drop-off Curbside Sidewalk & Grounded Canopy (x = 225.8..234.0, top y = 0.18 — zero overlap with termFloor)
  const dropoffSidewalk = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.16, 66), apronConcreteMat);
  dropoffSidewalk.position.set(229.9, 0.10, 0);
  dropoffSidewalk.receiveShadow = true;
  group.add(dropoffSidewalk);

  // Instanced protective chrome & cyan curb bollards along x = 226.15 (vehicles blocked, pedestrians pass freely)
  const bollardZList = [-19.0, -15.2, -11.4, -7.6, -3.8, 3.8, 7.6, 11.4, 15.2, 19.0];
  const bollardPostInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.92, 10),
    steelMat,
    bollardZList.length
  );
  const bollardCapInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.1, 10),
    cyanGlowMat,
    bollardZList.length
  );
  bollardPostInst.castShadow = true;
  const bollardDummy = new THREE.Object3D();
  bollardZList.forEach((bz, bi) => {
    bollardDummy.position.set(226.15, 0.64, bz);
    bollardDummy.updateMatrix();
    bollardPostInst.setMatrixAt(bi, bollardDummy.matrix);

    bollardDummy.position.set(226.15, 1.12, bz);
    bollardDummy.updateMatrix();
    bollardCapInst.setMatrixAt(bi, bollardDummy.matrix);

    colliders.push({
      minX: 225.92,
      maxX: 226.38,
      minZ: bz - 0.24,
      maxZ: bz + 0.24,
      maxY: 1.5,
    });
  });
  bollardPostInst.instanceMatrix.needsUpdate = true;
  bollardPostInst.computeBoundingSphere();
  bollardCapInst.instanceMatrix.needsUpdate = true;
  bollardCapInst.computeBoundingSphere();
  group.add(bollardPostInst, bollardCapInst);

  // Vehicle-only curb & terminal portal barriers: cars can NEVER drive onto sidewalk or inside Terminal 01
  colliders.push(
    {
      minX: 225.75,
      maxX: 234.5,
      minZ: -33.5,
      maxZ: 33.5,
      maxY: 3.5,
      vehiclesOnly: true,
    },
    {
      minX: 234.0,
      maxX: 254.5,
      minZ: -5.0,
      maxZ: 5.0,
      maxY: 4.5,
      vehiclesOnly: true,
    }
  );

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.28, 28), steelMat);
  canopy.position.set(230.1, 5.2, 0);
  canopy.castShadow = true;
  group.add(canopy);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.1, 28.1), cyanGlowMat);
  canopyTrim.position.set(230.1, 5.02, 0);
  group.add(canopyTrim);

  // Grounded structural canopy support pillars (x = 226.5, seated on dropoffSidewalk y = 0.18..5.1)
  const canopyPillarGeo = new THREE.CylinderGeometry(0.2, 0.24, 4.92, 10);
  [-12.0, -4.5, 4.5, 12.0].forEach((pz) => {
    const pillar = new THREE.Mesh(canopyPillarGeo, steelMat);
    pillar.position.set(226.5, 2.64, pz);
    pillar.castShadow = true;
    group.add(pillar);
  });

  // Main Apron Pad (x = 250..294, z in [-116, 116], top y = 0.02)
  const apronPad = new THREE.Mesh(new THREE.BoxGeometry(44, 0.08, 232), apronConcreteMat);
  apronPad.position.set(272, -0.02, 0);
  apronPad.receiveShadow = true;
  group.add(apronPad);

  // North-South International Runway (x = 306, width 24m, length 236m, top y = 0.04)
  const runwayTex = textures.registerTexture(createRunwayStripeTexture(), true);
  const runwayMat = new THREE.MeshStandardMaterial({
    map: runwayTex,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.72,
    metalness: 0.14,
  });
  const runwayMesh = new THREE.Mesh(new THREE.BoxGeometry(24, 0.1, 236), runwayMat);
  runwayMesh.position.set(AIRPORT_LOCATION.runwayX, -0.01, 0);
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  // Taxiway connector bands linking Runway (x=294) to Apron (x=272)
  const taxiYellowMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  [-68, 0, 68].forEach((tz) => {
    const taxi = new THREE.Mesh(new THREE.BoxGeometry(26, 0.09, 12), asphaltMat);
    taxi.position.set(290, -0.015, tz);
    taxi.receiveShadow = true;
    group.add(taxi);

    const yellowLine = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.36), taxiYellowMat);
    yellowLine.rotation.x = -Math.PI / 2;
    yellowLine.position.set(289, 0.045, tz);
    group.add(yellowLine);
  });

  // 2. SLEEK GLASS & STEEL TERMINAL BUILDING (x = 234..254, z in [-32, 32], floor top = 0.22)
  const termFloor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.24, 64), apronConcreteMat);
  termFloor.position.set(244, 0.1, 0);
  termFloor.receiveShadow = true;
  group.add(termFloor);

  // Terminal Roof Wing (curved aerodynamic overhang)
  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(23.5, 1.3, 66), steelMat);
  termRoof.position.set(244, 8.2, 0);
  termRoof.castShadow = true;
  group.add(termRoof);
  cameraOccluders.push(termRoof);

  const roofAccent = new THREE.Mesh(new THREE.BoxGeometry(23.7, 0.18, 66.2), cyanGlowMat);
  roofAccent.position.set(244, 8.92, 0);
  group.add(roofAccent);

  // Terminal Glass Facades & Side Wings (leaving Arrival Doorway at x=234 & Apron Portal at x=254, z in [-3.5, 3.5] open)
  [-1, 1].forEach((side) => {
    const zCtr = side * 17.75;
    // West glass wall wing facing drop-off lane
    const westWing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.6, 28.5), glassMat);
    westWing.position.set(234.2, 4.0, zCtr);
    group.add(westWing);
    // East apron glass wing facing parked aircraft (leaves concourse gate portal open at z in [-3.5, 3.5])
    const eastWing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.6, 28.5), glassMat);
    eastWing.position.set(253.8, 4.0, zCtr);
    group.add(eastWing);

    colliders.push({
      minX: 233.6,
      maxX: 254.4,
      minZ: zCtr - 14.3,
      maxZ: zCtr + 14.3,
      maxY: 9.0,
    });

    // Steel columns along drop-off & apron (skip kz=0 on west wall so sliding arrival doors stay clear)
    for (let kz = -28; kz <= 28; kz += 14) {
      if (kz === 0) continue;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 8.0, 10), steelMat);
      col.position.set(side < 0 ? 234.1 : 253.9, 4.0, kz);
      col.castShadow = true;
      group.add(col);
    }

    // End walls
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(20, 7.8, 0.6), lightWallMat);
    endWall.position.set(244, 4.1, side * 31.8);
    endWall.castShadow = true;
    group.add(endWall);
  });

  // Portal jamb framing columns flanking Arrival & Apron doors (z = ±3.8)
  [-3.8, 3.8].forEach((jz) => {
    const westJamb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.8, 10), steelMat);
    westJamb.position.set(234.1, 4.0, jz);
    westJamb.castShadow = true;
    const eastJamb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.8, 10), steelMat);
    eastJamb.position.set(253.9, 4.0, jz);
    eastJamb.castShadow = true;
    group.add(westJamb, eastJamb);
  });

  // Arrival Sliding Glass Doors facing West Drop-off Lane (x = 234.1, z in [-3.2, 3.2])
  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.2, 3.1), glassMat);
  doorLeft.position.set(234.1, 2.32, -1.55);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.2, 3.1), glassMat);
  doorRight.position.set(234.1, 2.32, 1.55);
  group.add(doorLeft, doorRight);

  // Illuminated "OPTIMUM INTERNATIONAL AIRPORT" Facade Sign neatly between canopy (5.34) & roof (7.55)
  const signTex = textures.registerTexture(
    createAirportSignTexture(
      'OPTIMUM INTERNATIONAL AIRPORT',
      'VIP ARRIVALS · TERMINAL 01'
    ),
    true
  );
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.9, 16.5), steelMat);
  signFrame.position.set(233.6, 6.55, 0);
  group.add(signFrame);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(15.8, 1.65),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signFace.rotation.y = -Math.PI / 2;
  signFace.position.set(233.38, 6.55, 0);
  group.add(signFace);

  weatherShelters.push({
    minX: 233.5,
    maxX: 254.5,
    minZ: -32.2,
    maxZ: 32.2,
    roofY: 9.0,
    isEnterable: true,
    floorY: 0.22,
  });

  // 3. ATC CONTROL TOWER (x = 252, z = -52)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(252, 0, -52);
  group.add(towerGroup);

  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 3.5, 12), steelMat);
  towerBase.position.y = 1.75;
  towerBase.castShadow = true;
  towerGroup.add(towerBase);

  const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 22, 12), lightWallMat);
  towerShaft.position.y = 14.5;
  towerShaft.castShadow = true;
  towerGroup.add(towerShaft);

  const cabPod = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.0, 3.6, 12), glassMat);
  cabPod.position.y = 26.8;
  towerGroup.add(cabPod);

  const cabCap = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.5, 0.9, 12), steelMat);
  cabCap.position.y = 29.0;
  towerGroup.add(cabCap);

  const radarDish = new THREE.Group();
  radarDish.position.y = 30.2;
  const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.4, 8), steelMat);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.22), cyanGlowMat);
  radarBar.position.y = 0.7;
  radarDish.add(radarMast, radarBar);
  towerGroup.add(radarDish);

  colliders.push({
    minX: 247.5,
    maxX: 256.5,
    minZ: -56.5,
    maxZ: -47.5,
    maxY: 32,
  });

  // 4. ANIMATED INSTANCED RUNWAY EDGE & APPROACH LIGHTS
  const lightBulbGeo = new THREE.SphereGeometry(0.26, 8, 6);
  const runwayEdgeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const approachAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  const edgePositions: Array<[number, number]> = [];
  for (let lz = -114; lz <= 114; lz += 12) {
    edgePositions.push([AIRPORT_LOCATION.runwayX - 12.6, lz]);
    edgePositions.push([AIRPORT_LOCATION.runwayX + 12.6, lz]);
  }
  const edgeLightsInst = new THREE.InstancedMesh(lightBulbGeo, runwayEdgeMat, edgePositions.length);
  const dummy = new THREE.Object3D();
  edgePositions.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, 0.26, lz);
    dummy.updateMatrix();
    edgeLightsInst.setMatrixAt(idx, dummy.matrix);
  });
  edgeLightsInst.instanceMatrix.needsUpdate = true;
  edgeLightsInst.computeBoundingSphere();
  group.add(edgeLightsInst);

  const approachPositions: Array<[number, number]> = [];
  for (let k = 1; k <= 6; k++) {
    approachPositions.push([AIRPORT_LOCATION.runwayX - 4, -118 - k * 8]);
    approachPositions.push([AIRPORT_LOCATION.runwayX + 4, -118 - k * 8]);
  }
  const approachInst = new THREE.InstancedMesh(
    lightBulbGeo,
    approachAmberMat,
    approachPositions.length
  );
  const approachBaseInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.36, 8),
    steelMat,
    approachPositions.length
  );
  approachPositions.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, 0.3, lz);
    dummy.updateMatrix();
    approachInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, 0.08, lz);
    dummy.updateMatrix();
    approachBaseInst.setMatrixAt(idx, dummy.matrix);
  });
  approachInst.instanceMatrix.needsUpdate = true;
  approachInst.computeBoundingSphere();
  approachBaseInst.instanceMatrix.needsUpdate = true;
  approachBaseInst.computeBoundingSphere();
  group.add(approachInst, approachBaseInst);

  // Perimeter Security Fence & Colliders keeping player safely inside airport bounds (x <= 346, |z| <= 118)
  const fencePostGeo = new THREE.BoxGeometry(0.24, 2.2, 0.24);
  const fenceMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.6,
  });
  const fencePositions: Array<[number, number]> = [];
  for (let fz = -118; fz <= 118; fz += 8) {
    fencePositions.push([344, fz]);
  }
  for (let fx = 212; fx <= 344; fx += 8) {
    fencePositions.push([fx, -118]);
    fencePositions.push([fx, 118]);
  }
  const fenceInst = new THREE.InstancedMesh(fencePostGeo, fenceMat, fencePositions.length);
  fencePositions.forEach(([fx, fz], idx) => {
    dummy.position.set(fx, 1.1, fz);
    dummy.updateMatrix();
    fenceInst.setMatrixAt(idx, dummy.matrix);
  });
  fenceInst.instanceMatrix.needsUpdate = true;
  fenceInst.computeBoundingSphere();
  group.add(fenceInst);

  // Airport boundary colliders (x=344 east, z=-118 north, z=118 south, west gap [210, |z|>12.5])
  colliders.push(
    { minX: 342, maxX: 350, minZ: -124, maxZ: 124, maxY: 4 },
    { minX: 208, maxX: 348, minZ: -124, maxZ: -117, maxY: 4 },
    { minX: 208, maxX: 348, minZ: 117, maxZ: 124, maxY: 4 }
  );

  // 5. AIRPORT SERVICE VEHICLES (Fuel Tanker, Baggage Cart Tug, Follow-Me Marshalling Car)
  const groundVehicles: AirportGroundVehicle[] = [];
  const createServiceTruck = (
    colorHex: number,
    beaconHex: number,
    isFuelTanker: boolean,
    bx: number,
    bz: number,
    axis: 'x' | 'z',
    span: number,
    speed: number,
    phase: number
  ) => {
    const vGrp = new THREE.Group();
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.55, 2.0),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.45 })
    );
    cab.position.set(0, 1.0, 1.2);
    cab.castShadow = true;
    vGrp.add(cab);

    const rearMesh = new THREE.Mesh(
      isFuelTanker
        ? new THREE.CylinderGeometry(0.92, 0.92, 3.2, 12)
        : new THREE.BoxGeometry(1.85, 0.95, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 })
    );
    if (isFuelTanker) rearMesh.rotation.x = Math.PI / 2;
    rearMesh.position.set(0, 1.15, -1.2);
    rearMesh.castShadow = true;
    vGrp.add(rearMesh);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.22, 8),
      new THREE.MeshBasicMaterial({ color: beaconHex })
    );
    beacon.position.set(0, 1.9, 1.2);
    vGrp.add(beacon);

    vGrp.position.set(bx, 0.02, bz);
    group.add(vGrp);
    groundVehicles.push({
      mesh: vGrp,
      baseX: bx,
      baseZ: bz,
      patrolAxis: axis,
      patrolSpan: span,
      speed,
      phase,
    });
  };

  createServiceTruck(0xf59e0b, 0xfbbf24, true, 266, -34, 'z', 18, 0.42, 0.2);
  createServiceTruck(0x0284c7, 0x38bdf8, false, 260, 32, 'z', 14, 0.55, 1.4);
  createServiceTruck(0xfacc15, 0x38bdf8, false, 286, -24, 'z', 22, 0.65, 2.6);

  // 6. GROUND STAFF NPCS (Marshalling Crew near Gate & Baggage Stand)
  const groundStaff: CitizenNpcRig[] = [];
  const staffSpots: Array<{ x: number; z: number; yaw: number; jacket: number }> = [
    { x: 259, z: -9, yaw: Math.PI / 2, jacket: 0xeab308 },
    { x: 259, z: 9, yaw: Math.PI / 2, jacket: 0xeab308 },
    { x: 249, z: 14, yaw: -Math.PI / 2, jacket: 0x0284c7 },
  ];
  staffSpots.forEach((st, idx) => {
    const npc = buildCitizenNpc(
      {
        archetype: 'engineer',
        jacketColor: st.jacket,
        pantsColor: 0x0f172a,
        skinColor: idx % 2 === 0 ? 0xd6b092 : 0xb88662,
        hairColor: 0x1e293b,
        accentColor: 0xfacc15,
        hasVisor: false,
        hasCap: true,
      },
      textures
    );
    // Glowing marshalling baton in right hand
    const wand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    wand.position.set(0, -0.58, 0.14);
    wand.rotation.x = Math.PI / 2;
    npc.rightArm.add(wand);

    npc.group.position.set(st.x, st.x < 254 ? 0.22 : 0.02, st.z);
    npc.group.rotation.y = st.yaw;
    group.add(npc.group);
    groundStaff.push(npc);
  });

  // 7. DEPLANING PASSENGERS (walk from parked airplane stairs into terminal gate)
  const passengers: AirportPassengerNpc[] = [];
  const passengerCols = [0x1e3a5f, 0x3f2e56, 0x1b4332, 0x7c2d12, 0x334155];
  for (let i = 0; i < 5; i++) {
    const pax = buildCitizenNpc(
      {
        archetype: i % 2 === 0 ? 'commuter' : 'lounger',
        jacketColor: passengerCols[i],
        pantsColor: 0x0f172a,
        skinColor: i % 2 === 0 ? 0xe2e8f0 : 0xd6b092,
        hairColor: 0x1e293b,
        accentColor: 0x38bdf8,
        hasBackpack: i % 2 === 0,
      },
      textures
    );
    pax.group.visible = false;
    group.add(pax.group);
    passengers.push({
      rig: pax,
      startX: 266,
      startZ: 2.2 + (i % 2 === 0 ? -0.4 : 0.4),
      endX: 249,
      endZ: (i - 2) * 0.85,
      delayFrac: i * 0.12,
    });
  }

  // 8. 3D COMMERCIAL JETLINER (animated during FLASH AIRPORT ARRIVAL)
  const airliner = buildAirliner(textures);
  airliner.root.position.set(270, 0.02, -4);
  airliner.root.rotation.y = -Math.PI * 0.25;
  group.add(airliner.root);

  return {
    group,
    airliner,
    passengers,
    groundStaff,
    groundVehicles,
    radarDish,
    slidingDoors: { left: doorLeft, right: doorRight },
    weatherShelters,
    setLandingSmoke: (intensity: number) => {
      airliner.smokeGroup.visible = intensity > 0.02;
      if (intensity > 0.02) {
        const clamped = THREE.MathUtils.clamp(intensity, 0, 1);
        airliner.smokePuffs.forEach((p, idx) => {
          const drift = 1 - clamped;
          const sideX = idx % 2 === 0 ? -2.15 : 2.15;
          p.position.set(
            sideX + ((idx % 3) - 1) * (0.35 + drift * 0.55),
            0.48 + (idx % 4) * 0.18 + drift * 1.1,
            -0.8 - idx * (0.85 + drift * 0.65)
          );
          p.scale.setScalar(0.58 + clamped * (0.75 + idx * 0.1) + drift * 0.55);
          (p.material as THREE.MeshBasicMaterial).opacity = clamped * 0.42;
        });
      }
    },
    update: (dt, elapsed, isNight, deplaneProgress, doorsOpenFrac, playerPos) => {
      // Sliding terminal arrival doors
      const shift = THREE.MathUtils.clamp(doorsOpenFrac, 0, 1) * 2.8;
      doorLeft.position.z = -1.55 - shift;
      doorRight.position.z = 1.55 + shift;

      if (playerPos && deplaneProgress <= 0 && doorsOpenFrac <= 0.01) {
        const dx = playerPos.x - 260;
        const dz = playerPos.z;
        if (dx * dx + dz * dz > 205 * 205) {
          return;
        }
      }

      radarDish.rotation.y += dt * 1.4;

      // Airliner turbofan rotation, cabin lighting & dual beacon/strobe flash
      for (let i = 0; i < airliner.fanBlades.length; i++) {
        airliner.fanBlades[i].rotation.z += dt * 20;
      }
      const beaconOn = Math.sin(elapsed * 6.4) > 0.55;
      const strobeFlash = (elapsed % 1.4) < 0.12 || ((elapsed % 1.4) > 0.2 && (elapsed % 1.4) < 0.3);
      airliner.navBeaconMat.color.setHex(beaconOn ? 0xff2d55 : 0x450a14);
      airliner.strobeMat.color.setHex(strobeFlash ? 0xffffff : 0x334155);
      airliner.landingBeamMat.opacity = isNight ? 0.24 : 0.1;
      airliner.cabinEmissiveMat.emissiveIntensity = isNight ? 0.92 : 0.16;

      // Runway light pulse
      const runwayPulse = isNight ? 1.0 : 0.72;
      runwayEdgeMat.color.setScalar(0.75 + 0.25 * Math.sin(elapsed * 2.5)).multiplyScalar(runwayPulse);
      void amberGlowMat;

      // Ground vehicles patrolling apron
      for (let i = 0; i < groundVehicles.length; i++) {
        const gv = groundVehicles[i];
        const s = Math.sin(elapsed * gv.speed + gv.phase);
        const dir = Math.cos(elapsed * gv.speed + gv.phase) >= 0 ? 1 : -1;
        if (gv.patrolAxis === 'z') {
          gv.mesh.position.set(gv.baseX, 0.02, gv.baseZ + s * gv.patrolSpan);
          gv.mesh.rotation.y = dir > 0 ? 0 : Math.PI;
        } else {
          gv.mesh.position.set(gv.baseX + s * gv.patrolSpan, 0.02, gv.baseZ);
          gv.mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      }

      // Ground crew marshalling wave
      for (let i = 0; i < groundStaff.length; i++) {
        const st = groundStaff[i];
        st.rightArm.rotation.x = -1.6 + Math.sin(elapsed * 4.2 + i) * 0.45;
        st.leftArm.rotation.x = -1.5 + Math.cos(elapsed * 4.2 + i) * 0.4;
      }

      // Deplaning passengers walking from plane stairs into terminal
      for (let i = 0; i < passengers.length; i++) {
        const p = passengers[i];
        if (deplaneProgress <= 0 || deplaneProgress >= 1) {
          p.rig.group.visible = false;
          continue;
        }
        const localT = THREE.MathUtils.clamp((deplaneProgress - p.delayFrac) / 0.48, 0, 1);
        if (localT <= 0 || localT >= 1) {
          p.rig.group.visible = false;
          continue;
        }
        p.rig.group.visible = true;
        const px = THREE.MathUtils.lerp(p.startX, p.endX, localT);
        const pz = THREE.MathUtils.lerp(p.startZ, p.endZ, localT);
        p.rig.group.position.set(px, px >= 254 ? 0.02 : 0.22, pz);
        p.rig.group.rotation.y = Math.atan2(p.endX - p.startX, p.endZ - p.startZ);
        const swing = Math.sin(elapsed * 6.5 + i * 1.1) * 0.45;
        p.rig.leftLeg.rotation.x = swing;
        p.rig.rightLeg.rotation.x = -swing;
        p.rig.leftArm.rotation.x = -swing * 0.8;
        p.rig.rightArm.rotation.x = swing * 0.8;
      }
    },
  };
}
