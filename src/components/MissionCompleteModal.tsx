import React from 'react';
import { Award, CheckCircle2, Coins, KeyRound, Layers, Sparkles } from 'lucide-react';
import { isMissionUnlocked, MISSIONS, OPTIMUM_LOGO_URL } from '../data/gameData';
import { MissionDefinition, MissionId, PlayerProgress } from '../types/game';

interface MissionCompleteModalProps {
  mission: MissionDefinition;
  isReplay: boolean;
  progress: PlayerProgress;
  onContinue: () => void;
  onStartNextMission: (id: MissionId) => void;
  onOpenLevelSelection: () => void;
}

export const MissionCompleteModal: React.FC<MissionCompleteModalProps> = ({
  mission,
  isReplay,
  progress,
  onContinue,
  onStartNextMission,
  onOpenLevelSelection,
}) => {
  const nextMission = MISSIONS.find(
    (m) =>
      m.number > mission.number &&
      !progress.completedMissions.includes(m.id) &&
      isMissionUnlocked(m.id, progress)
  ) ?? MISSIONS.find(
    (m) => !progress.completedMissions.includes(m.id) && isMissionUnlocked(m.id, progress)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-2xl border border-cyan-400/50 bg-[#091020] p-6 text-slate-100 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <img
            src={OPTIMUM_LOGO_URL}
            alt="Optimum Logo"
            referrerPolicy="no-referrer"
            className="h-7 w-auto object-contain"
          />
          <span
            className="font-mono-num text-xs font-bold"
            style={{ color: mission.accentColor }}
          >
            {mission.id === 'm3_theatre'
              ? isReplay
                ? 'OPTIMUM THEATRE – REPLAY COMPLETE'
                : 'OPTIMUM THEATRE – MISSION COMPLETE'
              : isReplay
              ? `LEVEL 0${mission.number} REPLAY COMPLETE`
              : `LEVEL 0${mission.number} COMPLETE`}
          </span>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {mission.title}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            {mission.id === 'm3_theatre'
              ? 'Visit OPTIMUM THEATRE with FLASH completed alongside Flash.'
              : `${mission.districtName} stabilized and synchronized with Optimum.`}
          </p>
        </div>

        {isReplay ? (
          <div className="rounded-xl bg-[#0f1930] border border-emerald-500/40 px-4 py-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Replay Complete — Saved Progress Preserved
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              First-time completion rewards for this level were already claimed. Your XP, badges, unlocks, and unlocked levels remain safely saved.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl bg-[#0f1930] border border-slate-800 p-3">
                <Sparkles className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
                <div className="font-mono-num text-base font-bold text-white">
                  +{mission.rewards.xp}
                </div>
                <div className="text-[11px] text-slate-400">Optimum XP</div>
              </div>
              <div className="rounded-xl bg-[#0f1930] border border-slate-800 p-3">
                <Coins className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                <div className="font-mono-num text-base font-bold text-white">
                  +{mission.rewards.coins}
                </div>
                <div className="text-[11px] text-slate-400">Data Coins</div>
              </div>
              <div className="rounded-xl bg-[#0f1930] border border-slate-800 p-3">
                <KeyRound className="w-4 h-4 text-lime-400 mx-auto mb-1" />
                <div className="font-mono-num text-base font-bold text-white">
                  +{mission.rewards.memoryKeys}
                </div>
                <div className="text-[11px] text-slate-400">Memory Keys</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#0f1930] border border-slate-800 px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
              <Award className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Badge Earned: <strong className="text-white">{mission.rewards.badgeName}</strong>
                {mission.rewards.unlockVehicle && ` · Unlocked Vehicle`}
                {mission.rewards.unlockOutfit && ` · Unlocked Mascot Outfit`}
              </span>
            </div>
          </>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onContinue}
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-display text-xs font-bold cursor-pointer"
            >
              Continue Exploring
            </button>
            {nextMission && (
              <button
                type="button"
                onClick={() => onStartNextMission(nextMission.id)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold cursor-pointer"
              >
                Next: Level 0{nextMission.number}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenLevelSelection}
            className="w-full py-2.5 px-4 rounded-xl bg-[#111d36] hover:bg-[#162647] border border-amber-400/40 text-amber-300 font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Level Selection
          </button>
        </div>
      </div>
    </div>
  );
};
