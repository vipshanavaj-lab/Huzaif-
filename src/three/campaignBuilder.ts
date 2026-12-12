import * as THREE from 'three';
import { buildCitizenNpc, CitizenAppearance, CitizenNpcRig } from './npcBuilder';
import { BoxCollider } from './cityBuilder';
import { drawOptimumSymbol, type TextureLibrary } from './textures';

export interface CampaignCrowdMember {
  rig: CitizenNpcRig;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseYaw: number;
  phase: number;
  cheerBias: number;
}

export interface CampaignVenueBuildResult {
  group: THREE.Group;
  crowdGroup: THREE.Group;
  crowd: CampaignCrowdMember[];
  stageSpotlights: THREE.Mesh[];
  setScreenSlide: (slideIndex: number) => void;
  setCrowdVisible: (visible: boolean) => void;
  update: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isCampaignActive: boolean,
    isFlashSpeaking: boolean,
    speechProgress01: number,
    isApplauding?: boolean
  ) => void;
}

interface CampaignSlideDef {
  badge: string;
  headline: string;
  subline: string;
  accent: string;
}

const CAMPAIGN_SLIDES: CampaignSlideDef[] = [
  {
    badge: 'OPTIMUM CAMPAIGN · LIVE KEYNOTE',
    headline: 'WELCOME TO OPTIMUM',
    subline: 'Universal Data Acceleration Network',
    accent: '#38bdf8',
  },
  {
    badge: 'DATA ACCELERATION NETWORK',
    headline: 'FASTER BLOCKCHAIN DATA',
    subline: 'Move Data Faster & More Efficiently Worldwide',
    accent: '#22d3ee',
  },
  {
    badge: 'CORE TECHNOLOGY',
    headline: 'RLNC',
    subline: 'Random Linear Network Coding',
    accent: '#a855f7',
  },
  {
    badge: 'HOW RLNC WORKS',
    headline: 'CODED PIECES → RECONSTRUCT',
    subline: 'Data Breaks Into Pieces & Reconstructs on Arrival',
    accent: '#38bdf8',
  },
  {
    badge: 'NETWORKING PROTOCOL',
    headline: 'mump2p',
    subline: 'High-Speed Peer-to-Peer Data Propagation',
    accent: '#f59e0b',
  },
  {
    badge: 'OPTIMUM CORE SERVICES',
    headline: 'SIGNAL & ACCELERATE',
    subline: 'Validator Block Delivery + Faster Propagation',
    accent: '#22d3ee',
  },
  {
    badge: 'SERVICE 01 · VALIDATORS',
    headline: 'SIGNAL',
    subline: 'Helps Validators Receive Blocks Sooner',
    accent: '#10b981',
  },
  {
    badge: 'SERVICE 02 · PROPOSERS & MEV',
    headline: 'ACCELERATE',
    subline: 'Propagates Proposed Blocks Faster + MEV Bid Timing',
    accent: '#f59e0b',
  },
  {
    badge: 'THE OPTIMUM MISSION',
    headline: 'REDUCE DELAYS · BOOST SPEED',
    subline: 'Better Data Delivery & Blockchain Performance',
    accent: '#38bdf8',
  },
  {
    badge: 'OPTIMUM METROPOLIS',
    headline: 'POWER OF OPTIMUM',
    subline: 'Universal Data Acceleration Network',
    accent: '#22d3ee',
  },
];

