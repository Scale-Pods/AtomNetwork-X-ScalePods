import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlarmClock,
  ArrowRight,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  Eye,
  FolderKanban,
  Hourglass,
  Inbox,
  Palette,
  PenLine,
  Plus,
  RefreshCw,
  Send,
  TriangleAlert,
} from 'lucide-react'
import type { Task } from '../domain/types'
import { visibleActivity, visibleProjects } from '../domain/workflow'
import { dueBucket, progress, teamLoad, type DueBucket } from '../domain/query'
import { useStore } from '../state/store'
import { useDemo } from '../demo/demo'
import { Avatar, Button, EmptyState, PageHeader, SectionTitle, Stat, StatusBadge } from '../components/ui/kit'
import { ActivityFeed, DueLabel, TaskTable, useProjectName } from '../components/task/bits'
import { cx } from '../lib/format'

const DEV: Task['status'][] = ['brief_received', 'assigned', 'in_progress', 'internal_review']

export function Overview() {
  const { role } = useStore()
  return role === 'client' ? <ClientOverview /> : <AtomOverview />
}

function PendingGroup({ title, icon: Icon, tone, tasks, empty }: { title: string; icon: typeof Eye; tone: string; tasks: Task[]; empty: string }) {
  const project = useProjectName()
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
        <Icon className={cx('size-3.5', tone)} /> {title}
        <span className="rounded-full bg-soft px-1.5 text-[11px] text-muted">{tasks.length}</span>
      </p>
      {tasks.length === 0 ? (
        <p className="rounded-lg bg-soft/60 px-3 py-2 text-xs text-muted">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {tasks.slice(0, 4).map((t) => (
            <li key={t.id}>
              <Link to={`/tasks/${t.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2 transition hover:border-brand-200 hover:bg-brand-50/40">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
                  <span className="block truncate text-xs text-muted">{project(t.projectId)}</span>
                </span>
                <DueLabel task={t} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const BUCKETS: { id: DueBucket; icon: typeof Eye; title: string; empty: string; ring: string; head: string }[] = [
  { id: 'overdue', icon: TriangleAlert, title: 'Overdue', empty: 'Nothing overdue. Nice.', ring: 'border-rose-200 bg-rose-50/60', head: 'text-rose-700' },
  { id: 'today', icon: AlarmClock, title: 'Due today', empty: 'Nothing due today.', ring: 'border-amber-200 bg-amber-50/50', head: 'text-amber-700' },
  { id: 'week', icon: CalendarRange, title: 'Due this week', empty: 'Nothing else this week.', ring: 'border-line bg-surface', head: 'text-violet-700' },
  { id: 'month', icon: CalendarDays, title: 'Due this month', empty: 'Nothing later this month.', ring: 'border-line bg-surface', head: 'text-sky-700' },
]

function DeadlineBuckets({ tasks }: { tasks: Task[] }) {
  const { user } = useStore()
  const navigate = useNavigate()
  return (
    <section className="mt-6">
      <SectionTitle action={<Link to="/pipeline?view=timeline&quick=incomplete" className="flex items-center gap-1 text-sm font-semibold text-brand-700">Open timeline <ArrowRight className="size-4" /></Link>}>
        Deadlines
      </SectionTitle>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {BUCKETS.map((b) => {
          const list = tasks.filter((t) => dueBucket(t) === b.id).sort((x, y) => x.dueAt.localeCompare(y.dueAt))
          return (
            <div key={b.id} className={cx('rounded-2xl border p-4 shadow-card', b.ring)}>
              <button onClick={() => navigate(`/pipeline?due=${b.id}&groupBy=assignee`)} className="mb-3 flex w-full items-center justify-between gap-2 text-left">
                <span className={cx('flex items-center gap-2 text-sm font-semibold', b.head)}>
                  <b.icon className="size-4" /> {b.title}
                </span>
                <span className={cx('text-2xl font-bold tracking-tight', b.id === 'overdue' && list.length ? 'text-rose-600' : 'text-ink')}>{list.length}</span>
              </button>
              {list.length === 0 ? (
                <p className="rounded-lg bg-surface/70 px-3 py-2 text-xs text-muted">{b.empty}</p>
              ) : (
                <ul className="space-y-1.5">
                  {list.slice(0, 4).map((t) => (
                    <li key={t.id}>
                      <Link to={`/tasks/${t.id}`} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 transition hover:border-brand-300">
                        <Avatar user={user(t.assigneeId)} size="xs" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-ink">{t.title}</span>
                          <span className="block text-[11px] text-muted">{t.code} · {progress(t)}% done</span>
                        </span>
                        <DueLabel task={t} />
                      </Link>
                    </li>
                  ))}
                  {list.length > 4 && (
                    <li>
                      <button onClick={() => navigate(`/pipeline?due=${b.id}`)} className="px-1 text-xs font-semibold text-brand-700">
                        +{list.length - 4} more
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function WorkloadSnapshot({ tasks }: { tasks: Task[] }) {
  const { state, user } = useStore()
  const loads = teamLoad(state, tasks).filter((l) => l.open || l.openSubtasks).sort((a, b) => b.open - a.open)
  const max = Math.max(1, ...loads.map((l) => l.open))
  return (
    <section className="card p-5">
      <SectionTitle action={<Link to="/workload" className="flex items-center gap-1 text-sm font-semibold text-brand-700">Workload <ArrowRight className="size-4" /></Link>}>
        Team workload
      </SectionTitle>
      <ul className="space-y-3">
        {loads.map((l) => (
          <li key={l.userId}>
            <Link to={`/pipeline?assignee=${l.userId}&quick=incomplete`} className="group block">
              <span className="mb-1 flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 font-medium text-ink group-hover:text-brand-700">
                  <Avatar user={user(l.userId)} size="xs" /> {user(l.userId)?.name}
                </span>
                <span className="text-xs text-muted">
                  {l.open} open{l.overdue > 0 && <span className="font-semibold text-rose-600"> · {l.overdue} overdue</span>}
                </span>
              </span>
              <span className="flex h-2 overflow-hidden rounded-full bg-soft">
                <span className="bg-rose-500" style={{ width: `${(l.overdue / max) * 100}%` }} />
                <span className="bg-brand-500" style={{ width: `${((l.open - l.overdue) / max) * 100}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ProjectProgress({ tasks }: { tasks: Task[] }) {
  const { state, role, clientId } = useStore()
  const projects = visibleProjects(state, role, clientId).filter((p) => tasks.some((t) => t.projectId === p.id))
  return (
    <section className="card p-5">
      <SectionTitle>Project progress</SectionTitle>
      <ul className="space-y-3.5">
        {projects.map((p) => {
          const pt = tasks.filter((t) => t.projectId === p.id)
          const pct = Math.round(pt.reduce((n, t) => n + progress(t), 0) / pt.length)
          const late = pt.filter((t) => dueBucket(t) === 'overdue').length
          return (
            <li key={p.id}>
              <Link to={`/projects/${p.id}`} className="group block">
                <span className="mb-1 flex items-center justify-between text-sm">
                  <span className="truncate font-medium text-ink group-hover:text-brand-700">{p.name}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {pct}% · {pt.length} creatives{late > 0 && <span className="text-rose-600"> · {late} late</span>}
                  </span>
                </span>
                <span className="block h-2 overflow-hidden rounded-full bg-soft">
                  <span className="block h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function AtomOverview() {
  const { tasks, state, role } = useStore()
  const navigate = useNavigate()
  const demo = useDemo()
  const visibleIds = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks])
  const by = (f: (t: Task) => boolean) => tasks.filter(f)
  const recent = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 7)
  const activity = visibleActivity(state, null, role).filter((a) => visibleIds.has(a.taskId)).slice(0, 9)

  return (
    <>
      <PageHeader
        hero
        eyebrow={<span className="eyebrow">Atom · Creative Operations</span>}
        title="Creative Operations"
        accent="Overview"
        subtitle="Track briefs, creative submissions, client feedback and approvals across your workspace."
        actions={
          <>
            {!demo.active && (
              <Button variant="secondary" onClick={demo.start}>
                Start Creative Lifecycle Demo
              </Button>
            )}
            <Button variant="primary" icon={Plus} onClick={() => navigate('/briefs/new')}>
              New Creative Brief
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Awaiting Creative Development" value={by((t) => DEV.includes(t.status)).length} icon={Palette} tone="indigo" hint="Briefs, assigned and in progress" onClick={() => navigate('/pipeline?group=development')} />
        <Stat label="Awaiting Client Review" value={by((t) => t.status === 'client_review').length} icon={Eye} tone="violet" hint="With the client right now" onClick={() => navigate('/pipeline?status=client_review')} />
        <Stat label="Revision Requested" value={by((t) => t.status === 'revision_required').length} icon={RefreshCw} tone="rose" hint="Feedback to action" onClick={() => navigate('/pipeline?status=revision_required')} />
        <Stat label="Approved / Delivered" value={by((t) => t.status === 'approved' || t.status === 'delivered').length} icon={CircleCheck} tone="emerald" hint={`${by((t) => t.status === 'approved').length} ready to deliver`} onClick={() => navigate('/approvals')} />
      </div>

      <DeadlineBuckets tasks={tasks} />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <SectionTitle>Recent creative assignments</SectionTitle>
            <Link to="/pipeline" className="mb-3 flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-700">
              Open pipeline <ArrowRight className="size-4" />
            </Link>
          </div>
          <TaskTable tasks={recent} empty={<div className="p-5"><EmptyState icon={Inbox} title="No creatives yet" body="Log the first brief to start tracking." /></div>} />
        </section>

        <section className="card p-5">
          <SectionTitle>Pending actions</SectionTitle>
          <div className="space-y-5">
            <PendingGroup title="Awaiting client review" icon={Eye} tone="text-violet-600" tasks={by((t) => t.status === 'client_review')} empty="Nothing with the client." />
            <PendingGroup title="Revision requests to action" icon={RefreshCw} tone="text-rose-600" tasks={by((t) => t.status === 'revision_required')} empty="No open revision requests." />
            <PendingGroup title="Approved, ready to deliver" icon={CircleCheck} tone="text-emerald-600" tasks={by((t) => t.status === 'approved')} empty="Nothing waiting to be delivered." />
          </div>
        </section>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <WorkloadSnapshot tasks={tasks} />
        <ProjectProgress tasks={tasks} />
      </div>

      <section className="card mt-6 p-5">
        <SectionTitle>Recent activity</SectionTitle>
        {activity.length ? <ActivityFeed items={activity} showTask /> : <EmptyState icon={Inbox} title="No activity yet" />}
      </section>
    </>
  )
}

function ClientOverview() {
  const { tasks, state, role, clientId, user } = useStore()
  const navigate = useNavigate()
  const projects = visibleProjects(state, role, clientId)
  const visibleIds = new Set(tasks.map((t) => t.id))
  const awaiting = tasks.filter((t) => t.status === 'client_review')
  const changes = tasks.filter((t) => t.status === 'revision_required')
  const approved = tasks.filter((t) => t.status === 'approved' || t.status === 'delivered')
  const inProduction = tasks.filter((t) => DEV.includes(t.status))
  const recent = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6)
  const activity = visibleActivity(state, null, role).filter((a) => visibleIds.has(a.taskId)).slice(0, 6)
  const project = useProjectName()

  return (
    <>
      <PageHeader
        hero
        eyebrow={<span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700">Meridian Financial Services · shared with you by Atom</span>}
        title="Welcome to your creative"
        accent="workspace"
        subtitle="Review creative deliverables, share feedback and track approvals in one place."
        actions={
          <Button variant="primary" icon={Send} onClick={() => navigate('/briefs/new')}>
            Submit a new brief
          </Button>
        }
      />

      {awaiting.length > 0 && (
        <section className="mb-6 rounded-2xl border border-violet-200 bg-lav-50 p-5">
          <SectionTitle count={awaiting.length}>Creatives awaiting your review</SectionTitle>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {awaiting.map((t) => (
              <button key={t.id} onClick={() => navigate(`/tasks/${t.id}`)} className="flex items-center justify-between gap-3 rounded-xl border border-violet-200 bg-surface p-4 text-left shadow-card transition hover:shadow-lift">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{t.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {project(t.projectId)} · Version {t.versions.filter((v) => v.sentToClientAt).length}
                  </span>
                  <DueLabel task={t} className="mt-1.5" />
                </span>
                <span className="flex shrink-0 items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white">
                  Review <ArrowRight className="size-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Awaiting your review" value={awaiting.length} icon={Eye} tone="violet" onClick={() => navigate('/approvals')} />
        <Stat label="Changes in progress" value={changes.length} icon={PenLine} tone="rose" hint="Atom is applying your feedback" onClick={() => navigate('/pipeline')} />
        <Stat label="In production" value={inProduction.length} icon={Hourglass} tone="slate" onClick={() => navigate('/pipeline')} />
        <Stat label="Approved deliverables" value={approved.length} icon={CircleCheck} tone="emerald" onClick={() => navigate('/files')} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2">
          <div className="px-5 pt-5">
            <SectionTitle>Recently updated assignments</SectionTitle>
          </div>
          <TaskTable tasks={recent} />
        </section>
        <section className="card p-5">
          <SectionTitle count={projects.length}>Projects shared with you</SectionTitle>
          <ul className="space-y-2">
            {projects.map((p) => {
              const pt = tasks.filter((t) => t.projectId === p.id)
              const done = pt.filter((t) => t.status === 'approved' || t.status === 'delivered').length
              return (
                <li key={p.id}>
                  <Link to={`/pipeline?project=${p.id}`} className="block rounded-xl border border-line p-3 transition hover:border-violet-200 hover:bg-lav-50/60">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <FolderKanban className="size-4 text-violet-600" /> {p.name}
                    </span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-soft">
                      <span className="block h-full rounded-full bg-violet-500" style={{ width: `${pt.length ? (done / pt.length) * 100 : 0}%` }} />
                    </span>
                    <span className="mt-1.5 block text-xs text-muted">
                      {done} of {pt.length} creatives approved
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <SectionTitle>Approved deliverables</SectionTitle>
          {approved.length ? (
            <ul className="divide-y divide-line">
              {approved.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link to={`/tasks/${t.id}`} className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink hover:text-violet-700">{t.title}</span>
                    <span className="text-xs text-muted">Approved by {user(t.approvedBy)?.name ?? '—'}</span>
                  </Link>
                  <StatusBadge status={t.status} role="client" />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CircleCheck} title="No approved creatives yet" />
          )}
        </section>
        <section className="card p-5">
          <SectionTitle>Latest updates</SectionTitle>
          <ActivityFeed items={activity} showTask />
        </section>
      </div>
    </>
  )
}
