import { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  Minus,
  Plus,
  ChevronDown,
  ArrowUpDown,
  SlidersHorizontal,
  Download,
  Magnet,
} from 'lucide-react';
import type { CuePoint, DeckId, DeckState, KeyNotation, StemLevels, Track } from '../types/audio';
import { CAMELOT_KEYS, formatFullKey, formatKey, shiftCamelotKey } from '../utils/camelot';
import { WaveformCanvas } from './WaveformCanvas';

interface DeckPanelProps {
  deckId: DeckId;
  track: Track;
  deck: DeckState;
  masterBpm: number;
  bpmLocked: boolean;
  notation: KeyNotation;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onJumpToCue: (cue: CuePoint) => void;
  onZoomChange: (zoom: number) => void;
  onAdjustBpm: (delta: number) => void;
  onChangeLoop: (beats: number | null) => void;
  onChangeSemitone: (semitones: number) => void;
  onApplyStemPreset: (stems: StemLevels) => void;
  onAddCue: () => void;
  onSnapCue: () => void;
  onExportCueSheet: () => void;
  onSwapToDeckA?: () => void;
  onInspectChords: () => void;
}

const LOOP_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'Off', value: null },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '4', value: 4 },
  { label: '8', value: 8 },
  { label: '16', value: 16 },
  { label: '32', value: 32 },
];

const STEM_PRESETS: Array<{ label: string; stems: StemLevels }> = [
  { label: 'Tous les stems', stems: { vocals: 1, melody: 1, bass: 1, drums: 1 } },
  { label: 'Acapella (Voix)', stems: { vocals: 1, melody: 0.05, bass: 0, drums: 0 } },
  { label: 'Instrumental', stems: { vocals: 0, melody: 1, bass: 1, drums: 1 } },
  { label: 'Basse + Batterie', stems: { vocals: 0, melody: 0.08, bass: 1, drums: 1 } },
  { label: 'Mélodie seule', stems: { vocals: 0, melody: 1, bass: 0.05, drums: 0 } },
];

