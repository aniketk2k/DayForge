// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { saveReceipt } from '../utils/receiptStorage'

describe('local receipt validation', () => {
  it('rejects empty files and unsupported formats before opening IndexedDB', async () => {
    await expect(saveReceipt(new File([], 'empty.pdf', { type: 'application/pdf' }))).rejects.toThrow('empty')
    await expect(saveReceipt(new File(['data'], 'receipt.txt', { type: 'text/plain' }))).rejects.toThrow('image or PDF')
  })
})
