import { juryLogin } from './helpers'
import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 360, height: 740 } })

const noSideScroll = () => document.documentElement.scrollWidth <= window.innerWidth

test('calculator: both sides in ranges with sources, living with parents drops rent at home only', async ({ page }) => {
  await page.goto('/ru/calc?away=astana&industry=it')
  const result = page.getByTestId('calc-result')
  await expect(result.locator('[data-path="stay"] h2')).toHaveText('Остаться в Темиртау')
  await expect(result.locator('[data-path="go"] h2')).toHaveText('Уехать в Астану')
  await expect(page.getByTestId('leftover-stay')).toContainText('₸')
  await expect(page.getByTestId('leftover-go')).toContainText('₸')
  await expect(page.getByRole('link', { name: /Источник: БНС/ }).first()).toBeVisible()
  expect(await page.evaluate(noSideScroll)).toBe(true)

  await page.getByLabel('Живу с родителями, за жильё не плачу').check()
  await page.getByRole('button', { name: 'Посчитать' }).click()
  await expect(page).toHaveURL(/family=1/)
  await expect(page.getByTestId('calc-result').locator('[data-path="stay"]')).toContainText('не считаем: живёшь с родителями')
  await expect(page.getByTestId('calc-result').locator('[data-path="go"]')).not.toContainText('не считаем')
})

test('ladder: official wages by industry with a date and source', async ({ page }) => {
  await page.goto('/kk/ladder')
  await expect(page.getByTestId('wages-table')).toContainText('Өнеркәсіп')
  await expect(page.getByTestId('wages-table')).toContainText('₸')
  await expect(page.getByRole('link', { name: /Дереккөз: БНС/ }).first()).toBeVisible()
  expect(await page.evaluate(noSideScroll)).toBe(true)
})

test('lesson and map show only checked organizations; the map has a point the team set', async ({ page }) => {
  expect((await juryLogin(page.request)).status()).toBe(200)
  const { orgId } = await (await page.request.post('/api/admin/demo/quick', { data: {} })).json()
  expect((await page.request.patch(`/api/admin/orgs/${orgId}`, { data: { lat: 50.0547, lng: 72.9647 } })).status()).toBe(200)
  const pending = await page.request.post('/api/admin/orgs', { data: { name: 'Демо: ждёт проверки', kind: 'business', source: 'e2e' } })
  expect(pending.status()).toBe(201)

  await page.goto('/ru/lesson?grade=11')
  const lesson = page.getByTestId('lesson')
  await expect(lesson.locator('[data-block="book"]')).toContainText('33–45 мин')
  await expect(lesson.locator('[data-block="task"]')).toContainText('«остаюсь» и «уезжаю»')
  // Other tests add demo organizations too, so the check is "checked ones only, at most three", not a name.
  const items = lesson.locator('[data-block="orgs"] li').filter({ hasText: 'проверено командой' })
  expect(await items.count()).toBeGreaterThanOrEqual(1)
  expect(await items.count()).toBeLessThanOrEqual(3)
  await expect(lesson).not.toContainText('Демо: ждёт проверки')
  expect(await page.evaluate(noSideScroll)).toBe(true)

  await page.goto('/ru/opportunities/map')
  await expect(page.getByTestId('map-org').first()).toBeVisible()
  await expect(page.getByText('Демо: ждёт проверки')).toHaveCount(0)
  await expect(page.getByTestId('org-map').locator('path.leaflet-interactive').first()).toBeAttached()
  expect(await page.evaluate(noSideScroll)).toBe(true)
})
