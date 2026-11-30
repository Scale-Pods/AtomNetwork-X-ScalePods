import { useRef, useState } from 'react'
import type { Status, Task } from '../../domain/types'
import { CLIENT_STAGE_META, CLIENT_STAGE_ORDER, STATUS_META, STATUS_ORDER, canMoveTo, clientStage, type ClientStage } from '../../domain/workflow'
import { moveTask } from '../../domain/actions'
import { useStore } from '../../state/store'
import { useToast } from '../../state/toast'
import { cx } from '../../lib/format'
import { DOT } from '../ui/kit'
import { TaskCard } from '../task/bits'

/** Kanban by stage. Atom can drag cards; gated stages (approval, delivery) are enforced. */
export function BoardView({ tasks }: { tasks: Task[] }) {
  const { state, role, run, actor } = useStore()
  const toast = useToast()
  const dragRef = useRef<string | null>(null)
  const [over, setOver] = useState<string | null>(null)

  const onDrop = (to: Status, e: React.DragEvent) => {
    setOver(null)
    const id = dragRef.current ?? e.dataTransfer.getData('text/plain')
    dragRef.current = null
    if (!id) return
    const t = state.tasks.find((x) => x.id === id)
    if (!t || t.status === to) return
    const check = canMoveTo(t, to, role)
    if (!check.ok) {
      toast('error', `Can’t move to ${STATUS_META[to].label}`, check.reason)
      return
    }
    run((s) => moveTask(s, t.id, to, actor), `${t.title} → ${STATUS_META[to].label}`)
  }

  const columns =
    role === 'client'
      ? [...CLIENT_STAGE_ORDER, ...(tasks.some((t) => t.status === 'on_hold') ? (['on_hold'] as ClientStage[]) : [])].map((cs) => ({
          id: cs as string,
          label: CLIENT_STAGE_META[cs].label,
          tone: CLIENT_STAGE_META[cs].tone,
          hint: CLIENT_STAGE_META[cs].hint as string | undefined,
          items: tasks.filter((t) => clientStage(t.status) === cs),
        }))
      : STATUS_ORDER.map((s) => ({ id: s as string, label: STATUS_META[s].label, tone: STATUS_META[s].tone, hint: undefined, items: tasks.filter((t) => t.status === s) }))

  return (
    <div className="scroll-thin -mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
      <div className="flex gap-3" style={{ minWidth: role === 'client' ? undefined : `${columns.length * 272}px` }}>
        {columns.map((col) => (
          <section
            key={col.id}
            onDragOver={(e) => {
              if (role !== 'atom') return
              e.preventDefault()
              setOver(col.id)
            }}
            onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
            onDrop={(e) => {
              e.preventDefault()
              if (role === 'atom') onDrop(col.id as Status, e)
            }}
            className={cx(
              'flex w-64 shrink-0 flex-col rounded-2xl border p-2 transition',
              role === 'client' && 'min-w-56 flex-1',
              over === col.id ? 'border-brand-500 bg-brand-50' : 'border-transparent bg-soft/80',
            )}
            aria-label={col.label}
          >
            <header className="flex items-center justify-between px-2 pt-1 pb-2">
              <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-body uppercase">
                <span className={cx('size-2 rounded-full', DOT[col.tone])} />
                {col.label}
              </span>
              <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-muted">{col.items.length}</span>
            </header>
            {col.hint && <p className="-mt-1 mb-2 px-2 text-[11px] text-muted">{col.hint}</p>}
            <div className="flex min-h-24 flex-1 flex-col gap-2">
              {col.items.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  draggable={role === 'atom'}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', t.id)
                    dragRef.current = t.id
                  }}
                />
              ))}
              {col.items.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-3 py-6 text-center text-xs text-subtle">No creatives</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
