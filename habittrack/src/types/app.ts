export type Theme = 'dark' | 'light'

export type Habit = {
  id: string
  name: string
  icon: string
  color: string
  description?: string
  monthlyTarget: number
  weeklyTarget?: number
  cadenceTarget?: number
  cadencePeriodDays?: number
  pausedPeriods?: { startDate: string; endDate?: string }[]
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
  merchant?: string
  paymentMethod?: string
  taxAmount?: number
  receiptAttachments?: ReceiptAttachment[]
  splits?: ExpenseSplit[]
  recurringRuleId?: string
}

export type ExpenseSplit = {
  category: string
  amount: number
}

export type ReceiptAttachment = {
  id: string
  fileName: string
  mediaType: string
  size: number
}

export type ExpenseCategory = {
  id: string
  name: string
  color: string
}

export type RecurringExpense = {
  id: string
  amount: number
  category: string
  description: string
  frequency: 'weekly' | 'monthly' | 'yearly'
  nextDate: string
  active: boolean
}

export type MonthlyBudget = {
  id: string
  category: string
  limit: number
  rollover: boolean
}

export type IncomeEntry = {
  id: string
  date: string
  amount: number
  source: string
  description: string
  createdAt: string
}

export type FinancialGoal = {
  id: string
  name: string
  kind: 'savings' | 'debt'
  target: number
  current: number
  dueDate?: string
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
  mood?: 1 | 2 | 3 | 4 | 5
}

export type SavedAnalyticsView = {
  id: string
  name: string
  month: string
  groupFilter?: string
  tagFilter?: string
  dashboardSections?: Record<string, boolean>
}

export type FocusSession = {
  id: string
  habitId?: string
  date: string
  durationMinutes: number
  completedAt: string
}

export type Settings = {
  theme: Theme
  currency: 'INR'
}

export type AppData = {
  habits: Habit[]
  habitLogs: HabitLog[]
  expenses: Expense[]
  expenseCategories: ExpenseCategory[]
  recurringExpenses: RecurringExpense[]
  budgets: MonthlyBudget[]
  incomeEntries: IncomeEntry[]
  financialGoals: FinancialGoal[]
  habitProtections: HabitProtection[]
  journalEntries: JournalEntry[]
  savedAnalyticsViews: SavedAnalyticsView[]
  focusSessions: FocusSession[]
  settings: Settings
}