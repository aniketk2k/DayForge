import { expect, test } from '@playwright/test'

test('preserves local receipt files when an expense deletion is undone', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('User ID').fill('aniket')
  await page.getByLabel('Password').fill('HabitTrack@2026')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: /Explore with demo data/ }).click()
  await page.goto('/expenses')

  await page.getByRole('button', { name: 'Add expense' }).click()
  await page.getByLabel('Amount (₹)').fill('125')
  await page.getByRole('textbox', { name: 'Description', exact: true }).fill('Receipt test')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: Buffer.from([137, 80, 78, 71]),
  })
  await page.getByRole('button', { name: 'Add expense', exact: true }).last().click()
  await expect(page.getByText('Receipt test')).toBeVisible()
  await expect(page.getByText('1 receipt(s)')).toBeVisible()

  await page.getByRole('button', { name: 'Delete Receipt test' }).click()
  await page.getByRole('button', { name: 'Delete expense' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Edit Receipt test' }).click()
  const receiptButton = page.getByRole('button', { name: 'receipt.png' })
  await expect(receiptButton).toBeVisible()
  const downloadPromise = page.waitForEvent('download')
  await receiptButton.click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('receipt.png')
})
