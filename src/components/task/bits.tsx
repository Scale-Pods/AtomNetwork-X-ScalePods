import { Link, useNavigate } from 'react-router-dom'
import { CalendarClock, RefreshCw } from 'lucide-react'
import type { Status, Task } from '../../domain/types'
import { STATUS_ORDER, STATUS_META, canMoveTo, court, latestVersion, revisionRounds } from '../../domain/workflow'
import { moveTask } from '../../domain/actions'
import { useStore } from '../../state/store'
import { cx, fmtDue, fmtRelative, fmtShort } from '../../lib/format'
import { Avatar, PriorityBadge, StatusBadge } from '../ui/kit'
import { FilePreview } from '../ui/files'

export function DueLabel({ task, className }: { task: Task; className?: string }) {
  const done = task.status === 'delivered' || task.status === 'approved'
  const d = fmtDue(task.dueAt, done)
  return (
    <span className={cx('inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap', d.overdue ? 'text-rose-600' : d.soon ? 'text-amber-700' : 'text-muted', className)}>
      <CalendarClock className="size-3.5" />
      {d.label}
    </span>
  )
}

/** Fix-free requirement: clear distinction between work waiting on Atom vs on the client. */
export function CourtTag({ task }: { task: Task }) {
  const { role } = useStore()
  const c = court(task)
  if (c === 'none') return null
  const mine = (c === 'atom' && role === 'atom') || (c === 'client' && role === 'client')
  const label = role === 'client' ? (c === 'client' ? 'Your action' : 'With Atom') : c === 'atom' ? 'Atom action' : 'Awaiting client'
  return (
    <span
      className={cx(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold',
        c === 'client' ? 'bg-violet-100 text-violet-700' : 'bg-brand-50 text-brand-700',
        !mine && 'opacity-80',
      )}
    >
      {label}
    </span>
  )
}

export function useProjectName() {
  const { state } = useStore()
  return (id: string) => state.projects.find((p) => p.id === id)?.name ?? '—'
}

export function useClientName() {
  const { state } = useStore()
  return (projectId: string) => {
    const p = state.projects.find((x) => x.id === projectId)
    return state.clients.find((c) => c.id === p?.clientId)?.name ?? '—'
  }
}

