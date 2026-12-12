import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Compass,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TheatreHudState } from '../types/game';

interface TheatrePlayerOverlayProps {
  theatre: TheatreHudState;
  isMuted: boolean;
  volume: number;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onStartMovie: () => void;
  onPauseMovie: () => void;
  onResumeMovie: () => void;
  onReplayMovie: () => void;
  onSeekMovie: (timeSec: number) => void;
  onSkipMovie: (deltaSec: number) => void;
  onResetCamera?: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const TheatrePlayerOverlay: React.FC<TheatrePlayerOverlayProps> = ({
  theatre,
  isMuted,
  volume,
  onToggleMute,
  onChangeVolume,
  onStartMovie,
  onPauseMovie,
  onResumeMovie,
  onReplayMovie,
  onSeekMovie,
  onSkipMovie,
  onResetCamera,
}) => {
  const duration = theatre.durationSec > 0 ? theatre.durationSec : 296;
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);
  const [dragSeekTime, setDragSeekTime] = useState(theatre.currentTimeSec);
  const lastLiveSeekCommitRef = useRef(0);

  useEffect(() => {
    if (!isDraggingSeek) {
      setDragSeekTime(Math.max(0, Math.min(duration, theatre.currentTimeSec)));
    }
  }, [theatre.currentTimeSec, duration, isDraggingSeek]);

  const effectiveTime = Math.max(
    0,
    Math.min(duration, isDraggingSeek ? dragSeekTime : theatre.currentTimeSec)
  );
  const pct = duration > 0 ? Math.max(0, Math.min(100, (effectiveTime / duration) * 100)) : 0;
  const effectiveVolume = isMuted ? 0 : Math.max(0, Math.min(1, volume));
  const isPostReaction =
    theatre.phase === 'post_reaction' || (theatre.videoEnded && !theatre.videoPlaying);

