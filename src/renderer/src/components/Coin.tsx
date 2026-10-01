/** The Loonie coin: the same artwork as the app icon (build/icon.svg), simplified for small sizes. */
export function Coin({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="coin-rim" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#f6e2a4" />
          <stop offset="0.45" stopColor="#c9973a" />
          <stop offset="1" stopColor="#7d5718" />
        </linearGradient>
        <radialGradient id="coin-face" cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#f8e3a3" />
          <stop offset="0.5" stopColor="#d6a84a" />
          <stop offset="1" stopColor="#a57a28" />
        </radialGradient>
      </defs>
      <circle cx="256" cy="256" r="244" fill="url(#coin-rim)" />
      <circle cx="256" cy="256" r="204" fill="url(#coin-face)" stroke="#6e4c12" strokeOpacity="0.45" strokeWidth="10" />
      <path d="M198 152h38v154h80v38H198z" fill="#7a5517" stroke="#7a5517" strokeWidth="10" strokeLinejoin="round" />
    </svg>
  )
}
