import * as THREE from 'three';
import { ACADEMY_CHAPTERS, TeacherFocusTarget, tBi } from '../data/academyData';
import { AcademyChapterId, VoiceLanguage } from '../types/game';
import { AcademyDemoController } from './academyDemoBuilder';
import type { AnimatedBillboard } from './billboardBuilder';
import { BoxCollider, WeatherShelterBox } from './cityBuilder';
import type { TextureLibrary } from './textures';

export interface AcademySeatSpot {
  id: string;
  seatX: number;
  seatY: number;
  seatZ: number;
  standX: number;
  standZ: number;
  yaw: number;
}

export interface AcademyInstructorRig {
  root: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  mouthBar: THREE.Mesh;
}

export interface AcademyInteractiveTrigger {
  id: 'instructor' | 'smartboard' | 'lab_console';
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
}

export interface AcademyBuildResult {
  group: THREE.Group;
  demo: AcademyDemoController;
  seats: AcademySeatSpot[];
  triggers: AcademyInteractiveTrigger[];
  instructor: AcademyInstructorRig;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  classroomBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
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
    isInstructorSpeaking: boolean,
    teacherFocus?: TeacherFocusTarget
  ) => void;
  updateSmartBoard: (chapterId: AcademyChapterId, segmentIdx: number, lang: VoiceLanguage) => void;
  getFloorHeight: (x: number, z: number, currentY: number) => number;
}

// Academy Campus Center: (42, 126) replacing East Park block
// Building Footprint: x in [19, 65] (w=46), z in [108, 148] (d=40)
const AX = 42;
const AZ = 126;
const MIN_X = 19;
const MAX_X = 65;
const MIN_Z = 108;
const MAX_Z = 148;
const GROUND_Y = 0.3;
const UPPER_Y = 6.5;

