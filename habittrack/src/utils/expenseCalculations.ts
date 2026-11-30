import type { Expense, ExpenseCategory, IncomeEntry, MonthlyBudget } from '../types/app'
import { DEFAULT_EXPENSE_CATEGORIES } from '../data/expenseCategories'
import { addMonths, format } from 'date-fns'
import { dateKey, getMonthDays, getMonthWeeks } from './dateUtils'

export type DailyExpense = { day: number; date: string; amount: number }
export type WeeklyExpense = { label: string; amount: number }
export type CategoryExpense = { category: string; amount: number }
export type BudgetStatus = { category: string; spent: number; allowance: number; remaining: number; percentage: number; overspent: number }

export type ExpenseAnalytics = {
  monthExpenses: Expense[]
  total: number
  daily: DailyExpense[]
  weekly: WeeklyExpense[]
  categories: CategoryExpense[]
}

function isInMonth(date: string, month: Date): boolean {
  return date.startsWith(dateKey(getMonthDays(month)[0]).slice(0, 7))
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)
}

export function getExpenseCategories(customCategories: ExpenseCategory[]): ExpenseCategory[] {
  const customNames = new Set(customCategories.map((category) => category.name.toLocaleLowerCase()))
  return [
    ...DEFAULT_EXPENSE_CATEGORIES.filter((category) => !customNames.has(category.name.toLocaleLowerCase())),
    ...customCategories,
  ]
}

function categoryAmounts(expense: Expense): { category: string; amount: number }[] {
  return expense.splits?.length ? expense.splits : [{ category: expense.category, amount: expense.amount }]
}

export function calculateExpenseAnalytics(expenses: Expense[], month: Date): ExpenseAnalytics {
  const monthExpenses = expenses.filter((expense) => isInMonth(expense.date, month))
  const total = monthExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const daily = getMonthDays(month).map((day) => {
    const date = dateKey(day)
    return { day: day.getDate(), date, amount: monthExpenses.filter((expense) => expense.date === date).reduce((sum, expense) => sum + expense.amount, 0) }
  })
  const weekly = getMonthWeeks(month).map((week) => {
    const dates = new Set(week.map(dateKey))
    return { label: `${week[0]?.getDate()}-${week[week.length - 1]?.getDate()}`, amount: monthExpenses.filter((expense) => dates.has(expense.date)).reduce((sum, expense) => sum + expense.amount, 0) }
  })
  const categories = [...monthExpenses.reduce((totals, expense) => {
    for (const split of categoryAmounts(expense)) totals.set(split.category, (totals.get(split.category) ?? 0) + split.amount)
    return totals
  }, new Map<string, number>())].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
  return { monthExpenses, total, daily, weekly, categories }
}

export function calculateBudgetStatuses(budgets: MonthlyBudget[], expenses: Expense[], month: Date): BudgetStatus[] {
  const monthPrefix = format(month, 'yyyy-MM')
  const previousMonthPrefix = format(addMonths(month, -1), 'yyyy-MM')
  const spentByCategory = (prefix: string, category: string) => expenses
    .filter((expense) => expense.date.startsWith(prefix))
    .reduce((sum, expense) => sum + categoryAmounts(expense)
      .filter((split) => split.category === category)
      .reduce((splitTotal, split) => splitTotal + split.amount, 0), 0)

  return budgets.map((budget) => {
    const spent = spentByCategory(monthPrefix, budget.category)
    const previousSpent = spentByCategory(previousMonthPrefix, budget.category)
    const previousBudget = budgets.find((item) => item.category === budget.category)
    const rollover = budget.rollover && previousBudget ? Math.max(previousBudget.limit - previousSpent, 0) : 0
    const allowance = budget.limit + rollover
    return {
      category: budget.category,
      spent,
      allowance,
      remaining: Math.max(allowance - spent, 0),
      percentage: allowance === 0 ? 0 : Math.min(Math.round((spent / allowance) * 100), 100),
      overspent: Math.max(spent - allowance, 0),
    }
  })
}

export function calculateCashFlow(incomes: IncomeEntry[], expenses: Expense[], month: Date) {
  const monthPrefix = format(month, 'yyyy-MM')
  const income = incomes.filter((entry) => entry.date.startsWith(monthPrefix)).reduce((sum, entry) => sum + entry.amount, 0)
  const spending = expenses.filter((entry) => entry.date.startsWith(monthPrefix)).reduce((sum, entry) => sum + entry.amount, 0)
  return { income, spending, net: income - spending }
}

export function calculateExpenseRange(expenses: Expense[], startDate: string, endDate: string) {
  const entries = expenses.filter((expense) => expense.date >= startDate && expense.date <= endDate)
  return {
    entries,
    total: entries.reduce((sum, expense) => sum + expense.amount, 0),
    daily: entries.reduce((totals, expense) => {
      totals.set(expense.date, (totals.get(expense.date) ?? 0) + expense.amount)
      return totals
    }, new Map<string, number>()),
  }
}

export function escapeCsvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}