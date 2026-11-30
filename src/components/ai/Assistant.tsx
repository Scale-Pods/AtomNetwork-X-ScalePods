import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, Copy, Mail, Sparkles, X } from 'lucide-react'
import { SUGGESTIONS, answer, type Answer } from '../../domain/assistant'
import { useStore } from '../../state/store'
import { useToast } from '../../state/toast'
import { cx } from '../../lib/format'
import { StatusBadge } from '../ui/kit'
import { DueLabel } from '../task/bits'

interface Msg {
  id: number
  from: 'me' | 'ai'
  text: string
  answer?: Answer
}

interface Ctx {
  open: (prompt?: string) => void
}

const AssistantCtx = createContext<Ctx | null>(null)

export function useAssistant() {
  const c = useContext(AssistantCtx)
  if (!c) throw new Error('useAssistant outside AssistantProvider')
  return c
}

/** Sparkle mark for the assistant, in the ScalePods sage/electric gradient. */
export function AiMark({ className }: { className?: string }) {
  return (
    <span className={cx('inline-flex items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 text-[#0b1a08]', className)}>
      <Sparkles className="size-[60%]" />
    </span>
  )
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const [pending, setPending] = useState<string | undefined>()
  const open = useCallback((prompt?: string) => {
    setOpen(true)
    setPending(prompt)
  }, [])
  return (
    <AssistantCtx.Provider value={{ open }}>
      {children}
      {isOpen && <Drawer onClose={() => setOpen(false)} pending={pending} clearPending={() => setPending(undefined)} />}
    </AssistantCtx.Provider>
  )
}

