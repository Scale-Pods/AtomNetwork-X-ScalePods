import { ArrowDownWideNarrow, ArrowUpNarrowWide, Check, ChevronDown, Filter, GripVertical, Layers, Plus, Search, SlidersHorizontal, X } from 'lucide-react'
import type { Category, Priority } from '../../domain/types'
import {
  DUE_META,
  FILTER_FIELDS,
  GROUP_FIELDS,
  QUICK_FILTERS,
  SORT_FIELDS,
  type DueBucket,
  type FilterField,
  type FilterRule,
  type SortRule,
  type ViewQuery,
} from '../../domain/query'
import { CATEGORIES, CLIENT_STAGE_META, CLIENT_STAGE_ORDER, PRIORITY_META, STATUS_META, STATUS_ORDER, visibleProjects } from '../../domain/workflow'
import { useStore } from '../../state/store'
import { cx } from '../../lib/format'
import { Popover } from './Popover'

const rid = () => Math.random().toString(36).slice(2, 8)

function useFieldOptions() {
  const { state, role, clientId } = useStore()
  return (field: FilterField): [string, string][] => {
    switch (field) {
      case 'status':
        return role === 'client' ? CLIENT_STAGE_ORDER.map((s) => [s, CLIENT_STAGE_META[s].label]) : STATUS_ORDER.map((s) => [s, STATUS_META[s].label])
      case 'assignee':
        return [...state.users.filter((u) => u.org === 'atom').map((u): [string, string] => [u.id, u.name]), ['none', 'Unassigned']]
      case 'project':
        return visibleProjects(state, role, clientId).map((p) => [p.id, p.name])
      case 'priority':
        return (Object.keys(PRIORITY_META) as Priority[]).map((p) => [p, PRIORITY_META[p].label])
      case 'category':
        return CATEGORIES.map((c: Category) => [c, c])
      case 'due':
        return (Object.keys(DUE_META) as DueBucket[]).map((d) => [d, DUE_META[d].label])
      case 'waiting':
        return [
          ['atom', 'Waiting on Atom'],
          ['client', 'Waiting on client'],
          ['none', 'Nobody (closed / on hold)'],
        ]
    }
  }
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
        active ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line-strong text-body hover:border-brand-300 hover:text-ink',
      )}
    >
      {active ? <Check className="size-3.5" /> : <span className="size-3.5 rounded-full border border-current opacity-50" />}
      {children}
    </button>
  )
}

