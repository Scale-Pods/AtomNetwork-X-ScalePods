import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Activity as ActivityIcon,
  ArrowLeft,
  CircleCheck,
  ClipboardList,
  Clock,
  Download,
  EyeOff,
  FileStack,
  FolderOpen,
  GitBranch,
  ListChecks,
  MessageSquare,
  PackageCheck,
  Pause,
  Play,
  RefreshCw,
  Send,
  Stamp,
  Undo2,
  Upload,
  UserPlus,
} from 'lucide-react'
import type { Status, Task } from '../domain/types'
import {
  APPROVAL_META,
  STATUS_META,
  court,
  latestVersion,
  revisionRounds,
  visibleActivity,
  visibleFiles,
  visibleTasks,
} from '../domain/workflow'
import { assignTask, moveTask } from '../domain/actions'
import { progress } from '../domain/query'
import { useStore } from '../state/store'
import { cx, fmtDate, fmtDateTime, fmtRelative } from '../lib/format'
import { Avatar, Badge, Button, EmptyState, PriorityBadge, StatusBadge, Tabs } from '../components/ui/kit'
import { CourtTag, DueLabel, useClientName, useProjectName } from '../components/task/bits'
import {
  ActivityPanel,
  ApprovalsPanel,
  BriefPanel,
  ConversationPanel,
  FeedbackPanel,
  FilesPanel,
  SubtasksPanel,
  VersionsPanel,
  useUnread,
} from '../components/task/panels'
import { ApproveDialog, DeliverDialog, RequestChangesModal, ReturnDialog, SendToClientDialog, UploadVersionModal } from '../components/task/modals'
import { FilePreview, useDownload } from '../components/ui/files'

type Dialog = 'upload' | 'upload-demo' | 'request' | 'request-demo' | 'approve' | 'deliver' | 'send' | 'return' | null

const DEMO_FEEDBACK = ['Reduce the headline size. It is competing with the app visual.', 'Move the CTA below the copy so it reads as the next step.', 'Use a lighter background colour so the phone screen stands out.']

export function TaskDetail() {
  const { id } = useParams()
  const { state, role, clientId, signal } = useStore()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [highlight, setHighlight] = useState(false)
  const task = state.tasks.find((t) => t.id === id)
  const visible = !!task && visibleTasks(state, role, clientId).some((t) => t.id === id)

  // Guided-demo signals open the relevant dialog on this page.
  useEffect(() => {
    // Signals are one-shot: a page that mounts later must not replay an old one
    // (e.g. opening another task after the demo would re-open "Mark as Delivered").
    if (!signal || !task || Date.now() - signal.nonce > 2000) return
    const map: Record<string, Dialog> = {
      'demo:request-changes': 'request-demo',
      'demo:upload-version': 'upload-demo',
      'demo:approve': 'approve',
      'demo:deliver': 'deliver',
    }
    if (signal.name === 'demo:highlight-header') {
      setHighlight(true)
      const t = setTimeout(() => setHighlight(false), 3200)
      return () => clearTimeout(t)
    }
    if (map[signal.name]) setDialog(map[signal.name])
  }, [signal]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!task || !visible)
    return (
      <EmptyState
        icon={EyeOff}
        title={task ? 'This creative isn’t shared with you' : 'Creative not found'}
        body={task ? 'Atom has not shared this project with your organisation.' : 'It may have been removed when the demo was reset.'}
        action={
          <Link to="/">
            <Button variant="secondary" icon={ArrowLeft}>
              Back to overview
            </Button>
          </Link>
        }
      />
    )

  const close = () => setDialog(null)
  return (
    <>
      {role === 'client' ? <ClientTaskView task={task} open={setDialog} /> : <AtomTaskView task={task} open={setDialog} highlight={highlight} />}
      <UploadVersionModal task={task} open={dialog === 'upload' || dialog === 'upload-demo'} demo={dialog === 'upload-demo'} onClose={close} />
      <RequestChangesModal task={task} open={dialog === 'request' || dialog === 'request-demo'} prefill={dialog === 'request-demo' ? DEMO_FEEDBACK : undefined} onClose={close} />
      <ApproveDialog task={task} open={dialog === 'approve'} onClose={close} />
      <DeliverDialog task={task} open={dialog === 'deliver'} onClose={close} />
      <SendToClientDialog task={task} open={dialog === 'send'} onClose={close} />
      <ReturnDialog task={task} open={dialog === 'return'} onClose={close} />
    </>
  )
}

