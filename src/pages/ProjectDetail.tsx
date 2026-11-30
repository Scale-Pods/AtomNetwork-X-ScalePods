import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, CalendarRange, FileText, FolderOpen, GanttChart, KanbanSquare, LayoutDashboard, List, Sparkles, Target, Users } from 'lucide-react'
import { dueBucket, isComplete, progress } from '../domain/query'
import { CLIENT_STAGE_META, CLIENT_STAGE_ORDER, STATUS_META, STATUS_ORDER, clientStage, court, visibleActivity, visibleProjects } from '../domain/workflow'
import { useStore } from '../state/store'
import { useAssistant } from '../components/ai/Assistant'
import { cx, fmtShort } from '../lib/format'
import { Avatar, Badge, Button, DOT, PageHeader, SectionTitle } from '../components/ui/kit'
import { ActivityFeed, DueLabel } from '../components/task/bits'
import { TaskViews, type ViewId } from '../components/views/TaskViews'
import { ViewSwitch } from '../components/views/Toolbar'
import { Files } from './Files'

type Tab = 'overview' | ViewId | 'files'

const TABS: { id: Tab; label: string; icon: typeof List }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'list', label: 'List', icon: List },
  { id: 'board', label: 'Board', icon: KanbanSquare },
  { id: 'timeline', label: 'Timeline', icon: GanttChart },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'files', label: 'Files', icon: FolderOpen },
]

