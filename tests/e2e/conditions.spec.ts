import { expect, test } from '@playwright/test'

test('conditions → result: demo invitations show up as evidence and "today", with the test-data badge', async ({ page }) => {
  // Own test data (other specs may have reset the demo): jury login + quick demo, a creative invitation.
  expect((await page.request.post('/api/admin/login', { data: { password: 'e2e-demo-pass' } })).status()).toBe(200)
  expect((await page.request.post('/api/admin/demo/quick', { data: {} })).status()).toBe(201)
  // Same cookie jar as the page: an anonymous session made through the API.
  const res = await page.request.post('/api/sessions', { data: { lang: 'ru', gradeBand: '10', interests: ['creative'], baselineContacts: 0 } })
  expect(res.status()).toBe(201)

  await page.goto('/ru/conditions')
  await expect(page.getByText('Твои сферы: Творчество и медиа')).toBeVisible()
  await page.getByRole('button', { name: 'Сравнить с Темиртау' }).click()
  await expect(page.getByText('Отметь хотя бы одно условие.')).toBeVisible()

  const field = page.getByTestId('condition-field')
  await field.getByRole('button', { name: 'Очень' }).click()
  const salary = page.getByTestId('condition-salary_from')
  await salary.getByRole('button', { name: 'Важно' }).click()
  await salary.getByRole('radio', { name: /400/ }).click()
  await page.getByTestId('condition-community').getByRole('button', { name: 'Немного' }).click()
  await expect(page.getByText('Выбрано: 3 из 7')).toBeVisible()
  await page.getByRole('button', { name: 'Сравнить с Темиртау' }).click()

  await expect(page).toHaveURL(/\/ru\/result$/)
  await expect(page.getByTestId('coverage')).toContainText('1 из 3')
  await expect(page.getByTestId('verdict-field')).toHaveAttribute('data-status', 'have')
  await expect(page.getByTestId('verdict-salary_from')).toHaveAttribute('data-status', 'unknown')
  await expect(page.getByTestId('verdict-salary_from')).toContainText('371 118 ₸')
  await expect(page.getByTestId('verdict-community')).toHaveAttribute('data-status', 'unknown')
  await expect(page.getByTestId('today-pick').first()).toContainText('ТЕСТОВЫЕ ДАННЫЕ')

  // Coming back keeps the answers.
  await page.getByRole('link', { name: 'Изменить условия' }).click()
  await expect(page.getByTestId('condition-field').getByRole('button', { name: 'Очень' })).toHaveAttribute('aria-pressed', 'true')
})

test('result without a session asks to answer the questions first (kk, 360px)', async ({ page }) => {
  await page.goto('/kk/result')
  await expect(page.getByRole('link', { name: 'Сұрақтарға жауап беру' })).toBeVisible()
})

test('conditions screen fits 360px in Kazakh', async ({ page }) => {
  await page.request.post('/api/sessions', { data: { lang: 'kk', gradeBand: '9', interests: ['engineering', 'medicine'], baselineContacts: 1 } })
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('/kk/conditions')
  await page.getByTestId('condition-salary_from').getByRole('button', { name: 'Маңызды' }).click()
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width).toBeLessThanOrEqual(360)
})
