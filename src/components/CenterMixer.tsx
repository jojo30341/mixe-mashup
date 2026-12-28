import { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Play,
  ListPlus,
} from 'lucide-react';
import type { DeckId, IdeaFilter, MixMode, StemLevels } from '../types/audio';
import { RotaryKnob } from './RotaryKnob';

interface VerticalFaderProps {
  value: number; // 0..1
  vuLevel: number; // 0..1
  deckId: DeckId;
  onChange: (next: number) => void;
}

function VerticalFader({ value, vuLevel, deckId, onChange }: VerticalFaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const dbLabel =
    value <= 0.01 ? '-∞ dB' : `${value >= 0.99 ? '0.0' : (20 * Math.log10(value)).toFixed(1)} dB`;

  const updateFromClientY = (clientY: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    onChange(Number(ratio.toFixed(2)));
  };

  return (
    <div className="flex flex-col items-center gap-1.5 h-full select-none py-1">
      <span className="text-[9.5px] font-mono tabular-nums text-[#AEB6C2] whitespace-nowrap">
        {dbLabel}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={`Volume Platine ${deckId}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          updateFromClientY(e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onDoubleClick={() => onChange(1)}
        className="relative flex-1 min-h-[150px] w-7 rounded-md bg-[#111317] border border-[#2C313A] flex justify-center cursor-ns-resize overflow-hidden"
      >
        {/* Center rail groove */}
        <div className="absolute top-3 bottom-3 w-[3px] rounded-full bg-[#262B33]" />

        {/* Live VU level glow inside groove */}
        <div
          className="absolute bottom-3 w-[3px] rounded-full transition-all duration-75"
          style={{
            height: `${Math.min(92, vuLevel * 92)}%`,
            background: vuLevel > 0.8 ? 'linear-gradient(0deg, #2F9EF5, #F59E0B, #EF4444)' : 'linear-gradient(0deg, #2F9EF5, #66D9FF)',
            opacity: vuLevel > 0.03 ? 0.9 : 0,
          }}
        />

        {/* Tick marks */}
        {[15, 30, 45, 60, 75, 90].map((pct) => (
          <div
            key={pct}
            style={{ top: `${pct}%` }}
            className="absolute left-1 right-1 h-px bg-white/10 pointer-events-none"
          />
        ))}

        {/* Fader thumb */}
        <div
          style={{ bottom: `calc(${value * 100}% - 10px)` }}
          className="absolute left-1/2 -translate-x-1/2 w-[26px] h-[16px] rounded-[4px] bg-gradient-to-b from-white to-[#CFD5DE] border border-white/80 shadow-[0_2px_6px_rgba(0,0,0,0.65)] pointer-events-none"
        >
          <div className="absolute inset-x-1.5 top-1/2 -translate-y-1/2 h-[1.5px] bg-[#2C323B]/60 rounded-full" />
        </div>
      </div>
    </div>
  );
}

interface CenterMixerProps {
  deckAStems: StemLevels;
  deckBStems: StemLevels;
  deckAVolume: number;
  deckBVolume: number;
  vuA: number;
  vuB: number;
  crossfader: number;
  mixMode: MixMode;
  suggestionIndex: number;
  suggestionCount: number;
  ideaFilter: IdeaFilter;
  isTestingMix: boolean;
  onChangeStem: (deckId: DeckId, key: keyof StemLevels, value: number) => void;
  onChangeVolume: (deckId: DeckId, value: number) => void;
  onChangeCrossfader: (value: number) => void;
  onChangeMixMode: (mode: MixMode) => void;
  onPrevSuggestion: () => void;
  onNextSuggestion: () => void;
  onChangeIdeaFilter: (next: IdeaFilter) => void;
  onTestMix: () => void;
  onSaveToPlaylist: () => void;
}

export function CenterMixer({
  deckAStems,
  deckBStems,
  deckAVolume,
  deckBVolume,
  vuA,
  vuB,
  crossfader,
  mixMode,
  suggestionIndex,
  suggestionCount,
  ideaFilter,
  isTestingMix,
  onChangeStem,
  onChangeVolume,
  onChangeCrossfader,
  onChangeMixMode,
  onPrevSuggestion,
  onNextSuggestion,
  onChangeIdeaFilter,
  onTestMix,
  onSaveToPlaylist,
}: CenterMixerProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    if (filterOpen) document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [filterOpen]);

  return (
    <div className="flex items-stretch gap-2 h-full shrink-0">
      {/* Deck A Stems + Channel Fader */}
      <div className="flex items-stretch gap-2 px-1.5 py-2 studio-deck-surface rounded-lg">
        <div className="flex flex-col justify-between gap-1.5 py-0.5">
          <RotaryKnob label="Voix" value={deckAStems.vocals} onChange={(v) => onChangeStem('A', 'vocals', v)} />
          <RotaryKnob label="Mélodie" value={deckAStems.melody} onChange={(v) => onChangeStem('A', 'melody', v)} />
          <RotaryKnob label="Basse" value={deckAStems.bass} onChange={(v) => onChangeStem('A', 'bass', v)} />
          <RotaryKnob label="Batterie" value={deckAStems.drums} onChange={(v) => onChangeStem('A', 'drums', v)} />
        </div>
        <VerticalFader value={deckAVolume} vuLevel={vuA} deckId="A" onChange={(v) => onChangeVolume('A', v)} />
      </div>

      {/* Center Suggestions & Crossfader Console */}
      <div className="studio-deck-surface rounded-lg p-3 w-[176px] flex flex-col justify-between items-stretch gap-2.5">
        {/* Mashup / DJ Mix Toggle */}
        <div className="flex items-center p-0.5 rounded-full bg-[#101216] border border-[#2B303A]">
          <button
            type="button"
            onClick={() => onChangeMixMode('mashup')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
              mixMode === 'mashup'
                ? 'bg-[#E9EDF2] text-[#111316] shadow-sm'
                : 'text-[#9DA5B4] hover:text-white'
            }`}
          >
            Mashup
          </button>
          <button
            type="button"
            onClick={() => onChangeMixMode('djmix')}
            className={`flex-1 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap transition-colors cursor-pointer ${
              mixMode === 'djmix'
                ? 'bg-[#E9EDF2] text-[#111316] shadow-sm'
                : 'text-[#9DA5B4] hover:text-white'
            }`}
          >
            DJ Mix
          </button>
        </div>

        {/* Suggested Tracks Navigator */}
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-[11px] text-[#9EA7B3] font-medium">Pistes suggérées</span>
          <div className="w-full flex items-center justify-between px-1">
            <button
              type="button"
              onClick={onPrevSuggestion}
              disabled={suggestionCount === 0}
              aria-label="Suggestion précédente"
              className="w-7 h-7 rounded-full bg-[#242830] hover:bg-[#323845] disabled:opacity-40 flex items-center justify-center text-[#DCE2EA] cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[12.5px] font-mono tabular-nums font-medium text-white">
              {suggestionCount === 0 ? '0 / 0' : `${suggestionIndex + 1} / ${suggestionCount}`}
            </span>
            <button
              type="button"
              onClick={onNextSuggestion}
              disabled={suggestionCount === 0}
              aria-label="Suggestion suivante"
              className="w-7 h-7 rounded-full bg-[#2E9DF2] hover:bg-[#41A9F8] disabled:opacity-40 flex items-center justify-center text-white shadow-[0_0_10px_rgba(46,157,242,0.35)] cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2 relative" ref={popRef}>
          <button
            type="button"
            onClick={() => setFilterOpen((o) => !o)}
            className="w-full py-1.5 px-2.5 rounded-full bg-[#242830] hover:bg-[#2F3542] border border-[#383F4B] text-[11.5px] font-medium text-[#E6EBF2] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#9CA6B4]" />
            <span>Filtre d’idées</span>
          </button>

          {filterOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 top-9 w-60 p-3 rounded-lg bg-[#1D2026] border border-[#353C48] shadow-2xl z-50 text-[11.5px]">
              <div className="font-semibold text-white mb-2">Règles de compatibilité</div>
              <div className="space-y-1.5">
                {[
                  { key: 'sameKey' as const, label: 'Même tonalité (=)' },
                  { key: 'adjacentKey' as const, label: 'Voisines Camelot (±1)' },
                  { key: 'relativeMajorMinor' as const, label: 'Relatif Maj / Min (R)' },
                  { key: 'energyBoost' as const, label: "Boost d'énergie (+2)" },
                  { key: 'matchChordPace' as const, label: "Même rythme d'accords" },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-2 text-[#C8CFD9] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ideaFilter[opt.key]}
                      onChange={(e) => onChangeIdeaFilter({ ...ideaFilter, [opt.key]: e.target.checked })}
                      className="rounded border-[#464E5C] bg-[#14171B] accent-[#2E9DF2]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
              <div className="mt-3 pt-2 border-t border-[#2E3440]">
                <div className="flex items-center justify-between text-[#AEB6C2] mb-1">
                  <span>Tolérance BPM</span>
                  <span className="font-mono text-white">±{ideaFilter.bpmRange}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  value={ideaFilter.bpmRange}
                  onChange={(e) => onChangeIdeaFilter({ ...ideaFilter, bpmRange: Number(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onTestMix}
            className={`w-full py-2 px-2.5 rounded-full text-[11.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              isTestingMix
                ? 'bg-[#1D74C6] text-white ring-2 ring-[#66D9FF]/50'
                : 'bg-[#2E9DF2] hover:bg-[#41A9F8] text-white shadow-[0_0_14px_rgba(46,157,242,0.3)]'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              {isTestingMix
                ? 'Arrêter test'
                : mixMode === 'mashup'
                  ? 'Tester Mashup'
                  : 'Tester mix DJ'}
            </span>
          </button>

          <button
            type="button"
            onClick={onSaveToPlaylist}
            className="w-full py-1.5 px-2.5 rounded-full bg-[#242830] hover:bg-[#2F3542] border border-[#383F4B] text-[11.5px] font-medium text-[#E6EBF2] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <ListPlus className="w-3.5 h-3.5 text-[#9CA6B4]" />
            <span>Sauver playlist</span>
          </button>
        </div>

        {/* Horizontal Crossfader */}
        <div className="pt-1 flex flex-col gap-1">
          <input
            type="range"
            min={-1}
            max={1}
            step={0.01}
            value={crossfader}
            aria-label="Crossfader Platine A vers B"
            onChange={(e) => onChangeCrossfader(Number(e.target.value))}
            onDoubleClick={() => onChangeCrossfader(0)}
            className="w-full studio-crossfader"
          />
          <div className="flex items-center justify-between text-[9.5px] font-mono text-[#7C8594] px-0.5">
            <span>A</span>
            <span className="text-[#AEB6C2]">{crossfader === 0 ? 'Centre' : crossfader < 0 ? `A ${Math.round(-crossfader * 100)}%` : `B ${Math.round(crossfader * 100)}%`}</span>
            <span>B</span>
          </div>
        </div>
      </div>

      {/* Deck B Channel Fader + Stems */}
      <div className="flex items-stretch gap-2 px-1.5 py-2 studio-deck-surface rounded-lg">
        <VerticalFader value={deckBVolume} vuLevel={vuB} deckId="B" onChange={(v) => onChangeVolume('B', v)} />
        <div className="flex flex-col justify-between gap-1.5 py-0.5">
          <RotaryKnob label="Voix" value={deckBStems.vocals} onChange={(v) => onChangeStem('B', 'vocals', v)} />
          <RotaryKnob label="Mélodie" value={deckBStems.melody} onChange={(v) => onChangeStem('B', 'melody', v)} />
          <RotaryKnob label="Basse" value={deckBStems.bass} onChange={(v) => onChangeStem('B', 'bass', v)} />
          <RotaryKnob label="Batterie" value={deckBStems.drums} onChange={(v) => onChangeStem('B', 'drums', v)} />
        </div>
      </div>
    </div>
  );
}
