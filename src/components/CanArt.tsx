import { CanItem } from '../types';
import { COLOR_MAP } from '../data/constants';

interface CanArtProps {
  can: CanItem;
  size?: 'sm' | 'md' | 'lg';
}

export function CanArt({ can, size = 'md' }: CanArtProps) {
  const colorMeta = COLOR_MAP[can.color] ?? COLOR_MAP.green;
  const accent = can.accentHex || colorMeta.hex;
  const isLight = can.color === 'white' || can.color === 'yellow' || can.color === 'silver';

  if (can.imageDataUrl) {
    return (
      <div className={`can-photo-wrap can-size-${size}`}>
        <img src={can.imageDataUrl} alt={`${can.brand} ${can.name}`} className="can-photo" />
        <div
          className="can-photo-glow"
          style={{ background: `radial-gradient(circle, ${accent}55 0%, transparent 72%)` }}
        />
      </div>
    );
  }

  const brandShort = can.brand.replace(/energy/i, '').trim().slice(0, 10).toUpperCase();
  const bodyTop = can.color === 'black' ? '#1c202d' : can.color === 'white' ? '#dbe3f2' : '#121624';
  const bodyBottom = can.color === 'black' ? '#0b0d14' : can.color === 'white' ? '#b8c4d9' : '#090b12';

  return (
    <div className={`can-svg-wrap can-size-${size}`} aria-label={`${can.brand} ${can.name}`}>
      <div
        className="can-ambient-orb"
        style={{ background: `radial-gradient(circle, ${accent}66 0%, transparent 70%)` }}
      />
      <svg viewBox="0 0 110 190" className="can-svg" role="img">
        <defs>
          <linearGradient id={`body-${can.id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={bodyBottom} />
            <stop offset="20%" stopColor={bodyTop} />
            <stop offset="38%" stopColor={accent} stopOpacity={can.color === 'white' ? '0.35' : '0.28'} />
            <stop offset="55%" stopColor={bodyTop} />
            <stop offset="85%" stopColor={bodyBottom} />
            <stop offset="100%" stopColor="#07090f" />
          </linearGradient>
          <linearGradient id={`stripe-${can.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.95" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id={`rim-${can.id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="35%" stopColor="#e2e8f0" />
            <stop offset="65%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id={`gloss-${can.id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fff" stopOpacity="0" />
            <stop offset="25%" stopColor="#fff" stopOpacity="0.24" />
            <stop offset="40%" stopColor="#fff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Bottom rim */}
        <path d="M22 169 Q55 178 88 169 L86 177 Q55 186 24 177 Z" fill={`url(#rim-${can.id})`} />
        {/* Main cylinder */}
        <rect x="18" y="24" width="74" height="147" rx="10" fill={`url(#body-${can.id})`} />
        {/* Diagonal neon energy bands */}
        <path d="M18 58 L92 38 L92 64 L18 86 Z" fill={`url(#stripe-${can.id})`} opacity="0.85" />
        <path d="M18 118 L92 98 L92 110 L18 130 Z" fill={accent} opacity="0.5" />
        {/* Neon lightning / emblem */}
        <path
          d="M59 64 L41 96 H54 L48 122 L70 86 H56 Z"
          fill={isLight ? '#0f172a' : accent}
          opacity="0.92"
        />
        {/* Metallic side borders */}
        <rect
          x="18.5"
          y="24.5"
          width="73"
          height="146"
          rx="10"
          fill="none"
          stroke={accent}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        {/* Gloss highlight */}
        <rect x="22" y="25" width="32" height="145" rx="8" fill={`url(#gloss-${can.id})`} />

        {/* Can neck + rim */}
        <path d="M18 28 Q21 16 26 14 L84 14 Q89 16 92 28 Z" fill={`url(#rim-${can.id})`} opacity="0.9" />
        <ellipse cx="55" cy="14" rx="29" ry="5.5" fill="#cbd5e1" />
        <ellipse cx="55" cy="14" rx="23" ry="3.5" fill="#475569" />
        <ellipse cx="55" cy="13.5" rx="8" ry="2.2" fill="#94a3b8" />

        {/* Brand label text */}
        <text
          x="55"
          y="46"
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="800"
          fontFamily="Chakra Petch, sans-serif"
          letterSpacing="0.8"
          fill={isLight ? '#0f172a' : '#f8fafc'}
        >
          {brandShort}
        </text>
        <text
          x="55"
          y="148"
          textAnchor="middle"
          fontSize="6.5"
          fontWeight="700"
          fontFamily="Inter, sans-serif"
          letterSpacing="0.6"
          fill={isLight ? '#1e293b' : '#cbd5e1'}
        >
          {can.volumeMl} ML
        </text>
        {can.sugarFree && (
          <g>
            <rect x="33" y="153" width="44" height="11" rx="5.5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="0.8" />
            <text
              x="55"
              y="160.8"
              textAnchor="middle"
              fontSize="5.6"
              fontWeight="700"
              fill={isLight ? '#0f172a' : accent}
            >
              ZERO SUGAR
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
