import { useId } from 'react'

/**
 * The Deplete mark: a bold "D" pierced by a dart, vectorized from the brand
 * PNG (LOGOPNG.png). Inline SVG so it needs no external requests and scales
 * from the 16px favicon to the landing hero.
 *
 * The gradient id MUST be unique per instance: SVG resolves url(#id) against
 * the FIRST matching id in the document — when that instance sits inside a
 * display:none subtree (the sidebar on ≥lg), every other mark referencing it
 * renders with an empty fill (the "logo missing on desktop" bug).
 */
export function DepleteMark({ className = '' }: { className?: string }): React.JSX.Element {
  // useId emits colon-wrapped ids (:r1:) — strip them, ':' breaks url(#…)
  const gid = `deplete-gold-${useId().replace(/:/g, '')}`
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6d78d" />
          <stop offset="0.55" stopColor="#e8b64a" />
          <stop offset="1" stopColor="#b8862b" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gid})`}
        d="M27 26 L61 26 C78 26 86 38 86 49 C86 62 76 75 57 75 L38 75 L48 63.5 L57 63.5 C68 63.5 74.5 56.5 74.5 49 C74.5 42.5 69.5 37.5 61 37.5 L37 37.5 Z"
      />
      <path fill={`url(#${gid})`} d="M28 42.5 L56 50 L30 73.5 L35.5 55.5 Z" />
    </svg>
  )
}

/**
 * Brand lockup (mark + wordmark, optional tagline) — ONE definition for the
 * sidebar, mobile top bar, desktop header and footer. Callers wanting the
 * hover scale put `group/brand` on their wrapping button.
 */
export function Brand({
  mark = 'h-7 w-7',
  text = 'text-[13.5px]',
  tagline = false
}: {
  /** size classes for the mark */
  mark?: string
  /** size classes for the wordmark text */
  text?: string
  tagline?: boolean
}): React.JSX.Element {
  return (
    <span className="flex items-center gap-2.5">
      <DepleteMark
        className={`${mark} shrink-0 transition-transform duration-300 group-hover/brand:scale-110`}
      />
      <span>
        <span
          className={`block font-display ${text} leading-tight font-bold tracking-[0.16em] text-zinc-100 uppercase`}
        >
          Deplete<span className="text-gold-400">.info</span>
        </span>
        {tagline && (
          <span className="block text-[9.5px] tracking-[0.18em] text-zinc-500 uppercase">
            Know before you invite
          </span>
        )}
      </span>
    </span>
  )
}