function Drawer({ onClose, pending, clearPending }: { onClose: () => void; pending?: string; clearPending: () => void }) {
  const { state, tasks, role, actor } = useStore()
  const toast = useToast()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [thinking, setThinking] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const seq = useRef(0)

  const ask = useCallback(
    (q: string) => {
      const question = q.trim()
      if (!question) return
      setMsgs((m) => [...m, { id: ++seq.current, from: 'me', text: question }])
      setText('')
      setThinking(true)
      // Short pause so the reply reads as a response rather than a page change.
      window.setTimeout(() => {
        const a = answer(question, { state, tasks, role, me: actor.user, now: new Date() })
        setMsgs((m) => [...m, { id: ++seq.current, from: 'ai', text: a.text, answer: a }])
        setThinking(false)
      }, 450)
    },
    [state, tasks, role, actor.user],
  )

  useEffect(() => {
    if (pending) {
      ask(pending)
      clearPending()
    }
  }, [pending, ask, clearPending])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, thinking])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fade-in fixed inset-0 z-[60] flex justify-end bg-black/30 backdrop-blur-[1px]" onMouseDown={onClose}>
      <aside onMouseDown={(e) => e.stopPropagation()} className="pop-in flex h-full w-full max-w-[460px] flex-col border-l border-line bg-surface shadow-pop" aria-label="Ask AI">
        <header className="flex items-center gap-3 border-b border-line px-5 py-4">
          <AiMark className="size-9" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">
              Ask <span className="accent-serif text-[19px]">ScalePods AI</span>
            </p>
            <p className="truncate text-xs text-muted">{role === 'atom' ? 'Deadlines, workload, performance, approvals' : 'Your creatives, reviews and deliveries'}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-subtle hover:bg-soft hover:text-ink" aria-label="Close assistant">
            <X className="size-5" />
          </button>
        </header>

        <div ref={scroller} className="scroll-thin flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {msgs.length === 0 && (
            <div>
              <p className="text-sm text-body">Ask anything about {role === 'atom' ? 'your workspace' : 'your creatives'}. For example:</p>
              <div className="mt-3 space-y-1.5">
                {SUGGESTIONS[role].map((s) => (
                  <button key={s} onClick={() => ask(s)} className="flex w-full items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-left text-sm text-body transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-ink">
                    <Sparkles className="size-3.5 shrink-0 text-brand-600" /> {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m) =>
            m.from === 'me' ? (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm text-on-brand">{m.text}</p>
              </div>
            ) : (
              <div key={m.id} className="flex gap-2.5">
                <AiMark className="mt-0.5 size-7 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <p className="text-sm leading-relaxed text-ink">{m.text}</p>
                  {m.answer?.bullets && (
                    <ul className="list-disc space-y-1 pl-5 text-sm text-body">
                      {m.answer.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {m.answer?.table && (
                    <div className="scroll-thin overflow-x-auto rounded-xl border border-line">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-line bg-soft text-muted">
                            {m.answer.table.cols.map((c) => (
                              <th key={c} className="px-2.5 py-2 font-semibold whitespace-nowrap">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {m.answer.table.rows.map((r, i) => (
                            <tr key={i} className="border-b border-line last:border-0">
                              {r.map((cell, j) => (
                                <td key={j} className={cx('px-2.5 py-1.5 whitespace-nowrap', j === 0 ? 'font-medium text-ink' : 'text-body tabular-nums')}>
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {m.answer?.tasks && m.answer.tasks.length > 0 && (
                    <ul className="space-y-1.5">
                      {m.answer.tasks.slice(0, 6).map((t) => (
                        <li key={t.id}>
                          <Link to={`/tasks/${t.id}`} onClick={onClose} className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 hover:border-brand-300 hover:bg-soft/60">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium text-ink">{t.title}</span>
                              <span className="text-[11px] text-muted">
                                {t.code}
                                {role === 'atom' && ` · ${state.users.find((u) => u.id === t.assigneeId)?.name ?? 'Unassigned'}`}
                              </span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <StatusBadge status={t.status} role={role} />
                              <DueLabel task={t} />
                            </span>
                          </Link>
                        </li>
                      ))}
                      {m.answer.tasks.length > 6 && <li className="px-1 text-xs text-muted">+{m.answer.tasks.length - 6} more</li>}
                    </ul>
                  )}
                  {m.answer?.email && (
                    <div className="overflow-hidden rounded-xl border border-line">
                      <div className="border-b border-line bg-soft px-3 py-2 text-xs text-muted">
                        <p>
                          <span className="font-semibold text-ink">To:</span> {m.answer.email.to}
                        </p>
                        <p>
                          <span className="font-semibold text-ink">Subject:</span> {m.answer.email.subject}
                        </p>
                      </div>
                      <pre className="max-h-64 overflow-y-auto px-3 py-2.5 font-sans text-xs leading-relaxed whitespace-pre-wrap text-body">{m.answer.email.body}</pre>
                      <div className="flex gap-2 border-t border-line px-3 py-2">
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(`Subject: ${m.answer!.email!.subject}\n\n${m.answer!.email!.body}`)
                            toast('success', 'Email copied', 'Paste it into Outlook or Gmail.')
                          }}
                          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                        >
                          <Copy className="size-3.5" /> Copy
                        </button>
                        <a
                          href={`mailto:?subject=${encodeURIComponent(m.answer.email.subject)}&body=${encodeURIComponent(m.answer.email.body)}`}
                          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                        >
                          <Mail className="size-3.5" /> Open in mail app
                        </a>
                      </div>
                    </div>
                  )}
                  {m.answer?.followUps && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.answer.followUps.map((f) => (
                        <button key={f} onClick={() => ask(f)} className="rounded-full border border-line px-2.5 py-1 text-xs text-body hover:border-brand-300 hover:text-ink">
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          {thinking && (
            <div className="flex items-center gap-2.5">
              <AiMark className="size-7" />
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: `${i * 120}ms` }} />
                ))}
              </span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            ask(text)
          }}
          className="border-t border-line p-4"
        >
          <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-surface p-1.5 focus-within:border-brand-500 focus-within:ring-3 focus-within:ring-brand-100">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  ask(text)
                }
              }}
              rows={1}
              placeholder={role === 'atom' ? 'Ask about deadlines, people, projects…' : 'Ask about your creatives…'}
              className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-ink outline-none placeholder:text-subtle"
              aria-label="Ask a question"
            />
            <button type="submit" disabled={!text.trim() || thinking} className="flex size-8 items-center justify-center rounded-xl bg-brand-600 text-on-brand transition disabled:opacity-40" aria-label="Send">
              <ArrowUp className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-snug text-subtle">
            Demo assistant: answers are worked out in your browser from this workspace’s data{role === 'client' ? ', limited to what is shared with you' : ''}. In production, an AI model answers with the same permissions.
          </p>
        </form>
      </aside>
    </div>
  )
}
