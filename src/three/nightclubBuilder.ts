import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GraphicsQuality } from '../types/game';
import { BoxCollider, WeatherShelterBox } from './cityBuilder';
import { buildCitizenNpc, CitizenNpcRig } from './npcBuilder';
import { drawOptimumSymbol, TextureLibrary } from './textures';

export const NIGHTCLUB_LOCATION = {
  name: 'OPTIMUM NIGHTCLUB',
  centerX: -126,
  centerZ: 42,
  entranceX: -126,
  entranceZ: 17.5,
  color: '#c084fc',
} as const;

// Club architectural footprint at West-Central Block (-126, 42)
// x in [-148, -104] (44m wide), z in [21, 63] (42m deep)
const CX = -126;
const CZ = 42;
const MIN_X = -148;
const MAX_X = -104;
const MIN_Z = 21;
const MAX_Z = 63;
const FLOOR_Y = 0.3;
const WALL_H = 9.0;

type ClubDanceStyle =
  | 'rave_arms'
  | 'groove_step'
  | 'head_nod'
  | 'crowd_cheer'
  | 'dj'
  | 'bartender'
  | 'seated'
  | 'host';

interface ClubPatron {
  rig: CitizenNpcRig;
  style: ClubDanceStyle;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseYaw: number;
  phase: number;
}

interface SpotlightRig {
  headPivot: THREE.Group;
  yokePivot: THREE.Group;
  coneMat: THREE.MeshBasicMaterial;
  lensMat: THREE.MeshBasicMaterial;
  poolMesh?: THREE.Mesh;
  poolMat?: THREE.MeshBasicMaterial;
  baseYaw: number;
  speed: number;
  phase: number;
  originX: number;
  originY: number;
  originZ: number;
}

interface LaserRig {
  pivot: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  baseYaw: number;
  speed: number;
  phase: number;
}

export interface NightclubBuildResult {
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  vipBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  danceFloorBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  barTrigger: { x: number; z: number; radius: number };
  vipTrigger: { x: number; z: number; radius: number };
  djTrigger: { x: number; z: number; radius: number };
  weatherShelters: WeatherShelterBox[];
  doorZone: {
    cx: number;
    cz: number;
    halfWidth: number;
    ceilingY: number;
    getOpenAmount: () => number;
  };
  setVipUnlocked: (unlocked: boolean) => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    beatPulse: number,
    musicPlaying: boolean,
    bassEnergy?: number,
    spectrumBands?: number[],
    songSection?: string,
    remotePositions?: Array<{ x: number; z: number }>
  ) => void;
  getFloorHeight: (x: number, z: number) => number;
}

