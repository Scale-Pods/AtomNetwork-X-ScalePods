import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Role, WorkspaceState } from '../domain/types'
import { DEMO_TASK_ID } from '../data/seed'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'

export interface DemoStep {
  title: string
  body: string
  role: Role
  /** Route to open for this step. */
  path: string
  /** UI signal to fire after navigating (opens the right modal / highlights). */
  signal?: string
  actionLabel: string
  done?: (s: WorkspaceState) => boolean
}

const task = (s: WorkspaceState) => s.tasks.find((t) => t.id === DEMO_TASK_ID)
const T = `/tasks/${DEMO_TASK_ID}`

export const DEMO_STEPS: DemoStep[] = [
  {
    title: 'Open the assignment and show the original brief',
    body: 'Every creative has one home. The brief, references and instructions arrived by email and now live on this record, not in a chat thread.',
    role: 'atom',
    path: `${T}?tab=brief`,
    actionLabel: 'Open the brief',
  },
  {
    title: 'Show the owner and the current status',
    body: 'Aditi Sharma owns the banner. It is in Client Review, so the ball is in the client’s court, and the due date is visible to both sides.',
    role: 'atom',
    path: `${T}?tab=brief`,
    signal: 'demo:highlight-header',
    actionLabel: 'Highlight owner & status',
  },
  {
    title: 'View Version 1',
    body: 'Version 1 passed internal review and was released to the client. Internal drafts never reach the client.',
    role: 'atom',
    path: `${T}?tab=creative`,
    actionLabel: 'Show Version 1',
  },
  {
    title: 'Switch to Client View',
    body: 'Now we are the bank’s marketing reviewer. They see a simple workspace with only their shared projects. No internal notes, no other clients.',
    role: 'client',
    path: T,
    actionLabel: 'Switch to Client View',
  },
  {
    title: 'Submit feedback and request changes',
    body: 'The reviewer records structured feedback against Version 1 instead of sending WhatsApp messages. The status moves to Revision Required automatically.',
    role: 'client',
    path: T,
    signal: 'demo:request-changes',
    actionLabel: 'Open Request Changes',
    done: (s) => (task(s)?.versions.length ?? 0) >= 1 && ['revision_required', 'internal_review', 'client_review', 'approved', 'delivered'].includes(task(s)!.status) && s.feedback.some((f) => f.taskId === DEMO_TASK_ID),
  },
  {
    title: 'Switch back to Atom View',
    body: 'Atom sees the revision request at once: the Feedback tab lists every point as an open item, linked to Version 1.',
    role: 'atom',
    path: `${T}?tab=feedback`,
    actionLabel: 'Back to Atom View',
  },
  {
    title: 'Upload Version 2 and resubmit for review',
    body: 'Aditi uploads the revision and ticks off which feedback it addresses. The project lead approves it internally and sends it to the client.',
    role: 'atom',
    path: `${T}?tab=creative`,
    signal: 'demo:upload-version',
    actionLabel: 'Upload Version 2',
    done: (s) => (task(s)?.versions.length ?? 0) >= 2 && ['client_review', 'approved', 'delivered'].includes(task(s)!.status),
  },
  {
    title: 'Switch to Client View',
    body: 'The reviewer sees Version 2 as the latest, with Version 1 kept in the history and each feedback point marked as addressed.',
    role: 'client',
    path: T,
    actionLabel: 'Switch to Client View',
  },
  {
    title: 'Approve the creative',
    body: 'One click, one confirmation. The approval is recorded with the reviewer’s name and time.',
    role: 'client',
    path: T,
    signal: 'demo:approve',
    actionLabel: 'Approve Version 2',
    done: (s) => ['approved', 'delivered'].includes(task(s)?.status ?? ''),
  },
  {
    title: 'Switch back to Atom View and mark it as delivered',
    body: 'Atom closes the loop. The approved files become the final deliverables the client downloads from the portal, with no WeTransfer or Drive links.',
    role: 'atom',
    path: `${T}?tab=approvals`,
    signal: 'demo:deliver',
    actionLabel: 'Mark as Delivered',
    done: (s) => task(s)?.status === 'delivered',
  },
]

interface DemoCtx {
  active: boolean
  step: number
  start: () => Promise<void>
  stop: () => void
  go: (i: number) => void
  perform: (i?: number) => void
}

const Ctx = createContext<DemoCtx | null>(null)
const KEY = 'scalepods.creativeOps.demo'

export function DemoProvider({ children }: { children: ReactNode }) {
  const { reset, setRole, emit } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { active: boolean; step: number } | null
    } catch {
      return null
    }
  })()
  const [active, setActive] = useState(saved?.active ?? false)
  const [step, setStep] = useState(saved?.step ?? 0)

  useEffect(() => {
    sessionStorage.setItem(KEY, JSON.stringify({ active, step }))
  }, [active, step])

  const perform = useCallback(
    (i = step) => {
      const s = DEMO_STEPS[i]
      setRole(s.role)
      navigate(s.path)
      if (s.signal) setTimeout(() => emit(s.signal!), 150)
    },
    [step, setRole, navigate, emit],
  )

  const start = useCallback(async () => {
    await reset('lifecycle')
    setActive(true)
    setStep(0)
    setRole('atom')
    navigate(DEMO_STEPS[0].path)
    toast('info', 'Creative Lifecycle Demo started', 'Demo data was reset to the walkthrough starting point.')
  }, [reset, setRole, navigate, toast])

  const value: DemoCtx = {
    active,
    step,
    start,
    stop: () => setActive(false),
    go: (i) => setStep(Math.max(0, Math.min(DEMO_STEPS.length - 1, i))),
    perform,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDemo() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useDemo outside DemoProvider')
  return c
}
