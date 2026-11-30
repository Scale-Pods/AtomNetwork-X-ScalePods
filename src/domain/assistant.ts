// ScalePods AI — workspace assistant (prototype).
// Answers natural-language questions from the role-scoped workspace data. The prototype matches
// intents locally in the browser; production swaps `answer()` for an LLM call that receives the
// same role-scoped data (never internal notes for client users) and returns the same Answer shape.

import type { Role, Task, User, WorkspaceState } from './types'
import { dueBucket, freestMember, isComplete, progress, teamLoad } from './query'
import { STATUS_META, clientStage, CLIENT_STAGE_META, court, latestVersion, startOfDay, visibleProjects } from './workflow'
import { fmtShort } from '../lib/format'

const DAY = 86_400_000

export interface Answer {
  text: string
  bullets?: string[]
  tasks?: Task[]
  table?: { cols: string[]; rows: (string | number)[][] }
  email?: { to: string; subject: string; body: string }
  followUps?: string[]
}

interface Ctx {
  state: WorkspaceState
  tasks: Task[]
  role: Role
  me: User
  now: Date
}

const team = (s: WorkspaceState) => s.users.filter((u) => u.org === 'atom')
const nameOf = (s: WorkspaceState, id?: string) => s.users.find((u) => u.id === id)?.name ?? 'Unassigned'
const first = (s: WorkspaceState, id?: string) => nameOf(s, id).split(' ')[0]
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

function findPerson(c: Ctx, q: string): User | undefined {
  return team(c.state).find((u) => q.includes(u.name.toLowerCase().split(' ')[0]) || q.includes(u.name.toLowerCase()))
}

function findTask(c: Ctx, q: string): Task | undefined {
  const code = q.match(/[a-z]{2,4}-\d{2,4}/i)?.[0]?.toUpperCase()
  if (code) return c.tasks.find((t) => t.code === code)
  const words = q.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w))
  let best: Task | undefined
  let score = 0
  for (const t of c.tasks) {
    const title = t.title.toLowerCase()
    const s = words.filter((w) => title.includes(w)).length
    if (s > score) {
      score = s
      best = t
    }
  }
  return score >= 2 || (score === 1 && words.length <= 2) ? best : undefined
}

const STOP = new Set(['status', 'what', 'where', 'which', 'with', 'about', 'tell', 'show', 'creative', 'task', 'this', 'that', 'there', 'their', 'from', 'have', 'does', 'project', 'summary', 'summarise', 'summarize', 'please', 'update'])

const stage = (c: Ctx, t: Task) => (c.role === 'client' ? CLIENT_STAGE_META[clientStage(t.status)].label : STATUS_META[t.status].label)

function taskLine(c: Ctx, t: Task) {
  const due = isComplete(t) ? `done ${fmtShort(t.approvedAt ?? t.deliveredAt)}` : `due ${fmtShort(t.dueAt)}`
  return c.role === 'client' ? `${t.title} · ${stage(c, t)} · ${due}` : `${t.title} · ${first(c.state, t.assigneeId)} · ${stage(c, t)} · ${due}`
}

function dayRange(c: Ctx, offsetStart: number, offsetEnd: number) {
  const t0 = startOfDay(c.now).getTime()
  return { from: t0 + offsetStart * DAY, to: t0 + offsetEnd * DAY }
}

function dueBetween(c: Ctx, from: number, to: number, includeDone = true) {
  return c.tasks.filter((t) => {
    const d = new Date(t.dueAt).getTime()
    return d >= from && d < to && (includeDone || !isComplete(t))
  })
}

export const SUGGESTIONS: Record<Role, string[]> = {
  atom: [
    'What was due yesterday?',
    'Who had the most overdue tasks in the past 15 days?',
    'How many tasks are pending next week per person?',
    'Who is free to take a new brief?',
    'What is waiting on the client?',
    'Status of MFS-112',
    'Summarise the Mobile App Campaign',
    'Draft a reminder email to Aditi',
  ],
  client: ['What is waiting for my review?', 'What was delivered this month?', 'Status of the homepage banner', 'What is due this week?'],
}

