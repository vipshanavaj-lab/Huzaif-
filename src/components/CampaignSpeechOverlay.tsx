import React from 'react';
import { ChevronRight, Megaphone, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { CampaignSpeechState } from '../types/game';

interface CampaignSpeechOverlayProps {
  speech: CampaignSpeechState;
  voiceMuted: boolean;
  onToggleVoiceMuted: () => void;
  onNextLine: () => void;
  onSkipSpeech: () => void;
}

export const CampaignSpeechOverlay: React.FC<CampaignSpeechOverlayProps> = ({
  speech,
  voiceMuted,
  onToggleVoiceMuted,
  onNextLine,
  onSkipSpeech,
}) => {
  const isLast = speech.lineIndex + 1 >= speech.totalLines;

  return (
    <div className="fixed inset-x-0 bottom-2 sm:bottom-4 z-40 flex justify-center px-3 sm:px-6 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-3xl max-h-[34dvh] flex flex-col rounded-2xl border border-sky-400/50 bg-[#070d1b]/95 shadow-2xl overflow-hidden">
        {/* Progress bar */}
        <div className="h-1.5 w-full bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-purple-400 transition-all duration-300"
            style={{ width: `${Math.round(speech.progress01 * 100)}%` }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-1.5 border-b border-slate-800/80 bg-[#0b152a]/90">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse shrink-0" />
            <Megaphone className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="font-display text-xs sm:text-sm font-bold text-white truncate">
              {speech.speaker}
            </span>
            <span className="hidden sm:inline text-[11px] font-mono-num text-cyan-300/90">
              · OPTIMUM CAMPAIGN LIVE
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono-num text-[11px] font-semibold text-sky-300 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30">
              {speech.lineIndex + 1} / {speech.totalLines}
            </span>

            <button
              type="button"
              onClick={onToggleVoiceMuted}
              aria-label={voiceMuted ? 'Unmute Voice' : 'Mute Voice'}
              className="min-w-[34px] min-h-[34px] px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              {voiceMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-300" />
              )}
            </button>
          </div>
        </div>

        {/* Speech body */}
        <div className="px-3.5 sm:px-5 py-2 sm:py-3 overflow-y-auto">
          <p className="text-xs sm:text-base font-medium leading-relaxed text-slate-100">
            “{speech.text}”
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 pb-2.5 pt-1">
          <span className="text-[10px] sm:text-[11px] text-cyan-300/85 truncate">
            Drag screen to rotate 360° · Pinch / scroll to zoom
          </span>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={onSkipSpeech}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Skip
            </button>

            <button
              type="button"
              onClick={onNextLine}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
            >
              <span>{isLast ? 'Finish' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
