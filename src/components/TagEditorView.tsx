import { useState } from 'react';
import { Download, Save, Trash2 } from 'lucide-react';
import type { CamelotCode, ChordPace, KeyNotation, Track } from '../types/audio';
import { ALL_CAMELOT_CODES, CAMELOT_KEYS, formatKey, formatTime } from '../utils/camelot';
import { CoverArt } from './CoverArt';

interface TagEditorViewProps {
  tracks: Track[];
  notation: KeyNotation;
  onUpdateTrack: (trackId: string, patch: Partial<Track>) => void;
  onDeleteTrack: (trackId: string) => void;
  onExportLibrary: (format: 'json' | 'csv' | 'm3u') => void;
}

export function TagEditorView({
  tracks,
  notation,
  onUpdateTrack,
  onDeleteTrack,
  onExportLibrary,
}: TagEditorViewProps) {
  const [selectedId, setSelectedId] = useState<string>(tracks[0]?.id ?? '');
  const selected = tracks.find((t) => t.id === selectedId) ?? tracks[0];

  const [draft, setDraft] = useState<Partial<Track>>({});

  const selectTrack = (track: Track) => {
    setSelectedId(track.id);
    setDraft({});
  };

  const getVal = <K extends keyof Track>(key: K): Track[K] => {
    return (key in draft ? draft[key] : selected?.[key]) as Track[K];
  };

  const hasChanges = Object.keys(draft).length > 0;

  const handleSave = () => {
    if (!selected || !hasChanges) return;
    onUpdateTrack(selected.id, draft);
    setDraft({});
  };

  return (
    <div className="flex-1 min-h-0 overflow-hidden p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Track List Selector */}
      <div className="lg:col-span-5 studio-panel-surface rounded-lg flex flex-col overflow-hidden min-h-0">
        <div className="px-4 py-3 border-b border-[#252A32] flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-semibold text-white">
            Éditeur de métadonnées ({tracks.length})
          </h2>
          <div className="flex items-center gap-1">
            {(['json', 'csv', 'm3u'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => onExportLibrary(fmt)}
                className="px-2 py-1 rounded bg-[#232831] hover:bg-[#2F3643] border border-[#343C4A] text-[10.5px] font-mono uppercase text-[#DCE2EA] flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-2.5 h-2.5" />
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#22262E]">
          {tracks.map((track) => {
            const active = selected?.id === track.id;
            const info = CAMELOT_KEYS[track.camelot];
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => selectTrack(track)}
                className={`w-full px-3.5 py-2 flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
                  active ? 'bg-[#1E2E42]' : 'hover:bg-[#1E222A]'
                }`}
              >
                <CoverArt style={track.coverStyle} title={track.title} className="w-11 h-6 rounded-[3px]" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-white truncate">{track.title}</div>
                  <div className="text-[10.5px] text-[#8E98A7] truncate">{track.artist}</div>
                </div>
                <span
                  className="px-1.5 py-0.5 rounded font-mono font-bold text-[10.5px]"
                  style={{ backgroundColor: info.color, color: info.textColor }}
                >
                  {formatKey(track.camelot, notation)}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#AEB6C2] w-8 text-right">
                  {track.bpm}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor Form */}
      {selected ? (
        <div className="lg:col-span-7 studio-panel-surface rounded-lg p-5 overflow-y-auto flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4 border-b border-[#262B34] pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <CoverArt style={selected.coverStyle} title={selected.title} className="w-20 h-12 rounded-md" />
              <div className="min-w-0">
                <h3 className="text-[16px] font-semibold text-white truncate">{getVal('title')}</h3>
                <p className="text-[12.5px] text-[#9EA7B3] truncate">
                  {getVal('artist')} · {formatTime(selected.duration)} · {selected.sourceType === 'local' ? 'Audio local' : 'Piste démo'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selected.sourceType === 'local' && (
                <button
                  type="button"
                  onClick={() => onDeleteTrack(selected.id)}
                  className="p-2 rounded-md bg-[#2A1D21] hover:bg-rose-900/50 text-rose-400 border border-rose-500/30 cursor-pointer"
                  title="Supprimer cette piste locale"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={!hasChanges}
                className="px-4 py-2 rounded-full bg-[#2E9DF2] hover:bg-[#41A9F8] disabled:opacity-40 text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[12px]">
            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Titre</span>
              <input
                type="text"
                value={getVal('title')}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] text-white focus:outline-none focus:border-[#2E9DF2]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Artiste</span>
              <input
                type="text"
                value={getVal('artist')}
                onChange={(e) => setDraft({ ...draft, artist: e.target.value })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] text-white focus:outline-none focus:border-[#2E9DF2]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Tonalité Camelot</span>
              <select
                value={getVal('camelot')}
                onChange={(e) => setDraft({ ...draft, camelot: e.target.value as CamelotCode })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] text-white focus:outline-none focus:border-[#2E9DF2]"
              >
                {ALL_CAMELOT_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} — {CAMELOT_KEYS[code].standard} ({CAMELOT_KEYS[code].openKey})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Genre</span>
              <input
                type="text"
                value={getVal('genre')}
                onChange={(e) => setDraft({ ...draft, genre: e.target.value })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] text-white focus:outline-none focus:border-[#2E9DF2]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Tempo (BPM)</span>
              <input
                type="number"
                min={60}
                max={200}
                value={getVal('bpm')}
                onChange={(e) => setDraft({ ...draft, bpm: Number(e.target.value) || 120 })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] font-mono text-white focus:outline-none focus:border-[#2E9DF2]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Énergie (1–10)</span>
              <input
                type="number"
                min={1}
                max={10}
                value={getVal('energy')}
                onChange={(e) => setDraft({ ...draft, energy: Math.min(10, Math.max(1, Number(e.target.value) || 5)) })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] font-mono text-white focus:outline-none focus:border-[#2E9DF2]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Rythme harmonique</span>
              <select
                value={getVal('chordPace')}
                onChange={(e) => setDraft({ ...draft, chordPace: e.target.value as ChordPace })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] text-white focus:outline-none focus:border-[#2E9DF2]"
              >
                <option value="Lent">Lent</option>
                <option value="Normal">Normal</option>
                <option value="Rapide">Rapide</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[#9EA7B3]">Année</span>
              <input
                type="number"
                min={1950}
                max={2030}
                value={getVal('year') ?? 2024}
                onChange={(e) => setDraft({ ...draft, year: Number(e.target.value) || 2024 })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] font-mono text-white focus:outline-none focus:border-[#2E9DF2]"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[#9EA7B3]">Commentaire DJ / Notes de mix</span>
              <textarea
                rows={2}
                value={getVal('comment') ?? ''}
                onChange={(e) => setDraft({ ...draft, comment: e.target.value })}
                className="px-3 py-2 rounded-md bg-[#121418] border border-[#2F3540] text-white focus:outline-none focus:border-[#2E9DF2] resize-none"
              />
            </label>
          </div>

          {/* Cue Points Overview */}
          <div className="pt-2 border-t border-[#262B34]">
            <h4 className="text-[12.5px] font-semibold text-white mb-2">
              Points Cue enregistrés ({selected.cues.length})
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {selected.cues.map((cue) => (
                <div
                  key={cue.id}
                  className="px-2.5 py-1.5 rounded bg-[#14171C] border border-[#2A303B] flex items-center justify-between text-[11px]"
                >
                  <span className="text-[#E5E9EF] font-medium truncate">{cue.label}</span>
                  <span className="font-mono text-[#8E98A7] tabular-nums">{formatTime(cue.time)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
