import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  Building2,
  CheckCheck,
  ChevronDown,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  Menu,
  PlayCircle,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  SquareKanban,
  Monitor,
  Moon,
  Stamp,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react'
import { dueBucket } from '../../domain/query'
import { AssistantProvider, useAssistant } from '../ai/Assistant'
import { useStore } from '../../state/store'
import { useTheme, type ThemePref } from '../../state/theme'
import { useToast } from '../../state/toast'
import { useDemo } from '../../demo/demo'
import { DemoGuide } from '../../demo/DemoGuide'
import { markNotificationsRead } from '../../domain/actions'
import { cx, fmtRelative } from '../../lib/format'
import { Avatar, ConfirmDialog } from '../ui/kit'

/**
 * Atom wordmark (lowercase with the brand caret), used as the workspace badge. Swap for the
 * official SVG once Atom supplies it (see README → Brand assets).
 */
export function AtomMark({ compact }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-baseline leading-none select-none" aria-label="Atom">
      <span className={cx('relative -top-[0.3em] mr-0.5 font-normal text-violet-500', compact ? 'text-[15px]' : 'text-[18px]')} aria-hidden>
        ^
      </span>
      <span className={cx('font-semibold tracking-[0.02em] text-ink lowercase', compact ? 'text-[14px]' : 'text-[16px]')} aria-hidden>
        atom
      </span>
    </span>
  )
}

