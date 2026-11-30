import { useEffect, useRef, useState } from 'react'
import { Download, FileText, Film, ImageIcon, Paperclip, UploadCloud, X } from 'lucide-react'
import type { FileRef } from '../../domain/types'
import { newFileId } from '../../domain/actions'
import { ACCEPTED_TYPES, ACCEPT_ATTR, MAX_FILE_BYTES, downloadFile, fileStore, fileTypeLabel, fileUrl } from '../../services/fileStore'
import { cx, fmtBytes, fmtDateTime } from '../../lib/format'
import { useToast } from '../../state/toast'
import { useStore } from '../../state/store'
import { Badge, Button, Modal } from './kit'

export function useFileUrl(file?: FileRef): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setUrl(null)
    if (file) fileUrl(file).then((u) => alive && setUrl(u))
    return () => {
      alive = false
    }
  }, [file?.id, file?.seedAsset, file?.blobKey])
  return url
}

const isImage = (f: FileRef) => f.mime.startsWith('image/')
const isVideo = (f: FileRef) => f.mime.startsWith('video/')

/** Visual preview of a creative: image, video, or a typed placeholder for PDFs. */
export function FilePreview({ file, className, controls }: { file?: FileRef; className?: string; controls?: boolean }) {
  const url = useFileUrl(file)
  if (!file) return <div className={cx('flex items-center justify-center bg-soft text-subtle', className)}><ImageIcon className="size-6" /></div>
  if (isImage(file))
    return url ? (
      <img src={url} alt={file.name} className={cx('bg-soft object-contain', className)} draggable={false} />
    ) : (
      <div className={cx('animate-pulse bg-soft', className)} />
    )
  if (isVideo(file) && url && controls) return <video src={url} controls className={cx('bg-black', className)} />
  const Icon = isVideo(file) ? Film : FileText
  return (
    <div className={cx('flex flex-col items-center justify-center gap-2 bg-soft text-muted', className)}>
      <Icon className="size-8" />
      <span className="text-xs font-semibold">{fileTypeLabel(file.mime, file.name)}</span>
    </div>
  )
}

export function FileIcon({ file }: { file: FileRef }) {
  const Icon = isImage(file) ? ImageIcon : isVideo(file) ? Film : FileText
  return <Icon className="size-4 text-muted" />
}

export function useDownload() {
  const toast = useToast()
  return async (file: FileRef) => {
    try {
      await downloadFile(file)
      toast('success', 'Download started', file.name)
    } catch (e) {
      toast('error', 'Download failed', e instanceof Error ? e.message : 'Unknown error')
    }
  }
}

export function FilePreviewModal({ file, onClose }: { file: FileRef | null; onClose: () => void }) {
  const { user } = useStore()
  const download = useDownload()
  return (
    <Modal
      open={!!file}
      onClose={onClose}
      title={file?.name ?? ''}
      description={file ? `${fileTypeLabel(file.mime, file.name)} · ${fmtBytes(file.size)} · uploaded by ${user(file.uploadedBy)?.name ?? '—'}, ${fmtDateTime(file.uploadedAt)}` : ''}
      size="xl"
      footer={
        file && (
          <Button variant="primary" icon={Download} onClick={() => download(file)}>
            Download
          </Button>
        )
      }
    >
      {file && file.mime === 'application/pdf' ? (
        <PdfPreview file={file} />
      ) : (
        <FilePreview file={file ?? undefined} controls className="max-h-[68vh] w-full rounded-xl" />
      )}
    </Modal>
  )
}

function PdfPreview({ file }: { file: FileRef }) {
  const url = useFileUrl(file)
  return url ? <iframe src={url} title={file.name} className="h-[68vh] w-full rounded-xl border border-line" /> : <FilePreview file={file} className="h-64 w-full rounded-xl" />
}

/** Reads local files into IndexedDB and returns metadata records. Nothing leaves the browser. */
export async function ingestFiles(list: File[], uploadedBy: string): Promise<{ refs: FileRef[]; rejected: string[] }> {
  const refs: FileRef[] = []
  const rejected: string[] = []
  for (const f of list) {
    const okType = ACCEPTED_TYPES.includes(f.type) || /\.(png|jpe?g|pdf|mp4)$/i.test(f.name)
    if (!okType) {
      rejected.push(`${f.name}: unsupported type`)
      continue
    }
    if (f.size > MAX_FILE_BYTES) {
      rejected.push(`${f.name}: larger than 200 MB`)
      continue
    }
    const id = newFileId()
    await fileStore.put(id, f)
    const mime =
      f.type ||
      (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.mp4$/i.test(f.name) ? 'video/mp4' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : 'image/png')
    refs.push({ id, taskId: '', name: f.name, mime, size: f.size, kind: 'creative', uploadedBy, uploadedAt: new Date().toISOString(), blobKey: id })
  }
  return { refs, rejected }
}

