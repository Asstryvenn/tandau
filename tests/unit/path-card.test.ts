import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PathCard } from '@/components/features/PathCard'

const card = (tone: 'stay' | 'go') =>
  renderToStaticMarkup(PathCard({ tone, title: tone, cta: { href: `/ru/${tone}`, label: 'Шаг' }, children: createElement('p', null, 'текст') }))
const buttonClass = (html: string) => html.match(/<a [^>]*class="([^"]+)"/)![1]!

describe('PathCard', () => {
  it('"stay" and "go" get the same button: same size and weight, only the colour token differs', () => {
    const stay = buttonClass(card('stay'))
    const go = buttonClass(card('go'))
    expect(stay).toContain('min-h-14')
    expect(stay.replaceAll('stay', 'X')).toBe(go.replaceAll('go', 'X'))
  })

  it('the cards differ only in colour too', () => {
    const strip = (html: string, tone: string) => html.replaceAll(tone, 'X')
    expect(strip(card('stay'), 'stay')).toBe(strip(card('go'), 'go'))
  })
})
