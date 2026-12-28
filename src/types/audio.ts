export type CamelotCode =
  | '1A' | '2A' | '3A' | '4A' | '5A' | '6A' | '7A' | '8A' | '9A' | '10A' | '11A' | '12A'
  | '1B' | '2B' | '3B' | '4B' | '5B' | '6B' | '7B' | '8B' | '9B' | '10B' | '11B' | '12B';

export type KeyNotation = 'camelot' | 'standard' | 'openkey';

export type ChordPace = 'Lent' | 'Normal' | 'Rapide';

export type AppView = 'collection' | 'studio' | 'tags' | 'camelot' | 'guide' | 'settings';

export type MixMode = 'mashup' | 'djmix';

export type DeckId = 'A' | 'B';

export interface CuePoint {
  id: string;
  label: string;
  time: number; // seconds
  color?: string;
}

export interface EnergySegment {
  startRatio: number; // 0..1
  endRatio: number; // 0..1
  level: number; // 1..10
}

export interface ChordSegment {
  symbol: string; // e.g. 'i', 'iv', 'VII', 'v', 'bII'
  startRatio: number;
  endRatio: number;
}

export interface StemLevels {
  vocals: number; // 0..1
  melody: number; // 0..1
  bass: number; // 0..1
  drums: number; // 0..1
}

export interface Track {
  id: string;
  artist: string;
  title: string;
  camelot: CamelotCode;
  bpm: number;
  energy: number; // 1..10
  genre: string;
  duration: number; // seconds
  chordPace: ChordPace;
  progression: string[];
  chordSegments: ChordSegment[];
  energySegments: EnergySegment[];
  cues: CuePoint[];
  waveform: number[]; // normalized 0..1 peaks (e.g. 240..360 samples)
  coverStyle: {
    palette: [string, string, string];
    motif: 'rings' | 'typography' | 'prism' | 'wave' | 'horizon' | 'grid' | 'radial' | 'minimal' | 'burst' | 'vinyl';
    monogram?: string;
    accent?: string;
  };
  synthStyle?: 'techhouse' | 'house' | 'techno' | 'melodic' | 'pop' | 'rock';
  sourceType: 'demo' | 'local';
  fileName?: string;
  comment?: string;
  year?: number;
  confidence?: number; // key detection confidence 0..100 for analyzed files
}

export interface DeckState {
  trackId: string;
  isPlaying: boolean;
  currentTime: number;
  bpmOffset: number; // manual pitch adjustment in BPM
  semitoneShift: number; // -6..+6
  loopBeats: number | null; // null = off, or 1, 2, 4, 8, 16, 32
  volume: number; // 0..1 (1 = 0.0 dB)
  stems: StemLevels;
  zoom: number; // 1..4
}

export interface Playlist {
  id: string;
  name: string;
  type: 'smart' | 'genre' | 'custom' | 'queue' | 'favorites';
  genreFilter?: string;
  trackIds: string[];
  icon: string;
}

export interface SavedMashup {
  id: string;
  name: string;
  mode: MixMode;
  deckATrackId: string;
  deckBTrackId: string;
  bpm: number;
  createdAt: string;
}

export interface IdeaFilter {
  sameKey: boolean;
  adjacentKey: boolean;
  relativeMajorMinor: boolean;
  energyBoost: boolean;
  bpmRange: number; // +/- BPM
  matchChordPace: boolean;
}

export interface AudioSettings {
  notation: KeyNotation;
  autoSnapCues: boolean;
  crossfadeDuration: number; // seconds for automated DJ mix test
  masterVolume: number; // 0..1
  muted: boolean;
  analysisSensitivity: 'standard' | 'high';
}

export interface LibraryFilters {
  search: string;
  key: CamelotCode | 'ALL';
  bpmMin: number;
  bpmMax: number;
  energyMin: number;
  energyMax: number;
  genre: string;
}

export interface AnalysisQueueItem {
  id: string;
  fileName: string;
  status: 'pending' | 'analyzing' | 'done' | 'error';
  progress: number;
  resultKey?: CamelotCode;
  resultBpm?: number;
  error?: string;
}
