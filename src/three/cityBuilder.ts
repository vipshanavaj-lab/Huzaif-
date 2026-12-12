import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY_HALF_EXTENT, DISTRICTS } from '../data/gameData';
import {
  AnimatedBillboard,
  BillboardBuilderContext,
  buildStreetDigitalKiosk,
  mountBuildingFacadeAd,
  mountRooftopBillboard,
  mountShopfrontMarquee,
  mountTechNameBillboard,
  mountTechNameRooftop,
  mountVerticalBuildingAd,
} from './billboardBuilder';
import { AcademyBuildResult, buildOptimumAcademy } from './academyBuilder';
import { AdminHqBuildResult, buildAdminHeadquarters } from './adminHqBuilder';
import { AirportBuildResult, buildOptimumAirport } from './airportBuilder';
import { buildOptimumCampaignVenue, CampaignVenueBuildResult } from './campaignBuilder';
import { buildOptimumNightclub, NightclubBuildResult } from './nightclubBuilder';
import { applyUv2, createOptimum3DLogoGeometry, TechBillboardKey, TextureLibrary } from './textures';
import { buildOptimumTheatre, TheatreBuildResult } from './theatreBuilder';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  vehiclesOnly?: boolean;
}

export interface WeatherShelterBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  roofY: number;
  isEnterable: boolean;
  floorY?: number;
}

export interface CityWeatherSurfaceUniforms {
  uSnowLevel: { value: number };
  uRainLevel: { value: number };
  uTime: { value: number };
}

export interface SecurityBeam {
  pivot: THREE.Group;
  originX: number;
  originZ: number;
  length: number;
  speed: number;
  phase: number;
}

export interface TrafficSignalRig {
  x: number;
  z: number;
  redNs: THREE.MeshBasicMaterial;
  amberNs: THREE.MeshBasicMaterial;
  greenNs: THREE.MeshBasicMaterial;
  redEw: THREE.MeshBasicMaterial;
  amberEw: THREE.MeshBasicMaterial;
  greenEw: THREE.MeshBasicMaterial;
  pedCrossNs: THREE.MeshBasicMaterial;
  pedCrossEw: THREE.MeshBasicMaterial;
}

export interface CityBuildResult {
  colliders: BoxCollider[];
  weatherShelters: WeatherShelterBox[];
  weatherUniforms: CityWeatherSurfaceUniforms;
  puddleMesh: THREE.InstancedMesh;
  puddleMat: THREE.MeshStandardMaterial;
  cameraOccluders: THREE.Object3D[];
  animatedBillboards: AnimatedBillboard[];
  hqLogoSculpture: THREE.Mesh;
  hqCoreRing: THREE.Mesh;
  rlncLattice: THREE.Mesh;
  memoryNexusOrb: THREE.Mesh;
  securityBeams: SecurityBeam[];
  finalBeamsGroup: THREE.Group;
  windowMaterial: THREE.MeshStandardMaterial;
  lampBulbMaterial: THREE.MeshStandardMaterial;
  lampPoolMat: THREE.MeshBasicMaterial;
  lampPoolInst: THREE.InstancedMesh;
  asphaltMaterial: THREE.MeshStandardMaterial;
  trafficSignals: TrafficSignalRig[];
  hvacFans: THREE.Object3D[];
  windowMeshes: THREE.Mesh[];
  academy: AcademyBuildResult;
  nightclub: NightclubBuildResult;
  adminHq: AdminHqBuildResult;
  airport: AirportBuildResult;
  campaign: CampaignVenueBuildResult;
  theatre: TheatreBuildResult;
}

const ROAD_LINES = [-168, -84, 0, 84, 168];

function isOnRoad(x: number, z: number, pad = 11): boolean {
  for (const r of ROAD_LINES) {
    if (Math.abs(x - r) < pad || Math.abs(z - r) < pad) return true;
  }
  return false;
}

