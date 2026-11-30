const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })

export const fmtDate = (iso?: string) => (iso ? dateFmt.format(new Date(iso)) : '—')
export const fmtShort = (iso?: string) => (iso ? shortFmt.format(new Date(iso)) : '—')
export const fmtDateTime = (iso?: string) =>
  iso ? `${shortFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}` : '—'

export function fmtRelative(iso?: string, now = Date.now()): string {
  if (!iso) return '—'
  const diff = now - new Date(iso).getTime()
  const m = Math.round(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 7) return `${d}d ago`
  return fmtShort(iso)
}

/** "Due today", "Due in 3 days", "2 days overdue". */
export function fmtDue(iso: string, done = false): { label: string; overdue: boolean; soon: boolean } {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(iso)
  due.setHours(0, 0, 0, 0)
  const days = Math.round((due.getTime() - today.getTime()) / 86400000)
  if (done) return { label: fmtShort(iso), overdue: false, soon: false }
  if (days < 0) return { label: `${-days}d overdue`, overdue: true, soon: false }
  if (days === 0) return { label: 'Due today', overdue: false, soon: true }
  if (days === 1) return { label: 'Due tomorrow', overdue: false, soon: true }
  return { label: `Due ${fmtShort(iso)}`, overdue: false, soon: days <= 3 }
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')

export const toDateInput = (iso: string) => {
  const d = new Date(iso)
  const pad = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
