import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Footprints,
  GraduationCap,
  HelpCircle,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { voiceEngine } from '../audio/voiceEngine';
import { ACADEMY_CHAPTERS, ACADEMY_INSTRUCTOR, tBi } from '../data/academyData';
import { AcademyDemoController, AcademyDemoSnapshot } from '../three/academyDemoBuilder';
import { AcademyChapterId, AcademyProgress, InputState, VoiceLanguage } from '../types/game';

interface AcademyModalProps {
  academyProgress: AcademyProgress;
  voiceLang: VoiceLanguage;
  voiceMuted: boolean;
  demoController: AcademyDemoController | null;
  inputRef: React.MutableRefObject<InputState>;
  isSeated: boolean;
  onChangeLang: (lang: VoiceLanguage) => void;
  onToggleVoiceMuted: () => void;
  onFocusChange: (
    chapterId: AcademyChapterId,
    focusMode: 'lecture' | 'lab' | 'quiz',
    segmentIdx: number,
    lang: VoiceLanguage
  ) => void;
  onTap3DViewport: (clientX: number, clientY: number) => void;
  onStandUpAndWalk: () => void;
  onResetClassroomCamera: () => void;
  onCompletePractical: (chapterId: AcademyChapterId) => void;
  onCompleteQuiz: (chapterId: AcademyChapterId, score: number, total: number) => void;
  onClose: () => void;
}

type OverlayMode = 'classroom' | 'quiz' | 'certificate';