/** Drop zone + picker. Calls onFiles with stored refs. */
export function Dropzone({ onFiles, compact, label = 'Drop files here or browse' }: { onFiles: (refs: FileRef[]) => void; compact?: boolean; label?: string }) {
  const { actor } = useStore()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)

  const take = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      const { refs, rejected } = await ingestFiles(Array.from(files), actor.user.id)
      if (rejected.length) toast('error', 'Some files were skipped', rejected.join(' · '))
      if (refs.length) onFiles(refs)
    } catch (e) {
      toast('error', 'Upload failed', e instanceof Error ? e.message : 'Could not read the file')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        take(e.dataTransfer.files)
      }}
      onClick={() => input.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      className={cx(
        'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition',
        compact ? 'px-4 py-4' : 'px-6 py-8',
        over ? 'border-brand-500 bg-brand-50' : 'border-line-strong bg-surface hover:border-brand-200 hover:bg-brand-50/40',
      )}
    >
      <UploadCloud className={cx('text-brand-700', compact ? 'size-5' : 'size-7')} />
      <p className="mt-2 text-sm font-semibold text-ink">{busy ? 'Reading files…' : label}</p>
      <p className="mt-0.5 text-xs text-muted">PNG, JPG, PDF or MP4 · stored only in this browser for the demo</p>
      <input ref={input} type="file" multiple accept={ACCEPT_ATTR} className="hidden" onChange={(e) => take(e.target.files)} />
    </div>
  )
}

/**
 * Paste-to-attach: copy any image (a screenshot, or "Copy image" in the browser) and press
 * Ctrl/Cmd+V in the text box. Pasted images are stored like uploads and named screenshot-HHMM.png.
 */
export function usePasteFiles(onFiles: (refs: FileRef[]) => void) {
  const { actor } = useStore()
  const toast = useToast()
  return async (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items ?? []).filter((i) => i.kind === 'file')
    if (!items.length) return
    e.preventDefault()
    const stamp = new Date().toTimeString().slice(0, 5).replace(':', '')
    const files = items
      .map((i) => i.getAsFile())
      .filter((f): f is File => !!f)
      .map((f, n) => (f.type.startsWith('image/') && /^image\.\w+$/.test(f.name) ? new File([f], `screenshot-${stamp}${n ? `-${n + 1}` : ''}.${f.type.split('/')[1] || 'png'}`, { type: f.type }) : f))
    const { refs, rejected } = await ingestFiles(files, actor.user.id)
    if (rejected.length) toast('error', 'Some files were skipped', rejected.join(' · '))
    if (refs.length) {
      onFiles(refs)
      toast('info', refs.length === 1 ? 'Screenshot attached' : `${refs.length} files attached`, refs.map((r) => r.name).join(', '))
    }
  }
}

/** Paperclip button that opens the file picker. */
export function AttachButton({ onFiles, label = 'Attach', className }: { onFiles: (refs: FileRef[]) => void; label?: string; className?: string }) {
  const { actor } = useStore()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" onClick={() => input.current?.click()} className={cx('inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-soft hover:text-ink', className)}>
        <Paperclip className="size-3.5" /> {label}
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={async (e) => {
          const { refs, rejected } = await ingestFiles(Array.from(e.target.files ?? []), actor.user.id)
          if (rejected.length) toast('error', 'Some files were skipped', rejected.join(' · '))
          if (refs.length) onFiles(refs)
          e.target.value = ''
        }}
      />
    </>
  )
}

/** Small chips for files waiting to be sent with a message or feedback point. */
export function PendingChips({ files, onRemove }: { files: FileRef[]; onRemove: (id: string) => void }) {
  if (!files.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {files.map((f) => (
        <span key={f.id} className="flex items-center gap-2 rounded-lg border border-line bg-soft/60 py-1 pr-1 pl-1">
          <FilePreview file={f} className="size-8 rounded" />
          <span className="max-w-36 truncate text-xs font-medium text-ink">{f.name}</span>
          <button type="button" onClick={() => onRemove(f.id)} className="rounded p-0.5 text-subtle hover:bg-surface hover:text-ink" aria-label={`Remove ${f.name}`}>
            <X className="size-3.5" />
          </button>
        </span>
      ))}
    </div>
  )
}

/** Thumbnails of files attached to a comment or feedback point; click to preview. */
export function AttachmentStrip({ fileIds, className }: { fileIds?: string[]; className?: string }) {
  const { state } = useStore()
  const [preview, setPreview] = useState<FileRef | null>(null)
  const files = (fileIds ?? []).map((id) => state.files.find((f) => f.id === id)).filter((f): f is FileRef => !!f)
  if (!files.length) return null
  return (
    <div className={cx('flex flex-wrap gap-2', className)}>
      {files.map((f) => (
        <button key={f.id} type="button" onClick={() => setPreview(f)} className="group overflow-hidden rounded-lg border border-line bg-surface text-left transition hover:shadow-card" title={f.name}>
          <FilePreview file={f} className="h-20 w-32" />
          <span className="flex items-center gap-1 border-t border-line px-2 py-1 text-[11px] font-medium text-body">
            <Paperclip className="size-3 shrink-0" /> <span className="truncate">{f.name}</span>
          </span>
        </button>
      ))}
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  )
}

export function PendingFiles({ files, onRemove }: { files: FileRef[]; onRemove: (id: string) => void }) {
  if (!files.length) return null
  return (
    <ul className="mt-3 space-y-2">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
          <FilePreview file={f} className="size-10 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{f.name}</p>
            <p className="text-xs text-muted">
              {fileTypeLabel(f.mime, f.name)} · {fmtBytes(f.size)}
            </p>
          </div>
          {f.seedAsset && <Badge tone="indigo">Sample</Badge>}
          <button onClick={() => onRemove(f.id)} className="rounded p-1 text-subtle hover:bg-soft hover:text-ink" aria-label={`Remove ${f.name}`}>
            <X className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  )
}
