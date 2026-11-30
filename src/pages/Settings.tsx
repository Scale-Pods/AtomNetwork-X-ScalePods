import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bell,
  Check,
  Database,
  Globe,
  HardDrive,
  KeyRound,
  ListChecks,
  Lock,
  Minus,
  PlayCircle,
  RotateCcw,
  Server,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'
import { useDemo } from '../demo/demo'
import { cx, fmtDateTime } from '../lib/format'
import { Avatar, Badge, Button, ConfirmDialog, PageHeader } from '../components/ui/kit'

type Section = 'team' | 'access' | 'demo'

export function Settings() {
  const { role } = useStore()
  const [params, setParams] = useSearchParams()
  const sections: { id: Section; label: string; icon: LucideIcon }[] =
    role === 'atom'
      ? [
          { id: 'team', label: 'Team & roles', icon: Users },
          { id: 'access', label: 'Access & deployment', icon: ShieldCheck },
          { id: 'demo', label: 'Demo data', icon: Database },
        ]
      : [
          { id: 'access', label: 'Access & security', icon: ShieldCheck },
          { id: 'team', label: 'Your Atom team', icon: Users },
        ]
  const requested = params.get('section') as Section | null
  const section = sections.find((s) => s.id === requested)?.id ?? sections[0].id

  return (
    <>
      <PageHeader title="Workspace" accent="settings" subtitle={role === 'atom' ? 'Workspace members, permissions, deployment requirements and demo controls.' : 'How access to this workspace is controlled.'} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => setParams({ section: s.id }, { replace: true })}
              className={cx('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium', section === s.id ? 'bg-surface text-ink shadow-card ring-1 ring-line' : 'text-muted hover:text-ink')}
            >
              <s.icon className="size-4" /> {s.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {section === 'team' && <Team />}
          {section === 'access' && <Access />}
          {section === 'demo' && role === 'atom' && <DemoData />}
        </div>
      </div>
    </>
  )
}

const PERMS: [string, boolean, boolean][] = [
  ['Submit a creative brief', true, true],
  ['Assign creatives to Atom team members', true, false],
  ['Move creatives between production stages', true, false],
  ['Upload creative versions', true, false],
  ['Approve internally & submit for client review', true, false],
  ['See internal notes and internal drafts', true, false],
  ['Comment on a creative', true, true],
  ['Attach files and paste screenshots in the conversation', true, true],
  ['Create subtasks, set owners and log time', true, false],
  ['See team workload and performance', true, false],
  ['Manage workflow automations', true, false],
  ['Ask AI (answers limited to what the role can see)', true, true],
  ['Request changes on a submitted creative', false, true],
  ['Approve a creative', false, true],
  ['Mark a creative as delivered', true, false],
  ['Download approved final files', true, true],
  ['See other clients’ projects', true, false],
]

