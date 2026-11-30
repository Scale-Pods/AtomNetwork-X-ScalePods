import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronRight, CircleCheck, Circle, GitBranch, Paperclip, Plus } from 'lucide-react'
import type { Subtask, Task } from '../../domain/types'
import { groupTasks, progress, type ViewQuery } from '../../domain/query'
import { addSubtask, toggleSubtask } from '../../domain/actions'
import { useStore } from '../../state/store'
import { cx, fmtDue, fmtShort } from '../../lib/format'
import { Avatar, DOT, PriorityBadge, StatusBadge } from '../ui/kit'
import { DueLabel, useProjectName } from '../task/bits'

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx('flex items-center gap-2', className)} title={`${value}% complete`}>
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-soft ring-1 ring-line">
        <span className={cx('block h-full rounded-full', value === 100 ? 'bg-emerald-500' : 'bg-brand-500')} style={{ width: `${value}%` }} />
      </span>
      <span className="w-8 text-xs font-medium text-muted tabular-nums">{value}%</span>
    </span>
  )
}

function depthOf(sub: Subtask, all: Subtask[]): number {
  let d = 0
  let p = sub.parentId
  while (p) {
    d++
    p = all.find((x) => x.id === p)?.parentId
  }
  return d
}

function SubtaskRows({ task, cols }: { task: Task; cols: number }) {
  const { user, run, actor } = useStore()
  const [title, setTitle] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const hidden = (s: Subtask): boolean => {
    let p = s.parentId
    while (p) {
      if (collapsed.has(p)) return true
      p = task.subtasks.find((x) => x.id === p)?.parentId
    }
    return false
  }
  return (
    <>
      {task.subtasks.filter((s) => !hidden(s)).map((s) => {
        const depth = depthOf(s, task.subtasks)
        const kids = task.subtasks.some((x) => x.parentId === s.id)
        const due = s.dueAt ? fmtDue(s.dueAt, s.done) : null
        return (
          <tr key={s.id} className="border-b border-line bg-soft/30 text-sm last:border-0">
            <td className="py-1.5 pr-3" style={{ paddingLeft: 52 + depth * 22 }}>
              <span className="flex items-center gap-2">
                {kids ? (
                  <button
                    onClick={() => setCollapsed((c) => { const n = new Set(c); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })}
                    className="rounded p-0.5 text-subtle hover:bg-soft hover:text-ink"
                    aria-label={collapsed.has(s.id) ? 'Expand' : 'Collapse'}
                  >
                    {collapsed.has(s.id) ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                  </button>
                ) : (
                  <span className="w-[18px]" />
                )}
                <button onClick={() => run((st) => toggleSubtask(st, task.id, s.id, actor))} aria-label={s.done ? 'Mark incomplete' : 'Mark complete'} className="shrink-0">
                  {s.done ? <CircleCheck className="size-4 text-emerald-600" /> : <Circle className="size-4 text-subtle hover:text-brand-600" />}
                </button>
                <span className={cx('truncate', s.done ? 'text-muted line-through' : 'text-body')}>{s.title}</span>
              </span>
            </td>
            <td className="px-3 py-1.5">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Avatar user={user(s.assigneeId)} size="xs" />
                <span className="text-xs text-body">{user(s.assigneeId)?.name.split(' ')[0] ?? '—'}</span>
              </span>
            </td>
            <td className="px-3 py-1.5">
              {due && <span className={cx('text-xs whitespace-nowrap', due.overdue ? 'font-medium text-rose-600' : 'text-muted')}>{s.done ? fmtShort(s.dueAt) : due.label}</span>}
            </td>
            <td colSpan={cols - 3} />
          </tr>
        )
      })}
      <tr className="border-b border-line bg-soft/30">
        <td colSpan={cols} className="py-1.5 pr-3 pl-[74px]">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (run((st) => addSubtask(st, task.id, { title, assigneeId: task.assigneeId }, actor), 'Subtask added')) setTitle('')
            }}
            className="flex items-center gap-2"
          >
            <Plus className="size-3.5 text-subtle" />
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add subtask…" className="w-full max-w-sm bg-transparent py-0.5 text-sm text-body outline-none placeholder:text-subtle" aria-label={`Add subtask to ${task.title}`} />
          </form>
        </td>
      </tr>
    </>
  )
}

