import { useMemo, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { useAppData } from '../../hooks/useAppData'
import { useToast } from '../../hooks/useToast'
import { calculateBudgetStatuses, calculateCashFlow, formatINR, getExpenseCategories } from '../../utils/expenseCalculations'
import { dateKey } from '../../utils/dateUtils'

export function FinancePlanning({ month }: { month: Date }) {
  const {
    data,
    addExpenseCategory,
    deleteExpenseCategory,
    addRecurringExpense,
    updateRecurringExpense,
    deleteRecurringExpense,
    addBudget,
    deleteBudget,
    addIncomeEntry,
    deleteIncomeEntry,
    addFinancialGoal,
    updateFinancialGoal,
    deleteFinancialGoal,
  } = useAppData()
  const { showToast } = useToast()
  const categories = useMemo(() => getExpenseCategories(data.expenseCategories), [data.expenseCategories])
  const [categoryName, setCategoryName] = useState('')
  const [categoryColor, setCategoryColor] = useState('#5eaeff')
  const [budgetCategory, setBudgetCategory] = useState(categories[0]?.name ?? 'Food')
  const [budgetLimit, setBudgetLimit] = useState('')
  const [budgetRollover, setBudgetRollover] = useState(false)
  const [incomeAmount, setIncomeAmount] = useState('')
  const [incomeSource, setIncomeSource] = useState('')
  const [incomeDate, setIncomeDate] = useState(() => dateKey(new Date()))
  const [recurringAmount, setRecurringAmount] = useState('')
  const [recurringCategory, setRecurringCategory] = useState(categories[0]?.name ?? 'Food')
  const [recurringDescription, setRecurringDescription] = useState('')
  const [recurringFrequency, setRecurringFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly')
  const [recurringDate, setRecurringDate] = useState(() => dateKey(new Date()))
  const [goalName, setGoalName] = useState('')
  const [goalKind, setGoalKind] = useState<'savings' | 'debt'>('savings')
  const [goalTarget, setGoalTarget] = useState('')
  const [goalDueDate, setGoalDueDate] = useState('')
  const [contributions, setContributions] = useState<Record<string, string>>({})
  const cashFlow = calculateCashFlow(data.incomeEntries, data.expenses, month)
  const budgets = calculateBudgetStatuses(data.budgets, data.expenses, month)

  const saveCategory = (event: FormEvent) => {
    event.preventDefault()
    if (!categoryName.trim()) return
    if (categories.some((category) => category.name.toLowerCase() === categoryName.trim().toLowerCase())) {
      showToast('A category with that name already exists.', 'error')
      return
    }
    addExpenseCategory({ name: categoryName.trim(), color: categoryColor })
    setCategoryName('')
    showToast('Expense category added.')
  }

  const saveBudget = (event: FormEvent) => {
    event.preventDefault()
    const limit = Number(budgetLimit)
    if (!Number.isFinite(limit) || limit <= 0) {
      showToast('Enter a budget amount greater than zero.', 'error')
      return
    }
    addBudget({ category: budgetCategory, limit, rollover: budgetRollover })
    setBudgetLimit('')
    showToast('Monthly budget saved.')
  }

  const saveIncome = (event: FormEvent) => {
    event.preventDefault()
    const amount = Number(incomeAmount)
    if (!Number.isFinite(amount) || amount <= 0 || !incomeSource.trim()) {
      showToast('Enter a valid income amount and source.', 'error')
      return
    }
    addIncomeEntry({ date: incomeDate, amount, source: incomeSource.trim(), description: incomeSource.trim() })
    setIncomeAmount('')
    setIncomeSource('')
    showToast('Income recorded.')
  }

  const saveRecurring = (event: FormEvent) => {
    event.preventDefault()
    const amount = Number(recurringAmount)
    if (!Number.isFinite(amount) || amount <= 0 || !recurringDescription.trim()) {
      showToast('Enter a valid amount and description for the recurring expense.', 'error')
      return
    }
    addRecurringExpense({
      amount,
      category: recurringCategory,
      description: recurringDescription.trim(),
      frequency: recurringFrequency,
      nextDate: recurringDate,
      active: true,
    })
    setRecurringAmount('')
    setRecurringDescription('')
    showToast('Recurring expense scheduled.')
  }

  const saveGoal = (event: FormEvent) => {
    event.preventDefault()
    const target = Number(goalTarget)
    if (!goalName.trim() || !Number.isFinite(target) || target <= 0) {
      showToast('Enter a goal name and target amount.', 'error')
      return
    }
    addFinancialGoal({ name: goalName.trim(), kind: goalKind, target, current: 0, dueDate: goalDueDate || undefined })
    setGoalName('')
    setGoalTarget('')
    setGoalDueDate('')
    showToast('Financial goal created.')
  }

  const categoriesInUse = (name: string) => data.expenses.some((expense) => expense.category === name || expense.splits?.some((split) => split.category === name))
    || data.budgets.some((budget) => budget.category === name)
    || data.recurringExpenses.some((rule) => rule.category === name)

  return (
    <div className="mt-6 space-y-5">
      <section className="card p-5" aria-labelledby="cash-flow-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-emerald-400">Monthly cash flow</p>
            <h2 id="cash-flow-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">{format(month, 'MMMM yyyy')}</h2>
          </div>
          <div className="grid grid-cols-3 gap-3 text-right text-xs">
            <p className="text-[var(--text-muted)]">Income<strong className="mt-1 block text-sm text-emerald-400">{formatINR(cashFlow.income)}</strong></p>
            <p className="text-[var(--text-muted)]">Expenses<strong className="mt-1 block text-sm text-rose-400">{formatINR(cashFlow.spending)}</strong></p>
            <p className="text-[var(--text-muted)]">Net<strong className={`mt-1 block text-sm ${cashFlow.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{formatINR(cashFlow.net)}</strong></p>
          </div>
        </div>
        <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_12rem_auto]" onSubmit={saveIncome}>
          <input className="field" type="number" min="0.01" step="0.01" value={incomeAmount} onChange={(event) => setIncomeAmount(event.target.value)} placeholder="Income amount (₹)" aria-label="Income amount" required />
          <input className="field" value={incomeSource} onChange={(event) => setIncomeSource(event.target.value)} placeholder="Source, e.g. Salary" aria-label="Income source" required />
          <input className="field" type="date" value={incomeDate} onChange={(event) => setIncomeDate(event.target.value)} aria-label="Income date" required />
          <button className="btn-primary" type="submit">Add income</button>
        </form>
        {data.incomeEntries.filter((entry) => entry.date.startsWith(format(month, 'yyyy-MM'))).length ? <ul className="mt-3 divide-y divide-[var(--border)]">
          {data.incomeEntries.filter((entry) => entry.date.startsWith(format(month, 'yyyy-MM'))).map((entry) => <li className="flex items-center justify-between py-2 text-sm" key={entry.id}>
            <span className="text-[var(--text-strong)]">{entry.source}<span className="ml-2 text-xs text-[var(--text-muted)]">{entry.date}</span></span>
            <span className="flex items-center gap-3"><strong>{formatINR(entry.amount)}</strong><button className="text-xs text-rose-400" type="button" onClick={() => deleteIncomeEntry(entry.id)} aria-label={`Delete income ${entry.source}`}>Remove</button></span>
          </li>)}
        </ul> : null}
      </section>

      <section className="card p-5" aria-labelledby="budget-heading">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-amber-400">Budgets and alerts</p>
        <h2 id="budget-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">Monthly category budgets</h2>
        <form className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]" onSubmit={saveBudget}>
          <select className="field" value={budgetCategory} onChange={(event) => setBudgetCategory(event.target.value)} aria-label="Budget category">
            {categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
          </select>
          <input className="field" type="number" min="0.01" step="0.01" value={budgetLimit} onChange={(event) => setBudgetLimit(event.target.value)} placeholder="Monthly limit (₹)" aria-label="Monthly budget limit" required />
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]"><input type="checkbox" checked={budgetRollover} onChange={(event) => setBudgetRollover(event.target.checked)} />Rollover</label>
          <button className="btn-primary" type="submit">Save budget</button>
        </form>
        <div className="mt-4 space-y-3">
          {budgets.map((budget) => {
            const config = data.budgets.find((item) => item.category === budget.category)
            return <div className="rounded-xl border border-[var(--border)] p-3" key={budget.category}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <strong className="text-[var(--text-strong)]">{budget.category}</strong>
                <span className="text-[var(--text-muted)]">{formatINR(budget.spent)} / {formatINR(budget.allowance)}</span>
                {config ? <button className="text-xs text-rose-400" type="button" onClick={() => deleteBudget(config.id)} aria-label={`Delete ${budget.category} budget`}>Remove</button> : null}
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--track)]"><div className={`h-full ${budget.overspent ? 'bg-rose-400' : 'bg-emerald-400'}`} style={{ width: `${budget.percentage}%` }} /></div>
              {budget.overspent ? <p className="mt-1 text-xs font-semibold text-rose-400" role="alert">Over budget by {formatINR(budget.overspent)}.</p> : <p className="mt-1 text-xs text-[var(--text-muted)]">{formatINR(budget.remaining)} remaining{config?.rollover ? ' · unused amount may roll forward' : ''}</p>}
            </div>
          })}
          {!budgets.length ? <p className="text-sm text-[var(--text-muted)]">Set a category limit to see spending alerts.</p> : null}
        </div>
      </section>

      <section className="card p-5" aria-labelledby="recurring-heading">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--accent)]">Planned spending</p>
        <h2 id="recurring-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">Recurring expenses</h2>
        <form className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-6" onSubmit={saveRecurring}>
          <input className="field" type="number" min="0.01" step="0.01" value={recurringAmount} onChange={(event) => setRecurringAmount(event.target.value)} placeholder="Amount (₹)" aria-label="Recurring expense amount" required />
          <select className="field" value={recurringCategory} onChange={(event) => setRecurringCategory(event.target.value)} aria-label="Recurring expense category">{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select>
          <input className="field" value={recurringDescription} onChange={(event) => setRecurringDescription(event.target.value)} placeholder="Description" aria-label="Recurring expense description" required />
          <select className="field" value={recurringFrequency} onChange={(event) => setRecurringFrequency(event.target.value as typeof recurringFrequency)} aria-label="Recurring frequency">
            <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option>
          </select>
          <input className="field" type="date" value={recurringDate} onChange={(event) => setRecurringDate(event.target.value)} aria-label="Next recurring date" required />
          <button className="btn-primary" type="submit">Add rule</button>
        </form>
        <ul className="mt-3 divide-y divide-[var(--border)]">
          {data.recurringExpenses.map((rule) => <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={rule.id}>
            <span><strong>{rule.description}</strong><span className="ml-2 text-xs text-[var(--text-muted)]">{rule.category} · {rule.frequency} · next {rule.nextDate}</span></span>
            <span className="flex items-center gap-3"><strong>{formatINR(rule.amount)}</strong><button className="text-xs text-[var(--accent)]" type="button" onClick={() => updateRecurringExpense(rule.id, { active: !rule.active })}>{rule.active ? 'Pause' : 'Resume'}</button><button className="text-xs text-rose-400" type="button" onClick={() => deleteRecurringExpense(rule.id)}>Delete</button></span>
          </li>)}
        </ul>
        {!data.recurringExpenses.length ? <p className="mt-3 text-sm text-[var(--text-muted)]">Scheduled charges are added to the ledger on their due date while the app is open.</p> : null}
      </section>

      <section className="card p-5" aria-labelledby="goals-heading">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-violet-400">Long-term planning</p>
        <h2 id="goals-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">Savings and debt goals</h2>
        <form className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5" onSubmit={saveGoal}>
          <input className="field" value={goalName} onChange={(event) => setGoalName(event.target.value)} placeholder="Goal name" aria-label="Financial goal name" required />
          <select className="field" value={goalKind} onChange={(event) => setGoalKind(event.target.value as typeof goalKind)} aria-label="Financial goal type"><option value="savings">Savings</option><option value="debt">Debt payoff</option></select>
          <input className="field" type="number" min="0.01" step="0.01" value={goalTarget} onChange={(event) => setGoalTarget(event.target.value)} placeholder="Target (₹)" aria-label="Financial goal target" required />
          <input className="field" type="date" value={goalDueDate} onChange={(event) => setGoalDueDate(event.target.value)} aria-label="Financial goal due date" />
          <button className="btn-primary" type="submit">Create goal</button>
        </form>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {data.financialGoals.map((goal) => <article className="rounded-xl border border-[var(--border)] p-4" key={goal.id}>
            <div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold text-[var(--text-strong)]">{goal.name}</h3><p className="text-xs text-[var(--text-muted)]">{goal.kind === 'debt' ? 'Debt payoff' : 'Savings'}{goal.dueDate ? ` · due ${goal.dueDate}` : ''}</p></div><button className="text-xs text-rose-400" type="button" onClick={() => deleteFinancialGoal(goal.id)} aria-label={`Delete goal ${goal.name}`}>Remove</button></div>
            <div className="mt-3 flex items-center justify-between text-sm"><span>{formatINR(goal.current)} / {formatINR(goal.target)}</span><strong>{Math.min(100, Math.round(goal.current / goal.target * 100))}%</strong></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--track)]"><div className="h-full bg-violet-400" style={{ width: `${Math.min(100, goal.current / goal.target * 100)}%` }} /></div>
            <form className="mt-3 flex gap-2" onSubmit={(event) => {
              event.preventDefault()
              const contribution = Number(contributions[goal.id])
              if (!Number.isFinite(contribution) || contribution <= 0) return
              updateFinancialGoal(goal.id, { current: Math.min(goal.target, goal.current + contribution) })
              setContributions((current) => ({ ...current, [goal.id]: '' }))
              showToast('Goal progress updated.')
            }}>
              <input className="field" type="number" min="0.01" step="0.01" value={contributions[goal.id] ?? ''} onChange={(event) => setContributions((current) => ({ ...current, [goal.id]: event.target.value }))} placeholder="Add contribution" aria-label={`Contribution for ${goal.name}`} />
              <button className="box-button" type="submit">Add</button>
            </form>
          </article>)}
        </div>
      </section>

      <section className="card p-5" aria-labelledby="custom-categories-heading">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-sky-400">Organization</p>
        <h2 id="custom-categories-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">Expense categories</h2>
        <form className="mt-4 flex flex-wrap gap-2" onSubmit={saveCategory}>
          <input className="field !w-52" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="New category name" aria-label="New expense category name" required />
          <input className="field !h-10 !w-16 p-1" type="color" value={categoryColor} onChange={(event) => setCategoryColor(event.target.value)} aria-label="New expense category color" />
          <button className="btn-primary" type="submit">Add category</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((category) => <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs" key={category.id}>
            <span className="size-2.5 rounded-full" style={{ backgroundColor: category.color }} />{category.name}
            {data.expenseCategories.some((item) => item.id === category.id) ? <button className="text-rose-400" type="button" disabled={categoriesInUse(category.name)} title={categoriesInUse(category.name) ? 'This category is used by existing records.' : 'Remove category'} onClick={() => {
              deleteExpenseCategory(category.id)
              showToast('Expense category removed.', 'info')
            }} aria-label={`Delete category ${category.name}`}>×</button> : null}
          </span>)}
        </div>
      </section>
    </div>
  )
}
