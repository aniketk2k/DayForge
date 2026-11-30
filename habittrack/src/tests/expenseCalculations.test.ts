import { describe, expect, it } from 'vitest'
import type { Expense } from '../types/app'
import { calculateBudgetStatuses, calculateCashFlow, calculateExpenseAnalytics, calculateExpenseRange, escapeCsvCell, formatINR } from '../utils/expenseCalculations'
import { dateKey, getMonthDays } from '../utils/dateUtils'

const expenses: Expense[] = [
  { id: 'one', date: '2026-09-14', amount: 500, category: 'Travel', description: 'Cab', createdAt: '' },
  { id: 'two', date: '2026-09-14', amount: 800, category: 'Food', description: 'Dinner', createdAt: '' },
  { id: 'three', date: '2026-09-22', amount: 212, category: 'Food', description: 'Movie snacks', createdAt: '' },
  { id: 'other-month', date: '2026-10-01', amount: 1000, category: 'Bills', description: 'Phone', createdAt: '' },
]

describe('expense analytics', () => {
  it('aggregates monthly totals and same-day expenses', () => {
    const result = calculateExpenseAnalytics(expenses, new Date(2026, 8, 1))
    expect(result.total).toBe(1512)
    expect(result.daily[13]).toMatchObject({ day: 14, amount: 1300 })
    expect(result.weekly[2]?.amount).toBe(1300)
    expect(result.categories).toEqual([{ category: 'Food', amount: 1012 }, { category: 'Travel', amount: 500 }])
  })

  it('formats Indian Rupee amounts', () => {
    expect(formatINR(102500)).toBe('₹1,02,500')
  })

  it('allocates split expenses to categories while preserving transaction totals', () => {
    const splitExpense: Expense = {
      id: 'split',
      date: '2026-09-10',
      amount: 1000,
      category: 'Food',
      description: 'Shared purchase',
      createdAt: '',
      splits: [{ category: 'Food', amount: 600 }, { category: 'Home', amount: 400 }],
    }
    const result = calculateExpenseAnalytics([splitExpense], new Date(2026, 8, 1))
    expect(result.total).toBe(1000)
    expect(result.categories).toEqual([{ category: 'Food', amount: 600 }, { category: 'Home', amount: 400 }])
  })

  it('calculates rollover budgets, date-range totals, and monthly cash flow', () => {
    const budget = { id: 'food', category: 'Food', limit: 1000, rollover: true }
    const history = [...expenses, { id: 'previous', date: '2026-08-20', amount: 500, category: 'Food', description: 'Groceries', createdAt: '' }]
    const status = calculateBudgetStatuses([budget], history, new Date(2026, 8, 1))[0]
    expect(status).toMatchObject({ allowance: 1500, spent: 1012, remaining: 488, overspent: 0 })
    expect(calculateExpenseRange(expenses, '2026-09-14', '2026-09-14').total).toBe(1300)
    expect(calculateCashFlow(
      [{ id: 'income', date: '2026-09-01', amount: 3000, source: 'Salary', description: '', createdAt: '' }],
      history,
      new Date(2026, 8, 1),
    )).toEqual({ income: 3000, spending: 1512, net: 1488 })
  })

  it('escapes CSV cells containing quotes, separators, or newlines', () => {
    expect(escapeCsvCell('Coffee, "large"')).toBe('"Coffee, ""large"""')
    expect(escapeCsvCell('first\nsecond')).toBe('"first\nsecond"')
    expect(escapeCsvCell(125)).toBe('125')
  })

  it('preserves total spending across daily, weekly, and category aggregates', () => {
    for (let year = 2024; year <= 2028; year += 1) {
      for (let month = 0; month < 12; month += 1) {
        const expensesForMonth: Expense[] = getMonthDays(new Date(year, month, 1)).map((day, index) => ({
          id: `${year}-${month}-${index}`,
          date: dateKey(day),
          amount: (index * 37) % 941 + 1,
          category: index % 2 ? 'Food' : 'Travel',
          description: `Expense ${index}`,
          createdAt: '',
        }))
        const result = calculateExpenseAnalytics(expensesForMonth, new Date(year, month, 1))
        expect(result.daily.reduce((sum, item) => sum + item.amount, 0)).toBe(result.total)
        expect(result.weekly.reduce((sum, item) => sum + item.amount, 0)).toBe(result.total)
        expect(result.categories.reduce((sum, item) => sum + item.amount, 0)).toBe(result.total)
      }
    }
  })
})