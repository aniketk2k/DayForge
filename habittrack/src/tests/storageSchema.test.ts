import { describe, expect, it } from 'vitest'
import { createDemoData } from '../data/demoData'
import { APP_DATA_SCHEMA_VERSION, migrateAppData, validateAppData } from '../utils/storageSchema'

describe('versioned app data validation', () => {
  it('upgrades a valid legacy workspace with empty productivity records', () => {
    const legacy = createDemoData()
    const { habitProtections: _protections, journalEntries: _journal, savedAnalyticsViews: _views, ...oldData } = legacy

    const result = migrateAppData(oldData, 1)

    expect(result.valid).toBe(true)
    if (result.valid) {
      expect(result.data.habitProtections).toEqual([])
      expect(result.data.journalEntries).toEqual([])
      expect(result.data.savedAnalyticsViews).toEqual([])
    }
  })

  it('rejects invalid schedules and unsupported future schema versions', () => {
    const workspace = createDemoData()
    workspace.habits[0]!.scheduledWeekdays = [7]
    expect(validateAppData(workspace).valid).toBe(false)
    expect(migrateAppData(createDemoData(), APP_DATA_SCHEMA_VERSION + 1).valid).toBe(false)
  })

  it('preserves recurring expense links through schema validation', () => {
    const workspace = createDemoData()
    const recurringExpense = workspace.expenses[0]
    if (!recurringExpense) throw new Error('Demo expense fixture is missing.')
    recurringExpense.recurringRuleId = 'monthly-rent'

    const result = validateAppData(workspace)
    expect(result.valid).toBe(true)
    if (result.valid) expect(result.data.expenses[0]?.recurringRuleId).toBe('monthly-rent')
  })
})
