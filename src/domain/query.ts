// Filtering, multi-sort, grouping and derived metrics for the task views (List, Board,
// Timeline, Calendar) and the Overview / Workload dashboards. Pure functions over the state.

import type { Priority, Role, Status, Task, WorkspaceState } from './types'
import { CLIENT_STAGE_META, CLIENT_STAGE_ORDER, STATUS_META, STATUS_ORDER, clientStage, court, startOfDay, type Tone } from './workflow'

const DAY = 86_400_000

// ─── Progress & completion ─────────────────────────────────────────────────

/** How far along the stage alone puts a creative. */
const STAGE_PCT: Record<Status, number> = {
  brief_received: 0,
  assigned: 5,
  in_progress: 30,
  internal_review: 60,
  client_review: 80,
  revision_required: 65,
  approved: 100,
  delivered: 100,
  on_hold: 20,
}

/** % completed: the stage, blended with the subtask checklist when there is one. */
export function progress(task: Task): number {
  if (task.status === 'approved' || task.status === 'delivered') return 100
  const stage = STAGE_PCT[task.status === 'on_hold' ? (task.heldFrom ?? 'on_hold') : task.status]
  if (!task.subtasks.length) return stage
  const done = task.subtasks.filter((s) => s.done).length / task.subtasks.length
  return Math.round((stage + done * 100) / 2)
}

export const isComplete = (t: Task) => t.status === 'approved' || t.status === 'delivered'

/** When the work was finished (approval is the finish line for the creative team). */
export const completedAt = (t: Task) => t.approvedAt ?? t.deliveredAt

// ─── Due buckets ───────────────────────────────────────────────────────────

export type DueBucket = 'overdue' | 'today' | 'week' | 'month' | 'later' | 'done'

export const DUE_META: Record<DueBucket, { label: string; tone: Tone }> = {
  overdue: { label: 'Overdue', tone: 'rose' },
  today: { label: 'Due today', tone: 'amber' },
  week: { label: 'Due this week', tone: 'violet' },
  month: { label: 'Due this month', tone: 'blue' },
  later: { label: 'Later', tone: 'slate' },
  done: { label: 'Completed', tone: 'emerald' },
}

export function dueBucket(task: Task, now = new Date()): DueBucket {
  if (isComplete(task)) return 'done'
  const due = new Date(task.dueAt).getTime()
  const today = startOfDay(now).getTime()
  if (due < today) return 'overdue'
  if (due < today + DAY) return 'today'
  if (due < today + 7 * DAY) return 'week'
  if (due < today + 30 * DAY) return 'month'
  return 'later'
}

const endOfWeek = (now: Date) => {
  const d = startOfDay(now)
  d.setDate(d.getDate() + (7 - ((d.getDay() + 6) % 7))) // next Monday 00:00
  return d.getTime()
}

// ─── Filters ───────────────────────────────────────────────────────────────

export type QuickFilter = 'incomplete' | 'completed' | 'mine' | 'due_this_week' | 'due_next_week' | 'overdue'

export const QUICK_FILTERS: { id: QuickFilter; label: string }[] = [
  { id: 'incomplete', label: 'Incomplete tasks' },
  { id: 'completed', label: 'Completed tasks' },
  { id: 'mine', label: 'Just my tasks' },
  { id: 'due_this_week', label: 'Due this week' },
  { id: 'due_next_week', label: 'Due next week' },
  { id: 'overdue', label: 'Overdue' },
]

export type FilterField = 'status' | 'assignee' | 'project' | 'priority' | 'category' | 'due' | 'waiting'

export interface FilterRule {
  id: string
  field: FilterField
  values: string[]
}

export const FILTER_FIELDS: { id: FilterField; label: string; atomOnly?: boolean }[] = [
  { id: 'status', label: 'Stage' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'project', label: 'Project' },
  { id: 'priority', label: 'Priority' },
  { id: 'category', label: 'Category' },
  { id: 'due', label: 'Due date' },
  { id: 'waiting', label: 'Waiting on', atomOnly: true },
]

export interface ViewQuery {
  q: string
  quick: QuickFilter[]
  rules: FilterRule[]
  sorts: SortRule[]
  group: GroupBy
}

export const emptyQuery = (): ViewQuery => ({ q: '', quick: [], rules: [], sorts: [], group: 'status' })

