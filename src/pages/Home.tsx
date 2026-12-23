import { AlertTriangle, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CashChart } from '@/components/CashChart'
import { AiButton, Empty, Load, Page, Panel, Pill } from '@/components/kit'
import { useBrain } from '@/components/Shell'
import { useOverview, useSave } from '@/lib/api'
import { day, useBusiness, useMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const starts: Record<string, [string, string][]> = {
  student: [['Test a business idea', '/launch'], ['Plan a launch project', '/work'], ['Track my first sale', '/finance']],
  freelancer: [['Add a client', '/crm'], ['Start a project', '/work'], ['Send an invoice', '/finance?tab=invoices']],
  startup: [['Write a business plan', '/launch'], ['Build the pipeline', '/crm'], ['Check the numbers', '/intelligence']],
  small_business: [['Answer inquiries', '/crm?tab=inquiries'], ['Record today\'s money', '/finance'], ['Plan this week\'s posts', '/growth']],
}

export default function Home() {
  const o = useOverview(), b = useBusiness(), money = useMoney(), ask = useBrain(), task = useSave('tasks')
  return (
    <Page title={b.name} note="What needs you today." actions={<AiButton onClick={() => ask('What should I focus on today, and why?')}>Plan my day</AiButton>}>
      <Load q={[o]}>{() => {
        const d = o.data
        return (
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel className="lg:col-span-2" title="Money this month" aside={<Link to="/finance" className="flex items-center gap-1 text-sm text-info">Finance<ArrowRight className="size-3.5" /></Link>}>
              <dl className="num mb-5 flex flex-wrap gap-x-10 gap-y-3">
                {[['Income', d.month.income, 'text-ok'], ['Expenses', d.month.expense, 'text-warn'], [d.month.profit < 0 ? 'Loss' : 'Profit', d.month.profit, d.month.profit < 0 ? 'text-bad' : '']].map(([l, v, c]) => <div key={l}><dt className="text-sm text-muted-foreground">{l}</dt><dd className={cn('text-xl font-semibold', c)}>{money(v)}</dd></div>)}
              </dl>
              <CashChart data={d.cashflow} />
            </Panel>
            <Panel title="Needs attention">
              {d.risks.length ? <ul className="-mx-2 space-y-1">{d.risks.map((r: any) => (
                <li key={r.title}><Link to={r.link} className="flex gap-3 rounded-lg p-2 transition-colors hover:bg-accent"><AlertTriangle className={cn('mt-0.5 size-4 shrink-0', r.level === 'high' ? 'text-bad' : 'text-warn')} aria-label={r.level === 'high' ? 'High risk' : 'Medium risk'} /><span className="text-sm"><span className="font-medium">{r.title}</span><span className="block text-muted-foreground">{r.detail}</span></span></Link></li>
              ))}</ul> : <Empty title="All clear">No late tasks, invoices or follow-ups.</Empty>}
            </Panel>
            <Panel className="lg:col-span-2" title="Tasks for the next 7 days">
              {d.upcoming.length ? <ul className="divide-y">{d.upcoming.map((t: any) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <input type="checkbox" className="size-4.5 shrink-0" checked={false} disabled={task.isPending} aria-label={`Mark ${t.title} as done`} onChange={() => task.mutate({ id: t.id, status: 'done' })} />
                  <Link to={`/work/${t.project_id}`} className="min-w-0 flex-1"><span className="block font-medium">{t.title}</span><span className="text-muted-foreground">{t.project}</span></Link>
                  <Pill tone={t.due_date < d.today ? 'bad' : t.due_date === d.today ? 'warn' : 'none'}>{t.due_date === d.today ? 'Today' : day(t.due_date)}</Pill>
                </li>
              ))}</ul> : <Empty title="Nothing due this week">Tasks with a due date in the next 7 days show here.</Empty>}
            </Panel>
            <div className="grid content-start gap-4">
              <Panel title="Follow up with">
                {d.followUps.length ? <ul className="divide-y">{d.followUps.map((c: any) => <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm"><Link to="/crm" className="min-w-0"><span className="block font-medium">{c.name}</span><span className="text-muted-foreground">{c.company}</span></Link><Pill tone={c.next_follow_up < d.today ? 'bad' : 'info'}>{day(c.next_follow_up)}</Pill></li>)}</ul>
                  : <Empty title="No follow-ups due">Set a follow-up date on a customer.</Empty>}
              </Panel>
              <Panel title="Start here"><ul className="space-y-1">{(starts[b.category] ?? starts.startup).map(([l, to]) => <li key={l}><Link to={to} className="flex items-center justify-between rounded-lg py-1.5 text-sm hover:text-info">{l}<ArrowRight className="size-3.5" /></Link></li>)}</ul></Panel>
            </div>
          </div>
        )
      }}</Load>
    </Page>
  )
}
