import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, CircleCheck, Eye, PackageCheck, RefreshCw, Send, Stamp } from 'lucide-react'
import type { FileRef, Task } from '../domain/types'
import { latestVersion } from '../domain/workflow'
import { useStore } from '../state/store'
import { cx, fmtDateTime, fmtRelative } from '../lib/format'
import { Badge, Button, EmptyState, PageHeader, SectionTitle, UserChip } from '../components/ui/kit'
import { DueLabel, useProjectName } from '../components/task/bits'
import { FilePreview, FilePreviewModal } from '../components/ui/files'
import { ApproveDialog, DeliverDialog, RequestChangesModal, SendToClientDialog } from '../components/task/modals'

type Pending = { kind: 'approve' | 'request' | 'deliver' | 'send'; task: Task } | null

/** Client review queue: step through every creative awaiting a decision without leaving the page. */
function ReviewQueue({ list, onDecide }: { list: Task[]; onDecide: (p: Pending) => void }) {
  const { state, role } = useStore()
  const project = useProjectName()
  const [sel, setSel] = useState(0)
  const [preview, setPreview] = useState<FileRef | null>(null)
  const i = Math.min(sel, list.length - 1)
  const t = list[i]
  if (!t) return null
  const v = latestVersion(t)!
  const file = state.files.find((f) => f.id === v.fileIds[0])
  const fixed = state.feedback.filter((f) => v.addressesFeedbackIds.includes(f.id))
  return (
    <section className="card mb-6 overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Eye className="size-4 text-violet-600" /> Review queue
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">{list.length} waiting</span>
        </p>
        <span className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={ChevronLeft} disabled={i === 0} onClick={() => setSel(i - 1)} aria-label="Previous creative" />
          <span className="text-xs font-medium text-muted tabular-nums">
            {i + 1} of {list.length}
          </span>
          <Button size="sm" variant="ghost" icon={ChevronRight} disabled={i === list.length - 1} onClick={() => setSel(i + 1)} aria-label="Next creative" />
        </span>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)]">
        <ul className="scroll-thin max-h-[520px] overflow-y-auto border-b border-line lg:border-r lg:border-b-0">
          {list.map((x, n) => (
            <li key={x.id}>
              <button onClick={() => setSel(n)} className={cx('flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-0', n === i ? 'bg-lav-50' : 'hover:bg-soft/60')}>
                <FilePreview file={state.files.find((f) => f.id === latestVersion(x)?.fileIds[0])} className="h-11 w-16 shrink-0 rounded-md border border-line" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-subtle">
                    {x.code} · V{latestVersion(x)?.number}
                  </span>
                  <span className={cx('block truncate text-sm', n === i ? 'font-semibold text-ink' : 'font-medium text-body')}>{x.title}</span>
                  <span className="block text-[11px] text-muted">sent {fmtRelative(latestVersion(x)?.sentToClientAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-w-0 p-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
            <button onClick={() => setPreview(file ?? null)} className="self-start overflow-hidden rounded-xl border border-line bg-soft" aria-label="Open full preview">
              <FilePreview file={file} className="max-h-[400px] w-full" />
            </button>
            <div className="min-w-0 space-y-4">
              <div>
                <p className="text-[11px] font-semibold text-subtle">
                  {t.code} · {project(t.projectId)}
                </p>
                <Link to={`/tasks/${t.id}`} className="mt-0.5 block text-lg leading-snug font-bold text-ink hover:text-brand-700">
                  {t.title}
                </Link>
                <p className="mt-1 text-xs text-muted">
                  Version {v.number} · sent {fmtDateTime(v.sentToClientAt)}
                </p>
                <DueLabel task={t} className="mt-1" />
              </div>
              {v.note && <p className="rounded-lg bg-soft/70 px-3 py-2 text-sm text-body">{v.note}</p>}
              {fixed.length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-emerald-700">What changed since your last review</p>
                  <ul className="space-y-1">
                    {fixed.map((f) => (
                      <li key={f.id} className="flex gap-1.5 text-sm text-body">
                        <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" /> {f.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <details className="text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-muted">Original brief</summary>
                <p className="mt-1.5 line-clamp-6 whitespace-pre-line text-body">{t.description}</p>
              </details>
              {role === 'client' && (
                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  <Button variant="success" icon={CircleCheck} onClick={() => onDecide({ kind: 'approve', task: t })}>
                    Approve
                  </Button>
                  <Button icon={RefreshCw} onClick={() => onDecide({ kind: 'request', task: t })}>
                    Request changes
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </section>
  )
}

export function Approvals() {
  const { tasks, state, role, user } = useStore()
  const project = useProjectName()
  const [pending, setPending] = useState<Pending>(null)
  const ids = new Set(tasks.map((t) => t.id))
  const log = state.approvals.filter((a) => ids.has(a.taskId)).slice(0, 25)
  const thumb = (t: Task) => state.files.find((f) => f.id === latestVersion(t)?.fileIds[0])

  const Row = ({ t, children, note }: { t: Task; children: React.ReactNode; note?: string }) => (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 sm:flex-row sm:items-center">
      <Link to={`/tasks/${t.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <FilePreview file={thumb(t)} className="h-14 w-24 shrink-0 rounded-lg border border-line" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink hover:text-brand-700">{t.title}</span>
          <span className="block truncate text-xs text-muted">
            <span className="font-semibold text-subtle">{t.code}</span> · {project(t.projectId)} · Version {latestVersion(t)?.number ?? '—'}
            {note && ` · ${note}`}
          </span>
          <DueLabel task={t} className="mt-1" />
        </span>
      </Link>
      <div className="flex flex-wrap gap-2">{children}</div>
    </li>
  )

  const group = (title: string, icon: typeof Eye, list: Task[], render: (t: Task) => React.ReactNode, empty: string) => (
    <section className="card p-5">
      <SectionTitle count={list.length}>
        <span className="flex items-center gap-2">
          {(() => {
            const I = icon
            return <I className="size-4 text-muted" />
          })()}
          {title}
        </span>
      </SectionTitle>
      {list.length ? <ul className="space-y-2">{list.map(render)}</ul> : <p className="rounded-lg bg-soft/60 px-3 py-3 text-sm text-muted">{empty}</p>}
    </section>
  )

  return (
    <>
      <PageHeader
        title="Approvals"
        accent={role === 'client' ? 'for you' : 'hub'}
        subtitle={role === 'client' ? 'Creatives waiting for your decision, and everything you have approved. Step through the queue and decide on each one.' : 'Every approval gate in one place: internal sign-off, client decisions and final delivery.'}
      />
      {role === 'client' && <ReviewQueue list={tasks.filter((t) => t.status === 'client_review').sort((a, b) => a.dueAt.localeCompare(b.dueAt))} onDecide={setPending} />}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {role === 'client' ? (
          <>
            {group(
              'Awaiting your review',
              Eye,
              tasks.filter((t) => t.status === 'client_review'),
              (t) => (
                <Row key={t.id} t={t} note={`sent ${fmtRelative(latestVersion(t)?.sentToClientAt)}`}>
                  <Button size="sm" icon={RefreshCw} onClick={() => setPending({ kind: 'request', task: t })}>
                    Request Changes
                  </Button>
                  <Button size="sm" variant="success" icon={CircleCheck} onClick={() => setPending({ kind: 'approve', task: t })}>
                    Approve
                  </Button>
                </Row>
              ),
              'Nothing is waiting for your review.',
            )}
            {group(
              'Changes in progress',
              RefreshCw,
              tasks.filter((t) => t.status === 'revision_required'),
              (t) => (
                <Row key={t.id} t={t} note="Atom is applying your feedback">
                  <Link to={`/tasks/${t.id}`}>
                    <Button size="sm" iconRight={ArrowRight}>
                      View
                    </Button>
                  </Link>
                </Row>
              ),
              'No revisions in progress.',
            )}
            {group(
              'Approved by you',
              CircleCheck,
              tasks.filter((t) => t.status === 'approved' || t.status === 'delivered'),
              (t) => (
                <Row key={t.id} t={t} note={`approved ${fmtRelative(t.approvedAt)}`}>
                  <Badge tone={t.status === 'delivered' ? 'teal' : 'emerald'}>{t.status === 'delivered' ? 'Delivered' : 'Approved'}</Badge>
                </Row>
              ),
              'No approvals yet.',
            )}
          </>
        ) : (
          <>
            {group(
              'Ready to deliver',
              PackageCheck,
              tasks.filter((t) => t.status === 'approved'),
              (t) => (
                <Row key={t.id} t={t} note={`approved by ${user(t.approvedBy)?.name}`}>
                  <Button size="sm" variant="success" icon={PackageCheck} onClick={() => setPending({ kind: 'deliver', task: t })}>
                    Mark as Delivered
                  </Button>
                </Row>
              ),
              'No approved creatives waiting for delivery.',
            )}
            {group(
              'Internal sign-off needed',
              Stamp,
              tasks.filter((t) => t.status === 'internal_review'),
              (t) => (
                <Row key={t.id} t={t} note={`uploaded by ${user(latestVersion(t)?.uploadedBy)?.name}`}>
                  <Button size="sm" variant="primary" icon={Send} onClick={() => setPending({ kind: 'send', task: t })}>
                    Approve & send
                  </Button>
                </Row>
              ),
              'Nothing waiting for internal review.',
            )}
            {group(
              'Awaiting client review',
              Eye,
              tasks.filter((t) => t.status === 'client_review'),
              (t) => (
                <Row key={t.id} t={t} note={`sent ${fmtRelative(latestVersion(t)?.sentToClientAt)}`}>
                  <Badge tone="violet">With client</Badge>
                </Row>
              ),
              'Nothing with the client.',
            )}
            {group(
              'Revision requested',
              RefreshCw,
              tasks.filter((t) => t.status === 'revision_required'),
              (t) => (
                <Row key={t.id} t={t} note={`${state.feedback.filter((f) => f.taskId === t.id && f.status === 'open').length} open points`}>
                  <Link to={`/tasks/${t.id}?tab=feedback`}>
                    <Button size="sm" iconRight={ArrowRight}>
                      Action feedback
                    </Button>
                  </Link>
                </Row>
              ),
              'No open revision requests.',
            )}
          </>
        )}
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="px-5 pt-5">
          <SectionTitle>Approval log</SectionTitle>
        </div>
        {log.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={Stamp} title="No approval activity yet" />
          </div>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted">
                  <th className="py-2.5 pr-3 pl-5">Creative</th>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">By</th>
                  <th className="py-2.5 pr-5 pl-3">When</th>
                </tr>
              </thead>
              <tbody>
                {log.map((a) => {
                  const t = state.tasks.find((x) => x.id === a.taskId)!
                  const meta = {
                    sent_to_client: ['Submitted for review', 'violet'],
                    changes_requested: ['Changes requested', 'rose'],
                    approved: ['Approved', 'emerald'],
                    delivered: ['Delivered', 'teal'],
                  } as const
                  return (
                    <tr key={a.id} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-3 pl-5">
                        <Link to={`/tasks/${t.id}?tab=creative&v=${a.versionNumber}`} className="font-medium text-ink hover:text-brand-700" title={`Open Version ${a.versionNumber}`}>
                          {t.title}
                        </Link>
                        <span className="ml-1.5 text-xs text-muted">V{a.versionNumber}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={meta[a.action][1]}>{meta[a.action][0]}</Badge>
                      </td>
                      <td className="px-3 py-2.5">
                        <UserChip user={user(a.userId)} />
                      </td>
                      <td className="py-2.5 pr-5 pl-3 whitespace-nowrap text-muted">{fmtDateTime(a.at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pending && (
        <>
          <ApproveDialog task={pending.task} open={pending.kind === 'approve'} onClose={() => setPending(null)} />
          <RequestChangesModal task={pending.task} open={pending.kind === 'request'} onClose={() => setPending(null)} />
          <DeliverDialog task={pending.task} open={pending.kind === 'deliver'} onClose={() => setPending(null)} />
          <SendToClientDialog task={pending.task} open={pending.kind === 'send'} onClose={() => setPending(null)} />
        </>
      )}
    </>
  )
}
