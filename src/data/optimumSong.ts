import { DanceMoveId } from '../types/game';

export type SongSectionId = 'INTRO' | 'VERSE 1' | 'PRE-CHORUS' | 'CHORUS' | 'DROP' | 'OUTRO';

export interface DanceMoveMeta {
  id: Exclude<DanceMoveId, 'none'>;
  name: string;
  tag: string;
  accentColor: string;
}

export const DANCE_MOVES: DanceMoveMeta[] = [
  { id: 'edm', name: 'EDM Dance', tag: 'Rave Jump & Fist Pump', accentColor: '#22d3ee' },
  { id: 'freestyle', name: 'Freestyle', tag: 'Fluid Wave & Groove', accentColor: '#c084fc' },
  { id: 'robot', name: 'Robot Dance', tag: 'Servo Beat Lock', accentColor: '#38bdf8' },
  { id: 'hiphop', name: 'Hip-Hop', tag: 'Deep Bounce & Swagger', accentColor: '#f59e0b' },
  { id: 'party', name: 'Party Dance', tag: 'Side-Step & Cheer', accentColor: '#ec4899' },
];

export interface SongLyricCue {
  startSec: number;
  endSec: number;
  section: SongSectionId;
  line: string;
  energy: number; // 0..1 visual festival intensity
}

export const OPTIMUM_SONG_BPM = 126;
export const OPTIMUM_SONG_DURATION_SEC = (56 * 4 * 60) / OPTIMUM_SONG_BPM; // 106.6667s
export const OPTIMUM_SONG_TITLE = 'OPTIMUM — BEYOND THE NETWORK';
export const OPTIMUM_SONG_URL = '/audio/optimum-beyond-the-network.mp3';

const BEAT = 60 / OPTIMUM_SONG_BPM;

export const OPTIMUM_SONG_LYRICS: SongLyricCue[] = [
  // [Intro]
  { startSec: 0, endSec: 7.9 * BEAT, section: 'INTRO', line: 'Are you ready?', energy: 0.45 },
  { startSec: 15.8 * BEAT, endSec: 23.8 * BEAT, section: 'INTRO', line: 'Feel the energy', energy: 0.58 },
  { startSec: 23.8 * BEAT, endSec: 31.8 * BEAT, section: 'INTRO', line: 'This is Optimum!', energy: 0.72 },
  // [Verse 1]
  { startSec: 31.8 * BEAT, endSec: 39.8 * BEAT, section: 'VERSE 1', line: 'We move together, we rise as one', energy: 0.66 },
  { startSec: 39.8 * BEAT, endSec: 47.8 * BEAT, section: 'VERSE 1', line: 'Connecting the world, the future has begun', energy: 0.7 },
  { startSec: 47.8 * BEAT, endSec: 55.8 * BEAT, section: 'VERSE 1', line: 'Faster and stronger, breaking every wall', energy: 0.74 },
  { startSec: 55.8 * BEAT, endSec: 63.8 * BEAT, section: 'VERSE 1', line: "Optimum is here, we're answering the call", energy: 0.78 },
  // [Pre-Chorus]
  { startSec: 65.5 * BEAT, endSec: 79.5 * BEAT, section: 'PRE-CHORUS', line: 'Feel the power, feel the flow', energy: 0.84 },
  { startSec: 79.5 * BEAT, endSec: 95.8 * BEAT, section: 'PRE-CHORUS', line: "There's no limit where we go", energy: 0.92 },
  // [Chorus]
  { startSec: 95.8 * BEAT, endSec: 103.8 * BEAT, section: 'CHORUS', line: 'Move it up, let the network flow', energy: 0.95 },
  { startSec: 103.8 * BEAT, endSec: 111.8 * BEAT, section: 'CHORUS', line: 'Feel the rhythm, let the whole world know', energy: 0.95 },
  { startSec: 111.8 * BEAT, endSec: 119.8 * BEAT, section: 'CHORUS', line: "Optimum, Optimum, we're taking control", energy: 0.98 },
  { startSec: 119.8 * BEAT, endSec: 127.8 * BEAT, section: 'CHORUS', line: 'One network, one vision, one global soul', energy: 1.0 },
  // [Drop]
  { startSec: 127.8 * BEAT, endSec: 135.8 * BEAT, section: 'DROP', line: 'OPTIMUM!', energy: 1.0 },
  { startSec: 135.8 * BEAT, endSec: 143.8 * BEAT, section: 'DROP', line: 'Move it faster!', energy: 1.0 },
  { startSec: 143.8 * BEAT, endSec: 151.8 * BEAT, section: 'DROP', line: 'OPTIMUM!', energy: 1.0 },
  { startSec: 151.8 * BEAT, endSec: 159.8 * BEAT, section: 'DROP', line: 'Take it higher!', energy: 1.0 },
  { startSec: 159.8 * BEAT, endSec: 167.8 * BEAT, section: 'DROP', line: 'OPTIMUM!', energy: 1.0 },
  { startSec: 167.8 * BEAT, endSec: 175.8 * BEAT, section: 'DROP', line: 'Move it faster!', energy: 1.0 },
  { startSec: 175.8 * BEAT, endSec: 183.8 * BEAT, section: 'DROP', line: 'OPTIMUM!', energy: 1.0 },
  { startSec: 183.8 * BEAT, endSec: 191.8 * BEAT, section: 'DROP', line: 'Take it higher!', energy: 1.0 },
  // [Outro]
  { startSec: 193.5 * BEAT, endSec: 205.5 * BEAT, section: 'OUTRO', line: 'One network, one vision', energy: 0.72 },
  { startSec: 205.5 * BEAT, endSec: OPTIMUM_SONG_DURATION_SEC, section: 'OUTRO', line: 'Welcome to Optimum!', energy: 0.65 },
];

export const OPTIMUM_SONG_FULL_TEXT = `[Intro]
Are you ready?
Feel the energy
This is Optimum!

[Verse 1]
We move together, we rise as one
Connecting the world, the future has begun
Faster and stronger, breaking every wall
Optimum is here, we're answering the call

[Pre-Chorus]
Feel the power, feel the flow
There's no limit where we go

[Chorus]
Move it up, let the network flow
Feel the rhythm, let the whole world know
Optimum, Optimum, we're taking control
One network, one vision, one global soul

[Drop]
OPTIMUM!
Move it faster!
OPTIMUM!
Take it higher!

[Outro]
One network, one vision
Welcome to Optimum!`;

export function getLyricStateAtTime(timeSec: number): SongLyricCue {
  const dur = OPTIMUM_SONG_DURATION_SEC;
  const wrapped = ((timeSec % dur) + dur) % dur;
  for (let i = OPTIMUM_SONG_LYRICS.length - 1; i >= 0; i--) {
    const cue = OPTIMUM_SONG_LYRICS[i];
    if (wrapped >= cue.startSec) {
      return cue;
    }
  }
  return OPTIMUM_SONG_LYRICS[0];
}
