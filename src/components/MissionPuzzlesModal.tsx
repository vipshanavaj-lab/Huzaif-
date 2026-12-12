import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { PuzzleKind } from '../types/game';

interface MissionPuzzlesModalProps {
  puzzle: PuzzleKind;
  onSolved: () => void;
  onClose: () => void;
}

/* -------------------------------------------------------------------------- */
/* 1. RLNC Security Signal Bypass                                             */
/* -------------------------------------------------------------------------- */
const RlncSecurityPuzzle: React.FC<{ onSolved: () => void }> = ({ onSolved }) => {
  const [locked, setLocked] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [vals, setVals] = useState<[number, number, number]>([15, 75, 45]);
  const [msg, setMsg] = useState('Lock each signal bar inside the cyan 38%–62% band.');

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      setVals((prev) => [
        locked[0] ? prev[0] : 50 + Math.sin(t * 2.5) * 44,
        locked[1] ? prev[1] : 50 + Math.sin(t * 3.2 + 1.4) * 44,
        locked[2] ? prev[2] : 50 + Math.sin(t * 3.9 + 2.8) * 44,
      ]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [locked]);

  const handleLock = (idx: 0 | 1 | 2) => {
    if (locked[idx]) return;
    const v = vals[idx];
    if (v >= 36 && v <= 64) {
      soundEngine.playCheckpoint();
      const next: [boolean, boolean, boolean] = [...locked] as [boolean, boolean, boolean];
      next[idx] = true;
      setLocked(next);
      setMsg(`Channel ${idx + 1} locked!`);
      if (next.every(Boolean)) {
        setTimeout(onSolved, 350);
      }
    } else {
      soundEngine.playDamage();
      setMsg(`Channel ${idx + 1} missed (${Math.round(v)}%) — aim for 36%–64%!`);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-300">{msg}</p>
      <div className="space-y-3">
        {[0, 1, 2].map((i) => {
          const idx = i as 0 | 1 | 2;
          const v = vals[idx];
          const inZone = v >= 36 && v <= 64;
          return (
            <div
              key={idx}
              className="rounded-xl border border-slate-800 bg-[#0d1527] p-3 flex items-center gap-3"
            >
              <div className="flex-1">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="font-medium text-slate-200">Signal Bus 0{idx + 1}</span>
                  <span className="font-mono-num text-cyan-400">{Math.round(v)}%</span>
                </div>
                <div className="relative h-4 rounded-full bg-slate-900 border border-slate-700 overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-cyan-500/25 border-x border-cyan-400"
                    style={{ left: '36%', width: '28%' }}
                  />
                  <div
                    className={`absolute top-0.5 bottom-0.5 w-3 rounded-full ${
                      locked[idx]
                        ? 'bg-emerald-400'
                        : inZone
                        ? 'bg-cyan-300'
                        : 'bg-amber-400'
                    }`}
                    style={{ left: `calc(${v}% - 6px)` }}
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={locked[idx]}
                onClick={() => handleLock(idx)}
                className={`px-3.5 py-2 rounded-lg font-display text-xs font-bold cursor-pointer ${
                  locked[idx]
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                }`}
              >
                {locked[idx] ? 'Locked' : 'Lock'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. RLNC Network Coding Reconstruction                                      */
/* -------------------------------------------------------------------------- */
const PACKETS = [
  { id: 'P1', label: 'P1 = A', mask: 0b001 }, // A
  { id: 'P2', label: 'P2 = A ⊕ B', mask: 0b011 }, // A ^ B
  { id: 'P3', label: 'P3 = B ⊕ C', mask: 0b110 }, // B ^ C
  { id: 'P4', label: 'P4 = A ⊕ C', mask: 0b101 }, // A ^ C
];

function decodeMaskLabel(mask: number): string {
  const parts: string[] = [];
  if (mask & 0b001) parts.push('A');
  if (mask & 0b010) parts.push('B');
  if (mask & 0b100) parts.push('C');
  return parts.length === 0 ? '0 (Empty)' : parts.join(' ⊕ ');
}

const RlncCodingPuzzle: React.FC<{ onSolved: () => void }> = ({ onSolved }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [recovered, setRecovered] = useState<{ A: boolean; B: boolean; C: boolean }>({
    A: false,
    B: false,
    C: false,
  });
  const [feedback, setFeedback] = useState(
    'Select coded packets to XOR-combine them and reconstruct missing blocks A, B, and C.'
  );

  const combinedMask = useMemo(() => {
    let m = 0;
    selected.forEach((id) => {
      const p = PACKETS.find((x) => x.id === id);
      if (p) m ^= p.mask;
    });
    return m;
  }, [selected]);

  const togglePacket = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDecode = () => {
    if (combinedMask === 0b001) {
      soundEngine.playCheckpoint();
      const next = { ...recovered, A: true };
      setRecovered(next);
      setSelected([]);
      setFeedback('Block A reconstructed! Keep combining packets for B and C.');
      if (next.A && next.B && next.C) setTimeout(onSolved, 400);
    } else if (combinedMask === 0b010) {
      soundEngine.playCheckpoint();
      const next = { ...recovered, B: true };
      setRecovered(next);
      setSelected([]);
      setFeedback('Block B reconstructed via XOR cancellation (A ⊕ A = 0)!');
      if (next.A && next.B && next.C) setTimeout(onSolved, 400);
    } else if (combinedMask === 0b100) {
      soundEngine.playCheckpoint();
      const next = { ...recovered, C: true };
      setRecovered(next);
      setSelected([]);
      setFeedback('Block C reconstructed! Network coding parity complete.');
      if (next.A && next.B && next.C) setTimeout(onSolved, 400);
    } else {
      soundEngine.playDamage();
      setFeedback(
        `Result is "${decodeMaskLabel(combinedMask)}" — cancel extra terms until only A, B, or C remains!`
      );
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-300">{feedback}</p>

      {/* Target Block Status */}
      <div className="grid grid-cols-3 gap-2">
        {(['A', 'B', 'C'] as const).map((blk) => (
          <div
            key={blk}
            className={`rounded-xl border p-2.5 text-center ${
              recovered[blk]
                ? 'border-emerald-400 bg-emerald-950/40 text-emerald-300'
                : 'border-slate-800 bg-[#0d1527] text-slate-400'
            }`}
          >
            <div className="font-display text-sm font-bold">Block {blk}</div>
            <div className="text-[11px] mt-0.5">
              {recovered[blk] ? 'Reconstructed' : 'Missing'}
            </div>
          </div>
        ))}
      </div>

      {/* Packet Toggles */}
      <div className="grid grid-cols-2 gap-2.5">
        {PACKETS.map((p) => {
          const active = selected.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePacket(p.id)}
              className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                active
                  ? 'border-cyan-400 bg-cyan-950/50 text-white'
                  : 'border-slate-800 bg-[#0d1527] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-mono-num text-xs font-bold text-cyan-400">{p.id}</div>
              <div className="font-mono-num text-sm font-semibold">{p.label}</div>
            </button>
          );
        })}
      </div>

      {/* Decoder Output */}
      <div className="rounded-xl border border-slate-700 bg-[#080e1c] p-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] text-slate-400">Live XOR Output</div>
          <div className="font-mono-num text-base font-bold text-amber-300">
            {decodeMaskLabel(combinedMask)}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDecode}
          className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-bold cursor-pointer"
        >
          Reconstruct
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. DeRAM Memory Resource Allocation Balancer                               */
/* -------------------------------------------------------------------------- */
const DeramAllocationPuzzle: React.FC<{ onSolved: () => void }> = ({ onSolved }) => {
  const [loads, setLoads] = useState<[number, number, number, number]>([92, 84, 16, 20]);
  const [sourceIdx, setSourceIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);

  const isBalanced = loads.every((l) => l >= 40 && l <= 65);

  const handleStationClick = (idx: number) => {
    if (sourceIdx === null) {
      if (loads[idx] < 20) return;
      setSourceIdx(idx);
      return;
    }
    if (sourceIdx === idx) {
      setSourceIdx(null);
      return;
    }
    if (loads[sourceIdx] < 16 || loads[idx] > 84) {
      setSourceIdx(null);
      return;
    }
    const next: [number, number, number, number] = [...loads] as [
      number,
      number,
      number,
      number,
    ];
    next[sourceIdx] -= 16;
    next[idx] += 16;
    setLoads(next);
    setSourceIdx(null);
    setMoves((m) => m + 1);
    soundEngine.playCheckpoint();

    if (next.every((l) => l >= 40 && l <= 65)) {
      setTimeout(onSolved, 420);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span>
          Tap an overloaded station, then tap an underloaded station to transfer{' '}
          <strong className="text-emerald-400">16% RAM</strong>. Target all 4 to{' '}
          <strong className="text-emerald-400">40%–65%</strong>.
        </span>
        <span className="font-mono-num text-slate-400 shrink-0 ml-2">Moves: {moves}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {loads.map((val, idx) => {
          const ok = val >= 40 && val <= 65;
          const high = val > 65;
          const isSrc = sourceIdx === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleStationClick(idx)}
              className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                isSrc
                  ? 'border-cyan-400 bg-cyan-950/40'
                  : ok
                  ? 'border-emerald-500/60 bg-emerald-950/30'
                  : high
                  ? 'border-rose-500/60 bg-rose-950/30'
                  : 'border-slate-700 bg-[#0d1527]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold text-white">Bank 0{idx + 1}</span>
                <span
                  className={`font-mono-num font-bold ${
                    ok ? 'text-emerald-400' : high ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {val}%
                </span>
              </div>
              <div className="mt-2 h-2.5 rounded-full bg-slate-900 overflow-hidden relative">
                <div
                  className="absolute top-0 bottom-0 border-x border-emerald-400/50 bg-emerald-500/15"
                  style={{ left: '40%', width: '25%' }}
                />
                <div
                  className={`h-full transition-all ${
                    ok ? 'bg-emerald-400' : high ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${val}%` }}
                />
              </div>
              <div className="mt-1.5 text-[10px] text-slate-400">
                {isSrc
                  ? 'Selected as source (-16%)'
                  : ok
                  ? 'Balanced'
                  : high
                  ? 'Overload Risk!'
                  : 'Available Capacity'}
              </div>
            </button>
          );
        })}
      </div>

      {isBalanced && (
        <div className="text-center text-xs font-bold text-emerald-400">
          All DeRAM stations balanced!
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. DeROM Cryptographic Vault Access Lock                                   */
/* -------------------------------------------------------------------------- */
const GLYPHS = ['◆', '▲', '⬡', '●', '✦', '▣'];
const TARGET_SEQ = ['⬡', '◆', '✦', '▲'];

const DeromLockPuzzle: React.FC<{ onSolved: () => void }> = ({ onSolved }) => {
  const [entered, setEntered] = useState<string[]>([]);
  const [showKey, setShowKey] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setShowKey(false), 2600);
    return () => clearTimeout(t);
  }, []);

  const handleGlyph = (g: string) => {
    setError(null);
    const nextIdx = entered.length;
    if (g === TARGET_SEQ[nextIdx]) {
      soundEngine.playCheckpoint();
      const next = [...entered, g];
      setEntered(next);
      if (next.length === TARGET_SEQ.length) {
        setTimeout(onSolved, 350);
      }
    } else {
      soundEngine.playDamage();
      setEntered([]);
      setError('Invalid glyph sequence! Tap Re-Scan Key to inspect the cipher.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-300">
          Enter the 4-glyph immutable DeROM Vault key in exact order.
        </p>
        <button
          type="button"
          onClick={() => {
            setShowKey(true);
            window.setTimeout(() => setShowKey(false), 2200);
          }}
          className="px-2.5 py-1 rounded-lg bg-purple-500/20 border border-purple-400/50 text-purple-200 text-[11px] cursor-pointer shrink-0"
        >
          Re-Scan Key
        </button>
      </div>

      {/* Schematic Reveal / Entered Progress */}
      <div className="rounded-xl border border-purple-500/40 bg-[#0d1224] p-3 flex items-center justify-center gap-3">
        {TARGET_SEQ.map((sym, idx) => {
          const unlocked = idx < entered.length;
          return (
            <div
              key={idx}
              className={`w-11 h-11 rounded-lg border flex items-center justify-center text-lg font-bold ${
                unlocked
                  ? 'border-emerald-400 bg-emerald-950/40 text-emerald-300'
                  : showKey
                  ? 'border-purple-400 bg-purple-950/50 text-purple-200'
                  : 'border-slate-700 bg-slate-900 text-slate-500'
              }`}
            >
              {unlocked || showKey ? sym : '?'}
            </div>
          );
        })}
      </div>

      {error && <div className="text-xs text-rose-400">{error}</div>}

      <div className="grid grid-cols-3 gap-2.5">
        {GLYPHS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => handleGlyph(g)}
            className="py-3 rounded-xl border border-slate-700 bg-[#10182d] hover:border-purple-400 text-xl text-white cursor-pointer active:scale-95"
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. DeROM Archive File Search & Integrity Verification                      */
/* -------------------------------------------------------------------------- */
interface ArchiveRecord {
  id: string;
  name: string;
  mode: 'READ-ONLY' | 'MUTABLE';
  expectedHash: string;
  actualHash: string;
  authentic: boolean;
}

const ARCHIVE_FILES: ArchiveRecord[] = [
  {
    id: 'f1',
    name: 'GENESIS_LEDGER_01.rom',
    mode: 'READ-ONLY',
    expectedHash: '0x9F4A',
    actualHash: '0x9F4A',
    authentic: true,
  },
  {
    id: 'f2',
    name: 'CORRUPT_SHADOW_02.tmp',
    mode: 'MUTABLE',
    expectedHash: '0x3B12',
    actualHash: '0x3B12',
    authentic: false,
  },
  {
    id: 'f3',
    name: 'CONSENSUS_ROOT_03.rom',
    mode: 'READ-ONLY',
    expectedHash: '0x7C8E',
    actualHash: '0x7C8E',
    authentic: true,
  },
  {
    id: 'f4',
    name: 'SPOOFED_INDEX_04.rom',
    mode: 'READ-ONLY',
    expectedHash: '0x4D21',
    actualHash: '0xBAD9',
    authentic: false,
  },
  {
    id: 'f5',
    name: 'CHECKPOINT_SEAL_05.rom',
    mode: 'READ-ONLY',
    expectedHash: '0xE501',
    actualHash: '0xE501',
    authentic: true,
  },
  {
    id: 'f6',
    name: 'INJECTED_PATCH_06.rom',
    mode: 'MUTABLE',
    expectedHash: '0x11AA',
    actualHash: '0xFF00',
    authentic: false,
  },
];

const DeromFilesPuzzle: React.FC<{ onSolved: () => void }> = ({ onSolved }) => {
  const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const toggle = (id: string) => {
    setErr(null);
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleVerify = () => {
    const validIds = ARCHIVE_FILES.filter((f) => f.authentic).map((f) => f.id);
    const exactMatch =
      picked.length === validIds.length && validIds.every((id) => picked.includes(id));

    if (exactMatch) {
      soundEngine.playCheckpoint();
      onSolved();
    } else {
      soundEngine.playDamage();
      setErr(
        'Integrity check failed! Select ONLY files that are READ-ONLY AND have matching Expected/Actual hashes.'
      );
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-300">
        Identify and select the <strong className="text-purple-300">3 authentic files</strong>{' '}
        (must be <span className="text-emerald-400">READ-ONLY</span> with matching hash checksums).
      </p>

      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
        {ARCHIVE_FILES.map((f) => {
          const isSel = picked.includes(f.id);
          const hashOk = f.expectedHash === f.actualHash;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => toggle(f.id)}
              className={`w-full rounded-xl border px-3 py-2 text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                isSel
                  ? 'border-purple-400 bg-purple-950/40'
                  : 'border-slate-800 bg-[#0d1527] hover:border-slate-600'
              }`}
            >
              <div className="min-w-0">
                <div className="font-mono-num text-xs font-bold text-white truncate">
                  {f.name}
                </div>
                <div className="text-[11px] font-mono-num text-slate-400">
                  Mode:{' '}
                  <span className={f.mode === 'READ-ONLY' ? 'text-emerald-400' : 'text-rose-400'}>
                    {f.mode}
                  </span>{' '}
                  · Exp {f.expectedHash} / Got{' '}
                  <span className={hashOk ? 'text-cyan-300' : 'text-rose-400'}>
                    {f.actualHash}
                  </span>
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                  isSel ? 'bg-purple-400 border-purple-200 text-slate-950' : 'border-slate-600'
                }`}
              >
                {isSel && <CheckCircle2 className="w-3.5 h-3.5" />}
              </div>
            </button>
          );
        })}
      </div>

      {err && <div className="text-xs text-rose-400">{err}</div>}

      <button
        type="button"
        onClick={handleVerify}
        className="w-full py-2.5 rounded-xl bg-purple-400 hover:bg-purple-300 text-slate-950 font-display text-xs font-bold cursor-pointer"
      >
        Verify & Extract Selected ({picked.length}/3)
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Memory Layer Multi-Stage Matrix Puzzle                                  */
/* -------------------------------------------------------------------------- */
// Directions bitmask: 1=North, 2=East, 4=South, 8=West
type TileKind = 'straight' | 'elbow';

interface MatrixTile {
  kind: TileKind;
  rot: number; // 0..3
}

function getTileOpenings(tile: MatrixTile): number {
  const base = tile.kind === 'straight' ? [1, 4] : [1, 2]; // straight N-S, elbow N-E
  let mask = 0;
  base.forEach((dir) => {
    let d = dir;
    for (let r = 0; r < tile.rot; r++) {
      d = d === 8 ? 1 : d * 2;
    }
    mask |= d;
  });
  return mask;
}

const INITIAL_GRID: MatrixTile[] = [
  { kind: 'elbow', rot: 0 }, // (0,0) needs East or South (from West input)
  { kind: 'straight', rot: 0 },
  { kind: 'elbow', rot: 1 },
  { kind: 'elbow', rot: 2 },
  { kind: 'elbow', rot: 0 },
  { kind: 'straight', rot: 1 },
  { kind: 'straight', rot: 0 },
  { kind: 'elbow', rot: 1 },
  { kind: 'elbow', rot: 2 }, // (2,2) outputs East to Core
];

function computeConnectedSet(grid: MatrixTile[]): Set<number> {
  const visited = new Set<number>();
  // Input enters tile 0 from West (8)
  if (!(getTileOpenings(grid[0]) & 8)) return visited;

  const queue = [0];
  visited.add(0);
  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    const open = getTileOpenings(grid[idx]);

    const neighbors: Array<{ nr: number; nc: number; outDir: number; inDir: number }> = [
      { nr: r - 1, nc: c, outDir: 1, inDir: 4 },
      { nr: r, nc: c + 1, outDir: 2, inDir: 8 },
      { nr: r + 1, nc: c, outDir: 4, inDir: 1 },
      { nr: r, nc: c - 1, outDir: 8, inDir: 2 },
    ];

    neighbors.forEach(({ nr, nc, outDir, inDir }) => {
      if (nr < 0 || nr > 2 || nc < 0 || nc > 2) return;
      const nIdx = nr * 3 + nc;
      if (visited.has(nIdx)) return;
      if ((open & outDir) && (getTileOpenings(grid[nIdx]) & inDir)) {
        visited.add(nIdx);
        queue.push(nIdx);
      }
    });
  }
  return visited;
}

const SUBSYSTEM_ORDER = ['RLNC', 'mump2p', 'DeRAM', 'DeROM', 'Memory Layer'];

const MemoryMatrixPuzzle: React.FC<{ onSolved: () => void }> = ({ onSolved }) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [grid, setGrid] = useState<MatrixTile[]>(INITIAL_GRID);
  const [phaseIdx, setPhaseIdx] = useState(0);

  const connected = useMemo(() => computeConnectedSet(grid), [grid]);
  const stage1Complete = connected.has(8) && Boolean(getTileOpenings(grid[8]) & 2);

  const rotateTile = (idx: number) => {
    soundEngine.playDoorToggle();
    setGrid((prev) =>
      prev.map((t, i) => (i === idx ? { ...t, rot: (t.rot + 1) % 4 } : t))
    );
  };

  useEffect(() => {
    if (stage === 1 && stage1Complete) {
      soundEngine.playCheckpoint();
      const t = window.setTimeout(() => setStage(2), 450);
      return () => clearTimeout(t);
    }
  }, [stage, stage1Complete]);

  const handleSubsystemTap = (name: string) => {
    if (name === SUBSYSTEM_ORDER[phaseIdx]) {
      soundEngine.playCheckpoint();
      const next = phaseIdx + 1;
      setPhaseIdx(next);
      if (next >= SUBSYSTEM_ORDER.length) {
        setTimeout(onSolved, 380);
      }
    } else {
      soundEngine.playDamage();
      setPhaseIdx(0);
    }
  };

  if (stage === 1) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>
            Stage 1/2: Tap conduit tiles to route power from{' '}
            <strong className="text-lime-400">IN (Top-Left)</strong> to{' '}
            <strong className="text-cyan-400">CORE (Bottom-Right)</strong>.
          </span>
        </div>

        <div className="flex items-center justify-center gap-3">
          <span className="text-[11px] font-mono-num text-lime-400">IN →</span>
          <div className="grid grid-cols-3 gap-2">
            {grid.map((tile, idx) => {
              const lit = connected.has(idx);
              const open = getTileOpenings(tile);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => rotateTile(idx)}
                  className={`relative w-16 h-16 rounded-xl border transition cursor-pointer ${
                    lit
                      ? 'border-lime-400 bg-lime-950/40'
                      : 'border-slate-700 bg-[#0d1527] hover:border-slate-500'
                  }`}
                >
                  {/* Center node */}
                  <div
                    className={`absolute left-1/2 top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      lit ? 'bg-lime-400' : 'bg-slate-400'
                    }`}
                  />
                  {/* Arms */}
                  {(open & 1) !== 0 && (
                    <div
                      className={`absolute left-1/2 top-0 h-1/2 w-2 -translate-x-1/2 ${
                        lit ? 'bg-lime-400' : 'bg-slate-400'
                      }`}
                    />
                  )}
                  {(open & 2) !== 0 && (
                    <div
                      className={`absolute top-1/2 right-0 w-1/2 h-2 -translate-y-1/2 ${
                        lit ? 'bg-lime-400' : 'bg-slate-400'
                      }`}
                    />
                  )}
                  {(open & 4) !== 0 && (
                    <div
                      className={`absolute left-1/2 bottom-0 h-1/2 w-2 -translate-x-1/2 ${
                        lit ? 'bg-lime-400' : 'bg-slate-400'
                      }`}
                    />
                  )}
                  {(open & 8) !== 0 && (
                    <div
                      className={`absolute top-1/2 left-0 w-1/2 h-2 -translate-y-1/2 ${
                        lit ? 'bg-lime-400' : 'bg-slate-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-mono-num text-cyan-400">→ CORE</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-300">
        Stage 2/2: Power routed! Now synchronize all 5 Optimum subsystems in order:{' '}
        <strong className="text-lime-400">
          RLNC → mump2p → DeRAM → DeROM → Memory Layer
        </strong>
        .
      </p>

      <div className="flex flex-wrap gap-2 justify-center">
        {['DeROM', 'RLNC', 'Memory Layer', 'DeRAM', 'mump2p'].map((name) => {
          const orderPos = SUBSYSTEM_ORDER.indexOf(name);
          const done = orderPos < phaseIdx;
          return (
            <button
              key={name}
              type="button"
              disabled={done}
              onClick={() => handleSubsystemTap(name)}
              className={`px-3.5 py-2.5 rounded-xl font-display text-xs font-bold border transition cursor-pointer ${
                done
                  ? 'border-emerald-400 bg-emerald-950/50 text-emerald-300'
                  : 'border-slate-700 bg-[#0d1527] hover:border-lime-400 text-white'
              }`}
            >
              {done ? `✓ ${name}` : name}
            </button>
          );
        })}
      </div>

      <div className="text-center text-[11px] font-mono-num text-cyan-400">
        Next Link: {SUBSYSTEM_ORDER[phaseIdx] ?? 'Complete!'} ({phaseIdx}/5)
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal Wrapper                                                              */
/* -------------------------------------------------------------------------- */
const PUZZLE_META: Record<
  PuzzleKind,
  { title: string; subtitle: string; icon: React.ReactNode }
> = {
  rlnc_security: {
    title: 'RLNC Lab Security Terminal',
    subtitle: 'Signal Alignment Bypass',
    icon: <Unlock className="w-5 h-5 text-cyan-400" />,
  },
  rlnc_coding: {
    title: 'RLNC Packet Decoder',
    subtitle: 'Linear Network Coding Reconstruction',
    icon: <Cpu className="w-5 h-5 text-cyan-400" />,
  },
  deram_allocation: {
    title: 'DeRAM Memory Allocation Console',
    subtitle: 'Buffer Load Balancing',
    icon: <Database className="w-5 h-5 text-emerald-400" />,
  },
  derom_lock: {
    title: 'DeROM Vault Access Lock',
    subtitle: 'Cryptographic Key Sequence',
    icon: <Lock className="w-5 h-5 text-purple-400" />,
  },
  derom_files: {
    title: 'DeROM Archive Integrity Scanner',
    subtitle: 'Verify Read-Only Stored Records',
    icon: <ShieldCheck className="w-5 h-5 text-purple-400" />,
  },
  memory_matrix: {
    title: 'Memory Layer Nexus Matrix',
    subtitle: 'Multi-Stage Network Restoration',
    icon: <Sparkles className="w-5 h-5 text-lime-400" />,
  },
};

export const MissionPuzzlesModal: React.FC<MissionPuzzlesModalProps> = ({
  puzzle,
  onSolved,
  onClose,
}) => {
  const meta = PUZZLE_META[puzzle];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#091020] p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            {meta.icon}
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                {meta.title}
              </h2>
              <div className="text-[11px] text-slate-400">{meta.subtitle}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {puzzle === 'rlnc_security' && <RlncSecurityPuzzle onSolved={onSolved} />}
        {puzzle === 'rlnc_coding' && <RlncCodingPuzzle onSolved={onSolved} />}
        {puzzle === 'deram_allocation' && <DeramAllocationPuzzle onSolved={onSolved} />}
        {puzzle === 'derom_lock' && <DeromLockPuzzle onSolved={onSolved} />}
        {puzzle === 'derom_files' && <DeromFilesPuzzle onSolved={onSolved} />}
        {puzzle === 'memory_matrix' && <MemoryMatrixPuzzle onSolved={onSolved} />}
      </div>
    </div>
  );
};
