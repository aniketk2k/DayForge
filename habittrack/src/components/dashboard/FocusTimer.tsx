import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, RotateCcw, Timer } from 'lucide-react'
import { useAppData } from '../../hooks/useAppData'
import { useToast } from '../../hooks/useToast'
import { dateKey } from '../../utils/dateUtils'

export function FocusTimer() {
  const { data, addFocusSession } = useAppData()
  const { showToast } = useToast()
  const [duration, setDuration] = useState(25)
  const [remaining, setRemaining] = useState(25 * 60)
  const [deadline, setDeadline] = useState<number | null>(null)
  const [habitId, setHabitId] = useState('')
  const activeHabits = useMemo(() => data.habits.filter((habit) => habit.active), [data.habits])

  useEffect(() => {
    if (deadline === null) return
    const intervalId = window.setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(secondsLeft)
      if (secondsLeft === 0) {
        window.clearInterval(intervalId)
        setDeadline(null)
        addFocusSession({
          habitId: habitId || undefined,
          date: dateKey(new Date()),
          durationMinutes: duration,
          completedAt: new Date().toISOString(),
        })
        showToast('Focus session complete.')
      }
    }, 250)
    return () => window.clearInterval(intervalId)
  }, [addFocusSession, deadline, duration, habitId, showToast])

  const changeDuration = (value: string) => {
    const next = Math.min(120, Math.max(1, Number(value) || 1))
    setDuration(next)
    if (deadline === null) setRemaining(next * 60)
  }

  const start = () => setDeadline(Date.now() + remaining * 1000)
  const pause = () => {
    if (deadline !== null) setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    setDeadline(null)
  }
  const reset = () => {
    setDeadline(null)
    setRemaining(duration * 60)
  }
  const completeNow = () => {
    const elapsedMinutes = Math.max(1, Math.ceil((duration * 60 - remaining) / 60))
    setDeadline(null)
    addFocusSession({
      habitId: habitId || undefined,
      date: dateKey(new Date()),
      durationMinutes: elapsedMinutes,
      completedAt: new Date().toISOString(),
    })
    setRemaining(duration * 60)
    showToast('Focus session logged.')
  }
  const formattedRemaining = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`

  return (
    <section className="card p-5" aria-labelledby="focus-timer-heading">
      <div className="flex items-center gap-2">
        <Timer className="text-[var(--accent)]" size={18} />
        <h2 id="focus-timer-heading" className="font-semibold text-[var(--text-strong)]">Focus timer</h2>
      </div>
      <label className="mt-4 block text-xs text-[var(--text-muted)]">Link session to a habit
        <select className="field mt-1" value={habitId} onChange={(event) => setHabitId(event.target.value)} disabled={deadline !== null}>
          <option value="">No linked habit</option>
          {activeHabits.map((habit) => <option key={habit.id} value={habit.id}>{habit.name}</option>)}
        </select>
      </label>
      <div className="my-4 text-center">
        <p className="font-mono text-4xl font-bold tracking-wider text-[var(--text-strong)]" aria-live="polite">{formattedRemaining}</p>
        <label className="mt-2 inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">Minutes
          <input className="field !w-20" type="number" min="1" max="120" value={duration} onChange={(event) => changeDuration(event.target.value)} disabled={deadline !== null} aria-label="Focus duration in minutes" />
        </label>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {deadline === null
          ? <button className="btn-primary" type="button" onClick={start}><Play size={15} /> Start</button>
          : <button className="box-button" type="button" onClick={pause}><Pause size={15} /> Pause</button>}
        <button className="box-button" type="button" onClick={reset}><RotateCcw size={15} /> Reset</button>
        {remaining < duration * 60 ? <button className="box-button" type="button" onClick={completeNow}>Log session</button> : null}
      </div>
      {data.focusSessions.length ? <p className="mt-3 text-center text-xs text-[var(--text-muted)]">{data.focusSessions.length} focus session{data.focusSessions.length === 1 ? '' : 's'} logged</p> : null}
    </section>
  )
}
