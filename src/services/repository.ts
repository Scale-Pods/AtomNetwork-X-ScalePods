// Persistence boundary. The app only talks to a WorkspaceRepository, so swapping the local
// prototype store for Supabase means writing one new implementation of this interface.

import type { WorkspaceState } from '../domain/types'
import { SCHEMA_VERSION, buildSeed, type Scenario } from '../data/seed'
import { fileStore } from './fileStore'

export interface WorkspaceRepository {
  load(): WorkspaceState
  save(state: WorkspaceState): void
  reset(scenario?: Scenario): Promise<WorkspaceState>
}

const KEY = 'scalepods.creativeOps.workspace'

export const localRepository: WorkspaceRepository = {
  load() {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceState
        if (parsed.schema === SCHEMA_VERSION) return parsed
      }
    } catch {
      /* corrupted or blocked storage: fall through to a fresh seed */
    }
    const seed = buildSeed()
    this.save(seed)
    return seed
  },
  save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch (e) {
      console.warn('Could not persist workspace', e)
    }
  },
  async reset(scenario = 'default') {
    await fileStore.clear().catch(() => undefined)
    const seed = buildSeed(scenario)
    this.save(seed)
    return seed
  },
}

// UI preferences (role, scope) are kept apart from workspace data.
const PREFS = 'scalepods.creativeOps.prefs'

export interface Prefs {
  role: 'atom' | 'client'
  clientScope: string // 'all' or a client id (Atom view only)
}

export function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}')
    return { role: p.role === 'client' ? 'client' : 'atom', clientScope: typeof p.clientScope === 'string' ? p.clientScope : 'all' }
  } catch {
    return { role: 'atom', clientScope: 'all' }
  }
}

export function savePrefs(p: Prefs) {
  localStorage.setItem(PREFS, JSON.stringify(p))
}
