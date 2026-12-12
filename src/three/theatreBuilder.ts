import * as THREE from 'three';
import type { BoxCollider, WeatherShelterBox } from './cityBuilder';
import { buildCitizenNpc, type CitizenAppearance, type CitizenNpcRig } from './npcBuilder';
import { drawOptimumSymbol, type TextureLibrary } from './textures';

export interface TheatreSeatPair {
  player: {
    seatX: number;
    seatY: number;
    seatZ: number;
    standX: number;
    standZ: number;
    yaw: number;
  };
  flash: {
    seatX: number;
    seatY: number;
    seatZ: number;
    tierFloorY: number;
    yaw: number;
  };
}

export interface TheatreBuildResult {
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  auditoriumBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  dropoffPoint: { x: number; z: number };
  entrancePoint: { x: number; z: number };
  portalPoint: { x: number; z: number };
  screenCenter: { x: number; y: number; z: number };
  seats: TheatreSeatPair;
  seatRows: Array<{ seatZ: number; floorY: number }>;
  weatherShelters: WeatherShelterBox[];
  doorZone: {
    cx: number;
    cz: number;
    halfWidth: number;
    ceilingY: number;
    getOpenAmount: () => number;
  };
  setVideoElement: (video: HTMLVideoElement | null) => void;
  setPresentationState: (playing: boolean, paused: boolean, ended: boolean) => void;
  setLightsDimmed: (dimAmount: number) => void;
  getFloorHeight: (x: number, z: number, currentY?: number) => number;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

// Placed on NE-Central block (126, -42)
// Exterior building footprint: x in [104, 148] (w=44), z in [-70, -20] (d=50)
// Entrance plaza + VIP dropoff extends south toward Main Avenue (z = -11.5)
const TX = 126;
const MIN_X = 104;
const MAX_X = 148;
const MIN_Z = -70;
const MAX_Z = -20;
const LOBBY_DIVIDER_Z = -34.2;
const GROUND_Y = 0.3;
const SCREEN_Z = -67.4;
const SCREEN_CENTER_Y = 5.85;
const SCREEN_W = 14.4;
const SCREEN_H = 8.1; // Exact 16:9 ratio

function createMarqueeSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 1280, 256);
    grad.addColorStop(0, '#040914');
    grad.addColorStop(0.5, '#0b1936');
    grad.addColorStop(1, '#040914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 256);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 1264, 240);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 1240, 216);

    drawOptimumSymbol(ctx, 118, 128, 112, 56, '#38bdf8', 9, '#38bdf8');
    drawOptimumSymbol(ctx, 1162, 128, 112, 56, '#f59e0b', 9, '#38bdf8');

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 78px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 640, 102);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 30px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(subtitle, 640, 186);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDropoffDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(7, 16, 36, 0.84)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.fillRect(16, 16, 480, 480);
    ctx.strokeRect(16, 16, 480, 480);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(36, 36, 440, 440);
    ctx.setLineDash([]);

    drawOptimumSymbol(ctx, 256, 195, 196, 98, '#38bdf8', 11, '#38bdf8');

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 34px "Orbitron", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPTIMUM THEATRE', 256, 355);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 24px "Orbitron", system-ui, sans-serif';
    ctx.fillText('VIP ARRIVAL & PARKING', 256, 405);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCinemaIdleScreenTexture(state: 'idle' | 'paused' | 'ended'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720; // exact 16:9
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(640, 340, 40, 640, 360, 740);
    grad.addColorStop(0, '#0f254a');
    grad.addColorStop(0.55, '#071126');
    grad.addColorStop(1, '#02060f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 1224, 664);

    drawOptimumSymbol(ctx, 640, 245, 290, 146, '#38bdf8', 13, '#38bdf8');

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 58px "Orbitron", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OPTIMUM THEATRE', 640, 412);

    ctx.fillStyle = state === 'ended' ? '#34d399' : '#38bdf8';
    ctx.font = '700 28px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(
      state === 'paused'
        ? 'PRESENTATION PAUSED · TAP RESUME TO CONTINUE'
        : state === 'ended'
        ? 'PRESENTATION COMPLETE · OPTIMUM PROTOCOL'
        : 'FEATURE PRESENTATION · DISCOVER OPTIMUM',
      640,
      472
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 22px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(
      state === 'ended'
        ? 'Thank you for watching with Admin Flash'
        : 'Tap WATCH MOVIE or press Interact while seated with Flash',
      640,
      542
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTicketAttendant(): THREE.Group {
  const group = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.25 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.26), suitMat);
  torso.position.y = 1.05;
  group.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.27), vestMat);
  vest.position.y = 1.03;
  group.add(vest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), skinMat);
  head.position.y = 1.5;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.52;
  group.add(hair);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), suitMat);
  armL.position.set(-0.3, 1.02, 0.08);
  armL.rotation.x = -0.35;
  group.add(armL);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.12), suitMat);
  armR.position.set(0.3, 1.02, 0.08);
  armR.rotation.x = -0.35;
  group.add(armR);

  return group;
}

