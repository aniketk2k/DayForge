import { addDays } from 'date-fns'
import type { Habit, HabitLog, HabitProtection } from '../types/app'
import { dateKey } from './dateUtils'
import { isHabitScheduledOnDate } from './habitSchedule'

export type HabitStreaks = {
  current: number
  longest: number
}

export function calculateHabitStreaks(
  habitId: string,
  logs: HabitLog[],
  habit?: Habit,
  protections: HabitProtection[] = [],
  asOf?: Date,
): HabitStreaks {
  const dates = [...new Set(logs.filter((log) => log.habitId === habitId && log.completed).map((log) => log.date))].sort()
  if (dates.length === 0) return { current: 0, longest: 0 }

  const completed = new Set(dates)
  const protectedDays = new Set(protections
    .filter((protection) => protection.habitId === habitId)
    .map((protection) => protection.date))
  const endDate = asOf ?? new Date(`${dates[dates.length - 1]}T12:00:00`)
  const endKey = dateKey(endDate)
  const start = new Date(`${dates[0]}T12:00:00`)
  const end = new Date(`${endKey}T12:00:00`)
  let longest = 0
  let run = 0

  for (let day = start; day <= end; day = addDays(day, 1)) {
    const key = dateKey(day)
    if (habit && !isHabitScheduledOnDate(habit, day)) continue
    if (completed.has(key)) {
      run += 1
      longest = Math.max(longest, run)
    } else if (protectedDays.has(key) || key === endKey) {
      continue
    } else {
      run = 0
    }
  }

  return { current: run, longest }
}