function Team() {
  const { state, role, clientId } = useStore()
  const atom = state.users.filter((u) => u.org === 'atom')
  const clientUsers = state.users.filter((u) => u.org === 'client' && u.clientId === clientId)
  const Cell = ({ on }: { on: boolean }) => (on ? <Check className="mx-auto size-4 text-emerald-600" /> : <Minus className="mx-auto size-4 text-subtle" />)
  return (
    <div className="space-y-6">
      <section className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <p className="text-sm font-semibold text-ink">{role === 'atom' ? 'Workspace members' : 'People working on your creatives'}</p>
        </div>
        <ul className="divide-y divide-line">
          {[...atom, ...(role === 'atom' ? state.users.filter((u) => u.org === 'client') : clientUsers)].map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar user={u} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{u.name}</p>
                <p className="text-xs text-muted">{u.title}</p>
              </div>
              {u.org === 'atom' ? (
                <Badge tone="indigo">Atom</Badge>
              ) : (
                <Badge tone="violet">Client · {state.clients.find((c) => c.id === u.clientId)?.name}</Badge>
              )}
            </li>
          ))}
        </ul>
      </section>
      {role === 'atom' && (
        <section className="card scroll-thin overflow-x-auto">
          <div className="border-b border-line px-5 py-4">
            <p className="text-sm font-semibold text-ink">Role permissions</p>
            <p className="text-xs text-muted">Enforced in the prototype’s UI and workflow rules. Production enforces the same rules server-side.</p>
          </div>
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-semibold text-muted">
                <th className="py-2.5 pl-5 text-left">Capability</th>
                <th className="w-32 py-2.5">Atom team</th>
                <th className="w-32 py-2.5 pr-5">Client reviewer</th>
              </tr>
            </thead>
            <tbody>
              {PERMS.map(([label, a, c]) => (
                <tr key={label} className="border-b border-line last:border-0">
                  <td className="py-2.5 pl-5 text-body">{label}</td>
                  <td className="py-2.5">
                    <Cell on={a} />
                  </td>
                  <td className="py-2.5 pr-5">
                    <Cell on={c} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}

const ACCESS: { icon: LucideIcon; title: string; prototype: string; production: string }[] = [
  {
    icon: Users,
    title: 'Controlled user access',
    prototype: 'Two demo personas (Atom, Client) switched from the top bar. Not authentication.',
    production: 'Named user accounts only, invited by the Atom admin. No self sign-up. Access removed centrally when someone leaves.',
  },
  {
    icon: ListChecks,
    title: 'Role-based permissions',
    prototype: 'Workflow rules block invalid actions (e.g. only the client can approve; nothing is delivered before approval).',
    production: 'The same rules enforced on the server (database row-level security), not only in the browser. Roles: Atom admin, Atom team, client approver, client viewer.',
  },
  {
    icon: Lock,
    title: 'Client-specific project visibility',
    prototype: 'Client View shows only projects shared with that client; internal notes, internal drafts and other clients are hidden.',
    production: 'Data isolation per client account enforced at the database level, with every query scoped to the signed-in user’s organisation.',
  },
  {
    icon: Globe,
    title: 'Approved application URL',
    prototype: 'Demo preview link.',
    production: 'Hosted on a single fixed URL on Atom’s own domain (for example creative.atomnetwork.in, to be confirmed), served over HTTPS only.',
  },
  {
    icon: ShieldCheck,
    title: 'URL whitelisting',
    prototype: 'Not applicable.',
    production: 'The client’s IT team whitelists that one URL (and the file-storage domain) for named marketing users. A short, one-time request on their side.',
  },
  {
    icon: Server,
    title: 'Hosting & data residency',
    prototype: 'Runs entirely in this browser; no data leaves the device.',
    production: 'Hosting region (for example an India region) to be validated with the client’s IT and compliance teams before go-live.',
  },
  {
    icon: KeyRound,
    title: 'Authentication & MFA',
    prototype: 'None (demo switcher).',
    production: 'Single sign-on with the client’s Microsoft account (Microsoft Entra ID) so their existing MFA and access policies apply; email + MFA for Atom users.',
  },
  {
    icon: HardDrive,
    title: 'File storage & access',
    prototype: 'Uploads stay in this browser (IndexedDB) and are cleared by Reset Demo.',
    production: 'Private file storage, time-limited signed download links, no public URLs. Replaces WeTransfer and Drive links for final delivery.',
  },
  {
    icon: Bell,
    title: 'Notifications',
    prototype: 'In-app notification bell.',
    production: 'Email notifications (Outlook-friendly) for “ready for review”, “changes requested”, “approved” and “delivered”, so reviewers don’t have to check the portal.',
  },
]

function Access() {
  const { role } = useStore()
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
        <p className="font-semibold">This is a demonstration prototype.</p>
        <p className="mt-1">
          The role switcher is for presentation only and is not secure authentication. Meridian and Northwind data is fictional; the ScalePods creatives are real sample work shipped with the demo. Everything you change is stored only in this browser. No production-grade security,
          certification or regulatory compliance is claimed. The production requirements below would be scoped and validated with {role === 'client' ? 'your' : 'the client’s'} IT and compliance teams.
        </p>
      </section>
      <section className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <p className="text-sm font-semibold text-ink">Access & Deployment Information</p>
          <p className="text-xs text-muted">What the prototype does today, and what a production deployment for a financial institution requires.</p>
        </div>
        <ul className="divide-y divide-line">
          {ACCESS.map((a) => (
            <li key={a.title} className="grid gap-3 px-5 py-4 md:grid-cols-[220px_1fr_1fr]">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <a.icon className="size-4 shrink-0 text-brand-700" /> {a.title}
              </p>
              <div>
                <Badge tone="gray">Prototype</Badge>
                <p className="mt-1.5 text-sm text-muted">{a.prototype}</p>
              </div>
              <div>
                <Badge tone="indigo">Production requirement</Badge>
                <p className="mt-1.5 text-sm text-body">{a.production}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function DemoData() {
  const { state, reset } = useStore()
  const toast = useToast()
  const demo = useDemo()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="space-y-5">
      <section className="card p-5">
        <p className="text-sm font-semibold text-ink">Demo data</p>
        <p className="mt-1 text-sm text-muted">
          Seeded {fmtDateTime(state.seededAt)} · {state.tasks.length} creatives · {state.files.length} files. All dates are relative to the day you load the demo, so deadlines never look stale. Changes
          persist across page refreshes until you reset.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" icon={PlayCircle} onClick={demo.start}>
            Start Creative Lifecycle Demo
          </Button>
          <Button variant="danger" icon={RotateCcw} onClick={() => setConfirm(true)}>
            Reset Demo
          </Button>
        </div>
      </section>
      <section className="card p-5 text-sm text-muted">
        <p className="font-semibold text-ink">Demo clients</p>
        <p className="mt-1">
          “Meridian Financial Services” and “Northwind Retail” are fictional demonstration clients. They are not Atom’s actual clients, and no real financial institution branding is used. The “ScalePods” client holds real creatives from ScalePods’ own marketing, to show real work moving through the workflow (Atom View only).
        </p>
      </section>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset demo data?"
        body="All changes, uploads and comments are cleared and the original seeded workspace is restored."
        confirmLabel="Reset Demo"
        variant="danger"
        icon={RotateCcw}
        onConfirm={async () => {
          await reset('default')
          demo.stop()
          navigate('/')
          toast('success', 'Demo data reset', 'The original seeded workspace is restored.')
        }}
      />
    </div>
  )
}
