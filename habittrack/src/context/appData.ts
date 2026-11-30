import { createContext } from 'react'
import type { AppData, Expense, Habit, HabitProtection } from '../types/app'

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
  saveJournalEntry: (date: string, content: string) => void
  saveAnalyticsView: (name: string, month: string) => void
  deleteAnalyticsView: (viewId: string) => void
  addExpense: (expense: Pick<Expense, 'date' | 'amount' | 'category' | 'description'>) => void
  updateExpense: (expenseId: string, updates: Partial<Pick<Expense, 'date' | 'amount' | 'category' | 'description'>>) => void
  deleteExpense: (expenseId: string) => void
  replaceData: (value: unknown, version?: number) => boolean
  isFirstRun: boolean
  chooseFirstRun: (mode: 'demo' | 'empty') => void
}

export const AppDataContext = createContext<AppDataContextValue | null>(null)