// Seeded demonstration data. All dates are relative to "now" (fix #1) so the demo never
// shows stale or overdue deadlines on presentation day.
//
// "Meridian Financial Services" and "Northwind Retail" are fictional demo clients and must
// not be represented as Atom's actual clients.

import type {
  Activity,
  ApprovalEvent,
  AutomationRule,
  Category,
  Comment,
  Feedback,
  FileRef,
  Notification,
  Priority,
  Project,
  Status,
  Subtask,
  Task,
  User,
  Version,
  WorkspaceState,
} from '../domain/types'

// Bump when seed data changes so every browser reloads the fresh demo workspace.
export const SCHEMA_VERSION = 8

export type Scenario = 'default' | 'lifecycle'

export const DEMO_TASK_ID = 't_banner'
export const ATOM_PERSONA_ID = 'u_ishita'
export const CLIENT_PERSONA_ID = 'u_client'
export const PRIMARY_CLIENT_ID = 'c_meridian'

export function buildSeed(scenario: Scenario = 'default', now = new Date()): WorkspaceState {
  /** ISO timestamp `days` from now (negative = past), at a given hour. */
  const at = (days: number, hour = 11, minute = 0) => {
    const d = new Date(now)
    d.setDate(d.getDate() + days)
    d.setHours(hour, minute, 0, 0)
    return d.toISOString()
  }
  /** Hours before now, for "just happened" activity. */
  const ago = (hours: number) => new Date(now.getTime() - hours * 3600_000).toISOString()

  const users: User[] = [
    { id: 'u_ishita', name: 'Ishita Hora', title: 'Atom Project Lead', org: 'atom', color: '#3d6a24' },
    { id: 'u_priya', name: 'Priya Nair', title: 'Project Manager', org: 'atom', color: '#0f766e' },
    { id: 'u_aditi', name: 'Aditi Sharma', title: 'Creative Designer', org: 'atom', color: '#6142a6' },
    { id: 'u_rohan', name: 'Rohan Mehta', title: 'Video Designer', org: 'atom', color: '#b0532f' },
    { id: 'u_kanan', name: 'Kanan Verma', title: 'Graphic Designer', org: 'atom', color: '#9a7020' },
    { id: 'u_pooja', name: 'Pooja Iyer', title: 'Copywriter', org: 'atom', color: '#be123c' },
    { id: 'u_sameer', name: 'Sameer Khan', title: 'Motion Designer', org: 'atom', color: '#475569' },
    {
      id: 'u_client',
      name: 'Ananya Desai',
      title: 'Marketing Manager · Client Reviewer',
      org: 'client',
      clientId: 'c_meridian',
      color: '#2a6fb5',
    },
    {
      id: 'u_nw',
      name: 'Daniel Brooks',
      title: 'Brand Lead · Client Reviewer',
      org: 'client',
      clientId: 'c_northwind',
      color: '#c2410c',
    },
    {
      id: 'u_sp',
      name: 'ScalePods Marketing',
      title: 'Brand team · Client Reviewer',
      org: 'client',
      clientId: 'c_scalepods',
      color: '#0b1a08',
    },
  ]

  /** Subtask tree: [title, assignee, due in days, done, children]. */
  type SubSpec = [string, string?, number?, boolean?, SubSpec[]?]
  const subs = (specs: SubSpec[], parentId?: string): Subtask[] =>
    specs.flatMap(([title, assigneeId, due, done = false, children]) => {
      const s: Subtask = { id: id('sub'), title, assigneeId, dueAt: due === undefined ? undefined : at(due, 18), done, doneAt: done ? at(Math.min(due ?? -1, -1), 16) : undefined, parentId }
      return [s, ...(children ? subs(children, s.id) : [])]
    })

  const files: FileRef[] = []
  const feedback: Feedback[] = []
  const comments: Comment[] = []
  const approvals: ApprovalEvent[] = []
  const activity: Activity[] = []
  const notifications: Notification[] = []
  let n = 0
  const id = (p: string) => `${p}_seed${++n}`

  const file = (
    taskId: string,
    name: string,
    seedAsset: string,
    kind: FileRef['kind'],
    uploadedBy: string,
    uploadedAt: string,
    versionNumber?: number,
    size = 380_000 + ((n * 7919) % 900_000),
  ) => {
    const f: FileRef = { id: id('fil'), taskId, name, mime: 'image/png', size, kind, versionNumber, uploadedBy, uploadedAt, seedAsset }
    files.push(f)
    return f.id
  }
  /** A real file shipped under public/ (sample creatives, moodboard references). */
  const sfile = (taskId: string, name: string, src: string, kind: FileRef['kind'], uploadedBy: string, uploadedAt: string, versionNumber?: number, size = 60_000) => {
    const f: FileRef = { id: id('fil'), taskId, name, mime: 'image/jpeg', size, kind, versionNumber, uploadedBy, uploadedAt, src }
    files.push(f)
    return f.id
  }
  const act = (taskId: string, userId: string, when: string, message: string, visibility: 'all' | 'atom' = 'all') =>
    activity.push({ id: id('act'), taskId, userId, at: when, message, visibility })
  const apv = (taskId: string, versionNumber: number, action: ApprovalEvent['action'], userId: string, when: string, note?: string) =>
    approvals.push({ id: id('apv'), taskId, versionNumber, action, userId, at: when, note })
  const fb = (taskId: string, versionNumber: number, text: string, when: string, status: Feedback['status'], addressedInVersion?: number, authorId = 'u_client') => {
    const f: Feedback = { id: id('fbk'), taskId, versionNumber, authorId, text, createdAt: when, status, addressedInVersion }
    feedback.push(f)
    return f.id
  }
  const cmt = (taskId: string, authorId: string, when: string, text: string, internal = false) =>
    comments.push({ id: id('cmt'), taskId, authorId, text, createdAt: when, internal })
  const version = (v: Omit<Version, 'addressesFeedbackIds'> & { addressesFeedbackIds?: string[] }): Version => ({
    addressesFeedbackIds: [],
    ...v,
  })

  const base = (t: Partial<Task> & Pick<Task, 'id' | 'code' | 'projectId' | 'title' | 'category' | 'status'>): Task => ({
    campaign: '',
    description: '',
    instructions: '',
    referenceLinks: [],
    priority: 'medium',
    receivedAt: at(-3),
    dueAt: at(5, 18),
    source: 'email',
    internalNotes: '',
    approvalStatus: 'awaiting_submission',
    versions: [],
    createdBy: 'u_ishita',
    createdAt: t.receivedAt ?? at(-3),
    updatedAt: at(-1),
    lastSeen: {},
    subtasks: [],
    ...t,
    startAt: t.startAt ?? t.receivedAt ?? at(-3),
  })

  // ── 1. Homepage Promotional Banner: the hero task for the walkthrough ──────────
  const banner = (): Task => {
    const T = 't_banner'
    const received = at(-6, 10, 20)
    act(T, 'u_ishita', received, 'Brief received (logged from email)')
    act(T, 'u_ishita', at(-6, 10, 45), 'Task assigned to Aditi Sharma')
    file(T, 'autosave-brand-reference.png', 'banner_ref', 'reference', 'u_client', received)
    cmt(T, 'u_priya', at(-6, 12), 'Compliance reminder: "T&Cs apply" must sit next to the CTA on every Meridian asset.', true)

    if (scenario === 'lifecycle') {
      // Walkthrough starting point: V1 is with the client, no feedback yet.
      file(T, 'homepage-banner-v1.png', 'banner_v1', 'creative', 'u_aditi', ago(26), 1)
      act(T, 'u_aditi', ago(26), 'Version 1 uploaded (first rendition)', 'atom')
      act(T, 'u_ishita', ago(24), 'Version 1 sent for client review')
      apv(T, 1, 'sent_to_client', 'u_ishita', ago(24))
      cmt(T, 'u_ishita', ago(24), 'Hi Ananya, the first rendition of the homepage banner is up for review.')
      notifications.push({ id: id('ntf'), audience: 'client', taskId: T, message: 'Homepage Promotional Banner: Version 1 is ready for your review', at: ago(24), read: false })
      return base({
        id: T,
        code: 'MFS-101',
        projectId: 'p_app',
        campaign: 'Autosave launch: Campaign A',
        title: 'Homepage Promotional Banner — Campaign A',
        category: 'Banners',
        status: 'client_review',
        approvalStatus: 'awaiting_client_review',
        assigneeId: 'u_aditi',
        priority: 'high',
        source: 'email',
        receivedAt: received,
        dueAt: at(2, 18),
        updatedAt: ago(24),
        description: BANNER_BRIEF,
        instructions: BANNER_INSTRUCTIONS,
        referenceLinks: ['https://example.com/meridian/autosave-brand-guide', 'https://example.com/meridian/app-store-screens'],
        internalNotes: 'Client compliance team signs off copy separately. Keep "T&Cs apply" visible. Aim to close in two rounds.',
        versions: [
          version({ number: 1, fileIds: [files[files.length - 1].id], note: 'First rendition: bold headline, CTA up top.', uploadedBy: 'u_aditi', uploadedAt: ago(26), status: 'client_review', sentToClientAt: ago(24), sentToClientBy: 'u_ishita' }),
        ],
      })
    }

    // Default: V1 → two revision comments → V2 resubmitted and awaiting approval.
    const v1 = file(T, 'homepage-banner-v1.png', 'banner_v1', 'creative', 'u_aditi', at(-4, 15), 1)
    act(T, 'u_aditi', at(-4, 15), 'Version 1 uploaded (first rendition)', 'atom')
    act(T, 'u_ishita', at(-4, 17), 'Version 1 sent for client review')
    apv(T, 1, 'sent_to_client', 'u_ishita', at(-4, 17))
    cmt(T, 'u_ishita', at(-4, 17), 'Hi Ananya, the first rendition of the homepage banner is up for review.')
    const f1 = fb(T, 1, 'Reduce the headline size. It is competing with the app visual.', at(-3, 12), 'addressed', 2)
    feedback[feedback.length - 1].fileIds = [file(T, 'headline-markup.png', 'feedback_markup', 'attachment', 'u_client', at(-3, 12), undefined, 182_000)]
    const f2 = fb(T, 1, 'Move the CTA below the copy so it reads as the next step.', at(-3, 12), 'addressed', 2)
    apv(T, 1, 'changes_requested', 'u_client', at(-3, 12), 'Reduce headline size · Change CTA placement')
    act(T, 'u_client', at(-3, 12), 'Client feedback received on Version 1 (2 points)')
    act(T, 'u_client', at(-3, 12, 1), 'Revision requested')
    cmt(T, 'u_client', at(-3, 12, 5), 'Direction is good. Two changes before we share it with compliance.')
    const v2 = file(T, 'homepage-banner-v2.png', 'banner_v2', 'creative', 'u_aditi', at(-1, 14), 2)
    act(T, 'u_aditi', at(-1, 14), 'Version 2 uploaded', 'atom')
    act(T, 'u_aditi', at(-1, 14, 1), 'Version 2 addresses 2 feedback item(s)', 'atom')
    act(T, 'u_ishita', at(-1, 16), 'Version 2 sent for client review')
    apv(T, 2, 'sent_to_client', 'u_ishita', at(-1, 16))
    cmt(T, 'u_ishita', at(-1, 16), 'Version 2 is up: headline reduced, CTA moved under the copy, lighter background for hierarchy.')
    notifications.push({ id: id('ntf'), audience: 'client', taskId: T, message: 'Homepage Promotional Banner: Version 2 is ready for your review', at: at(-1, 16), read: false })
    return base({
      id: T,
      code: 'MFS-101',
      projectId: 'p_app',
      campaign: 'Autosave launch: Campaign A',
      title: 'Homepage Promotional Banner — Campaign A',
      category: 'Banners',
      status: 'client_review',
      approvalStatus: 'awaiting_client_review',
      assigneeId: 'u_aditi',
      priority: 'high',
      source: 'email',
      receivedAt: received,
      dueAt: at(2, 18),
      updatedAt: at(-1, 16),
      description: BANNER_BRIEF,
      instructions: BANNER_INSTRUCTIONS,
      referenceLinks: ['https://example.com/meridian/autosave-brand-guide', 'https://example.com/meridian/app-store-screens'],
      internalNotes: 'Client compliance team signs off copy separately. Keep "T&Cs apply" visible. Aim to close in two rounds.',
      versions: [
        version({ number: 1, fileIds: [v1], note: 'First rendition: bold headline, CTA up top.', uploadedBy: 'u_aditi', uploadedAt: at(-4, 15), status: 'changes_requested', sentToClientAt: at(-4, 17), sentToClientBy: 'u_ishita' }),
        version({ number: 2, fileIds: [v2], note: 'Headline reduced, CTA moved below copy, lighter background, T&Cs added.', uploadedBy: 'u_aditi', uploadedAt: at(-1, 14), status: 'client_review', sentToClientAt: at(-1, 16), sentToClientBy: 'u_ishita', addressesFeedbackIds: [f1, f2] }),
      ],
    })
  }

  // ── 2. Mobile App Onboarding Screens: In Progress ─────────────────────────────
  const onboarding = (): Task => {
    const T = 't_onboard'
    act(T, 'u_ishita', at(-3, 10), 'Brief received (logged from WhatsApp)')
    act(T, 'u_ishita', at(-3, 10, 30), 'Task assigned to Aditi Sharma')
    act(T, 'u_aditi', at(-2, 11), 'Moved to In Progress')
    cmt(T, 'u_client', at(-2, 16), 'Can we keep the illustration style consistent with the Autosave banner?')
    cmt(T, 'u_aditi', at(-2, 17), 'Yes, using the same palette and phone frame. First cut by Thursday.')
    return base({
      id: T, code: 'MFS-102', projectId: 'p_app', campaign: 'App 4.0 release', title: 'Mobile App Onboarding Screens', category: 'App Assets',
      status: 'in_progress', assigneeId: 'u_aditi', priority: 'medium', source: 'whatsapp', receivedAt: at(-3, 10), dueAt: at(5, 18), updatedAt: at(-2, 17),
      description: 'Three onboarding screens for the App 4.0 release: welcome, account linking and first savings goal.',
      instructions: 'Portrait 1080×2340. Use the Autosave illustration language. Max 12 words of copy per screen.',
      lastSeen: { atom: at(-2, 17) },
    })
  }

  // ── 3. Social Media Campaign Video: Revision Required ─────────────────────────
  const video = (): Task => {
    const T = 't_video'
    act(T, 'u_ishita', at(-8, 11), 'Brief received (logged from email)')
    act(T, 'u_ishita', at(-8, 11, 20), 'Task assigned to Rohan Mehta')
    file(T, 'reel-v1-storyboard-frame.png', 'social_video_v1', 'creative', 'u_rohan', at(-3, 13), 1)
    act(T, 'u_rohan', at(-3, 13), 'Version 1 uploaded (first rendition)', 'atom')
    act(T, 'u_priya', at(-3, 15), 'Version 1 sent for client review')
    apv(T, 1, 'sent_to_client', 'u_priya', at(-3, 15))
    fb(T, 1, 'Shorten the intro: the logo should appear within the first 3 seconds.', at(-1, 11), 'open')
    fb(T, 1, 'Add burnt-in subtitles for the voice-over.', at(-1, 11), 'open')
    apv(T, 1, 'changes_requested', 'u_client', at(-1, 11), 'Shorten intro · Add subtitles')
    act(T, 'u_client', at(-1, 11), 'Client feedback received on Version 1 (2 points)')
    act(T, 'u_client', at(-1, 11, 1), 'Revision requested')
    notifications.push({ id: id('ntf'), audience: 'atom', taskId: T, message: 'Social Media Campaign Video: client requested changes on Version 1', at: at(-1, 11), read: false })
    return base({
      id: T, code: 'MFS-103', projectId: 'p_brand', campaign: 'Money on autopilot', title: 'Social Media Campaign Video', category: 'Social Videos',
      status: 'revision_required', approvalStatus: 'revision_requested', assigneeId: 'u_rohan', priority: 'high', source: 'email', receivedAt: at(-8, 11), dueAt: at(1, 18), updatedAt: at(-1, 11),
      description: '15-second Instagram Reel and YouTube Short for the "Money on autopilot" brand push.',
      instructions: '9:16, 15 s max, captions burnt in, end card with app store badges.',
      versions: [
        version({ number: 1, fileIds: [files[files.length - 1].id], note: 'Rough cut, storyboard frame attached.', uploadedBy: 'u_rohan', uploadedAt: at(-3, 13), status: 'changes_requested', sentToClientAt: at(-3, 15), sentToClientBy: 'u_priya' }),
      ],
    })
  }

  // ── 4. Performance Ad Creative 01: Approved, awaiting delivery ────────────────
  const perf = (): Task => {
    const T = 't_perf'
    act(T, 'u_ishita', at(-10, 10), 'Brief received (logged from email)')
    act(T, 'u_ishita', at(-10, 10, 15), 'Task assigned to Aditi Sharma')
    const v1 = file(T, 'perf-ad-01-v1.png', 'perf_ad_v1', 'creative', 'u_aditi', at(-7, 12), 1)
    act(T, 'u_aditi', at(-7, 12), 'Version 1 uploaded (first rendition)', 'atom')
    act(T, 'u_ishita', at(-7, 15), 'Version 1 sent for client review')
    apv(T, 1, 'sent_to_client', 'u_ishita', at(-7, 15))
    const f = fb(T, 1, 'Add "T&Cs apply" under the CTA and use the brand indigo for the button.', at(-6, 12), 'resolved', 2)
    apv(T, 1, 'changes_requested', 'u_client', at(-6, 12), 'Add T&Cs · Brand colour CTA')
    act(T, 'u_client', at(-6, 12), 'Client feedback received on Version 1 (1 point)')
    act(T, 'u_client', at(-6, 12, 1), 'Revision requested')
    const v2 = file(T, 'perf-ad-01-v2.png', 'perf_ad_v2', 'creative', 'u_aditi', at(-3, 12), 2)
    act(T, 'u_aditi', at(-3, 12), 'Version 2 uploaded', 'atom')
    act(T, 'u_ishita', at(-3, 14), 'Version 2 sent for client review')
    apv(T, 2, 'sent_to_client', 'u_ishita', at(-3, 14))
    apv(T, 2, 'approved', 'u_client', at(-2, 11))
    act(T, 'u_client', at(-2, 11), 'Client approved Version 2')
    notifications.push({ id: id('ntf'), audience: 'atom', taskId: T, message: 'Performance Ad Creative 01: Version 2 approved by Ananya Desai', at: at(-2, 11), read: true })
    return base({
      id: T, code: 'MFS-104', projectId: 'p_acq', campaign: 'Q4 acquisition: Meta & Google', title: 'Performance Ad Creative 01', category: 'Performance Marketing Assets',
      status: 'approved', approvalStatus: 'approved', approvedBy: 'u_client', approvedAt: at(-2, 11), assigneeId: 'u_aditi', priority: 'high', source: 'email', receivedAt: at(-10, 10), dueAt: at(0, 18), updatedAt: at(-2, 11),
      description: 'Square static for Meta and Google Discovery: zero-fee transfers proposition.',
      instructions: '1080×1080 plus 1200×628 crop. Headline under 5 words.',
      versions: [
        version({ number: 1, fileIds: [v1], note: 'Initial static.', uploadedBy: 'u_aditi', uploadedAt: at(-7, 12), status: 'changes_requested', sentToClientAt: at(-7, 15), sentToClientBy: 'u_ishita' }),
        version({ number: 2, fileIds: [v2], note: 'T&Cs added, brand indigo CTA.', uploadedBy: 'u_aditi', uploadedAt: at(-3, 12), status: 'approved', sentToClientAt: at(-3, 14), sentToClientBy: 'u_ishita', addressesFeedbackIds: [f] }),
      ],
    })
  }

  // ── 5. Product Feature Banner: Delivered ──────────────────────────────────────
  const feature = (): Task => {
    const T = 't_feature'
    act(T, 'u_ishita', at(-14, 10), 'Brief received (logged from email)')
    act(T, 'u_ishita', at(-14, 10, 10), 'Task assigned to Aditi Sharma')
    const v1 = file(T, 'bill-pay-feature-banner-final.png', 'feature_banner_v1', 'final', 'u_aditi', at(-10, 12), 1)
    act(T, 'u_aditi', at(-10, 12), 'Version 1 uploaded (first rendition)', 'atom')
    act(T, 'u_priya', at(-10, 15), 'Version 1 sent for client review')
    apv(T, 1, 'sent_to_client', 'u_priya', at(-10, 15))
    apv(T, 1, 'approved', 'u_client', at(-8, 11))
    act(T, 'u_client', at(-8, 11), 'Client approved Version 1')
    apv(T, 1, 'delivered', 'u_priya', at(-7, 12))
    act(T, 'u_priya', at(-7, 12), 'Final delivery completed: Version 1 files released')
    return base({
      id: T, code: 'MFS-105', projectId: 'p_brand', campaign: 'Bill Pay awareness', title: 'Product Feature Banner', category: 'Banners',
      status: 'delivered', approvalStatus: 'approved', approvedBy: 'u_client', approvedAt: at(-8, 11), deliveredBy: 'u_priya', deliveredAt: at(-7, 12),
      assigneeId: 'u_aditi', priority: 'medium', source: 'email', receivedAt: at(-14, 10), dueAt: at(-6, 18), updatedAt: at(-7, 12),
      description: 'Web and app banner announcing one-tap Bill Pay.',
      instructions: '1200×628 web, 1080×1080 social.',
      versions: [
        version({ number: 1, fileIds: [v1], note: 'Final artwork.', uploadedBy: 'u_aditi', uploadedAt: at(-10, 12), status: 'approved', sentToClientAt: at(-10, 15), sentToClientBy: 'u_priya' }),
      ],
    })
  }

  // ── 6. App Notification Visual: Brief Received (submitted via the portal) ─────
  const notif = (): Task => {
    const T = 't_notif'
    const received = ago(3)
    file(T, 'notification-reference.png', 'notif_ref', 'reference', 'u_client', received)
    act(T, 'u_client', received, 'Brief submitted through the client portal')
    notifications.push({ id: id('ntf'), audience: 'atom', taskId: T, message: 'New brief from the client: App Notification Visual', at: received, read: false })
    return base({
      id: T, code: 'MFS-106', projectId: 'p_app', campaign: 'Monthly savings nudge', title: 'App Notification Visual', category: 'App Assets',
      status: 'brief_received', priority: 'medium', source: 'portal', createdBy: 'u_client', receivedAt: received, createdAt: received, dueAt: at(6, 18), updatedAt: received,
      description: 'Rich push notification image celebrating monthly savings milestones.',
      instructions: '2:1 ratio, legible at small sizes, no text inside the image (copy sits in the notification).',
    })
  }

  // ── 7. Campaign Landing Page Asset: Internal Review ───────────────────────────
  const landing = (): Task => {
    const T = 't_landing'
    act(T, 'u_ishita', at(-4, 11), 'Brief received (logged from meeting / call)')
    act(T, 'u_ishita', at(-4, 11, 20), 'Task assigned to Aditi Sharma')
    file(T, 'landing-hero-v1.png', 'landing_v1', 'creative', 'u_aditi', ago(5), 1)
    act(T, 'u_aditi', ago(5), 'Version 1 uploaded (first rendition)', 'atom')
    cmt(T, 'u_aditi', ago(5), 'Hero is ready for an internal look before it goes to Meridian.', true)
    return base({
      id: T, code: 'MFS-107', projectId: 'p_acq', campaign: 'Q4 acquisition: Meta & Google', title: 'Campaign Landing Page Asset', category: 'Performance Marketing Assets',
      status: 'internal_review', assigneeId: 'u_aditi', priority: 'high', source: 'meeting', receivedAt: at(-4, 11), dueAt: at(3, 18), updatedAt: ago(5),
      description: 'Hero visual and three feature tiles for the Q4 acquisition landing page.',
      instructions: 'Desktop 1440 wide plus a mobile crop. Hero copy must match the Meta ads.',
      versions: [
        version({ number: 1, fileIds: [files[files.length - 1].id], note: 'Hero + feature tiles.', uploadedBy: 'u_aditi', uploadedAt: ago(5), status: 'internal_review' }),
      ],
    })
  }

  // ── 8. Promotional In-app Video: Assigned ─────────────────────────────────────
  const inapp = (): Task => {
    const T = 't_inapp'
    act(T, 'u_ishita', at(-1, 15), 'Brief received (logged from email)')
    file(T, 'inapp-video-storyboard.png', 'inapp_ref', 'reference', 'u_ishita', at(-1, 15))
    act(T, 'u_ishita', at(-1, 15, 30), 'Task assigned to Rohan Mehta')
    return base({
      id: T, code: 'MFS-108', projectId: 'p_app', campaign: 'Goals feature launch', title: 'Promotional In-app Video', category: 'In-app Videos',
      status: 'assigned', assigneeId: 'u_rohan', priority: 'medium', source: 'email', receivedAt: at(-1, 15), dueAt: at(8, 18), updatedAt: at(-1, 15, 30),
      description: '12–15 second in-app video introducing savings Goals, shown on the home screen.',
      instructions: '9:16 MP4, under 8 MB, captions burnt in.',
    })
  }

  // ── 9. Festive Offer Social Carousel: In Progress, overdue ────────────────────
  const carousel = (): Task => {
    const T = 't_carousel'
    act(T, 'u_ishita', at(-7, 12), 'Brief received (logged from WhatsApp)')
    act(T, 'u_ishita', at(-7, 12, 15), 'Task assigned to Aditi Sharma')
    act(T, 'u_aditi', at(-5, 10), 'Moved to In Progress')
    return base({
      id: T, code: 'MFS-109', projectId: 'p_brand', campaign: 'Festive cashback', title: 'Festive Offer Social Carousel', category: 'Social Media Creatives',
      status: 'in_progress', assigneeId: 'u_aditi', priority: 'urgent', source: 'whatsapp', receivedAt: at(-7, 12), dueAt: at(-1, 18), updatedAt: at(-5, 10),
      description: 'Five-slide Instagram carousel for the festive cashback offer.',
      instructions: '1080×1350, slide 1 hook, slide 5 CTA with T&Cs.',
      internalNotes: 'Waiting on final offer terms from the client. Chase Ananya.',
    })
  }

  // ── 10. Internal-only project: never shared with the client ───────────────────
  const concepts = (): Task => {
    const T = 't_concepts'
    act(T, 'u_priya', at(-2, 10), 'Brief logged (received via meeting)', 'atom')
    act(T, 'u_priya', at(-2, 10, 5), 'Task assigned to Aditi Sharma', 'atom')
    return base({
      id: T, code: 'MFS-110', projectId: 'p_concepts', campaign: '2027 brand refresh', title: 'Q1 Concept Routes — Moodboards', category: 'Other',
      status: 'in_progress', assigneeId: 'u_aditi', priority: 'low', source: 'meeting', createdBy: 'u_priya', receivedAt: at(-2, 10), dueAt: at(10, 18), updatedAt: at(-2, 10),
      description: 'Three internal concept routes before anything is shown to Meridian.',
      instructions: 'Internal only.',
    })
  }

  // ── Second (fictional) client, to show account isolation ───────────────────────
  const northwind = (): Task => {
    const T = 't_northwind'
    act(T, 'u_ishita', at(-3, 10), 'Brief received (logged from email)')
    act(T, 'u_ishita', at(-3, 10, 10), 'Task assigned to Aditi Sharma')
    file(T, 'winter-edit-v1.png', 'northwind_v1', 'creative', 'u_aditi', at(-1, 12), 1)
    act(T, 'u_aditi', at(-1, 12), 'Version 1 uploaded (first rendition)', 'atom')
    act(T, 'u_ishita', at(-1, 15), 'Version 1 sent for client review')
    apv(T, 1, 'sent_to_client', 'u_ishita', at(-1, 15))
    return base({
      id: T, code: 'NWR-101', projectId: 'p_nw', campaign: 'Winter edit', title: 'Winter Edit Social Post', category: 'Social Media Creatives',
      status: 'client_review', approvalStatus: 'awaiting_client_review', assigneeId: 'u_aditi', priority: 'medium', source: 'email', receivedAt: at(-3, 10), dueAt: at(4, 18), updatedAt: at(-1, 15),
      description: 'Square social post for the winter collection.',
      instructions: '1080×1080.',
      versions: [
        version({ number: 1, fileIds: [files[files.length - 1].id], note: 'First rendition.', uploadedBy: 'u_aditi', uploadedAt: at(-1, 12), status: 'client_review', sentToClientAt: at(-1, 15), sentToClientBy: 'u_ishita' }),
      ],
    })
  }

  // ── More live work across the team (fills the list, timeline and workload views) ─
  type Spec = {
    id: string; code: string; projectId: string; title: string; category: Category; status: Status; assigneeId?: string
    priority: Priority; start: number; due: number; campaign: string; description: string; asset?: string; sentHoursAgo?: number; heldFrom?: Status
    /** An earlier round: V1 (this asset) got this feedback, and the current version addresses it. */
    round1?: { asset: string; note: string; feedback: string[] }
  }
  const extra = (s: Spec): Task => {
    const T = s.id
    const received = at(s.start - 1, 10)
    act(T, 'u_ishita', received, 'Brief received (logged from email)')
    if (s.assigneeId) act(T, 'u_ishita', at(s.start - 1, 10, 30), `Task assigned to ${users.find((u) => u.id === s.assigneeId)!.name}`)
    if (['in_progress', 'on_hold'].includes(s.status)) act(T, s.assigneeId!, at(s.start, 11), 'Moved to In Progress')
    if (s.status === 'on_hold') act(T, 'u_priya', at(-1, 12), 'Put on hold')
    const versions: Version[] = []
    let fixedIds: string[] = []
    if (s.asset && s.sentHoursAgo !== undefined && s.round1) {
      // Round 1: V1 sent ~2.5 days before the current version, client asked for changes.
      const h = s.sentHoursAgo + 60
      const f0 = file(T, `${s.code.toLowerCase()}-v1.png`, s.round1.asset, 'creative', s.assigneeId!, ago(h + 3), 1)
      act(T, s.assigneeId!, ago(h + 3), 'Version 1 uploaded (first rendition)', 'atom')
      act(T, 'u_ishita', ago(h), 'Version 1 sent for client review')
      apv(T, 1, 'sent_to_client', 'u_ishita', ago(h))
      fixedIds = s.round1.feedback.map((text) => fb(T, 1, text, ago(h - 20), 'addressed', 2))
      apv(T, 1, 'changes_requested', 'u_client', ago(h - 20), s.round1.feedback.join(' · '))
      act(T, 'u_client', ago(h - 20), `Client feedback received on Version 1 (${s.round1.feedback.length} points)`)
      act(T, 'u_client', ago(h - 20) , 'Revision requested')
      versions.push(version({ number: 1, fileIds: [f0], note: s.round1.note, uploadedBy: s.assigneeId!, uploadedAt: ago(h + 3), status: 'changes_requested', sentToClientAt: ago(h), sentToClientBy: 'u_ishita' }))
    }
    if (s.asset && s.sentHoursAgo !== undefined) {
      const n = versions.length + 1
      const f = file(T, `${s.code.toLowerCase()}-v${n}.png`, s.asset, 'creative', s.assigneeId!, ago(s.sentHoursAgo + 3), n)
      act(T, s.assigneeId!, ago(s.sentHoursAgo + 3), n === 1 ? 'Version 1 uploaded (first rendition)' : `Version ${n} uploaded`, 'atom')
      if (fixedIds.length) act(T, s.assigneeId!, ago(s.sentHoursAgo + 3), `Version ${n} addresses ${fixedIds.length} feedback item(s)`, 'atom')
      act(T, 'u_ishita', ago(s.sentHoursAgo), `Version ${n} sent for client review`)
      apv(T, n, 'sent_to_client', 'u_ishita', ago(s.sentHoursAgo))
      notifications.push({ id: id('ntf'), audience: 'client', taskId: T, message: `${s.title}: Version ${n} is ready for your review`, at: ago(s.sentHoursAgo), read: false })
      versions.push(version({ number: n, fileIds: [f], note: n === 1 ? 'First rendition.' : 'Revision addressing your Version 1 feedback.', uploadedBy: s.assigneeId!, uploadedAt: ago(s.sentHoursAgo + 3), status: 'client_review', sentToClientAt: ago(s.sentHoursAgo), sentToClientBy: 'u_ishita', addressesFeedbackIds: fixedIds }))
    }
    return base({
      id: T, code: s.code, projectId: s.projectId, campaign: s.campaign, title: s.title, category: s.category, status: s.status, heldFrom: s.heldFrom,
      approvalStatus: versions.length ? 'awaiting_client_review' : 'awaiting_submission', assigneeId: s.assigneeId, priority: s.priority,
      receivedAt: received, startAt: at(s.start, 10), dueAt: at(s.due, 18), updatedAt: versions.length ? ago(s.sentHoursAgo!) : at(Math.min(s.start, 0), 12),
      description: s.description, versions,
    })
  }
  const more: Spec[] = [
    { id: 't_appstore', code: 'MFS-111', projectId: 'p_app', title: 'App Store Screenshots — App 4.0', category: 'App Assets', status: 'client_review', assigneeId: 'u_kanan', priority: 'high', start: -6, due: 1, campaign: 'App 4.0 release', description: 'Four App Store and Play Store screenshots for the App 4.0 listing.', asset: 'appstore_v1', sentHoursAgo: 20, round1: { asset: 'appstore_v0', note: 'Single hero screenshot with the app overview.', feedback: ['We need four screenshots, one feature each: Autosave, Goals, Bill Pay, Security.', 'Put the headline above each phone so it reads in the store grid.'] } },
    { id: 't_cardads', code: 'MFS-112', projectId: 'p_acq', title: 'Credit Card Launch — Meta Carousel Ads', category: 'Performance Marketing Assets', status: 'client_review', assigneeId: 'u_aditi', priority: 'urgent', start: -5, due: 2, campaign: 'Meridian Platinum card', description: 'Three-card Meta carousel for the Platinum credit card launch.', asset: 'card_carousel_v1', sentHoursAgo: 28, round1: { asset: 'card_carousel_v0', note: 'Single static with all three benefits.', feedback: ['Split the benefits into a three-card carousel, one benefit per card.', 'Show the card render on every card so it is recognisable in the feed.'] } },
    { id: 't_email', code: 'MFS-113', projectId: 'p_brand', title: 'Festive Cashback Email Header', category: 'Banners', status: 'client_review', assigneeId: 'u_kanan', priority: 'medium', start: -3, due: 3, campaign: 'Festive cashback', description: 'Email header for the festive cashback newsletter.', asset: 'email_header_v1', sentHoursAgo: 6 },
    { id: 't_story', code: 'MFS-114', projectId: 'p_brand', title: 'Autosave Instagram Story Set', category: 'Social Media Creatives', status: 'client_review', assigneeId: 'u_sameer', priority: 'medium', start: -4, due: 4, campaign: 'Autosave launch: Campaign A', description: 'Three-frame Instagram story explaining round-ups.', asset: 'story_v1', sentHoursAgo: 30, round1: { asset: 'story_v0', note: 'One-frame story with the round-up message.', feedback: ['Walk through a real example over three frames: spend ₹180, round up to ₹200, save ₹20.', 'Add the story progress bar so it feels native to Instagram.'] } },
    { id: 't_referral', code: 'MFS-115', projectId: 'p_acq', title: 'Referral Programme Static Ads', category: 'Performance Marketing Assets', status: 'in_progress', assigneeId: 'u_kanan', priority: 'medium', start: -2, due: 6, campaign: 'Refer & earn', description: 'Four static ads for the refer-a-friend programme (Meta + Google Display).' },
    { id: 't_goalsvideo', code: 'MFS-116', projectId: 'p_app', title: 'Goals Feature Explainer Video', category: 'In-app Videos', status: 'in_progress', assigneeId: 'u_sameer', priority: 'high', start: -4, due: 9, campaign: 'Goals feature launch', description: '30-second explainer for the Goals feature, for YouTube and the app.' },
    { id: 't_faq', code: 'MFS-117', projectId: 'p_brand', title: 'Website FAQ Illustrations', category: 'Other', status: 'assigned', assigneeId: 'u_kanan', priority: 'low', start: 1, due: 12, campaign: 'Website refresh', description: 'Six spot illustrations for the help-centre FAQ pages.' },
    { id: 't_searchcopy', code: 'MFS-118', projectId: 'p_acq', title: 'Q4 Search Ad Copy Variants', category: 'Performance Marketing Assets', status: 'in_progress', assigneeId: 'u_pooja', priority: 'high', start: -3, due: 0, campaign: 'Q4 acquisition: Meta & Google', description: 'Twelve responsive search ad headline and description variants.' },
    { id: 't_investor', code: 'MFS-119', projectId: 'p_brand', title: 'Investor Day Social Cards', category: 'Social Media Creatives', status: 'brief_received', priority: 'high', start: 0, due: 4, campaign: 'Investor Day 2026', description: 'Five LinkedIn cards with headline numbers from the Investor Day deck.' },
    { id: 't_salary', code: 'MFS-120', projectId: 'p_app', title: 'Salary Day Push Banner', category: 'App Assets', status: 'in_progress', assigneeId: 'u_rohan', priority: 'high', start: -6, due: -2, campaign: 'Monthly savings nudge', description: 'In-app banner nudging users to move salary into savings on payday.' },
    { id: 't_statement', code: 'MFS-121', projectId: 'p_app', title: 'Monthly Statement Redesign Mockups', category: 'App Assets', status: 'on_hold', heldFrom: 'in_progress', assigneeId: 'u_aditi', priority: 'low', start: -5, due: 15, campaign: 'Statements 2.0', description: 'Mockups for the redesigned monthly statement. Paused until product signs off the data fields.' },
  ]

  // ── Delivery history (last ~15 days): powers performance and on-time stats ──────
  const history = (code: string, projectId: string, title: string, category: Category, assigneeId: string, asset: string, start: number, due: number, delivered: number, rounds = 0): Task => {
    const T = `t_h_${code.toLowerCase()}`
    act(T, 'u_ishita', at(start - 1, 10), 'Brief received (logged from email)')
    act(T, 'u_ishita', at(start - 1, 10, 20), `Task assigned to ${users.find((u) => u.id === assigneeId)!.name}`)
    const f = file(T, `${code.toLowerCase()}-final.png`, asset, 'final', assigneeId, at(delivered - 2, 12), 1 + rounds)
    apv(T, 1 + rounds, 'sent_to_client', 'u_priya', at(delivered - 2, 15))
    for (let r = 0; r < rounds; r++) {
      apv(T, 1 + r, 'sent_to_client', 'u_priya', at(delivered - 5, 15))
      apv(T, 1 + r, 'changes_requested', 'u_client', at(delivered - 3, 11), 'Minor copy changes')
      fb(T, 1 + r, 'Tighten the headline to five words and add the compliance line under the CTA.', at(delivered - 3, 11), 'resolved', 2 + r)
      fb(T, 1 + r, 'Logo feels small on mobile. Bump it up a little.', at(delivered - 3, 11), 'resolved', 2 + r)
    }
    apv(T, 1 + rounds, 'approved', 'u_client', at(delivered - 1, 11))
    apv(T, 1 + rounds, 'delivered', 'u_priya', at(delivered, 12))
    act(T, 'u_client', at(delivered - 1, 11), `Client approved Version ${1 + rounds}`)
    act(T, 'u_priya', at(delivered, 12), `Final delivery completed: Version ${1 + rounds} files released`)
    return base({
      id: T, code, projectId, title, category, status: 'delivered', approvalStatus: 'approved', assigneeId, priority: 'medium',
      receivedAt: at(start - 1, 10), startAt: at(start, 10), dueAt: at(due, 18), updatedAt: at(delivered, 12),
      approvedBy: 'u_client', approvedAt: at(delivered - 1, 11), deliveredBy: 'u_priya', deliveredAt: at(delivered, 12),
      description: `${title} — delivered.`, campaign: 'Festive season',
      versions: [version({ number: 1 + rounds, fileIds: [f], note: 'Final artwork.', uploadedBy: assigneeId, uploadedAt: at(delivered - 2, 12), status: 'approved', sentToClientAt: at(delivered - 2, 15), sentToClientBy: 'u_priya' })],
    })
  }

  const tasks = [
    banner(), onboarding(), video(), perf(), feature(), notif(), landing(), inapp(), carousel(), concepts(), northwind(),
    ...more.map(extra),
    history('MFS-090', 'p_brand', 'Diwali Teaser Reel', 'Social Videos', 'u_rohan', 'h_reel', -20, -12, -13),
    history('MFS-091', 'p_app', 'Credit Score Checker Banner', 'Banners', 'u_aditi', 'h_score', -16, -9, -8, 1),
    history('MFS-092', 'p_brand', 'Mutual Funds Explainer Carousel', 'Social Media Creatives', 'u_kanan', 'h_funds', -12, -5, -6),
    history('MFS-093', 'p_acq', 'Card Activation Email', 'Other', 'u_pooja', 'h_activation', -15, -11, -11),
    history('MFS-094', 'p_acq', 'Festive Offer Landing Hero', 'Performance Marketing Assets', 'u_aditi', 'h_festive', -22, -15, -13, 1),
    history('MFS-095', 'p_app', 'App Rating Prompt Visual', 'App Assets', 'u_sameer', 'h_rating', -9, -3, -4),
  ]

  // ── ScalePods (real client, sample work): real creatives from ScalePods' own marketing ─
  const SP = 'u_sp'
  const spTask = (o: {
    id: string; code: string; projectId: string; title: string; category: Category; assigneeId: string; status: Status; start: number; due: number
    description: string; versions: { img: string; name: string; sentDays?: number; sentHoursAgo?: number; note: string; feedback?: string[]; approvedDays?: number }[]; deliveredDays?: number
  }): Task => {
    const T = o.id
    act(T, SP, at(o.start - 1, 10), 'Brief submitted through the client portal')
    act(T, 'u_ishita', at(o.start - 1, 11), `Task assigned to ${users.find((u) => u.id === o.assigneeId)!.name}`)
    sfile(T, 'brand-kit-reference.jpg', 'samples/ref-typographic-poster.jpg', 'reference', SP, at(o.start - 1, 10), undefined, 40_169)
    const versions: Version[] = []
    let approvedAt: string | undefined
    o.versions.forEach((v, i) => {
      const n = i + 1
      const sent = v.sentHoursAgo !== undefined ? ago(v.sentHoursAgo) : v.sentDays !== undefined ? at(v.sentDays, 15) : undefined
      const up = v.sentHoursAgo !== undefined ? ago(v.sentHoursAgo + 3) : at((v.sentDays ?? 0) - (sent ? 0 : 0), sent ? 12 : 9)
      const kind: FileRef['kind'] = o.status === 'delivered' && i === o.versions.length - 1 ? 'final' : 'creative'
      const f = sfile(T, v.name, `samples/${v.img}`, kind, o.assigneeId, up, n, 80_000)
      act(T, o.assigneeId, up, `Version ${n} uploaded${n === 1 ? ' (first rendition)' : ''}`, 'atom')
      const prevFb = i > 0 ? feedback.filter((x) => x.taskId === T && x.versionNumber === n - 1).map((x) => x.id) : []
      let status: Version['status'] = sent ? 'client_review' : 'internal_review'
      if (sent) {
        act(T, 'u_ishita', sent, `Version ${n} sent for client review`)
        apv(T, n, 'sent_to_client', 'u_ishita', sent)
      }
      if (v.feedback?.length && sent) {
        const when = at((v.sentDays ?? 0) + 1, 11)
        v.feedback.forEach((text) => fb(T, n, text, when, i < o.versions.length - 1 ? 'resolved' : 'open', i < o.versions.length - 1 ? n + 1 : undefined, SP))
        apv(T, n, 'changes_requested', SP, when, v.feedback.join(' · '))
        act(T, SP, when, `Client feedback received on Version ${n} (${v.feedback.length} points)`)
        status = 'changes_requested'
      }
      if (v.approvedDays !== undefined) {
        approvedAt = at(v.approvedDays, 11)
        apv(T, n, 'approved', SP, approvedAt)
        act(T, SP, approvedAt, `Client approved Version ${n}`)
        status = 'approved'
      }
      versions.push(version({ number: n, fileIds: [f], note: v.note, uploadedBy: o.assigneeId, uploadedAt: up, status, sentToClientAt: sent, sentToClientBy: sent ? 'u_ishita' : undefined, addressesFeedbackIds: prevFb }))
    })
    if (o.deliveredDays !== undefined) {
      apv(T, versions.length, 'delivered', 'u_priya', at(o.deliveredDays, 12))
      act(T, 'u_priya', at(o.deliveredDays, 12), `Final delivery completed: Version ${versions.length} files released`)
    }
    const last = versions.at(-1)
    return base({
      id: T, code: o.code, projectId: o.projectId, title: o.title, category: o.category, status: o.status, assigneeId: o.assigneeId, priority: 'high', source: 'portal', createdBy: SP,
      approvalStatus: o.status === 'approved' || o.status === 'delivered' ? 'approved' : o.status === 'client_review' ? 'awaiting_client_review' : o.status === 'revision_required' ? 'revision_requested' : 'awaiting_submission',
      approvedBy: approvedAt ? SP : undefined, approvedAt, deliveredBy: o.deliveredDays !== undefined ? 'u_priya' : undefined, deliveredAt: o.deliveredDays !== undefined ? at(o.deliveredDays, 12) : undefined,
      receivedAt: at(o.start - 1, 10), startAt: at(o.start, 10), dueAt: at(o.due, 18), updatedAt: last?.sentToClientAt ?? last?.uploadedAt ?? at(o.start, 10),
      description: o.description, campaign: o.projectId === 'p_sp_ops' ? 'Ops Pod launch' : 'Pods launch', instructions: 'Instagram 4:5 and Story 9:16. ScalePods brand kit: sage #B1D997 on white or dark green, Inter headlines, logo top-centre, one CTA.',
      versions,
    })
  }
  tasks.push(
    spTask({
      id: 't_sp_ops', code: 'SP-101', projectId: 'p_sp_ops', title: 'Ops Pod — “100% Documents Verified” Post', category: 'Social Media Creatives', assigneeId: 'u_kanan', status: 'delivered', start: -9, due: -2, deliveredDays: -1,
      description: 'Instagram post for the Ops Pod launch: every invoice, quantity, GSTIN and vehicle checked before a shipment moves. Lead with the 100% verified promise and back it with the three approved stats.',
      versions: [
        { img: 'sp-ops-pod-documents-v1.jpg', name: 'ops-pod-documents-verified-v1.jpg', sentDays: -6, note: 'Invoice card with the checklist, dark-green stats row.', feedback: ['Drop the invoice card. A clean checklist with icons says it better.', 'Make the 90% / Zero / 100% stats row lighter so it reads on white.'] },
        { img: 'sp-ops-pod-documents-v2.jpg', name: 'ops-pod-documents-verified-v2.jpg', sentDays: -3, note: 'Checklist with icons, lighter stats row, “Before a single shipment moves” line.', approvedDays: -2 },
      ],
    }),
    spTask({
      id: 't_sp_hr', code: 'SP-102', projectId: 'p_sp_social', title: 'HR Pod — “Smarter Hiring. Better Team.”', category: 'Social Media Creatives', assigneeId: 'u_aditi', status: 'approved', start: -6, due: 1,
      description: 'Story-format post introducing the HR Pod with the approved stats: 10x faster screening, 80% less coordination, 5 hrs saved per recruiter a week.',
      versions: [{ img: 'sp-hr-pod-smarter-hiring.jpg', name: 'hr-pod-smarter-hiring-v1.jpg', sentDays: -3, note: 'Robot + laptop illustration, three stat icons.', approvedDays: -2 }],
    }),
    spTask({
      id: 't_sp_sales', code: 'SP-103', projectId: 'p_sp_social', title: 'Sales Pod — “2 People. 10x Output.”', category: 'Social Media Creatives', assigneeId: 'u_kanan', status: 'client_review', start: -4, due: 2,
      description: 'Sales Pod explainer: one AI agent working email, WhatsApp, LinkedIn and AI voice so two people get the output of ten.',
      versions: [{ img: 'sp-sales-pod-10x-output.jpg', name: 'sales-pod-10x-output-v1.jpg', sentHoursAgo: 8, note: 'Channel icons around the agent, 2 → 10x people graphic.' }],
    }),
    spTask({
      id: 't_sp_story', code: 'SP-104', projectId: 'p_sp_social', title: 'HR Pod — “From Job Post to Onboarded” Story', category: 'Social Media Creatives', assigneeId: 'u_sameer', status: 'delivered', start: -12, due: -6, deliveredDays: -6,
      description: 'Five-step Story showing the HR Pod flow: job campaign, AI screen & rank, auto-schedule, structured feedback, digital offer.',
      versions: [{ img: 'sp-hr-pod-job-post-to-onboarded.jpg', name: 'hr-pod-job-post-to-onboarded-v1.jpg', sentDays: -8, note: 'Five-step flow with arrows, “Zero manual coordination” CTA card.', approvedDays: -7 }],
    }),
    spTask({
      id: 't_sp_followup', code: 'SP-105', projectId: 'p_sp_social', title: 'Sales Pod — “One Missed Follow-up” Post', category: 'Performance Marketing Assets', assigneeId: 'u_aditi', status: 'internal_review', start: -3, due: 3,
      description: 'Funnel post: one missed follow-up is not a small loss. Show the automated funnel from scraped leads to sales-ready conversations, with the approved Sales Pod stats.',
      versions: [{ img: 'sp-sales-pod-missed-follow-up.jpg', name: 'sales-pod-missed-follow-up-v1.jpg', note: 'Funnel with five stages, three stats, “Comment SCALEPODS” CTA.' }],
    }),
    spTask({
      id: 't_sp_audit', code: 'SP-106', projectId: 'p_sp_ops', title: 'Ops Pod — Audit Carousel', category: 'Social Media Creatives', assigneeId: 'u_kanan', status: 'revision_required', start: -5, due: 2,
      description: 'Six-slide carousel walking through an Ops Pod audit, slide by slide. Cover must stop the scroll.',
      versions: [{ img: 'sp-audit-carousel-cover.jpg', name: 'audit-carousel-cover-v1.jpg', sentDays: -2, note: 'Cover: audit folder with magnifier, “Here is what” hook.', feedback: ['The cover hook “Here is what” is too vague. Lead with a number, e.g. “14 fields checked per audit”.', 'Push the folder illustration down so the logo has room.'] }],
    }),
  )

  // ── Subtasks, planned start and effort (Atom-only working detail) ───────────────
  const plan: Record<string, { start?: number; est: number; logged: number; subs: SubSpec[] }> = {
    t_banner: { start: -6, est: 14, logged: 11.5, subs: [
      ['Copy & messaging', 'u_pooja', -5, true, [['Headline options', 'u_pooja', -5, true], ['Compliance line check', 'u_priya', -5, true]]],
      ['Design V1', 'u_aditi', -4, true, [['Layout & phone mock', 'u_aditi', -4, true], ['Web 1200×628 export', 'u_aditi', -4, true]]],
      ['Apply client feedback (V1)', 'u_aditi', -1, true, [['Reduce headline size', 'u_aditi', -1, true], ['Move CTA below copy', 'u_aditi', -1, true]]],
      ['Social 1080×1080 crop', 'u_kanan', 3, false],
    ] },
    t_onboard: { start: -2, est: 16, logged: 6, subs: [
      ['Wireframes for 3 screens', 'u_aditi', -1, true],
      ['Illustrations', 'u_aditi', 2, false, [['Welcome illustration', 'u_aditi', 1, true], ['Account linking illustration', 'u_aditi', 2, false], ['Goal illustration', 'u_kanan', 3, false]]],
      ['Onboarding copy (≤12 words/screen)', 'u_pooja', 2, false],
      ['Export 1080×2340', 'u_aditi', 5, false],
    ] },
    t_video: { start: -7, est: 20, logged: 14, subs: [
      ['Script & voice-over', 'u_pooja', -6, true],
      ['Storyboard', 'u_rohan', -5, true],
      ['Rough cut V1', 'u_rohan', -3, true],
      ['Apply client feedback (V1)', 'u_rohan', 1, false, [['Logo in first 3 seconds', 'u_rohan', 1, false], ['Burnt-in subtitles', 'u_sameer', 1, false]]],
    ] },
    t_perf: { start: -9, est: 8, logged: 8.5, subs: [['Static 1080×1080', 'u_aditi', -7, true], ['1200×628 crop', 'u_aditi', -7, true], ['Add T&Cs + brand CTA (V2)', 'u_aditi', -3, true], ['Package final files', 'u_priya', 0, false]] },
    t_feature: { start: -13, est: 6, logged: 5, subs: [['Web banner', 'u_aditi', -11, true], ['Social crop', 'u_aditi', -10, true]] },
    t_notif: { est: 4, logged: 0, subs: [] },
    t_landing: { start: -3, est: 12, logged: 9, subs: [['Hero visual', 'u_aditi', -1, true], ['Three feature tiles', 'u_kanan', 0, true], ['Mobile crop', 'u_aditi', 2, false], ['Internal review', 'u_ishita', 1, false]] },
    t_inapp: { start: 1, est: 18, logged: 0, subs: [['Storyboard sign-off', 'u_rohan', 2, false], ['Animation', 'u_sameer', 6, false], ['Captions & export', 'u_rohan', 7, false]] },
    t_carousel: { start: -6, est: 10, logged: 7, subs: [['Slide 1 hook', 'u_aditi', -3, true], ['Slides 2–4', 'u_aditi', -2, false], ['Slide 5 CTA + T&Cs', 'u_aditi', -1, false], ['Offer terms from client', 'u_priya', -2, false]] },
    t_concepts: { start: -1, est: 12, logged: 3, subs: [['Route A moodboard', 'u_aditi', 3, false], ['Route B moodboard', 'u_kanan', 5, false], ['Route C moodboard', 'u_aditi', 8, false]] },
    t_northwind: { start: -2, est: 5, logged: 4, subs: [['Square post', 'u_aditi', -1, true]] },
    t_appstore: { est: 12, logged: 10, subs: [['Screen captures', 'u_kanan', -4, true], ['Headlines', 'u_pooja', -4, true], ['Layouts ×4', 'u_kanan', -2, true], ['Play Store variants', 'u_kanan', 2, false]] },
    t_cardads: { est: 10, logged: 9, subs: [['Card renders', 'u_aditi', -3, true], ['Carousel copy', 'u_pooja', -3, true], ['Three cards', 'u_aditi', -2, true]] },
    t_email: { est: 5, logged: 4, subs: [['Header copy', 'u_pooja', -2, true], ['Header design', 'u_kanan', -1, true]] },
    t_story: { est: 8, logged: 7, subs: [['Frame animation', 'u_sameer', -2, true], ['Sound design', 'u_sameer', -1, true]] },
    t_referral: { est: 8, logged: 2, subs: [['Concepts', 'u_kanan', 1, true], ['Four statics', 'u_kanan', 4, false], ['Ad copy', 'u_pooja', 3, false]] },
    t_goalsvideo: { est: 24, logged: 8, subs: [['Script', 'u_pooja', -2, true], ['Style frames', 'u_sameer', 2, false], ['Animation', 'u_sameer', 7, false], ['Voice-over', 'u_rohan', 8, false]] },
    t_faq: { est: 9, logged: 0, subs: [['Six spot illustrations', 'u_kanan', 10, false]] },
    t_searchcopy: { est: 6, logged: 4, subs: [['Headlines ×12', 'u_pooja', -1, true], ['Descriptions ×6', 'u_pooja', 0, false], ['Policy check', 'u_priya', 0, false]] },
    t_investor: { est: 7, logged: 0, subs: [] },
    t_salary: { est: 6, logged: 5, subs: [['Banner design', 'u_rohan', -3, true], ['Copy', 'u_pooja', -3, true], ['Animate', 'u_rohan', -2, false]] },
    t_statement: { est: 14, logged: 3, subs: [['Data fields list', 'u_priya', -2, false], ['Mockups', 'u_aditi', 10, false]] },
    t_sp_ops: { est: 9, logged: 9.5, subs: [['Checklist copy from approved stats', 'u_pooja', -8, true], ['V1 layout', 'u_kanan', -6, true], ['Apply client feedback (V1)', 'u_kanan', -3, true, [['Replace invoice card with icon checklist', 'u_kanan', -3, true], ['Lighter stats row', 'u_kanan', -3, true]]]] },
    t_sp_hr: { est: 6, logged: 5.5, subs: [['Illustration', 'u_aditi', -4, true], ['Stat icons', 'u_aditi', -4, true], ['Export 9:16 + 4:5', 'u_aditi', 0, false]] },
    t_sp_sales: { est: 6, logged: 5, subs: [['Channel icon set', 'u_kanan', -2, true], ['People graphic', 'u_kanan', -1, true], ['Story crop', 'u_kanan', 2, false]] },
    t_sp_story: { est: 7, logged: 7, subs: [['Flow icons', 'u_sameer', -10, true], ['Animate frames', 'u_sameer', -9, true]] },
    t_sp_followup: { est: 8, logged: 6, subs: [['Funnel graphic', 'u_aditi', -1, true], ['Stats row', 'u_aditi', 0, true], ['Internal review', 'u_ishita', 1, false]] },
    t_sp_audit: { est: 12, logged: 4, subs: [['Cover', 'u_kanan', -3, true], ['Slides 2–6', 'u_kanan', 1, false]] },
  }
  for (const t of tasks) {
    const p = plan[t.id]
    if (p) {
      if (p.start !== undefined) t.startAt = at(p.start, 10)
      t.estimateHours = p.est
      t.loggedHours = p.logged
      t.subtasks = subs(p.subs)
    } else if (t.status === 'delivered') {
      t.estimateHours = 8
      t.loggedHours = 7.5
      t.subtasks = subs([['Design', t.assigneeId, -10, true], ['Client revisions', t.assigneeId, -9, true], ['Final export', t.assigneeId, -8, true]])
    }
  }

  // Projects are declared before the record fill below needs them.
  const state_projects: Project[] = [
      {
        id: 'p_app', clientId: 'c_meridian', name: 'Mobile App Campaign', description: 'App store, in-app and onboarding creative for the Meridian app.', sharedWithClient: true, ownerId: 'u_ishita',
        brief: 'Support the App 4.0 release and the Autosave and Goals launches with every in-app, store and onboarding asset. One visual language across the app, store listing and web banners, and every CTA carries the compliance line.',
        goals: ['Lift Autosave sign-ups in the first two weeks of launch', 'Refresh the App Store and Play Store listing for App 4.0', 'Onboarding screens live with the 4.0 release'],
      },
      {
        id: 'p_acq', clientId: 'c_meridian', name: 'Digital Acquisition Campaign', description: 'Performance assets for Meta and Google, plus landing pages.', sharedWithClient: true, ownerId: 'u_priya',
        brief: 'Q4 acquisition across Meta, Google Search and Display: static and carousel ads, search copy and the landing page they point to. Messaging must match from ad to landing page.',
        goals: ['Launch the Platinum card carousel before the festive window', 'Twelve search ad variants ready for testing', 'Landing page hero signed off by compliance'],
      },
      {
        id: 'p_brand', clientId: 'c_meridian', name: 'Brand Communication Campaign', description: 'Social, video and brand banners.', sharedWithClient: true, ownerId: 'u_ishita',
        brief: 'Always-on brand storytelling: “Money on autopilot” video, festive cashback social, Investor Day cards and email headers.',
        goals: ['Reel and Short live for the brand push', 'Festive cashback creative across social and email', 'Investor Day cards ready 2 days before the event'],
      },
      { id: 'p_concepts', clientId: 'c_meridian', name: 'Concept Exploration (internal)', description: 'Early routes developed before anything is shared with the client.', sharedWithClient: false },
      { id: 'p_nw', clientId: 'c_northwind', name: 'Winter Campaign', description: 'Seasonal social creative.', sharedWithClient: true },
      {
        id: 'p_sp_social', clientId: 'c_scalepods', name: 'Pods Launch — Social Campaign', description: 'Instagram posts and Stories introducing the HR and Sales Pods. Real ScalePods creatives.', sharedWithClient: true, ownerId: 'u_ishita',
        brief: 'Introduce the HR Pod and Sales Pod on Instagram and LinkedIn with the approved stats only (10x faster screening, 80% less coordination, 3x more replies…). Brand kit: sage on white or dark green, Inter headlines, logo top-centre, one CTA such as “Comment SCALEPODS”.',
        goals: ['One hero post and one Story per Pod', 'Use only approved stats; no invented numbers', 'Consistent brand-kit look across the set'],
      },
      {
        id: 'p_sp_ops', clientId: 'c_scalepods', name: 'Ops Pod — Compliance Campaign', description: 'Ops Pod posts and an audit carousel. Real ScalePods creatives.', sharedWithClient: true, ownerId: 'u_priya',
        brief: 'Position the Ops Pod as the autonomous compliance auditor: every invoice, PO, weight and GSTIN cross-checked before a shipment moves. Approved stats: 100% documents cross-checked, 90% faster verification, zero compliance slippages.',
        goals: ['Hero post for the launch week', 'Six-slide audit carousel', 'Stats exactly as approved'],
      },  ]

  // ── Fill every record so no tab looks empty: conversation, references, automation history ─
  const projectClient = (t: Task) => state_projects.find((p) => p.id === t.projectId)!.clientId
  const reviewerOf = (t: Task) => ({ c_meridian: 'u_client', c_northwind: 'u_nw', c_scalepods: 'u_sp' } as Record<string, string>)[projectClient(t)] ?? 'u_client'
  const firstName = (uid?: string) => users.find((u) => u.id === uid)?.name.split(' ')[0] ?? 'team'
  const REFS = ['ref-editorial-photo.jpg', 'ref-isometric-3d.jpg', 'ref-paper-collage.jpg', 'ref-typographic-poster.jpg', 'ref-data-card.jpg', 'ref-macro-texture.jpg']
  tasks.forEach((t, i) => {
    const rv = reviewerOf(t)
    const internalOnly = t.projectId === 'p_concepts'
    const lead = i % 3 === 0 ? 'u_priya' : 'u_ishita'
    const owner = t.assigneeId ?? lead
    const start = Math.round((new Date(t.receivedAt).getTime() - now.getTime()) / 86_400_000)
    const d = (offset: number, h = 11) => at(Math.min(start + offset, 0), h, (i * 7) % 60)
    if (!files.some((f) => f.taskId === t.id && f.kind === 'reference'))
      sfile(t.id, `moodboard-${REFS[i % REFS.length].replace('ref-', '')}`, `samples/${REFS[i % REFS.length]}`, 'reference', internalOnly ? lead : rv, t.receivedAt, undefined, 30_000 + i * 1_000)
    if (comments.some((c) => c.taskId === t.id)) return
    const v = t.versions.at(-1)
    const thread: [string, string, string, boolean?][] = []
    if (!internalOnly) thread.push([rv, d(0, 10), `Brief for “${t.title}” is in. The hard date is ${t.dueAt.slice(8, 10)}/${t.dueAt.slice(5, 7)}. Reference attached.`])
    thread.push([lead, d(0, 12), `${firstName(owner)}, this one is yours. Check the reference and the compliance line before you start.`, true])
    if (t.assigneeId) thread.push([owner, d(1, 10), `On it. First direction by ${t.startAt.slice(8, 10)}/${t.startAt.slice(5, 7)}.`, internalOnly])
    if (['in_progress', 'on_hold'].includes(t.status) && !internalOnly) thread.push([rv, d(2, 16), 'Any chance we can see an early direction before the first version?'], [lead, d(2, 17), 'Yes, we will share V1 as soon as it clears our internal review.'])
    if (t.status === 'on_hold') thread.push([lead, d(3, 12), 'Pausing this until product confirms the data fields. Nothing is blocked on your side.'])
    if (v && v.status === 'internal_review') thread.push([owner, d(3, 15), `V${v.number} is up for an internal look.`, true], [lead, d(3, 17), 'Nice. Tighten the CTA spacing, then we send it.', true])
    if (v?.sentToClientAt && !internalOnly) thread.push([lead, v.sentToClientAt, `Hi, Version ${v.number} is ready for your review.`])
    if (t.status === 'revision_required') thread.push([rv, d(4, 12), 'Feedback is in the Feedback tab. Mostly small changes.'], [owner, d(4, 14), `Got it. Working on V${(v?.number ?? 1) + 1} now.`])
    if (t.status === 'approved') thread.push([rv, t.approvedAt ?? d(5), 'Approved. Great work, team!'], [lead, d(6, 12), 'Thanks! Packaging the final files now.'])
    if (t.status === 'delivered') thread.push([rv, t.deliveredAt ?? d(6), 'Received the final files, thank you.'], [lead, t.deliveredAt ?? d(6, 13), 'Pleasure. Closing this one out.'])
    thread.forEach(([who, when, text, internal]) => cmt(t.id, who, when, text, internal ?? false))
  })
  // Automation history on the creatives (shown in the activity trail and on the Automations page).
  const autoLog: [string, string, string][] = [
    ['t_video', at(-1, 11, 2), 'Automation: feedback turned into 2 to-dos for Rohan Mehta'],
    ['t_perf', at(-2, 11, 1), 'Automation: checklist closed; ready to deliver'],
    ['t_landing', ago(5), 'Automation: Version 1 routed to Ishita Hora for internal review'],
    ['t_banner', at(-3, 12, 2), 'Automation: feedback turned into 2 to-dos for Aditi Sharma'],
    ['t_sp_ops', at(-5, 11, 2), 'Automation: feedback turned into 2 to-dos for Kanan Verma'],
    ['t_sp_hr', at(-2, 11, 1), 'Automation: checklist closed; ready to deliver'],
    ['t_sp_followup', ago(4), 'Automation: Version 1 routed to Ishita Hora for internal review'],
    ['t_sp_audit', at(-1, 11, 2), 'Automation: feedback turned into 2 to-dos for Kanan Verma'],
    ['t_cardads', at(-2, 17), 'Automation: all subtasks complete, owner reminded to upload the version'],
    ['t_email', at(-1, 17), 'Automation: all subtasks complete, owner reminded to upload the version'],
  ]
  if (scenario === 'default') autoLog.forEach(([tid, when, msg]) => act(tid, 'u_ishita', when, msg, 'atom'))

  return {
    schema: SCHEMA_VERSION,
    seededAt: now.toISOString(),
    workspaceName: 'Atom — Creative Operations',
    users,
    clients: [
      { id: 'c_meridian', name: 'Meridian Financial Services', shortCode: 'MFS', industry: 'Financial services', fictional: true },
      { id: 'c_northwind', name: 'Northwind Retail', shortCode: 'NWR', industry: 'Retail', fictional: true },
      { id: 'c_scalepods', name: 'ScalePods', shortCode: 'SP', industry: 'AI workflow automation', fictional: false },
    ],
    projects: state_projects,
    tasks,
    files,
    feedback,
    comments,
    approvals: approvals.sort((a, b) => b.at.localeCompare(a.at)),
    activity: activity.sort((a, b) => b.at.localeCompare(a.at)),
    notifications: notifications.sort((a, b) => b.at.localeCompare(a.at)),
    drafts: [],
    rules: defaultRules(at),
  }
}

