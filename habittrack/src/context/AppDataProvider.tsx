import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createDemoData, createEmptyData } from '../data/demoData'
import type { AppData, Expense, Habit, HabitProtection } from '../types/app'
import { AppDataContext } from './appData'
import { APP_DATA_SCHEMA_VERSION, STORAGE_KEY, STORAGE_SCHEMA_VERSION_KEY, migrateAppData } from '../utils/storageSchema'

function createId(prefix: string): string {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `${prefix}-${id}`
}

function loadInitialData(): AppData {
  const storedData = localStorage.getItem(STORAGE_KEY)
  if (!storedData) return createDemoData()

  try {
    const parsedData: unknown = JSON.parse(storedData)
    const storedVersion = Number(localStorage.getItem(STORAGE_SCHEMA_VERSION_KEY) ?? '0')
    const result = migrateAppData(parsedData, storedVersion)
    if (!result.valid) return createDemoData()
    localStorage.setItem(STORAGE_SCHEMA_VERSION_KEY, String(APP_DATA_SCHEMA_VERSION))
    return result.data
  } catch {
    return createDemoData()
  }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadInitialData)
  const [isFirstRun, setIsFirstRun] = useState(() => !localStorage.getItem(STORAGE_KEY))

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    localStorage.setItem(STORAGE_SCHEMA_VERSION_KEY, String(APP_DATA_SCHEMA_VERSION))
  }, [data])

  const resetDemoData = useCallback(() => setData(createDemoData()), [])

  const addHabit = useCallback((habit: Pick<Habit, 'name' | 'icon' | 'color' | 'monthlyTarget' | 'description'> & Partial<Omit<Habit, 'id' | 'name' | 'icon' | 'color' | 'monthlyTarget' | 'order' | 'active' | 'createdAt'>>) => {
    setData((current) => ({
      ...current,
      habits: [...current.habits, {
        ...habit,
        id: createId('habit'),
        order: current.habits.length,
        active: true,
        createdAt: new Date().toISOString(),
      }],
    }))
  }, [])

  const updateHabit = useCallback((habitId: string, updates: Partial<Omit<Habit, 'id' | 'order' | 'active' | 'createdAt'>>) => {
    setData((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === habitId ? { ...habit, ...updates } : habit) }))
  }, [])

  const deleteHabit = useCallback((habitId: string) => {
    setData((current) => ({
      ...current,
      habits: current.habits.filter((habit) => habit.id !== habitId),
      habitLogs: current.habitLogs.filter((log) => log.habitId !== habitId),
      habitProtections: current.habitProtections.filter((protection) => protection.habitId !== habitId),
    }))
  }, [])

  const toggleHabitArchive = useCallback((habitId: string) => {
    setData((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === habitId ? { ...habit, active: !habit.active } : habit) }))
  }, [])

  const reorderHabits = useCallback((fromIndex: number, toIndex: number) => {
    setData((current) => {
      const habits = [...current.habits]
      const [movedHabit] = habits.splice(fromIndex, 1)
      if (!movedHabit) return current
      habits.splice(toIndex, 0, movedHabit)
      return { ...current, habits: habits.map((habit, index) => ({ ...habit, order: index })) }
    })
  }, [])

  const toggleHabitLog = useCallback((habitId: string, date: string) => {
    setData((current) => {
      const existingLog = current.habitLogs.find((log) => log.habitId === habitId && log.date === date)
      if (existingLog) {
        return { ...current, habitLogs: current.habitLogs.map((log) => log.id === existingLog.id ? { ...log, completed: !log.completed } : log) }
      }
      return { ...current, habitLogs: [...current.habitLogs, { id: `log-${habitId}-${date}`, habitId, date, completed: true }] }
    })
  }, [])

  const setHabitProtection = useCallback((habitId: string, date: string, kind: HabitProtection['kind'] | null) => {
    setData((current) => {
      const withoutDate = current.habitProtections.filter((protection) => !(protection.habitId === habitId && protection.date === date))
      return {
        ...current,
        habitProtections: kind ? [...withoutDate, { id: `protection-${habitId}-${date}`, habitId, date, kind }] : withoutDate,
      }
    })
  }, [])

  const saveJournalEntry = useCallback((date: string, content: string) => {
    setData((current) => ({
      ...current,
      journalEntries: content.trim()
        ? [...current.journalEntries.filter((entry) => entry.date !== date), { date, content: content.trim(), updatedAt: new Date().toISOString() }]
        : current.journalEntries.filter((entry) => entry.date !== date),
    }))
  }, [])

  const saveAnalyticsView = useCallback((name: string, month: string) => {
    setData((current) => {
      const normalizedName = name.trim()
      if (!normalizedName) return current
      const existing = current.savedAnalyticsViews.find((view) => view.name.toLowerCase() === normalizedName.toLowerCase())
      const view = { id: existing?.id ?? createId('analytics-view'), name: normalizedName, month }
      return {
        ...current,
        savedAnalyticsViews: existing
          ? current.savedAnalyticsViews.map((item) => item.id === existing.id ? view : item)
          : [...current.savedAnalyticsViews, view],
      }
    })
  }, [])

  const deleteAnalyticsView = useCallback((viewId: string) => {
    setData((current) => ({ ...current, savedAnalyticsViews: current.savedAnalyticsViews.filter((view) => view.id !== viewId) }))
  }, [])

  const addExpense = useCallback((expense: Pick<Expense, 'date' | 'amount' | 'category' | 'description'>) => {
    setData((current) => ({ ...current, expenses: [...current.expenses, { ...expense, id: createId('expense'), createdAt: new Date().toISOString() }] }))
  }, [])

  const updateExpense = useCallback((expenseId: string, updates: Partial<Pick<Expense, 'date' | 'amount' | 'category' | 'description'>>) => {
    setData((current) => ({ ...current, expenses: current.expenses.map((expense) => expense.id === expenseId ? { ...expense, ...updates } : expense) }))
  }, [])

  const deleteExpense = useCallback((expenseId: string) => {
    setData((current) => ({ ...current, expenses: current.expenses.filter((expense) => expense.id !== expenseId) }))
  }, [])

  const replaceData = useCallback((value: unknown, version = 0) => {
    const result = migrateAppData(value, version)
    if (!result.valid) return false
    setData(result.data)
    return true
  }, [])

  const chooseFirstRun = useCallback((mode: 'demo' | 'empty') => {
    setData(mode === 'demo' ? createDemoData() : createEmptyData())
    setIsFirstRun(false)
  }, [])

  const value = useMemo(() => ({
    data,
    resetDemoData,
    addHabit,
    updateHabit,
    deleteHabit,
    toggleHabitArchive,
    reorderHabits,
    toggleHabitLog,
    setHabitProtection,
    saveJournalEntry,
    saveAnalyticsView,
    deleteAnalyticsView,
    addExpense,
    updateExpense,
    deleteExpense,
    replaceData,
    isFirstRun,
    chooseFirstRun,
  }), [data, resetDemoData, addHabit, updateHabit, deleteHabit, toggleHabitArchive, reorderHabits, toggleHabitLog, setHabitProtection, saveJournalEntry, saveAnalyticsView, deleteAnalyticsView, addExpense, updateExpense, deleteExpense, replaceData, isFirstRun, chooseFirstRun])

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}