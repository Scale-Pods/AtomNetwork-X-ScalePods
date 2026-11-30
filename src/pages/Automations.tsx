import { ArrowRight, Bot, CalendarDays, CircleCheck, HardDrive, Mail, MessageSquare, PlugZap, Sparkles, Upload, Users, Zap, type LucideIcon } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import type { RuleTrigger } from '../domain/types'
import { setRuleEnabled } from '../domain/actions'
import { useStore } from '../state/store'
import { cx, fmtRelative } from '../lib/format'
import { Badge, PageHeader, SectionTitle } from '../components/ui/kit'

const TRIGGER: Record<RuleTrigger, { label: string; icon: LucideIcon }> = {
  changes_requested: { label: 'When the client requests changes', icon: MessageSquare },
  client_approved: { label: 'When the client approves', icon: CircleCheck },
  version_uploaded: { label: 'When a version is uploaded', icon: Upload },
  subtasks_done: { label: 'When every subtask is done', icon: Zap },
  overdue: { label: 'When a creative becomes overdue', icon: CalendarDays },
}

const INTEGRATIONS: { name: string; body: string; icon: LucideIcon }[] = [
  { name: 'Outlook / Gmail', body: 'Send reminders and “ready for review” emails, and log feedback that arrives by email straight onto the creative.', icon: Mail },
  { name: 'Google Workspace', body: 'Attach Drive files and Docs to briefs, and put deadlines on team calendars.', icon: HardDrive },
  { name: 'Slack / Teams', body: 'Post approvals and overdue alerts to a team channel.', icon: MessageSquare },
  { name: 'CRM', body: 'Create a project when a deal is won, and keep account owners updated.', icon: Users },
]

/** Every automation run, newest first, taken from the creatives' activity trails. */
function RecentRuns() {
  const { state, tasks } = useStore()
  const ids = new Set(tasks.map((t) => t.id))
  const runs = state.activity.filter((a) => a.message.startsWith('Automation:') && ids.has(a.taskId)).slice(0, 12)
  if (!runs.length) return null
  return (
    <section className="card mt-8 overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Zap className="size-4 text-brand-700" /> Recent runs
        </p>
        <span className="text-xs text-muted">Logged on each creative’s activity</span>
      </div>
      <ul className="divide-y divide-line">
        {runs.map((a) => {
          const t = state.tasks.find((x) => x.id === a.taskId)!
          return (
            <li key={a.id}>
              <Link to={`/tasks/${t.id}?tab=activity`} className="flex items-center gap-3 px-5 py-3 hover:bg-soft/60">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Bot className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">{a.message.replace(/^Automation:\s*/, '')}</span>
                  <span className="block truncate text-xs text-muted">
                    {t.code} · {t.title}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted">{fmtRelative(a.at)}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={cx('relative h-6 w-11 shrink-0 rounded-full transition', on ? 'bg-brand-600' : 'bg-line-strong')}>
      <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

export function Automations() {
  return useStore().role === 'atom' ? <AutomationsPage /> : <Navigate to="/" replace />
}

function AutomationsPage() {
  const { state, run, actor } = useStore()
  const totalRuns = state.rules.reduce((n, r) => n + r.runs, 0)

  return (
    <>
      <PageHeader
        title="Workflow"
        accent="Automations"
        subtitle="Rules that do the routine follow-up for you: turning feedback into to-dos, closing checklists, routing versions and nudging owners. Live rules run in this demo; the rest need an integration."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm text-muted">Active rules</p>
          <p className="mt-2 text-[32px] leading-none font-bold tracking-tight text-ink">{state.rules.filter((r) => r.enabled).length}</p>
          <p className="mt-1 text-xs text-muted">of {state.rules.length} in this workspace</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-muted">Times rules ran</p>
          <p className="mt-2 text-[32px] leading-none font-bold tracking-tight text-ink">{totalRuns}</p>
          <p className="mt-1 text-xs text-muted">Each run is logged on the creative’s activity</p>
        </div>
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-700">
            <Sparkles className="size-4" /> Try it
          </p>
          <p className="mt-2 text-sm text-body">Switch to Client View and request changes on a creative. The feedback appears as a subtask checklist for the designer.</p>
        </div>
      </div>

      <SectionTitle count={state.rules.length}>Rules</SectionTitle>
      <ul className="space-y-3">
        {state.rules.map((r) => {
          const t = TRIGGER[r.trigger]
          return (
            <li key={r.id} className={cx('card flex flex-col gap-4 p-5 sm:flex-row sm:items-center', !r.enabled && 'opacity-75')}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Bot className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {r.name}
                  {r.live ? <Badge tone="emerald">Live in demo</Badge> : <Badge tone="gray">Needs email integration</Badge>}
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-body">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-soft px-2 py-0.5 text-xs font-medium text-ink">
                    <t.icon className="size-3.5" /> {t.label}
                  </span>
                  <ArrowRight className="size-3.5 text-subtle" />
                  <span>{r.action}</span>
                </p>
                <p className="mt-1.5 text-xs text-muted">{r.runs ? `Ran ${r.runs} time${r.runs === 1 ? '' : 's'} · last ${fmtRelative(r.lastRunAt)}` : 'Has not run yet'}</p>
              </div>
              <Toggle
                on={r.enabled}
                label={`${r.enabled ? 'Turn off' : 'Turn on'} ${r.name}`}
                onChange={() => run((s) => setRuleEnabled(s, r.id, !r.enabled, actor), r.enabled ? `Rule turned off: ${r.name}` : `Rule turned on: ${r.name}`)}
              />
            </li>
          )
        })}
      </ul>

      <RecentRuns />

      <div className="mt-8">
        <SectionTitle>Integrations</SectionTitle>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {INTEGRATIONS.map((i) => (
            <div key={i.name} className="card flex gap-4 p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-soft text-ink">
                <i.icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  {i.name} <Badge tone="gray">Production</Badge>
                </p>
                <p className="mt-1 text-sm text-muted">{i.body}</p>
              </div>
              <span className="flex items-start">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-subtle" title="Connected during the production build">
                  <PlugZap className="size-3.5" /> Connect
                </span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Integrations are scoped and connected during the production build, using each organisation’s own accounts and permissions.</p>
      </div>
    </>
  )
}
