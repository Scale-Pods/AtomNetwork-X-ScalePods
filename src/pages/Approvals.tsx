import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CircleCheck, Eye, PackageCheck, RefreshCw, Send, Stamp } from 'lucide-react'
import type { Task } from '../domain/types'
import { latestVersion } from '../domain/workflow'
import { useStore } from '../state/store'
import { fmtDateTime, fmtRelative } from '../lib/format'
import { Badge, Button, EmptyState, PageHeader, SectionTitle, UserChip } from '../components/ui/kit'
import { DueLabel, useProjectName } from '../components/task/bits'
import { FilePreview } from '../components/ui/files'
import { ApproveDialog, DeliverDialog, RequestChangesModal, SendToClientDialog } from '../components/task/modals'

type Pending = { kind: 'approve' | 'request' | 'deliver' | 'send'; task: Task } | null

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
            {project(t.projectId)} · Version {latestVersion(t)?.number ?? '—'}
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
        title={role === 'client' ? 'Approvals' : 'Approvals'}
        subtitle={role === 'client' ? 'Creatives waiting for your decision, and everything you have approved.' : 'Every approval gate in one place: internal sign-off, client decisions and final delivery.'}
      />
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
                        <Link to={`/tasks/${t.id}?tab=approvals`} className="font-medium text-ink hover:text-brand-700">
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
