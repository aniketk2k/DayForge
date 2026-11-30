import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Archive, ArrowDown, ArrowUp, Bell, Edit3, Plus, RotateCcw, Shield, ShieldCheck, Trash2, X } from 'lucide-react'
import type { Habit, HabitProtection } from '../../types/app'
import { useAppData } from '../../hooks/useAppData'
import { useHabitReminders } from '../../hooks/useHabitReminders'
import { useToast } from '../../hooks/useToast'
import { useVirtualRows } from '../../hooks/useVirtualRows'
import { calculateHabitAnalytics } from '../../utils/habitCalculations'
import { dateKey } from '../../utils/dateUtils'
import { isHabitPausedOnDate } from '../../utils/habitSchedule'
import { ConfirmDialog } from '../common/ConfirmDialog'

type HabitFormValues = Pick<Habit, 'name' | 'icon' | 'color' | 'monthlyTarget' | 'description'> &
  Partial<Pick<Habit, 'weeklyTarget' | 'cadenceTarget' | 'cadencePeriodDays' | 'pausedPeriods' | 'scheduledWeekdays' | 'restWeekdays' | 'startDate' | 'restDays' | 'reminderTime' | 'group' | 'tags'>>

const blank: HabitFormValues = {
  name: '',
  icon: '✨',
  color: '#56d9e8',
  monthlyTarget: 20,
  pausedPeriods: [],
  description: '',
  scheduledWeekdays: [],
  restWeekdays: [],
  restDays: [],
  tags: [],
  startDate: dateKey(new Date()),
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const routines = [
  {
    name: 'Balanced morning',
    habits: [
      { name: 'Morning walk', icon: '🚶', monthlyTarget: 20 },
      { name: 'Read 10 pages', icon: '📖', monthlyTarget: 20 },
      { name: 'Plan the day', icon: '📝', monthlyTarget: 20 },
    ],
  },
  {
    name: 'Healthy routine',
    habits: [
      { name: 'Drink water', icon: '💧', monthlyTarget: 25 },
      { name: 'Move for 30 minutes', icon: '🏃', monthlyTarget: 20 },
      { name: 'Sleep on time', icon: '🌙', monthlyTarget: 20 },
    ],
  },
  {
    name: 'Deep work',
    habits: [
      { name: 'Focus session 1', icon: '🧠', monthlyTarget: 20 },
      { name: 'Focus session 2', icon: '⌛', monthlyTarget: 20 },
      { name: 'Review priorities', icon: '🎯', monthlyTarget: 20 },
    ],
  },
]

function HabitForm({ initial, onSave, onClose }: { initial?: Habit; onSave: (values: HabitFormValues) => void; onClose: () => void }) {
  const [todayKey] = useState(() => dateKey(new Date()))
  const [form, setForm] = useState<HabitFormValues>(initial ? {
    name: initial.name,
    icon: initial.icon,
    color: initial.color,
    monthlyTarget: initial.monthlyTarget,
    description: initial.description ?? '',
    weeklyTarget: initial.weeklyTarget,
    cadenceTarget: initial.cadenceTarget,
    cadencePeriodDays: initial.cadencePeriodDays,
    pausedPeriods: initial.pausedPeriods ?? [],
    scheduledWeekdays: initial.scheduledWeekdays ?? [],
    restWeekdays: initial.restWeekdays ?? [],
    startDate: initial.startDate ?? '',
    restDays: initial.restDays ?? [],
    reminderTime: initial.reminderTime ?? '',
    group: initial.group ?? '',
    tags: initial.tags ?? [],
  } : blank)
  const [tagsText, setTagsText] = useState((initial?.tags ?? []).join(', '))
  const [pauseStartDate, setPauseStartDate] = useState('')
  const [pauseEndDate, setPauseEndDate] = useState('')

  const toggleDay = (field: 'scheduledWeekdays' | 'restWeekdays', day: number) => {
    const days = form[field] ?? []
    setForm({ ...form, [field]: days.includes(day) ? days.filter((value) => value !== day) : [...days, day].sort() })
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.name.trim()) return
    const cadenceTarget = form.cadenceTarget && form.cadenceTarget > 0 ? Math.floor(form.cadenceTarget) : undefined
    const pausePeriods = [...(form.pausedPeriods ?? [])]
    if (pauseStartDate) {
      if (pauseEndDate && pauseEndDate < pauseStartDate) return
      pausePeriods.push({ startDate: pauseStartDate, endDate: pauseEndDate || undefined })
    }
    onSave({
      ...form,
      name: form.name.trim(),
      monthlyTarget: Math.max(1, form.monthlyTarget),
      weeklyTarget: cadenceTarget ? undefined : form.weeklyTarget && form.weeklyTarget > 0 ? Math.floor(form.weeklyTarget) : undefined,
      cadenceTarget,
      cadencePeriodDays: cadenceTarget ? Math.max(1, Math.floor(form.cadencePeriodDays ?? 14)) : undefined,
      pausedPeriods: pausePeriods,
      scheduledWeekdays: form.scheduledWeekdays?.length ? form.scheduledWeekdays : undefined,
      restWeekdays: form.restWeekdays?.length ? form.restWeekdays : undefined,
      reminderTime: form.reminderTime || undefined,
      startDate: form.startDate || undefined,
      group: form.group?.trim() || undefined,
      tags: tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm">
      <form className="my-auto w-full max-w-2xl rounded-3xl border border-[var(--border)] bg-[var(--panel)] p-6 shadow-2xl" onSubmit={submit}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent)]">Habit library</p>
            <h2 className="mt-1 text-xl font-semibold text-[var(--text-strong)]">{initial ? 'Edit habit' : 'Add habit'}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close habit form"><X size={18} /></button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_5rem]">
          <label className="text-sm font-semibold text-[var(--text-muted)]">Habit name
            <input className="field mt-2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Icon
            <input className="field mt-2 text-center text-xl" value={form.icon} onChange={(event) => setForm({ ...form, icon: event.target.value })} maxLength={2} />
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[var(--text-muted)]">Monthly target
            <input className="field mt-2" type="number" min="1" max="31" value={form.monthlyTarget} onChange={(event) => setForm({ ...form, monthlyTarget: Number(event.target.value) })} />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Weekly target (optional)
            <input className="field mt-2" type="number" min="1" max="7" value={form.weeklyTarget ?? ''} onChange={(event) => setForm({ ...form, weeklyTarget: event.target.value ? Number(event.target.value) : undefined })} placeholder="Use monthly target" />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Flexible target (optional)
            <input className="field mt-2" type="number" min="1" max="366" value={form.cadenceTarget ?? ''} onChange={(event) => setForm({ ...form, cadenceTarget: event.target.value ? Number(event.target.value) : undefined })} placeholder="Completions per period" />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Period length in days
            <input className="field mt-2" type="number" min="1" max="366" value={form.cadencePeriodDays ?? 14} onChange={(event) => setForm({ ...form, cadencePeriodDays: event.target.value ? Number(event.target.value) : undefined })} disabled={!form.cadenceTarget} />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Start date
            <input className="field mt-2" type="date" value={form.startDate ?? ''} onChange={(event) => setForm({ ...form, startDate: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Reminder time
            <input className="field mt-2" type="time" value={form.reminderTime ?? ''} onChange={(event) => setForm({ ...form, reminderTime: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Group
            <input className="field mt-2" value={form.group ?? ''} onChange={(event) => setForm({ ...form, group: event.target.value })} placeholder="e.g. Health" />
          </label>
          <label className="text-sm font-semibold text-[var(--text-muted)]">Tags (comma-separated)
            <input className="field mt-2" value={tagsText} onChange={(event) => setTagsText(event.target.value)} placeholder="morning, fitness" />
          </label>
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-[var(--text-muted)]">Scheduled weekdays (none selected means every day)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {weekdays.map((day, index) => (
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-strong)]" key={`scheduled-${day}`}>
                <input type="checkbox" checked={form.scheduledWeekdays?.includes(index) ?? false} onChange={() => toggleDay('scheduledWeekdays', index)} />
                {day}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-[var(--text-muted)]">Weekly rest days</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {weekdays.map((day, index) => (
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-strong)]" key={`rest-${day}`}>
                <input type="checkbox" checked={form.restWeekdays?.includes(index) ?? false} onChange={() => toggleDay('restWeekdays', index)} />
                {day}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="mt-4 block text-sm font-semibold text-[var(--text-muted)]">Notes
          <textarea className="field mt-2 min-h-20" value={form.description ?? ''} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </label>
        <fieldset className="mt-4 rounded-xl border border-[var(--border)] p-3">
          <legend className="px-1 text-sm font-semibold text-[var(--text-muted)]">Pause periods</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-[var(--text-muted)]">Pause from
              <input className="field mt-1" type="date" value={pauseStartDate} onChange={(event) => setPauseStartDate(event.target.value)} />
            </label>
            <label className="text-xs text-[var(--text-muted)]">Resume after (optional)
              <input className="field mt-1" type="date" min={pauseStartDate || undefined} value={pauseEndDate} onChange={(event) => setPauseEndDate(event.target.value)} disabled={!pauseStartDate} />
            </label>
          </div>
          {(form.pausedPeriods ?? []).length ? <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">{form.pausedPeriods?.map((period, index) => <li key={`${period.startDate}-${index}`}>Paused {period.startDate} through {period.endDate ?? 'until resumed'}<button className="ml-2 text-rose-400" type="button" onClick={() => setForm({ ...form, pausedPeriods: form.pausedPeriods?.filter((_, itemIndex) => itemIndex !== index) })}>Remove</button></li>)}</ul> : <p className="mt-2 text-xs text-[var(--text-muted)]">Paused dates are excluded from goals and streak gaps.</p>}
        </fieldset>
        <label className="mt-4 flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <input type="checkbox" checked={Boolean(form.restDays?.includes(todayKey))} onChange={(event) => {
            const today = todayKey
            const days = form.restDays ?? []
            setForm({ ...form, restDays: event.target.checked ? [...days, today] : days.filter((day) => day !== today) })
          }} />
          Take today as an additional rest day
        </label>

        <div className="mt-7 flex justify-end gap-3">
          <button className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--text-muted)]" type="button" onClick={onClose}>Cancel</button>
          <button className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-slate-950" type="submit">{initial ? 'Save changes' : 'Create habit'}</button>
        </div>
      </form>
    </div>
  )
}

