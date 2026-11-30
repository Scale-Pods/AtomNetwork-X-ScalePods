// Workflow actions. Each one is a pure function: (state, input, actor) → new state.
// They validate the move, update the task, and append the activity / approval / notification
// records. In the Supabase phase each of these becomes one RPC (Postgres function) with the
// same name and the same checks, enforced server-side by row-level security.

import type {
  ApprovalAction,
  BriefDraft,
  BriefInput,
  FileRef,
  Role,
  Status,
  Task,
  User,
  WorkspaceState,
} from './types'
import { STATUS_META, canMoveTo, latestVersion } from './workflow'

export class WorkflowError extends Error {}

export interface Actor {
  user: User
  role: Role
}

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`
const nowIso = () => new Date().toISOString()

function requireTask(state: WorkspaceState, taskId: string): Task {
  const t = state.tasks.find((x) => x.id === taskId)
  if (!t) throw new WorkflowError('Creative not found.')
  return t
}

function requireAtom(actor: Actor, what: string) {
  if (actor.role !== 'atom') throw new WorkflowError(`Only Atom team members can ${what}.`)
}

function requireClient(actor: Actor, what: string) {
  if (actor.role !== 'client') throw new WorkflowError(`Only the client can ${what}.`)
}

function patchTask(state: WorkspaceState, taskId: string, patch: Partial<Task>): WorkspaceState {
  return {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, ...patch, updatedAt: nowIso() } : t)),
  }
}

function log(
  state: WorkspaceState,
  taskId: string,
  actor: Actor,
  message: string,
  visibility: 'all' | 'atom' = 'all',
): WorkspaceState {
  return {
    ...state,
    activity: [{ id: uid('act'), taskId, userId: actor.user.id, at: nowIso(), message, visibility }, ...state.activity],
  }
}

function notify(state: WorkspaceState, audience: Role, taskId: string, message: string): WorkspaceState {
  return {
    ...state,
    notifications: [{ id: uid('ntf'), audience, taskId, message, at: nowIso(), read: false }, ...state.notifications],
  }
}

function approval(
  state: WorkspaceState,
  taskId: string,
  versionNumber: number,
  action: ApprovalAction,
  actor: Actor,
  note?: string,
): WorkspaceState {
  return {
    ...state,
    approvals: [
      { id: uid('apv'), taskId, versionNumber, action, userId: actor.user.id, at: nowIso(), note },
      ...state.approvals,
    ],
  }
}

function userName(state: WorkspaceState, id?: string) {
  return state.users.find((u) => u.id === id)?.name ?? 'Unassigned'
}

function nextCode(state: WorkspaceState, projectId: string): string {
  const project = state.projects.find((p) => p.id === projectId)
  const client = state.clients.find((c) => c.id === project?.clientId)
  const prefix = client?.shortCode ?? 'CR'
  const nums = state.tasks
    .filter((t) => t.code.startsWith(prefix + '-'))
    .map((t) => parseInt(t.code.split('-')[1], 10))
    .filter((n) => !Number.isNaN(n))
  return `${prefix}-${(nums.length ? Math.max(...nums) : 100) + 1}`
}

// ─── Briefs ────────────────────────────────────────────────────────────────

export function validateBrief(input: BriefInput, role: Role): string | null {
  if (!input.projectId) return 'Choose a client project.'
  if (!input.title.trim()) return 'Give the creative a title.'
  if (!input.description.trim()) return 'Add a short brief description.'
  if (!input.dueAt) return 'Set an expected submission date.'
  if (input.receivedAt && input.dueAt && input.dueAt < input.receivedAt.slice(0, 10))
    return 'The submission date cannot be before the date received.'
  if (role === 'client' && input.assigneeId) return 'Clients cannot assign work to Atom team members.'
  return null
}

export function createBrief(
  state: WorkspaceState,
  input: BriefInput,
  attachments: FileRef[],
  actor: Actor,
): { state: WorkspaceState; taskId: string } {
  const err = validateBrief(input, actor.role)
  if (err) throw new WorkflowError(err)
  const id = uid('tsk')
  const at = nowIso()
  const isClient = actor.role === 'client'
  const task: Task = {
    id,
    code: nextCode(state, input.projectId),
    projectId: input.projectId,
    campaign: input.campaign.trim(),
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    instructions: input.instructions.trim(),
    referenceLinks: input.referenceLinks.filter(Boolean),
    assigneeId: isClient ? undefined : input.assigneeId || undefined,
    priority: input.priority,
    // A date-only "received" value of today means "now"; past dates get a mid-morning time.
    receivedAt:
      !input.receivedAt || input.receivedAt === at.slice(0, 10) || new Date(input.receivedAt + 'T10:00:00') > new Date()
        ? at
        : new Date(input.receivedAt + 'T10:00:00').toISOString(),
    dueAt: new Date(input.dueAt + 'T18:00:00').toISOString(),
    source: isClient ? 'portal' : input.source,
    internalNotes: isClient ? '' : input.internalNotes.trim(),
    status: 'brief_received',
    approvalStatus: 'awaiting_submission',
    versions: [],
    createdBy: actor.user.id,
    createdAt: at,
    updatedAt: at,
    lastSeen: {},
  }
  let s: WorkspaceState = {
    ...state,
    tasks: [task, ...state.tasks],
    files: [...attachments.map((f) => ({ ...f, taskId: id, kind: 'reference' as const })), ...state.files],
  }
  s = log(s, id, actor, isClient ? 'Brief submitted through the client portal' : `Brief logged (received via ${input.source})`)
  if (task.assigneeId) s = log(s, id, actor, `Task assigned to ${userName(s, task.assigneeId)}`)
  if (isClient) s = notify(s, 'atom', id, `New brief from the client: ${task.title}`)
  return { state: s, taskId: id }
}

export function saveDraft(state: WorkspaceState, values: BriefInput, actor: Actor, draftId?: string): WorkspaceState {
  const draft: BriefDraft = { id: draftId ?? uid('drf'), savedAt: nowIso(), savedBy: actor.user.id, values }
  return { ...state, drafts: [draft, ...state.drafts.filter((d) => d.id !== draft.id)] }
}

export function deleteDraft(state: WorkspaceState, draftId: string): WorkspaceState {
  return { ...state, drafts: state.drafts.filter((d) => d.id !== draftId) }
}

// ─── Assignment & stage moves ──────────────────────────────────────────────

export function assignTask(state: WorkspaceState, taskId: string, assigneeId: string, actor: Actor): WorkspaceState {
  requireAtom(actor, 'assign creatives')
  const task = requireTask(state, taskId)
  const assignee = state.users.find((u) => u.id === assigneeId)
  if (!assignee || assignee.org !== 'atom') throw new WorkflowError('Creatives can only be assigned to Atom team members.')
  if (task.assigneeId === assigneeId) return state
  const status: Status = task.status === 'brief_received' ? 'assigned' : task.status
  let s = patchTask(state, taskId, { assigneeId, status })
  s = log(s, taskId, actor, `Task assigned to ${assignee.name}`)
  return s
}

export function moveTask(state: WorkspaceState, taskId: string, to: Status, actor: Actor): WorkspaceState {
  const task = requireTask(state, taskId)
  const check = canMoveTo(task, to, actor.role)
  if (!check.ok) throw new WorkflowError(check.reason)
  // Gated steps go through their dedicated actions so approvals are recorded properly.
  if (to === 'client_review') return sendToClient(state, taskId, actor)
  if (to === 'delivered') return markDelivered(state, taskId, actor)
  const patch: Partial<Task> = { status: to }
  if (to === 'on_hold') patch.heldFrom = task.status
  if (task.status === 'on_hold') patch.heldFrom = undefined
  let s = patchTask(state, taskId, patch)
  s = log(
    s,
    taskId,
    actor,
    to === 'on_hold'
      ? 'Put on hold'
      : task.status === 'on_hold'
        ? `Resumed: ${STATUS_META[to].label}`
        : `Moved to ${STATUS_META[to].label}`,
  )
  return s
}

// ─── Versions & internal review ────────────────────────────────────────────

export function uploadVersion(
  state: WorkspaceState,
  taskId: string,
  files: FileRef[],
  note: string,
  addressesFeedbackIds: string[],
  actor: Actor,
): WorkspaceState {
  requireAtom(actor, 'upload creative versions')
  const task = requireTask(state, taskId)
  if (!files.length) throw new WorkflowError('Attach at least one creative file.')
  if (!task.assigneeId) throw new WorkflowError('Assign a team member before uploading work.')
  if (['client_review', 'approved', 'delivered'].includes(task.status))
    throw new WorkflowError(
      task.status === 'client_review'
        ? 'The client is reviewing the current version. Wait for their feedback before uploading a new one.'
        : 'This creative is already approved.',
    )
  const number = task.versions.length + 1
  const at = nowIso()
  const versionFiles = files.map((f) => ({ ...f, taskId, kind: 'creative' as const, versionNumber: number }))
  const version = {
    number,
    fileIds: versionFiles.map((f) => f.id),
    note: note.trim(),
    uploadedBy: actor.user.id,
    uploadedAt: at,
    status: 'internal_review' as const,
    addressesFeedbackIds,
  }
  let s: WorkspaceState = {
    ...state,
    files: [...versionFiles, ...state.files],
    feedback: state.feedback.map((f) =>
      addressesFeedbackIds.includes(f.id) ? { ...f, status: 'addressed', addressedInVersion: number } : f,
    ),
  }
  s = patchTask(s, taskId, {
    versions: [...task.versions, version],
    status: 'internal_review',
    heldFrom: undefined,
  })
  s = log(s, taskId, actor, `Version ${number} uploaded${number === 1 ? ' (first rendition)' : ''}`, 'atom')
  if (addressesFeedbackIds.length)
    s = log(s, taskId, actor, `Version ${number} addresses ${addressesFeedbackIds.length} feedback item(s)`, 'atom')
  return s
}

/** Fix #6 — internal review has an owner: the project lead either sends it to the client or returns it. */
export function returnToDesigner(state: WorkspaceState, taskId: string, note: string, actor: Actor): WorkspaceState {
  requireAtom(actor, 'review work internally')
  const task = requireTask(state, taskId)
  const v = latestVersion(task)
  if (task.status !== 'internal_review' || !v || v.status !== 'internal_review')
    throw new WorkflowError('There is no version waiting for internal review.')
  if (!note.trim()) throw new WorkflowError('Add a note for the designer.')
  let s = patchTask(state, taskId, {
    status: 'in_progress',
    versions: task.versions.map((x) => (x.number === v.number ? { ...x, status: 'returned_internally' } : x)),
  })
  s = { ...s, comments: [...s.comments, { id: uid('cmt'), taskId, authorId: actor.user.id, text: note.trim(), createdAt: nowIso(), internal: true }] }
  s = log(s, taskId, actor, `Version ${v.number} returned to the designer after internal review`, 'atom')
  return s
}

export function sendToClient(state: WorkspaceState, taskId: string, actor: Actor): WorkspaceState {
  requireAtom(actor, 'submit creatives for client review')
  const task = requireTask(state, taskId)
  const v = latestVersion(task)
  if (!v) throw new WorkflowError('Upload a creative before submitting it for review.')
  if (v.status !== 'internal_review') throw new WorkflowError('Only a version in internal review can be sent to the client.')
  const at = nowIso()
  let s = patchTask(state, taskId, {
    status: 'client_review',
    approvalStatus: 'awaiting_client_review',
    versions: task.versions.map((x) =>
      x.number === v.number ? { ...x, status: 'client_review', sentToClientAt: at, sentToClientBy: actor.user.id } : x,
    ),
  })
  s = approval(s, taskId, v.number, 'sent_to_client', actor)
  s = log(s, taskId, actor, `Version ${v.number} sent for client review`)
  s = notify(s, 'client', taskId, `${task.title}: Version ${v.number} is ready for your review`)
  return s
}

// ─── Client decisions ──────────────────────────────────────────────────────

export function requestChanges(
  state: WorkspaceState,
  taskId: string,
  items: string[],
  actor: Actor,
): WorkspaceState {
  requireClient(actor, 'request changes')
  const task = requireTask(state, taskId)
  const v = latestVersion(task)
  if (task.status !== 'client_review' || !v || v.status !== 'client_review')
    throw new WorkflowError('There is no creative awaiting your review on this assignment.')
  const clean = items.map((i) => i.trim()).filter(Boolean)
  if (!clean.length) throw new WorkflowError('Add at least one feedback point so Atom knows what to change.')
  const at = nowIso()
  const newFeedback = clean.map((text) => ({
    id: uid('fbk'),
    taskId,
    versionNumber: v.number,
    authorId: actor.user.id,
    text,
    createdAt: at,
    status: 'open' as const,
  }))
  let s: WorkspaceState = { ...state, feedback: [...state.feedback, ...newFeedback] }
  s = patchTask(s, taskId, {
    status: 'revision_required',
    approvalStatus: 'revision_requested',
    versions: task.versions.map((x) => (x.number === v.number ? { ...x, status: 'changes_requested' } : x)),
  })
  s = approval(s, taskId, v.number, 'changes_requested', actor, clean.join(' · '))
  s = log(s, taskId, actor, `Client feedback received on Version ${v.number} (${clean.length} point${clean.length > 1 ? 's' : ''})`)
  s = log(s, taskId, actor, 'Revision requested')
  s = notify(s, 'atom', taskId, `${task.title}: client requested changes on Version ${v.number}`)
  return s
}

export function approveCreative(state: WorkspaceState, taskId: string, actor: Actor): WorkspaceState {
  requireClient(actor, 'approve creatives')
  const task = requireTask(state, taskId)
  const v = latestVersion(task)
  if (task.status !== 'client_review' || !v || v.status !== 'client_review')
    throw new WorkflowError('A creative can only be approved after it has been submitted for client review.')
  const at = nowIso()
  let s: WorkspaceState = {
    ...state,
    feedback: state.feedback.map((f) => (f.taskId === taskId && f.status === 'addressed' ? { ...f, status: 'resolved' } : f)),
  }
  s = patchTask(s, taskId, {
    status: 'approved',
    approvalStatus: 'approved',
    approvedBy: actor.user.id,
    approvedAt: at,
    versions: task.versions.map((x) => (x.number === v.number ? { ...x, status: 'approved' } : x)),
  })
  s = approval(s, taskId, v.number, 'approved', actor)
  s = log(s, taskId, actor, `Client approved Version ${v.number}`)
  s = notify(s, 'atom', taskId, `${task.title}: Version ${v.number} approved by ${actor.user.name}`)
  return s
}

// ─── Delivery ──────────────────────────────────────────────────────────────

export function markDelivered(state: WorkspaceState, taskId: string, actor: Actor): WorkspaceState {
  requireAtom(actor, 'deliver creatives')
  const task = requireTask(state, taskId)
  if (task.status !== 'approved' || task.approvalStatus !== 'approved')
    throw new WorkflowError('A task cannot be marked delivered before client approval.')
  const v = latestVersion(task)!
  const at = nowIso()
  // The approved version's files become the final deliverables.
  let s: WorkspaceState = {
    ...state,
    files: state.files.map((f) =>
      f.taskId === taskId && f.kind === 'creative' && f.versionNumber === v.number ? { ...f, kind: 'final' } : f,
    ),
  }
  s = patchTask(s, taskId, { status: 'delivered', deliveredAt: at, deliveredBy: actor.user.id })
  s = approval(s, taskId, v.number, 'delivered', actor)
  s = log(s, taskId, actor, `Final delivery completed: Version ${v.number} files released`)
  s = notify(s, 'client', taskId, `${task.title}: final files are ready to download`)
  return s
}

// ─── Conversation & files ──────────────────────────────────────────────────

export function addComment(
  state: WorkspaceState,
  taskId: string,
  text: string,
  internal: boolean,
  actor: Actor,
): WorkspaceState {
  requireTask(state, taskId)
  if (!text.trim()) throw new WorkflowError('Write a message first.')
  if (internal && actor.role !== 'atom') throw new WorkflowError('Only Atom can post internal notes.')
  const task = requireTask(state, taskId)
  let s: WorkspaceState = {
    ...state,
    comments: [...state.comments, { id: uid('cmt'), taskId, authorId: actor.user.id, text: text.trim(), createdAt: nowIso(), internal }],
  }
  s = patchTask(s, taskId, { lastSeen: { ...task.lastSeen, [actor.role]: nowIso() } })
  if (!internal) s = notify(s, actor.role === 'atom' ? 'client' : 'atom', taskId, `${actor.user.name} commented on ${task.title}`)
  return s
}

export function addReferenceFiles(state: WorkspaceState, taskId: string, files: FileRef[], actor: Actor): WorkspaceState {
  requireTask(state, taskId)
  if (!files.length) return state
  let s: WorkspaceState = { ...state, files: [...files.map((f) => ({ ...f, taskId, kind: 'reference' as const })), ...state.files] }
  s = patchTask(s, taskId, {})
  s = log(s, taskId, actor, `${files.length} reference file${files.length > 1 ? 's' : ''} added`)
  return s
}

export function markConversationSeen(state: WorkspaceState, taskId: string, role: Role): WorkspaceState {
  return {
    ...state,
    tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, lastSeen: { ...t.lastSeen, [role]: nowIso() } } : t)),
  }
}

export function markNotificationsRead(state: WorkspaceState, role: Role, taskId?: string): WorkspaceState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.audience === role && (!taskId || n.taskId === taskId) ? { ...n, read: true } : n,
    ),
  }
}

export const newFileId = () => uid('fil')
