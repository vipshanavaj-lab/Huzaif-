import React, { useEffect, useState } from 'react';
import {
  Languages,
  Mic,
  MicOff,
  Music,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GuideCommandResult, MicPermissionState, voiceEngine } from '../audio/voiceEngine';
import { OPTIMUM_LOGO_URL } from '../data/gameData';
import { VoiceLanguage } from '../types/game';

interface OptimumGuidePanelProps {
  lang: VoiceLanguage;
  voiceMuted: boolean;
  musicEnabled: boolean;
  lastTranscript: string;
  lastReply: string;
  onChangeLang: (lang: VoiceLanguage) => void;
  onToggleVoiceMuted: () => void;
  onToggleMusic: () => void;
  onRawCommand: (raw: string) => void;
  onClose: () => void;
}

const QUICK_COMMANDS: Array<{ labelEn: string; labelHi: string; query: string }> = [
  { labelEn: 'Hey Optimum', labelHi: 'हे ऑप्टिमम', query: 'Hey Optimum' },
  { labelEn: 'Open map', labelHi: 'मैप खोलो', query: 'Open map' },
  { labelEn: 'Start mission', labelHi: 'मिशन शुरू करो', query: 'Start mission' },
  { labelEn: 'Show missions', labelHi: 'मिशन दिखाओ', query: 'Show missions' },
  { labelEn: 'Enter vehicle', labelHi: 'गाड़ी में बैठो', query: 'Enter vehicle' },
  { labelEn: 'Where is my next objective?', labelHi: 'मेरा अगला लक्ष्य कहाँ है?', query: 'Where is my next objective?' },
  { labelEn: 'Explain RLNC', labelHi: 'RLNC समझाओ', query: 'Explain RLNC' },
  { labelEn: 'Explain mump2p', labelHi: 'mump2p समझाओ', query: 'Explain mump2p' },
  { labelEn: 'Explain DeRAM', labelHi: 'DeRAM समझाओ', query: 'Explain DeRAM' },
  { labelEn: 'Explain DeROM', labelHi: 'DeROM समझाओ', query: 'Explain DeROM' },
  { labelEn: 'Explain Memory Layer', labelHi: 'Memory Layer समझाओ', query: 'Explain Memory Layer' },
];

export const OptimumGuidePanel: React.FC<OptimumGuidePanelProps> = ({
  lang,
  voiceMuted,
  musicEnabled,
  lastTranscript,
  lastReply,
  onChangeLang,
  onToggleVoiceMuted,
  onToggleMusic,
  onRawCommand,
  onClose,
}) => {
  const [listening, setListening] = useState(false);
  const [permission, setPermission] = useState<MicPermissionState>('prompt');
  const [micError, setMicError] = useState<string | null>(null);
  const [textCmd, setTextCmd] = useState('');

  useEffect(() => {
    const support = voiceEngine.getMicPermissionSupport();
    if (!support.supportedRecognition && !support.supportedMedia) {
      setPermission('unsupported');
    }
    return () => {
      voiceEngine.stopListening();
    };
  }, []);

  const handleMicTap = () => {
    if (listening) {
      voiceEngine.stopListening();
      setListening(false);
      return;
    }
    setMicError(null);
    setListening(true);
    voiceEngine.listenPushToTalk({
      onPermissionChange: (state) => setPermission(state),
      onTranscript: (text) => {
        onRawCommand(text);
      },
      onError: (msg) => {
        setMicError(msg);
      },
      onDone: () => {
        setListening(false);
      },
    });
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textCmd.trim();
    if (!trimmed) return;
    setTextCmd('');
    onRawCommand(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-xl rounded-2xl bg-[#0b1326] border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#070d1b]">
          <div className="flex items-center gap-2.5">
            <img
              src={OPTIMUM_LOGO_URL}
              alt="Optimum"
              referrerPolicy="no-referrer"
              className="h-4 w-auto object-contain"
            />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-white leading-tight">
                {lang === 'hi' ? 'ऑप्टिमम वॉयस गाइड' : 'Optimum Voice Guide'}
              </h2>
              <p className="text-[11px] text-cyan-400">
                {lang === 'hi'
                  ? 'अंग्रेज़ी और हिंदी वॉयस कमांड समर्थित'
                  : 'Push-to-Talk Assistant · English & Hindi'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Audio & Language Toolbar */}
        <div className="px-4 py-2.5 bg-[#091022] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Languages className="w-4 h-4 text-cyan-400" />
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                lang === 'en'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('hi')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                lang === 'hi'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              हिंदी (Hindi)
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleVoiceMuted}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                voiceMuted
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}
            >
              {voiceMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {voiceMuted ? 'Voice Off' : 'Voice On'}
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                musicEnabled
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              {musicEnabled ? 'Music On' : 'Music Off'}
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-4 overflow-y-auto space-y-3.5">
          {/* Push-to-Talk Mic Card */}
          <div className="rounded-xl bg-[#070d1b] border border-slate-800 p-3.5 flex flex-col sm:flex-row items-center gap-3">
            <button
              type="button"
              onClick={handleMicTap}
              className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer shadow-lg ${
                listening
                  ? 'bg-rose-500 text-white ring-4 ring-rose-500/30'
                  : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
              }`}
            >
              {permission === 'denied' ? (
                <MicOff className="w-6 h-6" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </button>

            <div className="flex-1 text-center sm:text-left">
              <div className="font-display text-sm font-bold text-white">
                {listening
                  ? lang === 'hi'
                    ? 'सुन रहा हूँ... कमांड बोलें'
                    : 'Listening... Speak a command'
                  : lang === 'hi'
                  ? 'बोलने के लिए माइक दबाएँ (Push-to-Talk)'
                  : 'Tap Mic to Speak a Command'}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {lang === 'hi'
                  ? 'अनुमति मिलने पर एक कमांड सुनता है और तुरंत बंद हो जाता है।'
                  : 'Single-command capture on tap only (no background recording).'}
              </p>
              {micError && <p className="text-[11px] text-amber-300 mt-1">{micError}</p>}
            </div>
          </div>

          {/* Last Transcript & Optimum Guide Reply */}
          {(lastTranscript || lastReply) && (
            <div className="rounded-xl bg-[#070d1b] border border-slate-800 p-3 space-y-1.5">
              {lastTranscript && (
                <div className="text-xs text-slate-400">
                  <span className="text-slate-500 font-semibold">You: </span>
                  “{lastTranscript}”
                </div>
              )}
              {lastReply && (
                <div className="text-xs sm:text-sm text-cyan-100 leading-relaxed">
                  <span className="text-cyan-400 font-display font-bold">Optimum Guide: </span>
                  {lastReply}
                </div>
              )}
            </div>
          )}

          {/* Type Command Input */}
          <form onSubmit={handleSubmitText} className="flex gap-2">
            <input
              type="text"
              value={textCmd}
              onChange={(e) => setTextCmd(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'कमांड लिखें (जैसे: Open map, Explain RLNC)...'
                  : 'Type a command (e.g., Open map, Explain RLNC)...'
              }
              className="flex-1 rounded-xl bg-[#070d1b] border border-slate-700 focus:border-cyan-400 outline-none px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Ask
            </button>
          </form>

          {/* Clickable Quick Voice Command Chips */}
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              {lang === 'hi' ? 'त्वरित वॉयस कमांड' : 'Quick Voice Commands'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd.query}
                  type="button"
                  onClick={() => onRawCommand(cmd.query)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 hover:border-cyan-400 text-xs text-slate-100 cursor-pointer transition"
                >
                  {lang === 'hi' ? cmd.labelHi : cmd.labelEn}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export type { GuideCommandResult };
