import React, { useState } from 'react';
import {
  Award,
  Car,
  Check,
  CloudRain,
  Eye,
  Gauge,
  Layers,
  Lock,
  MapPin,
  Navigation,
  RotateCcw,
  Shirt,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  User,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  computeReputationInfo,
  getMissionUnlockRequirement,
  isMissionUnlocked,
  MISSIONS,
  OPTIMUM_MASCOT_URL,
  OUTFITS,
  REPUTATION_RANKS,
  RIM_STYLES,
  VEHICLE_PAINT_SWATCHES,
  VEHICLE_UPGRADE_COSTS,
  VEHICLES,
} from '../data/gameData';
import {
  GraphicsQuality,
  HudState,
  MissionId,
  OutfitId,
  PlayerProgress,
  VehicleCustomization,
  VehicleKind,
  WeatherMode,
} from '../types/game';
import { detectRecommendedGraphics } from '../utils/deviceBenchmark';

interface MissionModalProps {
  progress: PlayerProgress;
  hud: HudState;
  activeMissionId: MissionId | null;
  onStartMission: (id: MissionId) => void;
  onAbandonMission: () => void;
  onSetGps: (x: number, z: number, label: string, color: string) => void;
  onTeleport: (id: MissionId) => void;
  onOpenLevelSelection?: () => void;
  onClose: () => void;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  progress,
  hud,
  activeMissionId,
  onStartMission,
  onAbandonMission,
  onSetGps,
  onTeleport,
  onOpenLevelSelection,
  onClose,
}) => {
  const completedCount = MISSIONS.filter((m) =>
    progress.completedMissions.includes(m.id)
  ).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0a1120] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Optimum Story Missions
            </h2>
            <p className="text-xs text-slate-400">
              {completedCount}/{MISSIONS.length} Technology Operations & Districts Complete · Start or replay any unlocked level
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenLevelSelection && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLevelSelection();
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-amber-300 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                Level Selection
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-3">
          {/* Live Current Mission / Free Roam Status */}
          <div className="rounded-xl border border-cyan-500/40 bg-[#0d172e] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                Current Status
                {hud.activeMissionTotalSteps > 0 && (
                  <span className="ml-2 font-mono-num text-white">
                    Step {hud.activeMissionStep}/{hud.activeMissionTotalSteps}
                  </span>
                )}
              </div>
              <div className="font-display text-sm font-bold text-white truncate">
                {hud.activeMissionTitle}
              </div>
              <div className="text-xs text-slate-200">{hud.activeObjectiveText}</div>
              {hud.activeObjectiveHint && (
                <div className="text-[11px] text-cyan-300/90">{hud.activeObjectiveHint}</div>
              )}
            </div>
            {hud.activeMissionId && (
              <button
                type="button"
                onClick={onAbandonMission}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400/60 text-xs font-medium text-slate-200 cursor-pointer shrink-0 self-start sm:self-center"
              >
                Cancel Active Mission
              </button>
            )}
          </div>

          {MISSIONS.map((m) => {
            const completed = progress.completedMissions.includes(m.id);
            const unlocked = isMissionUnlocked(m.id, progress);
            const reqText = getMissionUnlockRequirement(m.id);
            const active = activeMissionId === m.id;

            return (
              <div
                key={m.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  unlocked
                    ? 'border-slate-800 bg-[#0f182d]'
                    : 'border-slate-800/70 bg-[#0b1120] opacity-75'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: unlocked ? m.accentColor : '#64748b' }}
                    >
                      LEVEL 0{m.number}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400">{m.districtName}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="inline-flex items-center gap-1 text-cyan-300">
                      <User className="w-3 h-3" /> {m.npcName}
                    </span>
                    {completed ? (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-emerald-400 font-medium inline-flex items-center gap-1">
                          <Check className="w-3 h-3" /> Completed
                        </span>
                      </>
                    ) : !unlocked ? (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-slate-400 font-medium inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Locked
                        </span>
                      </>
                    ) : null}
                  </div>
                  <h3 className="font-display text-base font-bold text-white">
                    {m.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{m.description}</p>
                  <div className="text-[11px] text-amber-300 pt-1">
                    {!unlocked
                      ? `Unlock Requirement: ${reqText}`
                      : completed
                      ? `First-time rewards claimed (${m.rewards.badgeName} Badge) · Replay anytime`
                      : `Rewards: +${m.rewards.xp} XP · +${m.rewards.coins} Coins · ${m.rewards.badgeName} Badge`}
                    {m.timeLimitSec ? ` · ${m.timeLimitSec}s Timed` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-col items-center gap-2 shrink-0">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (m.id === 'm1_rlnc' && completed && !active && onOpenLevelSelection) {
                          onClose();
                          onOpenLevelSelection();
                          return;
                        }
                        onStartMission(m.id);
                        onClose();
                      }}
                      className={`px-4 py-2 rounded-lg font-display text-xs font-bold cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      }`}
                    >
                      {active
                        ? 'Active'
                        : m.id === 'm1_rlnc' && completed
                        ? 'Level Select'
                        : completed
                        ? 'Replay Level'
                        : 'Start Level'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="px-4 py-2 rounded-lg font-display text-xs font-bold bg-slate-800 text-slate-400 cursor-not-allowed whitespace-nowrap inline-flex items-center gap-1"
                    >
                      <Lock className="w-3 h-3" /> Locked
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSetGps(m.startPos.x, m.startPos.z, m.title, m.accentColor);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className="w-3 h-3 text-cyan-400" /> Set GPS
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTeleport(m.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <MapPin className="w-3 h-3 text-amber-400" /> Fast Travel
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface GarageModalProps {
  progress: PlayerProgress;
  onUnlockEquipVehicle: (id: VehicleKind) => void;
  onCustomizeVehicle: (id: VehicleKind, patch: Partial<VehicleCustomization>) => void;
  onUpgradeVehicle: (id: VehicleKind, stat: 'engineTier' | 'handlingTier' | 'turboTier') => void;
  onUnlockEquipOutfit: (id: OutfitId) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  progress,
  onUnlockEquipVehicle,
  onCustomizeVehicle,
  onUpgradeVehicle,
  onUnlockEquipOutfit,
  onResetProgress,
  onClose,
}) => {
  const [tab, setTab] = useState<'vehicles' | 'outfits' | 'badges'>('vehicles');
  const [customizingId, setCustomizingId] = useState<VehicleKind>(progress.equippedVehicle);
  const repInfo = computeReputationInfo(progress.xp);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0a1120] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <img
              src={OPTIMUM_MASCOT_URL}
              alt="Optimum Mascot"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover border border-slate-700"
            />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Garage & Mascot Wardrobe
              </h2>
              <p className="text-xs text-amber-400 font-mono-num">
                {progress.coins} Data Coins · {progress.memoryKeys} Memory Keys
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setTab('vehicles')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'vehicles'
                ? 'bg-cyan-400 text-slate-950 font-bold'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Car className="w-3.5 h-3.5" /> Vehicles
          </button>
          <button
            type="button"
            onClick={() => setTab('outfits')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'outfits'
                ? 'bg-cyan-400 text-slate-950 font-bold'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Shirt className="w-3.5 h-3.5" /> Mascot Outfits
          </button>
          <button
            type="button"
            onClick={() => setTab('badges')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'badges'
                ? 'bg-cyan-400 text-slate-950 font-bold'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Rank & Badges
          </button>
        </div>

        <div className="overflow-y-auto p-5 flex-1">
          {tab === 'vehicles' && (
            <div className="space-y-4">
              {/* Custom Paint, Rim & Performance Upgrade Studio */}
              {(() => {
                const targetSpec = VEHICLES.find((v) => v.id === customizingId) ?? VEHICLES[0];
                const isTargetUnlocked = progress.unlockedVehicles.includes(targetSpec.id);
                const custom: VehicleCustomization = progress.vehicleCustomizations?.[targetSpec.id] ?? {
                  engineTier: 0,
                  handlingTier: 0,
                  turboTier: 0,
                };
                const topKmh = Math.round(targetSpec.maxSpeed * (1 + custom.engineTier * 0.085) * 4.2);

                return (
                  <div className="rounded-xl border border-cyan-500/40 bg-[#0d182f] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5" /> Custom Workshop · {targetSpec.name}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Rated Top Speed: <strong className="text-white font-mono-num">{topKmh} km/h</strong> · Tap any unlocked vehicle below to customize
                        </div>
                      </div>
                      {!isTargetUnlocked && (
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-[11px] font-semibold">
                          Unlock Vehicle First
                        </span>
                      )}
                    </div>

                    {/* Paint Colors */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-300">Body Paint Finish</div>
                      <div className="flex flex-wrap gap-2">
                        {VEHICLE_PAINT_SWATCHES.map((sw) => {
                          const selected =
                            sw.hex === -1
                              ? custom.paintHex === undefined || custom.paintHex < 0
                              : custom.paintHex === sw.hex;
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              disabled={!isTargetUnlocked}
                              onClick={() =>
                                onCustomizeVehicle(targetSpec.id, {
                                  paintHex: sw.hex === -1 ? undefined : sw.hex,
                                })
                              }
                              title={sw.label}
                              className={`px-2 py-1 rounded-lg border text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                selected
                                  ? 'border-cyan-400 bg-cyan-500/20 text-white font-semibold'
                                  : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/30"
                                style={{
                                  backgroundColor:
                                    sw.hex === -1
                                      ? `#${targetSpec.primaryColor.toString(16).padStart(6, '0')}`
                                      : sw.css,
                                }}
                              />
                              {sw.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Wheel / Rim Styles */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-slate-300">Wheel & Rim Finish</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {RIM_STYLES.map((rim) => {
                          const active = (custom.rimStyle ?? 'stock') === rim.id;
                          return (
                            <button
                              key={rim.id}
                              type="button"
                              disabled={!isTargetUnlocked}
                              onClick={() => onCustomizeVehicle(targetSpec.id, { rimStyle: rim.id })}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                active
                                  ? 'border-cyan-400 bg-cyan-500/20 text-white font-semibold'
                                  : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                                style={{ backgroundColor: rim.swatch }}
                              />
                              <span className="truncate">{rim.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Performance Upgrades */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      {(
                        [
                          { key: 'engineTier', label: 'Engine Tuning', desc: '+Speed & Accel', icon: Gauge },
                          { key: 'handlingTier', label: 'Aero Handling', desc: '+Corner Grip', icon: SlidersHorizontal },
                          { key: 'turboTier', label: 'Turbo Boost', desc: '+Boost Power', icon: Zap },
                        ] as const
                      ).map((upg) => {
                        const Icon = upg.icon;
                        const tier = custom[upg.key];
                        const maxed = tier >= 2;
                        const cost =
                          tier === 0
                            ? VEHICLE_UPGRADE_COSTS[0]
                            : tier === 1
                              ? VEHICLE_UPGRADE_COSTS[1]
                              : 0;
                        const canBuy = isTargetUnlocked && !maxed && progress.coins >= cost;
                        return (
                          <div
                            key={upg.key}
                            className="rounded-lg border border-slate-800 bg-[#091224] p-2.5 flex flex-col justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-center justify-between text-xs font-bold text-white">
                                <span className="inline-flex items-center gap-1">
                                  <Icon className="w-3.5 h-3.5 text-cyan-400" />
                                  {upg.label}
                                </span>
                                <span className="font-mono-num text-[11px] text-amber-300">
                                  Tier {tier}/2
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{upg.desc}</div>
                            </div>
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => onUpgradeVehicle(targetSpec.id, upg.key)}
                              className={`w-full py-1.5 rounded-md font-display text-[11px] font-bold cursor-pointer ${
                                maxed
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                                  : canBuy
                                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {maxed ? 'Maxed Out' : `Upgrade (${cost} Coins)`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {VEHICLES.map((v) => {
                  const unlocked = progress.unlockedVehicles.includes(v.id);
                  const equipped = progress.equippedVehicle === v.id;
                  const canAfford = progress.coins >= v.unlockCostCoins;
                  const custom = progress.vehicleCustomizations?.[v.id];
                  const speedBonus = 1 + (custom?.engineTier ?? 0) * 0.085;
                  const isCustomizing = customizingId === v.id;

                  return (
                    <div
                      key={v.id}
                      onClick={() => setCustomizingId(v.id)}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 cursor-pointer transition ${
                        isCustomizing
                          ? 'border-cyan-400 bg-[#121f3b]'
                          : 'border-slate-800 bg-[#0f182d] hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                          <span>{v.category}</span>
                          <span className="font-mono-num text-cyan-400">
                            Top Speed {Math.round(v.maxSpeed * speedBonus * 4.2)} km/h
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-white">
                          {v.name}
                        </h3>
                        <p className="text-xs text-slate-300 mt-1">{v.description}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!unlocked && !canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            setCustomizingId(v.id);
                            onUnlockEquipVehicle(v.id);
                          }}
                          className={`flex-1 py-2 rounded-lg font-display text-xs font-bold cursor-pointer ${
                            equipped
                              ? 'bg-emerald-400 text-slate-950'
                              : unlocked
                              ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                              : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {equipped
                            ? 'Equipped at HQ Plaza'
                            : unlocked
                            ? 'Equip Vehicle'
                            : `Unlock (${v.unlockCostCoins} Coins)`}
                        </button>
                        {unlocked && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCustomizingId(v.id);
                            }}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                              isCustomizing
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                                : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500'
                            }`}
                          >
                            Tune
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'outfits' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {OUTFITS.map((o) => {
                const unlocked = progress.unlockedOutfits.includes(o.id);
                const equipped = progress.equippedOutfit === o.id;
                const canAfford = progress.coins >= o.unlockCostCoins;

                return (
                  <div
                    key={o.id}
                    className="rounded-xl border border-slate-800 bg-[#0f182d] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span
                          className="w-4 h-4 rounded-full border border-white/20"
                          style={{ backgroundColor: `#${o.jacketColor.toString(16).padStart(6, '0')}` }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white/20"
                          style={{ backgroundColor: `#${o.trimPrimary.toString(16).padStart(6, '0')}` }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white/20"
                          style={{ backgroundColor: `#${o.trimSecondary.toString(16).padStart(6, '0')}` }}
                        />
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        {o.name}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">{o.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked && !canAfford}
                      onClick={() => onUnlockEquipOutfit(o.id)}
                      className={`w-full py-2 rounded-lg font-display text-xs font-bold cursor-pointer ${
                        equipped
                          ? 'bg-emerald-400 text-slate-950'
                          : unlocked
                          ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                          : canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {equipped
                        ? 'Equipped'
                        : unlocked
                        ? 'Wear Outfit'
                        : `Unlock (${o.unlockCostCoins} Coins)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'badges' && (
            <div className="space-y-4">
              {/* Reputation Rank Card */}
              <div className="rounded-xl border border-purple-500/40 bg-[#12162d] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                      Optimum Reputation Standing
                    </div>
                    <div
                      className="font-display text-lg font-bold"
                      style={{ color: repInfo.rank.color }}
                    >
                      Rank {repInfo.rank.rank} · {repInfo.rank.title}
                    </div>
                  </div>
                  <div className="text-right font-mono-num text-xs text-slate-300">
                    <div>{progress.xp} Total XP</div>
                    {repInfo.nextRank && (
                      <div className="text-[11px] text-cyan-300">
                        Next: {repInfo.nextRank.title} ({repInfo.nextRank.minXp} XP)
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {REPUTATION_RANKS.map((rk) => {
                    const reached = repInfo.levelInfo.level >= rk.minLevel;
                    return (
                      <div
                        key={rk.rank}
                        className={`rounded-lg border px-3 py-2 text-xs ${
                          reached
                            ? 'border-cyan-400/50 bg-[#0e1a33]'
                            : 'border-slate-800 bg-[#0b1020] opacity-65'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span style={{ color: rk.color }}>
                            Rank {rk.rank}: {rk.title}
                          </span>
                          <span className="font-mono-num text-[10px] text-slate-400">
                            {reached ? 'ACTIVE' : `${rk.minXp} XP`}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{rk.perk}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {MISSIONS.map((m) => {
                  const earned = progress.badges.includes(m.rewards.badgeName);
                  return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3.5 ${
                        earned
                          ? 'border-cyan-400/50 bg-[#0f1a33]'
                          : 'border-slate-800 bg-[#0c1324] opacity-60'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">
                        {m.rewards.badgeName}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {earned ? 'Unlocked' : `Complete ${m.title}`}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Progress is automatically saved locally.
                </span>
                <button
                  type="button"
                  onClick={onResetProgress}
                  className="px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-700/50 text-rose-300 hover:text-white text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Progress
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  graphicsQuality: GraphicsQuality;
  autoOptimize: boolean;
  weatherMode: WeatherMode;
  freeLook: boolean;
  sensitivity: number;
  onChangeQuality: (quality: GraphicsQuality) => void;
  onToggleAutoOptimize: () => void;
  onChangeWeather: (mode: WeatherMode) => void;
  onToggleFreeLook: () => void;
  onChangeSensitivity: (val: number) => void;
  onResetCamera: () => void;
  onClose: () => void;
}

const QUALITY_OPTIONS: {
  id: GraphicsQuality;
  label: string;
  spec: string;
}[] = [
  { id: 'low', label: 'Low', spec: 'Battery Saver · Smooth FPS · 260m View' },
  { id: 'medium', label: 'Medium', spec: 'Mobile Balanced · Crisp Shadows · 360m View' },
  { id: 'high', label: 'High', spec: 'Sharp Detail · Shadows, Headlights & Rain' },
  { id: 'ultra', label: 'Ultra', spec: 'Max Fidelity · 2048px Shadows & Full Bloom' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  graphicsQuality,
  autoOptimize,
  weatherMode,
  freeLook,
  sensitivity,
  onChangeQuality,
  onToggleAutoOptimize,
  onChangeWeather,
  onToggleFreeLook,
  onChangeSensitivity,
  onResetCamera,
  onClose,
}) => {
  const deviceRec = detectRecommendedGraphics();
  const isUsingRecommended = graphicsQuality === deviceRec.recommended;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0a1120] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Graphics, Weather & Camera
              </h2>
              <p className="text-xs text-slate-400">
                Tune visual fidelity, dynamic weather, and 360° camera controls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {/* Graphics Quality Presets */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <Sparkles className="w-3.5 h-3.5" /> Graphics Quality Preset
              </div>
              <button
                type="button"
                disabled={isUsingRecommended}
                onClick={() => onChangeQuality(deviceRec.recommended)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  isUsingRecommended
                    ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 cursor-default'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
                }`}
              >
                {isUsingRecommended
                  ? `Recommended Active (${deviceRec.recommended.toUpperCase()})`
                  : `Auto-Detect: Apply ${deviceRec.recommended.toUpperCase()}`}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Hardware check: <span className="text-slate-200">{deviceRec.reason}</span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {QUALITY_OPTIONS.map((opt) => {
                const active = graphicsQuality === opt.id;
                const recommended = deviceRec.recommended === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeQuality(opt.id)}
                    className={`rounded-xl border p-3 text-left transition cursor-pointer flex flex-col justify-between ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-[#0f182d] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="font-display text-sm font-bold flex items-center justify-between gap-1">
                        <span>{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                      </div>
                      {recommended && (
                        <div className="mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-emerald-400/20 text-emerald-300 border border-emerald-400/35">
                          Recommended
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                      {opt.spec}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0f182d] px-3.5 py-2.5">
              <div>
                <div className="font-display text-xs font-bold text-white flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-cyan-400" /> Auto-Optimize Performance
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Automatically scales graphics down if frame rate drops on mobile
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleAutoOptimize}
                className={`px-3 py-1 rounded-lg font-display text-xs font-bold shrink-0 cursor-pointer transition ${
                  autoOptimize
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {autoOptimize ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </section>

          {/* Dynamic Weather */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <CloudRain className="w-3.5 h-3.5" /> City Weather
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { id: 'auto', label: 'Auto Cycle', icon: Sparkles },
                  { id: 'clear', label: 'Clear Sky', icon: Sun },
                  { id: 'rain', label: 'Rain & Puddles', icon: CloudRain },
                  { id: 'snow', label: 'Snowfall', icon: Snowflake },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = weatherMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeWeather(item.id)}
                    className={`rounded-xl border px-3 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-[#0f182d] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-cyan-400" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 360 Camera Controls */}
          <section className="space-y-3 rounded-xl border border-slate-800 bg-[#0f182d] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-cyan-400" /> Free-Look Camera Mode
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Hold full manual orbit angle while walking or driving (Shortcut: V)
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleFreeLook}
                className={`px-3.5 py-1.5 rounded-lg font-display text-xs font-bold cursor-pointer ${
                  freeLook
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {freeLook ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Camera Look Sensitivity</span>
                <span className="font-mono-num text-cyan-300 font-bold">
                  {sensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={sensitivity}
                onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Drag right pad or screen to orbit 360°, pinch or scroll wheel to zoom.
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetCamera();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold shrink-0 cursor-pointer"
              >
                Reset Camera
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

