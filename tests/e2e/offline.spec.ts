import { expect, test, type Page } from '@playwright/test'

/** The service worker takes over after the first load; later loads go through it. */
async function waitForWorker(page: Page) {
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.ready
    return Boolean(reg.active && navigator.serviceWorker.controller)
  })
}

test('a page seen before opens without network; an unseen one shows the offline page', async ({ page, context }) => {
  await page.request.post('/api/admin/login', { data: { password: 'e2e-demo-pass' } })
  await page.request.post('/api/admin/demo/quick', { data: {} })
  await page.goto('/ru')
  await waitForWorker(page)
  await page.goto('/ru/opportunities')
  await expect(page.getByTestId('opp-link').first()).toBeVisible()

  await context.setOffline(true)
  await expect(page.getByTestId('offline-banner')).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('opp-link').first()).toBeVisible()

  // Never opened on this phone: the offline page, in the same language, at the same address.
  await page.goto('/ru/rules')
  await expect(page.getByTestId('offline-page')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Нет интернета' })).toBeVisible()
  await expect(page).toHaveURL(/\/ru\/rules$/)

  // When the network is back, the page loads by itself.
  await context.setOffline(false)
  await expect(page.getByTestId('rules')).toBeVisible()
})

test('a booking made without network is kept on the phone and sent when the network is back', async ({ page, context }) => {
  await page.request.post('/api/admin/login', { data: { password: 'e2e-demo-pass' } })
  // Fresh demo invitations: earlier tests on this server may have taken the seats.
  await page.request.post('/api/admin/demo/reset', { data: {} })
  await page.request.post('/api/admin/demo/quick', { data: {} })
  await page.request.post('/api/sessions', { data: { lang: 'ru', gradeBand: '10', interests: ['it'], baselineContacts: 0 } })
  await page.goto('/ru/opportunities')
  await page.getByTestId('opp-link').first().click()
  await expect(page).toHaveURL(/\/ru\/o\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('button', { name: 'Записаться' })).toBeVisible()
  const title = (await page.getByRole('heading', { level: 1 }).textContent())!.trim()

  await context.setOffline(true)
  await page.getByRole('button', { name: 'Записаться' }).click()
  await expect(page.getByTestId('booking-queued')).toContainText('Запись сохранена на этом телефоне')

  await context.setOffline(false)
  const sent = page.getByText(`Запись на «${title}» отправлена.`)
  await expect(sent).toBeVisible()
  await page.getByRole('link', { name: 'Открыть запись' }).click()
  await expect(page).toHaveURL(/\/ru\/b\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'requested')
  await expect(page.getByTestId('parent-url')).toBeVisible()
})

test('Lite mode turns off decorations; the poster has a QR code', async ({ page }) => {
  await page.goto('/ru?lite=1')
  await expect(page.locator('html')).toHaveAttribute('data-lite', '')
  await expect(page.locator('svg[data-decor]').first()).toBeHidden()

  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/kk/poster')
  await expect(page.getByTestId('poster').locator('svg path').first()).toBeAttached()
  await expect(page.getByTestId('poster')).toContainText('/kk')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
