import React, { useMemo, useRef, useState } from 'react';
import { Check, Compass, Film, GraduationCap, Lock, MapPin, Megaphone, Music, Navigation, Plane, Radio, Shield, X } from 'lucide-react';
import {
  ACADEMY_LOCATION,
  AIRPORT_LOCATION,
  CAMPAIGN_LOCATION,
  CITY_HALF_EXTENT,
  DISTRICTS,
  getMissionUnlockRequirement,
  isMissionUnlocked,
  MISSIONS,
  NIGHTCLUB_LOCATION,
  OPTIMUM_LOGO_URL,
  THEATRE_LOCATION,
} from '../data/gameData';
import { ADMIN_HQ_LOCATION } from '../three/adminHqBuilder';
import { HudState, MissionDefinition, MissionId, PlayerProgress } from '../types/game';

interface WorldMapModalProps {
  hud: HudState;
  progress: PlayerProgress;
  onSelectMission: (id: MissionId) => void;
  onTeleportMission: (id: MissionId) => void;
  onTeleportAdminHq: () => void;
  onTeleportAcademy: () => void;
  onTeleportNightclub: () => void;
  onTeleportAirport: () => void;
  onTeleportTheatre?: () => void;
  onSetDestination: (x: number, z: number, label: string, color?: string) => void;
  onClearDestination: () => void;
  onClose: () => void;
}

const WORLD_SPAN = CITY_HALF_EXTENT * 2; // 420

