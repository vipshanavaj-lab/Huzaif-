import * as THREE from 'three';
import {
  AdminCharacterRig,
  buildAdminCharacter,
  updateAdminCharacterAnimation,
} from './adminCharacterBuilder';
import type { BoxCollider, WeatherShelterBox } from './cityBuilder';
import { drawOptimumSymbol, type TextureLibrary } from './textures';

export const ADMIN_HQ_LOCATION = {
  name: 'ADMIN HEADQUARTERS',
  centerX: 0,
  centerZ: 0,
  entranceX: 0,
  entranceZ: 12.2,
  color: '#38bdf8',
} as const;

export interface AdminHqBuildResult {
  group: THREE.Group;
  adminRig: AdminCharacterRig;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  adminTrigger: { x: number; y: number; z: number; radius: number; label: string };
  weatherShelters: WeatherShelterBox[];
  doorZone: {
    cx: number;
    cz: number;
    halfWidth: number;
    ceilingY: number;
    getOpenAmount: () => number;
  };
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isAdminSpeaking: boolean
  ) => void;
  getFloorHeight: (x: number, z: number) => number;
}

const MIN_X = -9.0;
const MAX_X = 9.0;
const MIN_Z = -9.0;
const MAX_Z = 9.0;
const FLOOR_Y = 0.41;
const CEILING_Y = 5.8;

function createDeskNameplateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark brushed obsidian-mahogany plaque background
    const bgGrad = ctx.createLinearGradient(0, 0, 1024, 256);
    bgGrad.addColorStop(0, '#070b14');
    bgGrad.addColorStop(0.5, '#111a2c');
    bgGrad.addColorStop(1, '#070b14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 256);

    // Subtle executive metallic sheen band across center
    const sheenGrad = ctx.createLinearGradient(0, 48, 0, 208);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
    sheenGrad.addColorStop(0.5, 'rgba(226, 232, 240, 0.06)');
    sheenGrad.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(24, 24, 976, 208);

    // Outer champagne-gold & inner hairline borders
    const borderGrad = ctx.createLinearGradient(0, 0, 1024, 256);
    borderGrad.addColorStop(0, '#cbd5e1');
    borderGrad.addColorStop(0.5, '#f5d07a');
    borderGrad.addColorStop(1, '#cbd5e1');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);

    ctx.strokeStyle = 'rgba(245, 208, 122, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 972, 204);

    // Subtle corner mounting rivets for authentic physical office plaque feel
    const rivetPositions: Array<[number, number]> = [
      [48, 48],
      [976, 48],
      [48, 208],
      [976, 208],
    ];
    rivetPositions.forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#e2c16b';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Crisp engraved executive lettering: exact text "MOD FLASH"
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    const textGrad = ctx.createLinearGradient(0, 74, 0, 184);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.6, '#f8fafc');
    textGrad.addColorStop(1, '#f3d58d');
    ctx.fillStyle = textGrad;
    ctx.font = '800 104px "Space Grotesk", "Orbitron", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MOD FLASH', 512, 132);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

