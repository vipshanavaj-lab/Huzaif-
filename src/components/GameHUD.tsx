import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Compass,
  Coins,
  Eye,
  GraduationCap,
  KeyRound,
  Layers,
  Map as MapIcon,
  Maximize2,
  Mic,
  Moon,
  Music,
  Palette,
  Pause,
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ACADEMY_LOCATION,
  CITY_HALF_EXTENT,
  computeReputationInfo,
  DISTRICTS,
  MISSIONS,
  NIGHTCLUB_LOCATION,
  OPTIMUM_LOGO_URL,
  OPTIMUM_MASCOT_URL,
  THEATRE_LOCATION,
} from '../data/gameData';
import { DANCE_MOVES, OPTIMUM_SONG_FULL_TEXT } from '../data/optimumSong';
import { DanceMoveId, HudState, InputState, PlayerProgress } from '../types/game';

interface GameHUDProps {
  hud: HudState;
  progress: PlayerProgress;
  inputRef: React.MutableRefObject<InputState>;
  isMuted: boolean;
  musicEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleClubMusic: () => void;
  onRestartClubTrack: () => void;
  onTriggerClubDrop: () => void;
  onChangeClubVolume: (vol: number) => void;
  onCloseDjPanel: () => void;
  onToggleDanceMenu: () => void;
  onCloseDanceMenu: () => void;
  onSelectDance: (style: Exclude<DanceMoveId, 'none'>) => void;
  onStopDance: () => void;
  onToggleDayNight: () => void;
  onToggleFreeLook: () => void;
  onOpenWorldMap: () => void;
  onOpenMissions: () => void;
  onOpenLevelSelect: () => void;
  onOpenPause: () => void;
  onOpenGarage: () => void;
  onOpenGuide: () => void;
  onOpenSettings: () => void;
  onAcademyQuickAction: () => void;
  onStandUpFromChair: () => void;
  onAbandonMission: () => void;
  onResetCamera: () => void;
  onToggleConvertibleRoof: () => void;
  onTriggerPassengerEntry: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  progress,
  inputRef,
  isMuted,
  musicEnabled,
  onToggleMute,
  onToggleMusic,
  onToggleClubMusic,
  onRestartClubTrack,
  onTriggerClubDrop,
  onChangeClubVolume,
  onCloseDjPanel,
  onToggleDanceMenu,
  onCloseDanceMenu,
  onSelectDance,
  onStopDance,
  onToggleDayNight,
  onToggleFreeLook,
  onOpenWorldMap,
  onOpenMissions,
  onOpenLevelSelect,
  onOpenPause,
  onOpenGarage,
  onOpenGuide,
  onOpenSettings,
  onAcademyQuickAction,
  onStandUpFromChair,
  onAbandonMission,
  onResetCamera,
  onToggleConvertibleRoof,
  onTriggerPassengerEntry,
}) => {
  const repInfo = computeReputationInfo(progress.xp);
  const levelInfo = repInfo.levelInfo;
  const xpPct = Math.min(100, Math.round((levelInfo.currentXp / levelInfo.nextXp) * 100));

  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const joyGeomRef = useRef<{ cx: number; cy: number; maxR: number } | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyPointerType = useRef<string>('touch');
  const [sprintToggle, setSprintToggle] = useState(false);
  const [missionNotifVisible, setMissionNotifVisible] = useState(true);
  const [showLyricsCard, setShowLyricsCard] = useState(false);
  const [showClubMusicDeck, setShowClubMusicDeck] = useState(false);

  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDist = useRef<number | null>(null);

  const gasPointerId = useRef<number | null>(null);
  const brakePointerId = useRef<number | null>(null);
  const boostPointerId = useRef<number | null>(null);
  const jumpPointerId = useRef<number | null>(null);
  const camRotPointerId = useRef<number | null>(null);

  const mapCanvasRef = useRef<HTMLCanvasElement>(null);
  const mapDrawMetaRef = useRef<{ t: number; x: number; z: number; yaw: number; wpKey: string }>({
    t: 0,
    x: NaN,
    z: NaN,
    yaw: NaN,
    wpKey: '',
  });
  const joyVectorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDrivingRef = useRef(hud.isDriving);
  isDrivingRef.current = hud.isDriving;

  const setKnobVisual = (dx: number, dy: number) => {
    const knob = joyKnobRef.current;
    if (knob) {
      knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
  };

  const syncDrivePedals = () => {
    const braking = brakePointerId.current !== null;
    const boosting = boostPointerId.current !== null;
    const gassing = gasPointerId.current !== null;
    inputRef.current.brake = braking;
    inputRef.current.boost = boosting;
    inputRef.current.moveX = joyVectorRef.current.x;

    if (isDrivingRef.current) {
      if (braking && !gassing && !boosting) {
        inputRef.current.moveY = -1;
      } else if (gassing || boosting) {
        inputRef.current.moveY = 1;
      } else {
        const jy = joyVectorRef.current.y;
        inputRef.current.moveY = Math.abs(jy) > 0.30 ? jy : 0;
      }
    } else {
      inputRef.current.moveY = joyVectorRef.current.y;
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    let geom = joyGeomRef.current;
    if (!geom) {
      const base = joyBaseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      if (rect.width <= 0) return;
      geom = {
        cx: rect.left + rect.width * 0.5,
        cy: rect.top + rect.height * 0.5,
        maxR: Math.max(24, rect.width * 0.4),
      };
      joyGeomRef.current = geom;
    }

    let dx = clientX - geom.cx;
    let dy = clientY - geom.cy;
    const dist = Math.hypot(dx, dy);
    if (dist > geom.maxR) {
      dx = (dx / dist) * geom.maxR;
      dy = (dy / dist) * geom.maxR;
    }

    setKnobVisual(dx, dy);
    const nx = dx / geom.maxR;
    const ny = -dy / geom.maxR;
    const mag = Math.hypot(nx, ny);
    joyVectorRef.current =
      mag < 0.06
        ? { x: 0, y: 0 }
        : { x: nx, y: ny };
    syncDrivePedals();
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    joyGeomRef.current = null;
    joyVectorRef.current = { x: 0, y: 0 };
    setKnobVisual(0, 0);
    syncDrivePedals();
  };

  useEffect(() => {
    const releaseAllTouchInputs = () => {
      joyPointerId.current = null;
      joyGeomRef.current = null;
      gasPointerId.current = null;
      brakePointerId.current = null;
      boostPointerId.current = null;
      jumpPointerId.current = null;
      camRotPointerId.current = null;
      activePointers.current.clear();
      lastPinchDist.current = null;
      joyVectorRef.current = { x: 0, y: 0 };
      setKnobVisual(0, 0);
      inputRef.current.moveX = 0;
      inputRef.current.moveY = 0;
      inputRef.current.brake = false;
      inputRef.current.boost = false;
      inputRef.current.jump = false;
      inputRef.current.cameraRotateDir = 0;
    };

    const handleWindowPointerMove = (e: PointerEvent) => {
      if (joyPointerId.current === e.pointerId) {
        updateJoystick(e.clientX, e.clientY);
        return;
      }
      const prev = activePointers.current.get(e.pointerId);
      if (prev) {
        if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
          activePointers.current.delete(e.pointerId);
          if (activePointers.current.size < 2) lastPinchDist.current = null;
          return;
        }
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activePointers.current.size >= 2) {
          const arr = Array.from(activePointers.current.values());
          const dist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
          if (lastPinchDist.current !== null) {
            inputRef.current.cameraZoomDelta -= (dist - lastPinchDist.current) * 0.032;
          }
          lastPinchDist.current = dist;
        } else {
          inputRef.current.cameraYawDelta += dx * 0.0055;
          inputRef.current.cameraPitchDelta += dy * 0.0042;
        }
      }
    };

    const handleWindowPointerEnd = (e: PointerEvent) => {
      if (joyPointerId.current === e.pointerId) {
        resetJoystick();
      }
      if (gasPointerId.current === e.pointerId) {
        gasPointerId.current = null;
        syncDrivePedals();
      }
      if (brakePointerId.current === e.pointerId) {
        brakePointerId.current = null;
        syncDrivePedals();
      }
      if (boostPointerId.current === e.pointerId) {
        boostPointerId.current = null;
        syncDrivePedals();
      }
      if (jumpPointerId.current === e.pointerId) {
        jumpPointerId.current = null;
        inputRef.current.jump = false;
      }
      if (camRotPointerId.current === e.pointerId) {
        camRotPointerId.current = null;
        inputRef.current.cameraRotateDir = 0;
      }
      if (activePointers.current.delete(e.pointerId) && activePointers.current.size < 2) {
        lastPinchDist.current = null;
      }
    };

    const handleResize = () => {
      joyGeomRef.current = null;
    };

    const handleBlur = () => {
      // Do not interrupt held mobile touch joystick on transient window blur unless tab is hidden or mouse-driven
      if (joyPointerId.current !== null && joyPointerType.current === 'touch' && !document.hidden) {
        return;
      }
      releaseAllTouchInputs();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        releaseAllTouchInputs();
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', handleWindowPointerEnd, { passive: true });
    window.addEventListener('pointercancel', handleWindowPointerEnd, { passive: true });
    window.addEventListener('resize', handleResize);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseAllTouchInputs();
    };
  }, [inputRef]);

  useEffect(() => {
    gasPointerId.current = null;
    brakePointerId.current = null;
    boostPointerId.current = null;
    jumpPointerId.current = null;
    inputRef.current.brake = false;
    inputRef.current.boost = false;
    inputRef.current.jump = false;
    syncDrivePedals();
  }, [hud.isDriving, inputRef]);

  useEffect(() => {
    setMissionNotifVisible(true);
    const timer = window.setTimeout(() => {
      setMissionNotifVisible(false);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [
    hud.activeMissionId,
    hud.activeMissionTitle,
    hud.activeMissionStep,
    hud.activeObjectiveText,
    hud.activeEvent?.id,
    hud.activeEvent?.status,
    hud.activeEvent?.step,
  ]);

  useEffect(() => {
    if (!hud.inNightclubBuilding) {
      setShowClubMusicDeck(false);
      setShowLyricsCard(false);
    }
  }, [hud.inNightclubBuilding]);

  useEffect(() => {
    const now = performance.now();
    const wpKey = hud.waypoint ? `${hud.waypoint.x.toFixed(0)}:${hud.waypoint.z.toFixed(0)}` : '';
    const meta = mapDrawMetaRef.current;
    const movedEnough =
      Math.abs(hud.playerX - meta.x) >= 0.14 ||
      Math.abs(hud.playerZ - meta.z) >= 0.14 ||
      Math.abs(hud.playerYaw - meta.yaw) >= 0.035 ||
      meta.wpKey !== wpKey;
    if (!movedEnough && now - meta.t < 110) return;
    meta.t = now;
    meta.x = hud.playerX;
    meta.z = hud.playerZ;
    meta.yaw = hud.playerYaw;
    meta.wpKey = wpKey;

    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 90;
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = '#070d1b';
    ctx.fillRect(0, 0, size, size);

    const scale = size / 150;
    const cx = size / 2;
    const cy = size / 2;

    const toMap = (wx: number, wz: number) => ({
      x: cx + (wx - hud.playerX) * scale,
      y: cy + (wz - hud.playerZ) * scale,
    });

    DISTRICTS.forEach((d) => {
      const p = toMap(d.centerX, d.centerZ);
      ctx.beginPath();
      ctx.arc(p.x, p.y, d.radius * scale * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = `${d.color}18`;
      ctx.fill();
    });

    const roads = [-168, -84, 0, 84, 168];
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    roads.forEach((r) => {
      const p1 = toMap(r, -CITY_HALF_EXTENT);
      const p2 = toMap(r, CITY_HALF_EXTENT);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      const h1 = toMap(-CITY_HALF_EXTENT, r);
      const h2 = toMap(CITY_HALF_EXTENT, r);
      ctx.beginPath();
      ctx.moveTo(h1.x, h1.y);
      ctx.lineTo(h2.x, h2.y);
      ctx.stroke();
    });

    // Optimum Academy Campus Block on Minimap
    {
      const ac = toMap(ACADEMY_LOCATION.centerX, ACADEMY_LOCATION.centerZ);
      const bw = 46 * scale;
      const bh = 40 * scale;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.25;
      ctx.fillRect(ac.x - bw * 0.5, ac.y - bh * 0.5, bw, bh);
      ctx.strokeRect(ac.x - bw * 0.5, ac.y - bh * 0.5, bw, bh);
    }

    // Optimum Nightclub Building Block on Minimap
    {
      const nc = toMap(NIGHTCLUB_LOCATION.centerX, NIGHTCLUB_LOCATION.centerZ);
      const nw = 44 * scale;
      const nh = 42 * scale;
      ctx.fillStyle = 'rgba(192, 132, 252, 0.25)';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.25;
      ctx.fillRect(nc.x - nw * 0.5, nc.y - nh * 0.5, nw, nh);
      ctx.strokeRect(nc.x - nw * 0.5, nc.y - nh * 0.5, nw, nh);
    }

    // Optimum Theatre Building Block on Minimap
    {
      const tc = toMap(THEATRE_LOCATION.centerX, THEATRE_LOCATION.centerZ);
      const tw = 44 * scale;
      const th = 48 * scale;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.25;
      ctx.fillRect(tc.x - tw * 0.5, tc.y - th * 0.5, tw, th);
      ctx.strokeRect(tc.x - tw * 0.5, tc.y - th * 0.5, tw, th);
    }

    hud.minimapEntities.forEach((ent) => {
      const p = toMap(ent.x, ent.z);
      if (ent.type === 'event') {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.hypot(dx, dy);
        const maxR = size * 0.43;
        const ex = dist > maxR ? cx + (dx / dist) * maxR : p.x;
        const ey = dist > maxR ? cy + (dy / dist) * maxR : p.y;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = ent.color || '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
        ctx.restore();
        return;
      }
      if (p.x < 2 || p.x > size - 2 || p.y < 2 || p.y > size - 2) return;
      if (ent.type === 'rival') {
        ctx.fillStyle = '#ff2d55';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.type === 'npc') {
        ctx.fillStyle = ent.color || '#22d3ee';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      } else if (ent.type === 'vehicle') {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      } else if (ent.type === 'collectible') {
        ctx.fillStyle = ent.color || '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.type === 'mission') {
        ctx.fillStyle = ent.color || '#38bdf8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    if (hud.waypoint) {
      const midX = hud.waypoint.x;
      const midZ = Math.abs(hud.playerX - hud.waypoint.x) > 40 ? 0 : hud.waypoint.z;
      const pMid = toMap(midX, midZ);
      const pDest = toMap(hud.waypoint.x, hud.waypoint.z);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = hud.waypoint.color || '#38bdf8';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(pMid.x, pMid.y);
      ctx.lineTo(pDest.x, pDest.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const dx = (hud.waypoint.x - hud.playerX) * scale;
      const dy = (hud.waypoint.z - hud.playerZ) * scale;
      const dist = Math.hypot(dx, dy);
      const maxR = size * 0.42;
      const clampedX = dist > maxR ? cx + (dx / dist) * maxR : cx + dx;
      const clampedY = dist > maxR ? cy + (dy / dist) * maxR : cy + dy;

      ctx.strokeStyle = hud.waypoint.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 4.4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = hud.waypoint.color;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-hud.playerYaw + Math.PI);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.6, 4);
    ctx.lineTo(0, 1.9);
    ctx.lineTo(-3.6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud.playerX, hud.playerZ, hud.playerYaw, hud.waypoint, hud.minimapEntities]);

  const waypointDistanceM = hud.waypoint
    ? Math.round(
        Math.hypot(hud.waypoint.x - hud.playerX, hud.waypoint.z - hud.playerZ)
      )
    : null;

  const canInteract =
    hud.isDriving ||
    Boolean(hud.nearVehicleDoorReady) ||
    Boolean(hud.nearInteractLabel);

  const interactText = hud.isDriving
    ? 'Exit'
    : hud.nearInteractLabel
    ? hud.nearInteractLabel.length <= 18
      ? hud.nearInteractLabel
      : 'Activate'
    : hud.nearVehicleName
    ? hud.nearVehicleDoorReady
      ? 'Enter Door'
      : 'Walk to Door'
    : 'Interact';

  const getPinchDistance = (pts: Map<number, { x: number; y: number }>) => {
    const arr = Array.from(pts.values());
    if (arr.length < 2) return null;
    return Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
  };

  const handleCameraPointerDown = (e: React.PointerEvent, allowChildren = false) => {
    const tgt = e.target as HTMLElement | null;
    if (!allowChildren && tgt?.closest('button, a, input, select, textarea, [data-no-cam-drag]')) {
      return;
    }
    if (joyPointerId.current === e.pointerId) return;
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.current.size === 2) {
      lastPinchDist.current = getPinchDistance(activePointers.current);
    }
  };

  const blockBrowserMenu = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3 touch-none game-no-browser-menu"
      onContextMenu={blockBrowserMenu}
      onDragStart={blockBrowserMenu}
      onPointerDown={(e) => handleCameraPointerDown(e, false)}
    >
      {/* TOP ROW */}
      {hud.campaignSpeechView ? (
        <div className="flex items-start justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto rounded-xl bg-[#070d1b]/90 border border-cyan-400/45 px-3 py-2 shadow-lg flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-[10px] sm:text-xs font-bold tracking-[0.14em] uppercase text-cyan-200 truncate">
                {hud.cinematicBanner ?? 'LIVE KEYNOTE · OPTIMUM CAMPAIGN'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono-num">
                360° Free Cam · {hud.camPitchDeg}° Pitch · {hud.camZoomPct}% Zoom
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[#070d1b]/90 border border-slate-700/80 p-1 shadow-lg">
            <button
              type="button"
              title="Zoom In"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current.cameraZoomDelta -= 1.5;
              }}
              className="p-2 rounded-lg bg-[#0b1326] border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
            >
              <ZoomIn className="w-4 h-4 pointer-events-none" />
            </button>
            <button
              type="button"
              title="Zoom Out"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current.cameraZoomDelta += 1.5;
              }}
              className="p-2 rounded-lg bg-[#0b1326] border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
            >
              <ZoomOut className="w-4 h-4 pointer-events-none" />
            </button>
            <button
              type="button"
              title="Rotate Camera Left"
              onContextMenu={blockBrowserMenu}
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore capture error
                }
                camRotPointerId.current = e.pointerId;
                inputRef.current.cameraRotateDir = -1;
              }}
              onPointerUp={(e) => {
                if (camRotPointerId.current === e.pointerId) {
                  camRotPointerId.current = null;
                  inputRef.current.cameraRotateDir = 0;
                }
              }}
              onPointerCancel={(e) => {
                if (camRotPointerId.current === e.pointerId) {
                  camRotPointerId.current = null;
                  inputRef.current.cameraRotateDir = 0;
                }
              }}
              className="p-2 rounded-lg bg-[#0b1326] border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
            >
              <RotateCcw className="w-4 h-4 pointer-events-none" />
            </button>
            <button
              type="button"
              title="Reset Stage View (C)"
              onClick={(e) => {
                e.stopPropagation();
                onResetCamera();
              }}
              className="px-2.5 py-2 rounded-lg bg-[#0b1326] border border-slate-700 text-[11px] font-semibold text-cyan-300 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
            >
              CAM
            </button>
            <button
              type="button"
              title="Rotate Camera Right"
              onContextMenu={blockBrowserMenu}
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore capture error
                }
                camRotPointerId.current = e.pointerId;
                inputRef.current.cameraRotateDir = 1;
              }}
              onPointerUp={(e) => {
                if (camRotPointerId.current === e.pointerId) {
                  camRotPointerId.current = null;
                  inputRef.current.cameraRotateDir = 0;
                }
              }}
              onPointerCancel={(e) => {
                if (camRotPointerId.current === e.pointerId) {
                  camRotPointerId.current = null;
                  inputRef.current.cameraRotateDir = 0;
                }
              }}
              className="p-2 rounded-lg bg-[#0b1326] border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
            >
              <RotateCw className="w-4 h-4 pointer-events-none" />
            </button>
            <button
              type="button"
              onClick={onOpenPause}
              title="Pause Game (Esc)"
              className="p-2 rounded-lg bg-[#0b1326] border border-slate-600 text-slate-100 hover:border-cyan-400 cursor-pointer"
            >
              <Pause className="w-4 h-4 text-cyan-300 pointer-events-none" />
            </button>
          </div>
        </div>
      ) : (
      <div className="flex items-start justify-between gap-2 pointer-events-none">
        {/* TOP LEFT: Profile & Utility Buttons */}
        <div className="pointer-events-auto flex flex-col gap-1.5 max-w-[235px] sm:max-w-[320px]">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#070d1b]/90 border border-slate-700/80 px-2.5 py-2 shadow-lg">
            <div className="relative shrink-0">
              <img
                src={OPTIMUM_MASCOT_URL}
                alt="Optimum Player"
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg object-cover border border-cyan-400/50 bg-[#0d1527] pointer-events-none"
              />
              <span className="absolute -bottom-1 -right-1 rounded bg-cyan-400 text-slate-950 font-mono-num text-[10px] font-bold px-1 leading-tight">
                L{levelInfo.level}
              </span>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <img
                    src={OPTIMUM_LOGO_URL}
                    alt="Optimum"
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-3.5 w-auto object-contain shrink-0 pointer-events-none"
                  />
                  <span className="font-display text-xs font-bold text-white truncate">
                    {repInfo.rank.title}
                  </span>
                </div>
                <span className="font-mono-num text-[10px] text-slate-300 shrink-0">
                  {hud.health}/{hud.maxHealth}
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                />
              </div>

              <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{ width: `${xpPct}%` }}
                />
              </div>

              <div className="flex items-center gap-2.5 text-[11px] font-mono-num text-slate-200 pt-0.5">
                <span className="flex items-center gap-1 text-amber-400">
                  <Coins className="w-3 h-3" />
                  {progress.coins}
                </span>
                <span className="flex items-center gap-1 text-cyan-400">
                  <KeyRound className="w-3 h-3" />
                  {progress.memoryKeys}
                </span>
                <span className="hidden sm:inline text-[10px]" style={{ color: repInfo.rank.color }}>
                  R{repInfo.rank.rank} · {progress.badges.length}/{MISSIONS.length}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-cyan-400 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="w-3.5 h-3.5 text-cyan-400" />
              Map
            </button>
            <button
              type="button"
              onClick={onOpenMissions}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-cyan-400 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              Missions
            </button>
            <button
              type="button"
              onClick={onOpenLevelSelect}
              title="Free Level Selection"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b1326]/90 border border-amber-400/50 hover:border-amber-300 text-xs font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              Levels
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-lime-400 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5 text-lime-400" />
              Garage
            </button>
            <button
              type="button"
              onClick={onAcademyQuickAction}
              title={hud.inAcademyBuilding ? 'Open Academy Classroom' : 'Locate Optimum Academy'}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition ${
                hud.inAcademyBuilding
                  ? 'bg-sky-400 text-slate-950 border-white'
                  : 'bg-[#0b1326]/90 border-sky-500/60 hover:border-cyan-300 text-sky-200'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Academy
            </button>
            <button
              type="button"
              onClick={onOpenGuide}
              title="Optimum Voice Assistant (Mic)"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/70 hover:bg-cyan-400 hover:text-slate-950 text-xs font-semibold text-cyan-200 cursor-pointer whitespace-nowrap transition"
            >
              <Mic className="w-3.5 h-3.5" />
              Voice
            </button>
            <button
              type="button"
              onClick={onToggleDayNight}
              title="Toggle Day / Night"
              className="p-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-amber-400 text-slate-200 cursor-pointer"
            >
              {hud.isNight ? (
                <Moon className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              title={musicEnabled ? 'Mute Background Music' : 'Enable Background Music'}
              className="p-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-cyan-400 text-slate-200 cursor-pointer"
            >
              <Music
                className={`w-3.5 h-3.5 ${
                  musicEnabled ? 'text-cyan-400' : 'text-slate-500'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              className="p-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-slate-500 text-slate-200 cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              title="Graphics, Weather & Camera Settings"
              className="p-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-700/80 hover:border-cyan-400 text-slate-200 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
            </button>
            <button
              type="button"
              onClick={onOpenPause}
              title="Pause Game & Level Selection (Esc)"
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#0b1326]/90 border border-slate-600/90 hover:border-cyan-400 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>
        </div>

        {/* TOP CENTER TOAST / TIMER / CHASE */}
        <div className="hidden md:flex flex-col items-center gap-1.5 max-w-xs text-center">
          {(hud.missionTimerSec !== null || (hud.rivalActive && hud.chaseDistanceM !== null)) && (
            <div className="flex items-center gap-2">
              {hud.missionTimerSec !== null && (
                <div
                  className={`rounded-lg bg-[#070d1b]/95 border px-3.5 py-1 font-mono-num text-sm font-bold ${
                    hud.missionTimerSec <= 15
                      ? 'border-rose-500/80 text-rose-400'
                      : 'border-amber-400/60 text-amber-300'
                  }`}
                >
                  TIMER: {Math.ceil(hud.missionTimerSec)}s
                </div>
              )}
              {hud.rivalActive && hud.chaseDistanceM !== null && (
                <div
                  className={`rounded-lg bg-[#070d1b]/95 border px-3 py-1 font-mono-num text-sm font-bold ${
                    hud.chaseDistanceM > 140
                      ? 'border-rose-500/80 text-rose-400'
                      : 'border-amber-400/60 text-amber-300'
                  }`}
                >
                  RIVAL: {hud.chaseDistanceM}m
                </div>
              )}
            </div>
          )}
          {hud.toastMessage && (
            <div className="rounded-lg bg-[#070d1b]/95 border border-cyan-400/50 px-3.5 py-1.5 text-xs font-medium text-cyan-100 shadow-lg">
              {hud.toastMessage}
            </div>
          )}
        </div>

        {/* TOP RIGHT: Tappable Compact Mini-Map & Auto-Hiding Mission Notification */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={onOpenWorldMap}
            title="Tap to open Full World Map"
            className="group relative rounded-lg bg-[#070d1b]/82 border border-slate-700/80 hover:border-cyan-400 p-1 shadow-lg text-left transition cursor-pointer"
          >
            <canvas
              ref={mapCanvasRef}
              width={90}
              height={90}
              className="w-[70px] h-[70px] sm:w-[90px] sm:h-[90px] rounded-md block pointer-events-none"
            />
            <span className="absolute top-1.5 right-1.5 p-0.5 rounded bg-[#070d1b]/85 border border-slate-700 text-slate-200 group-hover:text-cyan-400">
              <Maximize2 className="w-2.5 h-2.5" />
            </span>
            <div className="w-[70px] sm:w-[90px] mt-0.5 px-0.5 space-y-px">
              <div className="flex items-center justify-between gap-1 text-[8.5px] sm:text-[9px] leading-tight">
                <span
                  className="font-semibold truncate min-w-0 flex-1"
                  style={{ color: hud.currentDistrictColor }}
                >
                  {hud.currentDistrict}
                </span>
                <span className="font-mono-num text-slate-400 shrink-0">
                  {hud.timeOfDayLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-[8.5px] sm:text-[9px] leading-tight">
                <span className="text-slate-400 truncate">{hud.weatherLabel}</span>
                {waypointDistanceM !== null && hud.waypoint && (
                  <span className="font-mono-num text-cyan-400 shrink-0">
                    GPS {waypointDistanceM}m
                  </span>
                )}
              </div>
            </div>
          </button>

          {missionNotifVisible && (
            <div
              onClick={onOpenMissions}
              title="Tap to open Missions"
              className="w-[144px] sm:w-[176px] rounded-md bg-[#070d1b]/90 border border-slate-700/60 px-2 py-1 shadow-sm text-left cursor-pointer hover:border-cyan-400/60 transition"
            >
              <div className="flex items-center justify-between gap-1">
                <div className="font-display text-[10px] leading-tight font-bold text-white/95 truncate">
                  {hud.activeMissionTitle}
                  {hud.activeMissionTotalSteps > 0 && (
                    <span className="ml-1 font-mono-num text-cyan-400">
                      {hud.activeMissionStep}/{hud.activeMissionTotalSteps}
                    </span>
                  )}
                </div>
                {(hud.activeMissionId || hud.activeEvent?.status === 'active') && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAbandonMission();
                    }}
                    title={hud.activeMissionId ? 'Cancel active mission' : 'Cancel active event'}
                    className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <div className="text-[9px] leading-tight text-slate-200/90 line-clamp-2 mt-0.5">
                {hud.activeObjectiveText}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      {/* MOBILE TOAST / TIMER / CHASE */}
      {(hud.toastMessage ||
        hud.missionTimerSec !== null ||
        (hud.rivalActive && hud.chaseDistanceM !== null)) && (
        <div className="md:hidden flex flex-col items-center gap-1 pointer-events-none">
          {(hud.missionTimerSec !== null || (hud.rivalActive && hud.chaseDistanceM !== null)) && (
            <div className="flex items-center gap-1.5">
              {hud.missionTimerSec !== null && (
                <div
                  className={`rounded-lg bg-[#070d1b]/95 border px-3 py-1 font-mono-num text-xs font-bold ${
                    hud.missionTimerSec <= 15
                      ? 'border-rose-500/80 text-rose-400'
                      : 'border-amber-400/60 text-amber-300'
                  }`}
                >
                  TIMER: {Math.ceil(hud.missionTimerSec)}s
                </div>
              )}
              {hud.rivalActive && hud.chaseDistanceM !== null && (
                <div className="rounded-lg bg-[#070d1b]/95 border border-rose-500/70 px-2.5 py-1 font-mono-num text-xs font-bold text-rose-300">
                  RIVAL: {hud.chaseDistanceM}m
                </div>
              )}
            </div>
          )}
          {hud.toastMessage && (
            <div className="rounded-lg bg-[#070d1b]/95 border border-cyan-400/50 px-3 py-1 text-xs font-medium text-cyan-100 text-center">
              {hud.toastMessage}
            </div>
          )}
        </div>
      )}

      {/* NIGHTCLUB FIXED SIDE ACTION DOCK (Kept separate from center character & bottom joystick) */}
      {hud.inNightclubBuilding && !hud.campaignSpeechView && !hud.theatreState?.isSeatedTogether && (
        <>
          <div
            data-no-cam-drag="true"
            onContextMenu={blockBrowserMenu}
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className="fixed left-2 sm:left-3 bottom-[134px] sm:bottom-[152px] z-30 pointer-events-auto flex flex-col items-start gap-1.5 game-no-browser-menu"
          >
            <button
              type="button"
              data-no-cam-drag="true"
              onContextMenu={blockBrowserMenu}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (!hud.danceMenuOpen) {
                  setShowClubMusicDeck(false);
                  setShowLyricsCard(false);
                }
                onToggleDanceMenu();
              }}
              className={`min-h-[40px] px-3 py-2 rounded-xl border font-display text-[11px] font-bold inline-flex items-center gap-1.5 shadow-lg transition cursor-pointer active:scale-95 touch-manipulation select-none game-no-browser-menu ${
                hud.activeDance !== 'none' || hud.danceMenuOpen
                  ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950 border-white'
                  : 'bg-cyan-400 text-slate-950 border-cyan-200 hover:bg-cyan-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 pointer-events-none" />
              <span>OPEN DANCE</span>
            </button>

            {hud.activeDance !== 'none' && (
              <button
                type="button"
                data-no-cam-drag="true"
                onContextMenu={blockBrowserMenu}
                onPointerDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onStopDance();
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 border border-rose-200 text-white font-display text-[11px] font-bold shadow-lg transition cursor-pointer active:scale-95 touch-manipulation select-none game-no-browser-menu"
              >
                STOP DANCING
              </button>
            )}

            <button
              type="button"
              data-no-cam-drag="true"
              onContextMenu={blockBrowserMenu}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                const isOpen = showClubMusicDeck || showLyricsCard || hud.clubShowDjPanel;
                if (isOpen) {
                  setShowClubMusicDeck(false);
                  setShowLyricsCard(false);
                  onCloseDjPanel();
                } else {
                  if (hud.danceMenuOpen) onCloseDanceMenu();
                  setShowClubMusicDeck(true);
                }
              }}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border font-display text-[10px] font-bold inline-flex items-center gap-1.5 shadow-lg transition cursor-pointer active:scale-95 touch-manipulation select-none game-no-browser-menu ${
                showClubMusicDeck || showLyricsCard || hud.clubShowDjPanel
                  ? 'bg-purple-500 text-white border-purple-200'
                  : 'bg-[#090d1f]/90 border-purple-400/70 text-purple-100 hover:border-cyan-300'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-cyan-300 shrink-0 pointer-events-none" />
              <span>DJ DECK</span>
              {hud.clubMusicPlaying && (
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse shrink-0 pointer-events-none" />
              )}
            </button>
          </div>

          {(hud.danceMenuOpen || showClubMusicDeck || showLyricsCard || hud.clubShowDjPanel) && (
            <div
              data-no-cam-drag="true"
              onContextMenu={blockBrowserMenu}
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="fixed top-[174px] sm:top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-1.5 max-w-[94vw] game-no-browser-menu"
            >
              {hud.danceMenuOpen && (
                <div className="w-[300px] sm:w-[390px] max-h-[34vh] overflow-y-auto rounded-xl bg-[#070b1a]/95 border border-cyan-400/70 p-2 sm:p-3 shadow-2xl text-left">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="font-display text-xs font-bold text-white truncate">
                        DANCE MENU · PUBLIC FLOOR (FREE)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseDanceMenu();
                      }}
                      aria-label="Close Dance Menu"
                      className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2">
                    {DANCE_MOVES.map((move) => {
                      const active = hud.activeDance === move.id;
                      return (
                        <button
                          key={move.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDance(move.id);
                          }}
                          className={`rounded-lg px-2 py-2 border text-left transition cursor-pointer active:scale-95 ${
                            active
                              ? 'bg-cyan-400/20 border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                              : 'bg-[#0d152c]/90 border-slate-700/80 hover:border-cyan-400/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="font-display text-[11px] font-bold truncate"
                              style={{ color: active ? '#ffffff' : move.accentColor }}
                            >
                              {move.name}
                            </span>
                            {active && (
                              <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse shrink-0" />
                            )}
                          </div>
                          <div className="text-[9px] text-slate-300 truncate mt-0.5">{move.tag}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-800/80">
                    <span className="text-[10px] text-slate-300">
                      {hud.activeDance === 'none'
                        ? 'Select any move to dance on beat (126 BPM)'
                        : `Synced Live · ${
                            DANCE_MOVES.find((m) => m.id === hud.activeDance)?.name ?? hud.activeDance
                          }`}
                    </span>
                    {hud.activeDance !== 'none' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStopDance();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-display text-[10px] font-bold cursor-pointer active:scale-95 shrink-0"
                      >
                        STOP DANCING
                      </button>
                    )}
                  </div>
                </div>
              )}

              {(showClubMusicDeck || showLyricsCard || hud.clubShowDjPanel) && (
                <div className="w-[304px] sm:w-[376px] rounded-xl bg-[#070b1a]/95 border border-purple-400/65 p-2.5 sm:p-3 shadow-2xl text-left flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="font-display text-xs font-bold text-white truncate">
                        DJ DECK · {hud.clubTrackName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowClubMusicDeck(false);
                        setShowLyricsCard(false);
                        onCloseDjPanel();
                      }}
                      aria-label="Close DJ Deck"
                      className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/30 border border-purple-400/50 text-purple-200 font-bold text-[9px] shrink-0">
                        {hud.clubSongSection}
                      </span>
                      <span className="font-display font-bold text-cyan-300 truncate max-w-[175px] sm:max-w-[230px]">
                        {hud.clubMusicPlaying ? `"${hud.clubLyricLine}"` : hud.clubTrackName}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[9px] text-slate-300 font-mono-num shrink-0">
                      <Users className="w-2.5 h-2.5 text-cyan-400" />
                      {1 + hud.clubPublicPlayers} Live
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleClubMusic();
                      }}
                      className="px-2 py-1 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/50 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {hud.clubMusicPlaying ? (
                        <>
                          <Pause className="w-3 h-3 text-cyan-300" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 text-cyan-300" /> Play
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTriggerClubDrop();
                      }}
                      title="Cue Festival Drop (Synced for Everyone)"
                      className="px-2 py-1 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Drop
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestartClubTrack();
                      }}
                      title="Restart Song"
                      className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>

                    <div className="flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={hud.clubMusicVolume}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) => onChangeClubVolume(parseFloat(e.target.value))}
                        aria-label="Club music volume"
                        className="w-14 sm:w-20 accent-purple-400 cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowLyricsCard((prev) => !prev);
                      }}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        showLyricsCard || hud.clubShowDjPanel
                          ? 'bg-purple-500/35 border-purple-300 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-purple-200'
                      }`}
                    >
                      <Music className="w-3 h-3" />
                      Lyrics
                    </button>
                  </div>

                  {(showLyricsCard || hud.clubShowDjPanel) && (
                    <>
                      <div className="flex items-center justify-between text-[10px] text-purple-300 pt-1 border-t border-slate-800">
                        <span>DJ Control: {hud.clubLastDjActor}</span>
                        <span>{1 + hud.clubPublicPlayers} Live Synced</span>
                      </div>
                      <div className="max-h-32 overflow-y-auto pr-1 space-y-1 text-[11px] leading-snug text-slate-300 whitespace-pre-line">
                        {OPTIMUM_SONG_FULL_TEXT.split('\n').map((line, idx) => {
                          const isActive =
                            line.trim().length > 0 &&
                            line.trim().toLowerCase() === hud.clubLyricLine.trim().toLowerCase();
                          const isTag = line.startsWith('[');
                          return (
                            <div
                              key={idx}
                              className={
                                isActive
                                  ? 'text-cyan-300 font-bold bg-cyan-500/15 px-1.5 py-0.5 rounded'
                                  : isTag
                                  ? 'text-purple-300 font-bold pt-1'
                                  : 'text-slate-300'
                              }
                            >
                              {line || '\u00A0'}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* BOTTOM SECTION */}
      {!hud.campaignSpeechView && !hud.theatreState?.isSeatedTogether && (
      <div className="flex flex-col gap-1 pointer-events-none">
        <div className="flex items-end justify-between gap-2">
          {/* LEFT SIDE: Virtual Joystick with generous touch-capture halo */}
          <div
            data-no-cam-drag="true"
            onContextMenu={blockBrowserMenu}
            className="pointer-events-auto relative p-2.5 -m-2.5 rounded-full touch-none game-no-browser-menu shrink-0 select-none"
            onPointerDown={(e) => {
              e.stopPropagation();
              const base = joyBaseRef.current;
              if (!base) return;
              const rect = base.getBoundingClientRect();
              if (rect.width > 0) {
                joyGeomRef.current = {
                  cx: rect.left + rect.width * 0.5,
                  cy: rect.top + rect.height * 0.5,
                  maxR: Math.max(24, rect.width * 0.4),
                };
              }
              joyPointerId.current = e.pointerId;
              joyPointerType.current = e.pointerType || 'touch';
              activePointers.current.delete(e.pointerId);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Window-level listeners still track this pointer cleanly
              }
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerId.current === e.pointerId) {
                e.stopPropagation();
                updateJoystick(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (joyPointerId.current === e.pointerId) {
                resetJoystick();
              }
            }}
            onPointerCancel={(e) => {
              if (joyPointerId.current === e.pointerId) {
                resetJoystick();
              }
            }}
            onLostPointerCapture={() => {
              // Keep joyPointerId active; window pointermove/up/cancel continues tracking
            }}
          >
            <div
              ref={joyBaseRef}
              className="relative w-28 h-28 sm:w-32 sm:h-32 [@media(max-height:460px)]:w-24 [@media(max-height:460px)]:h-24 rounded-full bg-[#070d1b]/82 border-2 border-slate-600/80 flex items-center justify-center pointer-events-none"
            >
              <div className="w-14 h-14 [@media(max-height:460px)]:w-11 [@media(max-height:460px)]:h-11 rounded-full border border-slate-700/70 pointer-events-none" />
              <div
                ref={joyKnobRef}
                className="absolute w-12 h-12 [@media(max-height:460px)]:w-10 [@media(max-height:460px)]:h-10 rounded-full bg-cyan-400/90 border-2 border-white shadow-md pointer-events-none will-change-transform"
                style={{
                  transform: 'translate3d(0px, 0px, 0)',
                }}
              />
            </div>
          </div>

          {/* RIGHT SIDE: Dedicated Camera Touch Pad + Camera Controls + On-Foot / Driving Controls */}
          <div
            data-no-cam-drag="true"
            className="pointer-events-auto flex flex-col items-end gap-1.5 [@media(max-height:460px)]:gap-1 shrink-0 game-no-browser-menu"
          >
            {/* Dedicated Right-Side Touchscreen Camera Drag & Pinch Area */}
            <div
              onContextMenu={blockBrowserMenu}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleCameraPointerDown(e, true);
              }}
              className="w-36 sm:w-44 h-16 sm:h-20 [@media(max-height:460px)]:h-11 rounded-xl bg-[#070d1b]/55 border border-slate-600/50 hover:border-cyan-400/60 flex flex-col items-center justify-center px-2 select-none touch-none game-no-browser-menu cursor-grab active:cursor-grabbing"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300 pointer-events-none">
                360° Cam Drag
              </span>
              <span className="font-mono-num text-[10px] text-cyan-300/90 pointer-events-none">
                {hud.camPitchDeg}° Pitch · {hud.camZoomPct}% Zoom
              </span>
            </div>

            {/* Compact Camera Quick Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Toggle Free Look Camera (V)"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFreeLook();
                }}
                className={`px-2 py-1.5 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer game-no-browser-menu ${
                  hud.freeLook
                    ? 'bg-cyan-400 text-slate-950 border-white'
                    : 'bg-[#0b1326]/85 border-slate-700 text-slate-200 hover:border-cyan-400'
                }`}
              >
                <Eye className="w-3 h-3 pointer-events-none" />
                {hud.freeLook ? 'Free' : 'Follow'}
              </button>
              <button
                type="button"
                title="Zoom In"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current.cameraZoomDelta -= 1.25;
                }}
                className="p-1.5 rounded-lg bg-[#0b1326]/85 border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
              >
                <ZoomIn className="w-3.5 h-3.5 pointer-events-none" />
              </button>
              <button
                type="button"
                title="Zoom Out"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current.cameraZoomDelta += 1.25;
                }}
                className="p-1.5 rounded-lg bg-[#0b1326]/85 border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
              >
                <ZoomOut className="w-3.5 h-3.5 pointer-events-none" />
              </button>
              <button
                type="button"
                title="Rotate Camera Left"
                onContextMenu={blockBrowserMenu}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture error
                  }
                  camRotPointerId.current = e.pointerId;
                  inputRef.current.cameraRotateDir = -1;
                }}
                onPointerUp={(e) => {
                  if (camRotPointerId.current === e.pointerId) {
                    camRotPointerId.current = null;
                    inputRef.current.cameraRotateDir = 0;
                  }
                }}
                onPointerCancel={(e) => {
                  if (camRotPointerId.current === e.pointerId) {
                    camRotPointerId.current = null;
                    inputRef.current.cameraRotateDir = 0;
                  }
                }}
                className="p-1.5 rounded-lg bg-[#0b1326]/85 border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
              >
                <RotateCcw className="w-3.5 h-3.5 pointer-events-none" />
              </button>
              <button
                type="button"
                title="Reset Camera (C)"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetCamera();
                }}
                className="px-2 py-1.5 rounded-lg bg-[#0b1326]/85 border border-slate-700 text-[10px] font-medium text-slate-300 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
              >
                CAM
              </button>
              <button
                type="button"
                title="Rotate Camera Right"
                onContextMenu={blockBrowserMenu}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture error
                  }
                  camRotPointerId.current = e.pointerId;
                  inputRef.current.cameraRotateDir = 1;
                }}
                onPointerUp={(e) => {
                  if (camRotPointerId.current === e.pointerId) {
                    camRotPointerId.current = null;
                    inputRef.current.cameraRotateDir = 0;
                  }
                }}
                onPointerCancel={(e) => {
                  if (camRotPointerId.current === e.pointerId) {
                    camRotPointerId.current = null;
                    inputRef.current.cameraRotateDir = 0;
                  }
                }}
                className="p-1.5 rounded-lg bg-[#0b1326]/85 border border-slate-700 text-slate-200 active:bg-cyan-400 active:text-slate-950 cursor-pointer game-no-browser-menu"
              >
                <RotateCw className="w-3.5 h-3.5 pointer-events-none" />
              </button>
            </div>

            {hud.isDriving ? (
              <>
                {/* Vehicle Speedometer + Convertible Roof Toggle + Passenger Boarding + Exit Vehicle (ONLY shown when driving!) */}
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {hud.passengerInteractLabel && (
                    <button
                      type="button"
                      data-no-cam-drag
                      title="Open Passenger Door & Board Flash (B)"
                      onPointerDown={(e) => e.stopPropagation()}
                      onContextMenu={blockBrowserMenu}
                      onClick={(e) => {
                        e.stopPropagation();
                        onTriggerPassengerEntry();
                      }}
                      className="px-2.5 py-2 rounded-xl border border-cyan-300/80 bg-cyan-400 text-slate-950 font-display text-[11px] font-bold flex items-center gap-1 shadow-lg shadow-cyan-500/25 cursor-pointer active:scale-95 game-no-browser-menu"
                    >
                      <Users className="w-3.5 h-3.5 pointer-events-none" />
                      {hud.passengerInteractLabel}
                    </button>
                  )}
                  {hud.isConvertible && (
                    <button
                      type="button"
                      data-no-cam-drag
                      title="Open / Close Convertible Roof (T)"
                      onPointerDown={(e) => e.stopPropagation()}
                      onContextMenu={blockBrowserMenu}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleConvertibleRoof();
                      }}
                      className={`px-2.5 py-2 rounded-xl border font-display text-[11px] font-bold cursor-pointer active:scale-95 game-no-browser-menu ${
                        hud.convertibleRoofOpen
                          ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200 hover:bg-cyan-400/30'
                          : 'bg-[#0b1326]/90 border-slate-600 text-slate-200 hover:border-cyan-400'
                      }`}
                    >
                      {hud.convertibleRoofOpen ? 'Roof Open' : 'Roof Closed'}
                    </button>
                  )}
                  <div className="rounded-lg bg-[#070d1b]/90 border border-slate-700 px-2.5 py-1 text-right">
                    <span className="font-mono-num text-base sm:text-lg font-bold text-cyan-400">
                      {hud.speedKmh}
                    </span>
                    <span className="ml-1 text-[10px] text-slate-400">KM/H</span>
                  </div>
                  <button
                    type="button"
                    data-no-cam-drag
                    onPointerDown={(e) => e.stopPropagation()}
                    onContextMenu={blockBrowserMenu}
                    onClick={(e) => {
                      e.stopPropagation();
                      inputRef.current.interact = true;
                      window.setTimeout(() => {
                        inputRef.current.interact = false;
                      }, 90);
                    }}
                    className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-display text-xs font-bold flex items-center gap-1 cursor-pointer active:scale-95 game-no-browser-menu"
                  >
                    <Car className="w-4 h-4 pointer-events-none" />
                    Exit
                  </button>
                </div>

                {/* Vehicle Gas / Brake / Boost with multi-touch pointer capture */}
                <div className="flex items-end gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onContextMenu={blockBrowserMenu}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore capture error
                      }
                      brakePointerId.current = e.pointerId;
                      syncDrivePedals();
                    }}
                    onPointerUp={(e) => {
                      if (brakePointerId.current === e.pointerId) {
                        brakePointerId.current = null;
                        syncDrivePedals();
                      }
                    }}
                    onPointerCancel={(e) => {
                      if (brakePointerId.current === e.pointerId) {
                        brakePointerId.current = null;
                        syncDrivePedals();
                      }
                    }}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-rose-500/85 border border-rose-300/60 text-white font-display text-xs font-bold active:scale-95 cursor-pointer game-no-browser-menu"
                  >
                    BRAKE
                  </button>
                  <button
                    type="button"
                    onContextMenu={blockBrowserMenu}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore capture error
                      }
                      boostPointerId.current = e.pointerId;
                      syncDrivePedals();
                    }}
                    onPointerUp={(e) => {
                      if (boostPointerId.current === e.pointerId) {
                        boostPointerId.current = null;
                        syncDrivePedals();
                      }
                    }}
                    onPointerCancel={(e) => {
                      if (boostPointerId.current === e.pointerId) {
                        boostPointerId.current = null;
                        syncDrivePedals();
                      }
                    }}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-cyan-500/85 border border-cyan-300/60 text-slate-950 font-display text-xs font-bold flex flex-col items-center justify-center active:scale-95 cursor-pointer game-no-browser-menu"
                  >
                    <Zap className="w-4 h-4 pointer-events-none" />
                    BOOST
                  </button>
                  <button
                    type="button"
                    onContextMenu={blockBrowserMenu}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore capture error
                      }
                      gasPointerId.current = e.pointerId;
                      syncDrivePedals();
                    }}
                    onPointerUp={(e) => {
                      if (gasPointerId.current === e.pointerId) {
                        gasPointerId.current = null;
                        syncDrivePedals();
                      }
                    }}
                    onPointerCancel={(e) => {
                      if (gasPointerId.current === e.pointerId) {
                        gasPointerId.current = null;
                        syncDrivePedals();
                      }
                    }}
                    className="w-16 h-20 sm:w-18 sm:h-22 rounded-2xl bg-emerald-500/90 border border-emerald-300/70 text-slate-950 font-display text-xs font-bold active:scale-95 cursor-pointer game-no-browser-menu"
                  >
                    GAS
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  {hud.isSeatedInAcademy && (
                    <button
                      type="button"
                      onContextMenu={blockBrowserMenu}
                      onClick={onStandUpFromChair}
                      className="px-3 py-2.5 rounded-xl font-display text-xs font-bold border border-slate-600 bg-slate-900/90 text-slate-100 hover:border-cyan-400 cursor-pointer active:scale-95 game-no-browser-menu"
                    >
                      Stand Up
                    </button>
                  )}
                  <button
                    type="button"
                    data-no-cam-drag
                    onPointerDown={(e) => e.stopPropagation()}
                    onContextMenu={blockBrowserMenu}
                    onClick={(e) => {
                      e.stopPropagation();
                      inputRef.current.interact = true;
                      window.setTimeout(() => {
                        inputRef.current.interact = false;
                      }, 90);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl font-display text-xs font-bold border transition cursor-pointer active:scale-95 game-no-browser-menu ${
                      canInteract
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg'
                        : 'bg-[#0b1326]/85 text-slate-300 border-slate-700'
                    }`}
                  >
                    {interactText}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-no-cam-drag="true"
                    onContextMenu={blockBrowserMenu}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const next = !sprintToggle;
                      setSprintToggle(next);
                      inputRef.current.sprint = next;
                    }}
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 font-display text-xs font-bold transition cursor-pointer active:scale-95 game-no-browser-menu select-none ${
                      sprintToggle
                        ? 'bg-lime-400 text-slate-950 border-white'
                        : 'bg-[#0b1326]/90 text-slate-100 border-slate-600'
                    }`}
                  >
                    SPRINT
                  </button>
                  <button
                    type="button"
                    data-no-cam-drag="true"
                    onContextMenu={blockBrowserMenu}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Window-level end listener still cleans up
                      }
                      jumpPointerId.current = e.pointerId;
                      inputRef.current.jump = true;
                    }}
                    onPointerUp={(e) => {
                      if (jumpPointerId.current === e.pointerId) {
                        jumpPointerId.current = null;
                        inputRef.current.jump = false;
                      }
                    }}
                    onPointerCancel={(e) => {
                      if (jumpPointerId.current === e.pointerId) {
                        jumpPointerId.current = null;
                        inputRef.current.jump = false;
                      }
                    }}
                    className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-cyan-400/90 border-2 border-white text-slate-950 font-display text-xs font-bold active:scale-95 cursor-pointer shadow-lg game-no-browser-menu select-none"
                  >
                    JUMP
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
