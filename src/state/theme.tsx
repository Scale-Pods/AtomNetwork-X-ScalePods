import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export type ThemePref = 'light' | 'dark' | 'system'
export type Theme = 'light' | 'dark'

// Same key and default as the inline script in index.html (prevents a flash on load).
// v2: the ScalePods rebrand moved the default to dark, so old saved choices are ignored once.
const KEY = 'scalepods.creativeOps.theme.v2'
const DEFAULT: ThemePref = 'dark'

const media = () => window.matchMedia('(prefers-color-scheme: dark)')
const resolve = (p: ThemePref): Theme => (p === 'system' ? (media().matches ? 'dark' : 'light') : p)

function apply(t: Theme) {
  const el = document.documentElement
  el.dataset.theme = t
  el.style.colorScheme = t
}

interface Ctx {
  pref: ThemePref
  theme: Theme
  setPref: (p: ThemePref) => void
  toggle: () => void
}

const ThemeCtx = createContext<Ctx | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(() => {
    try {
      const v = localStorage.getItem(KEY)
      return v === 'light' || v === 'dark' || v === 'system' ? v : DEFAULT
    } catch {
      return DEFAULT
    }
  })
  const [theme, setTheme] = useState<Theme>(() => resolve(pref))

  useEffect(() => {
    const t = resolve(pref)
    setTheme(t)
    apply(t)
    if (pref !== 'system') return
    const m = media()
    const onChange = () => {
      const next = resolve('system')
      setTheme(next)
      apply(next)
    }
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [pref])

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p)
    try {
      localStorage.setItem(KEY, p)
    } catch {
      /* storage blocked: theme still applies for this session */
    }
  }, [])

  const toggle = useCallback(() => setPref(theme === 'dark' ? 'light' : 'dark'), [theme, setPref])

  return <ThemeCtx.Provider value={{ pref, theme, setPref, toggle }}>{children}</ThemeCtx.Provider>
}

export function useTheme() {
  const c = useContext(ThemeCtx)
  if (!c) throw new Error('useTheme outside ThemeProvider')
  return c
}
