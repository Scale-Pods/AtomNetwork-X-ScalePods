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
  RuleTrigger,
  Status,
  Subtask,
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
    startAt: at,
    subtasks: [],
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
  s = runRules(s, 'version_uploaded', taskId, actor)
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

export interface FeedbackItem {
  text: string
  /** Screenshots / files illustrating this point. */
  files?: FileRef[]
}

export function requestChanges(
  state: WorkspaceState,
  taskId: string,
  items: (string | FeedbackItem)[],
  actor: Actor,
): WorkspaceState {
  requireClient(actor, 'request changes')
  const task = requireTask(state, taskId)
  const v = latestVersion(task)
  if (task.status !== 'client_review' || !v || v.status !== 'client_review')
    throw new WorkflowError('There is no creative awaiting your review on this assignment.')
  const points = items
    .map((i) => (typeof i === 'string' ? { text: i, files: [] } : { text: i.text, files: i.files ?? [] }))
    .map((i) => ({ ...i, text: i.text.trim() }))
    .filter((i) => i.text || i.files.length)
    .map((i) => ({ ...i, text: i.text || 'See attached screenshot.' }))
  const clean = points.map((p) => p.text)
  if (!clean.length) throw new WorkflowError('Add at least one feedback point so Atom knows what to change.')
  const at = nowIso()
  const attached = points.flatMap((p) => p.files.map((f) => ({ ...f, taskId, kind: 'attachment' as const })))
  const newFeedback = points.map((p) => ({
    id: uid('fbk'),
    taskId,
    versionNumber: v.number,
    authorId: actor.user.id,
    text: p.text,
    createdAt: at,
    status: 'open' as const,
    fileIds: p.files.length ? p.files.map((f) => f.id) : undefined,
  }))
  let s: WorkspaceState = { ...state, feedback: [...state.feedback, ...newFeedback], files: [...attached, ...state.files] }
  s = patchTask(s, taskId, {
    status: 'revision_required',
    approvalStatus: 'revision_requested',
    versions: task.versions.map((x) => (x.number === v.number ? { ...x, status: 'changes_requested' } : x)),
  })
  s = approval(s, taskId, v.number, 'changes_requested', actor, clean.join(' · '))
  s = log(s, taskId, actor, `Client feedback received on Version ${v.number} (${clean.length} point${clean.length > 1 ? 's' : ''})`)
  s = log(s, taskId, actor, 'Revision requested')
  s = notify(s, 'atom', taskId, `${task.title}: client requested changes on Version ${v.number}`)
  s = runRules(s, 'changes_requested', taskId, actor, { points: clean, version: v.number })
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
  s = runRules(s, 'client_approved', taskId, actor)
  return s
}

// ─── Delivery ──────────────────────────────────────────────────────────────

