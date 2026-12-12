import React from 'react';
import { OPTIMUM_LOGO_URL, OPTIMUM_MASCOT_URL } from '../data/gameData';
import { PlayerProgress } from '../types/game';

interface EndingCinematicProps {
  progress: PlayerProgress;
  onContinueFreeRoam: () => void;
}

export const EndingCinematic: React.FC<EndingCinematicProps> = ({
  progress,
  onContinueFreeRoam,
}) => {
  const subsystems = [
    { name: 'RLNC', color: 'text-cyan-400 border-cyan-500/40' },
    { name: 'mump2p', color: 'text-amber-400 border-amber-500/40' },
    { name: 'DeRAM', color: 'text-emerald-400 border-emerald-500/40' },
    { name: 'DeROM', color: 'text-purple-400 border-purple-500/40' },
    { name: 'Memory Layer', color: 'text-lime-400 border-lime-500/40' },
  ];

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-4 sm:p-8">
      {/* Top Cinematic Banner */}
      <div className="mx-auto max-w-2xl w-full rounded-2xl border border-cyan-400/40 bg-[#070c18]/90 px-6 py-4 text-center shadow-2xl pointer-events-auto">
        <div className="flex items-center justify-center gap-4 mb-2">
          <img
            src={OPTIMUM_LOGO_URL}
            alt="Official Optimum Logo"
            referrerPolicy="no-referrer"
            className="h-10 w-auto object-contain"
          />
          <img
            src={OPTIMUM_MASCOT_URL}
            alt="Optimum Mascot"
            referrerPolicy="no-referrer"
            className="h-11 w-11 rounded-lg object-cover border border-slate-700"
          />
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
          Optimum Network Activated
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          All five technology districts have converged at Optimum Headquarters.
        </p>
      </div>

      {/* Bottom Celebration Summary & Free Roam Action */}
      <div className="mx-auto max-w-2xl w-full rounded-2xl border border-slate-700/80 bg-[#070c18]/90 px-5 py-4 shadow-2xl pointer-events-auto">
        <div className="grid grid-cols-5 gap-2 mb-4">
          {subsystems.map((s) => (
            <div
              key={s.name}
              className={`rounded-lg border bg-[#0d1527] py-1.5 px-1 text-center text-[11px] font-semibold ${s.color}`}
            >
              {s.name}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-5 text-xs text-slate-300">
            <div>
              <span className="text-slate-400">Level </span>
              <span className="font-mono-num font-bold text-white">{progress.level}</span>
            </div>
            <div>
              <span className="text-slate-400">Data Coins </span>
              <span className="font-mono-num font-bold text-amber-400">{progress.coins}</span>
            </div>
            <div>
              <span className="text-slate-400">Badges </span>
              <span className="font-mono-num font-bold text-cyan-400">{progress.badges.length}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onContinueFreeRoam}
            className="px-5 py-2.5 rounded-xl font-display text-sm font-bold bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition cursor-pointer"
          >
            Continue Free Roam
          </button>
        </div>
      </div>
    </div>
  );
};