export function buildOptimumTheatre(
  parent: THREE.Object3D,
  colliders: BoxCollider[],
  cameraOccluders: THREE.Object3D[],
  textures: TextureLibrary,
  isSoftwareGl = false
): TheatreBuildResult {
  const group = new THREE.Group();
  parent.add(group);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Core Architectural Materials
  const darkMarbleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0c1322, roughness: 0.26, metalness: 0.35 })
  );
  const obsidianWallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x101829, roughness: 0.42, metalness: 0.42 })
  );
  const flutedPanelMat = track(
    new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.36, metalness: 0.58 })
  );
  const titaniumTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.82 })
  );
  const cyanNeonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.92,
      roughness: 0.25,
    })
  );
  const goldNeonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    })
  );
  const redCarpetMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5b1224, roughness: 0.85, metalness: 0.05 })
  );
  const plushSeatMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f2744, roughness: 0.72, metalness: 0.1 })
  );
  const vipSeatMat = track(
    new THREE.MeshStandardMaterial({ color: 0x133863, roughness: 0.65, metalness: 0.16 })
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.36,
      roughness: 0.1,
      metalness: 0.55,
    })
  );

  // Weather shelter spanning entire indoor lobby + auditorium + canopy porch
  const weatherShelters: WeatherShelterBox[] = [
    {
      minX: MIN_X - 0.5,
      maxX: MAX_X + 0.5,
      minZ: MIN_Z - 0.5,
      maxZ: MAX_Z + 4.8, // covers exterior entrance portico too
      roofY: 13.5,
      isEnterable: true,
    },
  ];

  // =========================================================================
  // 1. EXTERIOR PLAZA, VIP DROP-OFF BAY & FUTURISTIC THEATRE FACADE
  // =========================================================================
  const plazaSlab = new THREE.Mesh(track(new THREE.BoxGeometry(46, 0.16, 61)), darkMarbleMat);
  plazaSlab.position.set(TX, 0.22, -40.5);
  plazaSlab.receiveShadow = true;
  group.add(plazaSlab);

  // Illuminated VIP arrival pad outside front entrance (at z = -13.5)
  const dropoffTex = track(createDropoffDecalTexture());
  const dropoffPad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(7.2, 5.8)),
    track(
      new THREE.MeshBasicMaterial({
        map: dropoffTex,
        transparent: true,
        opacity: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    )
  );
  dropoffPad.rotation.x = -Math.PI / 2;
  dropoffPad.position.set(TX, 0.31, -13.5);
  group.add(dropoffPad);

  // Glowing red-carpet runner from VIP Drop-Off to entrance doors
  const entranceRunner = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.03, 5.2)), redCarpetMat);
  entranceRunner.position.set(TX, 0.315, -18.2);
  group.add(entranceRunner);

  [-2.2, 2.2].forEach((ox) => {
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.04, 5.2)), goldNeonMat);
    trim.position.set(TX + ox, 0.32, -18.2);
    group.add(trim);
  });

  // Grand Overhanging Entrance Canopy & Illuminated "OPTIMUM THEATRE" Marquee
  const canopyDeck = new THREE.Mesh(track(new THREE.BoxGeometry(22, 0.85, 6.2)), flutedPanelMat);
  canopyDeck.position.set(TX, 4.9, -18.0);
  canopyDeck.castShadow = true;
  group.add(canopyDeck);

  // Supporting architectural pillars flanking entrance steps (never blocking center doorway)
  [-9.8, -5.2, 5.2, 9.8].forEach((px) => {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.42, 4.7, 12)), titaniumTrimMat);
    col.position.set(TX + px, 2.65, -16.2);
    col.castShadow = true;
    group.add(col);
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.43, 0.05, 8, 16)), cyanNeonMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(TX + px, 4.65, -16.2);
    group.add(ring);
    colliders.push({
      minX: TX + px - 0.55,
      maxX: TX + px + 0.55,
      minZ: -16.75,
      maxZ: -15.65,
      maxY: 5.0,
    });
  });

  const marqueeTex = track(
    createMarqueeSignTexture('OPTIMUM THEATRE', 'FEATURE PRESENTATION · ULTRA-HD CINEMA')
  );
  const marqueeMat = track(
    new THREE.MeshBasicMaterial({ map: marqueeTex, color: 0xe6f0fa, toneMapped: false })
  );
  const marqueeFront = new THREE.Mesh(track(new THREE.PlaneGeometry(16.8, 3.2)), marqueeMat);
  marqueeFront.position.set(TX, 6.55, -17.3);
  group.add(marqueeFront);

  const marqueeBacking = new THREE.Mesh(track(new THREE.BoxGeometry(17.4, 3.6, 0.9)), obsidianWallMat);
  marqueeBacking.position.set(TX, 6.55, -17.8);
  group.add(marqueeBacking);

  const marqueeGlowFrame = new THREE.Mesh(track(new THREE.BoxGeometry(17.7, 0.16, 1.05)), cyanNeonMat);
  marqueeGlowFrame.position.set(TX, 8.38, -17.75);
  group.add(marqueeGlowFrame);

  // Rooftop Futuristic Crown Pylon Sign (visible from roads across East district!)
  const crownBase = new THREE.Mesh(track(new THREE.BoxGeometry(26, 1.4, 3.2)), flutedPanelMat);
  crownBase.position.set(TX, 13.0, -24.5);
  group.add(crownBase);

  const crownTex = track(
    createMarqueeSignTexture('OPTIMUM THEATRE', 'HIGH-SPEED NETWORKING CINEMA')
  );
  const crownSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(21.6, 4.2)),
    track(new THREE.MeshBasicMaterial({ map: crownTex, color: 0xe2ecf8, toneMapped: false }))
  );
  crownSign.position.set(TX, 15.6, -23.1);
  group.add(crownSign);

  const crownBack = new THREE.Mesh(track(new THREE.BoxGeometry(22.2, 4.6, 1.1)), obsidianWallMat);
  crownBack.position.set(TX, 15.6, -23.7);
  group.add(crownBack);

  // =========================================================================
  // 2. OUTER SHELL WALLS, ROOF & SLIDING GLASS ENTRANCE DOORS
  // =========================================================================
  const addWallBox = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    addCollider = true
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    cameraOccluders.push(m);
    if (addCollider) {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        maxY: cy + h / 2,
      });
    }
    return m;
  };

  // West, East, and North exterior walls
  addWallBox(MIN_X + 0.5, 6.2, -45, 1.0, 12.4, 50, obsidianWallMat);
  addWallBox(MAX_X - 0.5, 6.2, -45, 1.0, 12.4, 50, obsidianWallMat);
  addWallBox(TX, 6.2, MIN_Z + 0.5, 44, 12.4, 1.0, obsidianWallMat);

  // Exterior Architectural Cyan Vertical Ribs on East/West facades
  for (let rz = -66; rz <= -24; rz += 7) {
    const ribW = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 11.4, 0.36)), cyanNeonMat);
    ribW.position.set(MIN_X - 0.06, 6.0, rz);
    group.add(ribW);
    const ribE = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 11.4, 0.36)), cyanNeonMat);
    ribE.position.set(MAX_X + 0.06, 6.0, rz);
    group.add(ribE);
  }

  // South Facade (left & right of center 7.2m wide doorway x in [122.4, 129.6])
  addWallBox(113.2, 6.2, MAX_Z, 18.4, 12.4, 1.0, flutedPanelMat);
  addWallBox(138.8, 6.2, MAX_Z, 18.4, 12.4, 1.0, flutedPanelMat);
  // Header above entrance doors
  addWallBox(TX, 8.4, MAX_Z, 7.6, 8.0, 1.0, flutedPanelMat, false);

  // Full Auditorium + Lobby Roof (prevents rain/snow indoors)
  const roof = new THREE.Mesh(track(new THREE.BoxGeometry(44.6, 0.9, 50.6)), obsidianWallMat);
  roof.position.set(TX, 12.6, -45);
  roof.receiveShadow = true;
  roof.castShadow = true;
  group.add(roof);

  // Animated Sliding Glass Entrance Doors
  const doorLeft = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 4.1, 0.16)), glassMat);
  doorLeft.position.set(TX - 1.8, 2.35, MAX_Z);
  group.add(doorLeft);

  const doorRight = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 4.1, 0.16)), glassMat);
  doorRight.position.set(TX + 1.8, 2.35, MAX_Z);
  group.add(doorRight);

  const doorFrameTop = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 0.22, 0.42)), cyanNeonMat);
  doorFrameTop.position.set(TX, 4.42, MAX_Z);
  group.add(doorFrameTop);

  // =========================================================================
  // 3. GRAND LOBBY: TICKET COUNTER, KIOSKS, FRAMED POSTERS & VELVET PATH
  // =========================================================================
  // Interior acoustic divider wall between Lobby & Auditorium (open central portal x in [122.4, 129.6])
  addWallBox(113.2, 6.1, LOBBY_DIVIDER_Z, 18.4, 12.0, 0.9, flutedPanelMat);
  addWallBox(138.8, 6.1, LOBBY_DIVIDER_Z, 18.4, 12.0, 0.9, flutedPanelMat);
  addWallBox(TX, 8.4, LOBBY_DIVIDER_Z, 7.6, 7.6, 0.9, flutedPanelMat, false);

  // Illuminated Auditorium Portal Arch ("AUDITORIUM 1")
  const portalArchMat = track(
    new THREE.MeshBasicMaterial({
      map: track(createMarqueeSignTexture('AUDITORIUM 01', 'NOW SHOWING · DISCOVER OPTIMUM')),
      color: 0xe2e8f0,
      toneMapped: false,
    })
  );
  const portalBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 1.5)), portalArchMat);
  portalBanner.position.set(TX, 5.2, LOBBY_DIVIDER_Z + 0.52);
  group.add(portalBanner);

  // Red lobby carpet runner leading straight from entrance doors to auditorium portal
  const lobbyCarpet = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.025, 14.0)), redCarpetMat);
  lobbyCarpet.position.set(TX, GROUND_Y + 0.015, -27.1);
  lobbyCarpet.receiveShadow = true;
  group.add(lobbyCarpet);

  [-2.86, 2.86].forEach((ox) => {
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.03, 14.0)), goldNeonMat);
    strip.position.set(TX + ox, GROUND_Y + 0.02, -27.1);
    group.add(strip);
  });

  // Ticket Counter on West side of Lobby (x = 113.5, z = -27)
  const counterX = 113.5;
  const counterZ = -27.2;
  const counterBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 1.15, 6.8)), flutedPanelMat);
  counterBase.position.set(counterX, GROUND_Y + 0.575, counterZ);
  counterBase.castShadow = true;
  group.add(counterBase);
  colliders.push({
    minX: counterX - 1.3,
    maxX: counterX + 1.3,
    minZ: counterZ - 3.5,
    maxZ: counterZ + 3.5,
    maxY: GROUND_Y + 2.6,
  });

  const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 0.12, 7.0)), titaniumTrimMat);
  counterTop.position.set(counterX + 0.05, GROUND_Y + 1.18, counterZ);
  group.add(counterTop);

  const counterLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.14, 6.9)), cyanNeonMat);
  counterLed.position.set(counterX + 1.26, GROUND_Y + 1.05, counterZ);
  group.add(counterLed);

  const counterGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.1, 6.4)), glassMat);
  counterGlass.position.set(counterX + 1.1, GROUND_Y + 1.78, counterZ);
  group.add(counterGlass);

  const ticketSignMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.6, 1.1)),
    track(
      new THREE.MeshBasicMaterial({
        map: track(createMarqueeSignTexture('BOX OFFICE', 'VIP TICKETS & CONCESSIONS')),
        color: 0xe6f0fa,
        toneMapped: false,
      })
    )
  );
  ticketSignMesh.rotation.y = Math.PI / 2;
  ticketSignMesh.position.set(counterX - 1.15, GROUND_Y + 3.1, counterZ);
  group.add(ticketSignMesh);

  // Ticket Attendant NPC behind counter
  const attendant = buildTicketAttendant();
  attendant.position.set(counterX - 1.9, GROUND_Y, counterZ);
  attendant.rotation.y = Math.PI / 2;
  group.add(attendant);

  // East Lobby Digital Self-Service Ticket Kiosks
  [-24.8, -29.6].forEach((kz) => {
    const kiosk = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 2.2, 1.3)), obsidianWallMat);
    kiosk.position.set(139.2, GROUND_Y + 1.1, kz);
    group.add(kiosk);
    const kScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.95, 1.15)),
      track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }))
    );
    kScreen.rotation.y = -Math.PI / 2;
    kScreen.position.set(138.68, GROUND_Y + 1.35, kz);
    group.add(kScreen);
    colliders.push({
      minX: 138.5,
      maxX: 139.9,
      minZ: kz - 0.75,
      maxZ: kz + 0.75,
      maxY: GROUND_Y + 2.4,
    });
  });

  // Framed Illuminated Movie Posters inside Lobby (using verified aspect-preserved textures!)
  const posterSpecs: Array<{
    key: string;
    x: number;
    y: number;
    z: number;
    ry: number;
    w: number;
    h: number;
  }> = [
    { key: 'optimum_hq', x: 146.7, y: 2.75, z: -23.5, ry: -Math.PI / 2, w: 2.6, h: 3.1 },
    { key: 'academy_muriel', x: 146.7, y: 2.75, z: -27.2, ry: -Math.PI / 2, w: 2.6, h: 3.1 },
    { key: 'rlnc', x: 146.7, y: 2.75, z: -30.9, ry: -Math.PI / 2, w: 2.6, h: 3.1 },
    { key: 'deram', x: 105.3, y: 2.75, z: -23.5, ry: Math.PI / 2, w: 2.6, h: 3.1 },
    { key: 'memory_layer', x: 105.3, y: 2.75, z: -30.9, ry: Math.PI / 2, w: 2.6, h: 3.1 },
    { key: 'academy_flash', x: 117.5, y: 2.75, z: LOBBY_DIVIDER_Z + 0.52, ry: 0, w: 2.6, h: 3.1 },
    { key: 'optimum_hq_2', x: 134.5, y: 2.75, z: LOBBY_DIVIDER_Z + 0.52, ry: 0, w: 2.6, h: 3.1 },
  ];

  posterSpecs.forEach((p) => {
    const tex = textures.billboardTextures.get(p.key) ?? textures.optimumLogoMap;
    const rawAspect = textures.billboardAspects.get(p.key) ?? p.w / p.h;
    const fitW = Math.min(p.w, p.h * rawAspect);
    const fitH = fitW / rawAspect;

    const frameHolder = new THREE.Group();
    frameHolder.position.set(p.x, p.y, p.z);
    frameHolder.rotation.y = p.ry;

    const frame = new THREE.Mesh(
      track(new THREE.BoxGeometry(fitW + 0.34, fitH + 0.34, 0.14)),
      obsidianWallMat
    );
    frameHolder.add(frame);

    const glowBorder = new THREE.Mesh(
      track(new THREE.BoxGeometry(fitW + 0.18, fitH + 0.18, 0.16)),
      goldNeonMat
    );
    frameHolder.add(glowBorder);

    const posterPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(fitW, fitH)),
      track(new THREE.MeshBasicMaterial({ map: tex, color: 0xeef3f9, toneMapped: false }))
    );
    posterPlane.position.z = 0.095;
    frameHolder.add(posterPlane);

    group.add(frameHolder);
  });

  // Lobby Overhead Chandelier Strip Light (kept permanently visible, intensity modulated to avoid shader recompile)
  const lobbyLight = new THREE.PointLight(0x7dd3fc, 1.5, 24, 1.5);
  lobbyLight.position.set(TX, 5.2, -27);
  lobbyLight.visible = true;
  group.add(lobbyLight);

  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'theatre_interior';
  group.add(interiorGroup);

  // =========================================================================
  // 4. TIERED AUDITORIUM, VIP SEATS & GIANT 16:9 CINEMA SCREEN
  // =========================================================================
  // Auditorium Floor Tiers (Rows 1..4 rise gently from front z=-56.5 to rear z=-41.5)
  const tierDefinitions = [
    { row: 1, zMin: -61.5, zMax: -54.0, floorY: 0.3, seatZ: -56.5 },
    { row: 2, zMin: -54.0, zMax: -49.0, floorY: 0.5, seatZ: -51.5 },
    { row: 3, zMin: -49.0, zMax: -44.0, floorY: 0.7, seatZ: -46.5 }, // VIP Row (Player & Flash!)
    { row: 4, zMin: -44.0, zMax: -38.8, floorY: 0.9, seatZ: -41.5 },
  ];

  // Center aisle sloped carpet bridge connecting Lobby (-34.2, y=0.3) -> Row 4 -> Row 1
  const frontAisle = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.04, 18.0)), redCarpetMat);
  frontAisle.position.set(TX, 0.31, -56.0);
  interiorGroup.add(frontAisle);

  tierDefinitions.forEach((tier) => {
    const depth = tier.zMax - tier.zMin;
    const centerZ = (tier.zMin + tier.zMax) * 0.5;
    if (tier.floorY > 0.31) {
      // Left & right tiered risers (leaving center aisle smoothly accessible)
      [-10.8, 10.8].forEach((ox) => {
        const riser = new THREE.Mesh(
          track(new THREE.BoxGeometry(16.4, tier.floorY - 0.16, depth)),
          darkMarbleMat
        );
        riser.position.set(TX + ox, 0.16 + (tier.floorY - 0.16) * 0.5, centerZ);
        riser.receiveShadow = true;
        interiorGroup.add(riser);
      });
      // Center walkway step deck
      const centerStep = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.2, tier.floorY - 0.16, depth)),
        redCarpetMat
      );
      centerStep.position.set(TX, 0.16 + (tier.floorY - 0.16) * 0.5, centerZ);
      centerStep.receiveShadow = true;
      interiorGroup.add(centerStep);
    }
  });

  // Cinema Chair Builder (multi-part: pedestal, plush cushion, angled backrest, armrests)
  const addCinemaChair = (sx: number, floorY: number, sz: number, isVip = false) => {
    const chair = new THREE.Group();
    chair.position.set(sx, floorY, sz);
    // Seats face North (-Z) toward the screen
    const cushionMat = isVip ? vipSeatMat : plushSeatMat;

    const pedestal = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.38, 0.24)), titaniumTrimMat);
    pedestal.position.set(0, 0.19, 0);
    chair.add(pedestal);

    const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.16, 0.68)), cushionMat);
    cushion.position.set(0, 0.44, -0.02);
    cushion.castShadow = true;
    chair.add(cushion);

    const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.88, 0.16)), cushionMat);
    backrest.position.set(0, 0.84, 0.28);
    backrest.rotation.x = 0.14;
    backrest.castShadow = true;
    chair.add(backrest);

    const headrest = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.56, 0.24, 0.14)),
      isVip ? goldNeonMat : titaniumTrimMat
    );
    headrest.position.set(0, 1.32, 0.34);
    headrest.rotation.x = 0.14;
    chair.add(headrest);

    [-0.4, 0.4].forEach((ax) => {
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.12, 0.58)), obsidianWallMat);
      arm.position.set(ax, 0.64, 0.02);
      chair.add(arm);
    });

    interiorGroup.add(chair);
  };

  // Populate auditorium rows symmetrically around center aisle (leaving [-2.65, +2.65] VIP walkway clear)
  const leftSeatOffsets = [-12.0, -10.5, -9.0, -7.5, -6.0, -4.5, -3.15];
  const rightSeatOffsets = [3.15, 4.5, 6.0, 7.5, 9.0, 10.5, 12.0];

  tierDefinitions.forEach((tier) => {
    leftSeatOffsets.forEach((ox) => addCinemaChair(TX + ox, tier.floorY, tier.seatZ, false));
    rightSeatOffsets.forEach((ox) => addCinemaChair(TX + ox, tier.floorY, tier.seatZ, false));

    // Side row collision boxes (keep center VIP seats and aisle unobstructed)
    colliders.push({
      minX: TX - 12.8,
      maxX: TX - 2.65,
      minZ: tier.seatZ - 0.55,
      maxZ: tier.seatZ + 0.55,
      maxY: tier.floorY + 1.5,
    });
    colliders.push({
      minX: TX + 2.65,
      maxX: TX + 12.8,
      minZ: tier.seatZ - 0.55,
      maxZ: tier.seatZ + 0.55,
      maxY: tier.floorY + 1.5,
    });
  });

  // Realistic Seated Cinema Audience across all 4 rows (varied clothing, skin tones, hair, accessories)
  interface TheatreAudienceMember {
    rig: CitizenNpcRig;
    baseHeadYaw: number;
    phase: number;
    baseY: number;
  }
  const audienceMembers: TheatreAudienceMember[] = [];
  const audJackets = [0x1e293b, 0x0f172a, 0x0369a1, 0x4338ca, 0x0e7490, 0x7c2d12, 0x312e81, 0x1d4ed8, 0x475569, 0x6d28d9];
  const audPants = [0x0f172a, 0x1e293b, 0x334155, 0x111827];
  const audSkins = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const audHairs = [0x0f172a, 0x3b2314, 0x713f12, 0x94a3b8, 0x1e293b];
  const audAccents = [0x38bdf8, 0x22d3ee, 0xa855f7, 0xf59e0b, 0x60a5fa];
  const audArchetypes: CitizenAppearance['archetype'][] = [
    'commuter',
    'student',
    'engineer',
    'jogger',
    'lounger',
  ];

  // Select ~10 seats per row (40 seated spectators total across rows 1..4, ensuring no empty rows & natural neighbors)
  const rowOccupancy: Record<number, number[]> = {
    1: [-10.5, -9.0, -6.0, -4.5, -3.15, 3.15, 4.5, 7.5, 9.0, 10.5],
    2: [-12.0, -9.0, -7.5, -4.5, -3.15, 3.15, 4.5, 6.0, 9.0, 12.0],
    3: [-10.5, -7.5, -6.0, -4.5, -3.15, 3.15, 4.5, 6.0, 7.5, 10.5],
    4: [-12.0, -10.5, -7.5, -6.0, -3.15, 3.15, 6.0, 7.5, 10.5, 12.0],
  };

  let audIdx = 0;
  tierDefinitions.forEach((tier) => {
    const offsets = rowOccupancy[tier.row] ?? [];
    offsets.forEach((ox) => {
      const idx = audIdx++;
      const sx = TX + ox;
      const sz = tier.seatZ;
      const rig = buildCitizenNpc(
        {
          archetype: audArchetypes[idx % audArchetypes.length],
          jacketColor: audJackets[idx % audJackets.length],
          pantsColor: audPants[idx % audPants.length],
          skinColor: audSkins[idx % audSkins.length],
          hairColor: audHairs[idx % audHairs.length],
          accentColor: audAccents[idx % audAccents.length],
          hasCap: idx % 7 === 2,
          hasVisor: idx % 9 === 5,
          scale: 0.92 + (idx % 4) * 0.025,
        },
        textures
      );

      // Hide standing contact shadow & disable indoor shadow casting for crisp mobile FPS
      const contactShadow = rig.group.children[0];
      if (contactShadow) contactShadow.visible = false;
      rig.torso.castShadow = false;
      rig.head.castShadow = false;

      // Seat spectator naturally in chair facing North (-Z) toward giant screen
      const seatBaseY = tier.floorY - 0.17;
      rig.group.position.set(sx, seatBaseY, sz - 0.02);
      rig.group.rotation.y = Math.PI;
      rig.leftLeg.rotation.x = -Math.PI * 0.48;
      rig.rightLeg.rotation.x = -Math.PI * 0.48;
      rig.leftArm.rotation.x = -0.72;
      rig.rightArm.rotation.x = -0.72;
      rig.leftArm.rotation.z = 0.08;
      rig.rightArm.rotation.z = -0.08;

      const screenYawAim = THREE.MathUtils.clamp(
        Math.atan2(TX - sx, Math.abs(SCREEN_Z - sz)) * 0.45,
        -0.32,
        0.32
      );
      rig.head.rotation.y = screenYawAim;
      interiorGroup.add(rig.group);

      audienceMembers.push({
        rig,
        baseHeadYaw: screenYawAim,
        phase: idx * 0.77,
        baseY: seatBaseY,
      });
    });
  });

  // Dedicated VIP Adjacent Seats for Player & Flash in Row 3 (sweet spot facing giant 16:9 screen)
  const vipTier = tierDefinitions[2];
  const playerSeatX = TX - 0.85; // 125.15
  const flashSeatX = TX + 0.85; // 126.85
  addCinemaChair(playerSeatX, vipTier.floorY, vipTier.seatZ, true);
  addCinemaChair(flashSeatX, vipTier.floorY, vipTier.seatZ, true);

  // Subtle cyan floor border around VIP seats so players spot them immediately
  const vipPad = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.1, 0.03, 1.35)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      })
    )
  );
  vipPad.position.set(TX, vipTier.floorY + 0.015, vipTier.seatZ);
  interiorGroup.add(vipPad);

  const seats: TheatreSeatPair = {
    player: {
      seatX: playerSeatX,
      seatY: vipTier.floorY + 0.54,
      seatZ: vipTier.seatZ - 0.04,
      standX: TX - 2.1,
      standZ: vipTier.seatZ + 1.15,
      yaw: Math.PI, // Facing North (-Z) straight toward screen
    },
    flash: {
      seatX: flashSeatX,
      seatY: vipTier.floorY + 0.54,
      seatZ: vipTier.seatZ - 0.04,
      tierFloorY: vipTier.floorY,
      yaw: Math.PI,
    },
  };

  // Stage Apron beneath Giant Screen
  const stageDeck = new THREE.Mesh(track(new THREE.BoxGeometry(28, 0.6, 5.2)), flutedPanelMat);
  stageDeck.position.set(TX, 0.55, -65.2);
  stageDeck.receiveShadow = true;
  interiorGroup.add(stageDeck);

  const stageEdgeNeon = new THREE.Mesh(track(new THREE.BoxGeometry(28.2, 0.1, 0.14)), cyanNeonMat);
  stageEdgeNeon.position.set(TX, 0.85, -62.6);
  interiorGroup.add(stageEdgeNeon);

  colliders.push({
    minX: TX - 14.5,
    maxX: TX + 14.5,
    minZ: -68.2,
    maxZ: -62.5,
    maxY: 2.0,
  });

  // Giant 16:9 Cinema Screen + Titanium Proscenium Frame
  const screenBackFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(SCREEN_W + 1.2, SCREEN_H + 1.2, 0.5)),
    obsidianWallMat
  );
  screenBackFrame.position.set(TX, SCREEN_CENTER_Y, SCREEN_Z - 0.3);
  interiorGroup.add(screenBackFrame);

  // Thin crisp cyan bezel around screen
  const topBezel = new THREE.Mesh(track(new THREE.BoxGeometry(SCREEN_W + 0.4, 0.16, 0.18)), cyanNeonMat);
  topBezel.position.set(TX, SCREEN_CENTER_Y + SCREEN_H * 0.5 + 0.12, SCREEN_Z - 0.02);
  const botBezel = new THREE.Mesh(track(new THREE.BoxGeometry(SCREEN_W + 0.4, 0.16, 0.18)), cyanNeonMat);
  botBezel.position.set(TX, SCREEN_CENTER_Y - SCREEN_H * 0.5 - 0.12, SCREEN_Z - 0.02);
  interiorGroup.add(topBezel, botBezel);

  // Side Acoustic Speaker Columns flanking screen
  [-SCREEN_W * 0.5 - 1.5, SCREEN_W * 0.5 + 1.5].forEach((ox) => {
    const spk = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 6.8, 0.9)), obsidianWallMat);
    spk.position.set(TX + ox, SCREEN_CENTER_Y, SCREEN_Z + 0.4);
    interiorGroup.add(spk);
    const spkLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 6.4, 0.14)), goldNeonMat);
    spkLed.position.set(TX + ox, SCREEN_CENTER_Y, SCREEN_Z + 0.88);
    interiorGroup.add(spkLed);
  });

  const idleTex = track(createCinemaIdleScreenTexture('idle'));
  const pausedTex = track(createCinemaIdleScreenTexture('paused'));
  const endedTex = track(createCinemaIdleScreenTexture('ended'));

  // Use controlled brightness 0xdce2ea + toneMapped:false so white slides never over-bloom
  const screenMat = track(
    new THREE.MeshBasicMaterial({
      map: idleTex,
      color: 0xdce2ea,
      toneMapped: false,
    })
  );
  const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H)), screenMat);
  screenMesh.position.set(TX, SCREEN_CENTER_Y, SCREEN_Z);
  interiorGroup.add(screenMesh);

  // Consolidated Auditorium House Light (permanently visible, intensity modulated)
  const auditoriumLight = new THREE.PointLight(0x93c5fd, 1.45, 42, 1.4);
  auditoriumLight.position.set(TX, 9.8, -48);
  auditoriumLight.visible = true;
  group.add(auditoriumLight);

  // Subtle auditorium wall sconces (visual geometry)
  const wallSconceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  [-58, -50, -42].forEach((sz) => {
    const sconceL = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.8, 0.26)), wallSconceMat);
    sconceL.position.set(MIN_X + 1.12, 4.4, sz);
    const sconceR = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.8, 0.26)), wallSconceMat);
    sconceR.position.set(MAX_X - 1.12, 4.4, sz);
    interiorGroup.add(sconceL, sconceR);
  });

  // Projector booth window on rear auditorium wall + soft beam cone
  const boothWin = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.1, 0.2)), cyanNeonMat);
  boothWin.position.set(TX, 7.6, LOBBY_DIVIDER_Z - 0.5);
  interiorGroup.add(boothWin);

  const projectorBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beamGeo = track(new THREE.CylinderGeometry(0.22, 4.8, 32, 18, 1, true));
  beamGeo.rotateX(Math.PI / 2);
  const projectorBeam = new THREE.Mesh(beamGeo, projectorBeamMat);
  projectorBeam.position.set(TX, 6.75, -51.0);
  projectorBeam.rotation.x = 0.055;
  projectorBeam.visible = !isSoftwareGl;
  interiorGroup.add(projectorBeam);

  // =========================================================================
  // 5. VIDEO TEXTURE & PLAYBACK STATE SYNCHRONIZATION
  // =========================================================================
  let boundVideoEl: HTMLVideoElement | null = null;
  let videoTexture: THREE.VideoTexture | null = null;
  let currentPlaying = false;
  let currentPaused = false;
  let currentEnded = false;
  let currentDimAmount = 0;
  let targetDimAmount = 0;
  let doorOpen = 0;
  let lastVideoTime = -1;

  const syncScreenTexture = () => {
    if (videoTexture && boundVideoEl && (currentPlaying || (currentPaused && boundVideoEl.currentTime > 0.05))) {
      if (screenMat.map !== videoTexture) {
        screenMat.map = videoTexture;
        screenMat.needsUpdate = true;
      }
      // Preserve exact source video aspect ratio (never stretch!)
      if (boundVideoEl.videoWidth > 0 && boundVideoEl.videoHeight > 0) {
        const videoAspect = boundVideoEl.videoWidth / boundVideoEl.videoHeight;
        const targetAspect = SCREEN_W / SCREEN_H;
        const relScaleX = THREE.MathUtils.clamp(videoAspect / targetAspect, 0.5, 1.35);
        screenMesh.scale.set(relScaleX, 1, 1);
      }
      return;
    }

    screenMesh.scale.set(1, 1, 1);
    const desiredIdle = currentEnded ? endedTex : currentPaused ? pausedTex : idleTex;
    if (screenMat.map !== desiredIdle) {
      screenMat.map = desiredIdle;
      screenMat.needsUpdate = true;
    }
  };

  const setVideoElement = (video: HTMLVideoElement | null) => {
    if (boundVideoEl === video) return;
    boundVideoEl = video;
    lastVideoTime = -1;
    if (videoTexture) {
      videoTexture.dispose();
      videoTexture = null;
    }
    if (video) {
      videoTexture = new THREE.VideoTexture(video);
      videoTexture.colorSpace = THREE.SRGBColorSpace;
      videoTexture.minFilter = THREE.LinearFilter;
      videoTexture.magFilter = THREE.LinearFilter;
      videoTexture.generateMipmaps = false;
    }
    syncScreenTexture();
  };

  const setPresentationState = (playing: boolean, paused: boolean, ended: boolean) => {
    currentPlaying = playing;
    currentPaused = paused;
    currentEnded = ended;
    targetDimAmount = playing && !paused ? 0.88 : paused ? 0.45 : 0.0;
    syncScreenTexture();
  };

  const setLightsDimmed = (dimAmount: number) => {
    targetDimAmount = THREE.MathUtils.clamp(dimAmount, 0, 1);
  };

  const getFloorHeight = (x: number, z: number, _currentY?: number): number => {
    if (x < MIN_X || x > MAX_X || z < MIN_Z || z > MAX_Z) {
      return 0.19;
    }
    if (z >= LOBBY_DIVIDER_Z) {
      return GROUND_Y;
    }
    if (z <= -62.5 && Math.abs(x - TX) <= 14.5) {
      return 0.85;
    }
    // Smooth center aisle ramp from Lobby (z = -34.2, y = 0.30) up to Row 4 (-41.5, y = 0.90) & down to Row 1 (-56.5, y = 0.30)
    if (Math.abs(x - TX) <= 2.65) {
      if (z > -41.5 && z < -34.2) {
        const t = THREE.MathUtils.clamp((-34.2 - z) / 7.3, 0, 1);
        return THREE.MathUtils.lerp(GROUND_Y, 0.9, t);
      }
      if (z >= -56.5 && z <= -41.5) {
        const t = THREE.MathUtils.clamp((-41.5 - z) / 15.0, 0, 1);
        return THREE.MathUtils.lerp(0.9, 0.3, t);
      }
      return GROUND_Y;
    }
    for (const tier of tierDefinitions) {
      if (z >= tier.zMin && z <= tier.zMax) {
        return tier.floorY;
      }
    }
    return GROUND_Y;
  };

  const update = (dt: number, elapsed: number, playerPos: THREE.Vector3) => {
    const distToEntrance = Math.hypot(playerPos.x - TX, playerPos.z - MAX_Z);
    const desiredOpen = distToEntrance < 5.6 ? 1 : 0;
    doorOpen = THREE.MathUtils.lerp(doorOpen, desiredOpen, 1 - Math.exp(-8 * dt));
    doorLeft.position.x = TX - 1.8 - doorOpen * 2.55;
    doorRight.position.x = TX + 1.8 + doorOpen * 2.55;

    const distTheatreSq = (playerPos.x - TX) * (playerPos.x - TX) + (playerPos.z + 45) * (playerPos.z + 45);
    const nearTheatre = distTheatreSq < 4600;
    interiorGroup.visible = distTheatreSq < 58 * 58;

    currentDimAmount = THREE.MathUtils.lerp(currentDimAmount, targetDimAmount, 1 - Math.exp(-4.5 * dt));
    lobbyLight.intensity = nearTheatre ? 1.5 : 0;
    auditoriumLight.intensity = nearTheatre
      ? THREE.MathUtils.lerp(1.45, 0.16, currentDimAmount)
      : 0;
    wallSconceMat.emissiveIntensity = THREE.MathUtils.lerp(0.9, 0.18, currentDimAmount);
    projectorBeamMat.opacity =
      currentPlaying && !currentPaused ? 0.055 + Math.sin(elapsed * 3.1) * 0.008 : 0.0;

    if (videoTexture && boundVideoEl && boundVideoEl.readyState >= 2) {
      if (!boundVideoEl.paused || Math.abs(boundVideoEl.currentTime - lastVideoTime) > 0.02) {
        videoTexture.needsUpdate = true;
        lastVideoTime = boundVideoEl.currentTime;
      }
    }
    syncScreenTexture();

    // Animate seated audience subtly only when player is near/inside Theatre
    if (distTheatreSq < 4200) {
      for (let i = 0; i < audienceMembers.length; i++) {
        const m = audienceMembers[i];
        const lookWave = Math.sin(elapsed * 0.55 + m.phase);
        const nodWave = Math.sin(elapsed * 1.15 + m.phase * 1.3);
        m.rig.head.rotation.y = m.baseHeadYaw + lookWave * (currentPlaying ? 0.08 : 0.16);
        m.rig.head.rotation.x = -0.05 + nodWave * 0.045;
        m.rig.torso.rotation.x = Math.sin(elapsed * 0.85 + m.phase) * 0.022;
        if (currentEnded) {
          // Gentle post-presentation clapping / appreciation nod
          const clap = Math.abs(Math.sin(elapsed * 8.5 + m.phase * 0.35));
          m.rig.leftArm.rotation.x = -1.1;
          m.rig.rightArm.rotation.x = -1.1;
          m.rig.leftArm.rotation.z = 0.35 - clap * 0.18;
          m.rig.rightArm.rotation.z = -0.35 + clap * 0.18;
        } else {
          m.rig.leftArm.rotation.x = -0.72 + Math.sin(elapsed * 0.7 + m.phase) * 0.03;
          m.rig.rightArm.rotation.x = -0.72 - Math.sin(elapsed * 0.7 + m.phase) * 0.03;
          m.rig.leftArm.rotation.z = 0.08;
          m.rig.rightArm.rotation.z = -0.08;
        }
      }
    }
  };

  const dispose = () => {
    if (videoTexture) {
      videoTexture.dispose();
      videoTexture = null;
    }
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    bounds: { minX: MIN_X, maxX: MAX_X, minZ: MIN_Z, maxZ: MAX_Z },
    auditoriumBounds: { minX: MIN_X + 1.5, maxX: MAX_X - 1.5, minZ: MIN_Z + 1.5, maxZ: LOBBY_DIVIDER_Z - 1.2 },
    dropoffPoint: { x: TX, z: -13.5 },
    entrancePoint: { x: TX, z: MAX_Z + 1.2 },
    portalPoint: { x: TX, z: LOBBY_DIVIDER_Z - 0.5 },
    screenCenter: { x: TX, y: SCREEN_CENTER_Y, z: SCREEN_Z },
    seats,
    seatRows: tierDefinitions.map((t) => ({ seatZ: t.seatZ, floorY: t.floorY })),
    weatherShelters,
    doorZone: {
      cx: TX,
      cz: MAX_Z,
      halfWidth: 3.6,
      ceilingY: 4.5,
      getOpenAmount: () => doorOpen,
    },
    setVideoElement,
    setPresentationState,
    setLightsDimmed,
    getFloorHeight,
    update,
    dispose,
  };
}
