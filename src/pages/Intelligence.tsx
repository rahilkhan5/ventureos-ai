import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { CashChart } from '@/components/CashChart'
import { AiButton, AiPanel, Assumptions, Empty, Load, Page, Panel, Pill } from '@/components/kit'
import { useDraft, useOverview } from '@/lib/api'
import { label, useMoney } from '@/lib/format'

export default function Intelligence() {
  const o = useOverview(), ai = useDraft<any>('insights'), money = useMoney()
  return (
    <Page title="Intelligence" note="Figures come from your records. AI advice is kept separate and marked." actions={<AiButton busy={ai.isPending} onClick={() => ai.mutate(undefined, { onError: (e) => { toast.error(e.message) } })}>Analyse this month</AiButton>}>
      <Load q={[o]}>{() => {
        const d = o.data, prev = d.cashflow[4], change = prev.income ? Math.round(((d.month.income - prev.income) / prev.income) * 100) : null
        const stage = (s: string) => d.pipeline.find((p: any) => p.stage === s) ?? { count: 0, value: 0 }
        const closed = stage('won').count + stage('lost').count, open = ['lead', 'contacted', 'proposal'].reduce((s, x) => s + stage(x).value, 0)
        const most = Math.max(1, ...d.pipeline.map((p: any) => p.count))
        const facts = [
          ['Profit margin this month', d.month.income ? `${Math.round((d.month.profit / d.month.income) * 100)}%` : 'No income yet'], ['Income so far vs all of last month', change === null ? 'No earlier income' : `${change > 0 ? '+' : ''}${change}%`],
          ['Open pipeline value', money(open)], ['Win rate', closed ? `${Math.round((stage('won').count / closed) * 100)}% of ${closed} closed` : 'No closed deals'],
          ['Task completion', d.tasks.total ? `${Math.round((d.tasks.done / d.tasks.total) * 100)}% of ${d.tasks.total}` : 'No tasks'], ['Waiting to be paid', `${money(d.unpaid.total)} on ${d.unpaid.count} invoice${d.unpaid.count === 1 ? '' : 's'}`],
        ]
        return <div className="grid gap-4 lg:grid-cols-2">
          {ai.data && <div className="lg:col-span-2"><AiPanel title={ai.data.headline} note="AI reading of your records."><div className="grid gap-6 text-sm md:grid-cols-2"><section><h3 className="mb-2 font-semibold">What stands out</h3><ul className="space-y-3">{ai.data.findings.map((f: any, i: number) => <li key={i}><p className="font-medium">{f.title}</p><p className="text-foreground/80">{f.detail}</p></li>)}</ul></section><section><h3 className="mb-2 font-semibold">Do next</h3><ul className="space-y-3">{ai.data.recommendations.map((f: any, i: number) => <li key={i}><p className="font-medium">{f.action}</p><p className="text-foreground/80">{f.why}</p></li>)}</ul></section></div><Assumptions items={ai.data.assumptions} /></AiPanel></div>}
          <Panel title="Performance"><dl className="num divide-y text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl></Panel>
          <Panel title="Risks and issues">{d.risks.length ? <ul className="divide-y text-sm">{d.risks.map((r: any) => <li key={r.title}><Link to={r.link} className="flex items-start justify-between gap-3 py-2.5 hover:text-info"><span><span className="font-medium">{r.title}</span><span className="block text-muted-foreground">{r.detail}</span></span><Pill tone={r.level === 'high' ? 'bad' : 'warn'}>{label(r.level)}</Pill></Link></li>)}</ul> : <Empty title="No risks found">Checked cash, invoices, tasks, follow-ups and inquiries.</Empty>}</Panel>
          <Panel title="Income and expenses"><CashChart data={d.cashflow} /></Panel>
          <Panel title="Sales pipeline"><ul className="space-y-4 text-sm">{['lead', 'contacted', 'proposal', 'won', 'lost'].map((s) => <li key={s}><div className="num mb-1 flex justify-between"><span>{label(s)} <span className="text-muted-foreground">{stage(s).count}</span></span><span className="font-medium">{money(stage(s).value)}</span></div><div className="h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-info" style={{ width: `${(stage(s).count / most) * 100}%` }} /></div></li>)}</ul></Panel>
        </div>
      }}</Load>
    </Page>
  )
}