// ─── Lifecycle stepper ─────────────────────────────────────────────────────

const LIFECYCLE: { s: Status; label: string }[] = [
  { s: 'brief_received', label: 'Brief' },
  { s: 'assigned', label: 'Assigned' },
  { s: 'in_progress', label: 'In progress' },
  { s: 'internal_review', label: 'Internal review' },
  { s: 'client_review', label: 'Client review' },
  { s: 'approved', label: 'Approved' },
  { s: 'delivered', label: 'Delivered' },
]

function Lifecycle({ task, rounds }: { task: Task; rounds: number }) {
  const status = task.status === 'on_hold' ? (task.heldFrom ?? 'in_progress') : task.status === 'revision_required' ? 'in_progress' : task.status
  const idx = LIFECYCLE.findIndex((l) => l.s === status)
  return (
    <div className="scroll-thin overflow-x-auto">
      <ol className="flex min-w-[640px] items-center">
        {LIFECYCLE.map((l, i) => {
          const done = i < idx || task.status === 'delivered'
          const current = i === idx && task.status !== 'delivered'
          return (
            <li key={l.s} className="flex flex-1 items-center last:flex-none">
              <span className="flex flex-col items-center gap-1.5">
                <span
                  className={cx(
                    'flex size-7 items-center justify-center rounded-full text-xs font-semibold',
                    done ? 'bg-brand-600 text-on-brand' : current ? (task.status === 'revision_required' ? 'bg-rose-500 text-white ring-4 ring-rose-100' : 'bg-surface text-brand-700 ring-2 ring-brand-600') : 'bg-soft text-subtle',
                  )}
                >
                  {done ? <CircleCheck className="size-4" /> : current && task.status === 'revision_required' ? <RefreshCw className="size-3.5" /> : i + 1}
                </span>
                <span className={cx('text-[11px] font-medium whitespace-nowrap', current ? 'text-ink' : 'text-muted')}>
                  {current && task.status === 'revision_required' ? 'Revising' : l.label}
                </span>
              </span>
              {i < LIFECYCLE.length - 1 && <span className={cx('mx-2 mb-5 h-0.5 flex-1 rounded', i < idx || task.status === 'delivered' ? 'bg-brand-600' : 'bg-line')} />}
            </li>
          )
        })}
      </ol>
      {(rounds > 0 || task.status === 'on_hold') && (
        <p className="mt-2 text-xs text-muted">
          {rounds > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-rose-700">
              <RefreshCw className="size-3" /> {rounds} revision round{rounds > 1 ? 's' : ''} so far
            </span>
          )}
          {task.status === 'on_hold' && <span className="ml-2 font-medium text-gray-600">Paused at {STATUS_META[task.heldFrom ?? 'in_progress'].label}</span>}
        </p>
      )}
    </div>
  )
}

// ─── Atom workspace ────────────────────────────────────────────────────────

type TabId = 'brief' | 'subtasks' | 'creative' | 'feedback' | 'conversation' | 'approvals' | 'activity' | 'files'

function useTab(fallback: TabId) {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as TabId) || fallback
  const setTab = (t: TabId, version?: number) => {
    const next = new URLSearchParams(params)
    next.set('tab', t)
    if (version) next.set('v', String(version))
    else next.delete('v')
    setParams(next, { replace: true })
  }
  const version = Number(params.get('v')) || undefined
  return [tab, setTab, version] as const
}

