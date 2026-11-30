import { addDays, differenceInCalendarDays, eachDayOfInterval, endOfWeek, startOfWeek, subWeeks } from 'date-fns'
import type { Habit, HabitLog, JournalEntry } from '../types/app'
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

export type WeeklyReview = {
  startDate: string
  endDate: string
  completed: number
  goal: number
  percentage: number
  bestHabit?: string
  needsAttention?: string
}

export type MoodCompletionInsight = {
  mood: number
  days: number
  averageCompletion: number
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

export function calculateHabitGoalForDays(habit: Habit, days: Date[]): number {
  if (habit.cadenceTarget && habit.cadencePeriodDays && days.length > 0) {
    const createdAt = Date.parse(habit.createdAt)
    const anchor = habit.startDate
      ? new Date(`${habit.startDate}T12:00:00`)
      : Number.isFinite(createdAt)
        ? new Date(createdAt)
        : days[0]!
    const periodDays = habit.cadencePeriodDays
    const scheduledByPeriod = new Map<number, Date[]>()
    for (const day of days) {
      if (!isHabitScheduledOnDate(habit, day)) continue
      const periodIndex = Math.floor(differenceInCalendarDays(day, anchor) / periodDays)
      if (periodIndex < 0) continue
      const periodDates = scheduledByPeriod.get(periodIndex) ?? []
      periodDates.push(day)
      scheduledByPeriod.set(periodIndex, periodDates)
    }
    let target = 0
    for (const [periodIndex, includedDays] of scheduledByPeriod) {
      const periodStart = addDays(anchor, periodIndex * periodDays)
      const periodDates = Array.from({ length: periodDays }, (_, index) => addDays(periodStart, index))
        .filter((day) => isHabitScheduledOnDate(habit, day))
      const periodTarget = Math.min(habit.cadenceTarget, periodDates.length)
      target += Math.min(includedDays.length, Math.ceil(periodTarget * includedDays.length / Math.max(periodDates.length, 1)))
    }
    return target
  }
  const weeklyTarget = habit.weeklyTarget
  if (weeklyTarget !== undefined) {
    const scheduledByWeek = new Map<string, number>()
    for (const day of days) {
      if (!isHabitScheduledOnDate(habit, day)) continue
      const weekKey = dateKey(startOfWeek(day, { weekStartsOn: 1 }))
      scheduledByWeek.set(weekKey, (scheduledByWeek.get(weekKey) ?? 0) + 1)
    }
    return [...scheduledByWeek.values()].reduce((total, scheduledDays) => total + Math.min(weeklyTarget, scheduledDays), 0)
  }
  const scheduledDays = days.filter((day) => isHabitScheduledOnDate(habit, day)).length
  return Math.min(habit.monthlyTarget, scheduledDays)
}

function calculateWeeklyHabitGoal(habit: Habit, days: Date[]): number {
  const scheduledDays = days.filter((day) => isHabitScheduledOnDate(habit, day)).length
  if (habit.cadenceTarget && habit.cadencePeriodDays) return calculateHabitGoalForDays(habit, days)
  return habit.weeklyTarget === undefined ? scheduledDays : Math.min(habit.weeklyTarget, scheduledDays)
}

export function calculateHabitAnalytics(habits: Habit[], logs: HabitLog[], month: Date): HabitAnalytics {
  const activeHabits = habits.filter((habit) => habit.active).sort((a, b) => a.order - b.order)
  const activeHabitIds = new Set(activeHabits.map((habit) => habit.id))
  const logKeys = completedLogKeys(logs, month, activeHabitIds)
  const days = getMonthDays(month)
  const completed = countCompleted(logKeys, activeHabits, days)
  const goal = activeHabits.reduce((total, habit) => total + calculateHabitGoalForDays(habit, days), 0)

  const daily = days.map((day) => {
    const completedForDay = countCompleted(logKeys, activeHabits, [day])
    const total = activeHabits.filter((habit) => isHabitScheduledOnDate(habit, day)).length
    return { day: day.getDate(), date: dateKey(day), completed: completedForDay, total, percentage: total === 0 ? 0 : Math.round((completedForDay / total) * 100) }
  })

  const weekly = getMonthWeeks(month).map((week) => {
    const completedForWeek = countCompleted(logKeys, activeHabits, week)
    const total = activeHabits.reduce((sum, habit) => sum + calculateWeeklyHabitGoal(habit, week), 0)
    return { label: `${week[0]?.getDate()}-${week[week.length - 1]?.getDate()}`, startDay: week[0]?.getDate() ?? 0, endDay: week[week.length - 1]?.getDate() ?? 0, completed: completedForWeek, total, percentage: total === 0 ? 0 : Math.round((completedForWeek / total) * 100) }
  })

  const leaderboard = activeHabits.map((habit) => {
    const completedForHabit = countCompleted(logKeys, [habit], days)
    const habitGoal = calculateHabitGoalForDays(habit, days)
    return { habit, completed: completedForHabit, remaining: Math.max(habitGoal - completedForHabit, 0), percentage: habitGoal === 0 ? 0 : Math.min(100, Math.round((completedForHabit / habitGoal) * 100)) }
  }).sort((a, b) => b.percentage - a.percentage || b.completed - a.completed)

  return { completed, goal, remaining: Math.max(goal - completed, 0), percentage: goal === 0 ? 0 : Math.min(100, Math.round((completed / goal) * 100)), daily, weekly, leaderboard }
}

export function calculateWeeklyReview(habits: Habit[], logs: HabitLog[], referenceDate = new Date()): WeeklyReview {
  const start = startOfWeek(subWeeks(referenceDate, 1), { weekStartsOn: 1 })
  const end = endOfWeek(start, { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start, end })
  const activeHabits = habits.filter((habit) => habit.active)
  const completedLogs = new Set(logs.filter((log) => log.completed).map((log) => `${log.habitId}:${log.date}`))
  const perHabit = activeHabits.map((habit) => {
    const goal = calculateHabitGoalForDays(habit, days)
    const completed = days.filter((day) => isHabitScheduledOnDate(habit, day) && completedLogs.has(`${habit.id}:${dateKey(day)}`)).length
    return { habit, goal, completed, percentage: goal ? completed / goal : 0 }
  }).filter((item) => item.goal > 0)
  const completed = perHabit.reduce((sum, item) => sum + item.completed, 0)
  const goal = perHabit.reduce((sum, item) => sum + item.goal, 0)
  const sorted = [...perHabit].sort((a, b) => b.percentage - a.percentage || b.completed - a.completed)
  return {
    startDate: dateKey(start),
    endDate: dateKey(end),
    completed,
    goal,
    percentage: goal ? Math.min(100, Math.round((completed / goal) * 100)) : 0,
    bestHabit: sorted[0]?.habit.name,
    needsAttention: sorted.at(-1)?.habit.name,
  }
}

export function calculateMoodCompletionInsights(habits: Habit[], logs: HabitLog[], entries: JournalEntry[]): MoodCompletionInsight[] {
  const activeHabits = habits.filter((habit) => habit.active)
  const completed = new Set(logs.filter((log) => log.completed).map((log) => `${log.habitId}:${log.date}`))
  const byMood = new Map<number, number[]>()
  for (const entry of entries) {
    if (entry.mood === undefined) continue
    const scheduled = activeHabits.filter((habit) => isHabitScheduledOnDate(habit, new Date(`${entry.date}T12:00:00`)))
    if (scheduled.length === 0) continue
    const rate = scheduled.filter((habit) => completed.has(`${habit.id}:${entry.date}`)).length / scheduled.length
    const rates = byMood.get(entry.mood) ?? []
    rates.push(rate)
    byMood.set(entry.mood, rates)
  }
  return [...byMood].map(([mood, rates]) => ({
    mood,
    days: rates.length,
    averageCompletion: Math.round(rates.reduce((sum, rate) => sum + rate, 0) / rates.length * 100),
  })).sort((a, b) => a.mood - b.mood)
}