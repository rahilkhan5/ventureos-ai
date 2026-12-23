import { Pencil, Plus, Printer, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CashChart } from '@/components/CashChart'
import { DeleteButton, Empty, Load, Page, Panel, Pill, RecordDialog, type Field } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useList, useOverview, useRemove, useSave, type Rec } from '@/lib/api'
import { day, label, monthName, today, useMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

function InvoiceDialog({ open, onClose, customers, projects }: { open: boolean; onClose: () => void; customers: Rec[]; projects: Rec[] }) {
  const save = useSave('invoices'), money = useMoney(), blank = { description: '', quantity: '1', rate: '' }
  const [items, setItems] = useState([blank])
  const set = (i: number, k: string, v: string) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const total = items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.rate) || 0), 0)
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}><DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:max-w-xl">
      <DialogHeader><DialogTitle className="text-lg font-semibold">New invoice</DialogTitle><DialogDescription>It is saved as a draft. Marking it as paid records the income.</DialogDescription></DialogHeader>
      <form className="grid gap-4" onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        save.mutate({ customer_id: f.get('customer_id'), project_id: f.get('project_id'), issue_date: f.get('issue_date'), due_date: f.get('due_date'), items: items.map((i) => ({ ...i, quantity: Number(i.quantity), rate: Number(i.rate) })) }, { onSuccess: () => { toast.success('Draft invoice created'); setItems([blank]); onClose() } })
      }}>
        <div className="grid grid-cols-2 gap-3">
          {([['customer_id', 'Customer', customers], ['project_id', 'Project', projects]] as const).map(([n, l, list]) => <div key={n} className="grid gap-1.5"><Label htmlFor={n}>{l}</Label><NativeSelect id={n} name={n} className="w-full"><NativeSelectOption value="">None</NativeSelectOption>{list.map((c) => <NativeSelectOption key={c.id} value={c.id}>{c.name}</NativeSelectOption>)}</NativeSelect></div>)}
          <div className="grid gap-1.5"><Label htmlFor="issue">Issue date</Label><Input id="issue" name="issue_date" type="date" required defaultValue={today()} /></div><div className="grid gap-1.5"><Label htmlFor="due">Due date</Label><Input id="due" name="due_date" type="date" /></div>
        </div>
        <fieldset className="grid gap-2"><legend className="mb-2 text-sm font-medium">Lines</legend>{items.map((it, i) => <div key={i} className="grid grid-cols-[1fr_4rem_6.5rem_2rem] items-center gap-2">
          <Input aria-label={`Line ${i + 1} description`} placeholder="Description" required value={it.description} onChange={(e) => set(i, 'description', e.target.value)} />
          <Input aria-label={`Line ${i + 1} quantity`} type="number" min="0.01" step="any" required value={it.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} />
          <Input aria-label={`Line ${i + 1} rate`} placeholder="Rate" type="number" min="0" step="any" required value={it.rate} onChange={(e) => set(i, 'rate', e.target.value)} />
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))}><X /></Button>
        </div>)}<Button type="button" variant="outline" className="w-fit" onClick={() => setItems([...items, blank])}><Plus />Add line</Button></fieldset>
        <div className="flex items-center justify-between"><p className="num text-lg font-semibold">{money(total)}</p><Button type="submit" size="lg" disabled={save.isPending || total <= 0}>{save.isPending ? 'Saving' : 'Create draft'}</Button></div>
      </form>
    </DialogContent></Dialog>
  )
}