const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`

/** Official ScalePods wordmark: white on dark, black on light (brand-kit rule). */
export function ScalePodsLogo({ className }: { className?: string }) {
  const { theme } = useTheme()
  return <img src={asset(`brand/logo-${theme === 'dark' ? 'white' : 'black'}.png`)} alt="ScalePods" className={cx('w-auto select-none', className)} draggable={false} />
}

/** The dotted-pod icon on its own, for tight spots. */
export function ScalePodsIcon({ className }: { className?: string }) {
  return <img src={asset('brand/icon.png')} alt="" aria-hidden className={cx('rounded-md bg-black object-contain p-0.5', className)} draggable={false} />
}

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      onClick={toggle}
      className="hidden rounded-lg p-2 text-muted transition hover:bg-soft hover:text-ink sm:inline-flex"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
    >
      {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  )
}

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; end?: boolean; badge?: number; section?: string }

function useNav(): NavItem[] {
  const { role, tasks } = useStore()
  const awaitingClient = tasks.filter((t) => t.status === 'client_review').length
  const readyToDeliver = tasks.filter((t) => t.status === 'approved').length
  const revisions = tasks.filter((t) => t.status === 'revision_required').length
  const overdue = tasks.filter((t) => dueBucket(t) === 'overdue').length
  return [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/pipeline', label: 'Creative Pipeline', icon: SquareKanban },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    {
      to: '/approvals',
      label: 'Approvals',
      icon: Stamp,
      badge: role === 'client' ? awaitingClient : readyToDeliver + revisions,
    },
    { to: '/files', label: 'Files', icon: FolderOpen },
    ...(role === 'atom'
      ? [
          { to: '/workload', label: 'Team Workload', icon: Users, badge: overdue, section: 'Manage' },
          { to: '/automations', label: 'Automations', icon: Workflow },
        ]
      : []),
    { to: '/settings', label: 'Settings', icon: Settings },
  ]
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const nav = useNav()
  const { role } = useStore()
  const demo = useDemo()
  const [confirm, setConfirm] = useState<'start' | 'reset' | null>(null)
  const { reset } = useStore()
  const toast = useToast()
  const navigate = useNavigate()

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-4">
        <ScalePodsLogo className="h-6" />
        <p className="mt-2 text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Creative Operations</p>
      </div>
      <div className="mx-3 mb-4 flex items-center gap-2.5 rounded-xl border border-line bg-soft px-3 py-2.5">
        <span className="flex h-8 shrink-0 items-center justify-center rounded-lg bg-surface px-2 ring-1 ring-line">
          <AtomMark compact />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">Creative Ops</span>
          <span className="block truncate text-[11px] text-muted">{role === 'atom' ? 'Agency workspace' : 'Shared with you by Atom'}</span>
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 px-3">
        {nav.map((n) => (
          <div key={n.to}>
            {n.section && <p className="px-3 pt-4 pb-1.5 text-[10px] font-semibold tracking-[0.16em] text-subtle uppercase">{n.section}</p>}
            <NavLink
              to={n.to}
              end={n.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-body hover:bg-soft hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <n.icon className="size-[18px]" />
                  <span className="flex-1">{n.label}</span>
                  {!!n.badge && (
                    <span className={cx('rounded-full px-1.5 py-px text-[11px] font-semibold', n.to === '/workload' ? 'bg-rose-500 text-white' : 'bg-brand-600 text-on-brand')} title={n.to === '/workload' ? 'Overdue creatives' : undefined}>
                      {n.badge}
                    </span>
                  )}
                  {isActive && <span className="size-1.5 rounded-full bg-brand-500 shadow-[0_0_8px_var(--color-brand-500)]" aria-hidden />}
                </>
              )}
            </NavLink>
          </div>
        ))}
      </nav>
      <div className="space-y-2 border-t border-line p-3">
        <button
          onClick={() => setConfirm('start')}
          className="aura-cta flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-white transition hover:brightness-125"
        >
          <PlayCircle className="size-[18px] text-[#b1d997]" />
          <span>
            Start Creative Lifecycle Demo
            <span className="block text-[11px] font-normal text-white/60">Guided 10-step walkthrough</span>
          </span>
        </button>
        <button onClick={() => setConfirm('reset')} className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-muted hover:bg-soft hover:text-ink">
          <RotateCcw className="size-3.5" /> Reset demo data
        </button>
        <p className="px-1 pt-1 text-[11px] text-subtle">{role === 'atom' ? 'Atom View' : 'Client View'} · demo prototype</p>
      </div>
      <ConfirmDialog
        open={confirm === 'start'}
        onClose={() => setConfirm(null)}
        title="Start the Creative Lifecycle Demo?"
        body="Demo data will be reset so the Homepage Promotional Banner starts at Version 1 in client review. A guide will walk you through all 10 steps. You can also perform each action manually."
        confirmLabel="Start demo"
        icon={PlayCircle}
        onConfirm={() => {
          onNavigate?.()
          demo.start()
        }}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        onClose={() => setConfirm(null)}
        title="Reset demo data?"
        body="All changes, uploads and comments made during this session will be cleared and the original seeded workspace restored."
        confirmLabel="Reset demo"
        variant="danger"
        icon={RotateCcw}
        onConfirm={async () => {
          await reset('default')
          demo.stop()
          onNavigate?.()
          navigate('/')
          toast('success', 'Demo data reset', 'The original seeded workspace is restored.')
        }}
      />
    </div>
  )
}

function RoleSwitcher() {
  const { role, setRole } = useStore()
  const toast = useToast()
  const opt = (r: 'atom' | 'client', label: string) => (
    <button
      onClick={() => {
        if (r === role) return
        setRole(r)
        toast('info', r === 'atom' ? 'Switched to Atom View' : 'Switched to Client View', r === 'atom' ? 'Signed in as Ishita Hora, Atom Project Lead' : 'Signed in as Ananya Desai, Meridian Financial Services (fictional)')
      }}
      aria-pressed={role === r}
      className={cx(
        'rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition sm:px-3',
        role === r ? (r === 'atom' ? 'bg-brand-600 text-on-brand shadow-sm' : 'bg-violet-600 text-white shadow-sm') : 'text-muted hover:text-ink',
      )}
    >
      <span className="sm:hidden">{label.replace(' View', '')}</span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
  return (
    <div className="flex items-center gap-2">
      <span className="hidden rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 uppercase lg:inline">Demo</span>
      <div className="flex rounded-lg border border-line bg-soft p-0.5" role="group" aria-label="Demo role switcher">
        {opt('atom', 'Atom View')}
        {opt('client', 'Client View')}
      </div>
    </div>
  )
}

function ClientSelector() {
  const { role, state, clientScope, setClientScope, clientId } = useStore()
  if (role === 'client') {
    const c = state.clients.find((x) => x.id === clientId)
    return (
      <span className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink md:flex">
        <Building2 className="size-4 text-violet-600" /> {c?.name}
      </span>
    )
  }
  return (
    <label className="relative hidden items-center md:flex">
      <Building2 className="pointer-events-none absolute left-2.5 size-4 text-muted" />
      <select
        value={clientScope}
        onChange={(e) => setClientScope(e.target.value)}
        className="h-9 appearance-none rounded-lg border border-line bg-surface pr-8 pl-8 text-sm font-medium text-ink outline-none hover:border-line-strong focus:border-brand-500"
        aria-label="Client selection"
      >
        <option value="all">All clients</option>
        {state.clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-muted" />
    </label>
  )
}

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close()
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open, close])
  return ref
}

function Notifications() {
  const { state, role, tasks, quiet } = useStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useClickAway(open, () => setOpen(false))
  const visibleIds = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks])
  const list = state.notifications.filter((n) => n.audience === role && visibleIds.has(n.taskId)).slice(0, 12)
  const unread = list.filter((n) => !n.read).length
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-lg p-2 text-muted hover:bg-soft hover:text-ink" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="pop-in absolute right-0 z-50 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button onClick={() => quiet((s) => markNotificationsRead(s, role))} className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-700">
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </div>
          <ul className="scroll-thin max-h-96 overflow-y-auto">
            {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">You’re all caught up.</li>}
            {list.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => {
                    quiet((s) => markNotificationsRead(s, role, n.taskId))
                    setOpen(false)
                    navigate(`/tasks/${n.taskId}`)
                  }}
                  className="flex w-full gap-3 px-4 py-3 text-left hover:bg-soft"
                >
                  <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand-500')} />
                  <span className="min-w-0">
                    <span className={cx('block text-sm', n.read ? 'text-body' : 'font-medium text-ink')}>{n.message}</span>
                    <span className="text-xs text-muted">{fmtRelative(n.at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Profile() {
  const { actor, role, state, clientId } = useStore()
  const [open, setOpen] = useState(false)
  const ref = useClickAway(open, () => setOpen(false))
  const navigate = useNavigate()
  const org = role === 'atom' ? 'Atom Network' : state.clients.find((c) => c.id === clientId)?.name
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg py-1 pr-1.5 pl-1 hover:bg-soft" aria-label="User profile">
        <Avatar user={actor.user} />
        <span className="hidden text-left xl:block">
          <span className="block text-sm leading-tight font-semibold text-ink">{actor.user.name}</span>
          <span className="block text-xs leading-tight text-muted">{actor.user.title.split(' · ')[0]}</span>
        </span>
        <ChevronDown className="hidden size-4 text-muted xl:block" />
      </button>
      {open && (
        <div className="pop-in absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Avatar user={actor.user} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{actor.user.name}</p>
              <p className="truncate text-xs text-muted">{actor.user.title}</p>
              <p className="truncate text-xs text-muted">{org}</p>
            </div>
          </div>
          <ThemeChoice />
          <div className="border-t border-line px-4 py-3 text-xs leading-relaxed text-muted">
            Demo persona. The role switcher is for presentation only and is not secure authentication.
          </div>
          <button
            onClick={() => {
              setOpen(false)
              navigate('/settings?section=access')
            }}
            className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-soft"
          >
            <ShieldCheck className="size-4 text-brand-700" /> Access & deployment information
          </button>
        </div>
      )}
    </div>
  )
}

function ThemeChoice() {
  const { pref, setPref } = useTheme()
  const opts: { id: ThemePref; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ]
  return (
    <div className="px-4 py-3">
      <p className="mb-2 text-[10px] font-semibold tracking-[0.2em] text-subtle uppercase">Theme</p>
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-soft p-0.5" role="radiogroup" aria-label="Theme">
        {opts.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={pref === o.id}
            onClick={() => setPref(o.id)}
            className={cx(
              'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition',
              pref === o.id ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink',
            )}
          >
            <o.icon className="size-3.5" /> {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function AskAiButton() {
  const ai = useAssistant()
  return (
    <button
      onClick={() => ai.open()}
      className="flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2 py-1.5 text-xs font-semibold text-brand-700 transition hover:border-brand-300 sm:px-2.5"
      aria-label="Ask AI"
    >
      <Sparkles className="size-4" />
      <span className="hidden md:inline">Ask AI</span>
    </button>
  )
}

export function AppShell() {
  return (
    <AssistantProvider>
      <Shell />
    </AssistantProvider>
  )
}

function Shell() {
  const [drawer, setDrawer] = useState(false)
  const { role } = useStore()
  const location = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>
      {drawer && (
        <div className="fade-in fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setDrawer(false)}>
          <aside className="pop-in h-full w-72 bg-surface shadow-pop" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setDrawer(false)} className="absolute top-4 left-[17rem] rounded-lg p-1.5 text-white" aria-label="Close menu">
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className={cx('sticky top-0 z-20 border-b bg-surface/90 backdrop-blur', role === 'client' ? 'border-violet-200' : 'border-line')}>
          {role === 'client' && <div className="h-0.5 bg-violet-500" />}
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button onClick={() => setDrawer(true)} className="rounded-lg p-2 text-muted hover:bg-soft lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <div className="flex min-w-0 items-center gap-3">
              <span className="lg:hidden">
                <ScalePodsLogo className="h-[18px]" />
              </span>
              <span className="hidden items-center gap-2 text-sm lg:flex">
                <span className="font-semibold text-ink">{role === 'client' ? 'Creative Workspace' : 'Atom Workspace'}</span>
                <span className="text-subtle">/</span>
              </span>
              <ClientSelector />
            </div>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <AskAiButton />
              <RoleSwitcher />
              <ThemeToggle />
              <Notifications />
              <Profile />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
      <DemoGuide />
    </div>
  )
}
