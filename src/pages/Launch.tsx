import { useState } from 'react'
import { toast } from 'sonner'
import { AiButton, Assumptions, DeleteButton, Empty, Load, Page, Panel, Pill } from '@/components/kit'
import { useBrain } from '@/components/Shell'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useDraft, useList, useRefresh, useRemove, type Rec } from '@/lib/api'
import { useMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const Bullets = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-4">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>

function Plan({ plan }: { plan: Rec }) {
  const c = plan.content, money = useMoney(), ask = useBrain()
  const total = c.budget.reduce((s: number, x: any) => s + x.amount, 0)
  return (
    <article className="ai-surface min-w-0 space-y-7 rounded-xl p-4 text-sm leading-relaxed sm:p-6">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-xl font-semibold">{plan.title}</h2><Pill tone={c.score >= 70 ? 'ok' : c.score >= 45 ? 'warn' : 'bad'}>AI score {Math.round(c.score)}/100</Pill></div>
        <p className="mt-2 max-w-[70ch]">{c.summary}</p><p className="mt-2 max-w-[70ch] font-medium">{c.verdict}</p>
        <Assumptions items={c.assumptions} />
      </header>
      <div className="grid gap-6 sm:grid-cols-2"><section><h3 className="mb-1.5 font-semibold text-ok">Strengths</h3><Bullets items={c.strengths} /></section><section><h3 className="mb-1.5 font-semibold text-warn">Risks</h3><Bullets items={c.risks} /></section></div>
      <dl className="grid gap-4">{[['Target customers', c.target_customers], ['Why they choose you', c.value_proposition], ['How it makes money', c.revenue_model]].map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd className="max-w-[70ch]">{v}</dd></div>)}</dl>
      <section><h3 className="mb-1.5 font-semibold">Competitors to check</h3><ul className="space-y-1.5">{c.competitors.map((x: any, i: number) => <li key={i}><span className="font-medium">{x.name}:</span> {x.angle}</li>)}</ul></section>
      <section><h3 className="mb-1.5 font-semibold">Startup budget estimate</h3><table className="w-full max-w-lg"><tbody className="divide-y">{c.budget.map((x: any, i: number) => <tr key={i}><td className="py-1.5 pr-4">{x.item}</td><td className="py-1.5 text-right">{money(x.amount)}</td></tr>)}<tr className="font-semibold"><td className="py-2">Total</td><td className="text-right">{money(total)}</td></tr></tbody></table></section>
      <section><h3 className="mb-2 font-semibold">Launch roadmap</h3><ol className="space-y-4">{c.roadmap.map((r: any, i: number) => <li key={i} className="grid gap-1 sm:grid-cols-[9rem_1fr] sm:gap-4"><p><span className="font-medium">{r.phase}</span><span className="block text-muted-foreground">{r.weeks}</span></p><Bullets items={r.steps} /></li>)}</ol></section>
      <AiButton onClick={() => ask(`Create a launch project with tasks and deadlines for my plan "${plan.title}". Roadmap: ${c.roadmap.map((r: any) => `${r.phase} (${r.weeks}): ${r.steps.join('; ')}`).join('. ')}`.slice(0, 3900))}>Turn this into a project</AiButton>
    </article>
  )
}

export default function Launch() {
  const plans = useList('plans'), remove = useRemove('plans'), draft = useDraft<Rec>('business_plan'), refresh = useRefresh()
  const [open, setOpen] = useState('')
  const plan = plans.data?.find((p) => p.id === open) ?? plans.data?.[0]
  return (
    <Page title="Launch" note="Describe an idea. Get an honest score, a plan, a budget and a roadmap.">
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="grid gap-4">
          <Panel title="New idea">
            <form className="grid gap-4" onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget, f = new FormData(form)
              draft.mutate({ idea: f.get('idea'), budget: f.get('budget'), location: f.get('location') }, { onSuccess: async (p) => { await refresh(); setOpen(p.id); form.reset(); toast.success('Plan saved') }, onError: (e) => { toast.error(e.message) } })
            }}>
              <div className="grid gap-1.5"><Label htmlFor="idea">Your idea</Label><Textarea id="idea" name="idea" required minLength={5} maxLength={2000} rows={5} placeholder="An online store for handmade kurtas, with home delivery" /></div>
              <div className="grid gap-1.5"><Label htmlFor="budget">Budget you have <span className="font-normal text-muted-foreground">optional</span></Label><Input id="budget" name="budget" maxLength={100} placeholder="200,000" /></div>
              <div className="grid gap-1.5"><Label htmlFor="location">City or market <span className="font-normal text-muted-foreground">optional</span></Label><Input id="location" name="location" maxLength={100} placeholder="Lahore" /></div>
              <AiButton type="submit" busy={draft.isPending}>Analyse and plan</AiButton>
            </form>
          </Panel>
          {!!plans.data?.length && <Panel title="Saved plans"><ul className="-mx-2">{plans.data.map((p) => <li key={p.id} className="flex items-center gap-1"><button onClick={() => setOpen(p.id)} aria-current={p.id === plan?.id} className={cn('min-w-0 flex-1 truncate rounded-lg px-2 py-2 text-left text-sm', p.id === plan?.id ? 'bg-accent font-medium' : 'text-muted-foreground hover:text-foreground')}>{p.title}</button><DeleteButton name={p.title} onDelete={() => remove.mutate(p.id)} /></li>)}</ul></Panel>}
        </div>
        <Load q={[plans]}>{() => plan ? <Plan key={plan.id} plan={plan} /> : <Empty title="No plans yet">Your first plan opens here. Market and competitor notes are AI estimates, so check them before you spend money.</Empty>}</Load>
      </div>
    </Page>
  )
}
