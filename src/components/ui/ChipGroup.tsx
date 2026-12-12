import { cn } from './cn'

type Option<V extends string> = { value: V; label: string }

type Props<V extends string> = {
  name: string
  legend: string
  hint?: string
  options: Option<V>[]
  values: V[]
  max: number
  counterText: string
  maxText: string
  onChange: (values: V[]) => void
  legendId?: string
}

/** Several answers (up to `max`): native checkboxes shown as chips. */
export function ChipGroup<V extends string>(props: Props<V>) {
  const { name, legend, hint, options, values, max, counterText, maxText, onChange, legendId } = props
  const full = values.length >= max
  const hintId = `${name}-hint`
  return (
    <fieldset className="space-y-4" aria-describedby={hintId}>
      <legend id={legendId} tabIndex={-1} className="text-title outline-none">
        {legend}
      </legend>
      <p id={hintId} className="text-muted">
        {hint}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option, i) => {
          const checked = values.includes(option.value)
          const disabled = !checked && full
          return (
            <label
              key={option.value}
              style={{ ['--i' as string]: i }}
              className={cn(
                'rise-in pressable inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-2 font-semibold',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]',
                checked ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface',
                disabled && 'cursor-not-allowed opacity-45',
              )}
            >
              <input
                type="checkbox"
                name={name}
                value={option.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(checked ? values.filter((v) => v !== option.value) : [...values, option.value])}
                className="sr-only"
              />
              {checked ? (
                <svg aria-hidden viewBox="0 0 16 16" className="size-4">
                  <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : null}
              {option.label}
            </label>
          )
        })}
      </div>
      <p className={cn('text-sm font-semibold', full ? 'text-accent' : 'text-muted')} aria-live="polite">
        {full ? maxText : counterText}
      </p>
    </fieldset>
  )
}