function createCampaignSlideTexture(
  slide: CampaignSlideDef,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 1024, 384);
    bg.addColorStop(0, '#040a18');
    bg.addColorStop(0.5, '#0b1833');
    bg.addColorStop(1, '#050c1f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 384);

    // Subtle background telemetry grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2;
    for (let gx = 48; gx < 1024; gx += 64) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, 384);
      ctx.stroke();
    }
    for (let gy = 48; gy < 384; gy += 64) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(1024, gy);
      ctx.stroke();
    }

    // Glowing border frame
    ctx.strokeStyle = slide.accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 1000, 360);

    // Left Optimum Emblem
    drawOptimumSymbol(ctx, 138, 192, 150, 74, slide.accent, 9, '#e0f2fe');

    // Badge text
    ctx.fillStyle = slide.accent;
    ctx.font = '700 26px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(slide.badge, 248, 92);

    // Headline
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 58px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(slide.headline, 248, 186);

    // Subline
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 28px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(slide.subline, 248, 276);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createParkingBayTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c162b';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 14;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.setLineDash([24, 14]);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 32, 448, 192);
    ctx.setLineDash([]);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 40px "Orbitron", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPTIMUM CAMPAIGN', 256, 98);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 26px "Orbitron", system-ui, sans-serif';
    ctx.fillText('VIP DROP-OFF · STOP HERE', 256, 158);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSideTotemTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#050b19');
    bg.addColorStop(1, '#0e1b36');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 512);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 236, 492);

    drawOptimumSymbol(ctx, 128, 118, 126, 62, accent, 8, '#f8fafc');

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px "Orbitron", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 258);

    ctx.fillStyle = accent;
    ctx.font = '700 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(subtitle, 128, 324);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('POWER OF OPTIMUM', 128, 444);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the outdoor Optimum Campaign Venue inside West Central Plaza (-42, 126):
 * - Illuminated multi-tier Campaign Stage with accessible front & side stairs
 * - Animated 14m LED Stage Backdrop synced to Flash's Optimum Keynote
 * - Sound trusses, dual PA line-array speakers, stage spotlights & side banners
 * - Clear central VIP carpet aisle from the North Drop-Off Bay (-42, 91) to Stage Podium
 * - 44 animated diverse public crowd members cheering in front of the stage
 */
