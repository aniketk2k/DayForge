// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { HabitTracker } from '../components/dashboard/HabitTracker'
import { DashboardJournal } from '../components/dashboard/DashboardJournal'
import { AppDataProvider } from '../context/AppDataProvider'
import { ToastProvider } from '../context/ToastProvider'
import { HabitManagement } from '../components/habits/HabitManagement'
import { ExpenseManagement } from '../components/expenses/ExpenseManagement'
import { FinancePlanning } from '../components/expenses/FinancePlanning'
import { useAppData } from '../hooks/useAppData'

function DataHarness() {
  const { data, addHabit, deleteHabit, toggleHabitLog } = useAppData()
  const firstHabit = data.habits[0]
  return <div><output data-testid="habit-count">{data.habits.length}</output><output data-testid="log-state">{data.habitLogs.find((log) => log.habitId === firstHabit?.id && log.date === '2026-09-01')?.completed ? 'complete' : 'incomplete'}</output><button type="button" onClick={() => addHabit({ name: 'Test habit', icon: '🧪', color: '#fff', monthlyTarget: 5, description: '' })}>add</button><button type="button" onClick={() => firstHabit && deleteHabit(firstHabit.id)}>delete</button><button type="button" onClick={() => firstHabit && toggleHabitLog(firstHabit.id, '2026-09-01')}>toggle</button></div>
}