export default function Finance() {
  const o = useOverview(), tx = useList('transactions'), invoices = useList('invoices'), customers = useList('customers'), projects = useList('projects')
  const save = useSave('transactions'), remove = useRemove('transactions'), saveInv = useSave('invoices'), removeInv = useRemove('invoices')
  const money = useMoney(), [params, setParams] = useSearchParams(), [edit, setEdit] = useState<Record<string, any> | null>(null), [inv, setInv] = useState(false)
  const pick = (l?: Rec[]): [string, string][] => [['', 'None'], ...(l ?? []).map((c): [string, string] => [c.id, c.name])]
  const fields: Field[] = [
    { name: 'type', label: 'Type', type: 'select', required: true, options: [['expense', 'Expense'], ['income', 'Income']] }, { name: 'amount', label: 'Amount', type: 'number', required: true },
    { name: 'category', label: 'Category', required: true, placeholder: 'Marketing, Rent, Services' }, { name: 'date', label: 'Date', type: 'date', required: true, initial: today() }, { name: 'description', label: 'Description', wide: true },
    { name: 'customer_id', label: 'Customer', type: 'select', options: pick(customers.data) }, { name: 'project_id', label: 'Project', type: 'select', options: pick(projects.data) },
  ]
  const nameOf = (id: string) => customers.data?.find((c) => c.id === id)?.name
  return (
    <Page title="Finance" note="Income, expenses, invoices and cash flow, from your own records." actions={<><Button size="lg" variant="outline" onClick={() => setInv(true)}><Plus />Invoice</Button><Button size="lg" onClick={() => setEdit({})}><Plus />Income or expense</Button></>}>
      <Load q={[o, tx, invoices, customers, projects]}>{() => (
        <Tabs value={params.get('tab') ?? 'summary'} onValueChange={(t) => setParams({ tab: String(t) }, { replace: true })}>
          <TabsList className="mb-3">{[['summary', 'Summary'], ['transactions', 'Transactions'], ['invoices', 'Invoices']].map(([v, l]) => <TabsTrigger key={v} value={v} className="px-3">{l}</TabsTrigger>)}</TabsList>
          <TabsContent value="summary"><div className="grid gap-4 lg:grid-cols-3">
            <Panel title="Cash flow, last 6 months" className="lg:col-span-2" aside={<p className="num text-sm">Balance <span className={cn('font-semibold', o.data.balance < 0 && 'text-bad')}>{money(o.data.balance)}</span></p>}><CashChart data={o.data.cashflow} /></Panel>
            <Panel title="Expenses this month">{o.data.expenses.length ? <ul className="space-y-3">{o.data.expenses.map((x: any) => <li key={x.category}><div className="num mb-1 flex justify-between gap-3"><span>{x.category}</span><span className="font-medium">{money(x.total)}</span></div><div className="h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-warn" style={{ width: `${(x.total / o.data.expenses[0].total) * 100}%` }} /></div></li>)}</ul> : <Empty title="No expenses this month" />}</Panel>
            <Panel title="Profit and loss" className="lg:col-span-3"><div className="overflow-x-auto"><table className="w-full min-w-md text-right"><thead className="text-muted-foreground"><tr><th className="py-2 text-left font-medium">Month</th><th className="font-medium">Income</th><th className="font-medium">Expenses</th><th className="font-medium">Profit</th></tr></thead><tbody className="divide-y">{[...o.data.cashflow].reverse().map((m: any) => <tr key={m.month}><th scope="row" className="py-2 text-left font-medium">{monthName(m.month)} {m.month.slice(0, 4)}</th><td>{money(m.income)}</td><td>{money(m.expense)}</td><td className={cn('font-semibold', m.income < m.expense ? 'text-bad' : 'text-ok')}>{money(m.income - m.expense)}</td></tr>)}</tbody></table></div></Panel>
          </div></TabsContent>
          <TabsContent value="transactions"><Panel>{tx.data!.length ? <ul className="divide-y">{[...tx.data!].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"><div className="min-w-0 flex-1"><p className="font-medium">{t.description || t.category}</p><p className="text-muted-foreground">{[day(t.date), t.category, nameOf(t.customer_id)].filter(Boolean).join(', ')}</p></div><p className={cn('num font-semibold whitespace-nowrap', t.type === 'income' ? 'text-ok' : 'text-warn')}>{t.type === 'income' ? '+' : '-'}{money(t.amount)}</p>
              {t.invoice_id ? <span className="w-16 text-right text-xs text-muted-foreground">From invoice</span> : <div className="flex w-16 justify-end"><Button variant="ghost" size="icon" aria-label={`Edit ${t.description || t.category}`} onClick={() => setEdit(t)}><Pencil /></Button><DeleteButton name={t.description || t.category} onDelete={() => remove.mutate(t.id)} /></div>}</li>
          ))}</ul> : <Empty title="Nothing recorded yet">Add income or an expense, or tell the AI Brain: "Record an expense of 5,000 for rent".</Empty>}</Panel></TabsContent>
          <TabsContent value="invoices"><Panel>{invoices.data!.length ? <ul className="divide-y">{invoices.data!.map((i) => {
            const late = i.status === 'sent' && i.due_date && i.due_date < today()
            return <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto_7rem_auto]"><div><p className="flex flex-wrap items-center gap-2 font-medium">{i.number}{late && <Pill tone="bad">Past due</Pill>}{i.status === 'paid' && <Pill tone="ok">Paid</Pill>}</p><p className="text-muted-foreground">{[nameOf(i.customer_id), i.due_date && `Due ${day(i.due_date)}`].filter(Boolean).join(', ')}</p></div><p className="num text-right font-semibold">{money(i.total)}</p>
              <NativeSelect size="sm" aria-label={`Status of ${i.number}`} value={i.status} disabled={saveInv.isPending} onChange={(e) => { const status = e.target.value; saveInv.mutate({ id: i.id, status }, { onSuccess: () => { toast.success(status === 'paid' ? 'Paid. Income recorded.' : `Marked as ${status}`) } }) }}>{['draft', 'sent', 'paid'].map((s) => <NativeSelectOption key={s} value={s}>{label(s)}</NativeSelectOption>)}</NativeSelect>
              <div className="flex justify-end"><Link to={`/invoice/${i.id}`} className="flex h-8 items-center gap-1.5 px-2 text-info"><Printer className="size-4" />Open</Link>{i.status !== 'paid' && <DeleteButton name={i.number} onDelete={() => removeInv.mutate(i.id)} />}</div></li>
          })}</ul> : <Empty title="No invoices yet" action={<Button size="lg" onClick={() => setInv(true)}><Plus />Invoice</Button>}>Create one, open it, then print it or save it as a PDF.</Empty>}</Panel></TabsContent>
        </Tabs>
      )}</Load>
      <RecordDialog title={edit?.id ? 'Edit record' : 'Income or expense'} fields={fields} record={edit} open={Boolean(edit)} onClose={() => setEdit(null)} onSave={(v) => save.mutateAsync(v)} />
      <InvoiceDialog open={inv} onClose={() => setInv(false)} customers={customers.data ?? []} projects={projects.data ?? []} />
    </Page>
  )
}
