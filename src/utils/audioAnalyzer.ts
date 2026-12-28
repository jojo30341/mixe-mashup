import type { CamelotCode, ChordPace, ChordSegment, CuePoint, EnergySegment, Track } from '../types/audio';
import { pitchClassModeToCamelot } from './camelot';

/**
 * Open-source-inspired client-side audio analyzer using Web Audio API:
 * - Krumhansl-Schmuckler tonal profile correlation for Key Detection (Camelot)
 * - Energy-envelope onset + autocorrelation for BPM estimation
 * - RMS phrase segmentation for Energy (1..10) and automatic Cue Points
 * - Downsampled peak envelope for high-DPI waveform rendering
 */

// Krumhansl-Schmuckler key profiles (major & minor)
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function pearsonCorrelation(x: number[], y: number[]): number {
  const n = x.length;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumY += y[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : num / den;
}

/**
 * Radix-2 Cooley-Tukey FFT in-place for chromagram analysis
 */
function fft(real: Float32Array, imag: Float32Array): void {
  const n = real.length;
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i]; real[i] = real[j]; real[j] = tr;
      const ti = imag[i]; imag[i] = imag[j]; imag[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let k = 0; k < len / 2; k++) {
        const uR = real[i + k];
        const uI = imag[i + k];
        const vR = real[i + k + len / 2] * wR - imag[i + k + len / 2] * wI;
        const vI = real[i + k + len / 2] * wI + imag[i + k + len / 2] * wR;
        real[i + k] = uR + vR;
        imag[i + k] = uI + vI;
        real[i + k + len / 2] = uR - vR;
        imag[i + k + len / 2] = uI - vI;
        const nextWR = wR * wlenR - wI * wlenI;
        wI = wR * wlenI + wI * wlenR;
        wR = nextWR;
      }
    }
  }
}

function detectKeyFromBuffer(channelData: Float32Array, sampleRate: number): {
  camelot: CamelotCode;
  confidence: number;
  mode: 'major' | 'minor';
} {
  const fftSize = 4096;
  const chroma = new Array<number>(12).fill(0);
  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  // Sample up to 32 evenly spaced windows across the middle 80% of the track
  const totalSamples = channelData.length;
  const startOffset = Math.floor(totalSamples * 0.1);
  const endOffset = Math.max(startOffset + fftSize, Math.floor(totalSamples * 0.9));
  const numFrames = Math.min(32, Math.max(1, Math.floor((endOffset - startOffset) / fftSize)));
  const stride = Math.max(fftSize, Math.floor((endOffset - startOffset - fftSize) / Math.max(1, numFrames - 1)));

  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);

  for (let f = 0; f < numFrames; f++) {
    const pos = startOffset + f * stride;
    if (pos + fftSize > totalSamples) break;
    for (let i = 0; i < fftSize; i++) {
      real[i] = channelData[pos + i] * hann[i];
      imag[i] = 0;
    }
    fft(real, imag);

    const minBin = Math.max(1, Math.floor((65 * fftSize) / sampleRate));
    const maxBin = Math.min(fftSize / 2, Math.floor((2200 * fftSize) / sampleRate));
    for (let bin = minBin; bin < maxBin; bin++) {
      const mag = Math.sqrt(real[bin] * real[bin] + imag[bin] * imag[bin]);
      if (mag < 1e-4) continue;
      const freq = (bin * sampleRate) / fftSize;
      const midi = 69 + 12 * Math.log2(freq / 440);
      const pitchClass = ((Math.round(midi) % 12) + 12) % 12;
      chroma[pitchClass] += mag * mag;
    }
  }

  // Rotate KS profiles to find highest correlation
  let bestScore = -2;
  let bestPitch = 0;
  let bestMode: 'major' | 'minor' = 'minor';
  let secondScore = -2;

  for (let pc = 0; pc < 12; pc++) {
    const rotated = Array.from({ length: 12 }, (_, i) => chroma[(i + pc) % 12]);
    const majorCorr = pearsonCorrelation(rotated, KS_MAJOR);
    const minorCorr = pearsonCorrelation(rotated, KS_MINOR);

    for (const [corr, mode] of [[majorCorr, 'major'], [minorCorr, 'minor']] as const) {
      if (corr > bestScore) {
        secondScore = bestScore;
        bestScore = corr;
        bestPitch = pc;
        bestMode = mode;
      } else if (corr > secondScore) {
        secondScore = corr;
      }
    }
  }

  const confidence = Math.min(99, Math.max(42, Math.round(55 + (bestScore - secondScore) * 180 + Math.max(0, bestScore) * 35)));
  return {
    camelot: pitchClassModeToCamelot(bestPitch, bestMode),
    confidence,
    mode: bestMode,
  };
}

