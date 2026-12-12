import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { MISSIONS } from '../data/gameData';
import { MissionId } from '../types/game';

interface MissionFailModalProps {
  missionId: MissionId;
  reason: string;
  onRetry: (id: MissionId) => void;
  onReturnFreeRoam: () => void;
}

export const MissionFailModal: React.FC<MissionFailModalProps> = ({
  missionId,
  reason,
  onRetry,
  onReturnFreeRoam,
}) => {
  const mission = MISSIONS.find((m) => m.id === missionId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-[#0b101d] p-6 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center gap-3 text-rose-400">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <div>
            <div className="font-mono-num text-xs font-bold uppercase tracking-wider">
              Mission Failed
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              {mission?.title ?? 'Mission Aborted'}
            </h2>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{reason}</p>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onReturnFreeRoam}
            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-display text-xs font-bold cursor-pointer"
          >
            Free Roam
          </button>
          <button
            type="button"
            onClick={() => onRetry(missionId)}
            className="flex-1 py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry Mission
          </button>
        </div>
      </div>
    </div>
  );
};
