import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { addDays, addMonths, addYears } from 'date-fns'
import { createDemoData, createEmptyData } from '../data/demoData'
import type { AppData, Expense, ExpenseCategory, FinancialGoal, FocusSession, Habit, HabitProtection, IncomeEntry, MonthlyBudget, RecurringExpense, SavedAnalyticsView } from '../types/app'
import { AppDataContext } from './appData'
import { APP_DATA_SCHEMA_VERSION, STORAGE_KEY, STORAGE_SCHEMA_VERSION_KEY, migrateAppData } from '../utils/storageSchema'
import { dateKey } from '../utils/dateUtils'

function createId(prefix: string): string {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `${prefix}-${id}`
}

function nextRecurringDate(date: string, frequency: RecurringExpense['frequency']): string {
  const parsed = new Date(`${date}T12:00:00`)
  if (frequency === 'weekly') return dateKey(addDays(parsed, 7))
  if (frequency === 'yearly') return dateKey(addYears(parsed, 1))
  return dateKey(addMonths(parsed, 1))
}

function processDueRecurringExpenses(data: AppData, today: string): AppData {
  let changed = false
  const expenses = [...data.expenses]
  const recurringExpenses = data.recurringExpenses.map((rule) => {
    let nextDate = rule.nextDate
    while (rule.active && nextDate <= today) {
      if (!expenses.some((expense) => expense.recurringRuleId === rule.id && expense.date === nextDate)) {
        expenses.push({
          id: `${rule.id}-${nextDate}`,
          date: nextDate,
          amount: rule.amount,
          category: rule.category,
          description: rule.description,
          createdAt: new Date(`${nextDate}T12:00:00`).toISOString(),
          recurringRuleId: rule.id,
        })
      }
      nextDate = nextRecurringDate(nextDate, rule.frequency)
      changed = true
    }
    return nextDate === rule.nextDate ? rule : { ...rule, nextDate }
  })
  return changed ? { ...data, expenses, recurringExpenses } : data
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
  const undoSnapshot = useRef<Partial<Pick<AppData, 'habits' | 'habitLogs' | 'habitProtections' | 'expenses'>> | null>(null)

  useEffect(() => {
    const processDue = () => setData((current) => processDueRecurringExpenses(current, dateKey(new Date())))
    processDue()
    const intervalId = window.setInterval(processDue, 60_000)
    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    localStorage.setItem(STORAGE_SCHEMA_VERSION_KEY, String(APP_DATA_SCHEMA_VERSION))
  }, [data])

  const resetDemoData = useCallback(() => setData(createDemoData()), [])

  const addHabit = useCallback((habit: Pick<Habit, 'name' | 'icon' | 'color' | 'monthlyTarget' | 'description'> & Partial<Omit<Habit, 'id' | 'name' | 'icon' | 'color' | 'monthlyTarget' | 'order' | 'active' | 'createdAt'>>) => {
    undoSnapshot.current = { habits: data.habits }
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
  }, [data])

  const updateHabit = useCallback((habitId: string, updates: Partial<Omit<Habit, 'id' | 'order' | 'active' | 'createdAt'>>) => {
    undoSnapshot.current = { habits: data.habits, habitLogs: data.habitLogs, habitProtections: data.habitProtections }
    setData((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === habitId ? { ...habit, ...updates } : habit) }))
  }, [data])

  const deleteHabit = useCallback((habitId: string) => {
    undoSnapshot.current = { habits: data.habits }
    setData((current) => ({
      ...current,
      habits: current.habits.filter((habit) => habit.id !== habitId),
      habitLogs: current.habitLogs.filter((log) => log.habitId !== habitId),
      habitProtections: current.habitProtections.filter((protection) => protection.habitId !== habitId),
    }))
  }, [data])

  const toggleHabitArchive = useCallback((habitId: string) => {
    undoSnapshot.current = { expenses: data.expenses }
    setData((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === habitId ? { ...habit, active: !habit.active } : habit) }))
  }, [data])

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

  const saveJournalEntry = useCallback((date: string, content: string, mood?: 1 | 2 | 3 | 4 | 5) => {
    setData((current) => ({
      ...current,
      journalEntries: content.trim() || mood !== undefined
        ? [...current.journalEntries.filter((entry) => entry.date !== date), { date, content: content.trim(), updatedAt: new Date().toISOString(), mood }]
        : current.journalEntries.filter((entry) => entry.date !== date),
    }))
  }, [])

  const saveAnalyticsView = useCallback((savedView: Omit<SavedAnalyticsView, 'id'>) => {
    setData((current) => {
      const normalizedName = savedView.name.trim()
      if (!normalizedName) return current
      const existing = current.savedAnalyticsViews.find((view) => view.name.toLowerCase() === normalizedName.toLowerCase())
      const view = { ...savedView, id: existing?.id ?? createId('analytics-view'), name: normalizedName }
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

  const addExpense = useCallback((expense: Pick<Expense, 'date' | 'amount' | 'category' | 'description'> & Partial<Pick<Expense, 'merchant' | 'paymentMethod' | 'taxAmount' | 'receiptAttachments' | 'splits'>>) => {
    undoSnapshot.current = { expenses: data.expenses }
    setData((current) => ({ ...current, expenses: [...current.expenses, { ...expense, id: createId('expense'), createdAt: new Date().toISOString() }] }))
  }, [data])

  const updateExpense = useCallback((expenseId: string, updates: Partial<Omit<Expense, 'id' | 'createdAt'>>) => {
    undoSnapshot.current = { expenses: data.expenses }
    setData((current) => ({ ...current, expenses: current.expenses.map((expense) => expense.id === expenseId ? { ...expense, ...updates } : expense) }))
  }, [data])

  const deleteExpense = useCallback((expenseId: string) => {
    undoSnapshot.current = { expenses: data.expenses }
    setData((current) => ({ ...current, expenses: current.expenses.filter((expense) => expense.id !== expenseId) }))
  }, [data])

  const undoLastChange = useCallback(() => {
    if (!undoSnapshot.current) return false
    const previous = undoSnapshot.current
    undoSnapshot.current = null
    setData((current) => ({ ...current, ...previous }))
    return true
  }, [])

  const addExpenseCategory = useCallback((category: Pick<ExpenseCategory, 'name' | 'color'>) => {
    setData((current) => current.expenseCategories.some((item) => item.name.toLowerCase() === category.name.trim().toLowerCase())
      ? current
      : { ...current, expenseCategories: [...current.expenseCategories, { ...category, name: category.name.trim(), id: createId('expense-category') }] })
  }, [])

  const updateExpenseCategory = useCallback((categoryId: string, updates: Partial<Pick<ExpenseCategory, 'name' | 'color'>>) => {
    setData((current) => ({ ...current, expenseCategories: current.expenseCategories.map((category) => category.id === categoryId ? { ...category, ...updates, name: updates.name?.trim() || category.name } : category) }))
  }, [])

  const deleteExpenseCategory = useCallback((categoryId: string) => {
    setData((current) => ({ ...current, expenseCategories: current.expenseCategories.filter((category) => category.id !== categoryId) }))
  }, [])

  const addRecurringExpense = useCallback((rule: Omit<RecurringExpense, 'id'>) => {
    setData((current) => processDueRecurringExpenses({
      ...current,
      recurringExpenses: [...current.recurringExpenses, { ...rule, id: createId('recurring-expense') }],
    }, dateKey(new Date())))
  }, [])

  const updateRecurringExpense = useCallback((ruleId: string, updates: Partial<Omit<RecurringExpense, 'id'>>) => {
    setData((current) => ({ ...current, recurringExpenses: current.recurringExpenses.map((rule) => rule.id === ruleId ? { ...rule, ...updates } : rule) }))
  }, [])

  const deleteRecurringExpense = useCallback((ruleId: string) => {
    setData((current) => ({ ...current, recurringExpenses: current.recurringExpenses.filter((rule) => rule.id !== ruleId) }))
  }, [])

  const addBudget = useCallback((budget: Omit<MonthlyBudget, 'id'>) => {
    setData((current) => {
      const existing = current.budgets.find((item) => item.category === budget.category)
      return existing
        ? { ...current, budgets: current.budgets.map((item) => item.id === existing.id ? { ...item, ...budget } : item) }
        : { ...current, budgets: [...current.budgets, { ...budget, id: createId('budget') }] }
    })
  }, [])

  const updateBudget = useCallback((budgetId: string, updates: Partial<Omit<MonthlyBudget, 'id'>>) => {
    setData((current) => ({ ...current, budgets: current.budgets.map((budget) => budget.id === budgetId ? { ...budget, ...updates } : budget) }))
  }, [])

  const deleteBudget = useCallback((budgetId: string) => {
    setData((current) => ({ ...current, budgets: current.budgets.filter((budget) => budget.id !== budgetId) }))
  }, [])

  const addIncomeEntry = useCallback((entry: Omit<IncomeEntry, 'id' | 'createdAt'>) => {
    setData((current) => ({ ...current, incomeEntries: [...current.incomeEntries, { ...entry, id: createId('income'), createdAt: new Date().toISOString() }] }))
  }, [])

  const deleteIncomeEntry = useCallback((entryId: string) => {
    setData((current) => ({ ...current, incomeEntries: current.incomeEntries.filter((entry) => entry.id !== entryId) }))
  }, [])

  const addFinancialGoal = useCallback((goal: Omit<FinancialGoal, 'id'>) => {
    setData((current) => ({ ...current, financialGoals: [...current.financialGoals, { ...goal, id: createId('financial-goal') }] }))
  }, [])

  const updateFinancialGoal = useCallback((goalId: string, updates: Partial<Omit<FinancialGoal, 'id'>>) => {
    setData((current) => ({ ...current, financialGoals: current.financialGoals.map((goal) => goal.id === goalId ? { ...goal, ...updates } : goal) }))
  }, [])

  const deleteFinancialGoal = useCallback((goalId: string) => {
    setData((current) => ({ ...current, financialGoals: current.financialGoals.filter((goal) => goal.id !== goalId) }))
  }, [])

  const addFocusSession = useCallback((session: Omit<FocusSession, 'id'>) => {
    setData((current) => ({ ...current, focusSessions: [...current.focusSessions, { ...session, id: createId('focus-session') }] }))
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
    undoLastChange,
    addExpenseCategory,
    updateExpenseCategory,
    deleteExpenseCategory,
    addRecurringExpense,
    updateRecurringExpense,
    deleteRecurringExpense,
    addBudget,
    updateBudget,
    deleteBudget,
    addIncomeEntry,
    deleteIncomeEntry,
    addFinancialGoal,
    updateFinancialGoal,
    deleteFinancialGoal,
    addFocusSession,
    replaceData,
    isFirstRun,
    chooseFirstRun,
  }), [data, resetDemoData, addHabit, updateHabit, deleteHabit, toggleHabitArchive, reorderHabits, toggleHabitLog, setHabitProtection, saveJournalEntry, saveAnalyticsView, deleteAnalyticsView, addExpense, updateExpense, deleteExpense, undoLastChange, addExpenseCategory, updateExpenseCategory, deleteExpenseCategory, addRecurringExpense, updateRecurringExpense, deleteRecurringExpense, addBudget, updateBudget, deleteBudget, addIncomeEntry, deleteIncomeEntry, addFinancialGoal, updateFinancialGoal, deleteFinancialGoal, addFocusSession, replaceData, isFirstRun, chooseFirstRun])

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}