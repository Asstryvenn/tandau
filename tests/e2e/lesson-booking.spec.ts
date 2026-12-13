import { expect, test } from '@playwright/test'
import postgres from 'postgres'
import ru from '../../src/i18n/messages/ru.json' with { type: 'json' }

test.use({ viewport: { width: 360, height: 760 } })

test('teacher QR leads back to the same invitation after anonymous onboarding at 360px', async ({ page }) => {
  // This fixture exercises the real-data filter in the isolated Playwright database.
  const sql = postgres('postgres://postgres:postgres@127.0.0.1:54331/postgres', { max: 1 })
  let orgId: string | undefined
  try {
    const [org] = await sql`insert into orgs (place_id, name, kind, source, accepts_teens, verified_status)
      values ('temirtau', 'QA fixture', 'business', 'Playwright', true, 'verified') returning id`
    const fixtureId = org!.id as string
    orgId = fixtureId
    const [invitation] = await sql`insert into opportunities (place_id, org_id, kind, title_ru, title_kk, starts_at, duration_minutes, capacity, group_format, status)
      values ('temirtau', ${fixtureId}, 'job_shadow', 'QA приглашение', 'QA шақыру', now() + interval '1 day', 60, 3, 'group', 'published')
      returning id`
    const id = invitation!.id
    await page.goto('/ru/lesson?grade=11')
    await page.getByTestId('lesson-invitations').getByRole('link', { name: ru.lesson.posterLink }).click()
    await expect(page.getByTestId('poster')).toContainText(`/ru/o/${id}`)
    await page.goto(`/ru/o/${id}`)
    await page.getByRole('link', { name: ru.conditions.start }).click()
    await page.getByText('10 класс', { exact: true }).click()
    await page.getByRole('button', { name: ru.common.next }).click()
    await page.getByText(ru.interests.it, { exact: true }).click()
    await page.getByRole('button', { name: ru.common.next }).click()
    await page.getByText(ru.onboarding.baseline.options['0'], { exact: true }).click()
    await page.getByRole('button', { name: ru.onboarding.submit }).click()
    await page.getByRole('link', { name: ru.code.continue }).click()
    await expect(page).toHaveURL(new RegExp(`/ru/o/${id}$`))
    await expect(page.getByRole('button', { name: 'Записаться' })).toBeVisible()
    await page.goto('/kk/lesson?grade=11')
    await expect(page.getByTestId('lesson-invitations')).toContainText('QA шақыру')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  } finally {
    try {
      if (orgId) await sql`delete from orgs where id = ${orgId}`
    } finally {
      await sql.end()
    }
  }
})