function AtomTaskView({ task, open, highlight }: { task: Task; open: (d: Dialog) => void; highlight: boolean }) {
  const { state, user, run, actor } = useStore()
  const project = useProjectName()
  const client = useClientName()
  const navigate = useNavigate()
  const rounds = revisionRounds(state, task.id)
  const openFeedback = state.feedback.filter((f) => f.taskId === task.id && f.status === 'open').length
  const unread = useUnread(task)
  const [tab, setTab, pickedVersion] = useTab(task.versions.length ? 'creative' : 'brief')
  const designers = state.users.filter((u) => u.org === 'atom')
  const canUpload = !!task.assigneeId && !['client_review', 'approved', 'delivered', 'on_hold'].includes(task.status) && task.status !== 'internal_review'
  const v = latestVersion(task)

  const next = nextAction(task, openFeedback)

  const atomApprovalActions = (
    <>
      <Button variant="primary" icon={Send} disabled={task.status !== 'internal_review'} onClick={() => open('send')} title="Available when a version is in internal review">
        Submit for Review
      </Button>
      <Button variant="success" icon={PackageCheck} disabled={task.status !== 'approved'} onClick={() => open('deliver')} title="Available after client approval">
        Mark as Delivered
      </Button>
    </>
  )

  return (
    <div className="space-y-5">
      <nav className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/pipeline" className="hover:text-ink">
          Creative Pipeline
        </Link>
        <span>/</span>
        <Link to={`/pipeline?project=${task.projectId}`} className="hover:text-ink">
          {project(task.projectId)}
        </Link>
        <span>/</span>
        <span className="font-medium text-ink">{task.code}</span>
      </nav>

      <section className={cx('card p-5 transition-shadow sm:p-6', highlight && 'pulse-ring ring-2 ring-brand-500')}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
              <CourtTag task={task} />
              <span className="text-xs font-semibold text-subtle">{task.code}</span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">{task.title}</h1>
            <p className="mt-1 text-sm text-muted">
              {client(task.projectId)} · {project(task.projectId)}
              {task.campaign && ` · ${task.campaign}`} · {task.category}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {task.status === 'on_hold' ? (
              <Button icon={Play} onClick={() => run((s) => moveTask(s, task.id, task.heldFrom ?? 'in_progress', actor), 'Resumed')}>
                Resume
              </Button>
            ) : (
              task.status !== 'delivered' && (
                <Button variant="ghost" icon={Pause} onClick={() => run((s) => moveTask(s, task.id, 'on_hold', actor), 'Put on hold')}>
                  Hold
                </Button>
              )
            )}
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 md:grid-cols-3 xl:grid-cols-6">
          <div className="col-span-2 md:col-span-1 xl:col-span-2">
            <dt className="text-xs font-medium text-muted">Owner</dt>
            <dd className="mt-1 flex items-center gap-2">
              <Avatar user={user(task.assigneeId)} size="sm" />
              <select
                value={task.assigneeId ?? ''}
                onChange={(e) => {
                  const u = user(e.target.value)
                  run((s) => assignTask(s, task.id, e.target.value, actor), `Assigned to ${u?.name}`)
                }}
                disabled={task.status === 'delivered'}
                className="field h-8 max-w-56 py-0 font-medium"
                aria-label="Assigned team member"
              >
                <option value="" disabled>
                  Assign a team member…
                </option>
                {designers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              {task.assigneeId && <span className="hidden text-xs text-muted 2xl:inline">{user(task.assigneeId)?.title}</span>}
            </dd>
          </div>
          <Meta label="% complete" value={`${progress(task)}%`} sub={`${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length} subtasks · received ${fmtDate(task.receivedAt)}`} />
          <Meta label="Expected delivery" value={fmtDate(task.dueAt)} sub={<DueLabel task={task} />} />
          <Meta label="Revision rounds" value={String(rounds)} sub={v ? `Latest: Version ${v.number}` : 'No versions yet'} />
          <Meta label="Approval" value={APPROVAL_META[task.approvalStatus].label} sub={task.approvedBy ? `by ${user(task.approvedBy)?.name}` : undefined} />
        </dl>

        <div className="mt-5 border-t border-line pt-5">
          <Lifecycle task={task} rounds={rounds} />
        </div>
      </section>

      {next && (
        <section className={cx('flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between', next.tone === 'client' ? 'border-violet-200 bg-lav-50' : next.tone === 'done' ? 'border-teal-200 bg-teal-50/60' : 'border-brand-200 bg-brand-50/60')}>
          <div className="flex items-start gap-3">
            <span className={cx('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', next.tone === 'client' ? 'bg-violet-100 text-violet-700' : next.tone === 'done' ? 'bg-teal-100 text-teal-700' : 'bg-brand-100 text-brand-700')}>
              <next.icon className="size-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">{next.title}</p>
              <p className="text-sm text-muted">{next.body}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {next.actions.map((a) => {
              const onClick =
                a.do === 'assign'
                  ? () => document.querySelector<HTMLSelectElement>('select[aria-label="Assigned team member"]')?.focus()
                  : a.do === 'mark-assigned'
                    ? () => run((s) => moveTask(s, task.id, 'assigned', actor), 'Marked as assigned')
                  : a.do === 'start'
                    ? () => run((s) => moveTask(s, task.id, 'in_progress', actor), 'Work started')
                    : a.do === 'feedback'
                      ? () => setTab('feedback')
                      : a.do === 'conversation'
                        ? () => setTab('conversation')
                        : a.do === 'files'
                          ? () => setTab('files')
                          : () => open(a.do as Dialog)
              return (
                <Button key={a.label} variant={a.variant ?? 'primary'} icon={a.icon} onClick={onClick}>
                  {a.label}
                </Button>
              )
            })}
          </div>
        </section>
      )}

      <section className="card">
        <div className="border-b border-line px-3 sm:px-5">
          <Tabs<TabId>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'brief', label: 'Brief', icon: ClipboardList },
              { id: 'subtasks', label: 'Subtasks', icon: GitBranch, count: task.subtasks.filter((s) => !s.done).length },
              { id: 'creative', label: 'Creative', icon: FileStack, count: task.versions.length },
              { id: 'feedback', label: 'Feedback', icon: ListChecks, count: openFeedback },
              { id: 'conversation', label: 'Conversation', icon: MessageSquare, dot: unread > 0 && tab !== 'conversation' },
              { id: 'approvals', label: 'Approvals', icon: Stamp },
              { id: 'activity', label: 'Activity', icon: ActivityIcon },
              { id: 'files', label: 'Files', icon: FolderOpen, count: state.files.filter((f) => f.taskId === task.id).length },
            ]}
          />
        </div>
        <div className="p-5 sm:p-6">
          {tab === 'brief' && <BriefPanel task={task} />}
          {tab === 'subtasks' && <SubtasksPanel task={task} />}
          {tab === 'creative' && <VersionsPanel task={task} canUpload={canUpload} onUpload={() => open('upload')} initialVersion={pickedVersion} />}
          {tab === 'feedback' && <FeedbackPanel task={task} onUpload={canUpload ? () => open('upload') : undefined} />}
          {tab === 'conversation' && <ConversationPanel task={task} />}
          {tab === 'approvals' && <ApprovalsPanel task={task} actions={atomApprovalActions} onOpenCreative={(n) => setTab('creative', n)} />}
          {tab === 'activity' && <ActivityPanel task={task} />}
          {tab === 'files' && <FilesPanel task={task} canUpload={canUpload} onUpload={() => open('upload')} />}
        </div>
      </section>
      <p className="text-center text-xs text-subtle">
        Last updated {fmtRelative(task.updatedAt)} ·{' '}
        <button className="underline-offset-2 hover:underline" onClick={() => navigate('/pipeline')}>
          Back to pipeline
        </button>
      </p>
    </div>
  )
}

