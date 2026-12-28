import { useState, useMemo } from 'react';
import type { CamelotCode, DeckId, KeyNotation, Track } from '../types/audio';
import {
  CAMELOT_KEYS,
  formatFullKey,
  formatKey,
  getCompatibility,
  getHarmonicNeighbors,
} from '../utils/camelot';
import { CoverArt } from './CoverArt';

interface CamelotWheelViewProps {
  tracks: Track[];
  deckATrack: Track;
  deckBTrack: Track;
  notation: KeyNotation;
  onLoadTrack: (trackId: string, deckId: DeckId) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArcSlice(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sOut = polarToCartesian(cx, cy, outerR, startAngle);
  const eOut = polarToCartesian(cx, cy, outerR, endAngle);
  const sIn = polarToCartesian(cx, cy, innerR, endAngle);
  const eIn = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${sOut.x} ${sOut.y}`,
    `A ${outerR} ${outerR} 0 0 1 ${eOut.x} ${eOut.y}`,
    `L ${sIn.x} ${sIn.y}`,
    `A ${innerR} ${innerR} 0 0 0 ${eIn.x} ${eIn.y}`,
    'Z',
  ].join(' ');
}

export function CamelotWheelView({
  tracks,
  deckATrack,
  deckBTrack,
  notation,
  onLoadTrack,
}: CamelotWheelViewProps) {
  const [selectedKey, setSelectedKey] = useState<CamelotCode>(deckATrack.camelot);
  const neighbors = useMemo(() => getHarmonicNeighbors(selectedKey), [selectedKey]);

  const countByKey = useMemo(() => {
    const map: Partial<Record<CamelotCode, number>> = {};
    tracks.forEach((t) => {
      map[t.camelot] = (map[t.camelot] || 0) + 1;
    });
    return map;
  }, [tracks]);

  const compatibleTracks = useMemo(() => {
    return tracks
      .filter((t) => {
        const c = getCompatibility(selectedKey, t.camelot);
        return c.tier !== 'clash';
      })
      .sort((a, b) => getCompatibility(selectedKey, b.camelot).score - getCompatibility(selectedKey, a.camelot).score);
  }, [tracks, selectedKey]);

  const cx = 220;
  const cy = 220;
  const nums = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

  const isHighlighted = (code: CamelotCode) =>
    code === selectedKey ||
    code === neighbors.minusOne ||
    code === neighbors.plusOne ||
    code === neighbors.relative ||
    code === neighbors.energyBoost;

  const selectedInfo = CAMELOT_KEYS[selectedKey];

  return (
    <div className="flex-1 min-h-0 overflow-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Interactive SVG Camelot Wheel */}
      <div className="lg:col-span-6 studio-panel-surface rounded-lg p-5 flex flex-col items-center">
        <div className="w-full flex items-center justify-between mb-3">
          <div>
            <h2 className="text-[16px] font-semibold text-white">Roue harmonique Camelot</h2>
            <p className="text-[12px] text-[#8E98A7]">
              Cliquez sur une tonalité pour visualiser ses transitions compatibles et filtrer la bibliothèque.
            </p>
          </div>
          <span
            className="px-2.5 py-1 rounded font-mono font-bold text-[13px] shrink-0"
            style={{ backgroundColor: selectedInfo.color, color: selectedInfo.textColor }}
          >
            {formatKey(selectedKey, notation)}
          </span>
        </div>

        <svg viewBox="0 0 440 440" className="w-full max-w-[430px] select-none">
          {/* Outer ring: Major (B) */}
          {nums.map((n, idx) => {
            const code = `${n}B` as CamelotCode;
            const info = CAMELOT_KEYS[code];
            const startAngle = idx * 30 - 15;
            const endAngle = startAngle + 30;
            const mid = startAngle + 15;
            const labelPos = polarToCartesian(cx, cy, 173, mid);
            const active = code === selectedKey;
            const hl = isHighlighted(code);
            const onA = deckATrack.camelot === code;
            const onB = deckBTrack.camelot === code;
            return (
              <g key={code} onClick={() => setSelectedKey(code)} className="cursor-pointer">
                <path
                  d={describeArcSlice(cx, cy, 144, 202, startAngle, endAngle)}
                  fill={info.wheelColor}
                  opacity={active ? 1 : hl ? 0.85 : 0.34}
                  stroke={active ? '#FFFFFF' : '#14171B'}
                  strokeWidth={active ? 3 : 2}
                  className="transition-opacity duration-150 hover:opacity-95"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y - 3}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0D1117"
                  fontSize="12.5"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatKey(code, notation)}
                </text>
                <text
                  x={labelPos.x}
                  y={labelPos.y + 11}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0D1117"
                  fontSize="9"
                  fontWeight="600"
                  opacity="0.82"
                >
                  {info.shortStandard} ({countByKey[code] || 0})
                </text>
                {(onA || onB) && (
                  <circle
                    cx={polarToCartesian(cx, cy, 210, mid).x}
                    cy={polarToCartesian(cx, cy, 210, mid).y}
                    r="6"
                    fill={onA ? '#2E9DF2' : '#DF6A97'}
                    stroke="#111316"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}

          {/* Inner ring: Minor (A) */}
          {nums.map((n, idx) => {
            const code = `${n}A` as CamelotCode;
            const info = CAMELOT_KEYS[code];
            const startAngle = idx * 30 - 15;
            const endAngle = startAngle + 30;
            const mid = startAngle + 15;
            const labelPos = polarToCartesian(cx, cy, 114, mid);
            const active = code === selectedKey;
            const hl = isHighlighted(code);
            const onA = deckATrack.camelot === code;
            const onB = deckBTrack.camelot === code;
            return (
              <g key={code} onClick={() => setSelectedKey(code)} className="cursor-pointer">
                <path
                  d={describeArcSlice(cx, cy, 84, 141, startAngle, endAngle)}
                  fill={info.color}
                  opacity={active ? 1 : hl ? 0.85 : 0.34}
                  stroke={active ? '#FFFFFF' : '#14171B'}
                  strokeWidth={active ? 3 : 2}
                  className="transition-opacity duration-150 hover:opacity-95"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y - 3}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0D1117"
                  fontSize="12"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatKey(code, notation)}
                </text>
                <text
                  x={labelPos.x}
                  y={labelPos.y + 10}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#0D1117"
                  fontSize="8.5"
                  fontWeight="600"
                  opacity="0.82"
                >
                  {info.shortStandard} ({countByKey[code] || 0})
                </text>
                {(onA || onB) && (
                  <circle
                    cx={polarToCartesian(cx, cy, 74, mid).x}
                    cy={polarToCartesian(cx, cy, 74, mid).y}
                    r="5.5"
                    fill={onA ? '#2E9DF2' : '#DF6A97'}
                    stroke="#111316"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}

          {/* Center info hub */}
          <circle cx={cx} cy={cy} r="62" fill="#181B21" stroke="#2F3540" strokeWidth="1.5" />
          <text x={cx} y={cy - 14} textAnchor="middle" fill="#8E98A7" fontSize="10" fontWeight="500">
            Tonalité active
          </text>
          <text
            x={cx}
            y={cy + 8}
            textAnchor="middle"
            fill={selectedInfo.color}
            fontSize="24"
            fontWeight="800"
            fontFamily="JetBrains Mono, monospace"
          >
            {formatKey(selectedKey, notation)}
          </text>
          <text x={cx} y={cy + 28} textAnchor="middle" fill="#DCE2EA" fontSize="11.5" fontWeight="500">
            {formatFullKey(selectedKey)}
          </text>
        </svg>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11.5px] text-[#AEB6C2]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#2E9DF2]" /> Platine A ({deckATrack.camelot})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DF6A97]" /> Platine B ({deckBTrack.camelot})
          </span>
          <span>Anneau intérieur : Mineur (A)</span>
          <span>Anneau extérieur : Majeur (B)</span>
        </div>
      </div>

      {/* Right Column: Harmonic Rules & Compatible Tracks */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        {/* Harmonic Transition Cards */}
        <div className="studio-panel-surface rounded-lg p-4">
          <h3 className="text-[13.5px] font-semibold text-white mb-3">
            Transitions recommandées depuis {formatKey(selectedKey, notation)} ({formatFullKey(selectedKey)})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: 'Parfaite (=)', code: neighbors.same },
              { label: 'Descendre (-1)', code: neighbors.minusOne },
              { label: 'Monter (+1)', code: neighbors.plusOne },
              { label: 'Relatif (R)', code: neighbors.relative },
            ].map((item) => {
              const info = CAMELOT_KEYS[item.code];
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setSelectedKey(item.code)}
                  className="p-2.5 rounded-md bg-[#1D2128] hover:bg-[#252B34] border border-[#2F3542] text-left cursor-pointer transition-colors"
                >
                  <div className="text-[10.5px] text-[#8E98A7]">{item.label}</div>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      className="px-1.5 py-0.5 rounded font-mono font-bold text-[11.5px]"
                      style={{ backgroundColor: info.color, color: info.textColor }}
                    >
                      {formatKey(item.code, notation)}
                    </span>
                    <span className="text-[11px] text-[#D8DEE7]">{info.shortStandard}</span>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 p-2.5 rounded-md bg-[#1B2129] border border-[#2B3748] flex items-center justify-between text-[11.5px]">
            <span className="text-[#C8CFD9]">
              Boost d’énergie recommandé (+2 pas sur la roue) :
            </span>
            <button
              type="button"
              onClick={() => setSelectedKey(neighbors.energyBoost)}
              className="px-2 py-0.5 rounded font-mono font-bold cursor-pointer"
              style={{
                backgroundColor: CAMELOT_KEYS[neighbors.energyBoost].color,
                color: CAMELOT_KEYS[neighbors.energyBoost].textColor,
              }}
            >
              {formatKey(neighbors.energyBoost, notation)} ({CAMELOT_KEYS[neighbors.energyBoost].shortStandard})
            </button>
          </div>
        </div>

        {/* Compatible Tracks List */}
        <div className="studio-panel-surface rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#252A32] flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-white">
              Pistes harmoniquement compatibles ({compatibleTracks.length})
            </h3>
          </div>
          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#22262E]">
            {compatibleTracks.map((track) => {
              const info = CAMELOT_KEYS[track.camelot];
              const compat = getCompatibility(selectedKey, track.camelot);
              return (
                <div
                  key={track.id}
                  className="px-3.5 py-2 flex items-center gap-3 hover:bg-[#1E222A] transition-colors"
                >
                  <CoverArt style={track.coverStyle} title={track.title} className="w-12 h-6 rounded-[3px]" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-medium text-white truncate">
                      {track.artist} – {track.title}
                    </div>
                    <div className="text-[10.5px] text-[#8E98A7] flex items-center gap-2">
                      <span>{compat.label}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{track.bpm} BPM</span>
                      <span>·</span>
                      <span>Énergie {track.energy}</span>
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded font-mono font-bold text-[11px] shrink-0"
                    style={{ backgroundColor: info.color, color: info.textColor }}
                  >
                    {formatKey(track.camelot, notation)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadTrack(track.id, 'A')}
                      className="px-2 py-1 rounded bg-[#252A33] hover:bg-[#2E9DF2] text-[10.5px] font-mono font-bold text-white cursor-pointer"
                    >
                      A
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadTrack(track.id, 'B')}
                      className="px-2 py-1 rounded bg-[#252A33] hover:bg-[#DF6A97] text-[10.5px] font-mono font-bold text-white cursor-pointer"
                    >
                      B
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
