import { useMemo, useState } from 'react'
import { CalendarDays, GanttChart, KanbanSquare, List, SearchX } from 'lucide-react'
import type { Task } from '../../domain/types'
import { applyFilters, applySorts, emptyQuery, type FilterField, type GroupBy, type QuickFilter, type ViewQuery } from '../../domain/query'
import { useStore } from '../../state/store'
import { Button, EmptyState } from '../ui/kit'
import { ViewSwitch, ViewToolbar } from './Toolbar'
import { ListView } from './ListView'
import { BoardView } from './BoardView'
import { TimelineView } from './TimelineView'
import { CalendarView } from './CalendarView'

export type ViewId = 'list' | 'board' | 'timeline' | 'calendar'

const VIEWS: { id: ViewId; label: string; icon: typeof List }[] = [
  { id: 'list', label: 'List', icon: List },
  { id: 'board', label: 'Board', icon: KanbanSquare },
  { id: 'timeline', label: 'Timeline', icon: GanttChart },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
]

const DEV = ['brief_received', 'assigned', 'in_progress', 'internal_review']

/** Builds the starting query from URL parameters (deep links from Overview, Projects, Workload). */
export function queryFromParams(params: URLSearchParams): ViewQuery {
  const q = emptyQuery()
  q.q = params.get('q') ?? ''
  const rule = (field: FilterField, values: string[]) => q.rules.push({ id: field, field, values })
  if (params.get('status')) rule('status', params.get('status')!.split(','))
  if (params.get('group') === 'development') rule('status', DEV)
  if (params.get('project')) rule('project', [params.get('project')!])
  if (params.get('assignee')) rule('assignee', params.get('assignee')!.split(','))
  if (params.get('due')) rule('due', params.get('due')!.split(','))
  if (params.get('waiting')) rule('waiting', [params.get('waiting')!])
  if (params.get('quick')) q.quick = params.get('quick')!.split(',') as QuickFilter[]
  if (params.get('groupBy')) q.group = params.get('groupBy') as GroupBy
  return q
}

export function TaskViews({
  tasks,
  initial,
  initialView = 'list',
  fixedProject,
  view: controlled,
}: {
  tasks: Task[]
  initial?: ViewQuery
  initialView?: ViewId
  fixedProject?: boolean
  /** When set, the parent owns the view tabs (project page) and the switcher is hidden. */
  view?: ViewId
}) {
  const { state, role, actor } = useStore()
  const [own, setView] = useState<ViewId>(initialView)
  const view = controlled ?? own
  const [query, setQuery] = useState<ViewQuery>(() => {
    const base = initial ?? emptyQuery()
    // Inside a project page the project filter is implicit, so group by stage by default.
    return fixedProject ? { ...base, rules: base.rules.filter((r) => r.field !== 'project') } : base
  })
  const shown = useMemo(() => applySorts(applyFilters(tasks, query, role, actor.user.id), query.sorts, state), [tasks, query, role, actor.user.id, state])

  return (
    <div>
      {!controlled && (
        <div className="mb-3 border-b border-line">
          <ViewSwitch views={VIEWS} value={view} onChange={setView} />
        </div>
      )}
      <div className="mb-4">
        <ViewToolbar query={query} setQuery={setQuery} total={tasks.length} shown={shown.length} showGroup={view !== 'board' && view !== 'calendar'} />
      </div>
      {shown.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No creatives match these filters"
          body="Try clearing a filter or searching for a different title."
          action={
            <Button variant="secondary" onClick={() => setQuery({ ...emptyQuery(), group: query.group })}>
              Clear filters
            </Button>
          }
        />
      ) : view === 'list' ? (
        <ListView tasks={shown} query={query} />
      ) : view === 'board' ? (
        <BoardView tasks={shown} />
      ) : view === 'timeline' ? (
        <TimelineView tasks={shown} query={query} />
      ) : (
        <CalendarView tasks={shown} />
      )}
    </div>
  )
}
