import { describe, expect, it } from 'vitest'
import type { Habit, HabitLog, HabitProtection } from '../types/app'
import { calculateHabitStreaks } from '../utils/streakCalculations'

const logs: HabitLog[] = [
  { id: '1', habitId: 'habit', date: '2026-09-01', completed: true },
  { id: '2', habitId: 'habit', date: '2026-09-02', completed: true },
  { id: '3', habitId: 'habit', date: '2026-09-03', completed: true },
  { id: '4', habitId: 'habit', date: '2026-09-05', completed: true },
  { id: '5', habitId: 'habit', date: '2026-09-06', completed: true },
  { id: '6', habitId: 'other', date: '2026-09-01', completed: true },
]

describe('habit streak calculations', () => {
  it('finds the current and longest consecutive runs', () => {
    expect(calculateHabitStreaks('habit', logs)).toEqual({ current: 2, longest: 3 })
  })

  it('ignores incomplete logs and returns zero for no completions', () => {
    expect(calculateHabitStreaks('missing', logs)).toEqual({ current: 0, longest: 0 })
    expect(calculateHabitStreaks('habit', [...logs, { id: '7', habitId: 'habit', date: '2026-09-07', completed: false }])).toEqual({ current: 2, longest: 3 })
  })

  it('keeps scheduled-day streaks across weekly rest days', () => {
    const habit: Habit = {
      id: 'habit',
      name: 'Habit',
      icon: 'H',
      color: '#fff',
      monthlyTarget: 20,
      scheduledWeekdays: [2, 4],
      order: 0,
      active: true,
      createdAt: '',
    }
    const scheduledLogs: HabitLog[] = [
      { id: 'tue', habitId: 'habit', date: '2026-09-01', completed: true },
      { id: 'thu', habitId: 'habit', date: '2026-09-03', completed: true },
    ]
    expect(calculateHabitStreaks('habit', scheduledLogs, habit, [], new Date(2026, 8, 3))).toEqual({ current: 2, longest: 2 })
  })

  it('uses freeze and grace dates to preserve a scheduled streak', () => {
    const protections: HabitProtection[] = [
      { id: 'freeze', habitId: 'habit', date: '2026-09-02', kind: 'freeze' },
    ]
    expect(calculateHabitStreaks('habit', logs.slice(0, 3), undefined, protections, new Date(2026, 8, 3))).toEqual({ current: 3, longest: 3 })
  })

  it('keeps streak lengths within completed-day counts across deterministic log patterns', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const generated = Array.from({ length: 30 }, (_, index) => ({
        id: `${seed}-${index}`,
        habitId: 'generated',
        date: `2026-09-${String(index + 1).padStart(2, '0')}`,
        completed: ((index + 1) * (seed + 3)) % 7 < 3,
      }))
      const completedCount = generated.filter((log) => log.completed).length
      const result = calculateHabitStreaks('generated', [...generated, ...generated.slice(0, 1)], undefined, [], new Date(2026, 8, 30))
      expect(result.current).toBeLessThanOrEqual(result.longest)
      expect(result.longest).toBeLessThanOrEqual(completedCount)
    }
  })
})