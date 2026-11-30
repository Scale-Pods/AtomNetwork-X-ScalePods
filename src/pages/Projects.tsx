import { Link } from 'react-router-dom'
import { ArrowRight, Building2, EyeOff, FolderKanban, Users } from 'lucide-react'
import { CLIENT_STAGE_META, CLIENT_STAGE_ORDER, clientStage, court, visibleProjects } from '../domain/workflow'
import { isComplete, progress } from '../domain/query'
import { useStore } from '../state/store'
import { Avatar, Badge, EmptyState, PageHeader, StatusBadge } from '../components/ui/kit'
import { DueLabel } from '../components/task/bits'
import { cx } from '../lib/format'

export function Projects() {
  const { state, role, clientId, clientScope, tasks, user } = useStore()
  let projects = visibleProjects(state, role, clientId)
  if (role === 'atom' && clientScope !== 'all') projects = projects.filter((p) => p.clientId === clientScope)
  const clients = state.clients.filter((c) => projects.some((p) => p.clientId === c.id))

  return (
    <>
      <PageHeader
        title="Projects"
        accent="& campaigns"
        subtitle={role === 'client' ? 'Campaigns Atom is running for you, and where each creative stands.' : 'Campaigns grouped by client. Only projects marked "Shared with client" appear in Client View.'}
      />
      {projects.length === 0 && <EmptyState icon={FolderKanban} title="No projects" />}
      <div className="space-y-8">
        {clients.map((c) => (
          <section key={c.id}>
            {(role === 'atom' || clients.length > 1) && (
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                <Building2 className="size-4 text-muted" /> {c.name}
                {c.fictional ? <Badge tone="gray">Fictional demo client</Badge> : <Badge tone="emerald">Real sample work</Badge>}
              </h2>
            )}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {projects
                .filter((p) => p.clientId === c.id)
                .map((p) => {
                  const pt = tasks.filter((t) => t.projectId === p.id)
                  const team = [...new Set(pt.map((t) => t.assigneeId).filter(Boolean))] as string[]
                  const counts = CLIENT_STAGE_ORDER.map((s) => ({ s, n: pt.filter((t) => clientStage(t.status) === s).length }))
                  const waitingClient = pt.filter((t) => court(t) === 'client').length
                  const pct = pt.length ? Math.round(pt.reduce((n, t) => n + progress(t), 0) / pt.length) : 0
                  const list = [...pt].filter((t) => !isComplete(t)).sort((a, b) => a.dueAt.localeCompare(b.dueAt))
                  return (
                    <article key={p.id} className="card flex flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link to={`/projects/${p.id}`} className="text-base font-semibold text-ink hover:text-brand-700">
                            {p.name}
                          </Link>
                          <p className="mt-1 text-sm text-muted">{p.description}</p>
                        </div>
                        {role === 'atom' &&
                          (p.sharedWithClient ? (
                            <Badge tone="violet">
                              <Users className="size-3" /> Shared with client
                            </Badge>
                          ) : (
                            <Badge tone="gray">
                              <EyeOff className="size-3" /> Internal only
                            </Badge>
                          ))}
                      </div>
                      <p className="mt-4 flex items-baseline justify-between text-sm">
                        <span className="font-semibold text-ink">{pct}% complete</span>
                        <span className="text-xs text-muted">{pt.length} creatives</span>
                      </p>
                      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-soft">
                        {counts.map(({ s, n }) =>
                          n ? (
                            <span
                              key={s}
                              title={`${CLIENT_STAGE_META[s].label}: ${n}`}
                              style={{ width: `${(n / Math.max(pt.length, 1)) * 100}%` }}
                              className={cx({ production: 'bg-slate-300', awaiting_review: 'bg-violet-500', changes: 'bg-rose-400', approved: 'bg-emerald-500', delivered: 'bg-teal-500' }[s as string])}
                            />
                          ) : null,
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                        {counts.filter((c) => c.n).map(({ s, n }) => (
                          <span key={s}>
                            {CLIENT_STAGE_META[s].label}: <span className="font-semibold text-ink">{n}</span>
                          </span>
                        ))}
                      </div>
                      <ul className="mt-4 flex-1 divide-y divide-line border-t border-line">
                        {list.length === 0 && <li className="py-3 text-sm text-muted">{pt.length ? 'Everything here is approved or delivered.' : 'No creatives yet.'}</li>}
                        {list.slice(0, 5).map((t) => (
                          <li key={t.id}>
                            <Link to={`/tasks/${t.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-brand-700">
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
                                <DueLabel task={t} />
                              </span>
                              <StatusBadge status={t.status} role={role} />
                            </Link>
                          </li>
                        ))}
                        {list.length > 5 && <li className="py-2 text-xs text-muted">+{list.length - 5} more open creatives</li>}
                      </ul>
                      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                        <span className="flex -space-x-1.5">
                          {team.map((id) => (
                            <Avatar key={id} user={user(id)} size="sm" ring />
                          ))}
                        </span>
                        <span className="flex items-center gap-3">
                          {waitingClient > 0 && <span className="text-xs font-medium text-violet-700">{waitingClient} awaiting {role === 'client' ? 'you' : 'client'}</span>}
                          <Link to={`/projects/${p.id}`} className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-700">
                            Open <ArrowRight className="size-4" />
                          </Link>
                        </span>
                      </div>
                    </article>
                  )
                })}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