export function answer(question: string, c: Ctx): Answer {
  const q = question.toLowerCase().trim()
  const atom = c.role === 'atom'
  const days = Number(q.match(/(\d+)\s*(day|d\b)/)?.[1] ?? 0)

  // ── Email drafting (Atom) ───────────────────────────────────────────────
  if (atom && /(email|mail|remind|reminder|nudge|follow up)/.test(q)) {
    const p = findPerson(c, q)
    if (!p) return { text: 'Who should the email go to? Try “Draft a reminder email to Aditi”.', followUps: team(c.state).slice(2, 6).map((u) => `Draft a reminder email to ${u.name.split(' ')[0]}`) }
    const mine = c.tasks.filter((t) => t.assigneeId === p.id && !isComplete(t) && t.status !== 'on_hold').sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    const late = mine.filter((t) => dueBucket(t, c.now) === 'overdue')
    const soon = mine.filter((t) => ['today', 'week'].includes(dueBucket(t, c.now)))
    const subs = c.tasks.flatMap((t) => t.subtasks.filter((s) => s.assigneeId === p.id && !s.done && s.dueAt && new Date(s.dueAt).getTime() < c.now.getTime() + 3 * DAY).map((s) => `${s.title} (${t.code}, due ${fmtShort(s.dueAt)})`))
    const lines = [
      `Hi ${p.name.split(' ')[0]},`,
      '',
      late.length || soon.length ? 'Quick check-in on your creatives:' : 'Nothing urgent on your plate. Thanks for staying ahead!',
      ...late.map((t) => `• OVERDUE: ${t.title} (${t.code}), was due ${fmtShort(t.dueAt)}, now ${STATUS_META[t.status].label}`),
      ...soon.map((t) => `• ${t.title} (${t.code}), due ${fmtShort(t.dueAt)}, ${progress(t)}% done`),
      ...(subs.length ? ['', 'Subtasks overdue or due in the next 3 days:', ...subs.map((s) => `• ${s}`)] : []),
      '',
      late.length ? 'Could you share an updated ETA on the overdue items today? Shout if anything is blocked.' : 'Let me know if anything is blocked.',
      '',
      `Thanks,`,
      c.me.name.split(' ')[0],
    ]
    return {
      text: `Here’s a reminder for ${p.name} covering ${plural(late.length, 'overdue creative')} and ${soon.length} due this week. Review it, then copy it or open it in your mail app.`,
      email: { to: p.name, subject: late.length ? `Overdue creatives: ${late.map((t) => t.code).join(', ')}` : 'Creatives due this week', body: lines.join('\n') },
      followUps: [`How is ${p.name.split(' ')[0]} doing this month?`],
    }
  }

  // ── Due yesterday / today / tomorrow ────────────────────────────────────
  if (/yesterday/.test(q) && /due|deadline|pending|miss/.test(q)) {
    const { from, to } = dayRange(c, -1, 0)
    const list = dueBetween(c, from, to)
    const open = list.filter((t) => !isComplete(t))
    return {
      text: list.length ? `${plural(list.length, 'creative')} ${list.length === 1 ? 'was' : 'were'} due yesterday. ${open.length ? `${open.length} still open.` : 'All of them were finished.'}` : 'Nothing was due yesterday.',
      tasks: list,
      followUps: ['What is due today?', 'Who had the most overdue tasks in the past 15 days?'],
    }
  }
  if (/(due|deadline)/.test(q) && /(today|tomorrow)/.test(q)) {
    const tomorrow = /tomorrow/.test(q)
    const { from, to } = dayRange(c, tomorrow ? 1 : 0, tomorrow ? 2 : 1)
    const list = dueBetween(c, from, to, false)
    return { text: list.length ? `${plural(list.length, 'creative')} due ${tomorrow ? 'tomorrow' : 'today'}.` : `Nothing due ${tomorrow ? 'tomorrow' : 'today'}.`, tasks: list }
  }

  // ── Most overdue per person over a period (performance) ─────────────────
  if (atom && /(most|who).*(overdue|late|missed)|(overdue|late).*(who|most|per person|each)/.test(q)) {
    const n = days || 15
    const { from } = dayRange(c, -n, 0)
    const today = startOfDay(c.now).getTime()
    const rows = team(c.state)
      .map((u) => {
        const relevant = c.tasks.filter((t) => t.assigneeId === u.id && new Date(t.dueAt).getTime() >= from && new Date(t.dueAt).getTime() < today)
        const late = relevant.filter((t) => {
          const doneAt = t.approvedAt ?? t.deliveredAt
          return doneAt ? new Date(doneAt).getTime() > new Date(t.dueAt).getTime() : true
        })
        return { u, late, relevant }
      })
      .filter((r) => r.relevant.length)
      .sort((a, b) => b.late.length - a.late.length)
    const top = rows[0]
    return {
      text: top && top.late.length
        ? `In the past ${n} days, ${top.u.name} had the most overdue work: ${plural(top.late.length, 'creative')} finished late or still open past the due date (out of ${top.relevant.length} due).`
        : `No one missed a deadline in the past ${n} days.`,
      table: { cols: ['Team member', 'Due in period', 'Late / overdue', 'On time'], rows: rows.map((r) => [r.u.name, r.relevant.length, r.late.length, `${Math.round(((r.relevant.length - r.late.length) / r.relevant.length) * 100)}%`]) },
      tasks: top?.late,
      followUps: top ? [`Draft a reminder email to ${top.u.name.split(' ')[0]}`, 'Who is free to take a new brief?'] : undefined,
    }
  }

  // ── Pending per person (next week / N days) ─────────────────────────────
  if (atom && /(pending|open|due|upcoming|workload|load)/.test(q) && /(per person|each|everyone|team|member|by person|who)/.test(q)) {
    const n = days || (/(15|fortnight)/.test(q) ? 15 : 7)
    const loads = teamLoad(c.state, c.tasks)
    const { from, to } = dayRange(c, 0, n)
    const rows = team(c.state)
      .map((u) => {
        const open = c.tasks.filter((t) => t.assigneeId === u.id && !isComplete(t) && t.status !== 'on_hold')
        const upcoming = open.filter((t) => new Date(t.dueAt).getTime() >= from && new Date(t.dueAt).getTime() < to)
        const l = loads.find((x) => x.userId === u.id)!
        return [u.name, upcoming.length, l.overdue, open.length, `${l.hoursPlanned} h`] as (string | number)[]
      })
      .sort((a, b) => (b[1] as number) - (a[1] as number))
    const total = rows.reduce((s, r) => s + (r[1] as number), 0)
    return {
      text: `${plural(total, 'creative')} ${total === 1 ? 'is' : 'are'} due across the team in the next ${n} days. ${rows[0][0]} has the most (${rows[0][1]}).`,
      table: { cols: ['Team member', `Due next ${n} d`, 'Overdue', 'Open total', 'Hours left'], rows },
      followUps: ['Who is free to take a new brief?', 'Who had the most overdue tasks in the past 15 days?'],
    }
  }

  // ── Who is free ──────────────────────────────────────────────────────────
  if (atom && /(free|available|capacity|bandwidth|who can|assign|allocate)/.test(q)) {
    const loads = teamLoad(c.state, c.tasks).filter((l) => !['u_ishita', 'u_priya'].includes(l.userId))
    const best = freestMember(loads)!
    const sorted = [...loads].sort((a, b) => a.hoursPlanned - b.hoursPlanned)
    const unassigned = c.tasks.filter((t) => !t.assigneeId && !isComplete(t))
    return {
      text: `${nameOf(c.state, best.userId)} has the most room: ${best.hoursPlanned} h of planned work left, ${plural(best.open, 'open creative')} and ${best.overdue} overdue.${unassigned.length ? ` ${plural(unassigned.length, 'brief')} still need an owner.` : ''}`,
      table: { cols: ['Team member', 'Hours left', 'Open', 'Overdue'], rows: sorted.map((l) => [nameOf(c.state, l.userId), `${l.hoursPlanned} h`, l.open, l.overdue]) },
      tasks: unassigned,
    }
  }

  // ── Waiting on the client / my review ───────────────────────────────────
  if (/(waiting|awaiting|pending).*(client|review|approval|me|my)|my review|to approve/.test(q)) {
    const list = c.tasks.filter((t) => court(t) === 'client').sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    return {
      text: list.length
        ? atom
          ? `${plural(list.length, 'creative')} ${list.length === 1 ? 'is' : 'are'} with the client. The oldest has been waiting since ${fmtShort(list.map((t) => latestVersion(t)?.sentToClientAt ?? t.updatedAt).sort()[0])}.`
          : `${plural(list.length, 'creative')} ${list.length === 1 ? 'is' : 'are'} waiting for your review. Open Approvals to step through them one by one.`
        : atom
          ? 'Nothing is waiting on the client.'
          : 'You are all caught up. Nothing is waiting for your review.',
      tasks: list,
    }
  }

  // ── Delivered / completed ───────────────────────────────────────────────
  if (/(deliver|completed|finished|approved)/.test(q) && /(month|week|recent|last|this)/.test(q)) {
    const n = days || (/week/.test(q) ? 7 : 30)
    const since = c.now.getTime() - n * DAY
    const list = c.tasks.filter((t) => isComplete(t) && new Date(t.approvedAt ?? t.deliveredAt ?? 0).getTime() >= since)
    return { text: `${plural(list.length, 'creative')} approved or delivered in the last ${n} days.`, tasks: list }
  }

  // ── Due this / next week ────────────────────────────────────────────────
  if (/(due|deadline)/.test(q) && /(week|next week)/.test(q)) {
    const next = /next week/.test(q)
    const { from, to } = dayRange(c, next ? 7 : 0, next ? 14 : 7)
    const list = dueBetween(c, from, to, false).sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    return { text: `${plural(list.length, 'creative')} due ${next ? 'next week' : 'in the next 7 days'}.`, tasks: list }
  }

  if (/overdue|late/.test(q)) {
    const list = c.tasks.filter((t) => dueBucket(t, c.now) === 'overdue')
    return { text: list.length ? `${plural(list.length, 'creative')} ${list.length === 1 ? 'is' : 'are'} overdue right now.` : 'Nothing is overdue.', tasks: list, followUps: atom ? ['Who had the most overdue tasks in the past 15 days?'] : undefined }
  }

  // ── Person performance ──────────────────────────────────────────────────
  const person = atom ? findPerson(c, q) : undefined
  if (person) {
    const l = teamLoad(c.state, c.tasks, days || 30).find((x) => x.userId === person.id)!
    return {
      text: `${person.name} (${person.title}): ${plural(l.open, 'open creative')}, ${l.overdue} overdue, ${l.dueWeek} due this week and ${l.hoursPlanned} h of planned work left. Over the last ${days || 30} days they completed ${l.completedInPeriod}, ${l.onTimeRate}% on time.`,
      tasks: c.tasks.filter((t) => t.assigneeId === person.id && !isComplete(t)),
      followUps: [`Draft a reminder email to ${person.name.split(' ')[0]}`],
    }
  }

  // ── Project summary ─────────────────────────────────────────────────────
  const project = visibleProjects(c.state, c.role, c.state.clients[0].id).find((p) => q.includes(p.name.toLowerCase()) || q.includes(p.name.toLowerCase().split(' ')[0] + ' ' + p.name.toLowerCase().split(' ')[1]))
  if (project && /(summar|project|campaign|how is|progress|status)/.test(q)) {
    const pt = c.tasks.filter((t) => t.projectId === project.id)
    const pct = pt.length ? Math.round(pt.reduce((s, t) => s + progress(t), 0) / pt.length) : 0
    const late = pt.filter((t) => dueBucket(t, c.now) === 'overdue')
    const withClient = pt.filter((t) => court(t) === 'client')
    return {
      text: `${project.name} is ${pct}% complete across ${plural(pt.length, 'creative')}.`,
      bullets: [
        `${pt.filter(isComplete).length} approved or delivered`,
        `${withClient.length} with the client for review`,
        `${pt.filter((t) => !isComplete(t) && court(t) === 'atom').length} in production at Atom`,
        late.length ? `${late.length} overdue: ${late.map((t) => t.title).join(', ')}` : 'Nothing overdue',
      ],
      tasks: late.length ? late : withClient,
    }
  }

  // ── Single creative status ──────────────────────────────────────────────
  const task = findTask(c, q)
  if (task) {
    const v = latestVersion(task)
    const visibleV = c.role === 'client' ? task.versions.filter((x) => x.sentToClientAt).at(-1) : v
    const openFb = c.state.feedback.filter((f) => f.taskId === task.id && f.status === 'open').length
    return {
      text: `${task.code} · ${task.title}: ${stage(c, task)}${atom ? `, owned by ${nameOf(c.state, task.assigneeId)}` : ''}. ${isComplete(task) ? 'It is complete.' : `Due ${fmtShort(task.dueAt)}${dueBucket(task, c.now) === 'overdue' ? ' (overdue)' : ''}.`}`,
      bullets: [
        ...(atom ? [`${progress(task)}% complete · ${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length} subtasks done`] : []),
        visibleV ? `Latest version: V${visibleV.number}${visibleV.sentToClientAt ? `, sent ${fmtShort(visibleV.sentToClientAt)}` : ' (internal)'}` : 'No version shared yet',
        openFb ? `${plural(openFb, 'open feedback point')}` : 'No open feedback',
        court(task) === 'client' ? (atom ? 'Waiting on the client' : 'Waiting for your review') : court(task) === 'atom' ? 'With Atom' : 'Closed',
      ],
      tasks: [task],
    }
  }

  // ── Fallback ────────────────────────────────────────────────────────────
  return {
    text: atom
      ? 'I can answer questions about deadlines, workload, performance, approvals and individual creatives, and draft reminder emails. Try one of these:'
      : 'I can tell you what is waiting for your review, what is due, what was delivered, and the status of any creative. Try one of these:',
    followUps: SUGGESTIONS[c.role].slice(0, 4),
  }
}

export function taskSummaryLine(c: Pick<Ctx, 'state' | 'role'>, t: Task) {
  return taskLine({ ...c, tasks: [], me: c.state.users[0], now: new Date() }, t)
}
