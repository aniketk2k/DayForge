import { useEffect, useRef } from 'react'
import type { Habit, HabitLog } from '../types/app'
import { dateKey } from '../utils/dateUtils'
import { isHabitScheduledOnDate } from '../utils/habitSchedule'

export function useHabitReminders(habits: Habit[], logs: HabitLog[], enabled: boolean) {
  const sentReminders = useRef(new Set<string>())

  useEffect(() => {
    if (!enabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return

    const checkReminders = () => {
      const now = new Date()
      const today = dateKey(now)
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

      habits.forEach((habit) => {
        if (!habit.active || habit.reminderTime !== currentTime || !isHabitScheduledOnDate(habit, now)) return
        if (logs.some((log) => log.habitId === habit.id && log.date === today && log.completed)) return
        const key = `${habit.id}:${today}`
        if (sentReminders.current.has(key)) return

        sentReminders.current.add(key)
        new Notification(`Habit reminder: ${habit.name}`, {
          body: habit.description || 'Take a moment to complete your habit.',
          tag: key,
        })
      })
    }

    checkReminders()
    const intervalId = window.setInterval(checkReminders, 15_000)
    return () => window.clearInterval(intervalId)
  }, [enabled, habits, logs])
}