function worldToPercent(val: number): number {
  return ((val + CITY_HALF_EXTENT) / WORLD_SPAN) * 100;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  hud,
  progress,
  onSelectMission,
  onTeleportMission,
  onTeleportAdminHq,
  onTeleportAcademy,
  onTeleportNightclub,
  onTeleportAirport,
  onTeleportTheatre,
  onSetDestination,
  onClearDestination,
  onClose,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const [selectedMissionId, setSelectedMissionId] = useState<MissionId>(
    hud.activeMissionId ??
      MISSIONS.find((m) => !progress.completedMissions.includes(m.id))?.id ??
      'm2_mump2p'
  );

  const selectedMission: MissionDefinition | undefined = useMemo(
    () => MISSIONS.find((m) => m.id === selectedMissionId),
    [selectedMissionId]
  );

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = mapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const rz = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(rx * WORLD_SPAN - CITY_HALF_EXTENT);
    const wz = Math.round(rz * WORLD_SPAN - CITY_HALF_EXTENT);
    onSetDestination(wx, wz, `Pin (${wx}m, ${wz}m)`, '#f43f5e');
  };

  const selectedDistMeters = selectedMission
    ? Math.round(
        Math.hypot(
          selectedMission.startPos.x - hud.playerX,
          selectedMission.startPos.z - hud.playerZ
        )
      )
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#050914] text-slate-100">
      {/* Top Header */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-800 bg-[#080f1f] shrink-0">
        <div className="flex items-center gap-3">
          <img
            src={OPTIMUM_LOGO_URL}
            alt="Optimum Logo"
            referrerPolicy="no-referrer"
            className="h-6 w-auto object-contain"
          />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white leading-tight">
              Optimum Metropolis Map
            </h2>
            <p className="text-[11px] text-slate-400">
              Tap anywhere on the map to place a GPS destination · Tap a Mission pin to navigate
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
          Close Map
        </button>
      </div>

      {/* Main Content: Interactive Map + Mission/GPS Inspector */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Interactive Map Viewport */}
        <div className="flex-1 flex items-center justify-center p-3 sm:p-5 bg-[#060b18] overflow-hidden">
          <div
            ref={mapRef}
            onClick={handleMapClick}
            className="relative w-full max-w-[580px] aspect-square rounded-2xl border-2 border-slate-700 bg-[#0a1224] overflow-hidden shadow-2xl cursor-crosshair"
          >
            {/* Avenue Road Grid */}
            {[-168, -84, 0, 84, 168].map((r) => {
              const pct = worldToPercent(r);
              return (
                <React.Fragment key={r}>
                  <div
                    className="absolute top-0 bottom-0 bg-slate-700/75 pointer-events-none"
                    style={{ left: `${pct}%`, width: '3.2%', transform: 'translateX(-50%)' }}
                  />
                  <div
                    className="absolute left-0 right-0 bg-slate-700/75 pointer-events-none"
                    style={{ top: `${pct}%`, height: '3.2%', transform: 'translateY(-50%)' }}
                  />
                </React.Fragment>
              );
            })}

            {/* OPTIMUM CAMPAIGN Plaza Marker */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetDestination(
                  CAMPAIGN_LOCATION.dropoffX,
                  CAMPAIGN_LOCATION.dropoffZ,
                  CAMPAIGN_LOCATION.name,
                  CAMPAIGN_LOCATION.color
                );
              }}
              title="OPTIMUM CAMPAIGN PLAZA (Tap to Set GPS)"
              className="absolute z-10 rounded-md bg-sky-500/20 border-2 border-sky-400 hover:bg-sky-400/35 flex flex-col items-center justify-center text-[7px] sm:text-[8px] font-bold text-sky-200 cursor-pointer shadow-lg"
              style={{
                left: `${worldToPercent(CAMPAIGN_LOCATION.centerX)}%`,
                top: `${worldToPercent(CAMPAIGN_LOCATION.centerZ)}%`,
                width: '12.2%',
                height: '11.5%',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <Megaphone className="w-3 h-3 text-sky-300" />
              <span className="leading-none">CAMPAIGN</span>
            </button>

            {/* OPTIMUM ACADEMY Campus Marker */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetDestination(
                  ACADEMY_LOCATION.entranceX,
                  ACADEMY_LOCATION.entranceZ,
                  ACADEMY_LOCATION.name,
                  ACADEMY_LOCATION.color
                );
              }}
              title="OPTIMUM ACADEMY (Tap to Set GPS)"
              className="absolute z-10 rounded-md bg-sky-500/25 border-2 border-cyan-400 hover:bg-sky-400/35 flex flex-col items-center justify-center text-[8px] sm:text-[9px] font-bold text-cyan-200 cursor-pointer shadow-lg"
              style={{
                left: `${worldToPercent(ACADEMY_LOCATION.centerX)}%`,
                top: `${worldToPercent(ACADEMY_LOCATION.centerZ)}%`,
                width: '12.5%',
                height: '11%',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <GraduationCap className="w-3.5 h-3.5 text-cyan-300" />
              <span className="leading-none">ACADEMY</span>
            </button>

            {/* OPTIMUM NIGHTCLUB Marker */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetDestination(
                  NIGHTCLUB_LOCATION.entranceX,
                  NIGHTCLUB_LOCATION.entranceZ,
                  NIGHTCLUB_LOCATION.name,
                  NIGHTCLUB_LOCATION.color
                );
              }}
              title="OPTIMUM NIGHTCLUB (Tap to Set GPS)"
              className="absolute z-10 rounded-md bg-purple-500/25 border-2 border-purple-400 hover:bg-purple-400/35 flex flex-col items-center justify-center text-[8px] sm:text-[9px] font-bold text-purple-200 cursor-pointer shadow-lg"
              style={{
                left: `${worldToPercent(NIGHTCLUB_LOCATION.centerX)}%`,
                top: `${worldToPercent(NIGHTCLUB_LOCATION.centerZ)}%`,
                width: '11%',
                height: '10.5%',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <Music className="w-3 h-3 text-purple-300" />
              <span className="leading-none">CLUB</span>
            </button>

            {/* OPTIMUM THEATRE Marker */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetDestination(
                  THEATRE_LOCATION.dropoffX,
                  THEATRE_LOCATION.dropoffZ,
                  THEATRE_LOCATION.name,
                  THEATRE_LOCATION.color
                );
              }}
              title="OPTIMUM THEATRE (Tap to Set GPS)"
              className="absolute z-10 rounded-md bg-cyan-500/25 border-2 border-cyan-400 hover:bg-cyan-400/35 flex flex-col items-center justify-center text-[7px] sm:text-[8px] font-bold text-cyan-200 cursor-pointer shadow-lg"
              style={{
                left: `${worldToPercent(THEATRE_LOCATION.centerX)}%`,
                top: `${worldToPercent(THEATRE_LOCATION.centerZ)}%`,
                width: '11%',
                height: '11.5%',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <Film className="w-3 h-3 text-cyan-300" />
              <span className="leading-none">THEATRE</span>
            </button>

            {/* OPTIMUM INTERNATIONAL AIRPORT East-Border Marker */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSetDestination(
                  AIRPORT_LOCATION.dropoffX,
                  AIRPORT_LOCATION.dropoffZ,
                  AIRPORT_LOCATION.name,
                  AIRPORT_LOCATION.color
                );
              }}
              title="OPTIMUM INTL AIRPORT (East Highway · Tap to Set GPS)"
              className="absolute z-10 rounded-l-md bg-amber-500/25 border-2 border-amber-400 hover:bg-amber-400/35 flex flex-col items-center justify-center text-[7px] sm:text-[8px] font-bold text-amber-200 cursor-pointer shadow-lg"
              style={{
                left: '93.5%',
                top: '41%',
                width: '10%',
                height: '11%',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <Plane className="w-3 h-3 text-amber-300" />
              <span className="leading-none">AIRPORT</span>
            </button>

            {/* Technology Districts */}
            {DISTRICTS.map((d) => {
              const left = worldToPercent(d.centerX);
              const top = worldToPercent(d.centerZ);
              const diamPct = (d.radius * 1.55 / WORLD_SPAN) * 100;
              return (
                <div
                  key={d.id}
                  className="absolute rounded-full pointer-events-none flex items-center justify-center"
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${diamPct}%`,
                    height: `${diamPct}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: `${d.color}18`,
                    border: `1.5px dashed ${d.color}70`,
                  }}
                >
                  <span
                    className="font-display text-[10px] sm:text-xs font-bold px-1.5 py-0.5 rounded bg-[#070d1b]/85 whitespace-nowrap"
                    style={{ color: d.color }}
                  >
                    {d.shortName}
                  </span>
                </div>
              );
            })}

            {/* Vehicles, Rival, NPCs & Collectibles */}
            {hud.minimapEntities.map((ent, idx) => {
              if (ent.type === 'mission' || ent.type === 'nightclub') return null;
              const isRival = ent.type === 'rival';
              return (
                <div
                  key={`ent-${idx}`}
                  className="absolute pointer-events-none rounded-full"
                  style={{
                    left: `${worldToPercent(ent.x)}%`,
                    top: `${worldToPercent(ent.z)}%`,
                    width: isRival ? '11px' : ent.type === 'vehicle' ? '7px' : '5px',
                    height: isRival ? '11px' : ent.type === 'vehicle' ? '7px' : '5px',
                    backgroundColor: isRival
                      ? '#ff2d55'
                      : ent.type === 'vehicle'
                      ? '#cbd5e1'
                      : ent.color || '#facc15',
                    border: isRival ? '1.5px solid #ffffff' : undefined,
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              );
            })}

            {/* Mission Markers (Interactive!) */}
            {MISSIONS.map((m) => {
              const completed = progress.completedMissions.includes(m.id);
              const isSelected = selectedMissionId === m.id;
              const isActive = hud.activeMissionId === m.id;

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedMissionId(m.id);
                  }}
                  title={m.title}
                  className={`absolute flex items-center justify-center rounded-full border-2 transition cursor-pointer ${
                    isSelected ? 'scale-125 z-20' : 'z-10 hover:scale-110'
                  }`}
                  style={{
                    left: `${worldToPercent(m.startPos.x)}%`,
                    top: `${worldToPercent(m.startPos.z)}%`,
                    width: '26px',
                    height: '26px',
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: m.accentColor,
                    borderColor: isActive ? '#ffffff' : '#060a14',
                    color: '#060a14',
                  }}
                >
                  {completed ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <span className="font-mono-num text-[11px] font-bold">
                      {m.number}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Live Random City Event Pin */}
            {hud.activeEvent && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSetDestination(
                    hud.activeEvent!.x,
                    hud.activeEvent!.z,
                    hud.activeEvent!.title,
                    hud.activeEvent!.color
                  );
                  onClose();
                }}
                title={`${hud.activeEvent.title} (Tap to Set GPS)`}
                className="absolute z-20 w-5 h-5 rotate-45 border-2 border-white shadow-lg animate-pulse cursor-pointer"
                style={{
                  left: `${worldToPercent(hud.activeEvent.x)}%`,
                  top: `${worldToPercent(hud.activeEvent.z)}%`,
                  backgroundColor: hud.activeEvent.color,
                  transform: 'translate(-50%, -50%) rotate(45deg)',
                }}
              />
            )}

            {/* Active GPS Route Polyline */}
            {hud.waypoint && (
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full z-10 pointer-events-none"
              >
                <polyline
                  fill="none"
                  stroke={hud.waypoint.color || '#38bdf8'}
                  strokeWidth="0.9"
                  strokeDasharray="1.8 1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={`${worldToPercent(hud.playerX)},${worldToPercent(hud.playerZ)} ${worldToPercent(
                    hud.waypoint.x
                  )},${worldToPercent(
                    Math.abs(hud.playerX - hud.waypoint.x) > 40 ? 0 : hud.waypoint.z
                  )} ${worldToPercent(hud.waypoint.x)},${worldToPercent(hud.waypoint.z)}`}
                />
              </svg>
            )}

            {/* Active Waypoint / Custom Destination Pin */}
            {hud.waypoint && (
              <div
                className="absolute z-20 pointer-events-none flex flex-col items-center"
                style={{
                  left: `${worldToPercent(hud.waypoint.x)}%`,
                  top: `${worldToPercent(hud.waypoint.z)}%`,
                  transform: 'translate(-50%, -85%)',
                }}
              >
                <span
                  className="absolute bottom-0 w-5 h-5 rounded-full animate-ping opacity-60"
                  style={{ backgroundColor: hud.waypoint.color }}
                />
                <MapPin
                  className="w-6 h-6 drop-shadow relative"
                  style={{ color: hud.waypoint.color }}
                />
              </div>
            )}

            {/* Live Player Position & Heading Chevron */}
            <div
              className="absolute z-30 pointer-events-none"
              style={{
                left: `${worldToPercent(hud.playerX)}%`,
                top: `${worldToPercent(hud.playerZ)}%`,
                transform: `translate(-50%, -50%) rotate(${Math.round(
                  ((-hud.playerYaw + Math.PI) * 180) / Math.PI
                )}deg)`,
              }}
            >
              <div className="w-4 h-4 rounded-full bg-cyan-400 border-2 border-white shadow-md flex items-center justify-center">
                <div className="w-1.5 h-1.5 bg-slate-950 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Right / Bottom Inspector Panel */}
        <div className="w-full md:w-96 border-t md:border-t-0 md:border-l border-slate-800 bg-[#080f1f] p-4 flex flex-col justify-between gap-4 overflow-y-auto shrink-0 max-h-[42vh] md:max-h-none">
          <div className="space-y-3">
            {/* Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300 pb-2 border-b border-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 border border-white" />
                Player
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                Mission
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                Vehicle
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 bg-amber-400 border border-white inline-block" />
                City Event
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-rose-400" />
                GPS Target
              </span>
            </div>

            {/* Live Random City Event Card */}
            {hud.activeEvent && (
              <div className="rounded-xl border border-amber-400/50 bg-[#1a1409] p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className="font-display font-bold inline-flex items-center gap-1.5"
                    style={{ color: hud.activeEvent.color }}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    {hud.activeEvent.status === 'active' ? 'ACTIVE EVENT' : 'LIVE CITY EVENT'}
                  </span>
                  <span className="font-mono-num text-slate-300">
                    {Math.round(
                      Math.hypot(
                        hud.activeEvent.x - hud.playerX,
                        hud.activeEvent.z - hud.playerZ
                      )
                    )}
                    m away
                  </span>
                </div>
                <div className="font-display text-sm font-bold text-white">
                  {hud.activeEvent.title}
                </div>
                <div className="text-[11px] text-slate-300">
                  {hud.activeEvent.objectiveText}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] text-amber-300 font-mono-num">
                    {hud.activeEvent.rewardText}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSetDestination(
                        hud.activeEvent!.x,
                        hud.activeEvent!.z,
                        hud.activeEvent!.title,
                        hud.activeEvent!.color
                      );
                      onClose();
                    }}
                    className="py-1 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Navigation className="w-3 h-3" />
                    Set GPS
                  </button>
                </div>
              </div>
            )}

            {/* ADMIN HEADQUARTERS Quick Navigation Card */}
            <div className="rounded-xl border border-sky-500/45 bg-[#091426] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-sky-300 inline-flex items-center gap-1.5">
                  <Shield className="w-4 h-4" />
                  ADMIN HEADQUARTERS
                </span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(
                    Math.hypot(
                      ADMIN_HQ_LOCATION.entranceX - hud.playerX,
                      ADMIN_HQ_LOCATION.entranceZ - hud.playerZ
                    )
                  )}
                  m away
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                Meet Admin at the Executive Desk · Network Briefings, Missions & Challenges
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetDestination(
                      ADMIN_HQ_LOCATION.entranceX,
                      ADMIN_HQ_LOCATION.entranceZ,
                      ADMIN_HQ_LOCATION.name,
                      ADMIN_HQ_LOCATION.color
                    );
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-sky-400" />
                  Set GPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTeleportAdminHq();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Travel HQ
                </button>
              </div>
            </div>

            {/* OPTIMUM ACADEMY Quick Navigation Card */}
            <div className="rounded-xl border border-cyan-500/40 bg-[#0d1930] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-cyan-300 inline-flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" />
                  OPTIMUM ACADEMY
                </span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(
                    Math.hypot(
                      ACADEMY_LOCATION.entranceX - hud.playerX,
                      ACADEMY_LOCATION.entranceZ - hud.playerZ
                    )
                  )}
                  m away
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                6 Chapters · Spoken EN/HI Instructor · 3D Practical Labs ·{' '}
                <strong className="text-cyan-300">
                  {progress.academyProgress?.completedChapters.length ?? 0}/6 Done
                </strong>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetDestination(
                      ACADEMY_LOCATION.entranceX,
                      ACADEMY_LOCATION.entranceZ,
                      ACADEMY_LOCATION.name,
                      ACADEMY_LOCATION.color
                    );
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-cyan-400" />
                  Set GPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTeleportAcademy();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Travel Campus
                </button>
              </div>
            </div>

            {/* OPTIMUM NIGHTCLUB Quick Navigation Card */}
            <div className="rounded-xl border border-purple-500/45 bg-[#160f2b] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-purple-300 inline-flex items-center gap-1.5">
                  <Music className="w-4 h-4" />
                  OPTIMUM NIGHTCLUB
                </span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(
                    Math.hypot(
                      NIGHTCLUB_LOCATION.entranceX - hud.playerX,
                      NIGHTCLUB_LOCATION.entranceZ - hud.playerZ
                    )
                  )}
                  m away
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                DJ Stage · Dance Floor · Bar ·{' '}
                <strong className={progress.level >= 2 ? 'text-amber-300' : 'text-purple-300'}>
                  {progress.level >= 2 ? 'VIP Lounge Unlocked' : 'VIP at Rank 2 (350 XP)'}
                </strong>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetDestination(
                      NIGHTCLUB_LOCATION.entranceX,
                      NIGHTCLUB_LOCATION.entranceZ,
                      NIGHTCLUB_LOCATION.name,
                      NIGHTCLUB_LOCATION.color
                    );
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-purple-400" />
                  Set GPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTeleportNightclub();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-purple-400 hover:bg-purple-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Travel Club
                </button>
              </div>
            </div>

            {/* OPTIMUM INTL AIRPORT Quick Navigation Card */}
            <div className="rounded-xl border border-amber-500/45 bg-[#191309] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-amber-300 inline-flex items-center gap-1.5">
                  <Plane className="w-4 h-4" />
                  OPTIMUM INTL AIRPORT
                </span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(
                    Math.hypot(
                      AIRPORT_LOCATION.dropoffX - hud.playerX,
                      AIRPORT_LOCATION.dropoffZ - hud.playerZ
                    )
                  )}
                  m away
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                East Highway Terminal · Runway 18R/36L · Flash VIP Arrival Gate
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetDestination(
                      AIRPORT_LOCATION.dropoffX,
                      AIRPORT_LOCATION.dropoffZ,
                      AIRPORT_LOCATION.name,
                      AIRPORT_LOCATION.color
                    );
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-400" />
                  Set GPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTeleportAirport();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Travel Airport
                </button>
              </div>
            </div>

            {/* OPTIMUM THEATRE Quick Navigation Card */}
            <div className="rounded-xl border border-cyan-500/45 bg-[#081529] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-cyan-300 inline-flex items-center gap-1.5">
                  <Film className="w-4 h-4" />
                  OPTIMUM THEATRE
                </span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(
                    Math.hypot(
                      THEATRE_LOCATION.dropoffX - hud.playerX,
                      THEATRE_LOCATION.dropoffZ - hud.playerZ
                    )
                  )}
                  m away
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                VIP Cinema Auditorium · Giant 16:9 Presentation Screen · Level 03 Venue
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSetDestination(
                      THEATRE_LOCATION.dropoffX,
                      THEATRE_LOCATION.dropoffZ,
                      THEATRE_LOCATION.name,
                      THEATRE_LOCATION.color
                    );
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-cyan-400" />
                  Set GPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTeleportTheatre?.();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Travel Theatre
                </button>
              </div>
            </div>

            {/* Selected Mission Card */}
            {selectedMission && (() => {
              const selectedUnlocked = isMissionUnlocked(selectedMission.id, progress);
              const selectedCompleted = progress.completedMissions.includes(selectedMission.id);
              const selectedReq = getMissionUnlockRequirement(selectedMission.id);
              return (
              <div className="rounded-xl border border-slate-800 bg-[#0e172c] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className="font-mono-num font-bold"
                    style={{ color: selectedUnlocked ? selectedMission.accentColor : '#64748b' }}
                  >
                    LEVEL 0{selectedMission.number} · {selectedMission.districtName}
                  </span>
                  <span className="font-mono-num text-slate-400">
                    {selectedDistMeters}m away
                  </span>
                </div>

                <h3 className="font-display text-base font-bold text-white">
                  {selectedMission.title}
                </h3>
                <div className="text-[11px] text-cyan-300">
                  Contact: {selectedMission.npcName} ({selectedMission.npcRole})
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedMission.description}
                </p>
                <div className="text-[11px] text-amber-300">
                  {!selectedUnlocked
                    ? `Locked · ${selectedReq}`
                    : selectedCompleted
                    ? `Completed · First-time rewards claimed (${selectedMission.rewards.badgeName})`
                    : `Rewards: +${selectedMission.rewards.xp} XP · +${selectedMission.rewards.coins} Coins · ${selectedMission.rewards.badgeName}`}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1.5">
                  {selectedUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMission(selectedMission.id);
                        onClose();
                      }}
                      className="py-2 px-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      {selectedMission.id === 'm1_rlnc' && selectedCompleted
                        ? 'Level Select'
                        : selectedCompleted
                        ? 'Replay'
                        : 'Start'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="py-2 px-2 rounded-lg bg-slate-800 text-slate-400 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Locked
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSetDestination(
                        selectedMission.startPos.x,
                        selectedMission.startPos.z,
                        selectedMission.title,
                        selectedMission.accentColor
                      );
                    }}
                    className="py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5 text-cyan-400" />
                    Set GPS
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onTeleportMission(selectedMission.id);
                      onClose();
                    }}
                    className="py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    Travel
                  </button>
                </div>
              </div>
              );
            })()}

            {/* District Quick List */}
            <div className="grid grid-cols-2 gap-2">
              {MISSIONS.map((m) => {
                const done = progress.completedMissions.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMissionId(m.id)}
                    className={`text-left rounded-lg border px-2.5 py-2 text-xs transition cursor-pointer ${
                      selectedMissionId === m.id
                        ? 'border-cyan-400 bg-[#12203d]'
                        : 'border-slate-800 bg-[#0c1426] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono-num text-[10px] font-bold"
                        style={{ color: m.accentColor }}
                      >
                        M0{m.number}
                      </span>
                      {done && <Check className="w-3 h-3 text-emerald-400" />}
                    </div>
                    <div className="font-medium text-white truncate mt-0.5">
                      {m.districtName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {hud.waypoint && (
            <button
              type="button"
              onClick={onClearDestination}
              className="w-full py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
            >
              Clear Custom GPS Marker
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