export function markDelivered(state: WorkspaceState, taskId: string, actor: Actor, viaRule = false): WorkspaceState {
  if (!viaRule) requireAtom(actor, 'deliver creatives')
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
  attachments: FileRef[] = [],
): WorkspaceState {
  requireTask(state, taskId)
  if (!text.trim() && !attachments.length) throw new WorkflowError('Write a message or attach a file first.')
  if (internal && actor.role !== 'atom') throw new WorkflowError('Only Atom can post internal notes.')
  const task = requireTask(state, taskId)
  const files = attachments.map((f) => ({ ...f, taskId, kind: 'attachment' as const }))
  let s: WorkspaceState = {
    ...state,
    files: [...files, ...state.files],
    comments: [
      ...state.comments,
      { id: uid('cmt'), taskId, authorId: actor.user.id, text: text.trim(), createdAt: nowIso(), internal, fileIds: files.length ? files.map((f) => f.id) : undefined },
    ],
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

// ─── Subtasks & time (Atom working detail, never shown to the client) ─────

function patchSubtasks(state: WorkspaceState, task: Task, subtasks: Subtask[]): WorkspaceState {
  return patchTask(state, task.id, { subtasks })
}

export function addSubtask(
  state: WorkspaceState,
  taskId: string,
  input: { title: string; parentId?: string; assigneeId?: string; dueAt?: string },
  actor: Actor,
): WorkspaceState {
  requireAtom(actor, 'manage subtasks')
  const task = requireTask(state, taskId)
  const title = input.title.trim()
  if (!title) throw new WorkflowError('Give the subtask a name.')
  const sub: Subtask = { id: uid('sub'), title, parentId: input.parentId, assigneeId: input.assigneeId || undefined, dueAt: input.dueAt, done: false }
  // Insert after the parent's last descendant so the tree reads top to bottom.
  const list = [...task.subtasks]
  let idx = list.length
  if (input.parentId) {
    const ids = new Set([input.parentId])
    list.forEach((s, i) => {
      if (s.parentId && ids.has(s.parentId)) ids.add(s.id)
      if (ids.has(s.id)) idx = i + 1
    })
  }
  list.splice(idx, 0, sub)
  let s = patchSubtasks(state, task, list)
  s = log(s, taskId, actor, `Subtask added: ${title}`, 'atom')
  return s
}

export function updateSubtask(state: WorkspaceState, taskId: string, subId: string, patch: Partial<Pick<Subtask, 'title' | 'assigneeId' | 'dueAt'>>, actor: Actor): WorkspaceState {
  requireAtom(actor, 'manage subtasks')
  const task = requireTask(state, taskId)
  return patchSubtasks(state, task, task.subtasks.map((x) => (x.id === subId ? { ...x, ...patch } : x)))
}

export function toggleSubtask(state: WorkspaceState, taskId: string, subId: string, actor: Actor): WorkspaceState {
  requireAtom(actor, 'manage subtasks')
  const task = requireTask(state, taskId)
  const target = task.subtasks.find((x) => x.id === subId)
  if (!target) throw new WorkflowError('Subtask not found.')
  const done = !target.done
  // Completing a parent completes its children; reopening a child reopens its parents.
  const descendants = new Set<string>([subId])
  task.subtasks.forEach((x) => x.parentId && descendants.has(x.parentId) && descendants.add(x.id))
  const ancestors = new Set<string>()
  let p = target.parentId
  while (p) {
    ancestors.add(p)
    p = task.subtasks.find((x) => x.id === p)?.parentId
  }
  const at = nowIso()
  const next = task.subtasks.map((x) =>
    descendants.has(x.id) && done ? { ...x, done: true, doneAt: x.doneAt ?? at } : x.id === subId || (!done && ancestors.has(x.id)) ? { ...x, done, doneAt: done ? at : undefined } : x,
  )
  let s = patchSubtasks(state, task, next)
  if (done) s = log(s, taskId, actor, `Subtask completed: ${target.title}`, 'atom')
  if (done && next.length && next.every((x) => x.done)) s = runRules(s, 'subtasks_done', taskId, actor)
  return s
}

export function deleteSubtask(state: WorkspaceState, taskId: string, subId: string, actor: Actor): WorkspaceState {
  requireAtom(actor, 'manage subtasks')
  const task = requireTask(state, taskId)
  const gone = new Set<string>([subId])
  task.subtasks.forEach((x) => x.parentId && gone.has(x.parentId) && gone.add(x.id))
  return patchSubtasks(state, task, task.subtasks.filter((x) => !gone.has(x.id)))
}

export function logTime(state: WorkspaceState, taskId: string, hours: number, actor: Actor): WorkspaceState {
  requireAtom(actor, 'log time')
  const task = requireTask(state, taskId)
  if (!(hours > 0)) throw new WorkflowError('Enter the hours spent.')
  let s = patchTask(state, taskId, { loggedHours: Math.round(((task.loggedHours ?? 0) + hours) * 10) / 10 })
  s = log(s, taskId, actor, `${hours} h logged`, 'atom')
  return s
}

export function setEstimate(state: WorkspaceState, taskId: string, hours: number, actor: Actor): WorkspaceState {
  requireAtom(actor, 'plan effort')
  return patchTask(state, taskId, { estimateHours: Math.max(0, hours) })
}

// ─── Automations ───────────────────────────────────────────────────────────

export function setRuleEnabled(state: WorkspaceState, ruleId: string, enabled: boolean, actor: Actor): WorkspaceState {
  requireAtom(actor, 'change automations')
  return { ...state, rules: state.rules.map((r) => (r.id === ruleId ? { ...r, enabled } : r)) }
}

/** Runs every enabled, live rule for a trigger. Each rule logs what it did as "Automation". */
function runRules(state: WorkspaceState, trigger: RuleTrigger, taskId: string, actor: Actor, ctx: { points?: string[]; version?: number } = {}): WorkspaceState {
  let s = state
  for (const rule of state.rules.filter((r) => r.trigger === trigger && r.enabled && r.live)) {
    const task = requireTask(s, taskId)
    const lead = s.users.find((u) => u.org === 'atom')!
    const bot: Actor = { user: { ...lead, name: 'Automation' }, role: 'atom' }
    let ran = true
    switch (rule.id) {
      case 'r_feedback_subtask': {
        const due = new Date(Date.now() + 2 * 86_400_000).toISOString()
        const parent: Subtask = { id: uid('sub'), title: `Apply client feedback (V${ctx.version ?? '?'})`, assigneeId: task.assigneeId, dueAt: due, done: false }
        const kids: Subtask[] = (ctx.points ?? []).map((p) => ({ id: uid('sub'), title: p.length > 70 ? p.slice(0, 67) + '…' : p, assigneeId: task.assigneeId, dueAt: due, done: false, parentId: parent.id }))
        s = patchTask(s, taskId, { subtasks: [...task.subtasks, parent, ...kids] })
        s = log(s, taskId, bot, `Automation: feedback turned into ${kids.length} to-do${kids.length === 1 ? '' : 's'} for ${userName(s, task.assigneeId)}`, 'atom')
        break
      }
      case 'r_approved_close': {
        const at = nowIso()
        const open = task.subtasks.filter((x) => !x.done).length
        s = patchTask(s, taskId, { subtasks: task.subtasks.map((x) => (x.done ? x : { ...x, done: true, doneAt: at })) })
        s = log(s, taskId, bot, `Automation: checklist closed${open ? ` (${open} open subtask${open === 1 ? '' : 's'} ticked)` : ''}; ready to deliver`, 'atom')
        break
      }
      case 'r_auto_deliver':
        if (task.status === 'approved') s = markDelivered(s, taskId, bot, true)
        else ran = false
        break
      case 'r_version_review':
        s = notify(s, 'atom', taskId, `${task.title}: Version ${task.versions.length} is waiting for internal review`)
        break
      case 'r_subtasks_done':
        s = notify(s, 'atom', taskId, `${task.title}: every subtask is done. Upload the version for review.`)
        s = log(s, taskId, bot, 'Automation: all subtasks complete, owner reminded to upload the version', 'atom')
        break
      default:
        ran = false
    }
    if (ran) s = { ...s, rules: s.rules.map((r) => (r.id === rule.id ? { ...r, runs: r.runs + 1, lastRunAt: nowIso() } : r)) }
  }
  void actor
  return s
}
