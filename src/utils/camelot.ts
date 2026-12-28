import type { CamelotCode, KeyNotation, Track, IdeaFilter } from '../types/audio';

export interface CamelotKeyInfo {
  code: CamelotCode;
  number: number; // 1..12
  letter: 'A' | 'B';
  standard: string; // e.g. 'G Minor'
  shortStandard: string; // e.g. 'Gm'
  openKey: string; // e.g. '6m'
  pitchClass: number; // 0=C, 1=C#, ..., 11=B
  mode: 'minor' | 'major';
  color: string; // Pastel swatch matching screenshot aesthetic
  textColor: string;
  wheelColor: string; // Slightly richer color for interactive wheel
  scaleSemitones: number[]; // Intervals from root
}

export const CAMELOT_KEYS: Record<CamelotCode, CamelotKeyInfo> = {
  '1A':  { code: '1A',  number: 1,  letter: 'A', standard: 'A♭ Minor', shortStandard: 'G#m', openKey: '6m',  pitchClass: 8,  mode: 'minor', color: '#7AE2CE', textColor: '#0C2B26', wheelColor: '#2EC4B6', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '2A':  { code: '2A',  number: 2,  letter: 'A', standard: 'E♭ Minor', shortStandard: 'D#m', openKey: '7m',  pitchClass: 3,  mode: 'minor', color: '#8AE6A8', textColor: '#0E2F1A', wheelColor: '#3ED08B', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '3A':  { code: '3A',  number: 3,  letter: 'A', standard: 'B♭ Minor', shortStandard: 'Bbm', openKey: '8m',  pitchClass: 10, mode: 'minor', color: '#C5EE8F', textColor: '#1E300B', wheelColor: '#8FD65C', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '4A':  { code: '4A',  number: 4,  letter: 'A', standard: 'F Minor',  shortStandard: 'Fm',  openKey: '9m',  pitchClass: 5,  mode: 'minor', color: '#F3DF87', textColor: '#332908', wheelColor: '#EBC84A', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '5A':  { code: '5A',  number: 5,  letter: 'A', standard: 'C Minor',  shortStandard: 'Cm',  openKey: '10m', pitchClass: 0,  mode: 'minor', color: '#EFC0A6', textColor: '#3A1D0E', wheelColor: '#E89B72', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '6A':  { code: '6A',  number: 6,  letter: 'A', standard: 'G Minor',  shortStandard: 'Gm',  openKey: '11m', pitchClass: 7,  mode: 'minor', color: '#F4B8BE', textColor: '#3D151B', wheelColor: '#E88591', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '7A':  { code: '7A',  number: 7,  letter: 'A', standard: 'D Minor',  shortStandard: 'Dm',  openKey: '12m', pitchClass: 2,  mode: 'minor', color: '#EAA3BE', textColor: '#3A1123', wheelColor: '#DE739D', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '8A':  { code: '8A',  number: 8,  letter: 'A', standard: 'A Minor',  shortStandard: 'Am',  openKey: '1m',  pitchClass: 9,  mode: 'minor', color: '#E1A4E8', textColor: '#331238', wheelColor: '#C975D9', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '9A':  { code: '9A',  number: 9,  letter: 'A', standard: 'E Minor',  shortStandard: 'Em',  openKey: '2m',  pitchClass: 4,  mode: 'minor', color: '#B7B0F2', textColor: '#1B1642', wheelColor: '#8E84E8', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '10A': { code: '10A', number: 10, letter: 'A', standard: 'B Minor',  shortStandard: 'Bm',  openKey: '3m',  pitchClass: 11, mode: 'minor', color: '#9AC6F7', textColor: '#0E2440', wheelColor: '#67A6EC', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '11A': { code: '11A', number: 11, letter: 'A', standard: 'F♯ Minor', shortStandard: 'F#m', openKey: '4m',  pitchClass: 6,  mode: 'minor', color: '#83D9F4', textColor: '#0B2D3B', wheelColor: '#4BC0E5', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },
  '12A': { code: '12A', number: 12, letter: 'A', standard: 'D♭ Minor', shortStandard: 'C#m', openKey: '5m',  pitchClass: 1,  mode: 'minor', color: '#7AE2E0', textColor: '#0A2F2E', wheelColor: '#39CBC8', scaleSemitones: [0, 2, 3, 5, 7, 8, 10] },

  '1B':  { code: '1B',  number: 1,  letter: 'B', standard: 'B Major',  shortStandard: 'B',   openKey: '6d',  pitchClass: 11, mode: 'major', color: '#5FD7C0', textColor: '#082923', wheelColor: '#21B3A4', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '2B':  { code: '2B',  number: 2,  letter: 'B', standard: 'F♯ Major', shortStandard: 'F#',  openKey: '7d',  pitchClass: 6,  mode: 'major', color: '#6BD887', textColor: '#0B2D15', wheelColor: '#2BC16C', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '3B':  { code: '3B',  number: 3,  letter: 'B', standard: 'D♭ Major', shortStandard: 'Db',  openKey: '8d',  pitchClass: 1,  mode: 'major', color: '#B2E673', textColor: '#192C07', wheelColor: '#76C73D', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '4B':  { code: '4B',  number: 4,  letter: 'B', standard: 'A♭ Major', shortStandard: 'Ab',  openKey: '9d',  pitchClass: 8,  mode: 'major', color: '#EAD065', textColor: '#2E2305', wheelColor: '#DFB62A', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '5B':  { code: '5B',  number: 5,  letter: 'B', standard: 'E♭ Major', shortStandard: 'Eb',  openKey: '10d', pitchClass: 3,  mode: 'major', color: '#E8A886', textColor: '#331708', wheelColor: '#DF7F50', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '6B':  { code: '6B',  number: 6,  letter: 'B', standard: 'B♭ Major', shortStandard: 'Bb',  openKey: '11d', pitchClass: 10, mode: 'major', color: '#EF99A2', textColor: '#380E14', wheelColor: '#DF6675', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '7B':  { code: '7B',  number: 7,  letter: 'B', standard: 'F Major',  shortStandard: 'F',   openKey: '12d', pitchClass: 5,  mode: 'major', color: '#E489AE', textColor: '#330A1C', wheelColor: '#D25686', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '8B':  { code: '8B',  number: 8,  letter: 'B', standard: 'C Major',  shortStandard: 'C',   openKey: '1d',  pitchClass: 0,  mode: 'major', color: '#D388DE', textColor: '#2C0A31', wheelColor: '#B456C8', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '9B':  { code: '9B',  number: 9,  letter: 'B', standard: 'G Major',  shortStandard: 'G',   openKey: '2d',  pitchClass: 7,  mode: 'major', color: '#A199ED', textColor: '#15103A', wheelColor: '#7568DE', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '10B': { code: '10B', number: 10, letter: 'B', standard: 'D Major',  shortStandard: 'D',   openKey: '3d',  pitchClass: 2,  mode: 'major', color: '#79B3F2', textColor: '#0A1E3A', wheelColor: '#488FE3', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '11B': { code: '11B', number: 11, letter: 'B', standard: 'A Major',  shortStandard: 'A',   openKey: '4d',  pitchClass: 9,  mode: 'major', color: '#61CCF0', textColor: '#082633', wheelColor: '#2EAEDE', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
  '12B': { code: '12B', number: 12, letter: 'B', standard: 'E Major',  shortStandard: 'E',   openKey: '5d',  pitchClass: 4,  mode: 'major', color: '#58D7D4', textColor: '#062A29', wheelColor: '#20BABA', scaleSemitones: [0, 2, 4, 5, 7, 9, 11] },
};

export const ALL_CAMELOT_CODES: CamelotCode[] = [
  '1A', '2A', '3A', '4A', '5A', '6A', '7A', '8A', '9A', '10A', '11A', '12A',
  '1B', '2B', '3B', '4B', '5B', '6B', '7B', '8B', '9B', '10B', '11B', '12B',
];

export function formatKey(code: CamelotCode, notation: KeyNotation): string {
  const info = CAMELOT_KEYS[code];
  if (notation === 'standard') return info.shortStandard;
  if (notation === 'openkey') return info.openKey;
  return info.code;
}

export function formatFullKey(code: CamelotCode): string {
  return CAMELOT_KEYS[code].standard;
}

export function getCamelotDistance(a: CamelotCode, b: CamelotCode): number {
  const ka = CAMELOT_KEYS[a];
  const kb = CAMELOT_KEYS[b];
  const diff = Math.abs(ka.number - kb.number);
  return Math.min(diff, 12 - diff);
}

/**
 * Shifts a Camelot key by a number of semitones (e.g. +1 semitone = +7 steps on circle of fifths).
 */
export function shiftCamelotKey(code: CamelotCode, semitones: number): CamelotCode {
  if (semitones === 0) return code;
  const info = CAMELOT_KEYS[code];
  // Going up 1 semitone moves +7 positions around the Camelot wheel (circle of fifths mod 12)
  const wheelStep = ((semitones * 7) % 12 + 12) % 12;
  const nextNumber = ((info.number - 1 + wheelStep) % 12) + 1;
  return `${nextNumber}${info.letter}` as CamelotCode;
}

export function getHarmonicNeighbors(code: CamelotCode): {
  same: CamelotCode;
  minusOne: CamelotCode;
  plusOne: CamelotCode;
  relative: CamelotCode;
  energyBoost: CamelotCode;
} {
  const info = CAMELOT_KEYS[code];
  const wrap = (n: number) => ((n - 1 + 12) % 12) + 1;
  return {
    same: code,
    minusOne: `${wrap(info.number - 1)}${info.letter}` as CamelotCode,
    plusOne: `${wrap(info.number + 1)}${info.letter}` as CamelotCode,
    relative: `${info.number}${info.letter === 'A' ? 'B' : 'A'}` as CamelotCode,
    energyBoost: `${wrap(info.number + 2)}${info.letter}` as CamelotCode,
  };
}

export type CompatibilityTier = 'perfect' | 'adjacent' | 'relative' | 'energy' | 'clash';

export interface CompatibilityResult {
  score: number; // 0..100
  tier: CompatibilityTier;
  badge: string;
  label: string;
}

export function getCompatibility(source: CamelotCode, target: CamelotCode): CompatibilityResult {
  const sa = CAMELOT_KEYS[source];
  const tb = CAMELOT_KEYS[target];
  const dist = getCamelotDistance(source, target);

  if (source === target) {
    return { score: 100, tier: 'perfect', badge: '=', label: 'Tonalité identique' };
  }
  if (sa.number === tb.number && sa.letter !== tb.letter) {
    return { score: 92, tier: 'relative', badge: 'R', label: 'Majeur / Mineur relatif' };
  }
  if (dist === 1 && sa.letter === tb.letter) {
    const isPlus = ((tb.number - sa.number + 12) % 12) === 1;
    return {
      score: 94,
      tier: 'adjacent',
      badge: isPlus ? '+1' : '-1',
      label: isPlus ? 'Transition +1 Camelot' : 'Transition -1 Camelot',
    };
  }
  if (dist === 2 && sa.letter === tb.letter) {
    return { score: 78, tier: 'energy', badge: '⚡', label: 'Boost d’énergie (+2)' };
  }
  if (dist === 7 && sa.letter === tb.letter) {
    return { score: 74, tier: 'energy', badge: '↑', label: 'Haussé +1 demi-ton' };
  }
  return { score: Math.max(10, 50 - dist * 8), tier: 'clash', badge: '·', label: 'Éloigné' };
}

export function pitchClassModeToCamelot(pitchClass: number, mode: 'major' | 'minor'): CamelotCode {
  for (const key of ALL_CAMELOT_CODES) {
    const info = CAMELOT_KEYS[key];
    if (info.pitchClass === pitchClass && info.mode === mode) {
      return key;
    }
  }
  return '8A';
}

export function getSuggestedTracks(
  anchor: Track,
  library: Track[],
  filter: IdeaFilter
): Track[] {
  const candidates = library.filter((t) => {
    if (t.id === anchor.id) return false;
    const compat = getCompatibility(anchor.camelot, t.camelot);
    const keyMatch =
      (filter.sameKey && compat.tier === 'perfect') ||
      (filter.adjacentKey && compat.tier === 'adjacent') ||
      (filter.relativeMajorMinor && compat.tier === 'relative') ||
      (filter.energyBoost && compat.tier === 'energy');
    if (!keyMatch) return false;
    if (Math.abs(t.bpm - anchor.bpm) > filter.bpmRange) return false;
    if (filter.matchChordPace && t.chordPace !== anchor.chordPace) return false;
    return true;
  });

  return candidates.sort((a, b) => {
    const scoreA = getCompatibility(anchor.camelot, a.camelot).score - Math.abs(a.bpm - anchor.bpm) * 1.5;
    const scoreB = getCompatibility(anchor.camelot, b.camelot).score - Math.abs(b.bpm - anchor.bpm) * 1.5;
    return scoreB - scoreA;
  });
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function pitchClassToFreq(pitchClass: number, octave: number): number {
  const midi = (octave + 1) * 12 + pitchClass;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function romanToSemitoneOffset(symbol: string, mode: 'minor' | 'major'): number {
  const clean = symbol.trim().replace(/[^ivIVb#]/g, '').toLowerCase();
  const minorMap: Record<string, number> = {
    i: 0, bii: 1, ii: 2, iii: 3, iv: 5, v: 7, vi: 8, vii: 10,
  };
  const majorMap: Record<string, number> = {
    i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11,
  };
  return (mode === 'minor' ? minorMap[clean] : majorMap[clean]) ?? 0;
}
