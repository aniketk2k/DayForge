import { expect, test } from '@playwright/test'

test('login, onboarding, and habit completion flow', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('User ID').fill('aniket')
  await page.getByLabel('Password').fill('HabitTrack@2026')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: /Explore with demo data/ }).click()
  await expect(page.getByRole('heading', { name: 'Habit tracker' })).toBeVisible()

  const now = new Date()
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  await expect(page.getByLabel('Choose month and year')).toHaveValue(currentMonth)
  const todayLabel = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date())
  const cell = page.getByRole('button', { name: `Wake up at 5:00 AM, ${todayLabel}, not completed` })
  await cell.click()
  await expect(page.getByRole('button', { name: `Wake up at 5:00 AM, ${todayLabel}, completed` })).toHaveAttribute('aria-pressed', 'true')
})