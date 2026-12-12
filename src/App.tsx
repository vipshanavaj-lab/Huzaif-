import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { voiceEngine } from './audio/voiceEngine';
import { clubSyncClient } from './services/clubSyncClient';
import { OPTIMUM_SONG_TITLE } from './data/optimumSong';
import { AcademyModal } from './components/AcademyModal';
import { AdminOfficeModal } from './components/AdminOfficeModal';
import { CampaignSpeechOverlay } from './components/CampaignSpeechOverlay';
import { CutsceneDialogueOverlay } from './components/CutsceneDialogueOverlay';
import { EndingCinematic } from './components/EndingCinematic';
import { GameHUD } from './components/GameHUD';
import { GarageModal, MissionModal, SettingsModal } from './components/GameModals';
import { LevelSelectionModal } from './components/LevelSelectionModal';
import { LoadingScreen } from './components/LoadingScreen';
import { MissionCompleteModal } from './components/MissionCompleteModal';
import { MissionFailModal } from './components/MissionFailModal';
import { MissionPuzzlesModal } from './components/MissionPuzzlesModal';
import { OptimumGuidePanel } from './components/OptimumGuidePanel';
import { PauseMenuModal } from './components/PauseMenuModal';
import { PerfDiagnosticsPanel } from './components/PerfDiagnosticsPanel';
import { SubtitleBanner } from './components/SubtitleBanner';
import { TheatrePlayerOverlay } from './components/TheatrePlayerOverlay';
import { WorldMapModal } from './components/WorldMapModal';
import { ACADEMY_CHAPTERS } from './data/academyData';
import {
  ACADEMY_LOCATION,
  computeLevelFromXp,
  computeUnlockedMissions,
  DEFAULT_PROGRESS,
  MISSIONS,
  OUTFITS,
  THEATRE_VIDEO_URL,
  VEHICLE_UPGRADE_COSTS,
  VEHICLES,
} from './data/gameData';
import { GameEngine } from './three/GameEngine';
import {
  AcademyChapterId,
  CutscenePayload,
  DanceMoveId,
  GraphicsQuality,
  HudState,
  InputState,
  MissionDefinition,
  MissionId,
  OutfitId,
  PlayerProgress,
  PuzzleKind,
  VehicleCustomization,
  VehicleKind,
  VoiceLanguage,
  WeatherMode,
} from './types/game';
import { detectRecommendedGraphics } from './utils/deviceBenchmark';

const STORAGE_KEY = 'optimum_gta_world_progress_v1';
const SETTINGS_STORAGE_KEY = 'optimum_gta_world_settings_v1';

interface SavedSettings {
  graphicsQuality: GraphicsQuality;
  autoOptimize: boolean;
  weatherMode: WeatherMode;
  freeLook: boolean;
  sensitivity: number;
}

function getDefaultSettings(): SavedSettings {
  return {
    graphicsQuality: detectRecommendedGraphics().recommended,
    autoOptimize: true,
    weatherMode: 'auto',
    freeLook: false,
    sensitivity: 1.0,
  };
}

function loadSavedSettings(): SavedSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedSettings>;
    return {
      graphicsQuality: parsed.graphicsQuality ?? defaults.graphicsQuality,
      autoOptimize:
        typeof parsed.autoOptimize === 'boolean'
          ? parsed.autoOptimize
          : defaults.autoOptimize,
      weatherMode: parsed.weatherMode ?? defaults.weatherMode,
      freeLook: Boolean(parsed.freeLook),
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? Math.max(0.5, Math.min(2.0, parsed.sensitivity))
          : 1.0,
    };
  } catch {
    return defaults;
  }
}

function loadSavedProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const validCompleted = (parsed.completedMissions ?? []).filter((id) =>
      MISSIONS.some((m) => m.id === id)
    );
    const validUnlocked = (parsed.unlockedMissions ?? []).filter((id) =>
      MISSIONS.some((m) => m.id === id)
    );
    const rawUnlockedVehicles = parsed.unlockedVehicles ?? ['convertible', 'coupe', 'bike'];
    const unlockedVehicles = rawUnlockedVehicles.includes('convertible')
      ? rawUnlockedVehicles
      : ['convertible' as VehicleKind, ...rawUnlockedVehicles];
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      completedMissions: validCompleted,
      unlockedMissions: computeUnlockedMissions(validCompleted, validUnlocked),
      badges: parsed.badges ?? [],
      unlockedVehicles,
      unlockedOutfits: parsed.unlockedOutfits ?? ['classic'],
      collectedItemIds: parsed.collectedItemIds ?? [],
      vehicleCustomizations: parsed.vehicleCustomizations ?? {},
      clubVipClaimed: Boolean(parsed.clubVipClaimed),
      academyProgress: {
        ...DEFAULT_PROGRESS.academyProgress!,
        ...(parsed.academyProgress ?? {}),
        completedChapters: parsed.academyProgress?.completedChapters ?? [],
        practicalCompleted: parsed.academyProgress?.practicalCompleted ?? [],
        quizScores: parsed.academyProgress?.quizScores ?? {},
        academyBadges: parsed.academyProgress?.academyBadges ?? [],
      },
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

function applyRankUnlocks(unlockedOutfits: OutfitId[], level: number): OutfitId[] {
  if (level >= 3 && !unlockedOutfits.includes('club_neon')) {
    return [...unlockedOutfits, 'club_neon'];
  }
  return unlockedOutfits;
}

