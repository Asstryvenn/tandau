import { expect, test } from '@playwright/test'

test('student books from the list, a parent opens the link and acknowledges, the student sees it, then cancels', async ({ page, browser }) => {
  expect((await page.request.post('/api/admin/login', { data: { password: 'e2e-demo-pass' } })).status()).toBe(200)
  expect((await page.request.post('/api/admin/demo/quick', { data: {} })).status()).toBe(201)
  await page.request.post('/api/sessions', { data: { lang: 'ru', gradeBand: '11', interests: ['creative'], baselineContacts: 1 } })

  await page.goto('/ru/opportunities')
  await page.getByTestId('opp-link').filter({ hasText: 'Съёмка с фотографом' }).first().click()
  await expect(page.getByRole('heading', { name: 'Съёмка с фотографом' })).toBeVisible()
  await expect(page.getByText('Как устроена безопасность')).toBeVisible()
  await page.getByLabel(/Как к тебе обращаться/).fill('Дана')
  await page.getByRole('button', { name: 'Записаться' }).click()

  await expect(page).toHaveURL(/\/ru\/b\/[0-9a-f-]{36}$/)
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'requested')
  await expect(page.getByText('Родитель ещё не отметил, что в курсе')).toBeVisible()
  const parentUrl = await page.getByTestId('parent-url').textContent()
  expect(parentUrl).toMatch(/\/ru\/p\/[A-Za-z0-9_-]{40,}$/)

  // The parent: another phone, no student session.
  const parent = await (await browser.newContext()).newPage()
  await parent.goto(parentUrl!)
  await expect(parent.getByRole('heading', { name: 'Ваш ребёнок записался на день на работе' })).toBeVisible()
  await expect(parent.getByText('Как ребёнок подписался: Дана')).toBeVisible()
  await parent.getByRole('button', { name: 'В курсе' }).click()
  await expect(parent.getByText('Спасибо, отметка сохранена.', { exact: false })).toBeVisible()
  await parent.getByText('Пожаловаться').click()
  await parent.getByLabel('Похоже на обман').check()
  await parent.getByRole('button', { name: 'Отправить жалобу' }).click()
  await expect(parent.getByText('Жалоба отправлена.', { exact: false })).toBeVisible()

  await page.reload()
  await expect(page.getByText('Родитель отметил: в курсе')).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Отменить запись' }).click()
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'cancelled')
})

test('a made-up parent link explains what to do', async ({ page }) => {
  await page.goto('/kk/p/not-a-real-token')
  await expect(page.getByText('Сілтеме табылмады.', { exact: false })).toBeVisible()
})

test('invitation page fits 360px in Kazakh', async ({ page }) => {
  await page.request.post('/api/admin/login', { data: { password: 'e2e-demo-pass' } })
  await page.request.post('/api/admin/demo/quick', { data: {} })
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/kk/opportunities')
  await page.getByTestId('opp-link').first().click()
  await expect(page.getByText('Қауіпсіздік қалай ұйымдастырылған')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})
