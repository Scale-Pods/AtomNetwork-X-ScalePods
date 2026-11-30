import type {
  Activity,
  ApprovalStatus,
  Category,
  Comment,
  FileRef,
  Priority,
  Project,
  Role,
  Status,
  Task,
  Version,
  WorkspaceState,
} from './types'

// ─── Status vocabulary ─────────────────────────────────────────────────────

export const STATUS_ORDER: Status[] = [
  'brief_received',
  'assigned',
  'in_progress',
  'internal_review',
  'client_review',
  'revision_required',
  'approved',
  'delivered',
  'on_hold',
]

export type Tone = 'slate' | 'blue' | 'indigo' | 'violet' | 'amber' | 'emerald' | 'teal' | 'gray' | 'rose'

export const STATUS_META: Record<Status, { label: string; tone: Tone }> = {
  brief_received: { label: 'Brief Received', tone: 'slate' },
  assigned: { label: 'Assigned', tone: 'slate' },
  in_progress: { label: 'In Progress', tone: 'blue' },
  internal_review: { label: 'Internal Review', tone: 'indigo' },
  client_review: { label: 'Client Review', tone: 'violet' },
  revision_required: { label: 'Revision Required', tone: 'rose' },
  approved: { label: 'Approved', tone: 'emerald' },
  delivered: { label: 'Delivered', tone: 'teal' },
  on_hold: { label: 'On Hold', tone: 'gray' },
}

/** Fix #3 — the client never sees Atom's 9 internal stages, only 5 plain ones (+ on hold). */
export type ClientStage = 'production' | 'awaiting_review' | 'changes' | 'approved' | 'delivered' | 'on_hold'

export const CLIENT_STAGE_ORDER: ClientStage[] = ['production', 'awaiting_review', 'changes', 'approved', 'delivered']

export const CLIENT_STAGE_META: Record<ClientStage, { label: string; tone: Tone; hint: string }> = {
  production: { label: 'In production', tone: 'slate', hint: 'Atom is working on it' },
  awaiting_review: { label: 'Awaiting your review', tone: 'violet', hint: 'Ready for your feedback or approval' },
  changes: { label: 'Changes in progress', tone: 'rose', hint: 'Atom is applying your feedback' },
  approved: { label: 'Approved', tone: 'emerald', hint: 'Final files being prepared' },
  delivered: { label: 'Delivered', tone: 'teal', hint: 'Final files available to download' },
  on_hold: { label: 'On hold', tone: 'gray', hint: 'Paused' },
}

export function clientStage(status: Status): ClientStage {
  switch (status) {
    case 'client_review':
      return 'awaiting_review'
    case 'revision_required':
      return 'changes'
    case 'approved':
      return 'approved'
    case 'delivered':
      return 'delivered'
    case 'on_hold':
      return 'on_hold'
    default:
      return 'production'
  }
}

export const APPROVAL_META: Record<ApprovalStatus, { label: string; tone: Tone }> = {
  awaiting_submission: { label: 'Awaiting Submission', tone: 'slate' },
  awaiting_client_review: { label: 'Awaiting Client Review', tone: 'violet' },
  revision_requested: { label: 'Revision Requested', tone: 'rose' },
  approved: { label: 'Approved', tone: 'emerald' },
}

export const PRIORITY_META: Record<Priority, { label: string; tone: Tone }> = {
  low: { label: 'Low', tone: 'gray' },
  medium: { label: 'Medium', tone: 'slate' },
  high: { label: 'High', tone: 'amber' },
  urgent: { label: 'Urgent', tone: 'rose' },
}

export const CATEGORIES: Category[] = [
  'App Assets',
  'Banners',
  'Social Media Creatives',
  'Social Videos',
  'In-app Videos',
  'Performance Marketing Assets',
  'Other',
]

export const SOURCE_LABEL = {
  portal: 'Client portal',
  email: 'Email',
  whatsapp: 'WhatsApp',
  meeting: 'Meeting / call',
} as const

// ─── Ball-in-court ─────────────────────────────────────────────────────────

export type Court = 'atom' | 'client' | 'none'

export function court(task: Task): Court {
  if (task.status === 'client_review') return 'client'
  if (task.status === 'delivered' || task.status === 'on_hold') return 'none'
  return 'atom'
}

// ─── Derived values ────────────────────────────────────────────────────────

export function latestVersion(task: Task): Version | undefined {
  return task.versions[task.versions.length - 1]
}

/** Versions the client is allowed to see: only those released for client review. */
export function clientVisibleVersions(task: Task): Version[] {
  return task.versions.filter((v) => !!v.sentToClientAt)
}

