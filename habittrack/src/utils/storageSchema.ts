import { z } from 'zod'
import type { AppData } from '../types/app'

export const STORAGE_KEY = 'habittrack-data'
export const STORAGE_SCHEMA_VERSION_KEY = 'habittrack-data-schema-version'
export const APP_DATA_SCHEMA_VERSION = 2

const habitSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  description: z.string().optional(),
  monthlyTarget: z.number().finite(),
  weeklyTarget: z.number().int().positive().optional(),
  scheduledWeekdays: z.array(z.number().int().min(0).max(6)).optional(),
  restWeekdays: z.array(z.number().int().min(0).max(6)).optional(),
  startDate: z.string().optional(),
  restDays: z.array(z.string()).optional(),
  reminderTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  group: z.string().optional(),
  tags: z.array(z.string()).optional(),
  order: z.number().finite(),
  active: z.boolean(),
  createdAt: z.string(),
})

const habitLogSchema = z.object({
  id: z.string(),
  habitId: z.string(),
  date: z.string(),
  completed: z.boolean(),
})

const expenseSchema = z.object({
  id: z.string(),
  date: z.string(),
  amount: z.number().finite(),
  category: z.string(),
  description: z.string(),
  createdAt: z.string(),
})

const protectionSchema = z.object({
  id: z.string(),
  habitId: z.string(),
  date: z.string(),
  kind: z.enum(['freeze', 'grace']),
})

const journalEntrySchema = z.object({
  date: z.string(),
  content: z.string(),
  updatedAt: z.string(),
})

const savedAnalyticsViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  month: z.string(),
})

const appDataSchema = z.object({
  habits: z.array(habitSchema),
  habitLogs: z.array(habitLogSchema),
  expenses: z.array(expenseSchema),
  habitProtections: z.array(protectionSchema).default([]),
  journalEntries: z.array(journalEntrySchema).default([]),
  savedAnalyticsViews: z.array(savedAnalyticsViewSchema).default([]),
  settings: z.object({
    theme: z.enum(['dark', 'light']),
    currency: z.literal('INR'),
  }),
})

export type ValidationResult =
  | { valid: true; data: AppData }
  | { valid: false; errors: string[] }

export function validateAppData(value: unknown): ValidationResult {
  const result = appDataSchema.safeParse(value)
  if (!result.success) {
    return {
      valid: false,
      errors: result.error.issues.map((issue) => `${issue.path.join('.') || 'backup'}: ${issue.message}`),
    }
  }
  return { valid: true, data: result.data as AppData }
}

export function migrateAppData(value: unknown, fromVersion: number): ValidationResult {
  if (fromVersion > APP_DATA_SCHEMA_VERSION) {
    return { valid: false, errors: [`Backup schema version ${fromVersion} is newer than supported version ${APP_DATA_SCHEMA_VERSION}.`] }
  }
  return validateAppData(value)
}