function matchQuick(t: Task, f: QuickFilter, userId: string, now: Date): boolean {
  const due = new Date(t.dueAt).getTime()
  const eow = endOfWeek(now)
  switch (f) {
    case 'incomplete':
      return !isComplete(t)
    case 'completed':
      return isComplete(t)
    case 'mine':
      return t.assigneeId === userId || t.subtasks.some((s) => s.assigneeId === userId && !s.done)
    case 'due_this_week':
      return !isComplete(t) && due >= startOfDay(now).getTime() && due < eow
    case 'due_next_week':
      return !isComplete(t) && due >= eow && due < eow + 7 * DAY
    case 'overdue':
      return dueBucket(t, now) === 'overdue'
  }
}

function matchRule(t: Task, r: FilterRule, role: Role, now: Date): boolean {
  if (!r.values.length) return true
  switch (r.field) {
    case 'status':
      return r.values.includes(role === 'client' ? clientStage(t.status) : t.status)
    case 'assignee':
      return r.values.includes(t.assigneeId ?? 'none')
    case 'project':
      return r.values.includes(t.projectId)
    case 'priority':
      return r.values.includes(t.priority)
    case 'category':
      return r.values.includes(t.category)
    case 'due':
      return r.values.includes(dueBucket(t, now))
    case 'waiting':
      return r.values.includes(court(t))
  }
}

export function applyFilters(tasks: Task[], query: ViewQuery, role: Role, userId: string, now = new Date()): Task[] {
  const q = query.q.trim().toLowerCase()
  return tasks.filter(
    (t) =>
      (!q || t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q) || t.campaign.toLowerCase().includes(q)) &&
      query.quick.every((f) => matchQuick(t, f, userId, now)) &&
      query.rules.every((r) => matchRule(t, r, role, now)),
  )
}

// ─── Sorting ───────────────────────────────────────────────────────────────

export type SortField = 'due' | 'start' | 'title' | 'assignee' | 'priority' | 'status' | 'progress' | 'updated' | 'created' | 'code'

export interface SortRule {
  id: string
  field: SortField
  dir: 'asc' | 'desc'
}

export const SORT_FIELDS: { id: SortField; label: string }[] = [
  { id: 'due', label: 'Due date' },
  { id: 'start', label: 'Start date' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'priority', label: 'Priority' },
  { id: 'status', label: 'Stage' },
  { id: 'progress', label: '% complete' },
  { id: 'title', label: 'Alphabetical' },
  { id: 'code', label: 'Creative ID' },
  { id: 'created', label: 'Created on' },
  { id: 'updated', label: 'Last modified on' },
]

const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

export function applySorts(tasks: Task[], sorts: SortRule[], state: WorkspaceState): Task[] {
  const name = (id?: string) => state.users.find((u) => u.id === id)?.name ?? '￿'
  const key = (t: Task, f: SortField): string | number => {
    switch (f) {
      case 'due':
        return t.dueAt
      case 'start':
        return t.startAt
      case 'title':
        return t.title.toLowerCase()
      case 'assignee':
        return name(t.assigneeId).toLowerCase()
      case 'priority':
        return PRIORITY_RANK[t.priority]
      case 'status':
        return STATUS_ORDER.indexOf(t.status)
      case 'progress':
        return progress(t)
      case 'updated':
        return t.updatedAt
      case 'created':
        return t.createdAt
      case 'code':
        return t.code
    }
  }
  const rules = sorts.length ? sorts : [{ id: 'default', field: 'due' as const, dir: 'asc' as const }]
  return [...tasks].sort((a, b) => {
    for (const r of rules) {
      const x = key(a, r.field)
      const y = key(b, r.field)
      if (x === y) continue
      const c = x < y ? -1 : 1
      return r.dir === 'asc' ? c : -c
    }
    return 0
  })
}

// ─── Grouping ──────────────────────────────────────────────────────────────

export type GroupBy = 'status' | 'assignee' | 'project' | 'priority' | 'due' | 'none'

export const GROUP_FIELDS: { id: GroupBy; label: string }[] = [
  { id: 'status', label: 'Stage' },
  { id: 'assignee', label: 'Assignee' },
  { id: 'project', label: 'Project' },
  { id: 'priority', label: 'Priority' },
  { id: 'due', label: 'Due date' },
  { id: 'none', label: 'No grouping' },
]

export interface Group {
  id: string
  label: string
  tone: Tone
  tasks: Task[]
}

