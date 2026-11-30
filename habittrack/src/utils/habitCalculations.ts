import type { Habit, HabitLog } from '../types/app'
import { dateKey, getMonthDays, getMonthWeeks } from './dateUtils'
import { isHabitScheduledOnDate } from './habitSchedule'

export type DailyProgress = {
  day: number
  date: string
  completed: number
  total: number
  percentage: number
}

export type WeeklyProgress = {
  label: string
  startDay: number
  endDay: number
  completed: number
  total: number
  percentage: number
}

export type HabitRanking = {
  habit: Habit
  completed: number
  remaining: number
  percentage: number
}

export type HabitAnalytics = {
  completed: number
  goal: number
  remaining: number
  percentage: number
  daily: DailyProgress[]
  weekly: WeeklyProgress[]
  leaderboard: HabitRanking[]
}

function completedLogKeys(logs: HabitLog[], month: Date, activeHabitIds: Set<string>): Set<string> {
  const monthPrefix = dateKey(getMonthDays(month)[0]).slice(0, 7)
  return new Set(logs.filter((log) => log.completed && activeHabitIds.has(log.habitId) && log.date.startsWith(monthPrefix)).map((log) => `${log.habitId}:${log.date}`))
}

function countCompleted(logKeys: Set<string>, habits: Habit[], days: Date[]): number {
  let completed = 0
  for (const habit of habits) {
    for (const day of days) {
      completed += isHabitScheduledOnDate(habit, day) && logKeys.has(`${habit.id}:${dateKey(day)}`) ? 1 : 0
    }
  }
  return completed
}

function targetForDays(habit: Habit, days: Date[]): number {
  const scheduledDays = days.filter((day) => isHabitScheduledOnDate(habit, day)).length
  return habit.weeklyTarget === undefined ? scheduledDays : Math.min(habit.weeklyTarget, scheduledDays)
}

export function calculateHabitAnalytics(habits: Habit[], logs: HabitLog[], month: Date): HabitAnalytics {
  const activeHabits = habits.filter((habit) => habit.active).sort((a, b) => a.order - b.order)
  const activeHabitIds = new Set(activeHabits.map((habit) => habit.id))
  const logKeys = completedLogKeys(logs, month, activeHabitIds)
  const days = getMonthDays(month)
  const completed = countCompleted(logKeys, activeHabits, days)
  const goal = activeHabits.reduce((total, habit) => {
    if (habit.weeklyTarget === undefined) return total + Math.min(habit.monthlyTarget, days.filter((day) => isHabitScheduledOnDate(habit, day)).length)
    return total + getMonthWeeks(month).reduce((weeklyTotal, week) => weeklyTotal + targetForDays(habit, week), 0)
  }, 0)

  const daily = days.map((day) => {
    const completedForDay = countCompleted(logKeys, activeHabits, [day])
    const total = activeHabits.filter((habit) => isHabitScheduledOnDate(habit, day)).length
    return { day: day.getDate(), date: dateKey(day), completed: completedForDay, total, percentage: total === 0 ? 0 : Math.round((completedForDay / total) * 100) }
  })

  const weekly = getMonthWeeks(month).map((week) => {
    const completedForWeek = countCompleted(logKeys, activeHabits, week)
    const total = activeHabits.reduce((sum, habit) => sum + targetForDays(habit, week), 0)
    return { label: `${week[0]?.getDate()}-${week[week.length - 1]?.getDate()}`, startDay: week[0]?.getDate() ?? 0, endDay: week[week.length - 1]?.getDate() ?? 0, completed: completedForWeek, total, percentage: total === 0 ? 0 : Math.round((completedForWeek / total) * 100) }
  })

  const leaderboard = activeHabits.map((habit) => {
    const completedForHabit = countCompleted(logKeys, [habit], days)
    const habitGoal = habit.weeklyTarget === undefined
      ? Math.min(habit.monthlyTarget, days.filter((day) => isHabitScheduledOnDate(habit, day)).length)
      : getMonthWeeks(month).reduce((sum, week) => sum + targetForDays(habit, week), 0)
    return { habit, completed: completedForHabit, remaining: Math.max(habitGoal - completedForHabit, 0), percentage: habitGoal === 0 ? 0 : Math.min(100, Math.round((completedForHabit / habitGoal) * 100)) }
  }).sort((a, b) => b.percentage - a.percentage || b.completed - a.completed)

  return { completed, goal, remaining: Math.max(goal - completed, 0), percentage: goal === 0 ? 0 : Math.min(100, Math.round((completed / goal) * 100)), daily, weekly, leaderboard }
}