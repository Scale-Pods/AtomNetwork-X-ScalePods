// Seeded demonstration data. All dates are relative to "now" (fix #1) so the demo never
// shows stale or overdue deadlines on presentation day.
//
// "Meridian Financial Services" and "Northwind Retail" are fictional demo clients and must
// not be represented as Atom's actual clients.

import type {
  Activity,
  ApprovalEvent,
  Comment,
  Feedback,
  FileRef,
  Notification,
  Task,
  User,
  Version,
  WorkspaceState,
} from '../domain/types'

// Bump when seed data changes so every browser reloads the fresh demo workspace.
export const SCHEMA_VERSION = 4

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
    { id: 'u_ishita', name: 'Ishita Hora', title: 'Atom Project Lead', org: 'atom', color: '#7a5c2e' },
    { id: 'u_priya', name: 'Priya Nair', title: 'Project Manager', org: 'atom', color: '#4f6b5a' },
    { id: 'u_aditi', name: 'Aditi Sharma', title: 'Creative Designer', org: 'atom', color: '#5b4a3c' },
    { id: 'u_rohan', name: 'Rohan Mehta', title: 'Video Designer', org: 'atom', color: '#a3360a' },
    {
      id: 'u_client',
      name: 'Ananya Desai',
      title: 'Marketing Manager · Client Reviewer',
      org: 'client',
      clientId: 'c_meridian',
      color: '#7a3e63',
    },
    {
      id: 'u_nw',
      name: 'Daniel Brooks',
      title: 'Brand Lead · Client Reviewer',
      org: 'client',
      clientId: 'c_northwind',
      color: '#c2410c',
    },
  ]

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
    ...t,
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

  const tasks = [banner(), onboarding(), video(), perf(), feature(), notif(), landing(), inapp(), carousel(), concepts(), northwind()]

  return {
    schema: SCHEMA_VERSION,
    seededAt: now.toISOString(),
    workspaceName: 'Atom — Creative Operations',
    users,
    clients: [
      { id: 'c_meridian', name: 'Meridian Financial Services', shortCode: 'MFS', industry: 'Financial services', fictional: true },
      { id: 'c_northwind', name: 'Northwind Retail', shortCode: 'NWR', industry: 'Retail', fictional: true },
    ],
    projects: [
      { id: 'p_app', clientId: 'c_meridian', name: 'Mobile App Campaign', description: 'App store, in-app and onboarding creative for the Meridian app.', sharedWithClient: true },
      { id: 'p_acq', clientId: 'c_meridian', name: 'Digital Acquisition Campaign', description: 'Performance assets for Meta and Google, plus landing pages.', sharedWithClient: true },
      { id: 'p_brand', clientId: 'c_meridian', name: 'Brand Communication Campaign', description: 'Social, video and brand banners.', sharedWithClient: true },
      { id: 'p_concepts', clientId: 'c_meridian', name: 'Concept Exploration (internal)', description: 'Early routes developed before anything is shared with the client.', sharedWithClient: false },
      { id: 'p_nw', clientId: 'c_northwind', name: 'Winter Campaign', description: 'Seasonal social creative.', sharedWithClient: true },
    ],
    tasks,
    files,
    feedback,
    comments,
    approvals: approvals.sort((a, b) => b.at.localeCompare(a.at)),
    activity: activity.sort((a, b) => b.at.localeCompare(a.at)),
    notifications: notifications.sort((a, b) => b.at.localeCompare(a.at)),
    drafts: [],
  }
}

const BANNER_BRIEF = `Meridian is launching Autosave, a feature that rounds up every card spend and moves the difference into savings. We need the homepage promotional banner for the app and website to drive sign-ups in the first two weeks of launch.

Audience: salaried 25–40 year-olds who already use the Meridian app but have not set up a savings goal.

Key message: "Grow your savings, automatically." Supporting line: "Round up every spend and watch it add up."`

const BANNER_INSTRUCTIONS = `• Size: 1200×628 (web) with a 1080×1080 social crop to follow.
• Show the app balance screen on a phone; no stock photography.
• Single CTA: "Start saving". "T&Cs apply" must be visible next to it (compliance requirement).
• Use the Autosave palette from the brand reference (indigo / lavender).
• No performance claims or interest rates in the visual.`
