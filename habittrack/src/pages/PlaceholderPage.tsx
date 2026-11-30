import { lazy, Suspense, useState, type ReactNode } from 'react'
import {
  BarChart3,
  CircleDollarSign,
  Eye,
  EyeOff,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  Target,
  TrendingUp,
} from 'lucide-react'
import { HabitAnalytics } from '../components/dashboard/HabitAnalytics'
import { HabitTracker } from '../components/dashboard/HabitTracker'
import { DashboardJournal } from '../components/dashboard/DashboardJournal'
import { FocusTimer } from '../components/dashboard/FocusTimer'
import { WeeklyReview } from '../components/dashboard/WeeklyReview'
import {
  ExpenseCharts,
  TodayExpenseCard,
  TodaySummaryCard,
  TotalExpensesCard,
} from '../components/expenses/ExpenseOverview'
import { ErrorBoundary } from '../components/common/ErrorBoundary'
import { useAppData } from '../hooks/useAppData'
const AnalyticsInsights = lazy(() => import('../components/analytics/AnalyticsInsights').then((module) => ({ default: module.AnalyticsInsights })))
const ExpenseManagement = lazy(() => import('../components/expenses/ExpenseManagement').then((module) => ({ default: module.ExpenseManagement })))
const FinancePlanning = lazy(() => import('../components/expenses/FinancePlanning').then((module) => ({ default: module.FinancePlanning })))
const HabitManagement = lazy(() => import('../components/habits/HabitManagement').then((module) => ({ default: module.HabitManagement })))
const YearlyOverview = lazy(() => import('../components/yearly/YearlyOverview').then((module) => ({ default: module.YearlyOverview })))
const SettingsPanel = lazy(() => import('../components/settings/SettingsPanel').then((module) => ({ default: module.SettingsPanel })))

type PlaceholderPageProps = {
  page: string
  monthLabel: string
  month: Date
  onSelectMonth?: (month: Date) => void
}

type DashboardSections = {
  kpis: boolean
  tracker: boolean
  charts: boolean
  side: boolean
  expenses: boolean
  journal: boolean
  weeklyReview: boolean
  focusTimer: boolean
}

const defaultDashboardSections: DashboardSections = { kpis: true, tracker: true, charts: true, side: true, expenses: true, journal: true, weeklyReview: true, focusTimer: true }
const dashboardPresets: Record<string, DashboardSections> = {
  Balanced: defaultDashboardSections,
  Focus: { ...defaultDashboardSections, side: false, expenses: false, weeklyReview: true, focusTimer: true },
  Finance: { ...defaultDashboardSections, tracker: false, charts: false, weeklyReview: false, focusTimer: false, expenses: true },
}

const pageCopy: Record<string, { description: string; icon: typeof LayoutDashboard; accent: string }> = {
  Dashboard: { description: 'Your daily progress, habit rhythm, and spending at a glance.', icon: LayoutDashboard, accent: 'cyan' },
  Habits: { description: 'Shape a repeatable routine with clear, achievable targets.', icon: Target, accent: 'violet' },
  Expenses: { description: 'Keep your spending visible and make room for what matters.', icon: CircleDollarSign, accent: 'emerald' },
  Analytics: { description: 'Find the patterns behind your best and hardest days.', icon: BarChart3, accent: 'amber' },
  'Yearly Overview': { description: 'See the year as a story of small decisions adding up.', icon: TrendingUp, accent: 'rose' },
  Settings: { description: 'Make HabitTrack fit the way you work.', icon: Settings, accent: 'slate' },
}