function MultiSelect({ options, values, onChange }: { options: [string, string][]; values: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex min-h-9 flex-1 flex-wrap items-center gap-1 rounded-lg border border-line-strong bg-surface px-1.5 py-1">
      {values.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
          {options.find((o) => o[0] === v)?.[1] ?? v}
          <button onClick={() => onChange(values.filter((x) => x !== v))} aria-label="Remove value" className="hover:text-ink">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <select
        value=""
        onChange={(e) => e.target.value && onChange([...values, e.target.value])}
        className="min-w-24 flex-1 bg-transparent px-1 py-0.5 text-xs text-muted outline-none"
        aria-label="Add value"
      >
        <option value="">{values.length ? 'Add…' : 'Choose…'}</option>
        {options
          .filter((o) => !values.includes(o[0]))
          .map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
      </select>
    </div>
  )
}

function ToolButton({ active, count, icon: Icon, label, onClick, onClear }: { active?: boolean; count?: number; icon: typeof Filter; label: string; onClick: () => void; onClear?: () => void }) {
  return (
    <span className={cx('inline-flex items-center rounded-lg text-sm font-medium transition', count ? 'bg-brand-50 text-brand-700' : active ? 'bg-soft text-ink' : 'text-body hover:bg-soft hover:text-ink')}>
      <button onClick={onClick} className="flex items-center gap-1.5 py-1.5 pr-1.5 pl-2.5">
        <Icon className="size-4" />
        {label}
        {!!count && `: ${count}`}
      </button>
      {!!count && onClear ? (
        <button onClick={onClear} className="mr-1 rounded p-0.5 hover:bg-brand-100" aria-label={`Clear ${label.toLowerCase()}`}>
          <X className="size-3.5" />
        </button>
      ) : (
        <span className="w-1" />
      )}
    </span>
  )
}

export function ViewToolbar({ query, setQuery, total, shown, showGroup = true }: { query: ViewQuery; setQuery: (q: ViewQuery) => void; total: number; shown: number; showGroup?: boolean }) {
  const { role } = useStore()
  const options = useFieldOptions()
  const filterCount = query.quick.length + query.rules.filter((r) => r.values.length).length
  const set = (patch: Partial<ViewQuery>) => setQuery({ ...query, ...patch })
  const setRule = (id: string, patch: Partial<FilterRule>) => set({ rules: query.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const setSort = (id: string, patch: Partial<SortRule>) => set({ sorts: query.sorts.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const fields = FILTER_FIELDS.filter((f) => !f.atomOnly || role === 'atom')
  const quick = QUICK_FILTERS.filter((f) => role === 'atom' || f.id !== 'mine')

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="relative mr-1 min-w-[200px] flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
        <input value={query.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search title, ID or campaign" className="field h-9 pl-9" aria-label="Search creatives" />
      </label>

      <Popover
        align="right"
        trigger={(open, toggle) => <ToolButton active={open} count={filterCount} icon={Filter} label={filterCount ? 'Filters' : 'Filter'} onClick={toggle} onClear={() => set({ quick: [], rules: [] })} />}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Filters</p>
          <button onClick={() => set({ quick: [], rules: [] })} className="text-xs font-semibold text-muted hover:text-ink">
            Clear
          </button>
        </div>
        <p className="mb-2 text-xs font-medium text-muted">Quick filters</p>
        <div className="flex flex-wrap gap-1.5">
          {quick.map((f) => (
            <Chip
              key={f.id}
              active={query.quick.includes(f.id)}
              onClick={() => {
                const has = query.quick.includes(f.id)
                let next = has ? query.quick.filter((x) => x !== f.id) : [...query.quick, f.id]
                // Incomplete and completed are opposites; picking one drops the other.
                if (!has && f.id === 'incomplete') next = next.filter((x) => x !== 'completed')
                if (!has && f.id === 'completed') next = next.filter((x) => x !== 'incomplete')
                set({ quick: next })
              }}
            >
              {f.label}
            </Chip>
          ))}
        </div>
        {query.rules.length > 0 && <p className="mt-4 mb-2 text-xs font-medium text-muted">All filters</p>}
        <div className="space-y-2">
          {query.rules.map((r) => (
            <div key={r.id} className="flex items-start gap-2">
              <select value={r.field} onChange={(e) => setRule(r.id, { field: e.target.value as FilterField, values: [] })} className="field h-9 w-36 shrink-0 py-1 text-xs" aria-label="Filter field">
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <MultiSelect options={options(r.field)} values={r.values} onChange={(values) => setRule(r.id, { values })} />
              <button onClick={() => set({ rules: query.rules.filter((x) => x.id !== r.id) })} className="mt-1.5 rounded p-1 text-subtle hover:bg-soft hover:text-ink" aria-label="Remove filter">
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={() => set({ rules: [...query.rules, { id: rid(), field: query.rules.some((r) => r.field === 'assignee') ? 'status' : 'assignee', values: [] }] })}
          className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-ink"
        >
          <Plus className="size-4" /> Add filter
        </button>
      </Popover>

      <Popover
        align="right"
        trigger={(open, toggle) => <ToolButton active={open} count={query.sorts.length} icon={ArrowUpNarrowWide} label={query.sorts.length ? 'Sorts' : 'Sort'} onClick={toggle} onClear={() => set({ sorts: [] })} />}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Sorts</p>
          <button onClick={() => set({ sorts: [] })} className="text-xs font-semibold text-muted hover:text-ink">
            Clear
          </button>
        </div>
        {query.sorts.length === 0 && <p className="mb-2 text-xs text-muted">Sorted by due date (soonest first). Add sorts to break ties your way.</p>}
        <div className="space-y-2">
          {query.sorts.map((r, i) => (
            <div key={r.id} className="flex items-center gap-2">
              <GripVertical className="size-4 shrink-0 text-subtle" />
              <span className="w-10 shrink-0 text-xs text-muted">{i === 0 ? 'Sort' : 'then'}</span>
              <select value={r.field} onChange={(e) => setSort(r.id, { field: e.target.value as SortRule['field'] })} className="field h-9 flex-1 py-1 text-xs" aria-label="Sort field">
                {SORT_FIELDS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <button onClick={() => setSort(r.id, { dir: r.dir === 'asc' ? 'desc' : 'asc' })} className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs font-medium text-body hover:bg-soft">
                {r.dir === 'asc' ? <ArrowUpNarrowWide className="size-3.5" /> : <ArrowDownWideNarrow className="size-3.5" />}
                {r.dir === 'asc' ? 'Ascending' : 'Descending'}
              </button>
              <button onClick={() => set({ sorts: query.sorts.filter((x) => x.id !== r.id) })} className="rounded p-1 text-subtle hover:bg-soft hover:text-ink" aria-label="Remove sort">
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          onClick={() => {
            const used = new Set(query.sorts.map((s) => s.field))
            const field = SORT_FIELDS.find((f) => !used.has(f.id))?.id ?? 'due'
            set({ sorts: [...query.sorts, { id: rid(), field, dir: 'asc' }] })
          }}
          className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-ink"
        >
          <Plus className="size-4" /> Add sort
        </button>
      </Popover>

      {showGroup && (
        <Popover
          align="right"
          width="w-56"
          trigger={(open, toggle) => (
            <ToolButton active={open} icon={Layers} label={`Group: ${GROUP_FIELDS.find((g) => g.id === query.group)?.label}`} onClick={toggle} />
          )}
        >
          {(close) => (
            <div className="-m-2 space-y-0.5">
              {GROUP_FIELDS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    set({ group: g.id })
                    close()
                  }}
                  className={cx('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm', query.group === g.id ? 'bg-brand-50 font-semibold text-brand-700' : 'text-body hover:bg-soft')}
                >
                  {g.label}
                  {query.group === g.id && <Check className="size-4" />}
                </button>
              ))}
            </div>
          )}
        </Popover>
      )}

      <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted md:flex">
        <SlidersHorizontal className="size-3.5" />
        {shown === total ? `${total} creatives` : `${shown} of ${total} creatives`}
      </span>
    </div>
  )
}

export function ViewSwitch<T extends string>({ views, value, onChange }: { views: { id: T; label: string; icon: typeof Filter }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="scroll-thin -mb-px flex gap-1 overflow-x-auto" role="tablist" aria-label="Views">
      {views.map((v) => (
        <button
          key={v.id}
          role="tab"
          aria-selected={value === v.id}
          onClick={() => onChange(v.id)}
          className={cx(
            'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition',
            value === v.id ? 'border-brand-500 text-ink' : 'border-transparent text-muted hover:text-ink',
          )}
        >
          <v.icon className="size-4" />
          {v.label}
        </button>
      ))}
    </div>
  )
}

export { ChevronDown }
