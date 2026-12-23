import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Load } from '@/components/kit'
import { Button } from '@/components/ui/button'
import { useList } from '@/lib/api'
import { day, useBusiness, useMoney } from '@/lib/format'

export default function Invoice() {
  const { id } = useParams(), invoices = useList('invoices'), customers = useList('customers'), b = useBusiness(), money = useMoney()
  const i = invoices.data?.find((x) => x.id === id), c = customers.data?.find((x) => x.id === i?.customer_id)
  useEffect(() => { if (i) document.title = `${i.number} ${b.name}` }, [i, b.name])
  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-8 print:p-0">
      <div className="mb-4 flex items-center justify-between print:hidden"><Link to="/finance?tab=invoices" className="flex items-center gap-1.5 text-sm text-info"><ArrowLeft className="size-4" />Invoices</Link><Button size="lg" onClick={() => window.print()}><Printer />Print or save PDF</Button></div>
      <Load q={[invoices, customers]}>{() => !i ? <p>This invoice no longer exists.</p> : (
        <article className="rounded-xl bg-white p-6 text-sm text-neutral-900 sm:p-10 print:rounded-none print:p-0">
          <header className="flex flex-wrap justify-between gap-6"><div><h1 className="text-3xl font-semibold tracking-tight">Invoice</h1><p className="mt-1 text-neutral-600">{i.number}</p></div><p className="text-lg font-semibold">{b.name}</p></header>
          <dl className="mt-10 grid gap-6 sm:grid-cols-3"><div><dt className="text-neutral-600">Bill to</dt><dd className="font-medium">{c ? <>{c.name}<br />{c.company}</> : 'Customer'}</dd></div><div><dt className="text-neutral-600">Issued</dt><dd className="font-medium">{day(i.issue_date)}</dd></div>{i.due_date && <div><dt className="text-neutral-600">Due</dt><dd className="font-medium">{day(i.due_date)}</dd></div>}</dl>
          <table className="mt-10 w-full text-right"><thead className="border-b border-neutral-900"><tr><th className="py-2 text-left">Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>{i.items.map((x: any, n: number) => <tr key={n} className="border-b border-neutral-300"><td className="py-3 pr-3 text-left">{x.description}</td><td>{x.quantity}</td><td>{money(x.rate)}</td><td>{money(x.quantity * x.rate)}</td></tr>)}</tbody></table>
          <p className="num mt-6 text-right text-xl font-semibold">Total {money(i.total)}</p>{i.status === 'paid' && <p className="mt-1 text-right font-semibold text-green-800">Paid</p>}
        </article>
      )}</Load>
    </main>
  )
}
