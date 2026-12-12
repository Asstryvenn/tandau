import type { ComponentProps } from 'react'
import { cn } from './cn'

type Props = ComponentProps<'input'> & { label: string; hint?: string; error?: string | null }

/** Label above the field; hint and error are linked to the input for screen readers. */
export function TextField({ id, label, hint, error, className, ...rest }: Props) {
  const fieldId = id ?? rest.name ?? 'field'
  const describedBy = [hint ? `${fieldId}-hint` : null, error ? `${fieldId}-error` : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('space-y-2', className)}>
      <label htmlFor={fieldId} className="block font-semibold">
        {label}
      </label>
      <input
        {...rest}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'block min-h-14 w-full rounded-[var(--radius-field)] border-2 bg-surface px-4 text-lg font-semibold tracking-wider',
          error ? 'border-danger' : 'border-line focus:border-accent',
        )}
      />
      {hint ? (
        <p id={`${fieldId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${fieldId}-error`} className="text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
