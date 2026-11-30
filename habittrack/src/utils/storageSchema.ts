import { z } from 'zod'
import type { AppData } from '../types/app'

export const STORAGE_KEY = 'habittrack-data'
export const STORAGE_SCHEMA_VERSION_KEY = 'habittrack-data-schema-version'
export const APP_DATA_SCHEMA_VERSION = 1

const habitSchema = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  description: z.string().optional(),
  monthlyTarget: z.number().finite(),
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

const appDataSchema = z.object({
  habits: z.array(habitSchema),
  habitLogs: z.array(habitLogSchema),
  expenses: z.array(expenseSchema),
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
  if (fromVersion < 1) {
    // Reserve this branch for future schema migrations. Version 0 data is the
    // original validated local-storage shape.
  }
  return validateAppData(value)
}
