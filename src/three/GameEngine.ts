import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { soundEngine } from '../audio/soundEngine';
import { voiceEngine } from '../audio/voiceEngine';
import { ACADEMY_CHAPTERS, TeacherFocusTarget } from '../data/academyData';
import { CITY_EVENTS, CityEventDefinition } from '../data/cityEvents';
import {
  ACADEMY_LOCATION,
  AIRPORT_LOCATION,
  CAMPAIGN_LOCATION,
  CAMPAIGN_SPEECH_LINES,
  CITY_HALF_EXTENT,
  computeUnlockedMissions,
  DISTRICTS,
  getMissionUnlockRequirement,
  isMissionUnlocked,
  MISSIONS,
  NIGHTCLUB_LOCATION,
  OUTFITS,
  THEATRE_LOCATION,
  VEHICLES,
  WORLD_COLLECTIBLES,
} from '../data/gameData';
import { DANCE_MOVES, getLyricStateAtTime, OPTIMUM_SONG_BPM } from '../data/optimumSong';
import { clubSyncClient } from '../services/clubSyncClient';
import {
  AcademyChapterId,
  CutscenePayload,
  DanceMoveId,
  GraphicsQuality,
  HudState,
  InputState,
  MinimapEntity,
  MissionDefinition,
  MissionId,
  PerfDiagnostics,
  PlayerProgress,
  PuzzleKind,
  TheatreHudState,
  VoiceLanguage,
  WeatherMode,
} from '../types/game';
import { AcademySeatSpot } from './academyBuilder';
import { AcademyDemoController } from './academyDemoBuilder';
import {
  AdminCharacterRig,
  buildAdminCharacter,
  FlashPoseMode,
  updateFlashCharacterAnimation,
} from './adminCharacterBuilder';
import { BoxCollider, buildFuturisticCity, CityBuildResult } from './cityBuilder';
import { buildOptimumMascot, MascotRig, updateMascotAnimation } from './mascotBuilder';
import { buildCitizenNpc, buildStoryNpc, CitizenAppearance, CitizenNpcRig, StoryNpcRig } from './npcBuilder';
import { createTextureLibrary, TextureLibrary } from './textures';
import { buildTrafficVehicle, TrafficVehicleStyle } from './trafficBuilder';
import { buildVehicle, VehicleRig } from './vehicleBuilder';

interface ParkedVehicle {
  id: string;
  rig: VehicleRig;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  isPersonal?: boolean;
}

interface TrafficCar {
  mesh: THREE.Group;
  chassis: THREE.Mesh;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshBasicMaterial;
  taillightMat: THREE.MeshBasicMaterial;
  halfWidth: number;
  halfLength: number;
  wheelRadius: number;
  axis: 'x' | 'z';
  laneCoord: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  currentSpeed: number;
  stopTimer: number;
  isBraking: boolean;
}

type PedestrianMode =
  | 'sidewalk_loop'
  | 'crosswalk_patrol'
  | 'bench_sit'
  | 'holopad_stand'
  | 'park_jog'
  | 'plaza_chat';

interface PedestrianNpc {
  rig: CitizenNpcRig;
  mode: PedestrianMode;
  x: number;
  z: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  minBound: number;
  maxBound: number;
  speed: number;
  phase: number;
  waitingAtSignal: boolean;
  baseYaw: number;
  homeLaneCoord: number;
  lateralOffset: number;
  groundYOverride?: number;
  isCampaignVisitor?: boolean;
}

interface CollectibleMesh {
  id: string;
  kind: 'coin' | 'key';
  value: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  collected: boolean;
}

interface MissionStartBeacon {
  missionId: MissionId;
  group: THREE.Group;
  ring: THREE.Mesh;
  x: number;
  z: number;
}

export interface CustomDestination {
  x: number;
  z: number;
  label: string;
  color: string;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onCollectiblePicked: (id: string, kind: 'coin' | 'key', value: number) => void;
  onMissionCompleted: (mission: MissionDefinition) => void;
  onMissionFailed: (missionId: MissionId, reason: string) => void;
  onOpenPuzzle: (puzzle: PuzzleKind) => void;
  onPlayCutscene: (cutscene: CutscenePayload) => void;
  onOpenAcademy: () => void;
  onOpenAdminOffice: () => void;
  onCityEventCompleted?: (title: string, xp: number, coins: number) => void;
  onNightclubBonus?: (label: string, xp: number, coins: number, markVipClaimed?: boolean) => void;
  onGraphicsQualityAutoChanged?: (preset: GraphicsQuality) => void;
}

const RIVAL_LOOP: Array<{ x: number; z: number }> = [
  { x: 84, z: -42 },
  { x: 84, z: 0 },
  { x: 168, z: 0 },
  { x: 168, z: -168 },
  { x: 84, z: -168 },
  { x: 84, z: -84 },
];

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _safeCam = new THREE.Vector3();
const _sunDirVec = new THREE.Vector3(0.4, 0.7, 0.4).normalize();
const _dayBg = new THREE.Color(0x5b9bd5);
const _duskBg = new THREE.Color(0x1f2547);
const _nightBg = new THREE.Color(0x060b17);
const _rainBg = new THREE.Color(0x283548);
const _snowBg = new THREE.Color(0x4c5e78);
const _skyColor = new THREE.Color();

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private composerActive = false;
  private isSoftwareGl: boolean;
  private readonly isMobileUa: boolean;
  private textures: TextureLibrary;
  private city: CityBuildResult;
  private readonly colCellSize = 32;
  private colliderGrid = new Map<number, number[]>();
  private colliderSeen!: Uint32Array;
  private colliderQueryId = 1;

  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hasRenderedStartupFrame = false;

  // Sky Dome & Weather
  private skyDome!: THREE.Mesh;
  private skyUniforms!: {
    uSunDir: { value: THREE.Vector3 };
    uDayFactor: { value: number };
    uDuskFactor: { value: number };
    uOvercast: { value: number };
    uTime: { value: number };
  };
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private readonly maxRainCount = 1600;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowPhases!: Float32Array;
  private readonly maxSnowCount = 1100;
  private rainSplashMesh!: THREE.InstancedMesh;
  private rainSplashRings: Array<{
    active: boolean;
    x: number;
    y: number;
    z: number;
    age: number;
    maxAge: number;
    scale: number;
  }> = [];
  private readonly maxSplashCount = 48;
  private splashDummy = new THREE.Object3D();
  private weatherMode: WeatherMode = 'auto';
  private weatherCycleStage = 0;
  private weatherTimer = 0;
  private weatherRainTarget = 0;
  private weatherRainLevel = 0;
  private weatherSnowTarget = 0;
  private weatherSnowLevel = 0;
  private puddleLevel = 0;
  private snowAccumulation = 0;
  private indoorShelterFactor = 0;
  private wasPlayerIndoors = false;
  private graphicsQuality: GraphicsQuality = 'high';
  private autoOptimize = true;
  private autoOptAccum = 0;
  private autoOptFrames = 0;
  private autoOptCool = 0;
  private signalTimer = 0;

  // Player state
  private mascot: MascotRig;
  private playerPos = new THREE.Vector3(0, 0.4, 26);
  private playerVelX = 0;
  private playerVelZ = 0;
  private playerVelY = 0;
  private playerYaw = Math.PI;
  private playerGrounded = true;
  private wasPlayerGrounded = true;
  private landingCompression = 0;
  private playerStridePhase = 0;
  private playerTurnBank = 0;
  private jumpBufferTimer = 0;
  private coyoteTimer = 0;
  private health = 100;
  private readonly maxHealth = 100;
  private damageCooldown = 0;
  private beaconCooldown = 0;
  private clubVibeCooldown = 0;
  private clubVipWarnCooldown = 0;

  // 360-Degree Spherical Camera & Cutscene state
  private camYaw = Math.PI;
  private camPitch = 0.34;
  private camZoomOnFoot = 6.8;
  private camZoomDriving = 11.5;
  private campaignCamDist = 11.8;
  private camCurrentDist = 6.8;
  private camFreeLook = false;
  private camSensitivity = 1.0;
  private camManualCooldown = 0;
  private camCurrentPos = new THREE.Vector3(0, 5, 36);
  private camCurrentLook = new THREE.Vector3(0, 1.5, 26);
  private camRaycaster = new THREE.Raycaster();
  private camVehicleOccluders: THREE.Object3D[] = [];
  private camOccluderBounds: Array<{
    obj: THREE.Object3D;
    cx: number;
    cz: number;
    radius: number;
    isInstanced: boolean;
  }> = [];
  private nearCamOccluders: THREE.Object3D[] = [];
  private camHitsScratch: THREE.Intersection[] = [];
  private _obbRes = { x: 0, z: 0, hit: false };
  private _circleRes: [number, number] = [0, 0];
  private _footColRes = { x: 0, z: 0, hitTraffic: false };
  private _vehColRes = { x: 0, z: 0, collided: false, impactStrength: 0, normalX: 0, normalZ: 0 };
  private _doorPosRes = { x: 0, z: 0 };
  private _seatWorldVec = new THREE.Vector3();
  private _tmpColor = new THREE.Color();
  private cinematicMode = false;
  private cinematicAngle = 0;
  private activeCutscene: CutscenePayload | null = null;
  private cutsceneElapsed = 0;
  private modalPaused = false;
  private seatedChair: AcademySeatSpot | null = null;
  private academyTeacherFocus: TeacherFocusTarget = 'player';
  private classroomCamYawOffset = 0;
  private classroomCamPitchOffset = 0.08;
  private classroomCamZoom = 2.85;
  private academyLessonFocus: {
    active: boolean;
    focusMode: 'lecture' | 'lab' | 'quiz';
    chapterId: AcademyChapterId;
    segmentIdx: number;
  } | null = null;
  private academyRaycaster = new THREE.Raycaster();
  private adminOfficeFocus = false;

  // Vehicles, Door Transitions & Rival Chase Car
  private vehicles: ParkedVehicle[] = [];
  private activeVehicle: ParkedVehicle | null = null;
  private vehicleTransition: {
    mode: 'enter' | 'exit';
    vehicle: ParkedVehicle;
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startYaw: number;
    endYaw: number;
  } | null = null;
  private rivalRig: VehicleRig;
  private rivalActive = false;
  private rivalPos = new THREE.Vector3(84, 0, -56);
  private rivalYaw = 0;
  private rivalWaypointIdx = 1;
  private rivalFarTimer = 0;

  // World entities
  private npcs: StoryNpcRig[] = [];
  private airportDispatchNpc: { group: THREE.Group; rig: CitizenNpcRig; marker: THREE.Mesh } | null = null;
  private flashMissionRig: AdminCharacterRig;
  private flashSeq: {
    phase:
      | 'drive_to_airport'
      | 'arrival_scene'
      | 'park_and_exit'
      | 'flash_boarding'
      | 'reenter_car'
      | 'drive_to_hq'
      | 'hq_flash_exit_escort'
      | 'hq_to_desk';
    phaseElapsed: number;
    dialogueStage: number;
    car: ParkedVehicle | null;
    planePos: THREE.Vector3;
    planeRotY: number;
    planePitchX: number;
    planeRollZ: number;
    deplaneProgress: number;
    doorsOpenFrac: number;
    flashPos: THREE.Vector3;
    flashYaw: number;
    flashOutOfCar: boolean;
    boardingStage: number;
    touchdownFired: boolean;
    airportCarWarnCooldown: number;
  } | null = null;
  private campaignSeq: {
    phase:
      | 'enter_car'
      | 'pickup_hq'
      | 'flash_boards'
      | 'drive_campaign'
      | 'park_stop'
      | 'walk_to_stage'
      | 'stage_speech'
      | 'finale_cheer'
      | 'return_walk_car'
      | 'return_drive_hq'
      | 'return_hq_desk';
    phaseElapsed: number;
    dialogueStage: number;
    car: ParkedVehicle | null;
    flashPos: THREE.Vector3;
    flashYaw: number;
    boardingStage: number;
    walkWaypointIdx: number;
    speechIdx: number;
    speechTimer: number;
    speechLineSpoken: boolean;
    cheerStarted: boolean;
    flashInCar: boolean;
    speechCamInitialized: boolean;
    stopHoldTimer: number;
    warnCooldown: number;
  } | null = null;
  private theatreVideoEl: HTMLVideoElement | null = null;
  private theatreSeq: {
    phase:
      | 'enter_car'
      | 'pickup_hq'
      | 'flash_boards'
      | 'drive_theatre'
      | 'park_exit'
      | 'walk_to_seats'
      | 'watching_movie'
      | 'post_reaction';
    phaseElapsed: number;
    boardingStage: number;
    walkWaypointIdx: number;
    dialogueStage: number;
    car: ParkedVehicle | null;
    flashPos: THREE.Vector3;
    flashYaw: number;
    flashWalkIdx: number;
    flashSeated: boolean;
    playerSeated: boolean;
    videoStarted: boolean;
    videoPaused: boolean;
    videoEnded: boolean;
    stopHoldTimer: number;
    warnCooldown: number;
    theatreCamInit: boolean;
    theatreCamYaw: number;
    theatreCamPitch: number;
    theatreCamDist: number;
  } | null = null;
  private _flashSeatVec = new THREE.Vector3();
  private _flashLookVec = new THREE.Vector3();
  private _flashWorldPos = new THREE.Vector3();
  private _doorTargetTmp: { x: number; z: number; side: 'left' | 'right' } = { x: 0, z: 0, side: 'right' };
  private _flashMoveTmp: { x: number; z: number } = { x: 0, z: 0 };
  private _cinCamVec = new THREE.Vector3();
  private _cinLookVec = new THREE.Vector3();
  private playerHeadlightSpot!: THREE.SpotLight;
  private remotePositionsScratch: Array<{ x: number; z: number }> = [];
  private gpsRouteGroup!: THREE.Group;
  private gpsRouteNodes: THREE.Mesh[] = [];
  private gpsRouteNodeMat!: THREE.MeshStandardMaterial;
  private traffic: TrafficCar[] = [];
  private pedestrians: PedestrianNpc[] = [];
  private collectibles: CollectibleMesh[] = [];
  private startBeacons: MissionStartBeacon[] = [];
  private remoteClubRigs = new Map<
    string,
    {
      rig: MascotRig;
      x: number;
      y: number;
      z: number;
      yaw: number;
      outfitId: string;
      phase: number;
    }
  >();
  private clubSyncUnsub: (() => void) | null = null;
  private clubDjPanelOpen = false;
  private clubResyncAccum = 0;
  private activeDance: DanceMoveId = 'none';
  private lastSelectedDance: Exclude<DanceMoveId, 'none'> = 'edm';
  private danceMenuOpen = false;
  private currentBeatCount = 0;

  // Active mission & GPS state
  private pendingMission: MissionDefinition | null = null;
  private activeMission: MissionDefinition | null = null;
  private missionStepIndex = 0;
  private missionTimerSec: number | null = null;
  private checkpointGroup: THREE.Group;
  private checkpointRing: THREE.Mesh;
  private checkpointCore: THREE.Mesh;

  private customDestination: CustomDestination | null = null;
  private customDestGroup: THREE.Group;
  private gpsArrowGroup: THREE.Group;
  private gpsArrowMat: THREE.MeshStandardMaterial;

  // Random City Events
  private gameplayStarted = false;
  private cityEventCooldown = 9.0;
  private currentCityEvent: {
    def: CityEventDefinition;
    status: 'available' | 'active';
    stepIdx: number;
    timerSec: number;
    availableAge: number;
    startX: number;
    startZ: number;
    stepX: number;
    stepZ: number;
  } | null = null;
  private recentEventIds: string[] = [];
  private lastEventDistrict: string | null = null;
  private eventNpcRig: CitizenNpcRig | null = null;
  private eventNpcMarker: THREE.Mesh | null = null;
  private eventGroup!: THREE.Group;
  private eventRing!: THREE.Mesh;
  private eventCore!: THREE.Mesh;
  private eventBeam!: THREE.Mesh;

  // Day/Night cycle
  private dayTime = 0.28;
  private autoCycle = true;

  public input: InputState = {
    moveX: 0,
    moveY: 0,
    jump: false,
    sprint: false,
    interact: false,
    brake: false,
    boost: false,
    cameraYawDelta: 0,
    cameraPitchDelta: 0,
    cameraZoomDelta: 0,
    cameraRotateDir: 0,
    cameraPitchDir: 0,
  };
  private prevInteract = false;
  private prevJump = false;

  private callbacks: EngineCallbacks;
  private progress: PlayerProgress;
  private hudAccumulator = 0;
  private cachedMinimapEntities: MinimapEntity[] = [];
  private minimapCacheAccum = 999;
  private lastMinimapVehicleId: string | null = null;
  private lastMinimapRivalActive = false;
  private lastMinimapCollectedCount = -1;
  private lastMinimapEventKey = '';
  private toastMessage: string | null = null;
  private toastTimer = 0;

  // Live Performance Telemetry
  private perfLastFrameMs = 16.6;
  private perfMaxSpikeMs = 0;
  private perfPhysicsMs = 0;
  private perfAiTrafficMs = 0;
  private perfRenderMs = 0;
  private perfMiscMs = 0;
  private perfFpsFrames = 0;
  private perfFpsWindowStartMs = typeof performance !== 'undefined' ? performance.now() : 0;
  private perfFps = 60;

  constructor(
    container: HTMLElement,
    initialProgress: PlayerProgress,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.progress = initialProgress;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.isMobileUa =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileUa,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isMobileUa ? 1.35 : 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = this.isMobileUa ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    (this.renderer.domElement.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c162b);
    this.scene.fog = new THREE.FogExp2(0x0c162b, 0.0038);

    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 480);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x9bd4ff, 0x1e293b, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    this.sunLight.position.set(80, 120, 60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(
      this.isSoftwareGl ? 1024 : 2048,
      this.isSoftwareGl ? 1024 : 2048
    );
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 280;
    const d = 95;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.55);
    this.rimLight.position.set(-70, 55, -80);
    this.scene.add(this.rimLight);

    this.playerHeadlightSpot = new THREE.SpotLight(0xdbeafe, 0, 42, Math.PI * 0.24, 0.45, 1.4);
    this.playerHeadlightSpot.position.set(0, 1.0, 2.0);
    this.playerHeadlightSpot.target.position.set(0, 0.2, 18);
    this.scene.add(this.playerHeadlightSpot);
    this.scene.add(this.playerHeadlightSpot.target);

    this.textures = createTextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.city = buildFuturisticCity(this.scene, this.textures, this.isSoftwareGl);
    this.buildColliderGrid();
    this.createSkyDome();
    this.createWeatherSystems();

    if (!this.isSoftwareGl && !this.isMobileUa) {
      const msaaSamples = Math.min(4, this.renderer.capabilities.maxSamples || 0);
      this.composerTarget = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: msaaSamples,
      });
      this.composer = new EffectComposer(this.renderer, this.composerTarget);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      const renderPass = new RenderPass(this.scene, this.camera);
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.42, 0.92);
      const outputPass = new OutputPass();
      this.composer.addPass(renderPass);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(outputPass);
    }

    const outfit =
      OUTFITS.find((o) => o.id === initialProgress.equippedOutfit) ?? OUTFITS[0];
    this.mascot = buildOptimumMascot(this.textures, outfit);
    this.mascot.root.position.copy(this.playerPos);
    this.scene.add(this.mascot.root);

    this.flashMissionRig = buildAdminCharacter(this.textures);
    this.flashMissionRig.root.visible = false;
    this.scene.add(this.flashMissionRig.root);

    this.spawnWorldVehicles();
    this.spawnStoryNpcs();
    this.spawnTraffic();
    this.spawnPedestrians();
    this.spawnCollectibles();
    this.spawnMissionBeacons();
    this.syncCampaignCrowdVisibility();
    this.rebuildCameraVehicleOccluders();
    this.buildCameraOccluderBounds();

    // Rival Rogue Interceptor Car (for Mission 2 chase)
    this.rivalRig = buildVehicle(
      {
        id: 'coupe',
        name: 'Rogue Interceptor',
        category: 'Car',
        primaryColor: 0x7f1d1d,
        accentColor: 0xff2d55,
        maxSpeed: 40,
        accel: 25,
        turnSpeed: 2.5,
        unlockCostCoins: 0,
        description: '',
      },
      this.textures,
      this.isSoftwareGl
    );
    const siren = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.16, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xff2d55 })
    );
    siren.position.set(0, 1.48, -0.2);
    this.rivalRig.chassisGroup.add(siren);
    this.rivalRig.root.visible = false;
    this.scene.add(this.rivalRig.root);

    // Active Mission Checkpoint Beacon
    this.checkpointGroup = new THREE.Group();
    this.checkpointGroup.visible = false;
    this.checkpointRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.16, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    this.checkpointRing.rotation.x = Math.PI / 2;
    this.checkpointRing.position.y = 0.25;
    this.checkpointGroup.add(this.checkpointRing);

    const beamCol = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 24, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamCol.position.y = 12;
    this.checkpointGroup.add(beamCol);

    this.checkpointCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.5,
      })
    );
    this.checkpointCore.position.y = 2.0;
    this.checkpointGroup.add(this.checkpointCore);
    this.scene.add(this.checkpointGroup);

    // Custom Map GPS Destination Pillar
    this.customDestGroup = new THREE.Group();
    this.customDestGroup.visible = false;
    const destRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.14, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    destRing.rotation.x = Math.PI / 2;
    destRing.position.y = 0.24;
    this.customDestGroup.add(destRing);
    const destBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 30, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    destBeam.position.y = 15;
    this.customDestGroup.add(destBeam);
    this.scene.add(this.customDestGroup);

    // Floating 3D GPS Directional Chevron
    this.gpsArrowGroup = new THREE.Group();
    this.gpsArrowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 4), this.gpsArrowMat);
    cone.rotation.x = Math.PI / 2;
    this.gpsArrowGroup.add(cone);
    this.gpsArrowGroup.visible = false;
    this.scene.add(this.gpsArrowGroup);

    // 3D Road-Following GPS Route Markers (reused, zero per-frame allocations)
    this.gpsRouteGroup = new THREE.Group();
    this.gpsRouteNodeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
    });
    const routeGeo = new THREE.RingGeometry(0.45, 0.72, 4);
    for (let i = 0; i < 14; i++) {
      const node = new THREE.Mesh(routeGeo, this.gpsRouteNodeMat);
      node.rotation.x = -Math.PI / 2;
      node.rotation.z = Math.PI / 4;
      node.visible = false;
      this.gpsRouteGroup.add(node);
      this.gpsRouteNodes.push(node);
    }
    this.scene.add(this.gpsRouteGroup);

    // Random City Event 3D Beacon & Objective Prop
    this.eventGroup = new THREE.Group();
    this.eventGroup.visible = false;
    this.eventRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.14, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    this.eventRing.rotation.x = Math.PI / 2;
    this.eventRing.position.y = 0.25;
    this.eventGroup.add(this.eventRing);

    this.eventBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 26, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.eventBeam.position.y = 13;
    this.eventGroup.add(this.eventBeam);

    this.eventCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.72, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.45,
      })
    );
    this.eventCore.position.y = 2.05;
    this.eventGroup.add(this.eventCore);
    this.scene.add(this.eventGroup);

    this.setGraphicsQuality(this.graphicsQuality, false);
    this.applyDayNightVisuals();
    this.precompileAllSceneShaders();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('wheel', this.handleWheelZoom, { passive: false });
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    clubSyncClient.connect();
    this.clubSyncUnsub = clubSyncClient.onMusicSync((musicState, syncedPosSec) => {
      soundEngine.applyServerMusicSync(musicState.isPlaying, syncedPosSec, true);
    });

    this.startLoop();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.bloomPass?.setSize(w, h);
    }
  };

  private handleWheelZoom = (e: WheelEvent) => {
    if (this.modalPaused || this.activeCutscene || this.cinematicMode) return;
    e.preventDefault();
    this.applyZoomDelta(e.deltaY * 0.008);
  };

  private handleContextMenu = (e: Event) => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleContextRestored = () => {
    if (this.sunLight?.shadow) {
      this.sunLight.shadow.needsUpdate = true;
    }
  };

  private precompileAllSceneShaders() {
    const hiddenNodes: THREE.Object3D[] = [];
    this.scene.traverse((obj) => {
      if (!obj.visible) {
        hiddenNodes.push(obj);
        obj.visible = true;
      }
    });
    this.renderer.compile(this.scene, this.camera);
    for (let i = 0; i < hiddenNodes.length; i++) {
      hiddenNodes[i].visible = false;
    }
  }

  private disposeObjectTree(root: THREE.Object3D, disposeTextures = false) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !mesh.geometry.userData?.shared) {
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if (disposeTextures) {
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            std.normalMap?.dispose();
            std.roughnessMap?.dispose();
            std.emissiveMap?.dispose();
          }
          m.dispose();
        });
      } else if (mat) {
        if (disposeTextures) {
          const std = mat as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.emissiveMap?.dispose();
        }
        mat.dispose();
      }
    });
  }

  private createSkyDome() {
    this.skyUniforms = {
      uSunDir: { value: _sunDirVec.clone() },
      uDayFactor: { value: 0.9 },
      uDuskFactor: { value: 0.1 },
      uOvercast: { value: 0.0 },
      uTime: { value: 0.0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform float uDayFactor;
        uniform float uDuskFactor;
        uniform float uOvercast;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.1, 1.0);

          vec3 dayZenith = vec3(0.11, 0.36, 0.72);
          vec3 dayHorizon = vec3(0.55, 0.78, 0.96);
          vec3 duskHorizon = vec3(0.95, 0.45, 0.25);
          vec3 nightZenith = vec3(0.015, 0.03, 0.08);
          vec3 nightHorizon = vec3(0.05, 0.10, 0.20);

          vec3 zenith = mix(nightZenith, dayZenith, uDayFactor);
          vec3 horizon = mix(nightHorizon, dayHorizon, uDayFactor);
          horizon = mix(horizon, duskHorizon, uDuskFactor * 0.68);

          vec3 col = mix(horizon, zenith, pow(max(h, 0.0), 0.55));

          // Sun disc & warm atmospheric scatter
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.94, 0.78) * pow(sunAmt, 160.0) * (1.25 - uOvercast * 0.85) * uDayFactor;
          col += vec3(1.0, 0.72, 0.44) * pow(sunAmt, 10.0) * (0.28 + uDuskFactor * 0.25) * (1.0 - uOvercast * 0.7);

          // Lunar disc & cool night glow opposite sun
          vec3 moonDir = normalize(vec3(-uSunDir.x, max(0.32, abs(uSunDir.y) + 0.25), -uSunDir.z));
          float moonAmt = max(dot(dir, moonDir), 0.0);
          float nightStrength = (1.0 - uDayFactor) * (1.0 - uOvercast);
          col += vec3(0.82, 0.92, 1.0) * smoothstep(0.9985, 0.9994, moonAmt) * nightStrength * 0.95;
          col += vec3(0.32, 0.56, 0.85) * pow(moonAmt, 24.0) * nightStrength * 0.24;

          // Subtle futuristic horizon haze band
          float horizonBand = pow(1.0 - clamp(abs(h), 0.0, 1.0), 4.5);
          vec3 cyberHaze = mix(vec3(0.06, 0.18, 0.34), vec3(0.55, 0.78, 0.98), uDayFactor);
          col = mix(col, cyberHaze, horizonBand * mix(0.28, 0.16, uDayFactor));

          // Procedural drifting clouds
          if (h > 0.02) {
            vec2 uv = dir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.012, uTime * 0.006);
            float c = noise(uv * 2.2) * 0.6 + noise(uv * 4.8) * 0.4;
            float cloudMask = smoothstep(0.52 - uOvercast * 0.24, 0.86, c) * smoothstep(0.02, 0.22, h);
            vec3 cloudCol = mix(vec3(0.14, 0.20, 0.32), vec3(0.94, 0.97, 1.0), uDayFactor);
            cloudCol = mix(cloudCol, duskHorizon * 1.05, uDuskFactor * 0.45);
            cloudCol = mix(cloudCol, vec3(0.28, 0.34, 0.44), uOvercast * 0.75);
            col = mix(col, cloudCol, cloudMask * mix(0.45, 0.82, uOvercast));
          }

          // Twinkling stars at night
          if (nightStrength > 0.1 && h > 0.12) {
            vec2 starCell = floor(dir.xz / (dir.y + 0.3) * 90.0);
            float s = hash(starCell);
            if (s > 0.992) {
              float twinkle = 0.6 + 0.4 * sin(uTime * 3.0 + s * 60.0);
              col += vec3(0.85, 0.92, 1.0) * nightStrength * twinkle;
            }
          }

          // Overcast storm slate blend
          col = mix(col, vec3(0.15, 0.20, 0.28), uOvercast * 0.55);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 20), skyMat);
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);
  }

  private createWeatherSystems() {
    // 1. World-space Rain System (never penetrates roofs, closed doors/windows, or indoor ceilings)
    this.rainPositions = new Float32Array(this.maxRainCount * 3);
    for (let i = 0; i < this.maxRainCount; i++) {
      this.respawnWeatherParticle(this.rainPositions, i * 3, false, true);
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.2,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // 2. World-space Snow System (soft radial flake sprite, outdoor-only)
    this.snowPositions = new Float32Array(this.maxSnowCount * 3);
    this.snowPhases = new Float32Array(this.maxSnowCount);
    for (let i = 0; i < this.maxSnowCount; i++) {
      this.snowPhases[i] = Math.random() * Math.PI * 2;
      this.respawnWeatherParticle(this.snowPositions, i * 3, true, true);
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xf1f5f9,
      map: this.textures.snowFlakeMap,
      size: 0.44,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      alphaTest: 0.02,
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);

    // 3. Outdoor Raindrop Splash Rings (InstancedMesh, zero allocations in update loop)
    const splashGeo = new THREE.RingGeometry(0.12, 0.22, 12);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.rainSplashMesh = new THREE.InstancedMesh(splashGeo, splashMat, this.maxSplashCount);
    this.rainSplashMesh.frustumCulled = false;
    this.rainSplashMesh.visible = false;
    this.rainSplashRings = [];
    for (let i = 0; i < this.maxSplashCount; i++) {
      this.rainSplashRings.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        age: 0,
        maxAge: 0.32,
        scale: 1,
      });
      this.splashDummy.position.set(0, -10, 0);
      this.splashDummy.scale.set(0, 0, 0);
      this.splashDummy.updateMatrix();
      this.rainSplashMesh.setMatrixAt(i, this.splashDummy.matrix);
    }
    this.rainSplashMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainSplashMesh);
  }

  private getWeatherGroundY(x: number, z: number): number {
    if (Math.hypot(x, z) <= 28.5) return 0.4;
    if (Math.abs(x - 42) <= 26 && Math.abs(z - 126) <= 26) return 0.27;
    if (Math.abs(x + 42) <= 26 && Math.abs(z - 126) <= 26) {
      if (x >= -51.1 && x <= -32.9 && z >= 138.2 && z <= 146.8) return 1.35;
      return 0.27;
    }
    const blocks = [-126, -42, 42, 126];
    for (let i = 0; i < 4; i++) {
      if (Math.abs(x - blocks[i]) <= 31) {
        for (let j = 0; j < 4; j++) {
          if (Math.abs(z - blocks[j]) <= 31) return 0.19;
        }
      }
    }
    return 0.02;
  }

  private isInsideEnclosedRoofFootprint(x: number, z: number): boolean {
    const shelters = this.city.weatherShelters;
    for (let i = 0; i < shelters.length; i++) {
      const s = shelters[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        return true;
      }
    }
    return false;
  }

  private resolveWeatherStep(
    wx: number,
    wy: number,
    wz: number,
    isSnow: boolean
  ): { hit: boolean; hitType: 'none' | 'ground' | 'roof' | 'wall'; surfaceY: number } {
    const shelters = this.city.weatherShelters;
    for (let i = 0; i < shelters.length; i++) {
      const s = shelters[i];
      if (wx >= s.minX && wx <= s.maxX && wz >= s.minZ && wz <= s.maxZ) {
        // Check enterable building main sliding door thresholds (Academy or Nightclub):
        // Closed doors block 100%; open doors allow sparse wind-blown mist strictly within <= 1.5m inside entrance.
        if (s.isEnterable && s.roofY >= 8.0) {
          const ab = this.city.academy.bounds;
          const nb = this.city.nightclub.bounds;
          const hb = this.city.adminHq.bounds;
          const tb = this.city.theatre.bounds;
          const dz =
            wx >= ab.minX - 0.5 && wx <= ab.maxX + 0.5 && wz >= ab.minZ - 0.5 && wz <= ab.maxZ + 0.5
              ? this.city.academy.doorZone
              : wx >= nb.minX - 0.5 && wx <= nb.maxX + 0.5 && wz >= nb.minZ - 0.5 && wz <= nb.maxZ + 0.5
              ? this.city.nightclub.doorZone
              : wx >= hb.minX - 0.5 && wx <= hb.maxX + 0.5 && wz >= hb.minZ - 0.5 && wz <= hb.maxZ + 0.5
              ? this.city.adminHq.doorZone
              : wx >= tb.minX - 0.5 && wx <= tb.maxX + 0.5 && wz >= tb.minZ - 0.5 && wz <= tb.maxZ + 0.5
              ? this.city.theatre.doorZone
              : null;
          if (dz) {
            const doorOpen = dz.getOpenAmount();
            const lipDepth = isSnow ? 1.05 : 1.55;
            if (
              doorOpen > 0.15 &&
              Math.abs(wx - dz.cx) <= dz.halfWidth * doorOpen &&
              Math.abs(wz - dz.cz) <= lipDepth * doorOpen &&
              wy < dz.ceilingY
            ) {
              const floorY = s.floorY ?? 0.3;
              if (wy <= floorY) {
                return { hit: true, hitType: 'ground', surfaceY: floorY };
              }
              return { hit: false, hitType: 'none', surfaceY: floorY };
            }
          }
        }

        // Particle blew horizontally through an exterior wall, closed window, closed door, or under a canopy
        if (wy < s.roofY - 0.14) {
          return { hit: true, hitType: 'wall', surfaceY: s.roofY + 0.04 };
        }
        // Particle landed on top of the building roof, skylight, or entrance canopy
        if (wy <= s.roofY + 0.06) {
          return { hit: true, hitType: 'roof', surfaceY: s.roofY + 0.04 };
        }
        return { hit: false, hitType: 'none', surfaceY: s.roofY + 0.04 };
      }
    }

    const groundY = this.getWeatherGroundY(wx, wz);
    if (wy <= groundY) {
      return { hit: true, hitType: 'ground', surfaceY: groundY };
    }
    return { hit: false, hitType: 'none', surfaceY: groundY };
  }

  private respawnWeatherParticle(
    arr: Float32Array,
    idx: number,
    isSnow: boolean,
    initial: boolean
  ) {
    const radius = isSnow ? 62 : 68;
    const minSkyY = isSnow ? 24 : 26;
    const skySpan = isSnow ? 8 : 6;
    const indoors = this.isPlayerIndoors();

    let wx = this.playerPos.x + (Math.random() - 0.5) * radius;
    let wz = this.playerPos.z + (Math.random() - 0.5) * radius;
    // Try up to 4 times to bias spawns outside enclosed roofs so outdoor weather density stays crisp
    for (let attempt = 0; attempt < 4; attempt++) {
      if (!this.isInsideEnclosedRoofFootprint(wx, wz)) break;
      if (!indoors && attempt >= 2) break; // Rooftop rain/snow outside still lands cleanly on roofs
      wx = this.playerPos.x + (Math.random() - 0.5) * radius;
      wz = this.playerPos.z + (Math.random() - 0.5) * radius;
    }

    let wy = initial ? 1.5 + Math.random() * 27 : minSkyY + Math.random() * skySpan;
    if (initial) {
      const check = this.resolveWeatherStep(wx, wy, wz, isSnow);
      if (check.hit) {
        wy = Math.max(wy, check.surfaceY + 2 + Math.random() * 14);
      }
    }

    arr[idx] = wx;
    arr[idx + 1] = wy;
    arr[idx + 2] = wz;
  }

  private spawnRainSplash(x: number, y: number, z: number) {
    if (this.graphicsQuality === 'low') return;
    if (Math.hypot(x - this.playerPos.x, z - this.playerPos.z) > 28) return;
    for (let i = 0; i < this.maxSplashCount; i++) {
      const r = this.rainSplashRings[i];
      if (!r.active) {
        r.active = true;
        r.x = x;
        r.y = y + 0.03;
        r.z = z;
        r.age = 0;
        r.maxAge = 0.24 + Math.random() * 0.14;
        r.scale = 0.8 + Math.random() * 0.65;
        return;
      }
    }
  }

  private buildCameraOccluderBounds() {
    this.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    this.camOccluderBounds = [];
    for (let i = 0; i < this.city.cameraOccluders.length; i++) {
      const obj = this.city.cameraOccluders[i];
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        this.camOccluderBounds.push({ obj, cx: 0, cz: 0, radius: 9999, isInstanced: true });
      } else {
        box.setFromObject(obj);
        box.getCenter(center);
        box.getSize(size);
        this.camOccluderBounds.push({
          obj,
          cx: center.x,
          cz: center.z,
          radius: Math.hypot(size.x, size.z) * 0.5 + 2.5,
          isInstanced: false,
        });
      }
    }
  }

  private rebuildCameraVehicleOccluders() {
    this.camVehicleOccluders = [];
    for (const v of this.vehicles) {
      if (v !== this.activeVehicle) {
        this.camVehicleOccluders.push(v.rig.chassisGroup);
      }
    }
    if (this.rivalActive) {
      this.camVehicleOccluders.push(this.rivalRig.chassisGroup);
    }
    for (const t of this.traffic) {
      this.camVehicleOccluders.push(t.mesh);
    }
  }

  private spawnWorldVehicles() {
    const equippedSpec =
      VEHICLES.find((v) => v.id === this.progress.equippedVehicle) ?? VEHICLES[0];
    const convertibleSpec =
      VEHICLES.find((v) => v.id === 'convertible') ?? VEHICLES[0];
    const bikeSpec = VEHICLES.find((v) => v.id === 'bike')!;
    const superbikeSpec = VEHICLES.find((v) => v.id === 'superbike')!;
    const streetfighterSpec = VEHICLES.find((v) => v.id === 'streetfighter')!;
    const coupeSpec = VEHICLES.find((v) => v.id === 'coupe')!;
    const suvSpec = VEHICLES.find((v) => v.id === 'suv')!;
    const hyperSpec = VEHICLES.find((v) => v.id === 'hyper')!;

    const placements: Array<{
      id: string;
      spec: typeof equippedSpec;
      x: number;
      z: number;
      yaw: number;
      isPersonal?: boolean;
    }> = [
      { id: 'personal', spec: equippedSpec, x: 10, z: 30, yaw: -Math.PI / 2, isPersonal: true },
      { id: 'flash_convertible', spec: convertibleSpec, x: 18, z: 28, yaw: -Math.PI / 2 },
      { id: 'hq_bike', spec: bikeSpec, x: -10, z: 30, yaw: Math.PI / 2 },
      { id: 'rlnc_superbike', spec: superbikeSpec, x: -92, z: -76, yaw: 0 },
      { id: 'derom_streetfighter', spec: streetfighterSpec, x: 92, z: 76, yaw: Math.PI },
      { id: 'mp_car', spec: coupeSpec, x: 80, z: -76, yaw: 0 },
      { id: 'mp_bike', spec: bikeSpec, x: 88, z: -76, yaw: 0 },
      { id: 'rlnc_coupe', spec: coupeSpec, x: -78, z: -78, yaw: Math.PI },
      { id: 'deram_suv', spec: suvSpec, x: -78, z: 78, yaw: 0 },
      { id: 'ml_hyper', spec: hyperSpec, x: 12, z: -84, yaw: -Math.PI / 2 },
      { id: 'airport_coupe', spec: coupeSpec, x: 218.5, z: -15.5, yaw: Math.PI / 2 },
    ];

    placements.forEach((p) => {
      const rig = buildVehicle(p.spec, this.textures, this.isSoftwareGl);
      const custom = this.progress.vehicleCustomizations?.[p.spec.id];
      if (custom) {
        rig.applyCustomization(custom);
      }
      const gy = this.getGroundHeightAt(p.x, p.z);
      rig.root.position.set(p.x, gy, p.z);
      rig.root.rotation.y = p.yaw;
      this.scene.add(rig.root);
      this.vehicles.push({
        id: p.id,
        rig,
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        speed: 0,
        steerAngle: 0,
        isPersonal: p.isPersonal,
      });
    });
  }

  private spawnStoryNpcs() {
    MISSIONS.forEach((m) => {
      if (m.id === 'm1_rlnc') {
        // Preserve Dr. Vance in RLNC District
        const vance = buildStoryNpc(
          'm1_rlnc',
          'Dr. Vance',
          'RLNC Lead Engineer',
          -86,
          -86,
          0.78,
          '#22d3ee',
          this.textures
        );
        this.scene.add(vance.group);
        this.npcs.push(vance);

        // Airport Operations Officer at East Perimeter Terminal Approach
        const officer = buildCitizenNpc(
          {
            archetype: 'engineer',
            jacketColor: 0x0f2744,
            pantsColor: 0x0f172a,
            skinColor: 0xd6b092,
            hairColor: 0x1e293b,
            accentColor: 0x38bdf8,
            hasCap: true,
            hasVisor: false,
            hasHolopad: true,
          },
          this.textures
        );
        officer.group.position.set(204, 0, 4);
        officer.group.rotation.y = -Math.PI / 2;

        const marker = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32, 0),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x38bdf8,
            emissiveIntensity: 1.5,
          })
        );
        marker.position.y = 2.55;
        officer.group.add(marker);
        this.scene.add(officer.group);
        this.airportDispatchNpc = { group: officer.group, rig: officer, marker };
        return;
      }
      if (m.id === 'm2_mump2p' || m.id === 'm3_theatre') {
        // Flash is the sole designated Admin character inside Admin HQ (never spawn a duplicate StoryNpc at the desk)
        return;
      }

      const npc = buildStoryNpc(
        m.id,
        m.npcName,
        m.npcRole,
        m.npcPos.x,
        m.npcPos.z,
        m.npcPos.yaw,
        m.accentColor,
        this.textures
      );
      this.scene.add(npc.group);
      this.npcs.push(npc);
    });
  }

  private spawnTraffic() {
    const colors = [0x334155, 0x1e3a5f, 0x3b2f4a, 0x1f3a34, 0x475569, 0x991b1b, 0xe2e8f0];
    const taxiMat = new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      roughness: 0.25,
      metalness: 0.45,
      clearcoat: 0.9,
    });
    const vanMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.34,
      metalness: 0.35,
      clearcoat: 0.7,
    });
    const roads = [-168, -84, 84, 168];
    const bodyMats = colors.map(
      (c) =>
        new THREE.MeshPhysicalMaterial({
          color: c,
          roughness: 0.24,
          metalness: 0.76,
          clearcoat: 0.9,
        })
    );
    const styles: TrafficVehicleStyle[] = ['sedan', 'taxi', 'van', 'coupe', 'sedan'];

    // Build 16 unique lane slots + 4 extra cars on inner busy avenues spaced 170m apart
    const slots: Array<{ axis: 'x' | 'z'; road: number; dir: 1 | -1; pos: number }> = [];
    let slotIdx = 0;
    for (const axis of ['x', 'z'] as const) {
      for (const road of roads) {
        for (const dir of [1, -1] as const) {
          const basePos = -165 + ((slotIdx * 47) % 330);
          slots.push({ axis, road, dir, pos: basePos });
          if (Math.abs(road) === 84 && slotIdx % 2 === 0) {
            const secondPos = basePos > 0 ? basePos - 175 : basePos + 175;
            slots.push({ axis, road, dir, pos: secondPos });
          }
          slotIdx++;
        }
      }
    }

    slots.forEach((slot, i) => {
      const style = styles[i % styles.length];
      const bodyMat =
        style === 'taxi'
          ? taxiMat
          : style === 'van'
          ? vanMat
          : bodyMats[i % bodyMats.length];

      const rig = buildTrafficVehicle(style, bodyMat);
      this.scene.add(rig.group);

      const laneOffset = slot.dir === 1 ? 4.3 : -4.3;
      const laneCoord = slot.road + laneOffset;
      const speed =
        style === 'van'
          ? 8.5 + (i % 3) * 1.1
          : style === 'coupe'
          ? 12.2 + (i % 3) * 1.8
          : 9.8 + (i % 4) * 1.4;

      this.traffic.push({
        mesh: rig.group,
        chassis: rig.chassis,
        wheels: rig.wheels,
        headlightMat: rig.headlightMat,
        taillightMat: rig.taillightMat,
        halfWidth: rig.halfWidth,
        halfLength: rig.halfLength,
        wheelRadius: rig.wheelRadius,
        axis: slot.axis,
        laneCoord,
        pos: slot.pos,
        dir: slot.dir,
        speed,
        currentSpeed: speed,
        stopTimer: 0,
        isBraking: false,
      });
    });
  }

  private spawnPedestrians() {
    const jacketCols = [0x1e293b, 0x0f4c5c, 0x3f2e56, 0x1e3a5f, 0x475569, 0x7c2d12, 0x312e81];
    const pantsCols = [0x0f172a, 0x1e293b, 0x27272a, 0x1f2937];
    const skinCols = [0xe2e8f0, 0xd6b092, 0xb88662, 0x8d5c3c, 0xf1d2b6];
    const hairCols = [0x0f172a, 0x451a03, 0x334155, 0x78350f, 0x1e293b];
    const accentCols = [0x22d3ee, 0xf59e0b, 0x10b981, 0xa855f7, 0x84cc16, 0x38bdf8];

    interface PedSeed {
      x: number;
      z: number;
      axis: 'x' | 'z';
      min: number;
      max: number;
      mode: PedestrianMode;
      archetype: CitizenAppearance['archetype'];
      baseYaw?: number;
      groundY?: number;
      speed?: number;
      isCampaignVisitor?: boolean;
    }

    const seeds: PedSeed[] = [
      // 1. Crosswalk-capable walkers crossing zebra crosswalks at signalized intersections
      { x: -102, z: -72.8, axis: 'x', min: -116, max: -58, mode: 'crosswalk_patrol', archetype: 'commuter' },
      { x: -64, z: -95.2, axis: 'x', min: -112, max: -56, mode: 'crosswalk_patrol', archetype: 'engineer' },
      { x: 64, z: -72.8, axis: 'x', min: 56, max: 112, mode: 'crosswalk_patrol', archetype: 'courier' },
      { x: 102, z: 72.8, axis: 'x', min: 58, max: 116, mode: 'crosswalk_patrol', archetype: 'commuter' },
      { x: -102, z: 72.8, axis: 'x', min: -116, max: -58, mode: 'crosswalk_patrol', archetype: 'student' },
      { x: -72.8, z: -64, axis: 'z', min: -112, max: -56, mode: 'crosswalk_patrol', archetype: 'commuter' },
      { x: 72.8, z: -102, axis: 'z', min: -116, max: -58, mode: 'crosswalk_patrol', archetype: 'engineer' },
      { x: -72.8, z: 64, axis: 'z', min: 56, max: 112, mode: 'crosswalk_patrol', archetype: 'student' },
      { x: 72.8, z: 102, axis: 'z', min: 58, max: 116, mode: 'crosswalk_patrol', archetype: 'courier' },
      { x: -18, z: -95.2, axis: 'x', min: -28, max: 28, mode: 'crosswalk_patrol', archetype: 'commuter' },

      // 2. Sidewalk patrol walkers along HQ Plaza, Academy Avenue & tech districts
      { x: -24, z: 24, axis: 'x', min: -28, max: 28, mode: 'sidewalk_loop', archetype: 'commuter' },
      { x: 24, z: -24, axis: 'x', min: -28, max: 28, mode: 'sidewalk_loop', archetype: 'engineer' },
      { x: 42, z: 98, axis: 'x', min: 18, max: 66, mode: 'sidewalk_loop', archetype: 'student' },
      { x: 32, z: 100, axis: 'x', min: 18, max: 66, mode: 'sidewalk_loop', archetype: 'student' },
      { x: -42, z: 72.8, axis: 'x', min: -64, max: -20, mode: 'sidewalk_loop', archetype: 'commuter' },
      { x: 22, z: 54, axis: 'x', min: 14, max: 70, mode: 'sidewalk_loop', archetype: 'courier' },
      { x: 13, z: -115, axis: 'z', min: -156, max: -98, mode: 'sidewalk_loop', archetype: 'engineer' },
      { x: -13, z: -115, axis: 'z', min: -156, max: -98, mode: 'sidewalk_loop', archetype: 'commuter' },

      // 3. Park & Plaza Joggers (clear of Campaign crowd & stage)
      { x: -66.2, z: 126, axis: 'z', min: 104, max: 148, mode: 'park_jog', archetype: 'jogger', speed: 4.1 },
      { x: -17.8, z: 126, axis: 'z', min: 104, max: 148, mode: 'park_jog', archetype: 'jogger', speed: 3.9 },
      { x: 26, z: 0, axis: 'z', min: -22, max: 22, mode: 'park_jog', archetype: 'jogger', speed: 3.8 },

      // 4. Campaign Plaza Far-Edge Visitors
      { x: -57.5, z: 97.5, axis: 'x', min: -57.5, max: -57.5, mode: 'plaza_chat', archetype: 'lounger', baseYaw: 0, isCampaignVisitor: true },
      { x: -55.8, z: 97.5, axis: 'x', min: -55.8, max: -55.8, mode: 'plaza_chat', archetype: 'student', baseYaw: 0, isCampaignVisitor: true },
      { x: -28.2, z: 97.5, axis: 'x', min: -28.2, max: -28.2, mode: 'plaza_chat', archetype: 'commuter', baseYaw: 0, isCampaignVisitor: true },
      { x: -26.5, z: 97.5, axis: 'x', min: -26.5, max: -26.5, mode: 'plaza_chat', archetype: 'lounger', baseYaw: 0, isCampaignVisitor: true },

      // 5. Holopad Technicians & Plaza Conversationalists
      { x: -64, z: -64, axis: 'x', min: -64, max: -64, mode: 'holopad_stand', archetype: 'engineer', baseYaw: -Math.PI * 0.25 },
      { x: 64, z: -64, axis: 'x', min: 64, max: 64, mode: 'holopad_stand', archetype: 'engineer', baseYaw: Math.PI * 0.25 },
      { x: -64, z: 64, axis: 'x', min: -64, max: -64, mode: 'holopad_stand', archetype: 'engineer', baseYaw: -Math.PI * 0.75 },
      { x: 35, z: 100.5, axis: 'x', min: 35, max: 35, mode: 'plaza_chat', archetype: 'student', baseYaw: Math.PI * 0.5 },
      { x: 36.8, z: 100.5, axis: 'x', min: 36.8, max: 36.8, mode: 'plaza_chat', archetype: 'student', baseYaw: -Math.PI * 0.5 },
    ];

    seeds.forEach((s, idx) => {
      const app: CitizenAppearance = {
        archetype: s.archetype,
        jacketColor: jacketCols[idx % jacketCols.length],
        pantsColor: pantsCols[idx % pantsCols.length],
        skinColor: skinCols[idx % skinCols.length],
        hairColor: hairCols[idx % hairCols.length],
        accentColor: accentCols[idx % accentCols.length],
        hasBackpack: s.archetype === 'student' || s.archetype === 'courier' || (s.archetype === 'commuter' && idx % 2 === 0),
        hasCap: s.archetype === 'jogger' || s.archetype === 'courier',
        hasVisor: s.archetype === 'engineer',
        hasHolopad: s.mode === 'holopad_stand',
        scale: 0.96 + (idx % 3) * 0.035,
      };
      const rig = buildCitizenNpc(app, this.textures);

      let sx = s.x;
      let sz = s.z;
      if (s.mode !== 'bench_sit') {
        const safePos = this.resolveEntityCollisionsOutsideVehicles(sx, sz, 0.45, null);
        sx = safePos[0];
        sz = safePos[1];
        for (let pi = 0; pi < this.pedestrians.length; pi++) {
          const other = this.pedestrians[pi];
          const odx = sx - other.x;
          const odz = sz - other.z;
          const od = Math.hypot(odx, odz);
          if (od < 0.9 && od > 0.001) {
            const push = 0.9 - od;
            sx += (odx / od) * push;
            sz += (odz / od) * push;
          } else if (od <= 0.001) {
            sx += 0.9;
          }
        }
      } else {
        // Bent legs pose for bench sitters (hip-pivoted legs)
        rig.leftLeg.rotation.x = -Math.PI * 0.46;
        rig.rightLeg.rotation.x = -Math.PI * 0.46;
      }

      const py = (s.groundY ?? this.getGroundHeightAt(sx, sz)) - (s.mode === 'bench_sit' ? 0.16 : 0);
      rig.group.position.set(sx, py, sz);
      const baseYaw = s.baseYaw ?? (idx % 2 === 0 ? Math.PI / 2 : -Math.PI / 2);
      rig.group.rotation.y = baseYaw;
      this.scene.add(rig.group);

      this.pedestrians.push({
        rig,
        mode: s.mode,
        x: sx,
        z: sz,
        axis: s.axis,
        dir: idx % 2 === 0 ? 1 : -1,
        minBound: s.min,
        maxBound: s.max,
        speed: s.speed ?? (s.mode === 'park_jog' ? 3.9 : 1.9 + (idx % 3) * 0.32),
        phase: idx * 0.93,
        waitingAtSignal: false,
        baseYaw,
        homeLaneCoord: s.axis === 'x' ? sz : sx,
        lateralOffset: 0,
        groundYOverride: s.groundY,
        isCampaignVisitor: s.isCampaignVisitor,
      });
    });
  }

  private spawnCollectibles() {
    WORLD_COLLECTIBLES.forEach((c) => {
      const already = this.progress.collectedItemIds.includes(c.id);
      const group = new THREE.Group();
      group.position.set(c.x, c.y, c.z);
      group.visible = !already;

      if (c.kind === 'coin') {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16),
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xeab308,
            emissiveIntensity: 0.85,
            metalness: 0.8,
            roughness: 0.2,
          })
        );
        coin.rotation.x = Math.PI / 2;
        group.add(coin);
      } else {
        const keyGem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.65, 0),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 1.25,
            metalness: 0.6,
            roughness: 0.15,
          })
        );
        group.add(keyGem);
      }

      this.scene.add(group);
      this.collectibles.push({
        id: c.id,
        kind: c.kind,
        value: c.value,
        mesh: group,
        x: c.x,
        z: c.z,
        collected: already,
      });
    });
  }

  private spawnMissionBeacons() {
    MISSIONS.forEach((m) => {
      const group = new THREE.Group();
      const gy = this.getGroundHeightAt(m.startPos.x, m.startPos.z);
      group.position.set(m.startPos.x, gy, m.startPos.z);

      const col = new THREE.Color(m.accentColor);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.15, 8, 28),
        new THREE.MeshBasicMaterial({ color: col })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      group.add(ring);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 18, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      pillar.position.y = 9;
      group.add(pillar);

      const icon = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 1.0, 1.0),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.25,
        })
      );
      icon.position.y = 1.9;
      group.add(icon);

      this.scene.add(group);
      this.startBeacons.push({
        missionId: m.id,
        group,
        ring,
        x: m.startPos.x,
        z: m.startPos.z,
      });
    });
    this.refreshBeaconVisibility();
  }

  private refreshBeaconVisibility() {
    this.startBeacons.forEach((b) => {
      b.group.visible =
        !this.activeMission &&
        !this.pendingMission &&
        isMissionUnlocked(b.missionId, this.progress) &&
        !this.progress.completedMissions.includes(b.missionId);
    });
  }

  public updateProgress(progress: PlayerProgress) {
    this.progress = progress;
    const outfit =
      OUTFITS.find((o) => o.id === progress.equippedOutfit) ?? OUTFITS[0];
    this.mascot.applyOutfit(outfit);

    const personalIdx = this.vehicles.findIndex((v) => v.isPersonal);
    if (personalIdx >= 0) {
      const old = this.vehicles[personalIdx];
      if (old.rig.kind !== progress.equippedVehicle && this.activeVehicle !== old) {
        const spec =
          VEHICLES.find((v) => v.id === progress.equippedVehicle) ?? VEHICLES[0];
        const newRig = buildVehicle(spec, this.textures, this.isSoftwareGl);
        newRig.applyCustomization(progress.vehicleCustomizations?.[spec.id]);
        const gy = this.getGroundHeightAt(old.x, old.z);
        newRig.root.position.set(old.x, gy, old.z);
        newRig.root.rotation.y = old.yaw;
        this.scene.remove(old.rig.root);
        this.disposeObjectTree(old.rig.root, false);
        this.scene.add(newRig.root);
        this.vehicles[personalIdx] = {
          ...old,
          rig: newRig,
        };
        this.rebuildCameraVehicleOccluders();
      }
    }

    // Apply live paint & rim customizations across all vehicles of matching kind
    for (let i = 0; i < this.vehicles.length; i++) {
      const veh = this.vehicles[i];
      veh.rig.applyCustomization(progress.vehicleCustomizations?.[veh.rig.kind]);
    }
    this.city.nightclub.setVipUnlocked(progress.level >= 2);

    this.refreshBeaconVisibility();
    this.syncCampaignCrowdVisibility();
  }

  private shouldCampaignCrowdBeVisible(): boolean {
    const isLevel2Active =
      this.activeMission?.id === 'm2_mump2p' ||
      this.pendingMission?.id === 'm2_mump2p' ||
      Boolean(this.campaignSeq);
    if (isLevel2Active) return true;
    return !this.progress.completedMissions.includes('m2_mump2p');
  }

  private syncCampaignCrowdVisibility() {
    const visible = this.shouldCampaignCrowdBeVisible();
    this.city?.campaign?.setCrowdVisible(visible);
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isCampaignVisitor) {
        p.rig.group.visible = visible && !this.campaignSeq;
      }
    }
  }

  public setModalPaused(paused: boolean) {
    this.modalPaused = paused;
  }

  public setClubDjPanelOpen(open: boolean) {
    this.clubDjPanelOpen = open;
  }

  private isConvertibleCar(v: ParkedVehicle | null | undefined): v is ParkedVehicle {
    return Boolean(v && (v.rig.isConvertible || v.rig.spec.id === 'convertible'));
  }

  private getFlashConvertibleVehicle(): ParkedVehicle | null {
    return (
      this.vehicles.find((v) => v.id === 'flash_convertible') ??
      this.vehicles.find((v) => v.isPersonal && this.isConvertibleCar(v)) ??
      this.vehicles.find((v) => this.isConvertibleCar(v)) ??
      null
    );
  }

  public toggleConvertibleRoof(): boolean | null {
    const v = this.activeVehicle;
    if (!v || !v.rig.isConvertible || !v.rig.getRoofOpen || !v.rig.setRoofOpen) {
      return null;
    }
    const isCampaignTrip = Boolean(
      this.activeMission?.id === 'm2_mump2p' &&
        this.campaignSeq &&
        (this.campaignSeq.phase === 'pickup_hq' ||
          this.campaignSeq.phase === 'flash_boards' ||
          this.campaignSeq.phase === 'drive_campaign' ||
          this.campaignSeq.phase === 'park_stop' ||
          this.campaignSeq.phase === 'return_walk_car' ||
          this.campaignSeq.phase === 'return_drive_hq')
    );
    const currentlyOpen = v.rig.getRoofOpen();
    if (isCampaignTrip && currentlyOpen) {
      this.showToast("Convertible roof stays open during Flash's Optimum Campaign ride!");
      return true;
    }
    const nextOpen = !currentlyOpen;
    v.rig.setRoofOpen(nextOpen);
    soundEngine.playDoorToggle();
    this.showToast(
      nextOpen ? 'Convertible Roof Opening — Top Down' : 'Convertible Roof Closing — Top Up'
    );
    return nextOpen;
  }

  private pushClubPresence(force = false) {
    const inClubNow = this.isInsideNightclubBuilding() && this.gameplayStarted;
    clubSyncClient.publishLocalPlayer(
      {
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.playerYaw,
        inClub: inClubNow,
        isDancing: this.activeDance !== 'none',
        danceStyle: inClubNow ? this.activeDance : 'none',
        outfitId: this.progress.equippedOutfit,
      },
      force
    );
  }

  public startDance(style?: Exclude<DanceMoveId, 'none'>) {
    if (this.activeVehicle || this.vehicleTransition) {
      this.showToast('Exit your vehicle first to dance!');
      return;
    }
    soundEngine.unlock();
    if (this.seatedChair) {
      this.standUpFromChair();
    }
    const chosen = style ?? this.lastSelectedDance;
    const wasIdle = this.activeDance === 'none';
    this.activeDance = chosen;
    this.lastSelectedDance = chosen;
    if (wasIdle) {
      soundEngine.playClubCheer();
    } else {
      soundEngine.playCheckpoint();
    }
    const meta = DANCE_MOVES.find((m) => m.id === chosen);
    this.showToast(`Dancing: ${meta?.name ?? chosen} · 126 BPM Sync`);
    this.pushClubPresence(true);
  }

  public stopDance(silent = false) {
    if (this.activeDance !== 'none') {
      this.activeDance = 'none';
      if (!silent) {
        this.showToast('Stopped dancing');
      }
      this.pushClubPresence(true);
    }
  }

  public setDanceMenuOpen(open: boolean) {
    this.danceMenuOpen = open;
  }

  public toggleDanceMenu() {
    if (!this.danceMenuOpen) {
      this.danceMenuOpen = true;
      if (this.activeDance === 'none') {
        this.startDance(this.lastSelectedDance);
      }
    } else {
      this.danceMenuOpen = false;
    }
  }

  public setCustomDestination(x: number, z: number, label: string, color = '#f43f5e') {
    const cz = THREE.MathUtils.clamp(z, -CITY_HALF_EXTENT + 6, CITY_HALF_EXTENT - 6);
    const maxClampedX = Math.abs(cz) <= 116 ? 336 : CITY_HALF_EXTENT - 6;
    const cx = THREE.MathUtils.clamp(x, -CITY_HALF_EXTENT + 6, maxClampedX);
    this.customDestination = { x: cx, z: cz, label, color };
    this.customDestGroup.position.set(cx, 0, cz);
    this.customDestGroup.visible = true;
    soundEngine.playCheckpoint();
    this.showToast(`GPS Route Set: ${label}`);
  }

  public clearCustomDestination() {
    this.customDestination = null;
    this.customDestGroup.visible = false;
  }

  public resetCameraBehindPlayer() {
    if (
      this.campaignSeq &&
      (this.campaignSeq.phase === 'stage_speech' || this.campaignSeq.phase === 'finale_cheer')
    ) {
      this.camYaw = Math.PI + 0.14;
      this.camPitch = 0.16;
      this.campaignCamDist = 11.8;
      this.camManualCooldown = 0;
      return;
    }
    if (
      this.theatreSeq &&
      (this.theatreSeq.phase === 'watching_movie' || this.theatreSeq.phase === 'post_reaction')
    ) {
      this.theatreSeq.theatreCamYaw = 0;
      this.theatreSeq.theatreCamPitch = 0.14;
      this.theatreSeq.theatreCamDist = 6.6;
      this.camManualCooldown = 0;
      return;
    }
    this.camYaw = this.playerYaw + Math.PI;
    this.camPitch = 0.34;
    this.camZoomOnFoot = 6.8;
    this.camZoomDriving = 11.5;
    this.camManualCooldown = 0;
  }

  public toggleFreeLook(): boolean {
    this.camFreeLook = !this.camFreeLook;
    this.showToast(
      this.camFreeLook ? 'Free-Look Camera Enabled' : 'Follow Camera Enabled'
    );
    return this.camFreeLook;
  }

  public setFreeLook(enabled: boolean) {
    this.camFreeLook = enabled;
  }

  public setCameraSensitivity(sens: number) {
    this.camSensitivity = THREE.MathUtils.clamp(sens, 0.4, 2.2);
  }

  public applyZoomDelta(delta: number) {
    if (
      this.campaignSeq &&
      (this.campaignSeq.phase === 'stage_speech' || this.campaignSeq.phase === 'finale_cheer')
    ) {
      this.campaignCamDist = THREE.MathUtils.clamp(
        this.campaignCamDist + delta * 1.15,
        4.8,
        32.0
      );
    } else if (
      this.theatreSeq &&
      (this.theatreSeq.phase === 'watching_movie' || this.theatreSeq.phase === 'post_reaction')
    ) {
      this.theatreSeq.theatreCamDist = THREE.MathUtils.clamp(
        this.theatreSeq.theatreCamDist + delta * 0.9,
        2.2,
        16.5
      );
    } else if (this.academyLessonFocus?.active) {
      this.classroomCamZoom = THREE.MathUtils.clamp(this.classroomCamZoom + delta, 1.5, 6.0);
    } else if (this.activeVehicle) {
      this.camZoomDriving = THREE.MathUtils.clamp(this.camZoomDriving + delta, 5.2, 18.5);
    } else {
      this.camZoomOnFoot = THREE.MathUtils.clamp(this.camZoomOnFoot + delta, 2.8, 13.5);
    }
  }

  public setWeatherMode(mode: WeatherMode) {
    this.weatherMode = mode;
    if (mode === 'clear') {
      this.weatherRainTarget = 0;
      this.weatherSnowTarget = 0;
      this.showToast('Weather Set: Clear Sky');
    } else if (mode === 'rain') {
      this.weatherRainTarget = 1;
      this.weatherSnowTarget = 0;
      this.showToast('Weather Set: Rain & Puddles');
    } else if (mode === 'snow') {
      this.weatherRainTarget = 0;
      this.weatherSnowTarget = 1;
      this.showToast('Weather Set: Snowfall');
    } else {
      this.weatherTimer = 0;
      this.showToast('Weather Set: Auto Cycle');
    }
  }

  public setAutoOptimize(enabled: boolean) {
    this.autoOptimize = enabled;
    this.autoOptAccum = 0;
    this.autoOptFrames = 0;
    this.autoOptCool = 0;
  }

  public getPerfDiagnostics(): PerfDiagnostics {
    const r = this.renderer.info;
    return {
      fps: Math.round(this.perfFps),
      frameTimeMs: Number(this.perfLastFrameMs.toFixed(1)),
      maxSpikeMs: Number(this.perfMaxSpikeMs.toFixed(1)),
      physicsMs: Number(this.perfPhysicsMs.toFixed(2)),
      aiTrafficMs: Number(this.perfAiTrafficMs.toFixed(2)),
      renderMs: Number(this.perfRenderMs.toFixed(2)),
      miscMs: Number(this.perfMiscMs.toFixed(2)),
      drawCalls: r.render.calls,
      triangles: r.render.triangles,
      programs: r.programs?.length ?? 0,
    };
  }

  public resetPerfSpikes() {
    this.perfMaxSpikeMs = 0;
  }

  public setGraphicsQuality(preset: GraphicsQuality, announce = true) {
    this.graphicsQuality = preset;
    const baseDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const isMobileUa = this.isMobileUa;
    const maxCap = this.renderer.capabilities.getMaxAnisotropy();

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.textures.setMaxAnisotropy(1);
      for (let i = 0; i < this.traffic.length; i++) {
        this.traffic[i].chassis.castShadow = false;
      }
      for (let i = 0; i < this.city.windowMeshes.length; i++) {
        this.city.windowMeshes[i].castShadow = false;
      }
    } else {
      let shadowBounds = 80;
      let anisoCap = 4;
      switch (preset) {
        case 'low':
          this.renderer.setPixelRatio(1);
          this.renderer.shadowMap.enabled = false;
          this.sunLight.castShadow = false;
          this.camera.far = 235;
          this.scene.environmentIntensity = 0.78;
          anisoCap = 1;
          break;
        case 'medium':
          this.renderer.setPixelRatio(Math.min(baseDpr, isMobileUa ? 1.1 : 1.25));
          this.renderer.shadowMap.enabled = true;
          this.sunLight.castShadow = true;
          this.sunLight.shadow.mapSize.set(1024, 1024);
          shadowBounds = isMobileUa ? 48 : 56;
          this.camera.far = isMobileUa ? 290 : 340;
          this.scene.environmentIntensity = 0.96;
          anisoCap = 2;
          break;
        case 'high':
          this.renderer.setPixelRatio(Math.min(baseDpr, isMobileUa ? 1.35 : 1.65));
          this.renderer.shadowMap.enabled = true;
          this.sunLight.castShadow = true;
          this.sunLight.shadow.mapSize.set(isMobileUa ? 1024 : 2048, isMobileUa ? 1024 : 2048);
          shadowBounds = isMobileUa ? 56 : 64;
          this.camera.far = isMobileUa ? 380 : 520;
          this.scene.environmentIntensity = 1.18;
          anisoCap = isMobileUa ? 2 : 4;
          break;
        case 'ultra':
          this.renderer.setPixelRatio(Math.min(baseDpr, isMobileUa ? 1.5 : 2.0));
          this.renderer.shadowMap.enabled = true;
          this.sunLight.castShadow = true;
          this.sunLight.shadow.mapSize.set(isMobileUa ? 1536 : 2048, isMobileUa ? 1536 : 2048);
          shadowBounds = isMobileUa ? 68 : 86;
          this.camera.far = isMobileUa ? 460 : 720;
          this.scene.environmentIntensity = 1.34;
          anisoCap = isMobileUa ? 4 : 8;
          break;
      }
      this.renderer.shadowMap.needsUpdate = true;
      this.textures.setMaxAnisotropy(Math.min(maxCap, anisoCap));
      const trafficCastShadow = !isMobileUa ? preset === 'high' || preset === 'ultra' : preset === 'ultra';
      for (let i = 0; i < this.traffic.length; i++) {
        this.traffic[i].chassis.castShadow = trafficCastShadow;
      }
      const windowCastShadow = !isMobileUa && (preset === 'high' || preset === 'ultra');
      for (let i = 0; i < this.city.windowMeshes.length; i++) {
        this.city.windowMeshes[i].castShadow = windowCastShadow;
      }
      this.sunLight.shadow.camera.left = -shadowBounds;
      this.sunLight.shadow.camera.right = shadowBounds;
      this.sunLight.shadow.camera.top = shadowBounds;
      this.sunLight.shadow.camera.bottom = -shadowBounds;
      this.sunLight.shadow.camera.updateProjectionMatrix();
      if (
        this.sunLight.shadow.map &&
        (!this.sunLight.castShadow || this.sunLight.shadow.map.width !== this.sunLight.shadow.mapSize.x)
      ) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.camera.updateProjectionMatrix();
    }

    this.composerActive =
      !this.isSoftwareGl &&
      !isMobileUa &&
      Boolean(this.composer) &&
      (preset === 'high' || preset === 'ultra');
    if (this.composer) {
      const cw = this.container.clientWidth || window.innerWidth;
      const ch = this.container.clientHeight || window.innerHeight;
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(cw, ch);
      this.bloomPass?.setSize(cw, ch);
      if (this.bloomPass) {
        this.bloomPass.strength = preset === 'ultra' ? 0.34 : 0.26;
      }
    }

    this.city.nightclub.setGraphicsQuality(preset);

    if (announce) {
      this.showToast(`Graphics Preset: ${preset.toUpperCase()}`);
    }
  }

  public startMission(missionId: MissionId, options?: { fromLevelSelect?: boolean }) {
    const mission = MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;

    if (!isMissionUnlocked(missionId, this.progress)) {
      const req = getMissionUnlockRequirement(missionId);
      soundEngine.playDamage();
      this.showToast(
        req ? `Level 0${mission.number} Locked — ${req}` : `Level 0${mission.number} is locked!`
      );
      return;
    }

    // Never allow completed Level 1 to restart automatically or from HQ/Admin triggers;
    // only manual selection from Level Selection may replay a completed Level 1.
    if (
      missionId === 'm1_rlnc' &&
      this.progress.completedMissions.includes('m1_rlnc') &&
      !options?.fromLevelSelect
    ) {
      soundEngine.playVoiceChime();
      this.showToast(
        'Level 1 is already completed! Use Level Selection to replay, or start Level 2.'
      );
      return;
    }

    this.seatedChair = null;
    if (this.activeDance !== 'none') {
      this.stopDance();
    }
    this.clearFlashMissionSequence();
    this.clearCurrentCityEvent();
    this.clearCustomDestination();
    this.pendingMission = mission;
    this.activeMission = null;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.rivalActive = false;
    this.rivalRig.root.visible = false;
    this.health = this.maxHealth;
    this.refreshBeaconVisibility();
    this.syncCampaignCrowdVisibility();

    if (missionId === 'm1_rlnc') {
      this.startLevel1FlashMission(mission, options?.fromLevelSelect);
      return;
    }

    // Load original starting location cleanly if selected from Level Select or far away
    if (
      options?.fromLevelSelect ||
      Math.hypot(this.playerPos.x - mission.startPos.x, this.playerPos.z - mission.startPos.z) > 22 ||
      this.isInsideAdminHq() ||
      this.isInsideNightclubBuilding() ||
      this.isInsideAcademyBuilding() ||
      this.isInsideTheatreBuilding()
    ) {
      if (this.activeVehicle) {
        this.activeVehicle.speed = 0;
        this.activeVehicle = null;
        this.mascot.root.visible = true;
        this.rebuildCameraVehicleOccluders();
      }
      const sx = mission.startPos.x + 2.5;
      const sz = mission.startPos.z + 2.5;
      this.playerPos.set(sx, this.getGroundHeightAt(sx, sz), sz);
      this.playerVelY = 0;
      this.playerYaw = Math.atan2(mission.npcPos.x - sx, mission.npcPos.z - sz);
    }

    if (missionId === 'm2_mump2p' || missionId === 'm3_theatre') {
      const flashConv = this.getFlashConvertibleVehicle();
      if (flashConv) {
        if (Math.hypot(flashConv.x, flashConv.z - 22) > 28 && this.activeVehicle !== flashConv) {
          flashConv.x = 18;
          flashConv.z = 28;
          flashConv.yaw = Math.PI * 0.5;
          flashConv.speed = 0;
          flashConv.rig.root.position.set(18, this.getGroundHeightAt(18, 28), 28);
          flashConv.rig.root.rotation.y = Math.PI * 0.5;
        }
        flashConv.rig.setRoofOpen?.(true, true);
      }
    }

    this.beginCutscene({
      ...mission.introCutscene,
      onFinishAction: 'begin_mission',
    });
  }

  private clearFlashMissionSequence() {
    if (this.flashSeq) {
      if (this.flashSeq.car) {
        this.flashSeq.car.rig.setDoorOpen('left', 0);
        this.flashSeq.car.rig.setDoorOpen('right', 0);
      }
      this.flashSeq = null;
    }
    if (this.campaignSeq) {
      if (this.campaignSeq.car) {
        this.campaignSeq.car.rig.setDoorOpen('left', 0);
        this.campaignSeq.car.rig.setDoorOpen('right', 0);
      }
      this.campaignSeq = null;
      this.city.campaign.setScreenSlide(0);
    }
    if (this.theatreSeq) {
      if (this.theatreSeq.car) {
        this.theatreSeq.car.rig.setDoorOpen('left', 0);
        this.theatreSeq.car.rig.setDoorOpen('right', 0);
      }
      this.theatreSeq = null;
    }
    if (this.theatreVideoEl) {
      if (!this.theatreVideoEl.paused || this.theatreVideoEl.currentTime > 0) {
        this.theatreVideoEl.pause();
        this.theatreVideoEl.currentTime = 0;
      }
    }
    this.city.theatre.setPresentationState(false, false, false);
    soundEngine.setTheatreFocus(false);
    this.flashMissionRig.root.visible = false;
    this.city.adminHq.adminRig.root.visible = true;
    this.city.airport.setLandingSmoke(0);
    if (this.airportDispatchNpc) {
      this.airportDispatchNpc.group.visible = true;
    }
  }

  private startLevel1FlashMission(mission: MissionDefinition, fromLevelSelect = false) {
    this.pendingMission = null;
    this.activeMission = mission;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.refreshBeaconVisibility();

    // Hide permanent HQ desk Flash until the player escorts him to his Admin HQ desk
    this.city.adminHq.adminRig.root.visible = false;
    this.flashMissionRig.root.visible = false;

    const distToStart = Math.hypot(
      this.playerPos.x - mission.startPos.x,
      this.playerPos.z - mission.startPos.z
    );
    const shouldPlaceAtStart =
      fromLevelSelect ||
      distToStart > 28 ||
      this.isInsideAdminHq() ||
      this.isInsideNightclubBuilding() ||
      this.isInsideAcademyBuilding();

    if (shouldPlaceAtStart) {
      if (this.activeVehicle) {
        this.activeVehicle.speed = 0;
        this.activeVehicle = null;
        this.mascot.root.visible = true;
        this.rebuildCameraVehicleOccluders();
      }
      this.playerPos.set(
        mission.startPos.x,
        this.getGroundHeightAt(mission.startPos.x, mission.startPos.z),
        mission.startPos.z
      );
      this.playerVelY = 0;
      this.playerYaw = 0.65;
      const flashConv = this.getFlashConvertibleVehicle();
      if (flashConv && this.activeVehicle !== flashConv && Math.hypot(flashConv.x - 18, flashConv.z - 28) > 12) {
        flashConv.x = 18;
        flashConv.z = 28;
        flashConv.yaw = Math.PI * 0.5;
        flashConv.speed = 0;
        flashConv.rig.root.position.set(18, this.getGroundHeightAt(18, 28), 28);
        flashConv.rig.root.rotation.y = Math.PI * 0.5;
      }
    }

    const currentCar = this.isConvertibleCar(this.activeVehicle) ? this.activeVehicle : null;

    // Do NOT teleport player to airport or auto-drive: player personally drives from HQ Plaza
    this.flashSeq = {
      phase: 'drive_to_airport',
      phaseElapsed: 0,
      dialogueStage: 0,
      car: currentCar,
      planePos: new THREE.Vector3(AIRPORT_LOCATION.runwayX, 42, -185),
      planeRotY: 0,
      planePitchX: -0.04,
      planeRollZ: 0,
      deplaneProgress: 0,
      doorsOpenFrac: 0,
      flashPos: new THREE.Vector3(238.0, 0.22, 0),
      flashYaw: -Math.PI / 2,
      flashOutOfCar: false,
      boardingStage: 0,
      touchdownFired: false,
      airportCarWarnCooldown: 0,
    };

    this.updateCheckpointVisual();
    soundEngine.playCheckpoint();
    voiceEngine.playMissionBriefing('m1_rlnc');
    this.showToast(
      currentCar
        ? 'Level 1: Drive the Convertible Sports Car to Optimum International Airport!'
        : 'Level 1: Get into the Optimum Apex Spyder Convertible and drive to the airport!'
    );
  }

  private getPassengerSeatWorldPosition(v: ParkedVehicle): THREE.Vector3 {
    const cosY = Math.cos(v.yaw);
    const sinY = Math.sin(v.yaw);
    const baseY =
      v.rig.root.position.y > 0 || v.rig.chassisGroup.position.y !== 0
        ? v.rig.root.position.y + v.rig.chassisGroup.position.y
        : this.getGroundHeightAt(v.x, v.z);
    const pOff = v.rig.passengerSeatOffset;
    const rightSeatX = pOff ? pOff.x : -v.rig.seatOffset.x;
    const seatY = pOff ? pOff.y : v.rig.seatOffset.y;
    const seatZ = pOff ? pOff.z : v.rig.seatOffset.z;
    return this._flashSeatVec.set(
      v.x + rightSeatX * cosY + seatZ * sinY,
      baseY + seatY,
      v.z - rightSeatX * sinY + seatZ * cosY
    );
  }

  private syncFlashSeatedInCar(car: ParkedVehicle, pSeat: THREE.Vector3) {
    this.flashMissionRig.root.visible = true;
    this.flashMissionRig.root.position.copy(pSeat);
    this.flashMissionRig.root.rotation.order = 'YXZ';
    this.flashMissionRig.root.rotation.set(
      car.rig.chassisGroup.rotation.x,
      car.yaw,
      car.rig.chassisGroup.rotation.z
    );
  }

  private isFlashSeatedInCar(v: ParkedVehicle): boolean {
    if (this.flashSeq && this.flashSeq.car === v) {
      return (
        this.flashSeq.phase === 'reenter_car' ||
        this.flashSeq.phase === 'drive_to_hq' ||
        (this.flashSeq.phase === 'hq_flash_exit_escort' && !this.flashSeq.flashOutOfCar) ||
        (this.flashSeq.phase === 'flash_boarding' && this.flashSeq.boardingStage === 1)
      );
    }
    if (this.campaignSeq && this.campaignSeq.car === v) {
      return (
        this.campaignSeq.phase === 'drive_campaign' ||
        this.campaignSeq.phase === 'park_stop' ||
        (this.campaignSeq.phase === 'walk_to_stage' && this.campaignSeq.boardingStage === 0) ||
        (this.campaignSeq.phase === 'return_walk_car' &&
          (this.campaignSeq.flashInCar || this.campaignSeq.boardingStage === 1)) ||
        this.campaignSeq.phase === 'return_drive_hq' ||
        (this.campaignSeq.phase === 'return_hq_desk' && this.campaignSeq.boardingStage === 0) ||
        (this.campaignSeq.phase === 'flash_boards' && this.campaignSeq.boardingStage === 1)
      );
    }
    if (this.theatreSeq && this.theatreSeq.car === v) {
      return (
        this.theatreSeq.phase === 'drive_theatre' ||
        this.theatreSeq.phase === 'park_exit' ||
        (this.theatreSeq.phase === 'walk_to_seats' && this.theatreSeq.boardingStage === 0) ||
        (this.theatreSeq.phase === 'flash_boards' && this.theatreSeq.boardingStage === 1)
      );
    }
    return false;
  }

  private getFlashWaitingForPassengerEntry(): {
    mission: 'm1' | 'm2' | 'm3';
    car: ParkedVehicle;
  } | null {
    if (this.flashSeq && this.flashSeq.phase === 'park_and_exit') {
      const car =
        this.flashSeq.car ??
        (this.isConvertibleCar(this.activeVehicle)
          ? this.activeVehicle
          : this.getFlashConvertibleVehicle());
      if (car) {
        const dBay = Math.hypot(car.x - AIRPORT_LOCATION.dropoffX, car.z - AIRPORT_LOCATION.dropoffZ);
        const dFlash = Math.hypot(car.x - this.flashSeq.flashPos.x, car.z - this.flashSeq.flashPos.z);
        if (car.x <= 227.6 && (dBay <= 16.5 || dFlash <= 16.5)) {
          return { mission: 'm1', car };
        }
      }
    }
    if (this.campaignSeq && this.campaignSeq.phase === 'pickup_hq') {
      const car =
        this.campaignSeq.car ??
        (this.isConvertibleCar(this.activeVehicle)
          ? this.activeVehicle
          : this.getFlashConvertibleVehicle());
      if (car && Math.hypot(car.x - 0, car.z - 14.5) <= 14.5) {
        return { mission: 'm2', car };
      }
    }
    if (this.theatreSeq && this.theatreSeq.phase === 'pickup_hq') {
      const car =
        this.theatreSeq.car ??
        (this.isConvertibleCar(this.activeVehicle)
          ? this.activeVehicle
          : this.getFlashConvertibleVehicle());
      if (car && Math.hypot(car.x - 0, car.z - 14.5) <= 14.5) {
        return { mission: 'm3', car };
      }
    }
    return null;
  }

  public triggerFlashPassengerEntry(): boolean {
    const waiting = this.getFlashWaitingForPassengerEntry();
    if (!waiting) return false;
    const { mission, car } = waiting;

    if (Math.abs(car.speed) > 3.2) {
      this.showToast('Slow down to a stop so Flash can enter the passenger seat!');
      return false;
    }

    car.speed = 0;
    car.rig.setBoostActive(false, 0);
    soundEngine.unlock();
    soundEngine.playCheckpoint();

    if (mission === 'm1' && this.flashSeq) {
      this.flashSeq.car = car;
      this.flashSeq.phase = 'flash_boarding';
      this.flashSeq.phaseElapsed = 0;
      this.flashSeq.dialogueStage = 0;
      this.flashSeq.boardingStage = 0;
      this.missionStepIndex = 3;
      this.updateCheckpointVisual();
      voiceEngine.speak(
        'Flash',
        'Thank you, Agent. Heading to the passenger door now.',
        'admin',
        '#38bdf8'
      );
      this.showToast('Flash is walking to the passenger door to get in!');
      return true;
    }

    if (mission === 'm2' && this.campaignSeq) {
      this.campaignSeq.car = car;
      this.city.adminHq.adminRig.root.visible = false;
      this.campaignSeq.flashPos.set(0, 0.41, -4.78);
      this.campaignSeq.flashYaw = Math.PI * 0.5;
      this.campaignSeq.phase = 'flash_boards';
      this.campaignSeq.phaseElapsed = 0;
      this.campaignSeq.boardingStage = 0;
      this.campaignSeq.walkWaypointIdx = 0;
      this.missionStepIndex = 2;
      this.updateCheckpointVisual();
      voiceEngine.speak(
        'Flash',
        'Walking out of Admin Headquarters now, Agent. Hold right there.',
        'admin',
        '#38bdf8'
      );
      this.showToast('Admin Flash is walking out to the passenger door!');
      return true;
    }

    if (mission === 'm3' && this.theatreSeq) {
      this.theatreSeq.car = car;
      this.city.adminHq.adminRig.root.visible = false;
      this.theatreSeq.flashPos.set(0, 0.41, -4.78);
      this.theatreSeq.flashYaw = Math.PI * 0.5;
      this.theatreSeq.phase = 'flash_boards';
      this.theatreSeq.phaseElapsed = 0;
      this.theatreSeq.boardingStage = 0;
      this.theatreSeq.walkWaypointIdx = 0;
      this.missionStepIndex = 2;
      this.updateCheckpointVisual();
      voiceEngine.speak(
        'Flash',
        'Heading out of Admin Headquarters now. Wait right there, Agent.',
        'admin',
        '#38bdf8'
      );
      this.showToast('Flash is walking out to the passenger door!');
      return true;
    }

    return false;
  }

  public isFlashPresentAtAdminDesk(): boolean {
    const rigRoot = this.city?.adminHq?.adminRig?.root;
    if (!rigRoot || !rigRoot.visible) return false;
    if (this.flashSeq) return false;
    if (
      this.campaignSeq &&
      this.campaignSeq.phase !== 'enter_car' &&
      this.campaignSeq.phase !== 'pickup_hq'
    ) {
      return false;
    }
    if (
      this.theatreSeq &&
      this.theatreSeq.phase !== 'enter_car' &&
      this.theatreSeq.phase !== 'pickup_hq'
    ) {
      return false;
    }
    rigRoot.getWorldPosition(this._flashWorldPos);
    if (!this.isInsideAdminHq(this._flashWorldPos.x, this._flashWorldPos.z)) {
      return false;
    }
    return Math.hypot(this._flashWorldPos.x - 0, this._flashWorldPos.z - -4.78) <= 0.85;
  }

  private resolveEntityCollisionsOutsideVehicles(
    x: number,
    z: number,
    radius: number,
    ignoreVehicle: ParkedVehicle | null
  ): [number, number] {
    let rx = x;
    let rz = z;
    for (let pass = 0; pass < 2; pass++) {
      const circ = this.resolveCircleColliders(rx, rz, radius, false);
      rx = circ[0];
      rz = circ[1];

      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (v === ignoreVehicle) continue;
        if (Math.abs(rx - v.x) > 6.5 || Math.abs(rz - v.z) > 6.5) continue;
        const res = this.resolveVehicleObb(
          rx,
          rz,
          radius,
          v.x,
          v.z,
          v.yaw,
          v.rig.halfWidth + 0.08,
          v.rig.halfLength + 0.08
        );
        rx = res.x;
        rz = res.z;
      }

      if (this.rivalActive) {
        const res = this.resolveVehicleObb(
          rx,
          rz,
          radius,
          this.rivalPos.x,
          this.rivalPos.z,
          this.rivalYaw,
          this.rivalRig.halfWidth + 0.08,
          this.rivalRig.halfLength + 0.08
        );
        rx = res.x;
        rz = res.z;
      }

      for (let i = 0; i < this.traffic.length; i++) {
        const t = this.traffic[i];
        const tx = t.axis === 'x' ? t.pos : t.laneCoord;
        const tz = t.axis === 'x' ? t.laneCoord : t.pos;
        if (Math.abs(rx - tx) > 6.5 || Math.abs(rz - tz) > 6.5) continue;
        const res = this.resolveVehicleObb(
          rx,
          rz,
          radius,
          tx,
          tz,
          t.mesh.rotation.y,
          t.halfWidth + 0.08,
          t.halfLength + 0.08
        );
        rx = res.x;
        rz = res.z;
      }
    }
    this._circleRes[0] = rx;
    this._circleRes[1] = rz;
    return this._circleRes;
  }

  private getUnobstructedPassengerDoorApproach(car: ParkedVehicle): {
    x: number;
    z: number;
    side: 'left' | 'right';
  } {
    const cosY = Math.cos(car.yaw);
    const sinY = Math.sin(car.yaw);

    // Stand cleanly at the passenger doorway opening behind the outward-swung door panel
    const rightCandidates: Array<[number, number]> = [
      [car.rig.halfWidth + 0.88, -0.30],
      [car.rig.halfWidth + 0.72, -0.48],
      [car.rig.halfWidth + 0.72, 0.08],
      [car.rig.halfWidth + 0.96, -0.18],
    ];
    for (let i = 0; i < rightCandidates.length; i++) {
      const [lx, lz] = rightCandidates[i];
      const rawRx = car.x + lx * cosY + lz * sinY;
      const rawRz = car.z - lx * sinY + lz * cosY;
      const safeR = this.resolveEntityCollisionsOutsideVehicles(rawRx, rawRz, 0.36, car);
      const rFinal = this.resolveVehicleObb(
        safeR[0],
        safeR[1],
        0.38,
        car.x,
        car.z,
        car.yaw,
        car.rig.halfWidth + 0.14,
        car.rig.halfLength + 0.08
      );
      const resDx = rFinal.x - car.x;
      const resDz = rFinal.z - car.z;
      const resLx = resDx * cosY - resDz * sinY;
      const disp = Math.hypot(rFinal.x - rawRx, rFinal.z - rawRz);
      if (disp <= 0.78 && resLx > car.rig.halfWidth + 0.25) {
        this._doorTargetTmp.x = rFinal.x;
        this._doorTargetTmp.z = rFinal.z;
        this._doorTargetTmp.side = 'right';
        return this._doorTargetTmp;
      }
    }

    // Fallback to driver side only if passenger side is completely pinned against a wall/vehicle
    const rawLx = car.x - (car.rig.halfWidth + 0.88) * cosY - 0.30 * sinY;
    const rawLz = car.z + (car.rig.halfWidth + 0.88) * sinY - 0.30 * cosY;
    const safeL = this.resolveEntityCollisionsOutsideVehicles(rawLx, rawLz, 0.38, car);
    const lFinal = this.resolveVehicleObb(
      safeL[0],
      safeL[1],
      0.38,
      car.x,
      car.z,
      car.yaw,
      car.rig.halfWidth + 0.14,
      car.rig.halfLength + 0.08
    );
    this._doorTargetTmp.x = lFinal.x;
    this._doorTargetTmp.z = lFinal.z;
    this._doorTargetTmp.side = 'left';
    return this._doorTargetTmp;
  }

  private moveFlashAlongPath(
    pos: THREE.Vector3,
    targetX: number,
    targetZ: number,
    speed: number,
    dt: number,
    inHqBuilding = false
  ): { yaw: number | null; distToTarget: number } {
    let navTargetX = targetX;
    let navTargetZ = targetZ;
    const segDx = targetX - pos.x;
    const segDz = targetZ - pos.z;
    const directDist = Math.hypot(segDx, segDz);

    // Steer cleanly around vehicle OBB corners without deadlocking near door targets
    if (directDist > 0.55) {
      let bestBlockDist = directDist + 4.0;
      for (let vi = 0; vi < this.vehicles.length; vi++) {
        const v = this.vehicles[vi];
        const dv = Math.hypot(v.x - pos.x, v.z - pos.z);
        if (dv > directDist + v.rig.halfLength + 2.5 || dv >= bestBlockDist) continue;

        const cosY = Math.cos(v.yaw);
        const sinY = Math.sin(v.yaw);
        const padW = v.rig.halfWidth + 0.46;
        const padL = v.rig.halfLength + 0.44;
        let hitsObb = false;
        const steps = Math.max(5, Math.min(16, Math.ceil(directDist / 0.5)));
        for (let s = 1; s < steps; s++) {
          const u = s / steps;
          const sx = pos.x + segDx * u;
          const sz = pos.z + segDz * u;
          const dx = sx - v.x;
          const dz = sz - v.z;
          const lx = dx * cosY - dz * sinY;
          const lz = dx * sinY + dz * cosY;
          if (Math.abs(lx) < padW && Math.abs(lz) < padL) {
            hitsObb = true;
            break;
          }
        }
        if (hitsObb) {
          bestBlockDist = dv;
          const pDx = pos.x - v.x;
          const pDz = pos.z - v.z;
          const px = pDx * cosY - pDz * sinY;
          const pz = pDx * sinY + pDz * cosY;

          const tDx = targetX - v.x;
          const tDz = targetZ - v.z;
          const tx = tDx * cosY - tDz * sinY;
          const tz = tDx * sinY + tDz * cosY;

          const cornerW = padW + 0.34;
          const cornerL = padL + 0.38;
          const pSide = px >= 0 ? 1 : -1;
          const tSide = tx >= 0 ? 1 : -1;

          // Compute perimeter detour around shorter end (nose +L vs tail -L) on Flash/target corners
          const toWorld = (lx: number, lz: number): [number, number] => [
            v.x + lx * cosY + lz * sinY,
            v.z - lx * sinY + lz * cosY,
          ];

          if (pSide !== tSide || Math.abs(px) < padW * 0.72) {
            const [nP1x, nP1z] = toWorld(pSide * cornerW, cornerL);
            const [nP2x, nP2z] = toWorld(tSide * cornerW, cornerL);
            const noseCost =
              Math.hypot(nP1x - pos.x, nP1z - pos.z) +
              Math.hypot(nP2x - nP1x, nP2z - nP1z) +
              Math.hypot(targetX - nP2x, targetZ - nP2z);

            const [tP1x, tP1z] = toWorld(pSide * cornerW, -cornerL);
            const [tP2x, tP2z] = toWorld(tSide * cornerW, -cornerL);
            const tailCost =
              Math.hypot(tP1x - pos.x, tP1z - pos.z) +
              Math.hypot(tP2x - tP1x, tP2z - tP1z) +
              Math.hypot(targetX - tP2x, targetZ - tP2z);

            const endSign = noseCost <= tailCost ? 1 : -1;
            const c1x = endSign > 0 ? nP1x : tP1x;
            const c1z = endSign > 0 ? nP1z : tP1z;
            const c2x = endSign > 0 ? nP2x : tP2x;
            const c2z = endSign > 0 ? nP2z : tP2z;

            const pastFirstEnd = pz * endSign >= padL - 0.12 && Math.abs(px) <= cornerW + 0.4;
            if (!pastFirstEnd && Math.hypot(c1x - pos.x, c1z - pos.z) > 0.45) {
              navTargetX = c1x;
              navTargetZ = c1z;
            } else {
              navTargetX = c2x;
              navTargetZ = c2z;
            }
          } else {
            // Already on the target side of the car: glide cleanly parallel outside door flank
            const clampedZ = THREE.MathUtils.clamp(tz, -cornerL, cornerL);
            const [flankX, flankZ] = toWorld(tSide * cornerW, clampedZ);
            navTargetX = flankX;
            navTargetZ = flankZ;
          }
        }
      }
    }

    const dx = navTargetX - pos.x;
    const dz = navTargetZ - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.04) {
      return { yaw: null, distToTarget: directDist };
    }

    const stepDist = Math.min(dist, speed * dt);
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const colRadius = directDist < 1.25 ? 0.34 : 0.40;
    const prevX = pos.x;
    const prevZ = pos.z;
    const nextX = pos.x + dirX * stepDist;
    const nextZ = pos.z + dirZ * stepDist;
    let resolved = this.resolveEntityCollisionsOutsideVehicles(nextX, nextZ, colRadius, null);

    // Anti-stall tangential slide recovery if small prop/curb blocks straight line
    const moved = Math.hypot(resolved[0] - prevX, resolved[1] - prevZ);
    if (moved < stepDist * 0.2 && stepDist > 0.01) {
      const perpX = -dirZ;
      const perpZ = dirX;
      const candA = this.resolveEntityCollisionsOutsideVehicles(
        prevX + (dirX * 0.45 + perpX * 0.9) * stepDist,
        prevZ + (dirZ * 0.45 + perpZ * 0.9) * stepDist,
        colRadius,
        null
      );
      const candB = this.resolveEntityCollisionsOutsideVehicles(
        prevX + (dirX * 0.45 - perpX * 0.9) * stepDist,
        prevZ + (dirZ * 0.45 - perpZ * 0.9) * stepDist,
        colRadius,
        null
      );
      const distA = Math.hypot(navTargetX - candA[0], navTargetZ - candA[1]);
      const distB = Math.hypot(navTargetX - candB[0], navTargetZ - candB[1]);
      const chosen = distA <= distB ? candA : candB;
      if (Math.hypot(chosen[0] - prevX, chosen[1] - prevZ) > moved) {
        resolved = chosen;
      }
    }

    this._flashMoveTmp.x = resolved[0];
    this._flashMoveTmp.z = resolved[1];

    pos.x = this._flashMoveTmp.x;
    pos.z = this._flashMoveTmp.z;
    pos.y =
      inHqBuilding && pos.z < 8.75 && Math.abs(pos.x) < 8.8
        ? 0.41
        : this.getGroundHeightAt(pos.x, pos.z);

    return {
      yaw: Math.atan2(dx, dz),
      distToTarget: Math.hypot(targetX - pos.x, targetZ - pos.z),
    };
  }

  private stepFlashDoorEnter(
    pos: THREE.Vector3,
    yaw: number,
    car: ParkedVehicle,
    doorX: number,
    doorZ: number,
    side: 'left' | 'right',
    phaseElapsed: number
  ): { yaw: number; mode: FlashPoseMode; animProgress: number; done: boolean } {
    const doorOpenDur = 0.38;
    const enterEnd = 1.28;
    const totalDur = 1.64;

    const pSeat = this.getPassengerSeatWorldPosition(car);
    const cosY = Math.cos(car.yaw);
    const sinY = Math.sin(car.yaw);
    const startY = this.getGroundHeightAt(doorX, doorZ);

    // Threshold sill point inside open doorway gap (prevents clipping door or roof)
    const sillLocalX = side === 'right' ? car.rig.halfWidth * 0.72 : -car.rig.halfWidth * 0.72;
    const sillLocalZ = -0.10;
    const sillX = car.x + sillLocalX * cosY + sillLocalZ * sinY;
    const sillZ = car.z - sillLocalX * sinY + sillLocalZ * cosY;
    const sillY = THREE.MathUtils.lerp(startY, pSeat.y, 0.58) + 0.04;

    if (phaseElapsed < doorOpenDur) {
      const openU = THREE.MathUtils.clamp(phaseElapsed / doorOpenDur, 0, 1);
      const smoothOpen = openU * openU * (3 - 2 * openU);
      car.rig.setDoorOpen(side, smoothOpen);
      pos.set(doorX, startY, doorZ);
      const faceCarYaw = Math.atan2(pSeat.x - doorX, pSeat.z - doorZ);
      const yd = Math.atan2(Math.sin(faceCarYaw - yaw), Math.cos(faceCarYaw - yaw));
      return { yaw: yaw + yd * smoothOpen, mode: 'stand', animProgress: 0, done: false };
    }

    if (phaseElapsed < enterEnd) {
      const moveU = THREE.MathUtils.clamp((phaseElapsed - doorOpenDur) / (enterEnd - doorOpenDur), 0, 1);
      car.rig.setDoorOpen(side, 1);

      if (moveU < 0.42) {
        const u1 = moveU / 0.42;
        const s1 = u1 * u1 * (3 - 2 * u1);
        pos.set(
          THREE.MathUtils.lerp(doorX, sillX, s1),
          THREE.MathUtils.lerp(startY, sillY, s1),
          THREE.MathUtils.lerp(doorZ, sillZ, s1)
        );
      } else {
        const u2 = (moveU - 0.42) / 0.58;
        const s2 = u2 * u2 * (3 - 2 * u2);
        pos.set(
          THREE.MathUtils.lerp(sillX, pSeat.x, s2),
          THREE.MathUtils.lerp(sillY, pSeat.y, s2),
          THREE.MathUtils.lerp(sillZ, pSeat.z, s2)
        );
      }

      const faceCarYaw = Math.atan2(pSeat.x - doorX, pSeat.z - doorZ);
      const turnBlend = THREE.MathUtils.clamp((moveU - 0.35) / 0.55, 0, 1);
      const yd = Math.atan2(Math.sin(car.yaw - faceCarYaw), Math.cos(car.yaw - faceCarYaw));
      return {
        yaw: faceCarYaw + yd * (turnBlend * turnBlend * (3 - 2 * turnBlend)),
        mode: 'enter_car',
        animProgress: moveU,
        done: false,
      };
    }

    const closeU = THREE.MathUtils.clamp((phaseElapsed - enterEnd) / (totalDur - enterEnd), 0, 1);
    const smoothClose = closeU * closeU * (3 - 2 * closeU);
    car.rig.setDoorOpen(side, 1 - smoothClose);
    pos.copy(pSeat);
    const done = phaseElapsed >= totalDur;
    if (done) {
      car.rig.setDoorOpen(side, 0);
    }
    return { yaw: car.yaw, mode: 'sit_car', animProgress: 1, done };
  }

  private stepFlashDoorExit(
    pos: THREE.Vector3,
    car: ParkedVehicle,
    phaseElapsed: number,
    outYawAfterExit?: number
  ): {
    yaw: number;
    mode: FlashPoseMode;
    animProgress: number;
    done: boolean;
    exitX: number;
    exitZ: number;
  } {
    const doorOpenDur = 0.34;
    const exitEnd = 1.20;
    const totalDur = 1.54;

    const pSeat = this.getPassengerSeatWorldPosition(car);
    const doorSpot = this.getUnobstructedPassengerDoorApproach(car);
    const exitX = doorSpot.x;
    const exitZ = doorSpot.z;
    const exitY = this.getGroundHeightAt(exitX, exitZ);
    const outYaw =
      outYawAfterExit ?? Math.atan2(exitX - pSeat.x, exitZ - pSeat.z);

    const cosY = Math.cos(car.yaw);
    const sinY = Math.sin(car.yaw);
    const sillLocalX =
      doorSpot.side === 'right' ? car.rig.halfWidth * 0.72 : -car.rig.halfWidth * 0.72;
    const sillLocalZ = -0.10;
    const sillX = car.x + sillLocalX * cosY + sillLocalZ * sinY;
    const sillZ = car.z - sillLocalX * sinY + sillLocalZ * cosY;
    const sillY = THREE.MathUtils.lerp(exitY, pSeat.y, 0.58) + 0.04;

    if (phaseElapsed < doorOpenDur) {
      const openU = THREE.MathUtils.clamp(phaseElapsed / doorOpenDur, 0, 1);
      const smoothOpen = openU * openU * (3 - 2 * openU);
      car.rig.setDoorOpen(doorSpot.side, smoothOpen);
      pos.copy(pSeat);
      return { yaw: car.yaw, mode: 'sit_car', animProgress: 0, done: false, exitX, exitZ };
    }

    if (phaseElapsed < exitEnd) {
      const moveU = THREE.MathUtils.clamp((phaseElapsed - doorOpenDur) / (exitEnd - doorOpenDur), 0, 1);
      car.rig.setDoorOpen(doorSpot.side, 1);
      if (moveU < 0.52) {
        const u1 = moveU / 0.52;
        const s1 = u1 * u1 * (3 - 2 * u1);
        pos.set(
          THREE.MathUtils.lerp(pSeat.x, sillX, s1),
          THREE.MathUtils.lerp(pSeat.y, sillY, s1),
          THREE.MathUtils.lerp(pSeat.z, sillZ, s1)
        );
      } else {
        const u2 = (moveU - 0.52) / 0.48;
        const s2 = u2 * u2 * (3 - 2 * u2);
        pos.set(
          THREE.MathUtils.lerp(sillX, exitX, s2),
          THREE.MathUtils.lerp(sillY, exitY, s2),
          THREE.MathUtils.lerp(sillZ, exitZ, s2)
        );
      }
      const yd = Math.atan2(Math.sin(outYaw - car.yaw), Math.cos(outYaw - car.yaw));
      const easeYaw = moveU * moveU * (3 - 2 * moveU);
      return {
        yaw: car.yaw + yd * easeYaw,
        mode: 'exit_car',
        animProgress: moveU,
        done: false,
        exitX,
        exitZ,
      };
    }

    const closeU = THREE.MathUtils.clamp((phaseElapsed - exitEnd) / (totalDur - exitEnd), 0, 1);
    const smoothClose = closeU * closeU * (3 - 2 * closeU);
    car.rig.setDoorOpen(doorSpot.side, 1 - smoothClose);
    pos.set(exitX, exitY, exitZ);
    const done = phaseElapsed >= totalDur;
    if (done) {
      car.rig.setDoorOpen(doorSpot.side, 0);
    }
    return { yaw: outYaw, mode: 'stand', animProgress: 1, done, exitX, exitZ };
  }

  private finishFlashAirportMission() {
    const done = this.activeMission;
    this.clearFlashMissionSequence();

    // Reveal seated Flash at his Admin Headquarters desk (without teleporting the player)
    this.city.adminHq.adminRig.root.visible = true;

    this.activeMission = null;
    this.pendingMission = null;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.beaconCooldown = 3.0;
    this.checkpointGroup.visible = false;

    if (done) {
      const nextCompleted = this.progress.completedMissions.includes(done.id)
        ? this.progress.completedMissions
        : [...this.progress.completedMissions, done.id];
      this.progress = {
        ...this.progress,
        completedMissions: nextCompleted,
        unlockedMissions: computeUnlockedMissions(
          nextCompleted,
          this.progress.unlockedMissions
        ),
      };
    }
    this.refreshBeaconVisibility();

    soundEngine.playMissionComplete();
    if (done) {
      voiceEngine.announceMissionComplete(done.title);
      this.callbacks.onMissionCompleted(done);
    }
  }

  private beginCutscene(payload: CutscenePayload) {
    this.activeCutscene = payload;
    this.cutsceneElapsed = 0;
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.callbacks.onPlayCutscene(payload);
  }

  public finishCutscene() {
    const c = this.activeCutscene;
    this.activeCutscene = null;
    if (!c) return;

    if (c.onFinishAction === 'begin_mission' && this.pendingMission) {
      this.activeMission = this.pendingMission;
      this.pendingMission = null;
      this.missionStepIndex = 0;
      this.missionTimerSec = this.activeMission.timeLimitSec ?? null;
      if (this.activeMission.id === 'm2_mump2p') {
        this.startLevel2CampaignMission(this.activeMission);
        return;
      }
      if (this.activeMission.id === 'm3_theatre') {
        this.startLevel3TheatreMission(this.activeMission);
        return;
      }
      this.updateCheckpointVisual();
      soundEngine.playCheckpoint();
      voiceEngine.playMissionBriefing(this.activeMission.id);
      this.showToast(`Mission Active: ${this.activeMission.title}`);
    } else if (c.onFinishAction === 'advance_step') {
      this.advanceMissionStepImmediate();
    } else if (c.onFinishAction === 'complete_mission' && this.pendingMission) {
      const done = this.pendingMission;
      this.pendingMission = null;
      const nextCompleted = this.progress.completedMissions.includes(done.id)
        ? this.progress.completedMissions
        : [...this.progress.completedMissions, done.id];
      this.progress = {
        ...this.progress,
        completedMissions: nextCompleted,
        unlockedMissions: computeUnlockedMissions(
          nextCompleted,
          this.progress.unlockedMissions
        ),
      };
      if (done.id === 'm5_memory_layer') {
        this.city.finalBeamsGroup.visible = true;
      }
      this.refreshBeaconVisibility();
      voiceEngine.announceMissionComplete(done.title);
      this.callbacks.onMissionCompleted(done);
    }
  }

  private activateRivalChase() {
    this.rivalActive = true;
    this.rivalPos.set(84, 0, -56);
    this.rivalYaw = 0;
    this.rivalWaypointIdx = 1;
    this.rivalFarTimer = 0;
    this.rivalRig.root.position.copy(this.rivalPos);
    this.rivalRig.root.visible = true;
  }

  public completeActivePuzzle() {
    this.modalPaused = false;
    if (!this.activeMission) return;
    const step = this.activeMission.steps[this.missionStepIndex];
    if (step?.triggersCutscene) {
      this.beginCutscene({
        ...step.triggersCutscene,
        onFinishAction: 'advance_step',
      });
    } else {
      this.advanceMissionStepImmediate();
    }
  }

  public abandonMission(silent = false) {
    this.clearFlashMissionSequence();
    this.activeMission = null;
    this.pendingMission = null;
    this.activeCutscene = null;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.rivalActive = false;
    this.rivalRig.root.visible = false;
    this.beaconCooldown = 3.0;
    this.checkpointGroup.visible = false;
    this.refreshBeaconVisibility();
    this.syncCampaignCrowdVisibility();
    if (!silent) {
      this.showToast('Returned to Free Roam — Saved progress kept');
    }
  }

  private failMission(reason: string) {
    if (!this.activeMission) return;
    const id = this.activeMission.id;
    this.clearFlashMissionSequence();
    this.activeMission = null;
    this.pendingMission = null;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.rivalActive = false;
    this.rivalRig.root.visible = false;
    this.beaconCooldown = 3.0;
    this.checkpointGroup.visible = false;
    soundEngine.playDamage();
    voiceEngine.announceMissionFailed(reason);
    this.refreshBeaconVisibility();
    this.syncCampaignCrowdVisibility();
    this.callbacks.onMissionFailed(id, reason);
  }

  public teleportToMissionStart(missionId: MissionId) {
    this.seatedChair = null;
    const mission = MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    this.beaconCooldown = 2.0;
    if (this.activeVehicle) {
      this.activeVehicle.x = mission.startPos.x + 5;
      this.activeVehicle.z = mission.startPos.z + 5;
      this.activeVehicle.speed = 0;
    } else {
      this.playerPos.set(mission.startPos.x + 4, 0, mission.startPos.z + 4);
      this.playerVelY = 0;
    }
    this.showToast(`Fast-traveled to ${mission.districtName}`);
  }

  public teleportToAcademy(insideClassroom = false) {
    this.seatedChair = null;
    if (this.activeVehicle) {
      this.activeVehicle.speed = 0;
      this.activeVehicle = null;
      this.mascot.root.visible = true;
      this.rebuildCameraVehicleOccluders();
    }
    if (insideClassroom) {
      this.playerPos.set(30.0, 0.3, 130.0);
      this.playerYaw = 0;
      this.camYaw = Math.PI;
      this.camPitch = 0.25;
      this.showToast('Entered Optimum Academy Classroom!');
    } else {
      this.playerPos.set(ACADEMY_LOCATION.entranceX, 0.27, ACADEMY_LOCATION.entranceZ - 1.5);
      this.playerYaw = 0;
      this.camYaw = Math.PI;
      this.camPitch = 0.32;
      this.showToast('Arrived at Optimum Academy!');
    }
    this.playerVelY = 0;
    this.playerGrounded = true;
  }

  public teleportToNightclub(inside = false) {
    this.seatedChair = null;
    if (this.activeVehicle) {
      this.activeVehicle.speed = 0;
      this.activeVehicle = null;
      this.mascot.root.visible = true;
      this.rebuildCameraVehicleOccluders();
    }
    if (inside) {
      this.playerPos.set(NIGHTCLUB_LOCATION.centerX, 0.3, 30.0);
      this.playerYaw = 0;
      this.camYaw = Math.PI;
      this.camPitch = 0.22;
      this.showToast('Welcome inside OPTIMUM NIGHTCLUB!');
    } else {
      this.playerPos.set(
        NIGHTCLUB_LOCATION.entranceX,
        0.27,
        NIGHTCLUB_LOCATION.entranceZ - 2.5
      );
      this.playerYaw = 0;
      this.camYaw = Math.PI;
      this.camPitch = 0.3;
      this.showToast('Arrived at OPTIMUM NIGHTCLUB!');
    }
    this.playerVelY = 0;
    this.playerGrounded = true;
  }

  public resetClassroomCamera() {
    this.classroomCamYawOffset = 0;
    this.classroomCamPitchOffset = 0.08;
    this.classroomCamZoom = 2.85;
  }

  public sitAtNearestClassroomSeat(targetSeat?: AcademySeatSpot | null) {
    const seats = this.city.academy.seats;
    if (seats.length === 0) return;
    let best = targetSeat ?? seats[0];
    if (!targetSeat) {
      let bestDist = Infinity;
      for (const s of seats) {
        const d = Math.hypot(s.seatX - this.playerPos.x, s.seatZ - this.playerPos.z);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      // If coming from outside classroom, pick front-center desk (seats[0])
      if (bestDist > 8.5) {
        best = seats[0];
      }
    }
    this.seatedChair = best;
    this.playerPos.set(best.seatX, best.seatY - 0.14, best.seatZ);
    this.playerYaw = best.yaw;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.resetClassroomCamera();
  }

  public standUpFromChair() {
    if (!this.seatedChair) return;
    const seat = this.seatedChair;
    this.seatedChair = null;
    this.academyLessonFocus = null;
    this.playerPos.set(seat.standX, 0.3, seat.standZ);
    this.playerYaw = seat.yaw;
    this.camYaw = Math.PI;
    this.camPitch = 0.24;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.showToast('Stood up — walk closer to Prof. Muriel Médard & Smart Board');
  }

  public getAcademyDemoController(): AcademyDemoController {
    return this.city.academy.demo;
  }

  public setAcademyLessonFocus(
    active: boolean,
    chapterId: AcademyChapterId = 'optimum',
    focusMode: 'lecture' | 'lab' | 'quiz' = 'lecture',
    segmentIdx = 0,
    lang: VoiceLanguage = 'en'
  ) {
    if (!active) {
      this.academyLessonFocus = null;
      this.academyTeacherFocus = 'player';
      return;
    }

    const wasInactive = !this.academyLessonFocus?.active;
    const prevChapter = this.academyLessonFocus?.chapterId;
    const prevSeg = this.academyLessonFocus?.segmentIdx;

    if (wasInactive) {
      if (!this.isInsideAcademyBuilding()) {
        this.teleportToAcademy(true);
      }
      if (!this.seatedChair && this.playerPos.z < 138.5) {
        this.sitAtNearestClassroomSeat();
      } else {
        this.resetClassroomCamera();
      }
    }

    const chapter = ACADEMY_CHAPTERS.find((c) => c.id === chapterId) ?? ACADEMY_CHAPTERS[0];
    const seg = chapter.segments[Math.min(segmentIdx, chapter.segments.length - 1)] ?? chapter.segments[0];
    this.academyTeacherFocus = seg.teacherFocus ?? 'player';

    if (prevChapter !== chapterId || prevSeg !== segmentIdx) {
      this.city.academy.demo.syncToTeachingStep(chapterId, segmentIdx);
    }
    this.city.academy.updateSmartBoard(chapterId, segmentIdx, lang);
    this.academyLessonFocus = { active: true, focusMode, chapterId, segmentIdx };
  }

  public handleAcademyPointerTap(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.academyRaycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hits = this.academyRaycaster.intersectObjects(this.city.academy.demo.interactables, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        const action = cur.userData?.demoAction as string | undefined;
        if (action) {
          this.city.academy.demo.triggerAction(action);
          soundEngine.playCheckpoint();
          return action;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  public setAdminOfficeFocus(active: boolean) {
    const wasActive = this.adminOfficeFocus;
    if (active && !this.isFlashPresentAtAdminDesk()) {
      this.adminOfficeFocus = false;
      return;
    }
    this.adminOfficeFocus = active;
    if (active) {
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.input.sprint = false;
      this.input.jump = false;
    } else if (wasActive) {
      // Smoothly transition back behind player toward the HQ interior follow angle
      this.camYaw = 0;
      this.camPitch = 0.22;
    }
  }

  public bindTheatreVideoElement(video: HTMLVideoElement | null) {
    this.theatreVideoEl = video;
    this.city.theatre.setVideoElement(video);
  }

  public startTheatreMovie() {
    const seq = this.theatreSeq;
    if (!seq || seq.phase !== 'watching_movie') return;
    seq.videoStarted = true;
    seq.videoPaused = false;
    seq.videoEnded = false;
    if (this.theatreVideoEl) {
      if (this.theatreVideoEl.ended) {
        this.theatreVideoEl.currentTime = 0;
      }
      this.theatreVideoEl.play().catch(() => {
        // User gesture playback handled synchronously in overlay controls too
      });
    }
    this.city.theatre.setPresentationState(true, false, false);
    soundEngine.setTheatreFocus(true);
    voiceEngine.stopSpeaking();
    this.showToast('Optimum Presentation Playing — Enjoy the movie with Flash!');
  }

  public pauseTheatreMovie() {
    const seq = this.theatreSeq;
    if (!seq || seq.phase !== 'watching_movie' || !seq.videoStarted || seq.videoEnded) return;
    seq.videoPaused = true;
    this.theatreVideoEl?.pause();
    this.city.theatre.setPresentationState(false, true, false);
    soundEngine.setTheatreFocus(false);
    this.showToast('Movie Paused');
  }

  public resumeTheatreMovie() {
    const seq = this.theatreSeq;
    if (!seq || seq.phase !== 'watching_movie' || !seq.videoStarted || seq.videoEnded) return;
    seq.videoPaused = false;
    this.theatreVideoEl?.play().catch(() => {
      // Handled synchronously via click button
    });
    this.city.theatre.setPresentationState(true, false, false);
    soundEngine.setTheatreFocus(true);
    voiceEngine.stopSpeaking();
    this.showToast('Resuming Optimum Presentation');
  }

  public replayTheatreMovie() {
    const seq = this.theatreSeq;
    if (!seq || (seq.phase !== 'watching_movie' && seq.phase !== 'post_reaction')) return;
    seq.phase = 'watching_movie';
    seq.phaseElapsed = 0;
    seq.videoStarted = true;
    seq.videoPaused = false;
    seq.videoEnded = false;
    this.missionStepIndex = 6;
    if (this.theatreVideoEl) {
      this.theatreVideoEl.currentTime = 0;
      this.theatreVideoEl.play().catch(() => {
        // Handled synchronously via click button
      });
    }
    this.city.theatre.setPresentationState(true, false, false);
    soundEngine.setTheatreFocus(true);
    voiceEngine.stopSpeaking();
    this.showToast('Replaying Optimum Presentation');
  }

  public seekTheatreMovie(timeSec: number) {
    const seq = this.theatreSeq;
    if (!seq || (seq.phase !== 'watching_movie' && seq.phase !== 'post_reaction')) return;
    const dur =
      this.theatreVideoEl && Number.isFinite(this.theatreVideoEl.duration)
        ? this.theatreVideoEl.duration
        : 296;
    const clamped = THREE.MathUtils.clamp(timeSec, 0, Math.max(0, dur));
    if (this.theatreVideoEl) {
      this.theatreVideoEl.currentTime = clamped;
    }
    if ((seq.phase === 'post_reaction' || seq.videoEnded) && clamped < Math.max(0, dur - 0.35)) {
      seq.phase = 'watching_movie';
      seq.phaseElapsed = 0;
      seq.videoEnded = false;
      seq.videoStarted = true;
      seq.videoPaused = this.theatreVideoEl ? this.theatreVideoEl.paused : true;
      this.missionStepIndex = 6;
      voiceEngine.stopSpeaking();
    } else if (!seq.videoStarted) {
      seq.videoStarted = true;
      seq.videoPaused = this.theatreVideoEl ? this.theatreVideoEl.paused : true;
    }
    const isPlaying =
      seq.phase === 'watching_movie' && seq.videoStarted && !seq.videoPaused && !seq.videoEnded;
    this.city.theatre.setPresentationState(isPlaying, seq.videoPaused, seq.videoEnded);
    soundEngine.setTheatreFocus(isPlaying);
  }

  public skipTheatreMovie(deltaSec: number) {
    const cur = this.theatreVideoEl?.currentTime ?? 0;
    const dur =
      this.theatreVideoEl && Number.isFinite(this.theatreVideoEl.duration)
        ? this.theatreVideoEl.duration
        : 296;
    const target = THREE.MathUtils.clamp(cur + deltaSec, 0, Math.max(0, dur - 0.25));
    this.seekTheatreMovie(target);
  }

  public notifyTheatreVideoEnded() {
    const seq = this.theatreSeq;
    if (!seq || seq.phase !== 'watching_movie' || !seq.videoStarted) return;
    seq.videoPaused = false;
    seq.videoEnded = true;
    seq.phase = 'post_reaction';
    seq.phaseElapsed = 0;
    seq.dialogueStage = 0;
    this.missionStepIndex = 7;
    this.city.theatre.setPresentationState(false, false, true);
    soundEngine.setTheatreFocus(false);
    voiceEngine.speak(
      'Flash',
      'What a presentation! Random Linear Network Coding and high-speed data propagation are transforming blockchain scalability. Great watching it together, Agent!',
      'admin',
      '#38bdf8'
    );
    this.showToast('Presentation Complete — Listen to Flash!');
  }

  public teleportToTheatre() {
    this.seatedChair = null;
    this.academyLessonFocus = null;
    this.adminOfficeFocus = false;
    if (this.activeVehicle) {
      this.activeVehicle.x = THEATRE_LOCATION.dropoffX;
      this.activeVehicle.z = THEATRE_LOCATION.dropoffZ;
      this.activeVehicle.yaw = Math.PI;
      this.activeVehicle.speed = 0;
      this.activeVehicle.rig.root.position.set(
        THEATRE_LOCATION.dropoffX,
        this.getGroundHeightAt(THEATRE_LOCATION.dropoffX, THEATRE_LOCATION.dropoffZ),
        THEATRE_LOCATION.dropoffZ
      );
      this.activeVehicle.rig.root.rotation.y = Math.PI;
      this.playerPos.set(
        THEATRE_LOCATION.dropoffX,
        this.getGroundHeightAt(THEATRE_LOCATION.dropoffX, THEATRE_LOCATION.dropoffZ),
        THEATRE_LOCATION.dropoffZ
      );
      this.playerYaw = Math.PI;
    } else {
      this.playerPos.set(
        THEATRE_LOCATION.dropoffX,
        this.getGroundHeightAt(THEATRE_LOCATION.dropoffX, THEATRE_LOCATION.dropoffZ),
        THEATRE_LOCATION.dropoffZ
      );
      this.playerYaw = Math.PI;
    }
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.showToast('Arrived at OPTIMUM THEATRE!');
  }

  public teleportToAdminHq(inside = false) {
    this.seatedChair = null;
    this.academyLessonFocus = null;
    this.adminOfficeFocus = false;
    if (this.activeVehicle) {
      this.activeVehicle.speed = 0;
      this.activeVehicle = null;
      this.mascot.root.visible = true;
      this.rebuildCameraVehicleOccluders();
    }
    if (inside) {
      this.playerPos.set(0, 0.41, -1.6);
      this.playerYaw = Math.PI;
      this.camYaw = 0;
      this.camPitch = 0.18;
      this.showToast('Entered Admin Headquarters!');
    } else {
      this.playerPos.set(0, 0.4, 13.5);
      this.playerYaw = Math.PI;
      this.camYaw = 0;
      this.camPitch = 0.24;
      this.showToast('Arrived at Admin Headquarters Entrance!');
    }
    this.playerVelY = 0;
    this.playerGrounded = true;
  }

  public teleportToAirport() {
    this.seatedChair = null;
    this.academyLessonFocus = null;
    this.adminOfficeFocus = false;
    if (this.activeVehicle) {
      this.activeVehicle.x = 216;
      this.activeVehicle.z = 0;
      this.activeVehicle.yaw = Math.PI / 2;
      this.activeVehicle.speed = 0;
      this.activeVehicle.rig.root.position.set(216, 0, 0);
      this.activeVehicle.rig.root.rotation.y = Math.PI / 2;
      this.playerPos.set(216, 0, 0);
      this.playerYaw = Math.PI / 2;
    } else {
      this.playerPos.set(222, 0.18, 2.5);
      this.playerYaw = Math.PI / 2;
    }
    this.camYaw = -Math.PI / 2;
    this.camPitch = 0.26;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.showToast('Arrived at Optimum International Airport!');
  }

  public launchAdminChallenge(eventId: string) {
    const def = CITY_EVENTS.find((e) => e.id === eventId) ?? CITY_EVENTS[0];
    if (!def) return;
    if (this.activeMission) {
      this.abandonMission();
    }
    this.clearCurrentCityEvent();
    this.clearCustomDestination();

    const safeStart = this.resolveCircleColliders(def.startPos.x, def.startPos.z, 1.25);
    const startX = safeStart[0];
    const startZ = safeStart[1];
    const groundY = this.getGroundHeightAt(startX, startZ);

    if (def.npc) {
      const rig = buildCitizenNpc(
        {
          archetype: def.npc.archetype,
          jacketColor: def.npc.jacketColor,
          pantsColor: 0x0f172a,
          skinColor: 0xd6b092,
          hairColor: 0x1e293b,
          accentColor: parseInt(def.accentColor.replace('#', ''), 16) || 0xf59e0b,
          hasBackpack: def.npc.archetype === 'courier' || def.npc.archetype === 'student',
          hasVisor: def.npc.archetype === 'engineer',
          hasHolopad: def.npc.archetype === 'engineer',
        },
        this.textures
      );
      rig.group.position.set(startX, groundY, startZ);
      rig.group.rotation.y = def.npc.yaw;
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: def.accentColor,
          emissive: def.accentColor,
          emissiveIntensity: 1.5,
        })
      );
      marker.position.y = 2.48;
      rig.group.add(marker);
      this.scene.add(rig.group);
      this.eventNpcRig = rig;
      this.eventNpcMarker = marker;
    }

    this.currentCityEvent = {
      def,
      status: 'active',
      stepIdx: 0,
      timerSec: def.timeLimitSec,
      availableAge: 0,
      startX,
      startZ,
      stepX: startX,
      stepZ: startZ,
    };
    this.resolveEventStepPosition(this.currentCityEvent, 0);
    this.syncEventBeaconVisual();
    soundEngine.playCheckpoint();
    const firstStep = def.steps[0];
    this.showToast(`Admin Challenge Started: ${def.title} (${def.timeLimitSec}s) — ${firstStep?.label ?? ''}`);
  }

  public isInsideAcademyBuilding(x = this.playerPos.x, z = this.playerPos.z): boolean {
    const b = this.city.academy.bounds;
    return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  }

  public isInsideNightclubBuilding(x = this.playerPos.x, z = this.playerPos.z): boolean {
    const b = this.city.nightclub.bounds;
    return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  }

  public isInsideAdminHq(x = this.playerPos.x, z = this.playerPos.z): boolean {
    const b = this.city.adminHq.bounds;
    return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  }

  public isInsideTheatreBuilding(x = this.playerPos.x, z = this.playerPos.z): boolean {
    const b = this.city.theatre.bounds;
    return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  }

  public isPlayerIndoors(
    x = this.playerPos.x,
    y = this.playerPos.y,
    z = this.playerPos.z
  ): boolean {
    const b = this.city.academy.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && y < 11.45) {
      return true;
    }
    const nb = this.city.nightclub.bounds;
    if (x >= nb.minX && x <= nb.maxX && z >= nb.minZ && z <= nb.maxZ && y < 9.5) {
      return true;
    }
    const hb = this.city.adminHq.bounds;
    if (x >= hb.minX && x <= hb.maxX && z >= hb.minZ && z <= hb.maxZ && y < 8.4) {
      return true;
    }
    const tb = this.city.theatre.bounds;
    if (x >= tb.minX && x <= tb.maxX && z >= tb.minZ && z <= tb.maxZ && y < 12.6) {
      return true;
    }
    return x >= 233.8 && x <= 254.4 && Math.abs(z) <= 32.2 && y < 8.8;
  }

  public isPlayerUnderCover(
    x = this.playerPos.x,
    y = this.playerPos.y,
    z = this.playerPos.z
  ): boolean {
    const shelters = this.city.weatherShelters;
    for (let i = 0; i < shelters.length; i++) {
      const s = shelters[i];
      if (
        s.isEnterable &&
        x >= s.minX &&
        x <= s.maxX &&
        z >= s.minZ &&
        z <= s.maxZ &&
        y < s.roofY - 0.15
      ) {
        return true;
      }
    }
    return false;
  }

  public toggleDayNight() {
    this.autoCycle = false;
    this.dayTime = this.isNightNow() ? 0.28 : 0.78;
    this.applyDayNightVisuals();
    this.showToast(this.isNightNow() ? 'Night Mode Activated' : 'Daylight Mode Activated');
  }

  public setGameplayActive(active: boolean) {
    this.gameplayStarted = active;
    if (active) {
      this.clock.getDelta();
      this.autoOptAccum = 0;
      this.autoOptFrames = 0;
    }
  }

  public abandonCityEvent() {
    if (!this.currentCityEvent) return;
    const wasActive = this.currentCityEvent.status === 'active';
    this.clearCurrentCityEvent();
    this.cityEventCooldown = 20;
    if (wasActive) {
      this.showToast('City Event cancelled. Returning to Free Roam.');
    }
  }

  public focusCityEventGps() {
    if (!this.currentCityEvent) return;
    const tx =
      this.currentCityEvent.status === 'active'
        ? this.currentCityEvent.stepX
        : this.currentCityEvent.startX;
    const tz =
      this.currentCityEvent.status === 'active'
        ? this.currentCityEvent.stepZ
        : this.currentCityEvent.startZ;
    this.setCustomDestination(
      tx,
      tz,
      this.currentCityEvent.def.title,
      this.currentCityEvent.def.accentColor
    );
  }

  private clearCurrentCityEvent() {
    this.currentCityEvent = null;
    this.eventGroup.visible = false;
    if (this.eventNpcRig) {
      this.scene.remove(this.eventNpcRig.group);
      if (this.eventNpcMarker) {
        this.eventNpcMarker.geometry.dispose();
        (this.eventNpcMarker.material as THREE.Material).dispose();
      }
      this.eventNpcRig = null;
      this.eventNpcMarker = null;
    }
  }

  private spawnNextCityEvent() {
    if (this.currentCityEvent) return;
    // Filter out recently completed/shown events and avoid same district back-to-back
    let candidates = CITY_EVENTS.filter(
      (e) =>
        !this.recentEventIds.includes(e.id) &&
        e.district !== this.lastEventDistrict
    );
    if (candidates.length === 0) {
      candidates = CITY_EVENTS.filter((e) => e.id !== this.recentEventIds[this.recentEventIds.length - 1]);
    }
    if (candidates.length === 0) candidates = CITY_EVENTS;

    const def = candidates[Math.floor(Math.random() * candidates.length)];
    this.recentEventIds.push(def.id);
    if (this.recentEventIds.length > 4) this.recentEventIds.shift();
    this.lastEventDistrict = def.district;

    const safeStart = this.resolveCircleColliders(def.startPos.x, def.startPos.z, 1.25);
    const startX = safeStart[0];
    const startZ = safeStart[1];
    const groundY = this.getGroundHeightAt(startX, startZ);

    if (def.npc) {
      const rig = buildCitizenNpc(
        {
          archetype: def.npc.archetype,
          jacketColor: def.npc.jacketColor,
          pantsColor: 0x0f172a,
          skinColor: 0xd6b092,
          hairColor: 0x1e293b,
          accentColor: parseInt(def.accentColor.replace('#', ''), 16) || 0xf59e0b,
          hasBackpack: def.npc.archetype === 'courier' || def.npc.archetype === 'student',
          hasVisor: def.npc.archetype === 'engineer',
          hasHolopad: def.npc.archetype === 'engineer',
        },
        this.textures
      );
      rig.group.position.set(startX, groundY, startZ);
      rig.group.rotation.y = def.npc.yaw;

      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: def.accentColor,
          emissive: def.accentColor,
          emissiveIntensity: 1.5,
        })
      );
      marker.position.y = 2.48;
      rig.group.add(marker);

      this.scene.add(rig.group);
      this.eventNpcRig = rig;
      this.eventNpcMarker = marker;
    }

    this.currentCityEvent = {
      def,
      status: 'available',
      stepIdx: 0,
      timerSec: def.timeLimitSec,
      availableAge: 0,
      startX,
      startZ,
      stepX: startX,
      stepZ: startZ,
    };

    this.syncEventBeaconVisual();
    this.showToast(`City Dispatch (${def.districtName}): ${def.title}`);
  }

  private syncEventBeaconVisual() {
    if (!this.currentCityEvent) {
      this.eventGroup.visible = false;
      return;
    }
    const ev = this.currentCityEvent;
    const tx = ev.status === 'active' ? ev.stepX : ev.startX;
    const tz = ev.status === 'active' ? ev.stepZ : ev.startZ;
    const ty = this.getGroundHeightAt(tx, tz);
    this.eventGroup.visible = true;
    this.eventGroup.position.set(tx, ty, tz);

    this._tmpColor.set(ev.def.accentColor);
    (this.eventRing.material as THREE.MeshBasicMaterial).color.copy(this._tmpColor);
    (this.eventBeam.material as THREE.MeshBasicMaterial).color.copy(this._tmpColor);
    const coreMat = this.eventCore.material as THREE.MeshStandardMaterial;
    coreMat.color.copy(this._tmpColor);
    coreMat.emissive.copy(this._tmpColor);
  }

  private resolveEventStepPosition(ev: NonNullable<GameEngine['currentCityEvent']>, idx: number) {
    const step = ev.def.steps[idx];
    if (!step) return;
    // If step is right on the event NPC return spot, keep exact startX/startZ
    if (Math.hypot(step.x - ev.def.startPos.x, step.z - ev.def.startPos.z) < 1.5) {
      ev.stepX = ev.startX;
      ev.stepZ = ev.startZ;
    } else {
      const safe = this.resolveCircleColliders(step.x, step.z, 1.15);
      ev.stepX = safe[0];
      ev.stepZ = safe[1];
    }
  }

  private acceptCityEvent() {
    if (!this.currentCityEvent || this.currentCityEvent.status === 'active') return;
    const ev = this.currentCityEvent;
    ev.status = 'active';
    ev.stepIdx = 0;
    ev.timerSec = ev.def.timeLimitSec;
    this.resolveEventStepPosition(ev, 0);
    this.syncEventBeaconVisual();
    soundEngine.playCheckpoint();
    const firstStep = ev.def.steps[0];
    this.showToast(`${ev.def.title} Started (${ev.def.timeLimitSec}s): ${firstStep?.label ?? ''}`);
  }

  private advanceCityEventStep() {
    if (!this.currentCityEvent || this.currentCityEvent.status !== 'active') return;
    const ev = this.currentCityEvent;
    ev.stepIdx += 1;

    if (ev.stepIdx >= ev.def.steps.length) {
      const { title, xpReward, coinsReward } = ev.def;
      this.clearCurrentCityEvent();
      this.cityEventCooldown = 26 + Math.random() * 14;
      soundEngine.playMissionComplete();
      this.callbacks.onCityEventCompleted?.(title, xpReward, coinsReward);
      this.showToast(`${title} Complete! +${xpReward} XP · +${coinsReward} Coins`);
      return;
    }

    this.resolveEventStepPosition(ev, ev.stepIdx);
    this.syncEventBeaconVisual();
    soundEngine.playCheckpoint();
    const nextStep = ev.def.steps[ev.stepIdx];
    this.showToast(`Event Step ${ev.stepIdx + 1}/${ev.def.steps.length}: ${nextStep.label}`);
  }

  public setFinalCinematic(active: boolean) {
    this.cinematicMode = active;
    this.city.finalBeamsGroup.visible =
      active || this.progress.completedMissions.includes('m5_memory_layer');
  }

  public showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 3.2;
  }

  private isNightNow(): boolean {
    return this.dayTime > 0.56 || this.dayTime < 0.08;
  }

  private applyDayNightVisuals() {
    const sunAngle = this.dayTime * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    _sunDirVec.set(sunX * 0.85, Math.max(-0.25, sunY), 0.45).normalize();

    const snapX = Math.round(this.playerPos.x / 4) * 4;
    const snapZ = Math.round(this.playerPos.z / 4) * 4;
    this.sunLight.position.set(
      snapX + sunX * 110,
      Math.max(18, sunY * 120 + 25),
      snapZ + 65
    );
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    const dayFactor = THREE.MathUtils.clamp((sunY + 0.25) / 0.9, 0, 1);
    const duskFactor = THREE.MathUtils.clamp(1 - Math.abs(sunY) * 3.5, 0, 1);
    const indoorDamp = 1 - this.indoorShelterFactor * 0.86;
    const rainMix = this.weatherRainLevel * indoorDamp;
    const snowMix = this.weatherSnowLevel * indoorDamp;
    const overcastMix = Math.min(1, rainMix + snowMix * 0.65);

    _skyColor.copy(_nightBg).lerp(_dayBg, dayFactor).lerp(_duskBg, duskFactor * 0.65);
    _skyColor.lerp(_rainBg, rainMix * 0.55);
    _skyColor.lerp(_snowBg, snowMix * 0.45);
    (this.scene.background as THREE.Color).copy(_skyColor);
    (this.scene.fog as THREE.FogExp2).color.copy(_skyColor);
    const baseFog = THREE.MathUtils.lerp(0.0046, 0.0026, dayFactor);
    const qFogBoost = this.graphicsQuality === 'low' ? 0.0012 : 0;
    (this.scene.fog as THREE.FogExp2).density =
      baseFog + rainMix * 0.0024 + snowMix * 0.002 + qFogBoost;

    this.sunLight.intensity =
      THREE.MathUtils.lerp(0.55, 2.05, dayFactor) * (1 - overcastMix * 0.42);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.46, 0.92, dayFactor);

    const nightGlow = Math.max(1 - dayFactor, overcastMix * 0.32);
    this.city.windowMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.24, 1.12, nightGlow);
    this.city.lampBulbMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.22, 1.95, nightGlow);
    this.city.lampPoolMat.opacity =
      THREE.MathUtils.lerp(0, 0.56, nightGlow) * (this.graphicsQuality === 'low' ? 0.6 : 1);
    this.city.lampPoolInst.visible = this.city.lampPoolMat.opacity > 0.02;

    // Wet reflective outdoor asphalt during rain & active puddles
    const wetRoadFactor = Math.max(this.weatherRainLevel, this.puddleLevel);
    this.city.asphaltMaterial.roughness = THREE.MathUtils.lerp(0.85, 0.19, wetRoadFactor);
    this.city.asphaltMaterial.metalness = THREE.MathUtils.lerp(0.18, 0.46, wetRoadFactor);

    if (this.skyUniforms) {
      this.skyUniforms.uSunDir.value.copy(_sunDirVec);
      this.skyUniforms.uDayFactor.value = dayFactor;
      this.skyUniforms.uDuskFactor.value = duskFactor;
      this.skyUniforms.uOvercast.value = Math.min(
        1,
        this.weatherRainLevel + this.weatherSnowLevel * 0.6
      );
    }
  }

  private isCampaignStageFocusActive(): boolean {
    if (this.activeMission?.id !== 'm2_mump2p' || !this.campaignSeq) {
      return false;
    }
    const phase = this.campaignSeq.phase;
    return (
      phase === 'walk_to_stage' ||
      phase === 'stage_speech' ||
      phase === 'finale_cheer'
    );
  }

  private isTheatreAuditoriumFocusActive(): boolean {
    if (this.isInsideTheatreBuilding()) {
      return true;
    }
    if (this.theatreSeq) {
      const p = this.theatreSeq.phase;
      if (p === 'watching_movie' || p === 'post_reaction') {
        return true;
      }
    }
    return false;
  }

  private updateCheckpointVisual() {
    if (!this.activeMission || this.isCampaignStageFocusActive() || this.isTheatreAuditoriumFocusActive()) {
      this.checkpointGroup.visible = false;
      return;
    }
    const step = this.activeMission.steps[this.missionStepIndex];
    if (!step) {
      this.checkpointGroup.visible = false;
      return;
    }
    this.checkpointGroup.visible = true;
    if (step.isChaseIntercept && this.rivalActive) {
      this.checkpointGroup.position.set(this.rivalPos.x, 0, this.rivalPos.z);
    } else {
      const wp = this.getActiveWaypoint();
      const tx = wp?.x ?? step.x;
      const tz = wp?.z ?? step.z;
      const gy = this.getGroundHeightAt(tx, tz);
      this.checkpointGroup.position.set(tx, gy, tz);
    }
    this._tmpColor.set(this.activeMission.accentColor);
    (this.checkpointRing.material as THREE.MeshBasicMaterial).color.copy(this._tmpColor);
    const coreMat = this.checkpointCore.material as THREE.MeshStandardMaterial;
    coreMat.color.copy(this._tmpColor);
    coreMat.emissive.copy(this._tmpColor);
  }

  private getGroundHeightAt(x: number, z: number): number {
    if (this.isInsideAdminHq(x, z)) {
      return this.city.adminHq.getFloorHeight(x, z);
    }
    if (x >= 234 && x <= 254.5 && Math.abs(z) <= 32.5) return 0.22;
    if (x >= 225.8 && x < 234 && Math.abs(z) <= 34.5) return 0.18;
    if (x >= 294 && x <= 318 && Math.abs(z) <= 118.5) return 0.04;
    if (
      (x >= 250 && x <= 294 && Math.abs(z) <= 116.5) ||
      (x >= 204 && x < 226 && Math.abs(z) <= 12.5) ||
      (x >= 212 && x <= 226 && z >= -22.5 && z <= -10)
    ) {
      return 0.02;
    }
    if (Math.hypot(x, z) <= 28.5) return 0.4;
    if (Math.abs(x - 42) <= 26 && Math.abs(z - 126) <= 26) {
      return this.city.academy.getFloorHeight(x, z, this.playerPos.y);
    }
    if (Math.abs(x + 42) <= 26 && Math.abs(z - 126) <= 26) {
      // Campaign Stage Deck (-51.1..-32.9, z: 138.2..146.8)
      if (x >= -51.1 && x <= -32.9 && z >= 138.2 && z <= 146.8) {
        return 1.35;
      }
      // Front Center VIP Stairs ramp (z: 134.9 -> 138.2)
      if (x >= -44.2 && x <= -39.8 && z >= 134.9 && z < 138.2) {
        const stairT = THREE.MathUtils.clamp((z - 134.9) / (138.2 - 134.9), 0, 1);
        return THREE.MathUtils.lerp(0.27, 1.35, stairT);
      }
      return 0.27;
    }
    const nb = this.city.nightclub.bounds;
    if (x >= nb.minX - 0.5 && x <= nb.maxX + 0.5 && z >= nb.minZ - 0.5 && z <= nb.maxZ + 0.5) {
      return this.city.nightclub.getFloorHeight(x, z);
    }
    if (this.isInsideTheatreBuilding(x, z)) {
      return this.city.theatre.getFloorHeight(x, z, this.playerPos.y);
    }
    const blocks = [-126, -42, 42, 126];
    for (const bx of blocks) {
      if (Math.abs(x - bx) <= 31) {
        for (const bz of blocks) {
          if (Math.abs(z - bz) <= 31) return 0.19;
        }
      }
    }
    return 0;
  }

  private resolveVehicleObb(
    cx: number,
    cz: number,
    radius: number,
    vx: number,
    vz: number,
    vyaw: number,
    halfW: number,
    halfL: number
  ): { x: number; z: number; hit: boolean } {
    const cosY = Math.cos(vyaw);
    const sinY = Math.sin(vyaw);
    const dx = cx - vx;
    const dz = cz - vz;

    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    const clampedX = THREE.MathUtils.clamp(lx, -halfW, halfW);
    const clampedZ = THREE.MathUtils.clamp(lz, -halfL, halfL);

    const diffX = lx - clampedX;
    const diffZ = lz - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq >= radius * radius) {
      this._obbRes.x = cx;
      this._obbRes.z = cz;
      this._obbRes.hit = false;
      return this._obbRes;
    }

    let pushLx = 0;
    let pushLz = 0;
    if (distSq > 0.00001) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pushLx = (diffX / dist) * push;
      pushLz = (diffZ / dist) * push;
    } else {
      const dLeft = Math.abs(lx + halfW);
      const dRight = Math.abs(halfW - lx);
      const dBack = Math.abs(lz + halfL);
      const dFront = Math.abs(halfL - lz);
      const minD = Math.min(dLeft, dRight, dBack, dFront);
      if (minD === dLeft) pushLx = -(halfW + radius + lx);
      else if (minD === dRight) pushLx = halfW + radius - lx;
      else if (minD === dBack) pushLz = -(halfL + radius + lz);
      else pushLz = halfL + radius - lz;
    }

    const worldPushX = pushLx * cosY + pushLz * sinY;
    const worldPushZ = -pushLx * sinY + pushLz * cosY;
    this._obbRes.x = cx + worldPushX;
    this._obbRes.z = cz + worldPushZ;
    this._obbRes.hit = true;
    return this._obbRes;
  }

  private buildColliderGrid() {
    const colliders = this.city.colliders;
    this.colliderGrid.clear();
    this.colliderSeen = new Uint32Array(colliders.length);
    const cs = this.colCellSize;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const cx0 = Math.floor(c.minX / cs);
      const cx1 = Math.floor(c.maxX / cs);
      const cz0 = Math.floor(c.minZ / cs);
      const cz1 = Math.floor(c.maxZ / cs);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const key = ((cx + 512) << 10) | (cz + 512);
          let list = this.colliderGrid.get(key);
          if (!list) {
            list = [];
            this.colliderGrid.set(key, list);
          }
          list.push(i);
        }
      }
    }
  }

  private resolveCircleColliders(
    x: number,
    z: number,
    radius: number,
    isVehicle = false,
    entityY?: number
  ): [number, number] {
    let rz = THREE.MathUtils.clamp(z, -CITY_HALF_EXTENT + 2.2, CITY_HALF_EXTENT - 2.2);
    const maxEastX = Math.abs(rz) <= 120 ? 341.0 : CITY_HALF_EXTENT - 2.2;
    let rx = THREE.MathUtils.clamp(x, -CITY_HALF_EXTENT + 2.2, maxEastX);

    const colliders = this.city.colliders;
    const rSq = radius * radius;
    const cs = this.colCellSize;
    const cx0 = Math.floor((rx - radius - 1.5) / cs);
    const cx1 = Math.floor((rx + radius + 1.5) / cs);
    const cz0 = Math.floor((rz - radius - 1.5) / cs);
    const cz1 = Math.floor((rz + radius + 1.5) / cs);
    let qId = ++this.colliderQueryId;
    if (qId > 0x7ffffff0) {
      this.colliderSeen.fill(0);
      this.colliderQueryId = 1;
      qId = 1;
    }

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.colliderGrid.get(((cx + 512) << 10) | (cz + 512));
        if (!list) continue;
        for (let li = 0; li < list.length; li++) {
          const idx = list[li];
          if (this.colliderSeen[idx] === qId) continue;
          this.colliderSeen[idx] = qId;
          const c: BoxCollider = colliders[idx];
          if (c.vehiclesOnly && !isVehicle) continue;
          if (!isVehicle && entityY !== undefined && c.maxY > 0 && entityY >= c.maxY - 0.08) {
            continue;
          }
          if (rx + radius < c.minX || rx - radius > c.maxX || rz + radius < c.minZ || rz - radius > c.maxZ) {
            continue;
          }
          const closestX = rx < c.minX ? c.minX : rx > c.maxX ? c.maxX : rx;
          const closestZ = rz < c.minZ ? c.minZ : rz > c.maxZ ? c.maxZ : rz;
          const dx = rx - closestX;
          const dz = rz - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < rSq) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const push = radius - dist;
              rx += (dx / dist) * push;
              rz += (dz / dist) * push;
            } else {
              const dLeft = Math.abs(rx - c.minX);
              const dRight = Math.abs(c.maxX - rx);
              const dTop = Math.abs(rz - c.minZ);
              const dBottom = Math.abs(c.maxZ - rz);
              const minD = Math.min(dLeft, dRight, dTop, dBottom);
              if (minD === dLeft) rx = c.minX - radius;
              else if (minD === dRight) rx = c.maxX + radius;
              else if (minD === dTop) rz = c.minZ - radius;
              else rz = c.maxZ + radius;
            }
          }
        }
      }
    }
    this._circleRes[0] = rx;
    this._circleRes[1] = rz;
    return this._circleRes;
  }

  private resolveOnFootCollisions(
    x: number,
    z: number,
    radius = 0.56
  ): { x: number; z: number; hitTraffic: boolean } {
    let rx = x;
    let rz = z;
    let hitTraffic = false;

    for (let pass = 0; pass < 2; pass++) {
      const circ = this.resolveCircleColliders(rx, rz, radius, false, this.playerPos.y);
      rx = circ[0];
      rz = circ[1];

      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (v === this.activeVehicle) continue;
        if (Math.abs(rx - v.x) > 6.5 || Math.abs(rz - v.z) > 6.5) continue;
        const res = this.resolveVehicleObb(
          rx,
          rz,
          radius,
          v.x,
          v.z,
          v.yaw,
          v.rig.halfWidth + 0.06,
          v.rig.halfLength + 0.06
        );
        rx = res.x;
        rz = res.z;
      }

      if (this.rivalActive) {
        const res = this.resolveVehicleObb(
          rx,
          rz,
          radius,
          this.rivalPos.x,
          this.rivalPos.z,
          this.rivalYaw,
          this.rivalRig.halfWidth + 0.06,
          this.rivalRig.halfLength + 0.06
        );
        rx = res.x;
        rz = res.z;
      }

      for (let i = 0; i < this.traffic.length; i++) {
        const t = this.traffic[i];
        const tx = t.axis === 'x' ? t.pos : t.laneCoord;
        const tz = t.axis === 'x' ? t.laneCoord : t.pos;
        if (Math.abs(rx - tx) > 6.5 || Math.abs(rz - tz) > 6.5) continue;
        const tYaw = t.mesh.rotation.y;
        const res = this.resolveVehicleObb(
          rx,
          rz,
          radius,
          tx,
          tz,
          tYaw,
          t.halfWidth + 0.06,
          t.halfLength + 0.06
        );
        if (res.hit) {
          rx = res.x;
          rz = res.z;
          hitTraffic = true;
        }
      }

      for (let i = 0; i < MISSIONS.length; i++) {
        const m = MISSIONS[i];
        const dx = rx - m.npcPos.x;
        const dz = rz - m.npcPos.z;
        if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue;
        const dist = Math.hypot(dx, dz);
        const minD = radius + 0.45;
        if (dist < minD) {
          const push = minD - dist;
          if (dist > 0.001) {
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rx += minD;
          }
        }
      }

      for (let i = 0; i < this.pedestrians.length; i++) {
        const p = this.pedestrians[i];
        const dx = rx - p.x;
        const dz = rz - p.z;
        if (Math.abs(dx) > 1.4 || Math.abs(dz) > 1.4) continue;
        const dist = Math.hypot(dx, dz);
        const minD = radius + 0.36;
        if (dist < minD) {
          const push = minD - dist;
          if (dist > 0.001) {
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rx += minD;
          }
        }
      }
    }

    this._footColRes.x = rx;
    this._footColRes.z = rz;
    this._footColRes.hitTraffic = hitTraffic;
    return this._footColRes;
  }

  private resolveDrivingVehicleCollisions(
    v: ParkedVehicle,
    nextX: number,
    nextZ: number
  ): { x: number; z: number; collided: boolean; impactStrength: number; normalX: number; normalZ: number } {
    let rx = nextX;
    let rz = nextZ;
    let collided = false;
    let impactStrength = 0;

    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    const sampleR = v.rig.halfWidth + 0.08;
    const hl = v.rig.halfLength * 0.56;

    for (let pass = 0; pass < 2; pass++) {
      for (let oi = 0; oi < 3; oi++) {
        const off = oi === 0 ? -hl : oi === 1 ? 0 : hl;
        const sx = rx + sinY * off;
        const sz = rz + cosY * off;
        const circ = this.resolveCircleColliders(sx, sz, sampleR, true);
        const dx = circ[0] - sx;
        const dz = circ[1] - sz;
        if (Math.abs(dx) > 0.001 || Math.abs(dz) > 0.001) {
          rx += dx;
          rz += dz;
          collided = true;
          impactStrength = Math.max(impactStrength, Math.hypot(dx, dz) * 3 + Math.abs(v.speed) / 32);
        }
      }

      for (let i = 0; i < this.vehicles.length; i++) {
        const other = this.vehicles[i];
        if (other === v) continue;
        for (let oi = 0; oi < 3; oi++) {
          const off = oi === 0 ? -hl : oi === 1 ? 0 : hl;
          const sx = rx + sinY * off;
          const sz = rz + cosY * off;
          const res = this.resolveVehicleObb(
            sx,
            sz,
            sampleR,
            other.x,
            other.z,
            other.yaw,
            other.rig.halfWidth,
            other.rig.halfLength
          );
          if (res.hit) {
            const pushX = res.x - sx;
            const pushZ = res.z - sz;
            rx += pushX * 0.85;
            rz += pushZ * 0.85;
            const oCirc = this.resolveCircleColliders(
              other.x - pushX * 0.25,
              other.z - pushZ * 0.25,
              other.rig.halfWidth + 0.1,
              true
            );
            other.x = oCirc[0];
            other.z = oCirc[1];
            other.rig.root.position.set(other.x, this.getGroundHeightAt(other.x, other.z), other.z);
            collided = true;
            impactStrength = Math.max(impactStrength, Math.abs(v.speed) / 28);
          }
        }
      }

      for (let i = 0; i < this.traffic.length; i++) {
        const t = this.traffic[i];
        const tx = t.axis === 'x' ? t.pos : t.laneCoord;
        const tz = t.axis === 'x' ? t.laneCoord : t.pos;
        const tYaw = t.mesh.rotation.y;
        for (let oi = 0; oi < 3; oi++) {
          const off = oi === 0 ? -hl : oi === 1 ? 0 : hl;
          const sx = rx + sinY * off;
          const sz = rz + cosY * off;
          const res = this.resolveVehicleObb(sx, sz, sampleR, tx, tz, tYaw, t.halfWidth, t.halfLength);
          if (res.hit) {
            rx += res.x - sx;
            rz += res.z - sz;
            t.stopTimer = 1.6;
            t.currentSpeed = 0;
            collided = true;
            impactStrength = Math.max(impactStrength, Math.abs(v.speed) / 24);
          }
        }
      }

      for (let i = 0; i < MISSIONS.length; i++) {
        const m = MISSIONS[i];
        for (let oi = 0; oi < 3; oi++) {
          const off = oi === 0 ? -hl : oi === 1 ? 0 : hl;
          const sx = rx + sinY * off;
          const sz = rz + cosY * off;
          const dx = sx - m.npcPos.x;
          const dz = sz - m.npcPos.z;
          const dist = Math.hypot(dx, dz);
          const minD = sampleR + 0.55;
          if (dist < minD && dist > 0.001) {
            const push = minD - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
            collided = true;
          }
        }
      }
    }

    const pushTotalX = rx - nextX;
    const pushTotalZ = rz - nextZ;
    const pushLen = Math.hypot(pushTotalX, pushTotalZ);
    this._vehColRes.x = rx;
    this._vehColRes.z = rz;
    this._vehColRes.collided = collided;
    this._vehColRes.impactStrength = impactStrength;
    if (pushLen > 0.0005) {
      this._vehColRes.normalX = pushTotalX / pushLen;
      this._vehColRes.normalZ = pushTotalZ / pushLen;
    } else {
      this._vehColRes.normalX = 0;
      this._vehColRes.normalZ = 0;
    }
    return this._vehColRes;
  }

  private getDoorWorldPosition(v: ParkedVehicle, doorIdx: number): { x: number; z: number } {
    const off = v.rig.doorOffsets[doorIdx] ?? v.rig.doorOffsets[0];
    const cosY = Math.cos(v.yaw);
    const sinY = Math.sin(v.yaw);
    this._doorPosRes.x = v.x + off.x * cosY + off.z * sinY;
    this._doorPosRes.z = v.z - off.x * sinY + off.z * cosY;
    return this._doorPosRes;
  }

  private getSeatWorldPosition(v: ParkedVehicle): THREE.Vector3 {
    const cosY = Math.cos(v.yaw);
    const sinY = Math.sin(v.yaw);
    const groundY = this.getGroundHeightAt(v.x, v.z);
    return this._seatWorldVec.set(
      v.x + v.rig.seatOffset.x * cosY + v.rig.seatOffset.z * sinY,
      groundY + v.rig.seatOffset.y,
      v.z - v.rig.seatOffset.x * sinY + v.rig.seatOffset.z * cosY
    );
  }

  private beginEnterVehicle(v: ParkedVehicle) {
    if (this.vehicleTransition || this.activeVehicle) return;
    this.stopDance(true);
    this.danceMenuOpen = false;
    soundEngine.unlock();
    soundEngine.playDoorToggle();
    const endPos = this.getSeatWorldPosition(v).clone();
    this.vehicleTransition = {
      mode: 'enter',
      vehicle: v,
      elapsed: 0,
      duration: 0.36,
      startPos: this.playerPos.clone(),
      endPos,
      startYaw: this.playerYaw,
      endYaw: v.yaw,
    };
  }

  private beginExitVehicle() {
    if (!this.activeVehicle || this.vehicleTransition) return;
    const v = this.activeVehicle;
    v.speed = 0;
    v.rig.setBoostActive(false, 0);

    // Choose unobstructed left or right door ground point (clear of walls, buildings, parked cars & traffic)
    const leftDoor = this.getDoorWorldPosition(v, 0);
    const leftDoorX = leftDoor.x;
    const leftDoorZ = leftDoor.z;
    const rightDoor = this.getDoorWorldPosition(v, 1);
    const rightDoorX = rightDoor.x;
    const rightDoorZ = rightDoor.z;

    const leftSafe = this.resolveEntityCollisionsOutsideVehicles(leftDoorX, leftDoorZ, 0.56, v);
    const leftObb = this.resolveVehicleObb(
      leftSafe[0],
      leftSafe[1],
      0.56,
      v.x,
      v.z,
      v.yaw,
      v.rig.halfWidth + 0.08,
      v.rig.halfLength + 0.06
    );
    const leftResX = leftObb.x;
    const leftResZ = leftObb.z;

    const rightSafe = this.resolveEntityCollisionsOutsideVehicles(rightDoorX, rightDoorZ, 0.56, v);
    const rightObb = this.resolveVehicleObb(
      rightSafe[0],
      rightSafe[1],
      0.56,
      v.x,
      v.z,
      v.yaw,
      v.rig.halfWidth + 0.08,
      v.rig.halfLength + 0.06
    );
    const rightResX = rightObb.x;
    const rightResZ = rightObb.z;

    const leftBlocked = Math.hypot(leftResX - leftDoorX, leftResZ - leftDoorZ) > 0.35;
    const chosenX = leftBlocked ? rightResX : leftResX;
    const chosenZ = leftBlocked ? rightResZ : leftResZ;
    const groundY = this.getGroundHeightAt(chosenX, chosenZ);

    const seatPos = this.getSeatWorldPosition(v).clone();
    this.activeVehicle = null;
    soundEngine.playDoorToggle();
    soundEngine.updateEngine(false, 0);

    this.vehicleTransition = {
      mode: 'exit',
      vehicle: v,
      elapsed: 0,
      duration: 0.34,
      startPos: seatPos,
      endPos: new THREE.Vector3(chosenX, groundY, chosenZ),
      startYaw: v.yaw,
      endYaw: v.yaw + (leftBlocked ? -Math.PI / 2 : Math.PI / 2),
    };
  }

  private rayIntersectsCollider(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    c: BoxCollider
  ): number | null {
    if (c.maxY < 1.8 || c.vehiclesOnly) return null; // Ignore low curbs/benches & vehicle-only barriers so camera glides freely
    const minY = 0;
    let tmin = 0;
    let tmax = maxDist;

    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    let t1 = (c.minX - origin.x) * invX;
    let t2 = (c.maxX - origin.x) * invX;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;

    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    t1 = (minY - origin.y) * invY;
    t2 = (c.maxY - origin.y) * invY;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;

    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;
    t1 = (c.minZ - origin.z) * invZ;
    t2 = (c.maxZ - origin.z) * invZ;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;

    return tmin > 0.05 && tmin <= maxDist ? tmin : null;
  }

  private resolveCameraOcclusion(
    lookTarget: THREE.Vector3,
    desiredPos: THREE.Vector3,
    outPos: THREE.Vector3
  ): THREE.Vector3 {
    const dir = _v1.copy(desiredPos).sub(lookTarget);
    const maxDist = dir.length();
    if (maxDist < 0.5) return outPos.copy(desiredPos);
    dir.divideScalar(maxDist);

    let bestDist = maxDist;
    const minSegX = Math.min(lookTarget.x, desiredPos.x) - 1;
    const maxSegX = Math.max(lookTarget.x, desiredPos.x) + 1;
    const minSegZ = Math.min(lookTarget.z, desiredPos.z) - 1;
    const maxSegZ = Math.max(lookTarget.z, desiredPos.z) + 1;

    // 1. Fast spatial-grid analytical check against nearby building/wall/pillar AABBs
    const colliders = this.city.colliders;
    const cs = this.colCellSize;
    const cx0 = Math.floor(minSegX / cs);
    const cx1 = Math.floor(maxSegX / cs);
    const cz0 = Math.floor(minSegZ / cs);
    const cz1 = Math.floor(maxSegZ / cs);
    let qId = ++this.colliderQueryId;
    if (qId > 0x7ffffff0) {
      this.colliderSeen.fill(0);
      this.colliderQueryId = 1;
      qId = 1;
    }
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const list = this.colliderGrid.get(((cx + 512) << 10) | (cz + 512));
        if (!list) continue;
        for (let li = 0; li < list.length; li++) {
          const idx = list[li];
          if (this.colliderSeen[idx] === qId) continue;
          this.colliderSeen[idx] = qId;
          const c = colliders[idx];
          if (c.maxX < minSegX || c.minX > maxSegX || c.maxZ < minSegZ || c.minZ > maxSegZ) {
            continue;
          }
          const hit = this.rayIntersectsCollider(lookTarget, dir, bestDist, c);
          if (hit !== null && hit < bestDist) {
            bestDist = hit;
          }
        }
      }
    }

    // 2. Broad-phase filtered mesh raycast (skipped on Low and mobile Medium where AABBs suffice)
    if (this.graphicsQuality !== 'low' && !(this.isMobileUa && this.graphicsQuality === 'medium')) {
      const midX = (lookTarget.x + desiredPos.x) * 0.5;
      const midZ = (lookTarget.z + desiredPos.z) * 0.5;
      const halfSpan = maxDist * 0.5 + 3.0;

      this.nearCamOccluders.length = 0;
      for (let i = 0; i < this.camOccluderBounds.length; i++) {
        const b = this.camOccluderBounds[i];
        if (b.isInstanced) continue;
        if (
          Math.abs(b.cx - midX) <= halfSpan + b.radius &&
          Math.abs(b.cz - midZ) <= halfSpan + b.radius
        ) {
          this.nearCamOccluders.push(b.obj);
        }
      }
      for (let i = 0; i < this.camVehicleOccluders.length; i++) {
        const vo = this.camVehicleOccluders[i];
        const vp = vo.parent ? vo.parent.position : vo.position;
        if (
          Math.abs(vp.x - midX) <= halfSpan + 4.0 &&
          Math.abs(vp.z - midZ) <= halfSpan + 4.0
        ) {
          this.nearCamOccluders.push(vo);
        }
      }

      if (this.nearCamOccluders.length > 0) {
        this.camRaycaster.set(lookTarget, dir);
        this.camRaycaster.near = 0.35;
        this.camRaycaster.far = bestDist;
        this.camHitsScratch.length = 0;
        this.camRaycaster.intersectObjects(this.nearCamOccluders, true, this.camHitsScratch);
        if (this.camHitsScratch.length > 0 && this.camHitsScratch[0].distance < bestDist) {
          bestDist = this.camHitsScratch[0].distance;
        }
      }
    }

    if (bestDist < maxDist) {
      const minSafe = this.activeVehicle ? 2.8 : 1.65;
      const safeDist = Math.max(minSafe, bestDist - 0.55);
      return outPos.copy(lookTarget).addScaledVector(dir, safeDist);
    }
    return outPos.copy(desiredPos);
  }

  public enterNearestVehicleFromVoice(lang: VoiceLanguage): { ok: boolean; message: string } {
    if (this.activeVehicle) {
      return {
        ok: true,
        message:
          lang === 'hi'
            ? `आप पहले से ही ${this.activeVehicle.rig.spec.name} चला रहे हैं।`
            : `You are already driving the ${this.activeVehicle.rig.spec.name}.`,
      };
    }
    let doorReady: ParkedVehicle | null = null;
    let doorDistBest = 2.6;
    let nearestAny: ParkedVehicle | null = null;
    let nearestAnyDist = 12;

    for (const v of this.vehicles) {
      const cd = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (cd < nearestAnyDist) {
        nearestAnyDist = cd;
        nearestAny = v;
      }
      for (let d = 0; d < v.rig.doorOffsets.length; d++) {
        const dp = this.getDoorWorldPosition(v, d);
        const dd = Math.hypot(dp.x - this.playerPos.x, dp.z - this.playerPos.z);
        if (dd < doorDistBest) {
          doorDistBest = dd;
          doorReady = v;
        }
      }
    }

    if (doorReady) {
      this.beginEnterVehicle(doorReady);
      return {
        ok: true,
        message:
          lang === 'hi'
            ? `${doorReady.rig.spec.name} के दरवाज़े से अंदर जा रहे हैं।`
            : `Entering ${doorReady.rig.spec.name} through the door.`,
      };
    }
    if (nearestAny) {
      return {
        ok: false,
        message:
          lang === 'hi'
            ? `${nearestAny.rig.spec.name} पास में है — अंदर जाने के लिए वाहन के दरवाज़े के पास जाएँ।`
            : `Walk closer to the door of ${nearestAny.rig.spec.name} to enter.`,
      };
    }
    return {
      ok: false,
      message:
        lang === 'hi'
          ? 'आस-पास कोई वाहन नहीं है। सड़कों पर खड़ी कार या बाइक के दरवाज़े के पास जाएँ।'
          : 'No vehicle nearby. Walk up to a parked car or bike door first.',
    };
  }

  public exitActiveVehicleFromVoice(lang: VoiceLanguage): { ok: boolean; message: string } {
    if (!this.activeVehicle) {
      return {
        ok: false,
        message:
          lang === 'hi'
            ? 'आप अभी किसी वाहन के अंदर नहीं हैं।'
            : 'You are not currently inside a vehicle.',
      };
    }
    const name = this.activeVehicle.rig.spec.name;
    this.beginExitVehicle();
    return {
      ok: true,
      message:
        lang === 'hi'
          ? `${name} से बाहर निकल रहे हैं।`
          : `Stepping out of the ${name}.`,
    };
  }

  public getNextObjectiveSummary(lang: VoiceLanguage): string {
    if (this.activeMission) {
      const step = this.activeMission.steps[this.missionStepIndex];
      const tx = step?.isChaseIntercept && this.rivalActive ? this.rivalPos.x : step?.x ?? 0;
      const tz = step?.isChaseIntercept && this.rivalActive ? this.rivalPos.z : step?.z ?? 0;
      const dist = Math.round(Math.hypot(tx - this.playerPos.x, tz - this.playerPos.z));
      if (lang === 'hi') {
        return `मिशन ${this.activeMission.number} सक्रिय है। आपका अगला लक्ष्य है: ${step?.label ?? ''}, दूरी लगभग ${dist} मीटर।`;
      }
      return `Active mission ${this.activeMission.title}. Next objective: ${step?.label ?? ''}, ${dist} meters away.`;
    }
    const nextUnfinished = MISSIONS.find(
      (m) => !this.progress.completedMissions.includes(m.id)
    );
    if (nextUnfinished) {
      const dist = Math.round(
        Math.hypot(
          nextUnfinished.startPos.x - this.playerPos.x,
          nextUnfinished.startPos.z - this.playerPos.z
        )
      );
      if (lang === 'hi') {
        return `आपका अगला स्टोरी मिशन ${nextUnfinished.districtName} में है — ${nextUnfinished.npcName} से मिलें (${dist} मीटर दूर)।`;
      }
      return `Your next story mission is in ${nextUnfinished.districtName}. Meet ${nextUnfinished.npcName}, ${dist} meters away.`;
    }
    return lang === 'hi'
      ? `आप सभी ${MISSIONS.length} स्टोरी मिशन पूरे कर चुके हैं! शहर में फ्री रोम का आनंद लें।`
      : `All ${MISSIONS.length} story missions are complete! Enjoy free roam across Optimum City.`;
  }

  public getActiveMissionId(): MissionId | null {
    return this.activeMission?.id ?? null;
  }

  private startLoop() {
    this.perfFpsWindowStartMs = performance.now();
    const tick = () => {
      if (this.disposed) return;

      if (!this.gameplayStarted && !this.activeCutscene && !this.modalPaused) {
        if (!this.hasRenderedStartupFrame) {
          this.hasRenderedStartupFrame = true;
          this.clock.getDelta();
          this.update(0.016, this.clock.getElapsedTime());
          if (this.composerActive && this.composer) {
            this.composer.render();
          } else {
            this.renderer.render(this.scene, this.camera);
          }
          this.perfFpsWindowStartMs = performance.now();
        }
        if (this.isSoftwareGl) {
          this.afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
        return;
      }

      const frameStartMs = performance.now();
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.getElapsedTime();

      if (
        this.autoOptimize &&
        this.gameplayStarted &&
        !this.isSoftwareGl &&
        !this.modalPaused &&
        !this.activeCutscene
      ) {
        if (this.autoOptCool > 0) {
          this.autoOptCool = Math.max(0, this.autoOptCool - rawDt);
        } else {
          this.autoOptAccum += rawDt;
          this.autoOptFrames += 1;
          if (this.autoOptAccum >= 4.0) {
            const avgFps = this.autoOptFrames / this.autoOptAccum;
            this.autoOptAccum = 0;
            this.autoOptFrames = 0;
            if (avgFps < 18 && (this.graphicsQuality === 'ultra' || this.graphicsQuality === 'high')) {
              const nextTier: GraphicsQuality =
                this.graphicsQuality === 'ultra' ? 'high' : 'medium';
              this.setGraphicsQuality(nextTier, false);
              this.showToast(`Auto-Optimize: Adjusted to ${nextTier.toUpperCase()} for smoother FPS`);
              this.callbacks.onGraphicsQualityAutoChanged?.(nextTier);
              this.autoOptCool = 20.0;
            }
          }
        }
      }

      this.update(dt, elapsed);
      const renderStartMs = performance.now();
      if (this.composerActive && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      const frameEndMs = performance.now();
      const renderMs = frameEndMs - renderStartMs;
      const frameMs = frameEndMs - frameStartMs;
      this.perfLastFrameMs = this.perfLastFrameMs * 0.85 + frameMs * 0.15;
      this.perfRenderMs = this.perfRenderMs * 0.85 + renderMs * 0.15;
      if (frameMs > this.perfMaxSpikeMs) {
        this.perfMaxSpikeMs = frameMs;
      }
      this.perfFpsFrames += 1;
      const winSec = (frameEndMs - this.perfFpsWindowStartMs) / 1000;
      if (winSec >= 0.5) {
        const instFps = this.perfFpsFrames / winSec;
        this.perfFps = this.perfFps * 0.4 + instFps * 0.6;
        this.perfFpsFrames = 0;
        this.perfFpsWindowStartMs = frameEndMs;
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number) {
    const updateStartMs = performance.now();
    const aiStartMs = updateStartMs;
    if (this.autoCycle) {
      this.dayTime = (this.dayTime + dt * 0.0045) % 1;
    }

    // Weather state, accumulation, indoor shelter detection & outdoor-sealed rain/snow physics
    if (this.weatherMode === 'auto') {
      this.weatherTimer += dt;
      if (this.weatherTimer > 48) {
        this.weatherTimer = 0;
        this.weatherCycleStage = (this.weatherCycleStage + 1) % 4;
        this.weatherRainTarget = this.weatherCycleStage === 1 ? 1 : 0;
        this.weatherSnowTarget = this.weatherCycleStage === 3 ? 1 : 0;
      }
    }
    this.weatherRainLevel = THREE.MathUtils.damp(
      this.weatherRainLevel,
      this.weatherRainTarget,
      0.42,
      dt
    );
    this.weatherSnowLevel = THREE.MathUtils.damp(
      this.weatherSnowLevel,
      this.weatherSnowTarget,
      0.38,
      dt
    );

    // Outdoor rainwater puddle & snow surface accumulation (indoors strictly masked in shader)
    if (this.weatherRainLevel > 0.25) {
      this.puddleLevel = Math.min(1, this.puddleLevel + dt * 0.15 * this.weatherRainLevel);
      this.snowAccumulation = Math.max(0, this.snowAccumulation - dt * 0.14);
    } else {
      this.puddleLevel = Math.max(0, this.puddleLevel - dt * 0.045);
    }
    if (this.weatherSnowLevel > 0.25) {
      this.snowAccumulation = Math.min(1, this.snowAccumulation + dt * 0.12 * this.weatherSnowLevel);
    } else if (this.weatherRainLevel <= 0.25) {
      this.snowAccumulation = Math.max(0, this.snowAccumulation - dt * 0.032);
    }

    this.city.weatherUniforms.uTime.value = elapsed;
    this.city.weatherUniforms.uRainLevel.value = Math.max(this.weatherRainLevel, this.puddleLevel * 0.65);
    this.city.weatherUniforms.uSnowLevel.value = this.snowAccumulation;

    const puddleVis = Math.max(this.puddleLevel, this.weatherRainLevel * 0.65);
    this.city.puddleMesh.visible = puddleVis > 0.02;
    this.city.puddleMat.opacity = THREE.MathUtils.clamp(puddleVis * 0.88, 0, 0.88);

    // Indoor/Outdoor Detection: cleanly stop precipitation indoors and resume outdoors
    const indoorsNow = this.isPlayerIndoors();
    if (indoorsNow !== this.wasPlayerIndoors) {
      this.wasPlayerIndoors = indoorsNow;
      if (indoorsNow && (this.weatherRainLevel > 0.2 || this.weatherSnowLevel > 0.2)) {
        this.showToast(
          this.isInsideNightclubBuilding()
            ? 'Inside Optimum Nightclub — Sheltered from weather'
            : 'Inside Optimum Academy — Sheltered from weather'
        );
      }
    }
    this.indoorShelterFactor = THREE.MathUtils.damp(
      this.indoorShelterFactor,
      indoorsNow ? 1 : 0,
      indoorsNow ? 6.5 : 4.2,
      dt
    );
    const outdoorParticleVis = Math.max(0, 1 - this.indoorShelterFactor);

    if (this.skyUniforms) {
      this.skyUniforms.uTime.value = elapsed;
    }
    this.skyDome.position.copy(this.playerPos);

    // Rain particle simulation with wall/roof/door/canopy collision
    const rainAllowed =
      this.graphicsQuality !== 'low' &&
      this.weatherRainLevel > 0.05 &&
      outdoorParticleVis > 0.04;
    this.rainPoints.visible = rainAllowed;
    if (rainAllowed) {
      const rainBudget =
        this.graphicsQuality === 'ultra'
          ? 1600
          : this.graphicsQuality === 'high'
          ? 950
          : 420;
      this.rainPoints.geometry.setDrawRange(0, rainBudget);
      this.rainPoints.position.set(0, 0, 0);
      (this.rainPoints.material as THREE.PointsMaterial).opacity =
        0.54 * this.weatherRainLevel * outdoorParticleVis;

      const arr = this.rainPositions;
      const px = this.playerPos.x;
      const pz = this.playerPos.z;
      for (let i = 0; i < rainBudget; i++) {
        const idx = i * 3;
        const wx = arr[idx] - 2.6 * dt;
        const wy = arr[idx + 1] - 34 * dt;
        const wz = arr[idx + 2];

        // Keep weather grid centered around moving player in world space
        if (Math.abs(wx - px) > 36 || Math.abs(wz - pz) > 36) {
          this.respawnWeatherParticle(arr, idx, false, false);
          continue;
        }

        const stepHit = this.resolveWeatherStep(wx, wy, wz, false);
        if (stepHit.hit) {
          if (stepHit.hitType !== 'wall' && Math.random() < 0.14) {
            this.spawnRainSplash(wx, stepHit.surfaceY, wz);
          }
          this.respawnWeatherParticle(arr, idx, false, false);
        } else {
          arr[idx] = wx;
          arr[idx + 1] = wy;
          arr[idx + 2] = wz;
        }
      }
      (this.rainPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Snow particle simulation with wall/roof/door/canopy collision
    const snowAllowed =
      this.graphicsQuality !== 'low' &&
      this.weatherSnowLevel > 0.05 &&
      outdoorParticleVis > 0.04;
    this.snowPoints.visible = snowAllowed;
    if (snowAllowed) {
      const snowBudget =
        this.graphicsQuality === 'ultra'
          ? 1100
          : this.graphicsQuality === 'high'
          ? 700
          : 320;
      this.snowPoints.geometry.setDrawRange(0, snowBudget);
      this.snowPoints.position.set(0, 0, 0);
      (this.snowPoints.material as THREE.PointsMaterial).opacity =
        0.85 * this.weatherSnowLevel * outdoorParticleVis;

      const sArr = this.snowPositions;
      const sPhases = this.snowPhases;
      const px = this.playerPos.x;
      const pz = this.playerPos.z;
      for (let i = 0; i < snowBudget; i++) {
        const idx = i * 3;
        const ph = sPhases[i];
        const wx = sArr[idx] + (Math.sin(elapsed * 1.3 + ph) * 0.95 - 0.55) * dt;
        const wy = sArr[idx + 1] - (3.6 + (i % 5) * 0.35) * dt;
        const wz = sArr[idx + 2] + Math.cos(elapsed * 1.05 + ph) * 0.72 * dt;

        if (Math.abs(wx - px) > 34 || Math.abs(wz - pz) > 34) {
          this.respawnWeatherParticle(sArr, idx, true, false);
          continue;
        }

        const stepHit = this.resolveWeatherStep(wx, wy, wz, true);
        if (stepHit.hit) {
          this.respawnWeatherParticle(sArr, idx, true, false);
        } else {
          sArr[idx] = wx;
          sArr[idx + 1] = wy;
          sArr[idx + 2] = wz;
        }
      }
      (this.snowPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Animate outdoor raindrop splash rings
    if (rainAllowed || this.rainSplashMesh.visible) {
      let anySplashActive = false;
      let splashDirty = false;
      for (let i = 0; i < this.maxSplashCount; i++) {
        const r = this.rainSplashRings[i];
        if (!r.active) continue;
        r.age += dt;
        if (r.age >= r.maxAge || !rainAllowed) {
          r.active = false;
          this.splashDummy.scale.set(0, 0, 0);
          this.splashDummy.updateMatrix();
          this.rainSplashMesh.setMatrixAt(i, this.splashDummy.matrix);
          splashDirty = true;
          continue;
        }
        anySplashActive = true;
        splashDirty = true;
        const t = r.age / r.maxAge;
        const s = r.scale * (0.45 + t * 1.65);
        this.splashDummy.position.set(r.x, r.y, r.z);
        this.splashDummy.scale.set(s, 1, s);
        this.splashDummy.updateMatrix();
        this.rainSplashMesh.setMatrixAt(i, this.splashDummy.matrix);
      }
      this.rainSplashMesh.visible = anySplashActive;
      if (anySplashActive) {
        (this.rainSplashMesh.material as THREE.MeshBasicMaterial).opacity =
          0.44 * this.weatherRainLevel * outdoorParticleVis;
      }
      if (splashDirty) {
        this.rainSplashMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Traffic & Pedestrian crosswalk signal phasing (20s cycle):
    // 0..7.5s: NS green (EW ped WAIT, NS ped WALK), 7.5..10s: NS amber (clear),
    // 10..17.5s: EW green (EW ped WALK, NS ped WAIT), 17.5..20s: EW amber (clear)
    this.signalTimer = (this.signalTimer + dt) % 20;
    const nsGreen = this.signalTimer < 7.5;
    const nsAmber = this.signalTimer >= 7.5 && this.signalTimer < 10;
    const ewGreen = this.signalTimer >= 10 && this.signalTimer < 17.5;
    const ewAmber = this.signalTimer >= 17.5;
    const pedCrossNsWalk = nsGreen; // pedestrians walking along NS crosswalk (parallel to NS green cars)
    const pedCrossEwWalk = ewGreen; // pedestrians walking along EW crosswalk (parallel to EW green cars)
    for (let i = 0; i < this.city.trafficSignals.length; i++) {
      const sig = this.city.trafficSignals[i];
      sig.greenNs.color.setHex(nsGreen ? 0x22c55e : 0x0c331c);
      sig.amberNs.color.setHex(nsAmber ? 0xf59e0b : 0x3a2606);
      sig.redNs.color.setHex(!nsGreen && !nsAmber ? 0xef4444 : 0x3b0d14);

      sig.greenEw.color.setHex(ewGreen ? 0x22c55e : 0x0c331c);
      sig.amberEw.color.setHex(ewAmber ? 0xf59e0b : 0x3a2606);
      sig.redEw.color.setHex(!ewGreen && !ewAmber ? 0xef4444 : 0x3b0d14);

      sig.pedCrossNs.color.setHex(pedCrossNsWalk ? 0x22d3ee : nsAmber || ewAmber ? 0xf59e0b : 0xef4444);
      sig.pedCrossEw.color.setHex(pedCrossEwWalk ? 0x22d3ee : nsAmber || ewAmber ? 0xf59e0b : 0xef4444);
    }

    // Spin rooftop HVAC cooling fans
    for (let i = 0; i < this.city.hvacFans.length; i++) {
      this.city.hvacFans[i].rotation.y += dt * (4.2 + (i % 3) * 0.8);
    }

    this.applyDayNightVisuals();

    this.city.hqLogoSculpture.rotation.y += dt * 0.7;
    this.city.rlncLattice.rotation.y += dt * 0.9;
    this.city.rlncLattice.rotation.x += dt * 0.4;
    this.city.memoryNexusOrb.rotation.y -= dt * 0.8;
    this.city.memoryNexusOrb.position.y = 5.5 + Math.sin(elapsed * 2.2) * 0.45;
    this.city.academy.update(
      dt,
      elapsed,
      this.playerPos,
      voiceEngine.isSpeaking(),
      this.academyTeacherFocus
    );
    const hqDoorActorPos =
      this.campaignSeq &&
      (this.campaignSeq.phase === 'flash_boards' || this.campaignSeq.phase === 'return_hq_desk') &&
      this.campaignSeq.flashPos.z < 12.2
        ? this.campaignSeq.flashPos
        : this.theatreSeq &&
          this.theatreSeq.phase === 'flash_boards' &&
          this.theatreSeq.flashPos.z < 12.2
        ? this.theatreSeq.flashPos
        : this.playerPos;
    if (this.adminOfficeFocus && !this.isFlashPresentAtAdminDesk()) {
      this.setAdminOfficeFocus(false);
    }
    this.city.adminHq.update(
      dt,
      elapsed,
      hqDoorActorPos,
      this.isFlashPresentAtAdminDesk() &&
        (this.adminOfficeFocus || (this.isInsideAdminHq() && voiceEngine.isSpeaking()))
    );
    const theatreDoorActorPos =
      this.theatreSeq &&
      this.theatreSeq.phase === 'walk_to_seats' &&
      Math.hypot(this.theatreSeq.flashPos.x - 126, this.theatreSeq.flashPos.z - -20) <
        Math.hypot(this.playerPos.x - 126, this.playerPos.z - -20)
        ? this.theatreSeq.flashPos
        : this.playerPos;
    this.city.theatre.update(dt, elapsed, theatreDoorActorPos);
    if (
      this.flashSeq &&
      (this.flashSeq.phase === 'drive_to_airport' ||
        this.flashSeq.phase === 'arrival_scene' ||
        this.flashSeq.phase === 'park_and_exit' ||
        this.flashSeq.phase === 'flash_boarding' ||
        this.flashSeq.phase === 'reenter_car')
    ) {
      this.city.airport.airliner.root.position.copy(this.flashSeq.planePos);
      this.city.airport.airliner.root.rotation.y = this.flashSeq.planeRotY;
      this.city.airport.airliner.bodyGroup.rotation.set(
        this.flashSeq.planePitchX,
        0,
        this.flashSeq.planeRollZ
      );
      this.city.airport.update(
        dt,
        elapsed,
        this.isNightNow(),
        this.flashSeq.deplaneProgress,
        this.flashSeq.doorsOpenFrac
      );
    } else {
      this.city.airport.airliner.root.position.set(272, 0, -6);
      this.city.airport.airliner.root.rotation.y = -Math.PI * 0.35;
      this.city.airport.airliner.bodyGroup.rotation.set(0, 0, 0);
      this.city.airport.setLandingSmoke(0);
      this.city.airport.update(dt, elapsed, this.isNightNow(), 0, 0, this.playerPos);
    }
    const inClubNow = this.isInsideNightclubBuilding() && this.gameplayStarted;
    soundEngine.setClubActive(inClubNow);
    const sharedMusic = clubSyncClient.getMusicState();
    const syncedTrackSec = clubSyncClient.getSyncedTrackPositionSec();
    const musicPlaying = soundEngine.isClubMusicPlaying();
    const clubAudioSec = soundEngine.getClubAudioCurrentTime(syncedTrackSec);
    this.currentBeatCount = musicPlaying
      ? (clubAudioSec * OPTIMUM_SONG_BPM) / 60
      : (elapsed * OPTIMUM_SONG_BPM) / 60;

    if (inClubNow) {
      this.clubResyncAccum += dt;
      if (this.clubResyncAccum >= 1.8) {
        this.clubResyncAccum = 0;
        soundEngine.applyServerMusicSync(sharedMusic.isPlaying, syncedTrackSec, false);
      }
      clubSyncClient.publishLocalPlayer({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.playerYaw,
        inClub: true,
        isDancing: this.activeDance !== 'none',
        danceStyle: this.activeDance,
        outfitId: this.progress.equippedOutfit,
      });
    } else {
      this.clubDjPanelOpen = false;
      this.danceMenuOpen = false;
      if (this.activeDance !== 'none') {
        this.activeDance = 'none';
      }
      clubSyncClient.publishLocalPlayer({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.playerYaw,
        inClub: false,
        isDancing: false,
        danceStyle: 'none',
        outfitId: this.progress.equippedOutfit,
      });
    }

    const beatPulse = soundEngine.getClubBeatPulse();
    const bassEnergy = soundEngine.getClubBassEnergy();
    const spectrumBands = soundEngine.getClubSpectrumBands(5);
    const lyricCue = getLyricStateAtTime(clubAudioSec);
    this.remotePositionsScratch.length = 0;
    this.syncRemotePublicPlayers(
      dt,
      this.currentBeatCount,
      beatPulse,
      musicPlaying,
      this.remotePositionsScratch
    );

    this.city.nightclub.setVipUnlocked(this.progress.level >= 2);
    this.city.nightclub.update(
      dt,
      elapsed,
      this.playerPos,
      beatPulse,
      soundEngine.isClubMusicPlaying(),
      bassEnergy,
      spectrumBands,
      lyricCue.section,
      this.remotePositionsScratch
    );

    const isCampaignStageActive = Boolean(
      this.campaignSeq &&
        (this.campaignSeq.phase === 'walk_to_stage' ||
          this.campaignSeq.phase === 'stage_speech' ||
          this.campaignSeq.phase === 'finale_cheer')
    );
    const isCampaignApplauding = Boolean(
      this.campaignSeq && this.campaignSeq.phase === 'finale_cheer'
    );
    const campaignProgress01 =
      this.campaignSeq && this.campaignSeq.phase === 'stage_speech'
        ? (this.campaignSeq.speechIdx + 1) / CAMPAIGN_SPEECH_LINES.length
        : this.campaignSeq?.phase === 'finale_cheer'
        ? 1
        : 0;
    this.city.campaign.update(
      dt,
      elapsed,
      this.playerPos,
      isCampaignStageActive,
      Boolean(this.campaignSeq && this.campaignSeq.phase === 'stage_speech' && voiceEngine.isSpeaking()),
      campaignProgress01,
      isCampaignApplauding
    );

    // Balanced LED screen illumination day & night (keeps original photo colors crisp)
    const ledBrightness = this.isNightNow() ? 1.15 : 0.78;
    for (let i = 0; i < this.city.animatedBillboards.length; i++) {
      const bb = this.city.animatedBillboards[i];
      const pulse = 0.96 + Math.sin(elapsed * 1.4 + bb.phase) * 0.04;
      for (let m = 0; m < bb.screenMats.length; m++) {
        bb.screenMats[m].emissiveIntensity = bb.baseEmissive * pulse * ledBrightness;
      }
      const accentPulse = (1.0 + Math.sin(elapsed * 2.2 + bb.phase) * 0.28) * ledBrightness;
      for (let a = 0; a < bb.accentMats.length; a++) {
        bb.accentMats[a].emissiveIntensity = accentPulse;
      }
    }

    // Animate NPCs
    this.npcs.forEach((n, idx) => {
      n.marker.rotation.y += dt * 2.1;
      n.marker.position.y = 2.55 + Math.sin(elapsed * 3 + idx) * 0.12;
      n.leftArm.rotation.x = Math.sin(elapsed * 2.2 + idx) * 0.06;
      n.rightArm.rotation.x = -Math.sin(elapsed * 2.2 + idx) * 0.06;
    });
    if (this.airportDispatchNpc && this.airportDispatchNpc.group.visible) {
      this.airportDispatchNpc.marker.rotation.y += dt * 2.1;
      this.airportDispatchNpc.marker.position.y = 2.55 + Math.sin(elapsed * 3 + 1.2) * 0.12;
      this.airportDispatchNpc.rig.rightArm.rotation.x = -0.35 + Math.sin(elapsed * 2.4) * 0.15;
    }
    const weatherVenuesMs = performance.now() - aiStartMs;

    // Cutscene Camera Mode
    if (this.activeCutscene) {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(false, false, 0);
      this.cutsceneElapsed += dt;
      const c = this.activeCutscene;
      const orbit = (c.orbitSpeed ?? 0) * this.cutsceneElapsed;
      const dx = c.camPos.x - c.camLook.x;
      const dz = c.camPos.z - c.camLook.z;
      const rotX = dx * Math.cos(orbit) - dz * Math.sin(orbit);
      const rotZ = dx * Math.sin(orbit) + dz * Math.cos(orbit);
      this.camera.position.set(c.camLook.x + rotX, c.camPos.y, c.camLook.z + rotZ);
      this.camera.lookAt(c.camLook.x, c.camLook.y, c.camLook.z);
      return;
    }

    if (this.modalPaused) {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(false, false, 0);
      return;
    }

    if (this.damageCooldown > 0) this.damageCooldown -= dt;
    if (this.beaconCooldown > 0) this.beaconCooldown -= dt;
    if (this.clubVibeCooldown > 0) this.clubVibeCooldown = Math.max(0, this.clubVibeCooldown - dt);
    if (this.clubVipWarnCooldown > 0) this.clubVipWarnCooldown = Math.max(0, this.clubVipWarnCooldown - dt);

    // DeROM Security scanner beams
    this.city.securityBeams.forEach((b) => {
      b.pivot.rotation.y = b.phase + elapsed * b.speed;
      if (!this.activeVehicle && this.damageCooldown <= 0) {
        const dx = this.playerPos.x - b.originX;
        const dz = this.playerPos.z - b.originZ;
        const dist = Math.hypot(dx, dz);
        if (dist < b.length && dist > 1.0) {
          const beamDirX = Math.cos(-b.pivot.rotation.y);
          const beamDirZ = Math.sin(-b.pivot.rotation.y);
          const proj = dx * beamDirX + dz * beamDirZ;
          const perp = Math.abs(dx * -beamDirZ + dz * beamDirX);
          if (proj > 0 && proj < b.length && perp < 0.78) {
            this.health = Math.max(0, this.health - 25);
            this.damageCooldown = 0.85;
            soundEngine.playDamage();
            this.showToast('DeROM Laser Sweep Hit! Dodge the purple beams!');
            if (this.health <= 0) {
              if (this.activeMission?.id === 'm4_derom') {
                this.health = 100;
                this.failMission('The DeROM Vault security lasers neutralized you.');
              } else {
                this.health = 100;
                this.playerPos.set(84, 0, 84);
              }
            }
          }
        }
      }
    });

    // Rival Chase Car AI (Mission 2)
    if (this.rivalActive && this.activeMission?.id === 'm2_mump2p') {
      const target = RIVAL_LOOP[this.rivalWaypointIdx];
      const dx = target.x - this.rivalPos.x;
      const dz = target.z - this.rivalPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5) {
        this.rivalWaypointIdx = (this.rivalWaypointIdx + 1) % RIVAL_LOOP.length;
      } else {
        const rivalDistToPlayer = Math.hypot(
          this.rivalPos.x - this.playerPos.x,
          this.rivalPos.z - this.playerPos.z
        );
        // Rubber-band rival speed so chase feels thrilling & fair
        const rivalSpeed = rivalDistToPlayer > 72 ? 19 : rivalDistToPlayer < 18 ? 31 : 26;
        this.rivalPos.x += (dx / dist) * rivalSpeed * dt;
        this.rivalPos.z += (dz / dist) * rivalSpeed * dt;
        this.rivalYaw = Math.atan2(dx, dz);
        this.rivalRig.root.position.copy(this.rivalPos);
        this.rivalRig.root.rotation.y = this.rivalYaw;
        this.rivalRig.wheels.forEach((w) => {
          w.rotation.x += (rivalSpeed / 0.4) * dt;
        });

        if (rivalDistToPlayer > 165) {
          this.rivalFarTimer += dt;
          if (this.rivalFarTimer > 6.5) {
            this.failMission('The Rogue Interceptor escaped out of pursuit range!');
          }
        } else {
          this.rivalFarTimer = Math.max(0, this.rivalFarTimer - dt * 2);
        }
      }
    }

    // 360-Degree Spherical Camera Orbit + Vertical Pitch + Pinch/Wheel Zoom (including Live Classroom & Theatre Camera)
    if (this.academyLessonFocus?.active) {
      if (Math.abs(this.input.cameraYawDelta) > 0.0001) {
        this.classroomCamYawOffset = THREE.MathUtils.clamp(
          this.classroomCamYawOffset - this.input.cameraYawDelta * this.camSensitivity,
          -1.45,
          1.45
        );
        this.input.cameraYawDelta = 0;
      }
      if (Math.abs(this.input.cameraRotateDir) > 0.01) {
        this.classroomCamYawOffset = THREE.MathUtils.clamp(
          this.classroomCamYawOffset - this.input.cameraRotateDir * 1.9 * this.camSensitivity * dt,
          -1.45,
          1.45
        );
      }
      if (Math.abs(this.input.cameraPitchDelta) > 0.0001) {
        this.classroomCamPitchOffset = THREE.MathUtils.clamp(
          this.classroomCamPitchOffset + this.input.cameraPitchDelta * this.camSensitivity,
          -0.25,
          0.52
        );
        this.input.cameraPitchDelta = 0;
      }
      if (Math.abs(this.input.cameraPitchDir) > 0.01) {
        this.classroomCamPitchOffset = THREE.MathUtils.clamp(
          this.classroomCamPitchOffset + this.input.cameraPitchDir * 1.3 * this.camSensitivity * dt,
          -0.25,
          0.52
        );
      }
      if (Math.abs(this.input.cameraZoomDelta) > 0.0001) {
        this.applyZoomDelta(this.input.cameraZoomDelta);
        this.input.cameraZoomDelta = 0;
      }
    } else if (
      this.theatreSeq &&
      (this.theatreSeq.phase === 'watching_movie' || this.theatreSeq.phase === 'post_reaction')
    ) {
      if (Math.abs(this.input.cameraYawDelta) > 0.0001) {
        this.theatreSeq.theatreCamYaw -= this.input.cameraYawDelta * this.camSensitivity;
        this.input.cameraYawDelta = 0;
      }
      if (Math.abs(this.input.cameraRotateDir) > 0.01) {
        this.theatreSeq.theatreCamYaw -= this.input.cameraRotateDir * 2.25 * this.camSensitivity * dt;
      }
      if (Math.abs(this.input.cameraPitchDelta) > 0.0001) {
        this.theatreSeq.theatreCamPitch = THREE.MathUtils.clamp(
          this.theatreSeq.theatreCamPitch + this.input.cameraPitchDelta * this.camSensitivity,
          -0.55,
          0.85
        );
        this.input.cameraPitchDelta = 0;
      }
      if (Math.abs(this.input.cameraPitchDir) > 0.01) {
        this.theatreSeq.theatreCamPitch = THREE.MathUtils.clamp(
          this.theatreSeq.theatreCamPitch + this.input.cameraPitchDir * 1.45 * this.camSensitivity * dt,
          -0.55,
          0.85
        );
      }
      if (Math.abs(this.input.cameraZoomDelta) > 0.0001) {
        this.applyZoomDelta(this.input.cameraZoomDelta);
        this.input.cameraZoomDelta = 0;
      }
    } else {
      if (this.camManualCooldown > 0) {
        this.camManualCooldown = Math.max(0, this.camManualCooldown - dt);
      }
      if (Math.abs(this.input.cameraYawDelta) > 0.0001) {
        this.camYaw -= this.input.cameraYawDelta * this.camSensitivity;
        this.input.cameraYawDelta = 0;
        this.camManualCooldown = 2.4;
      }
      if (Math.abs(this.input.cameraRotateDir) > 0.01) {
        this.camYaw -= this.input.cameraRotateDir * 2.25 * this.camSensitivity * dt;
        this.camManualCooldown = 2.4;
      }
      if (Math.abs(this.input.cameraPitchDelta) > 0.0001) {
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + this.input.cameraPitchDelta * this.camSensitivity,
          -0.38,
          1.48
        );
        this.input.cameraPitchDelta = 0;
        this.camManualCooldown = 2.4;
      }
      if (Math.abs(this.input.cameraPitchDir) > 0.01) {
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + this.input.cameraPitchDir * 1.45 * this.camSensitivity * dt,
          -0.38,
          1.48
        );
        this.input.cameraPitchDir = 0;
        this.camManualCooldown = 2.4;
      }
      if (Math.abs(this.input.cameraZoomDelta) > 0.0001) {
        this.applyZoomDelta(this.input.cameraZoomDelta);
        this.input.cameraZoomDelta = 0;
      }
    }

    const interactPressed = this.input.interact && !this.prevInteract;
    this.prevInteract = this.input.interact;
    const jumpPressed = this.input.jump && !this.prevJump;
    this.prevJump = this.input.jump;

    // Nearest vehicle & Door-Only Entry Detection (distinguishes Driver Left vs Passenger Right)
    let nearestVeh: ParkedVehicle | null = null;
    let nearestVehDist = 4.6;
    let doorReadyVeh: ParkedVehicle | null = null;
    let doorReadySide: 'left' | 'right' | null = null;
    let doorReadyDist = 2.15;

    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      const d = Math.hypot(v.x - this.playerPos.x, v.z - this.playerPos.z);
      if (d < nearestVehDist) {
        nearestVehDist = d;
        nearestVeh = v;
      }
      for (let di = 0; di < v.rig.doorOffsets.length; di++) {
        const dp = this.getDoorWorldPosition(v, di);
        const dd = Math.hypot(dp.x - this.playerPos.x, dp.z - this.playerPos.z);
        if (dd < doorReadyDist) {
          doorReadyDist = dd;
          doorReadyVeh = v;
          doorReadySide = di === 1 ? 'right' : 'left';
        }
      }
    }

    const flashWaitingEntry = this.getFlashWaitingForPassengerEntry();
    const passengerTriggerOnFoot = Boolean(
      !this.activeVehicle &&
        flashWaitingEntry &&
        ((doorReadyVeh === flashWaitingEntry.car && doorReadySide === 'right') ||
          (this.flashSeq &&
            this.flashSeq.phase === 'park_and_exit' &&
            Math.hypot(
              this.flashSeq.flashPos.x - this.playerPos.x,
              this.flashSeq.flashPos.z - this.playerPos.z
            ) <= 3.1))
    );
    const passengerDoorOccupiedByFlash = Boolean(
      !this.activeVehicle &&
        doorReadyVeh &&
        doorReadySide === 'right' &&
        this.isFlashSeatedInCar(doorReadyVeh)
    );

    // Mission Start Beacons & NPC interaction
    let nearInteractLabel: string | null = null;
    if (passengerTriggerOnFoot) {
      nearInteractLabel = 'Board Flash';
    } else if (passengerDoorOccupiedByFlash) {
      nearInteractLabel = 'Use Driver Door';
    }
    let nearbyStartBeacon: MissionStartBeacon | null = null;
    if (!this.activeMission && !this.pendingMission && !this.cinematicMode) {
      for (const b of this.startBeacons) {
        if (!b.group.visible) continue;
        const d = Math.hypot(b.x - this.playerPos.x, b.z - this.playerPos.z);
        if (d < 2.6 && this.beaconCooldown <= 0) {
          this.startMission(b.missionId);
          break;
        }
        if (d < 5.0) {
          nearbyStartBeacon = b;
          const m = MISSIONS.find((x) => x.id === b.missionId);
          if (m) nearInteractLabel = `Talk to ${m.npcName}`;
          break;
        }
      }
    }

    let canTriggerStepInteract = false;
    if (this.activeMission) {
      const step = this.activeMission.steps[this.missionStepIndex];
      if (step && step.requiresInteract) {
        const d = Math.hypot(step.x - this.playerPos.x, step.z - this.playerPos.z);
        if (d <= step.radius) {
          canTriggerStepInteract = true;
          nearInteractLabel = step.label;
        }
      }
    }

    // Random City Event Interaction Prompt (Free Roam only)
    let canAcceptCityEvent = false;
    let canTriggerEventStep = false;
    if (
      this.currentCityEvent &&
      !this.activeMission &&
      !this.pendingMission &&
      !this.cinematicMode &&
      !this.academyLessonFocus?.active
    ) {
      const ev = this.currentCityEvent;
      if (ev.status === 'available' && !nearbyStartBeacon) {
        const d = Math.hypot(ev.startX - this.playerPos.x, ev.startZ - this.playerPos.z);
        if (d <= ev.def.triggerRadius + 1.2) {
          canAcceptCityEvent = true;
          nearInteractLabel = ev.def.interactPrompt;
        }
      } else if (ev.status === 'active') {
        const evStep = ev.def.steps[ev.stepIdx];
        if (evStep && evStep.requiresInteract) {
          const d = Math.hypot(ev.stepX - this.playerPos.x, ev.stepZ - this.playerPos.z);
          if (d <= evStep.radius + 1.0) {
            canTriggerEventStep = true;
            nearInteractLabel = evStep.label;
          }
        }
      }
    }

    // Optimum Academy Seat, Instructor & Lab Interactive Prompts (when on foot)
    let nearAcademyTrigger = false;
    let nearAcademySeat: AcademySeatSpot | null = null;
    if (
      !this.activeVehicle &&
      !this.academyLessonFocus?.active &&
      !canTriggerStepInteract &&
      !canAcceptCityEvent &&
      !canTriggerEventStep
    ) {
      if (this.seatedChair) {
        nearAcademyTrigger = true;
        nearInteractLabel = 'Attend Class with Prof. Muriel Médard';
      } else if (this.isInsideAcademyBuilding()) {
        if (this.playerPos.y < 2.0) {
          let bestSeatDist = 2.1;
          for (const seat of this.city.academy.seats) {
            const d = Math.hypot(seat.seatX - this.playerPos.x, seat.seatZ - this.playerPos.z);
            if (d < bestSeatDist) {
              bestSeatDist = d;
              nearAcademySeat = seat;
            }
          }
        }
        if (nearAcademySeat) {
          nearInteractLabel = 'Sit Down & Attend Class';
        } else {
          for (const trig of this.city.academy.triggers) {
            const d = Math.hypot(trig.x - this.playerPos.x, trig.z - this.playerPos.z);
            if (d <= trig.radius && Math.abs(this.playerPos.y - trig.y) < 2.2) {
              nearAcademyTrigger = true;
              nearInteractLabel = trig.label;
              break;
            }
          }
        }
      }
    }

    // Optimum Nightclub DJ Booth, Bar & Dance Floor Interactive Triggers
    let nearClubAction: 'bar' | 'dance' | 'dj' | null = null;
    if (
      !this.activeVehicle &&
      !canTriggerStepInteract &&
      !canAcceptCityEvent &&
      !canTriggerEventStep &&
      !nearAcademyTrigger &&
      !nearAcademySeat &&
      this.isInsideNightclubBuilding()
    ) {
      const nc = this.city.nightclub;
      const dBar = Math.hypot(nc.barTrigger.x - this.playerPos.x, nc.barTrigger.z - this.playerPos.z);
      const dDj = Math.hypot(nc.djTrigger.x - this.playerPos.x, nc.djTrigger.z - this.playerPos.z);
      const dDance = Math.hypot(-126.0 - this.playerPos.x, 40.0 - this.playerPos.z);
      if (dDj <= nc.djTrigger.radius) {
        nearClubAction = 'dj';
        nearInteractLabel = this.clubDjPanelOpen
          ? 'Close DJ Booth Controls'
          : 'DJ Booth Music Controls';
      } else if (dBar <= nc.barTrigger.radius) {
        nearClubAction = 'bar';
        nearInteractLabel = 'Order Cyber-Tonic (+Full Health)';
      } else if (dDance <= 6.2 && this.clubVibeCooldown <= 0) {
        nearClubAction = 'dance';
        nearInteractLabel = 'Vibe with Crowd (+35 XP)';
      }
    }

    // Admin Headquarters Desk Interaction Prompt (enabled ONLY when Flash is physically present at his desk)
    let nearAdminTrigger = false;
    if (
      !this.activeVehicle &&
      !this.adminOfficeFocus &&
      !this.academyLessonFocus?.active &&
      !canTriggerStepInteract &&
      !canAcceptCityEvent &&
      !canTriggerEventStep &&
      this.isInsideAdminHq() &&
      Math.abs(this.playerPos.y - 0.41) < 1.8 &&
      this.isFlashPresentAtAdminDesk()
    ) {
      const trig = this.city.adminHq.adminTrigger;
      const dAdmin = Math.hypot(trig.x - this.playerPos.x, trig.z - this.playerPos.z);
      const dFlash = Math.hypot(
        this._flashWorldPos.x - this.playerPos.x,
        this._flashWorldPos.z - this.playerPos.z
      );
      if (dAdmin <= trig.radius && dFlash <= 6.4) {
        nearAdminTrigger = true;
        nearInteractLabel = trig.label;
      }
    }

    // Optimum Theatre VIP Seat & Watch Movie Interaction Prompts
    let nearTheatreSeatTrigger = false;
    let nearTheatreMovieTrigger = false;
    if (
      this.theatreSeq &&
      !this.activeVehicle &&
      !this.adminOfficeFocus &&
      !this.academyLessonFocus?.active
    ) {
      if (
        this.theatreSeq.phase === 'walk_to_seats' &&
        this.isInsideTheatreBuilding() &&
        Math.hypot(
          this.playerPos.x - this.city.theatre.seats.player.seatX,
          this.playerPos.z - this.city.theatre.seats.player.seatZ
        ) <= 4.6
      ) {
        nearTheatreSeatTrigger = true;
        nearInteractLabel = 'Sit Together & Watch Movie';
      } else if (
        this.theatreSeq.phase === 'watching_movie' &&
        (!this.theatreSeq.videoStarted || this.theatreSeq.videoPaused)
      ) {
        nearTheatreMovieTrigger = true;
        nearInteractLabel = this.theatreSeq.videoPaused ? 'Resume Movie' : 'Watch Movie';
      }
    }

    if (
      interactPressed &&
      !this.cinematicMode &&
      (!this.flashSeq || this.flashSeq.phase !== 'arrival_scene') &&
      (!this.campaignSeq ||
        (this.campaignSeq.phase !== 'stage_speech' && this.campaignSeq.phase !== 'finale_cheer')) &&
      !this.vehicleTransition &&
      !this.academyLessonFocus?.active &&
      !this.adminOfficeFocus
    ) {
      soundEngine.unlock();
      if (nearTheatreSeatTrigger) {
        this.seatPlayerForTheatreMovie();
      } else if (nearTheatreMovieTrigger && this.theatreSeq) {
        if (this.theatreSeq.videoPaused) {
          this.resumeTheatreMovie();
        } else {
          this.startTheatreMovie();
        }
      } else if (canTriggerStepInteract) {
        this.triggerCurrentStepAction();
      } else if (canTriggerEventStep) {
        this.advanceCityEventStep();
      } else if (canAcceptCityEvent) {
        this.acceptCityEvent();
      } else if (nearAdminTrigger && this.isFlashPresentAtAdminDesk()) {
        this.setAdminOfficeFocus(true);
        this.callbacks.onOpenAdminOffice();
      } else if (nearAcademySeat) {
        this.sitAtNearestClassroomSeat(nearAcademySeat);
        this.callbacks.onOpenAcademy();
      } else if (nearAcademyTrigger) {
        if (!this.seatedChair && this.playerPos.z < 138.5) {
          this.sitAtNearestClassroomSeat();
        }
        this.callbacks.onOpenAcademy();
      } else if (nearClubAction === 'dj') {
        this.clubDjPanelOpen = !this.clubDjPanelOpen;
        soundEngine.playVoiceChime();
        this.showToast(
          this.clubDjPanelOpen
            ? 'DJ Booth Active — Control Play, Pause, Drop & Lyrics!'
            : 'DJ Booth Controls Closed'
        );
      } else if (nearClubAction === 'bar') {
        this.health = this.maxHealth;
        soundEngine.playPickup(false);
        this.showToast('Optimum Cyber-Tonic served! Health restored to 100%');
      } else if (nearClubAction === 'dance') {
        this.clubVibeCooldown = 22;
        this.startDance(this.lastSelectedDance);
        this.callbacks.onNightclubBonus?.('Optimum Dance Floor Vibe', 35, 15, false);
        this.showToast('Grooving at Optimum Nightclub! +35 XP · +15 Coins');
      } else if (nearbyStartBeacon) {
        this.startMission(nearbyStartBeacon.missionId);
      } else if (passengerTriggerOnFoot) {
        this.triggerFlashPassengerEntry();
      } else if (passengerDoorOccupiedByFlash) {
        this.showToast('Flash is seated in the passenger seat — enter from the left driver door!');
      } else if (this.activeVehicle) {
        this.beginExitVehicle();
      } else if (doorReadyVeh) {
        this.beginEnterVehicle(doorReadyVeh);
      } else if (nearestVeh) {
        this.showToast(`Move to the door of ${nearestVeh.rig.spec.name} to enter!`);
      }
    }

    if (this.customDestination) {
      const dist = Math.hypot(
        this.customDestination.x - this.playerPos.x,
        this.customDestination.z - this.playerPos.z
      );
      if (dist < 4.8) {
        this.showToast(`Arrived at ${this.customDestination.label}`);
        this.clearCustomDestination();
      }
    }

    // Player / Vehicle Physics & Enter/Exit Animations
    const physStartMs = performance.now();
    if (!this.activeVehicle && this.playerHeadlightSpot.intensity > 0) {
      this.playerHeadlightSpot.intensity = 0;
    }
    if (this.cinematicMode) {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(true, false, 0);
      this.cinematicAngle += dt * 0.35;
      const radius = 58;
      this.camera.position.set(
        Math.cos(this.cinematicAngle) * radius,
        44 + Math.sin(this.cinematicAngle * 0.7) * 8,
        Math.sin(this.cinematicAngle) * radius
      );
      this.camera.lookAt(0, 48, 0);
    } else if (this.flashSeq && this.flashSeq.phase === 'arrival_scene') {
      this.updateFlashMissionSequence(dt, elapsed);
    } else if (
      this.campaignSeq &&
      (this.campaignSeq.phase === 'stage_speech' || this.campaignSeq.phase === 'finale_cheer')
    ) {
      this.updateLevel2CampaignSpeechScene(dt, elapsed);
    } else if (this.vehicleTransition) {
      const tr = this.vehicleTransition;
      tr.elapsed += dt;
      const t = Math.min(1, tr.elapsed / tr.duration);
      const ease = t * (2 - t);
      const arcY = Math.sin(t * Math.PI) * 0.45;
      const doorSwing = Math.sin(t * Math.PI);
      tr.vehicle.rig.setDoorOpen('left', doorSwing);

      this.playerPos.lerpVectors(tr.startPos, tr.endPos, ease);
      this.playerPos.y += arcY;
      const yawDiff = Math.atan2(
        Math.sin(tr.endYaw - tr.startYaw),
        Math.cos(tr.endYaw - tr.startYaw)
      );
      this.playerYaw = tr.startYaw + yawDiff * ease;

      this.mascot.root.visible = true;
      this.mascot.root.position.copy(this.playerPos);
      this.mascot.root.rotation.y = this.playerYaw;
      this.mascot.root.rotation.z = 0;
      const isTransitionBike = tr.vehicle.rig.spec.category === 'Bike';
      updateMascotAnimation(
        this.mascot,
        tr.mode === 'enter' ? 'drive' : 'jump',
        elapsed,
        dt,
        0,
        isTransitionBike,
        0
      );

      soundEngine.updateEngine(tr.mode === 'enter', 0);
      soundEngine.updateAmbientCity(true, false, 0);

      if (t >= 1) {
        tr.vehicle.rig.setDoorOpen('left', 0);
        if (tr.mode === 'enter') {
          this.activeVehicle = tr.vehicle;
          this.playerVelX = 0;
          this.playerVelZ = 0;
          this.rebuildCameraVehicleOccluders();
          this.showToast(`Driving ${tr.vehicle.rig.spec.name}`);
        } else {
          this.playerVelX = 0;
          this.playerVelZ = 0;
          this.playerVelY = 0;
          this.playerGrounded = true;
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.rebuildCameraVehicleOccluders();
        }
        this.vehicleTransition = null;
      }
    } else if (this.activeVehicle) {
      const v = this.activeVehicle;
      const spec = v.rig.spec;
      const isBike = spec.category === 'Bike';

      const customPerf = this.progress.vehicleCustomizations?.[spec.id];
      const engineMul = 1 + (customPerf?.engineTier ?? 0) * 0.085;
      const accelMul = 1 + (customPerf?.engineTier ?? 0) * 0.12;
      const turnMul = 1 + (customPerf?.handlingTier ?? 0) * 0.1;
      const boostMul = 1.28 + (customPerf?.turboTier ?? 0) * 0.11;
      const effMaxSpeed = spec.maxSpeed * engineMul;
      const effAccel = spec.accel * accelMul;
      const effTurnSpeed = spec.turnSpeed * turnMul;

      const waitingForReturnPassenger = Boolean(
        (this.campaignSeq &&
          ((this.campaignSeq.phase === 'return_walk_car' && !this.campaignSeq.flashInCar) ||
            (this.campaignSeq.phase === 'flash_boards' && this.campaignSeq.boardingStage === 1))) ||
          (this.theatreSeq &&
            this.theatreSeq.phase === 'flash_boards' &&
            this.theatreSeq.boardingStage === 1) ||
          (this.flashSeq && this.flashSeq.phase === 'flash_boarding')
      );
      const waitWarnCooldown = this.campaignSeq
        ? this.campaignSeq.warnCooldown
        : this.theatreSeq
        ? this.theatreSeq.warnCooldown
        : this.flashSeq
        ? this.flashSeq.airportCarWarnCooldown
        : 0;
      if (waitingForReturnPassenger && Math.abs(this.input.moveY) > 0.1 && waitWarnCooldown <= 0) {
        if (this.campaignSeq) {
          this.campaignSeq.warnCooldown = 2.6;
        } else if (this.theatreSeq) {
          this.theatreSeq.warnCooldown = 2.6;
        } else if (this.flashSeq) {
          this.flashSeq.airportCarWarnCooldown = 2.6;
        }
        this.showToast('Wait for Flash to finish entering the passenger seat before driving!');
      }

      const throttle = waitingForReturnPassenger ? 0 : this.input.moveY;
      const steerInput = -this.input.moveX;
      const boosting = !waitingForReturnPassenger && this.input.boost && throttle > 0.1;
      const topSpeed = boosting ? effMaxSpeed * boostMul : effMaxSpeed;
      const prevSpeed = v.speed;
      const isBraking =
        waitingForReturnPassenger || this.input.brake || (throttle < -0.1 && v.speed > 0.8);

      if (this.input.brake || waitingForReturnPassenger) {
        v.speed = THREE.MathUtils.damp(v.speed, 0, isBike ? 9.5 : 8.8, dt);
        if (Math.abs(v.speed) < 0.28) v.speed = 0;
      } else if (throttle < -0.1 && v.speed > 0.6) {
        // Active hydraulic braking before reverse engages
        v.speed = THREE.MathUtils.damp(v.speed, 0, 8.8, dt);
      } else if (Math.abs(throttle) > 0.05) {
        const speedNorm = THREE.MathUtils.clamp(Math.abs(v.speed) / topSpeed, 0, 1);
        const torqueCurve = 1.0 - speedNorm * 0.28;
        const accelRate =
          throttle > 0
            ? (boosting ? effAccel * 1.45 : effAccel) * torqueCurve
            : effAccel * 0.65;
        v.speed += throttle * accelRate * dt;
        v.speed = THREE.MathUtils.clamp(v.speed, -effMaxSpeed * 0.36, topSpeed);
      } else {
        v.speed = THREE.MathUtils.damp(v.speed, 0, 5.4, dt);
        if (Math.abs(v.speed) < 0.22) v.speed = 0;
      }

      const targetSteer = steerInput * (isBike ? 0.44 : 0.54);
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, isBike ? 13 : 10, dt);

      const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) / 5.5, 0, 1);
      const speedRatio = THREE.MathUtils.clamp(Math.abs(v.speed) / effMaxSpeed, 0, 1.25);
      const stabilityScale = 1.0 - Math.min(1, speedRatio) * (isBike ? 0.26 : 0.34);
      const reverseSign = v.speed >= -0.2 ? 1 : -1;
      v.yaw += steerInput * effTurnSpeed * stabilityScale * speedFactor * reverseSign * dt;

      const nextX = v.x + Math.sin(v.yaw) * v.speed * dt;
      const nextZ = v.z + Math.cos(v.yaw) * v.speed * dt;
      const colRes = this.resolveDrivingVehicleCollisions(v, nextX, nextZ);
      const ab = this.city.academy.bounds;
      const nb = this.city.nightclub.bounds;
      const tb = this.city.theatre.bounds;
      const inAcademyShell =
        colRes.x >= ab.minX - 1.4 &&
        colRes.x <= ab.maxX + 1.4 &&
        colRes.z >= ab.minZ - 1.4 &&
        colRes.z <= ab.maxZ + 1.4;
      const inClubShell =
        colRes.x >= nb.minX - 1.4 &&
        colRes.x <= nb.maxX + 1.4 &&
        colRes.z >= nb.minZ - 1.4 &&
        colRes.z <= nb.maxZ + 1.4;
      const inTheatreShell =
        colRes.x >= tb.minX - 1.4 &&
        colRes.x <= tb.maxX + 1.4 &&
        colRes.z >= tb.minZ - 1.4 &&
        colRes.z <= tb.maxZ + 1.4;
      if (inAcademyShell || inClubShell || inTheatreShell) {
        v.speed = -Math.sign(v.speed || 1) * 2.5;
      } else {
        if (colRes.collided) {
          const fwdX = Math.sin(v.yaw);
          const fwdZ = Math.cos(v.yaw);
          const headOnDot = Math.abs(fwdX * colRes.normalX + fwdZ * colRes.normalZ);
          if (headOnDot > 0.72) {
            if (Math.abs(v.speed) > 8) {
              soundEngine.playImpact(colRes.impactStrength);
            }
            v.speed *= 0.28;
          } else {
            if (Math.abs(v.speed) > 12) {
              soundEngine.playImpact(colRes.impactStrength * 0.45);
            }
            // Glancing scrape slides smoothly along walls & curbs
            v.speed *= Math.max(0.55, 1.0 - headOnDot * 0.55);
          }
        }
        v.x = colRes.x;
        v.z = colRes.z;
      }

      const groundY = this.getGroundHeightAt(v.x, v.z);
      v.rig.root.position.set(
        v.x,
        THREE.MathUtils.damp(v.rig.root.position.y, groundY, 14, dt),
        v.z
      );
      v.rig.root.rotation.y = v.yaw;

      // Suspension corner roll / bike lean + acceleration squat / brake dive
      const rollTarget = isBike
        ? -steerInput * speedFactor * (0.32 + Math.min(1, speedRatio) * 0.14)
        : steerInput * speedFactor * 0.072;
      const accelDiff = (v.speed - prevSpeed) / Math.max(dt, 0.008);
      const pitchTarget = THREE.MathUtils.clamp(
        isBraking && Math.abs(v.speed) > 1.5
          ? (isBike ? 0.07 : 0.048)
          : -accelDiff * (isBike ? 0.0022 : 0.0014),
        isBike ? -0.08 : -0.05,
        isBike ? 0.08 : 0.055
      );
      v.rig.chassisGroup.rotation.z = THREE.MathUtils.damp(
        v.rig.chassisGroup.rotation.z,
        rollTarget,
        isBike ? 9 : 10,
        dt
      );
      v.rig.chassisGroup.rotation.x = THREE.MathUtils.damp(
        v.rig.chassisGroup.rotation.x,
        pitchTarget,
        9,
        dt
      );
      v.rig.chassisGroup.position.y = Math.sin(elapsed * 22) * speedFactor * 0.008;

      // Turbo afterburner exhaust flames
      v.rig.setBoostActive(boosting, elapsed);

      // Working brake lights & amber turn indicators
      const isNight = this.isNightNow();
      v.rig.taillightMat.emissiveIntensity =
        isBraking || v.speed < -0.25 ? 3.5 : isNight ? 1.65 : 1.15;
      const blinkOn = Math.sin(elapsed * 11.5) > 0;
      v.rig.leftIndicatorMat.emissiveIntensity =
        steerInput > 0.22 && blinkOn ? 2.8 : 0.14;
      v.rig.rightIndicatorMat.emissiveIntensity =
        steerInput < -0.22 && blinkOn ? 2.8 : 0.14;

      const useSpot =
        !this.isSoftwareGl &&
        isNight &&
        (this.graphicsQuality === 'high' || this.graphicsQuality === 'ultra');
      this.playerHeadlightSpot.intensity = useSpot ? 38 : 0;
      if (useSpot) {
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        this.playerHeadlightSpot.position.set(v.x + fwdX * 1.8, groundY + 0.86, v.z + fwdZ * 1.8);
        this.playerHeadlightSpot.target.position.set(v.x + fwdX * 18, groundY + 0.15, v.z + fwdZ * 18);
      }

      const wheelSpin = (v.speed / 0.39) * dt;
      v.rig.wheels.forEach((w) => {
        w.rotation.x += wheelSpin;
      });
      v.rig.frontWheelPivots.forEach((p) => {
        p.rotation.y = v.steerAngle;
      });
      if (v.rig.steeringWheel) {
        v.rig.steeringWheel.rotation.z = v.steerAngle * 2.1;
      }

      this.playerPos.set(v.x, groundY, v.z);
      this.playerYaw = v.yaw;

      // Attach mascot visibly inside left-hand driver seat (or bike saddle)
      const seatWorld = this.getSeatWorldPosition(v);
      this.mascot.root.visible = true;
      this.mascot.root.position.copy(seatWorld);
      this.mascot.root.rotation.y = v.yaw;
      this.mascot.root.rotation.z = isBike ? v.rig.chassisGroup.rotation.z : 0;
      updateMascotAnimation(
        this.mascot,
        'drive',
        elapsed,
        dt,
        steerInput,
        isBike,
        throttle
      );

      // In Follow mode, only realign behind vehicle when moving and user hasn't rotated recently
      if (!this.camFreeLook && this.camManualCooldown <= 0 && Math.abs(v.speed) > 2.5) {
        const diffYaw = Math.atan2(
          Math.sin(v.yaw + Math.PI - this.camYaw),
          Math.cos(v.yaw + Math.PI - this.camYaw)
        );
        this.camYaw += diffYaw * (1 - Math.exp(-3.2 * dt));
      }

      const targetFov = 64 + Math.min(1.2, speedRatio) * 14;
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
        this.camera.updateProjectionMatrix();
      }
      soundEngine.updateEngine(true, Math.min(1.2, speedRatio));
      soundEngine.updateAmbientCity(true, true, Math.min(1.2, speedRatio));
    } else if (
      this.theatreSeq &&
      (this.theatreSeq.phase === 'watching_movie' || this.theatreSeq.phase === 'post_reaction')
    ) {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(false, false, 0);
      const seats = this.city.theatre.seats;
      this.mascot.root.visible = true;
      this.mascot.root.rotation.z = 0;
      this.playerPos.set(
        seats.player.seatX,
        seats.player.seatY - 0.14,
        seats.player.seatZ
      );
      this.playerVelY = 0;
      this.playerGrounded = true;
      this.playerYaw = seats.player.yaw;
      this.mascot.root.position.copy(this.playerPos);
      this.mascot.root.rotation.y = this.playerYaw;
      updateMascotAnimation(this.mascot, 'sit', elapsed, dt);
    } else if (this.seatedChair) {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(true, false, 0);
      this.mascot.root.visible = true;
      this.mascot.root.rotation.z = 0;

      if (!this.academyLessonFocus?.active) {
        const moveMag = Math.hypot(this.input.moveX, this.input.moveY);
        if (jumpPressed || moveMag > 0.45) {
          this.standUpFromChair();
        }
      }
      if (this.seatedChair) {
        this.playerPos.set(
          this.seatedChair.seatX,
          this.seatedChair.seatY - 0.14,
          this.seatedChair.seatZ
        );
        this.playerYaw = this.seatedChair.yaw;
        this.mascot.root.position.copy(this.playerPos);
        this.mascot.root.rotation.y = this.playerYaw;
        updateMascotAnimation(this.mascot, 'sit', elapsed, dt);
      }
    } else if (this.academyLessonFocus?.active || this.adminOfficeFocus) {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(true, false, 0);
      this.mascot.root.visible = true;
      if (this.adminOfficeFocus) {
        // Settle player cleanly in front-right of Admin desk facing Flash so both characters appear in shot
        const convX = 0.76;
        const convZ = -1.68;
        const convY = this.city.adminHq.getFloorHeight(convX, convZ);
        const lerpA = 1 - Math.exp(-9 * dt);
        this.playerPos.x = THREE.MathUtils.lerp(this.playerPos.x, convX, lerpA);
        this.playerPos.y = THREE.MathUtils.lerp(this.playerPos.y, convY, lerpA);
        this.playerPos.z = THREE.MathUtils.lerp(this.playerPos.z, convZ, lerpA);
        const targetYaw = Math.atan2(0 - this.playerPos.x, -4.78 - this.playerPos.z);
        const yawDiff = Math.atan2(
          Math.sin(targetYaw - this.playerYaw),
          Math.cos(targetYaw - this.playerYaw)
        );
        this.playerYaw += yawDiff * (1 - Math.exp(-10 * dt));
      }
      this.mascot.root.position.copy(this.playerPos);
      this.mascot.root.rotation.y = this.playerYaw;
      updateMascotAnimation(this.mascot, 'idle', elapsed, dt);
    } else {
      soundEngine.updateEngine(false, 0);
      soundEngine.updateAmbientCity(true, false, 0);
      this.mascot.root.visible = true;
      this.mascot.root.rotation.z = 0;

      if (Math.abs(this.camera.fov - 62) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 62, 6, dt);
        this.camera.updateProjectionMatrix();
      }

      const inputMag = Math.hypot(this.input.moveX, this.input.moveY);
      const isMovingInput = inputMag > 0.06;
      if ((isMovingInput || jumpPressed) && this.activeDance !== 'none') {
        this.stopDance(true);
      }
      const isSprinting = isMovingInput && this.input.sprint;
      const maxMoveSpeed = isSprinting ? 13.8 : 7.4;

      let targetVx = 0;
      let targetVz = 0;
      let moveDirX = 0;
      let moveDirZ = 0;
      if (isMovingInput) {
        const camForwardX = -Math.sin(this.camYaw);
        const camForwardZ = -Math.cos(this.camYaw);
        const camRightX = Math.cos(this.camYaw);
        const camRightZ = -Math.sin(this.camYaw);

        const rawDirX = camForwardX * this.input.moveY + camRightX * this.input.moveX;
        const rawDirZ = camForwardZ * this.input.moveY + camRightZ * this.input.moveX;
        const norm = Math.hypot(rawDirX, rawDirZ) || 1;
        moveDirX = rawDirX / norm;
        moveDirZ = rawDirZ / norm;

        // Analog responsiveness curve: gentle thumb tilt = natural slow walk, full push = full speed
        const analogMag = Math.min(1, Math.max(0, (inputMag - 0.06) / 0.94));
        const speedCurve = 0.3 + 0.7 * Math.pow(analogMag, 1.1);
        const targetSpeed = maxMoveSpeed * speedCurve;
        targetVx = moveDirX * targetSpeed;
        targetVz = moveDirZ * targetSpeed;
      }

      const velDot = this.playerVelX * moveDirX + this.playerVelZ * moveDirZ;
      const isReversing = isMovingInput && velDot < -0.5;
      const accelLambda = !this.playerGrounded
        ? 8.0
        : isMovingInput
        ? isReversing
          ? 22.0
          : isSprinting
          ? 14.5
          : 17.5
        : 18.5;

      this.playerVelX = THREE.MathUtils.damp(this.playerVelX, targetVx, accelLambda, dt);
      this.playerVelZ = THREE.MathUtils.damp(this.playerVelZ, targetVz, accelLambda, dt);
      if (!isMovingInput && Math.hypot(this.playerVelX, this.playerVelZ) < 0.08) {
        this.playerVelX = 0;
        this.playerVelZ = 0;
      }

      const prevX = this.playerPos.x;
      const prevZ = this.playerPos.z;
      const desiredStepX = this.playerVelX * dt;
      const desiredStepZ = this.playerVelZ * dt;
      const targetX = prevX + desiredStepX;
      const targetZ = prevZ + desiredStepZ;
      const colRes = this.resolveOnFootCollisions(targetX, targetZ, 0.52);

      let movedX = colRes.x - prevX;
      let movedZ = colRes.z - prevZ;
      let actualDist = Math.hypot(movedX, movedZ);
      const plannedDist = Math.hypot(desiredStepX, desiredStepZ);

      // Axis-separated slide recovery prevents diagonal wall/curb grazing from stalling movement
      if (
        isMovingInput &&
        plannedDist > 0.002 &&
        actualDist < plannedDist * 0.45 &&
        Math.abs(desiredStepX) > 0.001 &&
        Math.abs(desiredStepZ) > 0.001
      ) {
        const candX = this.resolveOnFootCollisions(prevX + desiredStepX, prevZ, 0.52);
        const distCandX = Math.hypot(candX.x - prevX, candX.z - prevZ);
        const candZ = this.resolveOnFootCollisions(prevX, prevZ + desiredStepZ, 0.52);
        const distCandZ = Math.hypot(candZ.x - prevX, candZ.z - prevZ);
        if (distCandX > actualDist && distCandX >= distCandZ) {
          colRes.x = candX.x;
          colRes.z = candX.z;
          movedX = colRes.x - prevX;
          movedZ = colRes.z - prevZ;
          actualDist = distCandX;
        } else if (distCandZ > actualDist) {
          colRes.x = candZ.x;
          colRes.z = candZ.z;
          movedX = colRes.x - prevX;
          movedZ = colRes.z - prevZ;
          actualDist = distCandZ;
        }
      }

      this.playerPos.x = colRes.x;
      this.playerPos.z = colRes.z;
      const actualHorizSpeed = dt > 0.0001 ? actualDist / dt : 0;

      // Cancel ONLY inward velocity component into obstacle normal while preserving smooth tangential slide
      const pushX = colRes.x - targetX;
      const pushZ = colRes.z - targetZ;
      const pushLen = Math.hypot(pushX, pushZ);
      if (pushLen > 0.001) {
        const nx = pushX / pushLen;
        const nz = pushZ / pushLen;
        const inwardDot = this.playerVelX * nx + this.playerVelZ * nz;
        if (inwardDot < 0) {
          this.playerVelX -= inwardDot * nx;
          this.playerVelZ -= inwardDot * nz;
        }
      }

      // Advance stride cycle strictly proportional to real ground movement (eliminates foot sliding!)
      if (this.playerGrounded && actualHorizSpeed > 0.14) {
        const sprintBlend = THREE.MathUtils.clamp((actualHorizSpeed - 7.0) / 6.6, 0, 1);
        const radPerMeter = THREE.MathUtils.lerp(1.62, 1.12, sprintBlend);
        const prevStepIdx = Math.floor(this.playerStridePhase / Math.PI);
        this.playerStridePhase += actualDist * radPerMeter;
        const nextStepIdx = Math.floor(this.playerStridePhase / Math.PI);
        if (nextStepIdx !== prevStepIdx) {
          soundEngine.playFootstep(sprintBlend > 0.45);
        }
        if (this.playerStridePhase > Math.PI * 200) {
          this.playerStridePhase -= Math.PI * 200;
        }
      }

      // Smooth character facing rotation & curve lean banking
      let targetBank = 0;
      if (isMovingInput) {
        const targetYaw = Math.atan2(moveDirX, moveDirZ);
        const yawDiff = Math.atan2(
          Math.sin(targetYaw - this.playerYaw),
          Math.cos(targetYaw - this.playerYaw)
        );
        targetBank = THREE.MathUtils.clamp(yawDiff * 1.8, -1, 1);
        const turnRate = this.playerGrounded ? 15.0 : 8.5;
        this.playerYaw += yawDiff * (1 - Math.exp(-turnRate * dt));
      } else if (actualHorizSpeed > 1.2) {
        const targetYaw = Math.atan2(movedX, movedZ);
        const yawDiff = Math.atan2(
          Math.sin(targetYaw - this.playerYaw),
          Math.cos(targetYaw - this.playerYaw)
        );
        this.playerYaw += yawDiff * (1 - Math.exp(-10 * dt));
      }
      this.playerTurnBank = THREE.MathUtils.damp(this.playerTurnBank, targetBank, 12, dt);

      // Gentle third-person camera follow on foot when not manually rotating or in Free Look mode
      if (!this.camFreeLook && this.camManualCooldown <= 0 && actualHorizSpeed > 2.1) {
        const diffCam = Math.atan2(
          Math.sin(this.playerYaw + Math.PI - this.camYaw),
          Math.cos(this.playerYaw + Math.PI - this.camYaw)
        );
        const forwardAlign = Math.cos(diffCam);
        if (forwardAlign > -0.25) {
          const followRate =
            1.35 *
            THREE.MathUtils.clamp(actualHorizSpeed / 7.4, 0, 1.15) *
            (0.45 + 0.55 * Math.max(0, forwardAlign));
          this.camYaw += diffCam * (1 - Math.exp(-followRate * dt));
        }
      }

      // Enforce Nightclub VIP Lounge Rank 2+ gate & award first-time VIP access bonus
      const vb = this.city.nightclub.vipBounds;
      if (
        this.playerPos.x >= vb.minX - 0.3 &&
        this.playerPos.x <= vb.maxX + 0.3 &&
        this.playerPos.z >= vb.minZ &&
        this.playerPos.z <= vb.maxZ
      ) {
        if (this.progress.level < 2) {
          this.playerPos.z = vb.minZ - 0.65;
          if (this.clubVipWarnCooldown <= 0) {
            this.clubVipWarnCooldown = 3.2;
            soundEngine.playDamage();
            this.showToast('VIP Lounge requires Reputation Rank 2 (RLNC Specialist · 350 XP)');
          }
        } else if (!this.progress.clubVipClaimed) {
          soundEngine.playClubCheer();
          this.callbacks.onNightclubBonus?.('VIP Lounge Access Unlocked!', 120, 100, true);
          this.showToast('VIP Lounge Unlocked! +120 XP · +100 Coins');
        }
      }

      const groundY = this.getGroundHeightAt(this.playerPos.x, this.playerPos.z);
      if (jumpPressed) {
        this.jumpBufferTimer = 0.13;
      } else if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.playerGrounded) {
        this.coyoteTimer = 0.11;
      } else if (this.coyoteTimer > 0) {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      if (this.jumpBufferTimer > 0 && (this.playerGrounded || this.coyoteTimer > 0)) {
        soundEngine.unlock();
        this.playerVelY = 9.2;
        this.playerGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        soundEngine.playJump();
      }

      const stepDiff = groundY - this.playerPos.y;
      if (this.playerGrounded && stepDiff <= 0.65 && stepDiff >= -0.45) {
        // Smoothly glide across sidewalk curbs & stairs with zero vertical snap/pop
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY, 24, dt);
        if (Math.abs(this.playerPos.y - groundY) < 0.002) {
          this.playerPos.y = groundY;
        }
        this.playerVelY = 0;
        this.playerGrounded = true;
      } else {
        if (this.playerGrounded && stepDiff < -0.45) {
          this.playerGrounded = false;
        }
        const impactVelY = this.playerVelY;
        this.playerVelY -= 24 * dt;
        this.playerPos.y += this.playerVelY * dt;
        if (this.playerPos.y <= groundY) {
          if (!this.wasPlayerGrounded && impactVelY < -3.2) {
            this.landingCompression = Math.min(0.14, Math.abs(impactVelY) * 0.014);
          }
          this.playerPos.y = groundY;
          this.playerVelY = 0;
          this.playerGrounded = true;
        }
      }
      this.wasPlayerGrounded = this.playerGrounded;
      this.landingCompression = THREE.MathUtils.damp(this.landingCompression, 0, 14, dt);

      this.mascot.root.position.copy(this.playerPos);
      this.mascot.root.rotation.y = this.playerYaw;

      const velMag = Math.hypot(this.playerVelX, this.playerVelZ);
      const isMovingAnim = isMovingInput
        ? actualHorizSpeed > 0.06 || velMag > 0.22
        : actualHorizSpeed > 0.18;
      const isDancingOnFoot = !isMovingInput && !isMovingAnim && this.playerGrounded && this.activeDance !== 'none';
      const animMode = !this.playerGrounded
        ? 'jump'
        : actualHorizSpeed > 9.2
        ? 'run'
        : isMovingAnim
        ? 'walk'
        : isDancingOnFoot
        ? 'dance'
        : 'idle';
      updateMascotAnimation(
        this.mascot,
        animMode,
        animMode === 'dance' ? this.currentBeatCount : elapsed,
        dt,
        0,
        false,
        0,
        this.playerTurnBank,
        this.landingCompression,
        this.activeDance,
        beatPulse,
        {
          stridePhase: this.playerStridePhase,
          moveSpeed: actualHorizSpeed,
          velY: this.playerVelY,
        }
      );

      if (this.health < this.maxHealth && this.damageCooldown <= 0) {
        this.health = Math.min(this.maxHealth, this.health + dt * 4);
      }
    }

    const vehCullDistSq =
      this.graphicsQuality === 'low'
        ? 120 * 120
        : this.graphicsQuality === 'medium'
        ? 170 * 170
        : 240 * 240;
    for (let i = 0; i < this.vehicles.length; i++) {
      const pv = this.vehicles[i];
      const keepVisible =
        pv === this.activeVehicle ||
        pv === this.vehicleTransition?.vehicle ||
        pv === this.flashSeq?.car ||
        pv === this.campaignSeq?.car ||
        pv === this.theatreSeq?.car;
      if (keepVisible) {
        pv.rig.root.visible = true;
        pv.rig.updateRoofAnimation?.(dt);
      } else {
        const vdx = pv.x - this.playerPos.x;
        const vdz = pv.z - this.playerPos.z;
        const nearVeh = vdx * vdx + vdz * vdz < vehCullDistSq;
        pv.rig.root.visible = nearVeh;
        if (nearVeh) {
          pv.rig.updateRoofAnimation?.(dt);
        }
      }
    }

    if (this.flashSeq && this.flashSeq.phase !== 'arrival_scene') {
      this.updateLevel1PlayableFlash(dt, elapsed);
    }
    if (
      this.campaignSeq &&
      this.campaignSeq.phase !== 'stage_speech' &&
      this.campaignSeq.phase !== 'finale_cheer'
    ) {
      this.updateLevel2Campaign(dt, elapsed);
    }
    if (this.theatreSeq) {
      this.updateLevel3Theatre(dt, elapsed);
    }
    const physicsMs = performance.now() - physStartMs;

    // Full 360° Spherical Damped Camera (with Rotatable & Zoomable Over-the-Shoulder Classroom Framing)
    const campaignCameraLock = Boolean(
      this.campaignSeq &&
        (this.campaignSeq.phase === 'stage_speech' || this.campaignSeq.phase === 'finale_cheer')
    );
    if (
      !this.cinematicMode &&
      !(this.flashSeq && this.flashSeq.phase === 'arrival_scene') &&
      !campaignCameraLock
    ) {
      if (this.academyLessonFocus?.active) {
        const seatX = this.seatedChair?.seatX ?? this.playerPos.x;
        const seatY = this.seatedChair ? this.seatedChair.seatY - 0.14 : this.playerPos.y;
        const seatZ = this.seatedChair?.seatZ ?? this.playerPos.z;

        // Subtle focus drift toward Prof. Muriel Médard, Smart Board, or 3D Demo Stage while framing player
        const focusX =
          this.academyLessonFocus.focusMode === 'lab' || this.academyTeacherFocus === 'demo'
            ? 27.2
            : this.academyTeacherFocus === 'smartboard'
            ? 31.6
            : 29.4;
        const focusY =
          this.academyLessonFocus.focusMode === 'lab' || this.academyTeacherFocus === 'demo'
            ? 1.35
            : this.academyTeacherFocus === 'smartboard'
            ? 2.05
            : 1.62;
        const focusZ = 143.2;

        // Rotate view offset smoothly around the seated player's classroom perspective
        const sinO = Math.sin(this.classroomCamYawOffset);
        const cosO = Math.cos(this.classroomCamYawOffset);
        const relLookX = focusX - seatX;
        const relLookZ = focusZ - seatZ;
        _v2.set(
          seatX + (relLookX * cosO - relLookZ * sinO),
          focusY + this.classroomCamPitchOffset * 2.2,
          seatZ + (relLookX * sinO + relLookZ * cosO)
        );

        // Over-the-right-shoulder offset behind seated player, scalable by classroomCamZoom
        const shoulderX = 1.08;
        const shoulderZ = -this.classroomCamZoom;
        const rotCamX = shoulderX * cosO - shoulderZ * sinO;
        const rotCamZ = shoulderX * sinO + shoulderZ * cosO;
        const camY = seatY + 1.56 + this.classroomCamPitchOffset * 1.45;

        const cb = this.city.academy.classroomBounds;
        _safeCam.set(
          THREE.MathUtils.clamp(seatX + rotCamX, cb.minX + 0.65, cb.maxX - 0.65),
          THREE.MathUtils.clamp(camY, 0.9, 5.55),
          THREE.MathUtils.clamp(seatZ + rotCamZ, cb.minZ + 0.65, cb.maxZ - 0.8)
        );

        this.camCurrentLook.lerp(_v2, 1 - Math.exp(-8 * dt));
        this.camCurrentPos.lerp(_safeCam, 1 - Math.exp(-8 * dt));
        this.camera.position.copy(this.camCurrentPos);
        this.camera.lookAt(this.camCurrentLook);
      } else if (this.adminOfficeFocus) {
        // Medium-distance third-person conversation framing keeping both Flash & Player visible
        // with HQ desk, monitors, nameplate & backdrop sign cleanly above the bottom conversation panel
        _v2.set(0.24, 0.90, -2.35);
        _desiredCam.set(-1.15, 2.28, 3.45);
        this.resolveCameraOcclusion(_v2, _desiredCam, _safeCam);
        const hb = this.city.adminHq.bounds;
        _safeCam.set(
          THREE.MathUtils.clamp(_safeCam.x, hb.minX + 1.1, hb.maxX - 1.1),
          THREE.MathUtils.clamp(_safeCam.y, 1.05, 5.1),
          THREE.MathUtils.clamp(_safeCam.z, hb.minZ + 1.1, hb.maxZ - 1.1)
        );

        const camLerp = 1 - Math.exp(-6.5 * dt);
        this.camCurrentLook.lerp(_v2, camLerp);
        this.camCurrentPos.lerp(_safeCam, camLerp);
        this.camera.position.copy(this.camCurrentPos);
        this.camera.lookAt(this.camCurrentLook);

        const convFov =
          this.camera.aspect < 0.85
            ? THREE.MathUtils.clamp(62 + (0.85 - this.camera.aspect) * 28, 62, 74)
            : 62;
        if (Math.abs(this.camera.fov - convFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, convFov, 7, dt);
          this.camera.updateProjectionMatrix();
        }
      } else if (
        this.theatreSeq &&
        (this.theatreSeq.phase === 'watching_movie' || this.theatreSeq.phase === 'post_reaction')
      ) {
        // Free 360-degree rotatable, zoomable, anti-clipping cinema auditorium camera
        const ab = this.city.theatre.auditoriumBounds;
        const tYaw = this.theatreSeq.theatreCamYaw;
        const tPitch = this.theatreSeq.theatreCamPitch;
        const tDist = this.theatreSeq.theatreCamDist;
        const upwardTiltLift = tPitch < 0 ? Math.abs(tPitch) * 3.8 : 0;

        _v2.set(126.0, 2.02 + upwardTiltLift, -46.8);

        const cosPitch = Math.cos(tPitch);
        const sinPitch = Math.sin(tPitch);
        const rawCamX = _v2.x + Math.sin(tYaw) * cosPitch * tDist;
        const rawCamZ = _v2.z + Math.cos(tYaw) * cosPitch * tDist;
        const rawCamY = _v2.y + sinPitch * tDist;
        _desiredCam.set(rawCamX, rawCamY, rawCamZ);

        this.resolveCameraOcclusion(_v2, _desiredCam, _safeCam);
        _safeCam.x = THREE.MathUtils.clamp(_safeCam.x, ab.minX + 0.85, ab.maxX - 0.85);
        _safeCam.z = THREE.MathUtils.clamp(_safeCam.z, -62.0, ab.maxZ - 0.75);

        let minCamY = this.city.theatre.getFloorHeight(_safeCam.x, _safeCam.z) + 0.65;
        // Prevent clipping through seat rows, audience members, Flash, or Player
        for (const sr of this.city.theatre.seatRows) {
          if (Math.abs(_safeCam.z - sr.seatZ) <= 0.92) {
            const inSideSeats = Math.abs(_safeCam.x - 126.0) >= 2.35;
            const inVipSeats = Math.abs(sr.seatZ + 46.5) < 0.2 && Math.abs(_safeCam.x - 126.0) <= 2.15;
            if (inSideSeats || inVipSeats) {
              minCamY = Math.max(minCamY, sr.floorY + 1.85);
            }
          }
        }
        _safeCam.y = THREE.MathUtils.clamp(_safeCam.y, minCamY, 10.6);

        const camLerp = 1 - Math.exp(-12 * dt);
        this.camCurrentLook.lerp(_v2, camLerp);
        this.camCurrentPos.lerp(_safeCam, camLerp);
        this.camera.position.copy(this.camCurrentPos);
        this.camera.lookAt(this.camCurrentLook);

        const theatreFov =
          this.camera.aspect < 0.9
            ? THREE.MathUtils.clamp(64 + (0.9 - this.camera.aspect) * 24, 64, 76)
            : 64;
        if (Math.abs(this.camera.fov - theatreFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, theatreFov, 7, dt);
          this.camera.updateProjectionMatrix();
        }
      } else {
        const insideAcademy = this.isInsideAcademyBuilding();
        const insideClub = this.isInsideNightclubBuilding();
        const insideAdminHq = this.isInsideAdminHq();
        const insideTheatre = this.isInsideTheatreBuilding();
        const targetZoom = this.activeVehicle
          ? this.camZoomDriving
          : insideAcademy
          ? Math.min(this.camZoomOnFoot, 4.5)
          : insideClub
          ? Math.min(this.camZoomOnFoot, 4.8)
          : insideAdminHq
          ? Math.min(this.camZoomOnFoot, 4.2)
          : insideTheatre
          ? Math.min(this.camZoomOnFoot, 4.4)
          : this.camZoomOnFoot;
        this.camCurrentDist = THREE.MathUtils.damp(this.camCurrentDist, targetZoom, 10, dt);

        const activePitch =
          insideAcademy || insideClub || insideAdminHq || insideTheatre
            ? THREE.MathUtils.clamp(this.camPitch, -0.24, insideClub ? 0.62 : 0.68)
            : this.camPitch;
        const cosPitch = Math.cos(activePitch);
        const sinPitch = Math.sin(activePitch);

        // When looking upward (negative pitch), lift lookTarget slightly so rooftops & sky frame clearly
        const upwardLift = activePitch < 0 ? Math.abs(activePitch) * 4.2 : 0;
        const baseTargetY = this.playerPos.y + (this.activeVehicle ? 1.45 : 1.72) + upwardLift;
        const lookTarget = _v2.set(this.playerPos.x, baseTargetY, this.playerPos.z);
        this.camCurrentLook.lerp(lookTarget, 1 - Math.exp(-15 * dt));

        const rawCamX = this.camCurrentLook.x + Math.sin(this.camYaw) * cosPitch * this.camCurrentDist;
        const rawCamZ = this.camCurrentLook.z + Math.cos(this.camYaw) * cosPitch * this.camCurrentDist;
        const rawCamY = this.camCurrentLook.y + sinPitch * this.camCurrentDist;
        const floorY = this.getGroundHeightAt(rawCamX, rawCamZ) + 0.45;
        const maxCamY =
          insideAcademy && this.playerPos.y < 4.5
            ? 5.65
            : insideClub && this.playerPos.y < 8.5
            ? 8.2
            : insideAdminHq && this.playerPos.y < 5.5
            ? 5.35
            : insideTheatre && this.playerPos.y < 10.5
            ? 10.2
            : 999;
        _desiredCam.set(rawCamX, Math.min(maxCamY, Math.max(floorY, rawCamY)), rawCamZ);

        this.resolveCameraOcclusion(this.camCurrentLook, _desiredCam, _safeCam);
        _safeCam.y = Math.min(
          maxCamY,
          Math.max(this.getGroundHeightAt(_safeCam.x, _safeCam.z) + 0.4, _safeCam.y)
        );

        this.camCurrentPos.lerp(_safeCam, 1 - Math.exp(-16 * dt));
        this.camera.position.copy(this.camCurrentPos);
        this.camera.lookAt(this.camCurrentLook);

        const targetFov = this.activeVehicle
          ? 62 + Math.min(7.5, Math.abs(this.activeVehicle.speed) * 0.14) + (this.input.boost ? 2.5 : 0)
          : 62;
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
          this.camera.updateProjectionMatrix();
        }
      }
    }

    // Smart AI Traffic (brakes for red traffic signals, car ahead, crossing pedestrians, player & vehicles)
    const trafficPedStartMs = performance.now();
    const isNightTraffic = this.isNightNow() || this.weatherRainLevel > 0.35;
    const trafficCount = this.traffic.length;
    for (let ti = 0; ti < trafficCount; ti++) {
      const t = this.traffic[ti];
      if (t.stopTimer > 0) {
        t.stopTimer -= dt;
      }
      const tx = t.axis === 'x' ? t.pos : t.laneCoord;
      const tz = t.axis === 'x' ? t.laneCoord : t.pos;

      // 1. Check red traffic signal ahead
      let blockedAhead = t.stopTimer > 0;
      if (!blockedAhead) {
        for (let s = 0; s < this.city.trafficSignals.length; s++) {
          const sig = this.city.trafficSignals[s];
          const isRed =
            t.axis === 'z'
              ? !nsGreen && !nsAmber
              : !ewGreen && !ewAmber;
          if (!isRed) continue;
          const crossAxisDist =
            t.axis === 'x' ? Math.abs(t.laneCoord - sig.z) : Math.abs(t.laneCoord - sig.x);
          if (crossAxisDist > 9) continue;
          const sigCoord = t.axis === 'x' ? sig.x : sig.z;
          const distToStopLine = (sigCoord - t.dir * 13.5 - t.pos) * t.dir;
          if (distToStopLine > 0 && distToStopLine < 9.5) {
            blockedAhead = true;
            break;
          }
        }
      }

      // 2. Check traffic car ahead in same lane (respecting wrap-around)
      if (!blockedAhead) {
        for (let oj = 0; oj < trafficCount; oj++) {
          if (oj === ti) continue;
          const other = this.traffic[oj];
          if (other.axis !== t.axis || other.dir !== t.dir) continue;
          if (Math.abs(other.laneCoord - t.laneCoord) > 2.2) continue;
          let delta = (other.pos - t.pos) * t.dir;
          if (delta < -195) delta += 390;
          const minGap = t.halfLength + other.halfLength + 6.5;
          if (delta > 0.5 && delta < minGap) {
            blockedAhead = true;
            break;
          }
        }
      }

      // 3. Check lane ahead for player, parked vehicles & crossing pedestrians
      if (!blockedAhead) {
        const fwdX = t.axis === 'x' ? t.dir : 0;
        const fwdZ = t.axis === 'z' ? t.dir : 0;
        const dxP = this.playerPos.x - tx;
        const dzP = this.playerPos.z - tz;
        const alongP = dxP * fwdX + dzP * fwdZ;
        const latP = Math.abs(dxP * -fwdZ + dzP * fwdX);
        if (alongP > 1.2 && alongP < 10.0 && latP < 2.3) {
          blockedAhead = true;
        }
        if (!blockedAhead) {
          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const v = this.vehicles[vi];
            const dxV = v.x - tx;
            const dzV = v.z - tz;
            if (Math.abs(dxV) > 14 || Math.abs(dzV) > 14) continue;
            const alongV = dxV * fwdX + dzV * fwdZ;
            const latV = Math.abs(dxV * -fwdZ + dzV * fwdX);
            if (alongV > 1.5 && alongV < 10.2 && latV < 2.4) {
              blockedAhead = true;
              break;
            }
          }
        }
        const preDistSqP =
          (tx - this.playerPos.x) * (tx - this.playerPos.x) +
          (tz - this.playerPos.z) * (tz - this.playerPos.z);
        if (!blockedAhead && preDistSqP < 185 * 185) {
          for (let pi = 0; pi < this.pedestrians.length; pi++) {
            const p = this.pedestrians[pi];
            const dxPed = p.x - tx;
            const dzPed = p.z - tz;
            if (Math.abs(dxPed) > 11 || Math.abs(dzPed) > 11) continue;
            const alongPed = dxPed * fwdX + dzPed * fwdZ;
            const latPed = Math.abs(dxPed * -fwdZ + dzPed * fwdX);
            if (alongPed > 1.0 && alongPed < 9.5 && latPed < t.halfWidth + 1.15) {
              blockedAhead = true;
              break;
            }
          }
        }
        if (!blockedAhead && this.flashMissionRig.root.visible) {
          const fPos = this.flashMissionRig.root.position;
          const dxF = fPos.x - tx;
          const dzF = fPos.z - tz;
          const alongF = dxF * fwdX + dzF * fwdZ;
          const latF = Math.abs(dxF * -fwdZ + dzF * fwdX);
          if (alongF > 1.0 && alongF < 9.5 && latF < t.halfWidth + 1.25) {
            blockedAhead = true;
          }
        }
      }

      t.isBraking = blockedAhead || t.currentSpeed < t.speed * 0.52;
      const targetSpd = blockedAhead ? 0 : t.speed;
      t.currentSpeed = THREE.MathUtils.damp(t.currentSpeed, targetSpd, blockedAhead ? 9.2 : 4.8, dt);
      t.pos += t.dir * t.currentSpeed * dt;
      if (t.pos > 195) t.pos = -195;
      if (t.pos < -195) t.pos = 195;

      const nextTx = t.axis === 'x' ? t.pos : t.laneCoord;
      const nextTz = t.axis === 'x' ? t.laneCoord : t.pos;
      if (t.axis === 'x') {
        t.mesh.position.set(nextTx, 0, nextTz);
        t.mesh.rotation.y = t.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        t.mesh.position.set(nextTx, 0, nextTz);
        t.mesh.rotation.y = t.dir === 1 ? 0 : Math.PI;
      }
      const distSqP =
        (nextTx - this.playerPos.x) * (nextTx - this.playerPos.x) +
        (nextTz - this.playerPos.z) * (nextTz - this.playerPos.z);
      const trafficCullDistSq =
        this.graphicsQuality === 'low' ? 120 * 120 : this.graphicsQuality === 'medium' ? 165 * 165 : 220 * 220;
      t.mesh.visible = distSqP < trafficCullDistSq;
      if (t.mesh.visible) {
        t.taillightMat.color.setHex(
          t.isBraking ? 0xff2d55 : isNightTraffic ? 0xb91c1c : 0x5c1118
        );
        t.headlightMat.color.setHex(isNightTraffic ? 0xf8fafc : 0xbae6fd);
        if (distSqP < 130 * 130) {
          for (let wi = 0; wi < t.wheels.length; wi++) {
            t.wheels[wi].rotation.x += (t.currentSpeed / t.wheelRadius) * dt;
          }
        }
      }

      // Physical collision response if traffic car hits on-foot player
      if (!this.activeVehicle && !this.vehicleTransition && distSqP < 25) {
        const hitRes = this.resolveVehicleObb(
          this.playerPos.x,
          this.playerPos.z,
          0.56,
          nextTx,
          nextTz,
          t.mesh.rotation.y,
          t.halfWidth + 0.06,
          t.halfLength + 0.04
        );
        if (hitRes.hit) {
          this.playerPos.x = hitRes.x;
          this.playerPos.z = hitRes.z;
          if (t.currentSpeed > 3.5 && this.damageCooldown <= 0) {
            t.stopTimer = 1.8;
            t.currentSpeed = 0;
            this.damageCooldown = 1.0;
            this.health = Math.max(10, this.health - 10);
            soundEngine.playImpact(0.8);
            this.showToast('Watch out for oncoming traffic!');
          }
        }
      }
    }

    // Living City Pedestrians (distance-culled BEFORE heavy avoidance & O(N^2) separation)
    const pedMaxDist =
      this.graphicsQuality === 'low' ? 78 : this.graphicsQuality === 'medium' ? 105 : 138;
    const pedMaxDistSq = pedMaxDist * pedMaxDist;
    const pedSimDistSq = (pedMaxDist + 16) * (pedMaxDist + 16);
    const hideCampaignArea = Boolean(this.campaignSeq);
    const showCampaignVisitors = this.shouldCampaignCrowdBeVisible();
    const pedCount = this.pedestrians.length;
    for (let pi = 0; pi < pedCount; pi++) {
      const p = this.pedestrians[pi];
      const dxP = p.x - this.playerPos.x;
      const dzP = p.z - this.playerPos.z;
      const distSqP = dxP * dxP + dzP * dzP;
      const hiddenCampaignVisitor = Boolean(p.isCampaignVisitor) && !showCampaignVisitors;
      const inCampaignPlaza =
        hideCampaignArea && p.x >= -68 && p.x <= -16 && p.z >= 95 && p.z <= 152;
      const near = !hiddenCampaignVisitor && !inCampaignPlaza && distSqP < pedMaxDistSq;

      if (distSqP > pedSimDistSq) {
        p.rig.group.visible = false;
        if (p.mode === 'sidewalk_loop' || p.mode === 'park_jog' || p.mode === 'crosswalk_patrol') {
          if (p.axis === 'x') {
            p.x += p.dir * p.speed * dt;
            if (p.x > p.maxBound) p.dir = -1;
            else if (p.x < p.minBound) p.dir = 1;
          } else {
            p.z += p.dir * p.speed * dt;
            if (p.z > p.maxBound) p.dir = -1;
            else if (p.z < p.minBound) p.dir = 1;
          }
        }
        continue;
      }

      if (p.mode === 'sidewalk_loop' || p.mode === 'park_jog' || p.mode === 'crosswalk_patrol') {
        let canMove = true;
        p.waitingAtSignal = false;

        if (p.mode === 'crosswalk_patrol') {
          const curCoord = p.axis === 'x' ? p.x : p.z;
          const canCrossThisAxis = p.axis === 'x' ? pedCrossEwWalk : pedCrossNsWalk;
          if (!canCrossThisAxis) {
            const roadsCheck = [-168, -84, 0, 84, 168];
            for (let ri = 0; ri < 5; ri++) {
              const rc = roadsCheck[ri];
              const dEdge = (rc - p.dir * 11.4 - curCoord) * p.dir;
              if (dEdge > -0.2 && dEdge < 1.35) {
                canMove = false;
                p.waitingAtSignal = true;
                break;
              }
            }
          }
        }

        const fwdX = p.axis === 'x' ? p.dir : 0;
        const fwdZ = p.axis === 'z' ? p.dir : 0;
        const latX = p.axis === 'x' ? 0 : 1;
        const latZ = p.axis === 'x' ? 1 : 0;

        // Pause cleanly if moving traffic vehicle occupies or enters our path immediately ahead
        if (canMove) {
          for (let ti = 0; ti < trafficCount; ti++) {
            const tr = this.traffic[ti];
            const trx = tr.axis === 'x' ? tr.pos : tr.laneCoord;
            const trz = tr.axis === 'x' ? tr.laneCoord : tr.pos;
            if (Math.abs(trx - p.x) > 10 || Math.abs(trz - p.z) > 10) continue;
            const dAlong = (trx - p.x) * fwdX + (trz - p.z) * fwdZ;
            const dLat = Math.abs((trx - p.x) * latX + (trz - p.z) * latZ);
            const clearSpan = (tr.axis === p.axis ? tr.halfLength : tr.halfWidth) + 1.35;
            const sideSpan = (tr.axis === p.axis ? tr.halfWidth : tr.halfLength) + 1.0;
            if (dAlong > 0 && dAlong < clearSpan + 2.4 && dLat < sideSpan) {
              canMove = false;
              p.waitingAtSignal = true;
              break;
            }
          }
        }

        if (canMove) {
          let desiredLat = 0;
          const probeAhead = 1.95;
          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const v = this.vehicles[vi];
            const dxV = v.x - p.x;
            const dzV = v.z - p.z;
            if (Math.abs(dxV) > 8 || Math.abs(dzV) > 8) continue;
            const dAlong = dxV * fwdX + dzV * fwdZ;
            const signedLat = dxV * latX + dzV * latZ;
            const reach = Math.max(v.rig.halfWidth, v.rig.halfLength) + 1.15;
            if (dAlong > -0.4 && dAlong < reach + probeAhead && Math.abs(signedLat) < reach) {
              const avoidSign = signedLat >= 0 ? -1 : 1;
              desiredLat = avoidSign * Math.min(2.6, reach + 0.55);
              break;
            }
          }

          if (desiredLat === 0) {
            for (let oi = 0; oi < pedCount; oi++) {
              if (oi === pi) continue;
              const o = this.pedestrians[oi];
              const dxO = o.x - p.x;
              const dzO = o.z - p.z;
              if (Math.abs(dxO) > 3.2 || Math.abs(dzO) > 3.2) continue;
              const dAlong = dxO * fwdX + dzO * fwdZ;
              const signedLat = dxO * latX + dzO * latZ;
              if (dAlong > 0.1 && dAlong < 2.15 && Math.abs(signedLat) < 0.85) {
                desiredLat = signedLat >= 0 ? -1.15 : 1.15;
                break;
              }
            }
          }

          p.lateralOffset = THREE.MathUtils.damp(
            p.lateralOffset,
            desiredLat,
            desiredLat !== 0 ? 5.5 : 2.8,
            dt
          );

          const prevX = p.x;
          const prevZ = p.z;
          const targetLane = p.homeLaneCoord + p.lateralOffset;
          if (p.axis === 'x') {
            p.x += p.dir * p.speed * dt;
            p.z += THREE.MathUtils.clamp(targetLane - p.z, -2.6 * dt, 2.6 * dt);
            if (p.x > p.maxBound) p.dir = -1;
            if (p.x < p.minBound) p.dir = 1;
          } else {
            p.z += p.dir * p.speed * dt;
            p.x += THREE.MathUtils.clamp(targetLane - p.x, -2.6 * dt, 2.6 * dt);
            if (p.z > p.maxBound) p.dir = -1;
            if (p.z < p.minBound) p.dir = 1;
          }

          const safePed = this.resolveEntityCollisionsOutsideVehicles(p.x, p.z, 0.42, null);
          p.x = safePed[0];
          p.z = safePed[1];

          if (!this.activeVehicle && Math.abs(p.x - this.playerPos.x) < 1.2 && Math.abs(p.z - this.playerPos.z) < 1.2) {
            const dxPl = p.x - this.playerPos.x;
            const dzPl = p.z - this.playerPos.z;
            const dPl = Math.hypot(dxPl, dzPl);
            if (dPl < 0.88 && dPl > 0.001) {
              const push = 0.88 - dPl;
              p.x += (dxPl / dPl) * push;
              p.z += (dzPl / dPl) * push;
            }
          }

          for (let oi = 0; oi < pedCount; oi++) {
            if (oi === pi) continue;
            const o = this.pedestrians[oi];
            if (o.mode === 'bench_sit') continue;
            const dxO = p.x - o.x;
            const dzO = p.z - o.z;
            if (Math.abs(dxO) > 0.9 || Math.abs(dzO) > 0.9) continue;
            const dO = Math.hypot(dxO, dzO);
            if (dO < 0.84 && dO > 0.001) {
              const push = (0.84 - dO) * 0.65;
              p.x += (dxO / dO) * push;
              p.z += (dzO / dO) * push;
            }
          }

          const actualDx = p.x - prevX;
          const actualDz = p.z - prevZ;
          if (actualDx * actualDx + actualDz * actualDz > 0.00004) {
            const moveYaw = Math.atan2(actualDx, actualDz);
            const yd = Math.atan2(
              Math.sin(moveYaw - p.rig.group.rotation.y),
              Math.cos(moveYaw - p.rig.group.rotation.y)
            );
            p.rig.group.rotation.y += yd * Math.min(1, 10 * dt);
          } else {
            const fallbackYaw =
              p.axis === 'x'
                ? p.dir === 1
                  ? Math.PI / 2
                  : -Math.PI / 2
                : p.dir === 1
                ? 0
                : Math.PI;
            p.rig.group.rotation.y = fallbackYaw;
          }
        }
      }

      p.rig.group.visible = near;
      if (!near) continue;

      const py = p.groundYOverride ?? this.getGroundHeightAt(p.x, p.z);
      p.rig.group.position.set(p.x, py, p.z);

      if (p.mode === 'bench_sit') {
        p.rig.head.rotation.y = Math.sin(elapsed * 0.9 + p.phase) * 0.22;
        p.rig.leftArm.rotation.x = -0.35 + Math.sin(elapsed * 1.4 + p.phase) * 0.06;
        p.rig.rightArm.rotation.x = -0.35 - Math.sin(elapsed * 1.4 + p.phase) * 0.06;
      } else if (p.mode === 'holopad_stand') {
        p.rig.head.rotation.x = 0.2;
        p.rig.head.rotation.y = Math.sin(elapsed * 1.1 + p.phase) * 0.14;
        p.rig.rightArm.rotation.x = -0.82 + Math.sin(elapsed * 3.0 + p.phase) * 0.08;
        p.rig.leftArm.rotation.x = -0.25;
      } else if (p.mode === 'plaza_chat') {
        p.rig.head.rotation.y = Math.sin(elapsed * 1.8 + p.phase) * 0.2;
        p.rig.leftArm.rotation.x = -0.22 + Math.sin(elapsed * 2.8 + p.phase) * 0.18;
        p.rig.rightArm.rotation.x = -0.28 + Math.cos(elapsed * 2.4 + p.phase) * 0.22;
      } else if (p.waitingAtSignal) {
        p.rig.leftLeg.rotation.x = 0;
        p.rig.rightLeg.rotation.x = 0;
        p.rig.leftArm.rotation.x = 0.04;
        p.rig.rightArm.rotation.x = -0.04;
        p.rig.head.rotation.y = Math.sin(elapsed * 1.6 + p.phase) * 0.35;
      } else {
        const strideFreq = p.mode === 'park_jog' ? 10.5 : 6.4;
        const strideAmp = p.mode === 'park_jog' ? 0.68 : 0.45;
        const swing = Math.sin(elapsed * strideFreq + p.phase) * strideAmp;
        p.rig.head.rotation.y = 0;
        p.rig.leftLeg.rotation.x = swing;
        p.rig.rightLeg.rotation.x = -swing;
        p.rig.leftArm.rotation.x = -swing * 0.85;
        p.rig.rightArm.rotation.x = swing * 0.85;
      }
    }
    const trafficPedMs = performance.now() - trafficPedStartMs;

    // Collectibles (distance-gated animation & squared-distance pickup check)
    const pickupRadSq = this.activeVehicle ? 3.2 * 3.2 : 2.1 * 2.1;
    for (let ci = 0; ci < this.collectibles.length; ci++) {
      const c = this.collectibles[ci];
      if (c.collected) continue;
      const cdx = c.x - this.playerPos.x;
      const cdz = c.z - this.playerPos.z;
      const cDistSq = cdx * cdx + cdz * cdz;
      if (cDistSq < 95 * 95) {
        c.mesh.rotation.y += dt * 2.4;
        c.mesh.position.y = 1.15 + Math.sin(elapsed * 3 + c.x) * 0.22;
      }
      if (cDistSq < pickupRadSq) {
        c.collected = true;
        c.mesh.visible = false;
        soundEngine.playPickup(c.kind === 'key');
        this.callbacks.onCollectiblePicked(c.id, c.kind, c.value);
        this.showToast(
          c.kind === 'key'
            ? '+1 Memory Key & +100 XP!'
            : `+${c.value} Data Coins & +50 XP!`
        );
      }
    }

    // Mission Start Beacons & Active Step Check
    this.startBeacons.forEach((b) => {
      if (!b.group.visible) return;
      b.ring.scale.setScalar(1 + Math.sin(elapsed * 3.5) * 0.08);
      b.group.children[2].rotation.y += dt * 1.8;
    });

    // Random City Events Scheduler & Live Gameplay Progression
    const freeRoamReady =
      this.gameplayStarted &&
      !this.activeMission &&
      !this.pendingMission &&
      !this.cinematicMode &&
      !this.academyLessonFocus?.active;
    if (!freeRoamReady && this.currentCityEvent) {
      if (this.activeMission || this.pendingMission) {
        this.clearCurrentCityEvent();
      }
    } else if (freeRoamReady) {
      if (!this.currentCityEvent) {
        this.cityEventCooldown -= dt;
        if (this.cityEventCooldown <= 0) {
          this.spawnNextCityEvent();
        }
      } else {
        const ev = this.currentCityEvent;
        if (this.eventGroup.visible) {
          this.eventCore.rotation.y += dt * 2.4;
          this.eventCore.position.y = 2.0 + Math.sin(elapsed * 3.4) * 0.3;
          this.eventRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.09);
        }
        if (this.eventNpcRig) {
          this.eventNpcRig.rightArm.rotation.x =
            ev.status === 'available'
              ? -2.3 + Math.sin(elapsed * 5.2) * 0.35
              : Math.sin(elapsed * 2.0) * 0.1;
          this.eventNpcRig.head.rotation.y = Math.sin(elapsed * 1.5) * 0.25;
          if (this.eventNpcMarker) {
            this.eventNpcMarker.rotation.y += dt * 2.4;
            this.eventNpcMarker.position.y = 2.48 + Math.sin(elapsed * 3.6) * 0.12;
          }
        }

        if (ev.status === 'available') {
          ev.availableAge += dt;
          if (ev.def.autoStartOnEnter) {
            const dStart = Math.hypot(ev.startX - this.playerPos.x, ev.startZ - this.playerPos.z);
            if (dStart <= ev.def.triggerRadius) {
              this.acceptCityEvent();
            }
          }
          if (this.currentCityEvent && ev.status === 'available' && ev.availableAge > 75) {
            // Silently rotate to another district so the city always stays lively
            this.clearCurrentCityEvent();
            this.cityEventCooldown = 14 + Math.random() * 10;
          }
        } else {
          ev.timerSec -= dt;
          if (ev.timerSec <= 0) {
            const expiredTitle = ev.def.title;
            this.clearCurrentCityEvent();
            this.cityEventCooldown = 20 + Math.random() * 10;
            soundEngine.playDamage();
            this.showToast(`${expiredTitle} expired — stay ready for the next alert!`);
          } else {
            const step = ev.def.steps[ev.stepIdx];
            if (step && !step.requiresInteract) {
              const dStep = Math.hypot(ev.stepX - this.playerPos.x, ev.stepZ - this.playerPos.z);
              if (dStep <= step.radius) {
                this.advanceCityEventStep();
              }
            }
          }
        }
      }
    }

    if (this.activeMission) {
      const step = this.activeMission.steps[this.missionStepIndex];
      if (this.isCampaignStageFocusActive() || this.isTheatreAuditoriumFocusActive()) {
        this.checkpointGroup.visible = false;
      } else {
        this.checkpointGroup.visible = true;
        if (step?.isChaseIntercept && this.rivalActive) {
          this.checkpointGroup.position.set(this.rivalPos.x, 0, this.rivalPos.z);
        }
        this.checkpointCore.rotation.y += dt * 2.2;
        this.checkpointCore.position.y = 2.0 + Math.sin(elapsed * 3.5) * 0.35;
        this.checkpointRing.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.09);
      }

      if (this.missionTimerSec !== null) {
        this.missionTimerSec -= dt;
        if (this.missionTimerSec <= 0) {
          this.failMission('Countdown timer expired before completing the objective!');
          return;
        }
      }

      if (
        this.activeMission &&
        this.activeMission.id !== 'm1_rlnc' &&
        this.activeMission.id !== 'm2_mump2p' &&
        this.activeMission.id !== 'm3_theatre' &&
        step &&
        !step.requiresInteract
      ) {
        const targetX = step.isChaseIntercept && this.rivalActive ? this.rivalPos.x : step.x;
        const targetZ = step.isChaseIntercept && this.rivalActive ? this.rivalPos.z : step.z;
        const d = Math.hypot(targetX - this.playerPos.x, targetZ - this.playerPos.z);
        if (step.id === 'mp_car') {
          if (this.activeVehicle) {
            this.advanceMissionStepImmediate();
          }
        } else if (d <= step.radius) {
          if (step.requiresVehicle && !this.activeVehicle) {
            this.showToast('You need a sports car or Aero-Bike for this chase!');
          } else {
            this.triggerCurrentStepAction();
          }
        }
      }
    }

    // Floating 3D GPS Directional Chevron + Road GPS Route Chevrons (never shown inside Theatre!)
    const gpsTarget = this.getActiveWaypoint();
    const isCampaignCameraLocked = Boolean(
      this.campaignSeq &&
        (this.campaignSeq.phase === 'stage_speech' || this.campaignSeq.phase === 'finale_cheer')
    );
    const hideGpsInTheatre = this.isTheatreAuditoriumFocusActive();
    if (this.customDestGroup.visible && hideGpsInTheatre) {
      this.customDestGroup.visible = false;
    } else if (this.customDestination && !hideGpsInTheatre) {
      this.customDestGroup.visible = true;
    }
    if (
      gpsTarget &&
      !this.cinematicMode &&
      this.flashSeq?.phase !== 'arrival_scene' &&
      !isCampaignCameraLocked &&
      !hideGpsInTheatre
    ) {
      if (
        !this.isCampaignStageFocusActive() &&
        ((this.activeMission?.id === 'm1_rlnc' && this.flashSeq) ||
          (this.activeMission?.id === 'm2_mump2p' && this.campaignSeq) ||
          (this.activeMission?.id === 'm3_theatre' && this.theatreSeq))
      ) {
        this.checkpointGroup.position.set(
          gpsTarget.x,
          this.getGroundHeightAt(gpsTarget.x, gpsTarget.z),
          gpsTarget.z
        );
      }
      this.gpsArrowGroup.visible = true;
      this.gpsArrowGroup.position.set(
        this.playerPos.x,
        this.playerPos.y + (this.activeVehicle ? 2.65 : 2.95) + Math.sin(elapsed * 4) * 0.1,
        this.playerPos.z
      );
      const ang = Math.atan2(
        gpsTarget.x - this.playerPos.x,
        gpsTarget.z - this.playerPos.z
      );
      this.gpsArrowGroup.rotation.y = ang;
      this.gpsArrowMat.color.set(gpsTarget.color);
      this.gpsArrowMat.emissive.set(gpsTarget.color);

      const distToTarget = Math.hypot(gpsTarget.x - this.playerPos.x, gpsTarget.z - this.playerPos.z);
      const showRouteNodes =
        (this.activeMission?.id === 'm1_rlnc' &&
          (this.flashSeq?.phase === 'drive_to_airport' || this.flashSeq?.phase === 'drive_to_hq')) ||
        (this.activeMission?.id === 'm2_mump2p' &&
          (this.campaignSeq?.phase === 'pickup_hq' ||
            this.campaignSeq?.phase === 'drive_campaign' ||
            this.campaignSeq?.phase === 'return_drive_hq')) ||
        (this.activeMission?.id === 'm3_theatre' &&
          (this.theatreSeq?.phase === 'pickup_hq' || this.theatreSeq?.phase === 'drive_theatre')) ||
        Boolean(this.customDestination);
      if (showRouteNodes && distToTarget > 14) {
        this.gpsRouteNodeMat.color.set(gpsTarget.color);
        this.gpsRouteNodeMat.emissive.set(gpsTarget.color);
        const pulseIdx = Math.floor(elapsed * 7) % this.gpsRouteNodes.length;
        // Two-segment road-friendly path via Central Avenue (z = 0) when crossing east/west
        const midX = gpsTarget.x;
        const midZ = Math.abs(this.playerPos.x - gpsTarget.x) > 40 ? 0 : gpsTarget.z;
        const len1 = Math.hypot(midX - this.playerPos.x, midZ - this.playerPos.z);
        const len2 = Math.hypot(gpsTarget.x - midX, gpsTarget.z - midZ);
        const totalLen = Math.max(1, len1 + len2);
        const count = this.gpsRouteNodes.length;
        for (let i = 0; i < count; i++) {
          const frac = (i + 1) / (count + 1);
          const d = frac * totalLen;
          let rx: number;
          let rz: number;
          if (d <= len1 || len2 < 0.5) {
            const u = len1 > 0.1 ? d / len1 : 1;
            rx = THREE.MathUtils.lerp(this.playerPos.x, midX, u);
            rz = THREE.MathUtils.lerp(this.playerPos.z, midZ, u);
          } else {
            const u = (d - len1) / Math.max(0.1, len2);
            rx = THREE.MathUtils.lerp(midX, gpsTarget.x, u);
            rz = THREE.MathUtils.lerp(midZ, gpsTarget.z, u);
          }
          const node = this.gpsRouteNodes[i];
          node.visible = true;
          node.position.set(rx, this.getGroundHeightAt(rx, rz) + 0.16, rz);
          const s = i === pulseIdx ? 1.38 : 0.92;
          node.scale.setScalar(s);
        }
      } else {
        for (let i = 0; i < this.gpsRouteNodes.length; i++) {
          this.gpsRouteNodes[i].visible = false;
        }
      }
    } else {
      this.gpsArrowGroup.visible = false;
      for (let i = 0; i < this.gpsRouteNodes.length; i++) {
        this.gpsRouteNodes[i].visible = false;
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    const passengerInteractLabel =
      this.activeVehicle &&
      flashWaitingEntry &&
      this.activeVehicle === flashWaitingEntry.car &&
      Math.abs(this.activeVehicle.speed) < 3.2
        ? 'Board Flash'
        : null;

    this.minimapCacheAccum += dt;
    this.hudAccumulator += dt;
    if (this.hudAccumulator >= 0.085) {
      this.hudAccumulator = 0;
      this.emitHudState(
        nearestVeh,
        Boolean(doorReadyVeh && !passengerDoorOccupiedByFlash),
        nearInteractLabel,
        passengerInteractLabel
      );
    }

    const aiTrafficTotal = weatherVenuesMs + trafficPedMs;
    const totalUpdateMs = performance.now() - updateStartMs;
    const miscTotal = Math.max(0, totalUpdateMs - physicsMs - aiTrafficTotal);
    this.perfPhysicsMs = this.perfPhysicsMs * 0.85 + physicsMs * 0.15;
    this.perfAiTrafficMs = this.perfAiTrafficMs * 0.85 + aiTrafficTotal * 0.15;
    this.perfMiscMs = this.perfMiscMs * 0.85 + miscTotal * 0.15;
  }

  private triggerCurrentStepAction() {
    if (!this.activeMission) return;
    const step = this.activeMission.steps[this.missionStepIndex];
    if (!step) return;

    if (step.isChaseIntercept && this.rivalActive) {
      this.rivalActive = false;
      this.rivalRig.root.visible = false;
      this.showToast('Rival Car Intercepted! Consensus block recovered!');
    }

    if (step.triggersPuzzle) {
      this.modalPaused = true;
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.callbacks.onOpenPuzzle(step.triggersPuzzle);
      return;
    }

    if (step.triggersCutscene) {
      this.beginCutscene({
        ...step.triggersCutscene,
        onFinishAction: 'advance_step',
      });
      return;
    }

    this.advanceMissionStepImmediate();
  }

  private advanceMissionStepImmediate() {
    if (!this.activeMission) return;
    this.missionStepIndex += 1;

    if (this.missionStepIndex >= this.activeMission.steps.length) {
      const done = this.activeMission;
      this.activeMission = null;
      this.missionStepIndex = 0;
      this.missionTimerSec = null;
      this.rivalActive = false;
      this.rivalRig.root.visible = false;
      this.beaconCooldown = 2.5;
      this.checkpointGroup.visible = false;
      soundEngine.playMissionComplete();

      this.pendingMission = done;
      this.beginCutscene({
        ...done.outroCutscene,
        onFinishAction: 'complete_mission',
      });
    } else {
      const nextStep = this.activeMission.steps[this.missionStepIndex];
      if (nextStep.timerResetSec) {
        this.missionTimerSec = nextStep.timerResetSec;
      }
      soundEngine.playCheckpoint();
      this.updateCheckpointVisual();
      voiceEngine.announceObjective(nextStep.label);
      this.showToast(`Objective Updated: ${nextStep.label}`);
    }
  }

  private getActiveWaypoint(): HudState['waypoint'] {
    if (this.activeMission) {
      if (this.activeMission.id === 'm1_rlnc' && this.flashSeq) {
        const seq = this.flashSeq;
        if (seq.phase === 'drive_to_airport') {
          if (!this.isConvertibleCar(this.activeVehicle)) {
            const nearConv = this.getFlashConvertibleVehicle();
            if (nearConv && Math.hypot(nearConv.x - this.playerPos.x, nearConv.z - this.playerPos.z) > 6) {
              return {
                x: nearConv.x,
                z: nearConv.z,
                label: `Enter ${nearConv.rig.spec.name}`,
                color: '#38bdf8',
              };
            }
          }
          return {
            x: AIRPORT_LOCATION.dropoffX,
            z: AIRPORT_LOCATION.dropoffZ,
            label: 'Airport VIP Pickup Bay',
            color: '#38bdf8',
          };
        }
        if (seq.phase === 'park_and_exit') {
          return {
            x: AIRPORT_LOCATION.dropoffX,
            z: AIRPORT_LOCATION.dropoffZ,
            label: 'VIP Pickup Bay (Flash Waiting)',
            color: '#38bdf8',
          };
        }
        if (seq.phase === 'flash_boarding') {
          return { x: seq.flashPos.x, z: seq.flashPos.z, label: 'Flash (Terminal 1)', color: '#38bdf8' };
        }
        if (seq.phase === 'reenter_car' && seq.car) {
          return { x: seq.car.x, z: seq.car.z, label: `Enter ${seq.car.rig.spec.name}`, color: '#38bdf8' };
        }
        if (seq.phase === 'drive_to_hq') {
          if (!this.activeVehicle && seq.car) {
            return { x: seq.car.x, z: seq.car.z, label: `Re-enter ${seq.car.rig.spec.name}`, color: '#38bdf8' };
          }
          return { x: 0, z: 14.5, label: 'Admin Headquarters', color: '#38bdf8' };
        }
        if (seq.phase === 'hq_flash_exit_escort') {
          return { x: 0, z: 2.5, label: 'Admin Headquarters Lobby', color: '#38bdf8' };
        }
        if (seq.phase === 'hq_to_desk') {
          return { x: 0, z: -4.78, label: 'Flash Admin Desk', color: '#38bdf8' };
        }
      }
      if (this.activeMission.id === 'm2_mump2p' && this.campaignSeq) {
        const seq = this.campaignSeq;
        if (seq.phase === 'enter_car') {
          const nearConv = this.getFlashConvertibleVehicle();
          if (nearConv) {
            return {
              x: nearConv.x,
              z: nearConv.z,
              label: `Enter ${nearConv.rig.spec.name}`,
              color: '#38bdf8',
            };
          }
        }
        if (seq.phase === 'pickup_hq' || seq.phase === 'flash_boards') {
          return { x: 0, z: 14.5, label: 'Admin HQ Pickup Zone', color: '#38bdf8' };
        }
        if (seq.phase === 'drive_campaign' || seq.phase === 'park_stop') {
          if (!this.activeVehicle && seq.car && seq.phase === 'drive_campaign') {
            return {
              x: seq.car.x,
              z: seq.car.z,
              label: `Re-enter ${seq.car.rig.spec.name}`,
              color: '#38bdf8',
            };
          }
          return {
            x: CAMPAIGN_LOCATION.dropoffX,
            z: CAMPAIGN_LOCATION.dropoffZ,
            label: 'Optimum Campaign Drop-Off',
            color: '#38bdf8',
          };
        }
        if (seq.phase === 'return_walk_car' && seq.car) {
          return {
            x: seq.car.x,
            z: seq.car.z,
            label: `Return to ${seq.car.rig.spec.name}`,
            color: '#38bdf8',
          };
        }
        if (seq.phase === 'return_drive_hq') {
          if (!this.activeVehicle && seq.car) {
            return {
              x: seq.car.x,
              z: seq.car.z,
              label: `Enter ${seq.car.rig.spec.name}`,
              color: '#38bdf8',
            };
          }
          return { x: 0, z: 14.5, label: 'Admin Headquarters', color: '#38bdf8' };
        }
        if (seq.phase === 'return_hq_desk') {
          return { x: 0, z: -4.78, label: 'Admin HQ Office Desk', color: '#38bdf8' };
        }
        return {
          x: CAMPAIGN_LOCATION.stageX,
          z: CAMPAIGN_LOCATION.stageZ,
          label: 'Optimum Campaign Stage',
          color: '#38bdf8',
        };
      }
      if (this.activeMission.id === 'm3_theatre' && this.theatreSeq) {
        const seq = this.theatreSeq;
        if (seq.phase === 'enter_car') {
          const nearConv = this.getFlashConvertibleVehicle();
          if (nearConv) {
            return {
              x: nearConv.x,
              z: nearConv.z,
              label: `Enter ${nearConv.rig.spec.name}`,
              color: '#38bdf8',
            };
          }
        }
        if (seq.phase === 'pickup_hq' || seq.phase === 'flash_boards') {
          return { x: 0, z: 14.5, label: 'Admin HQ Pickup Zone', color: '#38bdf8' };
        }
        if (seq.phase === 'drive_theatre' || seq.phase === 'park_exit') {
          if (!this.activeVehicle && seq.car && seq.phase === 'drive_theatre') {
            return {
              x: seq.car.x,
              z: seq.car.z,
              label: `Re-enter ${seq.car.rig.spec.name}`,
              color: '#38bdf8',
            };
          }
          return {
            x: THEATRE_LOCATION.dropoffX,
            z: THEATRE_LOCATION.dropoffZ,
            label: 'OPTIMUM THEATRE Drop-Off',
            color: '#38bdf8',
          };
        }
        if (seq.phase === 'walk_to_seats') {
          if (!this.isInsideTheatreBuilding()) {
            return {
              x: this.city.theatre.entrancePoint.x,
              z: THEATRE_LOCATION.entranceZ,
              label: 'OPTIMUM THEATRE Entrance',
              color: '#38bdf8',
            };
          }
          if (this.playerPos.z > -34.2) {
            return {
              x: this.city.theatre.portalPoint.x,
              z: this.city.theatre.portalPoint.z,
              label: 'Enter Auditorium',
              color: '#38bdf8',
            };
          }
          return {
            x: this.city.theatre.seats.player.seatX,
            z: this.city.theatre.seats.player.seatZ,
            label: 'VIP Seats Beside Flash',
            color: '#38bdf8',
          };
        }
        return {
          x: this.city.theatre.seats.player.seatX,
          z: this.city.theatre.seats.player.seatZ,
          label: 'OPTIMUM THEATRE Auditorium',
          color: '#38bdf8',
        };
      }
      const step = this.activeMission.steps[this.missionStepIndex];
      if (step) {
        const tx = step.isChaseIntercept && this.rivalActive ? this.rivalPos.x : step.x;
        const tz = step.isChaseIntercept && this.rivalActive ? this.rivalPos.z : step.z;
        return {
          x: tx,
          z: tz,
          label: step.label,
          color: this.activeMission.accentColor,
        };
      }
    }
    if (this.customDestination) {
      return {
        x: this.customDestination.x,
        z: this.customDestination.z,
        label: this.customDestination.label,
        color: this.customDestination.color,
      };
    }
    if (this.currentCityEvent && this.currentCityEvent.status === 'active') {
      const step = this.currentCityEvent.def.steps[this.currentCityEvent.stepIdx];
      return {
        x: this.currentCityEvent.stepX,
        z: this.currentCityEvent.stepZ,
        label: step?.label ?? this.currentCityEvent.def.title,
        color: this.currentCityEvent.def.accentColor,
      };
    }
    const nextUnfinished = MISSIONS.find(
      (m) => !this.progress.completedMissions.includes(m.id)
    );
    if (nextUnfinished) {
      return {
        x: nextUnfinished.startPos.x,
        z: nextUnfinished.startPos.z,
        label: nextUnfinished.title,
        color: nextUnfinished.accentColor,
      };
    }
    if (this.currentCityEvent) {
      return {
        x: this.currentCityEvent.startX,
        z: this.currentCityEvent.startZ,
        label: this.currentCityEvent.def.title,
        color: this.currentCityEvent.def.accentColor,
      };
    }
    return null;
  }

  private emitHudState(
    nearestVeh: ParkedVehicle | null,
    nearVehicleDoorReady: boolean,
    nearInteractLabel: string | null,
    passengerInteractLabel: string | null = null
  ) {
    let currentDistrict = DISTRICTS[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < DISTRICTS.length; i++) {
      const d = DISTRICTS[i];
      const ddx = this.playerPos.x - d.centerX;
      const ddz = this.playerPos.z - d.centerZ;
      const distSq = ddx * ddx + ddz * ddz;
      if (distSq < d.radius * d.radius && distSq < bestDistSq) {
        bestDistSq = distSq;
        currentDistrict = d;
      }
    }
    if (bestDistSq === Infinity) {
      currentDistrict = {
        id: 'optimum_hq',
        name: 'Metropolis Avenues',
        shortName: 'City Streets',
        centerX: 0,
        centerZ: 0,
        radius: 999,
        color: '#94a3b8',
        hex: 0x94a3b8,
        description: '',
      };
    }

    const waypoint = this.getActiveWaypoint();
    let activeObjectiveText = 'Explore the city or visit an NPC Mission Beacon';
    let activeObjectiveHint = 'Tap the Minimap to open the Full City Map or Missions menu';
    let activeMissionTitle = 'Free Roam Exploration';
    let activeRewardText = 'Collect Data Coins & Memory Keys';
    let activeMissionStep = 0;
    let activeMissionTotalSteps = 0;

    if (this.activeMission) {
      const step = this.activeMission.steps[this.missionStepIndex];
      activeMissionTitle = `M${this.activeMission.number}: ${this.activeMission.title}`;
      activeObjectiveText = step ? step.label : 'Complete Mission';
      activeObjectiveHint = step ? step.hint : '';
      if (this.activeMission.id === 'm1_rlnc' && this.flashSeq) {
        if (
          this.flashSeq.phase === 'drive_to_airport' &&
          !this.isConvertibleCar(this.activeVehicle)
        ) {
          activeObjectiveHint =
            'Enter the Optimum Apex Spyder Convertible parked outside HQ, then drive east to Optimum International Airport.';
        } else if (
          this.flashSeq.phase === 'park_and_exit' &&
          this.activeVehicle &&
          Math.hypot(
            this.activeVehicle.x - this.flashSeq.flashPos.x,
            this.activeVehicle.z - this.flashSeq.flashPos.z
          ) <= 12.5
        ) {
          activeObjectiveHint =
            'Parked near Flash! Tap Board Flash (B) or Exit (E / F) so Flash walks to the passenger door and enters.';
        } else if (
          this.flashSeq.phase === 'drive_to_hq' &&
          !this.activeVehicle &&
          this.flashSeq.car
        ) {
          activeObjectiveHint =
            'Get back into the driver seat with Flash onboard, then follow the GPS route to Admin Headquarters.';
        }
      } else if (this.activeMission.id === 'm2_mump2p' && this.campaignSeq) {
        const cSeq = this.campaignSeq;
        if (
          cSeq.phase === 'pickup_hq' &&
          this.activeVehicle &&
          Math.hypot(this.activeVehicle.x, this.activeVehicle.z - 14.5) <= 11.5
        ) {
          activeObjectiveHint =
            'At Admin HQ entrance! Bring your car to a stop so Flash can walk out and board.';
        } else if (cSeq.phase === 'drive_campaign' && !this.activeVehicle && cSeq.car) {
          activeObjectiveHint =
            'Flash is waiting in the passenger seat! Get back into your car and drive to Optimum Campaign Plaza.';
        } else if (
          cSeq.phase === 'park_stop' &&
          this.activeVehicle &&
          Math.hypot(
            this.activeVehicle.x - CAMPAIGN_LOCATION.dropoffX,
            this.activeVehicle.z - CAMPAIGN_LOCATION.dropoffZ
          ) <= 12.2
        ) {
          activeObjectiveHint =
            'Arrived at Optimum Campaign! Release gas / hold Brake to stop completely.';
        } else if (cSeq.phase === 'return_walk_car') {
          if (cSeq.flashInCar && !this.activeVehicle) {
            activeObjectiveHint =
              'Flash is seated in the passenger seat! Get into the driver seat to take Flash back to Admin Headquarters.';
          } else if (!cSeq.flashInCar && this.activeVehicle) {
            activeObjectiveHint =
              'Hold position while Flash walks back from the stage and gets into the passenger seat.';
          } else {
            activeObjectiveHint =
              'Walk back to your parked car with Flash so he can board the passenger seat.';
          }
        } else if (cSeq.phase === 'return_drive_hq') {
          if (!this.activeVehicle && cSeq.car) {
            activeObjectiveHint =
              'Flash is waiting in the passenger seat! Get back into the driver seat and drive back to Admin Headquarters.';
          } else if (
            this.activeVehicle &&
            Math.hypot(this.activeVehicle.x, this.activeVehicle.z - 14.5) <= 12.5
          ) {
            activeObjectiveHint =
              'Arrived at Admin Headquarters! Bring the car to a full stop so Flash can step inside.';
          }
        }
      } else if (this.activeMission.id === 'm3_theatre' && this.theatreSeq) {
        const tSeq = this.theatreSeq;
        if (tSeq.phase === 'enter_car') {
          activeObjectiveHint =
            'Get into the Optimum Apex Spyder convertible parked outside Admin Headquarters.';
        } else if (tSeq.phase === 'pickup_hq') {
          activeObjectiveHint =
            Math.hypot(this.playerPos.x, this.playerPos.z - 14.5) <= 11.5
              ? 'At Admin HQ entrance! Bring your car to a stop so Flash can walk out and board.'
              : 'Drive to the glowing pickup bay outside Admin Headquarters (0, 14.5) to pick up Flash.';
        } else if (tSeq.phase === 'flash_boards') {
          activeObjectiveHint =
            'Hold position outside Admin Headquarters while Flash walks out and boards the passenger seat.';
        } else if (tSeq.phase === 'drive_theatre') {
          activeObjectiveHint =
            !this.activeVehicle && tSeq.car
              ? 'Flash is seated in the passenger seat! Get back into the driver seat and drive to OPTIMUM THEATRE.'
              : 'Drive Flash along the cyan GPS route to OPTIMUM THEATRE (126, -13.5).';
        } else if (tSeq.phase === 'park_exit') {
          activeObjectiveHint =
            this.activeVehicle &&
            Math.hypot(
              this.activeVehicle.x - THEATRE_LOCATION.dropoffX,
              this.activeVehicle.z - THEATRE_LOCATION.dropoffZ
            ) <= 13.0
              ? 'Arrived at OPTIMUM THEATRE! Stop your car and press Exit (E / F) to walk inside with Flash.'
              : 'Pull up outside OPTIMUM THEATRE drop-off plaza and step out of your car.';
        } else if (tSeq.phase === 'walk_to_seats') {
          activeObjectiveHint = !this.isInsideTheatreBuilding()
            ? 'Walk through the sliding glass doors into OPTIMUM THEATRE Lobby with Flash.'
            : this.playerPos.z > -34.2
            ? 'Walk through the Auditorium entrance archway ahead into the cinema hall.'
            : 'Take your VIP cinema seat next to Flash in front of the giant screen.';
        } else if (tSeq.phase === 'watching_movie') {
          activeObjectiveHint = !tSeq.videoStarted
            ? 'You and Flash are seated! Tap Watch Movie (or press E / F) to start the Optimum presentation.'
            : tSeq.videoPaused
            ? 'Presentation paused — tap Resume to continue watching with Flash.'
            : 'Enjoying the Optimum presentation with Flash on the giant 16:9 cinema screen!';
        } else if (tSeq.phase === 'post_reaction') {
          activeObjectiveHint = 'Flash is sharing his reaction after the presentation.';
        }
      }
      activeMissionStep = this.missionStepIndex + 1;
      activeMissionTotalSteps = this.activeMission.steps.length;
      activeRewardText = `+${this.activeMission.rewards.xp} XP · +${this.activeMission.rewards.coins} Coins · ${this.activeMission.rewards.badgeName}`;
    } else if (this.currentCityEvent && this.currentCityEvent.status === 'active') {
      const ev = this.currentCityEvent;
      const step = ev.def.steps[ev.stepIdx];
      activeMissionTitle = ev.def.title;
      activeObjectiveText = step ? step.label : ev.def.availableText;
      activeObjectiveHint = `${ev.def.districtName} · +${ev.def.xpReward} XP`;
      activeMissionStep = ev.stepIdx + 1;
      activeMissionTotalSteps = ev.def.steps.length;
      activeRewardText = `+${ev.def.xpReward} XP · +${ev.def.coinsReward} Coins`;
    } else if (this.customDestination) {
      activeMissionTitle = 'GPS Navigation Active';
      activeObjectiveText = `Head to ${this.customDestination.label}`;
      activeObjectiveHint = 'Follow the floating 3D GPS arrow above your mascot';
      activeRewardText = 'Custom Destination Marker';
    } else if (this.currentCityEvent) {
      const ev = this.currentCityEvent;
      activeMissionTitle = `City Event · ${ev.def.districtName}`;
      activeObjectiveText = `${ev.def.title} — ${ev.def.availableText}`;
      activeObjectiveHint = 'Approach beacon or tap Map to set GPS';
      activeRewardText = `+${ev.def.xpReward} XP · +${ev.def.coinsReward} Coins`;
    } else if (waypoint) {
      const nextUnfinished = MISSIONS.find((m) => m.title === waypoint.label);
      if (nextUnfinished) {
        activeMissionTitle = `Next Available · Level 0${nextUnfinished.number}`;
        activeObjectiveText = `Meet ${nextUnfinished.npcName} in ${nextUnfinished.districtName}`;
        activeObjectiveHint = `Level 0${nextUnfinished.number}: ${nextUnfinished.title}`;
        activeRewardText = `Reward: +${nextUnfinished.rewards.xp} XP · ${nextUnfinished.rewards.badgeName}`;
      }
    }

    let collectedCount = 0;
    for (let i = 0; i < this.collectibles.length; i++) {
      if (this.collectibles[i].collected) collectedCount++;
    }
    const activeVehId = this.activeVehicle?.id ?? null;
    const eventKey = this.currentCityEvent
      ? `${this.currentCityEvent.def.id}:${this.currentCityEvent.status}:${this.currentCityEvent.stepIdx}`
      : '';
    const needMinimapRebuild =
      this.minimapCacheAccum >= 0.25 ||
      this.cachedMinimapEntities.length === 0 ||
      activeVehId !== this.lastMinimapVehicleId ||
      this.rivalActive !== this.lastMinimapRivalActive ||
      collectedCount !== this.lastMinimapCollectedCount ||
      eventKey !== this.lastMinimapEventKey;

    if (needMinimapRebuild) {
      this.minimapCacheAccum = 0;
      this.lastMinimapVehicleId = activeVehId;
      this.lastMinimapRivalActive = this.rivalActive;
      this.lastMinimapCollectedCount = collectedCount;
      this.lastMinimapEventKey = eventKey;

      const list: MinimapEntity[] = [];
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (v !== this.activeVehicle) {
          list.push({ x: v.x, z: v.z, type: 'vehicle' });
        }
      }
      if (this.rivalActive) {
        list.push({
          x: this.rivalPos.x,
          z: this.rivalPos.z,
          type: 'rival',
          color: '#ff2d55',
        });
      }
      for (let i = 0; i < this.collectibles.length; i++) {
        const c = this.collectibles[i];
        if (!c.collected) {
          list.push({
            x: c.x,
            z: c.z,
            type: 'collectible',
            color: c.kind === 'key' ? '#38bdf8' : '#facc15',
          });
        }
      }
      list.push({
        x: NIGHTCLUB_LOCATION.centerX,
        z: NIGHTCLUB_LOCATION.centerZ,
        type: 'nightclub',
        color: NIGHTCLUB_LOCATION.color,
      });
      for (let i = 0; i < this.startBeacons.length; i++) {
        const b = this.startBeacons[i];
        if (b.group.visible) {
          const m = MISSIONS.find((x) => x.id === b.missionId);
          list.push({
            x: b.x,
            z: b.z,
            type: 'mission',
            color: m?.accentColor ?? '#38bdf8',
          });
        }
      }
      if (this.currentCityEvent) {
        const ex =
          this.currentCityEvent.status === 'active'
            ? this.currentCityEvent.stepX
            : this.currentCityEvent.startX;
        const ez =
          this.currentCityEvent.status === 'active'
            ? this.currentCityEvent.stepZ
            : this.currentCityEvent.startZ;
        list.push({
          x: ex,
          z: ez,
          type: 'event',
          color: this.currentCityEvent.def.accentColor,
        });
      }
      this.cachedMinimapEntities = list;
    }
    const minimapEntities = this.cachedMinimapEntities;

    const activeEvent = this.currentCityEvent
      ? {
          id: this.currentCityEvent.def.id,
          title: this.currentCityEvent.def.title,
          category: this.currentCityEvent.def.category,
          districtName: this.currentCityEvent.def.districtName,
          objectiveText:
            this.currentCityEvent.status === 'active'
              ? this.currentCityEvent.def.steps[this.currentCityEvent.stepIdx]?.label ??
                this.currentCityEvent.def.availableText
              : this.currentCityEvent.def.availableText,
          step: this.currentCityEvent.status === 'active' ? this.currentCityEvent.stepIdx + 1 : 0,
          totalSteps: this.currentCityEvent.def.steps.length,
          rewardText: `+${this.currentCityEvent.def.xpReward} XP · +${this.currentCityEvent.def.coinsReward} Coins`,
          timerSec:
            this.currentCityEvent.status === 'active'
              ? Math.max(0, this.currentCityEvent.timerSec)
              : null,
          status: this.currentCityEvent.status,
          x:
            this.currentCityEvent.status === 'active'
              ? this.currentCityEvent.stepX
              : this.currentCityEvent.startX,
          z:
            this.currentCityEvent.status === 'active'
              ? this.currentCityEvent.stepZ
              : this.currentCityEvent.startZ,
          color: this.currentCityEvent.def.accentColor,
        }
      : null;

    const effectiveTimerSec =
      this.missionTimerSec !== null
        ? this.missionTimerSec
        : this.currentCityEvent?.status === 'active'
        ? Math.max(0, this.currentCityEvent.timerSec)
        : null;

    const isNight = this.isNightNow();
    const hourFloat = ((this.dayTime + 0.25) % 1) * 24;
    const hr = Math.floor(hourFloat);
    const min = Math.floor((hourFloat - hr) * 60);
    const timeOfDayLabel = `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;

    const chaseDistanceM = this.rivalActive
      ? Math.round(
          Math.hypot(
            this.rivalPos.x - this.playerPos.x,
            this.rivalPos.z - this.playerPos.z
          )
        )
      : null;

    const isCampaignSpeechView = Boolean(
      this.campaignSeq &&
        (this.campaignSeq.phase === 'stage_speech' ||
          this.campaignSeq.phase === 'finale_cheer')
    );
    const isTheatreView = Boolean(
      this.theatreSeq &&
        (this.theatreSeq.phase === 'watching_movie' ||
          this.theatreSeq.phase === 'post_reaction')
    );
    const minZoom = isCampaignSpeechView
      ? 4.8
      : isTheatreView
      ? 2.2
      : this.activeVehicle
      ? 5.2
      : 2.8;
    const maxZoom = isCampaignSpeechView
      ? 32.0
      : isTheatreView
      ? 16.5
      : this.activeVehicle
      ? 18.5
      : 13.5;
    const curZoom = isCampaignSpeechView
      ? this.campaignCamDist
      : isTheatreView && this.theatreSeq
      ? this.theatreSeq.theatreCamDist
      : this.activeVehicle
      ? this.camZoomDriving
      : this.camZoomOnFoot;
    const camZoomPct = Math.round(((curZoom - minZoom) / (maxZoom - minZoom)) * 100);
    const weatherLabel =
      this.weatherSnowLevel > 0.45
        ? 'Snow'
        : this.weatherRainLevel > 0.5
        ? 'Rain'
        : this.weatherRainLevel > 0.12 || this.weatherSnowLevel > 0.12
        ? 'Overcast'
        : 'Clear';

    const inAcademy = this.isInsideAcademyBuilding();
    const onAcademyCampus =
      Math.abs(this.playerPos.x - ACADEMY_LOCATION.centerX) <= 28 &&
      Math.abs(this.playerPos.z - ACADEMY_LOCATION.centerZ) <= 28;
    const inNightclub = this.isInsideNightclubBuilding();
    const inAdminHq = this.isInsideAdminHq();
    const inTheatre = this.isInsideTheatreBuilding();
    const vipBounds = this.city.nightclub.vipBounds;
    const inClubVipZone =
      inNightclub &&
      this.playerPos.x >= vipBounds.minX &&
      this.playerPos.x <= vipBounds.maxX &&
      this.playerPos.z >= vipBounds.minZ &&
      this.playerPos.z <= vipBounds.maxZ;

    const clubTimeSec = soundEngine.getClubAudioCurrentTime(
      clubSyncClient.getSyncedTrackPositionSec()
    );
    const clubLyric = getLyricStateAtTime(clubTimeSec);
    const sharedClubMusic = clubSyncClient.getMusicState();

    const theatreState: TheatreHudState | null = this.theatreSeq
      ? {
          active: true,
          phase: this.theatreSeq.phase,
          isSeatedTogether:
            this.theatreSeq.phase === 'watching_movie' ||
            this.theatreSeq.phase === 'post_reaction',
          videoStarted: this.theatreSeq.videoStarted,
          videoPlaying:
            this.theatreSeq.phase === 'watching_movie' &&
            this.theatreSeq.videoStarted &&
            !this.theatreSeq.videoPaused &&
            !this.theatreSeq.videoEnded,
          videoPaused: this.theatreSeq.videoPaused,
          videoEnded: this.theatreSeq.videoEnded,
          canStartMovie:
            this.theatreSeq.phase === 'watching_movie' && !this.theatreSeq.videoStarted,
          currentTimeSec: this.theatreVideoEl?.currentTime ?? 0,
          durationSec:
            this.theatreVideoEl && Number.isFinite(this.theatreVideoEl.duration)
              ? this.theatreVideoEl.duration
              : 0,
        }
      : null;

    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      isDriving: Boolean(this.activeVehicle),
      isTransitioningVehicle: Boolean(this.vehicleTransition),
      vehicleName: this.activeVehicle?.rig.spec.name ?? '',
      vehicleKind: this.activeVehicle?.rig.kind ?? null,
      isConvertible: Boolean(this.activeVehicle?.rig.isConvertible),
      convertibleRoofOpen: this.activeVehicle?.rig.getRoofOpen
        ? this.activeVehicle.rig.getRoofOpen()
        : true,
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 4.2) : 0,
      nearVehicleName: nearestVeh ? nearestVeh.rig.spec.name : null,
      nearVehicleDoorReady,
      nearInteractLabel,
      passengerInteractLabel,
      inAcademyBuilding: inAcademy,
      isSeatedInAcademy: Boolean(this.seatedChair),
      inNightclubBuilding: inNightclub,
      inClubVipZone,
      clubMusicPlaying: soundEngine.isClubMusicPlaying(),
      clubMusicVolume: soundEngine.getClubMusicVolume(),
      clubTrackName: soundEngine.getClubTrackName(),
      clubSongSection: clubLyric.section,
      clubLyricLine: clubLyric.line,
      clubPublicPlayers: clubSyncClient.getClubPublicCount(),
      clubShowDjPanel: this.clubDjPanelOpen,
      clubLastDjActor: sharedClubMusic.lastUpdatedBy,
      activeDance: this.activeDance,
      danceMenuOpen: this.danceMenuOpen,
      currentDistrict: inAdminHq
        ? 'Admin Headquarters'
        : inTheatre
        ? 'Optimum Theatre'
        : inNightclub
        ? inClubVipZone
          ? 'Optimum Club · VIP'
          : 'Optimum Nightclub'
        : onAcademyCampus
        ? 'Optimum Academy'
        : currentDistrict.name,
      currentDistrictColor: inAdminHq || inTheatre
        ? '#38bdf8'
        : inNightclub
        ? NIGHTCLUB_LOCATION.color
        : onAcademyCampus
        ? ACADEMY_LOCATION.color
        : currentDistrict.color,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      activeMissionId: this.activeMission?.id ?? null,
      activeMissionTitle,
      activeObjectiveText,
      activeObjectiveHint,
      activeMissionStep,
      activeMissionTotalSteps,
      activeRewardText,
      missionTimerSec: effectiveTimerSec,
      chaseDistanceM,
      rivalActive: this.rivalActive,
      activeEvent,
      waypoint,
      minimapEntities,
      timeOfDayLabel,
      isNight,
      toastMessage: this.toastMessage,
      freeLook: this.camFreeLook,
      camPitchDeg: Math.round(
        THREE.MathUtils.radToDeg(
          isTheatreView && this.theatreSeq ? this.theatreSeq.theatreCamPitch : this.camPitch
        )
      ),
      camZoomPct,
      weatherLabel,
      weatherMode: this.weatherMode,
      graphicsQuality: this.graphicsQuality,
      autoOptimize: this.autoOptimize,
      cinematicLock: Boolean(
        this.flashSeq && this.flashSeq.phase === 'arrival_scene'
      ),
      cinematicBanner:
        this.flashSeq && this.flashSeq.phase === 'arrival_scene'
          ? 'FLIGHT ARRIVAL · FLASH AT OPTIMUM INTERNATIONAL AIRPORT'
          : isCampaignSpeechView
          ? 'LIVE KEYNOTE · ADMIN FLASH AT OPTIMUM CAMPAIGN'
          : null,
      campaignSpeechView: isCampaignSpeechView,
      campaignSpeech:
        this.campaignSeq && this.campaignSeq.phase === 'stage_speech'
          ? {
              lineIndex: this.campaignSeq.speechIdx,
              totalLines: CAMPAIGN_SPEECH_LINES.length,
              speaker: 'Admin Flash',
              text: CAMPAIGN_SPEECH_LINES[this.campaignSeq.speechIdx] ?? '',
              progress01:
                (this.campaignSeq.speechIdx + 1) / CAMPAIGN_SPEECH_LINES.length,
            }
          : null,
      theatreState,
    });
  }

  private updateFlashMissionSequence(dt: number, elapsed: number) {
    const seq = this.flashSeq;
    if (!seq || seq.phase !== 'arrival_scene') return;

    seq.phaseElapsed += dt;
    const t = seq.phaseElapsed;
    const car = seq.car;

    soundEngine.updateEngine(false, 0);
    soundEngine.updateAmbientCity(true, false, 0);

    // Keep player's car right where they drove & stopped it (zero teleportation)
    if (car) {
      car.speed = THREE.MathUtils.damp(car.speed, 0, 8, dt);
      const gy = this.getGroundHeightAt(car.x, car.z);
      car.rig.root.position.set(car.x, gy, car.z);
      car.rig.root.rotation.y = car.yaw;
      const driverSeat = this.getSeatWorldPosition(car);
      this.mascot.root.visible = true;
      this.mascot.root.position.copy(driverSeat);
      this.mascot.root.rotation.set(0, car.yaw, 0);
      updateMascotAnimation(this.mascot, 'drive', elapsed, dt, 0, false, 0);
    }

    // 1) Airliner descends -> flares & touches down -> taxis smoothly to Terminal 1 gate
    if (t < 2.6) {
      const u = t / 2.6;
      const flare = THREE.MathUtils.clamp((u - 0.72) / 0.28, 0, 1);
      seq.planePos.set(
        AIRPORT_LOCATION.runwayX,
        THREE.MathUtils.lerp(24, 0.04, u * (2 - u * 0.9)),
        THREE.MathUtils.lerp(-125, -40, u)
      );
      seq.planeRotY = 0;
      seq.planePitchX = THREE.MathUtils.lerp(0.03, -0.075, flare);
      seq.planeRollZ = 0;
      this.city.airport.setLandingSmoke(0);
    } else if (t < 4.3) {
      if (!seq.touchdownFired) {
        seq.touchdownFired = true;
        soundEngine.playImpact(0.7);
      }
      const u = (t - 2.6) / 1.7;
      const decelEase = 1 - Math.pow(1 - u, 1.8);
      seq.planePos.set(AIRPORT_LOCATION.runwayX, 0.04, THREE.MathUtils.lerp(-40, -12, decelEase));
      seq.planeRotY = 0;
      seq.planePitchX = THREE.MathUtils.lerp(-0.075, 0, Math.min(1, u * 3));
      seq.planeRollZ = 0;
      this.city.airport.setLandingSmoke(Math.max(0, 1 - u * 1.1));
    } else {
      this.city.airport.setLandingSmoke(0);
      const u = THREE.MathUtils.clamp((t - 4.3) / 1.9, 0, 1);
      const smooth = u * u * (3 - 2 * u);
      seq.planePos.set(
        THREE.MathUtils.lerp(AIRPORT_LOCATION.runwayX, 272, smooth),
        THREE.MathUtils.lerp(0.04, 0.02, smooth),
        THREE.MathUtils.lerp(-12, 0, smooth)
      );
      seq.planeRotY = THREE.MathUtils.lerp(0, -Math.PI * 0.48, smooth);
      seq.planePitchX = 0;
      seq.planeRollZ = 0;
    }

    // 2) Passengers deplane & Terminal 1 glass doors open for Flash
    seq.deplaneProgress = THREE.MathUtils.clamp((t - 4.4) / 2.2, 0, 0.98);
    seq.doorsOpenFrac = THREE.MathUtils.clamp((t - 4.8) / 0.7, 0, 1);

    if (t >= 4.9) {
      const walkU = THREE.MathUtils.clamp((t - 4.9) / 2.1, 0, 1);
      const fx = THREE.MathUtils.lerp(238.0, 228.0, walkU);
      const fy = fx >= 234 ? 0.22 : 0.18;
      seq.flashPos.set(fx, fy, 0);
      seq.flashYaw = -Math.PI / 2;
      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.y = seq.flashYaw;
      const mode: FlashPoseMode = walkU < 0.98 ? 'walk' : 'stand';
      this._flashLookVec.copy(car ? car.rig.root.position : this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        mode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking()
      );
    } else {
      this.flashMissionRig.root.visible = false;
    }

    if (seq.dialogueStage === 0 && t >= 0.2) {
      seq.dialogueStage = 1;
      voiceEngine.speak(
        'Optimum ATC',
        'Optimum Flight Zero-One cleared for landing on Runway One-Eight Right. Flash inbound.',
        'narrator',
        '#38bdf8'
      );
    } else if (seq.dialogueStage === 1 && t >= 4.9) {
      seq.dialogueStage = 2;
      voiceEngine.speak(
        'Flash',
        'I am waiting outside Terminal One. Park in the VIP Pickup Bay and step out, Agent.',
        'admin',
        '#38bdf8'
      );
    }

    // Camera pans cleanly to runway landing, then Terminal 1 curbside showing Flash waiting
    if (t < 3.4) {
      this._cinCamVec.set(284, 11.0, -36);
      this._cinLookVec.set(seq.planePos.x, Math.max(2.2, seq.planePos.y), seq.planePos.z);
    } else if (t < 4.9) {
      this._cinCamVec.set(277, 5.8, 22);
      this._cinLookVec.set(seq.planePos.x - 4, 2.2, seq.planePos.z);
    } else {
      this._cinCamVec.set(220.5, 3.1, 8.2);
      this._cinLookVec.set(229.5, 1.75, 0);
    }
    this.camCurrentPos.lerp(this._cinCamVec, 1 - Math.exp(-4.6 * dt));
    this.camCurrentLook.lerp(this._cinLookVec, 1 - Math.exp(-5.6 * dt));
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    if (t >= 7.4) {
      seq.phase = 'park_and_exit';
      seq.phaseElapsed = 0;
      seq.dialogueStage = 0;
      seq.doorsOpenFrac = 1;
      seq.flashPos.set(228.0, 0.18, 0);
      seq.flashYaw = Math.atan2(
        (car?.x ?? this.playerPos.x) - 228.0,
        (car?.z ?? this.playerPos.z) - 0
      );
      this.missionStepIndex = 2;
      if (car) {
        this.camYaw = car.yaw + Math.PI;
        this.camPitch = 0.28;
      }
      this.updateCheckpointVisual();
      soundEngine.playCheckpoint();
      this.showToast('Park in the VIP Pickup Bay outside Terminal 1 and press Exit (E / F)!');
    }
  }

  private updateLevel1PlayableFlash(dt: number, elapsed: number) {
    const seq = this.flashSeq;
    if (!seq || seq.phase === 'arrival_scene') return;

    seq.phaseElapsed += dt;
    if (seq.airportCarWarnCooldown > 0) {
      seq.airportCarWarnCooldown = Math.max(0, seq.airportCarWarnCooldown - dt);
    }

    // Track Convertible Sports Car player gets into (never accept an ordinary closed-roof car or bike)
    if (this.isConvertibleCar(this.activeVehicle)) {
      seq.car = this.activeVehicle;
    }

    // ------------------------------------------------------------------
    // PHASE 0: DRIVE TO THE AIRPORT
    // ------------------------------------------------------------------
    if (seq.phase === 'drive_to_airport') {
      this.flashMissionRig.root.visible = false;

      if (this.activeVehicle && !this.isConvertibleCar(this.activeVehicle) && seq.airportCarWarnCooldown <= 0) {
        seq.airportCarWarnCooldown = 3.5;
        this.showToast('Flash VIP pickup requires the Optimum Apex Spyder Convertible!');
      }

      // Bring the airliner visibly down its glide slope once player nears the East Highway
      if (this.playerPos.x >= 155) {
        const approachU = THREE.MathUtils.clamp((this.playerPos.x - 155) / 60, 0, 1);
        seq.planePos.set(
          AIRPORT_LOCATION.runwayX,
          THREE.MathUtils.lerp(42, 18, approachU),
          THREE.MathUtils.lerp(-185, -110, approachU)
        );
      } else {
        seq.planePos.set(
          AIRPORT_LOCATION.runwayX,
          42 + Math.sin(elapsed * 0.9) * 1.2,
          -185
        );
      }

      const dAirport = Math.hypot(
        this.playerPos.x - AIRPORT_LOCATION.dropoffX,
        this.playerPos.z - AIRPORT_LOCATION.dropoffZ
      );
      if (
        this.playerPos.x >= 211 &&
        this.playerPos.x <= 228 &&
        Math.abs(this.playerPos.z) <= 18 &&
        dAirport <= 17.5
      ) {
        if (this.isConvertibleCar(this.activeVehicle)) {
          seq.car = this.activeVehicle;
          seq.car.speed *= 0.25;
          seq.phase = 'arrival_scene';
          seq.phaseElapsed = 0;
          seq.dialogueStage = 0;
          seq.touchdownFired = false;
          this.missionStepIndex = 1;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          this.showToast('Optimum Flight 01 Landing at Terminal 1!');
        } else if (seq.airportCarWarnCooldown <= 0) {
          seq.airportCarWarnCooldown = 3.5;
          this.showToast('Drive the Optimum Apex Spyder Convertible to pick up Flash!');
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 2: PARK NEAR FLASH & EXIT THE CAR
    // ------------------------------------------------------------------
    if (seq.phase === 'park_and_exit') {
      seq.deplaneProgress = 1;
      seq.doorsOpenFrac = THREE.MathUtils.clamp(1 - seq.phaseElapsed / 1.5, 0, 1);

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      const targetLook = seq.car ? seq.car.rig.root.position : this.playerPos;
      const desiredYaw = Math.atan2(
        targetLook.x - seq.flashPos.x,
        targetLook.z - seq.flashPos.z
      );
      const yd = Math.atan2(Math.sin(desiredYaw - seq.flashYaw), Math.cos(desiredYaw - seq.flashYaw));
      seq.flashYaw += yd * Math.min(1, 5 * dt);
      this.flashMissionRig.root.rotation.y = seq.flashYaw;
      this._flashLookVec.copy(targetLook);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'stand',
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        false
      );

      if (this.isConvertibleCar(this.activeVehicle)) {
        const dBay = Math.hypot(
          this.activeVehicle.x - AIRPORT_LOCATION.dropoffX,
          this.activeVehicle.z - AIRPORT_LOCATION.dropoffZ
        );
        const dFlash = Math.hypot(
          this.activeVehicle.x - seq.flashPos.x,
          this.activeVehicle.z - seq.flashPos.z
        );
        if (
          (dBay <= 12.5 || dFlash <= 12.5) &&
          this.activeVehicle.x <= 227.5 &&
          Math.abs(this.activeVehicle.speed) < 2.2 &&
          seq.dialogueStage === 0
        ) {
          seq.dialogueStage = 1;
          this.showToast('Parked near Flash! Tap Board Flash (B) or Exit (E / F) so Flash enters!');
        }
      } else if (!this.activeVehicle && !this.vehicleTransition) {
        const car = seq.car;
        const dPark = car
          ? Math.hypot(car.x - AIRPORT_LOCATION.dropoffX, car.z - AIRPORT_LOCATION.dropoffZ)
          : 999;
        const dFlash = car
          ? Math.hypot(car.x - seq.flashPos.x, car.z - seq.flashPos.z)
          : 999;
        if (car && car.x <= 227.6 && (dPark <= 15.5 || dFlash <= 16.0)) {
          seq.phase = 'flash_boarding';
          seq.phaseElapsed = 0;
          seq.dialogueStage = 0;
          seq.boardingStage = 0;
          this.missionStepIndex = 3;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          voiceEngine.speak(
            'Flash',
            'Thank you, Agent. Walking over to board your car now.',
            'admin',
            '#38bdf8'
          );
          this.showToast('Flash is walking to your passenger seat!');
        } else if (seq.airportCarWarnCooldown <= 0) {
          seq.airportCarWarnCooldown = 3.5;
          this.showToast('Park inside the VIP Pickup Bay outside Terminal 1 before exiting!');
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 3: FLASH WALKS TOWARD PLAYER & ENTERS PASSENGER SEAT
    // ------------------------------------------------------------------
    if (seq.phase === 'flash_boarding') {
      seq.deplaneProgress = 1;
      seq.doorsOpenFrac = 0;
      const car = seq.car;
      if (!car) return;
      car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);

      const approach = this.getUnobstructedPassengerDoorApproach(car);
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;
      if (seq.boardingStage === 0) {
        const nav = this.moveFlashAlongPath(
          seq.flashPos,
          approach.x,
          approach.z,
          3.85,
          dt,
          false
        );
        if (nav.distToTarget <= 0.36) {
          seq.boardingStage = 1;
          seq.phaseElapsed = 0;
          soundEngine.playDoorToggle();
        } else if (nav.yaw !== null) {
          seq.flashYaw = nav.yaw;
          flashMode = 'walk';
        }
      } else {
        const enterRes = this.stepFlashDoorEnter(
          seq.flashPos,
          seq.flashYaw,
          car,
          approach.x,
          approach.z,
          approach.side,
          seq.phaseElapsed
        );
        seq.flashYaw = enterRes.yaw;
        flashMode = enterRes.mode;
        flashAnimProg = enterRes.animProgress;

        if (enterRes.done) {
          if (this.activeVehicle === car) {
            seq.phase = 'drive_to_hq';
            seq.phaseElapsed = 0;
            seq.dialogueStage = 0;
            this.missionStepIndex = 5;
            this.showToast('Take Flash to Admin Headquarters — Follow the GPS route!');
          } else {
            seq.phase = 'reenter_car';
            seq.phaseElapsed = 0;
            seq.dialogueStage = 0;
            this.missionStepIndex = 4;
            this.showToast("Flash is in the passenger seat — Get back into the driver's seat!");
          }
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          return;
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 4: PLAYER GETS BACK INTO THE DRIVER'S SEAT
    // ------------------------------------------------------------------
    if (seq.phase === 'reenter_car') {
      const car = seq.car;
      if (!car) return;

      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);
      this._flashLookVec.copy(this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        false
      );

      if (this.activeVehicle === car && !this.vehicleTransition) {
        seq.phase = 'drive_to_hq';
        seq.phaseElapsed = 0;
        seq.dialogueStage = 0;
        this.missionStepIndex = 5;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        voiceEngine.speak(
          'Flash',
          'Take me to Admin Headquarters, Agent. Follow the GPS route.',
          'admin',
          '#38bdf8'
        );
        this.showToast('Take Flash to Admin Headquarters — Follow the GPS route!');
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 5: PERSONALLY DRIVE FLASH TO ADMIN HEADQUARTERS
    // ------------------------------------------------------------------
    if (seq.phase === 'drive_to_hq') {
      const car = seq.car;
      if (!car) return;

      // Flash remains visibly seated in right passenger seat throughout the entire city drive!
      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);

      const distToHq = Math.hypot(car.x - 0, car.z - 14.5);
      this._flashLookVec.copy(this.mascot.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        voiceEngine.isSpeaking()
      );

      if (seq.dialogueStage === 0 && seq.phaseElapsed >= 2.8) {
        seq.dialogueStage = 1;
        voiceEngine.speak(
          'Flash',
          'Optimum Metropolis looks strong. Our network nodes are counting on us.',
          'admin',
          '#38bdf8'
        );
      } else if (
        seq.dialogueStage === 1 &&
        (seq.phaseElapsed >= 9.0 || distToHq < 130)
      ) {
        seq.dialogueStage = 2;
        voiceEngine.speak(
          'Optimum',
          'Headquarters is straight ahead along the GPS route, Flash.',
          'optimum_hero',
          '#22d3ee'
        );
      }

      // Arrive outside Admin Headquarters South Entrance (0, 14.5)
      if (distToHq <= 12.5) {
        const isCarStillMoving =
          this.activeVehicle === car && Math.abs(car.speed) > 3.5;
        if (isCarStillMoving) {
          if (seq.airportCarWarnCooldown <= 0) {
            seq.airportCarWarnCooldown = 2.0;
            this.showToast('Slow down to a stop to drop off Flash at Admin Headquarters!');
          }
        } else {
          seq.phase = 'hq_flash_exit_escort';
          seq.phaseElapsed = 0;
          seq.dialogueStage = 0;
          seq.flashOutOfCar = false;
          car.speed = 0;
          car.rig.setBoostActive(false, 0);
          this.missionStepIndex = 6;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          soundEngine.playDoorToggle();
          voiceEngine.speak(
            'Flash',
            'We have reached Admin Headquarters. Step out and escort me inside.',
            'admin',
            '#38bdf8'
          );
          this.showToast('Flash is exiting the car — Escort him inside Admin Headquarters!');
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 6: FLASH EXITS CAR & PLAYER ESCORTS HIM INSIDE ADMIN HQ
    // ------------------------------------------------------------------
    if (seq.phase === 'hq_flash_exit_escort') {
      const car = seq.car;
      let flashMode: FlashPoseMode = 'stand';
      let flashAnimProg = 0;

      if (!seq.flashOutOfCar && car) {
        const exitRes = this.stepFlashDoorExit(seq.flashPos, car, seq.phaseElapsed, Math.PI);
        seq.flashYaw = exitRes.yaw;
        flashMode = exitRes.mode;
        flashAnimProg = exitRes.animProgress;
        if (exitRes.done) {
          seq.flashOutOfCar = true;
          seq.phaseElapsed = 0;
        }
      } else {
        // Flash follows and walks with player inside Admin HQ without clipping through parked vehicles
        let targetX = 0.55;
        let targetZ = 11.4;
        if (!this.activeVehicle) {
          if (this.playerPos.z > 8.75) {
            targetX = THREE.MathUtils.clamp(this.playerPos.x + 1.1, -2.5, 2.5);
            targetZ = THREE.MathUtils.clamp(this.playerPos.z + 0.6, 9.4, 15.5);
          } else if (seq.flashPos.z > 8.4) {
            // Route cleanly through center sliding glass doors (0.55, 7.2)
            targetX = 0.55;
            targetZ = 7.2;
          } else {
            targetX = THREE.MathUtils.clamp(this.playerPos.x + 1.15, -5.5, 5.5);
            targetZ = THREE.MathUtils.clamp(this.playerPos.z + 0.75, 0.8, 7.5);
          }
        }

        const dx = targetX - seq.flashPos.x;
        const dz = targetZ - seq.flashPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.45) {
          if (seq.flashPos.z > 8.2) {
            const nav = this.moveFlashAlongPath(seq.flashPos, targetX, targetZ, 4.6, dt, true);
            if (nav.yaw !== null) seq.flashYaw = nav.yaw;
          } else {
            const stepDist = Math.min(dist, 4.6 * dt);
            const nextPos = this.resolveCircleColliders(
              seq.flashPos.x + (dx / dist) * stepDist,
              seq.flashPos.z + (dz / dist) * stepDist,
              0.4,
              false
            );
            seq.flashPos.x = nextPos[0];
            seq.flashPos.z = nextPos[1];
            seq.flashPos.y = seq.flashPos.z > 8.75 ? 0.4 : 0.41;
            seq.flashYaw = Math.atan2(dx, dz);
          }
          flashMode = 'walk';
        } else {
          const lookYaw = Math.atan2(
            this.playerPos.x - seq.flashPos.x,
            this.playerPos.z - seq.flashPos.z
          );
          const yd = Math.atan2(
            Math.sin(lookYaw - seq.flashYaw),
            Math.cos(lookYaw - seq.flashYaw)
          );
          seq.flashYaw += yd * Math.min(1, 6 * dt);
          flashMode = 'stand';
        }

        if (
          !this.activeVehicle &&
          this.playerPos.z < 5.6 &&
          Math.abs(this.playerPos.x) < 7.5 &&
          seq.flashPos.z < 6.8
        ) {
          seq.phase = 'hq_to_desk';
          seq.phaseElapsed = 0;
          seq.boardingStage = 0;
          seq.dialogueStage = 0;
          this.missionStepIndex = 7;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          this.showToast('Flash is walking to his Admin Desk!');
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 7: FLASH WALKS TO ADMIN DESK & SITS DOWN -> COMPLETE LEVEL 1
    // ------------------------------------------------------------------
    if (seq.phase === 'hq_to_desk') {
      let flashMode: FlashPoseMode = 'walk';
      if (seq.boardingStage < 3) {
        const wpX = seq.boardingStage === 0 ? 2.85 : seq.boardingStage === 1 ? 2.85 : 0;
        const wpZ = seq.boardingStage === 0 ? -1.2 : seq.boardingStage === 1 ? -4.78 : -4.78;
        const dx = wpX - seq.flashPos.x;
        const dz = wpZ - seq.flashPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.16) {
          const stepDist = Math.min(dist, 3.6 * dt);
          seq.flashPos.x += (dx / dist) * stepDist;
          seq.flashPos.z += (dz / dist) * stepDist;
          seq.flashPos.y = 0.41;
          seq.flashYaw = Math.atan2(dx, dz);
          flashMode = 'walk';
        } else {
          seq.boardingStage += 1;
          if (seq.boardingStage >= 3) {
            seq.phaseElapsed = 0;
            seq.flashPos.set(0, 0.41, -4.78);
            seq.flashYaw = 0;
            voiceEngine.speak(
              'Flash',
              'Systems are online. I have taken command at Admin Headquarters—well done, Agent.',
              'admin',
              '#38bdf8'
            );
          }
        }
      } else {
        seq.flashPos.set(0, 0.41, -4.78);
        seq.flashYaw = 0;
        flashMode = 'sit_desk';
        if (seq.phaseElapsed >= 1.8) {
          this.finishFlashAirportMission();
          return;
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.y = seq.flashYaw;
      this._flashLookVec.copy(this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking()
      );
    }
  }

  private startLevel2CampaignMission(mission: MissionDefinition) {
    this.activeMission = mission;
    this.pendingMission = null;
    this.missionTimerSec = null;
    this.refreshBeaconVisibility();

    // Admin Flash starts seated inside Admin Headquarters
    this.city.adminHq.adminRig.root.visible = true;
    this.flashMissionRig.root.visible = false;
    this.city.campaign.setScreenSlide(0);
    this.syncCampaignCrowdVisibility();

    const currentCar = this.isConvertibleCar(this.activeVehicle) ? this.activeVehicle : null;
    if (currentCar) {
      currentCar.rig.setRoofOpen?.(true, false);
    } else {
      this.getFlashConvertibleVehicle()?.rig.setRoofOpen?.(true, true);
    }

    this.missionStepIndex = currentCar ? 1 : 0;
    this.campaignSeq = {
      phase: currentCar ? 'pickup_hq' : 'enter_car',
      phaseElapsed: 0,
      dialogueStage: 0,
      car: currentCar,
      flashPos: new THREE.Vector3(0, 0.41, -4.78),
      flashYaw: 0,
      boardingStage: 0,
      walkWaypointIdx: 0,
      speechIdx: 0,
      speechTimer: 0,
      speechLineSpoken: false,
      cheerStarted: false,
      flashInCar: false,
      speechCamInitialized: false,
      stopHoldTimer: 0,
      warnCooldown: 0,
    };

    this.updateCheckpointVisual();
    soundEngine.playCheckpoint();
    voiceEngine.playMissionBriefing('m2_mump2p');
    this.showToast(
      currentCar
        ? 'Level 2: Stop outside Admin HQ entrance (0, 14.5) in the open-top Convertible!'
        : 'Level 2: Get into the Optimum Apex Spyder Convertible outside Admin Headquarters!'
    );
  }

  private updateLevel2Campaign(dt: number, elapsed: number) {
    const seq = this.campaignSeq;
    if (!seq) return;

    seq.phaseElapsed += dt;
    if (seq.warnCooldown > 0) {
      seq.warnCooldown = Math.max(0, seq.warnCooldown - dt);
    }

    if (this.isConvertibleCar(this.activeVehicle)) {
      seq.car = this.activeVehicle;
    }
    // Keep the convertible roof open throughout the Level 2 Campaign journey
    if (seq.car && seq.car.rig.isConvertible) {
      seq.car.rig.setRoofOpen?.(true, false);
    }

    // ------------------------------------------------------------------
    // PHASE 0: PLAYER ENTERS CONVERTIBLE OUTSIDE ADMIN HEADQUARTERS
    // ------------------------------------------------------------------
    if (seq.phase === 'enter_car') {
      if (this.isConvertibleCar(this.activeVehicle) && !this.vehicleTransition) {
        seq.car = this.activeVehicle;
        seq.car.rig.setRoofOpen?.(true, false);
        seq.phase = 'pickup_hq';
        seq.phaseElapsed = 0;
        this.missionStepIndex = 1;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        this.showToast('Drive to the Admin HQ entrance pickup bay (0, 14.5) and stop for Flash!');
      } else if (
        this.activeVehicle &&
        !this.isConvertibleCar(this.activeVehicle) &&
        seq.warnCooldown <= 0
      ) {
        seq.warnCooldown = 3.5;
        this.showToast('Level 2 Campaign requires the Optimum Apex Spyder Convertible!');
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 1: DRIVE & STOP AT ADMIN HEADQUARTERS ENTRANCE
    // ------------------------------------------------------------------
    if (seq.phase === 'pickup_hq') {
      const car =
        seq.car ??
        (this.isConvertibleCar(this.activeVehicle)
          ? this.activeVehicle
          : this.getFlashConvertibleVehicle());
      if (!car) return;

      const distHq = Math.hypot(car.x - 0, car.z - 14.5);
      if (distHq <= 12.5) {
        if (this.activeVehicle === car && Math.abs(car.speed) > 1.8) {
          if (seq.warnCooldown <= 0) {
            seq.warnCooldown = 2.2;
            this.showToast('Bring your car to a stop outside Admin HQ so Flash can board!');
          }
        } else if (this.activeVehicle === car) {
          this.triggerFlashPassengerEntry();
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 2: FLASH WALKS OUT OF HQ & BOARDS PASSENGER SEAT
    // ------------------------------------------------------------------
    if (seq.phase === 'flash_boards') {
      const car = seq.car;
      if (!car) return;
      car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);

      const approach = this.getUnobstructedPassengerDoorApproach(car);
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;

      if (seq.boardingStage === 0) {
        const waypoints: Array<[number, number]> = [
          [2.85, -4.78],
          [2.85, -1.2],
          [0.45, 7.2],
          [0.45, 11.2],
        ];

        const onFinalApproach = seq.walkWaypointIdx >= waypoints.length;
        const targetX = onFinalApproach ? approach.x : waypoints[seq.walkWaypointIdx][0];
        const targetZ = onFinalApproach ? approach.z : waypoints[seq.walkWaypointIdx][1];

        if (!onFinalApproach && seq.walkWaypointIdx < 3) {
          const dx = targetX - seq.flashPos.x;
          const dz = targetZ - seq.flashPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.35) {
            seq.walkWaypointIdx += 1;
          } else {
            const stepDist = Math.min(dist, 4.1 * dt);
            seq.flashPos.x += (dx / dist) * stepDist;
            seq.flashPos.z += (dz / dist) * stepDist;
            seq.flashPos.y = seq.flashPos.z < 8.75 ? 0.41 : this.getGroundHeightAt(seq.flashPos.x, seq.flashPos.z);
            seq.flashYaw = Math.atan2(dx, dz);
            flashMode = 'walk';
          }
        } else {
          const nav = this.moveFlashAlongPath(seq.flashPos, targetX, targetZ, 4.1, dt, true);
          if (onFinalApproach && nav.distToTarget <= 0.4) {
            seq.boardingStage = 1;
            seq.phaseElapsed = 0;
            soundEngine.playDoorToggle();
          } else if (!onFinalApproach && nav.distToTarget <= 0.38) {
            seq.walkWaypointIdx += 1;
          } else if (nav.yaw !== null) {
            seq.flashYaw = nav.yaw;
            flashMode = 'walk';
          }
        }
      } else {
        const enterRes = this.stepFlashDoorEnter(
          seq.flashPos,
          seq.flashYaw,
          car,
          approach.x,
          approach.z,
          approach.side,
          seq.phaseElapsed
        );
        seq.flashYaw = enterRes.yaw;
        flashMode = enterRes.mode;
        flashAnimProg = enterRes.animProgress;

        if (enterRes.done) {
          seq.phase = 'drive_campaign';
          seq.phaseElapsed = 0;
          seq.dialogueStage = 0;
          this.missionStepIndex = 3;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          voiceEngine.speak(
            'Flash',
            this.activeVehicle === car
              ? 'Drive me to the Optimum Campaign Plaza, Agent. Follow the GPS route.'
              : 'I am in the passenger seat. Step into the driver seat to head to Campaign Plaza!',
            'admin',
            '#38bdf8'
          );
          this.showToast(
            this.activeVehicle === car
              ? 'Drive Flash to the Optimum Campaign Plaza — Follow the GPS route!'
              : "Flash is seated inside — Get into the driver's seat to drive!"
          );
          return;
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(car.rig.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 3: PLAYER MANUALLY DRIVES FLASH TO OPTIMUM CAMPAIGN VENUE
    // ------------------------------------------------------------------
    if (seq.phase === 'drive_campaign') {
      const car = seq.car;
      if (!car) return;

      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);

      const distToCamp = Math.hypot(
        car.x - CAMPAIGN_LOCATION.dropoffX,
        car.z - CAMPAIGN_LOCATION.dropoffZ
      );

      this._flashLookVec.copy(this.mascot.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        voiceEngine.isSpeaking()
      );

      if (seq.dialogueStage === 0 && seq.phaseElapsed >= 3.0) {
        seq.dialogueStage = 1;
        voiceEngine.speak(
          'Flash',
          'A huge crowd has gathered at Optimum Campaign Plaza. It is time to show how Optimum moves blockchain data faster.',
          'admin',
          '#38bdf8'
        );
      } else if (
        seq.dialogueStage === 1 &&
        (seq.phaseElapsed >= 9.5 || distToCamp < 85)
      ) {
        seq.dialogueStage = 2;
        voiceEngine.speak(
          'Optimum',
          'Approaching Campaign Plaza now, Flash. Look at that crowd ahead!',
          'optimum_hero',
          '#22d3ee'
        );
      }

      if (distToCamp <= 13.5 && this.activeVehicle === car) {
        seq.phase = 'park_stop';
        seq.phaseElapsed = 0;
        seq.stopHoldTimer = 0;
        this.missionStepIndex = 4;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        this.showToast('Arrived at Optimum Campaign! Bring the car to a complete stop.');
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 4: STOP AND PARK THE CAR AT THE CAMPAIGN DROP-OFF BAY
    // ------------------------------------------------------------------
    if (seq.phase === 'park_stop') {
      const car = seq.car;
      if (!car) return;

      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);
      this._flashLookVec.copy(this.mascot.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        voiceEngine.isSpeaking()
      );

      const distToCamp = Math.hypot(
        car.x - CAMPAIGN_LOCATION.dropoffX,
        car.z - CAMPAIGN_LOCATION.dropoffZ
      );

      if (distToCamp > 16.5 && this.activeVehicle === car) {
        seq.phase = 'drive_campaign';
        seq.phaseElapsed = 0;
        this.missionStepIndex = 3;
        this.updateCheckpointVisual();
        return;
      }

      const carStopped = Math.abs(car.speed) < 1.15;
      if (distToCamp <= 12.2 && (carStopped || !this.activeVehicle)) {
        seq.stopHoldTimer += dt;
        if (seq.stopHoldTimer >= 0.25 || !this.activeVehicle) {
          car.speed = 0;
          car.rig.setBoostActive(false, 0);
          seq.phase = 'walk_to_stage';
          seq.phaseElapsed = 0;
          seq.boardingStage = 0;
          seq.walkWaypointIdx = 0;
          this.missionStepIndex = 5;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          soundEngine.playDoorToggle();
          voiceEngine.speak(
            'Flash',
            'Thank you, Agent. Heading up to the Optimum Campaign stage now!',
            'admin',
            '#38bdf8'
          );
          this.showToast('Flash is stepping onto the Optimum Campaign Stage!');
        }
      } else {
        seq.stopHoldTimer = 0;
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 5: FLASH STEPS OUT & WALKS DOWN VIP AISLE ONTO STAGE PODIUM
    // ------------------------------------------------------------------
    if (seq.phase === 'walk_to_stage') {
      const car = seq.car;
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;

      if (seq.boardingStage === 0 && car) {
        car.speed = 0;
        const exitRes = this.stepFlashDoorExit(seq.flashPos, car, seq.phaseElapsed, 0);
        seq.flashYaw = exitRes.yaw;
        flashMode = exitRes.mode;
        flashAnimProg = exitRes.animProgress;

        if (exitRes.done) {
          seq.boardingStage = 1;
          seq.walkWaypointIdx = 0;
          seq.phaseElapsed = 0;
        }
      } else {
        const stageRoute: Array<[number, number]> = [
          [-42, 97.5],
          [-42, 134.8],
          [-42, 138.4],
          [-40.5, 139.25],
          [-40.5, 139.95],
          [-42, 139.95],
        ];
        const wp = stageRoute[Math.min(seq.walkWaypointIdx, stageRoute.length - 1)];
        if (seq.walkWaypointIdx === 0) {
          const nav = this.moveFlashAlongPath(seq.flashPos, wp[0], wp[1], 4.9, dt, false);
          if (nav.distToTarget <= 0.25) {
            seq.walkWaypointIdx += 1;
          } else if (nav.yaw !== null) {
            seq.flashYaw = nav.yaw;
            flashMode = 'walk';
          }
        } else {
          const dx = wp[0] - seq.flashPos.x;
          const dz = wp[1] - seq.flashPos.z;
          const dist = Math.hypot(dx, dz);

          if (dist > 0.2) {
            const stepDist = Math.min(dist, 4.9 * dt);
            seq.flashPos.x += (dx / dist) * stepDist;
            seq.flashPos.z += (dz / dist) * stepDist;
            seq.flashPos.y = this.getGroundHeightAt(seq.flashPos.x, seq.flashPos.z);
            seq.flashYaw = Math.atan2(dx, dz);
            flashMode = 'walk';
          } else {
            seq.walkWaypointIdx += 1;
            if (seq.walkWaypointIdx >= stageRoute.length) {
              // Reached stage podium behind microphone facing the public crowd!
              seq.flashPos.set(-42, 1.35, 139.95);
              seq.flashYaw = Math.PI;
              seq.phase = 'stage_speech';
              seq.phaseElapsed = 0;
              seq.speechIdx = 0;
              seq.speechTimer = 0;
              seq.speechLineSpoken = false;
              seq.speechCamInitialized = false;
              this.missionStepIndex = 6;
              this.city.campaign.setScreenSlide(0);
              this.updateCheckpointVisual();
              soundEngine.playCheckpoint();
              return;
            }
          }
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.set(-42, 1.6, 124);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 6: PLAYER WALKS BACK TO CAR & FLASH BOARDS PASSENGER SEAT
    // ------------------------------------------------------------------
    if (seq.phase === 'return_walk_car') {
      let car = seq.car;
      if (!seq.flashInCar && this.isConvertibleCar(this.activeVehicle)) {
        car = this.activeVehicle;
        seq.car = car;
      }
      if (!car) {
        car = this.getFlashConvertibleVehicle();
        seq.car = car;
      }
      if (!car) return;

      if (seq.flashInCar) {
        const pSeat = this.getPassengerSeatWorldPosition(car);
        this.syncFlashSeatedInCar(car, pSeat);
        this._flashLookVec.copy(this.mascot.root.position);
        updateFlashCharacterAnimation(
          this.flashMissionRig,
          'sit_car',
          dt,
          elapsed,
          this._flashLookVec,
          pSeat,
          voiceEngine.isSpeaking()
        );

        if (this.activeVehicle === car && !this.vehicleTransition) {
          seq.phase = 'return_drive_hq';
          seq.phaseElapsed = 0;
          seq.dialogueStage = 0;
          seq.stopHoldTimer = 0;
          this.missionStepIndex = 8;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          voiceEngine.speak(
            'Flash',
            'Thank you for bringing everyone together today. Now take me back to Admin Headquarters.',
            'admin',
            '#38bdf8'
          );
          this.showToast('Drive Flash back to Admin Headquarters along the GPS route!');
        }
        return;
      }

      if (seq.boardingStage === 1) {
        car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);
      }

      const approach = this.getUnobstructedPassengerDoorApproach(car);
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;

      if (seq.boardingStage === 0) {
        const returnRoute: Array<[number, number]> = [
          [-40.5, 139.95],
          [-40.5, 139.25],
          [-42, 138.4],
          [-42, 134.8],
          [-42, 97.5],
        ];
        const onFinalApproach = seq.walkWaypointIdx >= returnRoute.length;
        if (!onFinalApproach) {
          const targetX = returnRoute[seq.walkWaypointIdx][0];
          const targetZ = returnRoute[seq.walkWaypointIdx][1];
          const dx = targetX - seq.flashPos.x;
          const dz = targetZ - seq.flashPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.35) {
            seq.walkWaypointIdx += 1;
          } else {
            const distFromCar = Math.hypot(approach.x - seq.flashPos.x, approach.z - seq.flashPos.z);
            const walkSpeed = distFromCar > 18 ? 5.6 : 4.5;
            const stepDist = Math.min(dist, walkSpeed * dt);
            seq.flashPos.x += (dx / dist) * stepDist;
            seq.flashPos.z += (dz / dist) * stepDist;
            seq.flashPos.y = this.getGroundHeightAt(seq.flashPos.x, seq.flashPos.z);
            seq.flashYaw = Math.atan2(dx, dz);
            flashMode = 'walk';
          }
        } else {
          const distFromCar = Math.hypot(approach.x - seq.flashPos.x, approach.z - seq.flashPos.z);
          const walkSpeed = distFromCar > 14 ? 5.2 : 4.4;
          const nav = this.moveFlashAlongPath(
            seq.flashPos,
            approach.x,
            approach.z,
            walkSpeed,
            dt,
            false
          );
          if (nav.distToTarget <= 0.42) {
            seq.boardingStage = 1;
            seq.phaseElapsed = 0;
            soundEngine.playDoorToggle();
          } else if (nav.yaw !== null) {
            seq.flashYaw = nav.yaw;
            flashMode = 'walk';
          }
        }
      } else {
        const enterRes = this.stepFlashDoorEnter(
          seq.flashPos,
          seq.flashYaw,
          car,
          approach.x,
          approach.z,
          approach.side,
          seq.phaseElapsed
        );
        seq.flashYaw = enterRes.yaw;
        flashMode = enterRes.mode;
        flashAnimProg = enterRes.animProgress;

        if (enterRes.done) {
          seq.flashInCar = true;
          soundEngine.playCheckpoint();
          if (this.activeVehicle === car && !this.vehicleTransition) {
            seq.phase = 'return_drive_hq';
            seq.phaseElapsed = 0;
            seq.dialogueStage = 0;
            seq.stopHoldTimer = 0;
            this.missionStepIndex = 8;
            this.updateCheckpointVisual();
            voiceEngine.speak(
              'Flash',
              'Thank you for bringing everyone together today. Now take me back to Admin Headquarters.',
              'admin',
              '#38bdf8'
            );
            this.showToast('Drive Flash back to Admin Headquarters along the GPS route!');
          } else {
            this.showToast('Flash is in the passenger seat! Enter the driver seat to head back to Admin HQ.');
          }
          return;
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(car.rig.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 7: PLAYER MANUALLY DRIVES FLASH BACK TO ADMIN HEADQUARTERS
    // ------------------------------------------------------------------
    if (seq.phase === 'return_drive_hq') {
      const car = seq.car;
      if (!car) return;

      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);
      this._flashLookVec.copy(this.mascot.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        voiceEngine.isSpeaking()
      );

      const distHq = Math.hypot(car.x - 0, car.z - 14.5);
      if (seq.dialogueStage === 0 && seq.phaseElapsed >= 3.2) {
        seq.dialogueStage = 1;
        voiceEngine.speak(
          'Flash',
          'That applause said it all—Optimum networks are ready for global scale. Let us head back to Command.',
          'admin',
          '#38bdf8'
        );
      } else if (seq.dialogueStage === 1 && distHq < 65) {
        seq.dialogueStage = 2;
        voiceEngine.speak(
          'Optimum',
          'Admin Headquarters is right ahead, Flash. Pulling up to the entrance now.',
          'optimum_hero',
          '#22d3ee'
        );
      }

      if (distHq <= 12.5 && this.activeVehicle === car) {
        if (Math.abs(car.speed) > 1.8) {
          if (seq.warnCooldown <= 0) {
            seq.warnCooldown = 2.2;
            this.showToast('Arrived at Admin Headquarters! Bring the car to a full stop.');
          }
        } else {
          seq.stopHoldTimer += dt;
          if (seq.stopHoldTimer >= 0.2) {
            car.speed = 0;
            car.rig.setBoostActive(false, 0);
            seq.phase = 'return_hq_desk';
            seq.phaseElapsed = 0;
            seq.boardingStage = 0;
            seq.walkWaypointIdx = 0;
            seq.flashInCar = false;
            this.missionStepIndex = 9;
            this.updateCheckpointVisual();
            soundEngine.playCheckpoint();
            soundEngine.playDoorToggle();
            voiceEngine.speak(
              'Flash',
              'Back at Admin Headquarters. Walking inside to my office desk now.',
              'admin',
              '#38bdf8'
            );
            this.showToast('Flash is exiting the car and walking inside Admin Headquarters!');
          }
        }
      } else {
        seq.stopHoldTimer = 0;
      }
      return;
    }

    // ------------------------------------------------------------------
    // PHASE 8: FLASH EXITS CAR, WALKS INSIDE HQ & SITS AT ADMIN DESK -> COMPLETE
    // ------------------------------------------------------------------
    if (seq.phase === 'return_hq_desk') {
      const car = seq.car;
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;

      if (seq.boardingStage === 0 && car) {
        car.speed = 0;
        const exitRes = this.stepFlashDoorExit(seq.flashPos, car, seq.phaseElapsed, Math.PI);
        seq.flashYaw = exitRes.yaw;
        flashMode = exitRes.mode;
        flashAnimProg = exitRes.animProgress;
        if (exitRes.done) {
          seq.boardingStage = 1;
          seq.walkWaypointIdx = 0;
          seq.phaseElapsed = 0;
        }
      } else if (seq.boardingStage === 1) {
        const hqReturnRoute: Array<[number, number]> = [
          [0.45, 11.2],
          [0.45, 7.2],
          [2.85, -1.2],
          [2.85, -4.78],
          [0, -4.78],
        ];
        const wp = hqReturnRoute[Math.min(seq.walkWaypointIdx, hqReturnRoute.length - 1)];
        if (seq.walkWaypointIdx <= 1) {
          const nav = this.moveFlashAlongPath(seq.flashPos, wp[0], wp[1], 4.1, dt, true);
          if (nav.distToTarget <= 0.24) {
            seq.walkWaypointIdx += 1;
          } else if (nav.yaw !== null) {
            seq.flashYaw = nav.yaw;
            flashMode = 'walk';
          }
        } else {
          const dx = wp[0] - seq.flashPos.x;
          const dz = wp[1] - seq.flashPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.18) {
            const stepDist = Math.min(dist, 4.1 * dt);
            seq.flashPos.x += (dx / dist) * stepDist;
            seq.flashPos.z += (dz / dist) * stepDist;
            seq.flashPos.y = seq.flashPos.z < 8.75 ? 0.41 : this.getGroundHeightAt(seq.flashPos.x, seq.flashPos.z);
            seq.flashYaw = Math.atan2(dx, dz);
            flashMode = 'walk';
            if (seq.flashPos.z < 2.5 && this.missionStepIndex < 10) {
              this.missionStepIndex = 10;
              this.updateCheckpointVisual();
            }
          } else {
            seq.walkWaypointIdx += 1;
            if (seq.walkWaypointIdx >= hqReturnRoute.length) {
              seq.boardingStage = 2;
              seq.phaseElapsed = 0;
              seq.flashPos.set(0, 0.41, -4.78);
              seq.flashYaw = 0;
              this.missionStepIndex = 10;
              this.updateCheckpointVisual();
              voiceEngine.speak(
                'Flash',
                'Optimum Campaign mission accomplished. I am back at command—great work today, Agent.',
                'admin',
                '#38bdf8'
              );
            }
          }
        }
      } else {
        seq.flashPos.set(0, 0.41, -4.78);
        seq.flashYaw = 0;
        flashMode = 'sit_desk';
        if (seq.phaseElapsed >= 1.8) {
          this.finishCampaignMission();
          return;
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }
  }

  private updateLevel2CampaignSpeechScene(dt: number, elapsed: number) {
    const seq = this.campaignSeq;
    if (!seq) return;

    seq.phaseElapsed += dt;
    soundEngine.updateEngine(false, 0);
    soundEngine.updateAmbientCity(true, false, 0);

    // Dismount player mascot cleanly to VIP spectator spot clear of stage & stairs
    if (this.activeVehicle) {
      this.activeVehicle.speed = 0;
      this.activeVehicle.rig.setBoostActive(false, 0);
      this.activeVehicle = null;
      this.rebuildCameraVehicleOccluders();
    }
    const vipX = -44.6;
    const vipZ = 132.2;
    this.playerPos.set(vipX, this.getGroundHeightAt(vipX, vipZ), vipZ);
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.playerYaw = Math.atan2(-42 - vipX, 139.95 - vipZ);
    this.mascot.root.visible = true;
    this.mascot.root.position.copy(this.playerPos);
    this.mascot.root.rotation.set(0, this.playerYaw, 0);
    updateMascotAnimation(
      this.mascot,
      seq.phase === 'finale_cheer' ? 'dance' : 'idle',
      elapsed,
      dt,
      0,
      false,
      0,
      0,
      0,
      'edm',
      Math.abs(Math.sin(elapsed * 4))
    );

    // Initialize free 360° keynote orbit framing once when speech begins
    if (!seq.speechCamInitialized) {
      seq.speechCamInitialized = true;
      this.camYaw = Math.PI + 0.14;
      this.camPitch = 0.16;
      this.campaignCamDist = 11.8;
    }

    // Clamp vertical look pitch smoothly while preserving unrestricted 360° yaw rotation
    this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.35, 1.22);

    // Position & animate Flash solo on stage at the executive podium facing North (-Z crowd)
    seq.flashPos.set(-42, 1.35, 139.95);
    seq.flashYaw = Math.PI;
    this.flashMissionRig.root.visible = true;
    this.flashMissionRig.root.position.copy(seq.flashPos);
    this.flashMissionRig.root.rotation.y = seq.flashYaw;
    this._flashLookVec.set(
      -42 + Math.sin(elapsed * 0.55) * 4.5,
      1.2,
      124
    );
    updateFlashCharacterAnimation(
      this.flashMissionRig,
      'stand',
      dt,
      elapsed,
      this._flashLookVec,
      seq.flashPos,
      seq.phase === 'stage_speech'
    );

    if (seq.phase === 'stage_speech') {
      const line = CAMPAIGN_SPEECH_LINES[seq.speechIdx] ?? '';
      this.city.campaign.setScreenSlide(seq.speechIdx);

      if (!seq.speechLineSpoken) {
        seq.speechLineSpoken = true;
        voiceEngine.speak('Flash', line, 'admin', '#38bdf8');
      }

      seq.speechTimer += dt;
      const minDur = Math.max(2.6, Math.min(7.0, 1.15 + line.length * 0.052));
      const maxWait = minDur + 3.2;
      if ((seq.speechTimer >= minDur && !voiceEngine.isSpeaking()) || seq.speechTimer >= maxWait) {
        this.advanceCampaignSpeech();
      }
    } else {
      // FINALE_CHEER: Post-speech synchronized applause & loud cheering
      this.city.campaign.setScreenSlide(CAMPAIGN_SPEECH_LINES.length - 1);
      if (!seq.cheerStarted) {
        seq.cheerStarted = true;
        soundEngine.playAudienceApplause(3.8);
      }

      if (seq.phaseElapsed >= 4.0) {
        // Transition to playable return journey to Admin Headquarters
        seq.phase = 'return_walk_car';
        seq.phaseElapsed = 0;
        seq.boardingStage = 0;
        seq.walkWaypointIdx = 0;
        seq.flashInCar = false;
        this.missionStepIndex = 7;
        this.camYaw = this.playerYaw + Math.PI;
        this.camPitch = 0.34;
        this.camZoomOnFoot = 6.8;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        voiceEngine.speak(
          'Flash',
          'That was incredible. Walk back to the car with me so we can return to Admin Headquarters.',
          'admin',
          '#38bdf8'
        );
        this.showToast('Take Flash back to Admin Headquarters — walk to your car with Flash!');
        return;
      }
    }

    // Smooth Free 360° Orbit + Look Up/Down + Zoom In/Out Camera (anti-clipping protected)
    const zoomBlend = THREE.MathUtils.clamp((this.campaignCamDist - 12.0) / 16.0, 0, 1);
    const upwardTiltLift = this.camPitch < 0 ? Math.abs(this.camPitch) * 3.8 : 0;
    this._cinLookVec.set(
      -42,
      THREE.MathUtils.lerp(2.55, 2.2, zoomBlend) + upwardTiltLift,
      THREE.MathUtils.lerp(139.2, 132.5, zoomBlend)
    );

    const cosPitch = Math.cos(this.camPitch);
    const sinPitch = Math.sin(this.camPitch);
    const rawCamX = this._cinLookVec.x + Math.sin(this.camYaw) * cosPitch * this.campaignCamDist;
    const rawCamZ = this._cinLookVec.z + Math.cos(this.camYaw) * cosPitch * this.campaignCamDist;
    const rawCamY = this._cinLookVec.y + sinPitch * this.campaignCamDist;
    const floorCamY = this.getGroundHeightAt(rawCamX, rawCamZ) + 0.55;
    _desiredCam.set(rawCamX, Math.max(floorCamY, rawCamY), rawCamZ);

    this.resolveCameraOcclusion(this._cinLookVec, _desiredCam, _safeCam);
    _safeCam.y = Math.max(this.getGroundHeightAt(_safeCam.x, _safeCam.z) + 0.5, _safeCam.y);

    this.camCurrentLook.lerp(this._cinLookVec, 1 - Math.exp(-14 * dt));
    this.camCurrentPos.lerp(_safeCam, 1 - Math.exp(-15 * dt));
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  public advanceCampaignSpeech() {
    const seq = this.campaignSeq;
    if (!seq || seq.phase !== 'stage_speech') return;

    voiceEngine.stopSpeaking();
    if (seq.speechIdx + 1 < CAMPAIGN_SPEECH_LINES.length) {
      seq.speechIdx += 1;
      seq.speechTimer = 0;
      seq.speechLineSpoken = false;
      this.city.campaign.setScreenSlide(seq.speechIdx);
      soundEngine.playVoiceChime();
    } else {
      seq.phase = 'finale_cheer';
      seq.phaseElapsed = 0;
      seq.cheerStarted = false;
    }
  }

  public skipCampaignSpeech() {
    const seq = this.campaignSeq;
    if (!seq || seq.phase !== 'stage_speech') return;
    voiceEngine.stopSpeaking();
    seq.speechIdx = CAMPAIGN_SPEECH_LINES.length - 1;
    seq.phase = 'finale_cheer';
    seq.phaseElapsed = 0;
    seq.cheerStarted = false;
  }

  private finishCampaignMission() {
    const done = this.activeMission;
    this.clearFlashMissionSequence();

    this.city.adminHq.adminRig.root.visible = true;
    this.activeMission = null;
    this.pendingMission = null;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.beaconCooldown = 3.0;
    this.checkpointGroup.visible = false;

    if (done) {
      const nextCompleted = this.progress.completedMissions.includes(done.id)
        ? this.progress.completedMissions
        : [...this.progress.completedMissions, done.id];
      this.progress = {
        ...this.progress,
        completedMissions: nextCompleted,
        unlockedMissions: computeUnlockedMissions(
          nextCompleted,
          this.progress.unlockedMissions
        ),
      };
    }
    this.refreshBeaconVisibility();
    this.syncCampaignCrowdVisibility();

    soundEngine.playMissionComplete();
    if (done) {
      voiceEngine.announceMissionComplete(done.title);
      this.callbacks.onMissionCompleted(done);
    }
  }

  private startLevel3TheatreMission(mission: MissionDefinition) {
    this.pendingMission = null;
    this.activeMission = mission;
    this.missionTimerSec = null;
    this.refreshBeaconVisibility();

    const flashConv = this.getFlashConvertibleVehicle();
    if (flashConv) {
      flashConv.rig.setRoofOpen?.(true, true);
    }

    const currentCar = this.isConvertibleCar(this.activeVehicle) ? this.activeVehicle : null;
    if (currentCar) {
      currentCar.rig.setRoofOpen?.(true, true);
    }

    this.city.adminHq.adminRig.root.visible = true;
    this.flashMissionRig.root.visible = false;
    this.city.theatre.setPresentationState(false, false, false);
    if (this.theatreVideoEl) {
      this.theatreVideoEl.pause();
      this.theatreVideoEl.currentTime = 0;
    }

    const startPhase = currentCar ? 'pickup_hq' : 'enter_car';
    this.missionStepIndex = currentCar ? 1 : 0;

    this.theatreSeq = {
      phase: startPhase,
      phaseElapsed: 0,
      boardingStage: 0,
      walkWaypointIdx: 0,
      dialogueStage: 0,
      car: currentCar,
      flashPos: new THREE.Vector3(0, 0.41, -4.78),
      flashYaw: 0,
      flashWalkIdx: 0,
      flashSeated: false,
      playerSeated: false,
      videoStarted: false,
      videoPaused: false,
      videoEnded: false,
      stopHoldTimer: 0,
      warnCooldown: 0,
      theatreCamInit: false,
      theatreCamYaw: 0,
      theatreCamPitch: 0.14,
      theatreCamDist: 6.6,
    };

    this.updateCheckpointVisual();
    soundEngine.playCheckpoint();
    voiceEngine.playMissionBriefing('m3_theatre');
    this.showToast(
      currentCar
        ? 'Level 3: Visit OPTIMUM THEATRE with FLASH — Pull up outside Admin HQ!'
        : 'Level 3: Visit OPTIMUM THEATRE with FLASH — Enter the Convertible outside Admin HQ!'
    );
  }

  private seatPlayerForTheatreMovie() {
    const seq = this.theatreSeq;
    if (!seq || seq.phase !== 'walk_to_seats') return;
    const seats = this.city.theatre.seats;

    if (this.activeVehicle) {
      this.activeVehicle.speed = 0;
      this.activeVehicle = null;
      this.rebuildCameraVehicleOccluders();
    }

    seq.phase = 'watching_movie';
    seq.phaseElapsed = 0;
    seq.playerSeated = true;
    seq.flashSeated = true;
    seq.videoStarted = false;
    seq.videoPaused = false;
    seq.videoEnded = false;
    seq.theatreCamInit = true;
    seq.theatreCamYaw = 0;
    seq.theatreCamPitch = 0.14;
    seq.theatreCamDist = 6.6;

    this.playerPos.set(seats.player.seatX, seats.player.seatY - 0.14, seats.player.seatZ);
    this.playerYaw = seats.player.yaw;
    this.playerVelY = 0;
    this.playerGrounded = true;

    seq.flashPos.set(seats.flash.seatX, seats.flash.tierFloorY, seats.flash.seatZ);
    seq.flashYaw = seats.flash.yaw;
    this.flashMissionRig.root.visible = true;
    this.flashMissionRig.root.position.copy(seq.flashPos);
    this.flashMissionRig.root.rotation.y = seq.flashYaw;

    this.missionStepIndex = 6;
    this.city.theatre.setPresentationState(false, false, false);
    this.updateCheckpointVisual();
    soundEngine.playCheckpoint();
    voiceEngine.speak(
      'Flash',
      'Great seats, Agent! Tap Watch Movie whenever you are ready to start the presentation.',
      'admin',
      '#38bdf8'
    );
    this.showToast('Seated beside Flash! Tap "Watch Movie" to begin the Optimum presentation.');
  }

  private updateLevel3Theatre(dt: number, elapsed: number) {
    const seq = this.theatreSeq;
    if (!seq) return;

    seq.phaseElapsed += dt;
    if (seq.warnCooldown > 0) {
      seq.warnCooldown = Math.max(0, seq.warnCooldown - dt);
    }

    if (this.isConvertibleCar(this.activeVehicle)) {
      seq.car = this.activeVehicle;
    }

    // PHASE 0: PLAYER ENTERS CONVERTIBLE OUTSIDE ADMIN HQ
    if (seq.phase === 'enter_car') {
      if (this.isConvertibleCar(this.activeVehicle) && !this.vehicleTransition) {
        seq.car = this.activeVehicle;
        seq.car.rig.setRoofOpen?.(true, false);
        seq.phase = 'pickup_hq';
        seq.phaseElapsed = 0;
        this.missionStepIndex = 1;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        this.showToast('Drive to the Admin HQ entrance pickup bay (0, 14.5) and stop for Flash!');
      } else if (
        this.activeVehicle &&
        !this.isConvertibleCar(this.activeVehicle) &&
        seq.warnCooldown <= 0
      ) {
        seq.warnCooldown = 3.5;
        this.showToast('Level 3 requires the Optimum Apex Spyder Convertible!');
      }
      return;
    }

    // PHASE 1: STOP OUTSIDE ADMIN HQ FOR FLASH
    if (seq.phase === 'pickup_hq') {
      const car =
        seq.car ??
        (this.isConvertibleCar(this.activeVehicle)
          ? this.activeVehicle
          : this.getFlashConvertibleVehicle());
      if (!car) return;

      const distHq = Math.hypot(car.x - 0, car.z - 14.5);
      if (distHq <= 12.5) {
        if (this.activeVehicle === car && Math.abs(car.speed) > 1.8) {
          if (seq.warnCooldown <= 0) {
            seq.warnCooldown = 2.2;
            this.showToast('Bring your car to a stop outside Admin HQ so Flash can board!');
          }
        } else if (this.activeVehicle === car) {
          this.triggerFlashPassengerEntry();
        }
      }
      return;
    }

    // PHASE 2: FLASH WALKS OUT OF ADMIN HQ & BOARDS PASSENGER SEAT
    if (seq.phase === 'flash_boards') {
      const car = seq.car;
      if (!car) return;
      car.speed = THREE.MathUtils.damp(car.speed, 0, 12, dt);

      const approach = this.getUnobstructedPassengerDoorApproach(car);
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;

      if (seq.boardingStage === 0) {
        const waypoints: Array<[number, number]> = [
          [2.85, -4.78],
          [2.85, -1.2],
          [0.45, 7.2],
          [0.45, 11.2],
        ];
        const onFinalApproach = seq.walkWaypointIdx >= waypoints.length;
        const targetX = onFinalApproach ? approach.x : waypoints[seq.walkWaypointIdx][0];
        const targetZ = onFinalApproach ? approach.z : waypoints[seq.walkWaypointIdx][1];

        if (!onFinalApproach && seq.walkWaypointIdx < 3) {
          const dx = targetX - seq.flashPos.x;
          const dz = targetZ - seq.flashPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.35) {
            seq.walkWaypointIdx += 1;
          } else {
            const stepDist = Math.min(dist, 4.1 * dt);
            seq.flashPos.x += (dx / dist) * stepDist;
            seq.flashPos.z += (dz / dist) * stepDist;
            seq.flashPos.y = seq.flashPos.z < 8.75 ? 0.41 : this.getGroundHeightAt(seq.flashPos.x, seq.flashPos.z);
            seq.flashYaw = Math.atan2(dx, dz);
            flashMode = 'walk';
          }
        } else {
          const nav = this.moveFlashAlongPath(seq.flashPos, targetX, targetZ, 4.1, dt, true);
          if (onFinalApproach && nav.distToTarget <= 0.4) {
            seq.boardingStage = 1;
            seq.phaseElapsed = 0;
            soundEngine.playDoorToggle();
          } else if (!onFinalApproach && nav.distToTarget <= 0.38) {
            seq.walkWaypointIdx += 1;
          } else if (nav.yaw !== null) {
            seq.flashYaw = nav.yaw;
            flashMode = 'walk';
          }
        }
      } else {
        const enterRes = this.stepFlashDoorEnter(
          seq.flashPos,
          seq.flashYaw,
          car,
          approach.x,
          approach.z,
          approach.side,
          seq.phaseElapsed
        );
        seq.flashYaw = enterRes.yaw;
        flashMode = enterRes.mode;
        flashAnimProg = enterRes.animProgress;

        if (enterRes.done) {
          seq.phase = 'drive_theatre';
          seq.phaseElapsed = 0;
          seq.dialogueStage = 0;
          this.missionStepIndex = 3;
          this.updateCheckpointVisual();
          soundEngine.playCheckpoint();
          voiceEngine.speak(
            'Flash',
            this.activeVehicle === car
              ? 'Drive us to OPTIMUM THEATRE, Agent. Follow the GPS route.'
              : 'I am seated inside. Get into the driver seat and drive us to OPTIMUM THEATRE!',
            'admin',
            '#38bdf8'
          );
          this.showToast(
            this.activeVehicle === car
              ? 'Visit OPTIMUM THEATRE with FLASH — Follow the cyan GPS route!'
              : "Flash is seated inside — Get into the driver's seat to drive!"
          );
          return;
        }
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(car.rig.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );
      return;
    }

    // PHASE 3: PLAYER MANUALLY DRIVES FLASH TO OPTIMUM THEATRE
    if (seq.phase === 'drive_theatre') {
      const car = seq.car;
      if (!car) return;

      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);

      const distToTheatre = Math.hypot(
        car.x - THEATRE_LOCATION.dropoffX,
        car.z - THEATRE_LOCATION.dropoffZ
      );

      this._flashLookVec.copy(this.mascot.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        voiceEngine.isSpeaking()
      );

      if (seq.dialogueStage === 0 && seq.phaseElapsed >= 3.2) {
        seq.dialogueStage = 1;
        voiceEngine.speak(
          'Flash',
          'OPTIMUM THEATRE is premiering our special feature presentation today. Take the avenue east.',
          'admin',
          '#38bdf8'
        );
      } else if (seq.dialogueStage === 1 && (seq.phaseElapsed >= 9.5 || distToTheatre < 65)) {
        seq.dialogueStage = 2;
        voiceEngine.speak(
          'Optimum',
          'Approaching OPTIMUM THEATRE right ahead—that illuminated marquee looks incredible!',
          'optimum_hero',
          '#22d3ee'
        );
      }

      if (distToTheatre <= 13.0 && this.activeVehicle === car) {
        seq.phase = 'park_exit';
        seq.phaseElapsed = 0;
        seq.stopHoldTimer = 0;
        this.missionStepIndex = 4;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        this.showToast('Arrived at OPTIMUM THEATRE! Park and press Exit (E / F) to go inside with Flash.');
      }
      return;
    }

    // PHASE 4: PARK OUTSIDE OPTIMUM THEATRE & EXIT VEHICLE
    if (seq.phase === 'park_exit') {
      const car = seq.car;
      if (!car) return;

      const pSeat = this.getPassengerSeatWorldPosition(car);
      this.syncFlashSeatedInCar(car, pSeat);
      this._flashLookVec.copy(this.mascot.root.position);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_car',
        dt,
        elapsed,
        this._flashLookVec,
        pSeat,
        voiceEngine.isSpeaking()
      );

      const distToTheatre = Math.hypot(
        car.x - THEATRE_LOCATION.dropoffX,
        car.z - THEATRE_LOCATION.dropoffZ
      );

      if (distToTheatre > 17.5 && this.activeVehicle === car) {
        seq.phase = 'drive_theatre';
        seq.phaseElapsed = 0;
        this.missionStepIndex = 3;
        this.updateCheckpointVisual();
        return;
      }

      if (!this.activeVehicle && !this.vehicleTransition) {
        car.speed = 0;
        car.rig.setBoostActive(false, 0);
        seq.phase = 'walk_to_seats';
        seq.phaseElapsed = 0;
        seq.boardingStage = 0;
        seq.flashWalkIdx = 0;
        seq.flashSeated = false;
        this.missionStepIndex = 5;
        this.updateCheckpointVisual();
        soundEngine.playCheckpoint();
        soundEngine.playDoorToggle();
        voiceEngine.speak(
          'Flash',
          'Right behind you, Agent! Let us walk inside OPTIMUM THEATRE and take our seats together.',
          'admin',
          '#38bdf8'
        );
        this.showToast('Walk inside OPTIMUM THEATRE through the Lobby and take your VIP seat beside Flash!');
      }
      return;
    }

    // PHASE 5: FLASH EXITS CAR, WALKS INTO AUDITORIUM & SITS IN VIP SEAT WAITING FOR PLAYER
    if (seq.phase === 'walk_to_seats') {
      const car = seq.car;
      const seats = this.city.theatre.seats;
      let flashMode: FlashPoseMode = 'walk';
      let flashAnimProg = 0;

      if (seq.boardingStage === 0 && car) {
        car.speed = 0;
        const exitRes = this.stepFlashDoorExit(seq.flashPos, car, seq.phaseElapsed, Math.PI);
        seq.flashYaw = exitRes.yaw;
        flashMode = exitRes.mode;
        flashAnimProg = exitRes.animProgress;
        if (exitRes.done) {
          seq.boardingStage = 1;
          seq.flashWalkIdx = 0;
          seq.phaseElapsed = 0;
        }
      } else if (!seq.flashSeated) {
        const theatreRoute: Array<[number, number]> = [
          [126.2, -18.8],
          [126.4, -27.0],
          [126.6, -34.5],
          [126.85, -44.8],
          [seats.flash.seatX, seats.flash.seatZ],
        ];
        const wp = theatreRoute[Math.min(seq.flashWalkIdx, theatreRoute.length - 1)];
        const speed = seq.flashWalkIdx <= 1 ? 4.8 : 4.2;

        if (seq.flashWalkIdx === 0) {
          const nav = this.moveFlashAlongPath(seq.flashPos, wp[0], wp[1], speed, dt, false);
          if (nav.distToTarget <= 0.35) {
            seq.flashWalkIdx += 1;
          } else if (nav.yaw !== null) {
            seq.flashYaw = nav.yaw;
            flashMode = 'walk';
          }
        } else {
          const dx = wp[0] - seq.flashPos.x;
          const dz = wp[1] - seq.flashPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.22) {
            const stepDist = Math.min(dist, speed * dt);
            seq.flashPos.x += (dx / dist) * stepDist;
            seq.flashPos.z += (dz / dist) * stepDist;
            seq.flashPos.y = this.city.theatre.getFloorHeight(seq.flashPos.x, seq.flashPos.z);
            seq.flashYaw = Math.atan2(dx, dz);
            flashMode = 'walk';
          } else {
            seq.flashWalkIdx += 1;
            if (seq.flashWalkIdx >= theatreRoute.length) {
              seq.flashSeated = true;
              seq.flashPos.set(seats.flash.seatX, seats.flash.tierFloorY, seats.flash.seatZ);
              seq.flashYaw = seats.flash.yaw;
            }
          }
        }
      } else {
        seq.flashPos.set(seats.flash.seatX, seats.flash.tierFloorY, seats.flash.seatZ);
        seq.flashYaw = seats.flash.yaw;
        flashMode = 'sit_desk';
      }

      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.order = 'YXZ';
      this.flashMissionRig.root.rotation.set(0, seq.flashYaw, 0);
      this._flashLookVec.copy(seq.flashSeated ? this.playerPos : this.city.theatre.screenCenter as THREE.Vector3);
      if (seq.flashSeated) {
        this._flashLookVec.set(seats.flash.seatX, 3.2, -67.4);
      }
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        flashMode,
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking(),
        false,
        flashAnimProg
      );

      // Auto-seat player comfortably when walking right into the VIP seat zone beside Flash
      const distPlayerToSeat = Math.hypot(
        this.playerPos.x - seats.player.seatX,
        this.playerPos.z - seats.player.seatZ
      );
      if (
        !this.activeVehicle &&
        !this.vehicleTransition &&
        this.isInsideTheatreBuilding() &&
        distPlayerToSeat <= 2.35 &&
        (seq.flashSeated || seq.flashWalkIdx >= 3)
      ) {
        this.seatPlayerForTheatreMovie();
      }
      return;
    }

    // PHASE 6: WATCHING PRESENTATION SIDE-BY-SIDE ON GIANT SCREEN
    if (seq.phase === 'watching_movie') {
      const seats = this.city.theatre.seats;
      seq.flashPos.set(seats.flash.seatX, seats.flash.tierFloorY, seats.flash.seatZ);
      seq.flashYaw = seats.flash.yaw;
      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.y = seq.flashYaw;
      this._flashLookVec.set(126, 4.8, -67.4);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_desk',
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        false
      );

      // Guard if HTML5 <video> already reached natural end
      if (
        seq.videoStarted &&
        !seq.videoEnded &&
        this.theatreVideoEl &&
        this.theatreVideoEl.ended
      ) {
        this.notifyTheatreVideoEnded();
      }
      return;
    }

    // PHASE 7: FLASH POST-VIDEO REACTION -> COMPLETE LEVEL 3
    if (seq.phase === 'post_reaction') {
      const seats = this.city.theatre.seats;
      seq.flashPos.set(seats.flash.seatX, seats.flash.tierFloorY, seats.flash.seatZ);
      seq.flashYaw = seats.flash.yaw - 0.35;
      this.flashMissionRig.root.visible = true;
      this.flashMissionRig.root.position.copy(seq.flashPos);
      this.flashMissionRig.root.rotation.y = seq.flashYaw;
      this._flashLookVec.copy(this.playerPos);
      updateFlashCharacterAnimation(
        this.flashMissionRig,
        'sit_desk',
        dt,
        elapsed,
        this._flashLookVec,
        seq.flashPos,
        voiceEngine.isSpeaking()
      );

      if (seq.phaseElapsed >= 5.2 && (!voiceEngine.isSpeaking() || seq.phaseElapsed >= 9.0)) {
        this.finishTheatreMission();
      }
    }
  }

  private finishTheatreMission() {
    const done = this.activeMission;
    const seats = this.city.theatre.seats;
    this.clearFlashMissionSequence();

    // Stand player gently into the auditorium aisle right beside VIP seats so theatre exploration remains natural
    this.playerPos.set(
      seats.player.standX,
      this.city.theatre.getFloorHeight(seats.player.standX, seats.player.standZ),
      seats.player.standZ
    );
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.camYaw = Math.PI;
    this.camPitch = 0.24;

    this.city.adminHq.adminRig.root.visible = true;
    this.activeMission = null;
    this.pendingMission = null;
    this.missionStepIndex = 0;
    this.missionTimerSec = null;
    this.beaconCooldown = 3.0;
    this.checkpointGroup.visible = false;

    if (done) {
      const nextCompleted = this.progress.completedMissions.includes(done.id)
        ? this.progress.completedMissions
        : [...this.progress.completedMissions, done.id];
      this.progress = {
        ...this.progress,
        completedMissions: nextCompleted,
        unlockedMissions: computeUnlockedMissions(
          nextCompleted,
          this.progress.unlockedMissions
        ),
      };
    }
    this.refreshBeaconVisibility();

    soundEngine.playMissionComplete();
    if (done) {
      voiceEngine.announceMissionComplete('OPTIMUM THEATRE — Mission Complete');
      this.callbacks.onMissionCompleted(done);
    }
  }

  private syncRemotePublicPlayers(
    dt: number,
    beatCount: number,
    beatPulse: number,
    _musicPlaying: boolean,
    outPositions: Array<{ x: number; z: number }>
  ) {
    const remotes = clubSyncClient.getRemotePlayers();
    if (remotes.length === 0 && this.remoteClubRigs.size === 0) return;
    const activeIds = new Set<string>();

    for (let i = 0; i < remotes.length; i++) {
      const rp = remotes[i];
      if (!rp.inClub && Math.hypot(rp.x - NIGHTCLUB_LOCATION.centerX, rp.z - NIGHTCLUB_LOCATION.centerZ) > 38) {
        continue;
      }
      activeIds.add(rp.id);
      outPositions.push({ x: rp.x, z: rp.z });
      let entry = this.remoteClubRigs.get(rp.id);
      const outfit = OUTFITS.find((o) => o.id === rp.outfitId) ?? OUTFITS[1];
      if (!entry) {
        const rig = buildOptimumMascot(this.textures, outfit);
        rig.root.position.set(rp.x, rp.y, rp.z);
        rig.root.rotation.y = rp.yaw;
        this.scene.add(rig.root);
        entry = {
          rig,
          x: rp.x,
          y: rp.y,
          z: rp.z,
          yaw: rp.yaw,
          outfitId: outfit.id,
          phase: (rp.id.charCodeAt(4) || 1) * 0.25,
        };
        this.remoteClubRigs.set(rp.id, entry);
      } else if (entry.outfitId !== outfit.id) {
        entry.rig.applyOutfit(outfit);
        entry.outfitId = outfit.id;
      }

      const prevX = entry.x;
      const prevZ = entry.z;
      entry.x = THREE.MathUtils.damp(entry.x, rp.x, 12, dt);
      entry.y = THREE.MathUtils.damp(entry.y, rp.y, 12, dt);
      entry.z = THREE.MathUtils.damp(entry.z, rp.z, 12, dt);
      const yawDiff = Math.atan2(Math.sin(rp.yaw - entry.yaw), Math.cos(rp.yaw - entry.yaw));
      entry.yaw += yawDiff * (1 - Math.exp(-12 * dt));

      entry.rig.root.position.set(entry.x, entry.y, entry.z);
      entry.rig.root.rotation.y = entry.yaw;

      const remoteSpeed = dt > 0.001 ? Math.hypot(entry.x - prevX, entry.z - prevZ) / dt : 0;
      const danceStyle = rp.danceStyle && rp.danceStyle !== 'none'
        ? rp.danceStyle
        : rp.isDancing
        ? 'edm'
        : 'none';
      const isRemoteDancing = danceStyle !== 'none' && remoteSpeed < 1.2;
      const remoteMode = isRemoteDancing
        ? 'dance'
        : remoteSpeed > 7.5
        ? 'run'
        : remoteSpeed > 0.55
        ? 'walk'
        : 'idle';
      const animClock =
        remoteMode === 'dance'
          ? beatCount
          : beatCount * (60 / OPTIMUM_SONG_BPM) + entry.phase;

      updateMascotAnimation(
        entry.rig,
        remoteMode,
        animClock,
        dt,
        0,
        false,
        0,
        0,
        0,
        danceStyle,
        beatPulse
      );
    }

    for (const [id, entry] of this.remoteClubRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.rig.root);
        this.disposeObjectTree(entry.rig.root, false);
        this.remoteClubRigs.delete(id);
      }
    }
  }

  public dispose() {
    this.disposed = true;
    this.clubSyncUnsub?.();
    clubSyncClient.disconnect();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheelZoom);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    soundEngine.setTheatreFocus(false);
    soundEngine.updateEngine(false, 0);
    this.disposeObjectTree(this.scene, false);
    this.composer?.dispose();
    this.composerTarget?.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