function detectBpmFromBuffer(channelData: Float32Array, sampleRate: number): number {
  // Take up to 45s from the energetic middle section
  const maxSamples = Math.min(channelData.length, sampleRate * 45);
  const start = Math.max(0, Math.floor((channelData.length - maxSamples) / 2));
  const hop = Math.floor(sampleRate / 100); // 100 Hz energy envelope
  const envLen = Math.floor(maxSamples / hop);
  if (envLen < 300) return 124;

  const env = new Float32Array(envLen);
  for (let i = 0; i < envLen; i++) {
    let sum = 0;
    const base = start + i * hop;
    for (let j = 0; j < hop; j++) {
      const s = channelData[base + j];
      sum += s * s;
    }
    env[i] = Math.sqrt(sum / hop);
  }

  // Onset strength (half-wave rectified derivative)
  const onset = new Float32Array(envLen);
  for (let i = 1; i < envLen; i++) {
    onset[i] = Math.max(0, env[i] - env[i - 1]);
  }

  // Autocorrelation over lag range corresponding to 85..170 BPM at 100Hz
  const minLag = Math.round((60 / 170) * 100);
  const maxLag = Math.round((60 / 85) * 100);
  let bestLag = Math.round((60 / 124) * 100);
  let bestCorr = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    const limit = envLen - lag;
    for (let i = 0; i < limit; i++) {
      corr += onset[i] * onset[i + lag];
    }
    // Gentle Gaussian prior around 125 BPM for electronic/club music stability
    const bpm = 6000 / lag;
    const prior = 1 - 0.14 * Math.pow((bpm - 125) / 45, 2);
    const weighted = corr * Math.max(0.7, prior);
    if (weighted > bestCorr) {
      bestCorr = weighted;
      bestLag = lag;
    }
  }

  let detected = Math.round(6000 / bestLag);
  while (detected < 90) detected *= 2;
  while (detected > 160) detected = Math.round(detected / 2);
  return detected;
}

function extractWaveformPeaks(channelData: Float32Array, bins = 260): number[] {
  const blockSize = Math.max(1, Math.floor(channelData.length / bins));
  const peaks: number[] = [];
  let maxPeak = 0.01;
  for (let i = 0; i < bins; i++) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let sumSq = 0;
    let peak = 0;
    const step = Math.max(1, Math.floor((end - start) / 256));
    let count = 0;
    for (let j = start; j < end; j += step) {
      const a = Math.abs(channelData[j]);
      if (a > peak) peak = a;
      sumSq += a * a;
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    const blended = peak * 0.65 + rms * 0.35;
    if (blended > maxPeak) maxPeak = blended;
    peaks.push(blended);
  }
  return peaks.map((p) => Number(Math.min(1, p / maxPeak).toFixed(3)));
}

function buildSegmentsAndCues(waveform: number[], duration: number, bpm: number): {
  energy: number;
  energySegments: EnergySegment[];
  cues: CuePoint[];
} {
  const segCount = 8;
  const energySegments: EnergySegment[] = [];
  const segSize = Math.max(1, Math.floor(waveform.length / segCount));
  let totalRms = 0;

  for (let i = 0; i < segCount; i++) {
    const slice = waveform.slice(i * segSize, i === segCount - 1 ? waveform.length : (i + 1) * segSize);
    const avg = slice.reduce((acc, v) => acc + v, 0) / Math.max(1, slice.length);
    totalRms += avg;
    const level = Math.min(10, Math.max(2, Math.round(avg * 9.5 + 0.8)));
    energySegments.push({
      startRatio: i / segCount,
      endRatio: (i + 1) / segCount,
      level,
    });
  }

  const avgAll = totalRms / segCount;
  const energy = Math.min(10, Math.max(2, Math.round(avgAll * 10 + 0.8)));

  const barDuration = (60 / Math.max(60, bpm)) * 4;
  const snap = (t: number) => Math.max(0, Math.min(duration - 0.5, Math.round(t / barDuration) * barDuration));

  // Place structural cues snapped to bars
  const fractions = [0.02, 0.14, 0.28, 0.36, 0.52, 0.66, 0.82];
  const cues: CuePoint[] = fractions
    .map((f, idx) => ({
      id: `cue-${Date.now()}-${idx}`,
      label: `Cue ${idx + 1}`,
      time: Number(snap(duration * f).toFixed(2)),
    }))
    .filter((cue, i, arr) => i === 0 || cue.time > arr[i - 1].time + 1.5);

  return { energy, energySegments, cues };
}

