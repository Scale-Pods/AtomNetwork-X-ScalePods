import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FileClock, Lock, Plus, Save, Send, Trash2, X } from 'lucide-react'
import type { BriefInput, Category, FileRef, Priority } from '../domain/types'
import { createBrief, deleteDraft, saveDraft, validateBrief } from '../domain/actions'
import { CATEGORIES, PRIORITY_META, SOURCE_LABEL, visibleProjects } from '../domain/workflow'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'
import { fmtRelative, toDateInput } from '../lib/format'
import { Button, Field, PageHeader } from '../components/ui/kit'
import { Dropzone, PendingFiles } from '../components/ui/files'

const blank = (projectId: string): BriefInput => {
  const due = new Date()
  due.setDate(due.getDate() + 5)
  return {
    projectId,
    campaign: '',
    title: '',
    category: 'Banners',
    description: '',
    instructions: '',
    referenceLinks: [''],
    assigneeId: '',
    priority: 'medium',
    receivedAt: toDateInput(new Date().toISOString()),
    dueAt: toDateInput(due.toISOString()),
    source: 'email',
    internalNotes: '',
  }
}

export function NewBrief() {
  const { state, role, clientId, clientScope, run, actor } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isClient = role === 'client'
  const projects = visibleProjects(state, role, clientId).filter((p) => role === 'client' || clientScope === 'all' || p.clientId === clientScope)
  const drafts = state.drafts.filter((d) => state.users.find((u) => u.id === d.savedBy)?.org === role)
  const resume = drafts.find((d) => d.id === params.get('draft'))
  const [draftId, setDraftId] = useState<string | undefined>(resume?.id)
  const [form, setForm] = useState<BriefInput>(() => resume?.values ?? blank(params.get('project') ?? projects[0]?.id ?? ''))
  const [attachments, setAttachments] = useState<FileRef[]>([])
  const [errors, setErrors] = useState<string | null>(null)
  const designers = state.users.filter((u) => u.org === 'atom')

  const set = <K extends keyof BriefInput>(k: K, v: BriefInput[K]) => {
    setErrors(null)
    setForm((f) => ({ ...f, [k]: v }))
  }

  const clients = useMemo(() => state.clients.filter((c) => projects.some((p) => p.clientId === c.id)), [state.clients, projects])
  const clientOf = (projectId: string) => state.projects.find((p) => p.id === projectId)?.clientId ?? clients[0]?.id ?? ''
  const selectedClient = clientOf(form.projectId)
  const clientProjects = projects.filter((p) => p.clientId === selectedClient)
  // Picking a client resets the project to that client's first project.
  const chooseClient = (id: string) => set('projectId', projects.find((p) => p.clientId === id)?.id ?? '')

  const submit = () => {
    const input = isClient ? { ...form, assigneeId: undefined, internalNotes: '', source: 'portal' as const } : form
    const err = validateBrief(input, role)
    if (err) {
      setErrors(err)
      toast('error', 'Brief not created', err)
      return
    }
    let createdId = ''
    const ok = run(
      (s) => {
        const r = createBrief(s, input, attachments, actor)
        createdId = r.taskId
        return draftId ? deleteDraft(r.state, draftId) : r.state
      },
      isClient ? ['Brief submitted', 'Atom has been notified and will assign it shortly.'] : ['Brief created', 'It is now in Brief Received on the pipeline.'],
    )
    if (ok) navigate(`/tasks/${createdId}`)
  }

  const save = () => {
    if (!form.title.trim()) {
      setErrors('Give the draft a creative title so you can find it later.')
      return
    }
    const id = draftId ?? `drf_${Date.now().toString(36)}`
    if (run((s) => saveDraft(s, form, actor, id), ['Draft saved', 'You can finish it later from this page.'])) setDraftId(id)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Back
      </button>
      <PageHeader
        title={isClient ? 'Submit a creative brief' : 'New Creative Brief'}
        subtitle={
          isClient
            ? 'Send your brief straight to Atom instead of WhatsApp or email. You can track it from brief to delivery.'
            : 'Register a new creative assignment. Briefs that arrived by WhatsApp or email can be logged here so everything lives in one place.'
        }
      />

      {drafts.length > 0 && (
        <section className="card mb-6 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
            <FileClock className="size-4 text-muted" /> Saved drafts
          </p>
          <ul className="flex flex-wrap gap-2">
            {drafts.map((d) => (
              <li key={d.id} className="flex items-center gap-1 rounded-lg border border-line bg-soft/60 py-1 pr-1 pl-3 text-sm">
                <button
                  onClick={() => {
                    setForm(d.values)
                    setDraftId(d.id)
                    toast('info', 'Draft loaded', d.values.title)
                  }}
                  className="font-medium text-ink hover:text-brand-700"
                >
                  {d.values.title || 'Untitled'} <span className="font-normal text-muted">· {fmtRelative(d.savedAt)}</span>
                </button>
                <button
                  onClick={() => {
                    run((s) => deleteDraft(s, d.id), 'Draft deleted')
                    if (draftId === d.id) setDraftId(undefined)
                  }}
                  className="rounded p-1 text-subtle hover:bg-surface hover:text-rose-600"
                  aria-label="Delete draft"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="space-y-6"
      >
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted uppercase">Project details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Client" required hint={isClient ? 'Your organisation' : undefined}>
              <select value={selectedClient} onChange={(e) => chooseClient(e.target.value)} disabled={isClient || clients.length < 2} className="field">
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Project" required>
              <select value={form.projectId} onChange={(e) => set('projectId', e.target.value)} className="field">
                {clientProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Campaign name">
              <input value={form.campaign} onChange={(e) => set('campaign', e.target.value)} className="field" placeholder="e.g. Autosave launch" />
            </Field>
            <Field label="Creative title" required>
              <input value={form.title} onChange={(e) => set('title', e.target.value)} className="field" placeholder="e.g. Homepage Promotional Banner — Campaign B" />
            </Field>
            <Field label="Creative category" required>
              <select value={form.category} onChange={(e) => set('category', e.target.value as Category)} className="field">
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted uppercase">Brief details</h2>
          <div className="space-y-4">
            <Field label="Brief description" required hint="What is this for, who is it for, and what is the key message?">
              <textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={4} className="field" />
            </Field>
            <Field label="Creative instructions" hint="Sizes, formats, mandatory copy, compliance lines, do’s and don’ts.">
              <textarea value={form.instructions} onChange={(e) => set('instructions', e.target.value)} rows={3} className="field" />
            </Field>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-ink">Reference links</span>
              <div className="space-y-2">
                {form.referenceLinks.map((l, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      value={l}
                      onChange={(e) => set('referenceLinks', form.referenceLinks.map((x, j) => (j === i ? e.target.value : x)))}
                      className="field"
                      placeholder="https://"
                      aria-label={`Reference link ${i + 1}`}
                    />
                    {form.referenceLinks.length > 1 && (
                      <button type="button" onClick={() => set('referenceLinks', form.referenceLinks.filter((_, j) => j !== i))} className="rounded-lg px-2 text-subtle hover:bg-soft hover:text-ink" aria-label="Remove link">
                        <X className="size-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <Button size="sm" variant="ghost" icon={Plus} className="mt-1" onClick={() => set('referenceLinks', [...form.referenceLinks, ''])}>
                Add link
              </Button>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-ink">Supporting attachments</span>
              <Dropzone compact onFiles={(refs) => setAttachments((a) => [...a, ...refs])} />
              <PendingFiles files={attachments} onRemove={(id) => setAttachments((a) => a.filter((x) => x.id !== id))} />
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted uppercase">{isClient ? 'Timing' : 'Assignment details'}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!isClient && (
              <Field label="Assigned creative team member" hint="Leave empty to assign later.">
                <select value={form.assigneeId ?? ''} onChange={(e) => set('assigneeId', e.target.value)} className="field">
                  <option value="">Unassigned</option>
                  {designers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Priority">
              <select value={form.priority} onChange={(e) => set('priority', e.target.value as Priority)} className="field">
                {(Object.keys(PRIORITY_META) as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </Field>
            {!isClient && (
              <Field label="Brief received via" hint="Logged for traceability during the switch from WhatsApp and email.">
                <select value={form.source} onChange={(e) => set('source', e.target.value as BriefInput['source'])} className="field">
                  {(Object.keys(SOURCE_LABEL) as (keyof typeof SOURCE_LABEL)[]).map((k) => (
                    <option key={k} value={k}>
                      {SOURCE_LABEL[k]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {!isClient && (
              <Field label="Date received">
                <input type="date" value={form.receivedAt} onChange={(e) => set('receivedAt', e.target.value)} className="field" />
              </Field>
            )}
            <Field label={isClient ? 'Needed by' : 'Expected submission date'} required>
              <input type="date" value={form.dueAt} min={form.receivedAt} onChange={(e) => set('dueAt', e.target.value)} className="field" />
            </Field>
          </div>
          {!isClient && (
            <Field
              className="mt-4"
              label="Internal notes"
              hint="Visible to the Atom team only. Never shown in Client View."
            >
              <div className="relative">
                <Lock className="pointer-events-none absolute top-2.5 left-3 size-4 text-amber-600" />
                <textarea value={form.internalNotes} onChange={(e) => set('internalNotes', e.target.value)} rows={2} className="field border-amber-200 bg-amber-50/40 pl-9" />
              </div>
            </Field>
          )}
        </section>

        {errors && <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">{errors}</p>}

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-line bg-surface/95 p-3 shadow-lift backdrop-blur">
          <span className="mr-auto pl-2 text-xs text-muted">{isClient ? 'Goes to Atom as Brief Received.' : 'Creates the task in Brief Received.'}</span>
          <Button variant="secondary" icon={Save} onClick={save}>
            Save as Draft
          </Button>
          <Button variant="primary" icon={Send} type="submit">
            {isClient ? 'Submit Brief' : 'Create Brief'}
          </Button>
        </div>
      </form>
    </div>
  )
}
