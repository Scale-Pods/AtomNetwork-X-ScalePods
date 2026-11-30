import { useState } from 'react'
import { ChevronLeft, ChevronRight, CircleCheck, Minimize2, Play, PlayCircle, X } from 'lucide-react'
import { useStore } from '../state/store'
import { cx } from '../lib/format'
import { Button } from '../components/ui/kit'
import { DEMO_STEPS, useDemo } from './demo'

export function DemoGuide() {
  const { active, step, go, perform, stop } = useDemo()
  const { state, role } = useStore()
  const [min, setMin] = useState(false)
  if (!active) return null
  const s = DEMO_STEPS[step]
  const done = s.done?.(state)
  const roleMismatch = s.role !== role
  const last = step === DEMO_STEPS.length - 1
  const finished = last && done

  if (min)
    return (
      <button
        onClick={() => setMin(false)}
        className="fixed right-4 bottom-4 z-[60] flex items-center gap-2 aura-cta rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-pop hover:brightness-110"
      >
        <PlayCircle className="size-4" /> Demo step {step + 1}/{DEMO_STEPS.length}
      </button>
    )

  return (
    <aside className="pop-in fixed right-4 bottom-4 z-[60] w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop" aria-label="Creative lifecycle demo guide">
      <div className="aura-cta flex items-center justify-between rounded-none border-0 px-4 py-2.5 text-white">
        <p className="text-xs font-semibold tracking-wide uppercase">Creative Lifecycle Demo</p>
        <div className="flex items-center gap-1">
          <button onClick={() => setMin(true)} className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Minimise guide">
            <Minimize2 className="size-4" />
          </button>
          <button onClick={stop} className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close guide">
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex gap-1 px-4 pt-3">
        {DEMO_STEPS.map((_, i) => (
          <button
            key={i}
            onClick={() => go(i)}
            aria-label={`Go to step ${i + 1}`}
            className={cx('h-1.5 flex-1 rounded-full transition', i < step ? 'bg-brand-600' : i === step ? 'bg-brand-500' : 'bg-line')}
          />
        ))}
      </div>
      <div className="px-4 pt-3 pb-4">
        <p className="text-xs font-semibold text-brand-700">
          Step {step + 1} of {DEMO_STEPS.length} · {s.role === 'atom' ? 'Atom View' : 'Client View'}
        </p>
        <h3 className="mt-1 text-sm font-semibold text-ink">{s.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.body}</p>
        {done ? (
          <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
            <CircleCheck className="size-4" /> {finished ? 'Lifecycle complete. Every step is on one record.' : 'Done. Continue to the next step.'}
          </p>
        ) : (
          <Button variant="primary" size="sm" className="mt-3" icon={Play} onClick={() => perform()}>
            {roleMismatch && !s.actionLabel.startsWith('Switch') && !s.actionLabel.startsWith('Back') ? `${s.actionLabel} (switches view)` : s.actionLabel}
          </Button>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <Button variant="ghost" size="sm" icon={ChevronLeft} disabled={step === 0} onClick={() => go(step - 1)}>
            Back
          </Button>
          {last ? (
            <Button variant="secondary" size="sm" onClick={stop}>
              Finish
            </Button>
          ) : (
            <Button
              variant={done || !s.done ? 'primary' : 'secondary'}
              size="sm"
              iconRight={ChevronRight}
              onClick={() => {
                go(step + 1)
                perform(step + 1)
              }}
            >
              Next step
            </Button>
          )}
        </div>
      </div>
    </aside>
  )
}
