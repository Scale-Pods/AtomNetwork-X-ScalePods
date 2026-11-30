import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useStore } from '../state/store'
import { Button, PageHeader } from '../components/ui/kit'
import { TaskViews, queryFromParams, type ViewId } from '../components/views/TaskViews'

export function Pipeline() {
  const { tasks, role } = useStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const view = (params.get('view') as ViewId | null) ?? 'list'

  return (
    <>
      <PageHeader
        title="Creative"
        accent="Pipeline"
        subtitle={
          role === 'client'
            ? 'Every creative Atom is producing for you, from brief to final delivery.'
            : 'Every creative and its subtasks, from brief to delivery. Filter, sort and group like a list, or switch to board, timeline or calendar.'
        }
        actions={
          <Button variant="primary" icon={Plus} onClick={() => navigate('/briefs/new')}>
            {role === 'client' ? 'Submit a brief' : 'Add New Creative'}
          </Button>
        }
      />
      {/* Keyed by the URL so deep links (e.g. Overview → "Overdue") start from a fresh query. */}
      <TaskViews key={params.toString() + role} tasks={tasks} initial={queryFromParams(params)} initialView={view} />
    </>
  )
}
