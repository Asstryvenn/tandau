import { juryLogin } from './helpers'
import { expect, test } from '@playwright/test'

test('a student answers the anonymous survey in Kazakh on a 360px screen; the phone remembers it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/kk')
  await page.getByRole('link', { name: 'Сауалнама' }).click()
  await expect(page.getByRole('heading', { name: 'Сауалнама: 2 минут, анонимді' })).toBeVisible()

  await page.getByRole('button', { name: 'Жауаптарды жіберу' }).click()
  await expect(page.getByText('Әр сұраққа жауап таңда.')).toBeVisible()

  const form = page.getByTestId('survey-form')
  for (const option of ['14–15', 'әзірге білмеймін', 'бірде-бір рет', 'бірде-біреуін', 'жалақы', 'жоғары оқу орнында оқу', 'мүмкін', 'кімге хабарласарымды білмеймін'])
    await form.getByText(option, { exact: true }).click()
  await expect(form.getByText('2-ден 2 таңдалды', { exact: false })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByRole('button', { name: 'Жауаптарды жіберу' }).click()
  await expect(page.getByTestId('survey-done')).toContainText('Рахмет! Жауаптар анонимді түрде сақталды.')

  await page.reload()
  await expect(page.getByTestId('survey-done')).toContainText('Осы телефоннан жауаптар жіберілген.')
})

test('the jury runs testing mode: three tasks with a timer, SUS, and sees it in the log and the export', async ({ page }) => {
  expect((await juryLogin(page.request)).status()).toBe(200)
  await page.goto('/ru/admin')
  await page.getByRole('link', { name: /Журнал доказательств/ }).click()
  await expect(page.getByRole('heading', { name: 'Журнал доказательств', level: 1 })).toBeVisible()
  await expect(page.getByText('Интервью добавляет только команда.')).toBeVisible()

  const start = page.getByTestId('test-session-form')
  await start.getByLabel('Метка респондента * (без имени)').fill('Ж-e2e')
  await start.getByLabel('Возраст').fill('15')
  await start.getByLabel('Роль *').fill('ученик 9 класса')
  await start.getByRole('button', { name: 'Начать тест' }).click()
  await expect(page.getByTestId('test-runner')).toBeVisible()

  for (let i = 0; i < 3; i++) {
    await expect(page.getByText(`задача ${i + 1} из 3`)).toBeVisible()
    if (i === 1) {
      await page.getByRole('button', { name: 'Қазақша' }).click()
      await expect(page.getByTestId('task-text')).toContainText('жұмыс берушіге бір күнге жазыл')
    }
    await page.getByRole('button', { name: 'Старт' }).click()
    await expect(page.getByTestId('timer')).toBeVisible()
    await page.getByRole('button', { name: 'Стоп' }).click()
    await page.getByText(i === 1 ? 'с подсказкой' : 'да', { exact: true }).click()
    if (i === 1) await page.getByLabel('Что мешало').fill('не сразу нашёл ссылку для родителя')
    await page.getByRole('button', { name: /^Сохранить и / }).click()
  }

  await expect(page.getByTestId('sus-form')).toBeVisible()
  const best = [5, 1, 5, 1, 5, 1, 5, 1, 5, 1]
  for (let i = 0; i < 10; i++) await page.locator(`input[name="sus-${i}"][value="${best[i]}"]`).check({ force: true })
  await page.getByRole('button', { name: 'Сохранить ответы' }).click()
  await expect(page.getByTestId('sus-done')).toContainText('SUS — 100 из 100')

  await page.getByRole('link', { name: 'К журналу доказательств' }).click()
  await expect(page.getByTestId('test-sessions')).toContainText('Ж-e2e · 15 · ученик 9 класса')
  await expect(page.getByTestId('test-sessions')).toContainText('с подсказкой')
  await page.getByRole('button', { name: 'Юзабилити-тесты' }).click()
  const md = page.getByTestId('export-text')
  await expect(md).toHaveValue(/^> ТЕСТОВЫЕ ДАННЫЕ/)
  await expect(md).toHaveValue(/\| № \| кто: возраст и роль \| задача \| справился: да \/ с подсказкой \/ нет \| время \| что мешало \|/)
  await expect(md).toHaveValue(/не сразу нашёл ссылку для родителя/)
})
