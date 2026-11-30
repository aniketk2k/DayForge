export type Theme = 'dark' | 'light'

export type Habit = {
  id: string
  name: string
  icon: string
  color: string
  description?: string
  monthlyTarget: number
  weeklyTarget?: number
  scheduledWeekdays?: number[]
  restWeekdays?: number[]
  startDate?: string
  restDays?: string[]
  reminderTime?: string
  group?: string
  tags?: string[]
  order: number
  active: boolean
  createdAt: string
}

export type HabitLog = {
  id: string
  habitId: string
  date: string
  completed: boolean
}

export type Expense = {
  id: string
  date: string
  amount: number
  category: string
  description: string
  createdAt: string
}

export type HabitProtection = {
  id: string
  habitId: string
  date: string
  kind: 'freeze' | 'grace'
}

export type JournalEntry = {
  date: string
  content: string
  updatedAt: string
}

export type SavedAnalyticsView = {
  id: string
  name: string
  month: string
}

export type Settings = {
  theme: Theme
  currency: 'INR'
}

export type AppData = {
  habits: Habit[]
  habitLogs: HabitLog[]
  expenses: Expense[]
  habitProtections: HabitProtection[]
  journalEntries: JournalEntry[]
  savedAnalyticsViews: SavedAnalyticsView[]
  settings: Settings
}