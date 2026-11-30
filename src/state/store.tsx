import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Role, Task, User, WorkspaceState } from '../domain/types'
import { WorkflowError, type Actor } from '../domain/actions'
import { visibleProjects, visibleTasks } from '../domain/workflow'
import { ATOM_PERSONA_ID, CLIENT_PERSONA_ID, PRIMARY_CLIENT_ID, type Scenario } from '../data/seed'
import { loadPrefs, localRepository, savePrefs } from '../services/repository'
import { useToast } from './toast'

export type UiSignal = { name: string; nonce: number } | null

interface Store {
  state: WorkspaceState
  role: Role
  setRole: (r: Role) => void
  /** Atom view only: 'all' or a client id from the top-bar selector. */
  clientScope: string
  setClientScope: (id: string) => void
  actor: Actor
  /** The client account the client persona belongs to. */
  clientId: string
  /** Tasks visible to the current role, narrowed by the client selector. */
  tasks: Task[]
  /**
   * Apply a workflow action. Validation failures surface as an error toast and return false.
   * Returns the new state on success.
   */
  run: (fn: (s: WorkspaceState) => WorkspaceState, success?: string | [string, string]) => WorkspaceState | false
  /** Silent update with no toast (e.g. marking things as read). */
  quiet: (fn: (s: WorkspaceState) => WorkspaceState) => void
  reset: (scenario?: Scenario) => Promise<void>
  user: (id?: string) => User | undefined
  signal: UiSignal
  emit: (name: string) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [state, setState] = useState<WorkspaceState>(() => localRepository.load())
  const ref = useRef(state)
  const prefs = useMemo(loadPrefs, [])
  const [role, setRoleState] = useState<Role>(prefs.role)
  const [clientScope, setScopeState] = useState(prefs.clientScope)
  const [signal, setSignal] = useState<UiSignal>(null)

  const commit = useCallback((next: WorkspaceState) => {
    ref.current = next
    setState(next)
    localRepository.save(next)
  }, [])

  const setRole = useCallback(
    (r: Role) => {
      setRoleState(r)
      savePrefs({ role: r, clientScope })
    },
    [clientScope],
  )
  const setClientScope = useCallback(
    (id: string) => {
      setScopeState(id)
      savePrefs({ role, clientScope: id })
    },
    [role],
  )

  const actor: Actor = useMemo(() => {
    const id = role === 'atom' ? ATOM_PERSONA_ID : CLIENT_PERSONA_ID
    return { role, user: state.users.find((u) => u.id === id)! }
  }, [role, state.users])

  const run = useCallback<Store['run']>(
    (fn, success) => {
      try {
        const next = fn(ref.current)
        commit(next)
        if (success) {
          const [title, message] = Array.isArray(success) ? success : [success, undefined]
          toast('success', title, message)
        }
        return next
      } catch (e) {
        if (e instanceof WorkflowError) toast('error', 'Action not allowed', e.message)
        else {
          console.error(e)
          toast('error', 'Something went wrong', e instanceof Error ? e.message : String(e))
        }
        return false
      }
    },
    [commit, toast],
  )

  const quiet = useCallback((fn: (s: WorkspaceState) => WorkspaceState) => commit(fn(ref.current)), [commit])

  const reset = useCallback(
    async (scenario: Scenario = 'default') => {
      const seed = await localRepository.reset(scenario)
      commit(seed)
    },
    [commit],
  )

  const clientId = PRIMARY_CLIENT_ID

  const tasks = useMemo(() => {
    let list = visibleTasks(state, role, clientId)
    if (role === 'atom' && clientScope !== 'all') {
      const ids = new Set(visibleProjects(state, role, clientId).filter((p) => p.clientId === clientScope).map((p) => p.id))
      list = list.filter((t) => ids.has(t.projectId))
    }
    return list
  }, [state, role, clientId, clientScope])

  const user = useCallback((id?: string) => state.users.find((u) => u.id === id), [state.users])
  const emit = useCallback((name: string) => setSignal({ name, nonce: Date.now() }), [])

  const value: Store = {
    state,
    role,
    setRole,
    clientScope,
    setClientScope,
    actor,
    clientId,
    tasks,
    run,
    quiet,
    reset,
    user,
    signal,
    emit,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