export function visibleVersions(task: Task, role: Role): Version[] {
  return role === 'client' ? clientVisibleVersions(task) : task.versions
}

/** Number of times the client sent the creative back. */
export function revisionRounds(state: WorkspaceState, taskId: string): number {
  return state.approvals.filter((a) => a.taskId === taskId && a.action === 'changes_requested').length
}

export function isOverdue(task: Task, now = new Date()): boolean {
  if (task.status === 'delivered' || task.status === 'approved') return false
  return new Date(task.dueAt).getTime() < startOfDay(now).getTime()
}

export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

// ─── Visibility (role-based UI for the prototype) ──────────────────────────

export function projectVisible(project: Project, role: Role, clientId: string): boolean {
  if (role === 'atom') return true
  return project.clientId === clientId && project.sharedWithClient
}

export function visibleProjects(state: WorkspaceState, role: Role, clientId: string): Project[] {
  return state.projects.filter((p) => projectVisible(p, role, clientId))
}

export function visibleTasks(state: WorkspaceState, role: Role, clientId: string): Task[] {
  const ids = new Set(visibleProjects(state, role, clientId).map((p) => p.id))
  return state.tasks.filter((t) => ids.has(t.projectId))
}

export function visibleComments(state: WorkspaceState, taskId: string, role: Role): Comment[] {
  return state.comments.filter((c) => c.taskId === taskId && (role === 'atom' || !c.internal))
}

export function visibleActivity(state: WorkspaceState, taskId: string | null, role: Role): Activity[] {
  const list = state.activity.filter(
    (a) => (taskId === null || a.taskId === taskId) && (role === 'atom' || a.visibility === 'all'),
  )
  if (role === 'atom') return list
  // How Atom logged a brief (WhatsApp, email, meeting) is internal bookkeeping.
  return list.map((a) => (/^Brief (received \(logged|logged \(received)/.test(a.message) ? { ...a, message: 'Brief received' } : a))
}

export function visibleFiles(state: WorkspaceState, task: Task, role: Role): FileRef[] {
  const files = state.files.filter((f) => f.taskId === task.id)
  if (role === 'atom') return files
  const released = new Set(clientVisibleVersions(task).map((v) => v.number))
  // Files attached to internal notes stay internal, like the note itself.
  const internal = new Set(state.comments.filter((c) => c.taskId === task.id && c.internal).flatMap((c) => c.fileIds ?? []))
  return files.filter((f) => !internal.has(f.id) && (f.kind !== 'creative' || (f.versionNumber !== undefined && released.has(f.versionNumber))))
}

// ─── Transition rules ──────────────────────────────────────────────────────

export interface Check {
  ok: boolean
  reason?: string
}

const ok: Check = { ok: true }
const no = (reason: string): Check => ({ ok: false, reason })

/**
 * Manual status moves (drag-and-drop / dropdown). Gated steps — approval, revision
 * requests and delivery — must go through their dedicated actions so the record stays honest.
 */
export function canMoveTo(task: Task, to: Status, role: Role): Check {
  if (role !== 'atom') return no('Only Atom can move creatives between stages.')
  if (task.status === to) return no('Already in this stage.')
  if (task.status === 'delivered') return no('Delivered creatives are closed.')
  if (task.status === 'on_hold' && to === task.heldFrom) return ok
  const hasVersion = task.versions.length > 0
  switch (to) {
    case 'brief_received':
      return task.versions.length ? no('This creative already has submitted work.') : ok
    case 'assigned':
      if (!task.assigneeId) return no('Assign a team member first.')
      return task.versions.length ? no('This creative already has submitted work.') : ok
    case 'in_progress':
      if (!task.assigneeId) return no('Assign a team member before starting work.')
      if (task.status === 'client_review') return no('The client is reviewing this creative. Wait for their decision.')
      if (task.status === 'approved') return no('This creative is already approved.')
      return ok
    case 'internal_review':
      return hasVersion && latestVersion(task)!.status === 'internal_review'
        ? ok
        : no('Upload a creative version first. Uploading moves it to Internal Review.')
    case 'client_review':
      return latestVersion(task)?.status === 'internal_review'
        ? ok
        : no('Only a version that has passed internal review can be sent to the client.')
    case 'revision_required':
      return no('Revision requests come from the client. They record their feedback in Client View.')
    case 'approved':
      return no('Only the client can approve a creative.')
    case 'delivered':
      return task.status === 'approved' ? ok : no('A creative can only be delivered after client approval.')
    case 'on_hold':
      return ok
  }
}

export function stageLabel(status: Status, role: Role): string {
  return role === 'client' ? CLIENT_STAGE_META[clientStage(status)].label : STATUS_META[status].label
}
