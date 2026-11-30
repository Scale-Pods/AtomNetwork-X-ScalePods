import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowUpRight, CalendarClock, CircleCheck, Clock3, Sparkles, TriangleAlert, Users } from 'lucide-react'
import { freestMember, teamLoad, type MemberLoad } from '../domain/query'
import { useStore } from '../state/store'
import { useAssistant } from '../components/ai/Assistant'
import { cx } from '../lib/format'
import { Avatar, Button, PageHeader, SectionTitle, Stat } from '../components/ui/kit'

const PERIODS = [
  { days: 15, label: 'Last 15 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last quarter' },
  { days: 182, label: 'Last 6 months' },
]

type SortKey = 'name' | 'open' | 'overdue' | 'hoursPlanned' | 'onTimeRate'

const CAPACITY = 40 // planned hours a person can take on per week

export function Workload() {
  return useStore().role === 'atom' ? <WorkloadPage /> : <Navigate to="/" replace />
}

function WorkloadPage() {
  const { state, tasks, user } = useStore()
  const navigate = useNavigate()
  const ai = useAssistant()
  const [period, setPeriod] = useState(15)
  const [members, setMembers] = useState<string[]>([])
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'open', dir: -1 })
  const loads = useMemo(() => teamLoad(state, tasks, period), [state, tasks, period])
  const shown = loads
    .filter((l) => !members.length || members.includes(l.userId))
    .sort((a, b) => {
      const v = (l: MemberLoad) => (sort.key === 'name' ? user(l.userId)?.name ?? '' : l[sort.key])
      const x = v(a)
      const y = v(b)
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir
    })
  const sum = (k: keyof MemberLoad) => shown.reduce((n, l) => n + (l[k] as number), 0)
  const done = sum('completedInPeriod')
  const onTime = sum('onTimeInPeriod')
  const free = freestMember(loads.filter((l) => !['u_ishita', 'u_priya'].includes(l.userId)))
  const busiest = [...loads].sort((a, b) => b.hoursPlanned - a.hoursPlanned)[0]
  const th = (key: SortKey, label: string, cls = '') => (
    <th className={cx('px-3 py-2.5', cls)}>
      <button onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'name' ? 1 : -1 }))} className={cx('font-semibold hover:text-ink', sort.key === key && 'text-brand-700')}>
        {label}
        {sort.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  )

  return (
    <>
      <PageHeader
        title="Team"
        accent="Workload"
        subtitle="Who is carrying what: open work, deadlines and hours left per person, plus delivery performance over the period you pick. Use it to balance assignments and for review cycles."
        actions={
          <Button variant="secondary" icon={Sparkles} onClick={() => ai.open('Who has the most overdue tasks in the past 15 days?')}>
            Ask AI about the team
          </Button>
        }
      />

      <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
        <span className="px-1 text-xs font-semibold text-muted">Performance period</span>
        <div className="flex rounded-lg border border-line bg-soft p-0.5">
          {PERIODS.map((p) => (
            <button key={p.days} onClick={() => setPeriod(p.days)} className={cx('rounded-md px-2.5 py-1.5 text-xs font-semibold', period === p.days ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink')}>
              {p.label}
            </button>
          ))}
        </div>
        <span className="ml-2 px-1 text-xs font-semibold text-muted">Team members</span>
        <div className="flex flex-wrap gap-1">
          {loads.map((l) => {
            const on = members.includes(l.userId)
            return (
              <button
                key={l.userId}
                onClick={() => setMembers((m) => (on ? m.filter((x) => x !== l.userId) : [...m, l.userId]))}
                className={cx('flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs font-medium', on ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line text-body hover:border-line-strong')}
              >
                <Avatar user={user(l.userId)} size="xs" /> {user(l.userId)?.name.split(' ')[0]}
              </button>
            )
          })}
          {members.length > 0 && (
            <button onClick={() => setMembers([])} className="px-2 text-xs font-semibold text-muted hover:text-ink">
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open creatives" value={sum('open')} icon={Users} tone="slate" hint={`${sum('openSubtasks')} open subtasks`} onClick={() => navigate('/pipeline?quick=incomplete&groupBy=assignee')} />
        <Stat label="Overdue" value={sum('overdue')} icon={TriangleAlert} tone="rose" hint="Past their due date" onClick={() => navigate('/pipeline?due=overdue&groupBy=assignee')} />
        <Stat label="Due in the next 15 days" value={sum('due15')} icon={CalendarClock} tone="violet" hint={`${sum('dueWeek')} of them this week`} onClick={() => navigate('/pipeline?view=timeline&quick=incomplete&groupBy=assignee')} />
        <Stat label={`Delivered on time · ${PERIODS.find((p) => p.days === period)?.label.toLowerCase()}`} value={done ? `${Math.round((onTime / done) * 100)}%` : '—'} icon={CircleCheck} tone="emerald" hint={`${onTime} of ${done} approved by their due date`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card scroll-thin overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs whitespace-nowrap text-muted">
                {th('name', 'Team member', 'pl-5')}
                {th('open', 'Open')}
                {th('overdue', 'Overdue')}
                <th className="px-3 py-2.5 font-semibold">Today</th>
                <th className="px-3 py-2.5 font-semibold">Next 7 d</th>
                <th className="px-3 py-2.5 font-semibold">Next 15 d</th>
                <th className="px-3 py-2.5 font-semibold">Open subtasks</th>
                {th('hoursPlanned', 'Hours left')}
                <th className="px-3 py-2.5 font-semibold">Done in period</th>
                {th('onTimeRate', 'On time', 'pr-5')}
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => {
                const u = user(l.userId)!
                const cap = Math.min(100, (l.hoursPlanned / CAPACITY) * 100)
                return (
                  <tr key={l.userId} className="border-b border-line last:border-0 hover:bg-soft/50">
                    <td className="py-3 pr-3 pl-5">
                      <Link to={`/pipeline?assignee=${u.id}&quick=incomplete`} className="flex items-center gap-2.5">
                        <Avatar user={u} />
                        <span>
                          <span className="block font-semibold text-ink hover:text-brand-700">{u.name}</span>
                          <span className="block text-xs text-muted">{u.title}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 font-semibold text-ink tabular-nums">{l.open}</td>
                    <td className="px-3 py-3 tabular-nums">{l.overdue ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200">{l.overdue}</span> : <span className="text-muted">0</span>}</td>
                    <td className="px-3 py-3 text-body tabular-nums">{l.dueToday}</td>
                    <td className="px-3 py-3 text-body tabular-nums">{l.dueWeek}</td>
                    <td className="px-3 py-3 text-body tabular-nums">{l.due15}</td>
                    <td className="px-3 py-3 text-body tabular-nums">{l.openSubtasks}</td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-2" title={`${l.hoursPlanned} h of planned work left · weekly capacity ${CAPACITY} h`}>
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-soft ring-1 ring-line">
                          <span className={cx('block h-full rounded-full', cap > 85 ? 'bg-rose-500' : cap > 60 ? 'bg-amber-500' : 'bg-brand-500')} style={{ width: `${cap}%` }} />
                        </span>
                        <span className="text-xs text-body tabular-nums">{l.hoursPlanned} h</span>
                      </span>
                    </td>
                    <td className="px-3 py-3 text-body tabular-nums">{l.completedInPeriod}</td>
                    <td className="py-3 pr-5 pl-3 tabular-nums">
                      {l.completedInPeriod ? <span className={cx('font-semibold', l.onTimeRate >= 80 ? 'text-emerald-700' : 'text-amber-700')}>{l.onTimeRate}%</span> : <span className="text-muted">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>

        <aside className="space-y-4">
          {free && (
            <section className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-brand-700">
                <Sparkles className="size-4" /> Next brief suggestion
              </p>
              <div className="mt-3 flex items-center gap-3">
                <Avatar user={user(free.userId)} size="lg" />
                <div>
                  <p className="font-semibold text-ink">{user(free.userId)?.name}</p>
                  <p className="text-xs text-muted">
                    {free.hoursPlanned} h planned · {free.open} open · {free.overdue} overdue
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm text-body">
                Has the most room this week. {busiest && busiest.userId !== free.userId && <>{user(busiest.userId)?.name.split(' ')[0]} is the busiest at {busiest.hoursPlanned} h.</>}
              </p>
              <Button size="sm" variant="primary" className="mt-3" iconRight={ArrowUpRight} onClick={() => navigate('/pipeline?status=brief_received')}>
                Assign unassigned briefs
              </Button>
            </section>
          )}
          <section className="card p-5">
            <SectionTitle>Ask about the team</SectionTitle>
            <div className="space-y-1.5">
              {['What was due yesterday?', 'Who had the most overdue tasks in the past 15 days?', 'How many tasks are pending next week per person?', 'Who is free to take a new brief?'].map((q) => (
                <button key={q} onClick={() => ai.open(q)} className="flex w-full items-center gap-2 rounded-lg border border-line px-3 py-2 text-left text-sm text-body hover:border-brand-300 hover:text-ink">
                  <Sparkles className="size-3.5 shrink-0 text-brand-600" /> {q}
                </button>
              ))}
            </div>
          </section>
          <section className="card p-5 text-xs leading-relaxed text-muted">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
              <Clock3 className="size-3.5" /> How these numbers work
            </p>
            Open counts exclude creatives on hold. Hours left = planned estimate minus time logged. “On time” = approved by the client on or before the due date. Production adds per-person capacity and leave.
          </section>
        </aside>
      </div>
    </>
  )
}
