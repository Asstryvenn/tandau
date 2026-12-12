import { cn } from './cn'

type Option<V extends string> = { value: V; label: string }

type Props<V extends string> = {
  name: string
  legend: string
  hint?: string
  options: Option<V>[]
  value: V | null
  onChange: (value: V) => void
  legendId?: string
}

/** One answer out of several: native radio buttons, large touch targets, works with a keyboard. */
export function ChoiceGroup<V extends string>({ name, legend, hint, options, value, onChange, legendId }: Props<V>) {
  const hintId = hint ? `${name}-hint` : undefined
  return (
    <fieldset className="space-y-4" aria-describedby={hintId}>
      <legend id={legendId} tabIndex={-1} className="text-title outline-none">
        {legend}
      </legend>
      {hint ? (
        <p id={hintId} className="text-muted">
          {hint}
        </p>
      ) : null}
      <div className="grid gap-3">
        {options.map((option, i) => {
          const checked = value === option.value
          return (
            <label
              key={option.value}
              style={{ ['--i' as string]: i }}
              className={cn(
                'rise-in pressable flex min-h-14 cursor-pointer items-center gap-3 rounded-[var(--radius-field)] border-2 bg-surface px-4 py-3 font-semibold',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]',
                checked ? 'border-accent bg-accent-soft' : 'border-line',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'grid size-6 shrink-0 place-items-center rounded-full border-2',
                  checked ? 'border-accent bg-accent' : 'border-line bg-surface',
                )}
              >
                {checked ? <span className="size-2.5 rounded-full bg-accent-ink" /> : null}
              </span>
              {option.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
