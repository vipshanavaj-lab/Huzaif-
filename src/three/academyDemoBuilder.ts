import * as THREE from 'three';
import { AcademyChapterId } from '../types/game';

export interface DemoActionButton {
  id: string;
  labelEn: string;
  labelHi: string;
  done: boolean;
}

export interface AcademyDemoSnapshot {
  chapterId: AcademyChapterId;
  statusEn: string;
  statusHi: string;
  completedSteps: number;
  totalSteps: number;
  completed: boolean;
  actions: DemoActionButton[];
}

interface MovingPacket {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  speed: number;
  loop: boolean;
  colorHex: number;
}

function makeLabelPlate(
  text: string,
  accentHex: string,
  width = 2.0,
  height = 0.56
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#071022';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 54px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
}

function makeTubeBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material
): THREE.Mesh {
  const dist = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dist, 8), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    b.clone().sub(a).normalize()
  );
  return mesh;
}

export class AcademyDemoController {
  public readonly root: THREE.Group;
  public readonly interactables: THREE.Object3D[] = [];

  private activeChapter: AcademyChapterId = 'optimum';
  private stageGroup: THREE.Group;
  private pedestalRing: THREE.Mesh;
  private packets: MovingPacket[] = [];
  private packetPool: THREE.Mesh[] = [];
  private packetMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private packetGeo = new THREE.SphereGeometry(0.11, 10, 8);
  private readonly _pktFrom = new THREE.Vector3();
  private readonly _pktTo = new THREE.Vector3();

  // Per-chapter interactive state
  private optNodes = [false, false, false, false, false];
  private rlncState = { encoded: false, dropped: false, reconstructed: false, reconTimer: 0 };
  private mumpState = { singleChecked: false, meshPropagated: false, activePeer: -1 };
  private deramState = { allocated: false, balanced: false, retrieved: false, loads: [0.15, 0.15, 0.15, 0.15] };
  private deromState = { lookedUp: false, retrieved: false, verified: false, verifySpin: 0 };
  private memNodes = [false, false, false, false, false, false];

  // Dynamic visual references rebuilt when chapter switches
  private dynamicRefs: {
    optMeshes?: THREE.Mesh[];
    optLinks?: THREE.Mesh[];
    optHub?: THREE.Mesh;
    rlncSource?: THREE.Mesh[];
    rlncLinks?: THREE.Mesh[];
    rlncDest?: THREE.Mesh[];
    rlncRings?: THREE.Mesh[];
    mumpPeers?: THREE.Mesh[];
    mumpSlowLink?: THREE.Mesh;
    mumpMeshLinks?: THREE.Mesh[];
    deramBars?: THREE.Mesh[];
    deramNodes?: THREE.Mesh[];
    deramTerminal?: THREE.Mesh;
    deromVaults?: THREE.Mesh[];
    deromRecord?: THREE.Mesh;
    deromScanner?: THREE.Mesh;
    memNodeMeshes?: THREE.Mesh[];
    memBridgeLinks?: Array<{ a: number; b: number; mesh: THREE.Mesh }>;
    memCore?: THREE.Mesh;
  } = {};

  private onChangeListeners = new Set<() => void>();

