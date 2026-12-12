import React from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  Play,
  RotateCcw,
  User,
  X,
} from 'lucide-react';
import {
  computeUnlockedMissions,
  getMissionUnlockRequirement,
  MISSIONS,
} from '../data/gameData';
import { HudState, MissionId, PlayerProgress } from '../types/game';

interface LevelSelectionModalProps {
  progress: PlayerProgress;
  hud: HudState;
  onSelectLevel: (id: MissionId) => void;
  onReturnToGame: () => void;
}

export const LevelSelectionModal: React.FC<LevelSelectionModalProps> = ({
  progress,
  hud,
  onSelectLevel,
  onReturnToGame,
}) => {
  const unlockedMissions = computeUnlockedMissions(
    progress.completedMissions,
    progress.unlockedMissions
  );
  const completedCount = MISSIONS.filter((m) =>
    progress.completedMissions.includes(m.id)
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-cyan-500/40 bg-[#081020] text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 bg-[#0b152a]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-wide truncate">
                FREE LEVEL SELECTION
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {completedCount}/{MISSIONS.length} Levels Completed · Select any unlocked level in any order
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onReturnToGame}
            aria-label="Close Level Selection"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Levels Grid/List */}
        <div className="flex-1 overflow-y-auto touch-pan-y p-3.5 sm:p-5 space-y-3">
          {MISSIONS.map((m) => {
            const completed = progress.completedMissions.includes(m.id);
            const unlocked = unlockedMissions.includes(m.id);
            const isActive = hud.activeMissionId === m.id;
            const reqText = getMissionUnlockRequirement(m.id);

            return (
              <div
                key={m.id}
                className={`rounded-xl border p-3.5 sm:p-4 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${
                  !unlocked
                    ? 'border-slate-800/80 bg-[#0a101e]/80 opacity-80'
                    : isActive
                    ? 'border-cyan-400 bg-[#10203d]'
                    : completed
                    ? 'border-emerald-500/35 bg-[#0c1a2e]'
                    : 'border-slate-700/90 bg-[#0e172c] hover:border-cyan-400/60'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs">
                    <span
                      className="font-mono-num font-bold tracking-wider"
                      style={{ color: unlocked ? m.accentColor : '#64748b' }}
                    >
                      LEVEL 0{m.number}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-300 font-medium">{m.districtName}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="inline-flex items-center gap-1 text-cyan-300/90">
                      <User className="w-3 h-3" /> {m.npcName}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                        <Play className="w-3 h-3 fill-current" /> In Progress
                      </span>
                    ) : completed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                      </span>
                    ) : unlocked ? (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                        Unlocked · Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400 font-semibold">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-base sm:text-lg font-bold text-white leading-snug">
                    {m.title}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {m.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px]">
                    {completed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300/90">
                        <Award className="w-3.5 h-3.5" />
                        First-time rewards claimed ({m.rewards.badgeName} Badge) · Replay anytime
                      </span>
                    ) : unlocked ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Award className="w-3.5 h-3.5" />
                        Rewards: +{m.rewards.xp} XP · +{m.rewards.coins} Coins · {m.rewards.badgeName} Badge
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Lock className="w-3 h-3 text-amber-400/80" />
                        Unlock Requirement: {reqText}
                      </span>
                    )}
                    {m.timeLimitSec && (
                      <span className="inline-flex items-center gap-1 text-slate-400 font-mono-num">
                        <Clock className="w-3 h-3" /> {m.timeLimitSec}s Timed
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-stretch sm:items-end justify-end gap-2 shrink-0">
                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectLevel(m.id)}
                      className={`w-full sm:w-auto min-w-[144px] py-2.5 px-4 rounded-xl font-display text-xs font-bold tracking-wide inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition ${
                        isActive
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                          : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-lg shadow-cyan-500/15'
                      }`}
                    >
                      {completed && !isActive ? (
                        <RotateCcw className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current" />
                      )}
                      SELECT LEVEL
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full sm:w-auto min-w-[144px] py-2.5 px-4 rounded-xl font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 bg-slate-800/90 border border-slate-700 text-slate-400 cursor-not-allowed"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      LOCKED
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-800 bg-[#0b152a] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300 font-mono-num">
            LVL {progress.level} · {progress.xp} XP · {progress.coins} Coins ·{' '}
            <span className="text-cyan-300">Progress Auto-Saved</span>
          </div>
          <button
            type="button"
            onClick={onReturnToGame}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Game
          </button>
        </div>
      </div>
    </div>
  );
};