  const stopEventPropagation = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const commitSeek = (nextSec: number, force = false) => {
    const clamped = Math.max(0, Math.min(duration, nextSec));
    setDragSeekTime(clamped);
    const now = performance.now();
    if (force || now - lastLiveSeekCommitRef.current >= 70) {
      lastLiveSeekCommitRef.current = now;
      onSeekMovie(clamped);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex justify-center px-2 sm:px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-4">
      <div
        data-no-cam-drag="true"
        onPointerDown={stopEventPropagation}
        onPointerMove={stopEventPropagation}
        onPointerUp={stopEventPropagation}
        onTouchStart={stopEventPropagation}
        onTouchMove={stopEventPropagation}
        className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-cyan-400/50 bg-[#070d1b]/96 px-3 py-2.5 sm:px-4 sm:py-3 shadow-2xl text-slate-100 space-y-2.5 select-none"
      >
        {/* Header: Title + Status + Time Readout + Camera Reset */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Film className="w-4 h-4 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-[10px] sm:text-xs font-bold tracking-[0.14em] uppercase text-cyan-300 truncate">
                LEVEL 03 · OPTIMUM THEATRE
              </div>
              <div className="text-[11px] sm:text-xs text-slate-200 truncate">
                {isPostReaction
                  ? 'Presentation Complete — Flash is speaking'
                  : 'Visit OPTIMUM THEATRE with FLASH'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="font-mono-num text-[11px] sm:text-xs text-cyan-100 tabular-nums bg-slate-900/80 border border-slate-700/80 rounded-lg px-2 py-1">
              {formatTime(effectiveTime)} / {formatTime(duration)}
            </span>
            {onResetCamera && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetCamera();
                }}
                title="Reset Theatre View (C)"
                aria-label="Reset Theatre Camera View"
                className="min-h-[36px] px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[10px] sm:text-[11px] font-semibold text-cyan-300 inline-flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <Compass className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">View</span>
              </button>
            )}
          </div>
        </div>

        {/* Draggable Seek Bar (Desktop + Android Mobile Touch) */}
        <div
          data-no-cam-drag="true"
          onPointerDown={stopEventPropagation}
          onTouchStart={stopEventPropagation}
          className="relative flex items-center h-7 touch-pan-x"
        >
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden pointer-events-none">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-sky-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.85)] pointer-events-none"
            style={{ left: `${pct}%` }}
          />
          <input
            type="range"
            aria-label="Seek Optimum Presentation Timeline"
            min={0}
            max={duration}
            step={0.1}
            value={effectiveTime}
            onPointerDown={(e) => {
              e.stopPropagation();
              setIsDraggingSeek(true);
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              setIsDraggingSeek(true);
            }}
            onChange={(e) => {
              e.stopPropagation();
              const nextVal = Number(e.target.value);
              commitSeek(nextVal, false);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              const nextVal = Number((e.target as HTMLInputElement).value);
              commitSeek(nextVal, true);
              setIsDraggingSeek(false);
            }}
            onPointerCancel={() => {
              setIsDraggingSeek(false);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              const nextVal = Number((e.target as HTMLInputElement).value);
              commitSeek(nextVal, true);
              setIsDraggingSeek(false);
            }}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-pan-x"
          />
        </div>

        {/* Playback, Skip & Volume Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Volume Control */}
          <div
            data-no-cam-drag="true"
            onPointerDown={stopEventPropagation}
            onTouchStart={stopEventPropagation}
            className="flex items-center gap-2 bg-slate-900/75 border border-slate-700/80 rounded-xl px-2 py-1"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
              aria-label={isMuted || effectiveVolume <= 0 ? 'Unmute Theatre Audio' : 'Mute Theatre Audio'}
              title={isMuted || effectiveVolume <= 0 ? 'Unmute Theatre Audio' : 'Mute Theatre Audio'}
              className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer active:scale-95"
            >
              {isMuted || effectiveVolume <= 0.001 ? (
                <VolumeX className="w-4 h-4 text-slate-400" />
              ) : effectiveVolume < 0.5 ? (
                <Volume1 className="w-4 h-4 text-cyan-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-300" />
              )}
            </button>

            <div className="relative flex items-center w-20 sm:w-24 h-7 touch-pan-x">
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden pointer-events-none">
                <div
                  className="h-full bg-cyan-400"
                  style={{ width: `${Math.round(effectiveVolume * 100)}%` }}
                />
              </div>
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-cyan-400 shadow pointer-events-none"
                style={{ left: `${Math.round(effectiveVolume * 100)}%` }}
              />
              <input
                type="range"
                aria-label="Theatre Volume"
                min={0}
                max={1}
                step={0.05}
                value={effectiveVolume}
                onPointerDown={stopEventPropagation}
                onTouchStart={stopEventPropagation}
                onChange={(e) => {
                  e.stopPropagation();
                  onChangeVolume(Number(e.target.value));
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-pan-x"
              />
            </div>

            <span className="font-mono-num text-[10px] text-slate-300 w-8 text-right tabular-nums">
              {Math.round(effectiveVolume * 100)}%
            </span>
          </div>

          {/* Skip -10s / Play-Pause-Resume / Skip +10s / Replay */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 ml-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSkipMovie(-10);
              }}
              aria-label="Go Back 10 Seconds"
              title="Go back 10s"
              className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-display text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
              -10s
            </button>

            {!theatre.videoStarted ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartMovie();
                }}
                className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Play
              </button>
            ) : theatre.videoPlaying ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPauseMovie();
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Pause className="w-4 h-4" />
                Pause
              </button>
            ) : !isPostReaction ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResumeMovie();
                }}
                className="min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume
              </button>
            ) : null}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSkipMovie(10);
              }}
              aria-label="Skip Forward 10 Seconds"
              title="Skip forward 10s"
              className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-display text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer active:scale-95"
            >
              +10s
              <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReplayMovie();
              }}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-display text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-300" />
              Replay
            </button>
          </div>
        </div>

        <div className="text-[10px] sm:text-[11px] text-slate-400 flex items-center justify-between gap-2">
          <span>Drag anywhere above to look 360° around the auditorium · Pinch to zoom</span>
        </div>
      </div>
    </div>
  );
};
