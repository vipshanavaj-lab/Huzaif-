import React, { useEffect, useState } from 'react';
import { ChevronRight, SkipForward } from 'lucide-react';
import { voiceEngine } from '../audio/voiceEngine';
import { OPTIMUM_LOGO_URL } from '../data/gameData';
import { CutscenePayload } from '../types/game';

interface CutsceneDialogueOverlayProps {
  cutscene: CutscenePayload;
  onComplete: () => void;
}

export const CutsceneDialogueOverlay: React.FC<CutsceneDialogueOverlayProps> = ({
  cutscene,
  onComplete,
}) => {
  const [lineIdx, setLineIdx] = useState(0);
  const line = cutscene.lines[lineIdx] ?? cutscene.lines[0];
  const isLast = lineIdx >= cutscene.lines.length - 1;

  useEffect(() => {
    if (line) {
      voiceEngine.speak(
        line.speaker,
        line.text,
        voiceEngine.profileForSpeaker(line.speaker),
        line.accent
      );
    }
    return () => {
      voiceEngine.stopSpeaking();
    };
  }, [cutscene, lineIdx, line]);

  const handleNext = () => {
    if (isLast) {
      voiceEngine.stopSpeaking();
      onComplete();
    } else {
      setLineIdx((i) => i + 1);
    }
  };

  const handleSkip = () => {
    voiceEngine.stopSpeaking();
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between">
      {/* Top Letterbox Bar */}
      <div className="bg-black/92 border-b border-slate-800 px-5 py-3.5 flex items-center justify-between pointer-events-auto">
        <div className="flex items-center gap-3">
          <img
            src={OPTIMUM_LOGO_URL}
            alt="Optimum Logo"
            referrerPolicy="no-referrer"
            className="h-5 w-auto object-contain"
          />
          <div>
            <div className="font-display text-sm sm:text-base font-bold text-white leading-tight">
              {cutscene.title}
            </div>
            <div className="text-[11px] text-cyan-400">{cutscene.subtitle}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" /> Skip
        </button>
      </div>

      {/* Bottom Letterbox Dialogue Box */}
      <div className="bg-black/94 border-t border-slate-800 px-4 sm:px-8 py-4 sm:py-5 pointer-events-auto">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-2 text-xs">
              <span
                className="font-display font-bold text-sm"
                style={{ color: line.accent }}
              >
                {line.speaker}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">{line.role}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono-num text-[11px] text-slate-500">
                {lineIdx + 1}/{cutscene.lines.length}
              </span>
            </div>
            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
              “{line.text}”
            </p>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {isLast ? 'Continue' : 'Next'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