export function HabitManagement({ month }: { month: Date }) {
  const { data, addHabit, updateHabit, deleteHabit, undoLastChange, toggleHabitArchive, reorderHabits, setHabitProtection } = useAppData()
  const { showToast } = useToast()
  const [filter, setFilter] = useState<'all' | 'active' | 'archived'>('active')
  const [groupFilter, setGroupFilter] = useState('All')
  const [tagFilter, setTagFilter] = useState('All')
  const [today] = useState(() => new Date())
  const [protectionDate, setProtectionDate] = useState(() => dateKey(new Date()))
  const [editing, setEditing] = useState<Habit | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Habit | null>(null)
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [adding, setAdding] = useState(false)
  const [showRoutines, setShowRoutines] = useState(false)
  const [remindersReady, setRemindersReady] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted')
  useHabitReminders(data.habits, data.habitLogs, remindersReady)

  const groups = useMemo(() => [...new Set(data.habits.map((habit) => habit.group).filter((group): group is string => Boolean(group)))].sort(), [data.habits])
  const tags = useMemo(() => [...new Set(data.habits.flatMap((habit) => habit.tags ?? []))].sort(), [data.habits])
  const habits = useMemo(
    () => data.habits.filter((habit) => (filter === 'all' || (filter === 'active' ? habit.active : !habit.active))
      && (groupFilter === 'All' || habit.group === groupFilter)
      && (tagFilter === 'All' || habit.tags?.includes(tagFilter))).sort((a, b) => a.order - b.order),
    [data.habits, filter, groupFilter, tagFilter],
  )
  const progress = useMemo(
    () => new Map(calculateHabitAnalytics(data.habits, data.habitLogs, month).leaderboard.map((item) => [item.habit.id, item])),
    [data.habits, data.habitLogs, month],
  )
  const virtualRows = useVirtualRows(habits.length, 73)
  const visibleHabits = habits.slice(virtualRows.range.start, virtualRows.range.end)
  const selectedHabits = data.habits.filter((habit) => selectedIds.has(habit.id))
  const permissionAvailable = typeof Notification !== 'undefined'

  const enableReminders = async () => {
    if (!permissionAvailable) {
      showToast('Browser notifications are not supported here.', 'error')
      return
    }
    const permission = await Notification.requestPermission()
    setRemindersReady(permission === 'granted')
    showToast(permission === 'granted' ? 'Habit reminders enabled.' : 'Notification permission was not granted.', permission === 'granted' ? 'success' : 'info')
  }

  const undoAction = { label: 'Undo', onClick: () => { undoLastChange() } }
  const saveNew = (values: HabitFormValues) => { addHabit(values); setAdding(false); showToast('Habit created.', 'success', undoAction) }
  const saveEdit = (values: HabitFormValues) => { if (editing) updateHabit(editing.id, values); setEditing(null); showToast('Habit updated.', 'success', undoAction) }
  const confirmDelete = () => { if (pendingDelete) deleteHabit(pendingDelete.id); setPendingDelete(null); showToast('Habit deleted.', 'info', undoAction) }
  const archiveSelected = () => {
    const active = selectedHabits.filter((habit) => habit.active)
    active.forEach((habit) => toggleHabitArchive(habit.id))
    setSelectedIds(new Set())
    if (active.length) showToast(`${active.length} selected habits archived.`, 'info', undoAction)
  }
  const restoreSelected = () => {
    const archived = selectedHabits.filter((habit) => !habit.active)
    archived.forEach((habit) => toggleHabitArchive(habit.id))
    setSelectedIds(new Set())
    if (archived.length) showToast(`${archived.length} selected habits restored.`, 'info', undoAction)
  }
  const deleteSelected = () => {
    const count = selectedHabits.length
    selectedHabits.forEach((habit) => deleteHabit(habit.id))
    setSelectedIds(new Set())
    setPendingBulkDelete(false)
    showToast(`${count} selected habits deleted.`, 'info', undoAction)
  }
  const addRoutine = (routine: typeof routines[number]) => {
    routine.habits.forEach((habit) => addHabit({
      ...habit,
      color: '#56d9e8',
      description: '',
      startDate: dateKey(new Date()),
      group: routine.name,
      tags: ['routine'],
    }))
    setShowRoutines(false)
    showToast(`${routine.name} added.`, 'success', undoAction)
  }

  const toggleProtection = (habitId: string, kind: HabitProtection['kind']) => {
    const existing = data.habitProtections.find((item) => item.habitId === habitId && item.date === protectionDate)
    setHabitProtection(habitId, protectionDate, existing?.kind === kind ? null : kind)
    showToast(existing?.kind === kind ? 'Streak protection removed.' : `${kind === 'freeze' ? 'Freeze' : 'Grace'} day applied.`, 'info')
  }

  return (
    <section className="mt-6 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--panel)] shadow-[var(--shadow)]">
      <div className="flex flex-col gap-4 border-b border-[var(--border)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent)]">Habit library</p>
          <h2 className="mt-1 text-xl font-semibold text-[var(--text-strong)]">Manage your habits</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="box-button" type="button" onClick={enableReminders}><Bell size={15} /> Enable reminders</button>
          <button className="box-button" type="button" onClick={() => setShowRoutines((value) => !value)}><Plus size={15} /> Quick-start routine</button>
          <button className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-slate-950" type="button" onClick={() => setAdding(true)}><Plus size={17} /> Add habit</button>
        </div>
      </div>

      {showRoutines ? (
        <div className="grid gap-3 border-b border-[var(--border)] p-5 sm:grid-cols-3">
          {routines.map((routine) => (
            <article className="rounded-xl border border-[var(--border)] bg-[var(--panel-soft)] p-4" key={routine.name}>
              <h3 className="font-semibold text-[var(--text-strong)]">{routine.name}</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{routine.habits.map((habit) => habit.name).join(' · ')}</p>
              <button className="btn-primary mt-3" type="button" onClick={() => addRoutine(routine)}>Add routine</button>
            </article>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-5 pt-4">
        {(['active', 'all', 'archived'] as const).map((option) => (
          <button className={`border-b-2 px-3 pb-3 text-xs font-bold capitalize ${filter === option ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--text-muted)]'}`} key={option} type="button" onClick={() => { setFilter(option); setSelectedIds(new Set()) }}>{option}</button>
        ))}
        <label className="pb-3 text-xs text-[var(--text-muted)]">Group
          <select className="field ml-2 !inline-block !w-auto !py-1" value={groupFilter} onChange={(event) => { setGroupFilter(event.target.value); setSelectedIds(new Set()) }} aria-label="Filter habits by group">
            <option>All</option>{groups.map((group) => <option key={group}>{group}</option>)}
          </select>
        </label>
        <label className="pb-3 text-xs text-[var(--text-muted)]">Tag
          <select className="field ml-2 !inline-block !w-auto !py-1" value={tagFilter} onChange={(event) => { setTagFilter(event.target.value); setSelectedIds(new Set()) }} aria-label="Filter habits by tag">
            <option>All</option>{tags.map((tag) => <option key={tag}>{tag}</option>)}
          </select>
        </label>
        <label className="ml-auto pb-3 text-xs text-[var(--text-muted)]">Protect date
          <input className="field ml-2 !inline-block !w-auto !py-1" type="date" value={protectionDate} onChange={(event) => setProtectionDate(event.target.value)} aria-label="Streak protection date" />
        </label>
      </div>

      {selectedIds.size > 0 ? <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-5 py-3">
        <span className="mr-auto text-xs font-semibold text-[var(--text-muted)]">{selectedIds.size} selected</span>
        <button className="box-button" type="button" disabled={!selectedHabits.some((habit) => habit.active)} onClick={archiveSelected}>Archive active</button>
        <button className="box-button" type="button" disabled={!selectedHabits.some((habit) => !habit.active)} onClick={restoreSelected}>Restore archived</button>
        <button className="box-button text-rose-400" type="button" onClick={() => setPendingBulkDelete(true)}>Delete selected</button>
        <button className="box-button" type="button" onClick={() => setSelectedIds(new Set())}>Clear</button>
      </div> : null}

      <div ref={virtualRows.setViewportRef} onScroll={virtualRows.onScroll} className="max-h-[520px] overflow-auto">
        <table className="w-full min-w-[1120px] text-left">
          <thead className="sticky top-0 z-10 bg-[var(--panel-soft)] text-[10px] uppercase tracking-[0.15em] text-[var(--text-faint)]">
            <tr><th className="px-4 py-3"><input type="checkbox" checked={habits.length > 0 && habits.every((habit) => selectedIds.has(habit.id))} onChange={(event) => { const checked = event.target.checked; setSelectedIds((current) => { const next = new Set(current); habits.forEach((habit) => checked ? next.add(habit.id) : next.delete(habit.id)); return next }) }} aria-label="Select all filtered habits" /></th><th className="px-6 py-3">Habit</th><th className="px-4 py-3">Target</th><th className="px-4 py-3">Completed</th><th className="px-4 py-3">Remaining</th><th className="px-4 py-3">Progress</th><th className="px-4 py-3">Streak safety</th><th className="px-6 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {virtualRows.topSpacerHeight > 0 ? <tr aria-hidden="true"><td colSpan={8} style={{ height: virtualRows.topSpacerHeight, padding: 0 }} /></tr> : null}
            {visibleHabits.map((habit, visibleIndex) => {
              const index = virtualRows.range.start + visibleIndex
              const item = progress.get(habit.id)
              const completed = item?.completed ?? 0
              const percentage = item?.percentage ?? 0
              const protection = data.habitProtections.find((entry) => entry.habitId === habit.id && entry.date === protectionDate)
              return (
                <tr className="border-t border-[var(--border)]" key={habit.id}>
                  <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.has(habit.id)} onChange={(event) => { const checked = event.target.checked; setSelectedIds((current) => { const next = new Set(current); if (checked) next.add(habit.id); else next.delete(habit.id); return next }) }} aria-label={`Select ${habit.name}`} /></td>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <span className="text-lg" aria-hidden="true">{habit.icon}</span>
                      <div><p className="text-sm font-semibold text-[var(--text-strong)]">{habit.name}</p><p className="text-xs text-[var(--text-muted)]">{isHabitPausedOnDate(habit, today) ? 'Paused' : habit.group || (habit.active ? 'Active' : 'Archived')}{habit.tags?.length ? ` · ${habit.tags.join(', ')}` : ''}</p></div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{habit.cadenceTarget && habit.cadencePeriodDays ? `${habit.cadenceTarget}/${habit.cadencePeriodDays} days` : habit.weeklyTarget ? `${habit.weeklyTarget}/week` : `${habit.monthlyTarget}/month`}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-[var(--text-strong)]">{completed}</td>
                  <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{item?.remaining ?? 0}</td>
                  <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-20 rounded-full bg-[var(--track)]"><div className="h-full rounded-full" style={{ width: `${percentage}%`, backgroundColor: habit.color }} /></div><span className="text-xs font-bold text-[var(--text-muted)]">{percentage}%</span></div></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button className={`icon-button ${protection?.kind === 'freeze' ? 'text-blue-400' : ''}`} type="button" onClick={() => toggleProtection(habit.id, 'freeze')} aria-label={`${protection?.kind === 'freeze' ? 'Remove' : 'Apply'} streak freeze for ${habit.name}`} title="Streak freeze"><Shield size={15} /></button>
                      <button className={`icon-button ${protection?.kind === 'grace' ? 'text-emerald-400' : ''}`} type="button" onClick={() => toggleProtection(habit.id, 'grace')} aria-label={`${protection?.kind === 'grace' ? 'Remove' : 'Apply'} grace day for ${habit.name}`} title="Grace day"><ShieldCheck size={15} /></button>
                      <span className="sr-only">{protection ? `${protection.kind} day applied` : 'No protection applied'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex justify-end gap-1">
                      <button className="icon-button" type="button" onClick={() => setEditing(habit)} aria-label={`Edit ${habit.name}`}><Edit3 size={16} /></button>
                      <button className="icon-button" type="button" onClick={() => { toggleHabitArchive(habit.id); showToast(habit.active ? 'Habit archived.' : 'Habit restored.', 'info', undoAction) }} aria-label={`${habit.active ? 'Archive' : 'Restore'} ${habit.name}`}>{habit.active ? <Archive size={16} /> : <RotateCcw size={16} />}</button>
                      <button className="icon-button" type="button" onClick={() => reorderHabits(index, Math.max(0, index - 1))} disabled={index === 0} aria-label={`Move ${habit.name} up`}><ArrowUp size={16} /></button>
                      <button className="icon-button" type="button" onClick={() => reorderHabits(index, Math.min(habits.length - 1, index + 1))} disabled={index === habits.length - 1} aria-label={`Move ${habit.name} down`}><ArrowDown size={16} /></button>
                      <button className="icon-button text-rose-400" type="button" onClick={() => setPendingDelete(habit)} aria-label={`Delete ${habit.name}`}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {virtualRows.bottomSpacerHeight > 0 ? <tr aria-hidden="true"><td colSpan={8} style={{ height: virtualRows.bottomSpacerHeight, padding: 0 }} /></tr> : null}
          </tbody>
        </table>
        {habits.length === 0 ? <div className="p-10 text-center text-sm text-[var(--text-muted)]">No habits match these filters.</div> : null}
      </div>

      {adding ? <HabitForm onClose={() => setAdding(false)} onSave={saveNew} /> : null}
      {editing ? <HabitForm initial={editing} onClose={() => setEditing(null)} onSave={saveEdit} /> : null}
      {pendingDelete ? <ConfirmDialog title="Delete habit?" message={`Delete ${pendingDelete.name} and its completion history? You can undo this briefly after deleting.`} confirmLabel="Delete habit" onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} /> : null}
      {pendingBulkDelete ? <ConfirmDialog title="Delete selected habits?" message={`Delete ${selectedHabits.length} selected habits and their completion history? You can undo this briefly after deleting.`} confirmLabel="Delete habits" onCancel={() => setPendingBulkDelete(false)} onConfirm={deleteSelected} /> : null}
    </section>
  )
}