  constructor(position: THREE.Vector3) {
    this.root = new THREE.Group();
    this.root.position.copy(position);

    // Circular sleek hardware demonstration plinth (no logos)
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.65,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.7, 0.24, 32), baseMat);
    base.position.y = 0.12;
    base.receiveShadow = true;
    base.castShadow = true;
    this.root.add(base);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    this.pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.06, 10, 48), ringMat);
    this.pedestalRing.rotation.x = Math.PI / 2;
    this.pedestalRing.position.y = 0.25;
    this.root.add(this.pedestalRing);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(3.25, 3.25, 0.04, 32),
      new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.3, metalness: 0.4 })
    );
    deck.position.y = 0.25;
    deck.receiveShadow = true;
    this.root.add(deck);

    this.stageGroup = new THREE.Group();
    this.stageGroup.position.y = 0.28;
    this.root.add(this.stageGroup);

    this.setChapter('optimum');
  }

  public subscribe(cb: () => void): () => void {
    this.onChangeListeners.add(cb);
    return () => {
      this.onChangeListeners.delete(cb);
    };
  }

  private notifyChange() {
    this.onChangeListeners.forEach((cb) => cb());
  }

  public getChapter(): AcademyChapterId {
    return this.activeChapter;
  }

  public resetCurrentChapterDemo() {
    switch (this.activeChapter) {
      case 'optimum':
        this.optNodes = [false, false, false, false, false];
        break;
      case 'rlnc':
        this.rlncState = { encoded: false, dropped: false, reconstructed: false, reconTimer: 0 };
        break;
      case 'mump2p':
        this.mumpState = { singleChecked: false, meshPropagated: false, activePeer: -1 };
        break;
      case 'deram':
        this.deramState = { allocated: false, balanced: false, retrieved: false, loads: [0.15, 0.15, 0.15, 0.15] };
        break;
      case 'derom':
        this.deromState = { lookedUp: false, retrieved: false, verified: false, verifySpin: 0 };
        break;
      case 'memory_layer':
        this.memNodes = [false, false, false, false, false, false];
        break;
    }
    this.rebuildStage();
    this.notifyChange();
  }

  public setChapter(chapterId: AcademyChapterId) {
    this.activeChapter = chapterId;
    const colors: Record<AcademyChapterId, number> = {
      optimum: 0x38bdf8,
      rlnc: 0x22d3ee,
      mump2p: 0xf59e0b,
      deram: 0x10b981,
      derom: 0xa855f7,
      memory_layer: 0x84cc16,
    };
    const mat = this.pedestalRing.material as THREE.MeshStandardMaterial;
    mat.color.setHex(colors[chapterId]);
    mat.emissive.setHex(colors[chapterId]);

    this.rebuildStage();
    this.notifyChange();
  }

  private clearStage() {
    this.interactables.length = 0;
    for (let i = 0; i < this.packets.length; i++) {
      const m = this.packets[i].mesh;
      this.stageGroup.remove(m);
      this.packetPool.push(m);
    }
    this.packets.length = 0;
    this.dynamicRefs = {};
    while (this.stageGroup.children.length > 0) {
      const child = this.stageGroup.children[0];
      this.stageGroup.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.geometry !== this.packetGeo) m.geometry.dispose();
          const materials = Array.isArray(m.material) ? m.material : [m.material];
          materials.forEach((mt) => {
            if (this.packetMatCache.get((mt as THREE.MeshBasicMaterial).color?.getHex?.() ?? -1) === mt) {
              return;
            }
            const std = mt as THREE.MeshBasicMaterial;
            if (std.map) std.map.dispose();
            mt.dispose();
          });
        }
      });
    }
  }

  private getPacketMaterial(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.packetMatCache.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.packetMatCache.set(colorHex, mat);
    }
    return mat;
  }

  private spawnPacket(from: THREE.Vector3, to: THREE.Vector3, colorHex: number, speed = 0.85, loop = false) {
    if (this.packets.length >= 24 && !loop) return;
    const mat = this.getPacketMaterial(colorHex);
    const mesh = this.packetPool.pop() ?? new THREE.Mesh(this.packetGeo, mat);
    mesh.material = mat;
    mesh.position.copy(from);
    this.stageGroup.add(mesh);
    this.packets.push({ mesh, from: from.clone(), to: to.clone(), t: 0, speed, loop, colorHex });
  }

  private rebuildStage() {
    this.clearStage();

    switch (this.activeChapter) {
      case 'optimum':
        this.buildOptimumStage();
        break;
      case 'rlnc':
        this.buildRlncStage();
        break;
      case 'mump2p':
        this.buildMump2pStage();
        break;
      case 'deram':
        this.buildDeramStage();
        break;
      case 'derom':
        this.buildDeromStage();
        break;
      case 'memory_layer':
        this.buildMemoryLayerStage();
        break;
    }
    this.syncStageVisuals();
  }

  private buildOptimumStage() {
    const names = ['RLNC', 'mump2p', 'DeRAM', 'DeROM', 'Memory Layer'];
    const colors = ['#22d3ee', '#f59e0b', '#10b981', '#a855f7', '#84cc16'];
    const hexes = [0x22d3ee, 0xf59e0b, 0x10b981, 0xa855f7, 0x84cc16];

    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.6,
    });
    const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), hubMat);
    hub.position.set(0, 1.35, 0);
    hub.userData.demoAction = 'opt_connect_all';
    this.stageGroup.add(hub);
    this.interactables.push(hub);

    const hubPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.55, 0.7, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    hubPedestal.position.y = 0.35;
    this.stageGroup.add(hubPedestal);

    const hubTitle = makeLabelPlate('OPTIMUM', '#38bdf8', 1.7, 0.46);
    hubTitle.position.set(0, 2.25, 0);
    hubTitle.rotation.y = Math.PI;
    this.stageGroup.add(hubTitle);

    const optMeshes: THREE.Mesh[] = [];
    const optLinks: THREE.Mesh[] = [];
    const centerPos = new THREE.Vector3(0, 1.1, 0);

    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const r = 2.25;
      const nx = Math.cos(ang) * r;
      const nz = Math.sin(ang) * r;

      // Mini computer desk + monitor representation
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.5, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
      );
      stand.position.set(nx, 0.25, nz);
      this.stageGroup.add(stand);

      const monitor = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.44, 0.14),
        new THREE.MeshStandardMaterial({
          color: hexes[i],
          emissive: hexes[i],
          emissiveIntensity: 0.3,
          roughness: 0.25,
        })
      );
      monitor.position.set(nx, 0.8, nz);
      monitor.lookAt(0, 0.8, 0);
      monitor.userData.demoAction = `opt_node_${i}`;
      this.stageGroup.add(monitor);
      this.interactables.push(monitor);
      optMeshes.push(monitor);

      const plate = makeLabelPlate(names[i], colors[i], 1.35, 0.38);
      plate.position.set(nx, 1.35, nz);
      plate.rotation.y = Math.PI;
      this.stageGroup.add(plate);

      const link = makeTubeBetween(
        centerPos,
        new THREE.Vector3(nx, 0.8, nz),
        0.04,
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: hexes[i], emissiveIntensity: 0.15 })
      );
      this.stageGroup.add(link);
      optLinks.push(link);
    }

    this.dynamicRefs.optHub = hub;
    this.dynamicRefs.optMeshes = optMeshes;
    this.dynamicRefs.optLinks = optLinks;
  }

  private buildRlncStage() {
    const title = makeLabelPlate('RLNC ENCODE & RECOVER', '#22d3ee', 2.4, 0.46);
    title.position.set(0, 2.35, 0);
    title.rotation.y = Math.PI;
    this.stageGroup.add(title);

    const rlncSource: THREE.Mesh[] = [];
    const rlncLinks: THREE.Mesh[] = [];
    const rlncDest: THREE.Mesh[] = [];
    const rlncRings: THREE.Mesh[] = [];

    // Left (Source Packets A, B, C at x = +2.1) -> Center Encoder -> Right (Dest at x = -2.1)
    [-0.75, 0, 0.75].forEach((zOff, i) => {
      const sBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 0.9 })
      );
      sBox.position.set(2.15, 0.75, zOff);
      sBox.userData.demoAction = 'rlnc_encode';
      this.stageGroup.add(sBox);
      this.interactables.push(sBox);
      rlncSource.push(sBox);

      const dBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x0f172a, emissiveIntensity: 0.2 })
      );
      dBox.position.set(-2.15, 0.75, zOff);
      dBox.userData.demoAction = 'rlnc_reconstruct';
      this.stageGroup.add(dBox);
      this.interactables.push(dBox);
      rlncDest.push(dBox);
    });

    // Encoder core in center
    const encRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.08, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 1.0 })
    );
    encRing.rotation.y = Math.PI / 2;
    encRing.position.set(0.4, 0.85, 0);
    encRing.userData.demoAction = 'rlnc_encode';
    this.stageGroup.add(encRing);
    this.interactables.push(encRing);
    rlncRings.push(encRing);

    // 4 Coded Transmission Paths from Encoder (x = 0.4) to Receiver (x = -2.0)
    [-1.05, -0.35, 0.35, 1.05].forEach((zOff, idx) => {
      const link = makeTubeBetween(
        new THREE.Vector3(0.4, 0.85, zOff * 0.45),
        new THREE.Vector3(-2.0, 0.75, zOff * 0.7),
        0.042,
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x22d3ee, emissiveIntensity: 0.2 })
      );
      link.userData.demoAction = idx === 1 ? 'rlnc_drop' : 'rlnc_encode';
      this.stageGroup.add(link);
      this.interactables.push(link);
      rlncLinks.push(link);
    });

    this.dynamicRefs.rlncSource = rlncSource;
    this.dynamicRefs.rlncLinks = rlncLinks;
    this.dynamicRefs.rlncDest = rlncDest;
    this.dynamicRefs.rlncRings = rlncRings;
  }

  private buildMump2pStage() {
    const title = makeLabelPlate('mump2p MESH ROUTING', '#f59e0b', 2.4, 0.46);
    title.position.set(0, 2.35, 0);
    title.rotation.y = Math.PI;
    this.stageGroup.add(title);

    // Low city blocks inside the mini network diorama
    const blockCoords: Array<[number, number, number]> = [
      [-1.1, -0.8, 0.6],
      [0.9, -0.9, 0.55],
      [0.0, 0.0, 0.8],
      [-0.8, 1.0, 0.5],
      [1.0, 0.9, 0.65],
    ];
    blockCoords.forEach(([bx, bz, bh]) => {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, bh, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 })
      );
      b.position.set(bx, bh * 0.5, bz);
      this.stageGroup.add(b);
    });

    const peerCoords: Array<[number, number]> = [
      [2.2, 0.0],
      [1.1, -1.65],
      [1.1, 1.65],
      [-0.6, -1.65],
      [-0.6, 1.65],
      [-2.2, 0.0],
    ];
    const mumpPeers: THREE.Mesh[] = [];
    peerCoords.forEach(([px, pz], idx) => {
      const peer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.72, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.4 })
      );
      peer.position.set(px, 0.36, pz);
      peer.userData.demoAction = `mump_peer_${idx}`;
      this.stageGroup.add(peer);
      this.interactables.push(peer);
      mumpPeers.push(peer);
    });

    // Single slow congested direct link (P0 -> P5 straight across)
    const slowLink = makeTubeBetween(
      new THREE.Vector3(peerCoords[0][0], 0.6, peerCoords[0][1]),
      new THREE.Vector3(peerCoords[5][0], 0.6, peerCoords[5][1]),
      0.045,
      new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0xef4444, emissiveIntensity: 0.25 })
    );
    slowLink.userData.demoAction = 'mump_direct';
    this.stageGroup.add(slowLink);
    this.interactables.push(slowLink);

    // Fast multi-peer mesh edges
    const edges: Array<[number, number]> = [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [1, 4],
      [2, 3],
      [3, 5],
      [4, 5],
    ];
    const mumpMeshLinks: THREE.Mesh[] = [];
    edges.forEach(([a, b]) => {
      const link = makeTubeBetween(
        new THREE.Vector3(peerCoords[a][0], 0.62, peerCoords[a][1]),
        new THREE.Vector3(peerCoords[b][0], 0.62, peerCoords[b][1]),
        0.036,
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x22d3ee, emissiveIntensity: 0.18 })
      );
      link.userData.demoAction = 'mump_mesh';
      this.stageGroup.add(link);
      this.interactables.push(link);
      mumpMeshLinks.push(link);
    });

    this.dynamicRefs.mumpPeers = mumpPeers;
    this.dynamicRefs.mumpSlowLink = slowLink;
    this.dynamicRefs.mumpMeshLinks = mumpMeshLinks;
  }

  private buildDeramStage() {
    const title = makeLabelPlate('DeRAM MEMORY LAB', '#10b981', 2.4, 0.46);
    title.position.set(0, 2.35, 0);
    title.rotation.y = Math.PI;
    this.stageGroup.add(title);

    const deramBars: THREE.Mesh[] = [];
    const deramNodes: THREE.Mesh[] = [];
    const nodePos: Array<[number, number]> = [
      [1.8, -1.2],
      [1.8, 1.2],
      [-1.8, -1.2],
      [-1.8, 1.2],
    ];

    const terminal = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.65, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.7 })
    );
    terminal.position.set(0, 0.35, 0);
    terminal.userData.demoAction = 'deram_alloc';
    this.stageGroup.add(terminal);
    this.interactables.push(terminal);

    nodePos.forEach(([nx, nz], idx) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 1.55, 0.65),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.55, transparent: true, opacity: 0.55 })
      );
      frame.position.set(nx, 0.78, nz);
      frame.userData.demoAction = idx === 0 ? 'deram_alloc' : 'deram_balance';
      this.stageGroup.add(frame);
      this.interactables.push(frame);
      deramNodes.push(frame);

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 1.35, 0.44),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 })
      );
      bar.position.set(nx, 0.75, nz);
      this.stageGroup.add(bar);
      deramBars.push(bar);

      const link = makeTubeBetween(
        new THREE.Vector3(0, 0.55, 0),
        new THREE.Vector3(nx, 0.55, nz),
        0.035,
        new THREE.MeshStandardMaterial({ color: 0x0f766e, emissive: 0x10b981, emissiveIntensity: 0.4 })
      );
      this.stageGroup.add(link);
    });

    this.dynamicRefs.deramBars = deramBars;
    this.dynamicRefs.deramNodes = deramNodes;
    this.dynamicRefs.deramTerminal = terminal;
  }

  private buildDeromStage() {
    const title = makeLabelPlate('DeROM DIGITAL ARCHIVE', '#a855f7', 2.4, 0.46);
    title.position.set(0, 2.35, 0);
    title.rotation.y = Math.PI;
    this.stageGroup.add(title);

    const deromVaults: THREE.Mesh[] = [];
    const vaultPos: Array<[number, number]> = [
      [1.85, -1.3],
      [1.85, 1.3],
      [-1.85, -1.3],
      [-1.85, 1.3],
    ];

    vaultPos.forEach(([vx, vz], idx) => {
      const vault = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.46, 1.25, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b0764, emissive: 0xa855f7, emissiveIntensity: 0.35, metalness: 0.65 })
      );
      vault.position.set(vx, 0.63, vz);
      vault.userData.demoAction = idx % 2 === 0 ? 'derom_lookup' : 'derom_retrieve';
      this.stageGroup.add(vault);
      this.interactables.push(vault);
      deromVaults.push(vault);

      const link = makeTubeBetween(
        new THREE.Vector3(0, 0.65, 0),
        new THREE.Vector3(vx, 0.65, vz),
        0.035,
        new THREE.MeshStandardMaterial({ color: 0x4c1d95, emissive: 0xa855f7, emissiveIntensity: 0.35 })
      );
      this.stageGroup.add(link);
    });

    // Central Immutable Read-Only Record Crystal
    const recordPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 0.45, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 })
    );
    recordPedestal.position.set(0, 0.22, 0);
    this.stageGroup.add(recordPedestal);

    const record = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.72, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0xa855f7, emissiveIntensity: 0.25 })
    );
    record.position.set(0, 0.95, 0);
    record.userData.demoAction = 'derom_verify';
    this.stageGroup.add(record);
    this.interactables.push(record);

    const scanner = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.05, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.0 })
    );
    scanner.rotation.x = Math.PI / 2;
    scanner.position.set(0, 0.95, 0);
    scanner.visible = false;
    this.stageGroup.add(scanner);

    this.dynamicRefs.deromVaults = deromVaults;
    this.dynamicRefs.deromRecord = record;
    this.dynamicRefs.deromScanner = scanner;
  }

  private buildMemoryLayerStage() {
    const title = makeLabelPlate('Memory Layer NETWORK', '#84cc16', 2.4, 0.46);
    title.position.set(0, 2.35, 0);
    title.rotation.y = Math.PI;
    this.stageGroup.add(title);

    const memCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x84cc16, emissiveIntensity: 0.25, wireframe: false })
    );
    memCore.position.set(0, 1.1, 0);
    memCore.userData.demoAction = 'mem_activate_all';
    this.stageGroup.add(memCore);
    this.interactables.push(memCore);

    const memNodeMeshes: THREE.Mesh[] = [];
    const nodeVectors: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const nx = Math.cos(ang) * 2.15;
      const nz = Math.sin(ang) * 2.15;
      const pos = new THREE.Vector3(nx, 0.78, nz);
      nodeVectors.push(pos);

      const node = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x84cc16, emissiveIntensity: 0.15, roughness: 0.3 })
      );
      node.position.copy(pos);
      node.userData.demoAction = `mem_node_${i}`;
      this.stageGroup.add(node);
      this.interactables.push(node);
      memNodeMeshes.push(node);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.38, 0.38, 10),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
      );
      plinth.position.set(nx, 0.19, nz);
      this.stageGroup.add(plinth);
    }

    const memBridgeLinks: Array<{ a: number; b: number; mesh: THREE.Mesh }> = [];
    for (let i = 0; i < 6; i++) {
      const next = (i + 1) % 6;
      const opp = (i + 3) % 6;
      const ringMesh = makeTubeBetween(
        nodeVectors[i],
        nodeVectors[next],
        0.032,
        new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x84cc16, emissiveIntensity: 0.1 })
      );
      this.stageGroup.add(ringMesh);
      memBridgeLinks.push({ a: i, b: next, mesh: ringMesh });

      if (i < 3) {
        const crossMesh = makeTubeBetween(
          nodeVectors[i],
          nodeVectors[opp],
          0.028,
          new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x22d3ee, emissiveIntensity: 0.1 })
        );
        this.stageGroup.add(crossMesh);
        memBridgeLinks.push({ a: i, b: opp, mesh: crossMesh });
      }
    }

    this.dynamicRefs.memCore = memCore;
    this.dynamicRefs.memNodeMeshes = memNodeMeshes;
    this.dynamicRefs.memBridgeLinks = memBridgeLinks;
  }

  private syncStageVisuals() {
    if (this.activeChapter === 'optimum' && this.dynamicRefs.optMeshes && this.dynamicRefs.optLinks) {
      const hexes = [0x22d3ee, 0xf59e0b, 0x10b981, 0xa855f7, 0x84cc16];
      const activeCount = this.optNodes.filter(Boolean).length;
      this.dynamicRefs.optMeshes.forEach((m, i) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        const on = this.optNodes[i];
        mat.emissiveIntensity = on ? 1.35 : 0.25;
        mat.color.setHex(on ? hexes[i] : 0x334155);
      });
      this.dynamicRefs.optLinks.forEach((l, i) => {
        const mat = l.material as THREE.MeshStandardMaterial;
        const on = this.optNodes[i];
        mat.color.setHex(on ? hexes[i] : 0x334155);
        mat.emissiveIntensity = on ? 1.15 : 0.12;
      });
      if (this.dynamicRefs.optHub) {
        const hm = this.dynamicRefs.optHub.material as THREE.MeshStandardMaterial;
        hm.emissiveIntensity = 0.6 + activeCount * 0.25;
      }
    }

    if (this.activeChapter === 'rlnc' && this.dynamicRefs.rlncLinks && this.dynamicRefs.rlncDest) {
      this.dynamicRefs.rlncLinks.forEach((link, idx) => {
        const mat = link.material as THREE.MeshStandardMaterial;
        if (this.rlncState.dropped && idx === 1) {
          mat.color.setHex(0xef4444);
          mat.emissive.setHex(0xef4444);
          mat.emissiveIntensity = 1.1;
        } else if (this.rlncState.encoded) {
          mat.color.setHex(0x22d3ee);
          mat.emissive.setHex(0x22d3ee);
          mat.emissiveIntensity = 1.05;
        } else {
          mat.color.setHex(0x334155);
          mat.emissive.setHex(0x22d3ee);
          mat.emissiveIntensity = 0.18;
        }
      });

      this.dynamicRefs.rlncDest.forEach((dBox) => {
        const mat = dBox.material as THREE.MeshStandardMaterial;
        if (this.rlncState.reconstructed) {
          mat.color.setHex(0x10b981);
          mat.emissive.setHex(0x10b981);
          mat.emissiveIntensity = 1.25;
        } else {
          mat.color.setHex(0x334155);
          mat.emissive.setHex(0x0f172a);
          mat.emissiveIntensity = 0.2;
        }
      });
    }

    if (this.activeChapter === 'mump2p' && this.dynamicRefs.mumpSlowLink && this.dynamicRefs.mumpMeshLinks) {
      const sm = this.dynamicRefs.mumpSlowLink.material as THREE.MeshStandardMaterial;
      sm.emissiveIntensity = this.mumpState.singleChecked ? 1.2 : 0.25;
      this.dynamicRefs.mumpMeshLinks.forEach((l) => {
        const mat = l.material as THREE.MeshStandardMaterial;
        mat.color.setHex(this.mumpState.meshPropagated ? 0x22d3ee : 0x334155);
        mat.emissiveIntensity = this.mumpState.meshPropagated ? 1.15 : 0.18;
      });
      this.dynamicRefs.mumpPeers?.forEach((p, i) => {
        const mat = p.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = this.mumpState.meshPropagated || this.mumpState.activePeer === i ? 1.3 : 0.35;
      });
    }

    if (this.activeChapter === 'deram' && this.dynamicRefs.deramBars) {
      this.dynamicRefs.deramBars.forEach((bar, i) => {
        const load = THREE.MathUtils.clamp(this.deramState.loads[i], 0.12, 1.0);
        bar.scale.y = load;
        bar.position.y = 0.1 + (1.35 * load) * 0.5;
        const mat = bar.material as THREE.MeshStandardMaterial;
        if (load > 0.78) {
          mat.color.setHex(0xf59e0b);
          mat.emissive.setHex(0xf59e0b);
        } else {
          mat.color.setHex(0x10b981);
          mat.emissive.setHex(0x10b981);
        }
        mat.emissiveIntensity = this.deramState.retrieved ? 1.45 : 0.9;
      });
    }

    if (this.activeChapter === 'derom' && this.dynamicRefs.deromVaults && this.dynamicRefs.deromRecord) {
      this.dynamicRefs.deromVaults.forEach((v) => {
        const mat = v.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = this.deromState.lookedUp ? 1.2 : 0.35;
      });
      const recMat = this.dynamicRefs.deromRecord.material as THREE.MeshStandardMaterial;
      if (this.deromState.verified) {
        recMat.color.setHex(0x10b981);
        recMat.emissive.setHex(0x10b981);
        recMat.emissiveIntensity = 1.25;
      } else if (this.deromState.retrieved) {
        recMat.color.setHex(0xa855f7);
        recMat.emissive.setHex(0xa855f7);
        recMat.emissiveIntensity = 1.0;
      } else {
        recMat.color.setHex(0x475569);
        recMat.emissive.setHex(0xa855f7);
        recMat.emissiveIntensity = 0.25;
      }
      if (this.dynamicRefs.deromScanner) {
        this.dynamicRefs.deromScanner.visible = this.deromState.verified;
      }
    }

    if (this.activeChapter === 'memory_layer' && this.dynamicRefs.memNodeMeshes && this.dynamicRefs.memBridgeLinks) {
      const onlineCount = this.memNodes.filter(Boolean).length;
      this.dynamicRefs.memNodeMeshes.forEach((m, i) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        const on = this.memNodes[i];
        mat.color.setHex(on ? 0x84cc16 : 0x334155);
        mat.emissiveIntensity = on ? 1.3 : 0.15;
      });
      this.dynamicRefs.memBridgeLinks.forEach((b) => {
        const mat = b.mesh.material as THREE.MeshStandardMaterial;
        const on = this.memNodes[b.a] && this.memNodes[b.b];
        mat.color.setHex(on ? 0x84cc16 : 0x1e293b);
        mat.emissiveIntensity = on ? 1.2 : 0.1;
      });
      if (this.dynamicRefs.memCore) {
        const cm = this.dynamicRefs.memCore.material as THREE.MeshStandardMaterial;
        cm.color.setHex(onlineCount === 6 ? 0x84cc16 : 0x334155);
        cm.emissiveIntensity = 0.25 + onlineCount * 0.22;
      }
    }
  }

  public triggerAction(actionId: string) {
    if (this.activeChapter === 'optimum') {
      if (actionId === 'opt_connect_all') {
        this.optNodes = [true, true, true, true, true];
      } else if (actionId.startsWith('opt_node_')) {
        const idx = Number(actionId.replace('opt_node_', ''));
        if (!Number.isNaN(idx) && idx >= 0 && idx < 5) {
          this.optNodes[idx] = true;
          const ang = (idx / 5) * Math.PI * 2 - Math.PI / 2;
          const from = new THREE.Vector3(Math.cos(ang) * 2.25, 0.85, Math.sin(ang) * 2.25);
          this.spawnPacket(from, new THREE.Vector3(0, 1.15, 0), 0x38bdf8, 0.9, false);
        }
      }
    } else if (this.activeChapter === 'rlnc') {
      if (actionId === 'rlnc_encode') {
        this.rlncState.encoded = true;
        [-0.75, 0, 0.75].forEach((zOff) => {
          this.spawnPacket(
            new THREE.Vector3(2.1, 0.75, zOff),
            new THREE.Vector3(0.4, 0.85, zOff * 0.4),
            0x22d3ee,
            1.15
          );
        });
        [-1.05, -0.35, 0.35, 1.05].forEach((zOff, i) => {
          if (this.rlncState.dropped && i === 1) return;
          this.spawnPacket(
            new THREE.Vector3(0.4, 0.85, zOff * 0.45),
            new THREE.Vector3(-2.0, 0.75, zOff * 0.7),
            0x8b5cf6,
            0.9
          );
        });
      } else if (actionId === 'rlnc_drop') {
        this.rlncState.encoded = true;
        this.rlncState.dropped = true;
        this.spawnPacket(
          new THREE.Vector3(0.4, 0.85, -0.15),
          new THREE.Vector3(-0.8, 0.8, -0.25),
          0xef4444,
          1.2
        );
      } else if (actionId === 'rlnc_reconstruct') {
        this.rlncState.encoded = true;
        this.rlncState.dropped = true;
        this.rlncState.reconstructed = true;
        [-1.05, 0.35, 1.05].forEach((zOff) => {
          this.spawnPacket(
            new THREE.Vector3(0.4, 0.85, zOff * 0.45),
            new THREE.Vector3(-2.0, 0.75, zOff * 0.7),
            0x10b981,
            1.1
          );
        });
      }
    } else if (this.activeChapter === 'mump2p') {
      if (actionId === 'mump_direct') {
        this.mumpState.singleChecked = true;
        this.spawnPacket(new THREE.Vector3(2.2, 0.65, 0), new THREE.Vector3(-2.2, 0.65, 0), 0xef4444, 0.38);
      } else if (actionId === 'mump_mesh' || actionId.startsWith('mump_peer_')) {
        if (actionId.startsWith('mump_peer_')) {
          this.mumpState.activePeer = Number(actionId.replace('mump_peer_', ''));
        }
        this.mumpState.meshPropagated = true;
        this.spawnPacket(new THREE.Vector3(2.2, 0.65, 0), new THREE.Vector3(1.1, 0.65, -1.65), 0x22d3ee, 1.25);
        this.spawnPacket(new THREE.Vector3(2.2, 0.65, 0), new THREE.Vector3(1.1, 0.65, 1.65), 0xf59e0b, 1.25);
        this.spawnPacket(new THREE.Vector3(1.1, 0.65, -1.65), new THREE.Vector3(-0.6, 0.65, -1.65), 0x22d3ee, 1.05);
        this.spawnPacket(new THREE.Vector3(1.1, 0.65, 1.65), new THREE.Vector3(-0.6, 0.65, 1.65), 0xf59e0b, 1.05);
        this.spawnPacket(new THREE.Vector3(-0.6, 0.65, -1.65), new THREE.Vector3(-2.2, 0.65, 0), 0x10b981, 0.95);
        this.spawnPacket(new THREE.Vector3(-0.6, 0.65, 1.65), new THREE.Vector3(-2.2, 0.65, 0), 0x10b981, 0.95);
      }
    } else if (this.activeChapter === 'deram') {
      if (actionId === 'deram_alloc') {
        this.deramState.allocated = true;
        this.deramState.balanced = false;
        this.deramState.loads = [0.95, 0.45, 0.25, 0.2];
        this.spawnPacket(new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(1.8, 0.8, -1.2), 0xf59e0b, 1.15);
      } else if (actionId === 'deram_balance') {
        this.deramState.allocated = true;
        this.deramState.balanced = true;
        this.deramState.loads = [0.5, 0.48, 0.52, 0.5];
        [
          [1.8, -1.2],
          [1.8, 1.2],
          [-1.8, -1.2],
          [-1.8, 1.2],
        ].forEach(([nx, nz]) => {
          this.spawnPacket(new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(nx, 0.7, nz), 0x10b981, 1.0);
        });
      } else if (actionId === 'deram_retrieve') {
        this.deramState.allocated = true;
        this.deramState.retrieved = true;
        [
          [1.8, -1.2],
          [1.8, 1.2],
          [-1.8, -1.2],
          [-1.8, 1.2],
        ].forEach(([nx, nz]) => {
          this.spawnPacket(new THREE.Vector3(nx, 0.7, nz), new THREE.Vector3(0, 0.6, 0), 0x38bdf8, 1.25);
        });
      }
    } else if (this.activeChapter === 'derom') {
      if (actionId === 'derom_lookup') {
        this.deromState.lookedUp = true;
        this.spawnPacket(new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(1.85, 0.7, -1.3), 0xa855f7, 1.15);
        this.spawnPacket(new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(-1.85, 0.7, 1.3), 0xa855f7, 1.15);
      } else if (actionId === 'derom_retrieve') {
        this.deromState.lookedUp = true;
        this.deromState.retrieved = true;
        [
          [1.85, -1.3],
          [1.85, 1.3],
          [-1.85, -1.3],
          [-1.85, 1.3],
        ].forEach(([vx, vz]) => {
          this.spawnPacket(new THREE.Vector3(vx, 0.7, vz), new THREE.Vector3(0, 0.9, 0), 0x38bdf8, 1.1);
        });
      } else if (actionId === 'derom_verify') {
        this.deromState.lookedUp = true;
        this.deromState.retrieved = true;
        this.deromState.verified = true;
      }
    } else if (this.activeChapter === 'memory_layer') {
      if (actionId === 'mem_activate_all') {
        this.memNodes = [true, true, true, true, true, true];
      } else if (actionId === 'mem_activate_next') {
        const nextIdx = this.memNodes.findIndex((x) => !x);
        if (nextIdx >= 0) {
          this.memNodes[nextIdx] = true;
          const ang = (nextIdx / 6) * Math.PI * 2;
          this.spawnPacket(
            new THREE.Vector3(0, 1.0, 0),
            new THREE.Vector3(Math.cos(ang) * 2.15, 0.8, Math.sin(ang) * 2.15),
            0x84cc16,
            1.15
          );
        }
      } else if (actionId.startsWith('mem_node_')) {
        const idx = Number(actionId.replace('mem_node_', ''));
        if (!Number.isNaN(idx) && idx >= 0 && idx < 6) {
          this.memNodes[idx] = true;
          const ang = (idx / 6) * Math.PI * 2;
          this.spawnPacket(
            new THREE.Vector3(0, 1.0, 0),
            new THREE.Vector3(Math.cos(ang) * 2.15, 0.8, Math.sin(ang) * 2.15),
            0x84cc16,
            1.15
          );
        }
      }
    }

    this.syncStageVisuals();
    this.notifyChange();
  }

  /**
   * Automatically synchronizes the 3D demonstration pedestal with Prof. Muriel Médard's current
   * spoken lesson step so students hear the initial explanation before each practical demo begins.
   */
  public syncToTeachingStep(chapterId: AcademyChapterId, segmentIdx: number) {
    if (this.activeChapter !== chapterId || segmentIdx <= 0) {
      this.setChapter(chapterId);
    }

    if (chapterId === 'optimum') {
      if (segmentIdx <= 0) {
        // Conceptual intro while Prof. Muriel Médard explains Optimum before practical linking starts
        return;
      } else if (segmentIdx === 1) {
        this.optNodes = [true, false, false, false, false];
        this.triggerAction('opt_node_0');
      } else if (segmentIdx === 2) {
        this.optNodes = [true, true, false, false, false];
        this.triggerAction('opt_node_1');
      } else if (segmentIdx === 3) {
        this.optNodes = [true, true, true, true, false];
        this.triggerAction('opt_node_2');
        this.triggerAction('opt_node_3');
      } else {
        this.triggerAction('opt_connect_all');
      }
      return;
    }

    if (chapterId === 'rlnc') {
      if (segmentIdx <= 0) {
        this.rlncState = { encoded: false, dropped: false, reconstructed: false, reconTimer: 0 };
        this.spawnPacket(new THREE.Vector3(2.1, 0.75, -0.75), new THREE.Vector3(0.4, 0.85, -0.3), 0x22d3ee, 0.75);
        this.spawnPacket(new THREE.Vector3(2.1, 0.75, 0.75), new THREE.Vector3(0.4, 0.85, 0.3), 0x22d3ee, 0.75);
      } else if (segmentIdx === 1) {
        this.rlncState = { encoded: true, dropped: false, reconstructed: false, reconTimer: 0 };
        this.triggerAction('rlnc_encode');
      } else if (segmentIdx === 2) {
        this.triggerAction('rlnc_drop');
      } else {
        this.triggerAction('rlnc_reconstruct');
      }
      this.syncStageVisuals();
      this.notifyChange();
      return;
    }

    if (chapterId === 'mump2p') {
      if (segmentIdx <= 0) {
        this.mumpState = { singleChecked: false, meshPropagated: false, activePeer: -1 };
      } else if (segmentIdx === 1) {
        this.mumpState = { singleChecked: true, meshPropagated: false, activePeer: -1 };
        this.triggerAction('mump_direct');
      } else if (segmentIdx === 2) {
        this.mumpState = { singleChecked: true, meshPropagated: true, activePeer: 0 };
        this.triggerAction('mump_mesh');
      } else {
        this.mumpState = { singleChecked: true, meshPropagated: true, activePeer: 2 };
        this.triggerAction('mump_mesh');
      }
      this.syncStageVisuals();
      this.notifyChange();
      return;
    }

    if (chapterId === 'deram') {
      if (segmentIdx <= 0) {
        this.deramState = { allocated: false, balanced: false, retrieved: false, loads: [0.35, 0.35, 0.35, 0.35] };
      } else if (segmentIdx === 1) {
        this.deramState = { allocated: true, balanced: false, retrieved: false, loads: [0.95, 0.4, 0.25, 0.2] };
        this.triggerAction('deram_alloc');
      } else if (segmentIdx === 2) {
        this.triggerAction('deram_balance');
      } else {
        this.deramState.balanced = true;
        this.deramState.loads = [0.5, 0.48, 0.52, 0.5];
        this.triggerAction('deram_retrieve');
      }
      this.syncStageVisuals();
      this.notifyChange();
      return;
    }

    if (chapterId === 'derom') {
      if (segmentIdx <= 0) {
        this.deromState = { lookedUp: false, retrieved: false, verified: false, verifySpin: 0 };
      } else if (segmentIdx === 1) {
        this.triggerAction('derom_lookup');
      } else if (segmentIdx === 2) {
        this.triggerAction('derom_retrieve');
      } else {
        this.triggerAction('derom_verify');
      }
      this.syncStageVisuals();
      this.notifyChange();
      return;
    }

    if (chapterId === 'memory_layer') {
      if (segmentIdx <= 0) {
        this.memNodes = [false, false, false, false, false, false];
      } else if (segmentIdx === 1) {
        this.memNodes = [true, true, false, false, false, false];
        this.triggerAction('mem_node_1');
      } else if (segmentIdx === 2) {
        this.memNodes = [true, true, true, true, false, false];
        this.triggerAction('mem_node_3');
      } else {
        this.triggerAction('mem_activate_all');
      }
      this.syncStageVisuals();
      this.notifyChange();
    }
  }

  public getSnapshot(): AcademyDemoSnapshot {
    switch (this.activeChapter) {
      case 'optimum': {
        const count = this.optNodes.filter(Boolean).length;
        return {
          chapterId: 'optimum',
          statusEn: `${count} / 5 Optimum subsystems linked`,
          statusHi: `${count} / 5 ऑप्टिमम घटक जुड़े हुए`,
          completedSteps: count,
          totalSteps: 5,
          completed: count === 5,
          actions: [
            { id: 'opt_node_0', labelEn: 'Link RLNC', labelHi: 'RLNC जोड़ें', done: this.optNodes[0] },
            { id: 'opt_node_1', labelEn: 'Link mump2p', labelHi: 'mump2p जोड़ें', done: this.optNodes[1] },
            { id: 'opt_node_2', labelEn: 'Link DeRAM', labelHi: 'DeRAM जोड़ें', done: this.optNodes[2] },
            { id: 'opt_node_3', labelEn: 'Link DeROM', labelHi: 'DeROM जोड़ें', done: this.optNodes[3] },
            { id: 'opt_node_4', labelEn: 'Link Memory Layer', labelHi: 'Memory Layer जोड़ें', done: this.optNodes[4] },
          ],
        };
      }
      case 'rlnc': {
        const doneCount =
          (this.rlncState.encoded ? 1 : 0) +
          (this.rlncState.dropped ? 1 : 0) +
          (this.rlncState.reconstructed ? 1 : 0);
        return {
          chapterId: 'rlnc',
          statusEn: this.rlncState.reconstructed
            ? 'Original data reconstructed even with a lost link!'
            : this.rlncState.dropped
            ? '1 network link dropped — coded packets still arrive'
            : this.rlncState.encoded
            ? 'Linear coded packets streaming across 4 links'
            : 'Start by encoding source packets A, B, C',
          statusHi: this.rlncState.reconstructed
            ? 'एक लिंक खोने के बावजूद मूल डेटा सफलतापूर्वक रिकवर हुआ!'
            : this.rlncState.dropped
            ? 'एक नेटवर्क लिंक गिरा — बाकी कोडेड पैकेट पहुंच रहे हैं'
            : this.rlncState.encoded
            ? 'कोडेड पैकेट 4 रास्तों पर भेजे जा रहे हैं'
            : 'मूल पैकेट A, B, C को कोड करके शुरू करें',
          completedSteps: doneCount,
          totalSteps: 3,
          completed: doneCount === 3,
          actions: [
            { id: 'rlnc_encode', labelEn: '1. Encode Packets', labelHi: '1. पैकेट कोड करें', done: this.rlncState.encoded },
            { id: 'rlnc_drop', labelEn: '2. Simulate Loss', labelHi: '2. लिंक लॉस दिखाएँ', done: this.rlncState.dropped },
            { id: 'rlnc_reconstruct', labelEn: '3. Reconstruct Data', labelHi: '3. डेटा रिकवर करें', done: this.rlncState.reconstructed },
          ],
        };
      }
      case 'mump2p': {
        const doneCount =
          (this.mumpState.singleChecked ? 1 : 0) + (this.mumpState.meshPropagated ? 1 : 0);
        return {
          chapterId: 'mump2p',
          statusEn: this.mumpState.meshPropagated
            ? 'Multi-peer mesh propagation active across city peers'
            : this.mumpState.singleChecked
            ? 'Single bottleneck route tested — now try Multi-Peer Propagation'
            : 'Compare a single route against multi-peer propagation',
          statusHi: this.mumpState.meshPropagated
            ? 'शहर के सभी पीयर्स पर मल्टी-पीयर प्रसार सक्रिय'
            : this.mumpState.singleChecked
            ? 'सिंगल रास्ता जांचा — अब मल्टी-पीयर प्रसार चलाएँ'
            : 'सिंगल रास्ते की तुलना मल्टी-पीयर प्रसार से करें',
          completedSteps: doneCount,
          totalSteps: 2,
          completed: doneCount === 2,
          actions: [
            { id: 'mump_direct', labelEn: '1. Test Single Route', labelHi: '1. सिंगल रास्ता जांचें', done: this.mumpState.singleChecked },
            { id: 'mump_mesh', labelEn: '2. Run mump2p Propagation', labelHi: '2. मल्टी-पीयर प्रसार चलाएँ', done: this.mumpState.meshPropagated },
          ],
        };
      }
      case 'deram': {
        const doneCount =
          (this.deramState.allocated ? 1 : 0) +
          (this.deramState.balanced ? 1 : 0) +
          (this.deramState.retrieved ? 1 : 0);
        return {
          chapterId: 'deram',
          statusEn: this.deramState.retrieved
            ? 'Working memory balanced & retrieved across 4 DeRAM nodes'
            : this.deramState.balanced
            ? 'Workload balanced across nodes — run Retrieval Request'
            : this.deramState.allocated
            ? 'Node 1 overloaded! Balance workload across all nodes'
            : 'Allocate active workload to the virtual DeRAM lab',
          statusHi: this.deramState.retrieved
            ? 'सभी 4 डी-रैम नोड्स से मेमोरी संतुलित और प्राप्त हुई'
            : this.deramState.balanced
            ? 'वर्कलोड संतुलित — अब मेमोरी रिक्वेस्ट भेजें'
            : this.deramState.allocated
            ? 'नोड 1 पर अधिक भार है! सभी नोड्स में बांटें'
            : 'वर्चुअल डी-रैम लैब में सक्रिय वर्कलोड आवंटित करें',
          completedSteps: doneCount,
          totalSteps: 3,
          completed: doneCount === 3,
          actions: [
            { id: 'deram_alloc', labelEn: '1. Allocate Memory', labelHi: '1. मेमोरी आवंटित करें', done: this.deramState.allocated },
            { id: 'deram_balance', labelEn: '2. Balance Nodes', labelHi: '2. नोड्स संतुलित करें', done: this.deramState.balanced },
            { id: 'deram_retrieve', labelEn: '3. Retrieve Request', labelHi: '3. डेटा वापस मंगाएँ', done: this.deramState.retrieved },
          ],
        };
      }
      case 'derom': {
        const doneCount =
          (this.deromState.lookedUp ? 1 : 0) +
          (this.deromState.retrieved ? 1 : 0) +
          (this.deromState.verified ? 1 : 0);
        return {
          chapterId: 'derom',
          statusEn: this.deromState.verified
            ? 'Read-only archival record verified across DeROM vaults!'
            : this.deromState.retrieved
            ? 'Read-only shards assembled — verify record integrity'
            : this.deromState.lookedUp
            ? 'Archive index located — retrieve read-only record'
            : 'Search the decentralized archive index to locate a record',
          statusHi: this.deromState.verified
            ? 'डी-रोम वॉल्ट से रीड-ओनली रिकॉर्ड सफलतापूर्वक सत्यापित!'
            : this.deromState.retrieved
            ? 'रीड-ओनली टुकड़े मिले — अब रिकॉर्ड सत्यापित करें'
            : this.deromState.lookedUp
            ? 'आर्काइव इंडेक्स मिला — रीड-ओनली रिकॉर्ड मंगाएँ'
            : 'रिकॉर्ड खोजने के लिए आर्काइव इंडेक्स देखें',
          completedSteps: doneCount,
          totalSteps: 3,
          completed: doneCount === 3,
          actions: [
            { id: 'derom_lookup', labelEn: '1. Archive Lookup', labelHi: '1. आर्काइव खोजें', done: this.deromState.lookedUp },
            { id: 'derom_retrieve', labelEn: '2. Read-Only Fetch', labelHi: '2. रीड-ओनली मंगाएँ', done: this.deromState.retrieved },
            { id: 'derom_verify', labelEn: '3. Verify Integrity', labelHi: '3. सत्यापन करें', done: this.deromState.verified },
          ],
        };
      }
      case 'memory_layer': {
        const online = this.memNodes.filter(Boolean).length;
        return {
          chapterId: 'memory_layer',
          statusEn:
            online === 6
              ? 'All 6 Memory Layer infrastructure nodes online!'
              : `${online} / 6 infrastructure nodes activated — tap 3D nodes or button`,
          statusHi:
            online === 6
              ? 'सभी 6 मेमोरी लेयर नोड्स ऑनलाइन और जुड़े हुए हैं!'
              : `${online} / 6 नोड्स सक्रिय — बाकी नोड्स चालू करें`,
          completedSteps: online,
          totalSteps: 6,
          completed: online === 6,
          actions: [
            { id: 'mem_activate_next', labelEn: `Activate Next Node (${online}/6)`, labelHi: `अगला नोड चालू करें (${online}/6)`, done: online === 6 },
            { id: 'mem_activate_all', labelEn: 'Bring Full Network Online', labelHi: 'पूरा नेटवर्क ऑनलाइन करें', done: online === 6 },
          ],
        };
      }
    }
  }

  public update(dt: number, elapsed: number) {
    // Animate hub / core rotations
    if (this.dynamicRefs.optHub) {
      this.dynamicRefs.optHub.rotation.y += dt * 1.1;
      this.dynamicRefs.optHub.position.y = 1.35 + Math.sin(elapsed * 2.4) * 0.08;
    }
    if (this.dynamicRefs.rlncRings) {
      this.dynamicRefs.rlncRings.forEach((r) => {
        r.rotation.x += dt * 1.4;
      });
    }
    if (this.dynamicRefs.rlncSource) {
      this.dynamicRefs.rlncSource.forEach((b, i) => {
        b.rotation.y += dt * (0.9 + i * 0.2);
      });
    }
    if (this.dynamicRefs.deromRecord && this.deromState.verified) {
      this.dynamicRefs.deromRecord.rotation.y += dt * 1.1;
    }
    if (this.dynamicRefs.deromScanner && this.deromState.verified) {
      this.dynamicRefs.deromScanner.position.y = 0.95 + Math.sin(elapsed * 3.8) * 0.34;
    }
    if (this.dynamicRefs.memCore) {
      this.dynamicRefs.memCore.rotation.y += dt * 0.8;
      this.dynamicRefs.memCore.rotation.x += dt * 0.35;
    }

    // Periodic ambient packet flow for active stages so Prof. Muriel Médard demonstrates live movement
    if (this.activeChapter === 'optimum' && Math.random() < dt * 2.4) {
      let count = 0;
      for (let i = 0; i < this.optNodes.length; i++) if (this.optNodes[i]) count++;
      if (count > 0) {
        let pick = Math.floor(Math.random() * count);
        let idx = 0;
        for (let i = 0; i < this.optNodes.length; i++) {
          if (this.optNodes[i]) {
            if (pick === 0) {
              idx = i;
              break;
            }
            pick--;
          }
        }
        const ang = (idx / 5) * Math.PI * 2 - Math.PI / 2;
        this._pktFrom.set(Math.cos(ang) * 2.25, 0.85, Math.sin(ang) * 2.25);
        this._pktTo.set(0, 1.15, 0);
        this.spawnPacket(this._pktFrom, this._pktTo, 0x38bdf8, 0.95);
      }
    } else if (this.activeChapter === 'rlnc' && this.rlncState.encoded && Math.random() < dt * 2.2) {
      const paths = [-1.05, -0.35, 0.35, 1.05];
      const idx = Math.floor(Math.random() * paths.length);
      const zOff = paths[idx];
      if (this.rlncState.dropped && idx === 1) {
        this._pktFrom.set(0.4, 0.85, -0.15);
        this._pktTo.set(-0.7, 0.8, -0.25);
        this.spawnPacket(this._pktFrom, this._pktTo, 0xef4444, 1.1);
      } else {
        this._pktFrom.set(0.4, 0.85, zOff * 0.45);
        this._pktTo.set(-2.0, 0.75, zOff * 0.7);
        this.spawnPacket(
          this._pktFrom,
          this._pktTo,
          this.rlncState.reconstructed ? 0x10b981 : 0x8b5cf6,
          0.95
        );
      }
    } else if (this.activeChapter === 'mump2p' && Math.random() < dt * 2.2) {
      if (this.mumpState.meshPropagated) {
        this._pktFrom.set(2.2, 0.65, 0);
        this._pktTo.set(1.1, 0.65, -1.65);
        this.spawnPacket(this._pktFrom, this._pktTo, 0x22d3ee, 1.25);
        this._pktTo.set(1.1, 0.65, 1.65);
        this.spawnPacket(this._pktFrom, this._pktTo, 0xf59e0b, 1.25);
        this._pktFrom.set(1.1, 0.65, -1.65);
        this._pktTo.set(-2.2, 0.65, 0);
        this.spawnPacket(this._pktFrom, this._pktTo, 0x10b981, 0.95);
      } else if (this.mumpState.singleChecked) {
        this._pktFrom.set(2.2, 0.65, 0);
        this._pktTo.set(-2.2, 0.65, 0);
        this.spawnPacket(this._pktFrom, this._pktTo, 0xef4444, 0.45);
      }
    } else if (this.activeChapter === 'deram' && this.deramState.allocated && Math.random() < dt * 2.0) {
      const coords = [
        [1.8, -1.2],
        [1.8, 1.2],
        [-1.8, -1.2],
        [-1.8, 1.2],
      ];
      const [nx, nz] = coords[Math.floor(Math.random() * coords.length)];
      if (this.deramState.retrieved) {
        this._pktFrom.set(nx, 0.7, nz);
        this._pktTo.set(0, 0.6, 0);
        this.spawnPacket(this._pktFrom, this._pktTo, 0x38bdf8, 1.15);
      } else {
        this._pktFrom.set(0, 0.6, 0);
        this._pktTo.set(nx, 0.7, nz);
        this.spawnPacket(
          this._pktFrom,
          this._pktTo,
          this.deramState.balanced ? 0x10b981 : 0xf59e0b,
          1.05
        );
      }
    } else if (this.activeChapter === 'derom' && this.deromState.lookedUp && Math.random() < dt * 1.9) {
      const coords = [
        [1.85, -1.3],
        [1.85, 1.3],
        [-1.85, -1.3],
        [-1.85, 1.3],
      ];
      const [vx, vz] = coords[Math.floor(Math.random() * coords.length)];
      if (this.deromState.retrieved || this.deromState.verified) {
        this._pktFrom.set(vx, 0.7, vz);
        this._pktTo.set(0, 0.9, 0);
        this.spawnPacket(
          this._pktFrom,
          this._pktTo,
          this.deromState.verified ? 0x10b981 : 0x38bdf8,
          1.05
        );
      } else {
        this._pktFrom.set(0, 0.8, 0);
        this._pktTo.set(vx, 0.7, vz);
        this.spawnPacket(this._pktFrom, this._pktTo, 0xa855f7, 1.05);
      }
    } else if (this.activeChapter === 'memory_layer' && Math.random() < dt * 2.4) {
      let onlineCount = 0;
      for (let i = 0; i < this.memNodes.length; i++) if (this.memNodes[i]) onlineCount++;
      if (onlineCount >= 2) {
        let pickA = Math.floor(Math.random() * onlineCount);
        let pickB = Math.floor(Math.random() * onlineCount);
        let a = 0;
        let b = 0;
        for (let i = 0; i < this.memNodes.length; i++) {
          if (this.memNodes[i]) {
            if (pickA === 0) a = i;
            if (pickB === 0) b = i;
            pickA--;
            pickB--;
          }
        }
        if (a !== b) {
          const angA = (a / 6) * Math.PI * 2;
          const angB = (b / 6) * Math.PI * 2;
          this._pktFrom.set(Math.cos(angA) * 2.15, 0.78, Math.sin(angA) * 2.15);
          this._pktTo.set(Math.cos(angB) * 2.15, 0.78, Math.sin(angB) * 2.15);
          this.spawnPacket(this._pktFrom, this._pktTo, 0x84cc16, 1.1);
        }
      }
    }

    // Advance flying 3D data packets
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.t += p.speed * dt;
      if (p.t >= 1) {
        if (p.loop) {
          p.t = 0;
        } else {
          this.stageGroup.remove(p.mesh);
          this.packetPool.push(p.mesh);
          this.packets.splice(i, 1);
          continue;
        }
      }
      p.mesh.position.lerpVectors(p.from, p.to, p.t);
      p.mesh.position.y += Math.sin(p.t * Math.PI) * 0.25;
    }
  }
}
