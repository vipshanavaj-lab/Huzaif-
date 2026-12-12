import React from 'react';
import {
  Compass,
  Home,
  Layers,
  Map as MapIcon,
  Palette,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MISSIONS } from '../data/gameData';
import { HudState, MissionId, PlayerProgress } from '../types/game';

interface PauseMenuModalProps {
  hud: HudState;
  progress: PlayerProgress;
  onResume: () => void;
  onReturnToLevelSelection: () => void;
  onRestartCurrentLevel: (id: MissionId) => void;
  onReturnToFreeRoam: () => void;
  onOpenWorldMap: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onReturnToTitleScreen: () => void;
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  hud,
  progress,
  onResume,
  onReturnToLevelSelection,
  onRestartCurrentLevel,
  onReturnToFreeRoam,
  onOpenWorldMap,
  onOpenGarage,
  onOpenSettings,
  onReturnToTitleScreen,
}) => {
  const completedCount = MISSIONS.filter((m) =>
    progress.completedMissions.includes(m.id)
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#081020] text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0b152a]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center">
              <Pause className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white tracking-wide">
                GAME PAUSED
              </h2>
              <p className="text-[11px] text-slate-400">
                {completedCount}/{MISSIONS.length} Levels Done · {hud.currentDistrict}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResume}
            aria-label="Resume Game"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Card */}
        <div className="p-4 sm:p-5 space-y-3">
          <div className="rounded-xl border border-slate-800 bg-[#0e182e] px-3.5 py-2.5 space-y-0.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
              {hud.activeMissionId ? 'Active Level' : 'Current Mode'}
            </div>
            <div className="font-display text-sm font-bold text-white truncate">
              {hud.activeMissionTitle}
            </div>
            <div className="text-xs text-slate-300 truncate">
              {hud.activeObjectiveText}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <Play className="w-4 h-4 fill-current" />
              Resume Game
            </button>

            <button
              type="button"
              onClick={onReturnToLevelSelection}
              className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <Layers className="w-4 h-4" />
              RETURN TO LEVEL SELECTION
            </button>

            {hud.activeMissionId && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onRestartCurrentLevel(hud.activeMissionId!)}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
                  Restart Level
                </button>
                <button
                  type="button"
                  onClick={onReturnToFreeRoam}
                  className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-amber-300" />
                  Exit to Free Roam
                </button>
              </div>
            )}
          </div>

          {/* Secondary Utility Row */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="py-2 px-2.5 rounded-xl bg-[#0e182e] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 text-cyan-400" />
              Map
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="py-2 px-2.5 rounded-xl bg-[#0e182e] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-lime-400" />
              Garage
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2 px-2.5 rounded-xl bg-[#0e182e] hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
              Settings
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnToTitleScreen}
            className="w-full py-2 px-3 rounded-xl bg-transparent hover:bg-slate-800/70 border border-slate-800 text-slate-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 text-slate-400" />
            Return to Main Menu (Saved Progress Kept)
          </button>
        </div>
      </div>
    </div>
  );
};
