import { createContext } from 'react'
import type {
  AppData,
  Expense,
  ExpenseCategory,
  FinancialGoal,
  FocusSession,
  Habit,
  HabitProtection,
  IncomeEntry,
  MonthlyBudget,
  RecurringExpense,
  SavedAnalyticsView,
} from '../types/app'

export type AppDataContextValue = {
  data: AppData
  resetDemoData: () => void
  addHabit: (habit: Pick<Habit, 'name' | 'icon' | 'color' | 'monthlyTarget' | 'description'> & Partial<Omit<Habit, 'id' | 'name' | 'icon' | 'color' | 'monthlyTarget' | 'order' | 'active' | 'createdAt'>>) => void
  updateHabit: (habitId: string, updates: Partial<Omit<Habit, 'id' | 'order' | 'active' | 'createdAt'>>) => void
  deleteHabit: (habitId: string) => void
  toggleHabitArchive: (habitId: string) => void
  reorderHabits: (fromIndex: number, toIndex: number) => void
  toggleHabitLog: (habitId: string, date: string) => void
  setHabitProtection: (habitId: string, date: string, kind: HabitProtection['kind'] | null) => void
  saveJournalEntry: (date: string, content: string, mood?: 1 | 2 | 3 | 4 | 5) => void
  saveAnalyticsView: (view: Omit<SavedAnalyticsView, 'id'>) => void
  deleteAnalyticsView: (viewId: string) => void
  addExpense: (expense: Pick<Expense, 'date' | 'amount' | 'category' | 'description'> & Partial<Pick<Expense, 'merchant' | 'paymentMethod' | 'taxAmount' | 'receiptAttachments' | 'splits'>>) => void
  updateExpense: (expenseId: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>) => void
  deleteExpense: (expenseId: string) => void
  undoLastChange: () => boolean
  addExpenseCategory: (category: Pick<ExpenseCategory, 'name' | 'color'>) => void
  updateExpenseCategory: (categoryId: string, updates: Partial<Pick<ExpenseCategory, 'name' | 'color'>>) => void
  deleteExpenseCategory: (categoryId: string) => void
  addRecurringExpense: (rule: Omit<RecurringExpense, 'id'>) => void
  updateRecurringExpense: (ruleId: string, updates: Partial<Omit<RecurringExpense, 'id'>>) => void
  deleteRecurringExpense: (ruleId: string) => void
  addBudget: (budget: Omit<MonthlyBudget, 'id'>) => void
  updateBudget: (budgetId: string, updates: Partial<Omit<MonthlyBudget, 'id'>>) => void
  deleteBudget: (budgetId: string) => void
  addIncomeEntry: (entry: Omit<IncomeEntry, 'id' | 'createdAt'>) => void
  deleteIncomeEntry: (entryId: string) => void
  addFinancialGoal: (goal: Omit<FinancialGoal, 'id'>) => void
  updateFinancialGoal: (goalId: string, updates: Partial<Omit<FinancialGoal, 'id'>>) => void
  deleteFinancialGoal: (goalId: string) => void
  addFocusSession: (session: Omit<FocusSession, 'id'>) => void
  replaceData: (value: unknown, version?: number) => boolean
  isFirstRun: boolean
  chooseFirstRun: (mode: 'demo' | 'empty') => void
}

export const AppDataContext = createContext<AppDataContextValue | null>(null)