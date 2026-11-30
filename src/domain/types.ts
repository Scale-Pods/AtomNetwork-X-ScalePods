// Domain model for the Creative Operations Workspace.
// Every shape here maps 1:1 to a future Supabase table (see README → "Moving to Supabase").

export type Role = 'atom' | 'client'

export type Org = 'atom' | 'client'

export interface User {
  id: string
  name: string
  title: string
  org: Org
  /** Only set for client users — which client account they belong to. */
  clientId?: string
  color: string
}

export interface Client {
  id: string
  name: string
  shortCode: string
  industry: string
  /** Demo-only label so nobody mistakes a seed client for a real organisation. ScalePods (sample work) is real. */
  fictional: boolean
}

export interface Project {
  id: string
  clientId: string
  name: string
  description: string
  /** Client users only see projects that are shared with them. */
  sharedWithClient: boolean
  /** Project brief shown on the project Overview. */
  brief?: string
  goals?: string[]
  ownerId?: string
}

export type Status =
  | 'brief_received'
  | 'assigned'
  | 'in_progress'
  | 'internal_review'
  | 'client_review'
  | 'revision_required'
  | 'approved'
  | 'delivered'
  | 'on_hold'

export type ApprovalStatus =
  | 'awaiting_submission'
  | 'awaiting_client_review'
  | 'revision_requested'
  | 'approved'

export type Category =
  | 'App Assets'
  | 'Banners'
  | 'Social Media Creatives'
  | 'Social Videos'
  | 'In-app Videos'
  | 'Performance Marketing Assets'
  | 'Other'

export type Priority = 'low' | 'medium' | 'high' | 'urgent'

/** Where the brief originally arrived — lets Atom log WhatsApp/email briefs during the transition. */
export type BriefSource = 'portal' | 'email' | 'whatsapp' | 'meeting'

/** attachment = a file or pasted screenshot shared in the conversation or with feedback. */
export type FileKind = 'reference' | 'creative' | 'final' | 'attachment'

export interface FileRef {
  id: string
  taskId: string
  name: string
  mime: string
  size: number
  kind: FileKind
  versionNumber?: number
  uploadedBy: string
  uploadedAt: string
  /** Generated demo asset key (rendered at runtime, never stored as bytes). */
  seedAsset?: string
  /** Static file shipped with the app (path under public/), e.g. real sample creatives. */
  src?: string
  /** Key of an uploaded blob in IndexedDB. */
  blobKey?: string
}

export type VersionStatus =
  | 'internal_review'
  | 'returned_internally'
  | 'client_review'
  | 'changes_requested'
  | 'approved'

export interface Version {
  number: number
  fileIds: string[]
  note: string
  uploadedBy: string
  uploadedAt: string
  status: VersionStatus
  /** Feedback items this version claims to address. */
  addressesFeedbackIds: string[]
  /** Set when the version was released to the client. Unreleased versions stay internal. */
  sentToClientAt?: string
  sentToClientBy?: string
}

export type FeedbackStatus = 'open' | 'addressed' | 'resolved'

export interface Feedback {
  id: string
  taskId: string
  /** The version (revision round) the feedback was given on. */
  versionNumber: number
  authorId: string
  text: string
  createdAt: string
  status: FeedbackStatus
  addressedInVersion?: number
  /** Screenshots or files that illustrate the point (e.g. a marked-up crop). */
  fileIds?: string[]
}

export interface Comment {
  id: string
  taskId: string
  authorId: string
  text: string
  createdAt: string
  /** Internal notes are never shown in Client View. */
  internal: boolean
  fileIds?: string[]
}

/** A unit of work under a creative. `parentId` nests subtasks into a tree (task → subtask → subtask). */
export interface Subtask {
  id: string
  title: string
  assigneeId?: string
  dueAt?: string
  done: boolean
  doneAt?: string
  parentId?: string
}

export type RuleTrigger = 'client_approved' | 'changes_requested' | 'version_uploaded' | 'subtasks_done' | 'overdue'

/** Workspace automation ("when X happens, do Y"). Rules marked `live` really run in the prototype. */
export interface AutomationRule {
  id: string
  name: string
  trigger: RuleTrigger
  action: string
  enabled: boolean
  live: boolean
  runs: number
  lastRunAt?: string
}

export type ApprovalAction =
  | 'sent_to_client'
  | 'changes_requested'
  | 'approved'
  | 'delivered'

export interface ApprovalEvent {
  id: string
  taskId: string
  versionNumber: number
  action: ApprovalAction
  userId: string
  at: string
  note?: string
}

export interface Activity {
  id: string
  taskId: string
  userId: string
  at: string
  message: string
  /** 'atom' entries are internal-only (e.g. internal review returns). */
  visibility: 'all' | 'atom'
}

export interface Notification {
  id: string
  audience: Role
  taskId: string
  message: string
  at: string
  read: boolean
}

export interface Task {
  id: string
  code: string
  projectId: string
  campaign: string
  title: string
  category: Category
  description: string
  instructions: string
  referenceLinks: string[]
  assigneeId?: string
  priority: Priority
  receivedAt: string
  /** Planned start (drives the Timeline / Gantt bar). */
  startAt: string
  dueAt: string
  source: BriefSource
  internalNotes: string
  status: Status
  subtasks: Subtask[]
  /** Planned effort and time logged, in hours (Atom-only). */
  estimateHours?: number
  loggedHours?: number
  /** Remembered so a task can come back off hold to where it was. */
  heldFrom?: Status
  approvalStatus: ApprovalStatus
  versions: Version[]
  createdBy: string
  createdAt: string
  updatedAt: string
  approvedBy?: string
  approvedAt?: string
  deliveredBy?: string
  deliveredAt?: string
  /** Per-role timestamp of when the conversation was last opened (drives the unread dot). */
  lastSeen: Partial<Record<Role, string>>
}

export interface BriefDraft {
  id: string
  savedAt: string
  savedBy: string
  values: BriefInput
}

export interface BriefInput {
  projectId: string
  campaign: string
  title: string
  category: Category
  description: string
  instructions: string
  referenceLinks: string[]
  assigneeId?: string
  priority: Priority
  receivedAt: string
  dueAt: string
  source: BriefSource
  internalNotes: string
}

export interface WorkspaceState {
  schema: number
  seededAt: string
  workspaceName: string
  users: User[]
  clients: Client[]
  projects: Project[]
  tasks: Task[]
  files: FileRef[]
  feedback: Feedback[]
  comments: Comment[]
  approvals: ApprovalEvent[]
  activity: Activity[]
  notifications: Notification[]
  drafts: BriefDraft[]
  rules: AutomationRule[]
}
