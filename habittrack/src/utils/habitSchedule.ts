import type { Habit } from '../types/app'
import { dateKey } from './dateUtils'

export function isHabitPausedOnDate(habit: Habit, date: Date): boolean {
  const key = dateKey(date)
  return habit.pausedPeriods?.some((period) => key >= period.startDate && (!period.endDate || key <= period.endDate)) ?? false
}

export function isHabitScheduledOnDate(habit: Habit, date: Date): boolean {
  const key = dateKey(date)
  if (isHabitPausedOnDate(habit, date)) return false
  if (habit.startDate && key < habit.startDate) return false
  if (habit.restDays?.includes(key)) return false

  const weekday = date.getDay()
  if (habit.restWeekdays?.includes(weekday)) return false
  if (habit.scheduledWeekdays?.length && !habit.scheduledWeekdays.includes(weekday)) return false
  return true
}