export const AcademyModal: React.FC<AcademyModalProps> = ({
  academyProgress,
  voiceLang,
  voiceMuted,
  demoController,
  inputRef,
  isSeated,
  onChangeLang,
  onToggleVoiceMuted,
  onFocusChange,
  onTap3DViewport,
  onStandUpAndWalk,
  onResetClassroomCamera,
  onCompletePractical,
  onCompleteQuiz,
  onClose,
}) => {
  const [chapterId, setChapterId] = useState<AcademyChapterId>('optimum');
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('classroom');
  const [segmentIdx, setSegmentIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [introHeardByChapter, setIntroHeardByChapter] = useState<
    Partial<Record<AcademyChapterId, boolean>>
  >({});

  // Quiz state
  const [qIdx, setQIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Live 3D Demo state synchronized from AcademyDemoController
  const [demoSnapshot, setDemoSnapshot] = useState<AcademyDemoSnapshot | null>(() =>
    demoController ? demoController.getSnapshot() : null
  );

  const chapter = useMemo(
    () => ACADEMY_CHAPTERS.find((c) => c.id === chapterId) ?? ACADEMY_CHAPTERS[0],
    [chapterId]
  );
  const currentSegment = chapter.segments[segmentIdx] ?? chapter.segments[0];

  const isPlayingRef = useRef(isPlaying);
  const isPausedRef = useRef(isPaused);
  const lastSpokenSegRef = useRef(0);
  isPlayingRef.current = isPlaying;
  isPausedRef.current = isPaused;

  // Touch / Mouse 3D Camera Orbit & Pinch Zoom state inside classroom
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number; dist: number; wasPinch: boolean }>({
    x: 0,
    y: 0,
    dist: 0,
    wasPinch: false,
  });
  const lastPinchDistRef = useRef<number | null>(null);

  // Keep 3D camera, teacher focus, smart board, and 3D demo stage synced
  useEffect(() => {
    const focusMode =
      overlayMode === 'quiz'
        ? 'quiz'
        : currentSegment.teacherFocus === 'demo'
        ? 'lab'
        : 'lecture';
    onFocusChange(chapterId, focusMode, segmentIdx, voiceLang);
  }, [chapterId, overlayMode, segmentIdx, voiceLang, currentSegment.teacherFocus, onFocusChange]);

  // Subscribe to 3D demo state changes
  useEffect(() => {
    if (!demoController) return;
    setDemoSnapshot(demoController.getSnapshot());
    const unsub = demoController.subscribe(() => {
      const snap = demoController.getSnapshot();
      setDemoSnapshot(snap);
      if (snap.completed) {
        onCompletePractical(snap.chapterId);
      }
    });
    return unsub;
  }, [demoController, onCompletePractical]);

  const speakSegment = useCallback(
    (targetChapterId: AcademyChapterId, segIndex: number, langOverride?: VoiceLanguage) => {
      const targetChapter =
        ACADEMY_CHAPTERS.find((c) => c.id === targetChapterId) ?? ACADEMY_CHAPTERS[0];
      const activeLang = langOverride ?? voiceLang;
      const seg = targetChapter.segments[segIndex];
      if (!seg) {
        setIsPlaying(false);
        setIsPaused(false);
        return;
      }

      lastSpokenSegRef.current = segIndex;
      setSegmentIdx(segIndex);
      setIsPlaying(true);
      setIsPaused(false);

      const text = tBi(seg.narration, activeLang);
      voiceEngine.speakAcademySegment(
        ACADEMY_INSTRUCTOR.name,
        text,
        targetChapter.accentColor,
        activeLang,
        () => {
          if (segIndex === 0) {
            setIntroHeardByChapter((prev) =>
              prev[targetChapterId] ? prev : { ...prev, [targetChapterId]: true }
            );
          }
          if (!isPlayingRef.current || isPausedRef.current) return;
          const nextIdx = segIndex + 1;
          if (nextIdx < targetChapter.segments.length) {
            speakSegment(targetChapterId, nextIdx, activeLang);
          } else {
            setIsPlaying(false);
            setIsPaused(false);
          }
        }
      );
    },
    [voiceLang]
  );

  // Automatically start Prof. Muriel Médard's live 3D class when player sits down / enters classroom
  useEffect(() => {
    speakSegment('optimum', 0, voiceLang);
    return () => {
      voiceEngine.stopSpeaking();
      voiceEngine.clearSubtitle();
    };
    // Run only on classroom mount/unmount; chapter & language switches explicitly trigger speech
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectChapter = (nextId: AcademyChapterId) => {
    voiceEngine.stopSpeaking();
    setChapterId(nextId);
    setOverlayMode('classroom');
    setQIdx(0);
    setSelectedChoice(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
    speakSegment(nextId, 0, voiceLang);
  };

  const handlePlayPause = () => {
    if (isPlaying && !isPaused) {
      voiceEngine.pauseAcademySpeech();
      setIsPaused(true);
    } else if (isPaused) {
      voiceEngine.resumeAcademySpeech();
      setIsPaused(false);
      setIsPlaying(true);
    } else {
      speakSegment(chapterId, segmentIdx, voiceLang);
    }
  };

  const handleRepeatLast = () => {
    const repeated = voiceEngine.repeatLastAcademySpeech();
    if (repeated) {
      setIsPlaying(true);
      setIsPaused(false);
    } else {
      speakSegment(chapterId, lastSpokenSegRef.current, voiceLang);
    }
  };

  const handleReplayLesson = () => {
    voiceEngine.stopSpeaking();
    speakSegment(chapterId, 0, voiceLang);
  };

  const handleContinueLesson = () => {
    const nextIdx = segmentIdx + 1;
    if (nextIdx < chapter.segments.length) {
      setIntroHeardByChapter((prev) =>
        prev[chapterId] ? prev : { ...prev, [chapterId]: true }
      );
      speakSegment(chapterId, nextIdx, voiceLang);
    } else {
      voiceEngine.stopSpeaking();
      setIsPlaying(false);
      setIsPaused(false);
      setOverlayMode('quiz');
    }
  };

  const handleLanguageSwitch = (nextLang: VoiceLanguage) => {
    onChangeLang(nextLang);
    voiceEngine.setLanguage(nextLang);
    if (overlayMode === 'classroom') {
      speakSegment(chapterId, segmentIdx, nextLang);
    }
  };

  const handleQuizAnswer = (choiceIndex: number) => {
    if (selectedChoice !== null) return;
    setSelectedChoice(choiceIndex);
    const q = chapter.quiz[qIdx];
    if (choiceIndex === q.correctIndex) {
      setQuizCorrectCount((c) => c + 1);
    }
  };

  const handleQuizNext = () => {
    if (qIdx + 1 < chapter.quiz.length) {
      setQIdx((i) => i + 1);
      setSelectedChoice(null);
    } else {
      setQuizFinished(true);
      onCompleteQuiz(chapter.id, quizCorrectCount, chapter.quiz.length);
    }
  };

  const handleQuizRetry = () => {
    setQIdx(0);
    setSelectedChoice(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (overlayMode !== 'classroom') return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 1) {
      dragStartRef.current = { x: e.clientX, y: e.clientY, dist: 0, wasPinch: false };
      lastPinchDistRef.current = null;
    } else if (activePointersRef.current.size === 2) {
      dragStartRef.current.wasPinch = true;
      const pts = Array.from(activePointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (overlayMode !== 'classroom') return;
    const prev = activePointersRef.current.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDistRef.current !== null) {
        const delta = lastPinchDistRef.current - dist;
        inputRef.current.cameraZoomDelta += delta * 0.015;
      }
      lastPinchDistRef.current = dist;
    } else if (activePointersRef.current.size === 1) {
      dragStartRef.current.dist += Math.hypot(dx, dy);
      inputRef.current.cameraYawDelta += dx * 0.0048;
      inputRef.current.cameraPitchDelta += dy * 0.0038;
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const hadSingle = activePointersRef.current.size === 1;
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
    if (
      overlayMode === 'classroom' &&
      hadSingle &&
      !dragStartRef.current.wasPinch &&
      dragStartRef.current.dist < 8 &&
      (segmentIdx >= 1 || Boolean(introHeardByChapter[chapterId]))
    ) {
      onTap3DViewport(e.clientX, e.clientY);
    }
  };

  const completedCount = academyProgress.completedChapters.length;
  const chapterDone = academyProgress.completedChapters.includes(chapter.id);
  const savedQuizScore = academyProgress.quizScores[chapter.id];
  const currentQ = chapter.quiz[qIdx];
  const isPracticalUnlocked = segmentIdx >= 1 || Boolean(introHeardByChapter[chapterId]);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-none select-none game-no-browser-menu"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* COMPACT TOP CLASSROOM HEADER BAR (Zero Logos) */}
      <div className="pointer-events-auto bg-[#060d1e]/92 border-b border-slate-700/80 px-2.5 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center border border-cyan-400/50 bg-cyan-500/15">
            <GraduationCap className="w-4 h-4 text-cyan-300" />
          </div>
          <div>
            <div className="font-display text-xs sm:text-sm font-bold text-white leading-tight">
              OPTIMUM ACADEMY
            </div>
            <div className="text-[10px] text-slate-400">
              {completedCount}/6 Chapters · {academyProgress.academyXp} XP
            </div>
          </div>
        </div>

        {/* 6 Exact Technology Chapter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5">
          {ACADEMY_CHAPTERS.map((ch) => {
            const active = ch.id === chapterId && overlayMode !== 'certificate';
            const done = academyProgress.completedChapters.includes(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelectChapter(ch.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-display font-bold border transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-900/55 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
                style={active ? { borderColor: ch.accentColor, color: ch.accentColor } : undefined}
              >
                {done && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                <span>{ch.heading}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls: EN/HI, Voice Mute, Quiz, Certificate, Stand Up & Walk, Leave */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => handleLanguageSwitch('en')}
              className={`px-2 py-1 rounded-md cursor-pointer ${
                voiceLang === 'en' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => handleLanguageSwitch('hi')}
              className={`px-2 py-1 rounded-md cursor-pointer ${
                voiceLang === 'hi' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              HI
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleVoiceMuted}
            title={voiceMuted ? 'Unmute Teacher Voice' : 'Mute Teacher Voice'}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
          >
            {voiceMuted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (overlayMode === 'quiz') {
                setOverlayMode('classroom');
              } else {
                voiceEngine.stopSpeaking();
                setIsPlaying(false);
                setIsPaused(false);
                setOverlayMode('quiz');
              }
            }}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
              overlayMode === 'quiz'
                ? 'bg-amber-400 text-slate-950 border-white'
                : 'bg-slate-900 text-amber-300 border-amber-400/50 hover:border-amber-300'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Quiz {savedQuizScore !== undefined ? `${savedQuizScore}/5` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (overlayMode === 'certificate') {
                setOverlayMode('classroom');
              } else {
                voiceEngine.stopSpeaking();
                setIsPlaying(false);
                setIsPaused(false);
                setOverlayMode('certificate');
              }
            }}
            className={`px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
              overlayMode === 'certificate'
                ? 'bg-amber-400 text-slate-950 border-white'
                : academyProgress.certificateUnlocked
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/70'
                : 'bg-slate-900 text-slate-300 border-slate-700'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Certificate</span>
          </button>

          {isSeated && (
            <button
              type="button"
              onClick={() => {
                voiceEngine.stopSpeaking();
                onStandUpAndWalk();
              }}
              title="Stand up from desk and walk closer to Prof. Muriel Médard & Smart Board"
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-400/50 text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>Walk Closer</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              voiceEngine.stopSpeaking();
              onClose();
            }}
            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Leave</span>
          </button>
        </div>
      </div>

      {/* UNOBSTRUCTED 3D CLASSROOM VIEWPORT (Rotate, Pitch, Pinch/Wheel Zoom + Tap 3D Objects) */}
      <div
        className="flex-1 min-h-0 relative pointer-events-auto touch-none"
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        onWheel={(e) => {
          if (overlayMode === 'classroom') {
            inputRef.current.cameraZoomDelta += e.deltaY * 0.008;
          }
        }}
      >
        {/* Subtle Corner Classroom Camera Utilities */}
        {overlayMode === 'classroom' && (
          <div
            className="absolute top-2.5 right-2.5 flex items-center gap-1 pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                inputRef.current.cameraZoomDelta -= 0.7;
              }}
              title="Zoom In"
              className="p-1.5 rounded-lg bg-[#060d1e]/85 border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                inputRef.current.cameraZoomDelta += 0.7;
              }}
              title="Zoom Out"
              className="p-1.5 rounded-lg bg-[#060d1e]/85 border border-slate-700 text-slate-200 hover:border-cyan-400 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetClassroomCamera}
              title="Reset Over-the-Shoulder View"
              className="px-2 py-1 rounded-lg bg-[#060d1e]/85 border border-slate-700 text-[10px] font-bold text-cyan-200 hover:border-cyan-400 cursor-pointer"
            >
              Cam Reset
            </button>
          </div>
        )}

        {/* OPTIONAL QUIZ MODAL (Only visible when user clicks Quiz button) */}
        {overlayMode === 'quiz' && (
          <div
            className="absolute inset-0 flex items-center justify-center p-3 bg-[#050a18]/80 pointer-events-auto overflow-y-auto"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-xl rounded-2xl border border-amber-400/50 bg-[#081227] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-700/80 pb-2">
                <div>
                  <div className="font-display text-sm font-bold text-white">
                    {chapter.heading} · Chapter Quiz
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Pass with 4/5 to complete {chapter.heading} ({chapter.xpReward} XP)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlayMode('classroom')}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  Back to Class
                </button>
              </div>

              {quizFinished ? (
                <div className="space-y-3 py-2">
                  <div className="font-display text-lg font-bold text-white">
                    Score: {quizCorrectCount} / {chapter.quiz.length}
                  </div>
                  <p className="text-xs text-slate-300">
                    {quizCorrectCount >= 4
                      ? `Excellent! "${chapter.badgeName}" recorded (+${chapter.xpReward} XP).`
                      : 'Score at least 4 out of 5 to earn the chapter completion badge.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleQuizRetry}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Retry Quiz
                    </button>
                    {quizCorrectCount >= 4 && (
                      <button
                        type="button"
                        onClick={() => {
                          const idx = ACADEMY_CHAPTERS.findIndex((c) => c.id === chapter.id);
                          const next = ACADEMY_CHAPTERS[idx + 1];
                          if (next) {
                            handleSelectChapter(next.id);
                          } else {
                            setOverlayMode('certificate');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold cursor-pointer"
                      >
                        {ACADEMY_CHAPTERS[ACADEMY_CHAPTERS.length - 1].id === chapter.id
                          ? 'View Certificate'
                          : 'Next Chapter'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-amber-300">
                      Question {qIdx + 1} / {chapter.quiz.length}
                    </span>
                    <span className="text-slate-400">Score: {quizCorrectCount}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {tBi(currentQ.question, voiceLang)}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {currentQ.choices.map((ch, idx) => {
                      const answered = selectedChoice !== null;
                      const isCorrect = idx === currentQ.correctIndex;
                      const isPicked = idx === selectedChoice;
                      let cls =
                        'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-cyan-400';
                      if (answered) {
                        if (isCorrect) {
                          cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-100';
                        } else if (isPicked) {
                          cls = 'border-rose-400 bg-rose-500/20 text-rose-100';
                        } else {
                          cls = 'border-slate-800 bg-slate-900/40 text-slate-400';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={answered}
                          onClick={() => handleQuizAnswer(idx)}
                          className={`text-left px-3 py-2 rounded-lg border text-xs transition cursor-pointer ${cls}`}
                        >
                          <span className="font-mono-num font-bold mr-1.5">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {tBi(ch, voiceLang)}
                        </button>
                      );
                    })}
                  </div>
                  {selectedChoice !== null && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/70">
                      <div className="text-xs text-cyan-200 flex-1">
                        {tBi(currentQ.explanation, voiceLang)}
                      </div>
                      <button
                        type="button"
                        onClick={handleQuizNext}
                        className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold cursor-pointer"
                      >
                        {qIdx + 1 < chapter.quiz.length ? 'Next Question' : 'Finish Quiz'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* OPTIONAL CERTIFICATE OVERLAY */}
        {overlayMode === 'certificate' && (
          <div
            className="absolute inset-0 flex items-center justify-center p-3 bg-[#050a18]/85 pointer-events-auto overflow-y-auto"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-xl rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-[#091228] via-[#0d1834] to-[#081022] p-5 text-center shadow-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-amber-300 font-display text-xs font-bold tracking-widest uppercase">
                <Award className="w-4 h-4" />
                OPTIMUM ACADEMY CERTIFICATE
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                {academyProgress.certificateUnlocked
                  ? 'Certificate of Completion'
                  : 'Curriculum Progress Overview'}
              </h2>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                {academyProgress.certificateUnlocked
                  ? 'Awarded for completing all six conceptual technology chapters, live 3D demonstrations, and chapter quizzes at Optimum Academy.'
                  : `Complete all 6 chapters (${completedCount}/6 finished) to unlock your Optimum Academy Certificate.`}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-left pt-1">
                {ACADEMY_CHAPTERS.map((ch) => {
                  const done = academyProgress.completedChapters.includes(ch.id);
                  const bestScore = academyProgress.quizScores[ch.id];
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-lg border p-2 text-xs ${
                        done
                          ? 'border-emerald-400/60 bg-emerald-500/10'
                          : 'border-slate-700 bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-white">
                        <span>{ch.heading}</span>
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                      <div className="text-[10px] text-slate-300 mt-0.5 truncate">
                        {ch.badgeName}
                      </div>
                      <div className="text-[10px] text-cyan-300 mt-0.5">
                        Quiz: {bestScore !== undefined ? `${bestScore}/5` : 'Pending'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-700/70 text-[11px] text-slate-300">
                <span>Instructor: {ACADEMY_INSTRUCTOR.name}</span>
                <span>
                  Academy XP: <strong className="text-cyan-300">{academyProgress.academyXp}</strong>
                </span>
                <span>
                  {academyProgress.certificateIssuedAt
                    ? `Issued: ${academyProgress.certificateIssuedAt}`
                    : `${completedCount}/6 Complete`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setOverlayMode('classroom')}
                className="px-4 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold cursor-pointer"
              >
                Back to Classroom
              </button>
            </div>
          </div>
        )}
      </div>

      {/* COMPACT LIVE SUBTITLE & VOICE TEACHING DOCK (Leaves Center 3D Classroom Unobstructed) */}
      {overlayMode === 'classroom' && (
        <div className="pointer-events-none px-2.5 sm:px-4 pb-2.5">
          <div className="pointer-events-auto max-w-3xl mx-auto rounded-xl bg-[#060d1e]/90 border border-slate-700/85 px-3 py-2 shadow-2xl space-y-1.5">
            {/* Teacher Header + Live Synchronized Subtitle Line */}
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="font-display font-bold shrink-0"
                  style={{ color: chapter.accentColor }}
                >
                  {ACADEMY_INSTRUCTOR.name}
                </span>
                <span className="text-slate-400 truncate">
                  · {chapter.heading} ({segmentIdx + 1}/{chapter.segments.length}):{' '}
                  {tBi(currentSegment.title, voiceLang)}
                </span>
                {chapterDone && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
              </div>
              {demoSnapshot && (
                <span className="text-[10px] text-cyan-300/90 hidden sm:inline truncate max-w-[230px]">
                  3D Demo: {voiceLang === 'hi' ? demoSnapshot.statusHi : demoSnapshot.statusEn}
                </span>
              )}
            </div>

            <p className="text-xs sm:text-[13px] text-slate-100 leading-snug">
              {tBi(currentSegment.narration, voiceLang)}
            </p>

            {/* Compact Playback & Interactive 3D Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => speakSegment(chapterId, Math.max(0, segmentIdx - 1), voiceLang)}
                  disabled={segmentIdx === 0}
                  title="Previous Step"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handlePlayPause}
                  className={`px-3 py-1 rounded-lg font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    isPlaying && !isPaused
                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                  }`}
                >
                  {isPlaying && !isPaused ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isPaused ? 'Resume' : 'Play'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReplayLesson}
                  title="Replay Chapter Lesson"
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Replay</span>
                </button>

                <button
                  type="button"
                  onClick={handleRepeatLast}
                  title="Repeat Current Explanation"
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span className="hidden sm:inline">Repeat</span>
                </button>

                <button
                  type="button"
                  onClick={handleContinueLesson}
                  className="px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>
                    {segmentIdx >= chapter.segments.length - 1 ? 'Continue · Quiz' : 'Continue'}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Compact 3D Stage Step Indicators + Manual 3D Trigger Shortcuts */}
              <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                {!isPracticalUnlocked ? (
                  <span className="px-2 py-1 rounded-md text-[10px] font-semibold border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 whitespace-nowrap">
                    {voiceLang === 'hi'
                      ? 'प्रैक्टिकल डेमो के लिए व्याख्या सुनें या Continue दबाएँ'
                      : 'Hear explanation first, then start 3D practical demo'}
                  </span>
                ) : (
                  demoSnapshot?.actions.slice(0, 3).map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => demoController?.triggerAction(act.id)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold border whitespace-nowrap cursor-pointer ${
                        act.done
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                          : 'bg-slate-800/90 hover:bg-slate-700 border-slate-600 text-slate-200'
                      }`}
                    >
                      {voiceLang === 'hi' ? act.labelHi : act.labelEn}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