function createMonitorTelemetryTexture(variant: 'left' | 'right'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#050b16';
    ctx.fillRect(0, 0, 512, 320);

    // Top bar
    ctx.fillStyle = '#0c1b33';
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = variant === 'left' ? '#38bdf8' : '#a855f7';
    ctx.fillRect(0, 40, 512, 2);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 18px monospace';
    ctx.fillText(
      variant === 'left' ? 'OPTIMUM WORLD · LIVE TELEMETRY' : 'ADMIN COMMAND · MISSION MATRIX',
      18,
      27
    );

    if (variant === 'left') {
      // Network topology arcs & throughput bars
      drawOptimumSymbol(ctx, 130, 165, 165, 84, '#38bdf8', 7, '#38bdf8');
      const bars = [0.78, 0.92, 0.64, 0.88, 0.95, 0.72, 0.85];
      bars.forEach((b, idx) => {
        const bx = 258 + idx * 32;
        const bh = Math.round(b * 155);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx, 88, 20, 165);
        ctx.fillStyle = idx % 2 === 0 ? '#38bdf8' : '#22d3ee';
        ctx.fillRect(bx, 88 + (165 - bh), 20, bh);
      });
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 14px monospace';
      ctx.fillText('RLNC · mump2p · DeRAM · DeROM · MEMORY', 18, 294);
    } else {
      const items = [
        ['CITY TRAFFIC GRID', 'ACTIVE', '#22c55e'],
        ['DAY / NIGHT CYCLE', 'NOMINAL', '#38bdf8'],
        ['OPTIMUM ACADEMY', 'OPEN', '#38bdf8'],
        ['OPTIMUM NIGHTCLUB', 'LIVE SYNC', '#c084fc'],
        ['STORY MISSIONS', 'READY', '#f59e0b'],
      ];
      items.forEach(([label, stat, color], idx) => {
        const ry = 76 + idx * 42;
        ctx.fillStyle = '#0f1d34';
        ctx.fillRect(18, ry, 476, 32);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 15px monospace';
        ctx.fillText(label, 30, ry + 21);
        ctx.fillStyle = color;
        ctx.textAlign = 'right';
        ctx.fillText(stat, 480, ry + 21);
        ctx.textAlign = 'left';
      });
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEntranceSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 220);
    grad.addColorStop(0, '#060c1a');
    grad.addColorStop(0.5, '#0d1a33');
    grad.addColorStop(1, '#060c1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 220);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 204);

    drawOptimumSymbol(ctx, 118, 110, 118, 58, '#38bdf8', 9, '#38bdf8');
    drawOptimumSymbol(ctx, 906, 110, 118, 58, '#38bdf8', 9, '#38bdf8');

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 58px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 512, 92);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 24px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(subtitle, 512, 158);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallHeadingTexture(heading: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 200);
    grad.addColorStop(0, '#050914');
    grad.addColorStop(0.5, '#0c182e');
    grad.addColorStop(1, '#050914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 200);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 184);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 984, 160);

    // Subtle flanking decorative hairline accents
    const accentGradL = ctx.createLinearGradient(54, 0, 190, 0);
    accentGradL.addColorStop(0, 'rgba(56, 189, 248, 0)');
    accentGradL.addColorStop(1, 'rgba(56, 189, 248, 0.78)');
    ctx.fillStyle = accentGradL;
    ctx.fillRect(54, 98, 136, 4);

    const accentGradR = ctx.createLinearGradient(834, 0, 970, 0);
    accentGradR.addColorStop(0, 'rgba(56, 189, 248, 0.78)');
    accentGradR.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = accentGradR;
    ctx.fillRect(834, 98, 136, 4);

    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 84px "Space Grotesk", "Orbitron", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(heading, 512, 104);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

function createKeyboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 184);

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 15; c++) {
        ctx.fillStyle = r === 4 && c >= 4 && c <= 9 ? '#164e63' : '#1e293b';
        ctx.fillRect(22 + c * 31, 20 + r * 30, 25, 22);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fillRect(24 + c * 31, 39 + r * 30, 21, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the enterable ground-floor Admin Headquarters Office inside Optimum HQ at (0, 0, 0).
 * South entrance faces +Z directly toward the player spawn at (0, 0.4, 26).
 */
export function buildAdminHeadquarters(
  parentGroup: THREE.Group,
  colliders: BoxCollider[],
  cameraOccluders: THREE.Object3D[],
  textures: TextureLibrary
): AdminHqBuildResult {
  const group = new THREE.Group();
  parentGroup.add(group);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x162236,
    map: textures.sidewalkMap,
    roughness: 0.48,
    metalness: 0.25,
  });

  const exteriorMetalMat = new THREE.MeshStandardMaterial({
    color: 0x18253a,
    normalMap: textures.brushedMetalNormalMap,
    roughness: 0.3,
    metalness: 0.72,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.32,
    metalness: 0.65,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.9,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1e2b42,
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.24,
    metalness: 0.32,
  });

  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x0f1b30,
    map: textures.fabricWeaveMap,
    roughness: 0.85,
    metalness: 0.05,
  });

  // ------------------------------------------------------------------
  // INTERIOR FLOOR, CEILING & STRUCTURAL WALLS
  // ------------------------------------------------------------------
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.12, 18.0), floorMat);
  floorSlab.position.set(0, FLOOR_Y - 0.05, 0);
  floorSlab.receiveShadow = true;
  group.add(floorSlab);

  // Sleek central executive reception carpet runner from doorway to desk
  const runner = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.02, 11.4), carpetMat);
  runner.position.set(0, FLOOR_Y + 0.01, 3.0);
  runner.receiveShadow = true;
  group.add(runner);

  [-2.24, 2.24].forEach((rx) => {
    const runnerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 11.4), cyanGlowMat);
    runnerTrim.position.set(rx, FLOOR_Y + 0.012, 3.0);
    group.add(runnerTrim);
  });

  // Podium Roof Deck (y = 5.8 .. 8.5) supporting the upper HQ tower cleanly
  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(18.4, 2.7, 18.4), exteriorMetalMat);
  ceilingSlab.position.set(0, CEILING_Y + 1.35, 0);
  ceilingSlab.castShadow = true;
  ceilingSlab.receiveShadow = true;
  group.add(ceilingSlab);
  cameraOccluders.push(ceilingSlab);

  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'admin_hq_interior';
  group.add(interiorGroup);

  // Coffered illuminated ceiling light strips so Admin HQ interior is crisp & atmospheric
  const ceilingFrame = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.95, 32),
    cyanGlowMat
  );
  ceilingFrame.rotation.x = Math.PI / 2;
  ceilingFrame.position.set(0, CEILING_Y - 0.03, -0.5);
  interiorGroup.add(ceilingFrame);

  [-4.8, 0, 4.8].forEach((lx) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 13.5), cyanGlowMat);
    strip.position.set(lx, CEILING_Y - 0.04, 0);
    interiorGroup.add(strip);
  });

  // Soft interior lighting rig (2 permanent PointLights modulated via intensity so shader light count never changes)
  const interiorLights: THREE.PointLight[] = [];
  const interiorLightTargetIntensities: number[] = [];
  const interiorKeyLight = new THREE.PointLight(0xe0f2fe, 3.4, 24, 1.4);
  interiorKeyLight.position.set(0, 4.9, -0.6);
  interiorKeyLight.visible = true;
  group.add(interiorKeyLight);

  const rimBackLight = new THREE.PointLight(0x38bdf8, 2.8, 12, 1.5);
  rimBackLight.position.set(0, 3.1, -6.9);
  rimBackLight.visible = true;
  group.add(rimBackLight);
  interiorLights.push(interiorKeyLight, rimBackLight);
  interiorLightTargetIntensities.push(3.4, 2.8);

  // Wall builder helper
  const addWall = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    withCollider = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    cameraOccluders.push(mesh);
    if (withCollider) {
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

  const wallH = CEILING_Y - FLOOR_Y;
  const wallMidY = FLOOR_Y + wallH * 0.5;

  // North Back Wall (z = -8.75) behind Admin
  addWall(0, wallMidY, -8.75, 18.0, wallH, 0.55, wallMat, true);
  // West Wall (x = -8.75)
  addWall(-8.75, wallMidY, 0, 0.55, wallH, 18.0, wallMat, true);
  // East Wall (x = 8.75)
  addWall(8.75, wallMidY, 0, 0.55, wallH, 18.0, wallMat, true);

  // South Entrance Wall (z = +8.75) with wide 5.2m center portal x in [-2.6, +2.6]
  // Lower knee walls + corner piers + glass lobby windows so players outside see inside!
  [-1, 1].forEach((side) => {
    const wingCx = side * 5.8;
    // Outer structural pier
    addWall(side * 8.45, wallMidY, 8.75, 1.1, wallH, 0.65, exteriorMetalMat, true);
    // Door frame jamb pier
    addWall(side * 2.95, wallMidY, 8.75, 0.7, wallH, 0.65, exteriorMetalMat, true);
    // Low granite sill under storefront window
    addWall(wingCx, FLOOR_Y + 0.42, 8.75, 5.1, 0.84, 0.55, exteriorMetalMat, true);
    // Header lintel above storefront window
    addWall(wingCx, CEILING_Y - 0.55, 8.75, 5.1, 1.1, 0.55, exteriorMetalMat, false);
    // Storefront window glass
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.45, 0.14), glassMat);
    winGlass.position.set(wingCx, FLOOR_Y + 2.55, 8.75);
    group.add(winGlass);
  });

  // Portal Transom Header above the sliding doors (y = 4.55..5.8)
  addWall(0, 5.18, 8.75, 5.4, 1.25, 0.65, exteriorMetalMat, false);

  // Illuminated North Backdrop Wall behind Admin (creates clean contrast & frames the 5-portrait gallery!)
  const backdropPanel = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 4.75, 0.16),
    new THREE.MeshStandardMaterial({
      color: 0x1e2c42,
      roughness: 0.38,
      metalness: 0.42,
    })
  );
  backdropPanel.position.set(0, FLOOR_Y + 2.5, -8.39);
  backdropPanel.receiveShadow = true;
  interiorGroup.add(backdropPanel);

  // Vertical glowing architectural light ribs framing the outer edges of the gallery wall
  [-5.45, 5.45].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.75, 0.22), cyanGlowMat);
    rib.position.set(rx, FLOOR_Y + 2.5, -8.32);
    interiorGroup.add(rib);
  });

  // Subtle architectural horizontal gallery trim rails above and below the 5 portraits
  [FLOOR_Y + 1.67, FLOOR_Y + 3.77].forEach((ry) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(10.76, 0.055, 0.08), darkTrimMat);
    rail.position.set(0, ry, -8.305);
    interiorGroup.add(rail);
    const railLed = new THREE.Mesh(
      new THREE.BoxGeometry(10.68, 0.018, 0.025),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.72,
        roughness: 0.25,
      })
    );
    railLed.position.set(0, ry, -8.26);
    interiorGroup.add(railLed);
  });

  // Back wall illuminated "ADMIN HEADQUARTERS" header emblem centered cleanly above the portrait gallery
  const backSignTex = createEntranceSignTexture('ADMIN HEADQUARTERS', 'OPTIMUM WORLD COMMAND');
  const backSignBacking = new THREE.Mesh(
    new THREE.BoxGeometry(4.74, 0.96, 0.06),
    darkTrimMat
  );
  backSignBacking.position.set(0, FLOOR_Y + 4.44, -8.30);
  interiorGroup.add(backSignBacking);

  const backSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 0.86),
    new THREE.MeshBasicMaterial({ map: backSignTex, color: 0xebeff5 })
  );
  backSign.position.set(0, FLOOR_Y + 4.44, -8.265);
  interiorGroup.add(backSign);

  // ------------------------------------------------------------------
  // FIVE FRAMED LEADERSHIP PORTRAITS GALLERY (EXACT ORDER & ORIGINAL PHOTOS)
  // 1. Kent Lin  2. Prof. Muriel Médard  3. Dr. Kishori Konwar
  // 4. Prof. Nancy Lynch  5. Prof. Sriram Viswanath
  // ------------------------------------------------------------------
  const GALLERY_PORTRAITS = [
    {
      url: '/assets/aistudio/Screenshot_2026_1209_160055_42b9b533.png',
      aspect: 494 / 555,
    },
    {
      url: '/assets/aistudio/Screenshot_2026_1209_155958_4b4ff1ce.png',
      aspect: 501 / 588,
    },
    {
      url: '/assets/aistudio/Screenshot_2026_1209_160157_9aff0625.png',
      aspect: 505 / 568,
    },
    {
      url: '/assets/aistudio/Screenshot_2026_1209_160320_34c2e16f.png',
      aspect: 423 / 499,
    },
    {
      url: '/assets/aistudio/Screenshot_2026_1209_160415_8d9d4fa1.png',
      aspect: 437 / 513,
    },
  ] as const;

  const wallWashTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
      g.addColorStop(0, 'rgba(125, 211, 252, 0.34)');
      g.addColorStop(0.55, 'rgba(56, 189, 248, 0.14)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  const neutralFallbackTex = new THREE.DataTexture(
    new Uint8Array([232, 238, 244, 255]),
    1,
    1
  );
  neutralFallbackTex.colorSpace = THREE.SRGBColorSpace;
  neutralFallbackTex.needsUpdate = true;

  const frameOuterMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    normalMap: textures.brushedMetalNormalMap,
    roughness: 0.28,
    metalness: 0.82,
  });
  const frameBackMat = new THREE.MeshStandardMaterial({
    color: 0x090f1b,
    roughness: 0.52,
    metalness: 0.45,
  });
  const frameLedAuraMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.82,
    roughness: 0.22,
  });
  const frameInnerTrimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.24,
    metalness: 0.85,
  });
  const frameMatBoardMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf2,
    roughness: 0.78,
    metalness: 0.02,
  });
  const galleryWashMat = new THREE.MeshBasicMaterial({
    map: wallWashTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sconceDiffuserMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.78,
    roughness: 0.2,
  });

  const textureLoader = typeof Image !== 'undefined' ? new THREE.TextureLoader() : null;
  const galleryY = FLOOR_Y + 2.72; // y = 3.13 (cleanly above Flash's head & desk monitors, below header sign)
  const frameW = 1.54;
  const frameH = 1.78;
  const frameSpacing = 1.96; // Equal 0.42m gap between all 5 portraits across [-3.92, -1.96, 0, +1.96, +3.92]
  const railW = 0.085;
  const railD = 0.08;
  const photoMaxH = 1.48;
  const photoMaxW = 1.32;

  GALLERY_PORTRAITS.forEach((item, idx) => {
    const px = (idx - 2) * frameSpacing;
    const portraitGroup = new THREE.Group();
    portraitGroup.name = `admin_hq_portrait_${idx + 1}`;
    portraitGroup.position.set(px, galleryY, -8.30);
    interiorGroup.add(portraitGroup);

    // Soft ambient gallery wall-wash glow behind each frame
    const washPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 2.36),
      galleryWashMat
    );
    washPlane.position.set(0, 0, 0.004);
    portraitGroup.add(washPlane);

    // Recessed cyan LED halo border mounted behind the metallic frame
    const ledHalo = new THREE.Mesh(
      new THREE.BoxGeometry(frameW + 0.045, frameH + 0.045, 0.022),
      frameLedAuraMat
    );
    ledHalo.position.set(0, 0, 0.014);
    portraitGroup.add(ledHalo);

    // Frame rear backing board & gallery archival mat board
    const backBoard = new THREE.Mesh(
      new THREE.BoxGeometry(frameW - 0.03, frameH - 0.03, 0.024),
      frameBackMat
    );
    backBoard.position.set(0, 0, 0.028);
    portraitGroup.add(backBoard);

    const innerLip = new THREE.Mesh(
      new THREE.BoxGeometry(frameW - railW * 2 + 0.02, frameH - railW * 2 + 0.02, 0.016),
      frameInnerTrimMat
    );
    innerLip.position.set(0, 0, 0.041);
    portraitGroup.add(innerLip);

    const matBoard = new THREE.Mesh(
      new THREE.BoxGeometry(frameW - railW * 2, frameH - railW * 2, 0.012),
      frameMatBoardMat
    );
    matBoard.position.set(0, 0, 0.044);
    portraitGroup.add(matBoard);

    // 4 sculpted outer dark metallic frame rails
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(frameW, railW, railD),
      frameOuterMat
    );
    topRail.position.set(0, frameH * 0.5 - railW * 0.5, 0.048);
    const botRail = new THREE.Mesh(
      new THREE.BoxGeometry(frameW, railW, railD),
      frameOuterMat
    );
    botRail.position.set(0, -frameH * 0.5 + railW * 0.5, 0.048);
    const leftRail = new THREE.Mesh(
      new THREE.BoxGeometry(railW, frameH - railW * 2, railD),
      frameOuterMat
    );
    leftRail.position.set(-frameW * 0.5 + railW * 0.5, 0, 0.048);
    const rightRail = new THREE.Mesh(
      new THREE.BoxGeometry(railW, frameH - railW * 2, railD),
      frameOuterMat
    );
    rightRail.position.set(frameW * 0.5 - railW * 0.5, 0, 0.048);
    portraitGroup.add(topRail, botRail, leftRail, rightRail);

    // Sleek museum picture-light sconce mounted centered on top of the frame
    const sconceArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.036, 0.14),
      frameOuterMat
    );
    sconceArm.position.set(0, frameH * 0.5 + 0.018, 0.07);
    const sconceHood = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.034, 0.11),
      frameOuterMat
    );
    sconceHood.position.set(0, frameH * 0.5 + 0.018, 0.14);
    const sconceLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.012, 0.06),
      sconceDiffuserMat
    );
    sconceLed.position.set(0, frameH * 0.5 - 0.002, 0.14);
    portraitGroup.add(sconceArm, sconceHood, sconceLed);

    // Exact-aspect-ratio original photo plane (zero cropping, distortion, or modification)
    let photoH = photoMaxH;
    let photoW = photoH * item.aspect;
    if (photoW > photoMaxW) {
      photoW = photoMaxW;
      photoH = photoW / item.aspect;
    }

    const photoMat = new THREE.MeshBasicMaterial({
      map: neutralFallbackTex,
      color: 0xeaf0f6,
    });
    if (textureLoader) {
      textureLoader.load(
        item.url,
        (loadedTex) => {
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.wrapS = THREE.ClampToEdgeWrapping;
          loadedTex.wrapT = THREE.ClampToEdgeWrapping;
          loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
          loadedTex.magFilter = THREE.LinearFilter;
          loadedTex.anisotropy = 4;
          loadedTex.needsUpdate = true;
          photoMat.map = loadedTex;
          photoMat.needsUpdate = true;
        },
        undefined,
        () => {
          // Keep neutral fallback surface if an asset fails offline
        }
      );
    }

    const photoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(photoW, photoH),
      photoMat
    );
    photoMesh.name = `admin_hq_portrait_photo_${idx + 1}`;
    photoMesh.position.set(0, 0, 0.056);
    portraitGroup.add(photoMesh);
  });

  // ------------------------------------------------------------------
  // SIDE-WALL PHOTO GALLERIES (ONLY THE TWO EMPTY OPPOSITE-FACING WALLS)
  // WALL 1 (West wall, x = -8.475): ADMIN (4 framed original photos)
  // WALL 2 (East wall, x = +8.475): Mumbassador (7 framed original photos)
  // ------------------------------------------------------------------
  const sideWallBackdropMat = new THREE.MeshStandardMaterial({
    color: 0x162236,
    roughness: 0.42,
    metalness: 0.36,
  });

  interface SideWallPhotoSpec {
    url: string;
    aspect: number;
  }

  const buildOppositeWallGallery = (config: {
    groupName: string;
    heading: string;
    wallInnerX: number;
    rotY: number;
    frameW: number;
    frameH: number;
    frameSpacing: number;
    railW: number;
    photoMaxW: number;
    photoMaxH: number;
    galleryY: number;
    railBottomY: number;
    railTopY: number;
    lightX: number;
    items: readonly SideWallPhotoSpec[];
  }) => {
    const wallGroup = new THREE.Group();
    wallGroup.name = config.groupName;
    wallGroup.position.set(config.wallInnerX, 0, 0);
    wallGroup.rotation.y = config.rotY;
    interiorGroup.add(wallGroup);

    const backdropW = 12.6;
    const backdropH = 4.75;
    const backdrop = new THREE.Mesh(
      new THREE.BoxGeometry(backdropW, backdropH, 0.08),
      sideWallBackdropMat
    );
    backdrop.position.set(0, FLOOR_Y + 2.5, 0.04);
    backdrop.receiveShadow = true;
    wallGroup.add(backdrop);

    // Subtle vertical cyan edge ribs framing the gallery zone
    [-backdropW * 0.5 - 0.05, backdropW * 0.5 + 0.05].forEach((rx) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.09, backdropH, 0.14), cyanGlowMat);
      rib.position.set(rx, FLOOR_Y + 2.5, 0.06);
      wallGroup.add(rib);
    });

    // Architectural horizontal gallery trim rails above and below frames
    [config.railBottomY, config.railTopY].forEach((ry) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(backdropW - 0.08, 0.055, 0.07),
        darkTrimMat
      );
      rail.position.set(0, ry, 0.085);
      wallGroup.add(rail);
      const railLed = new THREE.Mesh(
        new THREE.BoxGeometry(backdropW - 0.16, 0.018, 0.024),
        frameLedAuraMat
      );
      railLed.position.set(0, ry, 0.125);
      wallGroup.add(railLed);
    });

    // Top-center large premium wall heading
    const headingTex = createWallHeadingTexture(config.heading);
    const headingBacking = new THREE.Mesh(
      new THREE.BoxGeometry(4.74, 0.94, 0.06),
      darkTrimMat
    );
    headingBacking.position.set(0, FLOOR_Y + 4.44, 0.09);
    wallGroup.add(headingBacking);

    const headingFace = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 0.84),
      new THREE.MeshBasicMaterial({ map: headingTex, color: 0xebeff5 })
    );
    headingFace.position.set(0, FLOOR_Y + 4.44, 0.124);
    wallGroup.add(headingFace);

    const halfCount = (config.items.length - 1) * 0.5;
    config.items.forEach((item, idx) => {
      const px = (idx - halfCount) * config.frameSpacing;
      const frameGroup = new THREE.Group();
      frameGroup.name = `${config.groupName}_frame_${idx + 1}`;
      frameGroup.position.set(px, config.galleryY, 0.085);
      wallGroup.add(frameGroup);

      const washPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(config.frameW + 0.54, config.frameH + 0.54),
        galleryWashMat
      );
      washPlane.position.set(0, 0, 0.004);
      frameGroup.add(washPlane);

      const ledHalo = new THREE.Mesh(
        new THREE.BoxGeometry(config.frameW + 0.045, config.frameH + 0.045, 0.022),
        frameLedAuraMat
      );
      ledHalo.position.set(0, 0, 0.014);
      frameGroup.add(ledHalo);

      const backBoard = new THREE.Mesh(
        new THREE.BoxGeometry(config.frameW - 0.03, config.frameH - 0.03, 0.024),
        frameBackMat
      );
      backBoard.position.set(0, 0, 0.028);
      frameGroup.add(backBoard);

      const innerLip = new THREE.Mesh(
        new THREE.BoxGeometry(
          config.frameW - config.railW * 2 + 0.02,
          config.frameH - config.railW * 2 + 0.02,
          0.016
        ),
        frameInnerTrimMat
      );
      innerLip.position.set(0, 0, 0.041);
      frameGroup.add(innerLip);

      const matBoard = new THREE.Mesh(
        new THREE.BoxGeometry(
          config.frameW - config.railW * 2,
          config.frameH - config.railW * 2,
          0.012
        ),
        frameMatBoardMat
      );
      matBoard.position.set(0, 0, 0.044);
      frameGroup.add(matBoard);

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(config.frameW, config.railW, railD),
        frameOuterMat
      );
      topRail.position.set(0, config.frameH * 0.5 - config.railW * 0.5, 0.048);
      const botRail = new THREE.Mesh(
        new THREE.BoxGeometry(config.frameW, config.railW, railD),
        frameOuterMat
      );
      botRail.position.set(0, -config.frameH * 0.5 + config.railW * 0.5, 0.048);
      const leftRail = new THREE.Mesh(
        new THREE.BoxGeometry(config.railW, config.frameH - config.railW * 2, railD),
        frameOuterMat
      );
      leftRail.position.set(-config.frameW * 0.5 + config.railW * 0.5, 0, 0.048);
      const rightRail = new THREE.Mesh(
        new THREE.BoxGeometry(config.railW, config.frameH - config.railW * 2, railD),
        frameOuterMat
      );
      rightRail.position.set(config.frameW * 0.5 - config.railW * 0.5, 0, 0.048);
      frameGroup.add(topRail, botRail, leftRail, rightRail);

      // Sleek museum picture-light sconce mounted centered on top of each frame
      const hoodWidth = Math.min(0.66, config.frameW * 0.44);
      const sconceArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.034, 0.13),
        frameOuterMat
      );
      sconceArm.position.set(0, config.frameH * 0.5 + 0.017, 0.068);
      const sconceHood = new THREE.Mesh(
        new THREE.BoxGeometry(hoodWidth, 0.032, 0.1),
        frameOuterMat
      );
      sconceHood.position.set(0, config.frameH * 0.5 + 0.017, 0.132);
      const sconceLed = new THREE.Mesh(
        new THREE.BoxGeometry(hoodWidth * 0.86, 0.011, 0.055),
        sconceDiffuserMat
      );
      sconceLed.position.set(0, config.frameH * 0.5 - 0.002, 0.132);
      frameGroup.add(sconceArm, sconceHood, sconceLed);

      // Exact-aspect-ratio uncropped original photo plane
      let photoH = config.photoMaxH;
      let photoW = photoH * item.aspect;
      if (photoW > config.photoMaxW) {
        photoW = config.photoMaxW;
        photoH = photoW / item.aspect;
      }

      const photoMat = new THREE.MeshBasicMaterial({
        map: neutralFallbackTex,
        color: 0xeaf0f6,
      });
      if (textureLoader) {
        textureLoader.load(
          item.url,
          (loadedTex) => {
            loadedTex.colorSpace = THREE.SRGBColorSpace;
            loadedTex.wrapS = THREE.ClampToEdgeWrapping;
            loadedTex.wrapT = THREE.ClampToEdgeWrapping;
            loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
            loadedTex.magFilter = THREE.LinearFilter;
            loadedTex.anisotropy = 4;
            loadedTex.needsUpdate = true;
            photoMat.map = loadedTex;
            photoMat.needsUpdate = true;
          },
          undefined,
          () => {
            // Keep neutral fallback surface if an asset fails offline
          }
        );
      }

      const photoMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(photoW, photoH),
        photoMat
      );
      photoMesh.name = `${config.groupName}_photo_${idx + 1}`;
      photoMesh.position.set(0, 0, 0.056);
      frameGroup.add(photoMesh);
    });
  };

  // WALL 1 – MOD (West wall, 4 evenly spaced framed photos in exact order)
  buildOppositeWallGallery({
    groupName: 'admin_hq_wall_admin',
    heading: 'MOD',
    wallInnerX: -8.475,
    rotY: Math.PI / 2,
    frameW: 1.72,
    frameH: 2.04,
    frameSpacing: 2.66,
    railW: 0.085,
    photoMaxW: 1.44,
    photoMaxH: 1.72,
    galleryY: FLOOR_Y + 2.68,
    railBottomY: FLOOR_Y + 1.52,
    railTopY: FLOOR_Y + 3.82,
    lightX: -5.2,
    items: [
      {
        url: '/assets/aistudio/Screenshot_2026_1210_165948_35c258b3.png',
        aspect: 421 / 521,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_170101_cc7f9842.png',
        aspect: 501 / 562,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_170225_ed915785.png',
        aspect: 413 / 426,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_170323_80109850.png',
        aspect: 330 / 379,
      },
    ],
  });

  // WALL 2 – Mumbassador (Opposite East wall, 7 evenly spaced framed photos in exact order)
  buildOppositeWallGallery({
    groupName: 'admin_hq_wall_mumbassador',
    heading: 'Mumbassador',
    wallInnerX: 8.475,
    rotY: -Math.PI / 2,
    frameW: 1.42,
    frameH: 1.82,
    frameSpacing: 1.70,
    railW: 0.08,
    photoMaxW: 1.18,
    photoMaxH: 1.52,
    galleryY: FLOOR_Y + 2.68,
    railBottomY: FLOOR_Y + 1.63,
    railTopY: FLOOR_Y + 3.71,
    lightX: 5.2,
    items: [
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171129_8a464f89.png',
        aspect: 325 / 407,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171238_33bffacb.png',
        aspect: 359 / 415,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171353_7f8c43c5.png',
        aspect: 393 / 448,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171459_d74afeda.png',
        aspect: 337 / 408,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171601_7f25d8b7.png',
        aspect: 348 / 418,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171710_51ec4c92.png',
        aspect: 324 / 424,
      },
      {
        url: '/assets/aistudio/Screenshot_2026_1210_171819_ef8574e6.png',
        aspect: 353 / 459,
      },
    ],
  });

  // Exterior South Entrance Canopy & "ADMIN HEADQUARTERS" Sign facing player spawn (+Z)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.32, 2.8), exteriorMetalMat);
  canopy.position.set(0, 4.68, 10.1);
  canopy.castShadow = true;
  group.add(canopy);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.1, 2.9), cyanGlowMat);
  canopyTrim.position.set(0, 4.5, 10.1);
  group.add(canopyTrim);

  const extSignFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.65, 0.28), darkTrimMat);
  extSignFrame.position.set(0, 5.75, 9.15);
  group.add(extSignFrame);
  const extSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.45),
    new THREE.MeshBasicMaterial({ map: backSignTex })
  );
  extSignFace.position.set(0, 5.75, 9.31);
  group.add(extSignFace);

  // Exterior vertical glowing corner columns framing HQ ground floor
  [-8.95, 8.95].forEach((cx) => {
    [-8.95, 8.95].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH, 0.45), exteriorMetalMat);
      col.position.set(cx, wallMidY, cz);
      group.add(col);
      const colAccent = new THREE.Mesh(new THREE.BoxGeometry(0.14, wallH - 0.4, 0.14), cyanGlowMat);
      colAccent.position.set(cx + (cx > 0 ? 0.18 : -0.18), wallMidY, cz + (cz > 0 ? 0.18 : -0.18));
      group.add(colAccent);
    });
  });

  // ------------------------------------------------------------------
  // AUTOMATIC SLIDING DOUBLE GLASS ENTRANCE DOORS (z = 8.75)
  // ------------------------------------------------------------------
  const doorPanelW = 2.55;
  const doorH = 4.1;
  const buildDoorLeaf = (side: -1 | 1) => {
    const leaf = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(doorPanelW, doorH, 0.1), glassMat);
    frame.position.y = FLOOR_Y + doorH * 0.5;
    leaf.add(frame);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(doorPanelW, 0.1, 0.13), chromeMat);
    topRail.position.y = FLOOR_Y + doorH - 0.05;
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(doorPanelW, 0.12, 0.13), chromeMat);
    botRail.position.y = FLOOR_Y + 0.06;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), cyanGlowMat);
    handle.position.set(-side * (doorPanelW * 0.36), FLOOR_Y + 1.25, 0.08);
    leaf.add(topRail, botRail, handle);
    leaf.position.set(side * (doorPanelW * 0.5), 0, 8.75);
    group.add(leaf);
    return leaf;
  };
  const leftDoor = buildDoorLeaf(-1);
  const rightDoor = buildDoorLeaf(1);
  let doorOpenAmt = 0;

  // ------------------------------------------------------------------
  // MAIN EXECUTIVE DESK, COMPUTER, MONITORS & "ADMIN" NAMEPLATE
  // ------------------------------------------------------------------
  const DESK_Z = -3.45;
  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, FLOOR_Y, DESK_Z);
  interiorGroup.add(deskGroup);

  const deskBaseMat = new THREE.MeshStandardMaterial({
    color: 0x111a2c,
    normalMap: textures.brushedMetalNormalMap,
    roughness: 0.35,
    metalness: 0.55,
  });
  const deskTopMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1322,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  // Sculpted Executive Desk Pedestal & Modesty Apron
  const deskApron = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.72, 0.24), deskBaseMat);
  deskApron.position.set(0, 0.36, 0.52);
  deskApron.castShadow = true;
  deskApron.receiveShadow = true;
  deskGroup.add(deskApron);

  // Subtle glowing horizontal light accent recessed into desk front
  const deskFrontStrip = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.04, 0.04), cyanGlowMat);
  deskFrontStrip.position.set(0, 0.56, 0.65);
  deskGroup.add(deskFrontStrip);

  // Left & Right Structural Desk Side Legs / Drawers
  [-1.95, 1.95].forEach((dx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 1.38), deskBaseMat);
    leg.position.set(dx, 0.36, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);
  });

  // Main Beveled Executive Desktop (top surface at y = 0.78 above floor -> world y = 1.19)
  const desktop = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.08, 1.56), deskTopMat);
  desktop.position.set(0, 0.74, 0);
  desktop.castShadow = true;
  desktop.receiveShadow = true;
  deskGroup.add(desktop);

  // Desk collision box (low enough maxY < 1.8 so camera glides smoothly over desk!)
  colliders.push({
    minX: -2.42,
    maxX: 2.42,
    minZ: DESK_Z - 0.82,
    maxZ: DESK_Z + 0.82,
    maxY: FLOOR_Y + 0.85,
  });

  // MOD FLASH Executive Desk Nameplate (centered cleanly on front edge facing South visitor & player camera)
  const nameplateGroup = new THREE.Group();
  nameplateGroup.position.set(0, 0.78, 0.62);
  deskGroup.add(nameplateGroup);

  const plateBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd4af63,
    roughness: 0.24,
    metalness: 0.85,
  });

  const plateBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.042, 0.21), plateBrassMat);
  plateBase.position.y = 0.021;
  plateBase.castShadow = true;
  nameplateGroup.add(plateBase);

  const plateBody = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.26, 0.068), darkTrimMat);
  plateBody.position.set(0, 0.148, 0);
  plateBody.rotation.x = -0.26;
  plateBody.castShadow = true;
  nameplateGroup.add(plateBody);

  const plateTopBezel = new THREE.Mesh(new THREE.BoxGeometry(1.175, 0.018, 0.072), plateBrassMat);
  plateTopBezel.position.set(0, 0.273, -0.033);
  plateTopBezel.rotation.x = -0.26;
  nameplateGroup.add(plateTopBezel);

  const nameplateFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.10, 0.225),
    new THREE.MeshBasicMaterial({ map: createDeskNameplateTexture(), color: 0xf8fafc })
  );
  nameplateFace.position.set(0, 0.151, 0.036);
  nameplateFace.rotation.x = -0.26;
  nameplateGroup.add(nameplateFace);

  // Dual Angled Executive Monitors on Left & Right Wings (keeps center Admin sightline 100% clear!)
  const buildDeskMonitor = (mx: number, rotY: number, variant: 'left' | 'right') => {
    const monGroup = new THREE.Group();
    monGroup.position.set(mx, 0.78, -0.04);
    monGroup.rotation.y = rotY;
    deskGroup.add(monGroup);

    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.22), chromeMat);
    standBase.position.y = 0.012;
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.28, 0.045), chromeMat);
    standNeck.position.set(0, 0.15, -0.06);
    monGroup.add(standBase, standNeck);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.038), darkTrimMat);
    bezel.position.set(0, 0.39, 0.02);
    bezel.castShadow = true;
    monGroup.add(bezel);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.48),
      new THREE.MeshBasicMaterial({ map: createMonitorTelemetryTexture(variant) })
    );
    screen.position.set(0, 0.39, -0.002);
    screen.rotation.y = Math.PI; // screen faces Admin (-Z), glossy back faces visitor (+Z)
    monGroup.add(screen);

    // Subtle Optimum emblem on the back of each monitor facing the visitor
    const backBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.03, 0.01),
      cyanGlowMat
    );
    backBadge.position.set(0, 0.39, 0.042);
    monGroup.add(backBadge);
  };
  buildDeskMonitor(-1.35, -0.34, 'left');
  buildDeskMonitor(1.35, 0.34, 'right');

  // Center Low-Profile Keyboard, Trackpad & Computer Mouse on Desk
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.022, 0.2),
    darkTrimMat
  );
  keyboard.position.set(-0.04, 0.79, -0.22);
  deskGroup.add(keyboard);
  const keysFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.175),
    new THREE.MeshBasicMaterial({ map: createKeyboardTexture() })
  );
  keysFace.rotation.x = -Math.PI / 2;
  keysFace.position.set(-0.04, 0.803, -0.22);
  deskGroup.add(keysFace);

  const mouse = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.03, 0.055, 6, 8),
    darkTrimMat
  );
  mouse.rotation.x = Math.PI / 2;
  mouse.position.set(0.36, 0.795, -0.22);
  deskGroup.add(mouse);

  // Desktop Computer Workstation PC Tower tucked beside right wing of desk
  const pcTower = new THREE.Group();
  pcTower.position.set(1.52, 0.0, -0.1);
  deskGroup.add(pcTower);
  const pcChassis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.54), darkTrimMat);
  pcChassis.position.y = 0.28;
  pcChassis.castShadow = true;
  pcTower.add(pcChassis);
  const pcLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.44, 0.03), cyanGlowMat);
  pcLed.position.set(-0.145, 0.28, 0.22);
  pcTower.add(pcLed);

  // ------------------------------------------------------------------
  // EXECUTIVE CHAIR & SEATED 3D ADMIN CHARACTER
  // ------------------------------------------------------------------
  const ADMIN_X = 0;
  const ADMIN_Z = -4.78;
  const chairGroup = new THREE.Group();
  chairGroup.position.set(ADMIN_X, FLOOR_Y, ADMIN_Z - 0.12);
  interiorGroup.add(chairGroup);

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x161f30,
    normalMap: textures.leatherNormalMap,
    roughness: 0.42,
    metalness: 0.15,
  });

  // 5-star brushed base & hydraulic stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 12), chromeMat);
  stem.position.y = 0.22;
  chairGroup.add(stem);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.4), chromeMat);
    leg.position.set(Math.sin(ang) * 0.18, 0.045, Math.cos(ang) * 0.18);
    leg.rotation.y = ang;
    chairGroup.add(leg);
  }
  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 0.64), leatherMat);
  seatCushion.position.set(0, 0.43, 0.04);
  seatCushion.castShadow = true;
  chairGroup.add(seatCushion);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.96, 0.12), leatherMat);
  backrest.position.set(0, 0.92, -0.26);
  backrest.rotation.x = -0.06;
  backrest.castShadow = true;
  chairGroup.add(backrest);

  [-0.36, 0.36].forEach((ax) => {
    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.38), darkTrimMat);
    armrest.position.set(ax, 0.56, 0.06);
    chairGroup.add(armrest);
  });

  colliders.push({
    minX: -0.68,
    maxX: 0.68,
    minZ: ADMIN_Z - 0.65,
    maxZ: ADMIN_Z + 0.45,
    maxY: FLOOR_Y + 1.5,
  });

  // Build & seat the 3D Hooded Admin NPC cleanly behind the desk facing South (+Z)
  const adminRig = buildAdminCharacter(textures);
  adminRig.root.position.set(ADMIN_X, FLOOR_Y, ADMIN_Z);
  adminRig.root.rotation.y = 0; // faces +Z directly toward entrance doorway
  group.add(adminRig.root);
  const adminWorldPos = new THREE.Vector3(ADMIN_X, FLOOR_Y, ADMIN_Z);

  // ------------------------------------------------------------------
  // OFFICE LOUNGE CHAIRS, PLANTERS & HOLOGRAPHIC CORNER DISPLAYS
  // ------------------------------------------------------------------
  const loungeSpots: Array<{ x: number; z: number; ry: number }> = [
    { x: -5.8, z: 1.6, ry: Math.PI * 0.45 },
    { x: -5.8, z: 3.4, ry: Math.PI * 0.55 },
    { x: 5.8, z: 1.6, ry: -Math.PI * 0.45 },
    { x: 5.8, z: 3.4, ry: -Math.PI * 0.55 },
  ];
  loungeSpots.forEach((spot) => {
    const lc = new THREE.Group();
    lc.position.set(spot.x, FLOOR_Y, spot.z);
    lc.rotation.y = spot.ry;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 14), chromeMat);
    base.position.y = 0.07;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.72), leatherMat);
    seat.position.y = 0.26;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.14), leatherMat);
    back.position.set(0, 0.56, -0.29);
    lc.add(base, seat, back);
    interiorGroup.add(lc);

    colliders.push({
      minX: spot.x - 0.45,
      maxX: spot.x + 0.45,
      minZ: spot.z - 0.45,
      maxZ: spot.z + 0.45,
      maxY: FLOOR_Y + 0.9,
    });
  });

  // Architectural Planters & Data Pylons in back corners
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.55,
    metalness: 0.05,
  });
  [
    [-7.1, -7.1],
    [7.1, -7.1],
    [-7.1, 6.8],
    [7.1, 6.8],
  ].forEach(([px, pz]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.36, 0.78, 12), darkTrimMat);
    pot.position.set(px, FLOOR_Y + 0.39, pz);
    interiorGroup.add(pot);

    const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), leafMat);
    plant.scale.set(1, 1.35, 1);
    plant.position.set(px, FLOOR_Y + 1.15, pz);
    interiorGroup.add(plant);

    colliders.push({
      minX: px - 0.52,
      maxX: px + 0.52,
      minZ: pz - 0.52,
      maxZ: pz + 0.52,
      maxY: FLOOR_Y + 1.4,
    });
  });

  // Subtle floor interaction ring in front of the Admin desk
  const interactRing = new THREE.Mesh(
    new THREE.RingGeometry(0.88, 1.04, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
    })
  );
  interactRing.rotation.x = -Math.PI / 2;
  interactRing.position.set(0, FLOOR_Y + 0.025, -1.65);
  group.add(interactRing);

  return {
    group,
    adminRig,
    bounds: { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z },
    adminTrigger: {
      x: 0,
      y: FLOOR_Y,
      z: -1.75,
      radius: 3.4,
      label: 'Talk to Flash (Admin)',
    },
    weatherShelters: [
      {
        minX: MIN_X - 0.15,
        maxX: MAX_X + 0.15,
        minZ: MIN_Z - 0.15,
        maxZ: MAX_Z + 0.15,
        roofY: 8.5,
        isEnterable: true,
        floorY: FLOOR_Y,
      },
      {
        minX: -6.2,
        maxX: 6.2,
        minZ: -6.2,
        maxZ: 6.2,
        roofY: 63.0,
        isEnterable: false,
      },
    ],
    doorZone: {
      cx: 0,
      cz: 8.75,
      halfWidth: 2.55,
      ceilingY: 4.5,
      getOpenAmount: () => doorOpenAmt,
    },
    update: (dt, elapsed, playerPos, isAdminSpeaking) => {
      const distHqSq = playerPos.x * playerPos.x + playerPos.z * playerPos.z;
      const nearHq = distHqSq < 1800;
      for (let i = 0; i < interiorLights.length; i++) {
        interiorLights[i].intensity = nearHq ? interiorLightTargetIntensities[i] : 0;
      }
      interiorGroup.visible = distHqSq < 56 * 56;

      // Smooth sliding doors
      const distDoor = Math.hypot(playerPos.x - 0, playerPos.z - 8.75);
      const targetOpen = distDoor < 7.6 && playerPos.y < 3.8 ? 1 : 0;
      doorOpenAmt = THREE.MathUtils.damp(doorOpenAmt, targetOpen, 8, dt);
      const shift = doorOpenAmt * (doorPanelW * 0.92);
      leftDoor.position.x = -doorPanelW * 0.5 - shift;
      rightDoor.position.x = doorPanelW * 0.5 + shift;

      // Show desk interaction ring only while Flash is physically seated at his desk
      interactRing.visible = nearHq && adminRig.root.visible;
      if (interactRing.visible) {
        const s = 1 + Math.sin(elapsed * 2.8) * 0.06;
        interactRing.scale.set(s, s, 1);
      }

      // Animate seated 3D hooded Admin NPC when present
      if (nearHq && adminRig.root.visible) {
        updateAdminCharacterAnimation(
          adminRig,
          dt,
          elapsed,
          playerPos,
          adminWorldPos,
          isAdminSpeaking
        );
      }
    },
    getFloorHeight: (x, z) => {
      if (x >= MIN_X && x <= MAX_X && z >= MIN_Z && z <= MAX_Z) {
        return FLOOR_Y;
      }
      return 0.4;
    },
  };
}
