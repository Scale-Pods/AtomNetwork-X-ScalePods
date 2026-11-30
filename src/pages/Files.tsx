import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, ChevronRight, Download, Eye, FolderOpen, Search } from 'lucide-react'
import type { FileRef } from '../domain/types'
import { visibleFiles, visibleProjects } from '../domain/workflow'
import { useStore } from '../state/store'
import { cx, fmtBytes, fmtShort } from '../lib/format'
import { fileTypeLabel } from '../services/fileStore'
import { Badge, EmptyState, PageHeader, StatusBadge } from '../components/ui/kit'
import { FilePreview, FilePreviewModal, useDownload } from '../components/ui/files'

type Kind = 'all' | 'reference' | 'shared' | 'submitted' | 'revised' | 'final'
const KINDS: { id: Kind; label: string }[] = [
  { id: 'all', label: 'All files' },
  { id: 'reference', label: 'Original references' },
  { id: 'shared', label: 'Shared in conversation' },
  { id: 'submitted', label: 'Submitted creatives' },
  { id: 'revised', label: 'Revised assets' },
  { id: 'final', label: 'Approved finals' },
]

const kindOf = (f: FileRef): Exclude<Kind, 'all'> =>
  f.kind === 'reference' ? 'reference' : f.kind === 'attachment' ? 'shared' : f.kind === 'final' ? 'final' : (f.versionNumber ?? 1) > 1 ? 'revised' : 'submitted'

export function Files({ projectId, embedded }: { projectId?: string; embedded?: boolean } = {}) {
  const store = useStore()
  const { state, role, clientId, clientScope, user } = store
  const tasks = projectId ? store.tasks.filter((t) => t.projectId === projectId) : store.tasks
  const [kind, setKind] = useState<Kind>(role === 'client' ? 'all' : 'all')
  const [q, setQ] = useState('')
  const [preview, setPreview] = useState<FileRef | null>(null)
  const download = useDownload()

  let projects = visibleProjects(state, role, clientId)
  if (role === 'atom' && clientScope !== 'all') projects = projects.filter((p) => p.clientId === clientScope)
  const all = tasks.flatMap((t) => visibleFiles(state, t, role))
  const counts = Object.fromEntries(KINDS.map((k) => [k.id, k.id === 'all' ? all.length : all.filter((f) => kindOf(f) === k.id).length]))
  const match = (f: FileRef) => (kind === 'all' || kindOf(f) === kind) && (!q || f.name.toLowerCase().includes(q.toLowerCase()))

  const tree = state.clients
    .map((c) => ({
      client: c,
      projects: projects
        .filter((p) => p.clientId === c.id)
        .map((p) => ({
          project: p,
          tasks: tasks
            .filter((t) => t.projectId === p.id)
            .map((t) => ({ task: t, files: visibleFiles(state, t, role).filter(match).sort((a, b) => (b.versionNumber ?? 0) - (a.versionNumber ?? 0)) }))
            .filter((x) => x.files.length),
        }))
        .filter((p) => p.tasks.length),
    }))
    .filter((c) => c.projects.length)

  const badge = (f: FileRef) => {
    const k = kindOf(f)
    if (k === 'reference') return <Badge tone="gray">Reference</Badge>
    if (k === 'shared') return <Badge tone="amber">Shared</Badge>
    if (k === 'final') return <Badge tone="teal">Final · V{f.versionNumber}</Badge>
    return <Badge tone={k === 'revised' ? 'violet' : 'indigo'}>Version {f.versionNumber}</Badge>
  }

  return (
    <>
      {!embedded && (
        <PageHeader
          title="Files"
          accent="& deliverables"
          subtitle={
            role === 'client'
              ? 'Your references, the creatives shared with you, files from the conversation and every approved final, all downloadable here. No transfer links needed.'
              : 'Creative deliverables organised by client, project, assignment and version, plus everything shared in conversations.'
          }
        />
      )}
      <div className="card mb-5 flex flex-wrap items-center gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <button
              key={k.id}
              onClick={() => setKind(k.id)}
              className={cx('rounded-lg px-3 py-1.5 text-sm font-medium transition', kind === k.id ? 'bg-brand-600 text-on-brand' : 'bg-soft text-body hover:bg-line')}
            >
              {k.label} <span className={cx('ml-1 text-xs', kind === k.id ? 'text-brand-100' : 'text-muted')}>{counts[k.id]}</span>
            </button>
          ))}
        </div>
        <label className="relative ml-auto min-w-[200px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="field h-9 pl-9" placeholder="Search file names" aria-label="Search files" />
        </label>
      </div>

      {tree.length === 0 && <EmptyState icon={FolderOpen} title="No files match" body="Try another filter." />}

      <div className="space-y-8">
        {tree.map(({ client, projects }) => (
          <section key={client.id}>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
              <Building2 className="size-4 text-muted" /> {client.name}
            </h2>
            <div className="space-y-5">
              {projects.map(({ project, tasks }) => (
                <div key={project.id} className="card overflow-hidden">
                  <header className="flex items-center gap-2 border-b border-line bg-soft/60 px-5 py-3 text-sm font-semibold text-ink">
                    <FolderOpen className="size-4 text-brand-700" /> {project.name}
                  </header>
                  <div className="divide-y divide-line">
                    {tasks.map(({ task, files }) => (
                      <div key={task.id} className="px-5 py-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <Link to={`/tasks/${task.id}?tab=files`} className="flex items-center gap-1 text-sm font-semibold text-ink hover:text-brand-700">
                            {task.title} <ChevronRight className="size-4 text-subtle" />
                          </Link>
                          <StatusBadge status={task.status} role={role} />
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
                          {files.map((f) => (
                            <div key={f.id} className={cx('group overflow-hidden rounded-xl border bg-surface', f.kind === 'final' ? 'border-teal-200' : 'border-line')}>
                              <button onClick={() => setPreview(f)} className="relative block w-full" aria-label={`Preview ${f.name}`}>
                                <FilePreview file={f} className="aspect-[4/3] w-full" />
                                <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                                  <Eye className="size-5 text-white" />
                                </span>
                              </button>
                              <div className="space-y-1.5 p-2.5">
                                <p className="truncate text-xs font-semibold text-ink" title={f.name}>
                                  {f.name}
                                </p>
                                <div className="flex items-center justify-between gap-1">
                                  {badge(f)}
                                  <button onClick={() => download(f)} className="rounded p-1 text-muted hover:bg-soft hover:text-brand-700" aria-label={`Download ${f.name}`}>
                                    <Download className="size-3.5" />
                                  </button>
                                </div>
                                <p className="truncate text-[11px] text-muted">
                                  {fileTypeLabel(f.mime, f.name)} · {fmtBytes(f.size)} · {user(f.uploadedBy)?.name.split(' ')[0]} · {fmtShort(f.uploadedAt)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <FilePreviewModal file={preview} onClose={() => setPreview(null)} />
    </>
  )
}
