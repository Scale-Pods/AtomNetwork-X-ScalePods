import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRightLeft,
  CircleCheck,
  Columns2,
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
import type { FileRef, Role, Task, Version, VersionStatus } from '../../domain/types'
import { addComment, addReferenceFiles, markConversationSeen } from '../../domain/actions'
import { APPROVAL_META, SOURCE_LABEL, visibleActivity, visibleComments, visibleFiles, visibleVersions, type Tone } from '../../domain/workflow'
import { useStore } from '../../state/store'
import { cx, fmtBytes, fmtDate, fmtDateTime, fmtRelative } from '../../lib/format'
import { fileTypeLabel } from '../../services/fileStore'
import { Avatar, Badge, Button, EmptyState, SectionTitle, StatusBadge, UserChip } from '../ui/kit'
import { Dropzone, FileIcon, FilePreview, FilePreviewModal, useDownload } from '../ui/files'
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

export function VersionsPanel({ task, onUpload, canUpload }: { task: Task; onUpload?: () => void; canUpload?: boolean }) {
  const { state, role, user } = useStore()
  const versions = visibleVersions(task, role)
  const [selected, setSelected] = useState<number | null>(null)
  const [compare, setCompare] = useState(false)
  const [preview, setPreview] = useState<FileRef | null>(null)
  const latest = versions[versions.length - 1]
  const current = versions.find((v) => v.number === selected) ?? latest
  const previous = versions.length > 1 ? versions[versions.length - 2] : undefined
  const fileOf = (v?: Version) => state.files.find((f) => f.id === v?.fileIds[0])

  useEffect(() => {
    setSelected(null)
  }, [versions.length])

  if (!latest)
    return (
      <EmptyState
        icon={FileStack}
        title={role === 'client' ? 'No creative shared yet' : 'No creative uploaded yet'}
        body={role === 'client' ? 'Atom will share the first rendition here once it passes their internal review.' : 'Upload the first rendition. It goes to internal review before the client sees it.'}
        action={canUpload && onUpload && <Button variant="primary" icon={Upload} onClick={onUpload}>Upload Version 1</Button>}
      />
    )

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
      {rounds.length === 0 && <EmptyState icon={MessageSquare} title="No feedback yet" body={role === 'client' ? 'When a creative is with you for review, use Request changes to send structured feedback.' : 'Client feedback will appear here, grouped by revision round.'} />}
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

  const send = () => {
    if (run((s) => addComment(s, task.id, text, internal, actor), internal ? 'Internal note added' : 'Comment posted')) {
      setText('')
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
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <div className={cx('mt-6 rounded-2xl border bg-surface p-3 shadow-card', internal ? 'border-amber-300' : 'border-line')}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send()
          }}
          rows={2}
          placeholder={internal ? 'Internal note for the Atom team…' : role === 'client' ? 'Message the Atom team…' : 'Message the client and team…'}
          className="w-full resize-none bg-transparent text-sm text-ink outline-none placeholder:text-subtle"
          aria-label="Add comment"
        />
        <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
          {role === 'atom' ? (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-body">
              <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="accent-amber-600" />
              <Lock className="size-3.5 text-amber-600" /> Internal note (hidden from client)
            </label>
          ) : (
            <span className="text-xs text-muted">Visible to the Atom team on this creative</span>
          )}
          <Button variant="primary" size="sm" icon={Send} onClick={send} disabled={!text.trim()}>
            Send
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Approvals ─────────────────────────────────────────────────────────────

export function ApprovalsPanel({
  task,
  actions,
}: {
  task: Task
  actions: React.ReactNode
}) {
  const { state, role, user } = useStore()
  const history = state.approvals.filter((a) => a.taskId === task.id)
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
            return (
              <li key={s} className={cx('rounded-xl border px-3 py-2.5 text-xs font-semibold', active ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-line text-muted')}>
                <span className={cx('mr-1.5 inline-block size-2 rounded-full', active ? 'bg-brand-600' : 'bg-line-strong')} />
                {APPROVAL_META[s].label}
              </li>
            )
          })}
        </ol>
      </section>
      <section>
        <SectionTitle count={history.length}>Approval history</SectionTitle>
        {history.length === 0 ? (
          <EmptyState icon={CircleCheck} title="No approval activity yet" body="Submissions, change requests, approvals and delivery are recorded here." />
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
                  <tr key={a.id} className="border-b border-line last:border-0">
                    <td className="py-3 pr-3 pl-5">
                      <Badge tone={tone[a.action]}>{label[a.action]}</Badge>
                    </td>
                    <td className="px-3 py-3 text-body">V{a.versionNumber}</td>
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
      {role === 'atom' && <p className="text-xs text-muted">The approval record is visible to both Atom and the client.</p>}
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
    ) : (
      <Badge tone={f.versionNumber === latestN ? 'emerald' : 'slate'}>
        Version {f.versionNumber}
        {f.versionNumber === latestN ? ' · Latest' : ''}
      </Badge>
    )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">All files for this creative: references, every submitted version and the final deliverables.</p>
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
