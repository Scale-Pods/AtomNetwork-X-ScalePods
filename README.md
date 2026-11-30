# ScalePods | Creative Operations Workspace

A working prototype for **Atom — Creative Operations**: one shared workspace where Atom and its client manage the full creative lifecycle, from brief through feedback, revisions and approval to final delivery.

> **Every creative assignment has one home.** The brief, owner, files, feedback, revision history, approval and final delivery all live on one connected record.

The demo client, **Meridian Financial Services** (plus **Northwind Retail**, which shows account isolation), is fictional. It is not Atom's actual client and uses no real financial-institution branding.

---

## Run it locally

Requires Node 20+.

```bash
cd creative-ops-workspace
npm install
npm run dev        # http://localhost:5180
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Type-checks, then builds static files into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run typecheck` | TypeScript check only |

## Presenting the demo

1. Click **Start Creative Lifecycle Demo** (sidebar or Overview). This resets the data so the *Homepage Promotional Banner* starts at Version 1, awaiting client review.
2. Follow the 10-step guide in the bottom-right corner. Each step's button switches view, opens the right screen and pre-fills the dialog. Every action can also be done by hand.
3. **Reset demo data** (sidebar, or Settings → Demo data) restores the original seeded workspace, so you can present again.

The **Atom View / Client View** switcher in the top bar changes persona instantly: Ishita Hora (Atom Project Lead) or Ananya Desai (client reviewer). It is a demo mechanism, not authentication.

---

## Design: ScalePods

The workspace follows the ScalePods design system used in ScalePods Growth OS and on scalepods.co, so it reads as a ScalePods product. Atom appears as the workspace.

- **Logo:** the official ScalePods wordmark (white on dark, black on light) heads the sidebar and the mobile top bar; the dotted-pod icon is the favicon. Files: `public/brand/`.
- **Fonts:** Inter for the interface and Instrument Serif italic for one accent word per page title ("Creative *Pipeline*"). Both are self-hosted from `public/fonts/` (SIL OFL), so no request goes to Google Fonts.
- **Themes:** cyber navy dark (`#04070D`) by default and mint-alabaster light (`#F8FAF7`). The sun/moon button toggles; the profile menu offers Light, Dark or System. The choice is saved per browser and applied before first paint.
- **Colour roles** (all in `src/index.css`):
  - **Sage `#B1D997`:** primary buttons (dark-green text), active menu item, links, focus, progress.
  - **Electric blue `#63A5E7`:** everything on the client's side (client review, Client View).
  - **Terracotta `#CC6B49`:** priority, due soon and internal notes.
  - **Status colours:** rose for revisions and overdue, lavender for in progress, gold for internal review, emerald for approved, teal for delivered.
- **Ambient light:** a soft sage and electric glow behind the page, as on scalepods.co.
- **Contrast:** every text/background pair meets WCAG AA (4.5:1 or better) in both themes.
- **Metadata:** title, description, Open Graph and Twitter cards with a branded preview image (`public/brand/og-image.png`), theme colours, JSON-LD, and `noindex` because this is a private client demo. The page source and browser console carry an ASCII ScalePods banner.
- **Atom mark:** the "^atom" wordmark in the workspace badge is a placeholder (`AtomMark` in `AppShell.tsx`). Replace it with Atom's official SVG once supplied.

---
## Architecture

- **React 19 + TypeScript**, **Tailwind CSS 4**, **Lucide** icons, **React Router** (hash routing, so the build runs as plain static files on any host or domain). No other runtime dependencies, external services or paid APIs.
- **Domain layer is pure and UI-free.** Every workflow action is a function `(state, input, actor) → newState` that validates the move and writes the activity, approval and notification records. In the Supabase phase, each action becomes one RPC with the same name and checks.
- **Persistence sits behind an interface.** `WorkspaceRepository` (load / save / reset) is implemented by `localRepository` today. Workspace data lives in `localStorage`. File bytes live in **IndexedDB**, because `localStorage` is capped at about 5 MB and a single MP4 would break saving mid-demo.
- **Demo artwork is generated as SVG at runtime** (`src/data/assets.ts`), so no external image can fail during a live demo. Downloads are rasterised to PNG to match the file names.
- **Seed dates are relative to today**, so deadlines never look stale or overdue on presentation day.

