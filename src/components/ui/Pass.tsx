import type { ComponentProps, ReactNode } from 'react'
import { cn } from './cn'

type PassProps = Omit<ComponentProps<'article'>, 'children'> & {
  /** Main part of the pass: what it is. */
  children: ReactNode
  /** Tear-off stub: when, where, status, actions. */
  stub?: ReactNode
}

/**
 * The product's metaphor: a day at a workplace starts with a pass at the entrance.
 * Must sit on the page background (--bg): the notches are circles in that colour.
 */
export function Pass({ children, stub, className, ...rest }: PassProps) {
  return (
    <article {...rest} className={cn('pass', className)}>
      <div className="p-5">{children}</div>
      {stub ? (
        <>
          <div className="pass-tear" aria-hidden />
          <div className="p-5 pt-4">{stub}</div>
        </>
      ) : null}
    </article>
  )
}
