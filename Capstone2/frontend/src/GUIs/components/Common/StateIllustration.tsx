import type { StateVariant } from './dataStateModel';

/** Static outline icon for shell notices and other narrow contexts. */
export function StateInlineIcon({ variant }: { variant: StateVariant }) {
  return <svg className="et-state-inline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {variant === 'empty' ? <><path d="m4 4-2 10v6h20v-6L20 4H4ZM2 14h6l2 3h4l2-3h6" /></>
      : variant === 'unauthorized' || variant === 'forbidden' ? <><path d="m12 3 8 3v6c0 5-5 8-8 9-3-1-8-4-8-9V6Z"/><rect x="8" y="10" width="8" height="6" rx="1"/><path d="M10 10V8a2 2 0 0 1 4 0v2"/></>
      : variant === 'network' ? <><path d="m3 3 18 18M2 8a16 16 0 0 1 4-2m4-1a16 16 0 0 1 12 3M5 12a11 11 0 0 1 5-2m5 1 4 1M8 16a6 6 0 0 1 5-1"/><path d="M12 20h.01"/></>
      : <><circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/></>}
  </svg>;
}

/** Local artwork with consistent rounded, Lucide-style outline strokes. */
export function StateIllustration({ variant }: { variant: StateVariant }) {
  return <svg className="et-state-art" viewBox="0 0 160 140" fill="none" aria-hidden="true" focusable="false">
    <ellipse cx="80" cy="124" rx="44" ry="5" fill="#DCEBE3" opacity=".65" />
    <circle cx="80" cy="65" r="54" fill="#EAF8F1" />
    <g className="et-state-float" stroke="#078444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {variant === 'error' || variant === 'network' ? <>
        <path d="M61 94H49a20 20 0 0 1-2-40 30 30 0 0 1 58-5 23 23 0 0 1 8 44h-12" fill="white" />
        {variant === 'network' ? <><path d="m66 65 12 12m6 6 12 12M62 74a28 28 0 0 1 36-2M70 84a15 15 0 0 1 9-3m10 3 2 2"/><circle cx="80" cy="96" r="2" fill="#078444" /></>
          : <><rect x="61" y="68" width="38" height="37" rx="7" fill="#F4F8F6"/><path d="M71 78h18M71 87h9m-8 11 5-5m6 5-5-5"/><circle cx="89" cy="97" r="1"/></>}
      </> : variant === 'not-found' ? <>
        <path d="M50 34h38l18 18v49a6 6 0 0 1-6 6H50a6 6 0 0 1-6-6V40a6 6 0 0 1 6-6Z" fill="white"/>
        <path d="M87 34v19h19M57 54h15M57 65h17M57 76h10" stroke="#9ACDB1"/>
        <circle cx="93" cy="84" r="20" fill="#EAF8F1"/><path d="m108 100 14 14M87 84h12"/>
      </> : variant === 'empty' ? <>
        <path d="m45 70 14-24h42l14 24v34a6 6 0 0 1-6 6H51a6 6 0 0 1-6-6Z" fill="white"/>
        <path d="M46 75h20l5 10h18l5-10h20"/>
        <path d="M68 40V28m23 12 6-9M56 44l-8-7" stroke="#9ACDB1"/>
      </> : variant === 'unavailable' ? <>
        <rect x="42" y="41" width="76" height="64" rx="9" fill="white"/>
        <path d="M43 57h74M53 49h1m7 0h1m7 0h1" stroke="#9ACDB1"/>
        <circle cx="80" cy="81" r="16" fill="#EAF8F1"/><path d="M80 71v11l7 4"/>
      </> : <>
        <path d="m80 29 32 13v25c0 23-17 36-32 44-15-8-32-21-32-44V42Z" fill="white"/>
        {variant === 'unauthorized' ? <><circle cx="80" cy="58" r="9" fill="#EAF8F1"/><path d="M65 85a15 15 0 0 1 30 0"/></>
          : <><rect x="65" y="65" width="30" height="25" rx="5" fill="#EAF8F1"/><path d="M71 65v-8a9 9 0 0 1 18 0v8m-9 11v5"/></>}
      </>}
    </g>
    <g className="et-state-spark" stroke="#9ACDB1" strokeWidth="2" strokeLinecap="round"><path d="M127 43v8m-4-4h8M29 83v6m-3-3h6"/><circle cx="119" cy="108" r="2" fill="#9ACDB1" stroke="none"/></g>
  </svg>;
}
