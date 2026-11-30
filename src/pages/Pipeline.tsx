import { useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Plus, Search, SearchX, X } from 'lucide-react'
import type { Status, Task } from '../domain/types'
import {
  CLIENT_STAGE_META,
  CLIENT_STAGE_ORDER,
  STATUS_META,
  STATUS_ORDER,
  canMoveTo,
  clientStage,
  court,
  isOverdue,
  visibleProjects,
  type ClientStage,
} from '../domain/workflow'
import { moveTask } from '../domain/actions'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'
import { Button, DOT, EmptyState, PageHeader } from '../components/ui/kit'
import { TaskCard, TaskTable } from '../components/task/bits'
import { cx } from '../lib/format'

const DEV: Status[] = ['brief_received', 'assigned', 'in_progress', 'internal_review']

export function Pipeline() {
  const { tasks, state, role, clientId, run, actor } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<'board' | 'list'>('board')
  const dragRef = useRef<string | null>(null)
  const [over, setOver] = useState<string | null>(null)

  const q = params.get('q') ?? ''
  const project = params.get('project') ?? 'all'
  const status = params.get('status') ?? 'all'
  const assignee = params.get('assignee') ?? 'all'
  const due = params.get('due') ?? 'all'
  const waiting = params.get('waiting') ?? 'all'
  const group = params.get('group')

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (!v || v === 'all') next.delete(k)
    else next.set(k, v)
    next.delete('group')
    setParams(next, { replace: true })
  }

  const projects = visibleProjects(state, role, clientId)
  const designers = state.users.filter((u) => u.org === 'atom')

  const filtered = useMemo(() => {
    const now = Date.now()
    return tasks.filter((t) => {
      if (q && !t.title.toLowerCase().includes(q.toLowerCase()) && !t.code.toLowerCase().includes(q.toLowerCase())) return false
      if (project !== 'all' && t.projectId !== project) return false
      if (status !== 'all' && (role === 'client' ? clientStage(t.status) !== status : t.status !== status)) return false
      if (group === 'development' && !DEV.includes(t.status)) return false
      if (assignee !== 'all' && t.assigneeId !== assignee) return false
      if (waiting !== 'all' && court(t) !== waiting) return false
      if (due !== 'all') {
        const d = new Date(t.dueAt).getTime()
        if (due === 'overdue' && !isOverdue(t)) return false
        if (due === 'week' && (d > now + 7 * 86400000 || isOverdue(t))) return false
        if (due === '14' && (d > now + 14 * 86400000 || isOverdue(t))) return false
      }
      return true
    })
  }, [tasks, q, project, status, assignee, due, waiting, group, role])

  const activeFilters = [q, project, status, assignee, due, waiting].filter((v) => v && v !== 'all').length + (group ? 1 : 0)

  const onDrop = (to: Status, e: React.DragEvent) => {
    setOver(null)
    const id = dragRef.current ?? e.dataTransfer.getData('text/plain')
    dragRef.current = null
    if (!id) return
    const t = state.tasks.find((x) => x.id === id)
    if (!t || t.status === to) return
    const check = canMoveTo(t, to, role)
    if (!check.ok) {
      toast('error', `Can’t move to ${STATUS_META[to].label}`, check.reason)
      return
    }
    run((s) => moveTask(s, t.id, to, actor), `${t.title} → ${STATUS_META[to].label}`)
  }

  const columns: { id: string; label: string; tone: keyof typeof DOT; items: Task[]; hint?: string }[] =
    role === 'client'
      ? [...CLIENT_STAGE_ORDER, ...(filtered.some((t) => t.status === 'on_hold') ? (['on_hold'] as ClientStage[]) : [])].map((cs) => ({
          id: cs,
          label: CLIENT_STAGE_META[cs].label,
          tone: CLIENT_STAGE_META[cs].tone,
          hint: CLIENT_STAGE_META[cs].hint,
          items: filtered.filter((t) => clientStage(t.status) === cs),
        }))
      : STATUS_ORDER.map((s) => ({ id: s, label: STATUS_META[s].label, tone: STATUS_META[s].tone, items: filtered.filter((t) => t.status === s) }))

  const select = (k: string, value: string, label: string, options: [string, string][]) => (
    <select
      value={value}
      onChange={(e) => set(k, e.target.value)}
      aria-label={label}
      className={cx(
        'h-9 max-w-52 rounded-lg border px-2.5 text-sm text-ink outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100',
        value !== 'all' ? 'border-brand-200 bg-brand-50/60 font-medium' : 'border-line-strong bg-surface',
      )}
    >
      <option value="all">{label}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <PageHeader
        title="Creative Pipeline"
        subtitle={
          role === 'client'
            ? 'Every creative Atom is producing for you, from brief to final delivery.'
            : 'Every creative from brief to delivery. Drag cards between stages; gated steps such as approval and delivery are enforced.'
        }
        actions={
          <>
            <div className="flex rounded-lg border border-line bg-surface p-0.5">
              {(['board', 'list'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={cx('flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold', view === v ? 'bg-soft text-ink' : 'text-muted hover:text-ink')}
                >
                  {v === 'board' ? <LayoutGrid className="size-3.5" /> : <List className="size-3.5" />} {v === 'board' ? 'Board' : 'List'}
                </button>
              ))}
            </div>
            <Button variant="primary" icon={Plus} onClick={() => navigate('/briefs/new')}>
              {role === 'client' ? 'Submit a brief' : 'Add New Creative'}
            </Button>
          </>
        }
      />

      <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
        <label className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search by creative title or ID" className="field h-9 pl-9" aria-label="Search creatives" />
        </label>
        {select('project', project, 'All projects', projects.map((p) => [p.id, p.name]))}
        {role === 'client'
          ? select('status', status, 'All stages', CLIENT_STAGE_ORDER.map((s) => [s, CLIENT_STAGE_META[s].label]))
          : select('status', status, 'All statuses', STATUS_ORDER.map((s) => [s, STATUS_META[s].label]))}
        {select('assignee', assignee, 'All team members', designers.map((u) => [u.id, u.name]))}
        {select('due', due, 'Any delivery date', [
          ['overdue', 'Overdue'],
          ['week', 'Due in 7 days'],
          ['14', 'Due in 14 days'],
        ])}
        {role === 'atom' &&
          select('waiting', waiting, 'Waiting on anyone', [
            ['atom', 'Waiting on Atom'],
            ['client', 'Waiting on client'],
          ])}
        {activeFilters > 0 && (
          <Button variant="ghost" size="sm" icon={X} onClick={() => setParams({}, { replace: true })}>
            Clear ({activeFilters})
          </Button>
        )}
      </div>

      {role === 'atom' && view === 'board' && (
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-brand-500" /> Waiting on Atom
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-violet-500" /> Waiting on client
          </span>
          <span>
            Showing {filtered.length} of {tasks.length} creatives
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No creatives match these filters"
          body="Try clearing a filter or searching for a different title."
          action={
            <Button variant="secondary" onClick={() => setParams({}, { replace: true })}>
              Clear filters
            </Button>
          }
        />
      ) : view === 'list' ? (
        <div className="card overflow-hidden">
          <TaskTable tasks={[...filtered].sort((a, b) => a.dueAt.localeCompare(b.dueAt))} />
        </div>
      ) : (
        <div className="scroll-thin -mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
          <div className="flex gap-3" style={{ minWidth: role === 'client' ? undefined : `${columns.length * 272}px` }}>
            {columns.map((col) => (
              <section
                key={col.id}
                onDragOver={(e) => {
                  if (role !== 'atom') return
                  e.preventDefault()
                  setOver(col.id)
                }}
                onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
                onDrop={(e) => {
                  e.preventDefault()
                  if (role === 'atom') onDrop(col.id as Status, e)
                }}
                className={cx(
                  'flex w-64 shrink-0 flex-col rounded-2xl border p-2 transition',
                  role === 'client' && 'min-w-56 flex-1',
                  over === col.id ? 'border-brand-500 bg-brand-50' : 'border-transparent bg-soft/80',
                )}
                aria-label={col.label}
              >
                <header className="flex items-center justify-between px-2 pt-1 pb-2">
                  <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-body uppercase">
                    <span className={cx('size-2 rounded-full', DOT[col.tone])} />
                    {col.label}
                  </span>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-muted">{col.items.length}</span>
                </header>
                {col.hint && <p className="-mt-1 mb-2 px-2 text-[11px] text-muted">{col.hint}</p>}
                <div className="flex min-h-24 flex-1 flex-col gap-2">
                  {col.items.map((t) => (
                    <TaskCard
                      key={t.id}
                      task={t}
                      draggable={role === 'atom'}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', t.id)
                        dragRef.current = t.id
                      }}
                    />
                  ))}
                  {col.items.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-3 py-6 text-center text-xs text-subtle">No creatives</p>}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