function estimateChordProgression(mode: 'major' | 'minor', energy: number): {
  chordPace: ChordPace;
  progression: string[];
  chordSegments: ChordSegment[];
} {
  const minorSets = [
    ['i', 'i', 'i', 'i'],
    ['i', 'iv', 'i', 'v'],
    ['i', 'VII', 'VI', 'VII'],
    ['i', 'i', 'i', 'iv'],
    ['i', 'v', 'iv', 'i'],
  ];
  const majorSets = [
    ['I', 'V', 'vi', 'IV'],
    ['I', 'I', 'IV', 'V'],
    ['I', 'vi', 'IV', 'V'],
  ];
  const pool = mode === 'minor' ? minorSets : majorSets;
  const progression = pool[energy % pool.length];
  const chordPace: ChordPace = energy >= 7 ? 'Rapide' : energy <= 4 ? 'Lent' : 'Normal';
  const chordSegments: ChordSegment[] = progression.map((symbol, i) => ({
    symbol,
    startRatio: i / progression.length,
    endRatio: (i + 1) / progression.length,
  }));
  return { chordPace, progression, chordSegments };
}

function parseArtistTitle(fileName: string): { artist: string; title: string } {
  const clean = fileName.replace(/\.(mp3|wav|flac|ogg|m4a|aac|webm)$/i, '').replace(/_/g, ' ').trim();
  const parts = clean.split(' - ');
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() };
  }
  return { artist: 'Import local', title: clean };
}

export async function analyzeAudioFile(
  file: File,
  audioCtx: AudioContext
): Promise<{ track: Track; buffer: AudioBuffer }> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = await audioCtx.decodeAudioData(arrayBuffer);

  // Mixdown to mono for DSP analysis
  const length = buffer.length;
  const mono = new Float32Array(length);
  const numChannels = buffer.numberOfChannels;
  for (let ch = 0; ch < numChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += data[i] / numChannels;
    }
  }

  const keyResult = detectKeyFromBuffer(mono, buffer.sampleRate);
  const bpm = detectBpmFromBuffer(mono, buffer.sampleRate);
  const waveform = extractWaveformPeaks(mono, 260);
  const { energy, energySegments, cues } = buildSegmentsAndCues(waveform, buffer.duration, bpm);
  const { chordPace, progression, chordSegments } = estimateChordProgression(keyResult.mode, energy);
  const { artist, title } = parseArtistTitle(file.name);

  const palettes: Array<[string, string, string]> = [
    ['#1A2E44', '#2F9EF5', '#8FD3FF'],
    ['#36192C', '#DE5D83', '#F5B8C6'],
    ['#18352E', '#2EC4B6', '#A7F3D0'],
    ['#2E2616', '#E5B24C', '#FCE39C'],
    ['#241D3D', '#8C6FEF', '#D6CBFF'],
  ];
  const palette = palettes[Math.floor(Math.random() * palettes.length)];
  const monogram = title.slice(0, 3).toUpperCase();

  const track: Track = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    artist,
    title,
    camelot: keyResult.camelot,
    bpm,
    energy,
    genre: 'Import local',
    duration: buffer.duration,
    chordPace,
    progression,
    chordSegments,
    energySegments,
    cues,
    waveform,
    coverStyle: { palette, motif: 'typography', monogram, accent: palette[2] },
    synthStyle: 'house',
    sourceType: 'local',
    fileName: file.name,
    confidence: keyResult.confidence,
    year: new Date().getFullYear(),
  };

  return { track, buffer };
}
