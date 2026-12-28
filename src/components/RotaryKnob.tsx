import { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number; // 0..1
  onChange: (next: number) => void;
  size?: number;
}

export function RotaryKnob({ label, value, onChange, size = 34 }: RotaryKnobProps) {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Angle maps 0..1 to -135°..+135° (at 0.5 straight up, at 1.0 full right — or let's make 1.0 full up/right)
  const angle = -135 + value * 270;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startVal: value };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const next = Math.max(0, Math.min(1, dragRef.current.startVal + dy / 110));
    onChange(Number(next.toFixed(2)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    onChange(Math.max(0, Math.min(1, Number((value + delta).toFixed(2)))));
  };

  const handleDoubleClick = () => {
    onChange(value < 0.1 ? 1 : 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(Math.min(1, Number((value + 0.05).toFixed(2))));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(Math.max(0, Number((value - 0.05).toFixed(2))));
    }
  };

  const isMuted = value <= 0.02;

  return (
    <div className="flex flex-col items-center gap-1 select-none group">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
        title={`${label} : ${Math.round(value * 100)}% (glisser ↑/↓, double-clic muet)`}
        className={`relative rounded-full cursor-ns-resize transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F9EF5] ${
          dragging ? 'ring-2 ring-[#2F9EF5]/60' : ''
        }`}
        style={{
          width: size,
          height: size,
          background: 'radial-gradient(circle at 35% 30%, #3E434C 0%, #1F2228 70%, #14161A 100%)',
          boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.16), 0 2px 5px rgba(0,0,0,0.55)',
          border: `1px solid ${isMuted ? '#4B2830' : '#404652'}`,
        }}
      >
        {/* Subtle progress ring */}
        <svg viewBox="0 0 36 36" className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
          <circle
            cx="18"
            cy="18"
            r="16.5"
            fill="none"
            stroke={isMuted ? 'rgba(239,68,68,0.3)' : 'rgba(47,158,245,0.45)'}
            strokeWidth="1.2"
            strokeDasharray={`${value * 78} 104`}
            strokeDashoffset="-13"
            transform="rotate(225 18 18)"
          />
        </svg>

        {/* Pointer needle */}
        <div
          className="absolute inset-0 flex items-start justify-center pointer-events-none"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div
            className="mt-[3px] w-[2px] h-[9px] rounded-full"
            style={{ backgroundColor: isMuted ? '#EF4444' : '#F4F6F8' }}
          />
        </div>
      </div>

      <span className={`text-[10.5px] font-medium leading-none tracking-tight ${isMuted ? 'text-rose-400/90' : 'text-[#A6AEB9] group-hover:text-white'} transition-colors`}>
        {label}
      </span>
    </div>
  );
}