/** Workspace automations. `live` rules really run in the prototype; the rest need an integration. */
function defaultRules(at: (d: number, h?: number) => string): AutomationRule[] {
  return [
    { id: 'r_feedback_subtask', name: 'Turn client feedback into a to-do', trigger: 'changes_requested', action: 'Add an “Apply client feedback” subtask for the designer, one checklist item per point, due in 2 days', enabled: true, live: true, runs: 6, lastRunAt: at(-1, 11) },
    { id: 'r_approved_close', name: 'Close the checklist on approval', trigger: 'client_approved', action: 'Tick off every open subtask and notify the project lead to deliver', enabled: true, live: true, runs: 9, lastRunAt: at(-2, 11) },
    { id: 'r_auto_deliver', name: 'Deliver automatically after approval', trigger: 'client_approved', action: 'Release the approved version as final files without waiting for Atom', enabled: false, live: true, runs: 0 },
    { id: 'r_version_review', name: 'Route new versions to review', trigger: 'version_uploaded', action: 'Notify the project lead that a version is waiting for internal review', enabled: true, live: true, runs: 14, lastRunAt: at(0, 9) },
    { id: 'r_subtasks_done', name: 'Ready-for-review nudge', trigger: 'subtasks_done', action: 'When every subtask is ticked, remind the owner to upload the version', enabled: true, live: true, runs: 4, lastRunAt: at(-1, 17) },
    { id: 'r_overdue_email', name: 'Overdue reminder email', trigger: 'overdue', action: 'Email the owner and project lead when a creative passes its due date', enabled: true, live: false, runs: 0 },
  ]
}

const BANNER_BRIEF = `Meridian is launching Autosave, a feature that rounds up every card spend and moves the difference into savings. We need the homepage promotional banner for the app and website to drive sign-ups in the first two weeks of launch.

Audience: salaried 25–40 year-olds who already use the Meridian app but have not set up a savings goal.

Key message: "Grow your savings, automatically." Supporting line: "Round up every spend and watch it add up."`

const BANNER_INSTRUCTIONS = `• Size: 1200×628 (web) with a 1080×1080 social crop to follow.
• Show the app balance screen on a phone; no stock photography.
• Single CTA: "Start saving". "T&Cs apply" must be visible next to it (compliance requirement).
• Use the Autosave palette from the brand reference (indigo / lavender).
• No performance claims or interest rates in the visual.`
