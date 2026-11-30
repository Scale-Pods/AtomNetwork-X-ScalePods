import { useEffect, useState } from 'react'
import { CircleCheck, ImagePlus, PackageCheck, Plus, Send, Trash2, Undo2, Upload } from 'lucide-react'
import type { FileRef, Task } from '../../domain/types'
import { approveCreative, markDelivered, newFileId, requestChanges, returnToDesigner, sendToClient, uploadVersion } from '../../domain/actions'
import { latestVersion } from '../../domain/workflow'
import { useStore } from '../../state/store'
import { Button, ConfirmDialog, Field, Modal } from '../ui/kit'
import { AttachButton, Dropzone, FilePreview, PendingChips, PendingFiles, usePasteFiles } from '../ui/files'
import { cx } from '../../lib/format'

/** Sample artwork for presenting without hunting for a file on disk. */
function sampleFor(task: Task, version: number, userId: string): FileRef {
  const key =
    task.id === 't_banner'
      ? version >= 2
        ? 'banner_v2'
        : 'banner_v1'
      : task.id === 't_perf'
        ? 'perf_ad_v2'
        : task.category === 'Social Videos' || task.category === 'In-app Videos'
          ? 'social_video_v1'
          : task.category === 'App Assets'
            ? 'onboarding_v1'
            : task.category === 'Performance Marketing Assets'
              ? 'landing_v1'
              : 'feature_banner_v1'
  const slug = task.title.toLowerCase().replace(/—.*$/, '').trim().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
  return {
    id: newFileId(),
    taskId: task.id,
    name: `${slug}-v${version}.png`,
    mime: 'image/png',
    size: 612_000 + version * 41_000,
    kind: 'creative',
    uploadedBy: userId,
    uploadedAt: new Date().toISOString(),
    seedAsset: key,
  }
}