function createAcademySignTexture(
  title: string,
  subtitle: string,
  accentHex = '#38bdf8'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1024, 256);
    grad.addColorStop(0, '#061024');
    grad.addColorStop(0.5, '#0c1c3a');
    grad.addColorStop(1, '#061024');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 1008, 240);

    // Pure geometric architectural bars (no logos)
    ctx.fillStyle = accentHex;
    ctx.fillRect(42, 44, 16, 168);
    ctx.fillRect(966, 44, 16, 168);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 76px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 512, 106);

    ctx.fillStyle = accentHex;
    ctx.font = '600 32px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(subtitle, 512, 182);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMurielPatternedTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Charcoal-black base matching her dark floral/lace top in the reference photo
    ctx.fillStyle = '#14161c';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(218, 206, 194, 0.58)';
    ctx.fillStyle = 'rgba(180, 168, 156, 0.24)';
    ctx.lineWidth = 2;

    for (let gy = 0; gy < 256; gy += 48) {
      for (let gx = 0; gx < 256; gx += 48) {
        const cx = gx + ((gy / 48) % 2 === 0 ? 12 : 36);
        const cy = gy + 24;
        for (let p = 0; p < 6; p++) {
          const ang = (p / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(
            cx + Math.cos(ang) * 10,
            cy + Math.sin(ang) * 10,
            7,
            3.5,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1.8);
  return tex;
}

function drawSmartBoardCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  chapterId: AcademyChapterId,
  segmentIdx: number,
  lang: VoiceLanguage
) {
  const chapter = ACADEMY_CHAPTERS.find((c) => c.id === chapterId) ?? ACADEMY_CHAPTERS[0];
  const seg = chapter.segments[Math.min(segmentIdx, chapter.segments.length - 1)] ?? chapter.segments[0];

  // Clean dark slate smart-board surface (ZERO LOGOS)
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#071124');
  grad.addColorStop(1, '#0b1933');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 2;
  for (let gx = 64; gx < w; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 64; gy < h; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  // Border & header accent
  ctx.strokeStyle = chapter.accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = chapter.accentColor;
  ctx.fillRect(36, 36, 12, 72);

  // Exact Chapter Heading
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 60px "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(chapter.heading, 66, 68);

  // Chapter & Step Counter
  ctx.fillStyle = chapter.accentColor;
  ctx.font = '700 24px "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'right';
  const stepNum = Math.min(segmentIdx + 1, chapter.segments.length);
  ctx.fillText(
    `CH 0${chapter.chapterNumber}/06  ·  LESSON ${stepNum}/${chapter.segments.length}`,
    w - 44,
    62
  );

  // Segment Title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
  ctx.fillText(tBi(seg.title, lang), 44, 150);

  // Key Point wrapped nicely
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 27px system-ui, sans-serif';
  const words = tBi(seg.keyPoint, lang).split(' ');
  let line = '';
  let y = 212;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 390) {
      ctx.fillText(line, 44, y);
      line = word;
      y += 38;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 44, y);

  // Step progress pips under key point
  const pipY = h - 98;
  for (let i = 0; i < chapter.segments.length; i++) {
    const px = 44 + i * 54;
    ctx.fillStyle = i <= segmentIdx ? chapter.accentColor : 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(px, pipY, 44, 10);
  }

  // Chapter-Specific Conceptual Schematic Diagram (Right Side - pure geometry, ZERO LOGOS)
  const cx = w - 188;
  const cy = 286;
  ctx.strokeStyle = chapter.accentColor;
  ctx.fillStyle = '#0f172a';
  ctx.lineWidth = 4;

  if (chapterId === 'rlnc') {
    const labels = ['A', 'B', 'C'];
    labels.forEach((lbl, i) => {
      const bx = cx - 95;
      const by = cy - 75 + i * 62;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, by, 44, 44);
      ctx.strokeRect(bx, by, 44, 44);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, bx + 22, by + 24);

      ctx.beginPath();
      ctx.moveTo(bx + 44, by + 22);
      ctx.lineTo(cx + 22, cy - 10);
      ctx.stroke();
    });
    ctx.fillStyle = chapter.accentColor;
    ctx.beginPath();
    ctx.arc(cx + 36, cy - 10, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#071124';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('MIX', cx + 36, cy - 9);
    ctx.textAlign = 'left';
  } else if (chapterId === 'mump2p') {
    const pts: [number, number][] = [
      [cx, cy - 82],
      [cx + 82, cy - 20],
      [cx + 52, cy + 72],
      [cx - 52, cy + 72],
      [cx - 82, cy - 20],
    ];
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[j][0], pts[j][1]);
        ctx.stroke();
      }
    }
    pts.forEach(([px, py]) => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (chapterId === 'deram') {
    const heights = segmentIdx >= 2 ? [96, 94, 98, 95] : [132, 62, 40, 34];
    heights.forEach((bh, i) => {
      const bx = cx - 96 + i * 52;
      const by = cy + 84 - bh;
      ctx.fillStyle = i === 0 && segmentIdx < 2 ? '#f59e0b' : chapter.accentColor;
      ctx.fillRect(bx, by, 34, bh);
      ctx.strokeRect(bx, by, 34, bh);
    });
  } else if (chapterId === 'derom') {
    ctx.strokeRect(cx - 72, cy - 68, 144, 136);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.fillRect(cx - 72, cy - 68, 144, 136);
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('READ', cx, cy + 2);
    ctx.textAlign = 'left';
  } else {
    const count = chapterId === 'memory_layer' ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(a) * 84;
      const ny = cy + Math.sin(a) * 84;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(nx, ny, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = chapter.accentColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Footer conceptual guide
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    lang === 'hi'
      ? 'प्रो. म्यूरियल मेडार्ड का लाइव 3D क्लासरूम — बाईं ओर 3D डेमो स्टेज देखें'
      : 'Prof. Muriel Médard Live 3D Classroom · Watch the 3D demo stage on the left',
    44,
    h - 44
  );
}

export function buildOptimumAcademy(
  cityGroup: THREE.Group,
  colliders: BoxCollider[],
  cameraOccluders: THREE.Object3D[],
  textures: TextureLibrary,
  animatedBillboards?: AnimatedBillboard[]
): AcademyBuildResult {
  const group = new THREE.Group();
  cityGroup.add(group);

  // 1. Campus Courtyard Plaza & Ground Floor Slab
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.25,
  });
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(52, 0.22, 52), plazaMat);
  plaza.position.set(AX, 0.16, AZ);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Subtle decorative front walkway strip leading from N sidewalk (z=100) to entrance (z=108)
  const entryWalkMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.35,
  });
  const entryWalk = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.06, 9.0), entryWalkMat);
  entryWalk.position.set(AX, 0.28, 103.8);
  entryWalk.receiveShadow = true;
  group.add(entryWalk);

  // Interior polished tile floor (y = 0.30)
  const interiorFloorMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.36,
    metalness: 0.15,
  });
  const groundFloor = new THREE.Mesh(new THREE.BoxGeometry(46.2, 0.36, 40.2), interiorFloorMat);
  groundFloor.position.set(AX, 0.12, 128);
  groundFloor.receiveShadow = true;
  group.add(groundFloor);

  // Classroom warm wood floor inset (x: 19.4..38.6, z: 124.2..147.4)
  const woodFloorMat = new THREE.MeshStandardMaterial({
    color: 0x7c5338,
    roughness: 0.58,
    metalness: 0.08,
  });
  const classroomFloor = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.04, 23.0), woodFloorMat);
  classroomFloor.position.set(29.1, 0.295, 135.8);
  classroomFloor.receiveShadow = true;
  group.add(classroomFloor);

  // Lab dark slate floor inset (x: 45.4..64.6, z: 124.2..147.4)
  const labFloorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.3,
  });
  const labFloor = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.04, 23.0), labFloorMat);
  labFloor.position.set(54.9, 0.295, 135.8);
  labFloor.receiveShadow = true;
  group.add(labFloor);

  // Architectural Materials
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.52,
    metalness: 0.12,
  });
  const exteriorCladMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.38,
    metalness: 0.65,
  });
  const accentCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.8,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });

  // Helper to add a solid architectural wall segment with collider
  const addWall = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = wallMat,
    collide = true,
    occlude = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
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

  // 2. Exterior Perimeter Shell (Height 11.4m, 2nd floor at 6.5m)
  // North Entrance Facade (z = 108.2) with 6m wide Entrance Portal (x: 39..45)
  addWall(29.0, 5.7, 108.2, 20.0, 11.4, 0.55, exteriorCladMat); // Left of entrance (19..39)
  addWall(55.0, 5.7, 108.2, 20.0, 11.4, 0.55, exteriorCladMat); // Right of entrance (45..65)
  addWall(42.0, 8.0, 108.2, 6.4, 6.8, 0.55, exteriorCladMat, false, false); // Weather-sealed transom down to door header (y=4.6..11.4)

  // Solid steel entrance portal jambs, lintel & threshold seal around sliding doors
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.3, 0.68), steelMat);
  doorHeader.position.set(42.0, 4.66, 108.2);
  group.add(doorHeader);
  const doorThreshold = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 0.66), steelMat);
  doorThreshold.position.set(42.0, 0.26, 108.2);
  group.add(doorThreshold);
  [38.95, 45.05].forEach((jx) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.8, 0.68), steelMat);
    jamb.position.set(jx, 2.4, 108.2);
    group.add(jamb);
  });

  // Large glass windows inset on North facade with sealed perimeter mullions
  const frontGlassL = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.2, 0.24), glassMat);
  frontGlassL.position.set(29.0, 3.1, 108.16);
  const frontGlassR = new THREE.Mesh(new THREE.BoxGeometry(15.2, 4.2, 0.24), glassMat);
  frontGlassR.position.set(55.0, 3.1, 108.16);
  group.add(frontGlassL, frontGlassR);
  [29.0, 55.0].forEach((wx) => {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.16, 0.72), steelMat);
    sill.position.set(wx, 0.96, 108.15);
    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.16, 0.72), steelMat);
    topFrame.position.set(wx, 5.24, 108.15);
    group.add(sill, topFrame);
  });

  // Exterior Entrance Canopy & "OPTIMUM ACADEMY" Facade Sign (NO LOGOS)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.35, 3.6), steelMat);
  canopy.position.set(42, 4.9, 106.2);
  canopy.castShadow = true;
  group.add(canopy);
  const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.14, 3.7), accentCyanMat);
  canopyTrim.position.set(42, 4.72, 106.2);
  group.add(canopyTrim);

  const mainSignTex = createAcademySignTexture(
    'OPTIMUM ACADEMY',
    'DECENTRALIZED NETWORK MEMORY CAMPUS',
    '#38bdf8'
  );
  const signBoardFrame = new THREE.Mesh(new THREE.BoxGeometry(15.2, 3.2, 0.45), exteriorCladMat);
  signBoardFrame.position.set(42, 8.2, 107.75);
  group.add(signBoardFrame);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(14.6, 2.85),
    new THREE.MeshBasicMaterial({ map: mainSignTex })
  );
  signFace.position.set(42, 8.2, 107.48);
  signFace.rotation.y = Math.PI; // Faces -Z (North toward street)
  group.add(signFace);

  // Rooftop South/North Dual Banner Sign visible from city avenues
  const roofSignFrame = new THREE.Mesh(new THREE.BoxGeometry(16.4, 3.4, 0.6), exteriorCladMat);
  roofSignFrame.position.set(42, 13.4, 111.0);
  group.add(roofSignFrame);
  const roofSignF = new THREE.Mesh(
    new THREE.PlaneGeometry(15.8, 3.0),
    new THREE.MeshBasicMaterial({ map: mainSignTex })
  );
  roofSignF.position.set(42, 13.4, 110.66);
  roofSignF.rotation.y = Math.PI;
  const roofSignB = new THREE.Mesh(
    new THREE.PlaneGeometry(15.8, 3.0),
    new THREE.MeshBasicMaterial({ map: mainSignTex })
  );
  roofSignB.position.set(42, 13.4, 111.34);
  group.add(roofSignF, roofSignB);

  // South Back Wall (z = 147.8)
  addWall(42.0, 5.7, 147.8, 46.0, 11.4, 0.55, wallMat);
  // West Wall (x = 19.2)
  addWall(19.2, 5.7, 128.0, 0.55, 11.4, 40.0, exteriorCladMat);
  // East Wall (x = 64.8)
  addWall(64.8, 5.7, 128.0, 0.55, 11.4, 40.0, exteriorCladMat);

  // Exterior glowing cyan architectural vertical ribs
  [20.5, 38.0, 46.0, 63.5].forEach((rx) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 11.2, 0.24), accentCyanMat);
    rib.position.set(rx, 5.7, 107.85);
    group.add(rib);
  });

  // Consistent Professionally Framed Wall Banners / Posters Helper (exact reference images preserved)
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.34,
    metalness: 0.68,
  });
  const innerMatBorder = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.78,
  });
  const frameTrimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.28,
  });

  const mountFramedAcademyBanner = (
    textureKey: string,
    x: number,
    y: number,
    z: number,
    ry: number,
    maxW: number,
    maxH: number,
    depth = 0.14
  ) => {
    const tex = textures.billboardTextures.get(textureKey);
    if (!tex) return;

    const aspect = textures.billboardAspects.get(textureKey) ?? 1;
    let bw = maxW;
    let bh = bw / aspect;
    if (bh > maxH) {
      bh = maxH;
      bw = bh * aspect;
    }

    const border = Math.max(0.11, Math.min(0.28, Math.min(bw, bh) * 0.045));
    const innerPad = border * 0.38;
    const displayGroup = new THREE.Group();
    displayGroup.position.set(x, y, z);
    displayGroup.rotation.y = ry;

    // Outer architectural matte obsidian cabinet flush to wall at local z = 0
    const outerBox = new THREE.Mesh(
      new THREE.BoxGeometry(bw + border * 2, bh + border * 2, depth),
      frameMat
    );
    outerBox.position.z = depth * 0.5;
    outerBox.castShadow = true;
    outerBox.receiveShadow = true;
    displayGroup.add(outerBox);

    // Brushed steel recessed bezel frame
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(bw + innerPad * 2, bh + innerPad * 2, 0.024),
      innerMatBorder
    );
    bezel.position.z = depth + 0.008;
    displayGroup.add(bezel);

    // Subtle top & bottom cyan architectural accent strips matching Academy style
    const stripH = Math.max(0.035, Math.min(0.085, bh * 0.015));
    const topStrip = new THREE.Mesh(
      new THREE.BoxGeometry(bw + border * 1.4, stripH, 0.025),
      frameTrimMat
    );
    topStrip.position.set(0, bh * 0.5 + border * 0.72, depth + 0.01);
    const botStrip = new THREE.Mesh(
      new THREE.BoxGeometry(bw + border * 1.4, stripH, 0.025),
      frameTrimMat
    );
    botStrip.position.set(0, -bh * 0.5 - border * 0.72, depth + 0.01);
    displayGroup.add(topStrip, botStrip);

    // Exact uncropped reference image face
    const artMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.34,
      roughness: 0.45,
      metalness: 0.04,
    });
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), artMat);
    artPlane.position.z = depth + 0.023;
    displayGroup.add(artPlane);

    group.add(displayGroup);
  };

  // Exterior Empty Academy Walls (Flush Architectural Branded Banners)
  // North Entrance Upper Facade Wings: Official Optimum Infinity Logo
  mountFramedAcademyBanner('academy_logo', 27.5, 8.4, 107.92, Math.PI, 4.2, 4.4, 0.14);
  mountFramedAcademyBanner('academy_logo', 56.5, 8.4, 107.92, Math.PI, 4.2, 4.4, 0.14);

  // West Exterior Blank Wall: First Professional Woman (Prof. Muriel Médard) & Second Professional Man
  mountFramedAcademyBanner('academy_muriel', 18.92, 6.0, 120.0, -Math.PI / 2, 5.6, 7.2, 0.18);
  mountFramedAcademyBanner('academy_navy_man', 18.92, 6.0, 136.0, -Math.PI / 2, 6.2, 6.8, 0.18);

  // East Exterior Blank Wall: Kent Lin & Anime-Style Character Poster
  mountFramedAcademyBanner('academy_kent', 65.08, 6.0, 120.0, Math.PI / 2, 5.6, 7.2, 0.18);
  mountFramedAcademyBanner('academy_anime', 65.08, 6.0, 136.0, Math.PI / 2, 5.8, 7.0, 0.18);

  // South Exterior Blank Wall: Optimum Infinity Logo, Flash, and Prof. Muriel Médard
  mountFramedAcademyBanner('academy_logo', 29.0, 6.0, 148.08, 0, 5.8, 7.2, 0.18);
  mountFramedAcademyBanner('academy_flash', 42.0, 6.0, 148.08, 0, 5.8, 7.2, 0.18);
  mountFramedAcademyBanner('academy_muriel', 55.0, 6.0, 148.08, 0, 5.6, 7.2, 0.18);

  // Illuminated LED Faculty Banners with Building-Mounted Steel Supports & Overhead Light Hoods
  const mountAcademyLedBillboard = (
    textureKey: string,
    x: number,
    y: number,
    z: number,
    ry: number,
    maxW: number,
    maxH: number,
    accentA = 0x38bdf8,
    accentB = 0xa855f7,
    phase = 0
  ) => {
    const tex = textures.billboardTextures.get(textureKey);
    if (!tex) return;

    const aspect = textures.billboardAspects.get(textureKey) ?? 1;
    let bw = maxW;
    let bh = bw / aspect;
    if (bh > maxH) {
      bh = maxH;
      bw = bh * aspect;
    }

    const border = 0.28;
    const depth = 0.24;
    const displayGroup = new THREE.Group();
    displayGroup.position.set(x, y, z);
    displayGroup.rotation.y = ry;

    // Steel structural wall-mounting cleats anchored directly into Academy facade
    [-bw * 0.36, bw * 0.36].forEach((bx) => {
      [-bh * 0.34, bh * 0.34].forEach((by) => {
        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.28, 0.48),
          steelMat
        );
        bracket.position.set(bx, by, -0.14);
        displayGroup.add(bracket);
      });
    });

    // Heavy architectural obsidian LED cabinet
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(bw + border * 2, bh + border * 2, depth),
      frameMat
    );
    cabinet.position.z = depth * 0.5;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    displayGroup.add(cabinet);

    // Brushed steel recessed bezel
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.2, bh + 0.2, 0.03),
      innerMatBorder
    );
    bezel.position.z = depth + 0.01;
    displayGroup.add(bezel);

    // Overhead cantilevered LED wash light hood & emissive light bar
    const lightHood = new THREE.Mesh(
      new THREE.BoxGeometry(bw + border * 2.1, 0.12, 0.52),
      steelMat
    );
    lightHood.position.set(0, bh * 0.5 + border + 0.08, depth + 0.18);
    lightHood.rotation.x = 0.12;
    displayGroup.add(lightHood);

    const washBarMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: accentA,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const washBar = new THREE.Mesh(
      new THREE.BoxGeometry(bw + 0.1, 0.05, 0.14),
      washBarMat
    );
    washBar.position.set(0, bh * 0.5 + border + 0.02, depth + 0.28);
    displayGroup.add(washBar);

    // Full 4-sided LED perimeter accent strips
    const ledMatA = new THREE.MeshStandardMaterial({
      color: accentA,
      emissive: accentA,
      emissiveIntensity: 1.1,
      roughness: 0.24,
    });
    const ledMatB = new THREE.MeshStandardMaterial({
      color: accentB,
      emissive: accentB,
      emissiveIntensity: 1.1,
      roughness: 0.24,
    });
    const topLed = new THREE.Mesh(new THREE.BoxGeometry(bw + border * 1.6, 0.09, 0.06), ledMatA);
    topLed.position.set(0, bh * 0.5 + 0.17, depth + 0.03);
    const botLed = new THREE.Mesh(new THREE.BoxGeometry(bw + border * 1.6, 0.09, 0.06), ledMatB);
    botLed.position.set(0, -bh * 0.5 - 0.17, depth + 0.03);
    const leftLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, bh + 0.42, 0.06), ledMatA);
    leftLed.position.set(-bw * 0.5 - 0.17, 0, depth + 0.03);
    const rightLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, bh + 0.42, 0.06), ledMatB);
    rightLed.position.set(bw * 0.5 + 0.17, 0, depth + 0.03);
    displayGroup.add(topLed, botLed, leftLed, rightLed);

    // Crisp uncropped LED portrait face
    const screenMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.44,
      roughness: 0.36,
      metalness: 0.04,
    });
    const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), screenMat);
    screenPlane.position.z = depth + 0.032;
    displayGroup.add(screenPlane);

    group.add(displayGroup);
    animatedBillboards?.push({
      screenMats: [screenMat],
      accentMats: [ledMatA, ledMatB, washBarMat],
      phase,
      speed: 0.45,
      baseEmissive: 0.44,
    });
  };

  // Prof. Sriram Viswanath: Large LED banner centered cleanly on Academy West Exterior Wall
  mountAcademyLedBillboard('academy_sriram', 18.92, 6.05, 127.75, -Math.PI / 2, 5.9, 7.2, 0x38bdf8, 0x22d3ee, 0.4);
  // Dr. Kishori Konwar: Separate large LED banner centered cleanly on Academy East Exterior Wall
  mountAcademyLedBillboard('academy_kishori', 65.08, 6.05, 127.95, Math.PI / 2, 5.6, 7.5, 0xa855f7, 0x38bdf8, 1.3);

  // Interior Empty Academy Walls (Reception, Waiting Lounge, Classroom Side, Computer Lab & Mezzanine)
  mountFramedAcademyBanner('academy_logo', 19.48, 3.15, 116.5, Math.PI / 2, 2.6, 3.2, 0.08);
  mountFramedAcademyBanner('academy_muriel', 23.8, 3.05, 123.82, Math.PI, 2.4, 3.2, 0.08);
  mountFramedAcademyBanner('academy_navy_man', 54.0, 3.05, 123.82, Math.PI, 3.0, 3.2, 0.08);
  mountFramedAcademyBanner('academy_anime', 64.52, 3.05, 116.5, -Math.PI / 2, 2.7, 3.2, 0.08);
  mountFramedAcademyBanner('academy_logo', 19.48, 3.15, 134.8, Math.PI / 2, 2.5, 3.1, 0.08);
  mountFramedAcademyBanner('academy_kent', 38.62, 3.1, 139.6, -Math.PI / 2, 2.4, 3.1, 0.08);
  mountFramedAcademyBanner('academy_kent', 55.0, 3.05, 124.18, 0, 2.5, 3.1, 0.08);
  mountFramedAcademyBanner('academy_flash', 64.52, 3.05, 135.0, -Math.PI / 2, 2.5, 3.1, 0.08);
  mountFramedAcademyBanner('academy_logo', 42.0, 8.75, 108.48, 0, 2.6, 3.2, 0.08);

  // 3. Working Sliding Entrance & Classroom/Lab Doors
  const doorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  const makeSlidingDoorPair = (
    cx: number,
    cz: number,
    axis: 'x' | 'z',
    panelWidth: number,
    height: number
  ) => {
    const left = new THREE.Mesh(
      new THREE.BoxGeometry(
        axis === 'x' ? panelWidth : 0.12,
        height,
        axis === 'z' ? panelWidth : 0.12
      ),
      doorGlassMat
    );
    const right = left.clone();
    const frameL = new THREE.Mesh(
      new THREE.BoxGeometry(
        axis === 'x' ? panelWidth : 0.16,
        0.14,
        axis === 'z' ? panelWidth : 0.16
      ),
      accentCyanMat
    );
    frameL.position.y = height * 0.5 - 0.12;
    left.add(frameL);
    right.add(frameL.clone());

    if (axis === 'x') {
      left.position.set(cx - panelWidth * 0.5, GROUND_Y + height * 0.5, cz);
      right.position.set(cx + panelWidth * 0.5, GROUND_Y + height * 0.5, cz);
    } else {
      left.position.set(cx, GROUND_Y + height * 0.5, cz - panelWidth * 0.5);
      right.position.set(cx, GROUND_Y + height * 0.5, cz + panelWidth * 0.5);
    }
    group.add(left, right);
    return { left, right, cx, cz, axis, panelWidth, openAmt: 0 };
  };

  const mainDoors = makeSlidingDoorPair(42.0, 108.2, 'x', 2.9, 4.3);
  const classroomDoor = makeSlidingDoorPair(38.8, 129.8, 'z', 1.85, 3.8);
  const labDoor = makeSlidingDoorPair(45.2, 129.8, 'z', 1.85, 3.8);

  // 4. Interior Partitions (with wide doorways — NOT added as roof/ceiling occluders)
  // Front/Back Room Divider at z = 124.0 (leaves corridor x: 38.8..45.2 wide open!)
  addWall(29.1, 3.1, 124.0, 19.4, 5.8, 0.35, wallMat, true, false); // West side behind reception
  addWall(54.9, 3.1, 124.0, 19.4, 5.8, 0.35, wallMat, true, false); // East side lounge/lab divider

  // Classroom Corridor Wall at x = 38.8 (leaves doorway z: 127.8..131.8 open!)
  addWall(38.8, 3.1, 125.9, 0.35, 5.8, 3.8, wallMat, true, false); // z: 124.0..127.8
  addWall(38.8, 3.1, 139.6, 0.35, 5.8, 15.6, wallMat, true, false); // z: 131.8..147.4

  // East Lab Corridor Wall at x = 45.2 (leaves doorway z: 127.8..131.8 open!)
  addWall(45.2, 3.1, 125.9, 0.35, 5.8, 3.8, wallMat, true, false);
  addWall(45.2, 3.1, 139.6, 0.35, 5.8, 15.6, wallMat, true, false);

  // Roof & 2nd Floor Mezzanine Deck + Staircase (NOT added to cameraOccluders so indoor camera glides cleanly!)
  // Sealed Roof Deck, Skylight Atrium & Perimeter Parapet Coping (y = 11.32..11.84, zero wall/roof gaps)
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.4 });
  const roofWest = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.52, 40.4), roofMat);
  roofWest.position.set(26.5, 11.58, 128);
  const roofEast = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.52, 40.4), roofMat);
  roofEast.position.set(57.5, 11.58, 128);
  const roofSky = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.32, 40.4), glassMat);
  roofSky.position.set(42, 11.56, 128);
  group.add(roofWest, roofEast, roofSky);

  // Structural skylight mullions & perimeter roof coping sealing all wall/roof joints
  [112, 120, 128, 136, 144].forEach((rz) => {
    const skyRib = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.36, 0.44), steelMat);
    skyRib.position.set(42, 11.58, rz);
    group.add(skyRib);
  });
  [
    [42, 11.74, 108.0, 46.8, 0.36, 0.72],
    [42, 11.74, 148.0, 46.8, 0.36, 0.72],
    [19.0, 11.74, 128.0, 0.72, 0.36, 40.4],
    [65.0, 11.74, 128.0, 0.72, 0.36, 40.4],
  ].forEach(([cx, cy, cz, cw, ch, cd]) => {
    const coping = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), steelMat);
    coping.position.set(cx, cy, cz);
    group.add(coping);
  });

  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'academy_interior';
  group.add(interiorGroup);

  // Warm interior ceiling light strips along corridor & classroom
  const lightStripMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  [
    [29, 6.05, 135],
    [29, 6.05, 142],
    [55, 6.05, 135],
    [42, 6.05, 116],
    [42, 6.05, 126],
  ].forEach(([lx, ly, lz]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.45), lightStripMat);
    bar.position.set(lx, ly, lz);
    interiorGroup.add(bar);
  });

  // 2nd Floor Mezzanine Deck (Front gallery overlooking foyer: x: 20..64, z: 108.8..117.5 at y=6.5)
  const mezzMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
  const frontMezz = new THREE.Mesh(new THREE.BoxGeometry(44.6, 0.38, 8.8), mezzMat);
  frontMezz.position.set(42, 6.31, 113.2);
  frontMezz.receiveShadow = true;
  interiorGroup.add(frontMezz);

  // Upper skybridge connecting Rear Staircase Landing (z=144.6..147.4) to Front Mezzanine (z=117.5)
  const skybridge = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.38, 29.8), mezzMat);
  skybridge.position.set(42, 6.31, 132.4);
  skybridge.receiveShadow = true;
  interiorGroup.add(skybridge);

  // Glass safety railings on Mezzanine front edge & skybridge
  const railFront = new THREE.Mesh(new THREE.BoxGeometry(44.4, 1.05, 0.1), glassMat);
  railFront.position.set(42, 7.02, 117.5);
  interiorGroup.add(railFront);
  [-2.2, 2.2].forEach((ox) => {
    const railSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 29.0), glassMat);
    railSide.position.set(42 + ox, 7.02, 132.4);
    interiorGroup.add(railSide);
  });

  // Staircase (x: 40.2..43.8, z: 133.0 -> 144.6 climbing from y=0.30 to y=6.50)
  const stepCount = 16;
  const stairStepMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.3 });
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    const sy = THREE.MathUtils.lerp(GROUND_Y, UPPER_Y, t);
    const sz = THREE.MathUtils.lerp(133.2, 144.4, t);
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.36, 0.8), stairStepMat);
    step.position.set(42, sy - 0.15, sz);
    step.receiveShadow = true;
    step.castShadow = true;
    interiorGroup.add(step);
  }

  // 5. RECEPTION & WAITING AREA (Front Foyer z: 109..123.5)
  const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.55 });
  const receptionDesk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.12, 5.2), deskWoodMat);
  receptionDesk.position.set(34.5, GROUND_Y + 0.56, 115.2);
  receptionDesk.castShadow = true;
  interiorGroup.add(receptionDesk);
  colliders.push({ minX: 33.7, maxX: 35.3, minZ: 112.4, maxZ: 118.0, maxY: 2.0 });

  const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 5.25), accentCyanMat);
  deskTrim.position.set(34.5, GROUND_Y + 1.05, 115.2);
  interiorGroup.add(deskTrim);

  // Reception computer monitor & Directory Wall Sign (no logos)
  const recMonitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.45, 0.78),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7 })
  );
  recMonitor.position.set(34.6, GROUND_Y + 1.38, 115.2);
  interiorGroup.add(recMonitor);

  const dirTex = createAcademySignTexture(
    'OPTIMUM ACADEMY DIRECTORY',
    'WEST: MAIN CLASSROOM  ·  EAST: TECH LAB  ·  STAIRS: MEZZANINE',
    '#22d3ee'
  );
  const dirBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.45),
    new THREE.MeshBasicMaterial({ map: dirTex })
  );
  dirBoard.position.set(31.5, 2.8, 123.75);
  dirBoard.rotation.y = Math.PI; // Faces North (-Z) toward incoming visitors
  interiorGroup.add(dirBoard);

  // Waiting Lounge Sofas & Coffee Table (East Foyer x: 50..59, z: 113..120)
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.65 });
  [
    { x: 54.0, z: 113.5, ry: 0 },
    { x: 54.0, z: 119.5, ry: Math.PI },
  ].forEach((s) => {
    const sofa = new THREE.Group();
    sofa.position.set(s.x, GROUND_Y, s.z);
    sofa.rotation.y = s.ry;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 1.0), sofaMat);
    base.position.y = 0.23;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 0.24), sofaMat);
    back.position.set(0, 0.6, -0.38);
    sofa.add(base, back);
    interiorGroup.add(sofa);
    colliders.push({
      minX: s.x - 1.95,
      maxX: s.x + 1.95,
      minZ: s.z - 0.55,
      maxZ: s.z + 0.55,
      maxY: 1.3,
    });
  });
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.1), steelMat);
  coffeeTable.position.set(54.0, GROUND_Y + 0.21, 116.5);
  interiorGroup.add(coffeeTable);
  colliders.push({ minX: 52.7, maxX: 55.3, minZ: 115.9, maxZ: 117.1, maxY: 1.0 });

  // 6. MAIN REALISTIC 3D CLASSROOM (x: 19.6..38.5, z: 124.2..147.4)
  // Large Interactive Digital Smart Board on South Teaching Wall (z = 147.2, facing North -Z)
  const smartCanvas = document.createElement('canvas');
  smartCanvas.width = 1024;
  smartCanvas.height = 512;
  const smartCtx = smartCanvas.getContext('2d');
  if (smartCtx) {
    drawSmartBoardCanvas(smartCtx, 1024, 512, 'optimum', 0, 'en');
  }
  const smartTex = new THREE.CanvasTexture(smartCanvas);
  smartTex.colorSpace = THREE.SRGBColorSpace;

  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 3.55, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.6 })
  );
  boardFrame.position.set(32.8, 2.75, 147.35);
  interiorGroup.add(boardFrame);

  const boardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(6.85, 3.25),
    new THREE.MeshStandardMaterial({
      map: smartTex,
      emissiveMap: smartTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.42,
      roughness: 0.35,
    })
  );
  boardScreen.position.set(32.8, 2.75, 147.22);
  boardScreen.rotation.y = Math.PI; // Faces -Z toward student desks!
  interiorGroup.add(boardScreen);

  // Instructor Podium beside Smart Board
  const podium = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.72), deskWoodMat);
  podium.position.set(35.8, GROUND_Y + 0.58, 144.4);
  podium.castShadow = true;
  interiorGroup.add(podium);
  colliders.push({ minX: 35.1, maxX: 36.5, minZ: 144.0, maxZ: 144.85, maxY: 1.8 });

  // Instructor Character: Prof. Muriel Médard standing front-center at (31.6, GROUND_Y, 143.6)
  // Modeled cleanly from the reference photo: white tailored blazer, dark lace patterned top,
  // signature blue pendant necklace, long wavy chestnut-brown hair, and burgundy browline glasses.
  const INSTR_X = 31.6;
  const INSTR_Z = 143.6;
  const instrRoot = new THREE.Group();
  instrRoot.position.set(INSTR_X, GROUND_Y, INSTR_Z);
  instrRoot.rotation.y = Math.PI; // Default facing North (-Z) toward student desks

  const whiteBlazerMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f7,
    roughness: 0.54,
    metalness: 0.06,
  });
  const patternedTopTex = createMurielPatternedTopTexture();
  const patternedTopMat = new THREE.MeshStandardMaterial({
    map: patternedTopTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const trousersMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0cbb3, roughness: 0.52 });
  const murielHairMat = new THREE.MeshStandardMaterial({ color: 0x6b4329, roughness: 0.66, metalness: 0.08 });
  const murielHairHighlightMat = new THREE.MeshStandardMaterial({ color: 0x8b5a36, roughness: 0.58, metalness: 0.1 });
  const glassBurgundyMat = new THREE.MeshStandardMaterial({ color: 0x7f262a, roughness: 0.32, metalness: 0.28 });
  const glassGoldMat = new THREE.MeshStandardMaterial({ color: 0xc89a64, roughness: 0.25, metalness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.36, metalness: 0.22 });
  const pendantGemMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.18,
  });
  // Classmate hair material (kept distinct from Prof. Muriel's chestnut waves)
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.8 });

  // Grounded tailored dark trousers + formal shoes (flush at y = 0)
  [-0.095, 0.095].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.65, 4, 8), trousersMat);
    leg.position.set(lx, 0.45, 0);
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), shoeMat);
    shoe.position.set(lx, 0.04, 0.035);
    shoe.castShadow = true;
    instrRoot.add(leg, shoe);
  });

  // Hip/pelvis base connecting trousers into patterned top & blazer hem
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.2, 12), trousersMat);
  pelvis.scale.set(1.06, 1, 0.76);
  pelvis.position.y = 0.84;
  instrRoot.add(pelvis);

  // Upper body group (for subtle breathing & natural teaching sway)
  const instrUpperBody = new THREE.Group();
  instrRoot.add(instrUpperBody);

  // Inner torso: dark floral/lace patterned top
  const innerTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.175, 0.56, 14), patternedTopMat);
  innerTorso.position.set(0, 1.16, 0.01);
  innerTorso.scale.set(1.06, 1, 0.74);
  innerTorso.castShadow = true;
  instrUpperBody.add(innerTorso);

  // Sculpted upper chest / collarbone neckline in warm skin tone
  const necklineSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.16, 12), skinMat);
  necklineSkin.scale.set(1.12, 1, 0.72);
  necklineSkin.position.set(0, 1.46, 0.015);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.15, 10), skinMat);
  neck.position.set(0, 1.57, 0.01);
  instrUpperBody.add(necklineSkin, neck);

  // Signature Blue Teardrop Pendant Necklace resting above patterned top neckline
  const chainL = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.17, 6), glassGoldMat);
  chainL.position.set(-0.04, 1.46, 0.125);
  chainL.rotation.z = -0.45;
  const chainR = chainL.clone();
  chainR.position.x = 0.04;
  chainR.rotation.z = 0.45;
  const pendantSetting = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 12), glassGoldMat);
  pendantSetting.rotation.x = Math.PI * 0.5;
  pendantSetting.position.set(0, 1.385, 0.145);
  const pendantGem = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), pendantGemMat);
  pendantGem.scale.set(0.9, 1.22, 0.65);
  pendantGem.position.set(0, 1.383, 0.152);
  instrUpperBody.add(chainL, chainR, pendantSetting, pendantGem);

  // Open-front Crisp White Tailored Blazer (Left panel, Right panel, Back panel, Tailored Lapels)
  const blazerBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.66, 0.16), whiteBlazerMat);
  blazerBack.position.set(0, 1.17, -0.065);
  blazerBack.castShadow = true;

  [-1, 1].forEach((sx) => {
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.64, 0.19), whiteBlazerMat);
    frontPanel.position.set(sx * 0.135, 1.16, 0.048);
    frontPanel.rotation.y = sx * 0.12;
    frontPanel.castShadow = true;

    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.34, 0.032), whiteBlazerMat);
    lapel.position.set(sx * 0.088, 1.33, 0.15);
    lapel.rotation.z = -sx * 0.18;
    lapel.rotation.y = sx * 0.16;

    const collarFold = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.11, 0.065), whiteBlazerMat);
    collarFold.position.set(sx * 0.095, 1.5, 0.065);
    collarFold.rotation.z = -sx * 0.25;

    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), whiteBlazerMat);
    shoulderPad.scale.set(1.08, 0.72, 0.96);
    shoulderPad.position.set(sx * 0.22, 1.46, 0);

    instrUpperBody.add(frontPanel, lapel, collarFold, shoulderPad);
  });
  instrUpperBody.add(blazerBack);

  // Articulated Head + Warm Facial Features + Blinking Eyes + Burgundy Glasses + Smile/Speech Mouth + Wavy Hair
  const instrHeadGroup = new THREE.Group();
  instrHeadGroup.position.set(0, 1.74, 0.01);

  const instrHead = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 16), skinMat);
  instrHead.scale.set(0.91, 1.06, 0.96);
  instrHead.castShadow = true;

  // Chin / jawline softener for realistic feminine face silhouette
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), skinMat);
  chin.scale.set(0.95, 0.85, 0.88);
  chin.position.set(0, -0.115, 0.068);

  // Subtle ears tucked under front hair strands
  [-0.165, 0.165].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), skinMat);
    ear.scale.set(0.5, 1.1, 0.75);
    ear.position.set(ex, 0.0, 0.01);
    instrHeadGroup.add(ear);
  });

  // Eyes (Iris + Pupil + Catchlight) + Animated Upper Eyelids for Natural Blinking
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x5c3c28 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const browMat = new THREE.MeshBasicMaterial({ color: 0x5c3822 });
  const eyeLids: THREE.Mesh[] = [];

  [-0.064, 0.064].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), eyeWhiteMat);
    eye.scale.set(1.15, 0.85, 0.75);
    eye.position.set(ex, 0.028, 0.162);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), irisMat);
    iris.position.set(ex, 0.028, 0.173);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), pupilMat);
    pupil.position.set(ex, 0.028, 0.18);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044, 0.018), skinMat);
    lid.position.set(ex, 0.044, 0.177);
    lid.scale.y = 0.08;
    eyeLids.push(lid);

    instrHeadGroup.add(eye, iris, pupil, lid);
  });

  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.013, 0.018), browMat);
  leftBrow.position.set(-0.064, 0.072, 0.172);
  leftBrow.rotation.z = 0.08;
  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.013, 0.018), browMat);
  rightBrow.position.set(0.064, 0.072, 0.172);
  rightBrow.rotation.z = -0.08;

  // Burgundy Browline & Copper-Gold Glasses (faithful to uploaded reference photo)
  const glassBridge = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.014), glassGoldMat);
  glassBridge.position.set(0, 0.044, 0.19);
  [-0.064, 0.064].forEach((gx) => {
    const browRim = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.016, 0.016), glassBurgundyMat);
    browRim.position.set(gx, 0.056, 0.19);
    browRim.rotation.z = gx < 0 ? 0.06 : -0.06;

    const lowerRim = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0055, 6, 16), glassGoldMat);
    lowerRim.scale.set(1.12, 0.78, 1);
    lowerRim.position.set(gx, 0.028, 0.188);

    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.076, 0.052),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.16, depthWrite: false })
    );
    lens.position.set(gx, 0.028, 0.187);

    const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.011, 0.16), glassBurgundyMat);
    templeArm.position.set(gx * 1.72, 0.045, 0.11);

    instrHeadGroup.add(browRim, lowerRim, lens, templeArm);
  });

  // Slender sculpted nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 8), skinMat);
  nose.rotation.x = Math.PI * 0.44;
  nose.position.set(0, -0.008, 0.184);

  // Warm Upper Lip, Mouth Cavity + Teeth Hint, and Articulated Lower Jaw/Lip Bar
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xb8645a, roughness: 0.5 });
  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.016, 0.022), lipMat);
  upperLip.position.set(0, -0.062, 0.172);

  const mouthCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.076, 0.026, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x450a0a })
  );
  mouthCavity.position.set(0, -0.078, 0.168);

  const teethBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.066, 0.011, 0.014),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  teethBar.position.set(0, -0.068, 0.172);

  const mouthBar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.02, 0.028), lipMat);
  mouthBar.position.set(0, -0.09, 0.173);

  // Long Flowing Wavy Chestnut-Brown Hair (Middle-parted crown + back curtain + layered front shoulder waves)
  const hairCrownL = new THREE.Mesh(
    new THREE.SphereGeometry(0.194, 14, 12, 0, Math.PI, 0, Math.PI * 0.62),
    murielHairMat
  );
  hairCrownL.rotation.y = Math.PI * 0.5;
  hairCrownL.position.set(-0.018, 0.035, -0.008);

  const hairCrownR = new THREE.Mesh(
    new THREE.SphereGeometry(0.194, 14, 12, 0, Math.PI, 0, Math.PI * 0.62),
    murielHairMat
  );
  hairCrownR.rotation.y = -Math.PI * 0.5;
  hairCrownR.position.set(0.018, 0.035, -0.008);

  // Back cascading wavy hair sheet attached to head so it rotates naturally
  const hairBackSheet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.24, 0.52, 14, 1, false, Math.PI * 0.65, Math.PI * 0.7),
    murielHairMat
  );
  hairBackSheet.position.set(0, -0.17, -0.03);
  hairBackSheet.castShadow = true;

  // Sculpted wavy front locks draping forward over left & right shoulders onto her white blazer
  const frontHairGroup = new THREE.Group();
  const buildHairWaveLock = (
    pts: [number, number, number][],
    rad: number,
    mat: THREE.Material
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, rad, 6, false), mat);
    mesh.castShadow = true;
    return mesh;
  };

  [-1, 1].forEach((sx) => {
    // Outer main wavy lock sweeping past cheek over blazer shoulder
    frontHairGroup.add(
      buildHairWaveLock(
        [
          [sx * 0.08, 0.16, 0.04],
          [sx * 0.175, 0.06, 0.07],
          [sx * 0.195, -0.1, 0.095],
          [sx * 0.16, -0.25, 0.13],
          [sx * 0.185, -0.4, 0.115],
          [sx * 0.155, -0.53, 0.135],
        ],
        0.042,
        murielHairMat
      )
    );
    // Warm caramel highlight wave layered beside outer lock
    frontHairGroup.add(
      buildHairWaveLock(
        [
          [sx * 0.05, 0.17, 0.06],
          [sx * 0.155, 0.08, 0.095],
          [sx * 0.17, -0.07, 0.115],
          [sx * 0.135, -0.22, 0.145],
          [sx * 0.155, -0.36, 0.135],
          [sx * 0.13, -0.48, 0.148],
        ],
        0.024,
        murielHairHighlightMat
      )
    );
    // Back-side lower cascading lock behind shoulder
    frontHairGroup.add(
      buildHairWaveLock(
        [
          [sx * 0.11, 0.12, -0.08],
          [sx * 0.19, -0.04, -0.09],
          [sx * 0.21, -0.22, -0.07],
          [sx * 0.18, -0.42, -0.08],
        ],
        0.045,
        murielHairMat
      )
    );
  });

  instrHeadGroup.add(
    instrHead,
    chin,
    leftBrow,
    rightBrow,
    glassBridge,
    nose,
    upperLip,
    mouthCavity,
    teethBar,
    mouthBar,
    hairCrownL,
    hairCrownR,
    hairBackSheet,
    frontHairGroup
  );
  instrUpperBody.add(instrHeadGroup);

  // 2-Segment Articulated Arms in Crisp White Blazer Sleeves (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const makeArticulatedArm = (sx: number, withPointer: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.27, 1.46, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.23, 4, 8), whiteBlazerMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.21, 4, 8), whiteBlazerMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.05, 8), whiteBlazerMat);
    cuff.position.y = -0.23;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), skinMat);
    hand.scale.set(0.88, 1.08, 0.78);
    hand.position.y = -0.28;
    elbow.add(forearm, cuff, hand);

    if (withPointer) {
      const wandShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.58, 8), steelMat);
      wandShaft.rotation.x = Math.PI * 0.5;
      wandShaft.position.set(0, -0.28, 0.29);
      const wandTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), accentCyanMat);
      wandTip.position.set(0, -0.28, 0.58);
      elbow.add(wandShaft, wandTip);
    }

    instrUpperBody.add(shoulder);
    return { shoulder, elbow };
  };

  const instrLeftRig = makeArticulatedArm(-1, false);
  const instrRightRig = makeArticulatedArm(1, true);
  interiorGroup.add(instrRoot);

  colliders.push({ minX: INSTR_X - 0.5, maxX: INSTR_X + 0.5, minZ: INSTR_Z - 0.5, maxZ: INSTR_Z + 0.5, maxY: 2.1 });

  // 3D Practical Demonstration Stage inside Classroom front-left at (24.8, GROUND_Y, 141.8)
  const demo = new AcademyDemoController(new THREE.Vector3(24.8, GROUND_Y, 141.8));
  interiorGroup.add(demo.root);
  colliders.push({ minX: 22.0, maxX: 27.6, minZ: 139.0, maxZ: 144.6, maxY: 1.2 });

  // 6 Student Desks & Chairs (2 rows x 3 columns, facing +Z toward Teacher, Smart Board & 3D Demo)
  // 3 seats have animated Classmate NPCs (seat_1, seat_4, seat_6); 3 desks remain OPEN for the player (seat_2 first!)
  const openSeats: AcademySeatSpot[] = [];
  const allDeskSeats: { spot: AcademySeatSpot; occupied: boolean; shirtHex: number }[] = [];
  const seatGlowRings: THREE.Mesh[] = [];
  const classmates: { root: THREE.Group; head: THREE.Group; phase: number }[] = [];

  const deskMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.2 });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.3 });
  const seatRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });

  const deskRows = [136.0, 131.6];
  const deskCols = [23.6, 28.6, 33.6];
  const occupiedIndices = new Set([1, 4, 6]);
  const classmateShirts = [0x0284c7, 0x0d9488, 0x6366f1];
  let seatIdx = 1;

  deskRows.forEach((dz) => {
    deskCols.forEach((dx) => {
      const idx = seatIdx++;
      const occupied = occupiedIndices.has(idx);

      // Desk (facing +Z)
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.9), deskMat);
      deskTop.position.set(dx, GROUND_Y + 0.76, dz);
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      interiorGroup.add(deskTop);

      [-0.85, 0.85].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.65), steelMat);
        leg.position.set(dx + lx, GROUND_Y + 0.37, dz);
        interiorGroup.add(leg);
      });

      // Slim student desk tablet screen
      const tablet = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.34, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.35 })
      );
      tablet.position.set(dx, GROUND_Y + 0.96, dz + 0.16);
      tablet.rotation.x = -0.35;
      interiorGroup.add(tablet);

      colliders.push({
        minX: dx - 1.05,
        maxX: dx + 1.05,
        minZ: dz - 0.46,
        maxZ: dz + 0.46,
        maxY: 1.5,
      });

      // Chair positioned behind desk (z = dz - 0.85, facing +Z)
      const cz = dz - 0.85;
      const seatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.62), chairMat);
      seatMesh.position.set(dx, GROUND_Y + 0.46, cz);
      const backMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.56, 0.08), chairMat);
      backMesh.position.set(dx, GROUND_Y + 0.76, cz - 0.28);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 0.44, 8), steelMat);
      ped.position.set(dx, GROUND_Y + 0.22, cz);
      interiorGroup.add(seatMesh, backMesh, ped);

      const spot: AcademySeatSpot = {
        id: `seat_${idx}`,
        seatX: dx,
        seatY: GROUND_Y + 0.48,
        seatZ: cz,
        standX: dx,
        standZ: cz - 1.05,
        yaw: 0, // Facing +Z toward Prof. Muriel Médard, Smart Board & 3D Demo Stage
      };

      if (occupied) {
        // Seated Classmate Student facing +Z
        const shirtCol = classmateShirts[classmates.length % classmateShirts.length];
        const stuRoot = new THREE.Group();
        stuRoot.position.set(dx, GROUND_Y + 0.48, cz);
        const stuJacketMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.6 });
        const stuTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.44, 4, 8), stuJacketMat);
        stuTorso.position.set(0, 0.36, -0.02);
        stuTorso.castShadow = true;

        // Bent legs sitting under desk
        [-0.1, 0.1].forEach((lx) => {
          const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.34, 4, 6), trousersMat);
          thigh.rotation.x = Math.PI * 0.5;
          thigh.position.set(lx, 0.06, 0.2);
          const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.36, 4, 6), trousersMat);
          shin.position.set(lx, -0.22, 0.38);
          stuRoot.add(thigh, shin);
        });

        // Arms resting near desk
        [-0.24, 0.24].forEach((ax) => {
          const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.36, 4, 6), stuJacketMat);
          arm.rotation.x = -0.85;
          arm.position.set(ax, 0.36, 0.22);
          stuRoot.add(arm);
        });

        const stuHeadGroup = new THREE.Group();
        stuHeadGroup.position.set(0, 0.78, 0.02);
        const stuHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skinMat);
        const stuHair = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          hairMat
        );
        stuHair.position.y = 0.02;
        stuHeadGroup.add(stuHead, stuHair);
        stuRoot.add(stuTorso, stuHeadGroup);
        interiorGroup.add(stuRoot);
        classmates.push({ root: stuRoot, head: stuHeadGroup, phase: idx * 1.37 });
      } else {
        // Subtle cyan floor ring marking open student seats where player can sit down
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 28), seatRingMat);
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(dx, GROUND_Y + 0.02, cz);
        interiorGroup.add(ring);
        seatGlowRings.push(ring);
      }

      allDeskSeats.push({ spot, occupied, shirtHex: 0x38bdf8 });
    });
  });

  // Prioritize front-center seat_2 first among open seats
  allDeskSeats
    .filter((entry) => !entry.occupied)
    .sort((a, b) => (a.spot.id === 'seat_2' ? -1 : b.spot.id === 'seat_2' ? 1 : 0))
    .forEach((entry) => openSeats.push(entry.spot));
  const seats = openSeats;

  // 7. EAST COMPUTER & DEMONSTRATION LAB (x: 45.5..64.4, z: 124.2..147.4)
  [131.5, 138.5].forEach((lz) => {
    [50.0, 56.0, 61.5].forEach((lx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 0.95), steelMat);
      bench.position.set(lx, GROUND_Y + 0.4, lz);
      bench.castShadow = true;
      interiorGroup.add(bench);
      const mon = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.55, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x22d3ee, emissiveIntensity: 0.6 })
      );
      mon.position.set(lx, GROUND_Y + 1.12, lz + 0.15);
      interiorGroup.add(mon);
      colliders.push({
        minX: lx - 1.12,
        maxX: lx + 1.12,
        minZ: lz - 0.5,
        maxZ: lz + 0.5,
        maxY: 1.8,
      });
    });
  });

  // Glowing Network Server Racks along East Lab South Wall (z = 146.2)
  [49, 53.5, 58, 62.5].forEach((rx) => {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 1.1), exteriorCladMat);
    rack.position.set(rx, GROUND_Y + 1.6, 146.2);
    interiorGroup.add(rack);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.06), accentCyanMat);
    led.position.set(rx, GROUND_Y + 1.6, 145.62);
    interiorGroup.add(led);
    colliders.push({ minX: rx - 0.8, maxX: rx + 0.8, minZ: 145.5, maxZ: 147.0, maxY: 3.6 });
  });

  // Lab Holographic Hub Console in center of East Lab
  const labConsole = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 1.05, 16), steelMat);
  labConsole.position.set(55.0, GROUND_Y + 0.52, 135.0);
  interiorGroup.add(labConsole);
  const labHoloRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 8, 24), accentCyanMat);
  labHoloRing.rotation.x = Math.PI / 2;
  labHoloRing.position.set(55.0, GROUND_Y + 1.35, 135.0);
  interiorGroup.add(labHoloRing);
  colliders.push({ minX: 53.9, maxX: 56.1, minZ: 133.9, maxZ: 136.1, maxY: 1.8 });

  const triggers: AcademyInteractiveTrigger[] = [
    {
      id: 'instructor',
      x: INSTR_X,
      y: GROUND_Y,
      z: INSTR_Z - 1.4,
      radius: 4.5,
      label: 'Attend Class with Prof. Muriel Médard',
    },
    {
      id: 'smartboard',
      x: 31.0,
      y: GROUND_Y,
      z: 143.2,
      radius: 4.5,
      label: 'Attend Class · Smart Board & 3D Lab',
    },
    {
      id: 'lab_console',
      x: 55.0,
      y: GROUND_Y,
      z: 135.0,
      radius: 3.6,
      label: 'Use Computer Lab Terminal',
    },
  ];

  const slideDoor = (door: ReturnType<typeof makeSlidingDoorPair>, playerPos: THREE.Vector3, dt: number, range: number) => {
    const dist = Math.hypot(playerPos.x - door.cx, playerPos.z - door.cz);
    const targetOpen = dist < range && playerPos.y < 3.5 ? 1 : 0;
    door.openAmt = THREE.MathUtils.damp(door.openAmt, targetOpen, 8, dt);
    const shift = door.openAmt * (door.panelWidth * 0.92);
    if (door.axis === 'x') {
      door.left.position.x = door.cx - door.panelWidth * 0.5 - shift;
      door.right.position.x = door.cx + door.panelWidth * 0.5 + shift;
    } else {
      door.left.position.z = door.cz - door.panelWidth * 0.5 - shift;
      door.right.position.z = door.cz + door.panelWidth * 0.5 + shift;
    }
  };

  // Shortest-angle wrapper helper (zero allocations)
  const dampAngle = (current: number, target: number, lambda: number, dt: number) => {
    const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    return current + diff * (1 - Math.exp(-lambda * dt));
  };

  return {
    group,
    demo,
    seats,
    triggers,
    instructor: {
      root: instrRoot,
      head: instrHeadGroup,
      leftArm: instrLeftRig.shoulder,
      rightArm: instrRightRig.shoulder,
      mouthBar,
    },
    bounds: { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z },
    classroomBounds: { minX: 19.3, maxX: 38.8, minZ: 124.0, maxZ: 147.6 },
    weatherShelters: [
      {
        minX: 18.85,
        maxX: 65.15,
        minZ: 107.85,
        maxZ: 148.15,
        roofY: 11.84,
        isEnterable: true,
        floorY: GROUND_Y,
      },
      {
        minX: 36.5,
        maxX: 47.5,
        minZ: 104.35,
        maxZ: 108.1,
        roofY: 5.08,
        isEnterable: true,
        floorY: 0.28,
      },
    ],
    doorZone: {
      cx: 42.0,
      cz: 108.2,
      halfWidth: 2.85,
      ceilingY: 4.55,
      getOpenAmount: () => mainDoors.openAmt,
    },
    update: (dt, elapsed, playerPos, isInstructorSpeaking, teacherFocus = 'player') => {
      const dxA = playerPos.x - 42;
      const dzA = playerPos.z - 126;
      const distSqA = dxA * dxA + dzA * dzA;
      interiorGroup.visible = distSqA < 68 * 68;
      if (distSqA > 55 * 55) {
        return;
      }

      slideDoor(mainDoors, playerPos, dt, 7.6);
      if (distSqA < 36 * 36) {
        slideDoor(classroomDoor, playerPos, dt, 5.2);
        slideDoor(labDoor, playerPos, dt, 5.2);
      }

      labHoloRing.rotation.z += dt * 1.4;
      labHoloRing.position.y = GROUND_Y + 1.35 + Math.sin(elapsed * 2.5) * 0.08;

      // Subtle pulse on open student seat floor rings
      for (let i = 0; i < seatGlowRings.length; i++) {
        const s = 1 + Math.sin(elapsed * 3.0 + i) * 0.06;
        seatGlowRings[i].scale.set(s, s, 1);
      }

      // Subtle classmate listening / attentive head motion
      for (let i = 0; i < classmates.length; i++) {
        const cm = classmates[i];
        cm.head.rotation.x = Math.sin(elapsed * 1.4 + cm.phase) * 0.05;
        cm.head.rotation.y = Math.sin(elapsed * 0.55 + cm.phase) * 0.08;
      }

      // Compute yaw from Prof. Muriel Médard toward Player, Smart Board, and 3D Demo Stage
      const inClassroom =
        playerPos.x >= 19.0 && playerPos.x <= 39.2 && playerPos.z >= 123.8 && playerPos.z <= 147.6;
      const playerYaw = inClassroom
        ? Math.atan2(playerPos.x - INSTR_X, playerPos.z - INSTR_Z)
        : Math.PI;
      const boardYaw = Math.atan2(32.8 - INSTR_X, 147.22 - INSTR_Z);
      const demoYaw = Math.atan2(24.8 - INSTR_X, 141.8 - INSTR_Z);

      let targetRootYaw = playerYaw;
      let targetHeadYaw = 0;
      let targetHeadPitch = 0;
      let targetLShoulderX = 0;
      let targetLShoulderZ = 0.08;
      let targetLElbowX = -0.15;
      let targetRShoulderX = 0;
      let targetRShoulderZ = -0.08;
      let targetRElbowX = -0.15;

      if (isInstructorSpeaking) {
        if (teacherFocus === 'smartboard') {
          // Turn torso partway toward Smart Board, point wand at board, glance back toward students
          targetRootYaw = boardYaw - 0.55;
          const glance = Math.sin(elapsed * 1.3) > 0.25 ? 0.55 : -0.12;
          targetHeadYaw = glance;
          targetHeadPitch = glance > 0 ? 0.02 : -0.14;
          targetRShoulderX = -1.42 + Math.sin(elapsed * 3.1) * 0.12;
          targetRShoulderZ = -0.18;
          targetRElbowX = -0.35 + Math.cos(elapsed * 2.4) * 0.12;
          targetLShoulderX = -0.38 + Math.sin(elapsed * 3.8) * 0.16;
          targetLShoulderZ = 0.2;
          targetLElbowX = -0.78 + Math.sin(elapsed * 3.2) * 0.18;
        } else if (teacherFocus === 'demo') {
          // Turn toward 3D Demo Stage on front-left, aim pointer wand at live 3D packets/nodes
          targetRootYaw = demoYaw + 0.28;
          const lookPlayer = Math.sin(elapsed * 1.45) > 0.3;
          targetHeadYaw = lookPlayer ? -0.68 : -0.1;
          targetHeadPitch = lookPlayer ? 0.04 : 0.12;
          targetRShoulderX = -1.18 + Math.sin(elapsed * 3.4) * 0.14;
          targetRShoulderZ = -0.25;
          targetRElbowX = -0.32 + Math.sin(elapsed * 2.8) * 0.14;
          targetLShoulderX = -0.45 + Math.cos(elapsed * 4.1) * 0.18;
          targetLShoulderZ = 0.22;
          targetLElbowX = -0.82 + Math.cos(elapsed * 3.4) * 0.2;
        } else {
          // Face students & player directly while speaking with natural expressive hand gestures
          targetRootYaw = playerYaw;
          targetHeadYaw = Math.sin(elapsed * 1.7) * 0.09;
          targetHeadPitch = Math.sin(elapsed * 3.5) * 0.045 + 0.03;
          targetLShoulderX = -0.46 + Math.sin(elapsed * 4.2) * 0.22;
          targetLShoulderZ = 0.22 + Math.sin(elapsed * 2.5) * 0.06;
          targetLElbowX = -0.92 + Math.cos(elapsed * 3.9) * 0.26;
          targetRShoulderX = -0.58 + Math.cos(elapsed * 3.7) * 0.22;
          targetRShoulderZ = -0.2 - Math.cos(elapsed * 2.3) * 0.06;
          targetRElbowX = -0.85 + Math.sin(elapsed * 4.0) * 0.24;
        }

        // Rhythmic mouth & jaw animation synchronized to speech
        const mouthWave =
          Math.abs(Math.sin(elapsed * 15.5)) * 0.65 +
          Math.abs(Math.sin(elapsed * 23.0)) * 0.35;
        mouthBar.position.y = -0.086 - mouthWave * 0.025;
        mouthCavity.scale.y = 0.55 + mouthWave * 1.85;
        teethBar.visible = mouthWave > 0.28;
        leftBrow.position.y = 0.072 + mouthWave * 0.009;
        rightBrow.position.y = 0.072 + mouthWave * 0.009;
        instrUpperBody.position.y = Math.sin(elapsed * 3.2) * 0.011;
      } else {
        // Warm attentive idle teaching pose facing students & walking player
        targetRootYaw = playerYaw;
        targetHeadYaw = Math.sin(elapsed * 0.7) * 0.06;
        targetHeadPitch = 0.02;
        targetLShoulderX = 0;
        targetLShoulderZ = 0.09;
        targetLElbowX = -0.18;
        targetRShoulderX = -0.12;
        targetRShoulderZ = -0.1;
        targetRElbowX = -0.42;

        mouthBar.position.y = THREE.MathUtils.damp(mouthBar.position.y, -0.084, 14, dt);
        mouthCavity.scale.y = THREE.MathUtils.damp(mouthCavity.scale.y, 0.28, 14, dt);
        teethBar.visible = false;
        leftBrow.position.y = THREE.MathUtils.damp(leftBrow.position.y, 0.072, 10, dt);
        rightBrow.position.y = THREE.MathUtils.damp(rightBrow.position.y, 0.072, 10, dt);
        instrUpperBody.position.y = Math.sin(elapsed * 1.6) * 0.008;
      }

      // Natural blinking cycle every ~3.4 seconds
      const blinkCycle = elapsed % 3.4;
      const isBlinking = blinkCycle > 3.24 && blinkCycle < 3.38;
      const lidTarget = isBlinking ? 1.0 : 0.08;
      for (let i = 0; i < eyeLids.length; i++) {
        eyeLids[i].scale.y = THREE.MathUtils.damp(eyeLids[i].scale.y, lidTarget, 24, dt);
      }

      // Subtle natural sway in long front hair locks when turning/gesturing
      frontHairGroup.rotation.z = THREE.MathUtils.damp(
        frontHairGroup.rotation.z,
        Math.sin(elapsed * 2.1) * (isInstructorSpeaking ? 0.025 : 0.01),
        6,
        dt
      );

      instrRoot.rotation.y = dampAngle(instrRoot.rotation.y, targetRootYaw, 5.5, dt);
      instrHeadGroup.rotation.y = THREE.MathUtils.damp(instrHeadGroup.rotation.y, targetHeadYaw, 7, dt);
      instrHeadGroup.rotation.x = THREE.MathUtils.damp(instrHeadGroup.rotation.x, targetHeadPitch, 7, dt);

      instrLeftRig.shoulder.rotation.x = THREE.MathUtils.damp(instrLeftRig.shoulder.rotation.x, targetLShoulderX, 8, dt);
      instrLeftRig.shoulder.rotation.z = THREE.MathUtils.damp(instrLeftRig.shoulder.rotation.z, targetLShoulderZ, 8, dt);
      instrLeftRig.elbow.rotation.x = THREE.MathUtils.damp(instrLeftRig.elbow.rotation.x, targetLElbowX, 8, dt);

      instrRightRig.shoulder.rotation.x = THREE.MathUtils.damp(instrRightRig.shoulder.rotation.x, targetRShoulderX, 8, dt);
      instrRightRig.shoulder.rotation.z = THREE.MathUtils.damp(instrRightRig.shoulder.rotation.z, targetRShoulderZ, 8, dt);
      instrRightRig.elbow.rotation.x = THREE.MathUtils.damp(instrRightRig.elbow.rotation.x, targetRElbowX, 8, dt);

      demo.update(dt, elapsed);
    },
    updateSmartBoard: (chapterId, segmentIdx, lang) => {
      if (smartCtx) {
        drawSmartBoardCanvas(smartCtx, 1024, 512, chapterId, segmentIdx, lang);
        smartTex.needsUpdate = true;
      }
    },
    getFloorHeight: (x, z, currentY) => {
      // Staircase smooth ramp x: 39.8..44.2, z: 133.0..144.6
      if (x >= 39.8 && x <= 44.2 && z >= 133.0 && z <= 144.6) {
        const t = THREE.MathUtils.clamp((z - 133.0) / (144.6 - 133.0), 0, 1);
        const stairH = THREE.MathUtils.lerp(GROUND_Y, UPPER_Y, t);
        if (currentY >= stairH - 1.4 || t < 0.25) {
          return stairH;
        }
      }
      // 2nd Floor Mezzanine & Skybridge (if player already walked up stairs)
      if (currentY >= 4.2) {
        if (x >= 39.5 && x <= 44.5 && z >= 117.0 && z <= 147.2) {
          return UPPER_Y;
        }
        if (x >= 20.0 && x <= 64.0 && z >= 108.8 && z <= 117.6) {
          return UPPER_Y;
        }
      }
      // Campus Plaza vs Interior Floor
      if (x >= MIN_X && x <= MAX_X && z >= MIN_Z && z <= MAX_Z) {
        return GROUND_Y;
      }
      return 0.27;
    },
  };
}