export function DeckPanel({
  deckId,
  track,
  deck,
  masterBpm,
  bpmLocked,
  notation,
  onTogglePlay,
  onSeek,
  onJumpToCue,
  onZoomChange,
  onAdjustBpm,
  onChangeLoop,
  onChangeSemitone,
  onApplyStemPreset,
  onAddCue,
  onSnapCue,
  onExportCueSheet,
  onSwapToDeckA,
  onInspectChords,
}: DeckPanelProps) {
  const [openMenu, setOpenMenu] = useState<'key' | 'stems' | 'loop' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    if (openMenu) document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openMenu]);

  const effectiveCamelot = shiftCamelotKey(track.camelot, deck.semitoneShift);
  const keyInfo = CAMELOT_KEYS[effectiveCamelot];
  const displayBpm = bpmLocked ? masterBpm : Math.round(track.bpm + deck.bpmOffset);
  const isTempoSynced = bpmLocked && displayBpm !== track.bpm;

  // Compute loop boundaries around nearest bar if loop is enabled
  const loopBeats = deck.loopBeats;
  const barDur = (60 / Math.max(60, track.bpm)) * (loopBeats ?? 16);
  const loopStart = loopBeats !== null ? Math.floor(deck.currentTime / barDur) * barDur : null;
  const loopEnd = loopStart !== null ? Math.min(track.duration, loopStart + barDur) : null;

  return (
    <section
      aria-label={`Platine ${deckId}`}
      ref={menuRef}
      className="studio-deck-surface rounded-lg p-3 flex flex-col justify-between gap-2.5 min-w-0 h-full"
    >
      {/* Interactive Waveform + Chord Progression */}
      <WaveformCanvas
        track={track}
        currentTime={deck.currentTime}
        zoom={deck.zoom}
        loopStart={loopStart}
        loopEnd={loopEnd}
        onSeek={onSeek}
        onJumpToCue={onJumpToCue}
        onZoomChange={onZoomChange}
        onInspectChords={onInspectChords}
      />

      {/* Transport & Title Row */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={deck.isPlaying ? `Pause Platine ${deckId}` : `Lecture Platine ${deckId}`}
          className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F9EF5] ${
            deck.isPlaying
              ? 'bg-[#2F9EF5] text-white shadow-[0_0_16px_rgba(47,158,245,0.45)]'
              : 'bg-[#F5F7FA] hover:bg-white text-[#121418] shadow-md'
          }`}
        >
          {deck.isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current translate-x-[1px]" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-medium text-[#F1F3F5] truncate leading-snug">
            {track.artist} – {track.title}
          </div>
          {track.sourceType === 'local' && (
            <div className="text-[10.5px] text-[#4BB5FF] truncate">
              Audio local importé · {track.fileName}
            </div>
          )}
        </div>

        {deckId === 'B' && onSwapToDeckA && (
          <button
            type="button"
            onClick={onSwapToDeckA}
            className="px-3 py-1.5 rounded-full bg-[#242830] hover:bg-[#303642] border border-[#383F4B] text-[11.5px] font-medium text-[#DCE2EA] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Vers platine A
          </button>
        )}
      </div>

      {/* Key / Tempo / Energy / Loop Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Camelot Badge */}
          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-[4px] font-mono font-bold text-[12.5px] tabular-nums shadow-sm"
              style={{ backgroundColor: keyInfo.color, color: keyInfo.textColor }}
            >
              {formatKey(effectiveCamelot, notation)}
            </span>
            <span className="text-[#C8CFD9] font-medium text-[12px] whitespace-nowrap">
              {formatFullKey(effectiveCamelot)}
              {deck.semitoneShift !== 0 && (
                <span className="ml-1 text-[#4BB5FF] font-mono text-[11px]">
                  ({deck.semitoneShift > 0 ? `+${deck.semitoneShift}` : deck.semitoneShift} st)
                </span>
              )}
            </span>
          </div>

          {/* Tempo Control */}
          <div className="flex items-center gap-1.5 pl-1">
            <button
              type="button"
              onClick={() => onAdjustBpm(-1)}
              aria-label={`Ralentir Platine ${deckId}`}
              className="w-5 h-5 rounded-full bg-[#262B33] hover:bg-[#343B46] border border-[#3A414E] flex items-center justify-center text-[#DCE2EA] cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustBpm(1)}
              aria-label={`Accélérer Platine ${deckId}`}
              className="w-5 h-5 rounded-full bg-[#262B33] hover:bg-[#343B46] border border-[#3A414E] flex items-center justify-center text-[#DCE2EA] cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
            <span className="text-[#8E98A7] ml-0.5">Tempo</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {isTempoSynced ? (
                <>
                  {track.bpm} <span className="text-[#4BB5FF]">→ {displayBpm}</span>
                </>
              ) : (
                displayBpm
              )}
            </span>
          </div>

          {/* Energy */}
          <div className="flex items-center gap-1 text-[#8E98A7] pl-1">
            <span>Énergie</span>
            <span className="font-mono font-semibold text-white tabular-nums">{track.energy}</span>
          </div>
        </div>

        {/* Loop Control */}
        <div className="relative flex items-center gap-1.5 bg-[#20242B] border border-[#313742] rounded-full px-2.5 py-0.5">
          <span className="text-[11px] text-[#AEB6C2]">Boucle</span>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'loop' ? null : 'loop')}
            className="flex items-center gap-1 text-[11.5px] font-mono font-semibold text-white cursor-pointer"
          >
            <span>{loopBeats === null ? 'Off' : loopBeats}</span>
            <ChevronDown className="w-3 h-3 text-[#8E98A7]" />
          </button>
          {openMenu === 'loop' && (
            <div className="absolute right-0 bottom-8 w-24 rounded-md bg-[#1D2026] border border-[#353B46] shadow-2xl py-1 z-40">
              {LOOP_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    onChangeLoop(opt.value);
                    setOpenMenu(null);
                  }}
                  className={`w-full px-3 py-1 text-left text-[11.5px] font-mono hover:bg-[#2B323D] cursor-pointer ${
                    deck.loopBeats === opt.value ? 'text-[#4BB5FF] font-semibold' : 'text-[#DCE2EA]'
                  }`}
                >
                  {opt.value === null ? 'Off' : `${opt.label} temps`}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Pitch / Change Key */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'key' ? null : 'key')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#242830] hover:bg-[#2E3440] border border-[#363D49] text-[11.5px] font-medium text-[#E5E9EF] whitespace-nowrap cursor-pointer transition-colors"
          >
            <ArrowUpDown className="w-3 h-3 text-[#9CA6B4]" />
            <span>Changer tonalité</span>
            <ChevronDown className="w-3 h-3 text-[#9CA6B4]" />
          </button>
          {openMenu === 'key' && (
            <div className="absolute left-0 bottom-9 w-44 max-h-56 overflow-y-auto rounded-md bg-[#1D2026] border border-[#353B46] shadow-2xl py-1 z-40">
              {[-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((st) => {
                const shifted = shiftCamelotKey(track.camelot, st);
                const info = CAMELOT_KEYS[shifted];
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      onChangeSemitone(st);
                      setOpenMenu(null);
                    }}
                    className={`w-full px-3 py-1.5 flex items-center justify-between text-[11.5px] hover:bg-[#2B323D] cursor-pointer ${
                      deck.semitoneShift === st ? 'bg-[#203247] text-white' : 'text-[#CFD5DF]'
                    }`}
                  >
                    <span className="font-mono">{st === 0 ? 'Originale' : `${st > 0 ? '+' : ''}${st} st`}</span>
                    <span
                      className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold"
                      style={{ backgroundColor: info.color, color: info.textColor }}
                    >
                      {formatKey(shifted, notation)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Stems Presets */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'stems' ? null : 'stems')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#242830] hover:bg-[#2E3440] border border-[#363D49] text-[11.5px] font-medium text-[#E5E9EF] whitespace-nowrap cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3 h-3 text-[#9CA6B4]" />
            <span>Stems</span>
            <ChevronDown className="w-3 h-3 text-[#9CA6B4]" />
          </button>
          {openMenu === 'stems' && (
            <div className="absolute left-0 bottom-9 w-44 rounded-md bg-[#1D2026] border border-[#353B46] shadow-2xl py-1 z-40">
              {STEM_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    onApplyStemPreset(preset.stems);
                    setOpenMenu(null);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[11.5px] text-[#DCE2EA] hover:bg-[#2B323D] cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onAddCue}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#242830] hover:bg-[#2E3440] border border-[#363D49] text-[11.5px] font-medium text-[#E5E9EF] whitespace-nowrap cursor-pointer transition-colors"
        >
          <span>Ajouter cue</span>
        </button>

        <button
          type="button"
          onClick={onSnapCue}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#242830] hover:bg-[#2E3440] border border-[#363D49] text-[11.5px] font-medium text-[#E5E9EF] whitespace-nowrap cursor-pointer transition-colors"
        >
          <Magnet className="w-3 h-3 text-[#9CA6B4]" />
          <span>Aligner cue</span>
        </button>

        <button
          type="button"
          onClick={onExportCueSheet}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#242830] hover:bg-[#2E3440] border border-[#363D49] text-[11.5px] font-medium text-[#E5E9EF] whitespace-nowrap cursor-pointer transition-colors"
        >
          <Download className="w-3 h-3 text-[#9CA6B4]" />
          <span>Exporter</span>
        </button>
      </div>
    </section>
  );
}
