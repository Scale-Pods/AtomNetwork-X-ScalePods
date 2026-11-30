import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/dm-sans'
import '@fontsource/dm-serif-display/400.css'
import './index.css'
import { ThemeProvider } from './state/theme'
import { ToastProvider } from './state/toast'
import { StoreProvider } from './state/store'
import { DemoProvider } from './demo/demo'
import { AppShell } from './components/layout/AppShell'
import { Overview } from './pages/Overview'
import { Pipeline } from './pages/Pipeline'
import { Projects } from './pages/Projects'
import { Approvals } from './pages/Approvals'
import { Files } from './pages/Files'
import { Settings } from './pages/Settings'
import { NewBrief } from './pages/NewBrief'
import { TaskDetail } from './pages/TaskDetail'

// HashRouter keeps the build hostable as plain static files on any server or domain.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <HashRouter>
        <ToastProvider>
          <StoreProvider>
            <DemoProvider>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<Overview />} />
                  <Route path="pipeline" element={<Pipeline />} />
                  <Route path="projects" element={<Projects />} />
                  <Route path="approvals" element={<Approvals />} />
                  <Route path="files" element={<Files />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="briefs/new" element={<NewBrief />} />
                  <Route path="tasks/:id" element={<TaskDetail />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </DemoProvider>
          </StoreProvider>
        </ToastProvider>
      </HashRouter>
    </ThemeProvider>
  </StrictMode>,
)