describe('component smoke tests', () => {
  beforeEach(() => localStorage.clear())

  it('confirms an action through the accessible dialog', () => {
    const onConfirm = () => undefined
    render(<ConfirmDialog title="Delete habit?" message="This cannot be undone." onCancel={() => undefined} onConfirm={onConfirm} />)
    expect(screen.getByRole('alertdialog', { name: 'Delete habit?' })).toBeInTheDocument()
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument()
  })

  it('toggles a habit cell through the persisted data provider', () => {
    render(<MemoryRouter><AppDataProvider><HabitTracker month={new Date(2026, 8, 1)} /></AppDataProvider></MemoryRouter>)
    const cell = screen.getByRole('button', { name: 'Wake up at 5:00 AM, September 1, 2026, completed' })
    expect(cell).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(cell)
    expect(screen.getByRole('button', { name: 'Wake up at 5:00 AM, September 1, 2026, not completed' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('persists habit CRUD mutations and raw completion state', () => {
    render(<AppDataProvider><DataHarness /></AppDataProvider>)
    expect(screen.getByTestId('habit-count')).toHaveTextContent('14')
    fireEvent.click(screen.getByRole('button', { name: 'add' }))
    expect(screen.getByTestId('habit-count')).toHaveTextContent('15')
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }))
    expect(screen.getByTestId('log-state')).toHaveTextContent('incomplete')
    fireEvent.click(screen.getByRole('button', { name: 'delete' }))
    expect(screen.getByTestId('habit-count')).toHaveTextContent('14')
    expect(JSON.parse(localStorage.getItem('habittrack-data') ?? '{}').habits).toHaveLength(14)
  })

  it('creates a habit through the management form', () => {
    render(<ToastProvider><AppDataProvider><HabitManagement month={new Date(2026, 8, 1)} /></AppDataProvider></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Add habit' }))
    fireEvent.change(screen.getByLabelText('Habit name'), { target: { value: 'Evening walk' } })
    fireEvent.change(screen.getByLabelText('Weekly target (optional)'), { target: { value: '3' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Group' }), { target: { value: 'Health' } })
    fireEvent.change(screen.getByLabelText('Tags (comma-separated)'), { target: { value: 'outside, wellbeing' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create habit' }))
    expect(screen.getByText('Evening walk')).toBeInTheDocument()
    const savedHabit = JSON.parse(localStorage.getItem('habittrack-data') ?? '{}').habits.find((habit: { name: string }) => habit.name === 'Evening walk')
    expect(savedHabit).toMatchObject({ weeklyTarget: 3, group: 'Health', tags: ['outside', 'wellbeing'] })
  })

  it('undoes a bulk habit deletion from its confirmation toast', () => {
    render(<ToastProvider><AppDataProvider><HabitManagement month={new Date(2026, 8, 1)} /></AppDataProvider></ToastProvider>)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Wake up at 5:00 AM' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete habits' }))
    expect(screen.queryByText('Wake up at 5:00 AM')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByText('Wake up at 5:00 AM')).toBeInTheDocument()
  })

  it('saves daily reflections to the persisted workspace', () => {
    render(<ToastProvider><AppDataProvider><DashboardJournal /></AppDataProvider></ToastProvider>)
    fireEvent.change(screen.getByRole('textbox', { name: 'Daily reflection' }), { target: { value: 'A focused and balanced day.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save reflection' }))
    const data = JSON.parse(localStorage.getItem('habittrack-data') ?? '{}')
    expect(data.journalEntries).toHaveLength(1)
    expect(data.journalEntries[0].content).toBe('A focused and balanced day.')
  })

  it('filters expenses by search text and category', () => {
    render(<ToastProvider><AppDataProvider><ExpenseManagement month={new Date(2026, 8, 1)} /></AppDataProvider></ToastProvider>)
    expect(screen.getByText('Dinner')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search expense descriptions'), { target: { value: 'Dinner' } })
    expect(screen.getByText('Dinner')).toBeInTheDocument()
    expect(screen.queryByText('Breakfast and coffee')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Filter expenses by category'), { target: { value: 'Travel' } })
    expect(screen.queryByText('Dinner')).not.toBeInTheDocument()
  })

  it('undoes an expense deletion without losing its ledger entry', () => {
    render(<ToastProvider><AppDataProvider><ExpenseManagement month={new Date(2026, 8, 1)} /></AppDataProvider></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Delete Dinner' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    expect(screen.queryByText('Dinner')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByText('Dinner')).toBeInTheDocument()
  })

  it('saves finance planning categories, budgets, income, recurring rules, and goals', () => {
    render(<ToastProvider><AppDataProvider><FinancePlanning month={new Date(2026, 8, 1)} /></AppDataProvider></ToastProvider>)
    fireEvent.change(screen.getByLabelText('New expense category name'), { target: { value: 'Books' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add category' }))
    fireEvent.change(screen.getByLabelText('Budget category'), { target: { value: 'Books' } })
    fireEvent.change(screen.getByLabelText('Monthly budget limit'), { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save budget' }))
    fireEvent.change(screen.getByLabelText('Income amount'), { target: { value: '3000' } })
    fireEvent.change(screen.getByLabelText('Income source'), { target: { value: 'Salary' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add income' }))
    fireEvent.change(screen.getByLabelText('Recurring expense amount'), { target: { value: '100' } })
    fireEvent.change(screen.getByLabelText('Recurring expense description'), { target: { value: 'Subscription' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }))
    fireEvent.change(screen.getByLabelText('Financial goal name'), { target: { value: 'Emergency fund' } })
    fireEvent.change(screen.getByLabelText('Financial goal target'), { target: { value: '1000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create goal' }))

    const data = JSON.parse(localStorage.getItem('habittrack-data') ?? '{}')
    expect(data.expenseCategories.some((category: { name: string }) => category.name === 'Books')).toBe(true)
    expect(data.budgets).toMatchObject([{ category: 'Books', limit: 500 }])
    expect(data.incomeEntries).toMatchObject([{ source: 'Salary', amount: 3000 }])
    expect(data.recurringExpenses).toMatchObject([{ description: 'Subscription', amount: 100 }])
    expect(data.expenses.some((expense: { recurringRuleId?: string }) => expense.recurringRuleId === data.recurringExpenses[0].id)).toBe(true)
    expect(data.financialGoals).toMatchObject([{ name: 'Emergency fund', target: 1000 }])
  })
})