export function TaskCard({ task, draggable, onDragStart }: { task: Task; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void }) {
  const { state, user, role, run, actor } = useStore()
  const project = useProjectName()
  const rounds = revisionRounds(state, task.id)
  const c = court(task)
  const latest = latestVersion(task)
  const showThumb = latest && (role === 'atom' || latest.sentToClientAt)
  const thumb = showThumb ? state.files.find((f) => f.id === latest!.fileIds[0]) : undefined
  const navigate = useNavigate()

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={() => navigate(`/tasks/${task.id}`)}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/tasks/${task.id}`)}
      tabIndex={0}
      role="link"
      aria-label={task.title}
      className={cx(
        'group cursor-pointer rounded-xl border bg-white p-3 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift',
        c === 'client' ? 'border-l-[3px] border-violet-200 border-l-violet-500' : c === 'atom' ? 'border-l-[3px] border-line border-l-brand-500' : 'border-line',
      )}
    >
      {thumb && <FilePreview file={thumb} className="mb-3 aspect-[16/9] w-full rounded-lg" />}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-subtle">{task.code}</span>
        <CourtTag task={task} />
      </div>
      <p className="mt-1 text-sm leading-snug font-semibold text-ink">{task.title}</p>
      <p className="mt-0.5 truncate text-xs text-muted">
        {project(task.projectId)} · {task.category}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={task.priority} />
        {rounds > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 ring-inset" title="Revision rounds">
            <RefreshCw className="size-3" /> {rounds} round{rounds > 1 ? 's' : ''}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
        <span className="flex min-w-0 items-center gap-1.5">
          <Avatar user={user(task.assigneeId)} size="xs" />
          <span className="truncate text-xs text-body">{user(task.assigneeId)?.name.split(' ')[0] ?? 'Unassigned'}</span>
        </span>
        <DueLabel task={task} />
      </div>
      {role === 'atom' ? (
        <div className="mt-2.5" onClick={(e) => e.stopPropagation()}>
          <select
            value={task.status}
            onChange={(e) => {
              const to = e.target.value as Status
              run((s) => moveTask(s, task.id, to, actor), `Moved to ${STATUS_META[to].label}`)
            }}
            className="w-full rounded-md border border-line bg-soft/60 px-2 py-1 text-xs font-medium text-body outline-none hover:border-line-strong focus:border-brand-500"
            aria-label={`Change status of ${task.title}`}
          >
            {STATUS_ORDER.map((s) => {
              const allowed = s === task.status || canMoveTo(task, s, 'atom').ok
              return (
                <option key={s} value={s} disabled={!allowed}>
                  {STATUS_META[s].label}
                  {!allowed ? ' (locked)' : ''}
                </option>
              )
            })}
          </select>
        </div>
      ) : null}
    </div>
  )
}

export function TaskTable({ tasks, empty }: { tasks: Task[]; empty?: React.ReactNode }) {
  const { user, role } = useStore()
  const project = useProjectName()
  const navigate = useNavigate()
  if (!tasks.length) return <>{empty}</>
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs font-semibold whitespace-nowrap text-muted">
            <th className="w-[30%] py-2.5 pr-3 pl-5">Creative</th>
            <th className="px-3 py-2.5">Client / project</th>
            <th className="px-3 py-2.5">{role === 'client' ? 'Atom owner' : 'Designer'}</th>
            <th className="px-3 py-2.5">Received</th>
            <th className="px-3 py-2.5">Delivery</th>
            <th className="px-3 py-2.5">Status</th>
            <th className="py-2.5 pr-5 pl-3">Updated</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} onClick={() => navigate(`/tasks/${t.id}`)} className="cursor-pointer border-b border-line last:border-0 hover:bg-soft/60">
              <td className="py-3 pr-3 pl-5">
                <Link to={`/tasks/${t.id}`} className="font-semibold text-ink hover:text-brand-700" onClick={(e) => e.stopPropagation()}>
                  {t.title}
                </Link>
                <p className="text-xs text-muted">
                  {t.code} · {t.category}
                </p>
              </td>
              <td className="px-3 py-3 text-body">{project(t.projectId)}</td>
              <td className="px-3 py-3">
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <Avatar user={user(t.assigneeId)} size="xs" />
                  <span className="text-body">{user(t.assigneeId)?.name.split(' ')[0] ?? 'Unassigned'}</span>
                </span>
              </td>
              <td className="px-3 py-3 whitespace-nowrap text-body">{fmtShort(t.receivedAt)}</td>
              <td className="px-3 py-3">
                <DueLabel task={t} />
              </td>
              <td className="px-3 py-3">
                <span className="flex flex-col items-start gap-1">
                  <StatusBadge status={t.status} role={role} />
                </span>
              </td>
              <td className="py-3 pr-5 pl-3 whitespace-nowrap text-muted">{fmtRelative(t.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ActivityFeed({ items, showTask }: { items: { id: string; taskId: string; userId: string; at: string; message: string }[]; showTask?: boolean }) {
  const { state, user } = useStore()
  return (
    <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[11px] before:w-px before:bg-line">
      {items.map((a) => {
        const t = state.tasks.find((x) => x.id === a.taskId)
        return (
          <li key={a.id} className="relative flex gap-3">
            <Avatar user={user(a.userId)} size="sm" ring />
            <div className="min-w-0 pt-0.5">
              <p className="text-sm text-body">
                <span className="font-semibold text-ink">{user(a.userId)?.name ?? 'System'}</span> · {a.message}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {fmtRelative(a.at)}
                {showTask && t && (
                  <>
                    {' · '}
                    <Link to={`/tasks/${t.id}`} className="font-medium text-brand-600 hover:text-brand-700">
                      {t.title}
                    </Link>
                  </>
                )}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

