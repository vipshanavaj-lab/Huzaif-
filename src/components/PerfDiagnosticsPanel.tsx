import React, { useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { GameEngine } from '../three/GameEngine';
import { PerfDiagnostics } from '../types/game';

interface PerfDiagnosticsPanelProps {
  engineRef: React.MutableRefObject<GameEngine | null>;
}

interface LongTaskStats {
  count: number;
  lastMs: number;
  maxMs: number;
}

interface MemoryPerf {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

const DEFAULT_DIAGNOSTICS: PerfDiagnostics = {
  fps: 60,
  frameTimeMs: 16.6,
  maxSpikeMs: 0,
  physicsMs: 0,
  aiTrafficMs: 0,
  renderMs: 0,
  miscMs: 0,
  drawCalls: 0,
  triangles: 0,
  programs: 0,
};

export const PerfDiagnosticsPanel: React.FC<PerfDiagnosticsPanelProps> = ({ engineRef }) => {
  const [expanded, setExpanded] = useState(false);
  const [diag, setDiag] = useState<PerfDiagnostics>(DEFAULT_DIAGNOSTICS);
  const [longTasks, setLongTasks] = useState<LongTaskStats>({
    count: 0,
    lastMs: 0,
    maxMs: 0,
  });
  const [heapInfo, setHeapInfo] = useState<{ usedMb: number; limitMb: number } | null>(null);

  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return;
    let observer: PerformanceObserver | null = null;
    try {
      const supported = PerformanceObserver.supportedEntryTypes ?? [];
      if (!supported.includes('longtask')) return;
      observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        let added = 0;
        let last = 0;
        let maxInBatch = 0;
        for (let i = 0; i < entries.length; i++) {
          const d = entries[i].duration;
          if (d > 100) {
            added += 1;
            last = d;
            if (d > maxInBatch) maxInBatch = d;
          }
        }
        if (added > 0) {
          setLongTasks((prev) => ({
            count: prev.count + added,
            lastMs: Number(last.toFixed(1)),
            maxMs: Number(Math.max(prev.maxMs, maxInBatch).toFixed(1)),
          }));
        }
      });
      observer.observe({ type: 'longtask', buffered: true });
    } catch {
      // Long Task API unsupported in this browser
    }
    return () => {
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const intervalMs = expanded ? 250 : 500;
    const poll = () => {
      const engine = engineRef.current;
      if (engine) {
        setDiag(engine.getPerfDiagnostics());
      }
      const mem = (performance as unknown as { memory?: MemoryPerf }).memory;
      if (mem && typeof mem.usedJSHeapSize === 'number' && typeof mem.jsHeapSizeLimit === 'number') {
        setHeapInfo({
          usedMb: Math.round(mem.usedJSHeapSize / (1024 * 1024)),
          limitMb: Math.round(mem.jsHeapSizeLimit / (1024 * 1024)),
        });
      }
    };
    poll();
    const id = window.setInterval(poll, intervalMs);
    return () => window.clearInterval(id);
  }, [engineRef, expanded]);

  const handleResetPeaks = (e: React.MouseEvent) => {
    e.stopPropagation();
    engineRef.current?.resetPerfSpikes();
    setLongTasks({ count: 0, lastMs: 0, maxMs: 0 });
    setDiag((prev) => ({ ...prev, maxSpikeMs: 0 }));
  };

  const fpsColor =
    diag.fps >= 45 ? 'text-emerald-400' : diag.fps >= 25 ? 'text-amber-300' : 'text-rose-400';

  return (
    <div
      data-no-cam-drag="true"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed top-2 right-[92px] sm:top-3 sm:right-[124px] z-40 pointer-events-auto flex flex-col items-end select-none"
    >
      <button
        type="button"
        data-testid="perf-diag-toggle"
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((v) => !v);
        }}
        className="flex items-center gap-1.5 rounded-lg bg-[#070d1b]/95 border border-slate-700/85 hover:border-cyan-400 px-2 py-1 text-[11px] font-medium text-slate-100 shadow-lg cursor-pointer whitespace-nowrap shrink-0"
      >
        <Activity className="w-3.5 h-3.5 text-cyan-400 shrink-0 pointer-events-none" />
        <span className="font-display font-bold tracking-wider text-slate-300">PERF</span>
        <span className={`font-mono-num tabular-nums font-bold ${fpsColor}`}>
          {diag.fps} FPS
        </span>
        {expanded ? (
          <ChevronUp className="w-3 h-3 text-slate-400 shrink-0 pointer-events-none" />
        ) : (
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0 pointer-events-none" />
        )}
      </button>

      {expanded && (
        <div
          data-testid="perf-diag-panel"
          className="mt-1.5 w-[264px] max-w-[calc(100vw-16px)] rounded-xl bg-[#070d1b]/96 border border-slate-700/90 p-3 shadow-2xl text-[11px] text-slate-200 tabular-nums"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <span className="font-display text-[11px] font-bold tracking-wider uppercase text-cyan-300">
              Runtime Diagnostics
            </span>
            <button
              type="button"
              data-testid="perf-reset-peaks"
              onClick={handleResetPeaks}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-2.5 h-2.5 pointer-events-none" />
              Reset Peaks
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 py-2 border-b border-slate-800/80 font-mono-num">
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-400">FPS</span>
              <span data-testid="perf-fps" className={`font-bold ${fpsColor}`}>
                {diag.fps}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-400">Frame</span>
              <span data-testid="perf-frametime" className="text-slate-100 font-semibold">
                {diag.frameTimeMs.toFixed(1)} ms
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-400">Max Spike</span>
              <span
                data-testid="perf-max-spike"
                className={
                  diag.maxSpikeMs > 100
                    ? 'text-rose-400 font-bold'
                    : diag.maxSpikeMs > 40
                    ? 'text-amber-300 font-semibold'
                    : 'text-emerald-400 font-semibold'
                }
              >
                {diag.maxSpikeMs.toFixed(1)} ms
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-400">JS Heap</span>
              <span data-testid="perf-heap" className="text-slate-100 font-semibold">
                {heapInfo ? `${heapInfo.usedMb}/${heapInfo.limitMb} MB` : 'N/A'}
              </span>
            </div>
          </div>

          <div className="py-2 border-b border-slate-800/80 space-y-1 font-mono-num">
            <div className="text-[10px] font-display font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Subsystems (ms)
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Physics / Collisions</span>
              <span data-testid="perf-physics" className="text-slate-100">
                {diag.physicsMs.toFixed(2)} ms
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">AI / Traffic / Weather</span>
              <span data-testid="perf-ai-traffic" className="text-slate-100">
                {diag.aiTrafficMs.toFixed(2)} ms
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Render / Composer</span>
              <span data-testid="perf-render" className="text-slate-100">
                {diag.renderMs.toFixed(2)} ms
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Misc / Camera / HUD</span>
              <span data-testid="perf-misc" className="text-slate-100">
                {diag.miscMs.toFixed(2)} ms
              </span>
            </div>
          </div>

          <div className="pt-2 space-y-1 font-mono-num">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Long Tasks &gt;100ms</span>
              <span
                data-testid="perf-longtasks"
                className={longTasks.count > 0 ? 'text-amber-300 font-semibold' : 'text-emerald-400'}
              >
                {longTasks.count} (last {longTasks.lastMs.toFixed(0)} / max {longTasks.maxMs.toFixed(0)} ms)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Draw Calls / Tris</span>
              <span data-testid="perf-drawcalls" className="text-slate-100">
                {diag.drawCalls} / {Math.round(diag.triangles / 1000)}k
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Shader Programs</span>
              <span data-testid="perf-programs" className="text-cyan-300 font-semibold">
                {diag.programs}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
