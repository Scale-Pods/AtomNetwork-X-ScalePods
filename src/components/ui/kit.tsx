import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'
import type { Priority, Role, Status, User } from '../../domain/types'
import {
  CLIENT_STAGE_META,
  PRIORITY_META,
  STATUS_META,
  clientStage,
  type Tone,
} from '../../domain/workflow'
import { cx, initials } from '../../lib/format'

// ─── Button ────────────────────────────────────────────────────────────────

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'soft'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-600 text-on-brand hover:brightness-110 shadow-sm disabled:opacity-50',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-soft shadow-sm disabled:text-subtle',
  ghost: 'text-body hover:bg-soft hover:text-ink disabled:text-subtle',
  danger: 'bg-surface text-rose-700 border border-rose-200 hover:bg-rose-50 disabled:opacity-50',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm disabled:opacity-50',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100 disabled:opacity-50',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  icon?: LucideIcon
  iconRight?: LucideIcon
}) {
  const sizes = { sm: 'h-8 px-3 text-xs gap-1.5', md: 'h-9 px-3.5 text-sm gap-2', lg: 'h-11 px-5 text-sm gap-2' }
  return (
    <button
      type="button"
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-lg font-semibold whitespace-nowrap transition disabled:cursor-not-allowed',
        sizes[size],
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} />}
      {children}
      {IconRight && <IconRight className={size === 'sm' ? 'size-3.5' : 'size-4'} />}
    </button>
  )
}

// ─── Badges ────────────────────────────────────────────────────────────────

const TONES: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  violet: 'bg-lav-100 text-violet-700 ring-violet-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200',
  gray: 'bg-gray-100 text-gray-600 ring-gray-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
}
export const DOT: Record<Tone, string> = {
  slate: 'bg-slate-400',
  blue: 'bg-sky-500',
  indigo: 'bg-indigo-500',
  violet: 'bg-violet-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  teal: 'bg-teal-500',
  gray: 'bg-gray-400',
  rose: 'bg-rose-500',
}

export function Badge({ tone = 'slate', children, dot, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset', TONES[tone], className)}>
      {dot && <span className={cx('size-1.5 rounded-full', DOT[tone])} />}
      {children}
    </span>
  )
}

export function StatusBadge({ status, role = 'atom' }: { status: Status; role?: Role }) {
  if (role === 'client') {
    const m = CLIENT_STAGE_META[clientStage(status)]
    return (
      <Badge tone={m.tone} dot>
        {m.label}
      </Badge>
    )
  }
  const m = STATUS_META[status]
  return (
    <Badge tone={m.tone} dot>
      {m.label}
    </Badge>
  )
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const m = PRIORITY_META[priority]
  return <Badge tone={m.tone}>{m.label}</Badge>
}

// ─── Avatar ────────────────────────────────────────────────────────────────

export function Avatar({ user, size = 'md', ring }: { user?: User; size?: 'xs' | 'sm' | 'md' | 'lg'; ring?: boolean }) {
  const s = { xs: 'size-5 text-[9px]', sm: 'size-6 text-[10px]', md: 'size-8 text-xs', lg: 'size-10 text-sm' }[size]
  if (!user)
    return (
      <span className={cx('inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-subtle', s)} title="Unassigned">
        ?
      </span>
    )
  return (
    <span
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', s, ring && 'ring-2 ring-surface')}
      style={{ backgroundColor: user.color }}
      title={`${user.name} · ${user.title}`}
    >
      {initials(user.name)}
    </span>
  )
}

export function UserChip({ user, sub }: { user?: User; sub?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar user={user} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-ink">{user?.name ?? 'Unassigned'}</span>
        {sub && user && <span className="block truncate text-xs text-muted">{user.title}</span>}
      </span>
    </span>
  )
}