export function ListView({ tasks, query }: { tasks: Task[]; query: ViewQuery }) {
  const { state, role, user } = useStore()
  const navigate = useNavigate()
  const project = useProjectName()
  const groups = groupTasks(tasks, query.group, state, role)
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<Set<string>>(new Set())
  const atom = role === 'atom'
  const cols = atom ? 7 : 5
  const toggle = (set: Set<string>, id: string) => {
    const n = new Set(set)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  }
  const filesFor = (t: Task) => state.files.filter((f) => f.taskId === t.id && f.kind === 'attachment').length

  return (
    <div className="card scroll-thin overflow-x-auto">
      <table className="w-full min-w-[920px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs font-semibold whitespace-nowrap text-muted">
            <th className="w-[38%] py-2.5 pr-3 pl-5">Task name</th>
            <th className="px-3 py-2.5">{atom ? 'Assignee' : 'Atom owner'}</th>
            <th className="px-3 py-2.5">Due date</th>
            {atom && <th className="px-3 py-2.5">% complete</th>}
            <th className="px-3 py-2.5">Priority</th>
            {atom && <th className="px-3 py-2.5">Project</th>}
            <th className="py-2.5 pr-5 pl-3">Stage</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.id}>
              {query.group !== 'none' && (
                <tr className="border-b border-line">
                  <td colSpan={cols} className="pt-4 pb-2 pl-3">
                    <button onClick={() => setClosed((c) => toggle(c, g.id))} className="flex items-center gap-2 text-sm font-semibold text-ink">
                      {closed.has(g.id) ? <ChevronRight className="size-4 text-muted" /> : <ChevronDown className="size-4 text-muted" />}
                      <span className={cx('size-2 rounded-full', DOT[g.tone])} />
                      {g.label}
                      <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-muted">{g.tasks.length}</span>
                    </button>
                  </td>
                </tr>
              )}
              {!closed.has(g.id) &&
                g.tasks.map((t) => {
                  const expanded = open.has(t.id)
                  const subCount = t.subtasks.length
                  const att = filesFor(t)
                  return (
                    <Fragment key={t.id}>
                      <tr onClick={() => navigate(`/tasks/${t.id}`)} className="group cursor-pointer border-b border-line hover:bg-soft/60">
                        <td className="py-2.5 pr-3 pl-3">
                          <span className="flex items-center gap-1.5">
                            {atom ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOpen((o) => toggle(o, t.id))
                                }}
                                className={cx('rounded p-0.5 text-subtle hover:bg-soft hover:text-ink', !subCount && 'opacity-40')}
                                aria-label={expanded ? 'Hide subtasks' : 'Show subtasks'}
                                aria-expanded={expanded}
                              >
                                {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                              </button>
                            ) : (
                              <span className="w-1" />
                            )}
                            {t.status === 'delivered' || t.status === 'approved' ? (
                              <CircleCheck className="size-4 shrink-0 text-emerald-600" />
                            ) : (
                              <Circle className="size-4 shrink-0 text-subtle" />
                            )}
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-ink">{t.title}</span>
                              <span className="flex items-center gap-2 text-[11px] text-muted">
                                {t.code}
                                {atom && subCount > 0 && (
                                  <span className="inline-flex items-center gap-0.5" title="Subtasks">
                                    {t.subtasks.filter((s) => s.done).length}/{subCount} <GitBranch className="size-3" />
                                  </span>
                                )}
                                {att > 0 && (
                                  <span className="inline-flex items-center gap-0.5" title="Attachments">
                                    {att} <Paperclip className="size-3" />
                                  </span>
                                )}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            <Avatar user={user(t.assigneeId)} size="xs" />
                            <span className="text-body">{user(t.assigneeId)?.name ?? 'Unassigned'}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <DueLabel task={t} />
                        </td>
                        {atom && (
                          <td className="px-3 py-2.5">
                            <ProgressBar value={progress(t)} />
                          </td>
                        )}
                        <td className="px-3 py-2.5">
                          <PriorityBadge priority={t.priority} />
                        </td>
                        {atom && <td className="max-w-44 truncate px-3 py-2.5 text-body">{project(t.projectId)}</td>}
                        <td className="py-2.5 pr-5 pl-3">
                          <StatusBadge status={t.status} role={role} />
                        </td>
                      </tr>
                      {atom && expanded && <SubtaskRows task={t} cols={cols} />}
                    </Fragment>
                  )
                })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
