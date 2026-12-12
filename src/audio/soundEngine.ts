class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private ducked = false;
  private theatreFocusActive = false;

  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private cityGain: GainNode | null = null;
  private cityNoiseStarted = false;

  private musicGain: GainNode | null = null;
  private musicInterval: number | null = null;
  private musicStep = 0;

  // Optimum Nightclub Festival Anthem Audio Controller
  private clubActive = false;
  private clubMusicPlaying = true;
  private clubMusicVolume = 0.78;
  private clubGain: GainNode | null = null;
  private clubAnalyser: AnalyserNode | null = null;
  private clubFreqData: Uint8Array<ArrayBuffer> | null = null;
  private clubAudioEl: HTMLAudioElement | null = null;
  private clubAudioSource: MediaElementAudioSourceNode | null = null;
  private clubObjectUrl: string | null = null;
  private clubTrackName = 'OPTIMUM — BEYOND THE NETWORK (126 BPM)';
  private clubTrackUrl = '/audio/optimum-beyond-the-network.mp3';
  private clubUsingOfficialDefault = true;
  private clubBassSmooth = 0.25;
  private clubTargetSyncSec: number | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && !this.musicInterval) {
      this.startMusicLoop();
    }
    if (this.clubActive) {
      this.ensureClubAudioElement();
      this.syncMusicMix();
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(m ? 0 : 0.85, now, 0.05);
      }
      if (m && this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      }
      if (m && this.cityGain) {
        this.cityGain.gain.setTargetAtTime(0, now, 0.05);
      }
      if (this.clubGain) {
        const targetClub =
          !m && this.clubActive && this.clubMusicPlaying ? this.clubMusicVolume : 0;
        this.clubGain.gain.setTargetAtTime(targetClub, now, 0.08);
      }
    }
    if (this.clubAudioEl) {
      this.clubAudioEl.muted = m;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    this.syncMusicMix();
    if (enabled && !this.muted && this.ctx && !this.musicInterval) {
      this.startMusicLoop();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setVoiceDucking(speaking: boolean) {
    this.ducked = speaking;
    this.syncMusicMix();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.cityGain && !this.muted) {
      const base = this.clubActive ? 0.004 : speaking ? 0.008 : 0.022;
      this.cityGain.gain.setTargetAtTime(base, now, 0.12);
    }
  }

  private ensureClubAudioElement() {
    if (typeof Audio === 'undefined') return;
    if (!this.clubAudioEl) {
      this.clubAudioEl = new Audio(this.clubTrackUrl);
      this.clubAudioEl.loop = true;
      this.clubAudioEl.preload = 'auto';
      this.clubAudioEl.crossOrigin = 'anonymous';
      this.clubAudioEl.addEventListener('loadedmetadata', () => {
        if (this.clubTargetSyncSec !== null && this.clubAudioEl && this.clubUsingOfficialDefault) {
          const dur = this.clubAudioEl.duration || 106.67;
          this.clubAudioEl.currentTime = this.clubTargetSyncSec % dur;
        }
      });
    }
    const ctx = this.ensureContext();
    if (ctx && !this.clubAudioSource && this.clubAudioEl) {
      try {
        if (!this.clubGain) {
          this.clubGain = ctx.createGain();
          this.clubGain.gain.value =
            !this.muted && this.clubActive && this.clubMusicPlaying ? this.clubMusicVolume : 0;
          this.clubGain.connect(this.masterGain ?? ctx.destination);
        }
        if (!this.clubAnalyser) {
          this.clubAnalyser = ctx.createAnalyser();
          this.clubAnalyser.fftSize = 64;
          this.clubAnalyser.smoothingTimeConstant = 0.68;
          this.clubFreqData = new Uint8Array(new ArrayBuffer(this.clubAnalyser.frequencyBinCount));
        }
        this.clubAudioSource = ctx.createMediaElementSource(this.clubAudioEl);
        this.clubAudioSource.connect(this.clubAnalyser);
        this.clubAnalyser.connect(this.clubGain);
      } catch {
        // Fallback to direct HTMLAudioElement output if already routed
      }
    }
  }

  private syncMusicMix() {
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.musicGain) {
        const outdoorTarget =
          !this.musicEnabled || this.muted || this.clubActive || this.theatreFocusActive
            ? 0
            : this.ducked
            ? 0.016
            : 0.05;
        this.musicGain.gain.setTargetAtTime(outdoorTarget, now, 0.16);
      }
      if (this.clubGain) {
        const clubTarget =
          !this.muted && this.clubActive && this.clubMusicPlaying
            ? (this.ducked ? 0.35 : 1.0) * this.clubMusicVolume
            : 0;
        this.clubGain.gain.setTargetAtTime(clubTarget, now, 0.1);
      }
    }
    if (this.clubAudioEl) {
      this.clubAudioEl.muted = this.muted;
      // When routed through Web Audio GainNode, keep HTMLAudioElement volume at 1.0 unless GainNode is absent
      this.clubAudioEl.volume = this.clubGain ? 1.0 : this.clubMusicVolume * (this.ducked ? 0.35 : 1.0);
      if (this.clubActive && this.clubMusicPlaying && !this.muted) {
        this.clubAudioEl.play().catch(() => {});
      } else if (!this.clubAudioEl.paused) {
        this.clubAudioEl.pause();
      }
    }
  }

  public setTheatreFocus(active: boolean) {
    if (this.theatreFocusActive === active) return;
    this.theatreFocusActive = active;
    this.syncMusicMix();
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.cityGain) {
        this.cityGain.gain.setTargetAtTime(active || this.muted ? 0 : 0.02, now, 0.12);
      }
      if (active && this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  public setClubActive(active: boolean) {
    if (this.clubActive === active) return;
    this.clubActive = active;
    if (active) {
      this.ensureClubAudioElement();
      if (this.clubTargetSyncSec !== null && this.clubAudioEl && this.clubAudioEl.readyState >= 1 && this.clubUsingOfficialDefault) {
        const dur = this.clubAudioEl.duration || 106.67;
        this.clubAudioEl.currentTime = this.clubTargetSyncSec % dur;
      }
    }
    this.syncMusicMix();
  }

  public applyServerMusicSync(isPlaying: boolean, targetPosSec: number, forceSeek = false) {
    this.clubMusicPlaying = isPlaying;
    this.clubTargetSyncSec = targetPosSec;
    if (this.clubActive) {
      this.ensureClubAudioElement();
    }
    if (this.clubAudioEl && this.clubUsingOfficialDefault && this.clubAudioEl.readyState >= 1) {
      const dur = this.clubAudioEl.duration || 106.67;
      const wrapped = ((targetPosSec % dur) + dur) % dur;
      const drift = Math.abs(this.clubAudioEl.currentTime - wrapped);
      if (forceSeek || drift > 0.45) {
        try {
          this.clubAudioEl.currentTime = wrapped;
        } catch {
          // Ignore seek errors before metadata loads
        }
      }
    }
    this.syncMusicMix();
  }

  public setClubMusicPlaying(playing: boolean) {
    this.clubMusicPlaying = playing;
    if (playing && this.clubActive) {
      this.ensureClubAudioElement();
    }
    this.syncMusicMix();
  }

  public isClubMusicPlaying(): boolean {
    return this.clubMusicPlaying;
  }

  public setClubMusicVolume(vol: number) {
    this.clubMusicVolume = Math.max(0, Math.min(1, vol));
    this.syncMusicMix();
  }

  public getClubMusicVolume(): number {
    return this.clubMusicVolume;
  }

  public getClubTrackName(): string {
    return this.clubTrackName;
  }

  public getClubAudioCurrentTime(fallbackSec = 0): number {
    if (this.clubAudioEl && this.clubAudioEl.readyState >= 1 && !this.clubAudioEl.paused) {
      return this.clubAudioEl.currentTime;
    }
    return fallbackSec;
  }

  public setOfficialClubTrackUrl(url: string, label = 'OPTIMUM — BEYOND THE NETWORK (126 BPM)') {
    if (typeof Audio === 'undefined') return;
    if (this.clubObjectUrl) {
      URL.revokeObjectURL(this.clubObjectUrl);
      this.clubObjectUrl = null;
    }
    this.clubTrackUrl = url;
    this.clubUsingOfficialDefault = url.includes('optimum-beyond-the-network');
    this.ensureClubAudioElement();
    if (this.clubAudioEl) {
      this.clubAudioEl.src = url;
      this.clubAudioEl.load();
    }
    this.clubTrackName = label;
    this.syncMusicMix();
  }

  public loadClubAudioFile(file: File) {
    const objectUrl = URL.createObjectURL(file);
    this.setOfficialClubTrackUrl(objectUrl, file.name.replace(/\.[^.]+$/, ''));
    this.clubObjectUrl = objectUrl;
  }

  public getClubSpectrumBands(bandCount = 5): number[] {
    const bands = new Array<number>(bandCount).fill(0.15);
    if (!this.clubMusicPlaying || this.muted) return bands;

    if (this.clubAnalyser && this.clubFreqData && this.clubAudioEl && !this.clubAudioEl.paused) {
      this.clubAnalyser.getByteFrequencyData(this.clubFreqData);
      const binPerBand = Math.max(1, Math.floor(this.clubFreqData.length / bandCount));
      let hasNonZero = false;
      for (let b = 0; b < bandCount; b++) {
        let sum = 0;
        for (let k = 0; k < binPerBand; k++) {
          sum += this.clubFreqData[b * binPerBand + k] || 0;
        }
        const norm = sum / (binPerBand * 255);
        if (norm > 0.01) hasNonZero = true;
        bands[b] = Math.min(1, 0.14 + norm * 1.18);
      }
      if (hasNonZero) return bands;
    }

    const t = this.getClubAudioCurrentTime();
    const beatMs = 60000 / 126;
    const phase = ((t * 1000) % beatMs) / beatMs;
    const pulse = Math.exp(-phase * 3.8);
    for (let b = 0; b < bandCount; b++) {
      bands[b] = Math.min(1, 0.2 + pulse * (0.75 - b * 0.08) + 0.12 * Math.sin(t * 7 + b));
    }
    return bands;
  }

  public getClubBassEnergy(): number {
    if (!this.clubMusicPlaying || this.muted) {
      this.clubBassSmooth *= 0.88;
      return Math.max(0.08, this.clubBassSmooth);
    }

    let measuredBass = 0;
    if (this.clubAnalyser && this.clubFreqData && this.clubAudioEl && !this.clubAudioEl.paused) {
      this.clubAnalyser.getByteFrequencyData(this.clubFreqData);
      // Average lowest 4 frequency bins (kick & sub-bass)
      const subSum =
        (this.clubFreqData[0] +
          this.clubFreqData[1] +
          this.clubFreqData[2] +
          this.clubFreqData[3]) /
        (4 * 255);
      measuredBass = subSum;
    }

    const t = this.getClubAudioCurrentTime();
    const beatSec = 60 / 126;
    const phase = ((t % beatSec) + beatSec) % beatSec / beatSec;
    const beatPulse = Math.exp(-phase * 4.2);

    const combined = measuredBass > 0.02 ? Math.min(1, measuredBass * 0.72 + beatPulse * 0.48) : beatPulse;
    this.clubBassSmooth = this.clubBassSmooth * 0.45 + combined * 0.55;
    return this.clubBassSmooth;
  }

  public getClubBeatPulse(): number {
    if (!this.clubMusicPlaying || this.muted) return 0.1;
    const t = this.getClubAudioCurrentTime();
    const beatSec = 60 / 126;
    const phase = (((t % beatSec) + beatSec) % beatSec) / beatSec;
    const clockPulse = Math.exp(-phase * 4.0);
    const bass = this.getClubBassEnergy();
    return Math.min(1, Math.max(clockPulse * 0.72 + bass * 0.42, bass));
  }

  public playClubCheer() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [329.63, 440.0, 587.33, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playAudienceApplause(durationSec = 3.6) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const noiseBuffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const data = noiseBuffer.getChannelData(0);

    // Layer steady crowd roar with overlapping sharp hand-clap bursts
    for (let i = 0; i < totalSamples; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.55;
    }

    // Crowd cheering roar wash
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = noiseBuffer;
    const roarBp = ctx.createBiquadFilter();
    roarBp.type = 'bandpass';
    roarBp.frequency.setValueAtTime(680, now);
    roarBp.Q.value = 0.85;
    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.001, now);
    roarGain.gain.linearRampToValueAtTime(0.24, now + 0.28);
    roarGain.gain.setValueAtTime(0.22, now + durationSec * 0.65);
    roarGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    roarSrc.connect(roarBp);
    roarBp.connect(roarGain);
    roarGain.connect(dest);
    roarSrc.start(now);
    roarSrc.stop(now + durationSec + 0.05);

    // Distinct bright applause clap bursts across the crowd
    const clapCount = 26;
    for (let c = 0; c < clapCount; c++) {
      const t = now + (c / clapCount) * (durationSec - 0.35) + Math.random() * 0.08;
      const clapLen = Math.floor(sampleRate * 0.09);
      const clapBuf = ctx.createBuffer(1, clapLen, sampleRate);
      const cData = clapBuf.getChannelData(0);
      for (let k = 0; k < clapLen; k++) {
        cData[k] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = clapBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150 + Math.random() * 900;
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      const envFade = c > clapCount - 6 ? 0.55 : 1;
      g.gain.setValueAtTime(0.18 * envFade, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t);
      src.stop(t + 0.09);
    }

    this.playClubCheer();
  }

  private getDest(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.masterGain ?? ctx.destination;
  }

  private startMusicLoop() {
    if (typeof window === 'undefined' || this.musicInterval) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value =
        this.musicEnabled && !this.muted && !this.clubActive ? 0.05 : 0;
      this.musicGain.connect(this.masterGain ?? ctx.destination);
    }

    // Optimum ambient synthwave progression (D minor -> Bb -> C -> A)
    const chords = [
      [146.83, 220.0, 293.66, 349.23],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.0, 261.63, 329.63],
      [110.0, 164.81, 220.0, 277.18],
    ];

    this.musicInterval = window.setInterval(() => {
      if (this.muted || !this.musicEnabled || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.musicStep / 8) % chords.length;
      const noteIdx = this.musicStep % 4;
      const chord = chords[chordIdx];

      // Warm arpeggio pulse
      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(chord[noteIdx], now);
      arpGain.gain.setValueAtTime(0.001, now);
      arpGain.gain.linearRampToValueAtTime(0.16, now + 0.03);
      arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      arpOsc.connect(filter);
      filter.connect(arpGain);
      arpGain.connect(this.musicGain);
      arpOsc.start(now);
      arpOsc.stop(now + 0.36);

      // Deep sub-bass anchor on beat 0 & 4
      if (this.musicStep % 4 === 0) {
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(chord[0] * 0.5, now);
        bassGain.gain.setValueAtTime(0.001, now);
        bassGain.gain.linearRampToValueAtTime(0.24, now + 0.04);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        bassOsc.connect(bassGain);
        bassGain.connect(this.musicGain);
        bassOsc.start(now);
        bassOsc.stop(now + 0.65);
      }

      this.musicStep += 1;
    }, 340);
  }

  public playFootstep(isRunning: boolean) {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isRunning ? 125 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.065);
    gain.gain.setValueAtTime(isRunning ? 0.065 : 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playImpact(intensity = 0.6) {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.16, Math.max(0.03, intensity * 0.14));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.14);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playJump() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPickup(isKey = false) {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const freqs = isKey ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isKey ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.08, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.2);
    });
  }

  public playCheckpoint() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      gain.gain.setValueAtTime(0.09, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.24);
    });
  }

  public playMissionComplete() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  public playDamage() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playDoorToggle() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playVoiceChime() {
    const ctx = this.ensureContext();
    const dest = this.getDest();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      gain.gain.setValueAtTime(0.05, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.15);
    });
  }

  public updateAmbientCity(active: boolean, isDriving: boolean, speedRatio: number) {
    if (this.muted || !this.ctx || !active || this.theatreFocusActive) {
      if (this.cityGain && this.ctx) {
        this.cityGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }

    if (!this.cityNoiseStarted) {
      this.cityNoiseStarted = true;
      const sampleRate = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;

      this.cityGain = this.ctx.createGain();
      this.cityGain.gain.value = 0.02;
      src.connect(filter);
      filter.connect(this.cityGain);
      this.cityGain.connect(this.masterGain ?? this.ctx.destination);
      src.start();
    }

    if (this.cityGain) {
      const base = this.clubActive
        ? 0.004
        : this.ducked
        ? 0.008
        : isDriving
        ? 0.028 + speedRatio * 0.025
        : 0.02;
      this.cityGain.gain.setTargetAtTime(base, this.ctx.currentTime, 0.15);
    }
  }

  public updateEngine(active: boolean, speedRatio: number) {
    if (this.muted || !this.ctx) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (active && !this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain ?? this.ctx.destination);
      this.engineOsc.start();
    }
    if (this.engineOsc && this.engineGain && this.engineFilter) {
      const now = this.ctx.currentTime;
      if (!active) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      } else {
        const clamped = Math.min(1.25, Math.max(0, speedRatio));
        this.engineOsc.frequency.setTargetAtTime(52 + clamped * 125, now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(280 + clamped * 520, now, 0.06);
        const targetGain = (this.ducked ? 0.012 : 0.026) + clamped * (this.ducked ? 0.012 : 0.028);
        this.engineGain.gain.setTargetAtTime(targetGain, now, 0.06);
      }
    }
  }
}

export const soundEngine = new SoundEngine();
