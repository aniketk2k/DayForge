import { useMemo, useRef, useState } from 'react'
import { differenceInCalendarDays, endOfMonth, format, startOfMonth } from 'date-fns'
import { Download, Plus, Printer, Trash2 } from 'lucide-react'
import type { Expense } from '../../types/app'
import { useAppData } from '../../hooks/useAppData'
import { useToast } from '../../hooks/useToast'
import { useVirtualRows } from '../../hooks/useVirtualRows'
import { calculateExpenseAnalytics, calculateExpenseRange, escapeCsvCell, formatINR, getExpenseCategories } from '../../utils/expenseCalculations'
import { dateKey } from '../../utils/dateUtils'
import { deleteReceipt } from '../../utils/receiptStorage'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { ExpenseForm, type ExpenseFormValues } from './ExpenseForm'

function exportCsv(expenses: Expense[]): void {
  const rows = [
    ['Date', 'Description', 'Merchant', 'Category', 'Amount INR', 'Tax INR', 'Payment method', 'Split allocation', 'Receipt files'],
    ...expenses.map((expense) => [
      expense.date,
      expense.description,
      expense.merchant ?? '',
      expense.category,
      expense.amount,
      expense.taxAmount ?? '',
      expense.paymentMethod ?? '',
      expense.splits?.map((split) => `${split.category}: ${split.amount}`).join('; ') ?? '',
      expense.receiptAttachments?.map((receipt) => receipt.fileName).join('; ') ?? '',
    ]),
  ]
  const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `habittrack-expenses-${dateKey(new Date())}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function ExpenseManagement({ month }: { month: Date }) {
  const { data, addExpense, updateExpense, deleteExpense, undoLastChange } = useAppData()
  const { showToast } = useToast()
  const categories = useMemo(() => getExpenseCategories(data.expenseCategories), [data.expenseCategories])
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null)
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false)
  const receiptCleanupTimers = useRef(new Map<string, number>())
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [dateFilter, setDateFilter] = useState('')
  const monthKey = format(month, 'yyyy-MM')
  const defaultRangeStart = dateKey(startOfMonth(month))
  const defaultRangeEnd = dateKey(endOfMonth(month))
  const [rangeSelection, setRangeSelection] = useState(() => ({ monthKey, start: defaultRangeStart, end: defaultRangeEnd }))
  const rangeStart = rangeSelection.monthKey === monthKey ? rangeSelection.start : defaultRangeStart
  const rangeEnd = rangeSelection.monthKey === monthKey ? rangeSelection.end : defaultRangeEnd
  const analytics = calculateExpenseAnalytics(data.expenses, month)
  const expenses = useMemo(
    () => analytics.monthExpenses.filter((expense) => (category === 'All' || expense.category === category || expense.splits?.some((split) => split.category === category))
      && (!dateFilter || expense.date === dateFilter)
      && expense.description.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date)),
    [analytics.monthExpenses, category, dateFilter, query],
  )
  const rangeReport = calculateExpenseRange(data.expenses, rangeStart, rangeEnd)
  const rangeLength = rangeStart && rangeEnd ? differenceInCalendarDays(new Date(`${rangeEnd}T12:00:00`), new Date(`${rangeStart}T12:00:00`)) : 0
  const rangeTooLong = rangeLength >= 366
  const rangeMax = [...rangeReport.daily.values()].reduce((highest, value) => Math.max(highest, value), 1)
  const virtualRows = useVirtualRows(expenses.length, 73)
  const visibleExpenses = expenses.slice(virtualRows.range.start, virtualRows.range.end)
  const visibleIds = visibleExpenses.map((expense) => expense.id)
  const selectedExpenses = expenses.filter((expense) => selectedIds.has(expense.id))
  const hasSplitSelection = selectedExpenses.some((expense) => expense.splits?.length)

  const setRangeStart = (start: string) => setRangeSelection((current) => ({
    monthKey,
    start,
    end: current.monthKey === monthKey ? current.end : defaultRangeEnd,
  }))
  const setRangeEnd = (end: string) => setRangeSelection((current) => ({
    monthKey,
    start: current.monthKey === monthKey ? current.start : defaultRangeStart,
    end,
  }))

  const scheduleReceiptCleanup = (receipts: NonNullable<Expense['receiptAttachments']>) => {
    const timerIds: Array<[string, number]> = []
    receipts.forEach((receipt) => {
      const previousTimer = receiptCleanupTimers.current.get(receipt.id)
      if (previousTimer !== undefined) window.clearTimeout(previousTimer)
      const timer = window.setTimeout(() => {
        receiptCleanupTimers.current.delete(receipt.id)
        void deleteReceipt(receipt.id).catch((error: unknown) => {
          showToast(error instanceof Error ? error.message : 'Could not remove a receipt file from local storage.', 'error')
        })
      }, 3500)
      receiptCleanupTimers.current.set(receipt.id, timer)
      timerIds.push([receipt.id, timer])
    })
    return () => timerIds.forEach(([id, timer]) => {
      if (receiptCleanupTimers.current.get(id) === timer) {
        window.clearTimeout(timer)
        receiptCleanupTimers.current.delete(id)
      }
    })
  }
  const undoAction = (cancelCleanup: () => void = () => {}) => ({
    label: 'Undo',
    onClick: () => {
      cancelCleanup()
      undoLastChange()
    },
  })

  const saveNew = (values: ExpenseFormValues) => {
    addExpense(values)
    setAdding(false)
    showToast('Expense added.', 'success', undoAction())
  }

  const saveEdit = (values: ExpenseFormValues) => {
    if (!editing) return
    const retainedIds = new Set(values.receiptAttachments?.map((receipt) => receipt.id) ?? [])
    const removed = (editing.receiptAttachments ?? []).filter((receipt) => !retainedIds.has(receipt.id))
    updateExpense(editing.id, values)
    setEditing(null)
    const cancelCleanup = scheduleReceiptCleanup(removed)
    showToast('Expense updated.', 'success', undoAction(cancelCleanup))
  }

  const removeExpense = (expense: Expense) => {
    deleteExpense(expense.id)
    setPendingDelete(null)
    setSelectedIds((current) => {
      const next = new Set(current)
      next.delete(expense.id)
      return next
    })
    const cancelCleanup = scheduleReceiptCleanup(expense.receiptAttachments ?? [])
    showToast('Expense deleted.', 'info', undoAction(cancelCleanup))
  }

  const removeSelected = () => {
    const count = selectedExpenses.length
    const receipts = selectedExpenses.flatMap((expense) => expense.receiptAttachments ?? [])
    selectedExpenses.forEach((expense) => deleteExpense(expense.id))
    setSelectedIds(new Set())
    setPendingBulkDelete(false)
    const cancelCleanup = scheduleReceiptCleanup(receipts)
    showToast(`${count} expenses deleted.`, 'info', undoAction(cancelCleanup))
  }

  const updateSelectedCategory = () => {
    if (hasSplitSelection) return
    const selectedCategory = categories.find((item) => item.name === category)
    if (!selectedCategory || category === 'All') {
      showToast('Choose a category filter before applying a bulk category change.', 'error')
      return
    }
    selectedExpenses.forEach((expense) => updateExpense(expense.id, { category }))
    setSelectedIds(new Set())
    showToast(`Updated ${selectedExpenses.length} expenses.`, 'success', undoAction())
  }

  const toggleSelected = (id: string) => setSelectedIds((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const selectVisible = (checked: boolean) => setSelectedIds((current) => {
    const next = new Set(current)
    visibleIds.forEach((id) => checked ? next.add(id) : next.delete(id))
    return next
  })

  return (
    <div className="mt-6 space-y-5">
      <section className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--panel)] shadow-[var(--shadow)]">
        <div className="flex flex-col gap-4 border-b border-[var(--border)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">Expense ledger</p><h2 className="mt-1 text-xl font-semibold text-[var(--text-strong)]">Manage expenses</h2></div>
          <div className="flex flex-wrap gap-2">
            <button className="box-button" type="button" onClick={() => exportCsv(analytics.monthExpenses)}><Download size={15} /> Export CSV</button>
            <button className="box-button print:hidden" type="button" onClick={() => window.print()}><Printer size={15} /> Print report</button>
            <button className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950" type="button" onClick={() => setAdding(true)}><Plus size={17} /> Add expense</button>
          </div>
        </div>
        <div className="grid gap-3 border-b border-[var(--border)] p-5 sm:grid-cols-[1fr_12rem_12rem]">
          <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search description" aria-label="Search expense descriptions" />
          <select className="field" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter expenses by category"><option>All</option>{categories.map((item) => <option key={item.id}>{item.name}</option>)}</select>
          <input className="field" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)} aria-label="Filter expenses by date" />
        </div>
        <div className="border-b border-[var(--border)] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--text-faint)]">Category totals</p>
          <div className="mt-3 flex flex-wrap gap-2">{analytics.categories.map((item) => {
            const color = categories.find((expenseCategory) => expenseCategory.name === item.category)?.color ?? '#94a3b8'
            return <div className="rounded-xl border border-[var(--border)] bg-[var(--panel-soft)] px-3 py-2" key={item.category}><span className="text-xs text-[var(--text-muted)]"><span className="mr-1 inline-block size-2 rounded-full" style={{ backgroundColor: color }} />{item.category}</span><span className="ml-3 text-sm font-bold text-[var(--text-strong)]">{formatINR(item.amount)}</span></div>
          })}</div>
        </div>
        {selectedExpenses.length ? <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--panel-soft)] p-3 text-xs">
          <strong>{selectedExpenses.length} selected</strong>
          <button className="box-button" type="button" disabled={hasSplitSelection} onClick={updateSelectedCategory}>Set selected category</button>
          {hasSplitSelection ? <span className="text-[var(--text-muted)]">Bulk category changes are disabled for split transactions.</span> : null}
          <button className="ml-auto inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-3 py-2 text-rose-400" type="button" onClick={() => setPendingBulkDelete(true)}><Trash2 size={14} /> Delete selected</button>
        </div> : null}
        <div className="max-h-[520px] overflow-auto" ref={virtualRows.setViewportRef} onScroll={virtualRows.onScroll}>
          <table className="w-full min-w-[980px] text-left">
            <thead className="sticky top-0 z-10 bg-[var(--panel-soft)] text-[10px] uppercase tracking-[0.15em] text-[var(--text-faint)]">
              <tr><th className="px-4 py-3"><input type="checkbox" aria-label="Select visible expenses" checked={visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id))} onChange={(event) => selectVisible(event.target.checked)} /></th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Description</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Details</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody>
              {virtualRows.topSpacerHeight > 0 ? <tr aria-hidden="true"><td colSpan={7} style={{ height: virtualRows.topSpacerHeight, padding: 0 }} /></tr> : null}
              {visibleExpenses.map((expense) => <tr className="border-t border-[var(--border)]" key={expense.id}>
                <td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${expense.description}`} checked={selectedIds.has(expense.id)} onChange={() => toggleSelected(expense.id)} /></td>
                <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{format(new Date(`${expense.date}T12:00:00`), 'MMM d, yyyy')}</td>
                <td className="px-4 py-3 text-sm font-semibold text-[var(--text-strong)]">{expense.description}{expense.merchant ? <span className="block text-xs font-normal text-[var(--text-muted)]">{expense.merchant}</span> : null}</td>
                <td className="px-4 py-3 text-sm text-emerald-400">{expense.splits?.length ? `${expense.splits.length} categories` : expense.category}</td>
                <td className="px-4 py-3 text-sm font-bold text-[var(--text-strong)]">{formatINR(expense.amount)}</td>
                <td className="px-4 py-3 text-xs text-[var(--text-muted)]">{[expense.paymentMethod, expense.taxAmount ? `Tax ${formatINR(expense.taxAmount)}` : null, expense.receiptAttachments?.length ? `${expense.receiptAttachments.length} receipt(s)` : null].filter(Boolean).join(' · ') || '—'}</td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1"><button className="icon-button" type="button" onClick={() => setEditing(expense)} aria-label={`Edit ${expense.description}`}>Edit</button><button className="icon-button text-rose-400" type="button" onClick={() => setPendingDelete(expense)} aria-label={`Delete ${expense.description}`}><Trash2 size={16} /></button></div></td>
              </tr>)}
              {virtualRows.bottomSpacerHeight > 0 ? <tr aria-hidden="true"><td colSpan={7} style={{ height: virtualRows.bottomSpacerHeight, padding: 0 }} /></tr> : null}
            </tbody>
          </table>
          {expenses.length === 0 ? <div className="p-10 text-center text-sm text-[var(--text-muted)]">No expenses recorded for this filter.</div> : null}
        </div>
      </section>

      <section className="card p-5 print:break-inside-avoid" aria-labelledby="range-report-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--accent)]">Reporting</p><h2 id="range-report-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">Date-range report and heatmap</h2></div>
          <div className="flex flex-wrap items-end gap-2 print:hidden">
            <label className="text-xs text-[var(--text-muted)]">From<input className="field mt-1" type="date" value={rangeStart} onChange={(event) => setRangeStart(event.target.value)} aria-label="Report start date" /></label>
            <label className="text-xs text-[var(--text-muted)]">To<input className="field mt-1" type="date" value={rangeEnd} onChange={(event) => setRangeEnd(event.target.value)} aria-label="Report end date" /></label>
          </div>
        </div>
        {rangeStart > rangeEnd ? <p className="mt-3 text-sm text-rose-400" role="alert">The report start date must be on or before its end date.</p> : rangeTooLong ? <p className="mt-3 text-sm text-rose-400" role="alert">Choose a date range of 366 days or less to keep the heatmap readable.</p> : <div className="mt-4">
          <div className="flex items-center justify-between"><p className="text-sm text-[var(--text-muted)]">{rangeReport.entries.length} entries</p><p className="text-lg font-bold text-[var(--text-strong)]">{formatINR(rangeReport.total)}</p></div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="img" aria-label={`Daily spending heatmap from ${rangeStart} to ${rangeEnd}`}>
            {[...rangeReport.daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => {
              const intensity = Math.min(1, amount / rangeMax)
              return <span key={date} title={`${date}: ${formatINR(amount)}`} className="flex size-8 items-center justify-center rounded text-[9px] text-[var(--text-strong)]" style={{ backgroundColor: amount ? `rgba(52, 211, 153, ${0.15 + intensity * 0.65})` : 'var(--panel-soft)' }}>{Number(date.slice(-2))}</span>
            })}
            {!rangeReport.daily.size ? <p className="text-xs text-[var(--text-muted)]">No expenses in this date range.</p> : null}
          </div>
        </div>}
      </section>

      {adding ? <ExpenseForm month={month} categories={categories} onClose={() => setAdding(false)} onSave={saveNew} /> : null}
      {editing ? <ExpenseForm month={month} initial={editing} categories={categories} onClose={() => setEditing(null)} onSave={saveEdit} /> : null}
      {pendingDelete ? <ConfirmDialog title="Delete expense?" message={`Delete ${pendingDelete.description}? You can undo this briefly after deleting.`} confirmLabel="Delete expense" onCancel={() => setPendingDelete(null)} onConfirm={() => removeExpense(pendingDelete)} /> : null}
      {pendingBulkDelete ? <ConfirmDialog title="Delete selected expenses?" message={`Delete ${selectedExpenses.length} selected expenses? You can undo this briefly after deleting.`} confirmLabel="Delete expenses" onCancel={() => setPendingBulkDelete(false)} onConfirm={removeSelected} /> : null}
    </div>
  )
}