export function buildFuturisticCity(
  scene: THREE.Scene,
  textures: TextureLibrary,
  isSoftwareGl = false
): CityBuildResult {
  const colliders: BoxCollider[] = [];
  const weatherShelters: WeatherShelterBox[] = [];
  const cameraOccluders: THREE.Object3D[] = [];
  const animatedBillboards: AnimatedBillboard[] = [];
  const cityGroup = new THREE.Group();
  scene.add(cityGroup);

  const weatherUniforms: CityWeatherSurfaceUniforms = {
    uSnowLevel: { value: 0 },
    uRainLevel: { value: 0 },
    uTime: { value: 0 },
  };

  const applyOutdoorWeatherShader = (mat: THREE.MeshStandardMaterial, isRoad = false) => {
    mat.customProgramCacheKey = () => (isRoad ? 'outdoor-weather-road' : 'outdoor-weather-surf');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSnowLevel = weatherUniforms.uSnowLevel;
      shader.uniforms.uRainLevel = weatherUniforms.uRainLevel;

      shader.vertexShader =
        'varying vec3 vWeatherWorldPos;\nvarying vec3 vWeatherWorldNormal;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 wWeatherPos = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wWeatherPos = instanceMatrix * wWeatherPos;
          #endif
          wWeatherPos = modelMatrix * wWeatherPos;
          vWeatherWorldPos = wWeatherPos.xyz;
          vec3 wWeatherNorm = objectNormal;
          #ifdef USE_INSTANCING
            wWeatherNorm = mat3(instanceMatrix) * wWeatherNorm;
          #endif
          vWeatherWorldNormal = normalize(mat3(modelMatrix) * wWeatherNorm);`
        );

      shader.fragmentShader =
        `uniform float uSnowLevel;
        uniform float uRainLevel;
        varying vec3 vWeatherWorldPos;
        varying vec3 vWeatherWorldNormal;
        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
            mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }\n` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float wSnowCov = 0.0;
            if (uSnowLevel > 0.004 || uRainLevel > 0.004) {
              float wInsideAcademy = step(18.7, vWeatherWorldPos.x) * step(vWeatherWorldPos.x, 65.3)
                * step(107.7, vWeatherWorldPos.z) * step(vWeatherWorldPos.z, 148.3)
                * step(vWeatherWorldPos.y, 11.25);
              float wInsideClub = step(-148.3, vWeatherWorldPos.x) * step(vWeatherWorldPos.x, -103.7)
                * step(20.7, vWeatherWorldPos.z) * step(vWeatherWorldPos.z, 63.3)
                * step(vWeatherWorldPos.y, 9.2);
              float wInsideHq = step(-9.2, vWeatherWorldPos.x) * step(vWeatherWorldPos.x, 9.2)
                * step(-9.2, vWeatherWorldPos.z) * step(vWeatherWorldPos.z, 9.2)
                * step(vWeatherWorldPos.y, 8.6);
              float wInsideTheatre = step(103.5, vWeatherWorldPos.x) * step(vWeatherWorldPos.x, 148.5)
                * step(-70.5, vWeatherWorldPos.z) * step(vWeatherWorldPos.z, -15.2)
                * step(vWeatherWorldPos.y, 13.5);
              float wOutdoorMask = 1.0 - max(max(wInsideAcademy, wInsideClub), max(wInsideHq, wInsideTheatre));
              float wUpMask = smoothstep(0.55, 0.85, vWeatherWorldNormal.y) * wOutdoorMask;
              if (wUpMask > 0.001) {
                if (uSnowLevel > 0.004) {
                  float wPat = wNoise(vWeatherWorldPos.xz * 0.22) * 0.65 + wNoise(vWeatherWorldPos.xz * 0.72) * 0.35;
                  wSnowCov = clamp(uSnowLevel * ${isRoad ? '0.68' : '1.08'} * (0.48 + 0.65 * wPat), 0.0, ${isRoad ? '0.62' : '0.94'}) * wUpMask;
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.89, 0.94, 0.99), wSnowCov);
                }
                if (uRainLevel > 0.004) {
                  diffuseColor.rgb *= mix(1.0, ${isRoad ? '0.74' : '0.84'}, uRainLevel * wUpMask * (1.0 - wSnowCov));
                }
              }
            }`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            if (wSnowCov > 0.001) {
              roughnessFactor = mix(roughnessFactor, 0.9, wSnowCov * 0.75);
            }`
          );
    };
  };

  const trafficSignals: TrafficSignalRig[] = [];
  const hvacFans: THREE.Object3D[] = [];
  const windowMeshes: THREE.Mesh[] = [];

  // 1. Far Outer Metropolis Ground & Perimeter Bay Horizon
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: 0x0a1322,
    roughness: 0.9,
    metalness: 0.1,
  });
  applyOutdoorWeatherShader(outerGroundMat, false);
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    outerGroundMat
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.08;
  outerGround.receiveShadow = true;
  cityGroup.add(outerGround);

  // Asphalt City Road Grid Base with Normal + Roughness Maps (supports dynamic rain wetness!)
  const asphaltMaterial = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    normalMap: textures.asphaltNormalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: textures.asphaltRoughnessMap,
    roughness: 0.85,
    metalness: 0.18,
  });
  applyOutdoorWeatherShader(asphaltMaterial, true);
  const cityFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY_HALF_EXTENT * 2 + 28, CITY_HALF_EXTENT * 2 + 28),
    asphaltMaterial
  );
  cityFloor.rotation.x = -Math.PI / 2;
  cityFloor.position.y = 0;
  cityFloor.receiveShadow = true;
  cityGroup.add(cityFloor);

  // 2. City Block Sidewalk Islands with Raised Granite 3D Curbs (4x4 blocks, top at y = 0.19)
  const blockCenters = [-126, -42, 42, 126];
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    color: 0xa6b2c7,
    roughness: 0.8,
    metalness: 0.1,
  });
  applyOutdoorWeatherShader(sidewalkMat, false);
  const graniteCurbMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.62,
    metalness: 0.16,
  });
  applyOutdoorWeatherShader(graniteCurbMat, false);

  const blockGeo = new THREE.BoxGeometry(62, 0.22, 62);
  const blockInstanced = new THREE.InstancedMesh(blockGeo, sidewalkMat, 16);
  blockInstanced.receiveShadow = true;

  // Granite raised perimeter curbs framing each block (4 edges * 16 blocks = 64)
  const curbHorizGeo = new THREE.BoxGeometry(63.0, 0.26, 0.55);
  const curbInst = new THREE.InstancedMesh(curbHorizGeo, graniteCurbMat, 64);
  curbInst.receiveShadow = true;
  curbInst.castShadow = false;

  const dummy = new THREE.Object3D();
  let bIdx = 0;
  let cIdx = 0;
  for (const bx of blockCenters) {
    for (const bz of blockCenters) {
      dummy.position.set(bx, 0.08, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      blockInstanced.setMatrixAt(bIdx++, dummy.matrix);

      // North & South curbs
      dummy.position.set(bx, 0.11, bz - 31.22);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx++, dummy.matrix);

      dummy.position.set(bx, 0.11, bz + 31.22);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx++, dummy.matrix);

      // West & East curbs
      dummy.position.set(bx - 31.22, 0.11, bz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx++, dummy.matrix);

      dummy.position.set(bx + 31.22, 0.11, bz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx++, dummy.matrix);
    }
  }
  blockInstanced.instanceMatrix.needsUpdate = true;
  blockInstanced.computeBoundingSphere();
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  cityGroup.add(blockInstanced, curbInst);

  // Road Centerline Lane Dashes & Intersection Crosswalks (InstancedMesh)
  const dashGeo = new THREE.PlaneGeometry(0.42, 4.2);
  const dashMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dashMatrices: THREE.Matrix4[] = [];
  for (const r of ROAD_LINES) {
    for (let d = -196; d <= 196; d += 12) {
      if (ROAD_LINES.some((cross) => Math.abs(d - cross) < 13)) continue;
      dummy.position.set(r, 0.03, d);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());

      dummy.position.set(d, 0.03, r);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashMesh.setMatrixAt(i, m));
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.computeBoundingSphere();
  cityGroup.add(dashMesh);

  // Zebra Crosswalk Stripes at intersections
  const stripeGeo = new THREE.PlaneGeometry(0.9, 2.8);
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const stripeMatrices: THREE.Matrix4[] = [];
  for (const rx of ROAD_LINES) {
    for (const rz of ROAD_LINES) {
      if (rx === 0 && rz === 0) continue; // HQ Plaza circle covers (0,0)
      for (let s = -6; s <= 6; s += 2.4) {
        [-11.2, 11.2].forEach((off) => {
          dummy.position.set(rx + s, 0.035, rz + off);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.updateMatrix();
          stripeMatrices.push(dummy.matrix.clone());
        });
        [-11.2, 11.2].forEach((off) => {
          dummy.position.set(rx + off, 0.035, rz + s);
          dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
          dummy.updateMatrix();
          stripeMatrices.push(dummy.matrix.clone());
        });
      }
    }
  }
  const stripeMesh = new THREE.InstancedMesh(stripeGeo, stripeMat, stripeMatrices.length);
  stripeMatrices.forEach((m, i) => stripeMesh.setMatrixAt(i, m));
  stripeMesh.instanceMatrix.needsUpdate = true;
  stripeMesh.computeBoundingSphere();
  cityGroup.add(stripeMesh);
  dummy.rotation.set(0, 0, 0);

  // Shared Architectural Materials
  const windowMaterial = new THREE.MeshStandardMaterial({
    map: textures.buildingWindowMap,
    normalMap: textures.buildingNormalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: textures.buildingRoughnessMap,
    aoMap: textures.architecturalAoMap,
    aoMapIntensity: 0.44,
    emissiveMap: textures.buildingEmissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.44,
    roughness: 0.54,
    metalness: 0.74,
    envMapIntensity: 1.5,
  });

  const towerTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: textures.brushedMetalRoughnessMap,
    roughness: 0.28,
    metalness: 0.84,
    envMapIntensity: 1.42,
  });

  const concreteTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: textures.sidewalkNormalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
    aoMap: textures.architecturalAoMap,
    aoMapIntensity: 0.38,
    roughness: 0.6,
    metalness: 0.24,
  });
  applyOutdoorWeatherShader(concreteTrimMat, false);

  const steelTrussMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    normalMap: textures.brushedMetalNormalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughnessMap: textures.brushedMetalRoughnessMap,
    roughness: 0.3,
    metalness: 0.88,
    envMapIntensity: 1.32,
  });

  const lobbyInteriorFloorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.3,
    metalness: 0.3,
  });

  const lobbyCeilingGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
  });

  const lobbyDeskMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.25,
    metalness: 0.65,
  });

  const lobbyGlassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.22,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const helipadMarkMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
  });

  const shopfrontMat = new THREE.MeshStandardMaterial({
    map: textures.shopfrontMap,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.28,
    roughness: 0.2,
    metalness: 0.4,
  });

  const accentMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getAccentMat = (hex: number) => {
    let mat = accentMatCache.get(hex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.05,
        roughness: 0.25,
      });
      accentMatCache.set(hex, mat);
    }
    return mat;
  };
  const sharedUnitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  sharedUnitBoxGeo.userData.shared = true;
  const sharedOptimumLogoMat = new THREE.MeshBasicMaterial({ map: textures.optimumLogoMap });
  const pushStaticPart = (
    list: THREE.BufferGeometry[],
    srcGeo: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number
  ) => {
    const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    srcGeo.dispose();
    g.translate(px, py, pz);
    list.push(g);
  };

  const addSkyscraper = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    accentHex: number,
    withOptimumLogo = false
  ) => {
    const lod = new THREE.LOD();
    lod.position.set(x, 0, z);
    const group = new THREE.Group();
    const midGroup = new THREE.Group();
    const lowGroup = new THREE.Group();

    const accentMat = getAccentMat(accentHex);

    const concreteGeos: THREE.BufferGeometry[] = [];
    const trimGeos: THREE.BufferGeometry[] = [];
    const windowGeos: THREE.BufferGeometry[] = [];
    const accentGeos: THREE.BufferGeometry[] = [];
    const glassGeos: THREE.BufferGeometry[] = [];

    const podiumH = 4.6;
    // Recessed Ground-Floor Lobby Core (visible inside clear entrance glazing!)
    const lobbyCore = new THREE.Mesh(sharedUnitBoxGeo, lobbyInteriorFloorMat);
    lobbyCore.scale.set(w - 0.8, podiumH - 0.4, d - 0.8);
    lobbyCore.position.y = (podiumH - 0.4) * 0.5;
    lobbyCore.castShadow = false;
    lobbyCore.receiveShadow = true;
    group.add(lobbyCore);

    // Glowing interior lobby ceiling band & reception slab visible through glass
    const lobbyLightBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.6, 0.35, d + 0.6),
      lobbyCeilingGlowMat
    );
    lobbyLightBand.position.y = 3.45;
    group.add(lobbyLightBand);

    const lobbyDesk = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(4.2, w * 0.42), 1.05, 1.3),
      lobbyDeskMat
    );
    lobbyDesk.position.set(0, 0.6, d * 0.5 - 0.35);
    group.add(lobbyDesk);

    // Ground-floor clear glass perimeter enclosing lobby + canopy glass (merged)
    pushStaticPart(glassGeos, new THREE.BoxGeometry(w + 1.35, 3.35, d + 1.35), 0, 2.0, 0);

    // Podium structural corner piers framing the entrance
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz]) => {
      pushStaticPart(
        concreteGeos,
        new THREE.BoxGeometry(1.15, podiumH, 1.15),
        sx * (w * 0.5 + 0.18),
        podiumH * 0.5,
        sz * (d * 0.5 + 0.18)
      );
    });

    // Architectural entrance canopy projecting toward plaza/street side
    const canopyDir = z >= 0 ? -1 : 1;
    pushStaticPart(
      trimGeos,
      new THREE.BoxGeometry(Math.min(6.4, w * 0.58), 0.22, 2.2),
      0,
      3.65,
      canopyDir * (d * 0.5 + 1.45)
    );
    pushStaticPart(
      glassGeos,
      new THREE.BoxGeometry(Math.min(6.0, w * 0.54), 0.08, 1.9),
      0,
      3.75,
      canopyDir * (d * 0.5 + 1.45)
    );
    pushStaticPart(trimGeos, new THREE.BoxGeometry(w + 2.2, 0.36, d + 2.2), 0, podiumH - 0.14, 0);
    pushStaticPart(accentGeos, new THREE.BoxGeometry(w + 2.26, 0.1, d + 2.26), 0, podiumH - 0.28, 0);

    const mainH = h * 0.72;
    pushStaticPart(windowGeos, new THREE.BoxGeometry(w, mainH, d), 0, podiumH + mainH * 0.5, 0);

    // Architectural corner pilasters & mid-tower mechanical belt ledge
    const colOffsets = [
      [-w * 0.5, -d * 0.5],
      [w * 0.5, -d * 0.5],
      [-w * 0.5, d * 0.5],
      [w * 0.5, d * 0.5],
    ];
    colOffsets.forEach(([cx, cz]) => {
      pushStaticPart(
        trimGeos,
        new THREE.BoxGeometry(0.92, mainH + 0.4, 0.92),
        cx,
        podiumH + mainH * 0.5,
        cz
      );
    });
    pushStaticPart(
      trimGeos,
      new THREE.BoxGeometry(w + 0.42, 0.48, d + 0.42),
      0,
      podiumH + mainH * 0.52,
      0
    );

    const upperW = w * 0.76;
    const upperD = d * 0.76;
    const upperH = h * 0.28;
    pushStaticPart(
      windowGeos,
      new THREE.BoxGeometry(upperW, upperH, upperD),
      0,
      podiumH + mainH + upperH * 0.5,
      0
    );

    // Parapet coping & illuminated crown trim
    const roofY = podiumH + mainH + upperH + 0.5;
    pushStaticPart(
      concreteGeos,
      new THREE.BoxGeometry(upperW + 0.45, 0.3, upperD + 0.45),
      0,
      roofY - 0.15,
      0
    );
    pushStaticPart(
      accentGeos,
      new THREE.BoxGeometry(upperW + 0.54, 0.45, upperD + 0.54),
      0,
      podiumH + mainH + upperH + 0.16,
      0
    );

    // Rooftop Mechanical Penthouse + Spire + Beacon + Rotating Cooling Fan
    pushStaticPart(
      trimGeos,
      new THREE.BoxGeometry(upperW * 0.42, 1.45, upperD * 0.42),
      upperW * 0.16,
      roofY + 0.72,
      -upperD * 0.12
    );
    pushStaticPart(
      trimGeos,
      new THREE.CylinderGeometry(0.08, 0.24, 5.5, 8),
      -upperW * 0.22,
      roofY + 2.75,
      -upperD * 0.15
    );
    pushStaticPart(
      accentGeos,
      new THREE.SphereGeometry(0.28, 8, 8),
      -upperW * 0.22,
      roofY + 5.6,
      -upperD * 0.15
    );

    const mergedConcreteGeo = applyUv2(mergeGeometries(concreteGeos, false));
    concreteGeos.forEach((g) => g.dispose());
    const concreteMesh = new THREE.Mesh(mergedConcreteGeo, concreteTrimMat);
    concreteMesh.receiveShadow = true;
    group.add(concreteMesh);

    const mergedTrimGeo = mergeGeometries(trimGeos, false);
    trimGeos.forEach((g) => g.dispose());
    const trimMesh = new THREE.Mesh(mergedTrimGeo, towerTrimMat);
    group.add(trimMesh);

    const mergedWindowGeo = applyUv2(mergeGeometries(windowGeos, false));
    windowGeos.forEach((g) => g.dispose());
    const windowMesh = new THREE.Mesh(mergedWindowGeo, windowMaterial);
    windowMesh.castShadow = !isSoftwareGl;
    windowMesh.receiveShadow = true;
    windowMeshes.push(windowMesh);
    group.add(windowMesh);

    const mergedAccentGeo = mergeGeometries(accentGeos, false);
    accentGeos.forEach((g) => g.dispose());
    const accentMesh = new THREE.Mesh(mergedAccentGeo, accentMat);
    group.add(accentMesh);

    const mergedGlassGeo = mergeGeometries(glassGeos, false);
    glassGeos.forEach((g) => g.dispose());
    const glassMesh = new THREE.Mesh(mergedGlassGeo, lobbyGlassMat);
    group.add(glassMesh);

    const fanShroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.45, 12),
      steelTrussMat
    );
    fanShroud.position.set(upperW * 0.16, roofY + 1.62, -upperD * 0.12);
    group.add(fanShroud);

    const fanBlades = new THREE.Group();
    fanBlades.position.set(upperW * 0.16, roofY + 1.82, -upperD * 0.12);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.22), concreteTrimMat);
    const bladeB = bladeA.clone();
    bladeB.rotation.y = Math.PI / 2;
    fanBlades.add(bladeA, bladeB);
    group.add(fanBlades);
    hvacFans.push(fanBlades);

    // Helipad ring on tall towers
    if (h >= 34 && Math.min(upperW, upperD) >= 10) {
      const heliRing = new THREE.Mesh(
        new THREE.RingGeometry(2.5, 3.0, 24),
        helipadMarkMat
      );
      heliRing.rotation.x = -Math.PI / 2;
      heliRing.position.set(-upperW * 0.12, roofY + 0.04, upperD * 0.15);
      group.add(heliRing);
    }

    if (withOptimumLogo && h >= 18) {
      const signHeight = Math.min(w * 0.58, 5.8);
      const signWidth = signHeight * 0.8; // Exact 4:5 aspect matching 794x993 Optimum logo
      const frontSign = new THREE.Mesh(
        new THREE.PlaneGeometry(signWidth, signHeight),
        sharedOptimumLogoMat
      );
      frontSign.position.set(0, podiumH + mainH * 0.72, d * 0.5 + 0.14);
      group.add(frontSign);

      const backSign = frontSign.clone();
      backSign.position.set(0, podiumH + mainH * 0.72, -d * 0.5 - 0.14);
      backSign.rotation.y = Math.PI;
      group.add(backSign);
    }

    // Mid-LOD silhouette (105m..205m: skips ground lobby & rooftop details while preserving crisp tower + trim)
    const midWindow = new THREE.Mesh(mergedWindowGeo, windowMaterial);
    midWindow.castShadow = false;
    const midTrim = new THREE.Mesh(mergedTrimGeo, towerTrimMat);
    const midAccent = new THREE.Mesh(mergedAccentGeo, accentMat);
    midGroup.add(midWindow, midTrim, midAccent);

    // Low-LOD distant skyscraper silhouette (>205m: 3 simple unit-box draw calls)
    const lowMain = new THREE.Mesh(sharedUnitBoxGeo, windowMaterial);
    lowMain.scale.set(w, podiumH + mainH, d);
    lowMain.position.y = (podiumH + mainH) * 0.5;
    lowGroup.add(lowMain);

    const lowUpper = new THREE.Mesh(sharedUnitBoxGeo, windowMaterial);
    lowUpper.scale.set(upperW, upperH, upperD);
    lowUpper.position.y = podiumH + mainH + upperH * 0.5;
    lowGroup.add(lowUpper);

    const lowCrown = new THREE.Mesh(sharedUnitBoxGeo, accentMat);
    lowCrown.scale.set(upperW + 0.54, 0.45, upperD + 0.54);
    lowCrown.position.y = podiumH + mainH + upperH + 0.16;
    lowGroup.add(lowCrown);

    lod.addLevel(group, 0);
    lod.addLevel(midGroup, 105);
    lod.addLevel(lowGroup, 205);
    cityGroup.add(lod);
    cameraOccluders.push(lobbyCore, windowMesh);
    colliders.push({
      minX: x - (w + 1.5) * 0.5,
      maxX: x + (w + 1.5) * 0.5,
      minZ: z - (d + 1.5) * 0.5,
      maxZ: z + (d + 1.5) * 0.5,
      maxY: h + 6,
    });
    weatherShelters.push({
      minX: x - (w + 1.5) * 0.5,
      maxX: x + (w + 1.5) * 0.5,
      minZ: z - (d + 1.5) * 0.5,
      maxZ: z + (d + 1.5) * 0.5,
      roofY: roofY,
      isEnterable: false,
    });
    const canopyHalfW = Math.min(6.4, w * 0.58) * 0.5;
    const canopyCenterZ = z + canopyDir * (d * 0.5 + 1.45);
    weatherShelters.push({
      minX: x - canopyHalfW,
      maxX: x + canopyHalfW,
      minZ: canopyCenterZ - 1.1,
      maxZ: canopyCenterZ + 1.1,
      roofY: 3.79,
      isEnterable: true,
      floorY: 0.19,
    });
  };

  const bbCtx: BillboardBuilderContext = {
    cityGroup,
    colliders,
    cameraOccluders,
    animatedBillboards,
    textures,
    towerTrimMat,
    steelTrussMat,
    concreteTrimMat,
  };

  /**
   * Computes exact undistorted [width, height] inside maxW x maxH using the photo's natural aspect ratio.
   */
  const fitAspect = (key: string, maxW: number, maxH: number): [number, number] => {
    const aspect = textures.billboardAspects.get(key) ?? 1;
    let bw = maxW;
    let bh = bw / aspect;
    if (bh > maxH) {
      bh = maxH;
      bw = bh * aspect;
    }
    return [Number(bw.toFixed(2)), Number(bh.toFixed(2))];
  };

  /**
   * Mounts an illuminated LED billboard directly onto a skyscraper facade with steel mounting brackets.
   */
  const mountBillboardOnBuilding = (
    key: string,
    x: number,
    y: number,
    z: number,
    ry: number,
    maxW = 9.6,
    maxH = 11.4,
    accentA = 0x22d3ee,
    accentB = 0xa855f7,
    phase = 0,
    baseEmissive = 0.44,
    sideNeon = false
  ) => {
    const [bw, bh] = fitAspect(key, maxW, maxH);
    mountBuildingFacadeAd(
      bbCtx,
      textures.billboardTextures.get(key),
      x,
      y,
      z,
      ry,
      bw,
      bh,
      accentA,
      accentB,
      phase,
      baseEmissive,
      sideNeon
    );
  };

  const mountAspectRooftop = (
    key: string,
    roofX: number,
    roofY: number,
    roofZ: number,
    ry: number,
    maxW: number,
    maxH: number,
    accentA: number,
    accentB: number,
    phase: number,
    baseEmissive = 0.46,
    sideNeon = false
  ) => {
    const [bw, bh] = fitAspect(key, maxW, maxH);
    mountRooftopBillboard(
      bbCtx,
      textures.billboardTextures.get(key),
      roofX,
      roofY,
      roofZ,
      ry,
      bw,
      bh,
      accentA,
      accentB,
      phase,
      true,
      baseEmissive,
      sideNeon
    );
  };

  const mountAspectStreetKiosk = (
    key: string,
    x: number,
    groundY: number,
    z: number,
    ry: number,
    maxW = 2.4,
    maxH = 3.0,
    accentA = 0x38bdf8,
    accentB = 0xa855f7,
    phase = 0,
    baseEmissive = 0.58
  ) => {
    const [kw, kh] = fitAspect(key, maxW, maxH);
    buildStreetDigitalKiosk(
      bbCtx,
      textures.streetAdTextures.get(key),
      x,
      groundY,
      z,
      ry,
      accentA,
      accentB,
      phase,
      kw,
      kh,
      baseEmissive
    );
  };

  const mountAspectVertical = (
    key: string,
    x: number,
    y: number,
    z: number,
    ry: number,
    maxW: number,
    maxH: number,
    accentA: number,
    accentB: number,
    phase: number
  ) => {
    const [bw, bh] = fitAspect(key, maxW, maxH);
    mountVerticalBuildingAd(
      bbCtx,
      textures.verticalAdTextures.get(key),
      x,
      y,
      z,
      ry,
      bw,
      bh,
      accentA,
      accentB,
      phase
    );
  };

  const mountAspectMarquee = (
    key: string,
    x: number,
    awningTopY: number,
    z: number,
    ry: number,
    maxW: number,
    maxH: number,
    accentA: number,
    accentB: number,
    phase: number,
    centerOverrideY?: number
  ) => {
    const [bw, bh] = fitAspect(key, maxW, maxH);
    const centerY = centerOverrideY ?? Number((awningTopY + 0.42 + bh * 0.5).toFixed(2));
    mountShopfrontMarquee(
      bbCtx,
      textures.shopAdTextures.get(key),
      x,
      centerY,
      z,
      ry,
      bw,
      bh,
      accentA,
      accentB,
      phase
    );
  };

  const mountTechBillboard = (
    key: TechBillboardKey,
    x: number,
    y: number,
    z: number,
    ry: number,
    bw: number,
    bh: number,
    accentA: number,
    accentB: number,
    phase: number
  ) => {
    mountTechNameBillboard(
      bbCtx,
      textures.techNameTextures.get(key),
      x,
      y,
      z,
      ry,
      bw,
      bh,
      accentA,
      accentB,
      phase
    );
  };

  const mountTechRooftop = (
    key: TechBillboardKey,
    roofX: number,
    roofY: number,
    roofZ: number,
    ry: number,
    bw: number,
    bh: number,
    accentA: number,
    accentB: number,
    phase: number
  ) => {
    mountTechNameRooftop(
      bbCtx,
      textures.techNameTextures.get(key),
      roofX,
      roofY,
      roofZ,
      ry,
      bw,
      bh,
      accentA,
      accentB,
      phase
    );
  };

  // 3. OPTIMUM HEADQUARTERS (Center Landmark at 0, 0, 0)
  const hqGroup = new THREE.Group();
  cityGroup.add(hqGroup);

  const hqPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(28.5, 29.5, 0.4, 36),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.45,
    })
  );
  hqPlaza.position.y = 0.2;
  hqPlaza.receiveShadow = true;
  hqGroup.add(hqPlaza);

  const hqCoreRing = new THREE.Mesh(
    new THREE.TorusGeometry(28.0, 0.34, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
    })
  );
  hqCoreRing.rotation.x = Math.PI / 2;
  hqCoreRing.position.y = 0.42;
  hqGroup.add(hqCoreRing);

  // Enterable Ground-Floor Admin Headquarters Office inside Optimum HQ
  const adminHq = buildAdminHeadquarters(
    hqGroup,
    colliders,
    cameraOccluders,
    textures
  );

  const hqShaft = new THREE.Mesh(new THREE.BoxGeometry(11.8, 48.5, 11.8), windowMaterial);
  hqShaft.position.y = 32.25;
  hqShaft.castShadow = true;
  hqShaft.receiveShadow = true;
  hqGroup.add(hqShaft);

  const hqUpper = new THREE.Mesh(new THREE.BoxGeometry(8.8, 10, 8.8), towerTrimMat);
  hqUpper.position.y = 58;
  hqGroup.add(hqUpper);

  cameraOccluders.push(hqShaft, hqUpper);

  const finMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  [
    [-6.0, -6.0],
    [6.0, -6.0],
    [-6.0, 6.0],
    [6.0, 6.0],
  ].forEach(([fx, fz]) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 57, 0.68), finMat);
    fin.position.set(fx, 30, fz);
    hqGroup.add(fin);
  });

  // Optimum HQ Flagship LED Tower Displays (Street-Visible y=22 + Skyline y=43) & Podium Marquees
  [
    { x: 0, z: 6.18, ry: 0, key: 'optimum_hq', p: 0 },
    { x: 0, z: -6.18, ry: Math.PI, key: 'optimum_hq', p: 0.8 },
    { x: 6.18, z: 0, ry: Math.PI / 2, key: 'optimum_hq_2', p: 1.6 },
    { x: -6.18, z: 0, ry: -Math.PI / 2, key: 'optimum_hq_2', p: 2.4 },
  ].forEach((b) => {
    mountBillboardOnBuilding(b.key, b.x, 22.0, b.z, b.ry, 9.6, 11.7, 0x38bdf8, 0xa855f7, b.p);
    mountBillboardOnBuilding(b.key, b.x, 43.0, b.z, b.ry, 9.2, 11.21, 0x38bdf8, 0xa855f7, b.p + 0.4);
    // Massive Main Headquarters OPTIMUM Logo Mid-Shaft LED Display (between photo billboards)
    mountBillboardOnBuilding('optimum_logo_led', b.x, 32.6, b.z, b.ry, 6.6, 8.25, 0x38bdf8, 0x22d3ee, b.p + 0.2, 0.58, true);
  });
  // Massive 4-Sided OPTIMUM Logo Crown Billboards anchored flush onto HQ Upper Tower (y = 53..63)
  [
    { x: 0, z: 4.72, ry: 0, p: 0.1 },
    { x: 0, z: -4.72, ry: Math.PI, p: 0.9 },
    { x: 4.72, z: 0, ry: Math.PI / 2, p: 1.7 },
    { x: -4.72, z: 0, ry: -Math.PI / 2, p: 2.5 },
  ].forEach((c) => {
    mountBillboardOnBuilding('optimum_logo_led', c.x, 58.0, c.z, c.ry, 7.4, 9.25, 0x38bdf8, 0xa855f7, c.p, 0.6, true);
  });
  [
    { x: 0, z: -9.2, ry: Math.PI, p: 1.2 },
    { x: 9.2, z: 0, ry: Math.PI / 2, p: 2.0 },
    { x: -9.2, z: 0, ry: -Math.PI / 2, p: 2.8 },
  ].forEach((m) => {
    mountAspectMarquee(
      'shop_optimum',
      m.x,
      4.5,
      m.z,
      m.ry,
      5.2,
      4.6,
      0x38bdf8,
      0xa855f7,
      m.p,
      6.1
    );
  });

  const logo3DGeo = createOptimum3DLogoGeometry(3.8, 0.9);
  const logo3DMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
  });
  const hqLogoSculpture = new THREE.Mesh(logo3DGeo, logo3DMat);
  hqLogoSculpture.position.set(0, 66.5, 0);
  hqLogoSculpture.castShadow = true;
  hqGroup.add(hqLogoSculpture);

  weatherShelters.push(...adminHq.weatherShelters);

  // Final Convergence Energy Beams
  const finalBeamsGroup = new THREE.Group();
  finalBeamsGroup.visible = false;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
  });
  DISTRICTS.filter((d) => d.id !== 'optimum_hq').forEach((d) => {
    const start = new THREE.Vector3(d.centerX, 24, d.centerZ);
    const end = new THREE.Vector3(0, 66.5, 0);
    const dist = start.distanceTo(end);
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, dist, 8),
      new THREE.MeshBasicMaterial({ color: d.hex, transparent: true, opacity: 0.72 })
    );
    cyl.position.copy(start).add(end).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      end.clone().sub(start).normalize()
    );
    finalBeamsGroup.add(cyl);
  });
  const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.2, 160, 16), beamMat);
  skyBeam.position.set(0, 140, 0);
  finalBeamsGroup.add(skyBeam);
  cityGroup.add(finalBeamsGroup);

  // --- DISTRICT 1: RLNC District (-115, -105) ---
  addSkyscraper(-128, -128, 16, 16, 38, 0x22d3ee, true);
  addSkyscraper(-104, -134, 14, 12, 27, 0x22d3ee, false);
  addSkyscraper(-138, -104, 12, 15, 30, 0x22d3ee, false);
  // RLNC Facade, Rooftop, Vertical, Facility & Dedicated Tech Name Displays
  mountBillboardOnBuilding('rlnc', -104, 15.0, -127.65, 0, 9.6, 11.4, 0x22d3ee, 0x8b5cf6, 0.3);
  mountBillboardOnBuilding('rlnc_2', -131.65, 16.0, -104, Math.PI / 2, 9.6, 11.4, 0x06b6d4, 0x8b5cf6, 1.1);
  mountAspectRooftop('wide_rlnc', -128, 43.1, -123.6, 0, 10.2, 10.0, 0x22d3ee, 0x8b5cf6, 0.6);
  mountAspectVertical('vert_rlnc', -119.65, 18.5, -128, Math.PI / 2, 5.8, 8.2, 0x22d3ee, 0x8b5cf6, 1.5);
  mountAspectMarquee('shop_rlnc', -128, 4.64, -119.1, 0, 4.6, 3.6, 0x22d3ee, 0x8b5cf6, 2.1);
  mountTechBillboard('rlnc', -128, 27.0, -119.55, 0, 14.8, 5.2, 0x22d3ee, 0x8b5cf6, 0.9);

  // Grounded RLNC Emitter Pedestal at (-115, 0, -115) supporting rlncLattice
  const rlncPedestalGroup = new THREE.Group();
  rlncPedestalGroup.position.set(-115, 0, -115);
  const rlncBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.9, 0.9, 16),
    concreteTrimMat
  );
  rlncBase.position.y = 0.45;
  rlncBase.castShadow = true;
  rlncBase.receiveShadow = true;
  rlncPedestalGroup.add(rlncBase);

  const rlncCol = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.65, 2.8, 12),
    towerTrimMat
  );
  rlncCol.position.y = 2.2;
  rlncCol.castShadow = true;
  rlncPedestalGroup.add(rlncCol);

  const rlncCollar = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.16, 8, 24),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
    })
  );
  rlncCollar.rotation.x = Math.PI / 2;
  rlncCollar.position.y = 3.55;
  rlncPedestalGroup.add(rlncCollar);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const prong = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.6, 0.24),
      steelTrussMat
    );
    prong.position.set(Math.cos(ang) * 1.4, 4.1, Math.sin(ang) * 1.4);
    prong.rotation.z = Math.cos(ang) * 0.28;
    prong.rotation.x = -Math.sin(ang) * 0.28;
    rlncPedestalGroup.add(prong);
  }
  cityGroup.add(rlncPedestalGroup);
  colliders.push({
    minX: -117.4,
    maxX: -112.6,
    minZ: -117.4,
    maxZ: -112.6,
    maxY: 8.5,
  });

  const rlncLattice = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.7, 1),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      wireframe: true,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.1,
    })
  );
  rlncLattice.position.set(-115, 6.5, -115);
  cityGroup.add(rlncLattice);

  // --- DISTRICT 2: mump2p Highway (+115, -105) ---
  addSkyscraper(138, -134, 15, 14, 34, 0xf59e0b, true);
  addSkyscraper(104, -134, 13, 13, 25, 0xf59e0b, false);
  addSkyscraper(138, -104, 13, 13, 34, 0xf59e0b, false);

  // Grounded Steel Overhead Highway Gantry Truss for mump2p HIGHWAY EXPRESS Billboard at (115, 0, -84)
  {
    const mumpGantry = new THREE.Group();
    mumpGantry.position.set(115, 0, -84);
    const gantryAmberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.3,
    });

    [-11.8, 11.8].forEach((zOff) => {
      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 0.9, 2.0),
        concreteTrimMat
      );
      footing.position.set(0, 0.45, zOff);
      footing.castShadow = true;
      footing.receiveShadow = true;
      mumpGantry.add(footing);

      const post = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 11.4, 1.1),
        steelTrussMat
      );
      post.position.set(0, 5.7, zOff);
      post.castShadow = true;
      mumpGantry.add(post);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 8.2, 0.18),
        gantryAmberMat
      );
      strip.position.set(0, 5.4, zOff);
      mumpGantry.add(strip);

      colliders.push({
        minX: 115 - 1.0,
        maxX: 115 + 1.0,
        minZ: -84 + zOff - 1.0,
        maxZ: -84 + zOff + 1.0,
        maxY: 12,
      });
    });

    const overheadSpan = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.3, 25.4),
      steelTrussMat
    );
    overheadSpan.position.set(0, 10.8, 0);
    overheadSpan.castShadow = true;
    mumpGantry.add(overheadSpan);

    const spanGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.25, 22.8),
      gantryAmberMat
    );
    spanGlow.position.set(0, 10.8, 0);
    mumpGantry.add(spanGlow);

    // Mount the illuminated mump2p double-sided billboard directly on top of the grounded gantry beam
    const mpTex1 = textures.billboardTextures.get('wide_mump2p');
    const mpTex2 = textures.billboardTextures.get('wide_mump2p_2') ?? mpTex1;
    if (mpTex1 && mpTex2) {
      const [mp1W, mp1H] = fitAspect('wide_mump2p', 11.4, 9.2);
      const [mp2W, mp2H] = fitAspect('wide_mump2p_2', 11.4, 9.2);
      const cabW = Math.max(mp1W, mp2W) + 0.85;
      const cabH = Math.max(mp1H, mp2H) + 0.75;
      const centerY = 11.45 + cabH * 0.5;

      const boardFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, cabH, cabW),
        towerTrimMat
      );
      boardFrame.position.set(0, centerY, 0);
      mumpGantry.add(boardFrame);

      const faceMatE = new THREE.MeshStandardMaterial({
        map: mpTex1,
        emissiveMap: mpTex1,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.46,
        roughness: 0.48,
        metalness: 0.05,
      });
      const faceEast = new THREE.Mesh(new THREE.PlaneGeometry(mp1W, mp1H), faceMatE);
      faceEast.position.set(0.39, centerY, 0);
      faceEast.rotation.y = Math.PI / 2;
      mumpGantry.add(faceEast);

      const faceMatW = new THREE.MeshStandardMaterial({
        map: mpTex2,
        emissiveMap: mpTex2,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.46,
        roughness: 0.48,
        metalness: 0.05,
      });
      const faceWest = new THREE.Mesh(new THREE.PlaneGeometry(mp2W, mp2H), faceMatW);
      faceWest.position.set(-0.39, centerY, 0);
      faceWest.rotation.y = -Math.PI / 2;
      mumpGantry.add(faceWest);

      const stripMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.05,
      });
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.2, cabW + 0.2), stripMat);
      topBar.position.set(0, centerY + cabH * 0.5 + 0.1, 0);
      mumpGantry.add(topBar);

      animatedBillboards.push({
        screenMats: [faceMatE, faceMatW],
        accentMats: [stripMat],
        phase: 0.7,
        speed: 0.45,
        baseEmissive: 0.46,
      });
    }

    cityGroup.add(mumpGantry);
    cameraOccluders.push(mumpGantry);
  }

  // Additional mump2p Skyscraper Rooftop, Facade, Vertical, Hub & Dedicated Tech Name Displays
  mountAspectRooftop('wide_mump2p_2', 138, 39.1, -130.2, 0, 10.0, 9.8, 0xf59e0b, 0x22d3ee, 1.2);
  mountBillboardOnBuilding('mump2p', 104, 14.0, -127.15, 0, 9.6, 11.4, 0xf59e0b, 0x22d3ee, 1.9);
  mountBillboardOnBuilding('mump2p_2', 131.15, 15.0, -104, -Math.PI / 2, 9.6, 11.4, 0xf59e0b, 0x38bdf8, 2.5);
  mountAspectVertical('vert_mump2p', 130.15, 17.5, -134, -Math.PI / 2, 5.8, 8.2, 0xf59e0b, 0x22d3ee, 0.9);
  mountAspectMarquee('shop_mump2p', 130.65, 4.64, -104, -Math.PI / 2, 4.6, 3.6, 0xf59e0b, 0x22d3ee, 1.6);
  mountTechBillboard('mump2p', 138, 25.6, -97.05, 0, 12.6, 4.6, 0xf59e0b, 0x22d3ee, 1.4);

  const buildGantry = (gx: number, gz: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    g.rotation.y = rotY;
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    [-11.2, 11.2].forEach((px) => {
      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.8, 1.8),
        concreteTrimMat
      );
      footing.position.set(px, 0.4, 0);
      g.add(footing);

      const post = new THREE.Mesh(new THREE.BoxGeometry(1.0, 8.8, 1.0), steelTrussMat);
      post.position.set(px, 4.4, 0);
      post.castShadow = true;
      g.add(post);

      const wx = gx + px * cosR;
      const wz = gz - px * sinR;
      colliders.push({
        minX: wx - 0.95,
        maxX: wx + 0.95,
        minZ: wz - 0.95,
        maxZ: wz + 0.95,
        maxY: 9.5,
      });
    });
    const span = new THREE.Mesh(new THREE.BoxGeometry(24.0, 1.2, 1.4), steelTrussMat);
    span.position.set(0, 8.8, 0);
    g.add(span);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.32, 1.5), neonMat);
    strip.position.set(0, 8.7, 0);
    g.add(strip);
    cityGroup.add(g);
    cameraOccluders.push(g);
  };
  buildGantry(84, -42, 0);
  buildGantry(156, -110, 0);
  buildGantry(115, -168, Math.PI / 2);

  // --- DISTRICT 3: DeRAM Memory Center (-115, +105) ---
  addSkyscraper(-128, 128, 18, 14, 35, 0x10b981, true);
  addSkyscraper(-140, 102, 12, 12, 25, 0x10b981, false);
  addSkyscraper(-100, 134, 14, 12, 29, 0x10b981, false);
  // DeRAM Facade, Rooftop, Vertical, Lab & Dedicated Tech Name Displays
  mountBillboardOnBuilding('deram', -100, 15.2, 127.65, Math.PI, 9.6, 11.4, 0x10b981, 0x22d3ee, 0.5);
  mountBillboardOnBuilding('deram_2', -133.65, 14.0, 102, Math.PI / 2, 9.6, 11.4, 0x10b981, 0x22d3ee, 1.3);
  mountAspectRooftop('wide_deram', -128, 40.1, 124.2, Math.PI, 10.2, 10.0, 0x10b981, 0x22d3ee, 1.8);
  mountAspectVertical('vert_deram', -118.65, 18.0, 128, Math.PI / 2, 5.8, 8.2, 0x10b981, 0x22d3ee, 2.2);
  mountAspectMarquee('shop_deram', -128, 4.64, 120.1, Math.PI, 4.6, 3.6, 0x10b981, 0x22d3ee, 0.4);
  mountTechBillboard('deram', -128, 25.8, 120.55, Math.PI, 16.0, 5.4, 0x10b981, 0x22d3ee, 1.9);

  [
    [-144, 84],
    [-144, 144],
    [-84, 144],
    [-114, 114],
  ].forEach(([px, pz]) => {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.2, 3.6, 12),
      towerTrimMat
    );
    base.position.set(px, 1.8, pz);
    base.castShadow = true;
    cityGroup.add(base);
    cameraOccluders.push(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.2, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.4,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 3.2, pz);
    cityGroup.add(ring);

    colliders.push({
      minX: px - 2.1,
      maxX: px + 2.1,
      minZ: pz - 2.1,
      maxZ: pz + 2.1,
      maxY: 4.0,
    });
  });

  // --- DISTRICT 4: DeROM Data Archive (+115, +105) ---
  addSkyscraper(140, 102, 14, 14, 34, 0xa855f7, true);
  addSkyscraper(102, 134, 14, 14, 27, 0xa855f7, false);
  // DeROM Facade, Rooftop, Vertical, Vault & Dedicated Tech Name Displays
  mountBillboardOnBuilding('derom', 132.65, 15.8, 102, -Math.PI / 2, 9.6, 11.4, 0xa855f7, 0x38bdf8, 0.7);
  mountBillboardOnBuilding('derom_2', 102, 14.8, 126.65, Math.PI, 9.6, 11.4, 0xa855f7, 0x38bdf8, 1.4);
  mountAspectRooftop('wide_derom', 136.2, 39.1, 102, -Math.PI / 2, 9.6, 9.8, 0xa855f7, 0x38bdf8, 2.0);
  mountAspectVertical('vert_derom', 94.65, 15.0, 134, -Math.PI / 2, 5.8, 8.2, 0xa855f7, 0x38bdf8, 2.7);
  mountAspectMarquee('shop_derom', 140, 4.64, 94.1, Math.PI, 4.6, 3.6, 0xa855f7, 0x38bdf8, 1.1);
  mountTechBillboard('derom', 140, 25.6, 94.55, Math.PI, 13.2, 4.8, 0xa855f7, 0x38bdf8, 2.4);

  const vaultMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b2e,
    roughness: 0.45,
    metalness: 0.6,
  });
  const addVaultWall = (wx: number, wz: number, ww: number, wd: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 5.2, wd), vaultMat);
    wall.position.set(wx, 2.6, wz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    cityGroup.add(wall);
    cameraOccluders.push(wall);
    colliders.push({
      minX: wx - ww * 0.5,
      maxX: wx + ww * 0.5,
      minZ: wz - wd * 0.5,
      maxZ: wz + wd * 0.5,
      maxY: 5.5,
    });
  };
  addVaultWall(122, 152, 46, 2.4);
  addVaultWall(152, 128, 2.4, 46);
  addVaultWall(94, 128, 2.4, 24);

  const securityBeams: SecurityBeam[] = [];
  const createScanner = (sx: number, sz: number, len: number, speed: number, phase: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 1.2, sz);
    const emitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.7, 2.4, 10),
      towerTrimMat
    );
    pivot.add(emitter);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, len, 8),
      new THREE.MeshBasicMaterial({ color: 0xe879f9 })
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(len * 0.5, 0.1, 0);
    pivot.add(beam);
    cityGroup.add(pivot);
    colliders.push({
      minX: sx - 0.75,
      maxX: sx + 0.75,
      minZ: sz - 0.75,
      maxZ: sz + 0.75,
      maxY: 2.5,
    });
    securityBeams.push({ pivot, originX: sx, originZ: sz, length: len, speed, phase });
  };
  createScanner(118, 126, 17, 1.15, 0);
  createScanner(132, 114, 15, -1.3, 1.5);

  // --- DISTRICT 5: Memory Layer Central Hub (0, -130) ---
  // Grounded Steel Monument Frame for Memory Layer Billboard at (0, 0, -154)
  {
    const mlFrame = new THREE.Group();
    mlFrame.position.set(0, 0, -154);

    const mlTex = textures.billboardTextures.get('wide_memory_layer');
    const mlTex2 = textures.billboardTextures.get('wide_memory_layer_2') ?? mlTex;
    const [ml1W, ml1H] = fitAspect('wide_memory_layer', 9.6, 9.6);
    const [ml2W, ml2H] = fitAspect('wide_memory_layer_2', 9.6, 9.6);
    const mlCabW = Math.max(ml1W, ml2W) + 0.8;
    const mlCabH = Math.max(ml1H, ml2H) + 0.75;
    const mlCenterY = 10.55 + mlCabH * 0.5;
    const mlPostH = 10.55 + mlCabH - 0.5;

    [-5.6, 5.6].forEach((px) => {
      const footing = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.85, 1.9),
        concreteTrimMat
      );
      footing.position.set(px, 0.425, 0);
      mlFrame.add(footing);

      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, mlPostH, 0.85),
        steelTrussMat
      );
      post.position.set(px, mlPostH * 0.5, 0);
      post.castShadow = true;
      mlFrame.add(post);

      colliders.push({
        minX: px - 0.95,
        maxX: px + 0.95,
        minZ: -154 - 0.95,
        maxZ: -154 + 0.95,
        maxY: mlPostH + 0.5,
      });
    });

    const crossbar = new THREE.Mesh(
      new THREE.BoxGeometry(12.8, 0.9, 1.0),
      steelTrussMat
    );
    crossbar.position.set(0, 10.1, 0);
    mlFrame.add(crossbar);

    if (mlTex && mlTex2) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(mlCabW, mlCabH, 0.6),
        towerTrimMat
      );
      board.position.set(0, mlCenterY, 0);
      mlFrame.add(board);

      const mlMatF = new THREE.MeshStandardMaterial({
        map: mlTex,
        emissiveMap: mlTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.46,
        roughness: 0.48,
        metalness: 0.05,
      });
      const faceF = new THREE.Mesh(new THREE.PlaneGeometry(ml1W, ml1H), mlMatF);
      faceF.position.set(0, mlCenterY, 0.33);
      mlFrame.add(faceF);

      const mlMatB = new THREE.MeshStandardMaterial({
        map: mlTex2,
        emissiveMap: mlTex2,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.46,
        roughness: 0.48,
        metalness: 0.05,
      });
      const faceB = new THREE.Mesh(new THREE.PlaneGeometry(ml2W, ml2H), mlMatB);
      faceB.position.set(0, mlCenterY, -0.33);
      faceB.rotation.y = Math.PI;
      mlFrame.add(faceB);

      const mlStripMat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.05,
      });
      const mlTopStrip = new THREE.Mesh(new THREE.BoxGeometry(mlCabW + 0.2, 0.2, 0.72), mlStripMat);
      mlTopStrip.position.set(0, mlCenterY + mlCabH * 0.5 + 0.1, 0);
      mlFrame.add(mlTopStrip);

      animatedBillboards.push({
        screenMats: [mlMatF, mlMatB],
        accentMats: [mlStripMat],
        phase: 0.2,
        speed: 0.42,
        baseEmissive: 0.46,
      });
    }
    cityGroup.add(mlFrame);
    cameraOccluders.push(mlFrame);
  }

  const nexusPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(6, 7.2, 1.5, 16),
    towerTrimMat
  );
  nexusPedestal.position.set(0, 0.75, -130);
  nexusPedestal.receiveShadow = true;
  nexusPedestal.castShadow = true;
  cityGroup.add(nexusPedestal);
  colliders.push({
    minX: -6.2,
    maxX: 6.2,
    minZ: -136.2,
    maxZ: -123.8,
    maxY: 3.5,
  });

  // Angled containment struts grounded on nexusPedestal cradling memoryNexusOrb
  const nexusStrutMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0x84cc16,
    emissiveIntensity: 0.7,
    metalness: 0.6,
    roughness: 0.3,
  });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 3.2, 0.35),
      nexusStrutMat
    );
    arm.position.set(Math.cos(ang) * 3.8, 2.7, -130 + Math.sin(ang) * 3.8);
    arm.rotation.z = Math.cos(ang) * 0.48;
    arm.rotation.x = -Math.sin(ang) * 0.48;
    cityGroup.add(arm);
  }

  const memoryNexusOrb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.6, 1),
    new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x84cc16,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      metalness: 0.5,
    })
  );
  memoryNexusOrb.position.set(0, 5.4, -130);
  cityGroup.add(memoryNexusOrb);

  [
    [34, -130],
    [0, -164],
    [-34, -130],
    [0, -96],
  ].forEach(([rx, rz]) => {
    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.6, 9, 8),
      towerTrimMat
    );
    pylon.position.set(rx, 4.5, rz);
    pylon.castShadow = true;
    cityGroup.add(pylon);
    cameraOccluders.push(pylon);

    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.3, 0),
      new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        emissive: 0x84cc16,
        emissiveIntensity: 1.4,
      })
    );
    tip.position.set(rx, 10.2, rz);
    cityGroup.add(tip);
    colliders.push({ minX: rx - 1.6, maxX: rx + 1.6, minZ: rz - 1.6, maxZ: rz + 1.6, maxY: 11 });
  });

  // 5. LANDSCAPED WEST CITY PARK (-42, 126) & OPTIMUM ACADEMY CAMPUS (42, 126)
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    roughness: 0.9,
    metalness: 0.02,
  });
  applyOutdoorWeatherShader(grassMat, false);

  {
    const px = -42;
    const pz = 126;
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(52, 0.22, 52), grassMat);
    lawn.position.set(px, 0.16, pz);
    lawn.receiveShadow = true;
    cityGroup.add(lawn);
  }

  const campaign = buildOptimumCampaignVenue(
    cityGroup,
    colliders,
    cameraOccluders,
    textures,
    isSoftwareGl
  );

  // Build Enterable Multi-Floor OPTIMUM ACADEMY at (42, 126)
  const academy = buildOptimumAcademy(
    cityGroup,
    colliders,
    cameraOccluders,
    textures,
    animatedBillboards
  );
  weatherShelters.push(...academy.weatherShelters);

  // Build Enterable OPTIMUM NIGHTCLUB at West-Central Block (-126, 42)
  const nightclub = buildOptimumNightclub(
    cityGroup,
    colliders,
    cameraOccluders,
    textures,
    isSoftwareGl
  );
  weatherShelters.push(...nightclub.weatherShelters);

  // Build Enterable OPTIMUM THEATRE at East-Central Block (126, -42)
  const theatre = buildOptimumTheatre(
    cityGroup,
    colliders,
    cameraOccluders,
    textures,
    isSoftwareGl
  );
  weatherShelters.push(...theatre.weatherShelters);

  // 6. COMMERCIAL & RESIDENTIAL SKYSCRAPERS
  const commercialSpots: Array<[number, number, number, number, number, number]> = [
    [-42, -42, 15, 15, 30, 0x38bdf8],
    [42, -42, 16, 14, 34, 0xf59e0b],
    [-42, 42, 14, 16, 28, 0x10b981],
    [42, 42, 15, 15, 32, 0xa855f7],
    [-42, -126, 14, 14, 26, 0x84cc16],
    [42, -126, 14, 14, 34, 0x84cc16],
    [-126, -42, 15, 14, 25, 0x22d3ee],
    [126, 42, 15, 14, 26, 0xa855f7],
    [-192, -126, 16, 16, 42, 0x22d3ee],
    [-192, -42, 15, 16, 33, 0x38bdf8],
    [-192, 42, 16, 15, 36, 0x10b981],
    [-192, 126, 16, 16, 30, 0x10b981],
    [192, -126, 16, 16, 44, 0xf59e0b],
    [192, -42, 15, 16, 35, 0xf59e0b],
    [192, 42, 16, 15, 38, 0xa855f7],
    [192, 126, 16, 16, 32, 0xa855f7],
    [-126, 192, 16, 16, 34, 0x10b981],
    [-42, 192, 18, 14, 29, 0x38bdf8],
    [42, 192, 18, 14, 28, 0x38bdf8],
    [126, 192, 16, 16, 36, 0xa855f7],
    [-126, -192, 16, 16, 38, 0x22d3ee],
    [-42, -192, 16, 15, 31, 0x84cc16],
    [42, -192, 16, 15, 33, 0x84cc16],
    [126, -192, 16, 16, 40, 0xf59e0b],
  ];

  commercialSpots.forEach(([x, z, w, d, h, col], i) => {
    if (!isOnRoad(x, z, 9)) {
      addSkyscraper(x, z, w, d, h, col, i % 3 === 0);
    }
  });

  // 6B. DEDICATED DISTRICT & CENTRAL TOWER BUILDING BILLBOARDS (ONE CAMPAIGN PER BUILDING)
  // Central Plaza NW Tower (-42, -42, w=15, d=15, h=30, roofY=35.1)
  mountAspectRooftop('wide_optimum_hq', -42, 35.1, -38.1, 0, 10.0, 9.8, 0x38bdf8, 0xa855f7, 0.1);
  mountBillboardOnBuilding('optimum_hq_2', -42, 16.0, -34.15, 0, 9.6, 11.4, 0x38bdf8, 0xa855f7, 1.0);
  mountAspectVertical('vert_optimum', -34.15, 16.0, -42, Math.PI / 2, 5.8, 8.2, 0x38bdf8, 0xa855f7, 1.8);
  mountTechBillboard('optimum', -49.85, 21.8, -42, -Math.PI / 2, 13.6, 4.8, 0x38bdf8, 0xa855f7, 0.6);

  // Central Plaza NE Tower (42, -42, w=16, d=14, h=34, roofY=39.1)
  mountAspectRooftop('wide_optimum_hq_2', 42, 39.1, -38.4, 0, 10.0, 9.8, 0x38bdf8, 0xa855f7, 0.5);
  mountBillboardOnBuilding('optimum_hq', 33.65, 17.0, -42, -Math.PI / 2, 9.6, 11.4, 0x38bdf8, 0xa855f7, 1.4);
  mountAspectVertical('vert_optimum', 42, 16.5, -34.65, 0, 5.8, 8.2, 0x38bdf8, 0xa855f7, 2.2);
  mountTechBillboard('optimum', 42, 26.2, -34.55, 0, 14.8, 5.2, 0x38bdf8, 0xa855f7, 0.3);
  mountTechBillboard('optimum', 50.35, 22.8, -42, Math.PI / 2, 13.2, 4.8, 0x38bdf8, 0xa855f7, 1.1);

  // Central Plaza SW Tower (-42, 42, w=14, d=16, h=28, roofY=33.1)
  mountAspectRooftop('wide_deram_2', -42, 33.1, 37.8, Math.PI, 9.6, 9.8, 0x10b981, 0x22d3ee, 0.9);
  mountBillboardOnBuilding('deram', -34.65, 15.2, 42, Math.PI / 2, 9.6, 11.4, 0x10b981, 0x22d3ee, 1.7);
  mountAspectVertical('vert_deram', -42, 15.5, 33.65, Math.PI, 5.8, 8.2, 0x10b981, 0x22d3ee, 2.5);
  mountAspectMarquee('shop_deram', -34.1, 4.64, 42, Math.PI / 2, 4.6, 3.6, 0x10b981, 0x22d3ee, 0.6);
  mountTechBillboard('deram', -49.35, 19.0, 42, -Math.PI / 2, 14.0, 4.8, 0x10b981, 0x22d3ee, 1.3);

  // Central Plaza SE Tower (42, 42, w=15, d=15, h=32, roofY=37.1)
  mountAspectRooftop('wide_derom', 42, 37.1, 38.1, Math.PI, 9.8, 9.8, 0xa855f7, 0x38bdf8, 1.3);
  mountBillboardOnBuilding('derom', 42, 16.2, 34.15, Math.PI, 9.6, 11.4, 0xa855f7, 0x38bdf8, 2.1);
  mountAspectVertical('vert_derom', 34.15, 16.5, 42, -Math.PI / 2, 5.8, 8.2, 0xa855f7, 0x38bdf8, 2.9);
  mountAspectMarquee('shop_derom', 33.6, 4.64, 42, -Math.PI / 2, 4.6, 3.6, 0xa855f7, 0x38bdf8, 0.8);
  mountTechBillboard('derom', 49.85, 21.0, 42, Math.PI / 2, 13.8, 4.8, 0xa855f7, 0x38bdf8, 1.6);

  // Memory Layer Central Hub Flanking Skyscrapers (-42, -126) & (42, -126)
  mountAspectRooftop('wide_memory_layer_2', -38.4, 31.1, -126, Math.PI / 2, 9.6, 9.8, 0x84cc16, 0x22d3ee, 0.4);
  mountBillboardOnBuilding('memory_layer', -34.65, 14.5, -126, Math.PI / 2, 9.6, 11.4, 0x84cc16, 0x22d3ee, 1.2);
  mountAspectVertical('vert_memory_layer', -42, 14.5, -118.65, 0, 5.8, 8.2, 0x84cc16, 0x22d3ee, 2.0);
  mountTechBillboard('memory_layer', -49.35, 17.5, -126, -Math.PI / 2, 13.2, 4.6, 0x84cc16, 0x22d3ee, 0.9);

  mountAspectRooftop('wide_memory_layer', 38.4, 39.1, -126, -Math.PI / 2, 9.6, 9.8, 0x84cc16, 0x22d3ee, 0.7);
  mountBillboardOnBuilding('memory_layer_2', 34.65, 14.8, -126, -Math.PI / 2, 9.6, 11.4, 0x84cc16, 0x22d3ee, 1.5);
  mountAspectMarquee('shop_memory_layer', 34.1, 4.64, -126, -Math.PI / 2, 4.6, 3.6, 0x84cc16, 0x22d3ee, 2.3);
  mountTechBillboard('memory_layer', 42, 25.6, -118.55, 0, 13.4, 5.0, 0x84cc16, 0x22d3ee, 2.8);

  // 6C. CITYWIDE HIGH-VISIBILITY TECHNOLOGY NAME BILLBOARDS (OUTER SKYLINE, HIGHWAYS & INTERSECTIONS)
  // OPTIMUM — Central South Twin Towers + West Avenue Landmark
  mountTechBillboard('optimum', -42, 19.5, 184.65, Math.PI, 15.4, 5.2, 0x38bdf8, 0xa855f7, 0.2);
  mountTechRooftop('optimum', -42, 34.1, 196.1, Math.PI, 12.6, 4.5, 0x38bdf8, 0xa855f7, 0.5);
  mountTechBillboard('optimum', 42, 19.2, 184.65, Math.PI, 15.4, 5.2, 0x38bdf8, 0xa855f7, 0.8);
  mountTechRooftop('optimum', 42, 33.1, 196.1, Math.PI, 12.6, 4.5, 0x38bdf8, 0xa855f7, 1.1);
  mountTechBillboard('optimum', -184.15, 22.5, -42, Math.PI / 2, 14.0, 5.0, 0x38bdf8, 0xa855f7, 1.4);

  // RLNC — Northwest Expressway, North Border Towers & West Connector
  mountTechBillboard('rlnc', -183.65, 25.0, -126, Math.PI / 2, 14.6, 5.2, 0x22d3ee, 0x8b5cf6, 0.4);
  mountTechRooftop('rlnc', -192, 47.1, -121.6, 0, 11.8, 4.4, 0x22d3ee, 0x8b5cf6, 0.9);
  mountTechBillboard('rlnc', -126, 23.0, -183.65, 0, 14.6, 5.2, 0x22d3ee, 0x8b5cf6, 1.3);
  mountTechRooftop('rlnc', -126, 43.1, -187.6, 0, 11.8, 4.4, 0x22d3ee, 0x8b5cf6, 1.7);
  mountTechBillboard('rlnc', -118.15, 16.5, -42, Math.PI / 2, 13.0, 4.6, 0x22d3ee, 0x8b5cf6, 2.1);

  // mump2p — Highway Towers, East Expressway Megatower & North Expressway Skyline
  mountTechBillboard('mump2p', 97.15, 16.8, -134, -Math.PI / 2, 12.2, 4.4, 0xf59e0b, 0x22d3ee, 0.3);
  mountTechBillboard('mump2p', 183.65, 25.5, -126, -Math.PI / 2, 14.8, 5.2, 0xf59e0b, 0x22d3ee, 0.8);
  mountTechRooftop('mump2p', 192, 49.1, -121.6, 0, 11.8, 4.4, 0xf59e0b, 0x22d3ee, 1.2);
  mountTechBillboard('mump2p', 126, 23.5, -183.65, 0, 14.6, 5.2, 0xf59e0b, 0x22d3ee, 1.6);

  // DeRAM — Southwest Expressway, South-West Intersection & Mid-West Memory Centers
  mountTechBillboard('deram', -183.65, 19.8, 126, Math.PI / 2, 14.6, 5.0, 0x10b981, 0x22d3ee, 0.4);
  mountTechRooftop('deram', -192, 35.1, 130.4, 0, 11.8, 4.4, 0x10b981, 0x22d3ee, 0.9);
  mountTechBillboard('deram', -117.65, 20.5, 192, Math.PI / 2, 14.4, 5.0, 0x10b981, 0x22d3ee, 1.4);
  mountTechRooftop('deram', -126, 39.1, 196.4, Math.PI, 11.8, 4.4, 0x10b981, 0x22d3ee, 1.8);
  mountTechBillboard('deram', -192, 18.8, 34.15, Math.PI, 13.0, 4.5, 0x10b981, 0x22d3ee, 2.2);

  // DeROM — East Archive Highway, South-East Intersection & Commercial Towers
  mountTechBillboard('derom', 183.65, 22.8, 42, -Math.PI / 2, 13.8, 4.8, 0xa855f7, 0x38bdf8, 0.5);
  mountTechRooftop('derom', 192, 43.1, 46.1, 0, 11.6, 4.4, 0xa855f7, 0x38bdf8, 1.0);
  mountTechBillboard('derom', 117.65, 21.8, 192, -Math.PI / 2, 14.6, 5.0, 0xa855f7, 0x38bdf8, 1.5);
  mountTechRooftop('derom', 126, 41.1, 196.4, Math.PI, 11.8, 4.4, 0xa855f7, 0x38bdf8, 1.9);
  mountTechBillboard('derom', 118.15, 17.0, 42, -Math.PI / 2, 13.0, 4.6, 0xa855f7, 0x38bdf8, 2.3);

  // Memory Layer — North Skyline Gate Towers + Far West & Far East Skyline Landmarks
  mountTechBillboard('memory_layer', -42, 20.8, -184.15, 0, 14.6, 5.0, 0x84cc16, 0x22d3ee, 0.3);
  mountTechRooftop('memory_layer', -42, 36.1, -187.9, 0, 11.6, 4.4, 0x84cc16, 0x22d3ee, 0.7);
  mountTechRooftop('memory_layer', 42, 38.1, -187.9, 0, 11.6, 4.4, 0x84cc16, 0x22d3ee, 1.2);
  mountTechBillboard('memory_layer', -183.65, 22.5, 42, Math.PI / 2, 13.8, 4.8, 0x84cc16, 0x22d3ee, 1.7);
  mountTechBillboard('memory_layer', 183.65, 20.5, 126, -Math.PI / 2, 14.6, 5.0, 0x84cc16, 0x22d3ee, 2.1);
  mountTechRooftop('memory_layer', 192, 37.1, 130.4, 0, 11.8, 4.4, 0x84cc16, 0x22d3ee, 2.5);

  // 6D. FRAMED REFERENCE WALL BANNERS ON EMPTY COMMERCIAL BUILDING WALLS
  mountBillboardOnBuilding('academy_muriel', 184.15, 17.5, -42, -Math.PI / 2, 9.2, 11.2, 0x38bdf8, 0xa855f7, 0.4);
  mountBillboardOnBuilding('academy_anime', 42, 16.5, -184.15, 0, 9.4, 11.0, 0x38bdf8, 0x22d3ee, 0.9);
  mountBillboardOnBuilding('academy_navy_man', -33.65, 15.8, -192, Math.PI / 2, 9.4, 10.2, 0x38bdf8, 0x22d3ee, 1.3);
  mountBillboardOnBuilding('academy_muriel', -126, 14.2, -34.65, 0, 8.8, 10.6, 0x22d3ee, 0x8b5cf6, 0.6);
  mountBillboardOnBuilding('academy_flash', -42, 13.8, 199.35, 0, 8.6, 10.4, 0x10b981, 0x22d3ee, 1.5);
  mountBillboardOnBuilding('academy_logo', 126, 14.5, 34.65, Math.PI, 8.6, 10.6, 0x38bdf8, 0xa855f7, 0.5);
  mountBillboardOnBuilding('academy_kent', 126, 14.5, 49.35, 0, 8.6, 10.6, 0xa855f7, 0x38bdf8, 1.8);
  mountBillboardOnBuilding('academy_logo', 32.65, 15.2, 192, -Math.PI / 2, 8.8, 10.8, 0x38bdf8, 0x22d3ee, 0.7);
  mountBillboardOnBuilding('academy_kent', -32.65, 15.5, 192, Math.PI / 2, 8.8, 10.8, 0x38bdf8, 0x10b981, 1.4);
  mountBillboardOnBuilding('nancy_lynch', 102, 14.8, 141.35, 0, 9.2, 11.2, 0x38bdf8, 0x22d3ee, 1.2, 0.44, true);

  // 6E. CITYWIDE OFFICIAL OPTIMUM ADVERTISING BILLBOARD NETWORK (EXACT ORIGINAL LOGO)
  // 1) Large Rooftop OPTIMUM LED Billboards mounted atop major skyscrapers across all quadrants
  mountAspectRooftop('optimum_logo_led', -126, 30.1, -38.38, 0, 8.4, 10.5, 0x38bdf8, 0x22d3ee, 0.2, 0.58, true);
  mountAspectRooftop('optimum_logo_led', -42, 34.1, 188.6, Math.PI, 8.0, 10.0, 0x38bdf8, 0xa855f7, 0.6, 0.58, true);
  mountAspectRooftop('optimum_logo_led', 126, 31.1, 45.62, Math.PI, 8.4, 10.5, 0x38bdf8, 0xa855f7, 1.4, 0.58, true);
  mountAspectRooftop('optimum_logo_led', -192, 38.1, -37.86, 0, 8.6, 10.75, 0x22d3ee, 0x38bdf8, 1.8, 0.58, true);
  mountAspectRooftop('optimum_logo_led', -192, 41.1, 46.3, 0, 8.8, 11.0, 0x38bdf8, 0x10b981, 2.2, 0.58, true);
  mountAspectRooftop('optimum_logo_led', 192, 40.1, -37.3, 0, 8.6, 10.75, 0x38bdf8, 0xf59e0b, 2.6, 0.58, true);
  mountAspectRooftop('optimum_logo_led', -104, 32.1, -130.8, 0, 7.8, 9.75, 0x22d3ee, 0x8b5cf6, 0.4, 0.58, true);
  mountAspectRooftop('optimum_logo_led', 104, 30.1, -130.5, 0, 7.8, 9.75, 0x38bdf8, 0xf59e0b, 0.8, 0.58, true);
  mountAspectRooftop('optimum_logo_led', -100, 34.1, 137.2, Math.PI, 7.8, 9.75, 0x10b981, 0x38bdf8, 1.2, 0.58, true);
  mountAspectRooftop('optimum_logo_led', 102, 32.1, 137.6, Math.PI, 8.0, 10.0, 0xa855f7, 0x38bdf8, 1.6, 0.58, true);

  // 2) Medium-Sized OPTIMUM Advertisements mounted cleanly onto selected city buildings & podium awnings
  mountBillboardOnBuilding('optimum_logo_led', -42, 15.2, 50.35, 0, 6.4, 8.0, 0x38bdf8, 0x22d3ee, 0.3, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', 42, 11.8, 49.85, 0, 6.0, 7.5, 0x38bdf8, 0xa855f7, 0.7, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', 42, 15.0, -49.35, Math.PI, 6.4, 8.0, 0x38bdf8, 0x22d3ee, 1.1, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', -42, 12.2, -49.85, Math.PI, 6.0, 7.5, 0x38bdf8, 0xa855f7, 1.5, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', -51.35, 14.8, 192, -Math.PI / 2, 6.4, 8.0, 0x38bdf8, 0x22d3ee, 1.9, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', 51.35, 14.8, 192, Math.PI / 2, 6.4, 8.0, 0x38bdf8, 0x22d3ee, 2.3, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', 117.65, 15.6, -192, -Math.PI / 2, 6.6, 8.25, 0x38bdf8, 0xf59e0b, 2.7, 0.58, true);
  mountBillboardOnBuilding('optimum_logo_led', -117.65, 15.6, -192, Math.PI / 2, 6.6, 8.25, 0x38bdf8, 0x22d3ee, 3.1, 0.58, true);

  mountAspectMarquee('shop_optimum_logo', 50.55, 4.64, -42, Math.PI / 2, 4.2, 5.25, 0x38bdf8, 0xa855f7, 0.4);
  mountAspectMarquee('shop_optimum_logo', -50.05, 4.64, -42, -Math.PI / 2, 4.2, 5.25, 0x38bdf8, 0x22d3ee, 1.0);
  mountAspectMarquee('shop_optimum_logo', -118.0, 4.64, -42, Math.PI / 2, 4.2, 5.25, 0x38bdf8, 0x22d3ee, 1.6);
  mountAspectMarquee('shop_optimum_logo', 118.4, 4.64, 42, -Math.PI / 2, 4.2, 5.25, 0x38bdf8, 0xa855f7, 2.2);

  // 3) Smaller Digital OPTIMUM Advertising Screens grounded on sidewalks near roads & key intersections
  const optimumStreetKiosks: Array<[number, number, number, number, number, number]> = [
    // Central HQ Plaza avenue entrances
    [13.8, 31.2, Math.PI / 4, 0x38bdf8, 0xa855f7, 0.1],
    [-13.8, -31.2, Math.PI / 4, 0x38bdf8, 0x22d3ee, 0.6],
    [-31.2, 13.8, -Math.PI / 4, 0x38bdf8, 0xa855f7, 1.1],
    [31.2, -13.8, -Math.PI / 4, 0x38bdf8, 0x22d3ee, 1.6],
    // Major north/south/east/west intersection corners (including Academy avenue)
    [-14.2, -69.5, Math.PI / 4, 0x38bdf8, 0x84cc16, 0.3],
    [14.2, -98.5, Math.PI / 4, 0x38bdf8, 0x84cc16, 0.9],
    [-14.2, 69.5, -Math.PI / 4, 0x38bdf8, 0x22d3ee, 1.4],
    [13.8, 70.0, Math.PI / 4, 0x38bdf8, 0xa855f7, 1.9],
    [-69.5, -14.2, -Math.PI / 4, 0x38bdf8, 0x22d3ee, 0.5],
    [-98.5, 14.2, -Math.PI / 4, 0x38bdf8, 0x10b981, 1.2],
    [69.5, 14.2, Math.PI / 4, 0x38bdf8, 0xa855f7, 1.7],
    [98.5, -14.2, Math.PI / 4, 0x38bdf8, 0xf59e0b, 2.3],
    // Four outer district hub intersections
    [-69.5, -98.5, -Math.PI / 4, 0x22d3ee, 0x8b5cf6, 0.7],
    [69.5, -98.5, Math.PI / 4, 0xf59e0b, 0x38bdf8, 1.3],
    [-69.5, 69.5, Math.PI / 4, 0x10b981, 0x38bdf8, 2.0],
    [69.5, 69.5, -Math.PI / 4, 0xa855f7, 0x38bdf8, 2.6],
  ];
  optimumStreetKiosks.forEach(([kx, kz, kry, accA, accB, phase]) => {
    mountAspectStreetKiosk('optimum_kiosk', kx, 0.19, kz, kry, 2.4, 3.0, accA, accB, phase, 0.58);
  });

  // 7. CURVED CANTILEVER STREETLAMPS WITH GROUNDED PLINTHS (InstancedMesh)
  const lampPositions: Array<[number, number, number]> = [];
  for (const r of ROAD_LINES) {
    for (let d = -152; d <= 152; d += 38) {
      if (ROAD_LINES.some((cross) => Math.abs(d - cross) < 14)) continue;
      lampPositions.push([r + 10.5, d, -Math.PI / 2]); // Faces west toward road center
      lampPositions.push([d, r + 10.5, Math.PI]); // Faces north toward road center
    }
  }

  const plinthGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.5, 8);
  const plinthInst = new THREE.InstancedMesh(plinthGeo, concreteTrimMat, lampPositions.length);
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.4, 8);
  const poleInst = new THREE.InstancedMesh(poleGeo, towerTrimMat, lampPositions.length);
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 2.2);
  const armInst = new THREE.InstancedMesh(armGeo, steelTrussMat, lampPositions.length);
  const bulbGeo = new THREE.BoxGeometry(0.45, 0.16, 1.05);
  const lampBulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.35,
  });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMaterial, lampPositions.length);

  // Additive Night Streetlamp Road/Sidewalk Light Pools (zero point-light overhead)
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPoolMap,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const lampPoolGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const lampPoolInst = new THREE.InstancedMesh(lampPoolGeo, lampPoolMat, lampPositions.length);
  lampPoolInst.visible = false;

  lampPositions.forEach(([lx, lz, rotY], idx) => {
    dummy.position.set(lx, 0.25, lz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plinthInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx, 3.2, lz);
    dummy.updateMatrix();
    poleInst.setMatrixAt(idx, dummy.matrix);

    const armDirX = Math.sin(rotY);
    const armDirZ = Math.cos(rotY);
    dummy.position.set(lx + armDirX * 1.05, 6.32, lz + armDirZ * 1.05);
    dummy.updateMatrix();
    armInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx + armDirX * 1.9, 6.24, lz + armDirZ * 1.9);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(lx + armDirX * 2.25, 0.045, lz + armDirZ * 2.25);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    lampPoolInst.setMatrixAt(idx, dummy.matrix);

    colliders.push({
      minX: lx - 0.42,
      maxX: lx + 0.42,
      minZ: lz - 0.42,
      maxZ: lz + 0.42,
      maxY: 6.5,
    });
  });
  plinthInst.instanceMatrix.needsUpdate = true;
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  lampPoolInst.instanceMatrix.needsUpdate = true;
  plinthInst.computeBoundingSphere();
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  lampPoolInst.computeBoundingSphere();
  cityGroup.add(plinthInst, poleInst, armInst, bulbInst, lampPoolInst);

  // 7B. 3D ANIMATED INTERSECTION TRAFFIC & PEDESTRIAN CROSSWALK SIGNALS
  const signalIntersections: Array<[number, number]> = [
    [-84, -84],
    [84, -84],
    [-84, 84],
    [84, 84],
    [0, -84],
    [0, 84],
    [-84, 0],
    [84, 0],
    [-168, -84],
    [-168, 84],
    [168, -84],
    [168, 84],
    [-84, -168],
    [84, -168],
    [-84, 168],
    [84, 168],
  ];
  const sigPostPart = new THREE.CylinderGeometry(0.12, 0.16, 6.2, 8).toNonIndexed();
  sigPostPart.translate(0, 3.1, 0);
  const sigHousingPart = new THREE.BoxGeometry(0.45, 1.35, 0.42).toNonIndexed();
  sigHousingPart.translate(0, 5.5, 4.1);
  const pedBoxPart = new THREE.BoxGeometry(0.32, 0.44, 0.24).toNonIndexed();
  pedBoxPart.translate(0, 2.85, 0.22);
  const sigTrimMergedGeo = mergeGeometries([sigPostPart, sigHousingPart, pedBoxPart], false);
  sigPostPart.dispose();
  sigHousingPart.dispose();
  pedBoxPart.dispose();

  const sigMastGeo = new THREE.BoxGeometry(0.14, 0.14, 4.4);
  const sigLensGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.46, 10);
  const pedLensGeo = new THREE.PlaneGeometry(0.22, 0.3);

  signalIntersections.forEach(([ix, iz]) => {
    const redNs = new THREE.MeshBasicMaterial({ color: 0x3b0d14 });
    const amberNs = new THREE.MeshBasicMaterial({ color: 0x3a2606 });
    const greenNs = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const redEw = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const amberEw = new THREE.MeshBasicMaterial({ color: 0x3a2606 });
    const greenEw = new THREE.MeshBasicMaterial({ color: 0x0c331c });
    const pedCrossNs = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const pedCrossEw = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    const buildCornerSignal = (
      cx: number,
      cz: number,
      ry: number,
      rMat: THREE.MeshBasicMaterial,
      aMat: THREE.MeshBasicMaterial,
      gMat: THREE.MeshBasicMaterial,
      pedMat: THREE.MeshBasicMaterial
    ) => {
      const sigGroup = new THREE.Group();
      sigGroup.position.set(cx, 0, cz);
      sigGroup.rotation.y = ry;

      const sigTrimBody = new THREE.Mesh(sigTrimMergedGeo, towerTrimMat);
      sigGroup.add(sigTrimBody);

      const mast = new THREE.Mesh(sigMastGeo, steelTrussMat);
      mast.position.set(0, 6.0, 2.2);
      sigGroup.add(mast);

      [
        { y: 5.9, mat: rMat },
        { y: 5.5, mat: aMat },
        { y: 5.1, mat: gMat },
      ].forEach(({ y, mat }) => {
        const lens = new THREE.Mesh(sigLensGeo, mat);
        lens.rotation.z = Math.PI / 2;
        lens.position.set(0, y, 4.1);
        sigGroup.add(lens);
      });

      const pedFaceFront = new THREE.Mesh(pedLensGeo, pedMat);
      pedFaceFront.position.set(0, 2.85, 0.35);
      sigGroup.add(pedFaceFront);

      const pedFaceBack = new THREE.Mesh(pedLensGeo, pedMat);
      pedFaceBack.rotation.y = Math.PI;
      pedFaceBack.position.set(0, 2.85, 0.09);
      sigGroup.add(pedFaceBack);

      cityGroup.add(sigGroup);
      colliders.push({
        minX: cx - 0.35,
        maxX: cx + 0.35,
        minZ: cz - 0.35,
        maxZ: cz + 0.35,
        maxY: 6.3,
      });
    };

    buildCornerSignal(ix - 11.2, iz - 11.2, Math.PI / 2, redNs, amberNs, greenNs, pedCrossEw);
    buildCornerSignal(ix + 11.2, iz + 11.2, 0, redEw, amberEw, greenEw, pedCrossNs);

    trafficSignals.push({
      x: ix,
      z: iz,
      redNs,
      amberNs,
      greenNs,
      redEw,
      amberEw,
      greenEw,
      pedCrossNs,
      pedCrossEw,
    });
  });

  // 8. MULTI-BRANCH & VARIED-CANOPY 3D TREES IN PARKS & PLAZAS (InstancedMesh)
  const treeCoords: Array<[number, number]> = [
    [-26, -26],
    [26, -26],
    [-26, 26],
    [26, 26],
    [-60, 108],
    [-24, 108],
    [-60, 144],
    [-24, 144],
    [15, 99],
    [69, 99],
    [15, 153],
    [69, 153],
    [-66, 26],
    [-66, 58],
    [66, 26],
    [66, 58],
    [-66, -58],
    [66, -58],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    color: 0xd6bfa9,
    roughness: 0.9,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 });
  applyOutdoorWeatherShader(leafMat, false);
  // Subtle zero-CPU GPU wind sway for foliage canopies
  const prevLeafCompile = leafMat.onBeforeCompile;
  leafMat.customProgramCacheKey = () => 'outdoor-foliage-wind';
  leafMat.onBeforeCompile = (shader, renderer) => {
    prevLeafCompile(shader, renderer);
    shader.uniforms.uTime = weatherUniforms.uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fHeight = clamp((position.y + 1.2) * 0.42, 0.0, 1.0);
        vec4 fInstPos = vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          fInstPos = instanceMatrix * fInstPos;
        #endif
        float fPhase = fInstPos.x * 0.35 + fInstPos.z * 0.28;
        transformed.x += sin(uTime * 1.85 + fPhase) * 0.095 * fHeight;
        transformed.z += cos(uTime * 1.45 + fPhase * 1.2) * 0.075 * fHeight;`
      );
  };
  const planterInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.95, 0.16, 6, 14),
    concreteTrimMat,
    treeCoords.length
  );
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.38, 2.8, 8),
    trunkMat,
    treeCoords.length
  );
  const branchInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.09, 0.15, 1.45, 6),
    trunkMat,
    treeCoords.length * 2
  );
  const leafInst = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.48, 1),
    leafMat,
    treeCoords.length * 3
  );
  const leafShades = [
    new THREE.Color(0x15803d),
    new THREE.Color(0x16a34a),
    new THREE.Color(0x166534),
    new THREE.Color(0x22c55e),
  ];

  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.85 + (i % 3) * 0.16;

    dummy.position.set(tx, 0.24, tz);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    planterInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 1.35 * s, tz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    // Two angled side branches
    dummy.position.set(tx + 0.42 * s, 2.45 * s, tz + 0.18 * s);
    dummy.rotation.set(0.2, 0.4, -0.65);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(tx - 0.38 * s, 2.65 * s, tz - 0.24 * s);
    dummy.rotation.set(-0.25, -0.3, 0.62);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i * 2 + 1, dummy.matrix);

    // 3 layered foliage canopies per tree with varied greens
    dummy.rotation.set(0, i * 0.5, 0);
    dummy.position.set(tx, 3.25 * s, tz);
    dummy.scale.set(s * 1.15, s * 0.92, s * 1.15);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i * 3, dummy.matrix);
    leafInst.setColorAt(i * 3, leafShades[i % leafShades.length]);

    dummy.position.set(tx + 0.65 * s, 3.85 * s, tz - 0.32 * s);
    dummy.scale.set(s * 0.78, s * 0.76, s * 0.78);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i * 3 + 1, dummy.matrix);
    leafInst.setColorAt(i * 3 + 1, leafShades[(i + 1) % leafShades.length]);

    dummy.position.set(tx - 0.55 * s, 4.1 * s, tz + 0.38 * s);
    dummy.scale.set(s * 0.72, s * 0.72, s * 0.72);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i * 3 + 2, dummy.matrix);
    leafInst.setColorAt(i * 3 + 2, leafShades[(i + 2) % leafShades.length]);

    colliders.push({
      minX: tx - 0.7,
      maxX: tx + 0.7,
      minZ: tz - 0.7,
      maxZ: tz + 0.7,
      maxY: 4.5,
    });
  });

  // Landscaped Park & Plaza Shrubs / Ornamental Bushes (West Park, HQ Plaza, Academy Perimeter)
  const shrubCoords: Array<[number, number, number]> = [
    [-18.5, -18.5, 0.4],
    [18.5, -18.5, 0.4],
    [-18.5, 18.5, 0.4],
    [18.5, 18.5, 0.4],
    [18, 102, 0.3],
    [66, 102, 0.3],
    [16, 126, 0.3],
    [68, 126, 0.3],
    [18, 150, 0.3],
    [66, 150, 0.3],
    [-64, 18, 0.25],
    [64, 18, 0.25],
    [-64, -18, 0.25],
    [64, -18, 0.25],
  ];
  const shrubInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.85, 1),
    leafMat,
    shrubCoords.length * 2
  );
  shrubCoords.forEach(([sx, sz, sy], idx) => {
    const sc = 0.8 + (idx % 3) * 0.18;
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.position.set(sx, sy + 0.42 * sc, sz);
    dummy.scale.set(sc * 1.15, sc * 0.72, sc * 1.05);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx * 2, dummy.matrix);
    shrubInst.setColorAt(idx * 2, leafShades[idx % leafShades.length]);

    dummy.position.set(sx + (idx % 2 === 0 ? 0.52 : -0.52), sy + 0.32 * sc, sz + 0.25);
    dummy.scale.set(sc * 0.78, sc * 0.56, sc * 0.78);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
    shrubInst.setColorAt(idx * 2 + 1, leafShades[(idx + 2) % leafShades.length]);
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  shrubInst.computeBoundingSphere();

  planterInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  branchInst.instanceMatrix.needsUpdate = true;
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  planterInst.computeBoundingSphere();
  trunkInst.computeBoundingSphere();
  branchInst.computeBoundingSphere();
  leafInst.computeBoundingSphere();
  cityGroup.add(planterInst, trunkInst, branchInst, leafInst, shrubInst);
  cameraOccluders.push(trunkInst, leafInst);

  // Outer perimeter city ring guard barriers (East wall opens at z in [-12, 12] for Optimum Intl Airport)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.5,
  });
  const wallTrim = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.7,
  });
  [
    { x: 0, z: -CITY_HALF_EXTENT, w: CITY_HALF_EXTENT * 2, d: 2 },
    { x: 0, z: CITY_HALF_EXTENT, w: CITY_HALF_EXTENT * 2, d: 2 },
    { x: -CITY_HALF_EXTENT, z: 0, w: 2, d: CITY_HALF_EXTENT * 2 },
    { x: CITY_HALF_EXTENT, z: -111, w: 2, d: 198 },
    { x: CITY_HALF_EXTENT, z: 111, w: 2, d: 198 },
  ].forEach((b) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(b.w, 1.8, b.d), wallMat);
    bar.position.set(b.x, 0.9, b.z);
    cityGroup.add(bar);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.25, b.d + 0.1), wallTrim);
    strip.position.set(b.x, 1.85, b.z);
    cityGroup.add(strip);
    colliders.push({
      minX: b.x - b.w * 0.5,
      maxX: b.x + b.w * 0.5,
      minZ: b.z - b.d * 0.5,
      maxZ: b.z + b.d * 0.5,
      maxY: 2.2,
    });
  });

  // East Airport Highway Gateway Archway Framing (x = 210, z in [-12, 12])
  [-12.5, 12.5].forEach((gz) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 2.2), wallMat);
    pylon.position.set(CITY_HALF_EXTENT, 4.1, gz);
    cityGroup.add(pylon);
    const pylonStrip = new THREE.Mesh(new THREE.BoxGeometry(2.35, 7.6, 0.28), wallTrim);
    pylonStrip.position.set(CITY_HALF_EXTENT, 4.1, gz + (gz > 0 ? -1.0 : 1.0));
    cityGroup.add(pylonStrip);
  });
  const gatewayCrossbar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 27.2), wallMat);
  gatewayCrossbar.position.set(CITY_HALF_EXTENT, 8.2, 0);
  cityGroup.add(gatewayCrossbar);
  const gatewayTrim = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 27.2), wallTrim);
  gatewayTrim.position.set(CITY_HALF_EXTENT, 7.45, 0);
  cityGroup.add(gatewayTrim);

  // Build 3D Optimum International Airport directly beyond East Highway Portal
  const airport = buildOptimumAirport(
    cityGroup,
    colliders,
    weatherShelters,
    cameraOccluders,
    textures
  );

  // 9. OUTDOOR ROAD & SIDEWALK RAINWATER PUDDLES (InstancedMesh, zero puddles indoors)
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    alphaMap: textures.puddleAlphaMap,
    transparent: true,
    opacity: 0,
    roughness: 0.05,
    metalness: 0.82,
    envMapIntensity: 1.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  puddleMat.customProgramCacheKey = () => 'outdoor-puddle-ripple';
  puddleMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = weatherUniforms.uTime;
    shader.uniforms.uRainLevel = weatherUniforms.uRainLevel;
    shader.vertexShader =
      'varying vec3 vPuddleWorldPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 pW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pW = instanceMatrix * pW;
        #endif
        pW = modelMatrix * pW;
        vPuddleWorldPos = pW.xyz;`
      );
    shader.fragmentShader =
      `uniform float uTime;
      uniform float uRainLevel;
      varying vec3 vPuddleWorldPos;
      float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rSeed = pHash(floor(vPuddleWorldPos.xz * 0.65));
        vec2 rLocal = fract(vPuddleWorldPos.xz * 0.65) - 0.5;
        float rPhase = fract(uTime * 1.4 + rSeed * 6.28);
        float rDist = length(rLocal);
        float rRing = smoothstep(0.045, 0.0, abs(rDist - rPhase * 0.44)) * (1.0 - rPhase);
        totalEmissiveRadiance += vec3(0.32, 0.58, 0.85) * rRing * uRainLevel * 0.52;`
      );
  };

  const puddleTransforms: Array<{ x: number; y: number; z: number; sx: number; sz: number; ry: number }> = [];
  const isBlockedForPuddle = (px: number, pz: number): boolean => {
    if (Math.hypot(px, pz) < 30.5) return true;
    // Never place puddles inside Optimum Academy, Optimum Nightclub, Optimum Theatre, or West Park fountain
    if (px >= 17.5 && px <= 66.5 && pz >= 106.5 && pz <= 149.5) return true;
    if (px >= -149.5 && px <= -102.5 && pz >= 19.5 && pz <= 64.5) return true;
    if (px >= 102.5 && px <= 149.5 && pz >= -71.5 && pz <= -10.5) return true;
    if (px >= -50 && px <= -34 && pz >= 118 && pz <= 134) return true;
    for (let i = 0; i < weatherShelters.length; i++) {
      const s = weatherShelters[i];
      if (px >= s.minX - 1.8 && px <= s.maxX + 1.8 && pz >= s.minZ - 1.8 && pz <= s.maxZ + 1.8) {
        return true;
      }
    }
    return false;
  };

  // Road puddles along main avenues & intersections
  const roadSpots: Array<[number, number, number]> = [
    [-4.5, 36, 5.4],
    [4.2, -38, 4.8],
    [-38, 4.4, 5.2],
    [40, -4.4, 4.9],
    [-84, -44, 5.5],
    [-84, 44, 5.1],
    [84, -44, 5.2],
    [84, 44, 5.0],
    [-44, 84, 5.4],
    [44, 84, 5.2],
    [-44, -84, 5.0],
    [44, -84, 5.2],
    [4, 96, 4.6],
    [-4, -96, 4.8],
    [-88, -124, 5.2],
    [88, -124, 5.0],
    [-88, 124, 5.3],
    [88, 124, 5.1],
    [4, 152, 4.8],
    [-124, 84, 5.2],
    [124, 84, 5.0],
    [-124, -84, 5.1],
    [124, -84, 4.9],
    [0, -46, 5.6],
    [0, 48, 5.2],
    [-168, -42, 5.2],
    [-168, 42, 5.0],
    [168, -42, 5.3],
    [168, 42, 5.1],
  ];
  roadSpots.forEach(([px, pz, size], idx) => {
    if (!isBlockedForPuddle(px, pz)) {
      puddleTransforms.push({
        x: px,
        y: 0.024,
        z: pz,
        sx: size,
        sz: size * (0.76 + (idx % 3) * 0.14),
        ry: idx * 0.85,
      });
    }
  });

  // Outdoor sidewalk puddles near plazas & corners (never indoors)
  const sidewalkSpots: Array<[number, number, number]> = [
    [-22, 62, 3.6],
    [22, 62, 3.5],
    [-62, 22, 3.4],
    [62, -22, 3.6],
    [-22, -62, 3.5],
    [22, -62, 3.4],
    [42, 99.5, 3.3], // Outside Academy entrance plaza in front of steps
    [-24, 102, 3.6],
    [-60, 148, 3.5],
    [-108, -108, 3.8],
    [108, -108, 3.6],
    [-108, 108, 3.7],
    [108, 108, 3.6],
    [-18, -106, 3.5],
    [18, -106, 3.6],
  ];
  sidewalkSpots.forEach(([px, pz, size], idx) => {
    if (!isBlockedForPuddle(px, pz)) {
      puddleTransforms.push({
        x: px,
        y: 0.205,
        z: pz,
        sx: size,
        sz: size * 0.82,
        ry: idx * 1.15,
      });
    }
  });

  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  const puddleMesh = new THREE.InstancedMesh(puddleGeo, puddleMat, Math.max(1, puddleTransforms.length));
  puddleMesh.receiveShadow = true;
  puddleMesh.visible = false;
  puddleTransforms.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(-Math.PI / 2, 0, p.ry);
    dummy.scale.set(p.sx, p.sz, 1);
    dummy.updateMatrix();
    puddleMesh.setMatrixAt(idx, dummy.matrix);
  });
  puddleMesh.instanceMatrix.needsUpdate = true;
  puddleMesh.computeBoundingSphere();
  cityGroup.add(puddleMesh);

  return {
    colliders,
    weatherShelters,
    weatherUniforms,
    puddleMesh,
    puddleMat,
    cameraOccluders,
    animatedBillboards,
    hqLogoSculpture,
    hqCoreRing,
    rlncLattice,
    memoryNexusOrb,
    securityBeams,
    finalBeamsGroup,
    windowMaterial,
    lampBulbMaterial,
    lampPoolMat,
    lampPoolInst,
    asphaltMaterial,
    trafficSignals,
    hvacFans,
    windowMeshes,
    academy,
    nightclub,
    adminHq,
    airport,
    campaign,
    theatre,
  };
}
