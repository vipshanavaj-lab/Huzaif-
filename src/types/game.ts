export type DistrictId =
  | 'optimum_hq'
  | 'rlnc'
  | 'mump2p'
  | 'deram'
  | 'derom'
  | 'memory_layer';

export type MissionId =
  | 'm1_rlnc'
  | 'm2_mump2p'
  | 'm3_theatre'
  | 'm3_deram'
  | 'm4_derom'
  | 'm5_memory_layer'
  | 'm6_final_hq';

export type VehicleKind =
  | 'convertible'
  | 'coupe'
  | 'bike'
  | 'superbike'
  | 'streetfighter'
  | 'suv'
  | 'hyper';

export type OutfitId = 'classic' | 'rlnc_cyber' | 'derom_gold' | 'memory_apex' | 'club_neon';

export type DanceMoveId = 'none' | 'edm' | 'freestyle' | 'robot' | 'hiphop' | 'party';

export type RimStyle = 'stock' | 'carbon' | 'gold' | 'cyan';

export interface VehicleCustomization {
  paintHex?: number;
  rimStyle?: RimStyle;
  engineTier: 0 | 1 | 2;
  handlingTier: 0 | 1 | 2;
  turboTier: 0 | 1 | 2;
}

export type PuzzleKind =
  | 'rlnc_security'
  | 'rlnc_coding'
  | 'deram_allocation'
  | 'derom_lock'
  | 'derom_files'
  | 'memory_matrix';

export interface DialogueLine {
  speaker: string;
  role: string;
  text: string;
  accent: string;
}

export interface CutscenePayload {
  id: string;
  title: string;
  subtitle: string;
  camPos: { x: number; y: number; z: number };
  camLook: { x: number; y: number; z: number };
  orbitSpeed?: number;
  lines: DialogueLine[];
  onFinishAction: 'begin_mission' | 'advance_step' | 'complete_mission' | 'none';
}

export interface MissionStep {
  id: string;
  label: string;
  hint: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  requiresVehicle?: boolean;
  requiresInteract?: boolean;
  triggersPuzzle?: PuzzleKind;
  triggersCutscene?: Omit<CutscenePayload, 'onFinishAction'>;
  isChaseIntercept?: boolean;
  timerResetSec?: number;
}

export interface MissionDefinition {
  id: MissionId;
  number: number;
  title: string;
  subtitle: string;
  district: DistrictId;
  districtName: string;
  accentColor: string;
  npcName: string;
  npcRole: string;
  npcPos: { x: number; z: number; yaw: number };
  startPos: { x: number; z: number };
  description: string;
  mechanicHint: string;
  timeLimitSec?: number;
  introCutscene: Omit<CutscenePayload, 'onFinishAction'>;
  outroCutscene: Omit<CutscenePayload, 'onFinishAction'>;
  rewards: {
    xp: number;
    coins: number;
    badgeName: string;
    memoryKeys: number;
    unlockVehicle?: VehicleKind;
    unlockOutfit?: OutfitId;
  };
  steps: MissionStep[];
}

export interface VehicleSpec {
  id: VehicleKind;
  name: string;
  category: 'Car' | 'Bike';
  primaryColor: number;
  accentColor: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  unlockCostCoins: number;
  unlockMission?: MissionId;
  description: string;
}

export interface OutfitSpec {
  id: OutfitId;
  name: string;
  jacketColor: number;
  trimPrimary: number;
  trimSecondary: number;
  unlockCostCoins: number;
  unlockMission?: MissionId;
  description: string;
}

export type VoiceLanguage = 'en' | 'hi';

export type AcademyChapterId =
  | 'optimum'
  | 'rlnc'
  | 'mump2p'
  | 'deram'
  | 'derom'
  | 'memory_layer';

export interface AcademyProgress {
  completedChapters: AcademyChapterId[];
  practicalCompleted: AcademyChapterId[];
  quizScores: Partial<Record<AcademyChapterId, number>>;
  academyXp: number;
  academyBadges: string[];
  certificateUnlocked: boolean;
  certificateIssuedAt?: string;
}

export interface PlayerProgress {
  xp: number;
  level: number;
  coins: number;
  memoryKeys: number;
  completedMissions: MissionId[];
  unlockedMissions?: MissionId[];
  badges: string[];
  unlockedVehicles: VehicleKind[];
  equippedVehicle: VehicleKind;
  unlockedOutfits: OutfitId[];
  equippedOutfit: OutfitId;
  collectedItemIds: string[];
  finalCinematicSeen: boolean;
  academyProgress?: AcademyProgress;
  vehicleCustomizations?: Partial<Record<VehicleKind, VehicleCustomization>>;
  clubVipClaimed?: boolean;
}