```
src/
├─ domain/
│  ├─ types.ts        Data model (maps 1:1 to future tables)
│  ├─ workflow.ts     Status vocabulary, client-facing stages, transition rules, role visibility
│  ├─ query.ts        Filters, multi-sort, grouping, % complete, due buckets, team workload
│  ├─ assistant.ts    Ask AI answer engine (role-scoped)
│  └─ actions.ts      Workflow actions (createBrief, uploadVersion, sendToClient, requestChanges, approveCreative, markDelivered…)
├─ data/
│  ├─ seed.ts         Seeded demo workspace ("default" and "lifecycle" scenarios)
│  └─ assets.ts       Generated demo creatives (SVG → data URL / PNG download)
├─ services/
│  ├─ repository.ts   WorkspaceRepository interface + localStorage implementation
│  └─ fileStore.ts    IndexedDB file storage, preview URLs, downloads
├─ state/
│  ├─ store.tsx       App store: role, actor, visible tasks, run(action) with toasts
│  └─ toast.tsx       Toast notifications
├─ demo/              Guided 10-step lifecycle demo
├─ components/
│  ├─ layout/         App shell: sidebar, top bar, role switcher, notifications, profile
│  ├─ ui/             Buttons, badges, modals, tabs, file preview, upload, paste-to-attach
│  ├─ views/          List (subtask tree), Board, Timeline (Gantt), Calendar + Filter / Sort / Group toolbar
│  ├─ ai/             Ask AI drawer
│  └─ task/           Task cards and table, task-workspace panels, workflow dialogs
└─ pages/             Overview, Pipeline, Projects, ProjectDetail, Approvals, Files, Workload, Automations, Settings, NewBrief, TaskDetail
```

### Workflow rules (enforced, with an error toast when blocked)

- A creative can't be approved before it has been submitted for client review.
- A creative can't be marked delivered before client approval.
- Only the client can approve or request changes. A change request needs at least one feedback point.
- Clients can submit briefs but can't assign work to Atom team members.
- Uploading a version sends it to **Internal Review**. Only a version that passes internal review can go to the client.
- Feedback is always recorded against the specific task and version (revision round).
- Client View never shows internal notes (or files attached to them), internal comments, unreleased drafts, subtasks, time, workload, automations, internal-only projects or other clients.

---

## Implemented workflows

1. Create a creative brief (Atom logs one from WhatsApp, email or a meeting; the client submits through the portal), with drafts.
2. Assign a task. A Brief Received task moves to Assigned automatically.
3. Change status by drag-and-drop or the card dropdown. Locked stages explain why.
4. Upload creative files (PNG, JPG, PDF, MP4) with browser-local storage and preview, or use sample artwork.
5. Internal review: the project lead approves and sends to the client, or returns the version to the designer with an internal note.
6. Submit for client review, with a client notification.
7. Client feedback and change requests: structured points per round; the status moves to Revision Required automatically.
8. Revised versions are linked to the feedback they address. Earlier versions are kept, with a side-by-side compare.
9. Client approval, with a confirmation dialog, approver name and timestamp.
10. Final delivery: the approved files become downloadable final deliverables in the client portal.
11. Conversation thread per creative, with internal notes (Atom only) and new-comment indicators.
12. Approval history per task, plus a workspace-wide approval log.
13. Activity timeline per task and across the workspace, updated live.
14. Notifications per role (in-app).
15. Overview dashboards for Atom and the client; pipeline search and filters (project, status, team member, delivery date, waiting on).
16. Files organised by client → project → creative → version, filterable by references, submitted, revised and finals.
17. Data persists across refreshes; Reset Demo restores the seeded state.

### Added after the founder review (Asana / ClickUp / Monday-style utility, ScalePods UI)

18. **Pipeline views:** List, Board, Timeline (Gantt with start-to-due bars, today line, sent and approved markers, overdue outline) and Calendar. The same views appear on each project page.
19. **Task → subtask tree:** expand a creative in the List to see its subtasks, tick them off or add one inline. On the task page, subtasks nest to any depth and each has its own owner and due date. Completing a parent completes its children.
20. **Filter, Sort, Group (Asana-style toolbar):**
    - quick filters: Incomplete, Completed, Just my tasks, Due this week, Due next week, Overdue;
    - multi-rule filters: stage, assignee, project, priority, category, due date, waiting on;
    - multi-level sort, ascending or descending;
    - group by stage, assignee, project, priority or due date.
