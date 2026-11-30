import { describe, expect, it } from 'vitest'
import type { Habit, HabitLog } from '../types/app'
import { calculateHabitAnalytics, calculateHabitGoalForDays, calculateMoodCompletionInsights, calculateWeeklyReview } from '../utils/habitCalculations'
import { getMonthDays } from '../utils/dateUtils'

const habits: Habit[] = [
  { id: 'one', name: 'One', icon: '1', color: '#fff', monthlyTarget: 2, order: 0, active: true, createdAt: '' },
  { id: 'two', name: 'Two', icon: '2', color: '#fff', monthlyTarget: 4, order: 1, active: true, createdAt: '' },
  { id: 'archived', name: 'Archived', icon: '3', color: '#fff', monthlyTarget: 30, order: 2, active: false, createdAt: '' },
]

const logs: HabitLog[] = [
  { id: '1', habitId: 'one', date: '2026-09-01', completed: true },
  { id: '2', habitId: 'one', date: '2026-09-02', completed: true },
  { id: '3', habitId: 'two', date: '2026-09-01', completed: true },
  { id: '4', habitId: 'two', date: '2026-09-02', completed: false },
  { id: '5', habitId: 'archived', date: '2026-09-01', completed: true },
]

describe('habit analytics', () => {
  it('calculates active goals, completion, remaining, and capped progress', () => {
    const result = calculateHabitAnalytics(habits, logs, new Date(2026, 8, 1))
    expect(result.completed).toBe(3)
    expect(result.goal).toBe(6)
    expect(result.remaining).toBe(3)
    expect(result.percentage).toBe(50)
  })

  it('calculates daily and weekly totals from actual calendar days', () => {
    const result = calculateHabitAnalytics(habits, logs, new Date(2026, 8, 1))
    expect(result.daily[0]).toMatchObject({ day: 1, completed: 2, total: 2, percentage: 100 })
    expect(result.weekly[0]).toMatchObject({ label: '1-6', completed: 3, total: 12, percentage: 25 })
  })

  it('sorts the leaderboard by capped completion percentage', () => {
    const result = calculateHabitAnalytics(habits, logs, new Date(2026, 8, 1))
    expect(result.leaderboard.map((item) => item.habit.id)).toEqual(['one', 'two'])
    expect(result.leaderboard[0]?.remaining).toBe(0)
  })

  it('caps leaderboard progress when completions exceed the target', () => {
    const overTarget = { ...habits[0]!, monthlyTarget: 1 }
    const result = calculateHabitAnalytics([overTarget], logs, new Date(2026, 8, 1))
    expect(result.leaderboard[0]).toMatchObject({ completed: 2, remaining: 0, percentage: 100 })
  })

  it('uses scheduled days and weekly goals when calculating targets', () => {
    const scheduledHabit: Habit = {
      id: 'scheduled',
      name: 'Scheduled',
      icon: 'S',
      color: '#fff',
      monthlyTarget: 30,
      weeklyTarget: 2,
      scheduledWeekdays: [2, 4, 6],
      restDays: ['2026-09-03'],
      order: 0,
      active: true,
      createdAt: '',
    }
    const scheduledLogs: HabitLog[] = [
      { id: 'scheduled-1', habitId: 'scheduled', date: '2026-09-01', completed: true },
      { id: 'scheduled-2', habitId: 'scheduled', date: '2026-09-05', completed: true },
      { id: 'rest-day', habitId: 'scheduled', date: '2026-09-03', completed: true },
    ]

    const result = calculateHabitAnalytics([scheduledHabit], scheduledLogs, new Date(2026, 8, 1))
    expect(result.goal).toBe(9)
    expect(result.completed).toBe(2)
    expect(result.weekly[0]).toMatchObject({ total: 2, completed: 2 })
    expect(result.leaderboard[0]).toMatchObject({ remaining: 7 })
  })

  it('excludes paused dates and prorates flexible cadence targets', () => {
    const flexibleHabit: Habit = {
      id: 'flexible',
      name: 'Flexible',
      icon: 'F',
      color: '#fff',
      monthlyTarget: 30,
      cadenceTarget: 2,
      cadencePeriodDays: 14,
      startDate: '2026-09-01',
      pausedPeriods: [{ startDate: '2026-09-03', endDate: '2026-09-05' }],
      order: 0,
      active: true,
      createdAt: '',
    }

    expect(calculateHabitGoalForDays(flexibleHabit, getMonthDays(new Date(2026, 8, 1)))).toBe(5)
  })

  it('summarizes the prior week and groups mood completion rates', () => {
    const weeklyHabit: Habit = { ...habits[0]!, weeklyTarget: 2, monthlyTarget: 30, startDate: '2026-09-01' }
    const weeklyLogs: HabitLog[] = [
      { id: 'monday', habitId: 'one', date: '2026-09-07', completed: true },
      { id: 'tuesday', habitId: 'one', date: '2026-09-08', completed: true },
    ]
    const review = calculateWeeklyReview([weeklyHabit], weeklyLogs, new Date(2026, 8, 16))
    expect(review).toMatchObject({ startDate: '2026-09-07', endDate: '2026-09-13', goal: 2, completed: 2, percentage: 100 })

    const insights = calculateMoodCompletionInsights([weeklyHabit], weeklyLogs, [
      { date: '2026-09-07', content: 'Good day', updatedAt: '', mood: 5 },
      { date: '2026-09-08', content: 'Good day', updatedAt: '', mood: 5 },
      { date: '2026-09-09', content: 'Low energy', updatedAt: '', mood: 1 },
    ])
    expect(insights).toEqual([
      { mood: 1, days: 1, averageCompletion: 0 },
      { mood: 5, days: 2, averageCompletion: 100 },
    ])
  })
})