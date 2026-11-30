import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlarmClock,
  ArrowRight,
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
import { isOverdue, visibleActivity, visibleProjects } from '../domain/workflow'
import { useStore } from '../state/store'
import { useDemo } from '../demo/demo'
import { Button, EmptyState, PageHeader, SectionTitle, Stat, StatusBadge } from '../components/ui/kit'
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

function AtomOverview() {
  const { tasks, state, role } = useStore()
  const navigate = useNavigate()
  const demo = useDemo()
  const visibleIds = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks])
  const by = (f: (t: Task) => boolean) => tasks.filter(f)
  const recent = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 7)
  const week = Date.now() + 7 * 86400000
  const activity = visibleActivity(state, null, role).filter((a) => visibleIds.has(a.taskId)).slice(0, 9)

  return (
    <>
      <PageHeader
        hero
        eyebrow={<span className="eyebrow">Atom · Creative Operations</span>}
        title="Creative Operations Overview"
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
            <PendingGroup
              title="Upcoming deadlines (7 days)"
              icon={AlarmClock}
              tone="text-brand-700"
              tasks={by((t) => !isOverdue(t) && !['approved', 'delivered'].includes(t.status) && new Date(t.dueAt).getTime() < week).sort((a, b) => a.dueAt.localeCompare(b.dueAt))}
              empty="No deadlines this week."
            />
            <PendingGroup title="Overdue assignments" icon={TriangleAlert} tone="text-rose-600" tasks={by((t) => isOverdue(t))} empty="Nothing overdue." />
          </div>
        </section>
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
        title="Welcome to Your Creative Workspace"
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