export type CityEventCategory = 'emergency' | 'challenge' | 'help';

export interface ActiveCityEventHud {
  id: string;
  title: string;
  category: CityEventCategory;
  districtName: string;
  objectiveText: string;
  step: number;
  totalSteps: number;
  rewardText: string;
  timerSec: number | null;
  status: 'available' | 'active';
  x: number;
  z: number;
  color: string;
}

export interface MinimapEntity {
  x: number;
  z: number;
  type: 'vehicle' | 'mission' | 'collectible' | 'traffic' | 'rival' | 'npc' | 'event' | 'nightclub';
  color?: string;
}

export interface SubtitlePayload {
  id: number;
  speaker: string;
  text: string;
  accent: string;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type WeatherMode = 'auto' | 'clear' | 'rain' | 'snow';

export interface CameraSettings {
  freeLook: boolean;
  sensitivity: number;
}

export interface CampaignSpeechState {
  lineIndex: number;
  totalLines: number;
  speaker: string;
  text: string;
  progress01: number;
}

export interface TheatreHudState {
  active: boolean;
  phase: string;
  isSeatedTogether: boolean;
  videoStarted: boolean;
  videoPlaying: boolean;
  videoPaused: boolean;
  videoEnded: boolean;
  canStartMovie: boolean;
  currentTimeSec: number;
  durationSec: number;
}

export interface HudState {
  health: number;
  maxHealth: number;
  isDriving: boolean;
  isTransitioningVehicle: boolean;
  vehicleName: string;
  vehicleKind: VehicleKind | null;
  isConvertible?: boolean;
  convertibleRoofOpen?: boolean;
  speedKmh: number;
  nearVehicleName: string | null;
  nearVehicleDoorReady: boolean;
  nearInteractLabel: string | null;
  passengerInteractLabel?: string | null;
  inAcademyBuilding: boolean;
  isSeatedInAcademy: boolean;
  inNightclubBuilding: boolean;
  inClubVipZone: boolean;
  clubMusicPlaying: boolean;
  clubMusicVolume: number;
  clubTrackName: string;
  clubSongSection: string;
  clubLyricLine: string;
  clubPublicPlayers: number;
  clubShowDjPanel: boolean;
  clubLastDjActor: string;
  activeDance: DanceMoveId;
  danceMenuOpen: boolean;
  currentDistrict: string;
  currentDistrictColor: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  activeMissionId: MissionId | null;
  activeMissionTitle: string;
  activeObjectiveText: string;
  activeObjectiveHint: string;
  activeMissionStep: number;
  activeMissionTotalSteps: number;
  activeRewardText: string;
  missionTimerSec: number | null;
  chaseDistanceM: number | null;
  rivalActive: boolean;
  activeEvent: ActiveCityEventHud | null;
  waypoint: { x: number; z: number; label: string; color: string } | null;
  minimapEntities: MinimapEntity[];
  timeOfDayLabel: string;
  isNight: boolean;
  toastMessage: string | null;
  freeLook: boolean;
  camPitchDeg: number;
  camZoomPct: number;
  weatherLabel: string;
  weatherMode: WeatherMode;
  graphicsQuality: GraphicsQuality;
  autoOptimize: boolean;
  cinematicLock: boolean;
  cinematicBanner: string | null;
  campaignSpeechView: boolean;
  campaignSpeech: CampaignSpeechState | null;
  theatreState?: TheatreHudState | null;
}

export interface InputState {
  moveX: number;
  moveY: number;
  jump: boolean;
  sprint: boolean;
  interact: boolean;
  brake: boolean;
  boost: boolean;
  cameraYawDelta: number;
  cameraPitchDelta: number;
  cameraZoomDelta: number;
  cameraRotateDir: number;
  cameraPitchDir: number;
  touchMoving?: boolean;
}

export interface PerfDiagnostics {
  fps: number;
  frameTimeMs: number;
  maxSpikeMs: number;
  physicsMs: number;
  aiTrafficMs: number;
  renderMs: number;
  miscMs: number;
  drawCalls: number;
  triangles: number;
  programs: number;
}
