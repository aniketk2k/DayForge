import { expect, test } from '@playwright/test'

test('dashboard visual baseline', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('User ID').fill('aniket')
  await page.getByLabel('Password').fill('HabitTrack@2026')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: /Explore with demo data/ }).click()
  const layout = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    overflowing: Array.from(document.querySelectorAll('body *'))
      .filter((element) => element.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${typeof element.className === 'string' ? element.className : ''}`),
  }))
  expect(layout.document, `Horizontal overflow: ${JSON.stringify(layout)}`).toBeLessThanOrEqual(layout.viewport)
  await expect(page).toHaveScreenshot('dashboard.png', { fullPage: true, animations: 'disabled' })
})