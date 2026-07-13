/**
 * The Deplete mark: a bold "D" pierced by a dart, vectorized from the brand
 * PNG (LOGOPNG.png). Inline SVG so it inherits no external requests and can
 * scale from the 16px favicon to the landing hero. Gold gradient is baked in —
 * it IS the brand color, independent of the surrounding text color.
 */
export function DepleteMark({ className = '' }: { className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        {/* unique-ish id per usage is unnecessary: the gradient is identical everywhere */}
        <linearGradient id="deplete-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6d78d" />
          <stop offset="0.55" stopColor="#e8b64a" />
          <stop offset="1" stopColor="#b8862b" />
        </linearGradient>
      </defs>
      <path
        fill="url(#deplete-gold)"
        d="M27 26 L61 26 C78 26 86 38 86 49 C86 62 76 75 57 75 L38 75 L48 63.5 L57 63.5 C68 63.5 74.5 56.5 74.5 49 C74.5 42.5 69.5 37.5 61 37.5 L37 37.5 Z"
      />
      <path fill="url(#deplete-gold)" d="M28 42.5 L56 50 L30 73.5 L35.5 55.5 Z" />
    </svg>
  )
}