export function UploadVersionModal({ task, open, onClose, demo }: { task: Task; open: boolean; onClose: () => void; demo?: boolean }) {
  const { state, run, actor } = useStore()
  const number = task.versions.length + 1
  const openFeedback = state.feedback.filter((f) => f.taskId === task.id && f.status === 'open')
  const [files, setFiles] = useState<FileRef[]>([])
  const [note, setNote] = useState('')
  const [addresses, setAddresses] = useState<string[]>([])
  const [sendNow, setSendNow] = useState(false)

  useEffect(() => {
    if (!open) return
    setFiles(demo ? [sampleFor(task, number, actor.user.id)] : [])
    setNote(demo ? 'Headline reduced, CTA moved under the copy, lighter background for clearer hierarchy.' : '')
    setAddresses(openFeedback.map((f) => f.id))
    setSendNow(!!demo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, demo])

  const submit = () => {
    const ok = run(
      (s) => {
        let next = uploadVersion(s, task.id, files, note, addresses, actor)
        if (sendNow) next = sendToClient(next, task.id, actor)
        return next
      },
      sendNow ? [`Version ${number} sent to the client`, 'Internal review approved by you as project lead.'] : [`Version ${number} uploaded`, 'It is now in Internal Review.'],
    )
    if (ok) onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Upload Version ${number}`}
      description={number === 1 ? 'Upload the first rendition. It goes to internal review before the client sees it.' : 'Upload the revised creative. Previous versions stay in the history.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={sendNow ? Send : Upload} disabled={!files.length} onClick={submit}>
            {sendNow ? `Upload & send to client` : `Upload Version ${number}`}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <Dropzone onFiles={(refs) => setFiles((f) => [...f, ...refs])} />
          <div className="mt-2 flex justify-end">
            <button onClick={() => setFiles((f) => [...f, sampleFor(task, number, actor.user.id)])} className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-700">
              <ImagePlus className="size-3.5" /> Use sample artwork for the demo
            </button>
          </div>
          <PendingFiles files={files} onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))} />
        </div>
        <Field label="What changed in this version?">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="field resize-none" placeholder="e.g. Headline reduced, CTA moved below the copy" />
        </Field>
        {openFeedback.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Feedback this version addresses</legend>
            <ul className="space-y-1.5">
              {openFeedback.map((f) => (
                <li key={f.id}>
                  <label className={cx('flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm', addresses.includes(f.id) ? 'border-brand-200 bg-brand-50/60' : 'border-line')}>
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-brand-600"
                      checked={addresses.includes(f.id)}
                      onChange={(e) => setAddresses((a) => (e.target.checked ? [...a, f.id] : a.filter((x) => x !== f.id)))}
                    />
                    <span>
                      <span className="text-ink">{f.text}</span>
                      <span className="block text-xs text-muted">From Round {f.versionNumber} (Version {f.versionNumber})</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-soft/60 p-3">
          <input type="checkbox" className="mt-0.5 accent-brand-600" checked={sendNow} onChange={(e) => setSendNow(e.target.checked)} />
          <span className="text-sm">
            <span className="font-medium text-ink">Approve internally and send to the client now</span>
            <span className="block text-xs text-muted">As project lead you can sign off the internal review in the same step. Leave unticked to review it first.</span>
          </span>
        </label>
      </div>
    </Modal>
  )
}

export function RequestChangesModal({ task, open, onClose, prefill }: { task: Task; open: boolean; onClose: () => void; prefill?: string[] }) {
  const { run, actor } = useStore()
  const v = latestVersion(task)
  const [items, setItems] = useState<string[]>([''])
  const [shots, setShots] = useState<FileRef[][]>([[]])
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      const start = prefill?.length ? prefill : ['']
      setItems(start)
      setShots(start.map(() => []))
      setError('')
    }
  }, [open, prefill])

  const addShots = (i: number) => (refs: FileRef[]) => setShots((s) => s.map((x, j) => (j === i ? [...x, ...refs] : x)))

  const submit = () => {
    if (!items.some((i) => i.trim()) && !shots.some((s) => s.length)) {
      setError('Add at least one feedback point so Atom knows what to change.')
      return
    }
    const ok = run((s) => requestChanges(s, task.id, items.map((text, i) => ({ text, files: shots[i] ?? [] })), actor), ['Changes requested', 'Atom has been notified and the creative is back in production.'])
    if (ok) onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Request changes"
      description={`Your feedback is recorded against Version ${v?.number ?? 1} of “${task.title}”. Add one point per change so nothing gets missed.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Send} onClick={submit}>
            Send feedback & request changes
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_minmax(0,1fr)]">
        <div className="hidden md:block">
          <FilePreviewForVersion task={task} />
        </div>
        <div>
          <ol className="space-y-2">
            {items.map((it, i) => (
              <FeedbackPoint
                key={i}
                index={i}
                text={it}
                shots={shots[i] ?? []}
                canRemove={items.length > 1}
                onText={(t) => {
                  setError('')
                  setItems((x) => x.map((v, j) => (j === i ? t : v)))
                }}
                onShots={addShots(i)}
                onRemoveShot={(id) => setShots((s) => s.map((x, j) => (j === i ? x.filter((f) => f.id !== id) : x)))}
                onRemove={() => {
                  setItems((x) => x.filter((_, j) => j !== i))
                  setShots((s) => s.filter((_, j) => j !== i))
                }}
              />
            ))}
          </ol>
          <Button
            variant="ghost"
            size="sm"
            icon={Plus}
            className="mt-2"
            onClick={() => {
              setItems((x) => [...x, ''])
              setShots((s) => [...s, []])
            }}
          >
            Add another point
          </Button>
          <p className="mt-2 text-xs text-muted">Tip: to show what you mean, copy a screenshot and paste it into a point with Ctrl+V, or attach an image.</p>
          {error && <p className="mt-2 text-sm font-medium text-rose-600">{error}</p>}
        </div>
      </div>
    </Modal>
  )
}

