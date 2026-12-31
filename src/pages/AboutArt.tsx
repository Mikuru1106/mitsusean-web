import { chart } from './titleField';

export function Playfield() {
  return <div className="zc-playfield" aria-hidden="true">
    <div className="zc-tracks">
      {[0, 1, 2, 3].map(lane => <div key={lane}><i /><i /></div>)}
    </div>
  </div>;
}

export function ProfileScore() {
  return <svg className="zc-score" viewBox="0 0 276 48" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <clipPath id="zc-note-window"><rect width="256" height="48" /></clipPath>
      <radialGradient id="zc-hit-light">
        <stop stopColor="#fff5df" />
        <stop offset=".32" stopColor="#ff9781" stopOpacity=".72" />
        <stop offset="1" stopColor="#ff665d" stopOpacity="0" />
      </radialGradient>
      <g id="zc-measure">
        <path d="M0 4V44M64 4V44M128 4V44M192 4V44" stroke="currentColor" strokeOpacity=".18" strokeDasharray="2 3" />
        {chart.map((beats, lane) => (
          <g key={lane} transform={`translate(0 ${9 + lane * 10})`} fill={lane === 0 || lane === 3 ? 'var(--accent)' : 'var(--paper)'}>
            {beats.map(beat => (
              <g key={beat} transform={`translate(${beat * 16} 0) skewX(-15)`}>
                {(beat === 4 || beat === 7) && <path d="M0-2H32V2H0Z" opacity=".38" />}
                <rect x="-3" y="-3" width="8" height="6" rx="1.2" />
              </g>
            ))}
          </g>
        ))}
      </g>
    </defs>
    <g transform="translate(20 0)">
      <path d="M0 4H256M0 14H256M0 24H256M0 34H256M0 44H256" stroke="#f2b9a9" strokeOpacity=".26" />
      <g clipPath="url(#zc-note-window)">
        <g className="zc-score-strip">
          <use href="#zc-measure" /><use href="#zc-measure" x="256" />
        </g>
      </g>
      <path d="M0 3V45" stroke="currentColor" strokeWidth="1.6" />
      <path d="M0 0L3 3L0 6L-3 3ZM0 42L3 45L0 48L-3 45Z" fill="currentColor" />
      {chart.map((_, lane) => (
        <g key={lane} className="zc-impact" transform={`translate(0 ${9 + lane * 10})`} opacity="0">
          <ellipse rx="19" ry="9" fill="url(#zc-hit-light)" />
          <path d="M-10 0L-2-1L0-5L2-1L10 0L2 1L0 5L-2 1Z" fill="#fff8eb" />
        </g>
      ))}
    </g>
  </svg>;
}

export function StartTransition() {
  return <div className="zc-transition" aria-hidden="true">
    <div className="zc-shutters"><i /><i /><i /><i /></div>
    <div className="zc-next"><b>01</b>PROFILE</div>
  </div>;
}
