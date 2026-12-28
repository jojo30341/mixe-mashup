import type { DeckId, StemLevels, Track } from '../types/audio';
import { CAMELOT_KEYS, pitchClassToFreq, romanToSemitoneOffset } from './camelot';

/**
 * Dual-deck Web Audio engine supporting:
 * 1. Real decoded local audio files (MP3/WAV/FLAC/OGG) with 4-band Biquad stem filtering
 * 2. Real-time multi-stem musical synthesis for curated demo tracks (true independent stem buses!)
 */

interface DeckBus {
  outputGain: GainNode;
  crossfadeGain: GainNode;
  analyser: AnalyserNode;
  analyserData: Uint8Array<ArrayBuffer>;
  stems: {
    vocals: GainNode;
    melody: GainNode;
    bass: GainNode;
    drums: GainNode;
  };
  // For local AudioBuffer playback
  bufferSource: AudioBufferSourceNode | null;
  bufferStartTime: number;
  bufferOffset: number;
  bufferFilters: {
    bass: BiquadFilterNode;
    drumsLow: BiquadFilterNode;
    vocals: BiquadFilterNode;
    melody: BiquadFilterNode;
  } | null;
  // For synth playback
  stepIndex: number;
  nextStepTime: number;
  isPlaying: boolean;
  track: Track | null;
  currentTime: number;
  targetBpm: number;
  semitoneShift: number;
  loopStart: number | null;
  loopEnd: number | null;
  lastRafTime: number;
  vuLevel: number;
}

class DualDeckAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private decks: Record<DeckId, DeckBus> | null = null;
  private localBuffers = new Map<string, AudioBuffer>();
  private schedulerTimer: number | null = null;
  private crossfader = 0; // -1 = A, 0 = center, +1 = B
  private masterVolume = 0.85;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -3;
      this.limiter.knee.value = 12;
      this.limiter.ratio.value = 8;
      this.limiter.attack.value = 0.004;
      this.limiter.release.value = 0.12;

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);

      // Shared white noise buffer for hats/claps/snares
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.decks = {
        A: this.createDeckBus(),
        B: this.createDeckBus(),
      };
      this.applyCrossfader();
      this.startScheduler();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createDeckBus(): DeckBus {
    const ctx = this.ctx!;
    const outputGain = ctx.createGain();
    outputGain.gain.value = 0.9;

    const crossfadeGain = ctx.createGain();
    crossfadeGain.gain.value = 0.707;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;

    outputGain.connect(crossfadeGain);
    crossfadeGain.connect(analyser);
    analyser.connect(this.masterGain!);

    const createStem = () => {
      const g = ctx.createGain();
      g.gain.value = 1;
      g.connect(outputGain);
      return g;
    };

    const bufferData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    return {
      outputGain,
      crossfadeGain,
      analyser,
      analyserData: bufferData,
      stems: {
        vocals: createStem(),
        melody: createStem(),
        bass: createStem(),
        drums: createStem(),
      },
      bufferSource: null,
      bufferStartTime: 0,
      bufferOffset: 0,
      bufferFilters: null,
      stepIndex: 0,
      nextStepTime: 0,
      isPlaying: false,
      track: null,
      currentTime: 0,
      targetBpm: 126,
      semitoneShift: 0,
      loopStart: null,
      loopEnd: null,
      lastRafTime: 0,
      vuLevel: 0,
    };
  }

  public registerLocalBuffer(trackId: string, buffer: AudioBuffer): void {
    this.localBuffers.set(trackId, buffer);
  }

  public hasLocalBuffer(trackId: string): boolean {
    return this.localBuffers.has(trackId);
  }

  public setMasterVolume(vol: number, muted: boolean): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  public setCrossfader(val: number): void {
    this.crossfader = Math.max(-1, Math.min(1, val));
    this.applyCrossfader();
  }

  private applyCrossfader(): void {
    if (!this.decks || !this.ctx) return;
    // Equal-power curve: x in [0, 1]
    const x = (this.crossfader + 1) * 0.5;
    const gainA = Math.cos(x * Math.PI * 0.5);
    const gainB = Math.sin(x * Math.PI * 0.5);
    this.decks.A.crossfadeGain.gain.setTargetAtTime(gainA, this.ctx.currentTime, 0.015);
    this.decks.B.crossfadeGain.gain.setTargetAtTime(gainB, this.ctx.currentTime, 0.015);
  }

  public setDeckVolume(deckId: DeckId, volume: number): void {
    if (!this.decks || !this.ctx) return;
    const v = Math.max(0, Math.min(1, volume));
    this.decks[deckId].outputGain.gain.setTargetAtTime(v * 0.95, this.ctx.currentTime, 0.015);
  }

  public setDeckStems(deckId: DeckId, stems: StemLevels): void {
    if (!this.decks || !this.ctx) return;
    const bus = this.decks[deckId];
    const now = this.ctx.currentTime;
    bus.stems.vocals.gain.setTargetAtTime(stems.vocals, now, 0.02);
    bus.stems.melody.gain.setTargetAtTime(stems.melody, now, 0.02);
    bus.stems.bass.gain.setTargetAtTime(stems.bass, now, 0.02);
    bus.stems.drums.gain.setTargetAtTime(stems.drums, now, 0.02);
  }

  public setDeckTempoAndPitch(deckId: DeckId, targetBpm: number, semitoneShift: number): void {
    if (!this.decks || !this.ctx) return;
    const bus = this.decks[deckId];
    bus.targetBpm = Math.max(60, Math.min(200, targetBpm));
    bus.semitoneShift = semitoneShift;
    if (bus.bufferSource && bus.track) {
      const rate = Math.max(0.5, Math.min(2.0, bus.targetBpm / Math.max(60, bus.track.bpm)));
      bus.bufferSource.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.03);
      bus.bufferSource.detune.setTargetAtTime(semitoneShift * 100, this.ctx.currentTime, 0.03);
    }
  }

  public setDeckLoop(deckId: DeckId, loopStart: number | null, loopEnd: number | null): void {
    if (!this.decks) return;
    const bus = this.decks[deckId];
    bus.loopStart = loopStart;
    bus.loopEnd = loopEnd;
    if (bus.bufferSource) {
      if (loopStart !== null && loopEnd !== null && loopEnd > loopStart) {
        bus.bufferSource.loop = true;
        bus.bufferSource.loopStart = loopStart;
        bus.bufferSource.loopEnd = loopEnd;
      } else {
        bus.bufferSource.loop = false;
      }
    }
  }

  public playDeck(
    deckId: DeckId,
    track: Track,
    startTime: number,
    targetBpm: number,
    semitoneShift: number,
    stems: StemLevels,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    const bus = this.decks![deckId];
    this.stopDeckSourceOnly(deckId);

    bus.track = track;
    bus.currentTime = Math.max(0, Math.min(track.duration - 0.1, startTime));
    bus.targetBpm = targetBpm;
    bus.semitoneShift = semitoneShift;
    bus.isPlaying = true;
    bus.lastRafTime = performance.now();
    this.setDeckStems(deckId, stems);
    this.setDeckVolume(deckId, volume);

    const localBuffer = this.localBuffers.get(track.id);
    if (localBuffer) {
      // Real decoded local audio routed into 4-band stem splitter
      const src = ctx.createBufferSource();
      src.buffer = localBuffer;
      const rate = Math.max(0.5, Math.min(2.0, targetBpm / Math.max(60, track.bpm)));
      src.playbackRate.value = rate;
      src.detune.value = semitoneShift * 100;

      if (bus.loopStart !== null && bus.loopEnd !== null && bus.loopEnd > bus.loopStart) {
        src.loop = true;
        src.loopStart = bus.loopStart;
        src.loopEnd = bus.loopEnd;
      }

      // 4-band filter bank feeding each independent stem GainNode
      const bassLP = ctx.createBiquadFilter();
      bassLP.type = 'lowpass';
      bassLP.frequency.value = 175;
      bassLP.Q.value = 0.7;

      const drumsHP = ctx.createBiquadFilter();
      drumsHP.type = 'peaking';
      drumsHP.frequency.value = 110;
      drumsHP.gain.value = 3;
      const drumsSplit = ctx.createBiquadFilter();
      drumsSplit.type = 'bandpass';
      drumsSplit.frequency.value = 4500;
      drumsSplit.Q.value = 0.65;

      const vocalBP = ctx.createBiquadFilter();
      vocalBP.type = 'bandpass';
      vocalBP.frequency.value = 1150;
      vocalBP.Q.value = 0.8;

      const melodyHP = ctx.createBiquadFilter();
      melodyHP.type = 'highpass';
      melodyHP.frequency.value = 2100;
      melodyHP.Q.value = 0.6;

      src.connect(bassLP);
      bassLP.connect(bus.stems.bass);

      src.connect(drumsHP);
      drumsHP.connect(drumsSplit);
      drumsSplit.connect(bus.stems.drums);

      src.connect(vocalBP);
      vocalBP.connect(bus.stems.vocals);

      src.connect(melodyHP);
      melodyHP.connect(bus.stems.melody);

      bus.bufferFilters = { bass: bassLP, drumsLow: drumsHP, vocals: vocalBP, melody: melodyHP };
      bus.bufferSource = src;
      bus.bufferStartTime = ctx.currentTime;
      bus.bufferOffset = bus.currentTime;

      src.onended = () => {
        if (bus.bufferSource === src && !src.loop) {
          bus.isPlaying = false;
        }
      };

      src.start(0, Math.min(localBuffer.duration - 0.05, bus.currentTime));
    } else {
      // Synthesized multi-stem groove engine
      const stepsPerSec = (targetBpm / 60) * 4;
      bus.stepIndex = Math.floor(bus.currentTime * stepsPerSec);
      bus.nextStepTime = ctx.currentTime + 0.03;
    }
  }

  public pauseDeck(deckId: DeckId): void {
    if (!this.decks) return;
    const bus = this.decks[deckId];
    bus.isPlaying = false;
    this.stopDeckSourceOnly(deckId);
  }

  public seekDeck(deckId: DeckId, time: number): void {
    if (!this.decks) return;
    const bus = this.decks[deckId];
    if (!bus.track) return;
    const clamped = Math.max(0, Math.min(bus.track.duration - 0.05, time));
    bus.currentTime = clamped;
    const stepsPerSec = (bus.targetBpm / 60) * 4;
    bus.stepIndex = Math.floor(clamped * stepsPerSec);
    if (bus.isPlaying && this.localBuffers.has(bus.track.id)) {
      const currentStems = {
        vocals: bus.stems.vocals.gain.value,
        melody: bus.stems.melody.gain.value,
        bass: bus.stems.bass.gain.value,
        drums: bus.stems.drums.gain.value,
      };
      this.playDeck(deckId, bus.track, clamped, bus.targetBpm, bus.semitoneShift, currentStems, bus.outputGain.gain.value / 0.95);
    }
  }

  private stopDeckSourceOnly(deckId: DeckId): void {
    if (!this.decks) return;
    const bus = this.decks[deckId];
    if (bus.bufferSource) {
      try {
        bus.bufferSource.onended = null;
        bus.bufferSource.stop();
        bus.bufferSource.disconnect();
      } catch {
        // already stopped
      }
      bus.bufferSource = null;
      bus.bufferFilters = null;
    }
  }

  public getDeckTime(deckId: DeckId): number {
    if (!this.decks || !this.ctx) return 0;
    const bus = this.decks[deckId];
    if (!bus.track) return 0;
    if (bus.isPlaying) {
      if (bus.bufferSource) {
        const rate = bus.bufferSource.playbackRate.value;
        let t = bus.bufferOffset + (this.ctx.currentTime - bus.bufferStartTime) * rate;
        if (bus.loopStart !== null && bus.loopEnd !== null && bus.loopEnd > bus.loopStart && t >= bus.loopEnd) {
          const span = bus.loopEnd - bus.loopStart;
          t = bus.loopStart + ((t - bus.loopStart) % span);
        }
        bus.currentTime = Math.min(bus.track.duration, t);
      } else {
        const now = performance.now();
        const dt = Math.min(0.15, (now - bus.lastRafTime) / 1000);
        bus.lastRafTime = now;
        const speed = bus.targetBpm / Math.max(60, bus.track.bpm);
        let t = bus.currentTime + dt * speed;
        if (bus.loopStart !== null && bus.loopEnd !== null && bus.loopEnd > bus.loopStart && t >= bus.loopEnd) {
          t = bus.loopStart + ((t - bus.loopStart) % (bus.loopEnd - bus.loopStart));
        }
        if (t >= bus.track.duration) {
          t = 0;
        }
        bus.currentTime = t;
      }
    }
    return bus.currentTime;
  }

  public getVuLevel(deckId: DeckId): number {
    if (!this.decks) return 0;
    const bus = this.decks[deckId];
    if (!bus.isPlaying) {
      bus.vuLevel *= 0.8;
      return bus.vuLevel;
    }
    bus.analyser.getByteTimeDomainData(bus.analyserData);
    let sumSq = 0;
    for (let i = 0; i < bus.analyserData.length; i++) {
      const norm = (bus.analyserData[i] - 128) / 128;
      sumSq += norm * norm;
    }
    const rms = Math.sqrt(sumSq / bus.analyserData.length);
    const level = Math.min(1, rms * 3.4);
    bus.vuLevel = bus.vuLevel * 0.6 + level * 0.4;
    return bus.vuLevel;
  }

  private startScheduler(): void {
    if (this.schedulerTimer !== null) return;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || !this.decks || this.ctx.state !== 'running') return;
      const lookahead = 0.12;
      (['A', 'B'] as DeckId[]).forEach((deckId) => {
        const bus = this.decks![deckId];
        if (!bus.isPlaying || !bus.track || bus.bufferSource) return;
        const stepDuration = 60 / Math.max(60, bus.targetBpm) / 4; // 16th note
        if (bus.nextStepTime < this.ctx!.currentTime - 0.1) {
          bus.nextStepTime = this.ctx!.currentTime + 0.02;
        }
        while (bus.nextStepTime < this.ctx!.currentTime + lookahead) {
          this.scheduleSynthStep(bus, bus.track, bus.stepIndex, bus.nextStepTime, stepDuration);
          bus.stepIndex++;
          bus.nextStepTime += stepDuration;
        }
      });
    }, 25);
  }

  private scheduleSynthStep(
    bus: DeckBus,
    track: Track,
    step: number,
    time: number,
    stepDur: number
  ): void {
    const ctx = this.ctx!;
    const barStep = step % 16;
    const phraseIndex = Math.floor(step / 16) % Math.max(1, track.progression.length);
    const currentSymbol = track.progression[phraseIndex] || 'i';
    const keyInfo = CAMELOT_KEYS[track.camelot];
    const rootPc = (keyInfo.pitchClass + bus.semitoneShift + 120) % 12;
    const chordOffset = romanToSemitoneOffset(currentSymbol, keyInfo.mode);
    const chordRootPc = (rootPc + chordOffset) % 12;
    const style = track.synthStyle || 'house';
    const energyFactor = 0.55 + (track.energy / 10) * 0.45;

    // 1. DRUMS STEM
    const isKick =
      style === 'rock'
        ? barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14
        : barStep % 4 === 0;
    if (isKick) {
      this.playKick(ctx, bus.stems.drums, time, style === 'techno' ? 0.58 : 0.46, energyFactor);
    }

    const isClap = barStep === 4 || barStep === 12;
    if (isClap) {
      this.playClap(ctx, bus.stems.drums, time, style === 'techno' ? 0.16 : 0.2);
    }

    const isOffHat = barStep % 4 === 2;
    const isClosedHat = style === 'techno' || style === 'techhouse' ? barStep % 2 === 0 : barStep % 2 === 1;
    if (isOffHat) {
      this.playHat(ctx, bus.stems.drums, time, 0.085, 0.14);
    } else if (isClosedHat) {
      this.playHat(ctx, bus.stems.drums, time, 0.032, 0.055);
    }

    // 2. BASS STEM
    const bassPattern =
      style === 'techno'
        ? [0, 3, 6, 10, 14]
        : style === 'techhouse'
        ? [2, 3, 6, 10, 14]
        : style === 'melodic'
        ? [0, 3, 6, 8, 11, 14]
        : [2, 6, 10, 14];
    if (bassPattern.includes(barStep)) {
      const bassOctave = barStep === 14 ? 2 : 1;
      const interval = barStep === 14 ? 7 : 0;
      const freq = pitchClassToFreq((chordRootPc + interval) % 12, bassOctave);
      this.playBass(ctx, bus.stems.bass, time, freq, stepDur * 1.4, style === 'techno' ? 'sawtooth' : 'triangle');
    }

    // 3. MELODY STEM (warm chords / arpeggio synced to Camelot scale)
    if (barStep === 0 || (style === 'melodic' && barStep === 8)) {
      const third = keyInfo.mode === 'minor' ? 3 : 4;
      const fifth = 7;
      const chordFreqs = [
        pitchClassToFreq(chordRootPc, 3),
        pitchClassToFreq((chordRootPc + third) % 12, 3),
        pitchClassToFreq((chordRootPc + fifth) % 12, 3),
      ];
      this.playPad(ctx, bus.stems.melody, time, chordFreqs, stepDur * 7.5, style === 'melodic' ? 0.075 : 0.05);
    }

    if (barStep % 2 === 0 && (style === 'melodic' || style === 'house' || style === 'pop')) {
      const scale = keyInfo.scaleSemitones;
      const deg = (barStep / 2 + phraseIndex) % scale.length;
      const arpPc = (rootPc + scale[deg]) % 12;
      const arpFreq = pitchClassToFreq(arpPc, style === 'pop' ? 5 : 4);
      this.playPluck(ctx, bus.stems.melody, time, arpFreq, stepDur * 1.2, 0.055);
    }

    // 4. VOCALS STEM (synthesized rhythmic formant vocal chop)
    const vocalSteps = style === 'pop' || style === 'house' ? [0, 3, 6, 12] : [6, 14];
    if (vocalSteps.includes(barStep) && step % 32 >= 8) {
      const scale = keyInfo.scaleSemitones;
      const chopPc = (rootPc + scale[(phraseIndex * 2 + (barStep === 14 ? 4 : 2)) % scale.length]) % 12;
      const freq = pitchClassToFreq(chopPc, 4);
      this.playVocalChop(ctx, bus.stems.vocals, time, freq, stepDur * 1.8);
    }
  }

  private playKick(ctx: AudioContext, dest: AudioNode, time: number, gainPeak: number, energy: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    g.gain.setValueAtTime(gainPeak * energy, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  private playClap(ctx: AudioContext, dest: AudioNode, time: number, level: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + 0.14);
  }

  private playHat(ctx: AudioContext, dest: AudioNode, time: number, dur: number, level: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private playBass(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    dur: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playPad(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freqs: number[],
    dur: number,
    gainLevel: number
  ): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1150;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(gainLevel, time + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    filter.connect(g);
    g.connect(dest);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.detune.value = idx === 1 ? -6 : idx === 2 ? 6 : 0;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    });
  }

  private playPluck(ctx: AudioContext, dest: AudioNode, time: number, freq: number, dur: number, level: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playVocalChop(ctx: AudioContext, dest: AudioNode, time: number, freq: number, dur: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(780, time);
    f1.frequency.linearRampToValueAtTime(1420, time + dur * 0.6);
    f1.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.08, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(f1);
    f1.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  public dispose(): void {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.stopDeckSourceOnly('A');
    this.stopDeckSourceOnly('B');
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new DualDeckAudioEngine();