export function ProjectDetail() {
  const { id } = useParams()
  const { state, role, clientId, tasks, user } = useStore()
  const ai = useAssistant()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab | null) ?? 'overview'
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })
  const project = visibleProjects(state, role, clientId).find((p) => p.id === id)
  const [activityOpen, setActivityOpen] = useState(false)
  if (!project) return <Navigate to="/projects" replace />

  const pt = tasks.filter((t) => t.projectId === project.id)
  const client = state.clients.find((c) => c.id === project.clientId)
  const pct = pt.length ? Math.round(pt.reduce((n, t) => n + progress(t), 0) / pt.length) : 0
  const team = [...new Set(pt.flatMap((t) => [t.assigneeId, ...(role === 'atom' ? t.subtasks.map((s) => s.assigneeId) : [])]).filter(Boolean))] as string[]
  const start = pt.map((t) => t.startAt).sort()[0]
  const end = pt.map((t) => t.dueAt).sort().at(-1)
  const late = pt.filter((t) => dueBucket(t) === 'overdue')
  const upcoming = pt.filter((t) => !isComplete(t)).sort((a, b) => a.dueAt.localeCompare(b.dueAt)).slice(0, 5)
  const ids = new Set(pt.map((t) => t.id))
  const activity = visibleActivity(state, null, role).filter((a) => ids.has(a.taskId)).slice(0, activityOpen ? 20 : 6)
  const stages =
    role === 'client'
      ? CLIENT_STAGE_ORDER.map((s) => ({ id: s, label: CLIENT_STAGE_META[s].label, tone: CLIENT_STAGE_META[s].tone, n: pt.filter((t) => clientStage(t.status) === s).length }))
      : STATUS_ORDER.map((s) => ({ id: s, label: STATUS_META[s].label, tone: STATUS_META[s].tone, n: pt.filter((t) => t.status === s).length }))

  return (
    <>
      <Link to="/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> All projects
      </Link>
      <PageHeader
        title={project.name}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">{client?.name}</span>
            {role === 'atom' && (project.sharedWithClient ? <Badge tone="violet">Shared with client</Badge> : <Badge tone="gray">Internal only</Badge>)}
          </span>
        }
        subtitle={project.description}
        actions={
          <>
            <span className="mr-1 flex -space-x-1.5">
              {team.slice(0, 6).map((u) => (
                <Avatar key={u} user={user(u)} size="sm" ring />
              ))}
            </span>
            <Button variant="secondary" icon={Sparkles} onClick={() => ai.open(`Summarise the ${project.name}`)}>
              Ask AI
            </Button>
          </>
        }
      />
      <div className="mb-5 border-b border-line">
        <ViewSwitch views={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === 'overview' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <section className="card p-6">
              <SectionTitle>
                <FileText className="size-4 text-brand-700" /> Project brief
              </SectionTitle>
              <p className="text-sm leading-relaxed whitespace-pre-line text-body">{project.brief ?? project.description}</p>
              {project.goals && (
                <>
                  <p className="mt-5 mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                    <Target className="size-4 text-brand-700" /> Goals
                  </p>
                  <ul className="space-y-1.5">
                    {project.goals.map((g) => (
                      <li key={g} className="flex gap-2 text-sm text-body">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-500" /> {g}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className="card p-6">
              <SectionTitle>Where things stand</SectionTitle>
              <div className="flex h-3 overflow-hidden rounded-full bg-soft">
                {stages.map((s) => (s.n ? <span key={s.id} className={DOT[s.tone]} style={{ width: `${(s.n / pt.length) * 100}%` }} title={`${s.label}: ${s.n}`} /> : null))}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
                {stages.filter((s) => s.n).map((s) => (
                  <span key={s.id} className="flex items-center gap-1.5">
                    <span className={cx('size-2 rounded-full', DOT[s.tone])} /> {s.label} <span className="font-semibold text-ink">{s.n}</span>
                  </span>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Coming up</p>
                  <ul className="space-y-1.5">
                    {upcoming.length === 0 && <li className="text-sm text-muted">Everything is approved or delivered.</li>}
                    {upcoming.map((t) => (
                      <li key={t.id}>
                        <Link to={`/tasks/${t.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 hover:border-brand-300">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
                            <span className="text-[11px] text-muted">{role === 'atom' ? `${user(t.assigneeId)?.name ?? 'Unassigned'} · ${progress(t)}%` : CLIENT_STAGE_META[clientStage(t.status)].label}</span>
                          </span>
                          <DueLabel task={t} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recent activity</p>
                  <ActivityFeed items={activity} showTask />
                  <button onClick={() => setActivityOpen((o) => !o)} className="mt-3 text-xs font-semibold text-brand-700">
                    {activityOpen ? 'Show less' : 'Show more'}
                  </button>
                </div>
              </div>
            </section>
          </div>

          <aside className="space-y-4">
            <section className="card p-5">
              <p className="text-sm text-muted">Progress</p>
              <p className="mt-1 text-[34px] leading-none font-bold tracking-tight text-ink">{pct}%</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-soft">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Creatives</dt>
                  <dd className="font-semibold text-ink">{pt.length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Approved / delivered</dt>
                  <dd className="font-semibold text-ink">{pt.filter(isComplete).length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">{role === 'atom' ? 'With the client' : 'Waiting for you'}</dt>
                  <dd className="font-semibold text-violet-700">{pt.filter((t) => court(t) === 'client').length}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Overdue</dt>
                  <dd className={cx('font-semibold', late.length ? 'text-rose-600' : 'text-ink')}>{late.length}</dd>
                </div>
              </dl>
            </section>
            <section className="card p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                <CalendarRange className="size-4 text-brand-700" /> Key dates
              </p>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">First start</dt>
                  <dd className="text-ink">{fmtShort(start)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Last due date</dt>
                  <dd className="text-ink">{fmtShort(end)}</dd>
                </div>
              </dl>
              <Button size="sm" variant="secondary" icon={GanttChart} className="mt-4 w-full" onClick={() => setTab('timeline')}>
                Open timeline
              </Button>
            </section>
            <section className="card p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                <Users className="size-4 text-brand-700" /> {role === 'atom' ? 'Team' : 'Your Atom team'}
              </p>
              <ul className="space-y-2.5">
                {project.ownerId && (
                  <li className="flex items-center gap-2.5">
                    <Avatar user={user(project.ownerId)} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm text-ink">{user(project.ownerId)?.name}</span>
                    <Badge tone="emerald">Owner</Badge>
                  </li>
                )}
                {team
                  .filter((u) => u !== project.ownerId)
                  .map((u) => (
                    <li key={u} className="flex items-center gap-2.5">
                      <Avatar user={user(u)} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{user(u)?.name}</span>
                      <span className="text-xs text-muted">{user(u)?.title}</span>
                    </li>
                  ))}
              </ul>
            </section>
          </aside>
        </div>
      ) : tab === 'files' ? (
        <Files projectId={project.id} embedded />
      ) : (
        <TaskViews key={project.id + role} tasks={pt} view={tab} fixedProject />
      )}
    </>
  )
}