function Meta({ label, value, sub }: { label: string; value: string; sub?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-muted">{sub}</dd>}
    </div>
  )
}

type NextAction = {
  title: string
  body: string
  icon: typeof Upload
  tone: 'atom' | 'client' | 'done'
  actions: { label: string; do: string; icon?: typeof Upload; variant?: 'primary' | 'secondary' | 'success' }[]
}

function nextAction(task: Task, openFeedback: number): NextAction | null {
  const v = latestVersion(task)
  switch (task.status) {
    case 'brief_received':
      return task.assigneeId
        ? { title: 'Brief received and owner chosen', body: 'Confirm the assignment, or start work straight away.', icon: UserPlus, tone: 'atom', actions: [{ label: 'Mark as assigned', do: 'mark-assigned', icon: UserPlus, variant: 'secondary' }, { label: 'Start work', do: 'start', icon: Play }] }
        : { title: 'Assign this brief', body: 'Pick the designer who will own it. It moves to Assigned automatically.', icon: UserPlus, tone: 'atom', actions: [{ label: 'Choose owner', do: 'assign', icon: UserPlus }] }
    case 'assigned':
      return { title: 'Ready to start', body: 'Start work, or upload the first rendition straight away.', icon: Play, tone: 'atom', actions: [{ label: 'Start work', do: 'start', icon: Play, variant: 'secondary' }, { label: 'Upload Version 1', do: 'upload', icon: Upload }] }
    case 'in_progress':
      return {
        title: v?.status === 'returned_internally' ? `Version ${v.number} was returned internally` : 'In production',
        body: v?.status === 'returned_internally' ? 'See the internal note in Conversation, then upload a new version.' : 'Upload a version when it is ready. It goes to internal review first.',
        icon: Upload,
        tone: 'atom',
        actions: [{ label: `Upload Version ${task.versions.length + 1}`, do: 'upload', icon: Upload }],
      }
    case 'internal_review':
      return {
        title: `Version ${v?.number} is waiting for internal review`,
        body: 'Project lead: approve and send it to the client, or return it to the designer with a note.',
        icon: Stamp,
        tone: 'atom',
        actions: [
          { label: 'Return to designer', do: 'return', icon: Undo2, variant: 'secondary' },
          { label: 'Approve & send to client', do: 'send', icon: Send },
        ],
      }
    case 'client_review':
      return { title: `Version ${v?.number} is with the client`, body: `Sent ${fmtRelative(v?.sentToClientAt)}. You’ll be notified when they approve or request changes.`, icon: Clock, tone: 'client', actions: [{ label: 'Message client', do: 'conversation', icon: MessageSquare, variant: 'secondary' }] }
    case 'revision_required':
      return {
        title: `Client requested changes on Version ${v?.number}`,
        body: `${openFeedback} open feedback point${openFeedback === 1 ? '' : 's'} to address in the next version.`,
        icon: RefreshCw,
        tone: 'atom',
        actions: [
          { label: 'Review feedback', do: 'feedback', icon: ListChecks, variant: 'secondary' },
          { label: `Upload Version ${task.versions.length + 1}`, do: 'upload', icon: Upload },
        ],
      }
    case 'approved':
      return { title: 'Approved by the client', body: `Version ${v?.number} is approved. Release the final files to complete the handoff.`, icon: CircleCheck, tone: 'atom', actions: [{ label: 'Mark as Delivered', do: 'deliver', icon: PackageCheck, variant: 'success' }] }
    case 'delivered':
      return { title: `Delivered ${fmtDateTime(task.deliveredAt)}`, body: 'Final files are available to the client in the portal. The approval history is kept on this record.', icon: PackageCheck, tone: 'done', actions: [{ label: 'View final files', do: 'files', icon: FolderOpen, variant: 'secondary' }] }
    case 'on_hold':
      return null
  }
}

