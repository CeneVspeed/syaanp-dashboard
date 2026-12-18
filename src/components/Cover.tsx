import React from 'react';
import type { CoverVariant } from '../types/workspace';

interface CoverProps {
  variant: CoverVariant;
  accent: string;
  tall?: boolean;
}

/** Decorative SVG cover — same artwork as the approved prototype. */
export const Cover: React.FC<CoverProps> = React.memo(({ variant, accent, tall = false }) => {
  let inner: React.ReactNode;
  if (variant === 'orbit') {
    inner = (
      <>
        <circle cx="140" cy="40" r="34" fill="none" stroke={accent} strokeOpacity="0.35" strokeWidth="1.2" />
        <circle cx="140" cy="40" r="18" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" strokeDasharray="4 3" />
        <circle cx="140" cy="40" r="4.5" fill={accent} />
        <path d="M 10 62 Q 95 14 270 50" fill="none" stroke={accent} strokeOpacity="0.4" strokeWidth="1.2" />
      </>
    );
  } else if (variant === 'topography') {
    inner = (
      <>
        <path d="M -10 55 C 50 20, 120 70, 290 25" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="1.3" />
        <path d="M -10 38 C 65 5, 140 55, 290 12" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="1.1" />
        <path d="M -10 70 C 75 40, 155 80, 290 44" fill="none" stroke={accent} strokeOpacity="0.6" strokeWidth="1.3" />
      </>
    );
  } else if (variant === 'matrix') {
    inner = (
      <>
        <g fill={accent} fillOpacity="0.45">
          {[22, 44, 64].flatMap((cy) =>
            [35, 70, 105, 140, 175, 210].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={cx === 140 && cy === 44 ? 3.5 : 2} fillOpacity={cx === 140 && cy === 44 ? 0.9 : undefined} />)
          )}
        </g>
        <line x1="70" y1="44" x2="140" y2="44" stroke={accent} strokeOpacity="0.55" strokeWidth="1.2" />
        <line x1="140" y1="44" x2="210" y2="22" stroke={accent} strokeOpacity="0.55" strokeWidth="1.2" />
      </>
    );
  } else if (variant === 'prism') {
    inner = (
      <>
        <polygon points="140,10 182,66 98,66" fill={accent} fillOpacity="0.16" stroke={accent} strokeOpacity="0.7" strokeWidth="1.3" />
        <polygon points="162,16 202,66 122,66" fill="none" stroke={accent} strokeOpacity="0.35" strokeWidth="1.1" />
      </>
    );
  } else if (variant === 'bauhaus') {
    inner = (
      <>
        <rect x="28" y="16" width="46" height="46" rx="6" fill={accent} fillOpacity="0.2" stroke={accent} strokeOpacity="0.6" strokeWidth="1.2" />
        <circle cx="135" cy="40" r="23" fill={accent} fillOpacity="0.14" stroke={accent} strokeOpacity="0.5" strokeWidth="1.2" />
        <line x1="185" y1="18" x2="245" y2="62" stroke={accent} strokeOpacity="0.65" strokeWidth="2" />
      </>
    );
  } else {
    inner = (
      <>
        <path d="M 0 42 Q 45 12, 90 42 T 180 42 T 280 42" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="1.6" />
        <path d="M 0 54 Q 45 24, 90 54 T 180 54 T 280 54" fill="none" stroke={accent} strokeOpacity="0.3" strokeWidth="1.2" />
      </>
    );
  }
  return (
    <div className={`cover-box ${tall ? 'tall' : ''}`} style={{ background: `radial-gradient(circle at 80% 20%, ${accent}22, #070709 75%)` }}>
      <svg viewBox="0 0 280 80" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }}>
        {inner}
      </svg>
    </div>
  );
});

export const CompletionRing: React.FC<{ completed: number; total: number }> = React.memo(({ completed, total }) => {
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  const r = 9;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#B0B0BB' }} data-testid="completion-ring">
      <svg width="24" height="24" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2.5" />
        <circle cx="12" cy="12" r={r} fill="none" stroke="#10B981" strokeWidth="2.5" strokeDasharray={c.toFixed(2)} strokeDashoffset={offset.toFixed(2)} transform="rotate(-90 12 12)" strokeLinecap="round" />
      </svg>
      <span className="font-mono">{completed}/{total} done</span>
    </span>
  );
});
