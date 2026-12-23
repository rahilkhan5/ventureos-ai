import { ArrowLeft, Flag, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AiButton, AiPanel, DeleteButton, Empty, Load, options, Page, Pill, RecordDialog, type Field } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useDraft, useList, useRemove, useSave, type Rec } from '@/lib/api'
import { day, label, today } from '@/lib/format'
import { Progress, projectFields } from './Work'

const columns = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']] as const
const rank: Record<string, number> = { high: 0, medium: 1, low: 2 }
const fields: Field[] = [
  { name: 'title', label: 'Task', required: true, wide: true }, { name: 'priority', label: 'Priority', type: 'select', required: true, options: options('high', 'medium', 'low'), initial: 'medium' },
  { name: 'due_date', label: 'Due date', type: 'date' }, { name: 'is_milestone', label: 'This is a milestone', type: 'checkbox' },
]

export default function Project() {
  const { id } = useParams(), go = useNavigate(), projects = useList('projects'), tasks = useList('tasks'), customers = useList('customers')
  const save = useSave('tasks'), remove = useRemove('tasks'), saveProject = useSave('projects'), removeProject = useRemove('projects'), plan = useDraft<any>('task_plan')
  const [edit, setEdit] = useState<Rec | {} | null>(null), [editProject, setEditProject] = useState(false), [adding, setAdding] = useState(false)
  const p = projects.data?.find((x) => x.id === id), own = (tasks.data ?? []).filter((t) => t.project_id === id)
  async function addAll() {
    setAdding(true)
    try { for (const t of plan.data.tasks) await save.mutateAsync({ ...t, project_id: id }); plan.reset(); toast.success('Tasks added') } catch { /* already shown */ } finally { setAdding(false) }
  }
  if (projects.data && !p) return <Page title="Project not found"><Empty title="It may have been deleted" action={<Link to="/work" className="text-info underline">Back to Work</Link>} /></Page>
  return (
    <Page title={p?.name ?? 'Project'} note={p?.description} actions={p && <>
      <AiButton busy={plan.isPending} onClick={() => plan.mutate({ project: p.name, brief: p.description, deadline: p.deadline }, { onError: (e) => { toast.error(e.message) } })}>Plan tasks</AiButton>
      <Button size="lg" onClick={() => setEdit({})}><Plus />Add task</Button><Button size="icon-lg" variant="outline" aria-label="Edit project" onClick={() => setEditProject(true)}><Pencil /></Button>
      <DeleteButton name="project and its tasks" onDelete={() => removeProject.mutate(p.id, { onSuccess: () => go('/work') })} /></>}>
      <Link to="/work" className="mb-4 flex w-fit items-center gap-1.5 text-sm text-info"><ArrowLeft className="size-4" />All projects</Link>
      <Load q={[projects, tasks, customers]}>{() => {
        const done = own.filter((t) => t.status === 'done').length
        return <div className="space-y-5">
          <div className="max-w-md"><p className="num mb-1.5 text-sm text-muted-foreground">{done} of {own.length} tasks done{p!.deadline && `, due ${day(p!.deadline)}`}</p><Progress done={done} total={own.length} /></div>
          {plan.data && <AiPanel title="Suggested tasks" note="Nothing is saved until you add them."><ul className="divide-y text-sm">{plan.data.tasks.map((t: any, i: number) => <li key={i} className="flex items-center justify-between gap-3 py-2"><span>{t.title}{t.is_milestone && <span className="text-info"> (milestone)</span>}</span><span className="flex shrink-0 items-center gap-2"><Pill tone={t.priority === 'high' ? 'bad' : 'none'}>{label(t.priority)}</Pill><span className="num text-muted-foreground">{day(t.due_date)}</span></span></li>)}</ul><div className="mt-3 flex gap-2"><Button size="lg" disabled={adding} onClick={addAll}>{adding ? 'Adding' : `Add ${plan.data.tasks.length} tasks`}</Button><Button size="lg" variant="outline" disabled={adding} onClick={() => plan.reset()}>Dismiss</Button></div></AiPanel>}
          {own.length ? <div className="grid items-start gap-4 md:grid-cols-3">{columns.map(([s, name]) => {
            const list = own.filter((t) => t.status === s).sort((a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9') || rank[a.priority] - rank[b.priority])
            return <section key={s} className="min-w-0"><h2 className="mb-2 text-sm font-semibold">{name} <span className="num font-normal text-muted-foreground">{list.length}</span></h2>
              <ul className="divide-y rounded-xl border bg-card">{list.map((t) => <li key={t.id} className="p-3 text-sm">
                <div className="flex items-start gap-1"><button onClick={() => setEdit(t)} className="min-w-0 flex-1 text-left font-medium hover:text-info">{t.is_milestone && <Flag className="mr-1.5 inline size-3.5 text-info" aria-label="Milestone" />}{t.title}</button><DeleteButton name={t.title} onDelete={() => remove.mutate(t.id)} /></div>
                <div className="mt-2 flex flex-wrap items-center gap-2"><NativeSelect size="sm" aria-label={`Status of ${t.title}`} value={t.status} disabled={save.isPending} onChange={(e) => save.mutate({ id: t.id, status: e.target.value })}>{columns.map(([v, l]) => <NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}</NativeSelect>{s !== 'done' && t.priority === 'high' && <Pill tone="warn">High</Pill>}{t.due_date && <Pill tone={s !== 'done' && t.due_date < today() ? 'bad' : 'none'}>{day(t.due_date)}</Pill>}</div>
              </li>)}{!list.length && <li className="p-3 text-sm text-muted-foreground">None</li>}</ul></section>
          })}</div> : !plan.data && <Empty title="No tasks yet">Add the first one, or let AI plan them from the project name, description and deadline.</Empty>}
        </div>
      }}</Load>
      <RecordDialog title={edit && 'id' in edit ? 'Edit task' : 'Add task'} fields={fields} record={edit} open={Boolean(edit)} onClose={() => setEdit(null)} onSave={(v) => save.mutateAsync(v.id ? v : { ...v, project_id: id })} />
      <RecordDialog title="Edit project" fields={projectFields(customers.data ?? [])} record={p} open={editProject} onClose={() => setEditProject(false)} onSave={(v) => saveProject.mutateAsync(v)} />
    </Page>
  )
}