21. **% complete** per creative (the stage blended with the checklist) and per project, plus estimate and logged hours on each creative.
22. **Deadlines on the Atom Overview:** Overdue (red), Due today, This week and This month, each linking to the filtered list. Also a team-workload snapshot and project progress.
23. **Team Workload (Atom):**
    - per person: open, overdue, due today, next 7 days, next 15 days and hours left against weekly capacity;
    - over a chosen period (15 days to 6 months, for appraisals): completed work and on-time %;
    - "next brief" suggestion for whoever has the most room;
    - filter by member and sort by column.
24. **Project pages:** Overview (project brief, goals, progress, stage mix, coming up, team, key dates, recent activity) plus List, Board, Timeline, Calendar and Files tabs.
25. **Approvals review queue (client):** step through every creative awaiting review, with its ID, version, preview, "what changed since your last review", brief, and Approve / Request changes, without leaving the page.
26. **Attachments in both views:** attach files or paste a screenshot (Ctrl/Cmd+V) in the conversation, drag files onto the message box, and add screenshots to each feedback point. Files attached to internal notes stay internal.
27. **Ask AI (ScalePods AI):**
    - answers questions such as "what was due yesterday?", "who had the most overdue tasks in the past 15 days?", "how many tasks are pending next week per person?", "who is free?", "status of MFS-112" and "summarise a project";
    - drafts reminder emails, which you copy or open in your mail app;
    - client answers are limited to what is shared with them;
    - the prototype answers locally from workspace data; production swaps in an AI model with the same permissions.
28. **Automations:**
    - live rules: client feedback becomes a subtask checklist for the designer; approval closes the checklist; deliver automatically on approval (off by default); new versions route to review; a nudge when all subtasks are done;
    - each run is logged on the creative and counted;
    - an overdue email rule and integrations (Outlook/Gmail, Google Workspace, Slack/Teams, CRM) are listed for the production build.

## What production still needs (backend work)

| Area | Production requirement |
|---|---|
| Authentication | Real accounts. Microsoft Entra ID single sign-on for the client (their MFA and policies apply); email + MFA for Atom. |
| Authorisation | Server-side role and organisation checks (Postgres row-level security), not only UI rules. Finer roles: Atom admin, Atom team, client approver, client viewer. |
| Database | Supabase/Postgres tables mirroring `domain/types.ts`; actions as RPCs inside transactions. |
| File storage | Private storage bucket, signed time-limited URLs, upload size and type checks, virus scanning. |
| Notifications | Outlook-friendly email for ready-for-review, changes requested, approved and delivered; optional digest. |
| Audit | Append-only audit log of all actions; data retention policy. |
| Hosting | Fixed URL on Atom's domain (e.g. `creative.atomnetwork.in`, to be confirmed), HTTPS, hosting region and data residency validated with the client's IT and compliance teams, URL whitelisting by the client's IT. |
| Multi-client | Client onboarding and invitations; per-client branding. |

No production-grade security, certification or regulatory compliance is claimed for this prototype.

### Moving to Supabase

1. Create tables for `users`, `clients`, `projects`, `tasks`, `versions`, `files`, `feedback`, `comments`, `approvals`, `activity`, `notifications`.
2. Port each function in `domain/actions.ts` to a Postgres function (RPC) with the same validation.
3. Implement `WorkspaceRepository` against Supabase and switch `store.tsx` to it.
4. Swap `services/fileStore.ts` for Supabase Storage with signed URLs.

---

## Deploy a preview URL

The build is static, so any static host works.

**Vercel (quickest):**

```bash
npm i -g vercel
cd creative-ops-workspace
vercel            # first run links or creates the project; accept the detected Vite settings
vercel --prod     # optional: promote to a stable production URL
```

Or import the folder in the Vercel dashboard: framework **Vite**, build command `npm run build`, output directory `dist`.

**Atom's own server or domain:** run `npm run build` and upload the contents of `dist/` to any web server or path. Hash routing means no server rewrite rules are needed.

Each browser keeps its own demo data, so a client opening the preview link starts from the seeded workspace.