export function buildOptimumCampaignVenue(
  parent: THREE.Group,
  colliders: BoxCollider[],
  cameraOccluders: THREE.Object3D[],
  textures: TextureLibrary,
  isSoftwareGl = false
): CampaignVenueBuildResult {
  const CX = -42;
  const CZ = 126;
  const PLAZA_Y = 0.27;
  const STAGE_Y = 1.35;
  const group = new THREE.Group();
  parent.add(group);

  const anisotropy = 4;

  // Materials with clear PBR material separation
  const stonePlazaMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.42,
    metalness: 0.28,
  });

  const stageDeckMat = new THREE.MeshStandardMaterial({
    color: 0x0d1526,
    normalMap: textures.brushedMetalNormalMap,
    roughness: 0.24,
    metalness: 0.62,
  });

  const darkTrussMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.78,
  });

  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x0f2544,
    map: textures.fabricWeaveMap,
    roughness: 0.85,
    metalness: 0.05,
  });

  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const purpleNeonMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });

  // 1. Paved Festival Courtyard Slab over Center of West Plaza (keeps green perimeter border!)
  const festivalSlab = new THREE.Mesh(new THREE.BoxGeometry(44, 0.14, 46), stonePlazaMat);
  festivalSlab.position.set(CX, PLAZA_Y - 0.06, CZ);
  festivalSlab.receiveShadow = true;
  group.add(festivalSlab);

  // Illuminated North Drop-Off & Parking Bay along z = 84 Avenue Edge (-42, 91.2)
  const parkPadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 5.8),
    new THREE.MeshBasicMaterial({ map: createParkingBayTexture(anisotropy) })
  );
  parkPadMesh.rotation.x = -Math.PI / 2;
  parkPadMesh.position.set(CX, 0.035, 91.2);
  group.add(parkPadMesh);

  // Subtle bollards flanking parking entrance (wide 11.4m opening so cars never clip)
  [-48.2, -35.8].forEach((bx) => {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 1.05, 10),
      darkTrussMat
    );
    bollard.position.set(bx, 0.52, 94.5);
    group.add(bollard);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.16, 10),
      cyanNeonMat
    );
    cap.position.set(bx, 1.06, 94.5);
    group.add(cap);
  });

  // Glowing Central VIP Walkway Aisle from North Plaza Entrance (z = 97) straight to Stage Stairs (z = 135.2)
  const aisleRunner = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 38.4), carpetMat);
  aisleRunner.position.set(CX, PLAZA_Y + 0.015, 116.2);
  aisleRunner.receiveShadow = true;
  group.add(aisleRunner);

  [-1.95, 1.95].forEach((offsetX) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 38.4), cyanNeonMat);
    strip.position.set(CX + offsetX, PLAZA_Y + 0.018, 116.2);
    group.add(strip);
  });

  // 2. Elevated Multi-Tier Outdoor Campaign Stage (x: -51..-33, z: 138.2..146.8, y: 1.35)
  const STAGE_Z = 142.5;
  const stageBase = new THREE.Mesh(new THREE.BoxGeometry(18.2, 1.08, 8.6), stageDeckMat);
  stageBase.position.set(CX, PLAZA_Y + 0.54, STAGE_Z);
  stageBase.castShadow = true;
  stageBase.receiveShadow = true;
  group.add(stageBase);
  cameraOccluders.push(stageBase);

  const stageTrim = new THREE.Mesh(new THREE.BoxGeometry(18.36, 0.14, 8.76), cyanNeonMat);
  stageTrim.position.set(CX, STAGE_Y - 0.07, STAGE_Z);
  group.add(stageTrim);

  // Stage collision along back & flanks (leaving center front stairs x in [-44, -40] cleanly walkable!)
  colliders.push({
    minX: CX - 9.2,
    maxX: CX - 2.2,
    minZ: STAGE_Z - 4.3,
    maxZ: STAGE_Z + 4.3,
    maxY: STAGE_Y + 0.5,
  });
  colliders.push({
    minX: CX + 2.2,
    maxX: CX + 9.2,
    minZ: STAGE_Z - 4.3,
    maxZ: STAGE_Z + 4.3,
    maxY: STAGE_Y + 0.5,
  });

  // Accessible Center Front VIP Stairs (z = 135.2 -> 138.2, climbing from PLAZA_Y to STAGE_Y)
  for (let si = 0; si < 5; si++) {
    const frac = (si + 1) / 5;
    const stepH = THREE.MathUtils.lerp(PLAZA_Y, STAGE_Y, frac) - PLAZA_Y;
    const stepZ = 135.2 + si * 0.62;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(4.2, stepH, 0.65), stageDeckMat);
    tread.position.set(CX, PLAZA_Y + stepH * 0.5, stepZ);
    tread.receiveShadow = true;
    group.add(tread);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(4.22, 0.04, 0.06), cyanNeonMat);
    lip.position.set(CX, PLAZA_Y + stepH + 0.01, stepZ - 0.31);
    group.add(lip);
  }

  // Executive Speaker Podium + Dual Microphones at Front Center of Stage (-42, 1.35, 139.0)
  const podiumGroup = new THREE.Group();
  podiumGroup.position.set(CX, STAGE_Y, 138.95);
  const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.06, 0.62), stageDeckMat);
  podiumBase.position.y = 0.53;
  podiumBase.castShadow = true;
  podiumGroup.add(podiumBase);
  const podiumTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.66), cyanNeonMat);
  podiumTrim.position.y = 1.05;
  podiumGroup.add(podiumTrim);
  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.34, 8), darkTrussMat);
  micStem.position.set(0, 1.22, 0.16);
  micStem.rotation.x = 0.38;
  podiumGroup.add(micStem);
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), cyanNeonMat);
  micHead.position.set(0, 1.37, 0.24);
  podiumGroup.add(micHead);
  group.add(podiumGroup);
  colliders.push({
    minX: CX - 0.7,
    maxX: CX + 0.7,
    minZ: 138.6,
    maxZ: 139.35,
    maxY: STAGE_Y + 1.2,
  });

  // 3. Stage Truss Towers, Overhead Light Rig, Speakers & Giant Animated LED Screen
  [-8.6, 8.6].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.2, 0.7), darkTrussMat);
    tower.position.set(CX + tx, STAGE_Y + 3.6, 145.4);
    tower.castShadow = true;
    group.add(tower);
    cameraOccluders.push(tower);

    // Dual Hanging Concert PA Speaker Stacks
    [-0.1, 0.7].forEach((sy, idx) => {
      const spk = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.72, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x0b0f1a, roughness: 0.5, metalness: 0.45 })
      );
      spk.position.set(CX + tx * 0.86, STAGE_Y + 4.3 + sy * 1.15, 143.6);
      spk.rotation.x = 0.14;
      group.add(spk);

      const spkTrim = new THREE.Mesh(
        new THREE.BoxGeometry(1.07, 0.07, 0.08),
        idx === 0 ? cyanNeonMat : purpleNeonMat
      );
      spkTrim.position.set(CX + tx * 0.86, STAGE_Y + 4.3 + sy * 1.15 - 0.3, 143.18);
      group.add(spkTrim);
    });
  });

  // Overhead Lighting Header Truss spanning across stage
  const topTruss = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.68, 0.75), darkTrussMat);
  topTruss.position.set(CX, STAGE_Y + 7.1, 144.6);
  topTruss.castShadow = true;
  group.add(topTruss);

  // Side Info Totem Banners Flanking Stage (RLNC / mump2p / SIGNAL / ACCELERATE)
  const leftTotemTex = createSideTotemTexture('RLNC + mump2p', 'DATA ACCELERATION', '#38bdf8');
  const rightTotemTex = createSideTotemTexture('SIGNAL + ACCEL', 'VALIDATOR & MEV', '#a855f7');
  [
    { x: CX - 10.6, tex: leftTotemTex, accent: cyanNeonMat },
    { x: CX + 10.6, tex: rightTotemTex, accent: purpleNeonMat },
  ].forEach((side) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.2, 0.48), darkTrussMat);
    pylon.position.set(side.x, PLAZA_Y + 2.6, 139.5);
    pylon.castShadow = true;
    group.add(pylon);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.28, 4.6),
      new THREE.MeshBasicMaterial({ map: side.tex })
    );
    screen.position.set(side.x, PLAZA_Y + 2.6, 139.24);
    screen.rotation.y = Math.PI; // Faces North (-Z) toward audience
    group.add(screen);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.16, 0.56), side.accent);
    cap.position.set(side.x, PLAZA_Y + 5.25, 139.5);
    group.add(cap);

    colliders.push({
      minX: side.x - 1.4,
      maxX: side.x + 1.4,
      minZ: 139.1,
      maxZ: 139.9,
      maxY: 5.8,
    });
  });

  // Giant Animated LED Stage Backdrop Screen
  const slideTextures = CAMPAIGN_SLIDES.map((s) => createCampaignSlideTexture(s, anisotropy));
  const ledMat = new THREE.MeshBasicMaterial({ map: slideTextures[0] });
  const ledBacking = new THREE.Mesh(new THREE.BoxGeometry(14.8, 5.6, 0.48), darkTrussMat);
  ledBacking.position.set(CX, STAGE_Y + 3.55, 145.6);
  group.add(ledBacking);
  cameraOccluders.push(ledBacking);

  const ledScreen = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 5.1), ledMat);
  ledScreen.position.set(CX, STAGE_Y + 3.55, 145.34);
  ledScreen.rotation.y = Math.PI; // Faces North (-Z) directly toward audience & camera
  group.add(ledScreen);

  // Subtle translucent stage beam cones (downward from overhead truss)
  const stageSpotlights: THREE.Mesh[] = [];
  [-5.2, -1.8, 1.8, 5.2].forEach((sx, idx) => {
    const beamMat = new THREE.MeshBasicMaterial({
      color: idx % 2 === 0 ? 0x38bdf8 : 0xa855f7,
      transparent: true,
      opacity: isSoftwareGl ? 0.08 : 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6.8, 16, 1, true), beamMat);
    cone.position.set(CX + sx, STAGE_Y + 3.6, 141.6);
    cone.rotation.x = 0.22;
    group.add(cone);
    stageSpotlights.push(cone);
  });

  // Soft stage illumination light (permanently visible; intensity modulated by proximity)
  const stageKeyLight = new THREE.PointLight(0x7dd3fc, 2.8, 28, 1.4);
  stageKeyLight.position.set(CX, STAGE_Y + 5.8, 137.5);
  stageKeyLight.visible = true;
  group.add(stageKeyLight);

  // Low crowd front barricades leaving central VIP aisle clean
  [-1, 1].forEach((side) => {
    const bx = CX + side * 6.8;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.85, 0.22), darkTrussMat);
    rail.position.set(bx, PLAZA_Y + 0.425, 134.8);
    group.add(rail);
    const barGlow = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.08, 0.25), cyanNeonMat);
    barGlow.position.set(bx, PLAZA_Y + 0.86, 134.8);
    group.add(barGlow);
  });

  // 4. Huge Public Crowd (44 animated diverse citizens listening attentively & cheering after speech)
  const crowdGroup = new THREE.Group();
  crowdGroup.name = 'campaign_crowd_group';
  group.add(crowdGroup);

  const crowd: CampaignCrowdMember[] = [];
  const jacketCols = [0x1e293b, 0x0f172a, 0x0369a1, 0x4338ca, 0x0e7490, 0x7c2d12, 0x312e81, 0x1d4ed8];
  const pantsCols = [0x0f172a, 0x1e293b, 0x334155, 0x111827];
  const skinCols = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const hairCols = [0x0f172a, 0x3b2314, 0x713f12, 0x94a3b8, 0x1e293b];
  const accentCols = [0x38bdf8, 0x22d3ee, 0xa855f7, 0xf59e0b, 0x60a5fa];
  const archetypes: CitizenAppearance['archetype'][] = ['commuter', 'student', 'engineer', 'jogger', 'lounger'];

  const crowdSpots: Array<[number, number]> = [];
  // Staggered rows across Left Crowd Section & Right Crowd Section facing Stage (+Z = 142.5)
  const rowZs = [131.6, 128.8, 126.0, 123.2, 120.2, 117.2, 114.0, 110.6, 107.2];
  rowZs.forEach((rz, rIdx) => {
    const xOffsets = rIdx % 2 === 0
      ? [-17.5, -13.5, -9.5, -5.8, 5.8, 9.5, 13.5, 17.5]
      : [-15.5, -11.5, -7.5, 7.5, 11.5, 15.5];
    xOffsets.forEach((ox) => {
      if (crowdSpots.length < 44) {
        // Keep corner tree positions clear
        const worldX = CX + ox;
        const nearTree =
          (Math.abs(worldX + 60) < 2.2 && Math.abs(rz - 108) < 2.2) ||
          (Math.abs(worldX + 24) < 2.2 && Math.abs(rz - 108) < 2.2);
        if (!nearTree) {
          crowdSpots.push([worldX, rz]);
        }
      }
    });
  });

  crowdSpots.forEach(([mx, mz], idx) => {
    const rig = buildCitizenNpc(
      {
        archetype: archetypes[idx % archetypes.length],
        jacketColor: jacketCols[idx % jacketCols.length],
        pantsColor: pantsCols[idx % pantsCols.length],
        skinColor: skinCols[idx % skinCols.length],
        hairColor: hairCols[idx % hairCols.length],
        accentColor: accentCols[idx % accentCols.length],
        hasBackpack: idx % 3 === 0,
        hasCap: idx % 4 === 1,
        hasVisor: idx % 5 === 2,
        scale: 0.94 + (idx % 4) * 0.035,
      },
      textures
    );
    const yawToStage = Math.atan2(CX - mx, STAGE_Z - 3.5 - mz);
    rig.group.position.set(mx, PLAZA_Y, mz);
    rig.group.rotation.y = yawToStage;
    crowdGroup.add(rig.group);
    crowd.push({
      rig,
      baseX: mx,
      baseY: PLAZA_Y,
      baseZ: mz,
      baseYaw: yawToStage,
      phase: idx * 0.67,
      cheerBias: (idx % 5) * 0.14,
    });
  });

  let crowdVisible = true;
  const setCrowdVisible = (visible: boolean) => {
    crowdVisible = visible;
    crowdGroup.visible = visible;
    for (let i = 0; i < crowd.length; i++) {
      const c = crowd[i];
      c.rig.group.visible = visible;
      if (!visible) {
        c.rig.group.position.set(c.baseX, c.baseY, c.baseZ);
        c.rig.group.rotation.y = c.baseYaw;
        c.rig.head.rotation.set(0, 0, 0);
        c.rig.leftArm.rotation.set(0, 0, 0);
        c.rig.rightArm.rotation.set(0, 0, 0);
        c.rig.leftLeg.rotation.set(0, 0, 0);
        c.rig.rightLeg.rotation.set(0, 0, 0);
      }
    }
  };

  let activeSlideIdx = 0;
  const setScreenSlide = (slideIndex: number) => {
    const clamped = ((slideIndex % slideTextures.length) + slideTextures.length) % slideTextures.length;
    if (clamped !== activeSlideIdx) {
      activeSlideIdx = clamped;
      ledMat.map = slideTextures[clamped];
      ledMat.needsUpdate = true;
    }
  };

  return {
    group,
    crowdGroup,
    crowd,
    stageSpotlights,
    setScreenSlide,
    setCrowdVisible,
    update: (_dt, elapsed, playerPos, isCampaignActive, isFlashSpeaking, speechProgress01, isApplauding = false) => {
      const distSq =
        (playerPos.x - CX) * (playerPos.x - CX) + (playerPos.z - CZ) * (playerPos.z - CZ);
      stageKeyLight.intensity = distSq < 6400 ? 2.8 : 0;

      if (!isCampaignActive && distSq > 140 * 140) {
        return;
      }

      // Gentle spotlight sweep across stage
      for (let i = 0; i < stageSpotlights.length; i++) {
        const cone = stageSpotlights[i];
        cone.rotation.z = Math.sin(elapsed * 1.15 + i * 1.4) * (isCampaignActive ? 0.24 : 0.12);
      }

      // Cycle ambient LED slide in free roam; during active campaign speech, exact slide is driven cleanly
      if (!isCampaignActive) {
        const freeSlide = Math.floor(elapsed * 0.22) % slideTextures.length;
        setScreenSlide(freeSlide);
      } else if (speechProgress01 >= 0 && !isFlashSpeaking) {
        // Keep synchronized externally via setScreenSlide
      }

      if (!crowdVisible) return;

      // Skip detailed crowd limb updates if player is far across the city
      if (distSq > 140 * 140) return;

      for (let i = 0; i < crowd.length; i++) {
        const c = crowd[i];
        if (isApplauding) {
          // Post-speech synchronized applause & loud celebration across entire crowd
          const cheerWave = elapsed * (5.2 + c.cheerBias * 1.4) + c.phase * 0.35;
          const hop = Math.max(0, Math.sin(cheerWave)) * 0.12;
          c.rig.group.position.y = c.baseY + hop;
          c.rig.group.rotation.y = c.baseYaw + Math.sin(elapsed * 2.2 + c.phase * 0.5) * 0.09;
          c.rig.head.rotation.x = -0.14 + Math.sin(cheerWave * 1.1) * 0.07;

          if (i % 4 === 0) {
            // Energetic cheering hands raised overhead
            const waveRaise = -2.25 + Math.sin(cheerWave * 1.35) * 0.28;
            c.rig.leftArm.rotation.x = waveRaise;
            c.rig.rightArm.rotation.x = waveRaise;
            c.rig.leftArm.rotation.z = 0.24 + Math.sin(cheerWave) * 0.14;
            c.rig.rightArm.rotation.z = -0.24 - Math.sin(cheerWave) * 0.14;
          } else {
            // Enthusiastic front-chest hand clapping synchronized together
            const clapCycle = Math.abs(Math.sin(elapsed * 10.2 + c.phase * 0.22));
            c.rig.leftArm.rotation.x = -1.24;
            c.rig.rightArm.rotation.x = -1.24;
            c.rig.leftArm.rotation.z = 0.44 - clapCycle * 0.19;
            c.rig.rightArm.rotation.z = -0.44 + clapCycle * 0.19;
          }

          const legBend = Math.sin(cheerWave) * 0.1;
          c.rig.leftLeg.rotation.x = legBend;
          c.rig.rightLeg.rotation.x = -legBend;
        } else {
          // Calm, attentive audience standing & watching Flash speak (or peaceful ambient wait)
          const sway = Math.sin(elapsed * 0.85 + c.phase) * 0.03;
          c.rig.group.position.y = c.baseY;
          c.rig.group.rotation.y = c.baseYaw + sway;
          c.rig.head.rotation.x = isCampaignActive
            ? -0.07 + Math.sin(elapsed * 1.45 + c.phase) * 0.025
            : Math.sin(elapsed * 0.9 + c.phase) * 0.02;

          // Arms calmly relaxed at sides while listening
          c.rig.leftArm.rotation.x = -0.05 + Math.sin(elapsed * 1.1 + c.phase) * 0.025;
          c.rig.rightArm.rotation.x = -0.05 - Math.sin(elapsed * 1.1 + c.phase) * 0.025;
          c.rig.leftArm.rotation.z = 0.06;
          c.rig.rightArm.rotation.z = -0.06;
          c.rig.leftLeg.rotation.x = 0;
          c.rig.rightLeg.rotation.x = 0;
        }
      }
    },
  };
}