const INITIAL_HUD: HudState = {
  health: 100,
  maxHealth: 100,
  isDriving: false,
  isTransitioningVehicle: false,
  vehicleName: '',
  vehicleKind: null,
  isConvertible: false,
  convertibleRoofOpen: true,
  speedKmh: 0,
  nearVehicleName: null,
  nearVehicleDoorReady: false,
  nearInteractLabel: null,
  inAcademyBuilding: false,
  isSeatedInAcademy: false,
  inNightclubBuilding: false,
  inClubVipZone: false,
  clubMusicPlaying: true,
  clubMusicVolume: 0.78,
  clubTrackName: OPTIMUM_SONG_TITLE,
  clubSongSection: 'INTRO',
  clubLyricLine: 'Are you ready?',
  clubPublicPlayers: 0,
  clubShowDjPanel: false,
  clubLastDjActor: 'Resident DJ',
  activeDance: 'none',
  danceMenuOpen: false,
  currentDistrict: 'Optimum Headquarters Plaza',
  currentDistrictColor: '#38bdf8',
  playerX: 0,
  playerZ: 26,
  playerYaw: Math.PI,
  activeMissionId: null,
  activeMissionTitle: 'Free Roam Exploration',
  activeObjectiveText: 'Explore the city or tap Missions / Map to start a Story Operation',
  activeObjectiveHint: '',
  activeMissionStep: 0,
  activeMissionTotalSteps: 0,
  activeRewardText: 'Collect Data Coins & Memory Keys',
  missionTimerSec: null,
  chaseDistanceM: null,
  rivalActive: false,
  activeEvent: null,
  waypoint: null,
  minimapEntities: [],
  timeOfDayLabel: '12:40',
  isNight: false,
  toastMessage: null,
  freeLook: false,
  camPitchDeg: 19,
  camZoomPct: 37,
  weatherLabel: 'Clear',
  weatherMode: 'auto',
  graphicsQuality: 'high',
  autoOptimize: true,
  cinematicLock: false,
  cinematicBanner: null,
  campaignSpeechView: false,
  campaignSpeech: null,
  theatreState: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const theatreVideoRef = useRef<HTMLVideoElement | null>(null);
  const inputRef = useRef<InputState>({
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
  });

  const [started, setStarted] = useState(false);
  const startedRef = useRef(false);
  const [progress, setProgress] = useState<PlayerProgress>(loadSavedProgress);
  const progressRef = useRef<PlayerProgress>(progress);
  const [settings, setSettings] = useState<SavedSettings>(loadSavedSettings);
  const settingsRef = useRef<SavedSettings>(settings);

  useEffect(() => {
    startedRef.current = started;
  }, [started]);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [isMuted, setIsMuted] = useState(false);
  const [theatreVolume, setTheatreVolume] = useState(1);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>('en');
  const [showWorldMap, setShowWorldMap] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAcademy, setShowAcademy] = useState(false);
  const [showAdminOffice, setShowAdminOffice] = useState(false);
  const [guideTranscript, setGuideTranscript] = useState('');
  const [guideReply, setGuideReply] = useState('');
  const [activeCutscene, setActiveCutscene] = useState<CutscenePayload | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<PuzzleKind | null>(null);
  const [failedMission, setFailedMission] = useState<{
    missionId: MissionId;
    reason: string;
  } | null>(null);
  const [completedMissionModal, setCompletedMissionModal] = useState<{
    mission: MissionDefinition;
    isReplay: boolean;
  } | null>(null);
  const [showEnding, setShowEnding] = useState(false);

  useEffect(() => {
    progressRef.current = progress;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota issues
    }
    engineRef.current?.updateProgress(progress);
  }, [progress]);

  useEffect(() => {
    settingsRef.current = settings;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  useEffect(() => {
    const vid = theatreVideoRef.current;
    if (!vid) return;
    vid.volume = Math.max(0, Math.min(1, theatreVolume));
    vid.muted = isMuted || theatreVolume <= 0.001;
  }, [theatreVolume, isMuted]);

  useEffect(() => {
    engineRef.current?.setModalPaused(
      Boolean(
        showWorldMap ||
          showMissions ||
          showLevelSelect ||
          showPauseMenu ||
          showGarage ||
          showGuide ||
          showSettings ||
          activePuzzle ||
          failedMission ||
          completedMissionModal
      )
    );
  }, [
    showWorldMap,
    showMissions,
    showLevelSelect,
    showPauseMenu,
    showGarage,
    showGuide,
    showSettings,
    activePuzzle,
    failedMission,
    completedMissionModal,
  ]);

  const isGameplayFocused =
    started &&
    !showEnding &&
    !showWorldMap &&
    !showMissions &&
    !showLevelSelect &&
    !showPauseMenu &&
    !showGarage &&
    !showGuide &&
    !showSettings &&
    !showAcademy &&
    !showAdminOffice &&
    !activePuzzle &&
    !failedMission &&
    !completedMissionModal &&
    !activeCutscene &&
    !hud.cinematicLock;

  useEffect(() => {
    if (!isGameplayFocused) {
      inputRef.current.moveX = 0;
      inputRef.current.moveY = 0;
      inputRef.current.brake = false;
      inputRef.current.boost = false;
      inputRef.current.sprint = false;
      inputRef.current.jump = false;
      inputRef.current.interact = false;
      inputRef.current.cameraRotateDir = 0;
      inputRef.current.cameraPitchDir = 0;
      return;
    }

    const handleGameplayContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('contextmenu', handleGameplayContextMenu);
    return () => {
      window.removeEventListener('contextmenu', handleGameplayContextMenu);
    };
  }, [isGameplayFocused]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, progressRef.current, {
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
      onCollectiblePicked: (id, kind, value) => {
        setProgress((prev) => {
          if (prev.collectedItemIds.includes(id)) return prev;
          const addedXp = kind === 'key' ? 100 : 50;
          const nextXp = prev.xp + addedXp;
          const { level } = computeLevelFromXp(nextXp);
          return {
            ...prev,
            xp: nextXp,
            level,
            unlockedOutfits: applyRankUnlocks(prev.unlockedOutfits, level),
            coins: kind === 'coin' ? prev.coins + value : prev.coins,
            memoryKeys: kind === 'key' ? prev.memoryKeys + value : prev.memoryKeys,
            collectedItemIds: [...prev.collectedItemIds, id],
          };
        });
      },
      onPlayCutscene: (cutscene: CutscenePayload) => {
        setActivePuzzle(null);
        setFailedMission(null);
        setActiveCutscene(cutscene);
      },
      onOpenPuzzle: (puzzle: PuzzleKind) => {
        setActivePuzzle(puzzle);
      },
      onOpenAcademy: () => {
        setShowAcademy(true);
      },
      onOpenAdminOffice: () => {
        setShowAdminOffice(true);
      },
      onCityEventCompleted: (_title, xpGain, coinsGain) => {
        setProgress((prev) => {
          const nextXp = prev.xp + xpGain;
          const { level } = computeLevelFromXp(nextXp);
          return {
            ...prev,
            xp: nextXp,
            level,
            unlockedOutfits: applyRankUnlocks(prev.unlockedOutfits, level),
            coins: prev.coins + coinsGain,
          };
        });
      },
      onNightclubBonus: (_label, xpGain, coinsGain, markVipClaimed) => {
        setProgress((prev) => {
          const nextXp = prev.xp + xpGain;
          const { level } = computeLevelFromXp(nextXp);
          return {
            ...prev,
            xp: nextXp,
            level,
            unlockedOutfits: applyRankUnlocks(prev.unlockedOutfits, level),
            coins: prev.coins + coinsGain,
            clubVipClaimed: prev.clubVipClaimed || Boolean(markVipClaimed),
          };
        });
      },
      onGraphicsQualityAutoChanged: (preset) => {
        setSettings((prev) => ({ ...prev, graphicsQuality: preset }));
      },
      onMissionFailed: (missionId: MissionId, reason: string) => {
        setActivePuzzle(null);
        setActiveCutscene(null);
        setFailedMission({ missionId, reason });
      },
      onMissionCompleted: (mission: MissionDefinition) => {
        setActivePuzzle(null);
        setActiveCutscene(null);
        setFailedMission(null);
        const alreadyCompletedAtFinish =
          progressRef.current.completedMissions.includes(mission.id);

        setProgress((prev) => {
          const already = prev.completedMissions.includes(mission.id);
          let next: PlayerProgress;
          if (already) {
            // Replay: preserve all progress & unlocked levels without duplicating first-time rewards
            next = {
              ...prev,
              unlockedMissions: computeUnlockedMissions(
                prev.completedMissions,
                prev.unlockedMissions
              ),
              finalCinematicSeen:
                mission.id === 'm5_memory_layer' ? true : prev.finalCinematicSeen,
            };
          } else {
            const nextXp = prev.xp + mission.rewards.xp;
            const nextCoins = prev.coins + mission.rewards.coins;
            const { level } = computeLevelFromXp(nextXp);

            const badges = prev.badges.includes(mission.rewards.badgeName)
              ? prev.badges
              : [...prev.badges, mission.rewards.badgeName];

            const unlockedVehicles =
              mission.rewards.unlockVehicle &&
              !prev.unlockedVehicles.includes(mission.rewards.unlockVehicle)
                ? [...prev.unlockedVehicles, mission.rewards.unlockVehicle]
                : prev.unlockedVehicles;

            const unlockedOutfits =
              mission.rewards.unlockOutfit &&
              !prev.unlockedOutfits.includes(mission.rewards.unlockOutfit)
                ? [...prev.unlockedOutfits, mission.rewards.unlockOutfit]
                : prev.unlockedOutfits;

            const nextCompleted = [...prev.completedMissions, mission.id];

            next = {
              ...prev,
              xp: nextXp,
              level,
              coins: nextCoins,
              memoryKeys: prev.memoryKeys + mission.rewards.memoryKeys,
              completedMissions: nextCompleted,
              unlockedMissions: computeUnlockedMissions(
                nextCompleted,
                prev.unlockedMissions
              ),
              badges,
              unlockedVehicles,
              unlockedOutfits: applyRankUnlocks(unlockedOutfits, level),
              finalCinematicSeen:
                mission.id === 'm5_memory_layer' ? true : prev.finalCinematicSeen,
            };
          }

          progressRef.current = next;
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage quota issues
          }
          return next;
        });

        if (mission.id === 'm5_memory_layer') {
          engineRef.current?.setFinalCinematic(true);
          setShowEnding(true);
        } else {
          setCompletedMissionModal({
            mission,
            isReplay: alreadyCompletedAtFinish,
          });
        }
      },
    });

    engineRef.current = engine;
    engine.input = inputRef.current;
    engine.bindTheatreVideoElement(theatreVideoRef.current);
    engine.setGraphicsQuality(settingsRef.current.graphicsQuality, false);
    engine.setAutoOptimize(settingsRef.current.autoOptimize);
    engine.setWeatherMode(settingsRef.current.weatherMode);
    engine.setFreeLook(settingsRef.current.freeLook);
    engine.setCameraSensitivity(settingsRef.current.sensitivity);

    const keysDown = new Set<string>();
    const MOVE_KEYS = new Set([
      'KeyW',
      'KeyS',
      'KeyA',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);
    let kbMoveActive = false;
    let kbSprintActive = false;
    let kbJumpActive = false;
    let kbBrakeActive = false;
    let kbInteractActive = false;

    const syncKeyboardToInput = (changedCode?: string) => {
      const forward = keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0;
      const back = keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0;
      const right = keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0;
      const left = keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0;

      if (forward || back || left || right) {
        kbMoveActive = true;
        inputRef.current.moveY = forward - back;
        inputRef.current.moveX = right - left;
      } else if (kbMoveActive || (changedCode && MOVE_KEYS.has(changedCode))) {
        kbMoveActive = false;
        inputRef.current.moveY = 0;
        inputRef.current.moveX = 0;
      }

      const shiftHeld = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight');
      if (shiftHeld) {
        kbSprintActive = true;
        inputRef.current.sprint = true;
        inputRef.current.boost = true;
      } else if (
        kbSprintActive ||
        changedCode === 'ShiftLeft' ||
        changedCode === 'ShiftRight'
      ) {
        kbSprintActive = false;
        inputRef.current.sprint = false;
        inputRef.current.boost = false;
      }

      const spaceHeld = keysDown.has('Space');
      if (spaceHeld) {
        kbJumpActive = true;
        kbBrakeActive = true;
        inputRef.current.jump = true;
        inputRef.current.brake = true;
      } else if (kbJumpActive || kbBrakeActive || changedCode === 'Space') {
        kbJumpActive = false;
        kbBrakeActive = false;
        inputRef.current.jump = false;
        inputRef.current.brake = false;
      }

      const interactHeld = keysDown.has('KeyF') || keysDown.has('KeyE');
      if (interactHeld) {
        kbInteractActive = true;
        inputRef.current.interact = true;
      } else if (kbInteractActive || changedCode === 'KeyF' || changedCode === 'KeyE') {
        kbInteractActive = false;
        inputRef.current.interact = false;
      }

      if (changedCode === 'KeyQ' || changedCode === 'KeyR' || keysDown.has('KeyQ') || keysDown.has('KeyR')) {
        inputRef.current.cameraRotateDir =
          (keysDown.has('KeyQ') ? -1 : 0) + (keysDown.has('KeyR') ? 1 : 0);
      }
      if (changedCode === 'KeyI' || changedCode === 'KeyK' || keysDown.has('KeyI') || keysDown.has('KeyK')) {
        inputRef.current.cameraPitchDir =
          (keysDown.has('KeyI') ? -1 : 0) + (keysDown.has('KeyK') ? 1 : 0);
      }

      engine.input = inputRef.current;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Escape') {
        let closedAny = false;
        setShowWorldMap((v) => { if (v) closedAny = true; return false; });
        setShowMissions((v) => { if (v) closedAny = true; return false; });
        setShowLevelSelect((v) => { if (v) closedAny = true; return false; });
        setShowPauseMenu((v) => { if (v) closedAny = true; return false; });
        setShowGarage((v) => { if (v) closedAny = true; return false; });
        setShowGuide((v) => { if (v) closedAny = true; return false; });
        setShowSettings((v) => { if (v) closedAny = true; return false; });
        setShowAcademy((v) => { if (v) closedAny = true; return false; });
        engine.setAcademyLessonFocus(false);
        setShowAdminOffice((v) => { if (v) closedAny = true; return false; });
        engine.setAdminOfficeFocus(false);
        setActivePuzzle((curr) => {
          if (curr) {
            closedAny = true;
            engine.setModalPaused(false);
          }
          return null;
        });
        if (!closedAny && startedRef.current) {
          setShowPauseMenu(true);
        }
        return;
      }
      if (e.code === 'Tab' || e.code === 'KeyP') {
        setShowWorldMap((s) => !s);
        return;
      }
      if (e.code === 'KeyM') {
        setShowMissions((s) => !s);
        return;
      }
      if (e.code === 'KeyG') {
        setShowGarage((s) => !s);
        return;
      }
      if (e.code === 'KeyN') {
        engine.toggleDayNight();
        return;
      }
      if (e.code === 'KeyV') {
        const next = engine.toggleFreeLook();
        setSettings((prev) => ({ ...prev, freeLook: next }));
        return;
      }
      if (e.code === 'KeyC') {
        engine.resetCameraBehindPlayer();
        return;
      }
      if (e.code === 'KeyT') {
        engine.toggleConvertibleRoof();
        return;
      }
      if (e.code === 'KeyB') {
        engine.triggerFlashPassengerEntry();
        return;
      }
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        inputRef.current.cameraZoomDelta -= 1.0;
        return;
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        inputRef.current.cameraZoomDelta += 1.0;
        return;
      }
      keysDown.add(e.code);
      syncKeyboardToInput(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
      syncKeyboardToInput(e.code);
    };

    const clearAllKeyboardInputs = () => {
      const hadAnyKey = keysDown.size > 0;
      keysDown.clear();
      if (kbMoveActive) {
        kbMoveActive = false;
        inputRef.current.moveX = 0;
        inputRef.current.moveY = 0;
      }
      if (kbSprintActive) {
        kbSprintActive = false;
        inputRef.current.sprint = false;
        inputRef.current.boost = false;
      }
      if (kbJumpActive) {
        kbJumpActive = false;
        inputRef.current.jump = false;
      }
      if (kbBrakeActive) {
        kbBrakeActive = false;
        inputRef.current.brake = false;
      }
      if (kbInteractActive) {
        kbInteractActive = false;
        inputRef.current.interact = false;
      }
      if (hadAnyKey) {
        inputRef.current.cameraRotateDir = 0;
        inputRef.current.cameraPitchDir = 0;
      }
      engine.input = inputRef.current;
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        keysDown.clear();
        kbMoveActive = false;
        kbSprintActive = false;
        inputRef.current.moveX = 0;
        inputRef.current.moveY = 0;
        inputRef.current.brake = false;
        inputRef.current.boost = false;
        inputRef.current.sprint = false;
        inputRef.current.jump = false;
        inputRef.current.interact = false;
        inputRef.current.cameraRotateDir = 0;
        inputRef.current.cameraPitchDir = 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllKeyboardInputs);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllKeyboardInputs);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      engine.bindTheatreVideoElement(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUnlockEquipVehicle = (id: VehicleKind) => {
    const spec = VEHICLES.find((v) => v.id === id);
    if (!spec) return;
    setProgress((prev) => {
      if (prev.unlockedVehicles.includes(id)) {
        return { ...prev, equippedVehicle: id };
      }
      if (prev.coins < spec.unlockCostCoins) return prev;
      soundEngine.playPickup(true);
      return {
        ...prev,
        coins: prev.coins - spec.unlockCostCoins,
        unlockedVehicles: [...prev.unlockedVehicles, id],
        equippedVehicle: id,
      };
    });
  };

  const handleCustomizeVehicle = (
    id: VehicleKind,
    patch: Partial<VehicleCustomization>
  ) => {
    soundEngine.playCheckpoint();
    setProgress((prev) => {
      const existing = prev.vehicleCustomizations?.[id] ?? {
        engineTier: 0,
        handlingTier: 0,
        turboTier: 0,
      };
      return {
        ...prev,
        vehicleCustomizations: {
          ...(prev.vehicleCustomizations ?? {}),
          [id]: {
            ...existing,
            ...patch,
          },
        },
      };
    });
  };

  const handleUpgradeVehicle = (
    id: VehicleKind,
    stat: 'engineTier' | 'handlingTier' | 'turboTier'
  ) => {
    setProgress((prev) => {
      if (!prev.unlockedVehicles.includes(id)) return prev;
      const existing = prev.vehicleCustomizations?.[id] ?? {
        engineTier: 0,
        handlingTier: 0,
        turboTier: 0,
      };
      const curTier = existing[stat];
      if (curTier !== 0 && curTier !== 1) return prev;
      const cost = VEHICLE_UPGRADE_COSTS[curTier];
      if (prev.coins < cost) return prev;
      soundEngine.playPickup(true);
      return {
        ...prev,
        coins: prev.coins - cost,
        vehicleCustomizations: {
          ...(prev.vehicleCustomizations ?? {}),
          [id]: {
            ...existing,
            [stat]: (curTier + 1) as 0 | 1 | 2,
          },
        },
      };
    });
  };

  const handleUnlockEquipOutfit = (id: OutfitId) => {
    const spec = OUTFITS.find((o) => o.id === id);
    if (!spec) return;
    setProgress((prev) => {
      if (prev.unlockedOutfits.includes(id)) {
        return { ...prev, equippedOutfit: id };
      }
      if (prev.coins < spec.unlockCostCoins) return prev;
      soundEngine.playPickup(true);
      return {
        ...prev,
        coins: prev.coins - spec.unlockCostCoins,
        unlockedOutfits: [...prev.unlockedOutfits, id],
        equippedOutfit: id,
      };
    });
  };

  const handleResetProgress = () => {
    localStorage.removeItem(STORAGE_KEY);
    setProgress(DEFAULT_PROGRESS);
    engineRef.current?.abandonMission();
    engineRef.current?.clearCustomDestination();
    engineRef.current?.setFinalCinematic(false);
    setActiveCutscene(null);
    setActivePuzzle(null);
    setFailedMission(null);
    setCompletedMissionModal(null);
    setShowEnding(false);
    setShowLevelSelect(false);
    setShowPauseMenu(false);
    setShowGarage(false);
    setShowAcademy(false);
    setShowAdminOffice(false);
    engineRef.current?.setAdminOfficeFocus(false);
  };

  const handleAcademyFocusChange = useCallback(
    (
      chapterId: AcademyChapterId,
      focusMode: 'lecture' | 'lab' | 'quiz',
      segmentIdx: number,
      lang: VoiceLanguage
    ) => {
      engineRef.current?.setAcademyLessonFocus(true, chapterId, focusMode, segmentIdx, lang);
    },
    []
  );

  const handleCompletePractical = useCallback((chapterId: AcademyChapterId) => {
    setProgress((prev) => {
      const ac = prev.academyProgress ?? DEFAULT_PROGRESS.academyProgress!;
      if (ac.practicalCompleted.includes(chapterId)) return prev;
      soundEngine.playPickup(false);
      const nextXp = prev.xp + 40;
      const { level } = computeLevelFromXp(nextXp);
      return {
        ...prev,
        xp: nextXp,
        level,
        academyProgress: {
          ...ac,
          academyXp: ac.academyXp + 40,
          practicalCompleted: [...ac.practicalCompleted, chapterId],
        },
      };
    });
  }, []);

  const handleCompleteAcademyQuiz = useCallback(
    (chapterId: AcademyChapterId, score: number) => {
      const chapter = ACADEMY_CHAPTERS.find((c) => c.id === chapterId);
      if (!chapter) return;
      const passed = score >= 4;
      setProgress((prev) => {
        const ac = prev.academyProgress ?? DEFAULT_PROGRESS.academyProgress!;
        const prevBest = ac.quizScores[chapterId] ?? 0;
        const alreadyDone = ac.completedChapters.includes(chapterId);
        const nextCompleted =
          passed && !alreadyDone
            ? [...ac.completedChapters, chapterId]
            : ac.completedChapters;
        const nextBadges =
          passed && !ac.academyBadges.includes(chapter.badgeName)
            ? [...ac.academyBadges, chapter.badgeName]
            : ac.academyBadges;
        const xpGain = passed && !alreadyDone ? chapter.xpReward : 0;
        const nextXp = prev.xp + xpGain;
        const { level } = computeLevelFromXp(nextXp);
        const certUnlocked =
          ac.certificateUnlocked || nextCompleted.length >= ACADEMY_CHAPTERS.length;

        if (passed && !alreadyDone) {
          soundEngine.playMissionComplete();
        }

        return {
          ...prev,
          xp: nextXp,
          level,
          unlockedOutfits: applyRankUnlocks(prev.unlockedOutfits, level),
          academyProgress: {
            ...ac,
            completedChapters: nextCompleted,
            quizScores: {
              ...ac.quizScores,
              [chapterId]: Math.max(prevBest, score),
            },
            academyXp: ac.academyXp + xpGain,
            academyBadges: nextBadges,
            certificateUnlocked: certUnlocked,
            certificateIssuedAt:
              certUnlocked && !ac.certificateIssuedAt
                ? new Date().toISOString().slice(0, 10)
                : ac.certificateIssuedAt,
          },
        };
      });
    },
    []
  );

  const handleGuideCommand = (raw: string) => {
    soundEngine.unlock();
    const res = voiceEngine.parseGuideCommand(raw);
    let activeLang = voiceLang;
    let reply = activeLang === 'hi' ? res.replyHi : res.replyEn;
    const engine = engineRef.current;

    switch (res.action) {
      case 'set_lang_hi': {
        activeLang = 'hi';
        setVoiceLang('hi');
        voiceEngine.setLanguage('hi');
        reply = res.replyHi;
        break;
      }
      case 'set_lang_en': {
        activeLang = 'en';
        setVoiceLang('en');
        voiceEngine.setLanguage('en');
        reply = res.replyEn;
        break;
      }
      case 'open_map': {
        setShowGuide(false);
        setShowMissions(false);
        setShowGarage(false);
        setShowWorldMap(true);
        break;
      }
      case 'close_map': {
        setShowWorldMap(false);
        break;
      }
      case 'show_missions': {
        setShowGuide(false);
        setShowWorldMap(false);
        setShowGarage(false);
        setShowMissions(true);
        break;
      }
      case 'open_garage': {
        setShowGuide(false);
        setShowWorldMap(false);
        setShowMissions(false);
        setShowGarage(true);
        break;
      }
      case 'start_mission': {
        const nextMission =
          MISSIONS.find((m) => !progressRef.current.completedMissions.includes(m.id)) ??
          MISSIONS[1];
        setShowGuide(false);
        setShowWorldMap(false);
        setShowMissions(false);
        engine?.startMission(nextMission.id);
        break;
      }
      case 'enter_vehicle': {
        if (engine) {
          const vehRes = engine.enterNearestVehicleFromVoice(activeLang);
          reply = vehRes.message;
          if (vehRes.ok) setShowGuide(false);
        }
        break;
      }
      case 'exit_vehicle': {
        if (engine) {
          const exitRes = engine.exitActiveVehicleFromVoice(activeLang);
          reply = exitRes.message;
          if (exitRes.ok) setShowGuide(false);
        }
        break;
      }
      case 'next_objective': {
        if (engine) {
          reply = engine.getNextObjectiveSummary(activeLang);
        }
        break;
      }
      case 'toggle_day_night': {
        engine?.toggleDayNight();
        break;
      }
      default:
        break;
    }

    setGuideTranscript(raw);
    setGuideReply(reply);
    voiceEngine.speak('Optimum Guide', reply, 'optimum_guide', '#38bdf8', activeLang);
  };

  const completedStoryCount = MISSIONS.filter((m) =>
    progress.completedMissions.includes(m.id)
  ).length;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060a14]">
      <div
        ref={canvasMountRef}
        onContextMenu={(e) => e.preventDefault()}
        className="fixed inset-0 w-full h-full game-no-browser-menu"
      />

      {!started && (
        <LoadingScreen
          completedCount={completedStoryCount}
          onStart={() => {
            soundEngine.unlock();
            setStarted(true);
            engineRef.current?.setGameplayActive(true);
            engineRef.current?.showToast(
              'Welcome to OPTIMUM WORLD! Explore the living city or open Level Selection.'
            );
          }}
          onOpenLevelSelection={() => {
            soundEngine.unlock();
            setStarted(true);
            engineRef.current?.setGameplayActive(true);
            setShowLevelSelect(true);
          }}
        />
      )}

      {started && <PerfDiagnosticsPanel engineRef={engineRef} />}

      {started &&
        !showEnding &&
        !showWorldMap &&
        !activeCutscene &&
        !showAcademy &&
        !showAdminOffice &&
        !hud.cinematicLock && (
        <GameHUD
          hud={hud}
          progress={progress}
          inputRef={inputRef}
          isMuted={isMuted}
          musicEnabled={musicEnabled}
          onToggleMute={() => {
            const next = !isMuted;
            setIsMuted(next);
            soundEngine.setMuted(next);
            if (theatreVideoRef.current) {
              theatreVideoRef.current.muted = next;
            }
            if (next) voiceEngine.stopSpeaking();
          }}
          onToggleMusic={() => {
            const next = !musicEnabled;
            setMusicEnabled(next);
            soundEngine.setMusicEnabled(next);
          }}
          onToggleClubMusic={() => {
            soundEngine.unlock();
            clubSyncClient.sendDjControl('toggle');
          }}
          onRestartClubTrack={() => {
            soundEngine.unlock();
            clubSyncClient.sendDjControl('restart');
          }}
          onTriggerClubDrop={() => {
            soundEngine.unlock();
            soundEngine.playClubCheer();
            clubSyncClient.sendDjControl('jump_drop');
            engineRef.current?.showToast('DROP ACTIVATED: OPTIMUM — BEYOND THE NETWORK!');
          }}
          onChangeClubVolume={(vol) => {
            soundEngine.unlock();
            soundEngine.setClubMusicVolume(vol);
          }}
          onCloseDjPanel={() => engineRef.current?.setClubDjPanelOpen(false)}
          onToggleDanceMenu={() => engineRef.current?.toggleDanceMenu()}
          onCloseDanceMenu={() => engineRef.current?.setDanceMenuOpen(false)}
          onSelectDance={(style: Exclude<DanceMoveId, 'none'>) =>
            engineRef.current?.startDance(style)
          }
          onStopDance={() => engineRef.current?.stopDance()}
          onToggleDayNight={() => engineRef.current?.toggleDayNight()}
          onToggleFreeLook={() => {
            if (!engineRef.current) return;
            const next = engineRef.current.toggleFreeLook();
            setSettings((prev) => ({ ...prev, freeLook: next }));
          }}
          onOpenWorldMap={() => setShowWorldMap(true)}
          onOpenMissions={() => setShowMissions(true)}
          onOpenLevelSelect={() => setShowLevelSelect(true)}
          onOpenPause={() => setShowPauseMenu(true)}
          onOpenGarage={() => setShowGarage(true)}
          onOpenGuide={() => setShowGuide(true)}
          onOpenSettings={() => setShowSettings(true)}
          onAcademyQuickAction={() => {
            if (hud.inAcademyBuilding) {
              engineRef.current?.sitAtNearestClassroomSeat();
              setShowAcademy(true);
            } else {
              engineRef.current?.setCustomDestination(
                ACADEMY_LOCATION.entranceX,
                ACADEMY_LOCATION.entranceZ,
                ACADEMY_LOCATION.name,
                ACADEMY_LOCATION.color
              );
            }
          }}
          onStandUpFromChair={() => engineRef.current?.standUpFromChair()}
          onAbandonMission={() => {
            if (hud.activeMissionId) {
              engineRef.current?.abandonMission();
            } else {
              engineRef.current?.abandonCityEvent();
            }
          }}
          onResetCamera={() => engineRef.current?.resetCameraBehindPlayer()}
          onToggleConvertibleRoof={() => engineRef.current?.toggleConvertibleRoof()}
          onTriggerPassengerEntry={() => engineRef.current?.triggerFlashPassengerEntry()}
        />
      )}

      {started &&
        !activeCutscene &&
        !showEnding &&
        !showAcademy &&
        !showAdminOffice &&
        hud.cinematicLock && (
          <>
            <div className="pointer-events-none fixed inset-x-0 top-0 h-11 sm:h-14 bg-black/90 z-30 border-b border-cyan-500/20 flex items-center justify-center px-4">
              {hud.cinematicBanner && (
                <div className="flex items-center gap-2 font-display text-[11px] sm:text-xs font-bold tracking-[0.22em] uppercase text-cyan-200">
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  <span>{hud.cinematicBanner}</span>
                </div>
              )}
            </div>
            <div className="pointer-events-none fixed inset-x-0 bottom-0 h-11 sm:h-14 bg-black/90 z-30 border-t border-cyan-500/20" />
          </>
        )}

      {started &&
        !activeCutscene &&
        !showEnding &&
        !showAcademy &&
        !showAdminOffice &&
        hud.campaignSpeechView &&
        !hud.campaignSpeech && (
          <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
            <div className="rounded-xl border border-cyan-400/50 bg-[#070d1b]/90 px-4 py-2 font-display text-xs sm:text-sm font-bold tracking-[0.16em] uppercase text-cyan-200 shadow-xl">
              APPLAUSE &amp; CHEERING · THAT&apos;S THE POWER OF OPTIMUM
            </div>
          </div>
        )}

      {started &&
        !activeCutscene &&
        !showEnding &&
        !showAcademy &&
        !showAdminOffice &&
        hud.campaignSpeech && (
          <CampaignSpeechOverlay
            speech={hud.campaignSpeech}
            voiceMuted={voiceMuted}
            onToggleVoiceMuted={() => {
              const next = !voiceMuted;
              setVoiceMuted(next);
              voiceEngine.setVoiceMuted(next);
            }}
            onNextLine={() => engineRef.current?.advanceCampaignSpeech()}
            onSkipSpeech={() => engineRef.current?.skipCampaignSpeech()}
          />
        )}

      {started &&
        !activeCutscene &&
        !showEnding &&
        !showAcademy &&
        !showAdminOffice &&
        !completedMissionModal &&
        !showPauseMenu &&
        !showWorldMap &&
        !showMissions &&
        !showLevelSelect &&
        !showGarage &&
        !showGuide &&
        !showSettings &&
        hud.theatreState?.active &&
        hud.theatreState.isSeatedTogether && (
          <TheatrePlayerOverlay
            theatre={hud.theatreState}
            isMuted={isMuted}
            volume={theatreVolume}
            onToggleMute={() => {
              const next = !isMuted;
              setIsMuted(next);
              soundEngine.setMuted(next);
              if (!next && theatreVolume <= 0.01) {
                setTheatreVolume(0.75);
              }
              if (theatreVideoRef.current) {
                const vol = !next && theatreVolume <= 0.01 ? 0.75 : theatreVolume;
                theatreVideoRef.current.volume = vol;
                theatreVideoRef.current.muted = next || vol <= 0.001;
              }
              if (next) voiceEngine.stopSpeaking();
            }}
            onChangeVolume={(nextVol) => {
              const clamped = Math.max(0, Math.min(1, nextVol));
              setTheatreVolume(clamped);
              const nextMuted = clamped <= 0.001 ? isMuted : false;
              if (clamped > 0.001 && isMuted) {
                setIsMuted(false);
                soundEngine.setMuted(false);
              }
              if (theatreVideoRef.current) {
                theatreVideoRef.current.volume = clamped;
                theatreVideoRef.current.muted = nextMuted || clamped <= 0.001;
              }
            }}
            onStartMovie={() => {
              soundEngine.unlock();
              const vid = theatreVideoRef.current;
              if (vid) {
                vid.volume = theatreVolume;
                vid.muted = isMuted || theatreVolume <= 0.001;
                vid.play().catch(() => {});
              }
              engineRef.current?.startTheatreMovie();
            }}
            onPauseMovie={() => {
              theatreVideoRef.current?.pause();
              engineRef.current?.pauseTheatreMovie();
            }}
            onResumeMovie={() => {
              soundEngine.unlock();
              const vid = theatreVideoRef.current;
              if (vid) {
                vid.volume = theatreVolume;
                vid.muted = isMuted || theatreVolume <= 0.001;
                vid.play().catch(() => {});
              }
              engineRef.current?.resumeTheatreMovie();
            }}
            onReplayMovie={() => {
              soundEngine.unlock();
              const vid = theatreVideoRef.current;
              if (vid) {
                vid.currentTime = 0;
                vid.volume = theatreVolume;
                vid.muted = isMuted || theatreVolume <= 0.001;
                vid.play().catch(() => {});
              }
              engineRef.current?.replayTheatreMovie();
            }}
            onSeekMovie={(timeSec) => {
              const vid = theatreVideoRef.current;
              if (vid) {
                const dur = Number.isFinite(vid.duration) ? vid.duration : 296;
                vid.currentTime = Math.max(0, Math.min(dur, timeSec));
              }
              engineRef.current?.seekTheatreMovie(timeSec);
            }}
            onSkipMovie={(deltaSec) => {
              engineRef.current?.skipTheatreMovie(deltaSec);
            }}
            onResetCamera={() => engineRef.current?.resetCameraBehindPlayer()}
          />
        )}

      {started && !activeCutscene && !showAcademy && !showAdminOffice && !hud.campaignSpeech && (
        <SubtitleBanner />
      )}

      {showAdminOffice && (
        <AdminOfficeModal
          progress={progress}
          activeMissionId={hud.activeMissionId}
          voiceMuted={voiceMuted}
          onToggleVoiceMuted={() => {
            const next = !voiceMuted;
            setVoiceMuted(next);
            voiceEngine.setVoiceMuted(next);
          }}
          onStartMission={(id: MissionId) => {
            engineRef.current?.setAdminOfficeFocus(false);
            setShowAdminOffice(false);
            engineRef.current?.startMission(id);
          }}
          onOpenLevelSelection={() => {
            engineRef.current?.setAdminOfficeFocus(false);
            setShowAdminOffice(false);
            setShowLevelSelect(true);
          }}
          onLaunchChallenge={(eventId: string) => {
            engineRef.current?.setAdminOfficeFocus(false);
            setShowAdminOffice(false);
            engineRef.current?.launchAdminChallenge(eventId);
          }}
          onSetGps={(x, z, label, color) => {
            engineRef.current?.setAdminOfficeFocus(false);
            setShowAdminOffice(false);
            engineRef.current?.setCustomDestination(x, z, label, color);
          }}
          onClose={() => {
            setShowAdminOffice(false);
            engineRef.current?.setAdminOfficeFocus(false);
          }}
        />
      )}

      {showAcademy && (
        <AcademyModal
          academyProgress={progress.academyProgress ?? DEFAULT_PROGRESS.academyProgress!}
          voiceLang={voiceLang}
          voiceMuted={voiceMuted}
          demoController={engineRef.current?.getAcademyDemoController() ?? null}
          inputRef={inputRef}
          isSeated={hud.isSeatedInAcademy}
          onChangeLang={(next) => {
            setVoiceLang(next);
            voiceEngine.setLanguage(next);
          }}
          onToggleVoiceMuted={() => {
            const next = !voiceMuted;
            setVoiceMuted(next);
            voiceEngine.setVoiceMuted(next);
          }}
          onFocusChange={handleAcademyFocusChange}
          onTap3DViewport={(cx, cy) => engineRef.current?.handleAcademyPointerTap(cx, cy)}
          onStandUpAndWalk={() => {
            setShowAcademy(false);
            engineRef.current?.setAcademyLessonFocus(false);
            engineRef.current?.standUpFromChair();
          }}
          onResetClassroomCamera={() => engineRef.current?.resetClassroomCamera()}
          onCompletePractical={handleCompletePractical}
          onCompleteQuiz={(chId, score) => handleCompleteAcademyQuiz(chId, score)}
          onClose={() => {
            setShowAcademy(false);
            engineRef.current?.setAcademyLessonFocus(false);
          }}
        />
      )}

      {showWorldMap && (
        <WorldMapModal
          hud={hud}
          progress={progress}
          onSelectMission={(id: MissionId) => {
            if (
              id === 'm1_rlnc' &&
              progressRef.current.completedMissions.includes('m1_rlnc')
            ) {
              setShowLevelSelect(true);
              return;
            }
            engineRef.current?.startMission(id);
          }}
          onTeleportMission={(id: MissionId) =>
            engineRef.current?.teleportToMissionStart(id)
          }
          onTeleportAdminHq={() => engineRef.current?.teleportToAdminHq(false)}
          onTeleportAcademy={() => engineRef.current?.teleportToAcademy(false)}
          onTeleportNightclub={() => engineRef.current?.teleportToNightclub(false)}
          onTeleportAirport={() => engineRef.current?.teleportToAirport()}
          onTeleportTheatre={() => engineRef.current?.teleportToTheatre()}
          onSetDestination={(x, z, label, color) =>
            engineRef.current?.setCustomDestination(x, z, label, color)
          }
          onClearDestination={() => engineRef.current?.clearCustomDestination()}
          onClose={() => setShowWorldMap(false)}
        />
      )}

      {showMissions && (
        <MissionModal
          progress={progress}
          hud={hud}
          activeMissionId={hud.activeMissionId}
          onStartMission={(id: MissionId) => {
            if (
              id === 'm1_rlnc' &&
              progressRef.current.completedMissions.includes('m1_rlnc')
            ) {
              setShowLevelSelect(true);
              return;
            }
            engineRef.current?.startMission(id);
          }}
          onAbandonMission={() => engineRef.current?.abandonMission()}
          onSetGps={(x, z, label, color) =>
            engineRef.current?.setCustomDestination(x, z, label, color)
          }
          onTeleport={(id: MissionId) => engineRef.current?.teleportToMissionStart(id)}
          onOpenLevelSelection={() => setShowLevelSelect(true)}
          onClose={() => setShowMissions(false)}
        />
      )}

      {showLevelSelect && (
        <LevelSelectionModal
          progress={progress}
          hud={hud}
          onSelectLevel={(id: MissionId) => {
            setShowLevelSelect(false);
            setShowPauseMenu(false);
            engineRef.current?.startMission(id, { fromLevelSelect: true });
          }}
          onReturnToGame={() => {
            setShowLevelSelect(false);
          }}
        />
      )}

      {showPauseMenu && (
        <PauseMenuModal
          hud={hud}
          progress={progress}
          onResume={() => setShowPauseMenu(false)}
          onReturnToLevelSelection={() => {
            if (hud.activeMissionId) {
              engineRef.current?.abandonMission(true);
            }
            setShowPauseMenu(false);
            setShowLevelSelect(true);
          }}
          onRestartCurrentLevel={(id: MissionId) => {
            setShowPauseMenu(false);
            engineRef.current?.startMission(id, { fromLevelSelect: true });
          }}
          onReturnToFreeRoam={() => {
            engineRef.current?.abandonMission();
            setShowPauseMenu(false);
          }}
          onOpenWorldMap={() => {
            setShowPauseMenu(false);
            setShowWorldMap(true);
          }}
          onOpenGarage={() => {
            setShowPauseMenu(false);
            setShowGarage(true);
          }}
          onOpenSettings={() => {
            setShowPauseMenu(false);
            setShowSettings(true);
          }}
          onReturnToTitleScreen={() => {
            if (hud.activeMissionId) {
              engineRef.current?.abandonMission(true);
            }
            setShowPauseMenu(false);
            setStarted(false);
            engineRef.current?.setGameplayActive(false);
          }}
        />
      )}

      {showGarage && (
        <GarageModal
          progress={progress}
          onUnlockEquipVehicle={handleUnlockEquipVehicle}
          onCustomizeVehicle={handleCustomizeVehicle}
          onUpgradeVehicle={handleUpgradeVehicle}
          onUnlockEquipOutfit={handleUnlockEquipOutfit}
          onResetProgress={handleResetProgress}
          onClose={() => setShowGarage(false)}
        />
      )}

      {showGuide && (
        <OptimumGuidePanel
          lang={voiceLang}
          voiceMuted={voiceMuted}
          musicEnabled={musicEnabled}
          lastTranscript={guideTranscript}
          lastReply={guideReply}
          onChangeLang={(next) => {
            setVoiceLang(next);
            voiceEngine.setLanguage(next);
          }}
          onToggleVoiceMuted={() => {
            const next = !voiceMuted;
            setVoiceMuted(next);
            voiceEngine.setVoiceMuted(next);
          }}
          onToggleMusic={() => {
            const next = !musicEnabled;
            setMusicEnabled(next);
            soundEngine.setMusicEnabled(next);
          }}
          onRawCommand={handleGuideCommand}
          onClose={() => setShowGuide(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          graphicsQuality={settings.graphicsQuality}
          autoOptimize={settings.autoOptimize}
          weatherMode={settings.weatherMode}
          freeLook={settings.freeLook}
          sensitivity={settings.sensitivity}
          onChangeQuality={(quality) => {
            setSettings((prev) => ({ ...prev, graphicsQuality: quality }));
            engineRef.current?.setGraphicsQuality(quality, true);
          }}
          onToggleAutoOptimize={() => {
            setSettings((prev) => {
              const next = !prev.autoOptimize;
              engineRef.current?.setAutoOptimize(next);
              return { ...prev, autoOptimize: next };
            });
          }}
          onChangeWeather={(mode) => {
            setSettings((prev) => ({ ...prev, weatherMode: mode }));
            engineRef.current?.setWeatherMode(mode);
          }}
          onToggleFreeLook={() => {
            if (!engineRef.current) return;
            const next = engineRef.current.toggleFreeLook();
            setSettings((prev) => ({ ...prev, freeLook: next }));
          }}
          onChangeSensitivity={(val) => {
            setSettings((prev) => ({ ...prev, sensitivity: val }));
            engineRef.current?.setCameraSensitivity(val);
          }}
          onResetCamera={() => engineRef.current?.resetCameraBehindPlayer()}
          onClose={() => setShowSettings(false)}
        />
      )}

      {activeCutscene && (
        <CutsceneDialogueOverlay
          key={`${activeCutscene.title}-${activeCutscene.subtitle}`}
          cutscene={activeCutscene}
          onComplete={() => {
            setActiveCutscene(null);
            engineRef.current?.finishCutscene();
          }}
        />
      )}

      {activePuzzle && (
        <MissionPuzzlesModal
          puzzle={activePuzzle}
          onSolved={() => {
            setActivePuzzle(null);
            engineRef.current?.completeActivePuzzle();
          }}
          onClose={() => {
            setActivePuzzle(null);
            engineRef.current?.setModalPaused(false);
          }}
        />
      )}

      {failedMission && (
        <MissionFailModal
          missionId={failedMission.missionId}
          reason={failedMission.reason}
          onRetry={(id) => {
            setFailedMission(null);
            engineRef.current?.startMission(id, { fromLevelSelect: true });
          }}
          onReturnFreeRoam={() => setFailedMission(null)}
        />
      )}

      {completedMissionModal && !showEnding && (
        <MissionCompleteModal
          mission={completedMissionModal.mission}
          isReplay={completedMissionModal.isReplay}
          progress={progress}
          onContinue={() => setCompletedMissionModal(null)}
          onStartNextMission={(id: MissionId) => {
            setCompletedMissionModal(null);
            engineRef.current?.startMission(id, { fromLevelSelect: true });
          }}
          onOpenLevelSelection={() => {
            setCompletedMissionModal(null);
            setShowLevelSelect(true);
          }}
        />
      )}

      {showEnding && (
        <EndingCinematic
          progress={progress}
          onContinueFreeRoam={() => {
            engineRef.current?.setFinalCinematic(false);
            setShowEnding(false);
          }}
        />
      )}

      <video
        ref={theatreVideoRef}
        src={THEATRE_VIDEO_URL}
        playsInline
        preload="auto"
        crossOrigin="anonymous"
        muted={isMuted}
        onEnded={() => engineRef.current?.notifyTheatreVideoEnded()}
        className="fixed bottom-0 right-0 w-px h-px opacity-[0.001] pointer-events-none"
      />
    </div>
  );
}
