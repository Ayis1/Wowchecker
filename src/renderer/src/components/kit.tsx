import type { ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes } from 'react'

/**
 * Shared control kit: one place for the app's button/input/select/chip
 * styling. Variants:
 *  - primary: gold CTA (Save / Post / Rank)
 *  - ghost:   borderless text action (Cancel / Reset)
 *  - danger:  bordered, red on hover (Clear all)
 *  - chip:    bordered pick token (realm picks, recents)
 */
export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'chip'
export type ButtonSize = 'sm' | 'md'

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary:
    'rounded bg-gold-400 font-display font-bold tracking-[0.14em] text-ink-950 uppercase disabled:bg-ink-700 disabled:text-zinc-600',
  ghost: 'text-zinc-500 transition-colors hover:text-zinc-300 disabled:text-zinc-700',
  danger:
    'rounded border border-line-strong font-display font-semibold tracking-[0.14em] text-zinc-500 uppercase transition-colors hover:border-red-400/40 hover:text-red-400',
  chip: 'rounded border border-line-strong bg-white/[0.03] text-zinc-300 transition-colors hover:border-gold-400/40'
}

const BUTTON_SIZE: Record<ButtonVariant, Record<ButtonSize, string>> = {
  primary: { sm: 'px-2.5 py-1 text-[10px]', md: 'px-3 py-1.5 text-[10.5px]' },
  ghost: { sm: 'text-[10.5px]', md: 'text-[11.5px]' },
  danger: { sm: 'px-2 py-0.5 text-[9.5px]', md: 'px-2.5 py-1 text-[10px]' },
  chip: { sm: 'px-1.5 py-0.5 text-[11px]', md: 'px-2 py-1 text-[11.5px]' }
}

export function Button({
  variant = 'ghost',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}): React.JSX.Element {
  return (
    <button
      className={`${BUTTON_VARIANT[variant]} ${BUTTON_SIZE[variant][size]} ${className}`}
      {...props}
    />
  )
}

export function Input({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>): React.JSX.Element {
  return (
    <input
      spellCheck={false}
      className={`rounded border border-line-strong bg-ink-800 px-2 text-[12px] text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-gold-400/60 ${className}`}
      {...props}
    />
  )
}

export function Select({
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>): React.JSX.Element {
  return (
    <select
      className={`rounded-md border border-line-strong bg-ink-800 px-1.5 font-display text-[11px] text-zinc-300 uppercase outline-none focus:border-gold-400/60 ${className}`}
      {...props}
    />
  )
}

/** Exclusive chip toggle row (timeframes, key levels, M+/raid view). */
export function ChipGroup<T>({
  options,
  value,
  onChange,
  size = 'sm'
}: {
  options: { key: string; label: string; value: T }[]
  value: T
  onChange: (v: T) => void
  size?: ButtonSize
}): React.JSX.Element {
  const pad = size === 'sm' ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-[10.5px]'
  return (
    <div className="flex gap-1 rounded-lg border border-line bg-ink-850 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.value)}
          className={`rounded-md font-display font-semibold tracking-[0.12em] uppercase transition-colors ${pad} ${
            value === o.value ? 'bg-gold-400/15 text-gold-300' : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
