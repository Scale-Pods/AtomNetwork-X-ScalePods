import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleCheck,
  Clock3,
  Columns2,
  Plus,
  Trash2,
  Download,
  ExternalLink,
  Eye,
  FileStack,
  Lock,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  Upload,
} from 'lucide-react'
import type { FileRef, Role, Subtask, Task, Version, VersionStatus } from '../../domain/types'
import { addComment, addReferenceFiles, addSubtask, deleteSubtask, logTime, markConversationSeen, setEstimate, toggleSubtask, updateSubtask } from '../../domain/actions'
import { APPROVAL_META, SOURCE_LABEL, visibleActivity, visibleComments, visibleFiles, visibleVersions, type Tone } from '../../domain/workflow'
import { progress } from '../../domain/query'
import { useStore } from '../../state/store'
import { cx, fmtBytes, fmtDate, fmtDateTime, fmtDue, fmtRelative, toDateInput } from '../../lib/format'
import { fileTypeLabel } from '../../services/fileStore'
import { Avatar, Badge, Button, EmptyState, Modal, SectionTitle, StatusBadge, UserChip } from '../ui/kit'
import { AttachButton, AttachmentStrip, Dropzone, FileIcon, FilePreview, FilePreviewModal, PendingChips, ingestFiles, useDownload, usePasteFiles } from '../ui/files'
import { ActivityFeed, DueLabel, useClientName, useProjectName } from './bits'

const VERSION_STATUS: Record<VersionStatus, { label: string; clientLabel: string; tone: Tone }> = {
  internal_review: { label: 'Internal review', clientLabel: 'In production', tone: 'indigo' },
  returned_internally: { label: 'Returned internally', clientLabel: 'In production', tone: 'gray' },
  client_review: { label: 'With client', clientLabel: 'Awaiting your review', tone: 'violet' },
  changes_requested: { label: 'Changes requested', clientLabel: 'Changes requested', tone: 'rose' },
  approved: { label: 'Approved', clientLabel: 'Approved', tone: 'emerald' },
}

export function VersionStatusBadge({ v, role }: { v: Version; role: Role }) {
  const m = VERSION_STATUS[v.status]
  return <Badge tone={m.tone}>{role === 'client' ? m.clientLabel : m.label}</Badge>
}

// ─── Brief ─────────────────────────────────────────────────────────────────

export function BriefPanel({ task }: { task: Task }) {
  const { state, role, user } = useStore()
  const project = useProjectName()
  const client = useClientName()
  const refs = visibleFiles(state, task, role).filter((f) => f.kind === 'reference')
  const [preview, setPreview] = useState<FileRef | null>(null)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <section>
          <SectionTitle>Original brief</SectionTitle>
          <div className="rounded-xl border border-line bg-soft/40 p-4 text-sm leading-relaxed whitespace-pre-line text-body">{task.description || 'No description.'}</div>
        </section>
        <section>
          <SectionTitle>Creative instructions</SectionTitle>
          <div className="rounded-xl border border-line p-4 text-sm leading-relaxed whitespace-pre-line text-body">{task.instructions || 'No specific instructions.'}</div>
        </section>
        <section>
          <SectionTitle count={refs.length + task.referenceLinks.length}>Reference attachments</SectionTitle>
          {refs.length + task.referenceLinks.length === 0 ? (
            <p className="text-sm text-muted">No references attached.</p>
          ) : (
            <div className="space-y-3">
              {refs.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {refs.map((f) => (
                    <button key={f.id} onClick={() => setPreview(f)} className="group overflow-hidden rounded-xl border border-line text-left transition hover:shadow-lift">
                      <FilePreview file={f} className="aspect-[4/3] w-full" />
                      <span className="block truncate border-t border-line px-2.5 py-1.5 text-xs font-medium text-ink">{f.name}</span>
                    </button>
                  ))}
                </div>
              )}
              {task.referenceLinks.map((l) => (
                <a key={l} href={l} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-medium text-brand-700 hover:text-brand-700">
                  <ExternalLink className="size-4" /> {l.replace(/^https?:\/\//, '')}
                </a>
              ))}
            </div>
          )}
        </section>
        {role === 'atom' && task.internalNotes && (
          <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-800 uppercase">
              <Lock className="size-3.5" /> Internal notes · hidden from client
            </p>
            <p className="text-sm whitespace-pre-line text-amber-900">{task.internalNotes}</p>
          </section>
        )}
      </div>
      <aside className="space-y-4">
        <dl className="card divide-y divide-line text-sm">
          {[
            ['Client', client(task.projectId)],
            ['Project', project(task.projectId)],
            ['Campaign', task.campaign || '—'],
            ['Category', task.category],
            ['Brief received', `${fmtDateTime(task.receivedAt)}${role === 'atom' ? ` · via ${SOURCE_LABEL[task.source]}` : ''}`],
            ['Delivery deadline', null],
            ['Assigned designer', null],
            ['Current status', null],
          ].map(([k, v]) => (
            <div key={k as string} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right font-medium text-ink">
                {k === 'Delivery deadline' ? (
                  <span className="flex flex-col items-end">
                    {fmtDate(task.dueAt)}
                    <DueLabel task={task} />
                  </span>
                ) : k === 'Assigned designer' ? (
                  <UserChip user={user(task.assigneeId)} />
                ) : k === 'Current status' ? (
                  <StatusBadge status={task.status} role={role} />
                ) : (
                  v
                )}
              </dd>
            </div>
          ))}
        </dl>
      </aside>
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  )
}

// ─── Versions (revision management) ────────────────────────────────────────

