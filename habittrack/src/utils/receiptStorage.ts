import type { ReceiptAttachment } from '../types/app'

const DATABASE_NAME = 'habittrack-receipts'
const STORE_NAME = 'receipts'
const MAX_RECEIPT_SIZE = 10 * 1024 * 1024

function openReceiptDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') throw new Error('This browser does not support local receipt storage.')
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open local receipt storage.'))
  })
}

function validateReceipt(file: File): void {
  if (file.size === 0) throw new Error('The selected receipt file is empty.')
  if (file.size > MAX_RECEIPT_SIZE) throw new Error('Receipt files must be 10 MB or smaller.')
  if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
    throw new Error('Receipts must be an image or PDF file.')
  }
}

async function writeReceipt(id: string, blob: Blob): Promise<void> {
  const database = await openReceiptDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(blob, id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the receipt file.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Receipt storage was cancelled.'))
  }).finally(() => database.close())
}

export async function saveReceipt(file: File): Promise<ReceiptAttachment> {
  validateReceipt(file)
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  await writeReceipt(id, file)
  return { id, fileName: file.name, mediaType: file.type, size: file.size }
}

export async function restoreReceipt(id: string, blob: Blob): Promise<void> {
  if (blob.size === 0 || blob.size > MAX_RECEIPT_SIZE) throw new Error('A backed-up receipt has an invalid file size.')
  if (!blob.type.startsWith('image/') && blob.type !== 'application/pdf') throw new Error('A backed-up receipt has an unsupported file type.')
  await writeReceipt(id, blob)
}

export async function getReceipt(id: string): Promise<Blob | undefined> {
  const database = await openReceiptDatabase()
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id)
    request.onsuccess = () => {
      database.close()
      resolve(request.result as Blob | undefined)
    }
    request.onerror = () => {
      database.close()
      reject(request.error ?? new Error('Could not read the receipt file.'))
    }
  })
}

export async function deleteReceipt(id: string): Promise<void> {
  const database = await openReceiptDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).delete(id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove the receipt file.'))
    transaction.onabort = () => reject(transaction.error ?? new Error('Receipt removal was cancelled.'))
  }).finally(() => database.close())
}
