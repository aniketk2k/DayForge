import { expect, test } from '@playwright/test'

test('reloads the app from its production cache while offline', async ({ page, context }) => {
  await page.goto('/')
  await page.getByLabel('User ID').fill('aniket')
  await page.getByLabel('Password').fill('HabitTrack@2026')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: /Explore with demo data/ }).click()
  await expect(page.getByRole('heading', { name: 'Habit tracker' })).toBeVisible()

  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await expect(page.getByRole('heading', { name: 'Habit tracker' })).toBeVisible()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Habit tracker' })).toBeVisible()
})