export function VersionsPanel({ task, onUpload, canUpload, initialVersion }: { task: Task; onUpload?: () => void; canUpload?: boolean; initialVersion?: number }) {
  const { state, role, user } = useStore()
  const versions = visibleVersions(task, role)
  const [selected, setSelected] = useState<number | null>(initialVersion ?? null)
  useEffect(() => {
    if (initialVersion) setSelected(initialVersion)
  }, [initialVersion])
  const [compare, setCompare] = useState(false)
  const [preview, setPreview] = useState<FileRef | null>(null)
  const latest = versions[versions.length - 1]
  const current = versions.find((v) => v.number === selected) ?? latest
  const previous = versions.length > 1 ? versions[versions.length - 2] : undefined
  const fileOf = (v?: Version) => state.files.find((f) => f.id === v?.fileIds[0])

  // A new version arriving jumps to it; the first render keeps a version picked from the URL.
  const count = useRef(versions.length)
  useEffect(() => {
    if (count.current !== versions.length) setSelected(null)
    count.current = versions.length
  }, [versions.length])

  if (!latest) return <WorkInProgress task={task} onUpload={onUpload} canUpload={canUpload} />

  const feedbackOn = (n: number) => state.feedback.filter((f) => f.taskId === task.id && f.versionNumber === n)
  const addressed = (v: Version) => state.feedback.filter((f) => v.addressesFeedbackIds.includes(f.id))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Versions">
          {[...versions].reverse().map((v) => (
            <button
              key={v.number}
              onClick={() => {
                setSelected(v.number)
                setCompare(false)
              }}
              className={cx(
                'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition',
                current.number === v.number && !compare ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-line bg-surface text-body hover:border-line-strong',
              )}
            >
              Version {v.number}
              {v === latest && <span className={cx('rounded px-1 text-[10px] uppercase', current.number === v.number && !compare ? 'bg-white/20' : 'bg-emerald-100 text-emerald-700')}>Latest</span>}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {previous && (
            <Button variant={compare ? 'soft' : 'secondary'} size="sm" icon={Columns2} onClick={() => setCompare((c) => !c)}>
              {compare ? 'Exit compare' : `Compare V${previous.number} ↔ V${latest.number}`}
            </Button>
          )}
          {canUpload && onUpload && (
            <Button variant="primary" size="sm" icon={Upload} onClick={onUpload}>
              Upload Version {task.versions.length + 1}
            </Button>
          )}
        </div>
      </div>

      {compare && previous ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[previous, latest].map((v) => (
            <figure key={v.number} className={cx('overflow-hidden rounded-2xl border', v === latest ? 'border-emerald-300 ring-2 ring-emerald-100' : 'border-line')}>
              <button onClick={() => setPreview(fileOf(v) ?? null)} className="block w-full">
                <FilePreview file={fileOf(v)} className="aspect-[16/10] w-full" />
              </button>
              <figcaption className="flex items-center justify-between gap-2 border-t border-line bg-surface px-4 py-2.5">
                <span className="text-sm font-semibold text-ink">
                  Version {v.number} {v === latest && <Badge tone="emerald">Latest</Badge>}
                </span>
                <VersionStatusBadge v={v} role={role} />
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
          <figure className={cx('self-start overflow-hidden rounded-2xl border bg-soft', current === latest ? 'border-emerald-300 ring-4 ring-emerald-50' : 'border-line')}>
            <button onClick={() => setPreview(fileOf(current) ?? null)} className="group relative block w-full" aria-label="Open full preview">
              <FilePreview file={fileOf(current)} controls className="max-h-[520px] w-full" />
              <span className="absolute top-3 right-3 flex items-center gap-1 rounded-lg bg-surface/90 px-2 py-1 text-xs font-semibold text-ink opacity-0 shadow transition group-hover:opacity-100">
                <Eye className="size-3.5" /> Full preview
              </span>
            </button>
          </figure>
          <div className="space-y-4">
            <div className="card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-semibold text-ink">Version {current.number}</p>
                {current === latest ? <Badge tone="emerald">Latest</Badge> : <Badge tone="gray">Previous</Badge>}
              </div>
              <div className="mt-2">
                <VersionStatusBadge v={current} role={role} />
              </div>
              {current.note && <p className="mt-3 text-sm text-body">{current.note}</p>}
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Uploaded by</dt>
                  <dd className="font-medium text-ink">{user(current.uploadedBy)?.name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Uploaded</dt>
                  <dd className="font-medium text-ink">{fmtDateTime(current.uploadedAt)}</dd>
                </div>
                {current.sentToClientAt && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Sent to client</dt>
                    <dd className="font-medium text-ink">{fmtDateTime(current.sentToClientAt)}</dd>
                  </div>
                )}
              </dl>
              {fileOf(current) && <DownloadRow file={fileOf(current)!} />}
            </div>
            {addressed(current).length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-800 uppercase">
                  <ArrowRightLeft className="size-3.5" /> Addresses feedback from Version {addressed(current)[0].versionNumber}
                </p>
                <ul className="space-y-1.5">
                  {addressed(current).map((f) => (
                    <li key={f.id} className="flex gap-2 text-sm text-emerald-900">
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {f.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {feedbackOn(current.number).length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-rose-800 uppercase">
                  <RefreshCw className="size-3.5" /> Client feedback on this version
                </p>
                <ul className="space-y-1.5">
                  {feedbackOn(current.number).map((f) => (
                    <li key={f.id} className="text-sm text-rose-800">
                      • {f.text}
                      <AttachmentStrip fileIds={f.fileIds} className="mt-1.5" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {versions.length > 1 && (
        <section>
          <SectionTitle>Version history</SectionTitle>
          <ol className="space-y-2">
            {[...versions].reverse().map((v) => (
              <li key={v.number}>
                <button
                  onClick={() => {
                    setSelected(v.number)
                    setCompare(false)
                  }}
                  className={cx('flex w-full items-center gap-4 rounded-xl border bg-surface p-3 text-left transition hover:shadow-card', current.number === v.number && !compare ? 'border-brand-200' : 'border-line')}
                >
                  <FilePreview file={fileOf(v)} className="h-14 w-24 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      Version {v.number} {v === latest && <Badge tone="emerald">Latest</Badge>}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {user(v.uploadedBy)?.name} · {fmtDateTime(v.uploadedAt)} {v.note && `· ${v.note}`}
                    </span>
                  </span>
                  <VersionStatusBadge v={v} role={role} />
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  )
}

function DownloadRow({ file }: { file: FileRef }) {
  const download = useDownload()
  return (
    <button onClick={() => download(file)} className="mt-3 flex w-full items-center gap-2 rounded-lg border border-line px-3 py-2 text-left text-xs hover:bg-soft">
      <FileIcon file={file} />
      <span className="min-w-0 flex-1 truncate font-medium text-ink">{file.name}</span>
      <span className="text-muted">{fmtBytes(file.size)}</span>
      <Download className="size-3.5 text-brand-700" />
    </button>
  )
}

// ─── Feedback ──────────────────────────────────────────────────────────────

export function FeedbackPanel({ task, onRequestChanges, onUpload }: { task: Task; onRequestChanges?: () => void; onUpload?: () => void }) {
  const { state, role, user } = useStore()
  const items = state.feedback.filter((f) => f.taskId === task.id)
  const rounds = [...new Set(items.map((f) => f.versionNumber))].sort((a, b) => b - a)
  const open = items.filter((f) => f.status === 'open').length
  const tone = { open: 'rose', addressed: 'blue', resolved: 'emerald' } as const

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Structured feedback, one point per change, linked to the version it was given on.
          {open > 0 && <span className="ml-1 font-semibold text-rose-700">{open} open point{open > 1 ? 's' : ''}.</span>}
        </p>
        {role === 'client' && onRequestChanges && (
          <Button variant="primary" icon={Send} onClick={onRequestChanges}>
            Request changes
          </Button>
        )}
        {role === 'atom' && open > 0 && onUpload && (
          <Button variant="primary" icon={Upload} onClick={onUpload}>
            Upload revision
          </Button>
        )}
      </div>
      {rounds.length === 0 && <FeedbackStatus task={task} onRequestChanges={onRequestChanges} />}
      {rounds.map((r) => (
        <section key={r} className="card overflow-hidden">
          <header className="flex items-center justify-between border-b border-line bg-soft/60 px-4 py-2.5">
            <p className="text-sm font-semibold text-ink">
              Round {r} · feedback on Version {r}
            </p>
            <span className="text-xs text-muted">{fmtDateTime(items.find((f) => f.versionNumber === r)?.createdAt)}</span>
          </header>
          <ul className="divide-y divide-line">
            {items
              .filter((f) => f.versionNumber === r)
              .map((f) => (
                <li key={f.id} className="flex items-start gap-3 px-4 py-3">
                  <Avatar user={user(f.authorId)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">{f.text}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {user(f.authorId)?.name} · {fmtDateTime(f.createdAt)} · Revision round {f.versionNumber}
                    </p>
                    <AttachmentStrip fileIds={f.fileIds} className="mt-2" />
                  </div>
                  <Badge tone={tone[f.status]}>
                    {f.status === 'open' ? 'Open' : f.status === 'addressed' ? `Addressed in V${f.addressedInVersion}` : 'Resolved'}
                  </Badge>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Feedback tab before any change request: says where the creative is instead of showing a blank. */
function FeedbackStatus({ task, onRequestChanges }: { task: Task; onRequestChanges?: () => void }) {
  const { role, user } = useStore()
  const shared = visibleVersions(task, role).filter((v) => v.sentToClientAt)
  const latest = task.versions.at(-1)
  const steps = ['Version shared for review', role === 'client' ? 'You add one point per change' : 'Client adds one point per change', 'Next version addresses each point', 'Approved, then delivered']
  if (task.status === 'approved' || task.status === 'delivered')
    return (
      <div className="flex items-start gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <CircleCheck className="size-5" />
        </span>
        <div>
          <p className="font-semibold text-ink">Approved first time, no changes requested</p>
          <p className="mt-1 text-sm text-body">
            Version {shared.at(-1)?.number ?? 1} was approved by {user(task.approvedBy)?.name ?? 'the client'} on {fmtDateTime(task.approvedAt)}
            {task.status === 'delivered' ? ' and the final files were delivered.' : '. Final files are being prepared.'}
          </p>
        </div>
      </div>
    )
  const withClient = task.status === 'client_review'
  return (
    <div className="space-y-4">
      <div className={cx('flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center', withClient ? 'border-violet-200 bg-lav-50' : 'border-line bg-soft/50')}>
        <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl', withClient ? 'bg-violet-100 text-violet-700' : 'bg-surface text-muted ring-1 ring-line')}>
          {withClient ? <Eye className="size-5" /> : <MessageSquare className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            {withClient
              ? role === 'client'
                ? `Version ${shared.at(-1)?.number} is waiting for your review`
                : `Version ${shared.at(-1)?.number} is with the client`
              : role === 'atom' && latest?.status === 'internal_review'
                ? `Version ${latest.number} is in internal review`
                : role === 'client'
                  ? 'Atom is still working on this creative'
                  : 'Not shared with the client yet'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {withClient
              ? `Sent ${fmtRelative(shared.at(-1)?.sentToClientAt)}. ${role === 'client' ? 'Approve it, or request changes one point at a time.' : 'Their feedback lands here as separate points, linked to this version.'}`
              : `Feedback rounds start once a version is shared for review. Expected by ${fmtDate(task.dueAt)}.`}
          </p>
        </div>
        {withClient && role === 'client' && onRequestChanges && (
          <Button variant="secondary" icon={Send} onClick={onRequestChanges}>
            Request changes
          </Button>
        )}
      </div>
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s} className={cx('rounded-xl border px-3 py-2.5 text-xs', i === (withClient ? 1 : 0) ? 'border-brand-200 bg-brand-50 font-semibold text-brand-700' : 'border-line text-muted')}>
            <span className="mr-1.5 font-bold">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Creative tab before the first upload: progress, checklist and references instead of a blank. */
function WorkInProgress({ task, onUpload, canUpload }: { task: Task; onUpload?: () => void; canUpload?: boolean }) {
  const { state, role, user } = useStore()
  const refs = visibleFiles(state, task, role).filter((f) => f.kind === 'reference')
  const [preview, setPreview] = useState<FileRef | null>(null)
  const pct = progress(task)
  const open = task.subtasks.filter((s) => !s.done)
  const next = [...open].sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'))[0]
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="rounded-2xl border border-line bg-soft/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">{role === 'client' ? 'In production at Atom' : 'Work in progress'}</p>
            <p className="mt-1 text-lg font-bold text-ink">{role === 'client' ? 'The first version is being prepared' : `${user(task.assigneeId)?.name ?? 'Unassigned'} · ${pct}% complete`}</p>
            <p className="mt-0.5 text-sm text-muted">
              {role === 'client' ? `Expected by ${fmtDate(task.dueAt)}. You’ll be notified when it is ready for review.` : `Due ${fmtDate(task.dueAt)}. Version 1 goes to internal review before the client sees it.`}
            </p>
          </div>
          {canUpload && onUpload && (
            <Button variant="primary" icon={Upload} onClick={onUpload}>
              Upload Version 1
            </Button>
          )}
        </div>
        {role === 'atom' && (
          <>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface ring-1 ring-line">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
            </div>
            {task.subtasks.length > 0 && (
              <ul className="mt-4 space-y-1.5">
                {task.subtasks.slice(0, 6).map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-sm" style={{ paddingLeft: s.parentId ? 22 : 0 }}>
                    {s.done ? <CircleCheck className="size-4 text-emerald-600" /> : <Circle className="size-4 text-subtle" />}
                    <span className={cx('min-w-0 flex-1 truncate', s.done ? 'text-muted line-through' : 'text-ink')}>{s.title}</span>
                    <span className="text-xs text-muted">{user(s.assigneeId)?.name.split(' ')[0]}</span>
                  </li>
                ))}
                {task.subtasks.length > 6 && <li className="text-xs text-muted">+{task.subtasks.length - 6} more in Subtasks</li>}
              </ul>
            )}
            {next && (
              <p className="mt-4 rounded-lg bg-surface px-3 py-2 text-xs text-body ring-1 ring-line">
                <span className="font-semibold text-ink">Next up:</span> {next.title} · {user(next.assigneeId)?.name ?? 'Unassigned'}
                {next.dueAt && ` · due ${fmtDate(next.dueAt)}`}
              </p>
            )}
          </>
        )}
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">References from the brief</p>
        {refs.length ? (
          <div className="grid grid-cols-2 gap-2">
            {refs.slice(0, 4).map((f) => (
              <button key={f.id} onClick={() => setPreview(f)} className="overflow-hidden rounded-lg border border-line bg-surface text-left hover:shadow-card">
                <FilePreview file={f} className="aspect-[4/3] w-full" />
                <span className="block truncate px-2 py-1 text-[11px] text-body">{f.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No reference files on the brief.</p>
        )}
      </div>
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  )
}

// ─── Conversation ──────────────────────────────────────────────────────────

export function useUnread(task: Task) {
  const { state, role, user } = useStore()
  const seen = task.lastSeen[role] ?? ''
  return visibleComments(state, task.id, role).filter((c) => c.createdAt > seen && user(c.authorId)?.org !== role).length
}

export function ConversationPanel({ task }: { task: Task }) {
  const { state, role, user, run, actor, quiet } = useStore()
  const comments = visibleComments(state, task.id, role)
  const [text, setText] = useState('')
  const [internal, setInternal] = useState(false)
  const seen = useMemo(() => task.lastSeen[role] ?? '', [task.id, role]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    quiet((s) => markConversationSeen(s, task.id, role))
  }, [task.id, role, comments.length, quiet])

  const [pending, setPending] = useState<FileRef[]>([])
  const [dragging, setDragging] = useState(false)
  const addPending = (refs: FileRef[]) => setPending((p) => [...p, ...refs])
  const onPaste = usePasteFiles(addPending)
  const send = () => {
    if (run((s) => addComment(s, task.id, text, internal, actor, pending), internal ? 'Internal note added' : pending.length && !text.trim() ? 'File shared' : 'Comment posted')) {
      setText('')
      setPending([])
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      {comments.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No conversation yet" body="Questions and updates about this creative stay on this record, not in WhatsApp." />
      ) : (
        <ol className="space-y-4">
          {comments.map((c) => {
            const author = user(c.authorId)
            const mine = author?.org === role
            const isNew = !mine && c.createdAt > seen
            return (
              <li key={c.id} className={cx('flex gap-3', mine && 'flex-row-reverse')}>
                <Avatar user={author} size="md" />
                <div className={cx('max-w-[80%]', mine && 'text-right')}>
                  <p className="mb-1 text-xs text-muted">
                    <span className="font-semibold text-ink">{author?.name}</span> · {author?.org === 'atom' ? 'Atom' : 'Client'} · {fmtRelative(c.createdAt)}
                    {isNew && <span className="ml-1.5 rounded bg-rose-100 px-1 text-[10px] font-bold text-rose-700 uppercase">New</span>}
                  </p>
                  <div
                    className={cx(
                      'inline-block rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed',
                      c.internal ? 'border border-amber-200 bg-amber-50 text-amber-900' : mine ? 'bg-brand-600 text-on-brand' : 'border border-line bg-surface text-body',
                    )}
                  >
                    {c.internal && (
                      <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold tracking-wide text-amber-700 uppercase">
                        <Lock className="size-3" /> Internal note · hidden from client
                      </span>
                    )}
                    {c.text}
                  </div>
                  <AttachmentStrip fileIds={c.fileIds} className={cx('mt-2', mine && 'justify-end')} />
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDragging(true)
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={async (e) => {
          if (!e.dataTransfer.files.length) return
          e.preventDefault()
          setDragging(false)
          const { refs } = await ingestFiles(Array.from(e.dataTransfer.files), actor.user.id)
          addPending(refs)
        }}
        className={cx('mt-6 rounded-2xl border bg-surface p-3 shadow-card transition', dragging ? 'border-brand-500 ring-3 ring-brand-100' : internal ? 'border-amber-300' : 'border-line')}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={onPaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send()
          }}
          rows={2}
          placeholder={internal ? 'Internal note for the Atom team…' : role === 'client' ? 'Message the Atom team… paste a screenshot with Ctrl+V' : 'Message the client and team… paste a screenshot with Ctrl+V'}
          className="w-full resize-none bg-transparent text-sm text-ink outline-none placeholder:text-subtle"
          aria-label="Add comment"
        />
        {pending.length > 0 && (
          <div className="mb-2">
            <PendingChips files={pending} onRemove={(id) => setPending((p) => p.filter((f) => f.id !== id))} />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-2">
          <span className="flex flex-wrap items-center gap-3">
            <AttachButton onFiles={addPending} label="Attach file" />
            {role === 'atom' ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-body">
                <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="accent-amber-600" />
                <Lock className="size-3.5 text-amber-600" /> Internal note (hidden from client)
              </label>
            ) : (
              <span className="text-xs text-muted">Visible to the Atom team on this creative</span>
            )}
          </span>
          <Button variant="primary" size="sm" icon={Send} onClick={send} disabled={!text.trim() && !pending.length}>
            Send
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Approvals ─────────────────────────────────────────────────────────────

/** Before the first submission: the gates this creative will pass, who owns each, and where it is now. */
function ApprovalPath({ task }: { task: Task }) {
  const { state, user } = useStore()
  const project = state.projects.find((p) => p.id === task.projectId)
  const reviewer = state.users.find((u) => u.org === 'client' && u.clientId === project?.clientId)
  const lead = state.users.find((u) => u.id === project?.ownerId) ?? state.users[0]
  const uploaded = task.versions.length > 0
  const steps = [
    { label: 'Version 1 uploaded', who: user(task.assigneeId)?.name ?? 'Owner to be assigned', done: uploaded },
    { label: 'Internal review', who: lead.name, done: false, now: uploaded },
    { label: 'Client review', who: reviewer?.name ?? 'Client reviewer', done: false },
    { label: 'Approved', who: reviewer?.name ?? 'Client reviewer', done: false },
    { label: 'Delivered', who: 'Atom', done: false },
  ]
  const current = uploaded ? 1 : 0
  return (
    <div className="card p-5">
      <p className="text-sm text-muted">Nothing has been submitted for client review yet. This is the path the creative will take:</p>
      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
        {steps.map((s, i) => (
          <li key={s.label} className={cx('rounded-xl border px-3 py-3', i === current ? 'border-brand-300 bg-brand-50' : s.done ? 'border-emerald-200 bg-emerald-50/50' : 'border-line')}>
            <p className={cx('flex items-center gap-1.5 text-xs font-semibold', i === current ? 'text-brand-700' : s.done ? 'text-emerald-700' : 'text-muted')}>
              {s.done ? <CircleCheck className="size-3.5" /> : <span className="flex size-3.5 items-center justify-center rounded-full border border-current text-[9px]">{i + 1}</span>}
              {s.label}
            </p>
            <p className="mt-1 truncate text-[11px] text-muted">{s.who}</p>
            {i === current && <p className="mt-1 text-[11px] font-semibold text-brand-700">You are here</p>}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** "What was submitted": one version with its file, note, sign-off trail and the feedback given on it. */
export function VersionPeek({ task, number, onClose, onOpenCreative }: { task: Task; number: number | null; onClose: () => void; onOpenCreative?: (n: number) => void }) {
  const { state, role, user } = useStore()
  const v = number === null ? undefined : visibleVersions(task, role).find((x) => x.number === number)
  const file = state.files.find((f) => f.id === v?.fileIds[0])
  const given = state.feedback.filter((f) => f.taskId === task.id && f.versionNumber === number)
  const fixed = state.feedback.filter((f) => v?.addressesFeedbackIds.includes(f.id))
  const trail = state.approvals.filter((a) => a.taskId === task.id && a.versionNumber === number).sort((a, b) => a.at.localeCompare(b.at))
  const label = { sent_to_client: 'Submitted for client review', changes_requested: 'Changes requested', approved: 'Approved', delivered: 'Delivered' }
  const tone = { sent_to_client: 'violet', changes_requested: 'rose', approved: 'emerald', delivered: 'teal' } as const
  return (
    <Modal
      open={!!v}
      onClose={onClose}
      size="xl"
      title={v ? `${task.code} · Version ${v.number}` : ''}
      description={v ? `${task.title} · uploaded by ${user(v.uploadedBy)?.name}, ${fmtDateTime(v.uploadedAt)}` : ''}
      footer={
        v && (
          <>
            {file && <DownloadButton file={file} />}
            {onOpenCreative && (
              <Button variant="primary" icon={Eye} onClick={() => onOpenCreative(v.number)}>
                Open in Creative tab
              </Button>
            )}
          </>
        )
      }
    >
      {v && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="self-start overflow-hidden rounded-xl border border-line bg-soft">
            <FilePreview file={file} controls className="max-h-[60vh] w-full" />
          </div>
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <VersionStatusBadge v={v} role={role} />
              {v === task.versions.at(-1) && <Badge tone="emerald">Latest</Badge>}
            </div>
            {v.note && <p className="rounded-lg bg-soft/70 px-3 py-2 text-body">{v.note}</p>}
            <div>
              <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Sign-off trail</p>
              <ol className="space-y-1.5">
                <li className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-body">Uploaded by {user(v.uploadedBy)?.name}</span>
                  <span className="text-muted">{fmtDateTime(v.uploadedAt)}</span>
                </li>
                {trail.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5">
                      <Badge tone={tone[a.action]}>{label[a.action]}</Badge>
                      <span className="text-body">{user(a.userId)?.name}</span>
                    </span>
                    <span className="text-muted">{fmtDateTime(a.at)}</span>
                  </li>
                ))}
              </ol>
            </div>
            {fixed.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold tracking-wide text-emerald-700 uppercase">Fixes from Version {fixed[0].versionNumber}</p>
                <ul className="space-y-1">
                  {fixed.map((f) => (
                    <li key={f.id} className="flex gap-1.5 text-body">
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {f.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {given.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold tracking-wide text-rose-700 uppercase">Client feedback on this version</p>
                <ul className="space-y-2">
                  {given.map((f) => (
                    <li key={f.id} className="text-body">
                      • {f.text}
                      <AttachmentStrip fileIds={f.fileIds} className="mt-1.5" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

function DownloadButton({ file }: { file: FileRef }) {
  const download = useDownload()
  return (
    <Button variant="secondary" icon={Download} onClick={() => download(file)}>
      Download
    </Button>
  )
}

export function ApprovalsPanel({
  task,
  actions,
  onOpenCreative,
}: {
  task: Task
  actions: React.ReactNode
  onOpenCreative?: (n: number) => void
}) {
  const { state, role, user } = useStore()
  const [peek, setPeek] = useState<number | null>(null)
  const history = state.approvals.filter((a) => a.taskId === task.id)
  // Which version each approval stage points at, so the stage chips open it too.
  const lastOf = (action: string) => history.find((a) => a.action === action)?.versionNumber
  const stageVersion: Partial<Record<(typeof order)[number], number>> = {
    awaiting_client_review: lastOf('sent_to_client'),
    revision_requested: lastOf('changes_requested'),
    approved: lastOf('approved'),
  }
  const order = ['awaiting_submission', 'awaiting_client_review', 'revision_requested', 'approved'] as const
  const label = { sent_to_client: 'Submitted for client review', changes_requested: 'Changes requested', approved: 'Approved', delivered: 'Delivered' }
  const tone = { sent_to_client: 'violet', changes_requested: 'rose', approved: 'emerald', delivered: 'teal' } as const
  return (
    <div className="space-y-6">
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">Current approval status</p>
            <p className="mt-1 text-xl font-semibold text-ink">{task.status === 'delivered' ? 'Approved & delivered' : APPROVAL_META[task.approvalStatus].label}</p>
            {task.approvedBy && (
              <p className="mt-1 text-sm text-muted">
                Approved by <span className="font-medium text-ink">{user(task.approvedBy)?.name}</span> on {fmtDateTime(task.approvedAt)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
        <ol className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-4">
          {order.map((s) => {
            const active = task.approvalStatus === s
            const n = stageVersion[s]
            return (
              <li key={s}>
                <button
                  disabled={n === undefined}
                  onClick={() => n !== undefined && setPeek(n)}
                  title={n !== undefined ? `Open Version ${n}` : undefined}
                  className={cx(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition',
                    active ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-line text-muted',
                    n !== undefined ? 'cursor-pointer hover:border-brand-300 hover:text-ink' : 'cursor-default',
                  )}
                >
                  <span>
                    <span className={cx('mr-1.5 inline-block size-2 rounded-full', active ? 'bg-brand-600' : 'bg-line-strong')} />
                    {APPROVAL_META[s].label}
                  </span>
                  {n !== undefined && (
                    <span className="flex items-center gap-1 rounded bg-surface/70 px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                      V{n} <Eye className="size-3" />
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>
      </section>
      <section>
        <SectionTitle count={history.length}>Approval history</SectionTitle>
        {history.length === 0 ? (
          <ApprovalPath task={task} />
        ) : (
          <div className="card scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted">
                  <th className="py-2.5 pr-3 pl-5">Action</th>
                  <th className="px-3 py-2.5">Version</th>
                  <th className="px-3 py-2.5">By</th>
                  <th className="px-3 py-2.5">When</th>
                  <th className="py-2.5 pr-5 pl-3">Note</th>
                </tr>
              </thead>
              <tbody>
                {history.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setPeek(a.versionNumber)}
                    onKeyDown={(e) => e.key === 'Enter' && setPeek(a.versionNumber)}
                    tabIndex={0}
                    title={`Open Version ${a.versionNumber}`}
                    className="cursor-pointer border-b border-line last:border-0 hover:bg-soft/60"
                  >
                    <td className="py-3 pr-3 pl-5">
                      <Badge tone={tone[a.action]}>{label[a.action]}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium text-brand-700">
                        V{a.versionNumber} <Eye className="size-3.5" />
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <UserChip user={user(a.userId)} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-body">{fmtDateTime(a.at)}</td>
                    <td className="py-3 pr-5 pl-3 text-muted">{a.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-muted">Click any row or stage to see exactly what was submitted.{role === 'atom' && ' The approval record is visible to both Atom and the client.'}</p>
      <VersionPeek
        task={task}
        number={peek}
        onClose={() => setPeek(null)}
        onOpenCreative={
          onOpenCreative &&
          ((n) => {
            setPeek(null)
            onOpenCreative(n)
          })
        }
      />
    </div>
  )
}

// ─── Subtasks (Atom only) ──────────────────────────────────────────────────

export function SubtasksPanel({ task }: { task: Task }) {
  const { state, run, actor, user } = useStore()
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState(task.assigneeId ?? '')
  const [childOf, setChildOf] = useState<string | null>(null)
  const [childTitle, setChildTitle] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const team = state.users.filter((u) => u.org === 'atom')
  const done = task.subtasks.filter((s) => s.done).length
  const pct = progress(task)
  const depth = (id?: string): number => (id ? 1 + depth(task.subtasks.find((x) => x.id === id)?.parentId) : 0)
  const hidden = (s: Subtask) => {
    let p = s.parentId
    while (p) {
      if (collapsed.has(p)) return true
      p = task.subtasks.find((x) => x.id === p)?.parentId
    }
    return false
  }
  const hours = (n: number) => run((s) => logTime(s, task.id, n, actor), `${n} h logged`)

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <section className="card overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <p className="text-sm font-semibold text-ink">
            Subtasks <span className="ml-1 text-muted">{done}/{task.subtasks.length} done</span>
          </p>
          <span className="flex items-center gap-1 text-xs text-muted">
            <Lock className="size-3.5" /> Internal working detail, not shown to the client
          </span>
        </header>
        {task.subtasks.length === 0 && <p className="px-5 py-6 text-sm text-muted">No subtasks yet. Break the work down below and give each piece an owner.</p>}
        <ul>
          {task.subtasks.filter((s) => !hidden(s)).map((s) => {
            const d = depth(s.parentId)
            const kids = task.subtasks.some((x) => x.parentId === s.id)
            const due = s.dueAt ? fmtDue(s.dueAt, s.done) : null
            return (
              <li key={s.id}>
                <div className="group flex items-center gap-2 border-b border-line py-2 pr-4 hover:bg-soft/50" style={{ paddingLeft: 16 + d * 24 }}>
                  {kids ? (
                    <button
                      onClick={() => setCollapsed((c) => { const n = new Set(c); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })}
                      className="rounded p-0.5 text-subtle hover:text-ink"
                      aria-label={collapsed.has(s.id) ? 'Expand' : 'Collapse'}
                    >
                      {collapsed.has(s.id) ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                  ) : (
                    <span className="w-5" />
                  )}
                  <button onClick={() => run((st) => toggleSubtask(st, task.id, s.id, actor))} aria-label={s.done ? 'Mark incomplete' : 'Mark complete'}>
                    {s.done ? <CircleCheck className="size-[18px] text-emerald-600" /> : <Circle className="size-[18px] text-subtle hover:text-brand-600" />}
                  </button>
                  <span className={cx('min-w-0 flex-1 truncate text-sm', s.done ? 'text-muted line-through' : 'text-ink')}>{s.title}</span>
                  <select
                    value={s.assigneeId ?? ''}
                    onChange={(e) => run((st) => updateSubtask(st, task.id, s.id, { assigneeId: e.target.value || undefined }, actor))}
                    className="hidden w-32 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs text-body hover:border-line sm:block"
                    aria-label={`Owner of ${s.title}`}
                  >
                    <option value="">Unassigned</option>
                    {team.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                  <Avatar user={user(s.assigneeId)} size="xs" />
                  <input
                    type="date"
                    value={s.dueAt ? toDateInput(s.dueAt) : ''}
                    onChange={(e) => run((st) => updateSubtask(st, task.id, s.id, { dueAt: e.target.value ? new Date(e.target.value + 'T18:00:00').toISOString() : undefined }, actor))}
                    className={cx('w-[118px] rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs hover:border-line', due?.overdue ? 'font-semibold text-rose-600' : 'text-muted')}
                    aria-label={`Due date of ${s.title}`}
                  />
                  <button onClick={() => { setChildOf(s.id); setChildTitle('') }} className="rounded p-1 text-subtle opacity-0 group-hover:opacity-100 hover:bg-soft hover:text-ink" title="Add a subtask under this one" aria-label="Add nested subtask">
                    <Plus className="size-3.5" />
                  </button>
                  <button onClick={() => run((st) => deleteSubtask(st, task.id, s.id, actor), 'Subtask removed')} className="rounded p-1 text-subtle opacity-0 group-hover:opacity-100 hover:bg-soft hover:text-rose-600" aria-label="Delete subtask">
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                {childOf === s.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (run((st) => addSubtask(st, task.id, { title: childTitle, parentId: s.id, assigneeId: s.assigneeId }, actor), 'Subtask added')) setChildOf(null)
                    }}
                    className="flex items-center gap-2 border-b border-line bg-brand-50/40 py-2 pr-4"
                    style={{ paddingLeft: 40 + (d + 1) * 24 }}
                  >
                    <input autoFocus value={childTitle} onChange={(e) => setChildTitle(e.target.value)} placeholder={`Subtask under “${s.title}”`} className="field h-8 flex-1 py-1 text-sm" />
                    <Button size="sm" variant="primary" type="submit">
                      Add
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setChildOf(null)}>
                      Cancel
                    </Button>
                  </form>
                )}
              </li>
            )
          })}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (run((st) => addSubtask(st, task.id, { title, assigneeId: assignee }, actor), 'Subtask added')) setTitle('')
          }}
          className="flex flex-wrap items-center gap-2 px-4 py-3"
        >
          <Plus className="size-4 text-subtle" />
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a subtask…" className="field h-9 min-w-48 flex-1 py-1" aria-label="New subtask" />
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="field h-9 w-40 py-1 text-sm" aria-label="Owner">
            <option value="">Unassigned</option>
            {team.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="secondary" disabled={!title.trim()}>
            Add
          </Button>
        </form>
      </section>

      <aside className="space-y-4">
        <section className="card p-5">
          <p className="text-sm text-muted">Progress</p>
          <p className="mt-1 text-[32px] leading-none font-bold tracking-tight text-ink">{pct}%</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-soft">
            <div className={cx('h-full rounded-full', pct === 100 ? 'bg-emerald-500' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">Blends the stage with the subtask checklist.</p>
        </section>
        <section className="card p-5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Clock3 className="size-4 text-brand-700" /> Time
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted">Estimate</dt>
              <dd>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={task.estimateHours ?? 0}
                  onChange={(e) => run((st) => setEstimate(st, task.id, Number(e.target.value), actor))}
                  className="w-16 rounded-md border border-line bg-surface px-1.5 py-0.5 text-right text-sm text-ink"
                  aria-label="Estimated hours"
                />{' '}
                h
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Logged</dt>
              <dd className={cx('font-semibold', (task.loggedHours ?? 0) > (task.estimateHours ?? Infinity) ? 'text-rose-600' : 'text-ink')}>{task.loggedHours ?? 0} h</dd>
            </div>
          </dl>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-soft">
            <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.min(100, ((task.loggedHours ?? 0) / Math.max(task.estimateHours ?? 1, 0.1)) * 100)}%` }} />
          </div>
          <div className="mt-3 flex gap-1.5">
            {[0.5, 1, 2].map((n) => (
              <Button key={n} size="sm" variant="secondary" onClick={() => hours(n)}>
                +{n} h
              </Button>
            ))}
          </div>
        </section>
      </aside>
    </div>
  )
}

// ─── Activity ──────────────────────────────────────────────────────────────

export function ActivityPanel({ task }: { task: Task }) {
  const { state, role } = useStore()
  const items = visibleActivity(state, task.id, role)
  return (
    <div className="max-w-3xl">
      {role === 'atom' && <p className="mb-4 text-xs text-muted">Entries marked internal (e.g. uploads awaiting internal review) are hidden from the client’s revision history.</p>}
      {items.length ? <ActivityFeed items={items.map((a) => ({ ...a, message: `${a.message}${role === 'atom' && a.visibility === 'atom' ? ' · internal' : ''} · ${fmtDateTime(a.at)}` }))} /> : <EmptyState icon={RefreshCw} title="No activity yet" />}
    </div>
  )
}

// ─── Files ─────────────────────────────────────────────────────────────────

export function FilesPanel({ task, onUpload, canUpload }: { task: Task; onUpload?: () => void; canUpload?: boolean }) {
  const { state, role, user, run, actor } = useStore()
  const files = visibleFiles(state, task, role).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
  const [preview, setPreview] = useState<FileRef | null>(null)
  const [addingRef, setAddingRef] = useState(false)
  const download = useDownload()
  const latestN = Math.max(0, ...visibleVersions(task, role).map((v) => v.number))

  const kindBadge = (f: FileRef) =>
    f.kind === 'final' ? (
      <Badge tone="teal">Final deliverable · V{f.versionNumber}</Badge>
    ) : f.kind === 'reference' ? (
      <Badge tone="gray">Reference</Badge>
    ) : f.kind === 'attachment' ? (
      <Badge tone="amber">Shared in conversation</Badge>
    ) : (
      <Badge tone={f.versionNumber === latestN ? 'emerald' : 'slate'}>
        Version {f.versionNumber}
        {f.versionNumber === latestN ? ' · Latest' : ''}
      </Badge>
    )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">All files for this creative: references, files shared in the conversation, every submitted version and the final deliverables.</p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={Paperclip} onClick={() => setAddingRef((v) => !v)}>
            Add reference file
          </Button>
          {canUpload && onUpload && (
            <Button variant="primary" size="sm" icon={Upload} onClick={onUpload}>
              Upload creative version
            </Button>
          )}
        </div>
      </div>
      {addingRef && (
        <Dropzone
          compact
          label="Drop reference files here or browse"
          onFiles={(refs) => {
            if (run((s) => addReferenceFiles(s, task.id, refs, actor), `${refs.length} reference file${refs.length > 1 ? 's' : ''} added`)) setAddingRef(false)
          }}
        />
      )}
      {files.length === 0 ? (
        <EmptyState icon={FileStack} title="No files yet" />
      ) : (
        <div className="card scroll-thin overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-semibold text-muted">
                <th className="py-2.5 pr-3 pl-5">File</th>
                <th className="px-3 py-2.5">Label</th>
                <th className="px-3 py-2.5">Uploaded by</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Type · size</th>
                <th className="py-2.5 pr-5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id} className="border-b border-line last:border-0">
                  <td className="py-2.5 pr-3 pl-5">
                    <button onClick={() => setPreview(f)} className="flex items-center gap-3 text-left">
                      <FilePreview file={f} className="h-10 w-14 shrink-0 rounded-md border border-line" />
                      <span className="max-w-[220px] truncate font-medium text-ink hover:text-brand-700">{f.name}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5">{kindBadge(f)}</td>
                  <td className="px-3 py-2.5 text-body">{user(f.uploadedBy)?.name}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-body">{fmtDateTime(f.uploadedAt)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                    {fileTypeLabel(f.mime, f.name)} · {fmtBytes(f.size)}
                  </td>
                  <td className="py-2.5 pr-5 pl-3">
                    <span className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" icon={Eye} onClick={() => setPreview(f)}>
                        Preview
                      </Button>
                      <Button variant="ghost" size="sm" icon={Download} onClick={() => download(f)}>
                        Download
                      </Button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
