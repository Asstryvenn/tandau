import { expect, test } from '@playwright/test'

test('a student answers three questions, gets a code and comes back with it on another phone', async ({ page, browser }) => {
  await page.goto('/ru')
  await page.getByRole('link', { name: 'Узнать, что есть для меня' }).first().click()
  await expect(page).toHaveURL(/\/ru\/start$/)

  await expect(page.getByText('Вопрос 1 из 3')).toBeVisible()
  const next = page.getByRole('button', { name: 'Дальше' })
  await expect(next).toBeDisabled()
  await page.getByText('10 класс').click()
  await next.click()

  await expect(page.getByRole('group', { name: 'Что тебе интересно?' })).toBeVisible()
  for (const label of ['IT и цифровые профессии', 'Медицина', 'Образование', 'Бизнес и торговля', 'Сфера услуг']) {
    await page.getByText(label, { exact: true }).click()
  }
  await expect(page.getByText('Больше пяти выбрать нельзя', { exact: false })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Право и госслужба' })).toBeDisabled()
  await page.getByText('Сфера услуг', { exact: true }).click()
  await expect(page.getByText('Выбрано 4 из 5')).toBeVisible()
  await next.click()

  await page.getByText('Ни разу').click()
  await page.getByRole('button', { name: 'Сохранить ответы' }).click()

  const code = (await page.getByTestId('recovery-code').textContent())!.trim()
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)
  await expect(page.getByRole('heading', { name: 'Сохрани свой код' })).toBeFocused()

  // Same phone: the answers are remembered.
  await page.goto('/ru/start')
  await expect(page.getByRole('heading', { name: 'Твои ответы уже сохранены' })).toBeVisible()

  // Another phone: comes back with the code typed in lower case.
  const other = await browser.newContext()
  const phone = await other.newPage()
  await phone.goto('/ru/restore')
  await phone.getByLabel('Код из 8 знаков').fill(code.toLowerCase())
  await phone.getByRole('button', { name: 'Вернуться к ответам' }).click()
  await expect(phone).toHaveURL(/\/ru\/conditions$/)
  await phone.goto('/ru/start')
  await expect(phone.getByRole('heading', { name: 'Твои ответы уже сохранены' })).toBeVisible()
  await other.close()
})

test('a wrong code explains what to check', async ({ page }) => {
  await page.goto('/kk/restore')
  await page.getByLabel('8 таңбалы код').fill('AAAA-BBBB')
  await page.getByRole('button', { name: 'Жауаптарыма оралу' }).click()
  await expect(page.getByText('Мұндай код табылмады', { exact: false })).toBeVisible()
})

test('onboarding in Kazakh fits a 360px screen on every step', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/kk/start')
  const noOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await noOverflow()
  await page.getByText('11-сынып').click()
  await page.getByRole('button', { name: 'Әрі қарай' }).click()
  await noOverflow()
  await page.getByText('Құқық және мемлекеттік қызмет').click()
  await page.getByRole('button', { name: 'Әрі қарай' }).click()
  await noOverflow()
  await page.getByText('4 және одан көп').click()
  await page.getByRole('button', { name: 'Жауаптарды сақтау' }).click()
  await expect(page.getByTestId('recovery-code')).toBeVisible()
  await noOverflow()
  await page.screenshot({ path: 'test-results/kk-code.png', fullPage: true })
})
