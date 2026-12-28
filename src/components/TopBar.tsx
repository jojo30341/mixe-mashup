import { useState, useRef, useEffect } from 'react';
import {
  ListMusic,
  Disc3,
  Tag,
  Compass,
  Zap,
  Settings,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Minus,
  Plus,
} from 'lucide-react';
import type { AppView } from '../types/audio';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  masterBpm: number;
  bpmLocked: boolean;
  onToggleBpmLock: () => void;
  onAdjustMasterBpm: (delta: number) => void;
  masterVolume: number;
  muted: boolean;
  onToggleMute: () => void;
  onChangeMasterVolume: (vol: number) => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof ListMusic }> = [
  { id: 'collection', label: 'Ma collection', icon: ListMusic },
  { id: 'studio', label: 'Studio Mix', icon: Disc3 },
  { id: 'tags', label: 'Éditeur de tags', icon: Tag },
  { id: 'camelot', label: 'Roue Camelot', icon: Compass },
  { id: 'guide', label: 'Guide', icon: Zap },
  { id: 'settings', label: 'Paramètres', icon: Settings },
];

export function TopBar({
  activeView,
  onSelectView,
  masterBpm,
  bpmLocked,
  onToggleBpmLock,
  onAdjustMasterBpm,
  masterVolume,
  muted,
  onToggleMute,
  onChangeMasterVolume,
}: TopBarProps) {
  const [volOpen, setVolOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setVolOpen(false);
      }
    };
    if (volOpen) document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [volOpen]);

  return (
    <header className="h-[52px] shrink-0 bg-[#14161A] border-b border-[#272B32] px-4 flex items-center justify-between gap-4 select-none z-40">
      {/* Brand + Navigation */}
      <div className="flex items-center gap-5 min-w-0">
        <button
          onClick={() => onSelectView('studio')}
          className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F9EF5] rounded-md"
        >
          <span className="relative w-7 h-7 flex items-center justify-center">
            <svg viewBox="0 0 32 32" className="w-7 h-7">
              <defs>
                <linearGradient id="hkRing" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#66D9FF" />
                  <stop offset="100%" stopColor="#2A82F0" />
                </linearGradient>
              </defs>
              <circle cx="16" cy="16" r="13" fill="none" stroke="url(#hkRing)" strokeWidth="4.2" />
              <circle cx="16" cy="16" r="7.5" fill="#14161A" stroke="rgba(102,217,255,0.35)" strokeWidth="1" />
            </svg>
          </span>
          <span className="text-[14px] font-bold tracking-tight text-white whitespace-nowrap">
            HarmoKey
          </span>
        </button>

        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectView(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F9EF5] ${
                  active
                    ? 'bg-[#1E2E42] text-[#E6F2FF] border border-[#2F6EA3]/60'
                    : 'text-[#A6AEB9] hover:text-white hover:bg-[#1E2228] border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#4BB5FF]' : 'text-[#7F8896]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right Global Master Controls */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Global BPM Lock */}
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[12px] tabular-nums ${
            bpmLocked
              ? 'bg-[#202630] border-[#38475C] text-white'
              : 'bg-[#1A1D22] border-[#2A2F37] text-[#9EA7B3]'
          }`}
        >
          <button
            onClick={onToggleBpmLock}
            title={bpmLocked ? 'Déverrouiller le BPM global (Sync actif)' : 'Verrouiller les platines au BPM global'}
            className="p-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
          >
            {bpmLocked ? (
              <Lock className="w-3.5 h-3.5 text-[#4BB5FF]" />
            ) : (
              <Unlock className="w-3.5 h-3.5 text-[#7B8494]" />
            )}
          </button>
          <button
            onClick={() => onAdjustMasterBpm(-1)}
            aria-label="Diminuer le BPM global"
            className="p-0.5 rounded hover:bg-white/10 text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="font-mono font-semibold text-[12px] min-w-[54px] text-center whitespace-nowrap">
            {masterBpm} BPM
          </span>
          <button
            onClick={() => onAdjustMasterBpm(1)}
            aria-label="Augmenter le BPM global"
            className="p-0.5 rounded hover:bg-white/10 text-[#9CA3AF] hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {/* Master Volume Button & Popover */}
        <div className="relative" ref={popRef}>
          <button
            onClick={() => setVolOpen((v) => !v)}
            onDoubleClick={onToggleMute}
            aria-label="Volume principal"
            title="Volume principal (double-clic pour couper)"
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              muted
                ? 'bg-[#2C2025] text-rose-400 border border-rose-500/40'
                : 'bg-[#2E9DF2] hover:bg-[#41A9F8] text-white shadow-[0_0_12px_rgba(46,157,242,0.35)]'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {volOpen && (
            <div className="absolute right-0 mt-2 w-48 p-3 rounded-lg bg-[#1D2026] border border-[#343942] shadow-2xl z-50">
              <div className="flex items-center justify-between text-[11px] text-[#AEB6C2] mb-2">
                <span>Volume maître</span>
                <span className="font-mono tabular-nums text-white">{muted ? 'Muet' : `${Math.round(masterVolume * 100)}%`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : masterVolume}
                onChange={(e) => onChangeMasterVolume(Number(e.target.value))}
                className="w-full studio-slider"
              />
              <button
                onClick={onToggleMute}
                className="mt-2.5 w-full py-1.5 rounded bg-[#272C35] hover:bg-[#323844] text-[11px] font-medium text-white transition-colors cursor-pointer"
              >
                {muted ? 'Rétablir le son' : 'Couper le son'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