export function groupTasks(tasks: Task[], by: GroupBy, state: WorkspaceState, role: Role, now = new Date()): Group[] {
  if (by === 'none') return [{ id: 'all', label: 'All creatives', tone: 'slate', tasks }]
  const order: { id: string; label: string; tone: Tone }[] = []
  const keyOf = (t: Task): string => {
    switch (by) {
      case 'status':
        return role === 'client' ? clientStage(t.status) : t.status
      case 'assignee':
        return t.assigneeId ?? 'none'
      case 'project':
        return t.projectId
      case 'priority':
        return t.priority
      case 'due':
        return dueBucket(t, now)
    }
  }
  if (by === 'status' && role === 'atom') STATUS_ORDER.forEach((s) => order.push({ id: s, label: STATUS_META[s].label, tone: STATUS_META[s].tone }))
  if (by === 'due') (Object.keys(DUE_META) as DueBucket[]).forEach((d) => order.push({ id: d, ...DUE_META[d] }))
  if (by === 'priority')
    (['urgent', 'high', 'medium', 'low'] as Priority[]).forEach((p) =>
      order.push({ id: p, label: p[0].toUpperCase() + p.slice(1), tone: p === 'urgent' ? 'rose' : p === 'high' ? 'amber' : 'slate' }),
    )
  if (by === 'assignee') {
    state.users.filter((u) => u.org === 'atom').sort((a, b) => a.name.localeCompare(b.name)).forEach((u) => order.push({ id: u.id, label: u.name, tone: 'slate' }))
    order.push({ id: 'none', label: 'Unassigned', tone: 'gray' })
  }
  if (by === 'project') state.projects.forEach((p) => order.push({ id: p.id, label: p.name, tone: 'slate' }))
  const map = new Map<string, Task[]>()
  for (const t of tasks) {
    const k = keyOf(t)
    map.set(k, [...(map.get(k) ?? []), t])
  }
  if (by === 'status' && role === 'client')
    [...CLIENT_STAGE_ORDER, 'on_hold' as const].forEach((s) => order.push({ id: s, label: CLIENT_STAGE_META[s].label, tone: CLIENT_STAGE_META[s].tone }))
  return order.filter((o) => map.has(o.id)).map((o) => ({ ...o, tasks: map.get(o.id)! }))
}

// ─── Team workload & performance ───────────────────────────────────────────

export interface MemberLoad {
  userId: string
  open: number
  overdue: number
  dueToday: number
  dueWeek: number
  due15: number
  openSubtasks: number
  hoursPlanned: number
  completedInPeriod: number
  onTimeInPeriod: number
  dueInPeriod: number
  completionRate: number
  onTimeRate: number
}

/** Per-member workload; `periodDays` looks back for performance (e.g. 15 days for a review). */
export function teamLoad(state: WorkspaceState, tasks: Task[], periodDays = 15, now = new Date()): MemberLoad[] {
  const today = startOfDay(now).getTime()
  const from = today - periodDays * DAY
  return state.users
    .filter((u) => u.org === 'atom')
    .map((u) => {
      const mine = tasks.filter((t) => t.assigneeId === u.id)
      const open = mine.filter((t) => !isComplete(t) && t.status !== 'on_hold')
      const due = (t: Task) => new Date(t.dueAt).getTime()
      const doneInPeriod = mine.filter((t) => {
        const c = completedAt(t)
        return c && new Date(c).getTime() >= from
      })
      const dueInPeriod = mine.filter((t) => due(t) >= from && due(t) < today + DAY)
      const onTime = doneInPeriod.filter((t) => new Date(completedAt(t)!).getTime() <= due(t))
      const openSubtasks = tasks.reduce((n, t) => n + t.subtasks.filter((s) => s.assigneeId === u.id && !s.done).length, 0)
      return {
        userId: u.id,
        open: open.length,
        overdue: open.filter((t) => due(t) < today).length,
        dueToday: open.filter((t) => due(t) >= today && due(t) < today + DAY).length,
        dueWeek: open.filter((t) => due(t) >= today && due(t) < today + 7 * DAY).length,
        due15: open.filter((t) => due(t) >= today && due(t) < today + 15 * DAY).length,
        openSubtasks,
        hoursPlanned: Math.round(open.reduce((h, t) => h + Math.max(0, (t.estimateHours ?? 0) - (t.loggedHours ?? 0)), 0) * 10) / 10,
        completedInPeriod: doneInPeriod.length,
        onTimeInPeriod: onTime.length,
        dueInPeriod: dueInPeriod.length,
        completionRate: dueInPeriod.length ? Math.round((dueInPeriod.filter(isComplete).length / dueInPeriod.length) * 100) : 100,
        onTimeRate: doneInPeriod.length ? Math.round((onTime.length / doneInPeriod.length) * 100) : 100,
      }
    })
}

/** Whoever has the fewest open hours next week: the "who's free?" answer. */
export function freestMember(loads: MemberLoad[], exclude: string[] = []): MemberLoad | undefined {
  return [...loads].filter((l) => !exclude.includes(l.userId)).sort((a, b) => a.hoursPlanned - b.hoursPlanned || a.open - b.open)[0]
}