// ─── Client view ───────────────────────────────────────────────────────────

function ClientTaskView({ task, open }: { task: Task; open: (d: Dialog) => void }) {
  const { state, role, user } = useStore()
  const project = useProjectName()
  const unread = useUnread(task)
  const [tab, setTab] = useState<'feedback' | 'conversation'>('feedback')
  const versions = task.versions.filter((v) => v.sentToClientAt)
  const latest = versions[versions.length - 1]
  const awaiting = task.status === 'client_review'
  const finals = visibleFiles(state, task, role).filter((f) => f.kind === 'final')
  const history = visibleActivity(state, task.id, role)
  const download = useDownload()
  const owner = user(task.assigneeId)

  return (
    <div className="space-y-5">
      <nav className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/" className="hover:text-ink">
          Your workspace
        </Link>
        <span>/</span>
        <Link to={`/pipeline?project=${task.projectId}`} className="hover:text-ink">
          {project(task.projectId)}
        </Link>
      </nav>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={task.status} role="client" />
              <CourtTag task={task} />
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[28px]">{task.title}</h1>
            <p className="mt-1 text-sm text-muted">
              {project(task.projectId)} {task.campaign && `· ${task.campaign}`} · {task.category}
            </p>
          </div>
          {awaiting && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="lg" icon={RefreshCw} onClick={() => open('request')}>
                Request Changes
              </Button>
              <Button variant="success" size="lg" icon={CircleCheck} onClick={() => open('approve')}>
                Approve Creative
              </Button>
            </div>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 md:grid-cols-4">
          <Meta label="Approval status" value={task.status === 'delivered' ? 'Approved & delivered' : APPROVAL_META[task.approvalStatus].label} sub={task.approvedBy ? `by ${user(task.approvedBy)?.name}, ${fmtDate(task.approvedAt)}` : undefined} />
          <Meta label="Expected delivery" value={fmtDate(task.dueAt)} sub={<DueLabel task={task} />} />
          <Meta label="Current version" value={latest ? `Version ${latest.number}` : 'Not shared yet'} sub={versions.length > 1 ? `${versions.length - 1} previous version${versions.length > 2 ? 's' : ''}` : undefined} />
          <div>
            <dt className="text-xs font-medium text-muted">Atom owner</dt>
            <dd className="mt-1 flex items-center gap-2 text-sm font-semibold text-ink">
              <Avatar user={owner} size="xs" /> {owner?.name ?? 'Being assigned'}
            </dd>
          </div>
        </dl>
      </section>

      {awaiting && (
        <div className="flex items-center gap-3 rounded-2xl border border-violet-200 bg-lav-50 px-4 py-3 text-sm text-violet-900">
          <Stamp className="size-5 shrink-0 text-violet-600" />
          <span>
            <span className="font-semibold">Version {latest?.number} is ready for your review.</span> Approve it, or request changes with one point per change.
          </span>
        </div>
      )}

      {task.status === 'delivered' && finals.length > 0 && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-teal-900">
            <PackageCheck className="size-4" /> Final files delivered {fmtDateTime(task.deliveredAt)}
          </p>
          <div className="flex flex-wrap gap-2">
            {finals.map((f) => (
              <button key={f.id} onClick={() => download(f)} className="flex items-center gap-3 rounded-xl border border-teal-200 bg-surface px-3 py-2 text-left hover:shadow-card">
                <FilePreview file={f} className="h-10 w-14 rounded-md" />
                <span>
                  <span className="block text-sm font-medium text-ink">{f.name}</span>
                  <span className="text-xs text-muted">Approved final · Version {f.versionNumber}</span>
                </span>
                <Download className="size-4 text-teal-700" />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <section className="card p-5 sm:p-6">
            <VersionsPanel task={task} />
          </section>
          <section className="card">
            <div className="border-b border-line px-3 sm:px-5">
              <Tabs
                value={tab}
                onChange={setTab}
                tabs={[
                  { id: 'feedback', label: 'Feedback', icon: ListChecks, count: state.feedback.filter((f) => f.taskId === task.id).length },
                  { id: 'conversation', label: 'Conversation', icon: MessageSquare, dot: unread > 0 && tab !== 'conversation' },
                ]}
              />
            </div>
            <div className="p-5 sm:p-6">{tab === 'feedback' ? <FeedbackPanel task={task} onRequestChanges={awaiting ? () => open('request') : undefined} /> : <ConversationPanel task={task} />}</div>
          </section>
        </div>
        <aside className="space-y-5">
          <section className="card p-5">
            <p className="mb-2 text-sm font-semibold text-ink">Original brief</p>
            <p className="line-clamp-[10] text-sm leading-relaxed whitespace-pre-line text-body">{task.description}</p>
            {task.instructions && (
              <>
                <p className="mt-4 mb-2 text-sm font-semibold text-ink">Instructions</p>
                <p className="text-sm leading-relaxed whitespace-pre-line text-body">{task.instructions}</p>
              </>
            )}
            <p className="mt-4 text-xs text-muted">Received {fmtDate(task.receivedAt)}</p>
          </section>
          <section className="card p-5">
            <p className="mb-4 text-sm font-semibold text-ink">Revision history</p>
            <ol className="relative space-y-3 before:absolute before:top-1 before:bottom-1 before:left-[5px] before:w-px before:bg-line">
              {history.map((a) => (
                <li key={a.id} className="relative pl-5">
                  <span className="absolute top-1.5 left-0 size-[11px] rounded-full border-2 border-surface bg-violet-400" />
                  <p className="text-sm text-body">{a.message}</p>
                  <p className="text-xs text-muted">
                    {user(a.userId)?.name} · {fmtDateTime(a.at)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
          {court(task) === 'atom' && task.status !== 'approved' && (
            <section className="rounded-2xl border border-line bg-soft/60 p-4 text-sm text-muted">
              <Badge tone="slate">With Atom</Badge>
              <p className="mt-2">Atom is working on this creative. You’ll be notified as soon as a version is ready for your review.</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
