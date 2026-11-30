import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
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
import { ProjectDetail } from './pages/ProjectDetail'
import { Workload } from './pages/Workload'
import { Automations } from './pages/Automations'

// Console signature, same banner as the comment in index.html.
console.info(
  `%c
   ____            _      ____           _
  / ___|  ___ __ _| | ___|  _ \\ ___   __| |___
  \\___ \\ / __/ _\` | |/ _ \\ |_) / _ \\ / _\` / __|
   ___) | (_| (_| | |  __/  __/ (_) | (_| \\__ \\
  |____/ \\___\\__,_|_|\\___|_|   \\___/ \\__,_|___/
%c
  Creative Operations Workspace · built by ScalePods for Atom · scalepods.co`,
  'color:#b1d997;font-family:monospace;font-weight:bold',
  'color:#8d95a2;font-family:monospace',
)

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
                  <Route path="projects/:id" element={<ProjectDetail />} />
                  <Route path="workload" element={<Workload />} />
                  <Route path="automations" element={<Automations />} />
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
