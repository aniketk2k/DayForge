import { describe, expect, it } from 'vitest'
import { dateKey, getMonthDays, getMonthWeeks } from '../utils/dateUtils'

describe('calendar utilities', () => {
  it('generates the correct number of days for regular, short, and leap months', () => {
    expect(getMonthDays(new Date(2026, 8, 1))).toHaveLength(30)
    expect(getMonthDays(new Date(2027, 1, 1))).toHaveLength(28)
    expect(getMonthDays(new Date(2028, 1, 1))).toHaveLength(29)
    expect(getMonthDays(new Date(2026, 11, 1))).toHaveLength(31)
  })

  it('groups September 2026 into a partial first week and four full weeks', () => {
    const weeks = getMonthWeeks(new Date(2026, 8, 1))
    expect(weeks.map((week) => week.length)).toEqual([6, 7, 7, 7, 3])
    expect(weeks[0]?.[0].getDate()).toBe(1)
    expect(weeks[4]?.[2].getDate()).toBe(30)
  })

  it('keeps every month grouped in order across weekdays, years, and leap boundaries', () => {
    for (let year = 2020; year <= 2032; year += 1) {
      for (let month = 0; month < 12; month += 1) {
        const date = new Date(year, month, 1)
        const days = getMonthDays(date).map(dateKey)
        const weeks = getMonthWeeks(date)
        expect(weeks.flat().map(dateKey)).toEqual(days)
        expect(weeks.every((week) => week.length > 0 && week.length <= 7)).toBe(true)
      }
    }
  })

  it('preserves local calendar dates near day and year boundaries', () => {
    expect(dateKey(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31')
    expect(dateKey(new Date(2027, 0, 1, 0, 0, 1))).toBe('2027-01-01')
    expect(getMonthDays(new Date(2027, 0, 1)).map(dateKey)[0]).toBe('2027-01-01')
  })
})