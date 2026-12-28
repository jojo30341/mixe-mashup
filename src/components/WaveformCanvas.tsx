import { useEffect, useRef } from 'react';
import { Search, Minus, Plus } from 'lucide-react';
import type { CuePoint, Track } from '../types/audio';
import { formatTime } from '../utils/camelot';

interface WaveformCanvasProps {
  track: Track;
  currentTime: number;
  zoom: number;
  loopStart: number | null;
  loopEnd: number | null;
  onSeek: (time: number) => void;
  onJumpToCue: (cue: CuePoint) => void;
  onZoomChange: (nextZoom: number) => void;
  onInspectChords?: () => void;
}

export function WaveformCanvas({
  track,
  currentTime,
  zoom,
  loopStart,
  loopEnd,
  onSeek,
  onJumpToCue,
  onZoomChange,
  onInspectChords,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const safeDuration = Math.max(1, track.duration);
  const progress = Math.max(0, Math.min(1, currentTime / safeDuration));

  // Windowed viewport when zoom > 1
  const viewSpan = 1 / Math.max(1, Math.min(4, zoom));
  let viewStart = 0;
  if (viewSpan < 1) {
    viewStart = Math.max(0, Math.min(1 - viewSpan, progress - viewSpan * 0.42));
  }
  const viewEnd = viewStart + viewSpan;

  const ratioToX = (ratio: number) => ((ratio - viewStart) / viewSpan) * 100;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // 1. Background fill
    ctx.fillStyle = '#0D0E12';
    ctx.fillRect(0, 0, width, height);

    // 2. Alternating beatgrid stripes
    const numStripes = Math.round(24 * zoom);
    const stripeW = width / numStripes;
    for (let i = 0; i < numStripes; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.fillRect(i * stripeW, 0, stripeW, height);
      }
    }

    // 3. Loop highlight region
    if (loopStart !== null && loopEnd !== null && loopEnd > loopStart) {
      const lx1 = (ratioToX(loopStart / safeDuration) / 100) * width;
      const lx2 = (ratioToX(loopEnd / safeDuration) / 100) * width;
      ctx.fillStyle = 'rgba(47, 158, 245, 0.22)';
      ctx.fillRect(lx1, 0, Math.max(2, lx2 - lx1), height);
      ctx.fillStyle = 'rgba(91, 184, 255, 0.85)';
      ctx.fillRect(lx1, 0, 2, height);
      ctx.fillRect(lx2 - 2, 0, 2, height);
    }

    // 4. Center waveform axis
    const midY = height * 0.54;
    const maxAmp = height * 0.36;

    // 5. Render mirrored waveform bars (pink/rose core with lavender-blue top/bottom harmonic sheen)
    const peaks = track.waveform;
    const barGap = 1;
    const barCount = Math.floor(width / 2);
    for (let x = 0; x < barCount; x++) {
      const ratio = viewStart + (x / barCount) * viewSpan;
      const idx = Math.min(peaks.length - 1, Math.max(0, Math.floor(ratio * peaks.length)));
      const peak = peaks[idx] ?? 0.2;
      const amp = Math.max(2, peak * maxAmp);
      const px = x * 2;
      const played = ratio <= progress;

      // Subtle color gradient inspired by Mixed In Key 12 waveform
      const grad = ctx.createLinearGradient(0, midY - amp, 0, midY + amp);
      if (played) {
        grad.addColorStop(0, '#9EC3F2');
        grad.addColorStop(0.24, '#D9A7C7');
        grad.addColorStop(0.5, '#F2C1CF');
        grad.addColorStop(0.76, '#D1A0C2');
        grad.addColorStop(1, '#8CB8EE');
      } else {
        grad.addColorStop(0, '#7898C4');
        grad.addColorStop(0.25, '#BE88A8');
        grad.addColorStop(0.5, '#E4A8BA');
        grad.addColorStop(0.75, '#B47FA0');
        grad.addColorStop(1, '#6C8BB6');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(px, midY - amp, 2 - barGap * 0.35, amp * 2);
    }

    // Subtle baseline divider
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, midY, width, 1);

    // 6. Cue vertical thin stems
    track.cues.forEach((cue) => {
      const r = cue.time / safeDuration;
      if (r < viewStart || r > viewEnd) return;
      const cx = (ratioToX(r) / 100) * width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(cx, 0, 1, height);
    });

    // 7. Playhead yellow vertical line
    if (progress >= viewStart && progress <= viewEnd) {
      const px = (ratioToX(progress) / 100) * width;
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(px - 1, 0, 2.2, height);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.fillRect(px - 4, 0, 8, height);
    }
  }, [track, currentTime, zoom, viewStart, viewEnd, viewSpan, progress, loopStart, loopEnd, safeDuration]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetRatio = viewStart + xRatio * viewSpan;
    onSeek(targetRatio * safeDuration);
  };

  // Find active cue (closest cue <= currentTime)
  const activeCueId = track.cues.reduce<string | null>((acc, cue) => {
    if (cue.time <= currentTime + 0.5) return cue.id;
    return acc;
  }, track.cues[0]?.id ?? null);

  return (
    <div className="flex flex-col gap-1">
      {/* Top Timestamps + Main Waveform Box */}
      <div className="relative rounded-md overflow-hidden border border-[#2C313A] bg-[#0D0E12] select-none">
        {/* Timestamp row overlaid cleanly inside top edge */}
        <div className="flex items-center justify-between px-2 py-0.5 text-[10px] font-mono tabular-nums text-[#AEB6C2] bg-[#0B0C10]/90 border-b border-white/5">
          <span>{formatTime(currentTime)}</span>
          <span className="text-[#7E8796]">
            {track.sourceType === 'local' && track.confidence ? `Confiance clé ${track.confidence}%` : ''}
          </span>
          <span>{formatTime(track.duration)}</span>
        </div>

        {/* Interactive Waveform Surface */}
        <div
          ref={containerRef}
          onClick={handleCanvasClick}
          className="relative h-[86px] w-full cursor-pointer"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />

          {/* Cue Flags */}
          {track.cues.map((cue, idx) => {
            const r = cue.time / safeDuration;
            if (r < viewStart - 0.02 || r > viewEnd + 0.02) return null;
            const leftPct = ratioToX(r);
            const isActive = cue.id === activeCueId;
            return (
              <button
                key={cue.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onJumpToCue(cue);
                }}
                style={{ left: `${Math.max(0, Math.min(93, leftPct))}%` }}
                title={`${cue.label} · ${formatTime(cue.time)}`}
                className={`absolute top-1.5 z-10 px-1.5 py-[1px] rounded-[2px] text-[9.5px] font-semibold leading-tight whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FDF4B5] text-[#111316] shadow-sm'
                    : 'bg-[#D6DADF]/90 hover:bg-white text-[#14171B]'
                }`}
              >
                {idx === 0 && cue.label.length > 5 ? cue.label : cue.label}
              </button>
            );
          })}

          {/* Waveform Zoom Controls */}
          <div
            className="absolute right-1.5 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-0.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(4, zoom + 0.5))}
              aria-label="Zoom avant forme d'onde"
              className="w-5 h-5 rounded bg-[#181B21]/85 hover:bg-[#2A2F3A] border border-white/15 flex items-center justify-center text-[#D0D6E0] cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(1, zoom - 0.5))}
              aria-label="Zoom arrière forme d'onde"
              className="w-5 h-5 rounded bg-[#181B21]/85 hover:bg-[#2A2F3A] border border-white/15 flex items-center justify-center text-[#D0D6E0] cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
          </div>

          {/* Energy Segment Badges at Bottom of Waveform */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[16px] flex items-center bg-[#090B0E]/75 border-t border-white/5">
            {track.energySegments.map((seg, i) => {
              const startPct = ratioToX(seg.startRatio);
              const endPct = ratioToX(seg.endRatio);
              if (endPct <= 0 || startPct >= 100) return null;
              const clippedStart = Math.max(0, startPct);
              const clippedEnd = Math.min(100, endPct);
              const widthPct = clippedEnd - clippedStart;
              const isMidActive = progress >= seg.startRatio && progress < seg.endRatio;
              return (
                <div
                  key={i}
                  style={{ left: `${clippedStart}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 bottom-0 flex items-center justify-center text-[9.5px] font-mono tabular-nums border-r border-white/10 ${
                    isMidActive ? 'bg-[#252A34]/95 text-white font-semibold' : 'text-[#9DA5B4]'
                  }`}
                >
                  {widthPct > 11 && isMidActive ? `Énergie ${seg.level}` : widthPct > 4 ? seg.level : ''}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chord Progression Strip below Waveform */}
      <div className="flex items-center gap-1.5 px-0.5">
        <div className="flex-1 h-[20px] rounded bg-[#101216] border border-[#262B33] flex items-center overflow-hidden">
          {track.chordSegments.map((seg, idx) => (
            <div
              key={idx}
              style={{ flex: Math.max(1, seg.endRatio - seg.startRatio) }}
              className={`h-full flex items-center justify-center text-[10.5px] font-mono tracking-tight ${
                idx < track.chordSegments.length - 1 ? 'border-r border-[#2B313B]' : ''
              } ${
                progress >= seg.startRatio && progress < seg.endRatio
                  ? 'text-white bg-[#222834] font-semibold'
                  : 'text-[#8F99A8]'
              }`}
            >
              {seg.symbol}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onInspectChords}
          title="Analyser la progression d'accords sur la Roue Camelot"
          className="w-5 h-5 rounded flex items-center justify-center text-[#9EA7B3] hover:text-white hover:bg-[#262B34] transition-colors cursor-pointer shrink-0"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
