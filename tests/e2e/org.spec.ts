import { juryLogin } from './helpers'
import { expect, test, type APIRequestContext } from '@playwright/test'
import kk from '../../src/i18n/messages/kk.json' with { type: 'json' }
import ru from '../../src/i18n/messages/ru.json' with { type: 'json' }

async function teamWithQuickDemo(request: APIRequestContext) {
  expect((await juryLogin(request)).status()).toBe(200)
  const quick = await request.post('/api/admin/demo/quick', { data: {} })
  expect(quick.status()).toBe(201)
  return (await quick.json()) as { orgId: string; opportunityId: string }
}
async function loginPath(request: APIRequestContext, orgId: string, lang: 'ru' | 'kk' = 'ru') {
  const res = await request.post(`/api/admin/orgs/${orgId}/login-link`, { data: {} })
  expect(res.status()).toBe(201)
  const body = await res.json()
  return (lang === 'ru' ? body.ruPath : body.kkPath) as string
}

test('a student books, the team sends a sign-in link, the employer confirms, the student sees it with the contact', async ({ page, browser }) => {
  const team = await (await browser.newContext()).newPage()
  const { orgId, opportunityId } = await teamWithQuickDemo(team.request)

  // The jury walks the student path on a phone where it is signed in: a test session, which books test invitations.
  expect((await juryLogin(page.request)).status()).toBe(200)
  await page.request.post('/api/sessions', { data: { lang: 'ru', gradeBand: '11', interests: ['creative'], baselineContacts: 0 } })
  await page.goto(`/ru/o/${opportunityId}`)
  await page.getByLabel(/Как к тебе обращаться/).fill('Дана')
  await page.getByRole('button', { name: 'Записаться' }).click()
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'requested')

  const employer = await (await browser.newContext()).newPage()
  await employer.goto(await loginPath(team.request, orgId))
  await expect(employer.getByRole('heading', { name: 'Вход в кабинет: Демо: фотостудия' })).toBeVisible()
  await employer.getByRole('button', { name: 'Войти в кабинет' }).click()
  await expect(employer.getByTestId('org-name')).toHaveText('Демо: фотостудия')
  // No bot token in this run: the cabinet says so instead of showing a button that cannot work.
  await expect(employer.getByTestId('org-telegram')).toHaveText('Telegram-бот на этом сайте пока не подключён. Заявки видны здесь, в кабинете.')
  const card = employer.getByTestId('org-booking').filter({ hasText: 'Дана, 11 класс' })
  await expect(card).toHaveAttribute('data-status', 'requested')
  await expect(card.getByTestId('org-parent')).toHaveText('Родитель в курсе: пока нет')
  await card.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(employer.getByTestId('org-booking').filter({ hasText: 'Дана, 11 класс' })).toHaveAttribute('data-status', 'confirmed')

  await page.reload()
  await expect(page.getByTestId('booking-status')).toHaveAttribute('data-status', 'confirmed')
  await expect(page.getByText(/Контакт для связи: тестовый контакт/)).toBeVisible()
})

test('an employer publishes an invitation in three steps (kk, 360px); the jury sees the test one, a real student does not', async ({ page, browser }) => {
  const team = await (await browser.newContext()).newPage()
  const { orgId } = await teamWithQuickDemo(team.request)
  const token = (await loginPath(team.request, orgId, 'kk')).split('/login/')[1]
  expect((await page.request.post('/api/org/login', { data: { token } })).status()).toBe(200)

  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/kk/org/new')
  const f = kk.org.form
  await page.getByLabel(f.titleRu, { exact: true }).fill('Демо: день в типографии')
  await page.getByText(kk.interests.creative).click()
  await page.getByRole('button', { name: kk.common.next }).click()
  await page.getByLabel(f.time).fill('2030-03-15T10:00')
  await page.getByRole('button', { name: kk.common.next }).click()
  await page.getByRole('button', { name: f.publish }).click()
  await expect(page.getByText(f.needLocation)).toBeVisible()
  await page.getByLabel(f.location).fill('Теміртау, тест мекенжайы')
  await page.getByLabel(f.safetyAgree).check()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.getByRole('button', { name: f.publish }).click()

  await expect(page).toHaveURL(/\/kk\/org\?created=1$/)
  await expect(page.getByText(f.published)).toBeVisible()
  await expect(page.getByTestId('org-slot').filter({ hasText: 'Демо: день в типографии' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  const jury = await (await browser.newContext()).newPage()
  expect((await juryLogin(jury.request)).status()).toBe(200)
  await jury.goto('/ru/opportunities')
  await expect(jury.getByTestId('opp-link').filter({ hasText: 'Демо: день в типографии' })).toBeVisible()

  // Anything made under the public demo password stays out of a real student's list.
  const student = await (await browser.newContext()).newPage()
  await student.goto('/ru/opportunities')
  // Wait until the streamed list arrived (empty or not), then check the test invitation is not in it.
  await expect(student.getByText(ru.opps.empty).or(student.getByTestId('opp-link').first())).toBeVisible()
  await expect(student.getByTestId('opp-link').filter({ hasText: 'Демо: день в типографии' })).toHaveCount(0)
})

test('a sign-in link that is wrong explains what to do; the cabinet without a link says how to get in', async ({ page }) => {
  await page.goto('/kk/org/login/' + 'x'.repeat(43))
  await expect(page.getByTestId('org-login-problem')).toHaveText(kk.org.loginUnknown)
  await page.goto('/ru/org')
  await expect(page.getByText('Чтобы открыть кабинет, перейдите по ссылке', { exact: false })).toBeVisible()
  await page.goto('/ru/org/safety')
  await expect(page.getByRole('link', { name: 'Трудовой кодекс РК на adilet.zan.kz' })).toHaveAttribute('href', 'https://adilet.zan.kz/rus/docs/K1500000414')
})