function DashboardView({ month }: { month: Date }) {
  const { data } = useAppData()
  const activeView = data.savedAnalyticsViews.find((view) => view.id === localStorage.getItem('habittrack-active-dashboard-view'))
  const [isDashboardHidden, setIsDashboardHidden] = useState<boolean>(() => {
    return localStorage.getItem('habittrack-dashboard-hidden') === 'true'
  })
  const [sections, setSections] = useState<DashboardSections>(() => {
    if (activeView?.dashboardSections) return { ...defaultDashboardSections, ...activeView.dashboardSections }
    const saved = localStorage.getItem('habittrack-dashboard-sections')
    if (saved) {
      try {
        return { ...defaultDashboardSections, ...JSON.parse(saved) }
      } catch {
        // default
      }
    }
    return defaultDashboardSections
  })
  const [dashboardPreset, setDashboardPreset] = useState('Custom')
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false)
  const [groupFilter, setGroupFilter] = useState(activeView?.groupFilter ?? 'All')
  const [tagFilter, setTagFilter] = useState(activeView?.tagFilter ?? 'All')
  const groups = [...new Set(data.habits.map((habit) => habit.group).filter((group): group is string => Boolean(group)))].sort()
  const tags = [...new Set(data.habits.flatMap((habit) => habit.tags ?? []))].sort()

  const toggleSection = (key: keyof DashboardSections) => {
    setSections((prev) => {
      const updated = { ...prev, [key]: !prev[key] }
      localStorage.setItem('habittrack-dashboard-sections', JSON.stringify(updated))
      localStorage.removeItem('habittrack-active-dashboard-view')
      setDashboardPreset('Custom')
      return updated
    })
  }

  const applyPreset = (name: string) => {
    setDashboardPreset(name)
    if (name === 'Custom') return
    const updated = dashboardPresets[name]
    if (!updated) return
    setSections(updated)
    localStorage.setItem('habittrack-dashboard-sections', JSON.stringify(updated))
    localStorage.removeItem('habittrack-active-dashboard-view')
  }

  const toggleDashboardHide = () => {
    setIsDashboardHidden((prev) => {
      const next = !prev
      localStorage.setItem('habittrack-dashboard-hidden', String(next))
      return next
    })
  }

  return (
    <div className="space-y-3">
      {/* Control bar: Hide/Show Dashboard & Customize view options */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label className="text-xs text-[var(--text-muted)]">Group
            <select className="field ml-1 !inline-block !w-auto !py-1" value={groupFilter} onChange={(event) => { setGroupFilter(event.target.value); localStorage.removeItem('habittrack-active-dashboard-view') }} aria-label="Filter dashboard habits by group">
              <option>All</option>{groups.map((group) => <option key={group}>{group}</option>)}
            </select>
          </label>
          <label className="text-xs text-[var(--text-muted)]">Tag
            <select className="field ml-1 !inline-block !w-auto !py-1" value={tagFilter} onChange={(event) => { setTagFilter(event.target.value); localStorage.removeItem('habittrack-active-dashboard-view') }} aria-label="Filter dashboard habits by tag">
              <option>All</option>{tags.map((tag) => <option key={tag}>{tag}</option>)}
            </select>
          </label>
          <label className="text-xs text-[var(--text-muted)]">Preset
            <select className="field ml-1 !inline-block !w-auto !py-1" value={dashboardPreset} onChange={(event) => applyPreset(event.target.value)} aria-label="Dashboard preset">
              <option>Custom</option>{Object.keys(dashboardPresets).map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={toggleDashboardHide}
            className="box-button !h-8 !px-2.5 text-xs font-medium"
            title={isDashboardHidden ? 'Show Dashboard' : 'Hide Dashboard'}
          >
            {isDashboardHidden ? <Eye size={14} className="text-[var(--accent)]" /> : <EyeOff size={14} />}
            <span>{isDashboardHidden ? 'Show Dashboard' : 'Hide Dashboard'}</span>
          </button>

          {!isDashboardHidden ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsCustomizeOpen((prev) => !prev)}
                className="box-button !h-8 !px-2.5 text-xs font-medium"
                title="Include/exclude sections in dashboard"
                aria-expanded={isCustomizeOpen}
              >
                <SlidersHorizontal size={14} />
                <span>Customize View</span>
              </button>
              {isCustomizeOpen ? (
                <div className="card absolute left-0 mt-2 w-60 p-2.5 z-40 shadow-xl space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
                    Include in Dashboard
                  </p>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input
                      type="checkbox"
                      checked={sections.kpis}
                      onChange={() => toggleSection('kpis')}
                      className="accent-[var(--accent)] rounded"
                    />
                    <span>KPI Summary Cards</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input
                      type="checkbox"
                      checked={sections.tracker}
                      onChange={() => toggleSection('tracker')}
                      className="accent-[var(--accent)] rounded"
                    />
                    <span>Habit Tracker Matrix</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input
                      type="checkbox"
                      checked={sections.charts}
                      onChange={() => toggleSection('charts')}
                      className="accent-[var(--accent)] rounded"
                    />
                    <span>Momentum & Weekly Charts</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input
                      type="checkbox"
                      checked={sections.side}
                      onChange={() => toggleSection('side')}
                      className="accent-[var(--accent)] rounded"
                    />
                    <span>Top Habits & Overall Goal</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input
                      type="checkbox"
                      checked={sections.expenses}
                      onChange={() => toggleSection('expenses')}
                      className="accent-[var(--accent)] rounded"
                    />
                    <span>Monthly Expense Overview</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input type="checkbox" checked={sections.journal} onChange={() => toggleSection('journal')} className="accent-[var(--accent)] rounded" />
                    <span>Daily Journal</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input type="checkbox" checked={sections.weeklyReview} onChange={() => toggleSection('weeklyReview')} className="accent-[var(--accent)] rounded" />
                    <span>Weekly Review</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-strong)] cursor-pointer hover:bg-[var(--panel-soft)] p-1.5 rounded">
                    <input type="checkbox" checked={sections.focusTimer} onChange={() => toggleSection('focusTimer')} className="accent-[var(--accent)] rounded" />
                    <span>Focus Timer</span>
                  </label>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Hidden state banner */}
      {isDashboardHidden ? (
        <div className="card p-12 text-center flex flex-col items-center justify-center animate-fade-in">
          <div className="size-14 rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center mb-4">
            <EyeOff size={28} />
          </div>
          <h2 className="text-xl font-bold text-[var(--text-strong)]">Dashboard is hidden</h2>
          <p className="text-sm text-[var(--text-muted)] mt-1.5 max-w-sm">
            You've chosen to hide the dashboard view. Click below whenever you want to bring it back.
          </p>
          <button className="btn-primary mt-6 !px-5 !py-2.5" onClick={toggleDashboardHide}>
            <Eye size={16} /> Show Dashboard
          </button>
        </div>
      ) : (
        <>
          {sections.kpis ? <HabitAnalytics month={month} section="kpis" groupFilter={groupFilter} tagFilter={tagFilter} /> : null}

          {sections.tracker || sections.charts || sections.side || sections.expenses || sections.weeklyReview || sections.focusTimer ? (
            <div
              className={`mt-4 grid gap-4 ${
                sections.side
                  ? 'xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]'
                  : 'grid-cols-1'
              }`}
            >
              {/* Left Column: Habit Tracker, Habit Progress, Expense Progress */}
              <div className="min-w-0 space-y-4">
                {sections.tracker ? <HabitTracker month={month} groupFilter={groupFilter} tagFilter={tagFilter} /> : null}
                {sections.weeklyReview ? <WeeklyReview /> : null}
                {sections.focusTimer ? <FocusTimer /> : null}
                {sections.charts ? <HabitAnalytics month={month} section="charts" groupFilter={groupFilter} tagFilter={tagFilter} /> : null}
                {sections.expenses ? <ExpenseCharts month={month} /> : null}
              </div>

              {/* Right Column: Top 10, Overall Progress, Today's Expense, Today's Summary, Total Expenses */}
              {sections.side ? (
                <div className="space-y-4">
                  <HabitAnalytics month={month} section="side" groupFilter={groupFilter} tagFilter={tagFilter} />
                  {sections.expenses ? (
                    <>
                      <TodayExpenseCard />
                      <TodaySummaryCard />
                      <TotalExpensesCard month={month} />
                    </>
                  ) : null}
                  {sections.journal ? <div className="mt-4"><DashboardJournal /></div> : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

export function PlaceholderPage({ page, monthLabel, month, onSelectMonth }: PlaceholderPageProps) {
  const content = pageCopy[page]
  const Icon = content.icon
  const phaseContent: ReactNode =
    page === 'Dashboard' ? (
      <DashboardView month={month} />
    ) : page === 'Habits' ? (
      <Suspense fallback={<div className="card p-8 text-sm text-[var(--text-muted)]">Loading habits...</div>}><HabitManagement month={month} /></Suspense>
    ) : page === 'Expenses' ? (
      <Suspense fallback={<div className="card p-8 text-sm text-[var(--text-muted)]">Loading expenses...</div>}><><ExpenseManagement month={month} /><FinancePlanning month={month} /></></Suspense>
    ) : page === 'Analytics' ? (
      <>
        <HabitAnalytics month={month} />
        <Suspense fallback={<div className="card p-8 text-sm text-[var(--text-muted)]">Loading analytics...</div>}><AnalyticsInsights month={month} onSelectMonth={onSelectMonth} /></Suspense>
      </>
    ) : page === 'Yearly Overview' && onSelectMonth ? (
      <Suspense fallback={<div className="card p-8 text-sm text-[var(--text-muted)]">Loading yearly overview...</div>}><YearlyOverview month={month} onSelectMonth={onSelectMonth} /></Suspense>
    ) : page === 'Settings' ? (
      <Suspense fallback={<div className="card p-8 text-sm text-[var(--text-muted)]">Loading settings...</div>}><SettingsPanel /></Suspense>
    ) : null

  return (
    <div className="animate-fade-in w-full">
      {page !== 'Dashboard' ? (
        <section className="relative mb-6 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--panel)] p-7 shadow-[var(--shadow)] sm:p-10">
          <div className={`mb-6 flex size-12 items-center justify-center rounded-2xl bg-${content.accent}-400/10 text-${content.accent}-400`}>
            <Icon size={23} />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--accent)]">{monthLabel}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text-strong)] sm:text-4xl">{content.description}</h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-[var(--text-muted)]">Everything here is connected to your locally persisted workspace.</p>
        </section>
      ) : null}
      <ErrorBoundary key={`${page}-${monthLabel}`} resetKey={`${page}-${monthLabel}`}>{phaseContent}</ErrorBoundary>
    </div>
  )
}
