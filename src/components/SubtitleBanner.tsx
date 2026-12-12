import React, { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { voiceEngine } from '../audio/voiceEngine';
import { SubtitlePayload } from '../types/game';

export const SubtitleBanner: React.FC = () => {
  const [subtitle, setSubtitle] = useState<SubtitlePayload | null>(null);

  useEffect(() => {
    return voiceEngine.subscribeSubtitles((sub) => {
      setSubtitle(sub);
    });
  }, []);

  if (!subtitle) return null;

  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-36 sm:bottom-28 z-40 w-[92%] max-w-xl pointer-events-none">
      <div className="rounded-xl bg-[#070d1b]/95 border border-slate-700/90 px-4 py-2.5 shadow-2xl">
        <div className="flex items-center gap-1.5 text-[11px] font-display font-bold mb-0.5">
          <Volume2 className="w-3.5 h-3.5 shrink-0" style={{ color: subtitle.accent }} />
          <span style={{ color: subtitle.accent }}>{subtitle.speaker}</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-100 leading-snug">{subtitle.text}</p>
      </div>
    </div>
  );
};
