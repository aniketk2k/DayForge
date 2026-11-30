import { format, parseISO } from 'date-fns'
import { CheckCircle2, Target } from 'lucide-react'
import { useAppData } from '../../hooks/useAppData'
import { calculateWeeklyReview } from '../../utils/habitCalculations'

export function WeeklyReview() {
  const { data } = useAppData()
  const review = calculateWeeklyReview(data.habits, data.habitLogs)
  const range = `${format(parseISO(review.startDate), 'MMM d')} – ${format(parseISO(review.endDate), 'MMM d')}`

  return (
    <section className="card p-5" aria-labelledby="weekly-review-heading">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent)]">Weekly review</p>
          <h2 id="weekly-review-heading" className="mt-1 font-semibold text-[var(--text-strong)]">Last week · {range}</h2>
        </div>
        <CheckCircle2 className="text-emerald-400" size={18} />
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-2xl font-bold text-[var(--text-strong)]">{review.completed}<span className="ml-1 text-sm font-medium text-[var(--text-muted)]">/ {review.goal} habits</span></p>
        <p className="text-sm font-bold text-[var(--accent)]">{review.percentage}%</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--track)]">
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${review.percentage}%` }} />
      </div>
      {review.goal ? (
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <p className="text-[var(--text-muted)]"><Target className="mr-1 inline" size={13} /> Strongest: <strong className="text-[var(--text-strong)]">{review.bestHabit}</strong></p>
          <p className="text-[var(--text-muted)]">Focus next: <strong className="text-[var(--text-strong)]">{review.needsAttention}</strong></p>
        </div>
      ) : <p className="mt-3 text-xs text-[var(--text-muted)]">No habits were scheduled last week.</p>}
    </section>
  )
}
