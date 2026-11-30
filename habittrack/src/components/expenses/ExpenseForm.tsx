import { useState, type FormEvent } from 'react'
import { useToast } from '../../hooks/useToast'
import type { Expense, ExpenseCategory } from '../../types/app'
import { dateKey } from '../../utils/dateUtils'
import { formatINR } from '../../utils/expenseCalculations'
import { deleteReceipt, getReceipt, saveReceipt } from '../../utils/receiptStorage'

export type ExpenseFormValues = Pick<Expense, 'date' | 'amount' | 'category' | 'description'> &
  Partial<Pick<Expense, 'merchant' | 'paymentMethod' | 'taxAmount' | 'receiptAttachments' | 'splits'>>

async function downloadReceipt(id: string, fileName: string): Promise<void> {
  const blob = await getReceipt(id)
  if (!blob) throw new Error(`Receipt file "${fileName}" is unavailable in this browser.`)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function ExpenseForm({
  month,
  initial,
  categories,
  onSave,
  onClose,
}: {
  month: Date
  initial?: Expense
  categories: ExpenseCategory[]
  onSave: (values: ExpenseFormValues) => void | Promise<void>
  onClose: () => void
}) {
  const { showToast } = useToast()
  const [form, setForm] = useState<ExpenseFormValues>(initial ? {
    date: initial.date,
    amount: initial.amount,
    category: initial.category,
    description: initial.description,
    merchant: initial.merchant ?? '',
    paymentMethod: initial.paymentMethod ?? '',
    taxAmount: initial.taxAmount,
    splits: initial.splits,
  } : { date: dateKey(month), amount: 0, category: categories[0]?.name ?? 'Food', description: '' })
  const [attachments, setAttachments] = useState(initial?.receiptAttachments ?? [])
  const [files, setFiles] = useState<File[]>([])
  const [splitMode, setSplitMode] = useState(Boolean(initial?.splits?.length))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const setSplit = (index: number, field: 'category' | 'amount', value: string) => {
    const splits = [...(form.splits ?? [])]
    const current = splits[index]
    if (!current) return
    splits[index] = field === 'category' ? { ...current, category: value } : { ...current, amount: Number(value) }
    setForm({ ...form, splits })
  }
  const splitTotal = (form.splits ?? []).reduce((sum, split) => sum + split.amount, 0)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!form.description.trim() || !Number.isFinite(form.amount) || form.amount <= 0) {
      setError('Enter a description and an amount greater than zero.')
      return
    }
    const splits = splitMode ? form.splits?.filter((split) => split.amount > 0) : undefined
    if (splitMode && (!splits || splits.length < 2 || Math.abs(splitTotal - form.amount) > 0.01)) {
      setError('Split amounts must have at least two categories and add up to the expense total.')
      return
    }
    setSaving(true)
    const addedReceipts: { id: string; fileName: string; mediaType: string; size: number }[] = []
    try {
      for (const file of files) addedReceipts.push(await saveReceipt(file))
      await onSave({
        ...form,
        description: form.description.trim(),
        merchant: form.merchant?.trim() || undefined,
        paymentMethod: form.paymentMethod || undefined,
        taxAmount: form.taxAmount || undefined,
        splits: splits?.map((split) => ({ ...split })),
        receiptAttachments: [...attachments, ...addedReceipts],
      })
    } catch (saveError) {
      await Promise.all(addedReceipts.map((receipt) => deleteReceipt(receipt.id)))
      const message = saveError instanceof Error ? saveError.message : 'Could not save this expense.'
      setError(message)
      showToast(message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const removeAttachment = (id: string) => setAttachments((current) => current.filter((attachment) => attachment.id !== id))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm">
      <form className="my-auto max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--panel)] p-6 shadow-2xl" onSubmit={submit}>
        <div className="flex items-start justify-between">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">Expense ledger</p><h2 className="mt-1 text-xl font-semibold text-[var(--text-strong)]">{initial ? 'Edit expense' : 'Add expense'}</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close expense form">×</button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[var(--text-muted)]">Date<input className="field mt-2" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Amount (₹)<input className="field mt-2" type="number" min="0.01" step="0.01" value={form.amount || ''} onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })} required /></label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Category<select className="field mt-2" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select></label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Description<input className="field mt-2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Merchant (optional)<input className="field mt-2" value={form.merchant ?? ''} onChange={(event) => setForm({ ...form, merchant: event.target.value })} /></label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Payment method<select className="field mt-2" value={form.paymentMethod ?? ''} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value })}><option value="">Not specified</option><option>Cash</option><option>Card</option><option>UPI</option><option>Bank transfer</option><option>Other</option></select></label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Tax included in total (optional)<input className="field mt-2" type="number" min="0" step="0.01" value={form.taxAmount ?? ''} onChange={(event) => setForm({ ...form, taxAmount: event.target.value === '' ? undefined : Number(event.target.value) })} /></label>
        </div>

        <fieldset className="mt-4 rounded-xl border border-[var(--border)] p-3">
          <legend className="px-1 text-sm font-semibold text-[var(--text-muted)]">Split transaction</legend>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]"><input type="checkbox" checked={splitMode} onChange={(event) => {
            const enabled = event.target.checked
            setSplitMode(enabled)
            if (enabled && !form.splits?.length) setForm((current) => ({ ...current, splits: [{ category: current.category, amount: current.amount / 2 }, { category: categories.find((category) => category.name !== current.category)?.name ?? current.category, amount: current.amount / 2 }] }))
          }} />Allocate the total across categories</label>
          {splitMode ? <div className="mt-3 space-y-2">
            {(form.splits ?? []).map((split, index) => <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" key={`${index}-${split.category}`}>
              <select className="field" value={split.category} onChange={(event) => setSplit(index, 'category', event.target.value)} aria-label={`Split category ${index + 1}`}>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select>
              <input className="field" type="number" min="0" step="0.01" value={split.amount} onChange={(event) => setSplit(index, 'amount', event.target.value)} aria-label={`Split amount ${index + 1}`} />
              <button className="text-xs text-rose-400" type="button" disabled={(form.splits?.length ?? 0) <= 2} onClick={() => setForm({ ...form, splits: form.splits?.filter((_, itemIndex) => itemIndex !== index) })}>Remove</button>
            </div>)}
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <button className="text-[var(--accent)]" type="button" onClick={() => setForm({ ...form, splits: [...(form.splits ?? []), { category: categories[0]?.name ?? 'Food', amount: 0 }] })}>Add split</button>
              <span>Allocated {formatINR(splitTotal)} of {formatINR(form.amount)}</span>
            </div>
          </div> : null}
        </fieldset>

        <section className="mt-4 rounded-xl border border-[var(--border)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-[var(--text-muted)]">Receipt files (stored on this device)</h3><label className="box-button cursor-pointer">Attach image/PDF<input className="sr-only" type="file" accept="image/*,application/pdf" multiple onChange={(event) => setFiles((current) => [...current, ...Array.from(event.target.files ?? [])])} /></label></div>
          {attachments.length || files.length ? <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
            {attachments.map((attachment) => <li className="flex items-center justify-between gap-2" key={attachment.id}><button className="truncate text-left text-[var(--accent)]" type="button" onClick={async () => {
              try { await downloadReceipt(attachment.id, attachment.fileName) } catch (downloadError) { showToast(downloadError instanceof Error ? downloadError.message : 'Could not open receipt.', 'error') }
            }}>{attachment.fileName}</button><button type="button" className="text-rose-400" onClick={() => removeAttachment(attachment.id)}>Remove</button></li>)}
            {files.map((file, index) => <li className="flex items-center justify-between" key={`${file.name}-${index}`}>{file.name}<button type="button" className="text-rose-400" onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}>Remove</button></li>)}
          </ul> : <p className="mt-2 text-xs text-[var(--text-muted)]">Images and PDFs up to 10 MB can be attached.</p>}
        </section>
        {error ? <p className="mt-3 text-sm text-rose-400" role="alert">{error}</p> : null}
        <div className="mt-6 flex justify-end gap-3"><button className="box-button" type="button" onClick={onClose}>Cancel</button><button className="btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : initial ? 'Save changes' : 'Add expense'}</button></div>
      </form>
    </div>
  )
}
