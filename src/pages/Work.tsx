import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AiButton, AiPanel, Empty, Load, Page, Panel, Pill, RecordDialog, type Field } from '@/components/kit'
import { useBrain } from '@/components/Shell'
import { Button } from '@/components/ui/button'
import { useDraft, useList, useSave, type Rec } from '@/lib/api'
import { day, label, today } from '@/lib/format'

export const projectFields = (customers: Rec[]): Field[] => [
  { name: 'name', label: 'Project name', required: true, wide: true }, { name: 'customer_id', label: 'Customer', type: 'select', options: [['', 'No customer'], ...customers.map((c): [string, string] => [c.id, c.name])] },
  { name: 'deadline', label: 'Deadline', type: 'date' }, { name: 'status', label: 'Status', type: 'select', required: true, options: [['active', 'Active'], ['on_hold', 'On hold'], ['completed', 'Completed']] }, { name: 'description', label: 'Description', type: 'textarea' },
]
export const Progress = ({ done, total }: { done: number; total: number }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-white/12" role="progressbar" aria-label="Progress" aria-valuenow={total ? Math.round((done / total) * 100) : 0}><div className="h-full rounded-full bg-ok transition-[width] duration-300 ease-out-expo" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
)

export default function Work() {
  const projects = useList('projects'), tasks = useList('tasks'), customers = useList('customers'), save = useSave('projects')
  const first = useDraft<any>('prioritise'), ask = useBrain(), go = useNavigate(), [add, setAdd] = useState(false)
  return (
    <Page title="Work" note="Projects, milestones and deadlines." actions={<><AiButton busy={first.isPending} onClick={() => first.mutate(undefined, { onError: (e) => { toast.error(e.message) } })}>What comes first?</AiButton><Button size="lg" onClick={() => setAdd(true)}><Plus />New project</Button></>}>
      {first.data && <div className="mb-4"><AiPanel title="Suggested order" note="AI ranking of your stored tasks."><ol className="list-decimal space-y-2 pl-5 text-sm">{first.data.order.map((t: any) => <li key={t.task_id}><span className="font-medium">{t.title}</span><span className="block text-muted-foreground">{t.reason}</span></li>)}</ol></AiPanel></div>}
      <Load q={[projects, tasks, customers]}>{() => projects.data!.length ? (
        <ul className="divide-y rounded-xl border bg-card">{projects.data!.map((p) => {
          const own = tasks.data!.filter((t) => t.project_id === p.id), done = own.filter((t) => t.status === 'done').length
          const late = p.status === 'active' ? own.filter((t) => t.status !== 'done' && t.due_date && t.due_date < today()).length : 0
          const next = own.filter((t) => t.is_milestone && t.status !== 'done').sort((a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9'))[0]
          return (
            <li key={p.id}><Link to={p.id} className="grid gap-3 p-4 transition-colors hover:bg-accent/60 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center sm:gap-8 sm:p-5">
              <div><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{p.name}</h2>{p.status !== 'active' && <Pill tone={p.status === 'completed' ? 'ok' : 'none'}>{label(p.status)}</Pill>}{late > 0 && <Pill tone="bad">{late} overdue</Pill>}</div>
                <p className="mt-1 text-sm text-muted-foreground">{[customers.data!.find((c) => c.id === p.customer_id)?.name, p.deadline && `Due ${day(p.deadline)}`, next && `Next milestone: ${next.title}`].filter(Boolean).join(', ')}</p></div>
              <div><p className="num mb-1.5 text-sm text-muted-foreground">{done} of {own.length} tasks done</p><Progress done={done} total={own.length} /></div>
            </Link></li>
          )
        })}</ul>
      ) : <Panel><Empty title="No projects yet" action={<AiButton onClick={() => ask('Create a website development project with tasks and deadlines')}>Plan one with AI</AiButton>}>Create a project yourself, or describe it to the AI Brain and confirm the tasks it prepares.</Empty></Panel>}</Load>
      <RecordDialog title="New project" fields={projectFields(customers.data ?? [])} open={add} onClose={() => setAdd(false)} onSave={async (v) => { const p = await save.mutateAsync(v); go(p.id) }} />
    </Page>
  )
}