// ─── Modal & confirm ───────────────────────────────────────────────────────

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    panel.current?.querySelector<HTMLElement>('textarea, input, select, button[data-autofocus]')?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-5xl' }[size]
  return (
    <div className="fade-in fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cx('pop-in flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-surface shadow-pop sm:rounded-2xl', w)}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <button onClick={onClose} className="-mr-2 rounded-lg p-1.5 text-subtle hover:bg-soft hover:text-ink" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-soft/60 px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  variant = 'primary',
  icon,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  body: ReactNode
  confirmLabel: string
  variant?: Variant
  icon?: LucideIcon
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={variant}
            icon={icon}
            data-autofocus
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-body">{body}</div>
    </Modal>
  )
}

// ─── Layout helpers ────────────────────────────────────────────────────────

/**
 * Page opener in the ScalePods headline style: bold Inter, tight tracking, and an optional
 * Instrument Serif italic accent word in sage. `hero` wraps it in the glow band (Overview pages).
 */
export function PageHeader({
  title,
  accent,
  subtitle,
  actions,
  eyebrow,
  hero,
}: {
  title: string
  accent?: string
  subtitle?: string
  actions?: ReactNode
  eyebrow?: ReactNode
  hero?: boolean
}) {
  return (
    <div
      className={cx(
        'mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        hero && 'aura-hero rounded-3xl px-6 pt-10 pb-7 sm:px-8 sm:pt-14',
      )}
    >
      <div className="min-w-0">
        {eyebrow && <div className="mb-3">{eyebrow}</div>}
        <h1 className={cx('font-bold tracking-[-0.025em] text-balance text-ink', hero ? 'text-[30px] leading-tight sm:text-[40px]' : 'text-[24px] sm:text-[28px]')}>
          {title}
          {accent && <span className={cx('accent-serif ml-2', hero ? 'text-[36px] sm:text-[48px]' : 'text-[28px] sm:text-[33px]')}>{accent}</span>}
        </h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function SectionTitle({ children, action, count }: { children: ReactNode; action?: ReactNode; count?: number }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
        {children}
        {count !== undefined && <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-muted">{count}</span>}
      </h2>
      {action}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface/60 px-6 py-10 text-center">
      <span className="mb-3 flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon className="size-5" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; icon?: LucideIcon; count?: number; dot?: boolean }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="scroll-thin -mb-px flex gap-1 overflow-x-auto" role="tablist">
      {tabs.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cx(
              'relative flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition',
              active ? 'border-brand-600 text-ink' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t.icon && <t.icon className="size-4" />}
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className={cx('rounded-full px-1.5 text-xs font-semibold', active ? 'bg-brand-50 text-brand-700' : 'bg-soft text-muted')}>{t.count}</span>
            )}
            {t.dot && <span className="size-2 rounded-full bg-rose-500" aria-label="New" />}
          </button>
        )
      })}
    </div>
  )
}

export function Field({ label, hint, children, required, className }: { label: string; hint?: string; children: ReactNode; required?: boolean; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Stat({ label, value, icon: Icon, tone, hint, onClick }: { label: string; value: number | string; icon: LucideIcon; tone: Tone; hint?: string; onClick?: () => void }) {
  const iconTone: Record<Tone, string> = {
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-sky-50 text-sky-600',
    indigo: 'bg-brand-50 text-brand-700',
    violet: 'bg-lav-100 text-violet-600',
    amber: 'bg-amber-50 text-amber-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    teal: 'bg-teal-50 text-teal-600',
    gray: 'bg-gray-100 text-gray-500',
    rose: 'bg-rose-50 text-rose-600',
  }
  return (
    <button onClick={onClick} className="card group flex w-full items-start justify-between gap-3 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lift">
      <div>
        <p className="text-sm font-medium text-muted">{label}</p>
        <p className="mt-2 text-[32px] leading-none font-bold tracking-[-0.03em] text-ink">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      <span className={cx('flex size-10 items-center justify-center rounded-xl', iconTone[tone])}>
        <Icon className="size-5" />
      </span>
    </button>
  )
}
