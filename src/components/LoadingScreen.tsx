import React, { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { MISSIONS, OPTIMUM_LOGO_URL, OPTIMUM_MASCOT_URL } from '../data/gameData';

interface LoadingScreenProps {
  onStart: () => void;
  onOpenLevelSelection?: () => void;
  completedCount: number;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  onStart,
  onOpenLevelSelection,
  completedCount,
}) => {
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setProgress(54), 180),
      window.setTimeout(() => setProgress(86), 360),
      window.setTimeout(() => setProgress(100), 540),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const ready = progress >= 100;

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-[#060a14] text-slate-100 p-2.5 sm:p-4 md:p-6 overflow-y-auto overflow-x-hidden touch-pan-y">
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-slate-800 bg-[#0b1222] p-3.5 sm:p-5 md:p-8 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 md:gap-6 items-center">
        {/* Left: Official Optimum Mascot & Logo Lockup */}
        <div className="md:col-span-5 flex flex-row md:flex-col items-center justify-center gap-3 md:gap-0 rounded-xl bg-[#070b16] border border-slate-800/80 p-2.5 sm:p-3.5 md:p-5 relative overflow-hidden">
          <img
            src={OPTIMUM_MASCOT_URL}
            alt="Optimum Official Mascot"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-24 sm:h-24 md:w-48 md:h-48 object-contain rounded-lg md:rounded-xl shrink-0 md:order-2"
          />
          <div className="flex flex-col items-start md:items-center md:contents min-w-0">
            <img
              src={OPTIMUM_LOGO_URL}
              alt="Optimum Official Logo"
              referrerPolicy="no-referrer"
              className="w-14 h-9 sm:w-20 sm:h-12 md:w-24 md:h-16 object-contain mb-0.5 md:mb-3 md:order-1"
            />
            <div className="mt-0.5 md:mt-3 text-[11px] md:text-xs text-slate-400 tracking-wide md:order-3 leading-snug">
              Official Optimum Character & Brand
            </div>
          </div>
        </div>

        {/* Right: Game Intro & Launch */}
        <div className="md:col-span-7 flex flex-col justify-center space-y-3 sm:space-y-4 md:space-y-5 min-w-0">
          <div className="startup-hero-reveal">
            <div className="inline-flex items-center gap-2 mb-1">
              <span className="text-[10px] sm:text-xs font-medium text-cyan-400 tracking-wider uppercase">
                3D Open-World Mobile Action
              </span>
              <span className="h-1 w-1 rounded-full bg-cyan-400/70" />
              <span className="font-mono-num text-[10px] sm:text-xs font-bold tracking-[0.18em] text-amber-300 uppercase">
                VERSION 3.0
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight leading-tight">
              OPTIMUM WORLD
            </h1>
            <div className="mt-1 inline-flex items-center gap-2 rounded-md border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              <span className="font-display text-xs sm:text-sm font-bold tracking-[0.22em] text-cyan-300">
                VERSION 3.0
              </span>
            </div>
          </div>

          <div className="inline-flex items-center justify-between rounded-lg bg-[#11192e] border border-slate-800 py-2 px-3.5">
            <span className="text-xs text-slate-400">Missions Completed</span>
            <span className="font-mono-num text-sm sm:text-base font-bold text-lime-400">
              {completedCount}/{MISSIONS.length}
            </span>
          </div>

          {/* Loading progress & Enter City / Level Selection CTAs */}
          <div>
            <div className="flex items-center justify-between text-[11px] md:text-xs text-slate-400 mb-1 md:mb-1.5">
              <span>{ready ? 'Metropolis Ready' : 'Streaming 3D Districts...'}</span>
              <span className="font-mono-num text-cyan-400">{progress}%</span>
            </div>
            <div className="w-full h-1.5 md:h-2 rounded-full bg-slate-800 overflow-hidden mb-2 md:mb-4">
              <div
                className="h-full bg-cyan-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onStart}
                disabled={!ready}
                className="flex-1 py-2.5 sm:py-3 md:py-3.5 px-5 md:px-6 rounded-xl font-display text-sm sm:text-base font-bold tracking-wide text-slate-950 bg-cyan-400 hover:bg-cyan-300 active:scale-[0.99] transition cursor-pointer disabled:opacity-50"
              >
                {ready ? 'Enter Optimum City' : 'Loading 3D Engine...'}
              </button>

              {onOpenLevelSelection && (
                <button
                  type="button"
                  onClick={onOpenLevelSelection}
                  disabled={!ready}
                  className="py-2.5 sm:py-3 md:py-3.5 px-4 sm:px-5 rounded-xl font-display text-sm font-bold tracking-wide text-amber-300 bg-[#111b33] hover:bg-[#182546] border border-amber-400/50 active:scale-[0.99] transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
                >
                  <Layers className="w-4 h-4 text-amber-400" />
                  Level Selection
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
