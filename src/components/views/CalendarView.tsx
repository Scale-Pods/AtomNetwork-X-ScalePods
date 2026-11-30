import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Task } from '../../domain/types'
import { dueBucket } from '../../domain/query'
import { STATUS_META, startOfDay } from '../../domain/workflow'
import { useStore } from '../../state/store'
import { cx } from '../../lib/format'
import { Button, DOT } from '../ui/kit'

const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })

/** Month calendar with each creative on its due date. */
export function CalendarView({ tasks }: { tasks: Task[] }) {
  const { role } = useStore()
  const navigate = useNavigate()
  const now = new Date()
  const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1))
  const first = new Date(cursor)
  const start = new Date(first)
  start.setDate(1 - ((first.getDay() + 6) % 7)) // Monday-first grid
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
  const today = startOfDay(now).getTime()
  const key = (d: Date) => startOfDay(d).getTime()
  const byDay = new Map<number, Task[]>()
  tasks.forEach((t) => {
    const k = key(new Date(t.dueAt))
    byDay.set(k, [...(byDay.get(k) ?? []), t])
  })

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month" />
          <Button size="sm" variant="secondary" onClick={() => setCursor(new Date(now.getFullYear(), now.getMonth(), 1))}>
            Today
          </Button>
          <Button size="sm" variant="ghost" icon={ChevronRight} onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month" />
          <span className="ml-2 text-sm font-semibold text-ink">{monthFmt.format(cursor)}</span>
        </div>
        <span className="text-xs text-muted">Creatives shown on their due date</span>
      </div>
      <div className="scroll-thin overflow-x-auto">
        <div className="grid min-w-[760px] grid-cols-7">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="border-b border-line px-2 py-1.5 text-xs font-semibold text-muted">
              {d}
            </div>
          ))}
          {cells.map((d) => {
            const k = key(d)
            const items = byDay.get(k) ?? []
            const inMonth = d.getMonth() === cursor.getMonth()
            return (
              <div key={k} className={cx('min-h-28 border-r border-b border-line p-1.5 [&:nth-child(7n)]:border-r-0', !inMonth && 'bg-soft/50')}>
                <div className={cx('mb-1 flex size-6 items-center justify-center rounded-full text-xs', k === today ? 'bg-brand-600 font-bold text-on-brand' : inMonth ? 'text-body' : 'text-subtle')}>{d.getDate()}</div>
                <div className="space-y-1">
                  {items.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => navigate(`/tasks/${t.id}`)}
                      title={`${t.title} · ${STATUS_META[t.status].label}`}
                      className={cx(
                        'flex w-full items-center gap-1.5 truncate rounded-md border bg-surface px-1.5 py-1 text-left text-[11px] font-medium text-ink hover:shadow-card',
                        dueBucket(t) === 'overdue' ? 'border-rose-300' : 'border-line',
                      )}
                    >
                      <span className={cx('size-1.5 shrink-0 rounded-full', DOT[role === 'client' ? 'violet' : STATUS_META[t.status].tone])} />
                      <span className="truncate">{t.title}</span>
                    </button>
                  ))}
                  {items.length > 3 && <p className="px-1 text-[11px] text-muted">+{items.length - 3} more</p>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
