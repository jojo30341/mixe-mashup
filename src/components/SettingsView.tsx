import { RotateCcw, Download } from 'lucide-react';
import type { AudioSettings, KeyNotation } from '../types/audio';

interface SettingsViewProps {
  settings: AudioSettings;
  onChangeSettings: (next: AudioSettings) => void;
  onExportLibrary: (format: 'json' | 'csv' | 'm3u') => void;
  onResetAll: () => void;
}

export function SettingsView({
  settings,
  onChangeSettings,
  onExportLibrary,
  onResetAll,
}: SettingsViewProps) {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h1 className="text-[22px] font-bold text-white tracking-tight">Paramètres du studio</h1>
          <p className="text-[13px] text-[#9EA7B3] mt-1">
            Toutes vos préférences, playlists et modifications de tags sont sauvegardées localement dans votre navigateur.
          </p>
        </div>

        {/* Key Notation */}
        <div className="studio-panel-surface rounded-lg p-5 space-y-3">
          <h2 className="text-[14px] font-semibold text-white">Notation des tonalités</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { id: 'camelot', label: 'Camelot', desc: 'Ex. 6A, 7A, 2B' },
                { id: 'standard', label: 'Standard', desc: 'Ex. Gm, Dm, F#' },
                { id: 'openkey', label: 'Open Key', desc: 'Ex. 11m, 12m, 7d' },
              ] as Array<{ id: KeyNotation; label: string; desc: string }>
            ).map((opt) => {
              const active = settings.notation === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, notation: opt.id })}
                  className={`p-3 rounded-md border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1D2E42] border-[#2E9DF2] text-white'
                      : 'bg-[#14171C] border-[#2B313B] text-[#B8C0CC] hover:border-[#3D4554]'
                  }`}
                >
                  <div className="text-[13px] font-semibold">{opt.label}</div>
                  <div className="text-[11px] font-mono text-[#8E98A7] mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio & Mixing */}
        <div className="studio-panel-surface rounded-lg p-5 space-y-4">
          <h2 className="text-[14px] font-semibold text-white">Mixage &amp; Analyse</h2>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium text-white">Alignement automatique des Cues</div>
              <div className="text-[11.5px] text-[#8E98A7]">
                Aligne automatiquement les nouveaux points Cue sur la mesure la plus proche.
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChangeSettings({ ...settings, autoSnapCues: !settings.autoSnapCues })}
              className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                settings.autoSnapCues ? 'bg-[#2E9DF2]' : 'bg-[#2F3540]'
              }`}
            >
              <span
                className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  settings.autoSnapCues ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="pt-3 border-t border-[#252A32]">
            <div className="flex items-center justify-between text-[12.5px] mb-1.5">
              <span className="text-white font-medium">Durée de transition auto (DJ Mix)</span>
              <span className="font-mono text-[#4BB5FF] tabular-nums">{settings.crossfadeDuration} s</span>
            </div>
            <input
              type="range"
              min={2}
              max={16}
              step={1}
              value={settings.crossfadeDuration}
              onChange={(e) => onChangeSettings({ ...settings, crossfadeDuration: Number(e.target.value) })}
              className="w-full studio-slider"
            />
          </div>

          <div className="pt-3 border-t border-[#252A32]">
            <div className="flex items-center justify-between text-[12.5px] mb-1.5">
              <span className="text-white font-medium">Volume maître</span>
              <span className="font-mono text-[#4BB5FF] tabular-nums">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={settings.masterVolume}
              onChange={(e) => onChangeSettings({ ...settings, masterVolume: Number(e.target.value), muted: false })}
              className="w-full studio-slider"
            />
          </div>
        </div>

        {/* Data Management */}
        <div className="studio-panel-surface rounded-lg p-5 space-y-3">
          <h2 className="text-[14px] font-semibold text-white">Bibliothèque &amp; sauvegarde</h2>
          <div className="flex flex-wrap items-center gap-2.5">
            {(['json', 'csv', 'm3u'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => onExportLibrary(fmt)}
                className="px-3.5 py-2 rounded-full bg-[#242830] hover:bg-[#303642] border border-[#383F4B] text-[12px] font-medium text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#4BB5FF]" />
                <span>Exporter {fmt.toUpperCase()}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={onResetAll}
              className="px-3.5 py-2 rounded-full bg-[#2C1E23] hover:bg-rose-900/60 border border-rose-500/35 text-[12px] font-medium text-rose-300 flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Réinitialiser la démo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