function FeedbackPoint({
  index,
  text,
  shots,
  canRemove,
  onText,
  onShots,
  onRemoveShot,
  onRemove,
}: {
  index: number
  text: string
  shots: FileRef[]
  canRemove: boolean
  onText: (t: string) => void
  onShots: (refs: FileRef[]) => void
  onRemoveShot: (id: string) => void
  onRemove: () => void
}) {
  const onPaste = usePasteFiles(onShots)
  return (
    <li className="flex items-start gap-2">
      <span className="mt-2 flex size-6 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-semibold text-violet-700">{index + 1}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <textarea
          value={text}
          onChange={(e) => onText(e.target.value)}
          onPaste={onPaste}
          rows={2}
          className="field resize-none"
          placeholder={['e.g. Reduce the headline size', 'e.g. Change the CTA placement', 'e.g. Modify the background colour'][index] ?? 'Another change'}
          aria-label={`Feedback point ${index + 1}`}
        />
        <div className="flex flex-wrap items-center gap-2">
          <PendingChips files={shots} onRemove={onRemoveShot} />
          <AttachButton onFiles={onShots} label="Add screenshot" />
        </div>
      </div>
      {canRemove && (
        <button onClick={onRemove} className="mt-2 rounded p-1 text-subtle hover:bg-soft hover:text-rose-600" aria-label={`Remove point ${index + 1}`}>
          <Trash2 className="size-4" />
        </button>
      )}
    </li>
  )
}

function FilePreviewForVersion({ task }: { task: Task }) {
  const { state } = useStore()
  const v = latestVersion(task)
  const f = state.files.find((x) => x.id === v?.fileIds[0])
  return (
    <div>
      <FilePreview file={f} className="aspect-[4/3] w-full rounded-lg border border-line" />
      <p className="mt-1.5 text-xs text-muted">Version {v?.number} · latest</p>
    </div>
  )
}

export function ApproveDialog({ task, open, onClose }: { task: Task; open: boolean; onClose: () => void }) {
  const { run, actor } = useStore()
  const v = latestVersion(task)
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={`Approve Version ${v?.number ?? ''}?`}
      body={
        <>
          You are approving <span className="font-semibold text-ink">{task.title}</span>, Version {v?.number}. The approval is recorded with your name ({actor.user.name}) and the
          time, and Atom will prepare the final files for delivery.
        </>
      }
      confirmLabel="Approve creative"
      variant="success"
      icon={CircleCheck}
      onConfirm={() => run((s) => approveCreative(s, task.id, actor), ['Creative approved', `Version ${v?.number} approved. Atom has been notified.`])}
    />
  )
}

export function DeliverDialog({ task, open, onClose }: { task: Task; open: boolean; onClose: () => void }) {
  const { run, actor, user } = useStore()
  const v = latestVersion(task)
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Mark as Delivered?"
      body={
        <>
          The approved Version {v?.number} files become the final deliverables and are released to the client for download in the portal.
          {task.approvedBy && (
            <span className="mt-2 block text-muted">
              Approved by {user(task.approvedBy)?.name}. This closes the assignment.
            </span>
          )}
        </>
      }
      confirmLabel="Mark as Delivered"
      variant="primary"
      icon={PackageCheck}
      onConfirm={() => run((s) => markDelivered(s, task.id, actor), ['Final delivery completed', 'The client can now download the final files.'])}
    />
  )
}

export function SendToClientDialog({ task, open, onClose }: { task: Task; open: boolean; onClose: () => void }) {
  const { run, actor } = useStore()
  const v = latestVersion(task)
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={`Send Version ${v?.number} to the client?`}
      body="This signs off the internal review and releases this version to the client for review. Earlier internal drafts stay hidden from the client."
      confirmLabel="Approve & send to client"
      icon={Send}
      onConfirm={() => run((s) => sendToClient(s, task.id, actor), [`Version ${v?.number} submitted for client review`, 'The client has been notified.'])}
    />
  )
}

export function ReturnDialog({ task, open, onClose }: { task: Task; open: boolean; onClose: () => void }) {
  const { run, actor } = useStore()
  const [note, setNote] = useState('')
  useEffect(() => {
    if (open) setNote('')
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Return to designer"
      description="Send this version back for internal changes. The note is internal and never shown to the client."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            icon={Undo2}
            onClick={() => {
              if (run((s) => returnToDesigner(s, task.id, note, actor), 'Returned to designer')) onClose()
            }}
          >
            Return with note
          </Button>
        </>
      }
    >
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="field resize-none" placeholder="What needs to change before the client sees it?" />
    </Modal>
  )
}