function createClubSignTexture(
  title: string,
  subtitle: string,
  accentA = '#22d3ee',
  accentB = '#c084fc'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 256);
    grad.addColorStop(0, '#050816');
    grad.addColorStop(0.5, '#160d34');
    grad.addColorStop(1, '#050c1f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    const strokeGrad = ctx.createLinearGradient(0, 0, 1024, 0);
    strokeGrad.addColorStop(0, accentA);
    strokeGrad.addColorStop(0.5, accentB);
    strokeGrad.addColorStop(1, accentA);
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);

    // Side audio wave bars
    for (let i = 0; i < 6; i++) {
      const barH = 38 + ((i * 37) % 90);
      ctx.fillStyle = i % 2 === 0 ? accentA : accentB;
      ctx.fillRect(38 + i * 16, 128 - barH * 0.5, 9, barH);
      ctx.fillRect(977 - i * 16, 128 - barH * 0.5, 9, barH);
    }

    ctx.save();
    ctx.shadowColor = accentA;
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 72px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 512, 102);
    ctx.restore();

    ctx.fillStyle = accentA;
    ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subtitle, 512, 178);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSideWingBannerTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, '#070a1c');
    grad.addColorStop(0.5, '#190e3a');
    grad.addColorStop(1, '#071426');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 768);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 3;
    for (let y = 40; y < 740; y += 36) {
      ctx.beginPath();
      ctx.moveTo(26, y);
      ctx.lineTo(128, y - 16);
      ctx.lineTo(230, y);
      ctx.stroke();
    }

    drawOptimumSymbol(ctx, 128, 170, 152, 86, '#22d3ee', 14, '#22d3ee');
    drawOptimumSymbol(ctx, 128, 598, 152, 86, '#c084fc', 14, '#c084fc');

    ctx.save();
    ctx.translate(128, 384);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 16;
    ctx.fillText(label, 0, 0);
    ctx.restore();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 752);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildOptimumNightclub(
  cityGroup: THREE.Group,
  colliders: BoxCollider[],
  cameraOccluders: THREE.Object3D[],
  textures?: TextureLibrary,
  isSoftwareGl = false
): NightclubBuildResult {
  const group = new THREE.Group();
  cityGroup.add(group);

  // Architectural & PBR Materials
  const exteriorWallMat = new THREE.MeshStandardMaterial({
    color: 0x090d1c,
    roughness: 0.56,
    metalness: 0.36,
    normalMap: textures?.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 0.65,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0x0f162b,
    roughness: 0.44,
    metalness: 0.42,
    aoMap: textures?.architecturalAoMap,
    aoMapIntensity: 0.55,
  });
  const acousticSlatMat = new THREE.MeshStandardMaterial({
    color: 0x161f38,
    roughness: 0.52,
    metalness: 0.28,
  });
  const clubFloorMat = new THREE.MeshStandardMaterial({
    map: textures?.clubFloorMap ?? null,
    roughnessMap: textures?.clubFloorRoughnessMap ?? null,
    color: textures?.clubFloorMap ? 0xdbeafe : 0x0b1020,
    roughness: 0.2,
    metalness: 0.52,
    envMapIntensity: 1.4,
  });
  const vipFloorMat = new THREE.MeshStandardMaterial({
    color: 0x20133d,
    roughness: 0.22,
    metalness: 0.42,
    envMapIntensity: 1.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.26,
    metalness: 0.9,
    normalMap: textures?.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: textures?.brushedMetalRoughnessMap,
    envMapIntensity: 1.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.94,
    envMapIntensity: 1.45,
  });
  const leatherSofaMat = new THREE.MeshStandardMaterial({
    color: 0x1e1932,
    roughness: 0.46,
    metalness: 0.16,
    normalMap: textures?.leatherNormalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });
  const cushionAccentMat = new THREE.MeshStandardMaterial({
    color: 0x3b0764,
    roughness: 0.55,
    metalness: 0.1,
    normalMap: textures?.leatherNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const speakerConeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.65,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const neonBlueMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  const neonPurpleMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0xa855f7,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });
  const glassDoorMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    envMapIntensity: 1.45,
  });

  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'nightclub_interior';
  group.add(interiorGroup);

  const addBox = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    collide = true,
    occlude = false,
    parent: THREE.Object3D = group
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = h > 1.2;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (occlude) cameraOccluders.push(mesh);
    if (collide) {
      colliders.push({
        minX: cx - w * 0.5,
        maxX: cx + w * 0.5,
        minZ: cz - d * 0.5,
        maxZ: cz + d * 0.5,
        maxY: cy + h * 0.5,
      });
    }
    return mesh;
  };

  // 1. Exterior Apron, Illuminated Carpet Runner & Polished Obsidian Floor Slab
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x172033,
    roughness: 0.42,
    metalness: 0.28,
    normalMap: textures?.sidewalkNormalMap,
  });
  addBox(CX, 0.21, 16.5, 16.0, 0.12, 9.0, apronMat, false, false);

  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x6b21a8,
    roughness: 0.68,
    emissive: 0x3b0764,
    emissiveIntensity: 0.45,
  });
  addBox(CX, 0.28, 17.0, 4.4, 0.04, 8.2, carpetMat, false, false);
  [-2.35, 2.35].forEach((rx) => {
    addBox(CX + rx, 0.29, 17.0, 0.14, 0.05, 8.2, neonCyanMat, false, false);
  });

  // Ground Interior Slab (top surface at y = 0.30)
  addBox(CX, 0.12, CZ, 44.2, 0.36, 42.2, clubFloorMat, false, false);

  // 2. Weather-Sealed Perimeter Walls & Open Portal (Door at x: -129..-123, z = 21.2)
  addBox(-138.5, WALL_H * 0.5, 21.2, 19.0, WALL_H, 0.55, exteriorWallMat, true, true);
  addBox(-113.5, WALL_H * 0.5, 21.2, 19.0, WALL_H, 0.55, exteriorWallMat, true, true);
  addBox(CX, 6.8, 21.2, 6.4, 4.4, 0.55, exteriorWallMat, false, false);

  // Portal Illuminated Architectural Frame
  addBox(-129.22, 2.45, 21.02, 0.26, 4.5, 0.72, steelMat, false, false);
  addBox(-122.78, 2.45, 21.02, 0.26, 4.5, 0.72, steelMat, false, false);
  addBox(CX, 4.62, 20.95, 6.65, 0.2, 0.78, neonPurpleMat, false, false);

  // Tinted Acoustic Club Front Windows (sealed steel mullions)
  [-138.5, -113.5].forEach((wx) => {
    addBox(wx, 2.8, 21.18, 13.0, 3.6, 0.18, glassDoorMat, false, false);
    addBox(wx, 1.0, 21.16, 13.4, 0.16, 0.65, steelMat, false, false);
    addBox(wx, 4.65, 21.16, 13.4, 0.16, 0.65, steelMat, false, false);
    [-4.3, 0, 4.3].forEach((mx) => {
      addBox(wx + mx, 2.8, 21.16, 0.14, 3.55, 0.34, steelMat, false, false);
    });
  });

  // Back, West & East Solid Exterior Walls + Solid Roof Slab
  addBox(CX, WALL_H * 0.5, 62.8, 44.0, WALL_H, 0.55, exteriorWallMat, true, true);
  addBox(-147.8, WALL_H * 0.5, CZ, 0.55, WALL_H, 42.0, interiorWallMat, true, true);
  addBox(-104.2, WALL_H * 0.5, CZ, 0.55, WALL_H, 42.0, interiorWallMat, true, true);
  addBox(CX, WALL_H + 0.22, CZ, 44.6, 0.46, 42.6, exteriorWallMat, false, true);

  // Interior Acoustic Wall Fin Panels & Recessed Neon Light Coves
  for (let wz = 24.5; wz <= 59.5; wz += 4.3) {
    // West & East architectural wall ribs with warm cyan/purple cove strips
    const isEven = Math.round(wz) % 2 === 0;
    addBox(-147.35, 4.7, wz, 0.28, 7.6, 0.38, acousticSlatMat, false, false, interiorGroup);
    addBox(-147.2, 4.7, wz, 0.08, 6.8, 0.08, isEven ? neonCyanMat : neonPurpleMat, false, false, interiorGroup);
    addBox(-104.65, 4.7, wz, 0.28, 7.6, 0.38, acousticSlatMat, false, false, interiorGroup);
    addBox(-104.8, 4.7, wz, 0.08, 6.8, 0.08, isEven ? neonPurpleMat : neonBlueMat, false, false, interiorGroup);
  }
  // Ceiling Structural Coffer Beams & Cove Lighting Strips
  for (let czPos = 27.0; czPos <= 57.0; czPos += 7.5) {
    addBox(CX, WALL_H - 0.18, czPos, 43.0, 0.32, 0.52, steelMat, false, false, interiorGroup);
    addBox(CX, WALL_H - 0.36, czPos, 41.0, 0.07, 0.14, czPos % 15 === 0 ? neonPurpleMat : neonCyanMat, false, false, interiorGroup);
  }

  // Exterior Architectural Ribs & Neon Trims
  [-147.5, -129.4, -122.6, -104.5].forEach((rx, idx) => {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, WALL_H, 0.24),
      idx % 2 === 0 ? neonPurpleMat : neonCyanMat
    );
    rib.position.set(rx, WALL_H * 0.5, 20.82);
    group.add(rib);
  });

  // Roof Perimeter Architectural Coping (front entrance neon accent only; side/rear use dark trim so nothing glows behind club)
  addBox(CX, WALL_H + 0.48, 20.85, 44.6, 0.18, 0.24, neonCyanMat, false, false);
  addBox(CX, WALL_H + 0.48, 63.05, 44.6, 0.18, 0.24, steelMat, false, false);
  addBox(-148.05, WALL_H + 0.48, CZ, 0.24, 0.18, 42.6, steelMat, false, false);
  addBox(-103.95, WALL_H + 0.48, CZ, 0.24, 0.18, 42.6, steelMat, false, false);

  // 3. Entrance Canopy + Illuminated "OPTIMUM NIGHTCLUB" Facade & East Avenue Signage
  addBox(CX, 4.75, 19.1, 10.6, 0.34, 3.8, steelMat, false, false);
  addBox(CX, 4.94, 19.1, 10.2, 0.08, 3.4, glassDoorMat, false, false);
  addBox(CX, 4.56, 19.1, 10.8, 0.12, 3.9, neonPurpleMat, false, false);
  // Diagonal steel canopy tie rods
  [-4.4, 4.4].forEach((tx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 8), steelMat);
    rod.position.set(CX + tx, 5.75, 19.35);
    rod.rotation.x = 0.72;
    group.add(rod);
  });

  const marqueeTex = createClubSignTexture(
    'OPTIMUM NIGHTCLUB',
    'LIVE DJ STAGE · VIP LOUNGE · DANCE FLOOR'
  );
  const marqueeMat = new THREE.MeshBasicMaterial({ map: marqueeTex });

  // North Front Entrance Marquee
  addBox(CX, 7.1, 20.72, 16.0, 3.3, 0.42, exteriorWallMat, false, false);
  const frontMarquee = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 2.95), marqueeMat);
  frontMarquee.position.set(CX, 7.1, 20.48);
  frontMarquee.rotation.y = Math.PI;
  group.add(frontMarquee);

  // East Avenue Facing Marquee
  addBox(-103.72, 6.8, CZ, 0.42, 3.4, 16.2, exteriorWallMat, false, false);
  const eastMarquee = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 3.0), marqueeMat);
  eastMarquee.position.set(-103.48, 6.8, CZ);
  eastMarquee.rotation.y = Math.PI / 2;
  group.add(eastMarquee);

  // Rooftop Sign (front-facing marquee only; dark housing back prevents rear glare)
  addBox(CX, 11.4, 25.0, 17.6, 3.6, 0.55, exteriorWallMat, false, false);
  const roofSignF = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 3.2), marqueeMat);
  roofSignF.position.set(CX, 11.4, 24.68);
  roofSignF.rotation.y = Math.PI;
  group.add(roofSignF);

  // 4. Sliding Glass Double Entrance Doors (x: -129..-123, z = 21.2)
  const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(3.0, 4.2, 0.16), glassDoorMat);
  doorLeft.position.set(-127.5, FLOOR_Y + 2.1, 21.2);
  const doorRight = new THREE.Mesh(new THREE.BoxGeometry(3.0, 4.2, 0.16), glassDoorMat);
  doorRight.position.set(-124.5, FLOOR_Y + 2.1, 21.2);
  doorLeft.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 0.22), neonCyanMat));
  doorRight.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 0.22), neonCyanMat));
  group.add(doorLeft, doorRight);
  let doorOpenAmt = 0;

  // Velvet Rope Stanchions outside entrance
  const addStanchion = (sx: number, sz: number) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 12), brassMat);
    base.position.set(sx, FLOOR_Y + 0.03, sz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.02, 10), brassMat);
    post.position.set(sx, FLOOR_Y + 0.52, sz);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), brassMat);
    finial.position.set(sx, FLOOR_Y + 1.06, sz);
    group.add(base, post, finial);
  };
  [-129.6, -122.4].forEach((sx) => {
    addStanchion(sx, 17.5);
    addStanchion(sx, 19.8);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.3, 8), neonPinkMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(sx, FLOOR_Y + 0.92, 18.65);
    group.add(rope);
  });

  // 5. Reception Desk & Lobby Welcome Lounge (North Interior Zone z: 22..29)
  addBox(-118.5, FLOOR_Y + 0.58, 25.6, 4.2, 1.16, 1.3, exteriorWallMat, true, false, interiorGroup);
  addBox(-118.5, FLOOR_Y + 1.18, 25.6, 4.3, 0.08, 1.38, neonCyanMat, false, false, interiorGroup);
  addBox(-118.5, FLOOR_Y + 0.06, 24.94, 4.32, 0.08, 0.08, neonPurpleMat, false, false, interiorGroup);
  const lobbyTitleSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.65),
    new THREE.MeshBasicMaterial({
      map: createClubSignTexture('WELCOME', 'VIP & GUEST CHECK-IN', '#22d3ee', '#c084fc'),
    })
  );
  lobbyTitleSign.position.set(-118.5, FLOOR_Y + 0.64, 24.92);
  lobbyTitleSign.rotation.y = Math.PI;
  interiorGroup.add(lobbyTitleSign);

  // 6. Real-Time Planar Reflective Dance Floor + Translucent Clearcoat LED Grid Tiles
  const floorReflector = new Reflector(new THREE.PlaneGeometry(24, 24), {
    clipBias: 0.003,
    textureWidth: 256,
    textureHeight: 256,
    color: 0x1b2646,
  });
  floorReflector.rotation.x = -Math.PI / 2;
  floorReflector.position.set(CX, FLOOR_Y + 0.012, 40.0);
  floorReflector.visible = !isSoftwareGl;
  interiorGroup.add(floorReflector);

  // Outer glowing architectural floor bezel framing the 4x4 dance floor
  addBox(-126, FLOOR_Y + 0.02, 31.32, 17.4, 0.04, 0.16, neonCyanMat, false, false, interiorGroup);
  addBox(-126, FLOOR_Y + 0.02, 48.68, 17.4, 0.04, 0.16, neonPurpleMat, false, false, interiorGroup);
  addBox(-134.68, FLOOR_Y + 0.02, 40.0, 0.16, 0.04, 17.4, neonBlueMat, false, false, interiorGroup);
  addBox(-117.32, FLOOR_Y + 0.02, 40.0, 0.16, 0.04, 17.4, neonPurpleMat, false, false, interiorGroup);

  const tileMats: THREE.MeshStandardMaterial[] = [];
  const danceTileSize = 4.2;
  const danceCenterX = -126;
  const danceCenterZ = 40;
  const palette = [0x22d3ee, 0xa855f7, 0x38bdf8, 0xec4899];

  for (let gx = 0; gx < 4; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const col = palette[(gx + gz) % palette.length];
      const tMat = new THREE.MeshStandardMaterial({
        color: 0x0b152a,
        emissive: col,
        emissiveIntensity: 0.52,
        roughness: 0.1,
        metalness: 0.42,
        envMapIntensity: 1.4,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      tileMats.push(tMat);
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(danceTileSize - 0.16, 0.036, danceTileSize - 0.16),
        tMat
      );
      tile.position.set(
        danceCenterX + (gx - 1.5) * danceTileSize,
        FLOOR_Y + 0.038,
        danceCenterZ + (gz - 1.5) * danceTileSize
      );
      tile.receiveShadow = true;
      interiorGroup.add(tile);
    }
  }

  // 7. Multi-Tier Elevated DJ Stage & Animated OPTIMUM Branded LED Stage Wall
  const stageY = 1.35;
  addBox(-126, (FLOOR_Y + stageY) * 0.5, 56.5, 17.5, stageY - FLOOR_Y, 9.2, exteriorWallMat, true, false, interiorGroup);
  // Lower step apron with dual neon contour rails
  addBox(-126, FLOOR_Y + 0.25, 51.35, 18.2, 0.5, 1.1, steelMat, false, false, interiorGroup);
  addBox(-126, FLOOR_Y + 0.52, 50.82, 18.25, 0.08, 0.12, neonPurpleMat, false, false, interiorGroup);
  addBox(-126, stageY + 0.03, 51.92, 17.6, 0.09, 0.16, neonCyanMat, false, false, interiorGroup);

  // Dynamic Animated Stage LED Wall (512x256 texture updated at ~7 FPS for crisp visuals & low CPU upload cost)
  const djCanvas = document.createElement('canvas');
  djCanvas.width = 512;
  djCanvas.height = 256;
  const djCtx = djCanvas.getContext('2d')!;
  const djScreenTex = new THREE.CanvasTexture(djCanvas);
  djScreenTex.colorSpace = THREE.SRGBColorSpace;

  const drawDjScreenFrame = (
    elapsed: number,
    beatPulse: number,
    bassEnergy: number,
    spectrumBands: number[],
    songSection: string,
    musicPlaying: boolean,
    useGlow = true
  ) => {
    const grad = djCtx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#040717');
    grad.addColorStop(0.5, songSection === 'DROP' ? '#210a44' : '#120b2e');
    grad.addColorStop(1, '#05152b');
    djCtx.fillStyle = grad;
    djCtx.fillRect(0, 0, 512, 256);

    // Animated perspective horizon grid
    djCtx.strokeStyle =
      songSection === 'DROP' ? 'rgba(192, 132, 252, 0.34)' : 'rgba(34, 211, 238, 0.24)';
    djCtx.lineWidth = 1.5;
    for (let x = 0; x <= 512; x += 32) {
      djCtx.beginPath();
      djCtx.moveTo(x, 178);
      djCtx.lineTo(256 + (x - 256) * 1.5, 256);
      djCtx.stroke();
    }
    const scrollOff = musicPlaying ? (elapsed * 19) % 16 : 0;
    for (let y = 178 + scrollOff; y <= 256; y += 16) {
      djCtx.beginPath();
      djCtx.moveTo(0, y);
      djCtx.lineTo(512, y);
      djCtx.stroke();
    }

    // Pulsing concentric acoustic rings behind OPTIMUM wordmark
    const pulseScale = 1 + (musicPlaying ? bassEnergy * 0.14 : 0);
    for (let r = 40; r <= 170; r += 29) {
      const rr = r * pulseScale;
      djCtx.lineWidth = 1.5 + beatPulse;
      djCtx.strokeStyle =
        r % 58 === 40
          ? `rgba(34, 211, 238, ${0.22 + beatPulse * 0.35})`
          : `rgba(192, 132, 252, ${0.22 + bassEnergy * 0.35})`;
      djCtx.beginPath();
      djCtx.arc(256, 108, rr, 0, Math.PI * 2);
      djCtx.stroke();
    }

    // Real-time 24-band spectrum equalizer bar visualizer across bottom stage horizon
    const barCount = 24;
    const barW = 14;
    const startX = 256 - (barCount * 18) * 0.5 + 2;
    for (let b = 0; b < barCount; b++) {
      const bandVal = spectrumBands[b % spectrumBands.length] ?? 0.35;
      const bh = 11 + (musicPlaying ? bandVal * 62 : 9);
      const bx = startX + b * 18;
      const bGrad = djCtx.createLinearGradient(0, 232 - bh, 0, 232);
      bGrad.addColorStop(0, b % 2 === 0 ? '#22d3ee' : '#c084fc');
      bGrad.addColorStop(1, 'rgba(56, 189, 248, 0.18)');
      djCtx.fillStyle = bGrad;
      djCtx.fillRect(bx, 232 - bh, barW, bh);
    }

    // Glowing OPTIMUM animated emblem & branding
    djCtx.save();
    if (useGlow) {
      djCtx.shadowColor = songSection === 'DROP' ? '#c084fc' : '#22d3ee';
      djCtx.shadowBlur = 12 + beatPulse * 13;
    } else {
      djCtx.shadowBlur = 0;
    }
    djCtx.fillStyle = '#f8fafc';
    djCtx.font = '900 56px "Space Grotesk", system-ui, sans-serif';
    djCtx.textAlign = 'center';
    djCtx.textBaseline = 'middle';
    djCtx.fillText('OPTIMUM', 256, 99);
    djCtx.restore();

    djCtx.fillStyle = '#38bdf8';
    djCtx.font = '700 15px "Space Grotesk", system-ui, sans-serif';
    djCtx.textAlign = 'center';
    djCtx.textBaseline = 'middle';
    djCtx.fillText(
      musicPlaying ? `BEYOND THE NETWORK  ·  ${songSection}  ·  126 BPM` : 'OPTIMUM NIGHTCLUB  ·  READY',
      256,
      142
    );

    // Outer frame neon gradient
    const frameGrad = djCtx.createLinearGradient(0, 0, 512, 0);
    frameGrad.addColorStop(0, '#22d3ee');
    frameGrad.addColorStop(0.5, '#c084fc');
    frameGrad.addColorStop(1, '#38bdf8');
    djCtx.strokeStyle = frameGrad;
    djCtx.lineWidth = 6;
    djCtx.strokeRect(5, 5, 502, 246);

    djScreenTex.needsUpdate = true;
  };
  drawDjScreenFrame(0, 0.35, 0.35, [0.4, 0.6, 0.5, 0.45, 0.35], 'CHORUS', false);

  addBox(-126, 5.1, 61.2, 15.2, 7.0, 0.48, steelMat, false, false, interiorGroup);
  const djScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14.3, 6.3),
    new THREE.MeshStandardMaterial({
      map: djScreenTex,
      emissiveMap: djScreenTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.82,
      roughness: 0.28,
    })
  );
  djScreenMesh.position.set(-126, 5.1, 60.92);
  djScreenMesh.rotation.y = Math.PI;
  interiorGroup.add(djScreenMesh);

  // Dual Flanking Vertical Optimum Wing LED Screens
  const wingBannerTex = createSideWingBannerTexture('OPTIMUM');
  const wingBannerMat = new THREE.MeshStandardMaterial({
    map: wingBannerTex,
    emissiveMap: wingBannerTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    roughness: 0.28,
  });
  [-135.4, -116.6].forEach((wx, idx) => {
    addBox(wx, 5.1, 60.2, 2.2, 6.6, 0.4, steelMat, false, false, interiorGroup);
    const wingFace = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 6.2), wingBannerMat);
    wingFace.position.set(wx, 5.1, 59.96);
    wingFace.rotation.y = idx === 0 ? Math.PI - 0.14 : Math.PI + 0.14;
    interiorGroup.add(wingFace);
  });

  // Side Vertical Equalizer LED Columns flanking the DJ Stage
  const eqBars: THREE.Mesh[] = [];
  const eqMats: THREE.MeshStandardMaterial[] = [];
  [-134.8, -117.2].forEach((ex, sideIdx) => {
    for (let b = 0; b < 5; b++) {
      const bMat = new THREE.MeshStandardMaterial({
        color: b % 2 === 0 ? 0x22d3ee : 0xc084fc,
        emissive: b % 2 === 0 ? 0x22d3ee : 0xc084fc,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      });
      eqMats.push(bMat);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.0, 0.42), bMat);
      bar.position.set(ex + (sideIdx === 0 ? b * 0.52 : -b * 0.52), stageY + 1.8, 59.1);
      interiorGroup.add(bar);
      eqBars.push(bar);
    }
  });

  // Suspended Curved Line-Array PA Speaker Clusters hanging from Stage Truss
  [-134.0, -118.0].forEach((lx) => {
    // Chain hoist
    addBox(lx, 7.6, 53.0, 0.12, 1.6, 0.12, steelMat, false, false, interiorGroup);
    for (let k = 0; k < 4; k++) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.46, 0.92), exteriorWallMat);
      spk.position.set(lx, 6.65 - k * 0.5, 53.0 + k * 0.08);
      spk.rotation.x = 0.09 * k + 0.08;
      interiorGroup.add(spk);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.08), k % 2 === 0 ? neonCyanMat : neonPurpleMat);
      trim.position.set(lx, 6.65 - k * 0.5, 52.53 + k * 0.08);
      interiorGroup.add(trim);
    }
  });

  // DJ Booth Console + Interactive Music Control Deck + Twin Turntables + Studio Monitors
  addBox(-126, stageY + 0.58, 53.6, 5.2, 1.16, 1.38, steelMat, true, false, interiorGroup);
  addBox(-126, stageY + 1.18, 52.9, 5.24, 0.1, 0.12, neonPurpleMat, false, false, interiorGroup);
  addBox(-126, stageY + 0.1, 52.9, 5.22, 0.12, 0.1, neonCyanMat, false, false, interiorGroup);

  const djPlayPadMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const djDropPadMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const djMixerScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 0.46),
    new THREE.MeshBasicMaterial({
      map: createClubSignTexture('DJ DECK', 'BEYOND THE NETWORK · 126 BPM', '#22d3ee', '#c084fc'),
    })
  );
  djMixerScreen.position.set(-126.0, stageY + 1.26, 53.32);
  djMixerScreen.rotation.x = -Math.PI * 0.36;
  interiorGroup.add(djMixerScreen);

  const djPlayPad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.26), djPlayPadMat);
  djPlayPad.position.set(-126.44, stageY + 1.21, 53.72);
  const djDropPad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.26), djDropPadMat);
  djDropPad.position.set(-125.56, stageY + 1.21, 53.72);
  interiorGroup.add(djPlayPad, djDropPad);

  for (let f = 0; f < 6; f++) {
    addBox(
      -127.0 + f * 0.4,
      stageY + 0.68,
      52.88,
      0.08,
      0.52,
      0.06,
      f % 2 === 0 ? neonCyanMat : neonPurpleMat,
      false,
      false,
      interiorGroup
    );
  }

  // Twin Turntables with Rotating Platters & Tonearms
  const turntables: THREE.Mesh[] = [];
  [-1.36, 1.36].forEach((tx) => {
    const deckBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.84), exteriorWallMat);
    deckBase.position.set(-126 + tx, stageY + 1.2, 53.6);
    interiorGroup.add(deckBase);

    const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 24), steelMat);
    platter.position.set(-126 + tx, stageY + 1.26, 53.6);
    const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 24), neonCyanMat);
    ringGlow.rotation.x = Math.PI / 2;
    ringGlow.position.y = 0.025;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), neonPurpleMat);
    platter.add(ringGlow, label);
    interiorGroup.add(platter);
    turntables.push(platter);
  });

  // Dual Stage Subwoofer Stacks with Twin Woofer Drivers + Phase Plugs
  const speakerWoofers: THREE.Mesh[] = [];
  [-131.6, -120.4].forEach((sx) => {
    addBox(sx, stageY + 1.35, 53.8, 1.7, 2.7, 1.45, exteriorWallMat, true, false, interiorGroup);
    addBox(sx, stageY + 2.72, 53.8, 1.76, 0.08, 1.5, neonCyanMat, false, false, interiorGroup);
    [1.82, 0.78].forEach((wy) => {
      const woofer = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 10, 22), neonPurpleMat);
      woofer.position.set(sx, stageY + wy, 53.06);
      const subCone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.22, 0.16, 20), speakerConeMat);
      subCone.rotation.x = Math.PI / 2;
      subCone.position.set(sx, stageY + wy, 53.07);
      const dustCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), brassMat);
      dustCap.position.set(sx, stageY + wy, 53.03);
      interiorGroup.add(woofer, subCone, dustCap);
      speakerWoofers.push(woofer, subCone, dustCap);
    });
  });

  // 8. West Bar Counter, Under-Counter Cove & Backlit Illuminated Bottle Rack
  addBox(-141.2, FLOOR_Y + 0.58, 40.5, 1.35, 1.16, 12.8, steelMat, true, false, interiorGroup);
  addBox(-140.48, FLOOR_Y + 1.15, 40.5, 0.22, 0.08, 12.84, neonCyanMat, false, false, interiorGroup);
  addBox(-140.48, FLOOR_Y + 0.1, 40.5, 0.1, 0.12, 12.6, neonPurpleMat, false, false, interiorGroup);
  addBox(-146.8, FLOOR_Y + 1.85, 40.5, 0.9, 3.7, 11.4, exteriorWallMat, true, false, interiorGroup);
  [1.2, 2.1, 3.0].forEach((sy, sIdx) => {
    addBox(
      -146.3,
      FLOOR_Y + sy,
      40.5,
      0.44,
      0.06,
      10.6,
      sIdx % 2 === 0 ? neonPurpleMat : neonCyanMat,
      false,
      false,
      interiorGroup
    );
    for (let bz = -4.2; bz <= 4.2; bz += 1.2) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.1, 0.42, 10),
        bz % 2 === 0 ? neonCyanMat : sIdx === 1 ? neonBlueMat : neonPinkMat
      );
      bottle.position.set(-146.3, FLOOR_Y + sy + 0.24, 40.5 + bz);
      interiorGroup.add(bottle);
    }
  });
  // Bar Stools with Chrome Footrings along East face of Bar Counter
  [35.5, 38.0, 40.5, 43.0, 45.5].forEach((sz) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 12), steelMat);
    base.position.set(-139.6, FLOOR_Y + 0.025, sz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 10), steelMat);
    stem.position.set(-139.6, FLOOR_Y + 0.36, sz);
    const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 6, 16), brassMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.set(-139.6, FLOOR_Y + 0.26, sz);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.28, 0.13, 14), leatherSofaMat);
    cushion.position.set(-139.6, FLOOR_Y + 0.76, sz);
    interiorGroup.add(base, stem, footRing, cushion);
  });

  // 9. Elevated VIP Lounge Area with Tempered Glass Balustrade, Velvet Booths & Cocktail Tables
  const vipFloorY = 0.85;
  addBox(-110.2, (FLOOR_Y + vipFloorY) * 0.5, 44.0, 9.8, vipFloorY - FLOOR_Y, 20.0, vipFloorMat, false, false, interiorGroup);
  addBox(-115.1, vipFloorY + 0.02, 44.0, 0.14, 0.07, 20.0, brassMat, false, false, interiorGroup);
  // North access steps into VIP Lounge (z: 32.0..34.0)
  addBox(-110.2, 0.44, 32.4, 5.2, 0.28, 1.2, steelMat, false, false, interiorGroup);
  addBox(-110.2, 0.45, 31.82, 5.22, 0.04, 0.08, neonCyanMat, false, false, interiorGroup);
  addBox(-110.2, 0.64, 33.4, 5.2, 0.28, 1.2, steelMat, false, false, interiorGroup);
  addBox(-110.2, 0.66, 32.82, 5.22, 0.04, 0.08, neonPurpleMat, false, false, interiorGroup);

  // Tempered Glass VIP Balustrade + Brass Posts + Neon Handrail
  addBox(-115.1, vipFloorY + 0.52, 46.5, 0.08, 0.94, 14.2, glassDoorMat, true, false, interiorGroup);
  addBox(-115.1, vipFloorY + 1.02, 46.5, 0.14, 0.08, 14.3, neonPurpleMat, false, false, interiorGroup);
  for (let pz = 39.6; pz <= 53.5; pz += 2.75) {
    addBox(-115.1, vipFloorY + 0.5, pz, 0.12, 1.0, 0.12, brassMat, false, false, interiorGroup);
  }
  const vipRopeBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.12), neonPinkMat);
  vipRopeBar.position.set(-110.2, vipFloorY + 0.85, 33.9);
  interiorGroup.add(vipRopeBar);

  // Illuminated "VIP LOUNGE" Wall Sign on East Wall
  const vipSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.6),
    new THREE.MeshBasicMaterial({
      map: createClubSignTexture('VIP LOUNGE', 'REPUTATION RANK 2+ ACCESS', '#fbbf24', '#c084fc'),
    })
  );
  vipSignMesh.position.set(-104.52, 4.6, 44.0);
  vipSignMesh.rotation.y = -Math.PI / 2;
  interiorGroup.add(vipSignMesh);

  // Plush Tufted VIP Sofas + Pillows + Glowing Cocktail Tables with Drinks
  const addLoungeBooth = (bx: number, by: number, bz: number, rotY: number) => {
    const booth = new THREE.Group();
    booth.position.set(bx, by, bz);
    booth.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.44, 1.12), leatherSofaMat);
    seat.position.set(0, 0.22, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.68, 0.34), leatherSofaMat);
    back.position.set(0, 0.68, -0.4);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 1.12), leatherSofaMat);
    armL.position.set(-1.58, 0.42, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 1.12), leatherSofaMat);
    armR.position.set(1.58, 0.42, 0);

    // Throw cushions
    [-1.05, 1.05].forEach((px) => {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.22), cushionAccentMat);
      pillow.position.set(px, 0.56, -0.14);
      pillow.rotation.x = -0.22;
      pillow.rotation.z = px < 0 ? 0.12 : -0.12;
      booth.add(pillow);
    });

    const trim = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.06, 1.16), neonPurpleMat);
    trim.position.set(0, 0.04, 0);

    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.38, 0.58, 16), steelMat);
    table.position.set(0, 0.29, 1.18);
    const tableRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.032, 8, 24), neonCyanMat);
    tableRing.rotation.x = Math.PI / 2;
    tableRing.position.set(0, 0.62, 1.18);
    const tableGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 24), glassDoorMat);
    tableGlass.position.set(0, 0.62, 1.18);

    // Illuminated ice bucket + two glowing cocktail glasses
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 12), brassMat);
    bucket.position.set(0, 0.74, 1.18);
    const glassA = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.14, 10), neonCyanMat);
    glassA.position.set(-0.32, 0.71, 1.12);
    const glassB = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.14, 10), neonPinkMat);
    glassB.position.set(0.32, 0.71, 1.24);

    booth.add(seat, back, armL, armR, trim, table, tableRing, tableGlass, bucket, glassA, glassB);
    interiorGroup.add(booth);
    colliders.push({
      minX: bx - 1.85,
      maxX: bx + 1.85,
      minZ: bz - 0.85,
      maxZ: bz + 0.85,
      maxY: by + 1.4,
    });
  };
  addLoungeBooth(-107.6, vipFloorY, 40.5, -Math.PI / 2);
  addLoungeBooth(-107.6, vipFloorY, 49.0, -Math.PI / 2);
  addLoungeBooth(-142.0, FLOOR_Y, 25.5, 0);
  addLoungeBooth(-110.5, FLOOR_Y, 25.8, Math.PI);

  // 10. Overhead Aluminum Lighting Truss, Moving-Head Volumetric Spotlights & Dynamic Lasers
  addBox(-126, 8.2, 40, 20.0, 0.3, 0.3, steelMat, false, false, interiorGroup);
  addBox(-126, 8.2, 50, 20.0, 0.3, 0.3, steelMat, false, false, interiorGroup);
  addBox(-126, 8.2, 32, 18.0, 0.26, 0.26, steelMat, false, false, interiorGroup);
  [-135, -117].forEach((tx) => {
    addBox(tx, 8.2, 41, 0.28, 0.28, 18.5, steelMat, false, false, interiorGroup);
  });

  // Interior Cinematic Neon Blue, Purple & Cyan Lighting (2 permanent PointLights modulated via intensity)
  const stagePointLight = new THREE.PointLight(0x22d3ee, 4.2, 15.0, 2.0);
  stagePointLight.position.set(-126, 5.2, 49.5);
  stagePointLight.visible = true;
  const floorPointLight = new THREE.PointLight(0xc084fc, 3.8, 24.0, 1.8);
  floorPointLight.position.set(-122, 5.0, 39.5);
  floorPointLight.visible = true;
  group.add(stagePointLight, floorPointLight);

  // Articulated Moving-Head Volumetric Spotlight Cones + Floor Light Pools (aimed inward onto dance floor)
  const spotlights: SpotlightRig[] = [];
  const beamGeo = new THREE.ConeGeometry(1.38, 7.2, 16, 1, true);
  beamGeo.translate(0, -3.6, 0);
  const poolGeo = new THREE.PlaneGeometry(3.8, 3.8);
  const spotSpecs: Array<[number, number, number, number, number]> = [
    [-133.5, 8.0, 49.8, 0x22d3ee, 1.2],
    [-126.0, 8.0, 49.8, 0xc084fc, -1.35],
    [-118.5, 8.0, 49.8, 0x38bdf8, 1.5],
    [-133.5, 8.0, 40.0, 0xa855f7, -1.15],
    [-118.5, 8.0, 40.0, 0x22d3ee, 1.3],
    [-126.0, 8.0, 32.2, 0x38bdf8, -1.45],
  ];

  spotSpecs.forEach(([sx, sy, sz, hex, spd], idx) => {
    const yokePivot = new THREE.Group();
    yokePivot.position.set(sx, sy, sz);

    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), steelMat);
    yokePivot.add(yoke);

    const headPivot = new THREE.Group();
    headPivot.position.y = -0.18;
    yokePivot.add(headPivot);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.44, 12), exteriorWallMat);
    barrel.rotation.x = 0.25;
    headPivot.add(barrel);

    const lensMat = new THREE.MeshBasicMaterial({ color: hex });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), lensMat);
    lens.rotation.x = Math.PI / 2 + 0.25;
    lens.position.set(0, -0.22, -0.05);
    headPivot.add(lens);

    const coneMat = new THREE.MeshBasicMaterial({
      color: hex,
      map: textures?.softGlowBeamMap ?? null,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(beamGeo, coneMat);
    cone.rotation.x = 0.28;
    headPivot.add(cone);

    let poolMesh: THREE.Mesh | undefined;
    let poolMat: THREE.MeshBasicMaterial | undefined;
    if (textures?.spotPoolMap) {
      poolMat = new THREE.MeshBasicMaterial({
        color: hex,
        map: textures.spotPoolMap,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      poolMesh = new THREE.Mesh(poolGeo, poolMat);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(sx, FLOOR_Y + 0.055, THREE.MathUtils.clamp(sz - 1.8, 30, 49));
      interiorGroup.add(poolMesh);
    }

    // Aim inward toward dance floor center (-126, 40) so cones never clip walls or exterior
    const inwardYaw = Math.atan2(-(CX - sx), -(40.0 - sz));
    yokePivot.rotation.y = inwardYaw;

    interiorGroup.add(yokePivot);
    spotlights.push({
      yokePivot,
      headPivot,
      coneMat,
      lensMat,
      poolMesh,
      poolMat,
      baseYaw: inwardYaw,
      speed: spd,
      phase: idx * 1.15,
      originX: sx,
      originY: sy,
      originZ: sz,
    });
  });

  // Dynamic Thin Stage Laser Beams (aimed FORWARD onto dance floor, strictly bounded within interior walls)
  const lasers: LaserRig[] = [];
  const laserGeo = new THREE.CylinderGeometry(0.024, 0.036, 11.2, 6, 1, true);
  laserGeo.translate(0, -5.6, 0);
  const laserSpecs: Array<[number, number, number, number, number]> = [
    [-131.2, 7.6, 54.0, 0x22d3ee, 2.1],
    [-128.0, 7.6, 54.0, 0xc084fc, -2.4],
    [-124.0, 7.6, 54.0, 0x38bdf8, 2.3],
    [-120.8, 7.6, 54.0, 0xf43f5e, -1.9],
  ];
  laserSpecs.forEach(([lx, ly, lz, hex, spd], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const lMat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(laserGeo, lMat);
    // Positive X rotation aims -Y downward cone FORWARD (-Z) over dance floor and NEVER backwards through z=62.8!
    beam.rotation.x = 1.06;
    pivot.add(beam);
    interiorGroup.add(pivot);
    const baseYaw = (idx - 1.5) * 0.14;
    pivot.rotation.y = baseYaw;
    lasers.push({ pivot, mat: lMat, baseYaw, speed: spd, phase: idx * 0.9 });
  });

  // 11. Interactive Nightclub Crowd, Animated DJ, Host & Bartender (18 NPCs total)
  const patrons: ClubPatron[] = [];
  const addClubNpc = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    style: ClubDanceStyle,
    jacketColor: number,
    accentColor: number,
    idx: number,
    opts?: { visor?: boolean; cap?: boolean }
  ) => {
    const skinPalette = [0xe2e8f0, 0xd6b092, 0xb88662, 0x8d5c3c, 0xf1d2b6];
    const hairPalette = [0x0f172a, 0x451a03, 0x334155, 0x78350f, 0x1e293b];
    const rig = buildCitizenNpc(
      {
        archetype: style === 'dj' ? 'engineer' : style === 'bartender' ? 'commuter' : 'student',
        jacketColor,
        pantsColor: 0x0f172a,
        skinColor: skinPalette[idx % skinPalette.length],
        hairColor: hairPalette[idx % hairPalette.length],
        accentColor,
        hasVisor: opts?.visor,
        hasCap: opts?.cap,
        scale: style === 'dj' ? 1.04 : 0.97 + (idx % 3) * 0.025,
      },
      textures
    );
    const spawnY = style === 'seated' ? y - 0.18 : y;
    rig.group.position.set(x, spawnY, z);
    rig.group.rotation.y = yaw;
    if (style === 'seated') {
      rig.leftLeg.rotation.x = -Math.PI * 0.44;
      rig.rightLeg.rotation.x = -Math.PI * 0.44;
    }
    interiorGroup.add(rig.group);
    patrons.push({
      rig,
      style,
      baseX: x,
      baseY: spawnY,
      baseZ: z,
      baseYaw: yaw,
      phase: idx * 0.85,
    });
  };

  // DJ on Stage facing North toward Dance Floor
  addClubNpc(-126.0, stageY, 54.8, Math.PI, 'dj', 0x0f172a, 0x22d3ee, 0, { visor: true });
  // Bartender behind West Bar facing East
  addClubNpc(-143.2, FLOOR_Y, 40.5, Math.PI * 0.5, 'bartender', 0x1e1b2e, 0xf43f5e, 1);
  // Reception Greeter Host
  addClubNpc(-118.5, FLOOR_Y, 26.8, Math.PI, 'host', 0x312e81, 0xc084fc, 2);

  // 12 Diverse Dancing Patrons across Main Dance Floor
  const dancerConfigs: Array<[number, number, number, ClubDanceStyle, number, number]> = [
    [-130.5, 35.0, Math.PI * 0.1, 'rave_arms', 0x1e293b, 0x22d3ee],
    [-127.0, 34.2, Math.PI * 0.04, 'groove_step', 0x3f2e56, 0xc084fc],
    [-123.5, 35.4, -Math.PI * 0.08, 'crowd_cheer', 0x0f4c5c, 0x38bdf8],
    [-120.2, 36.2, -Math.PI * 0.18, 'head_nod', 0x701a75, 0xf43f5e],
    [-132.2, 39.2, Math.PI * 0.15, 'groove_step', 0x1e3a5f, 0x22d3ee],
    [-128.4, 38.8, 0.02, 'rave_arms', 0x312e81, 0xa855f7],
    [-124.2, 39.4, -0.05, 'rave_arms', 0x1b4332, 0x84cc16],
    [-120.0, 40.0, -Math.PI * 0.12, 'crowd_cheer', 0x4c1d95, 0xfbbf24],
    [-131.0, 44.2, Math.PI * 0.08, 'crowd_cheer', 0x0f172a, 0x22d3ee],
    [-127.4, 43.8, 0, 'head_nod', 0x3b0764, 0xc084fc],
    [-123.8, 44.5, -0.04, 'groove_step', 0x172554, 0x38bdf8],
    [-119.8, 43.6, -Math.PI * 0.15, 'rave_arms', 0x831843, 0xf43f5e],
  ];
  dancerConfigs.forEach(([dx, dz, yaw, style, jCol, aCol], idx) => {
    addClubNpc(dx, FLOOR_Y, dz, yaw, style, jCol, aCol, idx + 3, {
      visor: idx % 4 === 0,
      cap: idx % 5 === 2,
    });
  });

  // VIP Lounge & Bar Seating Patrons
  addClubNpc(-107.6, vipFloorY + 0.15, 40.5, -Math.PI / 2, 'seated', 0x4c1d95, 0xfbbf24, 15);
  addClubNpc(-107.6, vipFloorY + 0.15, 49.0, -Math.PI / 2, 'seated', 0x0f172a, 0xc084fc, 16, { visor: true });
  addClubNpc(-139.6, FLOOR_Y + 0.18, 38.0, -Math.PI / 2, 'seated', 0x1e293b, 0x22d3ee, 17);

  let currentQuality: GraphicsQuality = 'high';
  let vipUnlockedState = false;
  let screenAccum = 0;

  return {
    group,
    bounds: { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z },
    vipBounds: { minX: -115.2, maxX: -104.5, minZ: 34.0, maxZ: 54.0 },
    danceFloorBounds: { minX: -135.5, maxX: -116.5, minZ: 30.5, maxZ: 49.5 },
    barTrigger: { x: -138.6, z: 40.5, radius: 3.4 },
    vipTrigger: { x: -110.2, z: 36.2, radius: 4.5 },
    djTrigger: { x: -126.0, z: 50.0, radius: 4.0 },
    weatherShelters: [
      {
        minX: MIN_X - 0.15,
        maxX: MAX_X + 0.15,
        minZ: MIN_Z - 0.15,
        maxZ: MAX_Z + 0.15,
        roofY: WALL_H + 0.45,
        isEnterable: true,
        floorY: FLOOR_Y,
      },
      {
        minX: -131.5,
        maxX: -120.5,
        minZ: 17.0,
        maxZ: 21.1,
        roofY: 4.92,
        isEnterable: true,
        floorY: 0.27,
      },
    ],
    doorZone: {
      cx: CX,
      cz: 21.2,
      halfWidth: 2.85,
      ceilingY: 4.55,
      getOpenAmount: () => doorOpenAmt,
    },
    setVipUnlocked: (unlocked) => {
      vipUnlockedState = unlocked;
      vipRopeBar.visible = !unlocked;
    },
    setGraphicsQuality: (quality) => {
      currentQuality = quality;
      const maxSpots = quality === 'low' ? 2 : quality === 'medium' ? 4 : spotlights.length;
      for (let i = 0; i < spotlights.length; i++) {
        const show = i < maxSpots;
        spotlights[i].yokePivot.visible = show;
        if (spotlights[i].poolMesh) {
          spotlights[i].poolMesh!.visible = show && quality !== 'low';
        }
      }
      const showLasers = quality !== 'low';
      for (let i = 0; i < lasers.length; i++) {
        lasers[i].pivot.visible = showLasers;
      }
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      const allowReflector =
        !isSoftwareGl &&
        (isMobile
          ? currentQuality === 'ultra'
          : currentQuality === 'high' || currentQuality === 'ultra');
      if (!allowReflector) {
        floorReflector.visible = false;
      }
    },
    update: (
      dt,
      elapsed,
      playerPos,
      beatPulse,
      musicPlaying,
      bassEnergy = beatPulse,
      spectrumBands,
      songSection = 'CHORUS',
      remotePositions
    ) => {
      let distDoor = Math.hypot(playerPos.x - CX, playerPos.z - 21.2);
      if (remotePositions && remotePositions.length > 0) {
        for (let i = 0; i < remotePositions.length; i++) {
          const rd = Math.hypot(remotePositions[i].x - CX, remotePositions[i].z - 21.2);
          if (rd < distDoor) distDoor = rd;
        }
      }
      const targetOpen = distDoor < 7.8 && playerPos.y < 3.8 ? 1 : 0;
      doorOpenAmt = THREE.MathUtils.damp(doorOpenAmt, targetOpen, 8, dt);
      const shift = doorOpenAmt * 2.75;
      doorLeft.position.x = -127.5 - shift;
      doorRight.position.x = -124.5 + shift;

      const nearClub =
        playerPos.x >= MIN_X - 24 &&
        playerPos.x <= MAX_X + 24 &&
        playerPos.z >= MIN_Z - 26 &&
        playerPos.z <= MAX_Z + 22;

      interiorGroup.visible = nearClub;

      // Real-time planar dance floor reflections active only when inside/near club on desktop High/Ultra (or mobile Ultra)
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      floorReflector.visible =
        nearClub &&
        !isSoftwareGl &&
        (isMobile
          ? currentQuality === 'ultra'
          : currentQuality === 'high' || currentQuality === 'ultra');

      if (!nearClub) {
        stagePointLight.intensity = 0;
        floorPointLight.intensity = 0;
        return;
      }

      const isDropOrChorus = songSection === 'DROP' || songSection === 'CHORUS';
      const bassBoost = Math.max(beatPulse, bassEnergy);
      const energy = musicPlaying ? (isDropOrChorus ? 0.52 : 0.34) + bassBoost * 0.72 : 0.14;
      const beatRad = elapsed * ((126 / 60) * Math.PI);

      // Update DJ Stage Animated Screen at ~7 FPS (or 3.5 FPS on Low) for silky visuals with minimal CPU cost
      screenAccum += dt;
      const djScreenInterval = currentQuality === 'low' ? 0.28 : 0.14;
      if (screenAccum >= djScreenInterval) {
        screenAccum = 0;
        drawDjScreenFrame(
          elapsed,
          beatPulse,
          bassEnergy,
          spectrumBands ?? [0.4, 0.65, 0.55, 0.7, 0.5],
          songSection,
          musicPlaying,
          currentQuality !== 'low'
        );
      }

      // DJ Hardware Pad Glow
      djPlayPadMat.color.setHex(musicPlaying ? 0x10b981 : 0xf59e0b);
      djPlayPadMat.emissive.setHex(musicPlaying ? 0x10b981 : 0xf59e0b);
      djPlayPadMat.emissiveIntensity = musicPlaying ? 1.15 + bassBoost * 1.1 : 0.65;
      djDropPadMat.emissiveIntensity = songSection === 'DROP' ? 2.25 : 0.9 + bassBoost * 0.7;

      // Glowing Dance Floor LED Glass Tiles synced to beat
      for (let i = 0; i < tileMats.length; i++) {
        const wave = 0.28 + 0.65 * (0.5 + 0.5 * Math.sin(beatRad * 1.0 + i * 0.85));
        tileMats[i].emissiveIntensity = wave * (0.48 + bassBoost * 1.38);
      }

      // Turntables & Subwoofer Bass Pump & EQ Columns
      for (let i = 0; i < turntables.length; i++) {
        turntables[i].rotation.y += dt * (musicPlaying ? 3.8 : 0.3);
      }
      const wooferScale = 1 + (musicPlaying ? bassEnergy * 0.19 : 0);
      for (let i = 0; i < speakerWoofers.length; i++) {
        speakerWoofers[i].scale.setScalar(wooferScale);
      }
      for (let i = 0; i < eqBars.length; i++) {
        const bandIdx = i % 5;
        const bandVal = spectrumBands?.[bandIdx] ?? (0.3 + Math.abs(Math.sin(beatRad * 1.5 + i)) * 0.6);
        const barH = 0.45 + (musicPlaying ? bandVal * 2.95 : 0.35);
        eqBars[i].scale.y = barH;
        eqBars[i].position.y = stageY + 0.6 + barH * 0.5;
        eqMats[i].emissiveIntensity = 0.6 + bandVal * 1.5;
      }

      // Cinematic Neon Blue / Purple / Cyan Interior Lighting (intensity-modulated; lights remain .visible = true permanently)
      const allowStageLight = currentQuality !== 'low';
      const allowFloorLight = currentQuality === 'high' || currentQuality === 'ultra';
      stagePointLight.intensity = allowStageLight
        ? musicPlaying
          ? 2.8 + bassEnergy * 3.8 + (songSection === 'DROP' ? 1.0 : 0)
          : 2.0
        : 0;
      floorPointLight.intensity = allowFloorLight
        ? musicPlaying
          ? 2.4 + beatPulse * 3.2 + bassEnergy * 1.6
          : 1.8
        : 0;

      if (musicPlaying && songSection === 'DROP') {
        stagePointLight.color.setHex(beatPulse > 0.55 ? 0x22d3ee : 0xc084fc);
        floorPointLight.color.setHex(bassEnergy > 0.55 ? 0x38bdf8 : 0xa855f7);
      } else {
        stagePointLight.color.setHex(0x22d3ee);
        floorPointLight.color.setHex(0xc084fc);
      }
      if (vipUnlockedState) {
        vipRopeBar.visible = false;
      }

      // Volumetric Moving-Head Spotlights & Synchronized Floor Light Pools (aimed inside dance floor)
      const spotRate = musicPlaying ? (songSection === 'DROP' ? 1.25 : 0.9) : 0.25;
      for (let i = 0; i < spotlights.length; i++) {
        const sp = spotlights[i];
        if (!sp.yokePivot.visible) continue;
        const yaw =
          sp.baseYaw +
          Math.sin(beatRad * 0.45 * sp.speed * spotRate + sp.phase) *
            (songSection === 'DROP' ? 0.42 : 0.32);
        const tilt = Math.cos(beatRad * 0.32 * sp.speed * spotRate + sp.phase) * 0.16;
        sp.yokePivot.rotation.y = yaw;
        sp.headPivot.rotation.z = tilt;

        const baseOp = currentQuality === 'medium' ? 0.12 : 0.16;
        const pulseOp = musicPlaying
          ? baseOp * (0.55 + beatPulse * 0.65 + bassEnergy * 0.25)
          : baseOp * 0.4;
        sp.coneMat.opacity = pulseOp;

        if (sp.poolMesh && sp.poolMat && sp.poolMesh.visible) {
          const dropLen = sp.originY - FLOOR_Y;
          const beamAngle = 0.28;
          const dirX = -Math.sin(yaw) * Math.sin(beamAngle) + Math.sin(tilt) * 0.3;
          const dirZ = -Math.cos(yaw) * Math.sin(beamAngle);
          sp.poolMesh.position.set(
            THREE.MathUtils.clamp(sp.originX + dirX * dropLen, -142, -110),
            FLOOR_Y + 0.055,
            THREE.MathUtils.clamp(sp.originZ + dirZ * dropLen, 27, 50)
          );
          sp.poolMat.opacity = musicPlaying ? 0.18 + beatPulse * 0.22 : 0.1;
        }
      }

      // Dynamic Stage Laser Fan (strictly forward onto dance floor, zero rear-wall penetration)
      const laserMul = musicPlaying ? (songSection === 'DROP' ? 1.3 : 0.9) : 0.22;
      for (let i = 0; i < lasers.length; i++) {
        const l = lasers[i];
        if (!l.pivot.visible) continue;
        l.pivot.rotation.y = l.baseYaw + Math.sin(beatRad * 0.65 * l.speed * laserMul + l.phase) * 0.3;
        l.pivot.rotation.x = Math.cos(beatRad * 0.42 * l.speed * laserMul + l.phase) * 0.12;
        l.mat.opacity = musicPlaying ? 0.32 + beatPulse * 0.38 : 0.14;
      }

      // Synchronized Crowd & Staff Dance Animations
      const speedMul = musicPlaying ? (isDropOrChorus ? 1.15 : 1.0) : 0.35;
      for (let i = 0; i < patrons.length; i++) {
        const p = patrons[i];
        const t = beatRad * speedMul + p.phase;
        if (p.style === 'dj') {
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.11 * energy;
          p.rig.group.position.set(p.baseX, p.baseY + bounce, p.baseZ);
          p.rig.head.rotation.x = Math.sin(t * 2.0) * 0.2;
          p.rig.head.rotation.y = Math.sin(t * 0.6) * 0.28;
          p.rig.leftArm.rotation.x = -1.05 + Math.sin(t * 2.0) * 0.35;
          p.rig.rightArm.rotation.x = isDropOrChorus
            ? -2.55 + Math.cos(t * 2.0) * 0.32
            : -1.6 + Math.cos(t * 1.5) * 0.48;
          p.rig.rightArm.rotation.z = -0.25 + Math.sin(t * 1.2) * 0.22;
        } else if (p.style === 'rave_arms') {
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.15 * energy;
          p.rig.group.position.set(p.baseX, p.baseY + bounce, p.baseZ);
          p.rig.group.rotation.y = p.baseYaw + Math.sin(t * 0.7) * 0.28;
          p.rig.leftArm.rotation.x = -2.5 + Math.sin(t * 2.0) * 0.38;
          p.rig.rightArm.rotation.x = -2.5 + Math.cos(t * 2.0) * 0.38;
          p.rig.head.rotation.x = Math.sin(t * 2.0) * 0.18;
          p.rig.leftLeg.rotation.x = Math.sin(t * 2.0) * 0.22;
          p.rig.rightLeg.rotation.x = -Math.sin(t * 2.0) * 0.22;
        } else if (p.style === 'groove_step') {
          const stepX = Math.sin(t * 1.0) * 0.32;
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.11 * energy;
          p.rig.group.position.set(p.baseX + stepX, p.baseY + bounce, p.baseZ);
          p.rig.group.rotation.y = p.baseYaw + Math.sin(t * 1.0) * 0.36;
          p.rig.leftArm.rotation.x = (isDropOrChorus ? -1.8 : -0.95) + Math.sin(t * 2.0) * 0.45;
          p.rig.rightArm.rotation.x = (isDropOrChorus ? -1.8 : -0.95) - Math.sin(t * 2.0) * 0.45;
          p.rig.leftLeg.rotation.x = Math.sin(t * 2.0) * 0.3;
          p.rig.rightLeg.rotation.x = -Math.sin(t * 2.0) * 0.3;
          p.rig.head.rotation.y = Math.sin(t * 1.0) * 0.22;
        } else if (p.style === 'head_nod') {
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.09 * energy;
          p.rig.group.position.set(p.baseX, p.baseY + bounce, p.baseZ);
          p.rig.group.rotation.y = p.baseYaw + Math.sin(t * 0.8) * 0.18;
          p.rig.head.rotation.x = 0.1 + Math.sin(t * 2.0) * 0.22;
          p.rig.leftArm.rotation.x = -0.8 + Math.sin(t * 2.0) * 0.35;
          p.rig.rightArm.rotation.x = -0.8 + Math.cos(t * 2.0) * 0.35;
          p.rig.leftLeg.rotation.x = Math.sin(t * 2.0) * 0.16;
          p.rig.rightLeg.rotation.x = -Math.sin(t * 2.0) * 0.16;
        } else if (p.style === 'crowd_cheer') {
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.16 * energy;
          p.rig.group.position.set(p.baseX, p.baseY + bounce, p.baseZ);
          p.rig.rightArm.rotation.x = -2.68 + Math.sin(t * 2.0) * 0.34;
          p.rig.leftArm.rotation.x = -2.1 + Math.cos(t * 2.0) * 0.36;
          p.rig.head.rotation.x = -0.1 + Math.sin(t * 2.0) * 0.16;
          p.rig.leftLeg.rotation.x = Math.sin(t * 2.0) * 0.2;
          p.rig.rightLeg.rotation.x = -Math.sin(t * 2.0) * 0.2;
        } else if (p.style === 'bartender') {
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.05 * energy;
          p.rig.group.position.set(p.baseX, p.baseY + bounce, p.baseZ);
          p.rig.leftArm.rotation.x = -0.8 + Math.sin(t * 2.0) * 0.28;
          p.rig.rightArm.rotation.x = -0.9 + Math.cos(t * 2.0) * 0.32;
          p.rig.head.rotation.x = Math.sin(t * 2.0) * 0.14;
          p.rig.head.rotation.y = Math.sin(t * 0.8) * 0.24;
        } else if (p.style === 'host') {
          const bounce = Math.abs(Math.sin(t * 2.0)) * 0.07 * energy;
          p.rig.group.position.set(p.baseX, p.baseY + bounce, p.baseZ);
          p.rig.head.rotation.x = Math.sin(t * 2.0) * 0.15;
          p.rig.head.rotation.y = Math.sin(t * 0.8) * 0.26;
          p.rig.leftArm.rotation.x = -0.7 + Math.sin(t * 2.0) * 0.3;
          p.rig.rightArm.rotation.x = -0.9 + Math.cos(t * 2.0) * 0.34;
        } else if (p.style === 'seated') {
          p.rig.head.rotation.y = Math.sin(t * 0.8) * 0.22;
          p.rig.head.rotation.x = Math.sin(t * 2.0) * 0.16;
          p.rig.leftArm.rotation.x = -0.65 + Math.sin(t * 2.0) * 0.28;
          p.rig.rightArm.rotation.x = -0.75 + Math.cos(t * 2.0) * 0.32;
        }
      }
    },
    getFloorHeight: (x, z) => {
      if (x >= -115.1 && x <= -104.5 && z >= 34.0 && z <= 54.0) {
        return vipFloorY;
      }
      if (x >= -113.0 && x <= -107.4 && z >= 31.8 && z < 34.0) {
        const t = THREE.MathUtils.clamp((z - 31.8) / 2.2, 0, 1);
        return THREE.MathUtils.lerp(FLOOR_Y, vipFloorY, t);
      }
      if (x >= MIN_X && x <= MAX_X && z >= MIN_Z && z <= MAX_Z) {
        return FLOOR_Y;
      }
      return 0.19;
    },
  };
}
