import { addDays, format, startOfToday } from 'date-fns'
import { useState } from 'react'
import { useAppData } from '../../hooks/useAppData'
import { useToast } from '../../hooks/useToast'
import { dateKey } from '../../utils/dateUtils'

export function DashboardJournal() {
  const { data, saveJournalEntry } = useAppData()
  const { showToast } = useToast()
  const [selectedDate, setSelectedDate] = useState(() => startOfToday())
  const selectedKey = dateKey(selectedDate)
  const savedContent = data.journalEntries.find((entry) => entry.date === selectedKey)?.content ?? ''
  const [draft, setDraft] = useState({ date: selectedKey, content: savedContent })
  const content = draft.date === selectedKey ? draft.content : savedContent

  const save = () => {
    saveJournalEntry(selectedKey, content)
    showToast(content.trim() ? 'Reflection saved.' : 'Reflection cleared.', 'info')
  }

  return (
    <section className="card p-5" aria-labelledby="daily-journal-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Daily reflection</p>
          <h2 id="daily-journal-heading" className="mt-1 text-lg font-semibold text-[var(--text-strong)]">{format(selectedDate, 'EEEE, MMMM d')}</h2>
        </div>
        <div className="flex items-center gap-2">
          <button className="box-button" type="button" onClick={() => setSelectedDate((date) => addDays(date, -1))} aria-label="Previous journal day">Previous</button>
          <input className="field !w-auto" type="date" value={selectedKey} onChange={(event) => {
            if (event.target.value) setSelectedDate(new Date(`${event.target.value}T12:00:00`))
          }} aria-label="Journal date" />
          <button className="box-button" type="button" onClick={() => setSelectedDate((date) => addDays(date, 1))} aria-label="Next journal day">Next</button>
        </div>
      </div>
      <label className="sr-only" htmlFor="daily-reflection">Daily reflection</label>
      <textarea id="daily-reflection" className="field mt-4 min-h-28" value={content} maxLength={5000} onChange={(event) => setDraft({ date: selectedKey, content: event.target.value })} placeholder="What went well today? What would you like to improve?" />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-[var(--text-muted)]">{content.length}/5000</span>
        <button className="btn-primary" type="button" onClick={save}>Save reflection</button>
      </div>
    </section>
  )
}
