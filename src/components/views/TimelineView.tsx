import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Diamond } from 'lucide-react'
import type { Task } from '../../domain/types'
import { dueBucket, groupTasks, progress, type ViewQuery } from '../../domain/query'
import { STATUS_META, startOfDay } from '../../domain/workflow'
import { useStore } from '../../state/store'
import { cx, fmtShort } from '../../lib/format'
import { Avatar, Button, DOT } from '../ui/kit'

const DAY = 86_400_000
const DW = 30 // px per day
const SPAN = 42 // days visible
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })

/** Gantt-style timeline: one bar per creative from planned start to due date. */
export function TimelineView({ tasks, query }: { tasks: Task[]; query: ViewQuery }) {
  const { state, role, user } = useStore()
  const navigate = useNavigate()
  const today = startOfDay(new Date()).getTime()
  const [offset, setOffset] = useState(-14)
  const from = today + offset * DAY
  const days = useMemo(() => Array.from({ length: SPAN }, (_, i) => new Date(from + i * DAY)), [from])
  const groups = groupTasks(tasks, query.group === 'none' ? 'none' : query.group, state, role)
  const x = (iso: string) => ((startOfDay(new Date(iso)).getTime() - from) / DAY) * DW
  const todayX = ((today - from) / DAY) * DW

  const months: { label: string; span: number }[] = []
  days.forEach((d) => {
    const label = monthFmt.format(d)
    if (months.at(-1)?.label === label) months.at(-1)!.span++
    else months.push({ label, span: 1 })
  })

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => setOffset((o) => o - 7)} aria-label="Previous week" />
          <Button size="sm" variant="secondary" onClick={() => setOffset(-14)}>
            Today
          </Button>
          <Button size="sm" variant="ghost" icon={ChevronRight} onClick={() => setOffset((o) => o + 7)} aria-label="Next week" />
          <span className="ml-2 text-sm font-semibold text-ink">
            {fmtShort(new Date(from).toISOString())} – {fmtShort(new Date(from + (SPAN - 1) * DAY).toISOString())}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-6 rounded-full bg-brand-500/70" /> Planned
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-6 rounded-full ring-2 ring-rose-500" /> Overdue
          </span>
          <span className="flex items-center gap-1.5">
            <Diamond className="size-3 fill-violet-500 text-violet-500" /> Sent to client
          </span>
          <span className="flex items-center gap-1.5">
            <Diamond className="size-3 fill-emerald-500 text-emerald-500" /> Approved
          </span>
        </div>
      </div>
      <div className="scroll-thin overflow-x-auto">
        <div className="grid" style={{ gridTemplateColumns: `260px ${SPAN * DW}px`, minWidth: 260 + SPAN * DW }}>
          {/* Header */}
          <div className="sticky left-0 z-20 border-r border-b border-line bg-surface px-4 py-2 text-xs font-semibold text-muted">Creative</div>
          <div className="relative border-b border-line">
            <div className="flex">
              {months.map((m) => (
                <div key={m.label} className="truncate border-r border-line px-2 py-1 text-[11px] font-semibold text-ink" style={{ width: m.span * DW }}>
                  {m.label}
                </div>
              ))}
            </div>
            <div className="flex">
              {days.map((d) => {
                const t = d.getTime()
                const wk = d.getDay() === 0 || d.getDay() === 6
                return (
                  <div key={t} className={cx('py-1 text-center text-[10px]', t === today ? 'font-bold text-brand-700' : wk ? 'text-subtle' : 'text-muted')} style={{ width: DW }}>
                    <div>{'SMTWTFS'[d.getDay()]}</div>
                    <div>{d.getDate()}</div>
                  </div>
                )
              })}
            </div>
          </div>

          {groups.map((g) => (
            <Fragment key={g.id}>
              {query.group !== 'none' && (
                <>
                  <div className="sticky left-0 z-10 flex items-center gap-2 border-r border-b border-line bg-soft px-4 py-1.5 text-xs font-semibold text-ink">
                    <span className={cx('size-2 rounded-full', DOT[g.tone])} /> {g.label}
                    <span className="text-muted">{g.tasks.length}</span>
                  </div>
                  <div className="border-b border-line bg-soft/60" />
                </>
              )}
              {g.tasks.map((t) => {
                const left = x(t.startAt)
                const right = x(t.dueAt) + DW
                const width = Math.max(DW, right - left)
                const late = dueBucket(t) === 'overdue'
                const pct = progress(t)
                const tone = STATUS_META[t.status].tone
                const sent = t.versions.filter((v) => v.sentToClientAt)
                return (
                  <Fragment key={t.id}>
                    <button onClick={() => navigate(`/tasks/${t.id}`)} className="sticky left-0 z-10 flex min-w-0 items-center gap-2 border-r border-b border-line bg-surface px-4 py-2 text-left hover:bg-soft">
                      <Avatar user={user(t.assigneeId)} size="xs" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
                        <span className="text-[11px] text-muted">
                          {t.code} · {pct}%
                        </span>
                      </span>
                    </button>
                    <div className="relative border-b border-line" style={{ height: 48 }}>
                      {days.map((d, i) =>
                        d.getDay() === 0 || d.getDay() === 6 ? <div key={i} className="absolute inset-y-0 bg-soft/70" style={{ left: i * DW, width: DW }} /> : null,
                      )}
                      <div className="absolute inset-y-0 z-[1] w-0.5 bg-brand-500" style={{ left: todayX + DW / 2 }} />
                      {right > 0 && left < SPAN * DW && (
                        <button
                          onClick={() => navigate(`/tasks/${t.id}`)}
                          title={`${t.title}\n${fmtShort(t.startAt)} → ${fmtShort(t.dueAt)} · ${pct}% complete`}
                          className={cx('absolute top-2.5 z-[2] flex h-7 items-center overflow-hidden rounded-full text-left shadow-sm transition hover:brightness-110', late && 'ring-2 ring-rose-500')}
                          style={{ left: Math.max(0, left) + 2, width: Math.min(width, SPAN * DW - Math.max(0, left)) - 4 }}
                        >
                          <span className={cx('absolute inset-0 opacity-30', DOT[tone])} />
                          <span className={cx('absolute inset-y-0 left-0 opacity-80', DOT[tone])} style={{ width: `${pct}%` }} />
                          <span className="relative truncate px-3 text-xs font-semibold text-ink">{t.title}</span>
                        </button>
                      )}
                      {sent.map((v) => (
                        <Diamond key={v.number} className="absolute top-1 z-[3] size-3 -translate-x-1/2 fill-violet-500 text-violet-500" style={{ left: x(v.sentToClientAt!) + DW / 2 }} aria-label={`Version ${v.number} sent`} />
                      ))}
                      {t.approvedAt && <Diamond className="absolute bottom-1 z-[3] size-3 -translate-x-1/2 fill-emerald-500 text-emerald-500" style={{ left: x(t.approvedAt) + DW / 2 }} aria-label="Approved" />}
                    </div>
                  </Fragment>
                )
              })}
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  )
}
