import type { Habit } from '../types/app'
import { dateKey } from './dateUtils'

export function isHabitScheduledOnDate(habit: Habit, date: Date): boolean {
  const key = dateKey(date)
  if (habit.startDate && key < habit.startDate) return false
  if (habit.restDays?.includes(key)) return false

  const weekday = date.getDay()
  if (habit.restWeekdays?.includes(weekday)) return false
  if (habit.scheduledWeekdays?.length && !habit.scheduledWeekdays.includes(weekday)) return false
  return true
}
