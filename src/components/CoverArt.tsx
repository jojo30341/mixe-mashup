import type { Track } from '../types/audio';

interface CoverArtProps {
  style: Track['coverStyle'];
  title: string;
  className?: string;
}

export function CoverArt({ style, title, className = 'w-14 h-7 rounded-[4px]' }: CoverArtProps) {
  const [c1, c2, c3] = style.palette;
  const monogram = (style.monogram || title.slice(0, 3)).toUpperCase();

  return (
    <div
      className={`relative overflow-hidden shrink-0 select-none border border-white/10 ${className}`}
      style={{ background: `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)` }}
      aria-label={`Pochette ${title}`}
    >
      <svg viewBox="0 0 120 60" className="w-full h-full block" preserveAspectRatio="xMidYMid slice">
        {style.motif === 'typography' && (
          <>
            <rect width="120" height="60" fill={c1} />
            <text
              x="60"
              y="44"
              textAnchor="middle"
              fill={c2}
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize={monogram.length > 3 ? '34' : '44'}
              letterSpacing="-2"
            >
              {monogram}
            </text>
          </>
        )}

        {style.motif === 'rings' && (
          <>
            <rect width="120" height="60" fill={c1} />
            <circle cx="60" cy="30" r="24" fill="none" stroke={c2} strokeWidth="3.5" opacity="0.9" />
            <circle cx="60" cy="30" r="16" fill="none" stroke={c3} strokeWidth="2" opacity="0.85" />
            <circle cx="60" cy="30" r="8" fill={c2} opacity="0.7" />
          </>
        )}

        {style.motif === 'radial' && (
          <>
            <rect width="120" height="60" fill={c1} />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <ellipse
                key={deg}
                cx="60"
                cy="30"
                rx="46"
                ry="10"
                fill="none"
                stroke={deg % 60 === 0 ? c3 : c2}
                strokeWidth="2"
                opacity="0.7"
                transform={`rotate(${deg} 60 30)`}
              />
            ))}
            <circle cx="60" cy="30" r="8" fill={c3} />
          </>
        )}

        {style.motif === 'prism' && (
          <>
            <polygon points="0,60 40,0 80,60" fill={c2} opacity="0.75" />
            <polygon points="40,60 80,0 120,60" fill={c3} opacity="0.65" />
            <circle cx="60" cy="30" r="14" fill={c1} opacity="0.8" />
            <circle cx="60" cy="30" r="6" fill={c3} />
          </>
        )}

        {style.motif === 'wave' && (
          <>
            <path d="M0 36 Q20 12 40 30 T80 28 T120 34 L120 60 L0 60 Z" fill={c2} opacity="0.85" />
            <path d="M0 44 Q25 22 50 40 T100 32 T120 42 L120 60 L0 60 Z" fill={c3} opacity="0.6" />
          </>
        )}

        {style.motif === 'horizon' && (
          <>
            <rect width="120" height="36" fill={c1} />
            <rect y="36" width="120" height="24" fill={c2} opacity="0.8" />
            <circle cx="60" cy="36" r="14" fill={c3} opacity="0.9" />
            <rect y="36" width="120" height="2" fill={c1} opacity="0.5" />
          </>
        )}

        {style.motif === 'grid' && (
          <>
            <rect width="120" height="60" fill={c1} />
            {Array.from({ length: 6 }).map((_, r) =>
              Array.from({ length: 12 }).map((__, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={c * 10 + 1}
                  y={r * 10 + 1}
                  width="7"
                  height="7"
                  rx="1"
                  fill={(r + c) % 3 === 0 ? c2 : c3}
                  opacity={(r + c) % 2 === 0 ? 0.85 : 0.28}
                />
              ))
            )}
          </>
        )}

        {style.motif === 'burst' && (
          <>
            <rect width="120" height="60" fill={c1} />
            <circle cx="60" cy="30" r="21" fill={c2} />
            <path d="M48 38 L62 12 L72 30 L58 46 Z" fill={c3} opacity="0.85" />
          </>
        )}

        {style.motif === 'vinyl' && (
          <>
            <rect width="120" height="60" fill={c1} />
            <circle cx="60" cy="30" r="26" fill="#090A0D" stroke={c2} strokeWidth="2" />
            <circle cx="60" cy="30" r="19" fill="none" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.25" />
            <circle cx="60" cy="30" r="14" fill="none" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.25" />
            <circle cx="60" cy="30" r="8" fill={c3} />
          </>
        )}

        {style.motif === 'minimal' && (
          <>
            <rect width="120" height="60" fill={c1} />
            <circle cx="38" cy="30" r="20" fill={c2} opacity="0.85" />
            <circle cx="82" cy="30" r="14" fill={c3} opacity="0.9" />
          </>
        )}
      </svg>
    </div>
  );
}
